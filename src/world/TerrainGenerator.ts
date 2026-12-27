import { GAME } from '../game/GameConfig.ts';
import { BicyclePhysics } from '../physics/BicyclePhysics.ts';
import { PHYSICS, PHYSICS_DT } from '../physics/PhysicsConfig.ts';
import type { Platform, RideWorld } from '../physics/TerrainPhysics.ts';
import { Autopilot } from '../player/Autopilot.ts';
import { DEG, clamp, clamp01, lerp } from '../utils/Math.ts';
import { Rng } from '../utils/Random.ts';
import { addDeck, addKicker, addLoop, addTaxi } from './Fixtures.ts';
import { RoadBuilder } from './RoadBuilder.ts';
import {
  BAY_BRIDGE, CHINATOWN, GOLDEN_GATE, HAIGHT, MISSION, OCEAN_BEACH, PARK_STAGE, RUSSIAN_HILL, STAGES, TOUR, TWIN_PEAKS, type SectionName, type StageShape,
} from './Stages.ts';
import { POND_DROP, type Track } from './Track.ts';

export interface CourseOptions {
  seed: number;
  startStage: number;
  /** Ride the hand-made opening: first dive, first flight, first taxi. */
  intro: boolean;
  /** 0 is a lazy Sunday, 1 is the end of the first lap of the city. */
  difficulty: (distance: number) => number;
  /** Stay in the starting neighbourhood instead of touring the city. */
  stay?: boolean;
  /** Somebody's very first ride. Two neighborhoods are enough to look at without postcards. */
  first?: boolean;
}

/** Sections that need a quiet stretch before and after them. */
const BIG: ReadonlySet<SectionName> = new Set(['crown', 'gap', 'rooftops', 'scaffold', 'subway', 'loop', 'kicker', 'awnings', 'signature', 'descent']);

/** Metres from the crest to the bottom of the deepest valley. The picture is 22.5 high. */
const TALLEST = 18.5;

/**
 * The long slopes are where the flights end, and he comes down on them at a hundred and thirty: so much longer than drawn they are laid, at the same height,
 * and so much gentler. The hills in between stay short and steep, or nobody would fly over them.
 */
const LANDING = 1.36;

/** Degrees. No ramp behind a long slope is steeper: he flies far there, and not as high as a bird. */
const FLAT = 29;

/** Metres from one waiting cab to the next. */
const CAB_ROOM = 5.9;

/** By how much the hills of a neighborhood are lower at its beginning and higher at its end, and by how many degrees they are gentler and steeper. */
const SWELL = 0.27;
const STEEPER = 2;
/** Metres before the end of a neighborhood from which on the slope before its last leap has to come. Slope and ramp are as long as that. */
const CROWN = 140;

/**
 * Three ways to begin a ride: down, up, down, up, down, up, each as height, steepness and length of the bend. Sammy comes rolling in with some speed
 * (`rollSpeed`), so the first slope is there at once, and whoever lets go at its foot is in the air three and a half seconds after the start.
 */
const STARTS: readonly (readonly (readonly [number, number, number])[])[] = [
  [[18, 28, 15], [6.4, 17.5, 3.6], [15.5, 23, 10.2], [6.5, 12.1, 4.8], [13.9, 17, 15.1], [10, 20, 7.4]],
  [[19, 27, 13.6], [6.6, 16.5, 3.8], [16, 25.4, 11.6], [7.2, 13.5, 6.2], [14, 19.2, 15.9], [10, 17.1, 8.3]],
  [[18, 26.5, 14], [6.2, 17, 3.7], [15, 24.4, 9], [6.8, 13.3, 6.1], [13.9, 19.2, 11.7], [10, 15.5, 7.9]],
];

/** Metres of finished road the scout needs in front of it to make the same choices every time. */
const SCOUT_MARGIN = 130;

export class TerrainGenerator {
  private readonly track: Track;
  private readonly opts: CourseOptions;
  private readonly rng: Rng;
  private readonly deco: Rng;
  private readonly road: RoadBuilder;
  private readonly startX = 0;
  private d = 0;
  private stage: StageShape = STAGES[0]!;
  private stageIndex = 0;
  private cycle = 0;
  private legEnd = 0;
  private signed = false;
  /** Where in the neighborhood its great moment comes, as a share of its length. */
  private signAt = 0.95;
  /** Its biggest hill has been laid: the next piece of road belongs to the next place. */
  private crowned = false;
  /** Every neighborhood is a wave: -1 where it opens, wide and easy, 1 towards its end, where the hills are high, steep and close. */
  private swell = 0;
  /** Where the street of this neighborhood is dug up, as shares of its length. */
  private digs: number[] = [];
  /** The cabs of this neighborhood are waiting somewhere. The first one has them in its opening. */
  private hailed = true;
  private hailAt = 0.25;
  /** The subway of this neighborhood has been built, if it has a station. */
  private dived = false;
  /** Where the level road under the last drop begins. */
  private levelFrom = 0;
  private last: SectionName[] = [];
  /** Names of sections in the order they were laid, for tests and the debug overlay. */
  readonly log: { name: SectionName; x0: number; x1: number; stage: number }[] = [];

  // The scout rides ahead of the player and leaves the stars behind it.
  readonly scout = new BicyclePhysics();
  private readonly pilot = new Autopilot();
  private readonly path = new Float32Array(3 * 600);
  private pathLen = 0;
  private scoutStarted = false;
  private lastArcX = 0;
  private lastCoffeeX = 60;
  private lastPizzaX = 120;
  private scoutCrashes = 0;
  private postcardFor = -1;

  constructor(track: Track, opts: CourseOptions) {
    this.track = track;
    this.opts = opts;
    this.rng = new Rng(opts.seed);
    this.deco = new Rng(opts.seed ^ 0x5bd1e995);
    this.road = new RoadBuilder(track.ground, track.takeSpan);
    this.stageIndex = opts.startStage;
    this.stage = STAGES[this.stageIndex]!;
    this.legEnd = opts.stay ? Infinity : this.stage.length;
    track.legs.push({ stage: this.stageIndex, cycle: 0, x0: -200, x1: this.legEnd, plan: this.legEnd });

    // A level run-up behind the start so the camera never sees the edge of the world.
    this.road.start(-200, 0);
    this.road.flat(170);
    this.road.flat(30 + (opts.intro ? 7 : 10));
    this.road.crest(9);
    // Two narrow ones at the start, for whoever lets it roll and does nothing: one halfway through the first neighborhood, one towards its end.
    // On his first rides somebody meets only one, at the very end. (This neighborhood is counted from 200 m behind the start.)
    this.digs = opts.intro ? [1] : [0.5, 0.8];
    if (opts.intro) this.record('signature', () => this.opening());
    else this.record('rollers', () => this.kickOff());
  }

  /** Lays road and scouts it, a little every frame. `rush` finishes everything now. */
  update(x: number, rush = false): void {
    const want = x + GAME.buildAhead;
    let guard = 0;
    while (this.road.x < want && guard++ < 64) {
      this.section();
      if (!rush) break;
    }
    const steps = rush ? Infinity : 14;
    this.scoutAhead(x + GAME.buildAhead - SCOUT_MARGIN + 40, steps);
  }

  private readonly seed = (): number => this.rng.int(0, 1 << 20);

  // ------------------------------------------------------------------ choosing

  private section(): void {
    const { rng } = this;
    const x = this.road.x;
    this.d = clamp(this.opts.difficulty(Math.max(0, x - this.startX)), 0, 2.2);

    const crown = this.legEnd - (this.stage.last ?? CROWN);
    // No neighborhood goes without its moment: in a short one the peak waits for it.
    if (x >= crown && !this.crowned && (this.signed || this.stage.last)) {
      this.crowned = true;
      this.swell = 1;
      this.record('crown', () => this.crown());
      return;
    }
    if (x >= this.legEnd && this.crowned) this.nextStage();

    const prev = this.last[this.last.length - 1];
    const leg = this.track.legs[this.track.legs.length - 1]!;
    const into = (x - leg.x0) / (this.stage.length || 1);
    const from = Math.max(0, leg.x0);
    this.swell = Number.isFinite(crown) ? lerp(-1, 1, clamp01((x - from) / (crown - from))) : 0;

    // Where there is a station, there is a way down: nobody should have to be lucky to find the low road.
    // It comes before anything else that is due, whatever the last piece of road was: the pieces are so long that there is no room for it later.
    const { station } = this.stage;
    if (station !== undefined && !this.dived && into > station && Number.isFinite(this.legEnd)) {
      this.dived = true;
      if (!this.log.some((s) => s.name === 'subway' && s.x0 > leg.x0)) {
        this.record('subway', () => this.subway());
        return;
      }
    }

    // Each neighbourhood has one moment people will remember, a little past its middle.
    if (!this.signed && into > this.signAt && Number.isFinite(this.legEnd)) {
      this.signed = true;
      this.record('signature', () => this.signature());
      return;
    }

    // Most neighborhoods with a street have cabs waiting in them, before the hills get big.
    const { surface } = this.stage;
    if (!this.hailed && into > this.hailAt && surface !== 'bridge' && surface !== 'park' && surface !== 'hill' && !BIG.has(prev!) && Number.isFinite(this.legEnd)) {
      this.hailed = true;
      if (!this.log.some((s) => s.name === 'kicker' && s.x0 > leg.x0)) {
        this.record('kicker', () => this.kicker());
        return;
      }
    }

    // And the street is dug up somewhere: momentum is the only way across. Never twice in a row, except in the first neighborhood.
    if (into >= this.digs[0]! && (prev !== 'gap' || leg.x0 < 0) && Number.isFinite(this.legEnd)) {
      this.digs.shift();
      this.record('gap', () => this.gap());
      return;
    }

    const mix = Object.entries(this.stage.mix) as [SectionName, number][];
    const [name] = rng.weighted(mix, ([n, w]) => {
      if (BIG.has(n) && prev !== undefined && BIG.has(prev)) return 0;
      if (this.last.includes(n) && n !== 'rollers') return w * 0.12;
      if (n === prev) return w * 0.35;
      if (n === 'gap' && this.d < 0.05) return 0;
      if (n === 'bumps' && this.d < 0.03) return 0;
      // Holes crowd in as the ride goes on.
      if (n === 'gap') return w * (0.7 + 1.3 * this.d);
      return w;
    });
    this.record(name, () => this.lay(name));
  }

  private record(name: SectionName, build: () => void): void {
    const x0 = this.road.x;
    build();
    this.log.push({ name, x0, x1: this.road.x, stage: this.stageIndex });
    // A neighborhood is as long as its last piece of road, and everybody knows that at once: the river under a bridge stays until its end.
    const leg = this.track.legs[this.track.legs.length - 1]!;
    if (this.road.x > leg.x1) leg.x1 = this.road.x;
    if (this.log.length > 400) this.log.shift();
    this.last.push(name);
    if (this.last.length > 3) this.last.shift();
  }

  private nextStage(): void {
    const leg = this.track.legs[this.track.legs.length - 1]!;
    leg.x1 = this.road.x;
    this.stageIndex = (this.stageIndex + 1) % TOUR;
    // A lap is all ten neighborhoods, wherever the ride began.
    if (this.stageIndex === this.opts.startStage) this.cycle++;
    const from = this.stage;
    this.stage = STAGES[this.stageIndex]!;
    this.legEnd = this.road.x + this.stage.length;
    this.signed = this.dived = this.hailed = this.crowned = false;
    this.swell = -1;
    this.signAt = this.stage.last ? Infinity : this.rng.range(0.36, 0.52);
    this.hailAt = this.rng.chance(0.75) ? 0.1 : Infinity;
    // The third hole of a ride comes soon after the second: whoever does nothing has seen enough by then.
    this.digs = [!this.opts.intro && leg.x0 < 0 ? 0 : this.rng.range(0.1, 0.4)];
    this.track.legs.push({ stage: this.stageIndex, cycle: this.cycle, x0: this.road.x, x1: this.legEnd, plan: this.legEnd });
    this.track.addFeature('boundary', this.road.x, this.road.x, this.road.y, 0, this.stageIndex, this.rng.int(0, 1 << 20));
    this.record('arrival', () => this.arrive(this.stage.surface === 'bridge' && from.surface !== 'bridge'));
  }

  private lay(name: SectionName): void {
    switch (name) {
      case 'rollers': return this.rollers(this.rng.int(1, 2));
      case 'range': return this.range(this.rng.int(1, 2));
      case 'ripples': return this.ripples(this.rng.int(4, 5));
      case 'valley': return this.valley();
      case 'descent': return this.descent();
      case 'climb': return this.climb();
      case 'camel': return this.camel();
      case 'tabletop': return this.tabletop();
      case 'kicker': return this.kicker();
      case 'gap': return this.gap();
      case 'rooftops': return this.rooftops(this.rng.int(3, 4));
      case 'scaffold': return this.scaffold();
      case 'subway': return this.subway();
      case 'loop': return this.loop(1);
      case 'bumps': return this.bumps();
      case 'waves': return this.waves();
      case 'spans': return this.spans(this.rng.int(3, 4));
      case 'awnings': return this.awnings();
      case 'blocks': return this.blocks(this.rng.int(1, 2));
      case 'steps': return this.steps(this.rng.int(3, 4));
    }
  }

  // ------------------------------------------------------------------ hills

  private hillH(scale = 1): number {
    // From every crest the bottom of the valley has to be in the picture.
    return Math.min(TALLEST, this.rng.range(this.stage.h[0], this.stage.h[1]) * scale * (0.92 + 0.28 * this.d) * (1 + SWELL * this.swell));
  }

  private hillDeg(plus = 0): number {
    return Math.min(36, this.rng.range(this.stage.deg[0], this.stage.deg[1]) + plus + 3.5 * this.d - 1 + STEEPER * this.swell);
  }

  /** Down a long slope of height `h` into the valley. From the second lap on it gets shorter and steeper: less room to come down in, and that is what ends the ride of a master. */
  private plunge(h: number, deg: number, bowl: number): void {
    const room = LANDING - 0.3 * clamp01(this.d - 1);
    this.road.drop(h, Math.atan(Math.tan(deg * DEG) / room) / DEG, bowl * (1 + room) / 2);
  }

  private lipLen(scale = 1): number {
    return this.rng.range(this.stage.lip[0], this.stage.lip[1]) * scale;
  }

  private bowlLen(scale = 1): number {
    return this.rng.range(this.stage.bowl[0], this.stage.bowl[1]) * scale;
  }

  /**
   * Down a long slope, up a ramp, and close behind it one, two or three low hills. Whoever takes it easy rides every one of
   * them; whoever dives well sails over the next one, or over two, and comes down on the next long slope.
   */
  private leap(low: number, scale = 1, stretch = 1): void {
    const h = this.hillH(1.2 * scale);
    this.plunge(h, this.hillDeg(2), this.bowlLen(0.85 * stretch));
    this.ramp(h, low, stretch);
  }

  /**
   * Out of the valley at the foot of a slope of height `h`: not half as high, steep and short, and then the low hills. Its edge is a crisp one: over a round
   * one he rolls until he points down again, and the flight over the first of them is lost.
   */
  private ramp(h: number, low: number, stretch = 1): void {
    this.road.rise(h * this.rng.range(0.37, 0.45), Math.min(FLAT, this.hillDeg(-1)), this.lipLen(0.32 * stretch));
    this.low(low, stretch);
  }

  /**
   * Low hills, each a little lower than the last and close together: at the speed of a good dive one of them is an easy flight, and two take several good ones in a row.
   * Three in a row stand closer still, or nobody would ever get over all of them.
   */
  private low(n: number, stretch = 1): void {
    const { road, rng } = this;
    const tight = n > 2 ? 0.8 : 1;
    // At first they are no steeper than others: whoever sails over two of them without pressing lands on the face of the third.
    const steep = n > 2 ? 1 + 5 * this.d * this.d : 0;
    for (let i = 0; i < n; i++) {
      road.drop(2.45 * stretch, this.hillDeg(steep - 4), rng.range(3.3, 3.9) * tight * stretch);
      // The last one stands in front of a long slope. It only lets him go: a kick up there would take him as high as a house above it.
      const last = i === n - 1;
      road.rise(1.95 * stretch, Math.min(FLAT, this.hillDeg(steep - (last ? 16 : 6))), rng.range(2.2, 2.5) * (last ? 2 : 1) * tight * stretch);
    }
  }

  /** How many low hills stand in the next row. The rows grow as the ride goes on, and in every neighborhood from its beginning to its end. */
  private row(): number {
    const u = this.rng.next();
    const d = this.d + 0.4 * this.swell;
    return u < 0.3 - 0.15 * d ? 1 : u < 0.92 - 0.3 * d ? 2 : 3;
  }

  private rollers(n: number): void {
    for (let i = 0; i < n; i++) this.leap(1, this.rng.range(0.85, 1.1), 1.1);
  }

  /** One or two long slopes with a row of low hills behind each. */
  private range(n: number): void {
    for (let i = 0; i < n; i++) this.leap(this.row(), this.rng.range(0.9, 1.1));
  }

  /** A pump track: low, round and quick. */
  private ripples(n: number): void {
    this.leap(n);
  }

  private waves(): void {
    const n = this.rng.int(2, 3);
    for (let i = 0; i < n; i++) this.leap(this.rng.int(1, 2), this.rng.range(1, 1.25), 1.3);
  }

  /** One like the other, as the cables hang above them: a long slope, the ramp, two low hills. Whoever has found the beat of the first flies over all of them. */
  private spans(n: number): void {
    const { road } = this;
    const [h, down, bowl, up, lip] = [this.hillH(1.1), this.hillDeg(2), this.bowlLen(0.8), Math.min(FLAT, this.hillDeg(-1)), this.lipLen(0.32)];
    for (let i = 0; i < n; i++) {
      this.plunge(h, down, bowl);
      road.rise(h * 0.42, up, lip);
      this.low(2, 0.9);
    }
  }

  /** Down a steep street, over a crossing, and the next block falls away behind it. */
  private blocks(n: number): void {
    const { road } = this;
    for (let i = 0; i < n; i++) {
      this.plunge(this.hillH(0.85), this.hillDeg(1), this.bowlLen(0.8));
      road.rise(1.9, this.hillDeg(-1), 3);
      road.flat(this.rng.range(1, 3));
    }
    this.plunge(this.hillH(1), this.hillDeg(1), this.bowlLen(0.9));
    this.ramp(this.hillH(1.1), 1);
  }

  /** Short ones, close together, one like the other: whoever keeps their quick beat hops from slope to slope. */
  private steps(n: number): void {
    const { road } = this;
    const [h, down, up] = [this.hillH(0.5), this.hillDeg(-3), this.hillDeg(-6)];
    this.plunge(this.hillH(0.9), this.hillDeg(), this.bowlLen(0.75));
    for (let i = 0; i < n; i++) {
      road.rise(h * 0.72, up, 3);
      road.drop(h, down, 6);
    }
    this.ramp(this.hillH(1), 1);
  }

  private valley(): void {
    this.leap(2, 1.45, 1.1);
  }

  private descent(): void {
    const r = this.road;
    const steps = this.rng.int(2, 3);
    for (let i = 0; i < steps; i++) {
      // Whoever takes a step in the air comes down on the last slope, and needs room there.
      const last = i === steps - 1;
      const m = Math.tan(this.hillDeg(2) * DEG) / (last ? LANDING : 1);
      r.arc(this.lipLen(0.8), -m);
      r.run(this.rng.range(5, 10) + (last ? 8 : 0));
      if (!last) {
        r.arc(this.bowlLen(0.8), -Math.tan(this.rng.range(3, 8) * DEG));
        r.run(this.rng.range(2, 5));
      }
    }
    const bowl = this.bowlLen(1.1);
    r.arc(bowl, 0, (2 * -r.m) / bowl);
    this.ramp(this.hillH(1.3), 2);
  }

  /** Up in steps, behind a good run-up. */
  private climb(): void {
    const r = this.road;
    this.plunge(this.hillH(1.05), this.hillDeg(2), this.bowlLen(0.85));
    r.rise(this.hillH(0.7), this.hillDeg(1), this.lipLen(0.6));
    for (let i = this.rng.int(2, 3); i > 0; i--) {
      r.drop(3.6, this.hillDeg(-1), this.bowlLen(0.5));
      r.rise(5, this.hillDeg(-1), this.lipLen(0.55));
    }
  }

  /** Two humps of the same height. */
  private camel(): void {
    const r = this.road;
    const h = this.hillH(1.05);
    this.plunge(h, this.hillDeg(2), this.bowlLen(0.85));
    r.rise(h * 0.55, this.hillDeg(1), this.lipLen(0.6));
    r.drop(h * 0.42, this.hillDeg(0), this.bowlLen(0.55));
    r.rise(h * 0.4, this.hillDeg(-10), this.lipLen(0.9));
  }

  private tabletop(): void {
    const h = this.hillH();
    const r = this.road;
    this.plunge(h, this.hillDeg(), this.bowlLen());
    this.riseTo(h * 0.72, this.hillDeg(-1), 10);
    r.flat(this.rng.range(7, 13));
    r.crest(this.lipLen());
  }

  /** Climbs out of a bowl and ends level instead of rounding over. */
  private riseTo(h: number, deg: number, ease: number): void {
    const r = this.road;
    const m = Math.tan(deg * DEG);
    const from = r.y;
    const bowl = r.k > 0 ? (2 * m) / r.k : 9;
    r.arc(clamp(bowl, 5, 18), m);
    r.run(Math.max(0, (h - 0.5 * m * ease - (r.y - from)) / m));
    r.level(ease);
  }

  /** A level block has a railway tunnel under it, in the parts of town that have streets. */
  private railway(): void {
    const r = this.road;
    const from = this.levelFrom;
    const { surface } = this.stage;
    if (surface === 'bridge' || surface === 'park' || surface === 'hill' || r.x - from < 26 || this.deco.chance(0.12)) return;
    // Which station this is: 0 is tiles without a name, -1 the dark stretch between two stops.
    const name = [1, 0, 2, 0, 3, 0, 4, 5, 0, 6][this.stageIndex]!;
    this.track.addFeature('metro', from - 11, r.x + 1.5, r.y, r.y, this.deco.chance(0.6) ? name : -1, this.deco.int(0, 1 << 20));
  }

  /** Drops to a level street. */
  private dropTo(h: number, deg: number, ease: number): void {
    const r = this.road;
    const m = Math.tan(deg * DEG);
    const from = r.y;
    r.arc(r.lip, -m);
    r.run(Math.max(0, (h - 0.5 * m * ease - (from - r.y)) / m));
    r.level(ease);
    this.levelFrom = r.x;
  }

  /**
   * The next place opens under him: he comes flying over its first crest (`kick`), and has a long slope and a wide valley there to come down in. Bridges are climbed onto.
   */
  private arrive(up: boolean): void {
    this.road.rise(1.5, 3.5, 14);
    this.plunge(TALLEST, FLAT, this.bowlLen(1.1));
    if (up) this.road.rise(this.hillH(1), this.hillDeg(-2), this.lipLen());
    else {
      this.road.rise(this.hillH(0.35), Math.min(FLAT, this.hillDeg(-1)), this.lipLen(0.32));
      this.low(1);
    }
  }

  /**
   * The end of a neighborhood is its peak, and before a peak it gets quiet: no more low hills, but one long and gentle slope, three seconds with both wheels on the road. It is
   * the deepest of all, so nowhere does he come to a ramp faster.
   */
  private crown(): void {
    if (this.stage.last) return this.signature();
    this.road.drop(24, 13, this.bowlLen(1.4));
    this.kick();
  }

  private takeOff(h: number): void {
    this.plunge(h, this.hillDeg(1), this.bowlLen(0.95));
    this.kick();
  }

  /**
   * The great leap over the border: a crisp ramp and a shallow dip. Forty-three metres on stands the crest of the next place (`arrive`). Whoever gets over it comes down on the
   * long slope behind, well over a second after the ramp, and has never been high above the road. With low hills in the dip, or that slope right behind the ramp,
   * everybody would come down on the first of them, because that is where speed is.
   */
  private kick(): void {
    const { road } = this;
    road.rise(6, FLAT, this.lipLen(0.3));
    road.drop(4.2, 18, 7);
  }

  // ------------------------------------------------------------------ street furniture sections

  /** The first forty seconds. Everything the game is about, without a word of instruction needed. */
  private opening(): void {
    const r = this.road;
    // Russian Hill: a steep street, a crossing, and the next one falls away behind it. Whoever dives and lets go somewhere near the bottom sails over the
    // crossing and comes down on the slope behind it, a moment early or late. The second one goes deeper and throws him higher.
    r.drop(12.8, 27, 9);
    r.rise(1.8, 24, 3);
    r.flat(3);
    r.drop(14.7, 25, 9);
    r.rise(1.9, 31, 3);
    r.flat(0.5);
    this.dropTo(16, 26, 14);
    // An easy climb to get his breath back. It also brakes whoever has held on all the way: these low lips cost his legs little, a third one would throw him.
    this.riseTo(6.7, 9, 9);
    this.kicker(8.8, 20, 0.8);
  }

  /** Every other ride: three big jumps at once, never twice the same. Surprises come later. */
  private kickOff(): void {
    this.rng.pick(STARTS).forEach(([h, deg, bend], i) => {
      const height = h * this.rng.range(0.93, 1.09);
      const slope = deg + this.rng.range(-1, 1);
      if (i % 2) this.road.rise(height, slope, bend);
      else this.road.drop(height, slope, bend);
    });
  }

  private bumps(): void {
    const r = this.road;
    this.dropTo(this.hillH(0.6), this.hillDeg(-2), 11);
    const n = this.rng.int(3, 5);
    r.flat(5);
    for (let i = 0; i < n; i++) {
      r.arc(1.5, 0.2);
      r.arc(2.4, -0.2);
      r.arc(1.5, 0);
      r.flat(this.rng.range(6.5, 8.5));
    }
    r.crest(this.lipLen());
    this.leap(this.row());
  }

  /** A ramp and a rank of waiting cabs, parked where riders come down: from who just rolled to who dived all the way. `next` is the size of the hill behind them. */
  private kicker(h = this.hillH(1), slope = Math.atan(Math.tan(this.hillDeg() * DEG) / LANDING) / DEG, next = 1): void {
    const r = this.road;
    const from = r.x;
    // As long as the slopes where flights end: whoever comes over it from the hills before must not hit the street at its foot.
    this.dropTo(h, slope, 11);
    r.flat(6);
    const deg = this.rng.range(24, 27);
    const lip = addKicker(this.track, r.x - 1, 5.6, deg, this.seed);
    const m = Math.tan(deg * DEG);
    const reach = (pump: boolean): number => TerrainGenerator.flight(this.speedAtLip(from, r.x - 1, pump ? 20 : 14, pump), m, 0);
    const near = clamp(reach(false), 8, 17);
    const cabs = clamp(Math.round((reach(true) - near) / CAB_ROOM) + 1, 2, 3);
    const first = lip + near - 3;
    const end = first + cabs * CAB_ROOM;
    // And street enough to come down on from the last one, or it throws him out over the slope behind it.
    r.flat(end - r.x + 10);
    for (let i = 0; i < cabs; i++) addTaxi(this.track, first + i * CAB_ROOM, this.rng.int(0, 5), this.seed);
    this.railway();
    r.crest(8);
    this.leap(this.row(), next);
  }

  private loop(count: number, last = false): void {
    const r = this.road;
    this.dropTo(this.hillH(1.25), this.hillDeg(2), 13);
    for (let i = 0; i < count; i++) {
      r.flat(9);
      const l = addLoop(this.track, r.x, r.y, this.rng.range(4.9, 5.6), this.stageIndex);
      r.flat(l.drift + 9);
    }
    this.railway();
    r.crest(this.lipLen());
    if (last) this.takeOff(this.hillH(1));
    else this.leap(this.row());
  }

  // ------------------------------------------------------------------ gaps

  /** Speed at the end of `r`'s road for a rider who crests the start at `v0`, pumping the descent or not. */
  private speedAtLip(x0: number, x1: number, v0: number, pump: boolean): number {
    const bike = new BicyclePhysics();
    const world: RideWorld = { ground: this.track.ground, platforms: [], loops: [] };
    const input = { dive: false, lean: 0, boost: false };
    bike.spawn(world, x0, v0);
    for (let i = 0; i < 3000 && bike.x < x1 - 0.2; i++) {
      input.dive = pump && world.ground.slope(bike.x + bike.speed * 0.05) < -0.06;
      bike.step(input, world);
      if (bike.mode === 'crash') break;
    }
    return bike.speed;
  }

  /** Metres covered by a jump at slope `m` that lands `drop` lower. */
  private static flight(v: number, m: number, drop: number): number {
    const c = 1 / Math.sqrt(1 + m * m);
    const vy = v * m * c;
    return (v * c * (vy + Math.sqrt(vy * vy + 2 * PHYSICS.gravity * drop))) / PHYSICS.gravity;
  }

  /**
   * A missing piece of street. The run-up is ridden before the hole is cut: early on it is always short
   * enough for someone who never presses anything. From the second one on it asks for one good pump on the way down.
   * It is the longest and gentlest slope there is, and a stretch comes before it that hardly falls at all. Whoever shoots over the crest
   * before them, however fast, still comes down on one of the two: on the ramp he would lose the speed he needs, and nothing he could do then
   * would get him across.
   */
  private gap(scale = 1, last = false): void {
    const r = this.road;
    r.arc(9, -0.1).run(16).crest(12);
    const x0 = r.x;
    // That stretch has already brought him down a little. With the whole height on top of it, whoever never presses would clear every hole.
    const h = Math.min(TALLEST, this.hillH(0.5) + 10) - 2.5;
    r.drop(h, this.rng.range(21, 23), this.bowlLen(1.05));
    const mLip = Math.tan((this.rng.range(19, 23) - (last ? 4 : 0)) * DEG);
    const m = Math.tan(this.hillDeg(-2) * DEG);
    const from = r.y;
    r.arc(clamp((2 * m) / Math.max(0.05, r.k), 6, 16), mLip);
    r.run(Math.max(1.5, (h * 0.34 - (r.y - from)) / mLip));
    const lipX = r.x;
    const lipY = r.y;

    const lazy = this.speedAtLip(x0, lipX, PHYSICS.climbSpeed * 0.95, false);
    const pumped = this.speedAtLip(x0, lipX, PHYSICS.climbSpeed * 0.95, true);
    const drop = this.rng.range(1.2, 2.4);
    const easy = TerrainGenerator.flight(lazy, mLip, drop) * 0.66;
    const hard = TerrainGenerator.flight(pumped, mLip, drop) * 0.5;
    // On a phone held upright the far side has to be in the picture before he jumps.
    const width = clamp(lerp(easy, Math.min(hard, 20), clamp01((this.d - 0.16) / 0.05)) * scale, 5, 20);

    const f = this.track.addFeature('gap', lipX, lipX + width, lipY, lipY - drop, this.stage.gap === 'pit' ? 0 : this.stage.gap === 'river' ? 1 : 2, this.rng.int(0, 1 << 20));
    f.t = 0;
    this.track.addFeature('sign', x0 + 4, x0 + 4, 0, 0, this.stage.gap === 'pit' ? 1 : 2, 0);
    // The far side starts already tipping over, so a normal flight meets a matching slope.
    r.gap(width, -drop, -Math.tan(9 * DEG), f.data === 0 || this.stage.surface === 'bridge' ? 0 : POND_DROP, f.data === 2);
    r.crest(6);
    // Behind it a slope as long and as gentle as those where the other flights end. Whoever comes over the hole fast is up there for a second and a half,
    // and the next hill must not stand where he comes down.
    const far = m / LANDING;
    r.arc(5, -far);
    r.run(this.rng.range(21, 26) * LANDING);
    const bowl = this.bowlLen(1.1);
    r.arc(bowl, 0, (2 * far) / bowl);
    if (last) this.kick();
    else this.ramp(this.hillH(1.2), this.row());
  }

  // ------------------------------------------------------------------ second storeys

  private line(kind: 'star' | 'pizza' | 'bell' | 'coffee', x0: number, x1: number, y: (x: number) => number, step = 2.6): void {
    for (let x = x0; x <= x1; x += step) this.track.addPickup(kind, x, y(x) + 1.35);
  }

  /** A row of flat roofs above a quiet street. You need real speed off the kicker to get up there. */
  private rooftops(n: number): void {
    const r = this.road;
    const { rng, track } = this;
    this.dropTo(this.hillH(1.2) + 1, this.hillDeg(1), 12);
    r.flat(7);
    const street = r.y;
    const lip = addKicker(this.track, r.x - 1, 7.3, 35, this.seed);
    let x = lip + rng.range(6.5, 7.5);
    let y = street + 5.15;
    const first = x;
    let lastRoof: Platform | null = null;
    // Neighbours never have the same walls or the same shops.
    const paint = rng.int(0, 7);
    const shops = rng.int(0, 1 << 20);
    for (let i = 0; i < n; i++) {
      const len = rng.range(13, 18);
      const crown = rng.range(-0.5, 0.35);
      const p = addDeck(track, 'roof', (b) => {
        b.arc(len * 0.3, crown / (len * 0.35));
        b.arc(len * 0.4, -crown / (len * 0.35));
        b.arc(len * 0.3, i === n - 1 ? 0.12 : 0.04);
      }, x, y, 0);
      const f = track.addFeature('roof', p.x0, p.x1, street, y, (paint + i * 3) % 8, shops + i * 3);
      f.platform = p;
      if (i === n - 1) lastRoof = p;
      else if (rng.chance(0.7)) this.line('star', p.x0 + 3, p.x1 - 3, (sx) => p.curve.y(sx), 2.8);
      x += len + rng.range(3.2, 4.6);
      y = clamp(y + rng.range(-0.8, 0.6), street + 5.1, street + 6);
    }
    if (lastRoof) {
      const roof = lastRoof;
      if (rng.chance(0.4)) track.addPickup('bell', roof.x1 - 4, roof.curve.y(roof.x1 - 4) + 1.5);
      else track.addPickup('pizza', roof.x1 - 4, roof.curve.y(roof.x1 - 4) + 1.4);
    }
    const end = lastRoof ? lastRoof.x1 + 3 : x;
    r.flat(end - r.x);
    track.addPickup('coffee', (first + end) / 2, street + 1.3);
    this.railway();
    r.crest(9);
    this.leap(this.row(), 1.05);
  }

  /** Let go to ride up the planks, hold to stay on the street underneath. */
  private scaffold(long = 1): void {
    const r = this.road;
    const { rng, track } = this;
    this.dropTo(this.hillH(0.85), this.hillDeg(-1), 11);
    r.flat(8);
    const street = r.y;
    const x0 = r.x;
    track.addFeature('sign', x0 - 7, x0 - 7, 0, 0, 3, 0);
    const top = 4.3;
    const decks = Math.round(rng.range(3, 4) * long);
    const p = addDeck(track, 'scaffold', (b) => {
      const m = Math.tan(21 * DEG);
      b.arc(4, m);
      b.run((top - m * 4 * 0.5 - m * 4.5 * 0.5) / m);
      b.arc(4.5, 0);
      for (let i = 0; i < decks; i++) {
        const dip = rng.range(0.05, 0.13);
        b.run(rng.range(2.5, 4));
        b.arc(2.6, -dip);
        b.arc(3.6, dip * 1.05);
        b.arc(2.6, 0);
      }
      b.arc(4, Math.tan(9 * DEG));
      b.run(1.2);
    }, x0, street, 0);
    p.entry = 'release';
    const f = track.addFeature('scaffold', p.x0, p.x1, street, street + top, 0, rng.int(0, 1 << 20));
    f.platform = p;
    this.line('star', x0 + 13, p.x1 - 6, (sx) => p.curve.y(sx), 3.1);
    if (rng.chance(0.45)) track.addPickup('pizza', p.x1 + 3, p.curve.y(p.x1) + 2.1);
    r.flat(p.x1 - r.x + 3.5);
    track.addPickup('coffee', x0 + 12, street + 1.3);
    this.railway();
    r.crest(9);
    this.leap(this.row(), 1.05);
  }

  /** Striped awnings that throw you back into the sky. */
  private awnings(): void {
    const r = this.road;
    const { rng, track } = this;
    this.dropTo(this.hillH(1.1), this.hillDeg(), 11);
    r.flat(6);
    const street = r.y;
    const lip = addKicker(this.track, r.x - 1, 5.8, 31, this.seed);
    const n = rng.int(2, 3) + (this.d > 0.6 ? 1 : 0);
    let x = lip + rng.range(9, 11);
    for (let i = 0; i < n; i++) {
      const len = 6.4;
      const p = addDeck(track, 'awning', (b) => {
        b.arc(len / 2, 0, -0.02);
        b.arc(len / 2, -0.04);
      }, x, street + 3.1, 0.06);
      p.bounce = 0.82;
      p.style = rng.int(0, 3);
      const f = track.addFeature('awning', p.x0, p.x1, street, street + 3.1, p.style, rng.int(0, 1 << 20));
      f.platform = p;
      const mid = x + len / 2;
      if (i < n - 1) this.line('star', mid + 4, mid + 12, (sx) => street + 5.6 - 0.09 * (sx - mid - 8) ** 2, 2.7);
      x += rng.range(15.5, 17.5);
    }
    const end = x - 5;
    r.flat(end - r.x);
    track.addPickup(rng.chance(0.3) ? 'bell' : 'pizza', end - 1, street + 6.4);
    this.railway();
    r.crest(9);
    this.leap(this.row(), 1.05);
  }

  // ------------------------------------------------------------------ underground

  /** Hold at the stairs to drop into the station; come out fast, through the opening down the block. */
  private subway(): void {
    const r = this.road;
    const { rng, track } = this;
    this.dropTo(this.hillH(0.8), this.hillDeg(-1), 11);
    r.flat(9);
    const street = r.y;
    const x0 = r.x;
    track.addFeature('sign', x0 - 8, x0 - 8, 0, 0, 4, 0);
    const depth = 6.8;
    const p = addDeck(track, 'tunnel', (b) => {
      const m = Math.tan(31 * DEG);
      b.arc(3, -m);
      b.run((depth - m * 3 * 0.5 - 0.7026 * m * 9) / m);
      b.arc(9, 0, (2 * m) / 9);
      const waves = rng.int(2, 3);
      b.arc(5, 0.16);
      for (let i = 0; i < waves; i++) {
        b.arc(6.5, -0.17);
        b.arc(6.5, 0.16);
      }
      b.arc(5, 0, 0.05);
      const up = Math.tan(27 * DEG);
      b.arc(8, up);
      b.run((street - b.y) / up);
    }, x0, street, 0);
    p.entry = 'dive';
    p.under = true;
    const upLen = 9.6;
    const open = p.x1 - upLen;
    const f = track.addFeature('subway', p.x0, p.x1, street, open, 0, rng.int(0, 1 << 20));
    f.platform = p;
    this.line('star', x0 + 15, open - 4, (sx) => p.curve.y(sx), 2.7);
    track.addPickup('coffee', x0 + 10, p.curve.y(x0 + 10) + 1.4);
    if (rng.chance(0.4)) track.addPickup('bell', p.x1 + 5, street + 4.2);

    // Street level, then the opening. Falling in lands you safely on the way out.
    r.flat(open - r.x);
    const g = track.addFeature('gap', open, p.x1, street, street, 3, 0);
    g.platform = p;
    r.gap(upLen, 0, 0);
    r.flat(7);
    r.crest(9);
    this.leap(this.row(), 1.1);
  }

  // ------------------------------------------------------------------ signature moments

  private signature(): void {
    const r = this.road;
    const { rng, track } = this;
    if (!this.opts.first || this.track.legs.length > 2) this.postcardFor = this.stageIndex;
    switch (this.stageIndex) {
      case RUSSIAN_HILL: // Over the roofs of whatever waits at the crossing, and down the next block.
        this.kicker();
        return this.leap(2, 1.1);
      case GOLDEN_GATE: // One long run down the middle of the span and out over the strait.
        this.descent();
        return this.gap(1.05, true);
      case OCEAN_BEACH: // Along the row, from roof to roof, with the sea beside him.
        return this.rooftops(5);
      case HAIGHT: // The scaffold of the painters. They are never done.
        return this.scaffold(1.9);
      case TWIN_PEAKS: { // Two of them, side by side, and both are the highest.
        const h = 19;
        this.plunge(h, 31, 17);
        r.rise(h * 0.85, 24, 10);
        return this.takeOff(h);
      }
      case PARK_STAGE: { // The great lawn, then the lake.
        const h = 19;
        this.plunge(h, 31, 18);
        r.rise(h * 0.72, 29, 12);
        return this.gap(1, true);
      }
      case MISSION: // Down the whole length of the park and over the lowriders.
        this.descent();
        return this.kicker();
      case CHINATOWN: // Twice around under the lanterns.
        return this.loop(2, true);
      case BAY_BRIDGE: { // Up the great cable to the top of the tower and down the other side.
        this.dropTo(this.hillH(0.9), 26, 12);
        r.flat(8);
        const deck = r.y;
        const x0 = r.x;
        track.addFeature('sign', x0 - 7, x0 - 7, 0, 0, 5, 0);
        const up = 15.5;
        const p = addDeck(track, 'cable', (b) => {
          b.arc(16, 0.34);
          b.arc(18, 0.62);
          b.run(Math.max(0, (deck + up - 1.2 - b.y) / 0.62));
          b.arc(5, 0.02);
          b.run(3);
          b.arc(5, -0.62);
          b.run(6);
          b.arc(20, -0.3);
          b.arc(15, 0.1);
        }, x0, deck, 0);
        p.entry = 'release';
        const f = track.addFeature('cable', p.x0, p.x1, deck, deck + up, 0, rng.int(0, 1 << 20));
        f.platform = p;
        this.line('star', x0 + 10, p.x1 - 10, (sx) => p.curve.y(sx), 4.2);
        let top = x0;
        for (let sx = x0; sx < p.x1; sx += 1) if (p.curve.y(sx) > p.curve.y(top)) top = sx;
        track.addPickup('bell', top, p.curve.y(top) + 1.7);
        track.addFeature('tower', top - 3.4, top + 3.4, deck, p.curve.y(top), 1, 0);
        r.flat(p.x1 - r.x + 3);
        r.crest(9);
        return this.takeOff(this.hillH(0.8));
      }
      default: // Out over the harbour and into a new day.
        this.valley();
        return this.gap(1.05, true);
    }
  }

  // ------------------------------------------------------------------ scouting

  /**
   * Rides the finished road and leaves stars where a good rider actually flew. Doubles as a check that
   * the course can be ridden: if the scout ever goes down it simply gets up again, and the tests count it.
   */
  private scoutAhead(target: number, maxSteps: number): void {
    const { scout, track, pilot } = this;
    if (!this.scoutStarted) {
      this.scoutStarted = true;
      scout.ghost = true;
      scout.spawn(track, 0, this.opts.intro ? PHYSICS.startSpeed : PHYSICS.rollSpeed);
      scout.listener = {
        onTakeoff: () => {
          this.pathLen = 0;
        },
        onLand: (_b, l) => this.leaveStars(l.airtime),
        onCrash: () => {
          this.scoutCrashes++;
        },
      };
    }
    const limit = Math.min(target, this.road.x - SCOUT_MARGIN);
    for (let i = 0; i < maxSteps && scout.cx < limit; i++) {
      if (scout.mode === 'ground' && scout.groundTime < PHYSICS_DT * 1.5) pilot.prefer = this.deco.chance(0.5) ? 'high' : 'low';
      scout.step(pilot.decide(scout, track, PHYSICS_DT), track);
      if (scout.mode === 'air' && scout.airborneAnnounced && this.pathLen < 598 * 3) {
        this.path[this.pathLen++] = scout.cx;
        this.path[this.pathLen++] = scout.cy;
        this.path[this.pathLen++] = scout.airTime;
      } else if (scout.mode === 'crash' && scout.crashTime > 0.5) {
        scout.spawn(track, track.safeSpot(scout.cx + 1), PHYSICS.climbSpeed + 3);
      }
      this.groundTreats();
    }
  }

  /** How often the scout went down so far. */
  get scoutFalls(): number {
    return this.scoutCrashes;
  }

  private groundTreats(): void {
    const { scout, track, deco } = this;
    if (scout.mode !== 'ground' || scout.platform) return;
    if (scout.x - this.lastCoffeeX > 150 && scout.slopeAngle > -0.05 && scout.slopeAngle < 0.2 && scout.curvature > 0) {
      this.lastCoffeeX = scout.x + deco.range(-20, 60);
      track.addPickup('coffee', scout.x, scout.y + 1.35);
    } else if (scout.x - this.lastArcX > 55 && scout.slopeAngle < -0.32 && scout.curvature > -0.01) {
      // A row down the ramp says "hold here" better than a tutorial could.
      this.lastArcX = scout.x + 8;
      for (let i = 0; i < 4; i++) {
        const x = scout.x + 1.5 + i * 2.3;
        if (!track.ground.isGap(x)) track.addPickup('star', x, track.ground.y(x) + 1.3);
      }
    }
  }

  private leaveStars(airtime: number): void {
    const { path, deco, track } = this;
    const n = this.pathLen / 3;
    this.pathLen = 0;
    if (n < 40 || airtime < 0.5) return;
    const at = (t: number, c: number): number => path[Math.min(n - 1, Math.max(0, Math.round(t * (n - 1)))) * 3 + c]!;
    const x0 = at(0, 0);
    const span = at(1, 0) - x0;
    // The scout is faster than most, and flies higher. What he leaves up there hangs a little lower, where others come by as well, and he still gets it himself.
    const hang = (t: number): number => {
      const [lip, y] = [at(0, 1), at(t, 1)];
      return y > lip ? lerp(lip, y, 0.7) : y;
    };

    // Something special just before the top of the biggest flights.
    let topT = 0;
    let topY = -Infinity;
    for (let i = 0; i < n; i += 4) {
      if (path[i * 3 + 1]! > topY) {
        topY = path[i * 3 + 1]!;
        topT = i / (n - 1);
      }
    }
    if (this.postcardFor >= 0 && airtime > 0.7) {
      track.addPickup('postcard', at(topT * 0.85, 0), hang(topT * 0.85) + 0.3, this.postcardFor);
      this.postcardFor = -1;
      this.lastArcX = x0 + span;
      return;
    }
    if (x0 - this.lastPizzaX > 450 && airtime > 0.85) {
      this.lastPizzaX = x0;
      track.addPickup('pizza', at(topT * 0.85, 0), hang(topT * 0.85) + 0.2);
      this.lastArcX = x0 + span;
      return;
    }
    if (x0 - this.lastArcX < 16 || !deco.chance(0.78)) return;
    this.lastArcX = x0 + span;
    const count = clamp(Math.round((span * 0.74) / 2.7), 3, 9);
    const from = 0.16;
    const to = 0.9;
    for (let i = 0; i < count; i++) {
      const t = lerp(from, to, count === 1 ? 0.5 : i / (count - 1));
      track.addPickup('star', at(t, 0), hang(t));
    }
  }
}

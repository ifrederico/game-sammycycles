import { BicyclePhysics, createPose, type CrashCause, type Landing, type RideInput, type RideListener } from '../physics/BicyclePhysics.ts';
import { BIKE, PHYSICS, PHYSICS_DT } from '../physics/PhysicsConfig.ts';
import type { LoopTrack, Platform } from '../physics/TerrainPhysics.ts';
import { Autopilot } from '../player/Autopilot.ts';
import { Scout } from '../player/Scout.ts';
import { Scoring } from '../systems/Scoring.ts';
import { TerrainGenerator } from '../world/TerrainGenerator.ts';
import { smoothstep } from '../utils/Math.ts';
import { Track, hillsBetween, type Pickup } from '../world/Track.ts';
import { EASY, curveDifficulty, paceAt } from './Difficulty.ts';
import { BOOST_FROM, GAME, POINTS } from './GameConfig.ts';
import type { RideSetup } from './GameModes.ts';

/** Metres of level road before the start of somebody's very first ride: a second and a half more, to read one line. */
const RUN_UP = 16;

export type RidePhase = 'riding' | 'down' | 'over';

/** Everything the outside world may want to react to: sound, sparks, letters on the screen. */
export interface SessionListener {
  onTakeoff?(): void;
  onHop?(strength: number): void;
  onLand?(l: Landing, streak: number, raised: boolean, hills: number): void;
  onComboLost?(streak: number): void;
  onBounce?(p: Platform, speed: number): void;
  onPickup?(p: Pickup): void;
  onLedge?(): void;
  onCrash?(cause: CrashCause): void;
  onRemount?(fromX: number): void;
  onHelmet?(count: number): void;
  onStage?(stage: number, cycle: number): void;
  onBest?(): void;
  onRoute?(p: Platform): void;
  onLoop?(l: LoopTrack, done: boolean): void;
  onBoost?(on: boolean): void;
  onWheel?(front: boolean, up: boolean, force: number): void;
  /** Off one wheel: he (or his bicycle) hits the road, for the first time or again. */
  onThud?(sammy: boolean, force: number): void;
  /** The end of a stretch on one wheel. */
  onOneWheel?(metres: number, back: boolean, points: number): void;
  onOver?(): void;
}

/** Seconds a trick on the title street takes. */
const TRICK = 1.4;
/** One foot on the road. */
const STANDING: RideInput = { dive: false, lean: 0, boost: false, brake: true };

/** One ride from the first pedal stroke to the last. Pure game logic: no pixels, no sound, no clock. */
export class Session implements RideListener {
  readonly track = new Track();
  /** A new one for every ride: nothing of the last ride may linger, or a recording would not repeat it. */
  bike = new BicyclePhysics();
  readonly scoring = new Scoring();
  readonly pose = createPose();
  readonly input: RideInput = { dive: false, lean: 0, boost: false };
  /** Grows the hills. */
  gen!: TerrainGenerator;
  setup: RideSetup = { mode: 'endless', seed: 1, stage: 0, stay: false, intro: true, auto: false, best: 0 };
  listener: SessionListener = {};
  /** Sees the input of every step before it is ridden. */
  recorder: { take(s: Session, input: RideInput): void } | null = null;

  phase: RidePhase = 'riding';
  helmets: number = GAME.helmets;
  stage = 0;
  cycle = 0;
  /** Where the neighborhood begins that was entered last. */
  private border = 0;
  /** Seconds since the ride ended. */
  overTime = 0;
  bestPassed = false;
  time = 0;

  private pilot = new Autopilot();
  private ticks = 0;
  /** When he got up last. */
  private upAt = -9;
  /** Metres he has come without his bicycle under him in this ride, and where he lost it. */
  slid = 0;
  private fellAt = 0;
  /** Metres on one wheel a step ago, and on which. */
  private wheeled = 0;
  private onBack = true;
  private wasBoosting = false;
  private pilotMood = 0;
  /** Tricks on the title street: seconds until the next one, seconds left of this one, and how many there were. */
  private readonly scout = new Scout();
  private trickIn = 0;
  private trickFor = 0;
  private tricks = 0;
  /** After the last fall Sammy gets up and waits. */
  private parked = false;
  /** Sammy stops for a while, as soon as the road allows it. For the menus. */
  halt = false;
  private halting = 0;

  start(setup: RideSetup): void {
    this.setup = setup;
    this.track.clear();
    this.gen = new TerrainGenerator(this.track, { seed: setup.seed, startStage: setup.stage, intro: setup.intro, stay: setup.stay, first: setup.first, difficulty: setup.auto ? EASY : curveDifficulty });
    this.gen.update(0, true);
    this.scoring.reset();
    this.bike = new BicyclePhysics();
    this.pilot = new Autopilot();
    this.pilotMood = this.trickFor = this.tricks = 0;
    this.trickIn = 0.4;
    this.bike.listener = this;
    this.bike.boostEnergy = setup.auto ? 0 : 0.25;
    this.bike.safeTime = 0;
    this.bike.spawn(this.track, setup.first ? -RUN_UP : 0, PHYSICS.startSpeed);
    this.phase = 'riding';
    this.helmets = GAME.helmets;
    this.stage = setup.stage;
    this.cycle = 0;
    this.border = this.track.legs[0]!.x0;
    this.overTime = this.time = 0;
    this.bestPassed = setup.best <= 50;
    this.ticks = 0;
    this.upAt = -9;
    this.wheeled = this.slid = 0;
    this.wasBoosting = false;
    this.input.dive = this.input.boost = false;
    this.input.lean = 0;
    this.parked = this.halt = false;
  }

  get distance(): number {
    return this.scoring.stats.distance;
  }

  /** How fast the clock of the bicycle runs. */
  get pace(): number {
    return this.setup.auto ? 1 : paceAt(this.distance);
  }

  /** m/s as one sees them. */
  get speed(): number {
    return this.bike.speed * this.pace;
  }

  /** 0..1: how dangerously fast he is. Everything that shows it or sounds like it goes by this one number. */
  get danger(): number {
    return this.phase === 'riding' ? smoothstep(PHYSICS.dangerFrom, PHYSICS.dangerFull, this.speed) : 0;
  }

  /** He is back on the bicycle, but only just. */
  get fresh(): boolean {
    return this.phase === 'riding' && this.time - this.upAt < GAME.safeSeconds;
  }

  /** By how much more of the street the picture has to show than usual: all of a loop. */
  get wide(): number {
    const { bike } = this;
    if (bike.platform?.kind === 'cable') return 0.1;
    return bike.mode === 'loop' ? 0.14 : 0;
  }

  step(dt = PHYSICS_DT): void {
    const { bike, track, scoring, setup } = this;
    this.time += dt;
    if (this.parked) {
      this.overTime += dt;
      return;
    }
    let input = this.input;
    this.recorder?.take(this, input);
    if (setup.auto) {
      if ((this.pilotMood -= dt) < 0) {
        this.pilotMood = 2.5;
        this.pilot.prefer = this.pilot.prefer === 'high' ? 'low' : 'high';
      }
      input = this.pilot.decide(bike, track, dt);
      input.lean = this.showOff(dt);
      this.halting = this.halt ? this.halting + dt : 0;
      if (this.halt && this.canStop()) input = STANDING;
    }

    bike.step(input, track, dt * this.pace);
    if (++this.ticks % 2 === 0) {
      this.gen.update(bike.cx);
      if (this.ticks % 240 === 0) track.dropBefore(bike.cx - GAME.keepBehind);
    }

    if (this.phase === 'over') {
      this.overTime += dt;
      if (this.overTime > 0.35) {
        const from = bike.cx;
        bike.spawn(track, track.safeSpot(bike.cx - 1), 0);
        this.parked = true;
        this.listener.onRemount?.(from);
      }
      return;
    }
    if (this.phase !== 'down') {
      this.pickups();
      if (bike.mode !== 'crash') scoring.travel(Math.max(0, bike.cx - this.slid), this.speed, dt);
      this.oneWheel();
      if (bike.boosting !== this.wasBoosting) {
        this.wasBoosting = bike.boosting;
        if (bike.boosting && this.phase === 'riding') scoring.stats.boosts++;
        this.listener.onBoost?.(bike.boosting);
      }
    }
    for (const p of track.pickups) if (p.taken) p.t += dt;

    if (!this.bestPassed && this.phase === 'riding' && scoring.stats.distance > setup.best) {
      this.bestPassed = true;
      this.listener.onBest?.();
    }
    const leg = track.legAt(bike.cx);
    // Whoever gets up again a little before the border has arrived already.
    if (leg.x0 > this.border && bike.cx > leg.x0) {
      this.border = leg.x0;
      this.stage = leg.stage;
      this.cycle = leg.cycle;
      if (this.phase === 'riding') scoring.stats.neighborhoods++;
      this.listener.onStage?.(leg.stage, leg.cycle);
    }

    if (this.phase === 'down') {
      const hole = bike.lake === -Infinity && !bike.platform && track.ground.isGap(bike.cx);
      // Whoever slides for longer sits there for as long as anybody else.
      if (bike.crashTime > (hole ? GAME.holeSeconds : GAME.crashSeconds + (bike.tumble.kind ? GAME.slideSeconds * bike.tumble.swift : 0))) this.remount();
    }
  }

  /** On the title street he shows what the bike can do, wherever the road leaves him the time for it: up on one wheel, and down again. */
  private showOff(dt: number): number {
    const { bike, track } = this;
    if (this.trickFor > 0) {
      this.trickFor = bike.mode === 'ground' ? this.trickFor - dt : 0;
      return this.tricks % 3 === 2 ? 1 : -1;
    }
    this.trickIn -= dt;
    if (this.trickIn > 0 || bike.mode !== 'ground' || bike.platform || bike.under || bike.diving || bike.groundTime < 0.2) return 0;
    this.trickIn = 0.1;
    if (this.scout.wheels(bike, track, this.tricks % 3 === 1 ? 1 : -1, 0, TRICK) < 9) return 0;
    this.tricks++;
    this.trickFor = TRICK;
    this.trickIn = 1.6;
    return 0;
  }

  /** Stands in the next dip at once, without the way there. */
  rest(): void {
    const { bike, track: { ground } } = this;
    for (let x = bike.cx - 1; x < bike.cx + 120; x += 0.5) {
      if (ground.slope(x) > 0 || ground.slope(x + 0.5) <= 0 || ground.isGap(x - 4) || ground.isGap(x + 4)) continue;
      bike.spawn(this.track, x, 0);
      break;
    }
    this.halt = true;
  }

  /** Somewhere level, if that comes up within a few seconds, and without a hole in the way. */
  private canStop(): boolean {
    const { cx, speed, mode, platform } = this.bike;
    if (speed < 1) return true;
    if (mode !== 'ground' || platform) return false;
    const end = cx + (speed * speed) / 26 + 2;
    if (this.halting < 3 && Math.abs(this.track.ground.slope(end - 2)) > 0.12) return false;
    for (let x = cx; x <= end; x += 0.5) if (this.track.ground.isGap(x)) return false;
    return true;
  }

  // ------------------------------------------------------------------ the street

  private pickups(): void {
    const { bike, track, scoring } = this;
    if (bike.mode === 'crash') return;
    const s = scoring.stats;
    for (const p of track.pickups) {
      if (p.taken) continue;
      const dx = p.x - bike.cx;
      if (dx > 4) continue;
      const reach = p.kind === 'star' ? 1.6 : 1.95;
      const dy = p.y - bike.cy;
      if (Math.abs(dx) > reach || Math.abs(dy) > reach + 0.25) continue;
      p.taken = true;
      p.t = 0;
      if (p.kind === 'star') {
        s.stars++;
        scoring.add(POINTS.star);
        bike.addBoost(BOOST_FROM.star);
      } else if (p.kind === 'coffee') {
        s.coffees++;
        scoring.add(POINTS.coffee);
        bike.addBoost(BOOST_FROM.coffee);
      } else if (p.kind === 'pizza') {
        s.pizzas++;
        scoring.add(POINTS.pizza);
      } else if (p.kind === 'bell') {
        s.bells++;
        scoring.add(POINTS.bell);
        this.mend();
      } else {
        s.postcards++;
        scoring.add(POINTS.postcard);
      }
      this.listener.onPickup?.(p);
    }
  }

  /** Only what is beautiful brings a helmet back: a long chain of perfect landings, or a golden bell. Those hang on roofs and scaffolds, where one has to fly to. */
  private mend(): void {
    if (this.helmets >= GAME.helmets) return;
    this.helmets++;
    this.listener.onHelmet?.(this.helmets);
  }

  private oneWheel(): void {
    const { bike } = this;
    const more = bike.oneWheel - this.wheeled;
    if (more < 0) this.payWheel();
    // While he is up there, every metre goes into the tank. A fire that burns eats half of it: with enough speed it would never go out.
    else if (this.phase === 'riding') bike.addBoost(more * (bike.tip > 0 ? BOOST_FROM.wheelie : BOOST_FROM.nose) * (bike.boosting ? 0.5 : 1));
    this.wheeled = bike.oneWheel;
    if (bike.tip !== 0) this.onBack = bike.tip > 0;
  }

  /** Riding on one wheel is paid by the metre, once the other one is down again. */
  private payWheel(): void {
    const { scoring, wheeled, onBack } = this;
    this.wheeled = 0;
    if (wheeled <= 5 || this.phase !== 'riding') return;
    const s = scoring.stats;
    if (onBack) {
      s.wheelie += wheeled;
      s.longestWheelie = Math.max(s.longestWheelie, wheeled);
    } else {
      s.nose += wheeled;
      s.longestNose = Math.max(s.longestNose, wheeled);
    }
    const points = scoring.add(Math.floor(wheeled) * (onBack ? POINTS.wheeliePerMetre : POINTS.nosePerMetre));
    this.listener.onOneWheel?.(wheeled, onBack, points);
  }

  // ------------------------------------------------------------------ falling and getting up

  private remount(): void {
    const { bike, track } = this;
    if (this.helmets <= 0) {
      this.phase = 'over';
      this.overTime = 0;
      return;
    }
    const from = bike.cx;
    if (bike.tumble.kind) this.slid += Math.max(0, from - this.fellAt);
    bike.spawn(track, track.safeSpot(bike.cx + 1), GAME.remountSpeed);
    bike.spurt = true;
    bike.safeTime = this.cycle === 0 ? GAME.spareSeconds : GAME.safeSeconds;
    this.upAt = this.time;
    this.phase = 'riding';
    this.listener.onRemount?.(from);
  }

  // ------------------------------------------------------------------ what the bike reports

  onTakeoff(): void {
    this.listener.onTakeoff?.();
  }

  onHop(_b: BicyclePhysics, strength: number): void {
    this.listener.onHop?.(strength);
  }

  onLand(bike: BicyclePhysics, l: Landing): void {
    if (l.airtime < 0.16) return;
    const { scoring } = this;
    const counts = this.phase === 'riding';
    const hills = l.airtime > 0.5 ? hillsBetween(this.track.ground, l.x - l.distance, l.x) : 0;
    const row = Math.floor(scoring.streak / GAME.mendRow);
    const raised = counts && scoring.land(l, hills);
    if (Math.floor(scoring.streak / GAME.mendRow) > row) this.mend();
    if (l.quality === 'perfect') bike.addBoost(BOOST_FROM.perfect);
    if (l.flips !== 0 && l.quality !== 'poor') bike.addBoost(BOOST_FROM.flip * Math.abs(l.flips));
    if (counts && l.quality === 'poor') this.loseCombo();
    this.listener.onLand?.(l, scoring.streak, raised, hills);
  }

  private loseCombo(): void {
    const lost = this.scoring.breakCombo();
    if (lost >= 2) this.listener.onComboLost?.(lost);
  }

  onBounce(_b: BicyclePhysics, p: Platform, speed: number): void {
    p.wobble = 0.001;
    if (this.phase === 'riding') {
      if (p.kind === 'taxi') this.scoring.stats.taxis++;
      this.scoring.add(POINTS.taxi);
    }
    this.listener.onBounce?.(p, speed);
  }

  onWheel(_b: BicyclePhysics, front: boolean, up: boolean, force: number): void {
    this.listener.onWheel?.(front, up, force);
  }

  onThud(_b: BicyclePhysics, sammy: boolean, force: number): void {
    this.listener.onThud?.(sammy, force);
  }

  onLedge(): void {
    this.listener.onLedge?.();
  }

  onCrash(_b: BicyclePhysics, cause: CrashCause): void {
    this.wheeled = 0;
    // A ride that is decided cannot be lost, or brought back to life.
    if (this.phase !== 'riding') return;
    this.scoring.fall();
    this.loseCombo();
    this.phase = 'down';
    this.fellAt = this.bike.cx;
    // Nobody loses two in one breath on the first lap.
    if (this.cycle > 0 || this.bike.safeTime <= 0) this.helmets = Math.max(0, this.helmets - 1);
    this.listener.onCrash?.(cause);
    if (this.helmets <= 0) this.listener.onOver?.();
  }

  onPlatform(b: BicyclePhysics, p: Platform): void {
    // Whoever only drops through the hole at the far end has not taken the subway.
    if (p.under && this.track.ground.isGap(b.cx)) return;
    if (p.kind === 'scaffold' || p.kind === 'tunnel' || p.kind === 'cable' || p.kind === 'roof') {
      if (p.wobble === 0) {
        p.wobble = 0.001;
        if (this.phase !== 'riding') return;
        this.scoring.stats.routes++;
        this.scoring.add(POINTS.route);
        this.listener.onRoute?.(p);
      }
    }
  }

  onLoopStart(_b: BicyclePhysics, l: LoopTrack): void {
    this.listener.onLoop?.(l, false);
  }

  onLoopEnd(bike: BicyclePhysics, l: LoopTrack): void {
    if (this.phase === 'riding') {
      this.scoring.stats.loops++;
      this.scoring.style(POINTS.loop);
    }
    bike.addBoost(BOOST_FROM.loop);
    this.listener.onLoop?.(l, true);
  }

  /** Clearance under the wheels, for the camera, the shadow and the wind. */
  heightAboveRoad(): number {
    const { bike } = this;
    if (bike.mode === 'ground') return 0;
    return Math.max(0, bike.cy - BIKE.comHeight - this.surfaceY(bike.cx, bike.cy));
  }

  /** The highest surface at or below a point. */
  surfaceY(x: number, below: number): number {
    const { track, bike } = this;
    let y = track.ground.y(x);
    if (bike.under) y = -Infinity;
    for (const p of track.platforms) {
      if (!p.covers(x) || p.under !== bike.under) continue;
      const py = p.curve.y(x);
      // Lying on it counts as well.
      if (py < below - (bike.mode === 'crash' ? 0.2 : BIKE.comHeight * 0.5) && py > y) y = py;
    }
    return Number.isFinite(y) ? y : track.ground.y(x);
  }
}

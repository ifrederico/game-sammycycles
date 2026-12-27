import type { Atlas, Sprite } from '../art/Atlas.ts';
import { ANIMS } from '../art/Figure.ts';
import { OUTFITS } from '../art/people/Outfits.ts';
import { PPM } from '../game/GameConfig.ts';
import type { Session } from '../game/Session.ts';
import type { Atmosphere } from '../rendering/Lighting.ts';
import type { Renderer } from '../rendering/Renderer.ts';
import type { Nature } from './Nature.ts';
import type { Park } from './Park.ts';
import { clamp, mod, smoothstep } from '../utils/Math.ts';
import { Rng, hash2 } from '../utils/Random.ts';
import type { Plot } from './bay/View.ts';
import type { Buildings } from './Buildings.ts';
import { DRESSING, type Dressing, type Mix } from './Neighborhoods.ts';
import type { Spots } from '../systems/StreetSound.ts';
import { STAGES } from './Stages.ts';
import type { Track } from './Track.ts';
import { sway } from './Sway.ts';
import { drawVehicle, rests, stance } from './Vehicle.ts';

export const DOGS: readonly string[] = ['dog', 'corgi', 'poodle'];

/** Pixels from the hand of whoever walks a dog to the dog. */
const LEAD = 24;

/** Metres per second. One is late, one is seventy-eight, and one has a skateboard. */
const PACE: Readonly<Record<string, number>> = { 'ped-0': 1.45, 'ped-1': 0.62, 'ped-2': 1, 'ped-3': 0.95, 'ped-7': 2.4, 'ped-8': 1.25 };
/** Metres between places where something may stand. */
const SLOT = 7;
/** How far outside the picture things are kept, in pixels: somebody from out there may walk in. */
const ROAM = 450;

interface Prop {
  /** World pixel, offset into the pavement, and what to draw. */
  x: number;
  lift: number;
  name: string;
  anim: number;
  fps: number;
  seed: number;
  flip: boolean;
  /** Paler than everything else on the pavement. */
  pale?: boolean;
}

interface Walker {
  x: number;
  lift: number;
  family: string;
  /** The same person in other clothes, or somebody else entirely. */
  look: string;
  speed: number;
  range: number;
  /** Seconds spent standing about at either end. */
  rest: number;
  seed: number;
  /** Seconds since they noticed Sammy, seconds since he shot past, and seconds spent looking at him instead of walking. */
  seen?: number;
  passed?: number;
  held?: number;
  /** Seconds since Sammy came off in front of them, and since he is up again. Undefined: nothing has happened. */
  shock?: number;
  relief?: number;
  /** A jump aside: seconds since it began, and pixels to where they come down. */
  leap?: number;
  by?: number;
}

interface Slot {
  back: Prop[];
  props: Prop[];
  /** Whoever lives here. Nobody else has this stretch of pavement. */
  walkers: Walker[];
  /** Joggers and cyclists on their way through. */
  passers: Walker[];
  lamp: Prop | null;
  parked: Prop | null;
  /** World pixels where there is somebody or something to look at. */
  from: number;
  to: number;
}

/** Seconds that people stop for Sammy. */
const LOOK = 2.6;
/** Pixels from which they see him fall, seconds until they take their hands down again, and seconds that they are glad when he is back on his bicycle. */
const SEES = 190;
const SHOCK = 2.4;
const RELIEF = 1.4;
/** Whoever would be behind him where he comes to rest gets out of the way with one jump: seconds, and how high. */
const LEAP = 0.36;
const HIGH = 9;
/** Whatever has a crown for the wind. The boughs of a redwood are too short for it. */
const TREE = /^(tree|palm|pk-(cypress|gum|palm))/;

/** They do not stay; they come through. */
const FAST = /^(jogger|rider)/;
/** Dogs and skateboards like a double place. */
const ROOMY: Readonly<Record<string, number>> = { 'ped-5': 5, 'ped-7': 3 };

/**
 * Close to the road these could be taken for something that lies in it, and nothing does. They stand back against the wall,
 * a little paler.
 */
const ALIKE = /^(mailbox|mi-dog|ha-dog)/;
const WALL = 24;

/** Who needs level ground. */
const LEVEL: ReadonlySet<string> = new Set(['photographer']);
/** Who comes as two in one drawing. */
const PAIR: ReadonlySet<string> = new Set(['bb-couple']);
/** Nobody is seen again within so many places, which is more than a screen holds, and no parked car within so many. */
const APART = 9;
const ROW = 8;

/** Where the light comes out, from the foot of the post. */
const BULBS: Record<string, readonly [number, number]> = {
  'lamp-cobra': [-28, 91], 'lamp-bishop': [-19, 65], 'lamp-park': [0, 38],
  'gg-lamp': [-15, 82], 'lamp-golden': [0, 80], 'lamp-dragon': [0, 71],
};

/** How far a shadow leans sideways for every pixel its owner stands off the sun. */
const SLANT = 0.3;
const PIECES = 4;
/** Pixels from the sun at which a shadow stops getting longer. */
const LONGEST = 70;

/**
 * A band across the street, from `back` pixels behind the riding line to its near edge, leaning away from the
 * sun: a shadow, or the light between two of them. It is laid in short pieces, so that it hugs the hills.
 */
export const slantingBand = (r: Renderer, track: Track, x0: number, x1: number, back: number, sun: number, spread = 1): void => {
  const l = r.layers.street;
  const { ground } = track;
  // How far either end leans on its way across.
  const lean0 = (x0 - sun) * SLANT + ((x0 - x1) / 2) * (spread - 1);
  const lean1 = (x1 - sun) * SLANT + ((x1 - x0) / 2) * (spread - 1);
  if (ground.isGap((l.ix + x0) / PPM) || ground.isGap((l.ix + x1) / PPM)) return;
  if (ground.isGap((l.ix + x0 + lean0) / PPM) || ground.isGap((l.ix + x1 + lean1) / PPM)) return;
  let ax = 0;
  let ay = 0;
  let bx = 0;
  let by = 0;
  for (let i = 0; i <= PIECES; i++) {
    const t = i / PIECES;
    const down = (back + 3) * t - back;
    const cx = x0 + lean0 * t;
    const dx = x1 + lean1 * t;
    const cy = l.Y(Math.round(ground.y((l.ix + cx) / PPM) * PPM)) + down;
    const dy = l.Y(Math.round(ground.y((l.ix + dx) / PPM) * PPM)) + down;
    if (i) r.batch.quad(ax, ay, bx, by, dx, dy, cx, cy);
    ax = cx;
    ay = cy;
    bx = dx;
    by = dy;
  }
};

/** Lamps and shop windows never let anybody on the pavement disappear into the night. */
export const LAMPLIT = 0.68;
/** Pixels above the road where somebody stands in front of everybody else, and pixels of pavement on either side that are his alone. */
export const KERB = 13;
const ELBOWS = 40;
/** Half a parked car. */
const CAR = 34;

const pick = (rng: Rng, mix: Mix): string => rng.weighted(mix, (m) => m[1])[0];

/** Lamps, trees, stalls, mailboxes and the people between them. */
export class StreetProps {
  private readonly atlas: Atlas;
  private readonly slots = new Map<number, Slot>();
  private seed = 1;
  /** World x of a jump worth cheering for, and how much longer to cheer. */
  private cheerX = 0;
  private cheerFor = 0;
  /** Where Sammy was a moment ago, in street pixels. */
  private was = NaN;

  constructor(atlas: Atlas) {
    this.atlas = atlas;
  }

  /** The clock of the pavement, the same one that everything is drawn by. */
  private time = 0;

  /** Where Sammy is, in street pixels. */
  riderX = 0;
  /** Where everybody and everything else makes room for somebody, in street pixels. NaN if nobody needs it. */
  room = NaN;
  /** How much people keep of their own colours tonight. */
  lamplit = 0;
  /** Knows where the view over the lake is. */
  park: Park | null = null;
  /** The wind that trees and signs lean in. */
  nature: Nature | null = null;
  /** Stretches in front of a big sight, and the houses, who know where the view opens. */
  plots: readonly Plot[] = [];
  buildings: Buildings | null = null;

  reset(seed: number): void {
    this.seed = seed;
    this.slots.clear();
    this.cheerFor = 0;
    this.was = NaN;
  }

  /** People near `x` throw their arms up. */
  cheer(x: number, seconds: number): void {
    this.cheerX = x;
    this.cheerFor = Math.max(this.cheerFor, seconds);
  }

  update(dt: number, s: Session): void {
    this.cheerFor = Math.max(0, this.cheerFor - dt);
    this.time += dt;
    const { bike, track } = s;
    const k = Math.floor(bike.cx / SLOT);
    const close = !bike.under && bike.cy - track.ground.y(bike.cx) < 6;
    const rider = bike.cx * PPM;
    const down = bike.mode === 'crash' && close;
    // Where he is going to lie in a moment.
    const rest = rider + (dt > 0 && Math.abs(rider - this.was) < 40 ? ((rider - this.was) / dt) * 0.2 : 0);
    const slow = Math.abs(rest - rider) < 16;
    this.was = rider;
    for (let q = k - 5; q <= k + 5; q++) {
      const slot = this.slots.get(q);
      if (!slot) continue;
      for (const w of slot.walkers) {
        if (!w.family.startsWith('ped')) continue;
        this.startle(w, dt, rider, rest, down, slow, track);
        if (w.shock === undefined) this.notice(w, dt, rider, close ? bike.speed : 0);
      }
    }
  }

  /** He has come off: hands go up, and whoever is behind the place where he ends up jumps clear of it. When he is back on his bicycle they are glad. */
  private startle(w: Walker, dt: number, rider: number, rest: number, down: boolean, slow: boolean, track: Track): void {
    if (w.leap !== undefined && (w.leap += dt) >= LEAP) {
      w.x += w.by!;
      w.leap = undefined;
    }
    const { wx } = this.stroll(w, this.time);
    // One after the other, as people are.
    if (down && w.relief === undefined && w.shock === undefined && Math.abs(wx - rider) < SEES) w.shock = -(w.seed % 6) * 0.05;
    if (w.shock === undefined) return;
    w.shock += dt;
    w.held = (w.held ?? 0) + dt;
    if (down) w.relief = undefined;
    else if ((w.relief = (w.relief ?? 0) + dt) > RELIEF) {
      w.shock = w.relief = undefined;
      return;
    }
    if (!down || !slow || w.leap !== undefined || w.shock < 0 || Math.abs(wx - rest) >= ELBOWS) return;
    // To the side they are on, unless there is a hole or somebody else.
    const side = wx < rest ? -1 : 1;
    for (const s of [side, -side]) {
      const to = rest + s * (ELBOWS + 5 + (w.seed % 7));
      if (track.ground.isGap(to / PPM - 1) || track.ground.isGap(to / PPM + 1) || this.taken(w, to)) continue;
      [w.leap, w.by] = [0, Math.round(to - wx)];
      return;
    }
  }

  /** Whether somebody else stands where one of them wants to jump. */
  private taken(w: Walker, x: number): boolean {
    const k = Math.floor(x / PPM / SLOT);
    for (let q = k - 2; q <= k + 2; q++) for (const o of this.slots.get(q)?.walkers ?? []) if (o !== w && Math.abs(this.stroll(o, this.time).wx + (o.leap === undefined ? 0 : o.by!) - x) < 24) return true;
    return false;
  }

  /** Heads turn when somebody comes flying along the kerb: they stop, jump back as he shoots past, and look after him. */
  private notice(w: Walker, dt: number, rider: number, speed: number): void {
    const ahead = this.stroll(w, this.time).wx - rider;
    if (w.seen === undefined) {
      if (speed > 11 && ahead > 0 && ahead < speed * PPM * 0.6) {
        w.seen = 0;
        w.passed = -1;
      }
      return;
    }
    if (w.seen > LOOK) return;
    w.seen += dt;
    // Whoever stands still to look is not walking meanwhile.
    w.held = (w.held ?? 0) + dt;
    if (w.passed! >= 0) w.passed! += dt;
    else if (ahead < 10) w.passed = 0;
  }

  private frames(family: string): number {
    const a = ANIMS[family];
    if (a && this.atlas.has(`${family}-0`)) return a.frames;
    return 0;
  }

  private prop(name: string, x: number, lift: number, rng: Rng, flip = false): Prop | null {
    const n = this.frames(name);
    if (!n && !this.atlas.has(name)) return null;
    return { x: Math.round(x * PPM), lift, name, anim: n, fps: n ? ANIMS[name]!.fps : 0, seed: rng.int(0, 255), flip };
  }

  private make(k: number, track: Track): Slot {
    const slot: Slot = { back: [], props: [], walkers: [], passers: [], lamp: null, parked: null, from: 0, to: 0 };
    const rng = new Rng(hash2(this.seed ^ 0x3c6ef372, k));
    const x = k * SLOT + rng.range(0.5, SLOT - 0.5);
    const leg = track.legAt(x);
    const stage = STAGES[leg.stage]!;
    const d: Dressing = DRESSING[leg.stage]!;
    const park = stage.surface === 'park';
    const housed = !park && stage.surface !== 'bridge' && stage.surface !== 'hill';

    const [px0, px1] = [k * SLOT * PPM, (k + 1) * SLOT * PPM];
    const sight = this.plots.some((p) => p.x0 < px1 && p.x1 > px0) || (stage.surface === 'street' && !!this.buildings?.outlook(px0, px1, track));
    const n = Math.round((k * SLOT) / d.lampEvery);
    const due = n * d.lampEvery;
    if (due >= k * SLOT && due < (k + 1) * SLOT) {
      const lx = this.beside(due, 66, housed, track);
      const w = lx * PPM;
      const hidden = this.plots.some((p) => p.x0 - 14 < w && p.x1 + 14 > w) || (stage.surface === 'street' && !!this.buildings?.outlook(w - 14, w + 14, track))
        || track.features.some((f) => f.kind === 'loop' && f.x0 - 3 < lx && f.x1 + 3 > lx);
      if (!hidden && this.solid(track, lx, 1)) slot.lamp = this.prop(d.lamp, lx, park ? 15 : 13, rng);
    }

    if (sight || !this.solid(track, x, 1.6)) return slot;
    const a = k * SLOT * PPM + 3;
    const wide = this.roomy(k);
    const z = (k + (wide ? 2 : 1)) * SLOT * PPM - 3;
    const busy = track.features.some((f) => f.x0 * PPM - 14 < a + SLOT * PPM && f.x1 * PPM + 14 > a && (f.kind === 'awning' || f.kind === 'loop' || f.kind === 'subway' || f.kind === 'kicker' || f.kind === 'taxi')) || this.cramped(track, a, a + SLOT * PPM);

    if (park) {
      // Woods in depth: big crowns behind, smaller ones by the path.
      const open = this.park?.openness(k * SLOT + 3) ?? 0;
      for (let i = 0; i < 2; i++) {
        if (!rng.chance(d.treeChance * (1 - 0.88 * open))) continue;
        const p = this.prop(rng.pick(d.trees), k * SLOT + rng.range(0, SLOT), 26 + i * 9 + rng.int(0, 4), rng, rng.chance(0.5));
        if (p && this.stands(track, p)) slot.back.unshift(p);
      }
      if (rng.chance(0.3 * (1 - open))) {
        const p = this.prop(rng.pick(['tree-small-0', 'pk-fern-0', 'tree-small-0', 'rock-2', 'pk-fern-0', 'rock-0']), k * SLOT + rng.range(1, SLOT), 22, rng);
        if (p && this.stands(track, p)) slot.back.push(p);
      }
    } else if (d.trees.length && rng.chance(d.treeChance) && !busy) {
      const at = this.beside(x + 1.8, 60, housed, track);
      // In turns, so that no tree stands beside its twin.
      const p = this.prop(d.trees[Math.abs(k) % d.trees.length]!, at, 15, rng);
      if (p && this.solid(track, at, 1)) slot.props.push(p);
    }

    const total = d.people.reduce((n, m) => n + m[1], 0) || 1;
    const fast = d.people.filter((m) => FAST.test(m[0]));
    const quick = fast.reduce((n, m) => n + m[1], 0) / total;
    if (k % 8 === 0 && fast.length && rng.chance(Math.min(0.7, d.crowd * 3 * quick))) this.passer(slot, k, fast, track, rng);

    // One place, one thing: somebody with a beat of their own, somebody with a stall, or something parked.
    // That keeps a full street readable. Every now and then a place is twice as wide.
    if (this.roomy(k - 1)) return slot;
    for (let q = a; q <= z; q += 12) if (track.ground.isGap(q / PPM)) return slot;
    if (track.features.some((f) => (f.kind === 'loop' || f.kind === 'kicker' || f.kind === 'taxi' || f.kind === 'awning') && f.x0 * PPM < z + 14 && f.x1 * PPM > a - 14) || this.cramped(track, a, z)) return slot;

    if (d.parked.length && !busy && rng.chance(d.parkedChance * (wide ? 2 : 1))) {
      // Nobody owns two cars of a kind in one street.
      const known = new Set<string>();
      for (let q = k - ROW; q <= k + ROW; q++) known.add(this.slots.get(q)?.parked?.name ?? '');
      const fresh = d.parked.filter((m) => !known.has(m[0]));
      const p = this.prop(pick(rng, fresh.length ? fresh : d.parked), (a + z) / 2 / PPM, 14, rng);
      // A car needs road that is straight under all of it. How steep it is does not matter here: that is what the handbrake is for.
      if (p && this.frame(p, 0).w <= z - a + 4 && rests((q) => track.ground.y(q / PPM) * PPM, p.x, CAR * 0.6, this.frame(p, 0).w / 2, 1.8)) {
        slot.parked = p;
        slot.from = a;
        slot.to = z;
        return slot;
      }
    }
    const who = rng.chance(d.crowd * (1 - quick)) ? this.stranger(k, d.people, wide, rng) : null;
    let lo = a;
    let hi = z;
    if (d.props.length && !busy && !wide && rng.chance(d.propChance)) {
      // Two of the same in a row are one too many.
      const fresh = d.props.filter((m) => ![1, 2, 3].some((q) => this.slots.get(k - q)?.props.some((o) => o.name === m[0])));
      const p = this.prop(pick(rng, fresh.length ? fresh : d.props), 0, 12, rng);
      if (p && ALIKE.test(p.name)) [p.lift, p.pale] = [WALL, true];
      const s = p && this.frame(p, 0);
      const w = s ? s.w : 0;
      const spare = hi - lo - w;
      if (p && s && spare >= 0) {
        // In company it moves over.
        const at = lo + (who && spare > 32 ? (rng.chance(0.5) ? 0 : spare) : rng.range(0, spare));
        p.x = Math.round(at + s.ax);
        // Tables and carts want level ground; a steep pavement only gets narrow things.
        if (Math.abs(track.ground.slope(p.x / PPM)) * s.w < (LEVEL.has(p.name) ? 4 : 11)) {
          slot.props.push(p);
          if (p.anim) [slot.from, slot.to] = [at, at + w];
          if (at - lo > hi - at - w) hi = at - 2;
          else lo = at + w + 2;
        }
      }
    }
    // Kneeling on a hillside looks like floating over it.
    if (who && !(LEVEL.has(who) && Math.abs(track.ground.slope((lo + hi) / 2 / PPM)) > 0.14)) this.settle(slot, who, lo, hi, rng);
    return slot;
  }

  /** Metres: where something tall goes up that should be about here. In front of houses it moves to the nearest corner of one. */
  private beside(x: number, reach: number, housed: boolean, track: Track): number {
    return housed && this.buildings ? this.buildings.between(x * PPM, reach, track) / PPM : x;
  }

  /** Behind a sign nobody can be seen, and where a cable comes down to the road nobody can stand. */
  private cramped(track: Track, a: number, z: number): boolean {
    const near = (x: number, pad: number): boolean => (x + pad) * PPM > a && (x - pad) * PPM < z;
    return track.features.some((f) => (f.kind === 'sign' && near(f.x0, 1.6)) || (f.kind === 'cable' && (near(f.x0, 6) || near(f.x1, 6))));
  }

  /** Every now and then a place is twice as wide. The place after it stays empty. */
  private roomy(k: number): boolean {
    return k % 2 === 0 && hash2(this.seed ^ 0x1b873593, k) % 3 === 0;
  }

  /** Somebody who has not been seen for the last few places, or null. */
  private stranger(k: number, people: Mix, wide: boolean, rng: Rng): string | null {
    const near = new Set<string>();
    for (let q = k - APART; q <= k + APART; q++) for (const w of this.slots.get(q)?.walkers ?? []) near.add(w.family);
    const list = people.filter((m) => !FAST.test(m[0]) && !near.has(m[0]) && (wide || m[0] !== 'ped-5'));
    return list.length ? pick(rng, list.map((m) => [m[0], m[1] * (wide ? ROOMY[m[0]] ?? 1 : 1)] as const)) : null;
  }

  /** Gives somebody the pavement between two world pixels, to walk up and down or just to stand there. */
  private settle(slot: Slot, family: string, lo: number, hi: number, rng: Rng): void {
    const ped = family.startsWith('ped');
    const s = this.atlas.get(`${family}-${ped ? 'walk-' : ''}0`);
    const reach = Math.max(s.ax, s.w - s.ax) + 1 + (family === 'ped-5' ? 14 : 0);
    const room = hi - lo - reach * 2;
    if (room < 0) return;
    const half = ped && room > 12 ? room / 2 : 0;
    const seed = rng.int(0, 1 << 16);
    const looks = OUTFITS[family] ?? [family];
    slot.walkers.push({
      x: Math.round(lo + reach + (half || rng.range(0, room))), lift: rng.int(17, 20), family, look: looks[seed % looks.length]!,
      speed: (PACE[family] ?? 1.1) * rng.range(0.85, 1.15), range: half / PPM, rest: rng.range(3, 7), seed,
    });
    slot.from = slot.to > slot.from ? Math.min(slot.from, lo) : lo;
    slot.to = Math.max(slot.to, hi);
  }

  /** Joggers and cyclists keep to the pavement, and turn round where it ends. */
  private passer(slot: Slot, k: number, people: Mix, track: Track, rng: Rng): void {
    const near = new Set<string>();
    for (let q = k - APART; q <= k + APART; q++) for (const w of this.slots.get(q)?.passers ?? []) near.add(w.family);
    const bikes = [...near].some((n) => n.startsWith('rider'));
    const list = people.filter((m) => !near.has(m[0]) && !(bikes && m[0].startsWith('rider')));
    if (!list.length) return;
    const family = pick(rng, list);
    const speed = (family.startsWith('jogger') ? 3.1 : 5.2) * rng.range(0.85, 1.15);
    const x = (k + 0.5) * SLOT;
    const want = speed * rng.range(4, 7);
    let range = 0;
    while (range < want && !track.ground.isGap(x - range - 3) && !track.ground.isGap(x + range + 3)) range++;
    if (range > 5) slot.passers.push({ x: Math.round(x * PPM), lift: 16, family, look: family, speed, range, rest: 0, seed: rng.int(0, 1 << 16) });
  }

  /** True where nobody lives, sells, plays or parks between two points (metres). */
  free(x0: number, x1: number, track: Track): boolean {
    for (let k = Math.floor(x0 / SLOT) - 1; k <= Math.floor(x1 / SLOT); k++) {
      const s = this.slot(k, track);
      if (s.to > x0 * PPM && s.from < x1 * PPM) return false;
    }
    return true;
  }

  private slot(k: number, track: Track): Slot {
    let s = this.slots.get(k);
    if (!s) this.slots.set(k, (s = this.make(k, track)));
    return s;
  }

  /** Trees need ground under the trunk, rocks under all of them. */
  private stands(track: Track, p: Prop): boolean {
    return this.solid(track, p.x / PPM, p.name.startsWith('rock') ? this.frame(p, 0).w / 2 / PPM + 0.5 : 1);
  }

  private solid(track: Track, x: number, pad: number): boolean {
    return !track.ground.isGap(x) && !track.ground.isGap(x - pad) && !track.ground.isGap(x + pad);
  }

  /** Tells the sound engine where the dogs are. */
  sounds(x: number, out: Spots): void {
    const k = Math.floor(x / SLOT);
    for (let q = k - 5; q <= k + 6; q++) {
      const slot = this.slots.get(q);
      if (!slot) continue;
      for (const w of slot.walkers) if (w.family === 'ped-5') out.add('dog', w.x, w.x / PPM);
    }
  }

  private visit(r: Renderer, track: Track, fn: (slot: Slot) => void): void {
    const l = r.layers.street;
    const k0 = Math.floor((l.ix - ROAM) / (SLOT * PPM));
    const k1 = Math.floor((l.ix + r.viewW + ROAM) / (SLOT * PPM));
    if (this.slots.size > 60) for (const k of this.slots.keys()) if (k < k0 - 9 || k > k1 + 9) this.slots.delete(k);
    for (let k = k0; k <= k1; k++) fn(this.slot(k, track));
  }

  private frame(p: Prop, time: number): Sprite {
    if (!p.anim) return this.atlas.get(p.name);
    return this.atlas.get(`${p.name}-${Math.floor(time * p.fps + p.seed) % p.anim}`);
  }

  private place(r: Renderer, track: Track, p: Prop, time: number, fog: number): void {
    if (Math.abs(p.x - this.room) < ELBOWS) return;
    const l = r.layers.street;
    const x = l.X(p.x);
    if (x < -90 || x > r.viewW + 90) return;
    const y = l.Y(Math.round(track.ground.y(p.x / PPM) * PPM) + p.lift);
    const art = this.frame(p, time);
    if (p.lift < 24 || p.pale) this.contact(r, x, y, /^(tree|lamp)/.test(p.name) ? 5 : Math.min(20, art.w * 0.46), track.ground.slope(p.x / PPM));
    if (p.anim) r.batch.pen().fog(fog * 0.5).glow(this.lamplit).seed(p.seed).figure();
    else r.batch.pen().fog(fog).seed(p.seed).outdoors();
    if (this.nature && !p.anim && TREE.test(p.name)) sway(r.batch, this.nature.wind, art, x, y, p.x, p.seed, p.flip, p.lift > 22 ? 0.6 : 1);
    else r.batch.sprite(art, x, y, p.flip);
  }

  /** The dark line where something touches the ground, along the slope. Without it people and furniture float. */
  contact(r: Renderer, x: number, y: number, half: number, slope: number): void {
    const b = r.batch;
    const rise = half * slope;
    b.pen().ink(0x10162c, 0.2).quad(x - half, y - 2 + rise, x + half, y - 2 - rise, x + half, y + 2 - rise, x - half, y + 2 + rise);
    b.ink(0x10162c, 0.3).quad(x - half * 0.7, y - 1 + rise * 0.7, x + half * 0.7, y - 1 - rise * 0.7, x + half * 0.7, y + 1 - rise * 0.7, x - half * 0.7, y + 1 + rise * 0.7);
  }

  /** Before the road is drawn: things further back than the pavement. */
  drawBehind(r: Renderer, air: Atmosphere, track: Track, time: number): void {
    this.visit(r, track, (s) => {
      for (const p of s.back) this.place(r, track, p, time, air.fog[3]! + (p.lift - 22) * 0.012);
    });
    r.batch.pen();
  }

  drawOn(r: Renderer, air: Atmosphere, track: Track, time: number): void {
    this.time = time;
    const l = r.layers.street;
    const b = r.batch;
    const fog = air.fog[3]! * 0.7;
    this.lamplit = LAMPLIT * air.lamps;
    this.longShadows(r, air, track, time);
    this.visit(r, track, (s) => {
      if (s.lamp) {
        this.place(r, track, s.lamp, time, fog);
        this.lampLight(r, air, track, s.lamp);
      }
      for (const p of s.props) this.place(r, track, p, time, p.pale ? fog + 0.16 : fog);
    });
    // People in front of all the furniture, whoever comes through in front of them, and cars at the kerb.
    this.visit(r, track, (s) => {
      for (const w of s.walkers) this.walker(r, track, w, time, fog * 0.5);
    });
    this.visit(r, track, (s) => {
      for (const w of s.passers) this.walker(r, track, w, time, fog * 0.5);
    });
    this.visit(r, track, (s) => {
      const p = s.parked;
      if (!p || Math.abs(p.x - this.room) < ELBOWS + CAR) return;
      const x = l.X(p.x);
      if (x < -90 || x > r.viewW + 90) return;
      const { y, slope } = stance((q) => l.Y(Math.round(track.ground.y(q / PPM) * PPM) + p.lift), p.x, this.atlas.get(p.name).w * 0.32);
      drawVehicle(r, this.atlas, p.name, x, y, fog + 0.16, p.seed, slope);
    });
    b.pen();
  }

  /** While the sun stands low, everything on the pavement throws a long shadow across the road, away from it. */
  private longShadows(r: Renderer, air: Atmosphere, track: Track, time: number): void {
    const low = air.lowSun;
    if (low < 0.05) return;
    const l = r.layers.street;
    const b = r.batch;
    const sun = air.sunX * r.viewW;
    b.pen().ink(0x1a1230, 0.66 * low);
    const cast = (wx: number, lift: number, w: number): void => {
      const x = l.X(wx);
      // However far the sun: longer than this, and on a steep hill it is no shadow any more but a crack along the road.
      if (x > -110 && x < r.viewW + 110) slantingBand(r, track, x - w / 2, x + w / 2, lift, x - clamp(x - sun, -LONGEST, LONGEST), 1.3);
    };
    if (!Number.isNaN(this.room)) cast(this.room, KERB, 11);
    this.visit(r, track, (s) => {
      if (s.lamp) cast(s.lamp.x, s.lamp.lift, 4);
      for (const p of s.props) {
        if (Math.abs(p.x - this.room) < ELBOWS) continue;
        const art = this.frame(p, time);
        cast(p.x, p.lift, TREE.test(p.name) || art.h > art.w * 1.7 ? 5 : Math.min(30, art.w * 0.72));
      }
      for (const w of s.walkers) if (!this.away(w)) cast(this.stroll(w, time).wx, w.lift, 11);
      for (const w of s.passers) if (!this.away(w)) cast(this.stroll(w, time).wx, w.lift, w.family.startsWith('rider') ? 20 : 11);
      if (s.parked && !(Math.abs(s.parked.x - this.room) < ELBOWS + CAR)) cast(s.parked.x, s.parked.lift, this.atlas.has(s.parked.name) ? this.atlas.get(s.parked.name).w * 0.86 : 40);
    });
    b.pen();
  }

  private lampLight(r: Renderer, air: Atmosphere, track: Track, p: Prop): void {
    if (air.lamps < 0.04) return;
    const l = r.layers.street;
    const x = l.X(p.x);
    const y = l.Y(Math.round(track.ground.y(p.x / PPM) * PPM) + p.lift);
    if (x < -90 || x > r.viewW + 90) return;
    const bulb = BULBS[p.name];
    if (!bulb) return;
    const bx = x + bulb[0];
    const by = y - bulb[1];
    const k = air.lamps ** 0.6;
    const reach = l.Y(Math.round(track.ground.y((p.x + bulb[0]) / PPM) * PPM)) + 12 - by;
    r.lights.cone(bx, by - 2, 0, reach, 5, 12 + reach * 0.42, 0xffb45c, 0.62 * k);
    r.lights.round(bx, by, 38, 0xffb45c, 0.5 * k);
  }

  /** Somebody else needs this place, and so they are not here today. */
  private away(w: Walker): boolean {
    return Math.abs(w.x - this.room) < ELBOWS + w.range * PPM + 8;
  }

  /** Up the street, a while to look around, and back again. */
  private stroll(w: Walker, time: number): { wx: number; right: boolean; resting: boolean; walked: number; rested: number } {
    time -= w.held ?? 0;
    const span = (w.range * 2) / w.speed;
    const t = mod(time + (w.seed % 97), (span + w.rest) * 2);
    const right = t < span + w.rest;
    const u = right ? t : t - span - w.rest;
    const walked = Math.min(u, span) * w.speed;
    const jumped = w.leap === undefined ? 0 : w.by! * Math.min(1, w.leap / LEAP);
    return { wx: w.x + (right ? walked - w.range : w.range - walked) * PPM + jumped, right, resting: u > span, walked, rested: u - span };
  }

  /** Three short strokes in front of a loud mouth. */
  private woof(r: Renderer, x: number, y: number, side: 1 | -1): void {
    const b = r.batch.pen().ink(0xfff3d9).glow(0.5);
    const at = side > 0 ? x : x - 2;
    b.rect(at, y - 3, 2, 1);
    b.rect(at + side, y, 3, 1);
    b.rect(at, y + 3, 2, 1);
    b.pen().glow(this.lamplit).figure();
  }

  private walker(r: Renderer, track: Track, w: Walker, time: number, fog: number): void {
    if (this.away(w)) return;
    const l = r.layers.street;
    const at = this.stroll(w, time);
    const { wx, walked } = at;
    const shocked = w.shock !== undefined && w.shock >= 0;
    const looking = shocked || (w.seen !== undefined && w.seen <= LOOK);
    // Whoever has a dog on the lead keeps facing the dog.
    const right = looking && w.family !== 'ped-5' ? this.riderX > wx : at.right;
    const resting = looking || at.resting;
    const x = l.X(wx);
    if (x < -44 || x > r.viewW + 44) return;
    if (track.ground.isGap(wx / PPM)) return;
    // Half of them wave after him, or shake a fist: from a bicycle that looks much the same.
    const gone = shocked ? -1 : looking ? w.passed! : -1;
    const cheering = (this.cheerFor > 0 && Math.abs(wx / PPM - this.cheerX) < 26) || (gone > 0.3 && gone < 1.7 && (w.seed & 3) !== 0) || (shocked && w.relief !== undefined && (w.seed & 3) !== 0);
    // Hands up on the way through the air, and then on the head.
    const gasps = shocked && !cheering && (w.leap !== undefined || w.shock! < SHOCK) && this.frames(`${w.look}-gasp`) > 0;
    const base = w.family;
    const ped = base.startsWith('ped');
    const family = ped ? `${w.look}-${gasps ? 'gasp' : cheering ? 'cheer' : resting ? 'idle' : 'walk'}` : base.startsWith('jogger') ? `${base}-run` : base.startsWith('rider') ? `${base}-ride` : base;
    const n = this.frames(family);
    if (!n) return;
    // Steps follow the distance covered, so nobody slides over the pavement.
    const { fps, stride } = ANIMS[family]!;
    const f = gasps ? (w.leap !== undefined || w.shock! < 0.3 ? 0 : 1) : Math.floor(stride ? ((walked * PPM) / stride) * n + (w.seed & 15) : time * fps + (w.seed & 15)) % n;
    // The passers-by have a jump of their own; everybody else just bobs for joy.
    const fright = w.leap !== undefined ? Math.sin((Math.min(LEAP, w.leap) / LEAP) * Math.PI) * HIGH : gone >= 0 && gone < 0.3 ? Math.sin((gone / 0.3) * Math.PI) * 5 : 0;
    const hop = (cheering && !ped ? Math.abs(Math.sin(time * 9 + w.seed)) * 3 : 0) + fright;
    // Two who walk side by side in one drawing come forward a little on a slope, or the lower one would walk on air.
    const sink = PAIR.has(base) ? Math.round(Math.abs(track.ground.slope(wx / PPM)) * 11) : 0;
    const y = l.Y(Math.round(track.ground.y(wx / PPM) * PPM) + w.lift) + sink - hop;
    // Whoever is right behind Sammy as he passes is a touch paler than he is.
    const beside = Math.max(0, 1 - Math.abs(wx - this.riderX) / 46);
    this.contact(r, x, y + hop, base.startsWith('rider') ? 17 : 8, track.ground.slope(wx / PPM));
    r.batch.pen().fog(fog + beside * 0.12).glow(this.lamplit * (1 - beside * 0.4)).seed(w.seed).figure();
    // Somebody has to be at the other end of the lead.
    if (base === 'ped-5') {
      // Before they walk back it trots round behind its owner, or it would be on the other side from one picture to the next.
      const round = smoothstep(w.rest - 1.3, w.rest - 0.1, at.rested);
      const trots = !looking && round > 0 && round < 1;
      const breed = `${DOGS[w.seed % DOGS.length]!}-${resting && !trots ? 'idle' : 'walk'}`;
      const dog = ANIMS[breed]!;
      const went = trots ? round * LEAD * 2 : walked * PPM;
      const step = Math.floor(dog.stride ? (went / dog.stride) * dog.frames : time * dog.fps) % dog.frames;
      const bark = gone > 0.1 && gone < 1.8 && Math.sin(gone * 17) > 0.2;
      const dx = x + (at.right ? LEAD : -LEAD) * (1 - round * 2);
      // On a hill it stands higher or lower than whoever holds the lead.
      const dy = y - Math.round(track.ground.slope(wx / PPM) * (dx - x));
      r.batch.sprite(this.atlas.get(`${breed}-${step}`), dx, dy - (bark ? 2 : 0), trots ? at.right : !right);
      if (bark) this.woof(r, dx + (right ? 13 : -13), dy - 13, right ? 1 : -1);
    }
    const art = this.atlas.get(`${family}-${f}`);
    // Bicycles lean with the hill, in steps, so that their pixels do not crawl.
    const lean = base.startsWith('rider') ? Math.round(Math.atan(track.ground.slope(wx / PPM)) / 0.09) * 0.09 : 0;
    if (lean) r.batch.spin(art, Math.round(x), Math.round(y), lean, 1, !right);
    else r.batch.sprite(art, x, y, !right);
  }
}

import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import type { Happening, WeaponId } from '../src/rideout/Contract.ts';
import { BEGINNER, CASUAL, GOOD, NEWCOMER, PERFECT, REGULAR, RidePilot, type Skill } from '../src/rideout/Pilot.ts';
import { RideOut, WAITS, idle, type Hands } from '../src/rideout/RideOut.ts';

/** Thumbs of all kinds, for the tests and for `tools/rideout.ts`. The last one does not touch the glass at all. */
export const SKILLS: Readonly<Record<string, Skill | null>> = { perfect: PERFECT, good: GOOD, regular: REGULAR, casual: CASUAL, newcomer: NEWCOMER, beginner: BEGINNER, nothing: null };

/** What somebody watching would call an event. */
const EVENTS = new Set<Happening['kind']>(['hit', 'fall', 'pick', 'catch', 'bump', 'close', 'jump', 'block', 'place', 'steal', 'broke', 'splash', 'crumbs']);

export interface Log {
  ride: RideOut;
  /** Place at every 300 m. */
  places: number[];
  /** Seconds between two events, and between two things to do something about: those, and everything in his way. */
  gaps: number[];
  asks: number[];
  /** Why he fell: a car, somebody's hand, or his own back wheel. */
  falls: { car: number; hand: number; over: number };
  /** When he was hit. */
  blows: number[];
  /** Metres to the nearest one on the line. */
  close: number;
  /** From here to `dull` only until the race begins: from there on nobody is brought to him. Riders within 15 m, on average, and the longest time in seconds without anybody there. */
  company: number;
  alone: number;
  /** The same for what the player can see, as many of those ride behind the camera: from 3 m behind him to 20 m ahead. And while he leads, the share of the time with nobody there. */
  seen: number;
  unseen: number;
  leads: number;
  /** The longest time in seconds without anybody in the picture who does something: strikes, falls, rides on one wheel, comes, goes, or crosses over. */
  dull: number;
  /** Riders within 12 m five seconds after the light, and when the first hand was lifted. */
  start: number;
  first: number;
  /** Places lost to somebody else. */
  lost: number;
  /** Different things he has had in his hand. */
  held: Set<WeaponId>;
}

const HOLD = idle();

/** One ride from the red light to the results, on evening number `n`. `each`: after every step. */
export const rideOut = (skill: Skill | null, seed: number, n = 1, each: (r: RideOut) => void = () => {}, hear: (h: Happening, r: RideOut) => void = () => {}, secs = 400): Log => {
  const ride = new RideOut(seed, WAITS.first, n);
  const pilot = skill ? new RidePilot(skill, seed) : null;
  const log: Log = { ride, places: [], gaps: [], asks: [], falls: { car: 0, hand: 0, over: 0 }, blows: [], close: 0, company: 0, alone: 0, seen: 0, unseen: 0, leads: 0, dull: 0, start: 0, first: 0, lost: 0, held: new Set() };
  let last = 0;
  let asked = 0;
  const ask = (): void => {
    log.asks.push(ride.t - asked);
    asked = ride.t;
  };
  let why: keyof Log['falls'] = 'over';
  let when = -9;
  ride.listener = (h) => {
    hear(h, ride);
    // What the others run into, somewhere up the street, is none of his business.
    const his = (h.kind !== 'bump' && h.kind !== 'splash') || h.who === 'sammy';
    if ((h.kind === 'bump' && his) || (h.kind === 'hit' && h.who === 'sammy')) {
      why = h.kind === 'bump' ? 'car' : 'hand';
      when = ride.t;
    }
    if (h.kind === 'fall' && h.who === 'sammy') log.falls[when === ride.t ? why : 'over']++;
    if (h.kind === 'hit' && h.who === 'sammy') log.blows.push(ride.t);
    if (h.kind === 'swing' && !log.first) log.first = ride.t;
    if (h.kind === 'place' && h.now > h.before) log.lost += h.now - h.before;
    if (h.kind === 'finish') log.close = Math.min(...ride.rivals.map((b) => Math.abs(b.z - ride.sammy.z)));
    if (EVENTS.has(h.kind) && his && ride.phase === 'ride') {
      log.gaps.push(ride.t - last);
      last = ride.t;
      ask();
    }
  };
  const passed = new Set<object>();
  let empty = 0;
  let near = 0;
  let steps = 0;
  let blank = 0;
  let first = 0;
  let nobody = 0;
  let still = 0;
  for (let i = 0; i < 400 * 120 && ride.phase !== 'over' && ride.t < secs; i++) {
    ride.step(pilot ? pilot.decide(ride, PHYSICS_DT) : HOLD, PHYSICS_DT);
    each(ride);
    if (ride.phase !== 'ride') continue;
    const { sammy } = ride;
    if (sammy.weapon) log.held.add(sammy.weapon);
    if (sammy.z >= 300 * (log.places.length + 1)) log.places.push(ride.place);
    if (!log.start && ride.t >= 5) log.start = ride.rivals.filter((b) => Math.abs(b.z - sammy.z) < 12).length + 1e-6;
    for (const c of [...ride.cars, ...ride.things]) {
      if (passed.has(c) || c.z > sammy.z) continue;
      passed.add(c);
      if (Math.abs(c.x - sammy.x) < 3) ask();
    }
    if (ride.race > 0) continue;
    let beside = 0;
    let shown = 0;
    let busy = false;
    for (const b of ride.rivals) {
      if (Math.abs(b.z - sammy.z) < 15) beside++;
      if (b.z < sammy.z - 3 || b.z > sammy.z + 20) continue;
      shown++;
      busy ||= b.act !== 'ride' || b.wheel > 0.5 || Math.abs(b.v - sammy.v) > 1.2 || Math.abs(b.vx) > 1;
    }
    still = busy ? 0 : still + PHYSICS_DT;
    log.dull = Math.max(log.dull, still);
    steps++;
    near += beside;
    log.seen += shown;
    empty = beside ? 0 : empty + PHYSICS_DT;
    blank = shown ? 0 : blank + PHYSICS_DT;
    log.alone = Math.max(log.alone, empty);
    log.unseen = Math.max(log.unseen, blank);
    if (ride.place === 1) {
      first++;
      if (!shown) nobody++;
    }
  }
  log.company = near / steps;
  log.seen /= steps;
  log.leads = nobody / Math.max(1, first);
  return log;
};

/** The same hands once more. */
export const replay = (hands: readonly Hands[], seed: number, n = 1): RideOut => {
  const ride = new RideOut(seed, WAITS.first, n);
  for (const h of hands) ride.step(h, PHYSICS_DT);
  return ride;
};

/**
 * Whether there is a way through the traffic ahead for somebody who needs `spare` metres to each side of him and moves over by half a metre for
 * every metre he comes closer, which is what a thumb does without hurry.
 */
export const wayThrough = (ride: RideOut, spare = 0.3): boolean => {
  const { sammy, course } = ride;
  const cars = ride.traffic.cars.filter((c) => c.z + c.l > sammy.z && c.z < sammy.z + 90);
  if (cars.length < 2) return true;
  const CELL = 0.1;
  const STEP = 0.4;
  const wide = 160;
  let open = new Uint8Array(wide).fill(1);
  const from = Math.min(...cars.map((c) => c.z - c.l)) - 14;
  const to = Math.max(...cars.map((c) => c.z + c.l)) + 2;
  for (let z = from; z < to; z += STEP) {
    const next = new Uint8Array(wide);
    const half = course.half(z) - 0.42;
    let any = false;
    for (let i = 0; i < wide; i++) {
      const x = (i - wide / 2) * CELL;
      if (Math.abs(x) > half) continue;
      if (!open[i] && !open[i - 1] && !open[i + 1] && !open[i - 2] && !open[i + 2]) continue;
      if (cars.some((c) => Math.abs(c.z - z) < c.l + 0.85 && x > c.x - c.wide(-1) - 0.32 - spare && x < c.x + c.wide(1) + 0.32 + spare)) continue;
      next[i] = 1;
      any = true;
    }
    if (!any) return false;
    open = next;
  }
  return true;
};

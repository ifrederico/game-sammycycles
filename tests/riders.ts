import { Session } from '../src/game/Session.ts';
import type { Forecast, Landing } from '../src/physics/BicyclePhysics.ts';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { Autopilot } from '../src/player/Autopilot.ts';
import { Rng } from '../src/utils/Random.ts';

/** Holds the button or not, asked once for every step. */
export type Thumb = (s: Session) => boolean;

/** Plans every flight, and likes it up there. */
export const good = (): Thumb => {
  const pilot = new Autopilot();
  return (s) => pilot.decide(s.bike, s.track, PHYSICS_DT).dive;
};

/**
 * Somebody with a phone in one hand: holds on the way down, a tenth of a second or a little more too late, and sleeps through one
 * hill in ten. In the air this thumb waits until Sammy falls, and stays off when the mark on the road shows a good landing. No boosts.
 */
export const casual = (seed: number): Thumb => {
  const rng = new Rng(seed ^ 77);
  const mark: Forecast = { x: 0, y: 0, slope: 0, time: 0, perfect: false, rough: false };
  let want = false;
  let held = false;
  let lag = 0;
  return ({ bike, track }) => {
    const road = bike.platform && bike.mode === 'ground' ? bike.platform.curve : track.ground;
    const free = bike.mode !== 'air' || (bike.vy < 0 && (bike.diving || !bike.forecast(track, mark) || mark.slope > -0.08));
    const seen = free && road.slope(bike.cx) < -0.08;
    if (seen !== want) {
      want = seen;
      lag = rng.range(0.1, 0.15) + (seen && rng.chance(0.1) ? 9 : 0);
    }
    lag -= PHYSICS_DT;
    if (lag <= 0) held = want;
    return held;
  };
};

/**
 * The same phone in the hand of somebody slower: holds whenever the road under Sammy goes down, in the air as well, and does everything an
 * eighth to nearly half a second too late.
 */
export const late = (seed: number): Thumb => {
  const rng = new Rng(seed ^ 77);
  let want = false;
  let held = false;
  let lag = 0;
  return ({ bike, track }) => {
    const road = bike.platform && bike.mode === 'ground' ? bike.platform.curve : track.ground;
    const seen = road.slope(bike.cx + bike.speed * 0.16) < -0.08;
    if (seen !== want) {
      want = seen;
      lag = rng.range(0.12, 0.42);
    }
    lag -= PHYSICS_DT;
    if (lag <= 0) held = want;
    return held;
  };
};

export interface Flights {
  /** Flights over one hill, over two, and over three or more. Like the game, it only counts those that did not end in a rough landing. */
  one: number;
  two: number;
  three: number;
  falls: number;
  km: number;
  /** Seconds of the longest flight over two hills or more. */
  longest: number;
  /** When he flew over his first hill, and over his first two in one go. In seconds, Infinity if never. */
  first: [number, number];
}

/** Rides until `metres` or `seconds` are over and counts what he flew over. `first` starts like the very first ride of all. */
export const flights = (thumb: Thumb, seed: number, o: { stage?: number; metres?: number; seconds?: number; first?: boolean }, onLand: (l: Landing, hills: number) => void = () => {}): Flights => {
  const s = new Session();
  const out: Flights = { one: 0, two: 0, three: 0, falls: 0, km: 0, longest: 0, first: [Infinity, Infinity] };
  s.start({ mode: 'endless', seed, stage: o.stage ?? 0, stay: !o.first, intro: !!o.first, auto: false, best: 0 });
  s.listener = {
    onLand: (l, _streak, _raised, hills) => {
      if (hills > 1) out.longest = Math.max(out.longest, l.airtime);
      if (hills > 0 && l.quality !== 'poor') {
        out[hills > 2 ? 'three' : hills > 1 ? 'two' : 'one']++;
        for (const n of [0, 1]) if (hills > n) out.first[n] = Math.min(out.first[n]!, s.time);
      }
      onLand(l, hills);
    },
    onCrash: () => {
      out.falls++;
      s.helmets = 3;
    },
  };
  while (s.bike.cx < (o.metres ?? Infinity) && s.time < (o.seconds ?? 240)) {
    s.input.dive = thumb(s);
    s.step();
  }
  out.km = s.bike.cx / 1000;
  return out;
};

const float = new Float64Array(1);
const words = new Uint32Array(float.buffer);

/** Mixes every bit of a number into a hash. */
export const stir = (h: number, v: number): number => {
  // The two zeros are the same place.
  float[0] = v + 0;
  h = Math.imul(h ^ words[0]!, 0x01000193);
  h = Math.imul(h ^ (h >>> 15) ^ words[1]!, 0x01000193);
  return (h ^ (h >>> 13)) >>> 0;
};

/** The state of a ride in one number. Any difference in any bit gives another one. */
export const stateOf = (s: Session): number => {
  const { bike, scoring } = s;
  let h = 0x811c9dc5;
  for (const v of [bike.cx, bike.cy, bike.vx, bike.vy, bike.speed, bike.angle, bike.angVel, bike.boostEnergy, scoring.stats.score, scoring.stats.distance, s.helmets]) h = stir(h, v);
  return h;
};

import { TAU, clamp, clamp01, lerp } from '../utils/Math.ts';
import type { RiderId } from './Contract.ts';

/**
 * How a body rides a bicycle, seen from behind: one pure function for everybody. Radians and pixels as in `Pose` of the rig, for somebody as tall as Sammy whose
 * saddle is 28 pixels above the road; positive is to the right. Everything here comes on top of how he sits on his bicycle when nothing happens.
 */
export interface Stroke {
  /** The bicycle leans over; the rig tips the bars half as much again. */
  roll: number;
  /** What of that is the swinging alone, without the bend. */
  swing: number;
  steer: number;
  /** Hips, from where they are when he stands on level pedals: to the side, up, forwards. */
  hipX: number;
  hipY: number;
  hipZ: number;
  /** The right hip is lower. */
  hipTilt: number;
  /** The back leans further forward, and to the right. */
  lean: number;
  side: number;
  twist: number;
  /** The right shoulder is lower. */
  shrug: number;
  headX: number;
  headY: number;
}
export const createStroke = (): Stroke => ({ roll: 0, swing: 0, steer: 0, hipX: 0, hipY: 0, hipZ: 0, hipTilt: 0, lean: 0, side: 0, twist: 0, shrug: 0, headX: 0, headY: 0 });

/** Radians the bicycle swings to each side: 8.5 degrees when riding, 12 in a sprint. */
const SWINGS = { ride: 0.148, sprint: 0.21 } as const;
/** How high above the road it swings around: at the pedals. His feet stay where they are, and the tyre goes from side to side. */
export const PIVOT = 20;
const SADDLE = 28;

/**
 * `pedal`: 0..1, one turn; at 0 the right pedal is on top and the left one at the bottom. `push`: 0 rolls, 1 rides hard, up to 1.5 sprints. `lean`: -1..1, into a
 * bend. `seated`: 1 stays in the saddle, where only the legs go and the rest rocks a little.
 */
export const stroke = (pedal: number, push: number, lean: number, out: Stroke, seated = 0): Stroke => {
  const a = pedal * TAU;
  // 1: all his weight is on the left foot, which is at the bottom. -1: on the right one.
  const down = Math.cos(a);
  const bend = clamp(lean, -1, 1);
  const deep = Math.abs(bend);
  const work = clamp01(push) * (1 - 0.75 * deep);
  const sprint = clamp01((push - 1) * 2) * (1 - 0.6 * deep);
  const up = 1 - seated;
  const swing = lerp(SWINGS.ride, SWINGS.sprint, sprint) * work * lerp(1, 0.25, seated) * down;

  // The bicycle goes away from the leg that pushes, and into a bend.
  out.swing = swing;
  out.roll = swing + bend * 0.34;
  out.steer = bend * 0.12;
  // His hips do not go with it. They stay over the straight leg, tip towards it, and are highest whenever one foot is at the bottom.
  out.hipX = -swing * SADDLE - down * work * lerp(1.3, 0.4, seated) + bend * 2.5;
  out.hipY = up * (lerp(-3, 0.4, work) + sprint * 1.2 + Math.cos(2 * a) * work * 0.9 - deep * 1.5);
  out.hipZ = up * (lerp(-5, 1, work) + sprint * 5);
  out.hipTilt = -down * work * lerp(0.17 + sprint * 0.05, 0.06, seated) + bend * 0.12;
  // The shoulders tip the other way, half as much, and the head stays where it is.
  out.lean = up * (lerp(0.12, 0, work) + sprint * 0.2);
  out.side = down * work * lerp(0.035 + sprint * 0.02, 0.02, seated) + bend * 0.4;
  out.shrug = down * work * lerp(0.1 + sprint * 0.05, 0.03, seated) + bend * 0.1;
  out.twist = -down * work * 0.1 * up + bend * 0.2;
  out.headX = down * work * lerp(0.7, 0.2, seated) - bend * 3;
  out.headY = -Math.cos(2 * a) * work * 0.6 * up;
  return out;
};

/** What somebody's legs are like. `turns`: of the cranks per second when riding hard, and in a sprint. `goes`, `rolls`: how many turns, and how many seconds he rolls in between, at least and at most. */
export interface Temper {
  readonly turns: number;
  readonly sprint: number;
  readonly goes: readonly [number, number];
  readonly rolls: readonly [number, number];
}
const temper = (turns: number, goes: readonly [number, number], rolls: readonly [number, number], sprint = 1.9): Temper => ({ turns, goes, rolls, sprint });
export const TEMPER: Readonly<Record<RiderId, Temper>> = {
  sammy: temper(1.5, [5, 8], [0.5, 0.8]),
  kid1: temper(1.45, [4, 6], [0.6, 1]),
  kid2: temper(1.6, [4, 7], [0.5, 0.9]),
  kid3: temper(1.52, [5, 8], [0.5, 0.8]),
  kid4: temper(1.32, [4, 6], [0.7, 1]),
  boom: temper(1.3, [4, 7], [0.7, 1]),
  nana: temper(1.1, [6, 9], [0.5, 0.8], 1.4),
  hotdog: temper(1.55, [4, 6], [0.6, 1]),
  liberty: temper(1.36, [5, 7], [0.6, 0.9]),
  suit: temper(1.5, [5, 8], [0.5, 0.8]),
  chef: temper(1.4, [5, 7], [0.6, 0.9]),
  turbo: temper(1.66, [6, 9], [0.5, 0.7]),
};

/** The drawing of `ride` for this point of the turn, or of `coast`: 0 with the right foot in front, 1 with the left one. `coasts` only where the pedals are level. */
export const rideOf = (pedal: number): number => Math.round(pedal * 8) % 8;
export const coasts = (pedal: number, push: number): boolean => push < 0.3 && Math.abs((pedal * 2) % 1 - 0.5) < 0.07;
export const coastOf = (pedal: number): 0 | 1 => (pedal < 0.5 ? 0 : 1);

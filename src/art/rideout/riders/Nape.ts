import type { Tone } from '../../Figure.ts';
import { spotX, spotZ } from './Globe.ts';
import { RX } from './Heads.ts';
import type { Pen } from './Pen.ts';

/** The back of a man's head. A smooth dark patch with skin above and below it is a face with sunglasses, so his hair has strands in it and goes down to the collar. */

/** Where the hair starts to grow round, on the ball of `noggin`: behind the top. */
export const CROWN = { f: -0.76, u: 0.65 } as const;

/** Hair combed away from the crown, in the place `f`, `s`, `u` of the head: some of it darker, some of it in the light. */
export const combed = (f: number, s: number, u: number, hair: Tone): Tone => {
  const down = -(f * CROWN.u - u * CROWN.f);
  const k = Math.floor((Math.atan2(s, down) / Math.PI) * 15 + 40);
  const n = (k * 7) % 5;
  return n === 0 ? [hair[0], hair[0], hair[0]] : n === 2 ? [hair[1], hair[2], hair[2]] : [hair[0], hair[1], hair[1]];
};

/** Whether hair grows there: behind the ears, and narrower towards the collar. */
export const grows = (f: number, u: number): boolean => f < (u > -0.12 ? 1 : 0.02 - Math.max(0, -0.4 - u) * 0.5);

/** Ears that stand out at the sides, with the light on their edge: before the head is painted. */
export const lugs = (pen: Pen, x: number, y: number, turn: number, flesh: Tone): void => {
  if (Math.cos(turn) < 0.2) return;
  for (const lon of [-1.45, 1.45]) {
    if (spotZ(lon, turn) > 0.15) continue;
    const s = Math.sign(spotX(lon, turn));
    const X = Math.floor(x + spotX(lon, turn) * (RX + 0.2)) + 0.5;
    pen.ball(X, y + 2, 2.2, 3.2, flesh);
    for (let j = -1; j < 2; j++) pen.on(X + s, y + j, flesh[2]);
  }
};

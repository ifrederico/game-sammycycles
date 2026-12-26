import type { Bitmap } from '../../Bitmap.ts';
import { MAT } from '../../Bitmap.ts';
import { lerp, mod } from '../../../utils/Math.ts';
import { hash2 } from '../../../utils/Random.ts';

/** Pictures that go round: whatever leaves on the right comes in again on the left. */
export const WIDE = 640;

export const chance = (a: number, b: number): number => (hash2(a, b) % 4096) / 4096;

export const dab = (b: Bitmap, x: number, y: number, w: number, h: number, rgb: number, mat: number = MAT.solid): void => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) b.px(mod(Math.floor(x) + i, b.w), Math.floor(y) + j, rgb, mat);
};

/** Soft noise, 0..1, that repeats after `round` cells to the right. */
export const soft = (x: number, y: number, round: number, salt: number): number => {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const s = (t: number): number => t * t * (3 - 2 * t);
  const at = (p: number, q: number): number => chance(mod(p, round) + q * 977, salt);
  const u = s(x - i);
  return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), s(y - j));
};

/** A round shrub or tree crown seen from far away: dark at the foot, light on the side of the sun. */
export const crown = (b: Bitmap, x: number, y: number, rx: number, ry: number, tones: readonly [number, number, number]): void => {
  for (let j = Math.floor(-ry); j <= ry; j++) {
    for (let i = Math.floor(-rx); i <= rx; i++) {
      const u = (i + 0.5) / rx;
      const v = (j + 0.5) / ry;
      if (u * u + v * v > 1) continue;
      const lit = -u * 0.7 - v * 0.8;
      dab(b, x + i, y + j, 1, 1, tones[lit > 0.35 ? 2 : lit < -0.3 ? 0 : 1]!);
    }
  }
};

import type { Sprite } from '../art/Atlas.ts';
import { PPM } from '../game/GameConfig.ts';
import type { QuadBatch } from '../rendering/QuadBatch.ts';
import { clamp } from '../utils/Math.ts';
import type { Wind } from './Wind.ts';

/** Some rows of a picture, in their place below `top`. */
const rows = (b: QuadBatch, s: Sprite, x: number, top: number, from: number, to: number, flip: boolean): void =>
  b.patch(x, top + from, x + s.w, top + from, x + s.w, top + to, x, top + to, flip ? s.u + s.w : s.u, s.v + from, flip ? s.u : s.u + s.w, s.v + to);

/**
 * Draws a tree with its foot at (x, y) and pushes its upper rows over: whole pixels, in a few steps. The wind at `wx` is the same for all of them, but each has a
 * stiffness and a beat of its own, by its `seed`, and a tall one swings further. `share`: those further back feel less of it.
 */
export const sway = (b: QuadBatch, wind: Wind, s: Sprite, x: number, y: number, wx: number, seed: number, flip = false, share = 1): void => {
  const own = wind.breeze * 0.4 * Math.sin(wind.time * (0.9 + (seed % 7) * 0.13) + seed);
  const lean = (wind.lean(wx / PPM) + own) * 0.28 * share;
  const reach = 1.5 * (0.75 + (seed % 11) * 0.05) * Math.max(1, s.h / 90);
  const top = Math.round(y) - s.ay;
  const left = Math.round(x) - (flip ? s.w - 1 - s.ax : s.ax);
  // Rows that move alike are painted in one piece.
  let from = 0;
  let moved = 0;
  for (let v = 0; v < s.h; v += 6) {
    const up = 1 - Math.min(v + 6, s.h) / s.h;
    // A shiver runs through the crown when it is really blowing.
    const shake = Math.abs(lean) > 0.9 ? Math.sin(wind.time * 11 + v * 0.35 + seed) * 0.5 : 0;
    const d = clamp(Math.round((lean + shake) * up * up * reach), -6, 6);
    if (d !== moved && v) {
      rows(b, s, left + moved, top, from, v, flip);
      from = v;
    }
    moved = d;
  }
  rows(b, s, left + moved, top, from, s.h, flip);
};

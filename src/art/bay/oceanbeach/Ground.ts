import type { Atlas } from '../../Atlas.ts';
import { Bitmap, mix } from '../../Bitmap.ts';
import type { Ramp } from '../../Palette.ts';
import { Rng } from '../../../utils/Random.ts';
import { RAIL } from './Kit.ts';
import { SAND } from './Shore.ts';

export const WOOD: Ramp = [0x5f4d50, 0x826a60, 0xa88a72, 0xc7ab8c, 0xe2cba6];
const PLANT: Ramp = [0x3f5c4c, 0x5a7d50, 0x7c9c58, 0xa3b765, 0xcbd07c];

export type Line = (x: number) => number;

/** Sand up to a line, bright where it faces the morning. */
export const dune = (b: Bitmap, x0: number, x1: number, h: Line): void => {
  for (let x = x0; x < x1; x++) {
    const y = b.h - Math.round(h(x));
    for (let j = 0; y + j < b.h; j++) {
      // The shaded side leans with the dune.
      const at = x - j * 0.8;
      const falling = h(at + 1.5) < h(at - 1.5) - 0.3;
      const grain = j > 5 && (x * 5) % 11 < 3 && (j - 6) % 13 === (x * 7) % 9;
      b.px(x, y + j, j < 2 ? (falling ? SAND.dry : SAND.light) : falling ? (grain ? SAND.dark : mix(SAND.dry, SAND.dark, 0.45)) : grain ? SAND.light : SAND.dry);
    }
  }
};

/** Ice plant hangs over the seaward side like a carpet, and flowers in magenta. */
export const icePlant = (b: Bitmap, x0: number, x1: number, h: Line, deep: number, seed: number): void => {
  const rng = new Rng(seed);
  for (let x = x0; x < x1; x++) {
    const u = (x - x0) / (x1 - x0);
    const d = Math.round(deep * Math.sin(Math.PI * u) ** 0.6 + Math.sin(x * 1.1) * 1.4);
    const y = b.h - Math.round(h(x)) - 1;
    for (let j = 0; j < d; j++) b.px(x, y + j, j === 0 ? PLANT[4] : j === d - 1 ? PLANT[0] : (x + j * 2) % 5 === 0 ? PLANT[1] : j < 3 ? PLANT[3] : PLANT[2]);
  }
  for (let i = 0; i < (x1 - x0) / 3; i++) {
    const x = rng.int(x0 + 2, x1 - 3);
    const y = b.h - Math.round(h(x)) + rng.int(0, Math.max(1, deep - 5));
    b.rect(x, y, 2, 2, 0xe0609c).rect(x, y, 1, 1, 0xf7a0c4);
  }
};

export const grass = (b: Bitmap, x: number, y: number, n: number, seed: number): void => {
  const rng = new Rng(seed);
  for (let i = 0; i < n; i++) b.line(x + i * 1.5, y, x + i * 1.5 + rng.int(1, 5), y - rng.int(6, 12), i % 3 === 0 ? 0xc3bd78 : i % 3 === 1 ? 0x8d9a62 : 0x6e8258);
};

/** Slats and two wires. Every winter the sand pushes it over a little more. */
export const wireFence = (b: Bitmap, x0: number, x1: number, h: Line, lean: number): void => {
  const top: [number, number][] = [];
  for (let x = x0; x <= x1; x += 5) {
    const foot = b.h - Math.round(h(x)) + 2;
    const tilt = lean + ((x * 3) % 4) - 1.5;
    const tall = 13 + ((x * 7) % 3);
    b.line(x, foot, x + tilt, foot - tall, WOOD[1]).line(x + 1, foot, x + 1 + tilt, foot - tall, WOOD[3]);
    top.push([x + tilt * 0.8, foot - tall * 0.8], [x + tilt * 0.35, foot - tall * 0.35]);
  }
  for (let i = 0; i + 2 < top.length; i++) b.line(...top[i]!, ...top[i + 2]!, RAIL[2]);
};

/** Heights of the sand that has run down from one plot to the next one below it. */
export const SLIDES = [14, 22, 32, 44, 58] as const;

/** A dune never ends in a step: its flank is flat at the top, steep in the middle, and runs out below. */
export const drawSlides = (atlas: Atlas): void => SLIDES.forEach((h, i) => {
  const w = Math.round(h * 1.7);
  for (const right of [true, false]) {
    const b = new Bitmap(w, h);
    const flank = (x: number): number => h * (0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, right ? x / w : 1 - x / w)))) ** 1.1;
    dune(b, 0, w, flank);
    const x = Math.round(w * (right ? 0.3 : 0.55));
    if (i > 1) grass(b, x, h - Math.round(flank(x + 4)) + 3, 3 + i, 120 + i);
    atlas.add(`ob-slide-${right ? 'right' : 'left'}-${i}`, b, right ? 0 : w - 1, 0);
  }
});

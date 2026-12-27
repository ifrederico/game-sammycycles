import type { Atlas } from '../Atlas.ts';
import { Bitmap, mix } from '../Bitmap.ts';
import { ramp } from '../Palette.ts';

/** Width of the drawings of the foam, and how many of them there are. */
export const FOAM = { w: 156, h: 13, frames: 4 } as const;

/**
 * The block of concrete on which a tower stands in the water: two steps with rounded ends, a row of fenders along the lower one, and the dark
 * band that the tide leaves. Its bottom row lies in the water.
 */
const foot = (colour: number): Bitmap => {
  const b = new Bitmap(112, 30);
  const c = ramp(colour);
  const wet = mix(c[0], 0x24403f, 0.5);
  const step = (x: number, y: number, w: number, h: number, round: number): void => {
    for (let i = 0; i < w; i++) {
      // Seen a little from above, so its ends curve down.
      const off = Math.max(0, round - Math.min(i, w - 1 - i));
      const drop = Math.round((off * off) / (round * 2.4));
      const u = i / w;
      b.vline(x + i, y + drop, h - drop, u < 0.05 ? c[4] : u < 0.3 ? c[3] : u < 0.74 ? c[2] : u < 0.93 ? c[1] : c[0]);
      b.vline(x + i, y + drop, 2, u < 0.8 ? c[4] : c[3]).px(x + i, y + drop + 2, u < 0.8 ? c[2] : c[1]);
    }
  };
  step(14, 0, 84, 14, 8);
  step(2, 11, 108, 19, 12);
  for (let x = 14; x < 100; x += 12) b.vline(x, 15, 8, c[1]).vline(x + 1, 15, 8, x < 80 ? c[3] : c[2]);
  for (let x = 2; x < 110; x++) {
    const top = 24 + ((x * 7) % 5 > 2 ? 1 : 0);
    for (let y = top; y < 30; y++) if (b.mat(x, y)) b.px(x, y, y === top ? mix(wet, c[2], 0.35) : wet);
  }
  return b;
};

/** The water breaks on it: a bright seam along the concrete and torn strokes that run away from it, wider and thinner. */
const foam = (frame: number): Bitmap => {
  const { w, h } = FOAM;
  const b = new Bitmap(w, h);
  const beat = (frame / FOAM.frames) * Math.PI * 2;
  for (let x = 0; x < w; x++) {
    const u = (x - w / 2) / (w / 2);
    // The seam follows the round ends of the block.
    const seam = 5 - Math.round(4 * Math.max(0, Math.abs(u) - 0.52) / 0.2);
    const wash = Math.sin(x * 0.31 + beat) + Math.sin(x * 0.13 - beat + 1);
    if (Math.abs(u) < 0.72) {
      b.px(x, Math.max(0, seam), 0xfff6e4);
      if (wash > -0.4) b.px(x, Math.max(0, seam) + 1, 0xfff6e4);
      if (wash > 0.9) b.px(x, Math.max(0, seam) + 2, 0xdfe2e6);
    }
    for (const [row, k, reach] of [[8, 0.17, 0.84], [11, 0.11, 0.98], [3, 0.14, 0.98]] as const) {
      const ends = 1 - (Math.abs(u) / reach) ** 4;
      if ((row > 5 || Math.abs(u) > 0.76) && Math.sin(x * k + row * 2 + beat * (row & 1 ? 1 : -1)) + 0.7 * Math.sin(x * k * 2.3 + row) > 1.05 - ends * 0.6 && ends > 0) b.px(x, row, 0xdfe2e6);
    }
  }
  return b;
};

/** What stands under one tower: its legs, one piece of them again and again, the block, and the foam round it. */
export const drawPier = (atlas: Atlas, tower: string, legs: Bitmap, colour: number): void => {
  atlas.add(`${tower}-legs`, legs);
  atlas.add(`${tower}-foot`, foot(colour));
};

export const drawFoam = (atlas: Atlas): void => {
  for (let f = 0; f < FOAM.frames; f++) atlas.add(`pier-foam-${f}`, foam(f), FOAM.w >> 1, 6);
};

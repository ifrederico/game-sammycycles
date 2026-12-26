import { Rng } from '../../../utils/Random.ts';
import type { Atlas } from '../../Atlas.ts';
import { Bitmap, mix } from '../../Bitmap.ts';
import { C, ramp } from '../../Palette.ts';
import { LEAF } from '../russianhill/parts.ts';

/** What stands where the road leaves the city for Twin Peaks, and where it comes back. */

/** The last house: one floor under a steep roof, a porch, and nobody next door. */
const cottage = (): Bitmap => {
  const b = new Bitmap(74, 66);
  const wall = ramp(0x7fb0a8);
  const roof = ramp(0x9a5a56);
  const trim = 0xfaeed2;
  // The side of it that lies in the shade.
  b.rect(58, 32, 12, 34, wall[0]).poly([[52, 12], [58, 12], [72, 32], [56, 32]], roof[1]);
  b.rect(4, 32, 54, 34, wall[2]);
  for (let y = 35; y < 66; y += 4) b.hline(4, y, 54, wall[1]);
  // The gable, with a round window.
  b.poly([[31, 6], [60, 33], [2, 33]], wall[3]);
  for (let y = 14; y < 33; y += 4) b.hline(31 - (y - 6), y, (y - 6) * 2, wall[2]);
  for (let i = 0; i < 31; i++) {
    const y = 4 + Math.round(i * 0.97);
    b.rect(31 - i, y, 2, 3, trim).rect(30 + i, y, 2, 3, mix(trim, C.lavender, 0.35));
    b.px(31 - i, y - 1, roof[3]);
    b.px(31 + i, y - 1, roof[2]);
  }
  b.oval(31, 22, 5, 5, trim).oval(31, 22, 3.4, 3.4, 0x53708c).rect(29, 20, 2, 1, 0xb9d6dc);
  // A chimney.
  b.rect(46, 5, 7, 13, roof[2]).rect(46, 5, 2, 13, roof[3]).rect(45, 4, 9, 2, trim);
  // The porch: a small roof on three posts, the door, two windows.
  b.rect(8, 42, 20, 16, trim).rect(10, 44, 7, 12, 0x53708c).rect(19, 44, 7, 12, 0x53708c).rect(10, 44, 7, 3, 0xa9ccd4).rect(19, 44, 7, 3, 0xa9ccd4);
  b.rect(36, 40, 14, 26, trim).rect(38, 42, 10, 24, 0xc7603f).rect(40, 45, 6, 7, 0xf0c777).px(46, 56, 0xf6d98a);
  b.rect(2, 35, 58, 2, trim).rect(2, 37, 58, 2, roof[2]).hline(2, 39, 58, roof[0]);
  for (const x of [4, 31, 54]) b.rect(x, 39, 2, 27, trim).vline(x + 2, 39, 27, wall[1]);
  // Flowers under the window.
  b.rect(7, 57, 22, 3, 0x9a5a56);
  for (let i = 0; i < 11; i++) b.rect(7 + i * 2, 55 + (i % 2), 2, 2, i % 3 ? LEAF[2] : 0xf28a8a);
  b.hline(2, 65, 60, wall[0]);
  return b;
};

/** A steel guard rail on wooden posts. It goes on side by side. */
const GUARD_W = 48;
const guard = (): Bitmap => {
  const b = new Bitmap(GUARD_W, 18);
  const steel = ramp(0xb0aeb4);
  const post = ramp(0x8f6a50);
  for (const x of [8, 32]) b.rect(x, 0, 5, 18, post[2]).vline(x, 0, 18, post[3]).vline(x + 4, 0, 18, post[0]).hline(x, 0, 5, post[4]);
  b.rect(0, 3, GUARD_W, 7, steel[2]).hline(0, 3, GUARD_W, steel[4]).hline(0, 4, GUARD_W, steel[3]).hline(0, 6, GUARD_W, steel[0]).hline(0, 7, GUARD_W, steel[3]).hline(0, 9, GUARD_W, steel[1]);
  for (const x of [10, 34]) b.px(x, 5, steel[0]);
  return b;
};

/** Stairs up the hill, every riser a strip of one long picture in tiles: from the sea at the bottom to the sun at the top. */
const stairs = (): Bitmap => {
  const b = new Bitmap(58, 60);
  const rng = new Rng(16);
  const side = ramp(0xc9a982);
  const steps = 12;
  const BANDS = [0x2f6f94, 0x3f8fae, 0x5fb3b8, 0x7fbf9a, 0x94b562, 0xc2bf58, 0xeebd4c, 0xf0994a, 0xe97a55, 0xd9668a, 0x9a6bb0, 0x5f63a8];
  for (let i = 0; i < steps; i++) {
    // Narrower and lower the further up: they climb away from the eye.
    const t = i / steps;
    const y = 60 - Math.round(t * 60 - t * t * 11) - 5;
    const half = Math.round(20 - t * 8);
    b.rect(29 - half - 5, y, half * 2 + 10, 7, side[2]).rect(29 - half - 5, y, 2, 7, side[4]).rect(29 + half + 2, y, 3, 7, side[1]);
    b.rect(29 - half, y, half * 2, 2, i % 2 ? 0xf4e2c2 : 0xe9d3b2).rect(29 - half, y + 2, half * 2, 5, BANDS[i]!);
    const bright = mix(BANDS[i]!, C.paper, 0.45);
    const dark = mix(BANDS[i]!, C.navy, 0.25);
    // The river of the picture swings from side to side on its way up.
    const swing = Math.sin(i * 0.8) * half * 0.55;
    for (let x = -half; x < half; x++) for (let q = 2; q < 5; q++) {
      const near = Math.abs(x - swing) < 4;
      if (near) b.px(29 + x, y + q, bright);
      else if (rng.chance(0.24)) b.px(29 + x, y + q, dark);
    }
  }
  return b;
};

/** A long wall, painted from end to end: hills, a sun that goes down behind them, and big leaves in front. It goes along with the road. */
const MURAL_W = 176;
export const MURAL_H = 46;
const mural = (): Bitmap => {
  const b = new Bitmap(MURAL_W, MURAL_H);
  b.rect(0, 0, MURAL_W, MURAL_H, 0xf2a45c);
  b.rect(0, 0, MURAL_W, 12, 0xe8705c).rect(0, 12, MURAL_W, 7, 0xee8a58);
  for (const [r, c] of [[34, 0xf4b45c], [27, 0xf7c866], [20, 0xfbdf8a], [13, 0xfff0bc]] as const) b.oval(96, 30, r, r, c);
  const hill = (y0: number, a: number, w: number, p: number, rgb: number, rim: number): void => {
    for (let x = 0; x < MURAL_W; x++) {
      const y = Math.round(y0 - a * Math.sin((x / w) * Math.PI * 2 + p));
      b.vline(x, y, MURAL_H - y, rgb).rect(x, y, 1, 2, rim);
    }
  };
  hill(28, 6, 88, 0.6, 0x9a4f8c, 0xc877a4);
  hill(33, 5, 58.7, 2.2, 0x4f63a4, 0x7f97cc);
  hill(39, 3, 44, 1, 0x2f8088, 0x68b8a8);
  // Agaves and one kind of flower, all of it large and flat.
  for (const [x, k] of [[14, 0], [58, 1], [128, 0], [160, 1]] as const) {
    for (let i = -3; i <= 3; i++) b.poly([[x - 4 + i, 46], [x + 4 + i, 46], [x + i * 6, 24 + Math.abs(i) * 4]], i < 0 ? 0x86b86a : i > 0 ? 0x4f8c5c : 0xa9d080);
    if (k) for (const [q, y] of [[-9, 24], [11, 21]] as const) b.vline(x + q, y, 24, 0x4f8c5c).oval(x + q, y, 5, 5, 0xf06a8c).oval(x + q - 1, y - 1, 2.6, 2.6, 0xffd07a);
  }
  b.rect(0, 0, MURAL_W, 3, 0xe6c8a4).hline(0, 0, MURAL_W, 0xfbe6c4).hline(0, 3, MURAL_W, 0xa2604c);
  return b;
};

/** Where the painted wall begins and ends. */
const pier = (): Bitmap => {
  const b = new Bitmap(14, 54);
  const c = ramp(0xd9b48e);
  b.rect(1, 4, 12, 50, c[2]).rect(1, 4, 2, 50, c[3]).rect(10, 4, 3, 50, c[1]);
  for (let y = 12; y < 54; y += 8) b.hline(1, y, 12, c[1]);
  b.rect(0, 0, 14, 4, c[3]).hline(0, 0, 14, c[4]).hline(0, 3, 14, c[0]);
  return b;
};

export const drawHill = (atlas: Atlas): void => {
  atlas.add('bd-cottage', cottage());
  atlas.add('bd-guard', guard(), 0, 0);
  atlas.add('bd-stairs', stairs());
  atlas.add('bd-mural', mural(), 0, 0);
  atlas.add('bd-pier', pier());
};

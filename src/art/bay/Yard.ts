import { MAT, mix, type Bitmap } from '../Bitmap.ts';
import { ledge } from '../BlockArt.ts';
import type { Ramp } from '../Palette.ts';
import { LEAF } from './russianhill/parts.ts';

interface Coat { readonly wall: Ramp; readonly trim: Ramp; readonly door: Ramp; readonly gilt: Ramp }

/** What stands in front of a house or hangs on it: hedges, fences, pots, iron stairs, and those who live there. */

export const IRON: Ramp = [0x262e4b, 0x36405f, 0x4b5a80, 0x6a7a9c, 0x9aa8c0];
export const STONE: Ramp = [0x6f6680, 0x978a94, 0xc2b2a8, 0xd8cab8, 0xf0e4d0];
export const WARM: Ramp = [0x5c3446, 0x8c4a48, 0xb8624e, 0xca7c60, 0xe8ab88];

/** The upper half of an oval that stands on row `y`. */
export const arch = (b: Bitmap, cx: number, y: number, rx: number, ry: number, rgb: number, mat: number = MAT.solid): void => {
  for (let j = 0; j < ry; j++) {
    const half = Math.round(rx * Math.sqrt(1 - ((j + 0.5) / ry) ** 2));
    b.hline(cx - half, y - 1 - j, half * 2, rgb, mat);
  }
};

/** A clipped bush: three tones in rounded clusters. (cx, y) is the middle of its foot. */
export const bush = (b: Bitmap, cx: number, y: number, w: number, h: number, r: Ramp = LEAF): void => {
  const rx = w / 2;
  b.oval(cx, y - h * 0.5, rx, h * 0.52, r[1]).oval(cx - rx * 0.14, y - h * 0.58, rx * 0.8, h * 0.4, r[2]).oval(cx - rx * 0.3, y - h * 0.7, rx * 0.44, h * 0.22, r[3]);
  for (let i = 0; i < w - 4; i += 5) b.px(cx - rx + 2 + i, y - h * 0.3 - (i % 2) * 2, r[0]);
};

/** Heads of flowers over leaves, `n` of them. */
export const blooms = (b: Bitmap, x: number, y: number, w: number, colors: readonly number[]): void => {
  for (let i = 0; i < w; i++) b.vline(x + i, y - 2 - ((i * 5) % 3), 3 + ((i * 5) % 3), i % 3 === 1 ? LEAF[1] : LEAF[2]);
  for (let i = 0, k = 0; i < w - 1; i += 3, k++) {
    const c = colors[k % colors.length]!;
    const v = y - 4 - ((k * 2) % 3);
    b.rect(x + i, v, 2, 2, c).px(x + i, v, mix(c, 0xfff3d9, 0.5));
  }
};

/** A window box full of them. */
export const box = (b: Bitmap, x: number, y: number, w: number, c: Coat, colors: readonly number[] = [0xf0587c, 0xf8dc68]): void => {
  b.rect(x, y, w, 4, c.door[2]).hline(x, y, w, c.door[4]).hline(x, y + 3, w, c.door[0]);
  blooms(b, x, y - 1, w, colors);
};

/** A plant in its pot. */
export const pot = (b: Bitmap, x: number, y: number, h = 7, tint = 0xc87850): void => {
  b.rect(x, y - 4, 5, 4, tint).hline(x, y - 4, 5, mix(tint, 0xfff3d9, 0.5)).vline(x + 4, y - 3, 3, mix(tint, 0x172038, 0.35));
  bush(b, x + 2.5, y - 4, 8, h);
};

/** Pickets with pointed heads. */
export const pickets = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp): void => {
  b.hline(x, y - h + 3, w, r[2]).hline(x, y - 3, w, r[1]);
  for (let i = 0; i + 2 <= w; i += 4) b.rect(x + i, y - h + 1, 2, h - 1, r[3]).vline(x + i + 1, y - h + 1, h - 1, r[2]).px(x + i, y - h, r[4]);
};

/** Turned balusters under a hand rail. `y` is its foot. */
export const balusters = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp, back = -1): void => {
  if (back >= 0) b.rect(x, y - h, w, h, back);
  for (let i = 1; i < w - 1; i += 3) b.vline(x + i, y - h + 1, h - 1, r[3]);
  b.hline(x, y - h, w, r[4]).hline(x, y - h + 1, w, r[2]).hline(x, y - 1, w, r[2]);
};

/** A round column on a square foot, `w` wide. */
export const pillar = (b: Bitmap, x: number, y0: number, y1: number, w: number, r: Ramp): void => {
  for (let i = 0; i < w; i++) b.vline(x + i, y0, y1 - y0, r[i === 0 ? 3 : i < w * 0.45 ? 4 : i < w * 0.75 ? 2 : 1]!);
  ledge(b, x - 1, y0, w + 2, 3, r, r[1]);
  b.rect(x - 1, y1 - 3, w + 2, 3, r[2]).hline(x - 1, y1 - 3, w + 2, r[4]).hline(x - 1, y1 - 1, w + 2, r[1]);
};

/** Courses of squared stone, or of brick if they are thin. */
export const courses = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp, tall = 6, long = 12): void => {
  b.rect(x, y, w, h, r[2]);
  for (let j = 0, row = 0; j < h; j += tall, row++) {
    b.hline(x, y + j + tall - 1 < y + h ? y + j + tall - 1 : y + h - 1, w, mix(r[2], r[1], 0.55));
    for (let i = (row % 2) * (long >> 1); i < w; i += long) {
      if ((i * 7 + row * 5) % 4 === 0) b.rect(x + i + 1, y + j, Math.min(long - 1, w - i - 1), Math.min(tall - 1, h - j), mix(r[2], r[3], 0.6));
      b.vline(x + i, y + j, Math.min(tall - 1, h - j), mix(r[2], r[1], 0.4));
    }
  }
};

/** Stairs that climb along the wall, each step three wide and two high. It begins at (x, y) and goes to the right, or to the left with `s` -1. */
export const climb = (b: Bitmap, x: number, y: number, n: number, s: 1 | -1, c: Coat, r: Ramp = c.trim, under = c.wall[1]): void => {
  for (let k = 0; k < n; k++) {
    const at = s > 0 ? x + k * 3 : x - k * 3 - 3;
    const top = y - (k + 1) * 2;
    b.rect(at, top, 3, y - top, under).hline(at, top, 3, r[4]).hline(at, top + 1, 3, r[1]);
  }
  // Under them it is boarded up: a line in every fourth row, no lines where the steps are.
  for (let k = 1; k < n; k++) for (let v = 4; v < (k + 1) * 2 - 2; v += 4) b.hline(s > 0 ? x + k * 3 : x - k * 3 - 3, y - v, 3, mix(under, 0x172038, 0.16));
  // The rail runs along in front of it.
  for (let k = 0; k < n; k++) {
    const at = s > 0 ? x + k * 3 : x - k * 3 - 3;
    const top = y - (k + 1) * 2 - 9;
    b.vline(at + 1, top + 1, 8, r[3]).hline(at, top, 3, r[4]).hline(at, top + 1, 3, r[2]);
  }
  const post = s > 0 ? x - 2 : x - 1;
  b.rect(post, y - 14, 3, 14, r[2]).vline(post, y - 14, 14, r[4]).rect(post, y - 16, 3, 2, c.gilt[3]);
};

/** An iron balcony of a fire escape, and the ladder down from it. */
export const landing = (b: Bitmap, x: number, y: number, w: number): void => {
  b.hline(x, y - 9, w, IRON[2]).hline(x, y - 5, w, IRON[1]).rect(x, y - 1, w, 2, IRON[1]).hline(x, y - 1, w, IRON[3]);
  for (let i = 0; i < w; i += 4) b.vline(x + i, y - 9, 9, IRON[1]);
};
export const ladder = (b: Bitmap, x0: number, y0: number, x1: number, y1: number): void => {
  b.line(x0, y0, x1, y1, IRON[1]).line(x0 + 4, y0, x1 + 4, y1, IRON[2]);
  const n = Math.floor((y1 - y0) / 3);
  for (let k = 1; k < n; k++) b.hline(Math.round(x0 + ((x1 - x0) * k) / n) + 1, y0 + k * 3, 3, IRON[1]);
};

/** A cat that has the sun to itself, ten by ten. */
const CAT = ['a..a......', 'aaaa......', 'aeae......', 'aaca......', '.aaaa.....', '.acaaa....', '.acaaaa...', '.acaaaa.a.', '.a.aaaa..a', '.a.aaaaaa.'] as const;
export const cat = (b: Bitmap, x: number, y: number, fur = 0xe0963c, chest = 0xfff0d8): void => {
  b.art(x, y - 10, CAT, { a: fur, c: chest, e: 0x2c2c48 });
};

/** Somebody at an upper window or on a balcony with a can, giving the flowers their water. 15×17, cut off at the rail. */
const WATERING = [
  '...HHHH........', '..HHHHHH.......', '..HHSSSS.......', '..HSKSSK.......', '..HSKSSK.......', '...SrSSS.......', '....SSS........',
  '..iJJJJ........', '.iJJJJJJ.......', '.iJJjJJJSS.cc..', '.iJJJjjjSScccc.', '.iJJJJJ...cccCc', '.iJJJJj...ccc..',
] as const;
export const watering = (b: Bitmap, x: number, y: number, shirt: number, hair: number, skin = 0xf3c4a0): void => {
  b.art(x, y - WATERING.length, WATERING, {
    H: hair, S: skin, r: mix(skin, 0xf0587c, 0.3), K: 0x232b47, J: shirt, i: mix(shirt, 0xfff3d9, 0.35), j: mix(shirt, 0x172038, 0.3), c: 0x6a9cb0, C: 0xa8d0d8,
  });
  for (let k = 0; k < 4; k++) b.px(x + 15 + (k >> 1), y + k * 2, 0xc8e8f0);
};

/** Little lamps on a wire that hangs a little. */
export const fairy = (b: Bitmap, x: number, y: number, w: number, sag = 3): void => {
  for (let i = 0; i <= w; i++) {
    const v = y + Math.round(Math.sin((i / w) * Math.PI) * sag);
    b.px(x + i, v, IRON[1]);
    if (i % 6 === 3) b.rect(x + i, v + 1, 1, 2, 0xffd878, MAT.glow);
  }
};

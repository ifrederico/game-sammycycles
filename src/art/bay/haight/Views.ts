import { mix, type Bitmap } from '../../Bitmap.ts';
import { ramp, type Ramp } from '../../Palette.ts';
import type { Draw, Piece } from '../Pack.ts';
import { GOLDEN, TRIM } from './Coats.ts';

/** What is seen where the row of houses opens: the seven sisters over their lawn, and a street that goes straight up. */

const glassy = (b: Bitmap, x: number, y: number, w: number, h: number): void => {
  b.rect(x, y, w, h, 0x4a5c80).hline(x, y, w, 0x7f9fb6);
};

/** One of the seven: garage-less, narrow, a bay under a gable. (x, y) is its lower left corner. */
const sister = (b: Bitmap, x: number, y: number, c: Ramp, g: Ramp): void => {
  const w = 32;
  const t = TRIM;
  const wall = 54;
  b.rect(x, y - wall, w, wall, c[2]).vline(x, y - wall, wall, t[4]).rect(x + w - 2, y - wall, 2, wall, c[1]);
  // Bay on the left, two storeys.
  for (const top of [y - 50, y - 27]) {
    b.rect(x + 2, top, 4, 20, c[3]).rect(x + 6, top, 9, 20, c[2]).rect(x + 15, top, 4, 20, c[1]);
    glassy(b, x + 3, top + 4, 2, 10);
    glassy(b, x + 8, top + 4, 5, 10);
    b.rect(x + 16, top + 4, 2, 10, 0x3c4d6b);
    b.vline(x + 6, top, 20, t[3]).vline(x + 14, top, 20, t[2]).hline(x + 1, top, 19, t[4]).hline(x + 1, top + 1, 19, t[2]).hline(x + 2, top + 15, 17, t[3]).hline(x + 7, top + 17, 7, g[2]);
    b.vline(x + 19, top + 2, 19, c[1]);
  }
  // Door with a hood, a window over it, steps.
  b.rect(x + 22, y - 25, 7, 17, t[2]).rect(x + 23, y - 22, 5, 14, g[1]).hline(x + 21, y - 26, 9, t[4]).rect(x + 23, y - 24, 5, 2, 0xf2cf84);
  for (let j = 0; j < 8; j++) b.hline(x + 21, y - 8 + j, 9, j % 2 ? t[1] : t[3]);
  b.rect(x + 22, y - 48, 7, 14, t[3]);
  glassy(b, x + 23, y - 46, 5, 11);
  b.hline(x + 21, y - 49, 9, g[2]);
  // Steep gable: boards, shingles, two small lights, sun rays.
  for (let j = 0; j < 25; j++) {
    const k = ((j + 1) * 16) / 25;
    const x0 = Math.round(x + 16 - k);
    const x1 = Math.round(x + 16 + k);
    for (let i = x0; i < x1; i++) {
      const l = i - x0;
      const r = x1 - 1 - i;
      b.px(i, y - wall - 25 + j, l === 0 ? 0x6a6a90 : r === 0 ? 0x3f4468 : l < 3 ? t[4] : r < 3 ? t[1] : (j % 4 === 3 ? c[1] : c[3]));
    }
  }
  b.rect(x + 11, y - wall - 11, 10, 9, t[3]);
  glassy(b, x + 12, y - wall - 10, 3, 7);
  glassy(b, x + 17, y - wall - 10, 3, 7);
  b.poly([[x + 11, y - wall - 12], [x + 16, y - wall - 18], [x + 21, y - wall - 12]], g[2]);
  b.hline(x, y - wall, w, t[4]).hline(x, y - wall + 1, w, t[2]).hline(x, y - wall + 2, w, c[1]);
  b.vline(x + 16, y - wall - 29, 5, t[3]);
};

/** Downtown, pale with distance: a pyramid, a tall one with a round top, and their neighbours. */
const downtown = (b: Bitmap, foot: number): void => {
  const f = [0x9fb0cc, 0xb4c2d6, 0x8c9dbe] as const;
  const slab = (x: number, y: number, w: number): void => {
    b.rect(x, y, w, foot - y, f[0]).vline(x, y, foot - y, 0xd0d8e0).rect(x + w - Math.max(2, w >> 2), y, Math.max(2, w >> 2), foot - y, f[2]);
    for (let j = y + 4; j < foot; j += 4) b.hline(x + 2, j, w - 4 - (w >> 2), f[1]);
  };
  for (const [x, y, w] of [[18, 40, 13], [30, 28, 11], [44, 42, 15], [74, 22, 13], [88, 34, 14], [136, 28, 12], [150, 16, 13], [164, 32, 16], [206, 26, 12], [220, 38, 13]] as const) slab(x, y, w);
  b.poly([[112, foot], [122, 2], [124, 2], [134, foot]], f[0]).poly([[123, 2], [124, 2], [134, foot], [125, foot]], f[2]);
  for (let y = 26; y < foot; y += 4) b.hline(Math.round(123 - ((y - 2) * 11) / (foot - 2)) + 2, y, Math.max(1, Math.round(((y - 2) * 9) / (foot - 2)) - 1), f[1]);
  b.oval(192, 16, 9, 13, f[0]).rect(183, 16, 18, foot - 16, f[0]);
  b.rect(196, 9, 5, foot - 9, f[2]).vline(183, 15, foot - 15, 0xd0d8e0);
  for (let x = 185; x < 196; x += 3) b.vline(x, 11, foot - 11, f[1]);
};

const SISTERS: readonly (readonly [number, number])[] = [[0x5f9aa8, 0xd8604c], [0xe8c070, 0x3f7a7c], [0x7a9a68, 0xe8a840], [0xd87a80, 0x5a4a80], [0x6a86c0, 0xf0b84c], [0xe89a68, 0x3f6a88], [0x9a80b8, 0xe8b84c]];

const row: Piece = { w: 240, h: 152, draw: (b) => {
  downtown(b, 80);
  // The hill they stand on climbs to the right, a step for every house.
  const foot = (x: number): number => 125 - Math.floor(x / 32) * 3;
  SISTERS.forEach(([wall, gilt], k) => sister(b, 8 + k * 32, foot(k * 32), ramp(wall), ramp(gilt)));
  // Trees close the row off on both sides.
  const bush = (cx: number, cy: number, r: number): void => {
    b.oval(cx, cy, r, r * 0.9, 0x3f6f50).oval(cx - r * 0.14, cy - r * 0.14, r * 0.82, r * 0.72, 0x588c58).oval(cx - r * 0.3, cy - r * 0.34, r * 0.46, r * 0.38, 0x7cac64);
  };
  bush(4, 104, 13);
  bush(3, 118, 11);
  bush(236, 84, 12);
  bush(237, 98, 12);
  // Pavement, then the lawn in two bands of sun and shade.
  for (let x = 0; x < 240; x++) {
    const y = foot(Math.max(0, x - 8));
    b.vline(x, y, 3, 0xd8ccb8);
    b.vline(x, y + 3, 152 - y - 3, 0x7fb05c);
    b.vline(x, y + 3, 2, 0xa8cc78);
    const wave = Math.round(140 - x * 0.05 + Math.sin(x * 0.045) * 3);
    b.vline(x, wave, 152 - wave, 0x5f9450);
  }
  // Bushes with flowers, somebody's blanket, a path.
  for (const [x, y, r] of [[30, 137, 6], [40, 139, 5], [150, 131, 6], [212, 126, 6]] as const) {
    bush(x, y, r);
    b.rect(x - 2, y - 2, 2, 2, 0xf4a0b8).rect(x + 2, y, 2, 2, 0xf4a0b8);
  }
  b.poly([[96, 151], [107, 151], [116, 119], [113, 119]], 0xe4d4b0);
  b.poly([[166, 140], [186, 139], [190, 145], [169, 146]], 0xe8606c).line(168, 143, 188, 142, 0xfff3d9).line(176, 140, 179, 145, 0xfff3d9);
  // Two on a picnic: heads, shoulders, legs stretched out.
  for (const [x, coat, skin, hair] of [[171, 0x4490cc, 0xe3a877, 0x4a3340], [180, 0xf8dc68, 0xf5c9a2, 0xb8603c]] as const) {
    b.rect(x, 131, 4, 4, skin).hline(x, 130, 4, hair).vline(x - 1, 130, 5, hair).rect(x - 1, 135, 5, 5, coat).rect(x + 3, 139, 5, 2, 0x4a5a90);
  }
} };

/** A side street that climbs away from you, houses on both sides, cars with their wheels turned to the kerb. */
const climb: Piece = { w: 72, h: 128, draw: (b) => {
  const top = 34;
  const h = 128 - top;
  // Where the roadway lies in a row: everything narrows towards the crest.
  const road = (y: number): [number, number] => {
    const t = (y - top) / h;
    const k = 5 + 23 * t * (0.55 + 0.45 * t);
    return [36 - k, 36 + k];
  };
  // Trees on the crest.
  for (const [x, y, r] of [[26, 30, 8], [36, 27, 9], [46, 31, 8]] as const) b.oval(x, y, r, r, 0x5f8a62).oval(x - 2, y - 2, r * 0.6, r * 0.6, 0x7fa86c);
  // Houses step down towards you, the near ones biggest.
  const rows: readonly (readonly [number, number, number, number])[] = [[top + 2, 12, 26, 0xc8a0b0], [top + 14, 16, 34, 0xe0b878], [top + 32, 22, 44, 0x68a0a0], [top + 60, 34, 62, 0xc06a70]];
  for (const [y, wide, tall, wall] of rows) {
    const [l, r] = road(y + 6);
    const foot = Math.min(128, y + 14 + wide);
    for (const s of [0, 1]) {
      const c = ramp(s ? mix(wall, 0x6a7ab8, 0.45) : wall);
      const x0 = s ? Math.round(r + 3) : 0;
      const x1 = s ? 72 : Math.round(l - 3);
      const up = foot - tall - (s ? 5 : 0);
      const face = s ? c[1] : c[2];
      b.rect(x0, up, x1 - x0, foot - up, face).hline(x0, up, x1 - x0, TRIM[4]).hline(x0, up + 1, x1 - x0, TRIM[2]).hline(x0, up + 2, x1 - x0, c[0]);
      // The bay on each front, seen from the side.
      const bx = s ? x0 : x1 - 3;
      b.rect(bx, up + 6, 3, tall - 16, s ? c[2] : c[1]);
      for (let j = up + 6; j < foot - 14; j += 14) for (let i = x0 + 3; i < x1 - 4; i += 8) b.rect(i, j, 4, 8, 0x4a5c80).hline(i, j - 1, 4, TRIM[3]).hline(i, j, 4, 0x7f9fb6);
    }
  }
  for (let y = top; y < 128; y++) {
    const [l, r] = road(y);
    const t = (y - top) / h;
    const walk = 1 + 5 * t;
    b.rect(Math.round(l - walk), y, Math.round(r + walk) - Math.round(l - walk), 1, 0xd0c4b8);
    b.rect(Math.round(l), y, Math.round(r) - Math.round(l), 1, y % 3 ? 0x6f7690 : 0x7a8098);
    if (Math.floor(Math.sqrt(t) * 15) % 2) b.px(36, y, GOLDEN[3]);
  }
  // Parked: the back of each car, smaller and smaller.
  const car = (x: number, y: number, w: number, c: number): void => {
    const r = ramp(c);
    const k = Math.round(w * 0.7);
    b.rect(x, y - k, w, k, r[2]).rect(x + 1, y - k - 2, w - 2, 3, r[3]).rect(x + 2, y - k, w - 4, Math.max(1, k >> 1), 0x4a5c80).hline(x, y - 1, w, r[0]);
    if (w > 6) b.px(x, y - 3, 0xe85c50);
    if (w > 6) b.px(x + w - 1, y - 3, 0xe85c50);
  };
  for (const [y, c, d] of [[46, 0xe0a040, 0x5a90b8], [58, 0x5aa088, 0xd87068], [76, 0xd86a58, 0xf0d8a0], [100, 0x4a80b0, 0xe8b04c]] as const) {
    const [l, r] = road(y);
    const w = Math.round(3 + ((y - top) / h) * 14);
    car(Math.round(l) + 1, y, w, c);
    car(Math.round(r) - 1 - w, y - 5, w, d);
  }
  // Crossing at the bottom.
  for (let x = 12; x < 62; x += 7) b.poly([[x, 126], [x + 4, 126], [x + 4 + (36 - x) * 0.06, 119], [x + (36 - x) * 0.06, 119]], 0xeee0c8);
} };

export const VIEWPOINTS: Readonly<Record<string, Piece>> = { 'ha-row': row, 'ha-climb': climb };

/** The postcard: three of the sisters before a big sun. */
export const card: Draw = (b) => {
  const sky = [0x6ab0cc, 0x9accd0, 0xd0dcc4, 0xf8dca8] as const;
  for (let y = 0; y < 32; y++) b.hline(0, y, 50, sky[Math.min(3, Math.floor(y / 6))]!);
  b.oval(39, 9, 6, 6, 0xfff0b8);
  b.poly([[27, 32], [31, 3], [35, 32]], 0xa0b4cc);
  [[0x8a4a86, 0xeebb48], [0x2f9a98, 0xee8250], [0xdc6a80, 0xeebb48]].forEach(([c, g], k) => {
    const r = ramp(c!);
    const x = 2 + k * 16;
    const y = 15 - k;
    for (let j = 0; j < 11; j++) {
      const w = Math.round(((j + 1) * 7.5) / 11);
      b.hline(x + 7 - w, y - 11 + j, w * 2 + 1, r[3]).px(x + 7 - w, y - 11 + j, TRIM[4]);
      b.px(x + 7 + w, y - 11 + j, TRIM[1]);
    }
    b.rect(x + 5, y - 4, 5, 4, g!).rect(x + 6, y - 3, 3, 3, 0x3c4d6b);
    b.rect(x, y, 15, 28 - y, r[2]).vline(x + 14, y, 28 - y, r[1]).hline(x, y, 15, TRIM[4]).hline(x, y + 1, 15, g!);
    b.rect(x + 1, y + 3, 7, 28 - y - 3, r[3]).rect(x + 2, y + 4, 5, 4, 0x3c4d6b).rect(x + 2, y + 10, 5, 3, 0x3c4d6b).hline(x + 1, y + 8, 7, TRIM[3]);
    b.rect(x + 10, y + 4, 3, 4, 0x3c4d6b).hline(x + 9, y + 3, 5, TRIM[3]).rect(x + 10, y + 10, 3, 18 - y + 0, g!);
  });
  for (let x = 0; x < 50; x++) {
    const y = 28 - Math.round(x / 22);
    b.vline(x, y, 32 - y, 0x6fa456).hline(x, y, 1, 0xa8cc78);
  }
};

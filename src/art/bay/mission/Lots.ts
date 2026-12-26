import { Bitmap, mix } from '../../Bitmap.ts';
import { MAT } from '../../Bitmap.ts';
import { C } from '../../Palette.ts';
import type { Piece } from '../Pack.ts';
import { BRICK, CREAM, TURQUOISE, tiles } from './Kit.ts';
import { HOUSES } from './Houses.ts';
import { MURALS, colibris, river } from './Murals.ts';

/** What is seen between two houses: streets that lead away from you, drawn in true perspective from flat pictures. */

const NIGHT = 0x2a1c48;

/** Pictures side by side, for a wall that runs into the distance. */
const gallery = (h: number, parts: readonly (readonly [w: number, draw: (b: Bitmap) => void])[]): Bitmap => {
  const all = new Bitmap(parts.reduce((n, p) => n + p[0], 0), h);
  let x = 0;
  for (const [w, draw] of parts) {
    const t = new Bitmap(w, h);
    draw(t);
    all.blit(t, x, 0);
    x += w;
  }
  return all;
};

interface Street { readonly w: number; readonly h: number; readonly eye: readonly [x: number, y: number]; readonly top: number; readonly end: number; readonly depth: number }

/** One side wall. `side` -1 is the left one. */
const flank = (b: Bitmap, s: Street, side: -1 | 1, picture: Bitmap, dim: number): void => {
  const [ex, ey] = s.eye;
  const reach = side < 0 ? ex : s.w - ex;
  for (let d = s.end; d < reach; d++) {
    const x = side < 0 ? ex - d - 1 : ex + d;
    const near = d / reach;
    const u = Math.floor(s.depth * (1 / near - 1)) % picture.w;
    const top = ey + (s.top - ey) * near;
    const foot = ey + (s.h - ey) * near;
    for (let y = Math.floor(top); y < foot; y++) {
      const v = Math.floor(((y - top) / (foot - top)) * picture.h);
      const c = picture.get(side < 0 ? u : picture.w - 1 - u, v);
      if (c >= 0) b.px(x, y, mix(mix(c, NIGHT, dim), 0xf0a07a, 0.34 * (1 - near) ** 2));
    }
  }
};

/** String of paper flags or bulbs from wall to wall, `near` 0..1. */
const string = (b: Bitmap, s: Street, near: number, up: number, bulbs: boolean): void => {
  const [ex, ey] = s.eye;
  const x0 = Math.round(ex * (1 - near));
  const x1 = Math.round(ex + (s.w - ex) * near);
  const y = ey + (s.top - ey) * near * up;
  const hues = [0xf0407c, 0xffd23e, 0x1fb8ae, 0xff8a3c, 0x8a4cb8];
  const step = Math.max(3, Math.round(9 * near));
  for (let x = x0; x < x1; x++) {
    const u = ((x - x0) / (x1 - x0)) * 2 - 1;
    const yy = Math.round(y + (1 - u * u) * 9 * near);
    b.px(x, yy, NIGHT);
    const k = Math.floor((x - x0) / step);
    if (bulbs) {
      if ((x - x0) % step === step >> 1) b.rect(x, yy + 1, 2, 2, 0xffe2a0, MAT.glow);
    } else if ((x - x0) % step < step - 1) b.vline(x, yy + 1, Math.round(9 * near) - ((x - x0) % 2), hues[k % 5]!);
  }
};

const alley = (b: Bitmap): void => {
  const s: Street = { w: 96, h: 128, eye: [50, 58], top: 6, end: 7, depth: 105 };
  const [ex, ey] = s.eye;
  // The pavement: somebody has painted flowers on it, too.
  for (let y = ey + 8; y < s.h; y++) {
    const near = (y - ey) / (s.h - ey);
    const z = 1 / near;
    const a = ex - ex * near;
    const w = s.w * near;
    for (let x = Math.floor(a); x < a + w; x++) {
      const u = (x - ex) / near;
      const ring = Math.hypot(u / 17, ((z * 2.2) % 2) * 1.6 - 1.6);
      b.px(x, y, ring < 0.5 ? 0xffd23e : ring < 0.95 ? 0xf0508c : ring < 1.35 ? 0x2fb8c8 : Math.floor(z * 2.2) % 2 ? 0xa88a98 : 0xb898a0);
    }
  }
  // At its end the street behind, in the last sun.
  b.rect(ex - 7, ey - 6, 15, 14, 0xffb868, MAT.glow).rect(ex - 7, ey + 2, 6, 6, 0xd86a5a).rect(ex + 2, ey, 6, 8, 0xc0506a).vline(ex, ey - 4, 12, 0x5a3050).hline(ex - 3, ey - 4, 7, 0x5a3050).hline(ex - 2, ey - 5, 5, 0x5a3050);
  const left = gallery(112, [[96, MURALS[2]!], [96, colibris], [96, MURALS[3]!], [96, river]]);
  const right = gallery(112, [[96, colibris], [96, MURALS[3]!], [96, river], [96, MURALS[2]!]]);
  flank(b, s, -1, left, 0.2);
  flank(b, s, 1, right, 0);
  string(b, s, 0.34, 0.92, true);
  string(b, s, 0.55, 0.95, false);
  string(b, s, 0.86, 0.96, false);
};

/** A side street that climbs away from you between painted houses, with parked cars on both sides. */
const climb = (b: Bitmap): void => {
  const s: Street = { w: 120, h: 144, eye: [58, 40], top: -4, end: 9, depth: 120 };
  const [ex, ey] = s.eye;
  for (let y = ey + 8; y < s.h; y++) {
    const near = (y - ey) / (s.h - ey);
    for (let x = Math.floor(ex - ex * near); x < ex + (s.w - ex) * near; x++) {
      const u = (x - ex) / (near * 60);
      const z = 1 / near;
      const walk = Math.abs(u) > 0.74;
      b.px(x, y, walk ? (Math.abs(u) < 0.78 ? 0xf0dcc8 : 0xc0a4a4) : Math.abs(u) < 0.03 && Math.floor(z * 4) % 2 ? 0xffd25a : Math.floor(z * 2.5) % 5 === 0 ? 0x5a4e74 : 0x64567c);
    }
  }
  const row = (names: readonly (readonly [string, number])[]): Bitmap => {
    const all = gallery(136, names.map(([n, c]) => [HOUSES[n]!.w, (q: Bitmap): void => {
      const h = HOUSES[n]!;
      const t = new Bitmap(h.w, h.h);
      h.draw(t, c);
      q.blit(t, 0, 136 - h.h);
    }] as const));
    return all;
  };
  flank(b, s, -1, row([['mi-bays', 1], ['mi-arches', 2], ['mi-flat', 2], ['mi-bays', 0], ['mi-flat', 1]]), 0.22);
  flank(b, s, 1, row([['mi-flat', 3], ['mi-bays', 4], ['mi-arches', 0], ['mi-bays', 3], ['mi-flat', 0]]), 0);
  // Cars nose to tail, smaller and smaller.
  for (const [near, c, side] of [[0.24, 0x3264d2, 1], [0.3, 0xe04a3c, -1], [0.38, 0xf6e3bc, 1], [0.5, 0x1fb8ae, -1], [0.62, 0xffb52e, 1]] as const) {
    const w = Math.round(26 * near);
    const h = Math.round(24 * near);
    const x = Math.round(ex + side * 34 * near - w / 2);
    const y = Math.round(ey + (s.h - ey) * near);
    b.rect(x, y - Math.round(h * 0.62), w, Math.round(h * 0.5), c).rect(x + 1, y - h, w - 2, Math.round(h * 0.42), mix(c, C.paper, 0.2)).rect(x + 2, y - h + 1, w - 4, Math.round(h * 0.3), 0x4a5a8a);
    b.rect(x, y - Math.round(h * 0.14), Math.ceil(w / 5), Math.ceil(h * 0.16), NIGHT).rect(x + w - Math.ceil(w / 5), y - Math.round(h * 0.14), Math.ceil(w / 5), Math.ceil(h * 0.16), NIGHT);
    b.rect(x, y - Math.round(h * 0.48), Math.ceil(w / 7), 2, 0xff5a4c, MAT.glow).rect(x + w - Math.ceil(w / 7), y - Math.round(h * 0.48), Math.ceil(w / 7), 2, 0xff5a4c, MAT.glow);
  }
  string(b, s, 0.6, 0.6, false);
};

/** Dinner in the yard: tables under bulbs, bougainvillea over the wall. */
const patio = (b: Bitmap): void => {
  const r = TURQUOISE;
  // Back wall with a painted sun and pots.
  b.rect(0, 34, 96, 46, r[2]).hline(0, 33, 96, CREAM[4]).rect(0, 34, 96, 2, CREAM[2]).hline(0, 36, 96, r[0]);
  tiles(b, 0, 68, 96, 9, 0x2a62c8, 0xffd23e);
  b.oval(48, 54, 11, 11, 0xffc83c).oval(48, 54, 8, 8, 0xff8a3c).rect(44, 52, 2, 2, NIGHT).rect(51, 52, 2, 2, NIGHT).hline(45, 57, 7, NIGHT);
  for (const [x, y, k] of [[4, 34, 9], [13, 30, 11], [24, 34, 8], [82, 31, 10], [92, 36, 8], [72, 36, 6]] as const) b.oval(x, y, k, k * 0.8, 0x2f7a4e);
  for (let i = 0; i < 46; i++) {
    const x = [4, 13, 24, 82, 92, 74][i % 6]! + ((i * 7) % 17) - 8;
    const y = 28 + ((i * 5) % 15);
    if (b.get(x, y) === 0x2f7a4e) b.rect(x, y, 3, 2, i % 3 ? 0xf0308c : 0xff7ab8);
  }
  for (const x of [1, 93]) b.rect(x, 4, 2, 76, 0x5a3050).vline(x, 4, 76, 0x8a5060);
  for (let x = 2; x < 94; x++) {
    const u = (x - 48) / 46;
    b.px(x, Math.round(16 - 11 * u * u), NIGHT);
    if (x % 9 === 5) b.rect(x - 1, Math.round(16 - 11 * u * u) + 1, 2, 3, 0xffe2a0, MAT.glow);
  }
  // Tables with cloths, chairs in every colour.
  for (const [x, c, z] of [[20, 0xf0407c, 0xffd23e], [66, 0xffc42e, 0x3264d2]] as const) {
    for (const [dx, f] of [[-12, 1], [16, -1]] as const) b.rect(x + dx, 62, 8, 2, z).vline(x + dx + (f > 0 ? 0 : 7), 50, 26, z).vline(x + dx + (f > 0 ? 7 : 0), 64, 12, mix(z, NIGHT, 0.35)).rect(x + dx + (f > 0 ? 0 : 5), 51, 3, 7, z);
    b.rect(x - 6, 60, 24, 9, c).hline(x - 6, 60, 24, mix(c, C.paper, 0.5)).vline(x + 5, 69, 9, NIGHT).hline(x + 1, 78, 10, NIGHT);
    for (let i = 0; i < 24; i += 4) b.rect(x - 6 + i, 68, 2, 2, CREAM[3]);
    b.rect(x - 2, 56, 3, 4, 0x9adcd8).rect(x + 5, 57, 8, 3, 0xe04a3c).rect(x + 6, 56, 6, 1, 0xffd23e);
  }
  b.rect(0, 77, 96, 3, BRICK[1]).hline(0, 77, 96, BRICK[3]);
};

export const LOTS: Readonly<Record<string, Piece>> = {
  'mi-alley': { w: 96, h: 128, draw: alley },
  'mi-climb': { w: 120, h: 144, draw: climb },
  'mi-patio': { w: 96, h: 80, draw: patio },
};

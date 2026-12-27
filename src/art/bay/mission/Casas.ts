import { DOOR, STONE, bust, frontDoor, label, ledge, pendant, sash, spines } from '../../BlockArt.ts';
import { MAT, mix, type Bitmap } from '../../Bitmap.ts';
import { BIG } from '../../Font.ts';
import { C, R, type Ramp } from '../../Palette.ts';
import type { House } from '../Pack.ts';
import { IRON, arch, balusters, blooms, bush, cat, courses, fairy, ladder, pickets, pillar, pot, watering } from '../Yard.ts';
import { BRICK, COBALT, CREAM, LIME, MANGO, MARIGOLD, PANE, PINK, TILE, TURQUOISE, VIOLET, arched, bay, casement, corbel, cornice, lit, onto, paint, rooftiles, show, tiles } from './Kit.ts';
import { fruit, lightbox } from './Shops.ts';

/** The rest of the neighbourhood: between two shops stand a bell wall, a bicycle workshop, a school, and houses for one, for three and for thirty families. */

/** Walls, trim, and the colour of doors and awnings. */
type Coat = readonly [r: Ramp, t: Ramp, a: Ramp];

const FRAME = 0x3a4a80;
const PLUM = 0x3a1a4e;
const LEAVES: Ramp = [0x1f4a4a, 0x2f6a4a, 0x3f8a4e, 0x68ac52, 0xa8d068];
const CORAL = paint(0xf0705a);
const JADE = paint(0x2f9a78);
const SKY = paint(0x5aa8d8);
const CLAY: Ramp = [0x6a3448, 0xb06a54, 0xeeb27c, 0xf8c894, 0xffe4b8];
const TEALS: Ramp = [0x1c5a6a, 0x1f8a90, 0x2fb8b0, 0x6ad8c8, 0xb8f0e0];
const GOLD: Ramp = [0x9a6a3a, 0xd8963a, 0xffd25a, 0xffe08a, 0xfff0b8];

const casa = (w: number, h: number, eaves: number, coats: readonly Coat[], draw: (b: Bitmap, c: Coat, v: number) => void, signs: readonly string[] = []): House => (
  { w, h, eaves, walls: coats.map(([r]) => r[2]), ...(signs.length ? { shops: coats.map((_, i) => signs[i % signs.length]!) } : {}), draw: (b, v) => draw(b, coats[v]!, v) });

/** Stucco: sun on its left edge, shade on its right, and here and there a patch where it was mended. */
const face = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp): void => {
  b.rect(x, y, w, h, r[2]).vline(x, y, h, r[3]).vline(x + w - 1, y, h, r[1]);
  for (let k = 0; k * 260 < w * h; k++) b.rect(x + 3 + ((k * 37 + w) % Math.max(1, w - 9)), y + 3 + ((k * 53 + h) % Math.max(1, h - 6)), 3 + (k % 3), 1, mix(r[2], k % 2 ? r[3] : r[1], 0.35));
};
/** Siding: a dark line in every fourth row. */
const siding = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp): void => {
  b.rect(x, y, w, h, r[2]);
  for (let j = 3; j < h; j += 4) b.hline(x, y + j, w, mix(r[2], r[1], 0.45));
  b.vline(x, y, h, r[3]).vline(x + w - 1, y, h, r[1]);
};
/** A pane behind which somebody is at home. */
const home = (b: Bitmap, x: number, y: number, w: number, h: number): void => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    // The bars stay dark in front of the light.
    const k = PANE.indexOf(b.get(x + i, y + j));
    if (k >= 0 && b.mat(x + i, y + j) >= MAT.window) b.px(x + i, y + j, mix(mix(0xffd27c, 0xe88a50, j / h), k > 1 ? 0xffecb0 : 0xc86a48, 0.18), MAT.glow);
  }
};
/** Steps from (x, y) down to the pavement `y1`, wider with every one. */
const stoop = (b: Bitmap, x: number, y: number, y1: number, w: number, t: Ramp): void => {
  for (let v = y, k = 0; v < y1; v += 3, k++) b.rect(x - (k >> 1), v, w + (k >> 1) * 2, 3, t[1]).hline(x - (k >> 1), v, w + (k >> 1) * 2, t[4]).hline(x - (k >> 1), v + 1, w + (k >> 1) * 2, t[3]);
};
/** A slanting roof of round tiles, `a` narrower at the top on either side. */
const slope = (b: Bitmap, x: number, y: number, w: number, h: number, a: number): void => {
  for (let j = 0; j < h; j++) {
    const k = Math.round(a * (1 - j / h));
    for (let i = k; i < w - k; i++) {
      const u = i % 4;
      b.px(x + i, y + j, j % 4 === 3 ? TILE[u === 3 ? 0 : 1]! : TILE[u === 3 ? 1 : u === 0 ? 4 : u === 1 ? 3 : 2]!);
    }
  }
  b.hline(x + a, y, w - a * 2, TILE[4]);
  for (let i = 0; i < w; i++) if (i % 4 !== 3) b.px(x + i, y + h, TILE[1]);
};
/** A gable with a rim, over which the wall goes on. */
const peak = (b: Bitmap, cx: number, y0: number, y1: number, half: number, r: Ramp, t: Ramp): void => {
  for (let v = y0; v < y1; v++) {
    const k = Math.round(((v - y0 + 1) / (y1 - y0)) * half);
    b.rect(cx - k, v, k * 2, 1, r[2]);
    if ((v - y0) % 4 === 3) b.hline(cx - k, v, k * 2, mix(r[2], r[1], 0.45));
    b.rect(cx - k - 2, v, 4, 1, t[4]).rect(cx + k - 2, v, 4, 1, t[2]).rect(cx + k + 1, v, 1, 1, t[1]);
    b.rect(cx - k + 2, v, 1, 1, r[1]);
  }
  b.rect(cx - 2, y0 - 2, 4, 3, t[3]);
};
/** Bougainvillea: a cloud that hangs, brightest where the last sun is. */
const vine = (b: Bitmap, x: number, y: number, w: number, h: number, c = 0xe03a8c): void => {
  const n = Math.round((w * h) / 22);
  for (let k = 0; k < n; k++) {
    const u = ((k * 61) % 97) / 97;
    const v = ((k * 37) % 89) / 89;
    if (v > 1 - Math.abs(u - 0.4) * 0.9) continue;
    const [px, py] = [x + u * w, y + v * h];
    b.oval(px, py, 3.2, 2.6, k % 3 === 0 ? 0x3f8a4e : mix(c, k % 2 ? 0x5a1a6a : 0xffb0d0, v < 0.35 ? 0.22 : 0.08));
    if (k % 3) b.rect(px - 1, py - 1, 2, 1, mix(c, 0xffe0f0, 0.5));
  }
};
const lantern = (b: Bitmap, x: number, y: number): void => {
  b.rect(x, y, 4, 6, 0xffdc88, MAT.glow).rect(x - 1, y - 2, 6, 2, IRON[1]).hline(x, y + 6, 4, IRON[1]).rect(x + 1, y - 3, 2, 1, IRON[2]);
};
/** A little bell. */
const bell = (b: Bitmap, cx: number, y: number, r: number): void => {
  b.rect(cx - r - 1, y - 2, r * 2 + 2, 2, 0x5a3a44).oval(cx, y + r, r, r, GOLD[1]).rect(cx - r, y + r, r * 2, r, GOLD[1]).rect(cx - r - 1, y + r * 2 - 1, r * 2 + 2, 2, GOLD[2]).vline(cx - r + 1, y + 2, r * 2 - 2, GOLD[4]).rect(cx - 1, y + r * 2 + 1, 2, 2, 0x5a3a44);
};
const bicycle = (b: Bitmap, x: number, y: number, c: number): void => {
  for (const cx of [x + 5, x + 19]) b.ring(cx + 0.5, y - 5, 5, 1.2, 0x2a1c48).px(cx, y - 5, 0xd8d0c8);
  b.line(x + 5, y - 5, x + 9, y - 11, c).line(x + 9, y - 11, x + 17, y - 11, c).line(x + 10, y - 5, x + 17, y - 11, c).line(x + 5, y - 5, x + 10, y - 5, c).line(x + 19, y - 5, x + 17, y - 14, c).line(x + 10, y - 5, x + 8, y - 13, c).hline(x + 6, y - 13, 5, 0x2a1c48).hline(x + 16, y - 15, 4, 0x2a1c48);
};

/** Two who dance: he turns her, her skirt is late. */
const PAIR = [
  '....mm...mm...', '...mmmm.mmmm..', '...mmmm.mmmm..', '....mm...mm...', '...mmmmmmmm...', '..mmmmmmmmdd..', '..mmmmm..ddd..', '..mmmmmmmddd..', '..mmmm...dd...', '...mmm..ssd...',
  '...mmm..sssd..', '...mmmm.sssd..', '...mmmmssssd..', '...mm.msssssd.', '...mm.mssssssd', '..mm..mssssssd', '..mm.sssssssdd', '..mm..mm.m..m.', '..mm..mm.m..m.', '..mm..mm.m..m.', '.mmm..mmmm.mm.',
] as const;

export const CASAS: Readonly<Record<string, House>> = {
  /** The wall in which the bells hang, with nothing behind it but sky. */
  'mi-bells': casa(72, 142, 70, [[CREAM, TEALS, BRICK]], (b, [r, t, a]) => {
    const y = b.h;
    face(b, 0, y - 78, 72, 78, r);
    // Three arches, two below and one above, each step with a rim of tiles.
    b.rect(8, y - 112, 56, 34, r[2]).vline(8, y - 112, 34, r[3]).vline(63, y - 112, 34, r[1]);
    b.rect(20, y - 126, 32, 16, r[2]).vline(20, y - 126, 16, r[3]).vline(51, y - 126, 16, r[1]);
    arch(b, 36, y - 125, 16, 13, r[2]);
    for (let x = 20; x < 52; x++) {
      const v = y - 126 - Math.round(12 * Math.sqrt(1 - ((x + 0.5 - 36) / 16.2) ** 2));
      b.rect(x, v, 1, 3, TILE[x % 4 === 3 ? 1 : 3]).px(x, v, TILE[4]);
    }
    for (const [x, w] of [[5, 15], [52, 15]] as const) rooftiles(b, x, y - 115, w, 4);
    for (const [x, w] of [[0, 9], [63, 9]] as const) rooftiles(b, x, y - 81, w, 4);
    for (const [cx, top, h] of [[22, y - 98, 17], [50, y - 98, 17], [36, y - 119, 14]] as const) {
      arch(b, cx, top, 9, 9, r[4]);
      b.rect(cx - 9, top, 18, h, r[3]);
      arch(b, cx, top, 7, 7, 0x4a2a5c);
      b.rect(cx - 7, top, 14, h, 0x4a2a5c);
      // Through the arch one sees the evening.
      for (let j = 0; j < h; j++) b.hline(cx - 7, top + j, 14, mix(0x7a3a6c, 0xf08a5c, j / h));
      bell(b, cx, top - 1, cx === 36 ? 3 : 4);
      ledge(b, cx - 10, top + h, 20, 2, r, r[1]);
    }
    b.rect(35, y - 142, 2, 5, IRON[1]).oval(36, y - 140, 2.4, 2.4, GOLD[2]);
    ledge(b, 0, y - 77, 72, 3, r, r[1]);
    // A blue door in a deep arch, tiles around it.
    arch(b, 36, y - 34, 17, 17, r[4]);
    tiles(b, 19, y - 34, 34, 34, 0x2a62c8, 0xffd23e);
    for (let j = 0; j < 17; j++) for (let i = -17; i < 17; i++) if (Math.hypot(i + 0.5, j) < 17 && Math.hypot(i + 0.5, j) > 12) b.px(36 + i, y - 35 - j, (i + j) % 5 === 0 ? 0xffd23e : (i + j) % 5 === 1 ? mix(0x2a62c8, C.paper, 0.3) : 0x2a62c8);
    arch(b, 36, y - 34, 12, 12, 0xffd98e, MAT.glow);
    for (const x of [30, 36, 42]) b.vline(x, y - 45, 11, t[0]);
    b.rect(24, y - 34, 24, 34, t[0]);
    frontDoor(b, 25, y - 3, t, 5, 'double', 22, 31);
    b.rect(21, y - 3, 30, 3, STONE[3]).hline(21, y - 3, 30, STONE[4]);
    for (const x of [8, 60]) {
      arched(b, x - 2, y - 58, 9, 20, r, FRAME, x);
      home(b, x - 2, y - 58, 9, 20);
      lantern(b, x, y - 28);
    }
    b.oval(36, y - 64, 6, 6, r[4]).oval(36, y - 64, 4.6, 4.6, a[2]);
    for (let k = 0; k < 8; k++) b.oval(36 + Math.cos((k / 8) * 6.283) * 3, y - 64 + Math.sin((k / 8) * 6.283) * 3, 1.2, 1.2, GOLD[2]);
    bush(b, 9, y, 14, 15, LEAVES);
    bush(b, 63, y, 15, 12, LEAVES);
    blooms(b, 2, y, 15, [0xff9a2a, 0xffc83c]);
    blooms(b, 55, y, 15, [0xf0407c, 0xffb0c8]);
    vine(b, 48, y - 80, 26, 24);
  }),

  /** Bicycles hang from the ceiling and stand on the pavement. The roof has teeth to let the light in. */
  'mi-bicis': casa(104, 94, 50, [[TURQUOISE, CREAM, BRICK]], (b, [r, t, a]) => {
    const y = b.h;
    face(b, 0, y - 62, 104, 62, r);
    for (let k = 0; k < 4; k++) {
      const x = k * 26;
      for (let j = 0; j < 22; j++) {
        const w = Math.round(((j + 1) / 22) * 25);
        b.rect(x, y - 84 + j, w, 1, j < 3 ? t[3] : r[1]).rect(x + w - 1, y - 84 + j, 2, 1, t[1]);
      }
      // The glass looks north; the evening lies in it all the same.
      for (let j = 5; j < 20; j++) {
        const w = Math.round(((j + 1) / 22) * 25) - 5;
        for (let i = 3; i < w; i++) b.px(x + i, y - 84 + j, i % 6 === 2 || j === 12 ? t[1] : PANE[(i + j) % 11 < 3 ? 3 : j < 10 ? 2 : 1], i % 6 === 2 || j === 12 ? MAT.solid : MAT.window + 20 + k);
      }
      b.rect(x, y - 86, 3, 25, t[2]).vline(x, y - 86, 25, t[4]);
    }
    ledge(b, 0, y - 63, 104, 4, t, r[1]);
    // A wide door that is rolled up, and the whole workshop behind it.
    show(b, 7, y - 38, 58, 38, 0xffdc92, 0xc87a4c);
    b.rect(5, y - 42, 62, 5, IRON[3]).hline(5, y - 42, 62, IRON[4]).hline(5, y - 40, 62, IRON[1]).hline(5, y - 38, 62, IRON[1]);
    bicycle(b, 8, y - 21, 0xe23c48);
    for (const x of [13, 26]) b.vline(x, y - 38, 5, 0x5a3a44);
    for (const [k, x] of [38, 48, 58].entries()) b.ring(x, y - 30, 4.4, 1.4, 0x2a1c48).rect(x, y - 37, 1, 3, 0x5a3a44).px(x, y - 30, [0xffd23e, 0xe23c48, 0x1fb8ae][k]!);
    b.rect(36, y - 13, 28, 3, R.wood[2]).hline(36, y - 13, 28, R.wood[4]).rect(38, y - 10, 2, 10, R.wood[1]).rect(60, y - 10, 2, 10, R.wood[1]);
    bust(b, 51, y - 13, 15, { shirt: 0x3264d2, hair: 0x3a2433, style: 'bun', apron: 0xffc42e, skin: [0xc98a5c, 0x9f6547, 0xc56c52] });
    for (const [x, c] of [[37, 0xe23c48], [42, 0x7ac043], [59, 0xffd23e]] as const) b.rect(x, y - 17, 3, 4, c).hline(x, y - 18, 3, C.paper);
    b.rect(7, y - 2, 58, 2, STONE[1]);
    bicycle(b, 10, y - 1, 0xffc42e);
    // Side: door, and a wall of old wheels painted all colours.
    frontDoor(b, 74, y, a, 4, 'glass', 14, 29);
    b.rect(72, y - 31, 18, 2, t[3]);
    for (const [x, v, c] of [[98, 9, 0xf0407c], [97, 22, 0xffd23e], [98, 35, 0x8a4cb8]] as const) b.ring(x, y - v, 5.4, 1.8, c).ring(x, y - v, 3, 0.8, mix(c, C.paper, 0.5)).px(x, y - v, C.paper);
    lightbox(b, 6, y - 58, 92, 'BICICLETAS', 0xffcf4a, 0x8a1c4c, 0x5e2a8a);
  }, ['mi-bicis']),

  /** The school. What the fourth grade painted runs along under the roof. */
  'mi-school': casa(132, 112, 82, [[MARIGOLD, CREAM, TEALS]], (b, [r, t, a]) => {
    const y = b.h;
    face(b, 0, y - 88, 132, 88, r);
    b.rect(0, y - 8, 132, 8, t[1]).hline(0, y - 8, 132, t[4]);
    // Painted frieze: suns, waves, hills, one hand after the other.
    b.rect(0, y - 88, 132, 13, 0x2a62c8);
    for (let x = 0; x < 132; x++) {
      const h = 3 + Math.round(2 * Math.sin(x * 0.17) + 1.5 * Math.sin(x * 0.07 + 1));
      b.vline(x, y - 75 - h, h, x < 46 ? 0x3fae6a : x < 90 ? 0x1fb8ae : 0x8cc63f);
    }
    for (const [x, c] of [[12, 0xffd23e], [58, 0xff8a3c], [104, 0xffd23e]] as const) {
      b.oval(x, y - 82, 4, 4, c);
      for (let k = 0; k < 8; k++) b.px(x + Math.cos((k / 8) * 6.283) * 5.6, y - 82 + Math.sin((k / 8) * 6.283) * 5.6, c);
    }
    for (const [x, c] of [[26, 0xf0407c], [34, 0xfffff0], [76, 0xffd23e], [84, 0xf0407c], [120, 0xff8a3c], [126, 0xf0407c]] as const) b.vline(x, y - 81, 5, 0x1f6a4a).oval(x + 0.5, y - 82, 2.2, 2.2, c).px(x, y - 82, 0x8a4cb8);
    rooftiles(b, 0, y - 93, 132, 5);
    // Middle part: a gable with a bell and a clock.
    face(b, 43, y - 98, 46, 98, r);
    for (let x = 43; x < 89; x++) {
      const d = Math.abs(x + 0.5 - 66);
      const v = y - 98 - Math.round(d < 12 ? 11 * Math.sqrt(1 - (d / 12.4) ** 2) : 0);
      b.vline(x, v, y - 98 - v + 1, r[2]).rect(x, v - 1, 1, 3, TILE[x % 4 === 3 ? 1 : 3]).px(x, v - 1, TILE[4]);
    }
    arch(b, 66, y - 97, 6, 6, 0x4a2a5c);
    b.rect(60, y - 97, 12, 8, 0x4a2a5c);
    bell(b, 66, y - 101, 3);
    label(b, 43, y - 84, 46, 'ESCUELA', 0x8a1c4c, BIG);
    b.hline(43, y - 87, 46, t[3]).hline(43, y - 75, 46, t[3]).hline(43, y - 74, 46, r[1]);
    b.shade(89, y - 93, 2, 85, 0.8);
    arched(b, 53, y - 70, 26, 26, t, FRAME, 9);
    home(b, 53, y - 70, 26, 26);
    for (const [x, c] of [[56, 0xe23c48], [64, 0x3264d2], [71, 0x2f8a5e]] as const) b.rect(x, y - 52, 5, 6, c).hline(x, y - 53, 5, C.paper);
    // The door, with a tiled arch; two steps, so that nobody falls far.
    b.rect(50, y - 39, 32, 39, t[2]).vline(50, y - 39, 39, t[4]).vline(81, y - 39, 39, t[1]);
    for (let x = 51; x < 81; x += 3) b.rect(x, y - 38, 2, 2, [0x2a62c8, 0xf0407c, 0x2fae7a][x % 9 === 0 ? 0 : x % 9 === 3 ? 1 : 2]!);
    b.rect(54, y - 34, 24, 5, 0xffdc8c, MAT.glow);
    frontDoor(b, 54, y - 5, a, 11, 'double', 24, 24);
    b.rect(48, y - 5, 36, 5, STONE[2]).hline(48, y - 5, 36, STONE[4]).hline(46, y - 2, 40, STONE[3]).hline(46, y - 1, 40, STONE[1]);
    // Class rooms: three tall sashes each, paper stars on the glass.
    for (const [k, x] of [2, 92].entries()) {
      for (const [f, v] of [y - 67, y - 36].entries()) {
        b.rect(x - 1, v - 2, 40, f ? 24 : 26, t[3]).vline(x + 38, v - 2, f ? 24 : 26, t[1]);
        for (let i = 0; i < 3; i++) {
          sash(b, x + 1 + i * 13, v, 11, f ? 20 : 22, 12 + k * 6 + f * 3 + i, FRAME, 2, 3, PANE);
          if ((i + k + f) % 3 === 0) home(b, x + 1 + i * 13, v, 11, 22);
        }
        ledge(b, x - 3, v + (f ? 22 : 24), 44, 2, t, r[1]);
      }
      for (const [i, c] of [0xffd23e, 0xf0407c, 0x7ac043].entries()) b.oval(x + 6.5 + i * 13, y - 52, 2, 2, c, MAT.glow);
    }
    // Under the windows the class has a bed of maize.
    for (let i = 0; i < 9; i++) b.vline(6 + i * 4, y - 17 - (i % 3) * 2, 11, 0x3f8a4e).rect(5 + i * 4, y - 14 - (i % 3), 3, 1, 0x68ac52).rect(6 + i * 4, y - 13, 2, 3, 0xffd23e);
    b.rect(4, y - 7, 38, 4, R.wood[2]).hline(4, y - 7, 38, R.wood[4]);
    b.rect(90, y - 7, 38, 4, R.wood[2]).hline(90, y - 7, 38, R.wood[4]);
    blooms(b, 90, y - 7, 38, [0xff9a2a, 0xf0407c, 0xffc83c, 0x8a4cb8]);
  }, ['mi-school']),

  /** Engine house number 7: two round doors, bricks, and the hoses out to dry. */
  'mi-fire': casa(88, 146, 104, [[BRICK, CREAM, GOLD]], (b, [, t, g]) => {
    const y = b.h;
    const r: Ramp = [0x6a1f38, 0x96333c, 0xb84a42, 0xcc6450, 0xec9a78];
    courses(b, 0, y - 112, 88, 112, r, 4, 8);
    b.vline(0, y - 112, 112, r[4]).vline(87, y - 112, 112, r[0]);
    for (const [k, x] of [24, 64].entries()) {
      const c = k ? 0xc8303c : 0xd83a40;
      arch(b, x, y - 32, 18, 16, t[4]);
      b.rect(x - 18, y - 32, 36, 32, t[2]).vline(x - 18, y - 32, 32, t[4]).vline(x + 17, y - 32, 32, t[1]);
      arch(b, x, y - 32, 15, 13, PLUM);
      arch(b, x, y - 32, 14, 12, k ? 0xffd98e : PANE[1], k ? MAT.glow : MAT.window + 3);
      for (const i of [-7, 0, 7]) b.vline(x + i, y - 44, 12, PLUM);
      if (k) {
        // This one stands open: the engine looks out with both lamps.
        lit(b, x - 15, y - 32, 30, 32, 0xffce7a, 0x9a4a4c);
        b.rect(x - 12, y - 25, 24, 21, 0xe03a3c).hline(x - 12, y - 25, 24, 0xff8a6c).rect(x - 10, y - 23, 20, 8, 0x5a78a8).rect(x - 10, y - 23, 20, 3, 0x9ac0d8).vline(x, y - 23, 8, 0xa82438).rect(x - 12, y - 11, 24, 3, 0xe8e4dc).hline(x - 12, y - 9, 24, 0x8a8498).rect(x - 8, y - 14, 16, 3, 0x7a1f38);
        for (const i of [-10, 6]) b.oval(x + i + 2, y - 12, 2.2, 2.2, 0xfff3c0, MAT.glow);
        b.rect(x - 11, y - 4, 5, 4, PLUM).rect(x + 6, y - 4, 5, 4, PLUM).rect(x - 5, y - 28, 10, 3, 0xffb52e, MAT.glow);
      } else {
        b.rect(x - 15, y - 32, 30, 32, c);
        for (let i = 0; i < 4; i++) b.vline(x - 15 + i * 8, y - 32, 32, 0xff7a64).vline(x - 9 + i * 8, y - 32, 32, 0x8e2438).rect(x - 13 + i * 8, y - 28, 4, 9, PANE[1], MAT.window + 5).rect(x - 13 + i * 8, y - 28, 4, 2, PANE[3], MAT.window + 5).rect(x - 13 + i * 8, y - 14, 4, 10, 0xa82a3c);
        b.rect(x - 1, y - 32, 1, 32, 0x7a1f38);
      }
      b.rect(x - 3, y - 51, 6, 7, t[3]).vline(x + 2, y - 51, 7, t[1]);
    }
    b.oval(44, y - 40, 6, 6, g[1]).oval(44, y - 40, 5, 5, g[3]);
    label(b, 39, y - 43, 11, '7', 0x8a1c3c, BIG);
    ledge(b, 0, y - 57, 88, 4, t, r[0]);
    // Upstairs they sleep: five windows, a brass rail, one man with a cup of coffee.
    for (let k = 0; k < 5; k++) {
      arched(b, 6 + k * 16, y - 91, 11, 26, t, FRAME, 8 + k);
      if (k === 1 || k === 2) home(b, 6 + k * 16, y - 91, 11, 26);
    }
    bust(b, 27, y - 66, 11, { shirt: 0x2a4aa8, hair: 0x3a2433, skin: [0xa0674a, 0x7a493b, 0xa9574a] });
    ledge(b, 2, y - 65, 84, 3, t, r[1]);
    cornice(b, y - 112, 13, r, t);
    // A crown with a shell, and the tower at the side with the hoses hanging in it.
    b.rect(14, y - 122, 40, 11, t[2]).hline(14, y - 122, 40, t[4]).vline(53, y - 122, 11, t[1]);
    arch(b, 34, y - 121, 14, 11, t[2]);
    arch(b, 34, y - 121, 11, 8, r[2]);
    for (let k = 0; k < 7; k++) b.line(34, y - 121, 34 + Math.cos((k / 6) * Math.PI) * 10, y - 122 - Math.sin((k / 6) * Math.PI) * 7, g[2]);
    label(b, 14, y - 119, 40, 'ENGINE', 0x8a1c3c, BIG);
    b.rect(62, y - 138, 22, 27, 0x4a2a5c);
    for (const x of [62, 72, 82]) b.rect(x, y - 138, 2, 27, t[3]).vline(x + 1, y - 138, 27, t[1]);
    for (const [x, h] of [[65, 24], [68, 19], [75, 22], [78, 26]] as const) b.rect(x, y - 137, 2, h, 0xe0b880).vline(x + 1, y - 137, h, 0xa87850);
    slope(b, 59, y - 146, 28, 8, 9);
  }, ['mi-fire']),

  /** Terraces of clay, one on top of the other, with beams that stick out and ladders between them. */
  'mi-pueblo': casa(100, 126, 72, [[CLAY, TEALS, BRICK]], (b, [r, t]) => {
    const y = b.h;
    const cube = (x: number, top: number, w: number, h: number): void => {
      face(b, x, top, w, h, r);
      b.rect(x + 1, top - 1, w - 2, 1, r[3]).hline(x + 1, top, w - 2, r[4]).rect(x, top, 1, 1, 0, 0).rect(x + w - 1, top, 1, 1, 0, 0);
      for (let i = 6; i < w - 5; i += 10) b.oval(x + i + 1.5, top + 8.5, 1.8, 1.8, 0x7a4038).rect(x + i + 1, top + 8, 1, 1, 0xc88a5c).rect(x + i + 1, top + 11, 2, 4, r[1]);
    };
    cube(34, y - 122, 40, 60);
    cube(8, y - 92, 48, 60);
    cube(0, y - 54, 100, 54);
    cube(62, y - 78, 38, 26);
    const hole = (x: number, v: number, w: number, h: number, warm: boolean): void => {
      b.rect(x - 2, v - 2, w + 4, h + 3, t[2]).hline(x - 2, v - 2, w + 4, t[3]).vline(x + w + 1, v - 1, h + 2, t[1]);
      sash(b, x, v, w, h, x + v, t[0], 2, 2, PANE);
      if (warm) home(b, x, v, w, h);
      b.rect(x - 3, v + h + 1, w + 6, 2, r[4]).hline(x - 3, v + h + 2, w + 6, r[1]);
    };
    hole(42, y - 104, 10, 13, true);
    hole(59, y - 104, 9, 13, false);
    hole(15, y - 76, 11, 14, false);
    hole(34, y - 76, 11, 14, true);
    hole(72, y - 63, 9, 9, false);
    hole(86, y - 63, 9, 9, true);
    // Ground floor: a door in the thick of the wall, a bench, chillies on a string.
    hole(8, y - 36, 14, 17, true);
    b.rect(30, y - 38, 22, 38, r[3]).vline(51, y - 38, 38, r[1]);
    frontDoor(b, 33, y, t, 12, 'panel', 16, 34);
    b.rect(28, y - 40, 26, 3, 0x8a5040).hline(28, y - 40, 26, 0xc88a5c);
    lantern(b, 57, y - 34);
    for (const x of [24, 66]) for (let j = 0; j < 12; j++) b.hline(x - 1 + (j % 2), y - 36 + j, 3, j % 2 ? 0xe02a3c : 0xa81c34);
    hole(74, y - 36, 16, 17, false);
    b.rect(60, y - 7, 34, 2, R.wood[3]).hline(60, y - 7, 34, R.wood[4]).rect(63, y - 5, 2, 5, R.wood[1]).rect(89, y - 5, 2, 5, R.wood[1]);
    b.rect(64, y - 11, 9, 4, 0xf0407c).rect(74, y - 11, 9, 4, 0xffc42e).hline(64, y - 11, 9, 0xff9ac0).hline(74, y - 11, 9, 0xffe08a);
    for (const [x, v, h] of [[58, y - 78, 26], [26, y - 118, 28]] as const) {
      for (let j = 0; j < h; j++) b.rect(x + Math.round(j * -0.2), v + j, 1, 1, R.wood[3]).rect(x + 6 + Math.round(j * -0.2), v + j, 1, 1, R.wood[2]);
      for (let j = 3; j < h; j += 4) b.hline(x + Math.round(j * -0.2), v + j, 7, R.wood[4]);
    }
    pot(b, 88, y - 78, 13, 0x3264d2);
    pot(b, 10, y - 92, 9);
    pot(b, 17, y - 92, 6, 0xffc42e);
    // Cactus with fruit on its ears.
    for (const [x, v, rx, ry] of [[6, 8, 4, 8], [11, 17, 4, 6], [2, 19, 3, 5]] as const) b.oval(x + 1, y - v, rx, ry, LEAVES[1]).oval(x, y - v - 1, rx - 1, ry - 1.4, LEAVES[2]).rect(x, y - v - ry, 1, 1, 0xf0407c).px(x + 2, y - v - ry + 1, 0xf0407c);
    cat(b, 80, y - 78, 0x5a3a5c, 0xf0d8c8);
  }),

  /** Flats round the back stairs, which here are at the front: everybody meets everybody. */
  'mi-stairs': casa(68, 168, 136, [[SKY, CREAM, BRICK], [CORAL, CREAM, TEALS]], (b, [r, t, a], v) => {
    const y = b.h;
    siding(b, 0, y - 156, 68, 156, r);
    cornice(b, y - 166, 12, r, t);
    for (let f = 0; f < 4; f++) {
      const g = y - f * 38;
      const open = g - 4;
      // On the right the stair well, half in the shade; on the left a window with its flowers.
      b.rect(30, g - 36, 35, 36, mix(r[1], r[0], 0.35));
      if (f) {
        casement(b, 7, g - 29, 15, 20, r, t, FRAME, 5 + f);
        if ((f + v) % 3 === 1) home(b, 7, g - 29, 15, 20);
      }
      frontDoor(b, f % 2 ? 49 : 33, open, [a, MARIGOLD, VIOLET, JADE][(f + v) % 4]!, 12 + f, 'glass', 12, 26);
      b.rect(f % 2 ? 33 : 50, g - 24, 9, 12, 0xffdc8c, MAT.glow).frame(f % 2 ? 32 : 49, g - 25, 11, 14, t[2]).vline(f % 2 ? 37 : 54, g - 24, 12, t[1]);
      for (const x of [28, 64]) b.rect(x, g - 38, 3, 38, t[2]).vline(x, g - 38, 38, t[4]).vline(x + 2, g - 38, 38, t[1]);
      if (f < 3) {
        // The flight up to the next landing, in front of it all.
        for (let k = 0; k < 17; k++) {
          const at = f % 2 ? 61 - k * 2 : 31 + k * 2;
          b.rect(at, open - 2 - k * 2, 3, 2, t[4]).rect(at, open - k * 2, 3, 2, t[1]);
          if (k % 2) b.vline(at + 1, open - 11 - k * 2, 9, t[3]);
          b.rect(at, open - 12 - k * 2, 3, 1, t[4]).rect(at, open - 11 - k * 2, 3, 1, t[1]);
        }
      } else balusters(b, 30, open, 35, 9, t);
      b.rect(28, open, 40, 4, t[2]).hline(28, open, 40, t[4]).hline(28, open + 3, 40, t[1]);
    }
    // Pots on every landing, and the washing of the top floor.
    pot(b, 58, y - 42, 9);
    pot(b, 32, y - 80, 8, 0x3264d2);
    pot(b, 58, y - 118, 12, 0xffc42e);
    // Garage below the windows.
    b.rect(3, y - 26, 23, 26, t[2]).vline(3, y - 26, 26, t[4]).vline(25, y - 26, 26, t[1]).rect(5, y - 23, 19, 23, a[1]);
    for (let k = 0; k < 4; k++) b.rect(5, y - 23 + k * 6, 19, 5, a[2]).hline(5, y - 23 + k * 6, 19, a[3]);
    for (const x of [7, 13, 19]) b.rect(x, y - 21, 4, 3, PANE[2], MAT.window + 20);
    b.rect(3, y - 36, 23, 2, t[3]).hline(3, y - 34, 23, r[1]);
    if (v) cat(b, 14, y - 47, 0xf0c078, 0xfff0d8);
  }),

  /** Three little houses that were one family once: same bay, same steps, three opinions about colour. */
  'mi-sisters': casa(126, 116, 98, [[PINK, CREAM, TEALS], [TURQUOISE, CREAM, BRICK]], (b, _, v) => {
    const y = b.h;
    const hues = v ? [VIOLET, MANGO, JADE] : [MARIGOLD, CORAL, SKY];
    for (const [k, r] of hues.entries()) {
      const x = k * 42;
      const up = [0, 6, 2][k]!;
      siding(b, x, y - 100 - up, 42, 100 + up, r);
      onto(b, x, y - 110 - up, 42, 12, (q) => cornice(q, 0, 12, r, CREAM));
      // Each crown is another one: a fan, a stepped gable, a half moon.
      if (k === 1) b.poly([[x + 9, y - 110 - up], [x + 21, y - 116 - up + 2], [x + 33, y - 110 - up]], CREAM[3]);
      else arch(b, x + 21, y - 110 - up, 9, 5, CREAM[3]);
      bay(b, x + 3, y - 96 - up, 26, 33, r, CREAM, FRAME, 3 + k * 4, k === 1 ? CREAM[3] : -1);
      bay(b, x + 3, y - 62 - up, 26, 33 + up, r, CREAM, FRAME, 4 + k * 4, k === 2 ? CREAM[3] : -1);
      if (k !== 1) home(b, x + 9, y - (k ? 96 : 62) - up, 14, 28);
      corbel(b, x + 3, y - 29, 26, CREAM, r);
      casement(b, x + 32, y - 90 - up, 7, 17, r, CREAM, FRAME, 16 + k);
      b.rect(x + 30, y - 52, 11, 34, CREAM[2]).vline(x + 40, y - 52, 34, CREAM[1]);
      frontDoor(b, x + 30, y - 18, [DOOR.wine, DOOR.blue, DOOR.mustard][k]!, 20 + k, 'panel', 11, 28);
      b.rect(x + 31, y - 50, 9, 3, 0xffdc8c, MAT.glow);
      stoop(b, x + 29, y - 18, y, 12, CREAM);
      // Behind the pickets: roses, an agave, a scooter that nobody has moved since spring.
      b.rect(x + 1, y - 24, 27, 24, r[1]);
      if (k === 0) {
        bush(b, x + 9, y, 14, 21, LEAVES);
        for (let i = 0; i < 6; i++) b.rect(x + 4 + ((i * 5) % 11), y - 18 + ((i * 7) % 12), 3, 2, 0xf0407c);
      } else if (k === 1) for (let i = -4; i <= 4; i++) b.line(x + 14, y - 2, x + 14 + i * 3, y - 20 + Math.abs(i) * 3, i % 2 ? LEAVES[2] : LEAVES[3]);
      else blooms(b, x + 2, y - 8, 25, [0xff9a2a, 0xffe08a, 0xf0407c]);
      pickets(b, x + 1, y, 27, 12, CREAM);
    }
  }),

  /** A water tank on long legs, from the days when this was a dye works. Now somebody lives in it. */
  'mi-tank': casa(76, 184, 112, [[BRICK, TEALS, MARIGOLD]], (b, [, t, a]) => {
    const y = b.h;
    const r: Ramp = [0x63263c, 0x8c3f40, 0xb0584a, 0xc87258, 0xe8a27c];
    courses(b, 0, y - 122, 76, 122, r, 4, 8);
    b.vline(0, y - 122, 122, r[4]).vline(75, y - 122, 122, r[0]);
    ledge(b, 0, y - 125, 76, 5, r, r[0]);
    // Factory windows, the evening in some of the panes.
    for (const [f, v] of [y - 113, y - 78].entries()) for (const [k, x] of [6, 41].entries()) {
      b.rect(x - 2, v - 4, 33, 4, r[4]).hline(x - 2, v - 1, 33, r[1]);
      sash(b, x, v, 29, 25, 4 + f * 2 + k, t[1], 5, 4, PANE);
      if ((f + k) % 2) home(b, x, v, 29, 25);
      ledge(b, x - 2, v + 25, 33, 2, r, r[1]);
    }
    pot(b, 45, y - 53, 9);
    pot(b, 57, y - 53, 6, 0x3264d2);
    // The gate, in yellow, with a small door inside it.
    b.rect(6, y - 42, 38, 42, r[4]).rect(8, y - 40, 34, 40, a[1]);
    for (let i = 0; i < 34; i += 6) b.rect(8 + i, y - 40, 5, 40, a[2]).vline(8 + i, y - 40, 40, a[3]);
    for (let i = 0; i < 4; i++) b.rect(11 + i * 8, y - 37, 5, 8, 0xffdc8c, MAT.glow).frame(10 + i * 8, y - 38, 7, 10, a[0]);
    frontDoor(b, 27, y, t, 12, 'panel', 12, 26);
    b.rect(50, y - 36, 20, 36, r[1]);
    frontDoor(b, 53, y - 3, t, 13, 'glass', 14, 29);
    b.rect(50, y - 3, 20, 3, STONE[3]).hline(50, y - 3, 20, STONE[4]);
    b.line(48, y - 34, 72, y - 34, IRON[1]).rect(47, y - 38, 26, 3, t[2]).hline(47, y - 38, 26, t[4]);
    lantern(b, 45, y - 32);
    // Legs, tank, hoops, a pointed hat; a window with light in it and a ladder up to the door.
    for (const [x0, x1] of [[18, 14], [32, 32], [46, 50]] as const) b.line(x0, y - 150, x1, y - 125, IRON[1]).line(x0 + 1, y - 150, x1 + 1, y - 125, IRON[2]);
    b.line(17, y - 142, 48, y - 128, IRON[1]).line(47, y - 142, 16, y - 128, IRON[1]).hline(14, y - 138, 37, IRON[2]);
    const wood: Ramp = [0x5c3444, 0x8a5048, 0xb8765a, 0xd89a6c, 0xf4c890];
    for (let i = 0; i < 36; i++) b.vline(14 + i, y - 172, 24, i % 4 === 3 ? wood[i > 26 ? 0 : 1] : i < 5 ? wood[3] : i < 12 ? wood[4] : i < 22 ? wood[3] : i < 29 ? wood[2] : wood[1]);
    for (const j of [168, 160, 152]) b.hline(14, y - j, 36, IRON[2]);
    b.rect(12, y - 149, 40, 3, IRON[2]).hline(12, y - 149, 40, IRON[4]);
    for (let j = 0; j < 12; j++) b.rect(32 - Math.round((j + 1) * 1.8), y - 184 + j, Math.round((j + 1) * 3.6), 1, j % 3 === 2 ? t[1] : t[2]).rect(32 - Math.round((j + 1) * 1.8), y - 184 + j, Math.round((j + 1) * 1.1), 1, t[3]);
    b.rect(26, y - 166, 11, 11, t[3]).rect(27, y - 165, 9, 9, 0xffd98e, MAT.glow).vline(31, y - 165, 9, t[1]).hline(27, y - 161, 9, t[1]);
    ladder(b, 54, y - 148, 58, y - 124);
    fairy(b, 52, y - 146, 22, 4);
    b.vline(74, y - 146, 21, IRON[1]);
  }),

  /** Juice below, and above it the best table in the neighbourhood. */
  'mi-jugos': casa(64, 108, 42, [[MANGO, CREAM, PINK], [TURQUOISE, CREAM, MANGO]], (b, [r, t, a], v) => {
    const y = b.h;
    face(b, 0, y - 62, 64, 62, r);
    show(b, 4, y - 30, 38, 21, 0xffe6a8, 0xf0a060);
    bust(b, 15, y - 10, 15, { shirt: 0x2fa89c, hair: 0x3a2433, style: 'long', apron: 0xfff3d9, skin: [0xe3a877, 0xb97c57, 0xdf8566] });
    // Glass jars, each with a tap and a colour.
    for (const [i, c] of [0xf0407c, 0xffb52e, 0x8cc63f].entries()) b.rect(24 + i * 6, y - 22, 5, 9, mix(c, C.paper, 0.15)).vline(24 + i * 6, y - 22, 9, mix(c, C.paper, 0.6)).hline(24 + i * 6, y - 23, 5, 0xe8e4dc).rect(26 + i * 6, y - 13, 1, 2, PLUM);
    for (const [i, c] of [0xff8a2a, 0xffd23e, 0xe02a4c, 0x7ac043, 0xff8a2a, 0xffd23e].entries()) b.oval(7 + i * 6.4, y - 27, 2.2, 2.2, c).px(6 + i * 6.4, y - 28, C.paper);
    b.rect(4, y - 11, 38, 3, R.wood[3]).hline(4, y - 11, 38, R.wood[4]);
    tiles(b, 1, y - 7, 62, 7, 0xe23c48, 0xffe08a);
    frontDoor(b, 47, y, DOOR.green, 1, 'glass', 14, 29);
    for (let i = 0; i < 44; i++) b.rect(1 + i, y - 36, 1, 6, i % 8 < 4 ? a[2] : t[3]).rect(1 + i, y - 36, 1, 1, i % 8 < 4 ? a[4] : t[4]).px(1 + i, y - 30, i % 8 < 4 && i % 4 !== 0 ? a[1] : i % 4 ? t[1] : -1, i % 4 ? MAT.solid : 0);
    lightbox(b, 2, y - 52, 60, v ? 'BATIDOS' : 'JUGOS', 0xff9ab0, 0x9a1c5c, 0xd83a78);
    ledge(b, 0, y - 62, 64, 4, t, r[1]);
    // The roof: a parasol, two chairs, lemon trees, lamps from corner to corner.
    b.rect(30, y - 92, 2, 30, R.wood[2]);
    for (let j = 0; j < 9; j++) {
      const half = Math.round(17 * Math.sqrt((j + 1) / 9));
      for (let i = -half; i < half; i++) b.px(31 + i, y - 101 + j, Math.floor(((i + half) / (half * 2)) * 6) % 2 ? t[i < 4 ? 4 : 2] : a[i < -4 ? 3 : i < 6 ? 2 : 1]);
    }
    for (let i = -16; i < 16; i += 5) b.rect(31 + i, y - 92, 4, 2, a[1]);
    b.rect(30, y - 103, 2, 2, GOLD[2]).rect(22, y - 74, 18, 2, TEALS[3]).rect(30, y - 72, 2, 7, TEALS[1]).rect(25, y - 78, 3, 4, 0xf0407c).rect(34, y - 78, 3, 4, 0xffb52e);
    for (const [x, s] of [[13, 1], [47, -1]] as const) b.rect(x, y - 71, 6, 2, TEALS[2]).rect(s > 0 ? x : x + 5, y - 79, 1, 14, TEALS[3]).rect(s > 0 ? x + 5 : x, y - 71, 1, 7, TEALS[1]);
    for (let x = 2; x < 63; x += 4) b.vline(x, y - 71, 9, IRON[1]);
    b.hline(0, y - 72, 64, IRON[3]).hline(0, y - 67, 64, IRON[1]);
    pot(b, 1, y - 62, 20, 0x3264d2);
    pot(b, 57, y - 62, 16, 0x3264d2);
    for (const [x, v] of [[2, 74], [5, 79], [59, 72], [57, 77]] as const) b.rect(x, y - v, 2, 2, 0xffd23e);
    for (const x of [0, 62]) b.rect(x, y - 98, 2, 36, IRON[2]);
    fairy(b, 1, y - 97, 30, 5);
    fairy(b, 32, y - 97, 30, 5);
  }, ['mi-jugos', 'mi-batidos']),

  /** Books under a tower: the reading corner is round. */
  'mi-libros': casa(88, 172, 104, [[VIOLET, CREAM, MARIGOLD], [LIME, CREAM, COBALT]], (b, [r, t, a], v) => {
    const y = b.h;
    face(b, 0, y - 112, 88, 112, r);
    slope(b, -2, y - 122, 60, 12, 6);
    for (const [f, q] of [y - 102, y - 76].entries()) for (const [k, x] of [6, 24, 41].entries()) {
      if (f) arched(b, x, q, 10, 20, t, FRAME, 4 + k);
      else b.rect(x, q, 10, 13, t[3]).rect(x + 1, q + 1, 8, 11, PANE[1], MAT.window + 7 + k).rect(x + 1, q + 1, 4, 4, PANE[2], MAT.window + 7 + k).vline(x + 5, q + 1, 11, FRAME).hline(x + 1, q + 6, 8, FRAME);
      if ((f + k + v) % 3 === 0) home(b, x, q, 10, 20);
    }
    // The tower on its corner, tiles on the hat.
    const x0 = 54;
    for (let i = 0; i < 34; i++) b.vline(x0 + i, y - 142, 142, i < 2 ? r[2] : i < 7 ? r[3] : i < 13 ? mix(r[3], r[4], 0.5) : i < 20 ? r[3] : i < 27 ? r[2] : r[1]);
    b.shade(x0 - 3, y - 122, 3, 122, 0.8);
    for (let j = 0; j < 26; j++) {
      const half = Math.round(1 + ((j + 1) / 26) * 19);
      for (let i = -half; i < half; i++) b.px(71 + i, y - 168 + j, j % 4 === 3 ? TILE[i > half * 0.3 ? 0 : 1]! : TILE[i > half * 0.5 ? 1 : i > 0 ? 2 : i > -half * 0.7 ? (i + 40) % 4 ? 3 : 4 : 2]!);
    }
    b.rect(70, y - 172, 2, 5, IRON[1]).oval(71, y - 170, 2, 2, GOLD[2]);
    ledge(b, x0 - 1, y - 143, 36, 4, t, r[1]);
    for (const [k, x] of [57, 67, 79].entries()) {
      arched(b, x, y - 134, k === 1 ? 8 : 6, 19, t, FRAME, 14 + k);
      home(b, x, y - 134, 8, 19);
      arched(b, x, y - 94, k === 1 ? 8 : 6, 26, t, FRAME, 18 + k);
    }
    ledge(b, x0 - 1, y - 109, 36, 3, t, r[1]);
    for (let i = 1; i < 34; i += 3) b.rect(x0 + i, y - 104, 2, 5, i % 2 ? 0x2a62c8 : 0xffd23e).rect(x0 + i, y - 103, 2, 2, C.paper);
    ledge(b, 0, y - 50, 88, 4, t, r[1]);
    // The shop.
    show(b, 5, y - 30, 48, 22, 0xffe2a0, 0xc88050);
    for (const [k, q] of [y - 24, y - 16].entries()) {
      spines(b, 6, q - 6, 18, 6, 5 + k + v);
      b.hline(5, q, 20, R.wood[1]);
      spines(b, 41, q - 6, 11, 6, 9 + k + v);
      b.hline(40, q, 13, R.wood[1]);
    }
    bust(b, 32, y - 9, 17, { shirt: 0x1fb8ae, hair: 0x4a3040, style: 'bun', glasses: true, skin: [0xa0674a, 0x7a493b, 0xa9574a], left: true });
    b.rect(5, y - 11, 48, 3, R.wood[2]).hline(5, y - 11, 48, R.wood[4]);
    tiles(b, 1, y - 7, 86, 7, 0x2a62c8, 0xfff0d8);
    lightbox(b, 3, y - 46, 50, v ? 'CUENTOS' : 'LIBROS', 0x86dcc8, 0x2a2a7a, a[1]);
    b.rect(61, y - 38, 20, 38, t[2]).vline(61, y - 38, 38, t[4]).rect(63, y - 36, 16, 5, 0xffdc8c, MAT.glow);
    frontDoor(b, 64, y, a, 1, 'glass', 14, 30);
    // A box on the pavement that says nothing and is always being looked through.
    b.rect(8, y - 8, 24, 5, R.wood[2]).hline(8, y - 8, 24, R.wood[4]).rect(10, y - 3, 2, 3, R.wood[1]).rect(28, y - 3, 2, 3, R.wood[1]);
    spines(b, 9, y - 13, 22, 5, 17 + v);
  }, ['mi-libros', 'mi-cuentos']),

  /** Two steep gables with a balcony between them. Downstairs the steam never stops. */
  'mi-gables': casa(100, 156, 110, [[JADE, CREAM, BRICK], [VIOLET, CREAM, JADE]], (b, [r, t, a], v) => {
    const y = b.h;
    siding(b, 0, y - 112, 100, 112, r);
    for (const [k, cx] of [24, 76].entries()) {
      peak(b, cx, y - 150, y - 108, 23, r, t);
      b.rect(cx - 1, y - 156, 2, 7, t[4]).rect(cx - 2, y - 153, 4, 2, GOLD[2]);
      // Every gable with its own fretwork: a sun and a moon.
      b.oval(cx, y - 134, 5, 5, t[3]).oval(cx, y - 134, 3.8, 3.8, k ? 0x2a3a8a : 0xf0705a);
      if (k) b.oval(cx, y - 134, 2.8, 2.8, 0xfff0b8).oval(cx + 1.4, y - 134.6, 2.2, 2.2, 0x2a3a8a);
      else b.oval(cx, y - 134, 2, 2, 0xffd23e);
      casement(b, cx - 6, y - 124, 12, 12, r, t, FRAME, 3 + k);
      ledge(b, cx - 24, y - 108, 48, 3, t, r[1]);
      bay(b, cx - 15, y - 103, 30, 46, r, t, FRAME, 5 + k, k ? t[3] : -1);
      corbel(b, cx - 15, y - 58, 30, t, r);
      if (!k) home(b, cx - 9, y - 103, 18, 46);
    }
    b.rect(43, y - 100, 14, 44, r[1]);
    frontDoor(b, 44, y - 60, a, 9, 'glass', 12, 30);
    b.rect(43, y - 94, 14, 3, t[3]);
    balusters(b, 40, y - 58, 20, 10, t);
    b.rect(39, y - 58, 22, 3, t[2]).hline(39, y - 58, 22, t[4]);
    pot(b, 45, y - 60, 8);
    ledge(b, 0, y - 50, 100, 4, t, r[1]);
    // The shop: a pot as big as the cook, and corn leaves in stacks.
    show(b, 23, y - 30, 48, 22, 0xffdf98, 0xd07a48);
    b.rect(27, y - 21, 16, 12, R.steel[2]).vline(27, y - 21, 12, 0xf0f0ec).vline(28, y - 21, 12, R.steel[3]).vline(42, y - 21, 12, R.steel[1]).hline(25, y - 21, 20, 0xf0f0ec).hline(25, y - 18, 2, R.steel[1]).hline(43, y - 18, 2, R.steel[1]);
    for (const [x, v] of [[30, 25], [35, 27], [39, 24]] as const) b.oval(x, y - v, 2.6, 2, 0xfff3dc, MAT.glow);
    bust(b, 53, y - 9, 16, { shirt: 0xf0407c, hair: 0x9a8a94, style: 'bun', apron: 0xfff3d9, skin: [0xc98a5c, 0x9f6547, 0xc56c52], left: true });
    for (let k = 0; k < 6; k++) b.poly([[62 + (k % 3) * 3, y - 10 - (k > 2 ? 4 : 0)], [65 + (k % 3) * 3, y - 14 - (k > 2 ? 4 : 0)], [66 + (k % 3) * 3, y - 10 - (k > 2 ? 4 : 0)]], k % 2 ? 0xe8d890 : 0xcfc06a);
    b.rect(23, y - 10, 48, 2, R.wood[4]).hline(23, y - 9, 48, R.wood[2]);
    tiles(b, 20, y - 6, 54, 6, 0xffc42e, 0xe23c48);
    lightbox(b, 20, y - 46, 54, v ? 'TOSTADAS' : 'TAMALES', 0xffb452, 0x8a1c2c, a[1]);
    frontDoor(b, 3, y, a, 1, 'panel', 14, 30);
    b.rect(2, y - 38, 16, 5, 0xffdc8c, MAT.glow).frame(1, y - 39, 18, 7, t[3]);
    frontDoor(b, 78, y, DOOR.mustard, 2, 'glass', 14, 30);
    b.rect(77, y - 38, 16, 5, 0xffdc8c, MAT.glow).frame(76, y - 39, 18, 7, t[3]);
  }, ['mi-gables', 'mi-tostadas']),

  /** The market hall: one roof, bent like a barrel, and under it everything that grows. */
  'mi-mercado': casa(128, 110, 60, [[COBALT, CREAM, MANGO]], (b, [r, t, a]) => {
    const y = b.h;
    face(b, 0, y - 62, 128, 62, r);
    arch(b, 64, y - 60, 62, 46, t[2]);
    arch(b, 64, y - 60, 60, 44, r[1]);
    arch(b, 64, y - 60, 56, 40, t[1]);
    // The fan of glass under it, warm from the lamps inside.
    for (let j = 0; j < 38; j++) for (let i = -54; i < 54; i++) {
      const d = (i / 54) ** 2 + (j / 38) ** 2;
      if (d > 1) continue;
      const k = (Math.atan2(j + 0.5, i + 0.5) / Math.PI) * 14;
      if (Math.abs(k - Math.round(k)) < 0.07 + 0.02 / (0.1 + d) || Math.abs(d - 0.36) < 0.03) continue;
      b.px(64 + i, y - 61 - j, d < 0.36 ? 0xffe4a0 : mix(0xffc870, 0xe8785a, d), MAT.glow);
    }
    for (let i = -61; i < 61; i += 4) {
      const v = Math.round(46 * Math.sqrt(1 - ((i + 2) / 62.5) ** 2));
      b.rect(64 + i, y - 60 - v, 3, 3, t[4]);
    }
    b.rect(55, y - 110, 18, 6, t[2]).hline(55, y - 110, 18, t[4]).rect(62, y - 110, 4, 1, GOLD[2]);
    ledge(b, 0, y - 64, 128, 5, t, r[0]);
    b.rect(22, y - 72, 84, 17, a[1]).hline(22, y - 72, 84, a[4]).rect(24, y - 70, 80, 13, 0x7a1c4c);
    label(b, 24, y - 67, 80, 'MERCADO', 0xffd45a, BIG, MAT.glow);
    for (const x of [29, 97]) b.oval(x, y - 63.5, 2.4, 2.4, x < 40 ? 0xff7a3a : 0x8cc63f, MAT.glow);
    // Three stalls between iron columns; behind them the hall goes on.
    lit(b, 4, y - 50, 120, 50, 0xffd68a, 0xb8604c);
    for (const x of [22, 62, 102]) {
      pendant(b, x, y - 50, y - 40);
      b.oval(x, y - 38, 3, 2, 0xfff3c0, MAT.glow);
    }
    for (let k = 0; k < 7; k++) b.rect(8 + k * 17, y - 34, 11, 8, [0xc8604c, 0xa84c5c, 0xd8804c][k % 3]!).hline(8 + k * 17, y - 34, 11, 0xf0a870);
    bust(b, 21, y - 14, 16, { shirt: 0xe23c48, hair: 0x3a2433, style: 'cap', hat: 0xffd23e, apron: 0xfff3d9, skin: [0xa0674a, 0x7a493b, 0xa9574a] });
    bust(b, 66, y - 14, 16, { shirt: 0x1fb8ae, hair: 0x4a3040, style: 'long', apron: 0xffc42e, skin: [0xe3a877, 0xb97c57, 0xdf8566], left: true });
    bust(b, 108, y - 14, 16, { shirt: 0x8a4cb8, hair: 0xd8d0d4, beard: true, apron: 0xfff3d9, skin: [0xc98a5c, 0x9f6547, 0xc56c52], left: true });
    for (const [k, x] of [5, 45, 85].entries()) {
      for (let i = 0; i < 38; i++) b.rect(x + i, y - 40, 1, 6, i % 10 < 5 ? [a, PINK, LIME][k]![2] : t[3]).rect(x + i, y - 40, 1, 1, C.paper).px(x + i, y - 34, i % 5 && i % 5 < 4 ? (i % 10 < 5 ? [a, PINK, LIME][k]![1] : t[1]) : -1, i % 5 && i % 5 < 4 ? MAT.solid : MAT.glow);
      const goods = [[0xe23c48, 0xffb52e, 0x7ac043], [0x3a9a4a, 0xf0703c, 0xe8486a], [0xffd23e, 0x8a4cb8, 0xe02a4c]][k]!;
      for (let i = 0; i < 3; i++) fruit(b, x + i * 13, y - 14, 12, goods[i]!);
      fruit(b, x, y - 6, 19, goods[2]!, 2.2);
      fruit(b, x + 20, y - 6, 18, goods[1]!, 2.2);
    }
    for (const x of [1, 42, 82, 123]) pillar(b, x, y - 50, y, 4, TEALS);
  }, ['mi-mercado']),

  /** Three floors of iron balconies. The lady on the second floor waters all of them, asked or not. */
  'mi-galeria': casa(84, 150, 118, [[CORAL, CREAM, TEALS], [MARIGOLD, CREAM, COBALT]], (b, [r, t, a], v) => {
    const y = b.h;
    face(b, 0, y - 136, 84, 136, r);
    slope(b, -1, y - 146, 86, 12, 5);
    for (let x = 4; x < 80; x += 8) b.rect(x, y - 133, 4, 4, t[2]).hline(x, y - 133, 4, t[4]);
    for (let f = 0; f < 3; f++) {
      const g = y - 42 - f * 32;
      for (const [k, x] of [8, 35, 62].entries()) {
        // Tall double doors with shutters folded back.
        b.rect(x - 1, g - 25, 16, 25, t[3]);
        sash(b, x + 1, g - 23, 12, 22, 4 + f * 3 + k, FRAME, 2, 3, PANE);
        if ((f * 2 + k + v) % 4 === 1) home(b, x + 1, g - 23, 12, 22);
        for (const s of [x - 5, x + 15]) {
          b.rect(s, g - 24, 4, 24, a[2]).vline(s, g - 24, 24, a[3]);
          for (let j = 2; j < 22; j += 3) b.hline(s + 1, g - 24 + j, 2, a[1]);
        }
        b.rect(x - 3, g - 28, 20, 2, t[4]).hline(x - 3, g - 26, 20, r[1]);
      }
      if (f === 1) watering(b, v ? 40 : 14, g - 2, v ? 0x8a4cb8 : 0x3264d2, v ? 0xd8d0d4 : 0x3a2433, 0xc98a5c);
      else {
        pot(b, 12 + f * 8, g, 10 - f);
        pot(b, 66 - f * 4, g, 8, 0x3264d2);
      }
      for (let x = 2; x < 82; x += 3) b.vline(x, g - 9, 9, IRON[1]);
      b.hline(1, g - 10, 82, IRON[3]).hline(1, g - 3, 82, IRON[1]).rect(0, g, 84, 3, t[2]).hline(0, g, 84, t[4]).hline(0, g + 3, 84, r[1]);
      if (f) blooms(b, 28, g - 1, 9, [0xf0407c, 0xffc83c]);
      for (const x of [4, 28, 54, 78]) b.rect(x, g + 3, 2, 3, IRON[1]);
    }
    vine(b, 54, y - 74, 32, 36, v ? 0xe03a8c : 0xffb52e);
    // Three arches on the pavement, a gate in the middle one.
    for (const [k, x] of [15, 42, 69].entries()) {
      arch(b, x, y - 22, 12, 11, t[4]);
      b.rect(x - 12, y - 22, 24, 22, t[2]).vline(x + 11, y - 22, 22, t[1]);
      arch(b, x, y - 22, 10, 9, 0xffd98e, MAT.glow);
      if (k === 1) {
        lit(b, x - 10, y - 22, 20, 22, 0xf8b86a, 0x8a4a5c);
        for (let i = -9; i < 10; i += 3) b.vline(x + i, y - 29 + Math.abs(i) / 3, 29, IRON[1]);
        b.hline(x - 10, y - 12, 20, IRON[2]).hline(x - 10, y - 4, 20, IRON[2]).oval(x, y - 17, 3, 3, IRON[1]).oval(x, y - 17, 1.8, 1.8, GOLD[2]);
      } else {
        b.rect(x - 10, y - 22, 20, 22, a[1]);
        for (let i = 0; i < 20; i += 5) b.rect(x - 10 + i, y - 22, 4, 22, a[2]).vline(x - 10 + i, y - 22, 22, a[3]);
        b.rect(x - 10, y - 11, 20, 1, a[0]);
      }
    }
  }),

  /** The narrow one. A pole turns beside the door, and upstairs lives whoever cuts the hair. */
  'mi-barber': casa(46, 118, 66, [[TEALS, CREAM, BRICK], [PINK, CREAM, COBALT]], (b, [r, t, a], v) => {
    const y = b.h;
    face(b, 0, y - 100, 46, 100, r);
    // A stepped gable, like a stair with a ball on every step.
    for (const [x, v, w] of [[4, 106, 38], [10, 112, 26], [16, 117, 14]] as const) b.rect(x, y - v, w, 8, r[2]).vline(x, y - v, 8, r[3]).hline(x - 1, y - v, w + 2, t[4]).hline(x - 1, y - v + 1, w + 2, t[2]).vline(x + w - 1, y - v + 2, 5, r[1]);
    for (const x of [0, 42]) b.oval(x + 2, y - 102, 2, 2, GOLD[2]);
    b.hline(0, y - 100, 5, t[4]).hline(41, y - 100, 5, t[4]);
    arched(b, 9, y - 95, 28, 34, t, FRAME, 4);
    home(b, 9, y - 95, 28, 34);
    b.vline(18, y - 82, 21, FRAME).vline(28, y - 82, 21, FRAME);
    pot(b, 12, y - 61, 8);
    cat(b, 24, y - 61, 0x4a3a5c, 0xf0e0d8);
    ledge(b, 5, y - 61, 36, 3, t, r[1]);
    ledge(b, 0, y - 51, 46, 4, t, r[1]);
    show(b, 4, y - 31, 20, 23, 0xfff0c0, 0xe09a68);
    // Mirror, chair, and a customer under a sheet.
    b.rect(5, y - 29, 7, 11, 0xd8eef0).frame(4, y - 30, 9, 13, GOLD[1]);
    bust(b, 16, y - 9, 14, { shirt: 0xfff6e8, hair: 0x3a2433, beard: true, skin: [0xe3a877, 0xb97c57, 0xdf8566] });
    b.rect(8, y - 11, 16, 3, 0xe23c48).hline(8, y - 11, 16, 0xff8a7a);
    tiles(b, 1, y - 6, 27, 6, 0xfff0d8, 0xe23c48);
    frontDoor(b, 30, y, a, 1, 'glass', 14, 30);
    lightbox(b, 1, y - 47, 44, v ? 'CORTES' : 'BARBER', 0x9ad8e0, 0xa81c34, 0x2a4aa8);
    b.rect(25, y - 28, 4, 15, 0xfff6e8);
    for (let j = 0; j < 15; j++) for (let i = 0; i < 4; i++) if ((i + j) % 6 < 2) b.px(25 + i, y - 28 + j, 0xe23c48);
      else if ((i + j) % 6 === 3) b.px(25 + i, y - 28 + j, 0x3264d2);
    b.rect(24, y - 30, 6, 2, GOLD[2]).rect(24, y - 13, 6, 2, GOLD[1]);
  }, ['mi-barber', 'mi-cortes']),

  /** The guitar maker. His sign is seven feet long and has been tuned. */
  'mi-guitar': casa(70, 138, 96, [[VIOLET, MARIGOLD, TEALS]], (b, [, t, a]) => {
    const y = b.h;
    const r = paint(0x7a3f9e);
    face(b, 0, y - 122, 70, 122, r);
    // A front that waves: two shoulders and a crest between them.
    for (let x = 0; x < 70; x++) {
      const u = (x + 0.5) / 70;
      const v = y - 122 - Math.round(7 + 7 * Math.cos((u - 0.5) * Math.PI * 4) * (Math.abs(u - 0.5) < 0.26 ? 1 : 0.35));
      b.vline(x, v, y - 121 - v, r[2]).rect(x, v, 1, 3, t[2]).rect(x, v, 1, 1, t[4]).px(x, v + 3, r[1]);
    }
    for (const [k, x] of [6, 53].entries()) for (const [f, v] of [y - 109, y - 79].entries()) {
      arched(b, x, v, 11, 22, t, FRAME, 4 + k * 2 + f);
      if (k === f) home(b, x, v, 11, 22);
      ledge(b, x - 3, v + 23, 17, 2, t, r[1]);
    }
    // The guitar, head up: neck, waist, rose, bridge.
    const [cx, top] = [35, y - 126];
    b.oval(cx, y - 66, 13, 12, 0x6a2c34).oval(cx, y - 84, 10, 9.4, 0x6a2c34).rect(cx - 8, y - 80, 16, 8, 0x6a2c34);
    b.oval(cx, y - 66, 11.6, 10.6, 0xe08a3c).oval(cx, y - 84, 8.6, 8, 0xe08a3c).rect(cx - 7, y - 80, 14, 8, 0xe08a3c);
    b.oval(cx - 2, y - 68, 8.4, 7, 0xf6ac54).oval(cx - 1.4, y - 85, 6, 5.4, 0xf6ac54).oval(cx - 5, y - 71, 2.4, 3, 0xffd890);
    b.oval(cx, y - 75, 4.6, 4.6, 0xffe6a8).oval(cx, y - 75, 3.4, 3.4, 0x3a1a2c);
    b.rect(cx - 2, top + 8, 4, 42, 0x5a2c34).vline(cx - 2, top + 8, 42, 0x8a4c44);
    for (let j = 14; j < 46; j += 4) b.hline(cx - 2, top + j, 4, 0xd8c8a0);
    b.rect(cx - 4, top, 8, 10, 0x5a2c34).hline(cx - 4, top, 8, 0x9a5c4c);
    for (const j of [2, 5, 8]) b.rect(cx - 6, top + j, 2, 1, 0xffe6a8).rect(cx + 4, top + j, 2, 1, 0xffe6a8);
    b.rect(cx - 6, y - 61, 12, 2, 0x5a2c34).vline(cx - 1, top + 10, 54, 0xfff0c8).vline(cx + 1, top + 10, 54, 0xfff0c8);
    ledge(b, 0, y - 50, 70, 4, t, r[1]);
    show(b, 4, y - 30, 42, 22, 0xffdc9a, 0xc0704c);
    for (const [i, c] of [0xc8602c, 0xffc46a, 0x8a3a34].entries()) {
      const x = 9 + i * 8 + (i > 1 ? 14 : 0);
      b.oval(x, y - 14, 3.6, 3.4, c).oval(x, y - 19, 2.8, 2.6, c).rect(x - 0.5, y - 29, 1, 11, 0x4a2433).rect(x, y - 17, 1, 1, 0x2a1428).rect(x - 1, y - 30, 3, 2, 0x4a2433);
    }
    bust(b, 28, y - 9, 16, { shirt: 0x2fa89c, hair: 0xd8d0d4, beard: true, glasses: true, apron: 0x8a5038, skin: [0xc98a5c, 0x9f6547, 0xc56c52] });
    b.rect(4, y - 10, 42, 2, R.wood[4]).hline(4, y - 9, 42, R.wood[2]);
    tiles(b, 1, y - 6, 68, 6, 0x1fa8b8, 0xffd23e);
    frontDoor(b, 51, y, a, 1, 'glass', 14, 30);
    lightbox(b, 2, y - 46, 66, 'GUITARRAS', 0xffc84a, 0x7a1c4c, 0x3a1a5e);
  }, ['mi-guitar']),

  /** A roof like a hat with three windows in it: very elegant in 1880, very warm since. */
  'mi-mansard': casa(78, 146, 98, [[LIME, CREAM, VIOLET], [CREAM, TEALS, BRICK]], (b, [r, t, a], v) => {
    const y = b.h;
    siding(b, 0, y - 100, 78, 100, r);
    const slate: Ramp = v ? [0x4a2444, 0x7a3a5c, 0xa85070, 0xc87088, 0xe8a0a8] : [0x2a2a5a, 0x3f4684, 0x5a66a8, 0x7c8ac8, 0xb0bce4];
    for (let j = 0; j < 36; j++) {
      const k = Math.round(9 * (1 - (j / 36) ** 2.2));
      for (let i = k; i < 78 - k; i++) b.px(i, y - 138 + j, j % 4 === 3 ? slate[1] : (i + (Math.floor(j / 4) % 2) * 3) % 6 === 0 ? slate[1] : (i * 5 + Math.floor(j / 4) * 3) % 7 === 0 ? slate[3] : slate[2]);
      b.rect(k, y - 138 + j, 2, 1, slate[4]).rect(76 - k, y - 138 + j, 2, 1, slate[0]);
    }
    b.rect(7, y - 141, 64, 4, t[2]).hline(7, y - 141, 64, t[4]).hline(7, y - 138, 64, t[1]);
    for (let x = 9; x < 70; x += 4) b.vline(x, y - 145, 4, IRON[1]).px(x, y - 146, GOLD[2]);
    b.hline(8, y - 143, 62, IRON[2]);
    for (const [k, x] of [12, 34, 56].entries()) {
      const up = k === 1 ? 4 : 0;
      b.rect(x - 3, y - 126 - up, 16, 23 + up, t[2]).vline(x - 3, y - 126 - up, 23 + up, t[4]).vline(x + 12, y - 126 - up, 23 + up, t[1]);
      arched(b, x, y - 124 - up, 10, 19 + up, t, FRAME, 4 + k);
      if (k === 2 - v) home(b, x, y - 124 - up, 10, 19 + up);
      arch(b, x + 5, y - 125 - up, 9, 5, t[4]);
      arch(b, x + 5, y - 125 - up, 6, 3, a[2]);
    }
    cornice(b, y - 104, 12, r, t);
    for (const [f, q] of [y - 86, y - 48].entries()) {
      bay(b, 4, q - 2, 38, f ? 32 : 36, r, t, FRAME, 9 + f, f === v ? t[3] : -1);
      if (f !== v) home(b, 10, q, 26, 28);
      if (!f) {
        casement(b, 49, q + 4, 9, 20, r, t, FRAME, 12);
        casement(b, 64, q + 4, 9, 20, r, t, FRAME, 13);
      }
    }
    corbel(b, 4, y - 18, 38, t, r);
    b.rect(3, y - 13, 40, 13, r[1]);
    for (const x of [8, 26]) b.rect(x, y - 11, 12, 7, PANE[1], MAT.window + 22).frame(x - 1, y - 12, 14, 9, t[3]);
    // Portico, and six steps with a tub on both sides.
    b.rect(50, y - 48, 24, 30, r[0]);
    frontDoor(b, 54, y - 18, a, 15, 'double', 16, 27);
    for (const x of [48, 72]) pillar(b, x, y - 48, y - 18, 4, t);
    ledge(b, 45, y - 54, 33, 6, t, r[1]);
    balusters(b, 46, y - 54, 32, 7, t);
    stoop(b, 51, y - 18, y, 22, t);
    pot(b, 43, y, 11, 0x3264d2);
    pot(b, 73, y, 14, 0x3264d2);
  }),

  /** Streamlined flats: the whole corner is a curve, glass bricks beside the door, a round window like a ship. */
  'mi-round': casa(96, 128, 106, [[paint(0xf6c8b0), TEALS, PINK]], (b, [, t, a]) => {
    const y = b.h;
    const r: Ramp = [0x8a5470, 0xd09a94, 0xf8dcc0, 0xffecd2, 0xfffaea];
    const shape = (i: number): number => (i < 40 ? 0 : (i - 40) / 56);
    for (let i = 0; i < 96; i++) {
      const u = shape(i);
      const c = i < 2 ? r[4] : u < 0.15 ? r[2] : u < 0.4 ? r[3] : u < 0.62 ? r[4] : u < 0.8 ? r[2] : u < 0.93 ? mix(r[2], r[1], 0.55) : r[1];
      b.vline(i, y - 112, 112, c);
    }
    for (const [k, v] of [y - 112, y - 78, y - 44].entries()) {
      b.shade(0, v + 5, 96, 1, 0.85);
      b.rect(0, v, 96, 5, t[2]).hline(0, v, 96, t[4]).hline(0, v + 2, 96, r[3]).hline(0, v + 4, 96, t[1]);
      if (k === 2) continue;
      // Ribbons of glass that go round the corner, panes narrower towards the edge.
      b.rect(38, v + 10, 56, 17, t[1]);
      for (const [q, w] of [[39, 13], [53, 13], [67, 11], [79, 8], [88, 5]] as const) {
        sash(b, q, v + 11, w, 15, 5 + k * 6 + q % 5, t[0], 1, 3, PANE);
        if ((q + k) % 3 === 0) home(b, q, v + 11, w, 15);
      }
      b.rect(36, v + 27, 59, 2, r[4]).hline(37, v + 29, 58, r[1]);
      sash(b, 8, v + 11, 18, 15, 4 + k * 6, t[0], 2, 3, PANE);
      b.rect(6, v + 9, 22, 2, r[4]).rect(6, v + 26, 22, 2, r[4]).hline(6, v + 28, 22, r[1]);
      for (let j = 0; j < 3; j++) b.hline(29, v + 13 + j * 4, 7, a[2]).hline(29, v + 14 + j * 4, 7, r[1]);
    }
    // Roof: the stair comes out in a drum with a mast; somebody's palms.
    for (let i = 0; i < 34; i++) b.vline(8 + i, y - 126, 15, i < 5 ? r[2] : i < 14 ? r[4] : i < 23 ? r[3] : i < 29 ? r[2] : r[1]);
    b.rect(6, y - 128, 38, 3, t[2]).hline(6, y - 128, 38, t[4]).rect(14, y - 121, 22, 6, PANE[1], MAT.window + 20).rect(14, y - 121, 22, 2, PANE[2], MAT.window + 20).vline(21, y - 121, 6, t[1]).vline(28, y - 121, 6, t[1]);
    for (let x = 46; x < 95; x += 6) b.vline(x, y - 120, 8, t[1]);
    b.hline(45, y - 120, 50, t[3]).hline(45, y - 116, 50, t[1]);
    for (const [x, h] of [[50, 12], [62, 7], [84, 10]] as const) pot(b, x, y - 112, h, x === 62 ? 0xffc42e : a[2]);
    // Ground floor.
    b.oval(16, y - 24, 8, 8, t[2]).oval(16, y - 24, 6.6, 6.6, t[0]).oval(16, y - 24, 5.6, 5.6, 0xffd98e, MAT.glow).vline(16, y - 30, 12, t[0]).hline(10, y - 24, 12, t[0]);
    for (let j = 0; j < 7; j++) for (let i = 0; i < 4; i++) b.rect(31 + i * 4, y - 38 + j * 5, 3, 4, mix(0xa8e0d8, 0xffd890, ((i * 3 + j * 2) % 5) / 5), MAT.glow);
    b.rect(48, y - 39, 20, 39, t[1]).vline(48, y - 39, 39, t[3]);
    frontDoor(b, 51, y - 3, a, 21, 'glass', 14, 32);
    b.rect(29, y - 41, 44, 3, t[2]).hline(29, y - 41, 44, t[4]).hline(29, y - 39, 44, r[1]).rect(46, y - 3, 24, 3, STONE[3]).hline(46, y - 3, 24, STONE[4]);
    for (const [q, w] of [[74, 9], [85, 6]] as const) {
      b.rect(q - 1, y - 33, w + 2, 18, t[2]);
      sash(b, q, y - 32, w, 16, 22, t[0], 1, 3, PANE);
    }
    b.rect(0, y - 6, 46, 6, t[1]).hline(0, y - 6, 46, t[3]).rect(70, y - 6, 26, 6, t[1]).hline(70, y - 6, 26, t[3]);
    for (let i = -4; i <= 4; i++) b.line(82, y - 5, 82 + i * 2, y - 17 + Math.abs(i) * 2, i % 2 ? LEAVES[2] : LEAVES[3]);
  }),

  /** From the street one sees a wall, a gate, and what blooms over it. The house keeps to itself. */
  'mi-garden': casa(94, 98, 46, [[PINK, TEALS, COBALT]], (b, [r, t, a]) => {
    const y = b.h;
    // The house in the back, under a palm.
    face(b, 18, y - 76, 54, 60, CREAM);
    slope(b, 14, y - 86, 62, 11, 7);
    for (const [k, x] of [25, 41, 57].entries()) {
      arched(b, x, y - 70, 9, 20, t, FRAME, 3 + k);
      if (k !== 1) home(b, x, y - 70, 9, 20);
    }
    for (let j = 0; j < 58; j++) b.rect(80 + Math.round(Math.sin(j / 26) * 3), y - 78 + j, 4, 1, j % 4 === 3 ? 0x7a4a48 : 0xb87a58).px(80 + Math.round(Math.sin(j / 26) * 3), y - 78 + j, 0xe0a870);
    for (const [dx, dy, c] of [[-15, 4, 2], [-13, -8, 3], [-4, -15, 3], [6, -14, 2], [12, -6, 2], [12, 5, 1], [-9, 11, 1]] as const) {
      for (let k = 0; k <= 12; k++) {
        const u = k / 12;
        const [px, py] = [82 + dx * u, y - 80 + dy * u - Math.sin(u * Math.PI) * 5];
        b.rect(px - 1, py, 3, 2, LEAVES[c]!).px(px, py + 2 + (k % 2), LEAVES[Math.max(0, c - 1)]!);
      }
    }
    b.oval(81, y - 78, 2, 2, 0xffb52e).oval(84, y - 77, 2, 2, 0xf08a3c);
    // Wall with a wave in its top, tiles along it.
    for (let x = 0; x < 94; x++) {
      const v = x > 28 && x < 66 ? 50 : 42 + Math.round(3 * Math.cos((x / 28) * Math.PI * 2));
      b.vline(x, y - v, v, r[2]).rect(x, y - v, 1, 3, TILE[x % 4 === 3 ? 1 : 3]).rect(x, y - v, 1, 1, TILE[4]).px(x, y - v + 3, r[1]);
    }
    b.vline(0, y - 40, 40, r[3]).vline(93, y - 40, 40, r[1]);
    tiles(b, 0, y - 11, 94, 11, 0x2a62c8, 0xffd23e);
    // The gate, and through it a fountain in the last light.
    arch(b, 47, y - 28, 15, 14, CREAM[4]);
    b.rect(32, y - 28, 30, 28, CREAM[3]).vline(61, y - 28, 28, CREAM[1]);
    arch(b, 47, y - 28, 12, 11, 0xf0a868);
    for (let j = 0; j < 28; j++) b.hline(35, y - 28 + j, 24, mix(0xf0a868, 0x6a8a5c, j / 28));
    bush(b, 39, y - 3, 9, 18, LEAVES);
    bush(b, 56, y - 3, 8, 15, LEAVES);
    b.rect(43, y - 9, 9, 3, STONE[4]).rect(46, y - 18, 3, 10, STONE[3]).rect(44, y - 19, 7, 2, STONE[4]).vline(45, y - 17, 8, 0xd8f4f0).vline(49, y - 17, 8, 0xa8dce0).rect(41, y - 6, 13, 6, STONE[2]).hline(41, y - 6, 13, STONE[4]);
    for (let i = 36; i < 59; i += 3) if (i < 41 || i > 52) b.vline(i, y - 32, 32, IRON[1]).px(i, y - 33, GOLD[2]);
    b.hline(35, y - 24, 6, IRON[2]).hline(53, y - 24, 6, IRON[2]).hline(35, y - 6, 6, IRON[2]).hline(53, y - 6, 6, IRON[2]);
    lantern(b, 26, y - 34);
    lantern(b, 65, y - 34);
    for (const [x, c] of [[8, 0], [17, 1], [74, 1], [83, 0]] as const) {
      b.rect(x, y - 30, 7, 7, a[2]).frame(x - 1, y - 31, 9, 9, a[1]);
      b.oval(x + 3.5, y - 26.5, 2.6, 2.6, c ? 0xffd23e : 0xff9ac0).oval(x + 3.5, y - 26.5, 1, 1, a[0]);
    }
    vine(b, 0, y - 48, 36, 26);
    vine(b, 66, y - 46, 28, 18, 0xff8a3c);
    cat(b, 70, y - 45, 0xe89a4c, 0xfff0d8);
  }),

  /** One storey, a shed roof, a rocking chair: the smallest house of the Mission, and the one with most plants. */
  'mi-casita': casa(66, 88, 48, [[SKY, MARIGOLD, BRICK], [PINK, CREAM, JADE]], (b, [r, t, a], v) => {
    const y = b.h;
    siding(b, 3, y - 60, 60, 54, r);
    // False front: straight, with quarter circles at its shoulders.
    for (let x = 3; x < 63; x++) {
      const d = Math.min(x - 3, 62 - x);
      const up = d < 9 ? Math.round(9 - Math.sqrt(Math.max(0, 81 - d * d))) : 14;
      b.vline(x, y - 66 - up, 8 + up, r[2]).rect(x, y - 67 - up, 1, 3, t[2]).rect(x, y - 67 - up, 1, 1, t[4]).px(x, y - 64 - up, r[1]);
    }
    b.vline(12, y - 81, 14, t[4]).vline(53, y - 81, 14, t[1]);
    b.oval(33, y - 70, 5, 5, t[3]).oval(33, y - 70, 3.6, 3.6, 0xffd98e, MAT.glow).vline(33, y - 74, 8, t[1]).hline(29, y - 70, 8, t[1]);
    b.rect(23, y - 82, 20, 2, t[4]).rect(31, y - 86, 4, 4, t[2]).rect(32, y - 88, 2, 2, GOLD[2]);
    // Porch roof of tin on four thin posts.
    b.rect(5, y - 46, 56, 38, mix(r[1], r[2], 0.35));
    casement(b, 11, y - 34, 13, 17, r, t, FRAME, 5);
    home(b, 11, y - 34, 13, 17);
    frontDoor(b, 32, y - 8, a, 4, 'glass', 13, 29);
    casement(b, 50, y - 34, 8, 17, r, t, FRAME, 6);
    for (let j = 0; j < 9; j++) for (let i = -1; i < 67; i++) if (i >= 2 - (j >> 2) && i < 64 + (j >> 2)) b.px(i, y - 56 + j, i % 5 === 0 ? a[1] : j < 2 ? a[4] : i % 5 === 1 ? a[3] : a[2]);
    b.hline(0, y - 47, 66, a[0]);
    for (const x of [1, 27, 47, 62]) b.rect(x, y - 46, 3, 40, t[2]).vline(x, y - 46, 40, t[4]).vline(x + 2, y - 46, 40, t[1]);
    b.rect(0, y - 8, 66, 3, R.wood[3]).hline(0, y - 8, 66, R.wood[4]).rect(0, y - 5, 66, 5, r[0]);
    for (let i = 0; i < 66; i += 4) b.vline(i, y - 5, 5, r[1]);
    stoop(b, 31, y - 8, y, 15, STONE);
    balusters(b, 2, y - 8, 26, 9, t);
    // Rocking chair, hanging baskets, everything in tins.
    if (v) b.rect(51, y - 22, 2, 12, R.wood[3]).rect(51, y - 14, 9, 2, R.wood[4]).rect(58, y - 12, 2, 3, R.wood[2]).hline(49, y - 9, 13, R.wood[2]);
    else watering(b, 49, y - 8, 0xffc42e, 0x3a2433, 0xa0674a);
    for (const x of [15, 55]) b.vline(x, y - 46, 5, IRON[1]).oval(x, y - 39, 4, 3, LEAVES[2]).oval(x - 1, y - 40, 2.4, 1.6, LEAVES[3]).rect(x + 2, y - 38, 1, 1, 0xf0407c).rect(x - 2, y - 38, 1, 1, 0xffc83c).vline(x - 3, y - 37, 4, LEAVES[1]).vline(x + 3, y - 37, 3, LEAVES[2]);
    for (const [x, h, c] of [[2, 9, 0xe23c48], [9, 12, 0xffc42e], [16, 7, 0x3264d2], [57, 6, 0xe23c48]] as const) pot(b, x, y, h, c);
  }),

  /** Five floors and a crown, one room wide. In the evening the light climbs up in it like water. */
  'mi-slim': casa(38, 176, 150, [[MARIGOLD, CREAM, COBALT], [TURQUOISE, CREAM, BRICK]], (b, [r, t, a], v) => {
    const y = b.h;
    face(b, 0, y - 160, 38, 160, r);
    bay(b, 4, y - 156, 30, 36, r, t, FRAME, 4, v ? t[3] : -1);
    bay(b, 4, y - 120, 30, 36, r, t, FRAME, 5);
    bay(b, 4, y - 84, 30, 36, r, t, FRAME, 6, v ? -1 : t[3]);
    home(b, 10, y - 120 + (v ? 36 : 0), 18, 32);
    corbel(b, 4, y - 48, 30, t, r);
    cornice(b, y - 168, 12, r, t);
    // A small pavilion on the roof, a palm in a tub beside it.
    b.rect(8, y - 176, 22, 8, t[2]).hline(6, y - 176, 26, t[4]).hline(6, y - 175, 26, t[1]).rect(10, y - 174, 18, 6, 0xffd98e, MAT.glow).vline(16, y - 174, 6, t[1]).vline(22, y - 174, 6, t[1]);
    ledge(b, 0, y - 42, 38, 3, t, r[1]);
    tiles(b, 0, y - 39, 38, 6, 0x2a62c8, 0xffd23e);
    b.rect(3, y - 32, 17, 32, t[2]).vline(19, y - 32, 32, t[1]);
    frontDoor(b, 5, y - 3, a, 9, 'glass', 13, 28);
    b.rect(3, y - 3, 17, 3, STONE[3]).hline(3, y - 3, 17, STONE[4]);
    casement(b, 25, y - 27, 8, 15, r, t, FRAME, 10);
    lantern(b, 21, y - 26);
    blooms(b, 24, y - 7, 11, [0xf0407c, 0xffe08a]);
    b.rect(23, y - 7, 13, 5, TILE[2]).hline(23, y - 7, 13, TILE[4]).hline(23, y - 2, 13, r[1]);
  }),

  /** The dance school. Whoever rides past in the evening sees who still has to practise. */
  'mi-baile': casa(94, 136, 100, [[paint(0xd84a6c), CREAM, TEALS]], (b, [r, t, a]) => {
    const y = b.h;
    face(b, 0, y - 118, 94, 118, r);
    // Moorish top: small round teeth, a big round one in the middle.
    for (let x = 0; x < 94; x += 10) if (x < 26 || x > 60) {
      arch(b, x + 5, y - 117, 4, 6, t[3]);
      arch(b, x + 5, y - 117, 3, 4, r[2]);
    }
    arch(b, 47, y - 117, 19, 18, t[4]);
    arch(b, 47, y - 117, 17, 16, a[1]);
    for (let k = 1; k < 8; k++) b.line(47, y - 118, 47 + Math.cos((k / 8) * Math.PI) * 15, y - 118 - Math.sin((k / 8) * Math.PI) * 14, t[3]);
    arch(b, 47, y - 117, 5, 5, MARIGOLD[2]);
    ledge(b, 0, y - 118, 94, 4, t, r[1]);
    // One hall, one window as wide as the house, five arches on thin columns.
    lit(b, 6, y - 100, 82, 46, 0xffdf98, 0xe8805c);
    b.rect(6, y - 58, 82, 4, 0xb8604c).hline(6, y - 58, 82, 0xffc890);
    // Three pairs, only their outlines: one arch for each, so that no column cuts them in half.
    for (const [x, skirt] of [[8, 0xe23c48], [40, 0xffb52e], [72, 0x3264d2]] as const) b.art(x, y - 80, PAIR, { m: PLUM, s: mix(skirt, PLUM, 0.12), d: mix(skirt, PLUM, 0.4) });
    for (let k = 0; k <= 5; k++) {
      const x = 5 + k * 16;
      if (k < 5) for (let i = 0; i < 16; i++) {
        const d = Math.abs(i - 7.5) / 7;
        const n = d < 1 ? Math.round(9 - 8 * Math.sqrt(1 - d * d)) : 10;
        b.vline(x + 2 + i, y - 103, n + 3, r[2]).rect(x + 2 + i, y - 100 + n, 1, 1, t[4]).px(x + 2 + i, y - 101 + n, t[2]);
      }
      b.rect(x, y - 92, 3, 38, t[3]).vline(x + 2, y - 92, 38, t[1]).rect(x - 1, y - 93, 5, 2, t[4]);
    }
    ledge(b, 2, y - 54, 90, 4, t, r[1]);
    b.rect(10, y - 49, 74, 15, PLUM).frame(9, y - 50, 76, 17, GOLD[2]);
    label(b, 10, y - 46, 74, 'BAILE', 0xff8ac0, BIG, MAT.neon + 2);
    for (const x of [16, 24, 66, 74]) b.oval(x, y - 41.5, 2, 2, 0x6af0ff, MAT.neon + 2);
    // Doors of the hall, tiles, and shoes that somebody left on the step.
    b.rect(29, y - 32, 36, 32, t[2]).vline(29, y - 32, 32, t[4]).vline(64, y - 32, 32, t[1]);
    frontDoor(b, 32, y - 3, a, 12, 'double', 30, 28);
    b.rect(27, y - 3, 40, 3, STONE[3]).hline(27, y - 3, 40, STONE[4]);
    for (const x of [6, 74]) {
      b.rect(x, y - 30, 14, 20, GOLD[1]).rect(x + 1, y - 29, 12, 18, x < 10 ? 0x2fa89c : 0xffb52e);
      // A fan on every poster.
      arch(b, x + 7, y - 14, 5, 9, x < 10 ? 0xffd23e : 0xd83a6c);
      for (const i of [-3, 0, 3]) b.line(x + 7, y - 14, x + 7 + i, y - 21 + Math.abs(i) / 2, PLUM);
    }
    tiles(b, 0, y - 7, 27, 7, 0x1fa8b8, 0xffd23e);
    tiles(b, 67, y - 7, 27, 7, 0x1fa8b8, 0xffd23e);
    b.rect(30, y - 5, 4, 2, 0xe23c48).rect(29, y - 4, 1, 1, 0xe23c48);
  }, ['mi-baile']),

  /** The tortilla works: a chimney, a round oven, and trucks at five in the morning. */
  'mi-molino': casa(90, 152, 74, [[MANGO, CREAM, BRICK], [SKY, CREAM, BRICK]], (b, [r, t, a], v) => {
    const y = b.h;
    // Chimney behind the roof, bands round its top.
    for (let j = 0; j < 82; j++) {
      const w = 11 + Math.round((j / 82) * 5);
      b.rect(66 - (w >> 1), y - 148 + j, w, 1, j % 4 === 3 ? BRICK[1] : BRICK[2]).rect(66 - (w >> 1), y - 148 + j, 2, 1, BRICK[4]).rect(66 - (w >> 1) + w - 3, y - 148 + j, 3, 1, BRICK[j % 4 === 3 ? 0 : 1]);
    }
    b.rect(58, y - 152, 16, 5, BRICK[3]).hline(58, y - 152, 16, BRICK[4]).hline(58, y - 148, 16, BRICK[0]).rect(60, y - 138, 12, 3, t[3]);
    // A house with a stepped front, and the mill beside it.
    face(b, 0, y - 82, 90, 82, r);
    for (const [x, v, w] of [[0, 86, 90], [6, 94, 46], [16, 101, 26]] as const) b.rect(x, y - v, w, 10, r[2]).vline(x, y - v, 9, r[3]).hline(x, y - v, w, t[4]).rect(x, y - v + 1, w, 2, t[2]).hline(x, y - v + 3, w, r[1]).vline(x + w - 1, y - v + 3, 5, r[1]);
    // A picture of what is made here: maize, sun, hands of leaves.
    b.oval(29, y - 80, 14, 14, t[3]).oval(29, y - 80, 12.6, 12.6, 0x1fa8b8);
    for (let k = 0; k < 12; k++) b.oval(29 + Math.cos((k / 12) * 6.283) * 10.4, y - 80 + Math.sin((k / 12) * 6.283) * 10.4, 1.3, 1.3, 0xffd23e);
    b.oval(29, y - 82, 3.4, 7.4, 0xffc42e);
    for (let j = 0; j < 6; j++) for (let i = -1; i < 2; i++) b.px(29 + i * 2, y - 87 + j * 2, 0xfff0b0);
    b.poly([[29, y - 71], [20, y - 80], [25, y - 73]], 0x3f8a4e).poly([[29, y - 71], [38, y - 80], [33, y - 73]], 0x68ac52).poly([[26, y - 72], [24, y - 82], [29, y - 74]], 0x68ac52).poly([[32, y - 72], [34, y - 82], [29, y - 74]], 0x3f8a4e);
    for (const x of [51, 70]) {
      casement(b, x + 2, y - 74, 12, 16, r, t, FRAME, x);
      if (x > 60) home(b, x + 2, y - 74, 12, 16);
    }
    ledge(b, 0, y - 50, 90, 4, t, r[1]);
    // One long window: dough, press, belt, stack.
    show(b, 22, y - 30, 62, 22, 0xffe2a0, 0xd8804c);
    b.oval(32, y - 17, 7, 8, 0xc8604c).rect(24, y - 17, 16, 8, 0xc8604c).oval(32, y - 14, 4, 4, 0xfff0a0).oval(32, y - 13, 2.6, 2.6, 0xff8a3c).hline(27, y - 24, 6, 0xf09a78);
    bust(b, 50, y - 9, 16, { shirt: 0xfff3d9, hair: 0x3a2433, style: 'kerchief', hat: 0x3264d2, apron: 0xe23c48, skin: [0xc98a5c, 0x9f6547, 0xc56c52] });
    for (let k = 0; k < 5; k++) b.hline(62, y - 12 - k * 2, 9, k % 2 ? 0xe0b36a : 0xffe8b8).hline(62, y - 11 - k * 2, 9, 0xfff3cc);
    for (let k = 0; k < 7; k++) b.hline(73, y - 12 - k * 2, 9, k % 2 ? 0xe0b36a : 0xffe8b8).hline(73, y - 11 - k * 2, 9, 0xfff3cc);
    b.rect(22, y - 10, 62, 2, R.steel[3]).hline(22, y - 10, 62, 0xf0ece4);
    tiles(b, 20, y - 6, 70, 6, 0xe23c48, 0xfff0d8);
    frontDoor(b, 3, y, DOOR.blue, 1, 'glass', 14, 30);
    b.rect(2, y - 36, 16, 4, 0xffdc8c, MAT.glow);
    lightbox(b, 20, y - 46, 66, v ? 'PUPUSAS' : 'TORTILLAS', 0xffa05a, 0x8a1c3c, a[1]);
  }, ['mi-molino', 'mi-pupusas']),

  /** Where two streets meet at a sharp angle somebody has built all the same: one room wide in front, nobody knows how deep behind. */
  'mi-wedge': casa(66, 166, 134, [[CORAL, CREAM, COBALT], [LIME, CREAM, VIOLET]], (b, [r, t, a], v) => {
    const y = b.h;
    // Left the long side in the last sun, in the middle the round nose, right the side in the shade.
    b.rect(0, y - 142, 26, 142, mix(r[2], r[3], 0.4)).vline(0, y - 142, 142, r[4]).rect(48, y - 142, 18, 142, r[1]).vline(65, y - 142, 142, r[0]);
    for (let i = 0; i < 24; i++) b.vline(25 + i, y - 146, 146, i < 3 ? r[2] : i < 8 ? r[3] : i < 12 ? r[4] : i < 17 ? r[3] : i < 21 ? r[2] : r[1]);
    for (const [f, q] of [y - 134, y - 101, y - 68].entries()) {
      casement(b, 6, q + 3, 12, 19, r, t, FRAME, 3 + f);
      arched(b, 31, q, 12, 24, t, FRAME, 7 + f);
      sash(b, 53, q + 3, 7, 19, 11 + f, FRAME, 1, 2, PANE);
      b.rect(51, q + 1, 11, 2, t[1]).rect(51, q + 22, 11, 2, t[1]);
      if ((f + v) % 3 === 0) home(b, 6, q + 3, 12, 19);
      if ((f + v) % 3 === 1) home(b, 31, q, 12, 24);
      if ((f + v) % 3 === 2) home(b, 53, q + 3, 7, 19);
      b.rect(0, q + 27, 25, 3, t[2]).hline(0, q + 27, 25, t[4]).rect(24, q + 26, 26, 4, t[3]).hline(24, q + 26, 26, t[4]).rect(49, q + 27, 17, 3, t[1]);
    }
    // A cornice that breaks twice, and over the nose a little temple with a lamp.
    b.rect(0, y - 149, 26, 8, t[2]).hline(0, y - 149, 26, t[4]).rect(47, y - 149, 19, 8, t[1]).hline(47, y - 149, 19, t[2]).rect(23, y - 152, 28, 9, t[3]).hline(23, y - 152, 28, t[4]).hline(23, y - 144, 28, t[1]);
    for (let x = 2; x < 64; x += 5) if (x < 22 || x > 50) b.rect(x, y - 146, 2, 4, x < 22 ? a[2] : a[1]);
    for (const x of [28, 34, 40, 45]) b.rect(x, y - 161, 2, 9, t[3]).vline(x + 1, y - 161, 9, t[1]);
    b.rect(33, y - 158, 8, 6, 0xffdc88, MAT.glow);
    arch(b, 37, y - 161, 12, 6, a[2]);
    b.hline(25, y - 161, 24, t[4]).hline(29, y - 164, 7, a[4]);
    // Below: a glass door on the nose, windows with iron on both sides, a bench for those who wait for somebody.
    b.rect(25, y - 38, 24, 38, t[2]).vline(25, y - 38, 38, t[4]).vline(48, y - 38, 38, t[1]).rect(29, y - 35, 16, 5, 0xffdc8c, MAT.glow);
    frontDoor(b, 30, y - 3, a, 15, 'glass', 14, 27);
    b.rect(24, y - 3, 26, 3, STONE[3]).hline(24, y - 3, 26, STONE[4]);
    casement(b, 6, y - 32, 13, 17, r, t, FRAME, 16);
    home(b, 6, y - 32, 13, 17);
    sash(b, 54, y - 32, 7, 17, 17, FRAME, 1, 2, PANE);
    b.rect(52, y - 34, 11, 2, t[1]).rect(52, y - 15, 11, 2, t[1]);
    b.rect(2, y - 7, 19, 2, R.wood[3]).hline(2, y - 7, 19, R.wood[4]).rect(4, y - 5, 2, 5, R.wood[1]).rect(17, y - 5, 2, 5, R.wood[1]);
    pot(b, 57, y, 12, 0x3264d2);
  }),

  /** Two bungalows look at each other across one path. In the middle the palm that belongs to both. */
  'mi-court': casa(118, 104, 52, [[MARIGOLD, CREAM, TEALS]], (b, [r, t, a]) => {
    const y = b.h;
    // At the end of the path a third door, very small, with a light over it.
    face(b, 44, y - 50, 32, 46, PINK);
    slope(b, 42, y - 57, 36, 8, 5);
    frontDoor(b, 54, y - 14, a, 3, 'panel', 11, 23);
    b.rect(52, y - 40, 15, 2, t[3]).rect(57, y - 44, 4, 3, 0xffdc88, MAT.glow);
    for (const [k, x] of [0, 74].entries()) {
      face(b, x, y - 58, 44, 58, k ? SKY : r);
      // Curved parapet, tiles over the porch.
      for (let i = 0; i < 44; i++) {
        const d = Math.abs(i + 0.5 - 22);
        const up = d < 9 ? 10 + Math.round(4 * Math.sqrt(1 - (d / 9.4) ** 2)) : d < 15 ? 6 : 0;
        b.vline(x + i, y - 58 - up, up + 1, (k ? SKY : r)[2]).rect(x + i, y - 59 - up, 1, 3, t[2]).rect(x + i, y - 59 - up, 1, 1, t[4]).px(x + i, y - 56 - up, (k ? SKY : r)[1]);
      }
      b.oval(x + 22, y - 60, 3.4, 3.4, t[1]).oval(x + 22, y - 60, 2.4, 2.4, k ? 0xffd98e : FRAME, k ? MAT.glow : MAT.solid);
      slope(b, x - 1, y - 48, 46, 7, 3);
      const [win, dor] = k ? [x + 5, x + 27] : [x + 23, x + 4];
      arched(b, win, y - 36, 15, 21, t, FRAME, 5 + k);
      if (!k) home(b, win, y - 36, 15, 21);
      b.rect(dor - 1, y - 37, 15, 34, t[2]).vline(dor + 13, y - 37, 34, t[1]);
      frontDoor(b, dor, y - 6, k ? BRICK : a, 8 + k, 'glass', 13, 28);
      b.rect(dor - 3, y - 6, 19, 6, STONE[2]).hline(dor - 3, y - 6, 19, STONE[4]).hline(dor - 3, y - 3, 19, STONE[4]).hline(dor - 3, y - 2, 19, STONE[1]);
      lantern(b, k ? x + 22 : x + 19, y - 31);
      blooms(b, win - 2, y, 19, k ? [0xf0407c, 0xffb0c8] : [0xff8a2a, 0xffd23e]);
    }
    // The path, stepping stones in the grass.
    b.rect(44, y - 14, 30, 14, 0x3f8a4e).hline(44, y - 14, 30, 0x68ac52);
    for (const [x, q, w] of [[54, 12, 9], [52, 8, 12], [51, 4, 15]] as const) b.rect(x, y - q, w, 3, STONE[3]).hline(x, y - q, w, STONE[4]).hline(x, y - q + 2, w, STONE[1]);
    for (let j = 0; j < 74; j++) b.rect(47 + Math.round(Math.sin(j / 30) * 3), y - 8 - j, 4, 1, j % 4 === 3 ? 0x7a4a48 : 0xb87a58).px(47 + Math.round(Math.sin(j / 30) * 3), y - 8 - j, 0xe0a870);
    for (const [dx, dy, c] of [[-16, 5, 2], [-14, -8, 3], [-5, -16, 3], [7, -15, 2], [15, -7, 2], [16, 5, 1], [9, 11, 1], [-10, 12, 1]] as const) for (let k = 0; k <= 14; k++) {
      const u = k / 14;
      const [px, py] = [51 + dx * u, y - 82 + dy * u - Math.sin(u * Math.PI) * 5];
      b.rect(px - 1, py, 3, 2, LEAVES[c]!).px(px, py + 2 + (k % 2), LEAVES[Math.max(0, c - 1)]!);
    }
    b.oval(50, y - 80, 2, 2, 0xffb52e).oval(53, y - 79, 2, 2, 0xf08a3c);
    fairy(b, 45, y - 46, 28, 5);
    cat(b, 63, y - 13, 0x4a3a5c, 0xf0e0d8);
  }),

  /** A painter lives over the old garage: one window as big as a wall, a crane for the canvases, and paint on everything. */
  'mi-studio': casa(84, 142, 104, [[TURQUOISE, CREAM, MANGO], [paint(0xe07a9a), CREAM, COBALT]], (b, [r, t, a], v) => {
    const y = b.h;
    siding(b, 0, y - 108, 84, 108, r);
    // A roof that goes up to one side, glass in its high face.
    for (let x = 0; x < 84; x++) {
      const top = y - 140 + Math.round((x / 84) * 28);
      b.vline(x, top, y - 107 - top, r[2]).rect(x, top, 1, 4, t[2]).rect(x, top, 1, 1, t[4]).px(x, top + 4, r[1]);
    }
    b.vline(0, y - 136, 136, r[3]);
    b.rect(8, y - 122, 40, 62, t[2]).vline(8, y - 122, 62, t[4]).vline(47, y - 122, 62, t[1]);
    sash(b, 10, y - 120, 36, 58, 4, FRAME, 4, 6, PANE);
    home(b, 10, y - 120, 36, 58);
    // The easel stands in the light, a picture of the sea on it; who paints takes a step back.
    b.line(17, y - 63, 23, y - 92, 0x5a3440).line(29, y - 63, 23, y - 92, 0x5a3440).rect(15, y - 87, 17, 14, C.paper).rect(16, y - 86, 15, 6, 0xff9a6a).rect(16, y - 80, 15, 6, 0x2a8ab8).oval(24, y - 80, 3, 2.6, 0xffe27a).rect(16, y - 80, 15, 1, 0xa8e0e0).rect(14, y - 73, 19, 2, 0x5a3440);
    bust(b, 39, y - 62, 15, { shirt: v ? 0x1fb8ae : 0xe23c48, hair: 0xd8d0d4, style: 'bun', left: true, skin: [0xa0674a, 0x7a493b, 0xa9574a] });
    b.rect(6, y - 61, 44, 3, t[2]).hline(6, y - 61, 44, t[4]).hline(6, y - 58, 44, r[1]);
    // Beam with a pulley, and what it brought up last.
    b.rect(54, y - 110, 24, 3, R.wood[2]).hline(54, y - 110, 24, R.wood[4]).vline(74, y - 107, 10, 0x4a3340).oval(74.5, y - 106, 2, 2, IRON[2]);
    casement(b, 58, y - 98, 14, 19, r, t, FRAME, 6);
    casement(b, 58, y - 68, 14, 13, r, t, FRAME, 7);
    ledge(b, 0, y - 51, 84, 4, t, r[1]);
    // The garage door has been used to try out colours.
    b.rect(5, y - 41, 46, 41, t[2]).vline(5, y - 41, 41, t[4]).vline(50, y - 41, 41, t[1]).rect(8, y - 38, 40, 38, CREAM[2]);
    const hues = [0xf0407c, 0xffb52e, 0x1fb8ae, 0x3264d2, 0x8cc63f, 0x8a4cb8];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) {
      const c = hues[(i * 2 + j * 3 + v) % 6]!;
      const [px, py] = [8 + i * 8, y - 38 + j * 9.5];
      b.rect(px, Math.floor(py), 8, 9, (i + j) % 3 ? c : mix(c, C.paper, 0.45));
      if ((i + j) % 2) b.oval(px + 4, Math.floor(py) + 4.5, 2.6, 2.6, hues[(i + j * 2 + 1) % 6]!);
      else b.poly([[px, Math.floor(py) + 9], [px + 8, Math.floor(py) + 9], [px + 8, Math.floor(py)]], hues[(i + j + 4) % 6]!);
    }
    for (const q of [y - 29, y - 19, y - 10]) b.hline(8, q, 40, mix(PLUM, r[1], 0.4));
    frontDoor(b, 60, y - 3, a, 9, 'glass', 14, 29);
    b.rect(58, y - 35, 18, 3, t[3]).rect(58, y - 3, 18, 3, STONE[3]).hline(58, y - 3, 18, STONE[4]);
    lantern(b, 54, y - 32);
    for (const [x, c] of [[76, 0xf0407c], [79, 0xffd23e]] as const) b.rect(x, y - 5, 4, 5, 0xe8e4dc).rect(x, y - 3, 4, 2, c).hline(x, y - 6, 4, c);
  }),

  /** A corner shop once, now somebody's front room: two storeys, one great wooden balcony, and swallows under it. */
  'mi-balcon': casa(74, 118, 96, [[CREAM, BRICK, JADE], [COBALT, MARIGOLD, BRICK]], (b, [r, t, a], v) => {
    const y = b.h;
    face(b, 0, y - 100, 74, 100, r);
    slope(b, -3, y - 116, 80, 16, 10);
    for (let x = 0; x < 74; x += 6) b.rect(x, y - 99, 3, 3, R.wood[1]);
    // The balcony is a room of its own: turned posts, a carved rail, a hammock.
    b.rect(5, y - 88, 64, 38, r[1]);
    for (const [k, x] of [11, 32, 53].entries()) {
      b.rect(x - 2, y - 81, 14, 29, t[1]);
      sash(b, x, y - 79, 10, 27, 5 + k, FRAME, 2, 4, PANE);
      if (k === v) home(b, x, y - 79, 10, 27);
    }
    slope(b, 0, y - 94, 74, 6, 3);
    const wood: Ramp = v ? GOLD : [0x5a2c3c, 0x8a4a40, 0xb06a4c, 0xd08c60, 0xf0b888];
    for (const x of [2, 25, 47, 69]) b.rect(x, y - 88, 3, 38, wood[2]).vline(x, y - 88, 38, wood[4]).vline(x + 2, y - 88, 38, wood[0]).rect(x - 2, y - 88, 7, 2, wood[3]).rect(x - 1, y - 66, 5, 2, wood[3]);
    for (let i = 0; i < 19; i++) {
      const q = y - 72 + Math.round(8 * Math.sin((i / 18) * Math.PI));
      b.rect(28 + i, q, 1, 4, [0xf0407c, 0xffd23e, 0x1fb8ae][Math.floor(i / 2) % 3]!);
    }
    for (let x = 4; x < 71; x += 4) b.rect(x, y - 61, 2, 10, wood[2]).vline(x, y - 61, 10, wood[3]);
    b.rect(1, y - 63, 72, 3, wood[3]).hline(1, y - 63, 72, wood[4]).hline(1, y - 60, 72, wood[0]).rect(0, y - 51, 74, 4, wood[2]).hline(0, y - 51, 74, wood[4]).hline(0, y - 47, 74, r[0]);
    for (const x of [4, 26, 48, 68]) b.rect(x, y - 47, 2, 5, wood[1]).rect(x, y - 42, 2, 1, wood[0]);
    pot(b, 7, y - 63, 8, 0x3264d2);
    for (const x of [15, 60]) b.vline(x, y - 88, 5, IRON[1]).oval(x, y - 81, 3.4, 2.6, LEAVES[2]).oval(x - 1, y - 82, 2, 1.4, LEAVES[3]).px(x + 2, y - 80, 0xffc83c);
    // Ground floor: shutters, a door in two halves of which the upper one stands open.
    for (const x of [7, 51]) {
      b.rect(x - 1, y - 35, 17, 21, t[1]);
      sash(b, x + 4, y - 34, 7, 18, 9, FRAME, 1, 3, PANE);
      home(b, x + 4, y - 34, 7, 18);
      for (const s of [x, x + 11]) {
        b.rect(s, y - 34, 4, 18, a[2]).vline(s, y - 34, 18, a[3]);
        for (let j = 2; j < 17; j += 3) b.hline(s + 1, y - 34 + j, 2, a[1]);
      }
      b.rect(x - 2, y - 14, 19, 2, r[4]).hline(x - 2, y - 12, 19, r[1]);
      blooms(b, x, y - 14, 15, x < 20 ? [0xe23c48, 0xff8a9a] : [0xffc83c, 0xff8a2a]);
    }
    b.rect(28, y - 38, 18, 38, t[2]).vline(28, y - 38, 38, t[4]).vline(45, y - 38, 38, t[1]).rect(30, y - 36, 14, 20, 0xf0b060, MAT.glow).rect(30, y - 36, 14, 6, 0xffd98e, MAT.glow);
    bust(b, 37, y - 16, 13, { shirt: 0xf0407c, hair: 0x9a8a94, style: 'bun', skin: [0xc98a5c, 0x9f6547, 0xc56c52] });
    b.rect(30, y - 17, 14, 17, a[2]).hline(30, y - 17, 14, a[4]).vline(30, y - 17, 17, a[3]).rect(33, y - 13, 8, 9, a[1]).hline(33, y - 4, 8, a[3]).rect(26, y - 2, 22, 2, STONE[3]);
    tiles(b, 0, y - 5, 26, 5, 0x2a62c8, 0xffd23e);
    tiles(b, 48, y - 5, 26, 5, 0x2a62c8, 0xffd23e);
  }),

  /** Sewing machines once, now eleven people who paint, print and weld. On the roof they have built a glasshouse, and in the glasshouse a jungle. */
  'mi-glass': casa(116, 112, 48, [[BRICK, CREAM, TEALS], [COBALT, CREAM, MANGO]], (b, [r, t, a], v) => {
    const y = b.h;
    // Glass from side to side, warm inside; the bars are white and the ridge has a crest.
    const [x0, w] = [16, 84];
    for (let j = 0; j < 52; j++) {
      const cut = j < 24 ? Math.round((24 - j) * 0.8) : 0;
      for (let i = cut; i < w - cut; i++) b.px(x0 + i, y - 109 + j, j < 24 ? mix(0x9ac8d0, 0xffd090, j / 26) : mix(0xffd090, 0xf09a5c, (j - 24) / 28), MAT.glow);
    }
    // The jungle: palms, bananas, things that hang.
    for (const [i, h] of [[21, 27], [43, 38], [65, 30]] as const) {
      b.rect(x0 + i, y - 57 - h, 2, h, 0x7a5a48);
      for (const [dx, dy] of [[-11, 3], [-9, -4], [-3, -7], [4, -7], [10, -4], [11, 3]] as const) for (let k = 0; k <= 9; k++) {
        const u = k / 9;
        b.rect(x0 + i + dx * u, y - 57 - h + dy * u - Math.sin(u * Math.PI) * 2, 2, 2, LEAVES[dx < 0 ? 3 : 2]!);
      }
    }
    for (let k = 0; k < 13; k++) b.oval(x0 + 5 + k * 6.2, y - 60 - ((k * 5) % 7), 4, 5 + (k % 3), LEAVES[1 + (k % 3)]!).px(x0 + 4 + k * 6.2, y - 63 - ((k * 5) % 7), LEAVES[4]!);
    for (const [i, c] of [[24, 0xf0407c], [55, 0xff8a2a], [78, 0xf0407c], [33, 0xffd23e]] as const) b.oval(x0 + i, y - 65, 2, 2, c).px(x0 + i, y - 66, C.paper);
    for (let i = 0; i <= w; i += 14) {
      const from = Math.max(0, Math.round(24 - Math.min(i, w - i) / 0.8));
      b.rect(x0 + Math.min(w - 2, i), y - 109 + from, i % 28 ? 1 : 2, 52 - from, t[3]);
    }
    for (let j = 0; j < 25; j++) b.rect(x0 + Math.round((24 - j) * 0.8) - 1, y - 109 + j, 2, 2, t[4]).rect(x0 + w - Math.round((24 - j) * 0.8) - 1, y - 109 + j, 2, 2, t[1]);
    b.rect(x0 - 2, y - 86, w + 4, 3, t[3]).hline(x0 - 2, y - 86, w + 4, t[4]).hline(x0 - 2, y - 83, w + 4, t[1]).rect(x0 + 18, y - 111, w - 36, 3, t[3]).hline(x0 + 18, y - 111, w - 36, t[4]);
    for (let i = 20; i < w - 19; i += 5) b.px(x0 + i, y - 112, t[2]);
    bust(b, x0 + 50, y - 57, 14, { shirt: 0xe23c48, hair: 0xd8d0d4, style: 'bun', skin: [0xc98a5c, 0x9f6547, 0xc56c52], left: true });
    // Left and right of it there is still a piece of roof.
    pot(b, 4, y - 57, 9, 0x3264d2);
    b.rect(105, y - 70, 6, 13, BRICK[2]).vline(105, y - 70, 13, BRICK[4]).vline(110, y - 70, 13, BRICK[0]).rect(104, y - 72, 8, 3, t[2]).hline(104, y - 72, 8, t[4]);
    b.rect(0, y - 57, 116, 57, r[2]);
    courses(b, 0, y - 54, 116, 54, r, 4, 8);
    ledge(b, 0, y - 57, 116, 4, t, r[1]);
    b.vline(0, y - 54, 54, r[4]).vline(115, y - 54, 54, r[0]);
    // Workshop windows. In one of them somebody holds a print against the light.
    for (const [k, x] of [5, 61, 88].entries()) {
      b.rect(x - 1, y - 45, 24, 26, t[1]);
      sash(b, x, y - 44, 22, 24, 3 + k, FRAME, 4, 4, PANE);
      if (k !== v) home(b, x, y - 44, 22, 24);
      b.rect(x - 2, y - 20, 26, 3, t[2]).hline(x - 2, y - 20, 26, t[4]).hline(x - 2, y - 17, 26, r[0]);
    }
    const at = v ? 5 : 88;
    bust(b, at + 7, y - 20, 15, { shirt: 0xffc83c, hair: 0x4a2c3c, style: 'bun', skin: [0xc98a5c, 0x9f6547, 0xc56c52] });
    b.rect(at + 12, y - 35, 9, 11, C.paper).rect(at + 13, y - 34, 7, 5, 0x5ac0d8).poly([[at + 13, y - 27], [at + 17, y - 33], [at + 20, y - 27]], 0x3264d2).rect(at + 13, y - 28, 7, 3, 0xffb52e);
    // The gate, large enough for a truck, with a small door in it.
    b.rect(31, y - 41, 26, 41, t[2]).vline(31, y - 41, 41, t[4]).vline(56, y - 41, 41, t[1]).rect(33, y - 39, 22, 39, a[2]);
    for (let x = 33; x < 55; x += 4) b.vline(x, y - 39, 39, a[1]).vline(x + 1, y - 39, 39, a[3]);
    b.rect(33, y - 38, 22, 7, 0xffdc8c, MAT.glow).vline(40, y - 38, 7, a[1]).vline(47, y - 38, 7, a[1]);
    b.rect(42, y - 26, 11, 26, a[1]).rect(43, y - 25, 9, 25, a[3]).rect(45, y - 22, 5, 7, 0x44588a).rect(50, y - 11, 1, 2, GOLD[3]);
    lantern(b, 27, y - 36);
    for (const [x, c] of [[62, 0xe23c48], [69, 0x3264d2]] as const) pot(b, x, y, 9, c);
    // A bench for the break.
    b.rect(91, y - 8, 21, 2, R.wood[3]).hline(91, y - 8, 21, R.wood[4]).rect(93, y - 6, 2, 6, R.wood[1]).rect(108, y - 6, 2, 6, R.wood[1]).rect(98, y - 11, 3, 3, 0x1fb8ae);
  }),

  /** A low house that carries its garden on its head: a pergola, a vine, a hammock and all the tomatoes of the street. */
  'mi-azotea': casa(88, 118, 60, [[paint(0xf48a70), CREAM, COBALT], [MARIGOLD, CREAM, VIOLET]], (b, [r, t, a], v) => {
    const y = b.h;
    face(b, 0, y - 66, 88, 66, r);
    b.rect(0, y - 69, 88, 5, t[2]).hline(0, y - 69, 88, t[4]).hline(0, y - 65, 88, t[1]).hline(0, y - 64, 88, r[1]);
    // The shed at the top of the stairs, and next to it the pergola.
    face(b, 4, y - 100, 24, 31, a);
    b.rect(2, y - 103, 28, 4, t[2]).hline(2, y - 103, 28, t[4]).hline(2, y - 100, 28, t[1]);
    frontDoor(b, 10, y - 69, r, 3, 'glass', 12, 26);
    for (const x of [36, 58, 82]) b.rect(x, y - 104, 2, 35, R.wood[2]).vline(x, y - 104, 35, R.wood[4]);
    for (let x = 32; x < 87; x += 5) b.rect(x, y - 107, 2, 3, R.wood[2]).px(x, y - 107, R.wood[4]);
    b.rect(31, y - 105, 57, 2, R.wood[3]).hline(31, y - 105, 57, R.wood[4]);
    for (let i = 0; i < 27; i++) {
      const [x, q] = [32 + i * 2, y - 108 + ((i * 7) % 4)];
      const down = [2, 7, 3, 5, 2, 9, 3][i % 7]! + (i < 4 || i > 23 ? 7 : 0);
      for (let j = 0; j < down; j += 2) b.oval(x + (j % 4 ? 1 : 0), q + j, 2.2, 1.6, LEAVES[j > 5 ? 1 : j ? 2 : 3]!);
      if (i % 4 === 1) b.oval(x, q + down, 1.6, 1.8, 0x8a4cb8).px(x - 1, q + down - 1, 0xc890e8);
    }
    fairy(b, 38, y - 97, 20, 4);
    fairy(b, 60, y - 97, 22, 4);
    if (v) cat(b, 76, y - 69, 0x4a3a5c, 0xf0e0d8);
    else watering(b, 67, y - 69, 0x1fb8ae, 0x4a2c3c, 0xc98a5c);
    // Tomatoes in tins, tied to sticks.
    for (const x of [41, 48]) {
      b.rect(x, y - 73, 5, 4, x > 45 ? 0x3264d2 : 0xe23c48).vline(x, y - 73, 4, C.paper).vline(x + 2, y - 86, 13, R.wood[3]);
      for (const [i, q] of [[0, 76], [3, 79], [1, 83]] as const) b.oval(x + i + 0.5, y - q, 2.2, 1.8, LEAVES[i ? 2 : 3]!).px(x + i + 1, y - q + 1, 0xff4a38);
    }
    // Below: one long window seat, blue shutters, a door with a tiled frame.
    for (const [k, x] of [7, 62].entries()) {
      b.rect(x, y - 50, 18, 27, t[2]).vline(x, y - 50, 27, t[4]);
      sash(b, x + 2, y - 48, 14, 23, 5 + k, FRAME, 2, 3, PANE);
      if (k === v) home(b, x + 2, y - 48, 14, 23);
      for (const s of [x - 5, x + 18]) {
        b.rect(s, y - 50, 5, 27, a[2]).vline(s, y - 50, 27, a[3]).vline(s + 4, y - 50, 27, a[0]);
        for (let j = 3; j < 26; j += 3) b.hline(s + 1, y - 50 + j, 3, a[1]);
      }
      b.rect(x - 3, y - 23, 24, 3, t[2]).hline(x - 3, y - 23, 24, t[4]).hline(x - 3, y - 20, 24, r[1]);
      blooms(b, x, y - 23, 18, k ? [0xf0407c, 0xffd23e] : [0xe23c48, 0xffb0c8]);
    }
    tiles(b, 33, y - 45, 24, 45, 0x2a62c8, 0xfff0d8);
    b.rect(37, y - 40, 16, 40, t[3]).rect(38, y - 39, 14, 6, 0xffdc8c, MAT.glow);
    frontDoor(b, 38, y - 2, a, 9, 'panel', 14, 29);
    b.rect(33, y - 2, 24, 2, STONE[4]);
    lantern(b, 30, y - 40);
    tiles(b, 0, y - 6, 33, 6, 0xffc42e, 0xe23c48);
    tiles(b, 57, y - 6, 31, 6, 0xffc42e, 0xe23c48);
  }),

  /** A gable that reaches out over the street like the peak of a cap. Four generations have sat under it. */
  'mi-chalet': casa(80, 140, 78, [[CREAM, JADE, BRICK], [LIME, CREAM, COBALT]], (b, [r, t, a], v) => {
    const y = b.h;
    face(b, 6, y - 84, 68, 84, r);
    // The gable, boards standing upright in it, and a roof edge as thick as a beam.
    for (let j = 0; j < 52; j++) {
      const half = Math.round((j / 52) * 38);
      for (let i = -half; i < half; i++) b.px(40 + i, y - 132 + j, (i + 80) % 5 === 0 ? r[1] : i < -half + 5 ? r[1] : r[2]);
    }
    for (let k = -1; k < 2; k += 2) for (let i = 0; i < 41; i++) {
      const [x, q] = [40 + k * i - (k < 0 ? 1 : 0), y - 138 + Math.round(i * 1.36)];
      b.rect(x, q, 1, 8, k < 0 ? TILE[3] : TILE[1]).rect(x, q, 1, 2, TILE[k < 0 ? 4 : 2]).rect(x, q + 6, 1, 3, t[k < 0 ? 3 : 1]).px(x, q + 9, r[1]);
      if (i % 6 === 3) b.rect(x, q, 1, 6, TILE[k < 0 ? 2 : 0]);
    }
    b.rect(38, y - 140, 4, 4, t[4]).rect(39, y - 124, 2, 13, t[2]);
    arched(b, 33, y - 114, 14, 18, t, FRAME, 3);
    home(b, 33, y - 114, 14, 18);
    b.rect(28, y - 95, 24, 4, a[2]).hline(28, y - 95, 24, a[4]);
    blooms(b, 28, y - 95, 24, [0xe23c48, 0xff8a9a, 0xffd23e]);
    // A gallery all across, held by struts, laundry of one colour on its rail.
    b.rect(4, y - 84, 72, 4, t[2]).hline(4, y - 84, 72, t[4]).hline(4, y - 80, 72, r[0]);
    for (const [k, x] of [12, 34, 56].entries()) {
      b.rect(x - 2, y - 76, 16, 30, t[2]).vline(x - 2, y - 76, 30, t[4]);
      sash(b, x, y - 74, 12, 28, 5 + k, FRAME, 2, 4, PANE);
      if ((k + v) % 3 === 1) home(b, x, y - 74, 12, 28);
    }
    for (const x of [5, 28, 50, 72]) b.rect(x, y - 80, 2, 34, t[3]).vline(x + 1, y - 80, 34, t[1]);
    b.rect(3, y - 60, 74, 3, t[3]).hline(3, y - 60, 74, t[4]).rect(3, y - 57, 74, 9, t[2]);
    for (let x = 5; x < 76; x += 6) b.rect(x, y - 55, 3, 5, a[2]).hline(x, y - 55, 3, a[4]).rect(x + 1, y - 53, 1, 1, t[4]);
    b.rect(2, y - 48, 76, 4, t[2]).hline(2, y - 48, 76, t[4]).hline(2, y - 44, 76, r[0]);
    for (const x of [7, 72]) b.line(x, y - 34, x < 40 ? x - 4 : x + 4, y - 44, t[1]).line(x + 1, y - 34, x < 40 ? x - 3 : x + 5, y - 44, t[3]);
    if (v) cat(b, 60, y - 60);
    else pot(b, 60, y - 60, 8, 0x3264d2);
    // Ground floor of rough stone; the door stands to one side, a bicycle leans under the window.
    courses(b, 6, y - 40, 68, 40, STONE, 5, 10);
    b.vline(73, y - 40, 40, STONE[1]);
    b.rect(12, y - 37, 18, 37, t[2]).vline(12, y - 37, 37, t[4]).rect(14, y - 35, 14, 5, 0xffdc8c, MAT.glow);
    frontDoor(b, 14, y - 2, a, 9, 'panel', 14, 28);
    b.rect(10, y - 2, 22, 2, STONE[4]);
    lantern(b, 34, y - 34);
    b.rect(43, y - 36, 24, 18, t[2]).vline(43, y - 36, 18, t[4]);
    sash(b, 45, y - 34, 20, 14, 11, FRAME, 4, 2, PANE);
    home(b, 45, y - 34, 20, 14);
    b.rect(41, y - 18, 28, 2, t[4]).hline(41, y - 16, 28, STONE[1]);
    for (const x of [46, 62]) b.ring(x + 0.5, y - 5.5, 5, 1, PLUM);
    b.line(46, y - 6, 51, y - 13, 0xe23c48).line(51, y - 13, 59, y - 13, 0xe23c48).line(59, y - 13, 54, y - 6, 0xe23c48).line(54, y - 6, 51, y - 13, 0xe23c48).line(54, y - 6, 46, y - 6, 0xe23c48).line(62, y - 6, 59, y - 16, 0xe23c48).rect(57, y - 17, 4, 1, PLUM).rect(49, y - 15, 5, 2, PLUM);
  }),
};

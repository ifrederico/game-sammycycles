import type { Atlas } from '../../Atlas.ts';
import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import type { Ramp } from '../../Palette.ts';
import { DOOR, frontDoor } from '../../BlockArt.ts';
import { PANE, TILE, rooftiles } from './Kit.ts';

/** What people come to the Mission for: the old white church and its grand neighbour, the park and the view from it. */

const ADOBE: Ramp = [0x8c6f86, 0xcdb0b4, 0xfdf0dc, 0xfff6e6, 0xfffaf0];
const STONE: Ramp = [0x86607a, 0xc79a94, 0xf2d6b0, 0xfae6c6, 0xfff4e0];
const DARK = 0x4a2f50;
const GOLD = [0x9a5a2c, 0xe8a83a, 0xffe08a] as const;

/** Round column: light on the left, shadow on the right. */
const column = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp): void => {
  b.rect(x, y, w, h, r[2]).vline(x, y, h, r[3]).vline(x + 1, y, h, r[4]).rect(x + w - Math.ceil(w / 3), y, Math.ceil(w / 3), h, r[1]);
};
const slab = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp): void => {
  b.rect(x, y, w, h, r[2]).hline(x, y, w, r[4]).hline(x, y + h - 1, w, r[1]);
};
const arch = (b: Bitmap, x: number, y: number, w: number, h: number, c: number): void => {
  const r = w / 2;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (j > r || Math.hypot(i + 0.5 - r, j + 0.5 - r) <= r) b.px(x + i, y + j, c);
};
const bell = (b: Bitmap, x: number, y: number): void => {
  b.vline(x + 2, y - 2, 2, DARK).rect(x + 1, y, 3, 2, GOLD[1]).rect(x, y + 2, 5, 3, GOLD[1]).vline(x + 1, y, 5, GOLD[2]).vline(x + 4, y + 2, 3, GOLD[0]).hline(x - 1, y + 5, 7, GOLD[0]).rect(x + 2, y + 6, 1, 1, GOLD[2]);
};

/** The adobe church: thick columns on high feet, three small bells, a red tiled roof far out over the front. */
const church = (b: Bitmap): void => {
  const r = ADOBE;
  b.rect(8, 28, 88, 76, r[2]).rect(84, 28, 12, 76, r[1]);
  b.poly([[4, 31], [52, 8], [100, 31]], r[2]).poly([[60, 12], [100, 31], [84, 31]], mix(r[2], r[1], 0.5));
  // Roof tiles along both slopes, with their shadow.
  for (let x = 0; x < 104; x++) {
    const y = Math.round(5 + Math.abs(x + 0.5 - 52) * 0.47);
    b.vline(x, y + 5, 3, r[0]);
    for (let j = 0; j < 5; j++) b.px(x, y + j, TILE[x % 4 === 3 ? 1 : j === 0 ? 4 : j < 3 ? 3 : 2]!);
  }
  b.vline(52, 0, 6, DARK).hline(50, 2, 5, DARK);
  // Under the gable: three niches with the bells, and short columns between them.
  b.rect(8, 34, 88, 21, mix(r[2], r[1], 0.35));
  for (const x of [24, 45, 66]) {
    arch(b, x, 36, 14, 19, 0x8a5a6e);
    arch(b, x + 1, 38, 12, 17, DARK);
    bell(b, x + 4, 42);
  }
  for (const x of [10, 17, 39, 60, 81, 88]) column(b, x, 35, 5, 19, r);
  slab(b, 5, 54, 94, 5, r);
  b.hline(6, 59, 92, r[0]);
  for (let x = 8; x < 96; x += 4) b.rect(x, 56, 2, 2, r[1]);
  b.rect(9, 60, 86, 44, mix(r[2], r[1], 0.85));
  // The four great columns, and the door between them.
  arch(b, 41, 68, 22, 36, r[4]);
  arch(b, 43, 70, 18, 34, 0x8a4a3c);
  b.vline(52, 71, 33, 0x4a2a34).rect(51, 88, 1, 2, GOLD[2]).rect(54, 88, 1, 2, GOLD[2]);
  for (const x of [45, 54]) for (const y of [76, 84, 92]) b.rect(x, y, 5, 6, 0xa8604a).hline(x, y, 5, 0x5a3038);
  for (const x of [12, 27, 66, 81]) {
    column(b, x, 60, 11, 28, r);
    slab(b, x - 1, 59, 13, 4, r);
    slab(b, x - 1, 85, 13, 4, r);
    column(b, x - 2, 89, 15, 15, r);
    b.hline(x - 2, 89, 15, r[4]);
  }
  b.rect(4, 101, 96, 3, STONE[1]).hline(4, 101, 96, STONE[4]);
};

/** Carved pilaster: urns, waists and shells on top of each other, as the baroque liked them. */
const carve = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp): void => {
  b.rect(x, y, w, h, r[1]);
  const shape = [0, 0, 1, 2, 2, 1, 1, 0, 0, 1];
  for (let j = 0; j < h; j++) {
    const k = j % shape.length;
    const cut = shape[k]!;
    b.hline(x + cut, y + j, w - 2 * cut, k === 0 || k === 7 ? r[4] : k === 1 || k === 9 ? r[0] : r[2]).rect(x + w - cut - 2, y + j, 2, 1, k === 0 ? r[3] : r[1]).rect(x + cut, y + j, 1, 1, r[4]);
  }
};

/** One tower of the basilica: a plain shaft, then more and more ornament up to a tiled dome. */
const tower = (b: Bitmap, x: number, top: number, w: number, foot: number): void => {
  const r = STONE;
  const c = x + w / 2;
  b.rect(x, top + 66, w, foot - top - 66, r[2]).vline(x, top + 66, foot - top - 66, r[4]).rect(x + w - 8, top + 66, 8, foot - top - 66, r[1]);
  // Belfry with an open arch, and twisted columns beside it.
  b.rect(x + 1, top + 38, w - 2, 28, r[2]).rect(x + w - 8, top + 38, 7, 28, r[1]);
  arch(b, Math.round(c - 5), top + 43, 10, 20, DARK);
  bell(b, Math.round(c - 2), top + 50);
  carve(b, x + 2, top + 41, 6, 22, r);
  carve(b, x + w - 9, top + 41, 6, 22, [r[0], r[0], r[1], r[2], r[2]]);
  slab(b, x - 2, top + 63, w + 4, 4, r);
  slab(b, x - 2, top + 36, w + 4, 4, r);
  for (const q of [x - 1, x + w - 3]) b.rect(q, top + 28, 4, 8, r[q < c ? 3 : 1]).rect(q + 1, top + 25, 2, 3, r[2]);
  // Drum and dome.
  const d = w - 12;
  b.rect(c - d / 2, top + 24, d, 12, r[2]).rect(c + d / 2 - 5, top + 24, 5, 12, r[1]).vline(c - d / 2, top + 24, 12, r[4]);
  for (const q of [-6, 0, 6]) arch(b, Math.round(c + q - 2), top + 26, 4, 9, DARK);
  slab(b, c - d / 2 - 1, top + 22, d + 2, 3, r);
  for (let j = 0; j < 12; j++) {
    const half = Math.round((d / 2) * Math.sqrt(1 - ((11 - j) / 12) ** 2));
    for (let i = -half; i < half; i++) b.px(c + i, top + 10 + j, i < -half * 0.4 ? 0x5fd0d8 : i > half * 0.45 ? 0x1c5a8a : (i + j) % 4 === 0 ? 0xffc83c : 0x2a8ab8);
  }
  b.rect(c - 2, top + 5, 4, 6, r[3]).rect(c + 1, top + 5, 1, 6, r[1]).hline(c - 3, top + 5, 6, r[4]).vline(c, top, 5, DARK).hline(c - 1, top + 2, 3, DARK);
};

/** Height of the basilica: just low enough that its domes stay in the picture. */
const FOOT = 150;

/** The basilica: two unequal towers in Spanish lace, and a front like an altar between them. */
const basilica = (b: Bitmap): void => {
  const r = STONE;
  b.rect(34, 78, 60, FOOT - 78, r[2]);
  // Curved gable.
  for (let x = 34; x < 94; x++) {
    const d = Math.abs(x + 0.5 - 64) / 30;
    const y = Math.round(58 + (d < 0.42 ? 14 * (1 - Math.sqrt(1 - (d / 0.42) ** 2)) : 14 + 8 * ((d - 0.42) / 0.58) ** 0.6));
    b.vline(x, y, 80 - y, r[2]).rect(x, y, 1, 2, r[4]).rect(x, y + 2, 1, 1, r[0]);
  }
  // Rose window over a portal that is carved from top to bottom.
  b.oval(64, 84, 13, 13, r[4]).oval(64.5, 84.5, 12, 12, r[1]).oval(64, 84, 10, 10, 0x6a3a7c);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    b.oval(64 + Math.cos(a) * 6.4, 84 + Math.sin(a) * 6.4, 2.3, 2.3, [0xffc83c, 0xf0508c, 0x5fd0e0, 0xff8a3c][k % 4]!, MAT.glow);
  }
  b.oval(64, 84, 2.6, 2.6, 0xffe6a0, MAT.glow);
  slab(b, 36, 100, 56, 5, r);
  for (const [x, f] of [[39, 0], [48, 0], [74, 1], [83, 1]] as const) carve(b, x, 105, 6, FOOT - 114, f ? [r[0], r[0], mix(r[1], r[2], 0.4), r[2], r[3]] : r);
  arch(b, 55, 107, 18, FOOT - 107, r[1]);
  arch(b, 57, 109, 14, FOOT - 109, 0x7a3a3c);
  arch(b, 59, 111, 10, 9, 0xffc878);
  b.vline(64, 121, FOOT - 121, DARK).hline(57, 121, 14, 0xb86a4a);
  tower(b, 2, 0, 34, FOOT);
  tower(b, 92, 20, 32, FOOT);
  for (const [x, y, h] of [[11, 76, 28], [101, 91, 16]] as const) {
    arch(b, x, y, 14, h, r[4]);
    arch(b, x + 2, y + 2, 10, h - 4, PANE[1]);
    b.vline(x + 7, y + 2, h - 4, r[3]).hline(x + 2, y + (h >> 1), 10, r[3]);
  }
  for (const [x, w] of [[2, 34], [92, 32]] as const) {
    slab(b, x - 2, 108, w + 4, 4, r);
    onDoor(b, x + (w >> 1) - 7);
  }
  for (let k = 0; k < 4; k++) b.rect(37 - k, FOOT - 8 + k * 2, 54 + 2 * k, 2, r[1]).hline(37 - k, FOOT - 8 + k * 2, 54 + 2 * k, r[4]);
};
const onDoor = (b: Bitmap, x: number): void => {
  b.rect(x - 2, FOOT - 33, 18, 33, STONE[3]).vline(x + 15, FOOT - 33, 33, STONE[1]);
  frontDoor(b, x, FOOT, DOOR.wood, 1, 'panel', 14, 31);
};

/** The garden between them: a white wall, roses, cypresses that are older than the street. */
const garden = (b: Bitmap): void => {
  for (const [x, top, half] of [[12, 14, 8], [44, 0, 10], [28, 26, 8]] as const) {
    for (let y = top; y < 96; y++) {
      const w = half * Math.min(1, ((y - top) / 60) ** 0.6 + 0.08) * (1 - 0.1 * (Math.floor(y / 5) % 2));
      for (let i = Math.floor(-w); i < w; i++) b.px(x + i, y, i < -w * 0.35 ? 0x5a9a5e : i > w * 0.4 ? 0x2c4c50 : 0x3c7054);
    }
  }
  b.rect(0, 74, 56, 24, ADOBE[2]).rect(0, 97, 56, 3, ADOBE[1]);
  rooftiles(b, 0, 71, 56, 4);
  arch(b, 21, 80, 14, 20, 0x8a5a6e);
  for (let x = 22; x < 35; x += 3) b.vline(x, 84, 16, DARK);
  for (let i = 0; i < 26; i++) {
    const x = (i * 11) % 54;
    if (x > 17 && x < 36) continue;
    const y = 84 + ((i * 7) % 11);
    b.rect(x, y, 4, 4, 0x3c8a54).rect(x + 1, y, 2, 2, i % 3 ? 0xf0407c : 0xfff0d8);
  }
};

/** Grass for the park, cut into whatever shape the hill has: sun on top, mown in broad stripes. */
const grass = (b: Bitmap): void => {
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      const stripe = Math.floor((x + y * 1.6) / 24) % 2;
      const c = y < 2 ? 0xd8e878 : y < 5 ? 0xa8cc58 : mix(stripe ? 0x7ab850 : 0x8cc658, 0x2a7a5a, Math.floor((y / b.h) * 6) / 9);
      b.px(x, y, c);
    }
  }
  for (let i = 0; i < 40; i++) {
    const x = (i * 37) % (b.w - 3);
    const y = 9 + ((i * i * 17 + i * 29) % (b.h - 14));
    b.hline(x, y, 3, mix(b.get(x, y), 0xe8f090, 0.45));
    if (i % 5 === 0) b.rect(x + 1, y - 1, 1, 1, i % 2 ? 0xfff6e2 : 0xffd23e);
  }
};

/** Downtown, as you see it from up here with the sun in its windows. */
const downtown = (b: Bitmap): void => {
  const h = b.h;
  const block = (x: number, w: number, tall: number, c: number, k: number): void => {
    const lit = mix(c, 0xffc890, 0.55);
    b.rect(x, h - tall, w, tall, c).rect(x, h - tall, Math.round(w * 0.55), tall, lit).hline(x, h - tall, w, 0xfff0c8);
    for (let y = h - tall + 4; y < h - 4; y += 5) for (let i = 2; i < w - 2; i += 4) if ((i * 7 + y * 3 + k) % 5) b.rect(x + i, y, 2, 3, (i * 3 + y + k) % 7 === 0 ? 0xffe6a0 : i < w * 0.55 ? 0xe88a6a : 0x6a5a98, (i * 3 + y + k) % 7 === 0 ? MAT.glow : MAT.solid);
  };
  block(4, 22, 50, 0x8a6aa0, 1);
  block(30, 18, 72, 0x7a5c9a, 2);
  block(112, 26, 58, 0x8a6aa0, 3);
  block(142, 20, 78, 0x7a5c9a, 4);
  block(166, 24, 46, 0x9a74a4, 5);
  // The pyramid.
  for (let y = 0; y < 112; y++) {
    const half = 1 + (y / 112) * 13;
    for (let i = Math.floor(-half); i < half; i++) b.px(64 + i, h - 112 + y, y % 5 === 3 && y > 26 ? (i < 0 ? 0xe8a080 : 0x8a6aa0) : i < 1 ? 0xffe8c8 : 0xb890b0);
  }
  // The tall one with the round top.
  for (let y = 0; y < 122; y++) {
    const half = y < 26 ? 11 * Math.sqrt(1 - ((26 - y) / 26) ** 2) : 11;
    for (let i = Math.floor(-half); i < half; i++) b.px(96 + i, h - 122 + y, i < -3 ? (y % 4 === 3 ? 0xf09a6a : 0xffc08a) : y % 4 === 3 ? 0x6a5a98 : 0x8a78b8);
  }
};

type Sitter = readonly [x: number, y: number, hair: number, skin: number, top: number, flip: 1 | -1, long?: boolean];
/** Sitting in the grass with their legs stretched out: round heads, one colour each. */
const people = (b: Bitmap, who: readonly Sitter[]): void => {
  for (const [x, y, hair, skin, top, f, long] of who) {
    const X = (v: number, w: number): number => (f > 0 ? x + v : x - v - w);
    b.rect(X(1, 13), y + 15, 13, 3, 0x46589a).rect(X(13, 3), y + 13, 3, 5, 0xfff0d8);
    b.poly([[X(-3, 0), y + 18], [X(-3, 0), y + 10], [X(0, 0), y + 8], [X(4, 0), y + 8], [X(6, 0), y + 12], [X(5, 0), y + 18]], top);
    b.rect(X(4, 6), y + 12, 6, 2, skin);
    b.oval(X(1, 0), y + 4, 5, 4.8, hair).oval(X(2.4, 0), y + 5, 3.7, 3.7, skin).rect(X(-3, 8), y, 8, 2, hair);
    if (long) b.rect(X(-4, 3), y + 4, 3, 8, hair);
    b.rect(X(1, 1), y + 4, 1, 2, 0x141a30).rect(X(4, 1), y + 4, 1, 2, 0x141a30).rect(X(2, 2), y + 7, 2, 1, mix(skin, 0x6a2030, 0.6));
  }
};
const blanket = (b: Bitmap, a: number, z: number): void => {
  b.poly([[4, 21], [46, 21], [50, 27], [0, 27]], a);
  for (let x = 6; x < 46; x += 8) b.poly([[x, 21], [x + 3, 21], [x + 2, 27], [x - 1, 27]], z);
  b.hline(0, 27, 50, mix(a, 0x2a1c48, 0.4));
};

/** Whatever stands on the grass keeps a dark line, but a soft one: it is far from the road. */
const EDGE = 0x3a3058;

export const drawSights = (atlas: Atlas): void => {
  const add = (name: string, w: number, h: number, draw: (b: Bitmap) => void): void => {
    const b = new Bitmap(w, h);
    draw(b);
    atlas.add(name, b);
  };
  add('mi-church', 104, 104, church);
  add('mi-basilica', 126, FOOT, basilica);
  add('mi-garden', 56, 100, garden);
  add('mi-grass', 128, 120, grass);
  add('mi-downtown', 192, 124, downtown);
  add('mi-picnic-0', 52, 30, (b) => {
    blanket(b, 0xf0407c, 0xffd23e);
    people(b, [[9, 4, 0x3a2433, 0xc98a5c, 0x1fb8ae, 1, true], [43, 4, 0x7a4a3c, 0xe3a877, 0xffc42e, -1]]);
    b.rect(23, 16, 7, 5, 0xa8704f).hline(23, 16, 7, 0xe0b36a);
    b.outline(EDGE);
  });
  add('mi-picnic-1', 52, 30, (b) => {
    blanket(b, 0x3264d2, 0xfff0d8);
    people(b, [[9, 4, 0xd98a3d, 0xf0b08c, 0x8a4cb8, 1, true], [43, 4, 0x2c2440, 0xa0674a, 0xff8a3c, -1]]);
    // One of them reads aloud from a book.
    b.rect(29, 11, 5, 6, 0xe04a3c).rect(30, 11, 4, 5, 0xfff3d9).rect(33, 15, 2, 2, 0xa0674a);
    b.outline(EDGE);
  });
  add('mi-picnic-2', 52, 30, (b) => {
    blanket(b, 0xffc42e, 0xfff0d8);
    people(b, [[9, 4, 0xd8d0dc, 0x8a5a40, 0xe04a6c, 1], [43, 4, 0x2c2440, 0xd89a6c, 0x3f9a5c, -1, true]]);
    // Half a melon, and the slice that is missing.
    b.poly([[21, 15], [31, 15], [29, 20], [23, 20]], 0x3f8a4c).hline(21, 15, 10, 0xf0e0b8).rect(23, 16, 6, 2, 0xf0485c).rect(17, 13, 4, 2, 0xf0485c).hline(17, 15, 4, 0x3f8a4c);
    b.outline(EDGE);
  });
};

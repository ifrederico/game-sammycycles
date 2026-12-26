import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { BIG, textWidth } from '../../Font.ts';
import { C, type Ramp } from '../../Palette.ts';
import { DOOR, bust, down, flecks, frontDoor, label, ledge, panel, sash } from '../../BlockArt.ts';
import type { Draw, Front, House } from '../Pack.ts';
import { BRICK, COBALT, CREAM, MANGO, MARIGOLD, PANE, PINK, TILE, TURQUOISE, VIOLET, arched, bay, casement, corbel, cornice, onto, paint, rooftiles, tiles } from './Kit.ts';
import { DOORS, MURALS } from './Murals.ts';
import { SLIM, WIDE, entry } from './Shops.ts';

/** Whole houses of the Mission. Every coat of paint also has another shop, so that the street does not repeat itself. */

const BLUE: Ramp = [0x1c2a6a, 0x2a4aa8, 0x3a6ad8, 0x6a9af0, 0xb0d0ff];
const IRON: Ramp = [0x1d2440, 0x262e4b, 0x323d5c, 0x4b5a80, 0x7486a6];

interface Coat { readonly r: Ramp; readonly t: Ramp; readonly shop: Draw; readonly door?: Ramp }

/** Two storeys of bay windows over a shop: the house this street is made of. */
const BAYS: readonly Coat[] = [
  { r: TURQUOISE, t: CREAM, shop: WIDE.taqueria! },
  { r: MARIGOLD, t: [0x7a2c4c, 0xb8385c, 0xf0f0dc, 0xfff6e2, 0xffffee], shop: WIDE.flores! },
  { r: PINK, t: CREAM, shop: WIDE.lavanderia! },
  { r: COBALT, t: [0x9a6a3a, 0xd8963a, 0xffd25a, 0xffe08a, 0xfff0b8], shop: WIDE.panaderia! },
  { r: BRICK, t: CREAM, shop: WIDE.ferreteria! },
];
const bays = (b: Bitmap, coat: number): void => {
  const { r, t, shop } = BAYS[coat]!;
  b.rect(0, 0, 72, 132, r[2]);
  cornice(b, 0, 14, r, t);
  for (const [f, y] of [16, 50].entries()) for (const [k, x] of [5, 39].entries()) bay(b, x, y, 28, 33, r, t, r === COBALT ? BLUE[0] : 0x3a4a80, 4 + f * 2 + k, (f + k + coat) % 2 ? t[3] : -1);
  b.rect(34, 18, 4, 66, r[2]).shade(35, 18, 2, 66, 0.84);
  onto(b, 0, 84, 72, 48, shop);
  for (const x of [5, 39]) corbel(b, x, 82, 28, t, r);
  b.vline(0, 14, 70, r[3]).vline(71, 14, 70, r[1]);
};

/** Mission revival: a curved gable with a red tile rim over three arches. */
const ARCHES: readonly Coat[] = [
  { r: MANGO, t: CREAM, shop: WIDE.frutas! },
  { r: CREAM, t: [0x1c5a6a, 0x1f8a90, 0x2fb8b0, 0x6ad8c8, 0xb8f0e0], shop: WIDE.pinatas! },
  { r: PINK, t: CREAM, shop: WIDE.taqueria! },
  { r: TURQUOISE, t: CREAM, shop: WIDE.panaderia! },
];
const arches = (b: Bitmap, coat: number): void => {
  const { r, t, shop } = ARCHES[coat]!;
  const line = (x: number): number => {
    // Shoulders, a step, and a round crown.
    const d = Math.abs(x + 0.5 - 36);
    if (d < 13) return Math.round(3 + 11 - Math.sqrt(Math.max(0, 169 - d * d)) * 0.86);
    if (d < 17) return 16;
    if (d < 30) return Math.round(28 - Math.sqrt(Math.max(0, 169 - (30 - d) ** 2)) * 0.86) + 2 < 17 ? 17 : Math.round(17 + ((d - 17) / 13) ** 2 * 11);
    return 28;
  };
  for (let x = 0; x < 72; x++) {
    const y = line(x);
    b.vline(x, y, 116 - y, r[2]);
    b.vline(x, y + 3, 1, r[1]);
    b.rect(x, y, 1, 3, TILE[x % 4 === 3 ? 1 : 3]).px(x, y, TILE[x % 4 === 3 ? 2 : 4]);
  }
  // The little round window up there, in a wreath.
  b.oval(36, 21, 7, 7, t[2]).oval(36, 21, 5.5, 5.5, t[1]).oval(36, 21, 4.5, 4.5, PANE[1], MAT.window + 9).hline(32, 21, 9, t[3]).vline(36, 17, 9, t[3]);
  b.rect(0, 32, 72, 2, t[3]).hline(0, 34, 72, r[1]);
  for (const [k, x] of [7, 28, 49].entries()) arched(b, x, 39, 16, 25, t, 0x3a4a80, 4 + k);
  // One long balcony, plants on it.
  for (let x = 4; x < 69; x += 3) b.vline(x, 57, 7, IRON[1]);
  b.hline(3, 56, 66, IRON[3]).rect(2, 64, 68, 3, t[2]).hline(2, 64, 68, t[4]).hline(2, 67, 68, r[1]);
  for (const [x, c] of [[8, 0xf0407c], [30, 0xe23c48], [52, 0xff8a3c]] as const) {
    b.rect(x, 60, 13, 4, TILE[2]).hline(x, 60, 13, TILE[4]);
    for (let i = 0; i < 13; i++) b.vline(x + i, 57 - ((i * 5) % 3), 3 + ((i * 5) % 3), 0x2f8a4e);
    for (let i = 0; i < 4; i++) b.rect(x + 1 + i * 3, 55 + (i % 2) * 2, 2, 2, c);
  }
  rooftiles(b, 0, 69, 72, 4);
  onto(b, 0, 74, 72, 48, shop);
};

/** The old picture palace: a fan over the door, bulbs round the marquee and a word that is read from three blocks away. */
const HALLS = [
  { r: PINK, t: CREAM, s: VIOLET, neon: 0xffe06a, word: 'CINE', line: 'HOY BAILE' },
  { r: COBALT, t: [0x9a6a3a, 0xd8963a, 0xffd25a, 0xffe08a, 0xfff0b8] as Ramp, s: BRICK, neon: 0x8af0ff, word: 'TEATRO', line: 'MARIACHI 8PM' },
  { r: TURQUOISE, t: CREAM, s: paint(0xe03a5c), neon: 0xffd23e, word: 'SALSA', line: 'BAILE 9PM' },
] as const;
const hall = (b: Bitmap, coat: number): void => {
  const { r, t, s, neon, word, line } = HALLS[coat]!;
  b.rect(0, 26, 96, 124, r[2]);
  // Stepped parapet with fins.
  for (const [k, [x, y]] of [[0, 26], [8, 22], [18, 16], [30, 10]].entries()) b.rect(x!, y!, 96 - 2 * x!, 90, k % 2 ? mix(r[2], r[3], 0.5) : r[2]).hline(x!, y!, 96 - 2 * x!, t[4]).hline(x!, y! + 1, 96 - 2 * x!, t[2]).vline(95 - x!, y! + 2, 80, r[1]);
  for (const x of [22, 27, 34, 39, 56, 61, 68, 73]) b.rect(x, 26, 2, 56, t[3]).vline(x + 2, 26, 56, r[1]);
  // Tall windows in the wings, a sunburst in the middle.
  for (const [k, x] of [7, 77].entries()) {
    b.rect(x - 1, 35, 14, 46, t[2]);
    sash(b, x, 36, 12, 44, 4 + k, 0x3a4a80, 2, 5, PANE);
  }
  // Marquee: a light box with a row of bulbs above and below.
  const y = 88;
  b.rect(5, y, 86, 18, s[2]).hline(5, y, 86, s[4]).hline(5, y + 17, 86, s[0]).rect(8, y + 4, 80, 10, 0xf6d49a, MAT.glow);
  label(b, 8, y + 5, 80, line, 0x5c1840, BIG);
  for (let x = 7; x < 90; x += 4) b.rect(x, y + 1, 2, 2, 0xffe06a, MAT.neon + 16 + ((x >> 2) & 3)).rect(x, y + 15, 2, 2, 0xffe06a, MAT.neon + 16 + ((x >> 2) & 3));
  // Foyer: posters, glass doors, the ticket window.
  b.rect(0, 106, 96, 44, r[1]);
  b.rect(8, 106, 80, 3, 0xffe2a0, MAT.glow);
  for (const [k, x] of [26, 57].entries()) frontDoor(b, x, 150, DOOR.wine, 1 + k, 'glass', 13, 32);
  b.rect(41, 114, 14, 36, t[2]).rect(43, 118, 10, 14, 0xffd98e, MAT.glow);
  bust(b, 48, 132, 12, { shirt: 0xe23c48, hair: 0x3a2433, skin: [0xa8704f, 0x7f4f40, 0xb45c50] });
  b.hline(42, 133, 12, t[4]).rect(41, 114, 2, 19, t[2]).rect(53, 114, 2, 19, t[2]);
  tiles(b, 41, 138, 14, 12, 0x2a62c8, 0xffd23e);
  for (const [k, x] of [5, 75].entries()) onto(b, x, 114, 16, 28, (p) => {
    p.rect(0, 0, 16, 28, t[3]);
    onto(p, 2, 2, 12, 24, (q) => q.rect(0, 0, 12, 24, k ? 0xffb52e : 0x1fa8b8).oval(6, 9, 4.5, 4.5, k ? 0xe23c48 : 0xffd23e).poly([[1, 24], [6, 11], [11, 24]], k ? 0x7a2a7c : 0xf0407c));
  });
  tiles(b, 0, 143, 26, 7, s[2], 0xffd23e);
  tiles(b, 70, 143, 26, 7, s[2], 0xffd23e);
  // The blade.
  const tall = word.length * 9 + 12;
  onto(b, 39, 88 - Math.max(tall, 62), 18, Math.max(tall, 62) + 3, (q) => {
    const h = q.h;
    q.rect(0, 5, 18, h - 5, s[2]).vline(0, 5, h - 5, s[4]).vline(17, 5, h - 5, s[0]).oval(9, 6, 9, 6, s[2]).rect(3, 7, 12, h - 11, s[0]);
    for (let j = 8; j < h - 4; j += 4) q.rect(1, j, 1, 2, 0xffe06a, MAT.neon + 16 + ((j >> 2) & 3)).rect(16, j, 1, 2, 0xffe06a, MAT.neon + 16 + ((j >> 2) & 3));
    down(q, 9 + Math.max(0, (62 - tall) >> 1), word, neon, 3);
  });
};

/** Three storeys of painted brick, and letters on the roof. */
const BLOCKS = [
  { r: BRICK, t: CREAM, sign: 'HOTEL', c: 0xff6a5c, shop: SLIM.cafe!, door: DOOR.green },
  { r: MARIGOLD, t: [0x1c5a6a, 0x1f8a90, 0x2fb8b0, 0x6ad8c8, 0xb8f0e0] as Ramp, sign: 'MUSICA', c: 0x6af0ff, shop: SLIM.discos!, door: DOOR.blue },
  { r: VIOLET, t: CREAM, sign: 'MUEBLES', c: 0xffd23e, shop: SLIM.helados!, door: DOOR.mustard },
] as const;
const block = (b: Bitmap, coat: number): void => {
  const { r, t, sign, c, shop, door } = BLOCKS[coat]!;
  const top = 24;
  // Letters on a scaffold.
  const word = new Bitmap(84, 7);
  label(word, 0, 0, 84, sign, c, BIG, MAT.neon + 4);
  for (const x of [14, 34, 60, 80]) b.vline(x, 3, 21, IRON[2]).line(x, 23, x + 7, 12, IRON[1]);
  const wide = textWidth(BIG, sign) * 2 + 8;
  b.rect(48 - (wide >> 1), 1, wide, 19, 0x33265c).hline(48 - (wide >> 1), 1, wide, 0x6a5a98).hline(48 - (wide >> 1), 19, wide, 0x1f1840);
  for (let j = 0; j < 7; j++) for (let i = 0; i < 42; i++) if (word.mat(21 + i, j)) b.rect(6 + i * 2, 4 + j * 2, 2, 2, j > 4 ? mix(c, 0xf0407c, 0.25) : c, MAT.neon + 4);
  b.rect(0, top, 96, 126, r[2]);
  cornice(b, top, 12, r, t);
  flecks(b, 5 + coat, 16, r, 0, 38, 96, 100);
  for (const [f, y] of [42, 74].entries()) {
    for (const [k, x] of [7, 42, 77].entries()) {
      if (k === 1) {
        bay(b, 34, y - 4, 28, 32, r, t, 0x3a4a80, 6 + f, f ? t[3] : -1);
        continue;
      }
      casement(b, x, y + 2, 12, 20, r, t, 0x3a4a80, 8 + f * 2 + (k >> 1));
    }
  }
  onto(b, 0, 102, 24, 48, entry(r, t, door, '24'));
  onto(b, 24, 102, 48, 48, shop);
  onto(b, 72, 102, 24, 48, (q) => {
    // The mural on the last bit of wall.
    q.rect(0, 0, 24, 48, r[2]).hline(0, 0, 24, t[4]).hline(0, 1, 24, t[2]).hline(0, 2, 24, r[1]);
    onto(q, 2, 10, 20, 30, (p) => onto(p, -6, 0, 32, 30, DOORS[(coat + 1) % 4]!));
    b.vline(95, 38, 112, r[1]);
  });
  corbel(b, 34, 100, 28, t, r);
};

/** A corner of the thirties: rounded glass, speed lines and a fin. */
const DECOS: readonly Coat[] = [
  { r: TURQUOISE, t: [0x8a3a5c, 0xd84a7c, 0xff7aa8, 0xffa0c0, 0xffd0dc], shop: WIDE.frutas! },
  { r: PINK, t: [0x1c5a7a, 0x1f8aa0, 0x2fb8c8, 0x7ae0e0, 0xc0f8f0], shop: WIDE.pinatas! },
  { r: MANGO, t: [0x2a3a8a, 0x2a4ab8, 0x3264d2, 0x6a9af0, 0xb0d0ff], shop: WIDE.ferreteria! },
  { r: CREAM, t: [0x8a2a3c, 0xb83a3c, 0xe04a3c, 0xf07a5c, 0xffb090], shop: WIDE.flores! },
];
const deco = (b: Bitmap, coat: number): void => {
  const { r, t, shop } = DECOS[coat]!;
  b.rect(0, 20, 72, 92, r[2]).hline(0, 20, 72, r[4]).hline(0, 21, 72, r[3]);
  // The fin rises in three steps.
  for (const [x, y, w] of [[22, 12, 28], [26, 5, 20], [31, 0, 10]] as const) b.rect(x, y, w, 64 - y, mix(r[2], r[3], 0.6)).vline(x, y, 60 - y, r[4]).vline(x + w - 1, y, 60 - y, r[1]).hline(x, y, w, r[4]);
  b.rect(34, 3, 4, 56, t[2]).vline(34, 3, 56, t[4]).vline(37, 3, 56, t[1]);
  for (const y of [25, 28, 31]) b.hline(0, y, 24, t[2]).hline(0, y + 1, 24, r[1]).hline(48, y, 24, t[2]).hline(48, y + 1, 24, r[1]);
  for (const [k, x] of [3, 47].entries()) {
    b.rect(x, 36, 22, 21, t[2]).hline(x, 36, 22, t[4]);
    sash(b, x + 1, 37, 20, 19, 4 + k, t[0], 3, 4, PANE);
    b.rect(k ? x + 21 : x, 36, 1, 2, r[2]).rect(k ? x + 21 : x, 55, 1, 2, r[2]);
    b.hline(x - 1, 57, 24, r[4]).hline(x, 58, 24, r[1]);
  }
  for (const y of [40, 45, 50]) b.rect(28, y, 4, 3, t[1]).rect(40, y, 4, 3, t[1]);
  onto(b, 0, 64, 72, 48, shop);
  b.vline(71, 22, 42, r[1]);
};

/** A blind side wall, painted from the roof to the pavement. */
const wall = (b: Bitmap, coat: number): void => {
  const r = CREAM;
  b.rect(0, 0, 96, 122, r[2]).hline(0, 0, 96, TILE[4]).rect(0, 1, 96, 3, TILE[2]).hline(0, 4, 96, r[0]);
  onto(b, 0, 5, 96, 113, MURALS[coat]!);
  b.rect(0, 118, 96, 4, r[1]).hline(0, 118, 96, r[3]);
};

/** A narrow house with one great bay window. Its garage door is the neighbour's canvas. */
const FLATS: readonly Coat[] = [
  { r: MARIGOLD, t: CREAM, shop: DOORS[0]!, door: DOOR.wine },
  { r: BRICK, t: CREAM, shop: DOORS[1]!, door: DOOR.green },
  { r: COBALT, t: CREAM, shop: DOORS[2]!, door: DOOR.mustard },
  { r: PINK, t: CREAM, shop: DOORS[3]!, door: DOOR.blue },
];
const flat = (b: Bitmap, coat: number): void => {
  const { r, t, shop, door = DOOR.wood } = FLATS[coat]!;
  b.rect(0, 6, 60, 126, r[2]);
  // Pent roof of tiles between two stubby piers.
  b.rect(0, 4, 5, 16, r[3]).rect(55, 4, 5, 16, r[2]).hline(0, 3, 5, t[4]).hline(55, 3, 5, t[4]);
  rooftiles(b, 5, 6, 50, 9);
  b.rect(0, 17, 60, 2, t[3]).hline(0, 19, 60, r[1]);
  for (const [f, y] of [21, 53].entries()) {
    bay(b, 4, y, 34, 32, r, t, 0x3a4a80, 4 + f, f ? -1 : t[3]);
    casement(b, 45, y + 6, 9, 17, r, t, 0x3a4a80, 6 + f);
  }
  corbel(b, 4, 84, 34, t, r);
  b.rect(0, 90, 60, 2, t[3]).hline(0, 92, 60, r[1]);
  b.rect(2, 97, 36, 35, t[2]).vline(37, 98, 34, t[1]).hline(2, 97, 36, t[4]);
  onto(b, 4, 100, 32, 32, shop);
  for (const y of [107, 115, 123]) b.shade(4, y, 32, 1, 0.8);
  b.rect(42, 97, 16, 29, t[3]).vline(57, 97, 29, t[1]);
  frontDoor(b, 43, 126, door, 2, 'panel', 14, 27);
  for (const [k, y] of [126, 128, 130].entries()) b.rect(41 - k, y, 18 + k, 2, t[1]).hline(41 - k, y, 18 + k, t[4]);
  b.vline(59, 20, 112, r[1]).vline(0, 20, 112, r[3]);
};

/** What the shops are called on the ground floors, so that none of them has a twin in sight. */
const NAMES = new Map([...Object.entries(WIDE), ...Object.entries(SLIM), ...DOORS.map((d, i) => [`door-${i}`, d] as const)].map(([n, d]) => [d, `mi-${n}`]));

const house = (w: number, h: number, eaves: number, coats: readonly { r: Ramp; shop?: Draw }[], draw: (b: Bitmap, coat: number) => void): House => (
  { w, h, eaves, walls: coats.map((c) => c.r[2]), shops: coats.map((c) => (c.shop && NAMES.get(c.shop)) ?? ''), draw });

export const HOUSES: Readonly<Record<string, House>> = {
  'mi-bays': house(72, 132, 130, BAYS, bays),
  'mi-arches': house(72, 122, 92, ARCHES, arches),
  'mi-hall': house(96, 150, 122, HALLS, hall),
  'mi-block': house(96, 150, 124, BLOCKS, block),
  'mi-deco': house(72, 112, 90, DECOS, deco),
  'mi-wall': { w: 96, h: 122, eaves: 120, walls: [0xd63a74, 0xffb52e, 0x3a4ab4, 0x17a2a6], shops: ['mi-mural-0', 'mi-mural-1', 'mi-mural-2', 'mi-mural-3'], draw: wall },
  'mi-flat': house(60, 132, 126, FLATS, flat),
};

/** Long stucco fronts with shops in them. */
const row = (r: Ramp, t: Ramp, frame: number): Front => {
  const window = (v: number): Draw => (b) => {
    b.rect(0, 0, 24, 36, r[2]);
    if (v === 2) {
      panel(b, 5, 8, 14, 20, [r[0], r[1], mix(r[2], r[1], 0.4), r[2], r[3]]);
      b.oval(12, 18, 4, 4, t[2]).oval(12, 18, 2, 2, r[1]);
    } else {
      casement(b, 6, 8, 12, 19, r, t, frame, v);
      if (v === 1) for (let j = 0; j < 9; j++) for (let i = 1; i < 11; i++) if (b.mat(6 + i, 9 + j) < MAT.neon) b.px(6 + i, 9 + j, i % 3 ? t[3] : t[1], b.mat(6 + i, 9 + j));
    }
    ledge(b, 0, 33, 24, 2, t, r[1]);
  };
  const ground = (b: Bitmap): void => {
    b.rect(0, 0, b.w, 48, r[2]).hline(0, 0, b.w, t[4]).hline(0, 1, b.w, t[2]).hline(0, 2, b.w, r[1]);
    tiles(b, 0, 41, b.w, 7, C.cream, t[1]);
  };
  const painted = (k: number): Draw => (b) => {
    ground(b);
    b.rect(7, 7, 34, 34, t[2]).vline(40, 7, 34, t[1]);
    onto(b, 8, 8, 32, 32, DOORS[k]!);
  };
  return {
    wall: r, bays: [window(0), window(1), window(2)], mix: [0, 0, 1, 2], floors: [1, 2],
    top: { h: 14, draw: (b) => cornice(b, 0, 14, r, t) },
    bases: [
      [24, entry(r, t, DOOR.green, '30')],
      [48, painted(r === COBALT ? 0 : 2)],
      [48, painted(r === COBALT ? 3 : 1)],
      [24, (b) => {
        ground(b);
        casement(b, 6, 12, 12, 24, r, t, frame, 3);
        for (let x = 7; x < 18; x += 3) b.vline(x, 12, 24, IRON[2]);
      }],
    ],
  };
};
export const FRONTS: Readonly<Record<string, Front>> = {
  'mi-row': row(COBALT, CREAM, 0x1c2a6a),
  'mi-row2': row(BRICK, CREAM, 0x3a4a80),
};

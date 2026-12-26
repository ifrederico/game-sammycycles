import { Bitmap, mix } from '../../Bitmap.ts';
import { TINY } from '../../Font.ts';
import { C, type Ramp } from '../../Palette.ts';
import { CHASE, DEEP, GLOW, LAMP, WARM, band, bulbs, door, neon, pane, sayDown, sayIn, shop, tone, wall, without, type Draw } from './Kit.ts';
import { brush, cab, cup, dumpling, goose, moon, pigeon, slice } from './Signs.ts';

/**
 * The square at dusk. The houses behind the signs are nearly dark, and between two signs there is always a dark gap: that is what makes
 * them shine. One idea per front, as tall as five storeys, and small ones above and below it.
 */

const NIGHT: Ramp = [0x1c1c3e, 0x2c2b56, 0x423f74, 0x5b5690, 0x8f86b8];
const DUSK: Ramp = [0x2c1f44, 0x4a2f5c, 0x6e4574, 0x8f5e88, 0xc890a8];
const BLUE: Ramp = [0x16233f, 0x223a5e, 0x345680, 0x4f789c, 0x8fb2c4];
const INK = 0x1d1a3a;

/** The dark house itself, with slim lit windows. */
const tower = (b: Bitmap, y: number, r: Ramp, id: number, x = 0, w = b.w): void => {
  wall(b, x, y, w, b.h - y, r, 6);
  b.rect(x, y, w, 5, r[4]).rect(x, y + 5, w, 3, r[1]);
  let n = id;
  for (let j = y + 18; j < b.h - 70; j += 27) for (let i = x + 9; i < x + w - 14; i += 18) {
    n = (n * 5 + 3) % 29;
    pane(b, i, j, 10, 17, n, { frame: r[1], rows: 1, glass: n % 5 === 0 ? WARM : DEEP });
  }
};

/** A sign: dark box, bright field, a line of neon all round. */
const field = (b: Bitmap, x: number, y: number, w: number, h: number, c: number, edge: number, group: number): void => {
  b.shade(x, y + h + 3, w, 5, 0.6);
  b.rect(x - 4, y - 4, w + 8, h + 8, INK).rect(x - 4, y - 4, w + 8, 1, 0x5b5690);
  b.rect(x, y, w, h, c, GLOW);
  b.rect(x - 2, y - 2, w + 4, 2, edge, neon(group)).rect(x - 2, y + h, w + 4, 2, edge, neon(group)).rect(x - 2, y, 2, h, edge, neon(group)).rect(x + w, y, 2, h, edge, neon(group));
};
/** Broad rays from a point, two tones. */
const rays = (b: Bitmap, x: number, y: number, w: number, h: number, cx: number, cy: number, a: number, c: number, n: number): void => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const t = Math.floor((Math.atan2(y + j - cy, x + i - cx) / Math.PI + 1) * n);
    b.px(x + i, y + j, t % 2 ? a : c, GLOW);
  }
};
/** Words that run round a house. */
const ticker = (b: Bitmap, y: number, text: string, c: number): void => {
  b.rect(0, y, b.w, 18, INK).rect(0, y, b.w, 1, 0x5b5690).rect(0, y + 17, b.w, 1, 0x5b5690);
  sayIn(b, 0, b.w, y + 2, text, c, 1, 2, GLOW);
};
/** Street level: everything open, everything lit. */
const ground = (b: Bitmap, kind: 'shop' | 'foyer' | 'stairs', c: Ramp, seed: number, goods: readonly number[] = [0xef709d, 0xf6be38, 0x68d3d5]): void => {
  const { w, h } = b;
  b.rect(0, h - 52, w, 52, c[0]).rect(0, h - 52, w, 5, c[3]).rect(0, h - 47, w, 2, INK);
  if (kind === 'shop') {
    shop(b, 6, h - 42, w - 40, 36, seed, goods, c, 2);
    door(b, w - 26, h - 42, 18, 42, c, c);
  } else {
    for (let x = (w - Math.floor((w - 6) / 27) * 27 + 6) >> 1; x + 21 < w; x += 27) b.rect(x, h - 42, 21, 42, 0xffc56a, GLOW).rect(x, h - 42, 21, 9, 0xffe9ab, GLOW).rect(x + 9, h - 42, 3, 42, c[1]).rect(x + 6, h - 24, 2, 7, c[2]).rect(x + 13, h - 24, 2, 7, c[2]);
    if (kind === 'stairs') for (let j = 0; j < 4; j++) b.rect(0, h - 16 + j * 4, w, 2, 0xef6a4c, GLOW).rect(0, h - 14 + j * 4, w, 2, 0x8c2f4c);
  }
};

export const SQUARE: Readonly<Record<string, readonly [w: number, h: number, draw: Draw]>> = {
  'sq-koffee': without(132, 420, [[43, 27]], (b) => {
    tower(b, 30, DUSK, 3);
    b.rect(14, 24, 104, 8, INK);
    for (let x = 18; x < 116; x += 14) b.rect(x, 26, 2, 14, INK);
    b.rect(12, 0, 108, 26, INK);
    sayIn(b, 0, 132, 4, 'KAT', 0xffa04a, 4, 3, neon(1));
    field(b, 12, 92, 108, 176, 0x5a2430, 0xffa04a, 1);
    b.rect(12, 92, 108, 50, 0x7a3040, GLOW).rect(12, 236, 108, 32, 0xf6be38, GLOW);
    cup(brush(b, 64, 176, 1.42), 0);
    sayIn(b, 12, 108, 243, 'KOFFEE', 0x5a2430, 2, 3, GLOW);
    b.rect(8, 288, 116, 60, INK);
    rays(b, 11, 291, 110, 54, 66, 345, 0x2a9aa8, 0x3fc7c9, 12);
    sayIn(b, 11, 110, 302, 'HOT', C.paper, 4, 4, GLOW);
    ground(b, 'shop', tone(0x8c4a3c), 3, [0xc9743c, 0xf6d8a4, 0x7a3a34]);
  }),
  'sq-cab': without(156, 372, [[286, 28]], (b) => {
    tower(b, 22, NIGHT, 11);
    field(b, 12, 48, 132, 150, 0x6a3a9a, 0xffe25a, 2);
    b.oval(78, 116, 52, 52, 0xef709d, GLOW).oval(78, 116, 44, 44, 0xf79a6e, GLOW);
    b.rect(12, 160, 132, 38, 0x3a2768, GLOW);
    cab(brush(b, 78, 138, 1.42), 0);
    for (let x = 16; x < 142; x += 20) b.rect(x, 184, 11, 4, 0xffe25a, GLOW);
    b.rect(8, 214, 140, 62, 0xf6be38, GLOW).rect(8, 214, 140, 2, 0xffe9ab, GLOW).rect(8, 274, 140, 2, 0xb0702c);
    sayIn(b, 8, 140, 219, 'CATS', INK, 4, 4, GLOW);
    sayIn(b, 8, 140, 254, '& CABS', 0xc83c4c, 5, 3, GLOW, TINY);
    bulbs(b, 5, 211, 146, 68, 0xfff1c4, 8, 3);
    ticker(b, 294, 'MEOW! TONIGHT AT 8', 0xffa04a);
    ground(b, 'foyer', tone(0xb98a45), 7);
  }),
  'sq-slice': without(120, 446, [[312, 64]], (b) => {
    tower(b, 26, DUSK, 17);
    b.rect(57, 0, 5, 26, INK).oval(59.5, 4, 4, 4, 0xff5a6a, neon(9));
    field(b, 12, 60, 96, 188, 0xd9304c, 0xffe25a, 4);
    rays(b, 12, 60, 96, 188, 60, 150, 0xd9304c, 0xf0504c, 8);
    slice(brush(b, 60, 142, 1.3), 0);
    for (let x = 12; x < 108; x += 12) for (let j = 0; j < 2; j++) b.rect(x + (j ? 6 : 0), 206 + j * 6, 6, 6, C.paper, GLOW);
    b.rect(12, 218, 96, 30, 0x2f8a5c, GLOW);
    sayIn(b, 12, 96, 223, 'SLICE', C.paper, 3, 3, GLOW);
    sayIn(b, 12, 96, 268, 'CITY', 0xffe25a, 4, 4, neon(4));
    b.rect(8, 318, 104, 54, INK).rect(11, 321, 98, 48, 0xf6be38, GLOW).poly([[60, 326], [96, 326], [78, 364]], 0xd9403c, GLOW);
    sayIn(b, 14, 48, 334, 'HOT', 0xb02f44, 2, 3, GLOW);
    ground(b, 'shop', tone(0xc8473f), 5, [0xffcf5a, 0xd9403c, 0xc9743c]);
  }),
  'sq-moon': without(144, 470, [[9, 12], [352, 50]], (b) => {
    tower(b, 34, NIGHT, 5);
    b.rect(20, 22, 104, 14, NIGHT[2]).rect(20, 22, 104, 3, NIGHT[4]).rect(44, 8, 56, 16, NIGHT[1]).rect(44, 8, 56, 3, NIGHT[3]);
    field(b, 12, 76, 120, 210, 0x232060, 0xffe27a, 5);
    for (const [x, y] of [[26, 92], [116, 98], [40, 118], [120, 142], [24, 160], [110, 236]] as const) b.rect(x - 1, y - 4, 2, 9, C.paper, GLOW).rect(x - 4, y - 1, 9, 2, C.paper, GLOW);
    moon(brush(b, 70, 158, 1.42));
    sayIn(b, 12, 120, 248, 'NOODLE', 0xff8aa8, 3, 4, neon(3));
    b.rect(8, 304, 128, 44, 0xe4483f, GLOW).rect(8, 304, 128, 2, 0xffb08a, GLOW).rect(8, 346, 128, 2, 0x8c2038);
    sayIn(b, 8, 128, 312, 'MOON', 0xffe9ab, 4, 4, GLOW);
    b.rect(8, 366, 128, 34, INK).rect(11, 369, 122, 28, 0x2f8a8c, GLOW);
    for (let i = 0; i < 5; i++) b.poly([[18 + i * 23, 379], [36 + i * 23, 379], [32 + i * 23, 391], [22 + i * 23, 391]], [0xffe9ab, 0xe4483f][i % 2]!, GLOW).rect(24 + i * 23, 373, 2, 4, 0xbfe8dc, GLOW).rect(30 + i * 23, 372, 2, 4, 0xbfe8dc, GLOW);
    ground(b, 'shop', tone(0xb03a4c), 2, [0xe4483f, 0xffe9ab, 0x64a65b]);
  }),
  // The theater of the season.
  'sq-honk': [168, 336, (b) => {
    const r: Ramp = [0x3a2348, 0x6a3a58, 0xa85c68, 0xcf8074, 0xf4b894];
    wall(b, 0, 26, 168, 310, r, 7);
    band(b, 0, 24, 168, 10, r, 5);
    b.poly([[40, 26], [84, 2], [128, 26]], r[3]).poly([[54, 25], [84, 9], [114, 25]], r[1]).oval(84, 19, 6, 5, 0xffe25a, neon(10));
    field(b, 14, 50, 140, 176, 0xffc92e, 0xff5a9a, 7);
    rays(b, 14, 50, 140, 176, 88, 140, 0xffc92e, 0xffdc62, 12);
    goose(brush(b, 98, 136, 1.28), 1);
    b.rect(14, 200, 140, 26, 0xe4305a, GLOW);
    sayIn(b, 14, 140, 205, 'THE MUSICAL', C.paper, 1, 2, GLOW);
    b.rect(0, 234, 168, 46, 0x8c2038).rect(0, 234, 168, 3, 0xff7a6a).rect(6, 241, 156, 32, C.paper, GLOW).rect(0, 278, 168, 5, 0x4a1a34);
    sayIn(b, 6, 156, 246, 'HONK!', 0xe4305a, 5, 3, GLOW);
    bulbs(b, 1, 236, 166, 42, 0xffe08a, 8, 3);
    ground(b, 'foyer', tone(0xc84a5c), 7);
  }],
  // Sound you can see.
  'sq-subwave': without(108, 456, [[62, 36]], (b) => {
    tower(b, 20, BLUE, 14);
    b.rect(8, 8, 40, 14, BLUE[1]).rect(8, 8, 40, 3, BLUE[3]);
    field(b, 10, 50, 88, 262, 0x241a52, 0x4fe0e0, 8);
    const hues = [0x4fe0e0, 0x5ab4ff, 0x9a7aff, 0xe46af0, 0xff6aa8];
    [90, 150, 196, 132, 74].forEach((h, i) => {
      for (let j = 0; j < h; j += 12) b.rect(17 + i * 16, 258 - j, 11, 8, j > h - 36 ? hues[i]! : mix(hues[i]!, 0x241a52, 0.3), j > h - 36 ? neon(CHASE + ((i + (j / 12)) % 4)) : GLOW);
    });
    sayIn(b, 10, 88, 278, 'SUB', C.paper, 4, 3, GLOW);
    b.rect(6, 330, 96, 56, 0xe46af0, GLOW).rect(6, 330, 96, 2, 0xffc8f0, GLOW).rect(6, 384, 96, 2, 0x7a2a8a);
    sayIn(b, 6, 96, 344, 'WAVE', 0x241a52, 3, 4, GLOW);
    ground(b, 'stairs', tone(0x4a6aa8), 7);
  }),
  'sq-pigeon': [144, 356, (b) => {
    tower(b, 24, DUSK, 20);
    b.rect(8, 10, 128, 16, INK);
    sayIn(b, 8, 128, 11, 'FLY SOUTH', 0x68d3f5, 2, 2, neon(11));
    field(b, 12, 58, 120, 156, 0x5ab8e0, C.paper, 12);
    b.rect(12, 58, 120, 40, 0x3f9ad0, GLOW).rect(12, 172, 120, 42, 0xffc88a, GLOW);
    b.oval(102, 172, 24, 24, 0xffe9ab, GLOW).rect(12, 190, 120, 24, 0x2f7a9a, GLOW).rect(80, 194, 44, 2, 0xffe9ab, GLOW).rect(86, 200, 32, 2, 0xffe9ab, GLOW);
    for (const [x, y] of [[30, 80], [112, 90], [36, 164]] as const) b.oval(x, y, 15, 6, C.paper, GLOW).oval(x - 4, y - 5, 8, 6, C.paper, GLOW);
    pigeon(brush(b, 66, 134, 1.18));
    b.rect(8, 230, 128, 52, 0xf0503c, GLOW).rect(8, 230, 128, 2, 0xffb08a, GLOW).rect(8, 280, 128, 2, 0x8c2038);
    sayIn(b, 8, 128, 236, 'PIGEON', C.paper, 3, 2, GLOW);
    sayIn(b, 8, 128, 257, 'AIR', 0xffe25a, 5, 3, GLOW);
    ground(b, 'foyer', tone(0x3f8f94), 7);
  }],
  'sq-dumpling': without(120, 408, [[320, 32]], (b) => {
    tower(b, 40, NIGHT, 8);
    // A roof with a curl at each end.
    b.poly([[0, 34], [10, 22], [60, 10], [110, 22], [120, 34], [120, 44], [0, 44]], 0x2f8a6c).poly([[10, 22], [60, 10], [110, 22], [60, 18]], 0x7fd0a4).rect(0, 42, 120, 4, 0xffc92e, neon(13));
    for (const x of [16, 60, 104]) b.rect(x - 1, 46, 2, 6, INK).oval(x, 60, 8, 9, 0xf0503c, GLOW).oval(x - 2, 58, 3, 5, 0xffa07a, GLOW).rect(x - 4, 50, 8, 2, 0xffc92e).rect(x - 4, 69, 8, 2, 0xffc92e);
    field(b, 12, 92, 96, 164, 0xe4406a, 0xffc92e, 14);
    b.oval(60, 164, 44, 44, 0xff8a7a, GLOW).oval(60, 164, 38, 38, 0xffc92e, GLOW);
    dumpling(brush(b, 60, 166, 1.28), 0);
    for (const x of [40, 60, 80]) b.rect(x, 108, 4, 8, C.paper, GLOW).rect(x + 3, 116, 4, 8, C.paper, GLOW).rect(x, 124, 4, 6, C.paper, GLOW);
    sayIn(b, 12, 96, 222, 'LUCKY', C.paper, 3, 4, GLOW);
    b.rect(8, 274, 104, 34, 0xffc92e, GLOW).rect(8, 306, 104, 2, 0xb0702c);
    sayIn(b, 8, 104, 280, 'DUMPLING', 0xb02f44, 2, 3, GLOW);
    b.rect(8, 326, 104, 22, INK).rect(10, 328, 100, 18, 0x2f8a6c, GLOW);
    sayIn(b, 10, 100, 330, 'OPEN LATE', C.paper, 1, 2, GLOW);
    ground(b, 'shop', tone(0xb03a4c), 6, [0xf4e5c3, 0xf0503c, 0xffc92e]);
  }),
  // Somebody is building the next one. A dark breath between the lights.
  'sq-scaffold': [108, 262, (b) => {
    wall(b, 0, 24, 108, 238, DUSK, 5);
    b.rect(4, 40, 100, 150, 0x3f8a7c).rect(4, 40, 26, 150, 0x58a890);
    for (let y = 40; y < 190; y += 10) b.rect(4, y, 100, 2, 0x327064);
    for (const x of [2, 34, 68, 102]) b.rect(x, 8, 4, 254, 0xc8a05c).rect(x + 3, 8, 1, 254, 0x7a5a45);
    for (const y of [30, 82, 134, 186]) b.rect(0, y, 108, 5, 0x9a6a45).rect(0, y, 108, 2, 0xe0b070).oval(20, y + 11, 3, 3, LAMP, GLOW).oval(54, y + 11, 3, 3, LAMP, GLOW).oval(88, y + 11, 3, 3, LAMP, GLOW);
    for (let i = 0; i < 3; i++) b.line(6 + i * 33, 134, 34 + i * 33, 86, 0xc8a05c).line(6 + i * 33, 135, 34 + i * 33, 87, 0xc8a05c);
    b.rect(18, 98, 72, 28, 0xffc92e, GLOW).rect(18, 98, 72, 1, C.paper, GLOW);
    sayIn(b, 18, 72, 105, 'SOON!', INK, 2, 2, GLOW);
    b.rect(0, 200, 108, 14, 0x2f5a9a).rect(0, 200, 108, 2, 0x7aa8d0);
    b.rect(0, 214, 108, 48, 0x241f45).rect(8, 222, 92, 32, 0x7a4a5c);
    for (const [x, c] of [[12, 0xef709d], [34, 0x4fd0c8], [56, 0xffc92e], [78, 0xef709d]] as const) b.rect(x, 226, 18, 24, c).rect(x + 4, 230, 10, 10, C.paper).rect(x + 4, 243, 10, 3, INK);
    for (const x of [2, 34, 68, 102]) b.rect(x, 214, 4, 48, 0xc8a05c);
  }],
  // Rooms, and a word as tall as they are.
  'sq-hotel': without(108, 432, [[328, 46]], (b) => {
    tower(b, 40, BLUE, 26);
    b.rect(18, 26, 72, 16, BLUE[2]).rect(18, 26, 72, 3, BLUE[4]).rect(34, 10, 40, 18, BLUE[1]).rect(34, 10, 40, 3, BLUE[3]).rect(52, 0, 4, 12, 0xff5a6a, neon(9));
    b.rect(28, 66, 52, 256, INK).rect(28, 66, 52, 2, 0x5b5690);
    b.rect(31, 70, 46, 248, 0x7a1f4c, GLOW);
    sayDown(b, 31, 46, 80, 'HOTEL', 0xffe9ab, 6, 47, neon(9));
    bulbs(b, 29, 67, 50, 254, 0xff9ac0, 9, 3);
    b.rect(10, 338, 88, 32, 0x2f3a78, GLOW).rect(10, 338, 88, 2, 0x8fb2f4, GLOW);
    sayIn(b, 10, 88, 347, 'ROOMS', 0xffe9ab, 2, 2, GLOW);
    ground(b, 'foyer', tone(0x9a6a45), 7);
  }),
};

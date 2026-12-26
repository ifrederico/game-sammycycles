/** What people do in the cellars of the hills when nobody sees them: read, play, paint, and run a railway. */
import { MAT, mix } from '../Bitmap.ts';
import { C, R, ramp } from '../Palette.ts';
import { DARK, LAMP, board, crate, folk, lamp, room, shelf, table, type Draw } from './Kit.ts';

const W = 104;
const H = 52;
const F = H - 5;
const GOLD = R.taxi;
const SPINES = [0xb8515a, 0x4f9a94, 0xe0a848, 0x5f7f5a, 0xe8d8b8, 0x7a5f8a, 0xd98050] as const;

/** Shelves up to the ceiling, an armchair, and a cat that has read everything. */
const library = room({ w: W, h: H, wall: 0x4e3a40, floor: R.brown[1], rim: 'brick', tint: R.brick, light: [70, 22, 44] }, (b, f) => {
  for (const y of [20, 29, 38, 46]) shelf(b, 8, y, 40, SPINES, 7);
  for (const x of [7, 47]) b.vline(x, 13, 34, R.wood[1]).vline(x + 1, 13, 34, R.wood[2]);
  // The ladder leans on them.
  b.line(38, 13, 46, F - 1, R.wood[4]).line(43, 13, 51, F - 1, R.wood[3]);
  for (let i = 0; i < 6; i++) b.hline(39 + Math.round(i * 1.5), 17 + i * 5, 5, R.wood[4]);
  const chair = ramp(0x3f7f78);
  b.rect(62, 22, 9, 21, chair[1]).rect(63, 21, 7, 21, chair[2]).vline(63, 22, 20, chair[3]).rect(63, 36, 22, 9, chair[1]).rect(64, 45, 3, 2, R.wood[1]).rect(80, 45, 3, 2, R.wood[1]);
  folk(b, 72, F, { skin: 1, top: 0xd98050, legs: R.slate[2], hair: 0xd8d0c8, style: 'bun', sits: true, hands: [[9, 13], [6, 12]] });
  b.rect(64, 36, 15, 3, chair[2]).hline(64, 36, 15, chair[4]);
  // One page turns.
  b.poly([[78, 34], [84, 31], [84, 35], [78, 38]], C.paper).poly([[84, 31], [90, 34], [90, 38], [84, 35]], 0xe0d4c4);
  if (f) b.line(84, 35, 86, 29, C.paper).line(85, 35, 87, 29, C.paper);
  b.vline(94, 21, 25, GOLD[1]).rect(91, 45, 7, 2, GOLD[1]).poly([[91, 14], [97, 14], [99, 21], [89, 21]], GOLD[2]).rect(90, 21, 8, 1, LAMP, MAT.glow);
  b.art(26, 7, ['k...k.......', 'kkkkk.......', 'kykyk..kkkk.', 'kkpkkkkkkkkk', '.kkkkkkkkkkk', '..kkkkkkkkk.'].map((r) => (f ? r.replace('kykyk', 'kkkkk') : r)), { k: 0x2f2a3c, y: 0xf0c850, p: 0xe8a0a0 });
});

/** The whole city on a table, and one small cable car that is always on time. */
const trains = room({ w: W, h: H, wall: 0x3c4a5c, floor: R.wood[1], rim: 'timber', tint: R.wood, light: [58, 13, 46], lining: 'boards' }, (b, f) => {
  table(b, 33, 36, 64, F);
  b.poly([[35, 36], [44, 28], [52, 31], [62, 22], [72, 30], [82, 26], [95, 36]], R.park[1]).poly([[35, 36], [44, 30], [53, 33], [62, 25], [70, 33], [82, 30], [90, 36]], R.park[2]);
  for (const [x, y, c] of [[43, 24, 0xe8a0a8], [48, 26, 0xf0d08a], [57, 20, 0x8fc4d0], [66, 21, 0xf0a070], [79, 21, 0xb8a0d0], [85, 24, 0xf4e4c8]] as const) b.rect(x, y, 5, 6, c).poly([[x - 1, y], [x + 2.5, y - 4], [x + 6, y]], R.brick[2]).rect(x + 1, y + 2, 1, 2, 0x5d7b96).rect(x + 3, y + 2, 1, 2, 0x5d7b96);
  b.hline(35, 34, 60, R.steel[3]);
  for (let x = 36; x < 95; x += 3) b.px(x, 35, R.wood[1]);
  const x = f ? 72 : 56;
  b.rect(x, 29, 10, 4, 0xb8413c).rect(x, 27, 10, 2, 0xf4dca8).hline(x - 1, 26, 12, 0xf4e8cc).rect(x + 1, 33, 2, 1, DARK).rect(x + 7, 33, 2, 1, DARK);
  folk(b, 21, F, { top: 0x5f8f86, legs: R.slate[1], hair: 0xd8d0c8, style: 'bald', beard: 0xd8d0c8, hat: 'cap', hatColour: 0x3f5889, hands: [[12, f ? 15 : 13], [8, 12]] });
  b.rect(31, 32, 5, 4, DARK).rect(33, f ? 30 : 31, 1, 2, C.red);
  lamp(b, 58, 9);
  b.rect(84, 9, 12, 9, R.wood[3]).rect(85, 10, 10, 7, 0xbfe0dc).line(86, 16, 94, 11, C.red);
});

/** Somebody lives with forty fish, and knows them all by name. */
const aquarium = room({ w: W, h: H, wall: 0x2c4456, floor: R.slate[1], rim: 'brick', tint: R.slate, light: [36, 26, 54], glow: 0x9fe8e0 }, (b, f) => {
  b.rect(9, 15, 58, 27, 0x1f5f78).rect(9, 15, 58, 3, 0x8fe0dc).rect(9, 18, 58, 8, 0x2f7f90).rect(9, 38, 58, 4, R.sand[2]).hline(9, 38, 58, R.sand[3]);
  for (const [x, h] of [[14, 13], [18, 9], [45, 15], [50, 10], [61, 12]] as const) for (let j = 0; j < h; j++) b.rect(x + Math.round(Math.sin(j * 0.7 + (f ? 2 : 0))), 37 - j, 2, 1, j % 4 ? 0x5fae6c : 0x8fd08a);
  b.poly([[26, 38], [28, 31], [32, 29], [36, 32], [38, 38]], 0xc87a8a).rect(31, 34, 3, 4, 0x4a3450);
  const fish = (x: number, y: number, c: number, left = false): void => {
    b.art(x, y, left ? ['..oo..o', '.okoooo', '..ooo.o'] : ['o..oo..', 'ooooko.', 'o.ooo..'], { o: c, k: DARK });
  };
  fish(f ? 20 : 17, 21, 0xf0a03c);
  fish(f ? 38 : 41, 24, 0xf4d85c, true);
  fish(f ? 54 : 52, 29, 0xe86a7c);
  fish(f ? 24 : 26, 27, 0xb8a0e0, true);
  fish(f ? 41 : 39, 33, 0x8fd8d0);
  for (let i = 0; i < 4; i++) b.px(57 + (i & 1), 34 - i * 5 - (f ? 2 : 0), C.paper);
  b.frame(8, 14, 60, 29, R.steel[1]).hline(8, 14, 60, R.steel[3]).rect(8, 43, 60, 4, R.wood[2]).hline(8, 43, 60, R.wood[4]);
  folk(b, 82, F, { skin: 2, top: 0xf0c04c, legs: R.plum[2], hair: 0x2b2434, style: 'afro', left: true, hands: [[14, f ? 34 : 33], [-5, 9]] });
  for (const [x, y] of [[64, 16], [62, 18], [65, 20]] as const) b.px(x, y + (f ? 2 : 0), 0xe8a848);
});

/** Sixty clocks, and no two of them agree. */
const clocks = room({ w: W, h: H, wall: 0x503c38, floor: R.brown[1], rim: 'timber', tint: R.wood, light: [66, 16, 44], lining: 'boards' }, (b, f) => {
  for (const [x, y, r, c, a] of [[15, 15, 6, GOLD[2], 0.4], [30, 12, 4.5, 0x4f9a94, 2.1], [42, 17, 6, 0xb8515a, 3.6], [16, 30, 4.5, 0xe8d8b8, 5], [29, 26, 5.5, 0x7a5f8a, 1.2], [89, 14, 5.5, 0x5f7f5a, 2.8], [92, 28, 4.5, GOLD[2], 4.2]] as const) {
    b.oval(x, y, r, r, mix(c, DARK, 0.25)).oval(x, y, r - 0.7, r - 0.7, c).oval(x, y, r - 2, r - 2, C.paper);
    b.line(x, y, x + Math.sin(a) * (r - 2.6), y - Math.cos(a) * (r - 2.6), DARK).line(x, y, x + Math.sin(a * 2.3) * (r - 3.4), y - Math.cos(a * 2.3) * (r - 3.4), DARK);
  }
  // The tall one keeps the time for the others.
  b.rect(38, 26, 11, 21, R.wood[2]).vline(38, 26, 21, R.wood[4]).vline(48, 26, 21, R.wood[1]).poly([[37, 26], [43.5, 21], [50, 26]], R.wood[3]).rect(41, 32, 5, 12, 0x2b2434);
  b.line(43, 32, f ? 45 : 42, 39, GOLD[3]).oval(f ? 45 : 42.5, 40, 1.8, 1.8, GOLD[3]);
  folk(b, 63, F, { skin: 3, top: C.paper, stripes: 0xd8ccc0, apron: 0x5a6f8c, legs: R.brown[1], hair: 0x3a2c34, sits: true, hands: [[12, f ? 14 : 13], [9, 11]] });
  table(b, 70, 37, 27, F);
  b.oval(79, 34, 3, 3, GOLD[2]).oval(79, 34, 1.4, 1.4, DARK).rect(85, 35, 3, 2, GOLD[1]).rect(90, 33, 4, 4, 0xb8515a).oval(92, 32, 2, 2, C.paper);
  lamp(b, 70, 9);
});

/** The bridge again. It is a new one every morning. */
const painter = room({ w: W, h: H, wall: 0x5a5560, floor: R.wood[1], rim: 'brick', tint: R.terracotta, light: [56, 12, 46] }, (b, f) => {
  const picture = (x: number, y: number, w: number, h: number, sky: number, sea: number, red: number): void => {
    b.rect(x, y, w, h, sky).rect(x, y + Math.round(h * 0.62), w, Math.ceil(h * 0.38), sea);
    const deck = y + Math.round(h * 0.6);
    b.hline(x, deck, w, red);
    for (const at of [0.25, 0.72]) b.rect(x + Math.round(w * at), y + 2, 1, h - 4, red);
    for (let i = 0; i <= w * 0.47; i++) b.px(x + Math.round(w * 0.25) + i, y + 3 + Math.round(Math.sin((i / (w * 0.47)) * Math.PI) * h * 0.38), red);
  };
  for (const [x, y, s, c, r] of [[9, 14, 0xf6c89c, 0x4f8fa0, 0xc8503c], [27, 12, 0x8fc0d8, 0x3f6f90, 0xd8603c], [82, 14, 0x34406c, 0x25305a, 0xe08050]] as const) {
    b.rect(x - 1, y - 1, 16, 12, GOLD[1]);
    picture(x, y, 14, 10, s, c, r);
  }
  crate(b, 9, F, 14, 10);
  for (const [x, c] of [[11, 0xe85a4c], [14, 0x4f9a94], [17, 0xf0c04c]] as const) b.rect(x, F - 13, 2, 3, c);
  // The easel, and what is on it so far.
  b.line(66, F - 1, 73, 14, R.wood[3]).line(84, F - 1, 77, 14, R.wood[2]).rect(63, 37, 24, 2, R.wood[4]);
  b.rect(64, 18, 22, 19, C.cream);
  picture(65, 19, f ? 20 : 17, 17, 0xf4b8a0, 0x5f9fa8, 0xc8503c);
  folk(b, 50, F, { skin: 2, top: 0xf0e4d0, legs: R.slate[1], hair: 0x33202c, style: 'long', hat: 'beanie', hatColour: 0xb8515a, hands: [[13, f ? 21 : 18], [5, 11]] });
  b.line(64, f ? 26 : 29, 67, f ? 24 : 27, R.wood[4]);
  b.oval(56, 36, 4, 2.4, R.wood[4]);
  for (const [x, c] of [[53, 0xe85a4c], [56, 0xf0c04c], [58, 0x4f8fa0]] as const) b.px(x, 35, c);
  lamp(b, 54, 9);
});

/** Four hands on one piano, and only two of them know the piece. */
const piano = room({ w: W, h: H, wall: 0x4a3450, floor: R.wood[1], rim: 'brick', tint: R.plum, light: [62, 13, 44] }, (b, f) => {
  b.rect(68, 20, 22, 27, 0x3a2a30).rect(68, 20, 22, 2, 0x7a5248).vline(68, 20, 27, 0x5c3f3c).rect(62, 33, 8, 3, C.paper).hline(62, 36, 8, 0x5c3f3c).rect(63, 37, 2, 10, 0x3a2a30).rect(72, 25, 14, 9, 0x5c3f3c);
  for (const x of [64, 67]) b.rect(x, 33, 1, 2, DARK);
  // The music, a lamp and a bust that listens.
  b.rect(69, 14, 9, 6, C.paper).hline(70, 16, 7, 0x8a7f9a).hline(70, 18, 7, 0x8a7f9a).rect(83, 14, 5, 6, 0xe0d8d4).rect(84, 10, 3, 4, 0xe0d8d4);
  b.rect(27, 40, 32, 2, R.wood[3]).hline(27, 40, 32, R.wood[4]).rect(29, 42, 2, 5, R.wood[1]).rect(55, 42, 2, 5, R.wood[1]);
  folk(b, 52, F, { skin: 1, top: 0x4f8f86, legs: R.slate[1], hair: 0x4a3038, style: 'bun', sits: true, hands: [[10, f ? 16 : 14], [8, 14]] });
  folk(b, 34, F, { skin: 1, top: 0xf0a850, legs: 0x5f6f9c, hair: 0x4a3038, style: 'long', sits: true, hands: [[9, f ? 13 : 15], [7, 13]] });
  for (const [x, y] of f ? [[46, 12], [60, 9]] as const : [[42, 15], [57, 12]] as const) b.vline(x + 2, y - 4, 4, GOLD[3]).rect(x, y, 3, 2, GOLD[3]).hline(x + 2, y - 4, 3, GOLD[3]);
  board(b, 8, 24, 15);
  shelf(b, 8, 36, 15, SPINES, 6);
  b.rect(11, 17, 8, 7, 0xe8a0a8).rect(13, 13, 1, 4, R.park[2]).rect(16, 12, 1, 5, R.park[2]).rect(12, 11, 3, 3, 0xf0c04c).rect(15, 10, 3, 3, 0xe86a7c);
  lamp(b, 38, 9);
});

export const HOMES: Readonly<Record<string, Draw>> = { library, trains, aquarium, clocks, painter, piano };

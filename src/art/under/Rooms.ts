/** The cellars of San Francisco. One idea to a room, one lamp, one thing that moves. */
import { Bitmap, MAT, mix } from '../Bitmap.ts';
import { C, R, ramp } from '../Palette.ts';
import { DARK, LAMP, barrel, board, cask, crate, folk, lamp, room, shelf, table, type Draw } from './Kit.ts';

const W = 104;
const H = 52;
const F = H - 5;
const WARM = 0x4a2f3c;
const GOLD = R.taxi;

const cookie = (b: Bitmap, x: number, y: number, slip = false): void => {
  b.art(x, y, ['..lllo..', '.looooo.', 'looodooo', 'ooo..ood', '.d....d.'], { l: 0xf6d08a, o: 0xdca04e, d: 0xa86a38 });
  if (slip) b.rect(x + 2, y + 3, 5, 2, C.paper);
};

const fortune = room({ w: W, h: H, wall: WARM, floor: R.brown[1], rim: 'brick', tint: R.brick, light: [58, 13, 40], glow: 0xffb27a }, (b, f) => {
  // What is made here hangs on the wall as a sign.
  b.rect(9, 12, 23, 15, R.red[1]);
  b.frame(9, 12, 23, 15, GOLD[1]);
  b.art(13, 15, ['....llllo....', '..lloooooo...', '.looooooooo..', 'loooooddoooo.', 'ooooWWWWdooo.', '.odWWWWWW.dd.', '...WWWWWWW...'], { l: 0xf6d08a, o: 0xdca04e, d: 0xa86a38, W: C.paper });
  // The griddle goes round, a wafer for everybody.
  b.rect(10, 37, 33, 10, R.iron[2]);
  b.rect(12, 41, 29, 5, DARK);
  for (let x = 13; x < 40; x += 4) b.rect(x, 42 + ((x >> 2) + f) % 2, 3, 3, C.terracotta, MAT.glow);
  b.oval(26.5, 36, 18, 4.4, R.iron[0]);
  b.oval(26.5, 35, 18, 4.2, R.steel[2]);
  b.oval(26.5, 35, 4, 1.2, R.steel[0]);
  for (let i = 0; i < 6; i++) {
    const a = ((i + f * 0.5) / 6) * Math.PI * 2;
    b.oval(26.5 + Math.cos(a) * 12, 35 + Math.sin(a) * 2.6, 3.4, 1.4, i & 1 ? 0xf6d08a : 0xe8b464);
  }
  folk(b, 60, F, { skin: 3, top: R.teal[2], apron: C.paper, hair: 0x2b2434, style: 'bun', hands: f ? [[9, 14], [7, 15]] : [[12, 15], [4, 15]] });
  table(b, 48, 35, 50, F, R.brown);
  if (f) cookie(b, 66, 29, true);
  else {
    // Flat and still warm, with the good news on top.
    b.oval(70, 33, 5.4, 2, 0xf6d08a);
    b.hline(67, 32, 6, C.paper);
  }
  b.poly([[72, 35], [85, 14], [98, 35]], 0x8a5a34);
  for (const [n, y] of [[1, 14], [2, 19], [3, 24], [3, 30]] as const) for (let i = 0; i < n; i++) cookie(b, 81 - n * 4 + i * 9 + (n === 3 && y > 28 ? -1 + i : 0), y);
  // A round paper lantern.
  b.vline(58, 4, 5, DARK);
  b.oval(58.5, 12, 5, 4.4, C.red);
  b.oval(58, 12, 2.6, 3.4, 0xff9a5c, MAT.glow);
  b.hline(56, 8, 5, GOLD[2]);
  b.hline(56, 16, 5, GOLD[2]);
});

const mug = (b: Bitmap, x: number, y: number): void => {
  b.rect(x, y, 5, 6, GOLD[2]);
  b.rect(x, y - 1, 5, 2, C.paper);
  b.vline(x + 4, y + 1, 5, GOLD[1]);
};

const tavern = room({ w: W, h: H, wall: 0x4a3038, floor: R.wood[1], rim: 'timber', tint: R.wood, light: [52, 14, 40], lining: 'boards' }, (b, f) => {
  // A wheel that has seen the Horn.
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4 + 0.2;
    const [dx, dy] = [Math.cos(a) * 11, Math.sin(a) * 11];
    b.line(20 - dx, 20 - dy, 20 + dx, 20 + dy, R.wood[2]);
  }
  b.ring(20.5, 20.5, 8.6, 2.2, R.wood[3]);
  b.oval(20.5, 20.5, 2.4, 2.4, GOLD[2]);
  board(b, 72, 17, 27);
  shelf(b, 72, 17, 27, [R.mint[1], R.terracotta[2], R.teal[3], R.taxi[1]], 7);
  shelf(b, 72, 28, 27, [R.taxi[1], R.mint[2], R.red[1], R.sky[1]], 6);
  cask(b, 80, 40, 7);
  cask(b, 93, 40, 7);
  crate(b, 27, F, 12, 9);
  folk(b, 34, F, { top: GOLD[1], legs: R.slate[1], beard: 0xe6ddd2, hair: 0xd9cfc4, hat: 'brim', hatColour: GOLD[2], sits: true, hands: [[11, f ? 20 : 13]] });
  mug(b, 45, F - (f ? 24 : 17));
  crate(b, 64, F, 11, 9);
  folk(b, 69, F, { skin: 1, top: C.paper, stripes: R.sky[1], legs: R.slate[2], hat: 'sailor', left: true, sits: true, hands: [[10, f ? 19 : 14]] });
  mug(b, 55, F - (f ? 23 : 18));
  barrel(b, 46, F, 14, 14);
  lamp(b, 52, 10, R.steel[1]);
});

const garage = room({ w: W, h: H, wall: 0x3a4250, floor: R.slate[1], rim: 'timber', tint: R.wood, light: [54, 20, 38], lining: 'boards' }, (b, f) => {
  // Tools on the wall, each on its nail.
  b.rect(9, 10, 24, 14, R.wood[1]);
  b.line(12, 12, 12, 21, R.steel[3]);
  b.rect(10, 12, 5, 2, R.steel[3]);
  b.line(19, 12, 17, 21, C.red);
  b.line(19, 12, 21, 21, C.red);
  b.rect(25, 12, 2, 6, R.steel[3]);
  b.rect(24, 17, 4, 5, GOLD[2]);
  b.ring(30, 16, 2.4, 1, R.steel[3]);
  // Cables hang everywhere.
  for (const [x0, x1, c] of [[60, 98, C.red], [62, 96, C.cyan], [36, 58, GOLD[2]]] as const) {
    for (let x = x0; x < x1; x++) b.px(x, 9 + Math.round(9 * Math.sin(((x - x0) / (x1 - x0)) * Math.PI)) + (x0 & 3), mix(c, DARK, 0.25));
  }
  // The green light is the whole point.
  folk(b, 34, F, { top: R.terracotta[2], legs: R.slate[2], hair: 0x5a3a2c, style: 'long', beard: 0x5a3a2c, sits: true, hands: f ? [[10, 14], [12, 13]] : [[12, 14], [9, 13]] });
  b.rect(29, 41, 8, 2, R.steel[1]);
  b.vline(33, 42, 5, R.steel[1]);
  b.rect(50, 18, 19, 15, R.sand[2]);
  b.hline(50, 18, 19, R.sand[4]);
  b.vline(68, 19, 14, R.sand[1]);
  b.rect(52, 20, 14, 10, 0x0f2a2c);
  for (const [y, w] of [[21, 6], [23, 10], [25, 4], [27, f ? 9 : 7]] as const) b.hline(53, y, w, 0x8af0a0, MAT.glow);
  b.rect(53 + (f ? 0 : 8), 27, 2, 2, 0x8af0a0, MAT.glow);
  b.rect(42, 31, 8, 2, R.park[2]);
  for (let x = 43; x < 49; x += 2) b.px(x, 31, GOLD[3]);
  folk(b, 82, F, { skin: 1, top: R.sky[1], legs: R.brown[1], hair: 0x2b2434, left: true, hands: f ? [[8, 16], [4, 14]] : [[8, 15], [4, 14]] });
  // A bare board, and smoke where the iron touches it.
  b.rect(70, 31, 9, 2, R.park[3]);
  for (let x = 71; x < 78; x += 3) b.rect(x, 30, 2, 1, DARK);
  if (f) b.rect(73, 29, 2, 2, LAMP, MAT.glow);
  b.vline(74, f ? 23 : 25, 3, mix(0x3a4250, C.cream, 0.35));
  table(b, 40, 33, 42, F);
  for (let j = 0; j < 4; j++) {
    b.rect(87 - (j & 1), 44 - j * 3, 11, 3, C.paper);
    b.hline(87 - (j & 1), 46 - j * 3, 11, R.sand[1]);
    b.rect(91, 44 - j * 3, 3, 1, C.red);
  }
  b.poly([[88, 34], [95, 34], [92, 30]], GOLD[2]);
  b.px(91, 33, C.red);
});

/** Oil and dye between two plates of glass, thrown on the wall. */
const melting = (x: number, y: number, f: number): number => {
  const a = Math.sin(x * 0.12 + 1.5 * Math.sin(y * 0.15 + f * 0.22)) + Math.sin(y * 0.19 - x * 0.05 + f * 0.25) + 0.8 * Math.sin(Math.hypot(x - 40, y - 8) * 0.17 - f * 0.2);
  return [0x3d2f78, 0x7a2f72, 0xb8415a, 0xd0743c, 0x2f7f7c][Math.max(0, Math.min(4, Math.floor(a * 0.92 + 2.5)))]!;
};

const lightshow = room({ w: W, h: H, wall: 0x3a2a5c, floor: R.brown[1], rim: 'brick', tint: R.plum, light: [40, 18, 60] }, (b, f) => {
  for (let x = 5; x < W - 5; x++) for (let y = 4; y < F; y++) {
    if (b.get(x, y) < 0 || y < 5 + Math.round(9 * (Math.abs(x + 0.5 - W / 2) / (W / 2)) ** 2.6)) continue;
    b.px(x, y, mix(melting(x, y, f), DARK, 0.3));
  }
  b.rect(4, 42, W - 8, 5, R.wood[1]);
  b.hline(4, 42, W - 8, R.wood[3]);
  b.rect(9, 25, 13, 17, 0x232b48);
  b.frame(9, 25, 13, 17, R.steel[1]);
  b.oval(15.5, 34, 4.6, 4.6, R.steel[1]);
  b.oval(15.5, 34, 2, 2, DARK);
  folk(b, 33, 42, { top: C.paper, legs: R.plum[1], hair: 0x5a3028, style: 'long', hands: [[4, 9], [11, 16]] });
  b.oval(35, 32, 4.4, 4, C.red);
  b.line(36, 31, 49, 24, R.brown[1]);
  b.line(36, 32, 49, 25, R.brown[2]);
  b.rect(48, 22, 4, 3, R.wood[2]);
  folk(b, 55, 42, { skin: 2, top: GOLD[2], legs: R.red[1], hair: 0x33202c, style: 'afro', hands: f ? [[7, 25], [6, 15]] : [[9, 19], [6, 15]] });
  b.ring(55.5 + (f ? 8 : 10), 42 - (f ? 27 : 21), 3.4, 1.4, LAMP);
  b.vline(61, 22, 20, R.steel[3]);
  b.rect(60, 21, 3, 3, C.cream);
  folk(b, 88, 42, { top: R.teal[2], legs: R.slate[1], hair: 0xc89a4a, style: 'long', beard: 0xc89a4a, left: true, hands: f ? [[10, 14], [7, 12]] : [[8, 14], [11, 12]] });
  b.rect(70, 29, 14, 4, R.red[1]);
  b.hline(70, 29, 14, C.paper);
  for (let x = 71; x < 84; x += 3) b.px(x, 29, DARK);
  b.line(71, 33, 74, 41, R.steel[2]);
  b.line(82, 33, 79, 41, R.steel[2]);
  b.rect(38, 40, 5, 2, LAMP, MAT.glow);
});

/** The upper half of an oval: an oven stands on the floor. */
const dome = (b: Bitmap, x: number, foot: number, rx: number, ry: number, c: number, mat?: number): void => {
  for (let y = 0; y < ry; y++) {
    const w = Math.round(rx * Math.sqrt(1 - ((y + 0.5) / ry) ** 2));
    b.rect(x - w, foot - 1 - y, w * 2, 1, c, mat);
  }
};

const pot = (b: Bitmap, x: number, y: number, kind: number, c: number): void => {
  const lit = mix(c, C.cream, 0.35);
  const low = mix(c, DARK, 0.35);
  if (kind === 0) {
    b.oval(x + 4, y - 4, 4, 4, c);
    b.rect(x + 3, y - 10, 3, 4, c);
    b.hline(x + 2, y - 10, 5, lit);
    b.vline(x + 1, y - 5, 3, lit);
  } else if (kind === 1) {
    b.poly([[x, y - 5], [x + 9, y - 5], [x + 7, y], [x + 2, y]], c);
    b.hline(x, y - 5, 9, lit);
  } else {
    b.rect(x + 1, y - 8, 6, 8, c);
    b.vline(x + 1, y - 8, 8, lit);
    b.hline(x + 1, y - 5, 6, low);
    b.ring(x + 7.5, y - 4, 2, 1, c);
  }
  b.hline(x + 2, y - 1, 5, low);
};

const pottery = room({ w: W, h: H, wall: 0x4d3a3c, floor: R.brown[2], rim: 'brick', tint: R.terracotta, light: [52, 12, 40] }, (b, f) => {
  // The kiln has been on since yesterday.
  b.rect(16, 5, 8, 14, R.brick[1]);
  dome(b, 20, 36, 14, 20, R.brick[2]);
  b.rect(6, 36, 28, 11, R.brick[2]);
  b.vline(6, 34, 13, R.brick[3]);
  b.rect(31, 32, 3, 15, R.brick[1]);
  for (const [x, y] of [[11, 25], [24, 21], [16, 19], [28, 29], [9, 32], [29, 40], [7, 42]] as const) b.hline(x, y, 4, R.brick[1]);
  dome(b, 20, 39, 8, 8, R.brick[0]);
  b.rect(12, 39, 16, 8, R.brick[0]);
  dome(b, 20, 40, 6, 6, C.terracotta, MAT.glow);
  b.rect(14, 40, 12, 7, C.terracotta, MAT.glow);
  b.rect(15 + f, 42, 10, 5, 0xffc060, MAT.glow);
  b.rect(17, 41, 3, 6, R.brick[0]);
  b.oval(18.5, 42, 2.6, 2.6, R.brick[0]);
  // Potter and wheel.
  b.rect(45, 39, 9, 2, R.wood[3]);
  b.rect(46, 41, 2, 6, R.wood[1]);
  b.rect(51, 41, 2, 6, R.wood[1]);
  folk(b, 49, F - 1, { skin: 1, top: R.sky[1], apron: R.sand[2], legs: R.slate[1], hair: 0x33202c, style: 'bun', sits: true, hands: f ? [[13, 15], [11, 11]] : [[13, 13], [11, 10]] });
  b.rect(59, 38, 15, 2, R.steel[3]);
  b.hline(59, 40, 15, R.steel[0]);
  b.rect(65, 40, 3, 7, R.steel[1]);
  b.rect(61, 45, 11, 2, R.steel[2]);
  const clay = R.terracotta;
  if (f) {
    b.rect(63, 28, 7, 10, clay[2]);
    b.rect(62, 32, 9, 5, clay[2]);
    b.hline(62, 27, 9, clay[4]);
    b.vline(64, 29, 8, clay[4]);
    b.vline(69, 29, 9, clay[1]);
  } else {
    b.rect(62, 31, 9, 7, clay[2]);
    b.rect(61, 33, 11, 4, clay[2]);
    b.hline(63, 30, 7, clay[4]);
    b.vline(63, 32, 5, clay[4]);
    b.vline(70, 32, 6, clay[1]);
  }
  const glaze = [R.teal[2], C.cream, R.sky[2], R.terracotta[3], R.mint[2]];
  for (const [y, o] of [[21, 0], [33, 1], [46, 2]] as const) {
    if (y < 40) board(b, 77, y, 21);
    for (let i = 0; i < 2; i++) pot(b, 78 + i * 10, y, (i + o) % 3, glaze[(i * 2 + o) % 5]!);
  }
  lamp(b, 52, 10);
});

const FRINGE = [0xe85a92, 0xf4c145, 0x49b8b4, 0xf0803c, 0x7db45a] as const;

/** Tissue paper in rows, cut into strips. */
const fringe = (shape: Bitmap, x0: number, y0: number, b: Bitmap, shift = 0): void => {
  for (let x = 0; x < shape.w; x++) for (let y = 0; y < shape.h; y++) {
    if (shape.get(x, y) < 0) continue;
    const row = Math.floor((y + (x % 3 === 0 ? 1 : 0)) / 4) + shift;
    const c = FRINGE[row % 5]!;
    b.px(x0 + x, y0 + y, (y + (x % 3 === 0 ? 1 : 0)) % 4 === 3 ? mix(c, DARK, 0.3) : (y & 3) === 0 && x % 3 ? mix(c, C.paper, 0.3) : c);
  }
};

const pinata = room({ w: W, h: H, wall: 0x3a3a62, floor: R.terracotta[1], rim: 'brick', tint: R.terracotta, light: [66, 12, 40] }, (b, f) => {
  // Cut paper across the ceiling.
  for (let i = 0; i < 8; i++) {
    const x = 11 + i * 10;
    const y = 10 + Math.round(3 * Math.sin((i / 7) * Math.PI));
    b.rect(x, y, 8, 6, mix(FRINGE[i % 5]!, DARK, 0.15));
    b.rect(x + 2, y + 2, 1, 2, 0x3a3a62);
    b.rect(x + 5, y + 2, 1, 2, 0x3a3a62);
    b.hline(x - 1, y, 10, R.sand[3]);
  }
  // A donkey, nearly finished.
  const d = new Bitmap(34, 28);
  d.rect(6, 11, 20, 9, 1);
  d.poly([[20, 13], [24, 3], [30, 3], [29, 13]], 1);
  d.rect(24, 3, 9, 6, 1);
  d.rect(23, 0, 2, 5, 1);
  d.rect(26, 0, 2, 4, 1);
  for (const x of [6, 11, 18, 22]) d.rect(x, 19, 4, 8, 1);
  d.line(6, 12, 2, 17, 1);
  d.line(6, 13, 3, 18, 1);
  const x0 = 13;
  fringe(d, x0, 19, b);
  b.rect(x0 + 28, 24, 2, 2, DARK);
  b.rect(x0 + 31, 26, 2, 1, DARK);
  folk(b, 61, F, { skin: 1, top: R.pink[1], apron: C.cream, hair: 0x33202c, style: 'long', left: true, hands: f ? [[12, 18], [6, 12]] : [[11, 15], [6, 12]] });
  b.rect(f ? 46 : 47, f ? 27 : 30, 4, 3, FRINGE[1]);
  // A star with seven tassels waits for its party.
  const s = new Bitmap(25, 25);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 - Math.PI / 2;
    s.poly([[12.5 + Math.cos(a) * 12, 12.5 + Math.sin(a) * 12], [12.5 + Math.cos(a + 0.6) * 5, 12.5 + Math.sin(a + 0.6) * 5], [12.5 + Math.cos(a - 0.6) * 5, 12.5 + Math.sin(a - 0.6) * 5]], 1);
  }
  s.oval(12.5, 12.5, 6, 6, 1);
  fringe(s, 73, 14, b, 2);
  b.oval(85.5, 26.5, 2.6, 2.6, C.paper);
  table(b, 74, 40, 24, F);
  for (const [x, c] of [[76, 0], [81, 2], [86, 1], [91, 4]] as const) {
    b.rect(x, 37, 4, 3, FRINGE[c]!);
    b.px(x + 1, 38, C.paper);
  }
  lamp(b, 66, 10, R.red[1]);
});

const lucha = room({ w: W, h: H, wall: 0x2c3a5c, floor: R.slate[1], rim: 'brick', tint: R.brick, light: [52, 11, 44] }, (b, f) => {
  for (const [x, w] of [[8, 18], [79, 17]] as const) {
    b.rect(x, 14, w, 17, x < 20 ? R.terracotta[1] : R.teal[1]);
    b.frame(x, 14, w, 17, R.sand[2]);
  }
  // Two old friends on the posters: a sun and a star.
  b.oval(17, 22.5, 5, 5, GOLD[2]);
  b.rect(15, 21, 1, 2, DARK);
  b.rect(18, 21, 1, 2, DARK);
  b.hline(15, 25, 4, R.terracotta[1]);
  b.poly([[87.5, 16], [89.6, 21], [94, 21.6], [90.6, 24.6], [91.6, 29], [87.5, 26.6], [83.4, 29], [84.4, 24.6], [81, 21.6], [85.4, 21]], C.pink);
  b.rect(20, 40, 64, 7, R.red[1]);
  b.hline(20, 40, 64, C.paper);
  b.hline(20, 41, 64, R.lavender[2]);
  for (const x of [20, 81]) b.rect(x, 23, 3, 17, GOLD[1]);
  for (const y of [26, 31, 36]) b.hline(23, y, 58, y === 31 ? C.cream : C.red);
  // They have been practising the high five for years.
  folk(b, 42, 40, { skin: 1, top: SKIN_1, legs: R.plum[2], mask: GOLD[2], hands: f ? [[8, 25], [-6, 14]] : [[7, 12], [-6, 12]] });
  folk(b, 61, 40, { skin: 3, top: SKIN_3, legs: R.mint[1], mask: C.cyan, left: true, hands: f ? [[8, 25], [-6, 14]] : [[7, 12], [-6, 12]] });
  b.rect(38, 31, 8, 2, C.paper);
  b.rect(57, 31, 8, 2, C.paper);
  if (f) for (const [x, y] of [[51, 9], [46, 12], [56, 12]] as const) b.rect(x, y, 2, 2, LAMP);
  b.rect(84, 43, 12, 2, R.wood[3]);
  b.rect(85, 45, 2, 2, R.wood[1]);
  b.rect(93, 45, 2, 2, R.wood[1]);
  b.rect(87, 40, 5, 3, R.steel[3]);
  for (const x of [30, 72]) lamp(b, x, 9);
});
const SKIN_1 = 0xb87552;
const SKIN_3 = 0xdca070;

const loaf = (b: Bitmap, x: number, y: number, w = 8): void => {
  b.oval(x + w / 2, y - 2, w / 2, 3, 0xb87038);
  b.hline(x + 2, y - 5, w - 4, 0xe0a058);
  for (let i = 2; i < w - 2; i += 3) b.line(x + i, y - 3, x + i + 1, y - 4, 0xf6d08a);
};

const bakery = room({ w: W, h: H, wall: 0x574042, floor: R.brown[1], rim: 'brick', tint: R.brown, light: [74, 34, 52], glow: 0xffb060 }, (b, f) => {
  // The mouth of the oven lights the room.
  dome(b, 80, 34, 19, 25, R.brick[2]);
  b.rect(61, 34, 38, 13, R.brick[2]);
  b.rect(96, 30, 3, 17, R.brick[1]);
  for (const [x, y] of [[66, 21], [76, 13], [87, 17], [64, 28], [92, 26], [63, 41], [93, 43]] as const) b.hline(x, y, 5, R.brick[1]);
  dome(b, 80, 34, 13, 11, R.brick[0]);
  b.rect(67, 34, 26, 5, R.brick[0]);
  dome(b, 80, 34, 11, 9, C.terracotta, MAT.glow);
  b.rect(69, 34, 22, 3, C.terracotta, MAT.glow);
  dome(b, 82, 37, 8, 8, 0xffbe5c, MAT.glow);
  b.rect(69, 37, 22, 2, R.brick[1]);
  loaf(b, 83, 37);
  b.rect(72, 43, 16, 4, DARK);
  board(b, 64, 39, 32);
  for (const [y, n] of [[21, 0], [32, 1], [43, 0]] as const) {
    board(b, 9, y, 24);
    for (let i = 0; i < 2; i++) loaf(b, 11 + i * 11 + n, y, 9);
  }
  b.vline(9, 13, 34, R.wood[1]);
  b.vline(32, 13, 34, R.wood[1]);
  const x = f ? 71 : 63;
  b.hline(x - 26, 34, 26, R.wood[4]);
  b.rect(x - 1, 34, 11, 2, R.wood[3]);
  loaf(b, x, 34, 9);
  folk(b, 46 + (f ? 2 : 0), F, { top: C.paper, apron: C.paper, legs: R.slate[2], hat: 'chef', hatColour: C.paper, beard: 0x7a4a34, hands: [[6, 13], [-2, 13]] });
});

/** From black over blood red to the colour of the lamp. */
const developed = (rgb: number): number => {
  const v = ((rgb >> 16) * 0.35 + ((rgb >> 8) & 255) * 0.45 + (rgb & 255) * 0.2) / 255;
  return v < 0.5 ? mix(0x1c0c1c, 0x9c2434, v * 2) : mix(0x9c2434, 0xff9a78, v * 2 - 1);
};

const darkroom = room({ w: W, h: H, wall: 0x46464e, floor: 0x3a3a44, rim: 'timber', tint: R.plum, light: [56, 12, 40], glow: 0xffffff }, (b, f) => {
  // Prints on a line: a bridge, a cat, a house, a moon.
  const line = (x: number): number => 12 + Math.round(4 * Math.sin(((x - 6) / 92) * Math.PI));
  for (let x = 5; x < 99; x++) b.px(x, line(x), 0xc0c0c0);
  [10, 24, 72, 86].forEach((x, i) => {
    const y = line(x + 5) + 1;
    b.rect(x, y, 11, 13, 0xf0f0f0);
    b.rect(x + 1, y + 1, 9, 10, i === 3 ? 0x303040 : 0xa8a8a8);
    b.rect(x + 5, y - 2, 1, 4, 0x606060);
    if (i === 0) {
      b.vline(x + 3, y + 3, 8, 0x202020);
      b.vline(x + 7, y + 3, 8, 0x202020);
      b.hline(x + 1, y + 8, 9, 0x202020);
      b.hline(x + 3, y + 4, 5, 0x202020);
    } else if (i === 1) {
      b.rect(x + 3, y + 5, 5, 6, 0x202020);
      b.px(x + 3, y + 4, 0x202020);
      b.px(x + 7, y + 4, 0x202020);
      b.px(x + 4, y + 7, 0xf0f0f0);
      b.px(x + 6, y + 7, 0xf0f0f0);
    } else if (i === 2) {
      b.poly([[x + 2, y + 6], [x + 5.5, y + 2], [x + 9, y + 6]], 0x303030);
      b.rect(x + 3, y + 6, 5, 5, 0x585858);
      b.rect(x + 5, y + 8, 1, 3, 0xf0f0f0);
    } else b.oval(x + 5.5, y + 5, 2.6, 2.6, 0xf0f0f0);
  });
  folk(b, 48, F, { top: 0xb0b0b0, apron: 0x505050, legs: 0x606068, hair: 0x282828, style: 'long', hands: f ? [[13, 19], [6, 14]] : [[14, 14], [6, 14]] });
  // It appears while you watch.
  const y = f ? 24 : 31;
  b.line(62, F - (f ? 19 : 14), 65, y, 0xd8d8d8);
  b.rect(63, y, 9, f ? 10 : 4, 0xffffff);
  if (f) {
    b.rect(64, y + 1, 7, 8, 0x909090);
    b.oval(67.5, y + 5, 2.4, 2.8, 0x383838);
    b.rect(66, y + 4, 3, 3, 0xe0e0e0);
  }
  table(b, 38, 37, 58, F);
  for (const x of [40, 58, 76]) {
    b.poly([[x, 33], [x + 16, 33], [x + 14, 37], [x + 2, 37]], 0xd0d0d0);
    b.hline(x + 1, 33, 14, 0x585870);
  }
  // The enlarger.
  b.rect(12, 41, 18, 6, 0x707070);
  b.rect(26, 27, 2, 14, 0xa0a0a0);
  b.rect(16, 27, 9, 6, 0xb0b0b0);
  b.poly([[18, 33], [23, 33], [22, 36], [19, 36]], 0x808080);
  for (let x = 5; x < W - 5; x++) for (let j = 4; j < H - 3; j++) b.px(x, j, developed(b.get(x, j)), b.mat(x, j));
  b.vline(56, 4, 4, DARK);
  b.rect(54, 8, 5, 5, C.red, MAT.glow);
  b.rect(55, 9, 2, 2, 0xffb090, MAT.glow);
});

const posters = room({ w: W, h: H, wall: 0x3f4658, floor: R.brown[1], rim: 'brick', tint: R.plum, light: [50, 12, 42] }, (b, f) => {
  // Wet sheets on a line, and no two colours that get along.
  const inks = [[0xe85a92, 0xf4c145, 0x3d2f78], [0xf0803c, 0x2f8f94, 0xf6e2b0], [0x7db45a, 0xd0486a, 0xf4c145]] as const;
  b.hline(6, 13, 92, R.sand[2]);
  [10, 66, 83].forEach((x, i) => {
    const c = inks[i]!;
    for (let j = 0; j < 21; j++) for (let k = 0; k < 14; k++) {
      const v = i === 0 ? Math.hypot(k - 6.5, j - 9) + Math.sin(Math.atan2(j - 9, k - 6.5) * 5) * 1.4 : i === 1 ? j + 2.4 * Math.sin(k * 0.55) : Math.atan2(j - 14, k - 6.5) * 5 + 20;
      b.px(x + k, 14 + j, k === 0 || j === 0 || k === 13 || j === 20 ? C.cream : c[Math.floor(v / 2.6 + 30) % 3]!);
    }
    if (i === 2) {
      b.oval(x + 7, 28, 4.5, 4.5, 0xf6e2b0);
      b.rect(x + 5, 27, 1, 2, DARK);
      b.rect(x + 8, 27, 1, 2, DARK);
      b.hline(x + 5, 30, 4, R.red[1]);
    }
    b.rect(x + 2, 12, 1, 3, R.wood[3]);
    b.rect(x + 11, 12, 1, 3, R.wood[3]);
  });
  folk(b, 40, F, { skin: 2, top: 0xb8415a, apron: R.slate[2], legs: R.slate[1], hair: 0x33202c, style: 'afro', hands: f ? [[16, 13], [13, 13]] : [[9, 13], [7, 13]] });
  table(b, 32, 37, 48, F);
  b.rect(38, 34, 34, 3, R.wood[3]);
  b.rect(41, 35, 28, 1, 0xf0803c);
  const x = f ? 56 : 49;
  b.rect(41, 34, x - 41, 1, 0xe85a92);
  b.rect(x, 29, 3, 6, R.wood[4]);
  b.rect(x, 34, 3, 1, 0xe85a92);
  for (const [px, c] of [[82, 0xe85a92], [88, 0xf4c145], [94, 0x2f8f94]] as const) {
    b.rect(px - 1, 41, 5, 6, R.steel[2]);
    b.hline(px - 1, 41, 5, c);
    b.vline(px, 42, 3, c);
  }
  crate(b, 9, F, 14, 9);
  lamp(b, 50, 9);
});

const COCOA = ramp(0x6e3a2a);

const chocolate = room({ w: W, h: H, wall: 0x5a4448, floor: R.slate[1], rim: 'brick', tint: R.brick, light: [72, 12, 46] }, (b, f) => {
  // A copper kettle as big as a bathtub.
  b.rect(12, 41, 34, 6, R.iron[2]);
  for (let x = 14; x < 44; x += 5) b.rect(x, 43 + ((x + f) & 1), 3, 3, C.terracotta, MAT.glow);
  b.poly([[8, 26], [50, 26], [46, 37], [40, 41], [18, 41], [12, 37]], R.terracotta[2]);
  b.poly([[10, 28], [15, 28], [18, 38], [14, 36]], R.terracotta[4]);
  b.poly([[44, 28], [49, 28], [45, 37], [40, 40]], R.terracotta[1]);
  b.rect(7, 24, 44, 3, R.terracotta[3]);
  b.oval(29, 24, 20, 3.4, COCOA[1]);
  b.oval(29 + (f ? 4 : -4), 24, 8, 1.6, COCOA[3]);
  // It never stops running from the pipe.
  b.rect(5, 11, 14, 4, R.terracotta[1]);
  b.hline(5, 11, 14, R.terracotta[3]);
  b.rect(16, 13, 4, 4, R.terracotta[2]);
  b.rect(16, 17, 3, 7, COCOA[2]);
  b.vline(16, 17, 7, COCOA[3]);
  b.rect(54, 42, 14, 5, R.wood[2]);
  b.hline(54, 42, 14, R.wood[4]);
  folk(b, 61, 42, { skin: 0, top: C.paper, apron: R.pink[2], legs: R.slate[2], hat: 'chef', hair: 0x8a4a2c, left: true, hands: f ? [[11, 23], [10, 19]] : [[15, 23], [13, 19]] });
  b.line(f ? 50 : 46, 16, f ? 33 : 26, 25, R.wood[4]);
  b.line(f ? 50 : 46, 17, f ? 33 : 26, 26, R.wood[2]);
  table(b, 72, 36, 27, F, R.steel);
  for (const [y, n] of [[33, 3], [30, 2], [27, 1]] as const) for (let i = 0; i < n; i++) {
    const x = 81 - n * 4 + i * 8;
    b.rect(x, y, 7, 3, COCOA[2]);
    b.hline(x, y, 7, COCOA[4]);
    b.vline(x + 3, y + 1, 2, COCOA[1]);
  }
  // One box is for somebody.
  b.art(87, 27, ['.RR...RR.', 'RrRRcRRRR', 'RrRRcRRRR', 'RRRRcRRRR', '.RRRcRRR.', '..RRcRR..', '...RcR...', '....c....'], { R: C.red, r: R.red[4], c: C.cream });
  lamp(b, 72, 9);
});

const noodles = room({ w: W, h: H, wall: 0x33505a, floor: R.slate[1], rim: 'brick', tint: R.brick, light: [54, 11, 42], lining: 'tiles' }, (b, f) => {
  // The pot.
  b.rect(8, 36, 26, 11, R.iron[2]);
  b.hline(8, 36, 26, R.steel[3]);
  for (let x = 11; x < 32; x += 4) b.rect(x, 40 + ((x + f) & 1), 2, 3, C.terracotta, MAT.glow);
  b.rect(11, 25, 20, 11, R.steel[2]);
  b.vline(13, 26, 9, R.steel[4]);
  b.rect(27, 26, 4, 10, R.steel[1]);
  b.hline(10, 25, 22, R.steel[4]);
  for (let k = 0; k < 3; k++) b.rect(15 + ((k + f) & 1) * 4, 21 - k * 4, 6 - k, 2, mix(0x33505a, C.paper, 0.4 - k * 0.1));
  folk(b, 56, F, { skin: 3, top: C.paper, apron: R.red[1], legs: R.slate[1], hair: 0x2b2434, hat: 'cap', hatColour: C.paper, hands: f ? [[15, 23], [-17, 23]] : [[11, 19], [-13, 19]] });
  // Two, four, eight, sixteen: every pull doubles them.
  const [x0, x1, y, sag] = f ? [39, 72, 24, 20] : [43, 68, 28, 17];
  for (let i = 0; i <= x1 - x0; i++) for (let n = 0; n < 4; n++) {
    const h = y + Math.round(Math.sin((i / (x1 - x0)) * Math.PI) * (sag - n * 3));
    b.rect(x0 + i, h, 1, 2, n & 1 ? 0xf6e2b0 : 0xdca04e);
  }
  // Done for today: noodles over a rod, bowls in a tower.
  b.rect(76, 14, 22, 2, R.wood[3]);
  for (let x = 78; x < 97; x += 2) b.vline(x, 15, 14 + ((x * 5) % 4), x % 4 ? 0xe0b878 : 0xf6e2b0);
  table(b, 74, 41, 25, F);
  for (const [bx, n] of [[77, 3], [88, 2]] as const) for (let k = 0; k < n; k++) {
    b.rect(bx, 38 - k * 3, 9, 2, C.paper);
    b.rect(bx + 2, 40 - k * 3, 5, 1, R.lavender[2]);
    b.hline(bx, 39 - k * 3, 9, C.red);
  }
  lamp(b, 54, 9, R.red[1]);
});

const denim = room({ w: W, h: H, wall: 0x54443f, floor: R.wood[1], rim: 'timber', tint: R.wood, light: [58, 12, 42], lining: 'boards' }, (b, f) => {
  const blue = ramp(0x44689c);
  // Trousers for people who dig.
  b.hline(6, 11, 44, R.sand[2]);
  for (const x of [9, 23, 37]) {
    b.rect(x, 12, 11, 7, blue[2]);
    b.rect(x, 18, 5, 14, blue[2]);
    b.rect(x + 6, 18, 5, 14, blue[1]);
    b.vline(x, 12, 20, blue[4]);
    b.hline(x, 12, 11, blue[1]);
    b.px(x + 2, 15, C.taxi);
    b.px(x + 8, 15, C.taxi);
    b.hline(x, 31, 5, blue[4]);
    b.hline(x + 6, 31, 5, blue[4]);
  }
  b.rect(9, 42, 26, 5, blue[1]);
  b.rect(11, 38, 22, 4, blue[2]);
  b.hline(11, 38, 22, blue[4]);
  b.rect(14, 35, 16, 3, blue[1]);
  b.hline(14, 35, 16, blue[3]);
  b.rect(53, 40, 9, 2, R.wood[3]);
  b.rect(55, 42, 2, 5, R.wood[1]);
  b.rect(59, 42, 2, 5, R.wood[1]);
  folk(b, 57, F, { skin: 0, top: C.cream, legs: blue[1], hair: 0xd9cfc4, style: 'bun', sits: true, hands: f ? [[13, 13], [9, 12]] : [[11, 13], [8, 12]] });
  table(b, 65, 37, 32, F);
  // The machine that never drops a stitch.
  b.rect(74, 33, 18, 4, R.iron[2]);
  b.rect(86, 23, 6, 11, R.iron[2]);
  b.rect(74, 22, 18, 5, R.iron[2]);
  b.hline(74, 22, 18, R.iron[4]);
  b.rect(74, 27, 4, 2, R.iron[3]);
  b.vline(75, f ? 29 : 27, 5, R.steel[4]);
  b.hline(79, 24, 6, C.taxi);
  b.ring(94, 27, 4, 1.6, R.steel[3]);
  b.rect(f ? 94 : 93, f ? 23 : 30, 2, 2, C.red);
  b.rect(82, 18, 3, 4, C.taxi);
  b.poly([[66, 35], [80, 35], [80, 37], [70, 37], [66, 45], [62, 45]], blue[2]);
  b.hline(66, 35, 14, blue[4]);
  lamp(b, 58, 9, R.steel[1]);
});

const surf = room({ w: W, h: H, wall: 0x2f5560, floor: R.sand[1], rim: 'timber', tint: R.wood, light: [60, 12, 42], lining: 'boards' }, (b, f) => {
  const deck = (x: number, top: number, c: number, line: number): void => {
    const h = F - top;
    for (let j = 0; j < h; j++) {
      const u = (j + 0.5) / h;
      const w = Math.round(3.6 * Math.sin(Math.PI * (0.06 + u * 0.88)) ** 0.5);
      b.hline(x - w, top + j, w * 2 + 1, c);
      b.px(x - w, top + j, mix(c, C.paper, 0.4));
      b.px(x + w, top + j, mix(c, DARK, 0.3));
    }
    b.vline(x, top + 2, h - 3, line);
  };
  deck(14, 10, C.terracotta, C.cream);
  deck(24, 13, C.cream, R.teal[1]);
  deck(34, 8, R.teal[2], C.cream);
  b.hline(26, 24, 17, C.cream);
  b.rect(31, 24, 7, 2, C.cream);
  deck(93, 11, GOLD[2], C.red);
  // A long white blank, and curls all over the floor.
  for (const x of [54, 78]) {
    b.line(x, 38, x - 3, 46, R.wood[2]);
    b.line(x + 1, 38, x + 4, 46, R.wood[1]);
  }
  folk(b, 62 + (f ? 4 : 0), F, { skin: 3, top: C.paper, stripes: R.sky[2], legs: R.slate[2], hair: 0xe0b060, style: 'long', hands: [[9, 15], [6, 15]] });
  const x = 68 + (f ? 4 : 0);
  for (let i = 0; i < 44; i++) {
    const h = i < 4 || i > 40 ? 1 : i < 8 || i > 36 ? 2 : 3;
    b.rect(46 + i, 37 - (h >> 1) - (i > 39 ? 1 : 0), 1, h, C.paper);
  }
  b.hline(48, 38, 38, R.lavender[2]);
  b.rect(x + 1, 33, 8, 2, R.wood[1]);
  b.rect(x + 6, 31, 2, 2, C.red);
  for (const [i, j] of [[8, 31], [11, 29], [10, 34]] as const) b.rect(x + i + f, j - f, 2, 1, C.paper);
  for (let i = 0; i < 9; i++) b.rect(47 + ((i * 17) % 42), 45 + (i & 1), 3, 1, C.paper);
  lamp(b, 60, 10, R.red[1]);
});

const WATER = 0x1f5566;

/** Rounder than a box and longer than an egg. */
const cigar = (b: Bitmap, cx: number, cy: number, rx: number, ry: number, c: number): void => {
  for (let x = Math.floor(cx - rx); x <= cx + rx; x++) for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    if (Math.abs((x + 0.5 - cx) / rx) ** 3.2 + Math.abs((y + 0.5 - cy) / ry) ** 2.4 <= 1) b.px(x, y, c);
  }
};

const submarine = room({ w: 132, h: 64, wall: WATER, floor: 0x3c4a52, rim: 'rock', tint: R.slate, light: [66, 6, 60], glow: 0x9fe0d8 }, (b, f) => {
  for (let i = 0; i < 8; i++) {
    // Weed that leans with the current.
    const x = [14, 18, 23, 104, 109, 114, 119, 98][i]!;
    for (let k = 0; k < 7 + ((i * 5) % 6); k++) b.rect(x + Math.round(Math.sin(k * 0.7 + i + f * 0.7) * 1.2), 58 - k, 2, 1, k & 2 ? R.park[2] : R.park[1]);
  }
  const hull = R.brick;
  const top = ramp(0xb9b7a6);
  // Tower and the periscope that looks out up there.
  b.rect(70, 0, 2, 20, R.steel[3]);
  b.vline(71, 0, 20, R.steel[1]);
  b.poly([[55, 18], [57, 8], [82, 8], [85, 18]], top[1]);
  b.hline(57, 8, 25, top[3]);
  b.rect(62, 11, 4, 4, LAMP, MAT.glow);
  cigar(b, 66, 35, 52, 19, hull[2]);
  for (let x = 13; x < 119; x++) for (let y = 16; y < 55; y++) {
    if (b.get(x, y) !== hull[2]) continue;
    const under = y - 35 + (x > 66 ? (x - 66) * 0.1 : (66 - x) * 0.1);
    if (y === 37) b.px(x, y, C.cream);
    else if (y < 37) b.px(x, y, under < -11 ? top[3] : top[2]);
    else if (y > 46) b.px(x, y, hull[1]);
  }
  // The side is open like a tin.
  cigar(b, 66, 35, 45, 15.5, DARK);
  const inside = 0x5a4048;
  cigar(b, 66, 35, 44, 14.5, inside);
  for (let x = 21; x < 111; x++) for (let y = 20; y < 51; y++) if (b.get(x, y) === inside) {
    if (y > 45) b.px(x, y, y === 46 ? R.steel[3] : R.steel[1]);
    else if (Math.hypot(x - 84, y - 26) < 14) b.px(x, y, mix(inside, LAMP, Math.hypot(x - 84, y - 26) < 8 ? 0.24 : 0.12));
  }
  b.hline(28, 25, 32, R.steel[2]);
  // A bunk, and a kettle on the pipe.
  b.rect(98, 38, 10, 3, R.sand[2]);
  b.rect(98, 36, 4, 2, C.paper);
  b.hline(97, 41, 12, R.steel[3]);
  for (const [x, c] of [[33, C.mint], [40, C.taxi], [47, C.red]] as const) {
    b.rect(x - 1, 28, 5, 5, C.cream);
    b.line(x + 1, 30, x + (f ? 2 : 1), 29, DARK);
    b.rect(x, 35, 2, 2, c, MAT.glow);
  }
  // The eyepiece comes down to somebody who has been waiting for this.
  b.rect(70, 20, 2, 16, R.steel[4]);
  b.rect(68, 28, 6, 5, R.steel[2]);
  b.rect(66, 30, 3, 2, DARK);
  folk(b, 60, 46, { top: R.sky[3], legs: R.slate[1], hat: 'cap', hatColour: C.paper, beard: 0xd9cfc4, hands: f ? [[9, 12], [7, 11]] : [[8, 13], [8, 11]] });
  b.hline(65, 34, 11, R.steel[4]);
  folk(b, 92, 46, { skin: 2, top: C.cream, stripes: R.red[1], legs: R.slate[2], hat: 'beanie', hatColour: R.teal[2], left: true, hands: f ? [[8, 14], [7, 9]] : [[8, 12], [7, 7]] });
  b.ring(82, 36, 4.6, 1.4, GOLD[2]);
  b.vline(81, 40, 6, R.steel[2]);
  b.rect(83, 22, 3, 2, LAMP, MAT.glow);
  // Fins and the screw.
  b.poly([[19, 30], [11, 22], [11, 48], [19, 40]], top[1]);
  b.rect(9, 34, 4, 2, R.steel[2]);
  b.rect(8, f ? 27 : 31, 2, f ? 16 : 8, GOLD[2]);
  if (!f) b.rect(7, 30, 4, 10, GOLD[1]);
  for (const [x, y, s] of [[112, 17, 1], [118, 23, 0]] as const) {
    const o = f ? 1 : 0;
    b.oval(x + o, y, 3.6, 2, s ? GOLD[2] : C.terracotta);
    b.poly([[x + 3 + o, y], [x + 6 + o, y - 2], [x + 6 + o, y + 2]], s ? GOLD[1] : R.terracotta[1]);
    b.px(x - 2 + o, y - 1, DARK);
  }
  for (const [x, y] of [[6, 24], [10, 16], [14, 11]] as const) b.rect(x, y - f * 2, 2, 2, 0x9fe0d8);
});

const LION_UP = [
  '.....................bbbb...',
  '....................bLBBBbb.',
  '...................bLBKBBBnn',
  '...................bLBBBBWW.',
  '...................bLBBBB...',
  '..................bLBBBb....',
  '.................bLBBBBb....',
  '...............bbLBBBBBb....',
  '...........bbbbLLBBBBBBb....',
  '........bbbLLLLBBBBBBBBb....',
  '.....bbbLLBBBBBBBBBBBBBb....',
  '...bbLLBBBBBBBBBBBBddBb.....',
  '..bLBBBBBBBBBBBBBBddBBb.....',
  '.bLBBBBBBBBBBBBBBddBBb......',
  'dBBBBBBBBBBBBBBBddBBBbb.....',
  'ddd..dddddddddd.dddBBBBb....',
];
const LION_BARK = [
  '.......................nn...',
  '.....................bBBn.nn',
  '....................bLBBBWn.',
  '...................bLBKBBr..',
  '...................bLBBBrWW.',
  '..................bLBBBBBb..',
  '.................bLBBBBb....',
  ...LION_UP.slice(7),
];
const LION_FLAT = [
  '..............bbbbb.......',
  '..........bbbbLLLLBb......',
  '......bbbbLLLBBBBBBBbbbb..',
  '...bbbLLLBBBBBBBBBBBLBBBb.',
  '.bbLLBBBBBBBBBBBBBBBBKKBnn',
  'dBBBBBBBBBBBddBBBBBBBBBBW.',
  'ddddddddddddBBBddddddddd..',
];

const grotto = room({ w: 124, h: 58, wall: 0x26465e, floor: 0x1d4a5a, rim: 'rock', tint: R.slate, light: [92, 18, 46], glow: 0xffc890 }, (b, f) => {
  const w = b.w;
  // Water, and a ledge that everybody wants.
  for (let y = 43; y < 54; y++) for (let x = 5; x < w - 5; x++) if (b.get(x, y) >= 0 && depthOk(b, x, y)) b.px(x, y, mix(0x2a6a78, DARK, (y - 43) * 0.05));
  for (let i = 0; i < 9; i++) b.hline(8 + ((i * 37 + f * 3) % (w - 28)), 45 + ((i * 5) % 8), 8, i & 1 ? 0x4a94a0 : 0x3a8090);
  b.poly([[23, 47], [27, 41], [34, 38], [97, 38], [101, 41], [108, 43], [110, 49], [97, 51], [80, 49], [62, 52], [44, 50], [30, 51]], R.slate[1]);
  b.poly([[28, 42], [34, 38], [97, 38], [101, 41], [88, 43], [72, 41], [56, 44], [42, 42], [34, 45]], R.slate[2]);
  b.hline(34, 38, 63, R.slate[3]);
  b.hline(27, 41, 5, R.slate[3]);
  for (const [x, y] of [[48, 47], [70, 46], [90, 47]] as const) b.hline(x, y, 9, R.slate[0]);
  const key = (r: number): Readonly<Record<string, number>> => {
    const k = ramp(r);
    return { b: k[1], L: k[4], B: k[2], d: k[0], K: DARK, n: 0x2a2030, W: C.paper, r: C.red };
  };
  b.art(29, 23, f ? LION_BARK : LION_UP, key(0x9a6a52));
  b.art(66, 32, LION_FLAT, key(0xb98a62));
  b.art(5, 40 - f, ['...bbbb...', '..bLBBBb..', '.bLBKBBnn.', '.bLBBBBWW.', 'bLBBBBBb..', 'bBBBBBBb..'], key(0x7a5a58));
  if (f) b.art(60, 13, ['L.L', '.L.', 'L..'], { L: C.cream });
  else b.art(83, 24, ['LLL', '.L.', 'LLL'], { L: C.cream });
  // Somebody left a light on.
  b.vline(92, 6, 7, DARK);
  b.rect(89, 13, 7, 8, GOLD[1]);
  b.rect(90, 14, 5, 6, LAMP, MAT.glow);
  b.hline(88, 12, 9, R.wood[1]);
  b.hline(88, 21, 9, R.wood[1]);
});
/** Water stays inside the rock. */
const depthOk = (b: Bitmap, x: number, y: number): boolean => b.get(x - 3, y) >= 0 && b.get(x + 3, y) >= 0;

/** The hull is the wall: ships were left lying here, and houses were built on top. */
const hold: Draw = (f) => {
  const w = 116;
  const h = 58;
  const b = new Bitmap(w, h);
  const wood = R.wood;
  const wall = 0x46323a;
  const half = (y: number): number => 57 - Math.round(26 * Math.max(0, (y - 14) / 40) ** 2.6);
  for (let y = 3; y < h; y++) {
    const r = half(y);
    for (let x = 58 - r; x < 58 + r; x++) {
      const e = Math.min(x - (58 - r), 57 + r - x);
      const floor = y >= 50;
      let c: number = wall;
      if (e < 5 || y > 54) c = e < 1 ? wood[0] : (y + (e >> 1)) % 7 === 0 ? mix(wood[0], DARK, 0.4) : e > 3 ? mix(wood[0], DARK, 0.5) : wood[1];
      else if (floor) c = y === 50 ? wood[3] : wood[1];
      else {
        const d = Math.hypot((x - 58) * 0.8, y - 16) / 40;
        const lit = d < 0.4 ? 0.2 : d < 0.7 ? 0.12 : d < 1 ? 0.05 : 0;
        c = mix(wall, LAMP, lit);
        if (y % 8 === 5) c = mix(c, DARK, 0.26);
        // Ribs.
        if (Math.abs(x - 58) % 19 < 3 && Math.abs(x - 58) > 12) c = mix(wood[1], LAMP, lit * 0.6);
      }
      b.px(x, y, c);
    }
  }
  b.rect(0, 0, w, 5, wood[2]);
  b.hline(0, 0, w, wood[3]);
  b.hline(0, 5, w, wood[0]);
  for (let x = 8; x < w; x += 24) b.rect(x, 1, 1, 4, wood[0]);
  cask(b, 26, 43, 7.5);
  cask(b, 41, 43, 7.5);
  cask(b, 33.5, 30.5, 7.5);
  b.rect(47, 44, 3, 2, GOLD[1]);
  folk(b, 60, 50, { skin: 1, top: R.park[2], apron: R.sand[2], hair: 0xd9cfc4, style: 'bald', beard: 0xd9cfc4, left: true, hands: f ? [[8, 9], [5, 12]] : [[8, 8], [5, 12]] });
  b.rect(48, 47, 5, 4, C.cream);
  b.vline(49, 46, f ? 1 : 2, R.plum[4]);
  // The cat has had the hammock since the gold rush.
  const s = f ? 1 : 0;
  for (let i = 0; i <= 34; i++) {
    const y = 20 + Math.round(12 * Math.sin((i / 34) * Math.PI)) ;
    b.rect(70 + i + (i > 5 && i < 29 ? s : 0), y, 1, i > 5 && i < 29 ? 4 : 1, i > 5 && i < 29 ? (i & 2 ? C.cream : R.lavender[2]) : R.sand[3]);
  }
  b.art(77 + s, 25, ['................o.o.', '...oooooooo.....ooo.', '.ooOoOoOoOoooooooKKo', 'oooooooooooooooooWWo', 'ooWWoooooooWWWWooooo', '.oooooooooooooooooo.'], { o: C.terracotta, O: R.terracotta[1], K: DARK, W: C.paper });
  b.art(99, f ? 13 : 15, ['xxxx', '..x.', '.x..', 'xxxx'], { x: C.cream });
  crate(b, 72, 50, 11, 9);
  lamp(b, 58, 12, R.steel[1]);
  return b;
};

/** Iron ribs, panes of glass, warm water and striped bathing suits: closed long ago, says the city above. */
const baths = room({ w: 148, h: 66, wall: 0x35606a, floor: 0x8a9c98, rim: 'timber', tint: R.steel, light: [74, 22, 74], glow: 0xffe8b0 }, (b, f) => {
  const w = b.w;
  // The glass roof.
  for (let x = 5; x < w - 5; x++) {
    const u = Math.abs(x + 0.5 - w / 2) / (w / 2);
    const y = 17 + Math.round(9 * u ** 2.4);
    for (let j = 5; j < y; j++) b.px(x, j, x % 13 === 9 || y - j < 2 ? R.steel[3] : j === 5 ? DARK : (x + j) % 13 < 3 ? mix(C.sky, 0x35606a, 0.25) : mix(C.sky, 0x35606a, 0.6));
  }
  for (const x of [22, 48, 99, 125]) {
    const y = 17 + Math.round(9 * (Math.abs(x + 0.5 - w / 2) / (w / 2)) ** 2.4);
    b.rect(x, y, 2, 47 - y, R.steel[2]);
    b.line(x, y + 5, x - 4, y, R.steel[2]);
    b.line(x + 1, y + 5, x + 5, y, R.steel[2]);
  }
  // A gallery with somebody who only came to look.
  b.hline(6, 31, 34, R.steel[4]);
  b.rect(6, 41, 34, 3, R.wood[2]);
  for (let x = 8; x < 40; x += 4) b.vline(x, 32, 9, R.steel[3]);
  // Two pools, one above the other.
  b.rect(5, 48, w - 10, 14, 0x9fb0a8);
  b.hline(5, 48, w - 10, C.paper);
  const pool = (x: number, y: number, l: number, h: number): void => {
    b.rect(x, y, l, h, 0x4fb0ae);
    b.rect(x, y + (h >> 1), l, h - (h >> 1), 0x3a929a);
    b.hline(x, y, l, 0xa8e6da);
    for (let i = 0; i < l / 14; i++) b.hline(x + 2 + ((i * 17 + f * 3) % (l - 8)), y + 2 + ((i * 3) % (h - 3)), 5, 0x8ad8cf);
  };
  pool(9, 51, 50, 10);
  pool(68, 51, 72, 10);
  const swimmer = (x: number, y: number, cap: number): void => {
    b.rect(x, y - 5, 7, 6, 0xe8b08a);
    b.rect(x, y - 7, 6, 3, cap);
    b.hline(x + 1, y - 8, 4, cap);
    b.vline(x + 3, y - 3, 2, DARK);
    b.vline(x + 6, y - 3, 2, DARK);
    b.hline(x - 3, y + 1, 12, C.paper);
  };
  swimmer(20 + f, 52, C.red);
  swimmer(40 - f, 53, GOLD[2]);
  swimmer(82 + f * 2, 53, C.cream);
  // The slide, the tower and one brave man.
  b.rect(112, 38, 3, 10, R.wood[2]);
  b.rect(126, 38, 3, 10, R.wood[1]);
  for (let y = 41; y < 47; y += 3) b.hline(115, y, 11, R.wood[2]);
  b.rect(98, 36, 32, 2, R.wood[4]);
  b.hline(98, 38, 32, R.wood[0]);
  if (f) folk(b, 104, 36, { top: C.paper, stripes: C.red, legs: C.red, beard: 0x4a3038, left: true, hands: [[7, 21], [5, 22]] });
  else folk(b, 104, 36, { top: C.paper, stripes: C.red, legs: C.red, beard: 0x4a3038, left: true, hands: [[7, 12], [-5, 12]] });
  folk(b, 60, 48, { skin: 3, top: C.paper, stripes: R.sky[1], legs: R.sky[1], hair: 0x4a3038, style: 'bun', hands: f ? [[7, 22], [-5, 9]] : [[8, 19], [-5, 9]] });
  lamp(b, 76, 23, R.steel[1]);
});

/** The last car of a line that nobody remembers. It never got the news. */
const tram = room({ w: 134, h: 56, wall: 0x2f3450, floor: R.slate[0], rim: 'brick', tint: R.lavender, light: [104, 32, 40] }, (b, f) => {
  const cream = R.sand;
  const green = R.park;
  b.hline(5, 47, 124, R.steel[2]);
  b.rect(18, 13, 86, 4, green[1]);
  b.hline(20, 12, 82, green[3]);
  b.rect(14, 16, 94, 28, cream[1]);
  b.rect(14, 31, 94, 12, green[1]);
  b.hline(14, 31, 94, green[3]);
  b.hline(14, 16, 94, cream[3]);
  b.rect(10, 20, 4, 22, cream[0]);
  b.rect(108, 20, 4, 22, cream[1]);
  for (let i = 0; i < 6; i++) {
    const x = 19 + i * 14;
    b.rect(x, 19, 11, 11, 0x232b48);
    b.line(x + 1, 27, x + 7, 20, 0x36415f);
  }
  // The only passenger has made it a home.
  b.rect(61, 19, 25, 12, 0xc8965a, MAT.glow);
  b.rect(61, 19, 3, 12, R.red[1]);
  b.rect(83, 19, 3, 12, R.red[1]);
  b.art(66, 19, ['.g......g..', 'ggg....ggg.', 'gGGGGGGGGg.', 'gWWWGGWWWg.', 'KKKKGGKKKK.', 'KWKKGGKWKK.', 'gKKWWWWKKg.', '.gWWKKWWg..', '..ggggggg..', '.gGGGGGGGg.', '.gGGGGGGGg.', '.gGGGGGGGg.'], { g: R.lavender[1], G: R.lavender[2], K: DARK, W: C.paper });
  b.rect(77 + f, 27 - f, 4, 3, C.red);
  b.rect(108, 33, 4, 4, LAMP, MAT.glow);
  for (let i = 0; i < 16; i++) if (b.get(113 + i, 34) >= 0) for (let j = -((i >> 2) + 1); j <= (i >> 2) + 2; j++) if (113 + i < 129 && (i + j) & 1) b.px(113 + i, 35 + j, mix(b.get(113 + i, 35 + j), LAMP, 0.34 - i * 0.015));
  for (const x of [24, 82]) {
    b.rect(x, 42, 20, 3, R.iron[2]);
    b.oval(x + 4, 45, 3.4, 3.4, R.steel[1]);
    b.oval(x + 16, 45, 3.4, 3.4, R.steel[1]);
  }
  // Webs, dust, and roots that have found the way in.
  for (let k = 0; k < 5; k++) b.line(6, 14 + k * 2, 14 - k, 12, R.lavender[1]);
  for (let x = 24; x < 98; x += 5) if ((x * 7) % 3) b.rect(x, 11, 4, 1, R.lavender[2]);
  for (const [x, l] of [[34, 6], [38, 9], [62, 5], [92, 7]] as const) b.line(x, 5, x + 2, 5 + l, R.brown[2]);
});

/** The winding house, without its wheels: those turn by themselves in front of it. */
const winding = room({ w: 148, h: 70, wall: 0x4a3a44, floor: R.slate[1], rim: 'brick', tint: R.brick, light: [74, 16, 62] }, (b) => {
  for (const x of [28, 74, 120]) {
    b.poly([[x - 3, 36], [x + 3, 36], [x + 9, 65], [x - 9, 65]], R.iron[1]);
    b.line(x - 3, 36, x - 9, 64, R.iron[4]);
  }
  b.rect(5, 15, 138, 3, R.steel[1]);
  b.hline(5, 15, 138, R.steel[3]);
  // The cable goes over one wheel and under the next.
  for (const y of [19, 20]) b.hline(28, y, 46, y & 1 ? R.steel[4] : R.steel[2]);
  for (const y of [58, 59]) b.hline(74, y, 46, y & 1 ? R.steel[3] : R.steel[1]);
});

/** One of the big wheels. It looks the same again after a sixth of a turn. */
export const bigWheel = (turn: number): Bitmap => {
  const b = new Bitmap(41, 41);
  const c = 20.5;
  b.ring(c, c, 20.4, 5, R.wood[0]);
  b.ring(c, c, 19.6, 3.2, GOLD[2]);
  b.ring(c, c, 19.6, 1, R.steel[4]);
  for (let i = 0; i < 6; i++) {
    const a = ((i + turn) / 6) * Math.PI * 2;
    const [dx, dy] = [Math.cos(a), Math.sin(a)];
    for (let r = 3; r < 17; r += 0.5) {
      b.rect(c + dx * r - 1, c + dy * r - 1, 2, 2, GOLD[1]);
    }
    for (let r = 3; r < 17; r += 0.5) b.px(c + dx * r - 1, c + dy * r - 1, GOLD[3]);
  }
  b.oval(c, c, 5, 5, R.red[1]);
  b.oval(c - 0.5, c - 0.5, 3.4, 3.4, C.red);
  b.oval(c, c, 1.4, 1.4, R.steel[4]);
  return b;
};

/** Somebody with an oil can, in front of the wheels. */
export const oiler = (f: number): Bitmap => {
  const b = new Bitmap(44, 40);
  folk(b, 14, 40, { skin: 1, top: R.sky[1], legs: R.sky[1], apron: R.slate[1], hat: 'cap', hatColour: R.brown[2], beard: 0xd9cfc4, hands: f ? [[13, 21], [6, 12]] : [[12, 18], [6, 12]] });
  const y = f ? 14 : 18;
  b.rect(26, y, 5, 5, C.red);
  b.hline(26, y, 5, R.red[3]);
  b.line(31, y + 1, 37, y - 3, R.steel[4]);
  if (f) b.px(38, y, LAMP, MAT.glow);
  return b;
};

/** The channel under the tracks, 48 long: concrete lips, darkness, a bracket. The cable and the pulleys are drawn into it. */
export const channel = (): Bitmap => {
  const b = new Bitmap(48, 11);
  b.rect(0, 0, 48, 11, 0x0e1428);
  b.hline(0, 0, 48, R.steel[1]);
  b.hline(0, 1, 48, DARK);
  b.hline(0, 9, 48, R.steel[1]);
  b.hline(0, 10, 48, R.steel[0]);
  b.rect(22, 1, 4, 8, R.iron[2]);
  b.vline(22, 1, 8, R.iron[4]);
  return b;
};

/** Twisted steel: the strands come again every 12 pixels, so it can slide along without an end. */
export const rope = (): Bitmap => {
  const b = new Bitmap(24, 2);
  for (let x = 0; x < 24; x++) {
    const o = x % 12;
    b.px(x, 0, o < 3 ? C.cream : o % 4 < 2 ? R.steel[4] : R.steel[3]);
    b.px(x, 1, (o + 1) % 4 < 2 ? R.steel[2] : R.steel[1]);
  }
  return b;
};

export const pulley = (turn: number): Bitmap => {
  const b = new Bitmap(7, 7);
  b.oval(3.5, 3.5, 3.5, 3.5, GOLD[1]);
  b.oval(3.5, 3.5, 2.3, 2.3, R.brown[1]);
  const a = turn * Math.PI;
  b.line(3.5 - Math.cos(a) * 2.4, 3.5 - Math.sin(a) * 2.4, 3.5 + Math.cos(a) * 2.4, 3.5 + Math.sin(a) * 2.4, GOLD[3]);
  return b;
};

export const CITY_ROOMS: Readonly<Record<string, Draw>> = {
  fortune, tavern, garage, lightshow, pottery, pinata, lucha, bakery, darkroom, posters, chocolate, noodles, denim, surf, submarine, grotto, hold, baths, tram, winding,
};

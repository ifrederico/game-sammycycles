import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { BIG, TINY, paintText, textWidth } from '../../Font.ts';
import { C, R, type Ramp } from '../../Palette.ts';
import { DOOR, STONE, awning, board, bucket, bust, crate, front, frontDoor, label, pendant } from '../../BlockArt.ts';
import type { Draw } from '../Pack.ts';
import { BRICK, COBALT, CREAM, LIME, MANGO, MARIGOLD, PINK, TURQUOISE, VIOLET, onto, show, tiles } from './Kit.ts';

/** The shops of the Mission, 48 tall. Lamps have just been lit, so that every window is a small stage. */

const AMBER = [0xc98a5c, 0x9f6547, 0xc56c52] as const;
const UMBER = [0xa0674a, 0x7a493b, 0xa9574a] as const;
const HONEY = [0xe3a877, 0xb97c57, 0xdf8566] as const;
const NIGHT: Ramp = [0x1c1a3c, 0x2a2450, 0x3a3268, 0x5a4c8a, 0x8a78b4];

/** A sign that shines from inside: board, border and one word. */
export const lightbox = (b: Bitmap, x: number, y: number, w: number, text: string, face: number, ink: number, rim: number): void => {
  b.rect(x, y, w, 13, rim).hline(x, y, w, mix(rim, C.paper, 0.45)).rect(x + 1, y + 1, w - 2, 11, mix(face, 0xc8643c, 0.16), MAT.glow);
  b.hline(x + 1, y + 1, w - 2, mix(face, C.paper, 0.3), MAT.glow);
  // The letters do not shine, or the word drowns in its own light.
  label(b, x, y + 3, w, text, mix(ink, 0x2a1c48, 0.35), BIG);
};

const taqueria: Draw = (b) => {
  front(b, BRICK);
  tiles(b, 1, 41, b.w - 2, 7, 0x2a62c8, 0xffd23e);
  show(b, 4, 18, 45, 21);
  // Al pastor on its spit, the red glow behind it.
  b.rect(6, 20, 11, 15, 0xff6a3a, MAT.glow).vline(11, 18, 18, R.steel[1]);
  for (let j = 0; j < 12; j++) {
    const half = 5 - Math.floor(j * 0.32);
    b.hline(11 - half, 23 + j, half * 2 + 1, j % 3 === 2 ? 0x8e3226 : 0xc8502e).px(11 - half, 23 + j, 0xf08a4a);
  }
  b.rect(9, 20, 5, 3, 0xffd23e).hline(10, 19, 3, 0x3fae5a);
  // The cook, and a tortilla in the air.
  bust(b, 34, 36, 15, { shirt: 0xfff3d9, hair: 0x3a2433, style: 'kerchief', hat: 0xe23c48, apron: 0x2fa89c, skin: AMBER, left: true });
  b.oval(24, 23, 4.5, 2, 0xfff0c8).hline(21, 24, 7, 0xe0b36a);
  b.rect(4, 36, 45, 3, R.steel[3]).hline(4, 36, 45, 0xe8e4dc);
  b.rect(19, 34, 13, 2, 0x2f2a48).oval(22.5, 34, 3, 1.3, 0xffe8b8).oval(29, 34, 3, 1.3, 0xffe8b8);
  for (let k = 0; k < 4; k++) b.hline(41, 35 - k * 2, 7, k % 2 ? 0xe0b36a : 0xffe8b8).hline(41, 34 - k * 2, 7, 0xfff0c8);
  frontDoor(b, 54, 48, DOOR.green, 1, 'glass', 14, 29);
  lightbox(b, 2, 2, 68, 'TAQUERIA', 0xffd23e, 0xb3202c, 0xc02c3a);
};

/** A sweet bun with the shell pattern pressed into its sugar. */
const concha = (b: Bitmap, x: number, y: number, c: number): void => {
  b.oval(x + 4, y + 3, 4, 3, 0xc07a3a).oval(x + 4, y + 2.4, 3.6, 2.4, c);
  for (const i of [2, 4, 6]) b.vline(x + i, y + 1, 3, mix(c, 0x8a4a3a, 0.4));
  b.px(x + 2, y, C.paper);
};

const panaderia: Draw = (b) => {
  front(b, PINK);
  tiles(b, 1, 41, b.w - 2, 7, 0xfff0d8, 0xf0508c);
  show(b, 22, 18, 46, 21, 0xffe6ac, 0xf0a85c);
  bust(b, 28, 38, 18, { shirt: 0x2fa89c, hair: 0x3a2433, style: 'bun', apron: 0xfff3d9, skin: HONEY });
  const sugar = [0xff8ab0, 0xfff0d8, 0xffd25a, 0x8a5238];
  for (const [k, y] of [21, 28, 35].entries()) {
    for (let i = 0; i < 4; i++) concha(b, 35 + i * 8, y - 1, sugar[(i + k) % 4]!);
    b.hline(34, y + 5, 34, R.wood[1]).hline(34, y + 4, 34, R.wood[3]);
  }
  frontDoor(b, 4, 48, DOOR.wine, 1, 'glass', 14, 29);
  lightbox(b, 2, 2, 68, 'PANADERIA', 0xfff0d0, 0xb02458, 0xd83a78);
  // The accent on the i.
  b.rect(2 + Math.floor((68 - textWidth(BIG, 'PANADERIA')) / 2) + textWidth(BIG, 'PANADER') + 2, 3, 2, 1, 0x812150);
};

export const fruit = (b: Bitmap, x: number, y: number, w: number, c: number, r = 1.8): void => {
  for (let j = 0; j < 3; j++) for (let i = 0; i < (w - 1) / (r * 2); i++) {
    const cx = x + r + i * r * 2 + (j % 2) * r;
    if (cx + r <= x + w + 1) b.oval(cx, y + j * 2, r, r, j === 0 ? mix(c, C.paper, 0.18) : c).px(cx - 0.6, y + j * 2 - 1, mix(c, C.paper, 0.6));
  }
  crate(b, x, y + 4, w, 5);
};

const frutas: Draw = (b) => {
  front(b, LIME);
  show(b, 2, 22, 68, 20, 0xffe09a, 0xc87a44);
  bust(b, 58, 38, 14, { shirt: 0xf08a3c, hair: 0x4a3340, style: 'cap', hat: 0x2a62c8, apron: 0xfff3d9, skin: UMBER, left: true });
  // Bananas and chillies hang from the beam.
  for (const x of [8, 24, 40]) b.vline(x, 22, 2, 0x4a3340).poly([[x - 3, 24], [x + 3, 24], [x + 5, 30], [x + 2, 31], [x, 27], [x - 2, 31], [x - 5, 30]], 0xffd23e).hline(x - 2, 24, 4, 0x7a8a2e);
  for (const x of [16, 32, 48]) for (let j = 0; j < 7; j++) b.hline(x - 2 + (j % 2), 23 + j, 3, j % 2 ? 0xe02a3c : 0xb01c34);
  fruit(b, 3, 32, 15, 0xff8a2a);
  fruit(b, 20, 32, 15, 0x7ac043);
  fruit(b, 37, 32, 15, 0xf04a3c);
  fruit(b, 3, 40, 20, 0xf6b52e, 2.2);
  fruit(b, 25, 40, 20, 0x3a9a4a, 2.8);
  fruit(b, 47, 40, 22, 0xe8486a, 2.2);
  awning(b, 0, 13, 72, 9, LIME, CREAM, 6);
  board(b, 2, 2, 68, 11, COBALT);
  label(b, 2, 4, 68, 'FRUTAS', 0xfff0b8, BIG, MAT.glow);
  for (const x of [9, 61]) b.oval(x, 7.5, 3, 3, 0xff8a2a, MAT.glow).px(x, 4, 0x7ac043, MAT.glow);
};

const flores: Draw = (b) => {
  front(b, VIOLET);
  tiles(b, 1, 41, b.w - 2, 7, 0x2fae7a, 0xfff0d8);
  show(b, 4, 18, 46, 21, 0xffe6b8, 0xd07a6a);
  bust(b, 27, 38, 17, { shirt: 0xf6b52e, hair: 0x3a2433, style: 'long', apron: 0x2f8a5e, skin: AMBER });
  // Marigolds, roses and callas up to the lintel.
  const posy = (x: number, y: number, c: number, z: number): void => {
    for (const [dx, dy, k] of [[0, 3, c], [5, 1, z], [10, 3, c], [3, 6, z], [8, 6, c]] as const) b.rect(x + dx, y + dy + 2, 1, 6, 0x2f8a4e).oval(x + dx, y + dy, 2.6, 2.4, k).px(x + dx - 1, y + dy - 1, mix(k, C.paper, 0.6));
  };
  posy(6, 19, 0xff9a2a, 0xffc83c);
  posy(37, 19, 0xf0407c, 0xffffe8);
  posy(6, 28, 0xe02a4c, 0xff7a9a);
  posy(37, 28, 0xff9a2a, 0xffc83c);
  bucket(b, 4, 40, 0xf0407c, 0xfff0d8);
  bucket(b, 13, 40, 0xff9a2a, 0xffc83c);
  bucket(b, 22, 40, 0xe02a4c, 0xff8ab0);
  bucket(b, 34, 40, 0xfff3e0, 0xffd23e);
  bucket(b, 43, 40, 0x9a5ad0, 0xff8ab0);
  frontDoor(b, 54, 48, DOOR.green, 1, 'glass', 14, 29);
  lightbox(b, 2, 2, 68, 'FLORES', 0xff8ab8, 0x7a1c5c, 0x5e2a8a);
};

const discos: Draw = (b) => {
  front(b, NIGHT);
  tiles(b, 1, 41, b.w - 2, 7, 0x1c1a3c, 0xf0407c);
  show(b, 4, 18, 26, 21, 0xff9ac0, 0x9a4ac0);
  const sleeve = (x: number, y: number, a: number, z: number): void => {
    b.rect(x, y, 8, 8, a).hline(x, y, 8, mix(a, C.paper, 0.45)).oval(x + 4, y + 4, 2.4, 2.4, z);
  };
  for (const [i, [a, z]] of ([[0xffd23e, 0x2a1c48], [0x1fb8ae, 0xfff0d8], [0xe23c48, 0xffd23e], [0xfff0d8, 0xf0407c], [0x3264d2, 0xff8a3c], [0xff8a3c, 0x7a2a7c]] as const).entries()) sleeve(5 + (i % 3) * 8 + (i % 3 ? i % 3 - 1 : 0), 20 + Math.floor(i / 3) * 10, a, z);
  frontDoor(b, 33, 48, DOOR.black, 1, 'glass', 12, 29);
  board(b, 1, 2, 46, 13, NIGHT);
  label(b, 2, 5, 44, 'DISCOS', 0xff6ab0, BIG, MAT.neon + 2);
};

/** Star with seven paper cones, as it hangs at every birthday. */
export const pinata = (b: Bitmap, x: number, y: number, r: number): void => {
  const hues = [0xf0407c, 0xffd23e, 0x1fb8ae, 0xff8a3c, 0x8a4cb8, 0x7ac043, 0x3264d2];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 - Math.PI / 2;
    const n = a + Math.PI / 2;
    b.poly([[x + Math.cos(n) * r * 0.34, y + Math.sin(n) * r * 0.34], [x + Math.cos(a) * r, y + Math.sin(a) * r], [x - Math.cos(n) * r * 0.34, y - Math.sin(n) * r * 0.34]], hues[k]!);
  }
  b.oval(x, y, r * 0.5, r * 0.5, 0xe02a4c).oval(x - 0.5, y - 0.5, r * 0.36, r * 0.36, 0xffd23e).oval(x - 0.5, y - 0.5, r * 0.18, r * 0.18, 0x3264d2);
};

const DONKEY = [
  '.a.a.......', '.aaa.......', 'aabba......', 'ccccc......', '.ddddcccc.a', '..aaaaaaaaa', '..bbbbbbbb.', '..cccccccc.', '..dd...dd..', '..aa...aa..', '..bb...bb..',
] as const;

const pinatas: Draw = (b) => {
  front(b, TURQUOISE);
  tiles(b, 1, 41, b.w - 2, 7, 0xffc42e, 0xe23c48);
  show(b, 3, 18, 34, 21, 0xffdc9a, 0xe0786a);
  // An open door, deep and bright, and everything that hangs in it.
  show(b, 43, 18, 24, 30, 0xffc46a, 0x9a4a5c);
  const key = { a: 0xf0407c, b: 0xffd23e, c: 0x3264d2, d: 0x7ac043 };
  for (const [x, y] of [[7, 26], [23, 28]] as const) b.vline(x + 5, 18, y - 18, 0x4a3340).art(x, y, DONKEY, key);
  for (const [x, y] of [[20, 25], [49, 26], [61, 30]] as const) b.vline(x, 18, y - 18, 0x4a3340);
  pinata(b, 20.5, 23, 6);
  pinata(b, 50, 26, 8);
  pinata(b, 61, 34, 7);
  board(b, 2, 2, 68, 13, BRICK);
  const x = 2 + Math.floor((68 - textWidth(BIG, 'PINATAS')) / 2);
  label(b, 2, 6, 68, 'PINATAS', 0xffe06a, BIG, MAT.glow);
  b.hline(x + textWidth(BIG, 'PI') + 1, 4, 5, 0xffe06a, MAT.glow);
};

const helados: Draw = (b) => {
  const mint: Ramp = [0x2c7a78, 0x5fb8a8, 0x9ae6cc, 0xbaf0d8, 0xe6fff0];
  front(b, mint);
  tiles(b, 1, 41, b.w - 2, 7, 0xfff0f4, 0xff7aa8);
  show(b, 4, 23, 40, 16, 0xfff0c8, 0xffa8a0);
  bust(b, 13, 36, 12, { shirt: 0xfff3d9, hair: 0x5a3a3a, style: 'cap', hat: 0xff7aa8, apron: 0xff7aa8, skin: HONEY });
  for (const [i, c] of [0xff7aa8, 0xfff0d8, 0x8a5238, 0x9ad66a, 0xffb52e].entries()) b.oval(22.5 + i * 5, 33, 2.6, 2.6, c).px(21 + i * 5, 31, C.paper);
  b.rect(4, 35, 40, 4, 0xfff3d9).hline(4, 35, 40, C.paper).hline(4, 38, 40, 0xd8a8a8);
  awning(b, 0, 15, 48, 7, PINK, CREAM, 6);
  board(b, 1, 2, 46, 13, PINK);
  label(b, 2, 5, 44, 'HELADOS', 0xfff6e2, BIG, MAT.glow);
};

const ferreteria: Draw = (b) => {
  front(b, COBALT);
  tiles(b, 1, 41, b.w - 2, 7, 0xffc42e, 0x3264d2);
  show(b, 22, 18, 46, 21, 0xffe0a0, 0xb87a54);
  // One of everything: pans, a saw, lamps, paint, brooms.
  for (const [x, r] of [[27, 4], [36, 3]] as const) b.vline(x, 18, 3, 0x3a3268).oval(x + 0.5, 24, r, r, 0x4a4a78).oval(x, 23.5, r - 1.4, r - 1.4, 0x7a7aa8);
  b.poly([[42, 21], [58, 23], [58, 26], [42, 25]], 0xd8e0e4).rect(58, 21, 5, 6, 0xc8502e).rect(60, 23, 1, 2, 0xffe0a0);
  for (const [i, c] of [0xe23c48, 0xffd23e, 0x1fb8ae, 0xf0407c, 0x7ac043].entries()) b.rect(24 + i * 6, 32, 5, 7, 0xe8e4dc).rect(24 + i * 6, 34, 5, 3, c).hline(24 + i * 6, 31, 5, c);
  for (const [x, c] of [[57, 0xffd23e], [63, 0xf08a3c]] as const) b.vline(x, 27, 9, 0x9a6a45).poly([[x - 2, 33], [x + 3, 33], [x + 4, 39], [x - 3, 39]], c);
  frontDoor(b, 4, 48, DOOR.mustard, 1, 'glass', 14, 29);
  board(b, 2, 2, 68, 13, MARIGOLD);
  b.rect(3, 3, 66, 11, MARIGOLD[2]);
  label(b, 2, 5, 68, 'HARDWARE', 0x1c2a6a, BIG);
  for (const x of [20, 52]) pendant(b, x, 14, 15);
};

const lavanderia: Draw = (b) => {
  const tile: Ramp = [0x3a6a8a, 0x6aa8c0, 0xa8dce4, 0xc8eeec, 0xf0fff8];
  front(b, tile);
  tiles(b, 1, 41, b.w - 2, 7, 0x1fa8b8, 0xfff0d8);
  show(b, 4, 18, 46, 21, 0xf0ffe8, 0x9ad8d0);
  // Who waits for the washing stands behind the machines.
  bust(b, 27, 33, 14, { shirt: 0xf0407c, hair: 0x3a2433, skin: AMBER });
  for (let i = 0; i < 4; i++) {
    b.rect(5 + i * 11, 29, 10, 10, 0xf0ece4).vline(14 + i * 11, 29, 10, 0xb8b4c4).oval(10 + i * 11, 35, 3.4, 3.4, 0x5a6a94).oval(10 + i * 11, 35, 2.4, 2.4, [0xf0407c, 0x3264d2, 0xffb52e, 0x1fb8ae][i]!).hline(6 + i * 11, 30, 4, 0x5a6a94);
  }
  frontDoor(b, 54, 48, DOOR.blue, 1, 'glass', 14, 29);
  lightbox(b, 2, 2, 68, 'LAUNDROMAT', 0xbaf4f0, 0x1c4a9a, 0x2a62c8);
};

const cafe: Draw = (b) => {
  front(b, MANGO);
  tiles(b, 1, 41, b.w - 2, 7, 0x8a3a5c, 0xffd23e);
  show(b, 4, 18, 26, 21);
  bust(b, 12, 36, 15, { shirt: 0x3264d2, hair: 0x2c2440, beard: true, apron: 0xfff3d9, skin: UMBER });
  b.rect(4, 35, 26, 4, R.wood[2]).hline(4, 35, 26, R.wood[4]);
  b.rect(19, 28, 9, 7, 0xe23c48).hline(19, 28, 9, 0xff8a7a).rect(21, 32, 5, 2, 0x3a2433).rect(15, 32, 3, 3, 0xfff6e2);
  frontDoor(b, 33, 48, DOOR.green, 1, 'glass', 12, 29);
  lightbox(b, 1, 2, 46, 'CAFE', 0xffe8b0, 0x8a2a3c, 0x8a3a5c);
};

/** 72 wide, so that every one of them fits under every house. */
export const WIDE: Readonly<Record<string, Draw>> = { taqueria, panaderia, frutas, flores, pinatas, ferreteria, lavanderia };
/** 48 wide, with room for a front door beside them. */
export const SLIM: Readonly<Record<string, Draw>> = { discos, helados, cafe };

export const SHOPS: Readonly<Record<string, readonly [number, Draw]>> = Object.fromEntries([
  ...Object.entries(WIDE).map(([n, d]) => [`mi-${n}`, [72, d]] as const), ...Object.entries(SLIM).map(([n, d]) => [`mi-${n}`, [48, d]] as const),
]);

/** The way up to the flats, 24 wide: iron gate, tiled steps, a lamp. */
export const entry = (r: Ramp, t: Ramp, door: Ramp, no: string): Draw => (b) => {
  b.rect(0, 0, 24, 48, r[2]).hline(0, 0, 24, t[4]).hline(0, 1, 24, t[2]).hline(0, 2, 24, r[1]).vline(23, 3, 45, r[1]);
  b.rect(3, 10, 18, 38, t[3]).vline(20, 10, 38, t[1]).rect(5, 12, 14, 36, r[0]);
  b.rect(6, 13, 12, 5, 0xffd98e, MAT.glow).hline(6, 18, 12, t[1]);
  onto(b, 5, 0, 14, 46, (d) => frontDoor(d, 0, 46, door, 40, 'panel', 14, 27));
  tiles(b, 4, 45, 16, 3, 0x2a62c8, 0xffd23e);
  b.rect(8, 4, textWidth(TINY, no) + 2, 7, C.navy);
  paintText(b, 9, 5, no, C.paper, TINY);
  b.hline(0, 47, 24, STONE[1]);
};

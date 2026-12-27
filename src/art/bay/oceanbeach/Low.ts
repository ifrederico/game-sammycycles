import { type Bitmap, mix } from '../../Bitmap.ts';
import { DOOR, ROOM, awning, bust, frontDoor, glow, label, pane } from '../../BlockArt.ts';
import { BIG } from '../../Font.ts';
import { C, ramp, type Ramp } from '../../Palette.ts';
import type { Draw } from '../Pack.ts';
import { CREAM, SHINGLE } from './Kit.ts';
import { boardUp } from './Lots.ts';

/** The low shops along the front, where people buy what they forgot to bring to the beach. */
const front = (b: Bitmap, wall: number, sign: number, text: string): void => {
  const r = ramp(wall);
  const s = ramp(sign);
  b.rect(0, 0, b.w, 48, r[2]).vline(0, 0, 48, r[4]).vline(b.w - 1, 0, 48, r[1]);
  for (let y = 17; y < 45; y += 4) b.hline(1, y, b.w - 2, mix(r[2], r[1], 0.45));
  b.rect(2, 2, b.w - 4, 11, s[2]).hline(2, 2, b.w - 4, s[4]).hline(2, 12, b.w - 4, s[0]);
  label(b, 2, 4, b.w - 4, text, C.paper, BIG);
  b.rect(0, 45, b.w, 3, r[1]).hline(0, 45, b.w, r[0]);
};

const RED = ramp(0xc4553f);
const TEAL = ramp(0x3f8f94);

const bucketAndSpade = (b: Bitmap, x: number, y: number, c: number): void => {
  const r: Ramp = ramp(c);
  b.rect(x, y, 7, 7, r[2]).vline(x, y, 7, r[4]).vline(x + 6, y, 7, r[1]).hline(x, y, 7, r[4]).hline(x + 1, y - 2, 5, CREAM[3]).rect(x, y - 1, 1, 1, CREAM[3]).rect(x + 6, y - 1, 1, 1, CREAM[3]);
};

export const LOW: Readonly<Record<string, readonly [w: number, draw: Draw]>> = {
  'ob-low-rental': [72, (b) => {
    front(b, 0x8fc4b4, 0x2f6f80, 'RENTALS');
    pane(b, 4, 16, 45, 26, 3, CREAM, ROOM);
    for (const [i, [c, stripe, tall]] of ([[0xf0b94f, 0xfff3d9, 23], [0xe8847a, 0x3f5f8c, 24], [0xfff3d9, 0xd9583f, 22], [0x59a39c, 0xfff3d9, 24], [0x6d92bd, 0xf0c868, 23]] as const).entries()) boardUp(b, 9 + i * 8, 42, tall, ramp(c), stripe);
    frontDoor(b, 54, 48, DOOR.mustard, 3, 'glass', 14, 30);
  }],
  'ob-low-fries': [72, (b) => {
    front(b, 0xf0cf8c, 0xc4553f, 'FRIES');
    awning(b, 3, 14, 46, 7, RED, CREAM, 5);
    b.rect(5, 21, 42, 16, 0x3a4966).rect(5, 21, 42, 2, 0x2a3552);
    bust(b, 17, 37, 13, { shirt: 0xfff3d9, hair: 0x6a4038, style: 'cap', hat: 0xd9583f, skin: [0xa8704f, 0x7f4f40, 0xb45c50] });
    for (const x of [28, 37]) {
      for (let i = 0; i < 6; i++) b.vline(x + i, 27 + ((i * 3) % 4), 5, i % 2 ? 0xf6d34a : 0xe8b03a);
      b.poly([[x - 1, 30], [x + 7, 30], [x + 6, 37], [x, 37]], 0xd9583f).rect(x + 2, 31, 2, 6, CREAM[4]);
    }
    b.rect(3, 37, 47, 3, SHINGLE[3]).hline(3, 37, 47, SHINGLE[4]).hline(3, 39, 47, SHINGLE[1]);
    frontDoor(b, 54, 48, DOOR.blue, 2, 'panel', 14, 30);
  }],
  'ob-low-toys': [72, (b) => {
    front(b, 0xf0a890, 0x4f7fb0, 'BUCKETS');
    pane(b, 4, 16, 45, 26, 5, CREAM, ROOM);
    glow(b, 4, 16, 45, 1, 0xffe2a8);
    for (const [i, c] of [0xd9583f, 0xf0c04c, 0x59a39c, 0xe8847a, 0x6d92bd].entries()) bucketAndSpade(b, 6 + i * 9, 34, c);
    b.hline(4, 41, 45, SHINGLE[3]).hline(4, 30, 45, SHINGLE[3]);
    // A beach ball, a ring to swim with, a spade.
    b.oval(12, 24.5, 5, 5, 0xfff3d9).poly([[12, 20], [16, 22], [16, 27], [12, 29]], 0xd9583f).rect(8, 22, 2, 5, 0x4f7fb0);
    b.ring(27, 24.5, 5, 2, 0xf0c04c).rect(26, 19, 2, 3, 0xd9583f).rect(26, 27, 2, 3, 0xd9583f);
    b.vline(40, 18, 8, SHINGLE[4]).rect(38, 25, 5, 5, 0x59a39c);
    frontDoor(b, 54, 48, DOOR.wine, 1, 'glass', 14, 30);
  }],
  'ob-low-wool': [72, (b) => {
    // The Pacific is cold here all year, and the fog comes at four.
    front(b, 0xf2e4c8, 0x3f8f94, 'BEANIES');
    pane(b, 22, 16, 45, 26, 6, TEAL, ROOM);
    for (const [i, c] of [0xd9583f, 0x4f7fb0, 0xf0c04c, 0x59a39c, 0xe8847a, 0x8a78a8].entries()) {
      const x = 25 + (i % 3) * 14;
      const y = 19 + Math.floor(i / 3) * 12;
      const r = ramp(c);
      b.art(x, y, ['....pp....', '...cccc...', '..lccccc..', '.lccccccc.', '.lccccccc.', 'rRrRrRrRrR', 'rRrRrRrRrR'], { p: CREAM[4], c: r[2], l: r[4], r: r[1], R: r[2] });
    }
    b.hline(22, 27, 45, SHINGLE[3]).hline(22, 39, 45, SHINGLE[3]);
    frontDoor(b, 5, 48, RED, 1, 'glass', 14, 30);
  }],
  'ob-low-scoops': [48, (b) => {
    front(b, 0xf4b8b4, 0xd8607c, 'SCOOPS');
    awning(b, 1, 14, 46, 7, TEAL, CREAM, 5);
    pane(b, 4, 22, 40, 18, 4, CREAM, ROOM);
    bust(b, 14, 40, 14, { shirt: 0xfff3d9, hair: 0xd9a04c, style: 'bow', hat: 0x59a39c });
    for (const [x, c] of [[24, 0xf08aa4], [31, 0xa9d8b0], [38, 0x7a4a3c]] as const) b.oval(x + 2.5, 32, 3, 3, c).rect(x + 1, 30, 1, 1, mix(c, C.paper, 0.6)).poly([[x, 34], [x + 5, 34], [x + 2.5, 40]], 0xe0a45c);
    b.rect(3, 40, 42, 2, CREAM[4]);
  }],
  'ob-low-towels': [72, (b) => {
    front(b, 0xc9d9e6, 0xc4553f, 'TOWELS');
    pane(b, 4, 16, 45, 26, 7, CREAM, ROOM);
    b.hline(4, 18, 45, SHINGLE[4]);
    // Folded once over a pole; every pattern hangs a little lower than the last.
    for (const [i, [c, stripe]] of ([[0xf0c04c, 0xfff3d9], [0x59a39c, 0xf0c868], [0xfff3d9, 0xe8715a], [0x6d92bd, 0xfff3d9]] as const).entries()) {
      const r = ramp(c);
      const x = 7 + i * 10;
      const h = 17 + (i % 2) * 3;
      b.rect(x, 17, 8, h, r[2]).hline(x, 17, 8, r[4]).vline(x + 7, 18, h - 1, r[1]);
      for (let y = 21; y < 15 + h; y += 5) b.rect(x, y, 8, 2, stripe);
      for (let q = 0; q < 8; q += 2) b.rect(x + q, 17 + h, 1, 1, r[3]);
    }
    b.hline(4, 41, 45, SHINGLE[3]);
    frontDoor(b, 54, 48, TEAL, 2, 'glass', 14, 30);
  }],
  'ob-low-cards': [72, (b) => {
    front(b, 0xf6e6b8, 0x4f7fb0, 'POSTCARDS');
    pane(b, 22, 16, 45, 26, 8, CREAM, ROOM);
    glow(b, 22, 16, 45, 1, 0xffe2a8);
    // The same beach twelve times over: by day, at sunset, at night, and in the fog, as it was.
    for (let i = 0; i < 12; i++) {
      const x = 25 + (i % 4) * 10;
      const y = 19 + Math.floor(i / 4) * 7;
      const [sky, sea, sun] = ([[0x9fd0e6, 0x4f9fb0, 0xfff3d9], [0xf4a878, 0x6a6a9a, 0xffe08a], [0x3f4f7c, 0x2f3f62, 0xf6e6b8], [0xd5dbe0, 0xa3b4c0, 0xe6e8e8]] as const)[(i * 7 + (i >> 2)) % 4]!;
      b.rect(x, y, 8, 5, sky).rect(x, y + 3, 8, 1, sea).hline(x, y + 4, 8, 0xf0d9a0).rect(x + 2 + (i % 3) * 2, y + 1, 1, 1, sun);
    }
    b.hline(22, 41, 45, SHINGLE[3]);
    frontDoor(b, 5, 48, DOOR.mustard, 4, 'glass', 14, 30);
  }],
  'ob-low-picnic': [72, (b) => {
    front(b, 0xb9cf9c, 0x7a4a5c, 'PICNIC');
    awning(b, 3, 14, 46, 7, ramp(0x7a4a5c), CREAM, 5);
    b.rect(5, 21, 42, 17, 0x3a4966).rect(5, 21, 42, 2, 0x2a3552);
    bust(b, 38, 38, 14, { shirt: 0xe8847a, hair: 0x2f2a3c, style: 'bun', skin: [0xa8704f, 0x7f4f40, 0xb45c50], apron: 0xfff3d9 });
    // A basket with a loaf that does not fit, and lemonade.
    b.ring(15, 30, 7, 1, SHINGLE[1]).rect(7, 31, 17, 7, SHINGLE[3]).hline(7, 31, 17, SHINGLE[4]).hline(7, 34, 17, SHINGLE[2]).hline(7, 37, 17, SHINGLE[1]);
    b.poly([[17, 31], [23, 24], [25, 26], [21, 31]], 0xd99a54).line(20, 28, 22, 29, 0xf0c98a);
    b.rect(8, 31, 5, 4, CREAM[4]).rect(8, 31, 2, 2, 0xd9583f).rect(10, 33, 2, 2, 0xd9583f);
    b.rect(27, 30, 4, 8, 0xf6d86a).hline(28, 29, 2, CREAM[4]).vline(27, 30, 8, 0xfbeeb0);
    b.rect(3, 38, 47, 3, SHINGLE[3]).hline(3, 38, 47, SHINGLE[4]).hline(3, 40, 47, SHINGLE[1]);
    frontDoor(b, 54, 48, DOOR.blue, 5, 'glass', 14, 30);
  }],
  'ob-low-sandals': [72, (b) => {
    front(b, 0xe9b98a, 0x3f8f94, 'SANDALS');
    pane(b, 4, 16, 45, 26, 9, CREAM, ROOM);
    for (const [i, c] of [0xd9583f, 0x59a39c, 0xf0c04c, 0x6d92bd, 0xf4b8b4, 0x8a78a8].entries()) {
      const x = 8 + (i % 3) * 14;
      const y = 19 + Math.floor(i / 3) * 12;
      // Seen from above, a pair each, with the strap where the toes go.
      for (const q of [0, 5]) b.rect(x + q, y, 4, 8, c).rect(x + q, y + 5, 4, 1, mix(c, C.navy, 0.25)).rect(x + q + 1, y + 1, 1, 1, CREAM[4]).rect(x + q, y + 2, 1, 2, CREAM[4]).rect(x + q + 2, y + 2, 1, 2, CREAM[4]);
    }
    b.hline(4, 28, 45, SHINGLE[3]).hline(4, 40, 45, SHINGLE[3]);
    frontDoor(b, 54, 48, DOOR.wine, 6, 'glass', 14, 30);
  }],
};

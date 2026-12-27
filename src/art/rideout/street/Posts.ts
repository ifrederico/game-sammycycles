import type { Atlas } from '../../Atlas.ts';
import { Bitmap, mix } from '../../Bitmap.ts';
import { BIG, TINY, textWidth } from '../../Font.ts';
import { C, R, type Ramp } from '../../Palette.ts';
import { bough, crown, underCrown, WOODS, type Cloud, type Tones } from '../../bay/park/Brush.ts';
import { plant } from '../../Figure.ts';
import { drawCommuters } from '../../people/Commuters.ts';
import { drawStrollers } from '../../people/Strollers.ts';
import { GLOW, LAMP, bulbs, make, neon, say, sayIn, tone, type Draw } from './Kit.ts';
import { GREENS } from './Park.ts';
import { brush, cab, cup, dumpling, goose, slice, star } from './Signs.ts';

/** Whatever stands upright beside the street or hangs over it, and faces us. */

const INK = 0x1d2140;
/** The line round everybody who comes from the pavements of the other rides. */
const OUTLINE = 0x141a30;
const IRON: Ramp = [0x1b2138, 0x283250, 0x3a4768, 0x55658a, 0x8797b2];
const GREEN: Ramp = [0x17383c, 0x23564e, 0x347a5e, 0x5aa078, 0x9ccfa0];

/** Name, size, anchor (middle of the bottom edge unless given), drawing. */
type Piece = readonly [w: number, h: number, draw: Draw, ax?: number, ay?: number];

// ------------------------------------------------------------------------------------------------ trees

/** The darker of the street trees. Its underside passes close by overhead, and there anything darker is a black slab. */
const SHADE: Tones = [0x2b4c48, 0x34604c, 0x467a50, 0x679a54, 0x9fbc62];

/** A street tree: a clear stem, and a crown that reaches out over the road well above everybody's head. */
const tree = (seed: number, tones: Tones, lean: number): Piece => [112, 154, (b) => {
  const f = 56;
  bough(b, [f, 154], [f - lean, 122], [f, 78], 8, 5, WOODS.plane, 5);
  bough(b, [f, 102], [f - 12, 86], [f - 30, 64], 4, 2, WOODS.plane);
  bough(b, [f, 98], [f + 14, 84], [f + 32, 68], 4, 2, WOODS.plane);
  underCrown(b, 90);
  const s = seed % 3;
  const clouds: Cloud[] = [
    [f - 4 + s * 4, 16, 23, 13], [f - 24, 28, 20, 13], [f + 22, 26, 21, 13], [f - 37, 47, 17, 12], [f + 37, 47, 17, 12], [f, 40, 27, 16],
    [f - 20, 59, 20, 12], [f + 20, 61, 20, 11], [f - 40, 68, 13, 8], [f + 41, 70, 12, 8], [f, 71, 15, 8],
  ];
  crown(b, seed, tones, clouds, 4.8);
}];

// ------------------------------------------------------------------------------------------------ lamps, signals, signs

const cobra: Piece = [44, 132, (b) => {
  b.rect(4, 14, 4, 118, IRON[2]).vline(4, 14, 118, IRON[4]).vline(7, 14, 118, IRON[0]);
  b.rect(2, 116, 8, 16, IRON[2]).vline(2, 116, 16, IRON[4]).vline(9, 116, 16, IRON[0]);
  for (let i = 0; i < 30; i++) b.rect(6 + i, Math.round(14 - Math.sin((i / 30) * Math.PI * 0.55) * 10), 1, 3, IRON[i < 4 ? 3 : 2]);
  b.rect(30, 3, 14, 4, IRON[3]).rect(30, 3, 14, 1, IRON[4]).rect(33, 7, 9, 2, LAMP, GLOW);
}, 6, 132];

const lantern: Piece = [16, 60, (b) => {
  b.rect(7, 18, 3, 42, GREEN[1]).vline(7, 18, 42, GREEN[3]).rect(4, 54, 9, 6, GREEN[1]).hline(4, 54, 9, GREEN[3]).rect(5, 48, 7, 6, GREEN[2]);
  b.rect(3, 4, 11, 13, LAMP, GLOW).rect(5, 6, 5, 8, 0xfff6dc, GLOW).rect(2, 2, 13, 3, GREEN[2]).rect(6, 0, 5, 2, GREEN[3]).rect(4, 16, 9, 3, GREEN[2]);
  b.vline(3, 4, 13, GREEN[1]).vline(13, 4, 13, GREEN[0]);
}];

/** Three lamps in a yellow box, 24 × 44, one of them lit. */
const lights = (b: Bitmap, x: number, y: number, on: 'red' | 'green'): void => {
  b.rect(x, y, 24, 44, INK).rect(x + 1, y + 1, 22, 42, 0xd9a52e).rect(x + 1, y + 1, 3, 42, 0xffd76a).rect(x + 20, y + 1, 3, 42, 0xa8743a);
  for (const [k, [c, lit]] of ([[0xff5046, on === 'red'], [0xffc23e, false], [0x58f0a0, on === 'green']] as const).entries()) {
    const cy = y + 8 + k * 14;
    b.oval(x + 12, cy, 6.5, 6.5, INK);
    if (lit) b.oval(x + 12, cy, 6, 6, c, GLOW).oval(x + 10.5, cy - 1.5, 2.5, 2.5, 0xfff6dc, GLOW);
    else b.oval(x + 12, cy, 5, 5, mix(c, INK, 0.72));
  }
};

/** The light the ride-out waits at, and the wire across the street on which it hangs. */
const waiting = (on: 'red' | 'green'): Piece => [24, 52, (b) => {
  b.rect(10, 5, 4, 4, IRON[1]);
  lights(b, 0, 8, on);
}, 12, 0];
const wire: Piece = [300, 9, (b) => {
  for (let i = 0; i < 300; i++) b.rect(i, Math.round(1 + (1 - ((i - 150) / 150) ** 2) * 5), 1, 2, IRON[1]);
}, 150, 0];

/** The light on its arm, which reaches `arm` pixels from the post over the road, and with `back` pixels to the other side for the board. */
const mast = (arm: number, back = 0): Piece => {
  const x = arm + 9;
  return [x + 9 + back, 118, (b) => {
    b.rect(x, 4, 5, 114, IRON[2]).vline(x, 4, 114, IRON[4]).vline(x + 4, 4, 114, IRON[0]).rect(x - 3, 104, 11, 14, IRON[2]).rect(x - 3, 104, 11, 1, IRON[4]);
    for (let i = 0; i < arm; i++) b.rect(10 + i, Math.round(9 - Math.sin((i / arm) * Math.PI * 0.9) * 4), 1, 3, IRON[i % 9 ? 2 : 3]);
    if (back) b.rect(x + 5, 9, back + 4, 3, IRON[2]).hline(x + 5, 9, back + 4, IRON[4]);
    lights(b, 0, 10, 'green');
  }, x + 2, 118];
};

/** The green board that hangs beside it. */
const board = (name: string): Piece => {
  const wide = textWidth(TINY, name);
  const w = wide * 2 + 10;
  return [w, 18, (b) => {
    b.rect(0, 0, w, 18, 0x2f7a58).rect(0, 0, w, 1, 0x9ccfa0).rect(0, 17, w, 1, 0x1d4a44);
    // Even from the anchor, as on the signs of the shops.
    say(b, 5 - (wide % 2), 4, name, C.paper, 2, 2, 255, TINY);
  }, w >> 1, 0];
};

const corner = (name: string): Piece => {
  const w = textWidth(TINY, name) + 8;
  return [w + 6, 56, (b) => {
    b.rect(2, 4, 3, 52, IRON[2]).vline(2, 4, 52, IRON[4]).rect(1, 2, 5, 3, IRON[3]);
    b.rect(5, 6, w, 11, 0x2f7a58).hline(5, 6, w, 0x9ccfa0).hline(5, 16, w, 0x1d4a44);
    say(b, 9, 9, name, C.paper, 1, 1, 255, TINY);
    b.rect(2, 22, 20, 8, INK).rect(3, 23, 18, 6, C.paper).rect(5, 25, 11, 2, INK).poly([[14, 23], [20, 26], [14, 29]], INK);
  }, 3, 56];
};

// ------------------------------------------------------------------------------------------------ over the street

/** Little flags from house to house. */
const pennants: Piece = [264, 38, (b) => {
  const hues = [0xf04444, 0xf6be38, 0x3fa8a0, 0xef709d, C.paper];
  for (let i = 0; i < 264; i++) {
    const y = Math.round(2 + (1 - ((i - 132) / 132) ** 2) * 18);
    b.rect(i, y, 1, 1, INK);
    if (i % 13 < 9) {
      const n = Math.abs((i % 13) - 4);
      const c = hues[Math.floor(i / 13) % 5]!;
      b.rect(i, y + 1, 1, 14 - n * 3, i % 13 < 4 ? c : mix(c, INK, 0.2));
    }
  }
}, 132, 0];

const bulbLine: Piece = [264, 28, (b) => {
  for (let i = 0; i < 264; i++) {
    const y = Math.round(2 + (1 - ((i - 132) / 132) ** 2) * 18);
    b.rect(i, y, 1, 1, INK);
    if (i % 12 === 6) b.rect(i, y + 1, 1, 2, INK).rect(i - 1, y + 3, 3, 4, LAMP, GLOW).rect(i - 1, y + 3, 1, 2, 0xfff6dc, GLOW);
  }
}, 132, 0];

/** A painted sheet between two houses. */
const sheet = (text: string, cloth: number, ink: number): Piece => [264, 50, (b) => {
  for (const [x0, x1] of [[0, 52], [211, 263]] as const) b.line(x0, 2, x1, 8, INK).line(x0, 44, x1, 40, INK);
  b.poly([[50, 6], [90, 9], [132, 10], [174, 9], [214, 6], [212, 42], [174, 45], [132, 46], [90, 45], [52, 42]], cloth);
  b.rect(52, 7, 160, 2, mix(cloth, C.paper, 0.6)).poly([[52, 38], [132, 42], [212, 38], [212, 42], [132, 46], [52, 42]], mix(cloth, INK, 0.25));
  sayIn(b, 52, 160, 17, text, ink, 2, 3);
}, 132, 0];

/** The banner over the finish: checks and bulbs, high enough for twelve on one wheel. It hangs between two towers of scaffolding. */
const finish: Piece = [188, 46, (b) => {
  b.rect(0, 0, 188, 46, 0x241c40);
  for (let i = 0; i < 30; i++) for (const y of [3, 9, 31, 37]) b.rect(4 + i * 6, y, 6, 6, (i + Math.floor(y / 6)) % 2 ? INK : C.paper);
  b.rect(4, 15, 180, 16, 0x7a1c4a).rect(4, 15, 180, 1, 0xffa07a);
  sayIn(b, 4, 180, 16, 'THE RIVER', 0xfff6dc, 3, 2, GLOW);
  bulbs(b, 0, 0, 188, 46, 0xffe08a, 9, 2);
}, 94, 0];
const truss: Piece = [22, 126, (b) => {
  b.rect(4, 6, 14, 120, 0x3a2a54).rect(4, 6, 3, 120, 0xffa64a, GLOW).rect(15, 6, 3, 120, 0x241c40);
  for (let y = 10; y < 118; y += 12) b.line(7, y, 14, y + 11, 0x8f86b8).line(14, y, 7, y + 11, 0x6e5590);
  b.rect(1, 118, 20, 8, 0x241c40).rect(1, 118, 20, 2, 0x8f86b8).oval(11, 4, 5, 4, LAMP, GLOW);
}];

// ------------------------------------------------------------------------------------------------ on the pavement

const SMALL: Readonly<Record<string, Piece>> = {
  hydrant: [14, 18, (b) => {
    b.rect(3, 5, 8, 12, 0xe0523e).rect(3, 5, 2, 12, 0xff8a62).rect(9, 5, 2, 12, 0xa8323e).rect(4, 2, 6, 3, 0xe0523e).rect(5, 0, 4, 2, 0xf6be38).rect(0, 7, 14, 4, 0xe0523e).rect(0, 7, 14, 1, 0xff8a62).rect(2, 16, 10, 2, 0x7a2a3a);
  }],
  mail: [18, 26, (b) => {
    b.oval(9, 8, 8, 8, 0x3a62a8).rect(1, 8, 16, 14, 0x3a62a8).rect(1, 8, 3, 14, 0x6a94d0).rect(14, 8, 3, 14, 0x28407a).rect(4, 8, 10, 2, INK).rect(5, 13, 8, 5, C.paper).rect(2, 22, 3, 4, INK).rect(13, 22, 3, 4, INK);
  }],
  news: [30, 22, (b) => {
    for (const [i, c] of [0xf04444, 0xf6be38, 0x3fa8a0].entries()) b.rect(i * 10, 2, 9, 16, c).rect(i * 10, 2, 2, 16, mix(c, C.paper, 0.45)).rect(i * 10 + 2, 5, 6, 6, 0x2c3856).rect(i * 10 + 3, 6, 4, 4, C.paper).rect(i * 10 + 1, 18, 2, 4, INK).rect(i * 10 + 6, 18, 2, 4, INK);
  }],
  bin: [14, 18, (b) => {
    b.poly([[0, 2], [14, 2], [12, 18], [2, 18]], IRON[2]).rect(0, 2, 14, 2, IRON[4]).rect(3, 5, 1, 12, IRON[1]).rect(6, 5, 1, 12, IRON[1]).rect(9, 5, 1, 12, IRON[1]).rect(3, 0, 5, 3, C.paper);
  }],
  bench: [38, 18, (b) => {
    for (const y of [0, 4]) b.rect(2, y, 34, 3, 0x8a5c44).rect(2, y, 34, 1, 0xc08a5c);
    b.rect(0, 9, 38, 3, 0xa8704a).rect(0, 9, 38, 1, 0xe0aa74);
    for (const x of [2, 32]) b.rect(x, 0, 3, 18, GREEN[1]).vline(x, 0, 18, GREEN[3]);
  }],
  planter: [26, 30, (b) => {
    b.rect(3, 18, 20, 12, 0x9a5a48).rect(3, 18, 20, 3, 0xd08a62).rect(19, 21, 4, 9, 0x6a3a3e);
    // Geraniums: leaves that hang over the rim, and heads of blossom above them, no two at the same height.
    for (const [x, y, r] of [[5, 14, 5], [13, 12, 6], [21, 14, 5]] as const) b.oval(x, y, r, r, R.park[1]).oval(x - 1, y - 1, r - 1.5, r - 2, R.park[2]);
    b.rect(2, 18, 3, 4, R.park[2]).rect(9, 18, 4, 3, R.park[1]).rect(18, 18, 3, 5, R.park[2]);
    for (const [x, y, c] of [[4, 8, 0xef709d], [12, 4, 0xef709d], [20, 7, 0xef709d], [8, 12, 0xf28ab0], [17, 12, 0xf28ab0]] as const) b.oval(x, y, 3, 2.5, c).rect(x - 2, y - 2, 2, 1, 0xffc6d8);
  }],
  // Hot dogs under a big umbrella.
  cart: [46, 50, (b) => {
    b.rect(22, 8, 2, 20, C.paper);
    for (let i = 0; i < 6; i++) b.poly([[i * 7 + 2, 14], [i * 7 + 9, 14], [23, 0]], i % 2 ? C.paper : 0xf0503c);
    b.rect(2, 14, 42, 2, 0xb02f44);
    b.rect(4, 28, 38, 14, 0xd6dbe0).rect(4, 28, 38, 2, C.paper).rect(4, 38, 38, 4, 0x8f98b0).rect(8, 31, 24, 6, 0xf6be38).rect(11, 33, 18, 2, 0xc84a3c);
    b.rect(33, 21, 4, 7, 0xf04444).rect(28, 22, 4, 6, 0xf6be38).rect(8, 23, 16, 5, 0xe0a860).rect(10, 22, 12, 2, 0xc84a3c);
    for (const x of [12, 34]) b.oval(x, 44, 6, 6, INK).oval(x, 44, 3, 3, 0x8f98b0);
  }],
  // Steam from the street, on a striped chimney.
  chimney: [22, 74, (b) => {
    for (let i = 0; i < 6; i++) b.oval(11 + Math.sin(i * 1.3) * 3, 42 - i * 7, 5 + (i % 3), 5, i % 2 ? 0xd9d0e4 : 0xf0e8f0);
    for (let j = 0; j < 30; j++) b.rect(6, 44 + j, 10, 1, Math.floor(j / 6) % 2 ? C.paper : 0xf07a3c).rect(6, 44 + j, 1, 1, 0xffd0a0).rect(14, 44 + j, 2, 1, Math.floor(j / 6) % 2 ? 0xb8a8b0 : 0xb04a3c);
    b.rect(4, 70, 14, 4, 0x8c3a3c);
  }],
};

type Neighbour = { readonly head: readonly string[]; readonly key: Readonly<Record<string, number>>; readonly coat: Ramp3; readonly legs: Ramp3; readonly skin: Ramp3; readonly shoe: number; readonly does: 'rests' | 'sips' | 'waves' };
type Ramp3 = readonly [shade: number, mid: number, light: number];

/** Three who sit on their steps every evening and know everybody who comes by. */
const NEIGHBOURS: readonly Neighbour[] = [
  // Flat cap, white moustache: has seen every ride-out since the first.
  {
    head: [
      '...CCCCCC....', '..CccccccCc..', '.cccccccccccc', '.hhSSSSSbbbb.', '.hhSSSSSSSSl.', '.OsSSSkSSkSS.', '.OsSSSkSSkSSl', '..sSSSSSSSll.', '..sSSwwwwwww.', '...sSwwmmww..', '....sssSSS...',
    ],
    key: { C: 0x8a9ac4, c: 0x5a6a98, b: 0x3d4a78, h: 0xd8d4e0, O: 0x7a4b3d, S: 0x8f5d45, s: 0x6d4438, l: 0xb67c56, k: INK, w: 0xf2eee6, m: 0x4a2a2c },
    coat: [0xc98a2c, 0xf0b440, 0xffd983], legs: [0x3a4768, 0x536785, 0x7488a8], skin: [0x6d4438, 0x8f5d45, 0xb67c56], shoe: 0xf2e6d0, does: 'rests',
  },
  // A long plait, a cup of tea.
  {
    head: [
      '....HHHHH....', '..HHhhhhhh...', '.Hhhhhhhhhh..', '.hhhhhhhSSS..', '.hhhhSSSSSSl.', '.hhhsSkSSkSS.', '.hhOsSkSSkSSl', '.hhOsSSSSSll.', '.hhysSmSSSmS.', '..hhsSSmmmS..', '..hh.ssSSS...', '..hh.........', '..hh.........', '..rr.........', '...h.........',
    ],
    key: { H: 0x9c6450, h: 0x6e4238, O: 0xc48a64, S: 0xe0a67a, s: 0xba7c5a, l: 0xf4c698, k: INK, y: C.taxi, m: 0x7e4a3e, r: 0xef709d },
    coat: [0x3f8ea4, 0x68b8c8, 0xa6e0e4], legs: [0x56344a, 0x7a4a5c, 0x9c6a78], skin: [0xba7c5a, 0xe0a67a, 0xf4c698], shoe: 0xf2e6d0, does: 'sips',
  },
  // Curls up in a band, eyes shut with laughing, and always the first to wave.
  {
    head: [
      '..HHhHHh.....', '.HhHhhHhh....', '.hHhhHhhhh...', '..hhhhhhhh...', '..yyyyyyyyy..', '.hhSSSSSSSl..', '.hOsSSSSSSSl.', '.hOsSkSSSkSS.', '..OskSkSkSkl.', '...sSSSSSSSl.', '...sSSwwwwS..', '....SSSmmS...', '.....SSSS....',
    ],
    key: { H: 0x6a4c68, h: 0x3f2c46, y: 0xffc93c, O: 0x8f5a42, S: 0xb0744e, s: 0x85513e, l: 0xd29a6c, k: INK, w: 0xfff3e0, m: 0x7a4838 },
    coat: [0xb8487a, 0xef709d, 0xffa9c6], legs: [0x2b3656, 0x3a4768, 0x55658a], skin: [0x85513e, 0xb0744e, 0xd29a6c], shoe: 0xffc93c, does: 'waves',
  },
];
const neighbour = (n: Neighbour): Bitmap => {
  const b = new Bitmap(30, 45);
  const { coat, legs, skin } = n;
  // Shin and shoe, thigh, then the back, a little bent.
  b.rect(16, 32, 4, 7, legs[1]).rect(19, 32, 1, 7, legs[0]).rect(16, 39, 7, 3, n.shoe).rect(16, 41, 7, 1, mix(n.shoe, INK, 0.45));
  b.rect(6, 29, 13, 5, legs[1]).rect(7, 29, 11, 1, legs[2]).rect(6, 33, 10, 1, legs[0]);
  b.poly([[5, 18], [8, 16], [13, 16], [15, 19], [15, 30], [4, 30]], coat[1]).rect(5, 19, 2, 10, coat[2]).rect(13, 20, 2, 10, coat[0]).rect(5, 29, 9, 1, coat[0]);
  b.rect(8, 14, 5, 3, mix(skin[0], skin[1], 0.6)).rect(8, 14, 5, 1, skin[0]);
  b.art(3, n.does === 'waves' ? 2 : 4, n.head, n.key);
  const own = b.outline(INK);
  const arm = new Bitmap(30, 45);
  const [cuff, hand] = [mix(coat[0], INK, 0.15), skin];
  if (n.does === 'waves') {
    arm.poly([[9, 19], [12, 18], [19, 23], [17, 26]], coat[1]).poly([[16, 22], [20, 24], [24, 15], [21, 13]], coat[1]).rect(21, 13, 3, 1, coat[2]).rect(17, 24, 3, 2, coat[0]);
    arm.rect(21, 8, 4, 5, hand[1]).rect(20, 9, 1, 2, hand[1]).rect(21, 6, 1, 2, hand[1]).rect(23, 6, 1, 2, hand[1]).rect(25, 7, 1, 3, hand[1]).rect(21, 8, 1, 3, hand[2]).rect(24, 11, 1, 2, hand[0]);
  } else if (n.does === 'sips') {
    arm.poly([[7, 19], [11, 19], [13, 25], [19, 23], [19, 26], [11, 29], [8, 27]], coat[1]).rect(8, 20, 1, 6, coat[2]).rect(11, 27, 7, 1, cuff);
    arm.rect(19, 22, 3, 4, hand[1]).rect(19, 25, 3, 1, hand[0]).rect(21, 19, 5, 6, C.paper).rect(25, 19, 1, 6, 0xc9bccb).rect(21, 21, 5, 2, 0xef709d).rect(20, 22, 2, 2, hand[1]);
  } else {
    arm.poly([[7, 19], [11, 19], [13, 25], [17, 26], [17, 29], [10, 29], [8, 27]], coat[1]).rect(8, 20, 1, 6, coat[2]).rect(11, 28, 6, 1, cuff);
    arm.rect(17, 26, 4, 3, hand[1]).rect(17, 26, 3, 1, hand[2]).rect(18, 29, 3, 1, hand[0]);
  }
  return own.blit(arm.outline(mix(coat[0], INK, 0.6)), 0, 0);
};

/** Steps from the pavement up to a door, seen from the side, and somebody who sits there every evening. */
const stoop = (r: Ramp, who: number): Piece => [46, 56, (b) => {
  for (let i = 0; i < 6; i++) b.rect(0, 32 + i * 4, 22 + i * 4, 4, r[2]).rect(0, 32 + i * 4, 22 + i * 4, 1, r[4]).rect(19 + i * 4, 33 + i * 4, 3, 3, r[1]);
  b.rect(0, 44, 14, 12, r[1]).rect(2, 46, 10, 10, INK);
  // The railing behind, so that nobody has a bar across the face.
  for (let i = 0; i < 6; i++) b.rect(1 + i * 8, 20 + Math.max(0, i - 2) * 7, 2, 12 + (i < 3 ? 0 : 1), IRON[1]);
  b.rect(0, 19, 18, 2, IRON[2]).hline(0, 19, 18, IRON[3]);
  for (let i = 0; i < 26; i++) b.rect(18 + i, 19 + Math.round(i * 0.9), 1, 2, IRON[2]);
  const n = NEIGHBOURS[who - 1];
  if (n) b.blit(neighbour(n), 10, 1);
}, 0, 56];

/** Canvas from the door to the kerb on two brass poles: this is how one knows a good address. */
const canopy = (c: number, no: string): Piece => {
  const r = tone(c);
  return [52, 46, (b) => {
    for (const x of [30, 47]) b.rect(x, 12, 2, 34, 0xe0b34a).vline(x, 12, 34, 0xffe9ab);
    b.poly([[0, 0], [44, 5], [52, 10], [52, 18], [0, 18]], r[2]).poly([[0, 0], [44, 5], [52, 10], [0, 7]], r[3]).rect(0, 16, 52, 3, 0xf6e6c2);
    for (let i = 0; i < 52; i += 4) b.rect(i, 19, 2, 1, r[1]);
    sayIn(b, 4, 44, 9, no, 0xfff3d9, 1, 1, 255, TINY);
  }, 0, 46];
};

/** What the boards at the crossings say, one after the other: down through Harlem, on to the square, and west to the river. */
export const STREETS = {
  h: ['125 ST', '124 ST', '123 ST', '122 ST', '121 ST', '120 ST', '119 ST'],
  s: ['47 ST', '46 ST', '45 ST', '44 ST', '43 ST', '42 ST'],
  w: ['8 AV', '9 AV', '10 AV', '11 AV', '12 AV'],
} as const;

/** The marquee from its end, and what is on tonight. */
const marquee = (above: string, below: string): Piece => [58, 66, (b) => {
  // A round crown with a pair of quavers in it.
  b.oval(29, 13, 15, 13, 0x5a1a34).oval(29, 13, 13, 11, 0xf6be38, GLOW);
  b.rect(25, 4, 9, 3, 0x5a1a34, GLOW).rect(25, 4, 1, 8, 0x5a1a34, GLOW).rect(33, 4, 1, 7, 0x5a1a34, GLOW).rect(23, 10, 3, 3, 0x5a1a34, GLOW).rect(31, 9, 3, 3, 0x5a1a34, GLOW);
  b.rect(0, 14, 58, 34, 0x8c2038).rect(0, 14, 58, 3, 0xe25a50).rect(5, 20, 48, 22, C.paper, GLOW).rect(0, 46, 58, 4, 0x4a1a34);
  sayIn(b, 5, 48, 23, above, 0x8c2038, 1, 1, GLOW, TINY);
  sayIn(b, 5, 48, 33, below, 0x2b2746, 1, 1, GLOW, TINY);
  bulbs(b, 1, 16, 56, 32, 0xffe08a, 7, 2);
  b.rect(2, 50, 54, 3, LAMP, GLOW);
}, 0, 50];

/**
 * A sign on a bracket, one letter under the other. Their strokes are two pixels thick and begin an even number of pixels from the anchor: in between the smaller
 * version would lose every other one, and OPEN would say OPIN from afar.
 */
const blade = (text: string, back: number, ink: number, group: number, s = 2): Piece => {
  const step = s === 2 ? 18 : 7 * s + 3;
  const h = text.length * step + (s === 2 ? 10 : 11);
  const w = 6 * s + 12;
  return [w + 5, h + 4, (b) => {
    b.rect(0, 8, 6, 3, IRON[1]).rect(0, h - 10, 6, 3, IRON[1]);
    b.rect(5, 0, w, h + 4, INK).rect(7, 2, w - 4, h, back, GLOW).rect(5, 0, w, 2, ink, neon(group)).rect(5, h + 2, w, 2, ink, neon(group)).rect(5, 0, 2, h + 4, ink, neon(group)).rect(w + 3, 0, 2, h + 4, ink, neon(group));
    [...text].forEach((ch, i) => {
      const x = 5 + Math.floor((w - textWidth(BIG, ch) * s) / 2);
      say(b, s === 2 ? x - (x % 2) : x, 8 + i * step, ch, ink, s, s, neon(group));
    });
  }, 0, h + 4];
};

/** Something round on a bracket: a record, a clock, a bagel. */
const disc = (draw: Draw): Piece => [40, 40, (b) => {
  b.rect(0, 18, 8, 3, IRON[1]);
  draw(b);
}, 0, 20];

/** A big sign that stands out from the front of a house on two arms, and faces whoever comes down the street. */
const jutSign = (w: number, h: number, paint: Draw): Piece => [w + 8, h, (b) => {
  for (const y of [Math.round(h * 0.4), Math.round(h * 0.75)]) b.rect(0, y, 14, 4, INK).rect(0, y, 14, 1, 0x5b5690);
  const own = make(w, h, paint);
  own.outline(INK);
  b.blit(own, 8, 0);
}, 0, h];

const flag = (c: number, sign: 'sun' | 'wave' | 'star', n: number): Piece => [46, 44, (b) => {
  for (let i = 0; i < 40; i++) b.rect(i, Math.round(42 - i * 0.75), 1, 2, i < 3 ? IRON[3] : 0xb98a45);
  for (let i = 0; i < 26; i++) {
    const y = Math.round(22 - i * 0.72 + Math.sin(i * 0.4 + n * 2) * 1.6);
    b.rect(16 + i, y + 12, 1, 22 - Math.round(i * 0.1), Math.sin(i * 0.4 + n * 2) > 0.3 ? mix(c, C.paper, 0.25) : c);
  }
  if (sign === 'sun') b.oval(28, 28, 6, 6, 0xffd76a);
  if (sign === 'star') b.rect(27, 21, 3, 13, C.paper).rect(22, 26, 13, 3, C.paper);
  if (sign === 'wave') b.rect(19, 25, 9, 3, C.paper).rect(28, 23, 9, 3, C.paper).rect(19, 31, 9, 3, C.paper).rect(28, 29, 9, 3, C.paper);
}, 0, 43];

// ------------------------------------------------------------------------------------------------ people

/** Everybody on the pavement of the other streets lives in this town, too: these nine come to watch, most of them with an arm in the air. */
export const WATCHERS = ['ped-0', 'ped-1b', 'ped-2', 'ped-3b', 'ped-4b', 'ped-5b', 'ped-7', 'ped-8c', 'ped-9'] as const;
export const FRAMES = 4;
export const watcher = (who: string): string[] => Array.from({ length: FRAMES }, (_, n) => `ro-${who}-${n}`);

/** Seven of them behind a barrier, phones and arms up. `n` is the moment. Wide enough that nobody is cut off, whatever they carry. */
const crowd = (set: readonly string[], cast: ReadonlyMap<string, Bitmap>, n: number): Bitmap => {
  // What flies through the air round one of them would land on the face of somebody else.
  const near = (who: string): Bitmap => {
    const p = cast.get(who)!;
    return who.startsWith('ped-9') ? without(p, (x, _y, c) => x >= 25 && (c === 0xf6be38 || c === 0xfff3d9)) : who.startsWith('ped-5b') ? without(p, (_x, _y, c) => c === 0xeff58a || c === 0xcfe04a || c === 0x93a83a) : p;
  };
  const b = new Bitmap(116, 76);
  const [left, foot] = [17, 70];
  // Phones first: whoever holds them stands behind all the others.
  for (const [i, x] of [13, 33, 64].entries()) {
    const v = foot - 62 + ((i * 3) % 5) + ((i + n) % 2);
    const p = new Bitmap(11, 56 - v);
    const [cloth, skin] = [[0x3f8ea4, 0xe0a67a], [0xb8487a, 0x8f5d45], [0x5f7a3c, 0xf0b890]][i]! as [number, number];
    p.rect(3, 15, 5, 35, cloth).rect(3, 15, 1, 35, mix(cloth, C.paper, 0.35)).rect(7, 15, 1, 35, mix(cloth, INK, 0.3)).rect(4, 12, 3, 3, skin);
    p.rect(3, 1, 5, 9, 0x9fe8f0, GLOW).rect(3, 1, 2, 3, 0xfff6dc, GLOW).rect(2, 9, 7, 3, skin).rect(2, 6, 1, 3, skin).rect(8, 7, 1, 2, skin).rect(7, 11, 2, 1, mix(skin, INK, 0.3));
    b.blit(p.outline(INK), left + x - 5, v);
  }
  // Those behind look through between those in front.
  set.forEach((who, i) => {
    const p = near(`${who}-cheer-${(n * 2 + i) % 4}`);
    const back = i < 3;
    const x = left + (back ? 18 + i * 19 : (i - 3) * 20 + 11);
    b.blit(p, x - p.w / 2, foot - p.h - (back ? 13 : 0) - ((i + n) % 2), i % 2 === 1);
  });
  b.rect(left, 54, 82, 3, 0xd6dbe8).rect(left, 54, 82, 1, C.paper).rect(left, 71, 82, 3, 0x8f98b8);
  for (let x = 5; x < 78; x += 8) b.rect(left + x, 56, 2, 16, 0xa8b0cc);
  for (const x of [0, 38, 79]) b.rect(left + x, 53, 3, 23, 0xc2c9dc);
  return b;
};

/** The singer's painted mouth is made for the big street. Here everybody has a mouth out of their own skin. */
const LIPS: Readonly<Record<string, readonly [lips: number, own: number]>> = { 'ped-9': [C.red, 0x6d4438], 'ped-9b': [0xd8506c, 0xc48a6c] };
/** A flower in a wig as large as she is, with a dark line round it: in a crowd that is the eye of a big blue bird. The tone of the hair, and those of the flower. */
const WIGS: Readonly<Record<string, readonly [hair: number, petal: number, heart: number]>> = { 'ped-9': [0xef709d, 0xfff3d9, 0xf6be38], 'ped-9b': [0x5cb0e0, 0xffc0d4, 0xd8506c] };
/** A copy without the things `lost` points at, and without the line round them. */
const without = (p: Bitmap, lost: (x: number, y: number, c: number) => boolean): Bitmap => {
  const b = new Bitmap(p.w, p.h).blit(p, 0, 0);
  const gone = (x: number, y: number): boolean => p.get(x, y) >= 0 && p.get(x, y) !== OUTLINE && lost(x, y, p.get(x, y));
  const round = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    if (gone(x, y)) b.clearPx(x, y);
    else if (p.get(x, y) === OUTLINE && round.some(([i, j]) => gone(x + i, y + j)) && !round.some(([i, j]) => p.get(x + i, y + j) >= 0 && p.get(x + i, y + j) !== OUTLINE && !gone(x + i, y + j))) b.clearPx(x, y);
  }
  return b;
};
const unpainted = (who: string, b: Bitmap): Bitmap => {
  // A leash without its dog hangs in the air.
  if (who === 'ped-5b') for (let y = 0; y < b.h; y++) for (let x = b.w - 1; x > 15; x--) {
    if (b.get(x, y) !== 0x68d3d5) continue;
    const skin = b.get(x - 1, y) >= 0 && b.get(x - 1, y) !== OUTLINE;
    if (x < 26 && b.get(x + 1, y) >= 0) b.px(x, y, 0xa0674a);
    else if (x < 26 && skin) b.px(x, y, OUTLINE);
    else b.clearPx(x, y);
  }
  // Two laughing eyes that touch the brows are a mask from across the street. Only the lid stays.
  if (who === 'ped-1b') for (let y = 16; y > 0; y--) for (let x = 14; x < b.w - 1; x++) if (b.get(x, y) === OUTLINE && b.get(x, y - 1) === 0x7a4b3d && (b.get(x - 1, y - 1) === OUTLINE || b.get(x + 1, y - 1) === OUTLINE)) b.px(x, y, 0x7a4b3d);
  // Two glints in dark glasses are two eyes in a black face. One is a glint.
  if (who === 'ped-6b') for (let y = 0; y < 14; y++) for (let x = b.w - 1, n = 0; x >= 0; x--) if (b.get(x, y) === 0xa8ecff && !n++) b.px(x, y, OUTLINE);
  const wig = WIGS[who];
  if (wig) {
    const [hair, petal, heart] = wig;
    const old = new Bitmap(b.w, b.h).blit(b, 0, 0);
    // Only the wig: further to the right fly the notes.
    for (let y = 1; y < 14; y++) for (let x = 1; x < 22; x++) {
      if (old.get(x, y) !== petal && old.get(x, y) !== heart) continue;
      // The flower and the line round it, but not where that line is the edge of the hair.
      for (let v = y - 1; v <= y + 1; v++) for (let u = x - 1; u <= x + 1; u++) if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => old.get(u + i!, v + j!) < 0)) b.px(u, v, hair);
    }
  }
  const [lips, own] = LIPS[who] ?? [];
  if (lips === undefined || own === undefined) return b;
  const at: [number, number][] = [];
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (b.get(x, y) === lips) at.push([x, y]);
  const low = Math.max(...at.map(([, y]) => y));
  for (const [x, y] of at) if (y > low - 4) b.px(x, y, own);
  return b;
};

// ------------------------------------------------------------------------------------------------ all of it

const PIECES: Readonly<Record<string, Piece>> = {
  'tree-0': tree(4, GREENS.leaf, 3), 'tree-1': tree(8, SHADE, -2), 'tree-2': tree(12, GREENS.turn, 2),
  lamp: cobra, lantern,
  'light-red': waiting('red'), 'light-green': waiting('green'), wire, 'mast-h': mast(50), 'mast-s': mast(50), 'mast-w': mast(22, 34),
  ...Object.fromEntries(Object.entries(STREETS).flatMap(([where, names]) => names.map((name, i) => [`board-${where}-${i}`, board(name)]))),
  'corner-h': corner('LENOX AV'), 'corner-s': corner('7 AV'), 'corner-w': corner('42 ST'),
  pennants, 'bulb-line': bulbLine, 'sheet-ride': sheet('RIDE ON!', 0xf6be38, 0x2b2746), 'sheet-race': sheet('TO THE RIVER', 0x7a1c4a, 0xfff6dc), finish, truss,
  ...SMALL,
  'stoop-0': stoop([0x4a3040, 0x74463e, 0xa8674c, 0xc08058, 0xe4b080], 1), 'stoop-1': stoop([0x6a5660, 0xa8886c, 0xdcbf90, 0xeed6a8, 0xfff0cc], 2), 'stoop-2': stoop([0x6a5660, 0xa8886c, 0xdcbf90, 0xeed6a8, 0xfff0cc], 3),
  'canopy-0': canopy(0x2f6e52, '75'), 'canopy-1': canopy(0x8c2f3c, '301'), 'canopy-2': canopy(0x2b3a72, '7'),
  marquee: marquee('OPEN MIC', 'TONIGHT'), 'marquee-1': marquee('BIG BAND', 'AT NINE'),
  'blade-jazz': blade('JAZZ', 0x3b2460, 0xffc24a, 1), 'blade-open': blade('OPEN', 0x1f4a48, 0xffe27a, 2), 'blade-fish': blade('FISH', 0x1f4a72, 0x9ff0f0, 5),
  'blade-hotel': blade('HOTEL', 0x5a1f4c, 0xff9ac0, 6, 3), 'blade-soul': blade('SOUL', 0x5a2434, 0xffc24a, 1), 'blade-swing': blade('SWING', 0x1f4a48, 0xff9ac0, 1),
  'blade-books': blade('BOOKS', 0x5a3a24, 0xffe27a, 5), 'blade-deli': blade('DELI', 0x2b3a72, 0xffe27a, 10), 'blade-cafe': blade('CAFE', 0x4a2c3c, 0xffc24a, 8), 'blade-shows': blade('SHOWS', 0x3b2460, 0x9ff0f0, 2),
  'blade-pizza': blade('PIZZA', 0x7a2434, 0xffe27a, 6), 'blade-buns': blade('BUNS', 0x1f4a48, 0xffc8a0, 5), 'blade-live': blade('LIVE', 0x1f4a72, 0xff9ac0, 8), 'blade-tea': blade('TEA', 0x2f5a3c, 0xffe27a, 8), 'blade-24': blade('24 HRS'.replace(' ', ''), 0x5a2434, 0xff8a5c, 10),
  record: disc((b) => {
    b.oval(23, 20, 16, 16, INK).ring(23, 20, 12, 1, 0x4d5b7e).ring(23, 20, 9, 1, 0x4d5b7e).oval(23, 20, 6, 6, 0xf04444, GLOW).oval(23, 20, 1.5, 1.5, INK).rect(16, 9, 5, 2, 0x8797b2);
  }),
  clock: disc((b) => {
    b.oval(23, 20, 16, 16, 0xe0b34a).oval(23, 20, 13, 13, C.paper, GLOW).rect(22, 10, 2, 11, INK).rect(23, 19, 9, 2, INK).oval(23, 20, 2, 2, 0xf04444);
  }),
  bagel: disc((b) => {
    b.oval(23, 21, 16, 15, 0x9a5a34).oval(23, 20, 16, 15, 0xd9954e).oval(21, 17, 11, 9, 0xf0b970).oval(23, 20, 6, 5, 0x7a4430).oval(23, 21, 4, 3, 0xff9d66, GLOW);
    for (const [x, y] of [[14, 12], [22, 9], [31, 13], [34, 21], [13, 22], [18, 30], [28, 31]] as const) b.rect(x, y, 2, 2, 0xfff3d9);
  }),
  teacup: disc((b) => {
    b.oval(23, 20, 16, 16, 0x2f5a3c).oval(23, 20, 14, 14, 0x3f7a50);
    b.rect(14, 18, 15, 5, C.paper, GLOW).rect(15, 23, 13, 3, C.paper, GLOW).rect(17, 26, 9, 2, C.paper, GLOW).rect(29, 19, 4, 1, C.paper, GLOW).rect(32, 20, 1, 3, C.paper, GLOW).rect(29, 23, 3, 1, C.paper, GLOW).rect(12, 29, 19, 1, 0xffe27a, GLOW);
    for (const x of [18, 24]) b.rect(x, 13, 1, 2, 0xffe27a, GLOW).rect(x + 1, 10, 1, 3, 0xffe27a, GLOW);
  }),
  'flag-sun-0': flag(0x5f4a96, 'sun', 0), 'flag-sun-1': flag(0x5f4a96, 'sun', 1), 'flag-wave-0': flag(0x2f7a8c, 'wave', 0), 'flag-wave-1': flag(0x2f7a8c, 'wave', 1),
};

/** The five signs of the square that move. */
const MOVING: Readonly<Record<string, readonly [frames: number, w: number, h: number, draw: (b: Bitmap, n: number) => void]>> = {
  cup: [3, 84, 98, (b, n) => cup(brush(b, 40, 54, 1.04), n)],
  cab: [2, 98, 92, (b, n) => cab(brush(b, 49, 57, 1.02), n)],
  slice: [4, 84, 96, (b, n) => slice(brush(b, 42, 52, 1.05), n)],
  star: [3, 80, 80, (b, n) => star(brush(b, 40, 40, 1.05), n)],
  goose: [2, 108, 118, (b, n) => goose(brush(b, 62, 60, 1), n)],
  dumpling: [2, 74, 66, (b, n) => dumpling(brush(b, 37, 30, 1.05), n)],
};
export const moving = (name: string): string[] => Array.from({ length: MOVING[name]![0] }, (_, n) => `ro-sign-${name}-${n}`);

export const POST_PARTS: readonly ((atlas: Atlas) => void)[] = [
  ...Object.entries(PIECES).map(([name, [w, h, draw, ax, ay]]) => (atlas: Atlas): void => atlas.add(`ro-${name}`, make(w, h, draw), ax ?? w >> 1, ay ?? h)),
  ...Object.entries(MOVING).map(([name, [frames, w, h, draw]]) => (atlas: Atlas): void => {
    for (let n = 0; n < frames; n++) {
      const [sw, sh, paint, ax, ay] = jutSign(w, h, (b) => draw(b, n));
      plant(atlas, `ro-sign-${name}-${n}`, make(sw, sh, paint), ax!, ay!);
    }
  }),
];

/** The people. Their drawings come from the pavements of the other rides, one after the other; only those who cheer are painted at all. */
const CROWDS = [['ped-1b', 'ped-7', 'ped-3b', 'ped-0', 'ped-4', 'ped-9', 'ped-2'], ['ped-8c', 'ped-0c', 'ped-4b', 'ped-5b', 'ped-6b', 'ped-3c', 'ped-9b']] as const;
const cast = new Map<string, Bitmap>();
const only = (who: string): Atlas => ({ add: (name: string, bmp: Bitmap): void => void cast.set(name, unpainted(who, bmp)), wants: (name: string) => name === `${who}-cheer` }) as unknown as Atlas;
export const WATCHER_PARTS: readonly ((atlas: Atlas) => void)[] = [
  ...[...new Set<string>([...WATCHERS, ...CROWDS.flat()])].map((who) => (): void => (/^ped-[0-4]/.test(who) ? drawCommuters : drawStrollers)(only(who))),
  (atlas) => {
    for (const who of WATCHERS) for (let n = 0; n < FRAMES; n++) atlas.add(`ro-${who}-${n}`, cast.get(`${who}-cheer-${n}`)!);
    CROWDS.forEach((set, k) => {
      for (let n = 0; n < 2; n++) atlas.add(`ro-crowd-${k}-${n}`, crowd(set, cast, n));
    });
    cast.clear();
  },
];

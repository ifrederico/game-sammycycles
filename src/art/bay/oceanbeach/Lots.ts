import { type Bitmap, MAT, mix } from '../../Bitmap.ts';
import { bust } from '../../BlockArt.ts';
import { C, ramp, type Ramp } from '../../Palette.ts';
import { Rng } from '../../../utils/Random.ts';
import type { Piece } from '../Pack.ts';
import { CREAM, LOT_W, RAIL, STEEL_BLUE } from './Kit.ts';
import { SAND } from './Shore.ts';

const WOOD: Ramp = [0x5f4d50, 0x826a60, 0xa88a72, 0xc7ab8c, 0xe2cba6];
const CYPRESS: Ramp = [0x24404a, 0x30594f, 0x457358, 0x638e5e, 0x8caa66];
const PLANT: Ramp = [0x3f5c4c, 0x5a7d50, 0x7c9c58, 0xa3b765, 0xcbd07c];

type Line = (x: number) => number;

/** Sand up to a line, bright where it faces the morning. */
const dune = (b: Bitmap, x0: number, x1: number, h: Line): void => {
  for (let x = x0; x < x1; x++) {
    const y = b.h - Math.round(h(x));
    for (let j = 0; y + j < b.h; j++) {
      // The shaded side leans with the dune.
      const at = x - j * 0.8;
      const falling = h(at + 1.5) < h(at - 1.5) - 0.3;
      const grain = j > 5 && (x * 5) % 11 < 3 && (j - 6) % 13 === (x * 7) % 9;
      b.px(x, y + j, j < 2 ? (falling ? SAND.dry : SAND.light) : falling ? (grain ? SAND.dark : mix(SAND.dry, SAND.dark, 0.45)) : grain ? SAND.light : SAND.dry);
    }
  }
};

/** Ice plant hangs over the seaward side like a carpet, and flowers in magenta. */
const icePlant = (b: Bitmap, x0: number, x1: number, h: Line, deep: number, seed: number): void => {
  const rng = new Rng(seed);
  for (let x = x0; x < x1; x++) {
    const u = (x - x0) / (x1 - x0);
    const d = Math.round(deep * Math.sin(Math.PI * u) ** 0.6 + Math.sin(x * 1.1) * 1.4);
    const y = b.h - Math.round(h(x)) - 1;
    for (let j = 0; j < d; j++) b.px(x, y + j, j === 0 ? PLANT[4] : j === d - 1 ? PLANT[0] : (x + j * 2) % 5 === 0 ? PLANT[1] : j < 3 ? PLANT[3] : PLANT[2]);
  }
  for (let i = 0; i < (x1 - x0) / 3; i++) {
    const x = rng.int(x0 + 2, x1 - 3);
    const y = b.h - Math.round(h(x)) + rng.int(0, Math.max(1, deep - 5));
    b.rect(x, y, 2, 2, 0xe0609c).rect(x, y, 1, 1, 0xf7a0c4);
  }
};

const grass = (b: Bitmap, x: number, y: number, n: number, seed: number): void => {
  const rng = new Rng(seed);
  for (let i = 0; i < n; i++) b.line(x + i * 1.5, y, x + i * 1.5 + rng.int(1, 5), y - rng.int(6, 12), i % 3 === 0 ? 0xc3bd78 : i % 3 === 1 ? 0x8d9a62 : 0x6e8258);
};

/** Slats and two wires. Every winter the sand pushes it over a little more. */
const wireFence = (b: Bitmap, x0: number, x1: number, h: Line, lean: number): void => {
  const top: [number, number][] = [];
  for (let x = x0; x <= x1; x += 5) {
    const foot = b.h - Math.round(h(x)) + 2;
    const tilt = lean + ((x * 3) % 4) - 1.5;
    const tall = 13 + ((x * 7) % 3);
    b.line(x, foot, x + tilt, foot - tall, WOOD[1]).line(x + 1, foot, x + 1 + tilt, foot - tall, WOOD[3]);
    top.push([x + tilt * 0.8, foot - tall * 0.8], [x + tilt * 0.35, foot - tall * 0.35]);
  }
  for (let i = 0; i + 2 < top.length; i++) b.line(...top[i]!, ...top[i + 2]!, RAIL[2]);
};

/** The way through the dunes, with the surf at its end. */
const path = (b: Bitmap, turn: boolean): void => {
  const hill = (c: number, w: number, h: number): Line => (x) => Math.max(0, h * Math.cos(Math.min(1, Math.abs((x - c) / w)) * Math.PI * 0.5) ** 1.3);
  const far: Line = (x) => 15 + Math.sin(x * 0.12 + (turn ? 2 : 0)) * 2;
  dune(b, 0, b.w, far);
  const l = turn ? hill(2, 30, 26) : hill(8, 34, 38);
  const r = turn ? hill(62, 34, 40) : hill(70, 26, 28);
  wireFence(b, turn ? 36 : 3, turn ? 68 : 36, turn ? r : l, turn ? -4 : 5);
  // Trodden sand, narrower the further away.
  for (let j = 0; j < 17; j++) {
    const u = j / 16;
    const w = 7 + u * 17;
    const cx = 39 + (turn ? -4 : 4) * Math.sin(u * 2.4) - (turn ? 3 : 0);
    b.hline(Math.round(cx - w / 2), b.h - 17 + j, Math.round(w), j % 4 === 1 ? SAND.dry : SAND.light);
    if (j % 5 === 2) b.hline(Math.round(cx - w / 4), b.h - 17 + j, 2, SAND.dark).hline(Math.round(cx + w / 6), b.h - 16 + j, 2, SAND.dark);
  }
  dune(b, 0, turn ? 32 : 42, (x) => l(x));
  dune(b, turn ? 28 : 44, b.w, (x) => r(x));
  icePlant(b, turn ? 0 : 1, turn ? 22 : 24, l, 9, 3);
  icePlant(b, turn ? 46 : 54, b.w, r, 11, 4);
  grass(b, turn ? 38 : 28, b.h - Math.round((turn ? r : l)(turn ? 40 : 30)) + 2, 6, 7);
  grass(b, turn ? 14 : 48, b.h - Math.round((turn ? l : r)(turn ? 16 : 50)) + 2, 5, 8);
  if (turn) {
    b.rect(10, b.h - 47, 2, 26, WOOD[1]).vline(10, b.h - 47, 26, WOOD[3]);
    b.poly([[2, b.h - 47], [25, b.h - 47], [30, b.h - 42.5], [25, b.h - 38], [2, b.h - 38]], 0x3b7c96).hline(2, b.h - 47, 23, 0x7fb4c4).hline(2, b.h - 39, 23, 0x2c5d78);
    // A wave says it in every language.
    b.art(6, b.h - 45, ['..www......www....', '.w..ww....w..ww...', 'w....ww..w....ww..', 'wwwwwwwwwwwwwwwwww'], { w: 0xfff3d9 });
  }
};

/** Eighty years of wind from the sea have made it look like the wind. */
const cypress = (b: Bitmap): void => {
  const h: Line = (x) => 14 + Math.sin(x * 0.07 + 0.4) * 5;
  // Trunk and limbs, all of them pointing inland.
  const limb = (x0: number, y0: number, x1: number, y1: number, w0: number, w1: number): void => {
    for (let k = 0; k <= 40; k++) {
      const u = k / 40;
      const x = x0 + (x1 - x0) * u + Math.sin(u * 3) * 2;
      const y = y0 + (y1 - y0) * u;
      const w = w0 + (w1 - w0) * u;
      b.rect(x - w / 2, y, w, 2, WOOD[1]).rect(x - w / 2, y, Math.max(1, w * 0.35), 2, WOOD[3]).rect(x + w / 2 - 1, y, 1, 2, WOOD[0]);
    }
  };
  limb(18, b.h - 14, 32, b.h - 58, 8, 4);
  limb(27, b.h - 42, 50, b.h - 62, 4, 2);
  limb(30, b.h - 54, 46, b.h - 80, 3, 2);
  limb(29, b.h - 50, 22, b.h - 68, 3, 1);
  // Shelves of needles: flat below, torn to the right.
  const shelf = (x: number, y: number, w: number, t: number, seed: number): void => {
    const rng = new Rng(seed);
    for (let i = 0; i < w; i++) {
      const u = i / w;
      const up = Math.max(1, Math.round(t * Math.sin(Math.PI * Math.min(1, u * 1.05 + 0.1)) ** 0.7 + Math.sin(i * 0.9) * 1.2));
      const under = 2 + Math.round(Math.sin(i * 0.6) + (u < 0.8 ? 1 : 0));
      for (let j = -up; j < under; j++) {
        const v = (j + up) / (up + under);
        b.px(x + i, y + j - Math.round(u * 5), v < 0.16 ? CYPRESS[4] : v < 0.42 ? CYPRESS[3] : v < 0.72 ? CYPRESS[2] : CYPRESS[1]);
      }
    }
    for (let k = 0; k < w / 4; k++) {
      const i = rng.int(3, w - 6);
      const j = rng.int(-t + 4, 1);
      b.hline(x + i, y + j - Math.round((i / w) * 5), rng.int(3, 6), k % 2 ? CYPRESS[1] : CYPRESS[3]);
    }
    b.hline(x + 4, y + 2, w * 0.4, CYPRESS[0]);
  };
  shelf(8, b.h - 64, 34, 10, 1);
  shelf(30, b.h - 58, 40, 11, 2);
  shelf(22, b.h - 78, 46, 13, 3);
  dune(b, 0, b.w, h);
  icePlant(b, 34, 66, h, 8, 12);
  grass(b, 5, b.h - 14, 5, 13);
};

/** Slim, coloured and leaning on something, like their owners. */
const boardUp = (b: Bitmap, x: number, foot: number, tall: number, c: Ramp, stripe: number, lean = 0): void => {
  for (let j = 0; j < tall; j++) {
    const u = j / (tall - 1);
    const half = 3.5 * Math.min(1, Math.sqrt(Math.max(0, 1 - Math.abs(u * 2 - 1.05) ** 3.4)) + 0.05);
    const cx = x + (1 - u) * lean;
    const y = foot - tall + j;
    const [a, w] = [Math.round(cx - half), Math.max(1, Math.round(half * 2))];
    b.hline(a, y, w, c[2]).rect(a, y, 1, 1, c[4]);
    if (w > 3) b.rect(a + w - 1, y, 1, 1, c[1]).rect(a + (w >> 1), y, 1, 1, stripe);
  }
};

const camper = (b: Bitmap, x: number, y: number): void => {
  const c = ramp(0x59a39c);
  const w = CREAM;
  // Boards on the roof before anything else: that is why it is here.
  for (const [dy, r, s] of [[-37, ramp(0xf0b94f), 0xd9583f], [-41, ramp(0xe8847a), 0xfff3d9]] as const) {
    for (let i = 0; i < 52; i++) {
      const half = i < 6 || i > 44 ? 1 : 2;
      b.vline(x + 4 + i, y + dy - half + 2, half * 2, r[2]).rect(x + 4 + i, y + dy - half + 2, 1, 1, r[4]);
      if (half > 1) b.px(x + 4 + i, y + dy + 2, s);
    }
  }
  for (const i of [14, 44]) b.rect(x + i, y - 36, 1, 4, RAIL[2]);
  b.poly([[x + 2, y - 26], [x + 6, y - 33], [x + 54, y - 33], [x + 62, y - 20], [x + 64, y - 17], [x + 64, y - 5], [x + 1, y - 5], [x + 1, y - 22]], w[2]);
  b.hline(x + 6, y - 33, 49, w[4]).hline(x + 5, y - 32, 50, w[4]);
  b.rect(x + 1, y - 16, 63, 11, c[2]).hline(x + 1, y - 17, 63, w[4]).hline(x + 1, y - 16, 63, c[3]).hline(x + 1, y - 7, 63, c[1]).rect(x + 1, y - 6, 63, 2, c[0]);
  for (const [wx, ww] of [[6, 13], [22, 13], [38, 10]] as const) {
    b.rect(x + wx - 1, y - 29, ww + 2, 11, c[1]).rect(x + wx, y - 28, ww, 9, 0x5d7b96, MAT.window + 40).rect(x + wx + 1, y - 27, 3, 3, 0x9cc3cf, MAT.window + 40);
  }
  for (const wx of [6, 22]) b.rect(x + wx, y - 28, 3, 9, 0xe8a05c).rect(x + wx + 10, y - 28, 3, 9, 0xe8a05c).vline(x + wx + 1, y - 28, 9, 0xf6c98a);
  b.poly([[x + 51, y - 28], [x + 55, y - 28], [x + 61, y - 18], [x + 51, y - 18]], 0x7f9fb6);
  b.vline(x + 36, y - 30, 24, w[1]).vline(x + 50, y - 30, 24, w[1]).hline(x + 46, y - 14, 3, w[4]);
  b.rect(x + 62, y - 14, 2, 4, 0xffe9ab).rect(x + 1, y - 13, 2, 4, 0xd9583f).rect(x + 61, y - 7, 5, 2, w[2]).rect(x - 1, y - 7, 5, 2, w[2]);
  for (const cx of [x + 14, x + 51]) b.oval(cx, y - 4.5, 7, 7, c[0]).oval(cx, y - 4.5, 5.5, 5.5, 0x2b3350).oval(cx, y - 4.5, 3, 3, w[2]).oval(cx, y - 4.5, 1.2, 1.2, STEEL_BLUE[2]);
};

/** The car park at the sea wall: one camper that has been here since yesterday. */
const carPark = (b: Bitmap): void => {
  const low: Line = (x) => 17 + Math.sin(x * 0.06) * 3 + Math.sin(x * 0.17) * 1.5;
  dune(b, 0, b.w, low);
  icePlant(b, 84, 138, low, 6, 31);
  grass(b, 4, b.h - 16, 6, 32);
  grass(b, 118, b.h - 18, 5, 33);
  // Asphalt with a little sand on it.
  b.rect(0, b.h - 12, b.w, 12, 0x81869a).hline(0, b.h - 12, b.w, 0x9ea2b0).rect(0, b.h - 2, b.w, 2, 0x6d7188);
  for (let x = 6; x < b.w; x += 34) b.line(x, b.h - 1, x + 5, b.h - 11, 0xd9d6cf).line(x + 1, b.h - 1, x + 6, b.h - 11, 0xd9d6cf);
  for (const [x, w] of [[0, 18], [70, 26], [116, 28]] as const) b.hline(x, b.h - 12, w, SAND.dry).hline(x + 3, b.h - 11, w - 7, SAND.dry).hline(x + 6, b.h - 10, w - 14, SAND.dark);
  camper(b, 13, b.h - 3);
  // A rail to sit on, and two boards that dry in the sun.
  for (const x of [86, 105, 124]) b.rect(x, b.h - 22, 4, 12, WOOD[2]).vline(x, b.h - 22, 12, WOOD[4]).vline(x + 3, b.h - 22, 12, WOOD[0]);
  b.rect(82, b.h - 25, 52, 4, WOOD[3]).hline(82, b.h - 25, 52, WOOD[4]).hline(82, b.h - 22, 52, WOOD[1]);
  boardUp(b, 96, b.h - 6, 42, ramp(0xf0dfae), 0x3f8f94, 5);
  boardUp(b, 110, b.h - 6, 36, ramp(0xe8715a), 0xfff3d9, 4);
  b.rect(117, b.h - 25, 9, 11, 0x7fb4da).rect(117, b.h - 21, 9, 2, CREAM[4]).vline(125, b.h - 25, 11, 0x5a83b8);
};

/** Beach towels on the line. Nothing with arms and legs: from the road that would be somebody hanging there. */
const washing = (b: Bitmap): void => {
  const low: Line = (x) => 9 + Math.sin(x * 0.1 + 1) * 2;
  dune(b, 0, b.w, low);
  grass(b, 56, b.h - 9, 6, 41);
  for (const x of [5, 64]) b.rect(x, b.h - 52, 3, 46, WOOD[2]).vline(x, b.h - 52, 46, WOOD[4]).vline(x + 2, b.h - 52, 46, WOOD[0]).rect(x - 3, b.h - 52, 9, 2, WOOD[3]);
  const rope: Line = (x) => 48 - Math.sin(((x - 6) / 60) * Math.PI) * 5;
  for (let x = 6; x < 66; x++) b.px(x, b.h - Math.round(rope(x)), 0xf4ecd8);
  const towel = (x: number, w: number, h: number, c: number, stripe: (j: number) => number): void => {
    for (let i = 0; i < w; i++) {
      const y = b.h - Math.round(rope(x + i)) + 1;
      // The breeze from the sea lifts one corner.
      const long = h - Math.round((i / w) ** 2 * 3);
      for (let j = 0; j < long; j++) b.px(x + i, y + j, i === w - 1 || j === long - 1 ? mix(stripe(j), C.navy, 0.28) : i < 1 ? mix(stripe(j), CREAM[4], 0.5) : stripe(j));
    }
    for (const at of [x + 1, x + w - 3]) b.rect(at, b.h - Math.round(rope(at)) - 1, 2, 3, mix(c, C.navy, 0.3));
  };
  towel(10, 16, 24, 0x3f9f9f, (j) => (j > 3 && j < 7) || (j > 14 && j < 18) ? CREAM[4] : 0x4fb0aa);
  towel(29, 12, 17, 0xe0a03c, (j) => (j % 6 < 3 ? 0xf3c45a : 0xf08a5c));
  towel(45, 15, 21, 0xe8847a, (j) => (j % 5 < 2 ? 0xe8847a : CREAM[3]));
  // The fence is older than the house next door.
  for (let x = 1; x < b.w - 2; x += 6) {
    const tall = 15 + ((x * 5) % 3);
    b.rect(x, b.h - tall, 4, tall, CREAM[2]).vline(x, b.h - tall, tall, CREAM[4]).vline(x + 3, b.h - tall, tall, CREAM[1]).rect(x + 1, b.h - tall - 1, 2, 1, CREAM[3]);
  }
  b.rect(0, b.h - 11, b.w, 2, CREAM[2]).hline(0, b.h - 9, b.w, CREAM[1]).rect(0, b.h - 4, b.w, 1, CREAM[1]);
};

/** Boards for hire, upright in their rack: between them one sees the water they are for. */
const rack = (b: Bitmap): void => {
  const low: Line = (x) => 10 + Math.sin(x * 0.09 + 2) * 2;
  dune(b, 0, b.w, low);
  const boards = [[0xf0b94f, 0xfff3d9, 38], [0x59a39c, 0xfff3d9, 43], [0xfff3d9, 0xd9583f, 36], [0xe8847a, 0x3f5f8c, 41], [0x6d92bd, 0xf0c868, 34]] as const;
  b.rect(5, b.h - 30, 62, 2, WOOD[1]);
  for (const [i, [c, stripe, tall]] of boards.entries()) boardUp(b, 13 + i * 12, b.h - 7, tall, ramp(c), stripe, 2);
  for (const x of [5, 64]) b.rect(x, b.h - 34, 3, 27, WOOD[2]).vline(x, b.h - 34, 27, WOOD[4]).vline(x + 2, b.h - 34, 27, WOOD[0]);
  b.rect(5, b.h - 16, 62, 3, WOOD[3]).hline(5, b.h - 16, 62, WOOD[4]).hline(5, b.h - 14, 62, WOOD[1]);
  grass(b, 1, b.h - 9, 4, 51);
  grass(b, 62, b.h - 9, 4, 52);
};

/** Last night's fire in its ring of concrete, still warm, and two logs to sit on. */
const fire = (b: Bitmap): void => {
  const low: Line = (x) => 9 + Math.sin(x * 0.08) * 1.5;
  dune(b, 0, b.w, low);
  const log = (x: number, y: number, w: number): void => {
    b.rect(x, y, w, 5, WOOD[3]).hline(x + 1, y, w - 2, WOOD[4]).hline(x, y + 4, w, WOOD[1]).hline(x + 4, y + 2, w - 9, WOOD[2]);
    b.oval(x + w - 1, y + 2.5, 2.5, 2.8, WOOD[4]).oval(x + w - 1, y + 2.5, 1, 1.2, WOOD[2]);
  };
  log(3, b.h - 14, 17);
  log(51, b.h - 13, 17);
  b.rect(5, b.h - 17, 10, 3, 0x3f9f9f).hline(5, b.h - 17, 10, 0x7fc8c0).rect(8, b.h - 17, 2, 3, CREAM[4]);
  // Driftwood like a tent, and what glows below it.
  for (const [x0, x1, c] of [[27, 38, WOOD[1]], [45, 34, WOOD[2]], [32, 37, WOOD[3]], [41, 35, WOOD[0]]] as const) b.line(x0, b.h - 9, x1, b.h - 27, c).line(x0 + 1, b.h - 9, x1 + 1, b.h - 27, WOOD[4]);
  b.poly([[31, b.h - 10], [33, b.h - 17], [35, b.h - 14], [37, b.h - 21], [39, b.h - 14], [41, b.h - 17], [42, b.h - 10]], 0xf0803c, MAT.glow).poly([[34, b.h - 10], [37, b.h - 16], [40, b.h - 10]], 0xffd06a, MAT.glow);
  b.rect(25, b.h - 11, 23, 7, 0xa79fa8).hline(25, b.h - 11, 23, 0xd8d0cc).hline(25, b.h - 5, 23, 0x7d7486).vline(47, b.h - 11, 7, 0x7d7486);
  for (const x of [31, 38, 43]) b.vline(x, b.h - 10, 5, 0x8c8492);
};

/** Coffee for whoever comes out of the water. */
const kiosk = (b: Bitmap): void => {
  dune(b, 0, b.w, (x) => 8 + Math.sin(x * 0.11 + 1) * 1.6);
  grass(b, 2, b.h - 8, 5, 61);
  grass(b, 60, b.h - 8, 5, 62);
  const c = ramp(0xe8847a);
  b.rect(18, b.h - 40, 36, 34, c[2]).vline(18, b.h - 40, 34, c[4]).rect(50, b.h - 40, 4, 34, c[1]);
  b.rect(21, b.h - 37, 29, 17, 0x35506a).rect(21, b.h - 37, 29, 2, 0x27405a).rect(24, b.h - 30, 7, 8, 0xd8dce2).hline(24, b.h - 30, 7, 0xf6f4ee).rect(26, b.h - 27, 3, 2, 0x35506a);
  bust(b, 41, b.h - 20, 12, { shirt: 0x3f9f9f, hair: 0xb8603c, style: 'bun', left: true });
  b.rect(16, b.h - 20, 40, 3, WOOD[3]).hline(16, b.h - 20, 40, WOOD[4]).hline(16, b.h - 18, 40, WOOD[1]);
  for (const x of [32, 48]) b.rect(x, b.h - 23, 3, 3, CREAM[4]).px(x + 2, b.h - 22, CREAM[1]);
  // The roof is a parasol with straight edges.
  for (let i = 0; i < 44; i++) b.vline(14 + i, b.h - 46 + (i < 4 || i > 39 ? 2 : 0), i < 4 || i > 39 ? 6 : 8, Math.floor(i / 6) % 2 ? CREAM[3] : 0xd9583f);
  b.hline(18, b.h - 46, 36, CREAM[4]).hline(14, b.h - 38, 44, c[0]);
  // One cup says it all.
  b.rect(31, b.h - 57, 9, 9, CREAM[4]).rect(33, b.h - 48, 5, 2, CREAM[2]).vline(39, b.h - 57, 9, CREAM[1]).rect(40, b.h - 55, 3, 1, CREAM[4]).rect(42, b.h - 55, 1, 5, CREAM[4]).rect(40, b.h - 51, 3, 1, CREAM[2]).hline(32, b.h - 56, 7, 0x8a5a44);
  b.rect(24, b.h - 14, 20, 6, c[1]).hline(24, b.h - 14, 20, c[0]);
};

/** The lifeguards' hut on its stilts, with a ramp to run down. */
const lookout = (b: Bitmap): void => {
  dune(b, 0, b.w, (x) => 9 + Math.sin(x * 0.07) * 2);
  for (const x of [22, 45]) b.rect(x, b.h - 32, 3, 25, WOOD[2]).vline(x, b.h - 32, 25, WOOD[4]).vline(x + 2, b.h - 32, 25, WOOD[0]);
  b.line(24, b.h - 30, 45, b.h - 9, WOOD[1]).line(45, b.h - 30, 24, b.h - 9, WOOD[1]);
  for (let k = 0; k < 3; k++) b.line(49, b.h - 32 + k, 68, b.h - 10 + k, k ? WOOD[1] : WOOD[4]);
  b.rect(16, b.h - 34, 37, 3, WOOD[3]).hline(16, b.h - 34, 37, WOOD[4]).hline(16, b.h - 32, 37, WOOD[1]);
  const c = ramp(0x7fb4da);
  b.rect(21, b.h - 57, 27, 23, c[2]).vline(21, b.h - 57, 23, c[4]).rect(44, b.h - 57, 4, 23, c[1]);
  for (let y = b.h - 54; y < b.h - 34; y += 4) b.hline(22, y, 22, mix(c[2], c[1], 0.5));
  b.rect(25, b.h - 53, 16, 10, CREAM[4]).rect(26, b.h - 52, 14, 8, 0x4f6b88, MAT.window + 41).rect(27, b.h - 51, 3, 3, 0x9cc3cf, MAT.window + 41);
  b.poly([[17, b.h - 56], [34, b.h - 65], [52, b.h - 56]], 0xd9583f).line(17, b.h - 57, 34, b.h - 66, 0xf08a6c).hline(17, b.h - 56, 35, 0xa03c38);
  b.rect(18, b.h - 47, 1, 13, CREAM[3]).rect(16, b.h - 42, 5, 5, 0xd9583f).rect(18, b.h - 41, 1, 3, CREAM[4]);
  // Yellow over red: somebody is watching the water.
  b.vline(50, b.h - 76, 42, RAIL[3]).rect(51, b.h - 76, 12, 4, 0xf0c04c).rect(51, b.h - 72, 11, 4, 0xd9583f);
  grass(b, 3, b.h - 9, 5, 71);
};

/** The long wall against the winter storms: a curl at its top, steps down to the sand, and gulls that own it. */
const seaWall = (b: Bitmap): void => {
  const r: Ramp = [0x8c8494, 0xb0a6aa, 0xcfc4bc, 0xe4d9ca, 0xf6ecd8];
  dune(b, 0, b.w, () => 8);
  b.rect(0, b.h - 22, b.w, 18, r[2]).rect(0, b.h - 25, b.w, 5, r[3]).hline(0, b.h - 25, b.w, r[4]).hline(0, b.h - 20, b.w, r[1]);
  for (let x = 23; x < b.w; x += 24) b.vline(x, b.h - 19, 15, r[1]).vline(x + 1, b.h - 19, 15, r[3]);
  // Steps where the wall stops for a moment.
  b.rect(60, b.h - 25, 26, 21, SAND.dry);
  for (let k = 0; k < 4; k++) b.rect(60, b.h - 18 + k * 4, 26, 4, r[2]).hline(60, b.h - 18 + k * 4, 26, r[4]).hline(60, b.h - 15 + k * 4, 26, r[0]);
  for (const x of [57, 86]) b.rect(x, b.h - 29, 4, 26, r[3]).vline(x, b.h - 29, 26, r[4]).vline(x + 3, b.h - 29, 26, r[1]);
  // Children have painted the waves on it.
  for (const [x0, x1, c] of [[4, 54, 0x4f9aa6], [94, 140, 0xe8847a]] as const) for (let x = x0; x < x1; x++) b.rect(x, b.h - 13 + Math.round(Math.sin(x * 0.42) * 2.2), 1, 3, c);
  for (const [x, left] of [[18, false], [31, true], [118, true]] as const) {
    const rows = ['..ww....', '.kwww...', 'ywwwggg.', '..wwwggg', '...www..', '...o.o..'];
    b.art(x, b.h - 31, left ? rows : rows.map((row) => [...row].reverse().join('')), { w: 0xfff8ea, k: 0x2b3553, y: 0xf0b03c, g: 0xa9b2c4, o: 0xe08a4c });
  }
  icePlant(b, 92, 128, () => 24, 7, 81);
  for (const [x, w] of [[6, 30], [100, 34]] as const) b.hline(x, b.h - 5, w, SAND.light).hline(x + 4, b.h - 6, w - 9, SAND.light);
};

/** Nothing but a low dune and its fence: the widest view there is. */
const bareDune = (b: Bitmap): void => {
  const h: Line = (x) => 9 + 6 * Math.sin((x / 72) * Math.PI);
  wireFence(b, 4, 68, h, 3);
  dune(b, 0, b.w, h);
  icePlant(b, 6, 34, h, 6, 91);
  grass(b, 44, b.h - 14, 6, 92);
};

export { boardUp };

export const LOTS: Readonly<Record<string, Piece>> = {
  'ob-path-0': { w: LOT_W, h: 58, draw: (b) => path(b, false) },
  'ob-path-1': { w: LOT_W, h: 58, draw: (b) => path(b, true) },
  'ob-cypress': { w: LOT_W, h: 98, draw: cypress },
  'ob-camper': { w: LOT_W * 2, h: 54, draw: carPark },
  'ob-washing': { w: LOT_W, h: 58, draw: washing },
  'ob-rack': { w: LOT_W, h: 54, draw: rack },
  'ob-fire': { w: LOT_W, h: 34, draw: fire },
  'ob-kiosk': { w: LOT_W, h: 60, draw: kiosk },
  'ob-lookout': { w: LOT_W, h: 78, draw: lookout },
  'ob-seawall': { w: LOT_W * 2, h: 34, draw: seaWall },
  'ob-dune': { w: LOT_W, h: 34, draw: bareDune },
};

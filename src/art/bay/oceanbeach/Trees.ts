import type { Bitmap } from '../../Bitmap.ts';
import type { Ramp } from '../../Palette.ts';
import { Rng } from '../../../utils/Random.ts';
import { type Line, WOOD, dune, grass, icePlant } from './Ground.ts';

const CYPRESS: Ramp = [0x24404a, 0x30594f, 0x457358, 0x638e5e, 0x8caa66];
const PINE: Ramp = [0x2c4a42, 0x3f6646, 0x5d824a, 0x86a354, 0xb4bf6c];
/** Leaves with a grey skin against the salt. */
const BRUSH: Ramp = [0x3f5a55, 0x5a7a68, 0x7c9a78, 0xa3b98c, 0xc9d4a4];

/** A piece of wood from here to there, lit from the left, and never quite straight. */
const limb = (b: Bitmap, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, bend = 2): void => {
  for (let k = 0; k <= 48; k++) {
    const u = k / 48;
    const x = x0 + (x1 - x0) * u + Math.sin(u * 3) * bend;
    const y = y0 + (y1 - y0) * u;
    const w = w0 + (w1 - w0) * u;
    b.rect(x - w / 2, y, w, 2, WOOD[1]).rect(x - w / 2, y, Math.max(1, w * 0.35), 2, WOOD[3]).rect(x + w / 2 - 1, y, 1, 2, WOOD[0]);
  }
};

/** Eighty years of wind from the sea have made it look like the wind. */
export const cypress = (b: Bitmap): void => {
  const h: Line = (x) => 14 + Math.sin(x * 0.07 + 0.4) * 5;
  // Trunk and limbs, all of them pointing inland.
  limb(b, 18, b.h - 14, 32, b.h - 58, 8, 4);
  limb(b, 27, b.h - 42, 50, b.h - 62, 4, 2);
  limb(b, 30, b.h - 54, 46, b.h - 80, 3, 2);
  limb(b, 29, b.h - 50, 22, b.h - 68, 3, 1);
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

/** A round tuft of long needles: bright on its crown, dark and open below. */
const tuft = (b: Bitmap, x: number, y: number, rx: number, ry: number, seed: number): void => {
  const rng = new Rng(seed);
  for (let j = -ry; j <= ry * 0.7; j++) {
    const half = rx * Math.sqrt(Math.max(0, 1 - (j / ry) ** 2)) + Math.sin(j * 1.7 + seed) * 1.6;
    for (let i = Math.round(-half); i < half; i++) {
      const light = -j / ry * 0.75 - i / rx * 0.4 + Math.sin(i * 1.3 + j * 2.1 + seed) * 0.16;
      // Its underside is torn: the sky shows between the needles.
      if (j > ry * 0.3 && (i * 3 + j * 5 + seed) % 7 < 2) continue;
      b.px(x + i, y + j, PINE[light > 0.72 ? 4 : light > 0.3 ? 3 : light > -0.22 ? 2 : light > -0.6 ? 1 : 0]);
    }
  }
  // Needles stand out all round it.
  for (let k = 0; k < rx; k++) {
    const a = rng.next() * Math.PI - Math.PI;
    const [ex, ey] = [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
    b.line(ex, ey, ex + 2, ey - 2, PINE[k % 3 ? 3 : 2]);
  }
};

/** The tall one: bare as a mast on the side of the sea, and all its green on the other. */
export const pine = (b: Bitmap): void => {
  const h: Line = (x) => 12 + Math.sin(x * 0.06 + 2.2) * 4;
  limb(b, 25, b.h - 11, 31, b.h - 52, 7, 5, -1);
  limb(b, 31, b.h - 51, 45, b.h - 88, 5, 2, -2);
  // What the storms have left on the left: stumps.
  limb(b, 29, b.h - 44, 18, b.h - 51, 2, 1, 0);
  limb(b, 33, b.h - 62, 24, b.h - 70, 2, 1, 0);
  limb(b, 31, b.h - 48, 52, b.h - 56, 3, 1, 1);
  limb(b, 36, b.h - 64, 58, b.h - 73, 3, 1, 1);
  tuft(b, 55, b.h - 56, 12, 6, 5);
  tuft(b, 41, b.h - 62, 8, 5, 8);
  tuft(b, 59, b.h - 74, 11, 6, 11);
  tuft(b, 45, b.h - 77, 10, 6, 14);
  tuft(b, 50, b.h - 90, 12, 6, 17);
  dune(b, 0, b.w, h);
  // Its needles and two cones on the sand.
  for (const [x, w] of [[34, 11], [48, 7], [22, 5]] as const) b.hline(x, b.h - Math.round(h(x + 3)) + 2, w, WOOD[2]);
  for (const x of [44, 58]) b.rect(x, b.h - Math.round(h(x)) - 2, 3, 3, WOOD[1]).rect(x, b.h - Math.round(h(x)) - 2, 1, 1, WOOD[3]);
  grass(b, 6, b.h - Math.round(h(8)) + 2, 6, 23);
};

/** Low, round and close together: nothing here can afford to be tall. Yellow lupin stands between it. */
export const scrub = (turn: boolean) => (b: Bitmap): void => {
  const h: Line = (x) => 11 + Math.sin(x * 0.08 + (turn ? 3.4 : 1)) * 4;
  dune(b, 0, b.w, h);
  const bush = (x: number, rx: number, ry: number, r: Ramp, seed: number): void => {
    for (let i = -rx; i <= rx; i++) {
      const u = i / rx;
      // It grows out of the sand, wherever that is.
      const foot = b.h - Math.round(h(x + i)) + 2;
      // The wind has cut its seaward side to a ramp.
      const top = Math.round(ry * (1 - Math.abs(u) ** (u < 0 ? 1.6 : 3)) + Math.sin(i * 0.9 + seed) * 1.3);
      for (let j = 0; j < top; j++) {
        const light = j / ry - u * 0.35 + Math.sin(i * 0.55 + seed) * Math.sin(j * 0.75 + i * 0.2 + seed * 2) * 0.24;
        b.px(x + i, foot - j, r[j === top - 1 && u < 0.5 ? 4 : light > 0.72 ? 3 : light > 0.36 ? 2 : light > 0.1 ? 1 : 0]);
      }
    }
  };
  const lupin = (x: number, tall: number): void => {
    const foot = b.h - Math.round(h(x)) + 1;
    // It leans with everything else here, and its flowers get smaller towards the tip.
    b.line(x, foot, x + 1, foot - tall, BRUSH[1]).line(x, foot - 2, x - 3, foot - 5, BRUSH[2]).line(x + 1, foot - 3, x + 4, foot - 6, BRUSH[2]);
    b.rect(x, foot - tall, 3, 3, 0xe0a83c).rect(x, foot - tall - 2, 3, 2, 0xf0c04c).rect(x + 1, foot - tall - 5, 2, 3, 0xf6d067).rect(x + 2, foot - tall - 7, 1, 2, 0xffe08a).vline(x, foot - tall - 2, 4, 0xffe08a);
  };
  if (turn) {
    bush(52, 17, 24, BRUSH, 3);
    bush(28, 14, 16, PINE, 5);
    for (const [x, tall] of [[6, 5], [10, 9], [15, 6], [67, 7]] as const) lupin(x, tall);
    grass(b, 60, b.h - Math.round(h(60)) + 1, 5, 27);
  } else {
    bush(20, 18, 19, PINE, 1);
    bush(42, 13, 26, BRUSH, 2);
    bush(58, 11, 14, PINE, 7);
    for (const [x, tall] of [[2, 5], [30, 8], [66, 6], [69, 9]] as const) lupin(x, tall);
  }
};

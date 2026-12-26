import { TAU, lerp } from '../../../utils/Math.ts';
import { Rng } from '../../../utils/Random.ts';
import type { Atlas } from '../../Atlas.ts';
import { Bitmap, mix } from '../../Bitmap.ts';
import { C } from '../../Palette.ts';
import { LEAVES, type Tones } from './Brush.ts';
import { afar } from './Trees.ts';

/** Three woods, one behind the other, each a strip that goes round and round. The further back, the fewer tones they have. */

const AIR = 0xa4c6bc;
/** The sun comes through in the crowns; between the trunks it stays cool. */
const SUNNY = 0xf2e88a;
const SHADY = 0x1c4048;

/** Lays a drawing on a strip, with what sticks out on one side coming in again on the other. */
const lay = (b: Bitmap, src: Bitmap, x: number, y: number, flip: boolean, tint: (c: number, v: number) => number): void => {
  for (let j = 0; j < src.h; j++) {
    for (let i = 0; i < src.w; i++) {
      const c = src.get(flip ? src.w - 1 - i : i, j);
      if (c >= 0) b.px((((x + i) % b.w) + b.w) % b.w, y + j, tint(c, j / src.h));
    }
  }
};

/** The edge of the wood behind the first lawn. One looks in between the trunks, and it is dark in there. */
const woods = (trees: readonly Bitmap[]): Bitmap => {
  const b = new Bitmap(512, 112);
  const rng = new Rng(17);
  const deep = mix(LEAVES.cypress[1], AIR, 0.12);
  for (const [row, fade] of [[0, 0.24], [1, 0]] as const) {
    let x = row * 20;
    let last = -1;
    while (x < b.w - 20) {
      let k = rng.pick([0, 0, 1, 1, 2, 3, 3, 4]);
      if (k === last) k = (k + 1) % 5;
      last = k;
      const t = trees[k]!;
      lay(b, t, x, b.h - 12 - t.h + row * 5 + rng.int(-3, 3), rng.chance(0.4), (c, v) => mix(v < 0.45 ? mix(c, SUNNY, (0.45 - v) * 0.62) : mix(c, SHADY, (v - 0.45) * 0.95), AIR, fade));
      x += Math.round(t.w * rng.range(0.6, 0.9));
    }
  }
  for (let x = 0; x < b.w; x++) {
    const up = Math.round(17 + Math.sin((x / b.w) * TAU * 9) * 3 + Math.sin((x / b.w) * TAU * 23) * 2.4);
    for (let j = 0; j < up; j++) b.px(x, b.h - 1 - j, j > up - 3 ? mix(LEAVES.oak[2], AIR, 0.1) : j > up - 6 ? mix(deep, LEAVES.oak[1], 0.5) : deep);
  }
  return b;
};

/** Tree tops only: rounded ones, flat ones and a few points, in three tones. */
const tops = (b: Bitmap, seed: number, base: (x: number) => number, size: number, [dark, mid, light]: readonly [number, number, number]): void => {
  const rng = new Rng(seed);
  for (let x = 0; x < b.w; x++) b.vline(x, Math.round(base(x)), b.h, dark);
  for (let x = 0; x < b.w; x += size * rng.range(0.7, 1.2)) {
    const y = base(x);
    const s = size * rng.range(0.75, 1.3);
    const kind = rng.next();
    const spot = (cx: number, cy: number, rx: number, ry: number, c: number): void => {
      for (const lap of [-b.w, 0, b.w]) b.oval(cx + lap, cy, rx, ry, c);
    };
    if (kind < 0.16) {
      for (let j = 0; j < s * 2.4; j++) {
        const w = 0.6 + (j / (s * 2.4)) * s * 0.55;
        for (let i = Math.ceil(-w); i < w; i++) b.px((Math.round(x) + i + b.w) % b.w, y - s * 1.7 + j, i < -w * 0.2 ? mid : dark);
      }
    } else if (kind < 0.6) {
      for (const [dx, dy, k] of [[-0.5, 0, 0.8], [0.5, -0.35, 0.9], [0, -0.8, 0.7]] as const) {
        spot(x + dx * s, y + dy * s, s * k, s * 0.34, mid);
        spot(x + dx * s - s * 0.12, y + dy * s - s * 0.12, s * k * 0.7, s * 0.16, light);
      }
      for (const lap of [-b.w, 0, b.w]) b.rect(x + lap, y - s * 0.5, 2, s, dark);
    } else {
      spot(x, y - s * 0.1, s * 0.85, s * 0.72, mid);
      spot(x - s * 0.24, y - s * 0.32, s * 0.5, s * 0.36, light);
    }
  }
};

const three = (t: Tones, fade: number): readonly [number, number, number] => [mix(t[1], AIR, fade), mix(t[2], AIR, fade), mix(t[3], AIR, fade)];

const far = (): Bitmap => {
  const b = new Bitmap(512, 74);
  const roll = (a: number, k: number, up: number) => (x: number): number => b.h - up - Math.sin((x / b.w) * TAU * k + a) * 7 - Math.sin((x / b.w) * TAU * (k * 2 + 1) + a) * 3;
  tops(b, 5, roll(1, 2, 40), 13, three(LEAVES.gum, 0.24));
  tops(b, 8, roll(3.4, 3, 20), 12, three(LEAVES.cypress, 0.12));
  return b;
};

/** The red mast on its three legs, on the highest hill of the city, over a sea of trees. Wider than the widest screen: there is only one of it. */
const sky = (): Bitmap => {
  const b = new Bitmap(896, 108);
  const slope = (x: number): number => {
    let up = 14;
    for (const [at, high, wide] of [[390, 50, 130], [290, 38, 80], [120, 28, 130], [680, 33, 150]] as const) {
      for (const lap of [-b.w, 0, b.w]) up = Math.max(up, high * Math.max(0, Math.cos(Math.min(Math.PI / 2, Math.abs(x - at + lap) / wide))) ** 1.3 + 8);
    }
    return b.h - up;
  };
  const hill = 0x8eaaa8;
  for (let x = 0; x < b.w; x++) {
    b.vline(x, Math.round(slope(x)), b.h, hill);
    b.vline(x, Math.round(slope(x)), 2, 0xa6bfb4);
  }
  // Houses climb the hills as far as the trees let them.
  const rng = new Rng(23);
  for (let i = 0; i < 210; i++) {
    const x = rng.int(0, b.w - 5);
    const y = Math.round(slope(x) + rng.range(9, 42));
    if (Math.abs(x - 390) > 26 || y > slope(x) + 16) b.rect(x, y, rng.int(3, 5), 3, rng.pick([0xd8dcd0, 0xc6d2cc, 0xdccfc4])).hline(x, y + 3, 4, 0x809c9e);
  }
  const foot = Math.round(slope(390)) + 2;
  // Its white bands are as pale as the sky: left white, only loose red bits would hang in the air.
  const red = 0xc0483f;
  const pale = 0xdb9a8c;
  // Two thirds are legs that lean in to a waist and out again, one third are the three prongs everybody knows it by.
  const high = 34;
  const half = (v: number): number => (v < 0.55 ? lerp(8, 4, v / 0.55) : lerp(4, 7, (v - 0.55) / 0.45));
  for (let j = 0; j < high; j++) {
    const c = Math.floor(j / 6) % 2 ? pale : red;
    const w = Math.round(half(j / high));
    b.rect(390, foot - j, 1, 1, mix(c, hill, 0.35));
    b.rect(390 - w, foot - j, 2, 1, c).rect(389 + w, foot - j, 2, 1, mix(c, C.slate, 0.25));
  }
  for (const v of [0.3, 0.55, 0.98]) {
    const w = Math.round(half(v));
    b.rect(390 - w, foot - Math.round(high * v), w * 2 + 1, 2, red);
  }
  for (const [x, long] of [[383, 14], [390, 11], [396, 14]] as const) {
    for (let j = 0; j < long; j++) b.rect(x, foot - high - j, j < long - 5 ? 2 : 1, 1, j < 5 || j >= long - 5 ? red : pale);
  }
  tops(b, 31, (x) => b.h - 13 - Math.sin((x / b.w) * TAU * 5) * 3, 9, three(LEAVES.gum, 0.5));
  return b;
};

export const drawBackdrop = (atlas: Atlas): void => {
  atlas.add('pk-woods', woods(afar()), 0);
  atlas.add('pk-far', far(), 0);
  atlas.add('pk-sky', sky(), 0);
};

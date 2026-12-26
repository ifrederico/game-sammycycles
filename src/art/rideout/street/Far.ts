import type { Atlas } from '../../Atlas.ts';
import { Bitmap, mix } from '../../Bitmap.ts';
import { C, type Ramp } from '../../Palette.ts';
import { Rng } from '../../../utils/Random.ts';
import { CHASE, GLOW, LAMP, neon, win } from './Kit.ts';
import { crown, type Cloud } from '../../bay/park/Brush.ts';
import { GREENS } from './Park.ts';

/** What stands at the end of each stretch of the ride, small and pale on the horizon. One always rides towards something. */

interface Look {
  readonly near: Ramp;
  readonly far: Ramp;
  /** Every how many-th window is lit. */
  readonly lit: number;
}

/** One tower of the skyline: a light and a dark side, and a top one can recognise. */
const tower = (b: Bitmap, x: number, h: number, w: number, r: Ramp, top: 'flat' | 'step' | 'point' | 'slant' | 'crown', lit: number, rng: Rng): void => {
  const y = b.h - h;
  const side = Math.max(2, Math.round(w * 0.3));
  const body = (x0: number, y0: number, w0: number): void => {
    b.rect(x0, y0, w0, b.h - y0, r[2]).rect(x0, y0, 2, b.h - y0, r[4]).rect(x0 + w0 - side, y0, side, b.h - y0, r[1]).rect(x0, y0, w0, 1, r[4]);
  };
  if (top === 'step') {
    body(x + Math.round(w * 0.32), y, Math.round(w * 0.36));
    body(x + Math.round(w * 0.16), y + Math.round(h * 0.12), Math.round(w * 0.68));
    body(x, y + Math.round(h * 0.28), w);
    b.rect(x + (w >> 1), y - 14, 1, 14, r[4]);
  } else if (top === 'point' || top === 'crown') {
    const t = Math.round(w * (top === 'crown' ? 1.5 : 0.9));
    for (let j = 0; j < t; j++) {
      const half = ((j + 1) / t) ** (top === 'crown' ? 1.7 : 1) * (w / 2);
      b.rect(Math.round(x + w / 2 - half), y + j, Math.max(1, Math.round(half * 2)), 1, r[3]).rect(Math.round(x + w / 2 + half * 0.2), y + j, Math.max(1, Math.round(half * 0.8)), 1, r[1]);
    }
    body(x, y + t, w);
    b.rect(x + (w >> 1), y - 8, 1, 9, r[4]);
  } else if (top === 'slant') {
    body(x, y + 10, w);
    for (let i = 0; i < w; i++) b.rect(x + i, y + Math.round((i / w) * 10), 1, 11, i > w - side ? r[1] : r[2]).rect(x + i, y + Math.round((i / w) * 10), 1, 1, r[4]);
  } else body(x, y, w);
  for (let j = b.h - h + Math.round(h * 0.34); j < b.h - 6; j += 5) for (let i = x + 4; i < x + w - 3; i += 4) {
    if (b.mat(i, j) === 0) continue;
    if (rng.chance(1 / lit)) b.rect(i, j, 2, 2, LAMP, win(rng.int(0, 28)));
    else b.rect(i, j, 2, 2, mix(r[1], r[2], 0.35));
  }
};

const TOPS = ['flat', 'step', 'point', 'slant', 'crown', 'flat', 'step'] as const;

/** Two rows of towers. They are highest left and right of the middle, so that the gap at the end of the street stays open. */
const skyline = (w: number, h: number, seed: number, look: Look, gap: number): Bitmap => {
  const b = new Bitmap(w, h);
  const rng = new Rng(seed);
  for (const [k, r] of [look.far, look.near].entries()) {
    let x = -rng.int(0, 12);
    while (x < w) {
      const t = rng.int(k ? 18 : 13, k ? 32 : 24);
      const from = Math.abs(x + t / 2 - w / 2);
      const swell = 0.42 + 0.46 * Math.exp(-(((from - gap * 2.6) / (w * 0.22)) ** 2)) + rng.range(-0.12, 0.12);
      if (from > gap) tower(b, x, Math.round((h - 16) * swell * (k ? 0.72 : 1)), t, r, rng.pick(TOPS), look.lit, rng);
      x += t + (k ? rng.int(-3, 5) : rng.int(0, 7));
    }
  }
  return b;
};

const HAZY: Look = { near: [0x7a7f9c, 0x9a94a4, 0xc0aea6, 0xd8c4ac, 0xf4dfba], far: [0xa8a4ac, 0xbcb2ac, 0xd6c4ac, 0xe4d0b0, 0xf8e4bc], lit: 40 };
const WARM: Look = { near: [0x7a6a84, 0x94808e, 0xc09a8c, 0xdcb898, 0xffdca8], far: [0xb09a98, 0xc4a896, 0xe0bf98, 0xeecf9f, 0xffe2ae], lit: 9 };
const DARK: Look = { near: [0x2a2a58, 0x3a3470, 0x554890, 0x7060a4, 0xa88cc0], far: [0x5a3f80, 0x6c4a8c, 0x8a5c9c, 0xa470a8, 0xd090b4], lit: 2 };

/** The tall narrow house at the end of the square, with a big apple of light on its mast. */
const beacon = (): Bitmap => {
  const b = new Bitmap(58, 158);
  const m = 29;
  b.rect(m - 1, 20, 3, 20, 0x5b5690);
  // Everything pale and round up here would be a second moon. So: a big apple of red glass, a rib between its panes, with a green leaf.
  b.oval(m - 4, 14, 9, 10, 0x7a1238).oval(m + 5, 14, 9, 10, 0x7a1238).rect(m - 5, 20, 11, 5, 0x7a1238);
  b.oval(m - 4, 14, 8, 9, 0xf0283c, GLOW).oval(m + 5, 14, 8, 9, 0xf0283c, GLOW).rect(m - 4, 20, 9, 3, 0xf0283c, GLOW);
  b.oval(m - 4, 13, 5, 6, 0xff5a4a, GLOW).oval(m + 5, 13, 5, 6, 0xff5a4a, GLOW).oval(m - 7, 10, 2, 3, 0xffb27a, GLOW);
  for (const x of [m - 6, m, m + 6]) b.rect(x, x === m ? 8 : 6, 1, x === m ? 14 : 16, 0x9a1a40);
  for (const y of [10, 16]) b.rect(m - 11, y, 24, 1, 0x9a1a40);
  // Bulbs where the ribs meet, one after the other.
  [m - 6, m, m + 6].forEach((x, i) => [10, 16].forEach((y, k) => b.rect(x, y, 1, 1, 0xffe08a, neon(CHASE + ((i + k * 2) % 4)))));
  b.rect(m, 1, 2, 6, 0x5a3020).poly([[m + 2, 4], [m + 6, 0], [m + 11, 1], [m + 7, 5]], 0x5fe07a, GLOW);
  b.poly([[m - 17, 158], [m - 14, 38], [m + 15, 38], [m + 18, 158]], 0x1d1a3a);
  b.rect(m - 13, 40, 27, 3, 0x8f86b8);
  const screens: readonly (readonly [number, number, number, number])[] = [[46, 24, 0x4fe0e0, 0x1f5fa8], [74, 18, 0xffc92e, 0xe4305a], [96, 26, 0xef709d, 0x6a3a9a], [126, 16, 0xf4e5c3, 0xf0503c]];
  for (const [y, h, a, c] of screens) {
    b.rect(m - 12, y, 25, h, c, GLOW).rect(m - 12, y, 25, 1, a, GLOW).rect(m - 12, y + h - 1, 25, 1, a, GLOW);
    if (h > 20) b.oval(m + 0.5, y + h / 2, 8, 8, a, GLOW).oval(m + 0.5, y + h / 2, 4, 4, C.paper, GLOW);
    else b.rect(m - 8, y + 5, 17, 3, a, GLOW).rect(m - 6, y + h - 7, 13, 3, a, GLOW);
  }
  for (const [x, y, w, h, c] of [[0, 92, 11, 40, 0xe4305a], [47, 80, 11, 34, 0x4fd0c8], [2, 138, 10, 18, 0xffc92e], [46, 122, 12, 30, 0xf28a3c]] as const) {
    b.rect(x - 1, y - 1, w + 2, 159 - y, 0x2c2b56).rect(x, y, w, h, c, GLOW).rect(x + 2, y + 4, w - 4, 3, C.paper, GLOW).rect(x + 2, y + 10, w - 4, 2, C.paper, GLOW);
  }
  return b;
};

/** River, pier and the other shore. The sun goes down behind it; the middle stays open for it. */
const river = (): Bitmap => {
  const w = 480;
  const b = new Bitmap(w, 34);
  const m = w / 2;
  // The hills of the other side, with a few towers on them.
  for (let x = 0; x < w; x++) {
    const from = Math.abs(x - m);
    const y = Math.round(13 - Math.min(7, from * 0.03) - Math.sin(x * 0.031) * 2 - Math.sin(x * 0.011 + 1) * 2);
    b.rect(x, y, 1, 24 - y, 0x7a3f74).rect(x, y, 1, 1, 0xffa64a, GLOW);
  }
  const rng = new Rng(9);
  for (let x = 8; x < w; x += rng.int(12, 30)) {
    if (Math.abs(x - m) < 46) continue;
    const h = rng.int(5, 15);
    const t = rng.int(5, 9);
    b.rect(x, 12 - h + 2, t, h + 6, 0x683766).rect(x < m ? x + t - 1 : x, 12 - h + 2, 1, h + 4, 0xffa64a, GLOW).rect(x, 12 - h + 2, t, 1, 0xffc86a, GLOW);
    if (rng.chance(0.5)) b.rect(x + 2, 12 - h + 6, 1, 1, LAMP, GLOW);
  }
  b.rect(0, 20, w, 14, 0x94506e);
  for (let j = 0; j < 14; j++) {
    // The road of light on the water gets wider towards us.
    const half = 14 + j * 4;
    for (let x = 0; x < w; x += 4) {
      const from = Math.abs(x + 2 - m);
      const on = from < half ? 0.85 : 0.42 * Math.exp(-(from - half) / 150);
      if (rng.chance(on)) b.rect(x + rng.int(-1, 1), 20 + j, rng.int(3, 7), 1, from < half * 0.6 ? 0xfff0b0 : from < half * 1.3 ? 0xffc86a : 0xf0805e, GLOW);
    }
  }
  // A pier on each side, a sailing boat, the ferry.
  for (const [x, t] of [[m - 210, 130], [m + 78, 150]] as const) {
    b.rect(x, 24, t, 3, 0x3a2350).rect(x, 23, t, 1, 0xffc86a, GLOW);
    for (let i = 3; i < t; i += 9) b.rect(x + i, 27, 2, 7, 0x3a2350);
    for (let i = 8; i < t; i += 24) b.rect(x + i, 15, 1, 9, 0x3a2350).rect(x + i - 1, 13, 3, 3, LAMP, GLOW);
  }
  b.poly([[m - 40, 21], [m - 33, 4], [m - 33, 21]], 0x4a2a5c).poly([[m - 32, 21], [m - 32, 7], [m - 25, 21]], 0x6e3a68).rect(m - 41, 21, 17, 2, 0x2c1f44).rect(m - 33, 3, 1, 19, 0x2c1f44);
  b.rect(m + 34, 19, 28, 4, 0x3a2350).rect(m + 38, 15, 20, 4, 0x5a3060).rect(m + 44, 12, 5, 3, 0x3a2350);
  for (let i = 0; i < 5; i++) b.rect(m + 40 + i * 4, 16, 2, 2, LAMP, GLOW);
  return b;
};

/** Woods across the end of the park, towers behind them. */
const parkEnd = (): readonly ((atlas: Atlas) => void)[] => {
  const b = new Bitmap(380, 100);
  const rng = new Rng(4);
  return [
    () => b.blit(skyline(380, 100, 21, WARM, 20), 0, 0),
    ...[GREENS.leaf, GREENS.deep, GREENS.turn].map((tones, k) => (): void => {
      const clouds: Cloud[] = [];
      for (let x = k * 18 - 10; x < 400; x += k === 2 ? 118 : 44) clouds.push([x + rng.range(-8, 8), 82 + k * 5 + rng.range(-4, 4), rng.range(18, 28), rng.range(9, 14)]);
      crown(b, 30 + k, tones, clouds, 4.2);
    }),
    (atlas) => atlas.add('ro-far-park', b.rect(0, 92, 380, 8, 0x37684c)),
  ];
};

export const FAR_PARTS: readonly ((atlas: Atlas) => void)[] = [
  (atlas) => atlas.add('ro-far-harlem', skyline(380, 96, 7, HAZY, 16)),
  ...parkEnd(),
  (atlas) => atlas.add('ro-far-square', skyline(320, 96, 3, DARK, 22)),
  (atlas) => atlas.add('ro-far-beacon', beacon()),
  (atlas) => atlas.add('ro-far-river', river()),
];

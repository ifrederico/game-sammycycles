import type { Atlas } from '../../Atlas.ts';
import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { bust } from '../../BlockArt.ts';
import { R, ramp, type Ramp } from '../../Palette.ts';
import { Rng } from '../../../utils/Random.ts';
import { column, GLOW, GOLD, JADE, LACQUER, lantern, neon, NIGHT, roof, sign, STONE, TILE, TUBE, win } from './Tools.ts';

/** What stands or happens only once: the gate, the lion dance, and the pyramid behind the roofs. */

const INK = 0x141a30;
const MOSS: Ramp = [0x565a72, 0x7c8092, 0xa8aab0, 0xccccc4, 0xf0ead8];

// ------------------------------------------------------------------------------------------------ the gate

/** The paving under the gate after the rain, and the columns of its rails, counted from the middle. The road takes them over: see `border/Seam.ts`. */
export const WET = { stone: 0x7d7290, joint: 0x51496c, warm: 0xe08c5c, rail: 0xdcd6e6, groove: 0x2c2846 } as const;
export const RAILS = [-10, -1, 8] as const;

/** The street behind the gate: two rows of lit houses that run away uphill, and lanterns over it. */
const vista = (b: Bitmap, x0: number, x1: number, y0: number, y1: number): void => {
  const cx = (x0 + x1) / 2;
  const vy = y0 + 24;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const d = Math.abs(x + 0.5 - cx) / (cx - x0);
    const near = 0.12 + d * 0.88;
    const top = vy - 44 * near + 6;
    const foot = vy + (y1 - vy) * near * 1.02;
    let c: number;
    let m: number = MAT.solid;
    if (y >= foot) {
      // Wet setts: they keep the light of the lantern, and three rails run towards us.
      const down = (y + 1 - vy) / (y1 - vy);
      const off = (x - cx) / down;
      const warm = Math.max(0, 1 - Math.abs(off) / 22);
      c = mix(mix(WET.stone, WET.joint, (y % 3 === 0 ? 0.75 : 0) + (y + x) % 5 * 0.04), WET.warm, 0.62 * warm);
      if (RAILS.some((q) => Math.round(cx + q * down) === x)) c = WET.rail;
    }
    else if (y < top) c = mix(0x2a2a62, 0xa04a80, Math.max(0, (y - y0) / 30));
    else {
      const left = x < cx;
      c = left ? 0x7a3c56 : 0x9a5a5a;
      // Windows and shops shrink towards the end of the street.
      const u = 1 / near;
      const v = (y - top) / (foot - top);
      const col = Math.floor(u * 5.2);
      const frac = (u * 5.2) % 1;
      if (v > 0.74 && v < 0.95) {
        c = frac < 0.16 ? 0x4a2440 : v < 0.79 ? [0xe0a050, 0xc86050, 0x5ab090][col % 3]! : [0xb87838, 0xa04c40, 0xa87848][(col + (left ? 0 : 1)) % 3]!;
        if (frac >= 0.16) m = GLOW;
      } else if (frac > 0.3 && frac < 0.75 && ((v > 0.14 && v < 0.28) || (v > 0.42 && v < 0.58)) && d > 0.16) {
        c = (col * 7 + Math.floor(v * 3)) % 3 ? 0xffd070 : 0x4a4070;
        if (c === 0xffd070) m = GLOW;
      } else if (v < 0.07) c = left ? 0x4f9a80 : 0xd09a4a;
    }
    b.px(x, y, c, m);
  }
  for (const [y, r, n] of [[y0 + 15, 18, 5]] as const) {
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1;
      const X = Math.round(cx + u * r);
      const Y = Math.round(y + 4 * (1 - u * u));
      b.rect(X, Y, r > 20 ? 2 : 1, r > 20 ? 3 : 2, i % 2 ? 0xffd060 : 0xff6248, GLOW);
    }
  }
};

/** Two of them look at each other over the pearl on the ridge. Nose to the right. */
const RIDGE_DRAGON = [
  '...............g..g.....',
  '................GgG.....',
  'g..............GGGGG....',
  '.g............GGkGGGGG..',
  '.gG....g..g..gGGGGGrrr..',
  '..GG..gGGgGg..GGG.GGG...',
  '..gGG.GGGGGGG.GGg.......',
  '...gGGGGggGGGGGGg.......',
  '....gGGg...gGGGg........',
  '.....gg.....ggg.........',
  '....yyy.....yyy.........',
] as const;

const PILLARS = [7, 36, 86, 115] as const;
const GATE_H = 90;

/** Low enough to stand in the dip of the road with nothing but sky over its roof. */
const gate = (): Bitmap => {
  const b = new Bitmap(132, GATE_H);
  vista(b, 16, 116, 47, GATE_H);
  // Beams from pillar to pillar, painted in bands.
  const beam = (x: number, y: number, w: number): void => {
    b.rect(x, y, w, 2, LACQUER[2]).hline(x, y, w, LACQUER[4]);
    b.rect(x, y + 2, w, 4, JADE[1]).hline(x, y + 2, w, GOLD[2]).hline(x, y + 5, w, GOLD[1]);
    for (let i = 3; i < w - 3; i += 6) b.rect(x + i, y + 3, 3, 2, GOLD[3]);
    b.rect(x, y + 6, w, 2, LACQUER[1]).hline(x, y + 8, w, 0x2a1e3a);
  };
  beam(8, 51, 38);
  beam(86, 51, 38);
  beam(42, 49, 48);
  // The board with its wish: peace.
  b.rect(46, 33, 40, 16, GOLD[2]).hline(46, 33, 40, GOLD[4]).rect(47, 34, 38, 14, 0x1d3a5c).frame(47, 34, 38, 14, GOLD[1]);
  sign(b, 52, 36, '平', 0xffe08a, neon(2));
  sign(b, 69, 36, '安', 0xffe08a, neon(2));
  for (const [i, x] of PILLARS.entries()) {
    const top = i === 1 || i === 2 ? 33 : 48;
    b.rect(x, top, 10, GATE_H - top, STONE[2]).rect(x, top, 2, GATE_H - top, STONE[3]).vline(x, top, GATE_H - top, STONE[4]).rect(x + 8, top, 2, GATE_H - top, STONE[1]);
    for (let y = top + 9; y < 76; y += 10) b.hline(x + 1, y, 8, STONE[1]).hline(x + 1, y + 1, 8, STONE[3]);
    b.rect(x - 2, 77, 14, 13, MOSS[2]).hline(x - 2, 77, 14, MOSS[4]).rect(x + 9, 78, 3, 12, MOSS[1]).hline(x - 2, 80, 14, MOSS[1]).hline(x - 3, 87, 16, MOSS[3]).rect(x - 3, 88, 16, 2, MOSS[1]);
  }
  roof(b, 0, 48, 48, 9, TILE.green, { lift: 6, top: 0.64, tube: TUBE.gold });
  roof(b, 84, 48, 48, 9, TILE.green, { lift: 6, top: 0.64, tube: TUBE.gold });
  roof(b, 25, 31, 82, 13, TILE.green, { lift: 8, top: 0.68, tube: TUBE.gold });
  const key = { g: 0xe0a040, G: 0xffe08a, k: INK, r: TUBE.red[0], y: 0xe0a040 };
  b.art(37, 5, RIDGE_DRAGON, key, GLOW);
  const d = new Bitmap(24, 11);
  d.art(0, 0, RIDGE_DRAGON, key, GLOW);
  b.blit(d, 71, 5, true);
  b.oval(66, 5, 3.5, 3.5, 0xffc650, neon(2)).rect(64, 3, 2, 2, 0xfff2dc, GLOW).rect(65, 9, 2, 7, GOLD[2]);
  // One great lantern in the middle, a small one in each side door.
  lantern(b, 66, 57, 13);
  lantern(b, 26, 60, 5, true);
  lantern(b, 105, 60, 5, true);
  return b;
};

/** A guardian of stone on its plinth, with a ball under its paw. Looks to the right. */
const guardian = (): Bitmap => {
  const b = new Bitmap(22, 32);
  b.rect(2, 22, 18, 10, MOSS[2]).hline(1, 21, 20, MOSS[4]).hline(1, 22, 20, MOSS[1]).rect(17, 23, 3, 9, MOSS[1]).rect(5, 25, 9, 4, MOSS[1]).hline(5, 29, 9, MOSS[3]);
  const [k, d, m, l, w] = MOSS;
  b.oval(6, 17, 4.5, 4.5, d).oval(7, 16, 4, 4, m);
  b.rect(6, 10, 7, 11, m).rect(6, 10, 2, 10, l).rect(13, 13, 2, 8, m).vline(15, 14, 7, d).vline(12, 14, 7, d);
  b.rect(12, 19, 5, 2, l).rect(4, 20, 6, 1, l);
  b.oval(18, 19, 2.4, 2.4, l).px(17, 18, w);
  // The mane is made of curls.
  b.oval(9, 7, 6.4, 6.4, d);
  for (const [x, y] of [[5, 3], [8, 2], [11, 2], [3, 7], [4, 11], [7, 13], [10, 13]] as const) {
    b.oval(x, y, 1.8, 1.8, l);
    b.px(x, y, d);
  }
  b.oval(12.5, 7.5, 4.4, 4.4, m).rect(10, 4, 4, 1, l).rect(14, 7, 3, 2, l);
  b.px(11, 6, k);
  b.px(15, 6, k);
  b.rect(12, 10, 5, 2, k).hline(12, 12, 5, l);
  b.outline(INK);
  return b;
};

// ------------------------------------------------------------------------------------------------ the lion dance

/** Two people under one lion. Frames: standing tall, stepping, looking down, stepping back. */
const lion = (f: number): Bitmap => {
  const b = new Bitmap(76, 60);
  const hop = [0, 2, 5, 1][f]!;
  const red: Ramp = ramp(0xe84038);
  const fur = 0xfff2dc;
  const leg = (x: number, knee: number, foot: number): void => {
    // Trousers with fringes of fur, and soft shoes.
    b.poly([[x, 34], [x + 7, 34], [x + 6 + knee, 45], [x + 6 + foot, 55], [x + foot, 55], [x - 1 + knee, 45]], red[1]);
    b.poly([[x, 34], [x + 4, 34], [x + 3 + knee, 45], [x + 3 + foot, 55], [x + foot, 55], [x - 1 + knee, 45]], red[2]);
    for (const [y, dx] of [[40, knee * 0.5], [47, knee * 0.8 + foot * 0.2], [53, foot]] as const) b.rect(x - 1 + Math.round(dx), y, 8, 2, fur).hline(x - 1 + Math.round(dx), y + 1, 8, 0xe8c078);
    b.rect(x + foot, 55, 9, 3, GOLD[2]).hline(x + foot, 57, 9, GOLD[0]);
  };
  const s = f % 2 ? 4 : 0;
  leg(8 - (s >> 1), 2, -s);
  leg(19, 1, s);
  leg(39, 2, s);
  leg(48, 3, -(s >> 1));
  // The cloth hangs over both of them in scallops.
  for (let x = 2; x < 56; x++) {
    const t = (x - 2) / 54;
    const top = 19 + Math.round(5 * Math.sin(t * Math.PI * 2 + 0.6 + f * 0.7)) - Math.round(t * 5) + (t > 0.6 ? Math.round(hop * (t - 0.6) * 1.6) : 0) + (t < 0.08 ? 4 : 0);
    const low = 38 + Math.round(1.5 * Math.sin(t * 9 + f));
    for (let y = top; y < low; y++) {
      const v = (y - top) / (low - top);
      const scale = (Math.floor(x + (Math.floor(y / 5) % 2) * 4) % 8 === 0) || y % 5 === 0;
      b.px(x, y, v < 0.16 ? GOLD[4] : v < 0.24 ? 0xf08a3c : scale ? red[1] : v > 0.7 ? red[1] : red[2]);
    }
    b.vline(x, low, 2 + (x % 5 < 3 ? 2 : 0), x % 5 === 4 ? 0xe8c078 : fur);
    if (x % 5 < 3) b.px(x, top - 1, GOLD[3]);
  }
  // Tail.
  b.line(2, 24, 0, 17 + (f % 2) * 3, fur).line(3, 24, 1, 16 + (f % 2) * 3, GOLD[3]);
  // The head: brow, eyes that never miss anything, horn, jaw and beard.
  const y = 3 + hop;
  const open = f === 0 || f === 2 ? 3 : 0;
  b.rect(50, y + 25, 17, 5 + open, 0x5a1a30);
  b.rect(51, y + 27 + open, 17, 4, GOLD[2]).hline(51, y + 27 + open, 17, GOLD[4]);
  for (let i = 0; i < 17; i += 2) b.vline(51 + i, y + 31 + open, 4 + (i % 4), fur).vline(52 + i, y + 31 + open, 3, 0xe8c078);
  b.oval(56, y + 15, 14, 12, red[1]).oval(55, y + 14, 13, 11, red[2]);
  b.oval(51, y + 9, 8, 4, red[3]);
  b.rect(60, y + 17, 12, 8, GOLD[2]).hline(60, y + 17, 12, GOLD[4]).hline(61, y + 25, 11, fur).rect(68, y + 15, 5, 4, JADE[3]).rect(69, y + 18, 3, 1, JADE[1]);
  for (const x of [62, 66, 70]) b.rect(x, y + 25, 2, 2, fur);
  b.oval(55, y + 15, 5.5, 5.5, fur).oval(56, y + 15, 4, 4, GOLD[2]).oval(57, y + 15, 2.5, 2.5, INK).rect(56, y + 13, 2, 2, 0xffffff);
  b.oval(67, y + 12, 3.5, 4, fur).oval(68, y + 12, 2, 2.5, INK).px(67, y + 11, 0xffffff);
  b.poly([[48, y + 9], [54, y + 6], [62, y + 7], [62, y + 10], [54, y + 9], [49, y + 12]], JADE[3]);
  b.poly([[63, y + 7], [70, y + 5], [72, y + 8], [64, y + 9]], JADE[3]);
  b.poly([[58, y + 4], [60, y - 4], [64, y - 2], [63, y + 5]], GOLD[3]);
  b.vline(63, y - 2, 6, GOLD[1]);
  for (const [x, dy, c] of [[45, 5, 0x4fd0e0], [50, 1, 0xffc650], [67, 1, 0xff7ab4]] as const) b.oval(x + 0.5, y + dy, 2.5, 2.5, c).px(x - 1, y + dy - 1, 0xffffff);
  // Fur all around the back of the head.
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.62 + i * 0.09);
    const X = Math.round(55 + Math.cos(a) * 14);
    const Y = Math.round(y + 15 - Math.sin(a) * 12);
    b.rect(X - 2, Y - 1, 4, 3, i % 2 ? fur : GOLD[3]);
  }
  b.oval(44, y + 19, 4, 3, fur).oval(44, y + 19, 2, 1.5, 0xf4a0a0);
  b.outline(INK);
  return b;
};

/** A drum as big as the drummer. */
const drummer = (f: number): Bitmap => {
  const b = new Bitmap(40, 48);
  bust(b, 20, 26, 23, { shirt: 0xf0b43c, hair: 0x2b2738, style: 'kerchief', hat: 0xd8383c });
  // A cheek past the far eye, or the eye melts into the outline.
  b.rect(24, 7, 1, 2, 0xf3c4a0);
  b.rect(10, 27, 21, 14, LACQUER[2]).rect(10, 27, 4, 14, LACQUER[3]).rect(27, 27, 4, 14, LACQUER[1]).hline(8, 25, 25, 0xfff2dc).hline(8, 26, 25, 0xe8d0a8).rect(8, 29, 25, 9, LACQUER[2]).rect(8, 29, 4, 9, LACQUER[3]).rect(29, 29, 4, 9, LACQUER[1]);
  for (let x = 9; x < 33; x += 4) b.px(x, 28, GOLD[4]);
  b.hline(9, 40, 23, GOLD[1]).rect(18, 31, 5, 5, GOLD[3]).rect(19, 32, 3, 3, GOLD[1]);
  b.line(11, 41, 7, 47, R.wood[2]).line(29, 41, 33, 47, R.wood[1]).line(12, 41, 8, 47, R.wood[2]).line(28, 41, 32, 47, R.wood[1]).hline(10, 44, 21, R.wood[1]);
  // One stick up, one stick down, and the other way round.
  const arm = (side: 1 | -1, up: boolean): void => {
    const sx = 20 + side * 5;
    const hx = 20 + side * 11;
    const hy = up ? 11 : 20;
    for (const k of [0, 1, 2]) b.line(sx, 14 + k, hx, hy + k, k < 2 ? 0xf0b43c : 0xb47a34);
    b.rect(hx - 1, hy - 1, 3, 3, 0xf3c4a0).line(hx, hy, hx - side * (up ? 2 : 5), up ? hy - 9 : hy + 4, GOLD[4]);
  };
  arm(-1, f === 0);
  arm(1, f === 1);
  b.outline(INK);
  return b;
};

/** Red firecrackers on a pole. The lowest of them has just gone off. */
const crackers = (f: number): Bitmap => {
  const b = new Bitmap(26, 74);
  b.line(4, 73, 14, 3, R.wood[2]).line(5, 73, 15, 3, R.wood[1]);
  b.vline(15, 3, 4, NIGHT);
  for (let y = 7; y < 48; y += 3) b.rect(12, y, 3, 2, 0xf04a3c).rect(16, y + 1, 3, 2, 0xd0343c).px(12, y, 0xffa080);
  b.vline(15, 7, 42, GOLD[2]);
  b.outline(INK);
  const spark = f ? [[15, 50], [10, 48], [20, 53], [13, 56], [19, 46]] : [[15, 52], [19, 50], [11, 53], [17, 57], [10, 47]];
  spark.forEach(([x, y], i) => {
    const c = i === 0 ? 0xfff6e0 : 0xffc650;
    b.hline(x! - 2, y!, 5, c, GLOW).vline(x!, y! - 2, 5, c, GLOW);
    if (i === 0) b.rect(x! - 2, y! - 2, 5, 5, c, GLOW);
  });
  return b;
};

/** Red paper on the pavement, as much of it as belongs to a new year. */
const confetti = (): Bitmap => {
  const b = new Bitmap(24, 7);
  const rng = new Rng(8);
  for (let i = 0; i < 30; i++) b.hline(rng.int(0, 22), rng.int(0, 6), rng.int(1, 2), [0xf04a3c, 0xc83040, 0xff8a6a, GOLD[2]][i % 4]!);
  return b;
};

// ------------------------------------------------------------------------------------------------ the pyramid

/** Downtown's slim pyramid with its two shoulders. Its tip is a lantern of its own. */
const pyramid = (): Bitmap => {
  const w = 46;
  const h = 152;
  const b = new Bitmap(w, h);
  const cx = w / 2;
  const half = (y: number): number => 0.6 + (y / h) * 19;
  for (let y = 0; y < h; y++) {
    const u = half(y);
    const l = Math.round(cx - u);
    const r = Math.round(cx + u);
    b.hline(l, y, r - l, 0xd8d0dc).hline(l, y, Math.max(1, Math.round(u * 0.14)), 0xfff2e4).hline(Math.round(cx + u * 0.42), y, r - Math.round(cx + u * 0.42), 0x9a90b4);
    if (y < 32) b.hline(l, y, r - l, mix(0xfff6e0, 0xffc878, y / 32), GLOW);
    else if (y % 4 < 2 && y > 35 && y < h - 10) {
      // Bands of windows, on or off in groups.
      for (let x = l + 2; x < r - 2; x++) if ((x + 60) % 4) b.px(x, y, x < cx + u * 0.42 ? 0x6a7ca4 : 0x50608c, win(Math.floor(y / 4) * 3 + Math.floor(x / 8)));
    }
  }
  for (const [side, c] of [[-1, 0xc4bacc], [1, 0x8a80a8]] as const) {
    for (let y = 40; y < 78; y++) {
      const u = half(y);
      const out = half(78) - 1;
      const [from, to] = side < 0 ? [Math.round(cx - out), Math.round(cx - u)] : [Math.round(cx + u), Math.round(cx + out)];
      if (to > from) b.hline(from, y, to - from, c);
    }
  }
  b.rect(2, h - 8, w - 4, 8, 0x8a80a0);
  for (let x = 3; x < w - 8; x += 6) b.line(x, h - 1, x + 3, h - 8, 0xe4dce4).line(x + 6, h - 1, x + 3, h - 8, 0xc0b4c8);
  return b;
};

/** Lanterns in three sizes for the strings that cross the street. */
const big = (w: number, gold: boolean): Bitmap => {
  const b = new Bitmap(w, Math.round(w * 0.82) + 2 + Math.max(2, Math.round(w * 0.36)));
  lantern(b, w >> 1, 0, w, gold);
  return b;
};

export const LANTERN_SIZES = [7, 9, 13, 17, 21] as const;

const pole = (): Bitmap => {
  const b = new Bitmap(9, 100);
  column(b, 3, 4, 96);
  b.rect(3, 0, 3, 4, GOLD[3]).px(4, 0, GOLD[4]);
  b.rect(1, 92, 7, 8, STONE[1]).hline(1, 92, 7, STONE[3]);
  return b;
};

export const drawSights = (atlas: Atlas): void => {
  atlas.add('ct-gate', gate());
  atlas.add('ct-guardian', guardian());
  for (let f = 0; f < 4; f++) atlas.add(`ct-lion-${f}`, lion(f), 38, 58);
  for (const f of [0, 1]) {
    atlas.add(`ct-drummer-${f}`, drummer(f));
    atlas.add(`ct-crackers-${f}`, crackers(f), 4, 74);
  }
  atlas.add('ct-confetti', confetti());
  atlas.add('ct-pyramid', pyramid());
  LANTERN_SIZES.forEach((w, i) => {
    atlas.add(`ct-lantern-red-${i}`, big(w, false), w >> 1, 0);
    atlas.add(`ct-lantern-gold-${i}`, big(w, true), w >> 1, 0);
  });
  atlas.add('ct-pole', pole());
};

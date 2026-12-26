/** What the ground under San Francisco has kept: ships, gold, bones, and a safe that somebody is still working on. */
import type { Atlas } from '../Atlas.ts';
import { Bitmap, MAT, mix } from '../Bitmap.ts';
import { C, R } from '../Palette.ts';
import { DARK, LAMP, barrel, crate } from './Kit.ts';

const wood = [mix(R.wood[0], DARK, 0.3), R.wood[0], R.wood[1], R.wood[2], R.wood[3]] as const;
const BONE = mix(R.cream[2], 0x5b3b36, 0.24);
const BONE_LOW = mix(R.cream[2], 0x3a2836, 0.56);

const anchor = (b: Bitmap, x: number, y: number): void => {
  b.ring(x + 0.5, y, 3, 1.2, R.steel[3]);
  b.rect(x - 1, y + 3, 3, 21, R.steel[2]);
  b.vline(x - 1, y + 3, 21, R.steel[4]);
  b.rect(x - 7, y + 6, 15, 2, R.steel[2]);
  b.hline(x - 7, y + 6, 15, R.steel[4]);
  for (let i = -9; i <= 9; i++) {
    const h = y + 24 - Math.round((i / 9) ** 2 * 8);
    b.rect(x + i, h, 1, 3, R.steel[2]);
    b.px(x + i, h, R.steel[3]);
  }
  b.poly([[x - 12, y + 18], [x - 9, y + 11], [x - 6, y + 18]], R.steel[3]);
  b.poly([[x + 7, y + 18], [x + 10, y + 11], [x + 13, y + 18]], R.steel[2]);
};

/** A hull lying on its keel, half of its planks gone, and a light in the cabin. */
const hull = (): Bitmap => {
  const b = new Bitmap(150, 60);
  const rail = (x: number): number => 14 + Math.round(9 * Math.sin(((x - 8) / 128) * Math.PI)) - Math.round(Math.max(0, x - 104) * 0.26);
  const keel = (x: number): number => 55 - Math.round(Math.max(0, x - 92) ** 1.75 * 0.058) - Math.round(Math.max(0, 22 - x) * 0.7);
  for (let x = 8; x < 136; x++) {
    const [top, low] = [rail(x), keel(x)];
    for (let y = top; y < low; y++) {
      const row = Math.floor((y - top) / 5);
      const whole = x < 46 || row === 0 || (row * 37 + Math.floor(x / 17) * 23) % 10 < (row < 3 ? 3 : 6);
      if (whole) b.px(x, y, (y - top) % 5 === 0 ? wood[4] : (y - top) % 5 === 4 ? wood[1] : (x + row * 13) % 29 === 0 ? wood[1] : wood[3]);
      else b.px(x, y, 0x1c1830);
    }
    b.rect(x, low, 1, 4, wood[2]);
    b.px(x, low, wood[4]);
    b.px(x, low + 3, wood[0]);
  }
  for (let x = 50; x < 130; x += 9) {
    for (let y = rail(x) - 3; y < keel(x); y++) {
      b.rect(x, y, 3, 1, wood[2]);
      b.px(x, y, wood[4]);
    }
  }
  // The stern cabin.
  b.rect(8, 7, 32, 10, wood[3]);
  b.hline(6, 6, 36, wood[4]);
  for (let x = 11; x < 38; x += 7) {
    b.rect(x, 10, 5, 5, x === 25 ? LAMP : 0x232b48, x === 25 ? MAT.glow : MAT.solid);
    b.px(x + 2, 12, wood[1]);
  }
  b.line(134, 6, 148, 0, wood[4]);
  b.line(134, 7, 148, 1, wood[2]);
  b.rect(66, 0, 4, 20, wood[2]);
  b.vline(66, 0, 20, wood[4]);
  anchor(b, 121, 28);
  return b;
};

/** The hollow has the shape of a bottle. Nobody knows who was first, the ship or the joke. */
const bottle = (): Bitmap => {
  const b = new Bitmap(148, 58);
  const mid = 29;
  const half = (x: number): number => (x < 6 ? 20 + x : x < 88 ? 27 : x < 108 ? 27 - Math.round(17 * (1 - Math.cos(((x - 88) / 20) * Math.PI)) * 0.5) : x < 130 ? 10 : 12);
  for (let x = 0; x < 134; x++) {
    const r = half(x);
    for (let y = mid - r; y < mid + r; y++) {
      const e = Math.min(y - (mid - r), mid + r - 1 - y, x);
      const c = e < 1 ? R.teal[1] : e < 2 ? R.teal[0] : y > mid + r - 9 - Math.round(Math.sin(x * 0.12)) ? R.sand[1] : mix(0x1d3a48, 0x2c5a62, Math.max(0, 1 - Math.hypot(x - 48, y - 26) / 46));
      b.px(x, y, c);
    }
  }
  // Light along the glass.
  b.hline(12, 6, 60, R.teal[3]);
  b.hline(16, 8, 22, R.teal[2]);
  b.rect(134, 18, 11, 22, wood[3]);
  b.hline(134, 18, 11, wood[4]);
  for (let y = 22; y < 40; y += 5) b.hline(134, y, 11, wood[1]);
  // Three masts, sails furled for good.
  const deck = 38;
  for (let x = 20; x < 86; x++) {
    const low = 48 - Math.round((Math.abs(x - 52) / 34) ** 4 * 8);
    const top = deck - (x > 76 ? (x - 76) >> 1 : 0) - (x < 32 ? 4 : 0);
    for (let y = top; y < low; y++) b.px(x, y, y === top ? wood[4] : y === top + 3 ? C.cream : y > low - 3 ? wood[1] : wood[3]);
  }
  for (const x of [25, 28]) b.rect(x, 36, 2, 2, LAMP, MAT.glow);
  b.line(86, 33, 98, 27, wood[4]);
  for (const [x, h] of [[33, 22], [51, 27], [68, 23]] as const) {
    b.rect(x, deck - h, 2, h, wood[3]);
    for (const k of [0.3, 0.62]) {
      const y = Math.round(deck - h + h * k);
      const w = k < 0.5 ? 6 : 8;
      b.hline(x - w, y, w * 2 + 2, wood[4]);
      b.hline(x - w + 1, y + 1, w * 2, C.cream);
      b.hline(x - w + 2, y + 2, w * 2 - 2, R.lavender[2]);
    }
  }
  b.poly([[53, 11], [60, 13], [53, 15]], C.red);
  crate(b, 90, 48, 10, 8);
  crate(b, 8, 50, 9, 7);
  barrel(b, 102, 39, 8, 8);
  return b;
};

/** Gold in the quartz. The pan and the pick waited for their owner. */
const gold = (): Bitmap => {
  const b = new Bitmap(124, 52);
  const Q = [mix(R.lavender[1], DARK, 0.2), R.lavender[2], R.lavender[3]] as const;
  for (let x = 0; x < 84; x++) {
    const y = 6 + Math.round(x * 0.34 + 4 * Math.sin(x * 0.13) + 2 * Math.sin(x * 0.41));
    const t = 3 + Math.round(5 * Math.sin((x / 84) * Math.PI) + Math.sin(x * 0.9));
    for (let k = 0; k < t; k++) b.px(x, y + k, k === 0 ? Q[2] : k > t - 3 ? Q[0] : (x * 5 + k * 3) % 17 < 2 ? Q[0] : Q[1]);
  }
  for (const [x, k, w] of [[14, 3, 4], [26, 4, 3], [37, 3, 6], [48, 5, 4], [57, 3, 5], [68, 3, 4]] as const) {
    const y = 6 + Math.round(x * 0.34 + 4 * Math.sin(x * 0.13) + 2 * Math.sin(x * 0.41)) + k;
    b.rect(x, y, w, 3, C.taxi);
    b.hline(x + 1, y - 1, w - 2, R.taxi[4]);
    b.hline(x + 1, y + 3, w - 1, R.taxi[1]);
    b.px(x + 1, y, C.paper, MAT.glow);
  }
  // The end of somebody's tunnel.
  for (let x = 60; x < 124; x++) for (let y = 12; y < 52; y++) {
    const e = ((x - 94) / 30) ** 4 + ((y - 52) / 37) ** 4;
    if (e < 1) b.px(x, y, e > 0.8 ? R.brown[0] : y > 46 ? (y === 47 ? R.brown[3] : R.brown[1]) : Math.hypot(x - 107, y - 34) < 15 ? 0x5a4040 : Math.hypot(x - 107, y - 34) < 24 ? 0x3e2e3c : 0x2a2234);
  }
  b.rect(66, 18, 3, 30, wood[3]);
  b.vline(66, 18, 30, wood[4]);
  b.rect(66, 17, 54, 3, wood[3]);
  b.hline(66, 17, 54, wood[4]);
  b.rect(117, 20, 3, 28, wood[2]);
  b.line(76, 45, 87, 26, wood[4]);
  b.line(77, 45, 88, 26, wood[2]);
  for (let i = -8; i <= 8; i++) b.rect(87 + i, 25 + Math.round(i * 0.5 + (i * i) / 14), 1, 3, i < 0 ? R.steel[3] : R.steel[2]);
  b.poly([[89, 42], [105, 42], [102, 47], [92, 47]], R.steel[2]);
  b.hline(88, 41, 18, R.steel[4]);
  for (const x of [92, 96, 100]) b.rect(x, 39 + (x === 96 ? -1 : 0), 4, 3, C.taxi);
  b.px(97, 38, C.paper, MAT.glow);
  b.rect(108, 38, 6, 9, R.iron[2]);
  b.rect(109, 40, 4, 5, LAMP, MAT.glow);
  b.ring(111, 37, 3, 1, R.steel[2]);
  return b;
};

/** It went to sleep when the bay was still a valley. */
const mammoth = (): Bitmap => {
  const b = new Bitmap(140, 66);
  const bone = (x0: number, y0: number, x1: number, y1: number, c: number): void => {
    for (const d of [0, 1, 2]) b.line(x0 + d, y0, x1 + d, y1, d === 2 ? mix(c, DARK, 0.3) : c);
    for (const [x, y] of [[x0, y0], [x1, y1]] as const) b.rect(x - 1, y - 1, 6, 3, c);
  };
  const spine = (x: number): number => 11 + Math.round(((x - 62) / 30) ** 2 * 3.2 - (x > 70 ? (x - 70) * 0.18 : 0));
  for (const [x, c] of [[37, BONE_LOW], [80, BONE_LOW]] as const) {
    bone(x, 30, x + 3, 45, c);
    bone(x + 3, 47, x + 1, 60, c);
  }
  for (let i = 0; i < 9; i++) {
    const x = 42 + i * 5;
    const y = spine(x) + 3;
    const l = 18 + Math.round(7 * Math.sin((i / 8) * Math.PI));
    for (let k = 0; k < l; k++) b.rect(x - Math.round(4 * Math.sin((k / l) * Math.PI)), y + k, 2, 1, k > l - 4 ? BONE_LOW : BONE);
  }
  for (let x = 14; x < 92; x += 4) {
    const y = spine(x) + (x < 30 ? (30 - x) >> 1 : 0);
    b.rect(x, y, 3, x < 26 ? 2 : 4, BONE);
    if (x > 40) b.rect(x + 1, y - 3, 2, 3, BONE);
    b.hline(x, y + (x < 26 ? 2 : 4), 3, BONE_LOW);
  }
  b.oval(33, 25, 6, 7, BONE);
  b.oval(34, 26, 2.4, 2.6, BONE_LOW);
  b.poly([[80, 13], [90, 16], [86, 32], [80, 30]], BONE);
  bone(29, 31, 33, 46, BONE);
  bone(33, 48, 30, 61, BONE);
  bone(84, 31, 87, 46, BONE);
  bone(87, 48, 85, 61, BONE);
  for (const x of [28, 36, 80, 84]) b.rect(x, 62, 10, 3, BONE);
  // A high dome, a long face, and tusks that nearly meet in front.
  b.poly([[89, 14], [92, 5], [99, 0], [107, 1], [112, 7], [115, 18], [117, 28], [110, 30], [104, 24], [96, 24]], BONE);
  b.line(92, 5, 99, 1, C.cream);
  b.poly([[95, 24], [104, 24], [110, 32], [100, 31]], BONE_LOW);
  b.oval(105, 15, 2.6, 3, DARK);
  b.oval(112, 20, 1.6, 3.4, BONE_LOW);
  const path = [[111, 27], [113, 40], [121, 49], [131, 46], [135, 35], [132, 25]] as const;
  for (const [ox, oy, c] of [[4, -3, BONE_LOW], [0, 0, C.cream]] as const) {
    for (let t = 0; t < path.length - 1; t += 0.05) {
      const n = Math.floor(t);
      const at = (k: 0 | 1): number => {
        const [p, q, r, s] = [path[Math.max(0, n - 1)]![k], path[n]![k], path[n + 1]![k], path[Math.min(5, n + 2)]![k]];
        const u = t - n;
        return 0.5 * (2 * q + (r - p) * u + (2 * p - 5 * q + 4 * r - s) * u * u + (3 * q - p - 3 * r + s) * u ** 3);
      };
      const w = Math.max(1, Math.round(4.6 - t * 0.72));
      b.rect(at(0) + ox, at(1) + oy, w, w, c);
    }
  }
  return b;
};

const whale = (): Bitmap => {
  const b = new Bitmap(150, 48);
  const spine = (x: number): number => 14 + Math.round(5 * Math.sin((x - 10) * 0.032) + Math.max(0, 28 - x) * -0.35);
  for (let i = 0; i < 12; i++) {
    const x = 96 - i * 5;
    const l = Math.round(23 * Math.sin(((i + 1.4) / 14) * Math.PI) ** 0.7);
    for (let k = 0; k < l; k++) b.rect(x - Math.round(6 * Math.sin((k / l) * Math.PI * 0.8)), spine(x) + 4 + k, 2, 1, k > l - 5 ? BONE_LOW : BONE);
  }
  for (let x = 12; x < 104; x += 6) {
    const n = x < 34 ? 3 : 5;
    b.rect(x, spine(x), 5, n, BONE);
    b.rect(x + 1, spine(x) - 3, 2, 3, BONE);
    b.hline(x, spine(x) + n, 5, BONE_LOW);
  }
  // Tail, flipper, and a jaw as long as a boat.
  b.poly([[14, 7], [2, 0], [0, 4], [9, 10], [2, 17], [6, 19], [15, 11]], BONE);
  for (const [k, l] of [[0, 14], [3, 16], [6, 13]] as const) b.line(88 + k, 26, 82 + k - 3, 26 + l, k === 6 ? BONE_LOW : BONE);
  b.rect(87, 22, 10, 5, BONE);
  b.poly([[102, 9], [114, 6], [124, 12], [148, 27], [147, 30], [122, 24], [104, 23]], BONE);
  b.line(114, 7, 147, 27, C.cream);
  b.rect(111, 18, 3, 2, DARK);
  for (let t = 0; t <= 1; t += 0.01) b.rect(103 + t * 42, 24 + Math.sin(t * Math.PI) * 13 + t * 7, 2, 3, t > 0.5 ? BONE_LOW : BONE);
  b.rect(101, 21, 5, 6, BONE_LOW);
  return b;
};

/** He has listened at this door since the great fire. */
const safe = (): Bitmap => {
  const b = new Bitmap(54, 34);
  const s = R.steel;
  b.rect(20, 1, 32, 30, s[1]);
  b.rect(20, 1, 32, 2, s[3]);
  b.vline(20, 1, 30, s[3]);
  b.rect(48, 3, 4, 28, s[0]);
  b.rect(24, 6, 22, 21, s[2]);
  b.frame(24, 6, 22, 21, s[0]);
  for (const y of [9, 21]) b.rect(46, y, 3, 4, C.taxi);
  b.oval(33, 16, 5, 5, s[4]);
  b.oval(33, 16, 3.4, 3.4, DARK);
  b.line(33, 16, 35, 13, C.cream);
  b.rect(41, 13, 2, 8, C.taxi);
  b.rect(39, 16, 6, 2, C.taxi);
  b.rect(22, 31, 5, 3, s[0]);
  b.rect(45, 31, 5, 3, s[0]);
  const k = { b: 0x3c3858, B: 0x5c5680, L: 0x7c76a0, p: 0xe39a9a, K: DARK, W: C.paper };
  b.art(3, 16, [
    '...bbbbb......', '..bLLBBBb.....', '.bLBBBBBBb....', '.bLBKKBBBpp...', '.bBBBBBBBpp...', '..bBBWWBb.....', '...bBBBb......', '..bLBBBb......', '.bLBBBBBbbb...',
    '.bLBBBBBBBBpp.', 'bLBBBBBbbbbpp.', 'bLBBBBBBb.....', 'bLBBBBBBb.....', 'bLBBBBBBb.....', 'bBBBBBBBb.....', '.bBBBBBBb.....', '..bBBBBb......', '..ppp.ppp.....',
  ], k);
  // A glass between his ear and the door.
  b.poly([[14, 19], [20, 17], [20, 23], [14, 22]], C.cyan);
  b.vline(19, 17, 6, C.paper);

  return b;
};

const nugget = (): Bitmap => {
  const b = new Bitmap(20, 13);
  b.poly([[2, 11], [0, 6], [4, 2], [9, 0], [15, 2], [19, 7], [17, 12], [8, 13]], C.taxi);
  b.poly([[4, 3], [9, 1], [13, 3], [7, 6], [2, 7]], R.taxi[4]);
  b.poly([[10, 12], [13, 8], [18, 7], [17, 12]], R.taxi[1]);
  b.px(6, 4, C.paper, MAT.glow);
  return b;
};

const shells = (): Bitmap => {
  const b = new Bitmap(38, 15);
  b.poly([[2, 14], [0, 8], [4, 3], [9, 1], [14, 3], [18, 8], [16, 14]], R.peach[2]);
  for (const x of [1, 5, 9, 13, 17]) b.line(9, 14, x, x === 9 ? 1 : x === 1 || x === 17 ? 8 : 3, R.peach[1]);
  b.line(1, 7, 8, 1, R.peach[4]);
  b.poly([[22, 14], [24, 8], [29, 5], [34, 7], [37, 11], [36, 14]], R.lavender[3]);
  b.oval(30, 10, 3.4, 3, R.lavender[1]);
  b.oval(30, 10, 1.6, 1.4, C.cream);
  return b;
};

const starfish = (): Bitmap => {
  const b = new Bitmap(19, 18);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    b.poly([[9.5 + Math.cos(a) * 10, 9.5 + Math.sin(a) * 10], [9.5 + Math.cos(a + 0.63) * 4, 9.5 + Math.sin(a + 0.63) * 4], [9.5, 9.5], [9.5 + Math.cos(a - 0.63) * 4, 9.5 + Math.sin(a - 0.63) * 4]], i < 3 ? C.terracotta : R.terracotta[1]);
  }
  for (const [x, y] of [[9, 4], [9, 9], [13, 8], [5, 8], [7, 13], [12, 13]] as const) b.px(x, y, R.terracotta[4]);
  return b;
};

const loneAnchor = (): Bitmap => {
  const b = new Bitmap(30, 32);
  anchor(b, 14, 3);
  return b;
};

/** By name, for `Underground.ts`: wide things under the cellars ... */
export const BURIED: Readonly<Record<string, () => Bitmap>> = { hull, bottle, gold, mammoth, whale };
/** ... and small ones where a cellar was never dug. */
const SMALL: Readonly<Record<string, () => Bitmap>> = { safe, nugget, shells, starfish, anchor: loneAnchor };

export const drawFinds = (atlas: Atlas): void => {
  for (const [name, draw] of Object.entries(BURIED)) atlas.add(`deep-${name}`, draw(), undefined, 0);
  for (const [name, draw] of Object.entries(SMALL)) atlas.add(`find-${name}`, draw(), undefined, 0);
};

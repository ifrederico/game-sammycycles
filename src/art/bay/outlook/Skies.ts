import { MAT, mix } from '../../Bitmap.ts';
import { C } from '../../Palette.ts';
import { type Bump, type Greens, Loop, crown, dim, heightAt, lit, luck, mast, melt, pane, pick, ridge, wood } from './tools.ts';

/** What stands on the horizon. Haze takes about half of it, so shapes are big and colours full. */
const W = 640;
/** Waves counted in whole turns meet themselves at the seam. */
const TURN = (Math.PI * 2) / W;

type Tone = readonly [light: number, shade: number, glass: number];
const REAR: Tone = [0xcfc8d2, 0xa3abca, 0x8f9abf];
const STONE: Tone = [0xc9bcc4, 0x8c93b6, 0x7480a8];
const WHITE: Tone = [0xf0e8e0, 0xa9b0cc, 0x8f9abf];
const DARK: Tone = [0x8f86a4, 0x5f6893, 0x535d88];
const BLUE: Tone = [0xa3bdd2, 0x7088b2, 0x5f78a6];
const SAND: Tone = [0xdcc3b0, 0xa396ae, 0x8a86a8];

const ORANGE = 0xd9603c;
const ISLE: Greens = [0x9cac84, 0x7a9486, 0x5f7c86];

// ------------------------------------------------------------------------------------------------ the sea

/** Water from the horizon down to the haze: calm bands, a few glints. */
const sea = (b: Loop, y: number, seed: number): void => {
  const h = b.h - y;
  for (let j = 0; j < h; j++) b.hline(0, y + j, b.w, mix(0x5b8db8, 0x8bb2c6, j / h));
  b.hline(0, y, b.w, 0xa9c8d2);
  for (let i = 0; i < h * 4; i++) {
    const j = 2 + Math.floor(luck(i, seed) ** 1.4 * (h - 4));
    const n = 4 + Math.floor(luck(i, seed + 1) * (6 + j));
    b.hline(Math.floor(luck(i, seed + 2) * b.w), y + j, n, mix(0x5b8db8, 0x8bb2c6, j / h + (i % 3 === 0 ? -0.35 : 0.4)));
  }
};

const sail = (b: Loop, x: number, y: number, h: number): void => {
  for (let k = 0; k < h; k++) {
    b.hline(x - Math.floor((k * 0.55)), y - h + k, Math.floor(k * 0.55) + 1, 0xfff6e4);
    if (k > 1) b.hline(x + 2, y - h + k, Math.floor(k * 0.35), 0xd9d6dc);
  }
  b.hline(x - Math.floor(h * 0.5), y, h, 0x5a678e);
};

/** Bare, folded headland: light on the left of every shoulder. */
const headland = (b: Loop, bumps: readonly Bump[], y: number, c: Greens): number[] => {
  const r = ridge(b.w, bumps);
  for (let x = 0; x < b.w; x++) {
    const up = Math.round(r[x]!);
    if (up < 1) continue;
    const slope = heightAt(r, x + 4) - heightAt(r, x - 4);
    for (let d = 0; d < up; d++) {
      const fold = Math.sin((x + d * 1.4) * TURN * 21) + Math.sin((x - d * 0.8) * TURN * 9 + 2);
      const v = slope * 0.55 + fold * 0.8;
      b.px(x, y - up + d, v > 0.9 ? c[0] : v > -0.9 ? c[1] : c[2]);
    }
  }
  return r;
};

/** The bridge, seen from far away: two towers with their portals, the sagging cable, a thin deck. */
const bridge = (b: Loop, x0: number, water: number): void => {
  const red = ORANGE;
  const low = dim(red, 0.35);
  const deck = water - 12;
  const top = water - 46;
  const A = x0 + 42;
  const B = x0 + 158;
  const cable = (x: number): number => {
    if (x < A) return deck - 2 - (deck - top - 4) * ((x - x0) / (A - x0)) ** 1.6;
    if (x > B) return deck - 2 - (deck - top - 4) * ((x0 + 200 - x) / (A - x0)) ** 1.6;
    const u = (x - (A + B) / 2) / ((B - A) / 2);
    return deck - 4 - (deck - top - 6) * u * u;
  };
  for (let x = x0; x <= x0 + 200; x++) {
    const y = Math.round(cable(x));
    if ((x - A) % 6 === 0) b.vline(x, y, deck - y, mix(red, 0xd8c0c0, 0.55));
    const next = Math.round(cable(Math.min(x0 + 200, x + 1)));
    b.vline(x, Math.min(y, next), Math.max(1, Math.abs(next - y)), red);
  }
  b.hline(x0 - 12, deck, 226, lit(red, 0.25)).hline(x0 - 12, deck + 1, 226, low);
  for (const t of [A, B]) {
    b.rect(t - 3, top, 2, water - top, red).rect(t + 2, top, 2, water - top, low).px(t - 3, top, lit(red)).px(t - 2, top - 1, red);
    for (const [u, h] of [[0, 3], [10, 2], [20, 2], [36, 2]] as const) b.rect(t - 1, top + u, 3, h, red).hline(t - 1, top + u + h - 1, 3, low);
    b.rect(t - 5, water - 3, 11, 3, 0xb9aeb4).rect(t + 2, water - 3, 4, 3, 0x8c90ac);
  }
};

/** A rock with a long cell house, a lighthouse and a water tower on it. */
const prison = (b: Loop, x: number, water: number): void => {
  const rock = ridge(b.w, [[x + 22, 10, 34], [x + 56, 12, 46], [x + 90, 9, 32]]);
  for (let i = 0; i < b.w; i++) {
    const up = Math.round(rock[i]!);
    for (let d = 0; d < up; d++) {
      const v = (hashy(i, d) + d * 0.35) % 3;
      b.px(i, water - up + d, d < 2 ? ISLE[1] : v < 1.2 ? 0xb8a99c : v < 2.2 ? 0x958f9c : 0x7a7d98);
    }
  }
  const wall = 0xf0e2cc;
  const shade = 0xb0a6b4;
  // The long house with its two rows of barred windows.
  b.rect(x + 34, water - 21, 46, 12, wall).rect(x + 80, water - 21, 5, 12, shade).hline(x + 33, water - 22, 52, lit(wall, 0.6));
  b.rect(x + 50, water - 25, 14, 4, wall).rect(x + 61, water - 25, 3, 4, shade).hline(x + 50, water - 25, 11, lit(wall, 0.6));
  for (let i = 0; i < 14; i++) for (const y of [water - 18, water - 14]) b.vline(x + 36 + i * 3, y, 2, 0x7d86a8, pane(i >> 1, y));
  // Lighthouse.
  b.rect(x + 26, water - 34, 2, 26, wall).vline(x + 28, water - 34, 26, shade).rect(x + 25, water - 36, 5, 2, 0x6e7699).px(x + 27, water - 38, 0x6e7699);
  b.rect(x + 26, water - 38, 2, 2, 0xffe9a8, MAT.glow);
  // Water tower on its thin legs, barracks by the landing.
  b.rect(x + 90, water - 25, 7, 5, 0xd6c8c0).rect(x + 95, water - 25, 2, 5, 0x9c98b0).hline(x + 91, water - 26, 5, 0x9c98b0);
  b.vline(x + 91, water - 20, 13, 0x8088aa).vline(x + 95, water - 20, 13, 0x8088aa).line(x + 91, water - 18, x + 95, water - 12, 0x8088aa);
  b.rect(x + 8, water - 9, 15, 7, 0xe2cdb2).rect(x + 20, water - 9, 3, 7, shade).hline(x + 8, water - 9, 12, lit(wall, 0.5));
  for (let i = 0; i < 4; i++) b.rect(x + 10 + i * 3, water - 6, 1, 2, 0x7d86a8, pane(i, 77));
  b.hline(x - 2, water, 122, 0xcfdcdc);
};
const hashy = (x: number, y: number): number => luck(x >> 1, y >> 1) * 3;

export const skyBay = (): Loop => {
  const b = new Loop(W, 78);
  const water = 60;
  // The hills across the bay, two rows of them.
  headland(b, [[20, 26, 110], [150, 34, 120], [470, 14, 150], [590, 20, 120], [330, 9, 130]], water, [0xb9bfcc, 0xa7b0c8, 0x98a3c2]);
  headland(b, [[2, 40, 74], [56, 30, 60], [606, 22, 60]], water, [0xc2b494, 0x9da394, 0x7a8b98]);
  sea(b, water, 5);
  headland(b, [[250, 15, 34]], water, [0xa9ad90, 0x8a9a8c, 0x6e8390]);
  bridge(b, 44, water);
  // The green island, a white landing at its foot.
  const isle = headland(b, [[478, 27, 62], [516, 21, 48], [440, 10, 40]], water + 1, ISLE);
  for (let i = 0; i < 26; i++) {
    const x = 428 + i * 4.6;
    crown(b, x, water - heightAt(isle, x) * (0.25 + luck(i, 4) * 0.6), 4, 2.6, ISLE);
  }
  for (const x of [452, 459, 498]) b.rect(x, water - 3, 5, 3, 0xf0e2cc).hline(x, water - 4, 5, 0xb87c6c);
  prison(b, 304, water + 3);
  for (const [x, y, h] of [[262, 72, 9], [286, 68, 6], [430, 73, 10], [560, 69, 7], [584, 74, 11], [30, 74, 9]] as const) sail(b, x, y, h);
  return b;
};

export const skyOcean = (): Loop => {
  // Little water of its own: the sea itself begins at the foot of this strip.
  const b = new Loop(W, 51);
  const water = 42;
  headland(b, [[330, 7, 120], [420, 10, 90]], water, [0xb9c3cc, 0xacb9c8, 0x9fafc3]);
  sea(b, water, 9);
  // Dark cypress-topped headland, the white house on its rocks at the seaward end.
  const r = ridge(W, [[40, 30, 90], [612, 26, 80], [104, 14, 46]]);
  const ROCK = [0xa59a94, 0x7f7d90, 0x626885] as const;
  headland(b, [[40, 30, 90], [612, 26, 80], [104, 14, 46]], water, [0xb0a398, 0x8a8594, 0x696e8a]);
  // Ledges in the cliff, and a green blanket on top of it.
  for (let i = 0; i < 26; i++) {
    const x = 560 + i * 6.8;
    const d = 0.25 + luck(i, 11) * 0.5;
    if (heightAt(r, x) > 10) b.hline(x, water - heightAt(r, x) * d, 5 + luck(i, 12) * 9, ROCK[2]);
  }
  for (let x = 0; x < W; x++) {
    const up = Math.round(r[x]!);
    if (up > 3) b.vline(x, water - up - 1, 3 + Math.floor(luck(x >> 2, 9) * 4), ISLE[1]).px(x, water - up - 1, ISLE[0]);
  }
  for (let i = 0; i < 24; i++) {
    const x = 566 + i * 5.3;
    crown(b, x, water - heightAt(r, x) - luck(i, 2) * 2, 5 + luck(i, 3) * 2.4, 2.6 + luck(i, 2) * 2.4, [0x6f8a7e, 0x587576, 0x4a6374]);
  }
  const y = water - 24;
  b.rect(96, y + 3, 44, 14, 0xf4ebdc).rect(133, y + 3, 7, 14, 0xb4b2c4).hline(95, y + 2, 46, 0xfffaec).hline(96, y + 10, 37, 0xcfc8cc);
  b.rect(104, y - 2, 18, 5, 0xf4ebdc).rect(118, y - 2, 4, 5, 0xb4b2c4).hline(103, y - 3, 20, 0xfffaec);
  for (let i = 0; i < 9; i++) b.rect(98 + i * 4, y + 5, 3, 3, 0x7f9ab8, pane(i, 5)).rect(98 + i * 4, y + 12, 3, 3, 0x7f9ab8, pane(i, 6));
  for (const [x, w, h] of [[92, 56, 8], [100, 44, 11], [146, 12, 5]] as const) b.oval(x + w / 2, water + 2, w / 2, h, ROCK[1]).oval(x + w * 0.4, water, w * 0.38, h * 0.7, ROCK[0]);
  for (let j = 4; j < 16; j++) b.hline(86, water + j, 80, mix(0x5b8db8, 0x8bb2c6, j / (b.h - water)));
  b.hline(88, water + 4, 72, 0xe2ebe6);
  // Three sharp rocks and their surf.
  for (const [x, h] of [[176, 9], [188, 13], [203, 6]] as const) {
    b.poly([[x - h * 0.6, water + 6], [x - 1, water + 6 - h], [x + 1, water + 6 - h], [x + h * 0.7, water + 6]], ROCK[2]).poly([[x - h * 0.6, water + 6], [x - 1, water + 6 - h], [x, water + 6]], ROCK[1]);
    b.hline(x - h * 0.8, water + 6, h * 1.7, 0xe2ebe6);
  }
  // The freighter: containers in five faded colours.
  const s = 470;
  b.poly([[s, water - 5], [s + 72, water - 5], [s + 68, water + 2], [s + 4, water + 2]], 0x6a5f7c).hline(s, water - 5, 72, 0x9a8a98).hline(s + 4, water + 1, 64, 0xb0665c);
  for (let i = 0; i < 12; i++) for (let k = 0; k < 1 + Math.floor(luck(i, 8) * 3); k++) b.rect(s + 16 + i * 4, water - 8 - k * 3, 4, 3, pick([0xc98468, 0x8aa6b8, 0xd8b884, 0x94a894, 0xb08aa0], i, k)).vline(s + 19 + i * 4, water - 8 - k * 3, 3, 0x7c7c9c);
  b.rect(s + 5, water - 15, 8, 10, 0xf0e8de).rect(s + 11, water - 15, 2, 10, 0xb0b2c8).hline(s + 4, water - 15, 10, 0xfffaec).hline(s + 6, water - 13, 5, 0x6e80a4).rect(s + 7, water - 19, 3, 4, 0xc07a64);
  // Low fog lies on the water.
  for (const [x, yy, w] of [[250, water - 2, 120], [300, water + 1, 150], [390, water - 4, 60]] as const) b.oval(x + w / 2, yy, w / 2, 2.2, 0xdfe4e2);
  sail(b, 262, water + 5, 9);
  return b;
};

// ------------------------------------------------------------------------------------------------ the town

/** Windows, one pixel each, on the plane that is already there. */
const windows = (b: Loop, x: number, y: number, w: number, h: number, t: Tone, seed: number, kind: 'grid' | 'slot' | 'band', bright: number): void => {
  const [dx, dy, pw, ph] = kind === 'grid' ? [3, 4, 2, 2] : kind === 'slot' ? [2, 5, 1, 4] : [6, 4, 5, 2];
  for (let j = 0; j * dy + ph <= h; j++) {
    for (let i = 0; i * dx + pw <= w; i++) {
      if (luck(i * 31 + seed, j) > 0.88) continue;
      const id = pane((kind === 'band' ? i : i >> 1) + seed * 3, j >> 1);
      for (let v = 0; v < ph; v++) {
        for (let u = 0; u < pw; u++) {
          const X = x + i * dx + u;
          const Y = y + j * dy + v;
          const under = b.get(X, Y);
          if (under < 0) continue;
          b.px(X, Y, bright > 0 ? mix(under, 0xe8e2ec, bright) : mix(under, t[2], under === t[1] ? 0.7 : 0.5), id);
        }
      }
    }
  }
};

const block = (b: Loop, x: number, top: number, w: number, t: Tone, seed: number, kind: 'grid' | 'slot' | 'band', bright = 0): void => {
  const side = Math.max(1, Math.round(w * 0.34));
  b.rect(x, top, w - side, b.h - top, t[0]).rect(x + w - side, top, side, b.h - top, t[1]).hline(x, top, w - side, lit(t[0], 0.5));
  windows(b, x + 2, top + 3, w - side - 3, b.h - top - 12, t, seed, kind, bright);
  windows(b, x + w - side + 1, top + 3, side - 2, b.h - top - 12, t, seed + 7, kind, bright);
};

/** The slim white pyramid: two wings on its shoulders, a bright tip. */
const pyramid = (b: Loop, cx: number, top: number, t: Tone, bright: number): void => {
  const h = b.h - top;
  for (let k = 0; k < h; k++) {
    const half = (k / h) * 15;
    const l = Math.round(cx - half);
    const r = Math.round(cx + half);
    const m = Math.round(cx + half * 0.3);
    b.hline(l, top + k, Math.max(1, m - l), t[0]);
    if (r > m) b.hline(m, top + k, r - m, t[1]);
    b.px(l, top + k, lit(t[0], 0.6));
    if (k > 26 && k % 4 < 2 && k < h - 10) {
      for (let x = l + 2; x < r - 1; x++) if (x !== m && (x - cx + 60) % 3 !== 0) b.px(x, top + k, bright > 0 ? mix(t[0], t[1], 0.2) : mix(x < m ? t[0] : t[1], t[2], x < m ? 0.55 : 0.8), pane((x >> 2) + 9, k >> 3));
    }
  }
  // The wings stand upright, so they part from the slanting walls the higher they climb.
  const from = Math.round(h * 0.42);
  const to = Math.round(h * 0.74);
  const out = Math.round((to / h) * 15);
  for (let k = from; k < to; k++) {
    const half = Math.round((k / h) * 15);
    const n = Math.min(out - half, 1 + ((k - from) >> 1));
    if (n > 0) b.hline(cx - half - n, top + k, n + 1, t[0]).hline(cx + half, top + k, n, dim(t[1], 0.14));
  }
  b.vline(cx, top - 5, 6, t[0]);
};

/** The tallest of all: glass, a little narrower with every storey, round at the top. */
const glassTower = (b: Loop, cx: number, top: number, t: Tone, bright: number): void => {
  const h = b.h - top;
  for (let k = 0; k < h; k++) {
    const u = k / h;
    const half = Math.round(k < 14 ? 11 * Math.sqrt(1 - ((14 - k) / 14.5) ** 2) : 11 + 3 * u);
    const m = Math.round(half * 0.35);
    b.hline(cx - half, top + k, half + m, t[0]).hline(cx + m, top + k, half - m, t[1]);
    b.hline(cx - half, top + k, Math.min(half, 3), lit(t[0], 0.42));
    if (k > 3 && k < h - 10 && k % 3 !== 0) {
      for (let i = -half + 3; i < half - 1; i++) {
        if ((i + 60) % 5 === 0) continue;
        const under = i < m ? t[0] : t[1];
        // The crown is an open lantern of fins.
        if (k < 18) b.px(cx + i, top + k, bright > 0 ? 0xf2d8c8 : mix(under, C.paper, 0.22), bright > 0 ? MAT.glow : MAT.solid);
        else b.px(cx + i, top + k, bright > 0 ? mix(under, 0xe8e2ec, bright) : mix(under, t[2], 0.45), pane(((i + 60) / 5) | 0, (k / 6) | 0));
      }
    }
  }
};

const stepped = (b: Loop, cx: number, top: number, w: number, t: Tone, seed: number, bright: number): void => {
  let y = top;
  for (const [k, h] of [[0.4, 5], [0.62, 9], [0.82, 16], [1, 0]] as const) {
    const ww = Math.round(w * k);
    const x = cx - (ww >> 1);
    block(b, x, y, ww, t, seed + y, 'slot', bright);
    y += h;
  }
};

/** A fluted white column with an arcade at the top, on a hill full of trees. */
const fluted = (b: Loop, cx: number, top: number, foot: number, bright: number): void => {
  const w = 0xfaf1e2;
  const s = 0xa7a9c6;
  b.rect(cx - 4, top + 3, 9, foot - top, w).rect(cx + 2, top + 3, 3, foot - top, s);
  b.vline(cx - 2, top + 11, foot - top - 11, 0xd9d0d4).vline(cx, top + 11, foot - top - 11, 0xd0cad4);
  b.rect(cx - 5, top + 1, 11, 9, w).rect(cx + 2, top + 1, 4, 9, s).hline(cx - 5, top + 1, 7, C.paper);
  b.rect(cx - 3, top - 2, 7, 3, w).rect(cx + 1, top - 2, 3, 3, s);
  for (const x of [-4, -2, 0, 3]) b.vline(cx + x, top + 4, 4, bright > 0 ? 0xffdf9c : 0x8089ae, bright > 0 ? MAT.glow : MAT.solid);
};

const TINTS = [0xf2e2c4, 0xe9c4a4, 0xe0aea6, 0xbcd2bc, 0xb2c8d8, 0xc6bad4, 0xf0dca8] as const;

/** Rows of tiny houses that follow the outline of a hill. */
const terraces = (b: Loop, r: readonly number[], rows: number, top: number, low: number, size: number, seed: number, green: number, pale = 0.22): void => {
  for (let row = 0; row < rows; row++) {
    const k = top + ((low - top) * row) / Math.max(1, rows - 1);
    for (let x = 0; x < W; x++) {
      const h = Math.round(heightAt(r, x) * k);
      b.vline(x, b.h - h, h, mix(row % 2 ? 0x8fa392 : 0x9aa898, 0xb4bacb, pale));
    }
    for (let x = (row % 2) * 3; x < W; ) {
      const s = seed + row * 613 + x;
      const w = size + Math.floor(luck(s, 1) * 4);
      const up = heightAt(r, x + w / 2) * k;
      const y = Math.round(b.h - up);
      if (up > 3) {
        if (luck(s, 2) < green) {
          crown(b, x + w / 2, y - 2, w * 0.62, 3 + luck(s, 3) * 2, pale > 0.4 ? [0xa9b8b0, 0x93a8a8, 0x839aa6] : ISLE);
        } else {
          const c = mix(pick(TINTS, s, 4), 0xb4bacb, pale * (1 - (row / rows) * 0.6));
          const h = size + Math.floor(luck(s, 5) * 3);
          b.rect(x, y - h, w, h + 2, c).rect(x + w - 2, y - h, 2, h + 2, dim(c, 0.34)).hline(x, y - h, w - 2, lit(c, 0.6));
          for (let i = 0; i < 2; i++) b.rect(x + 1 + i * 2, y - h + 2, 1, 2, dim(c, 0.5), pane(s + i, 6));
        }
      }
      x += w;
    }
  }
};

const WOOD: readonly Greens[] = [[0x86a084, 0x67877e, 0x52707a], [0x7b987e, 0x5d7d78, 0x4b6975], [0x95aa86, 0x738f80, 0x5a767c]];

export const skyTowers = (): Loop => downtown(0);
export const skyNight = (): Loop => downtown(0.55);

const downtown = (bright: number): Loop => {
  const b = new Loop(W, 118);
  // The back row, pale and simple.
  for (const [x, top, w, kind] of [[196, 72, 20, 'grid'], [222, 58, 18, 'band'], [250, 66, 22, 'grid'], [286, 50, 18, 'slot'], [326, 60, 24, 'grid'], [372, 46, 20, 'band'], [432, 54, 22, 'grid'], [470, 64, 20, 'slot'], [502, 58, 18, 'grid'], [536, 74, 22, 'band']] as const) block(b, x, top, w, REAR, x, kind, bright);
  stepped(b, 246, 44, 34, STONE, 3, bright);
  block(b, 276, 40, 27, DARK, 21, 'slot', bright);
  block(b, 348, 52, 20, SAND, 22, 'grid', bright);
  glassTower(b, 404, 6, BLUE, bright);
  stepped(b, 446, 34, 30, DARK, 5, bright);
  block(b, 466, 60, 24, WHITE, 23, 'band', bright);
  block(b, 494, 44, 20, BLUE, 24, 'band', bright);
  stepped(b, 530, 62, 30, STONE, 6, bright);
  pyramid(b, 326, 14, WHITE, bright);
  block(b, 206, 78, 24, SAND, 25, 'grid', bright);
  block(b, 364, 76, 24, STONE, 26, 'band', bright);
  block(b, 418, 80, 26, SAND, 27, 'grid', bright);
  // Two hills with small houses; the left one belongs to the white tower and its trees.
  const r = ridge(W, [[104, 50, 100], [608, 40, 84]], 17);
  terraces(b, r, 6, 0.94, 0.08, 6, 7, 0.16);
  wood(b, r, 104, 38, 0.62, WOOD);
  fluted(b, 104, 28, b.h - 48, bright);
  for (let i = 0; i < 6; i++) crown(b, 92 + i * 4.8, b.h - 46 + (i % 2) * 2, 4.5, 3.6, WOOD[i % 3]!);
  wood(b, r, 608, 14, 0.86, WOOD);
  // By night the haze shines brighter than the town: there the last roofs end where they end.
  if (bright === 0) melt(b, 9);
  else {
    b.rect(326, 9, 1, 5, 0xfff2c8, MAT.glow).rect(325, 14, 3, 4, 0xffe7a6, MAT.glow);
    for (const [x, y] of [[276, 38], [502, 42], [446, 32]] as const) b.px(x, y, 0xff6a5a, MAT.glow).px(x + 1, y, 0xff6a5a, MAT.glow);
  }
  return b;
};

export const skyHills = (): Loop => {
  const b = new Loop(W, 112);
  const back = ridge(W, [[268, 66, 140], [20, 42, 120], [560, 48, 130]], 24);
  terraces(b, back, 8, 0.97, 0.2, 5, 57, 0.4, 0.5);
  wood(b, back, 268, 34, 0.76, [[0x9cb09c, 0x809c94, 0x6d8894], [0x92a898, 0x769490, 0x648090]]);
  mast(b, 268, 1, 50, 16, 0xcf604a, 0xf0e2d6, 1);
  const r = ridge(W, [[120, 56, 124], [420, 54, 120], [590, 34, 90], [270, 26, 80]], 16);
  terraces(b, r, 8, 0.96, 0.08, 6, 31, 0.24);
  // A road winds up each of the two hills.
  for (const [cx, reach] of [[120, 26], [420, 22]] as const) {
    let x = cx - 8;
    let y = b.h - heightAt(r, cx) * 0.9;
    for (let k = 0; k < 5; k++) {
      const X = cx + (k % 2 ? -1 : 1) * reach * (0.35 + k * 0.17);
      const Y = y + 8;
      for (const d of [-1, 2]) b.line(x, y + d, X, Y + d, 0x7f9690);
      for (const d of [0, 1]) b.line(x, y + d, X, Y + d, 0xe4dccf);
      x = X;
      y = Y;
    }
  }
  melt(b, 9);
  return b;
};

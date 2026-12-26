import { BAYER4, Bitmap, mix } from '../../Bitmap.ts';
import { ramp, type Ramp } from '../../Palette.ts';
import { smoothstep } from '../../../utils/Math.ts';
import { noise01 } from '../../../utils/Random.ts';
import { INTL } from './tower.ts';

/** A smooth random line between 0 and 1. */
const wave = (x: number, seed: number): number => {
  const i = Math.floor(x);
  return noise01(i + seed * 977) + (noise01(i + 1 + seed * 977) - noise01(i + seed * 977)) * smoothstep(0, 1, x - i);
};

/** Height of a hill at a column, put together from peaks: middle, height, reach. */
const ridge = (x: number, peaks: readonly (readonly [number, number, number])[]): number => {
  let up = 0;
  for (const [at, h, reach] of peaks) up = Math.max(up, h * (1 - smoothstep(0, 1, Math.abs(x - at) / reach)));
  return up;
};

/**
 * A bare coastal hill. Spurs run down from the crest: their left sides lie in the sun, their right sides in the shade, and green
 * grows in the folds between them. Towards the water it breaks off in a cliff.
 */
const hill = (b: Bitmap, peaks: readonly (readonly [number, number, number])[], tones: readonly number[], rock: Ramp, spur: number, cliff: number): void => {
  const { w, h } = b;
  for (let x = 0; x < w; x++) {
    const up = ridge(x, peaks) + wave(x / 9, 3) * 4 - 2;
    if (up < 1) continue;
    const top = Math.round(h - up);
    for (let y = Math.max(0, top); y < h; y++) {
      const down = y - top;
      const lean = x + down * 0.55 + wave(y / 13, 5) * 11 + wave(x / 23, 8) * 14;
      const u = (((lean / spur) % 1) + 1) % 1;
      const wide = 0.52 + 0.14 * wave(y / 17 + x / 40, 11);
      const weave = BAYER4[((y & 3) << 2) | (x & 3)]! / 16;
      let c = u < wide ? (u < 0.12 + 0.1 * weave ? tones[1]! : u > wide - 0.16 ? tones[3]! : tones[2]!) : u < wide + 0.2 + 0.08 * weave ? tones[0]! : tones[1]!;
      if (down < 2) c = tones[u < wide ? 4 : 2]!;
      const edge = h - Math.min(up * 0.62, cliff * (0.6 + 0.7 * wave(x / 15, 21)));
      if (y > edge) {
        const v = (((x + (y - edge) * 0.5 + wave(x / 9, 2) * 9) / 15) % 1 + 1) % 1;
        c = y < edge + 1.5 ? rock[4] : v < 0.4 ? rock[3] : v < 0.72 ? rock[2] : rock[1];
        // Surf at the foot of it, in broken lines.
        if (y > h - 4) c = y === h - 2 && wave(x / 6, 41) > 0.35 ? 0xf6ecdc : rock[0];
      }
      b.px(x, y, c);
    }
  }
};

const GOLD = [0x6f7a4c, 0x94904f, 0xbfa75a, 0xd8bf72, 0xf0dc97] as const;
const CLIFF = ramp(0xa67a60);
const FOREST: Ramp = [0x2c4a44, 0x3c6350, 0x55805a, 0x7a9f66, 0xa9c07c];

/** Six stripes round a black mouth. */
const RAINBOW = [0xd9483e, 0xf08a3c, 0xf6cf52, 0x6fae62, 0x4a86bd, 0x7c5fa6] as const;

const portal = (b: Bitmap, cx: number, foot: number, r: number): void => {
  const n = RAINBOW.length;
  const band = 2.5;
  const outer = r + n * band;
  for (let y = Math.floor(foot - outer - 14); y < foot; y++) {
    for (let x = Math.floor(cx - outer - 1); x <= cx + outer + 1; x++) {
      const dy = Math.min(0, y + 0.5 - (foot - 12));
      const d = Math.hypot(x + 0.5 - cx, dy);
      if (d < r) {
        // It gets dark inside, and a little light comes through from the other end.
        const far = Math.hypot(x + 0.5 - cx + 3, Math.min(0, y - foot + 7)) < 4.5;
        b.px(x, y, far ? 0xf3cf9a : d > r - 2 && x > cx ? 0x55465a : 0x2c2a44);
      } else if (d < outer) {
        const c = RAINBOW[n - 1 - Math.floor((d - r) / band)]!;
        b.px(x, y, x > cx + outer * 0.55 ? mix(c, 0x2c2a55, 0.24) : x < cx - outer * 0.6 ? mix(c, 0xfff3d9, 0.22) : c);
      } else if (d < outer + 1.2) b.px(x, y, 0xf4e5c3);
    }
  }
};

/** The north shore: bare hills, and in them the two mouths of the tunnel with their painted rainbows. */
export const headland = (): Bitmap => {
  const b = new Bitmap(512, 176);
  hill(b, [[70, 96, 110], [172, 140, 150], [326, 174, 170], [420, 126, 94]], GOLD, CLIFF, 46, 24);
  // A shelf cut into the slope carries the road to the tunnel.
  const row = 100;
  const [a, z] = [96, 238];
  for (let x = a; x < z; x++) {
    const face = Math.min(46, (x - a) * 0.7 + 4) + wave(x / 8, 31) * 4;
    for (let y = Math.round(row - face); y < row; y++) {
      if (!b.mat(x, y)) continue;
      const v = ((x + (row - y) * 0.4 + wave(x / 8, 6) * 8) / 15) % 1;
      b.px(x, y, y < row - face + 1.5 ? CLIFF[4] : v < 0.4 ? CLIFF[3] : v < 0.75 ? CLIFF[2] : CLIFF[1]);
    }
  }
  portal(b, 146, row, 9);
  portal(b, 196, row, 9);
  b.rect(a - 40, row, z - a + 48, 4, 0x6d6a80).hline(a - 40, row, z - a + 48, 0xb9b0b4).hline(a - 40, row + 4, z - a + 48, 0x8d5f52).hline(a - 40, row + 5, z - a + 48, 0x74504c);
  // Bushes along the edge of it.
  for (let i = 0; i < 26; i++) {
    const x = a - 34 + i * 7 + (noise01(i) * 5);
    const r = 2 + noise01(i + 40) * 3;
    b.oval(x, row + 8, r * 1.4, r, FOREST[1]).oval(x - 0.6, row + 7, r, r * 0.6, FOREST[3]);
  }
  return b;
};

/** The same coast further out, a cape with a lighthouse, standing in the fog. */
export const cape = (): Bitmap => {
  const b = new Bitmap(300, 78);
  hill(b, [[210, 74, 130], [96, 40, 80], [30, 18, 40]], GOLD, CLIFF, 34, 12);
  b.rect(20, 48, 6, 14, 0xf4e5c3).rect(24, 48, 2, 14, 0xc3b0ae).rect(19, 46, 8, 2, 0x8f4a44).rect(21, 42, 4, 4, 0xffe6a0).rect(20, 40, 6, 2, 0x8f4a44).px(22, 39, 0x8f4a44);
  return b;
};

/** A cypress the wind has combed all its life: the trunk leans, the crown lies in flat shelves to the right. */
const cypress = (b: Bitmap, x: number, foot: number, h: number): void => {
  const lean = h * 0.34;
  for (let i = 0; i < h * 0.72; i++) {
    const u = i / (h * 0.72);
    const w = Math.max(2, Math.round(4 - u * 2));
    b.rect(x + Math.round(lean * u * u), foot - i, w, 1, 0x6a5048).px(x + Math.round(lean * u * u), foot - i, 0x9a7a66);
  }
  for (const [dx, up, rx, ry] of [[0.62, 0.62, 0.4, 0.08], [0.1, 0.7, 0.3, 0.08], [0.5, 0.8, 0.52, 0.11], [0.34, 0.92, 0.36, 0.09]] as const) {
    const cx = x + dx * h;
    const cy = foot - up * h;
    b.oval(cx + 1, cy + 2, rx * h, ry * h + 1, FOREST[0]).oval(cx, cy, rx * h, ry * h, FOREST[1]);
    b.oval(cx - rx * h * 0.18, cy - ry * h * 0.35, rx * h * 0.76, ry * h * 0.62, FOREST[2]);
    b.oval(cx - rx * h * 0.32, cy - ry * h * 0.6, rx * h * 0.46, ry * h * 0.32, FOREST[3]);
  }
};

const BRICK: Ramp = [0x5d3440, 0x884a48, 0xb3664f, 0xcf8662, 0xeeb48a];

/** The city side: a wooded bluff, and at its foot the old brick fort with the steel arch that was built over it to spare it. */
export const fort = (): Bitmap => {
  const w = 330;
  const h = 150;
  const b = new Bitmap(w, h);
  const r = BRICK;
  const s = INTL;
  // The arch: two ribs with a lattice between them, uprights, and a deck on top.
  const deck = 30;
  const [x0, x1] = [118, 306];
  const mid = (x0 + x1) / 2;
  const half = (x1 - x0) / 2;
  const rib = (x: number, crown: number, rise: number): number => crown + Math.round(rise * ((x - mid) / half) ** 2);
  for (let x = x0; x <= x1; x++) {
    const hi = rib(x, deck + 12, 62);
    const lo = rib(x, deck + 20, 70);
    if ((x - x0) % 12 === 0) b.vline(x, deck, hi - deck, s[2]).vline(x + 1, deck, hi - deck, s[1]);
    const k = (x - x0) % 12;
    b.px(x, hi + Math.round(((k < 6 ? k : 12 - k) / 6) * (lo - hi)), s[1]);
    b.rect(x, hi, 1, 3, s[2]).hline(x, hi, 1, s[4]).rect(x, lo, 1, 3, s[1]).px(x, lo, s[3]);
  }
  for (let x = 96; x < w; x += 1) b.px(x, deck + (Math.abs((x % 12) - 6) >> 0) + 2, s[1]);
  b.rect(90, deck - 3, w - 90, 4, s[2]).hline(90, deck - 3, w - 90, s[4]).hline(90, deck, w - 90, s[1]).rect(90, deck + 8, w - 90, 2, s[1]).hline(90, deck + 8, w - 90, s[3]);
  // Two pylons of pale concrete, stepped like everything on this bridge.
  for (const x of [100, 304]) {
    b.rect(x, deck - 14, 18, h - deck + 14, 0xd8c8ae).rect(x, deck - 14, 3, h - deck + 14, 0xf6e8c8).rect(x + 13, deck - 14, 5, h - deck + 14, 0x9e90a0);
    b.vline(x + 6, deck - 8, h - deck, 0xb5a798).vline(x + 9, deck - 8, h - deck, 0xb5a798);
    b.rect(x + 2, deck - 18, 14, 4, 0xe6d8ba).hline(x + 2, deck - 18, 14, 0xfff3d9).rect(x + 12, deck - 17, 4, 3, 0x9e90a0);
  }
  // The fort: three storeys of arched gun rooms behind a sea wall.
  const top = 92;
  const [a, z] = [136, 296];
  b.rect(a, top, z - a, h - top, r[2]).rect(z - 22, top, 22, h - top, r[1]);
  b.rect(a - 1, top - 3, z - a + 2, 4, r[3]).hline(a - 1, top - 3, z - a + 2, r[4]).hline(a - 1, top + 1, z - a + 2, r[0]);
  for (let j = 0; j < 3; j++) {
    const y = top + 5 + j * 15;
    for (let x = a + 5; x < z - 6; x += 11) {
      const dark = x > z - 24;
      b.rect(x, y + 3, 6, 8, 0x4a3044).rect(x + 1, y + 1, 4, 2, 0x4a3044).hline(x + 1, y, 4, dark ? r[2] : r[4]).hline(x, y + 1, 1, dark ? r[2] : r[4]).hline(x + 5, y + 1, 1, r[1]).vline(x, y + 3, 8, 0x33233a);
    }
    b.hline(a, y + 13, z - a, r[1]).hline(a, y + 14, z - a - 22, r[3]);
  }
  b.rect(a - 8, h - 9, z - a + 18, 9, 0xb9aaa4).hline(a - 8, h - 9, z - a + 18, 0xeadcc4).rect(a - 8, h - 3, z - a + 18, 3, 0x7d728a);
  // Its little lighthouse.
  b.rect(152, 74, 8, 16, 0xf4e5c3).rect(157, 74, 3, 16, 0xbcaab0).rect(150, 72, 12, 2, 0x55465a).rect(153, 66, 6, 6, 0xffe2a0).rect(152, 64, 8, 2, 0x8f4a44).rect(155, 62, 2, 2, 0x8f4a44);
  // The bluff.
  for (let x = 0; x < 134; x++) {
    const up = (74 - 58 * smoothstep(50, 134, x) + wave(x / 8, 14) * 5) * smoothstep(-6, 30, x);
    for (let y = Math.round(h - up); y < h; y++) {
      const d = y - (h - up);
      const v = (((x + d * 0.7 + wave(y / 9, 4) * 9) / 21) % 1 + 1) % 1;
      b.px(x, y, d < 2 ? FOREST[4] : y > h - 12 - wave(x / 7, 3) * 8 ? (v < 0.5 ? CLIFF[2] : CLIFF[1]) : v < 0.42 ? FOREST[3] : v < 0.72 ? FOREST[2] : FOREST[1]);
    }
  }
  cypress(b, 22, h - 68, 52);
  cypress(b, 56, h - 66, 42);
  cypress(b, 84, h - 50, 32);
  return b;
};

/** Everything in the last row of the picture: the hills of the city with a few towers on them on the right, low land and an island on the left. */
export const skyStrip = (): Bitmap => {
  const b = new Bitmap(512, 62);
  const h = b.h;
  const far = 0x9d93b6;
  const near = 0x857fa8;
  for (let x = 0; x < b.w; x++) {
    const up = 5 + ridge(x, [[40, 12, 70], [120, 7, 60], [512, 16, 60]]);
    b.vline(x, h - Math.round(up + wave(x / 7, 9) * 2), 30, far);
    const city = ridge(x, [[330, 27, 62], [392, 22, 60], [452, 34, 72], [270, 12, 50]]);
    if (city > 1) {
      // Streets full of small pale houses.
      const t = Math.round(city + wave(x >> 2, 9) * 3);
      for (let y = h - t; y < h; y++) b.px(x, y, (x >> 1) % 3 !== 0 && (y + (x >> 3)) % 4 < 2 && noise01((x >> 1) * 31 + (y >> 2) * 7) > 0.42 ? 0xcdbccb : near);
    }
  }
  // Towers downtown: a needle of a pyramid, a tall round one, and what stands around them.
  const T = 0x7d769f;
  const L = 0xb5a7c0;
  for (const [x, w, t] of [[330, 7, 34], [338, 6, 41], [346, 8, 30], [366, 7, 36], [375, 6, 44], [383, 8, 33], [318, 6, 28], [393, 6, 27]] as const) b.rect(x, h - t, w, t, T).rect(x, h - t, 2, t, L);
  b.poly([[353, h], [359, h - 58], [366, h]], T).poly([[353, h], [359, h - 58], [359, h]], L);
  b.rect(400, h - 48, 10, 48, T).rect(400, h - 48, 3, 48, L).rect(401, h - 52, 8, 4, T).rect(403, h - 55, 4, 3, T).rect(401, h - 52, 2, 4, L);
  // The fluted tower on its hill.
  b.rect(300, h - 38, 6, 24, L).rect(304, h - 38, 2, 24, T).rect(299, h - 39, 8, 2, L);
  // The island with its light.
  for (let x = 150; x < 214; x++) b.vline(x, h - 3 - Math.round(9 * Math.sqrt(1 - ((x - 182) / 32.5) ** 2)), 14, near);
  b.rect(172, h - 17, 22, 6, L).rect(188, h - 17, 6, 6, T).rect(166, h - 22, 3, 12, L);
  return b;
};

/** The other bridge of the bay, far away behind the city: grey, and with crossed braces, so that nobody takes it for the one he is on. Everything below is in the clouds. */
export const farTops = (): Bitmap => {
  const b = new Bitmap(250, 84);
  const [dark, mid, light] = [0x5f6690, 0x7c83a8, 0xaeb0c8] as const;
  for (const [x, top] of [[46, 8], [204, 14]] as const) {
    const h = b.h - top;
    for (let y = top + 6; y < b.h; y += 18) b.line(x - 6, y, x + 6, y + 16, mid).line(x + 6, y, x - 6, y + 16, dark).hline(x - 6, y + 17, 13, mid);
    for (const dx of [-9, 6]) b.rect(x + dx, top, 3, h, mid).vline(x + dx, top, h, light).rect(x + dx, top - 2, 3, 2, light);
    b.rect(x - 7, top + 2, 14, 3, mid).hline(x - 7, top + 2, 14, light);
  }
  const line = (x0: number, y0: number, x1: number, y1: number, sag: number): void => {
    for (let x = x0; x < x1; x++) {
      const u = (x - x0) / (x1 - x0);
      const y = Math.round(y0 + (y1 - y0) * u + 4 * u * (1 - u) * sag);
      if (b.mat(x, y)) continue;
      b.px(x, y, mid);
      if (x % 8 === 0 && Math.min(Math.abs(x - 46), Math.abs(x - 204)) > 10) b.vline(x, y + 1, b.h - y - 1, mid);
    }
  };
  line(0, 50, 46, 9, 7);
  line(46, 9, 204, 15, 44);
  line(204, 15, 250, 52, 7);
  return b;
};

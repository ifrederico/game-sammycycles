import { BAYER4, Bitmap } from '../../Bitmap.ts';
import { hash2 } from '../../../utils/Random.ts';
import { clamp01, lerp, mod, smoothstep } from '../../../utils/Math.ts';

/** From the shade between two billows to the crest the sun has just reached. */
const TONES = [0xa79cc4, 0xc4b1cc, 0xe3cbd0, 0xf8e4d6, 0xfffaec] as const;

/** A number from 0 to 1 that belongs to a place. */
const dice = (a: number, b: number): number => (hash2(a, b) % 1024) / 1023;

/** Smooth noise that is drawn out sideways, the way wind draws out fog. 0 to 1. */
const strand = (x: number, y: number, long: number, high: number, seed: number): number => {
  const [u, v] = [x / long, y / high];
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const [f, g] = [smoothstep(0, 1, u - i), smoothstep(0, 1, v - j)];
  const row = (k: number): number => lerp(dice(i, k ^ (seed * 7919)), dice(i + 1, k ^ (seed * 7919)), f);
  return lerp(row(j), row(j + 1), g);
};

/** Long strands and short ones on top of them. */
export const torn = (x: number, y: number, seed: number): number => 0.62 * strand(x, y, 38, 4, seed) + 0.38 * strand(x, y, 12, 2.2, seed + 1);

/** The back of a row of billows at a column, 0 to 1: every one as long as it likes, round on top, with a fold between two of them. `lap` closes the row to a ring of so many billows. */
const billows = (at: number, seed: number, lap = 0): number => {
  const i = Math.floor(at);
  const id = (k: number): number => (lap ? mod(k, lap) : k);
  const cut = (k: number): number => k + 0.42 * (dice(id(k), seed) - 0.5);
  const k = at < cut(i) ? i - 1 : at >= cut(i + 1) ? i + 1 : i;
  const u = (at - cut(k)) / (cut(k + 1) - cut(k));
  return Math.pow(4 * u * (1 - u), 0.62) * (0.45 + 0.55 * dice(id(k), seed + 5));
};

/** Paints one row of fog from its back downwards, over the rows behind it: bright where the sun meets it, and then sinking into the shade that all of them share. */
const layer = (b: Bitmap, back: (x: number) => number, deep: number, dim = 0): void => {
  for (let x = 0; x < b.w; x++) {
    const top = back(x);
    // Whatever falls away to the right turns from the light.
    const away = clamp01((back(x + 2) - back(x - 2)) * 0.22);
    for (let y = Math.max(0, Math.round(top)); y < b.h; y++) {
      const t = (y + 0.5 - top) / deep + away * 0.5 + ((x + y) & 1) * 0.07 + dim;
      b.px(x, y, TONES[t < 0.2 ? 4 : t < 0.52 ? 3 : t < 0.95 ? 2 : t < 1.5 ? 1 : 0]!);
    }
  }
};

/**
 * A bank of fog that stands for itself. Its back is a few rows of long billows, one before the other, highest at one place and running out flat on
 * both sides. Below, it hangs down to the water in strands, and where it gets thin the wind has torn holes in it and carried shreds away.
 */
export const bank = (w: number, h: number, seed: number): Bitmap => {
  const b = new Bitmap(w, h);
  const hump = 0.34 + 0.3 * dice(seed, 3);
  /** How much fog there is at a column: all of it at the hump, nothing at the ends. */
  const much = (x: number): number => smoothstep(0, 1, x / w < hump ? x / w / hump : (1 - x / w) / (1 - hump));
  const water = h * 0.68;
  const rows = 5;
  for (let k = 0; k < rows; k++) {
    const long = 58 - k * 4 + 14 * dice(k, seed);
    layer(b, (x) => {
      const m = much(x + (k & 1 ? 14 : -14));
      const rise = m * (1 - k / rows) * (1 - 0.2 * strand(x, k * 9, 70, 5, seed));
      return water + k * 1.5 - (water - h * 0.2) * rise - billows(x / long, seed * 31 + k) * h * 0.19 * (0.3 + 0.7 * m);
    }, h * (0.16 + 0.02 * k), [0, 0, 0.04, 0.2, 0.42][k]);
  }
  for (let x = 0; x < w; x++) {
    const m = much(x);
    // The row where it ends: deeper under the hump, and never level.
    const foot = water + h * 0.34 * m * (0.35 + 0.65 * strand(x, 0, 46, 9, seed + 9)) + 1;
    for (let y = 0; y < h; y++) {
      if (!b.mat(x, y)) continue;
      // Thick enough to hold together in the middle, frayed towards the foot and the ends.
      const thick = Math.min(1.3 * smoothstep(0, 0.36, x / w) * smoothstep(1, 0.64, x / w), (foot - y) / (h * 0.3) + 0.16);
      const hole = 0.1 + 0.84 * torn(x, y, seed);
      if (thick < hole || (thick < hole + 0.06 && ((x + y) & 1) === 1)) b.clearPx(x, y);
    }
  }
  return b;
};

/** A thin sheet of it that lies on the water between the banks. */
export const veil = (w: number, h: number, seed: number): Bitmap => {
  const b = new Bitmap(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const thick = (1 - Math.abs((y + 0.5) / h - 0.5) * 2) * Math.sin((x / w) * Math.PI) * 1.5;
      const t = 0.24 + 0.9 * strand(x, y, 54, 2.6, seed) * (0.6 + 0.4 * strand(x, y, 17, 1.7, seed + 3));
      if (thick > t) b.px(x, y, TONES[thick > t + 0.5 ? 3 : 2]!);
    }
  }
  return b;
};

/** The far edge of the sea of cloud, as an endless strip. */
export const fogSea = (w: number, h: number): Bitmap => {
  const b = new Bitmap(w, h);
  const swell = (x: number): number => 0.5 + 0.3 * Math.sin((x / w) * Math.PI * 4 + 1) + 0.2 * Math.sin((x / w) * Math.PI * 10);
  for (let k = 0; k < 4; k++) {
    const lap = 11 + k * 2;
    layer(b, (x) => h * (0.2 + k * 0.17) + (1 - swell(x + k * 31)) * h * (0.4 - k * 0.09) - billows((mod(x, w) * lap) / w, 40 + k, lap) * h * 0.2, h * 0.2);
  }
  // Its foot dissolves over the water.
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if (1 - smoothstep(0.7, 1, y / h) < (BAYER4[((y & 3) << 2) | (x & 3)]! + 0.5) / 16) b.clearPx(x, y);
  return b;
};

/** A torn shred, for between the piers. */
export const wisp = (w: number, h: number, seed: number): Bitmap => {
  const b = new Bitmap(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const mid = 0.5 + 0.2 * Math.sin(u * 7 + seed) + 0.08 * Math.sin(u * 19 + seed * 2);
      const thick = (1 - Math.abs(y / h - mid) * 2.4) * smoothstep(0, 0.5, u) * smoothstep(1, 0.5, u) * 1.2;
      if (thick > 0.1 + 0.9 * torn(x, y, seed + 40)) b.px(x, y, TONES[y / h < mid - 0.08 ? 4 : y / h < mid + 0.1 ? 3 : 2]!);
    }
  }
  return b;
};

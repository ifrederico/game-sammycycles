import { BAYER4, Bitmap } from '../../Bitmap.ts';
import { Rng } from '../../../utils/Random.ts';
import { smoothstep } from '../../../utils/Math.ts';

/** From the shade between two billows to the crest the sun has just reached. */
const TONES = [0xa79cc4, 0xc4b1cc, 0xe3cbd0, 0xf8e4d6, 0xfffaec] as const;

interface Puff { x: number; y: number; rx: number; ry: number }

/**
 * Paints billows from the back to the front: long and flat, for this is fog and not a thundercloud. Only the crest of each
 * catches the sun, from there it sinks into the shade that all of them share. With `wrap` the row has no end.
 */
const billow = (b: Bitmap, puffs: readonly Puff[], wrap: number): void => {
  for (const p of [...puffs].sort((a, c) => a.y - c.y)) {
    for (const lap of wrap ? [-wrap, 0, wrap] : [0]) {
      const cx = p.x + lap;
      if (cx + p.rx < 0 || cx - p.rx > b.w) continue;
      for (let x = Math.max(0, Math.floor(cx - p.rx)); x < Math.min(b.w, cx + p.rx); x++) {
        const u = (x + 0.5 - cx) / p.rx;
        if (u * u >= 1) continue;
        const top = p.y - Math.sqrt(1 - u * u) * p.ry;
        const deep = p.y / b.h;
        for (let y = Math.max(0, Math.round(top)); y < Math.min(b.h, p.y + p.ry * 0.8); y++) {
          const t = (y + 0.5 - top) / p.ry + Math.max(0, u) * 0.5 + deep * 0.42;
          // Two tones meet in a loose weave, so that nothing looks like a stone.
          const loose = ((x + y) & 1) * 0.09;
          const k = t + loose;
          b.px(x, y, TONES[k < 0.36 ? 4 : k < 0.74 ? 3 : k < 1.2 ? 2 : k < 1.62 ? 1 : 0]!);
        }
      }
    }
  }
};

/** Closes the row under its billows and lets its foot, and its ends, dissolve. */
const melt = (b: Bitmap, from: number, ends: boolean): void => {
  for (let x = 0; x < b.w; x++) {
    // Both ends are rounded off, and the new crest is lit like the others.
    const off = 1 - Math.min(x, b.w - 1 - x) / (b.w * 0.2);
    if (ends && off > 0) {
      const top = Math.round(b.h * 0.86 * (1 - Math.sqrt(1 - off * off)));
      for (let y = 0; y < top; y++) b.clearPx(x, y);
      if (b.mat(x, top) && off < 0.9) b.vline(x, top, 2, TONES[4]).vline(x, top + 2, 3, TONES[3]);
    }
    let seen = false;
    for (let y = 0; y < b.h; y++) {
      if (b.mat(x, y)) seen = true;
      else if (seen) b.px(x, y, TONES[y < b.h * 0.7 + ((x + y) & 1) * 3 ? 1 : 0]!);
      const side = ends ? smoothstep(0, 0.12, x / b.w) * smoothstep(1, 0.88, x / b.w) : 1;
      const keep = side * (1 - smoothstep(from, 1, y / b.h));
      if (keep < (BAYER4[((y & 3) << 2) | (x & 3)]! + 0.5) / 16) b.clearPx(x, y);
    }
  }
};

/** A bank of cloud that stands for itself: high in the middle, thin at both ends. */
export const bank = (w: number, h: number, seed: number): Bitmap => {
  const b = new Bitmap(w, h);
  const rng = new Rng(seed);
  const puffs: Puff[] = [];
  const hump = rng.range(0.35, 0.62);
  for (let i = 0; i < w / 9; i++) {
    const u = (i + rng.range(0.2, 0.8)) / (w / 9);
    const e = Math.sqrt(Math.max(0, 1 - ((u - hump) / (u < hump ? hump : 1 - hump)) ** 2));
    const ry = h * (rng.chance(0.3) ? rng.range(0.22, 0.34) : rng.range(0.09, 0.17)) * (0.5 + 0.5 * e);
    const rx = Math.max(9, ry * rng.range(1.7, 3.6));
    const crest = h * 0.8 - (h * 0.8 - ry - 1) * e * rng.range(0.78, 1);
    puffs.push({ x: Math.max(rx * 0.7, Math.min(w - rx * 0.7, u * w)), y: Math.max(ry + 1, crest + (rng.chance(0.4) ? 0 : rng.range(0.08, 0.42) * h)), rx, ry });
  }
  billow(b, puffs, 0);
  melt(b, 0.6, true);
  return b;
};

/** The far edge of the sea of cloud, as an endless strip. */
export const fogSea = (w: number, h: number): Bitmap => {
  const b = new Bitmap(w, h);
  const rng = new Rng(77);
  const puffs: Puff[] = [];
  const n = 84;
  for (let i = 0; i < n; i++) {
    const x = ((i + rng.range(0, 0.9)) * w) / n;
    const swell = 0.5 + 0.3 * Math.sin((x / w) * Math.PI * 4 + 1) + 0.2 * Math.sin((x / w) * Math.PI * 10);
    const ry = rng.range(3, 6.5);
    puffs.push({ x, y: ry + 1 + (1 - swell) * h * 0.42 + (rng.chance(0.5) ? 0 : rng.range(3, 14)), rx: ry * rng.range(1.8, 3.2), ry });
  }
  billow(b, puffs, w);
  melt(b, 0.75, false);
  return b;
};

/** A torn shred, for between the piers. */
export const wisp = (w: number, h: number, seed: number): Bitmap => {
  const b = new Bitmap(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const mid = 0.5 + 0.2 * Math.sin(u * 7 + seed) + 0.08 * Math.sin(u * 19 + seed * 2);
      const thick = (1 - Math.abs(y / h - mid) * 2.6) * smoothstep(0, 0.3, u) * smoothstep(1, 0.7, u) * 1.25;
      if (thick > (BAYER4[((y & 3) << 2) | (x & 3)]! + 0.5) / 16) b.px(x, y, TONES[y / h < mid - 0.08 ? 4 : y / h < mid + 0.1 ? 3 : 2]!);
    }
  }
  return b;
};

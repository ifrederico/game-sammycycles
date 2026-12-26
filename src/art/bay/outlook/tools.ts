import { hash2 } from '../../../utils/Random.ts';
import { MAT, mix } from '../../Bitmap.ts';
import { C } from '../../Palette.ts';
import { Canvas } from '../../SkylineArt.ts';

/** A canvas without a left and a right end: whatever leaves on one side comes back in on the other. */
export class Loop extends Canvas {
  private at(x: number): number {
    x = Math.floor(x) % this.w;
    return x < 0 ? x + this.w : x;
  }

  override px(x: number, y: number, rgb: number, mat: number = MAT.solid): this {
    return super.px(this.at(x), y, rgb, mat);
  }

  override get(x: number, y: number): number {
    return super.get(this.at(x), y);
  }

  override mat(x: number, y: number): number {
    return super.mat(this.at(x), y);
  }
}

/** A number from 0 to 1 that is always the same for the same place. */
export const luck = (a: number, b: number): number => (hash2(a, b) & 4095) / 4096;
export const pick = <T>(list: readonly T[], a: number, b: number): T => list[(hash2(a, b) >>> 4) % list.length]!;
/** Window glass; the id decides together with whom it lights up. */
export const pane = (a: number, b: number): number => MAT.window + ((hash2(a, b) >>> 3) % 48);

export const lit = (c: number, t = 0.35): number => mix(c, C.paper, t);
export const dim = (c: number, t = 0.3): number => mix(c, 0x3d4c80, t);

export type Bump = readonly [at: number, size: number, reach: number];

/** The outline of a range of hills that closes on itself: round tops, soft saddles. Height above the bottom for every column. */
export const ridge = (w: number, bumps: readonly Bump[], floor = 0): number[] =>
  Array.from({ length: w }, (_, x) => {
    let sum = floor ** 3;
    for (const [at, size, reach] of bumps) {
      const d = Math.abs(((x - at + w * 1.5) % w) - w / 2);
      if (d < reach) sum += (size * (0.5 + 0.5 * Math.cos((Math.PI * d) / reach))) ** 3;
    }
    return Math.cbrt(sum);
  });

export const heightAt = (r: readonly number[], x: number): number => r[((Math.floor(x) % r.length) + r.length) % r.length]!;

/** Fills everything below an outline, `up` pixels above the bottom of the canvas. */
export const land = (b: Loop, r: readonly number[], rgb: number, k = 1, lift = 0): void => {
  for (let x = 0; x < b.w; x++) {
    const h = Math.round(r[x]! * k) - lift;
    if (h > 0) b.vline(x, b.h - h, h, rgb);
  }
};

export type Greens = readonly [light: number, body: number, shade: number];

/** A round crown lit from the upper left. */
export const crown = (b: Loop, x: number, y: number, rx: number, ry: number, g: Greens): void => {
  b.oval(x, y, rx, ry, g[2]);
  b.oval(x - rx * 0.12, y - ry * 0.16, rx * 0.86, ry * 0.82, g[1]);
  b.oval(x - rx * 0.34, y - ry * 0.4, rx * 0.46, ry * 0.42, g[0]);
};

/** The red and white mast on the hill: three legs that lean in to a waist and out again to three horns. */
export const mast = (b: Loop, cx: number, top: number, h: number, wide: number, red: number, white: number, leg = 1): void => {
  const half = (u: number): number => (wide / 2) * (u < 0.42 ? 0.6 - 0.12 * (u / 0.42) : 0.48 + 0.52 * ((u - 0.42) / 0.58) ** 1.15);
  const decks = [0.24, 0.42, 0.62, 0.8];
  const paint = (k: number, shade: boolean): number => {
    const c = Math.floor((k / h) * 9) % 2 === 0 ? red : white;
    return shade ? dim(c, 0.34) : c;
  };
  // Braces first: they lie behind the legs.
  let from = 0.24;
  for (const to of [0.42, 0.62, 0.8, 1]) {
    const y0 = top + from * h;
    const y1 = top + to * h;
    const thin = dim(mix(red, white, 0.4), 0.2);
    b.line(cx - half(from), y0, cx + half(to), y1, thin).line(cx + half(from), y0, cx - half(to), y1, thin);
    from = to;
  }
  for (let k = 0; k < h; k++) {
    const d = Math.round(half(k / h));
    if (k >= h * 0.06) {
      b.rect(cx - d - leg + 1, top + k, leg, 1, paint(k, false));
      b.rect(cx + d, top + k, leg, 1, paint(k, true));
    }
    if (k < h * 0.86) b.rect(cx, top + k, leg, 1, paint(k, k % 2 === 0));
  }
  for (const u of decks) {
    const d = Math.round(half(u));
    const y = Math.round(top + u * h);
    b.hline(cx - d - leg, y, d * 2 + leg * 2 + 1, lit(white, 0.2));
    b.hline(cx - d - leg + 1, y + 1, d * 2 + leg * 2 - 1, dim(red, 0.3));
  }
};

/** Trees over the top of a hill, down to a share `low` of its height. The edge of the wood is uneven, as with any wood. */
export const wood = (b: Loop, r: readonly number[], cx: number, reach: number, low: number, tones: readonly Greens[], size = 4): void => {
  const peak = heightAt(r, cx);
  for (let row = 0; row < 6; row++) {
    const k = 1 - ((1 - low) * row) / 5;
    for (let x = cx - reach, i = 0; x <= cx + reach; x += size * 1.25, i++) {
      const u = (x - cx) / reach;
      if (k < low + (1 - low) * (u * u * 1.1 + luck(i, row) * 0.25)) continue;
      const s = size * (0.8 + luck(i, row + 9) * 0.65);
      crown(b, x + (luck(i, row + 3) - 0.5) * size, b.h - Math.min(heightAt(r, x), peak) * k, s, s * 0.88, pick(tones, i, row));
    }
  }
};

/** Haze rolls over the last roofs in long low swells, or a ruled line would run across the whole picture. */
export const melt = (b: Loop, rows: number): void => {
  const turn = (Math.PI * 2) / b.w;
  for (let x = 0; x < b.w; x++) {
    const swell = 0.5 + 0.28 * Math.sin(x * turn * 7) + 0.14 * Math.sin(x * turn * 17 + 1) + 0.08 * Math.sin(x * turn * 31 + 2);
    const top = Math.round(rows * swell);
    for (let j = 0; j < top; j++) b.clearPx(x, b.h - 1 - j);
  }
};

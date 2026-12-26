import { clamp } from '../utils/Math.ts';

/**
 * A plain RGBA pixel canvas. No DOM, no anti-aliasing: every mark lands on whole pixels, in the browser
 * and in Node alike, so sprites can be drawn, tested and previewed without opening the game.
 *
 * Alpha is not opacity. It says what a pixel is made of (see `MAT`), which lets one texture carry windows
 * that switch on at dusk and neon that never gets dark.
 */
export const MAT = {
  /** Ordinary surface, lit by the time of day. */
  solid: 255,
  /** Glows with its own colour. */
  glow: 200,
  /** Neon: 128 + group (0-31). Buzzes, flickers and lights the wet street. */
  neon: 128,
  /** Window glass: 64 + id (0-47). Reflects sky by day, lights up at night. */
  window: 64,
} as const;

export class Bitmap {
  readonly w: number;
  readonly h: number;
  readonly data: Uint8ClampedArray<ArrayBuffer>;

  constructor(w: number, h: number) {
    this.w = Math.max(1, Math.round(w));
    this.h = Math.max(1, Math.round(h));
    this.data = new Uint8ClampedArray(this.w * this.h * 4);
  }

  px(x: number, y: number, rgb: number, mat: number = MAT.solid): void {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    this.data[i] = rgb >> 16;
    this.data[i + 1] = (rgb >> 8) & 255;
    this.data[i + 2] = rgb & 255;
    this.data[i + 3] = mat;
  }

  /** Colour at a pixel, or -1 where it is empty. */
  get(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return -1;
    const i = (y * this.w + x) * 4;
    if (this.data[i + 3] === 0) return -1;
    return (this.data[i]! << 16) | (this.data[i + 1]! << 8) | this.data[i + 2]!;
  }

  mat(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
    return this.data[(y * this.w + x) * 4 + 3]!;
  }

  clearPx(x: number, y: number): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.data.fill(0, (y * this.w + x) * 4, (y * this.w + x) * 4 + 4);
  }

  clear(): void {
    this.data.fill(0);
  }

  /** Whether a box lies on the canvas with all its pixels. Only then may they be written straight into `data`: some canvases have no left and right end. */
  private holds(x: number, y: number, w: number, h: number): boolean {
    return x >= 0 && y >= 0 && x + w <= this.w && y + h <= this.h;
  }

  rect(x: number, y: number, w: number, h: number, rgb: number, mat: number = MAT.solid): this {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    if (!this.holds(x0, y0, Math.ceil(w), Math.ceil(h))) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, rgb, mat);
      return this;
    }
    const { data } = this;
    const r = rgb >> 16;
    const g = (rgb >> 8) & 255;
    const b = rgb & 255;
    for (let j = 0; j < h; j++) {
      let p = ((y0 + j) * this.w + x0) * 4;
      for (let i = 0; i < w; i++, p += 4) {
        data[p] = r;
        data[p + 1] = g;
        data[p + 2] = b;
        data[p + 3] = mat;
      }
    }
    return this;
  }

  hline(x: number, y: number, w: number, rgb: number, mat: number = MAT.solid): this {
    return this.rect(x, y, w, 1, rgb, mat);
  }

  vline(x: number, y: number, h: number, rgb: number, mat: number = MAT.solid): this {
    return this.rect(x, y, 1, h, rgb, mat);
  }

  frame(x: number, y: number, w: number, h: number, rgb: number): this {
    this.hline(x, y, w, rgb);
    this.hline(x, y + h - 1, w, rgb);
    this.vline(x, y, h, rgb);
    return this.vline(x + w - 1, y, h, rgb);
  }

  /** Bresenham line, ends included. */
  line(x0: number, y0: number, x1: number, y1: number, rgb: number, mat: number = MAT.solid): this {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.px(x0, y0, rgb, mat);
      if (x0 === x1 && y0 === y1) return this;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }

  /** Filled ellipse centred on a point; half-pixel centres give even widths. */
  oval(cx: number, cy: number, rx: number, ry: number, rgb: number, mat: number = MAT.solid): this {
    const x1 = Math.ceil(cx + rx);
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      const v = (y + 0.5 - cy) / ry;
      const vv = v * v;
      for (let x = Math.floor(cx - rx); x <= x1; x++) {
        const u = (x + 0.5 - cx) / rx;
        if (u * u + vv <= 1) this.px(x, y, rgb, mat);
      }
    }
    return this;
  }

  ring(cx: number, cy: number, r: number, thick: number, rgb: number, mat: number = MAT.solid): this {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d <= r && d > r - thick) this.px(x, y, rgb, mat);
      }
    }
    return this;
  }

  /** Convex or concave polygon, even-odd, sampled at pixel centres. */
  poly(points: readonly (readonly [number, number])[], rgb: number, mat: number = MAT.solid): this {
    let lo = Infinity;
    let hi = -Infinity;
    for (const [, y] of points) {
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    for (let y = Math.floor(lo); y <= Math.ceil(hi); y++) {
      const c = y + 0.5;
      const xs: number[] = [];
      for (let i = 0; i < points.length; i++) {
        const [x0, y0] = points[i]!;
        const [x1, y1] = points[(i + 1) % points.length]!;
        if (y0 <= c !== y1 <= c) xs.push(x0 + ((c - y0) / (y1 - y0)) * (x1 - x0));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        for (let x = Math.ceil(xs[i]! - 0.5); x + 0.5 < xs[i + 1]!; x++) this.px(x, y, rgb, mat);
      }
    }
    return this;
  }

  /** Checkerboard-style fill. `level` 0-16 is how many pixels of each 4×4 Bayer cell are set. */
  dither(x: number, y: number, w: number, h: number, rgb: number, level: number, mat: number = MAT.solid, onlyOn = false): this {
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const X = Math.floor(x + i);
        const Y = Math.floor(y + j);
        if (onlyOn && this.mat(X, Y) !== MAT.solid) continue;
        if (BAYER4[((Y & 3) << 2) | (X & 3)]! < level) this.px(X, Y, rgb, mat);
      }
    }
    return this;
  }

  blit(src: Bitmap, x: number, y: number, flip = false): this {
    x = Math.round(x);
    y = Math.round(y);
    const inside = this.holds(x, y, src.w, src.h);
    const { data: from } = src;
    const { data: to } = this;
    for (let j = 0; j < src.h; j++) {
      for (let i = 0; i < src.w; i++) {
        const s = (j * src.w + (flip ? src.w - 1 - i : i)) * 4;
        const a = from[s + 3]!;
        if (a === 0) continue;
        if (!inside) {
          this.px(x + i, y + j, (from[s]! << 16) | (from[s + 1]! << 8) | from[s + 2]!, a);
          continue;
        }
        const d = ((y + j) * this.w + x + i) * 4;
        to[d] = from[s]!;
        to[d + 1] = from[s + 1]!;
        to[d + 2] = from[s + 2]!;
        to[d + 3] = a;
      }
    }
    return this;
  }

  /** Draws text-art. Each character picks a colour from `key`; spaces and dots are empty. */
  art(x: number, y: number, rows: readonly string[], key: Readonly<Record<string, number>>, mat: number = MAT.solid): this {
    for (let j = 0; j < rows.length; j++) {
      const row = rows[j]!;
      for (let i = 0; i < row.length; i++) {
        const ch = row[i]!;
        if (ch === ' ' || ch === '.') continue;
        const c = key[ch];
        if (c === undefined) throw new Error(`No colour for "${ch}" in "${row}"`);
        this.px(x + i, y + j, c, mat);
      }
    }
    return this;
  }

  /** One-pixel outline around everything solid. */
  outline(rgb: number, corners = false): this {
    const hit: number[] = [];
    const { data, w, h } = this;
    const row = w * 4;
    for (let y = 0, p = 3; y < h; y++) {
      for (let x = 0; x < w; x++, p += 4) {
        if (data[p] !== 0) continue;
        let near: number;
        if (x > 0 && y > 0 && x < w - 1 && y < h - 1) {
          near = data[p - 4]! | data[p + 4]! | data[p - row]! | data[p + row]!;
          if (corners) near |= data[p - row - 4]! | data[p - row + 4]! | data[p + row - 4]! | data[p + row + 4]!;
        } else {
          near = this.mat(x - 1, y) | this.mat(x + 1, y) | this.mat(x, y - 1) | this.mat(x, y + 1);
          if (corners) near |= this.mat(x - 1, y - 1) | this.mat(x + 1, y - 1) | this.mat(x - 1, y + 1) | this.mat(x + 1, y + 1);
        }
        if (near) hit.push(x, y);
      }
    }
    for (let i = 0; i < hit.length; i += 2) this.px(hit[i]!, hit[i + 1]!, rgb);
    return this;
  }

  /** Multiplies the brightness of solid pixels in a region. */
  shade(x: number, y: number, w: number, h: number, k: number): this {
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) {
      for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) {
        const p = (j * this.w + i) * 4;
        if (this.data[p + 3] === 0) continue;
        this.data[p] = this.data[p]! * k;
        this.data[p + 1] = this.data[p + 1]! * k;
        this.data[p + 2] = this.data[p + 2]! * k;
      }
    }
    return this;
  }

  scaled(n: number): Bitmap {
    const out = new Bitmap(this.w * n, this.h * n);
    for (let y = 0; y < out.h; y++) {
      for (let x = 0; x < out.w; x++) {
        const s = (Math.floor(y / n) * this.w + Math.floor(x / n)) * 4;
        const d = (y * out.w + x) * 4;
        for (let c = 0; c < 4; c++) out.data[d + c] = this.data[s + c]!;
      }
    }
    return out;
  }

  /** Trims empty borders and reports how much was cut from the left and top. */
  trimmed(): { bmp: Bitmap; dx: number; dy: number } {
    const { data, w, h } = this;
    let x0 = w;
    let y0 = h;
    let x1 = -1;
    let y1 = -1;
    for (let y = 0, p = 3; y < h; y++) {
      for (let x = 0; x < w; x++, p += 4) {
        if (data[p] === 0) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        y1 = y;
      }
    }
    if (x1 < 0) return { bmp: new Bitmap(1, 1), dx: 0, dy: 0 };
    const out = new Bitmap(x1 - x0 + 1, y1 - y0 + 1);
    for (let y = 0; y < out.h; y++) {
      const from = ((y0 + y) * w + x0) * 4;
      out.data.set(data.subarray(from, from + out.w * 4), y * out.w * 4);
    }
    return { bmp: out, dx: x0, dy: y0 };
  }
}

export const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;

/** Mixes two colours. Results are only ever used to build fixed palettes, never per frame. */
export const mix = (a: number, b: number, t: number): number => {
  t = clamp(t, 0, 1);
  const r = Math.round((a >> 16) + ((b >> 16) - (a >> 16)) * t);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const l = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
  return (r << 16) | (g << 8) | l;
};

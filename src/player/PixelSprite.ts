/**
 * Hand-placed pixels that can be turned to any angle and still look hand-placed. The sprite is enlarged
 * eight times with Scale2x, which rounds its corners the way a pixel artist would, and every turned pixel is
 * then picked from that large version. At angle 0 the original comes back untouched.
 *
 * Pixels are 0xrrggbb plus `SET`; 0 is empty.
 */
export const SET = 0x1000000;

const scale2x = (src: Int32Array, w: number, h: number): Int32Array => {
  const out = new Int32Array(w * h * 4);
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src[y * w + x]!);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const e = at(x, y);
      const u = at(x, y - 1);
      const l = at(x - 1, y);
      const r = at(x + 1, y);
      const d = at(x, y + 1);
      const o = (y * w * 2 + x) * 2;
      const round = u !== d && l !== r;
      out[o] = round && l === u ? l : e;
      out[o + 1] = round && u === r ? r : e;
      out[o + w * 2] = round && l === d ? l : e;
      out[o + w * 2 + 1] = round && d === r ? r : e;
    }
  }
  return out;
};

export class PixelSprite {
  readonly w: number;
  readonly h: number;
  /** The point that stays put while the sprite turns. */
  readonly px: number;
  readonly py: number;
  /** Furthest pixel from the pivot. */
  readonly reach: number;
  private readonly big: Int32Array;

  constructor(w: number, h: number, px: number, py: number, pixels: Int32Array) {
    this.w = w;
    this.h = h;
    this.px = px;
    this.py = py;
    let reach = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) if (pixels[y * w + x]) reach = Math.max(reach, Math.hypot(x + 0.5 - px, y + 0.5 - py));
    }
    this.reach = Math.ceil(reach) + 1;
    this.big = scale2x(scale2x(scale2x(pixels, w, h), w * 2, h * 2), w * 4, h * 4);
  }

  /** Colour at a point given in the sprite's own pixels. */
  at(x: number, y: number): number {
    const X = Math.floor(x * 8);
    const Y = Math.floor(y * 8);
    const W = this.w * 8;
    return X < 0 || Y < 0 || X >= W || Y >= this.h * 8 ? 0 : this.big[Y * W + X]!;
  }
}

/** Stacks blocks of text-art into one sprite. Dots leave what is underneath. */
export const paint = (w: number, h: number, px: number, py: number, key: Readonly<Record<string, number>>, blocks: readonly (readonly [x: number, y: number, rows: readonly string[]])[]): PixelSprite => {
  const out = new Int32Array(w * h);
  for (const [x, y, rows] of blocks) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const ch = row[i]!;
        if (ch === '.' || ch === ' ') continue;
        const c = key[ch];
        if (c === undefined) throw new Error(`No colour for "${ch}" in "${row}"`);
        out[(y + j) * w + x + i] = c | SET;
      }
    });
  }
  return new PixelSprite(w, h, px, py, out);
};

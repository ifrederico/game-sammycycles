import type { Bitmap } from '../../Bitmap.ts';
import { INK, type Key, type Rows, type Tone } from '../../Figure.ts';
import { clamp } from '../../../utils/Math.ts';

const SET = 0x1000000;
/** Red, green, blue and the material, in the order they lie in memory. */
const word = (c: number): number => (((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff) | ((c & GLOW ? 200 : 255) << 24)) >>> 0;
/** Added to a colour: it glows. */
export const GLOW = 0x2000000;

/** Light comes from the upper left, and a little from our side. */
const LX = -0.55;
const LY = -0.83;

/**
 * Draws a figure part by part, like cut-outs laid on top of each other: every part gets a dark edge of its own where it lies on something
 * else, and at the end one outline goes round it all. Nothing is allocated while drawing. Canvas pixels, y grows downwards.
 */
export class Pen {
  readonly bmp: Bitmap;
  private readonly w: number;
  private readonly h: number;
  /** The canvas once more, a whole pixel at a time: four times as quick as `Bitmap.px`. */
  private readonly pic: Uint32Array;
  private readonly body: Uint8Array;
  private readonly part: Int32Array;
  private x0: number;
  private y0: number;
  private x1 = -1;
  private y1 = -1;
  private readonly box = { x0: 0, y0: 0, x1: 0, y1: 0 };
  /** Everything laid so far. */
  private X0: number;
  private Y0: number;
  private X1 = -1;
  private Y1 = -1;

  constructor(bmp: Bitmap) {
    this.bmp = bmp;
    this.w = this.x0 = this.X0 = bmp.w;
    this.h = this.y0 = this.Y0 = bmp.h;
    this.pic = new Uint32Array(bmp.data.buffer);
    this.body = new Uint8Array(bmp.w * bmp.h);
    this.part = new Int32Array(bmp.w * bmp.h);
  }

  begin(): void {
    this.bmp.clear();
    this.body.fill(0);
    this.X0 = this.w;
    this.Y0 = this.h;
    this.X1 = this.Y1 = -1;
  }

  dot(x: number, y: number, c: number): void {
    if (x < 2 || y < 2 || x >= this.w - 2 || y >= this.h - 2) return;
    this.part[y * this.w + x] = c | SET;
    if (x < this.x0) this.x0 = x;
    if (x > this.x1) this.x1 = x;
    if (y < this.y0) this.y0 = y;
    if (y > this.y1) this.y1 = y;
  }

  /** Paints on the part in hand, and nowhere else. */
  on(x: number, y: number, c: number): void {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h && this.part[y * this.w + x]) this.part[y * this.w + x] = c | SET;
  }

  /** A crease, a seam or a stripe on the part in hand. */
  crease(ax: number, ay: number, bx: number, by: number, c: number, wide = 1): void {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
    const steep = Math.abs(by - ay) > Math.abs(bx - ax);
    for (let i = 0; i <= n; i++) {
      const x = ax + ((bx - ax) * i) / n;
      const y = ay + ((by - ay) * i) / n;
      for (let k = 0; k < wide; k++) this.on(x + (steep ? k : 0), y + (steep ? 0 : k), c);
    }
  }

  /** The last pixel of every row of the part in hand, on its left or on its right side. */
  rim(left: boolean, c: number): void {
    const { part, w, x0, y0, x1, y1 } = this;
    for (let y = y0; y <= y1; y++) {
      let x = left ? x0 : x1;
      const step = left ? 1 : -1;
      while (x >= x0 && x <= x1 && !part[y * w + x]) x += step;
      if (x >= x0 && x <= x1) part[y * w + x] = c | SET;
    }
  }

  has(x: number, y: number): boolean {
    return this.part[Math.floor(y) * this.w + Math.floor(x)]! !== 0;
  }

  /** The shadow the part in hand throws on what is already there: `n` rows under its lower edge, where that has the middle or the light of `t`. */
  shade(t: Tone, n = 2): void {
    const { part, pic, w, h, x0, y0, x1, y1 } = this;
    const [s, m, l] = [word(t[0]), word(t[1]), word(t[2])];
    for (let x = x0; x <= x1; x++) {
      let y = y1;
      while (y >= y0 && !part[y * w + x]) y--;
      if (y < y0) continue;
      // The first row under it becomes its line.
      for (let j = 2; j < 2 + n && y + j < h; j++) {
        const i = (y + j) * w + x;
        if (pic[i] === m || pic[i] === l) pic[i] = s;
      }
    }
  }

  /** Lays the part on the picture. `edge` < 0: without a line. */
  lay(edge = INK): void {
    const { part, body, pic, w, x0, y0, x1, y1 } = this;
    if (x1 < 0) return;
    const line = word(edge);
    for (let y = y0 - 1; y <= y1 + 1; y++) {
      const end = y * w + x1 + 1;
      for (let i = y * w + x0 - 1; i <= end; i++) {
        const v = part[i]!;
        if (v) {
          pic[i] = word(v);
          body[i] = 1;
        } else if (edge >= 0 && body[i] && (part[i - 1] || part[i + 1] || part[i - w] || part[i + w])) pic[i] = line;
      }
    }
    for (let y = y0; y <= y1; y++) part.fill(0, y * w + x0, y * w + x1 + 1);
    this.X0 = Math.min(this.X0, x0);
    this.Y0 = Math.min(this.Y0, y0);
    this.X1 = Math.max(this.X1, x1);
    this.Y1 = Math.max(this.Y1, y1);
    this.x0 = w;
    this.y0 = this.h;
    this.x1 = this.y1 = -1;
  }

  /** One dark line round everything. */
  outline(): void {
    const { body, pic, w } = this;
    const line = word(INK);
    for (let y = this.Y0 - 1; y <= this.Y1 + 1; y++) {
      const end = y * w + this.X1 + 1;
      for (let i = y * w + this.X0 - 1; i <= end; i++) if (!body[i] && (body[i - 1] || body[i + 1] || body[i - w] || body[i + w])) pic[i] = line;
    }
  }

  /** The shapes below write straight into the part in hand: this says where they may, and remembers it. */
  private room(x0: number, y0: number, x1: number, y1: number): boolean {
    const { box, w, h } = this;
    box.x0 = Math.max(2, Math.floor(x0));
    box.y0 = Math.max(2, Math.floor(y0));
    box.x1 = Math.min(w - 3, Math.floor(x1));
    box.y1 = Math.min(h - 3, Math.floor(y1));
    if (box.x0 > box.x1 || box.y0 > box.y1) return false;
    if (box.x0 < this.x0) this.x0 = box.x0;
    if (box.y0 < this.y0) this.y0 = box.y0;
    if (box.x1 > this.x1) this.x1 = box.x1;
    if (box.y1 > this.y1) this.y1 = box.y1;
    return true;
  }

  // ------------------------------------------------------------------ shapes

  /** A limb: round at both ends, three tones along its length. */
  limb(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, t: Tone, hi = 0.42, lo = -0.42): void {
    const { part, w, box } = this;
    const r = Math.max(ra, rb);
    if (!this.room(Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r)) return;
    const { x0, y0, x1, y1 } = box;
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy || 1e-6;
    for (let y = y0; y <= y1; y++) {
      const py = y + 0.5 - ay;
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5 - ax;
        let u = (px * dx + py * dy) / l2;
        if (u < 0) u = 0;
        else if (u > 1) u = 1;
        const ex = px - dx * u;
        const ey = py - dy * u;
        const rad = ra + (rb - ra) * u;
        if (ex * ex + ey * ey > rad * rad) continue;
        const lit = (ex * LX + ey * LY) / rad;
        part[y * w + x] = (lit > hi ? t[2] : lit < lo ? t[0] : t[1]) | SET;
      }
    }
  }

  /** Something round, lit like a ball. */
  ball(cx: number, cy: number, rx: number, ry: number, t: Tone, hi = 0.5, lo = -0.35): void {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const u = (x + 0.5 - cx) / rx;
        const v = (y + 0.5 - cy) / ry;
        if (u * u + v * v > 1) continue;
        const lit = u * LX + v * LY;
        this.dot(x, y, lit > hi ? t[2] : lit < lo ? t[0] : t[1]);
      }
    }
  }

  /**
   * A body: four corners (upper left, upper right, lower right, lower left), rounded by `ra` above and `rb` below. Light on its left side and
   * along its top, shade on the right.
   */
  trunk(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number, ra: number, rb: number, t: Tone, hi = -0.42, lo = 0.5): void {
    const { part, w, box } = this;
    const r = Math.max(ra, rb);
    if (!this.room(Math.min(ax, bx, cx, dx) - r, Math.min(ay, by, cy, dy) - r, Math.max(ax, bx, cx, dx) + r, Math.max(ay, by, cy, dy) + r)) return;
    const { x0, y0, x1, y1 } = box;
    // The line down the middle, for the light.
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    const vx = (cx + dx) / 2 - mx;
    const vy = (cy + dy) / 2 - my;
    const l = Math.hypot(vx, vy) || 1;
    const top = Math.hypot(bx - ax, by - ay) / 2 + ra;
    const low = Math.hypot(cx - dx, cy - dy) / 2 + rb;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        if (!((this.left(px, py, ax, ay, bx, by) && this.left(px, py, bx, by, cx, cy) && this.left(px, py, cx, cy, dx, dy) && this.left(px, py, dx, dy, ax, ay))
          || this.side(px, py, ax, ay, bx, by, ra, ra) || this.side(px, py, bx, by, cx, cy, ra, rb) || this.side(px, py, cx, cy, dx, dy, rb, rb) || this.side(px, py, dx, dy, ax, ay, rb, ra))) continue;
        const v = clamp(((px - mx) * vx + (py - my) * vy) / (l * l), 0, 1);
        const s = ((px - mx) * vy - (py - my) * vx) / l / (top + (low - top) * v);
        part[y * w + x] = (s < hi + (0.5 - v) * 0.3 ? t[2] : s > lo - v * 0.12 ? t[0] : t[1]) | SET;
      }
    }
  }

  private side(px: number, py: number, ax: number, ay: number, bx: number, by: number, ra: number, rb: number): boolean {
    const dx = bx - ax;
    const dy = by - ay;
    const u = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1e-6), 0, 1);
    const ex = px - ax - dx * u;
    const ey = py - ay - dy * u;
    const r = ra + (rb - ra) * u;
    return ex * ex + ey * ey <= r * r;
  }

  private left(px: number, py: number, ax: number, ay: number, bx: number, by: number): boolean {
    return (bx - ax) * (py - ay) - (by - ay) * (px - ax) >= 0;
  }

  /** Any flat shape, its corners one after the other: x, y, x, y… */
  flat(p: readonly number[], c: number): void {
    let lo = Infinity;
    let hi = -Infinity;
    let l = Infinity;
    let r = -Infinity;
    for (let i = 0; i < p.length; i += 2) {
      l = Math.min(l, p[i]!);
      r = Math.max(r, p[i]!);
      lo = Math.min(lo, p[i + 1]!);
      hi = Math.max(hi, p[i + 1]!);
    }
    for (let y = Math.floor(lo); y <= hi; y++) {
      for (let x = Math.floor(l); x <= r; x++) {
        let inside = false;
        for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
          if (p[i + 1]! > y + 0.5 !== p[j + 1]! > y + 0.5 && x + 0.5 < ((p[j]! - p[i]!) * (y + 0.5 - p[i + 1]!)) / (p[j + 1]! - p[i + 1]!) + p[i]!) inside = !inside;
        }
        if (inside) this.dot(x, y, c);
      }
    }
  }

  /** A box that turns with what it stands on: `paint` gets the column and the row, 0 0 is its upper left corner, and may leave a pixel out with -1. */
  panel(cx: number, cy: number, w: number, h: number, angle: number, paint: (i: number, j: number) => number): void {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const n = Math.ceil(Math.hypot(w, h) / 2);
    const X = Math.round(cx) + (w & 1 ? 0.5 : 0);
    const Y = Math.round(cy) + (h & 1 ? 0.5 : 0);
    for (let y = -n; y <= n; y++) {
      for (let x = -n; x <= n; x++) {
        const dx = Math.floor(X) + x + 0.5 - X;
        const dy = Math.floor(Y) + y + 0.5 - Y;
        const i = Math.floor(dx * c + dy * s + w / 2);
        const j = Math.floor(dy * c - dx * s + h / 2);
        if (i < 0 || j < 0 || i >= w || j >= h) continue;
        const col = paint(i, j);
        if (col >= 0) this.dot(Math.floor(X) + x, Math.floor(Y) + y, col);
      }
    }
  }

  /**
   * Hand-placed pixels, their middle at (`x`, `y`). They are never turned, only slanted: `sy` moves whole columns up or down, `sx` whole
   * rows sideways, so that every pixel stays one.
   */
  art(x: number, y: number, rows: Rows, key: Key, sy = 0, sx = 0, clip = false): void {
    const w = rows[0]!.length;
    const h = rows.length;
    const X = Math.round(x - w / 2);
    const Y = Math.round(y - h / 2);
    for (let j = 0; j < h; j++) {
      const row = rows[j]!;
      for (let i = 0; i < w; i++) {
        const ch = row[i]!;
        if (ch === '.') continue;
        const px = X + i + Math.round((j - h / 2) * sx);
        const py = Y + j + Math.round((i + 0.5 - w / 2) * sy);
        if (clip) this.on(px, py, key[ch]!);
        else this.dot(px, py, key[ch]!);
      }
    }
  }
}

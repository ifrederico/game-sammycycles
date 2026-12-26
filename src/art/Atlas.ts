import { Bitmap } from './Bitmap.ts';

/** Empty rows above every drawing. The sprite shader looks up there to see where snow can settle. */
const HEADROOM = 3;

/** Where a sprite sits in the texture and which of its pixels is planted on the ground. */
export interface Sprite {
  readonly u: number;
  readonly v: number;
  readonly w: number;
  readonly h: number;
  /** Anchor, in pixels from the top left. */
  readonly ax: number;
  readonly ay: number;
}

/**
 * Packs every drawing into one texture, so a whole street is a single draw call. Shelf packing sorted by
 * height wastes little and is quick enough to do while the title fades in. The texture is as tall as it has to be.
 */
export class Atlas {
  readonly w: number;
  /** It never grows taller than this. */
  readonly most: number;
  bmp: Bitmap;
  private readonly sprites = new Map<string, Sprite>();
  private queue: { name: string; bmp: Bitmap; ax: number; ay: number }[] = [];
  private readonly taken = new Set<string>();
  private x = 1;
  private y = 1 + HEADROOM;
  private row = 0;

  constructor(w = 2048, most = w) {
    this.w = w;
    this.most = most;
    this.bmp = new Bitmap(w, 1);
  }

  get h(): number {
    return this.bmp.h;
  }

  /** Queues a drawing. The default anchor is the middle of its bottom edge. */
  add(name: string, bmp: Bitmap, ax = Math.floor(bmp.w / 2), ay = bmp.h): void {
    if (this.taken.has(name)) throw new Error(`Sprite "${name}" drawn twice`);
    this.taken.add(name);
    this.queue.push({ name, bmp, ax, ay });
  }

  /** Whether anybody needs the drawings of this movement. A sheet that borrows only a few people says no to the others. */
  wants(_name: string): boolean {
    return true;
  }

  /** What has been drawn and not yet placed. */
  waiting(): readonly { readonly name: string; readonly bmp: Bitmap; readonly ax: number; readonly ay: number }[] {
    return this.queue;
  }

  /** Whether a drawing of this name has been queued or placed. */
  knows(name: string): boolean {
    return this.taken.has(name);
  }

  /** Places everything queued so far. Can be called again later with more. */
  pack(): void {
    this.queue.sort((a, b) => b.bmp.h - a.bmp.h);
    for (const { name, bmp, ax, ay } of this.queue) {
      if (this.x + bmp.w + 1 > this.w) {
        this.x = 1;
        this.y += this.row + 1 + HEADROOM;
        this.row = 0;
      }
      if (this.y + bmp.h + 1 > this.most) throw new Error(`Atlas is full at "${name}"`);
      this.sprites.set(name, { u: this.x, v: this.y, w: bmp.w, h: bmp.h, ax, ay });
      this.x += bmp.w + 1;
      this.row = Math.max(this.row, bmp.h);
    }
    const rows = Math.min(this.most, Math.ceil((this.y + this.row + 1) / 64) * 64);
    if (rows > this.h) {
      const { data } = this.bmp;
      this.bmp = new Bitmap(this.w, rows);
      this.bmp.data.set(data);
    }
    for (const { name, bmp } of this.queue) {
      const s = this.sprites.get(name)!;
      this.copy(bmp, s.u, s.v);
    }
    this.queue = [];
  }

  private copy(src: Bitmap, x: number, y: number): void {
    const row = src.w * 4;
    for (let j = 0; j < src.h; j++) {
      this.bmp.data.set(src.data.subarray(j * row, (j + 1) * row), ((y + j) * this.w + x) * 4);
    }
  }

  get(name: string): Sprite {
    const s = this.sprites.get(name);
    if (!s) throw new Error(`No sprite called "${name}"`);
    return s;
  }

  has(name: string): boolean {
    return this.sprites.has(name);
  }

  /** A copy of a drawing that has its place already, for a picture that is put together from others. */
  cut(name: string): Bitmap {
    const s = this.get(name);
    const out = new Bitmap(s.w, s.h);
    for (let j = 0; j < s.h; j++) {
      const from = ((s.v + j) * this.w + s.u) * 4;
      out.data.set(this.bmp.data.subarray(from, from + s.w * 4), j * s.w * 4);
    }
    return out;
  }

  names(): string[] {
    return [...this.sprites.keys()];
  }

  /** Share of the tallest possible texture in use. */
  get filled(): number {
    return (this.y + this.row) / this.most;
  }
}

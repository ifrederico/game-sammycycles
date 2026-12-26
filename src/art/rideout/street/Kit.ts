import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { BIG, textWidth, type Face } from '../../Font.ts';
import { ramp, type Ramp } from '../../Palette.ts';
import { Rng } from '../../../utils/Random.ts';

/**
 * Tools for the houses of the ride-out. They are only ever seen at a slant, squeezed and rushing past: everything here is bolder
 * and taller than on the other streets, and a wall is one quiet colour with a light and a dark end.
 */

export type Draw = (b: Bitmap) => void;
export const make = (w: number, h: number, draw: Draw): Bitmap => {
  const b = new Bitmap(w, h);
  draw(b);
  return b;
};
/** Takes rows out of a finished drawing: a storey too many costs a lot of the sheet, and nobody rides past slowly enough to count them. */
export const without = (w: number, h: number, rows: readonly (readonly [from: number, n: number])[], draw: Draw): readonly [w: number, h: number, draw: Draw] => {
  const gone = rows.reduce((n, r) => n + r[1], 0);
  return [w, h - gone, (b) => {
    const whole = make(w, h, draw);
    let y = 0;
    for (let j = 0; j < h; j++) {
      if (rows.some(([from, n]) => j >= from && j < from + n)) continue;
      b.data.set(whole.data.subarray(j * w * 4, (j + 1) * w * 4), y++ * w * 4);
    }
  }];
};
/** A ramp from one colour. */
export const tone = (c: number, depth = 0.8): Ramp => ramp(c, depth);

export const win = (id: number): number => MAT.window + (id % 32);
export const neon = (group: number): number => MAT.neon + group;
/** Bulbs that run after each other: neon groups from here on go on and off in fours. */
export const CHASE = 16;
export const GLOW = MAT.glow;

/** Daytime glass: shade under the lintel, body, sky, glint. */
export type Glass = readonly [shade: number, body: number, sky: number, glint: number];
export const DEEP: Glass = [0x2c3856, 0x3d5070, 0x567592, 0x86adc0];
export const PALE: Glass = [0x47597a, 0x5c7896, 0x7f9fb6, 0xb0d2da];
export const WARM: Glass = [0x5a4660, 0x7c5a6a, 0xb8806c, 0xf2bc84];
export const LAMP = 0xffd98c;

/** The body of a house: lit at its left end, in the shade at its right one, dark where the next one begins. */
export const wall = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp, edge = 5): void => {
  b.rect(x, y, w, h, r[2]).rect(x, y, 3, h, r[3]);
  b.rect(x + w - edge, y, edge, h, mix(r[2], r[1], 0.6)).vline(x + w - 1, y, h, r[0]);
};

export interface Pane {
  readonly frame: number;
  readonly glass?: Glass;
  /** Rows and columns of the sash. */
  readonly rows?: number;
  readonly cols?: number;
  /** Rounded top. */
  readonly arch?: boolean;
  /** Heavy lintel and sill in this stone. */
  readonly hood?: Ramp;
  /** Curtains or a blind, in this colour. */
  readonly drape?: number;
}

/** A window. All its glass has one number, so that it lights up as a whole. */
export const pane = (b: Bitmap, x: number, y: number, w: number, h: number, id: number, o: Pane): void => {
  const g = o.glass ?? DEEP;
  const rows = o.rows ?? 2;
  const cols = o.cols ?? 1;
  const r = w / 2;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      if (o.arch && j < r && Math.hypot(i + 0.5 - r, j + 0.5 - r) > r) continue;
      const rim = i === 0 || i === w - 1 || j === 0 || j === h - 1 || (o.arch && j < r && Math.hypot(i + 0.5 - r, j + 0.5 - r) > r - 1.2);
      const bar = (rows > 1 && j > 1 && Math.floor((j * rows) / h) !== Math.floor(((j - 1) * rows) / h)) || (cols > 1 && Math.floor((i * cols) / w) !== Math.floor(((i - 1) * cols) / w));
      if (rim || bar) {
        b.px(x + i, y + j, o.frame);
        continue;
      }
      const d = i + j;
      let c: number = j < 3 ? g[0] : d > w * 0.55 && d < w * 0.55 + Math.max(3, w * 0.3) ? g[3] : d < w * 1.3 ? g[2] : g[1];
      if (o.drape !== undefined && (j < h * 0.4 || i < w * 0.22 || i >= w * 0.78)) c = j % 6 === 5 ? mix(o.drape, 0x172038, 0.16) : o.drape;
      b.px(x + i, y + j, c, win(id));
    }
  }
  if (o.hood) {
    b.rect(x - 2, y - 5, w + 4, 4, o.hood[3]).hline(x - 2, y - 5, w + 4, o.hood[4]).hline(x - 2, y - 1, w + 4, o.hood[1]);
    b.rect(x - 2, y + h, w + 4, 3, o.hood[3]).hline(x - 2, y + h + 2, w + 4, o.hood[1]);
  }
};

/** Calls `at` for every cell of a grid of windows. */
export const grid = (x: number, y: number, cols: number, rows: number, dx: number, dy: number, at: (x: number, y: number, n: number, c: number, r: number) => void): void => {
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) at(Math.round(x + c * dx), Math.round(y + r * dy), r * cols + c, c, r);
};

/** A moulding across the front that throws a shadow. */
export const band = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp, shadow = 2): void => {
  b.shade(x, y + h, w, shadow, 0.74);
  b.rect(x, y, w, h, r[2]).rect(x, y, w, Math.max(1, Math.round(h * 0.3)), r[4]);
  if (h > 3) b.rect(x, y + h - Math.max(1, Math.round(h * 0.28)), w, Math.max(1, Math.round(h * 0.28)), r[1]);
};

/** The big cornice on top, on brackets. */
export const cornice = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp, every = 12): void => {
  const top = Math.round(h * 0.34);
  b.shade(x, y + h, w, 5, 0.7);
  b.rect(x, y, w, top, r[3]).hline(x, y, w, r[4]).hline(x, y + 1, w, r[4]).hline(x, y + top - 1, w, r[1]);
  b.rect(x + 2, y + top, w - 4, h - top, mix(r[2], r[1], 0.5));
  for (let i = x + 4; i < x + w - 7; i += every) b.rect(i, y + top, 5, h - top, r[3]).vline(i + 4, y + top, h - top, r[1]).hline(i, y + h - 1, 5, r[1]);
};

/** Lettering made of blocks, `sx` × `sy` pixels each. Wide blocks stay readable at a slant. */
export const say = (b: Bitmap, x: number, y: number, text: string, rgb: number, sx = 1, sy = 1, mat: number = MAT.solid, face: Face = BIG): void => {
  for (const ch of text) {
    const rows = face.glyphs[ch] ?? face.glyphs['?']!;
    rows.forEach((row, j) => [...row].forEach((q, i) => {
      if (q === '#') b.rect(x + i * sx, y + j * sy, sx, sy, rgb, mat);
    }));
    x += (rows[0]!.length + face.gap) * sx;
  }
};
/** The same in the middle of `w` pixels. */
export const sayIn = (b: Bitmap, x: number, w: number, y: number, text: string, rgb: number, sx = 1, sy = 1, mat: number = MAT.solid, face: Face = BIG): void => {
  say(b, x + Math.floor((w - textWidth(face, text) * sx) / 2), y, text, rgb, sx, sy, mat, face);
};
/** One letter under the other. */
export const sayDown = (b: Bitmap, x: number, w: number, y: number, text: string, rgb: number, s: number, step: number, mat: number = MAT.solid): void => {
  [...text].forEach((ch, i) => sayIn(b, x, w, y + i * step, ch, rgb, s, s, mat));
};

/** Bulbs round a sign, running. */
export const bulbs = (b: Bitmap, x: number, y: number, w: number, h: number, c = 0xffe2a0, step = 5, size = 2): void => {
  let n = 0;
  const put = (i: number, j: number): void => {
    b.rect(i, j, size, size, c, neon(CHASE + (n++ % 4)));
  };
  for (let i = 0; i + size <= w; i += step) put(x + i, y);
  for (let j = step; j + size <= h; j += step) put(x + w - size, y + j);
  for (let i = w - size - step; i >= 0; i -= step) put(x + i, y + h - size);
  for (let j = h - size - step; j >= step; j -= step) put(x, y + j);
};

/** Striped canvas over a shop, with its scalloped hem. */
export const awning = (b: Bitmap, x: number, y: number, w: number, h: number, a: Ramp, z: Ramp, stripe = 8): void => {
  for (let i = 0; i < w; i++) {
    const r = Math.floor(i / stripe) % 2 ? z : a;
    const cut = i % stripe === 0 || i % stripe === stripe - 1;
    for (let j = 0; j < h; j++) if (j < h - 1 || !cut) b.px(x + i, y + j, j < 2 ? r[4] : j < h - 5 ? r[3] : r[2]);
  }
  b.shade(x, y + h, w, 4, 0.66);
};

/** A lit shop: warm from inside at every hour, goods in bold heaps along the sill, and somebody behind them. */
export const shop = (b: Bitmap, x: number, y: number, w: number, h: number, seed: number, goods: readonly number[], frame: Ramp, people = 1): void => {
  b.rect(x - 2, y - 2, w + 4, h + 4, frame[1]).hline(x - 2, y - 2, w + 4, frame[3]).hline(x - 2, y + h + 1, w + 4, frame[4]);
  b.rect(x, y, w, h, 0xe9a95c, GLOW).rect(x, y, w, Math.round(h * 0.3), 0xffd58a, GLOW).rect(x, y + h - 9, w, 9, 0x9a5c46, GLOW);
  const rng = new Rng(seed);
  // Lamps and shelves.
  for (let i = 6; i < w - 4; i += 18) b.vline(x + i, y, 4, frame[0]).rect(x + i - 3, y + 4, 7, 3, 0xfff1c4, GLOW);
  for (let i = 0; i < people; i++) {
    const px = x + Math.round(((i + 0.5) * w) / people + rng.range(-5, 5));
    const shirt = rng.pick([0x3f8f94, 0x536785, 0x8c4a49, 0x64865b]);
    const skin = rng.pick([0xe3a877, 0x7a4b3d, 0xf0b08c, 0xa0674a]);
    b.rect(px - 6, y + h - 17, 12, 17, shirt).rect(px - 5, y + h - 19, 10, 2, shirt);
    b.rect(px - 4, y + h - 27, 8, 8, skin).rect(px - 5, y + h - 30, 10, 4, 0x3b2a33).rect(px - 5, y + h - 27, 2, 4, 0x3b2a33);
  }
  for (let i = 1; i < w - 7; i += 8) {
    const c = goods[Math.floor(i / 8) % goods.length]!;
    const t = rng.int(5, 8);
    b.rect(x + i, y + h - t, 7, t, c).hline(x + i, y + h - t, 7, mix(c, 0xfff3d9, 0.45)).vline(x + i + 6, y + h - t, t, mix(c, 0x172038, 0.3));
  }
  // Mullions.
  for (let i = 36; i < w - 12; i += 36) b.rect(x + i, y, 2, h, frame[1]);
};

/** A door with a lit transom. */
export const door = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp, trim: Ramp, lamp = true): void => {
  b.rect(x - 3, y - 3, w + 6, h + 3, trim[2]).rect(x - 3, y - 3, w + 6, 2, trim[4]).vline(x + w + 2, y - 1, h + 1, trim[1]);
  b.rect(x, y, w, h, r[2]).vline(x, y, h, r[0]).hline(x, y, w, r[0]).vline(x + 1, y + 1, h - 1, r[3]);
  if (lamp) b.rect(x + 1, y + 1, w - 2, 5, LAMP, GLOW);
  b.rect(x + 3, y + 9, w - 6, Math.round(h * 0.4), DEEP[1], win(31)).rect(x + 3, y + 9, 2, Math.round(h * 0.4), DEEP[3], win(31));
  b.rect(x + 3, y + 12 + Math.round(h * 0.4), w - 6, Math.max(1, h - 16 - Math.round(h * 0.4)), r[1]).rect(x + w - 4, y + Math.round(h * 0.6), 2, 2, 0xf0c968);
};

/** The wooden barrel on every roof. */
export const tank = (b: Bitmap, x: number, y: number, s = 1): void => {
  const w = Math.round(26 * s);
  const h = Math.round(26 * s);
  const legs = Math.round(16 * s);
  const wood: Ramp = [0x4a3340, 0x6e4a44, 0x93664e, 0xb58560, 0xd8ab7c];
  for (const i of [2, Math.round(w / 2) - 1, w - 4]) b.rect(x + i, y + h + 8 * s, 2, legs, 0x3a3f58);
  b.hline(x + 2, y + h + 8 * s + Math.round(legs / 2), w - 5, 0x3a3f58);
  b.rect(x, y + 8 * s, w, h, wood[2]).rect(x, y + 8 * s, Math.round(w * 0.3), h, wood[3]).rect(x + Math.round(w * 0.72), y + 8 * s, w - Math.round(w * 0.72), h, wood[1]);
  for (const j of [0.2, 0.55, 0.88]) b.hline(x, y + 8 * s + Math.round(h * j), w, wood[0]);
  const roof = Math.round(8 * s);
  for (let j = 0; j < roof; j++) {
    const half = ((j + 1) / roof) * (w / 2 + 2);
    b.hline(Math.round(x + w / 2 - half), y + j, Math.round(half * 2), j === roof - 1 ? 0x3a3f58 : 0x6c5a68).hline(Math.round(x + w / 2 - half), y + j, Math.round(half * 0.8), 0x8f7a80);
  }
};

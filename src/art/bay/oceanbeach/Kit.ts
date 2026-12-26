import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { DEEP, glass } from '../../BlockArt.ts';
import { C, R, ramp, type Ramp } from '../../Palette.ts';

/** Every house in the avenues has the same width: four of them fill one stretch of the street. */
export const LOT_W = 72;
/** From the pavement to the floor of the upper storey, and on to the edge of the roof. */
export const STOREY = 46;
export const EAVES = 90;

export const CREAM: Ramp = [0x9a8c92, 0xcbbcab, 0xf2e6cb, 0xf9efd8, 0xfff8e6];
export const TILE: Ramp = [0x7d3b3c, 0xa84d3f, 0xcf6a4b, 0xe28a62, 0xf4b184];
export const SHINGLE: Ramp = [0x4a3540, 0x67484a, 0x87604f, 0xa67c60, 0xc79f7a];
export const RAIL: Ramp = [0x1f2742, 0x2b3553, 0x3d4a6b, 0x5a6b8c, 0x8b9db6];
export const STEEL_BLUE: Ramp = [0x3d5568, 0x54758a, 0x7198a8, 0x97bac2, 0xc6dcda];

/** The colours of the avenues, a little stronger than sugar: the morning haze takes its share. */
export const PAINT = {
  foam: 0x7cc3a6, apricot: 0xf0a06c, lemon: 0xf0cf68, sky: 0x7fb4da, coral: 0xe88474, sand: 0xdfc18e, lilac: 0xb39ccb, white: 0xf0e4cd,
} as const;

/** The pastel walls keep a warm shade; navy alone would make them look wet. */
export const stucco = (c: number): Ramp => {
  const r = ramp(c);
  return [mix(c, 0x3a3050, 0.55), mix(c, 0x5a4468, 0.27), c, mix(c, 0xfff0cf, 0.32), mix(c, 0xfff6e0, 0.62)].map((v, i) => (i === 2 ? r[2] : v)) as unknown as Ramp;
};

export const DOORS: readonly Ramp[] = [R.teal, ramp(0xc4553f), ramp(0x4f6f9c), ramp(0x8a5a44), ramp(0xd9a13c)];

export type Shape = (i: number, j: number) => boolean;
type Kind = 'round' | 'low' | 'point' | 'step' | 'flat';

/** Whether a pixel lies in an opening of this size. */
export const opening = (kind: Kind, w: number, h: number): Shape => {
  const m = w / 2;
  if (kind === 'round') return (i, j) => i >= 0 && i < w && j < h && (j >= m || Math.hypot(i + 0.5 - m, j + 0.5 - m) <= m);
  if (kind === 'low') return (i, j) => i >= 0 && i < w && j < h && (j >= 0) && (j >= m * 0.45 || ((i + 0.5 - m) / m) ** 2 + ((j + 0.5 - m * 0.45) / (m * 0.45)) ** 2 <= 1);
  if (kind === 'point') return (i, j) => i >= 0 && i < w && j >= 0 && j < h && Math.abs(i + 0.5 - m) <= m * Math.min(1, ((j + 1) / (w * 0.62)) ** 0.62);
  if (kind === 'step') return (i, j) => j >= 0 && j < h && Math.abs(i + 0.5 - m) < m - (j < 3 ? 6 : j < 6 ? 3 : 0);
  return (i, j) => i >= 0 && i < w && j >= 0 && j < h;
};

/** Paints a picture of its own size through an opening, with a frame of `rim` pixels around it. */
export const through = (b: Bitmap, x: number, y: number, w: number, h: number, kind: Kind, trim: Ramp, rim: number, draw: (t: Bitmap) => void): void => {
  const t = new Bitmap(w, h);
  draw(t);
  const outer = opening(kind, w + rim * 2, h + rim);
  const inner = opening(kind, w, h);
  if (rim) {
    for (let j = 0; j < h + rim; j++) {
      for (let i = 0; i < w + rim * 2; i++) {
        if (outer(i, j)) b.px(x - rim + i, y - rim + j, i < rim || (j < rim + 2 && i < w * 0.6) ? trim[4] : i >= w + rim - 1 ? trim[1] : trim[2]);
      }
    }
  }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inner(i, j)) b.px(x + i, y + j, t.get(i, j), t.mat(i, j));
};

/** Glass behind bars, `cols` × `rows`; the last bar is thicker where a sash meets the other. */
export const panes = (t: Bitmap, cols: number, rows: number, bar: number, id: number, g = DEEP): void => {
  glass(t, 0, 0, t.w, t.h, id, g, 0, 0, 9);
  for (let c = 1; c < cols; c++) t.vline(Math.round((c * t.w) / cols), 0, t.h, bar);
  for (let r = 1; r < rows; r++) t.hline(0, Math.round((r * t.h) / rows), t.w, bar);
};

/** The box every one of them is: wall, light from the left, a strip along the pavement. */
export const box = (b: Bitmap, r: Ramp, top: number): void => {
  b.rect(0, top, b.w, b.h - top, r[2]);
  b.rect(0, top, 2, b.h - top, r[3]).rect(b.w - 3, top, 3, b.h - top, mix(r[2], r[1], 0.6));
  b.rect(0, b.h - 5, b.w, 5, r[1]).hline(0, b.h - 6, b.w, mix(r[2], r[1], 0.5));
};

/** The line between garage and parlour, with its shadow. */
export const belt = (b: Bitmap, y: number, t: Ramp, r: Ramp, h = 3): void => {
  b.rect(0, y, b.w, h, t[2]).hline(0, y, b.w, t[4]).hline(0, y + h - 1, b.w, t[1]).hline(0, y + h, b.w, r[1]);
};

/** A garage door: four panels wide, with a row of small windows if the owner has a workshop. */
export const garage = (b: Bitmap, x: number, w: number, d: Ramp, wall: Ramp, kind: 'panes' | 'planks' | 'ribs' | 'arch' = 'panes', h = 33): void => {
  const y = b.h - h;
  b.rect(x - 2, y - 3, w + 4, h + 3, wall[1]).hline(x - 2, y - 3, w + 4, wall[0]).rect(x - 2, y - 2, w + 4, 2, mix(wall[1], wall[0], 0.5));
  b.rect(x, y, w, h, d[2]).hline(x, y, w, d[1]).vline(x, y, h, d[1]);
  if (kind === 'ribs') {
    for (let j = y + 4; j < b.h - 2; j += 5) b.hline(x + 1, j, w - 1, d[1]).hline(x + 1, j + 1, w - 1, d[3]);
  } else if (kind === 'planks') {
    for (let i = x + 4; i < x + w; i += 5) b.vline(i, y + 1, h - 1, d[1]).vline(i + 1, y + 1, h - 1, d[3]);
    b.hline(x + 1, y + 9, w - 1, d[1]).hline(x + 1, b.h - 9, w - 1, d[1]);
    for (const i of [x + 1, x + w - 8]) b.rect(i, y + 7, 7, 1, RAIL[1]).rect(i, b.h - 11, 7, 1, RAIL[1]);
  } else {
    const n = 4;
    const step = (w - 1) / n;
    for (let c = 0; c < n; c++) {
      const px = Math.round(x + 1 + c * step);
      const pw = Math.round(x + 1 + (c + 1) * step) - px - 1;
      if (kind === 'arch' && c < n) b.rect(px + 1, y + 3, pw - 2, 6, 0x5d7b96, MAT.window + 7).hline(px + 1, y + 3, pw - 2, d[1]).rect(px + 1, y + 3, 1, 1, d[2]).rect(px + pw - 2, y + 3, 1, 1, d[2]);
      else b.rect(px + 1, y + 3, pw - 2, 5, 0x5d7b96, MAT.window + 7).hline(px + 1, y + 3, pw - 2, 0x8bb1c3, MAT.window + 7);
      for (const j of [11, 21]) b.rect(px, y + j, pw, 9, d[2]).hline(px, y + j, pw, d[1]).vline(px, y + j, 9, d[1]).hline(px + 1, y + j + 8, pw - 1, d[4]).vline(px + pw - 1, y + j + 1, 8, d[3]);
    }
  }
  b.rect(x + (w >> 1) - 2, b.h - 6, 4, 1, d[0]);
  b.hline(x - 2, b.h - 1, w + 4, 0xb9b0b0);
};

/** The way in: stairs that climb through a tunnel to a front door nobody sees from the street. */
export const tunnel = (b: Bitmap, x: number, w: number, h: number, kind: Kind, wall: Ramp, trim: Ramp, door: Ramp, rim = 2): void => {
  const y = b.h - h;
  through(b, x, y, w, h, kind, trim, rim, (t) => {
    const deep = mix(wall[0], C.navy, 0.45);
    t.rect(0, 0, w, h, deep);
    t.rect(0, 0, 2, h, mix(wall[0], C.navy, 0.15));
    t.rect(w - 2, 0, 2, h, mix(wall[1], wall[0], 0.35));
    // The door at the top of the stairs, in the light of a small lamp.
    const dw = w - 8;
    t.rect(4, 9, dw, h - 24, door[1]).vline(4, 9, h - 24, door[2]).hline(4, 9, dw, door[0]);
    t.rect(6, 12, dw - 4, 5, 0xffd68c, MAT.window + 3);
    t.rect((w >> 1) - 1, 5, 2, 2, 0xffe2a0, MAT.glow);
    for (let k = 0; k < 6; k++) {
      const sy = h - 3 - k * 3;
      const inset = Math.floor(k / 2);
      const c = mix(CREAM[2], deep, k * 0.12);
      t.hline(inset, sy, w - inset * 2, c).rect(inset, sy + 1, w - inset * 2, 2, mix(CREAM[1], deep, 0.35 + k * 0.1));
    }
  });
};

/** Barrel tiles seen from the front: round backs in columns, one row over the other. */
export const tiles = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp = TILE): void => {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const u = i % 4;
      const row = j % 5;
      b.px(x + i, y + j, row === 4 ? (u === 3 ? r[0] : r[1]) : u === 0 ? r[4 - (row > 1 ? 1 : 0)]! : u === 1 ? r[3] : u === 2 ? r[2] : r[1]);
    }
  }
};

/** Wrought iron in front of a window. */
export const balcony = (b: Bitmap, x: number, y: number, w: number, h: number): void => {
  for (let i = 1; i < w - 1; i += 3) {
    b.vline(x + i, y + 1, h - 2, RAIL[1]);
  }
  b.hline(x, y, w, RAIL[3]).hline(x, y + 1, w, RAIL[1]).hline(x, y + h - 2, w, RAIL[2]).hline(x + 1, y + h - 1, w - 2, RAIL[0]);
};

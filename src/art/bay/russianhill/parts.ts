import { DEEP, ROOM, curtains, flecks, glass, shade as roller, type Glass } from '../../BlockArt.ts';
import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { C, R, type Ramp } from '../../Palette.ts';
import type { House } from '../Pack.ts';

/** What the houses of Russian Hill are put together from: bay windows, stairs, garages, portals and proud cornices. */

/** Painted wood: shadow, shade, wall, light, edge. Shade goes to mauve, so that a pastel stays a colour. */
export const paint = (c: number): Ramp => [mix(c, 0x3a3862, 0.6), mix(c, 0x5a4c80, 0.34), c, mix(c, C.cream, 0.32), mix(c, C.paper, 0.64)];

export const WHITE: Ramp = [0x86809c, 0xbfb2b8, 0xf0e4cd, 0xf9eed7, 0xfffaea];
export const SLATE: Ramp = [0x353b5c, 0x4a5376, 0x65708f, 0x828da6, 0xaab3c0];
export const TILE: Ramp = [0x7a3f46, 0xa9564a, 0xd17853, 0xe3966c, 0xf6bf94];
export const GILT: Ramp = [0x7a5a45, 0xb98a45, 0xe0b34a, 0xf0c968, 0xffe9ab];
export const STEP: Ramp = [0x7c7690, 0xaaa0a8, 0xd2c4b8, 0xe4d7c6, 0xf6ead6];
export const IRON: Ramp = [0x1d2440, 0x262e4b, 0x323d5c, 0x4b5a80, 0x7486a6];
export const LEAF: Ramp = [0x33525a, 0x4a7058, 0x64865b, 0x86a869, 0xb4cd8c];

export const PINE: Ramp = [0x2c4a4c, 0x43705f, 0x5f9070, 0x82ae85, 0xb9d3a6];

/** One coat of paint for a whole house. */
export interface Coat {
  wall: Ramp;
  trim: Ramp;
  /** Panels, shingles, the fields between the brackets. */
  accent: Ramp;
  /** The sashes, darker than anything around them. */
  sash: number;
  door: Ramp;
}

const coat = (wall: number, accent: number, sash: number, door: number, trim: Ramp = WHITE): Coat => ({ wall: paint(wall), trim, accent: paint(accent), sash, door: paint(door) });

export const COATS = {
  butter: coat(0xf0c66e, 0xd99a52, 0x46587a, 0x2f6a72),
  sage: coat(0x9dbb8a, 0x6f9674, 0x3c5a5c, 0xb5503f),
  pink: coat(0xeba394, 0xc9727a, 0x5a4a6c, 0x3a5a86),
  blue: coat(0x86b0d2, 0x5c86b4, 0x374e78, 0xd9a03e),
  lavender: coat(0xb2a0d2, 0x8872b0, 0x4c4678, 0x7c3c5c),
  cream: coat(0xf0d9ac, 0xc9a878, 0x4a5a72, 0x9c4a3e),
  mint: coat(0x8ecab4, 0x58a094, 0x34606a, 0xc2563f),
  coral: coat(0xe58a68, 0xb95c50, 0x5a3f58, 0x31606c),
  teal: coat(0x5f9fa6, 0x417a88, 0x2c4a60, 0xe0b04c),
  chalk: coat(0xe9dcc4, 0x8aa3b4, 0x46587a, 0xb5503f),
  rose: coat(0xd98a8e, 0xa95c70, 0x54405e, 0x35706c),
  dusk: coat(0x8fa0bc, 0x66789c, 0x374466, 0xd9a03e),
  /** Shingles that were never painted, with white or with green woodwork. */
  cedar: coat(0xb08562, 0x8c6350, 0x3a5a62, 0x35706c),
  bark: coat(0x9a8272, 0x77625e, 0x5b3c44, 0xc2563f, PINE),
  brick: coat(0xbd6a52, 0x97504a, 0x35505a, 0x35706c),
  clinker: coat(0xa05e56, 0x7d4a50, 0x3c4a62, 0xe0b04c),
} as const satisfies Record<string, Coat>;

/** A sash window without its casing: two panes, the lower one set back. */
export const pane2 = (b: Bitmap, x: number, y: number, w: number, h: number, id: number, frame: number, g: Glass = DEEP): void => {
  b.rect(x, y, w, h, frame);
  const half = (h - 3) >> 1;
  glass(b, x + 1, y + 1, w - 2, half, id, g, x + 1, y + 1, 5);
  glass(b, x + 1, y + 2 + half, w - 2, h - 3 - half, id, g, x + 1, y + 1, 5);
};

export type Dress = 'bare' | 'drapes' | 'shade' | 'dark';

/** Curtains or a roller shade behind the upper sash. */
const dress = (b: Bitmap, x: number, y: number, w: number, h: number, d: Dress): void => {
  if (d === 'drapes') curtains(b, x + 1, y + 1, w - 2, h - 2, 0xf3e2c6, 0xd9bfa8);
  if (d === 'shade') roller(b, x + 1, y + 1, w - 2, Math.round(h * 0.4), 0xeed9b4, 0xc9a98c);
};

export type Hood = 'flat' | 'peak' | 'arch' | 'none';

/** A window in the flat of the wall, with casing, sill and a hood over it. `x, y, w, h` is the sash. */
export const casement = (b: Bitmap, x: number, y: number, w: number, h: number, id: number, c: Coat, hood: Hood = 'flat', d: Dress = 'bare'): void => {
  const t = c.trim;
  b.rect(x - 2, y - 2, w + 4, h + 4, t[2]).vline(x - 2, y - 2, h + 4, t[4]).vline(x + w + 1, y - 1, h + 3, t[1]);
  b.vline(x + w + 2, y, h + 3, c.wall[1]);
  pane2(b, x, y, w, h, id, c.sash);
  dress(b, x, y, w, h, d);
  b.rect(x - 3, y + h + 1, w + 6, 2, t[3]).hline(x - 3, y + h + 1, w + 6, t[4]).hline(x - 3, y + h + 3, w + 6, c.wall[1]);
  if (hood === 'flat') {
    b.rect(x - 3, y - 5, w + 6, 3, t[2]).hline(x - 3, y - 5, w + 6, t[4]).hline(x - 3, y - 3, w + 6, t[1]);
  } else if (hood === 'peak') {
    const m = x + w / 2;
    b.poly([[x - 4, y - 2], [m, y - 8], [x + w + 4, y - 2]], t[2]).poly([[x, y - 3], [m, y - 6], [x + w, y - 3]], c.accent[2]);
    b.line(x - 4, y - 3, Math.floor(m) - 1, y - 8, t[4]).hline(x - 4, y - 2, w + 8, t[1]);
  } else if (hood === 'arch') {
    b.oval(x + w / 2, y - 1, w / 2 + 3, 5, t[2]).oval(x + w / 2, y, w / 2, 3.5, c.accent[2]);
    b.rect(x - 2, y - 1, w + 4, 1, t[1]);
  }
};

/** Three faces of an angled bay, or the turn of a round one: how far a column faces the light, 0 (dark) to 4. */
type Turn = (i: number, w: number) => number;
const angled = (side: number): Turn => (i, w) => (i < side ? 3 : i >= w - side ? 1 : 2);
const round: Turn = (i, w) => {
  const t = (i + 0.5) / w;
  return t < 0.08 ? 2 : t < 0.36 ? 3 : t < 0.66 ? 2 : t < 0.9 ? 1 : 0.5;
};
const tone = (r: Ramp, k: number): number => (k % 1 ? mix(r[Math.floor(k)]!, r[Math.ceil(k)]!, 0.6) : r[k]!);

export interface BayWindow {
  x: number;
  /** Top row of its highest storey. */
  y: number;
  w: number;
  floors: number;
  /** Height of a storey. */
  h?: number;
  /** Width of the slanting sides; a round bay has none. */
  side?: number;
  round?: boolean;
  /** First window id. */
  id?: number;
  dress?: readonly Dress[];
  /** Two windows side by side in the face. */
  twin?: boolean;
}

/**
 * A bay window running up a house. The left side catches the sun and the right one lies in shade, which is all that
 * makes it stand out; bands of trim go round it at every floor.
 */
export const bay = (b: Bitmap, c: Coat, o: BayWindow): void => {
  const { x, y, w, floors } = o;
  const h = o.h ?? 36;
  const side = o.side ?? 7;
  const turn = o.round ? round : angled(side);
  const bottom = y + floors * h;
  // It throws its shade on the wall next to it.
  b.shade(x + w, y + 2, 3, bottom - y, 0.8);
  // The middle of a round one hangs a pixel lower, as seen from the street.
  const sag = (i: number): number => (o.round ? (i > w * 0.2 && i < w * 0.8 ? 1 : 0) : i >= side && i < w - side ? 1 : 0);
  const band = (yy: number, n: number, r: Ramp): void => {
    for (let i = 0; i < w; i++) {
      const k = turn(i, w);
      for (let j = 0; j < n; j++) b.px(x + i, yy + j + sag(i), j === 0 ? tone(r, Math.min(4, k + 1.4)) : j === n - 1 ? tone(r, Math.max(0, k - 1)) : tone(r, k));
    }
  };
  for (let f = 0; f < floors; f++) {
    const t = y + f * h;
    for (let i = 0; i < w; i++) b.vline(x + i, t, h + 1, tone(c.wall, turn(i, w)));
    const id = (o.id ?? 0) + f;
    const top = t + 6;
    const tall = h - 15;
    // Sill and the panels under it.
    const wins: [number, number, number][] = [];
    if (o.round) {
      const a = Math.round(w * 0.05);
      const s = Math.round(w * 0.2);
      wins.push([a, s, 0], [a + s + 2, w - 2 * (a + s + 2), 1], [w - a - s, s, 2]);
    } else {
      wins.push([1, side - 2, 0]);
      const face = w - 2 * side;
      if (o.twin) {
        const one = (face - 5) >> 1;
        wins.push([side + 2, one, 1], [w - side - 2 - one, one, 1]);
      } else wins.push([side + 2, face - 4, 1]);
      wins.push([w - side + 1, side - 2, 2]);
    }
    for (const [dx, ww, where] of wins) {
      const k = where === 0 ? 3 : where === 1 ? 2 : 1;
      const dy = where === 1 ? 1 : 0;
      b.rect(x + dx - 1, top - 1 + dy, ww + 2, tall + 2, c.trim[k]!);
      if (where === 1) b.vline(x + dx - 1, top - 1 + dy, tall + 2, c.trim[4]).vline(x + dx + ww, top + dy, tall + 1, c.trim[1]);
      pane2(b, x + dx, top + dy, ww, tall, id, where === 2 ? mix(c.sash, C.navy, 0.3) : c.sash, where === 2 ? ROOM : DEEP);
      if (where === 1) dress(b, x + dx, top + dy, ww, tall, o.dress?.[f % o.dress.length] ?? 'bare');
      // A sunk panel under each window.
      const py = t + h - 6 + dy;
      if (ww > 3) b.rect(x + dx, py, ww, 4, c.accent[k]!).hline(x + dx, py, ww, c.accent[Math.max(0, k - 1)]!);
    }
    band(t + h - 9, 2, c.trim);
    band(t, 3, c.trim);
  }
  // Its foot tapers back into the wall.
  band(bottom, 3, c.trim);
  for (let j = 0; j < 4; j++) {
    const cut = 2 + j * 2;
    for (let i = cut; i < w - cut; i++) b.px(x + i, bottom + 4 + j, tone(c.wall, i < w * 0.3 ? 2 : i < w * 0.7 ? 1.5 : 1));
  }
};

/** A cornice that stands out over the street: cap, dentils, frieze and brackets. Its full height is `h`, 11 or more. */
export const cornice = (b: Bitmap, x: number, y: number, w: number, h: number, c: Coat, every = 9): void => {
  const t = c.trim;
  b.rect(x, y, w, 4, t[2]).hline(x, y, w, t[4]).hline(x, y + 1, w, t[3]).hline(x, y + 3, w, t[1]);
  for (let i = 0; i < w; i++) b.rect(x + i, y + 4, 1, 1, i % 3 === 2 ? c.accent[0] : t[2]).px(x + i, y + 5, i % 3 === 2 ? c.accent[0] : t[1]);
  b.rect(x, y + 6, w, h - 8, c.accent[2]).hline(x, y + 6, w, c.accent[1]);
  const n = Math.max(2, Math.round((w - 4) / every));
  for (let k = 0; k <= n; k++) {
    const bx = x + Math.round((k * (w - 4)) / n);
    b.rect(bx, y + 4, 4, h - 6, t[2]).vline(bx, y + 4, h - 6, t[4]).vline(bx + 3, y + 5, h - 7, t[1]).rect(bx + 1, y + h - 3, 1, 1, t[1]).px(bx + 2, y + h - 3, t[1]);
  }
  b.hline(x, y + h - 2, w, t[3]).hline(x, y + h - 1, w, t[1]).hline(x, y + h, w, c.wall[1]);
};

/** Wall of narrow boards: a line here and there is enough. */
export const boards = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp): void => {
  b.rect(x, y, w, h, r[2]);
  const line = mix(r[2], r[1], 0.34);
  for (let j = 3; j < h; j += 4) b.hline(x, y + j, w, line);
};

/** Garage door between two posts: four rows of panels, the top one glazed. */
export const garage = (b: Bitmap, x: number, y: number, w: number, h: number, c: Coat, id: number): void => {
  const r = c.trim;
  b.rect(x - 2, y - 2, w + 4, h + 2, r[2]).hline(x - 2, y - 2, w + 4, r[4]).vline(x - 2, y - 2, h + 2, r[4]).vline(x + w + 1, y - 1, h + 1, r[1]);
  b.rect(x, y, w, h, c.accent[2]).hline(x, y, w, c.accent[0]).hline(x, y + 1, w, c.accent[1]);
  const n = Math.max(3, Math.round(w / 8));
  for (let k = 0; k < n; k++) {
    const px = x + 1 + Math.round((k * (w - 1)) / n);
    const pw = x + 1 + Math.round(((k + 1) * (w - 1)) / n) - px - 1;
    glass(b, px, y + 3, pw, 4, id, ROOM);
    for (let j = 9; j + 4 < h; j += 6) b.rect(px, y + j, pw, 4, mix(c.accent[2], c.accent[1], 0.5)).hline(px, y + j, pw, c.accent[1]).hline(px, y + j + 4, pw, c.accent[3]);
  }
  b.hline(x, y + h - 1, w, c.accent[0]);
};

/** A front door with a pane of glass and two panels. `y` is the threshold. */
export const door = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp, id: number): void => {
  const t = y - h;
  b.rect(x, t, w, h, r[0]).rect(x + 1, t + 1, w - 2, h - 1, r[2]).vline(x + 1, t + 1, h - 1, r[3]).vline(x + w - 2, t + 1, h - 1, r[1]);
  glass(b, x + 3, t + 3, w - 6, 9, id, DEEP);
  b.rect(x + 3, t + 15, w - 6, h - 18, r[1]).hline(x + 3, y - 4, w - 6, r[3]);
  b.rect(x + w - 4, t + 13, 1, 2, GILT[4]);
};

/** A straight flight up to the front door, two pixels a step, between solid balustrades. Its foot stands at `y`. */
export const flight = (b: Bitmap, x: number, y: number, w: number, n: number, c: Coat): void => {
  for (let k = 0; k < n; k++) b.hline(x, y - 2 * (k + 1), w, k % 3 === 2 ? STEP[4] : STEP[3]).hline(x, y - 2 * k - 1, w, STEP[1]);
  // A soft shade under the left balustrade, where the morning does not reach.
  for (let k = 0; k < n; k++) b.hline(x, y - 2 * (k + 1), 2, STEP[2]).hline(x, y - 2 * k - 1, 2, STEP[0]);
  for (const [cx, r] of [[x - 3, c.wall[3]], [x + w, c.wall[1]]] as const) {
    b.rect(cx, y - 2 * n + 1, 3, 2 * n - 1, r);
    b.rect(cx, y - 2 * n - 6, 3, 7, c.trim[2]).vline(cx, y - 2 * n - 6, 7, c.trim[4]).hline(cx, y - 2 * n - 7, 3, c.trim[4]);
    b.rect(cx, y - 11, 3, 11, c.trim[2]).vline(cx, y - 11, 11, c.trim[4]).vline(cx + 2, y - 10, 10, c.trim[1]).hline(cx, y - 12, 3, c.trim[4]).px(cx + 1, y - 13, c.trim[3]);
    b.vline(cx + 1, y - 2 * n + 1, 2 * n - 12, c.trim[3]);
  }
};

/** The way in: two slim columns, a deep porch, the door in its shade, a light over it. `x` is the left edge of the door, `y` the threshold. */
export const porch = (b: Bitmap, x: number, y: number, w: number, c: Coat, id: number, top: 'peak' | 'flat' = 'flat'): void => {
  const t = c.trim;
  const h = 27;
  b.rect(x - 3, y - h - 5, w + 6, h + 5, c.wall[0]);
  glass(b, x + 1, y - h - 3, w - 2, 3, id, DEEP);
  door(b, x, y, w, h, c.door, id);
  for (const cx of [x - 4, x + w + 1]) {
    b.rect(cx, y - h - 5, 3, h + 5, t[2]).vline(cx, y - h - 5, h + 5, t[4]).vline(cx + 2, y - h - 5, h + 5, t[1]);
    b.hline(cx, y - 1, 3, t[3]).hline(cx, y - h - 4, 3, t[1]);
  }
  const e = y - h - 10;
  b.rect(x - 5, e, w + 10, 5, t[2]).hline(x - 5, e, w + 10, t[4]).hline(x - 5, e + 4, w + 10, t[1]);
  for (let i = x - 4; i < x + w + 4; i += 3) b.px(i, e + 3, c.accent[1]);
  if (top === 'peak') {
    const m = x + w / 2;
    b.poly([[x - 6, e], [m, e - 7], [x + w + 6, e]], t[2]).poly([[x - 1, e - 1], [m, e - 5], [x + w + 1, e - 1]], c.accent[2]).line(x - 6, e - 1, Math.floor(m) - 1, e - 7, t[4]);
  }
  b.hline(x + (w >> 1) - 1, y - h - 1, 2, 0xffe2a0, MAT.glow);
};

/** Geraniums on a sill. */
export const flowers = (b: Bitmap, x: number, y: number, w: number, bloom: number, box = 0xb5654c): void => {
  b.rect(x, y, w, 4, box).hline(x, y, w, mix(box, C.paper, 0.4)).hline(x, y + 3, w, mix(box, C.navy, 0.35));
  for (let i = 0; i < w; i++) {
    b.rect(x + i, y - 1, 1, 1, i % 3 ? LEAF[2] : LEAF[1]).px(x + i, y - 2, (i * 5) % 7 < 4 ? LEAF[3] : LEAF[2]);
    if (i % 4 === 1) b.rect(x + i, y - 4 + ((i >> 2) % 2), 2, 2, bloom).px(x + i, y - 4 + ((i >> 2) % 2), mix(bloom, C.paper, 0.5));
    if (i % 5 === 3) b.px(x + i, y + 1, LEAF[3]);
  }
};

/** A round shrub in a tub or a bed. */
export const shrub = (b: Bitmap, cx: number, foot: number, rx: number, ry: number, bloom = -1, r: Ramp = LEAF): void => {
  b.oval(cx, foot - ry, rx, ry, r[1]).oval(cx - 0.6, foot - ry - 0.8, rx - 0.8, ry - 1, r[2]).oval(cx - rx * 0.28, foot - ry * 1.36, rx * 0.55, ry * 0.45, r[3]);
  if (bloom < 0) return;
  for (let k = 0; k < rx * ry * 0.34; k++) {
    const a = k * 2.4;
    const d = Math.sqrt((k + 0.5) / (rx * ry * 0.34)) * 0.82;
    const px = Math.floor(cx + Math.cos(a) * d * rx);
    const py = Math.floor(foot - ry + Math.sin(a) * d * ry);
    b.rect(px, py, 2, 2, k % 3 ? bloom : mix(bloom, C.navy, 0.2)).px(px, py, mix(bloom, C.paper, 0.45));
  }
};

/** Rows of roof slates in a shape that is already there: only pixels of the colour `on` are touched. */
export const slates = (b: Bitmap, x: number, y: number, w: number, h: number, on: number, line: number, light: number): void => {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      if (b.get(x + i, y + j) !== on) continue;
      if (j % 4 === 3) b.px(x + i, y + j, line);
      else if ((i + (j >> 2) * 3) % 6 === 0 && j % 4 === 2) b.px(x + i, y + j, line);
      else if (j % 4 === 0 && (i + (j >> 2) * 5) % 11 < 3) b.px(x + i, y + j, light);
    }
  }
};

// ------------------------------------------------------------------------------------- a whole house of them

/** A house and the coats it comes in. */
export const house = (w: number, h: number, eaves: number, coats: readonly Coat[], draw: (b: Bitmap, c: Coat, k: number) => void): House => ({
  w, h, eaves, walls: coats.map((c) => c.wall[2]), draw: (b, k) => draw(b, coats[k]!, k),
});

/** The side walls of a house: the left edge catches the light, the right one lies in shade. */
export const box = (b: Bitmap, x: number, y: number, w: number, h: number, c: Coat): void => {
  boards(b, x, y, w, h, c.wall);
  b.vline(x, y, h, c.trim[3]).vline(x + 1, y, h, c.trim[2]).vline(x + w - 2, y, h, c.trim[2]).vline(x + w - 1, y, h, c.trim[1]);
};

/** The plinth a house stands on. */
export const foot = (b: Bitmap, c: Coat, h = 3): void => {
  b.rect(0, b.h - h, b.w, h, mix(c.wall[1], c.wall[0], 0.4)).hline(0, b.h - h, b.w, c.wall[3]);
};

/** A plain wall of plaster, lit on its left edge. */
export const plaster = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp): void => {
  b.rect(x, y, w, h, r[2]).vline(x, y, h, r[4]).vline(x + 1, y, h, r[3]).vline(x + w - 1, y, h, r[1]);
};

/** A brick wall: a few that came out of the kiln darker or paler, no grid. */
export const bricks = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp, seed: number): void => {
  b.rect(x, y, w, h, r[2]);
  flecks(b, seed, Math.round((w * h) / 130), r, x + 1, y + 2, x + w - 1, y + h - 1);
  b.vline(x, y, h, r[4]).vline(x + w - 1, y, h, r[1]);
};

/** A wall of shingles. */
export const shingled = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp): void => {
  b.rect(x, y, w, h, r[2]);
  slates(b, x, y, w, h, r[2], mix(r[2], r[1], 0.6), mix(r[2], r[3], 0.7));
  b.vline(x, y, h, r[4]).vline(x + w - 1, y, h, r[1]);
};

/** Cut stone in even courses, for ground floors and garden walls. */
export const masonry = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp = STEP): void => {
  b.rect(x, y, w, h, mix(r[2], r[1], 0.25)).hline(x, y, w, r[4]);
  for (let j = 0, row = 0; j < h; j += 6, row++) {
    b.hline(x, y + j + 5, w, r[1]);
    for (let i = (row % 2) * 7 + 5; i < w; i += 14) b.vline(x + i, y + j + 1, 4, r[1]);
  }
  b.vline(x, y, h, r[3]).vline(x + w - 1, y, h, r[1]);
};

/** A roof seen from the street, covered with slates. */
export const slope = (b: Bitmap, points: readonly (readonly [number, number])[], r: Ramp = SLATE): void => {
  b.poly(points, r[2]);
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x, y] = [Math.floor(Math.min(...xs)), Math.floor(Math.min(...ys))];
  slates(b, x, y, Math.ceil(Math.max(...xs)) - x + 1, Math.ceil(Math.max(...ys)) - y + 1, r[2], r[1], r[3]);
};

/** The boards along a gable from its eaves on the left over the ridge to those on the right: lit on this side, half in shade beyond. */
export const verge = (b: Bitmap, x0: number, y0: number, xm: number, ym: number, x1: number, y1: number, t: Ramp): void => {
  for (const [d, r] of [[0, 4], [1, 3], [2, 2], [3, 1]] as const) {
    b.line(x0, y0 + d, xm - 1, ym + d, t[r]!);
    b.line(xm, ym + d, x1, y1 + d, t[Math.max(1, r - 1)]!);
  }
};

/** Barrel tiles along the edge of a roof, as deep as `h`. */
export const eavesTiles = (b: Bitmap, x: number, y: number, w: number, h: number): void => {
  for (let i = 0; i < w; i++) {
    const k = i % 5;
    const r = TILE[k === 0 ? 1 : k === 1 ? 4 : k === 2 ? 3 : k === 3 ? 2 : 1]!;
    b.vline(x + i, y + (k ? 0 : 1), k ? h : h - 1, r);
    for (let j = 4; j < h - 1; j += 5) b.px(x + i, y + j, mix(r, TILE[0], 0.35));
  }
  b.hline(x, y + h, w, TILE[0]);
};

/** A hipped roof of tiles: `cut` pixels narrower at its ridge on either side. */
export const hipTiles = (b: Bitmap, x: number, y: number, w: number, h: number, cut: number): void => {
  for (let j = 0; j < h; j += 5) {
    const n = Math.round(cut * (1 - (j + 5) / h));
    eavesTiles(b, x + Math.max(0, n), y + j, w - 2 * Math.max(0, n), Math.min(5, h - j));
  }
};

/** An opening with a round head, `rim` pixels of trim around it. `x, y, w, h` is the opening. */
export const archway = (b: Bitmap, x: number, y: number, w: number, h: number, t: Ramp, fill: number | Bitmap, rim = 2): void => {
  const top = (i: number, r: number): number => Math.round(r - Math.sqrt(Math.max(0, r * r - (i + 0.5 - r) ** 2)));
  const wide = w + rim * 2;
  for (let i = 0; i < wide; i++) {
    const a = top(i, wide / 2);
    b.vline(x - rim + i, y - rim + a, h + rim - a, i === 0 ? t[4] : i === wide - 1 ? t[1] : t[2]);
    if (rim) b.rect(x - rim + i, y - rim + a, 1, 1, i < wide * 0.7 ? t[4] : t[3]);
  }
  for (let i = 0; i < w; i++) {
    const a = top(i, w / 2);
    if (typeof fill === 'number') b.vline(x + i, y + a, h - a, fill);
    else for (let j = a; j < h; j++) b.px(x + i, y + j, fill.get(i, j), fill.mat(i, j));
  }
};

/** A window with a round head. */
export const roundWindow = (b: Bitmap, x: number, y: number, w: number, h: number, id: number, c: Coat, d: Dress = 'bare'): void => {
  const t = new Bitmap(w, h);
  pane2(t, 0, 0, w, h, id, c.sash);
  dress(t, 0, 0, w, h, d);
  for (let i = 0; i < w; i++) t.rect(i, Math.round(w / 2 - Math.sqrt(Math.max(0, (w * w) / 4 - (i + 0.5 - w / 2) ** 2))), 1, 1, c.sash);
  archway(b, x, y, w, h, c.trim, t);
  b.rect(x - 3, y + h, w + 6, 2, c.trim[3]).hline(x - 3, y + h, w + 6, c.trim[4]).hline(x - 3, y + h + 2, w + 6, c.wall[1]);
};

/** A dormer: a small house of its own that looks out of the roof. `x, y` is the top left of its sash. */
export const dormer = (b: Bitmap, x: number, y: number, w: number, h: number, id: number, c: Coat, top: 'peak' | 'round' = 'peak', d: Dress = 'bare'): void => {
  const t = c.trim;
  const m = x + w / 2;
  b.rect(x - 4, y - 2, w + 8, h + 4, c.wall[2]).vline(x - 4, y - 2, h + 4, t[4]).vline(x + w + 3, y - 2, h + 4, t[1]);
  b.shade(x + w + 4, y, 2, h + 2, 0.78);
  if (top === 'peak') {
    b.poly([[x - 6, y - 1], [m, y - 11], [x + w + 6, y - 1]], c.accent[2]);
    for (const e of [0, 1]) b.line(x - 7, y - 2 + e, Math.floor(m) - 1, y - 12 + e, t[4 - e * 2]!).line(Math.floor(m), y - 12 + e, x + w + 6, y - 2 + e, t[2 - e]!);
  } else {
    b.oval(m, y - 2, w / 2 + 5, 7, t[2]).oval(m, y - 1, w / 2 + 3, 5, c.accent[2]);
    b.rect(x - 4, y - 1, w + 8, 2, c.wall[2]);
    for (let i = -Math.floor(w / 2) - 3; i < w / 2; i++) b.px(m + i, y - 2 - Math.round(6.4 * Math.sqrt(Math.max(0, 1 - (i / (w / 2 + 5)) ** 2))), t[4]);
  }
  casement(b, x, y, w, h, id, c, 'none', d);
};

/** Wrought iron in front of a window or along a terrace. */
export const railing = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp = IRON): void => {
  for (let i = 1; i < w; i += 3) b.vline(x + i, y + 1, h - 1, r[2]);
  b.hline(x, y, w, r[3]).hline(x, y + h - 2, w, r[2]);
};

/** A slab that carries a balcony, on two brackets. */
export const slab = (b: Bitmap, x: number, y: number, w: number, r: Ramp, shadow: number): void => {
  b.rect(x, y, w, 3, r[2]).hline(x, y, w, r[4]).hline(x, y + 2, w, r[1]).hline(x, y + 3, w, shadow);
  for (const i of [x + 3, x + w - 6]) b.rect(i, y + 3, 3, 3, r[1]).px(i, y + 3, r[3]);
};

/** A tall slim tree in a garden: cypress or poplar. */
export const spire = (b: Bitmap, cx: number, foot: number, w: number, h: number): void => {
  for (let j = 0; j < h; j++) {
    const u = j / h;
    const half = Math.max(0.6, (w / 2) * Math.min(1, u * 2.6) * (u > 0.86 ? 1 - (u - 0.86) * 3 : 1));
    for (let x = Math.round(cx - half); x < Math.round(cx + half); x++) {
      const t = (x + 0.5 - cx + half) / (2 * half);
      b.px(x, foot - h + j, (x * 3 + j * 2) % 7 === 0 ? LEAF[1] : t < 0.35 ? LEAF[3] : t < 0.7 ? LEAF[2] : LEAF[1]);
    }
  }
};

/** A crown of leaves on a trunk, put together from a few balls of light and shade. */
export const tree = (b: Bitmap, cx: number, foot: number, r: number, h: number, fruit = -1): void => {
  b.rect(cx - 1, foot - h + r, 3, h - r, R.wood[1]).vline(cx - 1, foot - h + r, h - r, R.wood[3]);
  const cy = foot - h + r;
  for (const [dx, dy, s, tone] of [[0.35, 0.25, 0.72, 1], [-0.4, 0.3, 0.66, 1], [0, 0, 0.92, 2], [0.4, -0.05, 0.55, 2], [-0.42, -0.1, 0.5, 3], [0.02, -0.42, 0.46, 3]] as const) b.oval(cx + dx * r, cy + dy * r, s * r, s * r * 0.86, LEAF[tone]);
  for (let k = 0; k < r * 1.6; k++) {
    const a = k * 2.4;
    const d = Math.sqrt((k + 0.5) / (r * 1.6)) * 0.86 * r;
    const [x, y] = [Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d * 0.8)];
    if (b.mat(x, y) === 0 || b.mat(x + 1, y) === 0) continue;
    if (fruit >= 0 && k % 3 === 1) b.rect(x, y, 2, 2, fruit).px(x, y, mix(fruit, C.paper, 0.5));
    else b.hline(x, y, 2, k % 2 ? LEAF[4] : LEAF[1]);
  }
};

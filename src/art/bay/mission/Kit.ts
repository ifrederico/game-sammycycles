import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { C, type Ramp } from '../../Palette.ts';
import { ledge, sash, sunk, type Glass } from '../../BlockArt.ts';
import type { Draw } from '../Pack.ts';

/** What the houses, shops and walls of the Mission are made with. */

/** Sun-warmed paint: shadows lean to plum instead of navy, or the evening turns every wall to mud. */
export const paint = (c: number): Ramp => [mix(c, 0x2a1c48, 0.6), mix(c, 0x4a2458, 0.32), c, mix(c, 0xffe2a0, 0.24), mix(c, 0xfff3d9, 0.52)];

export const TURQUOISE = paint(0x1fb8ae);
export const MANGO = paint(0xffa034);
export const BRICK = paint(0xc6483a);
export const COBALT = paint(0x3264d2);
export const MARIGOLD = paint(0xffc42e);
export const PINK = paint(0xf4649c);
export const LIME = paint(0x8cc63f);
export const VIOLET = paint(0x8a4cb8);
export const CREAM: Ramp = [0x8f7468, 0xc9a98c, 0xf6e3bc, 0xfcefd0, 0xfff8e6];
export const TILE: Ramp = [0x6e2c34, 0x9e3d34, 0xcf5a3a, 0xe8804e, 0xf7ad74];
/** Dusk in a window pane. */
export const PANE: Glass = [0x33406a, 0x44588a, 0x6a83b4, 0xb4cde0];

/** A drawing of its own size, laid into a larger one. */
export const onto = (b: Bitmap, x: number, y: number, w: number, h: number, draw: Draw): void => {
  const t = new Bitmap(w, h);
  draw(t);
  b.blit(t, x, y);
};

/** The inside of a shop that is open: lamplight, brightest under the ceiling. */
export const lit = (b: Bitmap, x: number, y: number, w: number, h: number, warm = 0xffd98e, deep = 0xd9803f): void => {
  for (let j = 0; j < h; j++) b.hline(x, y + j, w, mix(warm, deep, Math.floor((j / h) * 5) / 4), MAT.glow);
};

/** Shop window: a frame in the colour of the wall beside it, and light inside. */
export const show = (b: Bitmap, x: number, y: number, w: number, h: number, warm?: number, deep?: number): void => {
  const r = paint(b.get(Math.max(0, x - 3), y));
  b.rect(x - 2, y - 2, w + 4, h + 4, r[1]).hline(x - 2, y - 2, w + 4, r[0]).hline(x - 2, y + h + 1, w + 4, r[4]);
  lit(b, x, y, w, h, warm, deep);
};

/** Bulkhead of glazed tiles, in lozenges. */
export const tiles = (b: Bitmap, x: number, y: number, w: number, h: number, a: number, z: number): void => {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const d = Math.abs(((i + 3) % 6) - 3) + Math.abs(((j + 3) % 6) - 3);
      b.px(x + i, y + j, d < 2 ? z : d === 3 ? mix(a, C.navy, 0.22) : a);
    }
  }
  b.hline(x, y, w, mix(a, C.paper, 0.55)).hline(x, y + h - 1, w, mix(a, C.navy, 0.45));
};

/** Bay window with three faces, one storey of it. The left face catches the sun. */
export const bay = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp, t: Ramp, frame: number, id: number, curtain = -1): void => {
  const f = 6;
  b.rect(x, y, f, h, r[3]).rect(x + f, y, w - 2 * f, h, mix(r[2], r[3], 0.35)).rect(x + w - f, y, f, h, r[1]);
  const top = y + 6;
  const wh = h - 16;
  // Trim round the panes, the panes, and what hangs behind them.
  b.rect(x + f, top - 1, w - 2 * f, wh + 2, t[3]);
  sash(b, x + f + 1, top, w - 2 * f - 2, wh, id, frame, 1, 2, PANE);
  for (const [sx, face] of [[x + 1, t[4]], [x + w - f + 1, t[1]]] as const) {
    b.rect(sx, top - 1, 4, wh + 2, face);
    sash(b, sx, top, 4, wh, id, frame, 1, 2, PANE);
  }
  if (curtain >= 0) for (let j = 1; j < wh - 1; j++) for (const i of [0, 1, w - 2 * f - 6, w - 2 * f - 5]) if (b.mat(x + f + 2 + i, top + j) < MAT.neon) b.px(x + f + 2 + i, top + j, curtain, b.mat(x + f + 2 + i, top + j));
  b.hline(x - 1, y, w + 2, t[4]).rect(x - 1, y + 1, w + 2, 2, t[2]).hline(x - 1, y + 3, w + 2, r[0]);
  sunk(b, x + f + 1, y + h - 8, w - 2 * f - 2, 6, r);
  b.hline(x, y + h - 1, w, r[1]);
  b.shade(x + w, y + 3, 2, h - 3, 0.78);
};

/** Foot of a bay window, stepping back to the wall. */
export const corbel = (b: Bitmap, x: number, y: number, w: number, t: Ramp, r: Ramp): void => {
  b.hline(x - 1, y, w + 2, t[3]).hline(x, y + 1, w, t[1]).hline(x + 3, y + 2, w - 6, r[1]).hline(x + 6, y + 3, w - 12, r[0]);
};

/** Cornice with brackets, `h` tall. */
export const cornice = (b: Bitmap, y: number, h: number, r: Ramp, t: Ramp, x = 0, w = b.w): void => {
  b.rect(x, y, w, h, t[2]).hline(x, y, w, t[4]).hline(x, y + 1, w, t[3]).hline(x, y + 3, w, t[1]);
  b.rect(x, y + 4, w, h - 6, r[1]);
  for (let i = 2; i < w - 2; i += 7) b.rect(x + i, y + 4, 3, h - 5, t[2]).vline(x + i, y + 4, h - 5, t[4]).hline(x + i, y + h - 2, 3, t[1]);
  b.hline(x, y + h - 1, w, r[0]);
};

/** A single upstairs window with its own sill and little roof. */
export const casement = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp, t: Ramp, frame: number, id: number): void => {
  b.rect(x - 2, y - 2, w + 4, h + 3, t[3]).vline(x + w + 1, y - 2, h + 3, t[1]);
  sash(b, x, y, w, h, id, frame, 1, 2, PANE);
  ledge(b, x - 3, y - 4, w + 6, 2, t, r[1]);
  ledge(b, x - 3, y + h + 1, w + 6, 2, t, r[1]);
};

/** Window under a round arch. */
export const arched = (b: Bitmap, x: number, y: number, w: number, h: number, t: Ramp, frame: number, id: number): void => {
  const c = x + w / 2;
  const r = w / 2;
  b.oval(c, y + r, r + 2, r + 2, t[3]).rect(x - 2, y + Math.floor(r), w + 4, h - Math.floor(r) + 1, t[3]).vline(x + w + 1, y + Math.floor(r), h - Math.floor(r), t[1]);
  sash(b, x, y + Math.ceil(r), w, h - Math.ceil(r), id, frame, 2, 2, PANE);
  for (let j = 0; j <= r; j++) for (let i = 0; i < w; i++) if (Math.hypot(i + 0.5 - r, j + 0.5 - r) <= r - 1) b.px(x + i, y + j, i + j < w * 0.8 ? PANE[2] : PANE[1], MAT.window + id);
  b.vline(Math.floor(c), y + 1, Math.ceil(r), frame);
};

/** A course of round roof tiles. */
export const rooftiles = (b: Bitmap, x: number, y: number, w: number, h: number): void => {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const u = i % 4;
      const row = Math.floor(j / 4);
      b.px(x + i, y + j, j % 4 === 3 ? TILE[u === 3 ? 0 : 1] : TILE[u === 3 ? 1 : u === 0 ? 4 - (row % 2) : 3 - (u - 1)]!);
    }
  }
  for (let i = 0; i < w; i++) if (i % 4 !== 3) b.px(x + i, y + h, TILE[1]);
};


import { MAT, mix, type Bitmap } from '../../Bitmap.ts';
import { DEEP, PALE, glass, ledge, sunk } from '../../BlockArt.ts';
import { ramp, type Ramp } from '../../Palette.ts';
import type { Coat } from './Coats.ts';

/** What carpenters of the 1890s had in their catalogues: gables, bays, porches, towers, and everything that is turned or sawn. */

const win = (id: number): number => MAT.window + (id % 48);
const half = (r: Ramp, a: 0 | 1 | 2 | 3): number => mix(r[a], r[a + 1]!, 0.5);

/** Narrow boards: a quiet wall with a shadow line every four pixels. */
export const boards = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp): void => {
  b.rect(x, y, w, h, r[2]);
  for (let j = 3; j < h; j += 4) b.hline(x, y + j, w, mix(r[2], r[1], 0.4));
};

/** One pixel of fish-scale shingles: rounded tongues that overlap like tiles. */
const scale = (x: number, y: number, r: Ramp): number => {
  const row = Math.floor(y / 4);
  const u = (x + (row % 2 ? 3 : 0) + 600) % 6;
  const v = y % 4;
  if (v === 3) return u === 2 || u === 3 ? r[2] : r[1];
  if (u === 0 && v > 0) return mix(r[2], r[1], 0.6);
  return v === 0 && u > 1 && u < 5 ? r[3] : r[2];
};

export const scales = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp): void => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) b.px(x + i, y + j, scale(x + i, y + j, r));
};

/** Half a sun with rays in two colours. (cx, cy) is the middle of its flat side. */
export const sunburst = (b: Bitmap, cx: number, cy: number, r: number, ray: Ramp, gap: Ramp, rim: Ramp, rays = 11): void => {
  for (let y = Math.floor(cy - r); y < cy; y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x + 0.5 - cx;
      const dy = cy - y - 0.5;
      const d = Math.hypot(dx, dy);
      if (d > r) continue;
      const k = Math.floor((Math.atan2(dy, dx) / Math.PI) * rays);
      b.px(x, y, d > r - 1.3 ? rim[3] : d < r * 0.3 ? ray[4] : k % 2 ? gap[1] : dx < 0 ? ray[3] : ray[2]);
    }
  }
};

/** A turned ball on a stem, the last thing on every roof. `y` is its foot. */
export const finial = (b: Bitmap, x: number, y: number, h: number, r: Ramp): void => {
  const m = y - Math.round(h * 0.6);
  b.vline(x, y - h, h, r[2]).rect(x - 1, m - 1, 3, 3, r[2]).hline(x - 1, m - 1, 2, r[4]).hline(x, m + 1, 2, r[1]).hline(x - 1, y - 1, 3, r[3]);
};

/** Cast-iron lace along the ridge. `y` is the row it stands on. */
export const cresting = (b: Bitmap, x: number, y: number, w: number, c = 0x3a4463, lit = 0x7484a4): void => {
  b.hline(x, y - 1, w, c).hline(x, y - 4, w, c);
  for (let i = 0; i < w; i++) {
    const u = i % 6;
    if (u === 2) b.vline(x + i, y - 8, 7, c).px(x + i, y - 8, lit);
    else if (u === 1 || u === 3) b.px(x + i, y - 6, lit);
    else if (u === 5) b.vline(x + i, y - 5, 4, c);
  }
};

/** Leaves and ribbons of gilded plaster, hung between two points. */
export const garland = (b: Bitmap, x: number, y: number, w: number, r: Ramp): void => {
  for (let i = 0; i < w; i++) {
    const sag = Math.round(Math.sin(((i + 0.5) / w) * Math.PI) * 2);
    b.vline(x + i, y + sag, 2, i % 3 === 1 ? r[4] : r[2]);
  }
  b.rect(x, y - 1, 2, 2, r[3]).rect(x + w - 2, y - 1, 2, 2, r[2]);
};

/** Coloured glass in lead. It keeps its material, so it glows when somebody is home. */
const PANES = [0xf0c060, 0xd8685c, 0xf0c060, 0x4f9e9c] as const;
export const stained = (b: Bitmap, x: number, y: number, w: number, h: number, id: number): void => {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const u = Math.floor((i * 2) / 5);
      b.px(x + i, y + j, mix(PANES[u % PANES.length]!, 0xfff0c0, j ? 0 : 0.35), win(id));
    }
  }
};

export interface Pane {
  readonly hood?: 'flat' | 'peak' | 'arch' | 'none';
  readonly colour?: boolean;
  readonly blind?: number;
}

/** A tall sash in a painted frame. (x, y, w, h) is the opening; the trim lies around it. */
export const light = (b: Bitmap, x: number, y: number, w: number, h: number, id: number, c: Coat, o: Pane = {}): void => {
  const t = c.trim;
  const hood = o.hood ?? 'flat';
  b.rect(x - 2, y - 2, w + 4, h + 3, t[2]).vline(x - 2, y - 2, h + 3, t[3]).vline(x + w + 1, y - 2, h + 3, t[1]);
  const frame = c.door[0];
  b.rect(x, y, w, h, frame);
  glass(b, x + 1, y + 1, w - 2, h - 2, win(id) - MAT.window, w > 6 ? DEEP : PALE, x, y, 5);
  if (o.blind !== undefined) for (let j = 1; j < h * 0.4; j++) b.hline(x + 1, y + j, w - 2, o.blind, win(id));
  const top = o.colour ? 5 : 0;
  if (top) {
    stained(b, x + 1, y + 1, w - 2, top - 1, id);
    b.hline(x, y + top, w, t[2]);
  }
  b.hline(x + 1, y + top + ((h - top) >> 1), w - 2, t[1]);
  if (hood === 'arch') {
    // Round shoulders.
    b.rect(x, y, 1, 2, t[2]).rect(x + w - 1, y, 1, 2, t[1]).hline(x, y, 2, t[2]).hline(x + w - 2, y, 2, t[2]);
    b.clearPx(x - 2, y - 2);
    b.hline(x, y - 3, w, t[4]).hline(x - 1, y - 2, w + 2, t[3]).rect(x + (w >> 1) - 1, y - 3, 2, 3, c.gilt[3]);
  } else if (hood === 'peak') {
    const cx = x + w / 2;
    const n = Math.ceil((w + 6) / 4);
    for (let j = 0; j < n; j++) {
      const k = Math.min((w + 6) / 2, (j + 1) * 2);
      b.hline(Math.round(cx - k), y - 3 - n + j, Math.round(k * 2), j ? c.gilt[2] : t[4]).hline(Math.round(cx - k), y - 3 - n + j, 2, t[4]).hline(Math.round(cx + k) - 2, y - 3 - n + j, 2, t[2]);
    }
    ledge(b, x - 3, y - 3, w + 6, 2, t, -1);
  } else if (hood === 'flat') ledge(b, x - 3, y - 4, w + 6, 3, t, -1);
  ledge(b, x - 3, y + h, w + 6, 2, t, c.wall[1]);
};

/** Eaves on brackets, `h` 8 or more. */
export const cornice = (b: Bitmap, x: number, y: number, w: number, h: number, c: Coat, pitch = 7): void => {
  const t = c.trim;
  b.rect(x, y, w, h, c.scale[2]).hline(x, y, w, t[4]).hline(x, y + 1, w, t[2]).hline(x, y + 2, w, t[1]).hline(x, y + 3, w, c.scale[1]);
  for (let i = 1; i + 3 <= w; i += pitch) {
    b.rect(x + i, y + 2, 3, h - 3, t[2]).vline(x + i, y + 2, h - 3, t[4]).vline(x + i + 2, y + 3, h - 4, t[1]).hline(x + i, y + h - 2, 2, t[1]);
    if (i + pitch + 3 <= w) b.rect(x + i + 4, y + 5, pitch - 5, Math.max(1, h - 8), c.gilt[2]).hline(x + i + 4, y + 5, pitch - 5, c.gilt[3]);
  }
  b.hline(x, y + h - 1, w, t[3]).hline(x, y + h, w, c.wall[1]);
};

/** One storey of a bay with slanting sides, 36 tall: a face in the light, one straight ahead, one in the shade. */
export const slantBay = (b: Bitmap, x: number, y: number, w: number, c: Coat, id: number, o: Pane & { twin?: boolean; panel?: 'garland' | 'scales' | 'plain' } = {}): void => {
  const t = c.trim;
  const s = Math.round(w * 0.23);
  const m = w - s * 2;
  const r = c.wall;
  b.rect(x, y, s, 36, r[3]).rect(x + s, y, m, 36, r[2]).rect(x + s + m, y, s, 36, half(r, 1));
  // The shadow it throws on the wall next to it.
  b.rect(x + w, y + 2, 2, 34, r[1]);
  const top = y + 7;
  const tall = 18;
  // Sides.
  for (const [sx, k] of [[x + 2, 0], [x + s + m + 1, 1]] as const) {
    b.rect(sx - 1, top - 1, s - 1, tall + 2, t[k ? 1 : 3]);
    b.rect(sx, top, s - 3, tall, c.door[0]);
    glass(b, sx, top, s - 3, tall, (id + 1 + k) % 48, k ? DEEP : PALE, sx, top, 4);
    if (o.colour) stained(b, sx, top, s - 3, 4, id + 1 + k);
    b.hline(sx, top + (tall >> 1) + 1, s - 3, t[1]);
  }
  // Straight ahead.
  if (o.twin) {
    const g = Math.floor((m - 5) / 2);
    light(b, x + s + 2, top, g, tall, id, c, { ...o, hood: 'none' });
    light(b, x + s + m - 2 - g, top, g, tall, id, c, { ...o, hood: 'none' });
  } else light(b, x + s + 3, top, m - 6, tall, id, c, { ...o, hood: 'none' });
  // Corner posts.
  b.vline(x, y, 36, t[4]).vline(x + s, y, 36, t[4]).vline(x + s + m - 1, y, 36, t[2]).vline(x + w - 1, y, 36, t[1]);
  // Panels under the sills.
  if (o.panel !== 'plain') {
    if (o.panel === 'scales') scales(b, x + s + 1, y + 28, m - 2, 7, c.scale);
    else {
      sunk(b, x + s + 2, y + 28, m - 4, 6, c.scale);
      garland(b, x + s + 4, y + 29, m - 8, c.gilt);
    }
    sunk(b, x + 2, y + 28, s - 3, 6, c.scale);
    b.rect(x + s + m + 1, y + 28, s - 3, 6, c.scale[1]);
  }
  // A moulding that follows the corners.
  ledge(b, x - 1, y, w + 2, 4, t, r[1]);
  b.hline(x - 1, y + 2, s + 1, t[3]).hline(x + s + m, y + 1, s + 1, t[1]).hline(x + s + m, y + 2, s + 1, t[1]);
  for (let i = 2; i < w - s; i += 4) b.px(x + i, y + 2, c.gilt[2]);
};

/** One storey of a square bay, 36 tall, with its narrow side in the shade. */
export const boxBay = (b: Bitmap, x: number, y: number, w: number, c: Coat, id: number, o: Pane = {}): void => {
  const t = c.trim;
  const r = c.wall;
  const f = w - 4;
  b.rect(x, y, f, 36, r[2]).rect(x + f, y, 4, 36, half(r, 1)).rect(x + w, y + 3, 2, 33, r[1]);
  const g = Math.floor((f - 11) / 2);
  light(b, x + 4, y + 9, g, 17, id, c, { ...o, hood: o.hood ?? 'none' });
  light(b, x + f - 4 - g, y + 9, g, 17, id + 1, c, { ...o, hood: o.hood ?? 'none' });
  // Strips of the Eastlake style: posts, and buttons between them.
  for (const [i, k] of [[0, 4], [1, 2], [f - 2, 3], [f - 1, 1]] as const) b.vline(x + i, y, 36, t[k]);
  b.rect(x + (f >> 1) - 1, y + 7, 2, 20, t[2]);
  sunk(b, x + 3, y + 29, f - 6, 5, c.scale);
  for (let i = 6; i < f - 6; i += 5) b.rect(x + i, y + 30, 2, 2, c.gilt[3]);
  ledge(b, x - 1, y, w + 1, 4, t, r[1]);
  b.rect(x + f, y + 1, 4, 2, t[1]);
  for (let i = 2; i < f - 2; i += 4) b.rect(x + i, y + 5, 2, 1, c.gilt[2]);
};

/** A steep front gable: shingles between carved boards. `foot` is its last row, `reach` half its width there. */
export const gable = (b: Bitmap, cx: number, top: number, foot: number, reach: number, c: Coat): void => {
  const t = c.trim;
  const n = foot - top + 1;
  for (let y = top; y <= foot; y++) {
    const k = ((y - top + 1) * reach) / n;
    const x0 = Math.round(cx - k);
    const x1 = Math.round(cx + k);
    for (let x = x0; x < x1; x++) {
      const l = x - x0;
      const r = x1 - 1 - x;
      let col = scale(x, y, c.scale);
      if (l < 2) col = c.roof[l ? 2 : 3];
      else if (r < 2) col = c.roof[r ? 1 : 0];
      else if (l < 5) col = t[l === 2 ? 4 : l === 3 ? 3 : 2];
      else if (r < 5) col = t[r === 2 ? 1 : 2];
      else if (l === 5 || r === 5) col = c.scale[1];
      b.px(x, y, col);
    }
  }
  // Drops of sawn wood along the boards.
  for (let y = top + 10; y < foot - 4; y += 5) {
    const k = ((y - top + 1) * reach) / n;
    b.px(Math.round(cx - k) + 5, y, c.gilt[3]);
    b.px(Math.round(cx + k) - 6, y, c.gilt[2]);
  }
};

/** Steps seen from the street, each a light tread and a dark riser, between two posts with balls. */
export const flight = (b: Bitmap, x: number, y0: number, y1: number, w: number, c: Coat): void => {
  const t = c.trim;
  for (let y = y0; y < y1; y++) b.hline(x, y, w, [t[3], t[2], t[1]][(y - y0) % 3]!);
  for (const [px, k] of [[x - 2, 0], [x + w - 1, 1]] as const) {
    b.rect(px, y0, 3, y1 - y0, c.wall[k ? 1 : 2]).vline(px, y0, y1 - y0, c.trim[k ? 2 : 4]);
    b.rect(px, y1 - 13, 3, 13, t[k ? 1 : 2]).vline(px, y1 - 13, 13, t[k ? 2 : 4]).rect(px, y1 - 16, 3, 3, c.gilt[2]).hline(px, y1 - 16, 2, c.gilt[4]);
  }
};

/** A front door with coloured glass, 14×28. `y` is the sill. */
export const entrance = (b: Bitmap, x: number, y: number, c: Coat, id: number, twin = false): void => {
  const d = c.door;
  const w = twin ? 18 : 14;
  b.rect(x - 1, y - 29, w + 2, 29, c.trim[2]).vline(x - 1, y - 29, 29, c.trim[4]).vline(x + w, y - 29, 29, c.trim[1]);
  b.rect(x, y - 28, w, 28, d[1]);
  b.rect(x + 1, y - 27, w - 2, 4, 0xf2cf84, win(id)).hline(x + 1, y - 27, w - 2, 0xd89a58, win(id)).vline(x + (w >> 1), y - 27, 4, c.trim[1]);
  const leaf = (q: number, k: number): void => {
    b.rect(q, y - 22, k, 22, d[2]).vline(q, y - 22, 22, d[3]).vline(q + k - 1, y - 22, 22, d[0]).hline(q, y - 22, k, d[0]);
    b.rect(q + 2, y - 20, k - 4, 11, d[0]);
    glass(b, q + 2, y - 19, k - 4, 9, id, DEEP);
    sunk(b, q + 2, y - 7, k - 4, 5, d);
  };
  if (twin) {
    leaf(x, 9);
    leaf(x + 9, 9);
    b.rect(x + 7, y - 9, 1, 2, c.gilt[4]).rect(x + 10, y - 9, 1, 2, c.gilt[4]);
  } else {
    leaf(x + 1, 12);
    b.rect(x + 10, y - 10, 2, 2, c.gilt[4]);
  }
};

/** Turned posts, a frieze of spindles, and the dark behind them. `y` is the floor of the porch, `h` its height to the roof. */
export const porch = (b: Bitmap, x: number, y: number, w: number, h: number, c: Coat, id: number, twin = false): void => {
  const t = c.trim;
  b.rect(x, y - h, w, h, mix(c.wall[1], c.wall[0], 0.5));
  const dw = twin ? 18 : 14;
  entrance(b, x + Math.round((w - dw) / 2), y, c, id, twin);
  b.rect(x, y - h, w, 3, c.wall[0]);
  // Spindles.
  b.hline(x, y - h + 3, w, t[3]).hline(x, y - h + 8, w, t[2]);
  for (let i = 1; i < w - 1; i++) b.vline(x + i, y - h + 4, 4, i % 2 ? c.wall[0] : t[3]);
  // Posts, with brackets sawn like fans.
  for (const [px, k, s] of [[x, 0, 1], [x + w - 3, 1, -1]] as const) {
    b.rect(px, y - h + 3, 3, h - 3, t[2]).vline(px, y - h + 3, h - 3, t[k ? 3 : 4]).vline(px + 2, y - h + 3, h - 3, t[1]);
    b.hline(px, y - 17, 3, c.gilt[2]).hline(px, y - 11, 3, c.gilt[2]);
    const bx = k ? px - 1 : px + 3;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4 - j; i++) b.px(bx + s * i, y - h + 9 + j, (i + j) % 2 ? c.gilt[2] : t[3]);
  }
  // Roof.
  ledge(b, x - 1, y - h - 3, w + 2, 4, t, -1);
};

/** A garage under the bay: two leaves with small panes. */
export const garage = (b: Bitmap, x: number, y: number, w: number, h: number, c: Coat, id: number): void => {
  const r = ramp(mix(c.door[2], c.wall[1], 0.4));
  const t = c.trim;
  b.rect(x - 2, y - 2, w + 4, h + 2, t[2]).hline(x - 2, y - 2, w + 4, t[4]).vline(x + w + 1, y - 1, h + 1, t[1]);
  b.rect(x, y, w, h, r[2]).hline(x, y, w, r[0]).vline(x + (w >> 1), y, h, r[0]);
  for (const k of [0, 1]) {
    const q = x + k * (w >> 1) + 2;
    const f = (w >> 1) - 3;
    b.rect(q, y + 3, f, 5, r[0]);
    for (let i = 0; i < f; i++) if (i % 4 !== 3) b.vline(q + i, y + 3, 5, i % 4 ? 0x445876 : 0x7f9fb6, win(id));
    sunk(b, q, y + 11, f, h - 13, r);
  }
};

/** Column of a round tower: which step of the ramp the light leaves on it. */
const roundness = (u: number, r: Ramp): number => (u < 0.08 ? r[2] : u < 0.18 ? r[3] : u < 0.32 ? half(r, 3) : u < 0.42 ? r[3] : u < 0.66 ? r[2] : u < 0.86 ? half(r, 1) : r[1]);

/** The round body of a tower. */
export const drum = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp, tiled = false): void => {
  for (let i = 0; i < w; i++) {
    const c = roundness((i + 0.5) / w, r);
    for (let j = 0; j < h; j++) {
      const s = tiled ? scale(x + i, y + j, r) : 0;
      b.px(x + i, y + j, tiled ? (s === r[1] ? mix(c, r[0], 0.4) : c) : j % 4 === 3 ? mix(c, r[1], 0.35) : c);
    }
  }
};

/** One storey of windows round a tower. */
export const roundLights = (b: Bitmap, x: number, y: number, w: number, h: number, c: Coat, id: number, colour = true): void => {
  const m = Math.round(w * 0.32);
  const cx = x + Math.round(w / 2);
  const s = Math.max(3, Math.round(w * 0.15));
  light(b, cx - (m >> 1), y, m, h, id, c, { hood: 'none', colour });
  for (const [q, k, g] of [[x + 3, 3, PALE], [x + w - 3 - s, 1, DEEP]] as const) {
    b.rect(q - 1, y - 1, s + 2, h + 2, c.trim[k]);
    glass(b, q, y, s, h, (id + k) % 48, g, q, y, 4);
    if (colour) stained(b, q, y, s, 4, id + k);
    b.hline(q, y + (h >> 1) + 2, s, c.trim[1]);
  }
};

/** A ring of moulding round a tower. */
export const hoop = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp): void => {
  for (let i = 0; i < w; i++) b.vline(x + i, y, h, roundness((i + 0.5) / w, r));
  b.hline(x + 1, y, Math.round(w * 0.6), r[4]).hline(x, y + h - 1, w, r[1]);
};

/** A witch's hat of slates, or an onion if it swells. */
export const spire = (b: Bitmap, cx: number, top: number, foot: number, reach: number, c: Coat, onion = false): void => {
  const n = foot - top;
  for (let y = top; y < foot; y++) {
    const u = (y - top + 1) / n;
    // A flare at the eaves, like the brim of a hat.
    const k = onion ? reach * (u < 0.3 ? u * 0.9 : u < 0.85 ? 0.27 + Math.sin(((u - 0.3) / 0.55) * Math.PI * 0.62) * 0.75 : 0.98 - (u - 0.85) * 1.2) : reach * (u * 0.86 + 0.14 * Math.max(0, (u - 0.8) / 0.2));
    const x0 = Math.round(cx - k);
    const x1 = Math.max(x0 + 1, Math.round(cx + k));
    for (let x = x0; x < x1; x++) {
      const col = roundness((x + 0.5 - x0) / (x1 - x0), c.roof);
      const tile = scale(x, y, c.roof);
      b.px(x, y, tile === c.roof[1] ? mix(col, c.roof[0], 0.45) : (y >> 2) % 5 === 3 ? mix(col, c.gilt[2], 0.45) : col);
    }
  }
};

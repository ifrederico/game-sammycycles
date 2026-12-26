import { Bitmap, mix } from '../../Bitmap.ts';
import type { Ramp } from '../../Palette.ts';
import { clamp01, smoothstep } from '../../../utils/Math.ts';
import { hash2, noise01 } from '../../../utils/Random.ts';

/** A smooth random line between 0 and 1. */
export const wave = (x: number, seed: number): number => {
  const i = Math.floor(x);
  const a = noise01(i + seed * 977);
  return a + (noise01(i + 1 + seed * 977) - a) * smoothstep(0, 1, x - i);
};

export interface Cliff {
  /** Size of the drawing, and the column that lies under the end of the road. */
  w: number;
  h: number;
  at: number;
  seed: number;
  /** 1 if the water is on the right of it, -1 if on the left. All columns below count from the end of the road towards the water. */
  water?: 1 | -1;
  /** Width of a strip along the earth in which no light is left at all. */
  gloom?: number;
  /** Size of a stone, and how many of them are part of a bigger one, 0 to 1. */
  cell?: readonly [w: number, h: number];
  merge?: number;
  /** Last column of the rock in a row, counted from the end of the road. Then comes the water. */
  to: (down: number) => number;
  /** Column in a row at which all daylight has gone. */
  dusk: (down: number) => number;
  /** Row in which the ground begins in a column. */
  top: (u: number) => number;
  rock: Ramp;
  /** What grows on it, and how far down in a column. */
  green: Ramp;
  turf: (u: number) => number;
  /** The earth it turns into where nobody sees it any more. Like the ground under a street it loses its colour further down. */
  earth: number;
}

/** What the ground shader calls so. */
export const DEEP = 0x0e1426;

/** Size of a buttress in the wall. */
const CELL = [22, 32] as const;

/**
 * A coast seen from the bridge: steep faces that lean the way the old sea floor was folded, light where they look into the morning, wet at
 * the foot. Inland it gets darker, stone by stone, until it is the earth under the city: there is no line between the two.
 */
export const cliff = (c: Cliff): Bitmap => {
  const b = new Bitmap(c.w, c.h);
  const water = c.water ?? 1;
  const [CELL_W, CELL_H] = c.cell ?? CELL;
  const cols = Math.ceil(c.w / CELL_W) + 4;
  const rows = Math.ceil(c.h / CELL_H) + 4;
  const sx = new Float32Array(cols * rows);
  const sy = new Float32Array(cols * rows);
  const tone = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      const h = hash2(i + j * 131, c.seed);
      sx[k] = (i - 1.5 + ((h & 255) / 255) * 0.8 + (j & 1) * 0.5) * CELL_W;
      sy[k] = (j - 1.5 + (((h >>> 8) & 255) / 255) * 0.9) * CELL_H;
      tone[k] = ((h >>> 16) & 255) / 255;
      // Never two next to each other, or there would be a hole: their neighbors grow into the room they leave.
      if (((i + j) & 1) === 0 && (h >>> 24) / 255 < (c.merge ?? 0.55) + 0.25) sx[k] = NaN;
    }
  }
  // The picture is worked out with the water on the right, and turned round as it is painted. The light stays where it is.
  const at = water > 0 ? c.at : c.w - 1 - c.at;
  for (let y = 0; y < c.h; y++) {
    const from = c.dusk(y) - 40;
    const to = c.to(y);
    for (let x = 0; x < c.w; x++) {
      const u = x - at;
      if (u > to || u < from) continue;
      const down = y - c.top(u);
      if (down < 0) continue;
      const wet = to - u;
      const ci = Math.floor(x / CELL_W) + 1;
      const cj = Math.floor(y / CELL_H) + 1;
      let one = 1e9;
      let two = 1e9;
      let who = 0;
      let side = 0;
      let along = 0;
      for (let j = Math.max(0, cj - 2); j <= Math.min(rows - 1, cj + 2); j++) {
        for (let i = Math.max(0, ci - 2); i <= Math.min(cols - 1, ci + 2); i++) {
          const k = j * cols + i;
          if (Number.isNaN(sx[k]!)) continue;
          const dx = x - sx[k]!;
          const dy = y - sy[k]!;
          // Across a buttress, and along it: it leans to the right as it goes down.
          const p = dx * 0.94 - dy * 0.34;
          const q = dx * 0.34 + dy * 0.94;
          const m = Math.abs(p) * 1.5;
          const n = Math.abs(q) * 0.8;
          const d = Math.max(m, n) + 0.42 * Math.min(m, n);
          if (d < one) {
            two = one;
            one = d;
            who = k;
            side = p;
            along = q;
          } else if (d < two) two = d;
        }
      }
      const t = tone[who]!;
      const px = sx[who]! - at;
      const py = sy[who]!;
      const inland = px - c.dusk(py);
      // Its inner edge is frayed, never a line. Behind it the ground shader goes on with the earth.
      if (u - c.dusk(y) < 9 * wave(y / 2, c.seed + 9) - 5) continue;
      const gap = two - one;
      side *= water;
      let v: number;
      if (down < c.turf(u) - 5 * t + (side < 0 ? 3 : 0)) {
        // Turf hangs over the edge in tongues.
        const n = wave(x / 5 + y / 9, 17) + wave(x / 13 - y / 6, 19);
        v = down < 2 ? c.green[4] : down < 5 ? c.green[3] : n > 1.25 ? c.green[3] : n > 0.72 ? c.green[2] : c.green[1];
      } else {
        const r = c.rock;
        // Here and there a cleft, in which it is always dark.
        const cleft = t < 0.09;
        // The left face of a buttress has the light, its shoulder most of it, its right face none.
        const edge = -1 + 7 * (wave(along / 11, who) - 0.5) + 5 * (t - 0.5);
        v = cleft ? (side < edge - 3 ? r[1] : r[0])
          : along < -15 && side < edge + 2 && gap > 3 ? (t > 0.78 ? r[4] : mix(r[3], r[4], 0.35))
            : side < edge ? (t > 0.66 ? mix(r[3], r[2], 0.5) : t < 0.35 ? r[2] : r[3])
              : side < edge + 3 ? mix(r[2], r[1], 0.3) : r[1];
        // Big faces have cracks: they run down, and jump aside.
        const crack = side - (wave(along / 8, who + 40) - 0.35) * 16;
        if (!cleft && t > 0.4 && along > -11 && along < 13 && crack > -0.5 && crack < 0.5) v = mix(v, r[0], 0.55);
        // Only some of them stand off from the next one.
        if (gap < 1.6 && side > -1) v = t > 0.5 ? r[0] : mix(r[1], r[0], 0.5);
        else if (gap < 1 && t > 0.7) v = r[1];
      }
      // Wet up to a little over the surf.
      if (wet < 7 + 6 * t) v = mix(v, 0x2b3350, wet < 3 ? 0.66 : 0.42);
      // Inland, and further down, less and less light: in steps, one stone at a time.
      const lost = Math.min(1, Math.max(0, 1 - (inland - (c.gloom ?? 0)) / (78 - (c.gloom ?? 0))) + Math.max(0, (py - 90) / 600));
      b.px(water > 0 ? x : c.w - 1 - x, y, mix(v, mix(c.earth, DEEP, Math.round(clamp01((y - 14) / 176) * 11) / 12), Math.round(lost * 6) / 6));
    }
  }
  return b;
};

import { clamp, lerp } from '../../../utils/Math.ts';
import { Rng } from '../../../utils/Random.ts';
import { Bitmap, mix } from '../../Bitmap.ts';
import { C } from '../../Palette.ts';

/** The brushes of the park. A crown here is a pile of flat clouds, not of balls: that is what the sea wind makes of a tree. */

export type Point = readonly [x: number, y: number];
export type Cloud = readonly [x: number, y: number, rx: number, ry: number];
export type Tones = readonly [deep: number, dark: number, mid: number, high: number, light: number];
export type Wood = readonly [dark: number, mid: number, light: number];

/** Leaves by hand: shadows drift to blue, lights to yellow. None of them ever turns in autumn. */
export const LEAVES = {
  cypress: [0x1f3a40, 0x2a4f48, 0x3a6a50, 0x578858, 0x88aa68],
  gum: [0x365a54, 0x4a7458, 0x6e9864, 0x9bba70, 0xd0da8e],
  redwood: [0x1f4040, 0x2b5647, 0x40734f, 0x608f58, 0x8fb068],
  oak: [0x2f4f42, 0x42694a, 0x5d8a52, 0x82a85e, 0xb2c878],
  fern: [0x2c5a40, 0x3f7a48, 0x5f9e4e, 0x8cc05c, 0xc0dc7c],
  palm: [0x34564a, 0x4a7450, 0x6a9858, 0x94b868, 0xc6d68a],
  maple: [0x7a2f3c, 0xa83c3c, 0xd2563f, 0xe8804c, 0xf6b070],
  plane: [0x4c7048, 0x68904e, 0x8bb25c, 0xb0cc70, 0xd8e494],
} as const satisfies Record<string, Tones>;

export const WOODS = {
  cypress: [0x3c3444, 0x6a5a5e, 0x96826f],
  gum: [0xa08c8c, 0xdccdb6, 0xf8eed8],
  redwood: [0x4e2c34, 0x8a4c3e, 0xb4704e],
  fern: [0x33292f, 0x57423c, 0x7c5f4c],
  palm: [0x5a4640, 0x8a6e58, 0xb4967a],
  plane: [0x6c6466, 0xa89a8a, 0xd4c8b0],
} as const satisfies Record<string, Wood>;

/**
 * Leaves in small irregular cells, each in one flat tone, so that every edge is ragged in the shape of leaves. A cloud is
 * bright on its back, dark underneath, and the last ones in the list stand in front.
 */
export const crown = (b: Bitmap, seed: number, tones: Tones, clouds: readonly Cloud[], leaf = 3.8, sun = 0): void => {
  const sw = leaf;
  const sh = leaf * 0.74;
  const rng = new Rng(seed);
  const cols = Math.ceil(b.w / sw) + 3;
  const rows = Math.ceil(b.h / sh) + 3;
  const x0 = Math.min(...clouds.map((c) => c[0] - c[2]));
  const x1 = Math.max(...clouds.map((c) => c[0] + c[2]));
  const y0 = Math.min(...clouds.map((c) => c[1] - c[3]));
  const y1 = Math.max(...clouds.map((c) => c[1] + c[3]));
  const cells: { x: number; y: number; tone: number; mark: number }[] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = (i - 1 + (j % 2) * 0.5 + rng.range(0.12, 0.88)) * sw;
      const y = (j - 1 + rng.range(0.12, 0.88)) * sh;
      const luck = rng.next();
      const mark = rng.next();
      let tone = -1;
      for (let k = clouds.length - 1; k >= 0 && tone < 0; k--) {
        const [cx, cy, rx, ry] = clouds[k]!;
        const u = (x - cx) / rx;
        const v = (y - cy) / ry;
        if (Math.hypot(u, v) > 0.9 + luck * 0.2) continue;
        const whole = -0.36 * ((2 * x - x0 - x1) / (x1 - x0)) - 0.34 * ((2 * y - y0 - y1) / (y1 - y0));
        let light = -(0.3 * u + 0.72 * v) + whole + (luck - 0.5) * 0.3 + sun;
        for (let q = k + 1; q < clouds.length; q++) {
          const [qx, qy, qrx, qry] = clouds[q]!;
          if ((Math.hypot((x - qx) / qrx, (y - qy) / qry) - 1) * qry < sh * 0.8) light -= 0.3;
        }
        tone = light < -0.42 ? 0 : light < -0.04 ? 1 : light < 0.38 ? 2 : light < 0.78 ? 3 : 4;
      }
      cells.push({ x, y, tone, mark });
    }
  }
  const own = new Bitmap(b.w, b.h);
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      const ci = Math.floor(x / sw) + 1;
      const cj = Math.floor(y / sh) + 1;
      let near = Infinity;
      let cell = cells[0]!;
      const i1 = Math.min(cols - 1, ci + 1);
      const j1 = Math.min(rows - 1, cj + 1);
      for (let j = Math.max(0, cj - 1); j <= j1; j++) {
        for (let i = Math.max(0, ci - 2); i <= i1; i++) {
          const c = cells[j * cols + i]!;
          const u = (x + 0.5 - c.x) / sw;
          const v = (y + 0.5 - c.y) / sh;
          const d2 = u * u + v * v;
          if (d2 >= near) continue;
          near = d2;
          cell = c;
        }
      }
      if (cell.tone < 0 || (near > 0.85 * 0.85 && !clouds.some(([cx, cy, rx, ry]) => Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry) < 0.9))) continue;
      let tone = cell.tone;
      const dx = x + 0.5 - cell.x;
      const dy = y + 0.5 - cell.y;
      if (cell.mark < 0.2 && tone > 0 && tone < 4 && dx < 0.6 && dy < 0 && dx > -1.8) tone++;
      else if (cell.mark > 0.84 && tone > 0 && dx > -0.6 && dy > 0.1 && dx < 1.7) tone--;
      own.px(x, y, tones[tone]!);
    }
  }
  tidy(own, 3);
  b.blit(own, 0, 0);
};

/** Any patch of one colour smaller than `min` joins its largest neighbour. */
export const tidy = (b: Bitmap, min: number): void => {
  const seen = new Uint8Array(b.w * b.h);
  for (let i = 0; i < seen.length; i++) {
    const c = b.get(i % b.w, Math.floor(i / b.w));
    if (seen[i] || c < 0) continue;
    const patch = [i];
    const around = new Map<number, number>();
    seen[i] = 1;
    for (let k = 0; k < patch.length; k++) {
      const px = patch[k]! % b.w;
      const py = Math.floor(patch[k]! / b.w);
      for (const [nx, ny] of [[px - 1, py], [px + 1, py], [px, py - 1], [px, py + 1]] as const) {
        const n = b.get(nx, ny);
        const at = ny * b.w + nx;
        if (n !== c) around.set(n, (around.get(n) ?? 0) + 1);
        else if (!seen[at]) {
          seen[at] = 1;
          patch.push(at);
        }
      }
    }
    if (patch.length >= min) continue;
    let to = -1;
    let votes = 0;
    for (const [n, v] of around) if (v > votes) [to, votes] = [n, v];
    for (const p of patch) {
      if (to < 0) b.clearPx(p % b.w, Math.floor(p / b.w));
      else b.px(p % b.w, Math.floor(p / b.w), to);
    }
  }
};

/** A tapering, bending bough, lit from the upper left. `flare` widens its foot into roots. */
export const bough = (b: Bitmap, p0: Point, p1: Point, p2: Point, w0: number, w1: number, wood: Wood, flare = 0): void => {
  const n = Math.ceil(Math.max(Math.abs(p2[0] - p0[0]), Math.abs(p2[1] - p0[1]), Math.abs(p1[0] - p0[0]), Math.abs(p1[1] - p0[1])) * 1.5) + 1;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const [x, y] = along(p0, p1, p2, t);
    const dx = (1 - t) * (p1[0] - p0[0]) + t * (p2[0] - p1[0]);
    const dy = (1 - t) * (p1[1] - p0[1]) + t * (p2[1] - p1[1]);
    const w = Math.max(1, Math.round(lerp(w0, w1, t) + flare * Math.max(0, 1 - Math.abs(y - p0[1]) / (flare * 1.6 + 0.01)) ** 2));
    const dark = Math.max(w > 2 ? 1 : 0, Math.round(w * 0.36));
    const light = w > 3 ? Math.max(1, Math.round(w * 0.24)) : w > 1 ? 1 : 0;
    const steep = Math.abs(dy) >= Math.abs(dx);
    for (let k = 0; k < w; k++) {
      const c = k >= w - dark ? wood[0] : k < light ? wood[2] : wood[1];
      if (steep) b.px(Math.round(x - w / 2) + k, Math.floor(y), c);
      else b.px(Math.floor(x), Math.round(y - w / 2) + k, c);
    }
  }
};

const along = (p0: Point, p1: Point, p2: Point, t: number): Point => {
  const q = 1 - t;
  return [q * q * p0[0] + 2 * q * t * p1[0] + t * t * p2[0], q * q * p0[1] + 2 * q * t * p1[1] + t * t * p2[1]];
};

/** Everything drawn so far above a slanting line lies in the shade of the crown. */
export const underCrown = (b: Bitmap, y1: number, k = 0.4): void => {
  for (let x = 0; x < b.w; x++) {
    const stop = Math.min(b.h, Math.round(y1 + (x - b.w / 2) * 0.5));
    for (let y = 0; y < stop; y++) if (b.mat(x, y)) b.px(x, y, mix(b.get(x, y), C.navy, k));
  }
};

/** A feathered leaf on a bent rib: leaflets hang to both sides and get shorter towards the tip. */
export const frond = (b: Bitmap, p0: Point, p1: Point, p2: Point, size: number, tones: Tones, k: number): void => {
  const n = Math.ceil(Math.hypot(p2[0] - p0[0], p2[1] - p0[1]) * 1.3) + 4;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const [x, y] = along(p0, p1, p2, t);
    const len = size * Math.sin(Math.PI * clamp(0.14 + t * 0.86, 0, 1)) ** 0.7;
    const down = Math.round(len);
    const up = Math.round(len * 0.42);
    const gap = i % 3 === 2 ? 1 : 0;
    for (let j = 1; j <= down - gap * 2; j++) b.px(x - (p2[0] > p0[0] ? j * 0.4 : -j * 0.4), y + j, tones[clamp(k - (j > len * 0.55 ? 1 : 0), 0, 4)]!);
    for (let j = 1; j <= up - gap; j++) b.px(x, y - j, tones[clamp(k + 1, 0, 4)]!);
    b.px(x, y, tones[clamp(k + 1, 0, 4)]!);
  }
};

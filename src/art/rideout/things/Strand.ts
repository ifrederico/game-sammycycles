import type { Bitmap } from '../../Bitmap.ts';
import { MAT } from '../../Bitmap.ts';

export type P2 = readonly [x: number, y: number];

/** A curve from `a` in the direction `dir` (radians, 0 = right, counter-clockwise) that turns by `bend` on its way. */
export const curve = (a: P2, dir: number, length: number, bend = 0, n = 24): P2[] => {
  const out: P2[] = [a];
  let [x, y] = a;
  for (let i = 0; i < n; i++) {
    const d = dir + bend * ((i + 0.5) / n);
    x += (Math.cos(d) * length) / n;
    y -= (Math.sin(d) * length) / n;
    out.push([x, y]);
  }
  return out;
};

/**
 * Paints something long along a curve. For every pixel `paint` is told how far along it lies (0..1), how far across (-1 is the left hand
 * side looking along it), how much the light from the upper left falls on it (-1..1), and how many pixels it is from the start.
 */
export const strand = (
  b: Bitmap,
  spine: readonly P2[],
  half: (t: number) => number,
  paint: (t: number, k: number, lit: number, along: number) => number,
  mat: number = MAT.solid,
): Bitmap => {
  const len: number[] = [0];
  for (let i = 1; i < spine.length; i++) len.push(len[i - 1]! + Math.hypot(spine[i]![0] - spine[i - 1]![0], spine[i]![1] - spine[i - 1]![1]));
  const all = len[len.length - 1]!;
  let most = 0;
  for (let i = 0; i <= 40; i++) most = Math.max(most, half(i / 40));
  most += 1;
  const xs = spine.map((p) => p[0]);
  const ys = spine.map((p) => p[1]);
  const n = spine.length - 1;
  const dxs = xs.map((x, i) => (xs[i + 1] ?? x) - x);
  const dys = ys.map((y, i) => (ys[i + 1] ?? y) - y);
  const l2s = dxs.map((dx, i) => dx * dx + dys[i]! * dys[i]! || 1e-6);
  const x1 = Math.min(b.w - 1, Math.ceil(Math.max(...xs) + most));
  const y1 = Math.min(b.h - 1, Math.ceil(Math.max(...ys) + most));
  for (let y = Math.max(0, Math.floor(Math.min(...ys) - most)); y <= y1; y++) {
    for (let x = Math.max(0, Math.floor(Math.min(...xs) - most)); x <= x1; x++) {
      // The nearest piece first, and only then how it lies.
      let near = Infinity;
      let i = 0;
      let u = 0;
      let ex = 0;
      let ey = 0;
      for (let q = 0; q < n; q++) {
        const dx = dxs[q]!;
        const dy = dys[q]!;
        const px = x + 0.5 - xs[q]!;
        const py = y + 0.5 - ys[q]!;
        const along = (px * dx + py * dy) / l2s[q]!;
        const v = along > 1 ? 1 : along > 0 ? along : 0;
        const fx = px - dx * v;
        const fy = py - dy * v;
        const d2 = fx * fx + fy * fy;
        if (d2 >= near) continue;
        near = d2;
        i = q;
        u = v;
        ex = fx;
        ey = fy;
      }
      const best = Math.sqrt(near);
      const t = (len[i]! + Math.sqrt(l2s[i]!) * u) / all;
      const k = dxs[i]! * ey - dys[i]! * ex > 0 ? best : -best;
      const lit = best < 1e-6 ? 0 : (-ex * 0.6 - ey * 0.8) / best;
      const r = half(t);
      if (r <= 0 || best > r) continue;
      const c = paint(t, k / r, (lit * best) / r, t * all);
      if (c >= 0) b.px(x, y, c, mat);
    }
  }
  return b;
};

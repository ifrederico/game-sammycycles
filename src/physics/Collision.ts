import { clamp } from '../utils/Math.ts';
import type { Curve, Platform } from './TerrainPhysics.ts';

/**
 * Swept one-way test for a single contact point that moved from (ax, ay) to (bx, by) during one step.
 * Comparing which side of the curve each end is on makes tunnelling impossible at any speed.
 */
export const crossesFromAbove = (p: Platform, ax: number, ay: number, bx: number, by: number): boolean => {
  if (bx < p.x0 || bx > p.x1) return false;
  const before = p.curve.y(clamp(ax, p.x0, p.x1));
  if (ay < before - 0.02) return false;
  return by < p.curve.y(bx);
};

/** How far a point is below the solid road. Negative or zero means clear; gaps are never solid. */
export const groundDepth = (ground: Curve, x: number, y: number): number => {
  const s = ground.find(x);
  if (s.gap) return -Infinity;
  return s.y(clamp(x, s.x0, s.x1)) - y;
};

/**
 * Finds the x on `curve` whose contact point sits directly under a centre of mass at (cx, cy) held `h`
 * above the road along the road's normal. Two fixed-point steps are plenty for slopes under 60 degrees.
 */
export const footprintX = (curve: Curve, cx: number, h: number, lo: number, hi: number): number => {
  let x = clamp(cx, lo, hi);
  for (let i = 0; i < 3; i++) {
    const m = curve.slope(x);
    x = clamp(cx + (h * m) / Math.sqrt(1 + m * m), lo, hi);
  }
  return x;
};

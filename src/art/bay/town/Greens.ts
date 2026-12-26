import type { Atlas } from '../../Atlas.ts';
import type { Ramp } from '../../Palette.ts';
import { Pen, furnish } from '../../StreetArt.ts';

/** What grows by the kerb: palms. */

const PALM: Ramp = [0x24463f, 0x3a6a4a, 0x5a8f52, 0x86b566, 0xc0d98c];
const STRAW: Ramp = [0x5a4438, 0x86674a, 0xb08d60, 0xcfae7c, 0xe8d0a4];
const TRUNK: Ramp = [0x4a3a40, 0x6d5650, 0x957a68, 0xb79c84, 0xd6bfa4];

/** A trunk from the ground up to (x1, y1), bent like a drawn bow, with the rings old leaves have left. */
const trunk = (b: Pen, x0: number, y0: number, x1: number, y1: number, wide: number, slim: number, bend: number, t: Ramp, rings: number): void => {
  for (let y = y0; y >= y1; y--) {
    const u = (y0 - y) / (y0 - y1);
    const w = Math.round(wide + (slim - wide) * Math.min(1, u * 1.6));
    const x = Math.round(x0 + (x1 - x0) * u + Math.sin(u * Math.PI) * bend - w / 2);
    b.hline(x, y, w, t[2]).dot(x, y, t[3]).dot(x + w - 1, y, t[1]);
    if ((y0 - y) % rings === 0) b.hline(x + 1, y, w - 1, t[1]);
  }
};

/** One feather leaf: a rib that rises, bends over and hangs, with leaflets on both sides. */
const feather = (b: Pen, x: number, y: number, a: number, len: number, droop: number, leaf: number, t: Ramp, tone: number): void => {
  let px = x;
  let py = y;
  let vx = Math.cos(a);
  let vy = -Math.sin(a);
  for (let i = 0; i < len; i++) {
    const u = i / len;
    const l = Math.round(leaf * Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.14)));
    if (i > 2) b.line(px, py, px - vx * 1.5 + Math.sign(vx) * 0.5, py + l, t[Math.max(0, tone - 1)]!);
    if (i > 3 && i % 2 === 0 && vy > -0.8) b.line(px, py, px + vx, py - l * 0.4, t[Math.min(4, tone + 1)]!);
    b.dot(px, py, t[Math.min(4, tone + (u < 0.6 ? 1 : 0))]!);
    px += vx;
    py += vy;
    vy += droop / len;
    const n = Math.hypot(vx, vy);
    vx /= n;
    vy /= n;
  }
};

const palms = (atlas: Atlas): void => {
  // Two fan palms, tall and slim, with a beard of dry leaves.
  for (const [v, tall, bend, r] of [[0, 122, 3, 11], [1, 98, -3, 10]] as const) {
    const b = new Pen(64, tall + 26);
    const g = tall + 25;
    const cx = 32;
    const cy = 24;
    trunk(b, cx - bend, g, cx, cy, 7, 3, bend, TRUNK, 6);
    for (let k = 0; k < 9; k++) b.line(cx - 4 + k, cy + 2, cx - 5 + k * 1.2, cy + 15 + ((k * 5) % 5), STRAW[1 + (k % 3)]!);
    for (const a of [-0.75, 3.89]) feather(b, cx, cy, a, r + 3, 0.5, 4, PALM, 0);
    for (const a of [-0.15, 3.29]) feather(b, cx, cy, a, r + 10, 1.1, 4, PALM, 1);
    for (const a of [0.42, 2.72]) feather(b, cx, cy - 1, a, r + 14, 1.7, 4, PALM, 2);
    for (const a of [0.95, 2.19]) feather(b, cx, cy - 1, a, r + 13, 1.9, 4, PALM, 2);
    feather(b, cx, cy - 1, v ? 1.3 : 1.8, r + 7, 1.4, 3, PALM, 3);
    furnish(atlas, `palm-${v}`, b, cx - bend, 0.45);
  }
  // A date palm: short, thick, and a fountain of long feathers.
  const b = new Pen(100, 104);
  const cx = 50;
  trunk(b, cx, 103, cx, 40, 11, 9, 0, TRUNK, 4);
  for (let y = 46; y < 100; y += 4) for (let x = cx - 3; x < cx + 1; x += 4) b.dot(x + (y % 8 ? 2 : 0), y, TRUNK[3]).dot(x + (y % 8 ? 2 : 0), y + 1, TRUNK[0]);
  b.oval(cx, 41, 7, 5, STRAW[1]).oval(cx - 1, 40, 5, 3.4, STRAW[2]);
  for (const a of [-0.35, 3.5, 0.0, 3.14]) feather(b, cx, 38, a, 32, 1.5, 6, PALM, 1);
  for (const a of [0.5, 2.64, 0.28, 2.86]) feather(b, cx, 37, a, 40, 1.9, 7, PALM, 2);
  for (const a of [0.85, 2.3, 1.15, 1.95]) feather(b, cx, 36, a, 38, 1.9, 6, PALM, 2);
  for (const a of [1.4, 1.75]) feather(b, cx, 36, a, 30, 1.6, 4, PALM, 3);
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) b.dot(cx + s * (5 + (k % 3)), 42 + k, k % 2 ? 0xe59a3c : 0xc9702f);
  furnish(atlas, 'palm-2', b, cx, 0.45);
};

export const drawGreens = (atlas: Atlas): void => {
  palms(atlas);
};

import { Rng } from '../../../utils/Random.ts';
import type { Atlas } from '../../Atlas.ts';
import { Bitmap, mix } from '../../Bitmap.ts';
import type { Ramp } from '../../Palette.ts';
import { LEAF } from '../russianhill/parts.ts';

/** The gate of the park: two pillars of rough stone, and the low wall that goes round all of it. */
const STONE: Ramp = [0x6f6680, 0x8f8290, 0xab9b9c, 0xc2b3ac, 0xdccdc0];

/** What it carries: a ball, a small pyramid, a lantern. The next time round it is another one. */
export const CAPS = 3;
const pillar = (cap: number): Bitmap => {
  const b = new Bitmap(26, 68);
  const rng = new Rng(12 + cap);
  if (cap === 0) b.oval(13, 4.5, 4.5, 4.5, STONE[2]).oval(12, 3.5, 2.8, 2.6, STONE[4]).rect(15, 6, 3, 2, STONE[1]).rect(11, 8, 4, 2, STONE[1]);
  else if (cap === 1) b.poly([[13, 0], [20, 10], [6, 10]], STONE[3]).poly([[13, 0], [20, 10], [14, 10]], STONE[1]).vline(12, 1, 9, STONE[4]);
  else b.rect(9, 3, 8, 7, 0x4d6a62).rect(10, 4, 6, 5, 0xf6dfa6).vline(13, 4, 5, 0x4d6a62).rect(8, 2, 10, 1, 0x6f8f80).rect(10, 1, 6, 1, 0x6f8f80).rect(12, 0, 2, 1, 0x6f8f80);
  b.rect(9, 10, 8, 1, STONE[4]).rect(6, 11, 14, 1, STONE[4]).rect(4, 12, 18, 2, STONE[3]).rect(17, 11, 4, 3, STONE[2]);
  b.rect(1, 14, 24, 4, STONE[3]).hline(1, 14, 24, STONE[4]).hline(1, 17, 24, STONE[0]).rect(20, 15, 5, 2, STONE[2]);
  // The shaft: courses of big blocks, no two alike, and its shaded side.
  b.rect(4, 18, 18, 44, STONE[2]);
  for (let y = 18, row = 0; y < 62; y += 7, row++) {
    const cut = row % 2 ? 12 : 8;
    for (const [x, w] of [[4, cut - 4], [cut, 18 - cut]] as const) {
      const tone = rng.chance(0.4) ? STONE[3] : rng.chance(0.4) ? mix(STONE[2], STONE[1], 0.45) : STONE[2];
      b.rect(x, y, w - 1, 6, tone).hline(x, y, w - 1, mix(tone, STONE[4], 0.45));
      if (rng.chance(0.5)) b.rect(x + rng.int(1, Math.max(1, w - 5)), y + 3, 2, 1, STONE[1]);
      b.vline(x + w - 1, y, 6, STONE[1]);
    }
    b.hline(4, y + 6, 14, STONE[1]);
    b.rect(18, y, 4, 6, row % 2 ? STONE[1] : mix(STONE[1], STONE[2], 0.35)).hline(18, y + 6, 4, STONE[0]);
  }
  b.vline(4, 18, 44, STONE[4]).hline(4, 18, 18, STONE[1]);
  b.rect(1, 60, 24, 8, STONE[2]).hline(1, 60, 24, STONE[4]).rect(19, 61, 6, 7, STONE[1]);
  return b;
};

/** Ivy that has climbed one side of it. It is drawn over the pillar. */
const ivy = (): Bitmap => {
  const b = new Bitmap(16, 44);
  const rng = new Rng(4);
  for (let y = 0; y < 44; y++) {
    const half = 1.5 + (y / 44) * 4.5 + Math.sin(y * 0.5) * 1.2;
    const cx = 5 + Math.sin(y * 0.16) * 2;
    for (let x = Math.floor(cx - half); x < cx + half; x++) if (rng.chance(y < 6 ? 0.5 : 0.94)) b.px(x, y, (x * 3 + y * 5) % 7 < 2 ? LEAF[3] : x > cx + half * 0.3 ? LEAF[1] : LEAF[2]);
  }
  return b;
};

/** Field stones in mortar under a flat coping. It goes on side by side. */
const WALL_W = 96;
export const WALL_H = 26;
const wall = (): Bitmap => {
  const b = new Bitmap(WALL_W, WALL_H);
  const rng = new Rng(9);
  b.rect(0, 0, WALL_W, WALL_H, STONE[1]);
  for (let row = 0, y = 4; y < WALL_H; row++, y += 6) {
    let x = -((row * 5) % 11);
    const first = x;
    while (x < WALL_W + first) {
      const w = Math.min(rng.int(8, 14), WALL_W + first - x);
      const tone = rng.pick([STONE[2], STONE[2], STONE[3], mix(STONE[2], STONE[1], 0.5), 0xb4a08e]);
      for (const at of [x, x + WALL_W]) {
        b.rect(at, y, w - 1, 5, tone).hline(at + 1, y, w - 3, mix(tone, STONE[4], 0.4));
        for (const [cx, cy] of [[0, 0], [w - 2, 0], [0, 4], [w - 2, 4]] as const) b.px(at + cx, y + cy, STONE[1]);
      }
      x += w;
    }
  }
  b.rect(0, 0, WALL_W, 3, STONE[3]).hline(0, 0, WALL_W, STONE[4]).hline(0, 3, WALL_W, STONE[0]);
  for (let x = 15; x < WALL_W; x += 24) b.vline(x, 1, 2, STONE[1]);
  return b;
};

/** The sea wall of the beach: pale concrete with a round top. */
const SEA_WALL: Ramp = [0x7d7488, 0xa69a9e, 0xc6b9b2, 0xd9cdc2, 0xeee3d4];
const seaWall = (): Bitmap => {
  const b = new Bitmap(WALL_W, WALL_H);
  b.rect(0, 0, WALL_W, WALL_H, SEA_WALL[2]);
  b.rect(0, 0, WALL_W, 4, SEA_WALL[3]).hline(0, 0, WALL_W, SEA_WALL[4]).hline(0, 4, WALL_W, SEA_WALL[0]).hline(0, 5, WALL_W, SEA_WALL[1]);
  for (let x = 0; x < WALL_W; x += 32) b.vline(x + 7, 1, WALL_H - 1, SEA_WALL[1]).vline(x + 8, 1, WALL_H - 1, SEA_WALL[3]);
  for (const [x, y, w] of [[14, 10, 9], [46, 13, 12], [78, 9, 8], [20, 17, 6], [60, 19, 9]] as const) b.hline(x, y, w, SEA_WALL[1]);
  return b;
};

export const drawGate = (atlas: Atlas): void => {
  for (let k = 0; k < CAPS; k++) atlas.add(`bd-pillar-${k}`, pillar(k));
  atlas.add('bd-ivy', ivy(), 5, 44);
  atlas.add('bd-wall', wall(), 0, 0);
  atlas.add('bd-seawall', seaWall(), 0, 0);
};

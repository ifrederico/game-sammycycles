import type { Atlas } from '../Atlas.ts';
import { Bitmap, mix } from '../Bitmap.ts';
import type { Ramp } from '../Palette.ts';
import { Rng } from '../../utils/Random.ts';
import { LEAF } from './russianhill/parts.ts';

/** The wall under everything that stands in the open on a slope. One pattern that goes on side by side. */
const W = 144;
const H = 112;
const STONE: Ramp = [0x6f6680, 0x8f8290, 0xab9b9c, 0xbcaca8, 0xd8c8bc];

const stones = (): Bitmap => {
  const b = new Bitmap(W, H);
  const rng = new Rng(3);
  b.rect(0, 0, W, H, STONE[2]);
  for (let row = 0, y = 4; y < H; y += 8, row++) {
    for (let k = 0; k < 8; k++) {
      const x = k * 18 + (row % 2) * 9;
      const tone = rng.chance(0.3) ? STONE[3] : rng.chance(0.25) ? mix(STONE[2], STONE[1], 0.4) : STONE[2];
      // What goes over the right edge comes in again on the left.
      for (const at of [x, x - W]) b.rect(at + 1, y, 17, 7, tone).vline(at, y, 7, STONE[1]);
    }
    b.hline(0, y + 7, W, STONE[1]);
  }
  return b.rect(0, 0, W, 3, STONE[3]).hline(0, 0, W, STONE[4]).hline(0, 3, W, STONE[0]);
};

const ivy = (): Bitmap => {
  const b = new Bitmap(W, 28);
  const rng = new Rng(8);
  for (let x = 5; x < W - 16; x += rng.int(18, 44)) {
    const w = rng.int(7, 15);
    for (let i = 0; i < w; i++) {
      const long = Math.round((8 + rng.int(0, 7)) * Math.sin((Math.PI * (i + 1)) / (w + 1)) ** 0.6 + rng.int(0, 4));
      b.vline(x + i, 0, long, i % 3 ? LEAF[1] : LEAF[2]);
      if (i % 2) b.rect(x + i, 1 + rng.int(0, long), 2, 1, LEAF[3]);
    }
  }
  return b;
};

export const drawFooting = (atlas: Atlas): void => {
  atlas.add('footing', stones(), 0, 0);
  atlas.add('footing-ivy', ivy(), 0, 1);
};

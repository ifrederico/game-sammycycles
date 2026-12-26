import type { Bitmap } from '../Bitmap.ts';
import type { Pack } from './Pack.ts';
import { drawCity } from './twinpeaks/City.ts';
import { drawHills } from './twinpeaks/Hills.ts';
import { drawVerge } from './twinpeaks/Verge.ts';

/** Two golden hills with a road round them, fog between them, and the mast behind. */
const card = (b: Bitmap): void => {
  [0x6f9dbd, 0xa9bcb4, 0xeacb98, 0xf8bd74].forEach((c, i) => {
    b.rect(0, i * 5, 50, 6, c);
  });
  b.oval(5, 14, 4, 4, 0xfff0c0);
  // Bay, far shore and the first roofs of the city.
  b.rect(0, 17, 50, 2, 0xa58fa8).rect(0, 19, 50, 2, 0x7fa9c6).rect(0, 21, 50, 11, 0xd8b7a0);
  for (let i = 0; i < 50; i += 2) b.rect(i, 21 + ((i * 7) % 5), 2, 2, [0xf7e8cb, 0xe9bd9c, 0xb397a0][(i * 5) % 3]!);
  for (const [x, h] of [[13, 7], [16, 10], [19, 8], [21, 6]] as const) b.rect(x, 21 - h, 2, h, 0xe9cfb4).rect(x + 1, 21 - h, 1, h, 0xa58d99);
  // The mast: three legs, a waist, and three prongs.
  const red = 0xd2553e;
  const pale = 0xfff0dc;
  for (let y = 1; y < 24; y++) {
    const half = y < 8 ? 4 : y < 13 ? 4 - (y - 8) * 0.4 : 2 + (y - 13) * 0.36;
    const c = Math.floor(y / 4) % 2 ? pale : red;
    b.px(39 - half, y, c);
    b.px(39 + half, y, c);
    b.px(39, y, y < 8 ? c : 0xb09aa0);
  }
  for (const [y, w] of [[8, 4], [13, 2], [18, 4]] as const) b.rect(39 - w, y, w * 2 + 1, 1, red);
  // The hills, bright towards the sun.
  for (let x = 0; x < 50; x++) {
    const hump = (at: number, w: number, h: number): number => h * Math.exp(-(Math.abs((x - at) / w) ** 2.2));
    const [a, c] = [hump(12, 11, 13), hump(35, 11, 11)];
    const top = Math.round(31 - Math.max(a, c));
    const u = a > c ? x - 12 : x - 35;
    b.vline(x, top, 32 - top, u < -4 ? 0xf6d98a : u < 4 ? 0xe2b058 : 0xb98148).vline(x, top, 1, 0xfbe6a4);
  }
  b.line(3, 29, 12, 25, 0x8a7580).line(12, 25, 19, 25, 0x8a7580);
  b.oval(24, 27, 5, 2.5, 0xfff3dc).oval(28, 29, 6, 2.5, 0xf6dfc8).oval(21, 30, 5, 2, 0xfff3dc);
  b.rect(38, 25, 4, 2, 0x67744e).rect(7, 22, 3, 1, 0xb86a50);
};

export const TWIN_PEAKS: Pack = {
  backdrop: { mid: [], midProps: [], midFloors: [0, 0], far: [], farFloors: [0, 0], farStrip: null, sky: 'tp-bay', midStrip: 'tp-ridge' },
  card,
  draw: (atlas) => {
    drawCity(atlas);
    drawHills(atlas);
    drawVerge(atlas);
  },
};

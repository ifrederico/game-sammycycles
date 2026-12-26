import type { Bitmap } from '../../Bitmap.ts';
import { INTL } from './tower.ts';

/** The postcard: one tower, one cable, the sun, and clouds where the water should be. */
export const card = (b: Bitmap): void => {
  const s = INTL;
  [0x6f86b8, 0xa493bf, 0xe59ca2, 0xf8b98a, 0xffe0a4].forEach((c, i) => {
    b.rect(0, i * 5, 50, 6, c);
    if (i) b.dither(0, i * 5 - 1, 50, 2, c, 8);
  });
  b.oval(36, 17, 6, 6, 0xffeab4).oval(36, 17, 4, 4, 0xfffbe6);
  b.poly([[26, 25], [36, 19], [42, 21], [50, 16], [50, 26], [26, 26]], 0xa58f9c);
  b.rect(0, 25, 50, 7, 0xc9b3cc);
  for (const [x, y, rx, ry] of [[4, 24, 7, 3], [24, 25, 8, 3], [40, 24, 9, 3], [13, 28, 10, 3], [33, 29, 10, 3], [49, 28, 7, 3], [0, 30, 8, 3], [22, 32, 9, 3]] as const) {
    b.oval(x, y + 1, rx, ry, 0xb9a4c4).oval(x, y + 1, rx - 1, ry - 1, 0xe6cdd2).oval(x - 1, y, rx - 2, ry - 1.4, 0xfff6e4);
  }
  // Both halves of the cable, with what hangs from them.
  for (let x = 0; x < 50; x++) {
    const u = x < 15 ? (15 - x) / 26 : (x - 15) / 44;
    const y = Math.round(3 + 17 * (1 - (1 - Math.min(1, u)) ** 2));
    b.px(x, y, s[2]);
    if (x % 3 === 0) b.vline(x, y + 1, Math.max(0, 21 - y), s[2]);
  }
  for (const x of [11, 18]) b.rect(x, 2, 3, 28, s[2]).vline(x, 2, 28, s[4]).vline(x + 2, 2, 28, s[0]).rect(x, 1, 2, 1, s[3]);
  for (const y of [3, 9, 15]) b.rect(14, y, 4, 2, s[2]).hline(14, y, 4, s[3]).hline(14, y + 2, 4, s[0]);
  b.rect(0, 21, 50, 2, s[2]).hline(0, 21, 50, s[3]).hline(0, 23, 50, s[0]);
  for (let x = 1; x < 50; x += 4) b.vline(x, 24, 1, s[1]);
  // The clouds close over its feet.
  b.oval(17, 31, 10, 3, 0xb9a4c4).oval(17, 31, 9, 2.4, 0xe6cdd2).oval(16, 30, 7, 1.6, 0xfff6e4);
};

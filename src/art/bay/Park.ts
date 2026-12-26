import type { Bitmap } from '../Bitmap.ts';
import type { Pack } from './Pack.ts';
import { drawBackdrop } from './park/Backdrop.ts';
import { drawParkPeople } from './park/Life.ts';
import { drawSights } from './park/Sights.ts';
import { drawTrees } from './park/Trees.ts';

/** The postcard: the glasshouse among dark cypresses, with its flower beds. */
const card = (b: Bitmap): void => {
  const [w, h] = [50, 32];
  for (let y = 0; y < h; y++) b.hline(0, y, w, y < 6 ? 0x62acd0 : y < 11 ? 0x86c2d8 : y < 15 ? 0xb4dada : 0xdcead4);
  b.rect(0, 14, w, 9, 0x4f7f5c);
  for (const [x, y, r] of [[2, 15, 5], [11, 16, 4], [39, 16, 4], [47, 15, 5]] as const) b.oval(x, y, r, r * 0.7, 0x5f9468);
  b.rect(0, 22, w, 10, 0x8cbc62).hline(0, 22, w, 0xaed478);
  // White wood and pale glass.
  b.oval(25, 11, 8, 8, 0xfdf6e6).rect(8, 15, 34, 8, 0xf6f0e0).rect(18, 11, 14, 12, 0xfdf6e6).rect(30, 12, 2, 11, 0xd6d4d0).rect(16, 11, 18, 1, 0xd6d4d0);
  for (let x = 9; x < 41; x += 2) if (x < 17 || x > 32) b.rect(x, 16, 1, 5, x < 25 ? 0x9cc8d2 : 0x7fa9b8);
  for (let y = 4; y < 10; y++) for (const x of [19, 21, 23, 26, 28, 30]) if (Math.hypot(x + 0.5 - 25, y + 0.5 - 11) < 7.2) b.rect(x, y, x === 23 ? 2 : 1, 1, x < 25 ? 0xb4dce0 : 0x86b4c2);
  b.rect(24, 1, 2, 3, 0xfdf6e6).rect(23, 16, 4, 7, 0x6f9fb0).vline(25, 16, 7, 0xfdf6e6);
  b.rect(19, 13, 3, 2, 0x9cc8d2).rect(28, 13, 2, 2, 0x7fa9b8);
  for (const [y, x0, colors] of [[25, 10, [0xf04444, 0xf6be38]], [27, 7, [0xfff3d9, 0xef709d]], [29, 4, [0xf6be38, 0xf04444]]] as const) for (let x = x0, i = 0; x < w - x0; x += 3, i++) b.rect(x, y, 2, 1, colors[i % 2]!);
  // One old cypress in front, blown to one side.
  b.rect(5, 13, 2, 19, 0x4a3a44).line(6, 17, 11, 11, 0x4a3a44);
  for (const [x, y, rx] of [[6, 11, 7], [11, 8, 6], [5, 6, 6], [9, 3, 5]] as const) b.oval(x, y, rx, 2.2, 0x23463f).oval(x - 1, y - 0.8, rx - 2, 1, 0x4b7a52);
};

export const PARK: Pack = {
  backdrop: { mid: [], midProps: [], midFloors: [0, 0], far: [], farFloors: [0, 0], farStrip: 'pk-far', midStrip: 'pk-woods', sky: 'pk-sky' },
  card,
  draw: (atlas) => {
    drawTrees(atlas);
    drawBackdrop(atlas);
    drawSights(atlas);
    drawParkPeople(atlas);
  },
};

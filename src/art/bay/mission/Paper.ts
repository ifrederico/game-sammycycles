import type { Atlas } from '../../Atlas.ts';
import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { C, type Ramp } from '../../Palette.ts';
import { SOFT, box, coping, glass, type Block } from '../../SkylineArt.ts';
import type { Draw } from '../Pack.ts';
import { CREAM, paint } from './Kit.ts';

/** Paper, cut with scissors: the flags over the street, and the postcard. And the houses one street further back. */

export const FLAGS = [0xf0407c, 0xff9a2e, 0x25c4b8, 0x9a5ad0, 0xffd23e, 0xf0508c] as const;
/** Pixels from flag to flag, and how much a piece of cord may climb over that distance. */
export const PITCH = 12;
export const CLIMB = 8;

/** What the scissors took away: a flower, a bird, a sun. */
const HOLES = [
  ['..........', '..##..##..', '...#..#...', '.#..##..#.', '...#..#...', '..##..##..'],
  ['..........', '.#......#.', '...####...', '..##..##..', '...####...', '.#......#.'],
  ['..........', '....##....', '..#....#..', '.##.##.##.', '..#....#..', '....##....'],
] as const;

export const drawPaper = (atlas: Atlas): void => {
  FLAGS.forEach((c, k) => {
    for (const sway of [-1, 0, 1]) {
      const b = new Bitmap(12, 12);
      for (let y = 0; y < 11; y++) {
        const x = 1 + (y > 6 ? sway : y > 2 && sway ? Math.sign(sway) * (y > 4 ? 1 : 0) : 0);
        for (let i = 0; i < 10; i++) {
          if (HOLES[k % 3]![y - 1]?.[i] === '#' || (y === 10 && i % 3 === 2) || (y === 9 && i % 6 === 5)) continue;
          b.px(x + i, y, y === 0 ? mix(c, C.paper, 0.45) : i > 7 ? mix(c, 0x4a2458, 0.25) : c);
        }
      }
      atlas.add(`mi-flag-${k}-${sway + 1}`, b, 6, 0);
    }
  });
  for (let k = -CLIMB; k <= CLIMB; k++) {
    const b = new Bitmap(PITCH + 1, Math.abs(k) + 1);
    b.line(0, k > 0 ? k : 0, PITCH, k > 0 ? 0 : -k, 0x4a3050);
    atlas.add(`mi-cord-${k + CLIMB}`, b, 0, k > 0 ? k : 0);
  }
  const pole = new Bitmap(4, 118).rect(1, 2, 2, 116, 0x6a4a78).vline(1, 2, 116, 0xa07898).rect(0, 0, 4, 3, 0xffc83c).rect(0, 113, 4, 5, 0x4a3458);
  atlas.add('mi-pole', pole);
};

/** Flat-roofed houses of the next block, with a curved Spanish parapet. */
const casa = (w: number, r: Ramp, wide: boolean): Block => ({
  w, h: 38,
  storey(b, y, row) {
    box(b, 0, y, w, 18, 6, r);
    for (let i = 0, x = 5; x < w - 14; i++, x += wide ? 17 : 13) {
      glass(b, x, y + 5, wide ? 9 : 6, 9, row * 5 + i, SOFT);
      b.hline(x - 1, y + 4, wide ? 11 : 8, CREAM[3]).hline(x - 1, y + 14, wide ? 11 : 8, CREAM[2]);
      if (wide) b.vline(x + 4, y + 5, 9, CREAM[2]);
    }
  },
  roof(b) {
    const m = (w - 6) >> 1;
    for (let k = 0; k < 9; k++) {
      const half = k < 5 ? 6 + k * 2 : 15 + k * 1.2;
      b.hline(m - half, 4 + k, half * 2, r[2]).rect(m - half, 4 + k, 2, 1, 0xe8804e);
    }
    b.hline(m - 6, 3, 12, 0xe8804e).oval(m, 9, 2.6, 2.6, r[0]);
    coping(b, 0, 12, w, 6, [0x6e2c34, 0x9e3d34, 0xcf5a3a, 0xe8804e, 0xf7ad74]);
    b.rect(0, 15, w - 6, 5, r[2]).rect(w - 6, 15, 6, 5, r[1]);
    this.storey(b, 20, 1);
  },
});
export const MIDS: Readonly<Record<string, Block>> = {
  'mi-casa-0': casa(52, paint(0xf0a868), true),
  'mi-casa-1': casa(46, paint(0x6ac0b8), false),
  'mi-casa-2': casa(58, paint(0xe88a9a), true),
  'mi-casa-3': casa(46, paint(0xf0d494), false),
};

/** The postcard: the white church, one palm, the sun, and paper flags over all of it. */
export const card: Draw = (b) => {
  for (const [y, h, c] of [[0, 8, 0x8a4a98], [8, 6, 0xd8507c], [14, 6, 0xf47a58], [20, 12, 0xffb84e]] as const) b.rect(0, y, 50, h, c);
  for (const [y, c] of [[7, 0xd8507c], [13, 0xf47a58], [19, 0xffb84e]] as const) b.dither(0, y - 1, 50, 2, c, 8);
  b.oval(12, 20, 6.5, 6.5, 0xfff0a8);
  b.rect(0, 25, 18, 5, 0xb04a78).rect(3, 23, 5, 4, 0xc85a78).rect(11, 22, 5, 5, 0x963e70);
  // Church.
  b.rect(20, 14, 26, 16, 0xfff3dc).rect(42, 14, 4, 16, 0xe0bcb4).poly([[18, 15], [33, 7], [48, 15]], 0xfff3dc);
  b.line(17, 15, 32, 7, 0xe06a40).line(33, 7, 48, 15, 0xb8463a).line(17, 14, 32, 6, 0xf0905a).line(33, 6, 48, 14, 0xe06a40);
  for (const x of [25, 31, 37]) b.rect(x, 14, 4, 5, 0x5a3458).rect(x + 1, 15, 2, 2, 0xffc83c);
  b.hline(19, 20, 28, 0xe0bcb4);
  for (const x of [21, 26, 38, 43]) b.rect(x, 21, 2, 9, 0xffffff - 0x050a18).vline(x + 2, 21, 9, 0xd8b4b4);
  b.rect(31, 23, 5, 7, 0x8a4038).hline(32, 22, 3, 0x8a4038);
  // Palm.
  b.vline(12, 12, 18, 0x6a3a58).vline(13, 14, 16, 0x8a5060);
  for (const [x, y] of [[5, 12], [7, 8], [17, 8], [19, 12], [12, 6]] as const) b.line(12, 10, x, y, 0x2c6a60).line(12, 11, x, y + 1, 0x3f8a68);
  b.rect(0, 30, 50, 2, 0x5a3a68).hline(0, 30, 50, 0x9a5a7c);
  for (let x = 0; x < 50; x++) {
    const y = 1 + Math.round(3 * (1 - ((x - 25) / 25) ** 2));
    b.px(x, y, 0x3a2450);
    if (x % 5 !== 4) b.vline(x, y + 1, x % 5 === 0 || x % 5 === 2 ? 3 : 4, FLAGS[Math.floor(x / 5) % 5]!, MAT.solid);
  }
};

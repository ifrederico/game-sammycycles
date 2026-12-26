import type { Atlas } from '../../Atlas.ts';
import { C, R, type Ramp } from '../../Palette.ts';
import { GLOW, IRON, LAMPLIGHT, Pen, furnish, hull, label, panel, post, raise } from '../../StreetArt.ts';

/** What stands on the pavement. Edged in its own shade, not in ink, so that it stays behind Sammy. */

const CREAMIRON: Ramp = [0x8a7a78, 0xc0ab93, 0xe6d3ae, 0xf5e8c8, 0xfff8e6];
const GOLD: Ramp = [0x8a5630, 0xc68a38, 0xeeb847, 0xfad676, 0xfff0ba];
const LACQUER: Ramp = [0x6a2036, 0x9f2f3a, 0xd14540, 0xe97360, 0xf8ad8e];
const BROWN: Ramp = [0x3f2a2e, 0x5c3c36, 0x7d5242, 0xa0715a, 0xcfa587];
const GLOBE = 0xfff6dc;

/** The cream iron lamp of the shopping streets: a fluted post, two arms, two globes. */
const golden = (atlas: Atlas): void => {
  const b = new Pen(36, 92);
  const t = CREAMIRON;
  const cx = 18;
  post(b, cx - 1, 20, 3, 56, t);
  b.vline(cx, 24, 50, t[1]);
  // Rings, a collar, and a stepped foot.
  for (const y of [28, 52, 72]) b.rect(cx - 2, y, 5, 2, t[3]).hline(cx - 2, y + 1, 5, t[1]);
  panel(b, cx - 3, 74, 7, 10, t);
  b.vline(cx - 1, 76, 7, t[1]).vline(cx + 1, 76, 7, t[1]);
  panel(b, cx - 5, 84, 11, 3, t);
  panel(b, cx - 6, 87, 13, 3, t);
  // The yoke, with a scroll under each arm.
  b.hline(6, 21, 25, t[3]).hline(6, 22, 25, t[1]);
  for (const s of [-1, 1]) {
    b.line(cx + s * 2, 30, cx + s * 9, 23, t[2]).dot(cx + s * 5, 24, t[3]).dot(cx + s * 6, 25, t[1]);
    const gx = cx + 0.5 + s * 11;
    b.rect(gx - 2.5, 17, 5, 4, t[2]).hline(gx - 3.5, 16, 7, t[3]).hline(gx - 2.5, 19, 5, t[1]);
    b.oval(gx, 10.5, 5.6, 5.8, LAMPLIGHT, GLOW).oval(gx - 0.8, 9.4, 3.6, 3.8, GLOBE, GLOW);
    b.rect(gx - 1.5, 3, 3, 2, t[2]).dot(gx - 0.5, 2, t[3]);
  }
  // A tall finial between them.
  b.rect(cx - 1, 11, 3, 10, t[2]).vline(cx - 1, 11, 10, t[3]).rect(cx - 2, 14, 5, 2, t[3]).oval(cx + 0.5, 9, 2, 2.4, GOLD[3]).dot(cx, 5, GOLD[4]).dot(cx, 6, GOLD[3]);
  furnish(atlas, 'lamp-golden', b, cx);
};

const DRAGON = [
  '......yy......',
  '..y..gggg.....',
  '...yggGGgg....',
  '...ggGwkGggg..',
  '..yggGGGGGrrr.',
  '..ggGG.gggww..',
  '.yggG...ggrr..',
  '..ggG.....w...',
  '.yggGG........',
  '..gggGG..gg...',
  '.y.gggGG.g....',
  '....gggGGg....',
  '...y.gggGG....',
  '......gggGG...',
  '....y..ggGG...',
  '.......ggGG...',
  '......gggGy...',
  '....gggGG.....',
  '..gggGG.y.....',
  '.ggGG.........',
  '.gg...........',
  '..gg..........',
] as const;

/** Chinatown's lamp: a red post, a golden dragon on either side, and a lantern under a small temple roof. */
const dragons = (atlas: Atlas): void => {
  const b = new Pen(44, 94);
  const cx = 22;
  const t = LACQUER;
  const jade: Ramp = [0x1b4a46, 0x26705c, 0x37957a, 0x64b896, 0xaadfbe];
  post(b, cx - 2, 30, 4, 46, t);
  b.vline(cx - 1, 32, 44, t[3]);
  for (const y of [55, 72]) b.rect(cx - 3, y, 6, 3, GOLD[2]).hline(cx - 3, y, 6, GOLD[4]).hline(cx - 3, y + 2, 6, GOLD[1]);
  panel(b, cx - 5, 76, 10, 9, jade);
  b.rect(cx - 2, 78, 4, 4, GOLD[2]).rect(cx - 1, 79, 2, 2, t[2]);
  panel(b, cx - 6, 85, 12, 3, jade);
  panel(b, cx - 7, 88, 14, 4, t);
  // The dragons rise along the post and look out over the street.
  const key = { g: GOLD[2], G: GOLD[4], y: jade[2], w: C.paper, k: 0x2a2036, r: t[2] };
  const d = new Pen(14, 22).art(0, 0, DRAGON, key);
  b.blit(d, cx + 1, 32).blit(d, cx - 15, 32, true);
  // The lantern: six panes, a flared roof, a golden ball.
  b.rect(cx - 7, 28, 14, 2, GOLD[2]).hline(cx - 7, 28, 14, GOLD[4]).hline(cx - 5, 30, 10, GOLD[1]);
  b.rect(cx - 6, 14, 12, 14, LAMPLIGHT, GLOW).rect(cx - 5, 16, 6, 9, GLOBE, GLOW);
  for (const x of [cx - 6, cx - 2, cx + 1, cx + 5]) b.vline(x, 14, 14, t[1]);
  b.hline(cx - 6, 14, 12, t[1]).hline(cx - 6, 20, 12, t[1]);
  hull(b, raise(b, [[cx - 11, 82], [cx - 9, 80], [cx + 9, 80], [cx + 11, 82], [cx + 6, 84], [cx + 2, 89], [cx - 2, 89], [cx - 6, 84]]), jade);
  b.rect(cx - 12, 10, 2, 2, GOLD[3]).rect(cx + 10, 10, 2, 2, GOLD[2]).hline(cx - 9, 13, 18, GOLD[1]);
  b.oval(cx, 3.5, 2, 2, GOLD[3]).dot(cx - 1, 2, GOLD[4]);
  furnish(atlas, 'lamp-dragon', b, cx);
};

const hydrant = (atlas: Atlas): void => {
  const b = new Pen(14, 20);
  const t: Ramp = [0x7f8498, 0xb4b7c4, 0xe6e1d8, 0xf5f0e4, 0xfffaf0];
  b.rect(4, 6, 6, 11, t[2]).vline(4, 6, 11, t[4]).vline(9, 6, 11, t[1]);
  b.rect(5, 2, 4, 3, t[3]).hline(4, 4, 6, t[2]).rect(6, 1, 2, 1, t[4]).hline(3, 6, 8, t[3]).hline(3, 7, 8, t[1]);
  b.rect(2, 9, 2, 4, t[2]).rect(10, 9, 2, 4, t[1]).rect(6, 9, 2, 3, R.sky[1]).rect(3, 16, 8, 2, t[2]).hline(3, 17, 8, t[1]);
  furnish(atlas, 'hydrant-white', b, 7);
};

/** The brown sign of a cable car stop. */
const cableSign = (atlas: Atlas): void => {
  const b = new Pen(38, 58);
  post(b, 18, 24, 2, 33, IRON);
  panel(b, 2, 2, 34, 28, BROWN);
  b.frame(3, 3, 32, 26, C.cream);
  // The car itself in one colour.
  b.art(8, 6, [
    '..cccccccccccccccccc..',
    'cccccccccccccccccccccc',
    '.c..c..c..c....c....c.',
    '.c..c..c..c....c....c.',
    '.cccccccccc....c....c.',
    '.ccccccccccccccccccccc',
    '.ccccccccccccccccccccc',
    '...cc..cc......cc.cc..',
  ], { c: C.paper });
  label(b, 19, 16, 'CABLE', C.paper);
  label(b, 19, 22, 'CAR', C.paper);
  furnish(atlas, 'cable-sign', b, 19);
};

export const drawFurniture = (atlas: Atlas): void => {
  for (const draw of [golden, dragons, hydrant, cableSign]) draw(atlas);
};

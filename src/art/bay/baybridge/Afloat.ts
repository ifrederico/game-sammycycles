import { MAT, mix, type Bitmap } from '../../Bitmap.ts';
import { R, ramp } from '../../Palette.ts';
import { Canvas } from '../../SkylineArt.ts';

const HULL = ramp(0xd8dde8);
const LIT = 0xffe0a0;

/** The last ferry home: two decks of lit windows. */
export const ferry = (): Bitmap => {
  const b = new Canvas(132, 44);
  const s = HULL;
  const navy = ramp(0x3f6a94);
  b.poly([[0, 28], [132, 28], [124, 43], [9, 43]], navy[2]).hline(1, 28, 130, s[4]).hline(2, 29, 128, s[2]).hline(8, 42, 116, navy[0]).hline(5, 36, 122, navy[1]);
  b.rect(8, 17, 114, 11, s[2]).hline(8, 16, 114, s[4]).rect(112, 17, 10, 11, s[1]).hline(8, 27, 114, s[0]);
  b.rect(20, 6, 84, 10, s[2]).hline(18, 5, 90, s[4]).rect(96, 6, 8, 10, s[1]).hline(20, 15, 84, s[0]);
  for (let x = 12; x < 110; x += 8) b.rect(x, 20, 6, 5, LIT, MAT.glow).vline(x, 20, 5, 0xfff2cf, MAT.glow);
  for (let x = 24; x < 82; x += 8) b.rect(x, 8, 6, 4, LIT, MAT.glow).vline(x, 8, 4, 0xfff2cf, MAT.glow);
  // Somebody sits by the window and looks up at the lights.
  for (const [x, y] of [[29, 22], [62, 22], [86, 22], [50, 9]] as const) b.rect(x, y, 2, 3, 0x7a5a58);
  // The bridge, a funnel, a mast.
  b.rect(84, 1, 16, 5, s[3]).hline(83, 0, 18, s[4]).rect(87, 2, 11, 2, R.sky[1]);
  b.rect(44, 0, 9, 6, navy[2]).vline(44, 0, 6, navy[3]).rect(50, 0, 3, 6, navy[1]);
  b.rect(127, 24, 2, 2, 0x7dffb0, MAT.glow).rect(3, 24, 2, 2, 0xff5a4a, MAT.glow).rect(91, 0, 2, 1, 0xffffff, MAT.glow);
  return b;
};

/** A buoy with a lamp on a cage, and on its deck a sea lion who has gone to bed. The second picture breathes in. */
export const buoy = (n: number): Bitmap => {
  const b = new Canvas(60, 52);
  const s = R.red;
  const fur = ramp(0xc08a60);
  // Cage and lamp.
  b.line(17, 32, 22, 10, s[1]).line(18, 32, 23, 10, s[2]).line(33, 32, 28, 10, s[1]).line(32, 32, 27, 10, s[1]).hline(20, 20, 11, s[2]).line(20, 30, 29, 21, s[1]);
  b.rect(20, 8, 11, 3, s[2]).hline(20, 8, 11, s[4]).rect(23, 2, 5, 6, 0xfff0c0, MAT.glow).hline(22, 1, 7, s[1]);
  // Float.
  b.poly([[3, 38], [57, 38], [52, 49], [8, 49]], s[2]).rect(2, 36, 56, 3, s[3]).hline(2, 36, 56, s[4]).hline(3, 39, 54, s[0]).poly([[44, 40], [56, 40], [52, 49], [42, 49]], s[1]);
  b.rect(10, 42, 32, 3, HULL[3]);
  // Fast asleep: one long curve from the tail to the nose, chin on the edge.
  const t = new Canvas(60, 52);
  t.poly([[4, 35], [10, 30 - n], [20, 26 - n], [32, 24 - n], [42, 25], [48, 28], [50, 36], [6, 36]], fur[2]);
  t.oval(46, 30, 8, 5.6, fur[2]).oval(53, 32, 4, 3.2, fur[3]);
  t.poly([[8, 32 - n], [20, 26 - n], [32, 24 - n], [44, 25], [40, 28], [22, 29 - n]], fur[3]).hline(24, 25 - n, 12, fur[4]);
  t.poly([[30, 31], [38, 32], [34, 38], [24, 39]], fur[1]).poly([[0, 32], [6, 33], [6, 36], [1, 37]], fur[1]);
  t.hline(12, 35, 14, fur[1]);
  t.outline(0x141a30);
  // Closed eye, nose, whiskers.
  t.hline(46, 30, 4, 0x141a30).px(45, 29, 0x141a30).rect(55, 30, 2, 2, 0x141a30).px(53, 34, mix(fur[4], 0xffffff, 0.4)).px(51, 33, mix(fur[4], 0xffffff, 0.4)).px(43, 31, fur[0]);
  return b.blit(t, 0, 0);
};

import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { C, R } from '../../Palette.ts';
import { INTL } from './tower.ts';

/** Metres of railing in one sprite. It is laid along the road at a slant, so everything in it stays upright. */
export const rail = (): Bitmap => {
  const b = new Bitmap(48, 17);
  const r = INTL;
  for (let x = 2; x < 48; x += 4) b.vline(x, 3, 12, mix(r[1], r[2], 0.4));
  b.rect(0, 1, 48, 2, r[2]).hline(0, 1, 48, r[4]).hline(0, 3, 48, r[1]);
  b.rect(0, 14, 48, 2, r[1]).hline(0, 14, 48, r[2]);
  for (const x of [0, 24]) b.rect(x, 0, 3, 17, r[2]).vline(x, 0, 17, r[4]).vline(x + 2, 0, 17, r[1]).hline(x, 0, 3, r[4]);
  return b;
};

/** The walkway between the road and the railing, as long as a piece of the railing. The road covers its near edge. */
export const walkway = (): Bitmap => {
  const b = new Bitmap(48, 13);
  b.rect(0, 0, 48, 13, 0xb3a5ae).hline(0, 0, 48, 0x7d6f86).hline(0, 1, 48, 0x9a8c9c).hline(0, 2, 48, 0xc6b8bb);
  for (const x of [11, 35]) b.vline(x, 1, 12, 0x978a9b).vline(x + 1, 2, 11, 0xc6b8bb);
  return b;
};

/** The lamps of the bridge: a post that steps in as it rises, a bent arm, and a lantern of amber glass. */
export const lamp = (): Bitmap => {
  const b = new Bitmap(34, 94);
  const r = INTL;
  const post = (x: number, y: number, w: number, h: number): void => {
    b.rect(x, y, w, h, r[2]).vline(x, y, h, r[4]).vline(x + w - 1, y, h, r[0]).hline(x, y, w, r[4]);
    if (w > 4) b.vline(x + 2, y + 1, h - 1, r[1]);
  };
  post(22, 10, 4, 50);
  post(21, 46, 6, 26);
  post(20, 70, 8, 18);
  post(18, 87, 12, 6);
  // The arm leans out over the road in three steps.
  b.rect(19, 7, 7, 3, r[2]).hline(19, 7, 7, r[4]).rect(14, 5, 8, 3, r[2]).hline(14, 5, 8, r[4]).hline(16, 8, 4, r[1]).rect(8, 3, 9, 3, r[2]).hline(8, 3, 9, r[4]).rect(24, 8, 2, 4, r[1]);
  b.line(22, 18, 17, 8, r[1]);
  // Lantern.
  b.rect(4, 5, 10, 3, r[1]).hline(4, 5, 10, r[3]).rect(5, 8, 8, 9, 0xffd68a, MAT.glow).rect(5, 8, 3, 9, 0xfff0c4, MAT.glow).vline(9, 8, 9, r[1]).hline(5, 17, 8, r[1]).hline(7, 18, 4, r[2]);
  return b;
};

/** For looking at the ships: a long tube on a post. Put a coin in the yellow box. */
export const scope = (): Bitmap => {
  const b = new Bitmap(38, 40);
  const s = R.steel;
  const g = R.taxi;
  b.rect(14, 22, 5, 16, s[2]).vline(14, 22, 16, s[4]).rect(17, 22, 2, 16, s[1]).rect(10, 36, 13, 3, s[2]).hline(10, 36, 13, s[4]).hline(10, 38, 13, s[1]);
  b.rect(12, 20, 9, 9, C.taxi).hline(12, 20, 9, R.taxi[4]).vline(20, 21, 8, R.taxi[1]).rect(15, 23, 3, 1, 0x141a30);
  // The tube points up over the railing, thin where the eye goes and wide where the light comes in.
  for (let i = 0; i < 30; i++) {
    const half = i < 5 ? 2 : i < 17 ? 3 : 4.5;
    const y = Math.round(20 - i * 0.36 - half);
    const c = i < 2 || i === 16 || i > 26 ? g : s;
    for (let j = 0; j < half * 2; j++) b.px(4 + i, y + j, c[j < 1 ? 4 : j < half ? 3 : j < half * 2 - 2 ? 2 : 1]);
  }
  // Glass, with the morning in it.
  b.rect(34, 6, 2, 8, 0x9ad4e0).rect(34, 6, 1, 3, 0xfffdf0);
  b.outline(0x141a30);
  return b;
};

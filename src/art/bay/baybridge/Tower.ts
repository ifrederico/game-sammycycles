import { MAT, mix, type Bitmap } from '../../Bitmap.ts';
import { ramp, type Ramp } from '../../Palette.ts';
import { Canvas } from '../../SkylineArt.ts';

/** Silver paint. The night takes most of it away, so by day it is nearly white. */
export const SILVER = ramp(0xaab4c6);

const W = 84;
const CX = 42;
/** Rows from the top of the drawing to the saddle where the cable lies, and on to the deck. */
const SADDLE = 16;
const DECK = SADDLE + 168;
const FOOT = DECK + 64;
/** Rows where the legs are tied together. Between them stand the crosses: four over the road and one under it. */
const TIES = [SADDLE + 6, SADDLE + 46, SADDLE + 87, SADDLE + 128, DECK, FOOT - 8] as const;

/** Half the distance between the legs. They lean towards each other on their way up. */
const half = (y: number): number => 19 + Math.round((Math.max(0, y - SADDLE) / (FOOT - SADDLE)) * 9);
const thick = (y: number): number => (y < SADDLE + 87 ? 10 : 12);

/** A bar from corner to corner, lit along its upper edge. */
const bar = (b: Canvas, x0: number, y0: number, x1: number, y1: number, tone: readonly [number, number, number]): void => {
  for (let k = 0; k < 4; k++) b.line(x0, y0 + k, x1, y1 + k - 3, k === 0 ? tone[0] : k === 3 ? tone[2] : tone[1]);
};

export const tower = (): { bmp: Bitmap; ax: number; ay: number } => {
  const b = new Canvas(W, FOOT);
  const s: Ramp = SILVER;
  // Lamps at the foot of the legs reach about half way up.
  const glow = (y: number, c: number): number => mix(c, 0xfff0d2, y > DECK ? 0 : Math.max(0, Math.floor((y - SADDLE - 70) / 22)) * 0.09);
  for (let i = 0; i + 1 < TIES.length; i++) {
    const y0 = TIES[i]! + 5;
    const y1 = TIES[i + 1]! + 1;
    const h0 = half(y0) - 4;
    const h1 = half(y1) - 4;
    const y = (y0 + y1) / 2;
    bar(b, CX + h0, y0, CX - h1, y1, [glow(y, s[2]), glow(y, s[1]), s[0]]);
    bar(b, CX - h0, y0, CX + h1, y1, [glow(y, s[4]), glow(y, s[2]), s[1]]);
    // The plate where they cross.
    b.rect(CX - 4, Math.round(y) - 3, 8, 7, glow(y, s[2])).hline(CX - 4, Math.round(y) - 3, 8, s[4]).hline(CX - 4, Math.round(y) + 3, 8, s[1]);
  }
  for (const y of TIES) {
    const h = half(y);
    b.rect(CX - h, y, h * 2, 6, glow(y, s[2])).hline(CX - h, y, h * 2, s[4]).hline(CX - h, y + 5, h * 2, s[0]).hline(CX - h, y + 4, h * 2, s[1]);
  }
  for (const side of [-1, 1]) {
    for (let y = SADDLE - 1; y < FOOT; y++) {
      const w = thick(y);
      const x = CX + side * half(y) - w / 2;
      b.hline(x, y, w, glow(y, s[2])).hline(x, y, 2, s[4]).px(x + 2, y, glow(y, s[3])).hline(x + w - 3, y, 3, s[1]).px(x + w - 1, y, s[0]);
    }
    // A joint every so often: the legs are riveted boxes.
    for (let y = SADDLE + 26; y < FOOT; y += 20) {
      const w = thick(y);
      b.hline(CX + side * half(y) - w / 2 + 2, y, w - 3, s[1]);
    }
    // Rounded heads.
    const x = CX + side * 19;
    b.rect(x - 7, SADDLE - 1, 14, 4, s[2]).hline(x - 7, SADDLE - 1, 14, s[4]).hline(x - 7, SADDLE + 2, 14, s[0]);
    b.rect(x - 5, SADDLE - 4, 10, 3, s[2]).rect(x - 5, SADDLE - 4, 3, 3, s[4]).rect(x + 2, SADDLE - 4, 3, 3, s[1]).hline(x - 4, SADDLE - 5, 8, s[4]);
  }
  // The saddle over which the cable runs, and the lamp for the pilots.
  for (let k = -13; k < 13; k++) {
    const y = SADDLE - 4 + Math.round(9 * (1 - Math.sqrt(1 - ((k + 0.5) / 13.5) ** 2)));
    b.vline(CX + k, y, SADDLE + 12 - y, k < -7 ? s[3] : k > 6 ? s[1] : s[2]).px(CX + k, y, s[4]).px(CX + k, SADDLE + 11, s[0]);
  }
  b.vline(CX, 5, SADDLE - 9, s[1]).rect(CX - 1, 2, 3, 3, 0xff4a4a, MAT.glow).px(CX - 1, 2, 0xffb0a0, MAT.glow);
  // Feet on the pier.
  b.rect(CX - 38, FOOT - 5, 76, 5, s[1]).hline(CX - 38, FOOT - 5, 76, s[3]);
  return { bmp: b, ax: CX, ay: DECK };
};

/** Two shafts of concrete with a wall set back between them, all the way down to the water. */
export const pier = (): Bitmap => {
  const b = new Canvas(76, 48);
  const c = ramp(0x858ba2);
  b.rect(20, 0, 36, 48, c[1]).rect(20, 0, 4, 48, c[0]);
  for (const x of [2, 50]) {
    b.rect(x, 0, 24, 48, c[2]).rect(x, 0, 2, 48, c[4]).rect(x + 2, 0, 3, 48, c[3]).rect(x + 16, 0, 8, 48, c[1]).rect(x + 22, 0, 2, 48, c[0]);
    b.hline(x + 5, 23, 11, c[1]);
  }
  return b;
};

/** A slim mast with a flat lamp, its light as cold as the moon. */
export const lamp = (): Bitmap => {
  const b = new Canvas(15, 58);
  const s = SILVER;
  b.rect(6, 8, 2, 46, s[2]).vline(6, 8, 46, s[4]).vline(8, 30, 24, s[1]);
  b.rect(4, 54, 7, 4, s[1]).hline(4, 54, 7, s[3]);
  b.rect(1, 2, 13, 3, s[2]).hline(2, 1, 11, s[4]).rect(5, 5, 5, 3, s[1]);
  b.rect(2, 5, 11, 2, 0xe4f0ff, MAT.glow);
  return b;
};

import type { Atlas } from '../../Atlas.ts';
import { Bitmap } from '../../Bitmap.ts';
import { ramp } from '../../Palette.ts';

/** Where the cable of the cable cars ends: it goes round a big wheel in a small vault of brick. */
export const SHEAVE_TURNS = 4;
const R = 9;
const sheave = (turn: number): Bitmap => {
  const b = new Bitmap(30, 26);
  const brick = ramp(0x7a5058);
  const iron = ramp(0x7d86a6);
  // An arch of brick, dark inside.
  b.rect(0, 12, 30, 14, brick[1]).oval(15, 14, 15, 14, brick[1]).oval(15, 14, 13.4, 12.4, brick[2]).rect(2, 14, 26, 12, brick[2]);
  b.oval(15, 14, 11.6, 10.8, 0x12172c).rect(4, 14, 22, 9, 0x12172c);
  for (let a = 0.35; a < Math.PI; a += 0.42) b.line(15 + Math.cos(a) * 12, 14 - Math.sin(a) * 11, 15 + Math.cos(a) * 14, 14 - Math.sin(a) * 13, brick[0]);
  b.rect(0, 24, 30, 2, brick[3]).hline(0, 25, 30, brick[0]);
  b.ring(15, 14, R, 2, iron[3]).ring(15, 14, R - 2, 1, iron[0]);
  for (let i = 0; i < 4; i++) {
    const a = ((i + turn) / 4) * Math.PI * 2;
    b.line(15, 14, 15 + Math.cos(a) * (R - 3), 14 + Math.sin(a) * (R - 3), iron[2]);
  }
  b.rect(14, 13, 3, 3, iron[4]);
  return b;
};

/** Old piles along the water, a rope from one to the next. It goes on side by side. */
const PILES_W = 64;
const piles = (): Bitmap => {
  const b = new Bitmap(PILES_W, 30);
  const wood = ramp(0x8a6c62);
  for (const [x, y, w] of [[6, 2, 8], [38, 5, 8]] as const) {
    b.rect(x, y, w, 30 - y, wood[2]).rect(x, y, 2, 30 - y, wood[3]).rect(x + w - 2, y, 2, 30 - y, wood[0]);
    b.rect(x, y, w, 2, 0xe8dcc8).hline(x, y + 2, w, wood[0]);
    b.rect(x, y + 7, w, 3, 0xd8c096).hline(x, y + 9, w, 0x97805f);
    for (const q of [15, 21]) b.vline(x + 3 + (q & 3), y + q - 2, 4, wood[1]);
  }
  for (let i = 0; i < 24; i++) b.rect(14 + i, 10 + Math.round(9 * Math.sin((i / 23) * Math.PI) + (i / 23) * 3), 1, 2, i & 2 ? 0xd8c096 : 0xb89c74);
  for (let i = 0; i < 24; i++) b.rect((46 + i) % PILES_W, 13 + Math.round(9 * Math.sin((i / 23) * Math.PI) - (i / 23) * 3), 1, 2, i & 2 ? 0xd8c096 : 0xb89c74);
  return b;
};

export const drawRails = (atlas: Atlas): void => {
  for (let f = 0; f < SHEAVE_TURNS; f++) atlas.add(`bd-sheave-${f}`, sheave(f / SHEAVE_TURNS), 15, 14);
  atlas.add('bd-piles', piles(), 0, 0);
};

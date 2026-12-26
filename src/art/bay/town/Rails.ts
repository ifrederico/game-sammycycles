import type { Atlas } from '../../Atlas.ts';
import { MAT } from '../../Bitmap.ts';
import { TINY } from '../../Font.ts';
import { C, R, type Ramp } from '../../Palette.ts';
import { BONE, CAP_DRIVER, CHROME, DRIVER, GLOW, INK, IRON, LAMPLIGHT, PASSENGER, TAILLIGHT, Pen, hull, label, pane, paneRect, raise, sitter, slab, twin } from '../../StreetArt.ts';
import { RIDERS, driver, hanger, sitting } from './Folk.ts';

/** What runs on rails. Bodies end a little above the road, so that they lean with it. */

const MAROON: Ramp = [0x4a162c, 0x7d2036, 0xb22c3c, 0xd04f4a, 0xee8e70];
const BLUE: Ramp = [0x203f78, 0x2c5fa6, 0x3f86cc, 0x74b0e2, 0xb4dbf2];
const BRASS: Ramp = [0x7a4a2e, 0xb87a34, 0xe5ad42, 0xf8d471, 0xfff0b8];
const LEAF: Ramp = [0x1c3f3c, 0x26604f, 0x358260, 0x5da47a, 0xa0cfa0];
const POPPY: Ramp = [0x7e3a34, 0xb9502f, 0xe9743a, 0xf79a5c, 0xffc794];

/** Window glass of all public transport, one switch for a whole saloon. The shader happens to turn this one on at dusk and off by day, with warm light. */
const SALOON = 32;

/**
 * The cable car. In front an open section with benches along the outside, behind it a closed cabin, over both one long
 * roof with a row of small skylights.
 */
const cableCar = (): Pen => {
  const w = 114;
  const h = 50;
  const b = new Pen(w, h);
  const y = (up: number): number => h - up;
  // The truck between the rails, and the grip that goes down to the cable.
  slab(b, 16, 2, 28, 5, IRON[0]);
  slab(b, 62, 2, 30, 5, IRON[0]);
  for (const x of [19, 34, 65, 82]) b.oval(x + 3.5, y(4.5), 3.6, 3.6, IRON[1]).oval(x + 3.5, y(4.5), 1.6, 1.6, IRON[3]);
  slab(b, 5, 6, 98, 2, IRON[1]);
  // The dark inside of the open section, with the far side seen through it.
  slab(b, 57, 8, 44, 27, 0x3a2438);
  for (const x of [66, 77, 88]) b.rect(x, y(33), 9, 11, 0x7f9db4).hline(x, y(33), 9, 0xa9c8d2);
  for (const x of [66, 77, 88]) b.rect(x + 3, y(35), 3, 1, 0xffdf9a, MAT.neon + 9);
  // Bench: back and seat of varnished slats.
  slab(b, 58, 16, 42, 6, R.wood[2]);
  b.hline(58, y(22), 42, R.wood[4]).hline(58, y(19), 42, R.wood[1]);
  slab(b, 58, 8, 42, 6, MAROON[1]);
  slab(b, 58, 14, 42, 3, R.wood[3]);
  b.hline(58, y(14), 42, R.wood[0]);
  // The closed cabin.
  slab(b, 11, 8, 47, 27, MAROON[2]);
  slab(b, 11, 8, 47, 1, MAROON[0]);
  b.vline(11, y(35), 27, MAROON[3]).vline(57, y(35), 27, MAROON[1]);
  b.frame(14, y(18), 20, 8, BRASS[2]).frame(35, y(18), 20, 8, BRASS[2]);
  slab(b, 11, 19, 47, 16, BLUE[2]);
  b.hline(11, y(20), 47, BRASS[3]).hline(11, y(19), 47, MAROON[1]).vline(57, y(35), 15, BLUE[1]);
  for (let i = 0; i < 5; i++) {
    const x = 13 + i * 9;
    b.rect(x, y(33), 8, 13, C.cream).rect(x + 1, y(34), 6, 1, C.cream).dot(x + 7, y(21), BONE[1]).hline(x, y(21), 8, BONE[1]);
    paneRect(b, x + 1, y(32), 6, 10, SALOON);
    b.rect(x + 2, y(33), 4, 1, 0xa6ccd9, MAT.window + SALOON);
  }
  sitter(b, 15, y(28), PASSENGER, 0x2c2f52);
  sitter(b, 32, y(29), DRIVER, 0x2c2f52);
  sitter(b, 42, y(28), PASSENGER, 0x2c2f52);
  // Rear platform with its railing, and the step.
  slab(b, 3, 8, 8, 3, MAROON[1]);
  b.hline(3, y(11), 8, BRASS[2]);
  slab(b, 3, 11, 1, 24, BRASS[2]);
  for (const x of [5, 7, 9]) slab(b, x, 11, 1, 8, BRASS[1]);
  b.hline(3, y(20), 8, BRASS[3]);
  // The dash in front, with the lamp.
  slab(b, 99, 7, 5, 15, MAROON[2]);
  b.vline(99, y(22), 15, MAROON[1]).vline(103, y(21), 14, MAROON[3]).hline(99, y(22), 5, BRASS[3]).hline(99, y(10), 5, BRASS[1]);
  slab(b, 102, 22, 1, 13, BRASS[2]);
  b.oval(105, y(18), 3.4, 3.4, BRASS[2]).oval(105.5, y(18), 2.3, 2.3, LAMPLIGHT, GLOW);
  // The grip lever, and who works it.
  driver(b, 79, y(8), RIDERS['grip']!, 0);
  b.line(88, y(12), 87, y(26), CHROME[3]).line(89, y(12), 88, y(26), CHROME[1]).rect(86, y(28), 3, 2, BRASS[3]);
  // The running board.
  slab(b, 56, 6, 48, 2, R.wood[2]);
  b.hline(56, y(8), 48, BRASS[3]);
  // One long roof: letterboard, eaves, skylights, and the lid over them.
  slab(b, 2, 35, 103, 8, C.cream);
  b.hline(2, y(35), 103, BRASS[1]).hline(2, y(43), 103, BRASS[2]).vline(2, y(43), 8, BONE[3]);
  // Short, because letters suffer on a slope.
  label(b, 53, y(42), 'BAY ST', MAROON[1], TINY);
  for (const [x, l] of [[7, 30], [70, 28]] as const) b.hline(x, y(40), l, BRASS[2]).hline(x, y(38), l, BRASS[2]);
  hull(b, raise(b, [[1, 42.6], [1, 44], [4, 45], [103, 45], [107, 44], [107, 42.6]]), MAROON);
  slab(b, 10, 45, 88, 3, MAROON[1]);
  for (let x = 13; x < 95; x += 9) b.rect(x, y(47), 7, 2, 0xf6cf78, MAT.neon + 9);
  hull(b, raise(b, [[7, 47], [9, 49], [99, 49], [101, 47]]), BONE);
  // The bell, over the gripman.
  b.oval(104, y(47.4), 2.6, 2.4, BRASS[3]).hline(101, y(45), 6, BRASS[1]).dot(103, y(48.6), BRASS[4]);
  // Brass poles.
  for (const x of [58, 70, 90, 100]) slab(b, x, 8, 1, 27, BRASS[3]);
  // On the bench and on the running board.
  sitting(b, 71, y(9), RIDERS['mint']!, 0);
  hanger(b, 61, y(8), RIDERS['sun']!, -3, -1);
  hanger(b, 96, y(8), RIDERS['rose']!, -5, 3, [6, -5]);
  hanger(b, 8, y(8), RIDERS['straw']!, 3, -2);
  b.outline(INK);
  return b;
};

interface Livery {
  readonly low: Ramp;
  readonly high: Ramp;
  readonly line: number;
  readonly sign: string;
}

/** The pole that takes the current from the wire: from the roof up and back. */
const boom = (b: Pen, x: number, up: number, reach: number, rise: number): void => {
  const y = b.h - up;
  b.line(x, y, x - reach, y - rise, IRON[1]).line(x, y - 1, x - reach, y - rise - 1, IRON[2]).rect(x - reach - 1, y - rise - 2, 3, 2, IRON[1]);
};

/** Folding doors: glass above, sheet metal below, so that they are no slab of light in the evening. */
const door = (b: Pen, x: number, id: number, t: Ramp): void => {
  const top = b.h - 34;
  b.rect(x, top, 13, 27, INK);
  for (const k of [1, 7]) {
    paneRect(b, x + k, top + 1, 5, 13, id);
    b.rect(x + k, top + 15, 5, 11, t[1]).vline(x + k, top + 15, 11, t[2]);
  }
  b.vline(x + 5, top + 13, 6, BRASS[3]).vline(x + 7, top + 13, 6, BRASS[3]);
};

/** A streamlined car of the 1940s: all corners round, a leaning windscreen, a belt that swoops down to the lamp. */
const streetcar = (v: Livery): Pen => {
  const w = 152;
  const h = 64;
  const b = new Pen(w, h);
  const y = (up: number): number => h - up;
  // Trucks behind the skirt.
  for (const x of [22, 104]) {
    slab(b, x, 1, 26, 7, IRON[0]);
    for (const k of [5, 21]) b.oval(x + k, y(4), 4, 4, IRON[1]).oval(x + k, y(4), 2, 2, IRON[3]);
  }
  hull(b, raise(b, [[1, 6], [1, 24], [3, 32], [8, 37.5], [15, 40], [130, 40], [138, 38], [144, 31], [149, 21], [150, 14], [149, 6]]), v.high);
  // Two colours. The lower one swoops down to a point under the lamp.
  for (let x = 1; x < 151; x++) {
    const top = x > 132 ? 19 - (x - 132) * 0.42 : 19;
    for (let up = 6; up < top; up++) {
      if (b.mat(x, y(up + 1)) === 0) continue;
      b.dot(x, y(up + 1), up < 8 ? v.low[1] : up > top - 2 ? v.low[3] : v.low[2]);
    }
    if (b.mat(x, y(top + 1))) b.dot(x, y(top + 1), v.line);
  }
  for (const x of [22, 104]) for (let i = 0; i < 26; i++) for (let up = 6; up < 9; up++) if (i > 1 && i < 24) b.dot(x + i, y(up), IRON[0]);
  // Windows: a long row, and small ones for those who stand.
  b.rect(10, y(33), 122, 12, INK);
  for (let i = 0; i < 9; i++) {
    const x = 11 + i * 12;
    if (i === 5) continue;
    paneRect(b, x, y(32), 10, 10, SALOON);
    b.rect(x, y(36), 10, 2, 0x6f94b4, MAT.window + SALOON);
  }
  for (const [i, who] of [[0, PASSENGER], [1, DRIVER], [3, PASSENGER], [4, CAP_DRIVER], [6, DRIVER], [8, PASSENGER]] as const) sitter(b, 13 + i * 12, y(28), who, 0x26304f);
  // Folding doors in the middle and in front.
  for (const x of [70, 118]) {
    door(b, x, SALOON, v.low);
  }
  // The windscreen leans back, with the driver behind it.
  pane(b, raise(b, [[133, 22], [133, 34], [139, 34], [142.6, 30], [146.6, 22]]), SALOON + 2);
  b.vline(140, y(33), 12, v.high[1]);
  sitter(b, 134, y(29), CAP_DRIVER, 0x26304f);
  // Where it goes.
  b.rect(84, y(39), 34, 7, INK);
  label(b, 101, y(38), v.sign, 0xffc24a, TINY, GLOW);
  b.hline(20, y(41), 100, v.high[3]).hline(34, y(42), 30, v.high[1]).hline(34, y(43), 30, v.high[3]);
  b.oval(147, y(14), 3, 3, CHROME[3]).oval(147.5, y(14), 2, 2, LAMPLIGHT, GLOW);
  slab(b, 1, 14, 2, 4, TAILLIGHT, GLOW);
  slab(b, 1, 6, 5, 3, CHROME[2]);
  slab(b, 144, 5, 7, 3, CHROME[2]);
  b.hline(144, y(8), 7, CHROME[4]);
  b.outline(INK);
  boom(b, 62, 44, 40, 17);
  return b;
};

export const drawRails = (atlas: Atlas): void => {
  const cable = cableCar();
  atlas.add('cable-car', cable);
  twin(atlas, 'cable-car', cable);
  // One goes our way, the other one comes back.
  atlas.add('streetcar-cream', streetcar({ low: POPPY, high: BONE, line: MAROON[1], sign: 'WHARF' }));
  twin(atlas, 'streetcar-green', streetcar({ low: LEAF, high: BONE, line: BRASS[2], sign: 'FERRIES' }));
};

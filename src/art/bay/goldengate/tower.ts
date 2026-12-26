import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import type { Ramp } from '../../Palette.ts';

/** The warm red of the bridge. It has to stand against a sky of the same family, so its shadows are plum and deep. */
export const INTL: Ramp = [0x5e2438, 0x943238, 0xcb4b36, 0xe9764a, 0xffb884];

export const TOWER = { w: 70, deck: 216, foot: 52 } as const;

/** One piece of both legs: from which row on, how far in from the edge, and how wide its front and its side in the shade are. */
const STEPS = [
  { y: 8, x: 8, front: 9, side: 4 },
  { y: 57, x: 7, front: 10, side: 4 },
  { y: 106, x: 5, front: 11, side: 5 },
  { y: 159, x: 3, front: 12, side: 5 },
] as const;

/** Portal struts: top row and height. Every opening below is a little taller than the one above it. */
const STRUTS = [[8, 17], [57, 15], [106, 16], [159, 17]] as const;

const PLUM = mix(INTL[0], 0x2a1838, 0.4);

/** A leg is a bundle of steel boxes: grooves run all the way up its front, its side lies in the shade with a warm rim. */
const leg = (b: Bitmap, x: number, y: number, h: number, front: number, side: number): void => {
  const r = INTL;
  for (let i = 0; i < front; i++) {
    const c = i === 0 ? r[4] : i === 1 ? r[3] : i === front - 1 ? mix(r[2], r[1], 0.5) : i % 4 === 0 ? r[1] : i % 4 === 1 ? r[3] : r[2];
    b.vline(x + i, y, h, c);
  }
  for (let i = 0; i < side; i++) b.vline(x + front + i, y, h, i === side - 1 ? r[1] : i === 0 ? mix(r[0], r[1], 0.55) : r[0]);
};

/** The beam between the legs: a cornice, a row of flutes, and stepped corners that carry it. */
const strut = (b: Bitmap, x0: number, x1: number, y: number, h: number): void => {
  const r = INTL;
  const w = x1 - x0;
  b.rect(x0, y, w, h, r[2]);
  for (let i = 0; i < w; i++) {
    const k = i % 4;
    b.vline(x0 + i, y + 4, h - 7, k === 0 ? r[3] : k === 3 ? r[1] : k === 2 ? mix(r[2], r[1], 0.45) : r[2]);
  }
  b.hline(x0, y, w, r[4]).hline(x0, y + 1, w, r[3]).hline(x0, y + 3, w, r[1]);
  b.hline(x0, y + h - 3, w, r[3]).hline(x0, y + h - 2, w, r[2]).hline(x0, y + h - 1, w, r[1]);
  // The leg on the left keeps the sun off its beginning.
  for (let i = 0; i < 4; i++) b.vline(x0 + i, y + 1, h - 1, i < 3 ? r[1] : mix(r[1], r[2], 0.5));
  // Its underside, seen from the road.
  b.rect(x0, y + h, w, 2, r[0]).hline(x0, y + h + 2, w, PLUM);
  // Corners step out of the legs like the setbacks of a skyscraper.
  for (const [at, wide, high] of [[3, 6, 3], [6, 4, 3], [9, 2, 5], [14, 1, 7]] as const) {
    b.rect(x0, y + h + at - 1, wide, high, r[0]);
    b.rect(x1 - wide, y + h + at - 1, wide, high, r[1]).vline(x1 - wide, y + h + at - 1, high, mix(r[1], r[2], 0.6));
  }
  // The lower corners of the opening above.
  if (y > 20) for (const [wide, up] of [[4, 1], [2, 2]] as const) b.rect(x0, y - up, wide, 1, r[1]).rect(x1 - wide, y - up, wide, 1, r[3]);
};

const cross = (b: Bitmap, x0: number, x1: number, y0: number, y1: number): void => {
  const r = INTL;
  for (let k = 0; k < 5; k++) b.line(x1, y0 + k, x0, y1 - 5 + k, k === 0 ? r[2] : k === 4 ? r[0] : r[1]);
  for (let k = 0; k < 5; k++) b.line(x0, y0 + k, x1, y1 - 5 + k, k === 0 ? r[4] : k === 4 ? r[1] : k === 1 ? r[3] : r[2]);
};

export const tower = (): Bitmap => {
  const { w, deck, foot } = TOWER;
  const b = new Bitmap(w, deck + foot);
  const r = INTL;
  const total = deck + foot;
  cross(b, 18, 52, deck + 14, total);
  STEPS.forEach((s, i) => {
    const h = (STEPS[i + 1]?.y ?? total) - s.y;
    for (const x of [s.x, w - s.x - s.front - s.side]) {
      leg(b, x, s.y, h, s.front, s.side);
      if (i === 0) continue;
      // Every setback carries a lit ledge and drops a shadow.
      b.hline(x, s.y, s.front, r[4]).hline(x, s.y + 1, s.front, r[3]).hline(x + s.front, s.y, s.side, r[2]).hline(x, s.y + 2, s.front, r[1]);
    }
  });
  STRUTS.forEach(([y, h], i) => {
    const s = STEPS[i]!;
    strut(b, s.x + s.front + s.side, w - s.x - s.front - s.side, y, h);
  });
  strut(b, 20, 50, deck, 12);
  // The tops: two steps, the saddle the cable rides in, and a lamp for the aeroplanes.
  for (const x of [8, w - 8 - 13]) {
    b.rect(x - 1, 8, 15, 3, r[2]).hline(x - 1, 8, 11, r[4]).hline(x + 10, 8, 4, r[1]).hline(x - 1, 10, 15, r[1]);
    b.rect(x + 1, 5, 11, 3, r[2]).hline(x + 1, 5, 8, r[4]).rect(x + 9, 5, 3, 3, r[0]);
    b.rect(x + 3, 3, 7, 2, r[2]).hline(x + 3, 3, 5, r[4]).rect(x + 8, 3, 2, 2, r[0]);
    b.rect(x + 5, 0, 2, 3, 0xff5a48, MAT.glow);
  }
  // Collars where the cable leaves the legs.
  b.rect(5, 14, 4, 6, r[1]).hline(5, 14, 4, r[4]).vline(5, 14, 6, r[3]);
  b.rect(61, 14, 4, 6, r[0]).hline(61, 14, 4, r[3]);
  return b;
};

/** What repeats below: the legs go on down with crossed braces between them. */
export const towerPier = (): Bitmap => {
  const { w } = TOWER;
  const b = new Bitmap(w, 56);
  const s = STEPS[3];
  cross(b, 18, 52, 9, 56);
  for (const x of [s.x, w - s.x - s.front - s.side]) leg(b, x, 0, 56, s.front, s.side);
  b.rect(20, 0, 30, 9, INTL[1]).hline(20, 0, 30, INTL[4]).hline(20, 1, 30, INTL[3]).hline(20, 2, 30, INTL[2]).hline(20, 8, 30, INTL[0]);
  return b;
};

import type { Atlas } from './Atlas.ts';
import { Bitmap, MAT } from './Bitmap.ts';
import { C } from './Palette.ts';

/** Rows of road above the riding line. */
export const ROAD_BACK = 8;
/** Rows from the far kerb down to the bright stone of the near one, and those of the kerb below it, which only a street has. */
export const ROAD_ROWS = 13;
export const KERB_ROWS = 3;
/** Pixels of green kerb on this side of a hole. */
export const EDGE_WIDE = 42;

const INK = 0x10162c;
const LIME = 0xb9f27c;

/** A white post with a green reflector, at the end of the road: over it, not against it. */
const post = (h: number): Bitmap => {
  const b = new Bitmap(5, h + 1);
  b.rect(1, 1, 3, h - 1, C.paper).vline(3, 1, h - 1, 0xc3bccb).rect(1, h - 3, 3, 3, 0x8d8aa0);
  b.rect(1, 3, 3, 4, 0x3aa474).rect(1, 3, 2, 2, 0x8df5b4);
  return b.outline(INK);
};

/** The last post before a hole carries a board: up and away. */
const board = (): Bitmap => {
  const b = new Bitmap(15, 24);
  b.rect(6, 12, 3, 11, C.paper).vline(8, 12, 11, 0xc3bccb).rect(6, 20, 3, 3, 0x8d8aa0);
  b.rect(1, 1, 13, 11, 0x2f8f63).frame(1, 1, 13, 11, C.paper);
  b.art(4, 3, ['..#####', '...####', '..#####', '.###.##', '###...#', '.#.....'], { '#': 0xd9ffc0 }, MAT.glow);
  return b.outline(INK);
};

/** What marks the end of the road. */
export const drawRoad = (atlas: Atlas): void => {
  for (const [i, h] of [10, 13, 16].entries()) atlas.add(`edge-post-${i}`, post(h));
  atlas.add('edge-board', board());
  // Strokes that get longer towards the lip.
  const kerb = new Bitmap(EDGE_WIDE, ROAD_ROWS + KERB_ROWS);
  for (const [x, w] of [[0, 2], [5, 3], [11, 5], [19, 7], [29, 13]] as const) kerb.rect(x, ROAD_ROWS - 2, w, 2, LIME, MAT.glow).rect(x, ROAD_ROWS, w, KERB_ROWS, 0x3f8a55);
  atlas.add('edge-kerb', kerb, 0, 0);
};

import type { Atlas } from './Atlas.ts';
import { Bitmap, MAT } from './Bitmap.ts';
import { R, type Ramp } from './Palette.ts';

/**
 * What the city behind the street is built from.
 *
 * Buildings come in two halves, a roof piece and a storey that repeats downwards, so the same drawing can be
 * a walk-up or a giant and never shows its feet. All of it is painted in plain daylight; the time of day and
 * the haze between the layers are added by the game.
 */
export interface StackStyle {
  readonly w: number;
  readonly top: string;
  readonly floor: string;
  readonly floorH: number;
}

export interface Backdrop {
  /** Keys of `NEXT_BLOCK` in bay/index.ts. */
  readonly mid: readonly string[];
  /** Sprites that stand on the ground of that layer. Tanks and signs are already on the roofs of the styles above. */
  readonly midProps: readonly string[];
  /**
   * Fewest and most storeys to put under a roof piece. The roofs bring one to four storeys of their own; these are
   * just enough to clear the street front and still keep signs, tanks and crowns inside the frame.
   */
  readonly midFloors: readonly [number, number];
  /** Keys of `DISTANCE` in the same place. */
  readonly far: readonly string[];
  readonly farFloors: readonly [number, number];
  readonly farStrip: string | null;
  /** A strip that goes round and round behind the next block: hillsides, streets that climb. It stands where the houses do. */
  readonly midStrip?: string;
  readonly sky: string;
}

/** What one stackable building needs: its size, its roof and one storey drawn at any height. */
export interface Block {
  readonly w: number;
  /** Height of the roof piece. */
  readonly h: number;
  /** Height of the piece that repeats, where that is not a full storey. */
  readonly course?: number;
  roof(b: Canvas): void;
  storey(b: Canvas, y: number, row: number): void;
}

/** The usual pixel canvas, with single pixels that chain like everything else. */
export class Canvas extends Bitmap {
  override px(x: number, y: number, rgb: number, mat: number = MAT.solid): this {
    super.px(x, y, rgb, mat);
    return this;
  }
}

const MID_FLOOR = 18;
const FAR_FLOOR = 12;

// ---------------------------------------------------------------------------------------------- tools

type Glass = readonly [shadow: number, body: number, shine: number];

const DEEP: Glass = [0x33446a, 0x475c82, 0x7391ae];
const SOFT: Glass = [0x5a6e90, 0x7188a6, 0xa3c1cf];
const FLANK: Glass = [0x2c395c, 0x3a4a70, 0x4f6488];

/** Front in the light, right flank in the shade, a bright left corner: the shape of everything back here. */
const box = (b: Canvas, x: number, y: number, w: number, h: number, side: number, r: Ramp): void => {
  b.rect(x, y, w - side, h, r[2]);
  b.vline(x, y, h, r[3]);
  if (side > 0) b.rect(x + w - side, y, side, h, r[1]);
};

/** A flat cap with a lit top edge and the shadow it throws on the wall below. */
const coping = (b: Canvas, x: number, y: number, w: number, side: number, r: Ramp, h = 2): void => {
  b.rect(x, y, w - side, h, r[3]);
  b.hline(x, y, w - side, r[4]);
  b.rect(x + w - side, y, side, h, r[1]);
  b.hline(x + w - side, y, side, r[2]);
};

/** Window glass: lintel shadow above, sky caught in the upper left. */
const glass = (b: Canvas, x: number, y: number, w: number, h: number, id: number, g: Glass): void => {
  const m = MAT.window + (((id % 48) + 48) % 48);
  b.rect(x, y, w, h, g[1], m).hline(x, y, w, g[0], m);
  const n = Math.min(3, w - 1, h - 2);
  for (let j = 0; j < n; j++) b.hline(x, y + 1 + j, n - j, g[2], m);
};

/** A sash window with a stone sill; `bar` is the meeting rail. */
const sash = (b: Canvas, x: number, y: number, w: number, h: number, id: number, g: Glass, sill: number, bar: number, lintel = -1): void => {
  glass(b, x, y, w, h, id, g);
  b.hline(x, y + (h >> 1), w, bar);
  b.hline(x - 1, y + h, w + 2, sill);
  if (lintel >= 0) b.hline(x - 1, y - 1, w + 2, lintel);
};

/** Stair bulkhead on a roof: a small hut with a door in its face. */
const hut = (b: Canvas, x: number, y: number, w: number, h: number, r: Ramp, door = true): void => {
  const side = Math.max(3, Math.round(w * 0.28));
  box(b, x, y, w, h, side, r);
  coping(b, x, y, w, side, r, 1);
  if (door) b.rect(x + 3, y + h - 8, 4, 8, r[0]);
};

const pipe = (b: Canvas, x: number, y: number, h: number, r: Ramp = R.steel): void => {
  b.vline(x, y, h, r[3]).vline(x + 1, y, h, r[1]).hline(x - 1, y, 4, r[2]);
};

const styles = (prefix: string, blocks: Readonly<Record<string, Block>>, floorH: number): Record<string, StackStyle> =>
  Object.fromEntries(Object.entries(blocks).map(([k, s]) => [k, { w: s.w, top: `${prefix}-${k}-top`, floor: `${prefix}-${k}-floor`, floorH: s.course ?? floorH }]));

const stack = (atlas: Atlas, prefix: string, blocks: Readonly<Record<string, Block>>, floorH: number): void => {
  for (const [name, block] of Object.entries(blocks)) {
    const top = new Canvas(block.w, block.h);
    block.roof(top);
    atlas.add(`${prefix}-${name}-top`, top);
    const floor = new Canvas(block.w, block.course ?? floorH);
    block.storey(floor, 0, 2);
    atlas.add(`${prefix}-${name}-floor`, floor);
  }
};

/** The tools of this file, for the skyline of San Francisco. */
export {
  DEEP, FLANK, SOFT,
  box, coping, glass, hut, pipe, sash, stack, styles,
  FAR_FLOOR, MID_FLOOR,
};

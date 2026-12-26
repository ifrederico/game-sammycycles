import type { Atlas } from '../Atlas.ts';
import type { Bitmap } from '../Bitmap.ts';
import type { BlockTheme } from '../BlockArt.ts';
import type { Ramp } from '../Palette.ts';
import type { Backdrop, Block } from '../SkylineArt.ts';

export type Draw = (b: Bitmap) => void;

/** A drawing of a given size. What stands on the ground fills its bottom row. */
export interface Piece {
  w: number;
  h: number;
  draw: Draw;
}

/**
 * A whole house in one drawing, from the pavement to the tip of the roof. San Francisco is made of these: narrow,
 * each one different, shoulder to shoulder up the hill. It is painted once in each of its coats.
 */
export interface House {
  w: number;
  h: number;
  /** Height of its side walls: as far up as the house is a box. Gables and turrets stand above that. */
  eaves: number;
  /** The colour of the wall in each coat, for foundations that run on downhill and for the side of the house. */
  walls: readonly number[];
  /** The shop on its ground floor in each coat, so that no two of the same stand close together. */
  shops?: readonly string[];
  draw: (b: Bitmap, coat: number) => void;
}

/** A house put together from modules on a grid of 24 pixels, for long fronts: warehouses, blocks of flats, arcades. */
export interface Front {
  /** Shadow, shade, wall, light, edge. */
  wall: Ramp;
  /** Upper-storey modules, 24×36. The first is the plain window. */
  bays: readonly Draw[];
  /** How often each of them is drawn, as a list of their numbers. */
  mix?: readonly number[];
  /** Cornice, 24 wide. */
  top: { h: number; draw: Draw };
  /** Ground floors, 48 tall and a multiple of 24 wide. The first is always an entrance. */
  bases: readonly (readonly [w: number, draw: Draw])[];
  floors: readonly [least: number, most: number];
}

/** Everything one neighbourhood brings along. Names are its own: they begin with the name of the place. */
export interface Pack {
  houses?: Readonly<Record<string, House>>;
  fronts?: Readonly<Record<string, Front>>;
  /** Shops are 48 tall and a multiple of 24 wide. */
  shops?: Readonly<Record<string, readonly [w: number, draw: Draw]>>;
  roofs?: Readonly<Record<string, Piece>>;
  lots?: Readonly<Record<string, Piece>>;
  /** Signs that hang off the corner of a house, 50 pixels up. */
  blades?: Readonly<Record<string, Piece>>;
  /** Stackable buildings of the next block and of the distance. */
  mids?: Readonly<Record<string, Block>>;
  fars?: Readonly<Record<string, Block>>;
  /** What stands along the street. Bridges and open country have none. */
  theme?: BlockTheme;
  /** What is seen over the roofs. */
  backdrop: Backdrop;
  /** Its picture postcard for the menus, 50×32 without a frame. */
  card: Draw;
  /** Everything else it needs: scenery, vehicles, people. */
  draw?: (atlas: Atlas) => void;
}

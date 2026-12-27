import { ramp, type Ramp } from '../../Palette.ts';

/** Five paints for one house: that is what makes a painted lady. */
export interface Coat {
  /** Boards, shingles, trim, the carved bits, the door, the roof. */
  readonly wall: Ramp;
  readonly scale: Ramp;
  readonly trim: Ramp;
  readonly gilt: Ramp;
  readonly door: Ramp;
  readonly roof: Ramp;
}

export const TRIM: Ramp = [0x8f7f8c, 0xc9b6ac, 0xeedfc2, 0xf8ecd3, 0xfffaea];
export const GOLDEN: Ramp = [0x8a5a3c, 0xc48a3c, 0xeebb48, 0xf8d472, 0xfff0b8];
const LEMON: Ramp = [0x9a7a5a, 0xd0ac68, 0xf6dc94, 0xfbe9b4, 0xfff8dc];
const SLATE = ramp(0x55608a);
const UMBER = ramp(0x7a4f4c);

const paint = (wall: number, scale: number, gilt: Ramp | number, door: number, roof: Ramp = SLATE, trim: Ramp = TRIM): Coat => ({
  wall: ramp(wall), scale: ramp(scale), gilt: typeof gilt === 'number' ? ramp(gilt) : gilt, door: ramp(door), roof, trim,
});

export const PLUM = paint(0x8a4a86, 0xd07aa0, GOLDEN, 0x2f8c8c);
export const TEAL = paint(0x2f8f92, 0x74c0a4, 0xee8250, 0x9a3a52, UMBER);
export const OCHRE = paint(0xe0a03c, 0xc4583e, 0x3f8a72, 0x2f6a5c, UMBER);
export const ROSE = paint(0xdc6a80, 0x934070, GOLDEN, 0x3a5a9a);
export const FOREST = paint(0x4a8658, 0xb0bc5c, 0xe07048, 0xd88a34, UMBER, LEMON);
export const VIOLET = paint(0x7a68bc, 0xb896d8, GOLDEN, 0xb84a6a);
export const COBALT = paint(0x4272b4, 0x7ab8d8, 0xf09060, 0xe0a83c);
export const RUST = paint(0xc65a42, 0xeaa04e, 0x3f9a96, 0x35608a, SLATE, LEMON);
/** For those that keep out of the contest: brown shingles, pale stucco, grey-green and sea-blue boards. */
export const SHINGLE = paint(0x8f6248, 0xa87a54, GOLDEN, 0x3a7a68, UMBER);
export const SAND = paint(0xe6cfa4, 0xd8a070, 0xc45a48, 0x2f7480, UMBER);
export const SAGE = paint(0x8fae84, 0xd8dca8, 0xe07858, 0x7a3f64);
export const HARBOR = paint(0x7fa6c0, 0xd4e0dc, 0xf0a850, 0xa84452);

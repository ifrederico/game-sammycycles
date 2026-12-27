import type { Atlas } from '../art/Atlas.ts';
import { Bitmap } from '../art/Bitmap.ts';
import { INK } from '../art/Figure.ts';
import { drawArms } from './ArmArt.ts';
import { drawAvenue } from './AvenueArt.ts';
import { drawFaces } from './FaceArt.ts';

/** The light over the avenue, red, as large as it is when somebody has nothing else to look at. */
const redLight = (): Bitmap => {
  const b = new Bitmap(46, 86);
  const [dark, shade, yellow, light] = [0x8a5418, 0xd08a26, 0xf6be38, 0xffe08c];
  b.rect(20, 0, 6, 8, dark).rect(20, 0, 2, 8, shade).rect(16, 6, 14, 4, shade);
  b.rect(9, 10, 28, 74, yellow).rect(9, 10, 3, 74, light).rect(33, 10, 4, 74, shade).rect(9, 81, 28, 3, shade);
  const lamp = (y: number, ramp: readonly [number, number, number]): void => {
    b.rect(9, y + 12, 28, 1, shade).oval(23, y, 10, 10, INK).oval(23, y, 8.6, 8.6, ramp[0]).oval(22.4, y - 0.8, 7.2, 7.2, ramp[1]).oval(20.6, y - 3, 2.6, 2, ramp[2]);
    // Every lamp has a roof over it, or the sun would make them all look lit.
    for (let x = 12; x < 34; x++) b.vline(x, y - Math.round(Math.sqrt(Math.max(0, 121 - (x + 0.5 - 23) ** 2))), 3, x < 16 ? light : x > 30 ? dark : shade);
  };
  lamp(24, [0xd8303c, 0xff5a50, 0xffe0c8]);
  lamp(48, [0x6a4a1c, 0x7c5a22, 0x9a7630]);
  lamp(71, [0x1e4a40, 0x28584a, 0x3c7462]);
  return b.outline(INK);
};

/** What the interface needs of the ride-out before its own sheet is there. */
export const drawRideOutUi = (atlas: Atlas): void => {
  drawArms(atlas);
  drawFaces(atlas);
  atlas.add('rideout-red', redLight(), 23, 1);
  drawAvenue(atlas);
};

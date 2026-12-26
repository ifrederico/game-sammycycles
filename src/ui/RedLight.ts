import { C } from '../art/Palette.ts';
import { INK, type Ui } from './Ui.ts';

/** What everybody wears, in the order in which they come to the light. */
const PACK = [C.cream, 0xff6ea8, 0x4fd0e8, 0x9a7bf0, 0xf6be38, 0x5fd08a, 0xff8a4a, 0xe0454f, 0x7ad0c0, 0x6a7ab0, 0xf4f0e6, 0xb0f04a] as const;

/** To look at while the street is still being painted: a red light, and who has come to it so far. `done`: share of the work. */
export const drawRedLight = (ui: Ui, done: number, t: number): void => {
  const x = Math.round(ui.w / 2);
  const y = Math.round(ui.h * 0.5) - 66;
  const sway = ui.still ? 0 : Math.sin(t * 2.1) * 2.4;
  for (let i = 0; i < y; i += 3) ui.rect(x + Math.round(sway * (i / y) ** 2), i, 1, 3, 0x5a6890);
  ui.stamp('rideout-red', x + Math.round(sway), y);
  const here = 1 + Math.floor(done * (PACK.length - 1));
  PACK.forEach((rgb, i) => {
    const at = x - PACK.length * 5 + i * 10;
    const up = i < here ? 0 : 1;
    ui.rect(at, y + 104 + up, 8, 8 - up * 2, INK);
    ui.rect(at + 1, y + 105 + up, 6, 6 - up * 2, up ? 0x2a3454 : rgb);
  });
  ui.small(`${here} OF ${PACK.length} ARE HERE`, x, y + 119, C.cream, 1);
};

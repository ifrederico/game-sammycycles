import { C } from '../art/Palette.ts';
import { GLASS, TANK, type TOOL } from './UiArt.ts';
import { INK, PANEL, type Ui } from './Ui.ts';

/** What is gone of a gauge that runs around a glass. */
export const TRACK = 0x3a4668;

/** Dark glass with the city behind it: what the round buttons of both rides are made of. `heat` 0 to 1: how much light a press sends through its rim. The glass itself stays dark, or its sign would drown. */
export const glass = (ui: Ui, cx: number, cy: number, d: 21 | typeof TOOL | typeof GLASS, a: number, heat = 0, rgb: number = C.paper): void => {
  // In black and white there is no glass: what stands on it would drown in the picture behind.
  const thick = ui.mono ? 1 : 0.6 + 0.16 * heat;
  ui.stamp(`ui-edge-${d + 2}`, cx, cy, a * (ui.mono ? 1 : 0.4), INK);
  ui.stamp(`ui-glass-${d - 2}`, cx, cy, a * thick, PANEL);
  if (heat > 0 && !ui.mono) {
    ui.stamp(`ui-edge-${d + 2}`, cx, cy, a * 0.5 * heat, rgb);
    ui.stamp(`ui-glow-${d - 2}`, cx, cy, a * 0.3 * heat, rgb);
  } else if (heat > 0) ui.stamp(`ui-edge-${d + 2}`, cx, cy, a);
  if (!ui.mono) ui.stamp(`ui-gleam-${d - 6}`, cx, cy, a * 0.07);
  ui.stamp(ui.mono ? `ui-lit-${d}` : `ui-rim-${d}`, cx, cy, a);
  if (heat > 0) ui.stamp(`ui-lit-${d}`, cx, cy, a * heat, ui.mono ? 0xffffff : rgb);
};

/** Something new is behind this: a small lamp, on a button in the line of its rim, in a list beside the name. It is on, that is all. */
export const lamp = (ui: Ui, x: number, y: number): void => {
  ui.stamp('ui-lamp-edge', x, y, ui.mono ? 1 : 0.4, INK);
  ui.stamp('ui-lamp', x, y);
};

/** The way out of a ride for a thumb, in the upper right corner. */
export const pauseGlass = (ui: Ui, a = 1): void => {
  const [x, y] = [ui.w - 18 - ui.inset.r, 14 + ui.inset.t];
  glass(ui, x, y, 21, 0.9 * a);
  ui.stamp('sign-pause', x, y, a);
};

/** The rim of a large glass in so many parts, one for each time something can still be done: from the top and with the clock, the last ones go first. */
export const parts = (ui: Ui, cx: number, cy: number, all: number, left: number): void => {
  const n = TANK.length / all;
  TANK.forEach(([x, y], i) => {
    const part = Math.floor(i / n);
    const at = i - part * n;
    const gap = at < 2 || at >= n - 2;
    ui.rect(cx + x, cy + y, 1, 1, gap ? INK : part < left ? (ui.mono ? 0xffffff : C.taxi) : TRACK);
  });
};

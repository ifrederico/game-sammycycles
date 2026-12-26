import { TINY, textWidth } from '../art/Font.ts';
import { C } from '../art/Palette.ts';
import type { Box } from './Menu.ts';
import { EDGE, INK, PANEL, type Ui } from './Ui.ts';

/** What hangs on the title: boards with a picture on them. */
const LIT = 0x26335c;

/** The lit one has a frame in taxi yellow. */
export const board = (ui: Ui, { x, y, w, h }: Box, on: boolean): void => {
  ui.rect(x + 2, y + 3, w, h, INK, 0.45);
  ui.rect(x + 1, y, w - 2, h, INK);
  ui.rect(x, y + 1, w, h - 2, INK);
  ui.rect(x + 1, y + 1, w - 2, h - 2, on ? C.taxi : EDGE);
  ui.rect(x + 2, y + 2, w - 4, h - 4, on ? LIT : PANEL);
};

/** A finger lies on it: as if a lamp behind the picture went on. */
export const touched = (ui: Ui, { x, y, w, h }: Box): void => {
  ui.rect(x + 2, y + 2, w - 4, h - 4, 0xffffff, 0.24);
  for (const at of [0, h - 2]) ui.rect(x, y + at, w, 2, 0xffffff);
  for (const at of [0, w - 2]) ui.rect(x + at, y, 2, h, 0xffffff);
};

/** What has been reached there, on a tab that reaches up into the picture. `x`, `y`: the picture's lower right corner. */
export const tab = (ui: Ui, x: number, y: number, text: string, rgb: number, on: boolean): void => {
  const wide = textWidth(TINY, text) + 8;
  ui.rect(x - wide, y - 10, wide, 10, on ? LIT : PANEL);
  ui.fine(text, x - 4, y - 6, rgb, 2);
};

/** What starts the lit one, in the picture's upper left corner: a key, or a button where keys would do nothing. */
export const starter = (ui: Ui, { x, y }: Box): void => {
  const lit = ui.blink(1.1, 0.76);
  if (ui.typed) return void ui.icon(lit ? 'key-space' : 'key-space-on', x + 5, y + 5);
  ui.stamp('ui-disc-21', x + 13, y + 13, 1, INK);
  ui.stamp(ui.still || lit ? 'ui-disc-17' : 'ui-disc-15', x + 13, y + 13, 1, C.red);
  ui.stamp('icon-play', x + 13, y + 13);
};

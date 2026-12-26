import { BIG, TINY, textWidth } from '../art/Font.ts';
import { WALL } from '../art/PosterArt.ts';
import type { ModeInfo } from '../game/GameModes.ts';
import { clamp } from '../utils/Math.ts';
import type { Box } from './Menu.ts';
import type { Ui } from './Ui.ts';

/** The name in letters of candy, and the line under it. */
const NAME = { w: 169, h: 71, line: 18 } as const;
/** Between two choices. */
const GAP = 5;
/** What a picture needs around it: its frame, and the words below. A wide one has them side by side, with the name twice as large if it fits; a narrow one has two lines. */
const WORDS = { large: 24, line: 18, lines: 28 } as const;
/** A choice that is nothing but words, where there is no room for pictures. Thumbs need every pixel of it. */
const BAR = 23;
/** Rows of a picture that show everybody in it from the helmet to the wheels. */
const WHOLE = 93;
/** Room for him to ride in, between the name and the pictures of a phone held upright: with the line under the name, and without. */
const STREET = { long: 64, short: 56 } as const;
/** From the middle of his bicycle up to the air above his helmet, and down to its wheels. */
const RIDER = { up: 26, down: 14 } as const;
/** The street itself runs so far above the pictures. */
const KERB = 17;
/** From one tool to the next. */
const STEP = { tall: 30, wide: 26 } as const;

export interface TitlePlan {
  /** Middle and top of the name, and whether there is room for the line under it. */
  name: { x: number; y: number; line: boolean };
  /** One place for every way to ride, in the order of the list. */
  spots: Box[];
  /** Height of the pictures. 0 = no room for any. */
  photo: number;
  /** How the words stand below them. */
  words: keyof typeof WORDS;
  /** Middle of the first tool, and from one to the next. */
  tools: { x: number; y: number; step: number };
  /** On a phone held upright: how far down the street passes, and how far from there he may get up and down before the camera goes along. Shares of the window. */
  street: { y: number; up: number; down: number };
}

/** Where he rides behind the title of a wide window, as a share of it: to the left of everything that hangs there. */
export const besideTitle = (w: number): number => clamp(0.5 - 182 / w, 0.13, 0.28);

/**
 * Where everything on the title hangs. The choices are one block in the middle: below the street on a phone held upright, where two
 * pictures hang one below the other as wide as they were painted, and right under the name on everything else, side by side.
 * `tools`: how many small ones there are.
 */
export const titlePlan = ({ w, h, inset, corner }: Pick<Ui, 'w' | 'h' | 'inset' | 'corner'>, modes: readonly ModeInfo[], tools: number): TitlePlan => {
  const { l, t, r, b } = inset;
  const tall = w < h;
  const wide = w - l - r;
  const middle = l + wide / 2;
  const most = tall ? wide - 14 : w - 2 * (w * besideTitle(w) + 27) - Math.abs(l - r);
  const bottom = h - b - (tall ? 36 : 7);

  const long = ((tools - 1) * STEP.tall) / 2;
  const row: TitlePlan['tools'] = tall
    // The page around the game may have a button of its own in the corner.
    ? { x: Math.round(Math.min(middle, w - r - corner - 12 - long) - long), y: h - b - 18, step: STEP.tall }
    : { x: w - r - 16 - (tools - 1) * STEP.wide, y: t + 16, step: STEP.wide };

  const pile = Math.min(most, WALL.w + 4);
  const large = modes.every(({ card }) => 2 * textWidth(BIG, card.what) + textWidth(TINY, card.city) + 20 <= pile);

  /** With so many pictures to a row. */
  const hang = (across: 1 | 2): TitlePlan => {
    const rows = modes.length / across;
    const style = across === 2 ? 'lines' : large ? 'large' : 'line';
    const words = WORDS[style];
    const gaps = (rows - 1) * GAP;
    /** What the block needs besides its pictures, and what is left for those between it and the top of the window. */
    const rest = rows * words + gaps;
    const room = bottom - t - NAME.h - rest;
    const each = (left: number): number => Math.min(WALL.h, Math.floor(left / rows));
    let photo: number;
    let name: TitlePlan['name'];
    if (tall) {
      const air = Math.round(h * 0.036);
      photo = each(room - air - NAME.line - STREET.long);
      // Where the pictures need its room, the line under the name goes.
      const line = photo >= WHOLE;
      if (!line) photo = clamp(each(room - air - STREET.short), 0, WHOLE);
      const y = clamp(room - rows * photo - (line ? NAME.line : 0) - STREET.long, air, Math.round(h * 0.09));
      name = { x: Math.round(middle), y: t + y, line };
    } else {
      const spare = room - 6 - rows * Math.min(WALL.h, 96);
      // Beside the tools, or below them where a window is too narrow for both.
      const edge = row.x - 12 - NAME.w / 2 + 8;
      const below = middle > edge && spare >= 26;
      const line = spare >= (below ? 30 : 8) + NAME.line;
      name = { x: Math.round(below ? middle : Math.min(middle, edge)), y: t + (below ? 30 : clamp(Math.round((spare - NAME.line) / 2), 6, 19)), line };
      photo = each(bottom - name.y - NAME.h - 4 - (line ? NAME.line : 0) - rest);
    }
    if (photo < 30) photo = 0;

    const spots: Box[] = [];
    const width = Math.min(most, 2 * (WALL.w + 4) + GAP);
    const half = Math.floor((width - GAP) / 2);
    const [columns, high] = photo ? [across, photo + words] : [2, BAR];
    let y = bottom + GAP - (modes.length / columns) * (high + GAP);
    for (let i = 0; i < modes.length; i++) {
      spots.push(columns === 1 ? { x: Math.round(middle - pile / 2), y, w: pile, h: high } : { x: Math.round(middle - half - GAP / 2) + (i % 2) * (half + GAP), y, w: half, h: high });
      if (columns === 1 || i % 2) y += high + GAP;
    }
    // With a long list on a low window, the name moves right up to the edge.
    name.y = Math.max(t, Math.min(name.y, spots[0]!.y - NAME.h - 1));
    const street = spots[0]!.y - KERB;
    const up = street - RIDER.up - name.y - NAME.h - (name.line ? NAME.line : 0);
    return { name, spots, photo, words: style, tools: row, street: { y: street / h, up: Math.max(4, up) / h, down: (KERB - RIDER.down) / h } };
  };

  const side = hang(2);
  // One below the other, wherever that clearly shows more of them.
  const over = hang(1);
  const seen = (p: TitlePlan): number => p.photo * (p.spots[0]!.w - 4);
  return seen(over) >= seen(side) * 1.1 ? over : side;
};

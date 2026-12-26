import type { Atlas } from './Atlas.ts';
import { Bitmap, mix } from './Bitmap.ts';
import { C } from './Palette.ts';
import type { Draw } from './bay/Pack.ts';

const W = 50;
const H = 32;

/** The ten postcards: every place has drawn a tiny view of itself. */
export const drawCards = (atlas: Atlas, cards: readonly Draw[]): void => {
  cards.forEach((draw, i) => {
    const b = new Bitmap(W, H);
    draw(b);
    // A worn edge, like something that has been through the post.
    for (const [x, y] of [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1]] as const) b.rect(x, y, 1, 1, mix(C.paper, C.cream, 0.6));
    atlas.add(`card-${i}`, b, 0, 0);
  });
};

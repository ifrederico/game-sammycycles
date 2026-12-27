import type { Atlas } from '../art/Atlas.ts';
import { Bitmap } from '../art/Bitmap.ts';
import { INK } from '../art/Figure.ts';
import { poseOf, rigFor } from '../art/rideout/riders/Cast.ts';
import { headX, headY } from '../art/rideout/riders/Heads.ts';
import { CAST } from '../art/rideout/riders/index.ts';
import type { RiderId } from '../rideout/Contract.ts';

export type Rival = Exclude<RiderId, 'sammy'>;
export const faceSprite = (who: Rival): string => `face-${who}`;

/** Pixels, and how many of the upper ones belong to what somebody has on his head. */
const W = 48;
const H = 42;
const ABOVE = 26;
/** What is behind them: never a color that one of them wears. */
const WALL: Readonly<Record<Rival, number>> = {
  nana: 0x3f7f86, kid1: 0x3a6fa0, chef: 0xb8604a, hotdog: 0x3f8f84, liberty: 0xb0683c, suit: 0x8a4a5c, boom: 0x6a3f86, kid2: 0x8a5a9c, kid3: 0x3a7a78, kid4: 0x7a4a6a, turbo: 0xa8703a,
};

/** Everybody of the crew as one meets him: the same head as on the street, turned round to us, on a little enamel plate. */
export const drawFaces = (atlas: Atlas): void => {
  for (const who of Object.keys(CAST) as Rival[]) {
    const c = CAST[who];
    const r = rigFor();
    const p = poseOf(c, 'sit', 0);
    p.turn = 2.9;
    p.mood = 'grin';
    p.left = p.right = 0;
    r.pen.begin();
    r.place(c.bike, c.build, p);
    c.body(r, p);
    c.head(r, p);
    r.pen.outline();
    const from = r.pen.bmp;
    const [x0, y0] = [Math.round(headX(r)) - (W >> 1), Math.round(headY(r)) - ABOVE];
    const b = new Bitmap(W, H);
    b.rect(1, 0, W - 2, H, INK).rect(0, 1, W, H - 2, INK).rect(1, 1, W - 2, H - 2, WALL[who]);
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const at = from.get(x0 + x, y0 + y);
        if (at >= 0) b.px(x, y, at);
      }
    }
    atlas.add(faceSprite(who), b, W >> 1, H >> 1);
  }
};

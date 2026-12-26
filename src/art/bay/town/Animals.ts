import type { Atlas } from '../../Atlas.ts';
import { Bitmap } from '../../Bitmap.ts';
import { ANIMS, INK } from '../../Figure.ts';

/** Wild parrots. All frames share a canvas, so that nothing jumps. */

const GREEN = { g: 0x4fae4a, G: 0x8ed65e, d: 0x2f7a48, y: 0xd8ea74, r: 0xee4440, R: 0xb8303c, w: 0xfff6e4, k: INK, b: 0xf2dcb0, B: 0xc9a878, f: 0x8a6a68 };

const FLY = [
  // Wings up.
  ['......dd..........', '......dgd.........', '.......dgg........', '.......dgGg...rr..', '........gGGg.rrrr.', '..d......gGGgrwkrb', '.ddggg...gGGGgrrrb', 'ddddggggggggGGgrB.', '....ddggggggGGg...', '........dgggg.....', '..................', '..................', '..................', '..................'],
  // Coming down.
  ['..................', '..................', '..................', '..............rr..', '.............rrrr.', '..d..dddggggggwkrb', '.ddggddgggGGGGgrrb', 'ddddggdggggGGGgrB.', '....ddggddggGGg...', '........dgggg.....', '..................', '..................', '..................', '..................'],
  // Wings down.
  ['..................', '..................', '..................', '..............rr..', '.............rrrr.', '..d........ggrwkrb', '.ddggg..ggGGGGgrrb', 'ddddggggggGGGGgrB.', '....ddggdgGGyGg...', '........dgGyy.....', '........dgGy......', '.......dgGy.......', '.......dgy........', '......dd..........'],
  // Coming up.
  ['..................', '..................', '..................', '..............rr..', '...dd........rrrr.', '..d..dgg...ggrwkrb', '.ddgggdgggGGGGgrrb', 'ddddgggddggGGGgrB.', '....ddgggddgGGg...', '........dgggg.....', '..................', '..................', '..................', '..................'],
] as const;

const cut = (rows: readonly string[], key: Readonly<Record<string, number>>, room = 1): Bitmap => {
  const w = Math.max(...rows.map((r) => r.length));
  return new Bitmap(w + room * 2, rows.length + room * 2).art(room, room, rows, key).outline(INK);
};

const parrots = (atlas: Atlas): void => {
  FLY.forEach((rows, n) => atlas.add(`parrot-fly-${n}`, cut(rows, GREEN)));
  ANIMS['parrot-fly'] = { frames: 4, fps: 12 };
};

export const drawAnimals = (atlas: Atlas): void => {
  parrots(atlas);
};

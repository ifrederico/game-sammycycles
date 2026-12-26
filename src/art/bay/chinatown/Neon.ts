import type { Bitmap } from '../../Bitmap.ts';
import { neon, TUBE, type Tube } from './Tools.ts';

/** Pictures bent from glass tubes, two pixels thick where the shape is, one where it is a detail. */

type Key = Readonly<Record<string, Tube>>;

const tubes = (b: Bitmap, x: number, y: number, rows: readonly string[], key: Key): void => {
  rows.forEach((row, j) => [...row].forEach((ch, i) => {
    const t = key[ch];
    if (t) b.px(x + i, y + j, t[0], neon(t[1]));
  }));
};

const WHITE: Tube = [0xfff2dc, 6];
/** Puffs that run upwards after each other. */
const STEAM: Key = { 0: [0xfff2dc, 16], 1: [0xfff2dc, 17], 2: [0xfff2dc, 18], 3: [0xfff2dc, 19] };

/** A bowl of noodles with chopsticks. 32 × 28. */
export const bowl = (b: Bitmap, x: number, y: number): void => {
  b.rect(x, y, 32, 29, 0x2c1c3a).hline(x, y, 32, 0x5a3450);
  tubes(b, x + 5, y + 1, [
    '..3....3....3.',
    '...3....3....3',
    '...2....2....2',
    '..2....2....2.',
    '..1....1....1.',
    '...1....1....1',
    '...0....0....0',
    '..0....0....0.',
  ], STEAM);
  tubes(b, x + 2, y + 6, [
    '........................gg..',
    '......................gg..gg',
    '....................gg..gg..',
    '..................gg..gg....',
    '...yyy..yyy..yyygg..gg......',
    '..y...yy...yy..yy.yy........',
    'rrrrrrrrrrrrrrrrrrrrrrrrrrrr',
    'rrrrrrrrrrrrrrrrrrrrrrrrrrrr',
    '.rr......................rr.',
    '.rr..cc..cc..cc..cc..cc..rr.',
    '..rr.c.c.c.c.c.c.c.c.c..rr..',
    '...rr..................rr...',
    '....rrr..............rrr....',
    '......rrrrrrrrrrrrrrrr......',
    '........rrrrrrrrrrrr........',
    '.........rr......rr.........',
    '.........rrrrrrrrrr.........',
  ], { r: TUBE.red, y: TUBE.gold, g: [0xffd890, 7], c: TUBE.cyan });
};

/** A pot of tea, and the steam from its spout. 32 × 27. */
export const teapot = (b: Bitmap, x: number, y: number): void => {
  b.rect(x, y - 1, 32, 28, 0x1f2a44).hline(x, y - 1, 32, 0x3f5a70);
  tubes(b, x + 1, y, ['..3', '.3.', '.2.', '..2', '..1', '.1.', '.0.', '..0'], STEAM);
  tubes(b, x + 1, y + 2, [
    '................yy............',
    '................yy............',
    '............gggggggggg........',
    '..........ggg........ggg......',
    '..........gggggggggggggg.gggg.',
    '.........gg............gggg.gg',
    'ggg.....gg..............gg...g',
    'g.gg...gg................gg..g',
    '.g.gg.ggg.....r..r.......gg..g',
    '.gg.gggg.....rrrrrr......gg.gg',
    '..gg..gg...rrr.rr.rrr....gggg.',
    '...gggg.......rrrr.......gg...',
    '.....ggg.....r.rr.r.....ggg...',
    '......ggg..............ggg....',
    '........gg............gg......',
    '.........gggggggggggggg.......',
    '..........gggggggggggg........',
    '..............................',
    '......cccccccccccccccccccc....',
  ], { g: TUBE.green, y: TUBE.gold, r: TUBE.pink, c: TUBE.gold });
};

/** A folding fan with plum blossom. 32 × 28. */
export const fan = (b: Bitmap, x: number, y: number): void => {
  b.rect(x, y, 32, 28, 0x2c1c3a).hline(x, y, 32, 0x5a3450);
  const put = (r: number, a: number, [rgb, group]: Tube): void => b.px(x + 15.5 + Math.cos(a) * r, y + 23 - Math.sin(a) * r * 1.15, rgb, neon(group));
  for (let i = 0; i <= 60; i++) {
    const a = 0.3 + (i / 60) * (Math.PI - 0.6);
    put(15, a, TUBE.pink);
    put(14.2, a, TUBE.pink);
    put(7, a, TUBE.pink);
    if (i % 10 === 0) for (let r = 0; r < 15; r += 0.5) put(r, a, TUBE.gold);
    if (i % 10 === 5) for (const [dr, da] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 0.11], [0, -0.11]] as const) put(10.8 + dr, a + da, TUBE.red);
  }
};

/** A carp between waves. 44 × 22. */
export const fish = (b: Bitmap, x: number, y: number): void => {
  tubes(b, x, y, [
    '...............rrrrrr...............rrr.....',
    '.............rrr....rrr...........rrr.r.....',
    '.........rrrrrrrrrrrrrrrrr.......rr..rr.....',
    '......rrrr...............rrrr...rr..rr......',
    '....rrr....y...y...y...y....rrrrr..rr.......',
    '...rr..rr.y.y.y.y.y.y.y.y.y...rr..rr........',
    '..rr..rwwr...y...y...y...y..y.....rr........',
    '.rr...rwwr.y.y.y.y.y.y.y.y.y.......rr.......',
    '.rr....rr...y...y...y...y...y.r....rr.......',
    '..rr......y.y.y.y.y.y.y.y.y..rrr...rr.......',
    '...rrr.......y...y...y...y.rrr.rr...rr......',
    '.....rrrr................rrrr...rr...rr.....',
    '........rrrrrrrrrrrrrrrrrr.......rrr..r.....',
    '...........rr....rr................rrrr.....',
    '............rrr...rr........................',
    '..............rrrrr.........................',
    '............................................',
    '..ccc.....ccc.....ccc.....ccc.....ccc.......',
    '.cc.cc...cc.cc...cc.cc...cc.cc...cc.cc...cc.',
    'cc...ccccc...ccccc...ccccc...ccccc...ccccc..',
  ], { r: [0xff7a4a, 1], y: TUBE.gold, w: WHITE, c: TUBE.cyan });
};

/** A pagoda of five roofs. 24 × 30. */
export const pagoda = (b: Bitmap, x: number, y: number): void => {
  tubes(b, x, y, [
    '...........yy...........',
    '...........yy...........',
    '..........yyyy..........',
    '.......g..gggg..g.......',
    '.......gggggggggg.......',
    '.........r.rr.r.........',
    '.........r.rr.r.........',
    '.....g..gggggggg..g.....',
    '.....gggggggggggggg.....',
    '.......r..r..r..r.......',
    '.......r..r..r..r.......',
    '...g..gggggggggggg..g...',
    '...gggggggggggggggggg...',
    '.....rr..r....r..rr.....',
    '.....rr..r....r..rr.....',
    '.....rr..r....r..rr.....',
    '.g..gggggggggggggggg..g.',
    '.gggggggggggggggggggggg.',
    '....rr...rrrrrr...rr....',
    '....rr..rr....rr..rr....',
    '....rr..r......r..rr....',
    '....rr..r......r..rr....',
    '....rr..r......r..rr....',
    '.yyyyyyyyyyyyyyyyyyyyyy.',
    'yyyyyyyyyyyyyyyyyyyyyyyy',
  ], { y: TUBE.gold, g: TUBE.green, r: TUBE.red });
};

/** A dragon after its pearl. The scales on its back run towards the head. 80 × 28. */
export const dragon = (b: Bitmap, x: number, y: number): void => {
  const spine = (i: number): number => y + 15 + Math.round(Math.sin(i * 0.17 + 0.6) * (4 + i * 0.04));
  const dot = (i: number, j: number, [rgb, group]: Tube): void => b.px(x + i, j, rgb, neon(group));
  for (let i = 0; i < 54; i++) {
    const c = spine(i);
    const half = i < 14 ? 1 + Math.floor(i / 5) : 4;
    for (const j of [-half, 1 - half, half]) dot(i, c + j, TUBE.green);
    if (i % 4 === 1 && i > 6) {
      dot(i, c - half - 2, TUBE.gold);
      dot(i, c - half - 1, TUBE.gold);
      dot(i + 1, c - half - 1, TUBE.gold);
    }
    if (i % 5 === 2 && i > 12) for (const [k, j] of [[0, -1], [1, 0], [0, 1]] as const) dot(i + k, c + j, [0xffe890, 16 + (Math.floor(i / 5) % 4)]);
  }
  // Tail, legs, head.
  tubes(b, x - 1, spine(0) - 5, ['y.y...', '.yyy..', 'yyyyy.', '.yyy..'], { y: TUBE.red });
  for (const i of [20, 42]) tubes(b, x + i, spine(i) + 4, ['gg....', '.gg...', '..ggg.', '.y.y.y'], { g: TUBE.green, y: TUBE.gold });
  tubes(b, x + 50, y + 3, [
    '...yy...yy........',
    '....yy...yy.......',
    'r....yyggggg......',
    'rr.gggggggggggg...',
    '.rrgg...ww...gggg.',
    'rrrgg...ww......gg',
    '.rrgg............g',
    'rrrgg....ggggggggg',
    '.rrgg...gg.w.w.w..',
    'rr.ggg..g.........',
    'r...ggg.gg.w.w.w..',
    '.....ggg.gggggggg.',
    '......gg.......gg.',
    '.......ggggggggg..',
    '........y..y......',
    '.........y..y.....',
  ], { g: TUBE.green, y: TUBE.gold, r: TUBE.red, w: WHITE });
  tubes(b, x + 71, y + 8, ['..rrr..', '.ryyyr.', 'ryywyyr', 'ryyyyyr', 'ryyyyyr', '.ryyyr.', '..rrr..'], { r: TUBE.pink, y: TUBE.gold, w: WHITE });
};

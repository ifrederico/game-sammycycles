import type { Atlas } from './Atlas.ts';
import { Bitmap } from './Bitmap.ts';
import { INK, type Key } from './Figure.ts';

/**
 * The linzer, drawn after two photos of a real one. What lies on it lies where it lies there, but there is less of it:
 * the hole with the caramel comes first, then a loose thread of lime and a few flakes of salt on calm, golden dough.
 */

/** Nut shortbread: flat and matt, a little browner where it meets the edge; `crumb` is its broken inside. */
const DOUGH = { lit: 0xe9c588, mid: 0xe4bc7b, low: 0xdcae69, rim: 0xc4904c, crumb: 0xf6e2b4 } as const;

const MARKS: Key = {
  // Salt: creamy in the light, and the cool side that is turned away from it.
  W: 0xfdf6e6, w: 0xdccfca,
  // Lime zest: lit, plain, underneath, and so thin that the dough shows through.
  l: 0xa9cf48, G: 0x78ab2b, g: 0x4d7a1d, t: 0xbfbd64,
  // The shadow that the wall of the hole throws on the caramel, the caramel up to its lit side, and the glint.
  k: 0x74370f, K: 0x9c5519, o: 0xc27119, O: 0xd6871f, y: 0xf0ab39, '*': 0xfffbe9,
  // Nut skin.
  d: 0xa87a55,
};

const BIG = [
  '...........................',
  '...........................',
  '...........................',
  '...........................',
  '..........WW...............',
  '.........WWWw..............',
  '.....d....ww............d..',
  '...........WWW..GG.........',
  '...........WWw.lG..........',
  '............w..G...........',
  '.........kkK..lG...lG......',
  '........kOyyO.G...t..G..l..',
  '....WW..ky*yO.G.......GG...',
  '....WWw.KOyyO.GG...........',
  '.........oOO...G...........',
  '..............GG...........',
  '...........tGG.............',
  '................WW.........',
  '....d..........WWWw........',
  '.......lG.......ww.........',
  '........GG.................',
  '.........G.................',
  '...................d.......',
  '...........................',
  '...........................',
  '...........................',
  '...........................',
];

/** A round of dough, `d` pixels across, on a canvas one pixel wider all round. */
const dough = (d: number): Bitmap => {
  const c = d / 2 + 1;
  const b = new Bitmap(d + 2, d + 2).oval(c, c, d / 2, d / 2, DOUGH.lit);
  for (let y = 1; y <= d; y++) {
    for (let x = 1; x <= d; x++) {
      if (b.get(x, y) < 0) continue;
      const u = x + 0.5 - c;
      const v = y + 0.5 - c;
      const far = Math.hypot(u, v);
      if (far > d / 2 - 1) b.px(x, y, u + v > d / 4 ? DOUGH.rim : DOUGH.low);
      else if (d > 20 && far > d * 0.38) b.px(x, y, DOUGH.mid);
    }
  }
  return b;
};

/** What lies on the small ones, one letter for each piece: a hole, a smaller hole, a flake of salt. */
const PIECES: Readonly<Record<string, readonly string[]>> = {
  O: ['.kkK.', 'kOyyO', 'ky*yO', 'KOyyO', '.oOO.'],
  o: ['.kk.', 'k*yO', 'kyyO', '.OO.'],
  S: ['WW', 'Ww'],
};

/** The thread of zest on them is a single pixel thin, and softer, so that the caramel stays the first thing one sees. */
const ZEST = 0x8bb23c;

/** The same cookie an eighth of a turn apart. All other steps are quarter turns of these two. */
const TURN = [[
  '.................',
  '.................',
  '.......SS........',
  '.......SS........',
  '.................',
  '....OOOOO....Z...',
  '....OOOOO.ZZZ....',
  '....OOOOO.Z......',
  '....OOOOO.Z......',
  '....OOOOO.Z......',
  '.........Z.......',
  '.......ZZ........',
  '...........SS....',
  '...........SS....',
  '.................',
  '.................',
  '.................',
], [
  '.................',
  '.................',
  '.................',
  '...........SS....',
  '.....OOOOO.SS....',
  '.....OOOOO.......',
  '.....OOOOO.......',
  '.....OOOOO.......',
  '.....OOOOO.......',
  '....Z.....ZZZ....',
  '.....ZZ..Z...Z...',
  '.......ZZ........',
  '.................',
  '.......SS........',
  '.......SS........',
  '.................',
  '.................',
]] as const;

/** For the display. */
const MINI = [
  '.............',
  '.............',
  '.....SS......',
  '.....SS...Z..',
  '...oooo.ZZ...',
  '...oooo.Z....',
  '...oooo.Z....',
  '...oooo.Z....',
  '.......Z.....',
  '.....ZZ..SS..',
  '.........SS..',
  '.............',
  '.............',
];

/** A small one, `quarters` further round. The pieces travel with it, but the light on them stays where it is. */
const small = (map: readonly string[], quarters = 0): Bitmap => {
  let rows = map;
  for (let q = 0; q < quarters; q++) {
    const from = rows;
    rows = from.map((_, y) => from.map((_, x) => from[from.length - 1 - x]![y]).join(''));
  }
  const b = dough(rows.length);
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const piece = PIECES[ch];
    if (ch === 'Z') b.px(x + 1, y + 1, ZEST);
    // A piece is drawn once, from its upper left corner.
    else if (piece && row[x - 1] !== ch && rows[y - 1]?.[x] !== ch) b.art(x + 1, y + 1, piece, MARKS);
  }));
  return b;
};

/** Where the teeth have been: for every row of the dough the column from which it is gone. */
const BITE = [17, 11, 10, 10, 11, 13, 12, 12, 13, 15] as const;

/** Held up happily with some of it gone. The edge of a bite shows the pale inside of the dough. */
const bitten = (): Bitmap => {
  const b = small(TURN[0]);
  const gone = (x: number, y: number): boolean => x > (BITE[y - 1] ?? 17);
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      if (b.get(x, y) < 0) continue;
      if (gone(x, y)) b.clearPx(x, y);
      else if (gone(x + 1, y) || gone(x, y - 1) || gone(x, y + 1)) b.px(x, y, b.get(x, y) === MARKS.O ? MARKS.y! : DOUGH.crumb);
    }
  }
  return b.outline(INK);
};

export const drawLinzer = (atlas: Atlas): void => {
  atlas.add('linzer-big', dough(27).art(1, 1, BIG, MARKS).outline(INK), 14, 14);
  for (let n = 0; n < 8; n++) atlas.add(`linzer-${n}`, small(TURN[n & 1]!, n >> 1).outline(INK), 9, 9);
  atlas.add('linzer-bite-0', bitten(), 9, 9);
  atlas.add('icon-linzer', small(MINI).outline(INK), 7, 7);
};

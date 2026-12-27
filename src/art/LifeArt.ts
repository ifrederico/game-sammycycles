import type { Atlas } from './Atlas.ts';
import { BAYER4, Bitmap, MAT, mix } from './Bitmap.ts';
import { INK, PAPER, dots, family as strip, plant, type Key, type Rows } from './Figure.ts';
import { TINY, paintText, textWidth } from './Font.ts';
import { C } from './Palette.ts';
import { drawBirds } from './animals/Birds.ts';
import { drawFourlegs } from './animals/Fourlegs.ts';
import { drawCommuters } from './people/Commuters.ts';
import { drawParkLife } from './people/ParkLife.ts';
import { drawFinder } from './people/Finder.ts';
import { drawRiders } from './people/Riders.ts';
import { drawStrollers } from './people/Strollers.ts';
import { clamp } from '../utils/Math.ts';

/**
 * Everything Sammy can pick up, everything that flies about when he lands, and the little pictures in the menus.
 * The people and the animals live next door, in `people/` and `animals/`; `drawLife` lets them in.
 */

const family = (atlas: Atlas, name: string, frames: number, fps: number, draw: (n: number) => Bitmap, ax?: number, ay?: number): void =>
  strip(atlas, name, { frames, fps }, draw, ax, ay);

/** A small drawing on a roomy canvas: text-art, outlined, planted `ground` rows down. */
const critter = (w: number, h: number, draw: (b: Bitmap) => void, after?: (b: Bitmap) => void): Bitmap => {
  const b = new Bitmap(w, h);
  draw(b);
  b.outline(INK);
  after?.(b);
  return b;
};

// --------------------------------------------------------------------------------------------- pickups

/**
 * Pickups keep their daylight after dark: every bright pixel glows, only the shaded ones take the colour of
 * the night. They have to be read in a quarter of a second at any hour.
 */
const shine = (b: Bitmap, from = 140): Bitmap => {
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      const c = b.get(x, y);
      if (c >= 0 && (c >> 16) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11 >= from) b.px(x, y, c, MAT.glow);
    }
  }
  return b;
};

const GOLD: Key = { Y: C.taxi, L: 0xffe08a, W: C.paper, d: 0xd1912f, D: 0x9a6236 };

const drawPickups = (atlas: Atlas): void => {
  const pickup = (name: string, frames: number, fps: number, draw: (n: number) => Bitmap, ax: number, ay: number): void => {
    family(atlas, name, frames, fps, (n) => shine(draw(n)), ax, ay);
  };
  // Six frames are half a turn; a star looks the same from behind.
  const stars: Rows[] = [
    ['....L', '...LYY', '...LYY', 'LLLLYYYYY', '.LLYYYYd', '..LYYYd', '..YYYYd', '.YYYdYdd', '.Yd...dd'],
    ['....L', '...LLY', '...LLY', '.LLLLYYY', '..LLYYY', '...LYY', '...YYY', '..YYdYd', '..Y...d'],
    ['....L', '....L', '...LLY', '..LLLYY', '...LLY', '...LLY', '...LYY', '..LL.Yd', '..L...d'],
    ['....L', '...LY', '...LY', '...LYd', '...LYd', '...LY', '...Yd', '...Yd', '....d'],
    ['....Y', '....Y', '...Ydd', '..YYddd', '...Ydd', '...Ydd', '...Ydd', '..YY.dd', '..Y...d'],
    ['....Y', '...YYd', '...YYd', '.YYYYddd', '..YYYdd', '...YYd', '...YYd', '..YYddd', '..d...d'],
  ];
  // The glint runs corner to corner and is gone by the time the star is edge-on.
  const glint = [4, 7, 10, 99, 99, 2];
  pickup('star', 6, 10, (n) => critter(13, 13, (b) => {
    b.art(2, 2, stars[n]!, GOLD);
    for (let y = 0; y < 13; y++) for (let x = 0; x < 13; x++) if (b.mat(x, y) && x + y - 4 === glint[n]) b.px(x, y, PAPER);
  }), 6, 6);

  pickup('coffee', 4, 6, (n) => critter(14, 20, (b) => {
    b.art(2, 7, ['.WWWWWw', 'WWWWWWWww', 'llllllllm', '.CCCCCCc', '.OOkOkOq', '.OOkkkOq', '.OOkkkOq', '.CCCCCCc', '..CCCCc', '..CCCCc'], {
      W: C.paper, w: 0xd8cfd0, l: 0xb7a9b0, m: 0x9a8fa3, C: C.cream, c: 0xcbb894, O: C.terracotta, q: 0xac5543, k: 0x7a3f38,
    });
  }, (b) => {
    const wave = [[0, 1, 1, 0, 0], [1, 1, 0, 0, 1], [1, 0, 0, 1, 1], [0, 0, 1, 1, 0]][n]!;
    for (let j = 0; j < 4; j++) b.px(4 + wave[j]!, 5 - j, PAPER);
    for (let j = 0; j < 4; j++) b.px(7 + wave[j + 1]!, 4 - j, PAPER);
  }), 7, 11);

  // The slice hangs from its crust and swings by the tip.
  const swing: readonly (readonly (readonly [number, number])[])[] = [
    [[1, 9], [1, 8], [1, 8], [2, 7], [2, 6], [2, 6], [3, 5], [3, 4]],
    [[1, 9], [1, 9], [2, 8], [2, 8], [3, 7], [3, 7], [4, 6], [5, 5]],
    [[1, 9], [2, 9], [2, 9], [3, 8], [4, 8], [4, 8], [5, 7], [6, 7]],
    [[1, 9], [1, 9], [2, 8], [2, 8], [3, 7], [3, 7], [4, 6], [5, 5]],
  ];
  pickup('pizza', 4, 6, (n) => critter(17, 18, (b) => {
    const key: Key = { C: 0xe8ad62, c: 0xc9803f, d: 0x9a5a36, L: 0xffd9a0 };
    b.art(3, 2, ['.LLCCCCCc', 'LLCCCLCCCCc', 'cddddddddcc'], key);
    swing[n]!.forEach(([x0, x1], j) => {
      for (let x = x0; x <= x1; x++) b.px(3 + x, 5 + j, x === x1 ? 0xdf962f : x === x0 && j < 6 ? 0xffe08a : C.taxi);
    });
    const k = [-1, 0, 1, 0][n]!;
    const pepperoni = (x: number, y: number): void => {
      b.rect(3 + x, 5 + y, 2, 2, 0xd8443f);
      b.px(4 + x, 6 + y, 0xac3a3f);
      b.px(3 + x, 5 + y, 0xf0766a);
    };
    pepperoni(2, 0);
    pepperoni(k < 0 ? 6 : 7, 1);
    pepperoni(4 + k, 4);
    const tip = 3 + [3, 5, 7, 5][n]!;
    const drip = [1, 2, 1, 3][n]!;
    for (let j = 0; j < drip; j++) b.px(tip, 13 + j, j === drip - 1 ? 0xffe08a : C.taxi);
  }), 8, 9);

  pickup('bell', 4, 10, (n) => critter(20, 18, (b) => {
    const s = [0, 1, 0, -1][n]!;
    const steel: Key = { S: 0xb4bccd, s: 0x7b86a3, l: 0xe8e6ee };
    b.art(5, 11, ['.sSSSSSs', '...SSs', '...SSs'], steel);
    // The thumb lever flicks as the dome swings.
    b.art(14, 10 - Math.abs(s), ['..lS', '.SlS', 'SS'], steel);
    b.art(4 + s, 3, ['....LLL', '..LLYYYY', '.LWWYYYYY', '.LWYYYYYYd', 'LLYYYYYYYdd', 'LYYYYYYYYdd', 'dYYYYYYYddd', '.ddddddddd'], GOLD);
    b.px(4 + s + [3, 5, 8, 6][n]!, 3 + [2, 1, 2, 2][n]!, PAPER);
  }, (b) => {
    if (n === 1) dots(b, PAPER, 2, 5, 1, 6, 1, 7, 17, 3, 18, 4);
    if (n === 3) dots(b, PAPER, 17, 5, 18, 6, 18, 7, 2, 3, 1, 4);
  }), 9, 8);

  pickup('postcard', 4, 5, (n) => critter(19, 16, (b) => {
    const tilt = [0, 1, 0, -1][n]!;
    const art = ['WWWWWWWWWWWWW', 'WppppppppWRRW', 'WpNppppNpWRPW', 'WPNPSSPNNWWWW', 'WPNSSSSNNWbbW', 'WNNSSSSNNWWWW', 'WNNNNNNNNWbbW', 'WttttttttWbWW', 'WWWWWWWWWWWWw'];
    const key: Key = { W: C.paper, w: 0xd8c6a8, p: C.pink, P: C.peach, S: C.taxi, N: 0x343d57, t: 0x3f8f94, R: C.red, b: 0x9899b5 };
    for (let x = 0; x < 13; x++) {
      const dy = 3 + Math.round((tilt * (x - 6)) / 7);
      for (let y = 0; y < 9; y++) b.px(3 + x, dy + y, key[art[y]![x]!]!);
    }
    const g = n * 5 - 2;
    for (let j = 0; j < 9; j++) {
      const x = g + 4 - Math.floor(j / 2);
      if (x >= 0 && x < 13) b.px(3 + x, 3 + j + Math.round((tilt * (x - 6)) / 7), PAPER);
    }
  }), 9, 7);

  pickup('helmet', 4, 6, (n) => critter(17, 13, (b) => {
    b.art(2, 1, ['....LLLL', '..LLLLCCCC', '.LLCvCCvCCv', '.LCvCCvCCvc', 'LLCCCCCCCCcc', 'RRRRRRRRRRRr', 'CCCCCCCCCCCccc', 'ccckkkkkkk', '.cc'], { L: C.paper, C: C.cream, c: 0xb9a98f, v: 0x8d8790, k: 0x343d57, R: C.red, r: 0xb73a45 });
    // Glint sliding over the shell from back to front.
    const g = [99, 3, 6, 9][n]!;
    for (let j = 0; j < 6; j++) if (b.mat(3 + g - Math.floor(j / 2), 1 + j)) b.px(3 + g - Math.floor(j / 2), 1 + j, j === 5 ? 0xffb3a8 : PAPER);
  }), 8, 6);
};

// --------------------------------------------------------------------------------------------- effects

const drawEffects = (atlas: Atlas): void => {
  const sparks: Rows[] = [
    ['', '', '', '....W', '...WGW', '....W'],
    ['', '', '....W', '....W', '..WWGWW', '....W', '....W'],
    ['....W', '....W', '....G', '...GWG', 'WWGWWWGWW', '...GWG', '....G', '....W', '....W'],
    ['', '....g', '', '....G', '.g.GWG.g', '....G', '', '....g'],
  ];
  family(atlas, 'spark', 4, 14, (n) => new Bitmap(9, 9).art(0, 0, sparks[n]!, { W: PAPER, G: C.taxi, g: 0xe0a35a }, MAT.glow), 4, 4);

  family(atlas, 'puff', 5, 14, (n) => {
    const b = new Bitmap(15, 13);
    const K: Key = { W: C.paper, C: 0xe9dccb, l: 0xb7b3c4, d: 0x9899b5 };
    const rows: Rows[] = [
      ['', '', '', '', '.....WW', '....WWCl', '....WCCl', '.....ll'],
      ['', '', '', '....WWW', '...WWWWl', '...WWCCWl', '...WCCCCl', '....lCll'],
      ['', '', '....WWW', '...WWWWWW', '..WWWWWCWl', '..WWWCCCCl', '..WCCCCCCl', '...lCCCll', '....lll'],
      ['', '...WW..WW', '..WWWCWWWl', '..WWC..CCl', '.WWC....CCl', '.WCC....CCl', '..CCC..CCl', '..lCCCCCl', '...ll.ll'],
      ['...W....W', '..W......l', '', '.W........l', '.C........l', '', '..C......l', '...l....l'],
    ];
    return b.art(1, 1, rows[n]!, K);
  }, 7, 6);

  const leaves: Rows[] = [['.OL', 'OOO', 'dO'], ['OOL', '.dOO'], ['d.', 'OO', 'LO', '.L'], ['LOO.', '.OOd']];
  family(atlas, 'leaf', 4, 8, (n) => new Bitmap(4, 4).art(0, 0, leaves[n]!, { O: 0xd98a3d, L: 0xf0b56a, d: 0x9a5a36 }), 2, 2);
  family(atlas, 'feather', 2, 4, (n) => new Bitmap(6, 5).art(0, 0, n ? ['.LL', 'LLLB', '..BBbb'] : ['....b', '..LBB', '.LLB', 'LL'], { L: 0xd9d6de, B: 0x9899b5, b: 0x6f7699 }), 3, 2);
  plant(atlas, 'heart', critter(9, 9, (b) => b.art(1, 1, ['.RR.RR', 'RPRRRRR', 'RPRRRRR', '.RRRRr', '..RRr', '...r'], { R: C.red, P: 0xffb3a8, r: 0xb73a45 }, MAT.glow)), 4, 4);

  family(atlas, 'steam', 4, 5, (n) => {
    const b = new Bitmap(24, 24);
    const blobs: [number, number, number][][] = [
      [[10, 17, 4.5], [14, 16, 4], [12, 12, 4]],
      [[9, 16, 4.6], [15, 15, 4.6], [12, 10, 4.6]],
      [[8, 14, 4.8], [15, 13, 5], [11, 8, 5]],
      [[7, 12, 4.6], [16, 11, 5], [11, 6, 5]],
    ];
    for (let y = 0; y < 24; y++) {
      for (let x = 0; x < 24; x++) {
        let d = 0;
        let lit = 0;
        for (const [cx, cy, r] of blobs[n]!) {
          const k = 1 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
          if (k > d) {
            d = k;
            lit = cx - x + (cy - y);
          }
        }
        const fade = [1, 0.9, 0.66, 0.42][n]!;
        if (d <= 0) continue;
        const level = clamp((d * 2.4 + 0.25) * fade, 0, 1) * 16;
        if (BAYER4[((y & 3) << 2) | (x & 3)]! < level) b.px(x, y, lit > 1 ? PAPER : lit > -3 ? 0xe3d8d2 : 0xc3bccb);
      }
    }
    return b;
  }, 12, 12);
};

// ------------------------------------------------------------------------------------------- interface

/** Where the light falls on it, what it is, and its shade: the same three steps on everything that stands on a button. */
export type Tones = readonly [light: number, own: number, shade: number];

export const BONE: Tones = [0xffffff, C.paper, 0xd9cdbd];
export const SUN: Tones = [0xfff0b8, C.taxi, 0xc98a2a];
export const TUBE: Tones = [0xa6efe6, C.cyan, 0x3f9aa6];
/** The sea on a stamp, handwriting, and the darkness behind a door: all dark enough to be there in black and white, too. */
const SEA: Tones = [0x2a7f92, 0x2a7f92, 0x2a7f92];
const PENCIL: Tones = [0x5d6489, 0x5d6489, 0x5d6489];
const HOLE: Tones = [0x3a4668, 0x3a4668, 0x3a4668];
/** Brighter than the red of the city: it has to be seen on dark glass, and still be there in black and white. */
const STOP: Tones = [0xff9a8a, 0xf4574f, 0xd8524c];
const SIGN: Readonly<Record<string, Tones>> = { '#': BONE, Y: SUN, c: TUBE, t: SEA, l: PENCIL, n: HOLE, x: STOP };

/** The pixel its weight rests on. */
const weight = (b: Bitmap): { x: number; y: number } => {
  let [n, x, y] = [0, 0, 0];
  for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) if (b.mat(i, j)) [n, x, y] = [n + 1, x + i, y + j];
  return { x: x / n, y: y / n };
};

/**
 * On a canvas with a middle pixel, and its weight on that pixel: wherever it is stamped, it sits in the middle. `lit`: the part of it that
 * weighs anything. A shadow does not, or it would push the drawing up.
 */
const centred = (b: Bitmap, lit = b): Bitmap => {
  const at = weight(lit);
  const [x, y] = [Math.round(at.x), Math.round(at.y)];
  const [rx, ry] = [Math.max(x, b.w - 1 - x), Math.max(y, b.h - 1 - y)];
  return new Bitmap(rx * 2 + 1, ry * 2 + 1).blit(b, rx - x, ry - y);
};

/** What stands on buttons and in lists: a few flat parts, with the light on their upper edges and shade along the lower ones. */
const icon = (atlas: Atlas, name: string, rows: Rows): void => {
  const b = new Bitmap(Math.max(...rows.map((r) => r.length)), rows.length);
  const part = (x: number, y: number): Tones | undefined => SIGN[rows[y]?.[x] ?? '.'];
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      const tones = part(x, y);
      const [over, under] = [part(x, y - 1), part(x, y + 1)];
      if (tones) b.px(x, y, tones[!over && under ? 0 : over && !under ? 2 : 1]);
    }
  }
  atlas.add(name, centred(b), 0, 0);
};

/** What hangs over the open city has a hard navy shadow, one pixel down. */
const shadowed = (b: Bitmap): Bitmap => {
  const out = new Bitmap(b.w, b.h + 1);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (b.mat(x, y)) out.px(x, y + 1, C.navy);
  return out.blit(b, 0, 0);
};

const drawIcons = (atlas: Atlas): void => {
  // The four round buttons of the title: paper, and one part of each in the colour of Sammy's bicycle.
  icon(atlas, 'icon-bike', ['.....###...##....', '......c....c.....', '......cccccc.....', '......c....c.....', '..###..c..c.c##..', '.#...#.c..c#c..#.', '#.....#.cc#..c..#', '#..cccccc.#..c..#', '#.....#...#.....#', '.#...#.....#...#.', '..###.......###..']);
  icon(atlas, 'icon-postcard', ['###############', '######l####ccc#', '#llll#l####ttt#', '######l####ttt#', '#lll##l########', '######l#llllll#', '#llll#l########', '######l#llll###', '###############']);
  icon(atlas, 'icon-gear', ['.....###.....', '.##..###..##.', '.###########.', '..#########..', '..###...###..', '####.....####', '####.....####', '####.....####', '..###...###..', '..#########..', '.###########.', '.##..###..##.', '.....###.....']);
  icon(atlas, 'icon-sound', ['....#', '...##...c', '..###....c', '#####.c...c', '#####..c..c', '#####..c..c', '#####..c..c', '#####.c...c', '..###....c', '...##...c', '....#']);
  icon(atlas, 'icon-mute', ['....#', '...##', '..###.xx...xx', '#####.xxx.xxx', '#####..xxxxx', '#####...xxx', '#####..xxxxx', '#####.xxx.xxx', '..###.xx...xx', '...##', '....#']);

  // In a list, beside words and signs of eleven pixels, the large gear would be the loudest.
  icon(atlas, 'icon-cog', ['....###....', '.##.###.##.', '.#########.', '..#######..', '####...####', '####...####', '####...####', '..#######..', '.#########.', '.##.###.##.', '....###....']);
  icon(atlas, 'icon-play', ['##', '####', '######', '########', '#########', '########', '######', '####', '##']);
  icon(atlas, 'icon-restart', ['....####..#', '..#######.#', '.###...####', '.##.....###', '##.....####', '##', '##.......##', '.##.....##', '.###...###', '..#######', '....###']);
  icon(atlas, 'icon-home', ['.....#', '....###.##', '...#######', '..########', '.#########', '###########', '.#########', '.###nnn###', '.###nnn###', '.###nnn###']);
  icon(atlas, 'icon-lock', ['..#####', '.##...##', '.##...##', '.##...##', '#########', '###nnn###', '###nnn###', '####n####', '####n####', '#########']);

  const G: Key = { Y: C.taxi, L: 0xffe08a, d: 0xd1912f, D: 0x9a6236 };
  const flat = (rows: Rows, key: Key): Bitmap => new Bitmap(Math.max(...rows.map((r) => r.length)), rows.length).art(0, 0, rows, { '#': PAPER, s: 0xcfc3b8, n: C.navy, ...key });
  // This one stands beside words. There the middle of its height counts.
  atlas.add('icon-trophy', flat(['LYYYYYYYd', 'YLYYYYYdY', 'Y.LYYYd.Y', 'Y.LYYYd.Y', '.YLYYYdY', '..LYYYd', '...LYd', '....Y', '....Y', '...LYd', '..LYYYd'], G), 0, 0);
  const bolt = flat(['....LY', '...LY', '..LYY', '..LY', '.LYYYY', '.LYYYd', '...Yd', '..YY', '..Yd', '.Yd', '.d'], G);
  atlas.add('icon-bolt', centred(shadowed(bolt), bolt), 0, 0);
  // Sammy's own helmet from the side, red stripe and all. A lost one is an empty outline, crossed out.
  atlas.add('icon-helmet', shadowed(flat(['...nnnnnn', '.nn###RRRnn', '.n#####RRR#n', 'n#v##v##RRR#n', 'n########RR#n', 'n########RR#n', 'nssssssssRRsn', 'nnnnnnnnnnnnn', '.nn'], { R: C.red, v: 0xb9a98f })), 0, 0);
  // The one he can win back: small, at the end of a row of pips.
  atlas.add('icon-mend', shadowed(flat(['..nnnnn', '.n##RRnn', 'n###RRR#n', 'n#v##RR#n', 'nsssssRsn', 'nnnnnnnnn', '.nn'], { R: C.red, v: 0xb9a98f })), 0, 0);
  atlas.add('icon-helmet-off', shadowed(flat(['...oooooo', '.ooddddddoo', '.odXdddddXdo', 'oddXXdddXXddo', 'oddddXXXddddo', 'oddddXXXddddo', 'oddXXdddXXddo', 'ooooooooooooo', '.oo'], { o: 0x7f8bb0, d: 0x1b2442, X: C.red })), 0, 0);
};

const drawKeys = (atlas: Atlas): void => {
  const ARROWS: Readonly<Record<string, Rows>> = { '←': ['..#', '.##', '######', '.##', '..#'], '→': ['...#', '...##', '######', '...##', '...#'] };
  const cap = (name: string, w: number, label: string, on: boolean): void => {
    const h = 12;
    const b = new Bitmap(w, h);
    const top = on ? 2 : 0;
    const face = on ? C.taxi : PAPER;
    const side = on ? 0xb0853f : 0x9899b5;
    b.rect(1, top, w - 2, h - top, side).rect(0, top + 1, w, h - top - 2, side);
    b.rect(1, top, w - 2, 9, face).rect(0, top + 1, w, 7, face);
    b.hline(1, h - 1, w - 2, mix(side, C.navy, 0.35));
    b.hline(1, top + 8, w - 2, on ? 0xe0a030 : 0xdccfbd);
    const arrow = ARROWS[label];
    if (arrow) b.art(3, top + 2, arrow, { '#': C.navy });
    else paintText(b, Math.floor((w - textWidth(TINY, label)) / 2), top + 2, label, C.navy, TINY);
    atlas.add(`${name}${on ? '-on' : ''}`, b, 0, 0);
  };
  cap('key-space', 34, 'SPACE', false);
  cap('key-space', 34, 'SPACE', true);
  cap('key-shift', 26, 'SHIFT', false);
  cap('key-left', 12, '←', false);
  cap('key-right', 12, '→', false);
};

/** One after the other, so that the loading screen can move in between. */
export const LIFE: readonly ((atlas: Atlas) => void)[] = [
  drawCommuters, drawStrollers, drawFinder, drawRiders, drawParkLife, drawBirds, drawFourlegs, drawPickups, drawEffects, drawIcons, drawKeys,
];

export const drawLife = (atlas: Atlas): void => {
  for (const draw of LIFE) draw(atlas);
};

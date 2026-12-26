import type { Atlas } from '../Atlas.ts';
import { Bitmap, MAT } from '../Bitmap.ts';
import { INK, dots, family, type Key, type Rows } from '../Figure.ts';
import { C } from '../Palette.ts';

type At = readonly [x: number, y: number];

/** Outlines the bird; whatever is thinner than its outline (feet, crumbs, ripples) comes afterwards. */
const bird = (w: number, h: number, draw: (b: Bitmap) => void, after?: (b: Bitmap) => void): Bitmap => {
  const b = new Bitmap(w, h);
  draw(b);
  b.outline(INK);
  after?.(b);
  return b;
};

/** One part laid over another, with a line of `edge` only where they meet. */
const lay = (b: Bitmap, x: number, y: number, rows: Rows, key: Key, edge: number): void => {
  const w = Math.max(...rows.map((r) => r.length));
  const t = new Bitmap(w + 2, rows.length + 2).art(1, 1, rows, key);
  for (let j = 0; j < t.h; j++) {
    for (let i = 0; i < t.w; i++) {
      const c = t.get(i, j);
      const by = t.mat(i - 1, j) || t.mat(i + 1, j) || t.mat(i, j - 1) || t.mat(i, j + 1);
      if (c >= 0) b.px(x - 1 + i, y - 1 + j, c);
      else if (by && b.mat(x - 1 + i, y - 1 + j) !== 0) b.px(x - 1 + i, y - 1 + j, edge);
    }
  }
};

/**
 * Eyes, beaks and the upper edge of the wings catch the street lights, so a dark bird on a dark road still has
 * a face and a shape.
 */
const gleam = (b: Bitmap, key: Key): Bitmap => {
  const glow = [key.o, key.w, key.y, key.f];
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      const c = b.get(x, y);
      const top = b.get(x, y - 1) === INK && b.get(x, y - 2) < 0;
      if (top && (c === key.L || c === key.k)) b.px(x, y, c === key.L ? key.i! : key.j!, MAT.glow);
      else if (glow.includes(c)) b.px(x, y, c, MAT.glow);
    }
  }
  return b;
};

// --------------------------------------------------------------------------------------------- pigeons

/** L wing, B chest, b belly and far wing, k bars and tail, H head, G and P the shimmer, i j the edges in the light, o e eye, w y beak, f F feet. */
const SLATE: Key = {
  L: 0xdde2f0, B: 0xa2aacd, b: 0x747db0, k: 0x3d4670, H: 0x6472a6, G: 0x3fb38c, P: 0xc873b8, W: C.paper,
  i: 0xc4cef4, j: 0x7f8dcb, o: 0xff9a3c, e: INK, w: C.paper, y: 0xf0b48a, f: 0xff8a80, F: 0xc45a62,
};
const WHITE: Key = {
  ...SLATE, i: 0xf2ecf8, j: 0xb4aed0, L: 0xfffaf0, B: 0xeadfd8, b: 0xb3abc4, k: 0x7d7a9e, H: 0xfff6e8, G: 0xb5dfc4, P: 0xf0bfd4, w: 0xf6c08a, y: 0xe8935f,
};

const STAND: Rows = [
  '.......LLLLBB',
  '....LLLLLLLBBB',
  '..LLLLkLLLkLBBB',
  '.LLLLkkLLkkLBBB',
  'kkLLkkLLkkLBBBB',
  'kkkkkLLLkLBBBBB',
  '.kkkkkbbbBBBBB',
  '.....bbbbbBBB',
];
const LOW: Rows = [
  'k',
  'kkkLL',
  '.kkLLLLL',
  '..kLLkLLLLPG',
  '...LkkLLkLPGGHH',
  '...bLLLkkLBPGHHHH',
  '....bLLkLBBPPHoeH',
  '.....bbBBBBBPHooH',
  '......bbBBBBB.HHww',
  '........bbBB...wy',
];
const DOWN: Rows = [
  'k',
  'kkk',
  '.kkLL',
  '.kkLLLL',
  '..kLLkLLL',
  '..LLkkLLkL',
  '...bLLLkkLBB',
  '....bLLkLBBPP',
  '.....bbBBBPPGG',
  '......bBBBPGGHH',
  '.......bbBBGHHHH',
  '...........HHoeH',
  '...........HHooH',
  '............HHww',
  '.............wy',
];
const HEAD: Rows = ['.HHH', 'HHHHH', 'HHoeHw', 'HHooHwy', '.HHHH'];
/** Over its shoulder, with one eye, as pigeons do: two eyes in front would make it an owl. It knows what you did. */
const BACK: Rows = ['...HHH', '..HHHHH', '.wHeoHH', 'ywHooHH', '..HHHH'];
const BACK_SHUT: Rows = ['...HHH', '..HHHHH', '.wHHHHH', 'ywHeeHH', '..HHHH'];
/** The shimmer hangs from the head and spills over the chest. */
const NECK: Rows = ['.GGGG', '.GGGGG', 'GGGGPP', '..PPPPP', '...PPPP'];

const foot = (b: Bitmap, x: number, top: number, ground: number, c: number): void => {
  b.vline(x, top, ground - top, c).hline(x, ground, 3, c);
};

interface Wing {
  readonly near: Rows;
  readonly at: At;
  readonly far: Rows;
  readonly to: At;
  /** Height of the body: it sinks as the wings rise and is thrown up as they come down. */
  readonly y: number;
}
const BEAT: readonly Wing[] = [
  {
    near: ['kk', 'kkk', 'kkkL', '.kkLL', '.kkkLL', '..kkLLL', '..kkLkLL', '...kLkLLL', '....LLLLL', '....LLLLL', '.....LLL'], at: [4, 1],
    far: ['...bb', '..bbb', '..bbb', '.bbbb', '.bbbb', 'bbbb', 'bbbb', 'bbbb', 'bbb'], to: [13, 2], y: 9,
  },
  {
    near: ['kkkk', 'kkkkkLL', '.kkkkLLLL', '...kkLkLLL', '....kkLkLLL', '......LLLLL', '.......LLL'], at: [2, 5],
    far: ['....bb', '..bbbb', '.bbbbb', 'bbbbb', 'bbbb', 'bbb'], to: [13, 4], y: 9,
  },
  {
    near: ['......LLLLL', '.....LLLLLL', '....LLkLLLL', '...LkkLLLL', '..kkkkLLL', '.kkkkkLL', 'kkkkkk', 'kkkk', 'kk'], at: [4, 12],
    far: ['.....bb', '....bbbb', '...bbbbb', '...bbbbb', '..bbbbb', '..bbbbb', '.bbbbb', '.bbbb', 'bbbbb', 'bbbb', 'bbbb'], to: [11, 2], y: 8,
  },
  {
    near: ['.LLLLL', '.LLLLLL', '.LLkLLL', '.LkkLLL', '..kkkLL', '..kkkLL', '..kkkk', '...kkk', '...kkk', '....k'], at: [7, 12],
    far: ['bbbb', 'bbbbb', '.bbbbb', '..bbbb', '...bbb', '....bb'], to: [13, 13], y: 7,
  },
  {
    near: ['...LLLLL', '..LLLkLLL', '.LLkkLLLL', 'kkkLkLLL', 'kkkkkLL', 'kkkk', 'kkk', '.k'], at: [6, 10],
    far: ['.bbb', 'bbbb', 'bbb'], to: [12, 5], y: 7,
  },
  {
    near: ['...LLL', '.LLLLLL', 'kkLkLLLL', 'kkkkLkLLL', 'kkk.LLLLL', 'kk...LLL'], at: [6, 5],
    far: ['..bbb', '.bbbb', 'bbbb', 'bbb'], to: [14, 4], y: 8,
  },
];
const FLYING: Rows = [
  '..............HHH',
  '.............HHHHH',
  '............GHHoeHw',
  'k...........GGHooHwy',
  'kkkWWBBBBBBGGGGHH',
  'kkkWWBBBBBBBPPPP',
  '.kkkWbBBBBBPPPP',
  '.....bbbBBBBBB',
  '.......bbbbb',
];

const pigeons = (atlas: Atlas, name: string, key: Key): void => {
  const W = 22;
  const H = 21;
  const X = 2;
  const ground = 19;
  // The head darts ahead, then waits in the air while the body walks up to it.
  const bob = [2, 2, 1, 0, 2, 2, 1, 0];
  const step = [[10, 0], [9, 0], [8, 0], [7, 0], [6, 1], [7, 2], [9, 2], [10, 1]] as const;
  const up = (b: Bitmap, dx: number, dip: number, head: Rows): void => {
    b.art(X, 8 + dip, STAND, key);
    b.art(X + 7 + dx, 7, NECK, key);
    b.art(X + (head === HEAD ? 7 : 6) + dx, 2, head, key);
  };
  const legs = (b: Bitmap, n: number, back: number, front: number, l0: number, l1: number): void => {
    foot(b, X + back, 16, ground - l0, n < 0 ? key.f! : key.F!);
    foot(b, X + front, 16, ground - l1, key.f!);
  };
  family(atlas, `${name}-walk`, { frames: 8, fps: 12, stride: 8 }, (n) => gleam(bird(W, H, (b) => up(b, bob[n]!, n % 4 === 1 ? 1 : 0, HEAD), (b) => {
    const [fx, fl] = step[(n + 4) % 8]!;
    const [nx, nl] = step[n]!;
    legs(b, n, fx + 1, nx, fl, nl);
  }), key), W / 2, ground + 1);

  const poses = ['up', 'low', 'down', 'low', 'down', 'up', 'back', 'back', 'shut', 'back'];
  family(atlas, `${name}-peck`, { frames: poses.length, fps: 7 }, (n) => gleam(bird(W, H, (b) => {
    const pose = poses[n]!;
    if (pose === 'low') b.art(X, 7, LOW, key);
    else if (pose === 'down') b.art(X, 4, DOWN, key);
    else up(b, 1, 0, pose === 'up' ? HEAD : pose === 'back' ? BACK : BACK_SHUT);
  }, (b) => legs(b, n, 9, 6, 0, 0)), key), W / 2, ground + 1);

  family(atlas, `${name}-fly`, { frames: 6, fps: 18 }, (n) => gleam(bird(26, 28, (b) => {
    const w = BEAT[n]!;
    b.art(w.to[0], w.to[1], w.far, key);
    lay(b, 3, w.y, FLYING, key, INK);
    lay(b, w.at[0], w.at[1], w.near, key, key.k!);
  }), key), 13, 14);
};

// ----------------------------------------------------------------------------------------------- gull

/** l near wing, d its shade, b far wing, k black tips. */
const GULL: Key = { W: 0xfffaf0, s: 0xc9cbdc, l: 0xaebbd4, d: 0x7f8db0, b: 0x7f8db0, k: 0x2c3452, e: INK, Y: C.taxi, y: 0xe8743f };
const GULL_BODY: Rows = [
  '..............WWW',
  '.............WWWWW',
  '.............WWWeWYY',
  'WWW...WWWWWWWWWWWWYy',
  '.WWWWWWWWWWWWWWWW',
  '..sWWWWWWWWWWWW',
  '....sssWWWWWs',
  '.......ssss',
];
interface Span {
  readonly near: Rows;
  readonly at: At;
  readonly far: Rows;
  readonly to: At;
  readonly y: number;
}
const GLIDE: Span = {
  near: ['.....lllll', '...lllllllll', 'kkkklddlllllll', 'kkkk...dllllll', 'k........dlllll', '..........dllll'], at: [1, 6],
  far: ['.....bbbbb', '...bbbbbbbbkk', '..bbbbb...kkkk', '.bbbb........k', 'bbbb', 'bbb'], to: [14, 5], y: 10,
};
const RAISED: Span = {
  near: ['kk', 'kkk', '.kkk', '.kkll', '..llll', '..dllll', '...dllll', '....dllll', '.....dllll', '......dllll', '.......llll'], at: [4, 0],
  far: ['.......kk', '......kkk', '.....kkk', '.....bbb', '....bbbb', '...bbbb', '..bbbb', '.bbbb', 'bbbb', 'bbb'], to: [15, 1], y: 11,
};
const LEVEL: Span = {
  near: ['...lllllll', 'kkkklllllllll', '.kkkkddllllllll', '....kk..ddlllll', '...........llll'], at: [0, 9],
  far: ['...bbbbbbkkk', '.bbbbbbbbkkkk', 'bbbbb', 'bbb'], to: [15, 8], y: 10,
};
const LOWERED: Span = {
  near: ['......llllll', '.....llllll', '....llllll', '...dlllll', '..dllll', '..dlll', '.kkkl', '.kkk', 'kkk', 'kk'], at: [6, 13],
  far: ['bbbb', '.bbbb', '..bbbb', '...bbkk', '....kkk', '.....kk'], to: [18, 15], y: 9,
};

const gull = (atlas: Atlas): void => {
  // Three beats of doing nothing at all, then one lazy flap.
  const flight = [GLIDE, GLIDE, GLIDE, LEVEL, RAISED, LEVEL, LOWERED, LEVEL];
  family(atlas, 'gull-fly', { frames: flight.length, fps: 8 }, (n) => bird(32, 28, (b) => {
    const w = flight[n]!;
    const dy = n === 1 ? 1 : 0;
    b.art(w.to[0], w.to[1] + dy, w.far, GULL);
    lay(b, 5, w.y + dy, GULL_BODY, GULL, INK);
    lay(b, w.at[0] + 1, w.at[1] + dy, w.near, GULL, GULL.d!);
  }), 16, 14);
};

// ------------------------------------------------------------------------------------------- the lake

const MALLARD: Key = {
  G: 0x37a578, g: 0x23695f, H: 0x74d3a0, e: INK, Y: C.taxi, y: 0xd98a3d, W: C.paper, R: 0x9c5b45, r: 0x6b4236,
  L: 0xd6d4de, l: 0x9899b5, B: 0x536785, k: 0x2c3452, t: C.paper, f: 0xf2873a,
};
const DUCK_BODY: Rows = [
  '.k',
  'kk.....LLLLRRRRR',
  '.kk.LLLLLLLLRRRRR',
  '.tkLLLLLLLLLLRRRR',
  'tttLLBBBBLLLLRRRR',
  '.ttlLLBBBLLLlRRR',
  '..llllllllllrrr',
];
const DUCK_HEAD: Rows = ['..GGG', '.GHHGG', 'gGGGGG', 'gGGGeGYY', 'gGGGGYYYy', '.gGGG', '.WWWWW', '.RRRRR'];
const DUCK_LOOKS: Rows = ['..GGG', '.GHHGG', 'gGGGGGG', 'gGGeGGG', 'gGGGGYY', '.gGGGYYy', '..gG.y'];
const DUCK_TAIL: Rows = ['.....k', '....tkk', '....ttk', '...tttkk', '...tkkkk', '..LLkkkLL', '..LLLLLLLL', '.LLLLLLLLL', '.LLLLLLLLLL', 'LLLLLLLLLLl', 'lLLLLLLLLll'];

const ripple = (b: Bitmap, y: number, ...at: number[]): void => {
  for (let i = 0; i < at.length; i += 2) b.hline(at[i]!, y, at[i + 1]!, 0xc4e4e6);
};

const duck = (atlas: Atlas): void => {
  const Y = 19;
  family(atlas, 'duck', { frames: 8, fps: 2 }, (n) => bird(24, 22, (b) => {
    if (n === 5 || n === 6) {
      b.art(7, 8 + (n === 6 ? 1 : 0), DUCK_TAIL, MALLARD);
      return;
    }
    const dip = n % 2;
    b.art(2, 12 + dip, DUCK_BODY.slice(0, 7 - dip), MALLARD);
    if (n === 4) lay(b, 14, 11, DUCK_LOOKS, MALLARD, INK);
    else b.art(12, 5 + dip, DUCK_HEAD, MALLARD);
  }, (b) => {
    // Two orange feet pedal in the air.
    if (n === 5) dots(b, MALLARD.f!, 6, 10, 7, 10, 7, 11, 8, 12, 17, 12, 18, 12, 17, 13);
    if (n === 6) dots(b, MALLARD.f!, 5, 13, 6, 13, 7, 13, 17, 10, 18, 10, 17, 11, 16, 12);
    if (n === 7) dots(b, 0xc4e4e6, 10, 6, 9, 9, 21, 6, 22, 12);
    for (let y = Y; y < 22; y++) for (let x = 0; x < 24; x++) b.clearPx(x, y);
    if (n === 5 || n === 6) ripple(b, Y, 3 + n - 5, 5, 11, 4, 17, 4 + n - 5);
    else ripple(b, Y, 1 + (n % 2), 5, 9 - (n % 2), 8);
  }), 12, Y + 1);
};

// ----------------------------------------------------------------------------------------- butterflies

const WINGS: readonly Rows[] = [
  ['.PP.....PP', 'PLLP...PLLP', 'PLLPP.PPLLP', '.PPPPkPPPP', '..YYPkPYY', '..YYYkYYY', '...Y...Y'],
  ['..PP..PP', '.PLP..PLP', '.PLLPPLLP', '..PPkPPP', '..YYkYYP', '..YYkYY', '...Y'],
  ['...PPP', '..PLLP', '..PLLP', '..PPPk', '...YYk', '...YYk', '....Y'],
  ['', '.PP....PP', 'PLLPP.PLLP', 'PPPPPkPPPP', '.YYYPkPYY', '.YY..k.YY'],
];
const butterfly = (atlas: Atlas, name: string, key: Key): void => {
  family(atlas, name, { frames: 4, fps: 9 }, (n) => bird(15, 13, (b) => b.art(2, 3, WINGS[n]!, key), (b) => {
    const x = [7, 6, 7, 7][n]!;
    dots(b, INK, x - 1, 2, x + 1, 2);
  }), 7, 7);
};

/** Pigeons, a gull, a mallard and butterflies. */
export const drawBirds = (atlas: Atlas): void => {
  pigeons(atlas, 'pigeon', SLATE);
  pigeons(atlas, 'pigeon-white', WHITE);
  gull(atlas);
  duck(atlas);
  butterfly(atlas, 'butterfly', { P: 0xee4f8f, L: 0xffc2d4, Y: C.taxi, k: INK });
  butterfly(atlas, 'butterfly-blue', { P: 0x3f7fd0, L: 0xbfe8f2, Y: 0xfff3d9, k: INK });
};

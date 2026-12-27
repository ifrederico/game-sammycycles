/** Under grass and sand nobody has built anything. Those who live there have furnished it. */
import { type Bitmap, MAT, mix } from '../Bitmap.ts';
import { C, R, ramp } from '../Palette.ts';
import { DARK, LAMP, board, room, type Draw, type Shell } from './Kit.ts';

const W = 96;
const H = 46;
const F = H - 5;
export type Key = Readonly<Record<string, number>>;

export const fur = (c: number, extra: Key = {}): Key => {
  const r = ramp(c);
  return { d: r[0], b: r[1], B: r[2], L: r[3], K: DARK, W: C.paper, w: mix(C.paper, r[1], 0.35), n: 0x2a2030, p: 0xe39a9a, ...extra };
};

export const earth = (light: Shell['light'], extra: Partial<Shell> = {}): Shell => ({ w: W, h: H, wall: 0x40293a, floor: 0x7a4a40, rim: 'rock', tint: R.brown, light, ...extra });

/** Roots come through the ceiling and end in nothing. */
export const roots = (b: Bitmap, at: readonly (readonly [number, number])[]): void => {
  for (const [x, l] of at) for (let k = 0; k < l; k++) {
    b.px(x + Math.round(Math.sin(k * 0.6 + x) * 1.2), 3 + k, k < l - 2 ? R.wood[1] : R.wood[0]);
    if (k < l / 2) b.px(x + 1 + Math.round(Math.sin(k * 0.6 + x) * 1.2), 3 + k, R.wood[0]);
  }
};

/** Fireflies in a jar do for a lamp. */
export const jar = (b: Bitmap, x: number, y: number, f: number): void => {
  b.rect(x, y - 7, 6, 7, 0x6a8a7c);
  b.rect(x + 1, y - 6, 4, 5, 0xb8d080, MAT.glow);
  b.hline(x, y - 8, 6, R.sand[2]);
  b.rect(x + 1 + f * 2, y - 5 + f, 1, 1, C.paper, MAT.glow);
  b.rect(x + 3 - f, y - 3, 1, 1, C.paper, MAT.glow);
};

const GOPHER = [
  '..bb......bb..',
  '.bppbbbbbbppb.',
  '.bbBLLLLBBBbb.',
  '..bBLLLBBBBb..',
  '.bBKKBBBBKKBb.',
  '.bBKWBBBBKWBb.',
  '.bBBBBnnBBBBb.',
  'bBwwwwnnwwwwBb',
  'bBwwwwwwwwwwBb',
  '.bBwwWWWWwwBb.',
  '..bBBWWWWBBb..',
  '..bBLBWWBBBb..',
  '.bBLBBBBBBBBb.',
  '.bBLBwwwwBBBb.',
  'bBLBwwwwwwBBBb',
  'bBLBwwwwwwBBBb',
  'bBBBwwwwwwBBBb',
  '.bBBBwwwwBBBb.',
  '..pppbbbbppp..',
];
const CARROT = ['.gg.g', '..ggg', '.OOo.', 'OOOo.', 'OOo..', 'Oo...', 'o....'];

const gophers = room(earth([50, 24, 40]), (b, f) => {
  roots(b, [[34, 7], [62, 9], [66, 6]]);
  const veg: Key = { g: C.park, O: C.terracotta, o: R.terracotta[1] };
  // A pantry worth digging for.
  for (const y of [21, 32]) board(b, 58, y, 29);
  for (let i = 0; i < 4; i++) {
    b.oval(62 + i * 7, 18.5, 3, 3, i & 1 ? 0xb8543a : 0xd9a04a);
    b.px(61 + i * 7, 17, C.cream);
    b.vline(62 + i * 7, 15, 2, C.park);
  }
  for (let i = 0; i < 5; i++) {
    b.rect(60 + i * 6, 28, 4, 4, R.brown[3]);
    b.rect(59 + i * 6, 26, 6, 2, R.brown[1]);
  }
  for (let i = 0; i < 4; i++) b.art(59 + i * 7, F - 7, CARROT, veg);
  const g = fur(0xa87850);
  b.art(29, F - 19, GOPHER, g);
  b.art(33, F - 8 - f, ['OOOOOOOogg.', 'OOOOOOOoggg', '.OOOOOo.gg.'], veg);
  b.rect(31, F - 8 - f, 3, 3, g.b!);
  b.rect(39, F - 8 - f, 2, 3, g.b!);
  // The small one is being taught.
  b.art(12, F - 12, ['.bb....bb.', '.bLLLBBBb.', 'bBKLLBBKBb', 'bBKBnnBKBb', 'bwwwnnwwwb', '.bwwWWwwb.', '..bBWWBb..', '.bLBBBBBb.', 'bLBwwwwBBb', 'bLBwwwwBBb', 'bBBwwwwBBb', '.pppbbppp.'], g);
  jar(b, 48, F, f);
});

const BADGER = [
  '..gg........gg..',
  '.gWWg......gWWg.',
  '.gKWWWWWWWWWWKg.',
  '..WKKKWWWWKKKW..',
  '..WKKKWWWWKKKW..',
  '.WWKKKKWWKKKKWW.',
  '.WWKYYKWWKYYKWW.',
  '.WWKYKKWWKYKKWW.',
  '..WWKKWWWWKKWW..',
  '..wWWWWWWWWWWw..',
  '...wWWWnnWWWw...',
  '....wWWnnWWw....',
  '.....wwwwww.....',
];

const badger = room(earth([66, 16, 40], { wall: 0x4a2f38 }), (b, f) => {
  roots(b, [[20, 8], [26, 5], [50, 7]]);
  // Books in the wall, an armchair, a lamp: nothing else is needed.
  for (const [y, o] of [[21, 0], [31, 3], [40, 5]] as const) {
    for (let i = 0; i < 7; i++) b.rect(13 + i * 3, y - 6 + ((i * 3 + o) % 3), 2, 6 - ((i * 3 + o) % 3), [C.terracotta, R.teal[2], C.taxi, C.cream, R.plum[3], C.park][(i + o) % 6]!);
    board(b, 11, y, 24);
  }
  b.rect(39, 18, 28, 20, R.teal[1]);
  b.hline(41, 17, 24, R.teal[3]);
  b.rect(41, 18, 24, 1, R.teal[2]);
  b.rect(36, 27, 6, 14, R.teal[2]);
  b.rect(64, 27, 6, 14, R.teal[2]);
  b.hline(36, 26, 6, R.teal[3]);
  b.hline(64, 26, 6, R.teal[3]);
  b.rect(42, 35, 22, 6, R.teal[0]);
  const k: Key = { g: 0x8a8fa8, K: 0x232b48, W: C.paper, w: R.lavender[2], Y: LAMP, n: DARK };
  b.rect(45, 26, 16, 12, 0x6c7189);
  b.rect(45, 26, 2, 12, 0x8a8fa8);
  b.rect(48, 27, 10, 3, C.red);
  b.art(45, 14, BADGER, k);
  // The page he cannot put down.
  b.rect(43, 32, 20, 8, C.terracotta);
  b.poly([[44, 31], [53, 33], [53, 39], [44, 38]], C.cream);
  b.poly([[53, 33], [62, 31], [62, 38], [53, 39]], C.paper);
  for (const y of [34, 36]) {
    b.hline(46, y, 5, R.lavender[2]);
    b.hline(55, y, 5, R.lavender[2]);
  }
  if (f) b.poly([[53, 33], [57, 27], [59, 28], [54, 38]], C.paper);
  b.rect(42, 34, 3, 3, 0x232b48);
  b.rect(61, 34, 3, 3, 0x232b48);
  b.vline(77, 18, 23, R.wood[2]);
  b.hline(74, 40, 7, R.wood[2]);
  b.poly([[74, 11], [81, 11], [84, 18], [71, 18]], C.taxi);
  b.rect(73, 18, 9, 2, LAMP, MAT.glow);
});

const OWL = [
  '..b........b..',
  '..bbBBBBBBbb..',
  '.bBBBBLLBBBBb.',
  '.bwwwwBBwwwwb.',
  'bBwYYYwwYYYwBb',
  'bBwYKYwwYKYwBb',
  'bBwYYYnnYYYwBb',
  'bBBwwwnnwwwBBb',
  'bLBBwwnwwwBBBb',
  'bLBBBwwwwBBBBb',
  'bLBwBwBwBwBwBb',
  'bLBBwBwBwBwBBb',
  '.bBwBwBwBwBBb.',
  '.bbBwBwBwBBbb.',
  '..bbBBBBBBbb..',
  '....yy..yy....',
  '....yy..yy....',
];
const OWL_SHUT = OWL.map((r, j) => (j === 4 ? 'bBwwwwwwwwwwBb' : j === 5 ? 'bBwKKKwwKKKwBb' : j === 6 ? 'bBwwwwnnwwwwBb' : r));

const owls = room(earth([48, 12, 40], { wall: 0x3a3048 }), (b, f) => {
  roots(b, [[22, 9], [74, 8], [79, 5]]);
  // Three on a root, and never all awake.
  b.poly([[8, 33], [30, 31], [60, 32], [88, 30], [88, 34], [58, 36], [30, 35], [8, 37]], R.wood[2]);
  b.line(8, 33, 30, 31, R.wood[3]);
  b.line(30, 31, 60, 32, R.wood[3]);
  b.line(60, 32, 88, 30, R.wood[3]);
  const k = fur(0x9a7458, { Y: C.taxi, y: C.taxi, n: 0xe0a040 });
  const k2 = fur(0xb48a62, { Y: C.taxi, y: C.taxi, n: 0xe0a040 });
  b.art(15, 15, f ? OWL_SHUT : OWL, k);
  b.art(41, 16, OWL, k2);
  b.art(66, 15, f ? OWL : OWL_SHUT, k);
  for (const x of [32, 58]) b.art(x, 24, ['.bBBBb.', 'bBwBwBb', 'bYKBKYb', 'bwBnBwb', 'bBwBwBb', '.bBBBb.', '..y.y..'], { ...k2, Y: C.taxi });
  jar(b, 29, F, f);
});

const COYOTE = [
  '..........................b...b....',
  '.........................bpb.bpb...',
  '.........................bBBbBBb...',
  '.........................bLLBBBBb..',
  '.........................bLBKBBBBb.',
  '........................bLBBBBBwWnn',
  '.......................bLBBBBwWWWw.',
  '.........bbbbbbbbb....bLBBBBwwww...',
  '......bbbLLLLLLLLLbbbbLLBBBBWw.....',
  '....bbLLLBBBBBBBBBLLLLBBBBBWWb.....',
  '...bLLBBBBBBBBBBBBBBBBBBBBBWWb.....',
  '..bLBBBBBBBBBBBBBBBBBBBBBBWWBb.....',
  '.bBBBBBbBBBBBBBBBBBBBBBBBBBBBb.....',
  'bBBBBBBBbBBBBBBBwwwwwBBBBBBBBBbbbb.',
  'KKbBBBBwwwbbwwwwwwwwwwwwbBBBBBBBBWw',
  '.KKKbbbbbbbb.dddddddddddddddddddddd',
];
const PUP_HOWL = [
  '......nw....',
  '.....wWb....',
  '..b.bWBb....',
  '..bbBBBb....',
  '...bBKBb....',
  '...bLBwb....',
  '...bLBWw....',
  '..bLBBWw....',
  '..bLBBBw....',
  '.bLBBBBb....',
  'bBBBbBBb....',
  'KbBbbwbww...',
];
const PUP = [
  '............',
  '...b..b.....',
  '...bpbpb....',
  '...bBBBBb...',
  '...bLBKBbb..',
  '...bLBBBwWn.',
  '...bBBwwww..',
  '..bLBBWw....',
  '..bLBBBw....',
  '.bLBBBBb....',
  'bBBBbBBb....',
  'KbBbbwbww...',
];

const coyotes = room(earth([44, 14, 40], { wall: 0x46303a, w: 88, h: 38 }), (b, f) => {
  const F = b.h - 5;
  roots(b, [[16, 7], [70, 6]]);
  const k = fur(0xb8936a);
  b.art(14, F - 16, COYOTE, k);
  // The youngest is practising.
  b.art(52, F - 12, f ? PUP_HOWL : PUP, k);
  b.art(66, F - 7, ['...........bb..', '....bbbbbbbBBb.', '..bbLLLLLBBKBwn', '.bLBBBBBBBBBww.', 'bBBBBBBBBBBwwb.', 'bBBbbBBBBBbbbb.', '.KKKbbbbbbbbb..'], k);
  if (f) {
    b.art(67, 13, ['.xx', '.x.', 'xx.'], { x: LAMP });
    b.art(73, 9, ['.xx', '.x.', 'xx.'], { x: R.sand[2] });
  }
  jar(b, 7, F, f);
});

const CRAB = [
  '.RR............RR.',
  'RR.R..K....K..R.RR',
  'RRRR..W....W..RRRR',
  '.RR...r....r...RR.',
  '..rr.RRRRRRRR.rr..',
  '...rRLLLRRRRRRr...',
  '...RRLRRRRRRRRR...',
  '...RRRRKKKKRRRr...',
  '..rrRRRRRRRRRrrr..',
  '.r.rr.rr..rr.rr.r.',
  '.r..r.r....r.r..r.',
];

const crabs = room(earth([48, 14, 42], { wall: 0x6a5560, floor: R.sand[1], tint: ramp(0xb09a80) }), (b, f) => {
  const red: Key = { R: C.terracotta, L: R.terracotta[4], r: R.terracotta[1], K: DARK, W: C.paper };
  // Everybody wants the best shell.
  b.art(12, F - 11 - f, CRAB, red);
  b.art(65, F - 11 - (1 - f), CRAB, { ...red, R: R.pink[2], L: R.pink[4], r: R.pink[1] });
  b.poly([[35, 41], [33, 32], [39, 24], [47, 20], [55, 24], [61, 32], [59, 41]], R.sand[3]);
  for (const [x, y] of [[36, 27], [41, 23], [47, 20], [53, 23], [58, 27]] as const) b.line(47, 41, x, y, R.sand[1]);
  b.line(33, 32, 47, 20, C.paper);
  b.line(47, 20, 61, 32, R.sand[4]);
  b.oval(47, 38, 4, 4, C.paper);
  b.px(45, 36, 0xffffff, MAT.glow);
  b.rect(46, 35, 2, 2, LAMP, MAT.glow);
  for (const [x, y] of [[30, 8], [66, 9], [22, 13]] as const) {
    b.rect(x, y, 4, 3, R.sand[2]);
    b.hline(x, y, 4, R.sand[4]);
  }
});

const ANT = ['...a.a', '..a.a.', 'ooaaKo', 'oo.oo.', 'a.a.a.'];

/** Tunnels with traffic: crumbs go down to the larder, and the queen counts them. */
const colony = room(earth([68, 28, 40], { wall: 0x5a3834 }), (b, f) => {
  const dug = 0x2a1c2c;
  b.poly([[8, 12], [30, 14], [52, 12], [58, 20], [40, 22], [24, 20], [8, 20]], dug);
  b.poly([[44, 14], [56, 14], [60, 30], [50, 30]], dug);
  b.oval(24, 33, 17, 8, dug);
  b.poly([[36, 27], [56, 22], [56, 30], [38, 34]], dug);
  b.oval(69, 31, 19, 11, dug);
  for (let x = 5; x < W - 5; x++) for (let y = 5; y < F; y++) if (b.get(x, y) === dug && b.get(x, y + 1) !== dug) b.px(x, y + 1, 0x8a5a48);
  const key: Key = { a: R.red[1], o: C.terracotta, K: DARK };
  const food = [C.cream, C.pink, C.mint, C.cream, C.taxi] as const;
  for (let i = 0; i < 4; i++) {
    const x = 10 + i * 10 + f * 3;
    b.art(x, 15 + (i & 1), ANT, key);
    b.rect(x, 12 + (i & 1), 4, 3, food[i]!);
    b.hline(x, 12 + (i & 1), 4, C.paper);
  }
  for (let i = 0; i < 9; i++) b.rect(12 + ((i * 5) % 24), 37 - (i > 4 ? 3 : 0), 4, 3, food[(i * 2) % 5]!);
  b.art(33, 33 + f, ANT, key);
  // Her Majesty.
  b.oval(63, 34, 9, 6, C.terracotta);
  for (const x of [58, 62, 66]) b.vline(x, 29, 11, R.red[1]);
  b.oval(74, 32, 4, 4, C.terracotta);
  b.oval(79, 30, 4, 4, R.terracotta[3]);
  b.rect(80, 29, 2, 2, DARK);
  b.line(80, 26, 84, 22 + f, R.red[1]);
  b.line(77, 26, 76, 22 + f, R.red[1]);
  b.art(76, 23, ['x.x.x', 'xxxxx'], { x: C.taxi });
  for (const x of [70, 74, 78]) b.line(x, 35, x + 1, 40, R.red[1]);
  jar(b, 87, 39, f);
});

/** Somebody up there had a picnic, and forgot the basket. */
const picnic = room(earth([48, 14, 40]), (b, f) => {
  roots(b, [[24, 7], [70, 8]]);
  b.rect(26, F - 3, 44, 3, C.paper);
  for (let x = 26; x < 70; x += 6) b.rect(x, F - 3, 3, 3, C.red);
  b.rect(38, 24, 21, 14, R.wood[3]);
  for (let y = 25; y < 38; y += 3) for (let x = 38 + (y % 2) * 2; x < 58; x += 5) b.rect(x, y, 3, 2, R.wood[2]);
  b.hline(37, 24, 23, R.wood[4]);
  b.ring(48.5, 24, 10, 1.6, R.wood[2]);
  b.rect(38, 24, 21, 2, R.wood[1]);
  b.poly([[40, 24], [44, 19], [49, 24]], C.red);
  b.rect(53, 17, 3, 7, C.park);
  b.oval(33, 35, 3, 3, C.taxi);
  // Two worms in love, or two ends of one.
  const worm = (x: number, s: 1 | -1, up: number, c: number): void => {
    const lit = mix(c, C.paper, 0.4);
    const low = mix(c, DARK, 0.3);
    b.rect(s > 0 ? x - 12 : x, F - 4, 16, 4, c);
    b.hline(s > 0 ? x - 12 : x, F - 4, 16, lit);
    b.rect(x, F - up, 4, up, c);
    b.oval(x + 2 + s, F - up, 3.6, 3, c);
    b.vline(x, F - up + 2, up - 5, lit);
    for (let i = 0; i < 4; i++) b.rect((s > 0 ? x - 10 : x + 5) + i * 3, F - 3, 1, 3, low);
    for (let j = 4; j < up - 3; j += 3) b.hline(x, F - j - 1, 4, low);
    b.rect(x + 2 + s * 2, F - up - 1, 1, 2, DARK);
    b.px(x + 2 + s * 3, F - up + 1, R.red[1]);
  };
  worm(20, 1, f ? 17 : 14, 0xe08aa0);
  worm(74, -1, f ? 13 : 17, C.peach);
  jar(b, 87, F, f);
});

const MOLE = [
  '....yyyyy.....',
  '...yyyyWyy....',
  '..yyyyyyyyyy..',
  '..bLLBBBBBb...',
  '.bLBBKKBBKpp..',
  '.bBBBBBBBBpp..',
  '.bBBBWWWWBb...',
  '..bBBBBBBb....',
  '..bLBBBBBBb...',
  '.bLBBBBBBBBb..',
  '.bLBBBBBBBBb..',
  '.bLBBBBBBBBb..',
  '.bLBBBBBBBBb..',
  '.bBBBBBBBBBb..',
  '..bBBBBBBBb...',
  '..pppb.pppb...',
];

/** Moles go to work with a lamp on their hats, though they cannot see a thing. */
const miners = room(earth([44, 18, 40], { wall: 0x46303a }), (b, f) => {
  b.poly([[66, F], [70, 30], [78, 22], [82, 10], [91, 12], [91, F]], R.brown[1]);
  for (const [x, y] of [[74, 34], [82, 26], [80, 37], [86, 18]] as const) {
    b.oval(x, y, 3.4, 2.4, R.brown[3]);
    b.hline(x - 1, y - 2, 3, R.sand[2]);
  }
  for (const x of [12, 50]) {
    b.rect(x, 8, 4, F - 8, R.wood[1]);
    b.vline(x, 8, F - 8, R.wood[3]);
  }
  b.rect(8, 8, 52, 4, R.wood[2]);
  b.hline(8, 8, 52, R.wood[3]);
  const k = fur(0x5c5680, { y: C.taxi });
  b.art(54, F - 16, MOLE, k);
  if (f) {
    b.line(63, 33, 70, 28, R.wood[4]);
    b.line(67, 24, 73, 32, R.steel[4]);
    b.rect(62, 32, 3, 3, 0xe39a9a);
  } else {
    b.line(63, 30, 66, 19, R.wood[4]);
    b.line(60, 18, 71, 21, R.steel[4]);
    b.rect(62, 29, 3, 3, 0xe39a9a);
  }
  // The other one pushes.
  b.art(16, F - 16, MOLE, k);
  b.rect(28, 32, 2, 3, 0xe39a9a);
  b.poly([[30, 29], [47, 29], [45, 38], [32, 38]], R.steel[1]);
  b.hline(29, 28, 19, R.steel[3]);
  for (const x of [33, 38, 43]) b.oval(x, 27, 3, 2, R.brown[3]);
  b.oval(35, 39.5, 2, 2, R.iron[3]);
  b.oval(43, 39.5, 2, 2, R.iron[3]);
  for (const x of [22, 60]) b.rect(x, F - 15, 2, 2, LAMP, MAT.glow);
});

export const BURROWS: Readonly<Record<string, Draw>> = { gophers, badger, owls, coyotes, crabs, colony, picnic, miners };

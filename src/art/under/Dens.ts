/** More of those who live under grass: small rooms, one idea each. They share the light and the walls of `Burrows.ts`. */
import { MAT, mix } from '../Bitmap.ts';
import { C, R } from '../Palette.ts';
import { earth, fur, jar, roots, type Key } from './Burrows.ts';
import { DARK, LAMP, board, crate, room, type Draw } from './Kit.ts';

const SNAIL = [
  '...............W..W',
  '....sssss......b..b',
  '..ssLLLSSss....b.b.',
  '.sSLSSSSSSSs...bbb.',
  '.sLSSsssSSSs..bBBBb',
  'sSLSsLLSsSSSs.bBBBb',
  'sSSSsLSSsSSSs.bBBwb',
  'sSSSSsssSSSSsbBBBb.',
  '.sSSSSSSSSSsbBBBBb.',
  '..sssssssssbBBBBb..',
  '.bBBBBBBBBBBBBBb...',
  'bwwwwwwwwwwwwwb....',
];
/** What snails carry is on its way, too. */
const LETTER = ['llllllll', 'WllllllW', 'WWllllWW', 'WWWllWWW', 'WWWWWWWW'];

const snails = room(earth([42, 13, 38], { wall: 0x3f3342, w: 90, h: 38 }), (b, f) => {
  const F = b.h - 5;
  // Pigeonholes, and most of the post is still in them.
  b.rect(10, 9, 27, 18, R.wood[1]);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
    b.rect(12 + i * 6, 11 + j * 5, 5, 4, mix(R.wood[0], DARK, 0.4));
    const full = (i * 5 + j * 3) % 7;
    if (full > 1) b.rect(12 + i * 6, 13 + j * 5, full > 4 ? 4 : 3, 2, [C.paper, C.pink, C.cream][(i + j) % 3]!);
  }
  const key = (shell: number): Key => ({ ...fur(0xc79a78), S: shell, s: mix(shell, DARK, 0.4), L: mix(shell, C.cream, 0.45), W: C.paper });
  // One is on duty. The other one has come a long way.
  b.art(15, F - 12, SNAIL, key(C.terracotta));
  b.rect(38, F - 8, 14, 8, R.wood[2]).hline(37, F - 9, 16, R.wood[4]).vline(45, F - 7, 6, R.wood[1]);
  b.rect(39, F - 11, 7, 2, C.paper).rect(48, F - 12, 2, 3, C.red);
  b.art(62, F - 12, SNAIL.map((row) => [...row].reverse().join('')), key(R.teal[2]));
  b.art(70, F - 16, LETTER, { W: C.paper, l: R.lavender[2] });
  jar(b, 54, F, f);
});

const RABBIT = [
  '..bb..bb...',
  '.bpb.bpb...',
  '.bpb.bpb...',
  '.bpb.bpb...',
  '.bpb.bpb...',
  '.bBBbBBbb..',
  'bBLLBBBBBb.',
  'bBBKBBKBBb.',
  'bBBKBBKBBb.',
  'bBwwnnwwBb.',
  '.bwwwwwwb..',
  '..bbwwbb...',
  '.bLBBBBBb..',
  'bLBBBBBBBb.',
  'bLBwwwwBBb.',
  'bLBwwwwBBb.',
  'bBBwwwwBBb.',
  '.bppbbppb..',
];
const LEVERET = ['.bb.bb..', '.pb.pb..', '.pb.pb..', '.bBbBb..', 'bLBBBBb.', 'bBKBKBb.', 'bBwnwBb.', '.bwwwb..', '.bLBBb..', 'bLBBBBb.', 'bBwwBBb.', 'bBwwBBb.', '.ppbpp..'];

const rabbits = room(earth([24, 14, 42], { wall: 0x4a2f38, w: 94, h: 42 }), (b, f) => {
  const F = b.h - 5;
  roots(b, [[56, 7], [80, 6]]);
  // Grandmother began this scarf last winter.
  const wool = [C.taxi, C.red, C.cream] as const;
  b.rect(12, F - 17, 3, 15, R.wood[2]).hline(12, F - 17, 4, R.wood[4]);
  b.rect(13, F - 6, 18, 3, R.wood[3]);
  b.line(11, F - 2, 33, F - 2, R.wood[2]).line(12, F - 1, 32, F - 1, R.wood[1]);
  b.art(16, F - 23, RABBIT, fur(0xb7aeb4));
  b.hline(18, F - 16, 7, R.steel[4]);
  b.line(22, F - 8 - f, 31, F - 13 + f * 2, R.sand[4]).line(22, F - 9 + f, 31, F - 9 - f * 2, R.sand[4]);
  const scarf = (x: number, y: number, w: number): void => {
    for (let i = 0; i < w; i++) b.rect(x + i, y, 1, 4, wool[Math.floor((x + i) / 4) % 3]!);
    b.hline(x, y + 3, w, mix(R.brown[1], DARK, 0.2));
  };
  for (let i = 0; i < 8; i++) b.rect(27, F - 10 + i, 5, 1, wool[(i >> 1) % 3]!);
  scarf(27, F - 3, 59);
  // By now it is long enough for everybody.
  for (const [x, up, c] of [[43, f, 0xc89a70], [57, 0, 0xd8c8b8], [71, 1 - f, 0x9a7458]] as const) {
    b.art(x, F - 13 - up, LEVERET, fur(c));
    scarf(x, F - 6 - up, 7);
  }
  b.oval(37, F - 7, 3.4, 3.4, C.mint).line(35, F - 8, 39, F - 6, R.mint[1]).line(36, F - 5, 38, F - 9, R.mint[1]);
  jar(b, 85, F, f);
});

const MOUSE = ['.bb...bb..', 'bppb.bppb.', 'bpBbbbBpb.', '.bBLLBBb..', '.bLBBBBb..', '..bBBBb...', '.bLBBBBb..', 'bLBBBBBBb.', 'bLBBBBBBb.', '.bbbbbbb..'];

/** Tonight: the big cheese, second part. */
const cinema = room(earth([66, 16, 34], { wall: 0x302a48, w: 94, h: 40, light: [70, 17, 30], glow: 0xbfd4ff }), (b, f) => {
  const F = b.h - 5;
  // A handkerchief on two pins, a pocket lamp on a matchbox.
  b.rect(57, 9, 28, 18, C.paper, MAT.glow).frame(57, 9, 28, 18, R.lavender[3]);
  b.rect(59, 11, 24, 14, 0x3a4a86, MAT.glow);
  b.poly([[64, 22], [77, 14], [79, 22]], C.taxi, MAT.glow);
  b.rect(64, 22, 16, 2, R.taxi[1], MAT.glow);
  for (const [x, y] of [[70, 20], [75, 18]] as const) b.rect(x, y, 2, 2, R.taxi[1], MAT.glow);
  if (f) b.oval(66, 21, 3.4, 3.4, 0x3a4a86, MAT.glow);
  b.rect(57, 8, 2, 2, C.red).rect(83, 8, 2, 2, C.red);
  crate(b, 9, F, 11, 7);
  b.rect(9, F - 13, 9, 5, R.steel[2]).hline(9, F - 13, 9, R.steel[4]).rect(18, F - 14, 3, 7, R.steel[3]).rect(21, F - 13, 1, 5, LAMP, MAT.glow);
  for (let x = 23; x < 56; x += 2) {
    const half = 2 + (x - 23) * 0.2;
    for (let y = Math.round(F - 11 - (x - 23) * 0.2 - half); y < F - 11 - (x - 23) * 0.2 + half; y++) if ((x + y * 3) % 4 === 0) b.px(x, y, mix(0x302a48, LAMP, 0.4));
  }
  // The best seats are in the middle, and one of them has never been to the pictures before.
  for (const [i, x] of [26, 38, 50, 63].entries()) {
    const up = i === 2 ? f : 0;
    b.art(x, F - 10 - up, MOUSE, fur([0x8f8aa0, 0xa88468, 0xb9b0b8, 0x7d7890][i]!));
    b.line(x + 8, F - 2, x + 10, F - 1, 0xe39a9a);
  }
  b.rect(74, F - 5, 6, 5, C.red).vline(76, F - 5, 5, C.paper).vline(78, F - 5, 5, C.paper);
  for (const x of [74, 76, 78]) b.rect(x, F - 7 + (x & 2) / 2, 2, 2, C.cream);
});

const RACCOON = [
  '.bb........bb.',
  'bWWb.bbbb.bWWb',
  'bWbBBBLLBBBbWb',
  '.bBBBBLLBBBBb.',
  '.wWWWBLLBWWWw.',
  '.KKKKKWWKKKKK.',
  'KKKYKKWWKKYKKK',
  '.KKKKWWWWKKKK.',
  '.wwWWWnnWWWww.',
  '...wWWnnWWw...',
  '....wwwwww....',
  '..bBBBBBBBBb..',
  '.bLBBwwwwBBBb.',
  '.bLBwwwwwwBBb.',
  'bLBBwwwwwwBBBb',
  'bLBBwwwwwwBBBb',
  '.bBBBwwwwBBBb.',
  '..KKKbbbbKKK..',
];

/** Everything that has ever been left on a bench. He gives it back, if somebody asks. */
const raccoon = room(earth([50, 13, 42], { wall: 0x40343a, w: 94, h: 43 }), (b, f) => {
  const F = b.h - 5;
  roots(b, [[36, 6], [60, 5]]);
  for (const y of [20, 31]) board(b, 10, y, 24);
  // A hat, a bell and one glove; keys, a cup and a clock.
  b.rect(13, 15, 6, 5, C.terracotta).hline(11, 19, 10, R.terracotta[1]).hline(13, 17, 6, C.cream);
  b.oval(27.5, 17, 4, 3.4, R.steel[3]).hline(24, 19, 7, R.steel[1]).rect(26, 15, 1, 1, C.paper);
  b.rect(12, 26, 5, 5, C.mint).rect(17, 27, 2, 2, C.mint).hline(12, 26, 5, C.paper);
  b.oval(27, 27, 3.8, 3.8, C.taxi).oval(27, 27, 2.6, 2.6, C.paper).vline(27, 25, 3, DARK).rect(28, 27, 1, 1, DARK);
  crate(b, 10, F, 22, 6);
  // His tail has rings, and what he holds is his favourite: a bicycle bell.
  for (let i = 0; i < 11; i++) b.oval(59 + i * 0.9, F - 4 - i * 0.95, 3.2, 3.2, Math.floor(i / 2) & 1 ? 0x2a2c40 : 0x8d8a98);
  b.art(42, F - 18, RACCOON, { ...fur(0x8d8a98), K: 0x262a42, Y: LAMP });
  b.oval(49, F - 4, 4, 3.4, C.taxi).rect(45, F - 3, 9, 1, R.taxi[1]).rect(45, F - 2, 9, 2, 0x5b586c).rect(47, F - 6, 2, 1, C.paper).rect(48, F - 8, 2, 1, R.taxi[1]);
  b.rect(44, F - 5, 2, 3, 0x262a42).rect(53, F - 5, 2, 3, 0x262a42);
  if (f) for (const [x, y] of [[38, F - 9], [36, F - 5], [57, F - 12]] as const) b.rect(x, y, 2, 1, C.taxi, MAT.glow);
  // An umbrella and a pair of rubber boots.
  b.poly([[72, 18], [76, 14], [80, 18], [77, F - 3], [75, F - 3]], R.teal[2]).line(76, 14, 76, F - 4, R.teal[3]);
  b.vline(76, 10, 4, R.wood[3]).hline(77, 9, 2, R.wood[3]).rect(79, 10, 1, 1, R.wood[3]);
  b.rect(83, F - 9, 3, 8, C.taxi).rect(83, F - 3, 5, 3, C.taxi).hline(83, F - 9, 3, C.cream);
  jar(b, 65, F, f);
});

const ACORN = ['..s..', '.ccc.', 'cCccc', 'nLNNn', 'nLNNn', '.nNn.', '..n..'];
const ASLEEP = [
  '.....tttttt.............',
  '...ttTTTTTTtt...........',
  '..tTTLLLLTTTTt....b..b..',
  '.tTLLLLLLLTTTTt..bb.bb..',
  '.tTLLLttLLLTTTt.bBBBBBb.',
  'tTLLLt..tLLTTTtbBLBBBBBb',
  'tTLLTt.bbtTTTTtBBBBKKKBb',
  'tTLTTtbBBBtTTtBBBBBBBBwn',
  '.tTTTtBLLBBttBBBBBBwwwww',
  '.tTTTtBBBBBBBBwwwBBwwww.',
  '..tTTTtBBBBBBwwwwwbppb..',
  '...ttttbbbbbbbbbbbbbb...',
];

/** He knows exactly how many there are. That is why he fell asleep. */
const squirrel = room(earth([58, 13, 40], { wall: 0x46303a, w: 86, h: 41 }), (b, f) => {
  const F = b.h - 5;
  roots(b, [[13, 9], [71, 9]]);
  const k: Key = { s: R.wood[1], c: R.wood[1], C: R.wood[3], n: 0x8e5a34, N: 0xc98a4a, L: 0xeab878 };
  for (const [j, row] of [[27, 33, 39, 45, 51], [18, 24, 30, 36, 42, 48, 54, 60]].entries()) for (const [i, x] of row.entries()) b.art(x + ((i * 2 + j) % 3 === 1 ? 1 : 0), F - 11 + j * 4, ACORN, k);
  // A sock makes a good hammock.
  const sag = (x: number): number => 14 + Math.round(9 * Math.sin(((x - 14) / 57) * Math.PI)) + (x > 24 && x < 62 ? f : 0);
  for (let x = 14; x < 72; x++) {
    const wide = x < 22 || x > 63 ? 1 : 4;
    b.rect(x, sag(x), 1, wide, wide === 1 ? R.sand[3] : Math.floor(x / 4) & 1 ? C.red : C.cream);
    if (wide > 1) b.px(x, sag(x) + 3, R.red[1]);
  }
  const s = fur(0xb8683c, { t: R.terracotta[1], T: 0xc9784a });
  b.art(29, sag(42) - 9, ASLEEP, s);
  b.art(58, f ? 5 : 7, ['xxxx', '..x.', '.x..', 'xxxx'], { x: R.sand[2] });
  jar(b, 71, F, f);
});

const BAT = [
  '...y..y...',
  '..bbbbbb..',
  '.bdBBBBdb.',
  '.bdBLLBdb.',
  'bddBLLBddb',
  'bddBBBBddb',
  'bddBBBBddb',
  '.bdBBBBdb.',
  '.bdwwwwdb.',
  '..bBwwBb..',
  '.bBBnnBBb.',
  '.bBKBBKBb.',
  '.bBBBBBBb.',
  '.bBb..bBb.',
  '.bp....pb.',
];
const BAT_SHUT = BAT.map((r, j) => (j === 11 ? '.bKKBBKKb.' : r));

/** For them the picture hangs the right way round. */
const bats = room(earth([42, 26, 36], { wall: 0x35304c, w: 88, h: 39 }), (b, f) => {
  const F = b.h - 5;
  b.poly([[8, 8], [30, 6], [58, 7], [80, 6], [80, 9], [58, 10], [30, 9], [8, 11]], R.wood[2]);
  b.line(8, 8, 30, 6, R.wood[3]).line(30, 6, 58, 7, R.wood[3]).line(58, 7, 80, 6, R.wood[3]);
  const k = (c: number): Key => fur(c, { y: R.sand[3], d: mix(c, DARK, 0.5) });
  b.art(13, 9, BAT_SHUT, k(0x8878a8));
  b.art(26, 9, f ? BAT_SHUT : BAT, k(0x94748c));
  // The smallest one has just learned it, and holds on with one foot.
  b.art(38 + f, 9, BAT.slice(0, 5).concat(BAT.slice(8)), k(0xa8849a));
  b.art(66, 8, BAT_SHUT, k(0x8878a8));
  // A house, a tree and the moon, upside down.
  b.rect(51, 14, 13, 12, R.taxi[1]).rect(52, 15, 11, 10, R.sky[1]);
  b.rect(52, 15, 11, 3, C.park).rect(54, 18, 4, 3, C.cream).poly([[53, 21], [58, 21], [56, 24]], C.red).rect(60, 22, 2, 2, C.taxi);
  jar(b, 44, F, f);
  // For guests who sleep the other way up. Nobody ever has.
  b.rect(12, F - 5, 24, 3, R.wood[2]).rect(11, F - 9, 2, 9, R.wood[3]).rect(35, F - 7, 2, 7, R.wood[2]);
  b.rect(13, F - 8, 22, 3, C.red).rect(13, F - 8, 6, 3, C.paper).hline(19, F - 6, 16, R.red[1]);
});

export const DENS: Readonly<Record<string, Draw>> = { snails, rabbits, cinema, raccoon, squirrel, bats };

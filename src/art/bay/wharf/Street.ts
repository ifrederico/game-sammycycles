import type { Atlas } from '../../Atlas.ts';
import { bust, make } from '../../BlockArt.ts';
import { MAT, mix, type Bitmap } from '../../Bitmap.ts';
import { INK, FAIR, HONEY, ROSY, UMBER, family, over, person, type Look, type Rows, type Skin, type Tone } from '../../Figure.ts';
import { C, R, ramp, type Ramp } from '../../Palette.ts';
import { CRAB, CRUST, DRIFT, GLOOM, NAVY, ORANGE, SAND, SEA, WHITE, bigCrab, gull, lettering, pot, smallCrab } from './Tools.ts';

const BROWN = [0xa8704f, 0x7f4f3e, 0xb0604c] as const;
const STEEL: Ramp = [0x46526f, 0x7480a0, 0xa6adc0, 0xc8ccd2, 0xf3ecdc];

// --------------------------------------------------------------------------------------------- the stalls

const canopy = (b: Bitmap, x: number, y: number, w: number, a: Ramp, z: Ramp): void => {
  for (let i = 0; i < w; i++) {
    const r = Math.floor(i / 6) % 2 ? z : a;
    const drop = i % 6 === 0 || i % 6 === 5 ? 1 : 0;
    // The roof falls away towards its front edge.
    const top = Math.max(0, Math.round(3 - Math.min(i, w - 1 - i) / 1.5));
    for (let j = top; j < 14 - drop; j++) b.px(x + i, y + j, j === top ? r[4] : j < 5 ? r[3] : j < 9 ? r[2] : j === 9 ? r[1] : r[2]);
  }
};

const STEAM: readonly Rows[] = [
  ['...w......', '..ww...w..', '...w..ww..', '..ww...w..', '.ww...ww..'],
  ['..w....w..', '...w..ww..', '..ww...w..', '.ww...ww..', '..ww...w..'],
  ['..ww...w..', '...w..ww..', '..w....w..', '..ww..ww..', '...ww..w..'],
];

/** Red crabs on ice, and more of them in the pot. 76 wide, which is as much as one place on the pavement holds. */
const crabStand = (b: Bitmap, n: number): void => {
  for (const x of [4, 69]) b.rect(x, 14, 3, 50, DRIFT[3]).vline(x + 2, 14, 50, DRIFT[1]);
  b.rect(7, 16, 62, 22, GLOOM[1]);
  bust(b, 45, 42, 23, { shirt: 0xf0b83e, hair: 0x5a3a3a, style: 'cap', hat: NAVY[2], apron: 0xf3ead8, beard: true });
  canopy(b, 1, 2, 74, CRAB, WHITE);
  for (const x of [22, 60]) b.vline(x, 15, 4, INK).rect(x - 1, 19, 3, 3, 0xffe2a0, MAT.glow);
  // The cauldron, and whoever looks over its rim.
  b.art(10, 17, STEAM[n]!, { w: 0xf3e6e2 }).art(15, 20, STEAM[(n + 1) % 3]!, { w: 0xd9cdd6 });
  smallCrab(b, 11, 25);
  b.rect(8, 29, 22, 13, STEEL[2]).rect(8, 29, 5, 13, STEEL[3]).rect(25, 29, 5, 13, STEEL[1]).rect(7, 28, 24, 2, STEEL[4]).rect(5, 32, 3, 4, STEEL[1]).rect(30, 32, 3, 4, STEEL[0]);
  b.poly([[34, 36], [68, 36], [71, 43], [32, 43]], 0xcfe4ea).hline(35, 36, 32, C.paper).dither(34, 38, 36, 5, 0x9fc4d4, 4, MAT.solid, true);
  for (const [x, y] of [[33, 34], [43, 35], [53, 34], [62, 35]] as const) smallCrab(b, x, y);
  b.rect(3, 42, 70, 22, NAVY[2]).hline(3, 42, 70, WHITE[4]).rect(3, 43, 70, 2, WHITE[2]).hline(3, 45, 70, NAVY[0]).hline(3, 63, 70, NAVY[0]).vline(3, 45, 18, NAVY[3]);
  lettering(b, 38, 47, 'CRAB', 2, 0xffe9bc, CRAB[1]);
  b.outline(INK);
};

/** Soup in a loaf of bread. You eat the bowl. */
const chowderStand = (b: Bitmap, n: number): void => {
  for (const x of [4, 65]) b.rect(x, 14, 3, 50, DRIFT[3]).vline(x + 2, 14, 50, DRIFT[1]);
  b.rect(7, 16, 58, 22, GLOOM[1]);
  bust(b, 27, 42, 23, { shirt: 0xf3ead8, hair: 0x3a2c3c, style: 'kerchief', hat: CRAB[2], apron: SEA[2], skin: BROWN });
  canopy(b, 1, 2, 70, SEA, WHITE);
  for (const x of [14, 40]) b.vline(x, 15, 4, INK).rect(x - 1, 19, 3, 3, 0xffe2a0, MAT.glow);
  b.art(46, 18, STEAM[n]!, { w: 0xf3e6e2 }).art(51, 20, STEAM[(n + 2) % 3]!, { w: 0xd9cdd6 });
  // One as big as a wheel for show, small ones to take away.
  b.oval(52, 35, 12, 8, CRUST[1]).oval(51, 34, 11, 7, CRUST[2]).oval(48, 34, 6, 4, CRUST[3]).oval(52, 29, 10, 3.4, CRUST[0]).oval(52, 29, 9, 2.8, 0xfbeed2);
  b.rect(47, 28, 3, 1, 0xe9a05a).rect(53, 29, 3, 1, 0x8fae62).rect(56, 28, 2, 1, 0xc9b9a9);
  for (const x of [8, 34]) b.rect(x, 38, 8, 4, CRUST[2]).hline(x, 38, 8, 0xfbeed2).hline(x + 1, 41, 6, CRUST[1]);
  b.rect(3, 42, 66, 22, RUSTY[2]).hline(3, 42, 66, WHITE[4]).rect(3, 43, 66, 2, WHITE[2]).hline(3, 45, 66, RUSTY[0]).hline(3, 63, 66, RUSTY[0]).vline(3, 45, 18, RUSTY[3]);
  lettering(b, 36, 47, 'SOUP', 2, 0xfff0cf, RUSTY[0]);
  b.outline(INK);
};
const RUSTY = ramp(0xb0584a);

// ---------------------------------------------------------------------------------------------- the sign

/** A ship's wheel as tall as two people, and in the middle of it the reason why everybody is here. */
const wheelSign = (b: Bitmap): void => {
  const cx = 42;
  const cy = 42;
  b.rect(38, 70, 8, 56, WHITE[2]).vline(38, 70, 56, WHITE[4]).rect(43, 70, 3, 56, WHITE[1]).rect(33, 118, 18, 8, NAVY[2]).hline(33, 118, 18, NAVY[4]).hline(33, 125, 18, NAVY[0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    for (let d = 30; d < 42; d++) {
      const fat = d > 38 || d < 32 ? 1.6 : 2.4;
      b.oval(cx + Math.cos(a) * d, cy + Math.sin(a) * d, fat, fat, d % 9 < 7 ? R.wood[2] : R.wood[4]);
    }
  }
  b.oval(cx, cy, 34, 34, R.wood[1]).oval(cx - 0.6, cy - 0.6, 33, 33, R.wood[3]).ring(cx, cy, 31, 2, R.wood[1]);
  b.oval(cx, cy, 29, 29, 0xf6d383).oval(cx, cy, 28, 28, NAVY[1]).oval(cx, cy, 26, 26, 0x57a0b4).oval(cx, cy - 1, 25, 24, 0x74b7c4);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    b.rect(Math.round(cx + Math.cos(a) * 29.5 - 1), Math.round(cy + Math.sin(a) * 29.5 - 1), 2, 2, 0xfff1c0, MAT.glow);
  }
  bigCrab(b, cx, cy + 6, 13, 0x74b7c4);
  // The board under it swings on two hooks.
  b.vline(22, 74, 6, NAVY[1]).vline(62, 74, 6, NAVY[1]);
  b.rect(4, 79, 76, 19, CRAB[1]).frame(4, 79, 76, 19, 0xf6d383).hline(5, 96, 74, CRAB[0]);
  lettering(b, 42, 82, 'WHARF', 2, 0xfff0cf, CRAB[0], MAT.glow);
};

// ------------------------------------------------------------------------------------------- the carousel

/** Two floors, a striped tent and a mirror drum. The horses are drawn by the scenery, because they go round. */
const carousel = (b: Bitmap): void => {
  const cream: Ramp = [0x8f7468, 0xc4a486, 0xecd9b3, 0xf6e8c8, 0xfff6e2];
  // Tent: broad stripes that meet at the pole.
  for (let y = 10; y < 34; y++) {
    const half = Math.round(6 + ((y - 10) / 24) ** 1.35 * 58);
    for (let x = 70 - half; x < 70 + half; x++) {
      const u = (x - 70) / half;
      const k = Math.floor((Math.asin(Math.max(-1, Math.min(1, u))) / Math.PI + 0.5) * 9.99);
      const r = k % 2 ? cream : CRAB;
      b.px(x, y, u < -0.4 ? r[3] : u > 0.55 ? r[1] : r[2]);
    }
  }
  b.rect(69, 2, 2, 9, SAND[2]).poly([[71, 2], [81, 4], [71, 7]], SEA[2]).oval(70, 10, 4, 3, 0xf6d383);
  const rim = (y: number, half: number): void => {
    b.rect(70 - half, y, half * 2, 7, SEA[2]).hline(70 - half, y, half * 2, 0xf6d383).hline(70 - half, y + 6, half * 2, SEA[0]);
    for (let x = 70 - half + 3; x < 70 + half - 2; x += 8) b.rect(x, y + 2, 2, 2, 0xfff1c0, MAT.glow).rect(x + 4, y + 7, 4, 2, SEA[1]).rect(x + 5, y + 9, 2, 1, SEA[1]);
  };
  const floor = (y: number, h: number, half: number): void => {
    b.rect(70 - half + 4, y, half * 2 - 8, h, 0x4a3f63).rect(70 - half + 4, y, half * 2 - 8, 4, GLOOM[1]);
    // The drum with its mirrors.
    for (let i = 0; i < 6; i++) b.rect(46 + i * 8, y, 8, h, i < 2 ? cream[3] : i < 4 ? cream[2] : cream[1]).rect(48 + i * 8, y + 5, 4, h - 11, [0xbfe0e4, 0xffe3a6, 0x9cc7d2, 0xe6f0ea, 0xf3c78e, 0x86b0c4][i]!, MAT.glow).hline(46 + i * 8, y + h - 3, 8, CRAB[2]);
    for (const x of [70 - half + 2, 70 + half - 5]) b.rect(x, y, 3, h, 0xf6d383).vline(x + 2, y, h, 0xb98a45);
  };
  floor(42, 28, 58);
  rim(34, 64);
  floor(80, 30, 62);
  b.rect(8, 69, 124, 3, cream[2]).hline(8, 69, 124, cream[4]);
  rim(72, 65);
  // The lower platform, and a step up to it.
  b.rect(4, 110, 132, 5, cream[2]).hline(4, 110, 132, cream[4]).rect(4, 113, 132, 2, cream[1]).rect(2, 115, 136, 7, CRAB[1]).hline(2, 115, 136, CRAB[3]).hline(2, 121, 136, CRAB[0]);
  for (let x = 8; x < 134; x += 12) b.rect(x, 117, 6, 3, 0xf6d383);
};

const HORSE = [
  '............ee....', '...........mhhh...', '..........mmhhhh..', '.........mmhhhkhh.', 'tt.......mmhhhhhh.', 'ttt.....ssmhhh.hh.', '.tt.hhhssSshhh....', '.tthhhhhssshhhh...', '..hhhhhhhhhhhhh...',
  '..hhhhhhhhhhhh.h..', '..dhh...ddhh...hh.', '.dd.h.....dh.....h', 'd...hh.....dd....d', '....d........d....',
] as const;
const HORSES = [{ h: 0xf6ecd8, d: 0xb9aeb8, m: 0xe0a04c, t: 0xe0a04c, s: CRAB[2], S: 0xf6d383 }, { h: 0x8a5a4c, d: 0x5c3c46, m: 0x3f2c3c, t: 0x3f2c3c, s: SEA[2], S: 0xf6d383 }, { h: 0xe3ada2, d: 0xa87a88, m: 0xf6ecd8, t: 0xf6ecd8, s: NAVY[2], S: 0xf6d383 }] as const;

// ------------------------------------------------------------------------------------------ the turntable

/** Planks in a ring of iron, level with the pavement. */
const turntable = (b: Bitmap): void => {
  b.oval(76, 9, 76, 9, STEEL[0]).oval(76, 8, 76, 8, STEEL[2]).oval(76, 8, 74, 7, DRIFT[1]);
  for (let x = 6; x < 148; x += 5) for (let y = 0; y < 17; y++) if (b.get(x, y) === DRIFT[1]) b.px(x, y, DRIFT[2]);
  b.hline(12, 6, 128, STEEL[3]).hline(8, 10, 136, STEEL[3]).hline(12, 7, 128, STEEL[0]).hline(8, 11, 136, STEEL[0]);
};

/** Any cable car seen from its end, for the moment when it points straight at us. */
const carEnd = (b: Bitmap): void => {
  const red = ramp(0x9c3f42);
  b.rect(3, 4, 30, 4, WHITE[2]).hline(3, 4, 30, WHITE[4]).rect(8, 0, 20, 4, WHITE[2]).hline(8, 0, 20, WHITE[4]).hline(3, 8, 30, NAVY[0]);
  b.rect(5, 8, 26, 34, red[2]).vline(5, 8, 34, red[4]).rect(27, 8, 4, 34, red[1]);
  for (const x of [8, 15, 22]) b.rect(x, 11, 6, 12, 0x5d7b96).rect(x, 11, 6, 4, 0x8bb1c3).line(x + 1, 21, x + 4, 15, 0xacced9);
  b.rect(5, 26, 26, 3, 0xf6d383).rect(5, 38, 26, 4, NAVY[1]).oval(18, 33, 3, 3, SAND[1]).oval(18, 33, 2, 2, 0xffe9b0, MAT.glow).rect(8, 42, 5, 5, NAVY[0]).rect(23, 42, 5, 5, NAVY[0]);
  b.outline(INK);
};

// --------------------------------------------------------------------------------------- the end of the ride

/** Over the pavement by the last lamp: the night is behind us. The posts are lengthened by the scenery. */
const goodMorning = (b: Bitmap): void => {
  for (const x of [6, 160]) b.rect(x, 18, 6, 82, WHITE[2]).vline(x, 18, 82, WHITE[4]).rect(x + 4, 18, 2, 82, WHITE[1]).rect(x - 2, 14, 10, 4, NAVY[2]).hline(x - 2, 14, 10, NAVY[4]).rect(x, 10, 6, 4, 0xffe9b0, MAT.glow);
  // The sun comes up over the board.
  for (let y = 2; y < 28; y++) for (let x = 50; x < 122; x++) {
    const u = x + 0.5 - 86;
    const v = 28 - y;
    const d = Math.hypot(u, v);
    if (d > 26) continue;
    b.px(x, y, d < 13 ? 0xffe3a0 : Math.floor((Math.atan2(v, u) / Math.PI) * 13) % 2 ? ORANGE[2] : 0xf6d383, d < 13 ? MAT.glow : MAT.solid);
  }
  b.rect(4, 28, 164, 23, NAVY[1]).frame(4, 28, 164, 23, 0xf6d383).hline(5, 49, 162, NAVY[0]);
  lettering(b, 86, 32, 'GOOD MORNING', 2, 0xfff0cf, NAVY[0], MAT.glow);
  for (let x = 14; x < 156; x += 12) {
    const y = 51 + Math.round(5 * Math.sin(((x - 12) / 146) * Math.PI));
    b.poly([[x, y], [x + 9, y + 1], [x + 4.5, y + 9]], [CRAB[2], SEA[2], 0xf2c04c, WHITE[3]][(x / 2) % 4 | 0]!);
  }
};

// ------------------------------------------------------------------------------------------------- people

const FACE = { eye: [9, 8], far: [13, 8], mouth: [11, 12] } as const;
const tone = (c: number): Tone => [mix(c, INK, 0.3), c, mix(c, C.paper, 0.35)];
const TORSO: Rows = ['...iiGGG...', '..iiGGGGg..', '.iiGGGGGGg.', '.iGGGGGGGg.', '.iGGGGGGGg.', '.GGGGGGGGg.', '.GGGGGGGgg.', '.GGGGGGGgg.', '..ggggggg..'];
/** Bib and braces over a jersey, or an apron. */
const BIB: Rows = ['...iiGGG...', '..iOGGOGg..', '.iiOGGOGGg.', '.iGOOOOOGg.', '.iGOoOOOGg.', '.GGOOOOOGg.', '.GOOOOOOOg.', '.OOOOOOOoo.', '..ooooooo..'];

const KNITTED: Rows = [
  '...............', '......TTTT.....', '....IITTTTT....', '...IITTTTTTT...', '...ITTTTTTTT...', '...TTTTTTTTTT..', '...tttttttttt..', '...HHSSSSSSSS..', '...HHSSSSSSSS..', '...HHSSSSSSSS..',
  '...HHSsSSSSSSl.', '...HHHSSSHHHH..', '....HHHHHSSHH..', '....hHHHHHHHh..', '.....hhHHHh....',
];
const TOQUE: Rows = [
  '....WWWWWWW....', '...WWWWWWWWw...', '...WWWWWWWWw...', '....WWWWWWw....', '....WWWWWWw....', '....WWWWWWw....', '....wwwwwwww...', '...HHHSSSSSSS..', '...HHSSSSSSSS..', '...HHSSSSSSSS..',
  '...hHSsSSSSSSl.', '...hhSsSSSSSS..', '....hhSSSSSS...', '.....hsSSSs....', '.......sss.....',
];
const PEAKED: Rows = [
  '...............', '...............', '.....TTTTTT....', '....ITTTTTTT...', '...IITTTTTTTT..', '...yyyyyyyyyy..', '...ttttttttttt.', '...HHHSSSSSSS..', '...HHSSSSSSSS..', '...HHSSSSSSSS..',
  '...hHSsSSSSSSl.', '...hhSsSSSSSS..', '....hhSSSSSS...', '.....hsSSSs....', '.......sss.....',
];
const LOOSE: Rows = [
  '...............', '...............', '.....LLHHHH....', '....LHHHHHHH...', '...LHHHHHHHHH..', '...HHHHHHHHHH..', '..HHHHHHhSSSS..', '..HHHHSSSSSSS..', '..HHHSSSSSSSS..', '..HHHSSSSSSSS..',
  '..HHHSsSSSSSSl.', '..HHHSsSSSSSS..', '..HHHhSSSSSS...', '..hHH.hsSSs....', '...hh..sss.....',
];

const COIL: Rows = ['..eeeee..', '.eEEEEEe.', 'eEe...eEe', 'eEe...eEe', 'eEe...eEe', '.eEEEEEe.', 'e.eeeee.e', '.eEEEEEe.', '..eeeee..'];
const ROPE = { e: SAND[1], E: SAND[3] };

const fisherman: Look = {
  skin: ROSY, key: { T: 0x5f9c86, t: 0x3f7468, I: 0x8fc4ac, H: 0xe8e0dc, h: 0xb0a8b8, G: NAVY[2], g: NAVY[1], i: NAVY[3], O: ORANGE[2], o: ORANGE[1] },
  head: KNITTED, headAt: [-2, 0], face: FACE, torso: BIB, legs: { thigh: tone(ORANGE[2]), shoe: tone(0x4a5a78), width: [2.6, 2.4, 2.2] }, sleeve: tone(NAVY[2]),
  beat: (f) => ({ head: [0, f.n === 2 || f.n === 3 ? 1 : 0], mood: f.n === 5 ? 'blink' : 'calm' }),
  // Loop after loop: the near hand goes round, the far one holds what is done.
  near: (f) => [6 + Math.cos((f.n / 6) * Math.PI * 2) * 3.4, 4 + Math.sin((f.n / 6) * Math.PI * 2) * 3],
  far: () => [8.5, 4.6],
  middle: (b, s) => over(b, s.far[0] - 3, s.far[1] - 1, COIL, ROPE),
  thin: (b, s) => {
    b.line(s.near[0], s.near[1] + 1, s.near[0] - 10, s.sole - 2, SAND[2]).hline(s.near[0] - 18, s.sole - 1, 9, SAND[2]);
  },
};

const TRAY: Rows = ['.oOOo..oOOo..oOOo.', 'oOdOdooOdOdooOdOdo', 'ooooooooooooooooooo', 'MMMMMMMMMMMMMMMMMMM', '.mmmmmmmmmmmmmmmmm.'];
const baker: Look = {
  skin: UMBER, key: { W: 0xfffaf0, w: 0xc9c6d6, H: 0x4c3448, h: 0x35263a, G: 0xf6eedd, g: 0xbdb6c6, i: 0xfffaf0, O: SEA[2], o: SEA[1] },
  head: TOQUE, headAt: [-2, 0], face: FACE, torso: BIB, legs: { thigh: tone(0x7f8db0), shoe: tone(0x6a4a48) }, sleeve: tone(0xf0e6d6),
  beat: (f) => ({ mood: f.n > 3 ? 'joy' : 'calm' }),
  near: (f) => (f.n > 3 ? [-6, -5 - (f.n % 2) * 2] : [3, 7]),
  far: () => [9, -4],
  front: (b, s) => {
    over(b, s.far[0] - 7, s.far[1] - 6, TRAY, { O: CRUST[3], o: CRUST[1], d: CRUST[0], M: R.wood[3], m: R.wood[1] });
    b.rect(s.far[0] - 1, s.far[1] - 1, 3, 2, UMBER.S);
  },
};

const CHIPS: Rows = ['.y.y.y.', 'yYyYyYy', 'WRWRWRW', 'WRWRWRW', '.RWRWR.', '.RWRWR.', '..WRW..'];
const THIEF: readonly Rows[] = [
  ['....kk..........', '....kll.........', '.....lll........', '..WW.llll.......', '.WeWWWlWWWWss...', 'YYWWWWWWWWWWWkk.', '..WWWWWWWWss.kkk', '....ssss........'],
  ['..WW............', '.WeWWWlWWWWss...', 'YYWWWWllWWWWWkk.', '..WWWWlllWss.kkk', '....sslll.......', '......lll.......', '.......lk.......', '.......kk.......'],
];
/** From behind the head, down to the paper bag, and off with the prize. */
const RAID: readonly (readonly [x: number, y: number])[] = [[24, -24], [18, -19], [12, -12], [6, -4], [9, -13], [15, -20], [22, -28], [28, -38]];
const robbed: Look = {
  skin: FAIR, key: { H: 0xb8643c, h: 0x84432f, L: 0xdc9058, G: 0x5c8ab4, g: 0x43678f, i: 0x8cb4d2 },
  head: LOOSE, headAt: [-2, 0], face: FACE, torso: TORSO, legs: { thigh: tone(0xd9bd8c), shoe: tone(0xeee4d4) }, sleeve: tone(0x5c8ab4),
  beat: (f) => ({ mood: f.n < 3 ? 'aside' : f.n < 6 ? 'oh' : 'blink' }),
  near: () => [6, 3.4],
  far: (f) => (f.n > 3 && f.n < 7 ? [8, -5] : [8, 5]),
  front: (b, s) => {
    const [x, y] = s.near;
    over(b, x - 1, y - 6, CHIPS, { y: 0xf6c83e, Y: 0xffe58c, W: C.paper, R: CRAB[2] });
    const [dx, dy] = RAID[s.f.n]!;
    over(b, x + dx, y - 8 + dy, THIEF[s.f.n % 2]!, { W: 0xfffaf0, s: 0xc9cbdc, l: 0xaebbd4, k: 0x2c3452, e: INK, Y: C.taxi });
    if (s.f.n > 2) b.rect(x + dx - 2, y - (s.f.n % 2 ? 5 : 2) + dy, 2, 3, 0xffe58c);
  },
};

const gripman = (skin: Skin, hair: number): Look => ({
  skin, key: { T: NAVY[2], t: NAVY[0], I: NAVY[3], y: 0xf6d383, H: hair, h: mix(hair, INK, 0.35), G: NAVY[2], g: NAVY[1], i: NAVY[3] },
  head: PEAKED, headAt: [-2, 0], face: FACE, torso: TORSO, legs: { thigh: tone(0x6c6a88), shoe: tone(0x3a3550) }, sleeve: tone(NAVY[2]),
  beat: () => ({ lean: 3 }), near: () => [9, 0.5], far: () => [8.5, 0],
});

/** The postcard: one sea lion telling the morning what it thinks of it. */
export const card = (b: Bitmap): void => {
  b.rect(0, 0, 50, 32, 0xe7a5b0).rect(0, 0, 50, 6, 0x9088bb).rect(0, 6, 50, 5, 0xc193bd).rect(0, 15, 50, 5, 0xf8cdb0);
  b.oval(37, 18, 7, 7, 0xffe9cd).rect(0, 20, 50, 12, 0x5b6c9e);
  for (const [x, y, w] of [[31, 21, 13], [34, 23, 8], [29, 25, 11], [3, 22, 7], [8, 26, 6]] as const) b.hline(x, y, w, 0xf6d6c8);
  // A crab boat comes home behind it.
  b.poly([[0, 17], [13, 16], [11, 21], [0, 21]], ORANGE[2]).hline(0, 17, 13, WHITE[4]).rect(2, 12, 5, 5, WHITE[2]).hline(1, 11, 7, NAVY[2]).rect(4, 13, 2, 2, 0xffe2a0, MAT.glow).vline(9, 4, 13, NAVY[0]).line(9, 4, 13, 16, NAVY[1]);
  b.rect(9, 24, 41, 5, DRIFT[2]).hline(9, 24, 41, DRIFT[4]).hline(9, 27, 41, DRIFT[1]).hline(9, 28, 41, DRIFT[0]).rect(14, 29, 4, 3, DRIFT[0]).rect(40, 29, 4, 3, DRIFT[0]);
  const F = ramp(0x8d6350);
  b.art(15, 6, [
    '..............mm.....', '...........LLHmk.....', '.........LLHHmm......', '.........LHkmmrr.....', '........dHHmmmrrmmm..', '........LHHmmmmmmk...', '........LHmmmmdd.....', '.......LHHmmmd.......', '......LHHmmmmd.......', '.....LHHmmmmmmd......',
    '....LHHmmmmmmmd......', '...LHHmmmmmmmmmd.....', '..LHHmmmmmmmmmmd.....', '.LHHmmmmmmmdmmmmd....', '.LHmmmmmmmmddmmmdd...', 'dHmmmmmmmmmmddmmddf..', 'ddmmmmmmmmmdddd.dfff.', 'dddddddddddd...fffff.', '....................',
    '....................',
  ], { L: F[4], H: F[3], m: F[2], d: F[1], f: F[0], k: INK, r: 0xe0706a });
  b.art(40, 4, ['w...w', '.www.', '..w..'], { w: C.paper });
};

/** Pots waiting for the next boat, and a gull that has all day. */
const pots = (b: Bitmap): void => {
  pot(b, 2, 23, ORANGE[2]);
  pot(b, 16, 23);
  pot(b, 9, 16, WHITE[3]);
  gull(b, 10, 7);
  b.outline(INK);
};

/** Two barrels that nobody has rolled inside yet. */
const barrels = (b: Bitmap): void => {
  for (const x of [2, 15]) {
    b.rect(x + 1, 8, 10, 18, CRUST[1]).rect(x, 11, 12, 12, CRUST[1]);
    b.rect(x + 1, 11, 3, 12, CRUST[2]).vline(x + 2, 9, 16, CRUST[3]).rect(x + 9, 9, 2, 16, CRUST[0]).vline(x + 6, 10, 15, CRUST[0]);
    b.rect(x + 1, 7, 10, 2, CRUST[3]).hline(x + 2, 7, 8, CRUST[4]);
    for (const y of [12, 21]) b.hline(x, y, 12, 0x565f78).hline(x + 1, y, 4, 0x8492a4);
  }
  b.outline(INK);
};

export const drawStreetLife = (atlas: Atlas): void => {
  family(atlas, 'fw-stand-crab', { frames: 3, fps: 4 }, (n) => make(76, 65, (b) => crabStand(b, n)));
  family(atlas, 'fw-stand-soup', { frames: 3, fps: 4 }, (n) => make(72, 65, (b) => chowderStand(b, n)));
  atlas.add('fw-pots', make(32, 31, pots));
  atlas.add('fw-barrels', make(29, 28, barrels));
  atlas.add('fw-wheel', make(84, 126, wheelSign));
  atlas.add('fw-carousel', make(140, 122, carousel));
  HORSES.forEach((key, i) => atlas.add(`fw-horse-${i}`, make(18, 15, (b) => void b.art(0, 0, HORSE, { ...key, e: key.h, k: INK }))));
  atlas.add('fw-turntable', make(152, 18, turntable), 76, 12);
  atlas.add('fw-car-end', make(36, 48, carEnd));
  atlas.add('fw-morning', make(172, 100, goodMorning));
  family(atlas, 'fw-fisher', { frames: 6, fps: 5 }, (n) => person(fisherman, { kind: 'act', n }));
  family(atlas, 'fw-baker', { frames: 6, fps: 2 }, (n) => person(baker, { kind: 'idle', n }));
  family(atlas, 'fw-chips', { frames: 8, fps: 6 }, (n) => person(robbed, { kind: 'act', n }));
  family(atlas, 'fw-grip-a', { frames: 4, fps: 5 }, (n) => person(gripman(HONEY, 0x4a3340), { kind: 'walk', n: n * 2 }));
  family(atlas, 'fw-grip-b', { frames: 4, fps: 5 }, (n) => person(gripman(UMBER, 0x3a2840), { kind: 'walk', n: (n * 2 + 4) % 8 }));
};

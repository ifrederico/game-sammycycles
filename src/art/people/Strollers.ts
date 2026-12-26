import type { Atlas } from '../Atlas.ts';
import { Bitmap, mix } from '../Bitmap.ts';
import { C, R, ramp } from '../Palette.ts';
import {
  AMBER, FAIR, FH, FW, HONEY, INK, PAPER, ROSY, SOLE, UMBER,
  dots, face, family, far, joint, limb, over, pedestrian, skinTone, tone,
  type Features, type Key, type Look, type Mood, type Reach, type Rows, type Skin, type Tone,
} from '../Figure.ts';
import { LABELS, cloth, dye, type Outfit } from './Commuters.ts';

/** Eight frames of something that swings once per round. */
const wave = (n: number, late = 0, of = 8): number => Math.sin(((n - late) / of) * Math.PI * 2);

// ------------------------------------------------------------------------------------------- 5, dog walker

const GREEN = ramp(0x4f9c68);

/** Where the collar of a dog is that walks 24 px ahead: 34 px in front of the walker's middle, 12 px up. */
const COLLAR = [FW / 2 + 34, SOLE - 12] as const;

const BALL: Rows = ['.LLY.', 'LLYYW', 'LYYWY', 'YWWYy', '.Yyy.'];
const BALL_KEY: Key = { L: 0xeff58a, Y: 0xcfe04a, y: 0x93a83a, W: PAPER };

const PONYTAIL: Rows = [
  '..LLHH.........',
  '.LLHHHH........',
  'LLHHHHHh.HHH...',
  'LHHHHHHhLLHHHH.',
  'HHHHHHhTLLHHHHH',
  '.hHHHhTtHHHHHHH',
  '..hhhTtHHHHHHSS',
  '...HHHHHHHSSSSS',
  '...HHHHHhSSSSSS',
  '...HHHHSSSSSSSS',
  '...hHHSsSSSSSSSl',
  '...hhHSsSSSSSSS',
  '....hhhSSSSSSS.',
  '......hsSSSSs..',
  '.......ssss....',
];
const PUFF: Rows = [
  '..LLHH.........',
  '.LLHHHH........',
  'LLHHHHHH.HHH...',
  'LHHHHHHhLLHHHH.',
  'HHHHHHhTLHHHHHH',
  'hHHHHhTtHHHHHHH',
  '.hhhh.HHHHHHHSS',
  '.....HHHHhSSSSS',
  '.....HHHhSSSSSS',
  '.....HHSSSSSSSS',
  '.....hSsSSSSSSSl',
  '......YsSSSSSSS',
  '......YsSSSSSS.',
  '......hsSSSSs..',
  '.......ssss....',
];
const CAP: Rows = [
  '...............',
  '......TTTTT....',
  '....IITTTTTT...',
  '...IITTTTTTTT..',
  '...ITTTTTTTTTT.',
  '...TTTTTTTTTTT.',
  '...tttttttttttttt',
  '.LHHHHHHhSSSSStt',
  'LHHhHHHhSSSSSS',
  'LHH.HHSSSSSSSS',
  'HHH.hHSsSSSSSSSl',
  'HHh.hHSsSSSSSSS',
  'HH...hhSSSSSSS.',
  '.h....hsSSSSs..',
  '.......ssss....',
];

interface WalkerOutfit extends Outfit {
  readonly lead: number;
}
const dogWalker = (o: WalkerOutfit): Look => ({
  skin: o.skin,
  key: o.key,
  head: o.head ?? PONYTAIL,
  headAt: [-2, 0],
  face: { eye: [9, 8], far: [13, 8], mouth: [11, 12] },
  torso: [
    '....iiGGg..',
    '...iiGGGg..',
    '..iiGGGGGg.',
    '.iiGGGGGGg.',
    '.iGGGGGGGg.',
    '.iGGGGGGGg.',
    '.GGGGGGGGg.',
    '.GGGGGGGgg.',
    '..gggggggg.',
  ],
  legs: { thigh: o.legs, shoe: o.shoe, sole: 0xc8b796 },
  sleeve: o.sleeve,
  step: 9,
  // The dog sets the pace, she leans back against it.
  beat: (f) => (f.kind === 'walk' ? { lean: -1, head: [f.n % 4 === 3 ? -1 : 0, 0] } : {}),
  near: (f) => (f.kind === 'cheer' ? undefined : f.kind === 'walk' ? [8.4 + (f.n % 4 === 0 ? 0.6 : 0), 1.6] : [7, 3.4]),
  // The ball lives in her back pocket. When there is something to cheer about, it flies, and the dog will want it back.
  middle: (b, s) => {
    if (s.f.kind !== 'cheer') over(b, s.x - 3, s.hip - 2, BALL, BALL_KEY);
  },
  front: (b, s) => {
    if (s.f.kind === 'cheer') over(b, s.near[0] - 4, s.near[1] - [8, 12, 15, 12][s.f.n]!, BALL, BALL_KEY);
  },
  thin: (b, s) => {
    const cheer = s.f.kind === 'cheer';
    const [x, y] = cheer ? s.far : s.near;
    const sag = cheer ? 34 : s.f.kind === 'idle' ? 9 : [0, 1, 3, 2][s.f.n % 4]!;
    const mx = (x + COLLAR[0]) / 2;
    const my = Math.min((y + COLLAR[1]) / 2 + sag, SOLE + 6);
    let [lx, ly]: [number, number] = [x + 1, y];
    for (let i = 1; i <= 12; i++) {
      const u = i / 12;
      const v = 1 - u;
      const qx = v * v * (x + 1) + 2 * u * v * mx + u * u * COLLAR[0];
      const qy = Math.min(SOLE, v * v * y + 2 * u * v * my + u * u * COLLAR[1]);
      b.line(lx, ly, qx, qy, o.lead);
      [lx, ly] = [qx, qy];
    }
    // The loop round her hand.
    b.vline(x, y - 1, 2, o.lead);
  },
});

const DOG_WALKERS: readonly WalkerOutfit[] = [
  {
    skin: FAIR, key: { H: 0xd9682f, h: 0xa8432b, L: 0xf59a55, G: GREEN[2], g: GREEN[1], i: GREEN[3], T: C.cyan, t: 0x3f8f94 },
    legs: tone(R.slate), shoe: [0xc8b796, PAPER, PAPER], sleeve: tone(GREEN), lead: C.red,
  },
  // Dark curls in a puff, a yellow top and pale blue leggings.
  {
    skin: UMBER, key: { H: 0x4c3450, h: 0x33243c, L: 0x7a5878, Y: C.taxi, T: C.pink, t: 0xb64f7c, ...dye('Ggi', 0xf2c04c) }, head: PUFF,
    legs: cloth(0x8fc0de), shoe: cloth(C.pink), sleeve: cloth(0xf2c04c), lead: C.cyan,
  },
  // A blue cap, a white top and rust-coloured trousers.
  {
    skin: HONEY, key: { H: 0x7a4c3c, h: 0x583432, L: 0xa06c50, ...dye('TtI', 0x4f86c8), G: 0xf6ead8, g: 0xbcb0bc, i: 0xffffff }, head: CAP,
    legs: cloth(0xc46c48), shoe: cloth(0x4f86c8), sleeve: [0xbcb0bc, 0xf6ead8, 0xffffff], lead: C.taxi,
  },
];

// ------------------------------------------------------------------------------------------- 6, tourist

const MAP: Rows = [
  'WWWWWwwwwwWWWBB',
  'WGGGGwwwwwWWBBB',
  'WGGGGwRRRwWWBBB',
  'WGGGGwRRRwWBBBB',
  'WGGGGwwRwwWBBBB',
  'WWWWWwwwwwBBBBB',
  'OOOOOoooooBBBBB',
  'WWWWWwwwwBBBBBB',
  'BBWWWwwwBBBBBWW',
  'BBBBBbbbBBBBWWW',
];
const MAP_KEY: Key = { W: PAPER, w: 0xdacfd0, G: 0x74b465, B: 0x5fb0e0, b: 0x4c8cbc, R: C.red, O: C.taxi, o: 0xc98f3a };
/** Creases: the middle panel hangs a pixel lower. */
const FOLDED: Rows = Array.from({ length: MAP.length + 1 }, (_, j) =>
  Array.from({ length: 15 }, (_, i) => MAP[j - (i > 4 && i < 10 ? 1 : 0)]?.[i] ?? '.').join(''));

const STRAW: Rows = [
  '......KKKKKKK......',
  '.....LLKKKKKKk.....',
  '.....LLKKKKKKk.....',
  '.....rrrrrrrrr.....',
  '..LLLLLKKKKKKKKKK..',
  'LLLLKKKKKKKKKKKKKKK',
  '.kkkkkkkkkkkkkkkkk.',
  '....HHsssssssss....',
  '....HHGgGGGGGgGG...',
  '....HHSSGGGGSGGG...',
  '....HHSSGGGGSGGG...',
  '....hHSSbbSSSSSSl..',
  '....hhSSSSSSSSS....',
  '.....hsSSSSSSs.....',
  '.......ssss........',
];
const BUCKET: Rows = [
  '',
  '.......KKKKKK......',
  '.....LLKKKKKKk.....',
  '.....LLKKKKKKk.....',
  '.....rrrrrrrrr.....',
  '....LLKKKKKKKKK....',
  '...LLKKKKKKKKKKk...',
  '..kkkkkkkkkkkkkkk..',
  ...STRAW.slice(8),
];
const PEAK: Rows = [
  '',
  '',
  '......LLKKKKK......',
  '....LLLKKKKrrrr....',
  '....LLKKKKKrrrrr...',
  '....LKKKKKKKrrrr...',
  '....KKKKKKKKKKKK...',
  '....kkkkkkkkkkkkkkk',
  '...HHHHGgGGGGGgGG..',
  '...HHHSSGGGGSGGG...',
  '...HHHSSGGGGSGGG...',
  ...STRAW.slice(11),
];

interface TouristOutfit extends Outfit {
  readonly bag: Tone;
  /** The camera on the chest. */
  readonly camera: number;
}
const tourist = (o: TouristOutfit): Look => ({
  skin: o.skin,
  key: { G: INK, g: 0x4f6d92, ...o.key },
  head: o.head ?? STRAW,
  headAt: [-3, 0],
  face: { eye: [10, 8], far: [14, 8], mouth: [11, 12] },
  shades: true,
  torso: [
    '...iiSSJ...',
    '..iiJJSJJ..',
    '.iiJJJJJJj.',
    '.iFFJJJJJj.',
    '.iFFJJJFFj.',
    '.JJJJJJFFj.',
    '.JJJFFJJJj.',
    '.JJJFFJJJj.',
    '..jjjjjjj..',
  ],
  legs: { thigh: o.legs, calf: skinTone(o.skin), shoe: o.shoe, sole: 0x4b2f2e, width: [2.5, 2.4, 1.6] },
  sleeve: o.sleeve,
  bare: true,
  step: 7,
  beat: (f) => (f.kind === 'idle' ? { head: ([[0, 1], [0, 1], [0, 0], [-1, 0], [0, 0], [0, 1]] as const)[f.n]! } : {}),
  near: (f) => (f.kind === 'cheer' ? undefined : [6.6, 5.6]),
  far: (f) => (f.kind === 'cheer' ? undefined : [7.5, 6]),
  middle: (b, s) => {
    // Sandals, and socks pulled up as far as they go.
    const skin = skinTone(o.skin);
    const dim = far(skin);
    for (let y = s.sole - 7; y <= s.sole; y++) {
      for (let x = s.x - 8; x < s.x + 20; x++) {
        const c = b.get(x, y);
        if (c === skin[1] || c === skin[2]) b.px(x, y, PAPER);
        else if (c === skin[0]) b.px(x, y, 0xcfc6cc);
        else if (c === dim[0] || c === dim[1]) b.px(x, y, 0x9a93a8);
      }
    }
    over(b, s.x + 4, s.top + 7, ['PPPPPP', 'PppppP', '.PPPP'], { P: o.bag[1], p: o.bag[0] });
  },
  front: (b, s) => {
    const [hx, hy] = [s.headX + 10, s.headY + 12];
    if (s.f.kind === 'cheer') {
      b.hline(hx, hy, 4, PAPER);
      b.hline(hx + 1, hy + 1, 2, 0x8a2f3f);
      const [x, y] = s.far;
      over(b, x, y - 8, FOLDED, MAP_KEY);
      b.rect(x - 1, y - 1, 3, 3, o.skin.S).hline(x - 1, y + 1, 3, o.skin.s);
      return;
    }
    b.hline(hx + 1, hy, 3, o.skin.m);
    b.px(hx, hy - 1, o.skin.m);
    over(b, s.x + 2, s.top + 3, ['FF', 'FF'], { F: o.camera });
    const [x, y] = s.near;
    over(b, x, y - 6, FOLDED, MAP_KEY);
    b.rect(x - 1, y - 1, 3, 3, o.skin.S).hline(x - 1, y - 1, 2, o.skin.l).hline(x, y + 1, 2, o.skin.s);
  },
});

const TOURISTS: readonly TouristOutfit[] = [
  {
    skin: ROSY, key: { K: 0xf3d99a, k: 0xb98f5f, L: 0xfff0c4, r: C.pink, H: 0xece4e2, h: 0xb5afc0, J: 0x35b5b8, j: 0x23808f, i: 0x7fe0d8, F: C.taxi },
    legs: tone(R.sand), shoe: tone(R.brown), sleeve: [0x23808f, 0x35b5b8, 0x7fe0d8], bag: [0xb64f7c, C.pink, C.pink], camera: C.taxi,
  },
  // White bucket hat, orange shirt, lilac shorts.
  {
    skin: UMBER, key: { K: 0xf4ece0, k: 0xaaa2b8, L: 0xffffff, r: 0x4f9ac8, H: 0x4c3448, h: 0x35263a, ...dye('Jji', 0xf08a48), F: 0xfff0c0 }, head: BUCKET,
    legs: cloth(0xa896cc), shoe: tone(R.wood), sleeve: cloth(0xf08a48), bag: cloth(0x5fae78), camera: 0xfff0c0,
  },
  // Trucker cap, violet shirt, cream shorts.
  {
    skin: AMBER, key: { ...dye('KkL', 0x62b87c), r: PAPER, H: 0x5a3c40, h: 0x3f2a36, ...dye('Jji', 0x8a68c4), F: 0xffa8c4 }, head: PEAK,
    legs: cloth(0x7ea2cc), shoe: tone(R.wood), sleeve: cloth(0x8a68c4), bag: cloth(0xf0b040), camera: 0xffa8c4,
  },
];

// ------------------------------------------------------------------------------------------- 7, skater

interface SkaterOutfit {
  readonly skin: Skin;
  /** T t I the beanie, C c its brim, P p the pompom, J j i the hoodie, W its cords. */
  readonly key: Key;
  readonly hair: Tone;
  readonly hoodie: Tone;
  readonly legs: Tone;
  readonly shoe: Tone;
  /** L P p the deck, C the wheels. */
  readonly board: Key;
  /** Without the pompom. */
  readonly plain?: boolean;
}
const SKATERS: readonly SkaterOutfit[] = [
  {
    skin: { S: 0xf0b98c, s: 0xc98867, l: 0xffd7ab, b: 0xee8f7c, m: 0x94484a },
    key: { T: 0x3f8f94, t: 0x2b5f74, I: 0x74c4bf, C: 0x9fe0d6, c: 0x5fb0ae, P: PAPER, p: 0xcfc6cc, W: PAPER },
    hair: [0xc98f3a, 0xf3c95a, 0xffe9a0], hoodie: [0x6b4a74, 0x93649c, 0xb98abf], legs: tone(R.sand), shoe: [0xc8b796, PAPER, PAPER],
    board: { L: 0xffb0cb, P: C.pink, p: 0xb64f7c, C: C.cyan },
  },
  // Dark hair, orange beanie, cream hoodie, a mint board.
  {
    skin: UMBER,
    key: { ...dye('TtI', 0xf08c3c), C: 0xffc07c, c: 0xc87a48, P: 0xffe0a0, p: 0xd8a868, W: 0xf08c3c },
    hair: [0x3a2840, 0x5a3e5c, 0x86648a], hoodie: [0xbcac9c, 0xf2e6cc, 0xfffaf0], legs: cloth(0x6a8cc0), shoe: cloth(0xf08c3c),
    board: { L: 0xc8f4d0, P: 0x62c890, p: 0x3f8a6c, C: PAPER },
  },
  // Pink hair, no pompom, a mint hoodie and an orange board.
  {
    skin: AMBER,
    key: { ...dye('TtI', 0x5c5a9c), C: 0x8c8ac8, c: 0x5c5a90, W: PAPER },
    hair: [0xb84c84, 0xf484b0, 0xffc0d4], hoodie: cloth(0x84ccb0), legs: cloth(0x8a7cb4), shoe: [0xc8b796, PAPER, PAPER],
    board: { L: 0xffd0a0, P: 0xf08c3c, p: 0xb05c3c, C: 0x8c8ac8 }, plain: true,
  },
];
const SKATER_FACE: Features = { eye: [9, 9], far: [13, 9], mouth: [11, 13] };
const SKATER_HEAD: Rows = [
  '.....PPP.......',
  '....PPPPP......',
  '....PPpPp......',
  '....ITTTTTT....',
  '...IITTTTTTT...',
  '..IITTTTTTTTt..',
  '..CCCCCCCCCCCC.',
  '..cCCCCCCCCCCc.',
  '..LHHHHLhSSSSS.',
  '..HHHHHhSSSSSSS',
  '..HHHHhSSSSSSSS',
  '..HHHHhSSSSSSSSl',
  '..HHHHhsSSSSSSS',
  '..HHHhhsSSSSSS.',
  '...HHhhhsSSSs..',
  '....HHh.sss....',
];
const HOODIE: Rows = [
  '.jjiiiWJJ..',
  'jjiiJJWJWj.',
  'jjJJJJJJWj.',
  '.iJJJJJJJj.',
  '.iJJJJJJJj.',
  '.JJJJJJJJj.',
  '.JJjjjjjJj.',
  '.JJJJJJJjj.',
  '..jjjjjjj..',
];
const BOARD: Rows = [
  'LL................PP',
  '.LLLLLPPPPPPPPPPPPP.',
  '..pppppppppppppppp..',
  '...CC..........CC...',
  '...CC..........CC...',
];

interface Ride {
  /** Middle of the hips, and which way the shoulders lean. */
  readonly hip: readonly [number, number];
  readonly lean: number;
  /** Feet: middle and lowest row. */
  readonly near: readonly [number, number];
  readonly far: readonly [number, number];
  readonly handNear: Reach;
  readonly handFar: Reach;
  /** How far the hair flies out behind, 0 to 1, and its wave. */
  readonly blow: number;
  readonly phase: number;
  readonly mood: Mood;
  readonly gum: number;
  /** Upper left of the board. */
  readonly board: readonly [number, number];
  readonly nod?: number;
}

const skater = (o: SkaterOutfit, p: Ride): Bitmap => {
  const key: Key = { ...o.skin, H: o.hair[1], h: o.hair[0], L: o.hair[2], J: o.hoodie[1], j: o.hoodie[0], i: o.hoodie[2], ...o.key };
  const b = new Bitmap(FW, FH);
  const [hx, hy] = p.hip;
  const x = Math.round(hx) - 5;
  const top = Math.round(hy) - HOODIE.length;
  const above = p.board[1] < top;
  if (!above) b.art(p.board[0], p.board[1], BOARD, o.board);

  const leg = (sx: number, to: readonly [number, number], t: Tone, shoe: Tone): void => {
    const ay = to[1] - 2;
    const [kx, ky] = joint(sx, hy + 0.6, to[0], ay, 4.7, 4.7, -1);
    limb(b, sx, hy + 0.6, kx, ky, 2.7, 2.4, t);
    limb(b, kx, ky, to[0], ay, 2.4, 2.1, t);
    b.art(Math.round(to[0] - 2), Math.round(to[1]) - 2, ['OOOO.', 'OOOOO', 'ooooo'], { O: shoe[1], o: shoe[0] });
  };
  const reach = (sx: number, sy: number, to: Reach, near: boolean): void => {
    const t = near ? o.hoodie : far(o.hoodie);
    const edge = near ? mix(o.hoodie[0], INK, 0.35) : -1;
    const bone = to[1] < -8 ? 6.5 : 4.4;
    const [ex, ey] = joint(sx, sy, sx + to[0], sy + to[1], bone, bone, to[1] < -2 ? -1 : 1);
    limb(b, sx, sy, ex, ey, 2.1, 2, t, 0, edge);
    limb(b, ex, ey, sx + to[0], sy + to[1], 2, 1.8, t, 0, edge);
    const [px, py] = [Math.round(sx + to[0] - 1.5), Math.round(sy + to[1] - 1.2)];
    b.rect(px, py, 3, 3, near ? o.skin.S : o.skin.s);
    if (near) b.hline(px, py, 2, o.skin.l);
  };
  const lean = (j: number): number => Math.round(p.lean * (1 - j / HOODIE.length));

  reach(x + 7.4 + p.lean * 0.7, top + 2.6, p.handFar, false);
  leg(hx + 1.6, p.far, far(o.legs), far(o.shoe));
  leg(hx - 0.6, p.near, [o.legs[0], o.legs[1], o.legs[1]], o.shoe);
  HOODIE.forEach((row, j) => b.art(x + lean(j), top + j, [row], key));

  // Hair: one long lock in four pieces, each a little later than the one before.
  const headX = x - 3 + Math.round(p.lean) + (p.nod ?? 0);
  const headY = top - SKATER_HEAD.length + 2;
  let [ax, ay]: [number, number] = [headX + 5, headY + 11];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI * (0.5 + 0.42 * p.blow) + Math.sin(p.phase - i * 1.1) * (0.12 + 0.26 * p.blow);
    const nx = ax + Math.cos(a) * 3.4;
    const ny = ay + Math.sin(a) * 3.4;
    limb(b, ax, ay, nx, ny, 2.7 - i * 0.45, 2.3 - i * 0.45, o.hair, 0, mix(o.hair[0], INK, 0.35));
    [ax, ay] = [nx, ny];
  }
  // The pompom would poke through the board she holds up.
  const bare = above || o.plain ? 3 : 0;
  b.art(headX, headY + bare, SKATER_HEAD.slice(bare), key);
  face(b, headX, headY, SKATER_FACE, o.skin, p.mood);
  if (p.gum > 0) {
    const r = p.gum;
    const gum = new Bitmap(16, 16).oval(8, 8, r, r, C.pink);
    if (r > 1.4) dots(gum, 0xffd0e0, 7, 7, 8, 6);
    // The final outline goes round it; only its edge on her face needs one now.
    const [gx, gy] = [headX + 13 + Math.floor(r) - 8, headY + 5];
    const line = new Bitmap(16, 16).blit(gum, 0, 0).outline(INK);
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) if (line.get(i, j) === INK && b.mat(gx + i, gy + j)) b.px(gx + i, gy + j, INK);
    b.blit(gum, gx, gy);
  }
  if (above) over(b, p.board[0], p.board[1], BOARD.slice().reverse(), o.board);
  reach(x + 4.2 + p.lean * 0.7, top + 2.6, p.handNear, true);
  b.outline(INK);
  return b;
};

const MID = FW / 2;
const DECK = SOLE - 4;
/** One push takes four frames of twelve; the pushing foot stays where it is on the pavement. */
const ROLL = { frames: 12, stride: 42 };
/** Where her hands balance on each frame of a roll: near and far. */
const BALANCE: readonly (readonly [Reach, Reach])[] = [
  [[-7, 3.6], [7, 2.2]], [[-5, 5.5], [5.5, 4.5]], [[-1.5, 7], [2.5, 6.8]], [[1.5, 6.8], [0, 7]], [[0, 7], [1, 7]], [[-3.5, 6.3], [4, 5.8]],
  [[-6, 4.5], [6.4, 3.8]], [[-7.2, 3.4], [7.4, 2.4]], [[-7.6, 2.8], [7.7, 1.6]], [[-7.4, 3], [7.5, 1.8]], [[-7.2, 3.4], [7.3, 2]], [[-7.2, 3.6], [7.2, 2]],
];
const drawSkater = (atlas: Atlas, name: string, o: SkaterOutfit): void => {
  const step = ROLL.stride / ROLL.frames;
  family(atlas, `${name}-walk`, { frames: ROLL.frames, fps: 8, stride: ROLL.stride }, (n) => {
    const push = n < 4;
    const near: [number, number] = push ? [MID + 4 - n * step, SOLE] : n === 4 ? [MID - 9, SOLE - 4] : n === 5 ? [MID - 7, DECK - 2] : n === 11 ? [MID - 1, DECK - 2] : [MID - 5, DECK];
    const low = [2, 2, 1, 1, 0, 1, 2, 2, 1, 1, 0, 1][n]!;
    const lean = [1.5, 2, 2, 2, 1.5, 1, 0.5, 0, 0, 0, 0, 1][n]!;
    return skater(o, {
      hip: [MID - 0.5 + lean / 2, DECK - 9 + low], lean,
      near, far: [MID + 5, DECK], handNear: BALANCE[n]![0], handFar: BALANCE[n]![1],
      blow: [0.75, 0.85, 1, 1, 1, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7, 0.7][n]!, phase: (n / 6) * Math.PI * 2,
      mood: n === 11 ? 'oh' : 'calm', gum: [0, 0, 0, 0, 0, 0, 1, 1.5, 2, 2.5, 3, 0][n]!, board: [MID - 10, SOLE - 4],
    });
  });
  family(atlas, `${name}-idle`, { frames: 8, fps: 3 }, (n) => {
    const tilt = n > 3 ? 1 : 0;
    return skater(o, {
      hip: [MID - 0.5, DECK - 10 + tilt], lean: 0, near: [MID - 4, DECK], far: [MID + 4.5, DECK],
      handNear: [2.6, 6.4], handFar: [3, 6.6], blow: 0.2, phase: (n / 8) * Math.PI * 2,
      mood: (['calm', 'aside', 'calm', 'calm', 'calm', 'calm', 'oh', 'blink'] as const)[n]!, gum: [0, 0, 1, 1.5, 2, 3, 0, 0][n]!, board: [MID - 10, SOLE - 4],
    });
  });
  family(atlas, `${name}-cheer`, { frames: 4, fps: 9 }, (n) => {
    const hop = [0, 2, 3, 1][n]!;
    const up = [10.6, 11.6, 12, 11.2][n]!;
    const y = SOLE - 10 - hop;
    return skater(o, {
      hip: [MID, y], lean: 0, near: [MID - 3, SOLE - hop], far: [MID + 4, SOLE - hop],
      handNear: [-6.4, -up], handFar: [6.8, -up], blow: [0.5, 0.2, 0.1, 0.4][n]!, phase: n * 1.6,
      mood: 'joy', gum: 0, board: [MID - 10, Math.round(y - 9 + 2.6 - up) - 5],
    });
  });
};

// ------------------------------------------------------------------------------------------- 8, cook

const BOX_KEY: Key = { W: PAPER, w: 0xcdbfb6, K: 0xe0ab6c, k: 0xa8713f, O: C.taxi };
const BOX: Rows = ['KKKKKKKKKKKKKK', 'KRRRRRKKKKKKKk', 'kkkkkkkkkkkkkk'];
const LID: Rows = ['..WWWWWWWWWWWWWW', '.WWWWOOOOOOWWWW.', 'WWWOOPOOPOWWWW..'];

const BASIL = ramp(0x4a8f5a);
const TOQUE: Rows = [
  '....WWWWWW....',
  '..WWWWWWWWWW..',
  '.WWWWWWWWWWWw.',
  '.WWWWWWWWWWWw.',
  '.WWWwWWWwWWww.',
  '..wWwWWWwWww..',
  '...WWWWWWWw...',
  '...WWWWWWWWw..',
  '..vvvvvvvvvv..',
  '..HHSSSSSSSS..',
  '..HHSSSSSSSS..',
  '..HHsSSSSSSS..',
  '..hsSSSSSSSSll',
  '...sMSSMMMMMl.',
  '...sMMMMMMMMMM',
  '....sNNNSSNNN.',
  '....sSSSSSSs..',
  '.....ssss.....',
];
/** A cloth tied round the head, with the knot behind. */
const BANDANA: Rows = [
  '',
  '',
  '',
  '',
  '....QQQQQQ....',
  '..PQQQQWQQQ...',
  '.PPQWQQQQQQQ..',
  '.PQQQQWQQQWQ..',
  'qqQqqqqqqqqq..',
  'QqHHSSSSSSSS..',
  'Q.HHSSSSSSSS..',
  ...TOQUE.slice(11),
];

interface CookOutfit extends Outfit {
  /** The stamp on the boxes. */
  readonly stamp: number;
}
const cook = (o: CookOutfit): Look => ({
  skin: o.skin,
  key: { W: PAPER, w: 0xcfc6cc, v: 0xa79fb4, B: 0x536785, ...o.key },
  head: o.head ?? TOQUE,
  face: { eye: [7, 10], far: [11, 10], mouth: [8, 16] },
  torso: [
    '...RRRRRR..',
    '..JJRRRRJj.',
    '.JJJJrJJJj.',
    '.JJJBJJBJJj',
    '.JJJJJJJJJj',
    '.JJJBJJBJJj',
    '.JJJJJJJJJj',
    '.eAAAAAAAAa',
    '.eAAAAAAAAa',
  ],
  hem: [
    ['..eAAAAAAAa', '..eAAAAAAAa', '..eAAAAAAa.', '..eAAAAAAa.', '..eAAAAAAa.', '..aaaaaaaa.'],
    ['..eAAAAAAAa', '..eAAAAAAAa', '..eAAAAAAAa', '..eAAAAAAAa', '..eAAAAAAAa', '..aaaaaaaaa'],
  ],
  legs: { thigh: o.legs, shoe: o.shoe, sole: 0x3b2229 },
  sleeve: o.sleeve,
  arm: 2.2,
  step: 7,
  beat: (f) => (f.kind === 'cheer' ? {} : { lean: -1, mood: f.kind === 'idle' ? (['calm', 'calm', 'aside', 'oh', 'calm', 'blink'] as const)[f.n]! : 'calm' }),
  near: (f) => (f.kind === 'cheer' ? undefined : [7, 6.4]),
  far: (f) => (f.kind === 'cheer' ? [8.6, [-4.6, -6.2, -6.8, -5.4][f.n]!] : [9, 6.4]),
  front: (b, s) => {
    const cheer = s.f.kind === 'cheer';
    const n = s.f.n;
    const x = cheer ? s.far[0] - 3 : s.near[0] + 2;
    const y = (cheer ? s.far[1] : s.near[1]) - 4;
    // The higher the box, the later it learns about the last step.
    const sway = (k: number): number => (cheer ? 0 : s.f.kind === 'walk' ? Math.round(wave(n, k * 0.9, 4) * k * 0.45) : n >= 3 && k === 2 ? 1 : 0);
    const air = cheer ? [0, 2, 3, 2][n]! : 0;
    for (let k = 0; k < 3; k++) over(b, x + sway(k), y - k * (4 + air), BOX, { ...BOX_KEY, R: o.stamp });
    over(b, x + sway(2), y - 2 * (4 + air) - 3, LID, { ...BOX_KEY, P: C.red });
    if (!cheer) b.rect(s.near[0] - 1, s.near[1] - 1, 3, 3, o.skin.S).hline(s.near[0] - 1, s.near[1] - 1, 2, o.skin.l);
  },
});

const COOKS: readonly CookOutfit[] = [
  {
    skin: HONEY, key: { H: 0x3b2a35, h: 0x2a1f2c, M: 0x3b2a35, N: 0x2a1f2c, A: BASIL[2], a: BASIL[1], e: BASIL[3], R: C.red, r: 0xb73a45, J: PAPER, j: 0xcfc6cc },
    legs: tone(R.slate), shoe: tone(R.brick), sleeve: [0xa79fb4, PAPER, PAPER], stamp: C.red,
  },
  // Thirty years at the oven: white moustache, sky blue jacket, mustard apron.
  {
    skin: UMBER, key: { H: 0xc9c6d6, h: 0x908eac, M: 0xf3eee6, N: 0xb9b7cc, ...dye('Aae', 0xe8a83c), R: PAPER, r: 0xcfc6cc, ...dye('Jji', 0x86bcdc), B: PAPER },
    legs: tone(R.brown), shoe: tone(R.sand), sleeve: cloth(0x86bcdc), stamp: 0x4f86c8,
  },
  // The new one: a brick bandana, a ginger moustache, a mint jacket and a pale apron.
  {
    skin: FAIR, key: { ...dye('QqP', 0xc8604a), H: 0xb85a30, h: 0x8a3f2c, M: 0xc8662f, N: 0x9a4a2c, A: 0xf4e8d4, a: 0xc0b0b0, e: 0xffffff, R: 0xc8604a, r: 0x8f4444, ...dye('Jji', 0x6cb4a0), B: PAPER }, head: BANDANA,
    legs: cloth(0x8a78a8), shoe: tone(R.brown), sleeve: cloth(0x6cb4a0), stamp: 0x4a8f5a,
  },
];

// ------------------------------------------------------------------------------------------- 9, singer

const VIOLET = ramp(0x8f52b8);
const CURLS = 11;
const ROSE: Tone = [0xb64f7c, C.pink, 0xffa6c4];
interface DivaOutfit extends Outfit {
  readonly glove: Tone;
  readonly hair: Tone;
  /** Half the width and height of the cloud of curls, and how far up it sits. */
  readonly curls: readonly [rx: number, ry: number, up: number];
  readonly dress: Tone;
  readonly spots: number;
  /** The colour of her song. */
  readonly song: number;
  readonly flower: readonly [petals: number, heart: number];
  readonly lips: number;
}

/** A silver microphone as big as her fist, held up to her lips from a hand at (x, y). */
const microphone = (b: Bitmap, x: number, y: number): void => {
  const t = new Bitmap(FW, FH);
  t.line(x, y, x - 1, y - 4, 0x3a4468).line(x + 1, y, x, y - 4, 0x5c6a94);
  t.oval(x, y - 7, 3, 3, 0x9aa6c4).rect(x - 2, y - 9, 2, 2, PAPER);
  for (const [i, j] of [[1, 7], [-1, 6], [1, 5]] as const) t.px(x + i, y - j, 0x5c6a94);
  lay(b, t);
};
/** What comes out of it. */
const NOTES = [['.NNNNN', '.N...N', '.N...N', 'NN..NN', 'NN..NN'], ['..NN.', '..N.N', '..N..', 'NNN..', 'NN...']] as const;
/** Over the figure, with a dark line only where the two meet. */
const lay = (b: Bitmap, t: Bitmap): void => {
  t.outline(INK);
  for (let j = 0; j < t.h; j++) {
    for (let i = 0; i < t.w; i++) {
      const c = t.get(i, j);
      if (c >= 0 && (c !== INK || b.mat(i, j) !== 0)) b.px(i, j, c);
    }
  }
};

const diva = (o: DivaOutfit): Look => ({
  skin: o.skin,
  key: { Q: o.dress[1], q: o.dress[0], i: o.dress[2], H: o.hair[1], h: o.hair[0], ...o.key },
  head: [
    '',
    '',
    '',
    '.......HHHH..',
    '......HSSSSS.',
    '......SSSSSSS',
    '.....hSSSSSSS',
    '.....sSSSSSSS',
    '.....sSSSSSSSl',
    '....OsSSSSSSS',
    '....OOsSSSSS.',
    '....OO.sSSs..',
    '......sss....',
  ],
  face: { eye: [7, 6], far: [11, 6], mouth: [9, 10] },
  torso: [
    '....SSSS...',
    '...SSSSSS..',
    '..iQSSSSQ..',
    '..iQQQQQQq.',
    '..iQQQQQQq.',
    '...iQQQQq..',
    '...iQQQQq..',
    '..iQQQQQQq.',
    '..iQQQQQQq.',
  ],
  legs: { thigh: o.legs, calf: o.legs, shoe: o.shoe, sole: 0xb0703a, width: [1.8, 1.6, 1.3] },
  sleeve: o.sleeve,
  bare: true,
  hand: o.glove,
  arm: 1.7,
  beat: (f) => (f.kind === 'walk' ? { head: [0, 0], mood: 'calm' } : f.kind === 'idle' ? { mood: (['calm', 'calm', 'aside', 'aside', 'bliss', 'bliss'] as const)[f.n]! } : {}),
  near: (f) => (f.kind === 'cheer' ? undefined : [0.6, 5.6]),
  // The microphone never leaves her mouth.
  far: () => [8.6, 1.2],
  middle: (b, s) => {
    // A bell of a skirt that swings after her hips.
    const n = s.f.n;
    const sway = s.f.kind === 'walk' ? wave(n, 1) * 2 : s.f.kind === 'cheer' ? [0, -1, 0, 1][n]! : n > 2 ? 0.6 : 0;
    const wide = s.f.kind === 'cheer' ? [0.9, 0.7, 1, 1.15][n]! : 0.85;
    const at = (j: number): number => Math.round((sway * j * j) / 49);
    for (let j = 0; j < 8; j++) {
      const l = Math.round(s.x + 2 - Math.sqrt(j) * wide * 1.3 + (sway * j * j) / 49);
      const r = Math.round(s.x + 9 + Math.sqrt(j) * wide * 1.3 + (sway * j * j) / 49);
      b.hline(l, s.hip + j, r - l + 1, o.dress[1]);
      b.hline(l, s.hip + j, j === 7 ? r - l + 1 : 2, j === 7 ? o.dress[0] : o.dress[2]);
      b.hline(r - 2, s.hip + j, 3, o.dress[0]);
    }
    const dot = (x: number, j: number): void => void b.rect(s.x + x + at(Math.max(0, j)), s.hip + j, 2, 2, o.spots);
    dot(4, -5);
    dot(3, 0);
    dot(7, 2);
    dot(2, 4);
    dot(6, 5);
    // The hair arrives a frame after the head.
    const late = s.f.kind === 'walk' ? [0, 0, 1, 1, 0, 0, 1, 1][n]! : s.f.kind === 'cheer' ? [-1, 0, 1, 1][n]! : 0;
    const cx = s.headX + 4.5 - (s.f.kind === 'walk' ? 0.5 : 0);
    const cy = s.headY + 4.5 + late - o.curls[2];
    const rx = o.curls[0] + (late > 0 ? 0.4 : 0);
    const ry = o.curls[1] - (late > 0 ? 0.4 : 0);
    // A cloud of curls: dark ones first, then the same ones lit from the upper left.
    const curls = (dx: number, dy: number, r: number, rgb: number): void => {
      for (let i = 0; i < CURLS; i++) {
        const a = (i / CURLS) * Math.PI * 2 + 0.2;
        b.oval(cx + dx + Math.cos(a) * rx, cy + dy + Math.sin(a) * ry, r, r, rgb);
      }
    };
    curls(0, 0, 3.1, o.hair[0]);
    b.oval(cx, cy, rx, ry, o.hair[1]);
    curls(-0.7, -0.9, 2.4, o.hair[1]);
    b.oval(cx - 4, cy - 4, 3.2, 2.6, o.hair[2]);
    b.oval(cx + 0.5, cy - 6, 2.2, 1.6, o.hair[2]);
    b.oval(cx - 6.5, cy + 0.5, 1.6, 2, o.hair[2]);
  },
  front: (b, s) => {
    over(b, s.headX + 6, s.headY - 3, ['.WW.', 'WYYW', 'WYYW', '.WW.'], { W: o.flower[0], Y: o.flower[1] });
    const [x, y] = s.far;
    // Mouth wide open on the long notes.
    const loud = s.f.kind === 'cheer' || s.f.n % 4 < 2;
    if (loud) b.rect(s.headX + 9, s.headY + 9, 2, 2, 0x5a2030).hline(s.headX + 9, s.headY + 11, 2, o.lips);
    else b.hline(s.headX + 9, s.headY + 10, 3, o.lips);
    // Lashes that can be seen from the balcony.
    if (s.f.kind === 'walk') b.px(s.headX + 6, s.headY + 6, INK);
    microphone(b, x, y);
    const rise = s.f.n % 4;
    over(b, s.headX + 20, s.headY - 1 - rise, NOTES[0], { N: o.song });
    if (rise > 0) over(b, s.headX + 27, s.headY + 9 - rise * 2, NOTES[1], { N: o.song });
    b.rect(x - 1, y - 1, 3, 3, o.glove[1]).hline(x - 1, y + 1, 3, o.glove[0]);
  },
});

const bare = (k: Skin): Pick<Outfit, 'skin' | 'legs' | 'sleeve'> => ({ skin: k, legs: skinTone(k), sleeve: [k.s, k.S, k.S] });
const DIVAS: readonly DivaOutfit[] = [
  {
    ...bare(UMBER), key: { O: C.taxi }, hair: ROSE, curls: [7.2, 6.6, 0], dress: [VIOLET[1], VIOLET[2], VIOLET[3]], spots: PAPER,
    shoe: [0xc98f3a, C.taxi, 0xffe08a], glove: [0x3f8f94, C.cyan, 0xb8ece4], song: C.taxi, flower: [PAPER, C.taxi], lips: C.red,
  },
  // Blue hair piled up high, a tangerine dress.
  {
    ...bare(FAIR), key: { O: PAPER }, hair: cloth(0x5cb0e0), curls: [5.8, 7.6, 2.6], dress: cloth(0xf29a3c), spots: 0xfff0b8,
    shoe: cloth(0x7a5ab8), glove: cloth(0x7a5ab8), song: PAPER, flower: [0xffc0d4, 0xd8506c], lips: 0xd8506c,
  },
  // Platinum curls and emeralds.
  {
    ...bare(AMBER), key: { O: 0x4fd0a0 }, hair: [0xc4a878, 0xf4e2b0, 0xfffbea], curls: [7.8, 5.6, -0.6], dress: cloth(0x3fae88), spots: 0xc8f4d0,
    shoe: cloth(C.pink), glove: cloth(C.pink), song: 0xffd0dc, flower: [C.pink, PAPER], lips: 0xc83c5c,
  },
];

/** ped-5 to ped-9: the other half of the people on the pavement. */
export const drawStrollers = (atlas: Atlas): void => {
  LABELS.forEach((v, i) => {
    pedestrian(atlas, `ped-5${v}`, dogWalker(DOG_WALKERS[i]!));
    pedestrian(atlas, `ped-6${v}`, tourist(TOURISTS[i]!));
    drawSkater(atlas, `ped-7${v}`, SKATERS[i]!);
    pedestrian(atlas, `ped-8${v}`, cook(COOKS[i]!));
    pedestrian(atlas, `ped-9${v}`, diva(DIVAS[i]!));
  });
};

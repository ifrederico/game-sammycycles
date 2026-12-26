import type { Atlas } from '../Atlas.ts';
import { Bitmap, mix } from '../Bitmap.ts';
import { C, R, ramp } from '../Palette.ts';
import {
  AMBER, DEEP, FAIR, HONEY, INK, PAPER, ROSY, UMBER, WALK_FRAMES, dots, family, limb, over, pedestrian, person, skinTone, strideOf, tone,
  type Features, type Frame, type Key, type Look, type Rows, type Skin, type Spot, type Tone,
} from '../Figure.ts';

/** What sets the outfits of one character apart: colours, and sometimes a hat. Poses and props stay. */
export interface Outfit {
  readonly skin: Skin;
  /** The letters of head and torso. */
  readonly key: Key;
  /** Another hat or another haircut, on the same grid as the first. */
  readonly head?: Rows;
  readonly legs: Tone;
  readonly shoe: Tone;
  readonly sleeve: Tone;
}
/** The first outfit keeps the plain name of its owner. */
export const LABELS = ['', 'b', 'c'] as const;

export const cloth = (c: number): Tone => tone(ramp(c));
/** One dye for three letters: middle, shade, light. */
export const dye = (letters: string, c: number): Key => {
  const [shade, mid, light] = cloth(c);
  return { [letters[0]!]: mid, [letters[1]!]: shade, [letters[2]!]: light };
};

/** A closed fist, laid over whatever it holds. */
const fist = (b: Bitmap, [x, y]: readonly [number, number], k: Skin): void => {
  b.rect(x - 1, y - 1, 3, 3, k.S).hline(x - 1, y - 1, 2, k.l);
  b.px(x + 1, y + 1, k.s);
};

/** Turns up the corner of a calm mouth. */
const smile = (b: Bitmap, s: Spot, f: Features, k: Skin): void => {
  b.px(s.headX + f.mouth[0] + 2, s.headY + f.mouth[1] - 1, k.m);
};

const swing = (f: Frame): number => (f.kind === 'walk' ? Math.cos((f.n / WALK_FRAMES) * Math.PI * 2) : 0);

// ------------------------------------------------------------------ 0. Late for a meeting, never late for coffee.

interface LateOutfit extends Outfit {
  /** R r l, and T for the stripe and the tassels. */
  readonly scarf: Key;
  /** The sleeve of the cup. */
  readonly cup: Tone;
}

/** The loose end of the scarf, streaming back from the neck at (x, y): a wave that grows towards the tip. */
const streamer = (b: Bitmap, x: number, y: number, phase: number, k: Key): void => {
  for (let i = 0; i < 14; i++) {
    const top = Math.round(y + Math.sin(phase + i * 0.55) * (i / 13) * 2.6);
    // Two tassels at the end.
    if (i > 11) {
      dots(b, k.T!, x - i, top);
      dots(b, k.T!, x - i, top + 3);
      continue;
    }
    b.vline(x - i, top, 4, i === 9 ? k.T! : k.R!);
    if (i === 9) continue;
    b.px(x - i, top, k.l!);
    b.px(x - i, top + 3, k.r!);
  }
};

/** The same end at rest: a strip down the front, over the arm, with a stripe and tassels that still move a little. */
const HANGING: Rows = ['lRr', 'lRr', 'lRr', 'lRr', 'lRr', 'TTT', 'lRr', 'lRr', 'T.T'];
const HANGING_LATE: Rows = [...HANGING.slice(0, 7), '.lRr', '.T.T'];

/** A sip on the third and fourth frame of standing about. */
const sips = (f: Frame): boolean => f.kind === 'idle' && (f.n === 2 || f.n === 3);

const BOB: Rows = [
  '....HHHHHH...',
  '..HHHHHHHHHH.',
  '.HHHLLLLLHHHH',
  '.HHLLHHHHLLHH',
  'HHHLHHHHHHHLH',
  'HHHHHHHHHHHHH',
  'HHHHHhSSSSSSh',
  'HHHHHhSSSSSSS',
  'HHHHHhSSSSSSSl',
  'HHHHHhSSSSSSS',
  'HHHHHHhSSSSS.',
  'hHHHHHHhSSs..',
  '.hhHHHHhss...',
  '...hhHh......',
];
/** Below the hat, everybody with short hair looks alike. */
const SHORT: Rows = [
  '.HHHHhSSSSSS.',
  '.HHHHhSSSSSSS',
  '.HHHhsSSSSSSSl',
  '..HHhsSSSSSSS',
  '..hhhsSSSSSS.',
  '....sSSSSSs..',
  '.....sSSSs...',
  '......sss....',
];
const BEANIE: Rows = [
  '.....ITTT....',
  '...IITTTTTT..',
  '..IITTTTTTTT.',
  '..ITTTTTTTTTT',
  '.ItItItItItIt',
  '.TtTtTtTtTtTt',
  ...SHORT,
];
const CROP: Rows = [
  '....LLLHHH...',
  '..LLLHHHHHHH.',
  '.LLHHHHHHHHHH',
  '.LHHHHHHHHHHH',
  '.HHHHHHHHhhHh',
  '.HHHHhsSSSShh',
  ...SHORT,
];

const late = (o: LateOutfit): Look => ({
  skin: o.skin,
  key: { W: PAPER, w: 0xd8cfc4, ...o.key },
  head: o.head ?? BOB,
  headAt: [0, 1],
  face: { eye: [7, 6], far: [11, 6], mouth: [9, 10] },
  torso: [
    '...iiJWW...',
    '..iiJJJWWj.',
    '.iiJJJJWWj.',
    '.iJJJJJWWj.',
    '.iJJJJJJJj.',
    '.JJJJJJJJj..',
    '.JJJJJJJjj..',
    '.jJJJJJJjj..',
    '.jjJJJJjjj..',
  ],
  legs: { thigh: o.legs, shoe: o.shoe, sole: 0x4b2f2e },
  sleeve: o.sleeve,
  step: 9,
  beat: (f) => (f.kind === 'walk' ? { lean: 1 } : sips(f) ? { mood: 'bliss' } : {}),
  near: (f) => (f.kind === 'cheer' ? undefined : sips(f) ? [6.4, 2] : [8, 5.4]),
  behind: (b, s) => {
    if (s.f.kind !== 'idle') streamer(b, s.x + 2, s.top + 1, s.f.n * (s.f.kind === 'walk' ? 1 : 2) * (Math.PI / 4), o.scarf);
  },
  middle: (b, s) => {
    b.art(s.x + 1, s.top + 1, ['.RRRRRRR.', 'lRRRRRRRR', '.rrRRRRr.', '....rRR..', '....rRR..'], o.scarf);
  },
  front: (b, s) => {
    if (s.f.kind === 'idle') {
      over(b, s.x + 5, s.top + 3, s.f.n > 2 ? HANGING_LATE : HANGING, o.scarf);
      b.art(s.x + 1, s.top + 1, ['.RRRRRRR.', 'lRRRRRRRR', '.rrRRRRr.'], o.scarf);
    }
    const [x, y] = s.f.kind === 'cheer' ? s.far : s.near;
    over(b, x, y - 6, ['wWWWW', '.WWWw', '.nnnm', '.nnnm', '.WWWw', '.WWw'], { W: PAPER, w: 0xd8cfc4, n: o.cup[1], m: o.cup[0] });
    b.hline(x - 1, y, 3, o.skin.S);
    b.px(x - 1, y + 1, o.skin.s);
  },
  thin: (b, s) => {
    const [x, y] = s.f.kind === 'cheer' ? s.far : s.near;
    if (sips(s.f)) return;
    const k = Math.floor(s.f.n / 2) % 2;
    dots(b, PAPER, x + 4 + k, y - 9, x + 5 - k, y - 10, x + 4 + k, y - 11);
  },
});

const LATES: readonly LateOutfit[] = [
  {
    skin: FAIR, key: { H: 0x4d4a78, h: 0x34325a, L: 0x8a8dbd, J: 0xb4b4d2, j: 0x7b7ea6, i: 0xdad8e8 },
    legs: [0x4a5a82, 0x64789f, 0x7c90b4], shoe: tone(R.brick), sleeve: [0x7b7ea6, 0xb4b4d2, 0xdad8e8],
    scarf: { R: C.red, r: 0xb23a48, l: 0xff8a74, T: 0xffd9b8 }, cup: [0xac5543, C.terracotta, C.peach],
  },
  // Camel coat, teal beanie.
  {
    skin: UMBER, key: { H: 0x4a3040, h: 0x36243a, ...dye('TtI', 0x3fa3a0), ...dye('Jji', 0xe6bd7c) }, head: BEANIE,
    legs: cloth(0x7d6a9c), shoe: [0xc8b796, PAPER, PAPER], sleeve: cloth(0xe6bd7c),
    scarf: { ...dye('Rrl', 0x3fa3a0), T: PAPER }, cup: cloth(0x7fae7c),
  },
  // Bottle green, with silver at the temples.
  {
    skin: HONEY, key: { H: 0xc9c6d6, h: 0x908eac, L: 0xf3eee6, ...dye('Jji', 0x3f8a68) }, head: CROP,
    legs: tone(R.sand), shoe: tone(R.brown), sleeve: cloth(0x3f8a68),
    scarf: { ...dye('Rrl', 0xf0b83c), T: PAPER }, cup: cloth(0x6fa8cc),
  },
];

// ------------------------------------------------------------------ 1. Two blocks from home, and she likes flowers.

const FLOWERS: Rows = [
  '..pp.....',
  '.pPPp.yy.',
  '.pPPpyYYy',
  '.vppvyYYy',
  'pPPpvvyy.',
  'pPPpWWvv.',
  '.ppWWWWw.',
  '...WWWWw.',
  '....WWw..',
];
const WOOD = 0xd0935c;

/** Tip of the stick for every frame of the walk: planted while the near foot carries, then up and over. */
const STICK: readonly (readonly [x: number, lift: number])[] = [[4, 0], [3, 0], [2, 0], [1, 0], [0, 0], [0, 2], [2, 3], [4, 2]];

const FLAT_CAP: Rows = [
  '....KKKCC.....',
  '..KKKKKCCCC...',
  '.KKKKCCCCCCCC.',
  '.CCCCCCCCCCCCC',
  '.WWccccccccccc',
  '.WWWsSSWWSSWW.',
  '.WWwSSSSSSSSS.',
  '.WwsSSSSSSSSS.',
  '..ssSSSSSSSSSll',
  '..sSSSSSWWSSSSS',
  '...SSSWWWWWWWW.',
  '...sSSSWWwwWW..',
  '....sSSSSSSs...',
  '.....sssss.....',
];
const FEDORA: Rows = [
  '....KKKCCC....',
  '...KKCCCCCC...',
  '...KCCCCCCC...',
  '...DDDDDDDD...',
  'KKKCCCCCCCCCCC',
  ...FLAT_CAP.slice(5),
];
const BALD: Rows = [
  '.....lSSSS....',
  '...lllSSSSSS..',
  '..lllSSSSSSSS.',
  '..llSSSSSSSSS.',
  '.WWsSSSSSSSSS.',
  ...FLAT_CAP.slice(5),
];

interface GrandpaOutfit extends Outfit {
  /** Two flowers: p P the big one, y Y the small one. */
  readonly flowers: Key;
}
const grandpa = (o: GrandpaOutfit): Look => ({
  skin: o.skin,
  key: { W: 0xfff6e4, w: 0xb9b8c8, ...o.key },
  head: o.head ?? FLAT_CAP,
  face: { eye: [7, 6], far: [11, 6], mouth: [8, 12] },
  headAt: [1, 2],
  torso: [
    '..iiiEE....',
    '.iiJJJEEj..',
    'iiJJJJJEj..',
    'iJJJJJJEjj.',
    'iJJJJJJJjj.',
    'iJJJJJJJjj.',
    '.JJJJJJJjj.',
    '.jJJJJJJj..',
    '.jjjjjjjj..',
  ],
  legs: { thigh: o.legs, shoe: o.shoe, sole: 0x3b2a2c },
  sleeve: o.sleeve,
  step: 5,
  beat: (f) => (f.kind === 'cheer' ? { lean: 1 } : { lean: 2 }),
  // One hand behind the back, with a surprise in it.
  near: (f) => (f.kind === 'cheer' ? undefined : [-5.6, 5]),
  far: (f) => (f.kind === 'cheer' ? undefined : [6 + (f.kind === 'walk' ? [1, 0.5, 0, -0.5, -1, -0.5, 0.5, 1][f.n]! : 0), 5]),
  front: (b, s) => {
    const [x, y] = s.near;
    over(b, x - 7, y - 8, FLOWERS, { ...o.flowers, v: C.park, W: PAPER, w: 0xcbb894 });
    fist(b, s.near, o.skin);
    if (s.f.kind === 'cheer') {
      const [hx, hy] = s.far;
      b.line(hx, hy + 3, hx + 3, hy - 9, WOOD);
      b.hline(hx, hy - 10, 3, WOOD).px(hx - 1, hy - 9, WOOD);
      fist(b, s.far, o.skin);
      return;
    }
    const [hx, hy] = s.far;
    const [tx, lift] = s.f.kind === 'walk' ? STICK[s.f.n]! : [2, 0];
    b.line(hx + 1, hy, s.x + 13 + tx, s.sole - lift, WOOD);
    b.hline(hx - 1, hy - 2, 3, WOOD).px(hx - 2, hy - 1, WOOD);
    b.hline(hx - 1, hy - 1, 3, o.skin.l).hline(hx - 1, hy, 3, o.skin.S).hline(hx - 1, hy + 1, 3, o.skin.s);
    b.px(s.x + 13 + tx, s.sole - lift, 0x4b2f2e);
  },
});

const GRANDPAS: readonly GrandpaOutfit[] = [
  {
    skin: ROSY, key: { K: 0x9a9658, C: 0x7d7a4a, c: 0x4f5140, J: 0xa9584a, j: 0x743f48, i: 0xc97a60, E: C.cream },
    legs: tone(R.olive), shoe: tone(R.brown), sleeve: [0x743f48, 0xa9584a, 0xc97a60],
    flowers: { p: 0xe0557f, P: 0xf79bb8, y: 0xe0a030, Y: 0xffe08a },
  },
  // Sunday best: a cream fedora, a sky blue cardigan, sunflowers.
  {
    skin: DEEP, key: { ...dye('CcK', 0xe8d2a6), D: 0x8a5a4a, ...dye('Jji', 0x7db2d6), E: PAPER }, head: FEDORA,
    legs: cloth(0xb59a7c), shoe: tone(R.brown), sleeve: cloth(0x7db2d6),
    flowers: { p: 0xe08a2c, P: 0xffce4a, y: 0xd86a3c, Y: 0xffa868 },
  },
  // Left the hat at home. Mustard, with irises.
  {
    skin: HONEY, key: { ...dye('Jji', 0xe0a63e), E: 0x7a6aa8 }, head: BALD,
    legs: cloth(0x6f7fb0), shoe: tone(R.brick), sleeve: cloth(0xe0a63e),
    flowers: { p: 0x7560c0, P: 0xb3a0ee, y: 0xcbb8c8, Y: 0xffffff },
  },
];

// ------------------------------------------------------------------ 2. About six. The balloon is winning.

const COCOA: Skin = { S: 0xc08258, s: 0x935c45, l: 0xe0ab7c, b: 0xd8685a, m: 0x6a3032 };

/** The hand on the string. Drawn here and not by the rig, because it must catch the light. */
const grip = (s: Spot): readonly [number, number] => {
  const [x, y] = s.f.kind === 'cheer' ? [8, -4] : [8, -1];
  return [s.x + 7 + x, s.top + 2 + y];
};

/** Middle of the balloon. It leans the way it wants to go, which is up and away. */
const balloon = (s: Spot): readonly [number, number] => {
  const [x, y] = grip(s);
  const t = s.f.n * (s.f.kind === 'walk' ? 1 / 8 : 1 / IDLE_UP.length) * Math.PI * 2;
  return [x + 3 + Math.round(Math.sin(t) * 1.4), y - 17];
};
const BALLOON: Rows = [
  '....RRRRR....',
  '..RRRRRRRRR..',
  '.RRLLLRRRRRR.',
  '.RLLLRRRRRRR.',
  'RRLLRRRRRRRRR',
  'RRLRRRRRRRRRR',
  'RRRRRRRRRRRRr',
  'RRRRRRRRRRRRr',
  'RRRRRRRRRRRRr',
  '.RRRRRRRRRRr.',
  '.RRRRRRRRRrr.',
  '..RRRRRRrrr..',
  '...rrrrrrr...',
  '....rrrrr....',
  '......r......',
  '.....rrr.....',
];
/** Standing about, she is quietly taken off the ground, and put back. */
const IDLE_UP = [0, 0, 0, 1, 2, 3, 3, 1] as const;

const FACE_2: Features = { eye: [6, 6], far: [10, 6], mouth: [8, 10] };
const PUFFS: Rows = [
  '.HHH.....HHH.',
  'HLLHY...YLLHH',
  'HLHHYYyYYLHHH',
  'HHHHYYhYYHHHh',
  '.hHHHLLLHHHh.',
  '..HHHHhSSSSS.',
  '..HHHSSSSSSS.',
  '..HHhSSSSSSS.',
  '..HhSSSSSSSSl',
  '...sSSSSSSSS.',
  '....SSSSSSS..',
  '.....ssSs....',
];
const PIGTAIL: Rows = [
  '....LLHHH....',
  '..LLLHHHHHH..',
  '.LLHHHHHHHHH.',
  '.LHHHHHHHHHHH',
  '.HHHHHHHHHHHh',
  '.HHHHhSSSSSh.',
  'YYHHhSSSSSSS.',
  'yYyhSSSSSSSS.',
  'LHHhSSSSSSSSl',
  'LHH.sSSSSSSS.',
  'HHH.SSSSSSS..',
  '.Hh..ssSs....',
];
const BOBBLE: Rows = [
  '.....PPP.....',
  '....PPPPp....',
  '...IITTTTT...',
  '..IITTTTTTT..',
  '..ITTTTTTTTT.',
  '..PPpPPpPPpP.',
  ...PUFFS.slice(6),
];

interface GirlOutfit extends Outfit {
  readonly balloon: Key;
  /** The sleeve on the far side, holding the string. */
  readonly reach: Tone;
}
const girl = (o: GirlOutfit): Look => ({
  skin: o.skin,
  key: o.key,
  head: o.head ?? PUFFS,
  face: FACE_2,
  torso: [
    '.iiiiJJ....',
    'iiiJJJJJj..',
    '.jjJJJJJj..',
    '..iJJJJJJj.',
    '.iiJJJJJJj.',
    '.iJJJJJJJj.',
  ],
  hem: [['iiJJJJJJJjj', 'jjjjjjjjjjj'], ['iiJJJJJJJjj', 'jjjjjjjjjjj']],
  legs: { thigh: skinTone(o.skin), calf: o.legs, shoe: o.shoe, sole: mix(o.shoe[0], INK, 0.4), width: [1.6, 1.4, 1.6] },
  feet: () => [-2.6, 3],
  beat: (f) => (f.kind === 'idle' ? { mood: f.n > 3 && f.n < 7 ? 'joy' : f.n === 3 ? 'oh' : 'calm' } : {}),
  sleeve: o.sleeve,
  leg: 7,
  step: 5.4,
  arm: 1.8,
  near: (f) => (f.kind === 'cheer' ? undefined : [-swing(f) * 3.2 - 0.8, 5.2]),
  far: () => null,
  behind: (b, s) => {
    const [x, y] = balloon(s);
    const [hx, hy] = grip(s);
    limb(b, s.x + 7, s.top + 3, hx, hy + 0.8, 1.9, 1.5, o.reach);
    fist(b, [hx, hy], o.skin);
    b.art(x - 6, y - 7, BALLOON, o.balloon);
  },
  thin: (b, s) => {
    const [x, y] = balloon(s);
    if (s.f.kind === 'walk') smile(b, s, FACE_2, o.skin);
    b.line(x, y + 9, grip(s)[0], grip(s)[1] - 2, PAPER);
  },
});

const GIRLS: readonly GirlOutfit[] = [
  {
    skin: COCOA, key: { H: 0x3a2b3f, h: 0x261d33, L: 0x6a4c5e, Y: C.cyan, y: 0x3f8f94, J: C.taxi, j: 0xc98a34, i: 0xffe08a },
    legs: [0xb83a48, C.red, 0xff7a68], shoe: [0xb83a48, C.red, 0xff7a68], sleeve: [0xc98a34, C.taxi, 0xffe08a], reach: [0xc98a34, 0xe5a836, C.taxi],
    balloon: { R: C.red, L: 0xffc9bd, r: 0xb73a45 },
  },
  // Ginger, in a sky blue raincoat.
  {
    skin: FAIR, key: { H: 0xd9682f, h: 0xa8432b, L: 0xf59a55, Y: PAPER, y: 0xcfc6cc, ...dye('Jji', 0x6db4e0) }, head: PIGTAIL,
    legs: cloth(0xf0eadc), shoe: cloth(0x4f78b8), sleeve: cloth(0x6db4e0), reach: cloth(0x62a4d0),
    balloon: { R: 0xffc93c, L: 0xfff3c0, r: 0xd08f34 },
  },
  // A lilac hat against the cold, and mint all over.
  {
    skin: DEEP, key: { H: 0x3a2b3f, h: 0x261d33, ...dye('TtI', 0xa77fd0), P: PAPER, p: 0xcbbcd6, ...dye('Jji', 0xa6dcb0) }, head: BOBBLE,
    legs: cloth(0xa77fd0), shoe: cloth(0xf0a0b8), sleeve: cloth(0xa6dcb0), reach: cloth(0x93c8a2),
    balloon: { R: 0x4fc4d8, L: 0xd8f8f4, r: 0x2f8aa8 },
  },
];

/** Knees, off, up, up, down, landed: how high each frame of the jump is, and which cheer it borrows. */
const JUMP: readonly (readonly [up: number, pose: number])[] = [[0, 0], [2, 1], [5, 2], [6, 2], [4, 1], [0, 3]];

const lifted = (look: Look, f: Frame, up: number): Bitmap => {
  const b = person(look, f);
  return new Bitmap(b.w, b.h).blit(b, 0, -up);
};

// ------------------------------------------------------------------ 3. Off to the market with the good tote.

const GREENS: Key = { G: 0xa9d08a, g: 0x5c8f58, W: 0xffffff, w: 0xc8d8b8 };
const LEEK: Rows = ['.GG......', 'GGGg.GG..', '.GGgGGg..', 'GgGGGg...', 'GGgGGgg..', '.gGGWw...', '...WWWw..', '...wWWw..', '....WWWw.'];
const LEEK_UP: Rows = ['GG...GG.', 'GGg.GGg.', '.GGgGGg.', 'GGGGGgGG', '.ggGGgGg', '..gGGgg.', '...WWw..', '...WWw..', '...WWw..', '...WWw..', '...WWw..'];

const FACE_3: Features = { eye: [7, 6], far: [11, 6], mouth: [9, 10] };
/** A headscarf: spots, a pale border round the face, her own brown hair in front of it, and a knot under the chin. */
const KERCHIEF: Rows = [
  '....TTTTTT...',
  '..TTLLLTTTT..',
  '.TTLDLTTTDTT.',
  '.TLLTTTTTTTTT',
  'TTLTTDTTWWWWW',
  'TDTTTTWWHIIHH',
  'TTTTTWHHSSSSH',
  'TTDTTWHSSSSSS',
  'TTTTTWsSSSSSSl',
  'TTTTTWsSSSSSS',
  'TDTTTTWSSSSS.',
  'TTTTTTTWWWTT.',
  '.tTTTtTTTTDT.',
];
const BUN: Rows = [
  '..HHH........',
  '.HIIHhIHHH...',
  '.HIHhIIIHHHH.',
  '.hHhIIIHHHHHH',
  '..hIIHHHHHHHH',
  '.HIHHHHHhhhHH',
  '.HHHHHhSSSSSh',
  '.HHHHhSSSSSSS',
  '.HHHHhSSSSSSSl',
  '..HHHhSSSSSSS',
  '...hhsSSSSSS.',
  '....ssSSSSs..',
  '......sss....',
];
const TURBAN: Rows = [
  '..LTT.TT.....',
  '..LTTtTTT....',
  '...TTTTTTT...',
  '..LLLTTTtTTT.',
  '.LLTTTtTTTTTT',
  '.LTTtTTTTtttt',
  '.ttHHhSSSSSSS',
  '..HHHhSSSSSSS',
  '..HHhSSSSSSSSl',
  '..DHhsSSSSSSS',
  '..D.ssSSSSSS.',
  '.....sSSSSs..',
  '......sss....',
];

interface MarketOutfit extends Outfit {
  /** What is painted on the tote. */
  readonly heart: number;
}

const market = (o: MarketOutfit): Look => ({
  skin: o.skin,
  key: o.key,
  head: o.head ?? KERCHIEF,
  face: FACE_3,
  torso: [
    '..LTTTTTTt.',
    '.LLTTTTTTt.',
    '.iLTTTTttj.',
    '.iJttttJJj.',
    '.iJJJJJJJj.',
    '.iJJJJJJJj.',
    '.BBBBBBBBB.',
    '.iJJJJJJJj.',
    '.iJJJJJJJj.',
  ],
  hem: [
    ['.iJJJJJJJjj', '.iJJJJJJJjj', '.iJJJJJJJJjj', 'iiJJJJJJJJjj', 'iJJJJJJJJJjjj', 'jjjjjjjjjjjjj'],
    ['.iJJJJJJJjj', '.iJJJJJJJJjj', 'iiJJJJJJJJjj', 'iJJJJJJJJJJjj', 'iJJJJJJJJJJjjj', 'jjjjjjjjjjjjjj'],
  ],
  legs: { thigh: o.legs, shoe: o.shoe, sole: 0x3b2a2c },
  sleeve: o.sleeve,
  step: 7,
  // Never lets go of the bag.
  near: (f) => [1 - Math.round(swing(f)), 5],
  front: (b, s) => {
    const k = Math.round(swing(s.f) * -1);
    const x = s.x - 5 + k;
    const y = s.top + 7;
    if (s.f.kind === 'walk') smile(b, s, FACE_3, o.skin);
    over(b, x + 1, y - 4, ['..G...', '.GGgG.', 'GgGGgG', 'gGgGGg'], GREENS);
    // A leek, in the bag or in the air.
    if (s.f.kind === 'cheer') {
      over(b, s.far[0] - 3, s.far[1] - 11, LEEK_UP, GREENS);
      fist(b, s.far, o.skin);
    } else over(b, x - 3, y - 9, LEEK, GREENS);
    over(b, x, y, ['pcccccccccs', 'pccrrcrrccs', 'pcrrrrrrrcs', 'pcrrrrrrrcs', 'pccrrrrrccs', 'pcccrrrcccs', 'pccccrccccs', 'pcccccccccs', '.sssssssss.'], {
      p: 0xffffff, c: PAPER, s: 0xcbb894, r: o.heart,
    });
    fist(b, s.near, o.skin);
  },
});

const MARKETS: readonly MarketOutfit[] = [
  {
    skin: AMBER, key: { T: 0x3f9a9c, t: 0x2a6474, L: 0x86cfc4, W: 0xd8f0dc, D: 0xffe9b0, H: 0x7a4438, I: 0xa9684a, J: 0xe2c48c, j: 0xad855f, i: 0xf7e2b4, B: 0x8a5638 },
    legs: tone(R.plum), shoe: tone(R.brown), sleeve: [0xad855f, 0xe2c48c, 0xf7e2b4], heart: C.red,
  },
  // Silver bun, lilac coat, a mustard shawl.
  {
    skin: ROSY, key: { ...dye('TtL', 0xe8b348), H: 0xd6d3de, h: 0x9899b5, I: 0xfffaf0, ...dye('Jji', 0xa88cd0), B: 0x5f4a86 }, head: BUN,
    legs: cloth(0x7a6a9a), shoe: tone(R.plum), sleeve: cloth(0xa88cd0), heart: 0x7a5ab8,
  },
  // An orange headwrap with a knot on top, and a gold earring.
  {
    skin: DEEP, key: { ...dye('TtL', 0xf08c3c), D: C.taxi, H: 0x3a2636, h: 0x2a1c2e, ...dye('Jji', 0x6fb58a), B: 0xf0d8a0 }, head: TURBAN,
    legs: cloth(0x9a5a4a), shoe: tone(R.sand), sleeve: cloth(0x6fb58a), heart: 0x3f9a68,
  },
];

// ------------------------------------------------------------------ 4. Fixing the hole Sammy is about to jump.

const VEST: Rows = [
  '....iiVVVVV...',
  '..iiiVVVVVVv..',
  '.iiVVVVVVVVVv.',
  '.iVVVVVVVVVVv.',
  'iVVVVVVVVVVVvv',
  'ZZZZZZZZZZZZzz',
  'ZZZZZZZZZZZZzz',
  'iVVVVVVVVVVVvv',
  '.vVVVVVVVVVvv.',
];
const DOUGHNUT: Rows = ['.lPP.', 'lPPPP', 'PP.Pp', 'PPPpp', '.bbb.'];
const LUNCH: Rows = ['..kkkkk..', '..k...k..', '.LSSSSSs.', 'LSSSSSSSs', 'kkkkwkkkk', 'SSSSwSSSs', 'sssssssss'];
/** Standing about is also a chance to eat. */
const BITE = ['calm', 'calm', 'oh', 'bliss', 'bliss', 'joy'] as const;

const HARD_HAT: Rows = [
  '.....YYYY.....',
  '...LLLYYYYY...',
  '..LLLYYYYYYY..',
  '..LLYYYYYYYYy.',
  '.LLYYYYYYYYYy.',
  '.LYYYYYYYYYYyyy',
  '.yyyyyyyyyyyyyy',
  '..HHSSSSSSSSS.',
  '..HHSSSSSSSSS.',
  '..HsSSSSSSSSSl',
  '..HHSSSSSSSSSs',
  '..HHBBSBBBBBB.',
  '...HBBBBBBBBB.',
  '....hBBBBBBh..',
];
/** The same helmet, a ponytail instead of the beard. */
const NO_BEARD: Rows = [
  ...HARD_HAT.slice(0, 7),
  '..HHSSSSSSSSS.',
  '.HHHSSSSSSSSS.',
  'LHHsSSSSSSSSSl',
  'LHHhSSSSSSSSSs',
  'HHh.sSSSSSSSS.',
  'HH..sSSSSSSS..',
  '.h...sssSss...',
];

interface BuilderOutfit extends Outfit {
  readonly icing: Key;
  readonly tin: Key;
}
const builder = (o: BuilderOutfit): Look => ({
  skin: o.skin,
  key: o.key,
  head: o.head ?? HARD_HAT,
  face: { eye: [7, 7], far: [11, 7], mouth: [9, 12] },
  torso: ['...VVVVV...', ...Array.from({ length: 8 }, () => '.VVVVVVVVV.')],
  legs: { thigh: o.legs, shoe: o.shoe, sole: 0x4b2f2e, width: [2.7, 2.4, 2.1] },
  sleeve: o.sleeve,
  bare: true,
  arm: 2,
  step: 7,
  beat: (f) => (f.kind === 'idle' ? { mood: BITE[f.n]! } : {}),
  near: (f) => (f.kind === 'cheer' ? undefined : [-swing(f) * 3.4 - 0.6, 6 - Math.abs(swing(f)) * 0.6]),
  far: (f) => (f.kind === 'cheer' ? undefined : f.kind === 'idle' && BITE[f.n] === 'oh' ? [6.4, -0.4] : [7.8, 3.4]),
  // Wider than the usual body: he has carried things.
  middle: (b, s) => {
    b.art(s.x - 1, s.top, VEST, o.key);
  },
  front: (b, s) => {
    const [x, y] = s.near;
    if (s.f.kind === 'cheer') over(b, s.x - 10, s.sole - 6, LUNCH, { w: PAPER, ...o.tin });
    else {
      over(b, x - 4, y + 1, LUNCH, { w: PAPER, ...o.tin });
      fist(b, s.near, o.skin);
    }
    over(b, s.far[0] - 1, s.far[1] - 5, DOUGHNUT, { b: 0xd9a05c, ...o.icing });
    fist(b, s.far, o.skin);
  },
});

const BUILDERS: readonly BuilderOutfit[] = [
  {
    skin: { ...HONEY, m: 0x7a3a34 },
    key: { Y: C.taxi, y: 0xc98a34, L: 0xffe9a0, H: 0x4a3038, h: 0x33232f, B: 0x5a3a3c, V: 0xf47a30, v: 0xb8503a, i: 0xffa85e, Z: 0xfff6c8, z: 0xd8cf9a },
    legs: [0x3a4766, 0x55658c, 0x6f80a6], shoe: tone(R.wood), sleeve: [0xa84a3c, 0xf47a30, 0xffa85e],
    icing: { P: C.pink, p: 0xb64f7c, l: 0xffb8cc }, tin: { k: 0x2f5570, S: 0x74bcd6, s: 0x4585a6, L: 0xc8ecf2 },
  },
  // Blue helmet, lime vest, a beard gone grey.
  {
    skin: { ...UMBER, m: 0x4a2830 },
    key: { ...dye('YyL', 0x5a9ede), H: 0xb0adc0, h: 0x8583a0, B: 0xcfccd8, V: 0xb8d63e, v: 0x7f9a3c, i: 0xe0f07c, Z: 0xfffbe6, z: 0xcfcfc0 },
    legs: tone(R.sand), shoe: tone(R.brown), sleeve: cloth(0x4a72a8),
    icing: { P: 0xc0673a, p: 0x8a4434, l: 0xeb9a5c }, tin: { k: 0x8a3f3a, S: 0xf08a5a, s: 0xb85a48, L: 0xffd0a8 },
  },
  // Green helmet, pink vest, blonde ponytail.
  {
    skin: FAIR,
    key: { ...dye('YyL', 0x58b88a), H: 0xf0c860, h: 0xc08a3c, L: 0xb0ecc4, V: 0xf0709c, v: 0xb84c7c, i: 0xffa8c0, Z: 0xfff6c8, z: 0xe0cfa8 }, head: NO_BEARD,
    legs: cloth(0x9a86b8), shoe: tone(R.wood), sleeve: cloth(0xf0eadc),
    icing: { P: 0x8a5a48, p: 0x633c3a, l: 0xb8826a }, tin: { k: 0x4a5a3a, S: 0xa8cc6a, s: 0x6f944c, L: 0xe0f0b0 },
  },
];

export const drawCommuters = (atlas: Atlas): void => {
  LABELS.forEach((v, i) => {
    pedestrian(atlas, `ped-0${v}`, late(LATES[i]!));
    pedestrian(atlas, `ped-1${v}`, grandpa(GRANDPAS[i]!));
    const kid = girl(GIRLS[i]!);
    family(atlas, `ped-2${v}-walk`, { frames: WALK_FRAMES, fps: 8, stride: strideOf(kid.step) }, (n) => person(kid, { kind: 'walk', n }));
    family(atlas, `ped-2${v}-idle`, { frames: IDLE_UP.length, fps: 4 }, (n) => lifted(kid, { kind: 'idle', n }, IDLE_UP[n]!));
    family(atlas, `ped-2${v}-cheer`, { frames: JUMP.length, fps: 10 }, (n) => lifted(kid, { kind: 'cheer', n: JUMP[n]![1] }, JUMP[n]![0]));
    pedestrian(atlas, `ped-3${v}`, market(MARKETS[i]!));
    pedestrian(atlas, `ped-4${v}`, builder(BUILDERS[i]!));
  });
};

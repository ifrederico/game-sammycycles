import type { Atlas } from '../Atlas.ts';
import { Bitmap, MAT, mix } from '../Bitmap.ts';
import { C, R } from '../Palette.ts';
import {
  FAIR, HONEY, INK, PAPER, ROSY, UMBER, dots, face, family, far, joint, limb, over, skinTone, tone,
  type Features, type Key, type Mood, type Rows, type Skin, type Tone,
} from '../Figure.ts';

/**
 * People who are busy with something: chess, yoga, a picnic, a camera, a food cart.
 * They sit, crouch and balance, so they have their own small rig: hands go to places on the canvas, because
 * that is where the pieces and the strawberry are.
 */
type At = readonly [x: number, y: number];

interface Body {
  readonly skin: Skin;
  readonly key: Key;
  readonly head: Rows;
  readonly face: Features;
  readonly torso: Rows;
  readonly sleeve: Tone;
  /** Short sleeves, or none at all. */
  readonly bare?: 'forearm' | 'arm';
}

interface Pose {
  /** Column of the spine and row of the hips. */
  readonly x: number;
  readonly hip: number;
  readonly lean?: number;
  readonly head?: At;
  /** A mood, or a drawing of one from the head's upper left pixel. */
  readonly mood?: Mood | ((x: number, y: number) => void);
  /** Middle of a hand, and which way that elbow bends: 1 down and back, -1 up. */
  readonly near?: At;
  readonly far?: At;
  /** The far arm is busy too, so it gets the light of the near one. */
  readonly lit?: boolean;
  readonly bend?: 1 | -1;
  readonly bendFar?: 1 | -1;
  /** Chest to the viewer: both arms start behind the shirt. */
  readonly open?: boolean;
  readonly legs?: () => void;
  /** Between the face and the near arm. */
  readonly prop?: () => void;
}

const reach = (b: Bitmap, sx: number, sy: number, [hx, hy]: At, o: Body, near: boolean, bend: number, lit = near): void => {
  const bone = Math.max(4.6, Math.hypot(hx - sx, hy - sy) / 2 + 0.15);
  const [ex, ey] = joint(sx, sy, hx, hy, bone, bone, bend);
  const cloth = lit ? o.sleeve : far(o.sleeve);
  const bare = skinTone(o.skin);
  const skin: Tone = lit ? bare : [mix(bare[0], INK, 0.25), mix(bare[0], INK, 0.08), bare[0]];
  const edge = near ? mix(o.sleeve[0], INK, 0.3) : -1;
  const skinEdge = near ? mix(o.skin.s, INK, 0.35) : -1;
  if (o.bare) {
    limb(b, ex, ey, hx, hy, 1.5, 1.3, skin, 0, skinEdge);
    if (o.bare === 'arm') limb(b, sx, sy, ex, ey, 1.8, 1.5, skin, 0, skinEdge);
    else limb(b, sx, sy, sx + (ex - sx) * 0.8, sy + (ey - sy) * 0.8, 2, 1.9, cloth, 0, edge);
  } else {
    limb(b, sx, sy, ex, ey, 1.9, 1.8, cloth, 0, edge);
    limb(b, ex, ey, hx, hy, 1.8, 1.6, cloth, 0, edge);
  }
  const x = Math.round(hx - 1.5);
  const y = Math.round(hy - 1.5);
  b.rect(x, y, 3, 3, skin[1]).hline(x, y, 2, skin[2]);
  b.px(x + 2, y + 2, skin[0]);
};

const pose = (b: Bitmap, o: Body, p: Pose): void => {
  const lean = p.lean ?? 0;
  const top = p.hip - o.torso.length;
  const x = p.x - 5;
  const key: Key = { ...o.skin, ...o.key };
  if (p.far) reach(b, x + 7.4 + lean * 0.7, top + 2.6, p.far, o, false, p.bendFar ?? 1, p.lit);
  const nearArm = (): void => {
    if (p.near) reach(b, x + 4.2 + lean * 0.7, top + 2.8, p.near, o, true, p.bend ?? 1);
  };
  if (p.open) nearArm();
  p.legs?.();
  o.torso.forEach((row, j) => b.art(x + Math.round(lean * (1 - j / o.torso.length)), top + j, [row], key));
  const hx = x - 1 + lean + (p.head?.[0] ?? 0);
  const hy = top - o.head.length + 2 + (p.head?.[1] ?? 0);
  b.art(hx, hy, o.head, key);
  if (typeof p.mood === 'function') p.mood(hx, hy);
  else face(b, hx, hy, o.face, o.skin, p.mood ?? 'calm');
  p.prop?.();
  if (!p.open) nearArm();
};

/** Thigh, shin and a sturdy shoe whose heel stands at `foot`. */
const leg = (b: Bitmap, hip: At, knee: At, foot: At, cloth: Tone, shoe: Tone, near: boolean, sole: number = PAPER): void => {
  const t: Tone = near ? [cloth[0], cloth[1], cloth[1]] : far(cloth);
  const s = near ? shoe : far(shoe);
  const edge = near ? mix(cloth[0], INK, 0.35) : -1;
  limb(b, knee[0], knee[1], foot[0], foot[1] - 1.6, 1.9, 1.6, t, 0, edge);
  limb(b, hip[0], hip[1], knee[0], knee[1], 2.4, 2, near ? cloth : t, 0, edge);
  b.art(Math.round(foot[0] - 2), foot[1] - 3, ['OOO..', 'OOOOo', 'OOOOOo', 'kkkkkk'], { O: s[1], o: s[0], k: near ? sole : mix(sole, INK, 0.45) });
};

const cloth = (t: Tone): Key => ({ i: t[2], J: t[1], j: t[0] });
/** A layer with its own outline, laid over what is there. */
const layer = (b: Bitmap, draw: (t: Bitmap) => void, flip = false): void => {
  const t = new Bitmap(b.w, b.h);
  draw(t);
  b.blit(t.outline(INK), 0, 0, flip);
};

const SHIRT: Rows = [
  '...iiJJJ...',
  '..iiJJJJj..',
  '.iiJJJJJJj.',
  '.iJJJJJJJj.',
  '.iJJJJJJJj.',
  '.JJJJJJJJj.',
  '.JJJJJJJjj.',
  '.jJJJJJJjj.',
  '.jjJJJJjjj.',
];

// ---------------------------------------------------------------------------------------------- chess

const THINKER: Body = {
  skin: ROSY,
  key: { K: 0x8b93a8, k: 0x5f6984, L: 0xb4bac8, G: 0xfff3e0, g: 0xcfc2bd, ...cloth(tone(R.brown)), R: C.brick, r: 0x8a3f3a },
  head: [
    '...KKKKKK....',
    '..KLLLKKKKK..',
    '.KLLKKKKKKKK.',
    '.KKKKKKKKKKKK',
    '.kkkkkkkkkkkkk',
    '.GGsSSSSSSSS.',
    '.GGsSSSSSSSS.',
    '.GGsSSSSSSSS.',
    '.gGSSSSSSSSSl',
    '..GGSSGGGGGG.',
    '..GGGGGGGGGG.',
    '...GGGGGGGG..',
    '....gGGGGg...',
  ],
  face: { eye: [7, 5], far: [11, 5], mouth: [9, 10] },
  torso: ['...RRRRR...', ...SHIRT.slice(1)],
  sleeve: tone(R.brown),
};

const WINNER: Body = {
  skin: UMBER,
  key: { H: 0x2c2440, h: 0x211c33, L: 0x54406a, Y: C.taxi, ...cloth(tone(R.taxi)) },
  head: [
    '..HHHHHHHH...',
    '.HHLLLHHHHHH.',
    'HHLLHHHHHHHHH',
    'HHLHHHHHHHHHH',
    'HHHHHHHHSSSS.',
    'HHHHHHHSSSSS.',
    'HHHHHHsSSSSS.',
    'HHHHHHsSSSSS.',
    'HHHHHHsSSSSSl',
    '.HHHHHsSSSSS.',
    '.HHHYhsSSSSS.',
    '..HHh.sSSSs..',
    '......sss....',
  ],
  face: { eye: [7, 5], far: [11, 5], mouth: [9, 9] },
  torso: SHIRT,
  sleeve: tone(R.taxi),
};

const KING: Rows = ['.a.', 'aaa', '.a.', 'aab', '.a.', 'aab'];
const PAWN: Rows = ['.a.', 'aab', '.a.', 'aab'];
const KNIGHT: Rows = ['..a.', '.aaa', 'aaab', '..ab', '.aab', '.aab'];
const QUEEN: Rows = ['a.a', 'aaa', '.a.', 'aab', '.a.', 'aab'];
const FALLEN: Rows = ['.a...a', 'aaaaaa', '.b...b'];
const WHITE: Key = { a: PAPER, b: 0xcdbfb4 };
const BLACK: Key = { a: 0xb8543a, b: 0x7c3a38 };

/** She has seen the whole game already. */
const smirk = (t: Bitmap, x: number, y: number, mood: Mood): void => {
  face(t, x, y, WINNER.face, UMBER, mood);
  t.hline(x + 8, y + 10, 3, UMBER.m).px(x + 11, y + 9, UMBER.m);
  t.hline(x + 9, y + 9, 2, UMBER.S);
};

/** He thinks, he moves, she was waiting for exactly that. */
const chess = (n: number): Bitmap => {
  const b = new Bitmap(66, 38);
  const sole = 36;
  const hip = sole - 9;
  const stool = (t: Bitmap): void => {
    t.rect(4, hip + 1, 12, 2, C.lavender).hline(4, hip + 1, 12, 0xc5c1cc).rect(7, hip + 3, 6, 5, 0x7b81a0).vline(7, hip + 3, 5, C.lavender).rect(5, sole - 1, 10, 2, 0x7b81a0);
  };
  const sit = (o: Body, p: Omit<Pose, 'x' | 'hip'>, trousers: Tone, shoe: Tone, flip: boolean): void => {
    layer(b, stool, flip);
    layer(b, (t) => pose(t, o, {
      ...p, ...(o === WINNER && n < 3 ? { mood: (x: number, y: number) => smirk(t, x, y, 'calm') } : {}), x: 10, hip,
      legs: () => {
        leg(t, [12, hip], [19, hip], [19, sole], trousers, shoe, false);
        leg(t, [9, hip], [17, hip], [16.5, sole], trousers, shoe, true);
      },
    }), flip);
  };
  const board = 24;
  const him: Omit<Pose, 'x' | 'hip'>[] = [
    { lean: 2, mood: 'calm', near: [16, 20], far: [20, 23] },
    { lean: 2, mood: 'blink', near: [16, 21], far: [20, 23], head: [0, 1] },
    { lean: 4, mood: 'calm', near: [27, 16], far: [20, 23] },
    { lean: 4, mood: 'calm', near: [30, 19], far: [20, 23] },
    { lean: 1, mood: 'aside', near: [18, 22], far: [20, 23] },
    { lean: -1, mood: 'oh', near: [18, 21], far: [20, 21], head: [0, -1] },
    { lean: 0, mood: 'oh', near: [5, 13], far: [20, 11], bend: -1, bendFar: -1 },
    { lean: 0, mood: 'oh', near: [5, 14], far: [20, 12], bend: -1, bendFar: -1, head: [0, 1] },
  ];
  const her: Omit<Pose, 'x' | 'hip'>[] = [
    { lean: 0, mood: 'calm', near: [18, 23], far: [20, 22] },
    { lean: 0, mood: 'calm', near: [18, 23], far: [20, 22], head: [0, 1] },
    { lean: 1, mood: 'calm', near: [18, 23], far: [20, 22] },
    { lean: 2, mood: 'joy', near: [22, 20], far: [20, 22] },
    { lean: 4, mood: 'joy', near: [30, 14], far: [20, 22] },
    { lean: 4, mood: 'joy', near: [31, 18], far: [20, 22] },
    { lean: 0, mood: 'joy', near: [2, 11], far: [22, 9], bend: -1, bendFar: -1, lit: true, head: [0, -1] },
    { lean: 0, mood: 'joy', near: [2, 8], far: [22, 6], bend: -1, bendFar: -1, lit: true },
  ];
  sit(THINKER, him[n]!, tone(R.slate), tone(R.brown), false);
  sit(WINNER, her[n]!, tone(R.teal), tone(R.red), true);
  layer(b, (t) => {
    t.rect(20, board, 26, 3, C.lavender);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) t.rect(21 + i * 3, board + j, 3, 1, (i + j) % 2 ? 0x44547a : C.cream);
    t.hline(20, board + 2, 26, 0xc5c1cc).hline(20, board + 3, 26, 0x7b81a0);
    t.rect(30, board + 4, 6, 7, 0x7b81a0).vline(30, board + 4, 7, C.lavender).rect(27, sole - 1, 12, 2, 0x7b81a0).hline(27, sole - 1, 12, C.lavender);
  });
  const piece = (rows: Rows, x: number, y: number, key: Key): void => layer(b, (t) => t.art(x - 1, y - rows.length + 1, rows, key));
  if (n < 6) piece(KING, 23, board + 1, WHITE);
  else piece(FALLEN, 23, board + 1, WHITE);
  piece(QUEEN, 43, board + 1, BLACK);
  if (n < 5) piece(PAWN, n > 2 ? 32 : 28, n === 2 ? board - 4 : board + 1, WHITE);
  // Her knight takes it.
  piece(KNIGHT, n === 4 ? 35 : n > 4 ? 32 : 36, n === 4 ? board - 5 : board + 1, BLACK);
  return b;
};

// --------------------------------------------------------------------------------------------- picnic

const GIVER: Body = {
  skin: UMBER,
  key: { H: 0x35273c, h: 0x261d30, L: 0x5b4256, ...cloth(tone(R.sky)), W: PAPER },
  head: [
    '..HHH.HHH....',
    '.HLLHHLLHHH..',
    'HHLHHHLHHLHH.',
    'HHHHHHHHHHHHH',
    '.HHLHHHHSSHH.',
    'HHHHHHSSSSSS.',
    'HHHHhSSSSSSS.',
    '.HHhSSSSSSSS.',
    '..hsSSSSSSSSl',
    '...sSSSSSSSS.',
    '...sSSSSSSSS.',
    '....sSSSSSs..',
    '.....ssss....',
  ],
  face: { eye: [7, 5], far: [11, 5], mouth: [8, 9] },
  torso: ['...iiWWJ...', '..iiJJWJj..', ...SHIRT.slice(3)],
  sleeve: tone(R.sky),
};

const EATER: Body = {
  skin: FAIR,
  key: { H: 0xe0a53a, h: 0xa8702f, L: 0xffe08a, ...cloth(tone(R.pink)), B: C.red },
  head: [
    '...HHHHHH....',
    '.HHLLLLHHHH..',
    '.HLLLHHHHHHH.',
    'HHLHHHHHHHHHH',
    'HHHHHHHhSSSS.',
    'HHHHHHhSSSSS.',
    'HHHHHhSSSSSS.',
    'HHHHHhSSSSSS.',
    'HHHHHhSSSSSSl',
    'HHHHhsSSSSSS.',
    'HHHHhsSSSSSS.',
    'HHHh..sSSSs..',
    '.hh...sss....',
  ],
  face: { eye: [7, 5], far: [11, 5], mouth: [8, 9] },
  torso: ['...iiJJJ...', '..iiJJJJj..', ...SHIRT.slice(3)],
  sleeve: tone(R.pink),
  bare: 'forearm',
};

const BERRY: Rows = ['..g..', '.ggg.', 'RrRRR', 'RRRrR', '.RRR.', '..R..'];
const BERRIES: Key = { g: 0x6fae5a, R: C.red, r: 0xffb0a0 };
const HEART: Rows = ['.rr.rr.', 'rprrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'];

/** One strawberry, two people. */
const couple = (n: number): Bitmap => {
  const b = new Bitmap(60, 46);
  const sole = 44;
  layer(b, (t) => {
    for (let j = 0; j < 8; j++) {
      const inset = 7 - j;
      for (let x = 1 + inset; x < 59 - inset; x++) t.px(x, sole - 7 + j, (Math.floor((x - 30) / 5) + Math.floor(j / 2)) % 2 ? C.cream : C.red);
    }
  });
  const sit = (o: Body, p: Omit<Pose, 'x' | 'hip'>, x: number, hip: number, trousers: Tone, shoe: Tone, flip: boolean): void => layer(b, (t) => pose(t, o, {
    ...p, x, hip,
    legs: () => {
      // Cross-legged: the far shin goes under the near one.
      const dark = far(trousers);
      limb(t, x + 2, hip, x + 9, hip + 1.5, 2.3, 2, dark);
      limb(t, x + 9, hip + 1.5, x + 1, hip + 2.6, 1.8, 1.6, dark);
      t.rect(x - 4, hip + 1, 4, 3, shoe[1]).hline(x - 4, hip + 3, 4, shoe[0]);
      limb(t, x - 1, hip + 0.5, x + 6, hip + 1.6, 2.5, 2.1, trousers, 0, mix(trousers[0], INK, 0.3));
      t.rect(x + 6, hip + 1, 5, 3, shoe[1]).hline(x + 6, hip + 3, 5, shoe[0]);
    },
  }), flip);
  const give: Omit<Pose, 'x' | 'hip'>[] = [
    { lean: 0, mood: 'calm', near: [23, 35], far: [9, 36] },
    { lean: 1, mood: 'calm', near: [25, 33], head: [0, 1] },
    { lean: 1, mood: 'calm', near: [26, 28] },
    { lean: 3, mood: 'joy', near: [31, 26] },
    { lean: 3, mood: 'joy', near: [31, 26] },
    { lean: 0, mood: 'joy', near: [21, 33] },
    { lean: 0, mood: 'joy', near: [21, 34], head: [0, 1] },
    { lean: 0, mood: 'calm', near: [22, 35] },
  ];
  const eat: Omit<Pose, 'x' | 'hip'>[] = [
    { lean: 0, mood: 'calm', near: [22, 35] },
    { lean: 0, mood: 'calm', near: [22, 35] },
    { lean: 1, mood: 'calm', near: [22, 35] },
    { lean: 3, mood: 'oh', near: [22, 35] },
    { lean: 3, mood: 'bliss', near: [22, 34] },
    { lean: 0, mood: 'bliss', near: [21, 29] },
    { lean: 0, mood: 'joy', near: [22, 34], head: [0, 1] },
    { lean: 0, mood: 'joy', near: [22, 35] },
  ];
  sit(EATER, eat[n]!, 14, sole - 7, tone(R.slate), tone(R.cream), true);
  sit(GIVER, give[n]!, 14, sole - 7, tone(R.sand), tone(R.brick), false);
  layer(b, (t) => {
    t.art(23, sole - 13, ['....bbbbbb...', '..bb......bb.', '.b..........b', '.b..RR.RRR..b', 'wWWWWWWWWWWWw', 'wwdwwdwwdwwdw', '.dwwdwwdwwdww', '.wwdwwdwwdww.', '.dddddddddd..'], { b: 0x8a5a3c, W: 0xe0b47c, w: 0xc08a54, d: 0x8a5a3c, R: C.red });
  });
  if (n >= 1 && n <= 3) {
    const [x, y] = give[n]!.near!;
    layer(b, (t) => t.art(x - 1, y - 5, BERRY, BERRIES));
  }
  const up = [0, 0, 0, 0, 12, 8, 5, 2][n]!;
  if (up) layer(b, (t) => t.art(26 + [0, 1, 0, -1][n - 4]!, up, HEART, { r: C.red, p: 0xffc2c8 }));
  return b;
};

// ----------------------------------------------------------------------------------------------- yoga

const YOGI: Body = {
  skin: HONEY,
  key: { H: 0x3a2738, h: 0x2a1c2c, L: 0x664457, ...cloth(tone(R.pink)), B: C.cream },
  head: [
    '....HHHHHH...',
    '..HHLLLHHHH..',
    '.HHLLHHHHHHH.',
    '.HLLHHHHHHHH.',
    '.HHHHHHHSSSS.',
    '.HHHHHSSSSSS.',
    '.HHHHhSSSSSS.',
    '.HHHhSSSSSSS.',
    '..HhSSSSSSSSl',
    '...sSSSSSSSS.',
    '...sSSSSSSSS.',
    '....sSSSSSs..',
    '.....ssss....',
  ],
  face: { eye: [7, 5], far: [11, 5], mouth: [8, 9] },
  torso: ['....SSSs...', '...iSSSJ...', '..iiJJJJj..', '..iJJJJJj..', '..JJJJJJj..', '...JJJJj...', '...sSSSs...', '..PPPPPPp..', '..PPPPPPp..'],
  sleeve: skinTone(HONEY),
  bare: 'arm',
};

/** Lids down, all is well; or one eye open, to be sure. */
const lids = (t: Bitmap, x: number, y: number, peek: boolean): void => {
  dots(t, 0x5a3038, x + 6, y + 6, x + 7, y + 7, x + 8, y + 7, x + 9, y + 6);
  if (peek) t.rect(x + 11, y + 5, 1, 3, INK);
  else t.hline(x + 11, y + 7, 2, HONEY.m);
  t.hline(x + 5, y + 9, 2, HONEY.b).hline(x + 8, y + 10, 3, HONEY.m).px(x + 11, y + 9, HONEY.m);
};

/** A tree, with one gust of wind. */
const yoga = (n: number): Bitmap => {
  const w = 56;
  const b = new Bitmap(w, 54);
  const sole = 52;
  const tights = tone(R.teal);
  const o: Body = { ...YOGI, key: { ...YOGI.key, P: tights[1], p: tights[0] } };
  const tilt = [0, 0, 0, 1, 4, -4, -1, 0][n]!;
  const breath = n === 1 || n === 2 ? 1 : 0;
  const wild = n === 4 || n === 5;
  const parting = n === 3 || n === 6;
  const x = 27;
  const hip = sole - 13;
  const top = hip - 9;
  const t = new Bitmap(w, 54);
  // Ponytail, late by a frame.
  const tail = [0, 0, 0, 0, -2, 3, -2, 1][n]!;
  limb(t, x - 5, top - 5, x - 8 + tail, top + 1, 2, 1.2, [0x2a1c2c, 0x3a2738, 0x664457]);
  const skin = skinTone(HONEY);
  const shade: Tone = [mix(HONEY.s, INK, 0.15), HONEY.s, HONEY.s];
  if (wild) {
    const k = n === 4 ? -1 : 1;
    limb(t, x + 3, top + 3, x + 10, top + 2 + k, 1.7, 1.5, shade);
    limb(t, x + 10, top + 2 + k, x + 16, top - 2 + k * 3, 1.5, 1.4, shade);
    limb(t, x - 2, top + 3, x - 9, top + 2 - k, 1.7, 1.5, skin);
    limb(t, x - 9, top + 2 - k, x - 15, top - 2 - k * 3, 1.5, 1.4, skin);
  } else if (parting) {
    limb(t, x + 3, top + 3, x + 11, top - 2, 1.7, 1.5, shade);
    limb(t, x + 11, top - 2, x + 11, top - 11, 1.5, 1.4, shade);
    limb(t, x - 2, top + 3, x - 9, top - 2, 1.7, 1.5, skin);
    limb(t, x - 9, top - 2, x - 8, top - 11, 1.5, 1.4, skin);
  } else {
    const y = top - 14 - breath;
    limb(t, x + 3, top + 3, x + 11 + breath, top - 5, 1.7, 1.5, shade);
    limb(t, x + 11 + breath, top - 5, x + 2, y, 1.5, 1.3, shade);
    limb(t, x - 2, top + 3, x - 9 - breath, top - 5, 1.7, 1.5, skin);
    limb(t, x - 9 - breath, top - 5, x + 0.5, y, 1.5, 1.3, skin);
    t.rect(x, y - 3, 3, 4, HONEY.S).vline(x, y - 3, 4, HONEY.l);
  }
  // Standing leg, then the other one with its foot against the knee.
  limb(t, x, hip, x, sole - 2, 2.5, 1.8, tights);
  t.art(x - 2, sole - 2, ['SSSS.', 'SSSSl', 'sssss'], { S: HONEY.S, s: HONEY.s, l: HONEY.l });
  const drop = wild ? 2 : 0;
  limb(t, x + 2, hip, x + 10, hip + 3 + drop, 2.4, 2.1, tights, 0, tights[0]);
  limb(t, x + 10, hip + 3 + drop, x + 3.5, hip + 6.5 + drop, 2, 1.6, [tights[0], tights[0], tights[1]]);
  t.rect(x, hip + 5 + drop, 4, 3, HONEY.S).hline(x, hip + 7 + drop, 4, HONEY.s);
  pose(t, o, { x, hip, mood: wild ? 'oh' : (hx, hy) => lids(t, hx, hy, parting) });
  const s = new Bitmap(w, 54);
  for (let y = 0; y < 54; y++) {
    const dx = Math.round((tilt * (sole - y)) / 36);
    for (let i = 0; i < w; i++) if (t.mat(i, y)) s.px(i + dx, y, t.get(i, y));
  }
  layer(b, (m) => m.rect(8, sole - 1, 40, 2, 0x8a6bb5).hline(8, sole - 1, 40, 0xb59ad6).rect(5, sole - 3, 4, 4, 0x8a6bb5).hline(5, sole - 3, 4, 0xb59ad6).rect(6, sole - 1, 2, 1, 0x5c4685));
  b.blit(s.outline(INK), 0, -1);
  return b;
};

// --------------------------------------------------------------------------------------- photographer

const SNAPPER: Body = {
  skin: FAIR,
  key: { B: C.red, b: 0xb73a45, L: 0xff9a88, H: 0x6b3f38, h: 0x4d2d30, ...cloth(tone(R.sand)), W: PAPER, k: 0x343d57 },
  head: [
    '....b........',
    '..BBBBBBBB...',
    'BBLLLBBBBBBB.',
    'BLLBBBBBBBBBB',
    'bBBBBBBBBBBBb',
    '.bbbbbbbbbbb.',
    '.HHHhSSSSSSS.',
    '.HHHhSSSSSSS.',
    '.HHhSSSSSSSSl',
    '.HHhSSSSSSSS.',
    '..hsSSSSSSSS.',
    '....sSSSSSs..',
    '.....ssss....',
  ],
  face: { eye: [7, 6], far: [11, 6], mouth: [8, 10] },
  torso: ['...iWWWJ...', '..iiJWWJj..', ...SHIRT.slice(2)],
  sleeve: tone(R.sand),
};

/** A box as high as it is long, with its flash on top: held out on a long lens it would be something else. */
const CAMERA: Rows = ['..www....', '..wGw....', '.aaaaaa..', 'aRaaaaaw.', 'kkkkkkkwd', 'kKkkkkkwd', 'kKkkkkkwd', 'bbbbbbbw.'];
/** From behind: the picture just taken, a skyline at sunset. */
const SCREEN: Rows = ['....aaa...', 'aRaaaaaaa.', 'kkkkkkkkkk', 'kppppppkww', 'kpyypnpkdw', 'knyynnnkdw', 'knnnnnnkww', 'bbbbbbbbb.'];
const CAMERA_KEY: Key = { a: 0xd9dbe4, b: 0x8f97b0, k: 0x3b4566, K: 0x66749a, w: 0xe8e4e0, d: 0x232b48, G: 0xc8f4f6, g: 0x4b9fc0, R: C.red, p: 0xffb08a, y: 0xffe9a0, n: 0x5a4a8a };

/** Stands upright with the elbows in, holds still, holds still, there. */
const photographer = (n: number): Bitmap => {
  const b = new Bitmap(72, 48);
  const sole = 46;
  const x = 22;
  const look = n >= 5;
  const hip = sole - 11 + (n === 2 || n === 3 ? 1 : 0);
  const cx = x + 8;
  const cy = look ? hip - 9 + (n === 6 ? -1 : 0) : hip - 17;
  layer(b, (t) => pose(t, SNAPPER, {
    x, hip, lean: look ? 0 : 2, mood: look ? (n === 5 ? 'calm' : 'joy') : 'blink', head: look ? [0, n === 5 ? 1 : 0] : [0, 0],
    far: [cx + 6, cy + 8], near: look ? [cx, cy + 7] : [cx + 2, cy + 8],
    legs: () => {
      const jeans = tone(R.slate);
      leg(t, [x + 2, hip], [x + 4, hip + 6], [x + 5, sole], jeans, tone(R.wood), false);
      leg(t, [x - 1, hip], [x - 1, hip + 6], [x - 3, sole], jeans, tone(R.wood), true);
    },
    prop: () => over(t, cx, cy, look ? SCREEN : CAMERA, CAMERA_KEY),
  }));
  if (look) {
    SCREEN.forEach((row, j) => [...row].forEach((c, i) => {
      if ('pyn'.includes(c) && b.get(cx + i, cy + j) === CAMERA_KEY[c]) b.px(cx + i, cy + j, CAMERA_KEY[c]!, MAT.glow);
    }));
  }
  if (n === 3 || n === 4) {
    // Only the flash itself lights up, over the camera, and a few short rays stand round it.
    const fx = cx + 3;
    const fy = cy;
    b.rect(fx - 2, fy - 1, 5, 4, PAPER, MAT.glow);
    if (n === 3) for (const [dx, dy, w, h] of [[0, -5, 1, 3], [-5, -4, 2, 1], [4, -4, 2, 1], [-6, 0, 3, 1], [4, 0, 3, 1]] as const) b.rect(fx + dx, fy + dy, w, h, C.taxi, MAT.glow);
  }
  return b;
};

export const drawParkLife = (atlas: Atlas): void => {
  family(atlas, 'chess', { frames: 8, fps: 2 }, chess);
  family(atlas, 'couple', { frames: 8, fps: 3 }, couple);
  family(atlas, 'yoga', { frames: 8, fps: 3 }, yoga);
  family(atlas, 'photographer', { frames: 8, fps: 3 }, photographer, 26);
};

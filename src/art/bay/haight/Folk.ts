import { Bitmap, mix } from '../../Bitmap.ts';
import type { Atlas } from '../../Atlas.ts';
import {
  AMBER, FAIR, FH, FW, INK, PAPER, ROSY, SOLE, UMBER, face, family, limb, pedestrian, person, skinTone, tone,
  type Look, type Mood, type Rows, type Tone,
} from '../../Figure.ts';
import { ramp } from '../../Palette.ts';
import { dyed } from './Shops.ts';

/** Who lives here: long hair, bare feet, and all the time in the world. */

/** Hair to the waist, parted in the middle, a ribbon round it. */
const FLOWING: Rows = [
  '....HHHHHH....',
  '..HHLLLHHHH...',
  '.HHLLHHHHHHH..',
  '.HLLHHHHHHHHH.',
  '.RRYRRYRRYRRR.',
  '.HHHHhSSSSSSS.',
  '.HHLHhSSSSSSS.',
  '.HHLHhSSSSSSS.',
  'HHLHHhSSSSSSSs',
  'HHLHHhSSSSSSS.',
  'HHLHHhSSSSSSS.',
  'HHHHHh.SSSSs..',
  'HHHHHh..sss...',
  'HHLHHh........',
  'hHLHHh........',
  'hHHHHh........',
  '.hHHh.........',
  '.hHh..........',
];

/** The same length on somebody with a beard. */
const PROPHET: Rows = [
  '....HHHHHH....',
  '..HHLLLHHHH...',
  '.HHLLHHHHHHH..',
  '.HLLHHHHHHHHH.',
  '.RRRRRRRRRRRR.',
  '.HHHHhSSSSSSS.',
  '.HHLHhSSSSSSS.',
  '.HHLHhSSSSSSS.',
  'HHLHHhSSSSSSSs',
  'HHLHHhHSSSSSH.',
  'HHLHHhHHSSHHH.',
  'HHHHHhHHHHHHH.',
  'hHHHhHHHHHHH..',
  'hHHHh.hHHHh...',
  '.hHHh..hhh....',
  '.hHh..........',
];

/** A long dress with daisies. */
const DAISY: Look = {
  skin: FAIR,
  key: { H: 0xd89048, h: 0xa8643c, L: 0xf4c070, R: 0xf0587c, Y: 0xf8dc68, D: 0x9a5cc0, d: 0x6a3f8c, e: 0xb884d8, F: PAPER },
  head: FLOWING,
  headAt: [0, 5],
  face: { eye: [7, 6], far: [11, 6], mouth: [9, 10] },
  torso: ['...eDSSDd..', '..eDDDDDDd.', '.eDDDDDDDd.', '.eDFDDDDDd.', '..DDDDDDd..', '..DDDDFDd..', '..YYYYYYY..', '..DDDDDDd..', '.eDDFDDDDd.'],
  hem: [
    ['.eDDDDDDDd.', '.eDDDDDFDd.', '.eDDDDDDDd.', 'eDDFDDDDDdd', 'eDDDDDDDDdd', 'eDDDDDFDDdd', 'YYYYYYYYYYY'],
    ['.eDDDDDDDd.', '.eDDDDDFDd.', 'eDDDDDDDDdd', 'eDDFDDDDDdd', 'eDDDDDDDDddd', 'eDDDDDFDDDdd', 'YYYYYYYYYYYY'],
  ],
  legs: { thigh: skinTone(FAIR), shoe: tone(ramp(0xa8643c)), sole: 0x6e4438 },
  sleeve: [0x6a3f8c, 0x9a5cc0, 0xb884d8],
  step: 6,
};

/** Fringed waistcoat, bell-bottoms, a beard. */
const DENIM = tone(ramp(0x4a78b0));
const FRINGE: Look = {
  skin: ROSY,
  key: { H: 0x7a4a34, h: 0x56332c, L: 0xa06a48, R: 0x4aa898, V: 0xb87440, v: 0x8a5234, i: 0xd89a60, W: 0xfff0d0, w: 0xd8c0a0 },
  head: PROPHET,
  headAt: [0, 3],
  face: { eye: [7, 6], far: [11, 6], mouth: [9, 10] },
  torso: ['...iVWWVv..', '..iVVWWVVv.', '.iVVVWWVVv.', '.iVVVWWVVv.', '.VVVVWWVVv.', '.VvVVWWVvv.', '.ViVvWWViv.', '..vWvWWvWv.', '..WWWWWWWw.'],
  legs: { thigh: DENIM, shoe: tone(ramp(0x8a5a40)), sole: 0x4b2f2e, width: [2.2, 1.8, 2.7] },
  sleeve: [0xd8c0a0, 0xfff0d0, 0xfff8e8],
};

/** The hoop goes round the hips, the hips go the other way. */
const hula = (n: number): Bitmap => {
  const a = (n / 8) * Math.PI * 2;
  const sway = Math.round(Math.cos(a) * 1.4);
  const ring = (b: Bitmap, near: boolean): void => {
    const cx = FW / 2 + Math.cos(a) * 3;
    const cy = SOLE - 13;
    for (let t = 0; t < Math.PI; t += 0.02) {
      const x = cx + Math.cos(t) * 18;
      const tilt = Math.sin(a) * Math.cos(t) * 2.4;
      const y = cy + (near ? 1 : -1) * Math.sin(t) * 4.6 + tilt;
      const c = Math.floor((t + n * 0.4) * 4) % 2 ? 0xf8dc68 : 0xf0587c;
      b.rect(Math.round(x), Math.round(y), 1, 2, near ? c : mix(c, INK, 0.25));
    }
  };
  const look: Look = {
    skin: AMBER,
    key: { H: 0x4a2f3a, h: 0x33222f, L: 0x7a4c50, R: 0xf8a440, Y: PAPER, T: 0x3fae98, t: 0x2c7f78, e: 0x7ad0b4 },
    head: FLOWING,
    headAt: [0, 5],
    face: { eye: [7, 6], far: [11, 6], mouth: [9, 10] },
    torso: ['...eTSSTt..', '..eTTTTTTt.', '.eTTYTTTTt.', '.eTTTTTYTt.', '..TTTTTTt..', '..TTTTTTt..', '..RRRRRRR..', '..TTTTTTt..'],
    legs: { thigh: tone(ramp(0xd86a4c)), shoe: skinTone(AMBER), sole: AMBER.s, width: [2.2, 1.8, 2.6] },
    sleeve: [0xd0b898, 0xfff0d0, 0xfff8e8],
    feet: () => [-3, 3.4],
    beat: () => ({ lean: -sway, mood: (n < 5 ? 'joy' : 'bliss') as Mood }),
    near: () => [-7.6, -2.6 + Math.sin(a) * 1.4],
    far: () => [7.8, -3 - Math.sin(a) * 1.4],
    behind: (b) => ring(b, false),
    front: (b) => ring(b, true),
  };
  return person(look, { kind: 'act', n });
};

/** On the doorstep with a guitar on the knee. Sits lower than everybody else, so the steps come with the player. */
const strummer = (n: number): Bitmap => {
  const b = new Bitmap(60, 50);
  const strum = [0, 2, 4, 3, 1, -1, 0, 1][n]!;
  const nod = n === 2 || n === 3 ? 1 : 0;
  const skin = UMBER;
  const shirt: Tone = [0xb8602c, 0xf0a040, 0xf8c878];
  const jeans = tone(ramp(0x5a6ab0));
  // Three steps.
  for (const [x, y, w] of [[4, 24, 24], [4, 32, 32], [4, 40, 40]] as const) {
    b.rect(x, y, w, 9, 0xb8a4a0).hline(x, y, w, 0xf4e6d0).hline(x, y + 1, w, 0xe0ccb8).hline(x, y + 8, w, 0x8a7a86);
    b.rect(x + w - 3, y + 2, 3, 6, 0x9a8890);
  }
  // Pot of geraniums on the top one.
  b.rect(6, 17, 9, 7, 0xc8684a).hline(5, 17, 11, 0xe89068).rect(5, 12, 11, 5, 0x4f8a58).rect(6, 9, 4, 4, 0xf0587c).rect(11, 10, 4, 4, 0xf0587c).rect(9, 7, 3, 3, 0xf890a8);
  const fig = new Bitmap(60, 50);
  // Far leg, near leg: from the seat over the knee down to the pavement.
  limb(fig, 26, 30, 37, 29, 2.4, 2.1, [0x3a4478, 0x4a5890, 0x4a5890]);
  limb(fig, 37, 29, 41, 43, 2, 2.6, [0x3a4478, 0x4a5890, 0x4a5890]);
  limb(fig, 23, 31, 33, 30, 2.6, 2.3, jeans);
  limb(fig, 33, 30, 35, 43, 2.2, 2.8, jeans);
  fig.rect(33, 45, 7, 3, 0x8a5a40).hline(33, 45, 5, 0xb0805c).rect(40, 45, 6, 2, 0x5a3a38);
  // Body in a dyed shirt.
  for (let j = 0; j < 14; j++) for (let i = 0; i < 11 - (j < 2 ? 3 : 0); i++) fig.px(19 + i + (j < 2 ? 1 : 0), 18 + j, mix(dyed(i - 5, j - 6, 1, 0.4), i > 8 ? INK : PAPER, i > 8 ? 0.2 : i < 2 ? 0.25 : 0));
  const key = { ...skin, H: 0x2f2438, h: 0x221b30, L: 0x4c3a4c, R: 0xf0587c, Y: 0xf8dc68 };
  // A cloud of curls with a headband.
  const curls: Rows = [
    '....HHHHHHH.....', '..HHLLHHLLHHH...', '.HLLHHHHHHHHHH..', 'HHLHHHLHHHHLHHH.', 'HHHHHHHHHHHHHHH.', 'HLRYRRYRRYRRYHH.', 'HHHHHSSSSSSSSHH.', 'HHLHhSSSSSSSSHH.',
    'HHHHhSSSSSSSSHh.', '.HHHhSSSSSSSSs..', '..HHhSSSSSSSS...', '...hhSSSSSSS....', '......ssSss.....',
  ];
  fig.art(17, 6 + nod, curls, key);
  face(fig, 17, 6 + nod, { eye: [7, 7], far: [11, 7], mouth: [9, 11] }, skin, n < 5 ? 'joy' : 'bliss');
  // Guitar: body on the thigh, neck up to the right.
  const wood = 0xe89048;
  fig.oval(27, 28, 6.5, 6, 0x9a5434).oval(35, 25, 4.6, 4.6, 0x9a5434).oval(26.6, 27.4, 5.6, 5, wood).oval(34.6, 24.6, 3.8, 3.7, wood);
  fig.oval(25.6, 25.6, 3, 2, 0xf8bc78).oval(32.5, 26.5, 2, 2, 0x4a2c34);
  limb(fig, 38, 23, 49, 17, 1.2, 1.1, [0x56333a, 0x7a4a3c, 0x7a4a3c]);
  limb(fig, 49, 17, 52, 15, 1.8, 1.7, [0x3a2433, 0x56333a, 0x7a4a3c]);
  // Arms: one strums, one holds the neck.
  limb(fig, 22, 21, 24, 27, 2, 1.7, shirt);
  limb(fig, 24, 27, 31, 25 + strum * 0.8, 1.5, 1.3, skinTone(skin));
  limb(fig, 28, 21, 43, 21 - (n > 3 ? 1 : 0), 1.6, 1.4, skinTone(skin));
  fig.rect(43, 18 - (n > 3 ? 1 : 0), 3, 4, skin.S);
  fig.outline(INK);
  b.blit(fig, 0, 0);
  // A note goes up and away.
  if (n < 6) {
    const t = new Bitmap(60, 50);
    t.art(46 + [0, 1, 2, 2, 1, 1][n]!, 10 - n * 2, ['..OO.', '..OOO', '..O.O', '..O..', 'OOO..', 'OOO..'], { O: PAPER }).outline(INK);
    b.blit(t, 0, 0);
  }
  return b;
};

/** A dog that waits outside the shop, in a scarf. */
const GOOD_DOG: Rows = [
  '...........HHHHHH....',
  '..........HLLHHHHH...',
  '.........DDLHHHHHH...',
  '.........DDDHHKHHHHH.',
  '.........DDDHHKWWWWNN',
  '.........DDDHWWWWWWNN',
  '..........DDWWWWWWW..',
  '..........RRRRRWWPP..',
  '.........LRYRRYRRPP..',
  '........LHHRRYRRR....',
  '.......LHHHHRRRHW....',
  '......LHHHHHHRHHW....',
  '.....LHHHHHHHHHHW....',
  '....LHHHHHHhHHHWW....',
  '....HHHHHHHhHHHHW....',
  '...LHHHHhHHHhHHHH....',
  '...HHHHHHhHHhHHhH....',
  '...HHHHHHhHHhHHhHH...',
  '...hHHHHHHHHHWWhWWW..',
];
const TAILS: readonly Rows[] = [['.HH', 'HH.', 'HH.', 'HHH', '.HH'], ['...', 'HH.', 'HHH', '.HH', '..H'], ['HH.', 'HH.', 'HHH', '.HH', '..H']];
const dog = (n: number): Bitmap => {
  const b = new Bitmap(26, 23);
  const key = { H: 0xe0a458, h: 0xb0743c, L: 0xf8d090, D: 0xa86838, K: INK, N: 0x3a2c3c, W: PAPER, R: 0xf0587c, Y: 0xf8dc68, P: 0xf08090 };
  b.art(1, 13, TAILS[[0, 1, 2, 1][n]!]!, key);
  b.art(2, 2, GOOD_DOG, key);
  return b.outline(INK);
};

export const drawFolk = (atlas: Atlas): void => {
  pedestrian(atlas, 'ped-ha-0', DAISY);
  pedestrian(atlas, 'ped-ha-1', FRINGE);
  family(atlas, 'ha-hula', { frames: 8, fps: 9 }, hula, FW / 2, FH);
  family(atlas, 'ha-strummer', { frames: 8, fps: 8 }, strummer);
  family(atlas, 'ha-dog', { frames: 4, fps: 7 }, dog);
};

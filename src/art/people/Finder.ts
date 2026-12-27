import type { Atlas } from '../Atlas.ts';
import { Bitmap } from '../Bitmap.ts';
import { C } from '../Palette.ts';
import { AMBER, INK, PAPER, dots, family, over, person, skinTone, type Beat, type Frame, type Key, type Look, type Reach, type Rows, type Spot } from '../Figure.ts';
import { cloth, dye } from './Commuters.ts';

/** Sammy's helmet, as big as in the row and with the same red stripe over the top. */
const HELMET: Rows = ['....LLLCRR', '..LLLLCCRRRR', '.LLCvCCvCRRRR', '.LCCvCCvCCRRRr', 'LLCCCCCCCCCRRRc', 'LCCCCCCCCCCRRRc', 'CCCCCCCCCCCcRRr', 'kkkkkkkkkkkkkkk'];
const HELMET_KEY: Key = { L: PAPER, C: C.cream, c: 0xb9a98f, v: 0x8d8790, k: 0x343d57, R: C.red, r: 0xb73a45 };

/** Short curls with a pencil behind the ear. */
const CURLS: Rows = [
  '....LLHH.......',
  '..LLHHHHHH.....',
  '.LHHHLHHHHH....',
  '.HHLHHHHLHHH...',
  'LHHHHHLHHHHHH..',
  'HHHLHHHHHHHSS..',
  'HHHHHhHHhSSSSS.',
  'hHHhHHhSSSSSSS.',
  '.hHHHhSSSSSSSS.',
  '.hhHhsSSSSSSSSl',
  '..hhhsSSSSSSSS.',
  '...hhssSSSSSS..',
  '......sSSSSs...',
  '.......ssss....',
];

/** What the arms, the knees and the helmet do in one frame. `tilt` turns the helmet over its middle. */
interface Pose {
  readonly near: Reach;
  readonly far: Reach;
  readonly beat: Beat;
  /** Pixels both feet are off the ground. */
  readonly up?: number;
  readonly tilt?: number;
  readonly feet?: readonly [number, number];
}

/** One arm holds it out to him as high as it goes, the other one waves, and the feet do not stay on the ground. */
const HOLD: readonly Pose[] = [
  { near: [-6.4, -4.4], far: [8.4, -6], beat: { sink: 2 }, tilt: 1 },
  { near: [-6.8, -5.4], far: [8.2, -8], beat: {}, up: 1, tilt: 0 },
  { near: [-6, -7], far: [7.8, -10], beat: {}, up: 4, tilt: -1 },
  { near: [-5.6, -7.4], far: [7.6, -10.6], beat: {}, up: 5, tilt: -1 },
  { near: [-6.2, -6.6], far: [7.8, -10], beat: {}, up: 3, tilt: 0 },
  { near: [-6.8, -5.2], far: [8.2, -7.8], beat: { sink: 1 }, tilt: 1 },
];
/** It has just left the hand: the arm goes after it, and the other one swings back. */
const THROW: readonly Pose[] = [
  { near: [-6, 4], far: [7.4, -9.4], beat: { lean: 1, mood: 'joy' }, up: 3, feet: [-3, 3] },
  { near: [-6.6, 2.4], far: [8, -7.6], beat: { lean: 1, mood: 'joy' }, up: 4, feet: [-3, 3] },
  { near: [-5.4, 4.6], far: [8.4, -5], beat: { lean: 1, sink: 1, mood: 'joy' }, feet: [-3.4, 3] },
];

const BAG = cloth(0x9a6238);
const SHORTS = cloth(0x34457c);

const carrier = (pose: Pose | null, helmet: boolean): Look => ({
  skin: AMBER,
  key: { ...dye('Hhl', 0x43303a), L: 0x6a4a50, ...dye('Uui', 0x86b9e2), P: 0x2e3a66, W: PAPER },
  head: CURLS,
  headAt: [-1, 0],
  face: { eye: [8, 7], far: [12, 7], mouth: [10, 11] },
  torso: [
    '...iUWWUu..',
    '..iiUUWUuu.',
    '.iiUUUUUUu.',
    '.iUUUUUUUu.',
    '.iUUUUUUUu.',
    '.iUUUUUUu..',
    '.iUUUUUUu..',
    '..PPPPPPP..',
    '..PPPPPPP..',
  ],
  legs: { thigh: SHORTS, calf: skinTone(AMBER), shoe: cloth(0x2c3350), sole: PAPER, width: [2.5, 2.2, 1.4] },
  sleeve: cloth(0x86b9e2),
  bare: true,
  arm: 2.1,
  beat: () => pose?.beat ?? {},
  near: () => pose?.near,
  far: () => pose?.far,
  feet: () => pose?.feet ?? [-2.4, 2.6],
  // Shorts end above the knee, and the socks are pulled up.
  middle: (b, s) => strap(b, s),
  front: (b, s) => {
    bag(b, s);
    if (!helmet || !pose) return;
    hold(b, s, pose.tilt ?? 0);
    // The corner of the mouth goes up.
    b.px(s.headX + 12, s.headY + 10, AMBER.m);
  },
});

/** The strap of the bag runs from the far shoulder across the back to the near hip. */
const strap = (b: Bitmap, s: Spot): void => {
  for (let i = 0; i < 7; i++) b.rect(s.x + 7 - i, s.top + 1 + i, 2, 1, BAG[0]);
};

const bag = (b: Bitmap, s: Spot): void => {
  over(b, s.x - 5, s.hip - 3, ['.WWw.WW..', 'BBBBBBBBb', 'BLLLLLLBb', 'BBBBYBBBb', 'BBBBBBBBb', 'bBBBBBBbb'], { B: BAG[1], b: BAG[0], L: BAG[2], Y: C.taxi, W: PAPER, w: 0xc9d4ea });
};

/** By its rim in the far hand, turned over the middle. */
const hold = (b: Bitmap, s: Spot, tilt: number): void => {
  const [hx, hy] = s.far;
  const t = new Bitmap(19, 14);
  for (let i = 0; i < 15; i++) {
    const dy = Math.round((tilt * (i - 6.5)) / 5);
    HELMET.forEach((row, j) => {
      const c = HELMET_KEY[row[i] ?? '.'];
      if (c !== undefined) t.px(2 + i, 3 + j + dy, c);
    });
  }
  b.blit(t.outline(INK), hx - 5, hy - 11 + tilt);
  // The thumb is on this side of the rim.
  dots(b, AMBER.S, hx - 1, hy - 1, hx, hy - 1, hx, hy, hx + 1, hy);
};

/** Lifts a whole figure off the pavement. */
const lifted = (o: Look, f: Frame, up: number): Bitmap => {
  const from = person(o, f);
  if (!up) return from;
  const b = new Bitmap(from.w, from.h);
  b.blit(from, 0, -up);
  return b;
};

/** The letter carrier of the quarter, who brings what belongs to somebody: holding the helmet up, throwing it, and glad about it. */
export const drawFinder = (atlas: Atlas): void => {
  const act = (n: number): Frame => ({ kind: 'act', n });
  family(atlas, 'finder-hold', { frames: HOLD.length, fps: 9 }, (n) => lifted(carrier(HOLD[n]!, true), act(n), HOLD[n]!.up ?? 0));
  family(atlas, 'finder-throw', { frames: THROW.length, fps: 12 }, (n) => lifted(carrier(THROW[n]!, false), act(n), THROW[n]!.up ?? 0));
  family(atlas, 'finder-cheer', { frames: 4, fps: 9 }, (n) => person(carrier(null, false), { kind: 'cheer', n }));
};

import type { Atlas } from '../../Atlas.ts';
import { Bitmap } from '../../Bitmap.ts';
import { AMBER, FAIR, FH, FW, IDLE_FRAMES, SOLE, family, person, tone, type Look, type Rows, type Tone } from '../../Figure.ts';
import { ramp } from '../../Palette.ts';

const cloth = (c: number): Tone => tone(ramp(c));

const TORSO: Rows = [
  '..CCWWWWC..',
  '.CCCWWWCCC.',
  'LCCCCWCCCCc',
  'LCCCCCCCCCc',
  'LCCCCCCCCcc',
  'LCCCCCCCCcc',
  '.CCCCCCCCc.',
  '.CCCCCCCcc.',
  '.CCCCCCCcc.',
];
const HEM: Rows = ['.LCCCCCCcc.', '.LCCCCCCcc.', '.LCCCCCCcc.'];

/** Long hair over the shoulders. */
const HAIR: Rows = [
  '...QQHHHH......',
  '..QHHHHHHHH....',
  '.QHHHHHHHHHH...',
  '.HHHHHHHHHHHH..',
  '.HHHHHHHHSSSS..',
  'HHHHHHHSSSSSSS.',
  'HHHHHHSSSSSSSS.',
  'HHHHHSsSSSSSSSl',
  'HHHHHSSSSSSSSS.',
  'HHHHHhSSSSSSSS.',
  'HHHHHhsSSSSSs..',
  'hHHHHh.ssss....',
  'hHHHh..........',
];
/** A knitted cap, turned up once. */
const CAP: Rows = [
  '....LCCCC......',
  '..LCCCCCCCc....',
  '..CCCCCCCCCc...',
  '.LCCCCCCCCCcc..',
  '.WWWWWWWWWWWW..',
  '.WWWWWWWWWWWW..',
  '..HHHSSSSSSSS..',
  '..HHSsSSSSSSSl.',
  '..HHSSSSSSSSS..',
  '...hSSSSSSSSS..',
  '...hsSSSSSSs...',
  '.....sssss.....',
];

const look = (skin: Look['skin'], head: Rows, eye: Look['face'], coat: number, wool: number, hair: number, trousers: number): Look => {
  const [c, C, L] = cloth(coat);
  const [h, H, Q] = cloth(hair);
  return {
    skin, key: { C, c, L, W: cloth(wool)[1], H, h, Q }, head, face: eye, torso: TORSO, hem: [HEM, HEM],
    legs: { thigh: cloth(trousers), shoe: cloth(0x4a4660) }, sleeve: cloth(coat),
    // One arm round the other, one hand in the pocket.
    near: () => [2.6, 6.4], far: () => [8, 3.4],
  };
};

const SHE = look(FAIR, HAIR, { eye: [8, 6], far: [12, 6], mouth: [9, 10] }, 0x4f9a94, 0xf0dfc0, 0x8a5a48, 0x59668c);
const HE = look(AMBER, CAP, { eye: [8, 6], far: [11, 6], mouth: [8, 10] }, 0x8a86b4, 0xe0b9a0, 0x4a3a48, 0x4d5670);
/** Pixels between the two. */
const CLOSE = 18;

/** Two who have stopped to look at the lights, and now look at each other. */
export const drawPeople = (atlas: Atlas): void => {
  family(atlas, 'bb-couple', { frames: IDLE_FRAMES, fps: 1.5 }, (n) => {
    const b = new Bitmap(FW + CLOSE, FH);
    b.blit(person(HE, { kind: 'idle', n: (n + 3) % IDLE_FRAMES }), 0, 0);
    // Her eyes are shut when he says something nice.
    return b.blit(person(SHE, { kind: 'idle', n }), CLOSE, 1, true);
  }, (FW + CLOSE) / 2, SOLE + 2);
};

import type { Atlas } from '../../Atlas.ts';
import { Bitmap, mix } from '../../Bitmap.ts';
import { AMBER, FW, SOLE, over, person, type Look, type Rows } from '../../Figure.ts';
import { C, type Ramp } from '../../Palette.ts';
import { LEAF, WHITE, paint } from './parts.ts';

/** Who and what else is to be seen on Russian Hill: somebody with a watering can, the white tower, the postcard. */

const STRAW_HAT: Rows = [
  '......TTTT.....',
  '.....TTWWTT....',
  '.....TWWTTt....',
  '.....RRRRRR....',
  '.TTTTTTTTTTTT..',
  'tTTWWWTTTTTTTTT',
  '.ttttttttttttt.',
  '...HHHSSSSSSS..',
  '..HHHHSSSSSSS..',
  '..HHHSsSSSSSSl.',
  '..hHHSsSSSSSS..',
  '...hhhSSSSSS...',
  '.....hsSSSs....',
  '......ssss.....',
];

const CAN: Rows = ['..mmm......', '.m...m...M.', 'MMMMMm..MM.', 'MTTTTTmMM..', 'MTTTTTMM...', 'mTTTTTm....', 'mmmmmmm....'];

/** In a straw hat and an apron, with a watering can. */
const GARDENER: Look = {
  skin: AMBER,
  key: { H: 0xb9b2c0, h: 0x8d86a0, T: 0xe8c987, W: 0xf8e4b4, t: 0xbf9660, R: 0xc9584c, G: 0x7f9fd0, g: 0x5b77ac, i: 0xa8c0e0, A: 0xf4e5c3, a: 0xd3bfa4 },
  head: STRAW_HAT,
  headAt: [-1, 0],
  face: { eye: [8, 7], far: [12, 7], mouth: [10, 11] },
  torso: ['....iGGGg..', '...iGGGGg..', '..iGGAGAg..', '..iGGAAAAg.', '..GGGAAAAg.', '..GGAAAAAg.', '..GGAAAAAa.', '..gGAAAAAa.', '..gGAAAAAa.'],
  hem: [['..GGAAAAAa.', '..GGAAAAAa.', '..gGAAAAaa.'], ['..GGAAAAAa.', '..GGAAAAAa.', '..gGAAAAaa.']],
  legs: { thigh: [0x4a4a6c, 0x62648a, 0x7d80a4], shoe: [0x3f6a58, 0x558a6a, 0x7dab80] },
  sleeve: [0x5b77ac, 0x7f9fd0, 0xa8c0e0],
  beat: () => ({ lean: 1, head: [1, 1], mood: 'calm' }),
  near: () => [7.6, 1.4],
  far: () => [8.4, 3],
  front: (b, s) => over(b, s.near[0] - 1, s.near[1] - 2, CAN, { M: 0x9cc4b8, T: 0x5f9f94, m: 0x3f7a78 }),
};

/** 40 wide, 38 tall, on the last row. */
export const gardener = (): Bitmap => {
  const b = new Bitmap(40, 38);
  b.blit(person(GARDENER, { kind: 'idle', n: 0 }), 14 - FW / 2, 37 - SOLE);
  for (const [x, y] of [[29, 13], [31, 16], [30, 19], [32, 22]] as const) b.vline(x, y, 2, 0xbfe0ea);
  return b;
};

const shrubbery = (b: Bitmap, x: number, y: number, r: number): void => {
  b.oval(x, y, r, r * 0.8, 0x47705a).oval(x - 1, y - 2, r * 0.6, r * 0.35, 0x608a66);
};

/** The white fluted tower among its trees. */
const tower = (): Bitmap => {
  const b = new Bitmap(230, 168);
  const cx = 116;
  const T = [0xa39ab4, 0xc6b9c0, 0xeadcca, 0xf8ecd8] as const;
  // Shaft: a little slimmer at the top, ten flutes.
  for (let y = 22; y < 112; y++) {
    const half = 9 + (y > 104 ? 2 : 0) + (y < 60 ? 0 : 1);
    for (let x = -half; x < half; x++) {
      const u = (x + half) / (2 * half);
      const lit = u < 0.12 ? 2 : u < 0.46 ? 3 : u < 0.72 ? 2 : u < 0.9 ? 1 : 0;
      b.px(cx + x, y, (x + 40) % 4 === 3 ? mix(T[lit]!, T[0], 0.4) : T[lit]!);
    }
  }
  // Arcade and the open crown.
  b.rect(cx - 10, 20, 20, 3, T[2]).hline(cx - 10, 20, 20, T[3]).hline(cx - 10, 23, 20, T[0]);
  for (const x of [-7, -3, 1, 5]) b.rect(cx + x, 26, 2, 8, 0x6f6c92).px(cx + x, 25, 0x8f88a6);
  b.hline(cx - 9, 36, 18, T[0]);
  b.rect(cx - 7, 11, 14, 9, T[2]).rect(cx - 7, 11, 4, 9, T[3]).rect(cx + 4, 11, 3, 9, T[1]).hline(cx - 7, 11, 14, T[3]);
  for (const x of [-5, -1, 3]) b.rect(cx + x, 13, 2, 6, 0x6f6c92);
  b.rect(cx - 5, 8, 10, 3, T[1]).hline(cx - 5, 8, 10, T[3]);
  // Its hill, thick with pines and a few roofs.
  for (let x = 0; x < b.w; x++) {
    const top = 98 + Math.round(70 * (Math.abs(x - cx) / 116) ** 1.7);
    b.vline(x, top, b.h - top, LEAF[1]);
  }
  const wood = [0x3e6054, 0x47705a, 0x547c5e] as const;
  for (let k = 0; k < 90; k++) {
    const x = (k * 47) % 226;
    const top = 98 + 70 * (Math.abs(x - cx) / 116) ** 1.7;
    const y = top + 6 + ((k * 31) % 60);
    if (y > 172) continue;
    const r = 5 + (k % 4);
    const c = wood[k % 3]!;
    b.oval(x, y, r, r * 0.8, c).oval(x - 1, y - 2, r * 0.6, r * 0.35, mix(c, LEAF[3], 0.45));
  }
  for (const [x, y, w, c] of [[66, 134, 12, 0xecc9a4], [80, 130, 10, 0xe0a898], [146, 132, 12, 0xd8d0c0], [160, 140, 14, 0xf0d8a4], [40, 152, 13, 0xb8c4d8], [184, 154, 12, 0xe4b4a4]] as const) {
    b.rect(x, y, w, 13, c).hline(x, y, w, WHITE[4]).vline(x + w - 1, y + 1, 12, mix(c, C.navy, 0.2));
    for (const dx of [2, w - 5]) b.rect(x + dx, y + 4, 2, 4, 0x7a86a4);
  }
  return b;
};

/** Back gardens and roofs below the next block, for the deepest gaps between two houses. Repeats every 96 pixels. */
const slope = (): Bitmap => {
  const b = new Bitmap(96, 100);
  b.rect(0, 8, 96, 92, LEAF[1]);
  const roofs = [0xd9a08c, 0xe6c79c, 0xa9b8c8, 0xc8b4c8, 0xb4c4a4] as const;
  for (let r = 0; r < 4; r++) {
    for (let k = 0; k < 8; k++) shrubbery(b, ((k * 12 + r * 5) % 96) + 3, 13 + r * 24 + ((k * 7) % 5), 8);
    for (let k = 0; k < 3; k++) {
      const x = (k * 32 + r * 13 + 4) % 78;
      const y = 14 + r * 24 + ((k * 5) % 7);
      const c = roofs[(k + r * 2) % 5]!;
      b.rect(x, y, 17, 20, c).hline(x, y, 17, mix(c, C.paper, 0.55)).vline(x + 16, y + 1, 19, mix(c, C.navy, 0.2));
      for (const dx of [3, 10]) b.rect(x + dx, y + 5, 3, 5, 0x7a86a4);
    }
  }
  return b;
};

/** The last piece of it, in front of the bridge: the gardens break off in rocks, and the water begins. */
const shore = (): Bitmap => {
  const land = slope();
  const b = new Bitmap(land.w, land.h);
  for (let y = 8; y < b.h; y++) {
    const edge = Math.round(88 - (y - 8) * 0.66 + Math.sin(y * 0.41) * 2 + Math.sin(y * 0.15 + 2) * 4);
    const rock = 7 + Math.round(3 * Math.sin(y * 0.23));
    for (let x = 0; x < edge - rock; x++) b.px(x, y, land.get(x, y));
    for (let x = edge - rock; x < edge; x++) b.px(x, y, x > edge - 3 ? 0x7d6a78 : (x + y * 2) % 9 < 3 ? 0xc9a58c : 0xa9877c);
    if (y % 7 < 4) b.rect(edge, y, 2, 1, 0xf6ecdc);
  }
  return b;
};

export const drawLife = (atlas: Atlas): void => {
  atlas.add('rh-tower', tower());
  atlas.add('rh-slope', slope());
  atlas.add('rh-shore', shore());
};

/** The postcard: a cable car on top of the street, painted houses, the bay with its island. */
export const card = (b: Bitmap): void => {
  b.rect(0, 0, 50, 5, 0x9db4d0).rect(0, 5, 50, 4, 0xd9bcc0).rect(0, 9, 50, 5, 0xf6c9a0);
  b.oval(20, 8, 3, 3, 0xfff0c8);
  b.poly([[8, 14], [15, 11], [21, 13], [30, 10], [42, 14]], 0x9d9cb6);
  // The bay, the island with its lighthouse, a sail.
  b.rect(0, 13, 50, 9, 0x6c9fc6).hline(0, 13, 50, 0xb9d8e0).hline(17, 18, 3, 0xdcebe4).hline(29, 19, 4, 0xdcebe4);
  b.rect(26, 14, 8, 2, 0x7f8a78).rect(28, 12, 4, 2, 0xfff0dc).vline(33, 11, 3, 0xfff0dc);
  b.rect(19, 15, 1, 3, 0xfffaf0).rect(20, 16, 1, 2, 0xfffaf0).hline(18, 18, 4, 0xc9584c);
  // The street falls away to it, between gardens.
  b.rect(10, 22, 30, 10, LEAF[2]);
  b.poly([[13, 32], [22, 20], [28, 20], [37, 32]], 0x6a6e84).line(20, 31, 24, 21, 0x454b64).line(30, 31, 26, 21, 0x454b64);
  const wall = (x: number, y: number, w: number, c: Ramp, lit: boolean): void => {
    b.rect(x, y, w, 32 - y, lit ? c[2] : mix(c[2], c[1], 0.4)).hline(x, y, w, WHITE[4]).hline(x, y + 1, w, WHITE[2]).hline(x, y + 2, w, c[1]);
    const n = w > 8 ? 4 : 2;
    const dx = (w - n) >> 1;
    for (let yy = y + 5; yy < 26; yy += 7) b.rect(x + dx - 1, yy - 1, n + 2, 6, WHITE[3]).rect(x + dx, yy, n, 4, 0x4d6484).rect(x + dx, yy, 1, 2, 0x8bb1c3);
  };
  wall(10, 11, 6, paint(0x9dbb8a), false);
  wall(0, 3, 10, paint(0xeba394), false);
  wall(34, 9, 6, paint(0x86b0d2), true);
  wall(40, 1, 10, paint(0xf0c66e), true);
  b.rect(3, 26, 4, 6, 0x3a5a86).rect(43, 26, 4, 6, 0x2f6a72);
  // The cable car, just over the top.
  b.hline(20, 18, 10, 0xc4ccd0).rect(19, 19, 12, 2, 0xf8e8c4).rect(20, 21, 10, 3, 0x7a3a40);
  for (const [x, w] of [[21, 2], [24, 2], [27, 2]] as const) b.rect(x, 21, w, 3, 0xa8d0e0);
  b.rect(19, 24, 12, 4, 0xc24c44).hline(19, 24, 12, 0xf0c968).rect(24, 25, 2, 2, 0xfff0c0).hline(19, 28, 12, 0x7a3440).rect(20, 29, 2, 1, C.navy).rect(28, 29, 2, 1, C.navy);
};

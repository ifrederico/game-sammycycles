import { Bitmap } from '../../Bitmap.ts';
import { AMBER, DEEP, FAIR, HONEY, INK, ROSY, UMBER, limb, type Skin, type Tone } from '../../Figure.ts';
import { C, R, type Ramp } from '../../Palette.ts';

/** People who ride on something: three quarters as tall as those on the pavement, because they have to fit under a roof. */
export interface Rider {
  readonly skin: Skin;
  readonly hair: number;
  readonly coat: Ramp;
  readonly legs: Ramp;
  readonly hat?: 'cap' | 'brim' | 'long';
  readonly hatColor?: number;
}

const JEANS: Ramp = [0x1d2747, 0x2c3a63, 0x41548a, 0x5f76ab, 0x93a9cf];
const CHINOS: Ramp = [0x6d5648, 0x9b7d5f, 0xc4a57c, 0xdcc39c, 0xf0dfbf];

export const RIDERS: Readonly<Record<string, Rider>> = {
  sun: { skin: FAIR, hair: 0x8a4a2e, coat: R.taxi, legs: JEANS, hat: 'long' },
  mint: { skin: UMBER, hair: 0x2a2233, coat: R.mint, legs: CHINOS },
  rose: { skin: HONEY, hair: 0x33263a, coat: R.pink, legs: JEANS, hat: 'long' },
  sky: { skin: AMBER, hair: 0x3a2a30, coat: R.cyan, legs: CHINOS, hat: 'cap', hatColor: C.cream },
  straw: { skin: ROSY, hair: 0xc78a4a, coat: R.cream, legs: JEANS, hat: 'brim', hatColor: 0xe2b566 },
  grip: { skin: DEEP, hair: 0x241d2c, coat: [0x1b2442, 0x26345c, 0x38497a, 0x5268a0, 0x8b9cc8], legs: JEANS, hat: 'cap', hatColor: 0x26345c },
};

const HEAD = [
  '..hhhh...',
  '.hhhhhh..',
  'hhhhSSSS.',
  'hhSSSSSS.',
  'hsSSkSSk.',
  '.sSSkSSk.',
  '.sSSSSSl.',
  '..sSmmS..',
  '...sss...',
] as const;

export const head = (b: Bitmap, x: number, y: number, r: Rider): void => {
  const k = r.skin;
  b.art(x, y, HEAD, { h: r.hair, S: k.S, s: k.s, l: k.b, k: INK, m: k.m });
  if (r.hat === 'long') b.art(x - 1, y + 2, ['.hh', 'hhh', 'hhh', 'hhh', 'hhh', 'hhh', '.hh', '.hh'], { h: r.hair });
  if (r.hat === 'cap') b.hline(x + 1, y - 1, 6, r.hatColor!).rect(x, y, 8, 2, r.hatColor!).hline(x + 5, y + 2, 5, r.hatColor!);
  if (r.hat === 'brim') b.hline(x + 2, y - 2, 5, r.hatColor!).rect(x + 1, y - 1, 7, 2, r.hatColor!).hline(x + 1, y + 1, 7, C.red).hline(x - 1, y + 2, 11, r.hatColor!);
};

const tones = (t: Ramp): Tone => [t[1], t[2], t[3]];

/** Draws one person on a sheet of their own, gives them their outline and sets them down with the feet at (x, y). */
const place = (b: Bitmap, x: number, y: number, draw: (f: Bitmap) => void): void => {
  const f = new Bitmap(50, 40);
  draw(f);
  f.outline(INK);
  b.blit(f, x - 25, y - 38);
};

/** Standing on the running board with a hand on the pole at `pole` pixels from the feet. `out`: where the free hand is, from the shoulder. */
export const hanger = (b: Bitmap, x: number, y: number, r: Rider, pole: number, lean: number, out?: readonly [number, number]): void =>
  place(b, x, y, (f) => {
    const t = tones(r.coat);
    const l = tones(r.legs);
    const hip = 25 + lean * 0.4;
    limb(f, hip - 1.5, 28, 23.5, 36, 1.9, 1.5, l);
    limb(f, hip + 1.8, 28, 27.5, 36, 1.9, 1.5, l);
    f.hline(22, 37, 4, C.paper).hline(26, 37, 4, C.paper);
    const top = 25 + lean;
    limb(f, hip, 26, top, 21, 3.6, 3.6, t);
    // The arm that holds on goes up behind the head.
    limb(f, top + Math.sign(pole) * 2.5, 20, 25 + pole, 13, 1.4, 1.2, t);
    f.rect(Math.round(24 + pole), 11, 2, 3, r.skin.S);
    head(f, Math.round(top) - 4, 9, r);
    if (out) {
      limb(f, top + 2.5, 20.5, top + 2.5 + out[0], 20.5 + out[1], 1.5, 1.2, t, 0, INK);
      f.rect(Math.round(top + 2 + out[0]), Math.round(19 + out[1]), 3, 3, r.skin.S);
    }
  });

/** On the bench, facing the houses across the street, which is us. */
export const sitting = (b: Bitmap, x: number, y: number, r: Rider, sway = 0): void =>
  place(b, x, y, (f) => {
    f.rect(21, 22, 9, 8, r.coat[2]).vline(21, 23, 7, r.coat[3]).vline(29, 23, 7, r.coat[1]).hline(22, 21, 7, r.coat[3]);
    f.rect(21, 29, 4, 3, r.legs[3]).rect(26, 29, 4, 3, r.legs[2]);
    f.rect(21, 32, 3, 5, r.legs[2]).rect(27, 32, 3, 5, r.legs[1]);
    f.hline(20, 37, 4, C.paper).hline(27, 37, 4, C.paper);
    // A hand on each knee.
    f.rect(20, 28, 2, 2, r.skin.S).rect(29, 28, 2, 2, r.skin.S);
    head(f, 21 + sway, 13, r);
  });

/** Upper half of somebody behind a panel, both hands on a lever in front of them. */
export const driver = (b: Bitmap, x: number, y: number, r: Rider, pull = 0): void =>
  place(b, x, y, (f) => {
    const t = tones(r.coat);
    f.rect(21, 20, 8, 17, r.coat[2]).vline(21, 21, 16, r.coat[3]).vline(28, 21, 16, r.coat[1]).hline(22, 19, 6, r.coat[3]);
    head(f, 21, 11, r);
    limb(f, 26, 23, 33 + pull, 24, 1.5, 1.2, t, 0, INK);
    f.rect(33 + pull, 22, 2, 3, r.skin.S);
  });

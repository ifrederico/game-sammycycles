import type { Atlas } from '../../Atlas.ts';
import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { AMBER, FAIR, INK, UMBER, type Skin } from '../../Figure.ts';
import { TINY, paintText, textWidth } from '../../Font.ts';
import { R, ramp, type Ramp } from '../../Palette.ts';
import { TAU } from '../../../utils/Math.ts';
import { chance, crown } from './Brush.ts';

/** What stands at the far side of the road. All of it is low, soft and without an outline, except for people and animals. */

const STRAW = [0xa5733c, 0xcb9445, 0xe2b255, 0xf4d888] as const;
const GREEN = [0x6d7a4c, 0x93985a, 0xb9b76e] as const;

/** Bends in the wind: 0 upright, 2 far over. Every blade is a curve from its root to its ear. */
const BLOWN = 3;

const blades = (b: Bitmap, x: number, n: number, tall: number, spread: number, wind: number, salt: number, tones: readonly number[] = STRAW): void => {
  for (let i = 0; i < n; i++) {
    const root = x + (chance(i, salt + 1) - 0.5) * spread;
    // Highest in the middle: a tussock and not a broom.
    const h = tall * (0.5 + 0.5 * chance(i, salt)) * (1 - 0.55 * Math.abs((root - x) / (spread / 2)) ** 1.6);
    const lean = (chance(i, salt + 2) - 0.4) * 5 + wind * (2.4 + h * 0.1);
    const c = Math.floor(chance(i, salt + 3) * tones.length);
    for (let j = 0; j < h; j++) {
      const t = j / h;
      b.px(root + lean * t * t, b.h - 1 - j, tones[Math.min(tones.length - 1, t > 0.72 ? c + 1 : c)]!);
    }
    // Wild oats nod.
    if (i % 3 === 0) b.px(root + lean + 1, b.h - Math.round(h), tones[tones.length - 1]!);
  }
};

const tufts = (atlas: Atlas): void => {
  for (const [k, w, h, n] of [[0, 34, 13, 40], [1, 24, 9, 26], [2, 48, 16, 62]] as const) {
    for (let f = 0; f < BLOWN; f++) {
      const b = new Bitmap(w + 12, h);
      blades(b, w / 2, n, h - 1, w - 6, f, 10 + k * 9);
      atlas.add(`tp-tuft-${k}-${f}`, b, w >> 1, h);
    }
  }
};

const flowers = (atlas: Atlas): void => {
  for (let f = 0; f < BLOWN; f++) {
    // Poppies: open orange cups on thin stems over feathery green.
    const p = new Bitmap(40, 13);
    blades(p, 18, 16, 6, 28, f * 0.4, 70, GREEN);
    for (let i = 0; i < 8; i++) {
      const h = 5 + Math.floor(chance(i, 71) * 5);
      const x = Math.round(4 + i * 3.8 + chance(i, 72) * 2 + f * h * 0.12);
      p.px(x, 13 - h + 2, GREEN[0]);
      p.px(x, 13 - h + 3, GREEN[1]);
      p.rect(x - 1, 13 - h, 3, 2, 0xf5882e);
      p.px(x - 1, 13 - h, 0xffb850);
      p.px(x + 1, 13 - h + 1, 0xd8601f);
    }
    atlas.add(`tp-poppy-${f}`, p, 18, 13);
    // Lupins: violet candles, paler at the tip.
    const l = new Bitmap(38, 18);
    blades(l, 17, 18, 7, 26, f * 0.4, 80, GREEN);
    for (let i = 0; i < 6; i++) {
      const h = 11 + Math.floor(chance(i, 81) * 6);
      for (let j = 0; j < h; j++) {
        const x = Math.round(5 + i * 4.8 + f * (j / h) ** 2 * 2.4);
        const y = 17 - j;
        if (j < 4) l.px(x, y, GREEN[0]);
        else if (j > h - 3) l.px(x, y, 0xc3b3ee);
        else l.hline(x - 1, y, 3, j % 2 ? 0x6d62b8 : 0x8f82d6).rect(x - 1, y, 1, 1, 0xb2a4ea);
      }
    }
    atlas.add(`tp-lupin-${f}`, l, 17, 18);
  }
  const s = new Bitmap(44, 20);
  for (const [x, y, r] of [[10, 13, 7], [22, 9, 9], [34, 13, 7], [16, 15, 6], [28, 16, 6]] as const) crown(s, x, y, r, r * 0.85, [0x55614a, 0x748055, 0x9da56a]);
  atlas.add('tp-brush', s);
};

/** One field of a split-rail fence, bleached by the sun. Fields stand post to post. */
const fence = (): Bitmap => {
  const b = new Bitmap(36, 20);
  const w = ramp(0xa88b74);
  for (const y of [6, 13]) {
    b.rect(0, y, 36, 1, w[4]).rect(0, y + 1, 36, 1, w[2]).rect(0, y + 2, 36, 1, w[1]);
    b.hline(9, y + 1, 7, w[3]);
  }
  b.rect(2, 2, 4, 18, w[2]).rect(2, 2, 1, 18, w[4]).rect(5, 2, 1, 18, w[1]).rect(2, 1, 4, 1, w[4]);
  return b;
};

/** The low wall of the lookout: flat stones without mortar and a pale cope. */
const wall = (): Bitmap => {
  const b = new Bitmap(96, 17);
  const s = [0xb99c86, 0xc9ae92, 0xa68a7c, 0xd6bd9c] as const;
  b.rect(0, 3, 96, 14, 0x84706e);
  for (let row = 0; row < 3; row++) {
    let x = row === 1 ? -5 : 0;
    for (let i = 0; x < 96; i++) {
      const w = 8 + Math.floor(chance(i, 90 + row) * 8);
      const c = s[Math.floor(chance(i, 95 + row) * 4)]!;
      const y = 4 + row * 4 + (row > 1 ? 1 : 0);
      b.rect(x, y, w - 1, 3 + (row > 1 ? 1 : 0), c).rect(x, y, w - 1, 1, mix(c, 0xfff0d0, 0.4));
      x += w;
    }
  }
  b.rect(0, 0, 96, 3, 0xe3cdaa).rect(0, 0, 96, 1, 0xfbeccb).rect(0, 3, 96, 1, 0x6f5d64);
  for (const x of [22, 47, 73]) b.rect(x, 0, 1, 3, 0xb39c88);
  return b;
};

/** A coin telescope on its pillar, turned to the city. Seen from the side: from behind its two eyepieces make a skull on a stick. */
const telescope = (): Bitmap => {
  const b = new Bitmap(30, 32);
  const m = ramp(0x5f8fa6);
  const p = ramp(0x7f95a2);
  b.rect(13, 14, 4, 16, p[1]).rect(13, 14, 1, 16, p[3]).rect(16, 14, 1, 16, p[0]);
  b.rect(11, 29, 8, 3, p[1]).rect(11, 29, 8, 1, p[3]);
  // The fork it turns in.
  b.rect(11, 10, 8, 4, p[1]).rect(11, 10, 8, 1, p[3]);
  // The barrel climbs a little towards its wide end, in three steps.
  for (const [x, y, w, h] of [[2, 7, 4, 4], [6, 4, 8, 8], [14, 3, 8, 8], [22, 1, 5, 10]] as const) {
    b.rect(x, y, w, h, m[2]).rect(x, y, w, 2, m[4]).rect(x, y + 2, w, 1, m[3]).rect(x, y + h - 2, w, 2, m[1]);
  }
  b.rect(1, 6, 2, 6, m[0]).rect(12, 4, 2, 8, 0xf0c45c).rect(12, 10, 2, 2, 0xc08a3c).rect(27, 1, 1, 10, m[0]).rect(26, 3, 1, 6, 0xd9f0f2);
  // Where the coin goes.
  b.rect(14, 17, 2, 3, 0xf0c45c);
  return b;
};

/** Which way to the peaks: two boards on a post. */
const signpost = (): Bitmap => {
  const words = ['SUMMIT', 'VIEW'] as const;
  const b = new Bitmap(textWidth(TINY, words[0]) + 12, 40);
  const w = ramp(0x9a7458);
  const c = b.w >> 1;
  b.rect(c - 1, 0, 3, 40, w[1]).rect(c - 1, 0, 1, 40, w[3]);
  words.forEach((word, i) => {
    const wide = textWidth(TINY, word) + 7;
    const x = i ? c - wide + 5 : c - 9;
    const l = Math.max(0, Math.min(x, b.w - wide));
    const y = 4 + i * 12;
    b.rect(l, y, wide, 9, R.wood[1]).rect(l, y, wide, 1, R.wood[3]).rect(l, y + 8, wide, 1, R.wood[0]);
    // One end is cut to a point.
    const tip = i ? l : l + wide - 1;
    for (const q of [0, 1, 7, 8]) b.clearPx(tip, y + q);
    b.clearPx(tip + (i ? 1 : -1), y);
    b.clearPx(tip + (i ? 1 : -1), y + 8);
    paintText(b, l + 4 - (i ? 0 : 1), y + 2, word, 0xfdeccb, TINY);
  });
  return b;
};

// ------------------------------------------------------------------------------------------ people who look at the view

interface Back {
  skin: Skin;
  hair: Ramp;
  coat: Ramp;
  legs: Ramp;
  /** Long hair, a woolly hat, or neither. */
  head: 'long' | 'hat' | 'short';
}

const headBehind = (b: Bitmap, x: number, y: number, p: Back): void => {
  b.oval(x, y, 5.5, 5.5, p.hair[2]).oval(x - 1.5, y - 1.5, 3, 3, p.hair[3]);
  b.rect(x - 2, y + 4, 4, 3, p.skin.s);
  if (p.head === 'long') b.rect(x - 5, y + 1, 10, 8, p.hair[2]).rect(x - 5, y + 1, 2, 7, p.hair[3]).rect(x + 3, y + 2, 2, 7, p.hair[1]).rect(x, y - 4, 1, 5, p.hair[1]).rect(x - 2, y + 4, 1, 4, p.hair[1]).rect(x + 1, y + 3, 1, 5, p.hair[1]);
  else b.rect(x - 6, y + 1, 1, 1, p.skin.S).rect(x + 5, y + 1, 1, 1, p.skin.s);
  if (p.head === 'hat') b.rect(x - 5, y - 5, 10, 5, R.taxi[2]).rect(x - 6, y - 1, 12, 2, R.taxi[1]).rect(x - 4, y - 5, 4, 3, R.taxi[3]).rect(x - 1, y - 7, 2, 2, R.taxi[4]);
};

/** Somebody seen from behind; `pose` 0 stands with hands in pockets, 1 and 2 hold up a camera. */
const gazer = (p: Back, pose: number): Bitmap => {
  const b = new Bitmap(24, 38);
  const c = 12;
  b.rect(c - 4, 26, 3, 9, p.legs[2]).rect(c + 1, 26, 3, 9, p.legs[1]).rect(c - 5, 35, 4, 2, 0xe8d8c4).rect(c + 1, 35, 4, 2, 0xc9b7ae);
  b.rect(c - 5, 15, 10, 12, p.coat[2]).rect(c - 5, 15, 3, 12, p.coat[3]).rect(c + 3, 15, 2, 12, p.coat[1]).rect(c - 5, 26, 10, 1, p.coat[1]);
  if (pose === 0) b.rect(c - 7, 16, 2, 9, p.coat[3]).rect(c + 5, 16, 2, 9, p.coat[1]);
  headBehind(b, c, 9, p);
  if (pose > 0) {
    const y = pose === 2 ? 0 : 1;
    b.line(c - 6, 18, c - 8, 10 + y, p.coat[3]).line(c - 7, 18, c - 9, 10 + y, p.coat[2]);
    b.line(c + 5, 18, c + 8, 10 + y, p.coat[1]).line(c + 6, 18, c + 9, 10 + y, p.coat[1]);
    b.rect(c - 9, 7 + y, 2, 3, p.skin.S).rect(c + 7, 7 + y, 2, 3, p.skin.s);
    b.rect(c - 7, 4 + y, 14, 7, 0x3a4562).rect(c - 6, 5 + y, 12, 5, 0xffd79a, MAT.glow).rect(c - 6, 8 + y, 12, 2, 0xc98d7c, MAT.glow).rect(c + 1, 6 + y, 1, 1, 0xfff6dc, MAT.glow);
  }
  return b.outline(INK);
};

const ANNA: Back = { skin: FAIR, hair: ramp(0x7a4038), coat: ramp(0x4f9c98), legs: ramp(0x4c5a80), head: 'long' };
const BEN: Back = { skin: UMBER, hair: ramp(0x3a2d3a), coat: ramp(0xd9854c), legs: ramp(0x596080), head: 'hat' };
const CLEO: Back = { skin: AMBER, hair: ramp(0x2f2b40), coat: ramp(0xd98aa0), legs: ramp(0x6b5a78), head: 'short' };

/** Two on a bench with their backs to the road. Her head sinks onto his shoulder. */
const couple = (near: boolean): Bitmap => {
  const b = new Bitmap(46, 32);
  for (const [x, p] of [[17, BEN], [29, { ...ANNA, coat: ramp(0xc9c08c) }]] as const) {
    b.rect(x - 6, 13, 12, 14, p.coat[2]).rect(x - 6, 13, 3, 14, p.coat[3]).rect(x + 4, 13, 2, 14, p.coat[1]);
  }
  headBehind(b, near ? 26 : 28, near ? 9 : 8, ANNA);
  headBehind(b, 17, 8, { ...BEN, head: 'short' });
  // His arm lies around her.
  b.rect(20, 14, 15, 3, BEN.coat[2]).rect(20, 14, 15, 1, BEN.coat[3]).rect(34, 14, 2, 3, BEN.skin.S);
  b.outline(INK);
  const w = ramp(0xa5744f);
  for (const y of [18, 22]) b.rect(2, y, 42, 3, w[2]).rect(2, y, 42, 1, w[4]).rect(2, y + 2, 42, 1, w[1]);
  b.rect(1, 26, 44, 2, w[1]);
  for (const x of [5, 38]) b.rect(x, 17, 3, 15, 0x5d5f74).rect(x, 17, 1, 15, 0x8d8fa0);
  return b;
};

// ------------------------------------------------------------------------------------------ animals, and a car far away

/** Pictures of one round of the hawk. */
export const HEADINGS = 24;
/** Half of what a hawk's picture is wide. */
const SPAN = 17;
/** Where the feathers at the end of a wing point, in radians from straight out, and how long they are. */
const FINGERS = [[0.52, 8.2], [0.16, 9.2], [-0.2, 8.6], [-0.56, 7]] as const;
/** One spot of a red-tailed hawk as one sees it from below: `u` towards the beak, `v` out along a wing. Nothing where there is no bird. */
const plumage = (u: number, v: number): number | null => {
  if (Math.hypot(u - 8.2, v) < 2.1) return u > 9.2 && v < 0.9 ? 0xf6be38 : 0x6d4434;
  if (Math.abs(u) < 7.5 && v < 2.2 - Math.abs(u) * 0.1) return u > 3.5 ? 0x8f5c43 : 0xf3dcb8;
  if (u <= -4.5 && u > -12) return v < 1.6 + (-4.5 - u) * 0.42 ? (u < -10.6 ? 0x5f3a30 : 0xd0643c) : null;
  // The wing: bent forward at the wrist, and at its end four feathers spread like fingers.
  const lead = v < 7 ? 3.4 + v * 0.36 : 5.9 - (v - 7) * 0.45;
  const trail = v < 7 ? -4.4 : -4.4 + (v - 7) * 0.9;
  if (v > 10) {
    for (const [way, long] of FINGERS) {
      const [out, off] = [(v - 7.5) * Math.cos(way) + (u - 1.2) * Math.sin(way), (u - 1.2) * Math.cos(way) - (v - 7.5) * Math.sin(way)];
      if (out < long && Math.abs(off) < 0.85) return 0x4c302d;
    }
    if (v > 11) return null;
  }
  if (u > lead || u < trail) return null;
  return u > lead - 1.7 ? 0x4c302d : u > trail + 3 ? 0xc58f62 : u > trail + 1.2 ? 0xf3dcb8 : 0x6d4434;
};

/** The hawk on its round, seen from the road far below it: `turn` of a full circle, counted from flying to the right. */
const hawk = (turn: number): Bitmap => {
  const [c, s] = [Math.cos(turn * TAU), Math.sin(turn * TAU)];
  const b = new Bitmap(SPAN * 2 + 1, SPAN * 2 + 1);
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      const seen = new Map<number, number>();
      for (let k = 0; k < 16; k++) {
        // It leans into the round, and so one never sees it quite flat.
        const [dx, dy] = [x - SPAN + (k % 4) / 4 - 0.375, (SPAN - y + (k >> 2) / 4 - 0.375) / 0.72];
        const rgb = plumage(dx * c + dy * s, Math.abs(dy * c - dx * s));
        if (rgb !== null) seen.set(rgb, (seen.get(rgb) ?? 0) + 1);
      }
      let [most, all, best] = [0, 0, 0];
      for (const [rgb, n] of seen) {
        all += n;
        if (n > most) [most, best] = [n, rgb];
      }
      if (all >= 8) b.px(x, y, best);
    }
  }
  return b;
};

const COYOTE_KEY = { d: 0x77543f, m: 0xb08358, l: 0xd9b27c, c: 0xf6e3bc, k: INK, e: 0xf6be38 } as const;
/** Sits on the ridge and looks after him; an ear twitches. */
const COYOTE = [
  [
    '..........d..d..',
    '.........dmddm..',
    '.........dmmmm..',
    '.........mmemkm.',
    '........dmmmmccc',
    '.......dmmmmcck.',
    '......dmmmmcc...',
    '.....dmmmmlcc...',
    '....dmmmmllcc...',
    '...dmmmmlllc....',
    '...dmmmmmllc....',
    '..dmmmmmmlmc....',
    'd.dmmmmmdlml....',
    'dddmmmmmdlml....',
    '.ddmmmmddlml....',
    '..ddddddcccc....',
  ],
  [
    '.............d..',
    '.........ddddm..',
    '.........dmmmm..',
    '.........mmemkm.',
    '........dmmmmccc',
    '.......dmmmmcck.',
    '......dmmmmcc...',
    '.....dmmmmlcc...',
    '....dmmmmllcc...',
    '...dmmmmlllc....',
    '...dmmmmmllc....',
    '..dmmmmmmlmc....',
    '..dmmmmmdlml....',
    'dddmmmmmdlml....',
    'dddmmmmddlml....',
    '..ddddddcccc....',
  ],
] as const;

export const drawVerge = (atlas: Atlas): void => {
  tufts(atlas);
  flowers(atlas);
  atlas.add('tp-fence', fence(), 0);
  atlas.add('tp-wall', wall());
  atlas.add('tp-telescope', telescope());
  atlas.add('tp-signpost', signpost());
  atlas.add('tp-anna-0', gazer(ANNA, 1));
  atlas.add('tp-anna-1', gazer(ANNA, 2));
  atlas.add('tp-ben', gazer(BEN, 0));
  atlas.add('tp-cleo', gazer(CLEO, 0));
  atlas.add('tp-couple-0', couple(false));
  atlas.add('tp-couple-1', couple(true));
  for (let i = 0; i < HEADINGS; i++) atlas.add(`tp-hawk-${i}`, hawk(i / HEADINGS), SPAN, SPAN);
  COYOTE.forEach((rows, i) => atlas.add(`tp-coyote-${i}`, new Bitmap(16, 16).art(0, 0, rows, COYOTE_KEY)));
  // Seven pixels of car: a roof, a lit flank, and the light it throws ahead.
  const car = new Bitmap(13, 5).rect(1, 0, 4, 2, 0xe9dcc8).rect(0, 2, 7, 2, 0xc9685a).rect(0, 2, 7, 1, 0xe99a80).rect(2, 1, 2, 1, 0x66708c);
  car.rect(7, 2, 1, 1, 0xfffbe0, MAT.glow).rect(8, 2, 3, 1, 0xffeeb0, MAT.glow).rect(9, 3, 4, 1, 0xf6d98e, MAT.glow).rect(0, 2, 1, 1, 0xf2543c, MAT.glow).rect(1, 4, 1, 1, INK).rect(5, 4, 1, 1, INK);
  atlas.add('tp-car', car, 3, 5);
};

import { mix } from '../../Bitmap.ts';
import { INK, skinTone, tone, type Rows, type Skin, type Tone } from '../../Figure.ts';
import { ramp } from '../../Palette.ts';
import { ears, faceOn, noggin, spotX, spotZ, type Touch } from './Globe.ts';
import type { Pen } from './Pen.ts';
import type { Bike, Build, Clothes, Pose, Rig } from './Rig.ts';

/** What several riders have in common: cloth, a head with hair on it, a bicycle and a build to start from. */
export const cloth = (n: number): Tone => tone(ramp(n));
export const WHITE: Tone = [0xaab4cc, 0xe8ecf5, 0xffffff];
export const DARK: Tone = [0x1c2440, 0x2f395e, 0x4a567e];
export const CHROME: Tone = [0x5b6787, 0x98a3bf, 0xdde3ee];

export const RX = 11.2;
export const RY = 11.6;

/** The middle of the head, on a whole pixel, so that a face never shimmers. */
export const headX = (r: Rig): number => Math.floor(r.skull.X) + 0.5;
export const headY = (r: Rig): number => Math.floor(r.skull.Y) + 0.5;

/**
 * Skin for the ride-out, dark to light. All of them have the same distance between shade, middle and light, and enough light in the darkest one for an
 * eye, a brow and a smile to be read on it in the blue hour.
 */
export const DUSK: Skin = { S: 0x965f44, s: 0x6f4438, l: 0xbf855d, b: 0xb0593f, m: 0x3f2126 };
export const COCOA: Skin = { S: 0xa86c49, s: 0x7d4b39, l: 0xcb9063, b: 0xc0654a, m: 0x4c2829 };
export const TAN: Skin = { S: 0xcb8f60, s: 0x9c6646, l: 0xe8b382, b: 0xd2735a, m: 0x69383a };
export const GOLD: Skin = { S: 0xe5ad7c, s: 0xb97e58, l: 0xf8cf9f, b: 0xe28a68, m: 0x7e4539 };
export const PEACH: Skin = { S: 0xf4c49c, s: 0xcf9474, l: 0xffe0bd, b: 0xee9680, m: 0x8c4a44 };
/** Skin for a face: its shaded side stays light enough for an eye to be seen on it. */
export const faceTone = (k: Skin): Tone => [mix(k.s, k.S, 0.45), k.S, k.l];

/**
 * A head with hair on it, left in the hand. `line`: how far down the back of the head the hair grows. `top`: where the forehead ends. `jaw`: see `noggin`.
 * Between hair and skin there is always a line in the darkest shade of the hair. Without `hair` it is only the face and the nape: the hair is there already.
 */
export const skull = (r: Rig, p: Pose, k: Skin, hair: Tone | null, low = 0, line = -0.78, top = 0.6, touch?: Touch, jaw = 0.62): void => {
  const x = headX(r);
  const y = headY(r);
  const flesh = faceTone(k);
  const edge: Tone | null = hair && [hair[0], hair[0], hair[0]];
  const seen = Math.cos(p.turn) < -0.5;
  r.nape(flesh);
  ears(r.pen, x, y, RX, p.turn, flesh, false, touch?.ring);
  // The hair comes to a point in the nape. A straight edge there looks like a mask over a face.
  noggin(r.pen, x, y, RX, RY, p.turn, (f, s, u) => {
    if (seen && u < -0.16) return flesh;
    if (f > 0.24 && u < top) return flesh;
    if (f > 0.14 && u < top + 0.08 && u > -0.12) return edge;
    return (f > -0.12 && u < -0.1) || u < line + Math.abs(s) * 0.45 ? flesh : hair;
  }, jaw);
  ears(r.pen, x, y, RX, p.turn, flesh, true, touch?.ring);
  faceOn(r.pen, x, y, RX, RY, p.turn, p.mood, k, low, touch);
};

/** Where curls catch the light. */
const CURL: Rows = ['.44..', '4..4.', '...4.', '.....'];
/**
 * Curly hair standing round a head: an outline of small curls, light on its upper left, and curls all over it. Left in the hand. `flat`: how much of the
 * lower half is left out, 0 = none. The same curls every time, so that nothing swarms when he moves.
 */
export const curls = (pen: Pen, cx: number, cy: number, rx: number, ry: number, t: Tone, flat = 0): void => {
  const X = Math.floor(cx);
  const Y = Math.floor(cy);
  for (let j = -Math.ceil(ry) - 2; j <= ry * (1 - flat); j++) {
    for (let i = -Math.ceil(rx) - 2; i <= rx + 2; i++) {
      const a = i / rx;
      const b = j / ry;
      const w = Math.atan2(b, a);
      const d = Math.hypot(a, b) - 0.045 * Math.sin(w * 11 + 1);
      if (d > 1) continue;
      const lit = -0.55 * a - 0.75 * b;
      const row = Math.floor((j + 40) / 4);
      const on = CURL[(j + 40) % 4]![(i + 40 + (row & 1 ? 3 : 0)) % 5] === '4' && d < 0.93;
      const n = (lit > 0.42 ? 2 : lit < -0.28 ? 0 : 1) + (on ? 1 : 0) - (lit > 0.42 ? 1 : 0);
      pen.dot(X + i, Y + j, t[Math.min(2, n)]!);
    }
  }
};

/** A loc from `a` over `b` to `c`: a rope of hair with a twist in it, thinner towards its end, and a cuff on it if `cuff` is not -1. */
export const loc = (pen: Pen, ax: number, ay: number, bx: number, by: number, cx: number, cy: number, r: number, t: Tone, cuff = -1): void => {
  const n = Math.max(4, Math.ceil(Math.hypot(bx - ax, by - ay) + Math.hypot(cx - bx, cy - by)));
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = (1 - u) * (1 - u) * ax + 2 * u * (1 - u) * bx + u * u * cx;
    const y = (1 - u) * (1 - u) * ay + 2 * u * (1 - u) * by + u * u * cy;
    const q = r * (1 - u * 0.25);
    pen.ball(x, y, q, q, i % 4 === 3 ? [t[0], t[0], t[1]] : i % 4 === 1 ? [t[0], t[1], t[2]] : [t[0], t[1], t[1]], 0.35, -0.45);
  }
  pen.lay(INK);
  if (cuff < 0) return;
  const x = Math.floor(cx);
  const y = Math.floor(cy);
  for (let j = 0; j < 2; j++) for (let i = -1; i < 2; i++) pen.dot(x + i, y + j - 1, i < 0 ? 0xffe9a0 : i ? mix(cuff, INK, 0.3) : cuff);
  pen.lay(-1);
};

/** A braid, thick at its root: three strands over each other, light on their left. `dx`, `dy`: where each knot sits from the last one, `curl`: how much that changes. */
export const braid = (pen: Pen, x: number, y: number, dx: number, dy: number, curl: number, n: number, t: Tone, tie: Tone, r = 3): void => {
  for (let k = 0; k < n; k++) {
    const q = r - k * 0.12;
    pen.ball(x, y, q, q, t, 0.4, -0.5);
    // One strand lies over the other: a V, and a glint on its left half.
    const X = Math.floor(x);
    const Y = Math.floor(y);
    pen.on(X, Y + 2, t[0]);
    pen.on(X - 1, Y + 1, t[0]);
    pen.on(X + 1, Y + 1, t[0]);
    pen.on(X - 2, Y, t[2]);
    pen.on(X - 1, Y - 1, t[2]);
    x += dx + curl * k;
    y += dy;
  }
  pen.lay();
  const X = Math.floor(x - dx * 0.4);
  const Y = Math.floor(y - dy * 0.4);
  for (let i = -2; i < 3; i++) for (let j = 0; j < 2; j++) pen.dot(X + i, Y + j - 1, tie[i < 0 ? 2 : i > 1 ? 0 : 1]);
  pen.ball(X + 0.5 + dx * 0.4, Y + 1.5 + Math.sign(dy) * 1.5, 1.9, 1.9, t);
  pen.lay();
};

/** Something hanging from the head in pieces: a braid, a lock. `lon` is measured from the middle of the back of the head. */
export const behind = (lon: number, p: Pose): number => -spotZ(lon, p.turn);
export const aside = (lon: number, p: Pose): number => -spotX(lon, p.turn);

export const wear = (o: Partial<Clothes> & Pick<Clothes, 'sleeve' | 'trousers' | 'shoe'>, skin: Skin): Clothes => ({
  shin: o.trousers, sock: WHITE, tab: o.shoe[0], sole: 0xf4e5c3, fore: o.sleeve, hand: skinTone(skin), ...o,
});

export const CITY_BIKE: Omit<Bike, 'paint' | 'rim'> = {
  r: 15, h: 3, base: 50, seat: [28, 14], bb: [15.2, 22], head: [35, 40], crown: [28, 42], grip: [16, 43, 37], crank: 6.2, tread: 8, bars: CHROME, tape: 0x39446e, wheels: 'spoke',
};
export const ADULT: Build = {
  hips: 4.8, hipR: 5.6, back: 19, shoulders: 8.4, shoulderR: 4.8, waistR: 4.8, arm: 12.5, armR: [4.3, 3.8, 3], leg: 15, legR: [5, 4.1, 3.1], neck: 15.5,
};

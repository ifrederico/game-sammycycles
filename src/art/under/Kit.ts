/** What every room under San Francisco is made of: walls that catch the light of one lamp, furniture, and small people with a face. */
import { BAYER4, Bitmap, MAT, mix } from '../Bitmap.ts';
import { C, R, type Ramp } from '../Palette.ts';

export const DARK = 0x10172c;
export const LAMP = 0xffdf9a;
export const SKIN = [0xf0b98f, 0xb87552, 0x7d4c3a, 0xdca070] as const;

export type Paint = (b: Bitmap, f: number) => void;
export type Draw = (f: number) => Bitmap;

type Hair = 'short' | 'long' | 'bun' | 'afro' | 'bald';
type Hat = 'cap' | 'sailor' | 'chef' | 'beanie' | 'brim';

export interface Folk {
  skin?: number;
  top: number;
  /** A second colour across the shirt. */
  stripes?: number;
  legs?: number;
  hair?: number;
  style?: Hair;
  beard?: number;
  hat?: Hat;
  hatColour?: number;
  apron?: number;
  /** A wrestler's mask covers the whole head. */
  mask?: number;
  sits?: boolean;
  /** Looks to the left. Hands stay where they are: forward is always positive. */
  left?: boolean;
  asleep?: boolean;
  hands?: readonly (readonly [forward: number, up: number])[];
}

export const HEAD = [
  '..HHHHH..',
  '.HHHHHHH.',
  'HHHHHHSS.',
  'HHHSSSSSS',
  'HHSSKSSKS',
  'HHSSKSSKS',
  '.sSbSSSSS',
  '.sSSSSmS.',
  '..sSSSS..',
  '...sss...',
];
// Skin shows through the holes, so there are ordinary eyes in it and not two white discs.
const MASK = [
  '..HHWHH..',
  '.HHHWHHH.',
  'HHHHWHHH.',
  'HHWWWHWWH',
  'HHWSKWSKW',
  'HHHSKHSKH',
  '.HHHHHHHH',
  '.hHWSmSW.',
  '..hHHHH..',
  '...sss...',
];
const HX = 24;
const HY = 40;

/** Somebody 26 pixels tall. (x, y) is the floor between the feet. */
export const folk = (b: Bitmap, x: number, y: number, g: Folk): void => {
  const p = new Bitmap(HX * 2 + 1, HY + 4);
  const skin = SKIN[g.skin ?? 0]!;
  const legs = g.legs ?? R.slate[1];
  const low = mix(legs, DARK, 0.35);
  const hair = g.hair ?? 0x4a3038;
  const [sun, shade] = g.left ? [HX + 3, HX - 4] : [HX - 4, HX + 2];
  let foot = HY;
  if (g.sits) {
    p.rect(HX - 3, HY - 9, 10, 4, legs);
    p.hline(HX - 3, HY - 6, 9, low);
    p.rect(HX + 5, HY - 7, 3, 7, low);
    p.rect(HX + 5, HY - 1, 5, 1, DARK);
    foot -= 1;
  } else {
    p.rect(HX - 4, HY - 7, 3, 7, legs);
    p.rect(HX + 1, HY - 7, 3, 7, low);
    p.rect(HX - 4, HY - 8, 8, 2, legs);
    p.rect(HX - 4, HY - 1, 4, 1, DARK);
    p.rect(HX + 1, HY - 1, 4, 1, DARK);
  }
  const chest = foot - 17;
  p.rect(HX - 4, chest, 8, 10, g.top);
  if (g.stripes !== undefined) for (let j = 1; j < 10; j += 2) p.hline(HX - 4, chest + j, 8, g.stripes);
  p.vline(sun, chest + 1, 8, mix(g.top, C.cream, 0.32));
  p.rect(shade, chest + 1, 2, 9, mix(g.top, DARK, 0.34));
  p.clearPx(HX - 4, chest);
  p.clearPx(HX + 3, chest);
  if (g.apron !== undefined) {
    p.rect(HX - 2, chest + 3, 6, 10, g.apron);
    p.vline(HX, chest, 3, g.apron);
  }
  const top = chest - 9;
  if (g.style === 'afro') p.oval(HX, top + 3, 6.6, 5.6, hair);
  if (g.style === 'bun') p.oval(HX - 4, top, 2.6, 2.6, hair);
  const bald = g.style === 'bald';
  const key = {
    H: g.mask ?? (bald ? skin : hair), h: mix(g.mask ?? hair, DARK, 0.3), S: skin, s: mix(skin, DARK, 0.26), K: DARK, W: C.paper,
    b: mix(skin, C.red, 0.3), m: mix(skin, 0x6a2030, 0.6),
  };
  p.art(HX - 4, top, g.mask === undefined ? HEAD : MASK, key);
  if (g.asleep) for (const i of [0, 3]) {
    p.px(HX + i, top + 4, skin);
    p.px(HX + i, top + 5, mix(skin, DARK, 0.6));
  }
  if (bald) p.rect(HX - 4, top + 4, 2, 3, hair);
  if (g.style === 'long') {
    p.rect(HX - 5, top + 2, 3, 10, hair);
    p.vline(HX - 5, top + 3, 9, mix(hair, C.cream, 0.18));
  }
  if (g.beard !== undefined) {
    p.rect(HX - 2, top + 6, 6, 3, g.beard);
    p.rect(HX - 1, top + 9, 4, 1, g.beard);
    p.hline(HX + 1, top + 7, 2, mix(g.beard, DARK, 0.5));
  }
  const hat = g.hatColour ?? C.paper;
  const rim = mix(hat, DARK, 0.28);
  if (g.hat === 'cap') {
    p.rect(HX - 4, top - 1, 8, 3, hat);
    p.hline(HX - 3, top - 2, 6, mix(hat, C.cream, 0.3));
    p.hline(HX - 4, top + 2, 10, rim);
  } else if (g.hat === 'sailor') {
    p.rect(HX - 4, top - 1, 9, 3, hat);
    p.hline(HX - 3, top - 2, 7, hat);
    p.hline(HX - 4, top + 1, 9, rim);
  } else if (g.hat === 'chef') {
    p.rect(HX - 4, top - 5, 9, 4, hat);
    p.rect(HX - 3, top - 2, 7, 4, hat);
    p.hline(HX - 3, top + 1, 7, rim);
  } else if (g.hat === 'beanie') {
    p.rect(HX - 4, top, 9, 3, hat);
    p.rect(HX - 3, top - 2, 7, 2, hat);
    p.hline(HX - 4, top + 2, 9, rim);
  } else if (g.hat === 'brim') {
    p.rect(HX - 3, top - 3, 7, 5, hat);
    p.hline(HX - 3, top, 7, rim);
    p.hline(HX - 6, top + 2, 13, hat);
  }
  const sleeve = mix(g.top, C.cream, 0.14);
  for (const [i, [hx, up]] of (g.hands ?? [[4, 9], [-5, 9]]).entries()) {
    const c = i ? mix(g.top, DARK, 0.26) : sleeve;
    const from = hx < 0 ? HX - 4 : HX + 2;
    const hy = foot - up;
    p.line(from, chest + 2, HX + hx, hy, c);
    p.line(from + 1, chest + 2, HX + hx + 1, hy, c);
    p.line(from, chest + 3, HX + hx, hy + 1, c);
    p.rect(HX + hx, hy - 1, 2, 3, g.mask === undefined ? skin : g.mask);
  }
  b.blit(p, x - HX, y - HY, g.left);
};

/** An oil lamp or a bulb on its wire. `reach` was already painted into the wall by `room`. */
export const lamp = (b: Bitmap, x: number, y: number, shade: number = R.teal[1]): void => {
  for (let j = y - 3; j >= 0 && b.get(x, j) !== DARK; j--) b.px(x, j, DARK);
  b.poly([[x - 1, y - 3], [x + 2, y - 3], [x + 5, y + 1], [x - 4, y + 1]], shade);
  b.hline(x - 1, y - 3, 2, mix(shade, C.cream, 0.4));
  b.rect(x - 1, y + 1, 3, 2, LAMP, MAT.glow);
};

export interface Shell {
  w: number;
  h: number;
  wall: number;
  floor: number;
  rim: 'brick' | 'timber' | 'rock' | 'steel';
  tint: Ramp;
  /** Where the light comes from, and how far it goes. */
  light: readonly [x: number, y: number, reach: number];
  glow?: number;
  /** Boards or tiles on the wall. */
  lining?: 'boards' | 'tiles';
}

const wobble = (a: number): number => Math.sin(a * 7) * 0.7 + Math.sin(a * 17 + 2) * 0.7 + Math.sin(a * 31 + 1) * 0.35;

/** How thick the shell is at a pixel: below 0 outside, below 1 inside the wall of the room. */
const depth = (s: Shell, x: number, y: number): number => {
  const half = s.w / 2;
  const u = Math.abs(x + 0.5 - half) / half;
  if (s.rim === 'rock') {
    // A hollow in the rock: nothing about it is straight.
    const v = (y - s.h * 0.56) / (s.h * 0.56);
    const e = u ** 3.4 + Math.abs(v) ** (v > 0 ? 9 : 2.6);
    return (1 - e) * 15 + 0.7 + wobble(Math.atan2(y - s.h * 0.56, (x - half) * 0.5));
  }
  const arch = s.rim === 'brick' ? 9 : s.rim === 'steel' ? 5 : 0;
  return Math.min(y - Math.round(arch * u ** 2.6), x, s.w - 1 - x, s.h - 1 - y + 2);
};

/** A room seen from the side, two pictures of it. The floor inside is row `h - 5`. */
export const room = (s: Shell, paint: Paint): Draw => (f) => {
  const b = new Bitmap(s.w, s.h);
  const [lx, ly, reach] = s.light;
  const glow = s.glow ?? LAMP;
  const steps = [mix(s.wall, DARK, 0.3), mix(s.wall, DARK, 0.12), mix(s.wall, glow, 0.03), mix(s.wall, glow, 0.1), mix(s.wall, glow, 0.17), mix(s.wall, glow, 0.25)] as const;
  const low = [mix(s.tint[1], DARK, 0.42), mix(s.tint[1], DARK, 0.24), mix(s.tint[2], DARK, 0.2)] as const;
  const F = s.h - 5;
  for (let x = 0; x < s.w; x++) for (let y = 0; y < s.h; y++) {
    const d = depth(s, x, y);
    if (d < 0) continue;
    if (d < 4) {
      let c: number = low[1];
      if (s.rim === 'brick') {
        const side = Math.min(x, s.w - 1 - x) < 4 && y > 9;
        const joint = side ? (y + (x < s.w / 2 ? 0 : 2)) % 4 === 0 : x % 6 === 0;
        c = joint ? low[0] : d < 1 ? low[2] : low[1];
      } else if (s.rim === 'timber') c = d < 1 ? low[2] : d >= 3 ? low[0] : (y < 4 ? (x * 7) % 37 === 0 : (y * 5) % 23 === 0) ? low[0] : low[1];
      else if (s.rim === 'steel') c = d < 1 ? low[2] : d >= 3 ? low[0] : Math.floor(d) === 1 && (x + y) % 7 === 0 ? s.tint[3] : low[1];
      else c = d < 1.2 ? low[1] : d < 2.6 && y < F ? low[2] : low[0];
      b.px(x, y, c);
    } else if (y >= F) b.px(x, y, y === F ? mix(s.floor, C.cream, Math.abs(x - lx) < reach ? 0.36 : 0.18) : mix(s.floor, DARK, (y - F) * 0.12));
    else if (d < 5) b.px(x, y, DARK);
    else {
      const far = Math.hypot((x - lx) * 0.82, (y - ly) * (y < ly ? 1.5 : 1)) / reach;
      const v = Math.max(0, Math.min(5, Math.floor((1.2 - far) * 4.4 + (BAYER4[(y & 3) * 4 + (x & 3)]! / 16) * 0.8 + 0.6)));
      let c = steps[v]!;
      if (s.lining === 'boards' && x % 9 === 4) c = mix(c, DARK, 0.28);
      else if (s.lining === 'tiles' && (y % 5 === 0 || (x + (Math.floor(y / 5) & 1) * 4) % 9 === 0)) c = mix(c, DARK, 0.2);
      b.px(x, y, c);
    }
  }
  paint(b, f);
  return b;
};

export const shelf = (b: Bitmap, x: number, y: number, w: number, colours: readonly number[], tall = 5): void => {
  for (let i = 0; i * 3 < w - 2; i++) {
    const h = tall - ((i * 7) % 3);
    b.rect(x + 1 + i * 3, y - h, 2, h, colours[(i * i + (i >> 1) + y) % colours.length]!);
  }
  board(b, x, y, w);
};

export const board = (b: Bitmap, x: number, y: number, w: number): void => {
  b.hline(x, y, w, R.wood[2]);
  b.hline(x, y + 1, w, R.wood[0]);
};

export const barrel = (b: Bitmap, x: number, y: number, w = 12, h = 13, wood: Ramp = R.wood): void => {
  b.rect(x + 1, y - h, w - 2, h, wood[2]);
  b.rect(x, y - h + 3, w, h - 6, wood[2]);
  b.vline(x + 2, y - h + 1, h - 2, wood[3]);
  b.rect(x + w - 3, y - h + 1, 2, h - 2, wood[1]);
  for (const j of [2, h - 4]) b.hline(x + 1, y - h + j, w - 2, R.steel[1]);
};

/** The same, lying down, seen from its end. */
export const cask = (b: Bitmap, x: number, y: number, r: number): void => {
  b.oval(x, y, r, r, R.wood[0]);
  b.oval(x, y, r - 0.8, r - 0.8, R.steel[1]);
  b.oval(x, y, r - 1.8, r - 1.8, R.wood[2]);
  for (let i = -1; i <= 1; i++) b.vline(x + i * 3, y - r + 4, r * 2 - 7, R.wood[1]);
  b.hline(x - r + 4, y - 3, r * 2 - 8, R.wood[3]);
};

export const crate = (b: Bitmap, x: number, y: number, w: number, h: number): void => {
  b.rect(x, y - h, w, h, R.wood[2]);
  b.frame(x, y - h, w, h, R.wood[1]);
  b.line(x + 1, y - 2, x + w - 2, y - h + 1, R.wood[1]);
  b.hline(x, y - h, w, R.wood[3]);
};

export const table = (b: Bitmap, x: number, y: number, w: number, foot: number, wood: Ramp = R.wood): void => {
  b.rect(x + 2, y, 2, foot - y, wood[1]);
  b.rect(x + w - 4, y, 2, foot - y, wood[0]);
  b.hline(x, y, w, wood[4]);
  b.hline(x, y + 1, w, wood[2]);
  b.hline(x + 1, y + 2, w - 2, wood[0]);
};

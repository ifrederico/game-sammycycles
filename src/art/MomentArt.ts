/** The big things that happen once in a neighborhood: see src/world/Moments.ts. */
import type { Atlas } from './Atlas.ts';
import { Bitmap, MAT, mix } from './Bitmap.ts';
import { C, R, type Ramp } from './Palette.ts';

/** Yellow that turns to amber in the shade instead of olive. */
const GOLD: Ramp = [0x9a5f3a, 0xd6943a, ...(R.taxi.slice(2) as [number, number, number])];

/** A big balloon, painted by `(u, v)`: -1..1 across the cloth, 0..1 from top to mouth. */
const balloon = (paint: (u: number, v: number) => Ramp): Bitmap => {
  const b = new Bitmap(58, 86);
  const cx = 29;
  for (let y = 0; y < 62; y++) {
    const half = y < 30 ? 28.5 * Math.sqrt(Math.max(0, 1 - ((y + 0.5 - 29) / 29.4) ** 2)) : 28.5 * Math.cos(((y - 30) / 32) * 1.3) ** 0.85;
    for (let x = Math.ceil(cx - half - 0.5); x + 0.5 < cx + half; x++) {
      const across = (x + 0.5 - cx) / half;
      const u = Math.asin(Math.max(-1, Math.min(1, across))) / (Math.PI / 2);
      const c = paint(u, y / 61);
      const shade = across * 0.75 + (y / 61 - 0.35) * 0.8;
      const d = (x + y) & 1 ? 0.05 : -0.05;
      b.px(x, y, shade + d < -0.62 ? c[4] : shade + d < -0.36 ? c[3] : shade + d > 0.62 ? c[1] : c[2]);
      // Seams of the cloth.
      if (Math.abs((((u + 1) * 5) % 1) - 0.5) > 0.47 && Math.abs(u) < 0.95) b.px(x, y, mix(b.get(x, y), C.navy, 0.14));
    }
  }
  b.rect(23, 62, 13, 2, R.wood[1]);
  for (const [x0, x1] of [[23, 25], [35, 33]] as const) b.line(x0, 64, x1, 74, R.wood[1]);
  b.rect(27, 65, 5, 3, C.taxi, MAT.glow);
  b.rect(28, 67, 3, 3, C.paper, MAT.glow);
  b.rect(24, 74, 11, 10, R.wood[2]);
  b.hline(23, 74, 13, R.wood[4]);
  b.rect(32, 75, 3, 9, R.wood[1]);
  for (const y of [77, 80]) b.hline(24, y, 11, R.wood[1]);
  b.rect(26, 70, 3, 4, R.peach[2]);
  b.rect(26, 69, 3, 2, R.brown[1]);
  b.rect(31, 71, 3, 3, R.brown[2]);
  b.rect(31, 70, 3, 1, C.red);
  return b;
};

const zigzag = (u: number, v: number): Ramp => {
  const z = v * 7 + Math.abs(((u + 1) * 5) % 2 - 1) * 1.2;
  return [R.red, GOLD, R.cream, R.teal][Math.floor(z) % 4]!;
};

/** Head of the parade dragon, nose to the right. */
const dragonHead = (f: number): Bitmap => {
  const b = new Bitmap(70, 58);
  const red = R.red;
  const gold = GOLD;
  // Mane.
  for (const [x, y, r] of [[14, 34, 10], [12, 24, 9], [18, 15, 9], [20, 43, 9], [28, 11, 8]] as const) b.oval(x, y, r, r, gold[1]);
  for (const [x, y, r] of [[13, 33, 8], [12, 23, 7], [18, 14, 7], [20, 42, 7], [28, 10, 6]] as const) b.oval(x, y, r, r, gold[2]);
  for (const [x, y] of [[9, 29], [9, 20], [15, 11], [16, 39]] as const) b.oval(x, y, 3, 3, gold[4]);
  // Horns.
  b.poly([[26, 14], [18, 1], [22, 0], [33, 12]], R.cream[2]);
  b.poly([[37, 13], [35, 0], [39, 0], [43, 13]], R.cream[3]);
  // Skull and snout.
  b.oval(31, 26, 15, 15, red[2]);
  b.oval(27, 20, 9, 7, red[3]);
  b.rect(38, 21, 23, 13, red[2]);
  b.oval(59, 26, 6, 7, red[2]);
  b.rect(38, 21, 20, 2, red[3]);
  b.oval(59, 20, 5, 3, red[3]);
  b.rect(59, 21, 3, 2, C.navy);
  // Mouth, open and shut.
  const drop = f ? 4 : 8;
  b.poly([[32, 36], [62, 34], [58, 38 + drop], [36, 42 + drop]], R.red[0]);
  b.poly([[40, 38], [57, 37], [54, 37 + drop], [42, 39 + drop]], C.pink);
  b.rect(30, 34, 35, 3, gold[2]);
  b.hline(30, 34, 35, gold[4]);
  for (let x = 38; x < 62; x += 5) b.rect(x, 37, 3, 3, C.paper);
  b.poly([[30, 40 + drop], [58, 37 + drop], [56, 42 + drop], [36, 46 + drop]], gold[2]);
  b.line(31, 41 + drop, 57, 38 + drop, gold[4]);
  for (const [x, y] of [[34, 45], [40, 45], [46, 44]] as const) b.poly([[x - 3, y + drop], [x + 3, y + drop], [x - 1, y + 7]], C.paper);
  // Eye under a green brow, whiskers, forehead mirror.
  b.oval(42, 18, 6, 6, C.paper);
  b.oval(44, 18, 3, 3.6, C.navy);
  b.rect(44, 16, 1, 2, C.paper);
  b.poly([[34, 13], [48, 9], [50, 12], [37, 16]], C.mint);
  b.oval(29, 17, 3, 3, C.cyan);
  b.px(28, 15, C.paper);
  b.oval(29, 31, 4, 4, C.pink);
  return b;
};

const dragonBody = (i: number): Bitmap => {
  const b = new Bitmap(26, 34);
  const c = i ? R.terracotta : R.red;
  b.poly([[7, 9], [12, 0], [18, 9]], C.taxi);
  b.line(12, 1, 9, 8, R.taxi[4]);
  b.oval(13, 18, 12.5, 11.5, c[2]);
  b.oval(11, 13, 8, 5, c[3]);
  for (let y = 12; y < 26; y += 4) for (let x = 4 + ((y >> 2) & 1) * 3; x < 23; x += 6) {
    b.hline(x, y + 1, 3, c[1]);
    b.px(x, y, c[1]);
    b.px(x + 3, y, c[1]);
  }
  for (let x = 3; x < 23; x++) {
    const y = 18 + Math.round(10.6 * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - 13) / 12.5) ** 2)));
    b.rect(x, y - 3, 1, 4, x % 4 < 2 ? C.taxi : C.paper);
    if (x % 4 === 1) b.rect(x, y + 1, 2, 3, i ? C.cyan : C.taxi);
  }
  return b;
};

const dragonTail = (): Bitmap => {
  const b = new Bitmap(40, 30);
  b.poly([[40, 7], [40, 25], [14, 19], [14, 14]], R.red[2]);
  b.line(39, 8, 15, 14, R.red[3]);
  for (const [y, c] of [[2, C.taxi], [10, C.mint], [19, C.taxi], [27, C.pink]] as const) {
    b.poly([[20, 14], [20, 19], [2, y + 1], [0, y - 1]], c);
  }
  return b;
};

/** Somebody under the dragon, holding the pole with both hands: on both feet, and with a knee up. */
const dancer = (shirt: Ramp, step: number): Bitmap => {
  const b = new Bitmap(18, 30);
  b.art(1, 1, [
    '....HHHHHH....',
    '...HHHHHHHH...',
    '..HRRRRRRRRR..',
    '..RHHSSSSSSS..',
    '.R.HSSKSSSKS..',
    '...HSSKSSSKS..',
    '...SSSSSSSSSS.',
    '....SSSWWWS...',
    '.....SSSSS....',
    '...YYYYYYY....',
    '..YYyYYYYYYSS.',
    '..YyyYYYYYSSSS',
    '..YyyyYYYSSSS.',
    '...yYYYYYYYSS.',
    '...yYYYYYY....',
    '...RRRRRRR....',
    '...rGGGGGG....',
    ...(step ? ['...rRRRRRRRR..', '...rRRR.RRRRR.', '...rRRR..RRRR.', '...GGGG..GGG..', '....SS...SS...', '....SS..KKKK..', '....SS........', '...KKKK.......']
      : ['...rRRRRRRR...', '..rRRRRRRRRR..', '..rRRR..RRRR..', '..rRRR..RRRR..', '..GGGG..GGGG..', '...SS....SS...', '...SS....SS...', '..KKKK...KKKK.']),
  ], { H: 0x2a1f2c, R: C.red, r: R.red[1], S: 0xf0b98f, K: C.navy, W: C.paper, Y: shirt[3], y: shirt[1], G: C.taxi });
  return b.outline(0x141a30);
};

export const drawMoments = (atlas: Atlas): void => {
  for (const f of [0, 1]) for (const [i, shirt] of [R.taxi, R.teal].entries()) atlas.add(`parade-dancer-${i}-${f}`, dancer(shirt, f));
  atlas.add('big-balloon-0', balloon(zigzag));
  atlas.add('big-balloon-1', balloon((u) => [R.cyan, R.cream, R.pink][Math.floor((u + 1) * 5) % 3]!));
  atlas.add('big-balloon-2', balloon((u, v) => (v > 0.4 && v < 0.58 ? R.cream : Math.floor((u + 1) * 5) & 1 ? R.plum : GOLD)));
  for (const f of [0, 1]) atlas.add(`parade-head-${f}`, dragonHead(f), 14, 30);
  for (const i of [0, 1]) atlas.add(`parade-body-${i}`, dragonBody(i), 13, 18);
  atlas.add('parade-tail', dragonTail(), 38, 16);
};

import { TAU } from '../../../utils/Math.ts';
import type { Atlas } from '../../Atlas.ts';
import { Bitmap, mix } from '../../Bitmap.ts';
import { family, limb, INK, type Tone } from '../../Figure.ts';
import { TINY, paintText } from '../../Font.ts';
import { C, R, ramp } from '../../Palette.ts';
import { LEAVES } from './Brush.ts';

/** Who spends the morning here. People on the lawns are half as tall as those by the road and wear no outline. */

const dye = (c: number): Tone => [mix(c, C.navy, 0.3), c, mix(c, C.paper, 0.25)];

interface Mini {
  skin: number;
  hair: number;
  top: number;
  legs: number;
}

const FOLK = {
  ana: { skin: 0xe3a877, hair: 0x4a2f38, top: 0xf0b83c, legs: 0x4a5f94 },
  ben: { skin: 0x8a5a44, hair: 0x2c2434, top: 0x58c0c4, legs: 0xf0e4cc },
  cleo: { skin: 0xf5c9a2, hair: 0xd98a3d, top: 0xe878a0, legs: 0x5c4a80 },
  dov: { skin: 0xc98a5c, hair: 0xe8e0d8, top: 0xf4ead4, legs: 0x7a8c5c },
  eli: { skin: 0xa0674a, hair: 0x3a2a34, top: 0xe07848, legs: 0x5a6a88 },
} as const satisfies Record<string, Mini>;

type At = readonly [x: number, y: number];

/** Somebody 24 pixels tall. Hands and feet are given from the middle of the hips; `lean` moves the shoulders. */
const mini = (b: Bitmap, x: number, hip: number, who: Mini, lean: number, hands: readonly [At, At], feet: readonly [At, At], skates = -1): void => {
  const sx = x + lean;
  const sy = hip - 7;
  const leg = dye(who.legs);
  const skin = dye(who.skin);
  feet.forEach(([fx, fy], i) => {
    const t: Tone = i ? leg : [leg[0], leg[0], leg[0]];
    limb(b, x, hip, x + fx * 0.5 + 0.8, hip + fy * 0.5, 1.7, 1.4, t);
    limb(b, x + fx * 0.5 + 0.8, hip + fy * 0.5, x + fx, hip + fy, 1.4, 1.2, t);
    const [px, py] = [Math.round(x + fx - 1), Math.round(hip + fy)];
    b.rect(px, py, 4, 2, skates < 0 ? 0x5a4a58 : C.paper);
    if (skates >= 0) for (const w of [0, 3]) b.px(px + w, py + 2, skates);
  });
  const [far, near] = hands;
  limb(b, sx, sy + 1, x + far[0], hip + far[1], 1.3, 1.1, [skin[0], skin[0], skin[0]]);
  limb(b, x, hip, sx, sy, 2.4, 3, dye(who.top));
  limb(b, sx, sy + 1, x + near[0], hip + near[1], 1.4, 1.1, skin);
  const hx = Math.round(sx + lean * 0.4);
  b.oval(hx, sy - 5, 3.6, 3.8, who.skin).oval(hx - 0.5, sy - 7, 3.8, 2.6, who.hair).rect(hx - 4, sy - 7, 2, 5, who.hair);
  b.px(hx + 2, sy - 5, INK);
};

// ------------------------------------------------------------------------------------------------ on the lawns

/** Three on roller skates, and a loudspeaker on wheels in the middle. */
const skaters = (n: number): Bitmap => {
  const b = new Bitmap(104, 38);
  const a = (n / 6) * TAU;
  const s = Math.sin(a);
  const c = Math.cos(a);
  b.oval(52, 36, 50, 2, 0xc9c4b4);
  const beat = n % 3 === 0 ? 1 : 0;
  b.rect(45, 15, 14, 20, 0x3c4460).rect(45, 15, 14, 1, 0x6c7694).rect(57, 16, 2, 19, 0x2a3048).oval(51, 28, 4.6 + beat * 0.5, 4.6 + beat * 0.5, 0x8c94ac).oval(51, 28, 2.2, 2.2, 0x2a3048).oval(51, 20, 2.6, 2.6, 0x8c94ac);
  b.rect(46, 35, 3, 2, INK).rect(55, 35, 3, 2, INK).rect(44, 12, 16, 3, C.taxi);
  // One glides on one leg, one lets the arms swing, one turns on the spot.
  mini(b, 20 + s * 5, 24, FOLK.ana, 2, [[-8, -9], [9, -8 - c]], [[-9 - s, 2 - Math.abs(c)], [2, 8]], C.red);
  mini(b, 73, 24 - beat, FOLK.ben, s * 2, [[-6 - s * 3, -12 - c * 2], [6 - s * 3, -12 + c * 2]], [[-3 - c, 8 + beat], [3 + c, 8 + beat]], C.taxi);
  mini(b, 92 - s * 3, 24, FOLK.cleo, -s, [[-8 * c, -6], [8 * c, -9]], [[-2 * c, 8], [4 * c, 6]], C.cyan);
  return b;
};

/** They sit in a half circle; every hand has its own beat. */
const drummers = (n: number): Bitmap => {
  const b = new Bitmap(112, 34);
  const who = [FOLK.eli, FOLK.dov, FOLK.cleo, FOLK.ben] as const;
  who.forEach((f, i) => {
    const x = 12 + i * 20;
    const y = 24 + (i === 0 || i === 3 ? 1 : -1);
    const up = (n + i) % 4;
    mini(b, x, y, f, 1, [[8, up === 0 ? -9 : -4], [6, up === 2 ? -10 : -4]], [[6, 5], [9, 6]]);
    const d = ramp([0xb4603c, 0x4f8f94, 0xd9a548, 0x8a5a9c][i]!);
    b.poly([[x + 4, y - 3], [x + 13, y - 3], [x + 11, y + 7], [x + 6, y + 7]], d[2]).rect(x + 10, y - 2, 2, 8, d[1]).rect(x + 4, y - 4, 9, 2, C.paper).line(x + 5, y, x + 8, y + 6, d[4]);
  });
  // Somebody cannot sit still.
  const s = Math.sin((n / 4) * TAU);
  mini(b, 99 + s, 23 - (n % 2), FOLK.ana, s * 2, [[-7, -10 + s * 4], [7, -10 - s * 4]], [[-3, 8 + (n % 2)], [3 + s * 2, 8 + (n % 2)]]);
  return b;
};

/** All of them do the same thing, and very slowly. */
const taichi = (n: number): Bitmap => {
  const b = new Bitmap(92, 30);
  const u = 0.5 - 0.5 * Math.cos((n / 8) * TAU);
  [FOLK.dov, FOLK.eli, FOLK.cleo].forEach((f, i) => {
    mini(b, 15 + i * 30, 20 + u * 1.5, { ...f, top: 0x3f7f94, legs: 0xe4d6b8 }, u * 2 - 1, [[-9 + u * 5, -8 + u * 4], [5 + u * 6, -3 - u * 6]], [[-5, 8 - u * 1.5], [5, 8 - u * 1.5]]);
  });
  return b;
};

const picnic = (): Bitmap => {
  const b = new Bitmap(74, 30);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 58 + y; x++) b.px(8 - (y >> 1) + x, 20 + y, ((x + (y >> 1)) >> 2) % 2 === (y >> 1) % 2 ? C.paper : ((y >> 1) % 2 ? 0xe07060 : 0xd85a50));
  mini(b, 17, 21, FOLK.cleo, -1, [[-5, -1], [6, -8]], [[10, 3], [13, 2]]);
  mini(b, 56, 21, FOLK.ben, 1, [[-6, -4], [5, 0]], [[-10, 3], [-13, 2]]);
  b.rect(33, 16, 10, 8, R.wood[2]).hline(33, 16, 10, R.wood[4]).rect(33, 19, 10, 1, R.wood[1]).rect(35, 12, 6, 1, R.wood[1]).vline(34, 13, 3, R.wood[1]).vline(41, 13, 3, R.wood[1]);
  b.rect(46, 23, 5, 2, C.taxi).rect(27, 23, 3, 3, 0x6fae5c).rect(28, 20, 1, 3, 0x8a5a42);
  return b;
};

const kiteFlyer = (): Bitmap => {
  const b = new Bitmap(24, 32);
  mini(b, 10, 22, FOLK.eli, -1.5, [[7, -13], [9, -11]], [[-4, 8], [5, 8]]);
  return b;
};

// ------------------------------------------------------------------------------------------------ animals

const WOOL = ramp(0x6a4634);
const HIDE = ramp(0x94674a);

/** The hump makes it a bison: high shoulders in dark wool, a light and narrow back, and a beard. */
const bison = (head: 0 | 1, flick: 0 | 1): Bitmap => {
  const b = new Bitmap(62, 42);
  for (const [x, y, h, c] of [[13, 28, 12, HIDE[0]], [36, 28, 12, WOOL[0]], [8, 26, 14, HIDE[1]], [31, 28, 12, WOOL[1]]] as const) b.rect(x, y, 4, h, c).rect(x, y + h - 2, 5, 2, 0x2f2430);
  b.oval(16, 20, 13, 9, HIDE[2]).oval(14, 16.5, 9, 4, HIDE[3]).oval(17, 25, 11, 4, HIDE[1]);
  // The back climbs in one long line up to the hump and falls steeply to the neck.
  b.poly([[9, 13], [20, 9], [29, 3], [36, 3], [44, 10], [47, 22], [40, 33], [27, 32], [18, 24]], WOOL[1]).poly([[14, 12], [21, 9], [29, 3], [35, 3], [40, 8], [38, 18], [29, 23], [20, 20]], WOOL[2]);
  b.poly([[17, 11], [29, 4], [34, 4], [35, 8], [27, 12]], WOOL[3]);
  for (const [x, y] of [[24, 18], [30, 21], [36, 16], [33, 11], [27, 14]] as const) b.rect(x, y, 3, 2, WOOL[1]);
  b.oval(36, 27, 9, 7, WOOL[0]);
  const hx = head ? 47 : 49;
  const hy = head ? 20 : 29;
  b.oval(hx - 4, hy - 2, 7, 7.5, WOOL[1]).oval(hx, hy, 6.5, 6.5, WOOL[0]).oval(hx + 3, hy + 3, 4.5, 4, WOOL[1]).oval(hx - 1, hy - 4, 5, 3.4, WOOL[2]);
  b.rect(hx + 5, hy + 3, 3, 3, 0x33262e).px(hx + 2, hy - 1, C.paper);
  b.rect(hx - 4, hy + 5, 5, head ? 7 : 5, WOOL[0]);
  for (const [x, y] of [[-3, -5], [-4, -7], [-3, -9], [-2, -8]] as const) b.rect(hx + x, hy + y, 2, 2, 0xe8dcc4);
  b.line(4, 17, flick ? -1 : 2, flick ? 20 : 27, HIDE[0]).rect(flick ? 0 : 1, flick ? 19 : 26, 3, 5, WOOL[0]);
  return b;
};

/** A field of theirs, behind split rails. */
const rails = (): Bitmap => {
  const b = new Bitmap(120, 20);
  const [deep, dark, mid, high, light] = ramp(0xa08a70);
  for (const [y, sag] of [[5, 1], [11, 0]] as const) {
    for (let x = 0; x < 120; x++) {
      const d = Math.abs((x % 40) - 20) < 9 ? sag : 0;
      b.px(x, y + d, light);
      b.px(x, y + d + 1, mid);
      b.px(x, y + d + 2, dark);
    }
  }
  for (let x = 0; x < 120; x += 40) b.rect(x, 1, 5, 19, high).vline(x, 1, 19, light).rect(x + 3, 1, 2, 19, dark).hline(x, 0, 5, light).hline(x, 19, 5, deep);
  return b;
};

/** As tall as a child, and as still as a post until it has seen a fish. */
const heron = (n: number): Bitmap => {
  const b = new Bitmap(30, 40);
  const [, dark, mid, high] = ramp(0x7f93ac);
  b.vline(12, 28, 11, 0x9a8a58);
  b.vline(16, 28, 11, 0x7c6c4c);
  b.poly([[2, 28], [9, 18], [19, 17], [20, 25], [12, 30]], mid).poly([[2, 28], [9, 18], [14, 18], [10, 26]], high).line(3, 28, 14, 29, dark);
  if (n) {
    limb(b, 18, 19, 23, 18, 1.8, 1.6, [dark, high, C.paper]);
    limb(b, 23, 18, 20, 11, 1.6, 1.3, [dark, high, C.paper]);
  } else {
    limb(b, 18, 19, 21, 13, 1.8, 1.5, [dark, high, C.paper]);
    limb(b, 21, 13, 18, 6, 1.5, 1.3, [dark, high, C.paper]);
  }
  const [hx, hy] = n ? [20, 9] : [18, 3];
  b.rect(hx - 2, hy, 6, 3, C.paper).hline(hx - 5, hy, 6, 0x35405c).px(hx - 6, hy + 1, 0x35405c);
  b.px(hx + 2, hy + 1, INK);
  b.hline(hx + 4, hy + 1, 7, 0xe8a83c).hline(hx + 4, hy + 2, 5, 0xc4822c);
  return b;
};

/** The one place in the sun, and room for exactly four. */
const turtles = (): Bitmap => {
  const b = new Bitmap(64, 18);
  const w = R.wood;
  b.rect(2, 11, 60, 5, w[2]).hline(2, 11, 60, w[4]).rect(2, 14, 60, 2, w[1]).oval(60, 13.5, 3, 3, w[3]).oval(60, 13.5, 1.5, 1.5, w[1]).hline(0, 16, 64, 0xb4d8de).hline(6, 17, 50, 0x3f6f80);
  for (const [x, s] of [[5, 5.5], [19, 4.5], [32, 6], [46, 4]] as const) {
    b.oval(x + s, 11, s, s * 0.95, 0x55744c).oval(x + s - 1, 9.6, s * 0.62, s * 0.5, 0x84a45c);
    b.rect(x, 11, Math.round(s * 2), 2, 0x3c5644).rect(x + Math.round(s * 2) - 1, 5 + (s < 5 ? 2 : 0), 3, 3, 0xa4b45c).rect(x + Math.round(s * 2) - 1, 8, 2, 3, 0x84944c);
    b.px(x + Math.round(s * 2) + 1, 6 + (s < 5 ? 2 : 0), INK);
  }
  return b;
};

// ------------------------------------------------------------------------------------------------ by the road

const FUR: Readonly<Record<string, number>> = { g: 0x8c8794, G: 0xb4aeb4, k: 0x2f2b3c, w: C.paper, e: INK, n: INK, l: 0xffffff, a: 0xd94a44, A: 0xf08a6a };
const MASK = [
  '..kk......kk..',
  '.kGGk....kggk.',
  '.kGGGGGGGgggk.',
  '..GGwwGGwwgg..',
  '.GGkkkGGkkkgg.',
  '.GkklekGklekg.',
  '.wwkkkwwkkkww.',
  '..wwwwnnwwww..',
  '...wwwwwwww...',
] as const;

/** Breakfast is over; what is left of it belongs to him. */
const raccoonBin = (n: number): Bitmap => {
  const b = new Bitmap(34, 42);
  const [deep, dark, mid, high] = ramp(0x55806a);
  const up = [3, 0, 0, 1][n]!;
  const side = [0, -1, -1, 1][n]!;
  b.rect(9, 15 + up, 14, 8, FUR.g!).rect(9, 15 + up, 5, 8, FUR.G!);
  b.art(9 + side, 6 + up, MASK, FUR);
  if (n > 0) b.rect(6, 18, 4, 3, FUR.k!).rect(23, 18, 4, 3, FUR.k!);
  if (n === 2) b.art(21, 13, ['.k.', 'aAa', 'aaa', '.a.'], FUR);
  b.rect(6, 21, 21, 19, mid).rect(6, 21, 5, 19, high).rect(22, 21, 5, 19, dark).rect(4, 20, 25, 3, high).hline(4, 22, 25, dark);
  for (let x = 9; x < 26; x += 4) b.vline(x, 25, 12, dark);
  b.hline(6, 38, 21, deep);
  b.outline(INK);
  return b;
};

/** Where one is, for everybody who has come for the bison and stands among tulips. */
const map = (): Bitmap => {
  const b = new Bitmap(34, 40);
  const w = R.wood;
  for (const x of [4, 26]) b.rect(x, 6, 4, 34, w[2]).vline(x, 6, 34, w[3]).vline(x + 3, 6, 34, w[0]);
  b.poly([[0, 7], [5, 1], [29, 1], [34, 7]], LEAVES.oak[1]).hline(5, 1, 24, LEAVES.oak[3]).hline(0, 6, 34, LEAVES.oak[0]);
  b.rect(3, 9, 28, 20, w[1]).rect(5, 11, 24, 16, 0xe6e2c0).rect(6, 18, 22, 8, 0x9cc07c).rect(9, 20, 6, 3, 0x6cb0c8).rect(18, 21, 3, 3, 0x6cb0c8).line(6, 24, 14, 22, C.paper).line(14, 22, 27, 25, C.paper).rect(23, 20, 2, 2, C.red);
  paintText(b, 11, 12, 'MAP', 0x35574e, TINY);
  return b;
};

const drinking = (): Bitmap => {
  const b = new Bitmap(22, 28);
  const [deep, dark, mid, high, light] = ramp(0xb0a89c);
  b.rect(7, 11, 8, 17, mid).rect(7, 11, 2, 17, high).rect(13, 11, 2, 17, dark).rect(5, 25, 12, 3, high).hline(5, 27, 12, deep);
  b.oval(11, 9, 9, 3.4, high).rect(2, 8, 18, 1, light).oval(11, 8.5, 6.5, 1.8, 0x7fb4c4);
  b.rect(5, 4, 2, 5, R.steel[1]);
  for (const [x, y] of [[7, 3], [8, 2], [9, 2], [10, 2], [11, 3], [12, 4], [13, 6]] as const) b.px(x, y, 0xe0f4f2);
  return b;
};

/** Blue lilies of the Nile, which grow along every path here. */
const lilies = (): Bitmap => {
  const b = new Bitmap(38, 27);
  const g = LEAVES.oak;
  for (let i = 0; i < 17; i++) b.line(19 + (i - 8) * 0.9, 26, 3 + i * 2, 17 + Math.abs(i - 8) * 0.7, g[1 + (i % 3)]!);
  for (const [x, y, r] of [[8, 8, 4.5], [20, 5, 5], [31, 9, 4.5], [14, 14, 3.5]] as const) {
    b.vline(x, y + 3, 24 - y, g[1]);
    b.oval(x, y, r, r * 0.9, 0x6474c4).oval(x - 1, y - 1, r * 0.66, r * 0.55, 0x8c9ce4);
    for (const [dx, dy] of [[-3, 1], [1, -2], [3, 1], [0, 2], [-1, -3]] as const) b.px(x + dx, y + dy, 0xc4ccf4);
  }
  return b;
};

export const drawParkPeople = (atlas: Atlas): void => {
  for (let n = 0; n < 6; n++) atlas.add(`pk-skaters-${n}`, skaters(n));
  for (let n = 0; n < 4; n++) atlas.add(`pk-drums-${n}`, drummers(n));
  for (let n = 0; n < 8; n++) atlas.add(`pk-taichi-${n}`, taichi(n));
  atlas.add('pk-picnic', picnic());
  atlas.add('pk-kiter', kiteFlyer());
  atlas.add('pk-bison-0', bison(0, 0));
  atlas.add('pk-bison-1', bison(0, 1));
  atlas.add('pk-bison-2', bison(1, 0));
  atlas.add('pk-rails', rails());
  for (const n of [0, 1]) atlas.add(`pk-heron-${n}`, heron(n));
  atlas.add('pk-turtles', turtles());
  family(atlas, 'pk-raccoon', { frames: 4, fps: 1.3 }, raccoonBin);
  atlas.add('pk-map', map());
  atlas.add('pk-drinking', drinking());
  atlas.add('pk-lilies', lilies());
};

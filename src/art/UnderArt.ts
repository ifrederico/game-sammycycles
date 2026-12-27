/** What is going on under the street: cellars seen from the side, two pictures each, and what the earth has kept. */
import type { Atlas } from './Atlas.ts';
import { Bitmap, MAT, mix } from './Bitmap.ts';
import { TINY, paintText } from './Font.ts';
import { C, R, type Ramp } from './Palette.ts';
import { BURROWS } from './under/Burrows.ts';
import { DENS } from './under/Dens.ts';
import { drawFinds } from './under/Finds.ts';
import { HOMES } from './under/Homes.ts';
import { HEAD, barrel, folk, shelf } from './under/Kit.ts';
import { CITY_ROOMS, bigWheel, channel, oiler, pulley, rope } from './under/Rooms.ts';

const DARK = 0x10172c;
const LAMP = 0xffdf9a;
const SKIN = [0xf0b98f, 0xb87552, 0x7d4c3a, 0xdca070] as const;

type Paint = (b: Bitmap, f: number) => void;

interface Guy {
  skin?: number;
  top: number;
  legs?: number;
  hair?: number;
  /** Looks to the left. */
  left?: boolean;
  /** Where the hands are, from the middle of the feet. */
  hands?: readonly (readonly [number, number])[];
  hat?: number;
  apron?: number;
  sits?: boolean;
}

/** Somebody small: a face, a coat and what the hands are doing. (x, y) is the floor between the feet. */
const guy = (b: Bitmap, x: number, y: number, g: Guy): void => {
  const skin = SKIN[g.skin ?? 0]!;
  const legs = g.legs ?? R.slate[1];
  const s = g.left ? -1 : 1;
  const hair = g.hair ?? 0x4a3038;
  if (g.sits) {
    b.rect(x - 3, y - 7, 7, 3, legs);
    b.rect(s > 0 ? x + 2 : x - 3, y - 5, 2, 5, mix(legs, DARK, 0.3));
    y -= 1;
  } else {
    b.rect(x - 3, y - 7, 3, 7, legs);
    b.rect(x + 1, y - 7, 3, 7, mix(legs, DARK, 0.35));
    b.rect(x - 3, y - 1, 3, 1, DARK);
    b.rect(x + 1, y - 1, 3, 1, DARK);
  }
  b.rect(x - 4, y - 15, 8, 9, g.top);
  b.vline(x - 4, y - 14, 7, mix(g.top, C.cream, 0.3));
  b.rect(x + 2, y - 14, 2, 8, mix(g.top, DARK, 0.35));
  if (g.apron !== undefined) b.rect(x - 2, y - 12, 5, 9, g.apron);
  // The same head as everybody else down here: two eyes, a cheek and a mouth.
  b.art(x - 4, y - 24, g.left ? HEAD.map((row) => [...row].reverse().join('')) : HEAD, {
    H: hair, S: skin, s: mix(skin, DARK, 0.26), K: DARK, b: mix(skin, C.red, 0.3), m: mix(skin, 0x6a2030, 0.6),
  });
  if (g.hat !== undefined) {
    b.rect(x - 3, y - 27, 7, 4, g.hat);
    b.hline(x - 5, y - 23, 11, mix(g.hat, DARK, 0.3));
  }
  for (const [hx, hy] of g.hands ?? []) {
    const from = hx < 0 ? x - 3 : x + 3;
    b.line(from, y - 13, x + hx, y + hy, mix(g.top, DARK, 0.2));
    b.line(from, y - 12, x + hx, y + hy + 1, g.top);
    b.rect(x + hx - 1, y + hy - 1, 2, 2, skin);
  }
};

/** A bulb on a wire, and the wall around it that catches the light. */
const bulb = (b: Bitmap, x: number, y: number, wall: number, reach = 15): void => {
  const lit = mix(wall, LAMP, 0.16);
  for (let j = -4; j < reach; j++) {
    const w = Math.round(4 + (j + 4) * 1.05);
    for (let i = -w; i <= w; i++) if (b.get(x + i, y + j) === wall && (j < reach * 0.55 || (i + j) & 1)) b.px(x + i, y + j, lit);
  }
  for (let j = y - 1; j >= 0 && b.get(x, j) !== DARK; j--) if (j < y - 1) b.px(x, j, DARK);
  b.poly([[x - 1, y - 2], [x + 2, y - 2], [x + 4, y + 1], [x - 3, y + 1]], R.teal[1]);
  b.rect(x - 1, y + 1, 3, 2, LAMP, MAT.glow);
};

const box = (b: Bitmap, x: number, y: number, w: number, h: number): void => {
  b.rect(x, y - h, w, h, R.wood[2]);
  b.frame(x, y - h, w, h, R.wood[1]);
  b.line(x + 1, y - 2, x + w - 2, y - h + 1, R.wood[1]);
  b.hline(x, y - h, w, R.wood[3]);
};

/** The brickwork of a vault around a room. The floor inside is row `h - 5`. */
const vault = (w: number, h: number, wall: number, floor: number, brick: Ramp, paint: Paint) => (f: number): Bitmap => {
  const b = new Bitmap(w, h);
  const half = w / 2;
  const low = [mix(brick[1], DARK, 0.42), mix(brick[1], DARK, 0.24), mix(brick[2], DARK, 0.2)] as const;
  for (let x = 0; x < w; x++) {
    const u = Math.abs(x + 0.5 - half) / half;
    const top = Math.round(9 * u ** 2.6);
    for (let y = top; y < h; y++) {
      const rim = y - top < 4 || x < 4 || x >= w - 4 || y >= h - 2;
      if (rim) {
        const joint = u < 0.8 ? x % 5 === 0 : (y + (x < half ? 0 : 1)) % 4 === 0;
        b.px(x, y, joint ? low[0] : y === top ? low[2] : low[1]);
      } else b.px(x, y, y >= h - 5 ? floor : y - top === 4 || x === 4 ? DARK : wall);
    }
  }
  b.hline(4, h - 5, w - 8, mix(floor, C.cream, 0.25));
  for (let i = 0; i < 9; i++) {
    const x = 8 + ((i * 29) % (w - 20));
    const y = 14 + ((i * 11) % (h - 26));
    if (b.get(x, y) === wall) b.rect(x, y, 4, 1, mix(wall, C.cream, 0.1));
  }
  paint(b, f);
  return b;
};

const PLANK = R.wood[1];
const WARM = 0x4a2f3c;
const COOL = 0x2c3a5c;
const GREEN = 0x2c4a4c;

const wine: Paint = (b, f) => {
  for (let j = 0; j < 2; j++) for (let i = 0; i < 3 - j; i++) {
    const x = 16 + i * 14 + j * 7;
    const y = 34 - j * 12;
    b.oval(x, y, 6.5, 6.5, R.wood[1]);
    b.oval(x, y, 5, 5, R.wood[2]);
    b.hline(x - 4, y - 2, 8, R.wood[3]);
    b.rect(x - 1, y, 2, 2, DARK);
  }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) {
    b.rect(62 + i * 4, 15 + j * 6, 3, 3, [R.park[1], R.plum[2], R.teal[1]][(i + j * 2) % 3]!);
    b.px(62 + i * 4, 15 + j * 6, R.mint[3]);
  }
  for (let j = 0; j < 5; j++) b.hline(61, 19 + j * 6, 21, PLANK);
  bulb(b, 53, 13, WARM);
  guy(b, 53, 41, { top: R.plum[2], hair: 0xd8d0c8, hands: [[6, f ? -17 : -14]] });
  b.rect(58, 41 - (f ? 22 : 19), 3, 3, C.red);
  b.vline(59, 41 - (f ? 19 : 16), 2, C.paper);
};

const jazz: Paint = (b, f) => {
  for (let x = 5; x < 85; x += 5) {
    b.rect(x, 10, 3, 27, 0x74303f);
    b.rect(x + 3, 10, 2, 27, 0x542639);
  }
  b.rect(5, 37, 80, 4, R.wood[2]);
  b.hline(5, 37, 80, R.wood[4]);
  for (let j = 12; j < 37; j++) for (let i = -j / 3; i < j / 3; i++) if ((Math.round(i) + j) % 2 === 0) b.px(45 + i, j, 0xa85a50);
  // Piano, singer, double bass.
  b.rect(10, 22, 15, 15, 0x232b48);
  b.hline(10, 22, 15, R.slate[3]);
  b.rect(22, 28, 7, 2, C.paper);
  guy(b, 34, 37, { skin: 2, top: R.slate[3], left: true, sits: true, hands: f ? [[-7, -9]] : [[-6, -11]] });
  guy(b, 49, 37, { skin: 1, top: C.taxi, legs: C.taxi, hair: 0x33202c, hands: f ? [[6, -18], [-7, -13]] : [[5, -16], [-6, -10]] });
  b.vline(54, 19, 18, R.steel[3]);
  b.rect(53, 18, 3, 3, C.paper);
  b.oval(74, 30, 5, 6, R.terracotta[1]);
  b.oval(74, 23, 3.6, 4, R.terracotta[1]);
  b.vline(73, 24, 11, R.terracotta[3]);
  b.vline(75, 8, 24, DARK);
  guy(b, 66, 37, { skin: 2, top: 0x9fb4c8, hat: R.brown[1], hands: [[7, f ? -9 : -11]] });
  b.art(f ? 58 : 60, f ? 9 : 12, ['.xx', '.x.', 'xx.'], { x: C.taxi }, MAT.glow);
};

const laundry: Paint = (b, f) => {
  bulb(b, 44, 13, GREEN, 14);
  for (let i = 0; i < 3; i++) {
    const x = 9 + i * 15;
    b.rect(x, 26, 13, 15, C.paper);
    b.rect(x + 11, 26, 2, 15, R.lavender[2]);
    b.hline(x + 2, 28, 5, R.slate[2]);
    b.oval(x + 6, 35, 4.4, 4.4, R.slate[1]);
    b.oval(x + 6, 35, 3.2, 3.2, R.sky[2]);
    b.rect(x + 5 + (f ? -1 : 1), 34 + ((i + f) & 1), 3, 2, [C.red, C.taxi, C.pink][i]!);
  }
  b.line(8, 15, 40, 17, C.cream);
  for (const [x, c, w] of [[11, C.pink, 6], [20, C.cream, 7], [30, C.cyan, 5]] as const) b.rect(x, 17, w, 6 - (x & 1), c);
  guy(b, 60, 41, { top: R.pink[2], hair: 0xd9cfc4, left: true, hands: [[-7, -9], [6, -9]] });
  b.rect(49, 32, 9, 5, R.wood[3]);
  b.oval(53, 31, 4, 2, C.sky);
  b.rect(68, 32, 12, 9, R.teal[2]);
  b.rect(68, 32, 12, 2, R.teal[4]);
  b.oval(74, 29 + (f ? 0 : 0), 5, 3, C.taxi);
  b.poly([[71, 27], [72, 23], [74, 26]], C.taxi);
  b.px(72, 28, DARK);
};

const mahjong: Paint = (b, f) => {
  const wall = 0x5a2b38;
  bulb(b, 43, 13, wall, 17);
  for (const x of [12, 68]) {
    // Ink drawings on paper: a hill, a red sun, and water.
    b.rect(x, 13, 7, 13, C.cream);
    b.rect(x + 4, 15, 2, 2, C.red);
    b.hline(x + 2, 19, 2, R.slate[1]);
    b.hline(x + 1, 20, 5, R.slate[1]);
    b.hline(x + 1, 22, 3, R.slate[3]);
    b.hline(x + 3, 24, 3, R.slate[3]);
  }
  guy(b, 25, 41, { skin: 3, top: R.teal[2], hair: 0xd9cfc4, sits: true, hands: [[8, f ? -14 : -12]] });
  guy(b, 61, 41, { skin: 3, top: R.terracotta[2], hair: 0x2b2434, sits: true, left: true, hands: [[-8, f ? -12 : -15]] });
  guy(b, 43, 39, { skin: 0, top: C.pink, hair: 0xd9cfc4, hands: f ? [[7, -21], [-7, -21]] : [[6, -10], [-6, -10]] });
  b.rect(30, 31, 27, 3, R.park[2]);
  b.hline(30, 31, 27, C.mint);
  b.rect(33, 34, 2, 7, R.wood[1]);
  b.rect(52, 34, 2, 7, R.wood[1]);
  for (let x = 32; x < 55; x += 4) b.rect(x, 28, 3, 3, C.paper);
};

const dragon: Paint = (b, f) => {
  bulb(b, 66, 12, WARM);
  box(b, 9, 41, 15, 12);
  box(b, 62, 41, 16, 11);
  b.oval(70, 25, 5, 5, C.red);
  b.rect(66, 29, 8, 1, C.taxi);
  // The parade dragon, asleep until February.
  for (let i = 0; i < 4; i++) {
    b.oval(18 + i * 6, 27 + (i & 1) * 2, 6, 6, i & 1 ? R.red[1] : C.red);
    b.poly([[15 + i * 6, 22], [18 + i * 6, 17], [21 + i * 6, 22]], C.taxi);
  }
  b.rect(35, 22, 20, 15, C.red);
  b.rect(38, 19, 13, 4, C.red);
  b.rect(50, 28, 10, 9, R.red[3]);
  b.rect(35, 36, 25, 4, C.paper);
  for (let x = 36; x < 60; x += 4) b.rect(x, 34, 2, 3, C.taxi);
  b.poly([[37, 21], [34, 12], [42, 19]], C.taxi);
  b.poly([[46, 20], [46, 11], [51, 19]], C.taxi);
  b.rect(43, 25, 6, 2, C.paper);
  b.hline(43, 27, 6, DARK);
  b.rect(56, 30, 2, 2, DARK);
  b.rect(33, 24, 3, 12, C.mint);
  const z = f ? 0 : 2;
  b.art(57, 13 + z, ['xxxx', '..x.', '.x..', 'xxxx'], { x: C.cream });
};

const gallery: Paint = (b, f) => {
  bulb(b, 45, 12, COOL, 20);
  const frame = (x: number, y: number, w: number, h: number, bg: number): void => {
    b.rect(x, y, w, h, R.taxi[1]);
    b.rect(x + 1, y + 1, w - 2, h - 2, bg);
  };
  frame(9, 17, 17, 14, C.sky);
  b.oval(18, 24, 3, 3, C.taxi);
  b.rect(10, 26, 15, 4, C.park);
  frame(29, 15, 12, 16, C.paper);
  b.rect(31, 17, 4, 6, C.red);
  b.rect(35, 23, 4, 6, R.slate[2]);
  box(b, 8, 41, 20, 8);
  // A marble head in a crate, and somebody who dusts it.
  box(b, 66, 41, 15, 9);
  b.rect(70, 27, 7, 5, C.paper);
  b.oval(73.5, 22, 4, 5, C.paper);
  b.rect(75, 20, 2, 9, R.lavender[2]);
  b.px(71, 21, R.slate[2]);
  guy(b, 57, 41, { skin: 1, top: R.taxi[2], legs: R.slate[1], hands: f ? [[10, -19]] : [[9, -16]] });
  b.rect(f ? 67 : 66, f ? 18 : 21, 2, 4, C.pink);
  b.rect(34, 36, 9, 5, R.asphalt[3]);
  b.rect(31, 33, 5, 5, R.asphalt[3]);
  b.px(31, 32, R.asphalt[3]);
  b.px(35, 32, R.asphalt[3]);
  b.px(32, 35, C.taxi);
  b.line(43, 38, f ? 47 : 46, f ? 33 : 35, R.asphalt[3]);
};

const band: Paint = (b, f) => {
  bulb(b, 28, 12, 0x3e2c50);
  paintText(b, 38, 12, 'LOUD', R.pink[2], TINY);
  b.rect(8, 25, 13, 16, R.asphalt[1]);
  b.hline(8, 25, 13, R.asphalt[4]);
  b.oval(14, 34, 4.5, 4.5, R.slate[2]);
  b.px(17, 27, C.red, MAT.glow);
  guy(b, 32, 41, { top: R.pink[2], hair: C.taxi, hands: [[6, f ? -9 : -7], [9, -13]] });
  b.poly([[31, 34], [36, 31], [38, 35], [33, 38]], C.cyan);
  b.line(37, 32, 46, 27, R.wood[4]);
  guy(b, 65, 39, { skin: 2, top: R.mint[2], hair: 0x2b2434, hands: f ? [[-7, -19], [7, -9]] : [[-6, -9], [7, -20]] });
  b.line(65 + (f ? -8 : 8), f ? 19 : 18, 65 + (f ? -13 : 13), f ? 15 : 14, R.sand[4]);
  b.oval(65, 35, 7, 6, C.red);
  b.oval(65, 35, 5, 4.4, C.paper);
  for (const x of [51, 73]) {
    b.rect(x, 30, 8, 5, C.red);
    b.hline(x, 30, 8, C.paper);
    b.vline(x + 4, 35, 6, R.steel[2]);
  }
  b.line(48, 24 + f, 56, 22, C.taxi);
  b.line(74, 22, 81, 24 - f, C.taxi);
};

const records: Paint = (b, f) => {
  const wall = 0x3e2c50;
  bulb(b, 45, 11, wall, 13);
  shelf(b, 8, 21, 24, [C.red, C.taxi, C.cyan, C.cream, C.pink], 7);
  shelf(b, 8, 31, 24, [C.mint, C.pink, C.cream, C.red, C.sky], 7);
  shelf(b, 8, 40, 24, [C.cyan, C.taxi, C.terracotta], 7);
  guy(b, 57, 40, { skin: 2, top: C.red, hair: 0x2b2434, hands: f ? [[-7, -13], [7, -19]] : [[-7, -12], [7, -13]] });
  b.hline(54, 15, 7, C.taxi);
  b.rect(52, 18, 2, 4, C.taxi);
  b.rect(61, 18, 2, 4, C.taxi);
  b.rect(40, 30, 35, 11, R.wood[1]);
  b.hline(40, 30, 35, R.wood[4]);
  for (const x of [47, 67]) {
    b.oval(x, 28.5, 6, 2, DARK);
    b.px(x + (f ? 3 : -3), 28, C.paper);
    b.rect(x - 1, 28, 2, 1, C.red);
  }
  for (let i = 0; i < 7; i++) b.rect(43 + i * 4, 38 - ((i * 3 + f * 2) % 5), 3, 1 + ((i * 3 + f * 2) % 5), i > 4 ? C.red : C.mint, MAT.glow);
};

const brewery: Paint = (b, f) => {
  bulb(b, 62, 12, WARM);
  for (const x of [20, 43]) {
    b.oval(x, 28, 10, 9, R.terracotta[2]);
    b.rect(x - 10, 28, 20, 9, R.terracotta[2]);
    b.rect(x + 5, 26, 5, 11, R.terracotta[1]);
    b.rect(x - 7, 24, 2, 11, R.terracotta[4]);
    b.poly([[x - 3, 20], [x - 1, 11], [x + 2, 11], [x + 4, 20]], R.terracotta[3]);
    b.hline(x - 10, 30, 20, R.terracotta[1]);
    b.rect(x - 9, 37, 3, 4, R.iron[3]);
    b.rect(x + 6, 37, 3, 4, R.iron[3]);
    b.oval(x, 30, 2.4, 2.4, C.paper);
  }
  b.rect(20, 9, 24, 2, R.terracotta[3]);
  guy(b, 62, 41, { top: R.park[2], hair: 0x8a4a2c, hands: [[7, f ? -17 : -13]] });
  b.rect(60, 23, 6, 3, 0x8a4a2c);
  b.rect(68, f ? 21 : 25, 4, 5, C.taxi);
  b.rect(68, f ? 20 : 24, 4, 2, C.paper);
  barrel(b, 71, 41, 11, 12);
};

/** A room for everybody below the lawn: a rounded burrow. */
const burrow = (w: number, h: number, paint: Paint) => (f: number): Bitmap => {
  const b = new Bitmap(w, h);
  b.oval(w / 2, h / 2, w / 2, h / 2, 0x5b3b36);
  b.oval(w / 2, h / 2 + 1, w / 2 - 2, h / 2 - 2.5, 0x2c1f30);
  for (let x = 0; x < w; x++) for (let y = h - 7; y < h; y++) if (b.get(x, y) === 0x2c1f30) b.px(x, y, y === h - 7 ? 0x8a5a44 : 0x6a4338);
  paint(b, f);
  return b;
};

const foxes: Paint = (b, f) => {
  const fox = (x: number, y: number, n: number): void => {
    b.oval(x, y, 9 * n, 5 * n, C.terracotta);
    b.oval(x + 8 * n, y + 1, 5 * n, 4 * n, C.terracotta);
    b.poly([[x + 4 * n, y - 2 * n], [x + 5 * n, y - 6 * n], [x + 8 * n, y - 2 * n]], R.terracotta[1]);
    b.rect(x + 9 * n, y + 2, 4 * n, 2, C.paper);
    b.hline(x + 8 * n, y + 1, 2, DARK);
    b.oval(x - 8 * n, y + 2 * n, 5 * n, 2.6 * n, C.terracotta);
    b.rect(x - 13 * n, y + n, 3 * n, 2 * n, C.paper);
  };
  fox(34, 27 - f * 0.5, 1);
  fox(58, 29, 0.6);
  fox(20, 30, 0.5);
  b.art(50, f ? 9 : 11, ['xxxx', '..x.', '.x..', 'xxxx'], { x: R.sand[2] });
};

/** Half the shoreline stands on ships that nobody needed any more. */
const shipwreck = (): Bitmap => {
  const b = new Bitmap(124, 50);
  const w = [mix(R.wood[0], DARK, 0.3), R.wood[0], R.wood[1], R.wood[2]] as const;
  const keel = (x: number): number => 44 - Math.round(((Math.abs(x - 58) / 58) ** 3) * 30);
  for (let x = 4; x < 116; x++) {
    const y = keel(x);
    for (let k = 0; k < 4; k++) if ((x * 7) % 31 > 2) b.px(x, y + k, k === 0 ? w[3] : k === 3 ? w[0] : w[2]);
    for (const h of [9, 17]) if (y - h > 8 && Math.floor(x / 9) % 5 !== 2) {
      b.px(x, y - h, w[2]);
      b.px(x, y - h + 1, w[1]);
      b.px(x, y - h + 2, w[1]);
    }
  }
  for (let x = 12; x < 112; x += 11) {
    const y = keel(x);
    const top = Math.max(6, y - 28 + ((x * 5) % 9));
    b.rect(x, top, 3, y - top, w[2]);
    b.vline(x, top, y - top, w[3]);
  }
  b.rect(57, 0, 4, 40, w[2]);
  b.vline(57, 0, 40, w[3]);
  b.hline(44, 9, 30, w[3]);
  // Anchor and cargo.
  b.vline(101, 14, 16, R.steel[2]);
  b.hline(97, 17, 9, R.steel[2]);
  b.ring(101.5, 12, 3, 1, R.steel[3]);
  b.line(95, 25, 101, 31, R.steel[2]);
  b.line(107, 25, 101, 31, R.steel[2]);
  barrel(b, 36, 43, 11, 12, R.brown);
  barrel(b, 71, 43, 11, 12, R.brown);
  b.rect(83, 36, 9, 6, R.taxi[1]);
  b.hline(83, 36, 9, C.taxi);
  return b;
};

/** The orange of the bridge, as it comes out of the can. */
const PRIMER = 0xd9603c;

/** Two painters who have been at it for years, and a gull that wants the sandwich. */
const cradle = (f: number): Bitmap => {
  const b = new Bitmap(68, 36);
  b.rect(4, 30, 60, 3, R.wood[2]);
  b.hline(4, 30, 60, R.wood[4]);
  // A rail all the way along, so that it is a place to work and nobody seems to float.
  b.hline(4, 18, 60, R.steel[3]).hline(4, 19, 60, R.steel[1]);
  folk(b, 19, 30, { skin: 2, top: C.cream, legs: C.cream, hat: 'cap', hatColour: C.taxi, hair: 0x33202c, left: true, hands: [[10, f ? 22 : 15], [-4, 9]] });
  const y = f ? 3 : 10;
  b.rect(7, y + 3, 2, 4, R.wood[3]);
  b.rect(5, y, 6, 3, PRIMER);
  box(b, 36, 30, 10, 5);
  folk(b, 41, 30, { skin: 0, top: R.sky[2], legs: R.slate[2], hat: 'beanie', hatColour: PRIMER, sits: true, hands: [[8, 14], [4, 9]] });
  b.rect(48, 15, 6, 2, R.sand[3]);
  b.hline(48, 17, 6, C.mint);
  b.hline(48, 18, 6, R.sand[2]);
  b.rect(27, 24, 6, 6, R.steel[2]);
  b.hline(27, 24, 6, PRIMER);
  b.vline(28, 24, 4, PRIMER);
  b.art(54, f ? 20 : 21, ['.WWW....', 'yWKW....', '.WWWW...', '..WWLLL.', '..WWWLLK', '...WWW..', '...y.y..'], { W: C.paper, K: DARK, L: R.lavender[2], y: C.taxi });
  for (const x of [4, 62]) b.rect(x, 12, 2, 21, R.steel[1]);
  b.rect(13, 33, 6, 2, C.taxi, MAT.glow);
  return b;
};

/** Rooms by name: `room-<name>-0` and `-1`. */
export const ROOMS: Readonly<Record<string, (f: number) => Bitmap>> = {
  wine: vault(88, 46, WARM, R.brown[1], R.lavender, wine),
  jazz: vault(90, 46, 0x542639, PLANK, R.brick, jazz),
  laundry: vault(88, 46, GREEN, R.slate[1], R.lavender, laundry),
  mahjong: vault(88, 46, 0x5a2b38, R.brown[1], R.brown, mahjong),
  dragon: vault(88, 46, WARM, R.brown[1], R.brick, dragon),
  gallery: vault(88, 46, COOL, R.slate[1], R.lavender, gallery),
  band: vault(88, 46, 0x3e2c50, R.brown[1], R.brick, band),
  records: vault(88, 46, 0x3e2c50, PLANK, R.brown, records),
  brewery: vault(88, 46, WARM, R.slate[1], R.brick, brewery),
  foxes: burrow(80, 40, foxes),
  ...CITY_ROOMS,
  ...HOMES,
  ...BURROWS,
  ...DENS,
};

/** Pictures of the big wheel before it looks the same again. */
export const WHEEL_TURNS = 6;

export const drawUnder = (atlas: Atlas): void => {
  for (const [name, draw] of Object.entries(ROOMS)) for (const f of [0, 1]) atlas.add(`room-${name}-${f}`, draw(f), undefined, 0);
  for (const f of [0, 1]) atlas.add(`cradle-${f}`, cradle(f), undefined, 0);
  atlas.add('deep-ship', shipwreck(), undefined, 0);
  drawFinds(atlas);
  // The cable that pulls the cars uphill, and what keeps it going.
  atlas.add('cable-channel', channel(), 0, 0);
  atlas.add('cable-rope', rope(), 0, 0);
  for (let f = 0; f < 4; f++) atlas.add(`cable-pulley-${f}`, pulley(f / 4), 3, 3);
  for (let f = 0; f < WHEEL_TURNS; f++) atlas.add(`winding-wheel-${f}`, bigWheel(f / WHEEL_TURNS), 20, 20);
  for (const f of [0, 1]) atlas.add(`winding-oiler-${f}`, oiler(f), 14, 40);
};

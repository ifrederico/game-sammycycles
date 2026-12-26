import type { Bitmap } from '../../Bitmap.ts';
import { mix } from '../../Bitmap.ts';
import { C, R, type Ramp } from '../../Palette.ts';
import { DEEP, GLOW, PALE, WARM, awning, band, bulbs, cornice, door, grid, neon, pane, say, sayIn, shop, tank, tone, wall, without, type Draw } from './Kit.ts';

/** Late gold on brown stone: stoops, a church, a theater, corner shops, somebody on one wheel as high as a house. */

const CHOC: Ramp = [0x3a2a3a, 0x5e3a3c, 0x87503f, 0xa5694e, 0xd09a70];
const ROSE: Ramp = [0x4c2f40, 0x823f45, 0xb35a4b, 0xca7758, 0xeaa67c];
const OCHRE: Ramp = [0x6a4640, 0xa56b48, 0xd99a55, 0xecb76c, 0xffdc9a];
const BUFF: Ramp = [0x7d6668, 0xb8957f, 0xe6c898, 0xf3dcae, 0xfff2cf];
const STONE: Ramp = [0x5e5670, 0x8c7f8c, 0xbcaaa0, 0xd8c7b0, 0xf6e8c9];
const TEAL: Ramp = [0x1f4650, 0x2c6a70, 0x3f9190, 0x6bb5a6, 0xb0dcc0];
const IRON: Ramp = [0x1b2138, 0x252d49, 0x333d5c, 0x4d5b7e, 0x7889a8];

/** Tall steps between two cheeks, with iron rails. */
const stoop = (b: Bitmap, x: number, w: number, rise: number, r: Ramp): void => {
  const y = b.h - rise;
  for (let j = 0; j < rise; j += 4) b.rect(x, y + j, w, 2, r[4]).rect(x, y + j + 2, w, 2, r[1]);
  for (const cx of [x - 6, x + w]) {
    b.rect(cx, y, 6, rise, r[2]).rect(cx, y, 6, 2, r[4]).vline(cx + 5, y, rise, r[0]);
    b.rect(cx + 1, y - 14, 3, 14, IRON[1]).rect(cx, y - 16, 5, 3, IRON[3]);
  }
};

/** A row house of brown stone. */
const rowhouse = (b: Bitmap, r: Ramp, trim: Ramp, leaf: Ramp, doorAt: number, top: number, drape: number): void => {
  const { w, h } = b;
  wall(b, 0, top, w, h - top, r);
  const col = Math.floor((w - 12) / 3);
  // The basement stands in the shade behind its railing.
  b.rect(0, h - 26, w, 26, r[1]);
  grid(8, top + 26, 3, h > 170 ? 2 : 1, col, 42, (x, y, n) => pane(b, x, y, 16, 29, n, { frame: 0xe2c49a, hood: trim, ...(n % 3 === 1 ? { drape } : {}) }));
  const parlour = h - 72;
  band(b, 0, parlour - 12, w, 5, trim);
  for (let c = 0; c < 3; c++) if (c !== doorAt) pane(b, 7 + c * col, parlour + 2, 18, 38, 10 + c, { frame: 0xe2c49a, hood: trim, glass: DEEP, drape: c === 1 ? 0xf3e4c8 : drape });
  door(b, 8 + doorAt * col, parlour + 8, 16, 38, leaf, trim);
  for (let c = 0; c < 3; c++) if (c !== doorAt) pane(b, 9 + c * col, h - 20, 14, 12, 14 + c, { frame: r[3], rows: 1, glass: WARM });
  for (let i = 0; i < w; i += 5) b.rect(i, h - 17, 2, 17, IRON[1]);
  b.rect(0, h - 19, w, 2, IRON[2]);
  stoop(b, 7 + doorAt * col, 18, 27, trim);
  cornice(b, 0, top - 4, w, 17, trim, 14);
};

/** Iron balconies and ladders, one bold zigzag down the front. */
const escape = (b: Bitmap, x: number, y: number, w: number, floors: number, dy: number, c: Ramp): void => {
  for (let f = 0; f < floors; f++) {
    const v = y + f * dy;
    b.shade(x, v + 3, w, 3, 0.7);
    b.rect(x, v, w, 3, c[1]).rect(x, v - 11, w, 2, c[1]);
    for (let i = 0; i < w; i += 6) b.rect(x + i, v - 11, 2, 11, c[1]);
    if (f === floors - 1) continue;
    for (let k = 0; k < dy - 6; k++) b.rect(Math.round(x + 5 + (k / (dy - 6)) * (w - 16)), v + 3 + k, 4, 1, c[k % 4 < 2 ? 1 : 2]);
  }
};

export const HARLEM: Readonly<Record<string, readonly [w: number, h: number, draw: Draw]>> = {
  'hl-brown': [84, 148, (b) => rowhouse(b, CHOC, tone(0xa8674c), tone(0x8c2f3c), 0, 8, 0xf3e4c8)],
  'hl-rose': [84, 190, (b) => rowhouse(b, ROSE, BUFF, tone(0x2f6e72), 2, 8, 0xf0d5a0)],
  // Pale stone with a round bay and a pointed hat on it.
  'hl-turret': [96, 226, (b) => {
    const r = BUFF;
    wall(b, 0, 58, 96, 168, r);
    grid(58, 72, 2, 2, 19, 44, (x, y, n) => pane(b, x, y, 14, 28, n, { frame: 0x8a5a48, hood: r }));
    band(b, 48, 154, 48, 5, r);
    pane(b, 57, 166, 14, 32, 6, { frame: 0x8a5a48, hood: r, drape: 0xf6d99a });
    door(b, 77, 166, 14, 34, tone(0x2f6e72), r);
    // The bay is a cylinder: light, middle, shade.
    b.rect(0, 52, 50, 174, r[2]).rect(4, 52, 12, 174, r[4]).rect(16, 52, 8, 174, r[3]).rect(36, 52, 14, 174, mix(r[2], r[1], 0.75)).vline(50, 52, 174, r[0]).vline(51, 58, 168, r[1]);
    for (let f = 0; f < 3; f++) {
      const y = 68 + f * 46;
      pane(b, 3, y, 10, 32, 10 + f, { frame: 0x8a5a48 });
      pane(b, 17, y, 17, 32, 10 + f, { frame: 0x8a5a48, ...(f === 1 ? { drape: 0xf6d99a } : {}) });
      pane(b, 38, y, 9, 32, 10 + f, { frame: 0x6e4844 });
      band(b, 0, y + 35, 51, 5, r, 1);
    }
    const slate: Ramp = [0x2c3450, 0x3f4a6c, 0x5d6c90, 0x8393b0, 0xc4c6cc];
    for (let j = 0; j < 46; j++) {
      const half = 3 + (j / 45) * 24;
      b.rect(Math.round(25 - half), 6 + j, Math.round(half * 2), 1, slate[2]).rect(Math.round(25 - half), 6 + j, Math.round(half * 0.7), 1, slate[3]).rect(Math.round(25 + half * 0.35), 6 + j, Math.round(half * 0.65), 1, slate[1]);
    }
    b.rect(24, 0, 3, 8, 0xf0c968);
    band(b, 0, 52, 52, 6, r);
    cornice(b, 52, 54, 44, 13, r, 11);
    stoop(b, 75, 16, 26, r);
  }],
  // Five storeys of ochre brick, a green iron zigzag, and the barrel on top.
  'hl-walkup': [96, 300, (b) => {
    const r = OCHRE;
    tank(b, 56, 2, 1.1);
    wall(b, 0, 50, 96, 250, r);
    grid(9, 74, 4, 4, 21, 42, (x, y, n, c) => pane(b, x, y, 14, 27, n, { frame: 0x8f3f3c, hood: BUFF, ...(c === 0 || n === 10 ? { drape: 0xfaeccb } : {}) }));
    escape(b, 26, 106, 45, 4, 42, TEAL);
    cornice(b, 0, 46, 96, 20, TEAL, 12);
    b.rect(0, 240, 96, 60, 0x2f3957);
    b.rect(3, 243, 90, 14, 0x7a2f45).rect(3, 243, 90, 2, 0xc65a5e);
    sayIn(b, 0, 96, 247, 'BARBER', C.paper, 2, 1);
    shop(b, 7, 262, 48, 32, 4, [0x68d3d5, 0xf04444, 0xf4e5c3], TEAL, 1);
    door(b, 66, 260, 20, 40, TEAL, BUFF);
    // The pole.
    for (let j = 0; j < 26; j++) b.rect(58, 264 + j, 5, 1, [C.red, C.paper, 0x4e76b4][Math.floor(j / 4) % 3]!, GLOW);
  }],
  // The corner shop that never closes.
  'hl-bodega': [108, 138, (b) => {
    const r = ROSE;
    wall(b, 0, 8, 108, 130, r);
    grid(10, 28, 4, 1, 25, 0, (x, y, n) => pane(b, x, y, 16, 28, n, { frame: 0xf0dcae, hood: BUFF, ...(n === 2 ? { drape: 0xe7cf9d } : {}) }));
    cornice(b, 0, 4, 108, 16, tone(0x64865b), 14);
    b.rect(0, 68, 108, 70, 0x303a58);
    b.rect(2, 68, 104, 20, 0xf0b32e, GLOW).rect(2, 68, 104, 2, 0xffe08a, GLOW).rect(2, 86, 104, 2, 0xb5552c);
    sayIn(b, 0, 108, 71, 'BODEGA', 0xb82f3c, 2, 2, GLOW);
    shop(b, 6, 98, 70, 34, 9, [0xf28c38, 0x64a65b, 0xf6cf4a, 0xe4483f, 0xa9c990], tone(0x64865b), 2);
    awning(b, 2, 88, 78, 13, tone(0xd9483f), tone(0xfff3d9), 9);
    door(b, 84, 100, 18, 38, tone(0x64865b), BUFF);
    neonLoop(b, 86, 92, 0xff8a5c);
  }],
  // The blank side of a house, and the wall belongs to a kid on one wheel.
  'hl-mural': [156, 212, (b) => {
    wall(b, 0, 10, 156, 202, OCHRE);
    b.rect(0, 6, 156, 6, OCHRE[4]).rect(0, 10, 156, 2, OCHRE[1]);
    mural(b, 6, 22, 144, 172);
  }],
  // A theater with a face of tiles, and its name in lights.
  'hl-theater': [168, 220, (b) => {
    const r: Ramp = [0x6b4a5c, 0xb0735f, 0xf0c79a, 0xfadcb0, 0xfff4d8];
    wall(b, 0, 18, 168, 202, r);
    // A crown of steps in the middle.
    b.rect(30, 8, 108, 12, r[2]).rect(30, 8, 108, 2, r[4]).rect(54, 0, 60, 10, r[2]).rect(54, 0, 60, 2, r[4]).rect(108, 2, 6, 16, r[1]).rect(132, 10, 6, 10, r[1]);
    b.oval(84, 12, 8, 8, TEAL[2]).oval(84, 12, 5, 5, 0xf6be38);
    band(b, 0, 20, 168, 6, TEAL);
    for (let i = 0; i < 4; i++) {
      const x = 14 + i * 38;
      b.rect(x - 8, 34, 6, 92, r[3]).vline(x - 3, 34, 92, r[1]);
      pane(b, x, 38, 26, 82, i, { frame: TEAL[1], arch: true, rows: 5, cols: 2, glass: PALE });
      b.rect(x, 122, 26, 4, TEAL[2]);
    }
    b.rect(160, 34, 5, 92, r[3]);
    // Marquee.
    b.rect(0, 136, 168, 34, 0x8c2038).rect(0, 136, 168, 3, 0xe25a50).rect(8, 143, 152, 20, C.paper, GLOW).rect(0, 166, 168, 6, 0x5a1a34);
    sayIn(b, 0, 168, 146, 'JAZZ TONIGHT', 0x2b2746, 1, 2, GLOW);
    bulbs(b, 2, 138, 164, 31, 0xffe08a, 7, 2);
    b.shade(0, 172, 168, 5, 0.6);
    b.rect(0, 176, 168, 44, 0x7a2f45);
    for (const x of [10, 118]) b.rect(x, 182, 40, 30, 0x2b2746).rect(x + 3, 185, 34, 24, x === 10 ? 0xf6be38 : 0x68d3d5, GLOW);
    // Two posters: a pair of quavers and a moon over a stage.
    b.rect(25, 188, 12, 4, 0x7a2f45, GLOW).rect(25, 188, 2, 15, 0x7a2f45, GLOW).rect(35, 188, 2, 13, 0x7a2f45, GLOW).rect(21, 201, 6, 4, 0x7a2f45, GLOW).rect(31, 199, 6, 4, 0x7a2f45, GLOW);
    b.oval(140, 194, 7, 7, C.paper, GLOW).rect(121, 204, 34, 5, 0x2b2746, GLOW);
    for (const x of [58, 86]) b.rect(x, 182, 24, 38, 0xffc56a, GLOW).rect(x, 182, 3, 38, 0xf0c968).rect(x + 21, 182, 3, 38, 0xb98a45).rect(x + 10, 182, 4, 38, 0xf0c968);
  }],
  // Grey stone, a tower and a rose of glass.
  'hl-church': [156, 340, (b) => {
    const r = STONE;
    const slate: Ramp = [0x29405a, 0x34586c, 0x4b7a86, 0x72a09e, 0xb4d0b8];
    // Nave.
    b.poly([[52, 190], [106, 118], [156, 190]], r[2]);
    for (let k = 0; k < 6; k++) b.line(54, 190 - k, 106, 118 - k, r[4]).line(106, 118 - k, 155, 190 - k, r[1]);
    wall(b, 54, 188, 102, 152, r, 7);
    b.ring(106, 200, 26, 5, r[4]).oval(106, 200, 21, 21, 0x3a3560);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      b.oval(106 + Math.cos(a) * 13, 200 + Math.sin(a) * 13, 5, 5, [0xf6be38, 0xef709d, 0x68d3d5, 0xf28a4a][k % 4]!, GLOW);
    }
    b.oval(106, 200, 5, 5, C.paper, GLOW);
    for (const x of [62, 134]) pane(b, x, 246, 14, 54, 4, { frame: r[1], arch: true, rows: 3, glass: [0x4a3a68, 0x7a4a80, 0xc96a7c, 0xf6be68] });
    // Porch.
    b.poly([[82, 262], [106, 236], [130, 262]], r[3]).rect(84, 260, 44, 80, r[3]).vline(127, 260, 80, r[1]);
    b.oval(106, 286, 16, 18, r[1]).rect(90, 286, 32, 48, r[1]).oval(106, 287, 13, 15, 0x9c3a3c).rect(93, 287, 26, 47, 0x9c3a3c).rect(105, 274, 2, 60, 0x5a2434).rect(96, 290, 7, 14, 0xffc56a, GLOW).rect(109, 290, 7, 14, 0xffc56a, GLOW);
    b.rect(82, 332, 48, 4, r[4]).rect(78, 336, 56, 4, r[3]);
    // Tower and spire.
    for (let j = 0; j < 92; j++) {
      const half = 2 + (j / 91) * 24;
      b.rect(Math.round(28 - half), 10 + j, Math.round(half * 2), 1, slate[2]).rect(Math.round(28 - half), 10 + j, Math.round(half * 0.7), 1, slate[3]).rect(Math.round(28 + half * 0.35), 10 + j, Math.round(half * 0.65), 1, slate[1]);
    }
    b.rect(27, 0, 3, 14, 0xf0c968).rect(24, 4, 9, 3, 0xf0c968);
    wall(b, 0, 100, 56, 240, r, 10);
    b.rect(0, 100, 8, 240, r[4]).rect(8, 100, 2, 240, r[1]).rect(44, 100, 3, 240, r[3]);
    band(b, 0, 100, 56, 7, r, 3);
    pane(b, 16, 116, 24, 52, 8, { frame: r[1], arch: true, rows: 1, glass: [0x232b47, 0x2f3956, 0x3d4a6b, 0x56698a] });
    b.oval(28, 148, 7, 8, 0xd9a03c).rect(20, 152, 16, 4, 0xd9a03c).rect(20, 152, 16, 1, 0xffe08a);
    band(b, 0, 178, 56, 6, r);
    b.oval(28, 204, 14, 14, C.paper, GLOW).ring(28, 204, 15, 2, r[0]).rect(27, 194, 2, 11, 0x2b2746).rect(28, 203, 8, 2, 0x2b2746);
    band(b, 0, 230, 56, 6, r);
    pane(b, 18, 248, 20, 62, 9, { frame: r[1], arch: true, rows: 3, glass: [0x3a3f68, 0x4a6a90, 0x68b0b8, 0xf6be68] });
    b.rect(0, 330, 56, 10, r[1]);
  }],
  // Records up to the ceiling, teal iron columns.
  'hl-records': [96, 160, (b) => {
    const r = TEAL;
    wall(b, 0, 10, 96, 150, r);
    for (let c = 0; c < 3; c++) {
      pane(b, 7 + c * 29, 28, 24, 48, c, { frame: r[0], rows: 3, cols: 2, glass: PALE });
      b.rect(2 + c * 29, 22, 4, 60, r[4]);
    }
    b.rect(89, 22, 4, 60, r[3]);
    cornice(b, 0, 4, 96, 16, BUFF, 12);
    b.rect(0, 86, 96, 74, 0x2b2746);
    b.rect(2, 86, 92, 20, 0x3b2f63, GLOW).rect(2, 86, 92, 2, 0xef709d, neon(3)).rect(2, 104, 92, 2, 0xef709d, neon(3));
    sayIn(b, 2, 74, 90, 'RECORDS', 0xffd76a, 1, 2, GLOW);
    b.oval(84, 96, 8, 8, 0x141a30).oval(84, 96, 3, 3, 0xf04444, GLOW);
    shop(b, 7, 114, 56, 38, 12, [0xef709d, 0x68d3d5, 0xf6be38, 0x9a6ad0], tone(0xf6be38), 1);
    door(b, 72, 116, 18, 44, tone(0xc84a5c), BUFF);
  }],
  // A garden where a house used to be, and the fence round it: here the sky comes down to the street.
  'hl-garden': [96, 74, (b) => {
    const g = R.park;
    b.rect(0, 40, 96, 34, g[1]);
    for (const [x, y, q, c] of [[12, 34, 15, g[1]], [38, 28, 17, g[2]], [66, 36, 16, g[1]], [86, 30, 13, g[2]], [24, 44, 13, g[3]], [54, 46, 13, g[3]], [78, 48, 12, R.leafGold[2]]] as const) b.oval(x, y, q, q * 0.8, c).oval(x - 3, y - 4, q * 0.6, q * 0.4, mix(c, C.cream, 0.28));
    for (const x of [16, 48, 72]) {
      b.rect(x, 20, 3, 40, g[1]).oval(x + 1.5, 17, 9, 9, 0xf6be38).oval(x + 1.5, 17, 4, 4, 0x7a4a3c);
    }
    b.rect(0, 50, 96, 3, C.cream).rect(0, 64, 96, 3, C.cream);
    for (let i = 1; i < 96; i += 8) b.rect(i, 44, 5, 30, C.paper).rect(i + 4, 45, 1, 29, 0xc9b7a4).rect(i + 1, 42, 3, 2, C.paper);
    b.rect(20, 50, 58, 13, 0x3f7a58).rect(20, 50, 58, 1, 0xa9c990);
    say(b, 24, 53, 'GARDEN', C.paper, 1, 1);
  }],
  // The big block on the avenue, two wings of red brick.
  'hl-flats': without(132, 356, [[134, 70]], (b) => {
    const r: Ramp = [0x43304a, 0x74434e, 0xa35c54, 0xbe7a62, 0xe6ad84];
    tank(b, 14, 0, 1);
    b.rect(82, 22, 30, 30, r[1]).rect(82, 22, 30, 3, r[3]);
    wall(b, 0, 46, 132, 310, r);
    b.rect(52, 52, 28, 254, r[1]).rect(80, 52, 3, 254, r[3]);
    for (let f = 0; f < 7; f++) {
      const y = 64 + f * 35;
      for (const [k, x] of [8, 30, 90, 110].entries()) pane(b, x, y, 14, 22, f * 5 + k, { frame: 0xe8cfa4, ...((f + k) % 4 === 1 ? { drape: 0xf3e4c8 } : {}) });
      pane(b, 58, y, 16, 22, f * 5 + 4, { frame: 0xb98a78, glass: [0x2c3856, 0x36435f, 0x445876, 0x5d7b96] });
    }
    cornice(b, 0, 42, 52, 14, BUFF, 12);
    cornice(b, 80, 42, 52, 14, BUFF, 12);
    band(b, 0, 304, 132, 7, BUFF);
    b.rect(0, 311, 132, 45, r[1]);
    door(b, 56, 316, 20, 40, tone(0x3f7a58), BUFF);
    for (const x of [8, 90]) {
      b.rect(x - 2, 312, 38, 11, x === 8 ? 0x2f6e72 : 0xd9a03c, GLOW);
      sayIn(b, x - 2, 38, 314, x === 8 ? 'FISH' : 'HAIR', x === 8 ? C.paper : 0x5a2434, 1, 1, GLOW);
      shop(b, x, 326, 34, 25, x, x === 8 ? [0x9fc7d6, 0xe8e0d0, 0xf4a47b] : [0xef709d, 0xf4e5c3], BUFF, 1);
    }
  }),
};

const neonLoop = (b: Bitmap, x: number, y: number, c: number): void => {
  b.rect(x, y, 14, 5, 0x232b47).rect(x + 2, y + 1, 10, 1, c, neon(5)).rect(x + 2, y + 3, 10, 1, 0x68d3d5, neon(6));
};

/** The city's favourite: a sun with rays, and in front of it a kid on the back wheel, one arm in the air. */
const mural = (b: Bitmap, x: number, y: number, w: number, h: number): void => {
  const cx = x + w * 0.52;
  const cy = y + h * 0.48;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const dx = x + i - cx;
      const dy = y + j - cy;
      const d = Math.hypot(dx, dy);
      const ray = Math.floor(((Math.atan2(dy, dx) / Math.PI + 1) * 16) / 2) % 2;
      b.px(x + i, y + j, d < 54 ? 0xf6be38 : d < 59 ? C.paper : ray ? 0xef709d : 0xc8477c);
    }
  }
  // Waves of the block at its foot.
  for (let i = 0; i < w; i++) {
    const t = Math.round(h - 34 + Math.sin(i * 0.09) * 5);
    b.rect(x + i, y + t, 1, h - t, 0x2f8f96).rect(x + i, y + t, 1, 5, 0x9fdccb).rect(x + i, y + t + 16, 1, 4, 0x68bfb8);
  }
  const ink = 0x241f45;
  // The bike stands on its back wheel.
  const bx = x + 60;
  const by = y + h - 38;
  b.ring(bx, by, 23, 5, ink).ring(bx, by, 17, 2, C.paper).oval(bx, by, 4, 4, ink);
  const fx = bx + 33;
  const fy = by - 60;
  b.ring(fx, fy, 23, 5, ink).ring(fx, fy, 17, 2, C.paper).oval(fx, fy, 4, 4, ink);
  const bar = (x0: number, y0: number, x1: number, y1: number, t: number, c: number): void => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
    for (let i = 0; i <= n; i++) b.oval(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, t / 2, t / 2, c);
  };
  const frame = 0xf04444;
  bar(bx, by, bx + 25, by - 12, 5, frame);
  bar(bx, by, bx - 3, by - 34, 5, frame);
  bar(bx - 3, by - 34, bx + 25, by - 12, 5, frame);
  bar(bx - 2, by - 32, bx + 14, by - 62, 5, frame);
  bar(bx + 25, by - 12, bx + 16, by - 58, 5, frame);
  bar(bx + 12, by - 66, fx, fy, 5, C.paper);
  bar(bx + 12, by - 66, bx + 3, by - 80, 4, ink);
  // The kid: legs, back, one hand on the bars, the other up to the roofs.
  bar(bx - 12, by - 40, bx + 14, by - 38, 13, 0x2f5a9a);
  bar(bx + 14, by - 38, bx + 24, by - 14, 11, 0x2f5a9a);
  bar(bx + 21, by - 9, bx + 33, by - 15, 7, C.paper);
  bar(bx - 14, by - 46, bx - 20, by - 72, 19, 0x3fae88);
  bar(bx - 18, by - 74, bx + 3, by - 80, 8, 0x3fae88);
  bar(bx - 24, by - 76, bx - 40, by - 102, 8, 0x3fae88);
  bar(bx - 41, by - 104, bx - 42, by - 108, 8, 0x8a5240);
  b.oval(bx - 17, by - 96, 12, 13, 0x8a5240);
  // Hood and cap.
  b.oval(bx - 20, by - 101, 13, 11, 0xf6be38).rect(bx - 12, by - 102, 16, 5, 0xd9952c);
  b.rect(bx - 11, by - 95, 3, 4, ink).rect(bx - 13, by - 88, 8, 2, C.paper);
  // Stars over it all.
  for (const [sx, sy] of [[18, 20], [w - 22, 26], [w - 30, h - 62]] as const) b.rect(x + sx - 1, y + sy - 6, 3, 13, C.paper).rect(x + sx - 6, y + sy - 1, 13, 3, C.paper);
};

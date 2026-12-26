import { Bitmap, mix } from '../../Bitmap.ts';
import { C, type Ramp } from '../../Palette.ts';
import { GLOW, band, door, neon, pane, sayIn, shop, tank, tone, wall, win, without, type Draw, type Glass } from './Kit.ts';

/** West, into the sun: everything is violet in its own shade, and every edge that sees the river burns. */

const PLUM: Ramp = [0x2e2350, 0x4c3a70, 0x6e5590, 0x9072a6, 0xd0a0b8];
const DUST: Ramp = [0x3a2a54, 0x6a4470, 0x96627f, 0xb87e8c, 0xf0b49c];
const CLAY: Ramp = [0x3c2448, 0x6e3654, 0x9c4c5c, 0xc06a64, 0xf6a27a];
const SLATE: Ramp = [0x24284e, 0x384270, 0x546494, 0x7888b0, 0xb8b8cc];
const PALE: Ramp = [0x4a3c68, 0x7a668c, 0xac94a8, 0xcdb0b4, 0xffd8b8];
const FIRE = [0xff7a3c, 0xffa64a, 0xffd06a, 0xfff0b0] as const;
/** The evening sky in a window pane. */
const EVENING: Glass = [0x3a3268, 0x6a4a86, 0xc8627c, 0xffb868];
const SHADY: Glass = [0x2a2850, 0x3c3a6c, 0x5a5288, 0x9a78a0];

/** The sun comes round the ends of the wall and over its top. */
const burn = (b: Bitmap, x: number, y: number, w: number, h: number, t = 3): void => {
  for (const [q, d] of [[x, 1], [x + w - 1, -1]] as const) {
    for (let i = 0; i < t + 2; i++) b.rect(q + i * d, y, 1, h, i === 0 ? FIRE[2] : i < t ? FIRE[1] : FIRE[0], GLOW);
  }
  b.rect(x, y, w, 2, FIRE[3], GLOW).rect(x, y + 2, w, 2, FIRE[1], GLOW);
};

/** A wall of glass: the sky stands in it upside down, bright at the foot, and slides from pane to pane. */
const curtain = (b: Bitmap, x: number, y: number, w: number, h: number, cell: number, storey: number, slant: number, r: Ramp): void => {
  const hues = [0x3f3a78, 0x5a4488, 0x8a4e8c, 0xc85e7c, 0xf0805e, 0xffae5a, 0xffd67c];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const row = Math.floor(j / storey);
    const col = Math.floor(i / cell);
    if (i % cell === 0) {
      b.px(x + i, y + j, r[1]);
      continue;
    }
    if (j % storey < 2) {
      b.px(x + i, y + j, j % storey ? r[0] : r[3]);
      continue;
    }
    const t = (row * storey) / h + Math.sin(col * 1.9 + row * 0.35) * 0.1 + (col * cell * slant) / w;
    const k = Math.max(0, Math.min(6, Math.floor(t * 6.2)));
    b.px(x + i, y + j, hues[k]!, k > 3 ? GLOW : win((row * 7 + col * 3) % 29));
  }
};

/** Flags on slanting poles. */
const flags = (b: Bitmap, y: number, at: readonly number[], hues: readonly number[]): void => {
  at.forEach((x, i) => {
    const c = hues[i % hues.length]!;
    b.line(x, y + 22, x + 12, y - 6, 0x3a2a54).line(x + 1, y + 22, x + 13, y - 6, FIRE[1]);
    b.poly([[x + 11, y - 4], [x + 30, y + 2], [x + 27, y + 12], [x + 29, y + 22], [x + 7, y + 14]], c, GLOW).poly([[x + 7, y + 8], [x + 28, y + 14], [x + 29, y + 22], [x + 7, y + 14]], mix(c, 0x2e2350, 0.35), GLOW);
  });
};

/** Street level in the shade, lamps already on. */
const foot = (b: Bitmap, h: number, r: Ramp, kind: 'lobby' | 'shop', sign = '', seed = 1): void => {
  const y = b.h - h;
  b.rect(0, y, b.w, h, r[1]);
  band(b, 0, y - 3, b.w, 7, r, 3);
  if (kind === 'shop') {
    b.rect(4, y + 5, b.w - 8, 15, r[0]);
    sayIn(b, 4, b.w - 8, y + 6, sign, 0xffd98c, 2, 2, neon(seed % 12));
    shop(b, 7, y + 24, b.w - 42, h - 30, seed, [0xf6be38, 0xef709d, 0x68d3d5, 0xf4e5c3], r, 1);
    door(b, b.w - 27, y + 22, 18, h - 22, tone(0x3f6a88), r);
    return;
  }
  for (let x = (b.w - Math.floor((b.w - 8) / 28) * 28 + 8) >> 1; x + 20 < b.w; x += 28) b.rect(x, y + 9, 20, h - 9, 0xff9a62, GLOW).rect(x, y + 9, 20, 8, 0xffc67c, GLOW).rect(x + 9, y + 9, 2, h - 9, r[0]).rect(x, y + 9, 2, h - 9, r[3]);
};

export const SUNSET: Readonly<Record<string, readonly [w: number, h: number, draw: Draw]>> = {
  'ws-glass': without(120, 442, [[108, 88]], (b) => {
    b.poly([[0, 60], [120, 0], [120, 442], [0, 442]], SLATE[1]);
    curtain(b, 5, 62, 110, 326, 11, 22, 0.16, SLATE);
    // The slanting top.
    for (let i = 0; i < 120; i++) {
      const t = Math.round(60 - i / 2);
      b.rect(i, t, 1, 4, FIRE[3], GLOW).rect(i, t + 4, 1, 3, FIRE[1], GLOW);
      if (i > 4 && i < 115) for (let j = t + 9; j < 60; j++) b.px(i, j, i % 11 === 5 || j % 22 < 2 ? SLATE[0] : 0x4a4080);
    }
    burn(b, 0, 60, 120, 388);
    foot(b, 50, SLATE, 'lobby');
  }),
  // Steps to the sky and a needle on the last one.
  'ws-steps': without(156, 436, [[316, 48]], (b) => {
    b.rect(76, 0, 4, 44, FIRE[2], GLOW).rect(74, 20, 8, 24, DUST[2]).rect(74, 20, 2, 24, FIRE[2], GLOW);
    for (const [x, y, w] of [[60, 42, 36], [46, 84, 64], [30, 138, 96], [14, 204, 128], [0, 282, 156]] as const) {
      wall(b, x, y, w, 436 - y, DUST, 7);
      burn(b, x, y, w, 436 - y);
      b.rect(x + 5, y + 6, w - 10, 3, DUST[4]);
    }
    for (let c = 0; c < 7; c++) {
      const x = 12 + c * 20;
      const top = [296, 218, 152, 58, 152, 218, 296][c]!;
      b.rect(x, top, 12, 384 - top, DUST[1]);
      for (let y = top + 3, k = 0; y < 370; y += 24, k++) pane(b, x + 1, y, 10, 16, (c * 5 + k) % 29, { frame: DUST[0], rows: 1, glass: (c * 2 + k) % 5 === 0 ? EVENING : SHADY });
    }
    foot(b, 52, DUST, 'lobby');
  }),
  // An old warehouse with arches; the sun stands in every one of them.
  'ws-arches': [144, 246, (b) => {
    tank(b, 96, 0, 1.15);
    tank(b, 22, 12, 0.9);
    wall(b, 0, 46, 144, 200, CLAY, 6);
    band(b, 0, 46, 144, 12, CLAY, 5);
    burn(b, 0, 46, 144, 200);
    for (let c = 0; c < 4; c++) {
      pane(b, 10 + c * 33, 70, 25, 78, c, { frame: CLAY[0], arch: true, rows: 5, cols: 2, glass: c % 2 ? EVENING : [0x8a4e6c, 0xd8685c, 0xff9a50, 0xffe08a] });
      b.rect(5 + c * 33, 64, 3, 92, CLAY[3]);
    }
    flags(b, 128, [6, 105], [0x3fa8a0, 0xf6be38]);
    b.rect(0, 160, 144, 24, CLAY[0]);
    sayIn(b, 0, 144, 164, 'BAGEL BROS', FIRE[2], 2, 2, GLOW);
    foot(b, 62, CLAY, 'shop', 'BAGELS', 4);
  }],
  // Ribs that end in points, and a crown of green copper.
  'ws-crown': without(132, 412, [[270, 60]], (b) => {
    const cu: Ramp = [0x2a4460, 0x3a6a78, 0x5a9890, 0x90c0a0, 0xf6e0a0];
    b.rect(65, 0, 3, 24, FIRE[2], GLOW);
    for (let j = 0; j < 62; j++) {
      const half = 3 + (j / 61) ** 1.4 * 40;
      b.rect(Math.round(66 - half), 20 + j, Math.round(half * 2), 1, cu[1]).rect(Math.round(66 - half), 20 + j, 3, 1, FIRE[2], GLOW).rect(Math.round(66 - half) + 3, 20 + j, Math.round(half * 0.5), 1, cu[3]).rect(Math.round(66 + half) - 3, 20 + j, 3, 1, FIRE[1], GLOW);
    }
    for (const y of [40, 60]) for (const x of [52, 66, 80]) if (y > 50 || x === 66) b.rect(x - 2, y, 5, 9, FIRE[2], GLOW);
    wall(b, 14, 82, 104, 330, PALE, 7);
    burn(b, 14, 82, 104, 330);
    wall(b, 0, 176, 132, 236, PALE, 7);
    burn(b, 0, 176, 132, 236);
    b.rect(18, 172, 96, 14, PALE[2]);
    for (let c = 0; c < 5; c++) {
      const x = 22 + c * 19;
      const h = 356 - 100;
      b.poly([[x, 106], [x + 5.5, 98], [x + 11, 106]], PALE[1]).rect(x, 106, 11, h - 6, PALE[1]);
      for (let y = 108, k = 0; y < 344; y += 22, k++) pane(b, x + 1, y, 9, 15, (c * 7 + k) % 29, { frame: PALE[0], rows: 1, glass: (c + k) % 4 === 1 ? EVENING : SHADY });
      b.rect(x - 5, 92, 3, 264, PALE[4]).poly([[x - 6, 92], [x - 3.5, 84], [x - 1, 92]], PALE[4]);
    }
    for (const x of [5, 115]) for (let y = 196, k = 0; y < 344; y += 30, k++) pane(b, x + 1, y, 10, 18, 20 + k, { frame: PALE[0], rows: 1, glass: SHADY });
    foot(b, 54, PALE, 'lobby');
  }),
  // Steel crosses from top to bottom.
  'ws-cross': [132, 232, (b) => {
    b.rect(0, 10, 132, 222, PLUM[1]);
    curtain(b, 5, 16, 122, 160, 12, 20, -0.12, PLUM);
    for (let k = 0; k < 2; k++) {
      const y = 16 + k * 80;
      for (let i = 0; i < 122; i++) {
        const t = Math.round((i / 121) * 80);
        b.rect(5 + i, y + t - 2, 1, 5, PLUM[0]).rect(5 + i, y + t - 3, 1, 2, PLUM[4]);
        b.rect(5 + i, y + 80 - t - 2, 1, 5, PLUM[0]).rect(5 + i, y + 80 - t - 3, 1, 2, PLUM[4]);
      }
      b.rect(5, y - 2, 122, 4, PLUM[0]).rect(5, y - 2, 122, 1, PLUM[4]);
    }
    burn(b, 0, 10, 132, 222);
    b.rect(24, 0, 3, 12, PLUM[0]).rect(98, 2, 3, 10, PLUM[0]).rect(97, 0, 5, 3, C.red, neon(9));
    foot(b, 52, PLUM, 'lobby');
  }],
  // Five storeys of balconies and laundry, a shop with tea.
  'ws-walkup': [108, 256, (b) => {
    b.rect(14, 4, 22, 22, CLAY[1]).rect(14, 4, 22, 3, FIRE[2], GLOW);
    b.vline(84, 0, 24, 0x2e2350).hline(78, 5, 13, 0x2e2350).hline(80, 10, 9, 0x2e2350);
    wall(b, 0, 24, 108, 232, DUST, 6);
    burn(b, 0, 24, 108, 232);
    for (let f = 0; f < 4; f++) {
      const y = 42 + f * 36;
      for (let c = 0; c < 4; c++) pane(b, 10 + c * 24, y, 15, 24, (f * 4 + c) % 29, { frame: 0xe8b09a, glass: (f + c) % 3 === 0 ? EVENING : SHADY });
      b.rect(30, y + 25, 48, 3, 0x2e2350);
      for (let x = 30; x < 78; x += 6) b.rect(x, y + 14, 2, 11, 0x2e2350);
      b.rect(30, y + 13, 48, 2, 0x2e2350);
    }
    b.line(6, 122, 104, 118, C.cream);
    for (const [x, c] of [[12, 0xf6be38], [26, 0x68d3d5], [80, 0xef709d], [92, C.cream]] as const) b.rect(x, 121, 10, 13, c).rect(x, 131, 10, 3, mix(c, 0x2e2350, 0.4));
    // Three cups instead of a word: the sign on the left says TEA already.
    foot(b, 64, DUST, 'shop', '', 3);
    for (const x of [30, 50, 70]) b.rect(x, 201, 9, 6, 0xffd98c, neon(3)).rect(x + 9, 202, 2, 3, 0xffd98c, neon(3)).rect(x - 1, 208, 11, 1, 0xffd98c, neon(3)).vline(x + 3, 198, 2, 0xffd98c, neon(3));
  }],
  // The grand old post office, all steps and flags.
  'ws-grand': [168, 216, (b) => {
    b.rect(24, 6, 120, 20, PALE[1]).rect(24, 6, 120, 3, FIRE[2], GLOW);
    wall(b, 0, 24, 168, 192, PALE, 7);
    band(b, 0, 22, 168, 13, PALE, 6);
    burn(b, 0, 22, 168, 194);
    b.rect(18, 48, 132, 118, PALE[0]);
    for (let i = 0; i < 4; i++) pane(b, 30 + i * 30, 58, 18, 100, i, { frame: PALE[1], arch: true, rows: 5, glass: [0xb0587c, 0xf0805e, 0xffae5a, 0xfff0b0] });
    for (let i = 0; i < 5; i++) b.rect(17 + i * 30, 46, 12, 122, PALE[2]).rect(17 + i * 30, 46, 3, 122, PALE[4]).rect(26 + i * 30, 46, 3, 122, PALE[1]).rect(14 + i * 30, 44, 18, 5, PALE[4]).rect(14 + i * 30, 164, 18, 6, PALE[4]);
    flags(b, 100, [2, 62, 122], [0xf0584c, 0xf6be38, 0x3fa8a0]);
    for (let j = 0; j < 11; j++) b.rect(0, 172 + j * 4, 168, 2, PALE[3]).rect(0, 174 + j * 4, 168, 2, PALE[1]);
  }],
};

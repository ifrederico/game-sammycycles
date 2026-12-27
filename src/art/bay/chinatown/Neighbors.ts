import { bust } from '../../BlockArt.ts';
import { Bitmap, mix } from '../../Bitmap.ts';
import { BIG, paintText, textWidth } from '../../Font.ts';
import { C, type Ramp } from '../../Palette.ts';
import type { House } from '../Pack.ts';
import { IRON, arch, blooms, bush, cat, courses, ladder, landing, pot, watering } from '../Yard.ts';
import { BRICK, DARK, OCHRE, ROSE, SEA, band, entrance, gallery, loft, moon, paper, wall } from './Houses.ts';
import { door, shop, type ShopName } from './Shops.ts';
import { bulbs, column, CREAM, GLOW, GOLD, JADE, LACQUER, lantern, lattice, neon, NIGHT, rail, roof, scroll, sign, STONE, TILE, TUBE, win } from './Tools.ts';

/** Behind the famous corners: tenements with iron stairs, a laundry, a school, an opera, and people who live over their shops. */

/** Walls, tiles, paint, and the shop if there is one. */
type Coat = readonly [wall: Ramp, tile: Ramp, paint: Ramp, shop?: ShopName];

const PLUM: Ramp = [0x3a2450, 0x573a6c, 0x7c5690, 0x9c78ac, 0xc8a8d0];
const SLATE: Ramp = [0x2a3458, 0x3f4f78, 0x5a70a0, 0x7c94c0, 0xb0c4e0];
const PINE: Ramp = [0x1f4a4c, 0x2f6a58, 0x4a8f68, 0x74b480, 0xacd8a4];
const BAMBOO: Ramp = [0x2f5a48, 0x4a7f4c, 0x74a856, 0xa4cc6c, 0xd8eca0];

const haus = (w: number, h: number, eaves: number, coats: readonly Coat[], draw: (b: Bitmap, c: Coat, v: number) => void): House => ({
  w, h, eaves, walls: coats.map(([r]) => r[2]), ...(coats.some((c) => c[3]) ? { shops: coats.map((c) => (c[3] ? `ct-${c[3]}` : '')) } : {}), draw: (b, v) => draw(b, coats[v]!, v),
});

/** A piece of wall with its lit and its shaded edge. */
const slab = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp): void => {
  b.rect(x, y, w, h, r[2]).vline(x, y, h, r[3]).vline(x + w - 1, y, h, r[1]);
};
const brick = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp): void => {
  courses(b, x, y, w, h, r, 4, 8);
  b.vline(x, y, h, r[3]).vline(x + w - 1, y, h, r[0]);
};
/** A window with the lamp on. */
const lamp = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp): void => {
  b.rect(x - 1, y - 1, w + 2, h + 2, r[1]).hline(x - 1, y - 1, w + 2, r[3]).vline(x - 1, y - 1, h + 2, r[3]);
  for (let j = 0; j < h; j++) b.hline(x, y + j, w, mix(0xffdc90, 0xe89a48, j / h), GLOW);
  b.vline(x + (w >> 1), y, h, r[1]).hline(x, y + 5, w, r[1]).hline(x, y + h - 5, w, r[1]);
};
/** A sill of light stone. */
const sill = (b: Bitmap, x: number, y: number, w: number, r: Ramp = CREAM): void => {
  b.hline(x, y, w, r[4]).hline(x, y + 1, w, r[1]);
};
/** An iron rail with a pattern of rings. */
const iron = (b: Bitmap, x: number, y: number, w: number, r: Ramp = IRON): void => {
  b.hline(x, y, w, r[4]).hline(x, y + 1, w, r[1]).hline(x, y + 8, w, r[3]).hline(x, y + 9, w, r[1]);
  for (let i = 0; i < w; i += 6) {
    b.vline(x + i, y + 1, 8, r[2]);
    if (i + 5 < w) b.hline(x + i + 2, y + 3, 3, r[2]).hline(x + i + 2, y + 6, 3, r[2]).rect(x + i + 2, y + 4, 1, 2, r[2]).rect(x + i + 4, y + 4, 1, 2, r[2]);
  }
};
/** Lanterns on a line between two points. */
const string = (b: Bitmap, x0: number, x1: number, y: number, n: number, sag = 4): void => {
  for (let x = x0; x <= x1; x++) b.px(x, y + Math.round(Math.sin(((x - x0) / (x1 - x0)) * Math.PI) * sag), 0x4b3a5c);
  for (let k = 1; k <= n; k++) {
    const u = k / (n + 1);
    lantern(b, Math.round(x0 + (x1 - x0) * u), y + Math.round(Math.sin(u * Math.PI) * sag), 7, k % 2 === 0);
  }
};
/** Stalks with rings, leaves in tufts. */
const bamboo = (b: Bitmap, x: number, y: number, h: number): void => {
  for (let j = 0; j < h; j++) b.rect(x + (j > h * 0.7 ? 1 : 0), y - j, 2, 1, j % 7 === 6 ? BAMBOO[4] : BAMBOO[2]).px(x + (j > h * 0.7 ? 1 : 0) + 1, y - j, BAMBOO[1]);
  for (let k = 0; k < h / 6; k++) {
    const v = y - h * 0.4 - k * 5;
    const s = k % 2 ? 1 : -1;
    if (v < y - h) break;
    b.line(x + 1, v, x + 1 + s * 6, v + 3, BAMBOO[3]).line(x + 1, v - 1, x + 1 + s * 5, v - 2, BAMBOO[2]);
  }
};
/** A word in tubes on a dark board. */
const word = (b: Bitmap, x: number, y: number, w: number, text: string, ink: readonly [number, number], face = 0x2c1c3a): void => {
  b.rect(x, y, w, 13, face).hline(x, y, w, GOLD[4]).hline(x, y + 1, w, GOLD[1]).hline(x, y + 12, w, GOLD[2]);
  paintText(b, x + Math.floor((w - textWidth(BIG, text)) / 2), y + 4, text, ink[0], BIG, neon(ink[1]));
};

export const NEIGHBORS: Readonly<Record<string, House>> = {
  /** Four floors of brick, the iron stairs in front of them, and on every landing what one family needs. */
  'ct-escape': haus(84, 176, 156, [[BRICK, TILE.green, JADE, 'fish'], [OCHRE, TILE.red, LACQUER, 'woks']], (b, [r, tile, p, s], v) => {
    const y = b.h;
    brick(b, 0, y - 164, 84, 164, r);
    b.rect(0, y - 170, 84, 8, CREAM[2]).hline(0, y - 170, 84, CREAM[4]).hline(0, y - 163, 84, CREAM[0]);
    for (let x = 3; x < 82; x += 6) b.rect(x, y - 168, 3, 4, tile[2]).hline(x, y - 168, 3, tile[4]);
    b.rect(28, y - 176, 28, 7, CREAM[2]).hline(28, y - 176, 28, CREAM[4]).vline(55, y - 176, 7, CREAM[1]).rect(33, y - 174, 18, 3, GOLD[2]).hline(33, y - 174, 18, GOLD[4]);
    for (let f = 0; f < 3; f++) {
      const g = y - 57 - f * 36;
      for (const [k, x] of [6, 69].entries()) {
        (f + k + v) % 3 === 0 ? lamp(b, x, g - 24, 9, 20, p) : lattice(b, x, g - 24, 9, 20, 3 + f * 4 + k, p);
        sill(b, x - 2, g - 3, 13);
      }
      for (const [k, x] of [26, 46].entries()) {
        (f * 2 + k + v) % 4 === 1 ? lamp(b, x, g - 26, 12, 25, p) : lattice(b, x, g - 26, 12, 25, 5 + f * 4 + k, p);
      }
      landing(b, 21, g, 42);
      if (f < 2) ladder(b, f % 2 ? 52 : 24, g - 36, f % 2 ? 36 : 40, g - 2);
    }
    // Shirts, cabbages in tubs, and a cat who owns the third floor.
    for (const [x, c] of [[24, 0xf6e8c8], [31, 0x7fc8d8], [38, 0xf08a7a]] as const) b.art(x, y - 128, ['cc.cc', 'ccccc', '.cccc', '.cccd', '.cccd', '.cccd', '.cccd'], { c, d: mix(c, C.navy, 0.25) });
    b.hline(22, y - 129, 24, 0xd8c8b8);
    pot(b, 54, y - 58, 8);
    pot(b, 47, y - 58, 5, 0x3a6ca8);
    pot(b, 23, y - 94, 9, 0x3a6ca8);
    if (v) cat(b, 50, y - 94, 0xf0e4d0, 0xfff5eb);
    band(b, y - 52, CREAM);
    shop(b, v ? 0 : 36, y - 48, s!);
    b.rect(v ? 48 : 0, y - 48, 36, 48, r[1]);
    entrance(b, v ? 54 : 6, y - 48, r, LACQUER, 21);
  }),

  /** The washing goes up to the roof by itself, or so the children say. */
  'ct-laundry': haus(72, 132, 74, [[SEA, TILE.blue, CREAM, 'laundry'], [PLUM, TILE.red, JADE, 'silk']], (b, [r, , p, s]) => {
    const y = b.h;
    wall(b, y - 92, r);
    for (const [k, x] of [6, 26, 46].entries()) {
      k === 1 ? lamp(b, x, y - 80, 16, 22, p) : lattice(b, x, y - 80, 16, 22, 4 + k, p);
      sill(b, x - 2, y - 57, 20);
      b.rect(x - 2, y - 84, 20, 3, LACQUER[2]).hline(x - 2, y - 84, 20, LACQUER[4]);
    }
    band(b, y - 52, CREAM);
    rail(b, 0, y - 98, 72, p, mix(r[0], C.navy, 0.3));
    band(b, y - 89, CREAM);
    // On the roof: three lines, sheets and shirts, one lamp, boxes with vegetables.
    for (const x of [2, 68]) b.rect(x, y - 130, 2, 32, 0x8a5a48).vline(x, y - 130, 32, 0xc88a60);
    b.hline(0, y - 130, 6, 0xc88a60).hline(66, y - 130, 6, 0xc88a60);
    for (const [v, sag] of [[y - 129, 2], [y - 116, 2]] as const) for (let x = 3; x < 69; x++) b.px(x, v + Math.round(Math.sin(((x - 3) / 66) * Math.PI) * sag), 0xb8a8b8);
    const cloth = (x: number, v: number, w: number, h: number, c: number): void => {
      b.rect(x, v, w, h, c).vline(x, v, h, mix(c, C.paper, 0.5)).vline(x + w - 1, v, h, mix(c, C.navy, 0.3)).vline(x + (w >> 1), v + 2, h - 2, mix(c, C.navy, 0.12)).hline(x, v + h, w - 2, mix(c, C.navy, 0.2));
    };
    cloth(7, y - 128, 13, 10, 0xf6ead8);
    cloth(22, y - 127, 9, 9, 0x7fc8d8);
    cloth(34, y - 127, 16, 10, 0xf6ead8);
    cloth(53, y - 128, 8, 8, 0xf0a0a8);
    for (const [x, c] of [[8, 0xe0584c], [18, 0xf6ead8], [28, 0xf0c050]] as const) b.art(x, y - 115, ['ccc.ccc', 'ccccccc', '.ccccd.', '.ccccd.', '.ccccd.', '.ccccd.', '.ccccd.', '.ccccd.'], { c, d: mix(c, C.navy, 0.25) });
    cloth(40, y - 114, 7, 12, 0x4a6ab0);
    cloth(50, y - 115, 11, 10, 0xa8d8b0);
    pot(b, 6, y - 97, 6);
    pot(b, 60, y - 97, 8, 0x3a6ca8);
    shop(b, 24, y - 48, s!);
    entrance(b, 0, y - 48, r, LACQUER, 11);
  }),

  /** Lessons in the afternoon, when the other school is over. Two wings, one gate, one tree. */
  'ct-school': haus(128, 106, 74, [[ROSE, TILE.blue, JADE]], (b, [r, tile, p]) => {
    const y = b.h;
    for (const [k, x] of [0, 84].entries()) {
      slab(b, x, y - 78, 44, 78, r);
      for (const [f, v] of [y - 68, y - 34].entries()) {
        for (let i = 0; i < 2; i++) {
          (f + i + k) % 3 === 1 ? lattice(b, x + 5 + i * 18, v, 15, 20, 3 + k * 5 + f * 2 + i, p) : lamp(b, x + 5 + i * 18, v, 15, 20, p);
          sill(b, x + 3 + i * 18, v + 21, 19);
        }
      }
      b.rect(x, y - 43, 44, 3, tile[2]).hline(x, y - 43, 44, tile[4]).hline(x, y - 41, 44, tile[0]);
      b.rect(x, y - 8, 44, 8, STONE[1]).hline(x, y - 8, 44, STONE[3]);
      // Paper stars that somebody has glued to the glass.
      for (const [i, c] of [[8, 0xff6248], [17, 0x5ad0a0], [27, 0x68a8f0]] as const) b.rect(x + i, y - 26, 2, 2, c, GLOW);
      roof(b, x, y - 78, 44, 11, tile, { lift: 6, top: 0.62, tube: TUBE.gold });
    }
    // Court: a gate with its own little roof, a round opening, a tree full of light.
    b.rect(44, y - 60, 40, 60, mix(r[0], C.navy, 0.35));
    b.oval(56, y - 62, 13, 11, PINE[1]).oval(70, y - 66, 13, 12, PINE[1]).oval(54, y - 65, 9, 7, PINE[2]).oval(68, y - 70, 9, 7, PINE[2]).oval(66, y - 73, 5, 3, PINE[3]).oval(52, y - 68, 4, 3, PINE[3]);
    for (const [i, j] of [[50, 60], [58, 67], [64, 60], [72, 71], [76, 62], [67, 78]] as const) b.rect(i, y - j, 2, 2, 0xffd868, GLOW);
    b.rect(62, y - 54, 3, 20, 0x5a3438);
    slab(b, 44, y - 37, 40, 37, CREAM);
    b.oval(64, y - 17, 15, 15, LACQUER[1]).oval(64, y - 17, 13.6, 13.6, LACQUER[3]).oval(64, y - 17, 12, 12, 0xf4b458, GLOW).oval(64, y - 19, 8, 7, 0xffdc98, GLOW);
    b.rect(52, y - 6, 24, 6, STONE[2]).hline(52, y - 6, 24, STONE[4]).hline(52, y - 3, 24, STONE[1]);
    // A bicycle has been leaned into the light.
    b.ring(60, y - 10, 3.6, 1, NIGHT).ring(69, y - 10, 3.6, 1, NIGHT).line(60, y - 10, 63, y - 14, 0xd8483c).line(63, y - 14, 68, y - 14, 0xd8483c).line(64, y - 10, 68, y - 14, 0xd8483c).line(69, y - 10, 67, y - 17, 0xd8483c).hline(61, y - 16, 4, NIGHT).hline(66, y - 17, 3, NIGHT);
    roof(b, 42, y - 37, 44, 8, tile, { lift: 5, top: 0.6, tube: TUBE.red });
    lantern(b, 49, y - 33, 7);
    lantern(b, 79, y - 33, 7);
  }),

  /** A round corner under a hat with eight sides. Flowers stand on every floor of it. */
  'ct-corner': haus(90, 190, 124, [[OCHRE, TILE.green, JADE, 'flowers'], [PLUM, TILE.gold, LACQUER, 'cookies']], (b, [r, tile, p, s], v) => {
    const y = b.h;
    slab(b, 0, y - 128, 52, 128, r);
    for (let x = 0; x < 48; x++) for (let j = 0; j < 8; j++) b.px(x, y - 134 + j, tile[x % 4 === 0 ? 3 : x % 4 === 3 ? 0 : j > 4 ? 2 : 1]);
    b.hline(0, y - 135, 48, GOLD[4]).hline(0, y - 126, 48, LACQUER[1]);
    for (const [f, q] of [y - 118, y - 84].entries()) for (const [k, x] of [6, 24].entries()) {
      (f + k + v) % 2 ? lattice(b, x, q, 12, 22, 3 + f * 2 + k, p) : lamp(b, x, q, 12, 22, p);
      sill(b, x - 2, q + 23, 16);
      if (f !== k) blooms(b, x - 1, q + 23, 14, [0xff7aa4, 0xffd868]);
    }
    // The tower: three faces, the left one in the light.
    const x = 46;
    b.shade(x - 3, y - 126, 3, 78, 0.75);
    for (const [q, h] of [[y - 156, 34], [y - 118, 34], [y - 80, 32]] as const) {
      b.rect(x, q, 9, h, r[4]).rect(x + 9, q, 20, h, r[3]).rect(x + 29, q, 9, h, r[1]);
      for (const at of [x, x + 9, x + 28, x + 37]) b.vline(at, q, h, LACQUER[2]);
      lattice(b, x + 2, q + 5, 5, h - 14, 9 + (h % 3), p);
      lamp(b, x + 12, q + 4, 14, h - 12, p);
      lattice(b, x + 31, q + 5, 5, h - 14, 12, p);
      rail(b, x - 2, q + h - 7, 42, p, mix(p[0], C.navy, 0.3));
      b.hline(x - 2, q + h + 2, 42, GOLD[2]);
    }
    roof(b, x - 7, y - 157, 52, 18, tile, { lift: 7, top: 0.16, tube: TUBE.gold, finial: true });
    for (const q of [y - 119, y - 81]) roof(b, x - 5, q, 48, 4, tile, { lift: 3, top: 0.86, tube: TUBE.red });
    lantern(b, x - 2, y - 116, 7, true);
    lantern(b, x - 2, y - 78, 7);
    band(b, y - 51, r);
    shop(b, 0, y - 48, s!);
    b.rect(48, y - 48, 42, 48, r[1]).vline(89, y - 48, 48, r[0]);
    lamp(b, 78, y - 34, 6, 19, p);
    entrance(b, 50, y - 48, r, v ? JADE : LACQUER, 17);
  }),

  /** A tea garden: from the pavement a wall, a round gate, and bamboo that is taller than both. */
  'ct-garden': haus(100, 106, 40, [[CREAM, TILE.green, LACQUER]], (b, [r, tile, p]) => {
    const y = b.h;
    // The pavilion behind the wall, open on all sides, a kettle on the table.
    b.rect(22, y - 72, 44, 40, 0x3a2a4c).rect(24, y - 68, 40, 20, 0xe8a048, GLOW).rect(24, y - 68, 40, 9, 0xffd080, GLOW);
    for (const x of [22, 36, 50, 63]) column(b, x, y - 74, 40);
    lantern(b, 44, y - 72, 11);
    bust(b, 32, y - 42, 12, { shirt: 0x3f7f80, hair: 0x2b2738, style: 'bun' });
    bust(b, 57, y - 42, 12, { shirt: 0xc8503c, hair: 0xd8d4d0, left: true, glasses: true });
    b.rect(38, y - 48, 12, 2, 0x6a3438).art(41, y - 53, ['..t..', '.ttt.t', 'tttttt', 'ttttt.', '.ttt..'], { t: 0x4fb0a0 });
    roof(b, 12, y - 77, 64, 17, tile, { lift: 8, top: 0.3, tube: TUBE.gold, finial: true });
    for (const [x, h] of [[80, 86], [86, 98], [92, 80], [4, 72], [9, 60]] as const) bamboo(b, x, y - 1, h);
    // The wall, white, with windows of tiles and a ridge along its top.
    slab(b, 0, y - 38, 100, 38, r);
    for (let x = 0; x < 100; x++) {
      const lift = Math.round(4 * Math.sin((x / 100) * Math.PI) ** 0.6);
      for (let j = 0; j < 5; j++) b.px(x, y - 40 - lift + j, tile[x % 4 === 0 ? 3 : x % 4 === 3 ? 0 : j > 2 ? 2 : 1]);
      b.px(x, y - 41 - lift, tile[4]);
      b.px(x, y - 35 - lift, r[0]);
    }
    b.oval(50, y - 18, 17, 17, p[1]).oval(50, y - 18, 15.6, 15.6, p[3]).oval(50, y - 18, 14, 14, 0x3f7a68).oval(50, y - 20, 11, 9, 0x74a878);
    // A path to the light in the back.
    for (let j = 0; j < 15; j++) b.hline(47 - (j >> 2), y - 18 + j, 6 + (j >> 1), j % 4 === 3 ? 0xb89a80 : 0xf0dcb0);
    b.rect(46, y - 27, 8, 10, 0xffd890, GLOW).hline(44, y - 28, 12, tile[2]).hline(43, y - 27, 14, tile[4]);
    b.rect(38, y - 4, 24, 4, STONE[2]).hline(38, y - 4, 24, STONE[4]).hline(36, y - 2, 28, STONE[3]).hline(36, y - 1, 28, STONE[1]);
    for (const x of [8, 78]) {
      b.rect(x, y - 29, 14, 14, p[1]).rect(x + 1, y - 28, 12, 12, 0x2c1c3a);
      for (let i = 0; i < 12; i += 4) for (let j = 0; j < 12; j += 4) b.ring(x + 3 + i, y - 26 + j, 2.4, 0.8, p[3]);
    }
    lantern(b, 29, y - 30, 7);
    lantern(b, 71, y - 30, 7);
    bush(b, 24, y, 12, 8, PINE);
    bush(b, 84, y, 16, 10, PINE);
    b.oval(13, y - 4, 7, 5, STONE[1]).oval(11, y - 5, 4, 3, STONE[3]);
  }),

  /** As wide as one room and five of them high. All night long the sign says what the family is proud of. */
  'ct-slim': haus(36, 172, 146, [[ROSE, TILE.green, JADE], [SLATE, TILE.gold, LACQUER]], (b, [r, tile, p], v) => {
    const y = b.h;
    slab(b, 0, y - 150, 36, 150, r);
    roof(b, 0, y - 152, 36, 11, tile, { lift: 6, top: 0.5, tube: TUBE.pink, finial: true });
    for (const [f, q] of [y - 142, y - 110, y - 78].entries()) {
      (f + v) % 2 ? lamp(b, 4, q, 11, 22, p) : lattice(b, 4, q, 11, 22, 3 + f, p);
      iron(b, 1, q + 16, 17, p);
      b.hline(1, q + 26, 17, r[0]);
    }
    scroll(b, 18, y - 140, v ? ['大', '吉', '平', '安'] : ['金', '山', '月'], v ? TUBE.cyan : TUBE.gold, v ? TUBE.pink : TUBE.green);
    lattice(b, 23, y - 77, 8, 20, 9, p);
    band(b, y - 47, r);
    b.rect(0, y - 44, 36, 44, r[1]).vline(0, y - 44, 44, r[2]).vline(35, y - 44, 44, r[0]);
    door(b, 5, y - 34, v ? JADE : LACQUER, 13, 30);
    b.rect(5, y - 41, 12, 5, 0xffd890, GLOW).hline(4, y - 42, 14, GOLD[3]);
    b.rect(2, y - 4, 18, 2, STONE[3]).rect(0, y - 2, 22, 2, STONE[2]);
    lamp(b, 23, y - 34, 8, 19, p);
    lantern(b, 27, y - 47, 7, v === 1);
    pot(b, 25, y, 9, 0x3a6ca8);
  }),

  /** The temple is on the top floor, nearest to heaven. One climbs three stairs and smells it after the first. */
  'ct-temple': haus(100, 164, 100, [[OCHRE, TILE.green, LACQUER], [BRICK, TILE.gold, JADE]], (b, [r, tile, p], v) => {
    const y = b.h;
    slab(b, 0, y - 108, 100, 108, r);
    // Up there: a deep veranda, gold in the back, lanterns in a row, and incense in a bronze bowl.
    b.rect(3, y - 140, 94, 34, DARK).rect(20, y - 136, 60, 28, 0x9c2f38);
    for (let k = 0; k < 6; k++) b.rect(22 + k * 10, y - 134, 7, 25, k === 2 || k === 3 ? 0xffc860 : 0xd87a38, GLOW).rect(23 + k * 10, y - 126, 5, 1, 0x7a2438).rect(23 + k * 10, y - 118, 5, 1, 0x7a2438);
    for (const x of [4, 18, 79, 93]) column(b, x, y - 140, 34);
    for (let k = 0; k < 5; k++) lantern(b, 26 + k * 12, y - 139, k === 2 ? 11 : 9, k % 2 === 1);
    rail(b, 2, y - 113, 96, p, mix(p[0], C.navy, 0.3));
    b.rect(43, y - 120, 14, 5, GOLD[2]).hline(42, y - 120, 16, GOLD[4]).rect(45, y - 115, 2, 2, GOLD[1]).rect(53, y - 115, 2, 2, GOLD[1]);
    for (const [i, k] of [[46, 0], [50, 1], [54, 2]] as const) b.vline(i, y - 124, 4, 0xd8483c).px(i, y - 125, 0xffe08a, neon(16 + k));
    roof(b, 0, y - 142, 100, 13, tile, { lift: 8, top: 0.76, tube: TUBE.gold, finial: true });
    b.hline(2, y - 104, 96, GOLD[2]);
    // Two floors of plain balconies.
    for (const [f, q] of [y - 100, y - 68].entries()) {
      if (f) for (const [k, x] of [8, 26, 62, 80].entries()) {
        (k + v) % 3 === 1 ? lamp(b, x, q, 12, 18, p) : lattice(b, x, q, 12, 18, 6 + k, p);
        sill(b, x - 2, q + 19, 16);
      } else {
        for (const [k, x] of [7, 24, 41, 58, 80].entries()) (k + v) % 4 === 2 ? lamp(b, x, q + 2, 12, 26, p) : lattice(b, x, q + 2, 12, 26, 12 + k, p);
        iron(b, 1, q + 20, 98, p);
        b.rect(0, q + 30, 100, 2, r[4]).hline(0, q + 32, 100, r[0]);
        pot(b, 34, q + 29, 7, 0x3a6ca8);
        pot(b, 72, q + 29, 9);
      }
    }
    // A shrine of light between the doors.
    b.rect(43, y - 68, 14, 19, 0x5c1f30).frame(43, y - 68, 14, 19, GOLD[2]);
    sign(b, 45, y - 64, '天', TUBE.gold[0], neon(TUBE.gold[1]));
    band(b, y - 47, r);
    b.rect(0, y - 43, 100, 43, r[1]).vline(0, y - 43, 43, r[2]).vline(99, y - 43, 43, r[0]);
    b.rect(30, y - 40, 40, 40, LACQUER[1]).rect(33, y - 37, 34, 33, 0x4a1c30);
    for (const x of [36, 51]) door(b, x + 1, y - 34, LACQUER, 18 + (x & 1), 30);
    b.rect(31, y - 4, 38, 2, STONE[3]).rect(28, y - 2, 44, 2, STONE[2]);
    for (const x of [30, 67]) column(b, x, y - 43, 40);
    roof(b, 24, y - 43, 52, 6, tile, { lift: 4, top: 0.8, tube: TUBE.red });
    for (const x of [6, 78]) {
      lamp(b, x, y - 33, 16, 18, p);
      for (let i = 0; i < 16; i += 3) b.vline(x + i, y - 33, 18, IRON[1]);
      b.rect(x - 2, y - 7, 20, 7, STONE[1]).hline(x - 2, y - 7, 20, STONE[3]);
    }
  }),

  /** The lodge: a front of 1911 with a scroll on its forehead, columns two floors high, and not one curved tile. */
  'ct-lodge': haus(88, 152, 112, [[SEA, TILE.red, CREAM], [CREAM, TILE.green, JADE]], (b, [r, tile, p], v) => {
    const y = b.h;
    slab(b, 0, y - 122, 88, 122, r);
    const t = v ? [0x1f5a58, 0x2f7f70, 0x4aa88c, 0x74c8a4, 0xb0ecc8] as const : CREAM;
    // The scroll: two waves that meet under a shell.
    for (let x = 0; x < 88; x++) {
      const d = Math.abs(x + 0.5 - 44);
      const top = d < 12 ? 16 + Math.round(9 * Math.sqrt(1 - (d / 12.4) ** 2)) : d < 30 ? 15 - Math.round(((d - 12) / 18) ** 0.6 * 11) : d < 34 ? 7 : 2;
      b.vline(x, y - 122 - top, top + 1, r[2]).rect(x, y - 122 - top, 1, 3, t[2]).rect(x, y - 122 - top, 1, 1, t[4]).px(x, y - 119 - top, r[1]);
    }
    for (const x of [27, 58]) b.ring(x + 1, y - 126, 4, 1.6, t[3]).px(x, y - 127, t[4]);
    b.oval(44, y - 133, 7, 7, t[2]).oval(44, y - 133, 5.6, 5.6, 0x5c1f30).ring(44, y - 133, 3, 1.2, TUBE.gold[0], neon(TUBE.gold[1]));
    for (const x of [1, 81]) b.rect(x, y - 130, 6, 9, t[2]).vline(x, y - 130, 9, t[4]).vline(x + 5, y - 130, 9, t[1]).hline(x - 1, y - 131, 8, t[4]).oval(x + 3, y - 133, 2.6, 2.6, t[3]);
    b.rect(0, y - 121, 88, 6, t[2]).hline(0, y - 121, 88, t[4]).hline(0, y - 116, 88, t[0]);
    for (let x = 2; x < 86; x += 5) b.rect(x, y - 119, 3, 2, tile[2]);
    // Two storeys behind four columns.
    b.rect(4, y - 113, 80, 64, mix(r[1], r[0], 0.6));
    for (const [f, q] of [y - 109, y - 78].entries()) for (const [k, x] of [12, 37, 62].entries()) {
      b.rect(x - 2, q - 2, 18, 26, t[1]);
      (f + k + v) % 3 === 0 ? lamp(b, x, q, 14, 22, p) : lattice(b, x, q, 14, 22, 5 + f * 3 + k, p);
    }
    iron(b, 5, y - 92, 78);
    b.rect(4, y - 82, 80, 2, t[3]).hline(4, y - 80, 80, r[0]);
    iron(b, 5, y - 61, 78);
    for (const x of [4, 29, 54, 79]) {
      b.rect(x, y - 113, 5, 63, t[2]).vline(x, y - 113, 63, t[3]).vline(x + 1, y - 113, 63, t[4]).vline(x + 4, y - 113, 63, t[1]);
      b.rect(x - 1, y - 114, 7, 3, t[3]).hline(x - 1, y - 114, 7, t[4]).rect(x - 1, y - 52, 7, 3, t[2]);
    }
    band(b, y - 50, r);
    // Ground floor of rough stone: three arches and a pair of lamps.
    courses(b, 0, y - 46, 88, 46, STONE, 6, 14);
    for (const [k, x] of [17, 44, 71].entries()) {
      arch(b, x, y - 28, 11, 11, STONE[4]);
      b.rect(x - 11, y - 28, 22, 28, STONE[3]).vline(x + 10, y - 28, 28, STONE[0]);
      arch(b, x, y - 28, 9, 9, 0xf4b458, GLOW);
      for (const i of [-4, 0, 4]) b.vline(x + i, y - 36, 8, p[0]);
      b.rect(x - 9, y - 28, 18, 28, k === 1 ? LACQUER[1] : 0x2c1c3a);
      if (k === 1) {
        b.rect(x - 8, y - 27, 7, 24, LACQUER[2]).vline(x - 8, y - 27, 24, LACQUER[3]).rect(x + 1, y - 27, 7, 24, LACQUER[2]).vline(x + 1, y - 27, 24, LACQUER[3]);
        for (let j = 0; j < 5; j++) for (const i of [-6, -4, 3, 5]) b.px(x + i, y - 24 + j * 4, GOLD[4]);
        b.rect(x - 2, y - 15, 1, 3, GOLD[3]).rect(x + 1, y - 15, 1, 3, GOLD[3]).rect(x - 10, y - 3, 20, 3, STONE[4]).hline(x - 10, y - 1, 20, STONE[1]);
      } else lamp(b, x - 8, y - 27, 16, 22, p);
    }
    lantern(b, 31, y - 36, 9);
    lantern(b, 58, y - 36, 9);
  }),

  /** The opera. One hears the gongs as far as the cable car. */
  'ct-opera': { ...haus(108, 162, 100, [[LACQUER, TILE.green, JADE], [PLUM, TILE.gold, LACQUER]], (b, [r, tile, p]) => {
    const y = b.h;
    slab(b, 6, y - 122, 96, 122, r);
    slab(b, 0, y - 60, 108, 60, r);
    // A stage of light over the entrance: a fan as wide as the house, between two roofs.
    roof(b, 22, y - 140, 64, 12, tile, { lift: 7, top: 0.5, tube: TUBE.gold, finial: true });
    b.rect(30, y - 138, 48, 16, r[1]);
    roof(b, 2, y - 122, 104, 9, tile, { lift: 7, top: 0.84, tube: TUBE.gold });
    paper(b, y - 119, b.w);
    b.rect(0, y - 119, 6, 6, 0, 0).rect(102, y - 119, 6, 6, 0, 0);
    b.rect(12, y - 110, 84, 46, 0x2c1c3a).frame(12, y - 110, 84, 46, GOLD[2]);
    for (let k = 0; k <= 12; k++) {
      const a = Math.PI * (0.08 + (k / 12) * 0.84);
      const c = [TUBE.pink, TUBE.gold, TUBE.cyan][k % 3]!;
      const [x0, y0] = [54 - Math.cos(a) * 9, y - 70 - Math.sin(a) * 8];
      const [x1, y1] = [54 - Math.cos(a) * 36, y - 70 - Math.sin(a) * 34];
      const n = 40;
      for (let i = 0; i <= n; i++) b.px(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c[0], neon(c[1]));
    }
    for (let i = 0; i <= 120; i++) {
      const a = Math.PI * (0.08 + (i / 120) * 0.84);
      const wave = Math.sin((i / 120) * Math.PI * 12) * 1.4;
      b.px(Math.round(54 - Math.cos(a) * (37 + wave)), Math.round(y - 70 - Math.sin(a) * (35 + wave)), TUBE.red[0], neon(TUBE.red[1]));
      b.px(Math.round(54 - Math.cos(a) * 24), Math.round(y - 70 - Math.sin(a) * 23), TUBE.gold[0], neon(TUBE.gold[1]));
    }
    b.oval(54, y - 68, 3, 3, GOLD[2]);
    for (let k = 0; k < 4; k++) lantern(b, [18, 90, 18, 90][k]!, y - 107 + (k > 1 ? 16 : 0), 9, k % 3 === 0);
    // Marquee.
    word(b, 14, y - 62, 80, 'OPERA', TUBE.gold, 0x5c1f30);
    for (let x = 16; x < 93; x += 4) if (x < 36 || x > 70) b.rect(x, y - 56, 2, 2, 0xffe06a, neon(16 + ((x >> 2) & 3)));
    b.rect(8, y - 49, 92, 4, tile[2]).hline(8, y - 49, 92, tile[4]).hline(8, y - 46, 92, tile[0]);
    for (let x = 10; x < 99; x += 4) b.vline(x, y - 48, 2, tile[0]);
    b.shade(8, y - 45, 92, 2, 0.6);
    // Foyer with a curtain; programs on both sides, clouds and waves on them.
    b.rect(24, y - 43, 60, 43, 0x5a2030).rect(26, y - 41, 56, 4, 0xffd890, GLOW);
    for (const [k, x] of [27, 41, 55, 69].entries()) door(b, x, y - 34, p, 20 + k, 30);
    b.rect(24, y - 4, 60, 2, STONE[3]).rect(22, y - 2, 64, 2, STONE[2]);
    for (const x of [22, 83]) column(b, x, y - 45, 43);
    for (const [k, x] of [3, 88].entries()) {
      b.rect(x, y - 40, 17, 28, GOLD[2]).rect(x + 1, y - 39, 15, 26, k ? 0x2f6f8c : 0x8a2f4c);
      b.oval(x + 11, y - 34, 3.4, 3.4, 0xffd868, GLOW);
      for (let j = 0; j < 3; j++) for (let i = 0; i < 15; i++) if ((i + j * 3) % 6 < 4) b.px(x + 1 + i, y - 22 + j * 3 - ((i + j * 3) % 6 === 1 || (i + j * 3) % 6 === 2 ? 1 : 0), k ? 0xa8e0e8 : 0xffb0a0);
      b.rect(x, y - 8, 17, 8, r[1]).hline(x, y - 8, 17, r[4]);
    }
  }), shops: ['ct-stage', 'ct-stage'] },

  /** Under the canvas it is always market day, even at ten in the evening. */
  'ct-market': { ...haus(116, 88, 46, [[JADE, TILE.red, LACQUER]], (b, [r, tile, p]) => {
    const y = b.h;
    slab(b, 0, y - 66, 116, 66, r);
    // A low upper floor, windows in one long row, and a roof garden of crates.
    for (let k = 0; k < 7; k++) (k * 3) % 4 === 1 ? lamp(b, 5 + k * 16, y - 60, 10, 9, p) : lattice(b, 5 + k * 16, y - 60, 10, 9, 3 + k, p);
    b.rect(0, y - 68, 116, 3, CREAM[3]).hline(0, y - 68, 116, CREAM[4]).hline(0, y - 65, 116, r[0]);
    for (const [x, w] of [[4, 22], [31, 16], [84, 26]] as const) {
      b.rect(x, y - 74, w, 6, 0x9a5a44).hline(x, y - 74, w, 0xd89a6c).hline(x, y - 71, w, 0x6a3a3c);
      for (let i = 1; i < w - 3; i += 5) b.oval(x + i + 2, y - 76, 2.6, 2.4, i % 2 ? 0x74b45c : 0x4a8f5c).px(x + i + 1, y - 77, 0xb8dc88);
    }
    word(b, 50, y - 87, 30, 'FRUIT', TUBE.green);
    for (const x of [53, 75]) b.vline(x, y - 74, 6, IRON[2]);
    // Open to the street, bulbs over everything.
    b.rect(2, y - 46, 112, 46, 0x5a2c3c);
    for (let j = 0; j < 30; j++) b.hline(3, y - 44 + j, 110, mix(0xffc870, 0xb85a48, j / 30), GLOW);
    for (let x = 0; x < 116; x++) {
      const k = Math.floor(x / 6) % 2;
      const c = k ? CREAM : tile;
      b.rect(x, y - 48, 1, 8, c[2]).rect(x, y - 48, 1, 1, c[4]).px(x, y - 41, c[1]);
      if (x % 6 > 0 && x % 6 < 5) b.px(x, y - 40, c[1]);
    }
    for (let x = 8; x < 112; x += 14) b.vline(x, y - 40, 3, 0x3a2440).rect(x - 1, y - 37, 3, 3, 0xfff3c8, GLOW);
    for (const [x, o] of [[24, { shirt: 0xf0c050, hair: 0x2b2738, style: 'cap', hat: 0x3a6ca8, apron: 0xf4ead8 }], [66, { shirt: 0xc8503c, hair: 0xd8d4d0, style: 'bun', apron: 0x3f7f80 }], [98, { shirt: 0x3f7f80, hair: 0x2b2738, left: true, apron: 0xf4ead8 }]] as const) bust(b, x, y - 14, 15, o);
    const heap = (x: number, v: number, w: number, c: number, s = 2): void => {
      for (let j = 0; j < 2; j++) for (let i = 0; i * s * 2 < w - s; i++) b.oval(x + s + i * s * 2 + (j ? 0 : s * 0.6), v - 2 + j * 2, s, s, j ? c : mix(c, C.paper, 0.2)).px(x + s - 1 + i * s * 2, v - 3 + j * 2, mix(c, C.paper, 0.6));
      b.rect(x, v + 1, w, 5, 0x9a5a44).hline(x, v + 1, w, 0xe0a878).hline(x, v + 3, w, 0x6a3a3c);
    };
    for (const [x, w, c, s] of [[4, 17, 0xf08a2c, 2], [22, 15, 0xe83c4c, 1.6], [38, 19, 0x8ac848, 2.4], [58, 15, 0xffd868, 2], [74, 18, 0xe86a8c, 2], [93, 19, 0xf0a030, 2.4]] as const) heap(x, y - 15, w, c, s);
    for (const [x, w, c, s] of [[3, 22, 0x5aa04c, 2.8], [26, 18, 0xffd868, 2], [45, 22, 0xd84a3c, 2.2], [68, 17, 0xa85ab0, 1.6], [86, 27, 0x74b45c, 3]] as const) heap(x, y - 6, w, c, s);
    for (const x of [0, 113]) b.rect(x, y - 40, 3, 40, r[2]).vline(x, y - 40, 40, r[4]).vline(x + 2, y - 40, 40, r[0]);
  }), shops: ['ct-stall'] },

  /** Glass from wall to wall, the way they build them in warmer harbours. Every evening at eight she waters the orchids. */
  'ct-winter': haus(66, 156, 124, [[ROSE, TILE.gold, JADE, 'sweets'], [SEA, TILE.red, CREAM, 'books']], (b, [r, tile, p, s], v) => {
    const y = b.h;
    slab(b, 0, y - 138, 66, 138, r);
    b.rect(0, y - 144, 66, 7, tile[2]).hline(0, y - 144, 66, tile[4]).hline(0, y - 138, 66, tile[0]);
    for (let x = 1; x < 66; x += 4) b.vline(x, y - 143, 5, tile[0]).vline(x + 1, y - 143, 5, tile[3]);
    roof(b, 15, y - 145, 36, 6, tile, { lift: 4, top: 0.4, tube: TUBE.cyan });
    for (let f = 0; f < 3; f++) {
      const q = y - 135 + f * 28;
      const lit = (f + v) % 3 === 1;
      // Each floor a band of panes, open here and there, and a painted parapet below.
      b.rect(3, q, 60, 27, p[1]).hline(3, q, 60, p[3]);
      for (let k = 0; k < 6; k++) {
        const x = 5 + k * 10;
        for (let j = 0; j < 15; j++) for (let i = 0; i < 8; i++) b.px(x + i, q + 2 + j, lit ? mix(0xffdc90, 0xe89a48, j / 15) : i + j < 5 ? 0x7f9fb6 : 0x4d6684, lit ? GLOW : win(5 + f * 6 + k));
        b.hline(x, q + 6, 8, p[2]).vline(x + 8, q + 1, 17, p[3]).vline(x + 9, q + 1, 17, p[1]);
      }
      b.rect(3, q + 18, 60, 8, p[2]).hline(3, q + 18, 60, p[4]).hline(3, q + 25, 60, p[0]);
      for (let k = 0; k < 6; k++) b.rect(5 + k * 10, q + 20, 7, 4, tile[f % 2 ? 2 : 1]).hline(5 + k * 10, q + 20, 7, tile[3]);
      if (lit) {
        watering(b, 26, q + 18, 0x3f7f80, 0x2b2738);
        for (const x of [9, 17, 46, 55]) b.vline(x, q + 10, 8, 0x3f8a5c).rect(x - 1, q + 9, 3, 2, 0xff7aa4).rect(x, q + 12, 3, 2, 0xffb0c8);
      }
    }
    band(b, y - 51, r);
    b.rect(48, y - 48, 18, 48, r[1]).vline(65, y - 48, 48, r[0]);
    door(b, 51, y - 34, v ? LACQUER : JADE, 27, 31);
    b.rect(51, y - 42, 12, 5, 0xffd890, GLOW).hline(50, y - 43, 14, GOLD[3]);
    b.rect(49, y - 3, 16, 3, STONE[3]).hline(49, y - 1, 16, STONE[1]);
    shop(b, 0, y - 48, s!);
  }),

  /** The bank that never closed: stone up to the cornice, and then the architect went home and dreamed. */
  'ct-bank': haus(88, 118, 68, [[CREAM, TILE.green, LACQUER], [SLATE, TILE.gold, LACQUER]], (b, [r, tile, p], v) => {
    const y = b.h;
    const t = v ? SLATE : STONE;
    courses(b, 0, y - 78, 88, 78, t, 6, 13);
    b.rect(16, y - 100, 56, 24, r[2]).vline(16, y - 100, 24, r[4]).vline(71, y - 100, 24, r[1]);
    for (let k = 0; k < 4; k++) lamp(b, 21 + k * 12, y - 93, 9, 13, p);
    roof(b, 8, y - 98, 72, 12, tile, { lift: 7, top: 0.56, tube: TUBE.gold, finial: true });
    roof(b, 0, y - 77, 88, 7, tile, { lift: 5, top: 0.86, tube: TUBE.green });
    paper(b, y - 74, 88);
    // Two tall windows and a door as high as they are, columns in between.
    for (const [k, x] of [12, 38, 66].entries()) {
      b.rect(x - 4, y - 62, 20, k === 1 ? 62 : 50, t[1]).hline(x - 4, y - 62, 20, t[4]);
      if (k === 1) {
        b.rect(x - 2, y - 58, 16, 22, 0x5c1f30).frame(x - 2, y - 58, 16, 22, GOLD[2]);
        sign(b, x, y - 53, '金', TUBE.gold[0], neon(TUBE.gold[1]));
        door(b, x, y - 34, LACQUER, 13, 30);
        b.rect(x - 4, y - 4, 20, 2, STONE[3]).rect(x - 8, y - 2, 28, 2, STONE[2]);
      } else {
        lattice(b, x - 1, y - 58, 14, 40, 4 + k, p);
        lamp(b, x - 1, y - 40, 14, 22, p);
        rail(b, x - 3, y - 21, 18, JADE, mix(JADE[0], C.navy, 0.3));
      }
    }
    for (const x of [1, 28, 55, 82]) {
      b.rect(x, y - 67, 5, 63, t[2]).vline(x, y - 67, 63, t[3]).vline(x + 1, y - 67, 63, t[4]).vline(x + 4, y - 67, 63, t[1]);
      b.rect(x - 1, y - 68, 7, 4, GOLD[2]).hline(x - 1, y - 68, 7, GOLD[4]).rect(x - 1, y - 6, 7, 6, t[1]).hline(x - 1, y - 6, 7, t[4]);
    }
    lantern(b, 25, y - 62, 7);
    lantern(b, 62, y - 62, 7);
  }),

  /** Every clock in this tower was a present, and none of them could be refused. */
  'ct-clock': haus(56, 182, 100, [[BRICK, TILE.gold, JADE, 'clocks'], [SEA, TILE.red, CREAM, 'tea']], (b, [r, tile, p, s]) => {
    const y = b.h;
    brick(b, 0, y - 108, 56, 108, r);
    brick(b, 11, y - 152, 34, 46, r);
    roof(b, 5, y - 153, 46, 14, tile, { lift: 7, top: 0.3, tube: TUBE.gold, finial: true });
    b.oval(28, y - 131, 13, 13, GOLD[1]).oval(28, y - 131, 12, 12, GOLD[3]).oval(28, y - 131, 10.4, 10.4, 0xfff0c8, GLOW);
    for (let k = 0; k < 12; k++) b.rect(27.5 + Math.sin((k / 12) * 6.283) * 8.4, y - 131.5 - Math.cos((k / 12) * 6.283) * 8.4, 1, k % 3 ? 1 : 2, NIGHT);
    b.line(28, y - 131, 28, y - 138, NIGHT).line(28, y - 131, 32, y - 128, NIGHT).rect(27, y - 132, 2, 2, LACQUER[2]);
    roof(b, 0, y - 109, 56, 6, tile, { lift: 5, top: 0.8, tube: TUBE.red });
    lantern(b, 5, y - 105, 7);
    lantern(b, 50, y - 105, 7);
    for (const [k, x] of [12, 25, 38].entries()) k === 1 ? lamp(b, x, y - 100, 7, 18, p) : lattice(b, x, y - 100, 7, 18, 4 + k, p);
    gallery(b, 4, y - 79, 48, 26, 2, p, 8);
    band(b, y - 51, CREAM);
    b.rect(0, y - 48, 4, 48, r[1]).rect(52, y - 48, 4, 48, r[0]);
    shop(b, 4, y - 48, s!);
  }),

  /** One storey and a half, tin roof, and the whole stock on the outside. */
  'ct-shed': haus(60, 92, 44, [[SLATE, TILE.red, GOLD, 'woks'], [OCHRE, TILE.blue, JADE, 'vases']], (b, [r, tile, p, s], v) => {
    const y = b.h;
    slab(b, 0, y - 62, 60, 62, r);
    // A lean roof with a dormer that wanted to be a pavilion.
    for (let j = 0; j < 12; j++) for (let x = 6 - (j >> 1); x < 54 + (j >> 1); x++) b.px(x, y - 73 + j, tile[x % 5 === 0 ? 3 : x % 5 === 4 ? 0 : j > 8 ? 2 : 1]);
    b.hline(6, y - 74, 48, tile[4]).hline(0, y - 61, 60, TUBE.gold[0], neon(TUBE.gold[1])).hline(0, y - 60, 60, LACQUER[1]);
    loft(b, 20, y - 77, 20, 12, 4);
    roof(b, 13, y - 78, 34, 6, tile, { lift: 4, top: 0.34, tube: TUBE.pink });
    // The stock.
    if (v) for (const [k, x] of [2, 10, 41, 49].entries()) b.art(x + 1, y - 59, ['..ww..', '..bb..', '.wwww.', 'wwwwwg', 'bwwbwg', 'wbbwbg', 'wwwwgg', '.wwgg.', '..bb..'], { w: 0xfff6ea, b: k % 2 ? 0x2f8f94 : 0x3a6cc8, g: 0xc8b8d0 });
    else for (const [x, q] of [[6, 5], [17, 4], [43, 4], [53, 5]] as const) b.oval(x + 0.5, y - 54, q, q, NIGHT).oval(x, y - 54.5, q - 1.4, q - 1.4, 0x5a5a80).px(x - 2, y - 56, 0xd0d0e8);
    for (const x of [26, 31]) b.vline(x + 1, y - 59, 6, IRON[2]).oval(x + 1.5, y - 52, 2, 2, p[2]).px(x + 1, y - 53, p[4]);
    b.rect(48, y - 48, 12, 48, r[1]).vline(59, y - 48, 48, r[0]);
    for (let k = 0; k < 4; k++) b.rect(49, y - 10 + (k % 2) * 5 - (k > 1 ? 10 : 0), 10, 5, 0x9a5a44).hline(49, y - 10 + (k % 2) * 5 - (k > 1 ? 10 : 0), 10, 0xd89a6c);
    b.oval(52, y - 22, 2.6, 2.4, 0x74b45c).oval(56, y - 22, 2.4, 2.2, 0x4a8f5c);
    lantern(b, 54, y - 47, 9);
    shop(b, 0, y - 48, s!);
  }),

  /** Two houses of one family, an alley between them, and a bridge so that nobody has to put on shoes for a visit. */
  'ct-bridge': haus(116, 150, 114, [[CREAM, TILE.red, JADE], [BRICK, TILE.green, LACQUER]], (b, [r, tile, p], v) => {
    const y = b.h;
    // What one sees of the alley: steps, a lamp far back, lanterns on strings.
    for (let j = 0; j < 92; j++) b.hline(42, y - 92 + j, 32, mix(0x3a2f6c, 0x8a4a6c, j / 92));
    b.rect(46, y - 58, 24, 58, 0x3a2448).rect(49, y - 43, 6, 9, 0xe8a048, GLOW).rect(61, y - 43, 6, 9, 0xffc870, GLOW);
    b.rect(53, y - 29, 10, 16, 0xffc870, GLOW).frame(52, y - 30, 12, 17, 0x7a3a4c).vline(57, y - 29, 16, 0x7a3a4c);
    for (let k = 0; k < 5; k++) b.rect(44 - k * 0.5, y - 14 + k * 3, 28 + k, 3, STONE[k % 2 ? 1 : 2]).hline(44, y - 14 + k * 3, 28, STONE[3]);
    string(b, 42, 74, y - 62, 3, 3);
    slab(b, 0, y - 132, 44, 132, r);
    slab(b, 72, y - 106, 44, 106, v ? OCHRE : ROSE);
    b.shade(72, y - 104, 3, 104, 0.8);
    roof(b, 0, y - 133, 44, 11, tile, { lift: 6, top: 0.5, tube: TUBE.gold });
    roof(b, 72, y - 107, 44, 9, TILE.green === tile ? TILE.blue : TILE.green, { lift: 5, top: 0.7, tube: TUBE.pink });
    for (const [f, q] of [y - 125, y - 94, y - 63].entries()) for (const [k, x] of [6, 25].entries()) {
      (f + k + v) % 3 === 0 ? lamp(b, x, q, 12, 20, p) : lattice(b, x, q, 12, 20, 3 + f * 2 + k, p);
      if (f === 1) iron(b, x - 3, q + 13, 18, p);
      else sill(b, x - 2, q + 21, 16);
    }
    for (const [f, q] of [y - 96, y - 65].entries()) for (const [k, x] of [79, 98].entries()) {
      (f + k + v) % 2 ? lattice(b, x, q, 11, 20, 10 + f * 2 + k, LACQUER) : lamp(b, x, q, 11, 20, LACQUER);
      sill(b, x - 2, q + 21, 15);
      if (f && k) blooms(b, x - 1, q + 21, 13, [0xff7aa4, 0xffd868]);
    }
    // The bridge with its own small roof.
    b.rect(40, y - 88, 36, 17, 0x3a2438).rect(42, y - 86, 32, 9, 0xffc870, GLOW);
    for (const x of [42, 53, 64, 72]) b.rect(x, y - 88, 2, 17, LACQUER[2]);
    bust(b, 59, y - 79, 9, { shirt: 0x3f7f80, hair: 0x2b2738 });
    rail(b, 40, y - 80, 36, p, mix(p[0], C.navy, 0.3));
    roof(b, 35, y - 89, 46, 7, tile, { lift: 4, top: 0.7, tube: TUBE.red });
    b.hline(40, y - 71, 36, GOLD[2]);
    for (const x of [0, 72]) b.rect(x, y - 36, 44, 3, r[3]).hline(x, y - 36, 44, r[4]).hline(x, y - 33, 44, r[0]);
    // Below: a door on either side, and one long window with goldfish.
    door(b, 6, y - 31, LACQUER, 17, 28);
    lamp(b, 24, y - 29, 14, 17, p);
    door(b, 98, y - 31, JADE, 18, 28);
    b.rect(76, y - 29, 18, 17, 0x2f6f8c, GLOW).frame(75, y - 30, 20, 19, GOLD[2]);
    for (const [x, q, c] of [[78, y - 26, 0xf0803c], [85, y - 21, 0xffd868]] as const) b.art(x, q, ['.ooo.o', 'okoooo', '.ooo.o'], { o: c, k: NIGHT }, GLOW);
    b.rect(4, y - 3, 16, 3, STONE[3]).rect(96, y - 3, 16, 3, STONE[3]);
    cat(b, 48, y - 9, 0xe8984c, 0xfff0d8);
  }),

  /** Dinner is one floor up. The stair is so grand that people dress for it. */
  'ct-stairs': haus(100, 136, 86, [[SEA, TILE.gold, LACQUER], [ROSE, TILE.green, JADE]], (b, [r, tile, p], v) => {
    const y = b.h;
    slab(b, 0, y - 100, 100, 100, r);
    roof(b, 0, y - 101, 100, 11, tile, { lift: 7, top: 0.8, tube: v ? TUBE.gold : TUBE.pink });
    roof(b, 58, y - 113, 38, 9, tile, { lift: 5, top: 0.36, tube: TUBE.gold, finial: true });
    paper(b, y - 98, 100);
    // The dining room, open to the street: round tables, round backs, one waiter with a tray.
    b.rect(4, y - 91, 92, 40, DARK).rect(6, y - 89, 88, 32, 0xe8964c, GLOW).rect(6, y - 89, 88, 13, 0xffcf7c, GLOW);
    for (let k = 0; k < 5; k++) lantern(b, 14 + k * 18, y - 90, 9, k % 2 === 0);
    for (const [x, o] of [[14, { shirt: 0xc8503c, hair: 0x2b2738 }], [28, { shirt: 0xf4ead8, hair: 0xd8d4d0, left: true }], [86, { shirt: 0xf0c050, hair: 0x5a3a3a, left: true }]] as const) bust(b, x, y - 60, 12, o);
    for (const x of [21, 77]) b.oval(x + 0.5, y - 62, 8, 2, 0xfff6e2).rect(x - 3, y - 65, 6, 2, 0x4fb0a0);
    bust(b, 46, y - 60, 14, { shirt: 0xf4ead8, hair: 0x2b2738, apron: 0x2c1c3a });
    b.rect(50, y - 71, 11, 1, 0xe0e0ec).rect(52, y - 74, 7, 3, 0xe8c07c).hline(52, y - 74, 7, 0xfff0c0);
    for (const x of [3, 34, 64, 94]) column(b, x, y - 92, 41);
    rail(b, 2, y - 60, 96, p, mix(p[0], C.navy, 0.3));
    b.rect(0, y - 51, 100, 3, r[3]).hline(0, y - 51, 100, GOLD[3]).hline(0, y - 48, 100, r[0]);
    // The stair goes up along the wall, red in the middle, lamps on its posts.
    b.rect(0, y - 47, 100, 47, r[1]);
    for (let k = 0; k < 20; k++) {
      const x = 18 + k * 3;
      const q = y - 2 - k * 2;
      b.rect(x, q, 3, y - q, mix(r[1], r[0], 0.55)).rect(x, q, 3, 1, 0xf08a6a).rect(x, q + 1, 3, 1, LACQUER[1]);
      b.vline(x + 1, q - 9, 9, p[2]).rect(x, q - 10, 3, 1, p[4]).rect(x, q - 9, 3, 1, p[1]);
    }
    b.rect(78, y - 40, 22, 40, mix(r[1], r[0], 0.55)).hline(78, y - 40, 22, 0xf08a6a);
    door(b, 83, y - 38 + 8, LACQUER, 23, 30);
    for (const x of [15, 76]) b.rect(x, x < 20 ? y - 18 : y - 56, 3, 18, LACQUER[2]).vline(x, x < 20 ? y - 18 : y - 56, 18, LACQUER[4]);
    lantern(b, 16, y - 28, 9);
    // Under it a kiosk with a lit window, and a tank with carp by the door.
    b.rect(46, y - 21, 27, 17, 0x2f6f8c, GLOW).rect(46, y - 21, 27, 3, 0x8ad0dc, GLOW).frame(45, y - 22, 29, 19, GOLD[2]);
    for (const [x, q, c] of [[49, y - 16, 0xf0803c], [61, y - 12, 0xffd868], [64, y - 18, 0xf0604a], [52, y - 9, 0xfff0d8]] as const) b.art(x, q, ['.ooo.o', 'okoooo', '.ooo.o'], { o: c, k: NIGHT }, GLOW);
    for (let k = 0; k < 3; k++) b.px(58, y - 8 - k * 4, 0xe8ffff, neon(16 + k));
    b.rect(4, y - 45, 9, 15, 0x2c1c3a).frame(4, y - 45, 9, 15, GOLD[2]).rect(6, y - 42, 5, 2, TUBE.gold[0], neon(2)).rect(6, y - 38, 5, 1, 0xfff0d8).rect(6, y - 36, 5, 1, 0xfff0d8).rect(6, y - 34, 3, 1, 0xfff0d8);
  }),

  /** A toy shop under a pinwheel. When the fog comes in, it turns. */
  'ct-toys': haus(52, 142, 88, [[SLATE, TILE.gold, LACQUER, 'toys'], [ROSE, TILE.blue, CREAM, 'pearls']], (b, [r, tile, p, s], v) => {
    const y = b.h;
    slab(b, 0, y - 112, 52, 112, r);
    // A stepped front with tiles on every step.
    for (const [x, q, w] of [[7, 121, 38], [15, 130, 22]] as const) {
      slab(b, x, y - q, w, 12, r);
      b.rect(x - 1, y - q - 2, w + 2, 3, tile[2]).hline(x - 1, y - q - 2, w + 2, tile[4]).hline(x - 1, y - q, w + 2, tile[0]);
    }
    for (const x of [-1, 45]) b.rect(x, y - 114, 9, 3, tile[2]).hline(x, y - 114, 9, tile[4]);
    b.rect(23, y - 139, 6, 8, tile[2]).vline(23, y - 139, 8, tile[4]).hline(21, y - 140, 10, GOLD[4]).rect(25, y - 142, 2, 2, GOLD[3]);
    if (v) {
      // An open shell of tubes with one pearl: ribs, and a rim in seven scallops.
      b.rect(6, y - 120, 40, 32, 0x241c4c).frame(6, y - 120, 40, 32, GOLD[2]);
      const at = (a: number, far: number, t: readonly [number, number]): void => b.px(Math.round(26 - Math.cos(a) * far * 1.05), Math.round(y - 97 - Math.sin(a) * far), t[0], neon(t[1]));
      for (let k = 1; k < 7; k++) for (let i = 6; i <= 15; i++) at((Math.PI * k) / 7, i, TUBE.pink);
      for (let i = 0; i <= 90; i++) at((Math.PI * i) / 90, 15.4 + Math.abs(Math.sin((i / 90) * Math.PI * 7)) * 2.6, TUBE.gold);
      for (let i = -13; i <= 13; i++) b.px(26 + i, Math.round(y - 97 + Math.sqrt(Math.max(0, 1 - (i / 13.5) ** 2)) * 6), TUBE.cyan[0], neon(TUBE.cyan[1]));
      b.oval(26, y - 97, 3, 3, 0xfff6ea, GLOW);
    } else {
      const arms = [TUBE.red, TUBE.gold, TUBE.green, TUBE.cyan, TUBE.pink, TUBE.gold];
      b.oval(26, y - 104, 18, 18, 0x2c1c3a).ring(26, y - 104, 18, 1.2, GOLD[2]);
      for (let j = -15; j < 15; j++) for (let i = -15; i < 15; i++) {
        const [q, h] = [Math.hypot(i + 0.5, j + 0.5), Math.atan2(j + 0.5, i + 0.5) / (Math.PI * 2) + 1];
        const k = Math.floor(h * 6) % 6;
        const u = (h * 6) % 1;
        // Six sails: each one is folded, so that it is wide at its rim and gone at the hub.
        if (q < 15 - u * 6 && q > 2 && u < 0.8) b.px(26 + i, y - 104 + j, u > 0.3 ? arms[k]![0] : mix(arms[k]![0], C.paper, 0.5), neon(arms[k]![1]));
      }
      b.oval(26, y - 104, 2, 2, 0xfff6e2, GLOW);
    }
    for (const [k, x] of [5, 21, 37].entries()) {
      (k + v) % 2 ? lattice(b, x, y - 78, 10, 20, 3 + k, p) : lamp(b, x, y - 78, 10, 20, p);
      sill(b, x - 2, y - 57, 14);
    }
    band(b, y - 52, r);
    b.rect(0, y - 48, 2, 48, r[1]).rect(50, y - 48, 2, 48, r[0]);
    shop(b, 2, y - 48, s!);
  }),

  /** The side of a warehouse, painted by everybody who had a ladder: cranes over the water, and the moon. */
  'ct-cranes': haus(92, 124, 104, [[SLATE, TILE.green, LACQUER]], (b, [r, tile]) => {
    const y = b.h;
    slab(b, 0, y - 112, 92, 112, r);
    for (let j = 0; j < 98; j++) b.hline(3, y - 104 + j, 86, [0x24386c, 0x2f4f84, 0x3f6f9c, 0x5a94ac, 0x8abcb8][Math.min(4, Math.floor(j / 20))]!);
    b.oval(62, y - 80, 17, 17, 0xffd890, GLOW).oval(59, y - 83, 12, 12, 0xffecb8, GLOW);
    // Hills like brush strokes, water in rows of scales.
    for (let x = 3; x < 89; x++) {
      const h = 22 + Math.round(9 * Math.sin(x * 0.07) + 5 * Math.sin(x * 0.19 + 2));
      b.vline(x, y - 26 - h, h, 0x2f6a78).px(x, y - 26 - h, 0x74c0b0);
      const k = 12 + Math.round(6 * Math.sin(x * 0.09 + 3) + 2 * Math.sin(x * 0.3));
      b.vline(x, y - 26 - k, k, 0x24506c).px(x, y - 26 - k, 0x4f9aa0);
    }
    for (let j = 0; j < 20; j += 5) for (let x = 3; x < 89; x++) {
      const u = (x + (j % 2 ? 5 : 0)) % 10;
      const q = Math.round(Math.sqrt(Math.max(0, 25 - (u - 4.5) ** 2)) * 0.8);
      b.vline(x, y - 24 + j - q + 4, 6, 0x2f7f9c).rect(x, y - 24 + j - q + 4, 1, 1, 0xb0ecec).px(x, y - 24 + j - q + 6, 0x5ab0c0);
    }
    b.rect(3, y - 6, 86, 6, r[1]);
    const CRANE = [
      '...................ww.', '..................wwwr', '.................ww...', '...ww...........ww....', '...wwww........ww.....', '....wwwww.....ww......', '.....wwwwww..www......', '......wwwwwwwwww......',
      '..k....wwwwwwwww......', '.kkk..wwwwwwwww.......', '..kkkwwwwwwwww........', '...kkwwwwwww..........', '..llllwwwwwww.........', 'lll....wwwwwww........', '.........wwwwwk.......', '...........wwkk.......', '.............kk.......',
    ];
    for (const [x, q] of [[8, y - 98], [50, y - 72], [20, y - 68]] as const) b.art(x, q, CRANE, { w: 0xfff6e6, k: 0x232b47, r: 0xe0483c, l: 0xc88a5c });
    // A pine bends in from the left.
    b.line(3, y - 52, 14, y - 58, 0x5a3438).line(3, y - 51, 14, y - 57, 0x5a3438).line(3, y - 50, 9, y - 48, 0x5a3438);
    for (const [x, q, w] of [[15, 60, 8], [7, 57, 6], [10, 49, 6]] as const) b.oval(x, y - q, w, 3, PINE[1]).oval(x - 1, y - q - 1, w - 2, 2, PINE[2]);
    for (let x = 0; x < 92; x++) for (let j = 0; j < 7; j++) b.px(x, y - 119 + j, tile[x % 4 === 0 ? 3 : x % 4 === 3 ? 0 : j > 4 ? 2 : 1]);
    b.hline(0, y - 120, 92, GOLD[4]).hline(0, y - 112, 92, LACQUER[1]).hline(0, y - 111, 92, TUBE.gold[0], neon(TUBE.gold[1]));
    for (const x of [16, 46, 76]) b.rect(x, y - 110, 1, 3, IRON[1]).rect(x - 2, y - 107, 5, 2, IRON[2]).hline(x - 2, y - 105, 5, 0xfff3c8, GLOW);
    b.rect(74, y - 27, 15, 27, LACQUER[1]).frame(74, y - 27, 15, 27, LACQUER[3]).rect(76, y - 25, 5, 23, LACQUER[2]).rect(82, y - 25, 5, 23, LACQUER[2]).rect(80, y - 13, 1, 3, GOLD[4]);
  }),

  /** One floor for the parents, one for the children, and the moon door for the grandmother. */
  'ct-steps': haus(64, 148, 128, [[OCHRE, TILE.blue, LACQUER], [PLUM, TILE.red, JADE]], (b, [r, tile, p], v) => {
    const y = b.h;
    // The house goes back floor by floor, a terrace on each.
    slab(b, 22, y - 138, 42, 92, r);
    roof(b, 20, y - 139, 44, 7, tile, { lift: 4, top: 0.7, tube: TUBE.cyan });
    lamp(b, 29, y - 131, 12, 20, p);
    lattice(b, 47, y - 131, 12, 20, 4, p);
    slab(b, 10, y - 104, 54, 60, r);
    b.rect(8, y - 105, 56, 4, tile[2]).hline(8, y - 105, 56, tile[4]).hline(8, y - 102, 56, tile[0]);
    moon(b, 40, y - 82, 12, p);
    pot(b, 12, y - 105, 12, 0x3a6ca8);
    b.rect(8, y - 108, 14, 1, IRON[3]);
    slab(b, 0, y - 66, 64, 66, r);
    rail(b, 0, y - 71, 64, p, mix(p[0], C.navy, 0.3));
    b.hline(0, y - 62, 64, GOLD[2]);
    bush(b, 6, y - 71, 10, 13, PINE);
    if (v) cat(b, 13, y - 71, 0xf0e4d0, 0xfff5eb);
    else pot(b, 14, y - 71, 6);
    // Ground floor: a gate for the cart, a door, a niche with a light in it.
    b.rect(4, y - 40, 32, 40, p[0]).rect(6, y - 38, 28, 38, p[1]);
    for (let i = 0; i < 28; i += 7) b.rect(6 + i, y - 38, 6, 38, p[2]).vline(6 + i, y - 38, 38, p[3]).rect(7 + i, y - 34, 4, 8, i % 2 ? 0xf0b45e : 0xffd080, GLOW);
    b.hline(6, y - 20, 28, p[0]).rect(18, y - 18, 1, 4, GOLD[4]).rect(21, y - 18, 1, 4, GOLD[4]);
    b.rect(3, y - 43, 34, 3, tile[2]).hline(3, y - 43, 34, tile[4]).hline(3, y - 40, 34, r[0]);
    door(b, 45, y - 34, v ? LACQUER : JADE, 9, 30);
    b.rect(45, y - 42, 12, 5, 0xffd890, GLOW).hline(44, y - 43, 14, GOLD[3]).rect(42, y - 4, 18, 2, STONE[3]).rect(40, y - 2, 22, 2, STONE[2]);
    lantern(b, 40, y - 45, 7, v === 0);
    bulbs(b, 0, y - 58, 64);
    for (const [k, x] of [4, 24, 46].entries()) b.rect(x, y - 56, 13, 9, p[1]).rect(x + 1, y - 55, 11, 7, k === 1 ? 0xf2b860 : 0x4d6684, k === 1 ? GLOW : win(12 + k)).vline(x + 6, y - 55, 7, p[1]);
  }),

  /** Side walls that climb in steps like stairs, white and very old-fashioned, with a black cap on every step. */
  'ct-stepped': haus(94, 142, 100, [[CREAM, SLATE, LACQUER], [ROSE, TILE.green, JADE]], (b, [r, tile, p], v) => {
    const y = b.h;
    slab(b, 0, y - 104, 94, 104, r);
    // Tiles in the hollow between the two walls.
    for (let j = 0; j < 20; j++) for (let x = 22; x < 72; x++) b.px(x, y - 122 + j, tile[x % 4 === 0 ? 3 : x % 4 === 3 ? 0 : j > 15 ? 2 : 1]);
    b.hline(22, y - 123, 50, tile[4]).rect(22, y - 104, 50, 2, LACQUER[1]);
    for (const s of [0, 1]) for (const [w, top] of [[24, 112], [18, 124], [11, 136]] as const) {
      const at = s ? 70 + (24 - w) : 0;
      b.rect(at, y - top, w, top - 100, r[2]);
      if (s) b.vline(93, y - top, top - 100, r[1]);
      else b.vline(0, y - top, top - 100, r[4]);
      b.rect(s ? at - 2 : 0, y - top - 3, w + 2, 4, tile[1]).hline(s ? at - 2 : 0, y - top - 3, w + 2, tile[4]).hline(s ? at - 2 : 0, y - top, w + 2, tile[0]);
      b.rect(s ? at - 3 : w + 1, y - top - 5, 2, 3, tile[3]);
    }
    for (const x of [4, 80]) b.oval(x + 5, y - 112, 3.4, 3.4, p[1]).oval(x + 5, y - 112, 2.2, 2.2, p[3]);
    // A long gallery of carved wood on the upper floor.
    b.rect(8, y - 92, 78, 38, DARK);
    for (let k = 0; k < 6; k++) {
      const x = 11 + k * 12.4;
      (k * 2 + v) % 5 === 0 || k === 3 ? lamp(b, Math.round(x), y - 88, 10, 24, p) : lattice(b, Math.round(x), y - 88, 10, 24, 4 + k, p);
    }
    rail(b, 7, y - 63, 80, p, mix(p[0], C.navy, 0.3));
    b.hline(7, y - 54, 80, GOLD[2]);
    b.rect(5, y - 96, 84, 5, tile[2]).hline(5, y - 96, 84, tile[4]).hline(5, y - 92, 84, tile[0]);
    for (let x = 6; x < 88; x += 4) b.vline(x, y - 95, 3, tile[0]);
    // Below almost nothing: a stone gate in the middle of a white wall, one lantern on each side.
    b.rect(33, y - 44, 28, 44, STONE[2]).vline(33, y - 44, 44, STONE[4]).vline(60, y - 44, 44, STONE[0]).hline(33, y - 44, 28, STONE[4]);
    b.rect(37, y - 40, 20, 8, 0x5c1f30).frame(37, y - 40, 20, 8, GOLD[2]).rect(40, y - 37, 3, 2, GOLD[3]).rect(45, y - 37, 4, 2, GOLD[3]).rect(51, y - 37, 3, 2, GOLD[3]);
    b.rect(37, y - 31, 20, 28, LACQUER[1]);
    for (const x of [38, 47]) {
      b.rect(x, y - 30, 9, 27, LACQUER[2]).vline(x, y - 30, 27, LACQUER[3]);
      for (let j = 0; j < 5; j++) for (const i of [2, 5]) b.px(x + i, y - 27 + j * 5, GOLD[4]);
    }
    b.rect(45, y - 17, 1, 3, GOLD[3]).rect(48, y - 17, 1, 3, GOLD[3]).rect(31, y - 3, 32, 3, STONE[3]).hline(31, y - 1, 32, STONE[1]);
    roof(b, 28, y - 46, 38, 5, tile, { lift: 4, top: 0.7 });
    lantern(b, 24, y - 40, 9);
    lantern(b, 69, y - 40, 9);
    for (const x of [6, 78]) b.oval(x + 5, y - 24, 6, 6, p[1]).oval(x + 5, y - 24, 4.8, 4.8, 0xf4b458, GLOW).vline(x + 5, y - 29, 10, p[1]).hline(x, y - 24, 10, p[1]);
    b.rect(0, y - 8, 31, 8, STONE[1]).hline(0, y - 8, 31, STONE[3]).rect(63, y - 8, 31, 8, STONE[1]).hline(63, y - 8, 31, STONE[3]);
    bamboo(b, 14, y - 8, 26);
  }),

  /** Gables round like the handles of a pan. They keep a fire from jumping to the neighbour, and look well doing it. */
  'ct-round': haus(72, 128, 88, [[SLATE, TILE.gold, LACQUER], [SEA, TILE.red, CREAM]], (b, [r, tile, p], v) => {
    const y = b.h;
    slab(b, 0, y - 92, 72, 92, r);
    for (let j = 0; j < 15; j++) for (let x = 14; x < 58; x++) b.px(x, y - 106 + j, tile[x % 4 === 0 ? 3 : x % 4 === 3 ? 0 : j > 10 ? 2 : 1]);
    b.hline(14, y - 107, 44, tile[4]);
    for (const cx of [13, 59]) {
      arch(b, cx, y - 104, 13, 22, tile[1]);
      arch(b, cx, y - 104, 12, 21, tile[3]);
      arch(b, cx, y - 104, 10, 19, r[2]);
      b.rect(cx - 13, y - 104, 26, 14, r[2]).rect(cx - 13, y - 104, 3, 12, tile[2]).rect(cx + 10, y - 104, 3, 12, tile[1]);
      b.oval(cx, y - 108, 4.6, 4.6, p[1]).oval(cx, y - 108, 3.4, 3.4, 0xffd080, GLOW).vline(cx, y - 112, 8, p[1]).hline(cx - 4, y - 108, 8, p[1]);
    }
    b.rect(0, y - 92, 72, 3, tile[2]).hline(0, y - 92, 72, tile[4]).hline(0, y - 89, 72, r[0]);
    // Coloured panes, floor to ceiling, between two posts.
    b.rect(6, y - 85, 60, 32, p[1]).hline(6, y - 85, 60, p[3]);
    const glassy = [0xe8604c, 0xf0b848, 0x4fa88c, 0x5a88c8];
    for (let k = 0; k < 5; k++) for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) b.rect(9 + k * 11 + i * 5, y - 82 + j * 7, 4, 6, (k * 3 + j * 2 + i + v) % 4 === 1 ? glassy[(k + j + i) % 4]! : mix(0xffd890, 0xd88a48, j / 4), GLOW);
    iron(b, 5, y - 62, 62);
    b.hline(5, y - 52, 62, GOLD[2]);
    pot(b, 10, y - 53, 7, 0x3a6ca8);
    // Folding doors, half open: inside somebody plays a long tune on two strings.
    b.rect(4, y - 45, 46, 45, r[0]).rect(6, y - 43, 42, 43, 0xe09a50, GLOW).rect(6, y - 43, 42, 12, 0xffd080, GLOW);
    for (const x of [6, 13, 35, 42]) b.rect(x, y - 43, 6, 43, p[2]).vline(x, y - 43, 43, p[4]).vline(x + 5, y - 43, 43, p[0]).rect(x + 1, y - 39, 4, 13, mix(p[0], C.navy, 0.3)).rect(x + 1, y - 22, 4, 16, p[1]);
    bust(b, 27, y - 12, 15, { shirt: 0x3a4a7c, hair: 0xd8d4d0, beard: true });
    b.vline(33, y - 38, 26, 0x5a2c34).rect(31, y - 14, 5, 5, 0x8a4a34).hline(31, y - 36, 5, 0x5a2c34).rect(20, y - 9, 14, 9, 0x6a3438).hline(20, y - 9, 14, 0xb8704c);
    door(b, 55, y - 34, v ? LACQUER : JADE, 11, 31);
    b.rect(54, y - 42, 14, 5, 0xffd890, GLOW).hline(53, y - 43, 16, GOLD[3]).rect(53, y - 3, 17, 3, STONE[3]).hline(53, y - 1, 17, STONE[1]);
    lantern(b, 27, y - 46, 9);
  }),

  /** A hundred small rooms, one long sign. The desk is open all night. */
  'ct-hotel': { ...haus(88, 206, 178, [[BRICK, TILE.gold, JADE], [PLUM, TILE.green, LACQUER]], (b, [r, tile, p], v) => {
    const y = b.h;
    brick(b, 0, y - 182, 88, 182, r);
    b.rect(0, y - 188, 88, 7, CREAM[2]).hline(0, y - 188, 88, CREAM[4]).hline(0, y - 182, 88, CREAM[0]);
    roof(b, 20, y - 189, 48, 8, tile, { lift: 5, top: 0.44, tube: TUBE.gold });
    for (let f = 0; f < 4; f++) {
      const q = y - 176 + f * 30;
      for (const [k, x] of [5, 19, 58, 73].entries()) {
        (f * 3 + k * 5 + v) % 7 < 3 ? lamp(b, x, q + 2, 9, 18, p) : lattice(b, x, q + 2, 9, 18, (f * 4 + k) % 40, p);
        sill(b, x - 2, q + 21, 13);
      }
      b.hline(0, q + 27, 32, mix(r[1], r[2], 0.4)).hline(54, q + 27, 34, mix(r[1], r[2], 0.4));
    }
    blooms(b, 57, y - 95, 11, [0xff7aa4, 0xffd868]);
    // The sign: five letters, a frame of bulbs, an arrow to the door.
    b.rect(34, y - 176, 20, 118, 0x24204a).vline(34, y - 176, 118, GOLD[4]).vline(53, y - 176, 118, GOLD[1]).hline(34, y - 176, 20, GOLD[4]);
    b.poly([[34, y - 58], [54, y - 58], [44, y - 49]], 0x24204a).line(34, y - 58, 44, y - 49, GOLD[3]).line(53, y - 58, 44, y - 49, GOLD[1]);
    for (let j = 3; j < 114; j += 5) b.rect(36, y - 176 + j, 1, 2, 0xffe06a, neon(16 + (Math.floor(j / 5) & 3))).rect(51, y - 176 + j, 1, 2, 0xffe06a, neon(16 + (Math.floor(j / 5) & 3)));
    const ink = v ? TUBE.cyan : TUBE.red;
    for (const [k, ch] of [...(v ? 'ROOMS' : 'HOTEL')].entries()) {
      // Every letter twice as large as on a shop.
      const cell = textWidth(BIG, ch);
      const small = new Bitmap(cell, 7);
      paintText(small, 0, 0, ch, ink[0], BIG, neon(ink[1]));
      for (let j = 0; j < 7; j++) for (let i = 0; i < cell; i++) if (small.mat(i, j)) b.rect(44 - cell + i * 2, y - 168 + k * 21 + j * 2, 2, 2, ink[0], neon(ink[1]));
    }
    band(b, y - 48, CREAM);
    // Lobby: a wide window with a palm in it, somebody behind the desk, keys on the wall.
    b.rect(0, y - 44, 88, 44, r[1]).vline(0, y - 44, 44, r[2]).vline(87, y - 44, 44, r[0]);
    b.rect(5, y - 37, 44, 30, p[1]).hline(5, y - 37, 44, p[4]).rect(7, y - 35, 40, 26, 0xf0b45e, GLOW).rect(7, y - 35, 40, 8, 0xffdc98, GLOW);
    b.rect(18, y - 31, 17, 9, 0x8a4a3c);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) b.rect(20 + i * 3, y - 29 + j * 4, 1, 2, (i + j) % 3 ? GOLD[4] : 0x8a4a3c);
    bust(b, 40, y - 14, 13, { shirt: 0x9c2f38, hair: 0x2b2738, left: true });
    b.rect(20, y - 14, 27, 5, 0x7a3c34).hline(20, y - 14, 27, 0xe8a878);
    pot(b, 9, y - 9, 13, 0x3a6ca8);
    b.rect(5, y - 7, 44, 7, p[1]).hline(5, y - 7, 44, p[3]);
    for (const x of [57, 70]) door(b, x, y - 34, LACQUER, 41 + (x & 1), 30);
    b.rect(53, y - 4, 32, 2, STONE[3]).rect(51, y - 2, 36, 2, STONE[2]);
    b.rect(50, y - 43, 38, 5, tile[2]).hline(50, y - 43, 38, tile[4]).hline(50, y - 39, 38, tile[0]);
    bulbs(b, 50, y - 38, 38, 5);
  }), shops: ['ct-hotel', 'ct-rooms'] },

  /** One storey, four arches of tiles, and behind each of them something that is repaired while one waits. */
  'ct-arcade': haus(104, 78, 48, [[OCHRE, TILE.blue, LACQUER]], (b, [r, tile, p]) => {
    const y = b.h;
    slab(b, 0, y - 54, 104, 54, r);
    for (let k = 0; k < 4; k++) {
      const x = 2 + k * 25;
      roof(b, x - 1, y - 57, 27, 9, [tile, TILE.green, tile, TILE.green][k]!, { lift: 5, top: 0.34, tube: k % 2 ? TUBE.gold : TUBE.red });
      b.rect(x + 1, y - 46, 23, 46, r[0]);
      b.rect(x + 3, y - 44, 19, 44, 0xe8a050, GLOW).rect(x + 3, y - 44, 19, 14, 0xffd488, GLOW);
      b.hline(x + 3, y - 31, 19, 0x7a4630).hline(x + 3, y - 30, 19, 0x4e2c30);
      if (k === 0) {
        // Shoes on the shelf, the cobbler below.
        for (let i = 0; i < 4; i++) b.art(x + 4 + i * 4.6, y - 35, ['.c..', 'ccc.', 'cccc'], { c: [0x9c2f38, 0x3a4a7c, 0x5a3438, 0x3f7f60][i]! });
        for (let i = 0; i < 3; i++) b.art(x + 5 + i * 5, y - 41, ['.c..', 'ccc.', 'cccc'], { c: [0xf0c050, 0x7a4630, 0xd8483c][i]! });
        bust(b, x + 13, y - 11, 14, { shirt: 0x3f7f80, hair: 0xd8d4d0, glasses: true });
      } else if (k === 1) {
        for (const [i, q] of [[7, 38], [14, 36], [19, 40]] as const) b.vline(x + i, y - 44, 44 - q - 2 > 0 ? 44 - q : 2, NIGHT).poly([[x + i, y - q], [x + i - 3, y - q + 5], [x + i + 4, y - q + 5]], [0xd8483c, 0x4aa88c, 0xf0c050][i % 3]!);
        bust(b, x + 12, y - 11, 14, { shirt: 0xc8503c, hair: 0x2b2738, style: 'bun' });
      } else if (k === 2) {
        // Seals and brushes hang in a row.
        for (let i = 0; i < 5; i++) b.vline(x + 5 + i * 4, y - 42, 6, 0x9a5a34).rect(x + 4 + i * 4, y - 36, 3, 4, i % 2 ? NIGHT : 0xf6ead8);
        bust(b, x + 13, y - 11, 14, { shirt: 0x4a5a9a, hair: 0x8a8494, beard: true, left: true });
      } else {
        for (const [i, c] of [[5, 0xe0486a], [10, 0x3f9ab0], [15, 0xf0c04a]] as const) b.rect(x + i, y - 42, 4, 11, c).vline(x + i, y - 42, 11, mix(c, C.paper, 0.5));
        bust(b, x + 12, y - 11, 14, { shirt: 0xf4ead8, hair: 0x2b2738, style: 'long', left: true });
      }
      b.rect(x + 3, y - 12, 19, 12, p[1]).hline(x + 3, y - 12, 19, 0xffd8a0).hline(x + 3, y - 11, 19, p[3]).rect(x + 5, y - 8, 15, 6, p[2]).hline(x + 5, y - 2, 15, p[3]);
    }
    for (const x of [0, 25, 50, 75, 100]) column(b, Math.min(101, x), y - 54, 54);
    lantern(b, 27, y - 53, 7, true);
    lantern(b, 77, y - 53, 7, true);
  }),

  /** Upstairs is one single room with a floor that bounces. On feast days the lion comes out of here. */
  'ct-drum': haus(80, 136, 98, [[SEA, TILE.gold, LACQUER], [BRICK, TILE.blue, CREAM]], (b, [r, tile, p], v) => {
    const y = b.h;
    slab(b, 0, y - 100, 80, 100, r);
    // A roof in two halves that lean to each other, the ridge on the left higher than the one on the right.
    roof(b, 34, y - 101, 46, 9, tile, { lift: 6, top: 0.5, tube: TUBE.green });
    slab(b, 2, y - 114, 40, 16, r);
    lamp(b, 8, y - 111, 11, 11, p);
    lattice(b, 24, y - 111, 11, 11, 3, p);
    roof(b, -1, y - 115, 46, 12, tile, { lift: 7, top: 0.4, tube: TUBE.green, finial: true });
    paper(b, y - 98, 80);
    // The hall: a drum as tall as a child, flags without words, poles in a rack.
    b.rect(5, y - 88, 70, 40, DARK).rect(7, y - 86, 66, 34, 0xe8964c, GLOW).rect(7, y - 86, 66, 12, 0xffcf7c, GLOW).rect(7, y - 56, 66, 4, 0x8a4430);
    b.oval(40, y - 67, 11, 11, LACQUER[1]).oval(40, y - 67, 10, 10, LACQUER[2]).oval(40, y - 67, 7.6, 7.6, 0xfff0d0).oval(39, y - 68, 5, 5, 0xfffaea).ring(40, y - 67, 9, 1, GOLD[3]);
    b.line(31, y - 58, 27, y - 52, LACQUER[1]).line(49, y - 58, 53, y - 52, LACQUER[1]).line(32, y - 58, 28, y - 52, LACQUER[3]).line(48, y - 58, 52, y - 52, LACQUER[2]);
    for (const [x, c] of [[12, 0xd8483c], [19, 0xf0c050], [59, 0x3f9ab0], [66, 0x58a878]] as const) b.vline(x, y - 84, 30, 0x7a4630).poly([[x + 1, y - 83], [x + 7, y - 80], [x + 1, y - 73]], c).line(x + 1, y - 83, x + 7, y - 80, mix(c, C.paper, 0.5));
    for (const x of [4, 27, 50, 73]) column(b, x, y - 88, 37);
    rail(b, 3, y - 57, 74, p, mix(p[0], C.navy, 0.3));
    band(b, y - 47, r);
    b.rect(0, y - 43, 80, 43, r[1]).vline(0, y - 43, 43, r[2]).vline(79, y - 43, 43, r[0]);
    // Two doors for the lion, a small one for everybody else.
    b.rect(6, y - 38, 40, 38, LACQUER[0]);
    for (const x of [8, 27]) {
      b.rect(x, y - 36, 17, 36, LACQUER[2]).vline(x, y - 36, 36, LACQUER[3]).vline(x + 16, y - 36, 36, LACQUER[1]);
      b.ring(x + 8.5, y - 18, 5, 1.4, GOLD[3]).ring(x + 8.5, y - 18, 2, 1, GOLD[2]).rect(x + 2, y - 33, 13, 4, LACQUER[1]).rect(x + 2, y - 7, 13, 4, LACQUER[1]);
    }
    b.rect(4, y - 42, 44, 4, tile[2]).hline(4, y - 42, 44, tile[4]).hline(4, y - 39, 44, tile[0]);
    door(b, 58, y - 34, v ? JADE : p, 9, 31);
    b.rect(58, y - 41, 12, 5, 0xffd890, GLOW).hline(57, y - 42, 14, GOLD[3]).rect(56, y - 3, 17, 3, STONE[3]).hline(56, y - 1, 17, STONE[1]);
    lantern(b, 52, y - 40, 9, true);
    lantern(b, 75, y - 40, 7);
  }),

  /** The roof is where the evening is: a table for twelve under every lantern that was left over from New Year. */
  'ct-rooftop': haus(76, 134, 78, [[PLUM, TILE.red, JADE], [CREAM, TILE.green, LACQUER]], (b, [r, tile, p], v) => {
    const y = b.h;
    slab(b, 0, y - 86, 76, 86, r);
    rail(b, 0, y - 93, 76, p, mix(p[0], C.navy, 0.3));
    band(b, y - 84, r);
    // Poles, three strings of lanterns, heads around the table.
    for (const x of [2, 72]) b.rect(x, y - 130, 2, 37, 0x7a4a48).vline(x, y - 130, 37, 0xb87a58).rect(x - 1, y - 132, 4, 2, GOLD[3]);
    string(b, 3, 72, y - 129, 5, 5);
    string(b, 3, 72, y - 116, 4, 4);
    for (const [x, o] of [[14, { shirt: 0xc8503c, hair: 0x2b2738 }], [27, { shirt: 0xf0c050, hair: 0xd8d4d0, style: 'bun' }], [40, { shirt: 0x3f7f80, hair: 0x2b2738, style: 'long' }], [52, { shirt: 0xf4ead8, hair: 0x5a3a3a, left: true }], [64, { shirt: 0x4a5a9a, hair: 0x8a8494, left: true, glasses: true }]] as const) bust(b, x, y - 93, 11, o);
    // Two floors, each with one wide window under its own strip of roof.
    for (const [x, w, id] of [[6, 26, 3], [44, 26, 5]] as const) {
      (id + v * 2) % 4 === 3 ? lamp(b, x, y - 74, w, 21, p) : lattice(b, x, y - 74, w, 21, id, p);
      b.vline(x + 6, y - 74, 21, p[1]).vline(x + w - 7, y - 74, 21, p[1]);
      b.rect(x - 3, y - 79, w + 6, 4, tile[2]).hline(x - 3, y - 79, w + 6, tile[4]).hline(x - 3, y - 76, w + 6, tile[0]);
      sill(b, x - 2, y - 52, w + 4);
      blooms(b, x + 2, y - 52, w - 4, [0xff7aa4, 0xffd868, 0xff6248]);
    }
    band(b, y - 47, r);
    // The stair up there has its own gate, painted like a stage; beside it a window full of paper.
    b.rect(5, y - 40, 24, 40, LACQUER[0]).rect(8, y - 37, 18, 37, 0xf0b45e, GLOW);
    for (let k = 0; k < 9; k++) b.rect(9 + k, y - 3 - k * 3, 17 - k, 3, k % 2 ? 0x8a4430 : 0xa8583a).hline(9 + k, y - 3 - k * 3, 17 - k, 0xffd8a0);
    column(b, 5, y - 42, 42);
    column(b, 26, y - 42, 42);
    roof(b, 0, y - 42, 34, 5, tile, { lift: 4, top: 0.6, tube: TUBE.pink });
    b.rect(38, y - 38, 20, 24, p[1]).rect(40, y - 36, 16, 20, 0x5a2440, GLOW);
    for (const [x, q, w] of [[44, 35, 7], [51, 35, 5], [44, 26, 5], [51, 27, 7]] as const) lantern(b, x, y - q, w, w === 5);
    sill(b, 37, y - 14, 22);
    door(b, 61, y - 32, v ? LACQUER : JADE, 9, 29);
    b.rect(59, y - 3, 16, 3, STONE[3]).hline(59, y - 1, 16, STONE[1]);
    pot(b, 45, y, 7, 0x3a6ca8);
  }),

  /** A round front like the bow of a ship, one stripe of neon for each floor and the moon on the mast. */
  'ct-bow': haus(68, 164, 124, [[SEA, TILE.red, LACQUER], [ROSE, TILE.gold, JADE]], (b, [r, tile, p], v) => {
    const y = b.h;
    const at = (i: number): number => (i < 3 ? r[2] : i < 14 ? r[3] : i < 26 ? r[4] : i < 40 ? r[3] : i < 54 ? r[2] : i < 63 ? r[1] : mix(r[1], r[0], 0.5));
    for (let i = 0; i < 68; i++) b.vline(i, y - 128, 128, at(i));
    const tubes = v ? [TUBE.gold, TUBE.green, TUBE.gold] : [TUBE.pink, TUBE.cyan, TUBE.pink];
    for (const [f, q] of [y - 124, y - 94, y - 64].entries()) {
      // Panes that grow narrow towards the edges.
      b.rect(3, q, 62, 19, p[1]).hline(3, q, 62, p[4]);
      for (const [k, [x, w]] of ([[4, 5], [11, 9], [22, 11], [35, 11], [48, 9], [59, 5]] as const).entries()) {
        const lit = (f * 2 + k + v) % 5 < 2;
        for (let j = 0; j < 16; j++) for (let i = 0; i < w; i++) b.px(x + i, q + 2 + j, lit ? mix(0xffdc90, 0xe89a48, j / 16) : i + j < 6 ? 0x7f9fb6 : 0x4d6684, lit ? GLOW : win(4 + f * 6 + k));
        b.hline(x, q + 7, w, p[1]);
      }
      b.hline(1, q + 21, 66, r[4]).hline(0, q + 23, 68, tubes[f]![0], neon(tubes[f]![1])).hline(0, q + 24, 68, r[0]);
    }
    // Flat roof, a pagoda no bigger than a dovecote, and the moon.
    b.rect(-1, y - 131, 70, 4, tile[2]).hline(0, y - 131, 68, tile[4]).hline(0, y - 128, 68, tile[0]);
    b.rect(8, y - 140, 16, 9, r[2]).rect(11, y - 138, 10, 6, 0xffc870, GLOW).vline(16, y - 138, 6, p[1]);
    roof(b, 3, y - 141, 26, 7, tile, { lift: 5, top: 0.3, tube: TUBE.gold });
    b.rect(47, y - 146, 2, 15, IRON[2]).vline(47, y - 146, 15, IRON[4]);
    b.oval(48, y - 153, 10, 10, 0x2c1c3a);
    for (let j = -10; j < 10; j++) for (let i = -10; i < 10; i++) {
      const [d, e] = [Math.hypot(i + 0.5, j + 0.5), Math.hypot(i - 3.5, j + 2.5)];
      if (d < 8.6 && e > 7) b.px(48 + i, y - 153 + j, i < -4 ? 0xfff6d0 : TUBE.gold[0], neon(TUBE.gold[1]));
    }
    pot(b, 32, y - 131, 8, 0x3a6ca8);
    // Door in the middle, round windows left and right.
    b.rect(23, y - 37, 24, 37, p[0]).rect(25, y - 35, 20, 5, 0xffd890, GLOW);
    door(b, 29, y - 28, v ? JADE : LACQUER, 23, 25);
    b.rect(20, y - 40, 30, 3, tile[2]).hline(20, y - 40, 30, tile[4]).hline(20, y - 38, 30, tile[0]).rect(22, y - 3, 26, 3, STONE[3]).hline(22, y - 1, 26, STONE[1]);
    for (const x of [11, 57]) b.oval(x, y - 22, 7.4, 7.4, p[3]).oval(x, y - 22, 6, 6, p[1]).oval(x, y - 22, 5, 5, 0x2f7f9c, GLOW).rect(x - 4, y - 19, 8, 1, 0xa8e8f0, GLOW);
    b.art(8, y - 24, ['.ooo.o', 'okoooo', '.ooo.o'], { o: 0xf0803c, k: NIGHT }, GLOW);
    b.art(54, y - 23, ['.ooo.o', 'okoooo', '.ooo.o'], { o: 0xffd868, k: NIGHT }, GLOW);
    b.rect(0, y - 8, 20, 8, tile[1]).hline(0, y - 8, 20, tile[3]).rect(50, y - 8, 18, 8, tile[0]).hline(50, y - 8, 18, tile[2]);
  }),

  /** Eight corners, two storeys and no wall that is good for a cupboard. Tea tastes better in it, everybody says so. */
  'ct-octagon': haus(72, 168, 78, [[ROSE, TILE.blue, LACQUER], [OCHRE, TILE.green, JADE]], (b, [r, tile, p], v) => {
    const y = b.h;
    // Two rooms on top of each other; of the eight sides one sees three.
    const room = (x: number, q: number, w: number, h: number, id: number): void => {
      const side = Math.round(w * 0.24);
      b.rect(x, q, side, h, r[3]).rect(x + side, q, w - side * 2, h, r[2]).rect(x + w - side, q, side, h, r[1]);
      for (const [k, [px, pw]] of ([[x + 2, side - 4], [x + side + 3, w - side * 2 - 6], [x + w - side + 2, side - 4]] as const).entries()) (k + id + v) % 3 === 1 || k === 1 ? lamp(b, px, q + 4, pw, h - 13, p) : lattice(b, px, q + 4, pw, h - 13, id + k, p);
      rail(b, x - 2, q + h - 10, w + 4, p, mix(p[0], C.navy, 0.3));
      for (const px of [x - 1, x + side - 1, x + w - side - 1, x + w - 2]) b.rect(px, q, 3, h, LACQUER[2]).vline(px, q, h, LACQUER[3]).vline(px + 2, q, h, LACQUER[1]);
    };
    room(16, y - 134, 40, 34, 3);
    roof(b, 8, y - 135, 56, 24, tile, { lift: 8, top: 0.08, tube: TUBE.gold, finial: true });
    room(9, y - 92, 54, 36, 6);
    roof(b, 1, y - 92, 70, 12, tile, { lift: 8, top: 0.62, tube: TUBE.red });
    for (const x of [6, 66]) lantern(b, x, y - 86, 7, x > 30);
    // It stands on a terrace of cut stone. Steps lead up on the left, below is a gate with a round head.
    b.rect(2, y - 56, 68, 4, STONE[3]).hline(2, y - 56, 68, STONE[4]).hline(2, y - 52, 68, STONE[0]);
    courses(b, 3, y - 51, 66, 51, STONE, 6, 12);
    b.vline(3, y - 51, 51, STONE[4]).vline(68, y - 51, 51, STONE[0]);
    arch(b, 36, y - 20, 16, 17, STONE[4]);
    b.rect(20, y - 20, 32, 20, STONE[4]);
    arch(b, 36, y - 20, 13, 14, LACQUER[1]);
    b.rect(23, y - 20, 26, 20, LACQUER[1]);
    arch(b, 36, y - 20, 11, 12, 0xffcf7c, GLOW);
    b.rect(25, y - 20, 22, 20, 0xf0a858, GLOW).rect(25, y - 4, 22, 4, STONE[1]);
    // In the gate a stove with a kettle, and whoever looks after it.
    bust(b, 41, y - 4, 13, { shirt: 0x3f7f80, hair: 0xd8d4d0, style: 'bun', left: true });
    b.rect(27, y - 12, 9, 8, 0x7a3c34).hline(27, y - 12, 9, 0xb8704c).rect(29, y - 9, 5, 3, 0xff8a3c, GLOW).oval(31.5, y - 15, 3.4, 2.8, 0x4a5a80).rect(30, y - 17, 1, 1, 0xa0b0d0).rect(35, y - 16, 2, 1, 0x4a5a80);
    lantern(b, 36, y - 38, 9);
    for (const x of [11, 61]) b.rect(x - 4, y - 38, 9, 14, p[1]).rect(x - 3, y - 37, 7, 12, 0xf4b458, GLOW).vline(x, y - 37, 12, p[1]).hline(x - 3, y - 32, 7, p[1]);
    pot(b, 8, y, 9, 0x3a6ca8);
    pot(b, 59, y, 9, 0x3a6ca8);
  }),

  /** The shadow theatre. The screen is lit from behind, and the play is always about a boat that comes home. */
  'ct-shadow': haus(102, 112, 74, [[PLUM, TILE.gold, LACQUER], [SEA, TILE.red, CREAM]], (b, [r, tile, p], v) => {
    const y = b.h;
    slab(b, 0, y - 78, 102, 78, r);
    // A roof like a barrel, ribs over it.
    for (let x = 0; x < 102; x++) {
      const u = (x + 0.5) / 51 - 1;
      const top = y - 80 - Math.round(27 * Math.sqrt(1 - u * u * 0.94));
      b.vline(x, top, y - 76 - top, tile[x % 6 === 0 ? 3 : x % 6 === 5 ? 0 : u < -0.3 ? 2 : 1]).rect(x, top, 1, 2, tile[u < 0.7 ? 4 : 2]);
    }
    roof(b, 34, y - 106, 34, 5, tile, { lift: 4, top: 0.5 });
    b.rect(-1, y - 79, 104, 4, tile[2]).hline(0, y - 79, 102, tile[4]).hline(0, y - 75, 102, tile[0]);
    // The screen, brightest where the lamp hangs.
    b.rect(8, y - 72, 86, 40, LACQUER[1]).hline(8, y - 72, 86, LACQUER[3]).rect(10, y - 70, 82, 36, GOLD[2]);
    for (let j = 0; j < 34; j++) for (let i = 0; i < 80; i++) {
      const d = Math.hypot((i - 52) / 44, (j - 11) / 26);
      b.px(11 + i, y - 69 + j, mix(0xfff2c8, 0xf0a04c, Math.min(1, Math.round(d * 6) / 6)), GLOW);
    }
    const ink = 0x4a2430;
    // Hills, a pine, a bridge, the boat with its ribbed sail, three birds far away.
    for (let i = 0; i < 80; i++) {
      const h = Math.round(4 + 5 * Math.sin(i / 9) ** 2 + (i > 54 ? (i - 54) * 0.36 : 0));
      if (i < 24 || i > 50) b.vline(11 + i, y - 35 - h, h, i > 50 ? mix(ink, 0xf0a04c, 0.35) : ink);
    }
    b.hline(11, y - 36, 80, ink).line(18, y - 40, 22, y - 57, ink).line(19, y - 40, 23, y - 57, ink);
    for (const [x, q, w] of [[15, 58, 12], [20, 62, 11], [13, 53, 8]] as const) b.oval(x + w / 2, y - q, w / 2, 1.8, ink);
    b.poly([[44, y - 60], [56, y - 57], [57, y - 43], [43, y - 43]], ink).vline(50, y - 63, 24, ink);
    for (const q of [57, 53, 49, 45]) b.line(44, y - q, 56, y - q + 2, 0xf0b868, GLOW);
    b.poly([[38, y - 41], [62, y - 41], [58, y - 37], [42, y - 37]], ink);
    for (const [x, q] of [[70, 62], [76, 59], [67, 57]] as const) b.art(x, y - q, ['o.o', '.o.'], { o: ink });
    for (const x of [8, 92]) column(b, x, y - 73, 42);
    // Two rows of heads in front of it, an entrance left and right.
    b.rect(8, y - 31, 86, 4, LACQUER[2]).hline(8, y - 31, 86, LACQUER[4]).hline(8, y - 27, 86, LACQUER[0]);
    for (let k = 0; k < 7; k++) {
      const [x, q] = [24 + k * 8, y - 18 - (k % 2)];
      b.art(x, q, ['.hhhh.', 'hhhhhh', 'hhhhhh', 'hhhhhh', '.hhhh.', '..ss..'], { h: [0x3a3246, 0x7a6a78, 0x4a3036][(k * 2) % 3]!, s: 0xc98a68 });
      b.rect(x - 1, q + 6, 8, 6, [0xa8444a, 0x44688c, 0x528a68][k % 3]!).hline(x, q + 6, 6, [0xe0706a, 0x7a9cc0, 0x8ac0a0][k % 3]!);
    }
    b.rect(20, y - 7, 62, 7, p[1]).hline(20, y - 7, 62, p[3]).hline(20, y - 3, 62, p[0]);
    door(b, 4, y - 25, v ? LACQUER : JADE, 11, 25);
    door(b, 87, y - 25, v ? LACQUER : JADE, 13, 25);
    for (const x of [20, 81]) lantern(b, x, y - 27, 7, true);
  }),

  /** One roof for everything. It begins over the fourth floor and ends where one can touch it. */
  'ct-sweep': haus(96, 146, 60, [[CREAM, TILE.green, LACQUER], [BRICK, TILE.gold, JADE]], (b, [r, tile, p], v) => {
    const y = b.h;
    const top = (x: number): number => y - 50 - Math.round(80 * (1 - Math.max(0, x - 30) / 66) ** 1.7);
    slab(b, 0, y - 118, 38, 118, r);
    for (let x = 30; x < 96; x++) b.vline(x, top(x) + 6, y - top(x) - 6, x > 94 ? r[0] : r[2]);
    // The sweep: tiles in lines along the slope, a gilded edge, and the end turned up.
    for (let x = 24; x < 96; x++) {
      const q = x < 30 ? y - 130 : top(x);
      const thick = 15 - Math.round((x - 24) / 12);
      for (let j = 0; j < thick; j++) b.px(x, q + j, j === 0 ? tile[4] : j > thick - 3 ? LACQUER[j === thick - 1 ? 0 : 2] : j % 4 === 0 ? tile[0] : (x + j) % 5 === 0 ? tile[1] : tile[j < 5 ? 3 : 2]);
    }
    for (let k = 0; k < 6; k++) b.rect(92 + Math.min(3, k), y - 51 - k, 2, 3, k > 3 ? GOLD[4] : tile[3]);
    roof(b, -2, y - 120, 44, 14, tile, { lift: 6, top: 0.36, tube: TUBE.gold, finial: true });
    // The tall part has a window for every floor, the slope a dormer with somebody who reads.
    for (const [f, q] of [y - 112, y - 84, y - 56].entries()) {
      for (const [k, x] of [6, 21].entries()) {
        (f + k + v) % 2 ? lamp(b, x, q, 11, 19, p) : lattice(b, x, q, 11, 19, 3 + f * 2 + k, p);
        sill(b, x - 2, q + 20, 15);
      }
      b.hline(0, q + 24, 37, r[1]).hline(0, q + 25, 37, r[3]);
    }
    b.rect(50, y - 88, 24, 22, r[2]).vline(50, y - 88, 22, r[3]).vline(73, y - 88, 22, r[1]).rect(53, y - 85, 18, 18, p[1]).rect(54, y - 84, 16, 16, 0xffd080, GLOW).rect(54, y - 76, 16, 8, 0xf0a858, GLOW);
    bust(b, 62, y - 68, 12, { shirt: v ? 0xc8503c : 0x3f7f80, hair: 0x2b2738, style: 'long', glasses: true });
    b.rect(65, y - 72, 5, 4, C.paper).vline(67, y - 72, 4, 0xa89498).rect(51, y - 68, 22, 2, CREAM[3]);
    roof(b, 46, y - 88, 32, 7, tile, { lift: 5, top: 0.4, tube: TUBE.red });
    b.oval(56, y - 54, 9, 9, p[3]).oval(56, y - 54, 7.6, 7.6, p[1]).oval(56, y - 54, 6.6, 6.6, 0xffc870, GLOW);
    for (const i of [-3, 2]) b.vline(56 + i, y - 60, 12, p[1]).hline(50, y - 54 + i, 12, p[1]);
    // Below: doors that slide, paper behind wood, and a bench.
    b.rect(43, y - 38, 46, 38, p[1]).hline(43, y - 38, 46, p[3]);
    for (let k = 0; k < 4; k++) {
      const x = 45 + k * 11;
      for (let j = 0; j < 27; j++) b.hline(x, y - 36 + j, 9, mix(0xffe0a0, 0xe8964c, j / 27), GLOW);
      b.vline(x + 4, y - 36, 27, p[2]);
      for (const j of [6, 13, 20]) b.hline(x, y - 36 + j, 9, p[2]);
      b.rect(x, y - 9, 9, 7, p[2]).hline(x, y - 9, 9, p[4]);
    }
    b.rect(41, y - 2, 50, 2, STONE[3]);
    door(b, 13, y - 30, v ? LACQUER : JADE, 21, 27);
    b.rect(11, y - 3, 15, 3, STONE[3]).hline(11, y - 1, 15, STONE[1]);
    lantern(b, 7, y - 28, 7);
    lantern(b, 32, y - 28, 7);
    lantern(b, 91, y - 44, 7, true);
  }),

  /** Three houses that share two walls: low, high, low. In the high one hangs the longest string of lanterns of the hill. */
  'ct-three': haus(112, 160, 74, [[OCHRE, TILE.red, JADE], [SLATE, TILE.gold, LACQUER]], (b, [r, tile, p], v) => {
    const y = b.h;
    const side = v ? ROSE : SEA;
    for (const [k, x] of [0, 76].entries()) {
      slab(b, x, y - 82, 36, 82, side);
      roof(b, x - (k ? 0 : 2), y - 83, 38, 11, k ? TILE.green : TILE.blue, { lift: 6, top: 0.4 });
      for (const [i, wx] of [5, 20].entries()) {
        (k + i + v) % 2 ? lamp(b, x + wx, y - 74, 11, 20, p) : lattice(b, x + wx, y - 74, 11, 20, 3 + k * 2 + i, p);
        sill(b, x + wx - 2, y - 53, 15);
      }
      b.hline(x, y - 46, 36, side[4]).hline(x, y - 45, 36, side[0]);
    }
    blooms(b, 81, y - 53, 11, [0xff7aa4, 0xffd868]);
    cat(b, 23, y - 53, 0x4a4260, 0xf0e0d8);
    // In the middle five floors, open to the front, no wider than a room.
    slab(b, 36, y - 138, 40, 138, r);
    roof(b, 31, y - 139, 50, 16, tile, { lift: 8, top: 0.26, tube: TUBE.gold, finial: true });
    for (let f = 0; f < 3; f++) {
      const q = y - 132 + f * 31;
      b.rect(40, q, 32, 20, DARK);
      (f + v) % 2 ? lamp(b, 43, q + 1, 10, 19, p) : lattice(b, 43, q + 1, 10, 19, 9 + f, p);
      (f + v) % 2 ? lattice(b, 59, q + 1, 10, 19, 12 + f, p) : lamp(b, 59, q + 1, 10, 19, p);
      rail(b, 38, q + 17, 36, p, mix(p[0], C.navy, 0.3));
      b.hline(38, q + 26, 36, GOLD[2]);
    }
    for (let k = 0; k < 7; k++) lantern(b, 56, y - 130 + k * 13, k % 2 ? 7 : 9, k % 2 === 1);
    // Ground floors: a door, a gate with a bench behind it, and a window full of bamboo steamers.
    door(b, 5, y - 34, LACQUER, 21, 31);
    b.rect(3, y - 3, 15, 3, STONE[3]).hline(3, y - 1, 15, STONE[1]).rect(5, y - 41, 11, 5, 0xffd890, GLOW);
    b.rect(21, y - 36, 11, 20, p[1]).rect(22, y - 35, 9, 18, 0xf4b458, GLOW).vline(26, y - 35, 18, p[1]).hline(22, y - 29, 9, p[1]).hline(22, y - 23, 9, p[1]);
    b.rect(38, y - 38, 36, 38, LACQUER[1]).rect(41, y - 35, 30, 35, 0xf0a858, GLOW).rect(41, y - 35, 30, 11, 0xffd488, GLOW);
    for (const x of [38, 71]) b.rect(x, y - 38, 3, 38, LACQUER[2]).vline(x, y - 38, 38, LACQUER[4]);
    b.rect(38, y - 40, 36, 3, GOLD[2]).hline(38, y - 40, 36, GOLD[4]);
    bust(b, 48, y - 8, 14, { shirt: 0x3a5a7c, hair: 0xd8d4d0, beard: true });
    bust(b, 64, y - 8, 14, { shirt: 0xc8503c, hair: 0x2b2738, style: 'bun', left: true });
    b.rect(43, y - 8, 26, 3, 0x7a3c34).hline(43, y - 8, 26, 0xd89060).rect(53, y - 11, 6, 3, 0xf6ead8).rect(41, y - 5, 30, 5, 0x9a4a34);
    b.rect(80, y - 40, 28, 28, p[1]).rect(82, y - 38, 24, 24, 0xffcf80, GLOW);
    for (const [x, n] of [[83, 4], [95, 3]] as const) for (let k = 0; k < n; k++) b.rect(x, y - 19 - k * 5, 10, 5, 0xd8a860).hline(x, y - 19 - k * 5, 10, 0xfff0c0).hline(x, y - 15 - k * 5, 10, 0x9a6a3c);
    b.rect(79, y - 14, 30, 3, CREAM[3]).rect(82, y - 11, 24, 11, side[1]).hline(82, y - 11, 24, side[0]);
    pot(b, 90, y, 7, 0x3a6ca8);
  }),

  /** The kite loft: at night it looks as if the roof itself wanted to fly. */
  'ct-wing': haus(86, 150, 100, [[LACQUER, TILE.blue, CREAM], [SEA, TILE.gold, LACQUER]], (b, [r, tile, p], v) => {
    const y = b.h;
    slab(b, 6, y - 108, 74, 108, r);
    // Four roofs one over the other, each a little shorter than the last, no walls between them: only light.
    for (let k = 0; k < 4; k++) {
      const [w, q] = [38 + k * 16, y - 140 + k * 11];
      if (k) b.rect(43 - w / 2 + 9, q - 3, w - 18, 4, 0xffc870, GLOW);
      roof(b, 43 - w / 2, q, w, 8, tile, { lift: 7, top: k ? 0.72 : 0.3, tube: k % 2 ? TUBE.pink : TUBE.gold, finial: k === 0 });
    }
    // One window for the whole loft. Kites dry under the ceiling.
    b.rect(11, y - 95, 64, 40, p[1]).hline(11, y - 95, 64, p[3]);
    for (let j = 0; j < 34; j++) b.hline(14, y - 92 + j, 58, mix(0xffe0a0, 0xe89a50, j / 34), GLOW);
    for (const [x, q, c, e] of [[24, 82, 0xd8483c, 0xf8d060], [42, 86, 0x3f9ab0, 0xf6ead8], [61, 81, 0x4aa070, 0xf08a4c]] as const) {
      b.vline(x, y - 92, 92 - q - 5, NIGHT).poly([[x, y - q - 6], [x + 7, y - q], [x, y - q + 9], [x - 7, y - q]], c).poly([[x, y - q - 6], [x + 7, y - q], [x, y - q]], e).poly([[x, y - q], [x, y - q + 9], [x - 7, y - q]], e);
      for (let k = 0; k < 3; k++) b.rect(x - 1 + (k % 2) * 2, y - q + 10 + k * 3, 2, 2, k % 2 ? c : e);
    }
    bust(b, 34, y - 58, 13, { shirt: 0x3a5a7c, hair: 0x2b2738, style: 'bun' });
    bust(b, 53, y - 58, 11, { shirt: 0xf0c050, hair: 0x2b2738, left: true });
    for (const x of [30, 55]) b.vline(x, y - 92, 34, p[1]);
    b.rect(8, y - 58, 70, 3, p[2]).hline(8, y - 58, 70, p[4]).hline(8, y - 55, 70, r[0]);
    // Below: a workshop with rolls of paper, a door, and rods of bamboo on the wall.
    b.rect(6, y - 41, 74, 41, r[1]).vline(6, y - 41, 41, r[2]).vline(79, y - 41, 41, r[0]);
    b.rect(11, y - 36, 38, 27, p[1]).rect(13, y - 34, 34, 23, 0xf4b45c, GLOW).rect(13, y - 34, 34, 8, 0xffdc94, GLOW);
    for (let k = 0; k < 7; k++) {
      const c = [0xd8483c, 0xf6ead8, 0x3f9ab0, 0xf0c050, 0x4aa070, 0xe0709a, 0x5a6ab0][k]!;
      const h = 12 + ((k * 5) % 7);
      b.rect(15 + k * 4.4, y - 11 - h, 4, h, c).vline(15 + k * 4.4, y - 11 - h, h, mix(c, C.paper, 0.5)).rect(16 + k * 4.4, y - 11 - h, 2, 1, NIGHT);
    }
    b.rect(10, y - 10, 40, 3, p[3]).hline(10, y - 7, 40, r[0]);
    door(b, 56, y - 34, v ? LACQUER : JADE, 31, 31);
    b.rect(54, y - 3, 15, 3, STONE[3]).hline(54, y - 1, 15, STONE[1]).rect(56, y - 40, 11, 4, 0xffd890, GLOW);
    for (const [i, h] of [30, 34, 28].entries()) b.vline(73 + i * 2, y - h, h, i % 2 ? 0xa8c060 : 0x7a9a4c);
    b.hline(72, y - 14, 7, 0xd8a860);
    lantern(b, 52, y - 38, 7);
    lantern(b, 6, y - 48, 7);
    lantern(b, 80, y - 48, 7);
  }),
};

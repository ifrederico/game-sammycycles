import { MAT, mix, type Bitmap } from '../../Bitmap.ts';
import { flecks } from '../../BlockArt.ts';
import { C, R, ramp, type Ramp } from '../../Palette.ts';
import type { House } from '../Pack.ts';
import { door, shop, type ShopName } from './Shops.ts';
import { bowl, dragon, fan, fish, pagoda, teapot } from './Neon.ts';
import { bulbs, column, CREAM, GLOW, GOLD, JADE, LACQUER, lantern, lattice, neon, rail, roof, scroll, sign, STONE, TILE, TUBE, win } from './Tools.ts';

/** The seven houses that everybody photographs, three storeys as a rule. Every coat has a shop of its own, so that no two in sight are the same. */

export const BRICK: Ramp = [0x5a3246, 0x8c4444, 0xb85c48, 0xc97860, 0xe6a884];
export const OCHRE: Ramp = [0x7d5648, 0xb98a50, 0xe4b862, 0xf0cc80, 0xfbe6b0];
export const ROSE: Ramp = [0x7a4a5c, 0xb8706c, 0xdf9680, 0xecb096, 0xfad4b8];
export const SEA: Ramp = [0x2c4f60, 0x477c84, 0x68a8a0, 0x86bfb0, 0xb8dcc4];
export const DARK = 0x33243c;

export const wall = (b: Bitmap, y: number, r: Ramp): void => {
  b.rect(0, y, b.w, b.h - y, r[2]).vline(0, y, b.h - y, r[3]).vline(b.w - 1, y, b.h - y, r[1]);
};

/** A band of stone between two storeys. */
export const band = (b: Bitmap, y: number, r: Ramp): void => {
  b.rect(0, y, b.w, 3, r[3]).hline(0, y, b.w, r[4]).hline(0, y + 3, b.w, r[0]);
};

/** The entrance to the flats: two steps, a red door, and a light over it. 24 wide. */
export const entrance = (b: Bitmap, x: number, y: number, r: Ramp, leaf: Ramp, id: number): void => {
  b.rect(x, y, 24, 48, r[1]).vline(x, y, 48, r[2]).vline(x + 23, y, 48, r[0]).hline(x, y, 24, r[3]);
  b.rect(x + 4, y + 11, 16, 33, r[0]);
  door(b, x + 6, y + 14, leaf, id, 30);
  b.rect(x + 6, y + 6, 12, 5, 0xffd890, MAT.glow).hline(x + 5, y + 5, 14, GOLD[3]).hline(x + 5, y + 11, 14, GOLD[1]);
  b.rect(x + 3, y + 44, 18, 2, STONE[3]).rect(x + 1, y + 46, 22, 2, STONE[2]).hline(x + 3, y + 45, 18, STONE[1]);
};

/** An open gallery: lit rooms at the back, columns and a fretwork rail in front. */
export const gallery = (b: Bitmap, x: number, y: number, w: number, h: number, posts: number, paint: Ramp, id: number, lit = false): void => {
  b.rect(x, y, w, h, DARK).hline(x, y, w, 0x231a30);
  const step = (w - 3) / posts;
  for (let i = 0; i < posts; i++) {
    const a = Math.round(x + i * step) + 5;
    const z = Math.round(x + (i + 1) * step) - 3;
    lattice(b, a, y + 4, z - a + 1, h - 6, id + i, paint);
  }
  for (let i = 0; i <= posts; i++) column(b, Math.round(x + i * step), y, h);
  if (lit) for (let i = 0; i < posts; i++) lantern(b, Math.round(x + (i + 0.5) * step) + 1, y + 1, 7, i % 2 === 1);
  rail(b, x, y + h - 9, w, paint, mix(paint[0], C.navy, 0.3));
  b.hline(x, y + h, w, GOLD[2]);
};

/** A round door in the wall. The lattice leaves stand open, and in the light behind them a little pine grows on its table. */
export const moon = (b: Bitmap, cx: number, cy: number, r: number, frame: Ramp): void => {
  b.oval(cx, cy, r + 3, r + 3, frame[1]).oval(cx, cy, r + 2, r + 2, frame[3]);
  b.oval(cx, cy, r, r, 0xf4b458, GLOW).oval(cx, cy - 2, r * 0.62, r * 0.62, 0xffd98a, GLOW);
  for (let j = -r; j < r; j++) for (let i = -r; i < r; i++) {
    if (Math.hypot(i + 0.5, j + 0.5) > r) continue;
    const a = Math.floor(Math.abs(i + 0.5));
    if (a === r - 6 || (a > r - 6 && (a % 3 === 0 || (j + 40) % 4 === 0))) b.px(cx + i, cy + j, frame[1]);
  }
  b.art(cx - 5, cy - 4, ['..ggg.....', '.gGGgg....', '...k.ggg..', '...kkGggg.', '....kk....', '....kk....', '..bbbbbb..', '...bbbb...'], { g: 0x2f6a4c, G: 0x4a9a5c, k: 0x5a3438, b: 0x3a6ca8 });
  b.rect(cx - 6, cy + 4, 12, 2, frame[1]).vline(cx - 5, cy + 6, 6, frame[1]).vline(cx + 4, cy + 6, 6, frame[1]);
};

export const paper = (b: Bitmap, y: number, w: number): void => {
  // Painted board with a running key under the eaves.
  b.rect(0, y, w, 6, LACQUER[1]).hline(0, y, w, LACQUER[0]).hline(0, y + 5, w, GOLD[2]);
  for (let i = 0; i < w; i++) if (i % 8 < 5 && i % 8 !== 3) b.px(i, y + 2 + (i % 8 === 1 || i % 8 === 2 ? 1 : 0), JADE[4]);
};

/** A narrow storey between two roofs. */
export const loft = (b: Bitmap, x: number, y: number, w: number, h: number, id: number, r: Ramp = LACQUER): void => {
  b.rect(x, y, w, h, r[1]);
  const n = Math.max(1, Math.round(w / 12));
  const step = w / n;
  for (let i = 0; i < n; i++) b.rect(Math.round(x + i * step) + 2, y + 2, Math.round(step) - 4, h - 3, 0xf2b860, win(id + i));
  for (let i = 0; i <= n; i++) b.vline(Math.min(x + w - 1, Math.round(x + i * step)), y, h, r[3]);
  b.hline(x, y, w, r[0]).hline(x, y + h - 1, w, GOLD[2]);
};

interface Coat { wall: Ramp; tile: Ramp; paint: Ramp; shop: ShopName }

const TOWER: readonly Coat[] = [
  { wall: BRICK, tile: TILE.green, paint: JADE, shop: 'dimsum' },
  { wall: OCHRE, tile: TILE.red, paint: LACQUER, shop: 'tea' },
  { wall: SEA, tile: TILE.gold, paint: LACQUER, shop: 'kites' },
  { wall: CREAM, tile: TILE.green, paint: LACQUER, shop: 'noodles' },
];

/** The corner house of the old bazaars: brick below, two galleries, and a pagoda on top. */
const tower: House = {
  w: 72, h: 178, eaves: 128, walls: TOWER.map((c) => c.wall[2]), shops: TOWER.map((c) => `ct-${c.shop}`),
  draw(b, coat) {
    const c = TOWER[coat]!;
    wall(b, 50, c.wall);
    roof(b, 18, 21, 36, 11, c.tile, { lift: 6, top: 0.34, tube: TUBE.gold, finial: true });
    loft(b, 24, 24, 24, 10, 2);
    roof(b, 8, 47, 56, 13, c.tile, { lift: 7, top: 0.52, tube: TUBE.gold });
    paper(b, 50, 72);
    gallery(b, 0, 56, 72, 33, 3, c.paint, 5);
    band(b, 90, c.wall);
    if (coat === 0) {
      for (const [x, id] of [[5, 9], [57, 10]] as const) lattice(b, x, 97, 10, 24, id, c.paint);
      fan(b, 20, 95);
    } else if (coat === 1) {
      for (const [x, id] of [[5, 9], [57, 10]] as const) lattice(b, x, 97, 10, 24, id, c.paint);
      teapot(b, 20, 97);
    } else {
      for (let i = 0; i < 4; i++) lattice(b, 6 + i * 17, 97, 10, 24, 9 + i, c.paint);
    }
    band(b, 126, c.wall);
    shop(b, 0, 130, c.shop);
    entrance(b, 48, 130, c.wall, coat === 1 ? JADE : LACQUER, 14);
  },
};

const LOGGIA: readonly Coat[] = [
  { wall: CREAM, tile: TILE.green, paint: JADE, shop: 'herbs' },
  { wall: ROSE, tile: TILE.gold, paint: ramp(0x2f8f94), shop: 'kites' },
  { wall: SEA, tile: TILE.red, paint: OCHRE, shop: 'bakery' },
  { wall: OCHRE, tile: TILE.green, paint: LACQUER, shop: 'duck' },
];

/** A family association: painted galleries from wall to wall on every floor. */
const loggia: House = {
  w: 72, h: 152, eaves: 130, walls: LOGGIA.map((c) => c.wall[2]), shops: LOGGIA.map((c) => `ct-${c.shop}`),
  draw(b, coat) {
    const c = LOGGIA[coat]!;
    wall(b, 20, c.wall);
    roof(b, 0, 21, 72, 15, c.tile, { lift: 8, top: 0.7, tube: coat % 2 ? TUBE.pink : TUBE.green });
    paper(b, 24, 72);
    gallery(b, 4, 30, 64, 32, 4, c.paint, 20, coat % 2 === 0);
    b.rect(0, 63, 72, 3, c.wall[3]).hline(0, 66, 72, c.wall[1]);
    gallery(b, 4, 67, 64, 32, coat % 2 ? 2 : 4, c.paint, 26, coat % 2 === 1);
    band(b, 100, c.wall);
    shop(b, 24, 104, c.shop);
    entrance(b, 0, 104, c.wall, coat === 3 ? JADE : LACQUER, 30);
  },
};

const MOON: readonly Coat[] = [
  { wall: ROSE, tile: TILE.green, paint: LACQUER, shop: 'jade' },
  { wall: CREAM, tile: TILE.red, paint: JADE, shop: 'silk' },
  { wall: SEA, tile: TILE.gold, paint: LACQUER, shop: 'tea' },
  { wall: OCHRE, tile: TILE.blue, paint: JADE, shop: 'herbs' },
  { wall: BRICK, tile: TILE.green, paint: CREAM, shop: 'lanterns' },
];

/** Plain stucco around one round door on the balcony. */
const moonHouse: House = {
  w: 72, h: 142, eaves: 116, walls: MOON.map((c) => c.wall[2]), shops: MOON.map((c) => `ct-${c.shop}`),
  draw(b, coat) {
    const c = MOON[coat]!;
    wall(b, 24, c.wall);
    // Two short roofs left and right of a higher one.
    roof(b, 0, 28, 72, 9, c.tile, { lift: 5, top: 0.86 });
    roof(b, 12, 23, 48, 14, c.tile, { lift: 7, top: 0.5, tube: TUBE.red, finial: true });
    b.rect(16, 26, 40, 5, c.wall[2]).hline(12, 26, 48, LACQUER[0]);
    paper(b, 31, 72);
    bulbs(b, 0, 37, 72);
    moon(b, 36, 57, 13, c.paint);
    for (const [x, id] of [[5, 34], [58, 35]] as const) lattice(b, x, 46, 9, 24, id, c.paint);
    b.rect(10, 72, 52, 2, GOLD[2]);
    rail(b, 10, 72, 52, c.paint, mix(c.paint[0], C.navy, 0.3));
    for (const x of [12, 34, 57]) b.rect(x, 81, 3, 3, GOLD[1]).px(x, 84, GOLD[0]);
    b.hline(10, 81, 52, c.wall[0]);
    lantern(b, 6, 74, 7);
    lantern(b, 65, 74, 7);
    band(b, 90, c.wall);
    shop(b, 0, 94, c.shop);
    entrance(b, 48, 94, c.wall, c.paint, 36);
  },
};

const BAYS: readonly Coat[] = [
  { wall: BRICK, tile: TILE.green, paint: CREAM, shop: 'lanterns' },
  { wall: OCHRE, tile: TILE.red, paint: JADE, shop: 'silk' },
  { wall: ROSE, tile: TILE.blue, paint: CREAM, shop: 'herbs' },
  { wall: BRICK, tile: TILE.gold, paint: JADE, shop: 'jade' },
];

/** The narrow one: a bay window over two storeys, a small roof, and a tall sign. */
const bays: House = {
  w: 48, h: 138, eaves: 120, walls: BAYS.map((c) => c.wall[2]), shops: BAYS.map((c) => `ct-${c.shop}`),
  draw(b, coat) {
    const c = BAYS[coat]!;
    wall(b, 16, c.wall);
    if (c.wall === BRICK) flecks(b, 5, 26, c.wall, 0, 24, 48, 88);
    roof(b, 0, 17, 48, 11, c.tile, { lift: 6, top: 0.62, tube: coat % 2 ? TUBE.gold : TUBE.cyan });
    paper(b, 20, 48);
    // The bay leans out: light side, front, dark side.
    b.rect(3, 29, 25, 56, c.paint[2]).vline(3, 29, 56, c.paint[4]).rect(25, 29, 3, 56, c.paint[1]).hline(4, 85, 23, c.paint[1]).hline(6, 86, 19, c.paint[0]);
    for (const [y, id] of [[33, 38], [61, 40]] as const) {
      lattice(b, 6, y, 7, 18, id, c.paint);
      lattice(b, 16, y, 7, 18, id, c.paint);
      b.rect(3, y + 21, 25, 4, c.tile[2]).hline(3, y + 21, 25, c.tile[4]).hline(3, y + 24, 25, c.tile[0]);
      for (let i = 0; i < 25; i += 4) b.px(4 + i, y + 23, c.tile[0]);
    }
    scroll(b, 30, 34, coat === 1 ? ['平', '安'] : coat === 3 ? ['金', '山'] : ['大', '吉'], coat % 2 ? TUBE.gold : TUBE.red, coat % 2 ? TUBE.red : TUBE.green);
    band(b, 87, c.wall);
    shop(b, 0, 90, c.shop);
  },
};

const TERRACE: readonly Coat[] = [
  { wall: SEA, tile: TILE.gold, paint: LACQUER, shop: 'noodles' },
  { wall: BRICK, tile: TILE.green, paint: JADE, shop: 'silk' },
  { wall: ROSE, tile: TILE.red, paint: CREAM, shop: 'kites' },
  { wall: OCHRE, tile: TILE.green, paint: JADE, shop: 'lanterns' },
];

/** A flat roof with a pavilion on it, for those who drink their tea above the street. */
const terrace: House = {
  w: 48, h: 152, eaves: 112, walls: TERRACE.map((c) => c.wall[2]), shops: TERRACE.map((c) => `ct-${c.shop}`),
  draw(b, coat) {
    const c = TERRACE[coat]!;
    const x = coat % 2 ? 14 : 0;
    wall(b, 40, c.wall);
    if (c.wall === BRICK) flecks(b, 3, 24, c.wall, 0, 46, 48, 100);
    // The pavilion: a lamp, a table, and a view.
    b.rect(x + 5, 20, 24, 20, 0x3a2a4c).rect(x + 8, 32, 18, 1, LACQUER[1]);
    for (const at of [x + 4, x + 27]) b.vline(at, 18, 22, LACQUER[3]).vline(at + 1, 18, 22, LACQUER[2]).vline(at + 2, 18, 22, LACQUER[1]);
    lantern(b, x + 17, 19, 9, coat % 2 === 0);
    roof(b, x, 17, 34, 10, c.tile, { lift: 6, top: 0.3, tube: coat % 2 ? TUBE.gold : TUBE.pink, finial: true });
    const pots = coat % 2 ? 2 : 38;
    b.oval(pots + 4, 28, 4, 5, 0x4a9a5c).oval(pots + 3, 27, 2.5, 3, 0x7cc070).rect(pots + 2, 33, 5, 4, 0xc87848);
    rail(b, 0, 34, 48, c.paint, mix(c.paint[0], C.navy, 0.3));
    band(b, 43, c.wall);
    for (const [y, id] of [[50, 8], [77, 11]] as const) {
      for (let i = 0; i < 3; i++) lattice(b, 5 + i * 14, y, 9, 20, id + i, c.paint);
      b.hline(3, y + 22, 42, c.wall[4]).hline(3, y + 23, 42, c.wall[1]);
    }
    b.rect(1, 100, 46, 4, c.tile[2]).hline(1, 100, 46, c.tile[4]).hline(1, 103, 46, c.tile[0]);
    for (let i = 3; i < 46; i += 4) b.vline(i, 101, 2, c.tile[0]);
    shop(b, 0, 104, c.shop);
  },
};

const HALL: readonly Coat[] = [
  { wall: LACQUER, tile: TILE.green, paint: JADE, shop: 'bakery' },
  { wall: CREAM, tile: TILE.gold, paint: LACQUER, shop: 'dimsum' },
  { wall: SEA, tile: TILE.red, paint: OCHRE, shop: 'tea' },
  { wall: ROSE, tile: TILE.blue, paint: CREAM, shop: 'jade' },
  { wall: OCHRE, tile: TILE.green, paint: LACQUER, shop: 'silk' },
];

/** Three roofs on top of each other and nothing but columns in between: the old telephone exchange was built like this. */
const hall: House = {
  w: 96, h: 124, eaves: 52, walls: HALL.map((c) => c.wall[1]), shops: HALL.map((c) => `ct-${c.shop}`),
  draw(b, coat) {
    const c = HALL[coat]!;
    roof(b, 24, 22, 48, 12, c.tile, { lift: 6, top: 0.42, tube: TUBE.red, finial: true });
    loft(b, 32, 25, 32, 11, 4, LACQUER);
    roof(b, 12, 48, 72, 12, c.tile, { lift: 7, top: 0.6, tube: TUBE.gold });
    loft(b, 20, 51, 56, 12, 7, LACQUER);
    roof(b, 0, 75, 96, 12, c.tile, { lift: 7, top: 0.74, tube: TUBE.green });
    wall(b, 76, c.wall);
    b.hline(0, 78, 96, LACQUER[0]);
    shop(b, 24, 76, c.shop);
    // Open porches on both sides, with a lantern each.
    for (const [x, id] of [[0, 12], [72, 13]] as const) {
      b.rect(x, 79, 24, 45, DARK);
      lattice(b, x + 7, 92, 10, 22, id, c.paint);
      column(b, x + 2, 78, 46);
      column(b, x + 19, 78, 46);
      lantern(b, x + 12, 79, 9, x > 0);
      rail(b, x, 113, 24, c.paint, mix(c.paint[0], C.navy, 0.3));
      b.hline(x, 122, 24, STONE[3]).hline(x, 123, 24, STONE[1]);
    }
  },
};

const PALACE: readonly Coat[] = [
  { wall: BRICK, tile: TILE.green, paint: JADE, shop: 'duck' },
  { wall: SEA, tile: TILE.red, paint: LACQUER, shop: 'dimsum' },
  { wall: ROSE, tile: TILE.gold, paint: JADE, shop: 'noodles' },
  { wall: OCHRE, tile: TILE.blue, paint: LACQUER, shop: 'tea' },
];

/** The restaurant everybody photographs: a dragon of neon over the whole front. */
const palace: House = {
  w: 96, h: 160, eaves: 130, walls: PALACE.map((c) => c.wall[2]), shops: PALACE.map((c) => `ct-${c.shop}`),
  draw(b, coat) {
    const c = PALACE[coat]!;
    wall(b, 28, c.wall);
    if (coat === 0) flecks(b, 9, 40, c.wall, 0, 60, 96, 108);
    roof(b, 0, 31, 96, 12, c.tile, { lift: 7, top: 0.78, tube: TUBE.gold });
    roof(b, 28, 15, 40, 9, c.tile, { lift: 5, top: 0.4, tube: TUBE.gold, finial: false });
    paper(b, 34, 96);
    gallery(b, 4, 40, 88, 30, 5, c.paint, 40);
    b.rect(4, 74, 88, 34, 0x2c1c3a).frame(4, 74, 88, 34, GOLD[2]).hline(4, 74, 88, GOLD[4]);
    if (coat === 0) dragon(b, 8, 77);
    else if (coat === 1) {
      fish(b, 12, 80);
      pagoda(b, 62, 76);
    } else {
      const [left, right] = coat === 2 ? (['大', '吉'] as const) : (['平', '安'] as const);
      if (coat === 2) bowl(b, 32, 76);
      else teapot(b, 32, 77);
      sign(b, 14, 85, left, TUBE.gold[0], neon(TUBE.gold[1]));
      sign(b, 71, 85, right, TUBE.gold[0], neon(TUBE.gold[1]));
    }
    band(b, 109, c.wall);
    shop(b, 24, 112, c.shop);
    entrance(b, 0, 112, c.wall, LACQUER, 45);
    entrance(b, 72, 112, c.wall, LACQUER, 46);
  },
};

export const HOUSES: Readonly<Record<string, House>> = {
  'ct-tower': tower, 'ct-loggia': loggia, 'ct-moon': moonHouse, 'ct-bays': bays, 'ct-terrace': terrace, 'ct-hall': hall, 'ct-palace': palace,
};

/** For the long fronts in between: brick with arched windows, and a row of tiles along the edge. */
export const walkup = {
  wall: BRICK,
  bays: [
    (b: Bitmap): void => {
      b.rect(0, 0, 24, 36, BRICK[2]);
      lattice(b, 7, 7, 10, 22, 0, JADE);
      b.hline(5, 30, 14, CREAM[4]).hline(5, 31, 14, CREAM[1]).rect(5, 3, 14, 3, CREAM[2]).hline(5, 3, 14, CREAM[4]);
    },
    (b: Bitmap): void => {
      b.rect(0, 0, 24, 36, BRICK[2]);
      lattice(b, 6, 5, 12, 26, 1, LACQUER);
      rail(b, 1, 24, 22, JADE, mix(JADE[0], C.navy, 0.3));
      b.hline(1, 33, 22, BRICK[0]);
    },
  ],
  mix: [0, 0, 1],
  top: { h: 15, draw: (b: Bitmap): void => {
    b.rect(0, 0, 24, 15, BRICK[2]);
    for (let i = 0; i < 24; i++) for (let j = 0; j < 8; j++) b.px(i, j, TILE.green[i % 4 === 0 ? 3 : i % 4 === 3 ? 0 : j > 4 ? 2 : 1]);
    b.hline(0, 0, 24, GOLD[3]).hline(0, 8, 24, TUBE.green[0], neon(TUBE.green[1])).hline(0, 9, 24, LACQUER[1]).hline(0, 10, 24, BRICK[0]);
  } },
  bases: [[24, (b: Bitmap): void => entrance(b, 0, 0, BRICK, LACQUER, 2)], [48, (b: Bitmap): void => {
    // A shop that has closed for the night.
    b.rect(0, 0, 48, 48, BRICK[1]).hline(0, 0, 48, BRICK[3]);
    b.rect(4, 6, 40, 38, R.steel[1]).hline(4, 6, 40, R.steel[0]);
    for (let j = 10; j < 44; j += 4) b.hline(4, j, 40, R.steel[2]).hline(4, j + 1, 40, R.steel[0]);
    lantern(b, 24, 5, 9);
  }]],
  floors: [1, 2],
} as const;

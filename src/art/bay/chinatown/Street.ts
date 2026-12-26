import type { Atlas } from '../../Atlas.ts';
import { Bitmap, mix } from '../../Bitmap.ts';
import { bust } from '../../BlockArt.ts';
import { C, R, ramp, type Ramp } from '../../Palette.ts';
import { box, coping, glass, sash, type Block, type Canvas } from '../../SkylineArt.ts';
import type { Piece } from '../Pack.ts';
import { GLOW, GOLD, JADE, LACQUER, lantern, neon, NIGHT, roof, STONE, TILE, TUBE, win } from './Tools.ts';

/** What stands between the houses, behind them, and on the pavement. */

const INK = 0x141a30;
const BRICK: Ramp = [0x4a2c44, 0x74404a, 0x95504c, 0xab6658, 0xcc917a];

// ------------------------------------------------------------------------------------------------ lots

const shirt = (b: Bitmap, x: number, y: number, c: number): void => {
  b.rect(x, y, 9, 9, c).rect(x - 2, y, 13, 3, c).hline(x - 2, y, 13, mix(c, C.paper, 0.4)).vline(x + 8, y + 3, 6, mix(c, C.navy, 0.35)).hline(x + 3, y, 3, NIGHT);
};

/** An alley with washing over it, a workshop that folds fortune cookies, and a round of mahjong upstairs. */
const alley: Piece = {
  w: 96, h: 142,
  draw(b) {
    // The back wall, far away and dim.
    b.rect(58, 26, 26, 116, 0x4a3860).rect(58, 24, 26, 3, 0x6a5078);
    for (const [y, id] of [[36, 20], [62, 21]] as const) b.rect(66, y, 10, 14, 0x35284c).rect(67, y + 1, 8, 12, 0x5d7b96, win(id)).vline(70, y + 1, 12, 0x35284c);
    b.rect(58, 122, 26, 20, 0x5a4a70).poly([[62, 142], [68, 122], [76, 122], [84, 142]], 0x7a6890);
    b.rect(66, 96, 11, 26, 0x2f2444).rect(68, 98, 7, 8, 0xf0b45e, GLOW);
    lantern(b, 71, 84, 7);
    // The house on the right is only an edge.
    b.rect(84, 10, 12, 132, BRICK[1]).vline(84, 10, 132, BRICK[2]).rect(83, 8, 13, 3, BRICK[3]).rect(88, 40, 8, 18, 0x35284c).rect(89, 41, 7, 16, 0x4d6684, win(22));
    // The house on the left.
    b.rect(0, 10, 58, 132, BRICK[2]).vline(0, 10, 132, BRICK[3]).rect(54, 10, 4, 132, BRICK[1]);
    for (const [x, y] of [[4, 20], [34, 88], [46, 26], [8, 86], [44, 80]] as const) b.rect(x, y, 5, 2, BRICK[1]);
    roof(b, 0, 12, 58, 8, TILE.green, { lift: 4, top: 0.8, tube: TUBE.gold });
    // Upstairs: four players, one lamp.
    b.rect(5, 26, 46, 38, GOLD[1]).rect(6, 27, 44, 36, 0x5a2c40);
    b.rect(8, 29, 40, 31, 0xf0a850, GLOW).rect(8, 29, 40, 4, 0xc87c40, GLOW);
    b.vline(28, 29, 4, NIGHT).rect(23, 33, 11, 3, 0x3f9c80, GLOW).hline(24, 36, 9, 0xfff6d8, GLOW);
    bust(b, 23, 53, 15, { shirt: 0x4a6a94, hair: 0x2b2738 });
    bust(b, 34, 53, 15, { shirt: 0x9a4a6a, hair: 0x3a3040, style: 'bun', left: true });
    bust(b, 13, 60, 18, { shirt: 0x3f7f6a, hair: 0xd8d4d0, style: 'bun' });
    bust(b, 43, 60, 18, { shirt: 0xb8503c, hair: 0x8a8490, left: true, glasses: true });
    b.rect(18, 53, 21, 7, 0x2f8a68, GLOW).hline(18, 53, 21, 0x6ad0a0, GLOW);
    for (let i = 0; i < 5; i++) b.rect(20 + i * 4, 52 + (i % 2) * 3, 2, 2, 0xfff6e2, GLOW);
    b.rect(4, 62, 48, 3, STONE[3]).hline(4, 65, 48, BRICK[0]).vline(28, 29, 4, NIGHT);
    // Downstairs: the folding machine is a hot wheel, and two quick hands.
    b.rect(3, 84, 50, 12, 0x5c1f30).hline(3, 84, 50, GOLD[3]).hline(3, 95, 50, GOLD[1]);
    b.art(8, 87, ['.cc.', 'cCCc', 'ccc.'], { c: 0xe8a850, C: 0xffe0a0 }, neon(2));
    b.rect(5, 98, 46, 42, LACQUER[0]).rect(7, 100, 42, 40, 0xe8a04c, GLOW).rect(7, 100, 42, 5, 0xb86c3c, GLOW);
    bust(b, 18, 125, 19, { shirt: 0xf4ead8, hair: 0x2b2738, style: 'kerchief', hat: 0x4aa090, apron: 0xd8e4e6 });
    b.oval(35, 121, 12, 5, 0x6b5a60, GLOW).oval(35, 119, 12, 5, 0x9a8c90, GLOW).oval(35, 119, 9, 3, 0x7a6a78, GLOW);
    for (const [x, y] of [[27, 118], [32, 120], [38, 120], [42, 118], [35, 117]] as const) b.rect(x, y, 3, 2, 0xffd890, GLOW);
    b.rect(7, 126, 42, 14, 0x8a4c30, GLOW).hline(7, 126, 42, 0xe0a060, GLOW);
    for (const x of [10, 24, 37]) {
      b.rect(x, 130, 10, 7, 0xfff0d0, GLOW).hline(x, 130, 10, 0xffffff, GLOW);
      for (let i = 0; i < 4; i++) b.rect(x + 1 + i * 2, 128 + (i % 2), 2, 2, 0xe8a850, GLOW);
    }
    b.hline(3, 140, 52, STONE[2]).hline(3, 141, 52, STONE[1]);
    // Two lines of washing.
    for (const [y, sag] of [[56, 3], [80, 3]] as const) for (let x = 58; x < 84; x++) b.px(x, y + Math.round(sag * Math.sin(((x - 58) / 26) * Math.PI)), 0xc8bcd0);
    shirt(b, 61, 59, 0xe0605a);
    b.rect(74, 58, 8, 12, 0xf0e4d0).hline(74, 58, 8, 0xffffff).vline(81, 59, 11, 0xb0a4b8);
    b.rect(60, 82, 7, 11, 0x5f9ab0).vline(63, 85, 8, 0x3f7090).hline(60, 82, 7, 0x90c4d0);
    shirt(b, 72, 82, 0xe8b850);
  },
};

/** A side street that climbs away between lit walls, with cars parked on both sides and the towers at its end. */
const climb: Piece = {
  w: 72, h: 128,
  draw(b) {
    const cx = 36;
    const top = 34;
    for (let y = top; y < 128; y++) {
      const t = (y - top) / (128 - top);
      const half = 5 + t ** 1.25 * 27;
      const walk = half + 2 + t * 6;
      b.hline(Math.round(cx - walk), y, Math.round(walk * 2), mix(0x9a86a8, 0x7a6c94, t));
      b.hline(Math.round(cx - half), y, Math.round(half * 2), mix(0x5c5078, 0x443c62, t));
      // Wet asphalt keeps the colour of the signs, in streaks that run towards the eye.
      for (const [at, c] of [[-0.55, 0xa85a6c], [0.4, 0x4f8a98], [0.72, 0xb8804a]] as const) if ((y * 5) % 7 < 5) b.hline(Math.round(cx + half * at), y, Math.max(1, Math.round(half * 0.13)), mix(c, 0x443c62, 0.35));
      if (t > 0.08 && Math.floor(14 * t ** 0.6) % 2 === 0) b.rect(cx - (t > 0.5 ? 1 : 0), y, t > 0.5 ? 2 : 1, 1, GOLD[2]);
    }
    // Houses left and right, stepping up the hill.
    const fronts: readonly (readonly [w: number, foot: number, tall: number, c: number, tile: Ramp])[] = [
      [27, 54, 38, 0x7a4668, TILE.gold], [20, 70, 52, 0x95584e, TILE.green], [11, 98, 76, 0x5f8a88, TILE.red],
    ];
    for (const side of [0, 1]) {
      fronts.forEach(([w, foot, tall, c, tile], i) => {
        const x = side ? 72 - w : 0;
        const y = foot - tall + (side ? 5 : 0);
        const f = foot + (side ? 3 : 0);
        b.rect(x, y, w, f - y, side ? mix(c, C.navy, 0.2) : c);
        // Half a roof each: it falls towards the street and curls up at its end.
        for (let u = 0; u < w; u++) {
          const out = side ? u : w - 1 - u;
          const up = Math.max(0, 3 - out);
          const tall = Math.min(8, 2 + Math.floor(out * 0.6));
          for (let j = 0; j < tall; j++) b.px(x + u, y - up - j, j === tall - 1 ? tile[4] : u % 4 === 0 ? tile[1] : tile[2]);
          b.px(x + u, y - up + 1, 0xffc650, neon(2));
        }
        for (let v = y + 6; v < f - 14; v += 11) for (let u = side ? x + 2 : x + w - 6; u > x && u < x + w - 3; u += side ? 7 : -7) b.rect(u, v, 4, 6, 0x5d7b96, win(24 + i * 3 + side));
        b.rect(side ? x : x + w - 8, f - 9, 8, 8, i % 2 ? 0xff9a5a : 0xffc86a, GLOW);
      });
    }
    b.rect(0, 98, 10, 30, 0x5f8a88).rect(63, 101, 9, 27, 0x4a7078).rect(0, 106, 8, 18, 0xffc86a, GLOW).rect(65, 108, 7, 16, 0xff9a7a, GLOW);
    const car = (x: number, y: number, w: number, c: number): void => {
      const h = Math.round(w * 0.62);
      b.rect(x + 1, y - h, w - 2, 3, mix(c, C.navy, 0.3)).rect(x + 2, y - h + 1, w - 4, 2, 0x8ba4c0).rect(x, y - h + 3, w, h - 4, c).hline(x, y - h + 3, w, mix(c, C.paper, 0.45));
      b.rect(x, y - 1, 2, 1, NIGHT).rect(x + w - 2, y - 1, 2, 1, NIGHT).rect(x, y - h + 4, 2, 1, 0xff5a4a, GLOW).rect(x + w - 2, y - h + 4, 2, 1, 0xff5a4a, GLOW);
    };
    car(27, 60, 6, 0x4a8aa0);
    car(39, 58, 6, 0xc86a5a);
    car(21, 80, 9, 0xd8b04a);
    car(46, 76, 8, 0x6a9a80);
    car(13, 110, 14, 0xb8506a);
    car(50, 106, 13, 0x5a7ab0);
    for (const [y, r, n, w] of [[30, 20, 5, 3], [46, 24, 5, 5]] as const) {
      for (let x = cx - r; x <= cx + r; x++) b.px(x, y + Math.round(5 * (1 - ((x - cx) / r) ** 2)), NIGHT);
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n) * 2 - 1;
        lantern(b, Math.round(cx + u * r), y + 1 + Math.round(5 * (1 - u * u)), w, i % 2 === 1);
      }
    }
  },
};

export const LOTS: Readonly<Record<string, Piece>> = { 'ct-alley': alley, 'ct-climb': climb };

// ------------------------------------------------------------------------------------------------ the next block

const PLUM: Ramp = ramp(0x8a5a72);
const SAND: Ramp = ramp(0xc89a72);
const STEEL: Ramp = ramp(0x5f6f98);
const PANE = [0x36435f, 0x445876, 0x5d7b96] as const;

/** Brick flats with a tiled edge instead of a cornice. */
const flats = (w: number, r: Ramp, tile: Ramp): Block => ({
  w, h: 30,
  storey(b: Canvas, y, row) {
    box(b, 0, y, w, 18, 12, r);
    for (let x = 6, i = 0; x < w - 20; x += 13, i++) sash(b, x, y + 4, 6, 9, row * 5 + i, PANE, r[3], r[1]);
    glass(b, w - 8, y + 4, 4, 9, row * 5 + 4, PANE);
  },
  roof(b) {
    this.storey(b, 12, 2);
    box(b, 0, 8, w, 5, 12, r);
    for (let i = 0; i < w; i++) for (let j = 0; j < 7; j++) b.px(i, 3 + j, i % 4 === 3 ? tile[0] : i >= w - 12 ? tile[1] : j > 4 ? tile[2] : tile[3]);
    coping(b, 0, 2, w, 12, tile);
  },
});

/** An office tower where the cleaners have just begun. */
const office = (w: number, r: Ramp): Block => ({
  w, h: 26,
  storey(b: Canvas, y, row) {
    box(b, 0, y, w, 18, 14, r);
    for (const j of [2, 11]) {
      for (let x = 3, i = 0; x < w - 18; x += 7, i++) glass(b, x, y + j, 5, 5, row * 9 + j + (i >> 1), PANE);
      glass(b, w - 12, y + j, 4, 5, row * 9 + j + 6, PANE);
      glass(b, w - 6, y + j, 4, 5, row * 9 + j + 7, PANE);
    }
  },
  roof(b) {
    this.storey(b, 8, 1);
    box(b, 8, 0, w - 30, 8, 8, r);
    coping(b, 0, 6, w, 14, r);
    for (let x = 4; x < w - 16; x += 8) b.px(x, 5, 0xffb0a0, GLOW);
  },
});

/** Brick, and a pagoda for the lift machinery. */
const crowned: Block = {
  w: 72, h: 46,
  storey(b, y, row) { flats(72, PLUM, TILE.green).storey(b, y, row); },
  roof(b) {
    this.storey(b, 28, 1);
    box(b, 0, 26, 72, 3, 12, PLUM);
    b.rect(18, 16, 26, 10, LACQUER[1]);
    for (let i = 0; i < 3; i++) b.rect(20 + i * 8, 18, 6, 6, 0xf2b860, win(30 + i));
    roof(b, 8, 13, 46, 9, TILE.green, { lift: 5, top: 0.5, tube: TUBE.gold });
  },
};

export const MIDS: Readonly<Record<string, Block>> = {
  'ct-flats': flats(76, BRICK, TILE.green), 'ct-flats2': flats(63, SAND, TILE.red), 'ct-office': office(74, STEEL), 'ct-office2': office(60, PLUM), 'ct-crowned': crowned,
};

const distant = (w: number, r: Ramp, step: number): Block => ({
  w, h: 14,
  storey(b: Canvas, y, row) {
    box(b, 0, y, w, 12, 8, r);
    for (const j of [2, 8]) for (let x = 2, i = 0; x < w - 10; x += step, i++) glass(b, x, y + j, step - 2, 2, row * 7 + j + (i >> 1), PANE);
  },
  roof(b) {
    this.storey(b, 2, 1);
    coping(b, 0, 1, w, 8, r, 1);
    b.vline(w >> 1, 0, 2, r[2]);
  },
});

export const FARS: Readonly<Record<string, Block>> = { 'ct-far': distant(40, STEEL, 4), 'ct-far2': distant(30, PLUM, 5), 'ct-far3': distant(52, ramp(0x6a6a94), 6) };

// ------------------------------------------------------------------------------------------------ on the pavement

/** The telephone still lives in its own small pagoda. */
const booth = (): Bitmap => {
  const b = new Bitmap(32, 62);
  b.rect(5, 20, 22, 40, LACQUER[1]).rect(8, 23, 16, 27, 0xf0b45e, GLOW).rect(8, 23, 16, 4, 0xffe2a0, GLOW);
  b.rect(13, 31, 7, 10, 0x35406a).rect(14, 32, 5, 3, 0x7fa0c0).rect(10, 30, 2, 9, NIGHT).px(12, 39, NIGHT);
  b.rect(8, 51, 16, 8, LACQUER[0]).hline(8, 51, 16, LACQUER[3]);
  for (const x of [4, 25]) b.vline(x, 20, 40, LACQUER[3]).vline(x + 1, 20, 40, LACQUER[2]).vline(x + 2, 20, 40, LACQUER[1]);
  b.rect(3, 60, 26, 2, STONE[2]);
  roof(b, 1, 18, 30, 9, TILE.green, { lift: 5, top: 0.36, tube: TUBE.gold });
  b.rect(14, 3, 4, 4, GOLD[2]).rect(15, 1, 2, 2, GOLD[4]);
  b.outline(INK);
  return b;
};

/** Paper parasols in a tub, one of them open. */
const parasols = (): Bitmap => {
  const b = new Bitmap(34, 44);
  b.line(17, 12, 15, 36, R.wood[3]);
  for (let j = 0; j < 12; j++) {
    const half = Math.round(Math.sqrt(1 - ((11 - j) / 12) ** 2) * 14);
    for (let i = -half; i <= half; i++) b.px(17 + i, 3 + j, Math.abs(i * 6) % (half + 3) < 6 ? 0xb83048 : i < 0 ? 0xff8a78 : 0xf0504e);
  }
  b.hline(4, 14, 27, GOLD[3]).rect(16, 1, 2, 3, GOLD[3]);
  for (const [x, c] of [[8, 0x4fb0a0], [22, 0xffc650], [26, 0x8a6ab0]] as const) b.rect(x, 20, 3, 16, c).vline(x, 20, 16, mix(c, C.paper, 0.4)).rect(x + 1, 17, 1, 3, R.wood[2]);
  b.rect(5, 30, 25, 13, JADE[2]).rect(5, 30, 5, 13, JADE[3]).rect(25, 30, 5, 13, JADE[1]).hline(4, 30, 27, JADE[4]).hline(5, 36, 25, GOLD[2]).hline(5, 42, 25, JADE[0]);
  b.outline(INK);
  return b;
};

/** A kumquat tree in a glazed pot: small golden fruit bring a good year. */
const kumquat = (): Bitmap => {
  const b = new Bitmap(24, 37);
  b.rect(11, 20, 3, 7, R.wood[1]);
  b.oval(12, 12, 10, 10, 0x2a5a4c).oval(11, 11, 9, 8, 0x3f8058).oval(8, 8, 5, 4, 0x62a068);
  for (const [x, y] of [[4, 11], [9, 6], [15, 5], [17, 12], [11, 12], [7, 17], [14, 18]] as const) {
    b.rect(x, y, 2, 2, 0xf0983c);
    b.px(x, y, 0xffd08a);
  }
  b.rect(4, 26, 16, 2, 0x5a84b4).hline(4, 26, 16, 0x9cc0d8).rect(6, 28, 12, 8, 0x3c6494).rect(6, 28, 3, 8, 0x5a88b8).hline(7, 31, 10, 0xb8d0dc).hline(6, 35, 12, 0x2c4a78);
  b.rect(10, 23, 5, 2, LACQUER[2]);
  b.outline(INK);
  return b;
};

/** Steamers on a small stove, and a price nobody argues about. */
const steamers = (): Bitmap => {
  const b = new Bitmap(32, 48);
  for (let k = 0; k < 4; k++) {
    const y = 27 - k * 5;
    b.rect(6, y, 20, 4, 0xe0b070).hline(6, y, 20, 0xffe7ae).vline(25, y, 4, 0xa87040).hline(6, y + 3, 20, 0xa87040).hline(7, y + 4, 18, 0x7a4a34);
  }
  b.rect(8, 9, 16, 3, 0xe8c07c).rect(14, 7, 4, 2, 0xa87040).hline(8, 9, 16, 0xffe7ae);
  b.rect(3, 32, 26, 14, LACQUER[2]).rect(3, 32, 5, 14, LACQUER[3]).rect(24, 32, 5, 14, LACQUER[1]).hline(2, 31, 28, STONE[3]).hline(2, 32, 28, STONE[1]);
  b.rect(11, 36, 10, 7, 0xff9a4a, GLOW).rect(13, 38, 6, 4, 0xffe08a, GLOW).rect(4, 46, 3, 2, NIGHT).rect(25, 46, 3, 2, NIGHT);
  b.outline(INK);
  const puffs = [[9, 4], [16, 1], [22, 5]] as const;
  puffs.forEach(([x, y], i) => b.rect(x + (i % 2) * 2 - 1, y + 1 - (i % 2), 3, 2, 0xe8dcec));
  return b;
};

export const drawStreetThings = (atlas: Atlas): void => {
  atlas.add('ct-booth', booth());
  atlas.add('ct-parasols', parasols());
  atlas.add('ct-kumquat', kumquat());
  atlas.add('ct-steamers', steamers());
};

import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { ramp, type Ramp } from '../../Palette.ts';
import { clamp01, smoothstep } from '../../../utils/Math.ts';
import { cliff, wave } from './cliff.ts';

/** The two ends of the Bay Bridge: an anchorage of granite between the piers of the town, and a trestle of old piles at the fishermen's harbour. */

const GRANITE: Ramp = [0x4d5170, 0x7b7f98, 0xa7a9b6, 0xc3c3c8, 0xe2ded8];
const BOULDER = ramp(0x7d8296);
const TIMBER: Ramp = [0x3d3446, 0x5f5058, 0x86736a, 0xa68f7c, 0xcdb698];
const WEED: Ramp = [0x263a42, 0x36504e, 0x4d6b5a, 0x6f8c69, 0x9fb482];
const PLASTER: Ramp = [0x6e6a88, 0xa09bab, 0xd3c9bd, 0xe6dcc8, 0xf8efd9];
const LAMP = 0xffd890;
const DUSK = 0x1a1c30;

export const quayShore = (down: number): number => 86 + (down - 60) * 0.3 + wave(down / 19, 121) * 15 + wave(down / 6, 122) * 7 + wave(down / 2.7, 125) * 5;
export const wharfShore = (down: number): number => 34 + (down - 60) * 0.28 + wave(down / 21, 131) * 14 + wave(down / 6, 132) * 7 + wave(down / 2.7, 133) * 4;
export const HARBOUR_DUSK = (down: number): number => -52 + down * 0.3 + Math.sin(down / 26) * 4;

export const HEAP = { w: 316, h: 520, at: 64 } as const;

/** Boulders, tipped into the water so that the waves leave the quay alone. */
export const heap = (water: 1 | -1): Bitmap => {
  const { w, h, at } = HEAP;
  return cliff({
    w, h, at: water > 0 ? at : w - 1 - at, water, seed: water > 0 ? 141 : 142, cell: [21, 17], merge: 0.1, gloom: 26,
    dusk: HARBOUR_DUSK, to: water > 0 ? quayShore : wharfShore,
    top: (u) => 14 + Math.max(0, u - 20) * 0.7 + wave(u / 9, 143) * 7,
    rock: water > 0 ? BOULDER : ramp(0x7f7a80), green: WEED, turf: () => 0,
    earth: water > 0 ? 0x2a2440 : 0x2b3444,
  });
};

/** Column under the end of the road. The top row lies eight pixels under the riding line there. */
export const PIER = { w: 250, h: 214, at: 125 } as const;

/** A block of granite as big as a house, wider at the foot. The cable of the bridge ends in it. */
export const anchorage = (): Bitmap => {
  const { w, h, at } = PIER;
  const b = new Bitmap(w, h);
  const c = GRANITE;
  const FOOT = 150;
  const tone = (u: number, y: number, v: number): number => mix(v, DUSK, Math.min(0.92, Math.round(smoothstep(-14, -96, u) * 7) / 9 + Math.round((y / FOOT) * 4) / 14));
  const step = (y: number): number => (y > 124 ? 11 : y > 104 ? 6 : 0);
  const left = (y: number): number => Math.round(-50 - y * 0.07 - step(y));
  const right = (y: number): number => Math.round(38 + y * 0.11 + step(y));
  for (let y = 0; y < FOOT; y++) {
    const row = Math.floor(y / 11);
    const j = y % 11;
    // Under the street its courses are toothed into the earth, the upper ones reach out furthest.
    const reach = [58, 46, 33, 19, 8, 13, 4, 10, 5, 12, 3, 8, 4, 9][row] ?? 5;
    for (let u = left(y) - reach; u < right(y); u++) {
      const o = u + 400 + (row & 1) * 11 + (row % 3) * 3;
      const i = o % 22;
      const own = wave(Math.floor(o / 22) * 3.1 + row * 7.3, 144);
      let v = own > 0.7 ? mix(c[2], c[3], 0.5) : own < 0.25 ? mix(c[2], c[1], 0.45) : c[2];
      if (right(y) - u < 13) v = right(y) - u < 2 ? c[0] : own > 0.5 ? c[1] : mix(c[1], c[0], 0.3);
      if (j === 0 || i === 0) v = mix(v, c[4], right(y) - u < 13 ? 0.12 : 0.42);
      if (j === 10 || i === 21) v = mix(c[1], c[0], 0.5);
      if (u === left(y) - reach && j < 10) v = mix(v, c[4], 0.3);
      if ((y === 105 || y === 125) && u >= left(y)) v = c[4];
      b.px(at + u, y, tone(u, y, v));
    }
  }
  // A cornice.
  for (let u = -108; u < 44; u++) for (const [y, v] of [[8, c[4]], [9, c[3]], [10, c[3]], [11, c[1]], [12, c[0]]] as const) b.px(at + u, y, tone(u, y, v));
  // One deep niche with an iron door, and a lamp over it that is never switched off.
  for (let y = 38; y < 104; y++) {
    for (let i = -13; i <= 12; i++) {
      if (y < 51 && Math.hypot(i + 0.5, y - 51) > 13) continue;
      const door = y > 66;
      const v = i < -9 ? 0x23233f : door ? (i === 0 || i === -9 || i === 12 ? 0x1f2038 : y === 67 ? 0x59607e : (y - 67) % 12 === 0 ? 0x2a2d4a : 0x3d4263) : mix(0x2b2b4a, 0xffc46e, clamp01(0.34 - Math.hypot(i, y - 62) / 40));
      b.px(at - 4 + i, y, v);
    }
  }
  for (let i = -14; i <= 13; i++) {
    const y = 51 - Math.sqrt(Math.max(0, 15 ** 2 - (i + 0.5) ** 2));
    b.px(at - 4 + i, Math.round(y), c[4]);
    b.px(at - 4 + i, Math.round(y) - 1, c[3]);
  }
  b.rect(at - 5, 58, 3, 4, LAMP, MAT.glow).hline(at - 6, 57, 5, 0x1f2038).vline(at - 4, 52, 5, 0x1f2038);
  // Weed where the tide reaches, and boulders before its foot.
  for (let u = left(FOOT); u < right(FOOT); u++) {
    const k = Math.round(6 + 9 * wave(u / 5, 145));
    for (let y = FOOT - k; y < FOOT; y++) b.px(at + u, y, tone(u, y, y === FOOT - k ? WEED[2] : WEED[1]));
  }
  for (const [u, y, r] of [[-60, 150, 10], [-41, 154, 12], [55, 154, 11], [-20, 156, 12], [36, 160, 13], [2, 160, 13], [18, 166, 10], [-32, 166, 9]] as const) {
    for (let j = -r; j <= r; j++) {
      for (let i = -r - 3; i <= r + 3; i++) {
        const e = Math.hypot(i / 1.25, j) + (wave((i + u) / 4 + j / 5, 146) - 0.5) * 3;
        if (e > r) continue;
        const l = i * 0.5 + j + (wave(i / 3 + j / 4, 147) - 0.5) * 3;
        const v = l < -r * 0.75 ? BOULDER[3] : l < -r * 0.1 ? BOULDER[2] : l < r * 0.55 ? BOULDER[1] : BOULDER[0];
        b.px(at + u + i, y + j, mix(v, DUSK, Math.min(0.95, 0.2 + smoothstep(34, -50, u) * 0.72)));
      }
    }
  }
  return b;
};

/** Pixels from the end of the road towards the water at which the piles stand, and the row of the drawing in which each of them ends. */
export const PILES: readonly (readonly [m: number, foot: number])[] = [[104, 190], [86, 181], [68, 171], [50, 158], [32, 146], [14, 134], [-4, 122]];

/** Where the bridge comes down among the boats: old piles, tied together with beams, and behind them the planks that hold the land. The water lies on the left. */
export const trestle = (): Bitmap => {
  const { w, h, at } = PIER;
  const b = new Bitmap(w, h);
  const c = TIMBER;
  const tone = (m: number, y: number, v: number): number => mix(v, DUSK, Math.min(0.92, Math.round(smoothstep(10, -44, m) * 7) / 7.4 + Math.round((y / 190) * 4) / 18));
  const put = (m: number, y: number, v: number): void => b.px(at - m, y, tone(m, y, v));
  // The planks behind.
  for (let m = -78; m < 30; m++) {
    const low = 112 + m * 0.5 + 8 * wave(m / 7, 151);
    for (let y = 8; y < low; y++) {
      // Every plank ends somewhere else in the earth.
      if (-m > 34 + 44 * wave(Math.floor(y / 9) * 2.3, 156) - y * 0.12) continue;
      const j = y % 9;
      const n = wave(Math.floor(y / 9) * 5.3 + Math.floor((m + 200 + (Math.floor(y / 9) % 3) * 17) / 46), 152);
      put(m, y, mix(j === 0 ? c[2] : j === 8 ? c[0] : n > 0.5 ? c[1] : mix(c[1], c[0], 0.4), c[0], 0.22));
    }
  }
  // Two braces between each pair, the far one first.
  const beam = (m0: number, y0: number, m1: number, y1: number, back: boolean): void => {
    const n = Math.max(Math.abs(m1 - m0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) {
      const m = Math.round(m0 + ((m1 - m0) * i) / n);
      const y = Math.round(y0 + ((y1 - y0) * i) / n);
      for (let k = 0; k < 4; k++) put(m, y + k, back ? (k === 0 ? c[1] : c[0]) : k === 0 ? c[3] : k === 3 ? c[0] : c[2]);
    }
  };
  for (const [a, z] of [[0, 2], [2, 4], [4, 6]] as const) {
    const [m0] = PILES[a]!;
    const [m1] = PILES[z]!;
    beam(m0, 32, m1, 92, true);
    beam(m1, 32, m0, 92, false);
  }
  // The piles: round stems, a little crooked, light on the side of the morning.
  for (const [n, [m0, foot]] of PILES.entries()) {
    const wide = 8 + (n % 2);
    for (let y = 12; y < foot; y++) {
      const m = m0 + Math.round((y / foot) * (n % 3) * 1.4 - 1);
      const wet = foot - y;
      for (let i = 0; i < wide; i++) {
        let v = i === 0 ? c[3] : i < 3 ? c[4] : i < 5 ? c[2] : i < wide - 1 ? c[1] : c[0];
        if ((y + n * 13) % 37 === 0 || ((i * 5 + n) % 7 === 3 && wave(y / 9 + i * 3, 153 + n) > 0.72)) v = mix(v, c[0], 0.4);
        // Weed and barnacles up to the line of the last high tide.
        if (wet < 26 + 5 * wave(i + n * 5, 154)) v = wet > 21 ? WEED[3] : wave(i * 7.7 + y * 3.3, 155 + n) > 0.86 ? 0xc9c3b8 : i < 4 ? WEED[2] : WEED[1];
        if (wet < 5) v = mix(v, 0x16203a, 0.5);
        put(m - i + (wide >> 1), y, v);
      }
    }
  }
  // Walers across all of them, bolted on, and the cap on which the last span lies.
  for (const [y0, high, from, to] of [[84, 7, -8, 98], [8, 11, -58, 114]] as const) {
    for (let m = from; m < to; m++) for (let k = 0; k < high; k++) put(m, y0 + k, k === 0 ? c[4] : k === 1 ? c[3] : k >= high - 2 ? c[0] : (m * 7 + k * 3) % 29 === 0 ? c[1] : c[2]);
    for (const [m] of PILES) if (m > from && m < to) put(m, y0 + (high >> 1), 0x2a2233);
  }
  // An old tyre for the boats.
  b.ring(at - 95, 118, 9, 4, 0x20233c).ring(at - 95, 118, 9, 1, 0x4a4f6c).vline(at - 95, 92, 18, 0xb9a88e);
  return b;
};

/** Columns between the middle of the house and its two ends. */
export const SHED = { w: 226, h: 142, row: 76 } as const;

/** One of the old pier houses along the water: a long front with an arch in its middle. It stands on a quay of its own. */
export const shed = (): Bitmap => {
  const { w, h, row } = SHED;
  const b = new Bitmap(w, h);
  const c = PLASTER;
  const g = GRANITE;
  const cx = w >> 1;
  // The quay under it.
  for (let y = row; y < h; y++) {
    for (let x = 4; x < w - 4; x++) {
      const r = Math.floor((y - row) / 9);
      const i = (x + (r & 1) * 10) % 20;
      const j = (y - row) % 9;
      b.px(x, y, mix(y < row + 2 ? g[4] : j === 8 || i === 19 ? g[0] : j === 0 ? g[2] : g[1], DUSK, 0.1 + Math.min(0.4, (y - row) / 120)));
    }
  }
  // The long wings with a tiled eave.
  b.rect(10, row - 44, w - 20, 44, c[2]).vline(10, row - 44, 44, c[4]).rect(w - 18, row - 44, 8, 44, c[1]);
  b.rect(6, row - 50, w - 12, 3, 0xa25a4c).hline(6, row - 50, w - 12, 0xcf8364).rect(8, row - 47, w - 16, 3, c[4]).hline(8, row - 44, w - 16, c[1]);
  for (let x = 8; x < w - 8; x += 4) b.px(x, row - 48, 0x7a4048);
  b.hline(10, row - 8, w - 20, c[1]).hline(10, row - 7, w - 20, c[3]);
  // Tall windows, and light in some of them: somebody mends nets, somebody writes.
  for (const [n, x] of [24, 44, 64, 150, 170, 190].entries()) {
    b.rect(x, row - 36, 12, 24, c[0]).rect(x + 1, row - 35, 10, 22, 0x2c3558, n === 1 || n === 4 ? MAT.glow : MAT.solid);
    if (n === 1 || n === 4) b.rect(x + 1, row - 35, 10, 22, 0xe9b266, MAT.glow).rect(x + 1, row - 20, 10, 7, 0xc98a55, MAT.glow);
    b.vline(x + 6, row - 35, 22, c[0]).hline(x + 1, row - 27, 10, c[0]).hline(x + 1, row - 20, 10, c[0]).hline(x - 1, row - 12, 14, c[4]).hline(x - 1, row - 37, 14, c[4]);
  }
  // The middle rises over the roof, with the arch for the wagons.
  b.rect(cx - 29, row - 62, 58, 62, c[2]).vline(cx - 29, row - 62, 62, c[4]).vline(cx - 28, row - 62, 62, c[3]).rect(cx + 21, row - 62, 8, 62, c[1]);
  b.rect(cx - 32, row - 65, 64, 3, c[3]).hline(cx - 32, row - 65, 64, c[4]).hline(cx - 32, row - 62, 64, c[1]);
  b.rect(cx - 18, row - 72, 36, 7, c[2]).hline(cx - 18, row - 72, 36, c[4]).vline(cx + 17, row - 72, 7, c[0]);
  for (let y = row - 45; y < row; y++) {
    for (let i = -17; i <= 16; i++) {
      if (y < row - 28 && Math.hypot(i + 0.5, y - row + 28) > 17) continue;
      b.px(cx - 2 + i, y, i < -13 ? c[0] : y < row - 28 ? 0x343c60 : (i + 40) % 5 === 0 ? 0x2a3152 : 0x39436a);
    }
  }
  for (let i = -18; i <= 17; i++) b.px(cx - 2 + i, Math.round(row - 28 - Math.sqrt(Math.max(0, 18.5 ** 2 - (i + 0.5) ** 2))), c[4]);
  b.rect(cx - 4, row - 54, 5, 3, LAMP, MAT.glow).hline(cx - 5, row - 55, 7, c[0]);
  return b;
};

export const TOWER = { w: 46, h: 128 } as const;

/** The stone at both ends of the bridge in which its cable is made fast. A band of light runs round its head. */
export const anchorTower = (): Bitmap => {
  const { w, h } = TOWER;
  const b = new Bitmap(w, h);
  const c = GRANITE;
  const block = (x: number, y: number, wide: number, high: number, side: number): void => {
    for (let j = 0; j < high; j++) {
      const row = Math.floor((h - 1 - y - j) / 10);
      for (let i = 0; i < wide; i++) {
        const o = (x + i + (row & 1) * 8) % 16;
        const shade = i >= wide - side;
        const own = wave(Math.floor((x + i + (row & 1) * 8) / 16) * 4.7 + row * 3.1, 161);
        let v = shade ? c[1] : own > 0.66 ? mix(c[2], c[3], 0.5) : own < 0.24 ? mix(c[2], c[1], 0.35) : c[2];
        if ((h - 1 - y - j) % 10 === 0 || o === 15) v = mix(v, c[0], shade ? 0.4 : 0.36);
        if (i === 0) v = c[4];
        if (i === wide - 1) v = c[0];
        b.px(x + i, y + j, v);
      }
    }
    b.hline(x, y, wide - side, c[4]).hline(x + wide - side, y, side, c[2]);
  };
  block(12, 0, 22, 10, 6);
  block(9, 8, 28, 24, 8);
  block(6, 30, 34, 78, 9);
  block(2, 104, 42, 24, 10);
  // Three slots with light behind them.
  for (const x of [14, 20, 26]) b.rect(x, 13, 3, 14, 0x2a2d4a).rect(x + 1, 14, 2, 12, LAMP, MAT.glow);
  b.hline(6, 30, 34, c[4]).hline(6, 31, 34, c[1]);
  for (const x of [13, 20, 27]) b.rect(x, 38, 2, 60, mix(c[1], c[2], 0.35)).vline(x + 2, 38, 60, c[3]);
  for (const [x, k] of [[3, 5], [7, 2], [15, 3], [29, 4], [38, 6]] as const) b.vline(x, h - k, k, WEED[1]).hline(x, h - k, 1, WEED[2]);
  return b;
};

/** The wall along the quay: 48 pixels of granite. */
export const quayWall = (): Bitmap => {
  const b = new Bitmap(48, 13);
  const c = GRANITE;
  b.rect(0, 3, 48, 10, c[1]).hline(0, 0, 48, c[4]).hline(0, 1, 48, c[3]).hline(0, 2, 48, c[0]).hline(0, 7, 48, c[0]).hline(0, 12, 48, c[0]);
  for (let r = 0; r < 2; r++) for (let x = r * 8; x < 48; x += 16) b.vline(x, 3 + r * 5, 4, c[0]).vline((x + 1) % 48, 3 + r * 5, 4, c[2]);
  return b;
};

/** The rail along the harbour: white posts, two ropes between them. 24 pixels wide. */
export const ropeRail = (): Bitmap => {
  const b = new Bitmap(24, 17);
  const c: Ramp = [0x6f7590, 0xa3a7b5, 0xd8d8d2, 0xebe7da, 0xfffaea];
  b.rect(0, 13, 24, 4, TIMBER[2]).hline(0, 13, 24, TIMBER[4]).hline(0, 16, 24, TIMBER[0]);
  for (const y of [4, 9]) for (let x = 0; x < 24; x++) b.px(x, y + Math.round(2.4 * Math.sin((x / 24) * Math.PI)), y === 4 ? 0xd9bd8b : 0xb0926f);
  b.rect(0, 1, 4, 13, c[2]).vline(0, 1, 13, c[4]).vline(3, 1, 13, c[1]).hline(0, 0, 4, c[4]).hline(0, 3, 4, 0x4a7fa6);
  return b;
};

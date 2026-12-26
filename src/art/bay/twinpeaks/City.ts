import type { Atlas } from '../../Atlas.ts';
import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { TAU, clamp01, lerp, mod } from '../../../utils/Math.ts';
import { WIDE, chance, crown, dab, soft } from './Brush.ts';

/**
 * The city from above, in three strips one in front of the other: the bay with downtown, the plain of houses with the
 * long avenue, and the slopes right below the hills. Each goes round without a seam.
 */

const wave = (x: number, n: number, phase: number): number => Math.sin((x / WIDE) * TAU * n + phase);

// ------------------------------------------------------------------------------------------ bay and downtown

const BAY_H = 100;
/** Rows of the far shore and of the near one. */
const FAR_SHORE = 66;
const SHORE = 86;

const HILLS_FAR = [0x9390b4, 0xb0a5b8, 0x7a78a4] as const;
const WATER = [0x5a9fe2, 0x8cc2ee, 0x3f7ccc] as const;

const hillsAcross = (b: Bitmap): void => {
  for (let x = 0; x < WIDE; x++) {
    // High headlands beyond the orange bridge, a long even ridge beyond the grey one.
    const cape = Math.max(0, Math.cos(((x - 30) / WIDE) * TAU)) ** 3;
    const top = Math.round(FAR_SHORE - 9 - cape * 13 - wave(x, 5, 1) * 1.6 - wave(x, 11, 2) * 1.1 - wave(x, 3, 0) * 2);
    const near = Math.round(FAR_SHORE - 3 - cape * 7 - wave(x, 7, 4) * 1.8 - wave(x, 13, 1) * 0.8);
    for (let y = top; y <= FAR_SHORE; y++) {
      const fold = soft(x / 10 + (y - top) * 0.09, y / 9, 64, 5);
      b.px(x, y, y < near ? HILLS_FAR[y === top ? 1 : fold > 0.62 ? 1 : 0]! : HILLS_FAR[fold > 0.6 ? 0 : 2]!);
    }
    // A pale line of towns along the far shore.
    if (cape < 0.2 && chance(x, 41) > 0.45) b.px(x, FAR_SHORE - 1 - (chance(x, 42) > 0.7 ? 1 : 0), 0xe5d3bf, chance(x, 43) > 0.6 ? MAT.window + (x % 48) : MAT.solid);
  }
  for (let y = FAR_SHORE + 1; y < BAY_H; y++) {
    for (let x = 0; x < WIDE; x++) {
      const band = soft(x / 16, y / 1.6, 40, 11);
      b.px(x, y, WATER[band > 0.6 ? 1 : band < 0.34 ? 2 : 0]!);
    }
  }
};

/** Cable between two points, hanging through by `sag`, with its hangers down to the deck. */
const cable = (b: Bitmap, x0: number, y0: number, x1: number, y1: number, sag: number, deck: number, rgb: number, hanger: number): void => {
  let last = y0;
  for (let x = x0; x <= x1; x++) {
    const t = (x - x0) / (x1 - x0);
    const y = Math.round(lerp(y0, y1, t) + 4 * sag * t * (1 - t));
    for (let q = Math.min(y, last); q <= Math.max(y, last); q++) dab(b, x, q, 1, 1, rgb);
    if ((x - x0) % 4 === 2) for (let q = y + 1; q < deck; q++) dab(b, x, q, 1, 1, hanger);
    last = y;
  }
};

const orangeBridge = (b: Bitmap): void => {
  const [red, lit, dim] = [0xcf5f42, 0xe98a5c, 0xb3695c];
  const deck = 70;
  dab(b, 40, deck, 102, 1, red);
  dab(b, 40, deck + 1, 102, 1, dim);
  for (const x of [66, 116]) {
    for (let y = 46; y < 78; y++) {
      dab(b, x, y, 1, 1, lit);
      dab(b, x + 1, y, 1, 1, red);
      dab(b, x + 4, y, 1, 1, red);
    }
    for (const y of [46, 52, 58, 64]) dab(b, x + 1, y, 3, 1, red);
    dab(b, x - 1, 77, 7, 2, 0x8a7f8c);
  }
  cable(b, 40, 68, 67, 46, 3, deck, red, dim);
  cable(b, 68, 46, 118, 46, 22, deck, red, dim);
  cable(b, 119, 46, 142, 68, 3, deck, red, dim);
};

const greyBridge = (b: Bitmap): void => {
  const [steel, lit, dim] = [0x8c93a8, 0xd9cdc0, 0xa8a3b0];
  const deck = 73;
  dab(b, 402, deck, 238, 1, lit);
  dab(b, 402, deck + 1, 238, 1, steel);
  const towers = [420, 452, 484, 516];
  for (const x of towers) {
    for (let y = 53; y < 83; y++) {
      dab(b, x, y, 1, 1, lit);
      dab(b, x + 3, y, 1, 1, steel);
      if (y % 5 === 3) dab(b, x + 1, y, 2, 1, steel);
    }
  }
  cable(b, 402, 72, 420, 53, 2, deck, lit, dim);
  for (let i = 0; i < 3; i++) cable(b, towers[i]! + 3, 53, towers[i + 1]!, 53, 17, deck, lit, dim);
  cable(b, 519, 53, 536, 71, 2, deck, lit, dim);
  // The wooded island it steps on, and the single white mast of the newer half.
  for (let x = -22; x <= 24; x++) {
    const h = Math.round(13 * Math.sqrt(Math.max(0, 1 - (x / 24) ** 2)) + wave(x * 40, 3, 0));
    for (let y = 0; y < h; y++) dab(b, 550 + x, 80 - y, 1, 1, y > h - 2 ? 0x93a583 : chance(x, y) > 0.7 ? 0x77907a : 0x647d73);
  }
  for (let y = 44; y < 80; y++) dab(b, 592, y, 2, 1, 0xf3e7d6);
  for (let i = 1; i <= 7; i++) for (const s of [-1, 1]) {
    const n = i * 4;
    for (let t = 0; t <= n; t++) if (t % 2 === 0) dab(b, 592 + s * t, 45 + Math.round(((deck - 45) * t) / n), 1, 1, 0xe0d4c8);
  }
  for (let x = 620; x < 640; x += 6) dab(b, x, deck + 2, 1, 6, steel);
  for (let x = 574; x < 640; x += 11) dab(b, x, deck + 2, 1, 6, steel);
};

const islands = (b: Bitmap): void => {
  // The prison island: a low rock with a long pale house and a light.
  for (let x = -15; x <= 15; x++) {
    const h = Math.round(6 * Math.sqrt(Math.max(0, 1 - (x / 16) ** 2)));
    dab(b, 214 + x, 78 - h, 1, h, x < -4 ? 0xa59a88 : 0x867f80);
  }
  dab(b, 208, 67, 13, 4, 0xe6d4b8);
  dab(b, 216, 67, 5, 4, 0xbfa996);
  for (let x = 209; x < 220; x += 2) b.px(x, 69, 0x7e8794, MAT.window + 11);
  dab(b, 204, 63, 1, 9, 0xefe0c8);
  b.px(204, 62, 0xfff0b4, MAT.glow);
  for (const [x, y] of [[176, 82], [252, 74], [366, 78], [470, 86], [604, 87]] as const) {
    dab(b, x, y, 3, 1, 0xf6ead8);
    dab(b, x + 1, y - 3, 1, 3, 0xfff6e4);
    dab(b, x + 2, y - 1, 1, 1, 0xfff6e4);
  }
};

type Tone = readonly [light: number, mid: number, shade: number, glass: number];
const STONE: Tone = [0xf6e3c4, 0xd9c2ac, 0xa5949c, 0x748098];
const ROSE: Tone = [0xeec2a2, 0xc99a88, 0x966f7c, 0x6c7288];
const BLUE: Tone = [0xcfe0da, 0x9fb6bf, 0x73869f, 0x5f7690];
const DUSK: Tone = [0xb58a7c, 0x8a6a70, 0x655468, 0x584f68];

const tower = (b: Bitmap, x: number, w: number, h: number, t: Tone, id: number, foot = SHORE + 6): void => {
  const top = foot - h;
  const face = Math.max(2, Math.round(w * 0.62));
  dab(b, x, top, face, h, t[1]);
  dab(b, x + face, top, w - face, h, t[2]);
  dab(b, x, top, 1, h, t[0]);
  dab(b, x, top, w - 1, 1, t[0]);
  for (let y = top + 3; y < foot - 1; y += 3) {
    for (let i = 2; i < w - 1; i += 2) {
      const n = chance(x * 7 + i, y);
      if (n > 0.42) dab(b, x + i, y, 1, 1, i < face ? t[3] : mix(t[3], t[2], 0.45), MAT.window + ((id * 7 + Math.floor(n * 97)) % 48));
    }
  }
};

const downtown = (b: Bitmap): void => {
  // The low roofs that everything grows out of.
  for (let x = 236; x < 404; x += 5) tower(b, x, 6, 9 + Math.floor(chance(x, 3) * 9 + 9 * Math.max(0, 1 - Math.abs(x - 330) / 70)), [STONE, ROSE, BLUE][x % 3]!, x);
  tower(b, 270, 9, 30, STONE, 2);
  tower(b, 282, 8, 38, ROSE, 3);
  tower(b, 314, 11, 47, DUSK, 4);
  tower(b, 296, 9, 33, BLUE, 5);
  tower(b, 328, 8, 40, STONE, 6);
  tower(b, 338, 10, 55, BLUE, 7);
  tower(b, 377, 9, 44, STONE, 8);
  tower(b, 388, 8, 31, ROSE, 9);
  // The white pyramid with its two ears.
  for (let y = 0; y < 70; y++) {
    const half = Math.max(0.6, ((y - 8) / 62) * 8);
    const l = Math.round(305 - half);
    const r = Math.round(305 + half);
    dab(b, l, SHORE + 6 - 70 + y, Math.max(1, Math.round((r - l) * 0.62)), 1, 0xfff0d8);
    if (r > l + 1) dab(b, l + Math.round((r - l) * 0.62), SHORE + 6 - 70 + y, r - l - Math.round((r - l) * 0.62), 1, 0xbba9ac);
    if (y > 22 && y % 3 === 0) for (let x = l + 1; x < r - 1; x += 2) dab(b, x, SHORE + 6 - 70 + y, 1, 1, 0xa39ea8, MAT.window + ((x * 5 + y) % 48));
  }
  dab(b, 299, SHORE - 22, 1, 12, 0xe8d6c0);
  dab(b, 311, SHORE - 22, 1, 12, 0xa899a0);
  // The tall round-shouldered one of glass.
  const top = SHORE + 6 - 82;
  for (let y = 0; y < 82; y++) {
    const half = y < 16 ? 3 + 4 * Math.sqrt(1 - ((16 - y) / 16) ** 2) : 7 + (y - 16) * 0.012;
    const l = Math.round(359 - half);
    const w = Math.round(half * 2);
    dab(b, l, top + y, w, 1, 0xa9c0c6);
    dab(b, l, top + y, 2, 1, 0xf2ead2);
    dab(b, l + Math.round(w * 0.66), top + y, w - Math.round(w * 0.66), 1, 0x7a90a8);
    if (y > 12 && y % 3 === 0) for (let i = 3; i < w - 1; i += 2) if (chance(i, y) > 0.35) dab(b, l + i, top + y, 1, 1, 0x7f9db0, MAT.window + ((i * 11 + y) % 48));
  }
  dab(b, 354, top + 3, 10, 1, 0xfff3d9);
  // The fluted white tower on its green hill, left of it all.
  for (let x = -26; x <= 26; x++) {
    const h = Math.round(15 * Math.cos((x / 27) * (Math.PI / 2)) ** 0.8);
    for (let y = 0; y < h; y++) dab(b, 246 + x, SHORE + 5 - y, 1, 1, y > h - 3 ? 0x8f9f78 : chance(x >> 1, y >> 1) > 0.55 ? 0xe0cbb2 : 0x7c8c78);
  }
  dab(b, 244, SHORE - 27, 5, 18, 0xe0cdb8);
  dab(b, 244, SHORE - 27, 2, 18, 0xfff0d6);
  dab(b, 248, SHORE - 26, 1, 17, 0xb3a2a2);
  dab(b, 243, SHORE - 28, 7, 1, 0xfff0d6);
  dab(b, 245, SHORE - 25, 3, 1, 0x8d7f88);
};

/** The near shore: warehouses and roofs down by the water. */
const waterfront = (b: Bitmap): void => {
  for (let row = 0; row < 4; row++) for (let x = 0; x < WIDE; x += 4) {
    const y = SHORE + Math.round(2 + wave(x, 4, 1) * 2) + row * 4;
    const n = x * 4 + row;
    dab(b, x, y, 4, BAY_H - y, 0x8f8691);
    const h = 2 + Math.floor(chance(n, 71) * 4);
    dab(b, x, y - h, 3, h + 2, [0xe8d3b6, 0xd3b8a6, 0xf2e3c8][Math.floor(chance(n, 72) * 3)]!);
    dab(b, x + 3, y - h + 1, 1, h + 1, 0x9d8f98);
    dab(b, x + 1, y - h + 1, 1, 1, 0x7a8196, MAT.window + (n % 47));
  }
};

const bay = (): Bitmap => {
  const b = new Bitmap(WIDE, BAY_H);
  hillsAcross(b);
  islands(b);
  orangeBridge(b);
  greyBridge(b);
  waterfront(b);
  downtown(b);
  return b;
};

// ------------------------------------------------------------------------------------------ the plain of houses

const WALLS = [0xf7e8cb, 0xf0d3ac, 0xe9bd9c, 0xf3dcc4, 0xdfc9b4, 0xd8d2bf, 0xc9d0c6, 0xefc7b0, 0xfbf0d8, 0xe6d6a8] as const;
const LEAVES = [0x4f6a5a, 0x66815f, 0x93a068] as const;
const GROUND = 0x72658a;

interface Slope {
  h: number;
  /** Row at which its houses begin, before the ground rises and falls. */
  from: number;
  /** How far up the ground lies at a place. */
  rise: (x: number, y: number) => number;
  /** Size of the houses at the back and in front. */
  size: readonly [number, number];
  park: (x: number, y: number) => boolean;
  /** Middle of the avenue at a row, and its width, or nothing. */
  avenue?: (y: number) => readonly [x: number, w: number];
  /** How often a street runs up between the houses, in pixels, and how far it leans. */
  street: number;
  lean: number;
  /** Haze over its far edge, 0..1. */
  air: number;
  salt: number;
}

/** Houses in rows from the back to the front. Every row covers the feet of the one behind it. */
const houses = (s: Slope): Bitmap => {
  const b = new Bitmap(WIDE, s.h);
  for (let row = s.from, n = 0; row < s.h + 60; n++) {
    const t = clamp01((row - s.from) / (s.h - s.from));
    const size = lerp(s.size[0], s.size[1], t);
    const step = Math.max(2, Math.round(size * 1.05));
    const road = s.avenue?.(row);
    const base = (x: number): number => Math.round(row - s.rise(mod(x, WIDE), row));
    for (let x = 0; x < WIDE; x++) {
      const y = base(x);
      // Backyards and trees between two rows; everything below is covered by the next ones.
      dab(b, x, y - 1, 1, step + 6, chance(x >> 1, row + s.salt) > 0.5 ? GROUND : 0x74776e);
    }
    let x = Math.floor(chance(n, s.salt) * 4);
    const end = x + WIDE;
    while (x < end - 1) {
      const w = Math.min(end - x, Math.max(2, Math.round(size * (0.8 + chance(x, row * 3 + s.salt) * 0.6))));
      const mid = x + w / 2;
      const y = base(mid);
      const away = road ? Math.abs(mod(mid - road[0] + WIDE / 2, WIDE) - WIDE / 2) - road[1] / 2 - w / 2 : 9;
      const cross = mod(x + row * s.lean, s.street) < w * 0.8;
      if (s.park(mod(mid, WIDE), row)) {
        // Woods, not an orchard: every crown has a size and a place of its own, and here and there is a meadow.
        const big = size * (0.55 + chance(x, row + 31) * 0.75);
        if (soft(mid / 20, row / 12, WIDE / 20, 33) > 0.72) dab(b, x, y - step, w, step + 2, 0xb3ad6e);
        else crown(b, mid + (chance(x, row + 32) - 0.5) * size, y - size * (0.2 + chance(x, row + 34) * 0.5), Math.max(2, big), Math.max(1.6, big * 0.85), LEAVES);
      } else if (away > 0 && !cross) {
        const h = Math.max(2, Math.round(size * (0.75 + chance(x, row + 5) * 0.6)));
        const wall = WALLS[Math.floor(chance(x * 3, row + s.salt) * WALLS.length)]!;
        const lit = s.rise(mod(mid + 6, WIDE), row) - s.rise(mod(mid - 6, WIDE), row);
        // Whole hillsides turn towards the sun or away from it; that is what holds a thousand houses together.
        const c = mix(wall, lit > 0 ? 0xfff0c8 : 0x7a6a9c, Math.min(lit > 0 ? 0.45 : 0.62, Math.abs(lit) * 0.27));
        dab(b, x, y - h, w, h, c);
        dab(b, x + w - 1, y - h, 1, h, mix(c, 0x5f5479, 0.5));
        dab(b, x, y - h - (size > 5 ? 1 : 0), w - 1, 1, size > 4 ? [0xb98873, 0x9f8d8d, 0xc9a78c, 0xfff2d6][Math.floor(chance(x, row + 8) * 4)]! : mix(c, 0xfff6dc, 0.6));
        if (size > 5) {
          const id = Math.floor(chance(x, row + 9) * 48);
          for (let i = 1; i < w - 2; i += 3) dab(b, x + i, y - h + 2, 2, Math.min(2, h - 3), 0x73809a, MAT.window + id);
        } else if (chance(x, row + 9) > 0.35) dab(b, x + (w >> 1) - (w > 3 ? 1 : 0), y - h + 1, 1, 1, 0x7b8198, MAT.window + Math.floor(chance(x, row + 10) * 48));
        // Trees in the gardens.
        if (size > 3 && chance(x, row + 12) > 0.86) crown(b, x, y - 1, size * 0.45, size * 0.45, LEAVES);
      } else if (cross && chance(x, row + 14) > 0.5) dab(b, x + 1, y - 1, 1, 1, 0xffdf9a, MAT.glow);
      x += w;
    }
    row += step;
  }
  // What is further off is paler. The strip has to do this for itself, because the haze of the game is the same all over it.
  for (let y = 0; y < 60 * s.air; y++) for (let x = 0; x < WIDE; x++) if (b.mat(x, y) === MAT.solid) b.px(x, y, mix(b.get(x, y), 0xe6c4aa, s.air * (1 - y / (60 * s.air))));
  if (s.avenue) avenue(b, s, s.avenue);
  return b;
};

/** The one broad street that cuts across all the others, straight towards the towers, over every rise and through every dip. */
const avenue = (b: Bitmap, s: Slope, at: NonNullable<Slope['avenue']>): void => {
  for (let v = s.from; v < s.h + 30; v += 0.25) {
    const [x, w] = at(v);
    const y = v - s.rise(mod(x, WIDE), v);
    for (let i = 0; i < w; i++) {
      const u = i / w;
      dab(b, x - w / 2 + i, y, 1, 1, u < 0.14 || u > 0.86 ? 0x9b8494 : Math.abs(u - 0.5) < 0.08 && w > 8 ? 0x7f8d68 : 0xffe9c4);
    }
  }
  for (let v = s.from, n = 0; v < s.h + 30; n++) {
    const [x, w] = at(v);
    const k = w * 0.09;
    const y = (q: number): number => v - s.rise(mod(q, WIDE), v);
    for (const side of [-0.5, 0.5]) dab(b, x + side * w, y(x) - k, k > 1.4 ? 2 : 1, k > 1.4 ? 2 : 1, 0xffe9a8, MAT.glow);
    // Headlights come up it, tail lights go down.
    if (n % 2) dab(b, x - w * 0.2, y(x), 1, 1, 0xfff6d6, MAT.glow);
    if (n % 3 === 0) dab(b, x + w * 0.22, y(x) + 1, 1, 1, 0xe8604a, MAT.glow);
    v += 1.4 + (v - s.from) * 0.05;
  }
};

const PLAIN_H = 96;
const plain = (): Bitmap => houses({
  h: PLAIN_H, from: 11, size: [2.2, 6], street: 32, lean: 0.8, air: 0.36, salt: 100,
  rise: (x, y) => (1 + y / 50) * (3 * wave(x, 3, 0.6) + 2.6 * wave(x, 7, 2.1 + y * 0.012) + 1.2 * wave(x, 11, y * 0.02)),
  park: (x, y) => ((x - 118) / 34) ** 2 + ((y - 34) / 8) ** 2 < 1 || ((x - 470) / 26) ** 2 + ((y - 27) / 5) ** 2 < 1 || ((x - 560) / 40) ** 2 + ((y - 58) / 9) ** 2 < 1,
  avenue: (y) => [348 - (y - 14) * 2.3, 5 + (y - 14) * 0.3],
});

const SLOPE_H = 128;
/** The hills in the city: a wooded one, a bare red one, and saddles with a view between them. */
const slope = (): Bitmap => {
  const rise = (x: number, y: number): number => {
    const near = clamp01(1 - (y - 40) / 90);
    const knob = (at: number, w: number, h: number): number => h * Math.exp(-(((mod(x - at + WIDE / 2, WIDE) - WIDE / 2) / w) ** 2));
    return near * (knob(90, 52, 26) + knob(300, 30, 20) + knob(500, 70, 16) + 3 * wave(x, 6, 1)) + 3 * wave(x, 4, y * 0.01) + 2;
  };
  const b = houses({
    h: SLOPE_H, from: 34, size: [6, 10], street: 64, lean: 0.5, air: 0, salt: 300, rise,
    park: (x, y) => ((x - 90) / 48) ** 2 + ((y - 40) / 22) ** 2 < 1 || ((x - 455) / 22) ** 2 + ((y - 66) / 9) ** 2 < 1,
  });
  // The bare rock of the red knob stands above its houses.
  for (let x = 272; x < 330; x++) {
    const top = Math.round(34 - rise(x, 34) - 5 + soft(x / 5, 1, WIDE / 5, 6) * 5);
    const foot = Math.round(47 - rise(x, 47) + 6 - Math.abs(x - 301) * 0.42);
    for (let y = top; y < foot; y++) {
      const f = soft((x + y * 0.6) / 6, y / 5, 107, 8);
      b.px(x, y, y < top + 2 ? 0xe9b27c : f > 0.62 ? 0xd99a6e : f < 0.36 ? 0x94605c : 0xb87a62);
    }
  }
  return b;
};

export const drawCity = (atlas: Atlas): void => {
  atlas.add('tp-bay', bay(), 0);
  atlas.add('tp-plain', plain(), 0);
  atlas.add('tp-slope', slope(), 0);
};

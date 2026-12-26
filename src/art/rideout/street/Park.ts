import { Bitmap, mix } from '../../Bitmap.ts';
import { C, type Ramp } from '../../Palette.ts';
import { crown, type Cloud, type Tones } from '../../bay/park/Brush.ts';
import { Rng } from '../../../utils/Random.ts';
import { GLOW, LAMP, PALE, WARM, band, cornice, door, grid, pane, sayIn, tank, tone, wall, without, type Draw } from './Kit.ts';

/** Along the park: woods behind an old wall on the left, on the right the grand houses that look out over them. */

const LIME: Ramp = [0x6b6078, 0xa8958f, 0xdfc9a4, 0xf0dfba, 0xfff4d8];
const SAND: Ramp = [0x74586a, 0xb28870, 0xe2b583, 0xf2cf9c, 0xffeac0];
const BRICK: Ramp = [0x4a3048, 0x7e444c, 0xb0604f, 0xc97e62, 0xeab084];
const WHITE: Ramp = [0x76708c, 0xb4abae, 0xe9dfce, 0xf7efdd, 0xfffaec];
const COPPER: Ramp = [0x2a5560, 0x3e7d7c, 0x63a596, 0x93c6ac, 0xcfe8c8];
const SLATE: Ramp = [0x2c3452, 0x444f74, 0x64749a, 0x8fa0ba, 0xc9ced2];

export const GREENS = {
  deep: [0x1c3440, 0x274a46, 0x37684c, 0x568a50, 0x92b25c],
  leaf: [0x28483f, 0x3b6847, 0x5b8b4c, 0x88ae56, 0xc4cf70],
  turn: [0x5a5a3a, 0x8a7f3c, 0xc0a540, 0xe4c452, 0xffe585],
  rust: [0x66383a, 0x9a4f3a, 0xcf7440, 0xeb9a50, 0xffcb7c],
} as const satisfies Record<string, Tones>;

const halved = (w: number, h: number, seed: number, tones: Tones, clouds: readonly Cloud[]): Bitmap => {
  const half = new Bitmap(w / 2, h);
  crown(half, seed, tones, clouds, 4.4);
  return half;
};
/** Crowns painted ahead, by their seed: they take longer than all the rest of a wood. */
const halves = new Map<number, Bitmap>();

/** Leaves drawn at half their width and stretched, so that they look right again when the wall of the wood is seen at a slant. */
const wide = (b: Bitmap, y: number, h: number, seed: number, tones: Tones, clouds: readonly Cloud[]): void => {
  const half = halves.get(seed) ?? halved(b.w, h, seed, tones, clouds);
  halves.delete(seed);
  for (let j = 0; j < h; j++) for (let i = 0; i < b.w; i++) {
    const c = half.get(i >> 1, j);
    if (c >= 0) b.px(i, y + j, c);
  }
};

type Top = readonly [x: number, y: number, r: number, tones: Tones];

/** What one crown consists of: a ring of tufts, and a big one in the middle of it. */
const tufts = ([x, y, r]: Top): Cloud[] => {
  const clouds: Cloud[] = [];
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + 0.4;
    const q = k % 2 ? 0.62 : 0.72;
    clouds.push([(x + Math.cos(a) * r * q * 0.92) / 2, y + Math.sin(a) * r * q, (r * 0.42) / 2 + 2, r * 0.33]);
  }
  clouds.sort((p, q) => p[1] - q[1]);
  clouds.splice(5, 0, [x / 2, y, r * 0.3, r * 0.5]);
  return clouds;
};

/** A stretch of the old wall with the wood behind it: dark depth, trunks, holes full of light, and crowns above. */
const wood = (seed: number, tops: readonly Top[]): Draw => (b) => {
  const rng = new Rng(seed);
  const { w, h } = b;
  const floor = h - 17;
  const dark = h < 170 ? 50 : 62;
  b.rect(0, floor - dark, w, dark, 0x20353f);
  // The meadow behind shines through between the trunks: round holes in the leaves, no two alike, and sun on the grass.
  b.rect(0, floor - 15, w, 15, 0x3b6847);
  for (let i = 0; i < 4; i++) {
    const x = Math.round((i + 0.45) * (w / 4) + rng.range(-4, 6));
    const r = rng.int(8, 13);
    const y = floor - 16 - rng.int(2, 9);
    b.oval(x, y, r + 4, 10, 0x4f7048).oval(x + 7, y - 9, r * 0.7, 6, 0x4f7048).oval(x - 2, y + 3, r, 6, 0x7f9a4e).oval(x + 6, y - 7, r * 0.4, 3, 0x7f9a4e).oval(x - 4, y + 6, r * 0.7, 3, 0xb5b85c);
    b.rect(x - r - 4, floor - 11, r * 2 + 8, 5, 0x8fae4c).rect(x - r, floor - 9, r * 2, 2, 0xc4cf70);
  }
  for (let i = 0; i < 5; i++) {
    const x = Math.round((i * w) / 5 + rng.range(2, 12));
    b.rect(x, floor - 66, 8, 66, 0x4a3a40).rect(x, floor - 66, 2, 66, 0x8a6a50).rect(x + 6, floor - 66, 2, 66, 0x2c2836);
  }
  for (const [i, top] of tops.entries()) wide(b, 0, h - 40, seed + i, top[3], tufts(top));
  // Bushes lean over the wall.
  wide(b, floor - 22, 26, seed + 40, GREENS.leaf, [[8, 16, 12, 9], [w * 0.31, 18, 13, 8], [w * 0.42, 15, 9, 8]]);
  // The wall: big blocks under a coping.
  const s: Ramp = [0x494a62, 0x6e6b7a, 0x9a9088, 0xb9ab95, 0xe6d6b0];
  b.rect(0, floor, w, 17, s[1]).rect(0, floor - 2, w, 5, s[3]).rect(0, floor - 2, w, 2, s[4]).rect(0, floor + 3, w, 1, s[0]);
  for (let row = 0; row < 2; row++) for (let x = row * 14 - 14; x < w;) {
    const t = rng.int(18, 30);
    b.rect(x + 1, floor + 4 + row * 7, t - 2, 6, rng.pick([s[1], s[2], s[2], mix(s[2], s[3], 0.5)]));
    x += t;
  }
};

/** Rows of windows in pairs, with a string course every few storeys. */
const flats = (b: Bitmap, x: number, y: number, w: number, cols: number, rows: number, dy: number, id: number, frame: number, stone: Ramp): void => {
  const dx = (w - 8) / cols;
  grid(x + 4 + (dx - 14) / 2, y, cols, rows, dx, dy, (px, py, n) => {
    pane(b, px, py, 14, dy - 13, id + n, { frame, glass: n % 7 === 3 ? WARM : PALE, ...(n % 5 === 1 ? { drape: 0xf6e6c2 } : {}) });
    b.rect(px - 1, py + dy - 13, 16, 2, stone[4]);
  });
};

/** Ground floor of a grand house: rusticated stone, a door under a lamp, tall windows, clipped trees in tubs. */
const lobby = (b: Bitmap, y: number, r: Ramp, leaf: Ramp, at: number): void => {
  const { w, h } = b;
  b.rect(0, y, w, h - y, r[2]);
  for (let j = y + 10; j < h; j += 11) b.rect(0, j, w, 2, r[1]);
  b.rect(0, y, 3, h - y, r[3]).rect(w - 5, y, 5, h - y, r[1]).vline(w - 1, y, h - y, r[0]);
  band(b, 0, y - 2, w, 7, r);
  for (let x = 10; x + 18 < w; x += 28) if (Math.abs(x + 9 - at) > 24) pane(b, x, y + 14, 18, 32, 20 + (x % 9), { frame: r[0], arch: true, glass: WARM });
  door(b, at - 12, h - 44, 24, 44, leaf, r);
  for (const x of [at - 26, at + 18]) {
    b.rect(x, h - 9, 9, 9, 0x7a4a3c).rect(x, h - 9, 9, 2, 0xc98a5c).rect(x + 4, h - 14, 2, 5, 0x4a3a40);
    b.oval(x + 4.5, h - 19, 6, 7, GREENS.deep[2]).oval(x + 3.5, h - 21, 4, 4, GREENS.leaf[3]);
  }
};

const steppedTower = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp, cap: Ramp): void => {
  // Lantern, then three shoulders, then the shaft.
  const m = x + w / 2;
  b.rect(m - 1, y - 12, 3, 14, 0xf0c968);
  for (let j = 0; j < 12; j++) b.rect(Math.round(m - 2 - j * 0.8), y + j, Math.round(4 + j * 1.6), 1, cap[j < 6 ? 3 : 2]);
  b.rect(m - 9, y + 12, 18, 16, r[2]).rect(m - 9, y + 12, 4, 16, r[4]).rect(m + 5, y + 12, 4, 16, r[1]).rect(m - 3, y + 14, 6, 14, LAMP, GLOW);
  band(b, m - 13, y + 28, 26, 5, r);
  b.rect(m - 13, y + 33, 26, 16, r[2]).rect(m - 13, y + 33, 4, 16, r[4]).rect(m + 8, y + 33, 5, 16, r[1]);
  for (const q of [-6, 1]) b.rect(m + q, y + 36, 5, 11, 0x3d5070);
  band(b, m - 17, y + 48, 34, 5, r);
  wall(b, x, y + 53, w, h - 53, r, 8);
  b.rect(x, y + 53, 6, h - 53, r[4]);
};

/** The high crowns end inside the drawing: over a lower neighbour a cut one would stand there like a wall. */
const WOODS: Readonly<Record<string, readonly [w: number, h: number, seed: number, tops: readonly Top[]]>> = {
  'pk-wood-0': [156, 216, 5, [[50, 82, 42, GREENS.deep], [101, 60, 46, GREENS.leaf], [74, 124, 40, GREENS.deep], [22, 146, 28, GREENS.leaf], [132, 136, 30, GREENS.deep]]],
  'pk-wood-1': [144, 184, 8, [[46, 84, 38, GREENS.leaf], [91, 56, 44, GREENS.turn], [66, 110, 36, GREENS.deep], [116, 118, 30, GREENS.leaf], [20, 124, 24, GREENS.deep]]],
  'pk-wood-2': [168, 236, 11, [[68, 66, 58, GREENS.deep], [120, 104, 40, GREENS.leaf], [38, 138, 32, GREENS.deep], [92, 152, 40, GREENS.leaf], [142, 164, 28, GREENS.deep]]],
  'pk-wood-3': [120, 156, 14, [[44, 66, 36, GREENS.leaf], [76, 56, 36, GREENS.deep], [60, 100, 28, GREENS.turn], [18, 98, 23, GREENS.deep], [102, 94, 23, GREENS.leaf]]],
};

/** The crowns of a wood, each in a helping of its own, to be painted right before the wood itself. */
export const crownsOf = (name: string): readonly (() => void)[] => {
  const [w, h, seed, tops] = WOODS[name] ?? [0, 0, 0, []];
  return tops.map((top, i) => (): void => void halves.set(seed + i, halved(w, h - 40, seed + i, top[3], tufts(top))));
};

export const PARK: Readonly<Record<string, readonly [w: number, h: number, draw: Draw]>> = {
  ...Object.fromEntries(Object.entries(WOODS).map(([name, [w, h, seed, tops]]) => [name, [w, h, wood(seed, tops)] as const])),

  // The house everybody knows from the rowing boats: two towers, and the sky between them.
  'pk-twins': without(180, 430, [[109, 33], [232, 36]], (b) => {
    steppedTower(b, 8, 14, 54, 190, LIME, COPPER);
    steppedTower(b, 118, 14, 54, 190, LIME, COPPER);
    flats(b, 14, 76, 42, 2, 4, 33, 0, 0x6e5a62, LIME);
    flats(b, 124, 76, 42, 2, 4, 33, 9, 0x6e5a62, LIME);
    wall(b, 0, 204, 180, 226, LIME, 8);
    band(b, 0, 202, 180, 8, LIME, 4);
    // Terraces where the towers stand, with their own little woods.
    for (const [x, q] of [[68, 7], [80, 9], [94, 8], [108, 7]] as const) b.oval(x, 199, q, q, GREENS.deep[2]).oval(x - 2, 196, q * 0.6, q * 0.5, GREENS.leaf[3]);
    flats(b, 0, 220, 180, 7, 4, 36, 3, 0x6e5a62, LIME);
    lobby(b, 370, LIME, tone(0x2f6e52), 90);
  }),
  // A roof like a castle: green copper, dormers, chimneys.
  'pk-chateau': without(156, 320, [[146, 38]], (b) => {
    const r = SAND;
    for (const x of [16, 72, 130]) b.rect(x, 0, 12, 40, BRICK[2]).rect(x, 0, 12, 4, BRICK[4]).rect(x + 9, 0, 3, 40, BRICK[1]);
    for (let j = 0; j < 74; j++) {
      const inset = Math.round((1 - j / 74) ** 1.6 * 20);
      b.rect(inset, 18 + j, 156 - inset * 2, 1, COPPER[2]).rect(inset, 18 + j, 8, 1, COPPER[4]).rect(156 - inset - 18, 18 + j, 18, 1, COPPER[1]);
    }
    for (let x = 24; x < 140; x += 12) b.rect(x, 20, 2, 72, COPPER[1]);
    b.rect(20, 14, 116, 5, COPPER[4]).rect(20, 18, 116, 2, COPPER[0]);
    for (const [k, x] of [16, 64, 112].entries()) {
      b.poly([[x - 4, 52], [x + 14, 32], [x + 32, 52]], r[4]).rect(x - 2, 52, 32, 40, r[3]).rect(x + 26, 52, 4, 40, r[1]);
      pane(b, x + 5, 56, 18, 34, 24 + k, { frame: 0x5a4660, arch: true, glass: PALE });
    }
    wall(b, 0, 92, 156, 228, r, 7);
    band(b, 0, 90, 156, 8, r, 5);
    flats(b, 0, 108, 156, 6, 4, 38, 0, 0x7a5046, r);
    // A bay from top to bottom gives the wall a light and a dark side.
    b.rect(52, 100, 5, 158, r[4]).rect(99, 100, 5, 158, r[1]);
    lobby(b, 262, r, tone(0x8c2f3c), 78);
  }),
  // Ribs of brick run up to a stepped crown.
  'pk-deco': without(120, 400, [[226, 64]], (b) => {
    const r = BRICK;
    const g: Ramp = [0x8a5a40, 0xc08a48, 0xf0b94e, 0xffd676, 0xfff0b4];
    b.rect(57, 0, 5, 26, 0xf0c968);
    for (const [x, y, w] of [[42, 18, 36], [28, 44, 64], [14, 78, 92]] as const) {
      b.rect(x, y, w, 60, r[2]).rect(x, y, 5, 60, r[4]).rect(x + w - 8, y, 8, 60, r[1]).rect(x, y, w, 5, g[3]).rect(x, y + 5, w, 2, r[0]);
    }
    for (const x of [51, 59, 67]) b.rect(x - 1, 28, 4, 24, LAMP, GLOW);
    wall(b, 0, 116, 120, 284, r, 8);
    b.rect(0, 114, 120, 6, g[3]).rect(0, 120, 120, 2, r[0]);
    for (let c = 0; c < 5; c++) {
      const x = 7 + c * 22;
      b.rect(x + 1, 58 + Math.abs(c - 2) * 32, 14, 270 - Math.abs(c - 2) * 32, r[1]);
      for (let y = 66 + Math.abs(c - 2) * 32, k = 0; y < 316; y += 32, k++) pane(b, x + 2, y, 12, 20, c * 6 + k, { frame: r[0], glass: (c + k) % 4 === 2 ? WARM : PALE });
      if (c) b.rect(x - 7, 118, 4, 214, r[3]).rect(x - 7, 116, 4, 8, g[4]);
    }
    b.rect(0, 332, 120, 68, 0x5a3a50).rect(0, 330, 120, 6, g[3]);
    lobby(b, 340, LIME, tone(0x2b2f58), 60);
  }),
  // White stone, four storeys, somebody's palace.
  'pk-palace': [120, 196, (b) => {
    const r = WHITE;
    for (let x = 4; x < 118; x += 12) b.rect(x, 4, 5, 10, r[3]).rect(x + 4, 4, 1, 10, r[1]);
    b.rect(0, 0, 120, 4, r[4]).rect(0, 3, 120, 2, r[1]);
    wall(b, 0, 14, 120, 182, r, 7);
    band(b, 0, 13, 120, 8, r, 4);
    for (const [k, x] of [10, 50, 90].entries()) {
      pane(b, x, 34, 20, 28, k, { frame: SLATE[1], hood: r, glass: PALE });
      pane(b, x, 78, 20, 46, 4 + k, { frame: SLATE[1], arch: true, rows: 3, cols: 2, glass: WARM });
      b.rect(x - 4, 124, 28, 4, r[4]).rect(x - 4, 128, 28, 8, SLATE[1]);
      for (let i = x - 3; i < x + 24; i += 4) b.rect(i, 128, 2, 8, r[4]);
    }
    for (const x of [36, 77]) b.rect(x, 28, 6, 108, r[4]).rect(x + 5, 28, 2, 108, r[1]).rect(x - 2, 26, 10, 5, r[4]);
    lobby(b, 142, r, tone(0x2b2f58), 60);
  }],
  // Red brick with cream corners and the water barrel.
  'pk-brick': without(132, 316, [[116, 36]], (b) => {
    const r = BRICK;
    tank(b, 82, 0, 1.2);
    b.rect(20, 28, 36, 30, r[1]).rect(20, 28, 36, 4, LIME[3]);
    wall(b, 0, 56, 132, 260, r, 6);
    for (let y = 62; y < 256; y += 16) b.rect(0, y, 11, 9, LIME[3]).rect(121, y, 11, 9, LIME[1]);
    flats(b, 10, 80, 112, 4, 5, 36, 0, 0xf0dcae, LIME);
    b.rect(46, 74, 4, 180, r[3]).rect(82, 74, 4, 180, r[1]);
    cornice(b, 0, 52, 132, 18, LIME, 14);
    lobby(b, 262, LIME, tone(0x3f7a58), 40);
  }),
  // Bones and stars: steps, columns, banners. Low, so that the sky gets in.
  'pk-museum': [180, 176, (b) => {
    const r = LIME;
    b.poly([[42, 40], [90, 8], [138, 40]], r[3]).poly([[56, 38], [90, 16], [124, 38]], r[1]);
    b.oval(90, 30, 7, 6, 0xf0c968);
    wall(b, 0, 48, 180, 128, r, 8);
    band(b, 0, 38, 180, 12, r, 6);
    sayIn(b, 0, 180, 53, 'STARS + BONES', 0x5a4660, 1, 1);
    b.rect(38, 64, 104, 88, 0x4a3f5c);
    door(b, 78, 100, 24, 52, tone(0xb98a45), r);
    for (let i = 0; i < 5; i++) b.rect(36 + i * 24, 64, 11, 88, r[3]).rect(36 + i * 24, 64, 3, 88, r[4]).rect(44 + i * 24, 64, 3, 88, r[1]).rect(33 + i * 24, 62, 17, 5, r[4]).rect(33 + i * 24, 148, 17, 5, r[4]);
    for (const [x, c, d] of [[6, 0xc8473f, 0xf6be38], [154, 0x2f7a8c, 0xf4e5c3]] as const) {
      b.rect(x, 62, 22, 84, c).rect(x, 62, 3, 84, mix(c, C.cream, 0.3)).rect(x, 60, 22, 3, 0xf0c968).poly([[x, 146], [x + 11, 138], [x + 22, 146]], r[2]);
      // A saurian's skull, a planet with its ring.
      if (x === 6) b.oval(16, 92, 7, 6, d).rect(16, 92, 10, 5, d).rect(18, 98, 8, 2, d).rect(14, 90, 3, 3, c).rect(14, 100, 3, 24, d).rect(9, 106, 13, 2, d).rect(9, 111, 13, 2, d).rect(10, 116, 11, 2, d);
      else b.oval(165, 98, 7, 7, d).rect(155, 97, 20, 2, 0xf6be38).rect(160, 118, 2, 2, d).rect(168, 80, 2, 2, d).rect(162, 126, 2, 2, 0xf6be38);
    }
    for (let j = 0; j < 6; j++) b.rect(24 - j * 4, 152 + j * 4, 132 + j * 8, 2, r[4]).rect(24 - j * 4, 154 + j * 4, 132 + j * 8, 2, r[1]);
  }],
  // Bow windows stacked up to a slate dome on the corner.
  'pk-dome': without(120, 336, [[123, 35]], (b) => {
    const r = WHITE;
    wall(b, 40, 92, 80, 244, r, 7);
    flats(b, 46, 108, 70, 3, 5, 35, 8, 0x4b5a7c, r);
    band(b, 40, 88, 80, 9, r, 5);
    b.rect(0, 74, 50, 262, r[2]).rect(4, 74, 12, 262, r[4]).rect(36, 74, 14, 262, r[1]).vline(50, 98, 238, r[0]);
    for (let f = 0; f < 6; f++) {
      const y = 88 + f * 35;
      if (y < 270) {
        pane(b, 4, y, 9, 23, f, { frame: 0x4b5a7c, glass: PALE });
        pane(b, 17, y, 16, 23, f, { frame: 0x4b5a7c, glass: f === 2 ? WARM : PALE });
        pane(b, 38, y, 8, 23, f, { frame: 0x4b5a7c });
        b.rect(0, y + 25, 50, 3, r[4]).rect(0, y + 28, 50, 1, r[0]);
      }
    }
    for (let j = 0; j < 46; j++) {
      const half = 27 * Math.sqrt(1 - (1 - j / 46) ** 2);
      b.rect(Math.round(25 - half), 26 + j, Math.round(half * 2), 1, SLATE[2]).rect(Math.round(25 - half), 26 + j, Math.round(half * 0.6), 1, SLATE[4]).rect(Math.round(25 + half * 0.3), 26 + j, Math.round(half * 0.7), 1, SLATE[1]);
    }
    b.rect(20, 14, 10, 14, r[3]).rect(22, 16, 6, 10, LAMP, GLOW).rect(24, 0, 2, 14, 0xf0c968);
    b.oval(25, 52, 7, 8, r[4]).oval(25, 53, 5, 6, 0xffc56a, GLOW);
    band(b, -2, 70, 54, 7, r, 3);
    lobby(b, 284, r, tone(0x8c2f3c), 82);
  }),
};

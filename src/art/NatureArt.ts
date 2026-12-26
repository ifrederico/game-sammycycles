/**
 * Everything that grows, floats, flies or hides: the park at golden hour, the furniture of the sky, the
 * city's insides under the asphalt, and the silhouettes that rush past the camera.
 *
 * Trees, bushes and clouds share one idea: a form is a pile of round clumps painted from back to front, each lit
 * from the upper left and dark where it curls under, so the overlaps draw the shape and no outline is needed.
 */
import { TAU, clamp, lerp } from '../utils/Math.ts';
import { Rng } from '../utils/Random.ts';
import type { Atlas } from './Atlas.ts';
import { Bitmap, MAT, mix } from './Bitmap.ts';
import { BIG, TINY, paintText, textWidth } from './Font.ts';
import { UNDERGROUND } from './animals/Fourlegs.ts';
import { C, R, ramp } from './Palette.ts';

const INK = 0x141a30;
/** What everything below the street is mixed with. */
const DEEP = 0x141a35;

type Point = readonly [x: number, y: number];
type Puff = readonly [x: number, y: number, r: number];
type Tones = readonly [deep: number, dark: number, mid: number, high: number, light: number];
type Skip = (x: number, y: number) => boolean;

const never: Skip = () => false;

// ---------------------------------------------------------------------------------------------- brushes

const blob = (b: Bitmap, cx: number, cy: number, rx: number, ry: number, rgb: number, skip: Skip = never): void => {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const u = (x + 0.5 - cx) / rx;
      const v = (y + 0.5 - cy) / ry;
      if (u * u + v * v <= 1 && !skip(x, y)) b.px(x, y, rgb);
    }
  }
};

interface Crown {
  readonly tones: Tones;
  /** Clumps in painting order: later ones stand in front. */
  readonly puffs: readonly Puff[];
  /** Gaps where the sky shows through. */
  readonly holes?: readonly Puff[];
  /** Size of one spray of leaves in pixels. */
  readonly leaf?: number;
  /** Moves the whole crown towards the light. */
  readonly sun?: number;
}

/**
 * Leaves are painted in sprays, not pixels: the crown is divided into small irregular cells and each cell takes
 * one flat tone, so the edge of every shadow is ragged in the shape of leaves. A clump is bright towards the upper
 * left, dark where it curls under, and throws a thin shadow on the clump behind it.
 */
const paintCrown = (b: Bitmap, seed: number, crown: Crown): void => {
  const { tones, puffs } = crown;
  const holes = crown.holes ?? [];
  const sw = crown.leaf ?? 4.2;
  const sh = sw * 0.82;
  const rng = new Rng(seed);
  const cols = Math.ceil(b.w / sw) + 3;
  const rows = Math.ceil(b.h / sh) + 3;
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const [x, y, r] of puffs) {
    x0 = Math.min(x0, x - r);
    x1 = Math.max(x1, x + r);
    y0 = Math.min(y0, y - r);
    y1 = Math.max(y1, y + r);
  }
  const cells: { x: number; y: number; tone: number; mark: number }[] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = (i - 1 + (j % 2) * 0.5 + rng.range(0.12, 0.88)) * sw;
      const y = (j - 1 + rng.range(0.12, 0.88)) * sh;
      const luck = rng.next();
      const mark = rng.next();
      let tone = -1;
      let front = -1;
      for (let k = puffs.length - 1; k >= 0 && front < 0; k--) {
        const [px, py, r] = puffs[k]!;
        const u = (x - px) / (r * 1.1);
        const v = (y - py) / (r * 0.94);
        const d = Math.hypot(u, v);
        if (d > 0.9 + luck * 0.2) continue;
        front = k;
        const clump = -(0.6 * u + 0.86 * v);
        const whole = -(0.62 * (2 * x - x0 - x1)) / (x1 - x0) - (0.8 * (2 * y - y0 - y1)) / (y1 - y0);
        let light = 0.6 * clump + 0.42 * whole + (luck - 0.5) * 0.3 + (crown.sun ?? 0);
        for (let q = k + 1; q < puffs.length; q++) {
          const [qx, qy, qr] = puffs[q]!;
          const near = Math.hypot((x - qx) / (qr * 1.1), (y - qy) / (qr * 0.94)) - 1;
          if (near * qr < sw * 0.8) light -= 0.34;
        }
        tone = light < -0.44 ? 0 : light < -0.05 ? 1 : light < 0.4 ? 2 : light < 0.78 ? 3 : 4;
      }
      for (const [hx, hy, r] of holes) if (Math.hypot(x - hx, (y - hy) * 1.25) < r) tone = -1;
      cells.push({ x, y, tone, mark });
    }
  }
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      const ci = Math.floor(x / sw) + 1;
      const cj = Math.floor(y / sh) + 1;
      let near = Infinity;
      let cell = cells[0]!;
      const i1 = Math.min(cols - 1, ci + 1);
      const j1 = Math.min(rows - 1, cj + 1);
      for (let j = Math.max(0, cj - 1); j <= j1; j++) {
        for (let i = Math.max(0, ci - 2); i <= i1; i++) {
          const c = cells[j * cols + i]!;
          const u = (x + 0.5 - c.x) / sw;
          const v = (y + 0.5 - c.y) / sh;
          const d2 = u * u + v * v;
          if (d2 < near) {
            near = d2;
            cell = c;
          }
        }
      }
      if (cell.tone < 0) continue;
      if (near > 0.8 * 0.8 && !puffs.some(([px, py, r]) => Math.hypot((x + 0.5 - px) / (r * 1.1), (y + 0.5 - py) / (r * 0.94)) < 0.9)) continue;
      let tone = cell.tone;
      const dx = x + 0.5 - cell.x;
      const dy = y + 0.5 - cell.y;
      // One leaf in five catches the light, one in six hides a gap.
      if (cell.mark < 0.2 && tone < 4 && tone > 0 && dx < 0.6 && dy < 0 && dx > -1.8 && dy > -1.4) tone++;
      else if (cell.mark > 0.84 && tone > 0 && dx > -0.6 && dy > 0.1 && dx < 1.7 && dy < 1.3) tone--;
      b.px(x, y, tones[tone]!);
    }
  }
  tidy(b, 3);
};

/** Dissolves specks: any patch of one colour smaller than `min` joins its largest neighbour. */
const tidy = (b: Bitmap, min: number): void => {
  const seen = new Uint8Array(b.w * b.h);
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      if (seen[y * b.w + x] || b.mat(x, y) === 0) continue;
      const c = b.get(x, y);
      const patch: [number, number][] = [[x, y]];
      const around = new Map<number, number>();
      seen[y * b.w + x] = 1;
      for (let i = 0; i < patch.length; i++) {
        const [px, py] = patch[i]!;
        for (const [nx, ny] of [[px - 1, py], [px + 1, py], [px, py - 1], [px, py + 1]] as const) {
          const n = b.get(nx, ny);
          if (n === c) {
            if (seen[ny * b.w + nx]) continue;
            seen[ny * b.w + nx] = 1;
            patch.push([nx, ny]);
          } else around.set(n, (around.get(n) ?? 0) + 1);
        }
      }
      if (patch.length >= min) continue;
      let to = -1;
      let votes = 0;
      for (const [n, k] of around) if (k > votes) [to, votes] = [n, k];
      for (const [px, py] of patch) {
        if (to < 0) b.clearPx(px, py);
        else b.px(px, py, to);
      }
    }
  }
};

type Wood = readonly [dark: number, mid: number, light: number];
const BARK: Wood = [mix(0x7a4a3c, C.navy, 0.58), mix(0x7a4a3c, C.navy, 0.26), mix(0x8a5a42, C.peach, 0.12)];

/** A tapering, bending branch lit from the upper left. `flare` widens the first few pixels into roots. */
const bough = (b: Bitmap, p0: Point, p1: Point, p2: Point, w0: number, w1: number, wood: Wood, flare = 0): void => {
  const n = Math.ceil(Math.max(Math.abs(p2[0] - p0[0]), Math.abs(p2[1] - p0[1]), Math.abs(p1[0] - p0[0]), Math.abs(p1[1] - p0[1])) * 1.5) + 1;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const q = 1 - t;
    const x = q * q * p0[0] + 2 * q * t * p1[0] + t * t * p2[0];
    const y = q * q * p0[1] + 2 * q * t * p1[1] + t * t * p2[1];
    const dx = q * (p1[0] - p0[0]) + t * (p2[0] - p1[0]);
    const dy = q * (p1[1] - p0[1]) + t * (p2[1] - p1[1]);
    const w = Math.max(1, Math.round(lerp(w0, w1, t) + flare * Math.max(0, 1 - Math.abs(y - p0[1]) / (flare * 1.4 + 0.01)) ** 2));
    const dark = Math.max(w > 2 ? 1 : 0, Math.round(w * 0.36));
    const light = w > 3 ? Math.max(1, Math.round(w * 0.22)) : w > 1 ? 1 : 0;
    const steep = Math.abs(dy) >= Math.abs(dx);
    for (let k = 0; k < w; k++) {
      const c = k >= w - dark ? wood[0] : k < light ? wood[2] : wood[1];
      if (steep) b.px(Math.round(x - w / 2) + k, Math.floor(y), c);
      else b.px(Math.floor(x), Math.round(y - w / 2) + k, c);
    }
  }
};

/** Swaps wood for its shade where the crown keeps the sun off; the edge of the shadow slants down to the right. */
const canopyShade = (b: Bitmap, y1: number, wood: Wood): void => {
  const deep = mix(wood[0], C.navy, 0.25);
  for (let x = 0; x < b.w; x++) {
    const stop = Math.min(b.h, Math.round(y1 + (x - b.w / 2) * 0.7));
    for (let y = 0; y < stop; y++) {
      const c = b.get(x, y);
      if (c === wood[2]) b.px(x, y, wood[1]);
      else if (c === wood[1]) b.px(x, y, mix(wood[0], wood[1], 0.35));
      else if (c === wood[0]) b.px(x, y, deep);
    }
  }
};

/** Short vertical scars down a trunk. */
const barkMarks = (b: Bitmap, x: number, y0: number, y1: number, w: number, wood: Wood, seed: number): void => {
  const rng = new Rng(seed);
  for (let y = y0; y < y1; y += rng.int(5, 8)) {
    const px = x + rng.int(-Math.floor(w / 3), Math.floor(w / 5));
    const n = rng.int(3, 5);
    for (let k = 0; k < n; k++) if (b.get(px, y + k) === wood[1]) b.px(px, y + k, mix(wood[0], wood[1], 0.35));
  }
};

// ------------------------------------------------------------------------------------------------ trees

/** Leaf colours by hand: shadows drift to blue, lights to yellow. */
const CROWNS = {
  park: [0x344e4b, 0x456950, 0x5f8a56, 0x84a55f, 0xafc178],
  olive: [0x434d42, 0x606b46, 0x828f4e, 0xa7ab5c, 0xcbc375],
  mint: [0x4b7068, 0x6a9277, 0x90b782, 0xb3cc90, 0xd8e1ac],
} as const satisfies Record<string, Tones>;

interface TreePlan extends Crown {
  readonly w: number;
  readonly h: number;
  readonly seed: number;
  readonly wood: Wood;
  /** Trunk first, then the boughs: start, bend, end, thickness at both ends, root flare. */
  readonly boughs: readonly (readonly [Point, Point, Point, number, number, number?])[];
  readonly shadeTo: number;
}

const tree = (t: TreePlan): Bitmap => {
  const b = new Bitmap(t.w, t.h);
  for (const [p0, p1, p2, w0, w1, flare] of t.boughs) bough(b, p0, p1, p2, w0, w1, t.wood, flare);
  barkMarks(b, Math.round(t.boughs[0]![0][0]), t.shadeTo - 6, t.h - 4, t.boughs[0]![3], t.wood, t.seed);
  canopyShade(b, t.shadeTo, t.wood);
  const leaves = new Bitmap(t.w, t.h);
  paintCrown(leaves, t.seed, t);
  b.blit(leaves, 0, 0);
  dropScraps(b, [...t.wood, mix(t.wood[0], t.wood[1], 0.35), mix(t.wood[0], C.navy, 0.25)], 9);
  return b;
};

/** Clears stubs of bough that the leaves cut off from the tree. Corners count as joined, so thin twigs survive. */
const dropScraps = (b: Bitmap, wood: readonly number[], min: number): void => {
  const seen = new Uint8Array(b.w * b.h);
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      if (seen[y * b.w + x] || !wood.includes(b.get(x, y))) continue;
      const patch: [number, number][] = [[x, y]];
      seen[y * b.w + x] = 1;
      let leaf = -1;
      for (let i = 0; i < patch.length; i++) {
        const [px, py] = patch[i]!;
        for (let j = -1; j <= 1; j++) {
          for (let k = -1; k <= 1; k++) {
            const n = b.get(px + k, py + j);
            if (n < 0) continue;
            if (!wood.includes(n)) leaf = n;
            else if (!seen[(py + j) * b.w + px + k]) {
              seen[(py + j) * b.w + px + k] = 1;
              patch.push([px + k, py + j]);
            }
          }
        }
      }
      if (patch.length < min && leaf >= 0) for (const [px, py] of patch) b.px(px, py, leaf);
    }
  }
};

/** A clump of leaves over finished art. */
const foliage = (b: Bitmap, seed: number, tones: Tones, puffs: readonly Puff[], leaf = 2.8): void => {
  const green = new Bitmap(b.w, b.h);
  paintCrown(green, seed, { tones, puffs, leaf, sun: 0.12 });
  b.blit(green, 0, 0);
};

const SMALL: TreePlan = {
  w: 46, h: 62, seed: 101, wood: BARK, tones: CROWNS.park, shadeTo: 46, leaf: 3.2,
  boughs: [[[23, 62], [22, 52], [23, 34], 4, 3, 2], [[23, 44], [18, 38], [13, 30], 2, 1], [[23, 42], [29, 36], [34, 28], 2, 1]],
  puffs: [[23, 10, 9], [13, 16, 8], [33, 17, 8], [9, 27, 8], [37, 28, 7], [23, 23, 10], [15, 34, 8], [31, 35, 8], [23, 39, 6]],
  holes: [[19, 32, 2]],
};

// ------------------------------------------------------------------------------------- shrubs and ground

interface BushPlan extends Crown {
  readonly w: number;
  readonly h: number;
  readonly seed: number;
  /** Blossoms: petal colour, centre colour, positions. */
  readonly dots?: readonly [number, number, readonly Point[]];
}

const bush = (p: BushPlan): Bitmap => {
  const b = new Bitmap(p.w, p.h);
  paintCrown(b, p.seed, p);
  // Sit it on the ground: a straight, dark hem.
  for (let x = 0; x < b.w; x++) if (b.mat(x, b.h - 1) !== 0) b.px(x, b.h - 1, p.tones[0]);
  if (p.dots) {
    const [petal, heart, spots] = p.dots;
    for (const [x, y] of spots) {
      b.art(x, y, ['.p.', 'php', '.d.'], { p: petal, h: heart, d: mix(petal, C.navy, 0.25) });
    }
  }
  return b;
};

const BUSHES: Readonly<Record<string, BushPlan>> = {
  'bush-0': { w: 26, h: 19, seed: 131, tones: CROWNS.park, leaf: 3, sun: 0.18, puffs: [[13, 8, 7.5], [6, 12, 6], [20, 13, 6], [13, 15, 6.5]] },
  'bush-2': { w: 32, h: 21, seed: 139, tones: CROWNS.mint, leaf: 3, sun: 0.18, puffs: [[16, 8, 8], [7, 13, 6.5], [25, 13, 6.5], [16, 16, 7]], dots: [C.pink, C.paper, [[8, 9], [17, 4], [24, 9], [14, 12], [4, 14], [21, 15]]] },
};

const DAISY = ['.p.', 'php', '.p.'];

const flowerStrip = (w: number, h: number, seed: number, kinds: readonly (readonly [readonly string[], number, number])[]): Bitmap => {
  const b = new Bitmap(w, h);
  const rng = new Rng(seed);
  const [deep, dark, mid, high] = CROWNS.park;
  for (let x = 0; x < w; x++) {
    const k = rng.int(2, 4) - (x < 2 || x > w - 3 ? 1 : 0);
    b.vline(x, h - k, k, x % 3 === 0 ? mid : dark);
    b.px(x, h - 1, deep);
  }
  let i = 0;
  for (let x = 1; x < w - 3; x += rng.int(4, 5)) {
    const [shape, petal, heart] = kinds[i++ % kinds.length]!;
    const top = rng.int(0, 3);
    const sw = shape[0]!.length;
    const stem = x + Math.floor(sw / 2);
    b.vline(stem, top + shape.length - 1, h - top - shape.length, dark);
    b.px(stem + 1, h - 4, high);
    b.px(stem - 1, h - 5, mid);
    b.art(x, top, shape, { p: petal, h: heart, d: mix(petal, C.navy, 0.28) });
  }
  return b;
};

const reeds = (): Bitmap => {
  const b = new Bitmap(28, 32);
  const [deep, dark, mid, high] = CROWNS.olive;
  const blades: readonly (readonly [number, number, number, number])[] = [
    [3, -3, 15, 1], [6, -2, 20, 2], [9, 1, 24, 1], [12, -1, 18, 3], [15, 2, 26, 2], [18, 1, 21, 1], [21, 4, 19, 2], [24, 3, 13, 1], [10, -4, 13, 2], [17, 5, 14, 3],
  ];
  for (const [x, lean, len, k] of blades) bough(b, [x, 32], [x, 32 - len * 0.6], [x + lean, 32 - len], 2, 1, [dark, [deep, dark, mid, high][k]!, [deep, mid, high, high][k]!]);
  for (const [x, top, len] of [[7, 3, 29], [14, 0, 32], [21, 6, 26]] as const) {
    b.vline(x, top, len, dark);
    b.rect(x - 1, top + 2, 3, 7, R.brown[2]);
    b.vline(x + 1, top + 2, 7, R.brown[1]);
    b.vline(x - 1, top + 3, 4, R.wood[2]);
  }
  b.hline(2, 31, 24, deep);
  return b;
};

const STONE = {
  deep: 0x474d63,
  dark: 0x686d82,
  mid: 0x8b8e9e,
  light: 0xb1afb5,
  top: 0xd2cbc2,
} as const;

/** Manhattan schist: slanting slabs with sunlit backs, dark undersides and moss in the cracks. */
const schist = (w: number, h: number, slabs: readonly (readonly [readonly Point[], keyof typeof STONE])[], cracks: readonly (readonly [number, number, number, number])[], moss: readonly Puff[]): Bitmap => {
  const b = new Bitmap(w, h);
  for (const [points, tone] of slabs) b.poly(points, STONE[tone]);
  for (const [x0, y0, x1, y1] of cracks) b.line(x0, y0, x1, y1, STONE.deep);
  const [deep, dark, mid, high] = CROWNS.park;
  for (const [x, y, r] of moss) {
    for (let i = -r; i < r; i++) {
      for (let j = -3; j < 4; j++) {
        const on = b.mat(x + i, y + j) !== 0;
        const edge = on && b.mat(x + i, y + j - 1) === 0;
        if (!edge) continue;
        const deepness = Math.round(2.4 - Math.abs(i / r) * 1.6 + ((i + 40) % 3 === 0 ? 1 : 0));
        for (let k = 0; k <= deepness; k++) if (b.mat(x + i, y + j + k) !== 0) b.px(x + i, y + j + k, k === 0 ? high : k === deepness ? dark : mid);
        break;
      }
    }
  }
  for (let x = 0; x < w; x++) if (b.mat(x, h - 1) !== 0) b.px(x, h - 1, x % 5 < 3 ? deep : dark);
  return b;
};

const rocks = (): readonly Bitmap[] => [
  schist(46, 22,
    [[[[0, 22], [4, 13], [14, 6], [27, 3], [38, 8], [46, 22]], 'mid'], [[[27, 3], [38, 8], [46, 22], [30, 22], [32, 12]], 'dark'], [[[4, 13], [14, 6], [27, 3], [30, 8], [16, 12]], 'light'], [[[10, 17], [28, 13], [30, 22], [8, 22]], 'dark']],
    [[16, 12, 30, 8], [10, 17, 28, 13]], [[20, 5, 6]]),
  schist(68, 34,
    [[[[0, 34], [5, 22], [16, 12], [34, 5], [48, 7], [60, 18], [68, 34]], 'mid'], [[[48, 7], [60, 18], [68, 34], [46, 34], [50, 20]], 'dark'], [[[5, 22], [16, 12], [34, 5], [48, 7], [44, 12], [22, 19]], 'light'], [[[16, 12], [34, 5], [40, 6], [20, 14]], 'top'], [[[12, 27], [40, 18], [46, 34], [8, 34]], 'dark'], [[[14, 29], [36, 22], [38, 26], [16, 33]], 'mid'], [[[54, 20], [60, 22], [64, 34], [56, 34]], 'deep']],
    [[22, 19, 44, 12], [12, 27, 40, 18], [16, 33, 38, 26]], [[36, 6, 9], [11, 17, 5]]),
  schist(90, 44,
    [[[[0, 44], [4, 32], [15, 22], [22, 11], [42, 3], [57, 6], [66, 16], [80, 24], [90, 44]], 'mid'], [[[57, 6], [66, 16], [80, 24], [90, 44], [62, 44], [60, 24]], 'dark'], [[[22, 11], [42, 3], [57, 6], [54, 12], [28, 20]], 'light'], [[[24, 11], [42, 3], [50, 5], [28, 14]], 'top'], [[[4, 32], [15, 22], [28, 20], [24, 28], [8, 34]], 'light'], [[[12, 36], [50, 20], [60, 24], [62, 44], [8, 44]], 'dark'], [[[16, 38], [48, 25], [52, 31], [20, 43]], 'mid'], [[[18, 38], [46, 26], [47, 28], [20, 40]], 'light'], [[[68, 28], [78, 30], [84, 44], [70, 44]], 'deep']],
    [[28, 20, 54, 12], [12, 36, 50, 20], [20, 43, 52, 31], [60, 24, 68, 28]], [[46, 5, 10], [12, 25, 6], [72, 20, 7]]),
];

// ------------------------------------------------------------------------------------------ the park, built

const WARMSTONE = ramp(0xb7a593);

/** Window glass in daytime colours: sky in the upper left, slate below. */
const glass = (b: Bitmap, x: number, y: number, w: number, h: number, id: number, arched = false): void => {
  const mat = MAT.window + id;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      if (arched && j === 0 && w > 2 && (i === 0 || i === w - 1)) continue;
      b.px(x + i, y + j, i + j < Math.max(2, w * 0.8) ? R.sky[2] : i + j < w + h * 0.45 ? mix(C.slate, C.sky, 0.4) : C.slate, mat);
    }
  }
};

const parkBridge = (): Bitmap => {
  const b = new Bitmap(150, 66);
  const [deep, dark, mid, high, light] = WARMSTONE;
  const deck = (x: number): number => Math.round(19 + ((x - 74.5) / 75) ** 2 * 13);
  const inside = (x: number, y: number, grow: number, sx = 0): boolean => ((x + 0.5 - 75 - sx) / (45 + grow)) ** 2 + ((y + 0.5 - 68) / (35 + grow)) ** 2 < 1;
  for (let x = 0; x < 150; x++) {
    for (let y = deck(x); y < 66; y++) {
      if (inside(x, y, 0)) {
        // The barrel of the vault, seen from slightly to the right of centre.
        if (!inside(x, y, 0, 5)) b.px(x, y, inside(x, y, -2, 2) ? mix(deep, C.navy, 0.15) : deep);
        continue;
      }
      let c = x > 118 || y > 56 ? mix(mid, dark, 0.45) : mid;
      if (inside(x, y, 7)) {
        const a = Math.atan2(68 - y, (x + 0.5 - 75) * 0.82);
        const stone = (dx: number, dy: number): number => Math.floor((Math.atan2(68 - y - dy, (x + dx + 0.5 - 75) * 0.82) / Math.PI) * 21);
        const joint = a > 0.8 && a < 2.34 ? stone(0, 0) !== stone(1, 0) : stone(0, 0) !== stone(0, 1);
        c = joint ? dark : inside(x, y, 1) ? dark : a > 1.2 ? high : mix(mid, high, 0.4);
      } else if (inside(x, y, 8)) c = dark;
      b.px(x, y, c);
    }
  }
  // A few proud stones, so the wall is quiet but not flat.
  for (const [x, y, w, up] of [[6, 40, 8, 1], [16, 46, 9, 0], [4, 52, 9, 1], [18, 36, 7, 0], [8, 58, 8, 0], [25, 41, 6, 1], [126, 42, 8, 1], [138, 38, 8, 0], [132, 50, 9, 0], [120, 36, 7, 1], [141, 56, 7, 1], [128, 58, 8, 0], [40, 29, 6, 1], [104, 30, 7, 0]] as const) {
    if (inside(x, y, 9) || inside(x + w, y, 9)) continue;
    b.rect(x, y, w, 4, up ? high : mix(mid, dark, 0.5));
    b.hline(x, y + 4, w, dark);
    b.vline(x + w, y, 5, dark);
  }
  const post = (x: number, w: number): void => {
    const y = deck(x + w / 2) - 12;
    b.rect(x, y + 2, w, 13, mid);
    b.vline(x, y + 2, 13, high);
    b.vline(x + w - 1, y + 2, 13, dark);
    b.rect(x - 1, y, w + 2, 2, light);
    b.hline(x - 1, y + 2, w + 2, dark);
  };
  for (let x = 0; x < 150; x++) {
    const y = deck(x);
    b.vline(x, y, 2, light);
    b.px(x, y + 2, high);
    b.px(x, y + 3, dark);
    b.vline(x, y - 9, 2, light);
    b.px(x, y - 7, mid);
    if (x % 4 < 2) {
      b.vline(x, y - 6, 6, x % 4 === 0 ? high : mid);
      b.px(x, y - 4, x % 4 === 0 ? light : high);
    }
  }
  for (const x of [1, 27, 52, 93, 118, 143]) post(x, 6);
  foliage(b, 7, CROWNS.park, [[4, 36, 6], [12, 40, 5], [5, 45, 6], [3, 54, 5], [10, 50, 3], [18, 37, 3], [146, 42, 5], [139, 44, 3], [147, 51, 5], [144, 58, 4]]);
  for (let y = 0; y < 66; y++) for (let x = 30; x < 120; x++) if (y > deck(x) + 4 && inside(x, y, 0, 5) && inside(x, y, 0)) b.clearPx(x, y);
  return b;
};

const parkBench = (): Bitmap => {
  const b = new Bitmap(32, 15);
  const [, wd, wm, wh] = R.wood;
  for (const y of [1, 4]) {
    b.rect(1, y, 30, 2, wm);
    b.hline(1, y, 30, wh);
  }
  b.rect(0, 8, 32, 2, wh);
  b.hline(0, 9, 32, wd);
  const iron = R.iron;
  for (const x of [3, 15, 27]) {
    b.vline(x, 0, 15, iron[1]);
    b.vline(x + 1, 5, 5, iron[2]);
    b.hline(x - 1, 14, 4, iron[1]);
  }
  for (const x of [0, 30]) {
    b.vline(x, 5, 10, iron[1]);
    b.vline(x + 1, 10, 5, iron[2]);
    b.hline(x, 5, 2, iron[3]);
  }
  return b;
};

// -------------------------------------------------------------------------------------------- on the water

/** Broken light under a hull. Boats are anchored at the waterline, two rows above the bottom. */
const ripples = (b: Bitmap, x0: number, x1: number, seed: number): void => {
  const rng = new Rng(seed);
  for (let x = x0; x < x1; ) {
    const w = rng.int(3, 7);
    b.hline(x, b.h - 2, Math.min(w, x1 - x), mix(C.sky, C.paper, 0.6));
    if (rng.chance(0.6)) b.hline(x + 2, b.h - 1, Math.min(w - 1, Math.max(0, x1 - x - 3)), mix(C.sky, C.slate, 0.45));
    x += w + rng.int(1, 3);
  }
};

const tugboat = (): Bitmap => {
  const b = new Bitmap(54, 34);
  const red = R.red;
  b.rect(14, 3, 8, 12, C.taxi);
  b.vline(14, 3, 12, R.taxi[3]);
  b.rect(19, 3, 3, 12, R.taxi[1]);
  b.rect(13, 1, 10, 3, R.asphalt[1]);
  b.rect(14, 7, 8, 2, red[2]);
  b.vline(37, 0, 6, R.asphalt[2]);
  b.rect(36, 1, 3, 2, C.paper, MAT.glow);
  b.rect(26, 5, 17, 9, C.cream);
  b.rect(26, 5, 17, 2, red[2]);
  b.rect(39, 7, 4, 7, R.cream[1]);
  for (const x of [28, 33, 38]) glass(b, x, 8, 4, 4, 30);
  b.rect(9, 14, 34, 8, C.cream);
  b.rect(35, 14, 8, 8, R.cream[1]);
  b.hline(8, 14, 36, red[2]);
  for (const x of [13, 21, 29]) {
    b.oval(x + 2, 18, 2, 2, R.slate[1]);
    b.px(x + 1, 17, C.sky);
  }
  b.poly([[0, 20], [6, 22], [40, 22], [54, 15], [50, 32], [5, 32], [1, 26]], red[1]);
  b.poly([[1, 21], [6, 23], [41, 23], [53, 16], [52, 21], [42, 26], [2, 26]], red[2]);
  b.line(0, 20, 6, 22, C.cream);
  b.hline(6, 22, 35, C.cream);
  b.line(41, 22, 53, 15, C.cream);
  b.hline(6, 31, 44, red[0]);
  for (const x of [9, 18, 27, 36]) {
    b.oval(x, 26, 2.6, 2.6, R.asphalt[0]);
    b.px(x, 26, red[1]);
    b.px(x - 1, 25, R.asphalt[2]);
  }
  ripples(b, 3, 51, 9);
  return b;
};

const sailboat = (i: number): Bitmap => {
  const b = new Bitmap(30, 44);
  const sail = i === 0 ? C.paper : C.cream;
  const shade = i === 0 ? R.cream[1] : R.peach[2];
  b.vline(13, 0, 36, R.wood[1]);
  b.poly([[14.5, 1], [28, 31], [14.5, 32]], sail);
  b.poly([[21, 16], [28, 31], [14.5, 32], [18, 25]], mix(sail, shade, 0.55));
  b.poly([[12, 5], [12, 32], [2, 31]], i === 0 ? C.red : sail);
  b.poly([[12, 20], [12, 32], [5, 31]], i === 0 ? R.red[1] : mix(sail, shade, 0.55));
  if (i === 1) {
    b.poly([[16.5, 6], [20.5, 15], [14.5, 15], [14.5, 6]], C.cyan);
    b.poly([[22.6, 19], [25, 24], [14.5, 24], [14.5, 19]], C.cyan);
  }
  b.hline(13, 33, 15, R.wood[2]);
  b.poly([[0, 35], [30, 34], [25, 42], [5, 42]], i === 0 ? R.slate[1] : R.teal[2]);
  b.hline(1, 35, 28, C.paper);
  b.hline(6, 41, 19, i === 0 ? R.slate[0] : R.teal[1]);
  b.rect(8, 32, 5, 3, R.wood[2]);
  ripples(b, 3, 27, 11 + i);
  return b;
};

const barge = (): Bitmap => {
  const b = new Bitmap(98, 25);
  const rust = R.leafRust;
  for (const [x, w, h, c] of [[4, 28, 9, R.sand], [30, 26, 11, R.steel], [58, 30, 8, R.sand]] as const) {
    b.poly([[x, 14], [x + w * 0.38, 14 - h], [x + w * 0.56, 14 - h], [x + w, 14]], c[2]);
    b.poly([[x, 14], [x + w * 0.38, 14 - h], [x + w * 0.46, 14 - h], [x + w * 0.4, 14]], c[3]);
    b.poly([[x + w * 0.56, 14 - h], [x + w, 14], [x + w * 0.72, 14]], c[1]);
  }
  b.poly([[0, 13], [98, 13], [94, 23], [5, 23]], rust[1]);
  b.rect(1, 13, 96, 3, rust[2]);
  b.hline(0, 13, 98, rust[4]);
  for (let x = 10; x < 94; x += 12) b.vline(x, 16, 7, rust[0]);
  for (const x of [18, 54, 78]) b.rect(x, 17, 5, 3, mix(rust[1], C.taxi, 0.22));
  b.hline(6, 22, 87, rust[0]);
  b.rect(90, 6, 2, 7, R.slate[1]);
  b.rect(89, 4, 4, 2, C.red, MAT.glow);
  ripples(b, 5, 94, 13);
  return b;
};

const buoy = (): Bitmap => {
  const b = new Bitmap(13, 22);
  b.rect(5, 0, 3, 3, C.taxi, MAT.glow);
  b.px(5, 0, C.paper, MAT.glow);
  b.line(4, 3, 2, 11, R.red[1]);
  b.line(8, 3, 10, 11, R.red[1]);
  b.hline(3, 7, 7, R.red[1]);
  b.line(4, 10, 8, 5, R.red[1]);
  b.rect(1, 11, 11, 6, C.red);
  b.rect(1, 11, 3, 6, R.red[3]);
  b.rect(9, 11, 3, 6, R.red[1]);
  b.hline(1, 14, 11, C.paper);
  b.poly([[0, 17], [13, 17], [10, 20], [3, 20]], R.red[0]);
  ripples(b, 0, 13, 15);
  return b;
};

// -------------------------------------------------------------------------------------------------- sky

/**
 * Clouds use exactly three colours, `C.paper` on top, `C.cream` in the body and `C.lavender` underneath, so
 * the renderer can recolour them for any hour.
 */
const cloud = (w: number, h: number, seed: number, puffs: readonly Puff[]): Bitmap => {
  const b = new Bitmap(w, h);
  const rng = new Rng(seed);
  const keel = h < 18 ? 1 : h < 28 ? 2 : 3;
  const floor = h - keel;
  const clip: Skip = (_x, y) => y >= floor;
  for (const [x, y, r] of puffs) {
    const low = y / h;
    blob(b, x, y, r, r * 0.94, C.lavender, clip);
    // Two or three small billows on the shoulder of each big one.
    const bumps = r > 6 ? 3 : 1;
    for (let i = 0; i < bumps; i++) {
      const a = -2.75 + (i + rng.range(0.1, 0.9)) * (2.4 / bumps);
      const q = r * rng.range(0.26, 0.38);
      blob(b, x + Math.cos(a) * (r - q * 0.55), y + Math.sin(a) * (r - q * 0.55) * 0.94, q, q, C.cream, clip);
    }
    blob(b, x - r * 0.1, y - r * 0.13, r * 0.9, r * 0.84, C.cream, clip);
    const lit = 0.76 - low * 0.3 - (x / w) * 0.12;
    if (lit * r < 1.6) continue;
    blob(b, x - r * 0.2, y - r * 0.27, r * lit, r * lit * 0.86, C.paper, clip);
    blob(b, x + r * 0.2, y - r * 0.42, r * lit * 0.5, r * lit * 0.42, C.paper, clip);
  }
  // The belly: light hangs down into the shade in billows of uneven width.
  for (let a = 0; a < w; ) {
    const len = Math.round(clamp(w * rng.range(0.09, 0.2), 7, 26));
    for (let x = a; x < Math.min(w, a + len); x++) {
      const u = ((x + 0.5 - a) / len) * 2 - 1;
      const ends = Math.min(1, Math.min(x, w - x) / (w * 0.14) + 0.25);
      const top = floor - (h * 0.05 + h * 0.17 * (1 - Math.sqrt(1 - u * u))) * ends - 1;
      for (let y = Math.floor(top); y < floor; y++) if (b.mat(x, y) !== 0) b.px(x, y, C.lavender);
      for (let y = Math.floor(top - h * 0.1); y < top; y++) if (b.get(x, y) === C.paper) b.px(x, y, C.cream);
    }
    a += len;
  }
  let l = 0;
  while (l < w - 1 && b.mat(l, floor - 1) === 0) l++;
  let r = w - 1;
  while (r > l && b.mat(r, floor - 1) === 0) r--;
  const span = r - l;
  b.hline(l + 1, floor - 1, span - 1, C.lavender);
  for (const [k, from, to] of [[0, 0.03, 0.96], [1, 0.1, 0.86], [2, 0.24, 0.64]] as const) {
    if (k < keel) b.hline(l + Math.round(span * from) + 1, floor + k, Math.round(span * (to - from)), C.lavender);
  }
  for (let y = 0; y < floor; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (b.get(x, y) !== C.lavender || b.get(x - 1, y) === C.lavender) continue;
      let n = 1;
      while (b.get(x + n, y) === C.lavender) n++;
      if (n < 4 && b.mat(x - 1, y) !== 0 && b.mat(x + n, y) !== 0) b.hline(x, y, n, C.cream);
    }
  }
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) if (b.mat(x, y) === 0 && b.mat(x - 1, y) !== 0 && b.mat(x + 1, y) !== 0 && b.mat(x, y - 1) !== 0) b.px(x, y, b.get(x, y - 1));
  }
  tidy(b, 7);
  return b.trimmed().bmp;
};

const CLOUDS: readonly (readonly [w: number, h: number, puffs: readonly Puff[]])[] = [
  [26, 10, [[12, 5, 5], [18, 7, 4], [6, 7, 4], [22, 8, 3], [13, 8, 4]]],
  [38, 14, [[14, 7, 7], [23, 6, 5.5], [7, 10, 5], [30, 10, 5], [18, 10, 6], [34, 12, 3]]],
  [52, 17, [[30, 8, 8], [19, 9, 7], [9, 13, 5], [40, 12, 6], [26, 13, 7], [46, 14, 4], [15, 14, 5], [35, 14, 5]]],
  [64, 22, [[24, 10, 10], [38, 9, 8], [12, 16, 7], [50, 14, 7], [31, 15, 9], [58, 18, 5], [20, 18, 6], [42, 18, 7], [6, 19, 4]]],
  [78, 24, [[46, 11, 11], [31, 13, 10], [60, 15, 9], [18, 18, 7], [39, 18, 10], [70, 19, 6], [52, 19, 8], [27, 20, 6], [9, 21, 4]]],
  [92, 30, [[34, 13, 13], [52, 12, 11], [18, 21, 9], [68, 18, 10], [43, 20, 12], [80, 23, 8], [58, 23, 9], [29, 24, 8], [8, 26, 5], [71, 26, 6]]],
  [104, 30, [[62, 12, 12], [44, 14, 11], [78, 17, 10], [28, 19, 9], [54, 20, 12], [92, 23, 7], [15, 24, 7], [70, 23, 9], [38, 24, 8], [84, 26, 6], [6, 27, 4]]],
  [120, 38, [[48, 16, 16], [70, 15, 14], [28, 24, 12], [90, 22, 13], [59, 25, 15], [14, 31, 8], [106, 30, 9], [78, 29, 11], [40, 31, 10], [98, 33, 7], [24, 33, 7], [114, 34, 5]]],
  [134, 40, [[82, 16, 16], [60, 17, 14], [104, 22, 13], [40, 24, 13], [71, 26, 15], [22, 30, 9], [120, 30, 9], [92, 30, 12], [52, 32, 10], [11, 34, 6], [34, 34, 8], [108, 34, 8], [128, 36, 5]]],
  [150, 46, [[60, 18, 18], [86, 16, 15], [38, 27, 14], [108, 26, 15], [73, 29, 18], [20, 35, 10], [128, 34, 11], [96, 34, 13], [50, 36, 12], [116, 39, 9], [32, 40, 8], [10, 41, 5], [142, 41, 6], [80, 40, 9]]],
];

/** Streaks: a cream bar with a lit upper lip and a lavender keel, all with stepped ends. */
const cloudlet = (w: number, h: number, bars: readonly (readonly [x: number, y: number, w: number])[]): Bitmap => {
  const b = new Bitmap(w, h);
  bars.forEach(([x, y, len], i) => b.hline(x, y, len, i === 0 ? C.paper : i === bars.length - 1 ? C.lavender : C.cream));
  return b;
};

const hotAir = (stripes: readonly (readonly [number, number, number])[], band: number): Bitmap => {
  const b = new Bitmap(32, 46);
  const cx = 15.5;
  const half = (y: number): number => {
    if (y < 17) return 15.5 * Math.sqrt(Math.max(0, 1 - ((y + 0.5 - 16) / 16.4) ** 2));
    return 15.5 * Math.cos(((y - 17) / 16) * 1.24) ** 0.9;
  };
  for (let y = 0; y < 33; y++) {
    const hw = half(y);
    for (let x = Math.ceil(cx - hw - 0.5); x + 0.5 < cx + hw; x++) {
      const u = clamp((x + 0.5 - cx) / hw, -1, 1);
      const k = Math.floor((Math.asin(u) / Math.PI + 0.5) * 8.999);
      const c = stripes[k % stripes.length]!;
      const tone = u < -0.42 && y < 24 ? 1 : u > 0.36 + (y > 22 ? -0.3 : 0) ? 2 : 0;
      b.px(x, y, y > 14 && y < 18 ? mix(band, tone === 2 ? C.navy : C.paper, tone === 2 ? 0.3 : tone === 1 ? 0.3 : 0) : c[tone]!);
    }
  }
  b.hline(12, 33, 7, R.wood[1]);
  b.line(12, 34, 13, 39, R.wood[1]);
  b.line(18, 34, 17, 39, R.wood[1]);
  b.rect(14, 35, 3, 2, C.taxi, MAT.glow);
  b.rect(12, 39, 7, 6, R.wood[2]);
  b.hline(12, 39, 7, R.wood[4]);
  b.rect(17, 40, 2, 5, R.wood[1]);
  b.hline(12, 42, 7, R.wood[1]);
  b.px(14, 38, R.peach[2]);
  b.px(16, 38, R.brown[1]);
  return b;
};

const stripe = (c: number): readonly [number, number, number] => [c, mix(c, C.paper, 0.3), mix(c, C.navy, 0.28)];

const blimp = (): Bitmap => {
  const b = new Bitmap(70, 30);
  // Tail fins.
  b.poly([[2, 1], [9, 1], [17, 9], [8, 12]], C.red);
  b.poly([[2, 21], [9, 21], [17, 14], [8, 11]], R.red[1]);
  b.poly([[0, 9], [7, 9], [12, 11], [7, 13], [0, 13]], R.red[3]);
  for (let y = 0; y < 23; y++) {
    for (let x = 4; x < 70; x++) {
      const u = (x + 0.5 - 37) / 32.5;
      const v = (y + 0.5 - 11.5) / 11;
      const k = u < 0 ? Math.abs(u) ** 1.75 : Math.abs(u) ** 2.2;
      if (k + v * v > 1) continue;
      b.px(x, y, v < -0.62 ? C.paper : v < 0.45 ? C.cream : v < 0.74 ? mix(C.cream, C.lavender, 0.62) : C.lavender);
    }
  }
  b.hline(16, 4, 40, C.red);
  b.hline(16, 18, 40, C.red);
  const text = 'RIDE ON!';
  paintText(b, 37 - Math.floor(textWidth(BIG, text) / 2), 8, text, C.navy, BIG);
  b.rect(30, 22, 15, 5, R.slate[1]);
  b.hline(30, 22, 15, R.slate[2]);
  b.rect(41, 23, 3, 2, C.sky);
  b.rect(32, 24, 7, 1, C.taxi, MAT.glow);
  b.hline(31, 27, 12, R.slate[0]);
  b.px(68, 11, C.paper, MAT.glow);
  b.px(5, 0, C.red, MAT.glow);
  return b;
};

const jet = (): Bitmap => {
  const b = new Bitmap(24, 9);
  b.art(0, 0, [
    'rr......................',
    'rrr.....................',
    '.rrr....................',
    '.wwwwwwwwwwwwwwwwww.....',
    'wwwkwkwkwkwkwkwkwwkkw...',
    '.llllllllllllllllllllw..',
    '...llllddddllllllll.....',
    '......ddddll............',
    '.....ddd................',
  ], { r: C.red, w: C.paper, k: C.slate, l: C.lavender, d: C.slate });
  b.px(0, 0, C.paper, MAT.glow);
  b.px(5, 8, C.red, MAT.glow);
  b.px(21, 5, C.paper, MAT.glow);
  return b;
};

const helicopter = (frame: number): Bitmap => {
  const b = new Bitmap(28, 14);
  b.art(0, 2, [
    '................k...........',
    's...............k...........',
    'ks..........rrrrrrrr........',
    'kss........rrrrrwggggg......',
    '.rrrrrrrrrrrrrrrwgggggg.....',
    '..RRRRRRRRRRwwwwwwggggww....',
    '...........RRRRRRRRRRRR.....',
    '.............RRRRRRRR.......',
    '..............k....k........',
    '...........kkkkkkkkkkkk.....',
  ], { r: C.red, R: R.red[1], w: C.cream, g: C.sky, k: R.slate[1], s: C.slate });
  if (frame === 0) {
    b.hline(3, 1, 25, R.slate[1]);
    b.vline(1, 2, 5, C.lavender);
  } else {
    b.hline(9, 1, 14, R.slate[1]);
    b.hline(5, 1, 3, C.lavender);
    b.hline(24, 1, 3, C.lavender);
    b.hline(0, 4, 3, C.lavender);
  }
  b.px(2, 7, C.red, MAT.glow);
  return b;
};

const bannerPlane = (): Bitmap => {
  const b = new Bitmap(24, 11);
  b.art(0, 0, [
    'tt.........yyyyyyy......',
    'ttt..........k..k.......',
    '.ttt........kggk........',
    '.yyyyyyyyyyyyggyyyyy..k.',
    'yyyyyyyyyyyyyyyyyyyyyyk.',
    '.oooocccccccccccccooorrk',
    '...oooooooooooooooooo.k.',
    '........yyyyyyyyy.....k.',
    '...........k....k.......',
    '..........kk...kk.......',
  ], { t: C.red, y: C.taxi, o: R.taxi[1], c: C.cream, g: C.sky, k: R.slate[1], r: C.red });
  b.px(0, 5, C.paper);
  return b;
};

const gulls = (frame: number): Bitmap => {
  const b = new Bitmap(21, 11);
  const c = mix(C.slate, C.navy, 0.25);
  for (const [x, y, k] of [[17, 5, 0], [12, 3, 0], [12, 7, 1], [7, 1, 0], [6, 9, 0], [1, 0, 1]] as const) {
    b.art(x, y, (k + frame) % 2 === 0 ? ['#..#', '.##.'] : ['.##.', '#..#'], { '#': c });
  }
  return b;
};

const skyKite = (a: number, c: number, tail: readonly number[]): Bitmap => {
  const b = new Bitmap(17, 32);
  b.poly([[8.5, 0], [17, 8.5], [8.5, 20], [0, 8.5]], a);
  b.poly([[8.5, 0], [8.5, 8.5], [0, 8.5]], mix(a, C.paper, 0.32));
  b.poly([[8.5, 8.5], [17, 8.5], [8.5, 20]], c);
  b.poly([[0, 8.5], [8.5, 8.5], [8.5, 20]], mix(c, C.paper, 0.3));
  b.vline(8, 1, 18, mix(a, C.navy, 0.35));
  b.hline(1, 8, 15, mix(a, C.navy, 0.35));
  let x = 8;
  tail.forEach((t, i) => {
    const y = 21 + i * 3;
    b.px(x, y - 1, C.cream);
    b.hline(x - 1, y, 3, t);
    b.px(x, y + 1, C.cream);
    x += i % 2 === 0 ? -2 : 1;
  });
  return b;
};

// ------------------------------------------------------------------------------------- below the street

/** Pushes finished art under the road: everything except the lights leans into the dark. */
const buried = (b: Bitmap, t = 0.36): Bitmap => {
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      const c = b.get(x, y);
      if (c >= 0 && b.mat(x, y) === MAT.solid) b.px(x, y, mix(c, DEEP, t));
    }
  }
  return b;
};

/** Paints on a wide canvas and folds the overhang back in, so shapes can cross the seam. */
const seamless = (w: number, h: number, paint: (b: Bitmap, ox: number, oy: number) => void, foldY = false): Bitmap => {
  const m = 24;
  const big = new Bitmap(w + m * 2, h + (foldY ? m * 2 : 0));
  const oy = foldY ? m : 0;
  paint(big, m, oy);
  const out = new Bitmap(w, h);
  const copy = (x: number, y: number): void => {
    const c = big.get(x, y);
    if (c >= 0) out.px((x - m + w * 2) % w, (y - oy + h * 2) % h, c, big.mat(x, y));
  };
  for (let y = 0; y < big.h; y++) for (let x = 0; x < big.w; x++) if (x >= m && x < m + w && y >= oy && y < oy + h) copy(x, y);
  for (let y = 0; y < big.h; y++) for (let x = 0; x < big.w; x++) if (!(x >= m && x < m + w && y >= oy && y < oy + h)) copy(x, y);
  return out;
};

const underBrick = (): Bitmap => {
  const b = new Bitmap(48, 20);
  const base = mix(C.brick, DEEP, 0.56);
  const mortar = mix(C.brick, DEEP, 0.7);
  const lit = mix(C.brick, DEEP, 0.47);
  b.rect(0, 0, 48, 20, base);
  const rng = new Rng(201);
  for (let j = 0; j < 5; j++) {
    const off = j % 2 === 0 ? 0 : 4;
    for (let i = 0; i < 6; i++) {
      const x = i * 8 + off;
      const r = rng.next();
      const put = (dx: number, y: number, c: number): void => b.px((x + dx) % 48, y, c);
      if (r < 0.2) for (let k = 0; k < 7; k++) for (let y = 0; y < 3; y++) put(k, j * 4 + y, lit);
      else if (r > 0.86) for (let k = 0; k < 7; k++) for (let y = 0; y < 3; y++) put(k, j * 4 + y, mix(base, mortar, 0.6));
      if (r < 0.72) {
        for (let k = 0; k < 8; k++) put(k, j * 4 + 3, mortar);
        for (let y = 0; y < 3; y++) put(7, j * 4 + y, mortar);
      }
    }
  }
  b.hline(0, 0, 48, lit);
  return b;
};

const underStone = (): Bitmap => {
  const b = new Bitmap(48, 20);
  const s = [mix(STONE.dark, DEEP, 0.72), mix(STONE.dark, DEEP, 0.58), mix(STONE.mid, DEEP, 0.62), mix(STONE.light, DEEP, 0.62)] as const;
  b.rect(0, 0, 48, 20, s[0]);
  for (const [x, y, w, h, k] of [[0, 0, 15, 9, 1], [16, 0, 11, 9, 2], [28, 0, 19, 9, 1], [6, 10, 18, 9, 2], [25, 10, 12, 9, 1], [38, 10, 15, 9, 1]] as const) {
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        if ((i === 0 || i === w - 1) && (j === 0 || j === h - 1)) continue;
        const c = j === 0 || (i === 0 && j < h - 2) ? s[k + 1]! : j === h - 1 ? mix(s[0], s[1], 0.5) : s[k]!;
        b.px((x + i) % 48, y + j, c);
      }
    }
  }
  for (const [x, y, w] of [[4, 4, 5], [19, 5, 4], [34, 3, 7], [11, 14, 6], [28, 15, 4], [42, 13, 5]] as const) b.hline(x, y, w, s[0]);
  return b;
};

const EARTH = ramp(0x7a4f3c);

const underSoil = (): Bitmap => {
  const base = mix(EARTH[2], DEEP, 0.52);
  const dark = mix(EARTH[2], DEEP, 0.66);
  const lit = mix(EARTH[2], DEEP, 0.4);
  const stone = [mix(STONE.dark, EARTH[0], 0.72), mix(STONE.mid, EARTH[0], 0.7), mix(STONE.light, EARTH[0], 0.66)] as const;
  return seamless(64, 32, (b, ox, oy) => {
    b.rect(ox, oy, 64, 32, base);
    // Slow bands of darker earth.
    for (let x = -24; x < 88; x++) {
      const w = Math.sin((x / 64) * TAU) * 2.4 + Math.sin((x / 32) * TAU + 1) * 1.2;
      for (let k = 0; k < 4; k++) b.px(ox + x, oy + Math.round(20 + w) + k, dark);
      b.px(ox + x, oy + Math.round(6 + w * 0.8), x % 16 < 11 ? dark : base);
    }
    for (const [x, y, rx, ry] of [[9, 12, 4, 2.6], [47, 15, 5, 3], [58, 4, 2.2, 1.6], [26, 27, 3.2, 2.1], [3, 27, 2, 1.4]] as const) {
      b.oval(ox + x, oy + y + 0.6, rx + 0.8, ry + 0.8, dark);
      b.oval(ox + x, oy + y, rx, ry, stone[0]);
      b.oval(ox + x - 0.6, oy + y - 0.7, rx * 0.72, ry * 0.62, stone[1]);
      if (rx > 3) b.hline(ox + x - 2, oy + Math.round(y - ry * 0.7), 2, stone[2]);
    }
    for (const [x, y] of [[16, 5], [40, 4], [54, 24], [13, 21], [31, 18], [62, 13], [26, 14], [46, 28], [7, 3], [35, 30]] as const) b.rect(ox + x, oy + y, 2, 1, lit);
  }, true);
};

const underRoots = (): Bitmap =>
  seamless(48, 26, (b, ox) => {
    const base = mix(EARTH[2], DEEP, 0.52);
    const dark = mix(EARTH[2], DEEP, 0.68);
    const root: Wood = [mix(0x9a6a45, DEEP, 0.62), mix(0x9a6a45, DEEP, 0.42), mix(R.sand[2], DEEP, 0.46)];
    for (let x = -24; x < 72; x++) {
      const d = Math.round(8 + Math.sin((x / 48) * TAU) * 2 + Math.sin((x / 16) * TAU + 0.8) * 1.6 + Math.sin((x / 12) * TAU) * 0.8);
      b.vline(ox + x, 0, d, base);
      b.vline(ox + x, d - 2, 2, dark);
    }
    for (const [x, y] of [[6, 3], [19, 2], [31, 4], [42, 2]] as const) b.rect(ox + x, y, 3, 1, mix(EARTH[2], DEEP, 0.4));
    bough(b, [ox + 10, 0], [ox + 7, 12], [ox + 14, 25], 4, 1, root);
    bough(b, [ox + 9, 8], [ox + 2, 13], [ox + 1, 21], 2, 1, root);
    bough(b, [ox + 11, 13], [ox + 18, 15], [ox + 20, 20], 2, 1, root);
    bough(b, [ox + 30, 0], [ox + 34, 10], [ox + 29, 21], 3, 1, root);
    bough(b, [ox + 32, 9], [ox + 39, 12], [ox + 41, 19], 2, 1, root);
    bough(b, [ox + 44, 0], [ox + 46, 8], [ox + 50, 15], 2, 1, root);
    bough(b, [ox + 22, 4], [ox + 24, 10], [ox + 23, 16], 1, 1, root);
  });

const underConcrete = (): Bitmap => {
  const b = new Bitmap(48, 20);
  const base = mix(C.slate, DEEP, 0.62);
  const dark = mix(C.slate, DEEP, 0.75);
  const lit = mix(C.slate, DEEP, 0.52);
  b.rect(0, 0, 48, 20, base);
  b.hline(0, 0, 48, lit);
  b.hline(0, 10, 48, dark);
  b.hline(0, 11, 48, mix(base, lit, 0.5));
  b.vline(23, 0, 20, dark);
  for (const [x, y] of [[6, 5], [17, 5], [30, 5], [41, 5], [6, 15], [17, 15], [30, 15], [41, 15]] as const) {
    b.rect(x, y, 2, 2, dark);
    b.px(x + 1, y + 1, lit);
  }
  for (const [x, y, h] of [[12, 1, 6], [13, 1, 3], [36, 11, 7], [37, 11, 4], [45, 1, 4]] as const) b.vline(x, y, h, mix(base, dark, 0.55));
  return b;
};

const METAL = mix(0x5e8b8a, C.lavender, 0.2);
/** The seven rows across a round pipe, from its lit top edge to its shaded underside. */
const PIPE: readonly number[] = [
  mix(METAL, DEEP, 0.36),
  mix(METAL, C.cream, 0.05),
  ...[0.3, 0.42, 0.5, 0.62, 0.76].map((t) => mix(METAL, DEEP, t)),
];

const pipeH = (): Bitmap => {
  const b = new Bitmap(32, 7);
  PIPE.forEach((c, y) => b.hline(0, y, 32, mix(c, DEEP, 0.14)));
  b.vline(21, 2, 4, PIPE[5]!);
  b.vline(22, 4, 2, mix(C.brick, DEEP, 0.4));
  b.hline(5, 1, 4, PIPE[2]!);
  return b;
};

const pipeV = (): Bitmap => {
  const b = new Bitmap(7, 32);
  PIPE.forEach((c, x) => b.vline(x, 0, 32, mix(c, DEEP, 0.14)));
  b.hline(2, 12, 4, PIPE[5]!);
  b.vline(1, 22, 4, PIPE[2]!);
  return b;
};

const pipeJoint = (): Bitmap => {
  const b = new Bitmap(8, 11);
  [1, 0, 1, 2, 2, 3, 3, 4, 4, 5, 6].forEach((k, y) => {
    b.hline(0, y, 8, PIPE[k]!);
    b.px(0, y, PIPE[Math.max(0, k - 1)]!);
    b.px(3, y, PIPE[Math.min(6, k + 2)]!);
    b.px(4, y, PIPE[Math.max(0, k - 1)]!);
    b.px(7, y, PIPE[Math.min(6, k + 1)]!);
  });
  for (const x of [1, 5]) for (const y of [2, 7]) b.rect(x, y, 2, 1, PIPE[y === 2 ? 5 : 1]!);
  return b;
};

const pipeValve = (): Bitmap => {
  const b = new Bitmap(17, 22);
  b.blit(pipeJoint(), 4, 11);
  b.rect(7, 8, 3, 5, PIPE[2]!);
  b.vline(9, 8, 5, PIPE[5]!);
  const red = R.red;
  b.oval(8.5, 5.5, 8.5, 5.5, red[1]);
  b.oval(8.5, 5, 8, 4.6, red[2]);
  b.oval(8.5, 5.5, 5.6, 2.8, DEEP);
  b.hline(3, 5, 11, red[2]);
  b.vline(8, 2, 7, red[2]);
  b.rect(7, 4, 3, 3, red[3]);
  b.hline(4, 1, 5, red[3]);
  return buried(b, 0.2);
};

const cableBundle = (): Bitmap => {
  const b = new Bitmap(32, 5);
  for (let x = 0; x < 32; x++) {
    const sag = Math.round(0.5 - 0.5 * Math.cos((x / 32) * TAU));
    [R.slate[3], C.red, R.teal[3], R.slate[1]].forEach((c, y) => b.px(x, y + sag, c));
  }
  for (const x of [0, 31]) b.vline(x, 0, 5, R.lavender[2]);
  b.vline(1, 0, 5, R.lavender[0]);
  return buried(b, 0.42);
};

const underLadder = (): Bitmap => {
  const b = new Bitmap(10, 32);
  for (let y = 3; y < 32; y += 8) {
    b.rect(2, y, 6, 2, R.steel[2]);
    b.hline(2, y + 1, 6, R.steel[1]);
  }
  for (const x of [0, 8]) {
    b.vline(x, 0, 32, R.steel[3]);
    b.vline(x + 1, 0, 32, R.steel[1]);
  }
  return buried(b, 0.42);
};

// --------------------------------------------------------------------------------- finds under the street

const find = (rows: readonly string[], key: Readonly<Record<string, number>>, t = 0.24): Bitmap =>
  buried(new Bitmap(Math.max(...rows.map((r) => r.length)), rows.length).art(0, 0, rows, key), t);

const BONEKEY = { L: C.paper, b: C.cream, m: mix(C.cream, C.lavender, 0.55), d: mix(C.lavender, C.navy, 0.35), k: C.navy };

const findBone = (): Bitmap => find([
  '..bL..........bL...',
  '.bLLb........bLLb..',
  '.bLLbb......bbLLb..',
  '..bLLLLLLLLLLLLb...',
  '..mbbbbbbbbbbbbm...',
  '.mbbmmddddddmmbbm..',
  '.mbbm........mbbm..',
  '..mm..........mm...',
], BONEKEY);

const findSkull = (): Bitmap => find([
  '........LLLLLLLLL..........',
  '.....LLLLbbbbbbbLLLL.......',
  '...LLbbbbbbbbbbbbbbLLLL....',
  '..LbbddbbbbddddbbbbbbbLLL..',
  '..LbdkkdbbdkkkkdbbbbbbbbbL.',
  '..LbdkkdbbdkLkkdbbbbbdkbbb.',
  '..bbbddbbbdkkkkdbbbbbbbbbm.',
  '..mbbbbbbbbddddbbbbbbbbbbm.',
  '...mbbbbbbbbbbbbbbbbbbbbm..',
  '...mbbmmbbbbmmdLdLdLdLdL...',
  '....mbm.dbbbd..L.L.L.L.L...',
  '....mbbm.dbbbd.............',
  '.....mbbmmmbbbd..L.L.L.L...',
  '......mbbbbbbbbbbbbbbbbbb..',
  '.......mmbbbbbbbbbbbbbbm...',
  '.........mmmmmmmmmmmmmm....',
], BONEKEY);

const findChest = (): Bitmap => find([
  '...wwwwwwwwwwwwwww....',
  '..wWWWgWWWWWWWgWWWw...',
  '.wWWWWgWWWWWWWgWWWWw..',
  '.wwwwwgwwwwwwwgwwwww..',
  '.dddddddddddddddddddd.',
  '..tT.TtT.TTt.tTTt.Tt..',
  '.gTTTtTTTTTtTTTTtTTTg.',
  '.gggggggyyygggggggggg.',
  '.wWWWWgWykyWWWgWWWWWd.',
  '.wWWWWgWyyyWWWgWWWWWd.',
  '.wwwwwgwwwwwwwgwwwwwd.',
  '.wWWWWgWWWWWWWgWWWWWd.',
  '.wWWWWgWWWWWWWgWWWWWd.',
  '.dddddddddddddddddddd.',
], { w: R.wood[1], W: R.wood[2], d: R.wood[0], g: R.taxi[1], y: C.taxi, k: C.navy, t: C.paper, T: C.taxi }, 0.2);

const findBottle = (): Bitmap => find([
  '.ww...',
  '.WW...',
  '.gG...',
  '.lG...',
  '.lG...',
  '.lGG..',
  'lgGGG.',
  'lppGGd',
  'lpqpGd',
  'lppqGd',
  'lpqpGd',
  'lgppGd',
  'lgGGGd',
  'lgGGGd',
  '.ddddd',
], { w: R.sand[3], W: R.sand[1], g: C.mint, l: R.mint[3], G: C.park, d: R.park[1], p: C.paper, q: R.sand[1] }, 0.2);

const findBoot = (): Bitmap => find([
  '..bbbbbbb......',
  '..bLLbbbd......',
  '...bLbbbd......',
  '...bLbbbd......',
  '...bLlbbd......',
  '...bLbbbd......',
  '...bLlbbbb.....',
  '..bbLbbbbbbbb..',
  '..bLLlbbbbbbbb.',
  '..bLbbbbbbbbbbd',
  '..bbbbbbbbbbbbd',
  '..sssssssssssss',
  '..ddd...ddddddd',
], { b: R.wood[2], L: R.wood[3], l: C.cream, d: R.wood[0], s: R.wood[1] }, 0.2);

const findFossil = (): Bitmap => {
  const b = new Bitmap(26, 23);
  const [deep, dark, mid, high, light] = R.sand;
  const lip = (a: number, k: number): number => 13.4 * 0.57 ** (k + a / TAU);
  for (let y = 0; y < 23; y++) {
    for (let x = 0; x < 26; x++) {
      const dx = x + 0.5 - 11.6;
      const dy = y + 0.5 - 12.4;
      const d = Math.hypot(dx, dy);
      const a = (Math.atan2(-dy, dx) + TAU) % TAU;
      if (d > lip(a, 0)) continue;
      const k = d > lip(a, 1) ? 0 : d > lip(a, 2) ? 1 : d > lip(a, 3) ? 2 : 3;
      const across = (lip(a, k) - d) / (lip(a, k) - lip(a, k + 1));
      const line = Math.min(Math.abs(d - lip(a, 1)), a < 3.6 ? Math.abs(d - lip(a, 2)) : 9);
      const ribs = k === 0 ? 17 : 9;
      const rib = ((a / TAU) * ribs + across * 0.5 + 0.1) % 1 < 0.36;
      const sunny = dx * 0.6 + dy < 1;
      let c: number = sunny ? high : mid;
      if (across < 0.4 && sunny && k === 0) c = light;
      if (rib && k === 0 && across < 0.78) c = sunny ? mid : dark;
      if (line < 0.56) c = deep;
      if (d < 1.3) c = dark;
      b.px(x, y, c);
    }
  }
  // The open mouth of the shell.
  b.vline(24, 11, 2, dark);
  tidy(b, 2);
  return buried(b, 0.2);
};

// ------------------------------------------------------------------------------------------------ subway

const GLAZE = mix(C.paper, C.lavender, 0.42);
const TILE = [mix(GLAZE, DEEP, 0.52), mix(GLAZE, DEEP, 0.41), mix(C.paper, DEEP, 0.3)] as const;

const subwayWall = (): Bitmap => {
  const b = new Bitmap(64, 48);
  const joint = mix(GLAZE, DEEP, 0.51);
  b.rect(0, 0, 64, 48, TILE[1]);
  for (let y = 0; y < 48; y += 4) {
    const off = (y / 4) % 2 === 0 ? 0 : 4;
    for (let x = 0; x < 64; x += 8) {
      const h = ((x * 7 + y * 13) >> 2) % 11;
      if (h < 6) {
        b.hline(x + off, y + 3, 7, joint);
        b.vline((x + off + 7) % 64, y, 4, joint);
        if (x + off + 7 >= 64) b.hline(0, y + 3, x + off + 7 - 64, joint);
      }
      if (h === 7) b.hline(x + off, y, Math.min(5, 64 - x - off), TILE[2]);
      if (h === 9) for (let i = 0; i < 7; i++) b.vline((x + off + i) % 64, y, 3, mix(TILE[0], TILE[1], 0.5));
    }
  }
  // Mosaic band: running diamonds between two rails.
  const teal = mix(R.teal[2], DEEP, 0.24);
  const deepTeal = mix(R.teal[2], DEEP, 0.52);
  const gold = mix(C.taxi, DEEP, 0.24);
  const clay = mix(C.terracotta, DEEP, 0.24);
  b.rect(0, 9, 64, 12, deepTeal);
  b.hline(0, 9, 64, gold);
  b.hline(0, 20, 64, gold);
  for (let x = 0; x < 64; x++) {
    for (let y = 11; y < 19; y++) {
      const i = x % 16;
      const d = Math.abs(i - 7.5) + Math.abs(y - 14.5);
      if (d < 2) b.px(x, y, gold);
      else if (d < 4) b.px(x, y, clay);
      else if (d < 5) b.px(x, y, deepTeal);
      else if ((i + y) % 2 === 0) b.px(x, y, teal);
    }
  }
  b.hline(0, 8, 64, TILE[2]);
  b.hline(0, 21, 64, TILE[0]);
  // Skirting and the platform's shade.
  b.rect(0, 42, 64, 6, mix(R.teal[1], DEEP, 0.36));
  b.hline(0, 42, 64, mix(R.teal[2], DEEP, 0.3));
  for (let x = 7; x < 64; x += 8) b.vline(x, 43, 5, mix(R.teal[1], DEEP, 0.6));
  b.hline(0, 0, 64, TILE[0]);
  return b;
};

const SIGNS: readonly (readonly [string, number, number, number])[] = [
  ['HYDE ST', 0x2f6f5e, C.taxi, C.paper],
  ['JUDAH ST', 0x2f5f86, C.sky, C.paper],
  ['HAIGHT ST', 0x5a4270, C.pink, C.paper],
  ['24TH ST', 0x9b3f3a, C.taxi, C.paper],
  ['CHINATOWN', 0x9b3f3a, C.taxi, C.paper],
  ['THE WHARF', 0x3d5a7a, C.sky, C.paper],
];

const subwaySign = (i: number): Bitmap => {
  const [text, field, edge, ink] = SIGNS[i]!;
  const tw = textWidth(TINY, text);
  const w = Math.max(50, tw + 12);
  const h = 15;
  const b = new Bitmap(w, h);
  b.rect(0, 0, w, h, mix(edge, C.navy, 0.35));
  for (let x = 0; x < w; x++) for (const y of [1, h - 2]) b.px(x, y, x % 2 === 0 ? edge : mix(edge, C.paper, 0.3));
  for (let y = 1; y < h - 1; y++) for (const x of [1, w - 2]) b.px(x, y, y % 2 === 0 ? edge : mix(edge, C.paper, 0.3));
  b.rect(3, 3, w - 6, h - 6, field);
  b.frame(2, 2, w - 4, h - 4, mix(field, C.navy, 0.5));
  for (let y = 3; y < h - 3; y++) for (let x = 3; x < w - 3; x++) if ((x * 5 + y * 3) % 7 === 0) b.px(x, y, mix(field, C.paper, 0.1));
  const x0 = Math.floor((w - tw) / 2);
  paintText(b, x0, 5, text, ink, TINY);
  if (x0 > 9) for (const x of [x0 - 6, x0 + tw + 3]) b.art(x, 6, ['.e.', 'eee', '.e.'], { e: edge });
  return buried(b, 0.14);
};

const subwayColumn = (): Bitmap => {
  const b = new Bitmap(12, 52);
  const green = R.teal;
  b.rect(3, 4, 6, 44, green[1]);
  b.vline(3, 4, 44, green[3]);
  b.vline(4, 4, 44, green[2]);
  b.vline(8, 4, 44, green[0]);
  b.rect(0, 0, 12, 3, green[2]);
  b.hline(0, 0, 12, green[3]);
  b.poly([[1, 3], [11, 3], [9, 7], [3, 7]], green[1]);
  b.rect(1, 47, 10, 3, green[2]);
  b.rect(0, 50, 12, 2, green[1]);
  for (let y = 9; y < 46; y += 5) {
    b.px(5, y, green[4]);
    b.px(7, y, green[2]);
  }
  b.rect(3, 38, 6, 5, C.taxi);
  for (let y = 38; y < 43; y++) for (let x = 3; x < 9; x++) if ((x + y) % 4 < 2) b.px(x, y, C.navy);
  return buried(b, 0.24);
};

const subwayLight = (): Bitmap => {
  const b = new Bitmap(20, 6);
  b.rect(0, 0, 20, 2, mix(R.steel[2], DEEP, 0.3));
  b.rect(1, 2, 18, 1, mix(R.steel[1], DEEP, 0.4));
  b.rect(2, 3, 16, 2, C.paper, MAT.glow);
  b.hline(3, 5, 14, mix(C.sky, C.paper, 0.4), MAT.glow);
  return b;
};

/** One silver car seen from its front corner: ribbed flank, three pairs of doors and a lit cab. */
const subwayTrain = (): Bitmap => {
  const b = new Bitmap(184, 44);
  const s = R.lavender;
  const [deep, dark, mid, high, light] = [mix(C.slate, C.navy, 0.62), mix(s[1], C.slate, 0.4), mix(C.lavender, C.cream, 0.1), mix(C.lavender, C.cream, 0.38), C.paper];
  const lit = mix(C.cream, C.taxi, 0.22);
  // Flank.
  b.rect(0, 4, 152, 32, mid);
  b.rect(0, 2, 152, 3, dark);
  b.hline(2, 1, 150, deep);
  b.hline(0, 5, 152, light);
  b.hline(0, 6, 152, high);
  for (const y of [25, 28, 31, 34]) {
    b.hline(0, y, 152, dark);
    b.hline(0, y + 1, 152, high);
  }
  b.rect(0, 22, 152, 2, C.red);
  b.hline(0, 23, 152, R.red[1]);
  const pane = (x: number, w: number, y = 9, h = 11): void => {
    b.rect(x - 1, y - 1, w + 2, h + 2, dark);
    b.rect(x, y, w, h, lit, MAT.glow);
    b.hline(x, y, w, C.paper, MAT.glow);
    b.hline(x, y + h - 1, w, mix(lit, C.terracotta, 0.35), MAT.glow);
  };
  for (const x of [6, 57, 108]) {
    pane(x, 11);
    pane(x + 13, 11);
  }
  for (const x of [35, 86, 137]) {
    b.rect(x - 1, 6, 17, 30, deep);
    for (const d of [0, 8]) {
      b.rect(x + d, 7, 7, 29, high);
      b.vline(x + d, 7, 29, light);
      b.vline(x + d + 6, 7, 29, dark);
      b.rect(x + d + 1, 9, 5, 11, lit, MAT.glow);
      b.hline(x + d + 1, 9, 5, C.paper, MAT.glow);
      b.rect(x + d + 1, 22, 5, 2, C.red);
    }
    b.rect(x + 5, 4, 5, 1, C.red, MAT.glow);
  }
  // Riders: hats, buns, a reader and a hanging arm.
  const skin = [mix(C.peach, C.brick, 0.35), mix(C.peach, C.cream, 0.25), mix(C.brick, C.navy, 0.3)] as const;
  const rider = (x: number, y: number, face: number, coat: number, hair: number, hat = false): void => {
    b.rect(x, y, 4, 4, skin[face]!);
    b.hline(x, y - 1, 4, hair);
    b.hline(x, y, 3, hair);
    if (hat) b.hline(x - 1, y, 6, hair);
    else b.vline(x, y, 3, hair);
    b.px(x + 3, y + 1, C.navy);
    b.rect(x - 1, y + 4, 6, 16 - y, coat);
    b.vline(x + 4, y + 5, 15 - y, mix(coat, C.navy, 0.35));
  };
  rider(9, 13, 0, R.teal[1], C.navy);
  rider(22, 12, 2, R.brick[1], R.wood[0], true);
  rider(60, 12, 1, C.navy, R.taxi[1]);
  rider(71, 14, 0, R.plum[2], R.brown[0]);
  rider(76, 13, 2, R.slate[1], C.navy);
  rider(111, 13, 1, R.red[1], R.brown[0], true);
  rider(124, 12, 0, R.park[1], C.navy);
  // Somebody always has the paper.
  b.rect(65, 16, 4, 3, C.paper);
  b.hline(65, 17, 3, C.lavender);
  // Cab end, turned towards us.
  b.poly([[152, 1], [178, 3], [182, 7], [182, 35], [152, 37]], high);
  b.poly([[152, 1], [178, 3], [180, 5], [152, 4]], light);
  b.vline(152, 3, 34, light);
  b.vline(153, 4, 33, mid);
  b.poly([[179, 4], [182, 7], [182, 35], [179, 35]], dark);
  b.rect(156, 6, 22, 7, C.navy);
  paintText(b, 158, 7, 'NIGHT', C.taxi, TINY, MAT.glow);
  b.rect(155, 14, 8, 10, deep);
  b.rect(156, 15, 6, 8, C.sky, MAT.window + 40);
  b.rect(172, 14, 7, 10, deep);
  b.rect(173, 15, 5, 8, C.sky, MAT.window + 40);
  b.line(156, 19, 160, 15, C.paper);
  b.rect(164, 14, 7, 22, dark);
  b.rect(165, 15, 5, 8, lit, MAT.glow);
  b.rect(165, 24, 5, 11, mid);
  b.rect(173, 26, 5, 4, C.red);
  b.hline(173, 28, 5, C.paper);
  for (const x of [155, 174]) {
    b.rect(x, 33, 4, 3, C.paper, MAT.glow);
    b.hline(x, 32, 4, deep);
  }
  // Underframe and wheels.
  b.rect(0, 36, 152, 3, deep);
  b.poly([[152, 37], [182, 35], [180, 41], [152, 41]], deep);
  b.hline(156, 38, 22, C.red);
  for (const x of [14, 28, 118, 132, 160, 174]) {
    b.oval(x, 40, 4, 4, INK);
    b.oval(x, 40, 2, 2, dark);
  }
  b.rect(46, 38, 26, 4, mix(deep, INK, 0.4));
  b.rect(80, 38, 18, 5, mix(deep, INK, 0.4));
  return buried(b, 0.14);
};

const subwayBench = (): Bitmap => {
  const b = new Bitmap(36, 14);
  b.rect(0, 1, 36, 2, R.wood[3]);
  b.hline(0, 2, 36, R.wood[1]);
  b.rect(0, 7, 36, 2, R.wood[3]);
  b.hline(0, 8, 36, R.wood[1]);
  for (const x of [2, 11, 23, 32]) {
    b.vline(x, 0, 8, R.wood[1]);
    b.vline(x + 1, 0, 8, R.wood[2]);
  }
  for (const x of [3, 31]) {
    b.rect(x, 9, 2, 5, R.wood[1]);
  }
  b.hline(5, 11, 26, R.wood[0]);
  return buried(b, 0.24);
};

const subwayRail = (): Bitmap => {
  const b = new Bitmap(32, 8);
  b.rect(0, 0, 32, 1, R.lavender[4]);
  b.rect(0, 1, 32, 1, R.steel[2]);
  b.rect(0, 2, 32, 1, R.steel[0]);
  for (let x = 2; x < 32; x += 8) {
    b.rect(x, 3, 5, 3, R.brown[1]);
    b.hline(x, 3, 5, R.brown[2]);
    b.px(x + 2, 2, R.steel[3]);
  }
  for (let x = 0; x < 32; x++) {
    const k = [6, 6, 7, 6, 5, 6, 7, 6][x % 8]!;
    b.vline(x, k, 8 - k, x % 3 === 0 ? R.slate[1] : R.asphalt[1]);
  }
  return buried(b, 0.34);
};

// ------------------------------------------------------------------------------- in front of the camera

/** Foreground pieces are three steps of night with a whisper of their own colour. */
const FG = [0x10172c, 0x19223d, 0x2a3657] as const;
const hint = (c: number, t = 0.62): number => mix(c, FG[0], t);

const fgLanterns = (): Bitmap => {
  const b = new Bitmap(122, 32);
  const rope = (x: number): number => Math.round(1 + 9 * (1 - ((x - 61) / 61) ** 2));
  for (let x = 0; x < 122; x++) b.px(x, rope(x), FG[0]);
  const lantern = (cx: number, c: number, tall: boolean): void => {
    const y = rope(cx) + 1;
    const rx = tall ? 5 : 6.5;
    const ry = tall ? 6.5 : 5.5;
    b.vline(cx, y, 2, FG[0]);
    b.rect(cx - 2, y + 2, 5, 1, FG[0]);
    b.oval(cx + 0.5, y + 3 + ry, rx, ry, mix(c, C.navy, 0.3), MAT.glow);
    b.oval(cx, y + 2.6 + ry, rx - 0.8, ry - 0.6, c, MAT.glow);
    b.oval(cx - 0.5, y + 2.8 + ry, rx * 0.5, ry * 0.66, mix(c, C.paper, 0.45), MAT.glow);
    for (let k = 2; k < ry * 2 - 1; k += 3) for (let x = -7; x < 8; x++) if (b.mat(cx + x, y + 3 + k) === MAT.glow && (x + 20) % 2 === 0) b.px(cx + x, y + 3 + k, mix(c, C.navy, 0.22), MAT.glow);
    b.rect(cx - 2, Math.round(y + 3 + ry * 2), 5, 1, FG[0]);
    b.vline(cx, Math.round(y + 4 + ry * 2), 3, hint(C.taxi, 0.3));
  };
  lantern(12, C.red, false);
  lantern(36, C.taxi, true);
  lantern(61, C.red, false);
  lantern(85, C.peach, true);
  lantern(109, C.red, false);
  return b;
};

// ------------------------------------------------------------------------------------------------ atlas

/** Sprite names by group, for scattering. */
export const NATURE: { clouds: readonly string[] } = {
  clouds: CLOUDS.map((_, i) => `cloud-${i}`),
};

export const drawNature = (atlas: Atlas): void => {
  const centred = (name: string, b: Bitmap): void => atlas.add(name, b, Math.floor(b.w / 2), Math.floor(b.h / 2));
  const tile = (name: string, b: Bitmap): void => atlas.add(name, b, 0, 0);
  const hanging = (name: string, b: Bitmap): void => atlas.add(name, b, Math.floor(b.w / 2), 0);
  const afloat = (name: string, b: Bitmap): void => atlas.add(name, b, Math.floor(b.w / 2), b.h - 2);

  // The park.
  atlas.add('tree-small-0', tree(SMALL));
  for (const [name, p] of Object.entries(BUSHES)) atlas.add(name, bush(p));
  atlas.add('flowers-1', flowerStrip(28, 11, 2, [[DAISY, C.paper, C.taxi]]));
  atlas.add('reeds', reeds());
  rocks().forEach((b, i) => atlas.add(`rock-${i}`, b));
  atlas.add('park-bridge', parkBridge());
  atlas.add('park-bench', parkBench());

  // On the water, anchored at the waterline.
  afloat('tugboat', tugboat());
  afloat('sailboat-0', sailboat(0));
  afloat('sailboat-1', sailboat(1));
  afloat('barge', barge());
  afloat('buoy', buoy());

  // Sky.
  CLOUDS.forEach(([w, h, puffs], i) => centred(`cloud-${i}`, cloud(w, h, 401 + i, puffs)));
  centred('cloudlet-0', cloudlet(22, 3, [[4, 0, 9], [0, 1, 20], [8, 2, 14]]));
  centred('cloudlet-1', cloudlet(34, 4, [[9, 0, 12], [2, 1, 26], [0, 2, 31], [12, 3, 22]]));
  centred('cloudlet-2', cloudlet(46, 5, [[12, 0, 14], [4, 1, 33], [0, 2, 40], [9, 3, 37], [20, 4, 18]]));
  centred('cloudlet-3', cloudlet(60, 6, [[20, 0, 16], [8, 1, 38], [3, 2, 50], [0, 3, 56], [13, 4, 47], [28, 5, 22]]));
  centred('balloon-0', hotAir([stripe(C.red), stripe(C.cream), stripe(C.taxi)], C.navy));
  centred('balloon-1', hotAir([stripe(R.teal[2]), stripe(C.cream), stripe(C.pink)], C.taxi));
  centred('blimp', blimp());
  centred('plane', jet());
  centred('helicopter-0', helicopter(0));
  centred('helicopter-1', helicopter(1));
  centred('banner-plane', bannerPlane());
  centred('birds-0', gulls(0));
  centred('birds-1', gulls(1));
  centred('kite-0', skyKite(C.red, C.taxi, [C.taxi, C.red, C.cyan]));

  // Below the street.
  tile('under-brick', underBrick());
  tile('under-stone', underStone());
  tile('under-soil', underSoil());
  tile('under-roots', underRoots());
  tile('under-concrete', underConcrete());
  tile('pipe-h', pipeH());
  tile('pipe-v', pipeV());
  tile('cable-bundle', cableBundle());
  tile('under-ladder', underLadder());
  // Fittings are anchored where the top edge of the pipe runs through them.
  atlas.add('pipe-joint', pipeJoint(), 4, 2);
  atlas.add('pipe-valve', pipeValve(), 8, 13);
  hanging('find-bone', findBone());
  hanging('find-skull', findSkull());
  hanging('find-chest', findChest());
  hanging('find-bottle', findBottle());
  hanging('find-boot', findBoot());
  hanging('find-fossil', findFossil());
  for (const [name, draw] of Object.entries(UNDERGROUND)) hanging(name, draw());
  tile('subway-wall', subwayWall());
  tile('subway-rail', subwayRail());
  SIGNS.forEach((_, i) => hanging(`subway-sign-${i}`, subwaySign(i)));
  hanging('subway-column', subwayColumn());
  hanging('subway-light', subwayLight());
  hanging('subway-train', subwayTrain());
  hanging('subway-bench', subwayBench());

  // In front of the camera.
  hanging('fg-lanterns', fgLanterns());
};

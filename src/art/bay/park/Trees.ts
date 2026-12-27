import { Rng } from '../../../utils/Random.ts';
import type { Atlas } from '../../Atlas.ts';
import { Bitmap } from '../../Bitmap.ts';
import { LEAVES, WOODS, bough, crown, frond, tidy, underCrown, type Cloud, type Point, type Tones, type Wood } from './Brush.ts';

/** Start, bend, end, thickness at both ends, root flare. */
type Limb = readonly [Point, Point, Point, number, number, number?];

export interface Plan {
  readonly w: number;
  readonly h: number;
  readonly seed: number;
  readonly limbs: readonly Limb[];
  readonly clouds: readonly Cloud[];
  /** How far down the crown keeps the sun off the trunk. */
  readonly shade: number;
  readonly leaf?: number;
}

export const grow = (p: Plan, wood: Wood, tones: Tones): Bitmap => {
  const b = new Bitmap(p.w, p.h);
  for (const [p0, p1, p2, w0, w1, flare] of p.limbs) bough(b, p0, p1, p2, w0, w1, wood, flare);
  underCrown(b, p.shade);
  crown(b, p.seed, tones, p.clouds, p.leaf);
  return b;
};

// ------------------------------------------------------------------------------------------------ cypress

/** Bare, bent trunks and over them flat tables of dark green, all of them pushed to one side by the wind from the sea. */
const CYPRESSES: readonly Plan[] = [
  { // the old one, wide as a house
    w: 146, h: 132, seed: 5, shade: 74, leaf: 4,
    limbs: [
      [[56, 132], [54, 108], [64, 76], 11, 8, 6], [[60, 96], [44, 78], [26, 62], 5, 2], [[63, 84], [84, 66], [112, 52], 6, 2], [[64, 80], [66, 56], [78, 28], 6, 2],
      [[88, 64], [104, 58], [128, 60], 3, 1], [[50, 82], [46, 66], [44, 46], 3, 1],
    ],
    clouds: [
      [84, 15, 26, 9], [112, 24, 22, 8], [58, 27, 24, 9], [92, 33, 28, 9], [126, 41, 18, 7], [34, 44, 22, 8], [70, 47, 25, 8], [108, 52, 26, 8], [22, 60, 18, 7], [52, 63, 17, 6], [130, 63, 14, 6], [86, 65, 16, 6],
    ],
  },
  { // tall, with a crown like a flag
    w: 104, h: 150, seed: 9, shade: 86, leaf: 3.9,
    limbs: [
      [[34, 150], [34, 118], [44, 78], 9, 6, 5], [[41, 92], [54, 74], [74, 64], 4, 2], [[44, 80], [46, 54], [58, 24], 6, 2], [[42, 98], [30, 88], [20, 80], 3, 1], [[50, 58], [66, 48], [84, 44], 3, 1],
    ],
    clouds: [
      [60, 12, 20, 8], [78, 22, 20, 7], [46, 25, 19, 8], [66, 35, 24, 8], [88, 44, 15, 6], [40, 45, 19, 8], [62, 54, 21, 7], [78, 66, 16, 6], [36, 66, 15, 6], [20, 80, 12, 5],
    ],
  },
  { // three trunks from one root
    w: 134, h: 114, seed: 14, shade: 66, leaf: 3.9,
    limbs: [
      [[58, 114], [44, 90], [30, 56], 7, 4, 4], [[62, 114], [66, 86], [70, 40], 8, 4, 5], [[66, 114], [84, 92], [106, 56], 7, 4, 4], [[68, 70], [82, 54], [92, 34], 3, 1], [[37, 74], [28, 68], [16, 62], 2, 1],
    ],
    clouds: [
      [72, 12, 24, 8], [98, 21, 22, 8], [48, 24, 22, 8], [78, 31, 26, 8], [28, 38, 20, 7], [112, 39, 19, 7], [56, 44, 20, 7], [92, 48, 20, 7], [18, 55, 16, 6], [40, 58, 14, 5], [116, 57, 15, 6], [73, 57, 13, 5],
    ],
  },
];

// ------------------------------------------------------------------------------------------------ eucalyptus

/** Pale trunks that peel in long strips, and leaves that hang straight down in loose bunches with sky between them. */
const gum = (p: Plan): Bitmap => {
  const b = new Bitmap(p.w, p.h);
  const wood = WOODS.gum;
  const rng = new Rng(p.seed);
  for (const [p0, p1, p2, w0, w1, flare] of p.limbs) bough(b, p0, p1, p2, w0, w1, wood, flare);
  // Fresh bark is cream, old bark rose and grey-green; it comes off in long patches.
  for (let i = 0; i < p.h / 5; i++) {
    const x = rng.int(0, b.w - 1);
    const y = rng.int(24, b.h - 12);
    const c = rng.pick([0xc49a80, 0xb0a890, 0xa8ae98]);
    const n = rng.int(7, 15);
    for (let j = 0; j < n; j++) for (let q = 0; q < 3; q++) if (b.get(x + q, y + j) === wood[1] && (q < 2 || (j > 2 && j < n - 3))) b.px(x + q, y + j, c);
  }
  // Ribbons of bark hang from the forks.
  for (const [p0] of p.limbs.slice(1, 4)) for (let j = 0; j < 13; j++) b.px(p0[0] + 5 + (j > 7 ? 1 : 0), p0[1] - 1 + j, j % 5 === 4 ? 0x8a6250 : 0xb98a6a);
  underCrown(b, p.shade, 0.28);
  const leaves = new Bitmap(p.w, p.h);
  crown(leaves, p.seed, LEAVES.gum, p.clouds, p.leaf ?? 3.6, 0.06);
  // The hem of every bunch hangs in points.
  for (let x = 0; x < b.w; x += 2) {
    for (let y = b.h - 1; y > 0; y--) {
      if (leaves.mat(x, y) || !leaves.mat(x, y - 1)) continue;
      const n = rng.int(1, 7);
      const c = LEAVES.gum[rng.chance(0.3) ? 2 : 1]!;
      for (let j = 0; j < n; j++) leaves.rect(x, y + j, j < n - 2 ? 2 : 1, 1, c);
    }
  }
  b.blit(leaves, 0, 0);
  return b;
};

const GUMS: readonly Plan[] = [
  {
    w: 100, h: 160, seed: 21, shade: 62,
    limbs: [
      [[46, 160], [52, 124], [46, 84], 9, 7, 4], [[48, 104], [60, 84], [78, 62], 5, 2], [[46, 88], [36, 62], [24, 42], 6, 2], [[46, 86], [54, 56], [60, 24], 5, 2], [[36, 66], [24, 66], [16, 72], 2, 1], [[66, 78], [76, 82], [86, 84], 2, 1],
    ],
    clouds: [[60, 14, 17, 11], [42, 22, 13, 9], [76, 28, 14, 10], [22, 34, 15, 11], [54, 38, 15, 9], [84, 52, 13, 10], [34, 52, 13, 8], [66, 58, 13, 8], [14, 64, 11, 9], [86, 78, 10, 7]],
  },
  {
    w: 82, h: 138, seed: 27, shade: 54,
    limbs: [
      [[32, 138], [30, 104], [38, 70], 6, 5, 3], [[42, 138], [50, 108], [56, 62], 6, 4, 3], [[37, 76], [28, 54], [20, 36], 4, 1], [[38, 74], [42, 48], [44, 20], 4, 1], [[56, 66], [62, 50], [66, 34], 3, 1],
    ],
    clouds: [[44, 13, 15, 10], [26, 26, 14, 10], [62, 26, 14, 10], [44, 36, 13, 8], [13, 44, 11, 8], [70, 46, 11, 9], [30, 53, 11, 7], [56, 57, 11, 7]],
  },
];

// ------------------------------------------------------------------------------------------------ redwood

/** Straight as a mast. Short boughs droop from a red trunk that is seen between them. */
const redwood = (w: number, h: number, seed: number): Bitmap => {
  const b = new Bitmap(w, h);
  const rng = new Rng(seed);
  const cx = Math.floor(w / 2);
  bough(b, [cx, h], [cx, h / 2], [cx, 6], 9, 2, WOODS.redwood, 4);
  for (let y = h - 6; y > h * 0.5; y -= 5) b.vline(cx - 2 + (y % 3), y - 3, 4, WOODS.redwood[0]);
  underCrown(b, h * 0.74, 0.34);
  const clouds: Cloud[] = [];
  for (let y = h * 0.82, side = 1; y > 6; y -= 3.2 + (y / h) * 2.4, side = -side) {
    const reach = (w / 2 - 3) * (0.14 + 0.86 * (y / (h * 0.82)) ** 0.75) * rng.range(0.74, 1);
    clouds.push([cx + side * reach * 0.46, y, reach * 0.58, 3 + (y / h) * 2.9]);
  }
  clouds.push([cx, 6, 2.6, 6]);
  crown(b, seed, LEAVES.redwood, clouds, 3.2);
  return b;
};

// ------------------------------------------------------------------------------------------------ ferns and palms

const fern = (w: number, h: number, trunk: number): Bitmap => {
  const b = new Bitmap(w, h);
  const cx = Math.floor(w / 2);
  const top = h - trunk;
  const k = w / 72;
  bough(b, [cx, h], [cx + 1, h - trunk / 2], [cx, top], 6, 6, WOODS.fern, 2);
  for (let y = top + 6; y < h - 2; y += 4) b.hline(cx - 2 + (y % 3), y, 3, WOODS.fern[0]);
  for (const [ex, ey, bx, by, tone] of [
    [-20, 16, -17, -14, 0], [20, 16, 17, -14, 0], [-33, 11, -24, -20, 2], [33, 11, 25, -20, 1], [-34, -5, -21, -24, 3], [34, -5, 22, -24, 2],
    [-24, -20, -12, -26, 3], [24, -20, 13, -26, 2], [-9, -28, -4, -22, 3], [10, -28, 5, -22, 3],
  ] as const) frond(b, [cx, top], [cx + bx * k, top + by * k], [cx + ex * k, top + ey * k], 3.9, LEAVES.fern, tone);
  tidy(b, 3);
  return b;
};

const palm = (): Bitmap => {
  const b = new Bitmap(82, 104);
  const cx = 41;
  const top = 36;
  bough(b, [cx, 104], [cx, 74], [cx, top], 9, 9, WOODS.palm, 3);
  // The stubs of old leaves run round the trunk like the skin of a pineapple.
  for (let y = top + 8; y < 100; y += 4) for (let x = -4 + ((y >> 2) & 1) * 2; x < 5; x += 4) b.rect(cx + x, y, 2, 1, WOODS.palm[0]).px(cx + x, y - 1, WOODS.palm[2]);
  underCrown(b, top + 16);
  const t = LEAVES.palm;
  for (const [ex, ey, bx, by, k] of [
    [8, 62, 14, 24, 1], [74, 62, 68, 24, 0], [20, 68, 24, 34, 0], [62, 68, 58, 34, 0], [3, 44, 12, 14, 2], [79, 44, 70, 14, 1], [8, 26, 20, 8, 3], [74, 26, 62, 8, 1],
    [20, 10, 30, 10, 3], [62, 10, 52, 10, 2], [33, 3, 37, 14, 3], [50, 3, 45, 14, 2],
  ] as const) frond(b, [cx, top], [bx, by], [ex, ey], 6.4, t, k);
  b.oval(cx, top + 5, 6, 4, 0xc98a48).oval(cx - 1, top + 4, 4, 2, 0xe8b060);
  tidy(b, 3);
  return b;
};

// ------------------------------------------------------------------------------------------------ small ones

/** Cut back hard every winter: a pale trunk, fists at the ends of its arms, and a neat ball of new leaves. */
const plane = (): Bitmap => grow({
  w: 34, h: 42, seed: 41, shade: 24, leaf: 2.8,
  limbs: [[[17, 42], [16, 32], [17, 22], 4, 3, 1], [[17, 28], [11, 22], [7, 16], 2, 2], [[17, 27], [23, 22], [27, 16], 2, 2]],
  clouds: [[17, 9, 10, 8], [8, 13, 7, 6], [26, 14, 7, 6], [17, 17, 9, 5]],
}, WOODS.plane, LEAVES.plane);

const maple = (): Bitmap => grow({
  w: 60, h: 52, seed: 47, shade: 36, leaf: 3,
  limbs: [[[27, 52], [24, 42], [31, 28], 5, 3, 2], [[28, 40], [18, 32], [10, 26], 2, 1], [[30, 34], [40, 28], [50, 24], 2, 1]],
  clouds: [[30, 9, 15, 7], [16, 17, 13, 6], [44, 18, 13, 6], [30, 23, 14, 6], [10, 29, 9, 4], [50, 30, 9, 4]],
}, WOODS.fern, LEAVES.maple);

/** The same trees for the lawns behind, smaller and with fewer tones. */
const AFAR: readonly [Plan, Wood, Tones][] = [
  [{ w: 88, h: 78, seed: 61, shade: 44, leaf: 3.4, limbs: [[[34, 78], [33, 62], [40, 44], 6, 4, 3], [[38, 54], [28, 44], [16, 38], 3, 1], [[40, 48], [54, 38], [70, 34], 3, 1], [[40, 46], [42, 32], [50, 16], 3, 1]],
    clouds: [[50, 8, 16, 6], [66, 15, 15, 5], [34, 17, 16, 6], [54, 23, 17, 5], [76, 27, 11, 4], [22, 28, 14, 5], [42, 31, 15, 5], [66, 35, 13, 4], [14, 38, 11, 4]] }, WOODS.cypress, LEAVES.cypress],
  [{ w: 62, h: 94, seed: 63, shade: 50, leaf: 3.4, limbs: [[[22, 94], [22, 74], [28, 48], 5, 4, 2], [[27, 58], [36, 46], [46, 42], 2, 1], [[28, 50], [30, 34], [36, 14], 3, 1]],
    clouds: [[36, 8, 13, 6], [47, 15, 12, 5], [27, 18, 13, 6], [41, 25, 15, 5], [52, 32, 9, 4], [23, 31, 12, 5], [40, 38, 12, 5], [18, 45, 10, 4]] }, WOODS.cypress, LEAVES.cypress],
  [{ w: 66, h: 60, seed: 67, shade: 40, leaf: 3.4, limbs: [[[33, 60], [32, 50], [33, 36], 5, 3, 2], [[33, 46], [22, 38], [14, 32], 2, 1], [[33, 44], [44, 36], [52, 30], 2, 1]],
    clouds: [[33, 10, 16, 9], [17, 19, 13, 8], [49, 20, 13, 8], [33, 26, 17, 8], [12, 30, 9, 6], [55, 31, 9, 6], [32, 38, 13, 5]] }, WOODS.cypress, LEAVES.oak],
];

const AFAR_GUM: Plan = {
  w: 64, h: 96, seed: 71, shade: 38, leaf: 3.2,
  limbs: [[[28, 96], [31, 74], [29, 52], 5, 4, 2], [[30, 62], [38, 50], [48, 38], 3, 1], [[29, 54], [22, 38], [15, 26], 3, 1], [[29, 52], [34, 34], [37, 16], 3, 1]],
  clouds: [[37, 10, 12, 8], [18, 20, 12, 8], [49, 24, 11, 8], [33, 27, 11, 6], [10, 36, 8, 6], [54, 40, 8, 6], [26, 40, 9, 5]],
};

/** Two cypresses, an oak, a eucalyptus and a redwood. */
export const afar = (): readonly Bitmap[] => [...AFAR.map(([p, wood, tones]) => grow(p, wood, tones)), gum(AFAR_GUM), redwood(40, 104, 37)];

/** How far the trunks along the road run on under the ground: they stand up to this much above the edge of the grass, which would leave them hanging in the air on a slope. */
const ROOT = 26;

/** A tree that stands on its old foot, but goes on below it. */
const rooted = (atlas: Atlas, name: string, tree: Bitmap): void => {
  const b = new Bitmap(tree.w, tree.h + ROOT);
  b.blit(tree, 0, 0);
  for (let x = 0; x < tree.w; x++) if (tree.mat(x, tree.h - 1)) b.vline(x, tree.h, ROOT, tree.get(x, tree.h - 1));
  atlas.add(name, b, tree.w >> 1, tree.h);
};

export const drawTrees = (atlas: Atlas): void => {
  CYPRESSES.forEach((p, i) => rooted(atlas, `pk-cypress-${i}`, grow(p, WOODS.cypress, LEAVES.cypress)));
  GUMS.forEach((p, i) => rooted(atlas, `pk-gum-${i}`, gum(p)));
  rooted(atlas, 'pk-redwood', redwood(64, 168, 31));
  rooted(atlas, 'pk-fern-0', fern(72, 64, 34));
  atlas.add('pk-fern-1', fern(48, 31, 11));
  atlas.add('pk-palm', palm());
  atlas.add('pk-plane', plane());
  atlas.add('pk-maple', maple());
  afar().forEach((b, i) => atlas.add(`pk-mid-${i}`, b));
};

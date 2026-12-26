import { Rng } from '../../../utils/Random.ts';
import { MAT, mix, type Bitmap } from '../../Bitmap.ts';
import { R, ramp } from '../../Palette.ts';
import { Canvas } from '../../SkylineArt.ts';

const WHITE = ramp(0xdde2ec);
const STEEL = ramp(0x7f8aa8);
const LIT = 0xffe2a0;
const COLD = 0xe4f0ff;
const RED = 0xff4a4a;

/** Rows from the foot of the drawing to the deck of the far span. */
const DECK = 30;

/** The island in the middle of the bay: dark trees, a few lamps, a lighthouse no bigger than a thumb. */
export const island = (): Bitmap => {
  const W = 300;
  const H = 62;
  const b = new Canvas(W, H);
  const rng = new Rng(17);
  const line = (x: number): number => {
    const t = x / W;
    return H - 3 - Math.round(46 * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.7 * (0.72 + 0.28 * Math.sin(t * 6 + 0.4)));
  };
  const g = ramp(0x55786a);
  for (let x = 0; x < W; x++) b.vline(x, line(x), H, g[1]);
  for (let k = 0; k < 150; k++) {
    const x = rng.int(4, W - 5);
    const y = line(x) + Math.floor(rng.next() ** 1.7 * 30);
    if (y > H - 7) continue;
    const r = rng.int(4, 7);
    b.oval(x, y, r, r * 0.72, g[0]).oval(x - 1, y - 1, r - 1.4, r * 0.5, g[1]);
    if (rng.chance(0.4)) b.hline(x - 3, y - Math.floor(r * 0.5), 3, g[2]);
  }
  b.rect(0, H - 4, W, 4, R.slate[0]).hline(6, H - 4, W - 12, R.slate[1]);
  for (const x of [60, 96, 128, 171, 204, 238]) {
    const y = H - 12 - (x % 7);
    b.rect(x, y, 9, 6, WHITE[1]).hline(x - 1, y - 1, 11, R.brick[1]).rect(x + 2, y + 2, 2, 2, LIT, MAT.glow).rect(x + 6, y + 2, 1, 2, LIT, MAT.glow);
  }
  b.rect(22, H - 18, 5, 12, WHITE[2]).vline(22, H - 18, 12, WHITE[4]).rect(23, H - 21, 3, 3, 0xffefb8, MAT.glow).hline(22, H - 22, 5, R.brick[2]);
  return b;
};

/** The far span: one white tower, and cables from it to the edge of the road like the strings of a harp. */
export const harp = (): { bmp: Bitmap; ax: number; ay: number } => {
  const W = 420;
  const H = 172;
  const b = new Canvas(W, H);
  const cx = 172;
  const road = H - DECK;
  const top = 8;
  // The big cable sags from the tower to both ends; from it hang the strings, slanting outwards.
  const cable = (x: number): number => {
    const t = x < cx ? (cx - x) / (cx - 6) : (x - cx) / 176;
    return top + 8 + (road - top - 12) * (1 - (1 - Math.min(1, t)) ** 1.75);
  };
  for (const side of [-1, 1]) {
    const reach = side < 0 ? cx - 6 : 176;
    for (let k = 10; k < reach - 6; k += 7) {
      const y = cable(cx + side * k);
      const lean = side * Math.round((road - y) * 0.12);
      b.line(cx + side * k, y, cx + side * k + lean, road - 1, mix(WHITE[1], STEEL[2], 0.35));
    }
    let py = cable(cx);
    for (let k = 1; k < reach; k++) {
      const y = cable(cx + side * k);
      b.vline(cx + side * k, Math.round(Math.min(py, y)), Math.max(2, Math.round(Math.abs(y - py)) + 1), WHITE[4]);
      py = y;
    }
  }
  // The road, on piers in pairs.
  b.rect(0, road, W, 5, WHITE[2]).hline(0, road, W, WHITE[4]).hline(0, road + 4, W, STEEL[0]);
  for (let x = 5; x < W; x += 14) b.rect(x, road - 4, 2, 2, COLD, MAT.glow).vline(x, road - 2, 2, STEEL[2]);
  for (const x of [12, 62, 284, 332, 380]) b.rect(x, road + 5, 5, DECK - 5, WHITE[1]).vline(x, road + 5, DECK - 5, WHITE[3]).rect(x + 9, road + 5, 4, DECK - 5, STEEL[1]);
  // Four slender shafts that stand as one, bathed in light, and tied together by short links.
  for (let y = top; y < H; y++) {
    const w = 4 + Math.round(((y - top) / (H - top)) * 4);
    const near = y > road - 46 ? 0xffffff : WHITE[3];
    b.hline(cx - w, y, w * 2, y < road ? near : WHITE[2]).hline(cx - w, y, 2, 0xf6f8ff).hline(cx + w - 3, y, 3, WHITE[1]).px(cx, y, STEEL[1]);
  }
  for (let y = top + 8; y < road; y += 9) b.hline(cx - 1, y, 3, WHITE[3]);
  for (let x = cx - 2; x <= cx + 1; x++) b.vline(x, road - 34, 30, COLD, MAT.glow);
  b.vline(cx, road - 34, 30, STEEL[2]);
  b.poly([[cx - 4, top], [cx - 1, top - 4], [cx + 2, top - 4], [cx + 5, top]], WHITE[4]).rect(cx - 1, 0, 2, 3, RED, MAT.glow);
  b.rect(cx - 16, H - 6, 32, 6, STEEL[1]).hline(cx - 16, H - 6, 32, STEEL[3]);
  return { bmp: b, ax: cx, ay: H };
};

/** What carries the road on to the other shore. */
export const causeway = (): Bitmap => {
  const b = new Canvas(96, DECK + 4);
  b.rect(0, 4, 96, 5, WHITE[2]).hline(0, 4, 96, WHITE[4]).hline(0, 8, 96, STEEL[0]);
  for (let x = 5; x < 96; x += 24) b.rect(x, 0, 2, 2, COLD, MAT.glow).vline(x, 2, 2, STEEL[2]);
  for (const x of [22, 70]) b.rect(x, 9, 5, DECK - 5, WHITE[1]).vline(x, 9, DECK - 5, WHITE[3]);
  return b;
};

/** A harbour crane, seen from its side: four legs, a long back, and a neck that is either stretched out or held up. */
export const crane = (up: boolean): { bmp: Bitmap; ax: number; ay: number } => {
  const W = 150;
  const H = 136;
  const b = new Canvas(W, H);
  const s = WHITE;
  const back = H - 74;
  const thick = (x0: number, y0: number, x1: number, y1: number, w: number, c: number, light: number): void => {
    for (let k = 0; k < w; k++) b.line(x0 + (Math.abs(x1 - x0) < Math.abs(y1 - y0) ? k : 0), y0 + (Math.abs(x1 - x0) < Math.abs(y1 - y0) ? 0 : k), x1 + (Math.abs(x1 - x0) < Math.abs(y1 - y0) ? k : 0), y1 + (Math.abs(x1 - x0) < Math.abs(y1 - y0) ? 0 : k), k ? c : light);
  };
  // Hind legs, front legs, belly.
  thick(56, back, 52, H - 6, 5, s[1], s[3]);
  thick(90, back, 94, H - 6, 5, s[1], s[3]);
  thick(57, H - 38, 92, back + 6, 2, s[1], s[2]);
  thick(57, back + 6, 92, H - 38, 2, s[1], s[2]);
  b.rect(52, H - 40, 46, 5, s[2]).hline(52, H - 40, 46, s[4]).hline(52, H - 36, 46, s[0]);
  // The back runs on behind the legs, with the engine house on it.
  b.rect(22, back - 4, 78, 7, s[2]).hline(22, back - 4, 78, s[4]).hline(22, back + 2, 78, s[0]);
  b.rect(30, back - 16, 22, 12, s[2]).hline(30, back - 16, 22, s[4]).vline(30, back - 16, 12, s[4]).rect(46, back - 15, 6, 11, s[1]);
  for (const x of [33, 38, 43]) b.rect(x, back - 12, 3, 4, LIT, MAT.glow);
  // The mast between the ears.
  thick(88, back - 36, 80, back - 4, 3, s[1], s[3]);
  thick(88, back - 36, 98, back - 4, 3, s[1], s[4]);
  b.line(88, back - 36, 32, back - 16, s[1]);
  b.rect(86, back - 40, 6, 5, s[2]).hline(86, back - 40, 6, s[4]).rect(88, back - 43, 2, 3, RED, MAT.glow);
  if (up) {
    // The neck, and a head at its end that looks down at the water.
    thick(98, back - 2, 124, 14, 7, s[2], s[4]);
    for (let k = 0; k < 5; k++) b.line(103 + k * 5, back - 10 - k * 9, 108 + k * 5, back - 11 - k * 9, s[0]);
    b.line(91, back - 38, 118, 30, s[2]);
    b.poly([[122, 8], [132, 6], [143, 17], [141, 23], [134, 20], [128, 21], [123, 18]], s[3]).hline(123, 8, 9, s[4]).rect(130, 12, 2, 2, LIT, MAT.glow);
    b.rect(126, 3, 2, 4, RED, MAT.glow);
  } else {
    b.rect(98, back - 4, 48, 6, s[2]).hline(98, back - 4, 48, s[4]).hline(98, back + 1, 48, s[0]);
    b.line(91, back - 38, 144, back - 5, s[2]).line(91, back - 38, 120, back - 5, s[1]);
    b.rect(144, back - 6, 3, 9, s[3]).rect(144, back - 9, 2, 3, RED, MAT.glow);
    // The cabin, and a container on its ropes.
    b.rect(118, back + 2, 8, 6, s[1]).rect(120, back + 4, 4, 2, LIT, MAT.glow);
    b.vline(117, back + 8, 20, STEEL[1]).vline(127, back + 8, 20, STEEL[1]);
    b.rect(110, back + 28, 24, 9, R.terracotta[2]).hline(110, back + 28, 24, R.terracotta[4]).hline(110, back + 36, 24, R.terracotta[0]);
    for (let x = 113; x < 133; x += 3) b.vline(x, back + 30, 6, R.terracotta[1]);
  }
  // Working light under the back, and wheels.
  for (const x of [62, 74, 86]) b.rect(x, back + 3, 3, 2, COLD, MAT.glow);
  for (const x of [48, 88]) b.rect(x, H - 6, 16, 6, STEEL[1]).hline(x, H - 6, 16, STEEL[3]);
  return { bmp: b, ax: 74, ay: H };
};

const BOXES = [0xc0604c, 0x4f86a8, 0xd9a24a, 0x5f9a86, 0xb9bfcc, 0x8a6a94] as const;

const container = (b: Canvas, x: number, y: number, c: number): void => {
  const s = ramp(c);
  b.rect(x, y, 23, 9, s[2]).hline(x, y, 23, s[4]).hline(x, y + 8, 23, s[0]).vline(x + 22, y, 9, s[1]);
  for (let i = 3; i < 21; i += 3) b.vline(x + i, y + 2, 5, s[1]);
};

/** Stacked containers on the quay, two lamp masts behind them. */
export const stacks = (n: number): Bitmap => {
  const W = 170;
  const H = 56;
  const b = new Canvas(W, H);
  const rng = new Rng(40 + n);
  for (const x of [40, 126]) {
    b.vline(x, 4, H - 4, STEEL[2]).rect(x - 5, 2, 11, 2, STEEL[3]);
    for (const k of [-4, -1, 2]) b.rect(x + k, 4, 2, 2, 0xfff0c8, MAT.glow);
  }
  let last = 0;
  for (let i = 0; i < 7; i++) {
    const high = rng.int(i === 0 || i === 6 ? 1 : 2, i % 3 === n ? 4 : 3);
    for (let j = 0; j < high; j++) {
      last = (last + rng.int(1, BOXES.length - 1)) % BOXES.length;
      container(b, 2 + i * 24, H - 13 - j * 9, BOXES[last]!);
    }
  }
  b.rect(0, H - 4, W, 4, STEEL[0]).hline(0, H - 4, W, STEEL[2]);
  return b;
};

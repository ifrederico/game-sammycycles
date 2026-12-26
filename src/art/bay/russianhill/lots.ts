import { GINGER, art } from '../../BlockArt.ts';
import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { C, type Ramp } from '../../Palette.ts';
import type { Atlas } from '../../Atlas.ts';
import { Rng } from '../../../utils/Random.ts';
import { gardener } from './life.ts';
import { COATS, IRON, LEAF, SLATE, STEP, TILE, WHITE, casement, door, flowers, shrub, slates, type Coat } from './parts.ts';

/** What opens between two houses: the view down to the bay, a street that is all stairs, and the crooked one. */

const WATER = [0x5f93bd, 0x76a8ca, 0x93bfd6, 0xb9d8e0, 0xf3f0dc] as const;
const ROAD: Ramp = [0x4b5168, 0x5f6479, 0x787b8d, 0x8f90a0, 0xb4b0b6];
const PAVE: Ramp = [0x837d92, 0xaba2aa, 0xccc0b8, 0xdfd2c4, 0xf4e8d4];
/** Hedges that stay in the background. */
const SHADY: Ramp = [0x2f4a55, 0x3e6054, 0x4a7058, 0x5a8060, 0x7a9c72];
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Small cars seen from behind, in three sizes. */
const parked = (b: Bitmap, cx: number, foot: number, w: number, rgb: number): void => {
  const h = Math.round(w * 0.72);
  const x = Math.round(cx - w / 2);
  const y = foot - h;
  const roof = Math.max(1, Math.round(w * 0.16));
  b.rect(x + roof, y, w - 2 * roof, Math.round(h * 0.45), mix(rgb, C.paper, 0.35));
  b.rect(x + roof + 1, y + 1, w - 2 * roof - 2, Math.max(1, Math.round(h * 0.3)), 0x4a5c7c);
  b.rect(x, y + Math.round(h * 0.42), w, Math.round(h * 0.42), rgb).hline(x, y + Math.round(h * 0.42), w, mix(rgb, C.paper, 0.4));
  b.hline(x, y + Math.round(h * 0.8), w, mix(rgb, C.navy, 0.4));
  b.rect(x + 1, foot - 1, Math.max(1, w >> 2), 1, C.navy).rect(x + w - 1 - Math.max(1, w >> 2), foot - 1, Math.max(1, w >> 2), 1, C.navy);
  if (w > 6) b.rect(x, y + Math.round(h * 0.55), 2, 1, 0xe0564e).rect(x + w - 2, y + Math.round(h * 0.55), 2, 1, 0xe0564e);
};

/** The bay between the last houses: water, the island with its lighthouse, headlands and what is left of the fog. */
const theBay = (b: Bitmap, x: number, w: number, y: number): void => {
  // Headlands over there.
  for (let i = 0; i < w; i++) {
    const u = i / w;
    const top = Math.round(8 + 5 * Math.sin(u * 5.2 + 0.6) + 2 * Math.sin(u * 13));
    b.vline(x + i, y - top, top, 0x9d9cb6);
    b.px(x + i, y - top, 0xb9afbf);
    if (top > 8) b.vline(x + i, y - top + 5, top - 5, 0xaeaabf);
  }
  // Fog along the far shore, flat below and round on top.
  for (const [u, r, s] of [[0.08, 7, 3], [0.2, 9, 4], [0.34, 6, 3], [0.62, 7, 3], [0.76, 10, 4], [0.92, 8, 4]] as const) b.oval(x + u * w, y - 1, r, s, 0xf0dcd0).oval(x + u * w - 1, y - 2, r - 2, s - 1, 0xfbeee0);
  b.rect(x, y, w, 30, WATER[1]).rect(x, y, w, 2, WATER[3]).rect(x, y + 2, w, 4, WATER[2]).rect(x, y + 16, w, 14, WATER[0]);
  const rng = new Rng(7);
  for (let k = 0; k < w * 0.5; k++) {
    const j = rng.int(2, 26);
    b.hline(x + rng.int(0, w - 6), y + j, rng.int(2, 5), j < 9 ? WATER[4] : j < 18 ? WATER[3] : WATER[1]);
  }
};

const island = (b: Bitmap, x: number, y: number): void => {
  b.art(x, y - 11, [
    '.............W............',
    '.............R............',
    '.............W............',
    '......WWWWWWWWw...........',
    '......WkWkWkWWw..ww.......',
    '..gg..WWWWWWWWw.gwwg......',
    '.gGGgggggggggGgggGGGg.....',
    'gGGgggGggggGGggggggggggg..',
    'rrRrrrrrRrrrrrrRrrrrrrrrr.',
    '.dddrrdddrrrdddddrrrdddddd',
    '..WWW.WWWWWW.WWWWW.WWWW...',
  ], { W: 0xfff0dc, w: 0xd9c4bc, k: 0x7d86a4, R: 0xd8917a, r: 0xb9907e, d: 0x8d7688, g: 0x7f9a80, G: 0xa3b68c });
};

const sail = (b: Bitmap, x: number, y: number, big: boolean): void => {
  if (big) b.art(x, y - 11, ['....W.....', '....WW....', '...sWW....', '...sWWW...', '..ssWWW...', '..ssWWWW..', '.sssWWWW..', '.sssWWWWW.', 'ssssWWWWW.', '....m.....', '.HHHHHHHh.', '..hhhhhh..'], { W: 0xfffaf0, s: 0xe2d3d0, m: 0x7a5a50, H: 0xc9584c, h: 0x8a4450 });
  else b.art(x, y - 6, ['..W..', '.sW..', '.sWW.', 'ssWW.', '.HHH.'], { W: 0xfffaf0, s: 0xe2d3d0, H: 0x5a6f94 });
};

/** A cable car from the front, coming up between the houses. */
const CABLE_CAR = [
  '....rrrrrrrrr....',
  '..rrRRRRRRRRRrr..',
  '.cccccccccccccccd',
  '.cYYYYYYYYYYYYYcd',
  '.ccccccccccccccd.',
  '.wkkwkkkkkkkwkkw.',
  '.wkkwkkkkkkkwkkw.',
  '.wkkwkkkkkkkwkkw.',
  '.wkkwkkkkkkkwkkw.',
  '.wwwwwwwwwwwwwww.',
  '.mMMMMMMMMMMMMmn.',
  '.mMbbbbbbbbbbMmn.',
  '.mMMMMMLLMMMMMmn.',
  '.mmmmmmLLmmmmmmn.',
  '.nnnnnnnnnnnnnnn.',
  '..ssssssssssssss.',
  '...kk.......kk...',
] as const;

/** A row of houses that runs away from us and goes down with the street. `dir` 1: it stands on the left. */
const row = (b: Bitmap, dir: 1 | -1, coats: readonly Coat[], xs: readonly number[], tops: readonly number[], foot: (d: number) => number): void => {
  const lit = dir < 0;
  for (let i = coats.length - 1; i >= 0; i--) {
    const c = coats[i]!;
    const w: Ramp = lit ? [c.wall[1], c.wall[2], c.wall[3], c.wall[4], c.wall[4]] : [c.wall[0], mix(c.wall[0], c.wall[1], 0.7), c.wall[1], c.wall[2], c.wall[3]];
    const t: Ramp = lit ? [c.trim[1], c.trim[2], c.trim[3], c.trim[4], c.trim[4]] : [c.trim[0], c.trim[1], mix(c.trim[1], c.trim[2], 0.5), c.trim[2], c.trim[3]];
    const a = xs[i]!;
    const z = xs[i + 1]!;
    const n = z - a;
    const floors = 3;
    for (let d = 0; d < n; d++) {
      const x = dir > 0 ? a + d : b.w - 1 - a - d;
      const u = d / n;
      const top = Math.round(tops[i]! + u * n * 0.26);
      const bottom = Math.round(foot(a + d));
      const tall = bottom - top;
      // A bay stands out over the pavement: its near side looks at us, its face at the street.
      const near = u > 0.2 && u < 0.42;
      const face = u >= 0.42 && u < 0.86;
      const wall = near ? (lit ? w[1] : w[3]) : face ? w[2] : w[1];
      b.vline(x, top, tall, wall);
      // Cornice.
      const cap = Math.max(1, Math.round(tall * 0.034));
      b.vline(x, top, cap, t[4]).vline(x, top + cap, cap, d % 3 === 2 ? c.accent[1] : t[1]);
      for (let f = 0; f < floors; f++) {
        const y0 = top + tall * (0.13 + f * 0.235);
        const h = tall * 0.15;
        const glassy = (near && u > 0.26 && u < 0.38) || (face && u > 0.5 && u < 0.79);
        if (near || face) b.vline(x, Math.round(y0 - 2), Math.max(1, Math.round(tall * 0.025)), t[3]).vline(x, Math.round(y0 + h + 1), Math.max(1, Math.round(tall * 0.02)), t[2]);
        if (glassy) b.vline(x, Math.round(y0), Math.round(h), lit && face ? 0x7f9fb6 : 0x4d5f7e, MAT.window + 4 + f + i * 3);
      }
      // Garage and door.
      const g = Math.round(tall * 0.17);
      if (u > 0.22 && u < 0.66) b.vline(x, bottom - g, g, lit ? c.accent[2] : c.accent[1]).px(x, bottom - g, t[3]);
      if (u > 0.76 && u < 0.92) b.vline(x, bottom - Math.round(g * 1.3), Math.round(g * 1.3), c.door[1]);
      if (d === n - 1) b.vline(x, top + 1, tall - 1, w[0]);
    }
  }
};

/** The famous one: down between the bay windows to the water. */
const view = (b: Bitmap): void => {
  const H = b.h;
  const mid = 74;
  const shore = 52;
  theBay(b, 34, 80, shore);
  island(b, 64, shore + 8);
  sail(b, 52, shore + 14, true);
  sail(b, 91, shore + 13, false);
  // The street: steep at first, so that it narrows quickly, then a last flat stretch down by the harbour.
  const half = (y: number): number => 6 + 50 * ((y - 70) / (H - 70)) ** 1.5;
  for (let y = 70; y < H; y++) {
    const k = half(y);
    const walk = 2 + k * 0.34;
    b.hline(Math.round(mid - k - walk), y, Math.round(2 * (k + walk)), y % 7 === 6 && y > 92 ? PAVE[1] : PAVE[2]);
    b.hline(Math.round(mid - k), y, Math.round(2 * k), y < 84 ? ROAD[3] : ROAD[2]);
    b.px(Math.round(mid - k) - 1, y, PAVE[4]);
    b.px(Math.round(mid + k), y, PAVE[4]);
    for (const [s, c] of [[-0.42, ROAD[0]], [-0.16, ROAD[0]], [0.16, ROAD[0]], [0.42, ROAD[0]], [-0.29, ROAD[1]], [0.29, ROAD[1]]] as const) b.px(Math.round(mid + s * k * 0.8), y, c);
  }
  // Rooftops by the harbour, and the slope they stand on.
  for (let y = 72; y < 96; y++) {
    const k = half(y) * 1.34 + 2;
    b.hline(44, y, Math.round(mid - k) - 44, y < 82 ? 0xc3a8a4 : LEAF[2]).hline(Math.round(mid + k), y, 104 - Math.round(mid + k), y < 82 ? 0xd0b2a4 : LEAF[2]);
  }
  for (const [x, w, h, c] of [[46, 7, 4, 0xe0b49c], [53, 6, 6, 0xc9b0b8], [59, 7, 3, 0xecd2ac], [82, 6, 4, 0xc8a8a0], [88, 6, 7, 0xe6c8a8], [94, 7, 4, 0xb8b4c4]] as const) b.rect(x, 73 - h, w, h + 8, c).hline(x, 73 - h, w, mix(c, C.paper, 0.5)).rect(x + 2, 75 - h, 1, 2, 0x7d86a4).rect(x + w - 3, 75 - h, 1, 2, 0x7d86a4);
  // The houses follow the edge of the pavement, which they reach at the depth of each column.
  const reach = (x: number): number => {
    for (let y = H - 1; y > 70; y--) {
      const k = half(y);
      if (mid - k - 2 - k * 0.34 >= x) return y + 1;
    }
    return 72;
  };
  const { butter, blue, pink, sage, lavender, coral } = COATS;
  row(b, 1, [coral, blue, butter, sage], [0, 22, 35, 43, 48], [4, 24, 40, 50], (d) => (d < 2 ? H : reach(d - 2)));
  row(b, -1, [butter, pink, sage, lavender], [0, 19, 31, 39, 44], [0, 21, 37, 48], (d) => (d < 2 ? H : reach(d - 1)));
  b.art(66, 78, CABLE_CAR, { r: 0x9aa6b8, R: 0xc4ccd0, c: 0xf0dfba, d: 0xb8a490, Y: 0xd9a03e, w: 0x7a3a40, k: 0x3b4766, m: 0x8e3b40, M: 0xb84c46, n: 0x5c3040, b: 0xf0dfba, L: 0xfff0c0, s: 0x4a5270 });
  b.rect(73, 90, 2, 2, 0xfff0c0, MAT.glow);
  for (const [x, y, w, c] of [[53, 99, 9, 0x6f9fb0], [42, 113, 14, 0xe0c27a], [96, 98, 9, 0xe8dccb], [106, 112, 14, 0x7fa886]] as const) parked(b, x, y, w, c);
  // Crossing at our end.
  for (let x = 22; x < 128; x += 12) b.poly([[x, H - 5], [x + 6, H - 5], [x + 6 + (x - mid) * 0.05, H - 1], [x + (x - mid) * 0.05, H - 1]], PAVE[4]);
  b.rect(0, H - 1, 144, 1, PAVE[1]);
};

/** A street that is nothing but stairs, with everybody's garden on both sides and the washing across. */
const stairs = (b: Bitmap): void => {
  const H = b.h;
  const mid = 47;
  // The green hill, highest in the middle.
  for (let x = 0; x < 96; x++) {
    const top = Math.round(22 + 0.005 * (x - mid) ** 2 + 3 * Math.sin(x * 0.5) + 2 * Math.sin(x * 1.1));
    b.vline(x, top, H - top, LEAF[1]);
  }
  // Two little houses up there.
  const { pink, butter } = COATS;
  for (const [x, w, y, c] of [[4, 30, 24, pink], [62, 30, 18, butter]] as const) {
    b.rect(x, y, w, 40, c.wall[2]).vline(x, y, 40, c.trim[4]).vline(x + w - 1, y, 40, c.wall[1]);
    b.poly([[x - 3, y + 1], [x + w / 2, y - 13], [x + w + 3, y + 1]], SLATE[2]);
    slates(b, x - 3, y - 13, w + 6, 14, SLATE[2], SLATE[1], SLATE[3]);
    b.line(x - 3, y, x + w / 2 - 1, y - 13, c.trim[4]).line(x + w / 2, y - 13, x + w + 2, y, c.trim[2]).hline(x - 1, y + 1, w + 2, c.wall[1]);
    casement(b, x + 4, y + 8, 8, 13, 2, c, 'flat', 'drapes');
    casement(b, x + w - 12, y + 8, 8, 13, 3, c, 'flat');
    flowers(b, x + 2, y + 24, 12, 0xe0564e);
  }
  // A tree between them.
  shrub(b, 41, 46, 9, 17);
  shrub(b, 54, 47, 9, 14);
  // Terraces.
  for (const [y, c] of [[52, 2], [74, 2], [98, 2]] as const) {
    b.rect(0, y, 96, 22, LEAF[c]);
    b.hline(0, y + 20, 96, PAVE[4]).rect(0, y + 21, 96, 5, PAVE[2]).hline(0, y + 25, 96, PAVE[0]);
  }
  const rng = new Rng(12);
  const blooms = [0xe87f9c, 0xfff0dc, 0xb79ad8, 0xf0b840, 0x8fb4e0, -1, -1];
  for (const [y, n] of [[56, 9], [74, 8], [96, 8], [118, 7]] as const) {
    for (let i = 0; i < n; i++) {
      const x = 4 + (i * 92) / n + rng.int(-2, 2);
      if (Math.abs(x - mid) < 12 + y * 0.05) continue;
      shrub(b, x, y, rng.int(4, 6) + y / 60, rng.int(4, 6) + y / 50, rng.pick(blooms));
    }
  }
  // The stairs, in three flights with landings.
  for (let y = 46; y < H; y++) {
    const half = Math.round(lerp(6, 13, (y - 30) / (H - 30)));
    const landing = (y > 50 && y < 56) || (y > 74 && y < 80);
    const step = (y - 46) % 3;
    b.hline(mid - half, y, 2 * half, landing ? STEP[3] : step === 0 ? STEP[4] : step === 1 ? STEP[2] : STEP[1]);
    b.px(mid - half, y, WHITE[4]);
    b.px(mid - half - 1, y, WHITE[2]);
    b.px(mid + half, y, WHITE[1]);
  }
  // A lamp on the landing.
  b.vline(31, 48, 30, IRON[2]).vline(30, 48, 30, IRON[3]).rect(28, 41, 6, 7, 0xffe2a0, MAT.glow).hline(27, 40, 8, IRON[2]).hline(29, 39, 4, IRON[3]).hline(28, 48, 6, IRON[2]).rect(29, 76, 4, 2, IRON[1]);
  // Washing from house to house.
  for (let x = 32; x < 64; x++) b.px(x, 26 + Math.round(4 * Math.sin((Math.PI * (x - 32)) / 32)), WHITE[1]);
  for (const [x, w, h, c] of [[36, 4, 6, 0xfff3e0], [41, 5, 8, 0xe58a68], [47, 4, 5, 0x86b0d2], [52, 6, 8, 0xfff3e0], [59, 3, 5, 0xf0c66e]] as const) {
    const y = 27 + Math.round(4 * Math.sin((Math.PI * (x + w / 2 - 32)) / 32));
    b.rect(x, y, w, h, c).hline(x, y, w, mix(c, C.paper, 0.5)).vline(x + w - 1, y + 1, h - 1, mix(c, C.navy, 0.2));
  }
  art(b, 36, 90, GINGER);
  // Whoever lives here waters before the sun gets round. Pots by the first step.
  b.blit(gardener(), 57, H - 38);
  for (const x of [28, 86]) b.poly([[x - 4, H - 7], [x + 4, H - 7], [x + 3, H], [x - 3, H]], TILE[2]).hline(x - 4, H - 7, 8, TILE[4]), shrub(b, x, H - 7, 5, 5, x < mid ? 0xe0564e : 0xe87f9c);
};

/** The crooked street: red brick in hairpins between the hydrangeas, one car creeping down it. */
const crooked = (b: Bitmap): void => {
  const H = b.h;
  const W = b.w;
  const mid = 72;
  const top = 30;
  // Hill between two rows of houses that climb with it.
  for (let x = 0; x < W; x++) {
    const y = Math.round(top - 4 + 0.0016 * (x - mid) ** 2);
    b.vline(x, y, H - y, LEAF[1]);
  }
  const { cream, coral, blue, sage, pink, butter, lavender, mint } = COATS;
  // Houses at the top of the street, and the trees behind them.
  for (const [x, r] of [[20, 9], [31, 11], [40, 8], [104, 8], [113, 11], [125, 8]] as const) shrub(b, x, 34, r, r * 1.2);
  for (const [x, w, y, c] of [[42, 15, 8, cream], [57, 13, 13, blue], [75, 14, 10, coral], [89, 13, 6, sage]] as const) {
    b.rect(x, y, w, 30, c.wall[2]).vline(x, y, 30, c.wall[4]).vline(x + w - 1, y, 30, c.wall[1]).hline(x, y, w, c.trim[4]).hline(x, y + 1, w, c.trim[2]).hline(x, y + 2, w, c.trim[1]);
    for (const yy of [5, 13]) for (const dx of [2, w - 6]) b.rect(x + dx, y + yy, 4, 6, c.trim[3]).rect(x + dx + 1, y + yy + 1, 2, 4, 0x5d7b96, MAT.window + 5);
  }
  const { hairpins, wide } = { hairpins: 7, wide: (t: number): number => lerp(11, 38, t) };
  const at = (s: number): readonly [number, number, number] => {
    // Along the road from the top (0) to the bottom (1): where it is, and how wide it looks from here.
    const y = lerp(top + 2, H + 3, s ** 1.35);
    const t = (y - top) / (H - top);
    const a = Math.sin(s * hairpins * Math.PI);
    // Straight from bend to bend, tight in the bends.
    const pull = Math.sign(a) * Math.abs(a) ** 0.72;
    return [mid + pull * wide(t), y, lerp(3.4, 7.6, t)];
  };
  const stamp = (rgb: number, more: number, dx: number, dy: number): void => {
    for (let s = 0; s <= 1; s += 0.0012) {
      const [x, y, r] = at(s);
      b.oval(x + dx, y + dy, r + more, (r + more) * 0.56, rgb);
    }
  };
  const rng = new Rng(5);
  // Beds left and right of it, further down brighter.
  for (let y = top; y < H; y++) {
    const t = (y - top) / (H - top);
    const w = Math.round(lerp(19, 54, t));
    if (y % 9 === 0) for (const e of [-1, 1]) for (let x = mid + e * w; x > 18 && x < W - 18; x += e * 9) shrub(b, x + rng.int(-3, 3), y + 6 + rng.int(0, 3), rng.int(5, 8), 6, -1, SHADY);
    b.hline(mid - w, y, 2 * w, LEAF[2]);
  }
  const HYDRANGEA = [0xe58ab4, 0x8fa8e6, 0xb79ae0, 0xf6d4dc, 0xe58ab4] as const;
  for (let y = top + 4; y < H + 4; y += lerp(4, 8, (y - top) / (H - top))) {
    const t = (y - top) / (H - top);
    const w = lerp(17, 52, t);
    for (let x = mid - w; x < mid + w; x += lerp(6, 12, t)) shrub(b, x + rng.int(-2, 2), y + 2, lerp(3.2, 6.5, t), lerp(2.6, 5, t), rng.pick(HYDRANGEA));
  }
  stamp(LEAF[0], 2.2, 0, 1.8);
  stamp(0xf2dcc4, 1.4, 0, 0);
  stamp(0xc4685a, 0, 0, 0);
  // Courses of brick: darker rings across the road, a lighter crown.
  for (let s = 0; s <= 1; s += 0.0009) {
    const [x, y, r] = at(s);
    if (Math.round(s * 260) % 3 === 0) b.px(Math.round(x + r * 0.5), Math.round(y + r * 0.1), 0x9c4a4c);
    if (Math.round(s * 260) % 5 === 0) b.px(Math.round(x - r * 0.45), Math.round(y - r * 0.12), 0xde8a72);
  }
  // Houses on both sides, stepping down towards us.
  for (const [left, list] of [[true, [[0, 24, 34, lavender], [0, 21, 74, butter]]], [false, [[0, 26, 28, pink], [0, 22, 70, mint]]]] as const) {
    for (const [, w, y, c] of list) {
      const x = left ? 0 : W - w;
      b.rect(x, y, w, H - y, left ? c.wall[2] : mix(c.wall[2], c.wall[1], 0.45));
      b.rect(x, y, w, 3, c.trim[2]).hline(x, y, w, c.trim[4]).hline(x, y + 3, w, c.trim[1]);
      for (let i = 1; i < w; i += 3) b.px(x + i, y + 4, c.accent[1]);
      b.vline(left ? x + w - 1 : x, y, H - y, left ? c.wall[0] : c.wall[4]);
      casement(b, x + 5, y + 14, 11, y > 60 ? 8 : 17, y > 60 ? 7 : 6, c, y > 60 ? 'none' : 'peak', y > 60 ? 'bare' : 'drapes');
      if (y > 60) door(b, x + 5, H - 2, 11, 21, c.door, 8);
    }
  }
  b.rect(0, H - 2, 22, 2, STEP[2]).rect(W - 22, H - 2, 22, 2, STEP[2]);
  // Somebody takes it slowly.
  b.art(70, 82, [
    '....cccccc.....',
    '...cggwgggc....',
    '..ccggwgggcc...',
    '.bbbbbbbbbbbbb.',
    'lbBBBBBBBBBBBbr',
    'bbbbbbbbbbbbbbb',
    'dkkddddddddkkdd',
    '.kk........kk..',
  ], { c: 0xfff3d9, g: 0x4d6484, w: 0xe0d0bc, b: 0xf0c14a, B: 0xffdf8a, l: 0xfff0c0, r: 0xe0564e, d: 0xb98a45, k: 0x2b3350 });
};

/** Straight up: a steep street with every house a step above the last. */
const climb = (b: Bitmap): void => {
  const H = b.h;
  const mid = 60;
  const crest = 34;
  const half = (y: number): number => lerp(5, 34, (y - crest) / (H - crest));
  // What stands at the very top.
  shrub(b, mid - 9, crest + 8, 9, 13);
  shrub(b, mid + 10, crest + 8, 8, 10);
  for (let y = crest; y < H; y++) {
    const k = half(y);
    const walk = 2 + k * 0.3;
    b.hline(Math.round(mid - k - walk), y, Math.round(2 * (k + walk)), (y - crest) % 6 === 5 ? PAVE[1] : PAVE[2]);
    b.hline(Math.round(mid - k), y, Math.round(2 * k), y < crest + 16 ? ROAD[3] : ROAD[2]);
    b.px(Math.round(mid - k) - 1, y, PAVE[4]);
    b.px(Math.round(mid + k), y, PAVE[4]);
    if ((y - crest) % 9 < 5) b.hline(mid, y, y > 90 ? 2 : 1, 0xe8c878);
  }
  const edge = (x: number): number => {
    for (let y = H - 1; y > crest; y--) if (mid - half(y) * 1.3 - 2 >= x) return y + 1;
    return crest;
  };
  const { butter, blue, pink, sage, lavender, mint, cream, coral } = COATS;
  for (const [dir, coats] of [[1, [mint, pink, cream, lavender]], [-1, [blue, coral, butter, sage]]] as const) {
    const xs = [0, 18, 31, 40, 47];
    const tops = dir > 0 ? [52, 34, 20, 12] : [44, 28, 18, 8];
    // The wall that looks at us over the roof of the house in front.
    for (let i = 3; i > 0; i--) {
      const c = coats[i]!;
      const w = xs[i]! - xs[i - 1]! + 2;
      const x = dir > 0 ? xs[i]! - w : b.w - xs[i]!;
      b.rect(x, tops[i]!, w, tops[i - 1]! - tops[i]! + 8, dir > 0 ? c.wall[3] : c.wall[2]).hline(x, tops[i]!, w, c.trim[4]).hline(x, tops[i]! + 1, w, c.trim[1]);
      if (w > 9) b.rect(x + (w >> 1) - 2, tops[i]! + 6, 4, 6, c.trim[3]).rect(x + (w >> 1) - 1, tops[i]! + 7, 2, 4, 0x5d7b96, MAT.window + 20 + i);
    }
    row(b, dir, coats, xs, tops, (d) => (d < 2 ? H : edge(d - 1)));
  }
  for (const [x, y, w, c] of [[50, 60, 6, 0xe8dccb], [73, 74, 8, 0xc9584c], [42, 88, 10, 0x6f9fb0], [83, 104, 13, 0xe0c27a]] as const) parked(b, x, y, w, c);
  b.rect(0, H - 2, b.w, 2, PAVE[3]).hline(0, H - 1, b.w, PAVE[1]);
};

/** A garden gate under roses, with the sky left open above it. */
const garden = (b: Bitmap): void => {
  const H = b.h;
  const [x0, w] = [27, 18];
  // Trees behind the hedge.
  shrub(b, 13, H - 14, 13, 20);
  shrub(b, 58, H - 12, 12, 15);
  for (const [x, y] of [[8, 22], [16, 30], [10, 38], [19, 20], [5, 32], [15, 14]] as const) b.oval(x, y, 1.6, 1.6, 0xf0a840).rect(x - 1, y - 1, 1, 1, 0xffd890);
  for (let x = 0; x < b.w; x++) {
    const top = H - 27 + (x % 9 === 0 || x % 9 === 8 ? 1 : 0);
    b.vline(x, top, 27, LEAF[1]).vline(x, top, 5, LEAF[2]).px(x, top, LEAF[3]);
    if (x % 5 === 2) b.hline(x, top + 9 + ((x * 3) % 8), 3, LEAF[2]);
  }
  // Path and steps through the gate.
  b.rect(x0, H - 32, w, 32, 0x9fbf8c).poly([[x0 + 7, H - 22], [x0 + 11, H - 22], [x0 + w, H], [x0, H]], STEP[3]);
  shrub(b, x0 + 4, H - 14, 4, 6, 0xb79ad8);
  shrub(b, x0 + 15, H - 14, 4, 5, 0xf0b840);
  // Pillars, the arch of roses, the iron gate standing open.
  for (const x of [x0 - 5, x0 + w]) b.rect(x, H - 36, 5, 36, STEP[2]).vline(x, H - 36, 36, STEP[4]).vline(x + 4, H - 35, 35, STEP[1]).rect(x - 1, H - 38, 7, 3, STEP[3]).hline(x - 1, H - 38, 7, STEP[4]);
  for (let k = 0; k <= 12; k++) {
    const a = Math.PI * (k / 12);
    shrub(b, x0 + w / 2 - Math.cos(a) * 12, H - 38 - Math.sin(a) * 13 + 4, 4, 4, k % 3 ? 0xe87f9c : 0xfff0dc);
  }
  for (let i = 0; i < 3; i++) b.vline(x0 + 1 + i * 2, H - 26 - i, 24 + i, IRON[2]);
  b.hline(x0, H - 22, 6, IRON[3]).hline(x0, H - 6, 6, IRON[2]);
  // A bed along the foot of the hedge.
  for (const [x, c] of [[4, 0xfff0dc], [12, 0x8fb4e0], [18, 0xe0564e], [54, 0xe0564e], [61, 0xfff0dc], [68, 0xb79ad8]] as const) shrub(b, x, H, 4.5, 3.8, c);
};

export const LOTS = {
  'rh-lot-view': { w: 144, h: 124, draw: view },
  'rh-lot-climb': { w: 120, h: 134, draw: climb },
  'rh-lot-stairs': { w: 96, h: 116, draw: stairs },
  'rh-lot-garden': { w: 72, h: 62, draw: garden },
  'rh-lot-crooked': { w: 144, h: 120, draw: crooked },
} as const;

export const drawLots = (atlas: Atlas): void => {
  for (const [name, { w, h, draw }] of Object.entries(LOTS)) {
    const b = new Bitmap(w, h);
    draw(b);
    atlas.add(name, b, w >> 1, h);
  }
};

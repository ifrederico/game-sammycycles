import type { Atlas } from '../../Atlas.ts';
import { Bitmap, mix } from '../../Bitmap.ts';
import { DEEP } from '../../BlockArt.ts';
import { BIG, paintText, textWidth } from '../../Font.ts';
import { Rng } from '../../../utils/Random.ts';
import { CREAM, RAIL, panes, through } from './Kit.ts';

const TAU = Math.PI * 2;

/** The cold Pacific, from the trough of a wave to the light that falls through its crest. */
export const SEA = { deep: 0x2a617f, low: 0x35758f, mid: 0x4a8fa0, green: 0x6fb3ac, thin: 0xa3d3c0, foam: 0xf3f6ee, shade: 0xc3dbdf, dim: 0x94bfca } as const;
export const SAND = { wet: 0x9d9a9b, damp: 0xbfab8f, dry: 0xdcc69c, light: 0xeddcb4, dark: 0xb79c78 } as const;

/** Width of every piece of water, and heights of the swell, of breaking waves and of the white water after them. */
export const WAVE_W = 256;
export const SWELL = [3, 4, 6] as const;
export const BREAKER = [8, 10, 12, 13, 12] as const;
/** How far the lip has come down in each of them: it begins as a few white tips, and runs along the wave until only a green shoulder is left. */
const PEEL = [-1.05, -0.72, -0.4, -0.12, 0.2] as const;
export const BORE = [8, 6, 4] as const;
export const FRAMES = 3;
/** Where along a breaking wave its shoulder is still green: that is where somebody rides it. */
export const SHOULDER = 150;

const make = (w: number, h: number, draw: (b: Bitmap) => void): Bitmap => {
  const b = new Bitmap(w, h);
  draw(b);
  return b;
};

/** Smooth, and the same at both ends of a tile. */
const wavy = (x: number, a: number, b: number, p: number): number => Math.sin((x / WAVE_W) * TAU * a + p) * 0.6 + Math.sin((x / WAVE_W) * TAU * b + p * 2.3) * 0.4;

/** A long back of water on its way in: light along the top, dark in front. */
const swell = (h: number): Bitmap => make(WAVE_W, h + 2, (b) => {
  for (let x = 0; x < WAVE_W; x++) {
    const n = wavy(x, 2, 5, h) * 0.5 + 0.55;
    const e = Math.max(0, Math.round(h * Math.min(1, n * 1.3)));
    if (e < 1) continue;
    const y = h - e;
    b.vline(x, y, e, SEA.low);
    b.px(x, y, e > 1 ? SEA.thin : SEA.mid);
    if (e > 3) b.px(x, y + 1, SEA.green);
    if (e > 2) b.vline(x, h - 1, 2, SEA.deep);
  }
});

/** The same wave when it feels the ground: it stands up, glows green and tips over from both sides. */
const breaker = (h: number, peel: number, n: number): Bitmap => make(WAVE_W, h + 3, (b) => {
  const rng = new Rng(h * 31 + n);
  for (let x = 0; x < WAVE_W; x++) {
    // How far the lip has come down: all the way at the ends, not at all at the shoulder.
    const d = Math.abs(((x - SHOULDER + WAVE_W * 1.5) % WAVE_W) - WAVE_W / 2) / (WAVE_W / 2);
    const fall = Math.min(1, Math.max(0, d * 1.75 + peel + wavy(x, 5, 11, 0) * 0.16 + wavy(x, 9, 17, n) * 0.05));
    const e = Math.max(3, Math.round(h * (0.8 + 0.2 * (1 - d)) + wavy(x, 3, 7, h) * 0.6));
    const y = h - e;
    for (let j = 0; j < e; j++) {
      const u = j / e;
      b.px(x, y + j, u < 0.2 ? SEA.thin : u < 0.45 ? SEA.green : u < 0.75 ? SEA.mid : SEA.low);
    }
    // Threads of foam are drawn up the face.
    if ((x + n) % 9 < 2 && fall < 0.3) for (let j = 2; j < e; j += 3) b.px(x + (j >> 2), y + j, SEA.dim);
    b.px(x, y, SEA.foam);
    const drop = Math.round(fall * e);
    for (let j = 0; j < drop; j++) {
      const lump = Math.sin((x + n * 5) * 0.55 + j * 1.3) + Math.sin(x * 0.23 - j * 0.8 + n * 2);
      b.px(x, y + j, j > drop - 3 && drop < e ? SEA.shade : lump < -1.05 ? SEA.shade : SEA.foam);
    }
    if (fall > 0.55) {
      b.px(x, h, (x + n * 3) % 7 < 5 ? SEA.foam : SEA.shade);
      if ((x * 7 + n * 11) % 13 < 5) b.px(x, h + 1, SEA.shade);
    } else b.px(x, h, SEA.deep);
  }
  // Spray torn off the crest by the wind from the land.
  for (let i = 0; i < 16 + peel * 12; i++) b.px(rng.int(0, WAVE_W - 1), rng.int(0, 2), SEA.foam);
});

/** What is left of it: a white roll with a bright top. */
const bore = (h: number, n: number): Bitmap => make(WAVE_W, h + 2, (b) => {
  for (let x = 0; x < WAVE_W; x++) {
    const e = Math.max(1, Math.round(h * (0.72 + wavy(x, 3, 9, n * 1.1 + h) * 0.4)));
    for (let j = 0; j < e; j++) {
      const u = j / e;
      b.px(x, h - e + j, u < 0.55 || (x + n * 4 + j) % 5 === 0 ? SEA.foam : SEA.shade);
    }
    b.px(x, h, (x + n * 5) % 11 < 7 ? SEA.dim : SEA.shade);
  }
});

/** Lace that the last wave has left on the water. */
const lace = (n: number): Bitmap => make(WAVE_W, 7, (b) => {
  for (let x = 0; x < WAVE_W; x++) {
    const y = 3 + Math.round(wavy(x, 3, 8, n * 2) * 2.4);
    if (wavy(x, 2, 5, n + 1) > -0.25) b.px(x, y, SEA.foam);
    if (wavy(x, 4, 9, n * 3) > 0.15) b.px(x, 6 - y, SEA.shade);
  }
});

/** The edge of the sea on the sand. Its upper part is thin water. */
const wash = (n: number): Bitmap => make(WAVE_W, 12, (b) => {
  for (let x = 0; x < WAVE_W; x++) {
    const e = 7 + Math.round(wavy(x, 3, 7, n * 0.5) * 2.6);
    b.vline(x, 0, e, 0x8fbcbf);
    if (wavy(x, 6, 13, n) > 0.1) b.px(x, Math.max(0, e - 5), SEA.shade);
    b.rect(x, e, 1, 2, SEA.foam).rect(x, e + 2, 1, 1, 0x8a868d);
    if (wavy(x, 9, 4, n) > 0.35) b.px(x, e - 1, SEA.foam);
  }
});

// ------------------------------------------------------------------------------------------ the open sea

/** A bank of fog that waits outside until the afternoon. */
const bank = (seed: number): Bitmap => make(300, 26, (b) => {
  const rng = new Rng(seed);
  const lumps = Array.from({ length: 22 }, () => ({ x: rng.int(24, 276), r: rng.int(7, 15) }));
  for (let x = 0; x < 300; x++) {
    const ends = Math.min(1, x / 60, (299 - x) / 60);
    let top = 5;
    for (const l of lumps) if (Math.abs(x - l.x) < l.r) top = Math.max(top, 6 + Math.sqrt(l.r ** 2 - (x - l.x) ** 2));
    const h = Math.round(Math.min(25, top) * Math.sqrt(ends));
    b.vline(x, 26 - h, h, 0xe9edf0);
    b.vline(x, 26 - Math.round(h * 0.55), Math.round(h * 0.55), 0xd3dde6);
    if (h > 3) b.vline(x, 26 - h, 2, 0xf9f7f1);
  }
});

/** Boxes from the other side of the ocean. */
const freighter = (b: Bitmap): void => {
  const box = [0xb4584c, 0x4f7f9a, 0xd29a4c, 0x6e9a86, 0xc7bfae];
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3 - (i % 4 === 2 ? 1 : 0); j++) b.rect(8 + i * 5, 9 - j * 3, 4, 3, box[(i * 2 + j * 3) % 5]!).hline(8 + i * 5, 11 - j * 3, 4, mix(box[(i * 2 + j * 3) % 5]!, 0x27365a, 0.3));
  b.rect(54, 1, 7, 11, 0xf2ead8).vline(60, 1, 11, 0xc4bfc0).hline(54, 3, 6, 0x4a5f80).hline(54, 6, 6, 0x9fb0bf).rect(56, 0, 2, 1, 0xb4584c);
  b.poly([[1, 11], [70, 11], [67, 18], [6, 18]], 0x3d5270).hline(1, 11, 69, 0x5d7390).rect(5, 16, 63, 2, 0x94504c);
};

type Stone = readonly [dark: number, low: number, mid: number, high: number, light: number];

/** Broken rock: facets around scattered points, each with a lit edge above and a crack below. The sea keeps its foot dark. */
const crag = (b: Bitmap, top: (x: number) => number, x0: number, x1: number, floor: number, seed: number, c: Stone, size: number): void => {
  const rng = new Rng(seed);
  const spots: { x: number; y: number; c: number }[] = [];
  for (let y = 0; y < floor + size; y += size * 0.8) {
    for (let x = x0 - size; x < x1 + size; x += size) spots.push({ x: x + rng.range(-0.45, 0.45) * size, y: y + rng.range(-0.4, 0.4) * size, c: rng.pick([c[2], c[2], c[2], c[3], mix(c[2], c[1], 0.6), c[1]]) });
  }
  // Layers dip a little towards the land, and are wider than high.
  const nearest = (x: number, y: number): number => {
    let best = 0;
    let least = Infinity;
    for (let i = 0; i < spots.length; i++) {
      const dx = x - spots[i]!.x;
      const d = Math.abs(dx) * 0.72 + Math.abs(y - spots[i]!.y + dx * 0.22) * 1.15;
      if (d < least) [least, best] = [d, i];
    }
    return best;
  };
  for (let x = x0; x < x1; x++) {
    const from = Math.round(top(x));
    for (let y = from; y < floor; y++) {
      const i = nearest(x, y);
      const wet = floor - y < 8;
      const tone = nearest(x, y + 1) !== i ? c[0] : nearest(x + 1, y) !== i ? c[1] : y < from + 2 || nearest(x, y - 2) !== i ? c[4] : nearest(x - 1, y) !== i ? c[3] : spots[i]!.c;
      b.px(x, y, wet ? mix(tone, c[0], 0.55) : tone);
    }
  }
};

const ROCK = [0x54495a, 0x75636a, 0x997f70, 0xb2977e, 0xcfb796] as const;
const SEAL_ROCK = [0x3d4056, 0x575a6b, 0x77767f, 0x9a9693, 0xc4bdb4] as const;

/** Foam round the foot of something that stands in the surf. */
const skirt = (b: Bitmap, x0: number, x1: number, y: number, n: number): void => {
  for (let x = x0; x < x1; x++) {
    const h = 2.4 + Math.sin(x * 0.31 + n * 2.1) * 1.5 + Math.sin(x * 0.13 + n) * 1.6;
    if (h > 0.6) b.vline(x, y - Math.round(h), Math.round(h) + 1, SEA.foam);
    b.px(x, y + 1, (x + n * 3) % 9 < 6 ? SEA.shade : SEA.dim);
  }
};

/** Three rocks that belong to the birds. */
const sealRocks = (n: number): Bitmap => make(132, 58, (b) => {
  const hump = (c: number, w: number, h: number, p: number) => (x: number): number => 54 - Math.max(0, h * (1 - Math.abs((x - c) / w) ** 2.6) + Math.sin(x * 0.7 + p) * 1.4 + Math.sin(x * 0.31) * 1.6);
  crag(b, hump(32, 29, 27, 1), 4, 61, 54, 4, SEAL_ROCK, 13);
  crag(b, hump(82, 25, 43, 2), 58, 107, 54, 9, SEAL_ROCK, 13);
  crag(b, hump(117, 13, 15, 3), 104, 130, 54, 12, SEAL_ROCK, 13);
  // What a hundred years of birds leave on a rock.
  for (const [x, y, w] of [[24, 27, 12], [74, 12, 15], [71, 17, 7], [112, 39, 7]] as const) for (let i = 0; i < w; i++) b.vline(x + i, y + ((i * 5) % 3), 3 + ((i * 7) % 5), 0xf4efe0);
  // Cormorants with their necks up, and one that dries its wings.
  const bird = (x: number, y: number, spread = false): void => {
    b.art(x, y, spread ? ['...k...', '...kk..', 'kk.k.kk', '.kkkkk.', '...k...', '...k...'] : ['.kk', '.k.', 'kk.', 'kk.', 'kk.', '.k.'], { k: 0x28304c });
  };
  for (const [x, y] of [[20, 21], [30, 21], [37, 22], [75, 5], [88, 6], [115, 33]] as const) bird(x, y);
  bird(80, 5, true);
  // Two sea lions asleep on the lowest ledge.
  for (const x of [12, 48]) b.art(x, 44, ['.kk......', 'kkkkkk...', '.kkkkkkkk', '..KKKKKkk'], { k: 0x7a5a4c, K: 0x573f42 });
  skirt(b, 0, 132, 55, n);
});

/** Breakfast with a view: a long white house on the last rock of the city. */
const restaurant = (b: Bitmap): void => {
  const W = b.w;
  const floor = b.h - 5;
  const cliff = (x: number): number => {
    const step = (a: number, z: number): number => Math.min(1, Math.max(0, (x - a) / (z - a)));
    const up = step(6, 74) ** 0.8 * 62;
    const down = step(212, W - 4) ** 1.5 * 58;
    return floor - 6 - up + down + Math.sin(x * 0.4) * 1.4 + Math.sin(x * 0.17) * 2;
  };
  crag(b, cliff, 2, W - 2, floor, 21, ROCK, 21);
  // Grass and ice plant hang over the edge.
  for (let x = 64; x < 226; x++) {
    const y = Math.round(cliff(x));
    const h = 3 + ((x * 7) % 5);
    b.vline(x, y - 1, h, (x * 3) % 7 < 2 ? 0xc56a92 : 0x7d9455).rect(x, y - 1, 1, 1, 0xa5b56a);
  }
  const base = floor - 66;
  const wall = (x: number, y: number, w: number, h: number): void => {
    b.rect(x, y, w, h, CREAM[2]).rect(x, y, 2, h, CREAM[4]).rect(x + w - 4, y, 4, h, CREAM[1]).rect(x - 2, y - 3, w + 4, 3, CREAM[3]).hline(x - 2, y - 3, w + 4, CREAM[4]).hline(x - 1, y, w + 2, CREAM[1]);
  };
  // Rows of windows, all of them towards the west.
  const row = (x: number, y: number, n: number, w: number, h: number, id: number): void => {
    for (let i = 0; i < n; i++) through(b, x + i * (w + 3), y, w, h, 'flat', CREAM, 0, (t) => panes(t, 1, 1, 0, id, DEEP));
  };
  wall(82, base - 30, 124, 36);
  wall(116, base - 56, 62, 24);
  row(87, base - 23, 10, 9, 14, 31);
  row(122, base - 50, 5, 8, 12, 33);
  b.rect(82, base - 5, 124, 11, CREAM[1]);
  for (let x = 88; x < 202; x += 12) b.rect(x, base - 4, 2, 10, CREAM[0]);
  // Terrace, parasols, and a flag that knows where the wind comes from.
  b.rect(58, base, 26, 6, CREAM[2]).hline(58, base, 26, CREAM[4]).rect(58, base + 5, 26, 2, CREAM[0]);
  for (let x = 58; x < 84; x += 4) b.vline(x, base - 8, 8, RAIL[3]);
  b.hline(58, base - 8, 26, RAIL[4]);
  for (const [x, c] of [[64, 0xd9685a], [76, 0x5b93b5]] as const) b.vline(x, base - 13, 12, CREAM[0]).poly([[x - 6, base - 12], [x + 0.5, base - 18], [x + 7, base - 12]], c).hline(x - 6, base - 12, 13, mix(c, 0x27365a, 0.3));
  b.vline(196, base - 58, 27, CREAM[1]).rect(197, base - 58, 13, 7, 0xd9685a).rect(197, base - 56, 13, 2, CREAM[3]);
  const word = 'OYSTERS';
  b.rect(118, base - 71, 58, 11, 0x35678a).hline(118, base - 71, 58, 0x6e9fb8).hline(118, base - 60, 58, 0x274c6b);
  for (const x of [124, 146, 169]) b.vline(x, base - 60, 2, RAIL[1]);
  paintText(b, 147 - (textWidth(BIG, word) >> 1), base - 69, word, 0xfff3d9, BIG);
};

/** Marram grass on the last dune before the road. It throws a cool shadow on the beach behind it. */
const ridge = (b: Bitmap): void => {
  const rng = new Rng(5);
  const line = (x: number): number => 17 + Math.sin((x / b.w) * TAU * 2) * 5 + Math.sin((x / b.w) * TAU * 5 + 1) * 3;
  for (let x = 0; x < b.w; x++) {
    const h = Math.round(line(x));
    const y = b.h - h;
    for (let j = 0; j < h; j++) {
      // The shaded side leans with the dune.
      const at = x - j * 0.9;
      const lee = line(at + 2) < line(at - 2) - 0.25;
      const ripple = j > 5 && j % 5 === 1 && (x + j * 3) % 17 < 9;
      b.px(x, y + j, j < 2 ? SAND.light : lee ? (ripple ? SAND.dark : mix(SAND.dry, SAND.dark, 0.5)) : ripple ? SAND.light : SAND.dry);
    }
  }
  for (const c of [22, 58, 92, 139, 170, 224]) {
    for (let i = 0; i < 13; i++) {
      const x = c + rng.int(-8, 8);
      const y = b.h - Math.round(line(x)) + 2;
      b.line(x, y, x + rng.int(1, 5), y - rng.int(6, 11), [0x6e8258, 0x8d9a62, 0xb9b472][i % 3]!);
    }
  }
};

const BLACK = 0x2b3350;

export const drawShore = (atlas: Atlas): void => {
  SWELL.forEach((h, i) => atlas.add(`ob-swell-${i}`, swell(h), 0, h));
  for (let n = 0; n < FRAMES; n++) {
    BREAKER.forEach((h, i) => atlas.add(`ob-breaker-${i}-${n}`, breaker(h, PEEL[i]!, n), 0, h));
    BORE.forEach((h, i) => atlas.add(`ob-bore-${i}-${n}`, bore(h, n), 0, h));
    atlas.add(`ob-lace-${n}`, lace(n), 0, 3);
    atlas.add(`ob-wash-${n}`, wash(n), 0, 8);
  }
  atlas.add('ob-ridge', make(256, 36, ridge), 0, 35);
  for (const n of [0, 1]) {
    atlas.add(`ob-bank-${n}`, bank(3 + n * 8));
    atlas.add(`ob-rocks-${n}`, sealRocks(n), 66, 55);
  }
  atlas.add('ob-freighter', make(72, 18, freighter));
  atlas.add('ob-oysters', make(260, 152, restaurant), 130, 147);
  for (let n = 0; n < 2; n++) atlas.add(`ob-spray-${n}`, make(260, 9, (b) => skirt(b, 0, 260, 7, n)), 130, 7);
  // Out there, waiting for the next one.
  atlas.add('ob-sit-0', make(11, 9, (b) => b.art(0, 0, ['....hh.....', '....ss.....', '...kkk.....', '...kkkk....', '...kkk.....', '...kkk.....', 'wwwwwwwwwyy', '..k..k.....'], { h: 0x6b4438, s: 0xe3a877, k: BLACK, w: 0xfff3d9, y: 0xf0b840 })), 5, 7);
  atlas.add('ob-sit-1', make(11, 9, (b) => b.art(0, 0, ['.....yy....', '.....ss....', '....kkk....', '...skkk....', '....kkk....', '....kkk....', 'rrrrrrrrrww', '...k..k....'], { h: 0x6b4438, s: 0xf0b08c, k: BLACK, w: 0xfff3d9, y: 0xe8c46a, r: 0xe0705a })), 5, 7);
  atlas.add('ob-ride-0', make(19, 16, (b) => b.art(0, 0, [
    '.........hhh.......', '.........hss.......', '.........sss.......', '..kkk...kkkk.......', '.....kkkkkkkkkk....', '........kkkk...kkk.', '.......kkkkk.......', '......kkkkkk.......',
    '.....kkkk.kkk......', '.....kkk...kkk.....', '....kkk.....kk.....', '....kk.....kkk.....', 'ww..kkk....kkkk..w.', '.wwwwwwwwwwwwwwwww.', '...yyyyyyyyyyyyy...'], { h: 0x6b4438, s: 0xe3a877, k: BLACK, w: 0xfff3d9, y: 0xf0b840 })), 9, 14);
  atlas.add('ob-ride-1', make(19, 16, (b) => b.art(0, 1, [
    '........hhh........', '........hss........', '........sss........', '.......kkkk........', '..kkkkkkkkkkkk.....', '.......kkkk..kkk...', '......kkkkk........', '.....kkkkkkk.......',
    '....kkkk.kkkk......', '....kkk....kkk.....', '....kkk....kkk.....', 'ww..kkkk...kkkk..w.', '.wwwwwwwwwwwwwwwww.', '...yyyyyyyyyyyyy...'], { h: 0x6b4438, s: 0xe3a877, k: BLACK, w: 0xfff3d9, y: 0xf0b840 })), 9, 14);
  // Small people on a wide beach: hands in the pockets of thick jumpers, and one with a line in his hand.
  const folk = { h: 0x5b4038, s: 0xe3a877, r: 0xc4604c, R: 0xe08a6c, b: 0x46587f, B: 0x6d83a8, y: 0xe0b04c, k: 0x323c5a, g: 0x5f8f86, d: 0x9a6a4a };
  atlas.add('ob-far-0', make(15, 17, (b) => b.art(0, 0, ['..yyy....hhh...', '..yyy....hhh...', '..sss....sss...', '..rRr....gGg...', '.rrRRr..ggGGg..', '.rrRRr..ggGGg..', '.rrRRr..ggGGg..', '.rrrrr..ggggg..', '..kkk....bbb...', '..kkk....bbb...', '..k.k....b.b...', '..k.k....b.b...', '..k.k....b.b...', '..kk.k...bb.b..'], { ...folk, G: 0x86b3a6 })), 7, 14);
  atlas.add('ob-far-1', make(12, 17, (b) => b.art(0, 0, ['...hhh......', '...hhs......', '...sss....s.', '..bBBb..bb..', '.bbBBbbbb...', '.bbBBbb.....', '.bbBBb......', '.bbbbb......', '..kkk.......', '..kkk.......', '..k.k.......', '..k..k......', '.k...k......', '.kk..kk.....'], folk)), 4, 14);
  atlas.add('ob-far-2', make(13, 10, (b) => b.art(0, 0, ['..........dd.', 'd........dddd', '.d.......ddd.', '.ddddddddd...', '.dddddddd....', '.d.d...d.d...', 'd...d.d...d..'], folk)), 6, 7);
  // Sandpipers have one job: not to get their feet wet.
  const piper = { b: 0x8b7a74, w: 0xf6efe0, k: 0x3a3a4c };
  atlas.add('ob-piper-0', make(9, 8, (b) => b.art(0, 0, ['.....bb..', '.....bkkk', 'bbbbbb...', '.bwwww...', '..www....', '..k.k....', '.k...k...'], piper)), 4, 6);
  atlas.add('ob-piper-1', make(9, 8, (b) => b.art(0, 0, ['.....bb..', '.....bkkk', 'bbbbbb...', '.bwwww...', '..www....', '...kk....', '...k.k...'], piper)), 4, 6);
  atlas.add('ob-drift', make(26, 8, (b) => b.art(0, 0, ['...................hh.....', '..hhh............hmm......', 'hhmmmhhhhhhhhhhhhmmd......', '.ddmmmmmmmmmmmmmmmmhhhh...', '...ddddddddddddmmdddmmmmh.', '..............ddd...dddd..'], { h: 0xc9b69b, m: 0x9c8570, d: 0x6b5a5a })));
};

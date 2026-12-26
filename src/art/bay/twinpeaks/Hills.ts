import type { Atlas } from '../../Atlas.ts';
import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { TAU, lerp, mod, smoothstep } from '../../../utils/Math.ts';
import { WIDE, chance, crown, dab, soft } from './Brush.ts';

/** Dry grass from shadow to sun, the red chert under it, and the brush in the gullies. */
const GRASS = [0x94694a, 0xb5854e, 0xd2a358, 0xe6bf6e, 0xf6dc93] as const;
const CHERT = [0x7d4b4c, 0xa35f50, 0xc57f60, 0xe2a67c] as const;
const BRUSH = [0x4f5a48, 0x6c7450, 0x91925c] as const;
const GUM = [0x3f5650, 0x587059, 0x7f8d60] as const;

/**
 * A hillside: spurs run down from the crest, one side of each in the sun and the other in its shadow. `round` is the
 * number of cells after which the folds repeat, for hills that go round.
 */
const hillside = (b: Bitmap, top: (x: number) => number, cell: number, round: number, salt: number, lean = 0.35): void => {
  const relief = (x: number, d: number): number => {
    const u = (x + d * lean) / cell;
    const amp = smoothstep(-4, 26, d);
    return amp * (soft(u, d / 130, round, salt) + 0.3 * soft(u * 2 + d / 60, d / 70, round * 2, salt + 1));
  };
  for (let x = 0; x < b.w; x++) {
    const y0 = Math.round(top(x));
    for (let y = Math.max(0, y0); y < b.h; y++) {
      const d = y - top(x);
      const fall = top(x + 5) - top(x - 5);
      // Slopes that look to the left look at the sun.
      let lit = (relief(x + 3, d) - relief(x - 3, d)) * 5.2 - fall * 0.06 + 0.35 - d * 0.0035;
      if (y - y0 < 2) lit += 0.55;
      b.px(x, y, GRASS[lit > 0.95 ? 4 : lit > 0.42 ? 3 : lit > -0.18 ? 2 : lit > -0.72 ? 1 : 0]!);
    }
  }
};

/** Without them a slope would be a dune: tussocks all over it, denser in the hollows, and a fringe along the crest. */
const tussocks = (b: Bitmap, top: (x: number) => number, n: number, salt: number): void => {
  for (let i = 0; i < n; i++) {
    const x = Math.floor(chance(i, salt) * b.w);
    const y = Math.floor(top(x) + 5 + chance(i, salt + 1) ** 1.3 * (b.h - top(x) - 6));
    const c = b.get(x, y);
    if (c < 0) continue;
    const dry = soft(x / 40, y / 14, b.w / 40, salt + 2);
    const [dark, light] = dry > 0.55 ? [mix(c, 0x6d6a42, 0.42), mix(c, 0xc9bd6a, 0.5)] : [mix(c, 0x7d5638, 0.34), mix(c, 0xffecb0, 0.42)];
    const w = 2 + (i % 3);
    for (let k = 0; k < w; k++) dab(b, x + k, y - ((k + i) % 2), 1, 2 - (k === w - 1 ? 1 : 0), k < w / 2 ? light : dark);
  }
  for (let x = 0; x < b.w; x++) {
    const h = Math.floor(chance(x >> 1, salt + 3) * 3.4);
    for (let j = 1; j <= h; j++) dab(b, x, Math.round(top(x)) - j, 1, 1, j === h && x % 2 ? GRASS[4] : GRASS[3]);
  }
};

/** A footpath, one pale line trodden into the grass. */
const path = (b: Bitmap, top: (x: number) => number, x0: number, x1: number, deep: number): void => {
  for (let x = x0; x < x1; x++) {
    const t = (x - x0) / (x1 - x0);
    const y = Math.round(top(mod(x, b.w)) + 3 + deep * t + Math.sin(t * 9) * 3);
    dab(b, x, y, 1, 2, 0xf3d9a4);
    dab(b, x, y + 2, 1, 1, 0xa9794f);
  }
};

/** An outcrop: red beds tilted the same way, broken into blocks, a few of them loose in the grass below. */
const rocks = (b: Bitmap, x: number, y: number, w: number, h: number, salt: number): void => {
  const crag = (u: number): number => h * (1 - Math.abs(u * 2 - 1 + 0.25) ** 1.8 * 0.72) * (0.72 + 0.4 * chance(Math.floor(u * w / 5), salt));
  for (let i = 0; i < w; i++) {
    const tall = Math.round(crag(i / w));
    const step = tall - Math.round(crag((i + 1.5) / w));
    for (let j = 0; j < tall; j++) {
      const bed = Math.floor((j + i * 0.55) / 3.4 + salt);
      const joint = (j + i * 0.55 + salt * 3.4) % 3.4 < 1;
      const c = j >= tall - 1 ? 3 : joint ? 0 : step > 1 ? 0 : chance(bed, Math.floor(i / 6) + salt) > 0.55 ? 2 : 1;
      dab(b, x + i, y - j, 1, 1, CHERT[c]!);
    }
  }
  for (let i = 0; i < 4; i++) dab(b, x + chance(i, salt) * w, y + 2 + i * 1.5, 3, 2, CHERT[i % 2 ? 1 : 2]!);
};

const shrubs = (b: Bitmap, x: number, y: number, n: number, salt: number, size = 1): void => {
  for (let i = 0; i < n; i++) {
    const r = (3 + chance(i, salt) * 4) * size;
    crown(b, x + (chance(i, salt + 1) - 0.5) * n * 7 * size, y + (chance(i, salt + 2) - 0.5) * 7, r, r * 0.72, BRUSH);
  }
};

// ------------------------------------------------------------------------------------------ the ridge in front

const RIDGE_H = 154;
const ridgeTop = (x: number): number => {
  const w = (n: number, p: number): number => Math.sin((x / WIDE) * TAU * n + p);
  return 38 - 17 * w(2, 0.4) - 9 * w(3, 2.2) - 3 * w(7, 1);
};

/** Height of the crest over the foot of the strip, for whoever stands up there. */
export const crest = (x: number): number => RIDGE_H - Math.round(ridgeTop(mod(x, WIDE)));

const ridge = (): Bitmap => {
  const b = new Bitmap(WIDE, RIDGE_H);
  hillside(b, ridgeTop, 40, WIDE / 40, 210);
  tussocks(b, ridgeTop, 1500, 230);
  path(b, ridgeTop, 372, 470, 46);
  path(b, ridgeTop, 20, 92, 34);
  for (const [x, dy, w, h] of [[96, 9, 26, 11], [352, 20, 22, 9], [560, 7, 30, 13]] as const) {
    rocks(b, x, Math.round(ridgeTop(x + w / 2)) + dy, w, h, x);
    shrubs(b, x + w + 4, ridgeTop(x + w) + dy, 2, x);
  }
  for (const [x, dy, n] of [[30, 26, 4], [190, 14, 5], [262, 34, 4], [430, 16, 6], [505, 38, 4], [622, 30, 3], [140, 44, 5], [330, 52, 6], [398, 40, 3], [236, 60, 5], [580, 48, 5], [66, 62, 6]] as const) shrubs(b, x, ridgeTop(x) + dy, n, x);
  return b;
};

// ------------------------------------------------------------------------------------------ the two peaks

export const PEAKS = { w: 460, h: 158 } as const;
const hump = (x: number, at: number, w: number, h: number): number => h * Math.exp(-(Math.abs((x - at) / w) ** 2.3));
const peaksTop = (x: number): number => {
  const [a, c] = [hump(x, 142, 88, 124), hump(x, 312, 84, 138)];
  return PEAKS.h - Math.max(a, c) - 0.3 * Math.min(a, c) - 1.2 * Math.sin(x * 0.09);
};

/** The road that winds round them, as places in the picture. The headlights on it follow the same line. */
export const WINDING: readonly (readonly [x: number, y: number])[] = [
  [46, 146], [90, 132], [140, 122], [190, 114], [226, 100], [212, 90], [170, 84], [150, 76], [176, 70], [214, 70], [250, 78], [300, 88], [350, 100], [392, 126],
];

const peaks = (): Bitmap => {
  const b = new Bitmap(PEAKS.w, PEAKS.h);
  hillside(b, peaksTop, 44, 999, 310, 0.2);
  tussocks(b, peaksTop, 1100, 320);
  for (const [x, y, w, h] of [[118, 52, 30, 13], [282, 40, 36, 14], [330, 74, 20, 8]] as const) rocks(b, x, y, w, h, x);
  for (const [x, y, n] of [[92, 104, 5], [236, 124, 6], [268, 62, 3], [344, 84, 4], [180, 100, 3], [306, 118, 5]] as const) shrubs(b, x, y, n, x);
  for (let i = 1; i < WINDING.length; i++) {
    const [x0, y0] = WINDING[i - 1]!;
    const [x1, y1] = WINDING[i]!;
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= n; k++) {
      const x = Math.round(lerp(x0, x1, k / n));
      const y = Math.round(lerp(y0, y1, k / n));
      if (b.mat(x, y - 2) === 0) continue;
      b.vline(x, y - 1, 4, 0x8f7f86);
      b.px(x, y - 2, 0xf3dba6);
      b.px(x, y + 3, 0x7d5648);
      if (k % 9 === 0) b.px(x, y + 1, 0xe9cf8f);
    }
  }
  return b;
};

// ------------------------------------------------------------------------------------------ the mast on the next hill

const wood = (): Bitmap => {
  const b = new Bitmap(300, 84);
  const top = (x: number): number => 84 - 70 * Math.max(0, Math.cos(((x - 150) / 152) * (Math.PI / 2))) ** 0.75;
  for (let row = 8; row < 100; row += 5) {
    for (let x = -4; x < 304; x += 7) {
      const at = x + (chance(x, row) - 0.5) * 6;
      const y = row + (chance(x, row + 1) - 0.5) * 4;
      if (y < top(at) + 3 || at < 5 || at > 294) continue;
      const r = 5 + chance(x, row + 2) * 4;
      // The side away from the sun is darker as a whole.
      const shade = at > 150 + chance(x, row + 3) * 70 ? 0.3 : at > 90 + chance(x, row + 3) * 50 ? 0.12 : 0;
      crown(b, at, y, r, r * 0.8, [mix(GUM[0], 0x33405a, shade), mix(GUM[1], 0x33405a, shade), mix(GUM[2], GUM[1], shade * 2.2)]);
    }
  }
  return b;
};

const MAST = { w: 78, h: 172 } as const;
/** Tips of the prongs and corners of the waist, where the lamps blink: places in the picture of the mast. */
export const LAMPS: readonly (readonly [x: number, y: number])[] = [[16, 1], [39, 5], [62, 1], [25, 88], [52, 88]];
export const MAST_FOOT = [39, MAST.h] as const;

/** Three legs that lean together to a waist, part again, and carry three prongs. Bands of red and white all the way up. */
const mast = (): Bitmap => {
  const b = new Bitmap(MAST.w, MAST.h);
  const RED = [0xf0835c, 0xcc4f3d, 0x93404a] as const;
  const WHITE = [0xfffae8, 0xe6d5c6, 0xa9989f] as const;
  const half = (y: number): number => (y < 52 ? 23 : y < 88 ? lerp(23, 14, (y - 52) / 36) : lerp(14, 32, ((y - 88) / 84) ** 1.12));
  const band = (y: number): typeof RED | typeof WHITE => (Math.floor((y + 6) / 19) % 2 ? WHITE : RED) as typeof RED;
  const beam = (y: number, h: number): void => {
    const w = Math.round(half(y));
    const t = band(y);
    b.rect(39 - w, y, w * 2, 1, t[0]);
    b.rect(39 - w, y + 1, w * 2, 1, t[1]);
    b.rect(39 - w, y + h, w * 2, 1, t[2]);
    // Lattice between its two chords.
    for (let x = -w; x < w; x++) for (let j = 2; j < h; j++) if ((x + j) % (h - 1) === 0 || (((x - j) % (h - 1)) + h - 1) % (h - 1) === 0) b.px(39 + x, y + j, t[1]);
  };
  // The third leg stands behind the other two.
  for (let y = 52; y < MAST.h; y++) b.rect(38, y, 2, 1, band(y)[2]);
  // Long stays cross the bays.
  for (const [y0, y1] of [[92, 114], [119, 141], [146, 170]] as const) {
    for (let y = y0; y < y1; y++) {
      const t = (y - y0) / (y1 - y0);
      for (const s of [-1, 1]) b.px(39 + Math.round(s * lerp(-half(y0), half(y1), t)), y, mix(band(y)[1], 0xb9a29b, 0.4));
    }
  }
  for (const [y, h] of [[50, 5], [68, 3], [86, 5], [114, 4], [141, 4]] as const) beam(y, h);
  for (let y = 50; y < MAST.h; y++) {
    const w = half(y);
    const t = band(y);
    const thick = y > 122 ? 4 : 3;
    for (const s of [-1, 1]) {
      const x = Math.round(39 + s * w - thick / 2);
      b.rect(x, y, thick, 1, t[1]);
      b.px(x, y, t[0]);
      b.px(x + thick - 1, y, t[2]);
    }
  }
  // The prongs: thick aerials that get thinner in steps.
  for (const [x, top] of [[16, 1], [39, 5], [62, 1]] as const) {
    for (let y = top; y < 52; y++) {
      const t = band(y);
      const w = y < top + 9 ? 1 : y < top + 24 ? 2 : 4;
      const l = x - (w >> 1);
      b.rect(l, y, w, 1, t[1]);
      b.px(l, y, t[0]);
      if (w > 2) b.px(l + w - 1, y, t[2]);
    }
  }
  return b;
};

// ------------------------------------------------------------------------------------------ fog

/** Glowing where the low sun meets it, mauve where it lies in its own shadow. */
const FOG = [0xc4aebf, 0xe4cbc3, 0xf9e6cc, 0xfff7e2] as const;

/** One billow. Its lower edge frays, so that many of them flow into one another. */
const billow = (w: number, h: number, salt: number): Bitmap => {
  const b = new Bitmap(w, h);
  const lumps = Array.from({ length: 5 + Math.floor(w / 14) }, (_, i, ) => {
    const u = (i + 0.5) / (5 + Math.floor(w / 14));
    const r = h * (0.26 + 0.2 * chance(i, salt)) * (0.55 + Math.sin(u * Math.PI) * 0.65);
    return [lerp(h * 0.3, w - h * 0.3, u), h * 0.66 - Math.sin(u * Math.PI) * h * 0.14 + chance(i, salt + 1) * 3, r * 1.35, r] as const;
  });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let best = -1;
      let tone = 0;
      for (const [cx, cy, rx, ry] of lumps) {
        const u = (x + 0.5 - cx) / rx;
        const v = (y + 0.5 - cy) / ry;
        const d = 1 - u * u - v * v;
        if (d <= 0 || d < best) continue;
        best = d;
        const lit = -u * 0.45 - v * 0.95;
        tone = lit > 0.62 ? 3 : lit > 0.12 ? 2 : lit > -0.4 ? 1 : 0;
      }
      if (best < 0) continue;
      // Rags at the lower edge.
      if (y > h * 0.8 && (x + y) % 2 && best < 0.35) continue;
      b.px(x, y, FOG[tone]!);
    }
  }
  return b;
};

export const drawHills = (atlas: Atlas): void => {
  atlas.add('tp-ridge', ridge(), 0);
  atlas.add('tp-peaks', peaks());
  atlas.add('tp-wood', wood());
  atlas.add('tp-mast', mast());
  for (const [i, [w, h]] of ([[34, 18], [54, 24], [80, 30], [116, 36]] as const).entries()) atlas.add(`tp-fog-${i}`, billow(w, h, 60 + i * 7), w >> 1, h - 6);
  const lamp = new Bitmap(5, 5).rect(1, 0, 3, 5, 0xf2543c, MAT.glow).rect(0, 1, 5, 3, 0xf2543c, MAT.glow).rect(1, 1, 3, 3, 0xff8a62, MAT.glow).rect(2, 2, 1, 1, 0xfff0d6, MAT.glow);
  atlas.add('tp-lamp', lamp, 2, 2);
};

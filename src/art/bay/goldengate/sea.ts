import { Bitmap, mix } from '../../Bitmap.ts';
import { R, ramp, type Ramp } from '../../Palette.ts';

/** Boxes on the freighter: colours that have seen some weather. None of them is Sammy's red. */
const BOXES = [0xc9824e, 0x5f8f9a, 0xb7a26a, 0x7d84a8, 0x8fa37a, 0xcab7a0, 0xa8635a].map((c) => ramp(c));
const HULL: Ramp = ramp(0x44567c);

/** A container ship on its way out to sea, seen from above the water line. */
export const freighter = (): Bitmap => {
  const b = new Bitmap(236, 66);
  const water = 65;
  const rail = 38;
  // Hull: a raked bow on the right, a square stern on the left.
  b.poly([[4, rail], [206, rail], [212, rail - 6], [234, rail - 8], [218, water + 1], [10, water + 1]], HULL[2]);
  b.poly([[206, rail], [212, rail - 6], [234, rail - 8], [227, rail + 8], [206, rail + 8]], HULL[3]);
  for (let y = 56; y < 62; y++) for (let x = 0; x < b.w; x++) if (b.mat(x, y)) b.px(x, y, y < 57 ? 0xe9d9c0 : 0x9a4a4a);
  for (let y = 62; y < b.h; y++) for (let x = 0; x < b.w; x++) if (b.mat(x, y)) b.px(x, y, 0x6b3546);
  b.hline(4, rail, 202, HULL[4]).line(212, rail - 6, 234, rail - 8, HULL[4]).rect(5, rail + 3, 196, 1, HULL[1]).rect(222, rail - 2, 4, 3, HULL[1]);
  // Boxes in stacks, all of the same size, with gaps where the cranes reach in.
  for (let i = 0; i < 15; i++) {
    const x = 50 + i * 10 + Math.floor(i / 3) * 1;
    const high = [4, 4, 5, 5, 5, 4, 5, 5, 4, 4, 5, 4, 4, 3, 3][i]!;
    for (let j = 0; j < high; j++) {
      const c = BOXES[(i * 3 + j * 5 + ((i * j) % 4)) % BOXES.length]!;
      const y = rail - 6 * (j + 1);
      b.rect(x, y, 9, 6, c[2]).hline(x, y, 9, c[3]).vline(x, y, 6, c[4]).vline(x + 8, y, 6, c[1]).hline(x, y + 5, 9, c[1]).vline(x + 3, y + 1, 4, mix(c[2], c[1], 0.5)).vline(x + 6, y + 1, 4, mix(c[2], c[1], 0.5));
    }
  }
  // The house where the crew lives, and the funnel behind it.
  b.rect(20, 8, 24, rail - 8, 0xefe2cc).rect(38, 8, 6, rail - 8, 0xb4a6b4).vline(20, 8, rail - 8, 0xfff3d9);
  b.rect(16, 6, 32, 3, 0xfff3d9).hline(16, 9, 32, 0xa496aa).rect(20, 10, 22, 3, 0x46587c);
  for (let y = 17; y < rail - 2; y += 6) for (let x = 23; x < 37; x += 4) b.rect(x, y, 2, 2, 0x5d6f90);
  b.rect(8, 16, 9, rail - 16, HULL[2]).vline(8, 16, rail - 16, HULL[4]).rect(14, 16, 3, rail - 16, HULL[1]).rect(8, 19, 9, 4, R.taxi[2]);
  b.vline(32, 0, 6, 0x7b7390).hline(29, 2, 7, 0x7b7390);
  b.vline(216, 12, 20, 0x7b7390).hline(213, 16, 7, 0x7b7390);
  return b;
};

/** An old three-master. Her hull lies in the fog; what stands out of it are masts, yards and rolled sails. */
export const masts = (): Bitmap => {
  const b = new Bitmap(104, 92);
  const wood = 0x5a4350;
  const light = 0x9c7468;
  const rope = 0x8d7384;
  for (const [x, top] of [[24, 16], [50, 4], [76, 12]] as const) {
    b.line(x, top + 6, x - 13, 84, rope).line(x, top + 6, x + 14, 84, rope);
    b.rect(x, top, 2, 90 - top, wood).vline(x, top, 90 - top, light);
    for (const [y, half] of [[top + 12, 8], [top + 25, 11], [top + 40, 14]] as const) {
      b.rect(x - half, y, half * 2 + 2, 2, wood);
      for (let i = -half + 1; i < half; i += 4) b.rect(x + i, y + 1, 3, 2, 0xf6e6cc).px(x + i + 2, y + 2, 0xc4abb0);
    }
    b.rect(x + 2, top, 5, 2, R.terracotta[2]);
  }
  b.line(77, 30, 103, 74, rope).line(77, 46, 103, 74, rope).line(80, 82, 103, 73, wood);
  b.rect(8, 80, 78, 12, 0x4a4060).hline(8, 80, 78, 0xe9d9c0).poly([[86, 80], [94, 78], [86, 92]], 0x4a4060).rect(4, 76, 14, 16, 0x4a4060).hline(4, 76, 14, 0xe9d9c0);
  return b;
};

/** A whale goes down: its back, the tail as it rises, the tail in full, and what is left. */
export const whale = (f: number): Bitmap => {
  const b = new Bitmap(46, 34);
  const c = 0x4c5878;
  const l = 0x7f8fae;
  const foam = 0xf6ecdc;
  if (f === 0) {
    b.oval(23, 33, 18, 7, c).hline(14, 27, 14, l).hline(11, 28, 8, l).poly([[27, 27], [32, 23], [33, 28]], c);
  } else if (f === 3) {
    for (const [x, y, w] of [[13, 30, 20], [9, 32, 30]] as const) b.hline(x, y, w, foam);
  } else {
    const y = f === 1 ? 15 : 5;
    b.poly([[20, y + 4], [26, y + 4], [31, 34], [14, 34]], c).line(20, y + 6, 15, 33, l);
    // Two flukes with a notch between them, water running off their tips.
    b.poly([[23, y + 7], [13, y + 6], [3, y - 3], [12, y - 2], [23, y + 3], [34, y - 2], [43, y - 3], [33, y + 6]], c);
    b.line(4, y - 3, 13, y - 1, l).line(13, y - 1, 22, y + 3, l).line(25, y + 3, 33, y - 1, l);
    if (f === 2) for (const [x, k] of [[6, 4], [8, 9], [39, 5], [37, 11]] as const) b.vline(x, y + k, 2, foam);
  }
  b.hline(6, 33, 34, foam).hline(10, 32, 8, foam).hline(30, 32, 7, foam);
  return b;
};

/** A pelican from the side, looking to the right: the long bill, the neck laid back, broad wings. `f` 0 glides, 1 and 2 beat. */
export const pelican = (f: number): Bitmap => {
  const b = new Bitmap(30, 18);
  const d = 0x5b4d5e;
  const m = 0x86707a;
  const l = 0xcbb0a4;
  b.oval(13, 10, 6, 2.6, m).hline(9, 8, 7, l).rect(5, 10, 4, 1, d);
  b.rect(17, 8, 4, 3, m).hline(17, 10, 6, d).rect(20, 6, 4, 3, 0xf4e5c3).hline(20, 9, 3, d).hline(22, 7, 1, d).hline(24, 8, 6, 0xd08a48).hline(23, 9, 6, 0x9a5a44);
  if (f === 0) b.poly([[16, 9], [10, 9], [1, 4], [6, 4]], d).line(2, 4, 13, 8, l);
  else if (f === 1) b.poly([[16, 9], [9, 9], [4, 0], [9, 1]], d).line(5, 0, 12, 8, l);
  else b.poly([[16, 10], [9, 10], [5, 17], [9, 17]], d).line(10, 11, 7, 16, m);
  return b;
};

/** A canopy like a slice of melon, thin lines, and somebody sitting under it. */
export const paraglider = (i: number): Bitmap => {
  const b = new Bitmap(44, 42);
  const [a, c] = ([[0xf0c04c, 0xfff3d9], [0x4f9aa6, 0xf4d9b0]] as const)[i]!;
  for (const x of [4, 13, 22, 31, 40]) b.line(x, 9, 22, 30, 0x8f7c96);
  for (let x = 1; x < 43; x++) {
    const u = (x + 0.5 - 22) / 21.5;
    const top = 1 + Math.round(12 * u * u);
    const tone = Math.floor((u + 1) * 3.5) % 2 ? c : a;
    b.rect(x, top, 1, 7 - Math.round(3 * u * u), tone).hline(x, top, 1, mix(tone, 0xfff8e8, 0.6)).px(x, top + 6 - Math.round(3 * u * u), mix(tone, 0x5a4470, 0.45));
  }
  b.rect(19, 32, 6, 6, 0x4f5a88).vline(19, 32, 6, 0x7f8ab4).rect(20, 28, 5, 4, 0xe8b48e).vline(22, 29, 2, 0x2a2c4a).vline(24, 29, 2, 0x2a2c4a).rect(19, 26, 6, 3, 0xf4e5c3).rect(24, 36, 7, 3, 0x3a4164).rect(30, 37, 3, 2, 0xf4e5c3);
  return b;
};

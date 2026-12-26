import { limb, type Tone } from '../../Figure.ts';
import { Bitmap, mix } from '../../Bitmap.ts';

/** The painted walls. Flat, fearless colour in big shapes: they have to be read in half a second from a bicycle. */

type Paint = (b: Bitmap) => void;

const PLUM = 0x3a1a4e;
const rays = (b: Bitmap, cx: number, cy: number, n: number, a: number, z: number, turn = 0): void => {
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      const t = (Math.atan2(y + 0.5 - cy, x + 0.5 - cx) / (Math.PI * 2) + 1 + turn) * n;
      b.px(x, y, Math.floor(t) % 2 ? a : z);
    }
  }
};

const flower = (b: Bitmap, x: number, y: number, r: number, c: number, heart = 0xffd23e): void => {
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
    b.oval(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.52, r * 0.52, k < 1 || k > 3 ? mix(c, 0xfff3d9, 0.25) : c);
  }
  b.oval(x, y, r * 0.36, r * 0.36, heart);
};

const leaf = (b: Bitmap, x: number, y: number, a: number, len: number, wide: number, c: number): void => {
  const ex = x + Math.cos(a) * len;
  const ey = y + Math.sin(a) * len;
  const mx = x + Math.cos(a) * len * 0.42;
  const my = y + Math.sin(a) * len * 0.42;
  const nx = -Math.sin(a) * wide;
  const ny = Math.cos(a) * wide;
  b.poly([[x, y], [mx + nx, my + ny], [ex, ey]], mix(c, PLUM, 0.35)).poly([[x, y], [mx - nx, my - ny], [ex, ey]], c);
  b.line(x, y, ex, ey, mix(c, 0xfff3d9, 0.35));
};

const fish = (b: Bitmap, x: number, y: number, c: number, s = 1): void => {
  b.poly([[x - 5 * s, y], [x - 9 * s, y - 4 * s], [x - 9 * s, y + 4 * s]], mix(c, PLUM, 0.25));
  b.oval(x, y, 6 * s, 3.2 * s, c).hline(x - 2 * s, y - 2 * s, 5 * s, mix(c, 0xfff3d9, 0.55)).vline(x - 1 * s, y - 2, 4, mix(c, PLUM, 0.3));
  b.rect(x + 3 * s, y - 1, 2, 2, PLUM);
};

/** A woman whose hair becomes a river full of fish. */
export const river: Paint = (b) => {
  const { w, h } = b;
  rays(b, 33, 44, 22, 0xd63a74, 0xb82a72);
  b.oval(33, 43, 36, 36, 0xff8a3c).oval(33, 43, 31, 31, 0xffc83c);
  // The river: one current of hair, from the crown of her head to the pavement on the right.
  const blues = [0x1c2f78, 0x2a55c8, 0x27a5d8, 0x2a55c8, 0x5fd8d8, 0x2a72d0, 0x1c3f98, 0x27a5d8, 0x1c2f78];
  for (let x = 14; x < w; x++) {
    const u = (x - 14) / (w - 14);
    const top = 25 - 15 * Math.sin(Math.min(1, u * 2.1) * Math.PI * 0.5) + 30 * u * u + 3 * Math.sin(x / 7);
    const foot = x < 40 ? 30 + (x - 14) * 0.7 : 48 + (x - 40) * 2.4 + 3 * Math.sin(x / 6);
    for (let y = Math.max(0, Math.floor(top)); y < Math.min(h, foot); y++) {
      const s = (y - top) / Math.max(20, Math.min(h + 14, foot) - top);
      const c = blues[Math.max(0, Math.min(8, Math.floor(s * 9 + 0.5 * Math.sin(x / 8))))]!;
      b.px(x, y, x < 44 ? mix(0x2c1a48, c, Math.max(0, (x - 34) / 14)) : c);
    }
  }
  for (const [x, y, c, s] of [[62, 28, 0xffa030, 1], [82, 46, 0xff5a4c, 1.2], [60, 50, 0xffd23e, 1], [78, 68, 0xf6f0d8, 1], [88, 88, 0xffa030, 1.2], [66, 76, 0xff5a4c, 1]] as const) if (y < h - 6) fish(b, x, y, c, s);
  // Shoulders, neck and her face in the sun.
  const skin: Tone = [0x96492f, 0xc97546, 0xeba468];
  b.poly([[4, h], [8, 88], [22, 80], [44, 80], [58, 90], [62, h]], 0x1fa89c).poly([[14, 84], [22, 80], [44, 80], [50, 84], [33, 98]], skin[1]);
  for (const [x, y] of [[14, 96], [26, 104], [42, 103], [54, 98]] as const) flower(b, x, Math.min(y, h - 5), 5, 0xff4f6a);
  limb(b, 32, 64, 32, 84, 7, 8, skin);
  b.oval(31, 48, 15, 20, skin[0]).oval(29.5, 47, 13.5, 18.5, skin[1]).oval(26, 44, 7, 11, skin[2]);
  // Closed eyes, brows, nose, lips: she is listening to the water.
  for (const x of [20, 32]) b.line(x, 46, x + 2, 48, PLUM).hline(x + 2, 48, 4, PLUM).line(x + 6, 48, x + 8, 46, PLUM).hline(x + 1, 41, 7, PLUM).px(x, 42, PLUM);
  b.line(29, 47, 28, 54, skin[0]).hline(27, 55, 4, skin[0]);
  b.hline(25, 60, 9, 0xd22a4c).hline(26, 61, 7, 0xe8405a).hline(27, 59, 2, 0xd22a4c).hline(31, 59, 2, 0xd22a4c);
  b.oval(47, 58, 2.5, 2.5, 0xffd23e).oval(47, 63, 2, 3, 0xffd23e);
  for (const [x, y, r, c] of [[16, 28, 6, 0xff4f6a], [27, 21, 7, 0xffffe8], [39, 20, 6, 0xff8a3c], [48, 27, 5, 0xff4f9a]] as const) flower(b, x, y, r, c);
  leaf(b, 12, 31, 2.6, 9, 3, 0x3fae5a);
};

/** Hummingbird with its beak to the right. `f` turns it round. */
const colibri = (b: Bitmap, x: number, y: number, f: 1 | -1, back: number, throat: number): void => {
  const X = (v: number): number => x + v * f;
  // Three rows of feathers, each one shorter and paler than the one behind it.
  const wing = (at: number, sweep: number, c: number): void => {
    for (let k = 0; k < 3; k++) {
      const q = 1 - k * 0.24;
      b.poly([[X(at), y + 2], [X(at + sweep * q), y - 25 * q], [X(at + (sweep + 6) * q), y - 23 * q], [X(at + 9 - k), y - 1]], mix(c, 0xfff3d9, k * 0.28));
    }
  };
  wing(3, 5, mix(back, PLUM, 0.4));
  b.poly([[X(-8), y + 6], [X(-20), y + 14], [X(-17), y + 18], [X(-4), y + 9]], mix(back, PLUM, 0.4)).poly([[X(-7), y + 8], [X(-15), y + 20], [X(-11), y + 21], [X(-2), y + 9]], back);
  limb(b, X(-6), y + 7, X(8), y - 1, 4, 6, [mix(back, PLUM, 0.35), back, mix(back, 0xfff3d9, 0.4)]);
  b.oval(X(8), y + 3, 5, 4, 0xf6ecd0).oval(X(13), y - 7, 5.6, 5.2, back).oval(X(13), y - 2.5, 4.5, 3, throat);
  b.line(X(18), y - 7, X(31), y - 11, PLUM).line(X(18), y - 6, X(30), y - 10, PLUM);
  b.rect(X(14), y - 9, 2, 2, PLUM);
  wing(-5, -15, mix(back, 0x5fe0d0, 0.45));
};

/** Hummingbirds over an agave in flower. */
export const colibris: Paint = (b) => {
  const { w, h } = b;
  rays(b, w / 2, h * 0.72, 26, 0xffcf3a, 0xffb52e, 0.02);
  b.oval(w / 2, h * 0.72, 25, 25, 0xff7a3a);
  b.poly([[0, h - 14], [22, h - 24], [48, h - 16], [74, h - 26], [w, h - 15], [w, h], [0, h]], 0xc93a78);
  // The stalk with its flowers, then the rosette of leaves.
  b.rect(47, 40, 3, h - 50, 0x2f8a4e);
  for (const [dx, y] of [[-9, 58], [8, 52], [-7, 44], [7, 38], [0, 32]] as const) b.line(48, y + 7, 48 + dx, y + 1, 0x2f8a4e).oval(48.5 + dx, y, 5, 4, 0xff3f5e).oval(48 + dx, y - 1.5, 3.4, 2, 0xffe04a);
  for (const [a, l, c] of [[-2.86, 44, 0x1c8f86], [-0.28, 44, 0x1c8f86], [-2.5, 46, 0x25a89a], [-0.64, 46, 0x25a89a], [-2.12, 45, 0x35c2a8], [-1.02, 45, 0x35c2a8], [-1.72, 42, 0x55d8b4], [-1.4, 40, 0x35c2a8]] as const) leaf(b, 48, h - 4, a, l, 6, c);
  colibri(b, 21, 34, 1, 0x1fa86a, 0xf0307c);
  colibri(b, 77, 62, -1, 0x2f62d8, 0xff5a3a);
};

/** A jaguar goes for a walk under the full moon. */
export const jaguar: Paint = (b) => {
  const { w, h } = b;
  const base = h - 16;
  for (let y = 0; y < h; y++) b.hline(0, y, w, [0x24246e, 0x2c3490, 0x3a4ab4, 0x5a5cc8][Math.min(3, Math.floor((y / base) * 4))]!);
  for (const [x, y] of [[8, 14], [20, 34], [12, 50], [88, 42], [90, 12], [36, 10], [78, 60]] as const) b.hline(x - 1, y, 3, 0xfff0b8).vline(x, y - 1, 3, 0xfff0b8);
  b.oval(60, 32, 25, 25, 0x7a6ad8).oval(60, 32, 21, 21, 0xffe06a).oval(63, 35, 17, 17, 0xffd048);
  for (const [x, y, r] of [[54, 26, 4], [66, 40, 5], [52, 42, 2.5]] as const) b.oval(x, y, r, r, 0xf0b53a);
  // Hills like waves.
  for (let x = 0; x < w; x++) b.vline(x, Math.round(base - 14 - 7 * Math.sin(x / 13)), h, 0x1a7a80);
  const fur: Tone = [0xc85a26, 0xf8962c, 0xffc45a];
  const dim: Tone = [0x8c3a2a, 0xc85a26, 0xc85a26];
  const y = base - 26;
  for (const [x0, x1] of [[28, 22], [64, 72]] as const) limb(b, x0, y + 4, x1, base + 1, 5, 3.4, dim);
  for (const [i, [x0, y0]] of [[14, y - 2], [7, y - 8], [4, y - 17], [8, y - 25]].entries()) limb(b, x0!, y0!, [7, 4, 8, 14][i]!, [y - 8, y - 17, y - 25, y - 27][i]!, 3, 2.7, i > 2 ? [PLUM, PLUM, PLUM] : fur);
  limb(b, 22, y, 62, y - 1, 11, 11, fur);
  limb(b, 62, y - 2, 74, y - 12, 9, 8, fur);
  for (const [x0, x1] of [[20, 14], [60, 56]] as const) {
    limb(b, x0, y + 3, x1, base + 1, 6, 3.8, fur);
    limb(b, x1, base + 2, x1 + 4, base + 2, 3, 3, fur);
  }
  b.oval(71, y - 23, 3.6, 3.6, fur[0]).oval(84, y - 23, 3.6, 3.6, fur[0]).oval(71, y - 23, 1.8, 1.8, 0xff7a9a).oval(84, y - 23, 1.8, 1.8, 0xff7a9a);
  b.oval(78, y - 14, 11, 10, fur[1]).oval(75, y - 18, 6, 4, fur[2]).oval(81, y - 9, 7, 5, 0xfff0c8).rect(79, y - 13, 5, 2, 0xc02848).rect(81, y - 11, 1, 1, PLUM).hline(78, y - 8, 3, PLUM).hline(82, y - 8, 3, PLUM);
  for (const x of [73, 82]) b.rect(x, y - 18, 4, 3, 0x3fe0c0).rect(x + 1, y - 18, 2, 3, PLUM);
  // Rosettes, only where there is fur.
  for (const [x, v] of [[18, -5], [27, -7], [36, -5], [46, -7], [56, -5], [22, 2], [31, 1], [41, 2], [51, 1], [60, 4], [66, -9], [18, 11], [58, 12], [70, -3]] as const) {
    for (const [dx, dy] of [[-2, 0], [-1, -2], [1, -2], [2, 0], [1, 2], [-1, 1]] as const) if (b.get(x + dx, y + v + dy) === fur[1] || b.get(x + dx, y + v + dy) === fur[2] || b.get(x + dx, y + v + dy) === fur[0]) b.rect(x + dx, y + v + dy, 1, 1, PLUM);
    b.px(x, y + v, fur[0]);
  }
  for (const [x, a, c] of [[4, -1.2, 0xf0307c], [8, -0.7, 0xff6a9a], [34, -2, 0x3fae5a], [38, -1.2, 0x6ad06a], [44, -0.8, 0x3fae5a], [84, -2.1, 0xff6a9a], [90, -1.6, 0xf0307c], [94, -2.4, 0x3fae5a]] as const) leaf(b, x, h, a, 24, 5, c);
};

const cob = (b: Bitmap, x: number, y: number, len: number, a: number, c: readonly [number, number, number]): void => {
  const ux = Math.sin(a);
  const uy = -Math.cos(a);
  for (let j = 0; j < len; j++) {
    const half = 7 * Math.sqrt(Math.max(0, 1 - (j / len) ** 3.2));
    for (let i = -Math.floor(half); i <= half; i++) {
      const px = x + ux * j - uy * i;
      const py = y + uy * j + ux * i;
      const row = Math.floor(j / 4);
      const col = Math.floor((i + 40 + (row % 2) * 2) / 4);
      b.rect(px, py, 2, 2, j % 4 === 3 || (i + 40 + (row % 2) * 2) % 4 === 3 ? c[0] : (row * 5 + col * 3) % 7 === 0 ? c[2] : i < -2 ? c[2] : c[1]);
    }
  }
};

/** Two hands full of maize in three colours. */
export const maize: Paint = (b) => {
  const { w, h } = b;
  rays(b, w / 2, h - 34, 24, 0x17a2a6, 0x22bdb4, 0.02);
  b.oval(w / 2, h - 60, 40, 40, 0xf0407c).oval(w / 2, h - 60, 35, 35, 0xff7a4a);
  const y = h - 34;
  for (const [a, l] of [[-2.55, 40], [-0.6, 40], [-2.1, 48], [-1.04, 48], [-1.57, 40]] as const) leaf(b, w / 2, y, a, l, 9, 0x4cb84a);
  cob(b, 34, y - 2, 52, -0.42, [0x8e1f3c, 0xd83448, 0xff6a5c]);
  cob(b, 62, y - 2, 52, 0.42, [0x2b2a7c, 0x4a56c8, 0x8a9af0]);
  cob(b, 48, y + 2, 66, 0, [0xc87a1c, 0xffc82e, 0xfff08a]);
  const skin: Tone = [0x8a432e, 0xc06c42, 0xe8a068];
  for (const f of [-1, 1] as const) {
    const X = (v: number): number => w / 2 + v * f;
    limb(b, X(50), h + 4, X(28), h - 12, 11, 9, skin);
    limb(b, X(28), h - 14, X(16), h - 16, 10, 8, skin);
    for (const [k, [x0, y0, x1, y1]] of ([[33, -20, 35, -38], [27, -22, 27, -42], [20, -22, 19, -42]] as const).entries()) limb(b, X(x0), h + y0, X(x1), h + y1, 4, 3.1 - k * 0.1, skin, 0, skin[0]);
    limb(b, X(20), h - 14, X(6), h - 26, 4.4, 3.2, skin, 0, skin[0]);
    // Embroidered cuffs.
    b.poly([[X(37), h], [X(31), h - 6], [X(41), h - 17], [X(48), h - 10], [X(48), h]], 0xfff0d0).line(X(33), h - 6, X(43), h - 16, 0xf0307c).line(X(36), h - 4, X(46), h - 13, 0x2a72d0);
  }
};

export const MURALS: readonly Paint[] = [river, colibris, jaguar, maize];

/** Small pictures for garage doors, 32 wide. */
export const DOORS: readonly Paint[] = [
  // A heart in flames.
  (b) => {
    b.rect(0, 0, b.w, b.h, 0x1fa8b8);
    for (let k = 0; k < 12; k++) leaf(b, 16, 16, (k / 12) * Math.PI * 2, 20, 2.4, 0xffd23e);
    b.poly([[16, 0], [22, 9], [10, 9]], 0xff8a3c);
    b.oval(11.5, 14, 6, 6, 0xe02a4c).oval(20.5, 14, 6, 6, 0xe02a4c).poly([[6, 16], [26, 16], [16, 28]], 0xe02a4c).oval(10, 12, 2, 2, 0xff8a9a);
    b.hline(8, 18, 17, 0xfff0d0).hline(9, 20, 15, 0x3fae5a);
  },
  // A prickly pear in bloom before the sun.
  (b) => {
    b.rect(0, 0, b.w, b.h, 0xf0407c).oval(16, 14, 12, 12, 0xffc83c).rect(0, b.h - 6, b.w, 6, 0x7a2a7c);
    b.oval(16, 22, 6, 7, 0x2f9a5a).oval(10, 13, 4, 6, 0x45b86a).oval(22, 12, 4, 6, 0x2f9a5a).oval(17, 9, 3.6, 5, 0x45b86a);
    for (const [x, y] of [[9, 6], [22, 5], [17, 3], [26, 10]] as const) b.oval(x, y, 2, 2, 0xff5a3a);
    for (const [x, y] of [[14, 19], [18, 23], [10, 12], [22, 12], [16, 26]] as const) b.px(x, y, 0xfff0d0);
  },
  // A blue bird with a letter.
  (b) => {
    b.rect(0, 0, b.w, b.h, 0xffb52e).poly([[0, b.h], [10, b.h - 10], [22, b.h - 5], [32, b.h - 12], [32, b.h]], 0xd63a74);
    limb(b, 10, 18, 20, 14, 5, 6, [0x1c3f98, 0x2a62d8, 0x6fa8f0]);
    b.oval(23, 10, 5, 5, 0x2a62d8).poly([[27, 9], [32, 11], [27, 12]], 0xff5a3a).rect(24, 8, 2, 2, PLUM).poly([[7, 16], [0, 22], [2, 26], [11, 21]], 0x1c3f98);
    b.poly([[12, 15], [6, 2], [18, 5], [20, 14]], 0x5fd8d8).rect(27, 13, 5, 4, 0xfff0d0);
  },
  // Sun and moon in one face.
  (b) => {
    rays(b, 16, 15, 16, 0xff7a3a, 0xc93a78);
    b.oval(16, 15, 10, 10, 0xffd23e);
    for (let y = 5; y < 26; y++) for (let x = 16; x < 27; x++) if (b.get(x, y) === 0xffd23e) b.px(x, y, 0x3a4ab4);
    b.rect(11, 12, 3, 2, PLUM).rect(19, 12, 3, 2, 0xffe06a).hline(12, 20, 8, 0xe02a4c).vline(16, 13, 5, PLUM);
  },
];

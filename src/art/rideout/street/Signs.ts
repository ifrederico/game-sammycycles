import type { Bitmap } from '../../Bitmap.ts';
import { C } from '../../Palette.ts';
import { GLOW, neon } from './Kit.ts';

/**
 * The big ideas of the square, one per sign. Each is drawn from its middle at any size: flat on the front of a house, and once more
 * on a bracket over the pavement, where it faces whoever rides towards it.
 */

export interface Brush {
  oval(x: number, y: number, rx: number, ry: number, c: number, mat?: number): void;
  rect(x: number, y: number, w: number, h: number, c: number, mat?: number): void;
  poly(at: readonly (readonly [number, number])[], c: number, mat?: number): void;
  /** A round stroke of the brush through some points. */
  stroke(at: readonly (readonly [number, number])[], t: number, c: number, mat?: number): void;
}

/** A brush whose origin is `x`, `y` and whose unit is `s` pixels. */
export const brush = (b: Bitmap, x: number, y: number, s: number, base: number = GLOW): Brush => ({
  oval: (cx, cy, rx, ry, c, mat = base) => void b.oval(x + cx * s, y + cy * s, rx * s, ry * s, c, mat),
  rect: (x0, y0, w, h, c, mat = base) => {
    const x1 = Math.round(x + x0 * s);
    const y1 = Math.round(y + y0 * s);
    b.rect(x1, y1, Math.max(1, Math.round(x + (x0 + w) * s) - x1), Math.max(1, Math.round(y + (y0 + h) * s) - y1), c, mat);
  },
  poly: (at, c, mat = base) => void b.poly(at.map(([u, v]) => [x + u * s, y + v * s] as const), c, mat),
  stroke: (at, t, c, mat = base) => {
    for (let i = 0; i + 1 < at.length; i++) {
      const [x0, y0] = at[i]!;
      const [x1, y1] = at[i + 1]!;
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * s) + 1;
      for (let k = 0; k <= n; k++) b.oval(x + (x0 + ((x1 - x0) * k) / n) * s, y + (y0 + ((y1 - y0) * k) / n) * s, Math.max(0.6, (t * s) / 2), Math.max(0.6, (t * s) / 2), c, mat);
    }
  },
});

const INK = 0x1d1a3a;

/** A cup as big as a bus with a cat's face on it. Its steam curls differently in each of three frames. About 60 × 80. */
export const cup = (q: Brush, n: number): void => {
  for (let i = 0; i < 3; i++) {
    const x = -15 + i * 15;
    const at: [number, number][] = [];
    for (let k = 0; k <= 10; k++) at.push([x + Math.sin(k * 0.75 + (n * Math.PI * 2) / 3 + i) * 4, -16 - k * (i === 1 ? 2.7 : 2.1)]);
    q.stroke(at, 4.5, 0xdff4ef, neon(2 + i));
  }
  q.oval(0, 34, 34, 7, 0xd9a26a);
  q.oval(0, 32, 34, 6, 0xf6d8a4);
  q.oval(28, 9, 12, 13, C.paper);
  q.oval(28, 9, 6.5, 7.5, 0x7a3a34);
  q.poly([[-29, -10], [29, -10], [22, 26], [12, 33], [-12, 33], [-22, 26]], C.paper);
  q.poly([[12, -10], [29, -10], [22, 26], [12, 33]], 0xe0c4a4);
  q.oval(0, -10, 29, 6, 0xe0c4a4);
  q.oval(0, -10, 25, 4.4, 0x5a2c30);
  // The cat.
  q.poly([[-15, 2], [-13, -5], [-6, 1], [6, 1], [13, -5], [15, 2], [14, 16], [6, 22], [-6, 22], [-14, 16]], 0xf28a3c);
  q.oval(-6, 9, 2.6, 3.6, INK);
  q.oval(6, 9, 2.6, 3.6, INK);
  q.oval(-6.8, 7.6, 1, 1.2, C.paper);
  q.oval(5.2, 7.6, 1, 1.2, C.paper);
  q.poly([[-3, 13], [3, 13], [0, 16]], 0xef709d);
  q.stroke([[-5, 17], [-2, 18.5], [0, 16.5], [2, 18.5], [5, 17]], 1.4, INK);
};

/** A cab with a black cat on its roof, as proud as the owner of the street. Two frames of its tail. About 90 × 70. */
export const cab = (q: Brush, n: number): void => {
  q.poly([[-44, 14], [-40, 4], [-26, 0], [-16, -14], [18, -14], [30, 0], [42, 4], [44, 14], [44, 24], [-44, 24]], C.taxi);
  q.poly([[-44, 16], [44, 16], [44, 24], [-44, 24]], 0xd9952c);
  q.poly([[-20, 0], [-12, -10], [-1, -10], [-1, 0]], 0x2f4a78);
  q.poly([[4, 0], [4, -10], [15, -10], [23, 0]], 0x2f4a78);
  q.poly([[-13, -4], [-9, -10], [-5, -10], [-9, -4]], 0x9fd2dc);
  q.poly([[8, -4], [8, -10], [12, -10]], 0x9fd2dc);
  for (let i = 0; i < 10; i++) q.rect(-40 + i * 8, 6 + (i % 2) * 4, 8, 4, INK);
  for (const x of [-26, 26]) {
    q.oval(x, 24, 10, 10, INK);
    q.oval(x, 24, 5, 5, C.paper);
  }
  q.rect(39, 8, 6, 5, 0xfff6c8, neon(7));
  q.rect(-45, 8, 5, 5, C.red, neon(8));
  // The cat.
  q.stroke(n ? [[14, -16], [24, -20], [28, -32], [22, -40]] : [[14, -16], [25, -18], [32, -28], [34, -40]], 5, INK);
  q.poly([[-10, -14], [-8, -34], [4, -36], [14, -26], [18, -14]], INK);
  q.poly([[-18, -34], [-17, -52], [-9, -45], [-2, -45], [6, -52], [7, -34], [0, -28], [-11, -28]], INK);
  q.oval(-11, -38, 3, 3.6, 0xffe25a);
  q.oval(0, -38, 3, 3.6, 0xffe25a);
  q.rect(-11.6, -41, 1.4, 6, INK);
  q.rect(-0.6, -41, 1.4, 6, INK);
  q.poly([[-7.5, -34], [-3.5, -34], [-5.5, -31.5]], C.pink);
};

/** A slice that dances on two thin legs: four steps. About 60 × 90. */
export const slice = (q: Brush, n: number): void => {
  const tilt = [-5, 0, 5, 0][n]!;
  const hop = n % 2 ? -4 : 0;
  const y = hop;
  const legs: readonly (readonly (readonly [number, number])[])[] = [
    [[-8, 16 + y], [-18, 26], [-10, 38]], [[8, 16 + y], [20, 20], [28, 32]],
  ];
  const two = n < 2 ? legs : legs.map((l) => l.map(([u, v]) => [-u, v] as const));
  for (const l of two) {
    q.stroke(l, 4, C.paper);
    const [fx, fy] = l[2]!;
    q.oval(fx + (fx < 0 ? -2 : 3), fy + 1, 7, 4, 0x3fc7c9);
  }
  q.stroke(n < 2 ? [[-20, -14 + y], [-33, -24], [-30, -38]] : [[-20, -14 + y], [-32, -6], [-38, 6]], 4, C.paper);
  q.stroke(n < 2 ? [[20, -14 + y], [32, -6], [38, 6]] : [[20, -14 + y], [33, -24], [30, -38]], 4, C.paper);
  // Point down, crust up like a haircut.
  q.poly([[-29 + tilt, -34 + y], [29 + tilt, -34 + y], [0 - tilt, 30 + y]], 0xffcf5a);
  q.poly([[10 + tilt, -34 + y], [29 + tilt, -34 + y], [0 - tilt, 30 + y]], 0xf2a93c);
  q.stroke([[-28 + tilt, -36 + y], [-10 + tilt, -40 + y], [10 + tilt, -40 + y], [28 + tilt, -36 + y]], 11, 0xc9743c);
  q.stroke([[-28 + tilt, -38 + y], [-10 + tilt, -42 + y], [10 + tilt, -42 + y]], 4, 0xeba860);
  for (const [u, v] of [[-17, -22], [16, -20], [1, 12]] as const) {
    q.oval(u + tilt * 0.6, v + y, 5.6, 5, 0xd9403c);
    q.oval(u + tilt * 0.6 - 1.4, v + y - 1.4, 2.4, 1.8, 0xf4806a);
  }
  for (const u of [-6, 6]) {
    q.oval(u + tilt * 0.4, -14 + y, 3.8, 5, C.paper);
    q.oval(u + tilt * 0.4 + 0.8, -13 + y, 2.2, 3.2, INK);
  }
  q.poly([[-7 + tilt * 0.3, -4 + y], [7 + tilt * 0.3, -4 + y], [0 + tilt * 0.3, 4 + y]], 0x8c2038);
};

/** A star that switches on: outline, half, blazing. About 70 × 70. */
export const star = (q: Brush, n: number): void => {
  const ring = (r: number, k: number): (readonly [number, number])[] => Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const d = i % 2 ? r * k : r;
    return [Math.cos(a) * d, Math.sin(a) * d] as const;
  });
  if (n === 2) for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2 + Math.PI / 10;
    q.stroke([[Math.cos(a) * 28, Math.sin(a) * 28], [Math.cos(a) * 36, Math.sin(a) * 36]], 3.5, 0xffe9a0, neon(1));
  }
  q.poly(ring(33, 0.5), n === 0 ? 0xc8477c : C.paper);
  q.poly(ring(27, 0.5), n === 0 ? 0x5a2a6a : n === 1 ? 0xf6a23c : 0xffd23e);
  if (n) q.poly([[0, -27], [6, -10], [-7, -6], [-26, -8]], n === 1 ? 0xffc868 : 0xfff3b8);
  q.poly(ring(12, 0.5), n === 2 ? C.paper : n === 1 ? 0xffd23e : 0x8c3a7c);
};

/** The goose of the musical honks. Two frames. About 70 × 90. */
export const goose = (q: Brush, n: number): void => {
  q.oval(2, 34, 26, 16, C.paper);
  q.poly([[20, 22], [38, 16], [30, 38]], C.paper);
  q.oval(8, 34, 16, 9, 0xd9d3da);
  q.stroke([[-10, 30], [-16, 12], [-8, -4], [-8, -20]], 13, C.paper);
  q.oval(-9, -26, 12, 11, C.paper);
  const m = n ? 5 : 1;
  q.poly([[-18, -30], [-40, -28 - m], [-19, -23]], 0xf28a3c);
  q.poly([[-18, -24], [-37, -20 + m], [-16, -18]], 0xd9682c);
  q.oval(-11, -29, 3, 3.6, INK);
  q.oval(-12, -30.4, 1, 1.2, C.paper);
  // A bow tie and a top hat: it is a musical.
  q.poly([[-22, 2], [-12, 8], [-22, 14]], 0xe4305a);
  q.poly([[-2, 2], [-12, 8], [-2, 14]], 0xe4305a);
  q.rect(-22, -39, 27, 4, INK);
  q.rect(-17, -56, 17, 18, INK);
  q.rect(-17, -43, 17, 4, 0xe4305a);
  for (const x of [-6, 8]) q.poly([[x, 48], [x + 4, 48], [x + 8, 56], [x - 5, 56]], 0xf28a3c);
  if (n) for (const [u, v] of [[-52, -36], [-55, -25], [-52, -14]] as const) q.stroke([[u + 6, (v + 25) * 0.6 - 25], [u, v]], 3, 0xffe25a, neon(4));
};

/** A dumpling that has never had a bad day. Two frames: it winks. About 70 × 60. */
export const dumpling = (q: Brush, n: number): void => {
  q.poly([[-33, 12], [-28, -8], [-14, -20], [0, -24], [14, -20], [28, -8], [33, 12], [24, 24], [-24, 24]], C.paper);
  q.poly([[14, -20], [28, -8], [33, 12], [24, 24], [12, 24]], 0xe8cdb0);
  q.oval(0, -22, 7, 5, C.paper);
  for (const x of [-18, -9, 0, 9, 18]) q.stroke([[x * 0.35, -20], [x, -6]], 2, 0xd9b494);
  q.oval(-11, 6, 4, n ? 1.2 : 5, INK);
  q.oval(11, 6, 4, 5, INK);
  if (!n) q.oval(-12.4, 4, 1.5, 1.8, C.paper);
  q.oval(9.6, 4, 1.5, 1.8, C.paper);
  q.oval(-19, 13, 4.5, 3, 0xf4948c);
  q.oval(19, 13, 4.5, 3, 0xf4948c);
  q.stroke([[-6, 13], [-3, 16], [3, 16], [6, 13]], 2.4, 0x8c2038);
  q.poly([[-31, 22], [31, 22], [26, 34], [-26, 34]], 0xb8763c);
  q.rect(-31, 22, 62, 3, 0xe0a860);
  q.rect(-28, 28, 56, 2, 0x8a5230);
};

/** The moon with a bowl under it, and noodles that hang between the two. About 90 × 100. */
export const moon = (q: Brush): void => {
  q.oval(0, -14, 34, 34, 0xffe27a);
  q.oval(13, -21, 28, 28, 0x232060);
  q.oval(-17, -10, 2.6, 3.4, INK);
  q.stroke([[-20, 2], [-15, 5], [-10, 3]], 2.2, INK);
  for (let i = 0; i < 5; i++) q.stroke([[-10 + i * 7, 8 + Math.abs(i - 2)], [-13 + i * 7, 17], [-9 + i * 7, 26], [-12 + i * 7, 36]], 3, i % 2 ? 0xffd98c : 0xfff1c4);
  q.stroke([[40, -30], [-2, 24]], 3, 0xe4483f);
  q.stroke([[47, -24], [4, 26]], 3, 0xe4483f);
  q.poly([[-32, 32], [32, 32], [20, 54], [-20, 54]], 0xe4483f);
  q.poly([[12, 32], [32, 32], [20, 54], [8, 54]], 0xb02f44);
  q.rect(-34, 30, 68, 4, C.paper);
  for (let i = 0; i < 6; i++) q.rect(-24 + i * 8, 40, 4, 4, C.paper);
};

/** A pigeon with goggles and a scarf on its way south. About 100 × 70. */
export const pigeon = (q: Brush): void => {
  q.poly([[-20, 6], [-48, 14], [-46, 22], [-16, 18]], 0x5b6a9a);
  q.stroke([[14, 4], [-14, 0], [-44, -8]], 5, 0xe4483f);
  q.oval(0, 8, 27, 14, 0x8f9cc4);
  q.oval(2, 13, 20, 8, 0xc6cbe0);
  q.poly([[10, 4], [-24, -36], [-36, -34], [-16, 8]], 0x6c7ab0);
  q.poly([[10, 4], [-24, -36], [-12, 6]], 0xa6b2d6);
  q.oval(26, -5, 13, 12, 0x7c8abc);
  q.oval(17, 5, 9, 6, 0x5fb89a);
  q.poly([[38, -6], [50, -2], [38, 2]], 0xf6be38);
  q.stroke([[14, -9], [36, -8]], 4, 0x5a3a34);
  q.oval(30, -8, 7, 7, 0xf6be38);
  q.oval(30, -8, 4.6, 4.6, 0x2c3856);
  q.oval(28.6, -9.6, 1.6, 1.6, C.paper);
};

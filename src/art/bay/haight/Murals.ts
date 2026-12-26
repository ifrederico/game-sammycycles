import { mix, type Bitmap } from '../../Bitmap.ts';
import { ledge } from '../../BlockArt.ts';
import { C, ramp, type Ramp } from '../../Palette.ts';
import type { Piece } from '../Pack.ts';
import { GOLDEN, TRIM } from './Coats.ts';
import { boards } from './Parts.ts';

/** Side walls that somebody was allowed to paint. Big shapes in few colours, to be read in half a second. */

const TAU = Math.PI * 2;

/** The bare side of a house: boards, a gutter, a plinth, a strip of planting. The picture fills what `inside` says. */
const flank = (b: Bitmap, r: Ramp, inside: (x: number, y: number) => number): void => {
  const { w, h } = b;
  boards(b, 0, 6, w, h - 6, r);
  for (let y = 10; y < h - 9; y++) for (let x = 4; x < w - 4; x++) b.px(x, y, mix(inside(x - 4, y - 10), r[1], y % 8 === 7 ? 0.14 : 0));
  b.frame(3, 9, w - 6, h - 17, r[3]);
  ledge(b, 0, 2, w, 5, TRIM, r[1]);
  for (let x = 2; x < w; x += 6) b.rect(x, 5, 3, 2, TRIM[1]);
  b.vline(0, 6, h - 6, r[4]).vline(w - 1, 6, h - 6, r[0]);
  // Lavender and poppies along the foot of it.
  b.rect(0, h - 6, w, 6, 0x5a4a50).hline(0, h - 6, w, 0x8a7468);
  for (let x = 1; x < w - 1; x++) {
    const k = (x * 7 + ((x * x) % 5)) % 11;
    b.vline(x, h - 9 - (k % 4), 4 + (k % 4), k % 2 ? 0x4a7a54 : 0x68985c);
    if (k === 3) b.rect(x - 1, h - 13, 3, 2, 0xf08a3c);
    if (k === 7) b.rect(x, h - 13, 1, 4, 0x9a7ac8);
  }
};

/** An ellipse as a test, for pictures that are painted pixel by pixel. */
const within = (x: number, y: number, cx: number, cy: number, rx: number, ry: number): number => Math.hypot((x - cx) / rx, (y - cy) / ry);

/** The sun has its eyes shut and smiles. */
const sun: Piece = { w: 96, h: 112, draw: (b) => {
  flank(b, ramp(0xd8a070), (x, y) => {
    const cx = 44;
    const cy = 43;
    const d = Math.hypot(x - cx, y - cy);
    const a = Math.atan2(y - cy, x - cx);
    if (d < 23) return x - cx + (y - cy) * 0.6 > 17 ? 0xf0a838 : 0xf8cc58;
    if (d < 25) return 0xd8583c;
    // Rays that wave like seaweed, long and short.
    const k = (((a + Math.sin(d * 0.16) * 0.22) / TAU) * 14 + 28) % 14;
    const long = Math.floor(k) % 2 === 0;
    const u = Math.abs((k % 1) - 0.5) * 2;
    if (d < (long ? 42 : 34) && u < 1 - (d - 25) / (long ? 20 : 12)) return long ? 0xf07a3c : 0xf8b840;
    // Dusk behind it, in three bands, and hills.
    if (y > 78 + Math.sin(x * 0.09) * 5) return 0x35608a;
    if (y > 70 + Math.sin(x * 0.07 + 2) * 6) return 0x4f8fa8;
    return d < 54 ? 0x9a5aa0 : d < 66 ? 0x7a4a98 : 0x5a3f8a;
  });
  const [cx, cy] = [48, 53];
  // Lids, lashes, nose, mouth, cheeks.
  for (const s of [-1, 1]) {
    for (let i = -6; i <= 6; i++) b.rect(cx + s * 9 + i, cy - 4 + Math.round((1 - (i / 6) ** 2) * 3), 1, 2, 0x8a3a3c);
    for (const i of [-5, 0, 5]) b.vline(cx + s * 9 + i, cy + (i ? -1 : 1), 3, 0x8a3a3c);
    b.oval(cx + s * 14 + 0.5, cy + 6, 4, 3, 0xf28a58);
    b.hline(cx + s * 9 - 3, cy - 10, 7, 0xe08a34);
  }
  b.rect(cx - 1, cy - 1, 2, 7, 0xe08a34).hline(cx - 2, cy + 6, 5, 0xe08a34);
  for (let i = -7; i <= 7; i++) b.rect(cx + i, cy + 13 - Math.round((i / 7) ** 2 * 3), 1, 2, 0xb8403c);
  for (const [x, y] of [[12, 18], [80, 22], [84, 76], [14, 72], [22, 28]] as const) b.rect(x, y - 1, 1, 3, 0xfff0b8).rect(x - 1, y, 3, 1, 0xfff0b8);
} };

/** A whale among the planets. */
const whale: Piece = { w: 96, h: 104, draw: (b) => {
  flank(b, ramp(0x6a7ab0), (x, y) => {
    const cx = 45;
    const cy = 50;
    // Body, and a tail that curls up on the left.
    const body = within(x, y, cx + 8, cy, 31, 17);
    const stem = within(x, y, 17, cy - 5, 13, 7);
    const fluke = y < cy - 8 && y > cy - 25 && Math.abs(x - 12) < (cy - 8 - y) * 0.62 + 2 && !(Math.abs(x - 12) < (cy - 14 - y) * 0.6);
    if (body < 1 || (stem < 1 && x < 28) || fluke) {
      if (body < 1 && y > cy + 4 + (x - cx) * 0.06) return Math.floor(y - cy) % 4 === 3 ? 0x9ac0dc : 0xe4ecec;
      if (body < 0.98 && y < cy - 9 && x > cx - 14) return 0x68b4dc;
      return 0x3a86c4;
    }
    // A ringed planet, a moon.
    const p = Math.hypot(x - 70, y - 17);
    const ring = within(x + (y - 17) * 0.9, y, 70, 17, 16, 4);
    if (ring < 1 && ring > 0.68 && (p > 9 || y > 17)) return 0xf8dc88;
    if (p < 9) return y < 14 ? 0xf8a868 : y < 20 ? 0xf0786a : 0xc8507c;
    if (Math.hypot(x - 14, y - 17) < 8) return Math.hypot(x - 11, y - 15) < 7 ? 0xf8e8b8 : 0xd8b888;
    // Milky way.
    const s = y - 74 + (x - 44) * 0.34;
    return Math.abs(s) < 5 ? 0x6a50a8 : Math.abs(s) < 10 ? 0x4a3c90 : 0x2c2a68;
  });
  // Eye, smile, fin.
  b.rect(74, 56, 3, 4, 0x1f2846).rect(74, 56, 1, 1, C.paper);
  for (let i = 0; i < 12; i++) b.rect(69 + i, 65 - Math.round((i / 11) ** 2 * 3), 1, 1, 0x3a6a9c);
  b.poly([[46, 68], [60, 67], [50, 84], [42, 86]], 0x2a6aa8).line(46, 68, 42, 85, 0x68b4dc);
  // It blows stars.
  for (const [x, y] of [[62, 38], [56, 30], [66, 28], [60, 21], [50, 24]] as const) b.vline(x, y - 1, 3, 0xffe890).hline(x - 1, y, 3, 0xffe890);
  for (const [x, y] of [[34, 14], [30, 28], [44, 18], [88, 48], [86, 80], [66, 88], [46, 90], [12, 70], [34, 92], [89, 20]] as const) b.px(x, y, 0xfff3d9);
} };

/** Toadstools as tall as trees. */
const mushrooms: Piece = { w: 96, h: 100, draw: (b) => {
  const caps = [
    { x: 24, y: 40, r: 21, c: 0xe8506a, d: 0xfff3d9, t: 7 }, { x: 64, y: 26, r: 25, c: 0x8a5ac0, d: 0xf8dc68, t: 9 },
    { x: 48, y: 58, r: 15, c: 0xf8a440, d: 0xfff3d9, t: 5 }, { x: 80, y: 60, r: 12, c: 0x2f9a98, d: 0xf8e8a8, t: 4 },
  ];
  flank(b, ramp(0x78a878), (x, y) => {
    for (const m of [caps[3]!, caps[2]!, caps[0]!, caps[1]!]) {
      const v = (y - m.y) / (m.r * 0.72);
      const u = (x - m.x) / m.r;
      if (v <= 0 && u * u + v * v < 1) {
        // Dots that follow the dome.
        const row = Math.floor((v + 1) * 3);
        const spot = Math.hypot((((u * 2.6) / Math.sqrt(1.05 - v * v) + (row % 2) * 0.5 + 10) % 1) - 0.5, (((v + 1) * 3) % 1) - 0.5);
        return spot < 0.3 ? m.d : u * 0.8 + v * 0.3 > 0.36 ? mix(m.c, C.navy, 0.24) : u < -0.3 && v < -0.3 ? mix(m.c, C.paper, 0.22) : m.c;
      }
      if (v > 0 && v < 0.24 && Math.abs(u) < 0.94 - v * 1.4) return Math.floor(x) % 3 ? 0xf0d8b0 : 0xc8a088;
      if (v >= 0.2 && Math.abs(x - m.x + Math.sin(y * 0.09) * 2) < m.t * 0.5 + (y - m.y) * 0.03) return x > m.x ? 0xd8b898 : 0xf8e8c8;
    }
    if (y > 70 + Math.sin(x * 0.1) * 5) return Math.floor((y + Math.sin(x * 0.1) * -5) / 4) % 2 ? 0x3a7a58 : 0x4f9464;
    // Rings in the sky.
    return [0xf8e0a0, 0xf8c888, 0xf4ac84][Math.floor(Math.hypot(x - 44, y - 80) / 13) % 3]!;
  });
  // A snail on its way, and two butterflies.
  b.oval(36, 84, 5, 5, 0xc8587c).oval(36, 84, 3, 3, 0xf8a8a0).oval(36, 84, 1.2, 1.2, 0xc8587c).rect(32, 87, 13, 3, 0xf8dc88).rect(43, 82, 3, 6, 0xf8dc88).px(43, 80, 0xf8dc88);
  b.px(46, 80, 0xf8dc88);
  for (const [x, y, c] of [[46, 22, 0x4490cc], [86, 44, 0xf0587c]] as const) b.rect(x - 3, y - 2, 3, 3, c).rect(x + 1, y - 2, 3, 3, c).rect(x - 2, y + 1, 2, 2, c).rect(x + 1, y + 1, 2, 2, c).vline(x, y - 2, 5, 0x3a2c3c);
} };

/** A hand that gives you flowers. */
const bouquet: Piece = { w: 72, h: 116, draw: (b) => {
  flank(b, ramp(0xc87a90), (x, y) => {
    const a = (((Math.atan2(y - 52, x - 32) / TAU) * 18 + 36) % 18) | 0;
    return a % 2 ? 0xf8c868 : 0xf4b04c;
  });
  // Stems.
  for (const [x, y] of [[16, 34], [27, 22], [40, 20], [53, 30], [46, 42], [24, 44], [35, 37]] as const) b.line(37, 84, x, y, 0x2f7a54).line(38, 84, x + 1, y, 0x4f9a5c);
  for (const [x, y, s] of [[22, 54, -1], [50, 54, 1], [44, 60, 1]] as const) b.oval(x, y, 5, 2.6, s < 0 ? 0x4f9a5c : 0x2f7a54);
  // An open hand, cupped, in a colour that no hand has: sleeve, palm, four fingers on one side, the thumb on the other.
  const S = 0x5a68c0;
  const D = 0x3f4a98;
  const finger = (x0: number, y0: number, x1: number, y1: number, c: number): void => {
    for (let k = 0; k <= 12; k++) b.oval(x0 + ((x1 - x0) * k) / 12, y0 + ((y1 - y0) * k) / 12, 3.4, 3.4, c);
    b.oval(x1 - 0.5, y1 - 0.5, 1.7, 1.7, 0xf8b0a8);
  };
  finger(50, 86, 60, 72, D);
  b.poly([[29, 107], [30, 90], [44, 90], [46, 107]], S).poly([[41, 90], [44, 90], [46, 107], [42, 107]], D);
  b.oval(37, 85, 17, 9.5, S).poly([[44, 78], [54, 84], [50, 91], [40, 94]], D);
  finger(33, 84, 26, 70, D);
  finger(29, 86, 19, 71, S);
  finger(27, 89, 13, 75, D);
  finger(27, 91, 10, 82, S);
  b.rect(26, 99, 24, 8, 0xe8506a).hline(26, 99, 24, 0xf890a0).rect(26, 102, 24, 2, 0xf8dc68);
  // Blooms: petals round a button.
  const bloom = (x: number, y: number, r: number, c: number, m: number): void => {
    const n = 7;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU - 1.2;
      b.oval(x + Math.cos(a) * r * 0.62 + 0.5, y + Math.sin(a) * r * 0.62 + 0.5, r * 0.42, r * 0.42, k < 3 || k === 6 ? mix(c, C.paper, 0.25) : c);
    }
    b.oval(x + 0.5, y + 0.5, r * 0.34, r * 0.34, m);
  };
  bloom(15, 36, 9, 0xe84c6c, 0xf8dc68);
  bloom(28, 22, 9, 0xfff3d9, 0xf08a3c);
  bloom(44, 20, 9, 0x4a8ad0, 0xf8dc68);
  bloom(56, 33, 9, 0x9a5cc0, 0xf8dc68);
  bloom(48, 47, 8, 0xf0705c, 0xfff3d9);
  bloom(23, 50, 8, 0x4fae98, 0xf8dc68);
  bloom(36, 36, 11, 0xf088a8, 0x9a3a5c);
  b.frame(3, 9, 66, 99, GOLDEN[3]);
} };

export const MURALS: Readonly<Record<string, Piece>> = { 'ha-sun': sun, 'ha-whale': whale, 'ha-mushrooms': mushrooms, 'ha-bouquet': bouquet };

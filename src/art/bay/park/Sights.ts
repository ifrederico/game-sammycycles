import { TAU, clamp } from '../../../utils/Math.ts';
import { Rng } from '../../../utils/Random.ts';
import type { Atlas } from '../../Atlas.ts';
import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { C, R, ramp } from '../../Palette.ts';
import { LEAVES, crown } from './Brush.ts';

/** What people come to the park for. All of it stands on the lawns behind the road, a little calmer than the trees in front. */

const WHITE = ramp(0xece8dc);
const PANE = [0x7fa9b8, 0x9cc4cc, 0xbcdcdc, 0xe0f0ea] as const;

// ------------------------------------------------------------------------------------------------ glasshouse

/** A round roof of glass: bows of white wood that close up towards the sides. */
const dome = (b: Bitmap, cx: number, y1: number, rx: number, ry: number, bows: number, id: number): void => {
  for (let j = 0; j < ry; j++) {
    const half = rx * Math.sqrt(1 - ((ry - j - 0.5) / ry) ** 2);
    for (let x = Math.ceil(-half); x < half; x++) {
      const u = Math.asin(clamp((x + 0.5) / half, -1, 1)) / (Math.PI / 2);
      const next = Math.asin(clamp((x + 1.5) / half, -1, 1)) / (Math.PI / 2);
      const rib = Math.floor((u + 1) * bows) !== Math.floor((next + 1) * bows) || x + 1 >= half || x - 1 < -half;
      const bar = (ry - j) % 9 === 0;
      const lit = -u * 0.6 + (1 - j / ry) * 0.5;
      if (rib || bar) b.px(cx + x, y1 - ry + j, u > 0.35 ? WHITE[1] : bar && !rib ? WHITE[3] : WHITE[4]);
      else b.px(cx + x, y1 - ry + j, lit > 0.62 ? PANE[3] : lit > 0.25 ? PANE[2] : lit > -0.18 ? PANE[1] : PANE[0], MAT.window + id);
    }
  }
};

/** Rows of panes in white wood, one bay for every `step` pixels. */
const panes = (b: Bitmap, x: number, y: number, w: number, h: number, step: number, id: number, shade = 0): void => {
  b.rect(x, y, w, h, shade ? WHITE[2] : WHITE[4]);
  for (let i = 0; i * step + step <= w; i++) {
    for (let j = 1; j < h - 1; j++) {
      const tone = clamp((j < h * 0.3 ? 3 : j < h * 0.65 ? 2 : 1) - shade, 0, 3);
      b.rect(x + i * step + 1, y + j, step - 1, 1, PANE[tone]!, MAT.window + id);
    }
  }
};

const glasshouse = (): Bitmap => {
  const b = new Bitmap(248, 108);
  const y1 = 108;
  for (const side of [-1, 1]) {
    const dark = side > 0 ? 1 : 0;
    const from = side < 0 ? 26 : 156;
    // The wing: a glass vault over a low white wall, and a second, smaller one on its back.
    panes(b, from + 4, y1 - 52, 58, 9, 5, 4 + dark, dark);
    b.rect(from + 4, y1 - 54, 58, 2, WHITE[dark ? 2 : 3]).hline(from + 4, y1 - 55, 58, WHITE[4]);
    panes(b, from, y1 - 42, 66, 30, 6, 6 + dark, dark);
    for (const y of [y1 - 33, y1 - 22]) b.hline(from, y, 66, WHITE[dark ? 2 : 3]);
    b.rect(from, y1 - 44, 66, 2, WHITE[4]).rect(from, y1 - 12, 66, 12, WHITE[3 - dark]).hline(from, y1 - 12, 66, WHITE[4]).hline(from, y1 - 1, 66, WHITE[1]);
    for (let x = from + 5; x < from + 64; x += 12) b.rect(x, y1 - 9, 8, 6, WHITE[2 - dark]);
    // The house at its end, with a cupola.
    const cx = side < 0 ? 19 : 229;
    b.rect(cx - 17, y1 - 40, 34, 40, WHITE[3 - dark]).hline(cx - 18, y1 - 41, 36, WHITE[4]).rect(cx + 12, y1 - 40, 5, 40, WHITE[2 - dark]);
    for (const x of [-14, -4, 6]) panes(b, cx + x, y1 - 35, 9, 24, 4, 8 + dark, dark);
    dome(b, cx, y1 - 41, 17, 17, 4, 10 + dark);
    b.rect(cx - 5, y1 - 63, 10, 6, WHITE[3]).hline(cx - 6, y1 - 64, 12, WHITE[4]).rect(cx - 2, y1 - 62, 3, 4, PANE[1]);
    b.rect(cx - 3, y1 - 67, 6, 3, WHITE[3]).vline(cx, y1 - 72, 5, WHITE[2]);
  }
  // The great dome on its drum of windows.
  b.rect(90, y1 - 56, 68, 56, WHITE[3]).rect(148, y1 - 56, 10, 56, WHITE[2]);
  b.rect(88, y1 - 58, 72, 3, WHITE[4]).hline(88, y1 - 55, 72, WHITE[1]);
  for (let i = 0; i < 6; i++) panes(b, 92 + i * 11, y1 - 51, 9, 18, 4, 12 + (i >> 1), i > 4 ? 1 : 0);
  for (const i of [0, 1, 4, 5]) panes(b, 92 + i * 11, y1 - 28, 9, 22, 4, 15 + (i >> 1), i > 4 ? 1 : 0);
  dome(b, 124, y1 - 58, 32, 34, 7, 18);
  b.rect(114, y1 - 99, 20, 8, WHITE[3]).rect(130, y1 - 99, 4, 8, WHITE[1]).hline(113, y1 - 100, 22, WHITE[4]);
  for (let x = 116; x < 130; x += 4) b.rect(x, y1 - 98, 3, 6, PANE[1], MAT.window + 19);
  dome(b, 124, y1 - 100, 9, 5, 3, 20);
  b.vline(124, 0, 4, WHITE[2]);
  // The porch.
  b.rect(110, y1 - 30, 28, 30, WHITE[4]).rect(134, y1 - 30, 4, 30, WHITE[2]).poly([[107, y1 - 29], [124, y1 - 43], [141, y1 - 29]], WHITE[4]).poly([[113, y1 - 31], [124, y1 - 39], [135, y1 - 31]], PANE[1]);
  b.rect(114, y1 - 25, 9, 25, PANE[0], MAT.window + 21).rect(125, y1 - 25, 9, 25, PANE[0], MAT.window + 21).hline(114, y1 - 14, 20, WHITE[3]).rect(114, y1 - 24, 3, 8, PANE[2], MAT.window + 21);
  return b;
};

/** Flowers in a pattern on a slope, as if a carpet were hung out: rosettes, lozenges and a rim. */
const carpet = (): Bitmap => {
  const b = new Bitmap(216, 26);
  const pick = [C.red, C.taxi, C.pink, C.paper, 0x8a6ac0] as const;
  for (let y = 0; y < 26; y++) {
    const half = 90 + y * 0.7;
    for (let x = Math.ceil(-half); x < half; x++) {
      const u = x / (half / 96);
      const v = (y - 12.5) * 1.5;
      const cell = Math.round(u / 32);
      const du = u - cell * 32;
      const d = Math.hypot(du, v);
      let c: number = (Math.floor(u) + y) % 5 === 0 ? LEAVES.oak[3] : LEAVES.oak[2];
      if (Math.abs(v) > 16.5 || Math.abs(u) > 93) c = (Math.floor(u) >> 1) % 2 ? C.pink : C.paper;
      else if (Math.abs(v) > 14.5 || Math.abs(u) > 91) c = LEAVES.oak[1];
      else if (cell % 2 === 0) {
        const petal = Math.cos(Math.atan2(v, du) * 6);
        if (d < 3.4) c = C.taxi;
        else if (d < 9 + petal * 2.6) c = cell === 0 ? C.red : pick[4];
        else if (d < 11 + petal * 2.6) c = LEAVES.oak[0];
      } else {
        const k = Math.abs(du) * 0.8 + Math.abs(v);
        if (k < 4) c = C.paper;
        else if (k < 9) c = pick[Math.abs(cell) % 4 === 1 ? 1 : 2]!;
        else if (k < 11) c = LEAVES.oak[0];
      }
      b.px(108 + x, y, c);
    }
  }
  return b;
};

// ------------------------------------------------------------------------------------------------ windmill

const SHINGLE = ramp(0x93674c);

const windmill = (): Bitmap => {
  const b = new Bitmap(76, 128);
  const [deep, dark, mid, high, light] = SHINGLE;
  const cx = 38;
  // Eight sides, three of them seen, narrowing towards the cap.
  for (let y = 22; y < 116; y++) {
    const half = 13 + ((y - 22) / 94) * 15;
    for (let x = Math.ceil(-half); x < half; x++) {
      const u = x / half;
      const row = Math.floor(y / 5) & 1;
      const line = y % 5 === 4;
      const face = u < -0.44 ? 0 : u < 0.46 ? 1 : 2;
      let c = [high, mid, dark][face]!;
      if (line && (x + row * 3 + 60) % 6 < 4) c = [mid, dark, deep][face]!;
      b.px(cx + x, y, c);
    }
    b.px(cx - half * 0.44, y, light); b.px(cx + half * 0.46, y, deep);
  }
  // A gallery with a railing runs round it.
  b.rect(6, 82, 64, 3, WHITE[3]).hline(6, 85, 64, deep).rect(6, 74, 64, 1, WHITE[4]);
  for (let x = 6; x < 70; x += 5) b.vline(x, 74, 8, WHITE[x > 50 ? 2 : 4]);
  for (const [x0, x1] of [[10, 17], [66, 59]] as const) b.line(x0, 86, x1, 95, WHITE[2]);
  b.rect(4, 114, 68, 14, R.sand[2]).rect(56, 114, 16, 14, R.sand[1]).hline(4, 114, 68, R.sand[4]);
  // Door and windows with white frames.
  b.rect(31, 97, 14, 31, WHITE[4]).rect(33, 99, 10, 29, 0x4a7a5c).vline(37, 99, 29, 0x35604a).rect(39, 113, 2, 2, C.taxi);
  for (const [x, y, id] of [[33, 60, 22], [34, 40, 23]] as const) b.rect(x - 1, y - 1, 10, 12, WHITE[4]).rect(x, y, 8, 10, 0x56788e, MAT.window + id).rect(x, y, 3, 4, 0x9cc4cc, MAT.window + id).vline(x + 4, y, 10, WHITE[4]).hline(x, y + 5, 8, WHITE[4]);
  // The cap, a boat upside down.
  for (let y = 0; y < 14; y++) {
    const half = 18 * Math.sqrt(1 - ((13.5 - y) / 14) ** 2);
    for (let x = Math.ceil(-half); x < half; x++) b.px(cx + x, 8 + y, x < -half * 0.45 ? 0x7ea88a : x < half * 0.4 ? 0x5a8a72 : 0x3f6a62);
  }
  b.rect(18, 22, 40, 3, WHITE[4]).hline(18, 25, 40, deep).vline(38, 3, 6, WHITE[3]);
  return b;
};

/** The four sails at one sixth after another of a quarter turn. Then it looks the same again. */
const SPAN = 104;
const sails = (n: number): Bitmap => {
  const b = new Bitmap(SPAN, SPAN);
  const m = SPAN / 2;
  for (let k = 0; k < 4; k++) {
    const a = (k + n / 6) * (TAU / 4);
    const [dx, dy] = [Math.cos(a), Math.sin(a)];
    // Cloth on a lattice, all of it on one side of the stock.
    for (let y = 0; y < SPAN; y++) {
      for (let x = 0; x < SPAN; x++) {
        const px = x + 0.5 - m;
        const py = y + 0.5 - m;
        const s = px * dx + py * dy;
        const t = -px * dy + py * dx;
        if (s < 13 || s > 51 || t < 0 || t > 11) continue;
        const edge = s < 14.2 || s > 49.8 || t > 9.8;
        const bar = Math.floor(s) % 6 === 0;
        b.px(x, y, edge ? WHITE[4] : bar ? 0xc9a47c : dy * 0.6 + dx * 0.4 < 0.1 ? 0xf2e2c2 : 0xdcc6a4);
      }
    }
    for (const o of [0, 1]) b.line(m - dy * o, m + dx * o, m + dx * 51 - dy * o, m + dy * 51 + dx * o, o ? SHINGLE[0] : 0x7a4a3c);
  }
  b.oval(m, m, 4.5, 4.5, SHINGLE[0]).oval(m - 0.5, m - 0.5, 3, 3, C.taxi);
  return b;
};

/** Rows of one colour each, closer together and smaller the further away they are. */
const tulips = (): Bitmap => {
  const b = new Bitmap(240, 40);
  const rows = [C.pink, C.taxi, C.red, C.paper, C.pink, C.taxi, C.red] as const;
  let y = 1;
  rows.forEach((c, i) => {
    const size = i < 2 ? 2 : i < 4 ? 3 : 4;
    const rng = new Rng(300 + i);
    const inset = Math.max(0, 16 - i * 3);
    b.rect(inset, y, 240 - inset * 2, size + 2, mix(c, LEAVES.oak[1], 0.5)).rect(inset, y + size, 240 - inset * 2, i < 4 ? 2 : 3, LEAVES.oak[i % 2 ? 1 : 2]);
    for (let x = inset + (i % 2) * 2; x < 240 - inset - size; x += size + 1) {
      const up = rng.chance(0.4) ? 1 : 0;
      b.rect(x, y - up, size, size, c).px(x, y - up, mix(c, C.paper, 0.45));
      b.px(x + size - 1, y - up + size - 1, mix(c, C.navy, 0.28));
      if (size > 3) b.px(x + 1, y - up, mix(c, C.navy, 0.2));
    }
    y += size + (i < 4 ? 2 : 3);
  });
  return b;
};

// ------------------------------------------------------------------------------------------------ tea garden

const LACQUER = ramp(0xd64b38);
const TILE = ramp(0x55707a);

/** A roof with corners that turn up. */
const eaves = (b: Bitmap, cx: number, y: number, half: number, h: number, tile: readonly number[]): void => {
  for (let j = 0; j < h; j++) {
    const u = (j + 1) / h;
    const w = half * (0.42 + 0.5 * u ** 1.7);
    for (let x = Math.ceil(-w); x < w; x++) b.px(cx + x, y + j, tile[x < -w * 0.5 ? 3 : x < w * 0.45 ? 2 : 1]!);
  }
  const by = y + h;
  b.hline(Math.round(cx - half * 0.92), by, Math.round(half * 1.84), tile[0]!);
  b.rect(Math.round(cx - half * 0.92), by - 1, 3, 1, tile[4]!);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.rect(Math.round(cx + s * (half * 0.86 + i)) - (s < 0 ? 0 : 1), by - 1 - Math.floor((i * i) / 6), 1, 2, tile[s < 0 ? 3 : 1]!);
};

const pagoda = (): Bitmap => {
  const b = new Bitmap(80, 128);
  const cx = 40;
  // Rings of gold on a mast.
  b.vline(cx, 0, 26, 0xb07a34);
  for (let i = 0; i < 6; i++) b.hline(cx - 3 + (i >> 1), 20 - i * 3, 7 - (i >> 1) * 2, i % 2 ? 0xf6d070 : 0xe0a840);
  for (let i = 0; i < 5; i++) {
    const y = 24 + i * 20;
    const half = 22 + i * 4;
    const wall = 11 + i * 2.6;
    const x0 = Math.round(cx - wall);
    const w = Math.round(wall * 2);
    const [, dark, mid, high] = LACQUER;
    b.rect(x0, y + 8, w, 13, mid).rect(x0 + w - 5, y + 8, 5, 13, dark).hline(x0, y + 8, w, LACQUER[0]).hline(x0, y + 9, w, dark);
    b.rect(cx - 3, y + 11, 7, 10, 0x5a2c34).vline(cx, y + 11, 10, mid);
    for (const x of [x0 + 3, x0 + w - 9]) b.rect(x, y + 12, 5, 5, C.paper).vline(x + 2, y + 12, 5, dark);
    b.hline(x0 - 3, y + 19, w + 6, high).hline(x0 - 3, y + 20, w + 6, LACQUER[0]);
    for (let x = x0 - 3; x < x0 + w + 3; x += 4) b.vline(x, y + 17, 3, high);
    eaves(b, cx, y, half, 8, TILE);
  }
  b.rect(10, 123, 60, 5, R.lavender[2]).hline(10, 123, 60, R.lavender[4]).rect(54, 124, 16, 4, R.lavender[1]).rect(cx - 7, 120, 15, 8, R.lavender[3]).hline(cx - 7, 124, 15, R.lavender[1]);
  return b;
};

/** So steep that one climbs it like a ladder. With its picture in the pond it makes a full circle. */
const moonBridge = (): Bitmap => {
  const b = new Bitmap(96, 62);
  const cx = 48;
  const y1 = 42;
  const w = ramp(0xb4603c);
  b.oval(cx, 48, 47, 13, 0x5a8f9c).oval(cx - 3, 46.5, 43, 10, 0x79b0b4);
  b.oval(cx, y1 + 1, 22, 12, 0x4c7f8e).oval(cx, y1, 18, 9, 0x6aa2aa);
  for (let y = 0; y < y1 + 2; y++) {
    for (let x = 0; x < 96; x++) {
      const d = Math.hypot((x + 0.5 - cx) * 1.02, y + 0.5 - y1);
      const a = Math.atan2(y1 - y, x - cx);
      if (d > 22 && d < 28) b.px(x, y, d > 26.6 ? w[4] : d < 23.4 ? w[0] : Math.floor(a * 14) % 2 ? w[3] : w[2]);
      if (d > 36 && d < 38.2) b.px(x, y, x < cx ? w[4] : w[3]);
      if (d >= 28 && d <= 36 && ((a * 7 + 0.18) % 1 + 1) % 1 < 0.17) b.px(x, y, w[1]);
    }
  }
  for (const x of [8, 84]) b.rect(x, y1 - 14, 4, 16, w[2]).rect(x - 1, y1 - 16, 6, 2, w[4]).vline(x + 3, y1 - 14, 16, w[0]);
  for (const [x, y, n] of [[14, 52, 9], [62, 55, 12], [36, 57, 8], [74, 47, 7]] as const) b.hline(x, y, n, 0xc6e4de);
  for (const [x, y] of [[24, 54], [70, 50]] as const) b.rect(x, y, 4, 2, 0xf08a3c).px(x + 4, y, C.paper);
  return b;
};

const lantern = (): Bitmap => {
  const b = new Bitmap(18, 30);
  const [d, k, m, h, l] = ramp(0xa8a49c);
  b.rect(4, 27, 10, 3, k).hline(4, 27, 10, h).rect(7, 18, 4, 9, m).vline(10, 18, 9, k).rect(4, 16, 10, 2, h).hline(4, 17, 10, k);
  b.rect(5, 10, 8, 6, m).rect(7, 11, 4, 4, 0xffdc8c, MAT.glow).vline(12, 10, 6, k);
  b.poly([[0, 10], [5, 5], [13, 5], [18, 10]], m).hline(1, 9, 16, d).hline(5, 5, 7, l).line(1, 8, 5, 5, l).rect(8, 1, 2, 4, h).px(9, 3, k);
  return b;
};

// ------------------------------------------------------------------------------------------------ music and copper

const COPPER = ramp(0xb06a44);

/** The museum hides among the trees; only its tower twists out of them, wider at the top than at its foot. */
const museum = (): Bitmap => {
  const b = new Bitmap(196, 146);
  const [deep, dark, mid, high, light] = COPPER;
  // The long, low house.
  b.poly([[0, 112], [118, 106], [118, 146], [0, 146]], mid).poly([[0, 112], [118, 106], [118, 109], [0, 115]], light);
  b.rect(6, 122, 104, 9, 0x4c6472, MAT.window + 26).rect(6, 122, 104, 2, 0x86a8ac, MAT.window + 26);
  for (let x = 14; x < 110; x += 12) b.vline(x, 122, 9, dark);
  for (let y = 16; y < 146; y++) {
    const t = 1 - (y - 16) / 130;
    const left = 116 - 6 * Math.sin(t * Math.PI) + 2 * t;
    const right = 152 + 42 * t ** 1.3;
    // The corner between its two faces wanders: that is the twist.
    const edge = left + (right - left) * (0.72 - 0.34 * t);
    for (let x = Math.round(left); x < right; x++) {
      const lit = x < edge;
      let c = lit ? mid : dark;
      // Tall sheets of metal lean with the walls, and are dimpled like bark.
      const sheet = Math.floor(((x - left) / (right - left)) * 9.99);
      if (Math.floor(((x + 1 - left) / (right - left)) * 9.99) !== sheet) c = lit ? dark : deep;
      else if ((x + y * 3 + sheet * 5) % 13 === 0 && (y + sheet * 4) % 16 < 10) c = lit ? high : mid;
      b.px(x, y, c);
    }
    b.px(left, y, light); b.px(edge, y, high);
  }
  // The floor from which one sees the whole park.
  for (let x = 118; x < 192; x++) {
    const c = x < 147 ? 0x9cc4cc : 0x5f8494;
    b.rect(x, 22, 1, 10, x % 7 === 0 ? COPPER[0] : c, x % 7 === 0 ? MAT.solid : MAT.window + 27);
  }
  b.rect(115, 14, 80, 3, light).rect(147, 14, 48, 3, high).hline(115, 17, 80, deep);
  return b;
};

const SANDSTONE = ramp(0xdcc49c);

const column = (b: Bitmap, x: number, y: number, h: number): void => {
  const [, dark, mid, high, light] = SANDSTONE;
  b.rect(x, y + 2, 5, h - 4, high).vline(x, y + 2, h - 4, light).vline(x + 3, y + 2, h - 4, mid).vline(x + 4, y + 2, h - 4, dark);
  b.rect(x - 1, y, 7, 2, light).hline(x - 1, y + 2, 7, dark).rect(x - 1, y + h - 2, 7, 2, high);
};

/** A shell for the band between two rows of columns. */
const stage = (): Bitmap => {
  const b = new Bitmap(224, 92);
  const [deep, dark, mid, high, light] = SANDSTONE;
  for (const x of [4, 150]) {
    b.rect(x, 46, 70, 38, mix(deep, C.navy, 0.1)).rect(x, 46, 70, 6, deep);
    for (let i = 0; i < 6; i++) column(b, x + 2 + i * 12, 47, 38);
    b.rect(x - 2, 36, 74, 11, mid).hline(x - 2, 36, 74, light).hline(x - 3, 40, 76, high).hline(x - 2, 46, 74, dark);
    for (let q = x; q < x + 70; q += 5) b.rect(q, 31, 2, 5, high);
    b.rect(x - 2, 29, 74, 2, light);
  }
  b.rect(72, 14, 80, 74, mid).rect(142, 14, 10, 74, dark).rect(69, 11, 86, 4, high).hline(69, 11, 86, light).hline(69, 15, 86, deep);
  b.rect(76, 4, 72, 7, mid).hline(75, 3, 74, light).hline(76, 10, 72, dark);
  // The shell itself: coffers in rings that catch less and less light.
  for (let y = 22; y < 80; y++) {
    for (let x = 86; x < 138; x++) {
      const dx = x + 0.5 - 112;
      const dy = Math.min(0, y + 0.5 - 48);
      const d = Math.hypot(dx, dy);
      if (d > 26) continue;
      const a = Math.atan2(-dy, dx);
      const grid = d % 7 < 1.4 || (y < 48 && ((a * 5) % 1) < 0.16) || (y >= 48 && (x - 86) % 9 === 0);
      const depth = clamp((d - 4) / 24 + (dx > 0 ? 0.2 : -0.1), 0, 1);
      const base = mix(0x7a5c5a, 0xd0ac86, depth);
      b.px(x, y, grid ? mix(base, C.paper, 0.2) : base);
    }
  }
  for (let i = 0; i < 48; i++) {
    const a = (i / 47) * Math.PI;
    b.px(112 + Math.cos(a) * 27, 48 - Math.sin(a) * 27, light); b.px(112 + Math.cos(a) * 28, 48 - Math.sin(a) * 28, high);
  }
  column(b, 76, 24, 60);
  column(b, 143, 24, 60);
  b.oval(112, 18, 3, 3, light);
  b.rect(0, 84, 224, 8, high).hline(0, 84, 224, light).hline(0, 88, 224, dark).rect(82, 80, 60, 5, light).hline(82, 84, 60, dark);
  // The band: white jackets, brass, a drum.
  for (let i = 0; i < 6; i++) {
    const x = 88 + i * 8;
    b.rect(x, 68, 5, 7, C.paper).rect(x, 75, 5, 5, C.navy).rect(x + 1, 64, 3, 4, [0xe3a877, 0xa0674a, 0xf5c9a2][i % 3]!).rect(x + 1, 63, 3, 2, 0x4a3038);
    if (i % 2 === 0) b.rect(x + 3, 69, 5, 2, C.taxi).rect(x + 7, 68, 1, 4, 0xf9dd8a);
  }
  return b;
};

/** Green benches in a row, seen from behind. */
const benches = (): Bitmap => {
  const b = new Bitmap(180, 9);
  for (let x = 0; x < 180; x += 23) b.rect(x, 0, 19, 2, 0x6f9a78).rect(x, 3, 19, 2, 0x547f66).vline(x + 2, 0, 9, 0x35574e).vline(x + 16, 0, 9, 0x35574e);
  return b;
};

// ------------------------------------------------------------------------------------------------ the lake

/** The Chinese pavilion on the shore. */
const pavilion = (): Bitmap => {
  const b = new Bitmap(92, 82);
  const green = ramp(0x4c9a7a);
  const cx = 46;
  const [, dark, mid, high] = LACQUER;
  b.oval(cx, 4, 2.5, 3.5, C.taxi);
  eaves(b, cx, 7, 26, 13, green);
  b.rect(cx - 15, 21, 30, 7, mid).rect(cx + 9, 21, 6, 7, dark);
  for (let x = cx - 13; x < cx + 12; x += 5) b.rect(x, 23, 3, 3, C.taxi);
  eaves(b, cx, 28, 41, 12, green);
  b.rect(cx - 33, 41, 66, 4, 0x3f7f9c).hline(cx - 33, 44, 66, C.taxi);
  for (let x = cx - 30; x < cx + 28; x += 6) b.rect(x, 42, 3, 1, C.paper);
  // Open on all sides: water and light between the pillars.
  for (const [i, x] of [-32, -12, 8, 28].entries()) b.rect(cx + x, 45, 4, 27, i > 2 ? dark : mid).vline(cx + x, 45, 27, i > 2 ? mid : high);
  b.rect(cx - 28, 62, 16, 1, high).rect(cx + 12, 62, 16, 1, high).rect(cx - 28, 66, 56, 1, dark);
  for (let x = cx - 26; x < cx + 28; x += 4) if (Math.abs(x - cx) > 11) b.vline(x, 62, 9, mid);
  b.rect(cx - 6, 64, 12, 3, R.lavender[3]).rect(cx - 2, 67, 4, 5, R.lavender[1]);
  b.rect(4, 72, 84, 4, R.lavender[3]).hline(4, 72, 84, R.lavender[4]).rect(1, 76, 90, 6, R.lavender[1]);
  for (let x = 1; x < 90; x += 11) b.rect(x, 76, 9, 5, R.lavender[2]);
  return b;
};

/** A steep green hill in the water. The waterfall runs down its cleft and is a drawing of its own. */
const ISLE = { w: 216, h: 92, fall: 92 } as const;
const island = (): Bitmap => {
  const b = new Bitmap(ISLE.w, ISLE.h);
  const rock = ramp(0x8d8492);
  crown(b, 81, LEAVES.oak, [
    [108, 26, 34, 14], [70, 38, 32, 13], [146, 38, 34, 13], [38, 56, 30, 12], [178, 56, 30, 12], [108, 46, 36, 14], [18, 74, 17, 10], [200, 74, 15, 10], [62, 66, 30, 14], [150, 66, 32, 14], [176, 74, 26, 10], [44, 76, 24, 9], [108, 72, 40, 16],
  ], 4);
  b.rect(8, 80, 200, 12, LEAVES.oak[1]);
  // Boulders on both sides of the cleft, big ones below.
  for (const [x, y, rx, ry] of [
    [84, 32, 9, 6], [106, 31, 10, 6], [76, 44, 11, 8], [114, 43, 12, 8], [88, 50, 8, 8], [105, 53, 8, 7], [70, 60, 13, 9], [122, 59, 13, 9], [84, 66, 10, 9], [108, 68, 11, 9], [66, 78, 14, 10], [128, 77, 14, 10], [82, 82, 13, 9], [112, 83, 14, 9],
  ] as const) b.oval(x, y, rx, ry, rock[0]).oval(x - 0.5, y - 0.8, rx - 1, ry - 1, rock[1]).oval(x - 1.5, y - 1.6, rx - 2.6, ry - 2.4, rock[2]).oval(x - 2.5, y - ry * 0.45, rx * 0.55, ry * 0.32, rock[4]);
  b.rect(ISLE.fall - 1, 32, 12, 56, rock[0]);
  for (let x = 6; x < 210; x += 13) b.oval(x + 5, 89, 7, 4, rock[x % 2 ? 1 : 2]).oval(x + 4, 88, 5, 2, rock[3]);
  return b;
};

const fall = (n: number): Bitmap => {
  const b = new Bitmap(18, 64);
  for (let x = 0; x < 10; x++) {
    for (let y = 0; y < 58; y++) {
      const run = (y - n * 3 + ((x * 7) % 12) + 48) % 12;
      b.px(4 + x + (y > 40 && x > 6 ? 1 : 0), y, run < 4 ? C.paper : run < 8 ? 0xcfe8ea : 0x9cc8d6);
    }
  }
  for (let i = 0; i < 6; i++) b.oval(2 + i * 3, 60 + ((i + n) % 2), 2.5, 2.5, (i + n) % 3 ? C.paper : 0xcfe8ea);
  return b;
};

/** Two people side by side, pedalling. The wheel between the floats throws up water. */
const pedalBoat = (hull: number, n: number, left: readonly [number, number, number], right: readonly [number, number, number]): Bitmap => {
  const b = new Bitmap(46, 27);
  const [deep, dark, mid, high, light] = ramp(hull);
  for (const [x, [skin, hair, shirt]] of [[13, left], [24, right]] as const) {
    b.rect(x, 9, 8, 9, shirt).rect(x + 6, 9, 2, 9, mix(shirt, C.navy, 0.28)).rect(x + 6, 12, 5, 2, skin);
    b.rect(x + 1, 1, 7, 8, skin).rect(x, 0, 7, 3, hair).rect(x, 2, 2, 5, hair).rect(x + 6, 4, 1, 2, C.navy);
  }
  b.poly([[2, 15], [40, 15], [45, 12], [43, 21], [38, 24], [5, 24]], mid).rect(3, 15, 37, 2, light).rect(8, 20, 32, 4, dark).hline(8, 23, 30, deep);
  b.oval(22, 20, 6, 5, high).oval(22, 20.5, 4, 3.5, deep);
  const spray = n % 2;
  b.rect(12 + spray, 23, 5, 2, C.paper).rect(7 - spray, 22 - spray, 3, 2, C.paper).hline(1, 25, 14, 0xcfe8ea).hline(20 - spray, 25, 20, 0xb4d8de);
  return b;
};

export const drawSights = (atlas: Atlas): void => {
  atlas.add('pk-glasshouse', glasshouse());
  atlas.add('pk-carpet', carpet());
  atlas.add('pk-windmill', windmill());
  for (let n = 0; n < 6; n++) atlas.add(`pk-sails-${n}`, sails(n), SPAN / 2, SPAN / 2);
  atlas.add('pk-tulips', tulips());
  atlas.add('pk-pagoda', pagoda());
  atlas.add('pk-moonbridge', moonBridge());
  atlas.add('pk-lantern', lantern());
  atlas.add('pk-museum', museum());
  atlas.add('pk-stage', stage());
  atlas.add('pk-benches', benches());
  atlas.add('pk-pavilion', pavilion());
  atlas.add('pk-island', island());
  for (let n = 0; n < 4; n++) atlas.add(`pk-fall-${n}`, fall(n), ISLE.w / 2 - ISLE.fall + 4, 60);
  for (let n = 0; n < 2; n++) {
    atlas.add(`pk-pedalo-a-${n}`, pedalBoat(0xf2c04a, n, [0xf5c9a2, 0x6a3a34, C.cyan], [0xa0674a, 0x2f2436, C.paper]));
    atlas.add(`pk-pedalo-b-${n}`, pedalBoat(0x58a8c8, n, [0xe3a877, 0x3a2a34, C.pink], [0xf0b08c, 0xe0b34a, 0x7eb06a]));
  }
};

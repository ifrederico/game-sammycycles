import { Bitmap, mix } from '../../Bitmap.ts';
import { ramp, type Ramp } from '../../Palette.ts';
import { clamp01, smoothstep } from '../../../utils/Math.ts';
import { cliff, wave } from './cliff.ts';

/** The city's end of the Golden Gate Bridge: a green knoll with cypresses, a tower of concrete that the road goes past, and the rocks under it. */

/** The colour of cast concrete in the morning, and of its side that lies in the shade. */
export const CAST: Ramp = [0x6f6480, 0x9e90a0, 0xcdbda8, 0xe4d5b8, 0xfaedcf];
const TURF: Ramp = [0x2c4a44, 0x3c6350, 0x55805a, 0x7a9f66, 0xa9c07c];
/** The cliff under the city's end of it. */
export const ROCK = ramp(0xa67a60);

/** Pixels right of the end of the road at which the water begins, by pixels under it. The surf follows this line. */
export const gateShore = (down: number): number => 98 + (down - 60) * 0.32 + Math.sin(down / 24) * 11 + wave(down / 13, 52) * 9 + wave(down / 3.1, 51) * 6;

/** Pixels right of the end of the road at which the daylight ends. The ground shader knows this line, too (`shore` in terrain.frag.glsl). */
export const gateDusk = (down: number): number => -52 + down * 0.3 + Math.sin(down / 26) * 4;

/** How far under the end of the road the ground lies right of it. */
const slope = (u: number): number => (u < 26 ? 12 : 12 + (u - 26) * 0.62 + wave(u / 9, 7) * 4 + Math.max(0, u - 90) ** 2 * 0.02);

export const GATE_CLIFF = { w: 414, h: 520, at: 130 } as const;

/** Rocks that stand alone in the surf: pixels right of the end of the road and under it, and half their width. */
export const GATE_STACKS = [[172, 146, 11], [189, 153, 6], [214, 262, 13]] as const;

export const gateCliff = (): Bitmap => {
  const b = cliff({
    ...GATE_CLIFF, seed: 77,
    dusk: gateDusk,
    to: gateShore,
    top: slope,
    rock: ROCK, green: TURF,
    turf: (u) => (u < 90 ? 9 + 15 * wave(u / 8, 4) + 12 * smoothstep(60, 10, u) : Math.max(0, 14 - (u - 90) * 0.6)),
    earth: 0x3c2e39,
  });
  for (const [u, down, r] of GATE_STACKS) {
    // Low and round, washed by every wave: only the top of it is dry.
    for (let i = -r; i <= r; i++) {
      const v = i / (r + 0.5);
      const up = Math.round(Math.sqrt(1 - v * v) * r * 0.8 * (0.7 + 0.6 * wave((u + i) / 5, 71)));
      for (let k = 0; k < up; k++) {
        const face = i + (up - k) * 0.6;
        b.px(GATE_CLIFF.at + u + i, down - k, k < 2 ? mix(ROCK[0], 0x2b3350, 0.5) : k === up - 1 && v < 0.4 ? ROCK[3] : face < 0 ? mix(ROCK[2], ROCK[1], 0.3) : face < r * 0.7 ? ROCK[1] : mix(ROCK[1], ROCK[0], 0.6));
      }
    }
  }
  return b;
};

/** A cypress that has stood in the wind from the sea for a hundred years. The trunk leans, the crown lies in shelves. */
const cypress = (b: Bitmap, x: number, foot: number, h: number, seed: number): void => {
  const lean = h * 0.4;
  const bark = [0x4a3646, 0x6d5148, 0x9a7a62] as const;
  const at = (v: number): number => x + lean * v * v;
  for (let i = 0; i < h * 0.74; i++) {
    const v = i / (h * 0.74);
    const w = Math.max(2, Math.round(7 - v * 5 + Math.max(0, 3 - i / 2)));
    const px = Math.round(at(v) - w / 2);
    b.rect(px, foot - i, w, 1, bark[1]).hline(px, foot - i, 1, bark[2]).hline(px + w - 1, foot - i, 1, bark[0]);
    if (w > 4) b.px(px + 1, foot - i, bark[2]);
  }
  // Two boughs.
  b.line(at(0.5), foot - h * 0.37, x - h * 0.06, foot - h * 0.66, bark[0]).line(at(0.5) + 1, foot - h * 0.37, x - h * 0.06 + 1, foot - h * 0.66, bark[1]);
  b.line(at(0.62), foot - h * 0.46, x + h * 0.66, foot - h * 0.66, bark[0]).line(at(0.62), foot - h * 0.46 - 1, x + h * 0.66, foot - h * 0.66 - 1, bark[1]);
  for (const [dx, up, rx, ry] of [[0.72, 0.62, 0.36, 0.07], [0.02, 0.68, 0.27, 0.075], [0.52, 0.78, 0.5, 0.1], [0.3, 0.9, 0.36, 0.085]] as const) {
    const cx = x + dx * h;
    const cy = foot - up * h;
    // Every shelf is flat below and in small clouds above.
    for (let u = Math.floor(-rx * h); u <= rx * h; u++) {
      const k = Math.sqrt(Math.max(0, 1 - (u / (rx * h)) ** 2));
      const hi = Math.round(k * ry * h * (0.86 + 0.5 * wave(u / 5, seed + Math.round(up * 40))));
      const lo = Math.round(k * ry * h * 0.5 + wave(u / 3, seed + 9) * 2);
      for (let v = -hi; v <= lo; v++) {
        const t = (v + hi) / (hi + lo + 1);
        const side = u / (rx * h);
        const n = t + side * 0.18 + (wave(u / 4 + v / 3, seed + 3) - 0.5) * 0.24;
        b.px(cx + u, cy + v, n < 0.16 ? TURF[4] : n < 0.36 ? TURF[3] : n < 0.62 ? TURF[2] : n < 0.86 ? TURF[1] : TURF[0]);
      }
    }
  }
};

/** Column under the end of the road, and row at its height. */
export const KNOLL = { w: 470, h: 230, at: 350, row: 160 } as const;

/** Height of the knoll over the end of the road, by pixels from it. */
const knollTop = (u: number): number => {
  const rise = 25 + 27 * smoothstep(-345, -170, u) - 21 * smoothstep(-150, -20, u);
  return rise + wave(u / 17, 12) * 5 + wave(u / 6, 13) * 2 - Math.max(0, u + 6) * 0.72;
};

export const knoll = (): Bitmap => {
  const { w, h, at, row } = KNOLL;
  const b = new Bitmap(w, h);
  cypress(b, at - 232, row - 47, 86, 5);
  cypress(b, at - 176, row - 50, 104, 11);
  cypress(b, at - 112, row - 38, 66, 23);
  for (let x = 0; x < w; x++) {
    const u = x - at;
    // It begins as a low hedge at the wall of the last house.
    const up = Math.round(knollTop(u));
    for (let y = row - up; y < h; y++) {
      const d = y - (row - up);
      // Light and shade lie on it in a few broad folds.
      const fold = wave((x + d * 0.7) / 34, 6) + 0.22 * (wave(x / 7 + d / 5, 8) - 0.5) - d * 0.012;
      b.px(x, y, d < 1 ? TURF[4] : d < 3 ? TURF[3] : fold > 0.6 ? TURF[3] : fold > 0.26 ? TURF[2] : TURF[1]);
    }
  }
  // Yellow bush lupine in small cushions.
  for (const [u, r] of [[-300, 4], [-262, 5], [-146, 5], [-86, 6], [-62, 4]] as const) {
    const x = at + u;
    const y = row - Math.round(knollTop(u)) + 2;
    b.oval(x, y, r * 1.5, r, TURF[1]).oval(x - 0.5, y - 1, r * 1.25, r * 0.7, TURF[2]);
    for (let i = 0; i < r; i++) b.px(x - r + i * 2 + 1, y - r + 1 + ((i * 5) % 3), 0xf0cf72);
  }
  return b;
};

export const PYLON = { w: 40, h: 132 } as const;

/** One tall stone of cast concrete at the beginning of the bridge. It steps in as it rises, like the towers do. */
export const pylon = (): Bitmap => {
  const { w, h } = PYLON;
  const b = new Bitmap(w, h);
  const c = CAST;
  const block = (x: number, y: number, wide: number, high: number, side: number): void => {
    b.rect(x, y, wide, high, c[2]).rect(x + wide - side, y, side, high, c[1]).vline(x, y, high, c[4]).vline(x + 1, y, high, c[3]).vline(x + wide - 1, y, high, c[0]);
    b.hline(x, y, wide - side, c[4]).hline(x, y + 1, wide - side, c[3]).hline(x + wide - side, y, side, c[2]);
  };
  // Under each step the shadow of the one above.
  block(11, 0, 18, 12, 5);
  block(8, 9, 24, 26, 7);
  block(5, 32, 30, 84, 8);
  block(1, 108, 38, 24, 9);
  // Flutes run up the front into the crown.
  for (const [x, y, high] of [[11, 40, 66], [16, 36, 70], [21, 40, 66]] as const) b.rect(x, y, 2, high, c[1]).vline(x + 2, y + 1, high, c[4]).hline(x, y, 2, c[0]);
  for (const x of [13, 19]) b.rect(x, 14, 2, 16, c[1]).vline(x + 2, 15, 15, c[4]);
  // Marks of the boards it was cast in.
  for (const y of [58, 84]) b.hline(6, y, 4, mix(c[2], c[1], 0.45)).hline(28, y, 6, mix(c[1], c[0], 0.4));
  b.hline(3, 118, 26, mix(c[2], c[1], 0.5)).hline(30, 118, 8, mix(c[1], c[0], 0.4));
  // Rust below the seat of the cable, and moss at the foot.
  for (const [x, k] of [[2, 4], [5, 2], [12, 3], [22, 2], [27, 5], [34, 4]] as const) b.vline(x, h - k, k, TURF[1]).hline(x, h - k, 1, TURF[3]);
  return b;
};

/** Column under the end of the road. The top row lies eight pixels under the riding line there. */
export const ABUTMENT = { w: 230, h: 178, at: 115 } as const;

/** What the ledge under the pier is made of, and how high its foot is over the lower edge of the drawing. */
export interface Ledge {
  rock: Ramp;
  /** 1 if the land lies on the left of the bridge, -1 if on the right. */
  land: 1 | -1;
}

/** What carries the first span: a wall that steps down out of the street, and in it three tall narrow arches. It stands on a ledge of the rock beside it. */
export const abutment = ({ rock, land }: Ledge): Bitmap => {
  const { w, h, at } = ABUTMENT;
  const b = new Bitmap(w, h);
  const c = CAST;
  const DUSK = 0x211c30;
  // `m` counts from the end of the road towards the water. Inland and further down there is less and less light.
  const inland = (m: number): number => smoothstep(-8, -100, m);
  const tone = (m: number, y: number, v: number): number => mix(v, DUSK, Math.min(0.9, Math.round(inland(m) * 7) / 9 + Math.round((y / h) * 4) / 12 + 0.06));
  const put = (u: number, y: number, v: number): void => b.px(at + u, y, tone(u * land, y, v));
  // The body stands between two buttresses, right under the end of the road.
  const [left, right] = land > 0 ? [-40, 34] : [-34, 40];
  for (let y = 0; y < h; y++) {
    for (let u = left; u < right; u++) {
      const edge = u - left;
      const off = right - 1 - u;
      let v = edge < 2 ? c[4] : off < 9 ? (off === 0 ? c[0] : c[1]) : c[2];
      if (y % 23 === 22) v = mix(v, c[1], 0.6);
      put(u, y, v);
    }
  }
  const back = land > 0 ? left : right - 1;
  // Shoulders: courses that reach out under the street, each shorter than the one above. Further down the stones of the wall are toothed into the earth.
  for (let y = 0; y < h - 30; y++) {
    const row = Math.floor(y / 7);
    const reach = [66, 58, 45, 37, 23, 14, 5, 11, 3, 8, 12, 4, 9, 2, 10, 5, 12, 3, 7, 11, 4][row] ?? 6;
    for (let i = 1; i <= reach; i++) {
      const joint = y % 7 === 6 || (row > 6 && i === reach);
      put(back - i * land, y, joint ? c[0] : y % 7 === 0 ? c[3] : row > 5 ? c[1] : i === reach && land > 0 ? c[4] : c[2]);
    }
  }
  // A cornice along the top.
  for (let u = land > 0 ? left - 66 : left - 3; u < (land > 0 ? right + 3 : right + 66); u++) {
    for (const [y, v] of [[8, c[4]], [9, c[3]], [10, c[3]], [11, c[1]]] as const) put(u, y, v);
    if (u >= left && u < right) put(u, 12, c[1]);
  }
  // The arches.
  for (const x of land > 0 ? [-32, -13, 6] : [-26, -7, 12]) {
    const wide = 13;
    const r = wide / 2;
    for (let y = 22; y < h; y++) {
      for (let i = 0; i < wide; i++) {
        const dx = i + 0.5 - r;
        if (y < 22 + r && Math.hypot(dx, y + 0.5 - 22 - r) > r) continue;
        put(x + i, y, i < 3 ? 0x3a3050 : i > wide - 3 ? c[1] : 0x54486a);
      }
    }
    for (let i = -1; i <= wide; i++) {
      const dx = i + 0.5 - r;
      put(x + i, Math.round(22 + r - Math.sqrt(Math.max(0, (r + 1) ** 2 - dx * dx))) - 1, c[4]);
    }
  }
  // Its foot stands on a ledge: broad stones that lie a little over each other, and lose themselves in the dark on the side of the land.
  const top = (m: number): number => h - 35 + m * 0.2 + Math.round(wave(m / 9, 61) * 5) + (wave(m / 21, 62) > 0.5 ? 3 : 0);
  for (let u = -at; u < w - at; u++) {
    const m = u * land;
    const y0 = Math.round(top(m));
    if (u >= left && u < right) for (let y = y0; y < h; y++) b.clearPx(at + u, y);
    if (m < -46 || m > 41) continue;
    // Its lower edge is frayed as well.
    const y1 = y0 + 15 + 8 * wave(m / 11, 63) + 4 * wave(m / 2.6, 64) - Math.max(0, -m - 30) * 0.5 - Math.max(0, m - 26) * 0.7;
    for (let y = y0; y < y1; y++) {
      const d = y - y0;
      const crack = Math.abs(((u + d * 0.5 * land + 200) % 23) - 11 - wave(d / 5, 65 + Math.floor((u + d * 0.5 * land + 200) / 23)) * 8) < 0.7;
      const v = d < 1 ? rock[4] : d < 3 ? rock[3] : crack && d > 3 ? rock[0] : d < 9 + 5 * wave(u / 6, 66) ? rock[2] : rock[1];
      b.px(at + u, y, mix(v, DUSK, Math.min(0.96, 0.26 + Math.round(smoothstep(24, -46, m) * 7) / 10 + clamp01((d - 4) / 13) * smoothstep(46, 16, m))));
    }
  }
  return b;
};

/** A low wall along the pavement from the last house to the bridge: 48 pixels of it, laid along the road like the railing it leads to. */
export const parapet = (): Bitmap => {
  const b = new Bitmap(48, 13);
  const c = CAST;
  b.rect(0, 2, 48, 11, c[2]).hline(0, 0, 48, c[4]).hline(0, 1, 48, c[3]).hline(0, 2, 48, c[1]).hline(0, 12, 48, c[1]);
  for (let x = 6; x < 48; x += 8) b.rect(x, 5, 3, 5, c[1]).hline(x, 5, 3, c[0]).vline(x + 3, 5, 5, c[3]);
  b.rect(0, 0, 4, 13, c[2]).vline(0, 0, 13, c[4]).vline(3, 0, 13, c[1]).hline(0, 0, 4, c[4]);
  return b;
};

/** The post with which it begins. */
export const post = (): Bitmap => {
  const b = new Bitmap(10, 22);
  const c = CAST;
  b.rect(1, 4, 8, 18, c[2]).vline(1, 4, 18, c[4]).rect(7, 4, 2, 18, c[1]).rect(0, 3, 10, 2, c[3]).hline(0, 3, 10, c[4]).hline(0, 5, 10, c[1]);
  b.oval(5, 1.5, 3, 2, c[3]).hline(3, 0, 1, c[4]);
  return b;
};

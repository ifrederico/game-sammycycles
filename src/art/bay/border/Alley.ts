import type { Atlas } from '../../Atlas.ts';
import { Bitmap, mix } from '../../Bitmap.ts';
import type { Ramp } from '../../Palette.ts';
import { column, GLOW, GOLD, JADE, LACQUER, lantern, lattice, neon, NIGHT, rail, roof, sign, TILE, TUBE, win } from '../chinatown/Tools.ts';
import { BRICK, COBALT, CREAM, MANGO, PINK, arched, paint } from '../mission/Kit.ts';

/**
 * The street that runs away behind the gate of Chinatown. The Mission is its left side, Chinatown its right one, and they
 * meet under the gate. Every house is a stretch of one of two walls in perspective: a pixel `u` away from the middle shows
 * what is `CORNER / u` deep, and everything there is `u / CORNER` of its height.
 */

/** From the middle to the corner houses, and how wide these are. */
const CORNER = 96;
const FRONT = 36;
const HALF = CORNER + FRONT;
/** Rows from the foot of the gate up to the eye, and down to where the pavement hides everything. */
const EYE = 19;
const DEEP = 34;
const TALL = 134;
/** What the evening does to walls far away. */
const DUSK = 0x7c4a78;

interface Front {
  /** Where it ends, in pixels from the middle. The first one begins at the corner. */
  to: number;
  /** Height over the eye at the corner. */
  high: number;
  wall: Ramp;
  trim: Ramp;
  /** Rows of windows: height of their sill, and which of them are lit. */
  floors: readonly (readonly [sill: number, lit: number])[];
  windows: number;
  /** Glazed tiles instead of a cornice. */
  tiles?: Ramp;
  stairs?: boolean;
  balcony?: number;
}

const SEA = paint(0x3f9c94);
const OCHRE = paint(0xd89a4a);
const ROSE = paint(0xc8586a);

const LEFT: readonly Front[] = [
  { to: 80, high: 96, wall: BRICK, trim: CREAM, floors: [[64, 1], [34, 0]], windows: 1 },
  { to: 63, high: 76, wall: COBALT, trim: MANGO, floors: [[52, 2], [26, 1]], windows: 2, stairs: true },
  { to: 40, high: 80, wall: PINK, trim: CREAM, floors: [[56, 1], [30, 2]], windows: 3 },
];
const RIGHT: readonly Front[] = [
  { to: 78, high: 90, wall: ROSE, trim: GOLD, floors: [[60, 1], [32, 1]], windows: 1, balcony: 56 },
  { to: 60, high: 68, wall: OCHRE, trim: LACQUER, floors: [[44, 1], [20, 2]], windows: 2, tiles: TILE.red },
  { to: 40, high: 86, wall: SEA, trim: GOLD, floors: [[60, 2], [34, 1]], windows: 3 },
];

/** One side of the street. `side` is -1 for the left one, which lies in the shade. */
const wall = (b: Bitmap, side: 1 | -1, houses: readonly Front[], eye: number): void => {
  let from = CORNER;
  houses.forEach((o, n) => {
    const { to, high } = o;
    const far = n * 0.13;
    const tone = (c: number): number => mix(c, DUSK, far);
    const [dark, body, light] = side < 0 ? [o.wall[0], o.wall[1], o.wall[2]] : [o.wall[1], mix(o.wall[1], o.wall[2], 0.6), o.wall[3]];
    for (let u = from - 1; u >= to; u--) {
      const x = HALF + (side < 0 ? -u - 1 : u);
      const k = (u + 0.5) / CORNER;
      const row = (h: number): number => Math.round(eye - h * k);
      // How far along the house: depth, not pixels, so windows get narrower on the way.
      const t = (1 / (u + 0.5) - 1 / from) / (1 / to - 1 / from);
      const top = row(high);
      b.vline(x, top, Math.max(1, b.h - top), tone(body));
      for (let h = high - 14; h > -10; h -= 5) if ((u + h * 3) % 7 < 3) b.px(x, row(h), tone(dark));
      if (u === from - 1) b.vline(x, top, b.h - top, tone(light));
      if (u === to) b.vline(x, top, b.h - top, tone(dark));
      const s = t * o.windows;
      const w = s % 1;
      const nth = Math.floor(s);
      o.floors.forEach(([sill, lit], f) => {
        const a = row(sill + 17);
        const z = row(sill);
        if (w > 0.2 && w < 0.8) {
          const on = (nth + f + lit) % 2 === 0;
          b.vline(x, a - 1, z - a + 2, tone(o.trim[side < 0 ? 1 : 2]));
          for (let y = a; y < z; y++) b.px(x, y, on ? (y - a < 4 ? 0xffe0a0 : 0xf0a850) : y - a < 3 ? 0x7088a8 : 0x46587c, on ? GLOW : win(20 + n * 5 + f * 2 + nth + (side > 0 ? 16 : 0)));
          if (Math.abs(w - 0.5) < 0.5 / Math.max(3, (from - to) / o.windows)) b.vline(x, a, z - a, tone(dark));
          b.px(x, Math.round((a + z) / 2), tone(dark));
        }
        if (w > 0.14 && w < 0.86) b.px(x, z, tone(o.trim[side < 0 ? 2 : 3]));
      });
      if (o.stairs) {
        // Landings with railings, and one flight down from each to the next.
        for (const h of [48, 22]) {
          if (t < 0.06 || t > 0.94) continue;
          b.px(x, row(h), 0x1c2140);
          b.px(x, row(h + 9), 0x2c3358);
          if (u % 2 === 0) b.vline(x, row(h + 9), row(h) - row(h + 9), 0x2c3358);
          const slope = h - 26 * (h === 48 ? t : 1 - t);
          b.px(x, row(slope), 0x1c2140);
          b.px(x, row(slope) + 1, 0x3c446c);
        }
      }
      if (o.balcony !== undefined) {
        const h = o.balcony;
        b.vline(x, row(h + 10), row(h) - row(h + 10), u % 3 === 0 ? JADE[3] : JADE[0]);
        b.px(x, row(h + 10), JADE[4]);
        b.vline(x, row(h), 2, GOLD[1]);
      }
      if (o.tiles) {
        const curl = Math.max(0, 4 - (from - 1 - u));
        for (let y = row(high + 13) - curl; y <= top - curl; y++) b.px(x, y, tone(u % 4 === 0 ? o.tiles[0] : o.tiles[y < row(high + 9) ? 3 : 2]));
        b.px(x, row(high + 13) - curl, tone(o.tiles[4]));
        b.px(x, top - curl + 1, TUBE.gold[0], neon(2));
      } else {
        const c = row(high - 7);
        b.vline(x, top - 1, c - top + 1, tone(o.trim[side < 0 ? 1 : 2]));
        b.px(x, top - 1, tone(o.trim[side < 0 ? 3 : 4]));
        b.px(x, c, tone(dark));
        if (u % 3 === 0) b.vline(x, c - 2, 2, tone(o.trim[0]));
      }
    }
    from = to;
  });
};

const street = (): Bitmap => {
  const b = new Bitmap(HALF * 2, TALL + DEEP);
  const foot = TALL;
  const eye = foot - EYE;
  wall(b, -1, LEFT, eye);
  wall(b, 1, RIGHT, eye);

  // The corner of the Mission: brick, two arched windows to a floor, and a curved gable with a round eye.
  const l = 0;
  const lt = 24;
  b.rect(l, lt, FRONT, b.h - lt, BRICK[2]).vline(l, lt, b.h - lt, BRICK[4]);
  for (let y = lt + 5; y < b.h; y += 4) for (let x = 2 + ((y >> 2) % 2) * 5; x < FRONT - 4; x += 11) b.hline(l + x, y, 4, BRICK[1]);
  for (let x = 0; x < FRONT; x++) {
    const d = Math.abs(x - (FRONT - 1) / 2) / (FRONT / 2);
    // Two hollow curves up to a round top.
    const up = d < 0.5 ? 9 + Math.round(5 * Math.sqrt(1 - (d / 0.5) ** 2)) : Math.round(9 * (1 - (d - 0.5) / 0.5) ** 2);
    b.vline(l + x, lt - up, up + 1, BRICK[2]).vline(l + x, lt - up - 2, 3, CREAM[2]);
    b.px(l + x, lt - up - 2, CREAM[4]);
    b.px(l + x, lt - up + 1, BRICK[1]);
  }
  b.oval(l + 18, lt - 4, 4, 4, CREAM[2]).oval(l + 18, lt - 4, 2.6, 2.6, 0xffd070, GLOW);
  b.rect(l, lt + 3, FRONT, 3, CREAM[2]).hline(l, lt + 3, FRONT, CREAM[4]).hline(l, lt + 6, FRONT, BRICK[0]);
  arched(b, l + 6, lt + 15, 9, 20, CREAM, SEA[1], 40);
  arched(b, l + 21, lt + 15, 9, 20, CREAM, SEA[1], 41);
  b.rect(l, lt + 42, FRONT, 2, CREAM[2]).hline(l, lt + 44, FRONT, BRICK[0]);
  arched(b, l + 6, lt + 54, 9, 20, CREAM, SEA[1], 42);
  arched(b, l + 21, lt + 54, 9, 20, CREAM, SEA[1], 43);
  // Flowers on the sills.
  for (const [x, y] of [[4, 37], [19, 37], [4, 76], [19, 76]] as const) {
    b.rect(l + x, lt + y, 13, 3, BRICK[0]);
    for (let i = 0; i < 6; i++) b.rect(l + x + i * 2, lt + y - 1 - (i % 2), 2, 2, [0x5f9a5a, PINK[2], 0x7fb45e][i % 3]!);
  }

  // The corner of Chinatown: lacquer and jade under a hipped roof, with a balcony, and one word in light.
  const r = HALF + CORNER;
  const rt = 22;
  b.rect(r, rt, FRONT, b.h - rt, ROSE[2]).vline(r + FRONT - 1, rt, b.h - rt, ROSE[1]).vline(r, rt, b.h - rt, ROSE[3]);
  for (let y = rt + 6; y < b.h; y += 4) for (let x = 3 + ((y >> 2) % 2) * 5; x < FRONT - 5; x += 11) b.hline(r + x, y, 4, ROSE[1]);
  b.rect(r + 2, rt + 9, FRONT - 4, 27, 0x4a1f38);
  for (const [x, id] of [[5, 44], [21, 45]] as const) lattice(b, r + x, rt + 12, 10, 19, id, JADE);
  column(b, r + 2, rt + 7, 30);
  column(b, r + FRONT - 5, rt + 7, 30);
  rail(b, r, rt + 29, FRONT, JADE, JADE[0]);
  b.rect(r - 1, rt + 38, FRONT + 2, 3, GOLD[2]).hline(r - 1, rt + 38, FRONT + 2, GOLD[4]).hline(r, rt + 41, FRONT, ROSE[0]);
  lattice(b, r + 5, rt + 52, 9, 20, 46, JADE);
  b.rect(r + 19, rt + 49, 14, 26, 0x3a1f38).hline(r + 19, rt + 48, 14, GOLD[3]).hline(r + 19, rt + 75, 14, GOLD[1]);
  sign(b, r + 21, rt + 51, '大', TUBE.gold[0], neon(2));
  sign(b, r + 21, rt + 63, '吉', TUBE.gold[0], neon(2));
  roof(b, r - 3, rt + 3, FRONT + 6, 13, TILE.green, { lift: 6, top: 0.62, tube: TUBE.gold });

  // From either corner a string of lanterns hangs over to the gate.
  for (const side of [-1, 1] as const) {
    const a = [CORNER - 3, foot - 74] as const;
    const z = [58, foot - 53] as const;
    for (let u: number = z[0]; u <= a[0]; u++) {
      const t = (u - z[0]) / (a[0] - z[0]);
      const y = Math.round(z[1] + (a[1] - z[1]) * t + 7 * Math.sin(t * Math.PI));
      const x = HALF + side * u;
      b.px(x, y, NIGHT);
      if (u === 66 || u === 76 || u === 86) lantern(b, x, y + 1, u === 66 ? 5 : 7, u === 76);
    }
  }
  return b;
};

export const drawAlley = (atlas: Atlas): void => {
  atlas.add('bd-alley', street(), HALF, TALL);
};

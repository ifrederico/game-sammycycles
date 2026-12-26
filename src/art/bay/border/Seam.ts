import { clamp } from '../../../utils/Math.ts';
import { Rng } from '../../../utils/Random.ts';
import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { C } from '../../Palette.ts';
import { WET } from '../chinatown/Sights.ts';

/**
 * How the ground of one place turns into that of the next. The street is drawn by a shader (`terrain.frag.glsl`), and these drawings tell it
 * pixel by pixel which of the two places it has to draw: `LEFT` or `RIGHT`. Whatever has a colour is painted as it is: the last slabs of a pavement.
 *
 * Rows count along the road, from `UP` pixels above the riding line downwards; column 0 is the left edge, the border lies in column `AT`.
 */
export const LEFT = 1;
export const RIGHT = 2;
export const ROWS = 80;
export const UP = 24;
export const WIDE = 420;
export const AT = 130;

/** A drawing that is turned round is turned round a line this far behind the border, so that it begins before the border and ends behind it as well. */
const MIRROR = 110;

/** The second drawing: beds of earth that reach into each other. Two beds high, and it goes on for ever. */
export const BEDS = 54;
export const BED_WIDE = 300;
/** Column of it that lies on the border. The earth changes last. */
export const BED_AT = -40;

/** The colours of the pavement and of the kerb, as the shader has them. */
const SLAB = mix(C.lavender, C.cream, 0.34);
const KERB = mix(C.lavender, C.cream, 0.72);

/** One side of the seam has walls, slabs and kerbstones, the other one has grown. */
interface Frayed {
  /** Columns from the border: the last whole slab, the middle of the edge across the road, the last whole kerbstone, the place where the wall sinks into the bank. */
  slabs: number;
  road: number;
  kerb: number;
  wall: number;
  seed: number;
  /** Both roads are of asphalt: they meet at a slanted joint of tar, not in drifts of sand. */
  tar?: boolean;
}

class Seam {
  readonly b = new Bitmap(WIDE, ROWS);
  private readonly flip: boolean;

  /** `flip`: what is built lies on the right. It is drawn as if it lay on the left. */
  constructor(flip: boolean) {
    this.flip = flip;
    this.fill(0, -UP, WIDE, ROWS, false);
  }

  private x(col: number): number {
    return this.flip ? AT + MIRROR - col : AT + col;
  }

  /** `built`: the side with the walls. */
  set(col: number, d: number, built: boolean): void {
    this.b.px(this.x(col), d + UP, 0, built !== this.flip ? LEFT : RIGHT);
  }

  paint(col: number, d: number, rgb: number): void {
    this.b.px(this.x(col), d + UP, rgb, MAT.solid);
  }

  fill(x: number, d: number, w: number, h: number, built: boolean): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.b.px(x + i, d + UP + j, 0, built !== this.flip ? LEFT : RIGHT);
  }

  /** Everything up to a column, row by row. */
  upTo(d: number, col: number, built = true): void {
    for (let c = -WIDE; c < col; c++) this.set(c, d, built);
  }
}

/** A stone slab in the grass. It lies flat: its sides lean, its near edge is dark. */
const slab = (s: Seam, x: number, d: number, w: number, h: number, tone: number, rng: Rng): void => {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const corner = (j === 0 || j === h - 1) && (i === 0 || i === w - 1);
      if (corner) continue;
      const c = j === h - 1 ? mix(tone, C.navy, 0.3) : j === 0 ? mix(tone, C.paper, 0.3) : i === w - 1 ? mix(tone, C.navy, 0.16) : tone;
      s.paint(x + i - (j >> 1), d + j, c);
    }
  }
  // Grass comes over its corners.
  for (let n = 0; n < 2; n++) {
    const i = rng.chance(0.5) ? rng.int(-1, 2) : w - rng.int(1, 4);
    for (let q = 0; q < 3; q++) for (let j = 0; j < 2 + (q & 1); j++) s.set(x + i + q - (h >> 1), d + h - 1 - j, false);
  }
};

/** One row of the seam between two layers of asphalt: a line of tar, drawn slanting. */
const tar = (s: Seam, at: number, d: number): void => {
  s.upTo(d, at);
  for (let i = 0; i < 4; i++) s.paint(at + i, d, i === 0 || i === 3 ? 0x343c56 : 0x272d44);
};

const frayed = (flip: boolean, o: Frayed): Bitmap => {
  const s = new Seam(flip);
  const rng = new Rng(o.seed);

  // The pavement behind: two rows of slabs. Each ends at a slab of its own, and a few lie on in the grass.
  for (const [d, h, ahead] of [[-24, 7, 0], [-17, 7, -15]] as const) {
    let x = o.slabs + ahead;
    for (let j = 0; j < h; j++) s.upTo(d + j, x - (j >> 1));
    for (const [gap, w] of [[2, 22], [4, 19], [7, 17], [11, 13], [17, 11]] as const) {
      x += gap;
      slab(s, x, d, w, h, rng.chance(0.5) ? SLAB : mix(SLAB, C.lavender, 0.22), rng);
      x += w;
    }
  }
  // Its kerb goes down into the grass.
  for (let j = 0; j < 2; j++) s.upTo(-10 + j, o.slabs + 10 - j * 3);
  for (const [x, w] of [[14, 15], [35, 12], [56, 7]] as const) {
    for (let i = 0; i < w; i++) {
      s.paint(o.slabs + x + i, -10, KERB);
      if (i > 0 && i < w - 1) s.paint(o.slabs + x + i, -9, mix(C.lavender, C.navy, 0.24));
    }
  }

  // The road: the path lies over the asphalt like sand that the wind has driven there, in long flat tongues.
  const reach = [-16, -4, 14, 20, 9, -7, 2, 25, 33, 21, 12];
  for (let j = 0; j < 11; j++) {
    const d = j - 8;
    if (o.tar) {
      tar(s, o.road - j * 3, d);
      continue;
    }
    const edge = o.road + reach[j]!;
    s.upTo(d, edge);
    // Thin drifts before the edge, crumbs of asphalt behind it, fewer and smaller the further off.
    for (let n = 0; n < 7; n++) {
      const off = 5 + rng.next() ** 1.7 * 74;
      const w = Math.round(clamp(15 - off * 0.17, 2, 14) * rng.range(0.6, 1.1));
      for (let i = 0; i < w; i++) s.set(edge - Math.round(off) - i, d, false);
    }
    for (let n = 0; n < 5; n++) {
      const off = 3 + rng.next() ** 1.6 * 58;
      const w = Math.round(clamp(9 - off * 0.14, 1, 8));
      for (let i = 0; i < w; i++) s.set(edge + Math.round(off) + i, d, true);
    }
  }

  // The near kerb: whole stones, then stones with grass between them.
  for (let d = 3; d < 8; d++) s.upTo(d, o.kerb - (d > 4 ? 2 : 0));
  let k = o.kerb;
  for (const [gap, w] of [[3, 25], [8, 19], [15, 13]] as const) {
    k += gap;
    for (let i = 0; i < w; i++) {
      for (let d = 3; d < 7; d++) {
        if ((d === 3 || d === 6) && (i === 0 || i === w - 1)) continue;
        s.paint(k + i, d, d === 3 ? C.cream : d === 4 ? mix(C.cream, C.lavender, 0.35) : mix(C.lavender, C.navy, d === 5 ? 0.26 : 0.42));
      }
    }
    k += w;
  }

  // The wall under it. The bank comes over it in steps of its courses; a few bricks are still seen in the earth.
  const COURSE = 4;
  const BRICK = 8;
  let end = 0;
  for (let j = 0; j < 5; j++) {
    end = o.wall + j * 21 + [0, 5, -3, 6, 0][j]!;
    for (let y = 0; y < COURSE; y++) s.upTo(8 + j * COURSE + y, end - (y === 3 ? 1 : 0));
    for (const [gap, n] of [[BRICK + 4, 1], [BRICK * 2, j % 2 ? 1 : 0]] as const) {
      end += gap;
      for (let i = 0; i < n * BRICK - 1; i++) for (let y = 0; y < COURSE - 1; y++) s.set(end + i, 8 + j * COURSE + y, true);
      end += n * BRICK;
    }
  }
  // Grass hangs over its top, more and more of it.
  for (let c = -70; c < 92; c += rng.int(5, 9)) {
    const thick = clamp((c + 80) / 120, 0, 1);
    if (!rng.chance(0.35 + thick * 0.6)) continue;
    const w = rng.int(4, 6 + Math.round(thick * 7));
    for (let i = 0; i < w; i++) {
      const long = Math.round((2 + thick * 7) * Math.sin((Math.PI * (i + 1)) / (w + 1))) + (i & 1);
      for (let d = 0; d < long; d++) s.set(o.wall + c + i, 5 + d, false);
    }
  }

  // What was laid below: the kerb's bed, the old setts, and the cables, which end at a bracket (see `border.glsl`).
  for (let d = 28; d < 30; d++) s.upTo(d, end - 8 + d % 2 * 3);
  const last = end + 6;
  for (let d = 30; d < 40; d++) s.upTo(d, last);
  for (let d = 40; d < ROWS - UP; d++) s.upTo(d, last + 20);
  let q = last;
  for (const [gap, w] of [[3, 9], [8, 8], [15, 8], [24, 7]] as const) {
    q += gap;
    for (let i = 0; i < w; i++) for (let d = 30; d < 37; d++) if (!((i === 0 || i === w - 1) && (d === 30 || d === 36))) s.set(q + i, d, true);
    q += w;
  }
  return s.b;
};

const RAIL = 0x999bb3;
const GROOVE = 0x23283f;
/** Column in which the side street of a border between two streets lies: what stands there leads into it. */
export const MOUTH = -56;
/** The same for the gate of Chinatown, which stands in the deepest part of the dip. */
export const GATE = -98;

/** Where a rail that comes out of the side street in column `m` has got to, `len` columns before it lies in row `to` of the road. */
const turn = (m: number, len: number, to: number, c: number): number => {
  const t = clamp((c - m) / len, 0, 1);
  return Math.round(to - (to + UP) * (1 - Math.sqrt(1 - (1 - t) ** 2)));
};

/** Two streets of the same city. New tracks come out of a side street, or go on from the old ones. */
interface Joined {
  /** Rows of the rails on the left, and on the right: [the far one, the near one, the slot of the cable]. */
  left?: readonly [number, number];
  right: readonly [number, number, number];
  /** Cobbles on the left. They end stone by stone. */
  cobbles?: boolean;
  /** Colour of the side street, if there is one. It is wet, and the light of the lantern lies on it. */
  street?: number;
  mouth?: number;
  seed: number;
}

const joined = (o: Joined): Bitmap => {
  const at = o.mouth ?? MOUTH;
  const s = new Seam(false);
  const rng = new Rng(o.seed);
  const b = s.b;
  // The two pavements are one. It changes along a slanted joint, and so do kerb and wall, which nobody sees.
  for (let d = -UP; d < -8; d++) s.upTo(d, at - d * 2);
  for (let d = 3; d < 30; d++) s.upTo(d, 30 + d * 3);

  // The road. Cobbles end in steps, and a few single ones lie on in the asphalt.
  const ends = [-26, 6, -10, 22];
  for (let d = -8; d < 3; d++) {
    const row = Math.floor((d + 8) / 3);
    s.upTo(d, o.cobbles ? at + 62 + ends[row]! : at + 40 - d * 3);
  }
  if (o.cobbles) {
    for (let row = 0; row < 4; row++) {
      let c = at + 62 + ends[row]!;
      for (const gap of [3, 9, 17]) {
        c += gap;
        for (let i = 0; i < 7; i++) for (let q = 0; q < 2; q++) if (row * 3 - 8 + q < 3) s.paint(c + i, row * 3 - 8 + q, q ? 0x5f6379 : rng.chance(0.5) ? 0x80839a : 0x74778d);
        c += 7;
      }
    }
  }

  const { street } = o;
  if (street !== undefined) {
    // The mouth of the side street: the kerb goes round its corners, and there is no step.
    for (let d = -UP; d < -8; d++) {
      const t = (d + UP) / (UP - 9);
      const wide = 20 + Math.round(t * t * 8);
      for (let c = -wide; c <= wide; c++) {
        // Setts in rows, darker joints, and in the middle the light that falls through the gate.
        const joint = d % 3 === 0 || (c + 60 + (Math.floor(d / 3) & 1) * 3) % 6 === 0;
        const warm = 0.62 * Math.max(0, 1 - Math.abs(c) / 24) * (1 - t * 0.35);
        s.paint(at + c, d, Math.abs(c) > wide - 2 ? KERB : mix(mix(street, WET.joint, joint ? 0.7 : 0), WET.warm, warm));
      }
    }
  }

  const rail = (c: number, d: number, rgb: number, under: number): void => {
    s.paint(c, d, rgb);
    s.paint(c, d + 1, under);
  };
  const curve = (m: number, len: number, to: number, side: 1 | -1, rgb: number, under: number): void => {
    let was = -UP;
    for (let c = 0; c <= len; c++) {
      const d = turn(0, len, to, c);
      for (let q = Math.min(was + 1, d); q <= d; q++) rail(m + side * c, q, rgb, under);
      was = d;
    }
  };
  const [far, near, slot] = o.right;
  const { left } = o;
  for (const [i, to] of [near, slot, far].entries()) {
    let begins: number;
    if (left) {
      // The rails go on, and lie a little further apart from here. The slot begins at an iron plate.
      const was = to === far ? left[0] : left[1];
      const from = at + 16 + i * 6;
      const len = 54;
      begins = from + len;
      if (to === slot) {
        for (let c = 0; c < 8; c++) for (let d = -1; d < 2; d++) s.paint(begins - 7 + c, slot + d, d < 0 ? RAIL : d > 0 ? GROOVE : 0x666980);
      } else {
        for (let c = 0; c <= len; c++) rail(from + c, Math.round(was + ((to - was) * c) / len), RAIL, GROOVE);
        // Where the old ones lay, the stones close.
        const kept = (d: number): boolean => d === to || d === to + 1;
        for (let c = from + 1; c < at + 90; c++) for (const d of [was, was + 1]) if (b.mat(AT + c, d + UP) === LEFT && !(kept(d) && c > begins)) s.paint(c, d, (c + (d & 1) * 4) % 8 === 0 ? 0x565a70 : 0x74778d);
      }
    } else {
      const len = 68 - i * 10;
      const from = at - 10 + i * 9;
      begins = from + len;
      if (to === slot) curve(from, len, to, 1, mix(WET.rail, WET.joint, 0.4), WET.groove);
      else curve(from, len, to, 1, WET.rail, WET.groove);
    }
    // From there on the shader draws them.
    for (const d of [to, to + 1]) {
      for (let c = begins + 1; c < WIDE; c++) if (b.mat(AT + c, d + UP) === LEFT) s.set(c, d, false);
      for (let c = -AT; c < begins; c++) if (b.mat(AT + c, d + UP) === RIGHT) s.set(c, d, true);
    }
  }

  // Below: the old setts of both streets are laid into each other, stone by stone.
  for (let d = 28; d < ROWS - UP; d++) s.upTo(d, 96 + [0, 9, 27, 18][((d - 28) >> 2) % 4]! + (d % 3) * 2 + (d >= 40 ? 40 : 0));
  return b;
};

/** Long tongues of either earth, drawn out thin, with a few lenses of it that lie apart. */
export const beds = (): Bitmap => {
  const b = new Bitmap(BED_WIDE, BEDS);
  const rng = new Rng(77);
  b.rect(0, 0, BED_WIDE, BEDS, 0, RIGHT);
  let rough = 0;
  for (let y = 0; y < BEDS; y++) {
    // Down the first bed the left earth gets longer, up to its middle, and shorter again; in the second one it is the other way round.
    const t = Math.abs((((y + 0.5) / BEDS) * 2) % 2 - 1);
    const u = t * t * (3 - 2 * t);
    rough = clamp(rough + rng.int(-5, 5), -8, 8);
    b.rect(0, y, Math.round(70 + 150 * u + rough), 1, 0, LEFT);
  }
  for (const [x, y, w, side] of [[236, 3, 38, LEFT], [246, 50, 24, LEFT], [282, 1, 15, LEFT], [34, 27, 32, RIGHT], [16, 30, 14, RIGHT], [176, 13, 22, LEFT], [104, 38, 20, RIGHT]] as const) {
    for (let j = -1; j <= 1; j++) for (let i = Math.abs(j) * 5; i < w - Math.abs(j) * 4; i++) b.px(x + i, y + j, 0, side);
  }
  return b;
};

/** By the number of the place on the left. */
export const SEAMS: Readonly<Record<number, () => Bitmap>> = {
  // Ocean Beach > Golden Gate Park.
  2: () => frayed(false, { slabs: 22, road: 62, kerb: 70, wall: 96, seed: 21 }),
  // Golden Gate Park > Haight-Ashbury.
  3: () => frayed(true, { slabs: 30, road: 24, kerb: 30, wall: 60, seed: 34 }),
  // Haight-Ashbury > Twin Peaks.
  4: () => frayed(false, { slabs: 6, road: 30, kerb: 44, wall: 74, seed: 45, tar: true }),
  // Twin Peaks > The Mission.
  5: () => frayed(true, { slabs: 40, road: 46, kerb: 34, wall: 58, seed: 57, tar: true }),
  // The Mission > Chinatown: the line of the cable cars begins.
  6: () => joined({ right: [-7, 1, -3], street: WET.stone, mouth: GATE, seed: 6 }),
  // Fisherman's Wharf > Russian Hill: the rails of the streetcars go on as those of the cable cars.
  9: () => joined({ left: [-6, -2], right: [-7, 1, -3], cobbles: true, seed: 9 }),
};

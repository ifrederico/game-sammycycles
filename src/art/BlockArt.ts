import { Rng } from '../utils/Random.ts';
import type { Atlas } from './Atlas.ts';
import { Bitmap, MAT, mix } from './Bitmap.ts';
import { BIG, TINY, paintText, textWidth, type Face } from './Font.ts';
import { C, R, type Ramp } from './Palette.ts';

/**
 * The buildings right behind the road, in pieces. Upper storeys are 24×36 bays, ground floors and shops are
 * 48 tall, and everything sits on a 24 pixel grid, so the street builder can stack any number of different
 * houses out of them. Walls stay quiet; the life is in windows, shopfronts and roofs.
 */

// ---------------------------------------------------------------------------------------------- tables --

export interface BlockStyle {
  /** Upper-storey modules, 24×36. The first is the plain window. One listed more often is meant to be drawn more often. */
  bays: readonly string[];
  /** Cornice, 24 wide, stands on the highest bay. */
  top: string;
  /** Ground floors, 48 tall. The first is always an entrance. Listed more often, drawn more often, as above. */
  bases: readonly { name: string; w: number }[];
  /** Main wall colour, for foundations that run on downhill. */
  wall: number;
  /** The same wall in shade, for the side of a house taller than its neighbour. */
  side: number;
  /** Fewest and most upper storeys. */
  floors: readonly [number, number];
}

export interface BlockTheme {
  styles: readonly string[];
  shops: readonly string[];
  lots: readonly string[];
  /** Those that anybody would know again: they stay away for a long time once they have been seen. */
  seldom?: readonly string[];
  roofs: readonly string[];
  /** Storeys over the shops, where the street does not leave that to the kind of house. */
  floors?: readonly [least: number, most: number];
  /** Whole houses, and how many of all houses are whole ones. */
  houses?: readonly string[];
  whole?: number;
  /** Every shape of house waits until most of the others have been there, and a shop sign until it is forgotten. For streets with thirty shapes and more. */
  turns?: true;
  /** Chance of a gap between two houses, and of a lot instead of a house. */
  gaps?: number;
  open?: number;
  /** At most so many houses before the street opens again, and the chance of a lot where the road runs downhill. */
  row?: number;
  fall?: number;
  /** Open places that nobody should miss, about so many metres into the neighbourhood. They look for level ground close by. */
  at?: readonly (readonly [lot: string, metres: number])[];
}

// ----------------------------------------------------------------------------------------------- tools --

/** Steel whose highlight stays cool; the shared ramp's lightest step comes out a neutral grey. */
const STEEL: Ramp = [R.steel[0], R.steel[1], R.steel[2], R.steel[3], 0xbfc8d1];

/** One letter, one colour, everywhere in this file. */
const K: Readonly<Record<string, number>> = {
  '#': 0x232b47, i: 0x2f3956, I: 0x4b5a80, a: C.asphalt, b: C.slate, l: C.lavender, s: C.sky, c: C.cyan,
  t: R.teal[2], T: R.teal[3], u: R.teal[1], w: C.cream, W: C.paper, e: R.sand[2], E: R.sand[1],
  y: C.taxi, Y: R.taxi[4], j: 0xd6963a, o: C.terracotta, O: C.peach, r: C.brick, R: C.red,
  m: R.brown[2], M: R.wood[2], N: R.wood[3], k: R.brown[1], g: C.park, G: C.mint, d: R.park[1], D: R.park[0],
  p: C.pink, P: R.pink[3], q: R.pink[1], v: R.plum[2], V: R.plum[3], x: R.steel[1], S: R.steel[2], z: R.steel[3], Z: STEEL[4],
};

const INK = 0x232b47;
const IRON: Ramp = [0x1d2440, 0x262e4b, 0x323d5c, 0x4b5a80, 0x7486a6];
const BRICK: Ramp = [0x54384a, 0x86484a, 0xad5e4b, 0xbd7259, 0xdc9f7c];
const STONE: Ramp = [0x887a86, 0xb39f98, 0xd8c6a9, 0xe9dabb, 0xfff3d9];
const TRIM: Ramp = [0x8d8494, 0xc2b5b0, 0xeadfc8, 0xf4ead2, 0xfff8e6];
const GOLD: Ramp = [0x7a5a45, 0xb98a45, 0xe0b34a, 0xf0c968, 0xffe9ab];

const win = (id: number): number => MAT.window + id;
const neon = (group: number): number => MAT.neon + group;
const isGlass = (m: number): boolean => m >= MAT.window && m < MAT.neon;

const make = (w: number, h: number, draw: (b: Bitmap) => void): Bitmap => {
  const b = new Bitmap(w, h);
  draw(b);
  return b;
};

/** Daytime glass: shade under the lintel, body, sky, glint. */
type Glass = readonly [shade: number, body: number, sky: number, glint: number];
const DEEP: Glass = [0x36435f, 0x445876, 0x5d7b96, 0x8bb1c3];
const PALE: Glass = [0x4d5f7e, 0x607a98, 0x7f9fb6, 0xacced9];
const ROOM: Glass = [0x2f3a56, 0x3c4d6b, 0x4b617f, 0x7596ad];

/** Glass with two diagonal reflections that run on behind glazing bars. `ox, oy` is the window's own corner. */
const glass = (b: Bitmap, x: number, y: number, w: number, h: number, id: number, g: Glass = DEEP, ox = x, oy = y, reach = 6): void => {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const u = x + i - ox;
      const v = y + j - oy;
      const d = u + v;
      let c: number = g[1];
      if (d >= reach && d < reach + 3) c = g[3];
      else if (d === reach + 5 || d < reach) c = g[2];
      if (v === 0 || (u === 0 && d > reach + 5)) c = g[0];
      b.px(x + i, y + j, c, win(id));
    }
  }
};

/** A sash window: frame, glazing bars and one sheet of glass behind them. */
const sash = (b: Bitmap, x: number, y: number, w: number, h: number, id: number, frame: number, cols = 1, rows = 2, g: Glass = DEEP): void => {
  b.rect(x, y, w, h, frame);
  const iw = w - 1 - cols;
  const ih = h - 1 - rows;
  for (let r = 0; r < rows; r++) {
    const y0 = Math.round((r * ih) / rows);
    const y1 = Math.round(((r + 1) * ih) / rows);
    for (let c = 0; c < cols; c++) {
      const x0 = Math.round((c * iw) / cols);
      const x1 = Math.round(((c + 1) * iw) / cols);
      glass(b, x + 1 + x0 + c, y + 1 + y0 + r, x1 - x0, y1 - y0, id, g, x + 1, y + 1);
    }
  }
};

/** Paints only where there is glass, so things stand behind the glazing bars. */
const behind = (b: Bitmap, x: number, y: number, rgb: number, mat: number = MAT.solid): void => {
  if (isGlass(b.mat(x, y))) b.px(x, y, rgb, mat);
};

/** Cloth and paper on the glass keep its material, so a drawn curtain glows when somebody is home. */
const drape = (b: Bitmap, x: number, y: number, rgb: number): void => behind(b, x, y, rgb, b.mat(x, y));

const inside = (b: Bitmap, x: number, y: number, rows: readonly string[], mat: number = MAT.solid): void => {
  rows.forEach((row, j) => {
    [...row].forEach((ch, i) => {
      if (ch !== ' ' && ch !== '.') behind(b, x + i, y + j, K[ch]!, mat);
    });
  });
};

const art = (b: Bitmap, x: number, y: number, rows: readonly string[], mat: number = MAT.solid): void => {
  b.art(x, y, rows, K, mat);
};

/** Two curtains, tied back at two thirds of the height. */
const curtains = (b: Bitmap, x: number, y: number, w: number, h: number, c: number, fold: number): void => {
  const half = w / 2;
  for (let j = 0; j < h; j++) {
    const t = j / h;
    const open = Math.round(t < 0.66 ? half * (0.72 - 0.42 * (t / 0.66) ** 2) : half * 0.3 + (t - 0.66) * 3);
    for (let i = 0; i < open; i++) {
      const k = i === open - 1 || i === 1 ? fold : c;
      drape(b, x + i, y + j, k);
      drape(b, x + w - 1 - i, y + j, k);
    }
  }
};

const blinds = (b: Bitmap, x: number, y: number, w: number, h: number, c: number, gap: number): void => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) drape(b, x + i, y + j, j === h - 1 || j % 2 ? gap : c);
};

/** A plain roller shade with its little pull. */
const shade = (b: Bitmap, x: number, y: number, w: number, h: number, c: number, edge: number): void => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) drape(b, x + i, y + j, j === h - 1 ? edge : c);
  drape(b, x + Math.floor(w / 2), y + h, edge);
};

/** A few bricks that came out of the kiln darker or paler. Only ever lands on bare wall. */
const flecks = (b: Bitmap, seed: number, n: number, r: Ramp, x0 = 0, y0 = 0, x1 = b.w, y1 = b.h): void => {
  const rng = new Rng(seed);
  for (let k = 0; k < n; k++) {
    const row = rng.int(0, Math.floor((y1 - y0 - 2) / 3));
    const x = x0 + rng.int(0, Math.floor((x1 - x0) / 6)) * 6 + (row % 2) * 3;
    const y = y0 + row * 3;
    const c = mix(r[2], rng.chance(0.62) ? r[1] : r[3], 0.5);
    let bare = x + 5 <= x1;
    for (let j = 0; j < 2 && bare; j++) for (let i = 0; i < 5; i++) if (b.get(x + i, y + j) !== r[2]) bare = false;
    if (bare) b.rect(x, y, 5, 2, c);
  }
};

const label = (b: Bitmap, x: number, y: number, w: number, text: string, rgb: number, face: Face = BIG, mat: number = MAT.solid): void => {
  paintText(b, x + Math.floor((w - textWidth(face, text)) / 2), y, text, rgb, face, mat);
};

/** A raised panel: lit from the upper left. */
const panel = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp): void => {
  b.rect(x, y, w, h, r[2]);
  b.hline(x, y, w, r[3]).vline(x, y, h, r[3]);
  b.hline(x, y + h - 1, w, r[1]).vline(x + w - 1, y, h, r[1]);
};

/** A sunk panel: dark above and left, a thin light below. */
const sunk = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp): void => {
  b.rect(x, y, w, h, mix(r[2], r[1], 0.35));
  b.hline(x, y, w, r[1]).vline(x, y, h, r[1]);
  b.hline(x + 1, y + h - 1, w - 1, r[3]);
};

/** Projecting stone or iron moulding: light on its upper edge, shadow on whatever is below. */
const ledge = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp, shadow: number): void => {
  b.rect(x, y, w, h, r[2]);
  b.hline(x, y, w, r[4]);
  if (h > 2) b.hline(x, y + h - 1, w, r[1]);
  if (shadow >= 0) b.hline(x, y + h, w, shadow);
};

// ------------------------------------------------------------------------------------------ small things --

const CAT = [
  'a.a....',
  'aaa....',
  'yay....',
  'aaaa...',
  '.aaaa..',
  '.aaaaa.',
  '.a.aaa.',
  '.a.aaaaa',
] as const;

const GINGER = ['j.j....', 'jjj....', '#j#....', 'jwjj...', '.wjjj..', '.jjjjj.', '.j.jjj.', '.w.jjjjj'] as const;

// ----------------------------------------------------------------------------------------- real characters --

/** The only characters in the game's Chinatown, each one checked stroke by stroke. */
const HANZI = {
  茶: ['...#...#...', '###########', '...#.#.#...', '....#.#....', '..##...##..', '##...#...##', '.....#.....', '.#########.', '.....#.....', '..#..#..#..', '.#..##...#.'],
  月: ['.#######', '.#.....#', '.#.....#', '.#######', '.#.....#', '.#.....#', '.#######', '.#.....#', '.#.....#', '#.....##'],
  米: ['.#..#..#.', '..#.#.#..', '....#....', '#########', '...###...', '..#.#.#..', '.#..#..#.', '#...#...#', '....#....'],
} as const satisfies Record<string, readonly string[]>;

const hanzi = (b: Bitmap, x: number, y: number, ch: keyof typeof HANZI, rgb: number, mat: number = MAT.solid): void => {
  b.art(x, y, HANZI[ch], { '#': rgb }, mat);
};

// ------------------------------------------------------------------------------------------ ground floors --

type Leaf = 'panel' | 'glass' | 'steel' | 'double';

/** A front door, 13×26 unless told otherwise. `y` is the threshold. */
const frontDoor = (b: Bitmap, x: number, y: number, r: Ramp, id: number, leaf: Leaf = 'panel', w = 13, h = 26): void => {
  const t = y - h;
  b.rect(x, t, w, h, r[0]);
  b.rect(x + 1, t + 1, w - 2, h - 1, r[2]).vline(x + 1, t + 1, h - 1, r[3]).vline(x + w - 2, t + 1, h - 1, r[1]);
  if (leaf === 'glass') {
    glass(b, x + 3, t + 3, w - 6, h - 9, id, DEEP);
    b.hline(x + 2, y - 4, w - 4, r[1]);
  } else if (leaf === 'double') {
    const m = x + (w >> 1);
    glass(b, x + 2, t + 3, (w >> 1) - 3, h - 13, id, DEEP);
    glass(b, m + 2, t + 3, x + w - 3 - m - 1, h - 13, id, DEEP);
    b.vline(m, t + 1, h - 1, r[0]);
    for (const q of [x + 2, m + 2]) sunk(b, q, y - 8, (w >> 1) - 3, 6, r);
    b.rect(m - 1, y - 12, 1, 2, GOLD[3]).rect(m + 1, y - 12, 1, 2, GOLD[2]);
    return;
  } else if (leaf === 'panel') {
    glass(b, x + 3, t + 3, w - 6, 7, id, DEEP);
    sunk(b, x + 3, t + 12, w - 6, 4, r);
    sunk(b, x + 3, t + 18, w - 6, h - 21, r);
  } else {
    b.hline(x + 2, t + 9, w - 4, r[1]).hline(x + 2, y - 6, w - 4, r[1]);
    b.rect(x + 4, t + 4, 3, 3, r[0]);
  }
  b.rect(x + w - 4, t + 14, 1, 2, GOLD[3]);
};

/** Stone steps seen from the street, two pixels each. */
const steps = (b: Bitmap, x: number, w: number, n: number, r: Ramp, y = 48): void => {
  for (let k = 0; k < n; k++) b.hline(x, y - 2 * n + 2 * k, w, r[4]).hline(x, y - 2 * n + 2 * k + 1, w, k % 2 ? r[1] : mix(r[1], r[2], 0.35));
};

/** A wall lamp that glows. */
const lamp = (b: Bitmap, x: number, y: number): void => {
  b.hline(x, y, 3, IRON[1]).hline(x - 1, y + 1, 5, IRON[2]);
  b.rect(x, y + 2, 3, 2, 0xffe2a0, MAT.glow).px(x + 1, y + 4, 0xfff3d9, MAT.glow);
};

const DOOR = {
  green: [0x23404a, 0x33595c, 0x467a72, 0x659684, 0x9cc0a0],
  blue: [0x26345a, 0x384c78, 0x4e6896, 0x7189ad, 0xa9bccd],
  wine: [0x3c2c44, 0x5a3a4d, 0x7a4c58, 0x99686b, 0xc79a8a],
  wood: [0x4a3340, 0x704c45, 0x96694c, 0xb48762, 0xdcb68a],
  steel: [0x3a4766, 0x55647f, 0x74849c, 0x93a1b2, 0xc3cbd0],
  mustard: [0x7a5544, 0xa97a45, 0xd6a24c, 0xe6bd70, 0xf8dfa2],
  black: [0x1f2742, 0x2b3452, 0x3b4766, 0x566482, 0x8a98ae],
} as const satisfies Record<string, Ramp>;

// -------------------------------------------------------------------------------------------------- shops --

/** Shopfront carcass: a slim cornice above, lit left edge, dark plinth. */
const front = (b: Bitmap, r: Ramp): void => {
  b.rect(0, 0, b.w, 48, r[2]);
  b.hline(0, 0, b.w, r[4]).hline(0, 1, b.w, r[3]).hline(0, 2, b.w, r[1]);
  b.vline(0, 3, 45, r[3]).vline(b.w - 1, 3, 45, r[1]);
  b.rect(0, 45, b.w, 3, r[1]).hline(0, 45, b.w, r[0]);
};

/** A sign board. Pass `MAT.glow` and it is a light box. */
const board = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp, mat: number = MAT.solid): void => {
  b.rect(x, y, w, h, r[1], mat).hline(x, y, w, r[3], mat).hline(x, y + h - 1, w, r[0]);
};

/** Swan-neck lamps over a painted board. The pool of light under each only shows once it is dark. */
const swanNecks = (b: Bitmap, y: number, face: number, at: readonly number[]): void => {
  for (const x of at) {
    for (let j = 0; j < 12; j++) {
      const half = Math.min(4 + j * 2, 13);
      for (let i = -half; i <= half; i++) if (b.get(x + i, y + 2 + j) === face) b.px(x + i, y + 2 + j, face, MAT.glow);
    }
    b.vline(x, y - 2, 2, IRON[2]).hline(x - 1, y, 3, IRON[1]).hline(x - 1, y + 1, 3, 0xffe9ab, MAT.glow);
  }
};

/** A shop window: frame, glass with wide reflections, and a lit lower rail. */
const pane = (b: Bitmap, x: number, y: number, w: number, h: number, id: number, r: Ramp, g: Glass = ROOM): void => {
  b.rect(x - 1, y - 1, w + 2, h + 2, r[1]).hline(x - 1, y - 1, w + 2, r[0]).hline(x - 1, y + h, w + 2, r[4]);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const d = (i + j) % 38;
      let c: number = g[1];
      if ((d >= 9 && d < 14) || d === 16) c = g[2];
      if (j === 0) c = g[0];
      b.px(x + i, y + j, c, win(id));
    }
  }
};

/** Striped canvas awning: a sloping top, a scalloped valance and its shadow on the shopfront. */
const awning = (b: Bitmap, x: number, y: number, w: number, h: number, a: Ramp, z: Ramp, stripe = 4): void => {
  for (let i = 0; i < w; i++) {
    const r = Math.floor(i / stripe) % 2 ? z : a;
    for (let j = 0; j < h; j++) {
      const edge = i % stripe === 0 || i % stripe === stripe - 1;
      if (j === h - 1 && edge) b.shade(x + i, y + j, 1, 1, 0.72);
      else b.px(x + i, y + j, j === 0 ? r[4] : j < h - 3 ? r[j < 2 ? 3 : 2] : j === h - 3 ? r[1] : r[2]);
    }
  }
  b.shade(x, y + h, w, 2, 0.72);
};

const glow = (b: Bitmap, x: number, y: number, w: number, h: number, c = 0xffe2a0): void => {
  b.rect(x, y, w, h, c, MAT.glow);
};

/** Bare bulb or enamel shade on a wire. */
const pendant = (b: Bitmap, x: number, y0: number, y1: number, c = 0xffe2a0): void => {
  b.vline(x, y0, y1 - y0, INK);
  b.hline(x - 1, y1, 3, INK);
  b.hline(x - 1, y1 + 1, 3, c, MAT.glow).px(x, y1 + 2, C.paper, MAT.glow);
};

const LANTERN = ['..#..', '.yyy.', 'QqQqQ', 'QqQqQ', 'QqQqQ', 'QqQqQ', '.yyy.', '..y..', '..y..'] as const;

const lantern = (b: Bitmap, x: number, y: number): void => {
  LANTERN.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === '.') return;
    const c = ch === '#' ? INK : ch === 'y' ? GOLD[2] : ch === 'Q' ? 0xe8674a : 0xf79a5e;
    b.px(x + i, y + j, c, ch === '#' || ch === 'y' ? MAT.solid : MAT.glow);
  }));
};

interface Bust {
  readonly shirt: number;
  readonly hair: number;
  readonly skin?: readonly [skin: number, shade: number, blush: number];
  readonly style?: 'bun' | 'long' | 'cap' | 'toque' | 'bow' | 'kerchief';
  /** Colour of the hat, bow or kerchief. */
  readonly hat?: number;
  readonly apron?: number;
  readonly beard?: boolean;
  readonly glasses?: boolean;
  /** Everybody looks to the right unless told otherwise. */
  readonly left?: boolean;
}

const LIGHT = [0xf3c4a0, 0xd0967a, 0xf09c88] as const;

/** People seen through a window: a face, a hairstyle and their working clothes. The counter cuts them off at `foot`; the top of the head is `tall` pixels above it. */
const bust = (b: Bitmap, cx: number, foot: number, tall: number, o: Bust): void => {
  const [S, d, r] = o.skin ?? LIGHT;
  const x = cx - 4;
  const y = foot - tall;
  const key = {
    H: o.hair, h: mix(o.hair, C.navy, 0.35), S, s: d, r, K: INK, m: mix(d, C.navy, 0.25), J: o.shirt, i: mix(o.shirt, C.cream, 0.35), j: mix(o.shirt, C.navy, 0.3),
    C: o.hat ?? 0, c: mix(o.hat ?? 0, C.navy, 0.3), l: mix(o.hat ?? 0, C.cream, 0.45), a: o.apron ?? 0, A: mix(o.apron ?? 0, C.navy, 0.3), g: mix(S, C.navy, 0.42),
  };
  const put = (dx: number, dy: number, rows: readonly string[]): void => {
    for (const [k, row] of rows.entries()) {
      if (y + dy + k >= foot) return;
      b.art(o.left ? cx + 5 - dx - row.length : x + dx, y + dy + k, [o.left ? [...row].reverse().join('') : row], key);
    }
  };
  // Shoulders first, the head sits in front of them.
  put(-1, 9, ['..iJJJJJj..', '.iJJJJJJJj.', ...Array.from({ length: 12 }, () => 'iJJJJJJJJjj')]);
  if (o.apron !== undefined) put(1, 9, ['.a...a.', '.a...A.', 'aaaaaaA', ...Array.from({ length: 11 }, () => 'aaaaaaA')]);
  if (o.style === 'long') put(-1, 4, ['HH', 'HHH', 'HHH', 'hHHH', '.hHH', '..h']);
  put(0, 0, [
    '..HHHHH..',
    '.HHHHHHH.',
    'HHHHHHHH.',
    'HHHSSSSS.',
    'hHSSKSSK.',
    'hHSSKSSK.',
    '.sSrSSSr.',
    o.beard ? '.HHHmmHH.' : '..SSmmS..',
    o.beard ? '..HHHHH..' : '...sss...',
  ]);
  if (o.glasses) put(3, 4, ['gKg.Kg', 'gKg.Kg']);
  if (o.style === 'bun') put(-1, -2, ['.HH.', 'HHHH', 'hHHH']);
  else if (o.style === 'cap') put(0, 0, ['..lCCCC..', '.lCCCCCC.', 'CCCCCCCC..', 'cccccccccc']);
  else if (o.style === 'toque') put(-1, -4, ['..lllll...', '.llllllll.', '.lllllllC.', '..llllCC..', '..llllCC..', '.CCCCCCCc.']);
  else if (o.style === 'bow') put(0, -2, ['lC..lC', 'CCCCCC', 'Cc..Cc']);
  else if (o.style === 'kerchief') put(-1, 0, ['...lCCCC..', '..lCCCCCC.', '.CCCCCCCCC', 'cCCCccccc.', 'cc........']);
};

const MONO: Ramp = [0x141b34, 0x1f2846, 0x2b3558, 0x47557c, 0x7a8bad];
const CREAMY: Ramp = [0x8f7468, 0xc4a486, 0xecd9b3, 0xf6e8c8, 0xfff6e2];
const WINE = DOOR.wine;

/** Rows of book spines. */
const spines = (b: Bitmap, x: number, y: number, w: number, h: number, seed: number): void => {
  const rng = new Rng(seed);
  const hues = [0x8c4a49, 0x3f7a7c, 0xd6a24c, 0x4e6896, 0x64865b, 0xe0c9a0, 0x7a4c70, 0xc9774f];
  for (let i = 0; i < w;) {
    const t = Math.min(w - i, rng.int(1, 3));
    const c = rng.pick(hues);
    const drop = rng.chance(0.3) ? 1 : 0;
    b.rect(x + i, y + drop, t, h - drop, c);
    if (t > 1) b.px(x + i, y + drop + 1, mix(c, C.paper, 0.5));
    i += t;
  }
};

const heap = (b: Bitmap, x: number, y: number, w: number, c: number, hi: number, lo: number): void => {
  for (let j = 0; j < 3; j++) for (let i = j === 0 ? 1 : 0; i < w - (j === 0 ? 1 : 0); i++) b.px(x + i, y + j, (i + j) % 3 === 0 ? hi : (i + j) % 3 === 1 ? c : lo);
};

const crate = (b: Bitmap, x: number, y: number, w: number, h: number): void => {
  b.rect(x, y, w, h, R.wood[2]).hline(x, y, w, R.wood[4]).hline(x, y + h - 1, w, R.wood[0]);
  for (let j = 2; j < h - 1; j += 3) b.hline(x, y + j, w, R.wood[1]);
  b.vline(x, y, h, R.wood[3]).vline(x + w - 1, y, h, R.wood[1]);
};

const bucket = (b: Bitmap, x: number, y: number, c1: number, c2: number, tall = 0): void => {
  // Stems and blooms, then the zinc pail.
  for (let i = 0; i < 7; i++) b.vline(x + i, y - 3, 4, i % 2 ? C.park : R.park[1]);
  art(b, x, y - 7 - tall, tall ? ['..g..g.', '.g.g..g'] : []);
  const t = y - 6 - tall;
  for (const [i, j, c] of [[0, 1, c1], [2, 0, c2], [4, 1, c1], [6, 0, c1], [1, 3, c2], [3, 2, c1], [5, 3, c2]] as const) b.rect(x + i - (i > 5 ? 1 : 0), t + j, 2, 2, c).px(x + i - (i > 5 ? 1 : 0), t + j, mix(c, C.paper, 0.55));
  b.rect(x, y + 1, 7, 6, R.steel[3]).hline(x, y + 1, 7, STEEL[4]).vline(x + 6, y + 1, 6, R.steel[1]).hline(x + 1, y + 6, 5, R.steel[1]);
};

const SHOP_ART: Record<string, readonly [w: number, draw: (b: Bitmap) => void]> = {
  'shop-records': [48, (b) => {
    const r = R.plum;
    front(b, r);
    board(b, 2, 3, 44, 11, MONO);
    label(b, 2, 5, 44, 'RECORDS', 0xff8fb4, BIG, neon(1));
    pane(b, 4, 17, 27, 23, 0, r);
    // Sleeves on the wall.
    const sleeve = (x: number, y: number, a: number, c: number, k: number): void => {
      b.rect(x, y, 7, 7, a).hline(x, y, 7, mix(a, C.paper, 0.35));
      if (k === 0) b.oval(x + 3.5, y + 3.5, 2, 2, c);
      if (k === 1) b.rect(x + 1, y + 3, 5, 1, c).rect(x + 1, y + 5, 3, 1, c);
      if (k === 2) b.poly([[x + 1, y + 6], [x + 3.5, y + 1], [x + 6, y + 6]], c);
      if (k === 3) b.rect(x + 1, y + 1, 2, 5, c).rect(x + 4, y + 1, 2, 5, c);
    };
    sleeve(6, 19, C.taxi, 0x8c4a49, 0);
    sleeve(14, 19, 0x3f8f94, C.paper, 2);
    sleeve(22, 19, C.peach, R.plum[1], 1);
    sleeve(6, 28, 0x4e6896, C.taxi, 3);
    sleeve(14, 28, C.cream, C.pink, 0);
    sleeve(22, 28, 0x64865b, C.cream, 2);
    b.rect(4, 37, 27, 3, R.wood[2]).hline(4, 37, 27, R.wood[4]);
    frontDoor(b, 33, 48, DOOR.black, 1, 'glass');
    // The big disc over the door.
    b.oval(39.5, 25, 6.5, 6.5, INK).oval(39.5, 25, 4.5, 4.5, MONO[2]).oval(39.5, 25, 3.5, 3.5, INK).oval(39.5, 25, 2, 2, C.pink, neon(1)).px(39, 24, INK);
    b.line(36, 21, 37, 20, MONO[4]).px(35, 22, MONO[4]);
    // Crate of bargains.
    spines(b, 6, 38, 16, 5, 77);
    crate(b, 5, 42, 18, 6);
  }],

  'shop-laundromat': [72, (b) => {
    const r: Ramp = [0x3d5f7c, 0x5d8aa3, 0x86b4c4, 0xa8cbd2, 0xdaeae2];
    front(b, r);
    board(b, 2, 3, 68, 11, [r[1], 0xf4ead2, 0xf4ead2, 0xfff8e6, 0xfff8e6], MAT.glow);
    label(b, 2, 5, 68, 'LAUNDROMAT', 0x35608a, BIG);
    pane(b, 4, 17, 50, 24, 0, r);
    glow(b, 7, 19, 18, 1, 0xf2ffee);
    glow(b, 31, 19, 18, 1, 0xf2ffee);
    // Detergent, then four machines at work.
    for (const [x, c] of [[8, 0xe8873a], [12, 0x4e8fb0], [16, 0xe8873a], [34, 0x64865b], [38, C.pink], [43, 0x4e8fb0]] as const) b.rect(x, 22, 3, 4, c).px(x + 1, 21, C.paper);
    b.hline(4, 26, 50, STONE[1]);
    const wash = [[C.pink, C.paper], [0x3f8f94, C.taxi], [C.paper, 0x4e6896], [C.peach, 0x7a4c70]] as const;
    wash.forEach(([p, q], k) => {
      const x = 5 + k * 12;
      b.rect(x, 27, 12, 14, 0xe6dccf).vline(x, 27, 14, C.paper).vline(x + 11, 27, 14, 0xa79fb0).hline(x, 27, 12, C.paper);
      b.hline(x + 1, 30, 10, 0xc4b9bc).rect(x + 2, 28, 2, 1, 0x7f7a96).px(x + 9, 28, k % 2 ? 0xff9f5a : 0x8fe0a0, MAT.glow);
      b.oval(x + 6, 35.5, 4.5, 4.5, 0x8c93ab).oval(x + 6, 35.5, 3.5, 3.5, 0x33476a);
      b.hline(x + 4, 36, 4, p).hline(x + 3, 37, 5, p).hline(x + 4, 38, 4, q).px(x + 7, 35, q);
      b.px(x + 4, 33, C.paper);
      b.px(x + 5, 33, C.paper);
    });
    frontDoor(b, 57, 48, DOOR.blue, 1, 'glass');
    b.rect(54, 15, 18, 7, MONO[1]);
    label(b, 54, 16, 18, 'OPEN', 0x8ff0e4, TINY, neon(3));
  }],

  'shop-tea': [48, (b) => {
    const r: Ramp = [0x1f3a3c, 0x2c5450, 0x3f7065, 0x5f8f7c, 0x9cbf9c];
    front(b, r);
    board(b, 2, 3, 44, 14, [0x15293a, 0x203a44, 0x203a44, r[3], r[4]]);
    hanzi(b, 6, 4, '茶', 0xffe9b8, MAT.glow);
    b.vline(20, 6, 8, r[3]);
    paintText(b, 24, 7, 'TEA', 0xffe08a, BIG, neon(11));
    pane(b, 4, 20, 25, 20, 0, r);
    // Canisters on the shelf; the pot, always on, by the glass.
    for (let i = 0; i < 4; i++) {
      const x = 5 + i * 6;
      const c = [0x8c4a49, 0xd6a24c, 0x3f8f94, 0x5c4d74][i]!;
      b.rect(x, 22, 5, 6, c).hline(x, 21, 5, mix(c, C.navy, 0.35)).vline(x, 22, 6, mix(c, C.paper, 0.4)).rect(x + 1, 24, 3, 2, C.cream);
    }
    b.hline(4, 28, 25, R.wood[3]).hline(4, 29, 25, R.wood[0]);
    b.rect(4, 38, 25, 2, R.wood[2]).hline(4, 38, 25, R.wood[4]);
    b.art(6, 30, ['.....tt.....', '...wwwwww...', 'w.wwwwwwwl..', 'wwWwwwwwwlww', '.wttttttttlw', '..wwwwwwllw.', '..wwwwwwl...', '...llllll...'], { t: 0x3f8f94, w: 0xf1e4cb, W: C.paper, l: 0xb9a9ab });
    for (const x of [20, 25]) b.art(x, 35, ['www', 'twt', '.l.'], { w: 0xf1e4cb, t: 0x3f8f94, l: 0xb9a9ab });
    b.px(21, 32, 0xcfd4d8, win(0));
    b.px(22, 31, 0xcfd4d8, win(0));
    b.px(26, 33, 0xcfd4d8, win(0));
    b.px(25, 32, 0xcfd4d8, win(0));
    frontDoor(b, 32, 48, DOOR.wood, 1, 'glass');
    lantern(b, 41, 19);
  }],

  // ------------------------------------------------------------------ SoHo
  'shop-books': [72, (b) => {
    const r: Ramp = [0x2a3b4e, 0x3a5364, 0x4f6f7c, 0x708f95, 0xa9c0b8];
    front(b, r);
    board(b, 2, 3, 68, 11, CREAMY);
    b.rect(2, 4, 68, 9, 0xf1e2c0);
    swanNecks(b, 2, 0xf1e2c0, [14, 36, 58]);
    label(b, 2, 5, 68, 'BOOKS', 0x7a3f48, BIG);
    for (const x of [6, 56]) art(b, x, 5, ['.tttttttt.', '.tWWWWWWt.', 'oooooooooo', 'oWWWWWWWWo', '.vvvvvvvv.', '.vWWWWWWv.', '.vvvvvvvv.']);
    awning(b, 2, 14, 68, 6, DOOR.green, DOOR.green, 68);
    pane(b, 4, 21, 46, 19, 0, r);
    for (const y of [22, 28, 34]) {
      spines(b, 5, y, 18, 5, 500 + y);
      spines(b, 33, y, 16, 5, 700 + y);
      b.hline(4, y + 5, 20, R.wood[2]).hline(32, y + 5, 18, R.wood[2]);
    }
    // A reader under the lamp.
    pendant(b, 28, 21, 23);
    bust(b, 28, 40, 15, { shirt: 0xd6a24c, hair: 0x6b4236, glasses: true });
    b.rect(24, 35, 9, 4, C.paper).vline(28, 35, 4, STONE[1]).hline(24, 39, 9, 0x8c4a49).rect(23, 37, 1, 2, LIGHT[0]).rect(33, 37, 1, 2, LIGHT[1]);
    frontDoor(b, 54, 48, WINE, 1, 'glass');
    // Barrow of second-hand books.
    spines(b, 31, 35, 17, 5, 901);
    b.rect(30, 40, 19, 4, R.wood[2]).hline(30, 40, 19, R.wood[4]).hline(30, 43, 19, R.wood[1]);
    for (const x of [34, 45]) b.oval(x, 45.5, 2.5, 2.5, INK).px(x - 1, 45, R.steel[3]);
  }],
  'shop-flowers': [48, (b) => {
    const r: Ramp = [0x4a6660, 0x6f8f7c, 0x9ab795, 0xb8cdab, 0xe0e8ca];
    front(b, r);
    board(b, 2, 3, 44, 11, CREAMY);
    b.rect(2, 4, 44, 9, 0xf6e8c8);
    swanNecks(b, 2, 0xf6e8c8, [11, 36]);
    label(b, 2, 5, 44, 'FLOWERS', 0x9a4f6b, BIG);
    awning(b, 0, 14, 48, 7, [0x9a4f6b, 0xc9708a, 0xe594a0, 0xf0b2b0, 0xfddcd0], CREAMY, 4);
    pane(b, 4, 22, 25, 14, 0, r);
    inside(b, 5, 23, ['.p..y..G...o..W..p..G...', 'pPp.yYy.gG.oOo.WWW.pPp.gG', '.p.g.y.g.g..o.g.W.g.p.g..', 'g.gGg.gGg.gGg.gGg.gGg.gGg', '.gdg.gdg.gdg.gdg.gdg.gdg.']);
    // Three steps of buckets.
    b.rect(2, 33, 28, 3, R.wood[2]).hline(2, 33, 28, R.wood[4]);
    bucket(b, 3, 33, C.taxi, C.paper);
    bucket(b, 12, 33, 0xe594a0, C.pink);
    bucket(b, 21, 33, 0x9d86b8, 0xc4b4d6);
    bucket(b, 1, 41, C.pink, C.paper);
    bucket(b, 9, 41, C.peach, C.terracotta);
    bucket(b, 17, 41, C.paper, C.taxi);
    bucket(b, 25, 41, 0x9d86b8, C.pink);
    frontDoor(b, 34, 48, DOOR.green, 1, 'glass');
  }],

  // ------------------------------------------------------------------ DUMBO
  'shop-icecream': [48, (b) => {
    const r: Ramp = [0x6b7f94, 0x8fb3ae, 0xb9d8c4, 0xcfe4cf, 0xf0f4dc];
    front(b, r);
    board(b, 2, 3, 44, 9, [0x9a5f74, 0xe594a0, 0xe594a0, 0xf6bab4, 0xfddcd0]);
    label(b, 2, 5, 44, 'ICE CREAM', 0xfff8e6, TINY, MAT.glow);
    awning(b, 0, 12, 48, 8, [0x9a5f74, 0xc9788a, 0xeca0a6, 0xf5bdb6, 0xfde0d4], CREAMY, 6);
    // Serving hatch with tubs.
    pane(b, 4, 21, 27, 14, 0, r);
    bust(b, 11, 34, 11, { shirt: 0xfff3d9, hair: 0x9a4f6b, style: 'bow', hat: 0xe36f93, apron: 0xe594a0 });
    // This one is for you.
    b.hline(15, 32, 3, 0xfff3d9).hline(16, 31, 4, 0xfff3d9).hline(18, 30, 3, 0xfff3d9);
    b.art(21, 26, ['.W.', 'PPP', 'PPP', 'OOO', 'SO.', '.o.'], { W: 0xfddcd0, P: C.pink, O: 0xe0a85c, o: 0xb87a45, S: LIGHT[0] });
    for (const [k, c] of [C.pink, 0xfff3d9, 0x9ccfa0, 0x9a6a45, C.peach].entries()) b.rect(5 + k * 5, 33, 4, 2, c).hline(5 + k * 5, 32, 3, mix(c, C.paper, 0.5));
    ledge(b, 2, 35, 31, 3, CREAMY, r[1]);
    label(b, 2, 40, 31, 'YES!', 0x9a5f74, TINY);
    // The cone that children steer their parents towards.
    b.oval(40, 24, 6, 5, 0xf6bab4).oval(38.5, 22.5, 3, 2.4, 0xfddcd0).oval(40, 28, 6, 3, 0xfff3d9).oval(38, 27, 3, 1.4, 0xfffaf0);
    b.hline(37, 30, 3, 0xfff3d9).px(43, 30, 0xfff3d9);
    b.px(43, 31, 0xfff3d9);
    b.oval(40, 18.5, 1.6, 1.6, 0xd9546a);
    b.poly([[34, 31], [46, 31], [40.5, 47], [39.5, 47]], 0xe0a85c);
    for (let k = 0; k < 14; k += 4) b.line(35 + k / 2, 31 + k, 41 + k / 5, 37 + k / 2, 0xb87a45);
    b.line(35, 33, 40, 45, 0xf6d196);
  }],
};

/** Letters down a sign, nine pixels apart. */
const down = (b: Bitmap, y: number, text: string, rgb: number, group: number, pitch = 9): void => {
  [...text].forEach((ch, i) => label(b, 0, y + i * pitch, b.w, ch, rgb, BIG, neon(group)));
};

// -------------------------------------------------------------------------------------------------- roofs --

const ROOFS: Record<string, { w: number; h: number; draw: (b: Bitmap) => void }> = {
  'roof-vent-0': { w: 12, h: 15, draw: (b) => {
    // Whirlybird.
    b.rect(4, 8, 5, 7, R.steel[2]).vline(4, 8, 7, STEEL[4]).vline(8, 8, 7, R.steel[1]).rect(3, 13, 7, 2, R.steel[1]);
    b.oval(6, 5, 5.5, 4.6, R.steel[2]);
    for (let x = 1; x < 11; x += 2) b.vline(x, x < 3 || x > 9 ? 3 : 1, x < 3 || x > 9 ? 4 : 8, x < 6 ? STEEL[4] : R.steel[1]);
    b.hline(4, 0, 4, R.steel[3]);
  } },
  'roof-vent-1': { w: 26, h: 14, draw: (b) => {
    // Air handler with two fans.
    b.rect(0, 2, 26, 10, R.steel[2]).hline(0, 2, 26, STEEL[4]).hline(0, 3, 26, R.steel[3]).vline(25, 3, 9, R.steel[1]).hline(0, 11, 26, R.steel[1]);
    for (const x of [7, 18]) b.oval(x, 7.5, 4, 3.5, R.steel[0]).line(x - 3, 7, x + 2, 7, R.steel[3]).line(x, 5, x, 9, R.steel[2]);
    b.rect(1, 12, 3, 2, IRON[2]).rect(22, 12, 3, 2, IRON[2]).rect(4, 0, 6, 2, R.steel[1]);
  } },
  'roof-chimney': { w: 16, h: 22, draw: (b) => {
    const r = BRICK;
    b.rect(2, 7, 12, 15, r[2]).vline(2, 7, 15, r[3]).rect(11, 7, 3, 15, r[1]);
    b.rect(1, 5, 14, 3, r[2]).hline(1, 5, 14, r[4]).hline(1, 7, 14, r[0]);
    for (const x of [3, 9]) b.rect(x, 0, 4, 5, R.terracotta[2]).vline(x, 0, 5, R.terracotta[4]).vline(x + 3, 0, 5, R.terracotta[1]).hline(x, 0, 4, R.terracotta[1]);
    b.rect(4, 11, 4, 2, r[1]).rect(6, 16, 4, 2, r[3]);
  } },
  'roof-antenna': { w: 19, h: 30, draw: (b) => {
    b.vline(9, 2, 28, IRON[3]).vline(10, 12, 18, IRON[1]);
    b.hline(1, 5, 17, IRON[4]);
    for (const [x, h] of [[1, 5], [4, 5], [7, 7], [11, 7], [14, 9], [17, 9]] as const) b.vline(x, 5 - (h >> 1), h, IRON[3]);
    b.hline(4, 13, 11, IRON[3]).vline(4, 12, 3, IRON[3]).vline(14, 12, 3, IRON[3]);
    b.line(9, 18, 3, 29, IRON[2]).line(10, 18, 16, 29, IRON[2]);
  } },
  'roof-garden': { w: 60, h: 20, draw: (b) => {
    // String lights between poles, tomatoes, one deck chair, one grill.
    for (const x of [1, 30, 58]) b.vline(x, 1, 19, R.wood[1]).px(x, 0, R.wood[3]);
    for (let x = 2; x < 58; x++) {
      const t = ((x - 1) % 29) / 29;
      const y = 2 + Math.round(5 * 4 * t * (1 - t) * 0.9);
      b.px(x, y, IRON[1]);
      if (x % 4 === 0) b.rect(x, y + 1, 1, 2, [0xffe2a0, 0xffb98a, 0xfff3d9][(x >> 2) % 3]!, MAT.glow);
    }
    for (const [x, w] of [[3, 16], [43, 14]] as const) {
      b.rect(x, 15, w, 5, R.wood[2]).hline(x, 15, w, R.wood[4]).hline(x, 19, w, R.wood[0]).vline(x + (w >> 1), 15, 5, R.wood[1]);
    }
    art(b, 3, 9, ['...G....g.G.....', '..gGg..gGgG..g..', '.gGgRg.gRgg.gGg.', 'gGgdgGggdgGgGgRg', '.gRgdg.gdg.ggdg.', '..gd.gd.gdg..d..']);
    art(b, 43, 10, ['..p...y..p....', '.pPp.yYy.Pp.G.', 'g.pg.gygG.pgGg', 'gGgGgdgGgdGgdg', '.gdgd.gdg.gdg.']);
    art(b, 20, 10, ['MMMMMMMM', 'MwowwowM', 'MwowwowM', 'MwowwowM', 'MwowwowM', 'MwowwowM', 'NNNNNNNN', 'M......M', 'M......M', 'M......M']);
    b.art(32, 10, ['...HH....', '..iIii...', '.iIiiii..', 'iIiiiiii.', 'rrrrrrrrM', '.iiiiiI..', '..iiii...', '.x....x..', '.x....x..', '.x....x..'], { H: R.wood[3], i: IRON[1], I: IRON[4], r: R.terracotta[2], M: R.wood[2], x: IRON[3] });
  } },
  'roof-skylight': { w: 32, h: 12, draw: (b) => {
    b.poly([[5, 1], [27, 1], [32, 10], [0, 10]], R.steel[1]);
    for (let y = 2; y < 10; y++) {
      const inset = Math.round(((10 - y) * 5) / 9) + 1;
      for (let x = inset; x < 32 - inset; x++) if ((x - 16) % 6 !== 0 && y !== 6) b.px(x, y, (x + y) % 14 < 4 ? PALE[3] : y < 4 ? PALE[2] : PALE[1], win(0));
    }
    b.hline(5, 1, 22, STEEL[4]).hline(0, 10, 32, R.steel[3]).hline(0, 11, 32, R.steel[0]);
  } },
};

// ------------------------------------------------------------------------------------- between the houses --

const LOTS: Record<string, { w: number; h: number; draw: (b: Bitmap) => void }> = {
  'lot-wall': { w: 48, h: 34, draw: (b) => {
    const r = BRICK;
    b.rect(0, 0, 48, 34, r[2]).hline(0, 0, 48, STONE[4]).hline(0, 1, 48, STONE[2]).hline(0, 2, 48, r[0]);
    b.rect(0, 29, 48, 5, mix(r[2], r[1], 0.7)).hline(0, 29, 48, r[3]);
    flecks(b, 700, 14, r, 0, 3, 48, 29);
    // What is left of last summer's posters.
    b.rect(5, 8, 13, 17, 0xecd6ac).rect(6, 9, 11, 9, 0x3f8f94).oval(11.5, 14, 3.5, 3.5, 0xf4c04f).hline(7, 20, 9, 0x7a4c58).hline(8, 22, 7, 0x7a4c58);
    b.rect(15, 21, 3, 4, r[2]).px(14, 24, r[2]);
    b.rect(20, 8, 13, 17, 0xe7cfa8).rect(21, 9, 11, 7, 0xd98a9a).hline(22, 18, 9, 0x35608a).hline(22, 20, 9, 0x35608a).rect(20, 8, 4, 3, r[2]).px(24, 8, r[2]);
    b.poly([[36, 10], [45, 8], [44, 14], [40, 13], [38, 19], [36, 17]], 0xe2cba6);
  } },
};

// ------------------------------------------------------------------------------------------------- output --

export const SHOPS: Record<string, { w: number }> = Object.fromEntries(Object.entries(SHOP_ART).map(([name, [w]]) => [name, { w }]));

/** Shops, roofs and yards. */
export const drawBlocks = (atlas: Atlas): void => {
  for (const [name, [w, draw]] of Object.entries(SHOP_ART)) atlas.add(name, make(w, 48, draw));
  for (const [name, { w, h, draw }] of [...Object.entries(ROOFS), ...Object.entries(LOTS)]) atlas.add(name, make(w, h, draw));
};

/** The tools of this file, for the houses of San Francisco. */
export {
  CAT, DEEP, DOOR, GINGER, PALE, ROOM, STONE, TRIM,
  art, awning, blinds, board, bucket, bust, crate, curtains, down, flecks, front, frontDoor, glass, glow,
  heap, label, lamp, ledge, make, pane, panel, pendant, sash, shade, spines, steps,
  sunk,
};
export type { Glass };

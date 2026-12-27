import { MAT, mix, type Bitmap } from '../../Bitmap.ts';
import { C, ramp, type Ramp } from '../../Palette.ts';

/** What Chinatown was rebuilt with after the great fire: curved tiled roofs, balconies with fretwork, red columns, and neon along the eaves. */

export const TILE = { green: ramp(0x34ad82), gold: ramp(0xeaa934), red: ramp(0xd8503e), blue: ramp(0x4494c4) } as const;
export const GOLD: Ramp = [0x7a5a45, 0xb98a45, 0xe0b34a, 0xf0c968, 0xffe9ab];
export const LACQUER: Ramp = [0x6a2338, 0x9c2f38, 0xd23f38, 0xea6a50, 0xf9a078];
export const JADE: Ramp = ramp(0x3f9c80);
export const CREAM: Ramp = [0x8f7468, 0xc4a486, 0xecd9b3, 0xf6e8c8, 0xfff6e2];
export const STONE: Ramp = [0x6f6a80, 0x9a92a0, 0xc6bcb8, 0xe0d6c8, 0xfaf0dc];
export const NIGHT = 0x232b47;

export const GLOW = MAT.glow;
export const win = (id: number): number => MAT.window + (id % 48);
/** Groups 0-15 burn steadily, from 16 on they run after each other in fours. */
export const neon = (group: number): number => MAT.neon + group;

/** A colour of light and the group it flickers with. */
export type Tube = readonly [rgb: number, group: number];
export const TUBE = { red: [0xff5a4a, 1], gold: [0xffc650, 2], green: [0x5af0a8, 3], pink: [0xff7ab4, 4], cyan: [0x7af0f0, 5] } as const satisfies Record<string, Tube>;

export interface RoofLook {
  /** How far the corners turn up. */
  lift?: number;
  /** Width of the ridge as a share of the eaves. */
  top?: number;
  /** A tube of light along the eaves. */
  tube?: Tube;
  ridge?: Ramp;
  /** A gourd on top of the ridge. */
  finial?: boolean;
}

/** A hipped roof of glazed tiles. `y` is the row of the eaves in the middle, `h` the height from there to the ridge. */
export const roof = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp, look: RoofLook = {}): void => {
  const { lift = 7, top = 0.6, tube, ridge = GOLD, finial = false } = look;
  const mid = x + w / 2;
  for (let i = 0; i < w; i++) {
    const px = x + i;
    const d = Math.abs(px + 0.5 - mid) / (w / 2);
    const up = Math.round(lift * d ** 4);
    // How high the tiles reach in this column: the hips are hollow curves.
    const reach = d <= top ? 1 : 1 - ((d - top) / (1 - top)) ** 0.5;
    const tall = Math.round(h * reach);
    const k = (((Math.floor(px + 0.5 - mid) % 4) + 4) % 4);
    const dim = px > mid + w * 0.3;
    for (let j = 0; j <= tall; j++) {
      const c = j >= tall - 1 && d > top ? r[4] : k === 0 ? r[dim ? 2 : 3] : k === 3 ? r[0] : j > h * 0.6 ? r[2] : r[dim ? 1 : 2];
      b.px(px, y - up - j, c);
    }
    // Round ends of the tiles, the painted board below them, and the shadow under the eaves.
    b.px(px, y - up, k === 3 ? r[0] : r[4]);
    b.px(px, y - up + 1, tube ? tube[0] : GOLD[2], tube ? neon(tube[1]) : MAT.solid);
    b.px(px, y - up + 2, LACQUER[1]);
    if (up < 2) b.px(px, y + 3, mix(LACQUER[0], C.navy, 0.4));
  }
  // The corners curl once more.
  for (const [at, s] of [[x, 1], [x + w - 1, -1]] as const) {
    const Y = y - lift;
    b.vline(at, Y - 3, 4, ridge[3]).px(at + s, Y - 1, ridge[2]);
    b.px(at + s, Y, ridge[2]);
    b.px(at + s, Y - 4, ridge[4]);
  }
  const rw = Math.round(w * top);
  const rx = Math.round(mid - rw / 2);
  b.rect(rx, y - h - 2, rw, 2, ridge[2]).hline(rx, y - h - 2, rw, ridge[4]).hline(rx, y - h, rw, r[0]);
  b.rect(rx - 1, y - h - 4, 2, 4, ridge[3]).rect(rx + rw - 1, y - h - 4, 2, 4, ridge[2]).px(rx - 2, y - h - 5, ridge[4]);
  b.px(rx + rw + 1, y - h - 5, ridge[3]);
  if (finial) {
    const f = Math.round(mid);
    b.rect(f - 2, y - h - 5, 4, 3, ridge[2]).rect(f - 1, y - h - 8, 2, 3, ridge[3]).px(f - 1, y - h - 9, ridge[4]);
    b.px(f - 2, y - h - 5, ridge[4]);
  }
};

/** A round red column with a golden collar. */
export const column = (b: Bitmap, x: number, y: number, h: number, r: Ramp = LACQUER): void => {
  b.vline(x, y, h, r[3]).vline(x + 1, y, h, r[2]).vline(x + 2, y, h, r[1]);
  b.hline(x - 1, y, 5, GOLD[3]).hline(x, y + 1, 3, GOLD[1]).hline(x - 1, y + h - 2, 5, STONE[3]).hline(x - 1, y + h - 1, 5, STONE[1]);
};

/** Fretwork: squares within squares between two rails. */
const FRET = ['........', '.xxxxxx.', '.x....x.', '.x.xx.x.', '.x....x.', '.xxxxxx.'] as const;
export const rail = (b: Bitmap, x: number, y: number, w: number, r: Ramp, dark: number): void => {
  b.rect(x, y, w, 9, dark);
  for (let j = 1; j < 7; j++) for (let i = 0; i < w; i++) if (FRET[j - 1]![(i + 200 - (w >> 1)) % 8] === 'x') b.px(x + i, y + j, r[2]);
  b.hline(x, y, w, r[4]).hline(x, y + 1, w, r[1]).hline(x, y + 7, w, r[3]).hline(x, y + 8, w, r[1]);
};

/** A tall window with a lattice in front of the glass. */
export const lattice = (b: Bitmap, x: number, y: number, w: number, h: number, id: number, r: Ramp): void => {
  b.rect(x - 1, y - 1, w + 2, h + 2, r[1]).hline(x - 1, y - 1, w + 2, r[3]).vline(x - 1, y - 1, h + 2, r[3]);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) b.px(x + i, y + j, i + j < 6 ? 0x7f9fb6 : 0x4d6684, win(id));
  const m = w >> 1;
  b.vline(x + m, y, h, r[1]).hline(x, y + 5, w, r[1]);
  if (w % 2 === 0) b.vline(x + m - 1, y, h, r[1]);
  b.hline(x, y + h - 5, w, r[1]);
};

/** Bare bulbs in a row, for eaves without a tube. */
export const bulbs = (b: Bitmap, x: number, y: number, w: number, step = 6): void => {
  for (let i = step >> 1; i < w; i += step) b.px(x + i, y, 0xffe9ab, GLOW);
};

/** A paper lantern with ribs and a tassel, lit from inside. `w` odd. */
export const lantern = (b: Bitmap, cx: number, y: number, w: number, gold = false): void => {
  const [hot, mid, low, deep] = gold ? [0xfff0b0, 0xffcf58, 0xf0a038, 0xc8742c] : [0xffb070, 0xff6248, 0xe23a3a, 0xa82840];
  const R = (w - 1) / 2;
  const h = Math.round(w * 0.82);
  const c = Math.max(1, Math.round(R * 0.5));
  b.hline(cx - c, y, c * 2 + 1, GOLD[3]);
  for (let j = 0; j < h; j++) {
    const v = ((j + 0.5) / h) * 2 - 1;
    const half = Math.max(c, Math.round(R * Math.sqrt(1 - v * v * 0.86)));
    for (let i = -half; i <= half; i++) {
      const u = i / Math.max(1, half);
      const rib = w > 8 && Math.abs(Math.abs(u) - 0.55) < 0.55 / half;
      let k = u > 0.7 || v > 0.72 ? deep : rib ? low : u < -0.1 && u > -0.62 && v < 0.35 ? hot : mid;
      if (u < -0.85) k = low;
      b.px(cx + i, y + 1 + j, k, GLOW);
    }
  }
  b.hline(cx - c, y + h + 1, c * 2 + 1, GOLD[2]);
  const t = Math.max(2, Math.round(w * 0.36));
  b.vline(cx, y + h + 2, t, gold ? GOLD[2] : LACQUER[3], GLOW);
  if (w > 10) b.vline(cx - 1, y + h + 4, t - 2, LACQUER[2], GLOW).vline(cx + 1, y + h + 4, t - 2, LACQUER[1], GLOW);
};

/** Few characters, each one simple and checked stroke by stroke: great luck, peace, tea, jade, rice, gold, moon, heaven. Gold and mountain together are the old name of San Francisco. */
export const SIGNS = {
  大: ['.....#.....', '.....#.....', '.....#.....', '###########', '.....#.....', '....#.#....', '....#.#....', '...#...#...', '..#.....#..', '##.......##'],
  吉: ['.....#.....', '.....#.....', '###########', '.....#.....', '..#######..', '...........', '.#########.', '.#.......#.', '.#.......#.', '.#########.'],
  平: ['.#########.', '.....#.....', '..#..#..#..', '...#.#.#...', '.....#.....', '###########', '.....#.....', '.....#.....', '.....#.....', '.....#.....'],
  安: ['.....#.....', '###########', '#.........#', '....#......', '###########', '...#...#...', '..##..#....', '....###....', '...#...##..', '.##......#.'],
  茶: ['...#...#...', '###########', '...#.#.#...', '....#.#....', '..##...##..', '##...#...##', '.....#.....', '.#########.', '.....#.....', '..#..#..#..', '.#..##...#.'],
  玉: ['.#########.', '.....#.....', '.....#.....', '.....#.....', '..#######..', '.....#.....', '.....#..#..', '.....#...#.', '.....#.....', '###########'],
  米: ['.#...#...#.', '..#..#..#..', '.....#.....', '###########', '....###....', '...#.#.#...', '..#..#..#..', '##...#...##', '.....#.....', '.....#.....'],
  金: ['.....#.....', '....#.#....', '..##...##..', '##.......##', '..#######..', '.....#.....', '.#########.', '.....#.....', '..#..#..#..', '...#.#.#...', '###########'],
  山: ['.....#.....', '.....#.....', '.....#.....', '.#...#...#.', '.#...#...#.', '.#...#...#.', '.#...#...#.', '.#...#...#.', '.#...#...#.', '.#########.'],
  月: ['..#######..', '..#.....#..', '..#.....#..', '..#######..', '..#.....#..', '..#.....#..', '..#######..', '..#.....#..', '.#......#..', '#......##..'],
  天: ['.#########.', '.....#.....', '.....#.....', '.....#.....', '###########', '.....#.....', '....#.#....', '...#...#...', '..#.....#..', '##.......##'],
} as const satisfies Record<string, readonly string[]>;
export type Sign = keyof typeof SIGNS;

export const sign = (b: Bitmap, x: number, y: number, ch: Sign, rgb: number, mat: number = MAT.solid): void => {
  b.art(x, y, SIGNS[ch], { '#': rgb }, mat);
};

/** A box on the wall with characters from top to bottom, framed by a tube. 15 wide. */
export const scroll = (b: Bitmap, x: number, y: number, chars: readonly Sign[], ink: Tube, edge: Tube): void => {
  const h = chars.length * 13 + 4;
  b.rect(x, y, 17, h, 0x3a1f38).hline(x, y - 1, 17, GOLD[3]).hline(x, y + h, 17, GOLD[1]);
  b.hline(x + 1, y + 1, 15, edge[0], neon(edge[1])).hline(x + 1, y + h - 2, 15, edge[0], neon(edge[1]));
  b.vline(x + 1, y + 1, h - 2, edge[0], neon(edge[1])).vline(x + 15, y + 1, h - 2, edge[0], neon(edge[1]));
  chars.forEach((ch, i) => sign(b, x + 3, y + 3 + i * 13, ch, ink[0], neon(ink[1])));
};

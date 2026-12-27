import { type Bitmap, MAT, mix } from '../../Bitmap.ts';
import { DEEP, PALE, blinds, bust, curtains, glass, ledge, shade } from '../../BlockArt.ts';
import { C, R, ramp, type Ramp } from '../../Palette.ts';
import type { House } from '../Pack.ts';
import {
  CREAM, DOORS, LOT_W as W, PAINT as P, RAIL, SHINGLE, STEEL_BLUE, TILE, balcony, belt, box, garage, panes, stucco, through, tunnel,
} from './Kit.ts';
import { boardUp } from './Lots.ts';

/** Everything on the avenues that is not two storeys of the same height: low ones from before the sand was paved, and a few that wanted to be different. */

type Paint = (b: Bitmap, r: Ramp, door: Ramp, coat: number) => void;

const home = (h: number, eaves: number, coats: readonly number[], draw: Paint): House => ({
  w: W, h, eaves, walls: coats, draw: (b, coat) => draw(b, stucco(coats[coat]!), DOORS[(coat * 2 + (coats[0]! % 5)) % DOORS.length]!, coat),
});

const GREEN: Ramp = [0x33525a, 0x4a7058, 0x64865b, 0x86a869, 0xb4cd8c];
const SLATE: Ramp = [0x3c4562, 0x55607d, 0x707c97, 0x8b97ac, 0xb3bcc6];
const WOOD: Ramp = [0x5a4048, 0x8a6250, 0xb58762, 0xcda27a, 0xe8c9a0];
const DRIFT: Ramp = [0x6a6472, 0x928a90, 0xb8aca4, 0xcfc3b4, 0xe9ddca];

/** Everything that survives salt and wind in a pot. */
const bush = (b: Bitmap, cx: number, foot: number, rx: number, ry: number, bloom = -1): void => {
  b.oval(cx, foot - ry, rx, ry, GREEN[1]).oval(cx - 0.6, foot - ry - 0.8, rx - 0.8, Math.max(1, ry - 1), GREEN[2]).oval(cx - rx * 0.28, foot - ry * 1.3, rx * 0.5, ry * 0.45, GREEN[3]);
  if (bloom < 0) return;
  const n = rx * ry * 0.3;
  for (let k = 0; k < n; k++) {
    const d = Math.sqrt((k + 0.5) / n) * 0.8;
    b.rect(Math.floor(cx + Math.cos(k * 2.4) * d * rx), Math.floor(foot - ry + Math.sin(k * 2.4) * d * ry), 2, 2, k % 3 ? bloom : mix(bloom, C.paper, 0.45));
  }
};

/** Spikes, as they grow in every front garden within reach of the spray. */
const agave = (b: Bitmap, cx: number, foot: number, n: number): void => {
  for (const [dx, dy] of [[-1, -0.45], [-0.75, -0.8], [-0.3, -1.05], [0.25, -1.1], [0.7, -0.85], [1, -0.4]] as const) {
    b.line(cx, foot - 1, cx + dx * n, foot - 1 + dy * n, dx < 0.1 ? GREEN[3] : GREEN[1]).line(cx + 1, foot - 1, cx + 1 + dx * n * 0.8, foot - 1 + dy * n * 0.8, GREEN[2]);
  }
};

/** Rows of shingles, and only where the colour `on` is already there. */
const shingles = (b: Bitmap, x: number, y: number, w: number, h: number, on: number, line: number, light: number): void => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (b.get(x + i, y + j) !== on) continue;
    if (j % 4 === 3 || ((i + (j >> 2) * 3) % 6 === 0 && j % 4 === 2)) b.px(x + i, y + j, line);
    else if (j % 4 === 0 && (i + (j >> 2) * 5) % 11 < 3) b.px(x + i, y + j, light);
  }
};

const roof = (b: Bitmap, points: readonly (readonly [number, number])[], r: Ramp): void => {
  b.poly(points, r[2]);
  shingles(b, 0, 0, b.w, b.h, r[2], r[1], r[3]);
};

/** The boards along a gable, lit on this side of the ridge. */
const verge = (b: Bitmap, x0: number, y0: number, xm: number, ym: number, x1: number, y1: number, t: Ramp): void => {
  for (const [d, r] of [[0, 4], [1, 3], [2, 2], [3, 1]] as const) b.line(x0, y0 + d, xm - 1, ym + d, t[r]!).line(xm, ym + d, x1, y1 + d, t[Math.max(1, r - 1)]!);
};

const boards = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp): void => {
  b.rect(x, y, w, h, r[2]);
  for (let j = 3; j < h; j += 4) b.hline(x, y + j, w, mix(r[2], r[1], 0.45));
  b.vline(x, y, h, r[4]).vline(x + w - 1, y, h, r[1]);
};

/** A plain window in a frame of `t`, with a sill. */
const pane = (b: Bitmap, x: number, y: number, w: number, h: number, id: number, t: Ramp, wall: Ramp, cols = 2, rows = 2, dress: 'none' | 'drapes' | 'shade' | 'blinds' = 'none'): void => {
  through(b, x, y, w, h, 'flat', t, 2, (g) => {
    panes(g, cols, rows, STEEL_BLUE[0], id, DEEP);
    if (dress === 'drapes') curtains(g, 0, 0, w, h, C.paper, 0xd9cdc4);
    if (dress === 'shade') shade(g, 0, 0, w, Math.round(h * 0.4), 0xf0dfb8, 0xc9ab86);
    if (dress === 'blinds') blinds(g, 0, 0, w, Math.round(h * 0.5), 0xf3e6cc, 0xc8b8ac);
  });
  ledge(b, x - 3, y + h, w + 6, 2, t, wall[1]);
};

/** A front door with a lamp beside it. */
const entry = (b: Bitmap, x: number, foot: number, w: number, h: number, d: Ramp, t: Ramp, id = 3): void => {
  b.rect(x - 2, foot - h - 2, w + 4, h + 2, t[2]).hline(x - 2, foot - h - 2, w + 4, t[4]).vline(x - 2, foot - h - 2, h + 2, t[4]).vline(x + w + 1, foot - h - 1, h + 1, t[1]);
  b.rect(x, foot - h, w, h, d[2]).vline(x, foot - h, h, d[3]).vline(x + w - 1, foot - h, h, d[1]).hline(x, foot - h, w, d[0]);
  glass(b, x + 2, foot - h + 3, w - 4, 8, id, DEEP);
  b.rect(x + 2, foot - h + 14, w - 4, h - 17, d[1]).hline(x + 2, foot - 4, w - 4, d[3]).rect(x + w - 3, foot - h + 12, 1, 2, 0xf0c968);
};

const lamp = (b: Bitmap, x: number, y: number): void => {
  b.hline(x - 1, y, 4, RAIL[1]).rect(x, y + 1, 2, 3, 0xffe2a0, MAT.glow).hline(x - 1, y + 4, 4, RAIL[1]);
};

const steps = (b: Bitmap, x: number, foot: number, w: number, n: number): void => {
  for (let k = 0; k < n; k++) b.hline(x - k, foot - 2 * n + 2 * k, w + 2 * k, CREAM[4]).hline(x - k, foot - 2 * n + 2 * k + 1, w + 2 * k, CREAM[1]);
};

/** A striped shirt, pegged to the line by its hem, as one does it. */
const shirt = (b: Bitmap, x: number, y: number, c: number): void => {
  const r = ramp(c);
  b.art(x, y, ['.k.....k.', '.lcccccd.', '.lcccccd.', '.wwwwwww.', '.lcccccd.', '.wwwwwww.', 'llcccccdd', 'lwwwwwwwd', 'll.ccc.dd', 'l.......d'], { k: SHINGLE[4], c: r[2], l: r[3], d: r[1], w: CREAM[4] });
};

// ------------------------------------------------------------------------------------------- the low ones

/** One storey, one porch, one board by the door. There were hundreds of them before the stucco came. */
const bungalow: Paint = (b, r, door, coat) => {
  const H = b.h;
  b.rect(54, 2, 8, 22, R.brick[2]).vline(54, 2, 22, R.brick[3]).rect(60, 2, 2, 22, R.brick[1]).rect(52, 1, 12, 2, CREAM[2]).hline(52, 1, 12, CREAM[4]);
  roof(b, [[14, 12], [60, 12], [72, 32], [0, 32]], coat === 1 ? TILE : SLATE);
  boards(b, 3, 32, 66, H - 32, r);
  // The porch gable comes forward on two stout columns.
  b.rect(33, 38, 36, H - 46, r[1]).rect(33, 38, 36, 2, r[0]);
  b.poly([[30, 34], [51, 16], [72, 34]], r[3]);
  shingles(b, 30, 16, 42, 18, r[3], r[2], r[4]);
  verge(b, 28, 33, 51, 13, 72, 32, CREAM);
  b.rect(46, 25, 10, 6, CREAM[2]).rect(47, 26, 8, 4, DEEP[1], MAT.window + 8).vline(51, 26, 4, CREAM[2]);
  b.rect(30, 34, 42, 5, CREAM[2]).hline(30, 34, 42, CREAM[4]).hline(30, 38, 42, CREAM[1]);
  entry(b, 44, H - 8, 12, 26, door, CREAM);
  lamp(b, 38, H - 32);
  b.rect(0, 30, 32, 3, CREAM[2]).hline(0, 30, 32, CREAM[4]).hline(3, 33, 28, r[1]);
  pane(b, 9, 40, 16, 16, 6, CREAM, r, 2, 2, coat === 0 ? 'drapes' : 'shade');
  for (const x of [31, 64]) {
    b.poly([[x + 1, 39], [x + 6, 39], [x + 7, H - 18], [x, H - 18]], CREAM[2]).line(x + 1, 39, x, H - 19, CREAM[4]).line(x + 5, 39, x + 6, H - 19, CREAM[1]);
    b.rect(x - 1, H - 19, 9, 19, R.brick[2]).hline(x - 1, H - 19, 9, CREAM[3]).vline(x + 7, H - 18, 18, R.brick[1]);
  }
  boardUp(b, 60, H - 8, 27, ramp([0xf0b94f, 0xe8847a, 0x6cb8c0][coat]!), [0xd9583f, 0xfff3d9, 0xfff3d9][coat]!, 1);
  b.rect(38, H - 8, 26, 8, CREAM[1]).hline(38, H - 8, 26, CREAM[4]);
  steps(b, 42, H, 17, 4);
  b.rect(3, H - 5, 28, 5, r[1]);
  bush(b, 8, H, 6, 6, 0xe87f9c);
  agave(b, 21, H, 9);
};

/** After the earthquake the city gave away five thousand green huts. Two of them still live here, side by side. */
const huts: Paint = (b, r, door, coat) => {
  const H = b.h;
  const warm = coat === 1;
  // The stove pipe smokes as long as the fog is in.
  b.rect(19, 6, 4, 18, SLATE[1]).vline(19, 6, 18, SLATE[3]).rect(17, 4, 8, 3, SLATE[2]).hline(17, 4, 8, SLATE[4]);
  for (const [x, w, top, e] of [[1, 34, 14, 32], [32, 39, 20, 38]] as const) {
    b.rect(x, e, w, H - e, r[2]);
    b.poly([[x, e + 1], [x + w / 2, top], [x + w, e + 1]], r[2]);
    shingles(b, x, top, w, H - top, r[2], r[1], r[3]);
    b.vline(x, e, H - e, r[4]).vline(x + w - 1, e, H - e, r[1]);
    verge(b, x - 1, e, x + w / 2, top - 3, x + w, e, CREAM);
  }
  b.shade(35, 34, 3, H - 34, 0.82);
  pane(b, 10, 36, 14, 14, 5, CREAM, r, 2, 2, 'drapes');
  b.rect(9, 52, 17, 4, WOOD[2]).hline(9, 52, 17, WOOD[4]);
  for (let x = 10; x < 25; x += 3) b.rect(x, 49, 2, 3, GREEN[2]).rect(x, 48 + (x % 2), 2, 2, warm ? 0xf0c04c : 0xe0564e);
  entry(b, 39, H - 2, 11, 24, door, CREAM);
  pane(b, 57, H - 28, 9, 12, 6, CREAM, r, 1, 2, 'shade');
  b.rect(36, H - 2, 17, 2, CREAM[3]);
  // Driftwood for a fence, glass floats in a net.
  for (let x = 2; x < 34; x += 4) {
    const h = 9 + ((x * 7) % 5);
    b.rect(x, H - h, 3, h, DRIFT[2]).vline(x, H - h, h, DRIFT[4]).vline(x + 2, H - h + 1, h - 1, DRIFT[1]);
  }
  b.hline(1, H - 7, 33, DRIFT[3]).hline(1, H - 6, 33, DRIFT[1]);
  for (const [x, y, c] of [[31, 44, 0x5fa58a], [35, 48, 0xf0b94f], [32, 52, 0x6cb8c0]] as const) b.vline(x, 40, y - 40, DRIFT[1]).oval(x + 0.5, y, 2.6, 2.6, c).px(x - 1, y - 1, C.paper);
  agave(b, 62, H, 8);
};

/** A streetcar that reached the end of the line in 1895 and was given a cottage to stand on. */
const carhouse: Paint = (b, r, door, coat) => {
  const H = b.h;
  const line = [ramp(0xc4553f), R.teal, ramp(0x4f6f9c)][coat]!;
  const y = 14;
  // The car: a roof with a clerestory, a row of windows, a belly with a number nobody calls any more.
  b.rect(12, y - 9, 48, 6, line[1]).hline(13, y - 10, 46, line[3]).rect(8, y - 4, 56, 4, CREAM[2]).hline(8, y - 4, 56, CREAM[4]);
  for (let x = 15; x < 58; x += 6) b.rect(x, y - 8, 4, 3, 0xffd68c, MAT.window + 9);
  b.rect(3, y, 66, 3, line[1]).hline(4, y - 1, 64, line[3]).hline(3, y + 3, 66, line[0]);
  b.rect(5, y + 4, 62, 27, CREAM[2]).vline(5, y + 4, 27, CREAM[4]).rect(64, y + 4, 3, 27, CREAM[1]);
  for (let k = 0; k < 6; k++) {
    const x = 8 + k * 9;
    b.rect(x, y + 6, 8, 13, line[1]);
    glass(b, x + 1, y + 7, 6, 11, 10 + (k >> 1), PALE, 9, y + 7, 9);
    if (k % 3 === 1) shade(b, x + 1, y + 7, 6, 5, 0xf0dfb8, 0xc9ab86);
  }
  b.rect(5, y + 21, 62, 10, line[2]).hline(5, y + 21, 62, line[4]).hline(5, y + 30, 62, line[0]).hline(8, y + 26, 54, 0xf0c968);
  b.oval(36, y + 26, 5, 4, CREAM[3]).art(34, y + 24, ['nnnn', '...n', '..n.', '..n.', '..n.'], { n: line[0] });
  // It rests on beams, and those on a house of boards.
  b.rect(0, y + 31, W, 4, WOOD[2]).hline(0, y + 31, W, WOOD[4]).hline(0, y + 34, W, WOOD[0]);
  boards(b, 3, y + 35, 66, H - y - 35, r);
  b.rect(3, y + 35, 66, 2, r[0]);
  for (let x = 6; x < 70; x += 12) b.rect(x, y + 35, 3, 4, WOOD[1]).vline(x, y + 35, 4, WOOD[3]);
  pane(b, 9, y + 44, 17, 16, 5, CREAM, r, 2, 2, coat === 1 ? 'none' : 'drapes');
  entry(b, 35, H - 4, 12, 28, door, CREAM);
  pane(b, 55, y + 44, 9, 16, 6, CREAM, r, 1, 2, 'shade');
  lamp(b, 30, H - 32);
  steps(b, 33, H, 16, 2);
  // A pole that once held the wire now holds the washing.
  b.rect(3, H - 6, 28, 6, r[1]);
  bush(b, 9, H, 7, 7, coat === 1 ? 0xf0c04c : 0xe87f9c);
  bush(b, 22, H, 6, 5);
  agave(b, 60, H, 9);
};

/** Low in front, with chairs on the garage; the house itself keeps out of the wind. */
const stepped: Paint = (b, r, door, coat) => {
  const e = 46;
  b.rect(8, 8, 60, e - 8, r[2]).vline(8, 8, e - 8, r[4]).vline(67, 8, e - 8, r[1]);
  b.rect(4, 5, 68, 4, CREAM[2]).hline(4, 5, 68, CREAM[4]).hline(4, 8, 68, CREAM[1]).hline(8, 9, 60, r[1]);
  through(b, 12, 14, 30, e - 16, 'flat', CREAM, 2, (t) => {
    panes(t, 3, 1, CREAM[2], 5, PALE);
    if (coat !== 1) curtains(t, 0, 0, 10, e - 16, C.paper, 0xd9cdc4);
  });
  through(b, 49, 16, 13, 13, 'flat', CREAM, 2, (t) => panes(t, 2, 2, CREAM[1], 6, DEEP));
  // Two canvas chairs and a sunshade that has given up.
  const canvas = [0xd9583f, 0x4f7fb0, 0xf0b94f][coat]!;
  b.vline(24, 22, e - 26, WOOD[1]).poly([[23, 20], [28, 24], [26, 38], [22, 38]], canvas).vline(24, 22, 16, mix(canvas, C.paper, 0.5));
  for (const x of [32, 45]) b.poly([[x, e - 14], [x + 3, e - 14], [x + 6, e - 7], [x + 11, e - 7], [x + 11, e - 5], [x + 4, e - 5]], canvas).line(x, e - 14, x + 4, e - 6, mix(canvas, C.paper, 0.5)).line(x + 4, e - 5, x + 2, e - 2, WOOD[1]).line(x + 10, e - 5, x + 11, e - 2, WOOD[1]);
  box(b, r, e);
  b.rect(0, e - 2, W, 4, CREAM[2]).hline(0, e - 2, W, CREAM[4]).hline(0, e + 1, W, CREAM[1]).hline(0, e + 2, W, r[1]);
  for (const x of [2, 13]) {
    b.rect(x, e - 7, 9, 5, 0xb5654c).hline(x, e - 7, 9, 0xe0a07c);
    agave(b, x + 4, e - 6, 7);
  }
  balcony(b, 57, e - 11, 15, 10);
  garage(b, 6, 38, door, r, coat === 1 ? 'arch' : 'panes', 32);
  tunnel(b, 51, 15, 34, 'flat', r, CREAM, DOORS[(coat + 1) % 5]!);
};

/** Two wings of a gull that landed in 1957 and liked it. */
const butterfly: Paint = (b, r, door, coat) => {
  const H = b.h;
  const top = (x: number): number => Math.round(x < 42 ? 6 + x * 0.36 : 21 - (x - 42) * 0.5);
  for (let x = 2; x < 70; x++) b.vline(x, top(x), H - top(x), r[2]);
  // Glass right up into the roof.
  for (let x = 6; x < 40; x++) for (let y = top(x) + 5; y < 47; y++) {
    const d = x + y;
    b.px(x, y, d % 34 > 8 && d % 34 < 14 ? PALE[2] : d % 34 === 16 ? PALE[3] : PALE[1], MAT.window + 5);
  }
  for (const x of [6, 17, 28, 39]) b.vline(x, top(x) + 4, 47 - top(x) - 4, CREAM[3]).vline(x + 1, top(x) + 4, 47 - top(x) - 4, CREAM[1]);
  b.hline(6, 28, 34, CREAM[3]).rect(4, 47, 38, 3, CREAM[2]).hline(4, 47, 38, CREAM[4]).hline(4, 49, 38, CREAM[1]);
  b.vline(24, 15, 9, RAIL[1]).oval(24, 26, 5, 3, 0xf0c968).oval(24, 27, 4, 1.4, 0xfff1c0, MAT.glow);
  bush(b, 34, 47, 5, 8);
  for (let x = 0; x < W; x++) {
    const y = top(Math.min(70, Math.max(1, x)));
    b.vline(x, y - 1, 5, WOOD[2]).rect(x, y - 1, 1, 1, WOOD[4]).rect(x, y + 3, 1, 1, WOOD[0]);
  }
  // A wall of stones from the beach.
  b.rect(46, 20, 24, 32, DRIFT[2]);
  for (let y = 0, k = 0; y < 32; y += 5, k++) for (let x = 0; x < 24; x += 8) {
    const q = 46 + x + (k % 2) * 4;
    b.rect(q, 21 + y, Math.min(7, 70 - q), 4, (x + k) % 3 ? DRIFT[2] : DRIFT[3]).hline(q, 25 + y, Math.min(8, 70 - q), DRIFT[1]).vline(q, 21 + y, 4, DRIFT[1]);
  }
  b.oval(58, 34, 6, 6, 0xf0b94f).ring(58, 34, 6, 1, 0xc98a34);
  for (let k = 0; k < 8; k++) b.line(58 + Math.cos(k * 0.785) * 7.5, 34 + Math.sin(k * 0.785) * 7.5, 58 + Math.cos(k * 0.785) * 10, 34 + Math.sin(k * 0.785) * 10, 0xe6a53c);
  b.vline(2, 8, H - 8, r[4]).vline(69, 14, H - 14, r[1]);
  b.rect(0, 52, W, 3, CREAM[2]).hline(0, 52, W, CREAM[4]).hline(0, 54, W, CREAM[1]).hline(2, 55, 68, r[0]);
  b.rect(2, H - 5, 68, 5, r[1]);
  garage(b, 6, 36, coat === 1 ? WOOD : STEEL_BLUE, r, 'ribs', 28);
  entry(b, 52, H - 2, 12, 27, door, CREAM);
  b.hline(50, H - 2, 16, CREAM[4]).hline(50, H - 1, 16, CREAM[1]);
  agave(b, 47, H, 8);
};

// -------------------------------------------------------------------------------------------- the tall ones

/** All roof. The whole house is a tent for people who mean it. */
const tent: Paint = (b, r, door, coat) => {
  const H = b.h;
  const edge = (y: number): number => Math.round(36 - (y - 4) * 0.36);
  const skin = coat === 1 ? SLATE : SHINGLE;
  for (let y = 6; y < H; y++) {
    const x = Math.max(0, edge(y));
    b.hline(x, y, W - 2 * x, r[2]);
  }
  // Glass from the ridge to the balcony.
  for (let y = 18; y < 62; y++) {
    const x = edge(y) + 7;
    for (let i = x; i < W - x; i++) {
      const d = (i + y) % 36;
      b.px(i, y, d > 8 && d < 14 ? PALE[2] : d === 16 ? PALE[3] : PALE[1], MAT.window + 4 + (y > 40 ? 1 : 0));
    }
  }
  b.vline(35, 14, 48, CREAM[3]).vline(36, 14, 48, CREAM[1]).rect(edge(40) + 6, 39, W - 2 * edge(40) - 12, 2, CREAM[2]);
  for (let y = 18; y < 62; y++) b.rect(edge(y) + 6, y, 1, 1, CREAM[3]).rect(W - 7 - edge(y), y, 1, 1, CREAM[1]);
  bust(b, 27, 62, 20, [{ shirt: 0xe0b45a, hair: 0x7a4552, style: 'long' as const }, { shirt: 0xc9594f, hair: 0xb8b0b4, beard: true }, { shirt: 0x5b83b8, hair: 0x3a2c3c, style: 'bun' as const, skin: [0xa8704f, 0x7f4f3e, 0xb0604c] as const }][coat]!);
  // The two slopes, thick as a hand, down to the ground.
  for (let y = 0; y < H; y++) {
    const x = edge(y + 4);
    for (let i = 0; i < 6; i++) {
      const c = i === 0 ? skin[4] : i > 4 ? skin[0] : (y + i) % 5 === 0 ? skin[1] : skin[3];
      if (x + i >= 0) b.px(x + i, y, c);
      const e = W - 1 - x - i;
      if (e < W) b.px(e, y, i === 0 ? skin[2] : i > 4 ? skin[0] : (y + i) % 5 === 0 ? skin[0] : skin[1]);
    }
  }
  b.rect(10, 62, 52, 4, WOOD[2]).hline(10, 62, 52, WOOD[4]).hline(10, 65, 52, WOOD[0]);
  balcony(b, 11, 52, 50, 11);
  for (const [x, c] of [[43, 0xd9583f], [50, 0xf0b94f]] as const) b.rect(x, 54, 6, 11, c).hline(x, 54, 6, mix(c, C.paper, 0.5)).vline(x + 5, 55, 10, mix(c, C.navy, 0.3)).hline(x, 58, 6, C.paper);
  garage(b, 17, 24, door, r, 'planks', 30);
  entry(b, 48, H - 2, 11, 26, DOORS[(coat + 2) % 5]!, CREAM);
  b.hline(46, H - 2, 15, CREAM[4]).hline(46, H - 1, 15, CREAM[1]);
};

/** A widow's walk on a shingle house. From up there one sees the Farallones, or says so. */
const lookout: Paint = (b, r, door, coat) => {
  const H = b.h;
  const e = 48;
  // The crow's nest with its whale.
  b.vline(36, 0, 8, RAIL[2]).art(30, 1, ['......b...b', '.bbbb..bbb.', 'bbbbbbbbb..', 'bwbbbbbb...', '.wwwww.....'], { b: 0x4f7fb0, w: CREAM[3] });
  b.poly([[24, 16], [36, 8], [48, 16]], SLATE[2]).line(24, 15, 35, 8, SLATE[4]);
  b.rect(27, 16, 18, 12, CREAM[2]).vline(27, 16, 12, CREAM[4]).vline(44, 16, 12, CREAM[1]);
  for (const x of [29, 37]) b.rect(x, 18, 6, 8, PALE[1], MAT.window + 7).hline(x, 18, 6, PALE[3], MAT.window + 7);
  balcony(b, 17, 21, 10, 9);
  balcony(b, 45, 21, 10, 9);
  roof(b, [[14, 29], [58, 29], [72, e], [0, e]], SLATE);
  b.rect(13, 28, 46, 2, CREAM[2]).hline(13, 28, 46, CREAM[4]);
  b.rect(2, e, 68, H - e, r[2]);
  shingles(b, 2, e, 68, H - e, r[2], mix(r[2], r[1], 0.7), mix(r[2], r[3], 0.7));
  b.vline(2, e, H - e, r[4]).vline(69, e, H - e, r[1]);
  b.rect(0, e - 1, W, 4, CREAM[2]).hline(0, e - 1, W, CREAM[4]).hline(0, e + 2, W, CREAM[1]).hline(2, e + 3, 68, r[1]);
  pane(b, 9, e + 11, 14, 18, 5, CREAM, r, 2, 2, 'drapes');
  pane(b, 30, e + 11, 14, 18, 5, CREAM, r, 2, 2, coat === 1 ? 'blinds' : 'none');
  pane(b, 51, e + 11, 12, 18, 6, CREAM, r, 2, 2, 'shade');
  belt(b, H - 44, CREAM, r);
  garage(b, 6, 34, coat === 2 ? WOOD : CREAM, r, 'arch', 31);
  // The porch is just deep enough for a wet dog.
  b.rect(47, H - 36, 20, 36, r[0]);
  entry(b, 51, H - 6, 12, 26, door, CREAM);
  b.rect(45, H - 39, 24, 4, CREAM[2]).hline(45, H - 39, 24, CREAM[4]).hline(45, H - 36, 24, CREAM[1]);
  for (const x of [46, 66]) b.rect(x, H - 35, 3, 35, CREAM[2]).vline(x, H - 35, 35, CREAM[4]).vline(x + 2, H - 35, 35, CREAM[1]);
  steps(b, 50, H, 14, 3);
};

/** A house for two, with two of everything. */
const pair: Paint = (b, r, _door, coat) => {
  const H = b.h;
  const e = 24;
  // Each half has a rounded parapet of its own.
  for (const x0 of [0, 36]) {
    for (let i = 0; i < 36; i++) {
      const y = 6 + Math.round(14 * Math.abs((i - 17.5) / 18) ** 2.4);
      b.vline(x0 + i, y, e + 4 - y, r[2]).vline(x0 + i, y, 3, CREAM[2]).rect(x0 + i, y, 1, 1, CREAM[4]).rect(x0 + i, y + 3, 1, 1, r[1]);
    }
    b.oval(x0 + 18, 16, 3.5, 3.5, CREAM[2]).oval(x0 + 18, 16, 2, 2, r[1]);
  }
  box(b, r, e);
  b.vline(35, 20, H - 20, r[1]).vline(36, 20, H - 20, r[4]);
  for (const [i, x] of [4, 40].entries()) {
    // A bay with three faces.
    b.rect(x, 30, 28, 34, CREAM[2]).hline(x, 30, 28, CREAM[4]).rect(x + 22, 32, 6, 32, CREAM[1]).vline(x, 30, 34, CREAM[4]);
    through(b, x + 2, 34, 4, 21, 'flat', CREAM, 0, (t) => panes(t, 1, 2, CREAM[1], 5 + i, PALE));
    through(b, x + 8, 34, 13, 21, 'flat', CREAM, 0, (t) => {
      panes(t, 1, 2, CREAM[2], 5 + i, DEEP);
      if ((i + coat) % 2) curtains(t, 0, 0, 13, 21, C.paper, 0xd9cdc4);
      else blinds(t, 0, 0, 13, 10, 0xf3e6cc, 0xc8b8ac);
    });
    through(b, x + 23, 34, 3, 21, 'flat', CREAM, 0, (t) => panes(t, 1, 2, CREAM[0], 5 + i, DEEP));
    b.rect(x + 8, 57, 13, 4, r[2]).hline(x + 8, 57, 13, r[1]).hline(x, 63, 28, CREAM[1]).rect(x + 3, 64, 22, 2, r[1]);
  }
  belt(b, H - 42, CREAM, r);
  garage(b, 4, 19, DOORS[coat]!, r, 'panes', 30);
  garage(b, 49, 19, DOORS[(coat + 2) % 5]!, r, 'panes', 30);
  // The stair between them goes up to two doors.
  through(b, 27, H - 36, 18, 36, 'round', CREAM, 2, (t) => {
    const deep = mix(r[0], C.navy, 0.4);
    t.rect(0, 0, 18, 36, deep);
    t.rect(1, 9, 7, 14, DOORS[coat]![2]).rect(10, 9, 7, 14, DOORS[(coat + 2) % 5]![2]).rect(3, 11, 3, 4, 0xffd68c, MAT.window + 2).rect(12, 11, 3, 4, 0xffd68c, MAT.window + 3).rect(8, 5, 2, 2, 0xffe2a0, MAT.glow);
    for (let k = 0; k < 5; k++) t.hline(k >> 1, 33 - k * 3, 18 - (k >> 1) * 2, mix(CREAM[2], deep, k * 0.12)).rect(k >> 1, 34 - k * 3, 18 - (k >> 1) * 2, 2, mix(CREAM[1], deep, 0.3 + k * 0.1));
  });
};

/** A round tower with a pointed hat: Normandy, as it looks from a hundred miles of sand. */
const normandy: Paint = (b, r, door, coat) => {
  const H = b.h;
  const e = 52;
  const skin = coat === 1 ? SLATE : [0x6a4450, 0x8f5a58, 0xb47a66, 0xc99680, 0xe6c0a4] as const;
  roof(b, [[8, 22], [44, 22], [48, e + 2], [0, e + 2]], skin);
  b.hline(8, 21, 36, skin[4]);
  // An eyebrow in the roof.
  b.oval(20, 42, 9, 8, CREAM[2]).rect(11, 42, 18, 6, CREAM[2]).rect(14, 40, 12, 7, PALE[1], MAT.window + 8).hline(14, 40, 12, PALE[3], MAT.window + 8).vline(20, 40, 7, CREAM[2]).hline(12, 47, 16, CREAM[1]);
  box(b, r, e);
  b.rect(0, e, 46, 3, CREAM[2]).hline(0, e, 46, CREAM[4]).hline(0, e + 2, 46, CREAM[1]).hline(0, e + 3, 46, r[1]);
  through(b, 8, e + 10, 26, 24, 'low', CREAM, 3, (t) => {
    panes(t, 4, 3, CREAM[1], 11, DEEP);
    curtains(t, 0, 2, 26, 22, C.paper, 0xd9cdc4);
  });
  ledge(b, 5, e + 34, 32, 2, CREAM, r[1]);
  // The tower: its light runs round it.
  const turn = [r[3], r[4], r[4], r[4], r[3], r[3], r[2], r[2], r[2], r[2], r[2], r[2], r[2], r[2], mix(r[2], r[1], 0.4), mix(r[2], r[1], 0.4), mix(r[2], r[1], 0.7), r[1], r[1], r[1], mix(r[1], r[0], 0.3), mix(r[1], r[0], 0.3), mix(r[1], r[0], 0.5), mix(r[1], r[0], 0.5)] as const;
  turn.forEach((c, i) => b.vline(46 + i, 34, H - 34, c));
  b.vline(45, e + 3, H - e - 3, r[1]);
  for (let j = 0; j < 34; j++) {
    const half = 1 + j * 0.4 + (j > 27 ? (j - 27) * 0.4 : 0);
    for (let x = Math.round(58 - half); x < Math.round(58 + half); x++) {
      const t = (x + 0.5 - 58 + half) / (2 * half);
      const c = t < 0.34 ? skin[3] : t < 0.66 ? skin[2] : skin[1];
      if (x < W) b.px(x, j + 3, j % 5 === 4 ? mix(c, skin[0], 0.45) : c);
    }
  }
  b.rect(58, 0, 1, 4, 0xe0b34a).rect(57, 2, 3, 1, 0xf0c968);
  for (const y of [44, 66]) {
    b.rect(53, y - 1, 9, 14, CREAM[2]).hline(53, y - 1, 9, CREAM[4]).vline(61, y, 13, CREAM[1]).rect(54, y, 7, 12, DEEP[1], MAT.window + 12).hline(54, y, 7, DEEP[3], MAT.window + 12).vline(57, y, 12, CREAM[2]);
  }
  b.rect(45, H - 45, 27, 3, CREAM[2]).hline(45, H - 45, 27, CREAM[4]).hline(45, H - 43, 27, CREAM[1]);
  belt(b, H - 45, CREAM, r);
  garage(b, 5, 34, SHINGLE, r, 'planks', 32);
  tunnel(b, 51, 14, 35, 'round', r, CREAM, door);
  bush(b, 43, H, 4, 9);
};

/** A box by the sea with everything it needs: glass, wood, and a hammock on the roof. */
const cube: Paint = (b, r, door, coat) => {
  const H = b.h;
  const e = 26;
  // Up on the roof somebody has the whole evening.
  const cloth = [0xe8715a, 0x4f9fb0][coat]!;
  for (const x of [8, 44]) b.rect(x, 8, 2, e - 8, WOOD[1]).vline(x, 8, e - 8, WOOD[3]);
  for (let i = 0; i <= 34; i++) {
    const y = 11 + Math.round(9 * (1 - ((i - 17) / 17) ** 2));
    b.vline(9 + i, y, i > 5 && i < 29 ? 4 : 1, i % 6 < 3 && i > 5 && i < 29 ? cloth : CREAM[3]);
  }
  bush(b, 58, e - 4, 6, 8, 0xf0c04c);
  b.rect(52, e - 5, 13, 5, WOOD[2]).hline(52, e - 5, 13, WOOD[4]);
  b.rect(0, e, W, H - e, r[2]).vline(0, e, H - e, r[4]).vline(71, e, H - e, r[1]);
  b.rect(0, e, W, 3, CREAM[2]).hline(0, e, W, CREAM[4]).hline(0, e + 2, W, CREAM[1]).hline(0, e + 3, W, r[1]);
  // Slats on the left, a sheet of glass on the right.
  b.rect(3, e + 5, 20, 40, WOOD[2]);
  for (let x = 6; x < 23; x += 4) b.vline(x, e + 5, 40, WOOD[1]).vline(x + 1, e + 5, 40, WOOD[3]);
  b.rect(9, e + 15, 8, 14, CREAM[2]).rect(10, e + 16, 6, 12, DEEP[1], MAT.window + 6).hline(10, e + 16, 6, DEEP[3], MAT.window + 6);
  b.rect(25, e + 5, 45, 40, RAIL[2]);
  for (const [i, x] of [26, 41, 56].entries()) glass(b, x, e + 6, 14, 34, 4 + (i > 1 ? 1 : 0), PALE, 26, e + 6, 16);
  // Boards against the glass, a ladder of plants, a lamp like a moon.
  boardUp(b, 63, e + 40, 30, ramp(coat ? 0xf0b94f : 0x6cb8c0), coat ? 0xd9583f : C.paper, 1);
  b.vline(34, e + 6, 8, RAIL[0]).oval(34, e + 18, 5, 5, 0xfff1c8, MAT.glow).oval(33, e + 17, 2, 2, 0xfffaea, MAT.glow);
  bush(b, 47, e + 40, 5, 9);
  b.rect(24, e + 43, 47, 3, CREAM[2]).hline(24, e + 43, 47, CREAM[4]).hline(24, e + 45, 47, CREAM[1]);
  b.hline(24, e + 34, 47, RAIL[4]).hline(24, e + 35, 47, RAIL[2]);
  for (const x of [24, 39, 54, 69]) b.vline(x, e + 34, 9, RAIL[2]);
  b.rect(0, H - 5, W, 5, r[1]);
  garage(b, 30, 36, WOOD, r, 'ribs', 31);
  entry(b, 9, H - 2, 12, 28, door, CREAM);
  b.hline(7, H - 2, 16, CREAM[4]).hline(7, H - 1, 16, CREAM[1]);
  agave(b, 25, H, 7);
};

/** A barrel of a roof, a balcony, and on the balcony everything that got wet this morning. */
const barrel: Paint = (b, r, door, coat) => {
  const H = b.h;
  const e = 24;
  box(b, r, e);
  for (let x = 0; x < W; x++) {
    const y = 3 + Math.round(19 * ((x + 0.5 - 36) / 36) ** 2);
    b.vline(x, y, e + 6 - y, x < 2 ? r[3] : x > W - 4 ? mix(r[2], r[1], 0.6) : r[2]).vline(x, y, 4, CREAM[2]).rect(x, y, 1, 1, CREAM[4]).rect(x, y + 3, 1, 1, CREAM[1]).rect(x, y + 4, 1, 1, r[1]);
  }
  // A shell over the window.
  for (let j = 0; j < 9; j++) for (let i = -9; i <= 9; i++) {
    const d = Math.hypot(i, 9 - j);
    if (d < 9.4) b.px(36 + i, 14 + j, d > 8.2 ? CREAM[1] : Math.floor((Math.atan2(9 - j, i) / Math.PI) * 9) % 2 ? CREAM[4] : CREAM[2]);
  }
  through(b, 11, 27, 50, 30, 'flat', CREAM, 2, (t) => {
    panes(t, 3, 1, CREAM[2], 6, PALE);
    // Drawn curtains: the washing needs something pale behind it.
    t.rect(0, 0, 50, 30, 0xeadcc8, MAT.window + 6);
    for (let x = 2; x < 50; x += 5) t.vline(x, 0, 30, 0xd2c0b4, MAT.window + 6).vline(x + 1, 0, 30, 0xf8efdc, MAT.window + 6);
  });
  b.rect(4, 58, 64, 3, CREAM[2]).hline(4, 58, 64, CREAM[4]).hline(4, 60, 64, CREAM[1]).hline(4, 61, 64, r[1]);
  for (const x of [8, 60]) b.rect(x, 61, 4, 4, CREAM[1]).vline(x, 61, 4, CREAM[3]);
  // The line hangs between two hooks.
  b.hline(6, 35, 60, RAIL[3]);
  for (const [i, x] of [12, 25, 38].entries()) shirt(b, x, 35, [[0xe8715a, 0x6cb8c0, 0xf0b94f], [0xf0b94f, 0xe8715a, 0x8ccfa8]][coat]![i]!);
  b.rect(52, 36, 11, 15, coat ? 0x4f9fb0 : 0xf0b94f).rect(52, 40, 11, 3, C.paper).rect(52, 46, 11, 2, C.paper).vline(62, 36, 15, mix(coat ? 0x4f9fb0 : 0xf0b94f, C.navy, 0.25));
  balcony(b, 5, 49, 62, 10);
  belt(b, H - 44, CREAM, r);
  garage(b, 6, 38, door, r, 'panes');
  tunnel(b, 51, 15, 36, 'round', r, CREAM, DOORS[(coat + 2) % 5]!);
};

/** Three floors of flats, corner windows, and the neighbourhood's best view: the washing. */
const flats: Paint = (b, r, door, coat) => {
  const H = b.h;
  const e = 18;
  const line = [R.teal, ramp(0xc4553f)][coat]!;
  // On the roof: two posts, a line, a week of shirts.
  for (const x of [6, 62]) b.rect(x, 1, 2, e - 1, WOOD[1]).vline(x, 1, e - 1, WOOD[3]).hline(x - 2, 2, 6, WOOD[2]);
  b.hline(7, 3, 56, CREAM[3]);
  for (const [x, w, h, c] of [[11, 8, 9, 0xe8847a], [21, 10, 11, CREAM[4]], [33, 5, 12, 0x6d92bd], [40, 8, 9, 0xf0cf68], [50, 9, 11, CREAM[4]]] as const) b.rect(x, 4, w, h, c).vline(x + w - 1, 4, h, mix(c, C.navy, 0.2)).hline(x, 4 + h, w - 2, mix(c, C.navy, 0.2));
  box(b, r, e);
  b.rect(0, e, W, 4, CREAM[2]).hline(0, e, W, CREAM[4]).hline(0, e + 3, W, CREAM[1]).hline(0, e + 4, W, r[1]);
  for (const [f, y] of [e + 11, e + 45].entries()) {
    b.rect(0, y - 2, W, 2, line[2]).hline(0, y - 2, W, line[4]).rect(0, y + 21, W, 2, line[2]).hline(0, y + 21, W, line[4]).hline(0, y + 23, W, r[1]);
    // Glass that goes round the corners.
    for (const [i, [x, w]] of ([[0, 23], [49, 23]] as const).entries()) {
      b.rect(x, y, w, 21, CREAM[2]);
      for (let k = 0; k < 2; k++) glass(b, x + (i ? 2 : 0) + k * 11, y + 1, 10, 19, 4 + f * 2 + i, k === i ? DEEP : PALE, x, y + 1, 8);
      if (f === i) shade(b, x + (i ? 2 : 0), y + 1, 21, 7, 0xf0dfb8, 0xc9ab86);
      else curtains(b, x + (i ? 2 : 0), y + 1, 21, 19, C.paper, 0xd9cdc4);
      b.hline(x, y + 13, w, CREAM[2]);
    }
    b.rect(29, y + 1, 14, 18, CREAM[2]).hline(29, y + 1, 14, CREAM[4]);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) b.rect(31 + i * 6, y + 3 + j * 5, 4, 4, i + j === 1 ? 0xffd68c : 0x9cc3cf, MAT.window + 10 + f);
  }
  belt(b, H - 40, CREAM, r);
  garage(b, 4, 20, STEEL_BLUE, r, 'ribs', 30);
  garage(b, 48, 20, STEEL_BLUE, r, 'ribs', 30);
  b.rect(28, H - 34, 16, 34, line[1]).rect(26, H - 37, 20, 4, line[2]).hline(26, H - 37, 20, line[4]).hline(26, H - 34, 20, line[0]);
  entry(b, 31, H - 4, 10, 25, door, CREAM);
  steps(b, 30, H, 12, 2);
};

/** Somebody has painted the sea on it, in case the fog is in. */
const mural: Paint = (b, r, door, coat) => {
  const H = b.h;
  const e = 16;
  // A tank on the roof, for a shower without sand.
  b.oval(58, 5, 8, 3, WOOD[3]).rect(50, 4, 16, 9, WOOD[2]).vline(50, 4, 9, WOOD[4]).rect(63, 4, 3, 9, WOOD[0]).hline(50, 7, 16, RAIL[2]).hline(50, 11, 16, RAIL[2]);
  for (const x of [52, 62]) b.rect(x, 13, 2, 4, WOOD[0]);
  box(b, r, e);
  b.rect(0, e, W, 3, CREAM[2]).hline(0, e, W, CREAM[4]).hline(0, e + 2, W, CREAM[1]).hline(0, e + 3, W, r[1]);
  const [deep, sea, lit] = coat ? [0x3d6a8c, 0x5a93b4, 0x94c4d0] : [0x2f6f80, 0x4b9aa2, 0x8fd0c4];
  // A wave as high as the house, and a sun that has seen it coming.
  b.oval(54, 34, 8, 8, 0xf6c96a).oval(53, 33, 6, 6, 0xfbdc92);
  for (let x = 0; x < W; x++) {
    const swell = 58 - 26 * Math.exp(-(((x - 20) / 15) ** 2)) + 3 * Math.sin(x * 0.16);
    for (let y = Math.round(swell); y < H - 44; y++) {
      const v = y - swell;
      b.px(x, y, v < 2 ? CREAM[4] : (v + x * 0.35) % 9 < 2 ? lit : v > 14 + 6 * Math.sin(x * 0.2) ? deep : sea);
    }
  }
  // Its lip, curling over.
  b.poly([[20, 32], [30, 34], [38, 42], [36, 49], [31, 43], [24, 40]], CREAM[4]).poly([[22, 36], [30, 38], [35, 44], [30, 47], [24, 42]], lit);
  for (const [x, y] of [[41, 41], [44, 45], [39, 50], [46, 40]] as const) b.rect(x, y, 2, 2, CREAM[4]);
  pane(b, 54, 52, 11, 11, 5, CREAM, r, 2, 1, 'none');
  belt(b, H - 44, CREAM, r);
  garage(b, 6, 38, [deep, deep, sea, lit, CREAM[4]], r, 'planks');
  tunnel(b, 51, 15, 36, 'low', r, CREAM, door);
};

/** What the builders sold most of: one hipped roof, one bay, one stair along the side. */
const plain: Paint = (b, r, door, coat) => {
  const H = b.h;
  const e = 30;
  roof(b, [[18, 6], [54, 6], [73, e], [-1, e]], coat === 2 ? SHINGLE : coat === 1 ? TILE : SLATE);
  b.hline(18, 5, 36, CREAM[3]);
  b.rect(27, 14, 18, 13, r[2]).vline(27, 14, 13, r[4]).vline(44, 14, 13, r[1]).poly([[23, 15], [36, 4], [49, 15]], r[3]);
  verge(b, 22, 14, 36, 3, 49, 14, CREAM);
  b.rect(31, 17, 10, 8, CREAM[2]).rect(32, 18, 8, 6, DEEP[1], MAT.window + 8).hline(32, 18, 8, DEEP[3], MAT.window + 8).vline(36, 18, 6, CREAM[2]);
  box(b, r, e);
  b.rect(0, e - 1, W, 4, CREAM[2]).hline(0, e - 1, W, CREAM[4]).hline(0, e + 2, W, CREAM[1]).hline(0, e + 3, W, r[1]);
  through(b, 8, e + 10, 34, 22, 'flat', CREAM, 3, (t) => {
    panes(t, 3, 2, CREAM[1], 6, DEEP);
    if (coat !== 1) curtains(t, 0, 0, 34, 22, C.paper, 0xd9cdc4);
    else blinds(t, 0, 0, 34, 9, 0xf3e6cc, 0xc8b8ac);
  });
  b.rect(6, e + 35, 38, 4, WOOD[2]).hline(6, e + 35, 38, WOOD[4]).hline(6, e + 39, 38, r[1]);
  for (let x = 7; x < 43; x += 3) b.rect(x, e + 32 + (x % 2), 2, 3, GREEN[2]).rect(x, e + 31 + (x % 2), 2, 2, [0xe0564e, 0xf0c04c, 0xe87f9c][(coat + (x % 9 === 0 ? 1 : 0)) % 3]!);
  // Its stair is in the open, with the door at the top of it.
  entry(b, 54, H - 26, 12, 27, door, CREAM);
  b.rect(49, H - 59, 21, 4, CREAM[2]).hline(49, H - 59, 21, CREAM[4]).hline(49, H - 56, 21, CREAM[1]);
  for (let k = 0; k < 9; k++) b.hline(51, H - 26 + k * 3 - 1, 18, CREAM[k % 3 ? 3 : 4]).rect(51, H - 26 + k * 3, 18, 2, CREAM[1]);
  for (const [x, t] of [[48, 3], [68, 2]] as const) b.poly([[x, H - 34], [x + 3, H - 34], [x + 3, H], [x, H]], r[t]!).hline(x, H - 34, 3, CREAM[4]);
  garage(b, 5, 38, coat === 1 ? CREAM : DOORS[(coat + 1) % 5]!, r, 'arch', 31);
  lamp(b, 45, H - 46);
};



export const AVENUES: Readonly<Record<string, House>> = {
  'ob-bungalow': home(74, 42, [P.foam, P.apricot, P.white], bungalow),
  'ob-huts': home(70, 32, [0x8fae7c, 0xb58c6c, 0x9ab0b4], huts),
  'ob-carhouse': home(104, 86, [P.sand, P.white, P.foam], carhouse),
  'ob-stepped': home(96, 50, [P.coral, P.lemon, P.sky], stepped),
  'ob-butterfly': home(98, 78, [P.sky, P.apricot, P.white], butterfly),
  'ob-tent': home(118, 14, [P.sand, P.white, P.apricot], tent),
  'ob-lookout-house': home(132, 82, [0xa88468, 0x8fa6b4, P.foam], lookout),
  'ob-pair': home(110, 86, [P.apricot, P.lilac, P.lemon], pair),
  'ob-normandy': home(134, 82, [P.white, P.coral, P.sand], normandy),
  'ob-cube': home(120, 94, [P.white, P.sand], cube),
  'ob-barrel': home(112, 86, [P.sky, P.coral], barrel),
  'ob-flats': home(130, 112, [P.lemon, P.sky], flats),
  'ob-mural': home(112, 96, [P.white, P.sand], mural),
  'ob-plain': home(112, 82, [P.lilac, P.foam, P.lemon], plain),
};

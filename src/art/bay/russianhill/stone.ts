import { DEEP, GINGER, art, bust, flecks, glass } from '../../BlockArt.ts';
import { MAT, mix } from '../../Bitmap.ts';
import { TINY, paintText } from '../../Font.ts';
import { R, type Ramp } from '../../Palette.ts';
import type { House } from '../Pack.ts';
import {
  COATS, GILT, IRON, LEAF, SLATE, STEP, WHITE, archway, bay, bricks, casement, door, dormer, eavesTiles, flowers, foot, garage, hipTiles, house, masonry, pane2, plaster, porch, railing, roundWindow, shrub, slab, slates, spire, tree, type Coat,
} from './parts.ts';

/** Brick, plaster and glass: the tall ones, the grand ones, and a few that nobody else in the city has. */

const { sage, pink, blue, cream, mint, coral, chalk, rose, dusk, brick, clinker, teal, butter } = COATS;
const RED = 0xe0564e;
const ROSE = 0xe87f9c;
const SNOW = 0xfff0dc;

const BELL = ['...yy...', '..yYyo..', '..yYyo..', '.yYyyoo.', '.yyyyoo.', 'yyyyoooo', '...kk...'] as const;
const BRASS = { y: GILT[2], Y: GILT[4], o: GILT[1], k: 0x5b3c3f };

/** A square tower to live in, one room on every floor, and on top a room that is all view. */
const belvedere = house(48, 172, 128, [cream, coral, sage], (b, c, k) => {
  const H = b.h;
  // The open room under its hat of tiles.
  b.vline(24, 0, 7, IRON[2]).hline(20, 3, 9, IRON[2]).rect(27, 2, 3, 2, GILT[3]).rect(18, 3, 2, 1, GILT[2]);
  hipTiles(b, 2, 6, 44, 12, 15);
  plaster(b, 5, 19, 38, H - 19, c.wall);
  b.hline(5, 19, 38, c.wall[0]).hline(5, 20, 38, c.wall[1]);
  for (const x of [9, 20, 31]) archway(b, x, 25, 8, 17, c.trim, mix(c.wall[1], c.wall[0], 0.6), 1);
  b.rect(3, 42, 42, 4, c.trim[2]).hline(3, 42, 42, c.trim[4]).hline(3, 45, 42, c.trim[1]).hline(5, 46, 38, c.wall[1]);
  for (const x of [11, 23]) b.oval(x, 41, 3, 3, LEAF[2]).px(x, 39, k ? SNOW : ROSE);
  // The lower house comes out left and right of it.
  plaster(b, 0, 62, 48, H - 62, c.wall);
  for (const x of [0, 43]) b.rect(x, 59, 5, 4, c.trim[2]).hline(x, 59, 5, c.trim[4]).hline(x, 62, 5, c.trim[1]).hline(x, 63, 5, c.wall[1]);
  b.vline(5, 62, 38, c.wall[3]).vline(42, 62, 38, c.wall[1]);
  roundWindow(b, 18, 54, 12, 21, 4, c, 'drapes');
  slab(b, 12, 77, 24, WHITE, c.wall[1]);
  railing(b, 13, 69, 22, 8);
  casement(b, 9, 92, 11, 20, 5, c, 'none', k ? 'bare' : 'shade');
  casement(b, 28, 92, 11, 20, 6, c, 'none', 'drapes');
  flowers(b, 25, 114, 18, k ? SNOW : RED);
  foot(b, c);
  archway(b, 27, H - 40, 14, 40, c.trim, c.wall[0]);
  door(b, 28, H - 4, 12, 26, c.door, 2);
  b.hline(33, H - 35, 2, 0xffe2a0, MAT.glow);
  b.hline(26, H - 4, 16, STEP[4]).hline(26, H - 3, 16, STEP[1]).hline(25, H - 2, 18, STEP[4]).hline(25, H - 1, 18, STEP[1]);
  b.rect(7, H - 32, 12, 14, c.trim[2]).rect(8, H - 31, 10, 12, 0x4b617f, MAT.window + 7).hline(8, H - 31, 10, 0x2f3a56, MAT.window + 7);
  for (let x = 8; x < 18; x += 3) b.vline(x, H - 31, 12, IRON[2]);
  spire(b, 13, H, 9, 17);
});

/** Streamlined, with a corner of glass: the captain of the avenue. Its floors go round like wind. */
const moderne = house(72, 146, 128, [mint, chalk, rose], (b, c, k) => {
  const H = b.h;
  const w = c.wall;
  const line = c.accent;
  // The pylon over the door goes up through the roof.
  b.rect(47, 4, 16, H - 4, w[3]).vline(47, 4, H - 4, w[4]).rect(60, 4, 3, H - 4, w[1]).rect(50, 1, 10, 3, c.trim[2]).hline(50, 1, 10, c.trim[4]);
  // Rounded on the left: the light walks round the corner.
  for (let x = 0; x < 47; x++) {
    const tone = x < 2 ? w[2] : x < 9 ? w[4] : x < 14 ? w[3] : w[2];
    b.vline(x, 20 + (x < 5 ? 5 - x : 0) - (x === 1 ? 1 : 0), H - 18, tone);
  }
  b.rect(63, 20, 9, H - 20, w[2]).vline(71, 20, H - 20, w[1]).hline(63, 20, 9, w[4]);
  for (let x = 1; x < 47; x++) b.rect(x, 18 + (x < 5 ? 5 - x : 0), 1, 3, c.trim[x < 40 ? 4 : 2]);
  railing(b, 6, 10, 40, 9);
  for (const [f, y] of [30, 66, 102].entries()) {
    if (f === 2) break;
    b.rect(0, y - 2, 43, 25, c.trim[2]).hline(1, y - 2, 42, c.trim[4]).vline(42, y - 1, 24, c.trim[1]);
    for (const [i, [x, ww]] of ([[0, 9], [10, 10], [21, 10], [32, 9]] as const).entries()) {
      b.rect(x, y, ww, 21, c.sash);
      glass(b, x, y + 1, ww, 6, 4 + f, DEEP, 1, y + 1, 8);
      glass(b, x, y + 8, ww, 12, 4 + f, DEEP, 1, y + 1, 8);
      if (i === 1 + f) b.rect(x, y + 1, ww, 6, 0xeed9b4, MAT.window + 4 + f);
    }
    for (const j of [27, 30, 33]) b.hline(0, y + j - 1, 47, line[2]).hline(0, y + j, 47, w[1]);
  }
  for (let y = 12; y < 92; y += 5) b.rect(52, y, 6, 4, 0x7f9fb6, MAT.window + 8).hline(52, y, 6, 0xacced9, MAT.window + 8);
  b.vline(54, 12, 79, c.trim[2]).vline(51, 12, 79, c.trim[2]).vline(58, 12, 79, c.trim[1]);
  // A canopy like the peak of a cap.
  b.rect(42, H - 40, 28, 3, c.trim[2]).hline(42, H - 40, 28, c.trim[4]).hline(43, H - 37, 27, c.wall[0]).hline(43, H - 38, 27, line[2]);
  b.rect(47, H - 36, 17, 36, w[0]);
  door(b, 49, H - 4, 13, 28, c.door, 2);
  b.rect(46, H - 4, 19, 2, STEP[2]).hline(46, H - 4, 19, STEP[4]).rect(44, H - 2, 23, 2, STEP[2]).hline(44, H - 2, 23, STEP[4]).hline(44, H - 1, 23, STEP[1]);
  b.hline(55, H - 35, 2, 0xffe2a0, MAT.glow);
  garage(b, 7, H - 25, 30, 25, c, 1);
  foot(b, c, 2);
  b.oval(67, 38, 2.6, 2.6, c.trim[2]).oval(67, 38, 1.6, 1.6, 0x5d7b96, MAT.window + 9);
  if (k === 1) shrub(b, 41, H, 4, 10);
});

/** Iron stairs down the front of a brick house. On one landing grows a tomato, on another sleeps whoever wants to be there first. */
const escape = house(72, 156, 152, [brick, clinker, chalk], (b, c, k) => {
  const H = b.h;
  bricks(b, 0, 12, 72, H - 12, c.wall, 11 + k);
  const t = STEP;
  b.rect(0, 2, 72, 6, t[2]).hline(0, 2, 72, t[4]).hline(0, 7, 72, t[1]).rect(0, 8, 72, 4, c.wall[1]);
  for (let x = 3; x < 70; x += 6) b.rect(x, 8, 3, 4, t[2]).vline(x + 2, 8, 4, t[1]);
  b.hline(0, 12, 72, c.wall[0]).rect(26, 0, 20, 3, t[2]).hline(26, 0, 20, t[4]);
  const floors = [21, 55, 89];
  for (const [f, y] of floors.entries()) {
    for (const [i, x] of [6, 25, 38, 57].entries()) {
      const w = i === 0 || i === 3 ? 10 : 9;
      b.rect(x - 1, y - 5, w + 2, 4, c.wall[3]).rect(x + (w >> 1) - 1, y - 5, 3, 4, t[3]);
      pane2(b, x, y, w, 21, 4 + ((f * 4 + i) % 9), WHITE[2]);
      const kind = (f * 3 + i * 2 + k) % 4;
      if (kind === 0) for (let j = 1; j < 9; j++) b.hline(x + 1, y + j, w - 2, j === 8 ? 0xc9a98c : 0xeed9b4, MAT.window + 4 + ((f * 4 + i) % 9));
      if (kind === 1) b.rect(x + 1, y + 1, 2, 18, 0xf3e2c6, MAT.window + 4 + ((f * 4 + i) % 9)).rect(x + w - 3, y + 1, 2, 18, 0xd9bfa8, MAT.window + 4 + ((f * 4 + i) % 9));
      b.rect(x - 2, y + 21, w + 4, 2, t[3]).hline(x - 2, y + 21, w + 4, t[4]).hline(x - 2, y + 23, w + 4, c.wall[1]);
    }
  }
  // Landings and flights, with their shadow on the brick.
  for (const [f, y] of floors.entries()) {
    const l = y + 25;
    b.rect(20, l + 2, 34, 1, c.wall[0]).rect(19, l, 34, 2, IRON[2]).hline(19, l, 34, IRON[4]);
    railing(b, 19, l - 9, 34, 10);
    if (f < 2) for (let j = 0; j < 32; j++) {
      const x = f % 2 ? 45 - Math.round(j * 0.62) : 25 + Math.round(j * 0.62);
      b.rect(x + 2, l + 3 + j, 2, 1, c.wall[1]).rect(x, l + 2 + j, 1, 1, IRON[3]).rect(x + 5, l + 2 + j, 1, 1, IRON[2]);
      if (j % 3 === 1) b.hline(x, l + 2 + j, 6, IRON[4]);
    }
  }
  if (k === 1) art(b, 40, 72, GINGER);
  shrub(b, 25, 45, 3, 4, RED);
  b.rect(22, 43, 6, 3, 0xb5654c);
  // Stone below, with a door for grown-ups.
  masonry(b, 0, H - 34, 72, 34);
  archway(b, 29, H - 30, 14, 30, t, c.wall[0]);
  door(b, 30, H - 4, 12, 25, c.door, 2);
  b.hline(28, H - 4, 16, STEP[4]).hline(28, H - 3, 16, STEP[1]).hline(27, H - 2, 18, STEP[4]).hline(27, H - 1, 18, STEP[1]);
  for (const x of [6, 52]) {
    b.rect(x - 1, H - 27, 16, 17, t[1]).rect(x, H - 26, 14, 15, 0x445876, MAT.window + 14).hline(x, H - 26, 14, 0x36435f, MAT.window + 14);
    for (let i = x + 1; i < x + 14; i += 3) b.vline(i, H - 26, 15, IRON[2]);
    b.hline(x - 1, H - 10, 16, t[4]);
  }
  for (const x of [23, 48]) b.rect(x, H - 24, 2, 3, 0xffe2a0, MAT.glow).hline(x - 1, H - 25, 4, IRON[2]);
});

/** Five storeys, an awning to the kerb, and a ficus on either side of the door: here one says good morning to the porter. */
const grand = house(96, 184, 170, [clinker, cream], (b, c, k) => {
  const H = b.h;
  const t = STEP;
  const wall = k ? c.wall : clinker.wall;
  if (k) plaster(b, 0, 14, 96, H - 14, wall);
  else bricks(b, 0, 14, 96, H - 14, wall, 5);
  // Attic with a stepped crown and urns.
  b.rect(0, 12, 96, 5, t[2]).hline(0, 12, 96, t[4]).hline(0, 16, 96, t[1]).hline(0, 17, 96, wall[1]);
  b.rect(34, 5, 28, 8, t[2]).hline(34, 5, 28, t[4]).vline(34, 5, 8, t[4]).vline(61, 5, 8, t[1]).rect(42, 1, 12, 5, t[2]).hline(42, 1, 12, t[4]).vline(53, 2, 4, t[1]);
  b.oval(48, 9, 3, 3, GILT[2]).px(47, 7, GILT[4]);
  for (const x of [2, 88]) b.rect(x, 9, 6, 3, t[2]).hline(x, 9, 6, t[4]).rect(x + 1, 5, 4, 4, t[3]).vline(x + 4, 5, 4, t[1]).rect(x + 2, 3, 2, 2, t[2]);
  // Corner stones.
  for (let y = 20; y < H - 42; y += 8) for (const x of [1, 90]) b.rect(x, y, (y >> 3) % 2 ? 5 : 4, 5, t[3]).hline(x, y + 5, (y >> 3) % 2 ? 5 : 4, wall[1]);
  for (let f = 0; f < 4; f++) {
    const y = 24 + f * 31;
    for (const [i, x] of [11, 41, 71].entries()) {
      const id = 4 + f * 3 + i;
      if (i === 1) {
        // In the middle a pair of tall windows and an iron balcony.
        for (const q of [40, 49]) casement(b, q, y, 7, 21, id, c, 'none', f % 2 ? 'drapes' : 'bare');
        b.rect(37, y - 5, 22, 3, t[2]).hline(37, y - 5, 22, t[4]).hline(37, y - 3, 22, t[1]);
        slab(b, 35, y + 22, 26, t, wall[1]);
        railing(b, 36, y + 13, 24, 10);
      } else {
        casement(b, x, y, 14, 19, id, c, 'flat', (['drapes', 'bare', 'shade', 'bare', 'drapes'] as const)[(f * 2 + i + k) % 5]);
        b.vline(x + 7, y + 10, 8, c.sash);
      }
    }
  }
  flowers(b, 8, 24 + 31 + 21, 20, RED);
  shrub(b, 40, 24 + 62 + 22, 3, 4, ROSE);
  b.rect(0, H - 40, 96, 4, t[2]).hline(0, H - 40, 96, t[4]).hline(0, H - 37, 96, t[1]);
  masonry(b, 0, H - 36, 96, 36);
  for (const x of [8, 73]) roundWindow(b, x, H - 29, 15, 18, x === 8 ? 17 : 18, c, 'drapes');
  // The awning, seen from the front.
  b.rect(38, H - 28, 20, 28, c.wall[0]);
  door(b, 40, H - 2, 8, 24, c.door, 3);
  door(b, 48, H - 2, 8, 24, c.door, 3);
  const a = [R.teal, R.plum][k]!;
  for (let j = 0; j < 9; j++) b.hline(36 - (j >> 1), H - 37 + j, 24 + (j >> 1) * 2, j === 0 ? a[4] : j < 6 ? a[2] : a[1]);
  for (let x = 32; x < 64; x += 4) b.rect(x, H - 28, 3, 2, a[2]);
  for (const x of [33, 62]) b.vline(x, H - 28, 28, GILT[3]).vline(x + 1, H - 28, 28, GILT[1]);
  b.hline(38, H - 2, 20, STEP[4]).hline(38, H - 1, 20, STEP[1]);
  for (const x of [29, 67]) {
    b.oval(x, H - 14, 4, 5, LEAF[2]).oval(x - 1, H - 16, 2.4, 2.6, LEAF[3]).vline(x, H - 10, 5, R.wood[1]);
    b.rect(x - 3, H - 6, 6, 6, 0xb5654c).hline(x - 3, H - 6, 6, 0xe0a07c).vline(x + 2, H - 5, 5, 0x8a4a48);
  }
});

/** Two houses that keep a garden between them. One sees the morning through the gate. */
const court = house(96, 136, 118, [coral, sage, butter], (b, c, k) => {
  const H = b.h;
  for (const [x, w] of [[0, 34], [62, 34]] as const) {
    plaster(b, x, 14, w, H - 14, c.wall);
    hipTiles(b, x, 4, w, 10, 7);
    b.hline(x, 15, w, c.wall[1]);
    for (const [f, y] of [26, 62].entries()) {
      roundWindow(b, x + 5, y, 10, 21, 4 + f + (x >> 4), c, f ? 'drapes' : 'bare');
      roundWindow(b, x + 19, y, 10, 21, 4 + f + (x >> 4), c, f ? 'bare' : 'shade');
      slab(b, x + 2, y + 23, 30, WHITE, c.wall[1]);
      railing(b, x + 3, y + 14, 28, 10);
    }
    b.rect(x, H - 3, w, 3, mix(c.wall[1], c.wall[0], 0.4));
  }
  garage(b, 5, H - 24, 24, 24, c, 1);
  casement(b, 69, H - 33, 18, 16, 14, c, 'flat', 'drapes');
  flowers(b, 66, H - 16, 24, k === 1 ? SNOW : ROSE);
  // In the court: a palm, a lit window at the back, and a string of lamps.
  b.rect(34, 70, 28, H - 70, mix(c.wall[2], 0xf6cba8, 0.45)).hline(34, 70, 28, c.trim[3]).hline(34, 71, 28, c.trim[1]);
  b.rect(42, 80, 12, 14, c.trim[2]).rect(43, 81, 10, 12, 0x7f9fb6, MAT.window + 15).vline(47, 81, 12, c.trim[2]).hline(43, 86, 10, c.trim[2]);
  b.rect(47, 42, 2, H - 42, R.wood[1]).vline(47, 42, H - 42, R.wood[3]);
  for (const [dx, dy] of [[-13, 5], [-11, -3], [-5, -8], [5, -8], [12, -3], [13, 5]] as const) {
    const n = Math.abs(dx);
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const x = 48 + Math.sign(dx) * i;
      const y = 42 + Math.round(dy * u * (2 - u) + u * u * 5);
      b.rect(x, y, 1, 4 - Math.round(u * 2), dy > 0 ? LEAF[1] : LEAF[2]).rect(x, y, 1, 1, dx < 0 ? LEAF[4] : LEAF[3]);
    }
  }
  b.oval(48, 43, 3, 3, LEAF[1]);
  // Gate in a wall of the same plaster.
  b.rect(32, H - 44, 32, 44, c.wall[3]).hline(32, H - 44, 32, c.trim[4]).hline(32, H - 43, 32, c.trim[2]).hline(32, H - 42, 32, c.wall[1]).vline(63, H - 43, 43, c.wall[1]);
  archway(b, 40, H - 37, 16, 37, c.trim, mix(c.wall[2], 0xf6cba8, 0.55));
  b.rect(40, H - 9, 16, 9, STEP[3]);
  b.oval(43, H - 13, 4, 5, LEAF[2]).oval(53, H - 12, 4, 6, LEAF[1]).oval(53, H - 14, 2, 3, LEAF[3]);
  for (let x = 41; x < 56; x += 3) b.vline(x, H - 30, 30, IRON[2]);
  b.hline(40, H - 17, 16, IRON[2]).hline(40, H - 30, 16, IRON[3]).vline(47, H - 33, 33, IRON[2]);
  for (const x of [35, 59]) b.rect(x, H - 31, 2, 3, 0xffe2a0, MAT.glow).hline(x - 1, H - 32, 4, IRON[2]);
});

/** A villa that came over from Tuscany for its health: a low wing, a terrace, and a tower for looking out. */
const villa = house(96, 140, 62, [butter, pink], (b, c, k) => {
  const H = b.h;
  // The tower.
  hipTiles(b, 4, 2, 34, 12, 12);
  plaster(b, 7, 15, 28, H - 15, c.wall);
  b.hline(7, 15, 28, c.wall[0]).hline(7, 16, 28, c.wall[1]);
  for (const x of [11, 23]) roundWindow(b, x, 24, 8, 17, 0, c, 'bare');
  b.rect(5, 48, 32, 3, c.trim[2]).hline(5, 48, 32, c.trim[4]).hline(5, 50, 32, c.trim[1]).hline(7, 51, 28, c.wall[1]);
  casement(b, 15, 60, 11, 20, 4, c, 'peak', 'drapes');
  slab(b, 9, 84, 23, WHITE, c.wall[1]);
  railing(b, 10, 75, 21, 10);
  // The wing with its roof terrace.
  spire(b, 47, 74, 9, 40);
  spire(b, 88, 74, 8, 32);
  plaster(b, 36, 78, 60, H - 78, c.wall);
  for (let x = 37; x < 95; x += 5) b.rect(x, 68, 3, 8, WHITE[2]).vline(x, 68, 8, WHITE[4]).rect(x + 2, 70, 1, 4, WHITE[1]);
  b.rect(35, 65, 61, 3, WHITE[2]).hline(35, 65, 61, WHITE[4]).hline(35, 67, 61, WHITE[1]).rect(35, 75, 61, 4, WHITE[2]).hline(35, 75, 61, WHITE[4]).hline(35, 78, 61, WHITE[1]).hline(36, 79, 60, c.wall[1]);
  // A table under a parasol, laid for two.
  b.vline(68, 46, 20, IRON[2]).poly([[55, 52], [68, 43], [81, 52]], k ? 0x5f9fa6 : 0xe0564e).poly([[63, 52], [68, 43], [73, 52]], SNOW).hline(55, 52, 26, k ? 0x417a88 : 0x9c4448);
  for (const [i, x] of [42, 60, 78].entries()) roundWindow(b, x, 88, 12, 23, 5 + i, c, (['bare', 'drapes', 'bare'] as const)[i]);
  foot(b, c);
  archway(b, 13, H - 38, 15, 38, c.trim, c.wall[0]);
  door(b, 14, H - 6, 13, 26, c.door, 2);
  for (let j = 0; j < 3; j++) b.hline(12 - j, H - 6 + j * 2, 17 + j * 2, STEP[4]).hline(12 - j, H - 5 + j * 2, 17 + j * 2, STEP[1]);
  b.hline(20, H - 34, 2, 0xffe2a0, MAT.glow);
  masonry(b, 36, H - 10, 60, 10);
  for (const [x, f] of [[41, ROSE], [53, SNOW], [66, -1], [78, ROSE], [90, 0xf0b840]] as const) shrub(b, x, H - 9, 6, 5.5, f);
});

/** The engine house. The horses have gone, the brass is still polished every morning. */
const engine = house(72, 156, 104, [brick, chalk, clinker], (b, c, k) => {
  const H = b.h;
  const t = k ? WHITE : STEP;
  const red: Ramp = [0x6e2e3e, 0xa63f42, 0xd9564a, 0xe67e64, 0xf6b496];
  // The tower where the hoses hang to dry.
  bricks(b, 46, 14, 20, H - 14, c.wall, 21);
  hipTiles(b, 43, 3, 26, 10, 9);
  b.hline(46, 14, 20, c.wall[0]).vline(56, 0, 4, GILT[3]);
  archway(b, 50, 19, 12, 18, t, 0x2b3558, 1);
  b.hline(50, 25, 12, R.wood[1]).art(52, 26, BELL, BRASS);
  b.rect(44, 39, 24, 3, t[2]).hline(44, 39, 24, t[4]).hline(44, 41, 24, t[1]);
  bricks(b, 0, 54, 72, H - 54, c.wall, 22);
  // A stepped front with a plate that says since when.
  b.poly([[4, 56], [4, 50], [12, 50], [12, 44], [34, 44], [34, 50], [42, 50], [42, 56]], c.wall[2]);
  for (const [x, y, w] of [[3, 49, 10], [11, 43, 24], [33, 49, 10]] as const) b.rect(x, y, w, 2, t[2]).hline(x, y, w, t[4]);
  b.rect(0, 55, 72, 4, t[2]).hline(0, 55, 72, t[4]).hline(0, 58, 72, t[1]).hline(0, 59, 72, c.wall[1]);
  b.rect(13, 47, 20, 7, t[3]).hline(13, 47, 20, t[4]);
  paintText(b, 15, 48, '1896', c.wall[0], TINY);
  for (const [i, x] of [6, 20, 34].entries()) roundWindow(b, x, 66, 9, 20, 4 + i, c, (['drapes', 'bare', 'shade'] as const)[i]);
  casement(b, 54, 66, 9, 20, 7, c, 'arch', 'drapes');
  b.rect(0, 92, 72, 11, red[1]).hline(0, 92, 72, red[4]).hline(0, 102, 72, red[0]);
  paintText(b, 18, 95, 'ENGINE CO', 0xffe7b0, TINY);
  // The great red doors, and a lamp of the right colour.
  archway(b, 5, H - 48, 40, 48, t, red[2], 3);
  for (const x of [24, 25]) b.vline(x, H - 47, 47, red[x === 24 ? 0 : 3]);
  for (const x of [8, 27]) {
    for (const dx of [0, 8]) glass(b, x + dx, H - 38, 6, 12, 9, DEEP, x, H - 38, 5);
    b.rect(x, H - 22, 14, 17, red[1]).hline(x, H - 6, 14, red[3]).vline(x + 13, H - 22, 17, red[3]).line(x + 1, H - 7, x + 12, H - 21, red[2]).line(x + 1, H - 21, x + 12, H - 7, red[2]);
  }
  b.rect(22, H - 24, 2, 4, GILT[3]).rect(26, H - 24, 2, 4, GILT[2]);
  door(b, 54, H, 12, 28, c.door, 2);
  b.rect(52, H - 31, 16, 3, t[2]).hline(52, H - 31, 16, t[4]).hline(52, H - 29, 16, t[1]);
  b.rect(50, H - 42, 3, 4, 0xf07a5a, MAT.glow).hline(49, H - 43, 5, IRON[2]);
});

/** Eight walls, because somebody had read that corners make people melancholy. */
const octagon = house(96, 122, 14, [chalk, rose], (b, c) => {
  const H = b.h;
  const w = c.wall;
  const g = H - 12;
  tree(b, 9, g, 9, 58);
  // The lantern on top.
  b.vline(48, 0, 5, GILT[3]).px(47, 2, GILT[4]);
  b.poly([[39, 12], [48, 4], [57, 12]], SLATE[2]).line(39, 11, 47, 4, SLATE[4]);
  b.rect(41, 12, 14, 10, c.trim[2]).vline(41, 12, 10, c.trim[4]).vline(54, 12, 10, c.trim[1]);
  for (const x of [43, 49]) b.rect(x, 14, 4, 7, 0x7f9fb6, MAT.window + 1).hline(x, 14, 4, 0x4d5f7e, MAT.window + 1);
  // Three of its faces: the left one in the sun, the right one not.
  const faces = [[14, 32, 3], [32, 64, 2], [64, 82, 1]] as const;
  for (const [x0, x1, k0] of faces) {
    const tone = SLATE[k0]!;
    for (let x = x0; x < x1; x++) for (let y = 25; y < 46; y++) {
      const inset = Math.round(6 * (1 - ((y - 25) / 21) ** 2));
      if (x < 14 + inset || x >= 82 - inset) continue;
      b.px(x, y, (y - 25) % 4 === 3 ? mix(tone, SLATE[0], 0.35) : tone);
    }
    b.rect(x0, 50, x1 - x0, g - 50, k0 === 3 ? w[3] : k0 === 2 ? w[2] : w[1]);
  }
  b.rect(19, 22, 58, 3, c.trim[2]).hline(19, 22, 58, c.trim[4]).hline(19, 24, 58, c.trim[1]);
  dormer(b, 43, 31, 10, 12, 2, c, 'round', 'drapes');
  b.rect(12, 46, 72, 4, c.trim[2]).hline(12, 46, 72, c.trim[4]).hline(12, 49, 72, c.trim[1]).hline(14, 50, 68, w[1]);
  for (const x of [14, 32, 64, 82]) for (let y = 53; y < g; y += 8) b.rect(x - 2, y, 4, 5, c.trim[x > 60 ? 2 : 3]).vline(x + 1, y, 5, c.trim[1]);
  for (const [f, y] of [58, 84].entries()) {
    b.hline(14, y + 21, 68, c.trim[1]);
    casement(b, 20, y, 7, 17, 4 + f, c, 'none', 'drapes');
    casement(b, 69, y, 7, 17, 6 + f, { ...c, trim: [c.trim[0], c.trim[1], mix(c.trim[1], c.trim[2], 0.5), c.trim[2], c.trim[3]] }, 'none');
    if (!f) for (const x of [37, 51]) casement(b, x, 55, 8, 12, 5, c, 'none', x === 37 ? 'bare' : 'drapes');
  }
  porch(b, 42, g, 12, c, 9);
  // Its garden, behind a white fence.
  for (const [x, f] of [[22, ROSE], [31, SNOW], [66, 0xf0b840], [76, ROSE], [88, SNOW]] as const) shrub(b, x, g + 4, 6, 7, f);
  spire(b, 90, g + 2, 8, 34);
  b.rect(0, H - 4, 96, 4, STEP[2]).hline(0, H - 4, 96, STEP[4]).hline(0, H - 1, 96, STEP[1]);
  for (let x = 1; x < 95; x += 4) if (x < 40 || x > 55) b.rect(x, H - 16, 2, 12, WHITE[3]).rect(x, H - 17, 1, 1, WHITE[4]).vline(x + 1, H - 15, 11, WHITE[1]);
  for (const [x, l] of [[0, 41], [57, 39]] as const) b.hline(x, H - 13, l, WHITE[4]).hline(x, H - 7, l, WHITE[2]);
  b.rect(43, g, 10, 8, STEP[3]).hline(42, g + 3, 12, STEP[1]).hline(41, g + 7, 14, STEP[1]);
});

/** A bow front of brick with white bands, as slim as a cigar. */
const bow = house(48, 160, 146, [brick, dusk, sage], (b, c, k) => {
  const H = b.h;
  if (k) plaster(b, 0, 12, 48, H - 12, c.wall);
  else {
    bricks(b, 0, 12, 48, H - 12, c.wall, 31);
    flecks(b, 7, 12, c.wall, 0, 100, 48, 130);
  }
  foot(b, c);
  // A balustrade against the sky instead of a cornice.
  b.rect(0, 12, 48, 4, c.trim[2]).hline(0, 12, 48, c.trim[4]).hline(0, 15, 48, c.trim[1]).hline(0, 16, 48, c.wall[1]);
  for (let x = 2; x < 46; x += 5) b.rect(x, 5, 3, 7, c.trim[2]).vline(x, 5, 7, c.trim[4]).px(x + 2, 8, c.trim[0]);
  b.rect(0, 2, 48, 3, c.trim[2]).hline(0, 2, 48, c.trim[4]).hline(0, 4, 48, c.trim[1]);
  for (const x of [0, 42]) b.rect(x, 0, 6, 13, c.trim[2]).hline(x, 0, 6, c.trim[4]).vline(x, 0, 13, c.trim[4]).vline(x + 5, 1, 12, c.trim[1]);
  bay(b, c, { x: 5, y: 21, w: 38, floors: 3, h: 34, id: 4, round: true, dress: (['drapes', 'bare', 'shade'] as const).slice(k % 2).concat('bare') });
  porch(b, 28, H - 4, 12, c, 2);
  b.hline(26, H - 4, 16, STEP[4]).hline(26, H - 3, 16, STEP[1]).hline(25, H - 2, 18, STEP[4]).hline(25, H - 1, 18, STEP[1]);
  casement(b, 7, H - 27, 13, 14, 8, c, 'flat', 'drapes');
  flowers(b, 4, H - 12, 19, k === 1 ? 0xf0b840 : RED);
});

/** Tall windows down to the floor, and at every one of them an iron balcony. */
const french = house(48, 142, 112, [chalk, blue, teal], (b, c, k) => {
  const H = b.h;
  const e = 30;
  b.poly([[3, e], [7, 8], [41, 8], [45, e]], SLATE[2]);
  slates(b, 0, 8, 48, e - 8, SLATE[2], SLATE[1], SLATE[3]);
  b.line(3, e, 6, 9, SLATE[4]).rect(6, 6, 36, 2, c.trim[2]).hline(6, 6, 36, c.trim[4]);
  b.rect(34, 0, 7, 10, brick.wall[2]).vline(34, 0, 10, brick.wall[4]).vline(40, 0, 10, brick.wall[1]).hline(33, 0, 9, STEP[3]);
  dormer(b, 18, 15, 11, 13, 0, c, 'peak', 'drapes');
  plaster(b, 0, e, 48, H - e, c.wall);
  foot(b, c);
  b.rect(0, e, 48, 4, c.trim[2]).hline(0, e, 48, c.trim[4]).hline(0, e + 3, 48, c.trim[1]).hline(0, e + 4, 48, c.wall[1]);
  for (const [f, y] of [40, 75].entries()) {
    for (const [i, x] of [7, 29].entries()) {
      casement(b, x, y, 12, 24, 4 + f * 2 + i, c, 'flat', (['drapes', 'bare', 'bare', 'drapes'] as const)[f * 2 + i]);
      b.vline(x + 5, y + 12, 11, c.sash).vline(x + 6, y + 12, 11, c.sash);
      // Shutters, open since April.
      for (const s of [x - 6, x + 14]) if (s > 1 && s < 44) {
        b.rect(s, y, 4, 24, c.accent[2]).vline(s, y, 24, c.accent[4]).vline(s + 3, y, 24, c.accent[1]);
        for (let j = y + 2; j < y + 23; j += 2) b.hline(s + 1, j, 2, c.accent[1]);
      }
    }
    slab(b, 2, y + 26, 44, WHITE, c.wall[1]);
    railing(b, 3, y + 16, 42, 11);
  }
  for (const [x, y, f] of [[10, 65, ROSE], [36, 100, RED], [42, 65, SNOW]] as const) shrub(b, x, y, 3.4, 4, f);
  // Below, a way in for people and a small one for coal.
  b.rect(5, H - 33, 16, 33, c.trim[2]).vline(5, H - 33, 33, c.trim[4]).vline(20, H - 33, 33, c.trim[1]).hline(5, H - 33, 16, c.trim[4]);
  door(b, 7, H - 2, 12, 28, c.door, 2);
  b.hline(6, H - 2, 14, STEP[4]).hline(6, H - 1, 14, STEP[1]);
  casement(b, 28, H - 28, 13, 15, 9, c, 'none', k ? 'bare' : 'shade');
});

/** The school of painting: a cloister, a bell that rings for lunch, and somebody who came early for the light. */
const academy = house(96, 158, 66, [{ ...cream, accent: coral.accent }, { ...pink, door: teal.wall }], (b, c, k) => {
  const H = b.h;
  hipTiles(b, 56, 4, 30, 10, 11);
  b.vline(70, 0, 5, IRON[2]).vline(71, 0, 5, GILT[3]);
  plaster(b, 59, 14, 24, H - 14, c.wall);
  b.hline(59, 14, 24, c.wall[0]).hline(59, 15, 24, c.wall[1]);
  archway(b, 65, 22, 12, 22, c.trim, 0x3b3f60, 1);
  b.rect(65, 30, 12, 1, R.wood[1]).art(67, 31, BELL, BRASS);
  b.rect(57, 48, 28, 3, c.trim[2]).hline(57, 48, 28, c.trim[4]).hline(57, 50, 28, c.trim[1]).hline(59, 51, 24, c.wall[1]);
  for (const y of [58, 78]) b.rect(69, y, 4, 12, c.trim[2]).rect(70, y + 1, 2, 10, 0x4b617f, MAT.window + 3);
  // The long wall and its arches; behind them the court lies in the sun.
  plaster(b, 0, 92, 96, H - 92, c.wall);
  eavesTiles(b, 0, 86, 59, 7);
  eavesTiles(b, 83, 86, 13, 7);
  b.hline(0, 94, 59, c.wall[1]).hline(83, 94, 13, c.wall[1]).vline(59, 86, 20, c.wall[4]).vline(82, 86, 20, c.wall[1]);
  const sun = 0xf3bfa6;
  for (const [i, x] of [6, 25, 44].entries()) {
    archway(b, x, 104, 13, H - 108, c.trim, sun);
    // The far side of the court: a wall in the shade, a hedge, and the sky over both.
    b.rect(x, 124, 13, H - 128, mix(c.wall[1], sun, 0.4)).hline(x, 124, 13, c.trim[3]).rect(x, H - 14, 13, 10, LEAF[1]).hline(x, H - 14, 13, LEAF[3]);
    b.rect(x, 110, 2, H - 114, c.wall[0]).rect(x + 2, H - 6, 11, 2, STEP[3]);
    if (i === 0) tree(b, x + 6, H - 6, 5, 30, 0xf0a040);
    if (i === 2) spire(b, x + 6, H - 6, 8, 30);
  }
  // An easel in the middle arch, and who stands at it.
  bust(b, 34, H - 4, 27, k ? { shirt: 0x558a6a, hair: 0x3a2c3c, style: 'bun', skin: [0xd79a6c, 0xad7352, 0xd07a5a] } : { shirt: 0x44648c, hair: 0xb8b0b4, beard: true, style: 'kerchief', hat: 0xd9564a });
  b.rect(25, H - 28, 5, 13, SNOW).rect(25, H - 22, 5, 7, 0x6189b0).rect(26, H - 25, 2, 2, 0xf0b840).line(26, H - 15, 25, H - 5, R.wood[2]).line(28, H - 15, 30, H - 5, R.wood[1]);
  b.rect(23, H - 4, 17, 4, c.wall[2]);
  b.rect(0, H - 4, 96, 4, STEP[2]).hline(0, H - 4, 96, STEP[4]).hline(0, H - 1, 96, STEP[1]);
  archway(b, 64, H - 38, 14, 34, c.trim, c.wall[0]);
  door(b, 65, H - 4, 12, 27, c.door, 2);
  b.hline(70, H - 34, 2, 0xffe2a0, MAT.glow);
  roundWindow(b, 86, 106, 7, 16, 9, c);
  shrub(b, 89, H - 3, 6, 8, 0xd8558e);
  shrub(b, 59, H - 3, 4, 9);
});

/** Glass from wall to wall and a balcony on every floor: thirty people a year ask what it was before. */
const terrace = house(48, 146, 142, [cedarwood(), dusk, chalk], (b, c, k) => {
  const H = b.h;
  const w = c.wall;
  b.rect(0, 6, 48, H - 6, w[2]);
  for (let x = 3; x < 48; x += 4) b.vline(x, 8, H - 8, mix(w[2], w[1], 0.5)).vline(x + 1, 8, H - 8, mix(w[2], w[3], 0.5));
  b.vline(0, 6, H - 6, w[4]).vline(47, 6, H - 6, w[1]);
  b.rect(0, 2, 48, 4, c.trim[2]).hline(0, 2, 48, c.trim[4]).hline(0, 5, 48, c.trim[1]).hline(0, 6, 48, w[0]);
  for (let f = 0; f < 3; f++) {
    const y = 12 + f * 34;
    b.rect(4, y, 40, 27, c.trim[2]).hline(4, y, 40, w[0]).vline(4, y, 27, c.trim[1]);
    for (const [i, x] of [6, 19, 32].entries()) {
      glass(b, x, y + 2, 11, 24, 4 + f, DEEP, 6, y + 2, 9 + i);
      if ((i + f) % 3 === 0) b.rect(x, y + 2, 4, 24, 0xf3e2c6, MAT.window + 4 + f).vline(x + 3, y + 2, 24, 0xd9bfa8, MAT.window + 4 + f);
    }
    // Something of everybody stands outside.
    if (f === 0) shrub(b, 12, y + 28, 4, 8, k ? ROSE : 0xf0b840);
    if (f === 1) {
      shrub(b, 39, y + 28, 4, 7, k ? 0xf0b840 : ROSE);
      bust(b, 14, y + 27, 19, k ? { shirt: 0xe0b45a, hair: 0x4a3340, style: 'long' } : { shirt: 0x6189b0, hair: 0x9a5a3a, beard: true, skin: [0xd79a6c, 0xad7352, 0xd07a5a] });
    }
    if (f === 2) spire(b, 35, y + 27, 7, 15);
    // The balcony: a slab, a sheet of glass, a rail.
    b.rect(2, y + 27, 44, 3, c.trim[2]).hline(2, y + 27, 44, c.trim[4]).hline(2, y + 29, 44, c.trim[1]).rect(2, y + 30, 44, 2, w[0]);
    for (const x of [2, 16, 30, 44]) b.rect(x, y + 17, 2, 10, IRON[3]);
    b.hline(2, y + 16, 44, IRON[4]).hline(2, y + 17, 44, IRON[2]);
    for (const x of [6, 21, 36]) b.line(x, y + 25, x + 5, y + 20, 0xacced9);
  }
  b.rect(0, H - 34, 48, 34, STEP[1]).hline(0, H - 34, 48, w[0]).vline(0, H - 33, 33, STEP[3]).vline(47, H - 33, 33, STEP[0]);
  door(b, 5, H - 2, 12, 28, c.door, 2);
  b.hline(3, H - 2, 16, STEP[4]).hline(3, H - 1, 16, STEP[0]);
  b.rect(22, H - 26, 22, 26, IRON[1]).hline(22, H - 26, 22, IRON[0]);
  for (let y = H - 23; y < H - 1; y += 4) b.rect(23, y, 20, 3, y > H - 8 ? w[1] : w[2]).hline(23, y, 20, w[3]);
  b.hline(10, H - 32, 2, 0xffe2a0, MAT.glow);
});

/** Oiled wood with white slabs, for the newest house of the street. */
function cedarwood(): Coat {
  return { ...COATS.cedar, trim: WHITE };
}

export const STONE: Readonly<Record<string, House>> = {
  'rh-belvedere': belvedere, 'rh-moderne': moderne, 'rh-escape': escape, 'rh-grand': grand, 'rh-court': court, 'rh-villa': villa, 'rh-engine': { ...engine, shops: engine.walls.map(() => 'ENGINE CO') },
  'rh-octagon': octagon, 'rh-bow': bow, 'rh-french': french, 'rh-academy': academy, 'rh-terrace': terrace,
};


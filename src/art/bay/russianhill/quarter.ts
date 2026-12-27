import { DEEP, PALE, bust, curtains, glass, label, spines } from '../../BlockArt.ts';
import { MAT, mix, type Bitmap } from '../../Bitmap.ts';
import { R, type Ramp } from '../../Palette.ts';
import type { House } from '../Pack.ts';
import {
  COATS, GILT, IRON, LEAF, PINE, SLATE, STEP, TILE, WHITE, archway, boards, box, bricks, casement, cornice, door, flowers, garage, house, masonry, pane2, plaster, railing, roundWindow, shrub, slab, slates, slope, spire, tree, verge,
} from './parts.ts';

/** What a quarter needs besides its houses to live in: a place to read, one to dream, a shed for the cable cars, and an oak for the children. */

const { butter, sage, pink, blue, lavender, cream, mint, coral, chalk, rose, dusk, cedar, brick, clinker, teal } = COATS;
const RED = 0xe0564e;
const ROSE = 0xe87f9c;
const SNOW = 0xfff0dc;
const GOLD = 0xf0b840;
const WISTERIA = 0xb79ad8;
const TANNED = [0xd79a6c, 0xad7352, 0xd07a5a] as const;
const BROWN = [0xa8704f, 0x7f4f3e, 0xb0604c] as const;

const lantern = (b: Bitmap, x: number, y: number): void => {
  b.rect(x - 1, y, 4, 5, IRON[2]).hline(x, y - 1, 2, IRON[2]).rect(x, y + 1, 2, 3, 0xffe2a0, MAT.glow);
};

/** An oak that was here first. Somebody has built in it, and the key hangs far too low to be a secret. */
const oak = house(48, 116, 34, [cedar, chalk, sage], (b, c, k) => {
  const H = b.h;
  const wall = H - 34;
  const bark2: Ramp = [0x4a3a44, 0x6b4f4c, 0x8c6a58, 0xa98468, 0xc9a684];
  // The trunk divides under the floor of the house.
  for (let y = 52; y < wall; y++) {
    const half = 4 + Math.max(0, (y - 72) * 0.22);
    for (let x = Math.round(24 - half); x < Math.round(24 + half); x++) b.px(x, y, x < 24 - half * 0.4 ? bark2[3] : x < 24 + half * 0.4 ? bark2[2] : bark2[1]);
  }
  for (const d of [0, 1, 2]) b.line(22 + d, 64, 10 + d, 42, bark2[3 - d]!).line(25 + d, 62, 38 + d, 36, bark2[3 - d]!);
  for (const [x, y, r, t] of [[9, 34, 10, 1], [38, 36, 10, 1], [24, 16, 15, 1], [12, 22, 11, 2], [36, 24, 11, 2], [22, 12, 12, 2], [8, 28, 6, 3], [19, 8, 7, 3], [33, 17, 6, 3]] as const) b.oval(x, y, r, r * 0.8, LEAF[t]);
  for (let i = 0; i < 44; i++) {
    const [x, y] = [2 + ((i * 19) % 44), 5 + ((i * 11) % 36)];
    if (b.get(x, y) === LEAF[1] || b.get(x, y) === LEAF[2] || b.get(x, y) === LEAF[3]) if (b.mat(x + 1, y) !== 0) b.hline(x, y, 2, i % 3 ? LEAF[4] : LEAF[1]);
  }
  // Boards from three different fences.
  b.rect(9, 54, 32, 3, R.wood[2]).hline(9, 54, 32, R.wood[4]).hline(9, 56, 32, R.wood[0]);
  boards(b, 13, 34, 22, 20, c.wall);
  b.vline(13, 34, 20, c.wall[4]).vline(34, 34, 20, c.wall[1]);
  b.poly([[9, 35], [22, 24], [38, 35]], [coral, dusk, clinker][k]!.wall[2]).line(9, 34, 21, 24, WHITE[4]).line(22, 24, 38, 34, WHITE[2]).hline(10, 35, 28, c.wall[0]);
  b.rect(16, 39, 7, 7, WHITE[2]).rect(17, 40, 5, 5, 0xffd68c, MAT.window + 1).vline(19, 40, 5, WHITE[2]).hline(17, 42, 5, WHITE[2]);
  b.rect(26, 40, 6, 14, R.wood[1]).vline(26, 40, 14, R.wood[3]).hline(26, 40, 6, R.wood[3]);
  // A flag, a rope ladder, a swing.
  b.vline(38, 26, 9, IRON[1]).poly([[39, 26], [46, 28.5], [39, 31]], [GOLD, RED, ROSE][k]!);
  for (const x of [33, 37]) b.vline(x, 57, wall - 60, 0xd8c49a);
  for (let y = 60; y < wall - 4; y += 4) b.hline(33, y, 5, R.wood[3]);
  b.vline(8, 44, 22, 0xd8c49a).vline(14, 48, 18, 0xd8c49a).rect(7, 66, 9, 2, R.wood[3]).hline(7, 66, 9, R.wood[4]);
  // The wall at the street with a green gate in it.
  if (k === 1) bricks(b, 0, wall, 48, 34, brick.wall, 81);
  else masonry(b, 0, wall, 48, 34);
  b.rect(0, wall - 2, 48, 3, STEP[3]).hline(0, wall - 2, 48, STEP[4]).hline(0, wall + 1, 48, STEP[0]);
  shrub(b, 6, wall - 2, 6, 6, ROSE);
  shrub(b, 43, wall - 2, 5, 7, SNOW);
  archway(b, 18, H - 30, 13, 30, WHITE, PINE[2]);
  for (let x = 20; x < 31; x += 3) b.vline(x, H - 26, 26, PINE[1]);
  b.hline(18, H - 20, 13, PINE[3]).hline(18, H - 8, 13, PINE[3]).rect(28, H - 15, 2, 2, GILT[4]);
  shrub(b, 6, H, 6, 8, k === 2 ? GOLD : -1);
  lantern(b, 37, H - 24);
  b.rect(37, H - 13, 7, 6, [RED, 0x4f7fb0, GOLD][k]!).hline(37, H - 13, 7, SNOW).hline(38, H - 11, 5, IRON[1]);
});

/** Green parrots live on this hill, and nobody knows whose they were. They like this balcony best. */
const parrots = house(48, 134, 118, [rose, cream, dusk], (b, c, k) => {
  const H = b.h;
  plaster(b, 0, 18, 48, H - 18, c.wall);
  // A gable like a wave, with a niche for a bell.
  for (let x = 0; x < 48; x++) {
    const u = Math.abs(x - 23.5) / 24;
    const y = Math.round(u < 0.38 ? 3 + 5 * (u / 0.38) ** 2 : u < 0.72 ? 8 + 9 * Math.sin(((u - 0.38) / 0.34) * Math.PI * 0.5) : 17);
    b.vline(x, y, 19 - y, c.wall[2]).vline(x, y, 3, WHITE[2]).rect(x, y, 1, 1, WHITE[4]).rect(x, y + 3, 1, 1, c.wall[1]);
  }
  archway(b, 20, 11, 8, 13, WHITE, mix(c.wall[0], IRON[2], 0.6), 1);
  b.art(21, 14, ['..yy..', '.yYyo.', '.yyoo.', 'yyyooo', '..kk..'], { y: GILT[2], Y: GILT[4], o: GILT[1], k: 0x5b3c3f });
  // One tall window, one deep balcony.
  roundWindow(b, 15, 36, 18, 34, 1, c, 'drapes');
  b.rect(12, 70, 24, 2, c.wall[1]);
  slab(b, 6, 69, 36, c.trim, c.wall[0]);
  railing(b, 7, 58, 34, 12);
  const bird = (x: number, y: number, flip: boolean): void => {
    const rows = ['.rr..', 'yrkg.', '.ggG.', '.gGGd', '..GGd', '...dd', '....d'];
    b.art(x, y, flip ? rows.map((r) => [...r].reverse().join('')) : rows, { r: 0xd9483f, y: 0xf3dcae, k: IRON[0], g: 0x86c35a, G: 0x5a9e4c, d: 0x3f7a56 });
  };
  // Three coats, three different meetings.
  for (const [x, f] of ([[[9, 0], [15, 0], [33, 1]], [[12, 0], [30, 1], [35, 1]], [[8, 0], [27, 0], [33, 1]]] as const)[k]!) bird(x, 52, f === 1);
  b.rect(20, 55, 8, 3, STEP[2]).hline(20, 55, 8, STEP[4]).hline(21, 54, 6, GOLD);
  for (const x of [4, 37]) {
    b.rect(x, 82, 7, 14, WHITE[2]).rect(x + 1, 83, 5, 12, DEEP[1], MAT.window + 2).hline(x + 1, 83, 5, DEEP[3], MAT.window + 2).vline(x + 3, 83, 12, WHITE[1]);
  }
  casement(b, 17, 82, 14, 14, 3, c, 'none', 'shade');
  b.rect(0, H - 34, 48, 3, c.trim[2]).hline(0, H - 34, 48, c.trim[4]).hline(0, H - 32, 48, c.trim[1]).hline(0, H - 31, 48, c.wall[1]);
  garage(b, 4, H - 25, 22, 25, c, 4);
  archway(b, 33, H - 29, 11, 29, c.trim, c.wall[0]);
  door(b, 33, H - 2, 11, 23, c.door, 5);
  b.hline(32, H - 2, 13, STEP[4]).hline(32, H - 1, 13, STEP[1]);
  lantern(b, 29, H - 27);
});

/** Six storeys on a lot for two. The lift takes one person and a violin. */
const needle = house(48, 188, 168, [clinker, chalk, sage], (b, c, k) => {
  const H = b.h;
  // On the roof a cabin, two trees and a tank.
  tree(b, 9, 20, 6, 17);
  spire(b, 40, 20, 6, 17);
  b.rect(18, 7, 16, 13, WHITE[2]).vline(18, 7, 13, WHITE[4]).vline(33, 7, 13, WHITE[1]).rect(16, 5, 20, 3, SLATE[2]).hline(16, 5, 20, SLATE[4]);
  glass(b, 20, 10, 12, 8, 0, PALE, 20, 10, 8);
  b.vline(26, 10, 8, WHITE[2]);
  bricks(b, 2, 20, 44, H - 20, c.wall, 91 + k);
  // The top floor stands under one wide arch.
  b.rect(0, 19, 48, 4, STEP[2]).hline(0, 19, 48, STEP[4]).hline(0, 22, 48, STEP[1]).hline(2, 23, 44, c.wall[1]);
  for (let x = 3; x < 46; x += 5) b.rect(x, 24, 3, 3, STEP[2]).vline(x + 2, 24, 3, STEP[1]);
  archway(b, 10, 32, 28, 26, STEP, 0x3a4766, 2);
  for (let y = 32; y < 58; y++) for (let x = 10; x < 38; x++) if (b.get(x, y) === 0x3a4766) {
    const d = (x + y) % 26;
    b.px(x, y, d < 6 ? DEEP[2] : d === 8 ? DEEP[3] : DEEP[1], MAT.window + 1);
  }
  for (const x of [18, 28]) b.vline(x, 33, 25, c.sash).vline(x + 1, 33, 25, c.trim[1]);
  b.hline(10, 42, 28, c.trim[2]).hline(10, 43, 28, c.trim[1]);
  curtains(b, 10, 44, 8, 14, 0xf3e2c6, 0xd9bfa8);
  slab(b, 8, 58, 32, STEP, c.wall[0]);
  railing(b, 8, 51, 32, 8);
  for (let f = 0; f < 3; f++) {
    const y = 70 + f * 28;
    casement(b, 8, y, 12, 17, 2 + f, c, 'none', (['drapes', 'bare', 'shade'] as const)[(f + k) % 3]);
    casement(b, 28, y, 12, 17, 5 + f, c, 'none', (['shade', 'drapes', 'bare'] as const)[(f + k) % 3]);
    b.rect(2, y - 7, 44, 2, STEP[2]).hline(2, y - 7, 44, STEP[4]).hline(2, y - 5, 44, c.wall[1]);
    if (f === 1) flowers(b, 5, y + 18, 18, [RED, GOLD, ROSE][k]!);
    if (f === 2) flowers(b, 25, y + 18, 18, [SNOW, ROSE, GOLD][k]!);
  }
  masonry(b, 0, H - 36, 48, 36);
  archway(b, 6, H - 28, 14, 28, WHITE, c.wall[0]);
  door(b, 6, H - 3, 14, 24, c.door, 8);
  b.hline(5, H - 3, 16, STEP[4]).hline(5, H - 2, 16, STEP[2]).hline(5, H - 1, 16, STEP[1]);
  pane2(b, 28, H - 27, 13, 15, 9, c.sash);
  railing(b, 27, H - 20, 15, 9);
  lantern(b, 23, H - 25);
  shrub(b, 34, H, 6, 7, ROSE);
});

/** Blue glazed tiles, a door like a keyhole, and in the court behind it a fountain one can hear at night. */
const keyhole = house(48, 112, 96, [chalk, coral, butter], (b, c, k) => {
  const H = b.h;
  plaster(b, 0, 14, 48, H - 14, c.wall);
  // Battlements in steps.
  for (const x of [0, 14, 28, 42]) {
    const w = x === 42 ? 6 : 8;
    b.rect(x, 9, w, 6, c.wall[2]).rect(x + 2, 5, w - (x === 42 ? 2 : 4), 5, c.wall[2]).hline(x + 2, 5, w - (x === 42 ? 2 : 4), WHITE[4]).hline(x, 9, 2, WHITE[4]).vline(x, 9, 6, c.wall[4]).vline(x + w - 1, 9, 6, c.wall[1]);
  }
  b.rect(0, 15, 48, 2, WHITE[2]).hline(0, 15, 48, WHITE[4]).hline(0, 17, 48, c.wall[1]);
  const tile = [0x3f7f9c, 0x3a6f74, 0x3f6ea0][k]!;
  const band = (y: number): void => {
    b.rect(0, y, 48, 6, tile).hline(0, y, 48, mix(tile, SNOW, 0.6)).hline(0, y + 5, 48, mix(tile, IRON[0], 0.4));
    for (let x = 1; x < 46; x += 6) b.art(x, y + 1, ['.w.w.', 'w.y.w', '.w.w.'], { w: 0xf3ead2, y: GOLD });
  };
  band(20);
  // Three slim windows, each a small keyhole.
  for (const x of [6, 20, 34]) {
    b.oval(x + 4, 38, 6, 6, WHITE[2]).ring(x + 4, 38, 6, 1, WHITE[4]).rect(x - 1, 41, 10, 18, WHITE[2]).vline(x - 1, 41, 18, WHITE[4]).vline(x + 8, 41, 18, WHITE[1]);
    b.oval(x + 4, 38, 4.4, 4.4, DEEP[1], MAT.window + (x >> 4)).rect(x + 1, 41, 6, 17, DEEP[1], MAT.window + (x >> 4)).line(x + 1, 44, x + 6, 39, DEEP[3], MAT.window + (x >> 4)).vline(x + 4, 34, 24, c.sash).hline(x + 1, 48, 6, c.sash);
    b.rect(x - 2, 59, 12, 2, WHITE[3]).hline(x - 2, 61, 12, c.wall[1]);
  }
  band(66);
  // The way in.
  b.oval(24, H - 25, 12, 12, WHITE[2]).ring(24, H - 25, 12, 1, WHITE[4]).rect(14, H - 20, 20, 20, WHITE[2]).vline(14, H - 18, 18, WHITE[4]).vline(33, H - 18, 18, WHITE[1]);
  b.oval(24, H - 25, 9, 9, 0x9fb9a6).rect(17, H - 20, 14, 20, 0x9fb9a6);
  b.rect(17, H - 26, 14, 12, 0xf3d9b0).rect(15, H - 14, 1, 1, WHITE[1]).rect(17, H - 14, 14, 3, LEAF[1]).rect(17, H - 11, 14, 11, STEP[2]);
  for (let y = H - 9; y < H; y += 4) b.hline(17, y, 14, STEP[1]);
  b.oval(20, H - 28, 4, 4, LEAF[2]).oval(28, H - 30, 4, 4, LEAF[1]).oval(27, H - 31, 2.5, 2, LEAF[3]);
  b.vline(24, H - 22, 8, 0xd8eef0).line(22, H - 17, 23, H - 21, 0xd8eef0).line(25, H - 21, 26, H - 17, 0xd8eef0).rect(20, H - 14, 9, 2, STEP[4]).rect(23, H - 12, 3, 5, STEP[3]).rect(20, H - 7, 9, 2, STEP[4]).hline(20, H - 5, 9, STEP[1]);
  for (const x of [5, 43]) {
    b.rect(x - 3, H - 9, 7, 9, tile).hline(x - 3, H - 9, 7, mix(tile, SNOW, 0.6)).vline(x + 3, H - 8, 8, mix(tile, IRON[0], 0.4));
    spire(b, x, H - 9, 7, 22);
  }
  lantern(b, 9, H - 36);
  lantern(b, 38, H - 36);
});

/** Three boxes that nobody has pushed straight. The architect lives in the middle one. */
const boxes = house(72, 138, 126, [chalk, cedar, dusk], (b, c, k) => {
  const H = b.h;
  const wood = k === 1 ? chalk.wall : cedar.wall;
  const tier = (x: number, y: number, w: number, h: number, r: Ramp, slats: boolean): void => {
    b.rect(x, y, w, h, r[2]);
    if (slats) for (let i = 3; i < w; i += 4) b.vline(x + i, y, h, r[1]).vline(x + i + 1, y, h, r[3]);
    b.rect(x, y, w, 3, WHITE[2]).hline(x, y, w, WHITE[4]).hline(x, y + 2, w, WHITE[1]).vline(x, y, h, r[4]).vline(x + w - 1, y + 1, h - 1, r[1]).rect(x, y + h - 2, w, 2, r[1]);
  };
  // Top: glass towards the bridge, a tree beside it.
  tree(b, 61, 40, 9, 30);
  tier(4, 4, 44, 36, c.wall, false);
  glass(b, 8, 10, 36, 25, 1, PALE, 8, 10, 15);
  for (const x of [19, 32]) b.vline(x, 10, 25, WHITE[2]);
  bust(b, 14, 35, 17, [{ shirt: 0x558a6a, hair: 0xb8b0b4, beard: true, glasses: true }, { shirt: 0x3f5889, hair: 0x3a2c3c, style: 'bun' as const, skin: BROWN }, { shirt: 0xe0b45a, hair: 0x9a5a3a, style: 'long' as const }][k]!);
  b.vline(26, 10, 5, IRON[1]).rect(23, 15, 7, 2, IRON[2]).hline(24, 17, 5, 0xffe2a0, MAT.glow);
  // Middle: wood, pushed out to the right.
  tier(12, 40, 60, 38, wood, true);
  b.shade(12, 43, 60, 2, 0.84);
  b.rect(18, 48, 20, 22, WHITE[2]).hline(18, 48, 20, WHITE[4]);
  glass(b, 20, 50, 16, 18, 2, DEEP, 20, 50, 12);
  curtains(b, 20, 50, 16, 18, 0xf3e2c6, 0xd9bfa8);
  b.rect(46, 48, 22, 10, WHITE[2]).hline(46, 48, 22, WHITE[4]);
  glass(b, 48, 50, 18, 6, 3, DEEP, 48, 50, 9);
  railing(b, 48, 31, 24, 10);
  shrub(b, 52, 40, 4, 5, ROSE);
  // Bottom: back to the left, and under the overhang a dry place for a bicycle.
  tier(0, 78, 58, H - 78, c.wall, false);
  b.shade(0, 81, 58, 2, 0.84);
  b.rect(58, 78, 14, H - 78, mix(c.wall[1], c.wall[0], 0.5)).rect(58, 78, 14, 3, c.wall[0]).rect(68, 80, 3, H - 80, WHITE[2]).vline(68, 80, H - 80, WHITE[4]).vline(70, 80, H - 80, WHITE[1]);
  b.rect(4, 87, 50, 9, WHITE[2]).hline(4, 87, 50, WHITE[4]);
  glass(b, 6, 89, 46, 5, 4, DEEP, 6, 89, 13);
  garage(b, 5, H - 28, 28, 28, { ...c, accent: [teal, sage, butter][k]!.accent }, 5);
  door(b, 40, H - 2, 13, 27, c.door, 6);
  b.hline(38, H - 2, 17, STEP[4]).hline(38, H - 1, 17, STEP[1]);
  shrub(b, 63, H, 5, 9);
  b.rect(38, H - 32, 17, 2, WHITE[3]).hline(38, H - 30, 17, c.wall[1]);
});

/** For three weeks in spring nobody sees the house, only the wisteria. */
const wisteria = house(72, 88, 52, [sage, cream, blue], (b, c, k) => {
  const H = b.h;
  const e = 32;
  box(b, 3, e, 66, H - e, c);
  slope(b, [[0, e], [22, 10], [72, 10], [72, e]], k === 1 ? TILE : SLATE);
  b.poly([[0, e], [22, 10], [44, e]], c.accent[2]);
  slates(b, 0, 10, 44, e - 10, c.accent[2], c.accent[1], c.accent[3]);
  verge(b, 0, e - 1, 22, 8, 44, e - 1, c.trim);
  b.hline(24, 9, 48, c.trim[4]).hline(24, 10, 48, c.trim[1]);
  b.rect(54, 1, 9, 16, brick.wall[2]).vline(54, 1, 16, brick.wall[4]).vline(62, 1, 16, brick.wall[1]).rect(52, 0, 13, 3, STEP[2]).hline(52, 0, 13, STEP[4]);
  b.rect(17, 19, 11, 9, c.trim[2]).rect(18, 20, 9, 7, DEEP[1], MAT.window + 1).hline(18, 20, 9, DEEP[3], MAT.window + 1).vline(22, 20, 7, c.trim[2]);
  // A veranda on four posts, right across the front.
  b.rect(6, 46, 60, H - 55, mix(c.wall[1], c.wall[2], 0.5)).rect(6, 46, 60, 3, c.wall[0]);
  casement(b, 12, 53, 14, 17, 2, c, 'none', 'drapes');
  casement(b, 49, 53, 12, 17, 3, c, 'none', 'shade');
  door(b, 32, H - 8, 12, 27, c.door, 4);
  // A rocking chair that still moves a little.
  b.rect(0, H - 9, 72, 9, c.wall[1]).rect(0, H - 9, 72, 3, STEP[2]).hline(0, H - 9, 72, STEP[4]);
  for (let x = 2; x < 72; x += 5) b.rect(x, H - 6, 3, 6, c.wall[0]);
  for (const x of [3, 27, 45, 66]) b.rect(x, 42, 3, H - 51, c.trim[2]).vline(x, 42, H - 51, c.trim[4]).vline(x + 2, 42, H - 51, c.trim[1]);
  for (const [x, w] of [[6, 21], [48, 18]] as const) {
    for (let i = 1; i < w; i += 3) b.vline(x + i, H - 17, 8, c.trim[2]);
    b.hline(x, H - 18, w, c.trim[4]).hline(x, H - 17, w, c.trim[1]);
  }
  for (let j = 0; j < 4; j++) b.hline(29 - j, H - 8 + j * 2, 17 + j * 2, STEP[4]).hline(29 - j, H - 7 + j * 2, 17 + j * 2, STEP[1]);
  // The roof of the veranda is made of flowers.
  b.rect(0, 40, 72, 3, c.trim[2]).hline(0, 40, 72, c.trim[4]).hline(0, 42, 72, c.trim[1]);
  const bloom = [WISTERIA, 0xe58fb0, SNOW][k]!;
  for (let x = 0; x < 72; x += 5) {
    b.oval(x + 2, 37 + ((x * 3) % 3), 4.4, 3.4, LEAF[1]).oval(x + 1, 36 + ((x * 3) % 3), 3, 2, LEAF[x % 2 ? 2 : 3]);
    const n = 6 + ((x * 7) % 8);
    for (let j = 0; j < n; j++) {
      const w = j < n * 0.5 ? 4 : j < n * 0.8 ? 3 : 1;
      b.hline(x + 1 + ((4 - w) >> 1), 40 + j, w, (j + x) % 3 ? bloom : mix(bloom, SNOW, 0.5)).rect(x + 1 + ((4 - w) >> 1) + w - 1, 40 + j, 1, 1, mix(bloom, IRON[2], 0.25));
    }
  }
  shrub(b, 8, H, 6, 7, k === 2 ? ROSE : SNOW);
  shrub(b, 62, H, 7, 8);
});

/** Iron lace on two floors. Whoever built it had been in New Orleans and could not forget it. */
const lace = house(72, 128, 116, [coral, mint, lavender], (b, c, k) => {
  const H = b.h;
  const iron = k === 1 ? WHITE : IRON;
  box(b, 3, 12, 66, H - 12, c);
  cornice(b, 0, 6, 72, 13, c, 8);
  b.poly([[24, 6], [36, 0], [48, 6]], c.trim[2]).line(24, 5, 35, 0, c.trim[4]).line(36, 0, 48, 5, c.trim[2]);
  for (const [f, y] of [24, 63].entries()) {
    // French windows with shutters, deep in the shade of the gallery.
    for (const [i, x] of [10, 31, 52].entries()) {
      b.rect(x - 1, y + 5, 12, 27, c.trim[2]);
      glass(b, x + 1, y + 7, 8, 24, 1 + f * 3 + i, DEEP, x + 1, y + 7, 9);
      b.vline(x + 5, y + 7, 24, c.sash).hline(x + 1, y + 18, 8, c.sash);
      if ((i + f + k) % 3 === 0) curtains(b, x + 1, y + 7, 8, 24, 0xf3e2c6, 0xd9bfa8);
      for (const s of [x - 5, x + 11]) b.rect(s, y + 6, 4, 25, c.accent[2]).vline(s, y + 6, 25, c.accent[3]).hline(s, y + 13, 4, c.accent[0]).hline(s, y + 22, 4, c.accent[0]);
    }
    b.shade(3, y, 66, 5, 0.78);
    // Lace along the top, lace along the rail, posts as thin as a pencil.
    for (let x = 1; x < 71; x++) {
      const u = Math.abs(((x - 1) % 23.3) - 11.6) / 11.6;
      const h = 2 + Math.round(4 * u * u);
      for (let j = 0; j < h; j++) if ((x + j) % 2 === 0 || j === 0) b.px(x, y + 1 + j, iron[2]);
    }
    for (const x of [0, 23, 47, 70]) b.rect(x, y, 2, 35, iron[2]).vline(x, y, 35, iron[4]);
    b.rect(0, y + 34, 72, 3, STEP[2]).hline(0, y + 34, 72, STEP[4]).hline(0, y + 36, 72, STEP[1]).hline(3, y + 37, 66, c.wall[0]);
    b.hline(0, y + 24, 72, iron[3]).hline(0, y + 32, 72, iron[2]);
    for (let x = 1; x < 71; x += 5) b.art(x, y + 25, ['i.i.i', '.i.i.', 'i.i.i', 'i.i.i', '.i.i.', 'i.i.i', '..i..'], { i: iron[2] });
  }
  for (const [x, y, f] of [[8, 58, ROSE], [62, 58, GOLD], [36, 97, SNOW]] as const) shrub(b, x, y, 4, 5, f);
  garage(b, 6, H - 24, 26, 24, c, 7);
  archway(b, 42, H - 26, 20, 26, c.trim, c.wall[0]);
  door(b, 46, H - 2, 12, 22, c.door, 8);
  b.hline(41, H - 2, 22, STEP[4]).hline(41, H - 1, 22, STEP[1]);
  lantern(b, 36, H - 23);
});

/** Two very small houses and between them a gate. Behind the gate, eight more. */
const mews = house(72, 88, 52, [pink, dusk, butter], (b, c, k) => {
  const H = b.h;
  const other = [sage, cream, rose][k]!;
  spire(b, 32, H - 26, 7, 40);
  spire(b, 40, H - 26, 7, 48);
  for (const [x, w, d] of [[0, 28, c], [44, 28, other]] as const) {
    boards(b, x, 34, w, H - 34, d.wall);
    b.vline(x, 34, H - 34, d.wall[4]).vline(x + w - 1, 34, H - 34, d.wall[1]);
    if (x === 0) {
      b.poly([[0, 35], [14, 13], [28, 35]], d.wall[2]);
      slates(b, 0, 13, 28, 22, d.wall[2], mix(d.wall[2], d.wall[1], 0.6), d.wall[3]);
      verge(b, 0, 34, 14, 10, 28, 34, d.trim);
      b.oval(14, 26, 3.6, 3.6, d.trim[2]).oval(14, 26, 2.3, 2.3, DEEP[2], MAT.window + 1);
    } else {
      slope(b, [[48, 20], [68, 20], [72, 35], [43, 35]], brick.wall);
      b.hline(48, 19, 20, d.trim[4]).rect(43, 34, 29, 3, d.trim[2]).hline(43, 34, 29, d.trim[4]).hline(43, 36, 29, d.trim[1]);
      b.rect(60, 9, 6, 14, STEP[1]).vline(60, 9, 14, STEP[3]).rect(59, 8, 8, 2, STEP[4]);
    }
    casement(b, x + 8, 43, 11, 12, 2 + (x >> 4), d, 'none', x ? 'shade' : 'drapes');
    flowers(b, x + 5, 57, 17, x ? GOLD : RED);
    b.rect(x, 63, w, 2, d.trim[2]).hline(x, 63, w, d.trim[4]).hline(x, 65, w, d.wall[1]);
    door(b, x + (x ? 13 : 4), H - 2, 10, 20, d.door, 6 + (x >> 4));
    const px = x + (x ? 3 : 17);
    b.rect(px - 1, H - 19, 9, 11, d.trim[2]);
    pane2(b, px, H - 18, 7, 9, 7 + (x >> 4), d.sash);
    b.hline(x + (x ? 11 : 2), H - 2, 14, STEP[4]).hline(x + (x ? 11 : 2), H - 1, 14, STEP[1]);
  }
  // The passage: an arch of iron with a lamp, roses, and steps that go up into the green.
  b.rect(28, H - 28, 16, 28, LEAF[1]).oval(33, H - 24, 5, 5, LEAF[2]).oval(40, H - 20, 5, 6, LEAF[2]).oval(32, H - 26, 3, 2, LEAF[3]);
  for (let j = 0; j < 7; j++) b.hline(33 - (j >> 1), H - 14 + j * 2, 6 + (j >> 1) * 2, STEP[4]).hline(33 - (j >> 1), H - 13 + j * 2, 6 + (j >> 1) * 2, STEP[1]);
  for (const x of [28, 43]) b.vline(x, H - 34, 34, IRON[2]);
  for (let x = 28; x < 44; x++) b.rect(x, H - 34 - Math.round(6 * Math.sqrt(1 - ((x - 35.5) / 8) ** 2)), 1, 2, IRON[2]);
  b.vline(36, H - 39, 3, IRON[2]).rect(35, H - 36, 3, 4, 0xffe2a0, MAT.glow).hline(34, H - 37, 5, IRON[2]).hline(35, H - 32, 3, IRON[2]);
  for (const [x, y] of [[29, H - 36], [31, H - 39], [42, H - 37], [40, H - 40]] as const) shrub(b, x, y + 3, 2.6, 2.6, ROSE);
});

/** It shows two films a week, and the second one is always the better one. */
const cinema = house(72, 136, 104, [teal, rose, butter], (b, c, k) => {
  const H = b.h;
  const night: Ramp = [0x1f2744, 0x2b3557, 0x3b4870, 0x55658f, 0x8a9abb];
  plaster(b, 0, 28, 72, H - 28, c.wall);
  // Fluted piers climb to a crown in the middle.
  for (const [x, y, w] of [[6, 22, 10], [16, 14, 10], [26, 6, 20], [46, 14, 10], [56, 22, 10]] as const) {
    b.rect(x, y, w, 60 - y, c.wall[2]).rect(x, y, w, 2, WHITE[3]).hline(x, y, w, WHITE[4]).vline(x, y, 60 - y, c.wall[4]).vline(x + w - 1, y + 2, 58 - y, c.wall[1]);
    for (let i = 3; i < w - 2; i += 3) b.vline(x + i, y + 4, 54 - y, c.wall[1]).vline(x + i + 1, y + 4, 54 - y, c.wall[3]);
  }
  b.rect(0, 28, 6, 2, WHITE[3]).rect(66, 28, 6, 2, WHITE[3]);
  // A moon in tubes of light, with one star for company.
  b.oval(36, 28, 9, 9, night[1]).ring(36, 28, 9, 1, GILT[3]);
  for (let y = 21; y < 35; y++) for (let x = 29; x < 43; x++) {
    if (Math.hypot(x + 0.5 - 35, y + 0.5 - 28) < 6 && Math.hypot(x + 0.5 - 38, y + 0.5 - 26.5) > 5) b.px(x, y, 0xffd98e, MAT.neon + 2);
  }
  b.rect(39, 26, 1, 3, 0xffd98e, MAT.neon + 2).rect(38, 27, 3, 1, 0xffd98e, MAT.neon + 2);
  for (const x of [9, 57]) casement(b, x, 44, 6, 20, 1 + (x >> 4), c, 'none', 'shade');
  b.rect(23, 44, 26, 20, WHITE[2]).hline(23, 44, 26, WHITE[4]);
  for (let i = 0; i < 3; i++) pane2(b, 25 + i * 8, 46, 7, 16, 4, c.sash);
  // The marquee: bulbs all around and the title in between.
  b.rect(1, 72, 70, 22, night[0]).rect(3, 74, 66, 16, 0xfff0cf, MAT.glow).hline(1, 72, 70, GILT[3]).hline(1, 93, 70, GILT[1]);
  label(b, 3, 78, 66, 'CINEMA', 0x9c3f48);
  for (let x = 3; x < 70; x += 4) b.rect(x, 91, 2, 1, 0xffe2a0, MAT.glow);
  b.shade(0, 94, 72, 4, 0.72);
  // A foyer with posters on both sides and a box office in the middle.
  b.rect(4, 98, 64, H - 98, night[2]).rect(4, 98, 64, 3, night[0]);
  for (let i = 8; i < 66; i += 9) b.rect(i, 99, 3, 1, 0xffe2a0, MAT.glow);
  for (const x of [15, 47]) {
    b.rect(x, 106, 10, H - 106, c.door[1]).vline(x + 5, 106, H - 106, night[0]);
    for (const s of [0, 6]) b.rect(x + s, 108, 4, H - 112, 0x7f9fb6, MAT.window + 6).vline(x + s, 108, H - 112, 0xb9d3dc, MAT.window + 6);
  }
  b.rect(28, 104, 16, H - 104, GILT[1]).hline(27, 103, 18, GILT[4]).rect(30, 107, 12, 12, 0x4a6280, MAT.window + 7);
  bust(b, 36, 119, 11, [{ shirt: 0x9c4448, hair: 0xd8b070, style: 'bun' as const }, { shirt: 0x4f7fb0, hair: 0x3a2c3c, beard: true, skin: BROWN }, { shirt: 0x558a6a, hair: 0x9a5a3a, style: 'long' as const, glasses: true }][k]!);
  b.hline(29, 119, 14, GILT[4]).vline(32, 121, H - 121, GILT[2]).vline(39, 121, H - 121, GILT[2]);
  const poster = (x: number, a: number, q: number, moon: boolean): void => {
    b.rect(x, 104, 9, 14, GILT[2]).rect(x + 1, 105, 7, 12, a);
    if (moon) b.oval(x + 4.5, 109, 2, 2, SNOW).poly([[x + 1, 117], [x + 4, 112], [x + 8, 117]], q);
    else b.rect(x + 1, 112, 7, 5, q).poly([[x + 3, 112], [x + 6, 107], [x + 6, 112]], SNOW);
  };
  poster(5, [0x35446c, 0x6b4a74, 0x3a6f74][k]!, 0x558a6a, true);
  poster(58, [0xe8a27a, 0xf0c66e, 0xd98a8e][k]!, 0x3f7f9c, false);
  b.rect(0, 98, 4, H - 98, c.wall[2]).vline(0, 98, H - 98, c.wall[4]).rect(68, 98, 4, H - 98, c.wall[1]);
});

/** Given to the hill by a man who had made his money in sardines and always wanted to read. */
const library = house(96, 104, 84, [{ ...chalk, wall: STEP, trim: WHITE }, { ...cream, wall: clinker.wall, trim: STEP }], (b, c, k) => {
  const H = b.h;
  if (k) bricks(b, 2, 20, 92, H - 20, c.wall, 101);
  else masonry(b, 2, 20, 92, H - 20);
  // A low roof of tiles, a stone rail, an owl of stone who has read everything.
  slope(b, [[14, 8], [82, 8], [92, 18], [4, 18]], k ? SLATE : TILE);
  b.hline(14, 7, 68, WHITE[3]);
  b.rect(0, 17, 96, 5, c.trim[2]).hline(0, 17, 96, c.trim[4]).hline(0, 21, 96, c.trim[1]).hline(2, 22, 92, c.wall[1]);
  for (let x = 3; x < 94; x += 4) b.rect(x, 22, 2, 2, c.trim[2]);
  // Five tall arches; behind four of them shelves up to the ceiling, and people.
  const people = [
    { shirt: 0xc9594f, hair: 0x4a3340, style: 'long' as const, glasses: true }, { shirt: 0x5c8a6a, hair: 0xb8b0b4, beard: true, skin: TANNED },
    { shirt: 0xe0b45a, hair: 0x2f2a3c, style: 'bun' as const, skin: BROWN, left: true }, { shirt: 0x6189b0, hair: 0x9a5a3a, left: true },
  ];
  for (const [i, x] of [6, 23, 61, 78].entries()) {
    archway(b, x, 30, 12, 42, c.trim, 0x3d4a68);
    for (let y = 38; y < 66; y += 8) {
      spines(b, x, y, 12, 6, i * 7 + y + k);
      b.hline(x, y + 6, 12, R.wood[3]).hline(x, y + 7, 12, R.wood[0]);
    }
    if ((i + k) % 2 === 0) bust(b, x + 6, 72, 15, people[i]!);
    b.vline(x + 6, 31, (i + k) % 2 ? 41 : 25, c.sash).hline(x, 45, 12, c.sash);
    b.rect(x - 3, 72, 18, 3, c.trim[3]).hline(x - 3, 72, 18, c.trim[4]).hline(x - 3, 75, 18, c.wall[0]);
  }
  // The portal stands out by one column on each side.
  b.rect(38, 24, 20, H - 24, c.trim[2]).vline(38, 24, H - 24, c.trim[4]).vline(57, 24, H - 24, c.trim[1]);
  b.poly([[35, 26], [48, 15], [61, 26]], c.trim[2]).line(35, 25, 47, 15, c.trim[4]).line(48, 15, 61, 25, c.trim[3]).hline(35, 26, 26, c.trim[1]);
  b.rect(45, 20, 3, 3, 0x9c4448).rect(48, 20, 3, 3, 0x9c4448).vline(47, 20, 3, SNOW).vline(48, 20, 3, SNOW);
  archway(b, 42, 34, 12, H - 42, c.trim, c.wall[0], 0);
  b.rect(42, 48, 12, 2, c.trim[3]);
  for (let x = 43; x < 54; x += 4) b.vline(x, 38, 10, c.sash);
  b.rect(42, 50, 12, H - 58, c.door[2]).vline(47, 50, H - 58, c.door[0]).vline(48, 50, H - 58, c.door[3]);
  for (const x of [43, 49]) b.rect(x, 53, 4, 10, 0xffd68c, MAT.window + 6).rect(x, 68, 4, 12, c.door[1]);
  b.rect(46, 66, 1, 3, GILT[4]).rect(49, 66, 1, 3, GILT[4]);
  for (let j = 0; j < 4; j++) b.hline(38 - j * 2, H - 8 + j * 2, 20 + j * 4, STEP[4]).hline(38 - j * 2, H - 7 + j * 2, 20 + j * 4, STEP[1]);
  for (const x of [34, 58]) b.vline(x + 1, H - 28, 20, IRON[2]).rect(x, H - 34, 4, 6, 0xffe2a0, MAT.glow).hline(x, H - 35, 4, IRON[2]).hline(x - 1, H - 28, 6, IRON[2]);
  b.rect(2, H - 12, 28, 12, c.trim[1]).hline(2, H - 12, 28, c.trim[4]).rect(66, H - 12, 28, 12, c.trim[1]).hline(66, H - 12, 28, c.trim[4]);
  for (const [x, f] of [[8, -1], [20, ROSE], [73, SNOW], [86, -1]] as const) shrub(b, x, H - 1, 8, 7, f);
});

/** Where the cable cars sleep. One of them has overslept. */
const barn = house(96, 98, 70, [brick, chalk], (b, c, k) => {
  const H = b.h;
  const wine = 0x9c3f48;
  bricks(b, 0, 22, 96, H - 22, c.wall, 111 + k);
  // A long lantern on the roof; the parapet has one round shoulder over each gate.
  b.rect(24, 4, 48, 22, WHITE[2]).rect(20, 2, 56, 3, SLATE[2]).hline(20, 2, 56, SLATE[4]).vline(24, 5, 21, WHITE[4]).vline(71, 5, 21, WHITE[1]);
  for (let x = 27; x < 69; x += 7) glass(b, x, 8, 6, 7, 1, PALE, 27, 8, 10);
  for (let x = 0; x < 96; x++) {
    const u = (((x % 48) + 0.5) - 24) / 21;
    const y = Math.abs(u) < 1 ? Math.round(24 - 9 * Math.sqrt(1 - u * u)) : 23;
    b.vline(x, y, 27 - y, c.wall[2]).vline(x, y, 3, STEP[2]).rect(x, y, 1, 1, STEP[4]).rect(x, y + 3, 1, 1, c.wall[0]);
  }
  for (const x of [24, 72]) b.oval(x, 24, 3.4, 3.4, STEP[2]).oval(x, 24, 2.2, 2.2, c.wall[0]);
  for (const [i, x] of [6, 54].entries()) {
    archway(b, x, 36, 36, H - 36, STEP, 0x2b3453, 3);
    for (const d of [10, 26]) b.vline(x + d, 42, 14, 0x3b4870);
    b.rect(x + 8, 46, 2, 2, 0xffe2a0, MAT.glow).rect(x + 26, 46, 2, 2, 0xffe2a0, MAT.glow);
    b.rect(x, H - 4, 36, 4, 0x6b6478).hline(x, H - 4, 36, 0x8a8494);
    if (i) {
      // Doors half shut, a workbench, a wheel as high as a man that pulls the whole hill.
      b.oval(x + 18, H - 21, 14, 14, 0x55607f).oval(x + 18, H - 21, 11.5, 11.5, 0x2b3453);
      for (let a = 0; a < 8; a++) b.line(x + 18, H - 21, x + 18 + Math.cos(a * 0.785) * 12, H - 21 + Math.sin(a * 0.785) * 12, 0x6d7a92);
      b.ring(x + 18, H - 21, 14, 1, 0x93a0b0).oval(x + 18, H - 21, 3, 3, GILT[2]).rect(x + 15, H - 8, 7, 4, 0x55607f).hline(x, H - 34, 18, 0xb4aa9c).hline(x + 18, H - 8, 18, 0xb4aa9c);
      bust(b, x + 7, H - 4, 18, k ? { shirt: 0x4f7fb0, hair: 0xb8b0b4, beard: true, style: 'cap', hat: 0x35446c } : { shirt: 0x4f7fb0, hair: 0x3a2c3c, style: 'bun', skin: BROWN });
      continue;
    }
    // The car, seen from the front: cream, wine and brass, its lamp already lit.
    const y = H - 46;
    b.rect(x + 7, y, 22, 4, WHITE[2]).hline(x + 8, y - 1, 20, WHITE[4]).rect(x + 5, y + 4, 26, 3, wine).hline(x + 5, y + 4, 26, 0xc9695f);
    b.rect(x + 7, y + 7, 22, 30, 0xf0dcb0).vline(x + 7, y + 7, 30, SNOW).vline(x + 28, y + 7, 30, 0xb99a78);
    for (const w of [9, 15, 21]) glass(b, x + w, y + 9, 6, 11, 2, DEEP, x + 9, y + 9, 9);
    for (const w of [14, 20]) b.vline(x + w, y + 9, 11, wine);
    b.rect(x + 8, y + 22, 20, 12, wine).hline(x + 8, y + 22, 20, GILT[3]).hline(x + 8, y + 33, 20, GILT[1]).frame(x + 10, y + 24, 16, 8, GILT[2]);
    b.oval(x + 18, y + 28, 3, 3, GILT[3]).oval(x + 18, y + 28, 2, 2, 0xfff1c8, MAT.glow);
    b.rect(x + 6, y + 37, 24, 3, IRON[2]).hline(x + 6, y + 37, 24, IRON[4]).rect(x + 9, y + 40, 4, 3, IRON[1]).rect(x + 23, y + 40, 4, 3, IRON[1]);
  }
  b.rect(45, 44, 6, H - 44, STEP[2]).vline(45, 44, H - 44, STEP[4]).vline(50, 44, H - 44, STEP[1]).hline(44, 43, 8, STEP[4]);
  lantern(b, 47, 50);
  for (const x of [0, 93]) b.rect(x, 44, 3, H - 44, STEP[2]).vline(x, 44, H - 44, x ? STEP[1] : STEP[4]);
});

export const QUARTER: Readonly<Record<string, House>> = {
  'rh-oak': oak, 'rh-parrots': parrots, 'rh-needle': needle, 'rh-keyhole': keyhole, 'rh-boxes': boxes, 'rh-wisteria': wisteria, 'rh-lace': lace, 'rh-mews': mews,
  'rh-cinema': { ...cinema, shops: ['CINEMA', 'CINEMA', 'CINEMA'] }, 'rh-library': library, 'rh-barn': barn,
};

import { CAT, GINGER, art, bust, glass } from '../../BlockArt.ts';
import { MAT, mix, type Bitmap } from '../../Bitmap.ts';
import { R, type Ramp } from '../../Palette.ts';
import type { House } from '../Pack.ts';
import {
  COATS, GILT, IRON, LEAF, SLATE, STEP, WHITE, archway, boards, box, bricks, casement, door, dormer, flowers, foot, garage, house, masonry, pane2, plaster, railing, shingled, shrub, slates, slope, spire, tree, verge,
} from './parts.ts';

/** The low ones, and those that stand back behind a wall: where the street takes a breath, and where the light comes in. */

const { butter, sage, pink, blue, cream, mint, chalk, rose, dusk, cedar, bark, brick, clinker, teal } = COATS;
const RED = 0xe0564e;
const ROSE = 0xe87f9c;
const SNOW = 0xfff0dc;
const GOLD = 0xf0b840;

const lantern = (b: Bitmap, x: number, y: number): void => {
  b.hline(x - 1, y, 4, IRON[2]).rect(x, y + 1, 2, 3, 0xffe2a0, MAT.glow).hline(x - 1, y + 4, 4, IRON[1]);
};

/** A door in a garden wall, a garage beside it, and on top of both an orchard with room for one chair. */
const orchard = house(48, 92, 38, [{ ...chalk, wall: STEP }, { ...cream, wall: clinker.wall }, { ...sage, wall: STEP }], (b, c, k) => {
  const H = b.h;
  const top = H - 42;
  tree(b, 13, top + 2, 12, 46, k ? 0xe8873a : 0xf6d34a);
  spire(b, 40, top + 2, 8, 34);
  shrub(b, 29, top + 2, 6, 8, ROSE);
  shrub(b, 4, top + 2, 6, 6, SNOW);
  if (k === 1) bricks(b, 0, top, 48, 42, c.wall, 41);
  else masonry(b, 0, top, 48, 42);
  b.rect(0, top - 2, 48, 4, STEP[2]).hline(0, top - 2, 48, STEP[4]).hline(0, top + 1, 48, STEP[1]).hline(0, top + 2, 48, c.wall[1]);
  railing(b, 1, top - 10, 46, 9);
  // Ivy comes over the edge.
  for (let x = 1; x < 30; x++) {
    const n = Math.max(0, Math.round(7 * Math.sin(x * 0.34) + 3 + ((x * 7) % 4)));
    for (let j = 0; j < n; j++) if ((x + j * 2) % 5) b.px(x, top - 1 + j, LEAF[(x * 3 + j) % 4 === 0 ? 3 : x % 3 ? 2 : 1]);
  }
  garage(b, 4, H - 26, 24, 26, { ...c, trim: WHITE, accent: [mint, dusk, rose][k]!.accent }, 1);
  archway(b, 33, H - 32, 11, 32, WHITE, c.wall[0]);
  door(b, 33, H - 1, 11, 24, c.door, 2);
  if (k === 1) art(b, 20, top - 10, CAT);
  lantern(b, 46, H - 28);
});

/** Once for a horse and a cart, now for somebody who builds violins. */
const carriage = house(48, 84, 48, [brick, sage, dusk], (b, c, k) => {
  const H = b.h;
  const e = 36;
  if (k) shingled(b, 1, e, 46, H - e, c.wall);
  else bricks(b, 1, e, 46, H - e, c.wall, 51);
  slope(b, [[0, e], [8, 14], [40, 14], [48, e]]);
  b.line(0, e - 1, 7, 14, SLATE[4]).hline(8, 13, 32, c.trim[4]).hline(8, 14, 32, c.trim[1]);
  // A cupola for the pigeons, with a vane.
  b.vline(24, 0, 5, IRON[2]).hline(21, 1, 6, GILT[3]).poly([[17, 9], [24, 4], [31, 9]], c.accent[2]).rect(19, 9, 10, 6, c.trim[2]).vline(19, 9, 6, c.trim[4]).rect(21, 10, 6, 1, c.trim[0]).rect(21, 12, 6, 1, c.trim[0]);
  dormer(b, 18, 24, 12, 13, 0, c, 'peak', 'drapes');
  b.rect(0, e, 13, 3, c.trim[2]).hline(0, e, 13, c.trim[4]).hline(0, e + 2, 13, c.trim[1]).rect(35, e, 13, 3, c.trim[2]).hline(35, e, 13, c.trim[4]).hline(35, e + 2, 13, c.trim[1]);
  // Two leaves with braces.
  const r = c.door;
  b.rect(5, H - 35, 28, 35, c.trim[2]).hline(5, H - 35, 28, c.trim[4]).vline(5, H - 35, 35, c.trim[4]).vline(32, H - 34, 34, c.trim[1]);
  for (const x of [7, 20]) {
    b.rect(x, H - 33, 11, 33, r[2]).vline(x, H - 33, 33, r[3]).vline(x + 10, H - 33, 33, r[1]);
    glass(b, x + 2, H - 31, 7, 8, 5);
    b.vline(x + 5, H - 31, 8, r[1]).hline(x + 1, H - 21, 9, r[3]).hline(x + 1, H - 20, 9, r[1]).line(x + 1, H - 2, x + 9, H - 18, r[3]).line(x + 1, H - 18, x + 9, H - 2, r[1]);
  }
  b.vline(18, H - 33, 33, r[0]).vline(19, H - 33, 33, r[0]);
  casement(b, 37, H - 30, 7, 15, 6, c, 'none', 'drapes');
  shrub(b, 41, H, 5, 6, k === 2 ? GOLD : ROSE);
  for (const [x, y] of [[36, 47], [40, 44], [44, 48], [46, 54]] as const) shrub(b, x, y + 4, 3.2, 3.2, 0xd8558e);
  lantern(b, 2, H - 32);
});

/** A cottage at the top of eighty steps. The postman knows every one of them. */
const steps = house(96, 132, 30, [{ ...blue, wall: STEP }, { ...pink, wall: STEP }], (b, c, k) => {
  const H = b.h;
  const w = (k ? pink : blue).wall;
  const up = 52;
  // Trees first, the cottage in front of them.
  tree(b, 14, up + 4, 13, 44);
  tree(b, 86, up + 6, 11, 50);
  boards(b, 32, 26, 40, up - 24, w);
  b.vline(32, 26, up - 26, w[4]).vline(71, 26, up - 26, w[1]);
  slope(b, [[27, 27], [36, 9], [68, 9], [77, 27]]);
  b.hline(36, 8, 32, WHITE[4]).rect(26, 26, 52, 3, WHITE[2]).hline(26, 26, 52, WHITE[4]).hline(26, 28, 52, WHITE[1]);
  b.rect(60, 1, 7, 14, brick.wall[2]).vline(60, 1, 14, brick.wall[4]).vline(66, 1, 14, brick.wall[1]).hline(59, 1, 9, STEP[3]);
  casement(b, 37, 33, 10, 14, 4, { ...c, wall: w }, 'none', 'drapes');
  door(b, 52, up + 1, 9, 19, c.door, 2);
  casement(b, 64, 34, 5, 12, 5, { ...c, wall: w }, 'none');
  // Three terraces, each held by a wall, and a stair that goes from one side to the other.
  const walls = [[up, 27], [up + 27, 27], [up + 54, H - up - 54]] as const;
  for (const [y, h] of walls) masonry(b, 0, y, 96, h);
  const run = (x: number, y: number, dir: number): void => {
    for (let i = 0; i < 9; i++) {
      const sx = x + dir * i * 4;
      const l = Math.min(sx, sx + dir * 4);
      b.rect(l, y + i * 3, 4, 3, STEP[3]).hline(l, y + i * 3, 4, STEP[4]).rect(l, y + i * 3 + 2, 4, 1, STEP[1]);
      b.rect(l, y + i * 3 + 3, 4, 27 - i * 3 - 3, dir > 0 ? STEP[1] : mix(STEP[1], STEP[2], 0.4));
      if (i % 2 === 0) b.vline(l + 1, y + i * 3 - 9, 9, IRON[2]);
      b.hline(l, y + i * 3 - 9, 4, IRON[3]).hline(l, y + i * 3 - 7, 4, IRON[2]);
    }
  };
  run(58, up, 1);
  run(52, up + 27, -1);
  // The last flight comes straight down to the street, between two posts.
  for (let i = 0; i < 13; i++) b.hline(6, H - 2 - i * 2, 15, i % 3 ? STEP[3] : STEP[4]).hline(6, H - 1 - i * 2, 15, STEP[1]);
  for (const x of [3, 21]) b.rect(x, H - 34, 4, 34, STEP[2]).vline(x, H - 34, 34, STEP[4]).vline(x + 3, H - 34, 34, STEP[1]).hline(x - 1, H - 35, 6, STEP[4]);
  lantern(b, 22, H - 40);
  // Whatever grows on a wall in this town: roses, ferns, nasturtiums.
  for (const [x, y, r, f] of [[8, up, 6, ROSE], [22, up, 7, SNOW], [44, up + 1, 4, RED], [90, up + 27, 5, -1], [66, up + 27, 6, GOLD], [80, up + 27, 7, ROSE], [8, up + 54, 5, GOLD], [32, up + 54, 6, -1], [46, up + 54, 7, 0xb79ad8], [62, up + 54, 6, ROSE], [78, up + 54, 7, SNOW], [91, up + 54, 5, GOLD]] as const) shrub(b, x, y, r, r * 0.8, f);
  for (const x0 of [30, 56, 74]) for (let i = 0; i < 13; i++) {
    const n = 5 + Math.round(6 * Math.sin((i + 1) * 0.24)) + ((i * 5 + x0) % 4);
    for (let j = 0; j < n; j++) if ((i + j * 2) % 5) b.px(x0 + i, up + 54 + j, LEAF[(i * 3 + j) % 4 === 0 ? 3 : i % 3 ? 2 : 1]);
  }
  masonry(b, 40, H - 9, 56, 9);
  for (const [x, f] of [[46, SNOW], [58, ROSE], [71, -1], [84, 0xb79ad8]] as const) shrub(b, x, H - 8, 7, 5.5, f);
  // Somebody has sat down half way, with a book.
  bust(b, 37, up + 53, 15, k ? { shirt: 0x5b83b8, hair: 0xd8d0c8, glasses: true } : { shirt: 0xe0b45a, hair: 0x4a3340, style: 'bow', hat: 0xe0564e, skin: [0xa8704f, 0x7f4f3e, 0xb0604c] });
});

/** North light, as cold and even as a painter could wish. */
const studio = house(72, 112, 64, [cedar, mint, clinker], (b, c, k) => {
  const H = b.h;
  if (k === 2) {
    b.poly([[0, 34], [18, 8], [36, 34], [54, 8], [72, 34], [72, H], [0, H]], c.wall[2]);
    slates(b, 0, 40, 72, H - 40, c.wall[2], mix(c.wall[2], c.wall[1], 0.35), c.wall[2]);
  } else {
    b.poly([[0, 46], [46, 6], [71, 40], [71, H], [0, H]], c.wall[2]);
    slates(b, 0, 6, 72, H - 6, c.wall[2], mix(c.wall[2], c.wall[1], 0.6), mix(c.wall[2], c.wall[3], 0.7));
  }
  b.vline(0, 48, H - 48, c.wall[4]).vline(71, 42, H - 42, c.wall[1]);
  if (k === 2) {
    for (const m of [18, 54]) verge(b, m - 18, 33, m, 5, m + 17, 33, c.trim);
    for (const x of [18, 54]) b.oval(x, 22, 4, 4, c.trim[2]).oval(x, 22, 2.6, 2.6, 0x5d7b96, MAT.window + 1);
  } else verge(b, 0, 45, 46, 3, 71, 39, c.trim);
  // The great window, and what goes on behind it.
  const [x, y, w, h] = [14, 45, 46, 32];
  b.rect(x - 2, y - 2, w + 4, h + 4, c.trim[2]).hline(x - 2, y - 2, w + 4, c.trim[4]).vline(x - 2, y - 2, h + 4, c.trim[4]).vline(x + w + 1, y - 1, h + 3, c.trim[1]);
  glass(b, x, y, w, h, 4, [0x4d5f7e, 0x607a98, 0x7f9fb6, 0xacced9], x, y, 14);
  bust(b, 25, y + h, 19, [{ shirt: 0x44648c, hair: 0x4a3340, style: 'bun' as const, apron: 0xecd9b3 }, { shirt: 0xc9594f, hair: 0xd8d0c8, beard: true, glasses: true }, { shirt: 0x558a6a, hair: 0x2f2a3c, style: 'long' as const, skin: [0xa8704f, 0x7f4f3e, 0xb0604c] as const }][k]!);
  // A canvas on its easel: today it is the bridge, or the bay, or a pear.
  b.line(44, y + 6, 39, y + h - 1, R.wood[1]).line(44, y + 6, 50, y + h - 1, R.wood[1]).rect(36, y + 9, 17, 14, SNOW).frame(36, y + 9, 17, 14, R.wood[3]);
  if (k === 0) b.rect(37, y + 10, 15, 7, 0xf3b89a).rect(37, y + 17, 15, 5, 0x6189b0).vline(41, y + 11, 9, 0xd9564a).vline(47, y + 11, 9, 0xd9564a).hline(37, y + 17, 15, 0xd9564a);
  else if (k === 1) b.rect(37, y + 10, 15, 12, 0x88b8d8).poly([[41, y + 19], [45, y + 11], [45, y + 19]], SNOW).rect(37, y + 20, 15, 2, 0x44648c).rect(40, y + 19, 8, 2, 0x9c4448);
  else b.rect(37, y + 10, 15, 12, 0xb79ad8).oval(44.5, y + 17.5, 3.5, 3.5, 0xc9c25a).oval(44, y + 14.5, 2, 2.5, 0xc9c25a).vline(44, y + 11, 2, R.wood[1]).hline(37, y + 21, 15, 0x6b4a74);
  for (let i = 11; i < w; i += 12) b.vline(x + i, y, h, c.trim[2]);
  b.hline(x, y + 8, w, c.trim[2]);
  b.rect(x - 3, y + h + 2, w + 6, 2, c.trim[3]).hline(x - 3, y + h + 4, w + 6, c.wall[1]);
  if (k) foot(b, c);
  else masonry(b, 0, H - 10, 72, 10);
  for (const [px, f] of [[8, ROSE], [20, -1], [32, SNOW], [43, GOLD]] as const) shrub(b, px, H, 7, 8, f);
  b.rect(56, H - 34, 14, 3, c.trim[2]).hline(56, H - 34, 14, c.trim[4]).hline(56, H - 32, 14, c.trim[1]);
  door(b, 57, H - 2, 12, 28, c.door, 2);
  b.hline(56, H - 2, 14, STEP[4]).hline(56, H - 1, 14, STEP[1]);
  lantern(b, 62, H - 40);
});

/** A small wooden church. On weekdays it is a choir that never gets beyond the first page. */
const chapel = house(72, 150, 66, [chalk, cedar], (b, c, k) => {
  const H = b.h;
  // Belfry with a needle on top.
  b.vline(36, 0, 6, GILT[3]).rect(35, 3, 3, 1, GILT[2]);
  b.poly([[29, 30], [36, 5], [43, 30]], SLATE[2]);
  slates(b, 28, 5, 16, 26, SLATE[2], SLATE[1], SLATE[3]);
  b.line(29, 29, 35, 6, SLATE[4]).rect(26, 29, 20, 3, c.trim[2]).hline(26, 29, 20, c.trim[4]).hline(26, 31, 20, c.trim[1]);
  boards(b, 28, 32, 16, 28, c.wall);
  b.vline(28, 32, 28, c.trim[4]).vline(43, 32, 28, c.trim[1]);
  archway(b, 32, 36, 8, 14, c.trim, 0x3b3f60, 1);
  b.art(33, 40, ['..yy..', '.yYyo.', '.yyoo.', 'yyyooo', '..kk..'], { y: GILT[2], Y: GILT[4], o: GILT[1], k: 0x5b3c3f });
  // The nave.
  if (k) shingled(b, 4, 84, 64, H - 84, c.wall);
  else {
    boards(b, 4, 84, 64, H - 84, c.wall);
    b.vline(4, 84, H - 84, c.trim[4]).vline(67, 84, H - 84, c.trim[1]);
  }
  b.poly([[5, 85], [36, 48], [67, 85]], c.wall[2]);
  slates(b, 4, 48, 64, 37, c.wall[2], mix(c.wall[2], c.wall[1], 0.5), c.wall[2]);
  verge(b, 0, 86, 36, 46, 71, 86, c.trim);
  // A rose of coloured glass, and two tall windows.
  b.oval(36, 74, 9, 9, c.trim[2]).ring(36, 74, 9, 1, c.trim[4]);
  for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) {
    const d = Math.hypot(x + 0.5, y + 0.5);
    if (d > 7) continue;
    const s = Math.floor(((Math.atan2(y + 0.5, x + 0.5) / Math.PI + 1) * 4) % 8);
    b.px(36 + x, 74 + y, d < 2.4 ? GILT[3] : [0x5f8fc0, 0xd9705f, 0xe0b34a, 0x5fa58a][s % 4]!, MAT.glow);
  }
  for (const x of [11, 51]) {
    archway(b, x, 96, 10, 30, c.trim, 0x5d7b96);
    for (let y = 101; y < 126; y++) for (let i = 0; i < 10; i++) if (i !== 4 && i !== 5 && y % 7) b.px(x + i, y, [0x6f9cc8, 0xd98a6f, 0xe6c06a, 0x74b098][(((y / 7) | 0) + (i > 5 ? 1 : 0)) % 4]!, MAT.glow);
    b.rect(x - 3, 126, 16, 2, c.trim[3]).hline(x - 3, 128, 16, c.wall[1]);
  }
  // The porch.
  b.poly([[25, H - 38], [36, H - 50], [47, H - 38]], c.accent[2]);
  verge(b, 23, H - 38, 36, H - 52, 48, H - 38, c.trim);
  b.rect(26, H - 36, 20, 36, c.trim[2]).vline(26, H - 36, 36, c.trim[4]).vline(45, H - 36, 36, c.trim[1]);
  archway(b, 29, H - 33, 14, 33, c.trim, c.door[2], 1);
  b.vline(35, H - 32, 28, c.door[0]).vline(36, H - 32, 28, c.door[3]).rect(33, H - 16, 1, 3, GILT[3]).rect(38, H - 16, 1, 3, GILT[3]);
  b.rect(26, H - 4, 20, 2, STEP[3]).hline(26, H - 4, 20, STEP[4]).rect(24, H - 2, 24, 2, STEP[2]).hline(24, H - 2, 24, STEP[4]);
  for (const [x, f] of [[8, ROSE], [18, SNOW], [54, SNOW], [64, ROSE]] as const) shrub(b, x, H, 6, 8, f);
});

/** Wide, low and calm: its roofs reach out as if it stood in a prairie. */
const prairie = house(96, 108, 58, [butter, sage, bark], (b, c, k) => {
  const H = b.h;
  const dark: Ramp = [0x3f3344, 0x5f4a4e, 0x7c6256, 0x9a7e68, 0xc0a284];
  const eaves = (x: number, y: number, w: number, rise: number, r: Ramp): void => {
    slope(b, [[x + 14, y - rise], [x + w - 14, y - rise], [x + w, y], [x, y]], r);
    b.hline(x + 14, y - rise, w - 28, r[4]).rect(x, y, w, 3, dark[2]).hline(x, y, w, dark[4]).hline(x, y + 2, w, dark[0]);
  };
  // A broad chimney holds it all together.
  b.rect(58, 2, 15, 20, clinker.wall[2]).vline(58, 2, 20, clinker.wall[4]).rect(70, 2, 3, 20, clinker.wall[1]).rect(56, 1, 19, 3, STEP[2]).hline(56, 1, 19, STEP[4]);
  eaves(10, 26, 72, 13, k ? SLATE : [0x7a3f46, 0x9c4f4a, 0xbd6850, 0xd08468, 0xe8ae90]);
  b.rect(18, 29, 58, 20, c.wall[2]).rect(18, 29, 58, 3, c.wall[0]).vline(18, 29, 20, c.wall[4]).vline(75, 29, 20, c.wall[1]);
  for (let i = 0; i < 5; i++) {
    pane2(b, 23 + i * 10, 33, 9, 14, 4 + (i >> 1), dark[1]);
    if (i % 2) b.rect(24 + i * 10, 34, 7, 5, 0xeed9b4, MAT.window + 4 + (i >> 1));
  }
  eaves(0, 58, 96, 9, k ? SLATE : [0x7a3f46, 0x9c4f4a, 0xbd6850, 0xd08468, 0xe8ae90]);
  plaster(b, 5, 61, 86, H - 61, c.wall);
  b.rect(5, 61, 86, 3, c.wall[0]).rect(5, 84, 86, 2, dark[2]).hline(5, 84, 86, dark[4]);
  // Coloured glass in long bands.
  for (let i = 0; i < 4; i++) {
    const x = 11 + i * 11;
    pane2(b, x, 66, 10, 17, 7 + (i >> 1), dark[1]);
    b.rect(x + 1, 67, 3, 3, [GOLD, 0x74b098][i % 2]!, MAT.window + 7 + (i >> 1)).rect(x + 6, 67, 3, 3, [0xd9705f, GOLD][i % 2]!, MAT.window + 7 + (i >> 1));
  }
  bricks(b, 5, H - 21, 52, 21, clinker.wall, 61);
  b.rect(4, H - 23, 54, 3, STEP[2]).hline(4, H - 23, 54, STEP[4]).hline(4, H - 21, 54, STEP[1]);
  flowers(b, 8, H - 24, 46, k === 1 ? GOLD : RED, STEP[1]);
  b.rect(61, 66, 26, H - 66, c.wall[0]).rect(60, 64, 28, 3, dark[2]).hline(60, 64, 28, dark[4]);
  door(b, 68, H - 8, 13, 28, c.door, 2);
  for (const x of [63, 83]) b.rect(x, 70, 3, 22, 0x7f9fb6, MAT.window + 10).hline(x, 76, 3, GOLD).hline(x, 84, 3, 0xd9705f);
  for (let j = 0; j < 4; j++) b.hline(63 - j, H - 8 + j * 2, 23 + j * 2, STEP[4]).hline(63 - j, H - 7 + j * 2, 23 + j * 2, STEP[1]);
  for (const [x, f] of [[14, -1], [27, SNOW], [40, -1]] as const) shrub(b, x, H, 7, 6, f);
  // Two bowls on two posts.
  for (const [x, f] of [[56, ROSE], [88, ROSE]] as const) b.rect(x, H - 14, 7, 14, STEP[2]).vline(x, H - 14, 14, STEP[4]).vline(x + 6, H - 14, 14, STEP[1]).rect(x - 1, H - 16, 9, 3, STEP[3]).oval(x + 3.5, H - 18, 5, 3.5, LEAF[2]).rect(x + 1, H - 20, 2, 2, f).rect(x + 4, H - 19, 2, 2, SNOW);
});

/** What was left between two houses became a room with a glass roof. Tomatoes ripen here in fog. */
const glasshouse = house(48, 86, 38, [{ ...sage, wall: brick.wall }, { ...rose, wall: STEP }, { ...teal, wall: clinker.wall }], (b, c, k) => {
  const H = b.h;
  const e = 42;
  if (k === 1) masonry(b, 0, e, 48, H - e);
  else bricks(b, 0, e, 48, H - e, c.wall, 71);
  // Ribs of white iron, green shapes behind them.
  const t = WHITE;
  const line = (x: number): number => Math.round(9 + 15 * ((x - 23.5) / 23.5) ** 2);
  for (let x = 1; x < 47; x++) {
    b.vline(x, line(x), e - line(x), 0x86aebd, MAT.window + 1);
    if ((x + 3) % 11 < 3) b.vline(x, line(x) + 2, Math.max(0, e - line(x) - 14), 0xacced9, MAT.window + 1);
  }
  for (const [x, r, f] of [[8, 6, RED], [18, 8, -1], [29, 7, 0xe8873a], [40, 6, RED]] as const) shrub(b, x, e, r, r * 1.1, f);
  for (let x = 1; x < 48; x += 9) b.vline(x, line(Math.min(46, x)), e - line(Math.min(46, x)), t[2]);
  for (let x = 1; x < 47; x++) b.rect(x, line(x), 1, 1, t[4]).rect(x, line(x) + 1, 1, 1, t[2]);
  b.hline(1, 28, 46, t[2]).rect(0, e - 2, 48, 3, t[2]).hline(0, e - 2, 48, t[4]).hline(0, e, 48, t[1]);
  b.vline(23, 3, 6, t[2]).rect(22, 2, 4, 2, GILT[3]).vline(24, 3, 6, t[1]);
  b.rect(8, H - 34, 32, 34, WHITE[2]).hline(8, H - 34, 32, WHITE[4]).vline(8, H - 34, 34, WHITE[4]).vline(39, H - 33, 33, WHITE[1]);
  // A green gate, and a slot for letters nobody has ever answered.
  b.rect(10, H - 32, 28, 32, c.accent[2]).hline(10, H - 32, 28, c.accent[0]);
  for (let x = 13; x < 38; x += 4) b.vline(x, H - 31, 31, c.accent[1]).vline(x + 1, H - 31, 31, c.accent[3]);
  b.hline(10, H - 25, 28, c.accent[1]).hline(10, H - 8, 28, c.accent[1]).rect(26, H - 19, 8, 3, GILT[2]).hline(27, H - 18, 6, GILT[0]).vline(24, H - 32, 32, c.accent[0]);
  lantern(b, 43, H - 28);
  shrub(b, 3, H, 4, 9);
  if (k === 1) art(b, 29, H - 42, GINGER);
});

/** One of the first houses on the hill, with a stair outside because nobody had thought of one inside. */
const settler = house(72, 104, 60, [sage, chalk, rose], (b, c, k) => {
  const H = b.h;
  const e = 34;
  box(b, 14, e, 58, H - e, c);
  slope(b, [[10, e + 1], [20, 14], [65, 14], [72, e + 1]], k === 1 ? COATS.brick.wall : SLATE);
  b.hline(20, 13, 46, c.trim[4]).hline(20, 14, 46, c.trim[2]).line(10, e, 19, 14, c.trim[4]);
  b.rect(10, e, 62, 3, c.trim[2]).hline(10, e, 62, c.trim[4]).hline(10, e + 2, 62, c.trim[1]).hline(14, e + 3, 58, c.wall[1]);
  b.rect(54, 3, 8, 16, brick.wall[2]).vline(54, 3, 16, brick.wall[4]).vline(61, 3, 16, brick.wall[1]).rect(52, 2, 12, 3, STEP[2]).hline(52, 2, 12, STEP[4]);
  dormer(b, 32, 20, 9, 12, 0, c, 'peak');
  // The gallery and its stair.
  casement(b, 45, 43, 12, 17, 4, c, 'none', 'drapes');
  b.vline(51, 52, 8, c.sash);
  door(b, 25, 66, 11, 25, c.door, 2);
  b.rect(0, 66, 72, 3, c.trim[2]).hline(0, 66, 72, c.trim[4]).hline(0, 68, 72, c.trim[1]).hline(14, 69, 58, c.wall[0]).hline(14, 70, 58, c.wall[1]);
  for (const x of [16, 40, 68]) b.rect(x, e + 3, 3, 63 - e, c.trim[2]).vline(x, e + 3, 63 - e, c.trim[4]).vline(x + 2, e + 3, 63 - e, c.trim[1]);
  for (let x = 20; x < 71; x += 3) b.vline(x, 59, 7, c.trim[2]);
  b.hline(17, 58, 55, c.trim[4]).hline(17, 59, 55, c.trim[1]);
  for (let i = 0; i < 12; i++) {
    const y = 69 + i * 3;
    b.rect(12 - i, y, 14, 3, STEP[1]).rect(12 - i, y, 14, 2, i % 3 ? STEP[3] : STEP[4]);
  }
  for (const [x, d] of [[13, -1], [27, -1]] as const) for (let i = 0; i < 36; i++) {
    const px = x + Math.round((i * d) / 3);
    b.rect(px, 58 + i, 1, 2, c.trim[x > 20 ? 1 : 4]);
    if (i % 6 === 2) b.vline(px, 59 + i, 10, c.trim[2]);
  }
  casement(b, 34, H - 26, 12, 15, 5, c, 'none', k === 2 ? 'bare' : 'shade');
  casement(b, 53, H - 26, 12, 15, 6, c, 'none', 'drapes');
  flowers(b, 31, H - 9, 18, RED);
  flowers(b, 50, H - 9, 18, RED);
  foot(b, c);
  shrub(b, 22, H, 5, 8, ROSE);
  if (k === 0) art(b, 58, 58, GINGER);
});

/** A pavilion for two, and under it the longest garage in the street. */
const pavilion = house(72, 98, 44, [teal, cream, dusk], (b, c, k) => {
  const H = b.h;
  const e = 54;
  // Glass on three sides, a roof that is hardly there.
  spire(b, 64, e, 8, 38);
  tree(b, 7, e, 7, 32, k === 1 ? GOLD : -1);
  b.rect(14, 17, 42, e - 17, c.trim[2]).rect(9, 13, 52, 4, c.trim[2]).hline(9, 13, 52, c.trim[4]).hline(9, 16, 52, c.trim[1]);
  for (const [i, x] of [16, 26, 36, 46].entries()) {
    glass(b, x, 19, 9, e - 21, 4 + (i >> 1), undefined, 16, 19, 12);
    if (i === 3 || i === 0) b.rect(x + (i ? 5 : 0), 19, 4, e - 21, 0xf3e2c6, MAT.window + 4 + (i >> 1)).vline(x + (i ? 5 : 3), 19, e - 21, 0xd9bfa8, MAT.window + 4 + (i >> 1));
  }
  // The one who has breakfast here every day at this hour.
  bust(b, 34, e - 4, 18, [{ shirt: 0xecd9b3, hair: 0x7a4552, style: 'long' as const }, { shirt: 0x7a4c70, hair: 0x3a2c3c, glasses: true, skin: [0xd79a6c, 0xad7352, 0xd07a5a] as const }, { shirt: 0xd9a45a, hair: 0xb8b0b4, beard: true }][k]!);
  b.rect(26, e - 7, 20, 2, R.wood[3]).rect(41, e - 11, 3, 4, SNOW).vline(35, 19, 9, IRON[1]).hline(33, 28, 5, IRON[1]).hline(33, 29, 5, 0xffe2a0, MAT.glow);
  plaster(b, 0, e, 72, H - e, c.wall);
  b.rect(0, e - 2, 72, 4, c.trim[2]).hline(0, e - 2, 72, c.trim[4]).hline(0, e + 1, 72, c.trim[1]).hline(0, e + 2, 72, c.wall[1]);
  railing(b, 0, e - 11, 14, 10);
  railing(b, 57, e - 11, 15, 10);
  for (const x of [6, 27]) garage(b, x, H - 27, 18, 27, c, x === 6 ? 1 : 3);
  b.rect(51, H - 34, 15, 34, c.wall[0]).rect(49, H - 36, 19, 3, c.trim[2]).hline(49, H - 36, 19, c.trim[4]).hline(49, H - 34, 19, c.trim[1]);
  door(b, 52, H - 6, 13, 27, c.door, 2);
  for (let j = 0; j < 3; j++) b.hline(51 - j, H - 6 + j * 2, 15 + j * 2, STEP[4]).hline(51 - j, H - 5 + j * 2, 15 + j * 2, STEP[1]);
  b.hline(58, H - 32, 2, 0xffe2a0, MAT.glow);
  for (let x = 3; x < 46; x += 1) {
    const n = Math.max(0, Math.round(4 * Math.sin(x * 0.4 + k) + 1 + ((x * 7) % 3)));
    for (let j = 0; j < n; j++) if ((x + j * 2) % 5) b.px(x, e + 1 + j, LEAF[(x * 3 + j) % 4 === 0 ? 3 : x % 3 ? 2 : 1]);
  }
});


export const GARDENS: Readonly<Record<string, House>> = {
  'rh-orchard': orchard, 'rh-carriage': carriage, 'rh-steps': steps, 'rh-studio': studio, 'rh-chapel': chapel, 'rh-prairie': prairie, 'rh-glasshouse': glasshouse, 'rh-settler': settler, 'rh-pavilion': pavilion,
};

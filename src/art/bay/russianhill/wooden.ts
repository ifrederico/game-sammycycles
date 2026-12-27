import { CAT, art, bust, glass } from '../../BlockArt.ts';
import { MAT, mix } from '../../Bitmap.ts';
import type { House } from '../Pack.ts';
import {
  COATS, GILT, IRON, LEAF, SLATE, STEP, archway, bay, boards, box, casement, cornice, door, dormer, flight, flowers, foot, garage, house, masonry, pane2, porch, railing, roundWindow, shingled, shrub, slates, slope, tree, verge,
} from './parts.ts';

/** Houses of wood: what the hill was built from before and after the great fire, each with another roof against the sky. */

const { butter, sage, pink, blue, lavender, cream, mint, coral, teal, chalk, rose, dusk, cedar, bark } = COATS;
const RED = 0xe0564e;
const ROSE = 0xe87f9c;
const SNOW = 0xfff0dc;
const GOLD = 0xf0b840;

/** A flat front that would like to be a palace: tall windows with hoods, a false front above the roof. */
const slim = house(48, 138, 126, [rose, sage, butter], (b, c, k) => {
  const H = b.h;
  box(b, 0, 16, 48, H - 16, c);
  foot(b, c);
  // The middle of the false front goes up in a curve.
  b.oval(24, 11, 12, 10, c.trim[2]).oval(24, 12, 9, 7.5, c.accent[2]);
  for (let i = -12; i < 12; i++) b.px(24 + i, 11 - Math.round(9.6 * Math.sqrt(1 - ((i + 0.5) / 12) ** 2)), c.trim[i < 4 ? 4 : 3]);
  b.oval(24, 9, 3, 3, GILT[2]).hline(22, 7, 2, GILT[4]);
  cornice(b, 0, 12, 48, 16, c, 11);
  for (const [i, x] of [8, 29].entries()) {
    roundWindow(b, x, 36, 11, 20, 4 + i, c, i ? 'shade' : 'drapes');
    casement(b, x, 68, 11, 18, 6 + i, c, 'peak', i ? 'bare' : 'drapes');
  }
  b.rect(2, 61, 44, 2, c.trim[2]).hline(2, 61, 44, c.trim[4]).hline(2, 63, 44, c.wall[1]);
  porch(b, 29, H - 8, 12, c, 2);
  flight(b, 28, H, 14, 4, c);
  casement(b, 7, H - 33, 12, 16, 8, c, 'flat', 'drapes');
  flowers(b, 4, H - 16, 18, [SNOW, RED, ROSE][k]!);
  railing(b, 2, H - 9, 22, 9);
  if (k === 1) art(b, 31, 48, CAT);
});

/** Brown shingles to the tip of a steep roof, and a way in as round as a barrel. */
const gablet = house(48, 152, 104, [cedar, bark, dusk], (b, c, k) => {
  const H = b.h;
  const e = 48;
  shingled(b, 0, e, 48, H - e, c.wall);
  b.poly([[1, e], [24, 5], [47, e]], c.wall[2]);
  slates(b, 0, 5, 48, 44, c.wall[2], c.wall[1], c.wall[3]);
  verge(b, 0, e, 24, 2, 47, e, c.trim);
  roundWindow(b, 19, 22, 10, 14, 0, c, 'drapes');
  b.hline(4, e + 1, 41, c.wall[1]);
  bay(b, c, { x: 6, y: e + 4, w: 36, floors: 2, h: 32, id: 4, side: 8, dress: k ? ['shade', 'bare'] : ['bare', 'drapes'] });
  masonry(b, 0, H - 25, 48, 25);
  archway(b, 6, H - 30, 17, 30, c.trim, c.wall[0]);
  door(b, 9, H - 4, 11, 23, c.door, 2);
  b.hline(7, H - 4, 15, STEP[4]).hline(7, H - 3, 15, STEP[1]).hline(6, H - 2, 17, STEP[4]).hline(6, H - 1, 17, STEP[1]);
  casement(b, 30, H - 20, 11, 11, 3, c, 'none', 'drapes');
  shrub(b, 28, H, 4, 6, k ? GOLD : ROSE);
  shrub(b, 43, H, 5, 7, k ? SNOW : -1);
});

/** One roof that starts high on the left and comes down on the right until it is a porch. */
const catslide = house(72, 134, 46, [cedar, dusk, bark], (b, c, k) => {
  const H = b.h;
  const wall = [[0, 48], [25, 6], [71, 82], [71, H], [0, H]] as const;
  b.poly(wall, c.wall[2]);
  slates(b, 0, 5, 72, H - 5, c.wall[2], mix(c.wall[2], c.wall[1], 0.6), mix(c.wall[2], c.wall[3], 0.7));
  b.vline(0, 50, H - 50, c.wall[4]).vline(71, 84, H - 84, c.wall[1]);
  // A chimney of brick stands in the slope.
  b.rect(52, 22, 9, 42, COATS.brick.wall[2]).vline(52, 22, 42, COATS.brick.wall[4]).rect(58, 22, 3, 42, COATS.brick.wall[1]).rect(50, 19, 13, 3, STEP[2]).hline(50, 19, 13, STEP[4]).rect(53, 16, 3, 3, COATS.brick.wall[1]).rect(57, 17, 3, 2, COATS.brick.wall[1]);
  b.poly([[48, 46], [66, 78], [48, 78]], c.wall[2]);
  slates(b, 48, 46, 19, 32, c.wall[2], mix(c.wall[2], c.wall[1], 0.6), mix(c.wall[2], c.wall[3], 0.7));
  verge(b, 0, 49, 25, 3, 71, 82, c.trim);
  // Three windows in a row high up, five below: that is all the ornament it wants.
  casement(b, 14, 34, 9, 14, 0, c, 'none', 'drapes');
  casement(b, 27, 34, 9, 14, 0, c, 'none');
  b.rect(4, 57, 46, 2, c.trim[2]).hline(4, 57, 46, c.trim[4]).hline(4, 59, 46, c.wall[1]);
  for (let i = 0; i < 4; i++) casement(b, 7 + i * 11, 66, 9, 19, 4 + (i >> 1), c, 'none', (['drapes', 'bare', 'bare', 'shade'] as const)[i]);
  flowers(b, 6, 88, 42, k === 1 ? SNOW : RED, c.trim[2]);
  masonry(b, 0, H - 28, 72, 28);
  garage(b, 6, H - 23, 28, 23, c, 1);
  // The porch at the low end.
  b.rect(45, H - 41, 22, 41, c.wall[0]).rect(45, H - 43, 26, 3, c.trim[2]).hline(45, H - 43, 26, c.trim[4]).hline(45, H - 41, 26, c.trim[1]);
  door(b, 50, H - 8, 12, 27, c.door, 2);
  b.rect(65, H - 40, 4, 40, c.trim[2]).vline(65, H - 40, 40, c.trim[4]).vline(68, H - 40, 40, c.trim[1]);
  b.hline(55, H - 38, 2, 0xffe2a0, MAT.glow);
  flight(b, 48, H, 15, 4, c);
  shrub(b, 40, H, 4, 10);
});

/** A roof as in Paris: steep slates with eyes in it, and an iron crest for the pigeons. */
const mansard = house(72, 136, 100, [lavender, chalk, coral], (b, c, k) => {
  const H = b.h;
  const e = 36;
  // Its sides are hollow.
  const side = (y: number): number => Math.round(9 * (1 - ((y - 8) / (e - 8)) ** 2.2));
  for (let y = 8; y < e; y++) b.hline(side(y), y, 72 - side(y) * 2, SLATE[2]);
  slates(b, 0, 8, 72, e - 8, SLATE[2], SLATE[1], SLATE[3]);
  for (let y = 9; y < e; y++) b.px(side(y), y, SLATE[4]);
  for (let x = 10; x < 62; x += 4) b.vline(x, 2, 5, IRON[2]).px(x, 1, GILT[3]);
  b.hline(9, 4, 54, IRON[2]).rect(8, 6, 56, 3, c.trim[2]).hline(8, 6, 56, c.trim[4]).hline(8, 8, 56, c.trim[1]);
  dormer(b, 15, 20, 11, 14, 0, c, 'round', 'drapes');
  dormer(b, 46, 20, 11, 14, 1, c, 'round');
  box(b, 0, e, 72, H - e, c);
  foot(b, c);
  cornice(b, 0, e, 72, 14, c, 10);
  bay(b, c, { x: 3, y: e + 17, w: 32, floors: 1, h: 38, id: 4, side: 7, twin: true, dress: ['drapes'] });
  casement(b, 48, e + 23, 14, 20, 6, c, 'arch', k === 1 ? 'bare' : 'shade');
  flowers(b, 45, e + 44, 20, k === 2 ? SNOW : ROSE);
  garage(b, 6, H - 23, 27, 23, c, 1);
  porch(b, 49, H - 12, 12, c, 2, 'flat');
  flight(b, 48, H, 14, 6, c);
});

/** Everything on it stands upright: a square bay with a small roof of its own. */
const stick = house(72, 146, 118, [mint, butter, dusk], (b, c, k) => {
  const H = b.h;
  box(b, 0, 26, 72, H - 26, c);
  foot(b, c);
  cornice(b, 0, 26, 72, 14, c, 8);
  // The bay is a box in front of the house, its right cheek in shade.
  const [x, w] = [5, 34];
  b.shade(x + w, 34, 4, H - 62, 0.8);
  boards(b, x, 22, w, H - 50, [c.wall[0], c.wall[1], c.wall[3], c.wall[4], c.wall[4]]);
  b.rect(x + w - 4, 22, 4, H - 50, c.wall[1]);
  for (const i of [x, x + 16, x + w - 6]) b.rect(i, 24, 2, H - 52, c.trim[2]).vline(i, 24, H - 52, c.trim[4]);
  for (const [f, y] of [32, 71].entries()) {
    for (const i of [0, 1]) {
      const wx = x + 4 + i * 14;
      pane2(b, wx, y, 10, 23, 4 + f, c.sash);
      if (f === i) for (let j = 0; j < 9; j++) b.rect(wx + 1, y + 1 + j, 8, 1, j === 8 ? 0xc9a98c : 0xeed9b4, MAT.window + 4 + f);
      b.rect(wx - 1, y + 25, 12, 7, c.accent[2]).hline(wx - 1, y + 25, 12, c.accent[1]).line(wx, y + 31, wx + 9, y + 26, c.accent[3]);
    }
    b.rect(x - 1, y - 5, w + 2, 3, c.trim[2]).hline(x - 1, y - 5, w + 2, c.trim[4]).hline(x - 1, y - 3, w + 2, c.trim[1]);
  }
  b.rect(x - 1, H - 32, w + 2, 4, c.trim[2]).hline(x - 1, H - 32, w + 2, c.trim[4]).hline(x - 1, H - 29, w + 2, c.trim[1]);
  // A pointed cap with a sunflower in its gable.
  b.poly([[x - 1, 25], [x + 17, 2], [x + w + 1, 25]], c.accent[2]);
  slates(b, x, 4, w, 22, c.accent[2], c.accent[1], c.accent[3]);
  verge(b, x - 3, 25, x + 17, 1, x + w + 2, 25, c.trim);
  b.oval(x + 17, 17, 4, 4, c.trim[2]).oval(x + 17, 17, 2, 2, GILT[3]);
  casement(b, 49, 47, 12, 22, 8, c, 'peak', k === 0 ? 'bare' : 'drapes');
  flowers(b, 46, 71, 18, [RED, ROSE, GOLD][k]!);
  porch(b, 49, H - 24, 12, c, 2, 'peak');
  flight(b, 48, H, 14, 12, c);
  garage(b, 8, H - 23, 27, 23, c, 1);
});

/** Two sisters under two roofs. They have never agreed on a colour. */
const twins = house(72, 132, 96, [blue, rose, teal], (b, c, k) => {
  const H = b.h;
  const e = 36;
  const other = [butter, mint, chalk][k]!;
  for (const [x, q] of [[0, c], [36, other]] as const) {
    boards(b, x, e, 36, H - e, q.wall);
    b.vline(x, e, H - e, q.trim[3]).vline(x + 1, e, H - e, q.trim[2]).vline(x + 34, e, H - e, q.trim[2]).vline(x + 35, e, H - e, q.trim[1]);
    b.poly([[x + 1, e + 1], [x + 18, 6], [x + 35, e + 1]], q.accent[2]);
    slates(b, x, 6, 36, 32, q.accent[2], q.accent[1], q.accent[3]);
    verge(b, x, e, x + 18, 3, x + 35, e, q.trim);
    b.oval(x + 18, 23, 4.5, 4.5, q.trim[2]).oval(x + 18, 23, 3, 3, 0x5d7b96, MAT.window + 1 + (x >> 5)).hline(x + 15, 23, 6, q.trim[2]).vline(x + 18, 20, 6, q.trim[2]);
    b.rect(x, e + 2, 36, 3, q.trim[2]).hline(x, e + 2, 36, q.trim[4]).hline(x, e + 4, 36, q.trim[1]).hline(x, e + 5, 36, q.wall[1]);
    bay(b, q, { x: x + 4, y: e + 9, w: 28, floors: 1, h: 36, id: 4 + (x >> 5), side: 7, dress: [x ? 'drapes' : 'shade'] });
    b.rect(x, H - 3, 36, 3, mix(q.wall[1], q.wall[0], 0.4)).hline(x, H - 3, 36, q.wall[3]);
  }
  // They share one stair, and each has her own door at the top of it.
  porch(b, 20, H - 10, 11, c, 2);
  porch(b, 41, H - 10, 11, other, 3);
  for (let j = 0; j < 5; j++) b.hline(18, H - 10 + j * 2, 36, STEP[4]).hline(18, H - 9 + j * 2, 36, STEP[1]);
  b.rect(35, H - 15, 2, 15, STEP[3]).vline(36, H - 15, 15, STEP[1]).hline(34, H - 16, 4, STEP[4]);
  casement(b, 5, H - 30, 9, 13, 6, c, 'none', 'drapes');
  casement(b, 58, H - 30, 9, 13, 7, other, 'none', 'shade');
  shrub(b, 9, H, 6, 6, ROSE);
  shrub(b, 63, H, 6, 6, GOLD);
});

/** A barn roof, broken once on each side, and a porch as wide as the house. */
const dutch = house(72, 128, 70, [sage, cedar, blue], (b, c, k) => {
  const H = b.h;
  const e = 60;
  boards(b, 2, e, 68, H - e, c.wall);
  b.poly([[1, e], [9, 28], [36, 5], [63, 28], [71, e]], c.accent[2]);
  slates(b, 0, 4, 72, e - 3, c.accent[2], c.accent[1], c.accent[3]);
  for (const [d, r] of [[0, 4], [1, 3], [2, 2], [3, 1]] as const) {
    b.line(0, e - 2 + d, 8, 26 + d, c.trim[r]!).line(8, 26 + d, 35, 3 + d, c.trim[r]!);
    b.line(36, 3 + d, 63, 26 + d, c.trim[Math.max(1, r - 1)]!).line(63, 26 + d, 71, e - 2 + d, c.trim[Math.max(1, r - 1)]!);
  }
  roundWindow(b, 32, 16, 8, 10, 0, c);
  for (const [i, x] of [17, 30, 43].entries()) casement(b, x, 35, 10, 17, 4 + (i >> 1), c, 'none', (['drapes', 'bare', 'shade'] as const)[i]);
  flowers(b, 14, 55, 42, k === 0 ? ROSE : RED);
  // The porch: a deep shade, white columns, a swing seat.
  b.rect(2, e + 8, 68, H - e - 18, mix(c.wall[1], c.wall[2], 0.45));
  casement(b, 9, e + 16, 20, 22, 6, c, 'none', 'drapes');
  door(b, 47, H - 10, 12, 29, c.door, 2);
  b.hline(43, e + 13, 2, 0xffe2a0, MAT.glow);
  b.rect(0, e + 2, 72, 6, c.trim[2]).hline(0, e + 2, 72, c.trim[4]).hline(0, e + 7, 72, c.trim[1]).rect(2, e + 8, 68, 2, c.wall[0]);
  for (const x of [1, 35, 67]) b.rect(x, e + 8, 4, H - e - 18, c.trim[2]).vline(x, e + 8, H - e - 18, c.trim[4]).vline(x + 3, e + 8, H - e - 18, c.trim[1]);
  for (let x = 6; x < 34; x += 3) b.vline(x, H - 19, 9, c.trim[2]);
  b.hline(5, H - 20, 30, c.trim[4]).hline(5, H - 19, 30, c.trim[1]);
  b.rect(0, H - 10, 72, 10, STEP[2]).hline(0, H - 10, 72, STEP[4]);
  for (let y = H - 6; y < H; y += 3) b.hline(0, y, 72, STEP[1]);
  for (let j = 0; j < 5; j++) b.hline(43, H - 10 + j * 2, 20, STEP[4]).hline(43, H - 9 + j * 2, 20, STEP[1]);
  shrub(b, 9, H, 8, 7, k === 1 ? SNOW : ROSE);
  shrub(b, 26, H, 9, 6, k === 1 ? GOLD : -1);
});

/** Flat on top, so that somebody can have a garden in the sky. */
const pergola = house(72, 136, 96, [pink, dusk, cream], (b, c, k) => {
  const H = b.h;
  const e = 40;
  // Up there: posts and beams, a vine, tubs, and somebody with a can.
  b.rect(20, 12, 3, e - 12, c.trim[2]).vline(20, 12, e - 12, c.trim[4]).rect(62, 12, 3, e - 12, c.trim[2]).vline(62, 12, e - 12, c.trim[4]).vline(64, 12, e - 12, c.trim[1]);
  b.rect(15, 9, 54, 3, c.trim[2]).hline(15, 9, 54, c.trim[4]).hline(15, 11, 54, c.trim[1]);
  for (let x = 17; x < 68; x += 7) b.rect(x, 6, 3, 3, c.trim[1]).hline(x, 6, 3, c.trim[4]);
  for (const [x, y, r] of [[24, 11, 5], [32, 9, 5], [40, 10, 6], [21, 20, 4], [48, 9, 4]] as const) shrub(b, x, y + r, r, r * 0.9, k === 1 ? 0xb79ad8 : 0xd8558e);
  bust(b, 46, e + 4, 22, [{ shirt: 0x5b83b8, hair: 0x6a4038, style: 'bun' as const }, { shirt: 0xd9a45a, hair: 0xd8d0c8, style: 'cap' as const, hat: 0xf0c868 }, { shirt: 0x558a6a, hair: 0x3a2c3c, style: 'kerchief' as const, hat: 0xe0605a, skin: [0xa8704f, 0x7f4f3e, 0xb0604c] as const }][k]!);
  b.rect(53, 27, 6, 5, GOLD).hline(53, 27, 6, GILT[4]).vline(58, 28, 4, GILT[1]).line(59, 30, 61, 28, GILT[2]).line(59, 31, 62, 28, GILT[1]).rect(51, 28, 2, 3, GILT[1]);
  for (const [x, y] of [[62, 31], [64, 29], [63, 34]] as const) b.vline(x, y, 2, 0xbcd6de);
  box(b, 0, e, 72, H - e, c);
  foot(b, c);
  b.rect(0, e, 72, 5, c.trim[2]).hline(0, e, 72, c.trim[4]).hline(0, e + 4, 72, c.trim[1]).hline(0, e + 5, 72, c.wall[1]);
  for (const [x, f] of [[4, ROSE], [32, SNOW], [58, RED]] as const) {
    b.rect(x, e - 5, 9, 5, 0xb5654c).hline(x, e - 5, 9, 0xe0a07c).vline(x + 8, e - 4, 4, 0x8a4a48);
    shrub(b, x + 4.5, e - 5, 5, 4.5, f);
  }
  tree(b, 8, e - 5, 6, 17, 0xf0b840);
  // Four rooms with the same view.
  bay(b, c, { x: 35, y: e + 9, w: 34, floors: 1, h: 38, id: 4, side: 8, twin: true, dress: ['drapes'] });
  casement(b, 8, e + 16, 17, 20, 5, c, 'flat', 'shade');
  flowers(b, 5, e + 38, 23, k === 1 ? GOLD : RED);
  garage(b, 38, H - 23, 28, 23, c, 1);
  porch(b, 11, H - 12, 12, c, 2);
  flight(b, 10, H, 14, 6, c);
});

/** Six flats and one open stair in the middle of them: everybody meets everybody. */
const romeo = house(72, 162, 160, [cream, mint, coral], (b, c, k) => {
  const H = b.h;
  box(b, 0, 12, 72, H - 12, c);
  foot(b, c);
  cornice(b, 0, 0, 72, 15, c, 12);
  for (const x of [2, 48]) bay(b, c, { x, y: 17, w: 22, floors: 3, h: 38, id: x === 2 ? 4 : 10, side: 5, dress: x === 2 ? ['drapes', 'bare', 'shade'] : ['bare', 'shade', 'drapes'] });
  // The stair goes up behind arches, one way and then the other.
  for (const [f, y] of [20, 58, 96].entries()) {
    archway(b, 27, y, 18, 34, c.trim, c.wall[0]);
    const up = f % 2 === 0;
    for (let i = 0; i < 16; i++) {
      const s = y + 30 - Math.round((up ? i : 15 - i) * 1.1);
      b.vline(28 + i, s, 2, STEP[2]).rect(28 + i, s, 1, 1, STEP[4]).rect(28 + i, s + 2, 1, 1, STEP[0]);
    }
    b.rect(up ? 29 : 36, y + 11, 7, 10, c.door[1]).vline(up ? 29 : 36, y + 11, 10, c.door[2]).rect(up ? 31 : 38, y + 13, 3, 3, 0xffd68c, MAT.window + 16 + f);
    b.rect(25, y + 33, 22, 3, c.trim[2]).hline(25, y + 33, 22, c.trim[4]).hline(25, y + 35, 22, c.trim[1]);
    railing(b, 27, y + 25, 18, 9);
  }
  if (k === 0) art(b, 36, 76, CAT);
  shrub(b, 30, 54, 3, 3, RED);
  const t = c.trim;
  b.rect(24, H - 27, 24, 27, t[2]).vline(24, H - 27, 27, t[4]).vline(47, H - 27, 27, t[1]).hline(24, H - 27, 24, t[4]).rect(27, H - 24, 18, 24, c.wall[0]);
  for (let j = 0; j < 8; j++) b.hline(28 + (j >> 1), H - 2 - j * 2, 16 - (j >> 1) * 2, mix(STEP[3], c.wall[0], j * 0.09)).hline(28 + (j >> 1), H - 1 - j * 2, 16 - (j >> 1) * 2, mix(STEP[1], c.wall[0], j * 0.09));
  b.rect(32, H - 21, 8, 5, c.door[1]).rect(34, H - 20, 4, 3, 0xffd68c, MAT.window + 19);
  b.hline(35, H - 23, 2, 0xffe2a0, MAT.glow);
  for (const x of [4, 51]) garage(b, x, H - 23, 17, 23, c, x === 4 ? 1 : 2);
});

/** Beams, plaster and two roofs of different size: England, as seen from the bay. */
const tudor = house(72, 146, 92, [cream, chalk, rose], (b, c, k) => {
  const H = b.h;
  const [dark, wood, lit] = k ? [0x3c4a62, 0x51627c, 0x8398ac] : [0x4a3540, 0x6e4c48, 0xa67c60];
  b.poly([[0, 62], [22, 6], [45, 62], [72, 62], [72, H], [0, H]], c.wall[2]);
  // The small gable stands behind the big one.
  slope(b, [[30, 60], [54, 24], [72, 52], [72, 60]]);
  b.poly([[41, 62], [57, 36], [72, 60], [72, 64], [41, 64]], c.wall[2]);
  verge(b, 40, 60, 57, 33, 73, 60, [dark, wood, wood, lit, lit]);
  b.poly([[1, 62], [22, 8], [44, 62]], c.wall[2]);
  verge(b, 0, 62, 22, 3, 45, 62, [dark, wood, wood, lit, lit]);
  const beam = (x: number, y: number, w: number, h: number): void => {
    b.rect(x, y, w, h, wood);
    if (w > h) b.hline(x, y, w, lit).hline(x, y + h, w, c.wall[1]);
    else b.vline(x, y, h, lit).vline(x + w, y, h, c.wall[1]);
  };
  beam(13, 32, 19, 2);
  beam(21, 14, 3, 19);
  beam(4, 57, 38, 3);
  for (const x of [9, 34]) beam(x, 46, 2, 12);
  casement(b, 15, 38, 15, 16, 0, c, 'none', 'drapes');
  b.vline(22, 38, 16, c.trim[2]);
  beam(0, 62, 72, 3);
  for (const x of [1, 34, 44, 69]) beam(x, 65, 2, 30);
  for (const x of [48, 58]) casement(b, x, 70, 7, 18, 6, c, 'none', x === 48 ? 'shade' : 'bare');
  // Leaded glass in the big bay.
  b.rect(6, 67, 26, 26, c.trim[2]).hline(6, 67, 26, c.trim[4]).vline(31, 68, 25, c.trim[1]);
  glass(b, 8, 69, 22, 21, 4);
  for (let y = 0; y < 21; y++) for (let x = 0; x < 22; x++) if ((x + y) % 6 === 0 || (x - y + 60) % 6 === 0) b.px(8 + x, 69 + y, 0x93a8b0);
  for (const x of [15, 22]) b.vline(x, 69, 21, c.trim[2]);
  flowers(b, 5, 93, 28, RED);
  beam(0, 97, 72, 3);
  // Brick below, up to the knees of the house.
  const r = COATS.brick.wall;
  b.rect(0, 100, 72, H - 100, r[2]).vline(0, 100, H - 100, r[4]).vline(71, 100, H - 100, r[1]);
  slates(b, 0, 101, 72, H - 101, r[2], mix(r[2], r[1], 0.35), r[2]);
  garage(b, 6, H - 25, 28, 25, { ...c, accent: [dark, wood, wood, lit, lit] }, 1);
  archway(b, 49, H - 36, 14, 30, STEP, c.wall[0]);
  door(b, 50, H - 6, 12, 25, c.door, 2);
  for (let j = 0; j < 3; j++) b.hline(47 - j, H - 6 + j * 2, 18 + j * 2, STEP[4]).hline(47 - j, H - 5 + j * 2, 18 + j * 2, STEP[1]);
  b.hline(44, H - 26, 2, 0xffe2a0, MAT.glow).hline(43, H - 27, 4, IRON[2]);
  shrub(b, 41, H, 4, 9);
  for (let i = 0; i < 9; i++) for (let j = 0; j < 14 - i; j++) if ((i * 3 + j) % 4) b.px(71 - i, H - 34 + j * 2 + (i % 3), LEAF[(i + j) % 3 ? 2 : 3]);
});

/** A temple for one family: white columns, a pointed front, and geraniums where the gods would be. */
const temple = house(48, 96, 66, [chalk, butter, blue], (b, c, k) => {
  const H = b.h;
  boards(b, 2, 30, 44, H - 30, c.wall);
  b.poly([[2, 28], [24, 8], [46, 28]], c.accent[2]);
  slates(b, 2, 8, 44, 20, c.accent[2], c.accent[1], c.accent[3]);
  verge(b, 0, 27, 24, 4, 47, 27, c.trim);
  b.oval(24, 20, 4, 4, c.trim[2]).oval(24, 20, 2.6, 2.6, 0x5d7b96, MAT.window + 1);
  b.rect(0, 29, 48, 5, c.trim[2]).hline(0, 29, 48, c.trim[4]).hline(0, 33, 48, c.trim[1]);
  b.rect(3, 34, 42, H - 46, mix(c.wall[2], c.accent[1], 0.42)).rect(3, 34, 42, 2, c.wall[0]);
  casement(b, 7, 43, 13, 24, 4, c, 'none', k === 1 ? 'bare' : 'drapes');
  door(b, 28, H - 12, 12, 31, c.door, 2);
  b.hline(33, 45, 2, 0xffe2a0, MAT.glow);
  for (const x of [1, 22, 43]) {
    b.rect(x, 34, 4, H - 46, c.trim[2]).vline(x, 34, H - 46, c.trim[4]).vline(x + 3, 34, H - 46, c.trim[1]);
    b.rect(x - 1, 34, 6, 2, c.trim[3]).rect(x - 1, H - 14, 6, 2, c.trim[3]).hline(x - 1, 36, 6, c.trim[1]);
  }
  b.rect(0, H - 12, 48, 12, STEP[2]).hline(0, H - 12, 48, STEP[4]).hline(0, H - 7, 48, STEP[1]).vline(0, H - 11, 11, STEP[3]);
  for (let j = 0; j < 6; j++) b.hline(26, H - 12 + j * 2, 16, STEP[4]).hline(26, H - 11 + j * 2, 16, STEP[1]);
  shrub(b, 7, H, 6, 7, [ROSE, SNOW, GOLD][k]!);
  shrub(b, 18, H, 6, 6, [SNOW, ROSE, RED][k]!);
});

export const WOODEN: Readonly<Record<string, House>> = {
  'rh-slim': slim, 'rh-gablet': gablet, 'rh-catslide': catslide, 'rh-mansard': mansard, 'rh-stick': stick, 'rh-twins': twins,
  'rh-dutch': dutch, 'rh-pergola': pergola, 'rh-romeo': romeo, 'rh-tudor': tudor, 'rh-temple': temple,
};

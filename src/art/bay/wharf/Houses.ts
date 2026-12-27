import { DEEP, DOOR, PALE, ROOM, STONE, TRIM, awning, bust, flecks, frontDoor, glow, label, lamp, ledge, pane, pendant, sash, steps } from '../../BlockArt.ts';
import { MAT, mix, type Bitmap } from '../../Bitmap.ts';
import { TINY } from '../../Font.ts';
import { C, R, type Ramp } from '../../Palette.ts';
import type { House } from '../Pack.ts';
import { BLUE, BRICK, CRAB, CRUST, DRIFT, GLOOM, NAVY, ORANGE, RUST, SAND, SEA, WHITE, arch, battens, bulbs, clapboard, gable, lettering, pot, stilts } from './Tools.ts';
import { WORKS } from './Works.ts';

const mids = (coats: readonly Ramp[]): number[] => coats.map((r) => r[2]);
const TANNED = [0xd79a6c, 0xad7352, 0xd07a5a] as const;
const BROWN = [0xa8704f, 0x7f4f3e, 0xb0604c] as const;

// ------------------------------------------------------------------------------------ the front of a pier

const PIER: readonly Ramp[] = [WHITE, SEA, SAND];
const PIER_TRIM: readonly Ramp[] = [SEA, WHITE, RUST];

/** A plaster gate as proud as a railway station, and behind it nothing but a long wooden shed. */
const pier = (b: Bitmap, coat: number): void => {
  const r = PIER[coat]!;
  const t = PIER_TRIM[coat]!;
  // The parapet climbs to the middle in two steps and a curve.
  b.oval(48, 26, 21, 12, r[2]).rect(27, 24, 42, 10, r[2]).rect(14, 30, 68, 82, r[2]);
  for (let x = 27; x < 69; x++) for (let y = 12; y < 30; y++) if (b.mat(x, y) !== 0) {
    b.px(x, y, t[4]);
    b.px(x, y + 1, t[2]);
    b.px(x, y + 2, t[1]);
    break;
  }
  ledge(b, 14, 30, 13, 3, t, r[1]);
  ledge(b, 69, 30, 13, 3, t, r[1]);
  b.vline(47, 1, 14, WHITE[1]).vline(48, 1, 14, WHITE[4]).px(47, 0, C.taxi);
  b.px(48, 0, C.taxi);
  b.poly([[49, 2], [61, 3], [59, 5.5], [62, 9], [49, 8]], CRAB[2]).hline(49, 2, 11, CRAB[3]).hline(49, 7, 11, CRAB[1]);
  for (const x of [0, 80]) {
    b.rect(x, 34, 16, 78, mix(r[2], r[3], 0.7)).vline(x, 34, 78, r[4]).vline(x + 15, 34, 78, r[1]).vline(x + 14, 34, 78, mix(r[2], r[1], 0.5));
    ledge(b, x, 30, 16, 5, t, r[1]);
    b.rect(x + 4, 25, 8, 5, r[2]).hline(x + 4, 25, 8, r[4]).vline(x + 11, 25, 5, r[1]);
    sash(b, x + 4, 46, 8, 22, 8 + (x >> 4), t[1], 1, 3, DEEP);
    ledge(b, x + 3, 68, 10, 2, t, r[1]);
    lamp(b, x + 6, 78);
    b.rect(x, 104, 16, 8, t[1]).hline(x, 104, 16, t[3]);
  }
  if (coat !== 1) lettering(b, 48, 38, coat ? 'PIER 7' : 'PIER 3', 2, t[1], r[4]);
  else lettering(b, 48, 38, 'PIER 5', 2, WHITE[4], r[0]);
  b.hline(18, 55, 60, r[1]).hline(18, 56, 60, r[4]);
  // Through the gate one sees the whole shed and the morning at its other end.
  arch(b, 20, 60, 56, 52, 17, t[2]);
  arch(b, 21, 61, 55, 51, 16, t[1]);
  arch(b, 23, 63, 50, 49, 15, (i, j) => (j < 9 ? GLOOM[0] : i < 13 - j * 0.1 || i > 36 + j * 0.1 ? GLOOM[1] : GLOOM[0]));
  b.rect(37, 83, 22, 18, 0xf6c7ae).rect(37, 83, 22, 5, 0xe0a8bd).rect(37, 95, 22, 6, 0x6f86ad).hline(39, 97, 8, 0xf6d6c4).hline(48, 99, 7, 0xf6d6c4);
  b.vline(51, 86, 10, GLOOM[1]).line(51, 87, 56, 95, GLOOM[1]).hline(47, 95, 10, GLOOM[1]).hline(48, 96, 8, GLOOM[1]);
  for (const k of [0, 1, 2]) b.line(25 + k * 6, 76 - k * 2, 36, 82, GLOOM[2]).line(70 - k * 6, 76 - k * 2, 59, 82, GLOOM[2]);
  b.poly([[37, 101], [59, 101], [70, 112], [26, 112]], 0x6b5a6c).poly([[43, 101], [53, 101], [57, 112], [39, 112]], 0xa98488);
  for (const x of [33, 62]) b.rect(x, 80, 2, 24, GLOOM[2]);
  glow(b, 47, 73, 3, 2);
  b.vline(48, 66, 7, GLOOM[2]);
  pot(b, 24, 105, ORANGE[2]);
  pot(b, 25, 98);
  b.rect(62, 101, 10, 11, DRIFT[2]).frame(62, 101, 10, 11, DRIFT[0]).line(63, 102, 70, 110, DRIFT[1]);
};

// ------------------------------------------------------------------------------ fish restaurant on stilts

const FISH: readonly Ramp[] = [WHITE, SEA, BLUE, RUST];
const FISH_TRIM: readonly Ramp[] = [CRAB, WHITE, WHITE, WHITE];
const FISH_WORD = ['CRAB', 'FISH', 'CLAMS', 'PRAWN'] as const;

const hangingFish = (b: Bitmap, x: number, y: number, c: number): void => {
  b.art(x, y, ['l.l', '.c.', 'lcc', 'lcc', 'lcd', 'lcd', '.c.', '.k.'], { c, l: mix(c, C.paper, 0.6), d: mix(c, C.navy, 0.35), k: 0x2c3452 });
};

const onStilts = (b: Bitmap, coat: number): void => {
  const r = FISH[coat]!;
  const t = FISH_TRIM[coat]!;
  // Gable with a round window, and a tin fish that knows where the wind comes from.
  b.poly([[36, 18], [68, 47], [4, 47]], r[2]);
  for (let y = 25; y < 47; y += 4) for (let x = 4; x < 68; x++) if (b.get(x, y) === r[2]) b.px(x, y, mix(r[2], r[1], 0.5));
  clapboard(b, 4, 46, 64, 62, r);
  gable(b, 0, 15, 72, 48, coat === 0 ? NAVY : DRIFT);
  b.oval(36, 36, 6, 6, t[1]).oval(36, 36, 5, 5, t[3]).oval(36, 36, 4, 4, DEEP[1], MAT.window + 11).line(34, 33, 38, 38, DEEP[3], MAT.window + 11).hline(32, 36, 8, t[3]).vline(35, 32, 8, t[3]);
  b.vline(36, 7, 10, GLOOM[2]).art(29, 2, ['.....yy.......', 'y..yyYYyy.....', 'yyyYYYYYkyy...', 'y..ooYYoo.....', '.....oo.......'], { y: 0xd6a24c, Y: 0xf4cf7e, o: 0x9a6a45, k: GLOOM[0] });
  // The word on the wall.
  const face = coat === 0 ? CRAB : NAVY;
  b.rect(4, 49, 64, 19, face[1]).frame(4, 49, 64, 19, face[3]).hline(4, 67, 64, face[0]).hline(4, 68, 64, r[1]);
  lettering(b, 36, 52, FISH_WORD[coat]!, 2, 0xfff0cf, face[0], MAT.glow);
  // Tables behind the glass, a lamp over each.
  pane(b, 27, 80, 37, 20, 12, t, ROOM);
  for (const x of [35, 46, 57]) pendant(b, x, 80, 82);
  bust(b, 40, 98, 12, { shirt: coat === 1 ? 0xd9784f : 0x4f8a86, hair: 0x4a3340, style: 'bun' });
  bust(b, 53, 98, 12, { shirt: 0xe0b45a, hair: 0x8a5a3c, skin: TANNED, left: true });
  b.hline(29, 97, 33, C.cream).hline(29, 98, 33, WHITE[1]).rect(44, 95, 5, 2, CRAB[2]);
  frontDoor(b, 8, 108, coat === 0 ? DOOR.blue : DOOR.wine, 13, 'glass', 14, 28);
  awning(b, 5, 71, 62, 8, coat === 0 ? CRAB : coat === 3 ? SEA : NAVY, WHITE, 5);
  // The deck, and the tide line under it.
  b.rect(0, 108, 72, 4, DRIFT[2]).hline(0, 108, 72, DRIFT[4]).hline(0, 111, 72, DRIFT[0]);
  stilts(b, 0, 112, 72, 16, 17);
  steps(b, 7, 17, 9, DRIFT, 128);
  b.vline(6, 100, 28, WHITE[3]).vline(24, 100, 28, WHITE[1]).hline(24, 100, 48, WHITE[3]);
  for (let x = 28; x < 72; x += 5) b.vline(x, 101, 7, WHITE[2]);
  // Lunch for somebody who has all the time in the world.
  for (const [x, c] of [[43, 0x8fb0c4], [48, 0xe0866a], [53, 0x8fb0c4]] as const) hangingFish(b, x, 111, c);
  b.art(58, 119, ['.#..#..', '.####..', '.y#y#..', '.####..', '..####.', '..####.', '..#.###', '..#.###', '..#.###'], { '#': 0xe39a55, y: 0x2a3352 });
};

// ------------------------------------------------------------------------------------------- the cannery

const CANNERY: readonly Ramp[] = [BRICK, [0x7c7284, 0xb6a7a2, 0xdccdb6, 0xe9dcc4, 0xfcf1da], [0x40304a, 0x633b50, 0x844e58, 0x986470, 0xc09394]];

/** The same hall twice in a street is a row of works, as long as every one has a sign of its own. The same goes for the others below. */
const CANNERY_WORD = ['CANNERY', 'SMOKERY', 'SALMON'] as const;
const cannery = (b: Bitmap, coat: number): void => {
  const r = CANNERY[coat]!;
  const ink = coat === 1 ? 0x8c4a45 : 0xf4dfb8;
  // The chimney is what the boats steer by.
  const c = coat === 1 ? BRICK : r;
  for (let y = 6; y < 72; y++) {
    const half = 5 + (y > 24 ? 1 : 0) + (y > 48 ? 1 : 0);
    b.hline(76 - half, y, half * 2, c[2]).hline(76 - half, y, 2, c[3]).hline(76 + half - 3, y, 3, c[1]);
  }
  b.rect(69, 4, 14, 3, c[2]).hline(69, 4, 14, c[4]).hline(69, 6, 14, c[0]).rect(70, 1, 12, 3, c[1]).hline(70, 1, 12, c[3]);
  for (const y of [12, 26, 44]) b.hline(70, y, 12, c[0]);
  b.rect(71, 15, 10, 6, WHITE[2]).hline(71, 15, 10, WHITE[4]);
  b.rect(0, 64, 96, 104, r[2]);
  // Corbels under the parapet, a low gable in the middle.
  b.poly([[26, 64], [48, 54], [70, 64]], r[2]);
  for (const d of [0, 1]) b.line(48, 54 + d, 26, 64 + d, d ? STONE[1] : STONE[4]).line(48, 54 + d, 70, 64 + d, d ? STONE[1] : STONE[3]);
  b.rect(0, 63, 27, 3, STONE[2]).hline(0, 63, 27, STONE[4]).rect(69, 63, 27, 3, STONE[2]).hline(69, 63, 27, STONE[4]);
  b.oval(48, 61, 3, 3, r[0]).oval(48, 61, 2, 2, PALE[2]);
  for (let x = 2; x < 94; x += 6) b.rect(x, 67, 3, 3, r[1]).hline(x, 67, 3, r[3]);
  b.hline(0, 71, 96, r[1]);
  lettering(b, 48, 74, CANNERY_WORD[coat]!, 2, ink, r[1]);
  flecks(b, 31 + coat, 40, r, 2, 90, 94, 166);
  const window = (x: number, y: number, w: number, h: number, id: number): void => {
    arch(b, x - 2, y - 2, w + 4, h + 2, 5, r[1]);
    arch(b, x, y, w, h, 4, (i, j) => (i % 5 === 4 || j % 6 === 5 ? TRIM[2] : i + j < 7 ? DEEP[3] : i + j < 12 ? DEEP[2] : DEEP[1]), MAT.window + id);
    for (let j = 3; j < h; j++) for (let i = 0; i < w; i++) if (i % 5 === 4 || j % 6 === 5) b.px(x + i, y + j, TRIM[1]);
    ledge(b, x - 2, y + h, w + 4, 2, STONE, r[1]);
  };
  [6, 29, 53, 76].forEach((x, i) => window(x, 95, 14, 19, 14 + i));
  b.rect(0, 118, 96, 3, STONE[2]).hline(0, 118, 96, STONE[4]).hline(0, 120, 96, STONE[1]).hline(0, 121, 96, r[1]);
  window(7, 130, 14, 24, 18);
  window(75, 130, 14, 24, 19);
  // The gate, and the courtyard with its lamps and its old olive tree.
  arch(b, 27, 125, 42, 43, 15, STONE[1]);
  arch(b, 28, 126, 40, 42, 14, STONE[3]);
  for (let i = 0; i < 40; i += 5) for (let j = 0; j < 16; j++) if (b.get(28 + i, 126 + j) === STONE[3]) b.px(28 + i, 126 + j, STONE[1]);
  arch(b, 31, 129, 34, 39, 12, (_, j) => (j < 21 ? 0xd9a3a6 : 0xb98079));
  b.rect(31, 146, 10, 22, 0x8a5560).rect(55, 143, 10, 25, 0x74475a).rect(33, 149, 5, 6, 0xffdc98, MAT.window + 20).rect(57, 147, 5, 6, 0xffdc98, MAT.window + 21);
  b.rect(31, 162, 34, 6, 0xb79c98).rect(47, 152, 2, 11, DRIFT[0]).oval(48, 148, 8, 6, R.olive[1]).oval(46, 146, 6, 4, R.olive[3]).oval(51, 149, 4, 3, R.olive[2]);
  bulbs(b, 33, 137, 63, 137, 3, 5);
  b.rect(0, 163, 27, 5, r[1]).rect(69, 163, 27, 5, r[1]).hline(0, 163, 27, r[3]).hline(69, 163, 27, r[3]);
};

// -------------------------------------------------------------------------------------------- the bakery

const BAKERY: readonly Ramp[] = [SAND, BLUE, [0x7f5665, 0xb98088, 0xe3ada2, 0xecc0b2, 0xfbe0ce]];
/** Sourdough with a face. */
const TURTLE = ['.....wwwww......', '...wOOdOOOo.....', '..wOdOOOdOOo.ww.', '.wOOOdOdOOOowOkO', '.OdOOOdOOOdoOOOO', '.oooooooooooOOo.', '..OO.....OO.....'] as const;
const CROCODILE = ['..................wO.......', '....w..w..w..w..wwOkO......', '..wwOwwOwwOwwOwwOOOOOOwwwww', '.wOOOdOOOdOOOdOOOOOOOOOOOOO', 'wOOOOOOOOOOOOOOOOOOdWdWdWdW', 'oooooooooooooooooooOOOOOOOo', '...OO........OO............'] as const;
const LOAF = { O: CRUST[2], o: CRUST[1], d: CRUST[0], k: 0x3a2c3c, w: CRUST[4], W: 0xfffaf0 };

const BAKERY_WORD = ['BREAD', 'ROLLS', 'PIES'] as const;
const bakery = (b: Bitmap, coat: number): void => {
  const r = BAKERY[coat]!;
  const t = coat === 0 ? RUST : WHITE;
  // A curved gable, as if the dough had risen.
  b.rect(0, 20, 72, 96, r[2]).oval(36, 21, 20, 15, r[2]);
  for (let x = 0; x < 72; x++) for (let y = 4; y < 24; y++) if (b.mat(x, y) !== 0) {
    b.px(x, y, t[4]);
    b.px(x, y + 1, t[3]);
    b.px(x, y + 2, t[1]);
    b.px(x, y + 3, mix(r[1], r[2], 0.4));
    break;
  }
  b.vline(0, 22, 94, r[4]).vline(1, 23, 93, r[3]).vline(71, 22, 94, r[1]);
  // An ear of wheat in the gable.
  b.art(32, 12, ['...y...', '..yYy..', '.y.y.y.', '.yYyYy.', '.y.y.y.', '.yYyYy.', '..y.y..', '...o...', '...o...'], { y: 0xc98a3e, Y: 0xf6d383, o: 0x9a6a45 });
  for (const [x, id] of [[8, 22], [45, 23]] as const) {
    b.rect(x - 2, 29, 23, 25, t[2]).hline(x - 2, 29, 23, t[4]).vline(x + 20, 30, 24, t[1]);
    sash(b, x, 31, 19, 21, id, t[1], 2, 2, DEEP);
    ledge(b, x - 3, 53, 25, 2, t, r[1]);
  }
  b.rect(31, 34, 10, 15, 0xeadcc4).hline(32, 33, 8, 0xeadcc4).vline(40, 35, 14, 0xb8a59c).hline(31, 49, 10, 0xb8a59c).hline(33, 40, 5, 0x5c78a4).hline(33, 42, 5, 0x5c78a4);
  b.rect(2, 58, 68, 19, RUST[0]).frame(2, 58, 68, 19, CRUST[2]).hline(2, 77, 68, r[1]);
  lettering(b, 36, 61, BAKERY_WORD[coat]!, 2, 0xffe3a6, 0x3f2a3a, MAT.glow);
  // The window everybody stops at.
  pane(b, 4, 81, 46, 26, 24, t, ROOM);
  glow(b, 4, 81, 46, 1, 0xffdf9e);
  bust(b, 26, 98, 16, { shirt: 0xf3ead8, hair: 0x5a3a3a, style: 'toque', hat: 0xf6efe0, apron: 0xe7d8c0, ...(coat === 1 ? { skin: BROWN } : {}) });
  b.rect(4, 91, 13, 1, R.wood[3]).rect(37, 91, 13, 1, R.wood[3]);
  for (const x of [5, 9, 13, 38, 42, 46]) b.rect(x, 88, 3, 3, CRUST[2]).hline(x, 88, 3, CRUST[4]);
  b.rect(4, 107, 46, 2, R.wood[4]).hline(4, 106, 46, 0xf3ead8);
  b.art(5, 99, TURTLE, LOAF).art(22, 99, CROCODILE, LOAF);
  b.rect(0, 109, 52, 7, t[1]).hline(0, 109, 52, t[3]).hline(0, 115, 52, t[0]);
  frontDoor(b, 54, 116, coat === 1 ? DOOR.mustard : DOOR.green, 25, 'glass', 14, 30);
  b.rect(57, 94, 8, 6, WHITE[4]).hline(58, 96, 6, CRAB[1]).hline(58, 98, 4, CRAB[1]);
  b.rect(52, 80, 18, 4, t[2]).hline(52, 80, 18, t[4]).hline(52, 83, 18, t[1]);
};

// -------------------------------------------------------------------------------------------- the arcade

const ARCADE: readonly Ramp[] = [NAVY, RUST, SEA];

const arcade = (b: Bitmap, coat: number): void => {
  const r = ARCADE[coat]!;
  // A sunburst over the door, as on a fairground.
  b.rect(0, 26, 84, 74, r[2]).vline(0, 26, 74, r[4]).vline(83, 26, 74, r[1]);
  for (let y = 2; y < 27; y++) for (let x = 14; x < 70; x++) {
    const u = x + 0.5 - 42;
    const v = 27 - y;
    const d = Math.hypot(u, v * 1.12);
    if (d > 27.5) continue;
    const ray = Math.floor((Math.atan2(v, u) / Math.PI) * 11) % 2 === 0;
    b.px(x, y, d > 26 ? 0xf6d383 : ray ? (coat === 1 ? SAND[2] : CRAB[2]) : 0xf6e2b8);
  }
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI;
    b.rect(Math.round(41.5 + Math.cos(a) * 25), Math.round(26 - Math.sin(a) * 22.5), 2, 2, 0xfff1c0, MAT.glow);
  }
  b.rect(0, 24, 84, 23, r[1]).hline(0, 24, 84, 0xf6d383).hline(0, 46, 84, r[0]).hline(0, 25, 84, r[0]);
  lettering(b, 42, 28, 'ARCADE', 2, 0xffe7a8, r[0], MAT.neon + 5);
  for (let x = 2; x < 84; x += 6) b.px(x, 44, 0xffe9ab, MAT.glow);
  // Open to the street: machines with lit faces.
  b.rect(4, 50, 76, 50, GLOOM[0]).rect(4, 50, 76, 3, r[0]).rect(4, 92, 76, 8, GLOOM[2]).hline(4, 92, 76, 0x55607f);
  [[32, 0x68d3d5, CRAB], [45, 0xffc54e, SEA], [58, 0xef8fb0, NAVY]].forEach(([x, glowing, c]) => {
    const [px, light, body] = [x as number, glowing as number, c as Ramp];
    b.rect(px, 60, 11, 36, body[2]).vline(px, 60, 36, body[3]).vline(px + 10, 60, 36, body[1]).hline(px, 60, 11, body[4]);
    b.rect(px + 2, 62, 7, 3, 0xfff1c8, MAT.glow).rect(px + 2, 67, 7, 7, mix(light, C.navy, 0.45), MAT.glow).rect(px + 3, 69, 2, 2, light, MAT.glow).rect(px + 6, 71, 2, 1, C.paper, MAT.glow);
    b.poly([[px - 1, 77], [px + 11, 77], [px + 12, 81], [px - 1, 81]], body[3]).px(px + 3, 78, C.taxi);
    b.px(px + 7, 78, C.paper);
    b.rect(px + 4, 85, 3, 4, body[0]);
  });
  // She has told fortunes for a penny since the ferries had paddles.
  b.rect(7, 55, 21, 45, R.wood[2]).vline(7, 55, 45, R.wood[4]).vline(27, 55, 45, R.wood[0]).hline(7, 55, 21, 0xf6d383);
  b.rect(9, 57, 17, 6, R.plum[1]);
  label(b, 9, 58, 17, 'FATE', 0xffe3a6, TINY, MAT.glow);
  b.rect(9, 64, 17, 22, 0x4a3a66).rect(9, 64, 17, 2, 0xffe3a6, MAT.glow).poly([[9, 66], [13, 66], [9, 78]], CRAB[1]).poly([[26, 66], [22, 66], [26, 78]], CRAB[1]);
  b.art(12, 67, ['...ttttt...', '..tttyttt..', '..tSSSSSt..', '..tSkSkSt..', '..tSrSrSt..', '.tt.SmS.tt.', '.tTTTTTTTt.', 'tTTyTTTyTTt', 'tTTTTTTTTTt', 'SS.lccl..SS', '..lccccl...'], { t: R.teal[2], T: R.teal[1], y: 0xf6d383, S: 0xf0c49c, k: 0x2a2440, r: 0xe58a78, m: 0x9a4a50, l: 0xd8f0f0, c: 0x8fd0d8 });
  for (const [x, y] of [[16, 76], [17, 77], [18, 76]] as const) b.px(x, y, 0xe6fbff, MAT.glow);
  b.rect(9, 86, 17, 2, R.wood[4]).rect(11, 90, 13, 7, R.wood[1]).rect(16, 91, 3, 4, 0xf6d383);
  // Striped stall cloth at the right, prizes above it.
  for (let i = 0; i < 8; i++) b.rect(72 + i, 53, 1, 47, i % 4 < 2 ? 0xf0dcb8 : CRAB[2]);
  b.shade(78, 53, 2, 47, 0.75);
};

// ------------------------------------------------------------------------------------------ the net lofts

const LOFT: readonly Ramp[] = [RUST, WHITE, NAVY, SEA];
const LOFT_WORD = ['ICE', 'BAIT', 'SAIL', 'ROPE'] as const;

const loft = (b: Bitmap, coat: number): void => {
  const r = LOFT[coat]!;
  const t = coat === 1 ? NAVY : WHITE;
  // A barn roof, broken once on each side.
  b.poly([[24, 6], [37, 14], [47, 34], [47, 36], [1, 36], [1, 34], [11, 14]], r[2]);
  battens(b, 1, 34, 46, 84, r, 5);
  for (let y = 8; y < 35; y++) for (let x = 1; x < 47; x++) if (b.get(x, y) === r[2] && x % 5 === 4) b.px(x, y, mix(r[2], r[1], 0.6));
  b.vline(1, 34, 84, r[4]).vline(46, 34, 84, r[1]);
  for (const [d, c] of [[0, DRIFT[4]], [1, DRIFT[2]], [2, DRIFT[0]]] as const) {
    b.line(23, 4 + d, 10, 12 + d, c).line(10, 12 + d, 0, 34 + d, c).line(24, 4 + d, 37, 12 + d, c).line(37, 12 + d, 47, 34 + d, c);
  }
  // Loading door, hoist, and yesterday's nets.
  b.rect(15, 22, 18, 24, GLOOM[0]).frame(14, 21, 20, 26, t[2]).hline(14, 21, 20, t[4]);
  b.rect(8, 22, 6, 24, t[2]).vline(8, 22, 24, t[4]).line(9, 23, 13, 45, t[1]).rect(34, 22, 6, 24, t[2]).vline(39, 22, 24, t[1]).line(38, 23, 34, 45, t[1]);
  b.rect(22, 14, 3, 5, DRIFT[1]).rect(20, 13, 8, 2, DRIFT[3]).vline(24, 19, 12, 0xd8c49a).rect(23, 30, 3, 3, GLOOM[2]);
  for (let y = 33; y < 60; y++) {
    const half = 5 + Math.round(Math.min(y - 33, 8) * 0.6);
    for (let x = 24 - half; x < 24 + half; x++) b.px(x, y, (x + y) % 4 === 0 || (x - y + 80) % 4 === 0 ? 0x5fa89c : y > 52 && (x + y) % 3 ? r[1] : 0x35606c);
  }
  for (const [x, y, c] of [[17, 52, ORANGE[2]], [23, 57, C.cream], [29, 51, ORANGE[2]]] as const) b.oval(x, y, 2, 2, c).px(x - 1, y - 1, C.paper);
  b.rect(1, 63, 46, 18, t[1]).frame(1, 63, 46, 18, t[3]).hline(1, 81, 46, r[0]);
  lettering(b, 24, 65, LOFT_WORD[coat]!, 2, coat === 1 ? 0xffe9bc : NAVY[1], coat === 1 ? t[0] : t[3]);
  frontDoor(b, 6, 118, coat === 0 ? DOOR.green : DOOR.wine, 26, 'glass', 14, 30);
  sash(b, 26, 88, 16, 15, 27, t[1], 2, 2, ROOM);
  ledge(b, 25, 103, 18, 2, t, r[1]);
  pot(b, 28, 111, coat === 0 ? C.taxi : ORANGE[2]);
  lamp(b, 22, 84);
};

// ---------------------------------------------------------------------------------- chowder in a loaf of bread

const GRILL: readonly Ramp[] = [WHITE, SEA, NAVY];

const grill = (b: Bitmap, coat: number): void => {
  const r = GRILL[coat]!;
  const shingle = coat === 1 ? RUST : DRIFT;
  // On the roof, as big as a rowing boat: the soup.
  b.art(38, 0, ['....w......w....', '...w......w.....', '...w..w...w.....', '....w..w...w....', '.....w.w...w....'], { w: 0xf6e6da });
  b.oval(48, 17, 19, 12, CRUST[1]).oval(47, 16, 18, 11, CRUST[2]).oval(43, 17, 11, 7, CRUST[3]);
  b.oval(48, 10, 17, 5, CRUST[0]).oval(48, 10, 16, 4.4, CRUST[4]).oval(48, 10, 14, 3.4, 0xfbeed2);
  for (const [x, y, c] of [[40, 9, 0xe9a05a], [47, 11, 0xc9b9a9], [53, 9, 0xe9a05a], [44, 10, 0x8fae62], [57, 10, 0xc9b9a9]] as const) b.rect(x, y, 3, 1, c);
  b.line(33, 15, 37, 23, CRUST[1]).line(43, 17, 45, 25, CRUST[1]).line(53, 17, 53, 25, CRUST[1]);
  b.line(62, 9, 74, 1, 0xc3cbd0).line(62, 10, 75, 1, 0x7f8db0).rect(73, 0, 3, 2, 0xe8e6dc);
  // A long hipped roof over glass from wall to wall.
  b.poly([[14, 25], [82, 25], [96, 41], [0, 41]], shingle[2]).hline(14, 25, 68, shingle[4]);
  for (let y = 29; y < 41; y += 4) for (let x = 0; x < 96; x++) if (b.get(x, y) === shingle[2]) b.px(x, y, (x + y) % 5 === 0 ? shingle[3] : shingle[1]);
  b.hline(0, 41, 96, shingle[0]).hline(0, 40, 96, shingle[3]);
  b.rect(1, 42, 94, 56, r[2]).vline(1, 42, 56, r[4]).vline(94, 42, 56, r[1]);
  b.rect(3, 43, 90, 18, CRAB[1]).hline(3, 43, 90, CRAB[3]).hline(3, 60, 90, CRAB[0]);
  lettering(b, 48, 45, 'CHOWDER', 2, 0xfff0cf, CRAB[0], MAT.glow);
  pane(b, 5, 64, 64, 22, 28, r, ROOM);
  for (const x of [20, 36, 53]) b.vline(x, 64, 22, r[1]).vline(x + 1, 64, 22, r[3]);
  for (const x of [12, 28, 45, 61]) pendant(b, x, 64, 67, 0xffd98e);
  bust(b, 13, 84, 13, { shirt: 0xc65a4a, hair: 0x3a2c3c, skin: BROWN });
  bust(b, 29, 84, 13, { shirt: 0x5c8a6a, hair: 0xd8b070, style: 'long', left: true });
  bust(b, 45, 84, 13, { shirt: 0xe0b45a, hair: 0x6a4a48, beard: true });
  bust(b, 61, 84, 14, { shirt: 0xf3ead8, hair: 0x5a3a3a, style: 'toque', hat: 0xf6efe0, left: true });
  for (const x of [18, 38, 53]) b.rect(x, 81, 6, 3, CRUST[2]).hline(x, 81, 6, 0xfbeed2);
  b.rect(5, 84, 64, 2, C.cream).hline(5, 86, 64, r[1]);
  battens(b, 1, 88, 94, 10, r, 4);
  b.hline(1, 87, 94, r[4]).hline(1, 97, 94, r[0]);
  frontDoor(b, 75, 98, coat === 2 ? DOOR.mustard : DOOR.blue, 29, 'glass', 16, 32);
  lamp(b, 71, 68);
  for (const x of [4, 30, 56]) {
    b.rect(x, 91, 12, 7, RUST[1]).hline(x, 91, 12, RUST[3]).rect(x + 1, 88, 10, 3, R.park[2]).hline(x + 2, 87, 8, C.mint);
    b.px(x + 3, 88, CRAB[2]);
    b.px(x + 8, 88, CRAB[2]);
  }
};

// ------------------------------------------------------------------------------- rooms with a view of the bay

const HOTEL: readonly Ramp[] = [BLUE, [0x7f5665, 0xb98088, 0xe3ada2, 0xecc0b2, 0xfbe0ce], SAND, [0x4b4a78, 0x716ea0, 0x9d97c0, 0xb3add0, 0xdcd3e4]];

/** Two storeys of bay windows under one heavy cornice: that is how this town builds, down to the harbour. */
const HOTEL_WORD = ['HOTEL', 'ROOMS', 'INN', 'LODGE'] as const;
const hotel = (b: Bitmap, coat: number): void => {
  const r = HOTEL[coat]!;
  const t = WHITE;
  b.rect(0, 22, 72, 128, r[2]).vline(0, 22, 128, r[4]).vline(71, 22, 128, r[1]);
  // Cornice on brackets, a small gable with a sun in it.
  b.poly([[20, 14], [36, 3], [52, 14]], t[2]).line(35, 2, 18, 14, t[4]).line(36, 2, 53, 14, t[3]).rect(30, 10, 12, 4, 0xf0c968).rect(33, 8, 6, 2, 0xf0c968).hline(30, 13, 12, 0xb98a45);
  b.rect(0, 14, 72, 5, t[2]).hline(0, 14, 72, t[4]).hline(0, 18, 72, t[1]).rect(0, 19, 72, 3, r[1]);
  for (let x = 2; x < 72; x += 7) b.rect(x, 19, 3, 5, t[3]).vline(x + 2, 19, 5, t[1]);
  for (const [k, x] of [[0, 5], [1, 41]] as const) {
    for (const [f, y] of [[0, 27], [1, 65]] as const) {
      // One bay: a broad front, two slanting cheeks.
      b.rect(x, y, 26, 37, r[1]).rect(x, y, 5, 37, r[3]).rect(x + 5, y, 16, 37, mix(r[2], r[3], 0.6));
      b.rect(x - 1, y, 28, 3, t[2]).hline(x - 1, y, 28, t[4]).hline(x, y + 3, 26, r[1]);
      sash(b, x + 6, y + 6, 14, 20, 32 + k * 2 + f, t[2], 1, 2, DEEP);
      sash(b, x + 1, y + 7, 4, 18, 32 + k * 2 + f, t[3], 1, 2, PALE);
      sash(b, x + 21, y + 7, 4, 18, 32 + k * 2 + f, t[1], 1, 2, DEEP);
      b.rect(x + 7, y + 29, 12, 5, r[2]).hline(x + 7, y + 29, 12, r[1]).hline(x + 7, y + 33, 12, r[4]);
    }
    b.poly([[x, 102], [x + 26, 102], [x + 21, 106], [x + 5, 106]], r[1]).hline(x, 102, 26, t[3]);
  }
  b.rect(2, 107, 68, 18, NAVY[1]).frame(2, 107, 68, 18, 0xd6a24c);
  lettering(b, 36, 109, HOTEL_WORD[coat]!, 2, 0xfff0cf, NAVY[0], MAT.glow);
  b.rect(0, 126, 72, 24, mix(r[1], r[2], 0.5));
  frontDoor(b, 28, 150, coat === 3 ? DOOR.mustard : DOOR.wine, 36, 'double', 17, 24);
  for (const x of [6, 50]) {
    sash(b, x, 129, 16, 14, 37, t[2], 2, 1, ROOM);
    ledge(b, x - 1, 143, 18, 2, t, r[0]);
  }
  lamp(b, 24, 131);
  lamp(b, 46, 131);
};

const BATHS: readonly Ramp[] = [WHITE, [0x86737f, 0xbfa8a4, 0xe9d2bd, 0xf2dfca, 0xfff3de]];

/** A bathhouse that would rather have been an ocean liner: decks, rails, portholes and round corners. */
const BATHS_WORD = ['BATHS', 'SWIM'] as const;
const baths = (b: Bitmap, coat: number): void => {
  const r = BATHS[coat]!;
  const t = coat ? CRAB : SEA;
  const deck = (x: number, y: number, w: number, h: number): void => {
    for (let j = 0; j < h; j++) {
      const cut = Math.max(0, [5, 3, 2, 1, 1][j] ?? 0);
      b.hline(x + cut, y + j, w - cut * 2, j === 0 ? r[4] : j > h - 3 ? r[1] : r[2]).hline(x + cut, y + j, 4, r[4]).hline(x + w - cut - 7, y + j, 7, j === 0 ? r[3] : r[1]);
    }
    // The rail over it.
    b.hline(x + 5, y - 5, w - 10, r[3]);
    for (let i = x + 5; i < x + w - 4; i += 6) b.vline(i, y - 5, 5, r[1]);
  };
  for (const [x, h] of [[30, 16], [62, 12]] as const) b.vline(x, 20 - h, h, r[1]).poly([[x + 1, 20 - h], [x + 10, 22 - h], [x + 1, 25 - h]], x === 30 ? CRAB[2] : NAVY[2]);
  deck(28, 20, 40, 14);
  deck(14, 34, 68, 18);
  deck(0, 52, 96, 38);
  for (let i = 0; i < 4; i++) b.oval(36 + i * 8, 27, 2.5, 2.5, t[1]).oval(36 + i * 8, 27, 1.6, 1.6, DEEP[2], MAT.window + 40);
  b.rect(20, 40, 54, 7, t[1]).rect(21, 41, 52, 5, DEEP[1], MAT.window + 41).hline(21, 41, 52, DEEP[2], MAT.window + 41);
  for (let x = 29; x < 72; x += 9) b.vline(x, 41, 5, r[3]);
  b.rect(1, 55, 94, 2, t[2]).hline(1, 58, 94, t[2]);
  lettering(b, 48, 61, BATHS_WORD[coat]!, 2, t[1], r[4]);
  b.rect(38, 76, 20, 14, GLOOM[0]);
  frontDoor(b, 39, 90, coat ? DOOR.blue : DOOR.green, 42, 'double', 18, 14);
  for (const x of [8, 18, 28, 64, 74, 84]) b.oval(x, 82, 3.5, 3.5, t[1]).oval(x, 82, 2.5, 2.5, DEEP[2], MAT.window + 43);
  b.rect(34, 74, 28, 2, r[4]).hline(34, 76, 28, r[1]);
};

/** They smoke, salt, bake and mend, and upstairs somebody sleeps through it all. */
export const HOUSES: Readonly<Record<string, House>> = {
  'fw-pier': { w: 96, h: 112, eaves: 80, walls: mids(PIER), shops: ['PIER 3', 'PIER 5', 'PIER 7'], draw: pier },
  'fw-fish': { w: 72, h: 128, eaves: 80, walls: mids(FISH).map((c) => mix(c, DRIFT[1], 0.6)), shops: FISH_WORD, draw: onStilts },
  'fw-cannery': { w: 96, h: 168, eaves: 104, walls: mids(CANNERY), shops: CANNERY_WORD, draw: cannery },
  'fw-bakery': { w: 72, h: 116, eaves: 92, walls: mids(BAKERY), shops: BAKERY_WORD, draw: bakery },
  'fw-arcade': { w: 84, h: 100, eaves: 74, walls: mids(ARCADE), shops: ARCADE.map(() => 'ARCADE'), draw: arcade },
  'fw-loft': { w: 48, h: 118, eaves: 83, walls: mids(LOFT), shops: LOFT_WORD, draw: loft },
  'fw-hotel': { w: 72, h: 150, eaves: 132, walls: mids(HOTEL), shops: HOTEL_WORD, draw: hotel },
  'fw-baths': { w: 96, h: 90, eaves: 34, walls: mids(BATHS), shops: BATHS_WORD, draw: baths },
  'fw-grill': { w: 96, h: 98, eaves: 56, walls: mids(GRILL), shops: GRILL.map(() => 'CHOWDER'), draw: grill },
  ...WORKS,
};

import { CAT, GINGER, art } from '../../BlockArt.ts';
import { MAT, mix } from '../../Bitmap.ts';
import { known } from '../OceanBeach.ts';
import type { House } from '../Pack.ts';
import { COATS, GILT, IRON, SLATE, STEP, TILE, bay, box, casement, cornice, door, flight, flowers, foot, garage, house, pane2, porch, shrub, slates, verge } from './parts.ts';
import { GARDENS } from './gardens.ts';
import { QUARTER } from './quarter.ts';
import { SHOPS } from './shops.ts';
import { STONE } from './stone.ts';
import { WOODEN } from './wooden.ts';

const { butter, sage, pink, blue, lavender, cream, mint, coral, teal, chalk, rose, dusk } = COATS;

const RED = 0xe0564e;
const ROSE = 0xe87f9c;
const WHITE_BLOOM = 0xfff0dc;

/** Italianate: a tall bay over the garage, the front door at the top of a long flight of steps. */
const victorian = house(72, 126, 124, [butter, blue, pink, sage], (b, c, k) => {
  const H = b.h;
  box(b, 0, 14, 72, H - 14, c);
  foot(b, c);
  cornice(b, 0, 0, 72, 17, c, 11);
  garage(b, 7, H - 23, 28, 23, c, 1);
  bay(b, c, { x: 4, y: 18, w: 34, floors: 2, h: 37, id: 4, side: 8, dress: k % 2 ? ['drapes', 'bare'] : ['shade', 'drapes'] });
  casement(b, 49, 29, 12, 21, 8, c, 'arch', k === 1 ? 'shade' : 'bare');
  flight(b, 48, H, 14, 12, c);
  porch(b, 49, H - 24, 12, c, 2, 'peak');
  if (k !== 1) flowers(b, 46, 52, 18, k === 2 ? WHITE_BLOOM : RED);
  if (k === 1) art(b, 52, 43, CAT);
});

/** Queen Anne: a steep gable full of shingles and a sunburst. */
const queen = house(72, 158, 108, [lavender, mint, coral, cream], (b, c, k) => {
  const H = b.h;
  const e = 46;
  box(b, 0, e, 72, H - e, c);
  foot(b, c);
  // Gable.
  b.poly([[1, e], [36, 5], [71, e]], c.accent[2]);
  slates(b, 0, 6, 72, 44, c.accent[2], c.accent[1], c.accent[3]);
  for (const [d, r] of [[0, 4], [1, 3], [2, 2], [3, 2], [4, 1]] as const) {
    b.line(0, e - 2 + d, 35, 2 + d, c.trim[r]!);
    b.line(36, 2 + d, 71, e - 2 + d, c.trim[Math.max(1, r - 1)]!);
  }
  // Sunburst under the ridge.
  b.poly([[25, 25], [36, 11], [47, 25]], c.trim[2]);
  for (const x of [27, 31, 36, 41, 45]) b.line(36, 24, x, 14 + Math.abs(x - 36), c.accent[1]);
  b.oval(36, 25, 3.4, 3.4, GILT[2]).hline(24, 25, 24, c.trim[4]).hline(24, 26, 24, c.trim[1]);
  b.vline(35, 0, 7, c.trim[4]).vline(36, 0, 7, c.trim[1]).rect(34, 2, 4, 2, GILT[3]);
  casement(b, 27, 29, 8, 12, 0, c, 'none', 'drapes');
  casement(b, 38, 29, 8, 12, 0, c, 'none', 'drapes');
  // Eaves with brackets, broken by the bay.
  b.rect(0, e, 72, 4, c.trim[2]).hline(0, e, 72, c.trim[4]).hline(0, e + 3, 72, c.trim[1]).hline(0, e + 4, 72, c.wall[1]);
  for (let x = 1; x < 70; x += 3) b.px(x, e + 2, c.accent[1]);
  garage(b, 37, H - 23, 28, 23, c, 1);
  bay(b, c, { x: 34, y: e + 5, w: 34, floors: 2, h: 36, id: 4, side: 8, twin: true, dress: ['bare', 'drapes'] });
  casement(b, 11, 60, 12, 19, 9, c, 'arch', k === 2 ? 'shade' : 'bare');
  flight(b, 10, H, 14, 12, c);
  porch(b, 11, H - 24, 12, c, 2);
  if (k !== 0) flowers(b, 8, 80, 18, k === 1 ? ROSE : RED);
  if (k === 0) art(b, 14, 71, GINGER);
});

/** A narrow one: bay windows from wall to wall, the door beside the garage. */
const narrow = house(48, 146, 144, [mint, pink, cream, blue], (b, c, k) => {
  const H = b.h;
  box(b, 0, 12, 48, H - 12, c);
  foot(b, c);
  cornice(b, 0, 0, 48, 15, c, 8);
  bay(b, c, { x: 5, y: 17, w: 38, floors: 3, h: 33, id: 4, side: 8, twin: true, dress: k % 2 ? ['bare', 'drapes', 'shade'] : ['drapes', 'shade', 'bare'] });
  garage(b, 21, H - 23, 22, 23, c, 1);
  // The door is down at the street here.
  b.rect(3, H - 31, 15, 31, c.trim[2]).vline(3, H - 31, 31, c.trim[4]).vline(17, H - 31, 31, c.trim[1]).hline(3, H - 31, 15, c.trim[4]);
  door(b, 5, H - 2, 11, 26, c.door, 2);
  b.hline(4, H - 2, 13, STEP[4]).hline(4, H - 1, 13, STEP[1]);
});

/** Edwardian: one great round bay under a plain, heavy cornice. */
const edward = house(72, 134, 132, [sage, coral, lavender, butter], (b, c, k) => {
  const H = b.h;
  box(b, 0, 12, 72, H - 12, c);
  foot(b, c);
  cornice(b, 0, 0, 72, 15, c, 14);

  garage(b, 36, H - 23, 28, 23, c, 1);
  bay(b, c, { x: 31, y: 18, w: 38, floors: 2, h: 40, id: 4, round: true, dress: ['drapes', 'bare'] });
  casement(b, 10, 28, 12, 22, 8, c, 'arch', k % 2 ? 'bare' : 'drapes');
  flight(b, 9, H, 14, 12, c);
  porch(b, 10, H - 24, 12, c, 2);
  flowers(b, 7, 51, 18, [RED, WHITE_BLOOM, ROSE, RED][k]!);
});

/** The corner house: a café, two storeys, a round turret and its witch's hat. */
const corner = house(96, 152, 108, [cream, teal, pink], (b, c, k) => {
  const H = b.h;
  const e = 44;
  box(b, 0, e + 6, 96, H - e - 6, c);
  // Slate roof with a dormer behind the cornice.
  b.poly([[0, e], [9, 26], [62, 26], [62, e]], SLATE[2]);
  slates(b, 0, 26, 64, 22, SLATE[2], SLATE[1], SLATE[3]);
  b.hline(9, 25, 54, c.trim[3]).hline(9, 26, 54, c.trim[1]);
  b.rect(20, 30, 20, 17, c.wall[2]).vline(20, 30, 17, c.trim[4]).vline(39, 30, 17, c.trim[1]);
  b.poly([[16, 31], [30, 18], [44, 31]], c.accent[2]).line(16, 30, 29, 18, c.trim[4]).line(30, 18, 43, 30, c.trim[2]).line(16, 31, 29, 19, c.trim[2]).line(30, 19, 43, 31, c.trim[1]);
  casement(b, 25, 33, 10, 12, 0, c, 'none', 'drapes');
  cornice(b, 0, e, 66, 13, c, 10);
  casement(b, 9, e + 21, 12, 21, 8, c, 'peak');
  casement(b, 29, e + 21, 12, 21, 9, c, 'peak', 'shade');
  flowers(b, 6, e + 43, 18, RED);
  flowers(b, 26, e + 43, 18, RED);
  // The turret goes up past the roof.
  bay(b, c, { x: 56, y: e - 6, w: 38, floors: 2, h: 33, id: 4, round: true, dress: ['drapes', 'bare'] });
  for (let j = 0; j < 38; j++) {
    // Straight up to the tip, with a little flare over the eaves.
    const half = 1 + j * 0.46 + (j > 30 ? (j - 30) * 0.5 : 0);
    for (let x = Math.round(75 - half); x < Math.round(75 + half); x++) {
      const t = (x + 0.5 - 75 + half) / (2 * half);
      const r = SLATE;
      let col: number = t < 0.36 ? r[3] : t < 0.68 ? r[2] : r[1];
      if (j % 5 === 4) col = mix(col, r[0], 0.45);
      b.px(x, j + 4, col);
    }
  }
  b.rect(74, 0, 2, 6, GILT[2]).rect(74, 0, 1, 1, GILT[4]).rect(73, 3, 4, 2, GILT[3]);
  SHOPS.cafe(b, 0, H - 48, 96, c, k);
});

/** Stucco from the twenties: tiles along the roof, arched windows, a little iron balcony. */
const stucco = house(72, 108, 100, [cream, pink, butter, mint], (b, c, k) => {
  const H = b.h;
  const w = c.wall;
  b.rect(0, 8, 72, H - 8, w[2]).vline(0, 8, H - 8, w[4]).vline(71, 8, H - 8, w[1]);
  foot(b, c);
  // Roof tiles.
  for (let x = 0; x < 72; x++) {
    const i = x % 5;
    const r = TILE[i === 0 ? 1 : i === 1 ? 4 : i === 2 ? 3 : i === 3 ? 2 : 1]!;
    b.vline(x, i === 0 ? 1 : 0, 9, r).rect(x, 9, 1, 1, i === 0 ? w[1] : TILE[1]).px(x, 4, mix(r, TILE[0], 0.35));
  }
  b.hline(0, 10, 72, w[1]).hline(0, 11, 72, mix(w[1], w[2], 0.5));
  // The big window, three arches wide.
  b.rect(7, 23, 42, 27, w[3]).rect(7, 48, 42, 3, c.trim[2]).hline(7, 48, 42, c.trim[4]).hline(7, 51, 42, w[1]);
  for (const [x, ww, top] of [[9, 10, 27], [21, 14, 21], [37, 10, 27]] as const) {
    b.oval(x + ww / 2, top + 2, ww / 2 + 2, ww / 2 + 1, c.trim[2]).rect(x - 2, top + 2, ww + 4, 46 - top, c.trim[2]);
    b.vline(x - 2, top + 2, 46 - top, c.trim[4]).vline(x + ww + 1, top + 2, 46 - top, c.trim[1]);
    pane2(b, x, top + 1, ww, 47 - top, 4, c.sash);
    // Round off the head of the glass.
    b.rect(x, top + 1, 1, 1, c.trim[2]).rect(x + 1, top + 1, 1, 1, c.trim[1]).rect(x, top + 2, 1, 1, c.trim[1]).rect(x + ww - 1, top + 1, 1, 1, c.trim[2]).rect(x + ww - 2, top + 1, 1, 1, c.trim[1]).px(x + ww - 1, top + 2, c.trim[1]);
  }
  // Balcony of wrought iron.
  b.rect(5, 53, 46, 3, w[3]).hline(5, 53, 46, w[4]).hline(5, 56, 46, w[1]).rect(9, 56, 3, 4, w[1]).rect(43, 56, 3, 4, w[1]);
  for (let x = 6; x < 50; x += 3) b.vline(x, 45, 8, IRON[2]);
  b.hline(5, 44, 46, IRON[3]).hline(5, 50, 46, IRON[2]);
  // A small star of a window over the door.
  b.oval(60, 30, 5.5, 6.5, c.trim[2]).oval(60, 30, 3.6, 4.6, c.sash).oval(60, 30, 2.7, 3.7, 0x5d7b96, MAT.window + 9).hline(57, 30, 6, c.sash).vline(60, 26, 8, c.sash);
  // Garage and an arched way in.
  garage(b, 9, H - 25, 34, 25, c, 1);
  b.oval(59.5, H - 38, 9, 9, c.trim[2]).rect(50, H - 38, 19, 38, c.trim[2]).vline(50, H - 38, 38, c.trim[4]);
  b.oval(59.5, H - 38, 7, 7, w[0]).rect(52, H - 38, 15, 26, w[0]);
  door(b, 54, H - 12, 11, 26, c.door, 2);
  flight(b, 52, H, 15, 6, c);
  shrub(b, 47, H, 3.4, 9, -1);
  if (k % 2 === 0) {
    // Bougainvillea climbs up beside the garage and over the balcony.
    for (const [x, y, r] of [[4, H - 8, 4], [4, H - 18, 4.5], [5, H - 29, 5], [7, H - 40, 5.5], [13, H - 47, 6]] as const) shrub(b, x, y + r, r, r, 0xd8558e);
  }
});

/** A block of flats: two round bays, balconies between them, a marble entrance. */
const flats = house(96, 150, 148, [cream, coral, blue, mint], (b, c, k) => {
  const H = b.h;
  box(b, 0, 10, 96, H - 10, c);
  foot(b, c);
  cornice(b, 0, 0, 96, 13, c, 12);
  for (const x of [3, 61]) bay(b, c, { x, y: 15, w: 32, floors: 3, h: 34, id: x === 3 ? 4 : 10, round: true, dress: x === 3 ? ['bare', 'drapes', 'shade'] : ['drapes', 'bare', 'drapes'] });
  for (const [f, y] of [21, 55, 89].entries()) {
    casement(b, 42, y, 12, 21, 20 + f, c, 'flat', f === 1 ? 'drapes' : 'bare');
    if (f < 2) {
      b.rect(38, y + 22, 20, 2, STEP[3]).hline(38, y + 24, 20, c.wall[1]);
      for (let x = 38; x < 58; x += 3) b.vline(x, y + 14, 8, IRON[2]);
      b.hline(38, y + 13, 20, IRON[3]);
    }
  }
  garage(b, 6, H - 23, 24, 23, c, 1);
  garage(b, 66, H - 23, 24, 23, c, 2);
  // Entrance.
  const t = c.trim;
  b.rect(36, H - 38, 24, 38, t[2]).vline(36, H - 38, 38, t[4]).vline(59, H - 38, 38, t[1]).rect(34, H - 41, 28, 4, t[2]).hline(34, H - 41, 28, t[4]).hline(34, H - 38, 28, t[1]);
  b.rect(40, H - 34, 16, 34, c.wall[0]);
  door(b, 42, H - 6, 12, 26, c.door, 3);
  for (let j = 0; j < 3; j++) b.hline(39 - j, H - 6 + 2 * j, 18 + 2 * j, STEP[4]).hline(39 - j, H - 5 + 2 * j, 18 + 2 * j, STEP[1]);
  for (const x of [35, 61]) shrub(b, x, H, 3, 10);
  if (k === 1) art(b, 44, 34, GINGER);
});

/** A cottage left over from before all the others, with its garden up the steps. */
const cottage = house(48, 98, 80, [blue, coral, butter, sage], (b, c, k) => {
  const H = b.h;
  box(b, 0, 18, 48, H - 18, c);
  // Its front goes up higher than its roof, in a curve.
  b.poly([[0, 18], [0, 12], [10, 11], [15, 3], [33, 3], [38, 11], [48, 12], [48, 18]], c.wall[2]);
  for (const [x0, y0, x1, y1] of [[0, 11, 10, 10], [10, 10, 15, 2], [15, 2, 32, 2], [33, 2, 38, 10], [38, 10, 47, 11]] as const) b.line(x0, y0, x1, y1, c.trim[4]).line(x0, y0 + 1, x1, y1 + 1, c.trim[2]).line(x0, y0 + 2, x1, y1 + 2, c.trim[1]);
  b.oval(24, 11, 4.5, 4.5, c.trim[2]).oval(24, 11, 3, 3, c.accent[1]);
  b.rect(0, 18, 48, 4, c.trim[2]).hline(0, 18, 48, c.trim[4]).hline(0, 21, 48, c.trim[1]).hline(0, 22, 48, c.wall[1]);
  for (let x = 1; x < 47; x += 3) b.px(x, 20, c.accent[1]);
  casement(b, 7, 32, 14, 21, 4, c, 'peak', k % 2 ? 'bare' : 'drapes');
  casement(b, 28, 32, 12, 21, 5, c, 'peak', 'shade');
  flowers(b, 4, 54, 20, [ROSE, WHITE_BLOOM, RED, ROSE][k]!);
  flowers(b, 25, 54, 18, [ROSE, WHITE_BLOOM, RED, ROSE][k]!);
  porch(b, 30, H - 12, 11, c, 2);
  flight(b, 29, H, 13, 6, c);
  casement(b, 7, H - 34, 12, 15, 6, c, 'none', 'drapes');
  // Garden behind a low wall.
  b.rect(0, H - 8, 25, 8, STEP[2]).hline(0, H - 8, 25, STEP[4]).hline(0, H - 1, 25, STEP[0]).hline(0, H - 4, 25, STEP[1]);
  shrub(b, 5, H - 8, 5, 5.5, ROSE);
  shrub(b, 14, H - 8, 5, 4.5, WHITE_BLOOM);
  shrub(b, 21, H - 8, 4, 6, 0xb79ad8);
});

/** Two flats over a shop. Every coat has another shop. */
const shop = house(72, 126, 124, [sage, lavender, coral, blue, butter], (b, c, k) => {
  const H = b.h;
  box(b, 0, 10, 72, H - 10, c);
  cornice(b, 0, 0, 72, 13, c, 11);
  for (const x of [3, 39]) bay(b, c, { x, y: 14, w: 30, floors: 2, h: 32, id: x === 3 ? 4 : 10, side: 7, dress: x === 3 ? ['drapes', 'bare'] : ['bare', 'shade'] });
  [SHOPS.grocery, SHOPS.laundry, SHOPS.icecream, SHOPS.flowers, SHOPS.bakery][k]!(b, 0, H - 48, 72, c, k);
});

/** On the corner: a bay that goes round it, and over the bay a dome like a bell. */
const dome = house(72, 152, 112, [chalk, rose, dusk], (b, c, k) => {
  const H = b.h;
  const e = 38;
  box(b, 0, e, 72, H - e, c);
  cornice(b, 0, e, 72, 14, c, 10);
  for (const [i, y] of [59, 59].entries()) casement(b, 7 + i * 17, y, 11, 22, 8 + i, c, 'arch', i ? 'drapes' : 'bare');
  flowers(b, 4, 83, 34, [RED, WHITE_BLOOM, ROSE][k]!);
  bay(b, c, { x: 38, y: 28, w: 33, floors: 2, h: 33, id: 4, round: true, dress: ['shade', 'drapes'] });
  b.shade(0, H - 50, 72, 2, 0.82);
  // The dome swells once before it closes, with a ball and a point on top.
  for (let j = 0; j < 24; j++) {
    const u = j / 23;
    const half = Math.max(1, Math.round(16.5 * Math.sin(Math.min(1, u * 1.12) * Math.PI * 0.5) ** 0.85));
    for (let x = 54 - half; x < 55 + half; x++) {
      const t = (x + 0.5 - 54.5 + half) / (2 * half + 1);
      const col = t < 0.16 ? SLATE[2] : t < 0.4 ? SLATE[3] : t < 0.68 ? SLATE[2] : SLATE[1];
      b.px(x, 4 + j, j % 5 === 4 ? mix(col, SLATE[0], 0.4) : col);
    }
  }
  b.rect(54, 0, 1, 5, GILT[2]).rect(53, 1, 3, 2, GILT[3]).rect(37, 26, 35, 3, c.trim[2]).hline(37, 26, 35, c.trim[4]).hline(37, 28, 35, c.trim[1]);
  [SHOPS.books, SHOPS.cheese, SHOPS.barber][k]!(b, 0, H - 48, 72, c, k);
});

/** One storey high at the back and two in front: a false front is cheaper than a second floor. */
const front = house(72, 100, 82, [mint, coral], (b, c, k) => {
  const H = b.h;
  box(b, 0, 18, 72, H - 18, c);
  b.poly([[8, 18], [8, 10], [22, 10], [22, 4], [50, 4], [50, 10], [64, 10], [64, 18]], c.wall[2]);
  for (const [x, y, w] of [[0, 17, 9], [7, 9, 16], [21, 3, 30], [49, 9, 16], [63, 17, 9]] as const) b.rect(x, y, w, 3, c.trim[2]).hline(x, y, w, c.trim[4]).hline(x, y + 2, w, c.trim[1]).hline(x, y + 3, w, c.wall[1]);
  b.oval(36, 13, 5, 5, c.trim[2]).oval(36, 13, 3.4, 3.4, c.accent[2]);
  for (const [i, x] of [8, 30, 52].entries()) casement(b, x, 27, 12, 17, 4 + i, c, 'flat', (['drapes', 'bare', 'shade'] as const)[(i + k) % 3]);
  [SHOPS.hardware, SHOPS.records][k]!(b, 0, H - 48, 72, c, k);
});

/** Room for one counter and one bed over it. */
const stall = house(48, 98, 74, [butter, sage], (b, c, k) => {
  const H = b.h;
  const e = 26;
  box(b, 0, e, 48, H - e, c);
  b.poly([[0, e + 1], [24, 6], [48, e + 1]], c.accent[2]);
  slates(b, 0, 6, 48, e - 4, c.accent[2], c.accent[1], c.accent[3]);
  verge(b, 0, e, 24, 4, 47, e, c.trim);
  b.rect(0, e + 1, 48, 3, c.trim[2]).hline(0, e + 1, 48, c.trim[4]).hline(0, e + 3, 48, c.trim[1]).hline(0, e + 4, 48, c.wall[1]);
  casement(b, 8, 33, 11, 13, 4, c, 'none', 'drapes');
  casement(b, 29, 33, 11, 13, 5, c, 'none', k ? 'bare' : 'shade');
  [SHOPS.fruit, SHOPS.tailor][k]!(b, 0, H - 48, 48, c, k);
});

const HOMES: Readonly<Record<string, House>> = {
  'rh-victorian': victorian,
  'rh-queen': queen,
  'rh-narrow': narrow,
  'rh-edward': edward,
  'rh-stucco': stucco,
  'rh-flats': flats,
  'rh-cottage': cottage,
  ...WOODEN,
  ...STONE,
  ...GARDENS,
  ...QUARTER,
};

/** A house in which something is sold, another thing in each coat. */
const trade = (h: House, shops: readonly string[]): House => ({ ...h, shops });

/** In which coat somebody sits in the window who would rather be alone: one cat within a quarter of a minute is a find, two are a pattern. */
const CATS: Readonly<Record<string, number>> = { 'rh-victorian': 1, 'rh-queen': 0, 'rh-flats': 1, 'rh-slim': 1, 'rh-romeo': 0, 'rh-escape': 1, 'rh-orchard': 1, 'rh-glasshouse': 1, 'rh-settler': 0 };
const withCats = (houses: Readonly<Record<string, House>>): Record<string, House> =>
  Object.fromEntries(Object.entries(houses).map(([name, h]) => [name, name in CATS ? { ...h, shops: h.shops!.map((own, i) => (i === CATS[name] ? 'cat' : own)) } : h]));

export const HOUSES: Readonly<Record<string, House>> = {
  ...withCats(known(HOMES)),
  'rh-corner': trade(corner, ['rh-cafe', 'rh-tearoom', 'rh-breakfast']),
  'rh-shop': trade(shop, ['rh-grocery', 'rh-laundry', 'rh-icecream', 'rh-flowers', 'rh-bakery']),
  'rh-dome': trade(dome, ['rh-books', 'rh-cheese', 'rh-barber']),
  'rh-front': trade(front, ['rh-hardware', 'rh-records']),
  'rh-stall': trade(stall, ['rh-fruit', 'rh-tailor']),
};

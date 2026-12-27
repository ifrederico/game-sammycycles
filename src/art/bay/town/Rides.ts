import type { Atlas } from '../../Atlas.ts';
import { TINY } from '../../Font.ts';
import { HONEY, UMBER } from '../../Figure.ts';
import { C, type Ramp } from '../../Palette.ts';
import {
  BONE, CAP_DRIVER, CHROME, DRIVER, GLOW, INK, LAMPLIGHT, PASSENGER, TAILLIGHT, TAXI, TAXI_SHELL, Pen,
  arches, bumpers, handle, inkRim, label, pane, raise, seam, shell, sitter, slab,
} from '../../StreetArt.ts';

/**
 * The cars that stand in Sammy's road. The physics knows one car only: bonnet, screen, roof, boot. So all of these are
 * cut from the same outline, and everything that tells them apart happens inside it or in the two rows on the roof.
 */

const AQUA: Ramp = [0x1f5565, 0x2f8791, 0x48b7b5, 0x83d6cb, 0xc6f0e0];
const CORAL: Ramp = [0x8c3a45, 0xcb5c55, 0xf58468, 0xffab8a, 0xffd6b8];
const CANDY: Ramp = [0x3b1c5c, 0x5f2b8a, 0x8b42c0, 0xb46ee0, 0xe2b0f6];
const BABY: Ramp = [0x2d4f86, 0x4b7dba, 0x72abe2, 0xa3cdf2, 0xdbeffb];
const WOOD: Ramp = [0x5c3428, 0x8a5232, 0xb87a42, 0xd9a160, 0xf3cd8e];
const FOREST: Ramp = [0x173f3e, 0x215f55, 0x308570, 0x58aa8c, 0x9fd6b4];
const ROSE: Ramp = [0x8c2f5c, 0xc84c80, 0xf0719f, 0xf99dbb, 0xffd0dc];
const BUTTER: Ramp = [0x8a5a2e, 0xc98f3a, 0xf0c04c, 0xf9d87e, 0xfff0c2];
/** The same car in other colours has a letter behind its name. */
const COATS = ['', '-b', '-c'] as const;
const CLARET: Ramp = [0x5f1f33, 0x98303b, 0xd24545, 0xea7a68, 0xf9b49a];

/** The glasshouse of the shared outline, in two panes. */
const REAR = [[18.4, 13], [24.6, 19], [33, 19], [33, 13]] as const;
const FRONT = [[35, 13], [35, 19], [43, 19], [48.6, 13]] as const;

/** Paints over what is body so far, column by column and never outside of it. */
const over = (b: Pen, x: number, up: number, w: number, h: number, rgb: number): void => {
  for (let i = x; i < x + w; i++) for (let k = up; k < up + h; k++) if (b.mat(i, b.h - 1 - k)) b.dot(i, b.h - 1 - k, rgb);
};

/** Another colour for everything from a certain height up. */
const crownOf = (b: Pen, from: (x: number) => number, t: Ramp, base: Ramp): void => {
  for (let x = 0; x < b.w; x++) {
    for (let up = Math.ceil(from(x)); up < b.h; up++) {
      const c = b.get(x, b.h - 1 - up);
      const i = base.indexOf(c);
      if (i >= 0) b.dot(x, b.h - 1 - up, t[i]!);
    }
  }
};

const lamps = (b: Pen, round = false): void => {
  if (round) {
    b.oval(58, b.h - 10, 3, 3, CHROME[3]).oval(58.5, b.h - 10, 2, 2, LAMPLIGHT, GLOW);
  } else {
    slab(b, 58, 8, 3, 4, CHROME[2]);
    slab(b, 59, 8, 2, 3, LAMPLIGHT, GLOW);
  }
  slab(b, 3, 7, 2, 2, TAILLIGHT, GLOW);
};

const glasshouse = (b: Pen, id: number): void => {
  pane(b, raise(b, REAR), id);
  pane(b, raise(b, FRONT), id);
};

/** An estate car with a wooden back, and a board on the roof. */
const woody = (atlas: Atlas): void => {
  const t = FOREST;
  const b = shell(TAXI_SHELL, t);
  // Pale ash frames around dark panels, from the tail to the front door.
  over(b, 3, 5, 42, 8, WOOD[2]);
  over(b, 3, 12, 42, 1, WOOD[4]);
  over(b, 3, 5, 42, 1, WOOD[3]);
  for (const [x, w] of [[24, 9], [36, 8]] as const) {
    slab(b, x, 7, w, 4, WOOD[1]);
    slab(b, x, 7, w, 1, WOOD[0]);
  }
  over(b, 8, 9, 3, 3, WOOD[1]);
  for (const x of [22, 34, 45]) slab(b, x, 5, 1, 8, WOOD[4]);
  arches(b, TAXI, t);
  bumpers(b, 4, 5);
  glasshouse(b, 40);
  sitter(b, 38, 5, DRIVER);
  sitter(b, 26, 6, PASSENGER);
  slab(b, 38, 10, 3, 1, CHROME[4]);
  slab(b, 50, 11, 8, 1, t[4]);
  lamps(b, true);
  inkRim(b);
  // The board lies flat on the roof: nose up in front, one stripe, one fin at the back.
  b.hline(20, 0, 29, INK).hline(19, 1, 31, INK).hline(20, 2, 29, INK);
  b.hline(20, 1, 29, C.paper).hline(20, 1, 7, CORAL[2]).hline(30, 1, 3, CORAL[2]).hline(35, 1, 2, AQUA[2]);
  atlas.add('ride-woody', b);
};

/** A camper van in two colours, the line between them running down to its nose. */
const camper = (atlas: Atlas, name: string, t: Ramp): void => {
  const b = shell(TAXI_SHELL, t);
  crownOf(b, (x) => (x < 46 ? 12 : 12 - (x - 46) * 0.32), BONE, t);
  for (let x = 2; x < 61; x++) over(b, x, Math.ceil(x < 46 ? 12 : 12 - (x - 46) * 0.32) - 1, 1, 1, CHROME[4]);
  arches(b, TAXI, t);
  bumpers(b, 4, 5);
  // Three small windows with curtains, then the driver's.
  pane(b, raise(b, [[19.6, 14], [24.6, 19], [27, 19], [27, 14]]), 41);
  pane(b, raise(b, [[28, 14], [28, 19], [35, 19], [35, 14]]), 41);
  pane(b, raise(b, FRONT.map(([x, up]) => [Math.max(x, 36.5), Math.max(up, 14)] as const)), 41);
  b.rect(28, 5, 2, 5, C.taxi).rect(33, 5, 2, 5, C.taxi).rect(25, 5, 2, 5, C.taxi).hline(28, 5, 7, C.taxi);
  sitter(b, 38, 5, DRIVER);
  seam(b, 35, 4, 9, t);
  handle(b, 37, 10, t);
  for (const [x, y, p] of [[24, 14, C.paper], [30, 16, C.taxi], [49, 11, C.paper]] as const) {
    b.art(x, y, ['.pp.', 'phhp', 'phhp', '.pp.'], { p, h: p === C.taxi ? C.paper : C.taxi });
  }
  lamps(b, true);
  inkRim(b);
  // The roof that folds up at night.
  b.hline(25, 0, 18, INK).hline(24, 1, 20, INK).hline(24, 2, 20, INK).hline(25, 1, 18, C.paper);
  for (let x = 25; x < 43; x += 4) b.hline(x, 1, 2, CORAL[2]);
  atlas.add(name, b);
};

/** The round little one: four fat wings around a dome. */
const bug = (atlas: Atlas, name: string, t: Ramp): void => {
  const b = shell(TAXI_SHELL, t);
  over(b, 21, 3, 22, 2, CHROME[1]);
  // Wings stand off the body in a lighter tone, with a dark line where they meet it.
  for (const [cx, side] of [[14.5, 1], [49.5, -1]] as const) {
    for (let x = 0; x < 62; x++) {
      for (let up = 3; up < 14; up++) {
        const d = Math.hypot(x + 0.5 - cx, (up + 0.5 - 5) * 1.12);
        if (!b.mat(x, b.h - 1 - up)) continue;
        if (d < 10) b.dot(x, b.h - 1 - up, d > 8.6 && (x - cx) * side < 3 ? t[4] : t[3]);
        else if (d < 11.1) b.dot(x, b.h - 1 - up, t[1]);
      }
    }
  }
  arches(b, TAXI, t);
  bumpers(b, 4, 4);
  // Its windows are round at the corners.
  pane(b, raise(b, [[20.6, 14], [22, 17], [25, 19], [32, 19], [32, 14]]), 42);
  pane(b, raise(b, [[34, 14], [34, 19], [42, 19], [45, 17], [46.6, 14]]), 42);
  sitter(b, 36, 5, DRIVER);
  seam(b, 33, 5, 9, t);
  handle(b, 35, 11, t);
  slab(b, 26, 11, 5, 1, t[4]);
  lamps(b, true);
  inkRim(b);
  // A rack with one suitcase.
  b.rect(28, 0, 11, 3, INK).rect(29, 1, 9, 1, WOOD[3]).dot(33, 1, C.paper).hline(24, 2, 19, INK);
  atlas.add(name, b);
};

/** Long, low and polished for a slow Sunday. */
const lowrider = (atlas: Atlas): void => {
  const t = CANDY;
  const b = shell(TAXI_SHELL, t);
  crownOf(b, () => 13, BONE, t);
  arches(b, TAXI, t);
  bumpers(b, 3, 7);
  // The glass is only a slit under a white roof.
  pane(b, raise(b, [[20.4, 13], [24.4, 17], [33, 17], [33, 13]]), 43);
  pane(b, raise(b, [[35, 13], [35, 17], [44, 17], [48.2, 13]]), 43);
  sitter(b, 38, 7, CAP_DRIVER.slice(0, 5));
  seam(b, 34, 4, 9, t);
  over(b, 2, 11, 58, 1, CHROME[4]);
  // A golden pinstripe that forks into a leaf on the door.
  b.art(22, 14, ['...............yyy.', 'yyyyyyyyyyyyyyyy..y', '.......ppppp......y', '....ppp.....ppppyy.'], { y: C.taxi, p: ROSE[3] });
  over(b, 51, 9, 6, 1, C.taxi);
  over(b, 5, 9, 5, 1, C.taxi);
  lamps(b);
  inkRim(b);
  atlas.add('ride-lowrider', b);
};

/** The post: white, a stripe round the belly, an envelope on its side. */
const mail = (atlas: Atlas): void => {
  const t: Ramp = [0x6c7a94, 0xb7bfd0, 0xf1ece2, 0xfaf5e8, 0xfffcf2];
  const blue: Ramp = [0x24386a, 0x2f55a0, 0x3f74c4, 0x6b9ada, 0xa9c9ea];
  const b = shell(TAXI_SHELL, t);
  over(b, 1, 5, 60, 6, blue[2]);
  over(b, 1, 11, 60, 1, blue[4]);
  over(b, 1, 4, 60, 1, C.red);
  arches(b, TAXI, t);
  bumpers(b, 4, 4);
  // No windows behind: that is where the letters are.
  pane(b, raise(b, [[37, 13], [37, 19], [43, 19], [48.6, 13]]), 44);
  sitter(b, 39, 5, CAP_DRIVER);
  seam(b, 35, 11, 10, t);
  seam(b, 47, 5, 7, t);
  b.rect(22, 4, 12, 8, blue[1]).rect(23, 5, 10, 6, C.paper).line(23, 5, 27, 8, blue[2]).line(32, 5, 28, 8, blue[2]);
  label(b, 32, 14, 'MAIL', C.paper, TINY);
  slab(b, 38, 12, 3, 1, blue[0]);
  lamps(b);
  inkRim(b);
  b.rect(30, 0, 9, 3, INK).rect(31, 1, 7, 1, 0xffb03a, GLOW);
  atlas.add('ride-mail', b);
};

/** The cab of this town: cream above, red below. */
const cab = (atlas: Atlas): void => {
  const t = CLARET;
  const b = shell(TAXI_SHELL, t);
  crownOf(b, () => 12, BONE, t);
  arches(b, TAXI, t);
  bumpers(b, 4, 5);
  glasshouse(b, 45);
  sitter(b, 38, 5, CAP_DRIVER);
  sitter(b, 26, 6, PASSENGER);
  over(b, 2, 12, 58, 1, BONE[4]);
  over(b, 2, 11, 58, 1, t[0]);
  seam(b, 45, 5, 6, t);
  label(b, 33, 14, 'TAXI', C.paper);
  slab(b, 46, 13, 2, 2, BONE[0]);
  lamps(b);
  inkRim(b);
  b.rect(30, 0, 9, 1, INK).rect(28, 1, 13, 2, INK).rect(29, 1, 11, 1, LAMPLIGHT, GLOW).rect(30, 2, 9, 1, CORAL[2], GLOW);
  atlas.add('ride-taxi-sf', b);
};

/** An old pickup from the coast with artichokes up to the roof, half under a cover. */
const pickup = (atlas: Atlas): void => {
  const t = AQUA;
  const b = shell(TAXI_SHELL, t);
  // Everything behind the cab and above the side of the bed is load.
  for (let x = 2; x < 33; x++) for (let up = 11; up < 24; up++) if (b.mat(x, 23 - up)) b.dot(x, 23 - up, up < 16 ? WOOD[2] : 0xe8d3a4);
  for (let x = 17; x < 33; x++) {
    const top = 23 - Math.min(21, Math.round(x < 24 ? 15 + (x - 16) : 22));
    b.dot(x, top + 1, 0xfff0c8);
    if (x % 5 === 0) for (let y = top + 2; y < 8; y++) if (b.mat(x, y)) b.dot(x, y, 0xc4a878);
  }
  // Two crates, and what looks over the edge.
  over(b, 13, 12, 20, 1, WOOD[4]);
  over(b, 13, 14, 20, 1, WOOD[1]);
  for (const x of [22, 32]) over(b, x, 11, 1, 5, WOOD[0]);
  const choke = ['.gG.', 'gGLG', 'dGgG', '.dg.'];
  const heads = new Pen(b.w, b.h);
  for (const x of [14, 17, 21, 25, 29]) heads.art(x, x < 16 ? 10 : 7, choke, { g: 0x5d8f4c, G: 0x86b85c, L: 0xc4e08c, d: 0x3b6644 });
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (b.mat(x, y) && heads.mat(x, y)) b.dot(x, y, heads.get(x, y));
  over(b, 2, 11, 31, 1, t[4]);
  arches(b, TAXI, t);
  bumpers(b, 4, 4);
  pane(b, raise(b, [[36, 13], [36, 19], [43, 19], [48.6, 13]]), 46);
  sitter(b, 38, 5, CAP_DRIVER);
  seam(b, 33, 4, 18, t);
  seam(b, 46, 5, 8, t);
  handle(b, 35, 11, t);
  over(b, 23, 6, 10, 1, t[1]);
  label(b, 28, 14, 'FARM', C.paper, TINY);
  lamps(b, true);
  inkRim(b);
  atlas.add('ride-pickup', b);
};

/** Soft top up, windows down, two people and a scarf. */
const convertible = (atlas: Atlas): void => {
  const t = ROSE;
  const b = shell(TAXI_SHELL, t);
  crownOf(b, (x) => (x < 46 ? 13 : 30), BONE, t);
  // The bows of the hood show through the cloth.
  for (const x of [27, 35]) slab(b, x, 19, 1, 3, BONE[1]);
  arches(b, TAXI, t);
  bumpers(b, 4, 5);
  // Open windows: no glass, but people.
  b.poly(raise(b, [[25, 13], [27, 19], [43, 19], [48.6, 13]]), 0x54324e);
  b.art(28, 5, ['.rrrr.', 'rrrSSS', 'rrSkSk', 'rrSSSS', '.rSmS.', 'yyyyyy'], { r: C.taxi, S: HONEY.S, k: INK, m: HONEY.m, y: AQUA[2] });
  b.art(37, 5, ['.hhhh.', 'hhhSSS', 'hSkkSk', 'hSSSSS', '.sSmS.', 'wwwwww'], { h: 0x2b2233, S: UMBER.S, s: UMBER.s, k: INK, m: UMBER.m, w: C.paper });
  slab(b, 44, 13, 1, 5, CHROME[4]);
  over(b, 2, 12, 58, 1, t[4]);
  over(b, 6, 9, 50, 1, CHROME[4]);
  over(b, 6, 8, 50, 1, CHROME[1]);
  arches(b, TAXI, t);
  seam(b, 34, 4, 9, t);
  seam(b, 46, 5, 7, t);
  handle(b, 36, 11, t);
  lamps(b);
  inkRim(b);
  atlas.add('ride-convertible', b);
};

export const drawRides = (atlas: Atlas): void => {
  for (const draw of [woody, lowrider, mail, cab, pickup, convertible]) draw(atlas);
  // A town that loves these two has them in every colour.
  for (const [i, t] of [CORAL, AQUA, FOREST].entries()) camper(atlas, `ride-camper${COATS[i]}`, t);
  for (const [i, t] of [BABY, BUTTER, ROSE].entries()) bug(atlas, `ride-bug${COATS[i]}`, t);
};

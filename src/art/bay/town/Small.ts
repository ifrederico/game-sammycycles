import type { Atlas } from '../../Atlas.ts';
import { AMBER, FAIR } from '../../Figure.ts';
import { C, R, type Ramp } from '../../Palette.ts';
import {
  BONE, CHROME, GLOW, INK, IRON, LAMPLIGHT, RUBBER, TAILLIGHT, Pen,
  arches, handle, hull, pane, panel, post, raise, seam, shell, slab,
} from '../../StreetArt.ts';

/** Ordinary traffic of this town, parked: a small electric car, a delivery robot, a cargo bike for two children. */

const SKY: Ramp = [0x4a6a86, 0x86adc0, 0xbfdde2, 0xdcefee, 0xf5fbf4];

/** Plugged in. The post stands behind the car, so the drawing is as wide on the other side too. */
const plugged = (atlas: Atlas): void => {
  const t = SKY;
  const car = shell({ w: 44, h: 24, sill: 3, top: [[0, 10], [1, 15], [4, 20], [8, 23], [12, 24], [24, 24], [29, 22], [36, 15.4], [41, 13.4], [43, 11], [44, 8]] }, t);
  slab(car, 2, 12, 40, 1, t[3]);
  pane(car, raise(car, [[5, 14], [9, 20.6], [18, 20.6], [18, 14]]), 37);
  pane(car, raise(car, [[20, 14], [20, 20.6], [27.4, 20.6], [33.6, 14]]), 37);
  seam(car, 19, 4, 17, t);
  handle(car, 21, 11, t);
  slab(car, 40, 9, 3, 3, LAMPLIGHT, GLOW);
  slab(car, 1, 10, 2, 4, TAILLIGHT, GLOW);
  slab(car, 14, 6, 16, 1, R.mint[1]);
  // A leaf on the door.
  car.art(23, 14, ['..gg', '.gG.', 'gG..'], { g: 0x5aa06a, G: 0x9ad08a });
  arches(car, { wheels: [-13, 12], wheel: 's', lamp: [0, 0], tail: [0, 0] }, t);
  const b = new Pen(76, 40);
  // Charging post with a green light, and the cable in a slack loop.
  post(b, 5, 12, 7, 26, BONE);
  panel(b, 4, 36, 9, 3, IRON);
  b.rect(6, 15, 5, 6, IRON[1]).rect(7, 16, 3, 3, 0x7be08a, GLOW).hline(5, 11, 7, BONE[4]).rect(6, 24, 5, 1, 0x5aa06a);
  for (const [x, y] of [[12, 25], [13, 27], [13, 28], [14, 29], [14, 30], [15, 31], [16, 31], [17, 30], [17, 29], [18, 28]] as const) b.dot(x, y, RUBBER[1]).dot(x, y + 1, RUBBER[1]);
  b.blit(car, 16, 15);
  b.rect(17, 26, 3, 3, RUBBER[1]).dot(18, 27, 0x7be08a, GLOW);
  b.outline(INK);
  atlas.add('car-sf-0', b);
};

const robot = (atlas: Atlas): void => {
  const b = new Pen(34, 42);
  // Six small wheels, a lid, two friendly eyes, a flag.
  for (const x of [6, 14, 22]) b.oval(x + 3, 37.5, 3.4, 3.4, RUBBER[1]).oval(x + 3, 37.5, 1.5, 1.5, CHROME[2]);
  hull(b, raise(b, [[4, 7], [4, 20], [6, 23], [26, 23], [29, 20], [30, 14], [29, 7]]), BONE);
  b.rect(4, 26, 26, 2, C.taxi).hline(4, 28, 26, BONE[1]).hline(5, 23, 22, BONE[1]);
  b.rect(22, 21, 8, 5, INK).rect(24, 22, 2, 3, 0x8ff0e0, GLOW).rect(27, 22, 2, 3, 0x8ff0e0, GLOW);
  b.rect(8, 29, 8, 5, R.teal[2]).hline(8, 29, 8, R.teal[3]).art(10, 30, ['p.p', 'ppp', '.p.'], { p: C.paper });
  b.vline(7, 3, 16, IRON[2]).poly([[8, 3], [16, 6], [8, 9]], 0xf08142).hline(8, 3, 2, 0xffb27a);
  b.outline(INK);
  atlas.add('car-sf-1', b);
};

const wheel = (b: Pen, cx: number, cy: number, r: number): void => {
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI) / 3 + 0.3;
    b.line(cx - 0.5 - Math.cos(a) * (r - 1.5), cy - 0.5 - Math.sin(a) * (r - 1.5), cx - 0.5 + Math.cos(a) * (r - 1.5), cy - 0.5 + Math.sin(a) * (r - 1.5), CHROME[2]);
  }
  b.ring(cx, cy, r, 1.5, INK).ring(cx, cy, r - 1.5, 1, CHROME[3]).rect(cx - 1, cy - 1, 2, 2, CHROME[0]);
};

/** Two children in the box in front, helmets on, and nobody pedalling yet. */
const cargoBike = (atlas: Atlas): void => {
  const b = new Pen(68, 46);
  wheel(b, 11, 36, 8.6);
  wheel(b, 58, 38, 6.6);
  const f = new Pen(68, 46);
  const t = R.teal;
  for (const [x0, y0, x1, y1] of [[11, 35, 23, 37], [11, 35, 18, 23], [23, 37, 18, 21], [18, 23, 32, 23], [23, 37, 32, 38], [32, 20, 33, 38], [33, 38, 52, 38], [52, 38, 58, 37]] as const) f.line(x0, y0, x1, y1, t[3]).line(x0, y0 + 1, x1, y1 + 1, t[1]);
  f.rect(22, 36, 4, 4, CHROME[2]).hline(13, 18, 10, 0x9a6a45).hline(14, 19, 7, 0x6b3f36).line(32, 20, 29, 15, CHROME[3]).hline(25, 14, 5, 0x6b3f36).rect(8, 26, 3, 3, TAILLIGHT, GLOW);
  f.outline(INK);
  b.blit(f, 0, 0);
  for (const [x, y, s, helmet, coat] of [[36, 11, FAIR, C.taxi, R.pink], [46, 9, AMBER, C.cyan, R.peach]] as const) {
    const k = new Pen(68, 46);
    k.rect(x + 1, y + 8, 7, 10, coat[2]).vline(x + 1, y + 8, 10, coat[3]);
    k.art(x, y, ['..aaaaa..', '.aAaaaaa.', 'aAaaaaaaa', 'aaaaaaaaa', '.SSkSSkS.', '.SSkSSkS.', '.sSSSSSl.', '..sSmmS..'], { a: helmet, A: C.paper, S: s.S, s: s.s, l: s.b, k: INK, m: s.m });
    k.outline(INK);
    b.blit(k, 0, 0);
  }
  const box = new Pen(68, 46);
  box.poly([[34, 24], [58, 22], [54, 38], [36, 38]], R.wood[2]).line(34, 24, 57, 22, R.wood[4]).line(35, 29, 56, 28, R.wood[1]).line(36, 33, 55, 32, R.wood[1]).hline(36, 37, 18, R.wood[0]);
  // A sun on the side.
  box.oval(45, 31, 3, 3, C.taxi).dot(44, 30, C.paper).rect(55, 25, 2, 3, LAMPLIGHT, GLOW);
  box.outline(INK);
  b.blit(box, 0, 0);
  atlas.add('car-sf-2', b);
};

export const drawSmall = (atlas: Atlas): void => {
  plugged(atlas);
  robot(atlas);
  cargoBike(atlas);
};

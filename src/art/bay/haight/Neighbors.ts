import { ledge } from '../../BlockArt.ts';
import { MAT, mix, type Bitmap } from '../../Bitmap.ts';
import type { House } from '../Pack.ts';
import { COBALT, FOREST, HARBOR, OCHRE, PLUM, ROSE, RUST, SAGE, SAND, SHINGLE, TEAL, VIOLET, type Coat } from './Coats.ts';
import { blind, lady, wall } from './Ladies.ts';
import { boards, boxBay, cornice, cresting, drum, entrance, finial, flight, gable, garage, garland, hoop, light, porch, roundLights, scales, slantBay, spire, sunburst } from './Parts.ts';
import { IRON, STONE, arch, balusters, blooms, box, bush, cat, climb, courses, ladder, landing, pickets, pillar, pot, watering } from '../Yard.ts';

/** Who lives next door to the ladies: every other kind of house that was built up here between 1870 and 1930. No two have the same outline. */

const DARK = 0x2c3052;
/** A hipped or pent roof of shingles, seen from the front: `a` is how far its ends lean in. */
const hip = (b: Bitmap, x: number, y0: number, y1: number, w: number, a: number, c: Coat): void => {
  const n = y1 - y0;
  for (let j = 0; j < n; j++) {
    const k = Math.round(a * (1 - (j + 1) / n));
    scales(b, x + k, y0 + j, w - k * 2, 1, c.roof);
    b.rect(x + k, y0 + j, 1, 1, c.roof[4]).px(x + w - k - 1, y0 + j, c.roof[0]);
  }
  b.hline(x + a, y0, w - a * 2, c.roof[4]);
};

export const NEIGHBORS: Readonly<Record<string, House>> = {
  /** A turret that only begins on the second floor, and a terrace beside it. */
  'ha-oriel': lady(58, 180, 104, [HARBOR, RUST], (b, c, v) => {
    const y = b.h;
    wall(b, y - 104, c);
    garage(b, 6, y - 20, 25, 20, c, 6);
    slantBay(b, 3, y - 60, 31, c, 2, { colour: true, panel: 'garland' });
    porch(b, 38, y - 24, 18, 36, c, 12);
    flight(b, 40, y - 24, y, 13, c);
    light(b, 42, y - 90, 10, 18, 17, c, { hood: 'arch', blind: v ? blind(c) : undefined });
    cornice(b, 34, y - 107, 24, 9, c, 7);
    balusters(b, 35, y - 107, 23, 9, c.trim, c.wall[1]);
    for (const x of [38, 49]) pot(b, x, y - 114, 9);
    // The turret on its foot, which grows out of the bay in three rings.
    const [x, w] = [2, 33];
    for (let k = 0; k < 4; k++) hoop(b, x + 6 - k * 2, y - 66 - k * 2, w - 12 + k * 4, 3, c.trim);
    drum(b, x, y - 138, w, 67, c.wall);
    drum(b, x, y - 82, w, 9, c.scale, true);
    hoop(b, x, y - 74, w, 3, c.trim);
    hoop(b, x, y - 85, w, 3, c.trim);
    roundLights(b, x, y - 107, w, 20, c, 22);
    hoop(b, x, y - 113, w, 3, c.trim);
    roundLights(b, x, y - 134, w, 17, c, 26);
    b.rect(x + w, y - 136, 2, 66, c.wall[1]);
    hoop(b, x - 1, y - 143, w + 2, 5, c.trim);
    for (let i = 2; i < w - 2; i += 4) b.rect(x + i, y - 140, 2, 2, c.gilt[2]);
    spire(b, x + w / 2, y - 172, y - 142, 18, c);
    finial(b, x + 16, y - 170, 9, c.gilt);
  }),

  /** Two gables over two square bays, one flight of steps for both families. */
  'ha-twins': lady(98, 154, 100, [ROSE, SAGE], (b, c, v) => {
    const y = b.h;
    wall(b, y - 100, c);
    for (const [k, x] of [3, 61].entries()) {
      garage(b, x + 5, y - 20, 23, 20, c, k + 3);
      boxBay(b, x, y - 60, 34, c, 4 + k * 3, { colour: true, blind: v === k ? blind(c) : undefined });
      boxBay(b, x, y - 96, 34, c, 12 + k * 3, { colour: true });
    }
    porch(b, 38, y - 24, 22, 36, c, 30, true);
    flight(b, 40, y - 24, y, 18, c);
    light(b, 43, y - 87, 12, 18, 18, c, { hood: 'arch', colour: true });
    box(b, 41, y - 65, 16, c);
    cornice(b, 34, y - 106, 30, 8, c, 7);
    cresting(b, 36, y - 106, 26);
    for (const [k, x] of [20, 78].entries()) {
      const cx = k ? 77 : 20;
      gable(b, cx, y - 146, y - 100, k ? 21 : 20, c);
      ledge(b, x - 20, y - 101, 40, 4, c.trim, c.wall[1]);
      for (let i = 2; i < 38; i += 4) b.rect(x - 20 + i, y - 99, 2, 1, c.gilt[2]);
      light(b, cx - 4, y - 117, 8, 12, 20 + k, c, { hood: 'none' });
      sunburst(b, cx + 0.5, y - 121, 8, c.gilt, c.wall, c.trim, 9);
      finial(b, cx, y - 145, 8, c.gilt);
    }
  }),

  /** A cottage from before the rest of the street, behind its own fence. */
  'ha-cottage': lady(76, 90, 50, [SAND, HARBOR], (b, c) => {
    const y = b.h;
    // The house stands back; its garden runs around it.
    b.rect(8, y - 56, 58, 50, c.wall[2]);
    boards(b, 8, y - 56, 58, 50, c.wall);
    b.vline(8, y - 56, 50, c.trim[4]).vline(65, y - 56, 50, c.trim[1]);
    // A porch over the whole front, with a cat on its rail.
    b.rect(11, y - 44, 52, 34, c.wall[1]);
    entrance(b, 16, y - 10, c, 3);
    light(b, 40, y - 34, 16, 17, 6, c, { hood: 'none', colour: true });
    for (const x of [10, 34, 61]) b.rect(x, y - 46, 3, 38, c.trim[2]).vline(x, y - 46, 38, c.trim[4]).vline(x + 2, y - 46, 38, c.trim[1]).rect(x - 1, y - 43, 5, 2, c.gilt[2]);
    for (let i = 14; i < 60; i += 2) b.vline(i, y - 44, 3, c.trim[3]);
    balusters(b, 36, y - 9, 26, 10, c.trim, c.wall[0]);
    b.rect(8, y - 10, 58, 3, STONE[3]).hline(8, y - 8, 58, STONE[1]);
    hip(b, 4, y - 55, y - 46, 66, 4, c);
    ledge(b, 4, y - 47, 66, 3, c.trim, c.wall[0]);
    // The gable, low and wide.
    gable(b, 37, y - 84, y - 55, 27, c);
    ledge(b, 10, y - 57, 54, 3, c.trim, c.roof[0]);
    light(b, 33, y - 70, 8, 9, 9, c, { hood: 'none' });
    b.rect(55, y - 80, 7, 20, 0xb0644c).vline(55, y - 80, 20, 0xd08a68).vline(61, y - 80, 20, 0x7a4048).rect(54, y - 82, 9, 3, 0xc87a5c).hline(54, y - 82, 9, 0xe8ab88);
    cat(b, 48, y - 19);
    // Hollyhocks, roses, and the gate standing open.
    bush(b, 5, y, 12, 26);
    bush(b, 70, y, 14, 30);
    for (const [x, h, k] of [[45, 17, 0], [49, 22, 1], [66, 27, 0], [70, 22, 2], [3, 21, 1]] as const) for (let j = 0; j < 5; j++) b.rect(x + (j % 2), y - h + j * 3, 2, 2, [0xf890a8, 0xf8dc68, 0xf0587c][k]!);
    blooms(b, 34, y - 3, 34, [0xf0587c, 0xfff3d9, 0xf8a440]);
    pickets(b, 0, y, 14, 13, c.trim);
    pickets(b, 34, y, 42, 13, c.trim);
    b.rect(14, y - 6, 20, 6, STONE[2]).hline(14, y - 6, 20, STONE[4]).hline(14, y - 3, 20, STONE[1]);
    for (const x of [12, 33]) b.rect(x, y - 16, 3, 16, c.trim[2]).vline(x, y - 16, 16, c.trim[4]).rect(x, y - 18, 3, 2, c.gilt[3]);
  }),

  /** The oldest kind: a flat false front, tall round-headed windows, and stairs along the wall up to a door with columns. */
  'ha-italian': lady(56, 158, 136, [SAGE, OCHRE], (b, c, v) => {
    const y = b.h;
    wall(b, y - 138, c);
    courses(b, 0, y - 24, 56, 24, [c.wall[0], c.wall[1], mix(c.wall[2], c.wall[1], 0.45), c.wall[2], c.wall[3]], 6, 14);
    slantBay(b, 2, y - 62, 32, c, 3, { panel: 'scales' });
    slantBay(b, 2, y - 99, 32, c, 7, { panel: 'scales', blind: v ? blind(c) : undefined });
    ledge(b, 1, y - 102, 34, 4, c.trim, c.wall[1]);
    // Up in the front two round-headed windows over the bay.
    for (const [k, x] of [8, 21].entries()) light(b, x, y - 121, 8, 15, 12 + k, c, { hood: 'arch' });
    light(b, 41, y - 121, 9, 15, 15, c, { hood: 'arch' });
    light(b, 41, y - 92, 9, 21, 17, c, { hood: 'arch', colour: true });
    // Portico.
    b.rect(37, y - 62, 18, 38, c.wall[0]);
    entrance(b, 39, y - 24, c, 21);
    for (const x of [36, 52]) pillar(b, x, y - 58, y - 24, 4, c.trim);
    ledge(b, 34, y - 62, 22, 5, c.trim, -1);
    b.poly([[34, y - 62], [45, y - 69], [56, y - 62]], c.trim[2]);
    b.line(34, y - 63, 45, y - 70, c.trim[4]).line(45, y - 70, 56, y - 63, c.trim[1]).rect(43, y - 66, 4, 2, c.gilt[2]);
    b.rect(35, y - 24, 21, 24, c.wall[1]).hline(35, y - 24, 21, c.trim[4]).hline(35, y - 23, 21, c.trim[1]);
    climb(b, 2, y, 12, 1, c, c.trim, mix(c.wall[1], c.wall[0], 0.35));
    // The way to the kitchen, under the steps.
    b.rect(38, y - 18, 12, 18, c.trim[1]).rect(40, y - 16, 8, 16, c.door[1]).vline(40, y - 16, 16, c.door[3]).rect(42, y - 13, 4, 5, 0xf0c878, MAT.window + 7);
    // The great cornice, with a shell in the middle.
    cornice(b, 0, y - 141, 56, 14, c, 7);
    arch(b, 28, y - 141, 13, 11, c.trim[2]);
    arch(b, 28, y - 141, 11, 9, c.trim[3]);
    sunburst(b, 28, y - 141, 9, c.trim, c.scale, c.gilt, 9);
    for (const x of [1, 51]) b.rect(x, y - 148, 4, 7, c.trim[2]).vline(x, y - 148, 7, c.trim[4]).oval(x + 2, y - 150, 2.4, 2.4, c.gilt[3]);
    finial(b, 28, y - 151, 7, c.gilt);
  }),

  /** All posts and battens: a square bay from the street to the roof, under a cap of its own. */
  'ha-stick': lady(50, 162, 128, [TEAL, RUST], (b, c, v) => {
    const y = b.h;
    wall(b, y - 128, c);
    garage(b, 5, y - 20, 23, 20, c, 6);
    for (const [k, h] of [60, 96].entries()) boxBay(b, 2, y - h, 30, c, 5 + k * 4, { colour: k === 0, hood: 'none', blind: v === k ? blind(c) : undefined });
    // The top storey of the bay is all glass, for the plants.
    b.rect(2, y - 132, 26, 36, c.trim[2]).rect(28, y - 132, 4, 36, c.wall[1]);
    for (let k = 0; k < 3; k++) light(b, 5 + k * 8, y - 125, 6, 21, 14 + k, c, { hood: 'none', colour: true });
    for (let k = 0; k < 3; k++) bush(b, 8 + k * 8, y - 104, 6, 7 + (k % 2) * 3);
    b.rect(3, y - 103, 24, 5, c.scale[2]).hline(3, y - 103, 24, c.trim[4]).hline(3, y - 98, 24, c.trim[1]);
    ledge(b, 1, y - 133, 32, 4, c.trim, -1);
    hip(b, 0, y - 150, y - 133, 34, 11, c);
    cresting(b, 11, y - 150, 12);
    finial(b, 11, y - 150, 8, c.gilt);
    finial(b, 22, y - 150, 8, c.gilt);
    // Battens on the narrow side, crossed at the top like a trellis.
    porch(b, 34, y - 24, 16, 38, c, 21);
    flight(b, 36, y - 24, y, 12, c);
    light(b, 38, y - 92, 8, 19, 24, c, { hood: 'peak' });
    for (const x of [34, 48]) b.vline(x, y - 126, 60, c.trim[3]);
    b.rect(34, y - 124, 15, 15, c.scale[2]);
    for (const [x0, x1] of [[34, 48], [48, 34]] as const) b.line(x0, y - 124, x1, y - 110, c.gilt[2]);
    b.oval(41.5, y - 116.5, 3, 3, c.gilt[3]).oval(41.5, y - 116.5, 1.6, 1.6, c.wall[1]);
    ledge(b, 34, y - 109, 16, 2, c.trim, c.wall[1]);
    cornice(b, 32, y - 131, 18, 8, c, 7);
  }),

  /** Six flats behind two round bays. On every landing somebody grows something. */
  'ha-edward': lady(94, 168, 154, [SAND, COBALT], (b, c, v) => {
    const y = b.h;
    wall(b, y - 154, c);
    courses(b, 0, y - 42, 94, 42, [c.wall[0], c.wall[1], mix(c.wall[2], c.trim[2], 0.3), mix(c.wall[3], c.trim[3], 0.4), c.trim[3]], 7, 16);
    for (const [k, x] of [6, 64].entries()) garage(b, x, y - 22, 24, 22, c, 2 + k);
    // Three doors in one arch between columns.
    b.rect(35, y - 38, 24, 38, c.wall[0]).rect(38, y - 6, 18, 6, STONE[2]).hline(38, y - 6, 18, STONE[4]).hline(38, y - 3, 18, STONE[1]);
    entrance(b, 38, y - 6, c, 9, true);
    for (const x of [33, 57]) pillar(b, x, y - 40, y, 4, c.trim);
    ledge(b, 30, y - 45, 34, 6, c.trim, c.wall[0]);
    garland(b, 38, y - 43, 18, c.gilt);
    for (const [f, h] of [78, 114, 150].entries()) {
      for (const [k, x] of [3, 61].entries()) {
        drum(b, x, y - h, 30, 36, c.wall);
        b.rect(x + 30, y - h + 3, 2, 33, c.wall[1]);
        roundLights(b, x, y - h + 6, 30, 19, c, 12 + f * 5 + k * 8, f === 2);
        drum(b, x, y - h + 28, 30, 7, c.scale, true);
        hoop(b, x - 1, y - h - 1, 32, 4, c.trim);
        if (f === 0) hoop(b, x + 1, y - 44, 28, 3, c.trim);
      }
      light(b, 42, y - h + 7, 10, 20, 33 + f, c, { hood: f ? 'flat' : 'arch', blind: f === v ? blind(c) : undefined });
      if (f < 2) {
        balusters(b, 36, y - h + 33, 22, 8, IRON);
        b.hline(35, y - h + 33, 24, IRON[0]);
      }
    }
    pot(b, 37, y - 47, 8);
    pot(b, 52, y - 47, 6, c.door[2]);
    box(b, 37, y - 87, 20, c, [0xf8a440, 0xfff3d9]);
    cornice(b, 0, y - 162, 94, 13, c, 8);
    cresting(b, 34, y - 162, 26);
  }),

  /** On a shelf of rock: a garden wall with a stair in it, and the house high above, with its back to the fog. */
  'ha-ledge': lady(84, 164, 110, [PLUM, SHINGLE], (b, c, v) => {
    const y = b.h;
    // The house first, smaller than its garden.
    b.rect(12, y - 118, 62, 72, c.wall[2]);
    boards(b, 12, y - 118, 62, 72, c.wall);
    b.vline(12, y - 118, 72, c.trim[4]).vline(73, y - 118, 72, c.trim[1]);
    slantBay(b, 15, y - 116, 30, c, 4, { colour: true, panel: 'scales' });
    porch(b, 51, y - 52, 19, 36, c, 9);
    light(b, 55, y - 111, 10, 17, 13, c, { hood: 'peak', blind: v ? blind(c) : undefined });
    light(b, 19, y - 74, 9, 16, 15, c, { hood: 'flat' });
    light(b, 33, y - 74, 9, 16, 16, c, { hood: 'flat' });
    hip(b, 7, y - 144, y - 117, 72, 18, c);
    cornice(b, 7, y - 121, 72, 8, c, 8);
    gable(b, 43, y - 158, y - 128, 17, c);
    ledge(b, 27, y - 129, 32, 3, c.trim, c.roof[0]);
    light(b, 38, y - 143, 10, 12, 19, c, { hood: 'none' });
    finial(b, 43, y - 157, 7, c.gilt);
    b.rect(66, y - 154, 7, 24, 0xb0644c).vline(66, y - 154, 24, 0xd08a68).vline(72, y - 154, 24, 0x7a4048).rect(65, y - 156, 9, 3, 0xc87a5c);
    // The wall of the terrace, and the cellar in it.
    courses(b, 0, y - 48, 84, 48, STONE, 6, 13);
    b.hline(0, y - 48, 84, STONE[4]).hline(0, y - 47, 84, STONE[3]).hline(0, y - 45, 84, STONE[1]);
    garage(b, 6, y - 22, 26, 22, c, 1);
    b.rect(4, y - 26, 30, 4, STONE[3]).hline(4, y - 26, 30, STONE[4]).hline(4, y - 23, 30, STONE[1]).rect(17, y - 28, 4, 6, STONE[4]);
    // Up along the wall, a landing, and on.
    b.rect(40, y - 45, 44, 45, mix(STONE[1], STONE[2], 0.35));
    climb(b, 77, y - 24, 12, -1, c, STONE, STONE[1]);
    b.rect(74, y - 24, 10, 24, STONE[2]).hline(74, y - 24, 10, STONE[4]).hline(74, y - 23, 10, STONE[3]);
    climb(b, 40, y, 12, 1, c, STONE, STONE[1]);
    // What hangs over the wall.
    for (let i = 0; i < 48; i++) {
      const n = 6 + Math.round(5 * Math.sin(i * 0.5) + ((i * 7) % 5));
      if (i % 17 < 13) b.vline(i, y - 48, n, i % 3 ? 0x4a7058 : 0x64865b).px(i, y - 48 + (n >> 1), i % 4 === 1 ? 0xf890a8 : 0x86a869);
    }
    bush(b, 5, y - 47, 13, 14);
    bush(b, 79, y - 47, 11, 18);
    watering(b, 17, y - 47, 0xf8a440, 0x5a3a3a);
    balusters(b, 0, y - 47, 51, 8, c.trim);
  }),

  /** Brown shingles down to the ground and a barn roof: built by people who did not care for lace. */
  'ha-shingle': lady(76, 150, 92, [SHINGLE], (b, c) => {
    const y = b.h;
    b.rect(0, y - 92, 76, 92, c.wall[2]);
    scales(b, 0, y - 92, 76, 92, c.wall);
    b.vline(0, y - 92, 92, c.wall[4]).vline(75, y - 92, 92, c.wall[0]);
    // Barn roof: steep below, flat above.
    for (let j = 0; j < 58; j++) {
      const k = j < 20 ? 6 + (j / 20) * 21 : 27 + ((j - 20) / 38) * 12;
      const [x0, x1] = [Math.round(38 - k), Math.round(38 + k)];
      const v = y - 150 + 8 + j;
      scales(b, x0, v, x1 - x0, 1, c.scale);
      b.rect(x0 - 1, v, 3, 1, c.roof[3]).rect(x1 - 2, v, 3, 1, c.roof[0]).rect(x0 + 2, v, 3, 1, c.trim[j % 2 ? 3 : 4]).rect(x1 - 5, v, 3, 1, c.trim[1]);
    }
    b.rect(31, y - 144, 14, 4, c.roof[2]).hline(31, y - 144, 14, c.roof[4]);
    // Four windows in a row up there, one round one above them.
    b.oval(38, y - 125, 6.5, 6.5, c.trim[2]).oval(38, y - 125, 5, 5, 0x445876, MAT.window + 11).vline(38, y - 130, 10, c.trim[2]).hline(33, y - 125, 10, c.trim[2]);
    b.rect(12, y - 114, 52, 21, c.trim[2]).hline(12, y - 114, 52, c.trim[4]);
    for (let k = 0; k < 4; k++) light(b, 16 + k * 12, y - 111, 8, 14, 3 + k, c, { hood: 'none' });
    box(b, 13, y - 90, 50, c, [0xf0587c, 0xfff3d9, 0xf8a440]);
    ledge(b, 0, y - 86, 76, 4, c.trim, c.wall[0]);
    // A wide low window with small panes, a deep porch on brackets.
    b.rect(5, y - 74, 34, 26, c.trim[2]).hline(5, y - 74, 34, c.trim[4]);
    for (let k = 0; k < 3; k++) light(b, 9 + k * 10, y - 70, 7, 18, 12 + k, c, { hood: 'none', colour: true });
    box(b, 5, y - 44, 34, c, [0xf8dc68, 0xf890a8]);
    b.rect(46, y - 66, 26, 42, c.wall[0]);
    entrance(b, 52, y - 24, c, 18);
    for (const x of [44, 70]) b.rect(x, y - 66, 4, 42, c.door[2]).vline(x, y - 66, 42, c.door[4]).vline(x + 3, y - 66, 42, c.door[0]);
    hip(b, 41, y - 78, y - 66, 35, 6, c);
    ledge(b, 41, y - 67, 35, 3, c.trim, -1);
    flight(b, 51, y - 24, y, 16, c);
    garage(b, 7, y - 21, 28, 21, c, 9);
    bush(b, 43, y, 11, 22);
    bush(b, 71, y, 10, 17);
    cat(b, 53, y - 78, 0xf4e0c0, 0xfff7ef);
  }),

  /** The wooden church on the corner. Its door is as red as its window. */
  'ha-chapel': lady(78, 196, 84, [SAND, HARBOR], (b, c) => {
    const y = b.h;
    // Nave.
    b.rect(24, y - 84, 54, 84, c.wall[2]);
    boards(b, 24, y - 84, 54, 84, c.wall);
    b.vline(77, y - 84, 84, c.trim[1]);
    gable(b, 51, y - 136, y - 84, 27, c);
    ledge(b, 24, y - 85, 54, 3, c.trim, c.wall[1]);
    // Rose window.
    b.oval(51, y - 104, 11, 11, c.trim[2]).oval(51, y - 104, 9.4, 9.4, c.trim[4]).oval(51, y - 104, 8.6, 8.6, 0x3a4a78);
    for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) {
      const d = Math.hypot(i, j);
      if (d > 8) continue;
      const k = Math.floor(((Math.atan2(j, i) + Math.PI) / (Math.PI * 2)) * 8 + 0.5) % 8;
      if (d > 2.6 && d < 7.6) b.px(51 + i, y - 104 + j, [0xd8685c, 0xf0c060, 0x4f9e9c, 0x6a86c8][k % 4]!, MAT.window + 4);
    }
    b.oval(51, y - 104, 2.6, 2.6, 0xf8dc88, MAT.window + 5);
    // Pointed windows and the door between them.
    const lancet = (x: number, top: number, w: number, h: number, id: number): void => {
      for (let j = -Math.round(w * 0.9); j < h; j++) {
        const half = j < 0 ? Math.round((w / 2 + 2) * Math.sqrt(Math.max(0, 1 - (j / (w * 0.95)) ** 2)) ** 1.4) : w / 2 + 2;
        b.hline(x - half, top + j, half * 2, c.trim[j < 2 ? 4 : 2]);
        const inner = half - 2;
        if (inner > 0 && j < h - 1) for (let i = -inner; i < inner; i++) b.px(x + i, top + j, [0xf0c060, 0xd8685c, 0x4f9e9c, 0x6a86c8][(Math.floor((i + 20) / 2) + Math.floor((j + 40) / 4)) % 4]!, MAT.window + id);
      }
      b.hline(x - w / 2 - 3, top + h, w + 6, c.trim[3]).hline(x - w / 2 - 3, top + h + 1, w + 6, c.wall[1]);
    };
    lancet(32, y - 58, 8, 30, 8);
    lancet(70, y - 58, 8, 30, 9);
    b.poly([[38, y - 58], [51, y - 76], [64, y - 58]], c.trim[2]).line(38, y - 59, 51, y - 77, c.trim[4]).line(51, y - 77, 64, y - 59, c.trim[1]);
    b.rect(41, y - 58, 20, 58, c.trim[2]).vline(41, y - 58, 58, c.trim[4]).vline(60, y - 58, 58, c.trim[1]);
    b.oval(51, y - 48, 8, 11, 0xf2cf84, MAT.window + 12).rect(43, y - 44, 16, 38, 0xa83a40);
    for (const x of [43, 51]) b.vline(x, y - 44, 38, 0xd86058).rect(x + 2, y - 40, 5, 14, 0x8a2c3c).rect(x + 2, y - 23, 5, 14, 0x8a2c3c).hline(x + 2, y - 26, 5, 0xc85050).hline(x + 2, y - 9, 5, 0xc85050);
    b.rect(48, y - 25, 2, 2, c.gilt[4]).rect(52, y - 25, 2, 2, c.gilt[4]);
    b.rect(39, y - 6, 24, 6, STONE[2]).hline(39, y - 6, 24, STONE[4]).hline(37, y - 3, 28, STONE[4]).hline(37, y - 2, 28, STONE[1]);
    // The tower, with a bell in it.
    b.rect(2, y - 142, 24, 142, c.wall[2]);
    boards(b, 2, y - 142, 24, 142, c.wall);
    b.vline(2, y - 142, 142, c.trim[4]).vline(3, y - 142, 142, c.trim[2]).vline(24, y - 142, 142, c.trim[2]).vline(25, y - 142, 142, c.trim[1]).rect(26, y - 84, 3, 84, c.wall[1]);
    scales(b, 4, y - 72, 20, 12, c.scale);
    for (const h of [60, 74, 104]) ledge(b, 1, y - h, 26, 3, c.trim, c.wall[1]);
    lancet(14, y - 44, 8, 26, 14);
    lancet(14, y - 92, 6, 12, 15);
    b.rect(7, y - 134, 14, 26, c.trim[2]).oval(14, y - 132, 7, 6, c.trim[3]).rect(9, y - 131, 10, 22, DARK).oval(14, y - 131, 5, 4, DARK);
    b.oval(14, y - 121, 4, 5, c.gilt[2]).rect(9, y - 120, 10, 3, c.gilt[2]).hline(9, y - 118, 10, c.gilt[1]).vline(12, y - 124, 5, c.gilt[4]).rect(13, y - 117, 2, 2, c.gilt[1]).vline(14, y - 130, 5, IRON[2]);
    ledge(b, 0, y - 145, 28, 4, c.trim, c.wall[1]);
    spire(b, 14, y - 190, y - 145, 15, c);
    finial(b, 14, y - 188, 8, c.gilt);
    bush(b, 31, y, 12, 13);
    bush(b, 71, y, 13, 15);
  }),

  /** The narrowest house of the street: one window wide. Its bicycle lives on the balcony. */
  'ha-sliver': lady(36, 162, 138, [FOREST, VIOLET], (b, c, v) => {
    const y = b.h;
    wall(b, y - 140, c);
    // Door on the pavement, a shell over it.
    b.rect(3, y - 46, 30, 46, c.scale[1]);
    entrance(b, 6, y - 3, c, 3);
    b.rect(4, y - 3, 18, 3, STONE[2]).hline(4, y - 3, 18, STONE[4]);
    light(b, 25, y - 29, 6, 15, 5, c, { hood: 'none' });
    sunburst(b, 13, y - 33, 10, c.gilt, c.wall, c.trim, 9);
    pot(b, 25, y, 9);
    ledge(b, 0, y - 48, 36, 4, c.trim, c.wall[1]);
    // Balcony with a bicycle.
    b.rect(5, y - 86, 26, 36, c.trim[2]).vline(5, y - 86, 36, c.trim[4]).rect(8, y - 83, 20, 33, c.door[0]);
    light(b, 8, y - 82, 9, 32, 7, c, { hood: 'none', colour: true });
    light(b, 19, y - 82, 9, 32, 7, c, { hood: 'none', colour: true });
    for (const cx of [10, 24]) b.ring(cx + 0.5, y - 56, 5, 1.2, DARK);
    b.line(10, y - 56, 15, y - 63, 0xf8a440).line(15, y - 63, 22, y - 63, 0xf8a440).line(15, y - 56, 22, y - 63, 0xf8a440).line(10, y - 56, 15, y - 56, 0xf8a440).line(24, y - 56, 22, y - 66, 0xf8a440).hline(13, y - 65, 4, DARK).hline(21, y - 67, 4, DARK).line(15, y - 57, 14, y - 64, 0xf8a440);
    balusters(b, 1, y - 49, 34, 7, IRON);
    // Two more floors behind one high round bay.
    drum(b, 4, y - 136, 27, 46, c.wall);
    hoop(b, 3, y - 92, 29, 4, c.trim);
    roundLights(b, 4, y - 132, 27, 27, c, 20 + v);
    drum(b, 4, y - 101, 27, 9, c.scale, true);
    b.rect(31, y - 134, 2, 44, c.wall[1]);
    // The top is an arch with a round window in it.
    arch(b, 18, y - 140, 18, 19, c.trim[2]);
    arch(b, 18, y - 140, 16, 17, c.trim[4]);
    arch(b, 18, y - 140, 15, 16, c.scale[2]);
    for (let j = 0; j < 15; j++) for (let i = 0; i < 36; i++) if (b.get(i, y - 141 - j) === c.scale[2]) scales(b, i, y - 141 - j, 1, 1, c.scale);
    b.oval(18, y - 147, 5, 5, c.trim[3]).oval(18, y - 147, 3.6, 3.6, 0x5d7b96, MAT.window + 24).vline(18, y - 150, 6, c.trim[2]);
    cornice(b, 0, y - 143, 36, 8, c, 8);
    finial(b, 18, y - 157, 5, c.gilt);
  }),

  /** Porches as deep as rooms, one above the other: half of the family lives out here. */
  'ha-gallery': lady(72, 146, 106, [ROSE, SAGE], (b, c, v) => {
    const y = b.h;
    wall(b, y - 108, c);
    for (const x of [4, 44]) garage(b, x, y - 20, 24, 20, c, x);
    for (const [f, h] of [24, 64].entries()) {
      b.rect(2, y - h - 40, 68, 40, mix(c.wall[1], c.wall[0], 0.45));
      if (f) {
        for (const [k, x] of [9, 30, 51].entries()) light(b, x, y - h - 29, 12, 22, 9 + k, c, { hood: 'none', colour: true });
      } else {
        light(b, 8, y - h - 28, 14, 20, 4, c, { hood: 'none', colour: true });
        entrance(b, 29, y - h, c, 6);
        light(b, 51, y - h - 28, 14, 20, 7, c, { hood: 'none', colour: true });
      }
      b.rect(2, y - h - 40, 68, 3, c.wall[0]).hline(2, y - h - 37, 68, c.trim[3]).hline(2, y - h - 33, 68, c.trim[2]);
      for (let i = 3; i < 69; i += 2) b.vline(i, y - h - 36, 3, c.trim[3]);
      for (const x of [1, 24, 45, 68]) {
        b.rect(x, y - h - 37, 3, 37, c.trim[2]).vline(x, y - h - 37, 37, c.trim[4]).vline(x + 2, y - h - 37, 37, c.trim[1]).hline(x, y - h - 14, 3, c.gilt[2]);
        for (let j = 0; j < 4; j++) for (const s of [-1, 1]) for (let i = 1; i < 5 - j; i++) if (x + 1 + s * (i + 1) > 1 && x + 1 + s * (i + 1) < 70) b.px(x + 1 + s * (i + 1), y - h - 32 + j, (i + j) % 2 ? c.gilt[2] : c.trim[3]);
      }
    }
    // Upstairs somebody waters what hangs over the rail; downstairs stands a swing seat.
    if (v === 0) watering(b, 8, y - 64, 0x58b888, 0xc86a3c);
    else for (const x of [10, 52]) pot(b, x, y - 64, 12);
    b.rect(48, y - 34, 18, 3, c.gilt[2]).hline(48, y - 34, 18, c.gilt[4]).rect(48, y - 40, 18, 5, c.door[2]).hline(48, y - 40, 18, c.door[4]).vline(49, y - 57, 17, IRON[2]).vline(64, y - 57, 17, IRON[2]);
    balusters(b, 1, y - 64, 70, 9, c.trim);
    ledge(b, 0, y - 64, 72, 4, c.trim, c.wall[0]);
    blooms(b, 27, y - 66, 16, [0xf890a8, 0xf8dc68]);
    balusters(b, 1, y - 24, 27, 9, c.trim);
    balusters(b, 44, y - 24, 27, 9, c.trim);
    ledge(b, 0, y - 24, 28, 3, c.trim, c.wall[0]);
    ledge(b, 44, y - 24, 28, 3, c.trim, c.wall[0]);
    flight(b, 30, y - 24, y, 13, c);
    // Roof with a lookout.
    hip(b, 0, y - 128, y - 107, 72, 15, c);
    cornice(b, 0, y - 110, 72, 8, c, 8);
    b.rect(26, y - 138, 20, 15, c.wall[2]).vline(26, y - 138, 15, c.trim[4]).vline(45, y - 138, 15, c.trim[1]);
    for (let k = 0; k < 3; k++) light(b, 29 + k * 5, y - 134, 4, 8, 16 + k, c, { hood: 'none' });
    ledge(b, 24, y - 126, 24, 2, c.trim, c.roof[0]);
    hip(b, 23, y - 145, y - 137, 26, 9, c);
    ledge(b, 23, y - 138, 26, 2, c.trim, -1);
  }),

  /** Four white columns, as if a senator lived here. Eleven students do. */
  'ha-columns': lady(106, 144, 112, [HARBOR, OCHRE], (b, c, v) => {
    const y = b.h;
    wall(b, y - 114, c);
    courses(b, 0, y - 18, 106, 18, STONE, 6, 14);
    ledge(b, 0, y - 20, 106, 3, STONE, c.wall[1]);
    for (const [k, x] of [9, 83].entries()) {
      light(b, x, y - 60, 14, 27, 3 + k, c, { hood: 'peak', colour: true });
      light(b, x, y - 100, 14, 20, 7 + k, c, { hood: 'flat', blind: v === k ? blind(c) : undefined });
      box(b, x - 1, y - 76, 16, c);
    }
    b.rect(30, y - 106, 46, 86, mix(c.wall[1], c.wall[0], 0.4));
    entrance(b, 44, y - 20, c, 11, true);
    b.oval(53, y - 50, 11, 7, c.trim[2]).oval(53, y - 50, 9, 5.4, 0xf2cf84, MAT.window + 11).rect(42, y - 50, 22, 4, c.trim[2]).hline(42, y - 50, 22, c.trim[4]);
    for (const [k, x] of [37, 48, 61].entries()) light(b, x, y - 95, 8, 20, 14 + k, c, { hood: 'none' });
    balusters(b, 30, y - 66, 46, 8, c.trim);
    ledge(b, 30, y - 66, 46, 3, c.trim, c.wall[0]);
    for (const x of [28, 41, 60, 73]) pillar(b, x, y - 106, y - 20, 6, c.trim);
    ledge(b, 24, y - 114, 58, 8, c.trim, c.wall[0]);
    for (let i = 27; i < 80; i += 4) b.rect(i, y - 110, 2, 2, c.trim[1]);
    b.poly([[23, y - 114], [53, y - 136], [83, y - 114]], c.trim[2]).poly([[31, y - 116], [53, y - 132], [75, y - 116]], c.scale[2]);
    b.line(23, y - 115, 53, y - 137, c.trim[4]).line(24, y - 115, 53, y - 136, c.trim[4]).line(53, y - 137, 83, y - 115, c.trim[1]);
    b.oval(53, y - 121, 5, 5, c.trim[3]).oval(53, y - 121, 3.4, 3.4, 0x5d7b96, MAT.window + 21);
    garland(b, 38, y - 119, 9, c.gilt);
    garland(b, 60, y - 119, 9, c.gilt);
    for (const x of [0, 80]) {
      cornice(b, x, y - 117, 26, 8, c, 8);
      balusters(b, x, y - 117, 26, 9, c.trim, mix(c.roof[2], c.wall[1], 0.5));
    }
    for (const x of [0, 102]) b.rect(x, y - 129, 4, 13, c.trim[2]).vline(x, y - 129, 13, c.trim[4]).oval(x + 2, y - 131, 2.6, 2.6, c.gilt[3]);
    // Broad steps between two urns.
    for (let k = 0; k < 7; k++) b.hline(40 - k, y - 20 + k * 3, 27 + k * 2, STONE[4]).rect(40 - k, y - 19 + k * 3, 27 + k * 2, 2, STONE[k % 2 ? 1 : 2]);
    for (const x of [30, 72]) pot(b, x, y - 20, 13, 0xd8cab8);
  }),

  /** Five storeys of 1925, with everybody's laundry and flowers on the fire escape. */
  'ha-tall': lady(86, 212, 198, [RUST, TEAL], (b, c, v) => {
    const y = b.h;
    const [B, T] = [c.wall, c.trim];
    b.rect(0, y - 200, 86, 200, B[2]);
    courses(b, 0, y - 200, 86, 156, B, 4, 8);
    b.vline(0, y - 200, 200, B[4]).vline(85, y - 200, 200, B[0]);
    courses(b, 0, y - 44, 86, 44, STONE, 7, 15);
    // Lobby: an arch, a lamp on each side, an awning up to the kerb.
    b.oval(43, y - 30, 14, 14, T[4]).rect(29, y - 30, 28, 30, T[2]).oval(43, y - 30, 11, 11, 0xf2cf84, MAT.window + 2).rect(32, y - 30, 22, 30, c.door[0]);
    entrance(b, 34, y - 3, c, 2, true);
    b.rect(30, y - 3, 26, 3, STONE[2]).hline(30, y - 3, 26, STONE[4]);
    for (const x of [22, 61]) b.rect(x, y - 27, 3, 5, 0xffe2a0, MAT.glow).hline(x - 1, y - 28, 5, IRON[1]).hline(x, y - 22, 3, IRON[1]);
    for (const [k, x] of [6, 67].entries()) {
      light(b, x, y - 33, 12, 20, 5 + k, c, { hood: 'flat' });
      bush(b, x + 6, y, 17, 10);
    }
    ledge(b, 0, y - 46, 86, 4, T, B[0]);
    for (let f = 0; f < 4; f++) {
      const v0 = y - 78 - f * 36;
      for (const [k, x] of [6, 21].entries()) light(b, x, v0, 9, 20, 9 + f * 4 + k, c, { hood: f === 3 ? 'arch' : 'flat', blind: (f * 2 + k + v) % 5 === 1 ? blind(c) : undefined });
      light(b, 68, v0, 11, 20, 11 + f * 4, c, { hood: f === 3 ? 'arch' : 'flat', blind: (f + v) % 4 === 2 ? blind(c) : undefined });
      light(b, 45, v0, 11, 23, 12 + f * 4, c, { hood: 'none' });
      if (f) landing(b, 36, v0 + 24, 27);
      else landing(b, 36, v0 + 24, 27);
      if (f < 3) ladder(b, f % 2 ? 54 : 38, v0 - 12, f % 2 ? 42 : 50, v0 + 22);
    }
    // Life out there: pots, a line with washing, a cat.
    pot(b, 38, y - 55, 6);
    for (const [k, x] of [38, 44, 50].entries()) b.rect(x, y - 98, 5, 7 + (k % 2) * 2, [0xf8dc68, 0xf890a8, 0x68c8d8][k]!).hline(x, y - 98, 5, 0xfff3d9);
    pot(b, 56, y - 127, 9, 0x4490cc);
    pot(b, 38, y - 127, 6);
    cat(b, 52, y - 164, 0xf0e0c8, 0xe0963c);
    ledge(b, 0, y - 196, 86, 3, T, B[1]);
    // The parapet: tiles over a curved front.
    arch(b, 43, y - 196, 22, 14, B[2]);
    for (let x = 0; x < 86; x++) {
      const d = Math.abs(x + 0.5 - 43);
      const up = d < 21 ? Math.round(Math.sqrt(1 - (d / 22) ** 2) * 12) : 0;
      b.rect(x, y - 202 - (d < 21 ? up - 2 : 2), 1, 4, T[x % 4 === 3 ? 1 : 3]).px(x, y - 202 - (d < 21 ? up - 2 : 2), T[4]);
    }
    b.oval(43, y - 203, 4.5, 4.5, T[3]).oval(43, y - 203, 3, 3, c.gilt[2]);
    for (const x of [2, 80]) b.rect(x, y - 209, 4, 7, T[2]).vline(x, y - 209, 7, T[4]).oval(x + 2, y - 209.5, 2.4, 2.4, c.gilt[3]);
  }),

  /** A bowed front from the pavement to the roof, and a dome of copper on it. */
  'ha-dome': lady(68, 170, 126, [PLUM, OCHRE], (b, c, v) => {
    const y = b.h;
    const COPPER = [0x3a6a72, 0x55918c, 0x7ab8a4, 0x9ed0b4, 0xcdeccc] as const;
    wall(b, y - 126, c);
    const [x, w] = [3, 42];
    drum(b, x, y - 128, w, 128, c.wall);
    b.rect(x + w, y - 126, 2, 126, c.wall[1]);
    drum(b, x, y - 22, w, 22, c.scale, true);
    for (const [f, h] of [54, 90, 122].entries()) {
      roundLights(b, x, y - h + 2, w, f === 2 ? 17 : 21, c, 4 + f * 6, f !== 1);
      hoop(b, x, y - h - 4, w, 3, c.trim);
      if (f < 2) {
        drum(b, x, y - h - 13, w, 7, c.scale, true);
        garland(b, x + 14, y - h - 12, 13, c.gilt);
      }
    }
    hoop(b, x, y - 25, w, 3, c.trim);
    b.rect(12, y - 16, 8, 9, 0x445876, MAT.window + 3).rect(25, y - 16, 8, 9, 0x445876, MAT.window + 3).frame(11, y - 17, 10, 11, c.trim[3]).frame(24, y - 17, 10, 11, c.trim[3]);
    // Beside it the way in, and windows on the stairs.
    porch(b, 49, y - 24, 18, 36, c, 25);
    flight(b, 51, y - 24, y, 13, c);
    light(b, 53, y - 88, 9, 19, 30, c, { hood: 'peak' });
    light(b, 53, y - 117, 9, 14, 31, c, { hood: 'none', blind: v ? blind(c) : undefined });
    cornice(b, 45, y - 129, 23, 9, c, 7);
    balusters(b, 46, y - 129, 22, 8, c.trim, c.wall[1]);
    hoop(b, x - 1, y - 132, w + 2, 6, c.trim);
    for (let i = 2; i < w - 2; i += 4) b.rect(x + i, y - 129, 2, 2, c.gilt[2]);
    // The dome in ribs, a lantern on top.
    for (let j = 0; j < 24; j++) {
      const half = Math.round(20 * Math.sqrt(1 - (j / 25) ** 2));
      for (let i = -half; i < half; i++) {
        const u = (i + half) / (half * 2);
        const rib = Math.abs(((u * 6) % 1) - 0.5) > 0.44;
        b.px(24 + i, y - 133 - j, rib ? COPPER[u < 0.5 ? 1 : 0] : u < 0.12 ? COPPER[2] : u < 0.34 ? COPPER[4] : u < 0.62 ? COPPER[3] : u < 0.84 ? COPPER[2] : COPPER[1]);
      }
    }
    b.rect(20, y - 163, 8, 8, c.trim[2]).vline(20, y - 163, 8, c.trim[4]).rect(22, y - 161, 4, 6, 0xf2cf84, MAT.window + 34).hline(19, y - 164, 10, c.trim[4]).hline(19, y - 156, 10, c.trim[1]);
    b.oval(24, y - 164, 4, 3, COPPER[3]);
    finial(b, 24, y - 164, 6, c.gilt);
  }),
};

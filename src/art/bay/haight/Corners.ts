import { awning, bust, crate, frontDoor, glass, label, ledge, pane, pendant, spines } from '../../BlockArt.ts';
import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { BIG, TINY } from '../../Font.ts';
import { C, R, ramp, type Ramp } from '../../Palette.ts';
import type { Draw, House } from '../Pack.ts';
import { COBALT, FOREST, GOLDEN, HARBOR, OCHRE, PLUM, ROSE, RUST, SAGE, SAND, TEAL, TRIM, VIOLET, type Coat } from './Coats.ts';
import { blind, lady, wall } from './Ladies.ts';
import { cornice, cresting, drum, entrance, finial, gable, garage, hoop, light, roundLights, scales, slantBay, spire, stained, sunburst } from './Parts.ts';
import { base, sign } from './Shops.ts';
import { IRON, STONE, WARM, arch, balusters, blooms, box, bush, cat, courses, fairy, pickets, pillar, pot, watering } from '../Yard.ts';

/** What a street needs besides houses: somewhere to buy bread, see a film, borrow a book, and somebody who puts out fires. */

const TILE: Ramp = [0x7a3438, 0xa84c3c, 0xd46a48, 0xe88c60, 0xf8b888];
const GLASS_ROOF = [0x5d8a96, 0x7fb0b4, 0xa8d4cc, 0xd8f0dc] as const;

/** A shop of any width, laid into a house. */
const shop = (b: Bitmap, x: number, y: number, w: number, h: number, draw: Draw): void => {
  const t = new Bitmap(w, h);
  draw(t);
  b.blit(t, x, y);
};

/** Round roof tiles, a course of three rows. */
const tiles = (b: Bitmap, x: number, y: number, w: number, rows = 2): void => {
  for (let j = 0; j < rows * 3; j++) for (let i = 0; i < w; i++) b.px(x + i, y + j, j % 3 === 2 ? TILE[i % 4 === 3 ? 0 : 1] : TILE[i % 4 === 3 ? 1 : i % 4 === 0 ? 4 : i % 4 === 1 ? 3 : 2]);
  for (let i = 0; i < w; i++) if (i % 4 !== 3) b.px(x + i, y + rows * 3, TILE[1]);
};

/** A window with a round head in a plain frame. */
const round = (b: Bitmap, x: number, y: number, w: number, h: number, id: number, t: Ramp, frame: number): void => {
  const r = w / 2;
  arch(b, x + r, y + r, r + 2, r + 2, t[3]);
  b.rect(x - 2, y + r, w + 4, h - r, t[2]).vline(x - 2, y + r, h - r, t[4]).vline(x + w + 1, y + r, h - r, t[1]);
  arch(b, x + r, y + r, r, r, frame);
  arch(b, x + r, y + r, r - 1, r - 1, 0x5d7b96, MAT.window + id);
  b.rect(x, y + r, w, h - r, frame);
  glass(b, x + 1, y + r, w - 2, h - r - 1, id);
  b.vline(x + (w >> 1), y + 1, h - 2, frame).hline(x, y + r, w, frame).hline(x, y + r + ((h - r) >> 1), w, frame);
  ledge(b, x - 3, y + h, w + 6, 2, t, -1);
};

export const CORNERS: Readonly<Record<string, House>> = {
  /** The engine house: timber over brick, one great red door, and a tower to dry the hoses in. */
  'ha-engine': lady(100, 182, 96, [SAND, HARBOR], (b, c) => {
    const y = b.h;
    const beam = c.door;
    courses(b, 0, y - 60, 74, 60, WARM, 4, 8);
    b.vline(0, y - 60, 60, WARM[4]);
    // The door.
    arch(b, 37, y - 34, 25, 16, STONE[3]);
    b.rect(12, y - 34, 50, 34, STONE[2]).vline(12, y - 34, 34, STONE[4]).vline(61, y - 34, 34, STONE[1]);
    arch(b, 37, y - 34, 21, 12, 0xa03038);
    b.rect(16, y - 34, 42, 34, 0xc83c40);
    for (let k = 0; k < 4; k++) {
      const x = 16 + k * 10 + (k > 1 ? 2 : 0);
      b.vline(x, y - 34, 34, 0xe86a58).vline(x + 9, y - 34, 34, 0x8a2838).rect(x + 2, y - 31, 6, 10, 0x8a2838);
      glass(b, x + 2, y - 30, 6, 9, 3);
      b.rect(x + 2, y - 17, 6, 13, 0xa83038).hline(x + 2, y - 4, 6, 0xe86a58);
    }
    b.rect(36, y - 34, 2, 34, 0x6a2234).rect(33, y - 18, 2, 3, GOLDEN[3]).rect(39, y - 18, 2, 3, GOLDEN[3]);
    b.oval(37, y - 41, 5.5, 5.5, GOLDEN[2]).oval(37, y - 41, 4, 4, 0x8a2838);
    label(b, 32, y - 43, 11, '3', GOLDEN[4], TINY);
    b.rect(34, y - 51, 6, 5, STONE[4]).vline(39, y - 51, 5, STONE[1]);
    for (const x of [6, 65]) b.rect(x, y - 39, 4, 6, 0xffe2a0, MAT.glow).hline(x - 1, y - 40, 6, IRON[1]).hline(x, y - 33, 4, IRON[1]).rect(x + 1, y - 42, 2, 2, IRON[2]);
    // Timber and plaster, leaning out over the brick.
    b.rect(0, y - 64, 74, 5, beam[1]).hline(0, y - 64, 74, beam[3]).hline(0, y - 59, 74, WARM[0]);
    b.rect(0, y - 96, 74, 32, c.wall[3]);
    b.rect(20, y - 92, 34, 24, beam[1]);
    for (let k = 0; k < 4; k++) light(b, 22 + k * 8, y - 90, 6, 19, 6 + k, c, { hood: 'none', colour: true });
    for (const x of [0, 17, 54, 71]) b.rect(x, y - 96, 3, 32, beam[1]).vline(x, y - 96, 32, beam[2]);
    for (const [a, z] of [[3, 16], [57, 70]] as const) for (let i = 0; i <= z - a; i++) {
      const j = Math.round((i / (z - a)) * 27);
      b.rect(a + i, y - 93 + j, 1, 3, beam[1]).rect(z - i, y - 93 + j, 1, 3, beam[1]);
    }
    box(b, 20, y - 66, 34, c, [0xf0587c, 0xfff3d9]);
    // Gable with a clock.
    gable(b, 37, y - 142, y - 96, 41, c);
    for (let j = 14; j < 44; j++) {
      const half = Math.floor(((j - 8) * 41) / 47) - 3;
      b.hline(37 - half, y - 142 + j, half * 2, c.wall[3]);
    }
    for (const x of [16, 26, 36, 46, 56]) for (let j = 14; j < 44; j++) if (Math.abs(x + 1 - 37) < Math.floor(((j - 8) * 41) / 47) - 3) b.rect(x, y - 142 + j, 2, 1, beam[1]);
    b.rect(6, y - 99, 62, 4, beam[1]).hline(6, y - 99, 62, beam[3]);
    b.oval(37, y - 114, 9, 9, beam[1]).oval(37, y - 114, 7.4, 7.4, TRIM[3]);
    for (const [i, j] of [[0, -6], [5, 0], [0, 5], [-6, 0]] as const) b.rect(37 + i, y - 115 + j, 1, 2, beam[0]);
    b.line(36, y - 114, 36, y - 118, beam[0]).line(36, y - 114, 39, y - 113, beam[0]);
    // Tower.
    courses(b, 74, y - 146, 24, 146, WARM, 4, 8);
    b.rect(74, y - 146, 2, 146, WARM[1]).vline(97, y - 146, 146, WARM[0]).vline(76, y - 146, 146, WARM[3]);
    frontDoor(b, 80, y, c.door, 13, 'panel', 13, 26);
    b.rect(78, y - 29, 17, 3, STONE[3]).hline(78, y - 29, 17, STONE[4]);
    for (const h of [58, 92, 124]) {
      b.rect(83, y - h, 7, 17, STONE[2]).vline(83, y - h, 17, STONE[4]);
      glass(b, 85, y - h + 2, 3, 13, 15);
      ledge(b, 81, y - h + 17, 11, 2, STONE, WARM[1]);
    }
    ledge(b, 73, y - 64, 26, 3, STONE, WARM[1]);
    ledge(b, 72, y - 150, 28, 5, TRIM, WARM[0]);
    b.rect(76, y - 164, 20, 14, 0x2c3052);
    for (const x of [75, 84, 94]) b.rect(x, y - 164, 3, 14, TRIM[2]).vline(x, y - 164, 14, TRIM[4]);
    b.rect(80, y - 163, 3, 13, 0xd8c090).rect(88, y - 163, 4, 10, 0xc8a878);
    for (let j = 0; j < 12; j++) scales(b, 86 - 2 - j, y - 176 + j, 4 + j * 2, 1, c.roof);
    b.line(84, y - 176, 72, y - 165, c.roof[4]);
    ledge(b, 71, y - 165, 30, 2, TRIM, -1);
    finial(b, 86, y - 175, 7, GOLDEN);
    // The dog of the house, white with spots.
    b.art(64, y - 12, ['..kk.....', '.wwkw....', '.wewwn...', '.wwww....', '..www....', '.wwkww...', '.wwwwww..', '.kwwwkw..', '.wwwwww.w', '.w.wwkw.w', '.w.wwwwww', 'ww.wwwww.'], { w: 0xfff6e8, k: 0x3a3a58, e: 0x232b47, n: 0x232b47 });
  }),

  /** The grocer on the corner. The best room of the house is the turret over the door. */
  'ha-market': lady(98, 168, 124, [FOREST, ROSE], (b, c, v) => {
    const y = b.h;
    wall(b, y - 124, c);
    slantBay(b, 4, y - 86, 32, c, 3, { panel: 'garland', colour: true });
    slantBay(b, 4, y - 122, 32, c, 7, { panel: 'scales', blind: v ? blind(c) : undefined });
    for (const h of [78, 113]) light(b, 46, y - h, 11, 19, h === 78 ? 11 : 13, c, { hood: h === 78 ? 'peak' : 'arch' });
    box(b, 44, y - 57, 15, c);
    cornice(b, 0, y - 127, 68, 11, c, 8);
    cresting(b, 2, y - 127, 60);
    // The ground floor: fruit on the slant, bread in the window.
    shop(b, 0, y - 48, 98, 48, (s) => {
      base(s, c.door);
      pane(s, 5, 24, 57, 17, 1, c.door, [0x7a5238, 0xb87a48, 0xd8a060, 0xf0c888]);
      for (const x of [16, 48]) pendant(s, x, 24, 26);
      bust(s, 33, 40, 13, { shirt: 0x4490cc, hair: 0xe8e0d8, beard: true, apron: 0xfff3d9 });
      s.rect(8, 33, 16, 1, R.wood[1]).rect(43, 33, 16, 1, R.wood[1]);
      for (let k = 0; k < 4; k++) s.oval(10.5 + k * 4, 31.5, 2, 1.6, 0xd8964c).rect(44 + k * 4, 29, 3, 4, [0xf0587c, 0xf8dc68, 0x58b888, 0x4490cc][k]!);
      for (const [x, a] of [[3, 0xf8a440], [18, 0xd84848], [33, 0x8cc060], [48, 0xf8dc68]] as const) {
        for (let k = 0; k < 6; k++) s.oval(x + 2.5 + (k % 3) * 4.4, 37 + (k > 2 ? 2.4 : 0), 2.2, 2, k > 2 ? a : mix(a, C.paper, 0.25)).px(x + 1.5 + (k % 3) * 4.4, 36 + (k > 2 ? 2 : 0), C.paper);
        crate(s, x, 41, 14, 7);
      }
      frontDoor(s, 76, 48, c.door, 2, 'glass', 14, 29);
      s.rect(68, 17, 3, 31, c.trim[2]).vline(68, 17, 31, c.trim[4]).rect(94, 17, 3, 31, c.trim[1]);
      sign(s, v ? 'FRUIT' : 'MARKET', c.wall === ROSE.wall ? ramp(0x3a5a9a) : ramp(0xb84a3c), 0xfff4c0, 0xf8c050, GOLDEN, 34);
      awning(s, 2, 18, 64, 7, ROSE.wall === c.wall ? ROSE.wall : ramp(0x4a8658), TRIM, 5);
    });
    // The turret.
    const [x, w] = [65, 32];
    for (let k = 0; k < 3; k++) hoop(b, x + 4 - k * 2, y - 45 - k * 3, w - 8 + k * 4, 3, c.trim);
    b.rect(x - 2, y - 128, 2, 76, c.wall[1]);
    drum(b, x, y - 134, w, 82, c.wall);
    roundLights(b, x, y - 87, w, 29, c, 18);
    drum(b, x, y - 101, w, 9, c.scale, true);
    roundLights(b, x, y - 129, w, 23, c, 24);
    for (const h of [56, 92, 104]) hoop(b, x, y - h, w, 3, c.trim);
    hoop(b, x - 1, y - 138, w + 2, 6, c.trim);
    for (let i = 2; i < w - 2; i += 4) b.rect(x + i, y - 135, 2, 2, c.gilt[2]);
    spire(b, x + w / 2, y - 160, y - 138, 18, c);
    finial(b, x + 16, y - 158, 9, c.gilt);
  }, ['ha-market', 'ha-fruit']),

  /** Two wings round a garden, white walls and red tiles. Whoever lives at the back has the longest way home and the best smell. */
  'ha-casa': lady(128, 142, 118, [SAND, SAGE], (b, c) => {
    const y = b.h;
    const w = c === SAND ? ([0x8f7468, 0xd0b494, 0xf4e2c0, 0xfcefd4, 0xfffaea] as Ramp) : c.wall;
    // At the back of the garden, one storey lower and in the shade.
    b.rect(44, y - 96, 40, 96, mix(w[1], w[2], 0.35));
    tiles(b, 42, y - 102, 44, 2);
    for (const [k, x] of [50, 68].entries()) {
      round(b, x, y - 90, 9, 19, 3 + k, [w[0], w[1], w[2], w[2], w[3]], c.door[1]);
      box(b, x - 1, y - 68, 11, c, k ? [0xf8dc68, 0xfff3d9] : [0xf0587c, 0xf8a440]);
    }
    for (const x of [0, 84]) {
      b.rect(x, y - 124, 44, 124, w[2]).vline(x, y - 124, 124, w[4]).vline(x + 43, y - 124, 124, w[1]).vline(x + 42, y - 124, 124, w[1]);
      // Little arches under the tiles.
      for (let i = 2; i < 40; i += 7) {
        arch(b, x + i + 4, y - 112, 3, 3, w[1]);
        b.rect(x + i + 1, y - 112, 6, 1, w[1]);
      }
      tiles(b, x - 2, y - 128, 48, 3);
      for (const [f, h] of [105, 71].entries()) for (const [k, q] of [7, 27].entries()) round(b, x + q, y - h, 11, 21, 7 + f * 2 + k + (x ? 4 : 0), w, c.door[0]);
      b.rect(x + 3, y - 47, 38, 2, IRON[1]).hline(x + 3, y - 54, 38, IRON[2]);
      for (let i = 3; i < 41; i += 3) b.vline(x + i, y - 54, 8, IRON[1]);
      for (const i of [7, 19, 31]) pot(b, x + i, y - 47, i === 19 ? 5 : 7);
      ledge(b, x, y - 40, 44, 2, w, w[1]);
      garage(b, x + 9, y - 22, 26, 22, c, x ? 1 : 2);
      arch(b, x + 22, y - 23, 15, 7, c.trim[1]);
      arch(b, x + 22, y - 23, 13, 5, 0x6a4a58);
    }
    // One wing is higher than the other: a stair tower with a round roof.
    b.rect(8, y - 138, 18, 11, w[2]).vline(8, y - 138, 11, w[4]).vline(25, y - 138, 11, w[1]).rect(13, y - 135, 3, 6, 0x445876, MAT.window + 16).rect(18, y - 135, 3, 6, 0x445876, MAT.window + 16);
    tiles(b, 6, y - 142, 22, 1);
    // The garden: a path, a fountain, lemon trees, and the gate in its arch.
    b.rect(46, y - 44, 36, 44, 0x4a7058).rect(58, y - 40, 12, 40, w[1]);
    for (let j = 0; j < 8; j++) b.hline(58, y - 38 + j * 5, 12, w[2]);
    for (const [x, h] of [[51, 40], [77, 44]] as const) {
      bush(b, x, y - 6, 13, h);
      for (let k = 0; k < 5; k++) b.rect(x - 4 + ((k * 5) % 9), y - 14 - k * 6, 2, 2, 0xf8dc58);
    }
    b.rect(59, y - 24, 10, 3, STONE[3]).hline(59, y - 24, 10, STONE[4]).rect(63, y - 32, 2, 12, STONE[2]).rect(61, y - 33, 6, 2, STONE[4]).vline(62, y - 31, 7, 0xb8e0e8).vline(65, y - 31, 7, 0x90c8d8);
    b.rect(44, y - 34, 5, 34, w[2]).vline(44, y - 34, 34, w[4]).rect(79, y - 34, 5, 34, w[2]).vline(83, y - 34, 34, w[1]);
    for (let i = 0; i < 40; i++) {
      const u = Math.abs(i + 0.5 - 20) / 20;
      const top = y - 34 - Math.round(12 * Math.sqrt(1 - u * u));
      b.rect(44 + i, top, 1, 6, w[2]).rect(44 + i, top - 2, 1, 3, TILE[i % 4 === 3 ? 1 : 3]);
    }
    for (let i = 49; i < 79; i += 3) if (i < 58 || i > 68) b.vline(i, y - 18, 18, IRON[1]).px(i, y - 19, GOLDEN[3]);
    b.hline(49, y - 15, 9, IRON[2]).hline(70, y - 15, 9, IRON[2]).hline(49, y - 4, 9, IRON[2]).hline(70, y - 4, 9, IRON[2]);
    cat(b, 52, y - 1, 0x5a5470, 0xf0e8e0);
  }),

  /** The picture house. Two features and a cartoon, and nobody has ever seen the end. */
  'ha-movies': lady(114, 158, 108, [ROSE, TEAL], (b, c, v) => {
    const y = b.h;
    const w = c.wall;
    const t = c.trim;
    b.rect(0, y - 108, 114, 108, w[2]).vline(0, y - 108, 108, w[4]).vline(113, y - 108, 108, w[1]);
    // A great arch over the middle, full of stained glass like a sunset.
    arch(b, 57, y - 108, 38, 30, t[2]);
    arch(b, 57, y - 109, 35, 27, w[2]);
    b.rect(22, y - 108, 70, 56, w[2]);
    arch(b, 57, y - 78, 30, 40, t[3]);
    arch(b, 57, y - 78, 27, 37, c.door[0]);
    for (let j = 0; j < 36; j++) for (let i = -26; i < 26; i++) {
      if ((i + 0.5) ** 2 / 676 + (j + 0.5) ** 2 / 1296 > 1) continue;
      const k = Math.floor((Math.atan2(j + 1, i + 0.5) / Math.PI) * 13);
      const d = Math.hypot(i, j * 0.74);
      if (Math.abs(((Math.atan2(j + 1, i + 0.5) / Math.PI) * 13) % 1) < 0.1 || Math.abs(d - 17) < 0.6) continue;
      b.px(57 + i, y - 79 - j, d < 9 ? 0xffe9a8 : d < 17 ? (k % 2 ? 0xf8b048 : 0xf0803c) : k % 2 ? 0xd8506a : 0x9a4a90, MAT.window + 6);
    }
    // Pilasters with urns on them.
    for (const x of [6, 98]) {
      pillar(b, x, y - 104, y - 48, 10, t);
      b.rect(x - 2, y - 112, 14, 5, t[2]).hline(x - 2, y - 112, 14, t[4]).hline(x - 2, y - 108, 14, t[1]);
      b.oval(x + 5, y - 119, 5, 5, c.gilt[2]).oval(x + 4, y - 120, 3, 2.6, c.gilt[3]).rect(x + 2, y - 114, 6, 3, c.gilt[1]).hline(x + 1, y - 123, 8, c.gilt[4]);
    }
    for (const x of [18, 86]) for (let j = 0; j < 4; j++) b.rect(x, y - 98 + j * 12, 7, 8, c.scale[2]).hline(x, y - 98 + j * 12, 7, c.scale[1]).rect(x + 2, y - 96 + j * 12, 3, 3, c.gilt[3]);
    // Marquee: three sides, rows of bulbs, and what is on.
    const m = y - 62;
    b.poly([[4, m], [110, m], [106, m + 20], [8, m + 20]], c.door[1]);
    b.rect(10, m + 4, 94, 12, 0xfdf0cc, MAT.glow).hline(10, m + 10, 94, 0xe8d0a0, MAT.glow);
    label(b, 10, m + 5, 94, 'TWO FILMS TONIGHT', 0x7a2a4c, TINY);
    label(b, 10, m + 11, 94, 'AND A CARTOON', 0x3a4a80, TINY);
    b.hline(4, m, 106, GOLDEN[4]).hline(8, m + 19, 98, GOLDEN[1]);
    for (let x = 8; x < 107; x += 4) b.rect(x, m + 1, 2, 2, 0xffe06a, MAT.neon + 16 + ((x >> 2) & 3)).rect(x, m + 17, 2, 2, 0xffe06a, MAT.neon + 16 + ((x >> 2) & 3));
    b.shade(2, m + 20, 110, 3, 0.7);
    // Foyer.
    b.rect(10, y - 39, 94, 39, mix(w[1], w[0], 0.5)).rect(12, y - 39, 90, 2, 0xffe2a0, MAT.glow);
    for (const [k, x] of [23, 38, 63, 78].entries()) frontDoor(b, x, y - 2, c.door, 10 + k, 'glass', 13, 30);
    b.rect(10, y - 2, 94, 2, STONE[3]).hline(10, y - 1, 94, STONE[1]);
    b.rect(51, y - 34, 12, 34, t[2]).vline(51, y - 34, 34, t[4]).vline(62, y - 34, 34, t[1]).rect(53, y - 30, 8, 13, 0xffdc98, MAT.glow).rect(50, y - 36, 14, 3, c.gilt[2]).hline(50, y - 36, 14, c.gilt[4]);
    bust(b, 57, y - 17, 12, { shirt: 0x4490cc, hair: 0xc8643c, style: 'bun' });
    b.hline(52, y - 17, 10, t[4]);
    for (const [k, x] of [1, 92].entries()) {
      b.rect(x + 1, y - 36, 19, 29, GOLDEN[1]).rect(x + 2, y - 35, 17, 27, k ? 0x3a4a80 : 0xe8584c);
      if (k) b.oval(x + 13, y - 28, 3.5, 3.5, 0xfff0c0).poly([[x + 2, y - 8], [x + 8, y - 20], [x + 13, y - 13], [x + 16, y - 17], [x + 19, y - 8]], 0x1f2a50).rect(x + 5, y - 11, 10, 1, 0xf8a440);
      else b.oval(x + 10, y - 21, 6, 6, 0xf8dc68).rect(x + 9, y - 21, 2, 12, 0x7a2a4c).rect(x + 6, y - 17, 8, 2, 0x7a2a4c).rect(x + 4, y - 11, 13, 1, 0xfff3d9);
    }
    // The blade, letters one below the other.
    b.rect(47, y - 158 + 6, 20, 90, c.door[1]).vline(47, y - 152, 90, c.door[3]).vline(66, y - 152, 90, c.door[0]);
    arch(b, 57, y - 151, 10, 7, c.door[2]);
    b.rect(50, y - 149, 14, 84, c.door[0]);
    for (let j = 0; j < 88; j += 4) b.rect(48, y - 151 + j, 1, 2, 0xffe06a, MAT.neon + 16 + ((j >> 2) & 3)).rect(65, y - 151 + j, 1, 2, 0xffe06a, MAT.neon + 16 + ((j >> 2) & 3));
    [...(v ? 'CINEMA' : 'MOVIES')].forEach((ch, k) => label(b, 47, y - 146 + k * 13, 20, ch, 0xffe27a, BIG, MAT.neon + 3));
  }, ['ha-movies', 'ha-cinema']),

  /** A reading room under a tiled roof. The one at the window has not turned a page for an hour. */
  'ha-library': lady(116, 102, 66, [SAND], (b) => {
    const y = b.h;
    courses(b, 0, y - 66, 116, 66, WARM, 4, 8);
    b.vline(0, y - 66, 66, WARM[4]).vline(115, y - 66, 66, WARM[0]);
    courses(b, 0, y - 12, 116, 12, STONE, 6, 14);
    ledge(b, 0, y - 14, 116, 3, STONE, STONE[1]);
    for (const [k, x] of [8, 76].entries()) for (const i of [0, 17]) {
      round(b, x + i, y - 58, 13, 36, 3 + k * 2 + (i ? 1 : 0), TRIM, 0x4a3a48);
      // Shelves behind the glass, up to the ceiling.
      if (i === (k ? 0 : 17)) continue;
      spines(b, x + i + 1, y - 36, 5, 5, 7 + k);
      spines(b, x + i + 7, y - 36, 5, 5, 9 + k);
      spines(b, x + i + 1, y - 29, 5, 5, 11 + k);
      spines(b, x + i + 7, y - 29, 5, 5, 13 + k);
    }
    // The reader, and the lamp.
    b.rect(26, y - 34, 11, 11, 0xe8b468, MAT.window + 4);
    bust(b, 32, y - 23, 12, { shirt: 0x58b888, hair: 0x6a4038, style: 'bun', glasses: true });
    b.rect(28, y - 25, 8, 3, TRIM[4]).vline(32, y - 25, 3, TRIM[1]);
    // Porch of stone.
    b.rect(44, y - 70, 28, 70, STONE[2]).vline(44, y - 70, 70, STONE[4]).vline(71, y - 70, 70, STONE[1]);
    arch(b, 58, y - 32, 10, 11, STONE[4]);
    arch(b, 58, y - 32, 8, 9, 0xf2cf84, MAT.window + 9);
    b.rect(50, y - 32, 16, 26, 0x3a3048);
    frontDoor(b, 50, y - 6, [0x4a3340, 0x704c45, 0x96694c, 0xb48762, 0xdcb68a], 10, 'double', 16, 26);
    b.rect(46, y - 6, 24, 6, STONE[3]).hline(46, y - 6, 24, STONE[4]).hline(42, y - 3, 32, STONE[4]).hline(42, y - 2, 32, STONE[2]).hline(42, y - 1, 32, STONE[1]);
    b.rect(36, y - 60, 44, 12, STONE[3]).hline(36, y - 60, 44, STONE[4]).hline(36, y - 49, 44, STONE[1]).hline(36, y - 48, 44, WARM[1]);
    label(b, 36, y - 58, 44, 'LIBRARY', 0x5a4a60, BIG);
    // A hipped roof of tiles, a gable of stone in front of it, a lantern on the ridge.
    ledge(b, 0, y - 69, 116, 4, TRIM, WARM[1]);
    for (let j = 0; j < 22; j++) {
      const k = Math.round(16 * (1 - j / 22));
      for (let i = k; i < 116 - k; i++) b.px(i, y - 90 + j, j % 4 === 3 ? TILE[i % 4 === 3 ? 0 : 1] : TILE[i % 4 === 3 ? 1 : i % 4 === 0 ? 3 : 2]);
      b.rect(k, y - 90 + j, 2, 1, TILE[4]);
    }
    b.rect(15, y - 92, 86, 3, TILE[3]).hline(15, y - 92, 86, TILE[4]);
    b.poly([[40, y - 69], [58, y - 86], [76, y - 69]], STONE[2]);
    b.line(40, y - 70, 58, y - 87, STONE[4]).line(58, y - 87, 76, y - 70, STONE[1]);
    b.oval(58, y - 75, 4.5, 4.5, STONE[4]).oval(58, y - 75, 3, 3, 0x5d7b96, MAT.window + 11);
    b.rect(51, y - 99, 14, 8, TRIM[2]).rect(53, y - 97, 4, 6, 0xf2cf84, MAT.window + 12).rect(59, y - 97, 4, 6, 0xf2cf84, MAT.window + 12).hline(50, y - 100, 16, TILE[4]).hline(49, y - 99, 18, TILE[2]);
    bush(b, 6, y, 13, 14);
    bush(b, 108, y, 16, 12);
    bush(b, 95, y, 12, 9);
  }, ['ha-library']),

  /** A gap that somebody has filled with a greenhouse. */
  'ha-garden': lady(92, 76, 34, [FOREST], (b, c) => {
    const y = b.h;
    // Glass on a white frame, green behind it.
    b.rect(6, y - 44, 58, 44, 0x4f7f74);
    for (const [k, x] of [10, 22, 35, 47, 58].entries()) bush(b, x, y - 6, 16, 26 + ((k * 7) % 11), k % 2 ? [0x2f5a50, 0x3f7a5c, 0x5c9a68, 0x84b878, 0xb4d898] : undefined);
    for (const [x, h, k] of [[12, 24, 0], [18, 30, 1], [31, 27, 2], [43, 31, 0], [52, 25, 1], [57, 32, 2]] as const) b.rect(x, y - h, 3, 3, [0xf0587c, 0xf8dc68, 0xf8a440][k]!).px(x, y - h, C.paper);
    for (let i = 0; i <= 58; i += 10) b.vline(6 + i, y - 44, 44, TRIM[3]).vline(7 + i, y - 44, 44, TRIM[1]);
    b.hline(6, y - 30, 58, TRIM[3]).rect(4, y - 45, 62, 3, TRIM[2]).hline(4, y - 45, 62, TRIM[4]);
    courses(b, 6, y - 10, 58, 10, WARM, 4, 8);
    b.hline(5, y - 11, 60, TRIM[4]);
    for (let j = 0; j < 17; j++) {
      const k = Math.round(17 * (1 - j / 17));
      for (let i = k; i < 62 - k; i++) b.px(4 + i, y - 62 + j, (i + 4) % 10 === 0 ? TRIM[3] : GLASS_ROOF[(i - j + 60) % 20 < 4 ? 3 : (i - j + 60) % 20 < 6 ? 1 : i < 24 ? 2 : 1]);
      b.rect(4 + k, y - 62 + j, 2, 1, TRIM[4]).rect(64 - k, y - 62 + j, 2, 1, TRIM[1]);
    }
    b.rect(20, y - 64, 30, 3, TRIM[2]).hline(20, y - 64, 30, TRIM[4]);
    for (let i = 22; i < 49; i += 5) b.rect(i, y - 67, 2, 3, TRIM[3]);
    // Its door, wide open, and the gardener between the tomatoes.
    b.rect(27, y - 33, 16, 33, 0x3f6a58).vline(26, y - 33, 33, TRIM[4]).vline(43, y - 33, 33, TRIM[1]).hline(26, y - 34, 18, TRIM[4]);
    bust(b, 35, y - 9, 17, { shirt: 0xf8a440, hair: 0xe0d8d0, style: 'cap', hat: 0xe8cf8c, apron: 0x4a7a9a });
    b.rect(28, y - 10, 14, 3, R.wood[2]).hline(28, y - 10, 14, R.wood[4]);
    for (const x of [29, 34, 38]) b.rect(x, y - 13, 3, 3, 0xc87850).rect(x, y - 15, 3, 2, 0x64a868);
    // The yard, with a sign over it and everything on benches.
    for (const x of [66, 87]) b.rect(x, y - 47, 3, 47, R.wood[2]).vline(x, y - 47, 47, R.wood[4]);
    b.hline(64, y - 28, 28, R.wood[1]).rect(66, y - 27, 23, 2, R.wood[3]);
    for (const [k, x] of [66, 72, 78, 84].entries()) pot(b, x, y - 28, 6 + (k % 2) * 3, [0xc87850, 0x4490cc, 0xf8dc68, 0xc87850][k]);
    for (const [k, x] of [65, 73, 81].entries()) {
      b.rect(x, y - 7, 8, 7, R.wood[2]).hline(x, y - 7, 8, R.wood[4]).vline(x + 7, y - 7, 7, R.wood[1]);
      blooms(b, x, y - 7, 8, [[0xf0587c, 0xf890a8], [0xf8dc68, 0xf8a440], [0x9a64c4, 0xc8a0e0]][k]!);
    }
    fairy(b, 65, y - 47, 24, 4);
    const board = new Bitmap(70, 18);
    sign(board, 'GARDEN', c.wall, 0xfff4c0, 0xf8dc68);
    b.blit(board, 0, y - 76 + 12);
  }, ['ha-garden']),

  /** Half a garage, half a meadow: nobody ever built on top of it. */
  'ha-deck': lady(62, 78, 30, [VIOLET, OCHRE], (b, c, v) => {
    const y = b.h;
    wall(b, y - 34, c);
    for (const x of [5, 34]) garage(b, x, y - 21, 23, 21, c, x);
    ledge(b, 0, y - 35, 62, 5, c.trim, c.wall[1]);
    for (let i = 2; i < 60; i += 5) b.rect(i, y - 33, 3, 2, c.gilt[2]);
    // Sunflowers higher than the rail, a striped chair, somebody with a can, lamps on a wire.
    for (const [k, [x, h]] of ([[4, 31], [10, 25], [16, 34], [51, 28], [57, 35]] as const).entries()) {
      b.rect(x, y - 35 - h + 4, 2, h - 4, 0x4a7a4c).rect(x - 3, y - 35 - h + 14, 3, 2, 0x64865b).rect(x + 2, y - 35 - h + 19, 3, 2, 0x86a869);
      b.oval(x + 1, y - 35 - h + 3, 4.4, 4.4, k % 2 ? 0xf8b83c : 0xf8cf4c).oval(x + 0.4, y - 35 - h + 2.2, 2.6, 2.4, 0xfbe48c).oval(x + 1, y - 35 - h + 3, 2, 2, 0x7a4a34);
    }
    if (v) {
      b.line(26, y - 36, 38, y - 50, R.wood[1]).line(38, y - 36, 28, y - 44, R.wood[1]);
      for (let k = 0; k < 5; k++) b.line(25 + k, y - 43, 36 + k, y - 55, k % 2 ? 0xfff3d9 : 0xe8584c);
    } else watering(b, 25, y - 38, 0x4490cc, 0x3a2c3c, 0xb87a58);
    balusters(b, 0, y - 35, 62, 10, c.trim);
    blooms(b, 21, y - 36, 8, [0xf0587c]);
    blooms(b, 40, y - 36, 8, [0xf890a8, 0xfff3d9]);
    for (const x of [0, 59]) b.rect(x, y - 66, 3, 31, c.trim[2]).vline(x, y - 66, 31, c.trim[4]).rect(x, y - 68, 3, 2, c.gilt[3]);
    fairy(b, 1, y - 66, 60, 6);
  }),

  /** Three little gables on one long roof: a row for the men who built the park. */
  'ha-peaks': lady(118, 124, 66, [COBALT, RUST], (b, c, v) => {
    const y = b.h;
    wall(b, y - 68, c);
    for (let j = 0; j < 30; j++) {
      const k = Math.round(6 * (1 - j / 30));
      scales(b, k, y - 98 + j, 118 - k * 2, 1, c.roof);
      b.px(k, y - 98 + j, c.roof[4]);
      b.px(117 - k, y - 98 + j, c.roof[0]);
    }
    b.hline(6, y - 99, 106, c.roof[4]);
    for (const [k, x] of [1, 40, 79].entries()) {
      // Each with its own door, its own colour of door, and its own idea of a front garden.
      const own: Coat = { ...c, door: [c.door, PLUM.wall, FOREST.wall][k]! };
      gable(b, x + 19, y - 112, y - 68, 17, own);
      light(b, x + 14, y - 88, 10, 14, 6 + k, own, { hood: 'none', colour: k === 1, blind: k === v ? blind(c) : undefined });
      sunburst(b, x + 19.5, y - 92, 7, c.gilt, c.wall, c.trim, 7);
      finial(b, x + 19, y - 111, 7, c.gilt);
      b.rect(x + 2, y - 56, 17, 50, c.wall[0]);
      entrance(b, x + 3, y - 6, own, 10 + k);
      ledge(b, x, y - 41, 20, 3, c.trim, -1);
      for (const q of [x, x + 17]) b.rect(q, y - 39, 2, 33, c.trim[3]).vline(q + 1, y - 39, 33, c.trim[1]);
      light(b, x + 24, y - 38, 10, 20, 14 + k, own, { hood: 'peak', colour: true });
      light(b, x + 6, y - 61, 9, 13, 18 + k, own, { hood: 'none' });
      light(b, x + 25, y - 61, 8, 13, 21 + k, own, { hood: 'none' });
      b.rect(x + 1, y - 6, 18, 6, STONE[2]).hline(x + 1, y - 6, 18, STONE[4]).hline(x + 1, y - 3, 18, STONE[4]).hline(x + 1, y - 2, 18, STONE[1]);
      if (k === 0) blooms(b, x + 20, y - 3, 17, [0xf0587c, 0xf8dc68, 0xfff3d9]);
      else if (k === 1) bush(b, x + 29, y, 15, 14);
      else {
        for (let i = 0; i < 6; i++) b.rect(x + 22 + (i % 3) * 5, y - 12 + (i > 2 ? 4 : 0), 3, 3, 0xf08a3c).px(x + 22 + (i % 3) * 5, y - 12 + (i > 2 ? 4 : 0), 0xf8c078);
        b.rect(x + 20, y - 6, 17, 1, 0x4a7058);
      }
      pickets(b, x + 20, y, 18, 10, c.trim);
    }
    cornice(b, 0, y - 71, 118, 7, c, 9);
    for (const x of [38, 77]) b.rect(x, y - 110, 6, 20, 0xb0644c).vline(x, y - 110, 20, 0xd08a68).vline(x + 5, y - 110, 20, 0x7a4048).rect(x - 1, y - 112, 8, 3, 0xc87a5c).rect(x + 1, y - 115, 4, 3, 0xd88a5c);
    cat(b, 101, y - 99, 0x4a4660, 0xd8d0d8);
  }),

  /** One storey and a front like a book standing upright. Three for a dollar, on the pavement. */
  'ha-books': lady(66, 102, 60, [TEAL, SAND], (b, c, v) => {
    const y = b.h;
    b.rect(0, y - 74, 66, 40, c.scale[2]);
    scales(b, 0, y - 74, 66, 28, c.scale);
    b.vline(0, y - 74, 28, c.trim[4]).vline(65, y - 74, 28, c.trim[1]);
    // The crown of the front: shoulders, and a round middle with an open book.
    b.rect(10, y - 82, 46, 10, c.scale[2]);
    scales(b, 10, y - 82, 46, 10, c.scale);
    arch(b, 33, y - 80, 19, 18, c.trim[2]);
    arch(b, 33, y - 80, 18, 17, c.trim[4]);
    arch(b, 33, y - 80, 16, 15, c.wall[1]);
    for (const [x, w] of [[0, 11], [55, 11], [8, 9], [49, 9]] as const) ledge(b, x, w === 11 ? y - 76 : y - 84, w, 3, c.trim, -1);
    ledge(b, 14, y - 81, 38, 2, c.trim, c.scale[1]);
    b.art(24, y - 92, [
      '.wwww...gggg..', 'wwwwwww.gggggg', 'wkkkkwwsgkkkkg', 'wwwwwwwsgggggg', 'wkkkkkwsgkkkkg', 'wwwwwwwsgggggg', 'wkkkwwwsgkkkgg', 'wwwwwwwsgggggg', 'r..wwwwsggg..r', '.rrrrrrrrrrrr.',
    ].map((row) => row.replace(/ /g, '.')), { w: 0xfff6e0, g: 0xe8d8c0, k: 0xa89498, s: 0x8a7a88, r: 0xe8584c });
    for (const x of [6, 60]) b.oval(x, y - 78, 2.6, 2.6, c.gilt[3]);
    for (const x of [5, 53]) b.rect(x, y - 68, 8, 14, c.trim[2]).rect(x + 1, y - 67, 6, 12, c.door[2]).vline(x + 4, y - 67, 12, c.trim[2]).hline(x + 1, y - 61, 6, c.trim[2]);
    light(b, 26, y - 66, 14, 12, 7, c, { hood: 'none', colour: true });
    shop(b, 0, y - 48, 66, 48, (s) => {
      base(s, c.wall);
      pane(s, 4, 21, 42, 20, 1, c.wall, [0x6a4638, 0xa87048, 0xd09858, 0xf0c888]);
      for (const j of [22, 29]) {
        spines(s, 5, j, 18, 6, j);
        s.hline(4, j + 6, 20, R.wood[1]);
      }
      bust(s, 34, 41, 17, { shirt: 0xd8a03c, hair: 0x8a8494, beard: true, glasses: true });
      s.rect(4, 38, 42, 3, R.wood[2]).hline(4, 38, 42, R.wood[4]);
      frontDoor(s, 49, 48, c.door, 2, 'glass', 14, 28);
      sign(s, v ? 'POETRY' : 'BOOKS', ramp(v ? 0x3a5a9a : 0x8a3a50), 0xfff4c0, 0xf8c868);
      // The bargain box.
      s.rect(5, 38, 26, 6, R.wood[2]).hline(5, 38, 26, R.wood[4]).vline(6, 44, 4, R.wood[1]).vline(29, 44, 4, R.wood[1]);
      spines(s, 6, 33, 24, 5, 21);
    });
  }, ['ha-books', 'ha-poetry']),

  /** You smell it before you see it, and you see it from very far. */
  'ha-donuts': lady(60, 100, 44, [ROSE], (b, c) => {
    const y = b.h;
    // The donut, on two legs of steel.
    for (const x of [18, 40]) b.rect(x, y - 58, 3, 12, IRON[2]).vline(x, y - 58, 12, IRON[4]);
    b.line(20, y - 48, 40, y - 57, IRON[1]).line(40, y - 48, 20, y - 57, IRON[1]);
    for (let j = -21; j <= 21; j++) for (let i = -21; i <= 21; i++) {
      const d = Math.hypot(i + 0.5, j + 0.5);
      if (d > 20.5 || d < 6.5) continue;
      const a = Math.atan2(j, i);
      const drip = 17 + Math.sin(a * 7 + 1) * 1.6;
      const lit = -(i + j) / (d * 1.42);
      if (d > drip || d < 8.2) b.px(30 + i, y - 77 + j, lit > 0.45 ? 0xf0b870 : lit > -0.4 ? 0xd8944c : 0xa8643c);
      else b.px(30 + i, y - 77 + j, d < 10 ? 0xd85a80 : lit > 0.62 && d > 11 && d < 15 ? 0xffc0cc : lit > -0.3 ? 0xf890a8 : 0xe8708c);
    }
    for (const [i, j, k] of [[-13, -4, 0], [-9, -11, 1], [-1, -14, 2], [8, -12, 3], [13, -5, 0], [13, 5, 1], [7, 11, 2], [-2, 13, 3], [-11, 8, 1], [-14, 3, 2], [4, -10, 0], [-7, 12, 0], [11, 0, 2]] as const) b.rect(30 + i, y - 77 + j, k % 2 ? 3 : 2, k % 2 ? 1 : 2, [0xf8dc68, 0xfff3d9, 0x68c8d8, 0x9a64c4][k]!);
    shop(b, 0, y - 48, 60, 48, (s) => {
      const r = ramp(0xf0d8b0);
      base(s, r);
      pane(s, 4, 24, 36, 17, 1, r, [0x8a5a40, 0xc88850, 0xe8b070, 0xf8d8a0]);
      bust(s, 13, 39, 13, { shirt: 0xfff3d9, hair: 0x5a3a3a, style: 'cap', hat: 0xf0587c, apron: 0xf890a8, skin: [0xa8704f, 0x7f4f40, 0xb45c50] });
      for (let k = 0; k < 6; k++) {
        const [x, v] = [23 + (k % 3) * 6, k > 2 ? 36 : 29];
        s.oval(x + 1.5, v, 2.6, 2.2, [0xf890a8, 0x8a5238, 0xf8dc68, 0xfff0d8, 0xf890a8, 0xd8944c][k]!).px(x + 1, v - 1, 0x6a4038);
      }
      s.hline(20, 32, 20, R.wood[1]).rect(4, 39, 36, 2, C.paper);
      awning(s, 1, 17, 58, 7, ROSE.wall, TRIM, 5);
      frontDoor(s, 43, 48, c.door, 2, 'glass', 14, 23);
      sign(s, 'DONUTS', ramp(0x3a7a9a), 0xfff4c0, 0xf8b0c0);
      for (let i = 4; i < 40; i += 6) s.rect(i, 43, 3, 2, 0xf0587c);
    });
  }, ['ha-donuts']),

  /** Three floors of shops and flats that turn the corner on a slant, under a crown like a wedding cake. */
  'ha-crownpoint': lady(80, 178, 128, [SAGE, PLUM], (b, c, v) => {
    const y = b.h;
    wall(b, y - 130, c);
    // Half-round bay in the middle from the second floor to the roof, a terrace of glass below it.
    b.rect(4, y - 48, 72, 48, c.wall[1]);
    for (const [k, x] of [6, 56].entries()) {
      b.rect(x, y - 42, 18, 42, c.trim[2]).vline(x, y - 42, 42, c.trim[4]).vline(x + 17, y - 42, 42, c.trim[1]);
      b.rect(x + 2, y - 40, 14, 40, c.door[0]);
      glass(b, x + 3, y - 30, 12, 22, 2 + k);
      stained(b, x + 3, y - 39, 12, 7, 2 + k);
      b.rect(x + 3, y - 7, 12, 6, c.door[2]).hline(x + 3, y - 7, 12, c.door[4]);
    }
    entrance(b, 31, y - 4, c, 5, true);
    sunburst(b, 40, y - 33, 12, c.gilt, c.wall, c.trim, 11);
    b.rect(28, y - 4, 24, 4, STONE[2]).hline(28, y - 4, 24, STONE[4]).hline(28, y - 2, 24, STONE[1]);
    for (const x of [25, 51]) pillar(b, x, y - 46, y, 4, c.trim);
    cornice(b, 0, y - 52, 80, 9, c, 8);
    for (const [f, h] of [88, 124].entries()) {
      light(b, 6, y - h + 8, 11, 20, 8 + f, c, { hood: f ? 'arch' : 'peak', blind: v === f ? blind(c) : undefined });
      light(b, 63, y - h + 8, 11, 20, 11 + f, c, { hood: f ? 'arch' : 'peak' });
      drum(b, 22, y - h, 36, 36, c.wall);
      b.rect(58, y - h + 3, 2, 33, c.wall[1]);
      roundLights(b, 22, y - h + 7, 36, 20, c, 14 + f * 5);
      drum(b, 22, y - h + 29, 36, 6, c.scale, true);
      hoop(b, 21, y - h - 1, 38, 4, c.trim);
    }
    cornice(b, 0, y - 133, 80, 9, c, 8);
    // The crown: three rings, each narrower than the last.
    drum(b, 24, y - 148, 32, 18, c.wall);
    roundLights(b, 24, y - 146, 32, 11, c, 26, false);
    hoop(b, 21, y - 151, 38, 5, c.trim);
    drum(b, 30, y - 160, 20, 10, c.scale, true);
    hoop(b, 28, y - 162, 24, 4, c.trim);
    spire(b, 40, y - 173, y - 161, 9, c, true);
    finial(b, 40, y - 170, 8, c.gilt);
    balusters(b, 0, y - 133, 21, 8, c.trim);
    balusters(b, 59, y - 133, 21, 8, c.trim);
    pot(b, 7, y - 134, 11);
    pot(b, 66, y - 134, 8, c.door[2]);
  }),
};

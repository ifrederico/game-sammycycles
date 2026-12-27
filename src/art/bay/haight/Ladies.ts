import { ledge } from '../../BlockArt.ts';
import { mix, type Bitmap } from '../../Bitmap.ts';
import type { House } from '../Pack.ts';
import { COBALT, FOREST, OCHRE, PLUM, ROSE, RUST, TEAL, VIOLET, type Coat } from './Coats.ts';
import { boards, boxBay, cornice, cresting, drum, finial, flight, gable, garage, garland, hoop, light, porch, roundLights, scales, slantBay, spire, stained, sunburst } from './Parts.ts';

/** The painted ladies. Garage and steps 24 pixels, two storeys of 36, and then the part they are famous for. */

export const lady = (w: number, h: number, eaves: number, coats: readonly Coat[], draw: (b: Bitmap, c: Coat, v: number) => void, signs: readonly string[] = []): House => ({
  w, h, eaves, walls: coats.map((c) => c.wall[2]), ...(signs.length ? { shops: coats.map((_, i) => signs[i % signs.length]!) } : {}), draw: (b, i) => draw(b, coats[i]!, i),
});

/** The wall behind it all, lit on the left, with a plinth of stone. */
export const wall = (b: Bitmap, y: number, c: Coat): void => {
  boards(b, 0, y, b.w, b.h - y, c.wall);
  b.vline(0, y, b.h - y, c.trim[3]).vline(1, y, b.h - y, c.trim[2]).vline(b.w - 2, y, b.h - y, c.trim[2]).vline(b.w - 1, y, b.h - y, c.trim[1]);
};

/** A belt of shingles between two storeys. */
export const belt = (b: Bitmap, y: number, c: Coat): void => {
  scales(b, 2, y, b.w - 4, 8, c.scale);
  ledge(b, 0, y - 2, b.w, 2, c.trim, -1);
  ledge(b, 0, y + 8, b.w, 2, c.trim, c.wall[1]);
};

export const blind = (c: Coat): number => mix(c.trim[2], c.scale[2], 0.25);

export const LADIES: Readonly<Record<string, House>> = {
  /** One great gable with the sun rising in it. */
  'ha-sunrise': lady(64, 158, 98, [PLUM, TEAL, OCHRE, COBALT], (b, c, v) => {
    const y = b.h;
    wall(b, y - 98, c);
    garage(b, 6, y - 20, 28, 20, c, 3);
    slantBay(b, 3, y - 60, 34, c, 6, { colour: true, blind: v % 2 ? blind(c) : undefined });
    slantBay(b, 3, y - 96, 34, c, 12, { colour: true, panel: 'scales' });
    porch(b, 40, y - 24, 21, 36, c, 20);
    flight(b, 43, y - 24, y, 15, c);
    light(b, 45, y - 88, 11, 18, 24, c, { hood: 'peak', blind: blind(c) });
    gable(b, 32, y - 150, y - 98, 32, c);
    ledge(b, 0, y - 99, 64, 4, c.trim, c.wall[1]);
    for (let i = 3; i < 62; i += 4) b.rect(i, y - 97, 2, 1, c.gilt[2]);
    light(b, 24, y - 117, 7, 14, 28, c, { hood: 'none' });
    light(b, 34, y - 117, 7, 14, 28, c, { hood: 'none' });
    ledge(b, 19, y - 121, 27, 3, c.trim, -1);
    sunburst(b, 32.5, y - 121, 12, c.gilt, c.wall, c.trim);
    finial(b, 32, y - 149, 9, c.gilt);
  }),

  /** The corner tower with its witch's hat. */
  'ha-tower': lady(84, 170, 98, [VIOLET, FOREST, ROSE, TEAL], (b, c, v) => {
    const y = b.h;
    wall(b, y - 98, c);
    // The gable stands behind the tower.
    gable(b, 26, y - 144, y - 98, 26, c);
    b.rect(52, y - 104, 32, 6, c.roof[1]).hline(52, y - 104, 32, c.roof[3]);
    ledge(b, 0, y - 99, 56, 4, c.trim, c.wall[1]);
    sunburst(b, 26.5, y - 103, 13, c.gilt, c.wall, c.trim, 13);
    b.oval(26.5, y - 125, 3.5, 3.5, c.trim[3]).oval(26.5, y - 125, 2.4, 2.4, c.door[2]);
    finial(b, 26, y - 143, 8, c.gilt);
    // Square bay over the garage, porch in the middle.
    garage(b, 5, y - 20, 24, 20, c, 2);
    boxBay(b, 3, y - 60, 30, c, 4, { colour: true });
    boxBay(b, 3, y - 96, 30, c, 8, { colour: true, blind: v % 2 ? blind(c) : undefined });
    porch(b, 36, y - 24, 19, 36, c, 14);
    flight(b, 39, y - 24, y, 13, c);
    light(b, 40, y - 87, 10, 17, 18, c, { hood: 'arch' });
    // Tower.
    const x = 55;
    const w = 28;
    b.rect(x - 2, y - 126, 2, 126, c.wall[1]);
    drum(b, x, y - 126, w, 126, c.wall);
    drum(b, x, y - 66, w, 9, c.scale, true);
    drum(b, x, y - 102, w, 9, c.scale, true);
    for (const h of [24, 58, 68, 94, 104]) hoop(b, x - (h === 24 ? 1 : 0), y - h, w + (h === 24 ? 1 : 0), 3, c.trim);
    roundLights(b, x, y - 51, w, 22, c, 22);
    roundLights(b, x, y - 88, w, 18, c, 26);
    roundLights(b, x, y - 121, w, 14, c, 30);
    drum(b, x, y - 21, w, 21, c.scale, true);
    garland(b, x + 7, y - 14, 13, c.gilt);
    hoop(b, x - 1, y - 130, w + 1, 5, c.trim);
    for (let i = 1; i < w - 4; i += 4) b.rect(x + i, y - 127, 2, 2, c.gilt[2]);
    spire(b, x + w / 2, y - 163, y - 129, 15, c);
    finial(b, x + w / 2, y - 161, 9, c.gilt);
  }),

  /** Flat-topped and grand, with iron lace on the cornice. */
  'ha-crown': lady(60, 146, 122, [RUST, VIOLET, TEAL], (b, c, v) => {
    const y = b.h;
    wall(b, y - 122, c);
    scales(b, 2, y - 122, 56, 22, c.scale);
    garage(b, 5, y - 20, 26, 20, c, 1);
    slantBay(b, 2, y - 60, 33, c, 5, { hood: 'none', panel: 'garland' });
    slantBay(b, 2, y - 96, 33, c, 9, { colour: true, panel: 'garland', blind: v === 1 ? blind(c) : undefined });
    porch(b, 38, y - 24, 19, 38, c, 16);
    flight(b, 41, y - 24, y, 13, c);
    light(b, 42, y - 88, 10, 18, 21, c, { hood: 'arch', colour: true });
    // The attic behind the great cornice.
    for (const x of [7, 17, 27]) b.oval(x + 2.5, y - 106, 3.6, 3.6, c.trim[3]).oval(x + 2.5, y - 106, 2.4, 2.4, 0x445876, 64 + 25);
    garland(b, 40, y - 107, 15, c.gilt);
    cornice(b, 0, y - 124, 60, 12, c, 8);
    // A small pediment in the middle of it.
    b.poly([[16, y - 124], [30, y - 136], [44, y - 124]], c.trim[2]).poly([[20, y - 125], [30, y - 133], [40, y - 125]], c.wall[2]);
    b.line(16, y - 125, 30, y - 137, c.trim[4]).line(30, y - 137, 44, y - 125, c.trim[1]);
    sunburst(b, 30, y - 125, 6, c.gilt, c.wall, c.gilt, 7);
    cresting(b, 1, y - 124, 14);
    cresting(b, 45, y - 124, 14);
    finial(b, 30, y - 137, 9, c.gilt);
    finial(b, 1, y - 124, 8, c.gilt);
    finial(b, 58, y - 124, 8, c.gilt);
  }),

  /** Thin and tall: a square bay that ends in a spire of its own. */
  'ha-needle': lady(52, 168, 104, [OCHRE, COBALT, PLUM, FOREST], (b, c, v) => {
    const y = b.h;
    wall(b, y - 104, c);
    garage(b, 20, y - 20, 26, 20, c, 7);
    porch(b, 2, y - 24, 17, 36, c, 11);
    flight(b, 4, y - 24, y, 12, c);
    light(b, 5, y - 87, 9, 17, 14, c, { hood: 'peak' });
    boxBay(b, 20, y - 60, 30, c, 16, { colour: true });
    boxBay(b, 20, y - 96, 30, c, 19, { colour: true, blind: v % 2 ? blind(c) : undefined });
    // Mansard of shingles over the narrow side.
    b.poly([[0, y - 104], [4, y - 120], [22, y - 120], [22, y - 104]], c.roof[2]);
    scales(b, 5, y - 119, 17, 14, c.roof);
    b.hline(4, y - 121, 18, c.trim[3]);
    cresting(b, 4, y - 121, 17);
    cornice(b, 0, y - 106, 22, 9, c, 7);
    // The bay goes on up into a gable like a needle.
    boards(b, 21, y - 112, 24, 16, c.wall);
    b.rect(45, y - 112, 5, 16, c.wall[1]).vline(21, y - 112, 16, c.trim[4]).vline(44, y - 112, 16, c.trim[1]);
    stained(b, 26, y - 107, 14, 7, 23);
    b.frame(25, y - 108, 16, 9, c.trim[3]).vline(33, y - 107, 7, c.trim[2]);
    gable(b, 34.5, y - 158, y - 112, 17.5, c);
    ledge(b, 17, y - 113, 35, 3, c.trim, c.wall[1]);
    sunburst(b, 34.5, y - 114, 9, c.gilt, c.wall, c.trim, 9);
    b.rect(33, y - 134, 3, 7, c.door[1]).vline(33, y - 134, 7, c.trim[2]);
    finial(b, 34, y - 157, 10, c.gilt);
  }),

  /** A mansard with round dormers, stairs in the middle, a bay on each side. */
  'ha-duchess': lady(88, 148, 100, [ROSE, FOREST, COBALT], (b, c, v) => {
    const y = b.h;
    wall(b, y - 100, c);
    for (const [x, id] of [[2, 3], [57, 9]] as const) {
      garage(b, x + 4, y - 20, 21, 20, c, id);
      slantBay(b, x, y - 60, 29, c, id + 1, { colour: true, panel: 'garland' });
      slantBay(b, x, y - 96, 29, c, id + 14, { panel: 'scales', blind: v === 1 ? blind(c) : undefined });
    }
    porch(b, 34, y - 24, 21, 36, c, 30, true);
    flight(b, 36, y - 24, y, 17, c);
    light(b, 39, y - 87, 11, 17, 33, c, { hood: 'arch', colour: true });
    // Mansard.
    b.poly([[1, y - 100], [6, y - 134], [82, y - 134], [87, y - 100]], c.roof[1]);
    for (let j = 0; j < 34; j++) {
      const k = Math.round((j * 5) / 34);
      for (let i = 1 + k; i < 87 - k; i++) if (b.get(i, y - 101 - j) === c.roof[1]) scales(b, i, y - 101 - j, 1, 1, c.roof);
    }
    b.line(1, y - 101, 6, y - 134, c.roof[4]);
    cornice(b, 0, y - 103, 88, 9, c, 7);
    ledge(b, 5, y - 136, 78, 3, c.trim, c.roof[0]);
    cresting(b, 7, y - 136, 24);
    cresting(b, 58, y - 136, 24);
    // Three round-headed dormers, the middle one with a gable.
    for (const x of [11, 66]) {
      b.oval(x + 6, y - 121, 8, 8, c.trim[2]).rect(x - 2, y - 121, 16, 17, c.trim[2]).vline(x - 2, y - 121, 17, c.trim[4]).vline(x + 13, y - 121, 17, c.trim[1]);
      b.oval(x + 6, y - 121, 5.4, 5.4, c.door[0]);
      light(b, x + 1, y - 120, 10, 14, 36, c, { hood: 'none' });
      stained(b, x + 2, y - 125, 8, 4, 36);
    }
    gable(b, 44, y - 143, y - 118, 16, c);
    boards(b, 32, y - 118, 24, 13, c.wall);
    b.vline(32, y - 118, 13, c.trim[4]).vline(55, y - 118, 13, c.trim[1]);
    ledge(b, 28, y - 119, 32, 3, c.trim, c.wall[1]);
    sunburst(b, 44, y - 120, 8, c.gilt, c.wall, c.trim, 9);
    light(b, 37, y - 114, 5, 8, 40, c, { hood: 'none' });
    light(b, 46, y - 114, 5, 8, 40, c, { hood: 'none' });
    finial(b, 44, y - 142, 6, c.gilt);
  }),

  /** A horseshoe arch in the attic, with a balcony to look out over the park. */
  'ha-horseshoe': lady(66, 156, 98, [TEAL, PLUM, RUST], (b, c, v) => {
    const y = b.h;
    wall(b, y - 98, c);
    porch(b, 4, y - 24, 22, 36, c, 2);
    flight(b, 7, y - 24, y, 15, c);
    garage(b, 32, y - 20, 28, 20, c, 5);
    slantBay(b, 29, y - 60, 35, c, 8, { colour: true, twin: true, panel: 'scales' });
    belt(b, y - 70, c);
    // Upstairs three windows in one frame.
    b.rect(5, y - 96, 56, 25, c.trim[2]).vline(5, y - 96, 25, c.trim[4]).hline(5, y - 72, 56, c.trim[1]);
    for (let i = 0; i < 4; i++) light(b, 9 + i * 13, y - 93, 9, 18, 14 + i, c, { hood: 'none', colour: true, blind: v === 1 && i % 2 ? blind(c) : undefined });
    gable(b, 33, y - 148, y - 98, 33, c);
    ledge(b, 0, y - 99, 66, 4, c.trim, c.wall[1]);
    for (let i = 3; i < 64; i += 4) b.rect(i, y - 97, 2, 1, c.gilt[2]);
    // The arch: a dark room, a ring of rays, a railing.
    sunburst(b, 33, y - 108, 17, c.gilt, c.wall, c.trim, 15);
    b.rect(20, y - 108, 26, 9, c.scale[1]);
    b.oval(33, y - 111, 10, 10, c.trim[3]).oval(33, y - 111, 8.6, 8.6, mix(c.wall[0], 0x232b47, 0.35));
    b.rect(24, y - 108, 18, 9, mix(c.wall[0], 0x232b47, 0.35));
    light(b, 30, y - 113, 7, 12, 27, c, { hood: 'none' });
    ledge(b, 21, y - 107, 25, 2, c.trim, -1);
    for (let i = 22; i < 45; i += 2) b.vline(i, y - 105, 5, c.trim[3]);
    b.hline(21, y - 100, 25, c.trim[2]);
    finial(b, 33, y - 147, 9, c.gilt);
  }),

  /** An onion on the turret, a gable beside it, and a sunflower in the shingles. */
  'ha-onion': lady(76, 166, 98, [COBALT, OCHRE, VIOLET, ROSE], (b, c, v) => {
    const y = b.h;
    wall(b, y - 98, c);
    gable(b, 50, y - 142, y - 98, 26, c);
    ledge(b, 24, y - 99, 52, 4, c.trim, c.wall[1]);
    // The sunflower.
    b.vline(50, y - 113, 11, c.door[2]).rect(47, y - 107, 3, 2, c.door[3]).rect(51, y - 110, 3, 2, c.door[2]);
    b.oval(50.5, y - 118, 7, 7, c.gilt[1]);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      b.rect(Math.round(50.5 + Math.cos(a) * 5.4) - 1, Math.round(y - 118 + Math.sin(a) * 5.4) - 1, 2, 2, k > 5 ? c.gilt[4] : c.gilt[3]);
    }
    b.oval(50.5, y - 118, 3.2, 3.2, c.wall[0]).rect(49, y - 120, 2, 1, c.wall[2]);
    finial(b, 50, y - 141, 8, c.gilt);
    // Porch and window on the right, bay in the middle, all under the gable.
    garage(b, 31, y - 20, 22, 20, c, 4);
    boxBay(b, 27, y - 60, 28, c, 6, { colour: true, blind: v % 2 ? blind(c) : undefined });
    boxBay(b, 27, y - 96, 28, c, 10, { colour: true });
    porch(b, 57, y - 24, 17, 36, c, 14);
    flight(b, 59, y - 24, y, 12, c);
    light(b, 60, y - 87, 9, 17, 17, c, { hood: 'peak' });
    // Turret.
    b.rect(24, y - 118, 2, 118, c.wall[1]);
    drum(b, 0, y - 124, 24, 124, c.wall);
    drum(b, 0, y - 20, 24, 20, c.scale, true);
    drum(b, 0, y - 66, 24, 10, c.scale, true);
    drum(b, 0, y - 101, 24, 9, c.scale, true);
    for (const h of [23, 58, 68, 94, 103]) hoop(b, 0, y - h, 24, 3, c.trim);
    roundLights(b, 0, y - 50, 24, 21, c, 20);
    roundLights(b, 0, y - 87, 24, 17, c, 24);
    roundLights(b, 0, y - 118, 24, 13, c, 28);
    garland(b, 5, y - 13, 12, c.gilt);
    hoop(b, 0, y - 128, 24, 5, c.trim);
    for (let i = 2; i < 20; i += 4) b.rect(i, y - 125, 2, 2, c.gilt[2]);
    spire(b, 12, y - 156, y - 128, 12, c, true);
    finial(b, 12, y - 153, 12, c.gilt);
  }),
};

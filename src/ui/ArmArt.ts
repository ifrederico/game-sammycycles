import { Atlas } from '../art/Atlas.ts';
import { Bitmap } from '../art/Bitmap.ts';
import { INK } from '../art/Figure.ts';
import { drawLinzer } from '../art/LinzerArt.ts';
import type { Ramp } from '../art/Palette.ts';
import { curve, strand, type P2 } from '../art/rideout/things/Strand.ts';
import type { WeaponId } from '../rideout/Contract.ts';

/** What he holds in a ride-out, drawn for the glass it hangs behind: 31 pixels across, and nothing further than 15 from the middle. */
const SIZE = 33;
const MID = SIZE / 2;

const PULP: Ramp = [0x8d86a0, 0xc9c2cc, 0xf4ead6, 0xfff6e6, 0xfffdf4];
const CRUST: Ramp = [0x8a4a26, 0xc47a3a, 0xe6a354, 0xf8d08a, 0xffe9b8];
const SILVER: Ramp = [0x3d5790, 0x6f92c2, 0xa9c9e4, 0xd8ecf6, 0xfbffff];
const PINK: Ramp = [0xa32a78, 0xdc3f8e, 0xff5fa8, 0xff94c6, 0xffd4ea];
const VIOLET: Ramp = [0x3d2a70, 0x5b3fa4, 0x7f5ad0, 0xa98bea, 0xd9c8ff];
const LEMON: Ramp = [0xb07a20, 0xe8a82c, 0xffd84a, 0xffe88a, 0xfff8cc];
const WATER: Ramp = [0x1f5fc0, 0x2f8ae6, 0x46b8f6, 0x8fdcff, 0xe6faff];

const step = (t: Ramp, lit: number): number => t[lit > 0.72 ? 4 : lit > 0.3 ? 3 : lit > -0.45 ? 2 : 1];
/** From the lower left to the upper right, `u` pixels from the middle. */
const at = (u: number, off = 0): P2 => [MID + (u + off) * Math.SQRT1_2, MID - (u - off) * Math.SQRT1_2];
const from = (a: number, b: number): P2[] => [at(a), at((a + b) / 2), at(b)];

/** What everybody wants: long, golden, and not yet broken. */
export const baguette = (b: Bitmap, [x0, y0]: P2, [x1, y1]: P2, r: number): void => {
  const long = Math.hypot(x1 - x0, y1 - y0);
  const [ux, uy] = [(x1 - x0) / long, (y1 - y0) / long];
  const loaf = new Bitmap(b.w, b.h);
  for (let i = 0; i <= long; i += 0.5) {
    const wide = r * Math.min(1, Math.sqrt(Math.min(i + 0.6, long - i + 0.6) / 3));
    loaf.oval(x0 + ux * i, y0 + uy * i, wide, wide, CRUST[1]);
  }
  for (let i = 1; i <= long - 1; i += 0.5) {
    const cut = i % 6 < 2;
    loaf.oval(x0 + ux * i - 0.6, y0 + uy * i - 0.4, r * (cut ? 0.75 : 0.5), cut ? 1 : r * 0.5, CRUST[cut ? 4 : 2]);
  }
  b.blit(loaf.outline(INK), 0, 0);
};

const paper = (b: Bitmap): void => {
  strand(b, from(-12, 11), (t) => (t < 0.02 || t > 0.98 ? 0 : 4.6), (_t, k, lit, d) => {
    if (d > 5 && d < 8) return lit > 0 ? 0xff6a5a : 0xc8323c;
    const across = Math.round(k * 4.6);
    if (d > 10 && d < 20 && (across === -2 || (across === 1 && Math.floor(d) % 4 > 0))) return across < 0 ? 0x4a5070 : 0x9a94b0;
    return step(PULP, lit);
  });
  // One looks into the end of it.
  const [x, y] = at(11.5);
  b.oval(x, y, 3.6, 3.6, PULP[1]).oval(x, y, 2.4, 2.4, PULP[3]).oval(x, y, 1.2, 1.2, 0x4a4a6c);
};

const umbrella = (b: Bitmap): void => {
  strand(b, curve(at(-8.5), Math.PI * 1.25, 10, 3.3), () => 1.15, () => 0xe9a35e);
  strand(b, from(-9, -2), () => 1.1, () => 0xe09a5a);
  strand(b, from(10, 14.5), () => 0.8, () => 0xe6eaf4);
  strand(b, from(-3.5, 11), (t) => (t < 0.12 ? 3.4 + t * 6 : 4.3 - (t - 0.12) * 3.4), (t, k, lit, d) => {
    if (d > 3.4 && d < 5.4) return lit > 0 ? 0xffe27a : 0xe0a83a;
    // The folds wind round it.
    const fold = k * 0.9 + t * 1.7 + 8;
    return step(Math.floor(fold) % 2 ? VIOLET : PINK, lit);
  });
};

const fish = (b: Bitmap): void => {
  const [cx, cy] = [MID + 1, MID + 0.5];
  // Tail and fins behind it. It has had better days, and it shows.
  b.poly([[cx - 7, cy], [cx - 14.5, cy - 6], [cx - 12, cy], [cx - 14.5, cy + 6]], SILVER[1]).poly([[cx - 4, cy - 5], [cx, cy - 10.5], [cx + 5, cy - 5]], SILVER[1]).poly([[cx - 2, cy + 5], [cx - 1, cy + 9.5], [cx + 3, cy + 5]], SILVER[1]);
  strand(b, [[cx - 8.5, cy], [cx + 1, cy], [cx + 10, cy + 0.5]], (t) => (t < 0.6 ? 1.4 + 5.4 * Math.sin((t / 0.6) * 1.57) ** 1.3 : 6.8 * Math.sqrt(Math.max(0, 1 - ((t - 0.6) / 0.46) ** 2))), (t, k, lit, d) => {
    if (Math.abs(t - 0.66 - (1 - k * k) * 0.05) < 0.028) return SILVER[1];
    if (k < -0.45) return SILVER[1];
    if (t < 0.6 && k < 0.4 && (Math.floor(d) + Math.round(k * 5)) % 4 === 0) return SILVER[2];
    return k > 0.42 ? 0xffffff : lit > 0.1 ? SILVER[4] : SILVER[3];
  });
  b.oval(cx + 6.2, cy - 1.2, 1.9, 1.9, 0xffffff).rect(Math.floor(cx + 5.8), Math.floor(cy - 1.8), 2, 2, INK);
  b.hline(Math.floor(cx + 7.5), Math.floor(cy + 3), 2, 0xf07a92);
};

const noodle = (b: Bitmap): void => {
  const wave: P2[] = Array.from({ length: 25 }, (_, i) => at(-12 + i, Math.sin((i / 24) * Math.PI * 2) * 3.2));
  strand(b, wave, () => 3.3, (t, k, lit, d) => (t > 0.97 && Math.abs(k) < 0.45 ? PINK[0] : step((d + k * 2.4 + 9) % 9 < 3.4 ? LEMON : PINK, lit)));
};

const balloon = (b: Bitmap): void => {
  const [cx, cy] = [MID, MID - 1.5];
  b.poly([[cx, cy + 9], [cx - 3, cy + 13.5], [cx + 3, cy + 13.5]], WATER[1]);
  b.oval(cx, cy, 10, 10.4, WATER[1]).oval(cx - 0.6, cy - 0.7, 9, 9.3, WATER[2]).oval(cx + 3.5, cy + 4.5, 3.4, 2.6, 0x62c8fa);
  b.art(Math.round(cx) - 7, Math.round(cy) - 7, ['..WWW', '.WWW.', 'WWW..', 'WW...', 'W....'], { W: WATER[4] });
};

const ARMS: Readonly<Record<Exclude<WeaponId, 'linzer'>, (b: Bitmap) => void>> = { paper, bread: (b) => baguette(b, at(-12), at(12), 3.6), umbrella, fish, noodle, balloon };

export const armSprite = (w: WeaponId): string => `arm-${w}`;

export const drawArms = (atlas: Atlas): void => {
  for (const [w, paint] of Object.entries(ARMS)) {
    const b = new Bitmap(SIZE, SIZE);
    paint(b);
    atlas.add(armSprite(w as WeaponId), w === 'bread' ? b : b.outline(INK), 0, 0);
  }
  // The one and only linzer comes from its own artist.
  const own = new Atlas(1024);
  drawLinzer(own);
  own.pack();
  atlas.add(armSprite('linzer'), own.cut('linzer-big'), 0, 0);
};

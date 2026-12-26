import type { Atlas } from '../../Atlas.ts';
import { ledge } from '../../BlockArt.ts';
import { Bitmap, mix } from '../../Bitmap.ts';
import { C, ramp } from '../../Palette.ts';
import { SOFT, FLANK, box, glass, sash, type Block } from '../../SkylineArt.ts';
import { TEAL, TRIM } from './Coats.ts';
import { boards, cornice, cresting, finial, gable, garland, light, stained, sunburst } from './Parts.ts';
import { DYE, dyed, sockShop } from './Shops.ts';

const make = (w: number, h: number, draw: (b: Bitmap) => void): Bitmap => {
  const b = new Bitmap(w, h);
  draw(b);
  return b;
};

// ------------------------------------------------------------------------------- the house with the legs

const sockHouse = (): Bitmap => make(84, 170, (b) => {
  const c = TEAL;
  const shop = new Bitmap(84, 48);
  sockShop(shop);
  const y = b.h;
  boards(b, 0, 48, 84, y - 48, c.wall);
  b.vline(0, 48, y - 48, c.trim[4]).vline(1, 48, y - 48, c.trim[2]).vline(82, 48, y - 48, c.trim[2]).vline(83, 48, y - 48, c.trim[1]);
  b.blit(shop, 0, y - 48);
  // The great window, wide open, with curtains blown aside.
  b.rect(20, 66, 44, 40, c.trim[2]).vline(20, 66, 40, c.trim[4]).vline(63, 66, 40, c.trim[1]);
  ledge(b, 17, 62, 50, 5, c.trim, -1);
  sunburst(b, 42, 62, 11, c.gilt, c.scale, c.trim);
  b.rect(23, 69, 38, 36, 0x3a2f58).rect(23, 69, 38, 3, 0x2a2446);
  stained(b, 23, 72, 38, 5, 9);
  b.hline(23, 77, 38, c.trim[2]);
  for (let j = 78; j < 105; j++) {
    const k = 8 - Math.round((j - 78) * 0.16);
    b.rect(23, j, k, 1, j % 5 ? 0xf8d472 : 0xe0a840).rect(61 - k, j, k, 1, j % 5 ? 0xeebb48 : 0xc48a3c);
  }
  ledge(b, 17, 104, 50, 5, c.trim, c.wall[1]);
  for (const x of [5, 69]) light(b, x + 1, 76, 8, 22, 12, c, { hood: 'peak' });
  garland(b, 6, 112, 14, c.gilt);
  garland(b, 64, 112, 14, c.gilt);
  // Cornice, lace, and a gable in the middle.
  gable(b, 42, 8, 46, 25, c);
  cornice(b, 0, 44, 84, 11, c, 8);
  sunburst(b, 42, 43, 12, c.gilt, c.wall, c.trim);
  cresting(b, 1, 44, 16);
  cresting(b, 67, 44, 16);
  finial(b, 42, 9, 8, c.gilt);
});

/** Two enormous legs in striped stockings: one hangs down over the sign, the other kicks. */
const legs = (n: number): Bitmap => {
  const b = new Bitmap(92, 86);
  const kick = [0, 0.16, 0.34, 0.16][n]!;
  const leg = (pts: readonly (readonly [number, number, number])[], a: number, z: number): void => {
    let run = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, y0, r0] = pts[i]!;
      const [x1, y1, r1] = pts[i + 1]!;
      const len = Math.hypot(x1 - x0, y1 - y0);
      const reach = Math.max(r0, r1) + 1;
      for (let y = Math.floor(Math.min(y0, y1) - reach); y <= Math.max(y0, y1) + reach; y++) {
        for (let x = Math.floor(Math.min(x0, x1) - reach); x <= Math.max(x0, x1) + reach; x++) {
          const u = Math.max(0, Math.min(1, ((x + 0.5 - x0) * (x1 - x0) + (y + 0.5 - y0) * (y1 - y0)) / (len * len)));
          const ex = x + 0.5 - x0 - (x1 - x0) * u;
          const ey = y + 0.5 - y0 - (y1 - y0) * u;
          const r = r0 + (r1 - r0) * u;
          if (Math.hypot(ex, ey) > r) continue;
          const c = Math.floor((run + u * len) / 4) % 2 ? a : z;
          const lit = (-ex * 0.7 - ey * 0.6) / r;
          b.px(x, y, lit > 0.45 ? mix(c, C.paper, 0.4) : lit < -0.4 ? mix(c, C.navy, 0.3) : c);
        }
      }
      run += len;
    }
  };
  const shoe = (x: number, y: number, up: boolean): void => {
    const t = ramp(0x8a5ac8);
    if (up) {
      // Sole to the right, toe in the air.
      b.poly([[x - 3, y - 13], [x + 5, y - 12], [x + 7, y + 5], [x - 2, y + 5]], t[2]).rect(x + 5, y - 13, 5, 7, 0xf8dc68).rect(x + 6, y + 0, 5, 6, 0xf8dc68).vline(x - 2, y - 11, 10, t[4]).rect(x - 1, y - 4, 6, 2, 0xf0587c);
    } else b.poly([[x - 13, y + 2], [x - 6, y - 4], [x + 5, y - 5], [x + 5, y + 5], [x - 13, y + 5]], t[2]).rect(x - 14, y + 5, 9, 4, 0xf8dc68).rect(x, y + 5, 6, 5, 0xf8dc68).hline(x - 6, y - 4, 9, t[4]).rect(x - 3, y - 3, 3, 7, 0xf0587c);
  };
  // Hips at the sill, which is row 50.
  leg([[41, 50, 7], [28, 39, 6.5], [25, 68, 4]], 0xf0506c, 0xfff3d9);
  shoe(25, 71, false);
  const a = -0.62 - kick;
  const [kx, ky] = [59, 40];
  const [fx, fy] = [kx + Math.cos(a) * 25, ky + Math.sin(a) * 25];
  leg([[50, 50, 7], [kx, ky, 6.5], [fx, fy, 4]], 0xf0506c, 0xfff3d9);
  shoe(Math.round(fx) + 1, Math.round(fy) + 1, true);
  return b.outline(0x4a2448);
};

// ------------------------------------------------------------------------------------- small and loose

const bubble = (r: number): Bitmap => make(r * 2 + 1, r * 2 + 1, (b) => {
  const c = r + 0.5;
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      const d = Math.hypot(x + 0.5 - c, y + 0.5 - c);
      if (d > c || d < c - 1.1) continue;
      const a = Math.atan2(y - r, x - r);
      b.px(x, y, a < -1.6 ? 0xf4fbff : a < 0 ? 0xf0c0e0 : a < 1.6 ? 0x9ad8e8 : 0xc8f0e0);
    }
  }
  if (r > 2) b.rect(r - Math.ceil(r * 0.5), r - Math.ceil(r * 0.5), 2, 1, 0xffffff);
});

const PEACE_R = 15;
const peace = (): Bitmap => make(PEACE_R * 2 + 1, PEACE_R * 2 + 5, (b) => {
  const c = PEACE_R + 0.5;
  const at = c + 4;
  b.vline(PEACE_R - 6, 0, 7, 0x7a4a3c).vline(PEACE_R + 6, 0, 7, 0x7a4a3c);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (Math.hypot(x + 0.5 - c, y + 0.5 - at) <= c) b.px(x, y, dyed(x - PEACE_R, y - at, 1, 0.3));
  const cream = 0xfff8e4;
  b.ring(c, at, c, 3.2, cream).rect(PEACE_R - 1, 4, 3, PEACE_R * 2, cream);
  for (const s of [-1, 1]) for (let i = 0; i < 10; i++) b.rect(PEACE_R - 1 + s * i, Math.floor(at) + i, 3, 2, cream);
});

/** Pole for the string of flags, with a gilded ball. */
const pole = (): Bitmap => make(5, 112, (b) => {
  b.rect(1, 5, 3, 107, TRIM[2]).vline(1, 5, 107, TRIM[4]).vline(3, 5, 107, TRIM[1]);
  b.oval(2.5, 2.5, 2.5, 2.5, 0xf0b840).rect(1, 1, 2, 1, C.paper).rect(0, 106, 5, 6, TRIM[1]).hline(0, 106, 5, TRIM[4]);
});

/** Blue gums: a bare pale trunk that leans, and clouds of grey-green high up. */
const gum = (lean: number, crowns: readonly (readonly [number, number, number])[]): Bitmap => make(64, 104, (b) => {
  const at = (y: number): number => 32 + lean * (1 - y / 104) + Math.sin(y * 0.05) * 2;
  for (let y = 20; y < 104; y++) {
    const w = 1.5 + (y / 104) * 2.4;
    const x = Math.round(at(y) - w / 2);
    b.rect(x, y, Math.ceil(w), 1, 0xc8b09c).px(x, y, 0xe8d8c0);
    if (y % 13 < 5) b.px(x + Math.ceil(w) - 1, y, 0x98807c);
  }
  for (const [x, y] of crowns) b.line(at(y + 26), y + 26, x, y + 4, 0xb8a090);
  // Every crown is a handful of clumps with a ragged hem, dark below, silver where the sun gets at it.
  const clumps = crowns.flatMap(([x, y, r]) => [[x - r * 0.55, y + r * 0.16, r * 0.56], [x + r * 0.55, y + r * 0.2, r * 0.52], [x + r * 0.1, y - r * 0.2, r * 0.68]] as const);
  for (const [x, y, r] of clumps) {
    b.oval(x, y, r, r * 0.74, 0x55786a);
    for (let i = -r * 0.8; i < r * 0.8; i += 3) b.vline(x + i, y + r * 0.4, 3 + ((i * 7 + x) & 3), 0x55786a);
  }
  for (const [x, y, r] of clumps) b.oval(x - r * 0.12, y - r * 0.14, r * 0.8, r * 0.54, 0x6f9478);
  for (const [x, y, r] of clumps) b.oval(x - r * 0.3, y - r * 0.3, r * 0.44, r * 0.26, 0x93b08a);
});

export const drawSights = (atlas: Atlas): void => {
  atlas.add('ha-socks', sockHouse());
  for (let n = 0; n < 4; n++) atlas.add(`ha-legs-${n}`, legs(n), 45, 50);
  [5, 3, 2].forEach((r, k) => atlas.add(`ha-bubble-${k}`, bubble(r)));
  atlas.add('ha-peace', peace(), PEACE_R, 0);
  DYE.forEach((c, k) => atlas.add(`ha-flag-${k}`, make(11, 14, (b) => b.poly([[0, 0], [11, 0], [5.5, 14]], c).hline(0, 0, 11, mix(c, C.paper, 0.45))), 5, 0));
  atlas.add('ha-pole', pole());
  atlas.add('ha-gum-0', gum(-8, [[22, 18, 14], [40, 14, 12], [30, 34, 13], [46, 32, 9]]));
  atlas.add('ha-gum-1', gum(7, [[38, 13, 14], [24, 22, 11], [46, 30, 11], [30, 42, 9]]));
};

// -------------------------------------------------------------------------------------- the next block

/** Quieter sisters of the ladies in the street: gables and bays, in paints that have been out in the sun. */
const cousin = (wall: number, trim: number): Block => {
  const r = ramp(wall, 0.8);
  const g = ramp(trim, 0.8);
  return {
    w: 44, h: 52,
    storey(b, y, row) {
      box(b, 0, y, 44, 18, 7, r);
      b.rect(4, y, 17, 18, r[3]).vline(20, y, 18, r[1]).hline(3, y, 19, TRIM[3]).hline(3, y + 1, 19, TRIM[1]);
      for (const x of [6, 13]) sash(b, x, y + 5, 5, 9, row * 4 + x, SOFT, TRIM[3], TRIM[1]);
      sash(b, 26, y + 5, 6, 9, row * 4 + 3, SOFT, TRIM[3], TRIM[1], g[2]);
      glass(b, 39, y + 5, 3, 9, row * 4 + 5, FLANK);
    },
    roof(b) {
      for (let y = 0; y < 32; y++) {
        const k = ((y + 1) * 19) / 32;
        const [x0, x1] = [Math.round(18.5 - k), Math.round(18.5 + k)];
        b.rect(x0, y + 2, x1 - x0 + Math.round(k * 0.37), 1, mix(r[1], C.navy, 0.18)).rect(x0, y + 2, x1 - x0, 1, y % 4 === 3 ? g[1] : g[2]);
        b.rect(x0, y + 2, 2, 1, TRIM[3]).rect(x1 - 2, y + 2, 2, 1, TRIM[1]);
      }
      sash(b, 15, 20, 7, 9, 41, SOFT, TRIM[3], TRIM[1], TRIM[3]);
      b.vline(18, 0, 4, TRIM[2]);
      b.hline(0, 33, 38, TRIM[3]);
      this.storey(b, 34, 1);
    },
  };
};

/** Flat tops with brackets, bays all the way down. */
const uncle = (wall: number, trim: number): Block => {
  const r = ramp(wall, 0.8);
  const g = ramp(trim, 0.8);
  return {
    w: 52, h: 34,
    storey(b, y, row) {
      box(b, 0, y, 52, 18, 8, r);
      for (const x of [3, 25]) {
        b.rect(x, y, 16, 18, r[3]).vline(x + 15, y, 18, r[1]).hline(x - 1, y, 18, TRIM[3]).hline(x - 1, y + 1, 18, TRIM[1]);
        sash(b, x + 2, y + 5, 5, 9, row * 4 + x, SOFT, TRIM[3], TRIM[1]);
        sash(b, x + 9, y + 5, 5, 9, row * 4 + x, SOFT, TRIM[3], TRIM[1]);
      }
      glass(b, 46, y + 5, 4, 9, row * 4 + 7, FLANK);
    },
    roof(b) {
      b.rect(0, 6, 44, 10, g[2]).rect(44, 6, 8, 10, g[1]).hline(0, 5, 52, TRIM[4]).hline(0, 6, 52, TRIM[2]).hline(0, 15, 44, TRIM[3]);
      for (let x = 2; x < 42; x += 6) b.rect(x, 8, 2, 6, TRIM[2]).px(x, 8, TRIM[4]);
      b.poly([[14, 5], [22, 0], [30, 5]], TRIM[2]).poly([[17, 5], [22, 2], [27, 5]], g[2]);
      this.storey(b, 16, 1);
    },
  };
};

export const MIDS: Readonly<Record<string, Block>> = {
  'ha-cousin-0': cousin(0xc89ab0, 0xa06a90), 'ha-cousin-1': cousin(0x88b0a8, 0xd8a070), 'ha-cousin-2': cousin(0xdcbc80, 0xb8705c), 'ha-uncle-0': uncle(0xa898c8, 0xd8b068), 'ha-uncle-1': uncle(0xdca488, 0x6a9a98),
};

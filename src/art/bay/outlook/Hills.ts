import { mix } from '../../Bitmap.ts';
import { type Bump, type Greens, Loop, crown, dim, heightAt, land, lit, luck, melt, pane, pick, ridge } from './tools.ts';

/**
 * Hillsides behind the next block. The game cuts them into columns of eight pixels and lets each one rise by itself
 * where a place begins, so houses are built from eight-pixel bays: a cut always falls between two windows.
 */
const W = 512;
const BAY = 8;

const COATS = [0xf0dcb4, 0xe8b490, 0xdc9a94, 0xa8caa8, 0x9cbcd2, 0xb8a8cc, 0xf0d08c, 0xf2e8d6, 0xa4b890, 0xd4906c, 0xe6c8a4, 0x8fb4b4] as const;
const GARDEN: readonly Greens[] = [[0x9dbb7c, 0x7a9f6a, 0x587f62], [0x8bb07c, 0x688f66, 0x4c735e], [0xb0bd80, 0x8c9f66, 0x667f5e]];
const CYPRESS: Greens = [0x6f9270, 0x4f7562, 0x3b5c58];

/** One narrow house: a garage or a door at the bottom, bays above it, a cornice or little gables on top. */
const house = (b: Loop, x: number, base: number, bays: number, floors: number, seed: number, pale: number): void => {
  const w = bays * BAY;
  const c = mix(pick(COATS, seed, 3), 0xc4c8d6, pale);
  const shade = dim(c, 0.24);
  const trim = lit(c, 0.6);
  const glass = mix(dim(c, 0.62), 0x5c7498, 0.45);
  const storey = 8;
  const h = 7 + floors * storey + 3;
  const top = base - h;
  b.rect(x, top, w, h, c).vline(x, top, h, lit(c, 0.3)).vline(x + w - 1, top, h, shade);
  const style = Math.floor(luck(seed, 7) * 4);
  for (let i = 0; i < bays; i++) {
    const X = x + i * BAY;
    const gable = style === 0 || (style === 1 && i === 0);
    const bay = style !== 3 && (i + style) % 2 === 0;
    if (gable) {
      for (let k = 0; k < 4; k++) b.hline(X + 3 - k, top - 3 + k, 2 + k * 2, k === 0 ? trim : c).px(X + 3 - k, top - 3 + k, trim).px(X + 4 + k, top - 3 + k, shade);
      b.rect(X + 3, top, 2, 2, glass);
    } else {
      b.hline(X, top, BAY, trim).hline(X, top + 1, BAY, lit(c, 0.35)).hline(X, top + 2, BAY, shade);
    }
    for (let f = 0; f < floors; f++) {
      const y = top + 3 + f * storey;
      const id = pane(seed * 5 + i, f);
      if (bay) {
        b.rect(X + 1, y, 6, storey - 1, lit(c, 0.32)).vline(X + 6, y, storey - 1, shade).hline(X + 1, y + storey - 1, 6, shade);
        b.rect(X + 2, y + 2, 4, 4, glass, id).px(X + 2, y + 2, lit(glass, 0.4), id);
      } else {
        b.rect(X + 2, y + 2, 3, 4, glass, id).px(X + 2, y + 2, lit(glass, 0.4), id).hline(X + 2, y + 6, 3, trim);
      }
    }
    const y = base - 6;
    if (i === 0) b.rect(X + 1, y, 6, 6, dim(c, 0.4)).hline(X + 1, y, 6, trim).hline(X + 1, y + 3, 6, dim(c, 0.32));
    else b.rect(X + 2, y, 3, 6, dim(pick(COATS, seed, 11), 0.5)).hline(X + 1, y - 1, 5, trim);
  }
};

const CARS = [0xc86a58, 0xe6dcc6, 0x6f94b0, 0xd9ae5c, 0x8aa88c, 0x6c7494] as const;

/** Somebody's car against the kerb, seen from the back. */
const parked = (b: Loop, x: number, y: number, w: number, seed: number): void => {
  const c = pick(CARS, seed, 5);
  b.rect(x, y - 3, w, 3, c).hline(x + 1, y - 4, w - 2, lit(c, 0.3)).hline(x + 1, y - 3, w - 2, 0x5b6c8c).hline(x, y, w, 0x646a86);
};

interface Town {
  readonly bumps: readonly Bump[];
  readonly floor: number;
  readonly h: number;
  readonly rows: number;
  /** Middle of the street that goes straight up, or none. */
  readonly street: number;
  /** Share of gardens between the houses. */
  readonly green: number;
  readonly seed: number;
  /** Middle of a hilltop that belongs to the trees, or none. */
  readonly wood: number;
}

const town = (o: Town): { b: Loop; r: number[] } => {
  const b = new Loop(W, o.h);
  // Level across each bay: houses have straight feet.
  const r = ridge(W, o.bumps, o.floor);
  land(b, r, GARDEN[1]![1], 0.94);
  const peak = heightAt(r, o.street);
  const reach = (y: number): number => 5 + 11 * Math.max(0, Math.min(1, 1 - (o.h - y) / peak));
  for (let row = 0; row < o.rows; row++) {
    const t = row / (o.rows - 1);
    const k = 0.9 - 0.84 * t;
    const pale = 0.3 - 0.24 * t;
    const g = GARDEN[row % GARDEN.length]!;
    for (let x = 0; x < W; x++) {
      const h = Math.round(heightAt(r, Math.floor(x / BAY) * BAY + 4) * k);
      b.vline(x, o.h - h, h, mix(g[2], 0x9aa4b8, pale)).px(x, o.h - h, mix(0xd8ccb8, 0x9aa4b8, pale));
    }
    if (o.street >= 0) {
      // The corner houses stand right at the kerb.
      const y = o.h - Math.round(peak * k);
      const half = Math.round(reach(y)) + 2;
      house(b, o.street - half - BAY * 2, y, 2, 1, o.seed + row * 31, pale);
      house(b, o.street + half, y, 2, row % 2 ? 2 : 1, o.seed + row * 37 + 5, pale);
    }
    for (let x = (row % 2) * BAY; x < W + (row % 2) * BAY; ) {
      const s = o.seed + row * 977 + x;
      let bays = pick([1, 2, 2, 2, 3], s, 1);
      if (x + bays * BAY > W + (row % 2) * BAY) bays = 1;
      const mid = x + bays * 4;
      let up = Infinity;
      for (let i = 0; i < bays; i++) up = Math.min(up, Math.round(heightAt(r, x + i * BAY + 4) * k));
      const base = o.h - up;
      const off = Math.abs(((mid - o.street + W * 1.5) % W) - W / 2);
      if (o.street >= 0 && off < reach(base) + bays * 4) {
        x += BAY;
        continue;
      }
      if (luck(s, 2) < o.green || (o.wood >= 0 && row < 2 && Math.abs(mid - o.wood) < 60)) {
        const tones = GARDEN.map((q) => q.map((c) => mix(c, 0x9aa4b8, pale)) as unknown as Greens);
        const dark = CYPRESS.map((c) => mix(c, 0x9aa4b8, pale)) as unknown as Greens;
        for (let i = 0; i < bays; i++) crown(b, x + i * BAY + 4 + luck(s, i) * 3, base - 6 - luck(s, i + 9) * 5, 6, 6 + luck(s, i + 5) * 3, luck(s, i + 3) < 0.3 ? dark : pick(tones, s, i));
      } else {
        house(b, x, base, bays, luck(s, 4) < 0.35 ? 2 : 1, s, pale);
        if (luck(s, 6) < 0.3) crown(b, x + bays * BAY, base - 2, 3, 3.4, g);
      }
      x += bays * BAY;
    }
  }
  if (o.street >= 0) {
    const cx = o.street;
    const top = o.h - Math.round(peak * 0.94);
    for (let y = top; y < o.h; y++) {
      const half = Math.round(reach(y));
      const c = mix(0x9a9db2, 0x747a98, (y - top) / (o.h - top));
      b.hline(cx - half - 2, y, 2, 0xe8dfce).hline(cx - half, y, half * 2, c).hline(cx + half, y, 2, 0xc9c0bc);
      if ((y - top) % 6 < 3) b.px(cx, y, 0xe6d3a0);
    }
    // Every cross street is a landing where the slope takes a breath.
    for (let row = 0; row < o.rows; row++) {
      const y = o.h - Math.round(peak * (0.9 - (0.84 * row) / (o.rows - 1)));
      const half = Math.round(reach(y));
      b.rect(cx - half - 2, y, half * 2 + 4, 2, 0xc6c4c8).hline(cx - half, y + 2, half * 2, 0x7b8199);
      for (let i = 0, yy = y + 9; i < 2; i++, yy += 7) {
        const hh = Math.round(reach(yy));
        const cw = 3 + Math.round(hh / 5);
        if (luck(row, i) < 0.8) parked(b, cx - hh + 1, yy, cw, row * 7 + i);
        if (luck(row, i + 4) < 0.7) parked(b, cx + hh - cw - 1, yy, cw, row * 7 + i + 3);
      }
    }
  }
  melt(b, 10);
  return { b, r };
};

export const hillHouses = (): Loop =>
  town({ bumps: [[176, 122, 190], [408, 84, 130]], floor: 44, h: 150, rows: 7, street: 176, green: 0.16, seed: 11, wood: -1 }).b;


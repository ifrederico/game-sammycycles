import { Rng } from '../../../utils/Random.ts';
import { MAT, mix, type Bitmap } from '../../Bitmap.ts';
import { R, ramp, type Ramp } from '../../Palette.ts';
import { Canvas } from '../../SkylineArt.ts';

const STONE = ramp(0xa7adc2);
const GLASS = ramp(0x6f8fb4);
const DUSK = ramp(0x7d86a8);
const SAND = ramp(0xb9a99a);
const WHITE = ramp(0xd5d8e2);
const LIT = 0xffe2a0;
const FLOOD = 0xffd9a0;

/** Windows in rows. Offices light up by the storey, so neighbours on one floor share their switch. */
const rows = (b: Canvas, x: number, y: number, w: number, h: number, rng: Rng, o: { dx?: number; dy?: number; ww?: number; wh?: number; full?: number } = {}): void => {
  const { dx = 3, dy = 4, ww = 1, wh = 2, full = 0.72 } = o;
  for (let j = y; j + wh <= y + h; j += dy) {
    let id = rng.int(0, 47);
    for (let i = x; i + ww <= x + w; i += dx) {
      if (rng.chance(0.34)) id = rng.int(0, 47);
      if (rng.chance(full)) b.rect(i, j, ww, wh, 0xc4d2e0, MAT.window + id);
    }
  }
};

const box = (b: Canvas, x: number, top: number, w: number, base: number, s: Ramp, side = 0.24): void => {
  const d = Math.max(2, Math.round(w * side));
  b.rect(x, top, w, base - top, s[2]).vline(x, top, base - top, s[3]).rect(x + w - d, top, d, base - top, s[1]).hline(x, top, w, s[4]);
};

const house = (b: Canvas, x: number, top: number, w: number, base: number, s: Ramp, rng: Rng, o = {}): void => {
  box(b, x, top, w, base, s);
  rows(b, x + 2, top + 4, w - 4, base - top - 8, rng, o);
};

/** South of the big street: middling towers, and the tallest of them all, with its round shoulders. */
export const cityWest = (): Bitmap => {
  const W = 330;
  const H = 158;
  const b = new Canvas(W, H);
  const rng = new Rng(11);
  for (const [x, h, w, s] of [[16, 50, 24, DUSK], [58, 66, 22, STONE], [96, 84, 26, DUSK], [122, 58, 30, SAND], [226, 96, 26, DUSK], [262, 74, 30, STONE], [300, 104, 24, GLASS]] as const) house(b, x, H - h, w, H, s, rng);
  // Two slim twins of flats on a hill, balconies all the way up.
  for (const [x, h] of [[42, 86], [76, 100]] as const) {
    box(b, x, H - h, 15, H, GLASS, 0.3);
    rows(b, x + 2, H - h + 4, 9, h - 14, rng, { dx: 4, dy: 4, ww: 3, wh: 1 });
  }
  // The round one: a bullet of glass with fine ribs.
  const cx = 186;
  const top = 6;
  const wide = (y: number): number => {
    const t = Math.min(1, (y - top) / 46);
    return 9 + Math.round(12 * Math.sqrt(1 - (1 - t) * (1 - t)));
  };
  for (let y = top; y < H; y++) {
    const w = wide(y);
    b.hline(cx - w, y, w * 2, GLASS[2]).hline(cx - w, y, 2, GLASS[4]).hline(cx - w + 2, y, 4, GLASS[3]).hline(cx + w - 8, y, 8, GLASS[1]).hline(cx + w - 2, y, 2, GLASS[0]);
  }
  b.hline(cx - 8, top, 16, WHITE[4]);
  for (let y = 34; y < H - 6; y += 4) rows(b, cx - wide(y) + 3, y, wide(y) * 2 - 8, 3, rng, { dx: 4, dy: 4, ww: 3, wh: 1, full: 0.62 });
  // Its crown is a lattice; what shines in it is painted over in the game.
  for (let y = top + 2; y < 30; y += 3) b.hline(cx - wide(y) + 1, y, wide(y) * 2 - 2, GLASS[1]);
  for (const [x, h, w, s] of [[0, 26, 30, SAND], [30, 34, 26, STONE], [60, 24, 40, DUSK], [102, 36, 26, STONE], [140, 30, 34, DUSK], [208, 40, 30, SAND], [244, 30, 28, STONE], [276, 38, 26, DUSK], [306, 26, 24, SAND]] as const) house(b, x, H - h, w, H, s, rng, { full: 0.5 });
  return b;
};

/** The old heart of the town: the white pyramid among dark slabs. */
export const cityEast = (): Bitmap => {
  const W = 316;
  const H = 146;
  const b = new Canvas(W, H);
  const rng = new Rng(29);
  // A broad dark slab, toothed with bays.
  box(b, 30, H - 112, 40, H, SAND, 0.2);
  for (let x = 33; x < 62; x += 5) b.vline(x, H - 111, 104, SAND[1]);
  rows(b, 34, H - 106, 26, 92, rng, { dx: 5, dy: 4, ww: 3, full: 0.66 });
  for (const [x, h, w, s] of [[0, 78, 27, STONE], [76, 88, 24, DUSK], [104, 64, 24, STONE], [186, 84, 26, STONE], [216, 62, 24, DUSK], [244, 72, 22, SAND], [270, 46, 26, STONE]] as const) house(b, x, H - h, w, H, s, rng);
  // One with a stepped crown and a mast.
  box(b, 192, H - 94, 14, H - 84, STONE);
  b.vline(198, H - 104, 10, STONE[3]).px(198, H - 105, 0xff5a4a, MAT.glow);
  // The pyramid: four times as tall as wide, two wings near the top, the point lit from inside.
  const cx = 154;
  const top = 2;
  for (let y = top; y < H; y++) {
    const w = 1 + ((y - top) / (H - top)) * 20;
    const l = Math.round(cx - w);
    const r = Math.round(cx + w);
    b.hline(l, y, r - l, WHITE[2]).hline(l, y, Math.max(1, Math.round(w * 0.24)), WHITE[4]).hline(Math.round(cx + w * 0.3), y, r - Math.round(cx + w * 0.3), WHITE[1]);
    if (y < 30) b.hline(l, y, r - l, y < 12 ? 0xfff4d8 : mix(0xfff0cc, WHITE[3], (y - 12) / 18), y < 24 ? MAT.glow : MAT.solid);
  }
  for (const side of [-1, 1]) for (let y = 44; y < 92; y++) {
    const w = 1 + ((y - top) / (H - top)) * 20;
    const out = Math.min(4, Math.round((y - 44) / 9));
    b.hline(side < 0 ? Math.round(cx - w) - out : Math.round(cx + w), y, out, side < 0 ? WHITE[3] : WHITE[0]);
  }
  for (let y = 48; y < H - 10; y += 4) {
    const w = Math.floor(((y - top) / (H - top)) * 20) - 2;
    rows(b, cx - w, y, w * 2, 2, rng, { dx: 3, ww: 2, wh: 1, full: 0.78 });
  }
  for (const [x, h, w, s] of [[0, 34, 30, DUSK], [32, 28, 34, STONE], [68, 40, 24, SAND], [94, 26, 38, DUSK], [176, 30, 30, STONE], [208, 38, 26, SAND], [236, 28, 34, DUSK], [272, 32, 20, SAND], [292, 24, 24, STONE]] as const) house(b, x, H - h, w, H, s, rng, { full: 0.5 });
  return b;
};

/** The hill at the end of the town, small houses all the way up and a fluted white tower on top. */
export const cityHill = (): Bitmap => {
  const W = 236;
  const H = 96;
  const b = new Canvas(W, H);
  const rng = new Rng(7);
  const tree = R.park;
  const line = (x: number): number => H - 14 - Math.round(38 * Math.max(0, Math.cos(((x - 104) / 128) * 1.45)) ** 1.4);
  for (let x = 0; x < W; x++) {
    const y = line(x);
    b.vline(x, y, H - y, mix(tree[0], 0x33507a, 0.4)).px(x, y, tree[1]);
  }
  for (let x = 82; x < 132; x += 7) b.oval(x, line(x) + 1, 6, 4, tree[1]).oval(x - 1, line(x), 4, 2.4, tree[2]);
  for (let k = 0; k < 46; k++) {
    const x = rng.int(0, W - 12);
    const y = line(x + 5) + rng.int(7, 40);
    if (y > H - 10) continue;
    const s = rng.pick([STONE, WHITE, SAND, DUSK]);
    const w = rng.int(6, 10);
    b.rect(x, y, w, 9, s[2]).hline(x, y, w, s[4]).rect(x + w - 2, y + 1, 2, 8, s[1]);
    b.rect(x + 1, y + 3, 1, 2, LIT, MAT.window + rng.int(0, 47)).rect(x + 4, y + 3, 1, 2, LIT, MAT.window + rng.int(0, 47));
  }
  // The tower, bathed in light from below.
  const foot = line(104) + 2;
  b.rect(98, foot - 34, 13, 34, WHITE[3]).rect(98, foot - 34, 2, 34, WHITE[4]).rect(107, foot - 34, 4, 34, WHITE[1]);
  for (const x of [101, 104]) b.vline(x, foot - 30, 26, WHITE[1]);
  b.rect(99, foot - 38, 11, 4, WHITE[2]).hline(99, foot - 38, 11, WHITE[4]);
  for (const x of [101, 104, 107]) b.rect(x, foot - 37, 1, 3, FLOOD, MAT.glow);
  b.rect(98, foot - 5, 13, 5, FLOOD, MAT.glow).rect(98, foot - 9, 13, 4, mix(FLOOD, WHITE[2], 0.5));
  return b;
};

/** Long arcades on the quay, and the clock tower in the middle. Both hands of the clock point up. */
export const ferryBuilding = (): Bitmap => {
  const W = 172;
  const H = 76;
  const b = new Canvas(W, H);
  const s = WHITE;
  const cx = 86;
  b.rect(0, H - 21, W, 16, s[2]).hline(0, H - 22, W, s[4]).hline(0, H - 21, W, s[3]).hline(0, H - 6, W, s[0]);
  for (let x = 3; x < W - 5; x += 7) if (Math.abs(x + 2 - cx) > 12) b.rect(x, H - 14, 4, 8, LIT, MAT.glow).hline(x + 1, H - 15, 2, LIT, MAT.glow).rect(x + 1, H - 19, 2, 2, 0xc4d2e0, MAT.window + (x % 47));
  b.rect(cx - 13, H - 26, 26, 21, s[2]).hline(cx - 13, H - 26, 26, s[4]).vline(cx - 13, H - 26, 20, s[4]).rect(cx + 9, H - 25, 4, 20, s[1]);
  for (const x of [cx - 9, cx - 2, cx + 5]) b.rect(x, H - 17, 4, 11, LIT, MAT.glow).hline(x + 1, H - 18, 2, LIT, MAT.glow);
  // The tower, thinner by a step at a time.
  b.rect(cx - 8, H - 58, 16, 33, s[2]).vline(cx - 8, H - 58, 32, s[4]).rect(cx + 4, H - 58, 4, 33, s[1]).hline(cx - 9, H - 59, 18, s[4]);
  b.oval(cx, H - 49, 6, 6, 0xfff3cf, MAT.glow).vline(cx, H - 54, 6, 0x33405f).vline(cx - 1, H - 52, 4, 0x33405f);
  for (let y = H - 40; y < H - 28; y += 5) b.rect(cx - 4, y, 2, 3, LIT, MAT.glow).rect(cx + 1, y, 2, 3, LIT, MAT.glow);
  b.rect(cx - 6, H - 66, 12, 7, s[2]).hline(cx - 6, H - 66, 12, s[4]);
  for (const x of [cx - 4, cx - 1, cx + 2]) b.rect(x, H - 64, 2, 5, FLOOD, MAT.glow);
  b.rect(cx - 4, H - 70, 8, 4, s[3]).rect(cx - 2, H - 73, 4, 3, s[2]).vline(cx, 0, 3, s[4]);
  b.rect(0, H - 5, W, 5, 0x4a5674).hline(0, H - 5, W, 0x8c98b4);
  return b;
};

/** A shed on the quay: an arched front, two lamps, piles in the water. */
export const quay = (): Bitmap => {
  const b = new Canvas(76, 22);
  const s = SAND;
  b.rect(4, 6, 68, 11, s[2]).hline(4, 5, 68, s[4]).rect(60, 6, 12, 11, s[1]);
  b.rect(24, 1, 26, 16, s[2]).hline(24, 0, 26, s[4]).vline(24, 1, 16, s[3]).rect(45, 1, 5, 16, s[1]);
  b.rect(31, 6, 11, 11, LIT, MAT.glow).hline(33, 5, 7, LIT, MAT.glow);
  for (const x of [9, 15, 55, 63]) b.rect(x, 9, 2, 3, LIT, MAT.glow);
  b.rect(0, 17, 76, 2, 0x8c98b4);
  for (let x = 2; x < 76; x += 8) b.rect(x, 19, 2, 3, 0x4a5674);
  return b;
};

/** Low hills on the far side of the bay, lights scattered over them. Repeats without a seam. */
export const hills = (): Bitmap => {
  const W = 512;
  const H = 46;
  const b = new Canvas(W, H);
  const rng = new Rng(3);
  const at = (x: number, a: number, base: number): number => {
    const t = (x / W) * Math.PI * 2;
    return Math.round(H - base - a * (0.5 * Math.sin(t + 1) + 0.3 * Math.sin(t * 3 + 2) + 0.2 * Math.sin(t * 5)));
  };
  for (let x = 0; x < W; x++) {
    b.vline(x, at(x, 13, 26), H, 0x5c6f9a);
    b.vline(x, at(x + 170, 8, 13), H, 0x43547e);
  }
  for (let k = 0; k < 150; k++) {
    const x = rng.int(0, W - 1);
    const y = at(x, 13, 26) + 3 + Math.floor(rng.range(0, 1) ** 0.6 * 34);
    if (y < H) b.px(x, y, rng.chance(0.25) ? 0xe2ecff : 0xffcf8a, rng.chance(0.5) ? MAT.glow : MAT.window + rng.int(0, 47));
  }
  return b;
};

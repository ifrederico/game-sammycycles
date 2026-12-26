import type { Atlas } from '../../Atlas.ts';
import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { INK } from '../../Figure.ts';
import { C, type Ramp } from '../../Palette.ts';
import { thingSprite } from '../../../rideout/Contract.ts';
import { CHROME, RUBBER } from './CarBits.ts';
import { Solid } from './Solid.ts';

/** In the way is orange, up is planks, to be taken is golden. Nothing on the street breaks this rule. */
const ORANGE: Ramp = [0x8e2f34, 0xd34d2a, 0xff7d2a, 0xffaa52, 0xffdc9c];
const WHITE: Ramp = [0x8d86a8, 0xc9c4d8, 0xfff6e2, 0xfffaf0, 0xfffef8];
const PLANK: Ramp = [0x6b3f35, 0xa8683c, 0xd6985a, 0xeebb7c, 0xffe0a8];

/** Orange, white and gold throw back every light: they shine at night, too, so that one sees in time what is in the way and what goes up. */
const beacon = (b: Bitmap, also: readonly number[] = []): Bitmap => {
  const bright = new Set([...ORANGE.slice(1), ...WHITE.slice(1), ...also]);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (b.mat(x, y) === MAT.solid && bright.has(b.get(x, y))) b.px(x, y, b.get(x, y), MAT.glow);
  return b;
};

const cone = (n: number): Bitmap => {
  const b = new Bitmap(34, 40);
  // A square foot, a trunk that gets narrower, two white bands.
  b.poly([[4, 32], [30, 32], [33, 38], [1, 38]], ORANGE[2]).rect(1, 37, 32, 2, ORANGE[1]).hline(4, 32, 26, ORANGE[3]).poly([[24, 32], [30, 32], [33, 38], [26, 38]], ORANGE[1]);
  for (let y = 3; y < 35; y++) {
    const half = 2.2 + ((y - 3) / 32) * 8.4;
    const band = (y > 11 && y < 18) || (y > 22 && y < 28);
    const t = band ? WHITE : ORANGE;
    for (let x = Math.round(17 - half); x < Math.round(17 + half); x++) {
      const k = (x + 0.5 - 17) / half;
      b.px(x, y, k < -0.62 ? t[3] : k < -0.3 ? t[4] : k < 0.4 ? t[2] : t[1]);
    }
  }
  b.rect(15, 2, 4, 2, ORANGE[0]);
  if (n === 1) {
    // Somebody has been kind to this one: two eyes, one sticker.
    b.rect(12, 18, 4, 4, WHITE[3]).rect(18, 18, 4, 4, WHITE[3]).rect(14, 19, 2, 3, INK).rect(20, 19, 2, 3, INK);
    b.hline(14, 30, 6, ORANGE[0]).rect(13, 29, 1, 1, ORANGE[0]).rect(20, 29, 1, 1, ORANGE[0]);
  }
  return b.outline(INK).trimmed().bmp;
};

const barrier = (on: boolean): Bitmap => {
  const w = 94;
  const b = new Bitmap(w, 60);
  for (const x of [12, 74]) {
    b.poly([[x + 1, 16], [x + 6, 16], [x - 1, 58], [x - 6, 58]], CHROME[2]).poly([[x + 2, 16], [x + 7, 16], [x + 14, 58], [x + 9, 58]], CHROME[1]);
    b.rect(x - 8, 56, 10, 3, RUBBER[2]).rect(x + 7, 56, 10, 3, RUBBER[2]);
  }
  // Two boards, striped towards the way round.
  for (const [y, h] of [[17, 14], [37, 10]] as const) {
    for (let j = 0; j < h; j++) for (let i = 2; i < w - 2; i++) {
      const s = (i + j + 200) % 20 < 10;
      const t = s ? ORANGE : WHITE;
      b.px(i, y + j, j === 0 ? t[4] : j < 2 ? t[3] : j > h - 3 ? t[1] : t[2]);
    }
    b.vline(2, y, h, WHITE[4]).vline(w - 3, y, h, ORANGE[1]);
  }
  for (const [x, lit] of [[16, on], [70, !on]] as const) {
    b.rect(x + 1, 13, 8, 4, 0x8e5a2a);
    b.oval(x + 5, 8, 6, 6, lit ? 0xffd23c : 0xc26a2a, MAT.glow).oval(x + 4.5, 7.5, 4.4, 4.4, lit ? 0xfff0b0 : 0xe08a3a, MAT.glow).rect(x + 2, 5, 2, 2, lit ? 0xffffff - 0x000014 : 0xffc890, MAT.glow);
  }
  b.outline(INK);
  return b.trimmed().bmp;
};

/** A full bag with its ears up. */
const sack = (b: Bitmap, cx: number, ground: number, rx: number, ry: number, t: Ramp): void => {
  const s = new Bitmap(b.w, b.h);
  // It sits: round at the top, broad and flat below.
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const u = Math.abs(x + 0.5 - cx) / rx;
    const v = (y + 0.5 - (ground - ry)) / ry;
    if (v < 1 && (v < 0 ? u * u + v * v < 1 : u ** 2.6 + v ** 5 < 1)) s.px(x, y, t[2]);
  }
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    if (!s.mat(x, y)) continue;
    const u = (x + 0.5 - cx) / rx;
    const v = (y + 0.5 - (ground - ry)) / ry;
    const lit = -u * 0.7 - v * 0.8;
    const crease = Math.abs(((u * 3.1 + v * 1.7 + 9) % 1) - 0.5) < 0.09 && v > -0.6;
    s.px(x, y, crease ? t[1] : lit > 0.78 ? t[4] : lit > 0.42 ? t[3] : lit > -0.45 ? t[2] : t[1]);
  }
  const top = Math.round(ground - ry * 2);
  s.rect(cx - 3, top - 1, 6, 3, 0xffcc33).poly([[cx - 2, top], [cx - 8, top - 7], [cx - 2, top - 5]], t[3]).poly([[cx + 2, top], [cx + 8, top - 6], [cx + 1, top - 6]], t[1]);
  s.outline(INK);
  b.blit(s, 0, 0);
};

const BLUEBAG: Ramp = [0x1f3a94, 0x2a5fd6, 0x3f8cfb, 0x86bcff, 0xdcecff];
const CLEAR: Ramp = [0x4f86ba, 0x86bfe0, 0xb9e4f4, 0xdcf5fb, 0xfdffff];
const GREEN: Ramp = [0x1f5a4a, 0x2f8a5c, 0x4fb874, 0x93dc9c, 0xdcf8cc];

/** Never black: black bags vanish on asphalt. One in each heap is orange and says what a cone says. */
const bags = (n: number): Bitmap => {
  const b = new Bitmap(80, 60);
  const [p, q, r] = ([[BLUEBAG, CLEAR, ORANGE], [ORANGE, BLUEBAG, CLEAR], [CLEAR, GREEN, ORANGE]] as const)[n]!;
  sack(b, 24, 48, 15, 14, q);
  sack(b, 52, 47, 16, 16, p);
  if (n !== 1) sack(b, 38, 57, 14, 11, r);
  if (n === 0) {
    // Cans and bottles in the clear one.
    b.rect(18, 32, 5, 7, 0xf5413f).hline(18, 32, 5, CHROME[4]).rect(26, 36, 4, 7, 0x3fae54).rect(20, 42, 6, 4, 0xff9a2a);
  } else if (n === 1) {
    // Somebody threw out a perfectly good lamp.
    b.blit(new Bitmap(26, 42).rect(12, 14, 3, 24, C.taxi).rect(7, 37, 13, 3, 0xc27c38).poly([[7, 1], [20, 1], [25, 14], [2, 14]], C.pink).poly([[7, 1], [11, 1], [7, 14], [2, 14]], 0xffa9c6).outline(INK), 30, 16);
  } else {
    // And an empty box of pizza, bent.
    b.blit(new Bitmap(34, 12).poly([[1, 4], [27, 1], [33, 7], [6, 11]], 0xf4ead6).poly([[1, 4], [6, 11], [6, 12], [1, 6]], 0xc9b49a).line(10, 6, 24, 4, 0xe0454f).line(12, 8, 26, 6, 0xe0454f).outline(INK), 6, 46);
  }
  return b.outline(INK).trimmed().bmp;
};

/** Broken asphalt with orange paint round it. The road crew has left a flag in it, or else nobody would see it in time. */
const pothole = (n: number): Bitmap => {
  const w = n ? 66 : 58;
  const h = 48;
  const b = new Bitmap(w, h);
  const cx = w / 2;
  const cy = h - 11;
  const edge = (a: number): number => 1 + 0.09 * Math.sin(a * 3 + n * 2) + 0.07 * Math.sin(a * 7 + 1 + n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x + 0.5 - cx) / (cx - 2);
    const v = (y + 0.5 - cy) / 9.6;
    const d = Math.hypot(u, v) * edge(Math.atan2(v, u));
    if (d > 1) continue;
    if (d > 0.85) b.px(x, y, v < 0 ? ORANGE[3] : ORANGE[2]);
    else if (d > 0.72) b.px(x, y, v < 0 ? 0x7f8cb0 : 0x5b678c);
    else b.px(x, y, v < -0.3 ? 0x0e1226 : v > 0.38 ? 0x4c5478 : v > 0.18 ? 0x2c3354 : 0x171d38);
  }
  b.rect(cx - 9, cy + 5, 4, 2, 0x8f9cc0).rect(cx + 8, cy + 4, 3, 2, 0x6d7aa0);
  const x = Math.round(cx) + (n ? 10 : -12);
  const flag = new Bitmap(w, h).rect(x, 4, 2, cy - 1, WHITE[2]).vline(x + 1, 4, cy - 1, WHITE[1]);
  flag.poly([[x + 2, 3], [x + 17, 8], [x + 2, 14]], ORANGE[2]).poly([[x + 2, 3], [x + 17, 8], [x + 2, 8]], ORANGE[3]);
  // In the other one somebody has planted something.
  if (n) flag.vline(cx - 6, cy - 10, 12, 0x4f9a5b).vline(cx - 5, cy - 10, 12, 0x93dc9c).rect(cx - 9, cy - 4, 3, 2, 0x4fb874).art(cx - 10, cy - 17, ['.pp.pp.', 'pppppp.', '.ppyypp', '.ppyypp', 'pppppp.', '.pp.pp.'], { p: 0xff8fc0, y: C.taxi });
  return b.blit(flag.outline(INK), 0, 0).trimmed().bmp;
};

/** Water that has run together, each pool as [x, y, half as wide, half as high]. A drop or two lie apart. */
const POOLS: readonly (readonly (readonly [x: number, y: number, rx: number, ry: number])[])[] = [
  [[44, 15, 29, 9], [69, 20, 21, 7], [22, 20, 17, 6], [58, 9, 16, 5.5], [97, 13, 5, 2.4], [6, 11, 4, 2]],
  [[32, 13, 24, 8], [52, 17, 17, 6.5], [20, 18, 14, 5], [75, 10, 4.5, 2.2]],
];

/** The sky lies in it, and the road round it is dark with water: so it lies in the street, not on it. */
const puddle = (n: number): Bitmap => {
  const b = new Bitmap(104, 30);
  const inside = (x: number, y: number, more: number): boolean => POOLS[n]!.some(([px, py, rx, ry]) => Math.hypot((x + 0.5 - px) / (rx + more), (y + 0.5 - py) / (ry + more * 0.6)) < 1);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    if (!inside(x, y, 0)) {
      if (inside(x, y, 2.6)) b.px(x, y, 0x2b3354);
      continue;
    }
    // The far edge is dark, for there the kerb is mirrored; towards us it gets lighter, and the near edge catches the light.
    const near = !inside(x, y + 1, 0);
    const wave = y + Math.sin(x * 0.21 + n) * 1.2;
    b.px(x, y, near ? 0xe4fbff : wave < 7 ? 0x3f78b8 : wave < 11 ? 0x4f9ad6 : wave < 17 ? 0x6cbcec : 0x9fdcf8, near ? MAT.glow : MAT.solid);
  }
  for (const [x, y, w] of n ? [[18, 10, 11], [34, 15, 15], [27, 18, 6]] as const : [[26, 11, 13], [47, 15, 18], [66, 19, 9], [38, 19, 6]] as const) b.hline(x, y, w, 0xf4feff, MAT.glow).hline(x + 2, y + 1, w - 5, 0xc4eefc, MAT.glow);
  return b.trimmed().bmp;
};

/** Takes away every loose piece of fewer than `least` pixels. */
const withoutScraps = (b: Bitmap, least: number): Bitmap => {
  const seen = new Uint8Array(b.w * b.h);
  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || b.get(start % b.w, Math.floor(start / b.w)) < 0) continue;
    const piece = [start];
    seen[start] = 1;
    for (let i = 0; i < piece.length; i++) {
      const x = piece[i]! % b.w;
      const y = Math.floor(piece[i]! / b.w);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const to = (y + dy) * b.w + x + dx;
        if (x + dx < 0 || x + dx >= b.w || y + dy < 0 || y + dy >= b.h || seen[to] || b.get(x + dx, y + dy) < 0) continue;
        seen[to] = 1;
        piece.push(to);
      }
    }
    if (piece.length < least) for (const p of piece) b.clearPx(p % b.w, Math.floor(p / b.w));
  }
  return b;
};

/** The striped chimney over a manhole. The city breathes out; the ride goes round it. */
const steam = (n: number): Bitmap => {
  const w = 92;
  const h = 150;
  const b = new Bitmap(w, h);
  const cx = 38;
  // Clouds rise, grow, drift to the right and come apart. The one in front of the others is always the youngest.
  for (let i = 4; i >= 0; i--) {
    const t = (i + n / 6) / 5;
    const x = cx + Math.sin(t * 5 + 0.6) * 5 + t * 8;
    const y = 88 - t * 62;
    const r = 6 + t * 13;
    const puff = new Bitmap(w, h);
    const low = mix(0xc4cce6, 0x9aa4cc, t);
    const mid = mix(0xeef1fa, 0xc4cce6, t);
    const high = mix(0xfffaf0, 0xe4e8f6, t);
    for (const [dx, dy, k] of [[0, 0, 0.92], [-0.75, 0.3, 0.55], [0.8, 0.15, 0.52], [0.2, -0.62, 0.5]] as const) {
      const [px, py, q] = [x + dx * r, y + dy * r, r * k];
      puff.oval(px, py, q, q * 0.9, low).oval(px - q * 0.14, py - q * 0.16, q * 0.82, q * 0.72, mid).oval(px - q * 0.28, py - q * 0.36, q * 0.46, q * 0.36, high);
    }
    // Holes grow in it from the lee side.
    const gone = Math.max(0, t - 0.45) * 1.9;
    if (gone > 0) {
      for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
        for (const [dx, dy, k] of [[0.5, 0.5, 1], [-0.45, 0.75, 0.7], [0.95, -0.35, 0.75], [-0.2, -0.1, 0.45]] as const) {
          if (Math.hypot(xx + 0.5 - x - dx * r, (yy + 0.5 - y - dy * r) * 1.15) < r * k * gone) puff.clearPx(xx, yy);
        }
      }
    }
    b.blit(withoutScraps(puff, 90), 0, 0);
  }
  const tube = new Bitmap(w, h);
  for (let y = 88; y < h - 8; y++) {
    const t = Math.floor((y - 88) / 9) % 2 ? WHITE : ORANGE;
    const half = 11;
    for (let x = cx - half; x < cx + half; x++) {
      const k = (x + 0.5 - cx) / half;
      tube.px(x, y, k < -0.72 ? t[3] : k < -0.35 ? t[4] : k < 0.42 ? t[2] : t[1]);
    }
  }
  tube.oval(cx, 88, 11, 3, ORANGE[3]).oval(cx, 88.4, 8.5, 2, 0x4a3050);
  tube.poly([[cx - 14, h - 9], [cx + 14, h - 9], [cx + 18, h - 2], [cx - 18, h - 2]], RUBBER[2]).rect(cx - 18, h - 3, 36, 2, RUBBER[1]).hline(cx - 14, h - 9, 28, RUBBER[4]);
  tube.outline(INK);
  b.blit(tube, 0, 0);
  // The first breath comes out of it, in front of the far rim.
  b.oval(cx + (n % 2), 85 - (n % 3), 7, 4, 0xdfe5f4).oval(cx - 1 + (n % 2), 84 - (n % 3), 5, 3, 0xfffaf0);
  return b;
};

/** Planks on crates. White arrows run up them, and the edge where one leaves the ground is the brightest line on the street. */
const ramp = (atlas: Atlas): void => {
  const s = new Solid(150, 90, 75, 0);
  const wide = 2.6;
  const long = 3;
  const tall = 0.9;
  const slope = Math.hypot(long, tall);
  s.draw([
    {
      o: [-wide / 2, 0.02, 0], a: [wide, 0, 0], b: [0, tall, long], lip: 0xfff6d0,
      paint: (u, v) => {
        const k = v / slope;
        const across = Math.floor(u / 0.325);
        if ((u / 0.325) % 1 < 0.08) return PLANK[0];
        // Three arrows, one behind the other.
        const x = Math.abs(u - wide / 2);
        const a = (v + x * 0.95) % 1.02;
        if (x < 0.78 && v + x * 0.95 > 0.62 && v + x * 0.95 < 3.35 && a > 0.62) return a < 0.68 ? 0xd9c9b0 : 0xfffaf0;
        if (k > 0.94) return C.taxi;
        if (Math.abs(v - 0.16) < 0.03 && Math.abs((u % 0.325) - 0.16) < 0.04) return PLANK[0];
        const t = [2, 3, 2, 2, 3, 2, 3, 2][across % 8]!;
        return PLANK[u < 0.06 ? 4 : u > wide - 0.06 ? 1 : t]!;
      },
    },
    { o: [-wide / 2, 0, 0], a: [wide, 0, 0], b: [0, 0.07, 0], paint: () => PLANK[1] },
  ]);
  // Little flags at the lip, on both sides, so that the height can be read from far away.
  const b = s.b;
  b.outline(INK);
  for (const [x, n] of [[-1.34, 0], [1.34, 1]] as const) {
    const [px, py] = s.at(x, tall, long);
    const X = Math.round(px);
    const Y = Math.round(py);
    b.rect(X - 1, Y - 20, 2, 26, WHITE[2]).vline(X, Y - 20, 26, WHITE[1]);
    const f = new Bitmap(16, 12).poly([[1, 1], [14, 4], [1, 10]], 0x4fd08a).poly([[1, 1], [14, 4], [1, 4]], 0xa8f0b8);
    b.blit(f, n ? X + 1 : X - 17, Y - 21, n === 0);
  }
  b.outline(INK);
  const t = beacon(b, [0xfffaf0, C.taxi, 0xfff6d0]).trimmed();
  atlas.add(thingSprite('ramp'), t.bmp, s.ax - t.dx, s.ay - t.dy);
};

// ------------------------------------------------------------------------------------------------ pigeons, from behind

interface Feathers {
  readonly wing: number; readonly bar: number; readonly body: number; readonly dim: number; readonly head: number; readonly green: number; readonly plum: number;
}
const SLATE: Feathers = { wing: 0xdde2f0, bar: 0x3d4670, body: 0xa2aacd, dim: 0x6a74a8, head: 0x6472a6, green: 0x3fb38c, plum: 0xc873b8 };
const WHITE_BIRD: Feathers = { wing: 0xfffaf0, bar: 0xb3a4bc, body: 0xf0e4da, dim: 0xc0b0c4, head: 0xfff6e8, green: 0xb5dfc4, plum: 0xf0bfd4 };
const BROWN: Feathers = { wing: 0xe6b48c, bar: 0x7a4a3c, body: 0xc98a66, dim: 0x9a6250, head: 0x9a6250, green: 0x6fae7a, plum: 0xe08a8a };
type Mood = 'sit' | 'peck' | 'shock' | 0 | 1 | 2 | 3;

/** Seen from behind and larger than life, for it has a face to show: it looks round at you, pecks, stretches its neck, or is gone. */
const pigeon = (f: Feathers, mood: Mood): Bitmap => {
  const b = new Bitmap(40, 34);
  const x = 20;
  const flies = typeof mood === 'number';
  const y = flies ? 18 : 22;
  const eye = (ex: number, ey: number, wide: boolean): void => {
    b.rect(ex, ey, wide ? 4 : 3, wide ? 4 : 3, wide ? C.paper : 0xff9a3c).rect(ex + 1, ey + 1, wide ? 2 : 1, 2, INK);
  };
  const lit = (cx: number, cy: number, rx: number, ry: number, low: number, mid: number, high: number): void => {
    b.oval(cx, cy, rx, ry, low).oval(cx - rx * 0.1, cy - ry * 0.12, rx * 0.88, ry * 0.86, mid).oval(cx - rx * 0.3, cy - ry * 0.36, rx * 0.46, ry * 0.42, high);
  };
  if (flies) {
    // Wings: thrown up, flat out, swept down, half folded.
    const [tipX, tipY, midX, midY] = ([[15, -15, 10, -3], [18, -3, 9, -5], [12, 11, 11, 0], [9, 5, 8, -3]] as const)[mood];
    for (const s of [-1, 1]) {
      b.poly([[x + s * 3, y - 5], [x + s * midX, y + midY - 2], [x + s * tipX, y + tipY], [x + s * (midX - 2), y + midY + 6], [x + s * 3, y + 4]], s < 0 ? f.wing : f.body);
      b.poly([[x + s * midX, y + midY - 1], [x + s * tipX, y + tipY], [x + s * (midX - 1), y + midY + 6], [x + s * (midX + 1), y + midY + 2]], f.bar);
    }
    b.poly([[x - 2, y + 4], [x + 2, y + 4], [x + 5, y + 11], [x - 5, y + 11]], f.dim).rect(x - 5, y + 10, 10, 2, f.bar);
    lit(x, y, 4.6, 7, f.dim, f.body, f.wing);
    b.rect(x - 2, y + 4, 4, 2, 0xfffaf0);
    lit(x, y - 8, 3.4, 3.4, f.dim, f.head, f.head);
    b.rect(x - 3, y - 6, 6, 2, f.green);
    return b.outline(INK);
  }
  b.poly([[x - 3, y + 2], [x + 3, y + 2], [x + 4, y + 10], [x - 4, y + 10]], f.bar);
  b.rect(x - 5, y + 6, 2, 5, 0xff8a80).rect(x + 3, y + 6, 2, 5, 0xc45a62).rect(x - 7, y + 10, 4, 1, 0xff8a80).rect(x + 3, y + 10, 4, 1, 0xc45a62);
  if (mood === 'shock') b.poly([[x - 7, y - 5], [x - 15, y - 9], [x - 13, y + 2], [x - 6, y + 4]], f.wing).poly([[x + 7, y - 5], [x + 15, y - 9], [x + 13, y + 2], [x + 6, y + 4]], f.body).line(x - 15, y - 8, x - 13, y + 2, f.bar).line(x + 15, y - 8, x + 13, y + 2, f.bar);
  lit(x, y, 9, 7.5, f.dim, f.body, f.wing);
  // The folded wings meet over the tail, two bars on each.
  for (const s of [-1, 1]) {
    b.poly([[x + s, y - 5], [x + s * 8, y - 3], [x + s * 7, y + 3], [x + s, y + 7]], s < 0 ? f.wing : mixed(f));
    b.line(x + s * 2, y + 1, x + s * 7, y - 2, f.bar).line(x + s * 2, y + 4, x + s * 6, y + 1, f.bar);
  }
  if (mood === 'peck') {
    lit(x + 9, y + 2, 3.6, 3.6, f.dim, f.head, f.head);
    b.rect(x + 7, y - 2, 4, 2, f.green).rect(x + 11, y + 5, 2, 3, 0xf0b48a);
    eye(x + 9, y + 1, false);
  } else {
    const up = mood === 'shock' ? 5 : 0;
    b.rect(x - 3, y - 11 - up, 7, 6 + up, f.green).rect(x - 4, y - 7, 9, 3, f.plum).rect(x - 3, y - 11 - up, 2, 5 + up, f.head);
    lit(x + 0.5, y - 13 - up, 4.4, 4, f.dim, f.head, f.head);
    if (mood === 'shock') {
      eye(x - 4, y - 15 - up, true);
      eye(x + 1, y - 15 - up, true);
      b.rect(x - 1, y - 12 - up, 3, 2, 0xf0b48a);
    } else {
      eye(x + 1, y - 15, false);
      b.rect(x + 5, y - 13, 3, 2, 0xf0b48a);
    }
  }
  return b.outline(INK);
};
const mixed = (f: Feathers): number => mix(f.wing, f.body, 0.5);

/** Five of them at their lunch. 0 1 2 they peck in turns, 3 they have seen you, 4 to 7 they leave. */
const flock = (n: number): Bitmap => {
  const b = new Bitmap(150, 100);
  const at = [[50, 66], [84, 64], [30, 80], [66, 82], [98, 82]] as const;
  at.forEach(([x, ground], i) => {
    const f = i === 1 ? WHITE_BIRD : i === 4 ? BROWN : SLATE;
    const mood: Mood = n < 3 ? ((i * 2 + n) % 3 === 0 ? 'peck' : 'sit') : n === 3 ? 'shock' : (((n - 4 + i) % 4) as 0 | 1 | 2 | 3);
    const p = pigeon(f, mood);
    const flies = n > 3;
    b.blit(p, x - 20 + (flies ? [-6, 5, -14, 0, 14][i]! : 0), ground - (flies ? [46, 52, 30, 44, 34][i]! : 34), !flies && i % 2 === 1);
  });
  return b;
};

/** Without its empty borders, standing on the same pixel as before. */
const plant = (atlas: Atlas, name: string, b: Bitmap, x: number, y: number): void => {
  const t = b.trimmed();
  atlas.add(name, t.bmp, x - t.dx, y - t.dy);
};

export const STREET_THING_PARTS: readonly ((atlas: Atlas) => void)[] = [
  ...[0, 1].map((n) => (atlas: Atlas): void => {
    atlas.add(thingSprite('cone', n), beacon(cone(n)));
    atlas.add(thingSprite('barrier', n), beacon(barrier(n === 1)));
    // What lies flat has its anchor at the near edge as well: the view hides whatever is below it, as a hill would.
    atlas.add(thingSprite('pothole', n), beacon(pothole(n)));
    atlas.add(thingSprite('puddle', n), puddle(n));
  }),
  (atlas) => [0, 1, 2].forEach((n) => atlas.add(thingSprite('bags', n), beacon(bags(n)))),
  ...[0, 1, 2, 3, 4, 5].map((n) => (atlas: Atlas): void => plant(atlas, thingSprite('steam', n), beacon(steam(n)), 38, 148)),
  ramp,
  (atlas) => [0, 1, 2, 3, 4, 5, 6, 7].forEach((n) => plant(atlas, thingSprite('pigeons', n), flock(n), 75, 82)),
];

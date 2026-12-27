import type { Sprite } from '../../art/Atlas.ts';
import { BORE, BREAKER, FRAMES, SAND, SEA, SHOULDER, SWELL, WAVE_W } from '../../art/bay/oceanbeach/Shore.ts';
import { KITE_KINDS, TRAIN } from '../../art/bay/oceanbeach/Life.ts';
import { beachShore, beachWidth } from '../../art/bay/shore/beach.ts';
import { MARGIN } from '../../rendering/Renderer.ts';
import { clamp, lerp, mod, smoothstep } from '../../utils/Math.ts';
import { hash2 } from '../../utils/Random.ts';
import { ebb } from '../Tide.ts';
import { coastBetween } from '../Shore.ts';
import { GREEN, PAPER, PEOPLE, type Place } from './Place.ts';
import { PARALLAX, PPM, type View } from './View.ts';

/**
 * Sea and beach are one plane in true perspective: a depth `q` is 0 at the horizon and 1 at the last dune. Height in the
 * picture and speed of scrolling change evenly in between. Along the beach everything is measured in pixels of the street.
 */
const speed = (q: number): number => lerp(PARALLAX.skyline, PARALLAX.mid, q);
/** Where the swell begins to show, where it breaks, and where the last of it runs out on the sand. */
const OUT = 0.14;
const EDGE = 0.72;
/** Height of the last dune over the ground of the middle layer. */
const DUNE = -12;
/** From here on the water is pale: it belongs to the beach. */
const SHALLOW = 0.4;

/** Waves on their way in, seconds from one to the next, and width of one piece of them. */
const WAVES = 5;
const PERIOD = 6.5;
const PIECE = 660;

/** Sights, in metres. Those behind the houses are moved to the next hollow of the road, where the roofs are low. */
const KITES = 130;
const OYSTERS = 400;
const NEAR_IT = 60;
/** The bird rocks are further out: they come into the picture first and stay longer. */
const ROCKS = -42;
const TRAMS = [['cream', 230], ['green', 590]] as const;

/** One plane, laid out anew for every picture. */
class Plane {
  v!: View;
  /** How much of it there is: it comes and goes with the place. */
  show = 0;
  /** The same for the beach itself and the shallows. Behind a bridge it does not fade in: it begins at a waterline. */
  near = 0;
  /** Column and row of the end of that bridge. No bridge, no waterline. */
  private endX = NaN;
  private endY = 0;
  private readonly stage = new Set<number>();
  private y0 = 0;
  private y1 = 0;
  private x0 = 0;
  private x1 = 0;
  private slip = 0;

  aim(v: View): boolean {
    this.v = v;
    const wide = v.width / PPM;
    this.stage.clear();
    this.stage.add(v.leg.stage);
    // The bridge before it keeps its own water until the first houses are there.
    this.show = v.track.inSight(v.rider, this.stage, wide * 0.32, wide * 0.34 + 3);
    // It leaves by going down behind the woods, never by fading: see `ebb`.
    const out = ebb(v.track, v.rider, wide);
    if (out >= 0) this.show = out < 1 ? 1 : 0;
    const i = v.track.legs.indexOf(v.leg);
    const coast = i > 0 && coastBetween(v.track.legs[i - 1]!.stage, v.leg.stage);
    this.near = coast ? v.track.inSight(v.rider, this.stage, wide + 40, wide * 0.34 + 3) : this.show;
    if (out >= 0) this.near = this.show;
    if (this.near < 0.01 || v.water < 0) return false;
    // The bluff stands on the layer of the street, and moves with it.
    const { street } = v.r.layers;
    this.endX = coast ? street.X(v.leg.x0 * PPM) : NaN;
    this.endY = coast ? street.Y(v.track.ground.y(v.leg.x0) * PPM) : 0;
    const { skyline, mid } = v.r.layers;
    this.y0 = v.water;
    this.y1 = Math.max(v.water + 40, v.Y(DUNE) + v.water - Math.round(v.r.layers.skyline.Y(v.air.ground[0]!) + 1));
    this.x0 = skyline.ix + skyline.shift.x;
    this.x1 = mid.ix + mid.shift.x;
    this.slip = mid.shift.x + MARGIN;
    return true;
  }

  /** First column of the beach in a row of the picture: it runs round the foot of the bluff at the end of the bridge, towards the eye. */
  cut(y: number): number {
    if (Number.isNaN(this.endX)) return -8;
    const down = y - this.endY;
    const out = down < 60 ? 60 + down * 0.9 : beachShore(down) + beachWidth(down);
    return Math.max(-8, Math.round(this.endX - out));
  }

  /** How firmly something stands on the beach at a column: nobody stands in the sea beside the bridge. */
  dry(x: number, y: number): number {
    const from = this.cut(y);
    return from <= -8 ? 1 : smoothstep(from + 16, from + 70, x);
  }

  /** Whether a point is free. Where the park has its lake there is water, not the sand of the beach. */
  free(x: number, y: number): boolean {
    const { lake } = this.v;
    return x < lake.x || y < lake.y;
  }

  /** A band of the sea, right across. */
  sea(y0: number, y1: number): void {
    const { b, width, lake } = this.v;
    const mid = clamp(lake.y, y0, y1);
    if (mid > y0) b.rect(-4, y0, width + 12, mid - y0);
    const to = Math.min(width + 8, lake.x);
    if (y1 > mid && to > -4) b.rect(-4, mid, to + 4, y1 - mid);
  }

  /** A drawing in the sea or on the beach. It goes down behind the far shore of the lake. */
  put(s: Sprite, x: number, y: number, flip = false): void {
    const { b, lake } = this.v;
    const x0 = Math.round(x) - (flip ? s.w - 1 - s.ax : s.ax);
    const y0 = Math.round(y) - s.ay;
    const rows = x0 + s.w <= lake.x ? s.h : Math.min(s.h, lake.y - y0);
    if (rows <= 0) return;
    b.patch(x0, y0, x0 + s.w, y0, x0 + s.w, y0 + rows, x0, y0 + rows, flip ? s.u + s.w : s.u, s.v, flip ? s.u : s.u + s.w, s.v + rows);
  }

  /** A band of the beach or the shallows, from the waterline to the right edge of the picture, or to the lake of the park. */
  band(y0: number, y1: number): void {
    const { b, width, lake } = this.v;
    if (y0 < lake.y && y1 > lake.y) {
      this.band(y0, lake.y);
      this.band(lake.y, y1);
      return;
    }
    const to = y0 < lake.y ? width + 8 : Math.min(width + 8, lake.x);
    if (to <= -8) return;
    if (this.cut(y0) <= -8 && this.cut(y1) <= -8) {
      b.rect(-8, y0, to + 8, y1 - y0);
      return;
    }
    for (let y = y0; y < y1; y += 2) {
      const x = this.cut(y);
      if (x < to) b.rect(x, y, to - x, Math.min(2, y1 - y));
    }
  }

  row(q: number): number {
    return Math.round(lerp(this.y0, this.y1, q));
  }

  left(q: number): number {
    return lerp(this.x0, this.x1, q);
  }

  col(q: number, x: number): number {
    return Math.round(x * speed(q) - this.left(q) + this.slip);
  }

  /** A pixel of the street that is this many metres into the place. */
  metre(m: number): number {
    return (this.v.leg.x0 + m) * PPM;
  }

  /** Calls back for things that lie `step` street pixels apart along one line. */
  along(q: number, step: number, reach: number, salt: number, fn: (px: number, h: number, x: number) => void, drift = 0): void {
    const p = speed(q);
    const from = this.left(q) - drift * p;
    for (let k = Math.floor((from - reach) / p / step); k * step * p < from + this.v.width + reach; k++) {
      const h = hash2(k, this.v.seed ^ salt);
      const x = (k + 0.15 + (h % 700) / 1000) * step + drift;
      fn(this.col(q, x), h, x);
    }
  }

  /** One line of water from edge to edge, in pieces that get wider as they come closer. */
  line(name: string, q: number, shift: number, y = this.row(q)): void {
    const { b, lake } = this.v;
    const s = this.v.s(name);
    const top = y - s.ay;
    const rows = clamp(lake.y - top, 0, s.h);
    const p = speed(q);
    const from = this.left(q);
    for (let k = Math.floor((from / p - shift) / PIECE); (k * PIECE + shift) * p < from + this.v.width + 8; k++) {
      const x = this.col(q, k * PIECE + shift);
      const w = this.col(q, (k + 1) * PIECE + shift) - x;
      const from_ = q > SHALLOW ? this.cut(y) : -8;
      const a = Math.max(x, from_);
      const cut = (z: number, v0: number, v1: number): void => {
        if (z > a && v1 > v0) b.patch(a, top + v0, z, top + v0, z, top + v1, a, top + v1, s.u + ((a - x) / w) * s.w, s.v + v0, s.u + ((z - x) / w) * s.w, s.v + v1);
      };
      cut(x + w, 0, rows);
      cut(Math.min(x + w, lake.x), rows, s.h);
    }
  }
}

const plane = new Plane();

/** Deep water, green water, and the pale stripe over the sand bars. */
const WATER = [[0, 0x6f9fb6, 0.6], [0.05, 0x5089a6, 0.6], [0.13, 0x3f7c98, 0.62], [0.26, SEA.low, 0.62], [0.42, 0x458a9a, 0.68], [0.56, 0x68a5a8, 0.78], [0.66, 0x8fbcbf, 0.9]] as const;

const sea = (v: View): void => {
  if (!plane.aim(v)) return;
  const { b, time } = v;
  const { show, near } = plane;
  b.pen().above();
  WATER.forEach(([q, c, a], i) => {
    const y = plane.row(q);
    const to = plane.row(i + 1 < WATER.length ? WATER[i + 1]![0] : EDGE) + 1;
    if (q > SHALLOW) {
      b.ink(c, a * near);
      plane.band(y, to);
    } else {
      b.ink(c, a * show);
      plane.sea(y, to);
    }
  });
  // The beach: wet, damp, dry.
  const beach = [[EDGE - 0.02, SAND.wet], [EDGE + 0.09, SAND.damp], [EDGE + 0.15, SAND.dry]] as const;
  beach.forEach(([q, c], i) => {
    b.ink(c, near);
    plane.band(plane.row(q), i < 2 ? plane.row(beach[i + 1]![0]) : v.r.viewH + 8);
  });

  // A freighter, and glints on the far water.
  plane.along(0.015, 9000, 60, 0x5f1, (px) => {
    b.pen().above().fog(0.42).alpha(show);
    plane.put(v.s('ob-freighter'), px, plane.row(0.02) + 1);
    v.hear('foghorn', v.left + px, 23, 33);
  }, time * 14);
  for (const [j, q] of [0.05, 0.09, 0.13, 0.19, 0.25].entries()) {
    plane.along(q, 600 - j * 45, 30, 0x71 + j, (px, h) => {
      if (plane.free(px + 15 + j * 3, plane.row(q) + 3)) b.pen().above().ink(j < 2 ? 0xc9e0e4 : SEA.green, 0.55 * show).rect(px, plane.row(q) + (h % 3), 6 + j * 3 + (h % 9), 1);
    }, time * (6 + j));
  }

  // The rocks stand where the swell is still blue; waves behind them come first.
  waves(v, OUT, 0.36);
  rocks(v);
  for (const q of [0.31, 0.35]) {
    plane.along(q, 520, 16, Math.round(q * 777), (px, h) => {
      if (h % 5 > 2) return;
      b.pen().above().fog(0.06).alpha(show);
      plane.put(v.s(`ob-sit-${(h >>> 5) & 1}`), px, plane.row(q) + Math.round(Math.sin(time * 1.1 + h) * 1.2), (h & 64) > 0);
    });
  }
  waves(v, 0.36, EDGE - 0.06);
  for (const [i, q] of [0.6, 0.645, 0.68].entries()) {
    b.pen().above().alpha(0.8 * near);
    plane.line(`ob-lace-${(i + Math.floor(time * 0.8)) % FRAMES}`, q, i * 190 + time * (i - 1) * 9);
  }
  shore(v);
  b.pen();
};

/** All waves between two depths, the furthest first. */
const waves = (v: View, from: number, to: number): void => {
  const { b, time } = v;
  const beat = time / PERIOD;
  // The newest wave is the furthest out.
  for (let wave = Math.floor(beat); wave > beat - WAVES; wave--) {
    const u = (beat - wave) / WAVES;
    const q = lerp(OUT, EDGE - 0.07, u);
    if (q < from || q >= to) continue;
    const shift = hash2(wave, 77) % PIECE;
    const f = mod(Math.floor(time * 5) + wave, FRAMES);
    const y = plane.row(q);
    b.pen().above().fog(0.14 * (1 - u)).alpha((q > SHALLOW ? plane.near : plane.show) * smoothstep(0, 0.08, u) * (1 - smoothstep(0.95, 1, u)));
    if (u < 0.42) {
      plane.line(`ob-swell-${Math.min(SWELL.length - 1, Math.floor((u / 0.42) * SWELL.length))}`, q, shift, y);
    } else if (u < 0.76) {
      const k = Math.min(BREAKER.length - 1, Math.floor(((u - 0.42) / 0.3) * BREAKER.length));
      plane.line(`ob-breaker-${k}-${f}`, q, shift, y);
      if (k > 0) rider(v, wave, q, shift, y - (BREAKER[k]! >> 1) + 1, (u - 0.52) / 0.24);
    } else {
      // Behind the white water its foam lies on the sea, drawn out into lace.
      const back = q - 0.022;
      plane.line(`ob-lace-${mod(wave, FRAMES)}`, back, shift + time * 5, plane.row(back));
      plane.line(`ob-bore-${Math.min(BORE.length - 1, Math.floor(((u - 0.76) / 0.24) * BORE.length))}-${f}`, q, shift, y);
    }
  }
};

/** Somebody on the green shoulder of every second wave, away from the white water, until it closes. One shoulder in three is taken. */
const rider = (v: View, wave: number, q: number, shift: number, y: number, t: number): void => {
  // They come up out of the foam and go down in it, and are never seen through.
  const up = smoothstep(0, 0.14, t) * (1 - smoothstep(0.84, 0.97, t));
  if (mod(wave, 2) || up < 0.01) return;
  const { b } = v;
  const p = speed(q);
  const along = ((SHOULDER - 26 + t * 44) / WAVE_W) * PIECE + shift;
  const from = plane.left(q) - 20;
  for (let k = Math.floor((from / p - along) / PIECE); (k * PIECE + along) * p < from + v.width + 40; k++) {
    if (hash2(k, wave) % 3) continue;
    const px = plane.col(q, k * PIECE + along);
    if (!plane.free(px + 12, y)) continue;
    b.pen().above().ink(SEA.foam, plane.show).rect(px - 17, y - 1, 11, 1);
    b.rect(px - 14, y, 9, 1);
    const s = v.s(v.frame('ob-ride', 2, 2));
    const rows = Math.round(s.h * up);
    b.pen().above().fog(0.04).alpha(plane.show).part(s, px - s.ax, y + s.h - s.ay - rows, 0, 0, s.w, rows);
  }
};

/** The last thin water runs up the sand and back, and small birds run in front of it. */
const shore = (v: View): void => {
  const { b, time } = v;
  const show = plane.near;
  const reach = (t: number): number => EDGE + 0.028 * Math.sin(t * 0.62) + 0.012 * Math.sin(t * 0.37 + 1);
  const q = reach(time);
  const y = plane.row(q);
  b.pen().above().ink(0x8fbcbf, show);
  plane.band(plane.row(EDGE - 0.05), Math.max(plane.row(EDGE - 0.05), y - 6));
  b.pen().above().alpha(show);
  plane.line(`ob-wash-${Math.floor(time * 1.5) % FRAMES}`, q, 40, y);
  const out = reach(time + 0.2) > q;
  plane.along(EDGE + 0.05, 900, 60, 0x91be, (px, h) => {
    const dry = plane.dry(px, y);
    if (dry < 0.01) return;
    for (let i = 0; i < 4 + (h % 3); i++) {
      const at = plane.row(reach(time - 0.18 * i) + 0.045) + (i % 2) * 2;
      b.pen().above().alpha(show * dry);
      plane.put(v.s(`ob-piper-${(Math.floor(time * 9) + i) & 1}`), px + i * 10 + ((h >>> i) & 3) + Math.round(Math.sin(time * 0.62 + 1) * 14), at, !out);
    }
  });
  // Few people on a lot of sand.
  plane.along(EDGE + 0.12, 820, 20, 0x3a1, (px, h) => {
    const dry = plane.dry(px, y);
    if (h % 7 > 4 || dry < 0.01) return;
    b.pen().above().fog(0.05).alpha(show * dry);
    plane.put(v.s('ob-far-0'), px, plane.row(EDGE + 0.12), (h & 32) > 0);
    if (h % 7 < 3) plane.put(v.s('ob-far-2'), px + 26 + Math.round(Math.sin(time * 0.8 + h) * 9), plane.row(EDGE + 0.12) - Math.round(Math.abs(Math.sin(time * 7 + h)) * 1.4) + 1, Math.cos(time * 0.8 + h) < 0);
  });
  plane.along(EDGE + 0.18, 1300, 30, 0xd21f, (px) => {
    b.pen().above().alpha(show * plane.dry(px, y));
    plane.put(v.s('ob-drift'), px, plane.row(EDGE + 0.18));
  });
  b.pen().above().alpha(show);
  const s = v.s('ob-ridge');
  for (let k = Math.floor((plane.left(1) - 8) / s.w); k * s.w < plane.left(1) + v.width + 8; k++) {
    // The first dune lies behind the bluff.
    const x = v.X(k * s.w);
    const top = plane.row(1) + 14 - s.ay;
    const from = Math.max(x, plane.cut(y) <= -8 ? -8 : plane.cut(y) + beachWidth(0) + 40);
    const to = plane.free(x + s.w, top + s.h) ? x + s.w : Math.min(x + s.w, v.lake.x);
    if (from < to) b.part(s, from, top, from - x, 0, to - from, s.h);
  }
  if (v.left / PPM < v.leg.x0) {
    underBridge(v, plane.row(1) + 24);
    waterline(v);
  }
};

/** Where the bridge comes ashore one looks under it, down on the sand at the foot of its wall, where the wind has left its ripples. */
const underBridge = (v: View, top: number): void => {
  const { b } = v;
  const show = plane.near;
  const low = v.r.viewH + 8;
  for (let i = 0; i < 4; i++) {
    const y = top + 16 + i * 34;
    b.pen().above().ink(SAND.dark, 0.13 * show * (i + 1));
    if (y < low) plane.band(y, i < 3 ? Math.min(low, y + 34) : low);
  }
  for (let j = 0, y = top; y < low; j++, y += 6 + j) {
    const step = 46 + j * 7;
    for (let k = Math.floor((v.left - 60) / step); k * step < v.left + v.width; k++) {
      const h = hash2(k, v.seed ^ (0x5a1 + j));
      if (h % 5 === 0) continue;
      const w = 12 + (h % 17) + j * 2;
      const x = v.X(k * step + ((h >>> 5) % 23));
      if (x < plane.cut(y) + 14 || !plane.free(x + w + 3, y + 5)) continue;
      b.pen().above().ink(SAND.light, 0.6 * show).rect(x, y + ((h >>> 9) % 4), w, 1);
      b.ink(SAND.dark, 0.5 * show).rect(x + 3, y + ((h >>> 9) % 4) + 1, w, 1);
    }
  }
};

/** The sea runs up the beach beside the bridge and back again. The wet sand it leaves is darker, its foam white. */
const waterline = (v: View): void => {
  const { b, time } = v;
  const show = plane.near;
  const low = v.r.viewH + 8;
  for (let y = plane.row(EDGE - 0.05); y < low; y += 2) {
    const x = plane.cut(y);
    if (x <= -8 || x > v.width + 20) continue;
    const swell = Math.sin(time * 0.62 + y / 41);
    const run = Math.round(6 + 5 * swell + 2 * Math.sin(y / 9 + time * 0.8));
    b.pen().above().ink(SAND.wet, 0.8 * show).rect(x, y, 22, 2);
    b.ink(SAND.damp, 0.6 * show).rect(x + 22, y, 9, 2);
    b.ink(0x8fbcbf, 0.85 * show).rect(x - 16, y, 16 + run, 2);
    b.ink(0x68a5a8, 0.5 * show).rect(x - 34 - Math.round(4 * Math.sin(y / 13)), y, 20, 2);
    b.ink(SEA.foam, 0.95 * show).rect(x + run, y, 2 + Math.round(1.5 + 1.5 * Math.sin(y / 7 + time)), 2);
    // A second line of foam, already dissolving.
    if (Math.sin(y / 5 + time * 0.5) > -0.2) b.ink(SEA.foam, 0.6 * show).rect(x - 12 + Math.round(3 * Math.sin(y / 17 - time * 0.4)), y, 4, 2);
  }
};

/** Metre of the lowest road within reach of another one, once the road has been laid that far. It is looked up once per ride. */
const hollows = new Map<string, number>();
const hollow = (v: View, metre: number): number => {
  const key = `${v.seed} ${v.leg.x0} ${metre}`;
  const known = hollows.get(key);
  if (known !== undefined) return known;
  const g = v.track.ground;
  if (g.x1 < v.leg.x0 + metre + NEAR_IT) return NaN;
  let best = metre;
  for (let m = metre - NEAR_IT; m <= metre + NEAR_IT; m += 3) if (g.y(v.leg.x0 + m) < g.y(v.leg.x0 + best)) best = m;
  if (hollows.size > 20) hollows.clear();
  // Seen best when it stands a little ahead of the deepest point.
  hollows.set(key, best + 10);
  return best + 10;
};

const rocks = (v: View): void => {
  const m = hollow(v, OYSTERS);
  if (Number.isNaN(m)) return;
  const x = plane.col(0.34, plane.metre(m + ROCKS));
  if (x < -90 || x > v.width + 90) return;
  const y = plane.row(0.36);
  v.b.pen().above().fog(0.12).alpha(plane.show);
  plane.put(v.s(v.frame('ob-rocks', 2, 1.6)), x, y);
  const here = v.left + x;
  v.hear('sealion', here, 3, 31);
  v.hear('gulls', here, 7, 32);
  for (let i = 0; i < 4; i++) {
    const t = v.time * (0.5 + i * 0.07) + i * 1.7;
    v.b.pen().above().fog(0.1).alpha(plane.show).sprite(v.s(v.frame('ob-gull', 2, 4, i)), x + Math.sin(t) * (34 + i * 9), y - 56 - i * 7 - Math.sin(t * 1.9) * 6, Math.cos(t) < 0);
  }
};

const sights = (v: View): void => {
  if (!plane.aim(v)) return;
  const { b, time } = v;
  const m = hollow(v, OYSTERS);
  if (!Number.isNaN(m)) {
    v.sights([['ob-oysters', m]], 160, (name, x) => {
      const y = plane.row(0.84);
      b.pen().above().fog(v.fog * 0.45).alpha(plane.show).sprite(v.s(name), v.X(x), y);
      b.sprite(v.s(v.frame('ob-spray', 2, 1.6)), v.X(x), y);
    });
  }
  v.sights([[0, KITES]], 260, (_, x) => kites(v, v.X(x), time));
  b.pen();
};

/** Four big ones side by side and a string of small ones, all tied to somebody on the sand. */
const kites = (v: View, x: number, time: number): void => {
  const { b } = v;
  const sky = v.water;
  const hand = plane.row(0.86);
  for (let k = 0; k < KITE_KINDS; k++) {
    const kx = x + k * 52 - 60 + Math.round(Math.sin(time * 0.6 + k * 2.1) * 4);
    const ky = sky - [44, 66, 38, 58][k]! + Math.round(Math.sin(time * 0.9 + k * 1.7) * 3);
    const hx = kx - 46;
    b.pen().above().ink(0xf4f0ee, 0.5 * plane.show).line(hx, hand, hx + 28, lerp(hand, ky, 0.52), 1);
    b.line(hx + 28, lerp(hand, ky, 0.52), kx, ky, 1);
    b.pen().above().fog(0.1).alpha(plane.show);
    // The tail follows with a delay.
    for (let i = 1; i < 5; i++) b.ink(i % 2 ? 0xf3b93f : 0xe8715a, plane.show).rect(kx - 2 - i * 4, ky + 12 + i * 2 + Math.round(Math.sin(time * 3 - i * 0.9 + k) * 2), 3, 2);
    b.ink(0xffffff, plane.show).sprite(v.s(`ob-kite-${k}`), kx, ky);
    b.sprite(v.s('ob-far-1'), hx - 6, hand + 11);
  }
  if (v.calm) return;
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    const sway = Math.sin(time * 0.8 - u * 2.4) * 5 * u;
    b.pen().above().fog(0.12).alpha(plane.show).sprite(v.s(`ob-train-${i % TRAIN}`), x - 118 + u * 62 + sway, sky + 4 - u * 92 + u * u * 14);
  }
};

/** The fog waits outside until the afternoon. */
const fogBank = (v: View): void => {
  v.b.pen().above().fog(0.25).alpha(0.9);
  v.each(470, 420, (x, h, k) => v.put(`ob-bank-${k & 1}`, x + (h % 60) + Math.round(Math.sin(v.time * 0.03) * 24), 0));
};

/** The line ends here: one car comes, one goes. Both are slower than Sammy. */
const trams = (v: View): void => {
  v.sights(TRAMS, 1500, (coat, x) => v.tram(coat, x, coat === 'cream' ? 60 : -60));
};

/** Ocean Beach: rows of pastel houses, sand on the road, and the Pacific. */
export const OCEAN_BEACH: Place = {
  dressing: {
    lamp: 'lamp-cobra', lampEvery: 28, trees: [], treeChance: 0,
    props: [['bike-rack', 2], ['bench', 3]],
    propChance: 0.3, people: [...PEOPLE, ['ped-ob-0', 5], ['ped-ob-1', 5], ['ob-dog', 3], ['jogger-1', 2]], crowd: 0.34,
    parked: [['ride-woody', 3], ['ride-pickup', 2], ['bike-parked', 2], ['scooter', 1]], parkedChance: 0.2,
    critters: [['gull', 5], ['dog', 2]],
    overhead: 'none',
    drift: 0, driftColors: [0xf0dcb0], street: 'JUDAH ST', deck: [0xb56b5c, 0x9a5850],
  },
  hour: {
    name: 'MORNING',
    sky: [0x4a9ed6, 0x70b8df, 0xa2d4e6, 0xd6ecea, 0xfcf2d8],
    light: [1.07, 1.04, 0.99], lift: [0.01, 0.015, 0.03], haze: 0xcbe3e8, fog: [0.5, 0.36, 0.17, 0.03],
    sun: [0.69, 0.42, 13, 0.5], sunColor: 0xfffbe6, halo: 0xfff3cf, moon: [0.2, 0.2, 8, 0], stars: 0,
    windows: 0.03, neon: 0.2, lamps: 0, water: 0x4d7ea0, glint: 0xffffff, sparkle: 0.6,
    cloud: [1.02, 1.01, 1.0], clouds: 0.7, hero: [1.05, 1.03, 1.0], rim: [0.03, 0.03, 0.02], night: 0, ground: [100, 18, 8],
  },
  line: 0xe0a52e, arrival: 'MORNING',
  weather: { clear: 6, fog: 4, wind: 2 },
  strewn: { leaves: 0.05, scraps: 0.02, leaf: GREEN, scrap: PAPER },
  water: 'sea',
  cars: ['ride-camper-b', 'ride-bug-b', 'ride-convertible'],
  scenery: { sky: fogBank, back: sea, mid: sights, road: trams },
};

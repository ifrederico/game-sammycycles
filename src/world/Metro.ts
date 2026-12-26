import type { Atlas, Sprite } from '../art/Atlas.ts';
import { PPM } from '../game/GameConfig.ts';
import type { Layer, Renderer } from '../rendering/Renderer.ts';
import { clamp } from '../utils/Math.ts';
import { hash2 } from '../utils/Random.ts';
import type { Feature, Track } from './Track.ts';

/** Everything below in pixels. The brick under the pavement ends about here. */
const CEILING = 31;
const HEIGHT = 54;
/** Length of a plain car in the drawing; what follows is the driver's cab. */
const CAR = 152;
/** Columns stand on multiples of this; lamps and name tablets hang halfway between two of them. */
const BAY = 64;
const EARTH = 0x10172c;

interface Train {
  on: boolean;
  /** Nose of the train, metres. */
  x: number;
  v: number;
  cars: number;
  /** Which stretch of tunnel it is running in: where that starts. */
  tunnel: number;
}

/** The trains under the street: past the windows below the flat blocks, and beside Sammy down in the station. */
export class Metro {
  private readonly atlas: Atlas;
  private readonly trains: Train[] = Array.from({ length: 3 }, () => ({ on: false, x: 0, v: 0, cars: 2, tunnel: 0 }));
  /** Tunnels up to here have had their train, or gone without. */
  private seen = -1e9;
  private lastX = 0;
  /** A train is coming: 1 right beside Sammy, less from under the pavement. */
  onTrain: (near: number) => void = () => {};

  constructor(atlas: Atlas) {
    this.atlas = atlas;
  }

  reset(): void {
    for (const t of this.trains) t.on = false;
    this.seen = -1e9;
    this.lastX = 0;
  }

  update(track: Track, x: number, dt: number): void {
    const speed = clamp((x - this.lastX) / Math.max(dt, 1e-3), 10, 34);
    this.lastX = x;
    for (const f of track.features) {
      if ((f.kind !== 'metro' && f.kind !== 'subway') || f.x0 <= this.seen || x < f.x0 - 9) continue;
      this.seen = f.x0;
      const beside = f.kind === 'subway';
      if (!beside && hash2(f.seed, 11) % 100 > 78) continue;
      const t = this.trains.find((a) => !a.on);
      if (!t) continue;
      t.on = true;
      t.tunnel = f.x0;
      t.cars = beside ? 3 : 1 + (hash2(f.seed, 5) % 2);
      // Fast enough to win, slow enough to race for a while: its nose draws level a third of the way in.
      t.v = speed * 1.5 + 4;
      const meet = f.x0 + (f.x1 - f.x0) * 0.27;
      t.x = meet - t.v * ((meet - x) / speed);
      this.onTrain(beside ? 1 : 0.4);
    }
    for (const t of this.trains) {
      if (!t.on) continue;
      t.x += t.v * dt;
      if (t.x - 60 - t.cars * 13 > t.tunnel + 160) t.on = false;
    }
  }

  private s(name: string): Sprite | null {
    return this.atlas.has(name) ? this.atlas.get(name) : null;
  }

  /** The train of one tunnel, seen only between two world pixels, its roof on screen row `row`. */
  drawTrain(r: Renderer, l: Layer, tunnel: number, from: number, to: number, row: number, shade: number): void {
    const s = this.s('subway-train');
    if (!s) return;
    const b = r.batch;
    const lo = Math.max(from, l.ix - 4);
    const hi = Math.min(to, l.ix + r.viewW + 4);
    for (const t of this.trains) {
      if (!t.on || t.tunnel !== tunnel) continue;
      const nose = Math.round(t.x * PPM);
      const sway = Math.floor(t.x / 7) % 5 === 0 ? 1 : 0;
      b.pen().ink(shade).glow(0.3);
      for (let i = 0; i <= t.cars; i++) {
        const w = i === 0 ? s.w : CAR;
        const x0 = i === 0 ? nose - s.w : nose - s.w - i * (CAR + 2);
        const a = Math.max(lo, x0);
        const z = Math.min(hi, x0 + w);
        if (z > a) b.part(s, l.X(a), row + (i & 1 ? 0 : sway), a - x0, 0, z - a, s.h);
      }
      // What its headlights find.
      if (nose > lo && nose < hi) {
        const reach = Math.min(74, hi - nose);
        b.pen().ink(0xffe9b0, 0.16).add(1).glow(1);
        const x = l.X(nose - 3);
        b.quad(x, row + 32, x + reach, row + 20, x + reach, row + 46, x, row + 37);
      }
    }
    b.pen();
  }

  /** Cutaway tunnels below the level blocks. */
  draw(r: Renderer, track: Track, time: number): void {
    const l = r.layers.street;
    for (const f of track.features) {
      if (f.kind === 'metro' && f.x1 * PPM > l.ix - 30 && f.x0 * PPM < l.ix + r.viewW + 30) this.tunnel(r, l, f, time);
    }
    r.batch.pen();
  }

  private tunnel(r: Renderer, l: Layer, f: Feature, time: number): void {
    const top = l.Y(Math.round(f.y0 * PPM)) + CEILING;
    if (top > r.viewH + 2) return;
    const b = r.batch;
    const x0 = Math.round(f.x0 * PPM);
    const x1 = Math.round(f.x1 * PPM);
    const lo = Math.max(x0, l.ix - 4);
    const hi = Math.min(x1, l.ix + r.viewW + 4);
    if (hi <= lo) return;
    const w = hi - lo;
    b.pen().ink(0x1a2340).glow(0.4).rect(l.X(lo), top, w, HEIGHT);

    // The far wall: tiles where there is a station, bare ribs and cables where there is none.
    const wall = f.data >= 0 ? this.s('subway-wall') : null;
    if (wall) {
      b.pen().ink(0x7e88ab).glow(0.32);
      for (let x = Math.floor(lo / wall.w) * wall.w; x < hi; x += wall.w) {
        const a = Math.max(x, lo);
        const z = Math.min(x + wall.w, hi);
        b.part(wall, l.X(a), top + HEIGHT - wall.h, a - x, 0, z - a, wall.h);
      }
      const sign = f.data > 0 ? this.s(`subway-sign-${f.data - 1}`) : null;
      if (sign) {
        b.pen().ink(0xc9d0e6).glow(0.45);
        for (let x = Math.floor(lo / (BAY * 3)) * BAY * 3 + BAY * 1.5; x < hi + 30; x += BAY * 3) if (x > x0 + 40 && x < x1 - 40) b.sprite(sign, l.X(x), top + 13);
      }
    } else {
      b.pen().ink(0x232e50).glow(0.4);
      for (let x = Math.ceil(lo / 26) * 26; x < hi; x += 26) b.rect(l.X(x), top + 2, 3, HEIGHT);
      b.ink(0x33406a);
      for (const y of [13, 17]) b.rect(l.X(lo), top + y, w, 1);
      // Somebody was here.
      for (let k = Math.floor((lo - 40) / (BAY * 2)); k * BAY * 2 < hi + 40; k++) {
        const h = hash2(k, f.seed ^ 0x77);
        // Halfway between two columns, in the light of a lamp: behind a column a face would peep out on both sides.
        const x = k * BAY * 2 + BAY * 1.5;
        // Three further every time, so the same one never comes twice in a row.
        const tag = this.s(`graffiti-${(((k * 3 + f.seed) % 8) + 8) % 8}`);
        if (tag && tag.w < BAY - 6 && h % 5 < 3 && x > x0 + 50 && x < x1 - 50) b.pen().ink(0xa9b2d2).glow(0.32).sprite(tag, l.X(x), top + HEIGHT - 12);
      }
    }

    // Lamps along the ceiling, one of them always about to give up.
    const lamp = this.s('subway-light');
    for (let k = Math.floor((lo - 20) / BAY); k * BAY < hi + 20; k++) {
      const x = k * BAY + BAY / 2;
      if (x < x0 + 24 || x > x1 - 24) continue;
      const on = hash2(k, 3) % 5 === 1 && hash2(Math.floor(time * 9), k) % 7 === 0 ? 0.3 : 1;
      if (lamp) b.pen().ink(on < 1 ? 0x8a93b0 : 0xffffff).glow(0.5).sprite(lamp, l.X(x), top + 1);
      b.pen().ink(0xcfe0ff, 0.09 * on).add(1).glow(1);
      b.quad(l.X(x) - 7, top + 5, l.X(x) + 7, top + 5, l.X(x) + 21, top + HEIGHT, l.X(x) - 21, top + HEIGHT);
    }

    this.drawTrain(r, l, f.x0, x0, x1, top + HEIGHT - 47, 0xb4bcd6);

    // Rails, the columns between the tracks, the beam that carries the street.
    const rail = this.s('subway-rail');
    if (rail) {
      b.pen().ink(0x8d96b6).glow(0.25);
      for (let x = Math.floor(lo / rail.w) * rail.w; x < hi; x += rail.w) {
        const a = Math.max(x, lo);
        const z = Math.min(x + rail.w, hi);
        b.part(rail, l.X(a), top + HEIGHT - 5, a - x, 0, z - a, rail.h);
      }
    }
    const col = this.s('subway-column');
    if (col) {
      b.pen().ink(0x5d688f).glow(0.3);
      for (let x = Math.ceil((lo - 8) / BAY) * BAY; x < hi + 8; x += BAY) if (x > x0 + 14 && x < x1 - 14) b.sprite(col, l.X(x), top + 1);
    }
    b.pen().ink(0x4a5782).glow(0.3).rect(l.X(lo), top - 2, w, 2);
    b.ink(0x2a3558).rect(l.X(lo), top, w, 1);

    // Both ends disappear into the dark.
    b.pen().glow(0.5);
    for (let i = 0; i < 5; i++) {
      b.ink(EARTH, 0.32);
      const d = 34 - i * 6;
      b.rect(l.X(x0), top - 2, d, HEIGHT + 5);
      b.rect(l.X(x1) - d, top - 2, d, HEIGHT + 5);
    }
  }
}

import type { Atlas, Sprite } from '../art/Atlas.ts';
import { PPM } from '../game/GameConfig.ts';
import type { Atmosphere } from '../rendering/Lighting.ts';
import type { Renderer } from '../rendering/Renderer.ts';
import type { QuadBatch } from '../rendering/QuadBatch.ts';
import { clamp, span } from '../utils/Math.ts';
import { hash2 } from '../utils/Random.ts';
import type { Buildings } from './Buildings.ts';
import type { Plot } from './bay/View.ts';
import { DRESSING, type Dressing } from './Neighborhoods.ts';
import type { Track } from './Track.ts';
import type { Wind } from './Wind.ts';

/** Metres from post to post. */
const SPAN = 9;
/** Pieces of rope between two posts, and the knots at their ends. */
const LINKS = 12;
const KNOTS = LINKS + 1;
/** More than the widest picture shows. */
const MAX = 14;
const GRAVITY = 10;
/** Times per step that every link is pulled back to its length. */
const PULLS = 5;
/** Height in metres over which the slipstream still reaches a rope: they hang high, and hardly weigh anything. */
const REACH = 6;
/** How far a knot has to move before its pixel does. A little more than half keeps it from flickering between two. */
const STICK = 0.7;

const CORD = 0x2b3350;
const IRON = 0x4a5678;
const EDGE = 0x7884a4;
/** Room in metres that a post leaves beside a hole, a loop and everything Sammy can ride on up there. */
const ROOM = 1.2;

class Rope {
  k = NaN;
  /** In the last picture. What nobody sees does not move. */
  seen = false;
  slack = 0;
  readonly x = new Float64Array(KNOTS);
  readonly y = new Float64Array(KNOTS);
  readonly ox = new Float64Array(KNOTS);
  readonly oy = new Float64Array(KNOTS);
  /** What hangs from each knot swings on its own. */
  readonly swing = new Float32Array(KNOTS);
  readonly swingV = new Float32Array(KNOTS);
  /** How far each knot has swung towards us or away: an angle. In the picture the rope just rises and sinks again. */
  readonly roll = new Float32Array(KNOTS);
  readonly rollV = new Float32Array(KNOTS);
  /** World pixel each knot is drawn on. */
  readonly px = new Int32Array(KNOTS);
  readonly py = new Int32Array(KNOTS);
}

/** Strings of lanterns along the street: real ropes that sway in the breeze and swing when Sammy has passed. */
export class Ropes {
  private readonly atlas: Atlas;
  private readonly pool: Rope[] = Array.from({ length: MAX }, () => new Rope());
  private next = 0;
  private seed = 1;

  constructor(atlas: Atlas) {
    this.atlas = atlas;
  }

  /** Stretches in front of a big sight, where nothing hangs. */
  plots: readonly Plot[] = [];

  reset(seed: number): void {
    this.seed = seed;
    this.next = 0;
    for (const r of this.pool) {
      r.k = NaN;
      r.seen = false;
    }
  }

  private dressing(track: Track, k: number): Dressing {
    return DRESSING[track.legAt(k * SPAN).stage]!;
  }

  private hung(track: Track, k: number): boolean {
    const d = this.dressing(track, k);
    return d.overhead === 'lanterns' && this.dressing(track, k + 1) === d && hash2(k, this.seed) % 5 !== 0
      && this.firm(track, k * SPAN) && this.firm(track, (k + 1) * SPAN) && !this.plots.some((p) => p.x0 < (k + 1) * SPAN * PPM && p.x1 > k * SPAN * PPM);
  }

  /** Pavement that a post can stand on. */
  private firm(track: Track, x: number): boolean {
    for (const f of track.features) {
      if (x < f.x0 - ROOM || x > f.x1 + ROOM) continue;
      if (f.kind === 'gap' || f.kind === 'loop' || f.kind === 'roof' || f.kind === 'scaffold' || f.kind === 'awning' || f.kind === 'cable') return false;
    }
    return !track.ground.isGap(x);
  }

  private post(track: Track, k: number): number {
    const { ground } = track;
    return (ground.y(k * SPAN - 4) + ground.y(k * SPAN) * 2 + ground.y(k * SPAN + 4)) / 4 + 9.2 + (hash2(k, 5) % 100) / 90;
  }

  private rope(track: Track, k: number): Rope {
    for (const r of this.pool) if (r.k === k) return r;
    // The next one that is not in the picture.
    let r = this.pool[this.next]!;
    for (let i = 0; i < MAX && r.seen; i++) r = this.pool[(this.next = (this.next + 1) % MAX)]!;
    this.next = (this.next + 1) % MAX;
    this.hang(r, k, this.post(track, k), this.post(track, k + 1));
    return r;
  }

  /** Hangs up a rope the way it will come to rest, so that nothing drops into the picture. */
  hang(r: Rope, k: number, y0: number, y1: number): void {
    r.k = k;
    const sag = 1.25;
    let length = 0;
    for (let i = 0; i < KNOTS; i++) {
      const u = i / LINKS;
      r.x[i] = r.ox[i] = (k + u) * SPAN;
      r.y[i] = r.oy[i] = y0 + (y1 - y0) * u - 4 * u * (1 - u) * sag;
      r.swing[i] = r.swingV[i] = r.roll[i] = r.rollV[i] = 0;
      r.px[i] = Math.round(r.x[i]! * PPM);
      r.py[i] = Math.round(r.y[i]! * PPM);
      if (i) length += span(r.x[i]! - r.x[i - 1]!, r.y[i]! - r.y[i - 1]!);
    }
    r.slack = length / LINKS;
  }

  /** `last`: no more steps before the next picture, which will tell again who is seen. */
  step(dt: number, wind: Wind, last: boolean): void {
    for (const r of this.pool) {
      if (!r.seen) continue;
      if (last) r.seen = false;
      this.move(r, dt, wind);
    }
  }

  move(r: Rope, dt: number, wind: Wind): void {
    const { x, y, ox, oy } = r;
    for (let i = 1; i < LINKS; i++) {
      wind.at(x[i]!, y[i]!, REACH);
      const vx = (x[i]! - ox[i]!) / dt;
      const vy = (y[i]! - oy[i]!) / dt;
      const ax = (wind.u - vx) * 1.1;
      const ay = (wind.v * 0.6 - vy) * 1.1 - GRAVITY;
      ox[i] = x[i]!;
      oy[i] = y[i]!;
      x[i]! += clamp(vx + ax * dt, -14, 14) * dt;
      y[i]! += clamp(vy + ay * dt, -14, 14) * dt;
      // What hangs there trails behind its own knot and leans out of the wind.
      const want = clamp((wind.u - vx) * 0.075, -0.75, 0.75);
      r.swingV[i]! += ((want - r.swing[i]!) * 70 - r.swingV[i]! * 2.6) * dt;
      r.swing[i] = clamp(r.swing[i]! + r.swingV[i]! * dt, -0.9, 0.9);
      const pull = r.roll[i - 1]! - 2 * r.roll[i]! + r.roll[i + 1]!;
      r.rollV[i]! += ((wind.u - wind.waft(x[i]!) * 0.5) * 3.6 - r.roll[i]! * 13 - r.rollV[i]! * 1.3 + pull * 90) * dt;
    }
    for (let i = 1; i < LINKS; i++) r.roll[i] = clamp(r.roll[i]! + r.rollV[i]! * dt, -1.2, 1.2);
    for (let n = 0; n < PULLS; n++) {
      for (let i = 0; i < LINKS; i++) {
        const dx = x[i + 1]! - x[i]!;
        const dy = y[i + 1]! - y[i]!;
        const d = span(dx, dy) || 1;
        const off = (d - r.slack) / d;
        const a = i === 0 ? 0 : i === LINKS - 1 ? 1 : 0.5;
        x[i]! += dx * off * a;
        y[i]! += dy * off * a;
        x[i + 1]! -= dx * off * (1 - a);
        y[i + 1]! -= dy * off * (1 - a);
      }
      x[0] = ox[0]!;
      y[0] = oy[0]!;
      x[LINKS] = ox[LINKS]!;
      y[LINKS] = oy[LINKS]!;
    }
    for (let i = 1; i < LINKS; i++) {
      const wx = x[i]! * PPM;
      const chord = y[0]! + ((y[LINKS]! - y[0]!) * i) / LINKS;
      const wy = (y[i]! + (chord - y[i]!) * (1 - Math.cos(r.roll[i]!))) * PPM;
      if (Math.abs(wx - r.px[i]!) > STICK) r.px[i] = Math.round(wx);
      if (Math.abs(wy - r.py[i]!) > STICK) r.py[i] = Math.round(wy);
    }
  }

  /** Hangs a sprite from (x, y) and pushes its rows over, further the lower they are. Whole pixels only. */
  private dangle(b: QuadBatch, s: Sprite, x: number, y: number, swing: number): void {
    const rows = 3;
    for (let v = 0; v < s.h; v += rows) b.part(s, x - s.ax + Math.round(swing * (v + rows / 2) * 0.8), y + v, 0, v, s.w, Math.min(rows, s.h - v));
  }

  draw(r: Renderer, air: Atmosphere, track: Track): void {
    const l = r.layers.street;
    const b = r.batch;
    const k0 = Math.floor(l.ix / (SPAN * PPM)) - 1;
    const k1 = Math.floor((l.ix + r.viewW) / (SPAN * PPM)) + 1;
    for (let k = k0; k <= k1; k++) {
      if (!this.hung(track, k)) continue;
      const rope = this.rope(track, k);
      rope.seen = true;
      let px = l.X(rope.px[0]!);
      let py = l.Y(rope.py[0]!);
      b.pen().ink(CORD);
      for (let i = 1; i < KNOTS; i++) {
        const x = l.X(rope.px[i]!);
        const y = l.Y(rope.py[i]!);
        b.line(px, py, x, y, 1);
        px = x;
        py = y;
      }
      for (let i = 1; i < LINKS; i++) this.lantern(r, air, k, i, l.X(rope.px[i]!), l.Y(rope.py[i]!), rope.swing[i]!);
    }
    b.pen();
  }

  /**
   * What the strings hang from: a bracket where a house is behind the knot, a short mast where that is
   * too low, else a slim post at the back of the pavement. Drawn before the people, who walk in front of it.
   */
  drawPosts(r: Renderer, track: Track, buildings: Buildings): void {
    const l = r.layers.street;
    const b = r.batch;
    const k0 = Math.floor(l.ix / (SPAN * PPM)) - 1;
    const k1 = Math.floor((l.ix + r.viewW) / (SPAN * PPM)) + 1;
    b.pen().fog(0.12);
    for (let k = k0; k <= k1; k++) {
      if (!this.hung(track, k) && !this.hung(track, k - 1)) continue;
      const wx = k * SPAN * PPM;
      const wy = Math.round(this.post(track, k) * PPM);
      const x = l.X(wx);
      const y = l.Y(wy);
      const roof = buildings.roofAt(wx);
      if (roof >= wy + 4) {
        // A small plate with a hook, its shadow on the wall below.
        b.ink(IRON).rect(x - 2, y - 5, 4, 4);
        b.ink(EDGE).rect(x - 2, y - 5, 4, 1);
        b.ink(CORD).rect(x - 2, y - 1, 4, 1);
        b.rect(x - 1, y - 3, 2, 4);
        continue;
      }
      const foot = roof <= wy + 4 ? l.Y(roof) + 2 : l.Y(Math.round(track.ground.y(k * SPAN) * PPM)) - 13;
      b.ink(CORD).rect(x - 1, y - 3, 3, foot - y + 3);
      b.ink(IRON).rect(x - 1, y - 3, 1, foot - y + 3);
      b.ink(CORD).rect(x - 2, foot - 5, 5, 5);
      b.ink(IRON).rect(x - 2, foot - 5, 5, 1);
      b.ink(EDGE).rect(x - 2, y - 5, 5, 2);
    }
    b.pen();
  }

  private lantern(r: Renderer, air: Atmosphere, k: number, i: number, x: number, y: number, swing: number): void {
    if (i % 3 !== 1) return;
    const b = r.batch;
    const s = this.atlas.get((i + k) % 4 === 0 ? 'ct-lantern-gold-1' : 'ct-lantern-red-1');
    if (air.lamps > 0.05) {
      b.pen().ink(0xf04444, 0.16 * air.lamps).add(1).glow(1);
      b.sprite(this.atlas.get('halo-lantern'), x + Math.round(swing * 5), y + 6);
      r.lights.round(x + swing * 5, y + 6, 30, 0xf04a3c, 0.4 * air.lamps);
    }
    b.pen();
    this.dangle(b, s, x, y, swing);
  }
}

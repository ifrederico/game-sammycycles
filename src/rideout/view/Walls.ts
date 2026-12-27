import { clamp } from '../../utils/Math.ts';
import { PAVEMENT } from '../Contract.ts';
import { SIGHT } from './Lens.ts';
import { between, shade, type Stage } from './Stage.ts';

/** Slices one side of the street may have. */
const MOST = 900;
/** Metres of a house that show across a street. */
const FLANK = 22;

/** Upright slices of the houses on one side, from near to far. Each is one column of the picture wide, so that no drawing ever bends or swims. */
export class Walls {
  /** Slices in use, and the metre each of them begins at. */
  n = 0;
  readonly z = new Float32Array(MOST);
  private readonly side: 0 | 1;
  private readonly x0 = new Int16Array(MOST);
  private readonly x1 = new Int16Array(MOST);
  private readonly top = new Int16Array(MOST);
  private readonly foot = new Int16Array(MOST);
  /** Along the drawing, 0..1. */
  private readonly u0 = new Float32Array(MOST);
  private readonly u1 = new Float32Array(MOST);
  private readonly house = new Int16Array(MOST);
  /** 1 = the end of a house, seen across a street. */
  private readonly end = new Uint8Array(MOST);
  /** First house that is still ahead. */
  at = 0;
  /** Slices that are not painted yet: from far to near, each one once. */
  private left = 0;

  constructor(side: 0 | 1) {
    this.side = side;
  }

  reset(): void {
    this.at = 0;
  }

  /** Where the next slice begins. */
  get far(): number {
    return this.left > 0 ? this.z[this.left - 1]! : -1e9;
  }

  /** Paints it. */
  next(s: Stage): void {
    this.draw(s, --this.left);
  }

  /** Cuts the houses into slices. */
  slice(s: Stage): void {
    const { lens } = s;
    const right = this.side === 1;
    const houses = s.layout.houses[this.side];
    this.n = 0;
    while (this.at < houses.length - 1 && houses[this.at]!.z1 < lens.z + 1) this.at++;
    while (this.at > 0 && houses[this.at]!.z0 > lens.z + 1) this.at--;
    for (let i = this.at; i < houses.length && this.n < MOST - 2; i++) {
      const h = houses[i]!;
      if (s.solid(h.z0 - lens.z) <= 0) break;
      // Where the street gets wider or narrower the houses go along with it, or there would be a gap between two of them.
      const line = (at: number): number => (right ? 1 : -1) * (lens.half(at) + PAVEMENT + h.back);
      let z = Math.max(h.z0, lens.z + 1.4);
      let out = line(z);
      if (h.corner && h.z0 > lens.z + 2) this.push(s, h.z0, h.z0, line(h.z0), i, 1);
      let x = Math.round(lens.X(out, z));
      while (z < h.z1 - 0.001 && z - lens.z < SIGHT && this.n < MOST) {
        const off = right ? x > s.w : x < 0;
        // One column at a time where it can be seen, longer steps where it cannot.
        const step = clamp((off ? 12 : 1) / Math.max(0.02, Math.abs(lens.slide(out, z))), 0.02, 8);
        const to = Math.min(z + step, h.z1);
        const on = line(to);
        const next = Math.round(lens.X(on, to));
        const seen = right ? next < x && x > 0 && next < s.w : next > x && next > 0 && x < s.w;
        if (seen) {
          this.push(s, z, to, out, i, 0);
          this.x0[this.n - 1] = Math.min(x, next);
          this.x1[this.n - 1] = Math.max(x, next);
        }
        z = to;
        x = next;
        out = on;
      }
    }
    this.left = this.n;
  }

  private push(s: Stage, z0: number, z1: number, out: number, house: number, end: 0 | 1): void {
    const { lens } = s;
    const h = s.layout.houses[this.side][house]!;
    const z = (z0 + z1) / 2;
    const n = this.n++;
    this.z[n] = z0;
    this.house[n] = house;
    this.end[n] = end;
    this.top[n] = Math.round(lens.Y(h.height, z));
    this.foot[n] = Math.round(lens.Y(0, z));
    const u0 = (z0 - h.z0) / (h.z1 - h.z0);
    const u1 = (z1 - h.z0) / (h.z1 - h.z0);
    // A front reads from left to right on both sides of the street.
    this.u0[n] = out > 0 ? 1 - u1 : u0;
    this.u1[n] = out > 0 ? 1 - u0 : u1;
    if (!end) return;
    const x = Math.round(lens.X(out, z0));
    const wide = Math.round(FLANK * lens.scale(z0));
    this.x0[n] = out > 0 ? x : x - wide;
    this.x1[n] = out > 0 ? x + wide : x;
  }

  private draw(s: Stage, n: number): void {
    const { b, lens } = s;
    const right = this.side === 1;
    const h = s.layout.houses[this.side][this.house[n]!]!;
    const d = this.z[n]! - lens.z;
    const x0 = this.x0[n]!;
    const x1 = this.x1[n]!;
    const top = this.top[n]!;
    const foot = this.foot[n]!;
    const hem = Math.min(foot, lens.hem(this.z[n]!));
    if (hem <= top) return;
    const solid = s.solid(d);
    if (solid <= 0) return;
    const end = this.end[n] === 1;
    // The sun comes from the upper left: the left side of the street stands in its own shade. Against the sunset both do.
    const tone = between(end ? 0x9a94b4 : right ? 0xffffff : 0xdcd6e6, end ? 0x6a4a78 : 0xa07aa0, s.sunset * (0.6 + 0.4 * s.dusk));
    b.pen().fog(s.haze(d)).seed(h.seed).stands(foot);
    if (!h.art) {
      b.ink(shade(h.color, tone), solid).rect(x0, top, x1 - x0, hem - top);
      return;
    }
    b.ink(tone, solid);
    const { art } = h;
    // Of the smaller versions the one whose pixels are just finer than those of the picture. Along the street they get narrower much faster than lower.
    const wide = end ? 1 : (Math.abs(this.u1[n]! - this.u0[n]!) * art.w) / Math.max(1, x1 - x0);
    let k = 0;
    while (k + 1 < art.levels.length && art.w / art.levels[k + 1]!.w <= wide * 1.05) k++;
    const p = art.levels[k]!;
    const v1 = p.v + (p.h * (hem - top)) / Math.max(1, foot - top);
    if (end) b.patch(x0, top, x1, top, x1, hem, x0, hem, p.u, p.v, p.u + p.w, v1);
    else b.patch(x0, top, x1, top, x1, hem, x0, hem, p.u + this.u0[n]! * p.w, p.v, p.u + this.u1[n]! * p.w, v1);
  }
}

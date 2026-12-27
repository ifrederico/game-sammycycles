import type { Curve, Span } from '../physics/TerrainPhysics.ts';
import { DEG } from '../utils/Math.ts';

/**
 * Lays road one piece at a time from a moving cursor. Every piece starts with the position, slope and
 * curvature the last one ended on, so whatever is laid stays smooth.
 *
 * The building block is `arc`: it bends from the current slope to a new one. Hills are a lip arc, a
 * straight ramp and a bowl arc, the profile of a well-dug BMX trail.
 */
export class RoadBuilder {
  x = 0;
  y = 0;
  m = 0;
  k = 0;
  /** Rounded half-length of the crest the cursor is standing on. */
  lip = 9;
  private readonly curve: Curve;
  private readonly take: () => Span;

  constructor(curve: Curve, take: () => Span) {
    this.curve = curve;
    this.take = take;
  }

  start(x: number, y: number, m = 0, k = 0): this {
    this.x = x;
    this.y = y;
    this.m = m;
    this.k = k;
    return this;
  }

  /** Straight to a point. Prefer `arc` and `run`, which work out the height themselves. */
  to(x: number, y: number, m: number, k: number, gap = false): this {
    this.curve.push(this.take().set(this.x, this.y, this.m, this.k, x, y, m, k, gap));
    this.x = x;
    this.y = y;
    this.m = m;
    this.k = k;
    return this;
  }

  /** Bends to slope `m1` over `dx`, ending with second derivative `k1`. */
  arc(dx: number, m1: number, k1 = 0): this {
    const dy = 0.5 * dx * (this.m + m1) + (dx * dx * (this.k - k1) * 1.216) / 12;
    return this.to(this.x + dx, this.y + dy, m1, k1);
  }

  /** Keeps the current slope. */
  run(dx: number): this {
    if (dx < 0.05) return this;
    return this.to(this.x + dx, this.y + this.m * dx, this.m, 0);
  }

  /** From a crest (or any level spot) down into a bowl. */
  drop(h: number, deg: number, bowl: number): this {
    const m = Math.tan(deg * DEG);
    const lip = this.lip;
    this.arc(lip, -m);
    const bend = 0.7026 * m * bowl;
    const used = this.y;
    const straight = (h - bend) / m - (this.dropStart - used) / m;
    this.run(Math.max(0, straight));
    return this.arc(bowl, 0, (2 * m) / bowl);
  }

  /** From a bowl up to a crest with a rounded lip. */
  rise(h: number, deg: number, lip: number): this {
    const m = Math.tan(deg * DEG);
    const from = this.y;
    const bowl = this.k > 0 ? (2 * m) / this.k : 9;
    this.arc(Math.min(18, Math.max(5, bowl)), m);
    const bend = 0.7026 * m * lip;
    this.run(Math.max(0, (h - bend - (this.y - from)) / m));
    this.arc(lip, 0, (-2 * m) / lip);
    this.lip = lip;
    this.dropStart = this.y;
    return this;
  }

  /** Rounds off to level ground and marks it as the place the next drop is measured from. */
  level(dx: number): this {
    this.arc(dx, 0, 0);
    this.dropStart = this.y;
    return this;
  }

  flat(dx: number): this {
    this.run(dx);
    this.dropStart = this.y;
    return this;
  }

  /** Call when standing on a new crest that was not made by `rise`. */
  crest(lip: number): this {
    this.lip = lip;
    this.dropStart = this.y;
    return this;
  }

  /** Missing road. The far side starts `dy` higher or lower with slope `m1`. `water` metres below the lower edge there may be some: a lake that carries him, or a cut that he goes under in. */
  gap(dx: number, dy: number, m1: number, water = 0, lake = false): this {
    this.to(this.x + dx, this.y + dy, m1, 0, true);
    if (water) Object.assign(this.curve.spans[this.curve.spans.length - 1]!, { depth: water, lake });
    return this;
  }

  private dropStart = 0;
}

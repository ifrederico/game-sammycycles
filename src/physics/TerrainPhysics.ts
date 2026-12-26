/**
 * Track geometry.
 *
 * The road is a chain of quintic Hermite spans. Neighbouring spans share position, slope and second
 * derivative, so the whole ride is C2: there is no kink for a wheel to catch on, and the force that
 * lifts the bike off a crest changes smoothly.
 */

export class Span {
  x0 = 0;
  x1 = 0;
  w = 1;
  gap = false;
  /** Of a hole: how many metres below its lower edge he has fallen in, and whether that is a lake, which carries him. */
  depth = 7;
  lake = false;
  private c0 = 0;
  private c1 = 0;
  private c2 = 0;
  private c3 = 0;
  private c4 = 0;
  private c5 = 0;

  /** Quintic Hermite through (x0,y0) and (x1,y1) with slopes m and second derivatives k. */
  set(x0: number, y0: number, m0: number, k0: number, x1: number, y1: number, m1: number, k1: number, gap = false): this {
    const w = x1 - x0;
    this.x0 = x0;
    this.x1 = x1;
    this.w = w;
    this.gap = gap;
    // Spans are used again and again.
    this.depth = 7;
    this.lake = false;
    const c0 = y0;
    const c1 = m0 * w;
    const c2 = 0.5 * k0 * w * w;
    const d = y1 - (c0 + c1 + c2);
    const e = m1 * w - (c1 + 2 * c2);
    const f = k1 * w * w - 2 * c2;
    this.c0 = c0;
    this.c1 = c1;
    this.c2 = c2;
    this.c3 = 10 * d - 4 * e + 0.5 * f;
    this.c4 = -15 * d + 7 * e - f;
    this.c5 = 6 * d - 3 * e + 0.5 * f;
    return this;
  }

  y(x: number): number {
    const t = (x - this.x0) / this.w;
    return this.c0 + t * (this.c1 + t * (this.c2 + t * (this.c3 + t * (this.c4 + t * this.c5))));
  }

  slope(x: number): number {
    const t = (x - this.x0) / this.w;
    return (this.c1 + t * (2 * this.c2 + t * (3 * this.c3 + t * (4 * this.c4 + t * 5 * this.c5)))) / this.w;
  }

  /** Of a hole: the height at which he has fallen in. In a lake that is the water. */
  get bottom(): number {
    return Math.min(this.y(this.x0), this.y(this.x1)) - this.depth;
  }

  second(x: number): number {
    const t = (x - this.x0) / this.w;
    return (2 * this.c2 + t * (6 * this.c3 + t * (12 * this.c4 + t * 20 * this.c5))) / (this.w * this.w);
  }
}

/**
 * A continuous height curve made of spans ordered by x. Lookups are cached, because riders, cameras and
 * renderers all walk along it rather than jumping around.
 */
export class Curve {
  readonly spans: Span[] = [];
  private hint = 0;

  get x0(): number {
    return this.spans.length ? this.spans[0]!.x0 : 0;
  }

  get x1(): number {
    return this.spans.length ? this.spans[this.spans.length - 1]!.x1 : 0;
  }

  push(span: Span): void {
    this.spans.push(span);
  }

  /** Drops spans that end before `x` and hands them to `recycle`. */
  dropBefore(x: number, recycle?: (s: Span) => void): void {
    let n = 0;
    while (n < this.spans.length - 1 && this.spans[n]!.x1 < x) {
      recycle?.(this.spans[n]!);
      n++;
    }
    if (n > 0) {
      this.spans.splice(0, n);
      this.hint = Math.max(0, this.hint - n);
    }
  }

  clear(recycle?: (s: Span) => void): void {
    if (recycle) for (const s of this.spans) recycle(s);
    this.spans.length = 0;
    this.hint = 0;
  }

  find(x: number): Span {
    const s = this.spans;
    let i = this.hint < s.length ? this.hint : 0;
    while (i > 0 && x < s[i]!.x0) i--;
    while (i < s.length - 1 && x >= s[i]!.x1) i++;
    this.hint = i;
    return s[i]!;
  }

  y(x: number): number {
    const s = this.find(x);
    return s.y(x < s.x0 ? s.x0 : x > s.x1 ? s.x1 : x);
  }

  slope(x: number): number {
    const s = this.find(x);
    return s.slope(x < s.x0 ? s.x0 : x > s.x1 ? s.x1 : x);
  }

  second(x: number): number {
    const s = this.find(x);
    return s.second(x < s.x0 ? s.x0 : x > s.x1 ? s.x1 : x);
  }

  /** Signed geometric curvature: positive in a valley, negative over a crest. */
  curvature(x: number): number {
    const s = this.find(x);
    const cx = x < s.x0 ? s.x0 : x > s.x1 ? s.x1 : x;
    const m = s.slope(cx);
    const q = 1 + m * m;
    return s.second(cx) / (q * Math.sqrt(q));
  }

  isGap(x: number): boolean {
    return this.find(x).gap;
  }
}

export type PlatformKind = 'ramp' | 'kicker' | 'roof' | 'scaffold' | 'tunnel' | 'taxi' | 'awning' | 'cable';

/**
 * A second surface on top of (or underneath) the road. Platforms are one-way: Sammy lands on them from
 * above and passes through them from below, so a route can never trap the player.
 */
export class Platform {
  id = 0;
  kind: PlatformKind = 'ramp';
  readonly curve = new Curve();
  x0 = 0;
  x1 = 0;
  /** How a rider on the ground gets on: `flush` always, `dive` only while holding, `release` only while not. */
  entry: 'none' | 'flush' | 'dive' | 'release' = 'none';
  /** Whether the far end joins the road again. */
  flushExit = false;
  /** True for the subway: the road above becomes a ceiling. */
  under = false;
  /** Share of the impact returned as a bounce. */
  bounce = 0;
  /** Free slot for the artwork that belongs to this surface. */
  style = 0;
  /** Set once Sammy has touched it, for scoring and reactions. */
  touched = false;
  /** Animation clock for wobbling awnings and squashed taxis. */
  wobble = 0;

  reset(): void {
    this.entry = 'none';
    this.flushExit = false;
    this.under = false;
    this.bounce = 0;
    this.style = 0;
    this.touched = false;
    this.wobble = 0;
  }

  covers(x: number): boolean {
    return x >= this.x0 && x <= this.x1;
  }
}

/** A full loop. Its base sits on something level; the path drifts sideways so that it never crosses itself. */
export class LoopTrack {
  x = 0;
  y = 0;
  r = 5;
  drift = 1.6;
  minSpeed = 15;
  style = 0;
  ridden = false;

  reset(): void {
    this.r = 5;
    this.drift = 1.6;
    this.minSpeed = 15;
    this.style = 0;
    this.ridden = false;
  }

  posX(a: number): number {
    return this.x + (this.drift * a) / (Math.PI * 2) + this.r * Math.sin(a);
  }

  posY(a: number): number {
    return this.y + this.r * (1 - Math.cos(a));
  }

  get exitX(): number {
    return this.x + this.drift;
  }
}

/** Everything the bike can touch. The world owns the arrays; physics only reads them. */
export interface RideWorld {
  readonly ground: Curve;
  readonly platforms: Platform[];
  readonly loops: LoopTrack[];
}

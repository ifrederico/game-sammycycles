import { Curve, LoopTrack, Platform, Span, type RideWorld } from '../physics/TerrainPhysics.ts';
import { smoothstep } from '../utils/Math.ts';
import { Pool } from '../utils/Pool.ts';

export type PickupKind = 'star' | 'coffee' | 'pizza' | 'bell' | 'postcard';

export interface Pickup {
  kind: PickupKind;
  x: number;
  y: number;
  taken: boolean;
  /** Seconds since it was collected, for the pop animation. */
  t: number;
  /** Stagger for bobbing. */
  phase: number;
  /** Neighbourhood index for postcards. */
  data: number;
}

export type FeatureKind =
  | 'gap' | 'roof' | 'scaffold' | 'subway' | 'loop' | 'kicker' | 'taxi' | 'awning' | 'cable' | 'tower' | 'sign'
  | 'boundary' | 'metro';

/** Something the artwork needs to know about that is more than bare road. */
export interface Feature {
  kind: FeatureKind;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Meaning depends on the kind: a style, a sign index, a stage number. */
  data: number;
  seed: number;
  platform: Platform | null;
  loop: LoopTrack | null;
  /** Animation or state clock. */
  t: number;
}

/** Metres from the edge of the road down to the water of the lake. The terrain shader knows it as 29 pixels. */
export const POND_DROP = 2.4;

/** The height of the water in a hole that is a lake (`data` 2), or a cut through a quay (`data` 1, but not on a bridge). */
export const waterOf = (f: Feature): number => Math.min(f.y0, f.y1) - POND_DROP;

export interface Leg {
  stage: number;
  cycle: number;
  x0: number;
  /** Where the next one begins. Settled once the road gets there; until then it is the plan. */
  x1: number;
  /** Where it was meant to end. Never changes, so big things that are seen from afar are placed by it. */
  plan: number;
}

/** Metres for which a neighborhood is remembered after its end. In the skyline, the border takes four hundred to cross the picture. */
const LINGER = 420;

const newPickup = (): Pickup => ({ kind: 'star', x: 0, y: 0, taken: false, t: 0, phase: 0, data: 0 });
const newFeature = (): Feature => ({
  kind: 'sign', x0: 0, x1: 0, y0: 0, y1: 0, data: 0, seed: 0, platform: null, loop: null, t: 0,
});

/**
 * The live window of the course: road, extra surfaces, and everything standing on them. Objects come from
 * pools and go back when Sammy has passed, so an hour of riding uses no more memory than a minute.
 */
/** What has to go up again behind a dip to be a hill, in metres. Less is a bump. */
const HILL = 1.7;

/** How many hills lie between take-off and landing. The one he took off from is not among them, nor the one he came down in front of. */
export const hillsBetween = (road: Curve, from: number, to: number): number => {
  let hills = 0;
  let climbing = false;
  let mark = road.y(from);
  for (let x = from + 1; x <= to; x++) {
    const y = road.y(x);
    if (climbing ? y > mark : y < mark) mark = y;
    else if (climbing ? y < mark - 0.1 : y > mark + HILL) {
      if (climbing) hills++;
      climbing = !climbing;
      mark = y;
    }
  }
  return hills;
};

export class Track implements RideWorld {
  readonly ground = new Curve();
  readonly platforms: Platform[] = [];
  readonly loops: LoopTrack[] = [];
  readonly pickups: Pickup[] = [];
  readonly features: Feature[] = [];
  readonly legs: Leg[] = [];

  private readonly spanPool = new Pool(() => new Span(), 64);
  private readonly platformPool = new Pool(() => new Platform(), 16);
  private readonly loopPool = new Pool(() => new LoopTrack(), 2);
  private readonly pickupPool = new Pool(newPickup, 96);
  private readonly featurePool = new Pool(newFeature, 32);
  private nextId = 1;

  takeSpan = (): Span => this.spanPool.take();

  addPlatform(): Platform {
    const p = this.platformPool.take();
    p.reset();
    p.curve.clear(this.recycleSpan);
    p.id = this.nextId++;
    this.platforms.push(p);
    return p;
  }

  addLoop(): LoopTrack {
    const l = this.loopPool.take();
    l.reset();
    this.loops.push(l);
    return l;
  }

  addPickup(kind: PickupKind, x: number, y: number, data = 0): Pickup {
    const p = this.pickupPool.take();
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.taken = false;
    p.t = 0;
    p.phase = x * 0.35;
    p.data = data;
    this.pickups.push(p);
    return p;
  }

  addFeature(kind: FeatureKind, x0: number, x1: number, y0: number, y1: number, data = 0, seed = 0): Feature {
    const f = this.featurePool.take();
    f.kind = kind;
    f.x0 = x0;
    f.x1 = x1;
    f.y0 = y0;
    f.y1 = y1;
    f.data = data;
    f.seed = seed;
    f.platform = null;
    f.loop = null;
    f.t = 0;
    this.features.push(f);
    return f;
  }

  private readonly recycleSpan = (s: Span): void => this.spanPool.give(s);

  dropBefore(x: number): void {
    this.ground.dropBefore(x, this.recycleSpan);
    Track.sweep(this.platforms, (p) => p.x1 < x, (p) => {
      p.curve.clear(this.recycleSpan);
      this.platformPool.give(p);
    });
    Track.sweep(this.loops, (l) => l.exitX + l.r < x, (l) => this.loopPool.give(l));
    Track.sweep(this.pickups, (p) => p.x < x || (p.taken && p.t > 1), (p) => this.pickupPool.give(p));
    Track.sweep(this.features, (f) => f.x1 < x, (f) => this.featurePool.give(f));
    // A neighborhood lingers long after its last house: behind the roofs, where everything goes by slowly, its border is still in the picture.
    while (this.legs.length > 1 && this.legs[0]!.x1 < x - LINGER) this.legs.shift();
  }

  clear(): void {
    this.ground.clear(this.recycleSpan);
    for (const p of this.platforms) {
      p.curve.clear(this.recycleSpan);
      this.platformPool.give(p);
    }
    this.platforms.length = 0;
    this.loopPool.giveAll(this.loops);
    this.pickupPool.giveAll(this.pickups);
    this.featurePool.giveAll(this.features);
    this.legs.length = 0;
    this.nextId = 1;
  }

  /** Order-preserving in-place removal. */
  private static sweep<T>(items: T[], dead: (item: T) => boolean, recycle: (item: T) => void): void {
    let n = 0;
    for (let i = 0; i < items.length; i++) {
      const it = items[i]!;
      if (dead(it)) recycle(it);
      else items[n++] = it;
    }
    items.length = n;
  }

  legAt(x: number): Leg {
    const legs = this.legs;
    for (let i = legs.length - 1; i >= 0; i--) if (x >= legs[i]!.x0) return legs[i]!;
    return legs[0]!;
  }

  /** The next hole, from a moment before its sign comes into the picture until he is across. */
  warned(x: number): Feature | undefined {
    const gap = this.features.find((f) => f.kind === 'gap' && f.data !== 3 && f.x1 > x);
    return gap && this.features.some((f) => f.kind === 'sign' && f.x0 < x + 92 && f.x0 > gap.x0 - 90) ? gap : undefined;
  }

  /** 1 while any of these neighborhoods is less than `ahead` metres in front of `x` or `behind` metres back, with a soft start and end. */
  inSight(x: number, stages: ReadonlySet<number>, ahead: number, behind: number): number {
    let k = 0;
    for (const g of this.legs) {
      if (!stages.has(g.stage)) continue;
      // Some rides never leave their neighborhood: its end lies at infinity.
      const over = Number.isFinite(g.x1) ? smoothstep(g.x1 + behind, g.x1 + behind + 16, x) : 0;
      k = Math.max(k, Math.min(smoothstep(g.x0 - ahead - 24, g.x0 - ahead, x), 1 - over));
    }
    return k;
  }

  /** A stretch of solid, gentle road at or after `x`, for getting back on the bike. */
  safeSpot(x: number): number {
    let at = Math.max(x, this.ground.x0 + 2);
    for (let i = 0; i < 90; i++) {
      let ok = this.ground.slope(at) < 0.35;
      for (let d = -2; ok && d <= 9; d += 1) ok = !this.ground.isGap(at + d);
      if (ok) return at;
      at += 1.5;
    }
    return at;
  }

  /** Total objects ever created, to prove that long rides do not leak. */
  get allocated(): number {
    return (
      this.spanPool.created + this.platformPool.created + this.loopPool.created + this.pickupPool.created + this.featurePool.created
    );
  }
}

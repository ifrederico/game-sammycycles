import { approach, clamp01 } from '../utils/Math.ts';
import { CAR_SIZE, type Car, type CarId, type Rider, type Thing } from './Contract.ts';
import { AHEAD, AIR, solid, type Planned, type RideCourse } from './Course.ts';

/** Metres behind Sammy at which a car is gone. */
const BEHIND = 26;
/** Metres in front of Sammy at which somebody stops short, and at which a door begins to open. */
const STOPS = 46;
const OPENS = 34;
/** Seconds a door takes. */
const DOOR = 0.7;
/** Metres a door stands out. */
export const DOOR_WIDE = 0.95;
/** Metres that always stay free beside a row of cars: enough for a rider and his elbows. */
export const GAP = 2.2;
/** Metres between two cars, bumper to bumper, that do not count as side by side any more. */
const ROW = 5;
/** Metres per second a driver gets rid of in a second. */
const BRAKES = 7;
/** Metres ahead at which he sees that something lies in his lane, metres per second he moves over, and metres around Sammy in which he had better not. */
const LOOKS = 24;
const MOVES = 1.8;
const KEEPS_OFF = 13;
/** Metres to the side for every metre forwards, at most: nobody parks sideways. */
const TURNS = 0.5;
/** Metres in front of something at which he waits, seconds he does that while Sammy may be stuck behind him, and the walking pace at which he goes on after that. */
const LEAVES = 3;
const PATIENCE = 2.5;
const WALKS = 2;
/** Half as long as planks are. */
const PLANKS = 1.5;
/** Metres ahead at which he sees somebody who lies on the road or is slower than he is, how much room that one needs, and whoever rides there, half of his bicycle, and how hard he brakes for him. */
const SEES = 14;
const LIES = 1.35;
const ROOM = 0.75;
const LONG = 0.85;
const HARDEST = 20;

export class Cab implements Car {
  readonly id: CarId;
  readonly n: number;
  x: number;
  z = 0;
  v: number;
  /** Where it was before this step. */
  x0 = 0;
  z0 = 0;
  brakes = false;
  door = 0;
  doorSide: -1 | 1 = 1;
  bumped = 99;
  readonly plan: Planned;
  /** Half its width and half its length. */
  readonly w: number;
  readonly l: number;
  readonly h: number;
  /** What it was going to do is done, or under way. */
  acts = false;
  /** Seconds it has stood on the brakes. */
  held = 0;
  /** Somebody squeezed past it. That counts once. */
  passed = false;
  /** The first of the things on the road that is still in front of it, and seconds it has stood because of one, or of another car, with Sammy close by. */
  next = 0;
  waited = 0;

  constructor(plan: Planned) {
    this.plan = plan;
    this.id = plan.id;
    this.n = plan.n;
    this.x = plan.x;
    this.v = plan.v;
    const [w, l, h] = CAR_SIZE[plan.id];
    this.w = w / 2;
    this.l = l / 2;
    this.h = h;
  }

  /** How far it reaches to one side, with the door. */
  wide(side: number): number {
    return this.w + (side === this.doorSide ? this.door * DOOR_WIDE : 0);
  }
}

/** Something a car has to go round: half as wide and half as long as it is. Whoever has parked is none of the things on the road. */
interface Stands {
  readonly x: number;
  readonly z: number;
  readonly wide: number;
  readonly long: number;
  readonly what: Thing | null;
}

/** Cabs, vans and horses. They all go the same way, and between them there is always room for a bicycle. */
export class Traffic {
  readonly cars: Cab[] = [];
  onDoor: (c: Cab) => void = () => {};
  /** What lies on the road, from the light to the river. */
  readonly lies: readonly Thing[];
  /** The same with whoever has parked there. */
  private readonly stands: readonly Stands[];
  private readonly course: RideCourse;
  /** Whoever comes next, and how far Sammy is then: from there he needs just as long to the planned spot as the car does. */
  private readonly plan: readonly { readonly p: Planned; readonly start: number }[];
  private next = 0;

  constructor(course: RideCourse, lies: readonly Thing[] = []) {
    this.course = course;
    this.lies = lies;
    const { cruise } = course.evening;
    this.plan = course.cars.map((p) => ({ p, start: p.z - (AHEAD * cruise) / (cruise - p.v) })).sort((a, b) => a.start - b.start);
    this.stands = [
      ...lies.map((o) => ({ x: o.x, z: o.z + (o.id === 'ramp' ? PLANKS : 0), wide: solid(o.id), long: o.id === 'ramp' ? PLANKS : 0.3, what: o })),
      ...course.cars.filter((p) => p.v === 0).map((p) => ({ x: p.x, z: p.z, wide: CAR_SIZE[p.id][0] / 2, long: CAR_SIZE[p.id][1] / 2, what: null })),
    ].sort((a, b) => a.z - b.z);
  }

  /** `z`, `v`: how far Sammy is, and how fast. */
  step(z: number, v: number, riders: readonly Rider[], dt: number): void {
    const { cars } = this;
    for (let n = this.plan[this.next]; n && z >= n.start; n = this.plan[this.next]) {
      const c = new Cab(n.p);
      c.z = n.p.v > 0 ? z + AHEAD : n.p.z;
      // Not where somebody or something is already.
      if (n.p.v > 0 && (cars.some((o) => Math.abs(o.z - c.z) < o.l + c.l + LEAVES && Math.abs(o.x - c.x) < o.w + c.w + 0.2)
        || this.stands.some((o) => o.z + o.long > c.z - c.l && o.z - o.long < c.z + c.l + LOOKS && Math.abs(o.x - c.x) < o.wide + c.w + 0.2))) break;
      cars.push(c);
      this.next++;
    }
    for (let i = cars.length - 1; i >= 0; i--) if (cars[i]!.z < z - BEHIND) cars.splice(i, 1);
    for (const c of cars) {
      c.x0 = c.x;
      c.z0 = c.z;
      this.drive(c, z, v, riders, dt);
    }
  }

  private drive(c: Cab, z: number, v: number, riders: readonly Rider[], dt: number): void {
    c.bumped += dt;
    const { does } = c.plan;
    if (!c.acts && does === 'brake' && c.z - z < STOPS && c.z > z) c.acts = true;
    if (!c.acts && does === 'door' && c.z - z < OPENS && c.z > z && v > 4) {
      c.acts = true;
      c.doorSide = c.x > 0 ? -1 : 1;
      this.onDoor(c);
    }
    if (c.acts && does === 'door') c.door = clamp01(c.door + dt / DOOR);
    let want = c.plan.v;
    if (c.acts && does === 'brake' && (c.held += dt) < 2.4) want = 2.4;
    const ahead = this.shut(c);
    if (ahead) want = Math.min(want, ahead.v - 0.6);
    if (c.plan.v > 0) {
      want = Math.min(want, this.around(c, z, dt));
      if (c.v > 5) c.waited = 0;
      else if (c.v < 0.3 && Math.abs(c.z - z) < KEEPS_OFF) c.waited += dt;
      if (c.waited > PATIENCE && !this.taken(c, c.x)) want = Math.max(want, WALKS);
    }
    // Nobody is run over: he stops for whoever lies there.
    let hard = BRAKES;
    if (c.v > 0) {
      for (const b of riders) {
        const gap = b.z - c.z - c.l - LONG;
        const down = b.act === 'fall' || b.act === 'sit' || b.act === 'up';
        if (gap < -2 * c.l || gap > SEES || Math.abs(b.x - c.x) > c.w + (down ? LIES : ROOM)) continue;
        // Somebody rides between him and another car: he stays back until he has got out of there.
        if (gap < 0 && !down && b.z > c.z && this.cars.some((o) => o !== c && Math.abs(o.z - b.z) < o.l + LONG && Math.abs(o.x - b.x) < o.w + ROOM && (o.x > b.x) !== (c.x > b.x))) want = Math.min(want, Math.max(0, b.v - 2));
        if (b.v >= c.v) continue;
        want = Math.min(want, b.v + Math.sqrt(2 * BRAKES * Math.max(0, gap - 0.6)));
        hard = Math.max(hard, Math.min(HARDEST, (c.v * c.v) / (2 * Math.max(0.1, gap))));
      }
    }
    c.brakes = want < c.v - 0.2 || (does === 'brake' && c.acts && c.held < 2.4);
    c.v = Math.max(0, approach(c.v, want, (want < c.v ? hard : 2.5) * dt));
    c.z += c.v * dt;
  }

  /** Goes round what stands in its lane, and back again. If there is no room for that, it waits: this is how fast it may go. */
  private around(c: Cab, z: number, dt: number): number {
    const { stands } = this;
    while (c.next < stands.length && stands[c.next]!.z + stands[c.next]!.long < c.z - c.l) c.next++;
    let to = c.plan.x;
    let most = Infinity;
    for (let i = c.next; i < stands.length && stands[i]!.z - stands[i]!.long < c.z + c.l + LOOKS; i++) {
      const o = stands[i]!;
      const wide = o.wide + c.w;
      if (o.what?.gone || Math.abs(o.x - c.plan.x) >= wide) continue;
      // On the side on which he is already. Whoever changes his mind in the last moment drives right through it.
      const off = (c.x >= o.x ? 1 : -1) * (wide + AIR);
      if (this.fits(c, o, o.x + off, z)) to = o.x + off;
      else if (this.fits(c, o, o.x - off, z)) to = o.x - off;
      else if (Math.abs(o.x - c.x) >= wide) to = c.x;
      else {
        const gap = o.z - o.long - c.z - c.l;
        most = gap < 0 ? Infinity : Math.sqrt(2 * BRAKES * Math.max(0, gap - LEAVES)) * 0.8;
        to = c.x;
      }
      break;
    }
    // Back into the lane only when there is nobody.
    if (to !== c.x && this.taken(c, to)) to = c.x;
    c.x = approach(c.x, to, Math.min(MOVES, c.v * TURNS) * dt);
    return most;
  }

  /** Whether he gets past `o` at `x`: there is a road, there is time to get there without cutting Sammy off, and nobody drives and nothing else stands there. */
  private fits(c: Cab, o: Stands, x: number, z: number): boolean {
    const { cars, stands } = this;
    const way = Math.abs(x - c.x);
    if (Math.abs(x) > this.course.half(o.z) - c.w - 0.2) return false;
    if (way > 0.1 && Math.abs(c.z - z) < KEEPS_OFF && c.waited < PATIENCE) return false;
    if (way > 0.1 && way > Math.min(MOVES / Math.max(c.v, 1), TURNS) * (o.z - o.long - c.z - c.l)) return false;
    if (this.taken(c, x)) return false;
    for (const k of cars) if (k !== c && k.plan.v > 0 && Math.abs(k.z - o.z) < k.l + c.l + ROW && Math.abs(k.x - x) < k.w + c.w + 0.3) return false;
    for (let i = c.next; i < stands.length && stands[i]!.z - stands[i]!.long < o.z + o.long + 2 * c.l + LOOKS / 3; i++) {
      const q = stands[i]!;
      // What stands further on he can still get out of the way of.
      const moves = (MOVES * Math.max(0, q.z - q.long - o.z - o.long - 2 * c.l)) / Math.max(1, c.v);
      if (q !== o && !q.what?.gone && Math.abs(q.x - x) < q.wide + c.w - moves) return false;
    }
    return true;
  }

  /** Whether another car is in the way over there: beside him, on the way, or so close in front that he could not stop any more. */
  private taken(c: Cab, x: number): boolean {
    for (const k of this.cars) {
      const dz = k.z - c.z;
      const faster = Math.max(0, c.v - k.v);
      if (k === c || dz < -k.l - c.l - 1 || dz > k.l + c.l + 1 + (faster * faster) / (2 * BRAKES)) continue;
      const now = k.x - c.x;
      const then = k.x - x;
      if (now * then < 0 || (Math.abs(then) < k.w + c.w + (x === c.x ? 0 : 0.2) && Math.abs(then) <= Math.abs(now))) return true;
    }
    return false;
  }

  /** The slowest car in front beside which there would be no room left, if this one came up to it. */
  private shut(c: Cab): Cab | null {
    if (c.plan.v === 0) return null;
    let worst: Cab | null = null;
    for (const o of this.cars) {
      const faster = Math.max(0, c.v - o.v);
      // Early enough to get as slow as that one before he is there.
      if (o === c || o.z <= c.z || o.z - o.l - c.z - c.l > ROW + 1 + (faster * faster) / (2 * BRAKES)) continue;
      if (this.room(o.z, c) >= GAP && Math.abs(o.x - c.x) > o.w + c.w + 0.2) continue;
      if (!worst || o.v < worst.v) worst = o;
    }
    return worst;
  }

  /** The widest gap across the street at `z`, in metres. `also`: as if this car were there, too, and whoever drives beside it in front. */
  room(z: number, also: Cab | null = null): number {
    const half = this.course.half(z);
    let best = 0;
    // Only the left kerb and the right side of each car can be where a gap begins.
    for (let i = -2; i < this.cars.length; i++) {
      const c = i === -2 ? null : i === -1 ? also : this.cars[i]!;
      if (i === -1 && !also) continue;
      if (c && i >= 0 && !this.level(c, z, also)) continue;
      const from = c ? c.x + c.wide(1) : -half;
      let to = half;
      for (let j = -1; j < this.cars.length; j++) {
        const o = j < 0 ? also : this.cars[j]!;
        if (!o || o === c || (j >= 0 && !this.level(o, z, also))) continue;
        const left = o.x - o.wide(-1);
        const right = o.x + o.wide(1);
        if (left >= from && left < to) to = left;
        else if (left < from && right > from) to = from;
      }
      best = Math.max(best, to - from);
    }
    return best;
  }

  private level(c: Cab, z: number, also: Cab | null): boolean {
    return c === also || Math.abs(c.z - z) < c.l + ROW || (also !== null && c.z > also.z && c.z - also.z < c.l + also.l + ROW);
  }
}

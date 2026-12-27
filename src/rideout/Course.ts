import { clamp, lerp, smoothstep } from '../utils/Math.ts';
import { Rng } from '../utils/Random.ts';
import { AFTER, BEFORE, CAR_SIZE, SECTIONS, WEAPONS, type CarId, type Course, type Section, type SectionId, type ThingId, type WeaponId } from './Contract.ts';
import type { Evening } from './Evening.ts';

const LENGTH = 2200;
const LEG = LENGTH / SECTIONS.length;

/** From, to, and one over the radius: positive turns right. Bends come and go within `EASE` metres. */
type Bend = readonly [from: number, to: number, k: number];
const EASE = 32;
/** Where the top is, how far it reaches to either side, how high it is. */
type Hill = readonly [at: number, reach: number, high: number];

/** Half of what somebody can run into, in metres. */
export const HALF = { cone: 0.5, bags: 0.75, pothole: 0.6, barrier: 1 } as const;
export const inTheWay = (id: string): id is keyof typeof HALF => id in HALF;

/** Metres from the beginning of some planks to the middle of what stands behind them: the higher it is, the further away, or one would not fly over it but through it. */
export const over = (id: CarId): number => (id === 'carriage' ? 10.6 : id === 'van' ? 11.2 : 8.5);
/** Half of everything that no car may drive through, in metres. A pothole is nothing to a cab. */
const SOLID: Readonly<Partial<Record<ThingId | 'pick', number>>> = { cone: HALF.cone, bags: HALF.bags, barrier: HALF.barrier, ramp: 1.35, pigeons: 0.6, pick: 0.45 };
export const solid = (id: ThingId | 'pick'): number => SOLID[id] ?? 0;
/** Half the width of the roadway from there on. */
const WIDTHS: readonly (readonly [from: number, half: number])[] = [[-BEFORE, 6.3], [LEG - 10, 4.4], [2 * LEG - 10, 6.2]];

export interface Placed {
  readonly id: ThingId | 'pick';
  readonly weapon: WeaponId | null;
  readonly x: number;
  readonly z: number;
}

/** A car, and where Sammy catches up with it if nothing holds him up. */
export interface Planned {
  readonly id: CarId;
  readonly n: number;
  readonly x: number;
  readonly z: number;
  readonly v: number;
  /** Stops short, or opens a door, when he comes near. Or stands behind planks, for whoever wants to fly over it. */
  readonly does: 'brake' | 'door' | 'jump' | null;
}

/** Metres ahead of Sammy at which a car turns up, still as small as a dot. */
export const AHEAD = 170;
/** Metres a car may get further than planned before he has passed it, and that stay free between what drives and what lies. */
const LATE = 60;
export const AIR = 0.25;

/** Usual speeds in metres per second. */
export const CAR_PACE: Readonly<Record<CarId, number>> = { taxi: 8.2, sedan: 8.2, van: 7.6, truck: 7.2, bus: 6.8, carriage: 3.6 };

/** The place nearest to `x`, and no further than `most` from the middle, where something `wide` to either side is in nobody's lane. `x` itself if there is none. */
export const nearest = (x: number, wide: number, most: number, cars: readonly { readonly x: number; readonly w: number }[]): number => {
  const free = (at: number): boolean => cars.every((c) => Math.abs(at - c.x) >= c.w + wide + AIR);
  if (free(x)) return x;
  for (let by = 0.1; by < 2 * most; by += 0.1) {
    if (x - by >= -most && free(x - by)) return x - by;
    if (x + by <= most && free(x + by)) return x + by;
  }
  return x;
};

/** One value per metre, read in between. Asked hundreds of times per picture. */
class Profile {
  private readonly at: Float32Array;

  constructor(f: (z: number) => number) {
    this.at = Float32Array.from({ length: BEFORE + LENGTH + AFTER + 2 }, (_, i) => f(i - BEFORE));
  }

  read(z: number): number {
    const p = clamp(z + BEFORE, 0, this.at.length - 1.001);
    const i = Math.floor(p);
    return lerp(this.at[i]!, this.at[i + 1]!, p - i);
  }
}

/** What there may be on the road in one place. `soft` is only there for the eye. */
type Beat = 'car' | 'two' | 'three' | 'door' | 'jump' | 'cones' | 'bags' | 'pothole' | 'barrier' | 'soft';

/** What a part of the way is like: from where to where something waits, metres from one thing to the next, and how often each of them comes. */
interface Mood {
  readonly from: number;
  readonly to: number;
  readonly every: number;
  readonly beats: Readonly<Partial<Record<Beat, number>>>;
  /** Of ten cars, so many are of this kind. */
  readonly cars: Readonly<Partial<Record<CarId, number>>>;
  readonly soft: readonly ThingId[];
}

const MOODS: Readonly<Record<SectionId, Mood>> = {
  // Room to learn, among friends.
  harlem: { from: 130, to: 515, every: 54, beats: { car: 4, cones: 1.2, pothole: 0.8, soft: 1, jump: 1, two: 0.5 }, cars: { taxi: 5, sedan: 3, van: 2 }, soft: ['pigeons', 'puddle'] },
  // Narrow and winding, and horses are slow.
  park: { from: 575, to: 1085, every: 50, beats: { car: 4, bags: 1, pothole: 1, cones: 0.8, soft: 0.8, jump: 1.6 }, cars: { carriage: 7, sedan: 2, taxi: 1 }, soft: ['puddle', 'pigeons'] },
  // Brake lights, doors, buses.
  square: {
    from: 1120, to: 1580, every: 38, beats: { car: 2.4, two: 2, three: 0.6, door: 1.5, barrier: 0.9, bags: 0.6, pothole: 0.5, soft: 0.5, jump: 0.9 }, cars: { taxi: 5, van: 2, truck: 1, bus: 1, sedan: 1 }, soft: ['steam'],
  },
  // A free road into the sun.
  sunset: { from: 1725, to: 2000, every: 56, beats: { car: 3, two: 0.8, cones: 0.9, bags: 0.4, soft: 0.7, jump: 1.7 }, cars: { taxi: 5, sedan: 2, van: 1, bus: 1, truck: 1 }, soft: ['puddle', 'pigeons'] },
};
/** Metres of road a rider needs behind planks: over the car, down, and a look around. */
const LANDS = 46;
/** Share of what lies on the road that is the thing of whoever's evening it is. */
const HIS = 0.5;
/**
 * The last stretch has planks with a cab behind them somewhere here, and a weapon every two or three seconds, so many metres from one to the next, down to the line. Nothing
 * else is laid that far out: there is always something to want, and a clear road to get there.
 */
const LAST = { from: 1880, planks: [2050, 2085], every: [46, 60], to: LENGTH - 30 } as const;
/** Metres around a weapon where nothing else lies. */
const FREE = 10;
/** Height of the eye that looks for what is behind a hill, how far in front of it, and what it has to see of it. */
const EYE = [3.2, 42, 0.35] as const;

/** The street from the red light in Harlem to the river, and everything that waits on it. Every evening it is another one. */
export class RideCourse implements Course {
  readonly length = LENGTH;
  readonly evening: Evening;
  readonly sections: readonly Section[] = SECTIONS.map((id, i) => ({ id, from: i * LEG, to: (i + 1) * LEG }));
  readonly things: Placed[] = [];
  readonly cars: Planned[] = [];
  private readonly bends: Profile;
  private readonly rises: Profile;
  private readonly halves = new Profile((z) => WIDTHS.reduce((w, [from, half]) => lerp(w, half, smoothstep(from - 22, from + 22, z)), WIDTHS[0]![1]));

  constructor(e: Evening) {
    this.evening = e;
    const r = new Rng(e.seed);
    const bends = this.wind(r.fork(1));
    const hills = this.roll(r.fork(2));
    this.bends = new Profile((z) => bends.reduce((k, [a, b, c]) => k + c * smoothstep(a, a + EASE, z) * (1 - smoothstep(b - EASE, b, z)), 0));
    this.rises = new Profile((z) => hills.reduce((y, [at, reach, high]) => {
      const u = Math.min(1, Math.abs(z - at) / reach);
      return y + (high * (1 + Math.cos(Math.PI * u))) / 2;
    }, 0));
    for (const [i, id] of SECTIONS.entries()) this.lay(MOODS[id], r.fork(10 + i));
    const last = r.fork(4);
    this.planks('taxi', last.range(...LAST.planks), last.range(-0.6, 0.6), last.int(0, 3));
    this.arm(r.fork(3));
    this.clear();
    this.things.sort((a, b) => a.z - b.z);
    this.cars.sort((a, b) => a.z - b.z);
  }

  bend(z: number): number {
    return this.bends.read(z);
  }

  rise(z: number): number {
    return this.rises.read(z);
  }

  half(z: number): number {
    return this.halves.read(z);
  }

  /** Metres up per metre ahead. */
  slope(z: number): number {
    return (this.rises.read(z + 1) - this.rises.read(z - 1)) / 2;
  }

  sectionAt(z: number): SectionId {
    return SECTIONS[clamp(Math.floor(z / LEG), 0, SECTIONS.length - 1)]!;
  }

  // ------------------------------------------------------------------ the road

  /** Left and right in turns: hardly at all in Harlem and on the square, all the time in the park. */
  private wind(r: Rng): Bend[] {
    const out: Bend[] = [];
    let way = r.sign();
    const turn = (from: number, long: number, radius: number): void => {
      out.push([from, from + long, way / radius]);
      way = -way;
    };
    turn(r.range(140, 180), r.range(110, 140), r.range(270, 350));
    turn(r.range(325, 345), r.range(105, 130), r.range(240, 320));
    // The corner of the park.
    turn(492, 96, r.range(105, 130));
    for (let z = 602; z < 1010;) {
      const long = r.range(82, 116);
      turn(z, long, r.range(78, 112) / (1 + 0.1 * this.evening.wild));
      z += long + r.range(4, 24);
    }
    turn(r.range(1160, 1185), r.range(110, 135), r.range(250, 330));
    turn(r.range(1330, 1350), r.range(110, 135), r.range(230, 300));
    // West, and there is the sun. From here on it goes straight on.
    way = r.sign();
    turn(1588, 112, r.range(71, 78));
    return out;
  }

  private roll(r: Rng): Hill[] {
    const out: Hill[] = [[r.range(230, 340), 115, r.range(0.8, 1.6)]];
    for (let i = 0; i < 4; i++) out.push([640 + i * 118 + r.range(-14, 14), r.range(64, 76), r.range(1.8, 3.4)]);
    out.push([r.range(1800, 1860), 130, r.range(1.3, 2)]);
    return out;
  }

  /** Whether something that lies flat on the road at `z` is hidden behind a hill until it is too late. */
  private hidden(z: number): boolean {
    const [high, before, sees] = EYE;
    const eye = this.rises.read(z - before) + high;
    const it = this.rises.read(z) + sees;
    for (let u = 0.1; u < 0.95; u += 0.1) if (this.rises.read(z - before * (1 - u)) > lerp(eye, it, u)) return true;
    return false;
  }

  // ------------------------------------------------------------------ what waits where

  /** `side`: -1 at the left kerb, 0 in the middle, 1 at the right one. */
  private place(z: number, side: number, room = 1): number {
    return side * (this.halves.read(z) - room);
  }

  private put(id: ThingId, z: number, side: number, room = 1): void {
    this.things.push({ id, weapon: null, x: this.place(z, side, room), z });
  }

  private car(id: CarId, z: number, side: number, n: number, does: Planned['does'] = null): void {
    this.cars.push({ id, n, x: this.place(z, side, 1.4), z, v: CAR_PACE[id], does });
  }

  /** Planks, and right behind them what he flies over. */
  private planks(id: CarId, z: number, side: number, n: number): void {
    this.put('ramp', z, side, 1.5);
    this.cars.push({ id, n, x: this.place(z, side, 1.5), z: z + over(id), v: 0, does: 'jump' });
  }

  private lay(mood: Mood, r: Rng): void {
    const { wild, special } = this.evening;
    const kinds = Object.keys(mood.beats) as Beat[];
    const ids = Object.keys(mood.cars) as CarId[];
    const which = (): CarId => r.weighted(ids, (id) => mood.cars[id]!);
    const brakes = (z: number): Planned['does'] => (r.chance((z > 2 * LEG && z < 3 * LEG ? 0.3 : 0.05) + 0.2 * wild) ? 'brake' : null);
    const narrow = this.halves.read((mood.from + mood.to) / 2) < 5;
    // Everywhere, or beside a middle that stays free.
    const lanes = narrow ? [-1, 1] : [-1, -0.33, 0, 0.33, 1];
    const every = mood.every * (1.12 - 0.34 * wild) * (special === 'rush' ? 0.82 : 1);
    const most = special === 'ramps' ? 4 : 2;
    let jumps = 0;
    let before: Beat | null = null;
    let lane = 0;
    // More often in the middle than anywhere else, or whoever does nothing would get past all of them.
    const next = (): number => (lane = r.weighted(lanes.filter((l) => l !== lane), (l) => (l === 0 ? 2.5 : 1)));
    let z = mood.from + r.range(0, 24);
    while (z < mood.to) {
      // Every part has something to fly over, or it is not a ride-out.
      const late = !jumps && z > mood.to - 2.6 * every;
      const kind: Beat = late ? 'jump' : r.weighted(kinds, (k) => {
        const cars = k === 'car' || k === 'two' || k === 'three';
        if ((k === before && !cars) || (k === 'jump' && (jumps >= most || z < 280))) return 0;
        if ((k === 'three' || k === 'door') && wild === 0) return 0;
        return mood.beats[k]! * (cars && special === 'rush' ? 2 : k === 'jump' && special === 'ramps' ? 3 : k === 'three' ? 2 * wild : 1);
      });
      if (kind !== 'car' && kind !== 'two' && kind !== 'three' && this.hidden(kind === 'jump' ? z + 3 : z)) {
        z += 8;
        continue;
      }
      before = kind;
      const n = r.int(0, 3);
      const side = r.range(-0.75, 0.75);
      if (kind === 'car') this.car(which(), z, next(), n, brakes(z));
      else if (kind === 'two' || kind === 'three') {
        // One behind the other, and never in all the lanes.
        for (let i = kind === 'two' ? 2 : 3; i > 0; i--) {
          this.car(which(), z, next(), n + i, brakes(z));
          z += r.range(13, 18);
        }
      } else if (kind === 'door') {
        const at = r.sign();
        this.cars.push({ id: 'taxi', n, x: this.place(z, at, 1.15), z, v: 0, does: 'door' });
      } else if (kind === 'jump') {
        jumps++;
        const at = narrow ? r.range(-0.7, 0.7) : r.range(-0.6, 0.6);
        this.planks(narrow ? 'carriage' : r.chance(0.75) ? 'taxi' : 'van', z, at, n);
        z += LANDS - every * 0.6;
      } else if (kind === 'cones') {
        this.put('cone', z, side);
        this.put('cone', z + 4, side + (side > 0 ? -0.3 : 0.3));
      } else if (kind === 'soft') this.put(r.pick(mood.soft), z, side * 0.7);
      else this.put(kind, z, kind === 'barrier' ? r.sign() * 0.9 : side);
      z += every * r.range(0.8, 1.2);
    }
  }

  /** Nothing lies where somebody drives: whatever is in the way of a car moves over to the nearest free place, and planks take along what stands behind them. */
  private clear(): void {
    const { cruise } = this.evening;
    const drives = this.cars.filter((c) => c.v > 0).map((c) => ({ x: c.x, w: CAR_SIZE[c.id][0] / 2, from: c.z - (AHEAD * c.v) / (cruise - c.v), to: c.z + LATE }));
    for (const [i, o] of this.things.entries()) {
      const wide = solid(o.id);
      const k = o.id === 'ramp' ? this.cars.findIndex((c) => c.does === 'jump' && c.z === o.z + over(c.id)) : -1;
      const long = k < 0 ? 0 : this.cars[k]!.z - o.z;
      const x = wide ? nearest(o.x, wide, this.halves.read(o.z) - Math.max(o.id === 'pick' ? 0.8 : 1, wide), drives.filter((d) => o.z + long > d.from && o.z < d.to)) : o.x;
      if (x === o.x) continue;
      this.things[i] = { ...o, x };
      if (k >= 0) this.cars[k] = { ...this.cars[k]!, x };
    }
  }

  /** Something new to swing about every ninety metres. Where exactly it lies is decided when Sammy comes near. */
  private arm(r: Rng): void {
    const { special, host } = this.evening;
    let bag: WeaponId[] = [];
    let last: WeaponId | null = null;
    const draw = (): WeaponId => {
      if (host && last !== host.brings && r.chance(HIS)) return host.brings;
      if (special === 'water' && last !== 'balloon' && r.chance(0.6)) return 'balloon';
      if (special === 'market' && r.chance(0.7)) return r.pick((['fish', 'bread', 'noodle'] as const).filter((w) => w !== last));
      if (!bag.some((w) => w !== last)) bag = [...WEAPONS];
      const w = r.pick(bag.filter((o) => o !== last));
      bag.splice(bag.indexOf(w), 1);
      return w;
    };
    const hard = [...this.things];
    for (let z = r.range(55, 70); z < LAST.to; z += z > LAST.from ? r.range(...LAST.every) : r.range(80, 104)) {
      for (let i = 0; i < 12 && hard.some((o) => (o.id === 'ramp' ? z > o.z - FREE && z < o.z + LANDS - 6 : Math.abs(o.z - z) < FREE)); i++) z += 5;
      last = draw();
      this.things.push({ id: 'pick', weapon: last, x: this.place(z, r.sign(), 0.8), z });
    }
  }
}

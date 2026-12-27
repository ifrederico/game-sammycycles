import { clamp } from '../utils/Math.ts';
import { noise01 } from '../utils/Random.ts';
import { over } from './Course.ts';
import { SWINGS, idle, type Hands, type RideOut } from './RideOut.ts';
import { RACE } from './Rivals.ts';
import { ARMS } from './Weapons.ts';

/** How good somebody is with his thumb. */
export interface Skill {
  /** Seconds from seeing something to doing something about it. */
  readonly reacts: number;
  /** Metres his thumb is off. */
  readonly misses: number;
  /** Metres per second the thumb slides. */
  readonly slides: number;
  /** Share of the chances to hit somebody that he takes: one decision for whoever comes into his reach, and another one when that one lifts a hand. */
  readonly swings: number;
  /** Seconds between two rides on the back wheel. */
  readonly rests: number;
  /** Looks for ramps and weapons. */
  readonly tricks: boolean;
  /**
   * One thing he does differently, to find out what that is worth. `hammers`: taps all the time, whoever is there. `answers`: strikes nobody but whoever has lifted a hand.
   * `frees`: strikes whoever comes, and never looks at hands. `saves`: keeps three full bars for the race.
   */
  readonly habit?: 'hammers' | 'answers' | 'frees' | 'saves';
}

export const PERFECT: Skill = { reacts: 0.05, misses: 0.03, slides: 14, swings: 1, rests: 1.2, tricks: true };
export const GOOD: Skill = { reacts: 0.2, misses: 0.18, slides: 9, swings: 0.85, rests: 3.5, tricks: true };
export const REGULAR: Skill = { reacts: 0.27, misses: 0.28, slides: 7.5, swings: 0.65, rests: 6, tricks: true };
export const CASUAL: Skill = { reacts: 0.34, misses: 0.4, slides: 6, swings: 0.5, rests: 11, tricks: false };
/** Has only just found out how it goes: steers and taps, and now and then a back wheel. */
export const NEWCOMER: Skill = { reacts: 0.42, misses: 0.5, slides: 5.5, swings: 0.35, rests: 16, tricks: false };
/** Steers, and does nothing else. */
export const BEGINNER: Skill = { reacts: 0.45, misses: 0.6, slides: 5, swings: 0, rests: Infinity, tricks: false };

/** Seconds after which somebody who is still there is worth another thought, by how much a tap is later now than another time, and seconds between two of them. */
const THINKS_AGAIN = 1.3;
const LATER = 0.2;
/** Seconds the thumb is down for a tap. */
const DOWN = 0.07;
const BETWEEN = 0.35;
const HAMMERS = 0.36;
/** Metres ahead at which he looks for somebody to throw at, metres to the side at which he takes him for lined up, and what a place right behind him is worth. */
const THROWS = { from: 2.5, to: 15, off: 0.4 } as const;
const BEHIND_HIM = 6;

/** Rides a ride-out by itself, as well or as badly as it is told to. For tests and for pictures. */
export class RidePilot {
  private readonly skill: Skill;
  private readonly hands = idle();
  private readonly seed: number;
  private dice = 0;
  /** Decisions that his hands have not carried out yet. */
  private readonly plans: { at: number; x: number; wheel: boolean; swing: boolean; boost: boolean }[] = [];
  private next = 0;
  private x = 0;
  /** Where he has made up his mind to go. */
  private goes = 0;
  private wheel = false;
  private held = 0;
  private rests = 0;
  /** When he last thought about each of the others, whose hand he has seen go up, when he is going to tap, and when he did. */
  private readonly thought = new Map<object, number>();
  private readonly up = new Set<object>();
  private taps = Infinity;
  private tapped = 0;

  constructor(skill: Skill = PERFECT, seed = 1) {
    this.skill = skill;
    this.seed = seed;
  }

  private roll(): number {
    return noise01(this.seed * 7919 + ++this.dice);
  }

  decide(ride: RideOut, dt: number): Hands {
    const { hands, skill, plans } = this;
    if (ride.t >= this.next) {
      this.next = ride.t + 0.09;
      this.look(ride);
    }
    hands.swing = hands.boost = false;
    while (plans.length && plans[0]!.at <= ride.t) {
      const p = plans.shift()!;
      this.x = p.x;
      this.wheel = p.wheel;
      hands.swing ||= p.swing;
      hands.boost ||= p.boost;
    }
    if (this.strikes(ride)) hands.swing = true;
    hands.since = hands.swing ? DOWN : 0;
    this.held = this.wheel ? this.held + dt : 0;
    hands.wheel = this.wheel;
    // The thumb knows how far it has to go, and goes there.
    const off = this.x - ride.aimed;
    hands.slide = clamp(off, -skill.slides * dt, skill.slides * dt);
    return hands;
  }

  private look(ride: RideOut): void {
    const { skill } = this;
    const { sammy, course } = ride;
    const half = course.half(sammy.z) - 0.5;
    // He knows where his hands are taking him already, or he would change his mind until he is in the boot of the cab.
    const soon = Math.min(SWINGS.most, skill.slides) * skill.reacts;
    const there = sammy.x + clamp(this.goes - sammy.x, -soon, soon);
    const throws = sammy.weapon !== null && ARMS[sammy.weapon].thrown;
    const foe = throws ? this.foe(ride) : null;
    let best = sammy.x;
    let least = Infinity;
    // What he throws goes straight ahead, so he gets behind somebody first.
    for (let i = foe ? -1 : 0; i <= 16; i++) {
      const x = i < 0 ? clamp(foe!.x, -half, half) : -half + (2 * half * i) / 16;
      const cost = this.cost(ride, x, there) - (i < 0 ? BEHIND_HIM * skill.swings : 0);
      if (cost < least) {
        least = cost;
        best = x;
      }
    }
    this.goes = best;
    // Whoever is still busy with the last blow needs no other one.
    const beside = ride.rivals.some((b) => !b.down && !b.reels && b.safe <= 0 && b.act !== 'eat' && Math.abs(b.z - sammy.z) < 1 && Math.abs(b.x - sammy.x) < ride.reachOf(sammy));
    const linedUp = foe !== null && Math.abs(foe.x - sammy.x) < THROWS.off;
    const clear = this.clear(ride, 2.4);
    // Up while there is nothing to do, and down well before he goes over.
    const wants = !beside && clear && ride.fuel < 0.98 && ride.t > this.rests && skill.rests < 99;
    const wheel = this.wheel ? this.held < 2.25 - skill.reacts && !beside && this.clear(ride, 0.7) : wants;
    if (this.wheel && !wheel) this.rests = ride.t + skill.rests * (0.6 + 0.8 * this.roll());
    const saves = skill.habit === 'saves' && (sammy.z < RACE - 330 ? ride.fuel < 0.99 : sammy.z < RACE - 10);
    const boost = skill.swings > 0 && !saves && !sammy.boosting && !wheel && clear && ride.fuel > (skill.tricks || skill.habit === 'saves' ? 0.33 : 0.6) && this.roll() < 0.4;
    this.plans.push({ at: ride.t + skill.reacts, x: best + (this.roll() * 2 - 1) * skill.misses, wheel, swing: linedUp && !ride.home && this.roll() < 0.5, boost });
  }

  /** Whether he taps now. Whoever comes into his reach is worth one decision, and one more when he lifts a hand: nobody makes up his mind eleven times a second. */
  private strikes(ride: RideOut): boolean {
    const { skill, thought, up } = this;
    const { t, sammy } = ride;
    // Behind the line a tap only means that somebody has seen enough of it.
    if (ride.phase !== 'ride' || (sammy.weapon && ARMS[sammy.weapon].thrown && skill.habit !== 'hammers')) return false;
    if (skill.habit === 'hammers') {
      if (t - this.tapped < HAMMERS) return false;
      this.tapped = t;
      return true;
    }
    for (const b of ride.rivals) {
      if (!b.winding) up.delete(b);
      if (b.reels || !ride.reaches(b)) {
        thought.delete(b);
        continue;
      }
      const lifts = b.winding && !up.has(b);
      if (lifts) up.add(b);
      const comes = t > (thought.get(b) ?? -Infinity) + THINKS_AGAIN;
      if (comes) thought.set(b, t);
      if ((lifts && skill.habit !== 'frees') || (comes && skill.habit !== 'answers')) if (this.roll() < skill.swings) this.taps = Math.min(this.taps, t + skill.reacts + LATER * this.roll());
    }
    if (t < this.taps) return false;
    this.taps = Infinity;
    if (t - this.tapped < BETWEEN) return false;
    this.tapped = t;
    return true;
  }

  /** Whoever is easiest to get behind. */
  private foe(ride: RideOut): RideOut['sammy'] | null {
    const { sammy } = ride;
    let best: RideOut['sammy'] | null = null;
    let least = Infinity;
    for (const b of ride.rivals) {
      const dz = b.z - sammy.z;
      if (b.down || b.reels || b.act === 'eat' || dz < THROWS.from || dz > THROWS.to) continue;
      const far = Math.abs(b.x - sammy.x) + dz * 0.15;
      if (far >= least) continue;
      least = far;
      best = b;
    }
    return best;
  }

  /** Nothing to run into for so many seconds, on the way he is on. */
  private clear(ride: RideOut, seconds: number): boolean {
    const { sammy } = ride;
    for (const c of ride.traffic.cars) {
      const gap = c.z - c.l - sammy.z;
      if (c.plan.does !== 'jump' && gap > -1 && gap < (sammy.v - c.v) * seconds + 2 && Math.abs(c.x - sammy.x) < c.w + 0.9) return false;
    }
    return sammy.y <= 0;
  }

  /** Seconds until he is so many metres further to the side: he has to see why first, and then it takes its time. */
  private needs(aside: number): number {
    return this.skill.reacts + (2 * SWINGS.most) / SWINGS.hard + Math.abs(aside) / Math.min(SWINGS.most, this.skill.slides);
  }

  /** What it costs to ride at `x`, for somebody who will be `there` by the time his hands do what he thinks of now. */
  private cost(ride: RideOut, x: number, there: number): number {
    const { sammy } = ride;
    let cost = Math.abs(x - this.goes) * 0.25;
    for (const c of ride.traffic.cars) {
      const gap = c.z - c.l - 0.9 - sammy.z;
      const closing = Math.max(0.5, sammy.v - c.v);
      const time = gap / closing;
      if (time > 2.6 || c.z + c.l + 1 < sammy.z) continue;
      // Planks in front of it: he flies over it.
      if (c.plan.does === 'jump' && Math.abs(x - c.x) < 1 && (sammy.y > 0 || c.z - sammy.z > over(c.id))) continue;
      const side = x >= c.x ? 1 : -1;
      const deep = c.wide(side) + (c.plan.does === 'door' ? 1 : 0.55) - Math.abs(x - c.x);
      if (deep > 0) cost += (30 + deep * 6) * (time < 0 ? 0.6 : 1);
      // On the other side of a car he cannot get past in time.
      if (time < this.needs(x - there) && gap > -2 * c.l && (there - c.x) * (x - c.x) < 0) cost += 25;
    }
    for (const o of ride.things) {
      const dz = o.z - sammy.z;
      if (o.gone || dz < 0.5 || dz > sammy.v * 1.7) continue;
      const dx = Math.abs(o.x - x);
      if (o.id === 'pick') cost -= dx < 0.8 && !sammy.weapon ? (this.skill.tricks ? 9 : 4) : 0;
      else if (o.id === 'ramp') cost -= dx < 0.9 && this.skill.tricks ? 7 : 0;
      else if (o.id === 'cone' || o.id === 'bags' || o.id === 'pothole' || o.id === 'barrier') cost += dx < 1.1 ? 8 : 0;
    }
    for (const b of ride.rivals) {
      const dz = b.z - sammy.z;
      if (b.down || b.reels || dz < -1 || dz > 5) continue;
      const dx = Math.abs(b.x - x);
      // Beside somebody, an arm's length away.
      if (dx < 0.7) cost += 2.5;
      else if (dx < 1.1) cost -= this.skill.swings * 2;
    }
    return cost;
  }
}

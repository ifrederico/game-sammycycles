import type { BicyclePhysics } from '../physics/BicyclePhysics.ts';
import { TAU, clamp01, damp, lerp } from '../utils/Math.ts';

/** Half turns he pushes before he lets it roll, and seconds he rolls, at least and at most. */
const PUSHES = [4, 8] as const;
const ROLLS = [0.5, 1] as const;
/** Seconds after a landing, and after he has stretched over a hill, before he thinks of pedalling. */
const LANDED = 0.3;
const PUMPED = 0.45;

/**
 * What one sees of his pedalling. The ride has a crank of its own that turns whenever the engine pulls; nobody's legs do that. He pushes a few times,
 * lets it roll on level pedals, pushes again. In a hollow, over a lip and down a hill his legs have other things to do.
 * 0 is the near pedal on top, a quarter turn has it in front.
 */
export class Pedals {
  angle = Math.PI / 2;
  /** 0..1: how much of him is pedalling. */
  drive = 0;
  /** For the ears: 0 his feet rest, 1 they work, 1.5 as hard as they can. */
  push = 0;
  /** Radians per second. */
  rate = 0;
  private left = 0;
  private rest = 0;
  private count = 0;
  private busy = 0;
  private ground = 0;
  /** Seconds since the road was last too steep for turning the pedals just for company. */
  private flat = 0;
  /** Seconds in which there has been a reason to pedal. */
  private wish = 0;

  reset(): void {
    this.angle = Math.PI / 2;
    this.drive = this.push = this.rate = this.left = this.rest = this.count = 0;
    this.busy = this.ground = 9;
    this.flat = this.wish = 0;
  }

  /** Somewhere between two numbers, and the same again whenever he rides the same. */
  private pick(range: readonly [number, number]): number {
    this.count++;
    return range[0] + (range[1] - range[0]) * ((this.count * 0.618) % 1);
  }

  /** The near pedal is the one in front, or on its way there. */
  private get front(): boolean {
    return Math.sin(this.angle) > 0;
  }

  /** The next place where the pedals are level: on, or a little back, and rather with the near foot in front. */
  private level(): number {
    const { angle } = this;
    const from = angle + this.rate * 0.06;
    const ahead = TAU * Math.round((from - Math.PI / 2) / TAU) + Math.PI / 2;
    if (Math.abs(ahead - from) < 2.2) return ahead;
    return ahead + (from > ahead ? Math.PI : -Math.PI);
  }

  /**
   * `rushing`: no legs in the world turn that fast, or they are off the pedals. `heavy`: 0..1, a climb without speed. `grind`: 0..1, he holds the
   * button on a climb, and his whole weight goes round with the pedals.
   */
  update(bike: BicyclePhysics, dt: number, rushing = false, heavy = 0, grind = 0): void {
    const { slopeAngle: slope, speed } = bike;
    const road = bike.mode === 'ground';
    this.ground = road ? this.ground + dt : 0;
    this.busy = bike.diving ? 0 : this.busy + dt;
    // Hard work leaves no time to roll.
    const hard = bike.spurt || bike.boosting || (bike.pedalling && speed < 9.5 && slope > 0.1);
    const may = road && !rushing && !bike.diving && speed > 0.6 && bike.tip === 0 && this.ground > LANDED && this.busy > PUMPED;
    // Too fast for the chain up a hill, he stands and lets it run.
    this.flat = Math.abs(slope) < 0.14 ? this.flat + dt : 0;
    const pulls = bike.pedalling || bike.boosting || this.flat > 0.5;
    this.wish = pulls ? this.wish + dt : 0;
    const want = (may && this.wish > 0.12) || (road && !rushing && hard && !bike.diving && bike.tip >= 0 && this.busy > 0.12 && this.ground > 0.12) || (road && grind > 0.4);
    if (!want) {
      this.left = 0;
      this.rest = Math.min(this.rest, 0.15);
    } else if (this.left <= 0) {
      this.rest -= dt;
      // Another half turn brings his good foot to the front.
      const { front } = this;
      if (this.rest <= 0 || hard || grind > 0.4 || !front) this.left = (Math.round(this.pick(PUSHES) / 2) * 2 - (front ? 0 : 1)) * Math.PI;
    }
    const go = want && this.left > 0;
    this.push = go ? (bike.boosting ? 1.5 : 1) : 0;
    // Slowly out of a standstill, then rounder.
    const free = bike.boosting ? 12 : bike.spurt || hard ? 6.5 + 4.5 * clamp01(speed / 9) : 8.8;
    const load = Math.max(heavy, grind);
    const pace = lerp(lerp(free, 5.6, heavy), 4.8, grind);
    const before = this.angle;
    if (go) {
      this.rate = damp(this.rate, pace, 7, dt);
      // Quick through the push, a little slower where neither foot can do much. On a heavy climb the long leg hangs there for a moment.
      this.angle += this.rate * (1 - lerp(0.14, 0.62, load) * Math.cos(2 * this.angle - 0.4 * load)) * dt;
      this.left -= this.angle - before;
      if (this.left <= 0) this.rest = this.pick(ROLLS);
    } else {
      const level = this.level();
      this.rate += ((level - this.angle) * 260 - this.rate * 30) * Math.min(dt, 1 / 60);
      this.angle += this.rate * Math.min(dt, 1 / 60);
    }
    if (this.angle > TAU * 8) this.angle -= TAU * 8;
    this.drive = damp(this.drive, go ? 1 : 0, go ? 8 : 10, dt);
  }
}

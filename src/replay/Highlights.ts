import type { Session } from '../game/Session.ts';

/** A few seconds worth seeing again, in physics steps from the start of the ride. */
export interface Moment {
  from: number;
  to: number;
  /** The highest point: the frame for a picture. */
  peak: number;
  worth: number;
}

/** Steps shown before the wheels leave the road, and after they are back on it. */
const RUN_UP = 240;
const ROLL_OUT = 200;
/** Never more than this to either side of the top. */
const LONGEST = 420;
/** From this many metres on, a ride on one wheel is worth a picture. */
const WHEEL = 40;

/** Watches a ride and remembers its best jump, or its best ride on one wheel. A chain of good landings makes every further one worth more. */
export class Highlights {
  best: Moment | null = null;
  private left = 0;
  private flying = false;
  private top = -Infinity;
  private peak = 0;
  /** Most metres between the wheels and the road. */
  private high = 0;
  private looped = false;
  /** Metres on one wheel, and when that began. */
  private metres = 0;
  private upAt = 0;

  watch(s: Session, step: number): void {
    const { bike } = s;
    this.wheel(s, step);
    // A loop counts as part of the flight that leads into it or out of it.
    const off = bike.mode === 'air' || bike.mode === 'loop';
    if (off) {
      if (!this.flying) {
        this.left = step;
        this.top = -Infinity;
        this.high = 0;
        this.looped = false;
      }
      this.looped ||= bike.mode === 'loop';
      this.high = Math.max(this.high, s.heightAboveRoad());
      const up = bike.cy - s.track.ground.y(bike.cx) * 0.5;
      if (up > this.top) {
        this.top = up;
        this.peak = step;
      }
    } else if (this.flying && bike.mode === 'ground') this.down(s, step);
    this.flying = off;
  }

  /** A long one beats an ordinary jump. */
  private wheel(s: Session, step: number): void {
    const { bike } = s;
    const { metres } = this;
    this.metres = bike.oneWheel;
    if (bike.oneWheel < metres) {
      const worth = Math.min(metres, 220) * 0.55 + Math.min(10, s.scoring.streak) * 2.5;
      if (metres < WHEEL || bike.mode === 'crash' || (this.best && worth <= this.best.worth)) return;
      // The last few seconds, where it is hardest.
      const peak = Math.max((this.upAt + step) >> 1, step - LONGEST + ROLL_OUT);
      this.best = { from: Math.max(0, this.upAt - RUN_UP, peak - LONGEST), to: Math.min(step + ROLL_OUT, peak + LONGEST), peak, worth };
    } else if (metres === 0 && bike.oneWheel > 0) this.upAt = step;
  }

  private down(s: Session, step: number): void {
    const l = s.bike.landing;
    const steps = step - this.left;
    if (steps < 50 || l.quality === 'poor') return;
    // Air under the wheels is what makes a picture; distance alone may be a long skim over the road.
    const worth = l.distance * 0.7 + this.high * 5 + Math.abs(l.flips) * 16 + (this.looped ? 25 : 0) + (l.quality === 'perfect' ? 8 : 0) + Math.min(10, s.scoring.streak) * 2.5;
    if (this.best && worth <= this.best.worth) return;
    this.best = { from: Math.max(0, this.left - RUN_UP, this.peak - LONGEST), to: Math.min(step + ROLL_OUT, this.peak + LONGEST), peak: this.peak, worth };
  }
}

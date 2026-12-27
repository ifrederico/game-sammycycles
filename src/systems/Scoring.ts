import type { Landing } from '../physics/BicyclePhysics.ts';
import { BELL_ROW, HOT, KEPT, POINTS, TURN_ROW, comboMultiplier } from '../game/GameConfig.ts';

export interface RideStats {
  distance: number;
  /** The most metres in one go without a fall. */
  upright: number;
  score: number;
  seconds: number;
  maxSpeed: number;
  airtime: number;
  longestJump: number;
  highestJump: number;
  longestAir: number;
  /** Flown over and landed well behind. */
  hills: number;
  perfects: number;
  bestStreak: number;
  flips: number;
  doubleFlips: number;
  wheelie: number;
  longestWheelie: number;
  /** The same on the front wheel. */
  nose: number;
  longestNose: number;
  stars: number;
  coffees: number;
  pizzas: number;
  bells: number;
  postcards: number;
  neighborhoods: number;
  loops: number;
  taxis: number;
  routes: number;
  falls: number;
  boosts: number;
}

export const emptyStats = (): RideStats => ({
  distance: 0, upright: 0, score: 0, seconds: 0, maxSpeed: 0, airtime: 0, longestJump: 0, highestJump: 0, longestAir: 0, hills: 0, perfects: 0, bestStreak: 0,
  flips: 0, doubleFlips: 0, wheelie: 0, longestWheelie: 0, nose: 0, longestNose: 0, stars: 0, coffees: 0, pizzas: 0, bells: 0, postcards: 0,
  neighborhoods: 1, loops: 0, taxis: 0, routes: 0, falls: 0, boosts: 0,
});

/**
 * Keeps the numbers of one ride. The multiplier grows with landings that match the road, is doubled by turns, and is lost on a
 * bad landing; everything else simply adds up.
 */
export class Scoring {
  stats = emptyStats();
  /** Good landings in a row. */
  streak = 0;
  /** Landings for which the last turn still doubles the multiplier. */
  hot = 0;
  /** The highest multiplier of this ride. */
  highest = 1;
  /** Whole metres that have been paid for. */
  private counted = 0;
  /** Where he has fallen last. */
  private fellAt = 0;

  reset(): void {
    this.stats = emptyStats();
    this.streak = this.hot = 0;
    this.highest = 1;
    this.counted = this.fellAt = 0;
  }

  get multiplier(): number {
    return comboMultiplier(this.streak) * (this.hot > 0 ? 2 : 1);
  }

  /** Points before the multiplier; returns what was really added. */
  add(points: number): number {
    const got = Math.round(points * this.multiplier);
    this.stats.score += got;
    return got;
  }

  travel(distance: number, speed: number, dt: number): void {
    const s = this.stats;
    s.seconds += dt;
    s.maxSpeed = Math.max(s.maxSpeed, speed);
    if (distance > s.distance) {
      s.distance = distance;
      s.upright = Math.max(s.upright, distance - this.fellAt);
      const whole = Math.floor(distance);
      if (whole > this.counted) {
        s.score += (whole - this.counted) * this.multiplier;
        this.counted = whole;
      }
    }
  }

  /** The metres in one go begin anew where he gets up. */
  fall(): void {
    this.stats.falls++;
    this.fellAt = this.stats.distance;
  }

  private raise(by = 1): void {
    this.streak += by;
    this.stats.bestStreak = Math.max(this.stats.bestStreak, this.streak);
    this.highest = Math.max(this.highest, this.multiplier);
  }

  /** Returns true when the multiplier went up. `hills` is how many he has left out, `shot` whether the boost shot him off the road. */
  land(l: Landing, hills = 0, shot = false): boolean {
    const s = this.stats;
    const before = this.multiplier;
    s.airtime += l.airtime;
    s.longestAir = Math.max(s.longestAir, l.airtime);
    if (l.airtime > 0.35) {
      s.longestJump = Math.max(s.longestJump, l.distance);
      s.highestJump = Math.max(s.highestJump, l.height);
    }
    const turns = Math.abs(l.flips);
    if (turns > 0 && l.quality !== 'poor') {
      s.flips += turns;
      if (turns > 1) s.doubleFlips++;
      this.hot = HOT;
      this.raise(turns * TURN_ROW);
      this.add(POINTS.flip * turns ** 3);
    }
    if (l.quality !== 'poor') s.hills += hills;
    if (l.quality === 'perfect') {
      s.perfects++;
      // A hill flown over is a landing missed, so it counts as one. Nobody has to press on every hill to keep the chain going.
      const times = shot ? 2 : 1;
      this.raise((1 + hills) * times);
      this.add((POINTS.perfect + Math.max(0, l.distance - 10) * POINTS.longJumpPerMetre + hills * POINTS.hill) * times);
      if (turns === 0 && this.hot > 0) this.hot--;
    }
    return this.multiplier > before;
  }

  /** Breaks the row, or half of it if he had `dared` something. Returns how many landings were lost. */
  breakCombo(dared = false): number {
    const was = this.streak;
    this.streak = dared ? Math.floor(was * KEPT) : 0;
    this.hot = 0;
    return was - this.streak;
  }

  /** A golden bell hangs where one has to fly to: it is worth a good piece of the row, and its points come after that. */
  bell(): void {
    this.stats.bells++;
    this.raise(BELL_ROW);
    this.add(POINTS.bell);
  }

  /** Loops and hidden routes count as style, too. */
  style(points: number): boolean {
    const before = this.multiplier;
    this.raise();
    this.add(points);
    return this.multiplier > before;
  }
}

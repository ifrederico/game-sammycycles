import type { Landing } from '../physics/BicyclePhysics.ts';
import { POINTS, comboMultiplier } from '../game/GameConfig.ts';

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
 * Keeps the numbers of one ride. The multiplier grows with landings that match the road and is lost on a
 * bad one; everything else simply adds up.
 */
export class Scoring {
  stats = emptyStats();
  /** Perfect landings in a row. */
  streak = 0;
  multiplier = 1;
  /** The multiplier before the last change, for the display. */
  private counted = 0;
  /** Where he has fallen last. */
  private fellAt = 0;

  reset(): void {
    this.stats = emptyStats();
    this.streak = 0;
    this.multiplier = 1;
    this.counted = this.fellAt = 0;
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

  private raise(): void {
    this.streak++;
    this.stats.bestStreak = Math.max(this.stats.bestStreak, this.streak);
    this.multiplier = comboMultiplier(this.streak);
  }

  /** Returns true when the multiplier went up. `hills` is how many he has left out. */
  land(l: Landing, hills = 0): boolean {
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
      this.raise();
      this.add(POINTS.flip * turns * turns);
    }
    if (l.quality !== 'poor') s.hills += hills;
    if (l.quality === 'perfect') {
      s.perfects++;
      // A hill flown over is a landing missed, so it counts as one. Nobody has to press on every hill to keep the chain going.
      for (let i = 0; i <= hills; i++) this.raise();
      this.add(POINTS.perfect + Math.max(0, l.distance - 10) * POINTS.longJumpPerMetre + hills * POINTS.hill);
    }
    return this.multiplier > before;
  }

  /** Breaks the chain. Returns the streak that was lost. */
  breakCombo(): number {
    const lost = this.streak;
    this.streak = 0;
    this.multiplier = 1;
    return lost;
  }

  /** Loops and hidden routes count as style, too. */
  style(points: number): boolean {
    const before = this.multiplier;
    this.raise();
    this.add(points);
    return this.multiplier > before;
  }
}

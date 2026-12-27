import type { BicyclePhysics, RideInput } from '../physics/BicyclePhysics.ts';
import { BIKE, PHYSICS } from '../physics/PhysicsConfig.ts';
import type { RideWorld } from '../physics/TerrainPhysics.ts';
import { DEG, clamp } from '../utils/Math.ts';
import { hillsBetween } from '../world/Track.ts';

interface Forecast {
  hit: boolean;
  gap: boolean;
  time: number;
  x: number;
  slope: number;
  /** Radians between flight path and slope. */
  error: number;
  into: number;
  speed: number;
  /** The most metres of air under him on the way. */
  room: number;
  diving: boolean;
  /** Metres to spare over the far edge of a hole. */
  edge: number;
}

const DELAYS = [0, 0.1, 0.2, 0.32, 0.46, 0.64, 0.9, 1.2, 1.5, 1.8, 2.1, 2.5, 99];

/** What a metre in the air is worth to somebody who likes it up there, and to somebody who does not. */
const FAR = 3;
const NEAR = 1.5;
/** And a hill that he sails over. That is what he is up there for. */
const HILL = 400;

/**
 * Rides with the same single button the player has. It rides the title screen, traces the line that the
 * stars are placed on, and proves in the tests that every generated course can be ridden.
 */
export class Autopilot {
  readonly input: RideInput = { dive: false, lean: 0, boost: false };
  /** Which way to go when the road forks, and whether to sail over the next hill or to take every one of them. */
  prefer: 'high' | 'low' = 'high';
  /** Seconds of sloppiness added to every decision; 0 is a very good rider. */
  reaction = 0;
  private readonly guess: Forecast = { hit: false, gap: false, time: 0, x: 0, slope: 0, error: 0, into: 0, speed: 0, room: 0, diving: false, edge: Infinity };
  private clock = 0;

  decide(bike: BicyclePhysics, world: RideWorld, dt: number): RideInput {
    this.clock -= dt;
    if (this.clock > 0) return this.input;
    this.clock = 1 / 40 + this.reaction;
    this.input.dive = bike.mode === 'air' ? this.air(bike, world) : this.ground(bike, world);
    return this.input;
  }

  private ground(bike: BicyclePhysics, world: RideWorld): boolean {
    const v = Math.max(4, bike.speed);
    const curve = bike.platform ? bike.platform.curve : world.ground;
    const x = bike.x;

    // Forks: hold goes low, letting go goes high.
    for (const p of world.platforms) {
      if (p.entry !== 'dive' && p.entry !== 'release') continue;
      const t = (p.x0 - x) / v;
      if (t > 0 && t < 0.2) return this.prefer === 'low';
    }

    // Pump downhill, and let go just before the bottom so the climb starts light.
    const ahead = Math.min(x + v * 0.07, curve.x1);
    if (!bike.platform && world.ground.isGap(ahead)) return false;
    return curve.slope(ahead) < -4.5 * DEG;
  }

  private air(bike: BicyclePhysics, world: RideWorld): boolean {
    let best = -Infinity;
    let pick = 0;
    for (let i = 0; i < DELAYS.length; i++) {
      const f = this.forecast(bike, world, DELAYS[i]!);
      const score = this.value(bike, world, f);
      if (score > best + 1) {
        best = score;
        pick = i;
      }
      // Later delays only matter if the flight lasts that long.
      if (DELAYS[i]! > f.time) break;
    }
    return pick === 0;
  }

  /** Energy left at the top of the next hill if Sammy lands like this. Higher is better. */
  value(bike: BicyclePhysics, world: RideWorld, f: Forecast): number {
    if (!f.hit) return f.gap ? -1e6 : -500;
    // Only just over a hole is too close, if there is another way.
    if (f.edge < 1) return -1e5 + f.edge * 1e3;
    const P = PHYSICS;
    const deg = f.error / DEG;
    const downhill = f.slope < -P.perfectMinSlopeDeg * DEG;
    const airtime = bike.airTime + f.time;
    let along = f.speed * Math.cos(f.error);
    let extra = 0;
    const window = P.perfectAngleDeg + (f.diving ? P.perfectDiveDeg : 0);
    if (downhill && deg <= window * 0.9 && airtime >= P.perfectMinAirtime && f.room > P.perfectMinHeight + 0.1) {
      along = f.speed * (1 + P.perfectBonusMin);
      extra = 90;
    } else {
      const hard = Math.max(0, bike.hardness(f.into, airtime));
      // All but thrown, and if there is no other way, then the softest.
      if (hard + bike.shaken > 0.8) return -1e5 - 1e4 * hard;
      along += (f.speed - along) * P.landingKeep;
      // A knock costs more than it takes away.
      extra = -320 * hard;
    }
    let e = 0.5 * along * along + extra;
    // Walk to the next crest, paying for climbs and collecting pumped descents on the way.
    const curve = world.ground;
    let x = f.x;
    let y = curve.y(x);
    let climbed = false;
    for (let i = 0; i < 40; i++) {
      x += 2;
      if (x > curve.x1 || curve.isGap(x)) break;
      const ny = curve.y(x);
      if (ny < y) {
        if (climbed) break;
        e += P.rollGravity * P.diveSlopeGain * (y - ny);
      } else {
        climbed = true;
        e -= P.rollGravity * (ny - y);
      }
      y = ny;
    }
    if (this.prefer === 'low') return e + (f.x - bike.cx) * NEAR;
    return e + (f.x - bike.cx) * FAR + hillsBetween(curve, bike.cx, f.x) * HILL;
  }

  /** Flies the current arc forward, diving between two moments counted in seconds from now. */
  forecast(bike: BicyclePhysics, world: RideWorld, from: number, until = Infinity): Forecast {
    const f = this.guess;
    const h = 1 / 45;
    let x = bike.cx;
    let y = bike.cy - BIKE.comHeight;
    let { vx, vy } = bike;
    const drag = 1 - PHYSICS.wind * bike.speed * h;
    let top = bike.peakY;
    f.hit = false;
    f.gap = false;
    f.edge = Infinity;
    f.room = bike.room;
    for (let t = 0; t < 4; t += h) {
      const dive = t >= from && t < until;
      const g = bike.pull(dive);
      const ox = x;
      const oy = y;
      vx *= drag;
      vy *= drag;
      x += vx * h;
      // A dive ends at a steady fall. Whoever forgets that expects to be down sooner than he is.
      const fall = Math.max(vy - g * h, -PHYSICS.terminalFall);
      y += ((vy + fall) / 2) * h;
      top = Math.max(top, y + BIKE.comHeight);
      vy = fall;
      let slope = NaN;
      for (const p of world.platforms) {
        if (x < p.x0 || x > p.x1) continue;
        if (p.under && !bike.under && !world.ground.isGap(x)) continue;
        if (p.bounce > 0 && p.kind === 'taxi') continue;
        if (oy >= p.curve.y(clamp(ox, p.x0, p.x1)) - 0.05 && y < p.curve.y(x)) {
          slope = p.curve.slope(x);
          break;
        }
      }
      if (Number.isNaN(slope) && !(bike.under && !world.ground.isGap(x))) {
        if (world.ground.isGap(x)) {
          const s = world.ground.find(x);
          if (y < Math.min(s.y(s.x0), s.y(s.x1)) - 2) {
            f.gap = true;
            f.time = t;
            return f;
          }
        } else {
          const room = y - world.ground.y(x);
          f.room = Math.max(f.room, room);
          if (room < 0) slope = world.ground.slope(x);
        }
        if (world.ground.isGap(ox) && !world.ground.isGap(x)) f.edge = Math.min(f.edge, y - world.ground.y(x));
      }
      if (!Number.isNaN(slope)) {
        const theta = Math.atan(slope);
        f.hit = true;
        f.time = t;
        f.x = x;
        f.slope = theta;
        const down = bike.fallen(vy, y + BIKE.comHeight, top);
        f.error = Math.abs(Math.atan2(down, vx) - theta);
        f.into = vx * Math.sin(theta) - down * Math.cos(theta);
        f.speed = bike.worth(vx, y + BIKE.comHeight);
        f.diving = dive;
        return f;
      }
    }
    f.time = 4;
    return f;
  }
}

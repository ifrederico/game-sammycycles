import type { Atlas } from '../art/Atlas.ts';
import type { Session } from '../game/Session.ts';
import type { Atmosphere, Skies } from '../rendering/Lighting.ts';
import type { Renderer } from '../rendering/Renderer.ts';
import { Flex } from './Flex.ts';
import { Loose } from './Loose.ts';
import { Ropes } from './Ropes.ts';
import { Wind } from './Wind.ts';

/** Seconds per step, whatever the screen does. */
export const NATURE_DT = 1 / 60;

/**
 * The second, small physics world: everything that answers to Sammy without ever talking back. It looks at the ride
 * and changes nothing about it, runs at a beat of its own and stands still when the game does.
 */
export class Nature {
  readonly wind = new Wind();
  readonly loose: Loose;
  readonly ropes: Ropes;
  readonly flex = new Flex();
  /** Reduced effects: lights come on and go off, but do not flash. */
  calm = false;
  /** Seconds that have passed since the last step. */
  private late = 0;
  private fresh = true;
  private x = 0;
  private y = 0;
  private wasUp = false;
  private fell = 0;
  private lastVy = 0;

  constructor(atlas: Atlas) {
    this.loose = new Loose(atlas);
    this.ropes = new Ropes(atlas);
  }

  reset(seed: number): void {
    this.ropes.reset(seed);
    this.flex.reset();
    this.loose.reset(seed, 0);
    this.fresh = true;
    this.late = 0;
  }

  update(s: Session, skies: Readonly<Skies>, dt: number): void {
    const { bike, track } = s;
    if (this.fresh) {
      this.fresh = false;
      this.wind.reset(bike.cx);
      this.loose.reset(s.setup.seed, bike.cx);
      this.x = bike.cx;
      this.y = bike.cy;
      this.wasUp = false;
    }
    const { wind } = this;
    wind.breeze = 0.8 + skies.wind * 5;
    this.loose.lay(track, bike.cx);

    // A jump begins with a puff and ends with a gust.
    const up = bike.flies;
    if (up) {
      this.fell = Math.max(0.0001, this.fell + dt);
      this.lastVy = bike.vy;
    }
    if (up !== this.wasUp) {
      this.wasUp = up;
      if (up) wind.gust(bike.cx, bike.cy - 1, 2.5);
      else if (this.fell > 0.25) wind.gust(bike.cx, bike.cy - 1, Math.min(11, 4 + Math.abs(this.lastVy) * 0.5));
      this.fell = 0;
    }

    this.late += Math.min(dt, 0.1);
    const n = Math.floor(this.late / NATURE_DT + 1e-6);
    if (n < 1) return;
    this.late = Math.max(0, this.late - n * NATURE_DT);
    // On a slow screen Sammy covers the ground between two pictures step by step.
    const dx = (bike.cx - this.x) / n;
    const dy = (bike.cy - this.y) / n;
    const jump = Math.abs(bike.cx - this.x) > 12;
    for (let i = 1; i <= n; i++) {
      const x = jump ? bike.cx : this.x + dx * i;
      const y = jump ? bike.cy : this.y + dy * i;
      const height = Math.max(0, y - 1.2 - track.ground.y(x));
      // Down in the subway he moves nobody's leaves.
      wind.step(NATURE_DT, x, y, bike.under ? 0 : Math.max(0, bike.vx), height);
      this.loose.step(NATURE_DT, wind, track.ground, x);
      this.ropes.step(NATURE_DT, wind, i === n);
      this.flex.step(NATURE_DT, bike.mode === 'ground' ? bike.platform : null, x, this.lastVy);
    }
    this.x = bike.cx;
    this.y = bike.cy;
  }

  /** On the road, behind Sammy and under everything he has to see coming. */
  drawStreet(r: Renderer, air: Atmosphere): void {
    this.loose.draw(r, 'street', false, this.late, 0.45 * air.night);
  }

  drawFront(r: Renderer, air: Atmosphere): void {
    this.loose.draw(r, 'front', true, this.late, 0.45 * air.night);
  }
}

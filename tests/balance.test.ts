import { describe, expect, it } from 'vitest';
import { BicyclePhysics, createPose } from '../src/physics/BicyclePhysics.ts';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import type { RideWorld } from '../src/physics/TerrainPhysics.ts';
import { SammyAnimator } from '../src/player/Animation.ts';
import { DEFAULT_LOOK, SammyArt, type SammyLook } from '../src/player/SammyArt.ts';
import { build, flatWorld } from './helpers.ts';

const BACK = -1;
const FRONT = 1;

/** Sammy on a road, watched at any frame rate, evenly or not. */
class Watch {
  readonly bike = new BicyclePhysics();
  readonly sammy = new SammyAnimator();
  readonly pose = createPose();
  /** As in the subway. */
  roof = false;
  private readonly world: RideWorld;
  private readonly speed: number;
  private left = 0;

  constructor(speed = 20, world = flatWorld(4000)) {
    this.world = world;
    this.speed = speed;
    this.bike.spawn(world, 10, speed);
    this.sammy.reset();
    this.frames(30, 0);
  }

  /** Back on the bicycle, as after any fall. */
  remount(): void {
    this.bike.spawn(this.world, this.bike.cx + 1, 8);
    this.sammy.remount();
  }

  /** One picture, `dt` seconds of the ride later. */
  frame(lean: number, dt = 1 / 60): void {
    for (this.left += dt; this.left >= PHYSICS_DT; this.left -= PHYSICS_DT) {
      this.bike.step({ dive: false, lean, boost: false }, this.world);
      this.bike.speed = Math.max(this.bike.speed, this.speed * 0.9);
    }
    this.bike.under = this.roof;
    this.bike.pose(this.left / PHYSICS_DT, this.pose);
    this.sammy.update(this.bike, this.pose, dt, this.world.ground.y(this.pose.cx));
  }

  frames(n: number, lean: number, dt = 1 / 60, each?: (f: number) => void): void {
    for (let f = 0; f < n; f++) {
      this.frame(lean, dt);
      each?.(f);
    }
  }
}

describe('Sammy on one wheel', () => {
  it('answers in the very next picture', () => {
    for (const lean of [BACK, FRONT]) {
      const w = new Watch();
      const { hipY } = w.sammy.pose;
      w.frame(lean);
      expect(hipY - w.sammy.pose.hipY).toBeGreaterThan(1);
    }
  });

  it('is frightened a second before he goes over, and not before that', () => {
    for (const lean of [BACK, FRONT]) {
      const w = new Watch();
      let afraid = 0;
      let over = 0;
      w.frames(300, lean, 1 / 60, (f) => {
        if (!afraid && w.sammy.pose.mood === 2) afraid = f;
        if (!over && w.bike.mode === 'crash') over = f;
      });
      expect(afraid).toBeGreaterThan(80);
      expect(over - afraid).toBeGreaterThan(55);
    }
  });

  it('has fun when it goes well', () => {
    const w = new Watch();
    let both = 0;
    const moods = new Set<number>();
    w.frames(95, BACK, 1 / 60, () => {
      both = Math.max(both, w.sammy.pose.both);
      moods.add(w.sammy.pose.mood);
    });
    expect(moods.has(3)).toBe(true);
    expect(both).toBeGreaterThan(0.6);
  });

  it('ducks and keeps his hands on the bars under the ceiling of the subway', () => {
    const w = new Watch();
    w.roof = true;
    // Until just before he falls.
    w.frames(150, BACK, 1 / 60, () => expect(w.sammy.pose.both + w.sammy.pose.sweat).toBe(0));
    expect(w.bike.teeter).toBeGreaterThan(0.7);
    const free = new Watch();
    free.frames(80, BACK);
    const low = new Watch();
    low.roof = true;
    low.frames(80, BACK);
    expect(free.sammy.pose.wave).toBeGreaterThan(0.9);
    expect(low.sammy.pose.wave).toBe(0);
    expect(low.sammy.pose.hipY).toBeLessThan(free.sammy.pose.hipY - 1.5);
  });

  // The simulation moves in steps that do not fall evenly on the pictures, least of all in slow motion.
  it('sets his teeth once for every pull, at every pace', () => {
    for (const dt of [1 / 30, 1 / 60, 1 / 75, 1 / 144, 1 / 240, 0.35 / 60, 0.04 / 60]) {
      const w = new Watch();
      const pulls = (n: number, lean: number): number => {
        let count = 0;
        let was = 0;
        w.frames(n, lean, dt, () => {
          const { strain } = w.sammy.balance;
          if (strain > was) count++;
          was = strain;
        });
        return count;
      };
      const n = (seconds: number): number => Math.ceil(seconds / dt);
      expect(pulls(n(1), BACK), `pull at ${dt}`).toBe(1);
      expect(pulls(n(0.6), 0), `drop at ${dt}`).toBe(0);
      expect(pulls(n(1), BACK), `pull again at ${dt}`).toBe(1);
    }
  });

  it('is never cut off at the edge of his canvas, whatever he wears and wherever he rides', () => {
    const helmets: SammyLook['helmetStyle'][] = ['classic', 'skate', 'racer', 'cap', 'crown'];
    const frames: SammyLook['frame'][] = ['bmx', 'cruiser', 'track', 'mini'];
    const art = new SammyArt();
    const { data } = art.bmp;
    const roads = [0, 0.4, -0.4].map((m) => build((r) => r.to(40, m * 20, m, 0).to(3000, m * 2980, m, 0)));
    helmets.forEach((helmetStyle, i) => {
      art.look = { ...DEFAULT_LOOK, helmetStyle, frame: frames[i % frames.length]! };
      for (const lean of [BACK, FRONT]) {
        const w = new Watch(i % 2 ? 14 : 26, roads[i % 3]);
        w.frames(270, lean, 1 / 60, () => {
          art.draw(w.sammy.pose);
          let cut = 0;
          for (let k = 0; k < 128; k++) cut += data[k * 4 + 3]! + data[(127 * 128 + k) * 4 + 3]! + data[k * 512 + 3]! + data[k * 512 + 511]!;
          expect(cut).toBe(0);
        });
      }
    });
  });

  it('holds on to nothing any more when he falls, sits up, and is his old self again when he rides on', () => {
    for (const lean of [BACK, FRONT]) {
      const w = new Watch();
      w.frames(240, lean, 1 / 60, () => void (w.bike.mode === 'crash' && w.bike.crashTime > 1.13 && w.remount()));
      const until = (over: () => boolean): void => {
        for (let f = 0; f < 300 && !over(); f++) w.frame(lean);
      };
      until(() => w.bike.mode === 'ground' && w.bike.tip === 0);
      w.frames(3, 0);
      until(() => w.bike.mode === 'crash');
      w.frames(20, 0);
      expect(w.sammy.pose).toMatchObject({ apart: 1, posed: 1, both: 1, wave: 1, kick: 1, kickFar: 1, mood: 2, tip: 0 });
      const faces = new Set<string>();
      w.frames(45, 0, 1 / 60, () => {
        const p = w.sammy.pose;
        if (w.bike.tumble.time > w.bike.tumble.length) faces.add(p.blink ? 'shut' : p.glance ? 'at us' : 'ahead');
      });
      expect([...faces].sort()).toEqual(['ahead', 'at us', 'shut']);
      expect(Math.abs(w.sammy.pose.lean)).toBeLessThan(0.3);
      w.remount();
      w.frames(1, 0);
      expect(w.sammy.pose.posed).toBe(1);
      w.frames(30, 0);
      expect(w.sammy.pose).toMatchObject({ apart: 0, posed: 0, both: 0, wave: 0, kick: 0, kickFar: 0, bagSlide: 0, mood: 0 });
      expect(w.sammy.pose.angle).toBe(w.pose.angle);
    }
  });

  it('is his old self again soon after', () => {
    for (const lean of [BACK, FRONT]) {
      const w = new Watch();
      w.frames(150, lean);
      w.frames(180, 0);
      expect(w.sammy.pose).toMatchObject({ tip: 0, sway: 0, flat: false, bagSlide: 0, wave: 0, both: 0, kick: 0, kickFar: 0, lag: 0, slow: false, sweat: 0, mood: 0 });
      expect(w.sammy.pose.crank).toBe(w.sammy.pedals.angle);
    }
  });
});

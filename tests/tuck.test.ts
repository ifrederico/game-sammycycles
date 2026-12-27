import { describe, expect, it } from 'vitest';
import { Session } from '../src/game/Session.ts';
import { createPose } from '../src/physics/BicyclePhysics.ts';
import { PHYSICS, PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { Span } from '../src/physics/TerrainPhysics.ts';
import { SammyAnimator } from '../src/player/Animation.ts';
import type { SammyPose } from '../src/player/SammyArt.ts';
import { smoothstep } from '../src/utils/Math.ts';

const danger = (speed: number): number => smoothstep(PHYSICS.dangerFrom, PHYSICS.dangerFull, speed);

/** One long, even road of this steepness, ridden at the speed `speed` says for each second. */
const road = (slope: number, seconds: number, speed: (t: number) => number, see: (pose: SammyPose, sammy: SammyAnimator, t: number) => void): void => {
  const s = new Session();
  const sammy = new SammyAnimator();
  const pose = createPose();
  s.start({ mode: 'endless', seed: 3, stage: 0, stay: true, intro: false, auto: false, best: 0 });
  const { ground, platforms, pickups, features } = s.track;
  platforms.length = pickups.length = features.length = 0;
  ground.clear();
  ground.push(new Span().set(-500, -500 * slope, slope, 0, 9000, 9000 * slope, slope, 0));
  s.bike.spawn(s.track, 0, speed(0));
  sammy.reset();
  for (let i = 0; i < seconds * 60; i++) {
    const v = speed(i / 60);
    for (let k = 0; k < 2; k++) {
      s.bike.speed = v;
      s.step(PHYSICS_DT);
    }
    s.bike.pose(1, pose);
    sammy.update(s.bike, pose, 1 / 60, s.surfaceY(pose.cx, pose.cy), danger(v));
    see(sammy.pose, sammy, i / 60);
  }
};

/** How high his neck is over the pedals. */
const height = (p: SammyPose): number => p.hipY + Math.cos(p.lean) * (9.4 + p.stretch) - 2 * p.duck;

describe('Too fast for a bicycle', () => {
  it('he lies low, the lower the faster, uphill as well', () => {
    for (const slope of [-0.4, 0, 0.4]) {
      const at = [80, 145, 175, 205].map((kmh) => {
        let h = 0;
        road(slope, 3, () => kmh / 3.6, (p) => void (h = height(p)));
        return h;
      });
      expect(at[2], `slope ${slope}`).toBeLessThan(at[1]! - 4);
      expect(at[3], `slope ${slope}`).toBeLessThan(at[2]!);
      expect(at[3], `slope ${slope}`).toBeLessThan(at[0]! - 6);
    }
  });

  it('is not there on an ordinary ride, but everybody gets to see it', () => {
    // Half of the time a casual player rides slower than 125 km/h, and a tenth of it faster than 160. What is there all the time says nothing.
    expect(danger(130 / 3.6)).toBe(0);
    expect(danger(160 / 3.6)).toBeGreaterThan(0.3);
    expect(danger(160 / 3.6)).toBeLessThan(0.6);
    expect(danger(180 / 3.6)).toBeGreaterThan(0.6);
  });

  it('nobody pedals at 160', () => {
    let most = 0;
    road(0, 8, () => 160 / 3.6, (_, sammy, t) => void (t > 1 && (most = Math.max(most, sammy.pedals.drive))));
    expect(most).toBe(0);
  });

  it('he gets there and back again softly, even if the speed is gone at once', () => {
    let last = -1;
    let most = 0;
    road(0.2, 6, (t) => (t > 2 && t < 4 ? 55 : 20), (p) => {
      if (last >= 0) most = Math.max(most, Math.abs(height(p) - last));
      last = height(p);
    });
    expect(most).toBeGreaterThan(0.3);
    expect(most).toBeLessThan(1.6);
  });

  it('a foot loses its pedal now and then above 170, and always finds it again', () => {
    let lost = 0;
    let was = 0;
    let longest = 0;
    let off = 0;
    // After that the road goes over into hills again, and he flies.
    road(0, 13, () => 190 / 3.6, ({ kick }) => {
      if (kick > 0.5 && was <= 0.5) lost++;
      off = kick > 0.02 ? off + 1 / 60 : 0;
      longest = Math.max(longest, off);
      was = kick;
    });
    expect(lost).toBeGreaterThan(3);
    expect(lost).toBeLessThan(11);
    expect(longest).toBeLessThan(0.8);
    road(0, 10, () => 150 / 3.6, ({ kick, shimmy }) => {
      expect(kick).toBe(0);
      expect(Math.abs(shimmy)).toBeLessThan(0.05);
    });
  });
});

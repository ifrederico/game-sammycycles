import { describe, expect, it } from 'vitest';
import { BicyclePhysics, type Landing } from '../src/physics/BicyclePhysics.ts';
import { PHYSICS, PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { CHINATOWN } from '../src/world/Stages.ts';
import { DIVE, NONE, build, course } from './helpers.ts';

/** Drops a crouched rider from high up onto a gentle slope. The button comes up `early` seconds before touchdown. */
const touchdown = (early: number): Landing => {
  const world = build((r) => r.arc(8, -0.37).run(300));
  const drop = (release: number): { t: number; l: Landing } => {
    const bike = new BicyclePhysics();
    let l: Landing | null = null;
    bike.listener = { onLand: (_b, q) => (l = { ...q }) };
    bike.spawn(world, 20, 20);
    const cy = bike.cy + 6;
    Object.assign(bike, { mode: 'air', airborneAnnounced: true, cy, takeoffY: cy, vx: 20, vy: 0 });
    let t = 0;
    for (; !l && t < 4; t += PHYSICS_DT) bike.step(t < release ? DIVE : NONE, world);
    return { t, l: l! };
  };
  return drop(early > 0 ? drop(Infinity).t - early : Infinity).l;
};

describe('forgiveness', () => {
  it('still counts as crouched for a moment after letting go', () => {
    const held = touchdown(0);
    expect(held.quality).toBe('perfect');
    expect(held.angleError * (180 / Math.PI)).toBeGreaterThan(PHYSICS.perfectAngleDeg);
    expect(touchdown(0.05).quality).toBe('perfect');
    expect(touchdown(0.2).quality).not.toBe('perfect');
  });

  it('never makes a bounce off a taxi a bad thing', () => {
    let bounces = 0;
    for (const seed of [1, 2, 3, 4]) {
      const { track, gen } = course(seed, { startStage: CHINATOWN, intro: false, stay: true });
      for (let x = 0; x < 1500; x += 10) gen.update(x, true);
      for (const p of track.platforms) {
        if (p.kind !== 'taxi') continue;
        // Bumper, windscreen, roof and boot, at any speed.
        for (const [i, at] of [0.2, 1, 2.8, 4.6].entries()) {
          const bike = new BicyclePhysics();
          let thrown = false;
          let after = '';
          bike.listener = {
            onBounce: (b) => {
              bounces++;
              thrown = true;
              expect(b.vx).toBeGreaterThan(11);
              expect(b.vy).toBeGreaterThan(9);
            },
            onLand: (_b, l) => (after = l.quality),
            onCrash: (_b, c) => (after = c),
          };
          bike.spawn(track, p.x0 - 20, 12 + i * 6);
          bike.mode = 'air';
          bike.airborneAnnounced = true;
          bike.cx = p.x0 + at - 0.5;
          bike.cy = p.curve.y(p.x0 + at) + 2.2;
          bike.vx = 12 + i * 6;
          bike.vy = -9;
          for (let n = 0; n < 480 && !after; n++) bike.step(NONE, track);
          if (thrown) expect(['perfect', 'good', 'ok']).toContain(after);
        }
      }
    }
    expect(bounces).toBeGreaterThan(20);
  });
});

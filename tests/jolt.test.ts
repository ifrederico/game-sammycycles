import { describe, expect, it } from 'vitest';
import { BicyclePhysics, createPose } from '../src/physics/BicyclePhysics.ts';
import { PHYSICS } from '../src/physics/PhysicsConfig.ts';
import { SammyAnimator } from '../src/player/Animation.ts';
import { SammyArt } from '../src/player/SammyArt.ts';
import { flatWorld } from './helpers.ts';

interface Shot {
  hop: number;
  kick: number;
  both: number;
  hip: number;
  down: boolean;
}

/** Comes down on a level road with so many m/s and rides on for a second, picture by picture. `press`: from which picture on he holds the button, -1: he comes down with it. */
const landing = (into: number, { shaken = 0, press = Infinity, see = () => {} }: { shaken?: number; press?: number; see?: (sammy: SammyAnimator) => void } = {}): Shot[] => {
  const world = flatWorld();
  const bike = new BicyclePhysics();
  const sammy = new SammyAnimator();
  const pose = createPose();
  const step = (dive: boolean): void => {
    for (let i = 0; i < 2; i++) bike.step({ dive, lean: 0, boost: false }, world);
    bike.pose(1, pose);
    sammy.update(bike, pose, 1 / 60, 0, 0.6);
  };
  bike.spawn(world, 0, 38);
  for (let i = 0; i < 60; i++) step(false);
  Object.assign(bike, { mode: 'air', airborneAnnounced: true, airTime: PHYSICS.hopSeconds, cy: bike.cy + 1.5, vy: -into, peakY: bike.cy + 1.5 + (into * into) / (2 * PHYSICS.rollGravity), shaken, safeTime: 0 });
  while (bike.mode === 'air') step(press < 0);
  const shots: Shot[] = [];
  for (let i = 0; i < 60; i++) {
    step(i >= press);
    const { hop, kick, both, hipY } = sammy.pose;
    shots.push({ hop, kick, both, hip: hipY, down: sammy.downAgain() });
    see(sammy);
  }
  return shots;
};
const highest = (s: Shot[], of: 'hop' | 'kick' | 'both'): number => Math.max(...s.map((x) => x[of]));

describe('a landing that he survives', () => {
  it('makes the bicycle hop once more if his legs could not take it, and higher the harder it was', () => {
    expect(highest(landing(PHYSICS.shakeImpact - 3), 'hop')).toBe(0);
    const [hard, harder] = [landing(13.8), landing(15.3)];
    expect(highest(hard, 'hop')).toBeGreaterThan(3);
    expect(highest(harder, 'hop')).toBeGreaterThan(highest(hard, 'hop') + 0.5);
    for (const s of [hard, harder]) {
      expect(s.filter((x) => x.down)).toHaveLength(1);
      expect(highest(s, 'both')).toBe(0);
      // Over within six tenths of a second, and never by a leap in the picture.
      expect(s.slice(36).every((x) => x.hop === 0)).toBe(true);
      s.forEach((x, i) => i && expect(Math.abs(x.hop - s[i - 1]!.hop)).toBeLessThan(3));
    }
  });

  it('nearly throws him when he already sees stars: a hand and a foot come off, and find their places again', () => {
    const art = new SammyArt();
    const s = landing(20, {
      shaken: 0.35,
      see: (sammy) => {
        art.draw(sammy.pose);
        for (let i = 0; i < 128; i++) for (const [x, y] of [[i, 0], [i, 127], [0, i], [127, i]] as const) expect(art.bmp.get(x, y)).toBe(-1);
      },
    });
    expect(highest(s, 'hop')).toBeGreaterThan(7);
    expect(highest(s, 'both')).toBeGreaterThan(0.95);
    expect(highest(s, 'kick')).toBeGreaterThan(0.95);
    expect(s.slice(36).every((x) => x.hop === 0 && x.both === 0)).toBe(true);
    s.forEach((x, i) => i && expect(Math.abs(x.hop - s[i - 1]!.hop), `picture ${i}`).toBeLessThan(3));
  });

  it('is over at once when he presses something in the middle of it', () => {
    const s = landing(20, { shaken: 0.35, press: 12 });
    expect(s[11]!.hop).toBeGreaterThan(6);
    expect(s[17]!.hop).toBe(0);
    expect(s[17]!.both).toBe(0);
    expect(s.some((x) => x.down)).toBe(false);
    expect(s[17]!.hip).toBeLessThan(s[11]!.hip - 4);
  });

  it('only presses him down as long as he holds the button: the wheels stay on the road', () => {
    for (const shaken of [0, 0.35]) {
      const s = landing(20, { shaken, press: -1 });
      expect(highest(s, 'hop')).toBe(0);
      expect(Math.min(...s.slice(0, 8).map((x) => x.hip))).toBeLessThan(21);
      expect(s.filter((x) => x.down)).toHaveLength(1);
    }
  });
});

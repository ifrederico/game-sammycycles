import { describe, expect, it } from 'vitest';
import { PPM } from '../src/game/GameConfig.ts';
import { Session } from '../src/game/Session.ts';
import { createPose, type Landing } from '../src/physics/BicyclePhysics.ts';
import { PHYSICS } from '../src/physics/PhysicsConfig.ts';
import { stand } from '../src/player/Stand.ts';
import { wrapAngle } from '../src/utils/Math.ts';
import { casual, type Thumb } from './riders.ts';

/** Somebody with a phone in one hand, somebody who holds wherever it goes down, and nobody. */
const THUMBS: [string, (seed: number) => Thumb][] = [
  ['casual', casual],
  ['holding downhill', () => ({ bike, track }) => track.ground.slope(bike.cx + 2) < -0.02],
  ['never pressing', () => () => false],
];

/** Two minutes on the hills, step by step. Falls cost nothing. */
const ride = (seed: number, thumb: Thumb, see: (s: Session, landing: Landing | null) => void, seconds = 120): Session => {
  const s = new Session();
  s.start({ mode: 'endless', seed: seed * 7919, stage: 0, stay: false, intro: false, auto: false, best: 0 });
  let landing: Landing | null = null;
  s.listener = { onLand: (l) => void (landing = { ...l }) };
  while (s.time < seconds) {
    s.helmets = 3;
    s.input.dive = thumb(s);
    landing = null;
    s.step();
    see(s, landing);
  }
  return s;
};

const quantile = (a: number[], q: number): number => a.sort((x, y) => x - y)[Math.floor(a.length * q)]!;

describe('the wheels on the road', () => {
  it.each(THUMBS)('never leave it for a moment that nobody can see, unless he presses them down again himself (%s)', (_, thumb) => {
    let blinks = 0;
    let flights = 0;
    for (const seed of [1, 2, 3]) {
      let since = -1;
      let pressed = false;
      ride(seed, thumb(seed), ({ bike, track, time }) => {
        const plain = !bike.platform && !track.ground.isGap(bike.cx - 3) && !track.ground.isGap(bike.cx + 3);
        if (bike.mode === 'air') {
          if (since < 0) [since, pressed] = [plain ? time : Infinity, false];
          pressed ||= bike.diving;
        } else {
          if (bike.mode === 'ground' && plain && Number.isFinite(since) && since >= 0) time - since >= 0.05 ? flights++ : !pressed && blinks++;
          since = -1;
        }
      });
    }
    expect(flights).toBeGreaterThan(10);
    // In six minutes. There were hundreds of them.
    expect(blinks).toBeLessThan(5);
  });

  it('come off it the way they were on it: the picture does not jump', () => {
    /** Degrees by which the turning of the bicycle changes in the picture in which it takes off. */
    const jumps: number[] = [];
    for (const seed of [1, 2, 3]) {
      const pose = createPose();
      const last: { angle: number; mode: string }[] = [];
      let i = 0;
      ride(seed, casual(seed), (s) => {
        if (i++ % 2) return;
        s.bike.pose(1, pose);
        stand(pose, s);
        last.push({ angle: pose.angle, mode: s.bike.platform || s.bike.tip !== 0 ? 'other' : s.bike.mode });
        if (last.length > 3) last.shift();
        const [a, b, c] = last;
        if (c && a!.mode === 'ground' && b!.mode === 'ground' && c.mode === 'air') jumps.push(Math.abs(wrapAngle(c.angle - b!.angle) - wrapAngle(b!.angle - a!.angle)) * (180 / Math.PI));
      });
    }
    expect(jumps.length).toBeGreaterThan(60);
    expect(quantile(jumps, 0.5)).toBeLessThan(1);
    expect(quantile(jumps, 0.95)).toBeLessThan(4);
  });

  it('are off it for everybody or for nobody: what is told, heard and counted is a flight that can be seen', () => {
    let [told, skims] = [0, 0];
    for (const [, thumb] of THUMBS) for (const seed of [4, 5]) {
      let [told1, best] = [false, 0];
      ride(seed, thumb(seed), ({ bike }, landing) => {
        if (bike.mode === 'air') {
          told1 ||= bike.flies;
          best = bike.room;
          return;
        }
        // Two pixels of air under him, and he flies.
        if (landing) {
          expect([told1, best * PPM > 2]).toEqual([true, true]);
          if (landing.quality === 'perfect') expect(best).toBeGreaterThanOrEqual(PHYSICS.perfectMinHeight);
          told++;
        } else if (best > 0 && !told1 && bike.mode === 'ground') skims++;
        [told1, best] = [false, 0];
      });
    }
    expect(told).toBeGreaterThan(100);
    expect(skims).toBeGreaterThan(20);
  });
});

describe('a bad landing', () => {
  it('is paid for once: the hill behind the next crest is no second one', () => {
    let [bad, again] = [0, 0];
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      let last = -Infinity;
      ride(seed, casual(seed), ({ time }, landing) => {
        if (!landing || landing.impact < PHYSICS.shakeImpact) return;
        bad++;
        if (time - last < 0.6) again++;
        last = time;
      }, 180);
    }
    expect(bad).toBeGreaterThan(40);
    expect(again / bad).toBeLessThan(0.05);
  });

  it('teaches somebody casual in the first minute, and does not throw them', () => {
    let [falls, poor] = [0, 0];
    for (let seed = 1; seed <= 40; seed++) {
      const s = ride(seed, casual(seed), (_, landing) => void (landing?.quality === 'poor' && poor++), 60);
      falls += s.scoring.stats.falls;
    }
    expect(poor / 40).toBeGreaterThan(0.3);
    expect(falls).toBeLessThan(5);
  });
});

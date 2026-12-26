import { describe, expect, it } from 'vitest';
import { Session } from '../src/game/Session.ts';
import { BicyclePhysics, createPose, type Landing } from '../src/physics/BicyclePhysics.ts';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { SammyAnimator } from '../src/player/Animation.ts';
import { Autopilot } from '../src/player/Autopilot.ts';
import { NONE, flatWorld } from './helpers.ts';

/** How far the pedals are from level: 0 with one foot in front and one behind, 1 with one of them on top. */
const steepness = (angle: number): number => Math.abs(Math.cos(angle));

/** A real ride, watched picture by picture. `once` dives well for three hundred metres, and then lets it roll. `road` lets go as soon as he flies. */
const ride = (stage: number, seconds: number, thumb: 'pilot' | 'road' | 'once' | 'back' | 'front', see: (s: Session, sammy: SammyAnimator, landing: Landing | null) => void): void => {
  const s = new Session();
  const pilot = new Autopilot();
  const sammy = new SammyAnimator();
  const pose = createPose();
  s.start({ mode: 'endless', seed: 3, stage, stay: true, intro: false, auto: false, best: 0 });
  let landing: Landing | null = null;
  s.listener = { onLand: (l) => void (landing = { ...l }) };
  sammy.reset();
  for (let i = 0; i < seconds * 60; i++) {
    landing = null;
    for (let k = 0; k < 2; k++) {
      // On one wheel only once there are hills, or he would fall on the first level road.
      const far = s.bike.cx > 300;
      const { dive } = pilot.decide(s.bike, s.track, PHYSICS_DT);
      s.input.dive = dive && (thumb === 'pilot' || !far || (thumb === 'road' && s.bike.mode === 'ground'));
      s.input.lean = !far ? 0 : thumb === 'back' ? -1 : thumb === 'front' ? 1 : 0;
      s.helmets = 3;
      s.step(PHYSICS_DT);
    }
    s.bike.pose(1, pose);
    sammy.update(s.bike, pose, 1 / 60, s.surfaceY(pose.cx, pose.cy));
    see(s, sammy, landing);
  }
};

describe('Sammy\'s legs', () => {
  it('hold the pedals level while the button is down, in the hollow and in the air', () => {
    for (const stage of [0, 4, 6]) {
      let quiet = 0;
      let seen = 0;
      ride(stage, 30, 'pilot', (s, sammy) => {
        const { bike } = s;
        quiet = bike.mode === 'air' || bike.diving ? quiet + 1 : 0;
        if (quiet < 24 || bike.tip !== 0) return;
        seen++;
        expect(steepness(sammy.pose.crank), `stage ${stage} at ${bike.cx.toFixed(0)} m`).toBeLessThan(0.1);
      });
      expect(seen).toBeGreaterThan(300);
    }
  });

  it('push a few times on a flat road and then let it roll, and never turn backwards by more than a little', () => {
    const { pedals } = new SammyAnimator();
    const bike = { mode: 'ground', diving: false, boosting: false, spurt: false, pedalling: true, speed: 11, slopeAngle: 0, stumbleTime: 0, tip: 0 };
    pedals.reset();
    const pushes: number[] = [];
    const rolls: number[] = [];
    let from = pedals.angle;
    let still = 0;
    for (let i = 0; i < 60 * 40; i++) {
      const was = pedals.angle;
      pedals.update(bike as never, 1 / 60);
      if (pedals.angle < was - 1) from -= was - pedals.angle;
      else expect(pedals.angle).toBeGreaterThan(was - 0.1);
      if (pedals.rate < 1) {
        if (still === 0 && i > 60) pushes.push((pedals.angle - from) / Math.PI);
        still++;
      } else if (still > 0) {
        expect(steepness(was)).toBeLessThan(0.1);
        rolls.push(still / 60);
        from = was;
        still = 0;
      }
    }
    expect(pushes.length).toBeGreaterThan(8);
    for (const n of pushes.slice(1)) {
      expect(n).toBeGreaterThan(3.8);
      expect(n).toBeLessThan(8.3);
    }
    for (const t of rolls.slice(1)) {
      expect(t).toBeGreaterThan(0.3);
      expect(t).toBeLessThan(1.1);
    }
  });

  it('swallow a landing: deepest about a tenth of a second later, deeper after a hard one, and up again', () => {
    const deep: { hard: number; at: number; px: number; back: number }[] = [];
    for (let stage = 0; stage < 10; stage++) {
      let track: number[] | null = null;
      let hard = 0;
      ride(stage, 150, 'once', (s, sammy, landing) => {
        if (landing) {
          track = [];
          hard = landing.impact;
        }
        if (!track) return;
        if (s.bike.mode !== 'ground' || s.bike.tip !== 0) track = null;
        else if (track.push(sammy.pose.hipY) === 40) {
          const low = Math.min(...track.slice(0, 20));
          deep.push({ hard, at: track.indexOf(low) / 60, px: track[0]! - low, back: Math.max(...track.slice(track.indexOf(low))) - low });
          track = null;
        }
      });
    }
    // After a gentle one he is already busy with the next thing.
    const hits = deep.filter((d) => d.hard > 3);
    expect(hits.length).toBeGreaterThan(14);
    const middle = hits.map((d) => d.at).sort((a, b) => a - b)[Math.floor(hits.length / 2)]!;
    expect(middle).toBeGreaterThan(0.06);
    expect(middle).toBeLessThan(0.2);
    // On a ride most landings are alike. So here is the same one from three heights.
    const lowest = [0.3, 2, 8].map((above) => {
      const world = flatWorld(300);
      const [bike, sammy, pose] = [new BicyclePhysics(), new SammyAnimator(), createPose()];
      bike.spawn(world, 20, 20);
      sammy.reset();
      Object.assign(bike, { mode: 'air', airborneAnnounced: true, airTime: 0.5, vx: 20, vy: 0, cy: bike.cy + above, peakY: bike.cy + above });
      let low = Infinity;
      for (let t = 0, down = 0; down < 0.4 && t < 3; t += 1 / 60) {
        for (let k = 0; k < 2; k++) bike.step(NONE, world);
        bike.pose(1, pose);
        sammy.update(bike, pose, 1 / 60, 0);
        if (bike.mode !== 'ground') continue;
        down += 1 / 60;
        low = Math.min(low, sammy.pose.hipY);
      }
      return low;
    }) as [number, number, number];
    expect(lowest[0]).toBeGreaterThan(lowest[1] + 0.5);
    expect(lowest[1]).toBeGreaterThan(lowest[2] + 0.5);
    // A soft one ends in the saddle, and there he stays.
    for (const h of hits) if (h.at < 0.2 && h.hard > 5) expect(h.back).toBeGreaterThan(1);
  });

  it('push the bicycle away under him on a long flight, and stay soft over a small hop', () => {
    const long: number[] = [];
    const small: number[] = [];
    // Far flies who dives, and over small hops goes who only rolls.
    for (const thumb of ['road', 'once'] as const) for (const stage of [0, 5, 6, 7, 8]) {
      let rise = 0;
      let high = 0;
      let time = 0;
      // Seconds on the road before he took off: a crest that he only brushes does not end a long flight.
      let road = 0;
      ride(stage, 40, thumb, ({ bike }, sammy) => {
        if (bike.mode === 'air' && bike.tip === 0) {
          if (time === 0) rise = bike.vy;
          time += 1 / 60;
          if (time < 0.35) high = Math.max(high, sammy.pose.hipY);
          return;
        }
        if (time > 0.8 && rise > 11) long.push(high);
        else if (time > 0.25 && time < 0.5 && rise < 7.5 && road > 0.2) small.push(high);
        road = time ? 0 : road + 1 / 60;
        time = high = 0;
      });
    }
    expect(long.length).toBeGreaterThan(4);
    expect(small.length).toBeGreaterThan(2);
    expect(Math.min(...long)).toBeGreaterThan(29);
    // 28 is how high he stands on the pedals. Over a small hop he never goes higher.
    expect(Math.max(...small)).toBeLessThan(28.1);
  });

  it('never let a foot jump from in front of him to behind him when a wheel comes down', () => {
    for (const thumb of ['back', 'front'] as const) {
      let x = 0;
      let y = 0;
      let most = 0;
      for (const stage of [0, 4, 8]) {
        let fresh = true;
        ride(stage, 30, thumb, ({ bike }, { pose }) => {
          const nx = pose.kick * pose.kickX;
          const ny = pose.kick * pose.kickY;
          if (bike.mode === 'crash' || pose.posed > 0) fresh = true;
          else {
            if (!fresh) most = Math.max(most, Math.hypot(nx - x, ny - y));
            fresh = false;
          }
          x = nx;
          y = ny;
        });
      }
      expect(most, thumb).toBeGreaterThan(1);
      expect(most, thumb).toBeLessThan(6.5);
    }
  });
});

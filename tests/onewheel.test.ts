import { describe, expect, it } from 'vitest';
import { Effects, type Stagehands } from '../src/game/Effects.ts';
import { whyFell } from '../src/game/Falls.ts';
import { BOOST_FROM, GAME, NERVE, POINTS } from '../src/game/GameConfig.ts';
import { Session, type SessionListener } from '../src/game/Session.ts';
import { BicyclePhysics, createPose, type CrashCause, type Forecast } from '../src/physics/BicyclePhysics.ts';
import { BIKE, PHYSICS, PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { Span, type RideWorld } from '../src/physics/TerrainPhysics.ts';
import { noSkills } from '../src/player/Coach.ts';
import { Platform } from '../src/physics/TerrainPhysics.ts';
import { roomFor } from '../src/physics/Tumble.ts';
import { SammyAnimator } from '../src/player/Animation.ts';
import { SammyArt } from '../src/player/SammyArt.ts';
import { Player, Recorder } from '../src/replay/Tape.ts';
import { lookFrom } from '../src/systems/Progression.ts';
import { Rng } from '../src/utils/Random.ts';
import { STAGES, TOUR } from '../src/world/Stages.ts';
import { build, course, flatWorld } from './helpers.ts';
import { casual, good, late, stateOf } from './riders.ts';

const DEG = Math.PI / 180;

const rider = (world: RideWorld, speed = 20): BicyclePhysics => {
  const bike = new BicyclePhysics();
  bike.spawn(world, 0, speed);
  return bike;
};

/** Leans for some seconds, or as `lean` says. `see` looks on after every step. */
const lean = (bike: BicyclePhysics, world: RideWorld, seconds: number, way: number | ((t: number) => number), see: (t: number) => void = () => {}): void => {
  for (let i = 1; i <= Math.round(seconds / PHYSICS_DT); i++) {
    const t = i * PHYSICS_DT;
    bike.step({ dive: false, lean: typeof way === 'number' ? way : way(t), boost: false }, world);
    see(t);
  }
};

/** Off a level road and down on it again after so many seconds. */
const jump = (bike: BicyclePhysics, seconds: number): void => {
  bike.vy = (PHYSICS.gravity * seconds) / 2;
  (bike as unknown as { beginAir(): void }).beginAir();
};

/** Somebody who has come round this far, and lets go now, lies along his way when the road comes. */
const seen = (bike: BicyclePhysics): boolean => bike.mode === 'air' && Math.abs(bike.airTurn) > 0.75 * 2 * Math.PI;

/** How far the tyre one can see is above a level road at height 0. */
const tyre = (b: BicyclePhysics, front: boolean): number =>
  b.cy + (front ? BIKE.axleX : -BIKE.axleX) * Math.sin(b.angle) - (BIKE.comHeight - BIKE.axleY) * Math.cos(b.angle) - BIKE.axleY;

/** A ride on a bare road that climbs `deg` degrees. */
const bare = (listener: SessionListener = {}, speed = 20, deg = 0): Session => {
  const s = new Session();
  s.start({ mode: 'endless', seed: 5, stage: 0, stay: true, intro: false, auto: false, best: 0 });
  const { track, bike } = s;
  for (const list of [track.platforms, track.loops, track.pickups, track.features]) list.length = 0;
  const m = Math.tan(deg * DEG);
  track.ground.clear();
  track.ground.push(new Span().set(-200, -200 * m, m, 0, 5000, 5000 * m, m, 0));
  bike.spawn(track, 0, speed);
  bike.safeTime = 0;
  s.listener = listener;
  return s;
};

const go = (s: Session, seconds: number, way: number, until: () => boolean = () => false): void => {
  s.input.lean = way;
  for (let i = 0; i < seconds * 120 && !until(); i++) s.step();
};

describe('a wheelie', () => {
  it('begins in the very next picture and stands after a third of a second', () => {
    const world = flatWorld();
    const bike = rider(world);
    lean(bike, world, 1 / 60, -1);
    expect(bike.tip).toBeGreaterThan(0.02);
    lean(bike, world, 0.3, -1);
    expect(bike.tip / DEG).toBeGreaterThan(30);
    lean(bike, world, 0.3, -1);
    expect(Math.abs(bike.tip / DEG - PHYSICS.wheelieAngleDeg)).toBeLessThan(2);
    expect(bike.frontGrounded).toBe(false);
    expect(bike.rearGrounded).toBe(true);
  });

  it('keeps the other wheel on the road all the time, back or front', () => {
    for (const way of [-1, 1]) {
      const world = flatWorld();
      const bike = rider(world);
      let worst = 0;
      lean(bike, world, 1.5, way, () => (worst = Math.max(worst, Math.abs(tyre(bike, way > 0)))));
      expect(worst, `leaning ${way}`).toBeLessThan(0.04);
      expect(tyre(bike, way < 0)).toBeGreaterThan(0.9);
    }
  });

  it('works on the front wheel, too', () => {
    const world = flatWorld();
    const bike = rider(world);
    lean(bike, world, 0.65, 1);
    expect(Math.abs(-bike.tip / DEG - PHYSICS.noseAngleDeg)).toBeLessThan(2);
    expect(bike.rearGrounded).toBe(false);
    expect(bike.frontGrounded).toBe(true);
    expect(bike.oneWheel).toBeGreaterThan(8);
  });

  it('costs some speed, so that it is not simply always better', () => {
    const world = flatWorld();
    const speeds = [0, -1, 1].map((way) => {
      const bike = rider(world);
      lean(bike, world, 1.8, way);
      return bike.speed;
    });
    for (const v of speeds.slice(1)) {
      expect(v).toBeLessThan(speeds[0]! - 1.5);
      expect(v).toBeGreaterThan(speeds[0]! - 4);
    }
  });

  it('ends with a slap on the road soon after he lets go', () => {
    const world = flatWorld();
    const bike = rider(world);
    const heard: string[] = [];
    let force = 0;
    bike.listener = {
      onWheel: (_, front, up, f) => {
        heard.push(`${front ? 'front' : 'back'} ${up ? 'up' : 'down'}`);
        if (!up) force = f;
      },
    };
    lean(bike, world, 0.8, -1);
    let down = 0;
    lean(bike, world, 0.5, 0, (t) => {
      if (!down && bike.tip === 0) down = t;
    });
    expect(heard).toEqual(['front up', 'front down']);
    expect(force).toBeGreaterThan(2);
    expect(down).toBeGreaterThan(0.1);
    expect(down).toBeLessThan(0.35);
    expect(bike.mode).toBe('ground');
  });

  it('goes over for whoever only holds on, and lasts for whoever gives way now and then', () => {
    for (const way of [-1, 1]) {
      for (const careful of [false, true]) {
        const world = flatWorld(4000);
        const bike = rider(world);
        let over = 0;
        let most = 0;
        bike.listener = { onCrash: () => void over++ };
        let rest = 0;
        lean(bike, world, 14, () => {
          if (over) return 0;
          bike.speed = 20;
          if (careful && rest <= 0 && bike.teeter > 0.3) rest = 0.13;
          rest -= PHYSICS_DT;
          return rest > 0 ? 0 : way;
        }, () => (most = Math.max(most, bike.oneWheel)));
        if (careful) {
          expect(over).toBe(0);
          expect(most).toBeGreaterThan(200);
        } else {
          expect(over).toBeGreaterThan(0);
          // It takes a while: a short one is always safe.
          expect(most).toBeGreaterThan(45);
          expect(most).toBeLessThan(110);
        }
      }
    }
  });

  it('goes on over a bump and a small hop, and not a metre is lost', () => {
    for (const way of [-1, 1]) {
      for (const seconds of [0.1, 0.2, 0.3, 0.35]) {
        const world = flatWorld(4000);
        const bike = rider(world);
        const where = `leaning ${way}, ${seconds} s in the air`;
        let [flips, turned] = [0, 0];
        bike.listener = { onCrash: () => expect.unreachable(`fell ${where}`), onLand: (_, l) => void (flips += l.flips) };
        lean(bike, world, 0.6, way);
        const metres = bike.oneWheel;
        jump(bike, seconds);
        lean(bike, world, seconds + 0.45, way, () => (turned = Math.max(turned, Math.abs(bike.angle))));
        expect(flips, where).toBe(0);
        // The wheel stays where it was.
        expect(turned, where).toBeLessThan(1.1);
        expect(-bike.tip * way, where).toBeGreaterThan(0.3);
        expect(bike.oneWheel, where).toBeGreaterThan(metres + 5);
      }
    }
  });

  it('is the beginning of a flip on every real jump: whoever goes on holding turns over, and whoever lets go at the lip lies along his way', () => {
    for (const way of [-1, 1]) {
      for (const seconds of [0.6, 0.75, 1, 1.2, 1.5]) {
        for (const nerve of [0.05, 0.1, 9]) {
          const world = flatWorld(4000);
          const bike = rider(world);
          const falls: CrashCause[] = [];
          let [flips, still, up] = [0, 0, 0];
          bike.listener = { onCrash: (_, c) => void falls.push(c), onLand: (_, l) => void (flips += l.flips) };
          lean(bike, world, 0.6, way);
          jump(bike, seconds);
          let enough = false;
          lean(bike, world, seconds + 0.1, () => {
            // So long after it has become a jump, or as soon as he sees that he is round.
            if (bike.mode === 'air' && bike.room > 0.5) up += PHYSICS_DT;
            enough ||= up > nerve || seen(bike);
            return enough || falls.length ? 0 : way;
          }, () => {
            // Up there on one wheel, as if there were a road under it: that is nowhere to be seen.
            if (bike.mode === 'air' && bike.room > 0.5 && Math.abs(bike.angVel) < 1.5 && Math.min(...[0, Math.atan2(bike.vy, bike.vx)].map((a) => Math.abs(Math.sin(bike.angle - a)))) > 0.3) still += PHYSICS_DT;
          });
          const where = `leaning ${way}, ${seconds} s in the air, lets go after ${nerve} s`;
          expect(still, where).toBeLessThan(0.155);
          if (nerve < 1) expect([flips, falls], where).toEqual([0, []]);
          else if (seconds < 0.7) expect(falls, where).toEqual(['flip']);
          else if (seconds >= 1) expect([flips, falls], where).toEqual([-way, []]);
        }
      }
    }
  });

  it('needs a new pull after he has fallen', () => {
    for (const way of [-1, 1]) {
      const s = bare();
      go(s, 5, way, () => s.phase === 'down');
      expect(s.phase).toBe('down');
      go(s, 2, way);
      expect([s.scoring.stats.falls, s.phase, s.bike.tip]).toEqual([1, 'riding', 0]);
      go(s, 0.05, 0);
      go(s, 0.4, way);
      expect(-s.bike.tip * way).toBeGreaterThan(0.3);
    }
  });

  it('is what a lean in the last moment before the landing means. Any earlier, and it is the beginning of a flip that nobody can finish', () => {
    for (const way of [-1, 1]) {
      for (const before of [0.03, 0.06, 0.09, 0.25, 0.35, 0.45]) {
        const world = flatWorld();
        const bike = rider(world);
        const falls: CrashCause[] = [];
        const landed: string[] = [];
        bike.listener = { onCrash: (_, c) => void falls.push(c), onLand: (_, l) => void landed.push(l.quality) };
        jump(bike, 1.2);
        lean(bike, world, 1.5, (t) => (t > 1.2 - before && !falls.length ? way : 0));
        const where = `leaning ${way} ${before} s before the landing`;
        expect(falls, where).toEqual(before < 0.1 ? [] : ['flip']);
        if (before < 0.1) expect(-bike.tip * way, where).toBeGreaterThan(0.3);
        expect(landed, where).not.toContain('perfect');
      }
    }
  });

  it('is paid by the metre when the wheel is down again, but not after a fall', () => {
    const paid: [number, boolean, number][] = [];
    const s = bare({ onOneWheel: (m, back, points) => void paid.push([m, back, points]) });
    go(s, 1.4, -1);
    const before = s.scoring.stats.score;
    go(s, 1, 0);
    go(s, 1, 1);
    go(s, 1, 0);
    expect(paid.map((p) => p[1])).toEqual([true, false]);
    expect(paid[0]![0]).toBeGreaterThan(20);
    // Every metre pays a little, and up to thirty times as much close to the edge.
    const flat = Math.floor(paid[0]![0]) * POINTS.wheeliePerMetre;
    expect(paid[0]![2]).toBeGreaterThan(flat);
    expect(paid[0]![2]).toBeLessThan(flat * (1 + NERVE));
    expect(s.scoring.stats.score).toBeGreaterThan(before + paid[0]![2] - 1);
    expect(s.scoring.stats.longestWheelie).toBeCloseTo(paid[0]![0], 5);
    expect(s.scoring.stats.longestNose).toBeCloseTo(paid[1]![0], 5);
    paid.length = 0;
    let over = 0;
    s.listener.onCrash = () => void over++;
    go(s, 9, -1, () => over > 0);
    go(s, 1, 0);
    expect(over).toBe(1);
    expect(paid).toEqual([]);
  });

  it('is worth more to whoever holds on: twice as long is far more than twice the points, and dabbing is not worth much', () => {
    /** Points for every metre on one wheel, for somebody who lets go after so many seconds, again and again. */
    const worth = (seconds: number, way: number): number => {
      let [metres, points] = [0, 0];
      const s = bare({ onOneWheel: (m, _, p) => { metres += m; points += p / s.scoring.multiplier; } });
      for (let i = 0; i < 6; i++) {
        go(s, seconds, way);
        go(s, 0.8, 0);
      }
      expect(s.scoring.stats.falls).toBe(0);
      return points / metres;
    };
    for (const way of [-1, 1]) {
      const [dab, long] = [worth(0.7, way), worth(1.9, way)];
      expect(long).toBeGreaterThan(2 * dab);
    }
    // And the front wheel, which is harder, is worth more than the back one.
    expect(worth(1.5, 1)).toBeGreaterThan(1.2 * worth(1.5, -1));
  });

  it('is not paid for a knock on the way to a fall: only for a wheel that he puts down himself', () => {
    let [falls, knocks, early] = [0, 0, 0];
    // Wheels that knock are rare. It takes all kinds of thumbs to see a few of them.
    for (const [seed, thumb] of [[7920, good], [7920, casual], [7920, late], [7921, good], [7921, late], [7922, good], [7922, casual], [7923, late]] as const) for (const [, stage] of PLACES) for (const way of [-1, 1]) {
      const s = new Session();
      s.start({ mode: 'endless', seed, stage, stay: true, intro: false, auto: false, best: 0 });
      s.helmets = Infinity;
      let [paid, fell, ledge] = [0, false, 0];
      s.listener = {
        // Hard enough to shake him. After a short hop that is not a rough landing yet.
        onLand: (l) => void (l.impact > PHYSICS.shakeImpact && knocks++),
        onCrash: () => (fell = true),
        // Pulled up onto the far edge of a hole, or into a loop, he has both wheels down, and may keep his metres. That is no knock.
        onLedge: () => (ledge = s.time),
        // And what he has ridden is his as soon as a flip begins.
        onOneWheel: () => void (s.time !== ledge && s.bike.mode === 'ground' && paid++),
      };
      const ride = thumb(seed);
      for (let i = 0; i < 8; i++) {
        s.input.lean = 0;
        for (let t = 0; t < 4 || s.bike.mode !== 'ground' || s.phase !== 'riding'; t += PHYSICS_DT) {
          s.input.dive = ride(s);
          s.step();
        }
        [paid, fell] = [0, false];
        s.input.dive = false;
        s.input.lean = way;
        for (let t = 0; t < 8 && !fell; t += PHYSICS_DT) s.step();
        if (fell) falls++;
        early += paid;
      }
    }
    expect(falls).toBeGreaterThan(90);
    expect(knocks).toBeGreaterThan(20);
    expect(early).toBe(0);
  });
});

describe('a flip', () => {
  interface Flown { flips: number; tip: number; fast: number; tuck: number; turn: number; quality: string; falls: CrashCause[] }
  /** Rides on the level for a second, flies for so many, and does with his thumb what `press` says. Second 0 is the lip. */
  const fly = (seconds: number, press: (t: number) => number, dive: (t: number) => boolean = () => false, see: (t: number, bike: BicyclePhysics) => void = () => {}): Flown => {
    const world = flatWorld();
    const bike = rider(world, 30);
    const out: Flown = { flips: 0, tip: 0, fast: 0, tuck: 0, turn: 0, quality: '', falls: [] };
    let down = 0;
    bike.listener = {
      onLand: (_, l) => {
        out.flips += l.flips;
        out.quality ||= l.quality;
      },
      onCrash: (_, c) => void out.falls.push(c),
    };
    for (let i = -120; i < (seconds + 0.5) * 120 && !out.falls.length; i++) {
      const t = i * PHYSICS_DT;
      if (i === 0) jump(bike, seconds);
      bike.step({ dive: dive(t), lean: press(t), boost: false }, world);
      see(t, bike);
      if (bike.mode === 'air') {
        out.fast = Math.max(out.fast, Math.abs(bike.angVel));
        out.tuck = Math.max(out.tuck, bike.tuck);
        out.turn = bike.airTurn;
      } else if (t > 0.1 && (down += PHYSICS_DT) < 0.3 && Math.abs(bike.tip) > Math.abs(out.tip)) out.tip = bike.tip;
    }
    return out;
  };
  const from = (start: number, seconds: number, way: number) => (t: number): number => (t > start && t < start + seconds ? way : 0);

  it('begins with the finger and ends with it: he turns at once, slows down at once, and the longer he holds, the further he is round', () => {
    const ways = [-1, 1].map((way) => {
      const turned: number[] = [];
      for (const hold of [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1, 1.2, 1.4, 1.6]) {
        let [starts, slows, at, top] = [9, 9, 0, 0];
        fly(3, from(0.3, hold, way), undefined, (t, bike) => {
          const spin = -way * bike.angVel;
          if (t > 0.3 && spin > 1) starts = Math.min(starts, t - 0.3);
          if (t > 0.3 && t < 0.3 + hold) [at, top] = [-way * bike.airTurn, spin];
          else if (t > 0.3 && t < 1.99 && spin < top * 0.95) slows = Math.min(slows, t - 0.3 - hold);
        });
        expect(starts, `${way}, ${hold} s`).toBeLessThan(0.05);
        expect(slows, `${way}, ${hold} s`).toBeLessThan(0.05);
        turned.push(at);
      }
      for (let i = 1; i < turned.length; i++) expect(turned[i]! - turned[i - 1]!).toBeGreaterThan(0.5);
      return turned;
    });
    // Back and front are the same turn, but for the nose that was up a little at the lip.
    ways[0]!.forEach((turned, i) => expect(Math.abs(turned - ways[1]![i]!)).toBeLessThan(1.5));
  });

  it('has one pace, and whoever is round and still holds on pulls himself in and turns quicker, but never quicker than that', () => {
    for (const way of [-1, 1]) {
      // Whoever wants one turn and lets go in time has nothing to do with it, on a short jump and on a long one.
      for (const [seconds, hold] of [[1, 0.6], [1, 0.7], [1.2, 0.65], [1.5, 0.7]] as const) {
        const one = fly(seconds, from(0, hold, way));
        expect(one, `${hold} s of ${seconds}`).toMatchObject({ flips: -way, falls: [] });
        // To the front he begins to pull himself in a little sooner: nothing of that can be seen yet.
        expect(one.tuck, `${hold} s of ${seconds}`).toBeLessThanOrEqual(way < 0 ? 0 : 0.2);
        expect(Math.abs(one.fast - PHYSICS.spinCalm)).toBeLessThan(0.1);
      }
      const long = fly(2, from(0.1, 1.4, way));
      expect(long.tuck).toBe(1);
      expect(Math.abs(long.fast - PHYSICS.spinTuck)).toBeLessThan(0.1);
      expect(long.fast).toBeLessThanOrEqual(PHYSICS.spinTuck);
      // He pulls himself in when he is as good as round, and is open again soon after he has let go.
      let [begins, small, open] = [0, 9, 9];
      fly(2, from(0.1, 1.2, way), undefined, (t, bike) => {
        if (bike.tuck > 0) begins ||= Math.abs(bike.airTurn);
        if (bike.tuck === 1) small = Math.min(small, t - 0.1);
        if (t > 1.3 && bike.tuck === 0) open = Math.min(open, t - 1.3);
      });
      expect(begins).toBeGreaterThan((way < 0 ? 0.8 : 0.74) * 2 * Math.PI);
      expect(begins).toBeLessThan(2 * Math.PI);
      expect(small).toBeLessThan(1);
      expect(open).toBeLessThan(0.2);
    }
  });

  it('comes round for whoever lets go after half of it, and swings back before', () => {
    for (const way of [-1, 1]) {
      for (const hold of [0.05, 0.1, 0.2, 0.3]) expect(fly(2, from(0, hold, way)), `${hold} s`).toMatchObject({ flips: 0, tip: 0, falls: [] });
      for (const hold of [0.55, 0.65, 0.75, 0.85]) expect(fly(1.4, from(0, hold, way)), `${hold} s`).toMatchObject({ flips: -way, tip: 0, falls: [] });
      // The other button turns him the other way, at any time.
      expect(fly(2, (t) => from(0, 0.4, way)(t) || from(0.4, 0.4, -way)(t)).flips).toBe(0);
      expect(fly(2, (t) => from(0, 0.75, way)(t) || from(1, 0.65, -way)(t)).flips).toBe(2 * way);
    }
  });

  it('is clean for whoever lets go in time, for about a quarter of a second, and a fall for whoever is much too early or too late', () => {
    for (const way of [-1, 1]) {
      const when = (seconds: number, turns: number, rough: boolean): number => {
        let n = 0;
        for (let hold = 0; hold < seconds; hold += PHYSICS_DT) {
          const { flips, quality, falls } = fly(seconds, from(-0.001, hold, way));
          if (!falls.length && flips === -way * turns && (rough || quality !== 'poor')) n += PHYSICS_DT;
        }
        return n;
      };
      expect(when(1, 1, false)).toBeGreaterThan(0.2);
      expect(when(1, 1, false)).toBeLessThan(0.42);
      expect(when(1.2, 1, false)).toBeGreaterThan(0.3);
      // Two are harder, and to the front a little more so: there the nose has to come over the hill first.
      expect(when(1.5, 2, true)).toBeGreaterThan(0.2);
      expect(when(1.6, 2, true)).toBeGreaterThan(0.2);
      expect(when(1.6, 2, true)).toBeLessThan(0.45);
      // Half round when the road comes, or on his way into the next one.
      for (const [seconds, hold] of [[0.8, 0.4], [0.9, 0.44], [1, 0.97], [1.2, 1.1]] as const) expect(fly(seconds, from(0, hold, way)).falls, `${hold} s of ${seconds}`).toEqual(['flip']);
    }
  });

  it('is two on a jump of a second and a half, for whoever holds on for long enough, back and front', () => {
    for (const way of [-1, 1]) {
      for (const seconds of [1.5, 1.6, 1.7]) expect(fly(seconds, from(0, 1.38, way)), `${seconds} s`).toMatchObject({ flips: -2 * way, falls: [] });
      expect(fly(1.7, from(0, 0.8, way))).toMatchObject({ flips: -way, falls: [] });
    }
  });

  it('forgives nobody who never lets go: he is still turning when the road comes, however long the flight was', () => {
    for (const way of [-1, 1]) {
      for (let seconds = 0.6; seconds < 2.05; seconds += 0.02) {
        for (const start of [-0.5, -0.05, 0]) {
          const { falls, quality } = fly(seconds, (t) => (t > start ? way : 0));
          expect([falls, quality], `${way}, ${seconds.toFixed(2)} s`).toEqual([['flip'], '']);
        }
      }
    }
  });

  it('is never perfect with a swing in it, and neither is what is left of one', () => {
    // Down a slope along which he falls, as straight as can be, but turning.
    const world = build((r) => r.flat(100).arc(20, -Math.tan(25 * DEG)).run(900));
    const down = (spin: number, turned: boolean): string => {
      const bike = rider(world, 24);
      const slope = -25 * DEG;
      let quality = '';
      bike.listener = { onLand: (_, l) => (quality = l.quality), onCrash: (_, c) => (quality = c) };
      Object.assign(bike, { mode: 'air', cx: 200, cy: world.ground.y(200) + 1.6, vx: 24 * Math.cos(slope), vy: 24 * Math.sin(slope) - 3, airTime: 1, room: 4, height: 4, airborneAnnounced: true, peakY: world.ground.y(200) + 9, angle: slope, angVel: spin, turned });
      while (!quality) bike.step({ dive: false, lean: 0, boost: false }, world);
      return quality;
    };
    expect(down(0, true)).toBe('perfect');
    expect(down(0, false)).toBe('perfect');
    for (const spin of [-9, 9]) expect(down(spin, true)).not.toBe('perfect');
  });

  it('has no time over a hole that he only just clears, as the one in the bridge at 50 km/h: held it is a fall, and let go early it is nothing', () => {
    let tried = 0;
    let [held, fell] = [0, 0];
    for (const startStage of [1, 8, 0]) for (const seed of [2, 3, 5]) {
      const { track, gen } = course(seed, { startStage, intro: false });
      for (let x = 0; x < 1100; x += 20) gen.update(x);
      for (const hole of track.features.filter((f) => f.kind === 'gap' && f.x0 > 40 && f.x0 < 1050)) {
        for (const kmh of [48, 51, 55]) for (const way of [-1, 1]) for (const hold of [0, 0.08, 9]) {
          const bike = new BicyclePhysics();
          const where = `${STAGES[startStage]!.id}, hole at ${hole.x0.toFixed(0)} m, ${kmh} km/h, ${way}, ${hold} s`;
          const falls: CrashCause[] = [];
          bike.listener = { onLand: (_, l) => expect(l.flips, where).toBe(0), onCrash: (_, c) => void falls.push(c) };
          bike.spawn(track, hole.x0 - 3, kmh / 3.6);
          let air = 0;
          for (let i = 0; i < 240 && !falls.length && (bike.mode === 'air' || bike.cx < hole.x0 + 1); i++) {
            if (bike.mode === 'ground') bike.speed = kmh / 3.6;
            bike.step({ dive: false, lean: bike.mode === 'air' && bike.airTime < hold ? way : 0, boost: false }, track);
            if (bike.mode === 'air') air = bike.airTime;
          }
          if (hold === 0 && falls.length) break;
          if (hold < 1) expect(falls, where).toEqual([]);
          else if (air > 0.45) {
            held++;
            if (falls.length) fell++;
          }
          tried++;
        }
      }
    }
    expect(tried).toBeGreaterThan(60);
    expect(fell / held).toBeGreaterThan(0.9);
  });

  it('can be learned: a hand that lets go when he is nearly round lands almost every one of them, on every hill, soft at the lip and never above the limit', () => {
    const tops: number[] = [];
    let [tried, landed, askew] = [0, 0, 0];
    const sees: Forecast = { x: 0, y: 0, slope: 0, time: 0, perfect: false, rough: false };
    for (const [seed, thumb] of [[7920, good], [7921, casual], [7922, late]] as const) for (const [, stage] of PLACES) {
      const s = new Session();
      s.start({ mode: 'endless', seed, stage, stay: true, intro: false, auto: false, best: 0 });
      s.helmets = Infinity;
      const { bike } = s;
      const ride = thumb(seed);
      let [way, jumps, round, before] = [1, false, false, 0];
      s.listener = {
        onLand: (l) => {
          if (jumps && l.flips === -way) landed++;
          jumps = false;
        },
        onCrash: (c) => {
          if (jumps && c === 'flip') askew++;
          jumps = false;
        },
      };
      for (let i = 0; i < 60 * 120; i++) {
        if (bike.mode === 'air' && bike.airTime < 0.02 && !jumps) {
          // Long enough by any measure.
          jumps = bike.forecast(s.track, sees) && sees.time > 1.1 && bike.vy > 6;
          way = -way;
          round = false;
          if (jumps) tried++;
        }
        if (bike.mode !== 'air') jumps = false;
        round ||= -way * (bike.angle - sees.slope) > 2 * Math.PI - 1.4;
        s.input.lean = jumps && !round ? way : 0;
        // Nobody pulls himself down while he is upside down.
        s.input.dive = ride(s) && (!jumps || (round && Math.abs(bike.angVel) < 2));
        s.step();
        if (jumps && bike.mode === 'air') {
          tops.push(Math.abs(bike.angVel));
          expect(Math.abs(bike.angVel - before)).toBeLessThan((PHYSICS.spinUp * (PHYSICS.spinTuck + 6)) / 110);
        }
        before = bike.angVel;
      }
    }
    expect(tried).toBeGreaterThan(200);
    expect(Math.max(...tops)).toBeLessThanOrEqual(PHYSICS.spinTuck + 1e-9);
    // Nineteen of twenty, over many more courses than these thirty. The others end on the steps of a block or behind the top of a climb.
    expect(landed / tried).toBeGreaterThan(0.94);
    expect(askew / tried).toBeLessThan(0.03);
  });

  it('may be one of many, and whatever he presses, he never turns quicker than he can', () => {
    const rng = new Rng(7);
    let flips = 0;
    for (let n = 0; n < 1600; n++) {
      const seconds = rng.range(0.3, 2.2);
      const each = rng.range(0.05, 0.5);
      const ways = Array.from({ length: 60 }, () => rng.pick([-1, 0, 1, 0]));
      const big = rng.range(0, 4);
      const { falls, fast, flips: more } = fly(seconds, (t) => (t < seconds ? ways[Math.floor((t + 1) / each)]! : 0), (t) => t > big && t < big + 0.4);
      expect(fast).toBeLessThanOrEqual(PHYSICS.spinTuck + 1e-9);
      for (const cause of falls) expect(['flip', 'impact', 'wobble', 'back', 'over'], `jump ${n}`).toContain(cause);
      flips += Math.abs(more);
    }
    expect(flips).toBeGreaterThan(60);
  });

  it('tells whoever falls what it was', () => {
    /** The road comes at once, however he is lying in the air. */
    const fall = (s: Session): string => {
      Object.assign(s.bike, { vy: -20, cy: 1.5 });
      go(s, 1, 0, () => s.bike.mode !== 'air');
      expect([s.bike.mode, s.bike.crashCause]).toEqual(['crash', 'flip']);
      return whyFell('flip', s);
    };
    const s = bare();
    jump(s.bike, 2);
    go(s, 2, -1, () => s.bike.airTurn > 2.6);
    expect(fall(s)).toBe('FLIP NOT FINISHED');
    const nose = bare();
    jump(nose.bike, 2);
    go(nose, 2, 1, () => nose.bike.airTurn < -1.7);
    expect(fall(nose)).toBe('LANDED ON THE NOSE');
  });
});

const WAYS = [[-1, 'back'], [1, 'over']] as const;
const PLACES = Array.from({ length: TOUR }, (_, stage) => [STAGES[stage]!.id, stage] as const);

describe('one wheel for too long', () => {
  it('always ends in a fall of the right kind, at every speed and on every slope, and never early', () => {
    for (const [way, kind] of WAYS) {
      for (const speed of [6, 12, 20, 28, 34]) {
        for (const deg of [-30, -15, 0, 12, 24]) {
          const falls: CrashCause[] = [];
          const s = bare({ onCrash: (c) => void falls.push(c) }, speed, deg);
          let held = 0;
          go(s, 5, way, () => {
            if (falls.length) return true;
            s.bike.speed = speed;
            held += PHYSICS_DT;
            return false;
          });
          const where = `leaning ${way}, ${speed} m/s, ${deg} degrees`;
          expect(falls, where).toEqual([kind]);
          expect(held, where).toBeGreaterThan(2.2);
          expect(held, where).toBeLessThan(3.2);
        }
      }
    }
  });

  it('lets off whoever lets go in time, even at the very last moment', () => {
    for (const [way] of WAYS) {
      for (const deg of [-25, 0, 20]) {
        for (const nerve of [0.3, 0.6, 0.9, 0.99]) {
          const s = bare({ onCrash: () => expect.unreachable(`fell at ${nerve}`) }, 20, deg);
          go(s, 5, way, () => s.bike.teeter >= nerve);
          expect(s.bike.teeter).toBeGreaterThanOrEqual(nerve);
          go(s, 0.6, 0);
          expect([s.phase, s.bike.tip]).toEqual(['riding', 0]);
          expect(s.scoring.stats[way < 0 ? 'longestWheelie' : 'longestNose']).toBeGreaterThan(15);
        }
      }
    }
  });

  it('is nothing to think of for whoever presses for a second and a half', () => {
    for (const [way] of WAYS) {
      for (const deg of [-30, 0, 24]) {
        const s = bare({ onCrash: () => expect.unreachable('fell') }, 18, deg);
        go(s, 1.5, way);
        expect(s.bike.teeter, `${deg} degrees`).toBeLessThan(0.45);
        go(s, 1, 0);
      }
    }
  });

  it('is not forgiven for a hop in between, and on a real jump it is the turn that throws him', () => {
    for (const [way, kind] of WAYS) {
      for (const [seconds, cause, least, most] of [[0.15, kind, 0, 1.1], [0.3, kind, 0.4, 1.4], [0.7, 'flip', 0.6, 0.85], [1.1, 'flip', 1, 1.25], [1.8, 'flip', 1.7, 1.95]] as const) {
        const world = flatWorld(4000);
        const bike = rider(world);
        const falls: CrashCause[] = [];
        let [t, red] = [0, 0];
        bike.listener = { onCrash: (_, c) => void falls.push(c) };
        lean(bike, world, 2.2, way);
        const before = bike.teeter;
        jump(bike, seconds);
        lean(bike, world, 5, () => (falls.length ? 0 : way), () => {
          if (falls.length) return;
          t += PHYSICS_DT;
          // Over a hop it is to be seen up there as well.
          if (bike.mode === 'air') red = bike.teeter;
        });
        const where = `leaning ${way}, ${seconds} s in the air`;
        expect(falls, where).toEqual([cause]);
        expect(t, where).toBeGreaterThan(least);
        expect(t, where).toBeLessThan(most);
        expect(before, where).toBeGreaterThan(0.5);
        if (cause === kind) expect(red, where).toBeGreaterThan(0.5);
      }
    }
  });

  it('comes on the hills of the city, too, for a thumb that never lets go', () => {
    for (const [way, kind] of WAYS) {
      const held: number[] = [];
      let flips = 0;
      for (const [, stage] of PLACES) {
        for (const from of [150, 420, 690]) {
          const s = new Session();
          s.start({ mode: 'endless', seed: 7920, stage, stay: true, intro: false, auto: false, best: 0 });
          s.helmets = Infinity;
          const falls: CrashCause[] = [];
          s.listener = { onCrash: (c) => void falls.push(c) };
          const thumb = casual(7920);
          const x0 = s.bike.cx;
          while (s.bike.cx < x0 + from || s.bike.mode !== 'ground' || s.phase !== 'riding') {
            s.input.dive = thumb(s);
            s.step();
          }
          falls.length = 0;
          s.input.dive = false;
          const t0 = s.time;
          go(s, 14, way, () => falls.length > 0);
          expect(falls.length, `leaning ${way} in place ${stage} from ${from} m on`).toBe(1);
          // On the road he loses his balance, and off a lip he turns over.
          if (falls[0] === kind) held.push(s.time - t0);
          else if (falls[0] === 'flip') flips++;
        }
      }
      expect(held.length + flips).toBeGreaterThan(27);
      expect(flips).toBeGreaterThan(5);
      expect(Math.min(...held)).toBeGreaterThan(2.2);
    }
  });

  it('costs what every fall costs: a helmet, the combo, the metres, and as much time', () => {
    const price = (fall: (s: Session) => void): number[] => {
      const s = bare();
      s.scoring.streak = 4;
      fall(s);
      const { time, helmets } = s;
      expect(s.phase).toBe('down');
      go(s, 4, 0, () => s.phase === 'riding');
      return [Math.round((s.time - time) * 100), helmets, s.scoring.streak, s.scoring.stats.falls, s.scoring.stats.longestWheelie, s.scoring.stats.longestNose, s.bike.safeTime, s.bike.speed];
    };
    const plain = price((s) => s.bike.crash('impact'));
    expect(plain[1]).toBe(2);
    for (const [way] of WAYS) expect(price((s) => go(s, 5, way, () => s.phase === 'down'))).toEqual(plain);
  });

  it('comes back exactly the same from a recording', () => {
    const at = { mode: 'endless', seed: 21, stage: 1, stay: false, intro: false, auto: false, best: 0 } as const;
    const s = new Session();
    s.start(at);
    const falls: CrashCause[] = [];
    s.listener = { onCrash: (c) => void falls.push(c) };
    const recorder = (s.recorder = new Recorder(at));
    const was: number[] = [];
    for (let i = 0; i < 120 * 60 && s.phase !== 'over'; i++) {
      s.input.lean = s.phase === 'down' ? 0 : i % 1200 < 600 ? -1 : 1;
      if (i % 600 < 20) s.input.lean = 0;
      s.step();
      was.push(stateOf(s));
    }
    expect(falls.filter((c) => c === 'back' || c === 'over').length).toBeGreaterThan(1);
    const again = new Session();
    again.start(at);
    const player = new Player(recorder.tape());
    was.forEach((state, i) => {
      player.ride(again);
      if (stateOf(again) !== state) expect.unreachable(`another ride from step ${i} on`);
    });
  });
});

describe('off one wheel', () => {
  const hills = build((r) => {
    // As steep as the game ever gets.
    r.flat(200);
    for (let i = 0; i < 6; i++) r.rise(10, 35, 14).drop(10, 35, 14).flat(12);
    r.flat(300);
  });

  /** Lets go of everything at `x` and watches until he may ride on. */
  const fall = (world: RideWorld, kind: 'back' | 'over', x: number, speed: number, see: (bike: BicyclePhysics) => void, deck: Platform | null = null): BicyclePhysics => {
    const bike = rider(world, speed);
    bike.spawn(world, x - speed * 0.4, speed);
    if (deck) Object.assign(bike, { platform: deck });
    lean(bike, world, 0.4, kind === 'back' ? -1 : 1);
    if (bike.mode !== 'ground') return bike;
    bike.tip = kind === 'back' ? 1.3 : -1.1;
    bike.angle = bike.slopeAngle + bike.tip;
    (bike as unknown as { placeFromContact(): void }).placeFromContact();
    bike.crash(kind);
    // Until he would get up again: a little later the further he slides.
    for (let i = 0; i < (GAME.crashSeconds + GAME.slideSeconds * bike.tumble.swift) / PHYSICS_DT; i++) {
      bike.step({ dive: false, lean: 0, boost: false }, world);
      see(bike);
    }
    return bike;
  };

  it('both of them stay on the road, wherever it goes, move without a jump and lie still in time', () => {
    let crests = 0;
    for (const [, kind] of WAYS) {
      for (const speed of [8, 14, 20, 28, 34, 42, 50]) {
        for (let x = 200; x < 620; x += 11) {
          let [lx, ly, bx, by] = [NaN, NaN, NaN, NaN];
          const where = `${kind} at ${x} m, ${speed} m/s`;
          const bike = fall(hills, kind, x, speed, ({ tumble: t }) => {
            const { ground } = hills;
            const road = ground.y(t.x);
            if (t.y < road + 0.9 || t.y > road + 3.4) expect.unreachable(`Sammy ${t.y - road} m above the road: ${where}`);
            const its = roomFor(t.bikeAngle - Math.atan(ground.slope(t.bikeX))) / Math.cos(Math.atan(ground.slope(t.bikeX)));
            const over = t.bikeY - ground.y(t.bikeX) - its;
            if (over < -0.02 || over > 1) expect.unreachable(`the bicycle ${over} m above the road: ${where}`);
            // No further in one step than something this fast can get.
            const far = Math.max(Math.hypot(t.x - lx, t.y - ly), Math.hypot(t.bikeX - bx, t.bikeY - by));
            if (far > (speed * 1.8 + 14) * PHYSICS_DT) expect.unreachable(`a jump of ${far} m: ${where}`);
            [lx, ly, bx, by] = [t.x, t.y, t.bikeX, t.bikeY];
          });
          // Off a crest he turns over: that is another fall.
          if (bike.mode !== 'crash' || bike.crashCause !== kind) continue;
          crests++;
          expect(bike.speed, where).toBeLessThan(0.5);
          expect(bike.tumble.height, where).toBe(0);
        }
      }
    }
    expect(crests).toBeGreaterThan(200);
  });

  it('gets further the faster he was', () => {
    for (const [, kind] of WAYS) {
      const far = [12, 28].map((v) => fall(flatWorld(), kind, 100, v, () => {}).tumble.x - 100);
      expect(far[0]).toBeGreaterThan(1.5);
      expect(far[0]).toBeLessThan(6);
      expect(far[1]).toBeGreaterThan(far[0]! * 2);
    }
  });

  it('takes the speed he had, whatever threw him: a few metres at 60 km/h, a slide of more than twenty at 150', () => {
    for (const cause of ['impact', 'flip', 'wobble', 'over'] as const) {
      for (const [kmh, least, most] of [[60, 3, 5.5], [100, 10, 12], [150, 20, 28]] as const) {
        const s = bare({}, kmh / 3.6);
        s.bike.speed = s.bike.vx = kmh / 3.6;
        const from = s.bike.cx;
        const { distance, time } = s;
        s.bike.crash(cause);
        let blows = 0;
        s.listener.onThud = (sammy) => void (sammy && blows++);
        go(s, 4, 0, () => s.phase === 'riding');
        const where = `${cause} at ${kmh} km/h`;
        expect(s.bike.tumble.kind, where).toBe(null);
        expect(s.slid, where).toBeGreaterThan(least - 1.6);
        expect(s.slid, where).toBeLessThan(most);
        expect(s.time - time, where).toBeLessThan(GAME.crashSeconds + GAME.slideSeconds + 0.02);
        // He gets up where he came to rest, and only what he rides counts.
        expect(s.bike.cx - from - s.slid, where).toBeLessThan(3);
        go(s, 0.1, 0);
        expect(s.distance - distance, where).toBeLessThan(5);
        if (kmh === 150) expect(blows, where).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('nobody slides into a hole, or off a roof', () => {
    const world = build((r) => r.flat(200).gap(14, 0, 0).flat(300));
    for (const [, kind] of WAYS) {
      for (const speed of [26, 44]) {
        for (let x = 160; x < 199; x += 1.5) {
          fall(world, kind, x, speed, ({ tumble: t }) => {
            expect(world.ground.isGap(t.x), `${kind} at ${x}`).toBe(false);
            expect(world.ground.isGap(t.bikeX), `${kind} at ${x}`).toBe(false);
          });
        }
      }
    }
  });

  it('flies on from the end of a ramp instead of dropping down with the road', () => {
    const world = flatWorld();
    const ramp = new Platform();
    ramp.entry = 'flush';
    ramp.curve.push(new Span().set(100, 0, 0, 0, 110, 2, 0.4, 0));
    ramp.x0 = 100;
    ramp.x1 = 110;
    world.platforms.push(ramp);
    for (const [, kind] of WAYS) {
      let last = NaN;
      let off = false;
      fall(world, kind, 107, 28, ({ tumble: t }) => {
        if (Math.abs(t.y - last) > 0.3) expect.unreachable(`${kind}: a jump of ${t.y - last} m`);
        last = t.y;
        off ||= t.x > 110 && t.y > 2;
      }, ramp);
      expect(off, kind).toBe(true);
    }
  });

  it('is drawn on the road to the pixel, whole, in every outfit, from the last wobble until he rides again', () => {
    const outfits = [{}, { helmet: 'crown', hair: 'surf', frame: 'mini' }, { helmet: 'cap', frame: 'cruiser' }, { helmet: 'skate', frame: 'track' }, { helmet: 'racer' }];
    const art = new SammyArt();
    outfits.forEach((ids, n) => {
      art.look = lookFrom(ids);
      for (const [way] of WAYS) {
        for (const deg of [0, 22, -26]) {
          const m = Math.tan(deg * DEG);
          const s = bare({}, n === 2 ? 44 : n % 2 ? 13 : 27, deg);
          const sammy = new SammyAnimator();
          const pose = createPose();
          const where = `${JSON.stringify(ids)}, leaning ${way}, ${deg} degrees`;
          s.listener.onRemount = () => sammy.remount();
          sammy.reset();
          let down = 0;
          for (let f = 0; f < 60 * 6 && (s.phase !== 'riding' || !down); f++) {
            s.input.lean = s.phase === 'down' ? 0 : way;
            s.step();
            s.step();
            s.bike.pose(1, pose);
            sammy.update(s.bike, pose, 1 / 60, s.track.ground.y(pose.cx));
            const { tumble } = s.bike;
            if (s.phase !== 'down' || tumble.time < 0.16) continue;
            down++;
            art.draw(sammy.pose);
            const { data } = art.bmp;
            // The road runs through the canvas as one straight line. Nothing but the outline and a rounded pixel is under it, and whatever has come down touches it.
            const line = art.cy + (pose.cy - s.track.ground.y(pose.cx)) * 12;
            let low = -99;
            for (let y = 0; y < 128; y++) {
              for (let x = 0; x < 128; x++) {
                if (!data[(y * 128 + x) * 4 + 3]) continue;
                low = Math.max(low, y + 1 - (line - m * (x + 0.5 - art.cx)));
                if (x === 0 || y === 0 || x === 127 || y === 127) expect.unreachable(`cut off: ${where}`);
              }
            }
            expect(low, `${where}, ${tumble.time} s`).toBeLessThan(2.5);
            if (tumble.time > tumble.length) expect(low, where).toBeGreaterThan(-1.5);
          }
          expect(down, where).toBeGreaterThan(50);
        }
      }
    });
  });
});

describe('the boost', () => {
  /** Rides on one wheel for a second and says how far that was and how much more there is in the tank. */
  const filled = (way: number, speed: number, deg = 0): { metres: number; gain: number } => {
    const s = bare({}, speed, deg);
    s.bike.boostEnergy = 0;
    let metres = 0;
    let last = 0;
    let was = 0;
    for (let i = 0; i < 120; i++) {
      go(s, 1 / 120, way);
      // It climbs with every metre, not all at once when the wheel is down again.
      if (s.bike.oneWheel > was) expect(s.bike.boostEnergy).toBeGreaterThan(last);
      metres += Math.max(0, s.bike.oneWheel - was);
      was = s.bike.oneWheel;
      last = s.bike.boostEnergy;
    }
    return { metres, gain: s.bike.boostEnergy };
  };

  it('fills while he rides on one wheel, and faster on the front one', () => {
    for (const [speed, deg] of [[12, 0], [20, 0], [30, 0], [20, 6], [20, -6]] as const) {
      const none = filled(0, speed, deg);
      const back = filled(-1, speed, deg);
      const front = filled(1, speed, deg);
      const where = `${speed} m/s, ${deg} degrees`;
      expect(none, where).toEqual({ metres: 0, gain: 0 });
      expect(back.metres, where).toBeGreaterThan(5);
      expect(back.gain, where).toBeCloseTo(back.metres * BOOST_FROM.wheelie, 5);
      expect(front.gain, where).toBeCloseTo(front.metres * BOOST_FROM.nose, 5);
      expect(front.gain / front.metres, where).toBeGreaterThan((back.gain / back.metres) * 1.3);
    }
  });

  it('gets enough from one good ride to light up, but never enough to go on for ever', () => {
    for (const way of [-1, 1]) {
      const s = bare({}, 24);
      s.bike.boostEnergy = 0;
      go(s, 9, way, () => s.bike.teeter > 0.5);
      expect(s.bike.boostEnergy, `leaning ${way}`).toBeGreaterThan(PHYSICS.boostStart * 2);
      expect(s.bike.boostEnergy, `leaning ${way}`).toBeGreaterThan(0.2);

      const q = bare({}, 34);
      q.bike.boostEnergy = 1;
      q.input.boost = true;
      let on = 0;
      // As fast as he can, and never so long that he falls.
      for (let i = 0; i < 6 * 120; i++) {
        go(q, 1 / 120, q.bike.teeter > 0.5 ? 0 : way);
        if (!q.bike.boosting) break;
        on = q.time;
      }
      expect(on, `leaning ${way}`).toBeLessThan(5);
    }
  });

  it('gets nothing from a wheel that is still up when the ride is over', () => {
    const s = bare();
    go(s, 0.5, -1);
    expect(s.bike.oneWheel).toBeGreaterThan(0);
    const before = s.bike.boostEnergy;
    s.phase = 'over';
    go(s, 0.3, -1);
    expect(s.bike.boostEnergy).toBe(before);
  });

  it('keeps what it got, even if he goes over in the end', () => {
    let over = 0;
    const s = bare({ onCrash: () => void over++ });
    s.bike.boostEnergy = 0;
    go(s, 9, -1, () => over > 0);
    expect(over).toBe(1);
    const got = s.bike.boostEnergy;
    expect(got).toBeGreaterThan(0.2);
    go(s, 1, 0);
    expect(s.bike.boostEnergy).toBe(got);
  });
});

describe('what it fills', () => {
  it('shows itself in the gauge at the end of every good one, without a word about it', () => {
    const said: string[] = [];
    let flashes = 0;
    const nothing = (): void => {};
    const hud = { skills: noSkills(), shout: (t: string) => void said.push(t), flashBoost: () => void flashes++ };
    const e = new Effects({ session: bare(), hud, audio: { play: nothing }, animator: { smile: nothing }, camera: { zoom: 1 }, particles: { rings: { close: nothing } }, live: () => true } as unknown as Stagehands);
    e.reset();
    for (const m of [20, 30, 39]) e.onOneWheel(m, true, 10);
    expect(flashes).toBe(3);
    // The metres have been counted under him all the while.
    expect(said).toEqual(['WHEELIE +10', 'WHEELIE +10', 'WHEELIE +10']);
  });
});

describe('what a fall off one wheel looks and sounds like', () => {
  /** Rides and holds on, or lets go as soon as `leave` says so. Everything that Effects asks for is written down. */
  const shown = (way: number, leave: (s: Session) => boolean, cause: CrashCause | null = null): { sounds: string[]; loud: number[]; slowed: number; smiles: number } => {
    const out = { sounds: [] as string[], loud: [] as number[], slowed: 0, smiles: 0 };
    const nothing = (): void => {};
    const quiet = (more: object): object => new Proxy(more, { get: (o, k) => (k in o ? o[k as keyof typeof o] : nothing) });
    const s = bare();
    const play = (id: string, _volume = 1, rate = 1): void => {
      out.sounds.push(id);
      if (id === 'rattle') out.loud.push(rate);
    };
    const stage = quiet({
      session: s,
      hud: quiet({ tips: false, skills: noSkills() }),
      audio: quiet({ play }),
      animator: quiet({ smile: () => void out.smiles++ }),
      particles: quiet({ family: () => [] }),
      camera: quiet({}),
      store: { data: { settings: {} } },
      slow: () => void out.slowed++,
      stop: () => void out.slowed++,
      live: () => true,
      calm: () => false,
    });
    const e = new Effects(stage as unknown as Stagehands);
    e.reset();
    const bike = s.bike;
    s.listener = { onCrash: (c) => e.onCrash(c), onThud: (sammy, force) => e.onThud(sammy, force) };
    let left = false;
    if (cause) bike.crash(cause);
    // The rules of the ride are somebody else's; here it is only about the bicycle.
    for (let i = 0; i < 120 * 4 && bike.crashTime < 1.1; i++) {
      left ||= leave(s);
      bike.step({ dive: false, lean: left || bike.mode === 'crash' ? 0 : way, boost: false }, s.track);
      (e as unknown as { brink(dt: number): void }).brink(PHYSICS_DT);
    }
    return out;
  };

  it('is heard coming, higher and higher, and then he hits the road once and the bicycle clatters', () => {
    for (const [way] of WAYS) {
      const { sounds, loud, smiles } = shown(way, () => false);
      expect(loud.length).toBeGreaterThan(6);
      expect(loud.at(-1)! - loud[0]!).toBeGreaterThan(0.4);
      expect(loud.every((v, i) => i === 0 || v >= loud[i - 1]!)).toBe(true);
      expect(sounds.filter((n) => n === 'crash')).toHaveLength(1);
      expect(sounds).toContain('clatter');
      expect(smiles).toBe(0);
    }
  });

  it('makes him smile when he is saved at the last moment, and only then', () => {
    for (const [way] of WAYS) {
      expect(shown(way, (s) => s.bike.teeter > 0.9).smiles).toBe(1);
      expect(shown(way, (s) => s.bike.teeter > 0.3).smiles).toBe(0);
    }
  });

  it('never stops the time, and no other fall on the hills does', () => {
    for (const [way] of WAYS) expect(shown(way, () => false).slowed).toBe(0);
    for (const cause of ['impact', 'flip', 'fall'] as const) expect(shown(0, () => true, cause).slowed).toBe(0);
  });
});

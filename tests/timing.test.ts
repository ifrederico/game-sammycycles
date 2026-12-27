import { describe, expect, it } from 'vitest';
import { Session } from '../src/game/Session.ts';
import { BicyclePhysics } from '../src/physics/BicyclePhysics.ts';
import { PHYSICS, PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { Rng } from '../src/utils/Random.ts';
import { build } from './helpers.ts';
import { casual, type Thumb } from './riders.ts';

const DEG = Math.PI / 180;

/** Holds on every way down, in the air too or only on the road, and does everything so many seconds too late, a quarter more or less. */
const after = (delay: number, seed: number, air: boolean): Thumb => {
  const rng = new Rng(seed ^ 77);
  let [want, held, lag] = [false, false, 0];
  return ({ bike, track }) => {
    const road = bike.platform && bike.mode === 'ground' ? bike.platform.curve : track.ground;
    const seen = (air || bike.mode === 'ground') && road.slope(bike.cx) < -0.06;
    if (seen !== want) [want, lag] = [seen, delay * rng.range(0.75, 1.25)];
    if ((lag -= PHYSICS_DT) <= 0) held = want;
    return held;
  };
};

const ride = (seed: number, first = true): Session => {
  const s = new Session();
  s.start({ mode: 'endless', seed, stage: 0, stay: false, intro: first, first, auto: false, best: 0 });
  return s;
};
const middle = (list: number[]): number => list.sort((a, b) => a - b)[list.length >> 1]!;

describe('the bottom of a valley', () => {
  const valley = build((r) => r.drop(14, 26, 11).arc(11, Math.tan(22 * DEG)).run(400));
  /** The lowest point of it. */
  const low = ((): number => {
    let x = 0;
    while (valley.ground.slope(x) >= 0) x += 0.01;
    while (valley.ground.slope(x) < 0) x += 0.01;
    return x;
  })();
  /** Holds from the crest on and lets go so many seconds after the lowest point. */
  const release = (late: number): { bike: BicyclePhysics; pushes: number[]; shaken: number } => {
    const bike = new BicyclePhysics();
    const pushes: number[] = [];
    bike.listener = { onPush: (_b, strength) => void pushes.push(strength) };
    bike.spawn(valley, 1, 16);
    let [since, shaken] = [-Infinity, 0];
    while (since < 0.8) {
      if (since === -Infinity && bike.x + bike.speed * Math.max(0, -late) >= low) since = Math.min(0, late);
      else since += PHYSICS_DT;
      bike.step({ dive: since < late, lean: 0, boost: false }, valley);
      shaken = Math.max(shaken, bike.shaken);
    }
    return { bike, pushes, shaken };
  };

  it('shakes him the more the later he lets go, from the first moment on, and not at all if he is in time', () => {
    const shaken = [-0.1, 0.05, 0.1, 0.15, 0.2, 0.3].map((late) => release(late).shaken);
    expect(shaken[0]).toBe(0);
    for (let i = 1; i < shaken.length; i++) expect(shaken[i]).toBeGreaterThan(shaken[i - 1]!);
    // A moment is forgiven, but not a third of a second at every hill.
    expect(shaken[2]).toBeLessThan(0.12);
    expect(shaken[5]).toBeGreaterThan(0.17);
  });

  it('gives a push to whoever lets go right there, and nothing to anybody else', () => {
    const exact = release(0);
    expect(exact.pushes).toHaveLength(1);
    expect(exact.pushes[0]).toBeGreaterThan(0.6);
    for (const late of [-0.12, -0.07, 0.07, 0.12]) expect(release(late).pushes, `${late} s`).toEqual([]);
    // As much faster as the setting says, and not a bit slower for whoever missed it.
    const kept = PHYSICS.pushGain;
    PHYSICS.pushGain = 0;
    const [plain, missed] = [release(0).bike.speed, release(0.07).bike.speed];
    PHYSICS.pushGain = kept;
    expect(release(0.07).bike.speed).toBe(missed);
    expect(release(0).bike.speed / plain).toBeGreaterThan(1 + kept * 0.4);
    expect(release(0).bike.speed / plain).toBeLessThan(1 + kept);
  });
});

describe('a quick thumb', () => {
  it('comes further than a slow one, and neither of them for ever', () => {
    const seconds = [0.1, 0.35].map((delay) =>
      middle(Array.from({ length: 9 }, (_, n) => {
        const s = ride(1 + n * 7919);
        const thumb = after(delay, n, true);
        while (s.phase !== 'over' && s.time < 600) {
          s.input.dive = thumb(s);
          s.step();
        }
        return s.time;
      })),
    ) as [number, number];
    expect(seconds[0]).toBeGreaterThan(2 * seconds[1]);
    expect(seconds[1]).toBeLessThan(300);
  });

  it('is not shaken by hops: the same landing weighs more after a flight', () => {
    const bike = new BicyclePhysics();
    const hard = [0.2, 0.45, 0.9, 1.6].map((seconds) => bike.hardness(17, seconds)) as [number, number, number, number];
    expect(hard[0]).toBeLessThan(0.15 * hard[2]);
    expect(hard[1] / hard[2]).toBeCloseTo(0.354, 2);
    expect(hard[3]).toBe(hard[2]);
  });
});

describe('a wheel button at the lip', () => {
  /** A round crest: the road falls away so slowly that he is not half a metre up before a quarter of a second is over. */
  const crest = build((r) => r.flat(20).arc(10, Math.tan(20 * DEG)).run(14).arc(12, -Math.tan(24 * DEG)).run(400));
  /** Presses at `press` seconds. When he leaves the road, and how long it takes from there until he turns. */
  const over = (press: number, way: number): { lip: number; wait: number } => {
    const bike = new BicyclePhysics();
    bike.spawn(crest, 0, 32);
    let [t, lip] = [0, 4];
    while (t < lip + 0.6 && !(t > lip && -way * bike.angVel > 2.5)) {
      bike.step({ dive: false, lean: t >= press ? way : 0, boost: false }, crest);
      t += PHYSICS_DT;
      if (bike.mode === 'air') lip = Math.min(lip, t);
    }
    return { lip, wait: t - lip };
  };
  const wait = (before: number, way: number): number => over(over(Infinity, way).lip - before, way).wait;

  it('turns him at once, also over a round crest', () => {
    for (const way of [-1, 1]) for (const before of [0, 0.1]) expect(wait(before, way), `leaning ${way}, ${before} s before`).toBeLessThan(0.065);
  });

  it('leaves a wheelie alone that has been up for a while: it swings on only when he is really up there', () => {
    for (const way of [-1, 1]) expect(wait(0.8, way), `leaning ${way}`).toBeGreaterThan(0.2);
  });
});

describe('the first ride of all', () => {
  interface Flight { at: number; seconds: number; height: number; quality: string }
  /** The flights of more than half a second in the first eleven seconds, and when he fell. */
  const open = (thumb: Thumb, seed: number, until = 11): { flights: Flight[]; fell: number } => {
    const s = ride(seed);
    const flights: Flight[] = [];
    let [height, fell] = [0, Infinity];
    s.listener = {
      onLand: (l) => {
        if (l.airtime > 0.5) flights.push({ at: s.time - l.airtime, seconds: l.airtime, height, quality: l.quality });
        height = 0;
      },
      onCrash: () => (fell = Math.min(fell, s.time)),
    };
    while (s.time < until && fell === Infinity) {
      s.input.dive = thumb(s);
      s.step();
      height = Math.max(height, s.heightAboveRoad());
    }
    return { flights, fell };
  };

  it('has one high flight within six seconds and a bigger one right after it, for whoever dives and lets go, soon or late', () => {
    for (const delay of [0.05, 0.1, 0.2, 0.3]) for (const seed of [1, 2, 3]) {
      const { flights: [one, two], fell } = open(after(delay, seed, false), seed);
      const where = `${delay} s late, seed ${seed}`;
      expect(fell, where).toBe(Infinity);
      expect(one!.at, where).toBeLessThan(6);
      expect(one!.seconds, where).toBeGreaterThan(1.1);
      expect(one!.height, where).toBeGreaterThan(2.8);
      expect(two!.at, where).toBeLessThan(8.2);
      expect(two!.seconds, where).toBeGreaterThan(one!.seconds);
      expect(two!.height, where).toBeGreaterThan(one!.height + 0.5);
      expect([one!.quality, two!.quality], where).not.toContain('poor');
    }
    // Later still, and it is a smaller one. And a thumb like most people's gets there, too.
    expect(open(after(0.42, 1, false), 1).flights[0]!.seconds).toBeLessThan(open(after(0.1, 1, false), 1).flights[0]!.seconds);
    expect(middle([1, 2, 3, 4, 5].map((seed) => Math.max(...open(casual(seed), seed).flights.map((f) => f.seconds))))).toBeGreaterThan(1.3);
  });

  it('gives nothing to whoever only holds on or never presses, and throws nobody before he has seen some of it', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const never = open(() => false, seed, 30);
      expect([never.fell, never.flights.filter((f) => f.at < 11)], `seed ${seed}`).toEqual([Infinity, []]);
      const always = open((s) => s.time > 2.4, seed, 30);
      expect(always.flights, `seed ${seed}`).toEqual([]);
      expect(always.fell, `seed ${seed}`).toBeGreaterThan(15);
      expect(always.fell, `seed ${seed}`).toBeLessThan(30);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import type { RiderId } from '../src/rideout/Contract.ts';
import { RideCourse } from '../src/rideout/Course.ts';
import { HOSTED, evening } from '../src/rideout/Evening.ts';
import { RidePilot } from '../src/rideout/Pilot.ts';
import { RideOut, WAITS, idle } from '../src/rideout/RideOut.ts';
import { RACE } from '../src/rideout/Rivals.ts';
import { duel } from './rideout-duel.ts';
import { SKILLS, rideOut } from './rideout-rides.ts';

/** Sammy and one other a few metres before the line, everybody else far away. */
const finish = (n: number, who: RiderId | 'host', ahead: number): RideOut => {
  const ride = new RideOut(5, 0.01, n);
  const id = who === 'host' ? ride.host!.id : who;
  for (let t = 0; t < 0.6; t += PHYSICS_DT) ride.step(idle(), PHYSICS_DT);
  ride.traffic.cars.length = 0;
  const { length } = ride.course;
  Object.assign(ride.sammy, { z: length - 12, x: 0, v: 18 });
  let last = 3;
  for (const b of ride.rivals) Object.assign(b, b.id === id ? { x: 2.5, z: length - 12 + ahead, v: 18 } : { x: -3 + (last++ % 3) * 3, z: length - 200 - 3 * last, v: 17 });
  // He keeps his distance until they are there.
  const other = ride.rivals.find((b) => b.id === id)!;
  while (ride.phase === 'ride') {
    Object.assign(other, { z: ride.sammy.z + ahead, v: ride.sammy.v });
    ride.step(idle(), PHYSICS_DT);
  }
  return ride;
};

describe('Whoever has to be beaten', () => {
  it('is the host, from the seventh evening on: ahead of him one goes on whatever the place, and behind him not', () => {
    for (const n of [1, 6]) expect(new RideOut(5, WAITS.first, n).host).toBeNull();
    for (const n of [HOSTED, 12, 30]) {
      const ride = new RideOut(5, WAITS.first, n);
      expect(ride.host!.id).toBe(evening(n, 5).host!.id);
      const [won, lost] = [finish(n, 'host', -3), finish(n, 'host', 3)];
      expect(won.made).toBe(true);
      expect(won.lead).toBeGreaterThan(2);
      expect(won.short).toBeNull();
      expect(lost.place).toBe(2);
      expect(lost.made).toBe(false);
      expect(lost.short!.who).toBe(ride.host!.id);
      expect(lost.short!.by).toBeCloseTo(3, 0);
      expect(lost.lead).toBeCloseTo(-lost.short!.by, 5);
    }
  });

  it('a hand\'s breadth is enough on the line, and on the way it takes more than a metre, so that no place changes all the time', () => {
    expect(finish(HOSTED, 'host', -0.1).made).toBe(true);
    expect(finish(HOSTED, 'host', 0.1).made).toBe(false);
    const d = duel(null, { suit: [2.5, 4] }, 300);
    const suit = d.ride.rivals.find((b) => b.id === 'suit')!;
    const at = (dz: number): number => {
      Object.assign(suit, { z: d.ride.sammy.z + dz, v: d.ride.sammy.v });
      d.go(PHYSICS_DT / 2);
      return d.ride.place;
    };
    expect([4, 1, 0, -1, -1.6, -1, 0, 1, 1.6].map(at)).toEqual([2, 2, 2, 2, 1, 1, 1, 1, 2]);
  });

  it('who came in where he should have, and by how many metres he has missed it, is known on every evening', () => {
    for (const n of [1, 5, 6, 8, 14]) for (let i = 1; i < 4; i++) {
      const { ride } = rideOut(SKILLS.newcomer!, n * 1000 + i, n, () => {}, (h, r) => {
        if (h.kind !== 'finish') return;
        expect(r.short === null).toBe(r.made);
        if (!r.short) return;
        const by = r.rivals.find((b) => b.id === r.short!.who)!;
        expect(by.home).toBe(r.host ? r.host.home : r.evening.needs);
        expect(r.short.by).toBeGreaterThanOrEqual(0);
        expect(r.short.by).toBeCloseTo(by.z - r.sammy.z, 5);
      });
      expect(ride.phase).toBe('over');
    }
  }, 120_000);
});

describe('The last stretch', () => {
  it('has planks with a cab behind them, and something to want every three seconds or so down to the line', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const c = new RideCourse(evening(1 + (seed % 15), seed));
      const wants = c.things.filter((o) => (o.id === 'pick' || o.id === 'ramp') && o.z > RACE).map((o) => o.z).sort((a, b) => a - b);
      expect(c.things.some((o) => o.id === 'ramp' && o.z > RACE + 90)).toBe(true);
      // Where he comes down behind the first planks nothing lies.
      for (const [i, z] of [...wants, c.length].entries()) expect(z - (wants[i - 1] ?? RACE), `${seed}`).toBeLessThan(90);
    }
  });

  it('takes some twelve seconds, and nobody has it all to himself for being ahead: behind somebody it is easier', () => {
    const d = duel(null, { suit: [0.5, 8] }, 300);
    expect(d.ride.lee(d.ride.sammy)).toBeGreaterThan(0.5);
    expect(d.ride.lee(d.ride.rivals.find((b) => b.id === 'suit')!)).toBe(0);
    for (const [dx, dz] of [[2.5, 8], [0.5, 20], [0.5, -4]] as const) expect(duel(null, { suit: [dx, dz] }, 300).ride.lee(d.ride.sammy), `${dx} ${dz}`).toBe(0);
    for (const n of [2, 9]) {
      let from = 0;
      const { ride } = rideOut(SKILLS.good!, n * 1000 + 1, n, (r) => {
        if (!from && r.sammy.z > RACE) from = r.t;
      });
      expect(ride.tally.seconds - from).toBeGreaterThan(9);
      expect(ride.tally.seconds - from).toBeLessThan(15);
    }
  });

  it('three full bars that were saved for it are no better than riding on as before, or not by much', () => {
    const made = (habit?: 'saves'): number => [5, 7, 9].flatMap((n) => Array.from({ length: 6 }, (_, i) => rideOut({ ...SKILLS.regular!, ...(habit && { habit }) }, n * 1000 + i + 1, n).ride.made)).filter(Boolean).length;
    expect(made('saves')).toBeLessThan(made() + 6);
  }, 120_000);
});

describe('A bell', () => {
  it('comes before whoever gets past him from behind, whoever it is, and never two of them within a second and a half', () => {
    let passes = 0;
    let rung = 0;
    for (const n of [2, 6, 10]) for (const name of ['casual', 'good'] as const) for (let i = 1; i < 4; i++) {
      let last = -9;
      const bells = new Map<RiderId, number>();
      const behind = new Set<RiderId>();
      const ride = new RideOut(n * 1000 + i, WAITS.first, n);
      const pilot = new RidePilot(SKILLS[name]!, i);
      ride.listener = (h) => {
        if (h.kind !== 'bell' || ride.phase !== 'ride') return;
        expect(ride.t - last, `evening ${n}`).toBeGreaterThan(1.49);
        last = ride.t;
        bells.set(h.who as RiderId, ride.t);
      };
      while (ride.phase !== 'home' && ride.t < 400) {
        ride.step(pilot.decide(ride, PHYSICS_DT), PHYSICS_DT);
        const { sammy } = ride;
        for (const b of ride.rivals) {
          const dz = b.z - sammy.z;
          if (dz < -4) behind.add(b.id);
          if (dz <= 0 || !behind.delete(b.id) || sammy.down || ride.t < 8) continue;
          passes++;
          if (ride.t - (bells.get(b.id) ?? -99) < 5) rung++;
        }
      }
    }
    expect(passes).toBeGreaterThan(40);
    expect(rung / passes).toBeGreaterThan(0.6);
  }, 120_000);
});

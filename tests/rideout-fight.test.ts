import { describe, expect, it } from 'vitest';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import type { Happening, RiderId } from '../src/rideout/Contract.ts';
import { RidePilot, type Skill } from '../src/rideout/Pilot.ts';
import { CELL, RideOut, WAITS } from '../src/rideout/RideOut.ts';
import { shownFrom } from '../src/rideout/Rivals.ts';
import { SHOVE } from '../src/rideout/Weapons.ts';
import { duel, holding, tap, type Duel } from './rideout-duel.ts';
import { SKILLS, rideOut } from './rideout-rides.ts';

const mean = (list: readonly number[]): number => list.reduce((s, v) => s + v, 0) / list.length;
const rider = (d: Duel, id: RiderId): RideOut['sammy'] => d.ride.rivals.find((b) => b.id === id)!;
const kinds = (d: Duel, kind: Happening['kind'], who?: RiderId): Happening[] => d.told.filter((h) => h.kind === kind && (!who || ('who' in h && h.who === who)));

describe('Aiming beats hammering', () => {
  it('a swing at thin air takes some speed and keeps the hand away for longer, and that is the same for all of them', () => {
    const d = duel(null, { boom: [2, -100] }, 300);
    const [sammy, boom] = [d.ride.sammy, rider(d, 'boom')];
    const calm = duel(null, {}, 300);
    tap(d);
    calm.go(0.14 + PHYSICS_DT);
    expect(kinds(d, 'miss', 'sammy')).toHaveLength(1);
    expect(sammy.v).toBeLessThan(calm.ride.sammy.v - 0.6);
    boom.swing(1);
    let v = 0;
    while (!kinds(d, 'miss', 'boom').length && d.ride.t < 9) {
      ({ v } = boom);
      d.go(PHYSICS_DT / 2);
    }
    expect(kinds(d, 'miss', 'boom')).toHaveLength(1);
    expect(boom.v).toBeLessThan(v - 0.6);
    /** Seconds until his hand is back on the bars. */
    const busy = (o: Duel): number => {
      let t = 0;
      o.go(PHYSICS_DT / 2, { swing: true });
      for (; o.ride.sammy.act === 'swing'; t += PHYSICS_DT) o.go(PHYSICS_DT / 2);
      return t;
    };
    expect(busy(duel(null, {}, 300))).toBeGreaterThan(1.4 * busy(duel(null, { boom: [1.2, 0.2] }, 300)));
  });

  it('a moment too early, or somebody just out of reach, is no swing at thin air: nothing is lost', () => {
    for (const [dx, dz] of [[SHOVE.reach + 0.35, 0.3], [1.1, 3.6], [-1.2, -2.2]] as const) {
      const d = duel(null, {}, 300);
      holding(d, 'boom', [dx, dz], PHYSICS_DT / 2);
      holding(d, 'boom', [dx, dz], 0.2, { swing: true });
      expect(kinds(d, 'hit'), `${dx} ${dz}`).toEqual([]);
      expect(kinds(d, 'miss'), `${dx} ${dz}`).toEqual([]);
    }
  });

  /** What a shove takes from Nana, and what it is worth to him. */
  const shove = (lifts: boolean, before = 0): { takes: number; fills: number; steals: boolean } => {
    const d = duel(null, { nana: [1.2, 0.2] }, 300);
    const nana = rider(d, 'nana');
    nana.weapon = 'umbrella';
    d.ride.fuel = 0;
    if (before) {
      // One at thin air first.
      nana.x = 40;
      d.go(PHYSICS_DT / 2, { swing: true });
      while (d.ride.sammy.act === 'swing') d.go(PHYSICS_DT / 2);
    }
    if (lifts) nana.swing(-1);
    holding(d, 'nana', [1.2, 0.2], 0.1);
    tap(d);
    return { takes: 1 - nana.balance, fills: d.ride.fuel, steals: kinds(d, 'steal').length > 0 };
  };

  it('to wait for a lifted hand and answer it is worth more than to strike first: it takes half as much again, fills half a cell, and what she holds is his', () => {
    const [first, answer] = [shove(false), shove(true)];
    expect(answer.takes).toBeCloseTo(1.5 * first.takes, 2);
    expect(answer.fills).toBeCloseTo(CELL / 2, 3);
    expect(answer.steals).toBe(true);
    expect(first.fills).toBe(0);
    expect(first.steals).toBe(false);
  });

  it('an arm that has just swung is weak and catches nobody: whoever only hammers has little of it', () => {
    const [rested, tired] = [shove(true), shove(true, 1)];
    expect(tired.takes).toBeLessThan(0.6 * rested.takes);
    expect(tired.steals).toBe(false);
  });

  it('tapping all the time, whoever is there, ends at least a place behind the same thumb that looks', () => {
    for (const name of ['casual', 'good'] as const) {
      const skill = SKILLS[name]!;
      const place = (habit?: Skill['habit']): number => mean([2, 4, 6, 8].flatMap((n) => Array.from({ length: 2 }, (_, i) => rideOut({ ...skill, ...(habit && { habit }) }, n * 1000 + i + 1, n).ride.place)));
      expect(place('hammers'), name).toBeGreaterThan(place() + 1);
    }
  }, 120_000);
});

describe('What is taken and lost', () => {
  /** Nana lifts a hand, he swings at nobody, and then she is there. */
  const caught = (brings: 'umbrella' | null): Duel => {
    const d = duel('fish', { nana: [6, 0.2] }, 300);
    const nana = rider(d, 'nana');
    nana.weapon = brings;
    nana.swing(-1);
    holding(d, 'nana', [6, 0.2], 0.44);
    d.go(PHYSICS_DT / 2, { swing: true });
    holding(d, 'nana', [6, 0.2], 0.14);
    holding(d, 'nana', [1.2, 0.2], 0.2);
    return d;
  };

  it('whoever has an empty hand and catches him in mid-swing takes what he holds, and it is told', () => {
    const d = caught(null);
    expect(kinds(d, 'hit', 'sammy')).toHaveLength(1);
    expect(kinds(d, 'snatch', 'nana')).toEqual([{ kind: 'snatch', who: 'nana', weapon: 'fish' }]);
    expect(d.ride.sammy.weapon).toBeNull();
    expect(rider(d, 'nana').weapon).toBe('fish');
    // Whoever holds something himself has no hand free for it.
    const other = caught('umbrella');
    expect(kinds(other, 'hit', 'sammy')).toHaveLength(1);
    expect(kinds(other, 'snatch')).toEqual([]);
    expect(other.ride.sammy.weapon).toBe('fish');
  });

  it('no blow takes more than half of his balance, whoever it is and whatever is in the hand, but each of them takes some speed', () => {
    for (const weapon of ['bread', 'fish', 'umbrella', null] as const) {
      const d = duel(null, { nana: [6, 0.2] }, 300, 14);
      const nana = rider(d, 'nana');
      nana.weapon = weapon;
      nana.swing(-1);
      holding(d, 'nana', [6, 0.2], 0.4);
      const { v } = d.ride.sammy;
      for (let i = 0; i < 90 && !kinds(d, 'hit').length; i++) holding(d, 'nana', [1.2, 0.2], PHYSICS_DT / 2);
      expect(kinds(d, 'hit', 'sammy'), `${weapon}`).toHaveLength(1);
      expect(d.ride.sammy.balance, `${weapon}`).toBeGreaterThan(0.5);
      expect(d.ride.sammy.v, `${weapon}`).toBeLessThan(v - 1);
    }
  });

  it('nobody strikes him from where he could not have answered', () => {
    for (const n of [2, 8, 14]) for (let i = 1; i < 5; i++) rideOut(SKILLS.casual!, n * 1000 + i, n, () => {}, (h, r) => {
      if (h.kind !== 'hit' || h.who !== 'sammy' || r.phase !== 'ride') return;
      const by = r.rivals.find((b) => b.id === h.by)!;
      const { sammy } = r;
      expect(by.z - sammy.z, `evening ${n} ${h.by}`).toBeLessThan(1.6);
      expect(sammy.z - by.z, `evening ${n} ${h.by}`).toBeLessThan(1.6);
      expect(Math.abs(by.x - sammy.x), `evening ${n} ${h.by}`).toBeLessThan(2.6);
    });
  });
});

describe('Bowling', () => {
  it('whoever he knocks off slides into the next one and takes him along, and it is told once, with how many there were', () => {
    const d = duel(null, { suit: [1.2, 0.4], boom: [2, 2.6] }, 300);
    rider(d, 'suit').balance = 0.01;
    const boom = rider(d, 'boom');
    d.go(PHYSICS_DT / 2, { swing: true });
    // He rides on at the side of the street, a little slower.
    for (let t = 0; t < 3; t += PHYSICS_DT) {
      if (boom.act === 'ride') Object.assign(boom, { x: d.ride.sammy.x + 2, v: d.ride.sammy.v - 3 });
      d.go(PHYSICS_DT / 2);
    }
    expect(kinds(d, 'hit', 'boom')).toMatchObject([{ by: 'suit' }]);
    expect(kinds(d, 'fall', 'boom')).toHaveLength(1);
    expect(kinds(d, 'bowl')).toEqual([{ kind: 'bowl', riders: 2 }]);
    expect(d.ride.tally.knocked).toBe(2);
  });

  it('begins with a tap of his, takes only whoever is touched, and only where it can be seen', () => {
    let chains = 0;
    for (const n of [1, 2, 4, 6, 8, 12]) for (let i = 1; i < 4; i++) {
      let from = -9;
      const down = new Map<RiderId, number>();
      rideOut(SKILLS.good!, n * 1000 + i, n, () => {}, (h, r) => {
        if (h.kind === 'swing' && h.who === 'sammy') from = r.t;
        if (h.kind === 'bowl') {
          chains++;
          expect(h.riders).toBeGreaterThan(1);
        }
        if (h.kind !== 'hit' || h.by === 'sammy' || h.who === 'sammy' || !down.has(h.by) || r.t - down.get(h.by)! > 1.2) {
          if (h.kind === 'fall' && h.who !== 'sammy') down.set(h.who, r.t);
          return;
        }
        const [a, b] = [r.rivals.find((o) => o.id === h.by)!, r.rivals.find((o) => o.id === h.who)!];
        expect(a.down).toBe(true);
        expect(r.t - from, `evening ${n}`).toBeLessThan(3);
        expect(Math.abs(a.x - b.x), `evening ${n}`).toBeLessThan(1.6);
        expect(Math.abs(a.z - b.z), `evening ${n}`).toBeLessThan(2.5);
        expect(b.z - r.sammy.z, `evening ${n}`).toBeGreaterThan(shownFrom(b.x, r.sammy.x));
      });
    }
    expect(chains).toBeGreaterThan(3);
  }, 120_000);

  it('never happens to somebody who does not tap', () => {
    for (const n of [1, 6, 12]) {
      const ride = new RideOut(n * 1000 + 3, WAITS.first, n);
      const pilot = new RidePilot(SKILLS.good!, n);
      ride.listener = (h) => expect(h.kind).not.toBe('bowl');
      while (ride.phase !== 'home' && ride.t < 400) ride.step({ ...pilot.decide(ride, PHYSICS_DT), swing: false }, PHYSICS_DT);
    }
  });
});

describe('One wheel', () => {
  /** What so many seconds on one wheel are worth. */
  const filled = (seconds: number): number => {
    const d = duel(null, {}, 300);
    d.ride.fuel = 0;
    d.go(seconds, { wheel: true });
    return d.ride.fuel;
  };

  it('is worth more the longer he holds it: the last half second brings twice what the first one does', () => {
    expect(filled(2.6) - filled(2.1)).toBeGreaterThan(2 * (filled(1.1) - filled(0.6)));
    // All of it to the very edge is nearly two cells. When it was hardly more than one, nobody got to the river any sooner for it.
    expect(filled(2.7)).toBeGreaterThan(CELL * 1.5);
    expect(filled(2.7)).toBeLessThan(CELL * 2);
  });

  it('a tap of another finger puts it down and strikes', () => {
    const d = duel(null, {}, 300);
    d.go(1, { wheel: true });
    expect(d.ride.lifted).toBe(true);
    Object.assign(rider(d, 'boom'), { x: d.ride.sammy.x + 1.2, z: d.ride.sammy.z + 0.2, v: d.ride.sammy.v });
    d.go(PHYSICS_DT / 2, { wheel: true, swing: true });
    holding(d, 'boom', [1.2, 0.2], 0.35, { wheel: true });
    expect(d.ride.lifted).toBe(false);
    expect(kinds(d, 'hit', 'boom')).toHaveLength(1);
  });

  it('planks fill a whole cell', () => {
    let jumps = 0;
    for (let i = 1; i < 5; i++) {
      let before = 0;
      rideOut(SKILLS.good!, 2000 + i, 2, (r) => void (before = r.fuel), (h, r) => {
        if (h.kind !== 'jump' || r.phase !== 'ride') return;
        jumps++;
        expect(r.fuel).toBeCloseTo(Math.min(1, before + CELL), 1);
      });
    }
    expect(jumps).toBeGreaterThan(3);
  });
});

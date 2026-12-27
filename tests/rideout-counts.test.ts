import { describe, expect, it } from 'vitest';
import { CITY } from '../src/art/rideout/street/index.ts';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import type { Happening, RiderId, WeaponId } from '../src/rideout/Contract.ts';
import { evening } from '../src/rideout/Evening.ts';
import { RidePilot } from '../src/rideout/Pilot.ts';
import { CELL, RideOut, WAITS } from '../src/rideout/RideOut.ts';
import { RACE, onStage } from '../src/rideout/Rivals.ts';
import { RideCourse } from '../src/rideout/Course.ts';
import { duel, holding, tap, type Duel } from './rideout-duel.ts';
import { SKILLS, rideOut } from './rideout-rides.ts';

const mean = (list: readonly number[]): number => list.reduce((s, v) => s + v, 0) / list.length;
const rider = (d: Duel, id: RiderId): RideOut['sammy'] => d.ride.rivals.find((b) => b.id === id)!;
const told = (d: Duel, kind: Happening['kind']): Happening[] => d.told.filter((h) => h.kind === kind);

describe('A fall costs something, wherever it happens', () => {
  /** The same streets, with somebody who comes off at `z`. */
  const falls = [350, 900, 1400].flatMap((z) => [1, 2, 3, 4].map((i) => {
    let at = 0;
    let before = 0;
    const log = { z, lost: 0, lag: 0, hidden: 0, wait: 0, host: 0, on: [] as number[] };
    rideOut(SKILLS.good!, 8000 + i, 8, (r) => {
      if (!at && r.sammy.z >= z && !r.sammy.down && r.sammy.y <= 0) {
        at = r.t;
        before = r.place;
        r.sammy.tumble(1);
      }
      const t = r.t - at;
      if (!at || t > 8 || r.phase !== 'ride') return;
      log.lag = Math.max(log.lag, r.lag);
      if (t < 5) log.lost = r.place - before;
      if (!r.rivals.some((b) => !b.down && b.z > r.sammy.z && b.z < r.sammy.z + 18 && onStage(b.x, b.z - r.sammy.z, r.sammy.x) === b.x)) log.hidden += PHYSICS_DT;
      const those = r.minds.filter((m) => m.lingers >= 0);
      log.wait = Math.max(log.wait, those.length);
      if (those.some((m) => m.body === r.host)) log.host++;
      // Once he sits there: whoever does not wait for him and has seen nothing else to do rides as fast as ever.
      if (t > 2 && t < 4) for (const m of r.minds) if (m.lingers < 0 && !m.guest && !m.quarrels && m.body.act === 'ride' && m.body.z > r.sammy.z + 12) log.on.push(m.body.v / r.evening.cruise);
    });
    return log;
  }));

  it('the others ride on: places are gone, and the metres stay gone until he is faster than they are', () => {
    expect(mean(falls.map((f) => f.lost))).toBeGreaterThan(2);
    for (const f of falls) expect(f.lag, `${f.z}`).toBeGreaterThan(12);
    expect(mean(falls.flatMap((f) => f.on))).toBeGreaterThan(0.95);
  });

  it('three of them wait for him and stay in sight, and never the one to beat', () => {
    for (const f of falls) {
      expect(f.wait, `${f.z}`).toBe(3);
      expect(f.host, `${f.z}`).toBe(0);
      expect(f.hidden, `${f.z}`).toBeLessThan(4);
    }
    expect(mean(falls.map((f) => f.hidden))).toBeLessThan(1.5);
  });
});

describe('A lifted hand is a threat', () => {
  it('there is more time to answer it on the first evenings, and never less than half a second', () => {
    for (let n = 1; n < 30; n++) expect(evening(n + 1, 1).winds).toBeLessThanOrEqual(evening(n, 1).winds);
    expect(evening(1, 1).winds).toBeGreaterThan(0.6);
    expect(evening(30, 1).winds).toBe(0.5);
  });

  /** Nana lifts a hand beside him, and `late` seconds later somebody taps whose thumb was down for `since`. */
  const answers = (weapon: WeaponId | null, late: number, since = 0): Duel => {
    const d = duel(weapon, { nana: [1.2, 0.2] }, 300);
    const nana = rider(d, 'nana');
    nana.take('umbrella');
    nana.swing(-1);
    d.ride.fuel = 0.5;
    holding(d, 'nana', [1.2, 0.2], late);
    if (late < 1) d.go(PHYSICS_DT / 2, { swing: true, since });
    holding(d, 'nana', [1.2, 0.2], 0.3);
    return d;
  };

  it('whoever does not answer loses speed and half a cell, which is what whoever is quicker gets', () => {
    const [hit, first] = [answers(null, 1), answers(null, 0.3)];
    expect(told(hit, 'hit')).toHaveLength(1);
    expect(hit.ride.fuel).toBeCloseTo(0.5 - CELL / 2, 2);
    expect(first.ride.fuel).toBeGreaterThan(0.5 + CELL / 2 - 0.01);
    expect(first.ride.sammy.v).toBeGreaterThan(hit.ride.sammy.v + 1);
  });

  it('a tap counts from the moment the thumb came down', () => {
    // An umbrella is a little heavy.
    const late = evening(1, 1).winds * 1.15 - 0.05;
    expect(answers(null, late).told.some((h) => h.kind === 'steal')).toBe(false);
    expect(answers(null, late, 0.08).told.some((h) => h.kind === 'steal')).toBe(true);
  });

  it('what he would throw he hands over: the balloon bursts on whoever is about to strike, and a linzer makes a friend of him', () => {
    const wet = answers('balloon', 0.3);
    expect(told(wet, 'hit')).toMatchObject([{ who: 'nana', by: 'sammy', weapon: 'balloon' }]);
    expect(told(wet, 'splash')).toMatchObject([{ who: 'nana' }]);
    expect(wet.ride.shots).toHaveLength(0);
    // The balloon is still the thing in his hand. Hers lies further up the street.
    expect(wet.ride.sammy.weapon).toBe('balloon');
    expect(rider(wet, 'nana').weapon).toBeNull();
    const sweet = answers('linzer', 0.3);
    expect(told(sweet, 'hit')).toHaveLength(0);
    expect(told(sweet, 'catch')).toMatchObject([{ who: 'nana' }]);
    expect(sweet.ride.minds.find((m) => m.body.id === 'nana')!.friend).toBe(true);
  });

  it('never to strike is no way to win: as soon as an evening belongs to somebody it makes less than half as often as the same thumb with its hands', () => {
    // The fifth and the sixth ask for a place that a good thumb reaches without: that is where newcomers were stuck for five evenings in a row.
    const made = (fights: boolean): number => [7, 9, 10].flatMap((n) => Array.from({ length: 10 }, (_, i) => {
      const ride = new RideOut(n * 1000 + 40 + i, WAITS.first, n);
      const pilot = new RidePilot(SKILLS.good!, n * 1000 + 40 + i);
      while (ride.phase === 'wait' || ride.phase === 'ride') {
        const hands = pilot.decide(ride, PHYSICS_DT);
        ride.step(fights ? hands : { ...hands, swing: false }, PHYSICS_DT);
      }
      return ride.made;
    })).filter(Boolean).length;
    expect(made(false)).toBeLessThan(made(true) / 2);
  }, 240_000);
});

describe('Whoever has little of his balance left', () => {
  it('wobbles, until he has caught himself, and the next blow has him off', () => {
    const d = duel(null, { chef: [1.2, 0.2] }, 300);
    const chef = rider(d, 'chef');
    d.go(0.1);
    expect(chef.shaky).toBe(false);
    chef.balance = 0.2;
    d.go(PHYSICS_DT * 2);
    expect(chef.shaky).toBe(true);
    holding(d, 'chef', [1.2, 0.2], 0.05);
    tap(d);
    expect(told(d, 'fall')).toMatchObject([{ who: 'chef' }]);
    expect(chef.shaky).toBe(false);
  });

  it('stays on both wheels as long as he wobbles', () => {
    const highest = (balance: number): number => {
      let most = 0;
      const d = duel(null, { kid1: [2.5, 3] }, 300);
      const kid = rider(d, 'kid1');
      for (let t = 0; t < 8; t += 0.1) {
        kid.balance = balance;
        d.go(0.1, { wheel: t % 2 < 1.6 });
        if (t > 0.6) most = Math.max(most, kid.wheel);
      }
      return most;
    };
    expect(highest(1)).toBeGreaterThan(0.6);
    expect(highest(0.2)).toBeLessThan(0.1);
  });
});

describe('The last stretch', () => {
  it('begins under a banner', () => {
    const [banner] = CITY.sunset.posts.filter((p) => p.names.includes('ro-sheet-race'));
    expect(banner!.at! + new RideCourse(evening(1, 1)).sections[3]!.from).toBe(RACE);
  });

  it('there they strike back: hands go up beside him, and whoever is to be beaten lifts his own as soon as he is there', () => {
    let hands = 0;
    for (const n of [7, 8, 9, 10, 11, 12]) for (let i = 0; i < 3; i++) {
      const up = new Set<object>();
      rideOut(SKILLS.good!, n * 1000 + 60 + i, n, (r) => {
        if (r.phase !== 'ride' || r.sammy.z < RACE) return;
        for (const b of r.rivals) {
          if (!b.winding) up.delete(b);
          else if (!up.has(b) && Math.abs(b.z - r.sammy.z) < 1.5) {
            up.add(b);
            hands++;
          }
        }
      });
    }
    expect(hands / 18).toBeGreaterThan(0.4);
    for (const n of [7, 9, 10, 13]) {
      const { id } = evening(n, 5).host!;
      const d = duel(null, { [id]: [1.2, 0.3] }, RACE + 20, n);
      // What has been left of the greeting at the light.
      d.ride.truce = 0;
      for (let t = 0; t < 3 && !rider(d, id).winding; t += 0.1) holding(d, id, [1.2, 0.3], 0.1);
      expect(rider(d, id).winding, id).toBe(true);
    }
  }, 240_000);

  it('whoever is to be beaten comes to his side for that, if he is right in front of him, and is never faster for it', () => {
    for (const n of [7, 9, 10, 13]) {
      const { id } = evening(n, 5).host!;
      const from = (ahead: number): number => {
        const d = duel(null, { [id]: [2.4, ahead] }, RACE + 20, n);
        d.ride.truce = 0;
        const his = rider(d, id);
        const { cruise, legs } = d.ride.evening;
        for (let t = 0; t < 4; t += 0.05) {
          d.go(0.05);
          expect(his.v, id).toBeLessThan(cruise + legs + 1.4 + 5.6 + 1);
          if (his.winding) return t;
        }
        return Infinity;
      };
      expect(from(4), id).toBeLessThan(4);
    }
  });
});

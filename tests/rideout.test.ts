import { describe, expect, it } from 'vitest';
import { Atlas } from '../src/art/Atlas.ts';
import { drawRider, headOf } from '../src/art/rideout/riders/index.ts';
import { GAME } from '../src/game/GameConfig.ts';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import type { Happening, RiderId, WeaponId } from '../src/rideout/Contract.ts';
import { CAR_SIZE, POSES, RIDERS, WEAPONS, cameraOf } from '../src/rideout/Contract.ts';
import { AHEAD, RideCourse, solid } from '../src/rideout/Course.ts';
import { HOSTED, SPECIALS, evening, heat } from '../src/rideout/Evening.ts';
import { RidePilot } from '../src/rideout/Pilot.ts';
import { CELL, ENOUGH, RideOut, WAITS, idle, type Hands } from '../src/rideout/RideOut.ts';
import { CAST, RACE, UNSEEN, crew, onStage, type Rival } from '../src/rideout/Rivals.ts';
import { ARMS, SHOVE } from '../src/rideout/Weapons.ts';
import { TAMED } from '../src/rideout/view/Lens.ts';
import { Progression, goalById } from '../src/systems/Progression.ts';
import { Storage } from '../src/systems/Storage.ts';
import { duel, holding, tap } from './rideout-duel.ts';
import { SKILLS, replay, rideOut, wayThrough, type Log } from './rideout-rides.ts';

const mean = (list: readonly number[]): number => list.reduce((s, v) => s + v, 0) / list.length;
const share = (list: readonly Log[], f: (r: Log) => boolean): number => list.filter(f).length / list.length;
/** So many different streets on evening `n`. */
const rides = (skill: keyof typeof SKILLS, n: number, many: number): Log[] => Array.from({ length: many }, (_, i) => rideOut(SKILLS[skill]!, n * 1000 + i + 1, n));

const memory = (saved?: object): globalThis.Storage => {
  const page = new Map<string, string>();
  const book = { getItem: (k: string) => page.get(k) ?? null, setItem: (k: string, v: string) => void page.set(k, v) } as globalThis.Storage;
  if (saved) book.setItem(GAME.saveKey, JSON.stringify(saved));
  return book;
};

describe('An evening', () => {
  it('is the same one with the same number, down to the last centimetre', () => {
    const pilot = new RidePilot(SKILLS.casual!, 3);
    const hands: Hands[] = [];
    const first = new RideOut(3007, WAITS.first, 3);
    while (first.phase !== 'over') {
      const h = { ...pilot.decide(first, PHYSICS_DT) };
      hands.push(h);
      first.step(h, PHYSICS_DT);
    }
    const again = replay(hands, 3007, 3);
    expect(again.tally).toEqual(first.tally);
    expect(again.place).toBe(first.place);
    expect(again.riders.map((b) => [b.x, b.z, b.v])).toEqual(first.riders.map((b) => [b.x, b.z, b.v]));
  });

  it('is another one every time: other bends, other things, another crew', () => {
    const seen = new Set<string>();
    const crews = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const e = evening(4, seed);
      const c = new RideCourse(e);
      const bends = Array.from({ length: 40 }, (_, i) => Math.round(c.bend(i * 55) * 1000));
      seen.add(`${bends.join()}|${c.things.map((o) => `${o.id}${Math.round(o.z)}`).join()}`);
      crews.add(crew(e).map((s) => s.id + (s.brings ?? '')).join());
    }
    expect(seen.size).toBe(40);
    expect(crews.size).toBe(40);
  });

  it('asks for a little more than the one before, until it belongs to somebody who has to be beaten', () => {
    // 0 = no place counts any more.
    expect([1, 2, 3, 4, 5, 6, 7, 30].map((n) => evening(n, 1).needs)).toEqual([5, 5, 4, 4, 4, 3, 0, 0]);
    for (let n = 1; n < 30; n++) {
      const [now, next] = [evening(n, 1), evening(n + 1, 1)];
      expect(next.cruise).toBeGreaterThan(now.cruise);
      expect(next.wild).toBeLessThan(1);
      expect(next.needs).toBeLessThanOrEqual(now.needs);
      expect(next.good).toBeGreaterThan(now.good);
    }
    // And on the last stretch whoever has to be beaten is a little quicker than the one the evening before, for ever, and never by much. What is special about the host comes on top.
    const legs = (n: number): number => mean(Array.from({ length: 400 }, (_, i) => {
      const e = evening(n, i + 1);
      return e.legs - (e.host?.legs ?? 0) - (e.trails * Math.max(0, e.needs - 1)) / (RIDERS.length - 2);
    }));
    for (const n of [1, 2, 3, 4, 5, 6, 7, 11, 12, 15, 40, 90]) {
      expect(legs(n + 1) - legs(n), `${n}`).toBeGreaterThan(0.03);
      expect(legs(n + 1) - legs(n), `${n}`).toBeLessThan(0.5);
    }
    const armed = (n: number): number => mean(Array.from({ length: 60 }, (_, i) => crew(evening(n, i + 1)).filter((s) => s.brings).length));
    expect(armed(1)).toBeLessThan(4);
    expect(armed(6)).toBeGreaterThan(armed(2));
    expect(armed(12)).toBeGreaterThan(7);
    // On the evening of the fish market all of them are.
    expect(armed(3)).toBe(11);
  });

  it('has nothing special about it the first time. Each of the next five brings something new, and none is ever like the one before', () => {
    for (let seed = 1; seed < 50; seed++) {
      expect(evening(1, seed).special).toBeNull();
      expect(crew(evening(1, seed)).at(-1)!.id).toBe('turbo');
      expect(new Set([2, 3, 4, 5, 6].map((n) => evening(n, seed * n).special))).toEqual(new Set(SPECIALS));
      for (let n = 1; n < 30; n++) expect(evening(n + 1, seed + n).special, `evening ${n + 1}`).not.toBe(evening(n, seed).special);
    }
  });

  it('begins among friends, is wildest on the square, and ends as a race', () => {
    expect(heat(0)).toBe(0);
    expect(heat(0.6)).toBeGreaterThan(heat(0.15));
    expect(heat(0.6)).toBeGreaterThan(heat(0.9));
    for (let u = 0; u <= 1; u += 0.02) expect(heat(u)).toBeGreaterThanOrEqual(0);
  });
});

describe('The street to the river', () => {
  const streets = Array.from({ length: 90 }, (_, i) => new RideCourse(evening(1 + (i % 15), i + 1)));

  it('has bends a bicycle gets around, and nothing lies beside the road', () => {
    for (const c of streets) {
      for (let z = 0; z < c.length; z += 5) expect(Math.abs(c.bend(z))).toBeLessThan(1 / 58);
      for (const o of [...c.things, ...c.cars]) {
        expect(Math.abs(o.x)).toBeLessThan(c.half(o.z));
        expect(o.z).toBeGreaterThan(40);
        expect(o.z).toBeLessThan(c.length);
      }
    }
  });

  it('shows whatever lies on it long before one is there: nothing is hidden behind a hill', () => {
    for (const c of streets) {
      for (const o of c.things) {
        const eye = c.rise(o.z - 40) + 3.2;
        const top = c.rise(o.z) + 0.5;
        for (let u = 0.1; u < 0.95; u += 0.1) expect(c.rise(o.z - 40 * (1 - u)), `${o.id} at ${o.z}`).toBeLessThan(eye + (top - eye) * u);
      }
    }
  });

  it('has something to fly over, something new for the hand about every hundred metres, and all seven weapons in turn', () => {
    const gaps = streets.flatMap((c) => c.things.filter((o) => o.id === 'pick').map((o, i, all) => o.z - (all[i - 1]?.z ?? o.z)).slice(1));
    expect(mean(gaps)).toBeLessThan(110);
    for (const c of streets) {
      expect(c.things.filter((o) => o.id === 'ramp').length).toBeGreaterThanOrEqual(3);
      const picks = c.things.filter((o) => o.id === 'pick');
      picks.slice(1).forEach((o, i) => {
        expect(o.z - picks[i]!.z).toBeLessThan(165);
        expect(o.weapon).not.toBe(picks[i]!.weapon);
      });
      if (!c.evening.special) expect(new Set(picks.map((o) => o.weapon)).size).toBe(WEAPONS.length);
    }
  });

  it('is never shut: there is always a way through the traffic, for every kind of thumb', () => {
    for (const name of ['good', 'casual', 'nothing'] as const) {
      for (const n of [1, 4, 9]) {
        let i = 0;
        let shut = 0;
        rideOut(SKILLS[name]!, n * 1000 + 500, n, (r) => {
          if (r.phase === 'ride' && !r.sammy.down && i++ % 30 === 0 && !wayThrough(r)) shut++;
        });
        expect(shut, `${name}, evening ${n}`).toBe(0);
      }
    }
  });
});

describe('The street belongs to more than one', () => {
  it('no car drives through anything: it all lies beside their lanes, or they go round it, or wait', () => {
    const lanes = [1, 6, 8, 30].flatMap((n) => Array.from({ length: 40 }, (_, i) => new RideCourse(evening(n, i + 1))));
    let lies = 0;
    let inTheirWay = 0;
    for (const c of lanes) {
      for (const o of c.things) {
        const wide = solid(o.id);
        // Where a weapon lies is only decided when Sammy comes near.
        if (!wide || o.id === 'pick') continue;
        lies++;
        if (c.cars.some((k) => k.v > 0 && o.z > k.z - (AHEAD * k.v) / (c.evening.cruise - k.v) && o.z < k.z && Math.abs(o.x - k.x) < CAR_SIZE[k.id][0] / 2 + wide)) inTheirWay++;
      }
    }
    expect(inTheirWay / lies).toBeLessThan(0.03);
    // And on the way, whatever becomes of the plan. Before that it was every second ride.
    let through = 0;
    for (const [n, name] of [[2, 'casual'], [6, 'beginner'], [9, 'good']] as const) {
      for (let i = 0; i < 10; i++) {
        let any = false;
        rideOut(SKILLS[name]!, n * 1000 + i + 1, n, (r) => {
          for (const c of r.traffic.cars) {
            if (c.v < 0.3 || c.z - c.l > r.sammy.z + 70 || c.z + c.l < r.sammy.z - 3) continue;
            any ||= r.traffic.lies.some((o) => !o.gone && Math.abs(o.z - c.z) < c.l && Math.abs(o.x - c.x) < c.w + solid(o.id) * 0.6);
          }
        });
        if (any) through++;
      }
    }
    expect(through).toBeLessThan(2);
  }, 120_000);

  it('nobody is quite still at the red light, there is one bell, and they all go, but never two of them in the same moment', () => {
    for (const waits of [WAITS.ever, WAITS.first, WAITS.again]) {
      const ride = new RideOut(7, waits, 3);
      const told: Happening[] = [];
      ride.listener = (h) => void told.push(h);
      ride.step(idle(), PHYSICS_DT);
      expect(ride.rivals.filter((b) => b.waits === 'foot').length).toBeGreaterThan(5);
      expect(ride.rivals.filter((b) => b.waits === 'rolls').length).toBe(2);
      expect(ride.rivals.filter((b) => b.waits === 'stands').length).toBe(1);
      const from = new Map(ride.rivals.map((b) => [b, { does: b.waits, least: b.z, most: b.z, sways: 0 }]));
      while (ride.phase === 'wait') {
        ride.step(idle(), PHYSICS_DT);
        for (const [b, o] of from) {
          [o.least, o.most] = [Math.min(o.least, b.z), Math.max(o.most, b.z)];
          o.sways = Math.max(o.sways, Math.abs(b.lean));
        }
      }
      for (const [b, o] of from) {
        if (o.does === 'rolls') expect(o.most - o.least, b.id).toBeGreaterThan(0.3);
        else expect(o.most - o.least, b.id).toBeLessThan(0.1);
        if (o.does === 'stands') expect(o.sways, b.id).toBeGreaterThan(0.18);
      }
      expect(told.filter((h) => h.kind === 'bell').length).toBe(1);
      const off = new Map<string, number>();
      for (let t = 0; t < 1; t += PHYSICS_DT) {
        for (const b of ride.rivals) if (b.waits === null && !off.has(b.id)) off.set(b.id, t);
        ride.step(idle(), PHYSICS_DT);
      }
      const when = [...off.values()].sort((a, b) => a - b);
      expect(when.length).toBe(11);
      expect(when[10]! - when[0]!).toBeGreaterThan(0.3);
      expect(when[10]!).toBeLessThan(0.6);
      // Two may be off together. Three would be a parade.
      for (let i = 2; i < 11; i++) expect(when[i]! - when[i - 2]!).toBeGreaterThan(0);
    }
  });

  it('whoever slides over there stops at his neighbour\'s elbow: softly, without a sound, and the thumb may turn round at once', () => {
    for (const n of [7, 9, 10, 13]) for (const seed of [n * 1000 + 1, n * 1000 + 2]) for (const by of [0.02, 0.12]) {
      const ride = new RideOut(seed, WAITS.first, n);
      const { sammy } = ride;
      const told: Happening[] = [];
      ride.listener = (h) => void told.push(h);
      const host = ride.rivals.find((b) => b.id === ride.evening.host!.id)!;
      const side = Math.sign(host.x - sammy.x);
      const stood = host.x;
      let fast = 0;
      while (ride.t < -1.6) {
        const was = sammy.x;
        ride.step({ ...idle(), slide: by * side }, PHYSICS_DT);
        expect((host.x - sammy.x) * side, `${host.id} on evening ${n}`).toBeGreaterThan(0.9);
        // The last centimetres are slow ones.
        if ((host.x - sammy.x) * side < 0.97) fast = Math.max(fast, Math.abs(sammy.x - was) / PHYSICS_DT);
      }
      expect(Math.abs(sammy.x - host.x)).toBeLessThan(1.05);
      expect(fast).toBeLessThan(1.5);
      expect(host.x).toBeCloseTo(stood, 5);
      const at = sammy.x;
      for (let i = 0; i < 24; i++) ride.step({ ...idle(), slide: -0.02 * side }, PHYSICS_DT);
      expect((at - sammy.x) * side).toBeGreaterThan(0.1);
      expect(told.filter((h) => h.kind !== 'bell')).toEqual([]);
    }
  });

  it('when nothing happens for a while, two of the others settle something in front of him. None of them falls, and no place changes by it', () => {
    let quarrels = 0;
    let seen = 0;
    for (const n of [1, 4, 8]) {
      for (let i = 0; i < 8; i++) {
        let last = 0;
        let before = 0;
        let on = false;
        rideOut(SKILLS.beginner!, n * 1000 + i + 1, n, (r) => {
          const now = r.minds.some((m) => m.quarrels);
          // Never begins while something else is going on. What happens in the very same moment nobody can have known.
          // (`DULL` is 2.8 s since the others ride on by themselves: with 3.4 s the good thumb had more than a second and a half of nothing on average.)
          if (now && !on) expect(r.t - before).toBeGreaterThan(2.7);
          on = now;
          before = last;
        }, (h, r) => {
          if (r.phase !== 'ride') return;
          if (h.kind === 'hit' && h.by !== 'sammy' && h.who !== 'sammy') {
            quarrels++;
            const it = r.rivals.find((b) => b.id === h.who)!;
            const by = r.rivals.find((b) => b.id === h.by)!;
            if (it.z < r.sammy.z + 17) seen++;
            // Further away than his own arm reaches, or it would look as if it was he who has struck somebody.
            expect(Math.min(it.z, by.z) - r.sammy.z).toBeGreaterThan(4);
            expect(it.down).toBe(false);
          }
          // What the others run into is no event for him.
          if (h.kind === 'hit' || h.kind === 'fall' || h.kind === 'pick' || (h.kind === 'bump' && h.who === 'sammy')) last = r.t;
        });
      }
    }
    expect(quarrels / 24).toBeGreaterThan(1.5);
    expect(quarrels / 24).toBeLessThan(9);
    expect(seen / quarrels).toBeGreaterThan(0.85);
  });

  // On 120 streets it is 9 of a hundred rides for the casual thumb, whom his wheelies take away from the others now and then, and 21 for the one who does nothing but steer (18 before they did).
  for (const [name, most] of [['good', 0.08], ['casual', 0.1], ['beginner', 0.2]] as const) {
    it(`is hardly ever quiet for more than eight seconds, and never for much more: ${name}`, () => {
      const list = [1, 5, 8, 15].flatMap((n) => rides(name, n, 10));
      expect(share(list, (r) => Math.max(...r.gaps) > 8)).toBeLessThanOrEqual(most);
      for (const r of list) expect(Math.max(...r.gaps)).toBeLessThan(10);
    });
  }
});

describe('Whose evening it is', () => {
  const face = (n: number): string => `${evening(n, 1).host?.id ?? ''} ${evening(n, 1).special ?? ''}`;

  it('from the seventh on somebody is the host, and until the forty-ninth no evening has the face of another one', () => {
    for (let n = 1; n < HOSTED; n++) expect(evening(n, 1).host).toBeNull();
    expect(new Set(Array.from({ length: 48 }, (_, i) => face(i + 1))).size).toBe(48);
    expect(face(49)).toBe(face(7));
  });

  it('he waits right beside Sammy, he is the one to beat, and what he likes is in most hands and on most corners', () => {
    for (const n of [7, 9, 15, 30]) {
      let held = 0;
      let brought = 0;
      let lies = 0;
      let his = 0;
      for (let seed = 1; seed <= 30; seed++) {
        const e = evening(n, seed);
        const seats = crew(e);
        const last = seats[seats.length - 1]!;
        expect(last.id).toBe(e.host!.id);
        expect(last.from).toBeLessThan(1);
        expect(seats.filter((s) => s.from < 1).length).toBe(1);
        for (const s of seats) if (s.brings) {
          held++;
          if (s.brings === e.host!.brings) brought++;
        }
        for (const o of new RideCourse(e).things) if (o.id === 'pick') {
          lies++;
          if (o.weapon === e.host!.brings) his++;
        }
      }
      expect(brought / held, `${n}`).toBeGreaterThan(0.5);
      expect(his / lies, `${n}`).toBeGreaterThan(0.3);
      expect(his / lies, `${n}`).toBeLessThan(0.6);
    }
  });
});

describe('Whoever rides well wins, and whoever rides badly still gets there', () => {
  const first = { good: rides('good', 1, 12), casual: rides('casual', 1, 40), beginner: rides('beginner', 1, 60), nothing: rides('nothing', 1, 24) };
  const seventh = { good: rides('good', 7, 24), casual: rides('casual', 7, 40), beginner: rides('beginner', 7, 12) };
  const thirteenth = { good: rides('good', 13, 40), casual: rides('casual', 13, 24) };
  const made = (list: readonly Log[]): number => share(list, (r) => r.ride.made);

  it('the first evening is an easy one: whoever strikes makes it, whoever only steers makes it about every other time, and whoever does nothing hardly ever', () => {
    expect(made(first.good)).toBeGreaterThan(0.9);
    expect(made(first.casual)).toBeGreaterThan(0.85);
    expect(made(first.beginner)).toBeGreaterThan(0.2);
    expect(made(first.beginner)).toBeLessThan(0.75);
    expect(mean(first.beginner.map((r) => r.ride.place))).toBeLessThan(8);
    expect(made(first.nothing)).toBeLessThan(0.25);
  });

  it('from there it is a slope and no cliff: a casual thumb beats the first host about every other time, and a good one is that far with the seventh of them', () => {
    expect(made(seventh.casual)).toBeGreaterThan(0.25);
    expect(made(seventh.casual)).toBeLessThan(0.7);
    expect(made(seventh.good)).toBeGreaterThan(made(seventh.casual) + 0.15);
    expect(made(seventh.beginner)).toBeLessThan(0.35);
    expect(made(thirteenth.good)).toBeGreaterThan(0.3);
    expect(made(thirteenth.good)).toBeLessThan(0.85);
    expect(made(thirteenth.good)).toBeGreaterThan(made(thirteenth.casual) + 0.1);
    expect(made(thirteenth.casual)).toBeLessThan(0.5);
    expect(mean(seventh.casual.map((r) => r.ride.place))).toBeLessThan(6);
  });

  it('every evening is the same for whoever comes back: how often it was lost before is written down nowhere and changes nothing', () => {
    const store = new Storage(memory());
    const book = new Progression(store);
    const before = evening(6, 5);
    for (let i = 0; i < 9; i++) {
      const lost = new RideOut(9, WAITS.first, store.data.evening.open);
      lost.phase = 'over';
      lost.place = 12;
      book.rideOut(lost);
    }
    expect(store.data.evening).toEqual({ open: 1, best: 12 });
    expect(evening(6, 5)).toEqual(before);
    // And no crew waits in the race for somebody who only steers.
    for (let i = 0; i < 60; i++) expect(evening(1 + (i % 20), 7000 + i).legs).toBeGreaterThan(0);
  });

  it('the last stretch is a race that he wins or loses himself: whoever only steers there falls back, whoever fights wins places', () => {
    /** Places won between the last corner and the river, on average. */
    const won = (fights: boolean): number => mean(Array.from({ length: 72 }, (_, i) => {
      const n = 1 + (i % 6);
      const ride = new RideOut(8200 + i, WAITS.first, n);
      const pilot = new RidePilot(SKILLS.casual!, 8200 + i);
      let from = 0;
      while (ride.phase === 'wait' || ride.phase === 'ride') {
        const hands = pilot.decide(ride, PHYSICS_DT);
        if (ride.sammy.z > RACE && !from) {
          from = ride.place;
          if (fights) ride.fuel = 1;
        }
        ride.step(from && !fights ? { ...hands, wheel: false, swing: false, boost: false } : hands, PHYSICS_DT);
      }
      return from - ride.place;
    }));
    expect(won(false)).toBeLessThan(-1);
    expect(won(true)).toBeGreaterThan(0.3);
  });

  it('and in that race nobody rides faster or slower for his sake, however far away he is and whether he lies on the road', () => {
    /** How fast the others ride on average after three seconds of the race, always on the same metres of it, with Sammy so many metres further up the street. */
    const pace = (ahead: number, falls: boolean): number[] => {
      const ride = new RideOut(77, WAITS.first, 3);
      const pilot = new RidePilot(SKILLS.casual!, 77);
      while (ride.sammy.z < RACE + 10) ride.step(pilot.decide(ride, PHYSICS_DT), PHYSICS_DT);
      ride.rivals.forEach((b, i) => Object.assign(b, { x: i % 2 ? 3.6 : -3.6, z: RACE + 30 + 3 * i, y: 0, vy: 0, v: 17, act: 'ride', balance: 1, woozy: 0 }));
      ride.traffic.cars.length = 0;
      ride.sammy.z = RACE + 30 + ahead;
      if (falls) ride.sammy.tumble(1);
      for (let t = 0; t < 3; t += PHYSICS_DT) ride.step(idle(), PHYSICS_DT);
      return ride.rivals.map((b) => b.v);
    };
    const usual = pace(-28, false);
    expect(mean(usual)).toBeGreaterThan(17);
    for (const [ahead, falls] of [[-28, true], [-15, false], [60, false]] as const) expect(mean(pace(ahead, falls)), `${ahead} ${falls}`).toBeCloseTo(mean(usual), 0);
  });

  it('everybody has one sprint in that race, just as long as anybody else\'s and each of them somewhere else', () => {
    for (let i = 0; i < 6; i++) {
      const at = new Map<RiderId, number>();
      const seconds = new Map<RiderId, number>();
      rideOut(SKILLS.casual!, 8300 + i, 1 + i, (r) => {
        if (r.phase !== 'ride' || r.race < 1) return;
        for (const b of r.rivals) if (b.boosting) {
          if (!at.has(b.id)) at.set(b.id, b.z);
          seconds.set(b.id, (seconds.get(b.id) ?? 0) + PHYSICS_DT);
        }
      });
      expect(at.size).toBeGreaterThan(5);
      expect(new Set([...at.values()].map((z) => Math.round(z / 5))).size).toBeGreaterThan(at.size / 2);
      for (const s of seconds.values()) expect(s).toBeLessThan(3.5);
    }
  });

  it('nobody is out of reach on the way: whoever is fast enough gets past the one to beat long before the race', () => {
    const early = rides('perfect', 1, 12).filter((r) => r.places.slice(0, 6).includes(1));
    expect(early.length).toBeGreaterThan(0);
  });

  it('whoever does nothing at all still reaches the river, and hardly ever in time', () => {
    const late = [3, 6, 14].flatMap((n) => rides('nothing', n, 6));
    for (const r of [...first.nothing, ...late]) {
      expect(r.ride.phase).toBe('over');
      expect(r.ride.tally.seconds).toBeLessThan(170);
    }
    expect(made(late)).toBeLessThan(0.35);
  });

  it('takes a minute and three quarters to two minutes and twenty seconds the first time', () => {
    for (const r of [...first.good, ...first.casual, ...first.beginner]) {
      expect(r.ride.tally.seconds).toBeGreaterThan(105);
      expect(r.ride.tally.seconds).toBeLessThan(140);
    }
  });
});

describe('Nobody rides alone', () => {
  /** Twenty streets for each thumb, over the first six evenings. */
  const all = (['perfect', 'good', 'casual'] as const).map((name) => ({ name, list: Array.from({ length: 20 }, (_, i) => rideOut(SKILLS[name]!, 700 + i, 1 + (i % 6))) }));

  it.each(all)('$name: always in the middle of it, from the light to the river', ({ list }) => {
    const of = (f: (r: Log) => number): number => mean(list.map(f));
    // Five seconds after the light he is among them, and by second eight the first hand has come down.
    expect(of((r) => Math.floor(r.start))).toBeGreaterThan(3);
    expect(of((r) => r.first)).toBeLessThan(8);
    expect(of((r) => r.company)).toBeGreaterThan(3);
    expect(of((r) => r.alone)).toBeLessThan(2);
    expect(Math.max(...list.map((r) => r.alone))).toBeLessThan(9);
    // And he sees them: also when he leads, somebody hangs on to him.
    expect(of((r) => r.seen)).toBeGreaterThan(2);
    expect(of((r) => r.unseen)).toBeLessThan(1.5);
    expect(of((r) => r.leads)).toBeLessThan(0.15);
    // And they never only ride there for long: somebody strikes, falls, comes, goes, or takes to one wheel.
    expect(of((r) => r.dull)).toBeLessThan(1.5);
    // It is longer than that in two of a hundred rides, whatever the numbers are.
    expect(list.filter((r) => r.dull > 4.5).length).toBeLessThanOrEqual(1);
    expect(Math.max(...list.map((r) => r.dull))).toBeLessThan(7.5);
    // Something happens all the time, and it is hardly ever quiet for long.
    expect(of((r) => mean(r.gaps))).toBeLessThan(2);
    expect(of((r) => mean(r.asks))).toBeLessThan(1.5);
    expect(of((r) => (r.ride.tally.passed * 60) / r.ride.tally.seconds)).toBeGreaterThan(5);
    expect(of((r) => r.held.size)).toBeGreaterThan(4);
  });

  it('somebody with something in their hand comes to say hello within seven seconds of the start, once, and whoever is awake takes it away', () => {
    const taken: Record<string, number> = {};
    for (const name of ['nothing', 'beginner', 'casual', 'good'] as const) {
      let greeted = 0;
      let struck = 0;
      let settled = 0;
      let blows = 0;
      taken[name] = 0;
      const many = 24;
      for (let i = 0; i < many; i++) {
        let hello = false;
        let blow = false;
        let mine = false;
        let first = false;
        rideOut(SKILLS[name]!, 900 + i, 1 + (i % 3), (r) => {
          if (r.t < 7) hello ||= r.rivals.some((b) => b.act === 'swing' && b.weapon !== null && Math.abs(b.z - r.sammy.z) < 2.5 && Math.abs(b.x - r.sammy.x) < 2.5);
        }, (h, r) => {
          // A quick thumb does not wait until that hand is up. That takes nothing away, but it settles it just as well.
          if (r.t < 7 && h.kind === 'hit' && h.by === 'sammy') first ||= r.rivals.some((b) => b.id === h.who && b.weapon !== null);
          if (r.t >= 12) return;
          mine ||= h.kind === 'steal';
          if (h.kind !== 'hit' || h.who !== 'sammy') return;
          blow = true;
          blows++;
        }, 12.5);
        if (hello || first) greeted++;
        if (blow) struck++;
        if (mine) taken[name]++;
        if (blow || mine || first) settled++;
      }
      expect(greeted, name).toBeGreaterThanOrEqual(0.75 * many);
      // Either the hand comes down on him, or he was quicker.
      expect(settled, name).toBeGreaterThanOrEqual(0.8 * many);
      if (name === 'nothing' || name === 'beginner') expect(struck, name).toBeGreaterThanOrEqual(0.7 * many);
      // A hello, not a beating.
      expect(blows / many, name).toBeLessThan(1.6);
    }
    expect(taken.nothing).toBe(0);
    expect(taken.casual).toBeGreaterThan(taken.beginner!);
    expect(taken.good).toBeGreaterThanOrEqual(5);
  });

  it('somebody rides up until they are handlebar to handlebar, stays for a swing or two and is off again: one on each side at most', () => {
    for (const name of ['nothing', 'beginner', 'casual', 'good'] as const) {
      let came = 0;
      let got = 0;
      let struck = 0;
      let two = 0;
      let signs = 0;
      const stays: number[] = [];
      const near = new Map<Rival, number>();
      for (const n of [1, 5, 9]) {
        for (let i = 0; i < 3; i++) {
          near.clear();
          rideOut(SKILLS[name]!, n * 100 + 60 + i, n, (r) => {
            if (r.phase !== 'ride') return;
            for (const side of [-1, 1]) if (r.minds.filter((m) => m.guest === side).length > 1) two++;
            for (const m of r.minds) {
              const { body: b } = m;
              if (m.guest && !near.has(m)) {
                came++;
                near.set(m, 0);
              }
              if (m.guest && Math.abs(b.z - r.sammy.z) < 1.4 && Math.abs(b.x - r.sammy.x) < 1.7) near.set(m, near.get(m)! + PHYSICS_DT);
              if (m.guest || !near.has(m)) continue;
              const t = near.get(m)!;
              if (t) got++;
              if (b.reels || b.down) struck++;
              else if (t) stays.push(t);
              near.delete(m);
            }
          }, (h) => {
            if (h.kind === 'bell') signs++;
          });
        }
      }
      expect(two, name).toBe(0);
      expect(came / 9, name).toBeGreaterThan(16);
      expect(signs / 9, name).toBeGreaterThan(5);
      if (name === 'nothing' || name === 'beginner') {
        // As close as that, and long enough for any thumb.
        expect(got / came, name).toBeGreaterThan(0.75);
        expect(mean(stays), name).toBeGreaterThan(1.8);
        expect(Math.max(...stays), name).toBeLessThan(6);
        // A thumb thinks once about each of them, and once more when a hand goes up. The casual one takes every other chance.
      } else expect(struck / came, name).toBeGreaterThan(name === 'good' ? 0.5 : 0.35);
    }
  }, 120_000);

  it('when nothing has happened for a while, something to pick up lies in front of him', () => {
    let steps = 0;
    let there = 0;
    for (const n of [1, 5, 9]) {
      for (let i = 0; i < 4; i++) {
        rideOut(SKILLS.beginner!, n * 100 + 40 + i, n, (r) => {
          if (r.phase !== 'ride' || r.dull < 3.6 || r.sammy.down || r.sammy.z > r.course.length - 100) return;
          const next = r.things.filter((o) => o.id === 'pick' && !o.gone && o.z > r.sammy.z);
          if (!next.length) return;
          steps++;
          if (next.some((o) => o.z < r.sammy.z + 81)) there++;
        });
      }
    }
    expect(steps).toBeGreaterThan(500);
    expect(there / steps).toBeGreaterThan(0.98);
  });

  it('nobody rides away from whoever has fallen behind: they look round for him, with an arm in the air', () => {
    let falls = 0;
    let calls = 0;
    for (const n of [1, 4, 8]) {
      for (let i = 0; i < 40; i++) {
        let since = Infinity;
        let seen = false;
        const was = new Map<string, string>();
        rideOut(SKILLS.casual!, n * 100 + 20 + i, n, (r) => {
          if (r.phase !== 'ride' || r.race > 0) return;
          const end = (since += PHYSICS_DT) > 9 && since < 100;
          for (const b of r.rivals) {
            if (b.act === 'cheer' && was.get(b.id) !== 'cheer' && b.z > r.sammy.z + 4) seen = true;
            was.set(b.id, b.act);
          }
          if (!end) return;
          falls++;
          if (seen) calls++;
          since = Infinity;
        }, (h) => {
          if (h.kind !== 'fall' || h.who !== 'sammy') return;
          since = 0;
          seen = false;
        });
      }
    }
    expect(falls).toBeGreaterThan(3);
    expect(calls / falls).toBeGreaterThan(0.7);
  }, 400_000);

  it('nobody stays inside anybody else for long, and nobody in the picture is ever inside a car', () => {
    // In ninety rides two of them shared a place for 0.63 s at most, shoulder to shoulder. The second street is one of the worst.
    for (const n of [1, 3, 6]) {
      const since = new Map<string, number>();
      let longest = 0;
      let inside = 0;
      rideOut(SKILLS.casual!, n * 1000 + 2, n, (r) => {
        if (r.phase !== 'ride') return;
        r.riders.forEach((a, i) => {
          for (const b of r.riders.slice(i + 1)) {
            const pair = a.id + b.id;
            const touch = !a.down && !b.down && Math.abs(a.z - b.z) < 1.2 && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.8;
            since.set(pair, touch ? (since.get(pair) ?? 0) + PHYSICS_DT : 0);
            longest = Math.max(longest, since.get(pair)!);
          }
          if (a.z > r.sammy.z - UNSEEN / 2) for (const c of r.traffic.cars) if (Math.abs(c.z - a.z) < c.l && Math.abs(c.x - a.x) < c.w && a.y < c.h * 0.5) inside++;
        });
      });
      expect(longest, `evening ${n}`).toBeLessThan(0.7);
      expect(inside, `evening ${n}`).toBe(0);
    }
  });

  it('hardly ever does somebody ride between him and the eye, though the best company is close', () => {
    for (const name of ['good', 'casual', 'beginner'] as const) {
      let covered = 0;
      let steps = 0;
      for (const n of [1, 3, 6]) {
        rideOut(SKILLS[name]!, n * 1000 + 31, n, (r) => {
          if (r.phase !== 'ride') return;
          steps++;
          // Nearer to the camera than he is, and in front of a good part of him.
          if (r.rivals.some((b) => b.z - r.sammy.z < -0.5 && b.z - r.sammy.z > -3.4 && Math.abs(b.x - r.sammy.x) < 0.75)) covered++;
        });
      }
      expect(covered / steps, name).toBeLessThan(0.07);
    }
  });
});

describe('Behind the line', () => {
  it('whoever comes in too late may go again almost at once, whoever has made it sees the river first, and nobody taps it away by accident', () => {
    for (const [place, from] of [[1, ENOUGH.made], [12, ENOUGH.late]] as const) {
      const d = duel(null, {}, new RideOut(5).course.length - 6);
      while (d.ride.phase === 'ride') d.go(PHYSICS_DT / 2);
      d.ride.place = place;
      // A thumb that goes on tapping, five times a second.
      while (d.ride.phase === 'home') {
        d.go(PHYSICS_DT / 2, { swing: true });
        d.go(0.19);
      }
      expect(d.ride.phase).toBe('over');
      expect(d.ride.rolled, `place ${place}`).toBeGreaterThan(from);
      expect(d.ride.rolled, `place ${place}`).toBeLessThan(from + 0.25);
    }
    expect(ENOUGH.late).toBeLessThan(1.6);
    expect(ENOUGH.made).toBeGreaterThan(ENOUGH.late + 1);
  });

  /** Metres to either side of Sammy: beside the board on a phone held sideways, an upright phone, a window on a desk. */
  it.each([2.2, 3, 5.5])('with %s m to either side all of them are in the picture, and next to nobody hides anybody\'s face', (frame) => {
    for (const [name, n] of [['casual', 1], ['beginner', 6], ['perfect', 3], ['beginner', 2]] as const) {
      let steps = 0;
      let hidden = 0;
      let cut = 0;
      for (const seed of [60 + n, 160 + n, 260 + n]) rideOut(SKILLS[name]!, seed, n, (r) => {
        // When Sammy has won, the camera looks from further away and from higher up.
        const { back, size } = cameraOf(r);
        r.frame = frame / size;
        if (r.rolled < 4.5) return;
        steps++;
        // Where the middle of a face is in the picture, in metres at Sammy's distance, seen from as high as beside the board.
        const faces = r.rivals.map((b) => {
          const k = back / (back + b.z - r.sammy.z);
          // As `Lens.grown` draws them: behind the winner they hardly grow, though the road under them does.
          const g = size < 1 && k > 1 ? k ** (1 - TAMED) : k;
          return { x: (b.x - r.sammy.x * 0.8) * k, y: (2.3 / size) * k - 1.75 * g, g };
        });
        for (const f of faces) if (Math.abs(f.x) + 0.4 * f.g > r.frame) cut++;
        faces.forEach((a, i) => faces.slice(i + 1).forEach((b) => {
          if (Math.hypot(a.x - b.x, a.y - b.y) < 0.12 * (a.g + b.g)) hidden++;
        }));
      });
      expect(steps, name).toBeGreaterThan(300);
      expect(cut / steps, name).toBeLessThan(0.1);
      expect(hidden / steps, name).toBeLessThan(1);
    }
  });
});

describe('What he holds in his hand', () => {
  it('is worth more than an empty one, and is used up', () => {
    for (const weapon of ['paper', 'bread', 'umbrella', 'fish', 'noodle'] as const) {
      const d = duel(weapon, { boom: [1.2, 0.2] });
      const boom = d.ride.rivals.find((b) => b.id === 'boom')!;
      tap(d);
      const { take, whole } = ARMS[weapon];
      expect(boom.balance, weapon).toBeCloseTo(1 - take * whole * CAST.boom.tough, 2);
      expect(ARMS[weapon].take).toBeGreaterThan(0.25);
      d.ride.sammy.used = ARMS[weapon].uses - 1;
      d.go(0.5);
      Object.assign(boom, { x: d.ride.sammy.x + 1.2, y: 0, vy: 0, z: d.ride.sammy.z + 0.2, act: 'ride' });
      tap(d);
      expect(d.told.some((h) => h.kind === 'broke' && h.weapon === weapon), weapon).toBe(true);
      expect(d.ride.sammy.weapon).toBeNull();
    }
  });

  it('an umbrella opens and off he sails, a fish makes him ride in wavy lines, a noodle reaches both sides', () => {
    const far = (w: WeaponId): number => {
      const d = duel(w, { boom: [1.2, 0.2] });
      tap(d);
      d.go(0.7);
      return d.ride.rivals.find((b) => b.id === 'boom')!.x - d.ride.sammy.x;
    };
    expect(far('umbrella')).toBeGreaterThan(far('paper') + 0.4);
    const fish = duel('fish', { boom: [1.2, 0.2] });
    tap(fish);
    expect(fish.ride.rivals.find((b) => b.id === 'boom')!.woozy).toBeGreaterThan(2);
    const noodle = duel('noodle', { boom: [1.3, 0.2], chef: [-1.3, 0.1] });
    tap(noodle);
    expect(noodle.told.filter((h) => h.kind === 'hit').length).toBe(2);
    const bread = duel('bread', { boom: [1.3, 0.2], chef: [-1.3, 0.1] });
    tap(bread);
    expect(bread.told.filter((h) => h.kind === 'hit').length).toBe(1);
  });

  it('a balloon hits whoever is in its way, and whoever catches a linzer stops to eat it', () => {
    const wet = duel('balloon', {});
    holding(wet, 'suit', [0.5, 9], 1, { swing: true });
    expect(wet.told.some((h) => h.kind === 'splash')).toBe(true);
    expect(wet.told.some((h) => h.kind === 'hit' && h.who === 'suit' && h.weapon === 'balloon')).toBe(true);
    const sweet = duel('linzer', {});
    holding(sweet, 'suit', [0.5, 9], 1, { swing: true });
    const suit = sweet.ride.rivals.find((b) => b.id === 'suit')!;
    expect(sweet.told.some((h) => h.kind === 'catch' && h.who === 'suit')).toBe(true);
    expect(suit.act).toBe('eat');
    expect(suit.balance).toBe(1);
    sweet.go(1.2);
    expect(suit.z).toBeLessThan(sweet.ride.sammy.z + 14);
  });

  /** The way something takes that he throws while he slides `aside` metres to the side, and what became of it. */
  const thrown = (weapon: 'balloon' | 'linzer', others: Parameters<typeof duel>[1], aside = 0): { way: { x: number; y: number; ahead: number }[]; told: Happening[] } => {
    const d = duel(weapon, {});
    d.go(PHYSICS_DT / 2, { slide: aside });
    d.go(0.1);
    const way: { x: number; y: number; ahead: number }[] = [];
    for (let i = 0; i < 200; i++) {
      for (const b of d.ride.rivals) {
        const at = others[b.id];
        if (at && b.act === 'ride') Object.assign(b, { x: at[0], z: d.ride.sammy.z + at[1], v: d.ride.sammy.v });
      }
      d.go(PHYSICS_DT / 2, { swing: i === 0 });
      const s = d.ride.shots[0];
      if (s) way.push({ x: s.x, y: s.y, ahead: s.z - d.ride.sammy.z });
    }
    return { way, told: d.told };
  };

  it('what he throws keeps its line whoever is there, and goes where he was going', () => {
    for (const weapon of ['balloon', 'linzer'] as const) for (const aside of [0, 1, -1]) {
      const alone = thrown(weapon, {}, aside).way;
      const beside = thrown(weapon, { suit: [-2.6 * (aside || 1), 7], nana: [-3.4 * (aside || 1), 11] }, aside);
      expect(beside.told.some((h) => h.kind === 'hit' || h.kind === 'catch'), `${weapon} ${aside}`).toBe(false);
      expect(beside.way.length).toBe(alone.length);
      for (const [i, p] of alone.entries()) expect(beside.way[i]!.x, `${weapon} ${aside}`).toBeCloseTo(p.x, 6);
      // A straight line, to the side at the speed at which he was sliding.
      const { length } = alone;
      expect(length).toBeGreaterThan(60);
      const step = (alone[length - 1]!.x - alone[0]!.x) / (length - 1);
      for (let i = 1; i < length; i++) expect(alone[i]!.x - alone[i - 1]!.x).toBeCloseTo(step, 5);
      expect(Math.sign(Math.round(step * 1e6))).toBe(aside);
    }
  });

  it('it hits as wide as it looks: a shoulder is enough, and a metre beside him is a miss', () => {
    for (const weapon of ['balloon', 'linzer'] as const) for (const side of [-1, 1]) {
      const lands = (dx: number): boolean => thrown(weapon, { suit: [dx * side, 8] }).told.some((h) => h.kind === 'hit' || h.kind === 'catch');
      expect(lands(0), weapon).toBe(true);
      expect(lands(0.65), weapon).toBe(true);
      expect(lands(1), weapon).toBe(false);
    }
  });

  it('thrown at nobody it flies all the same and comes down on the street, and the empty hand strikes nobody instead', () => {
    for (const weapon of ['balloon', 'linzer'] as const) {
      const { way, told } = thrown(weapon, { boom: [1.2, 0.2] });
      expect(told.filter((h) => h.kind === (weapon === 'balloon' ? 'splash' : 'crumbs')), weapon).toHaveLength(1);
      expect(told.some((h) => h.kind === 'hit' || h.kind === 'catch'), weapon).toBe(false);
      const last = way[way.length - 1]!;
      expect(last.y).toBeLessThan(0.4);
      expect(last.ahead).toBeGreaterThan(9);
      expect(last.ahead).toBeLessThan(20);
      // Never so high that it could fly over somebody.
      expect(Math.max(...way.map((p) => p.y))).toBeLessThan(2.1);
    }
  });

  it('a lifted hand can be answered: a thumb that comes down a third of a second later gets there first', () => {
    const d = duel(null, { nana: [1.2, 0.2] }, 300);
    const nana = d.ride.rivals.find((b) => b.id === 'nana')!;
    nana.weapon = 'umbrella';
    nana.swing(-1);
    holding(d, 'nana', [1.2, 0.2], 0.35);
    tap(d);
    expect(d.told.some((h) => h.kind === 'steal')).toBe(true);
    d.go(0.5);
    expect(d.told.some((h) => h.kind === 'hit' && h.who === 'sammy')).toBe(false);
  });

  it('whoever is hit while he winds up loses what he was going to swing', () => {
    const d = duel(null, { nana: [1.2, 0.2] });
    const nana = d.ride.rivals.find((b) => b.id === 'nana')!;
    nana.weapon = 'umbrella';
    nana.swing(-1);
    d.go(0.1);
    expect(nana.winding).toBe(true);
    tap(d);
    expect(d.told.some((h) => h.kind === 'steal')).toBe(true);
    expect(d.ride.sammy.weapon).toBe('umbrella');
    expect(nana.weapon).toBeNull();
    expect(d.ride.tally.steals).toBe(1);
  });

  it('what looks like a miss is one: he reaches as far as his arm and what is in it, and does not lean over for anybody', () => {
    for (const weapon of [null, 'umbrella', 'bread'] as const) for (const side of [-1, 1]) {
      const reach = weapon ? ARMS[weapon].reach : SHOVE.reach;
      const struck = (dx: number, dz: number): boolean => {
        const d = duel(weapon, {});
        holding(d, 'boom', [dx * side, dz], PHYSICS_DT / 2);
        holding(d, 'boom', [dx * side, dz], 0.14, { swing: true });
        expect(Math.abs(d.ride.sammy.x), `${weapon}`).toBeLessThan(0.05);
        return d.told.some((h) => h.kind === 'hit' && h.who === 'boom');
      };
      expect(struck(reach - 0.1, 0.3), `${weapon}`).toBe(true);
      expect(struck(reach + 0.35, 0.3), `${weapon}`).toBe(false);
      expect(struck(1.1, 4), `${weapon}`).toBe(false);
    }
  });

  it('a hit on somebody in front is worth his place at once, and for a while it stays that way', () => {
    for (const weapon of [null, 'paper', 'bread', 'umbrella', 'fish', 'noodle'] as const) {
      const d = duel(weapon, { suit: [0.9, 1.7] }, 300);
      const suit = d.ride.rivals.find((b) => b.id === 'suit')!;
      d.go(PHYSICS_DT);
      expect(d.ride.place, `${weapon}`).toBe(2);
      tap(d);
      expect(d.told.some((h) => h.kind === 'hit' && h.who === 'suit'), `${weapon}`).toBe(true);
      expect(d.ride.place, `${weapon}`).toBe(1);
      // First he takes it at Sammy's side, where it can be seen, and then he is behind him.
      for (let i = 0; i < 9; i++) {
        d.go(0.5);
        expect(d.ride.place, `${weapon}`).toBe(1);
        if (i > 7) expect(suit.z, `${weapon}`).toBeLessThan(d.ride.sammy.z);
      }
    }
  });

  /** What becomes of somebody who is struck, from the blow until he rides on, or until he has fallen if that was one too many. */
  const answer = (weapon: WeaponId | null, falls = false): { high: number; hops: number; turns: number; blind: number; back: number; rears: boolean; sits: boolean; fist: boolean; pages: boolean; lasts: number; seen: number } => {
    const thrown = weapon !== null && ARMS[weapon].thrown;
    const d = duel(weapon, { boom: thrown ? [0.5, 5] : [1.2, 0.6] }, 300);
    const boom = d.ride.rivals.find((b) => b.id === 'boom')!;
    boom.balance = falls ? 0.01 : 9;
    // Still swimming from the last fish.
    if (falls) boom.woozy = 3;
    const out = { high: 0, hops: 0, turns: 0, blind: 0, back: 0, rears: false, sits: false, fist: false, pages: false, lasts: 0, seen: 0 };
    if (thrown) holding(d, 'boom', [0.5, 5], PHYSICS_DT / 2, { swing: true });
    else d.go(PHYSICS_DT / 2, { swing: true });
    for (let i = 0; i < 120 && !d.told.some((h) => h.kind === 'hit'); i++) {
      if (thrown) holding(d, 'boom', [0.5, 5], PHYSICS_DT / 2);
      else d.go(PHYSICS_DT / 2);
    }
    let way = 0;
    let flies = false;
    let steps = 0;
    let { x } = boom;
    while ((falls ? boom.act === 'fall' : boom.reels) && steps < 600) {
      const { sammy } = d.ride;
      if (boom.y > 0 && !flies) out.hops++;
      flies = boom.y > 0;
      out.high = Math.max(out.high, boom.y);
      const to = Math.abs(boom.x - x) > 1.5 * PHYSICS_DT ? Math.sign(boom.x - x) : 0;
      x = boom.x;
      if (to && way && to !== way) out.turns++;
      if (to) way = to;
      if (boom.blind) out.blind += PHYSICS_DT;
      out.back = Math.min(out.back, boom.z - sammy.z);
      out.rears ||= boom.shows?.pose === 'wheel';
      out.sits ||= boom.shows?.pose === 'sit';
      out.fist ||= boom.shows?.pose === 'swingL';
      out.pages ||= boom.shows?.over === 'sheet';
      if (Math.abs(boom.x - onStage(boom.x, boom.z - sammy.z, sammy.x)) < 0.3 && boom.z - sammy.z > -2.2) out.seen++;
      steps++;
      d.go(PHYSICS_DT / 2);
    }
    out.lasts = steps * PHYSICS_DT;
    out.seen /= steps;
    expect(boom.down, `${weapon}`).toBe(falls);
    if (!falls) return out;
    // Whoever sits on the road sits there, and does not ride along with the others.
    d.go(0.4);
    expect(boom.act, `${weapon}`).toBe('sit');
    expect(boom.v, `${weapon}`).toBeLessThan(1.5);
    return out;
  };
  const SEVEN = [null, 'paper', 'bread', 'umbrella', 'fish', 'noodle', 'balloon'] as const;

  it('every weapon has an answer of its own, and it is given where it can be seen', () => {
    const [shove, paper, bread, umbrella, fish, noodle, balloon] = SEVEN.map((w) => answer(w)) as [ReturnType<typeof answer>, ...ReturnType<typeof answer>[]];
    const all = [shove, paper!, bread!, umbrella!, fish!, noodle!, balloon!];
    const only = (what: (a: ReturnType<typeof answer>) => boolean): ReturnType<typeof answer>[] => all.filter(what);
    // One flies, one bounces, one swims, one sees nothing, one rears, one sits down, and one shows a fist.
    expect(only((a) => a.high > 1)).toEqual([umbrella]);
    expect(only((a) => a.hops >= 3)).toEqual([noodle]);
    expect(only((a) => a.turns >= 4)).toEqual([fish]);
    expect(only((a) => a.blind > 1)).toEqual([paper]);
    expect(only((a) => a.rears)).toEqual([bread]);
    expect(only((a) => a.sits)).toEqual([balloon]);
    expect(only((a) => a.fist && !a.blind)).toEqual([shove]);
    for (const [i, a] of all.entries()) {
      expect(a.seen, `${i}`).toBeGreaterThan(0.85);
      expect(a.lasts, `${i}`).toBeGreaterThan(0.9);
      expect(a.lasts, `${i}`).toBeLessThan(3.6);
    }
  });

  it('and whoever has had one too many goes down the way of the weapon, too', () => {
    const all = SEVEN.map((w) => answer(w, true));
    const which = (what: (a: ReturnType<typeof answer>) => boolean): unknown[] => SEVEN.filter((_, i) => what(all[i]!));
    // One flies, one bounces, one slips to both sides, one rides on blind, one rears, one sits down at once. Only a shove is over at once.
    expect(which((a) => a.high > 1)).toEqual(['umbrella']);
    expect(which((a) => a.hops >= 3 && a.high > 0.4)).toEqual(['noodle']);
    expect(which((a) => a.turns >= 2)).toEqual(['fish']);
    expect(which((a) => a.rears)).toEqual(['bread']);
    expect(which((a) => a.sits)).toEqual(['balloon']);
    expect(which((a) => a.pages)).toEqual(['paper']);
    for (const [i, a] of all.entries()) expect(a.seen, `${SEVEN[i]}`).toBeGreaterThan(0.8);
  });

  it('nobody is thrown through what hits him: nearly in line he goes the way of the swing, and an empty hand is the one on his side', () => {
    for (const off of [-0.2, 0.2]) {
      const d = duel('fish', { boom: [off, 2.1] });
      const boom = d.ride.rivals.find((b) => b.id === 'boom')!;
      d.go(PHYSICS_DT / 2, { swing: true });
      d.go(0.06);
      const { side } = d.ride.sammy;
      expect(side, `${off}`).toBe(Math.sign(off));
      // On his way over to the other side while the hand comes down.
      for (let t = 0; t < 0.05; t += PHYSICS_DT) {
        boom.x = d.ride.sammy.x - off;
        d.go(PHYSICS_DT / 2);
      }
      expect(d.told.some((h) => h.kind === 'hit' && h.side === side), `${off}`).toBe(true);
      const bare = duel(null, { boom: [off, 2.1] });
      const other = bare.ride.rivals.find((b) => b.id === 'boom')!;
      bare.go(PHYSICS_DT / 2, { swing: true });
      bare.go(0.06);
      for (let t = 0; t < 0.05; t += PHYSICS_DT) {
        other.x = bare.ride.sammy.x - off;
        bare.go(PHYSICS_DT / 2);
      }
      expect(bare.told.some((h) => h.kind === 'hit' && h.side === -Math.sign(off)), `${off}`).toBe(true);
      expect(bare.ride.sammy.side, `${off}`).toBe(-Math.sign(off));
    }
  });

  it('bread breaks on the first blow: that one nearly always knocks somebody off, and half of it stays in the hand', () => {
    const d = duel('bread', { suit: [1.2, 0.2] }, 300);
    tap(d);
    expect(d.told.some((h) => h.kind === 'fall' && h.who === 'suit')).toBe(true);
    expect(d.ride.sammy.weapon).toBe('bread');
    expect(d.ride.sammy.wear).toBeGreaterThanOrEqual(0.5);
    d.go(0.5);
    const chef = d.ride.rivals.find((b) => b.id === 'chef')!;
    Object.assign(chef, { x: d.ride.sammy.x + 1.2, z: d.ride.sammy.z + 0.2, v: 17, act: 'ride' });
    tap(d);
    expect(chef.balance).toBeGreaterThan(0.4);
  });

  it('whoever has had one of his linzers never lifts a hand against him again', () => {
    const d = duel('linzer', {}, 300);
    const nana = d.ride.minds.find((m) => m.body.id === 'nana')!;
    expect(nana.rough).toBe(true);
    holding(d, 'nana', [0.5, 9], 1, { swing: true });
    expect(d.told.some((h) => h.kind === 'catch' && h.who === 'nana')).toBe(true);
    expect(nana.rough).toBe(false);
    d.told.length = 0;
    for (let i = 0; i < 20; i++) {
      Object.assign(nana.body, { x: d.ride.sammy.x + 1.1, z: d.ride.sammy.z, balance: 1 });
      d.go(0.5);
    }
    expect(d.told.some((h) => h.kind === 'hit' && h.by === 'nana')).toBe(false);
  });

  it('nobody hits out of nowhere: every hand is up for half a second before it comes down, and hardly ever are there two', () => {
    for (const n of [1, 6, 12]) {
      let up = new Map<object, number>();
      let early = 0;
      let two = 0;
      rideOut(SKILLS.casual!, n * 1000 + 3, n, (r) => {
        const now = new Map<object, number>();
        for (const b of r.rivals) if (b.winding) now.set(b, (up.get(b) ?? 0) + PHYSICS_DT);
        if (now.size > 1) two++;
        up = now;
      }, (h) => {
        if (h.kind === 'hit' && h.who === 'sammy' && h.by !== 'sammy') early += [...up.values()].some((t) => t > 0.45) ? 0 : 1;
      });
      expect(early).toBe(0);
      expect(two * PHYSICS_DT).toBeLessThan(0.4);
    }
  });

  it('whoever never taps never looks as if he had struck somebody: beside him nobody goes down, and nobody else is struck', () => {
    for (const [i, n] of [1, 2, 3, 5, 6, 8, 10, 15].entries()) {
      const ride = new RideOut(n * 1000 + 70, WAITS.first, n);
      const pilot = new RidePilot(SKILLS[i % 2 ? 'good' : 'casual']!, n);
      ride.listener = (h) => {
        if (ride.phase !== 'ride' || (h.kind !== 'hit' && h.kind !== 'fall') || h.who === 'sammy') return;
        const b = ride.rivals.find((o) => o.id === h.who)!;
        expect(Math.max(Math.abs(b.x - ride.sammy.x), Math.abs(b.z - ride.sammy.z)), `${h.kind} ${h.who} on evening ${n} at ${ride.t.toFixed(1)} s`).toBeGreaterThan(3);
      };
      while (ride.phase !== 'home' && ride.t < 400) ride.step({ ...pilot.decide(ride, PHYSICS_DT), swing: false }, PHYSICS_DT);
    }
  });
});

describe('The back wheel', () => {
  /** The kids are up all the time anyway. These never are by themselves. */
  const CALM = { nana: [1.6, 3], suit: [-1.7, 4], boom: [2.6, 6], chef: [-2.7, 7] } as const;

  it('fills the boost, and too long on it is a fall', () => {
    const d = duel(null, {});
    d.ride.fuel = 0;
    d.go(1.5, { wheel: true });
    expect(d.ride.lifted).toBe(true);
    expect(d.ride.fuel).toBeGreaterThan(0.1);
    expect(d.told.some((h) => h.kind === 'fall')).toBe(false);
    d.go(0.4);
    expect(d.ride.lifted).toBe(false);
    d.go(9, { wheel: true });
    expect(d.told.filter((h) => h.kind === 'fall').length).toBeGreaterThan(0);
  });

  it('is catching: four up at once are the whole block, it is worth a cell, and it is no feast twice in a row', () => {
    // At the light all of them went up. Once they are down again he goes up, and they follow.
    const d = duel(null, CALM, 60);
    d.go(2.85);
    d.ride.fuel = 0;
    d.go(2.4, { wheel: true });
    const alone = duel(null, {}, 109);
    alone.ride.fuel = 0;
    alone.go(2.4, { wheel: true });
    expect(d.told.filter((h) => h.kind === 'block').length).toBe(1);
    expect(d.ride.fuel - alone.ride.fuel).toBeCloseTo(CELL, 1);
    expect(d.ride.tally.blocks).toBe(1);
  });

  it('is only the whole block when they follow him: not at the light, where all of them are up, and not when they were up before', () => {
    const light = duel(null, CALM, 20);
    light.go(2.4, { wheel: true });
    expect(light.ride.tally.blocks).toBe(0);
    const late = duel(null, CALM, 110);
    for (const b of late.ride.rivals) b.wheel = 1;
    late.go(1, { wheel: true });
    expect(late.ride.lifted).toBe(true);
    expect(late.ride.tally.blocks).toBe(0);
  });

  it('throws nobody off behind the line, however long he pulls: that one belongs to the party', () => {
    const d = duel(null, CALM, new RideOut(5).course.length - 20);
    d.go(9, { wheel: true });
    expect(d.ride.phase).toBe('over');
    expect(d.told.some((h) => h.kind === 'wheel' && h.up)).toBe(true);
    expect(d.told.some((h) => h.kind === 'fall' && h.who === 'sammy')).toBe(false);
    expect(d.ride.tally.falls).toBe(0);
  });

  it('a boost is a good deal faster, and one of three', () => {
    const d = duel(null, {});
    d.ride.fuel = 1;
    d.go(1);
    const calm = d.ride.sammy.v;
    d.go(PHYSICS_DT / 2, { boost: true });
    d.go(0.9);
    expect(d.ride.sammy.v).toBeGreaterThan(calm + 3);
    d.go(1);
    expect(d.ride.fuel).toBeCloseTo(2 / 3, 1);
    expect(d.ride.tally.boosts).toBe(1);
  });
});

describe('The ladder in the book', () => {
  /** A ride-out that is over, with him at `place`, and ahead of whoever's evening it was or not. */
  const after = (n: number, place: number, beaten = false): RideOut => {
    const ride = new RideOut(9, WAITS.first, n);
    ride.phase = 'over';
    ride.place = place;
    ride.beaten = beaten;
    return ride;
  };

  it('opens the next evening to whoever is far enough in front, and remembers how close it was to whoever is not', () => {
    const store = new Storage(memory());
    const p = new Progression(store);
    expect(store.data.evening).toEqual({ open: 1, best: 0 });
    expect(p.rideOut(after(1, 8)).opens).toBe(false);
    expect(store.data.evening).toEqual({ open: 1, best: 8 });
    p.rideOut(after(1, 11));
    expect(store.data.evening).toEqual({ open: 1, best: 8 });
    expect(p.rideOut(after(1, 5)).opens).toBe(true);
    expect(store.data.evening).toEqual({ open: 2, best: 0 });
    expect(p.rideOut(after(2, 6)).opens).toBe(false);
    for (const [n, place] of [[2, 5], [3, 4], [4, 4], [5, 4], [6, 3]] as const) expect(p.rideOut(after(n, place)).opens, `evening ${n}`).toBe(true);
    expect(store.data.evening).toEqual({ open: 7, best: 0 });
    // From here on no place is good enough, and none is too bad: he has to be ahead of the host.
    expect(p.rideOut(after(7, 2)).opens).toBe(false);
    expect(store.data.evening).toEqual({ open: 7, best: 2 });
    expect(p.rideOut(after(7, 5, true)).opens).toBe(true);
    expect(store.data.evening).toEqual({ open: 8, best: 0 });
  });

  it('survives the night, and a damaged page', () => {
    const paper = memory();
    const store = new Storage(paper);
    new Progression(store).rideOut(after(1, 3));
    store.save();
    expect(new Storage(paper).data.evening).toEqual({ open: 2, best: 0 });
    const torn = (evening: unknown): object => new Storage(memory({ version: 1, evening })).data.evening;
    expect(torn(undefined)).toEqual({ open: 1, best: 0 });
    expect(torn('x')).toEqual({ open: 1, best: 0 });
    expect(torn({ open: -4, best: 99 })).toEqual({ open: 1, best: 12 });
    // From when lost evenings were still counted.
    expect(torn({ open: 3.7, best: 0, tries: 4 })).toEqual({ open: 3, best: 0 });
    expect(torn({ open: 9, best: 2, tries: 'x' })).toEqual({ open: 9, best: 2 });
  });

  it('gives a trophy for ten whole blocks and one for coming in first, and gives them once', () => {
    const store = new Storage(memory());
    const p = new Progression(store);
    const ride = after(1, 1);
    ride.tally.blocks = 10;
    const won = p.rideOut(ride).goals.map((g) => g.id);
    expect(won).toContain('block');
    expect(won).toContain('out');
    expect(p.rideOut(ride).goals).toEqual([]);
    expect(store.data.fresh).toEqual(expect.arrayContaining(['bike:lime', 'jacket:grape']));
    expect(goalById('out')).toBeDefined();
  });

  it('draws the stars round the head of whoever sits on the road, wherever that is', () => {
    const atlas = new Atlas(1024, 2048);
    for (const who of RIDERS) {
      if (who === 'sammy') continue;
      drawRider(atlas, who, 'sit');
      for (let n = 0; n < POSES.sit; n++) {
        const { x, up } = headOf(who, 'sit', n)!;
        expect(Math.abs(x)).toBeLessThan(25);
        expect(up).toBeGreaterThan(15);
        expect(up).toBeLessThan(65);
      }
    }
  });
});

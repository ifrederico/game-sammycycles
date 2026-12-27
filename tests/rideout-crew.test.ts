import { describe, expect, it } from 'vitest';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { CREW, type Happening, type WeaponId } from '../src/rideout/Contract.ts';
import { HOSTED, HOSTS } from '../src/rideout/Evening.ts';
import { BOWLED, GAGS } from '../src/rideout/Gags.ts';
import { MOVES } from '../src/rideout/Light.ts';
import { CELL, RideOut, WAITS, idle, type Hands } from '../src/rideout/RideOut.ts';
import { RACE } from '../src/rideout/Rivals.ts';
import { Story } from '../src/rideout/Story.ts';
import { SKILLS, rideOut } from './rideout-rides.ts';

/** Until green and `after` seconds more, with whatever the thumb does at that time. */
const light = (thumb: (t: number, h: Hands) => void, { n = 1, seed = 7, weapon = null as WeaponId | null, after = 0 } = {}): { ride: RideOut; heard: [number, Happening][] } => {
  const ride = new RideOut(seed, WAITS.ever, n);
  const heard: [number, Happening][] = [];
  ride.listener = (h) => heard.push([ride.t, h]);
  ride.sammy.take(weapon);
  while (ride.t < after) {
    const h = idle();
    thumb(ride.t, h);
    ride.step(h, PHYSICS_DT);
  }
  return { ride, heard };
};
/** Everything at once and all the time. */
const wild = (t: number, h: Hands): void => {
  h.swing = Math.floor(t * 120) % 40 === 0;
  h.boost = Math.floor(t * 120) % 60 === 0;
  h.wheel = Math.floor(t / 0.5) % 2 === 0;
  h.slide = Math.sin(t * 5) * 0.03;
};

describe('Playing at the red light', () => {
  it('shows all four gestures on the spot, and nothing comes of them', () => {
    const { ride, heard } = light(wild, { weapon: 'bread', after: -PHYSICS_DT });
    const still = light(() => {}, { weapon: 'bread', after: -PHYSICS_DT }).ride;
    expect([...ride.light.tried].sort()).toEqual([...MOVES].sort());
    expect(ride.phase).toBe('wait');
    expect(ride.sammy.z).toBe(still.sammy.z);
    expect(ride.sammy.v).toBe(0);
    expect(ride.fuel).toBe(still.fuel);
    expect(ride.tally).toEqual(still.tally);
    expect(ride.sammy.weapon).toBe('bread');
    expect(ride.rivals.map((b) => [b.z, b.balance, b.weapon])).toEqual(still.rivals.map((b) => [b.z, b.balance, b.weapon]));
    // Only what one can see: arms, dust, and nobody struck. One of them rings whatever he does.
    expect([...new Set(heard.map(([, h]) => h.kind))].sort()).toEqual(['bell', 'rev', 'swing']);
    expect(ride.sammy.wheel).toBeLessThan(0.5);
  });

  it('is answered: somebody looks over, and somebody does the same', () => {
    for (const move of ['swing', 'boost', 'wheel'] as const) {
      let looked = 0;
      let copied = 0;
      const { heard } = light((t, h) => {
        if (move === 'wheel') h.wheel = t > -4 && t < -3.5;
        else h[move] = Math.abs(t + 4) < PHYSICS_DT / 2;
      });
      const ride = new RideOut(7, WAITS.ever, 1);
      while (ride.t < 0) {
        const h = idle();
        if (move === 'wheel') h.wheel = ride.t > -4 && ride.t < -3.5;
        else h[move] = Math.abs(ride.t + 4) < PHYSICS_DT / 2;
        ride.step(h, PHYSICS_DT);
        looked = Math.max(looked, ride.rivals.filter((b) => b.nods).length);
        copied = Math.max(copied, ride.rivals.filter((b) => b.wheel > 0.2).length);
      }
      expect(looked, move).toBe(1);
      if (move === 'wheel') expect(copied).toBe(1);
      else expect(heard.filter(([, h]) => h.kind === (move === 'boost' ? 'rev' : 'swing')).map(([, h]) => (h as { who: string }).who === 'sammy'), move).toEqual([true, false]);
      expect(ride.rivals.some((b) => b.nods)).toBe(false);
    }
  });

  it('is over at green: no tap from before strikes anybody, and nobody is late because of it', () => {
    for (const weapon of [null, 'bread', 'fish', 'umbrella', 'balloon'] as const) {
      for (let from = -0.9; from < 0; from += 0.05) {
        const { ride, heard } = light((t, h) => {
          h.swing = Math.abs(t - from) < PHYSICS_DT / 2;
          h.boost = Math.abs(t - from) < PHYSICS_DT / 2;
        }, { weapon, after: 0.6, seed: 3 });
        expect(heard.filter(([, h]) => h.kind === 'hit' && h.by === 'sammy'), `${weapon} at ${from}`).toEqual([]);
        expect(ride.sammy.boosting).toBe(false);
        expect(ride.fuel).toBeCloseTo(light(() => {}, { weapon, after: 0.6, seed: 3 }).ride.fuel, 5);
      }
    }
    const idler = light(() => {}, { after: 1 }).ride;
    const player = light((t, h) => {
      if (t < 0) wild(t, h);
      h.slide = 0;
    }, { after: 1 }).ride;
    // A wheel that is up when it turns green comes down first, which costs a hand's breadth.
    expect(player.sammy.z).toBeGreaterThan(idler.sammy.z - 0.25);
  });

  it('lets a wheel that is up at green simply go on rising', () => {
    const ride = new RideOut(7, WAITS.again, 1);
    let was = 0;
    let most = 0;
    while (ride.t < 0.6) {
      ride.step({ ...idle(), wheel: true }, PHYSICS_DT);
      most = Math.max(most, Math.abs(ride.sammy.wheel - was));
      was = ride.sammy.wheel;
    }
    expect(was).toBeGreaterThan(0.5);
    // No step of it is a jump: from the road to upright takes a sixth of a second at least.
    expect(most).toBeLessThan(0.06);
  });
});

describe('A heavy blow', () => {
  it('is seen on whoever is struck in the very picture that stands still, and stars with it', () => {
    for (const weapon of ['bread', 'fish', 'umbrella'] as const) {
      for (const reel of [GAGS[weapon].stands, GAGS[weapon].falls]) {
        const first = reel.shows[0]!;
        expect(first.at, weapon).toBe(0);
        expect([first.left!.pose, first.right!.pose], weapon).toEqual(['hitL', 'hitR']);
        expect(first.left!.over, weapon).toBe('dizzy');
      }
    }
    // Whoever is only slid into has no time for stars.
    expect(BOWLED.shows[0]!.left!.pose).toBe('hitL');
  });

  it('says how fast the car goes on that somebody has run into, and when it has thrown Sammy off', () => {
    let crashes = 0;
    for (let seed = 1; seed <= 4; seed++) {
      let thrown = false;
      // Nobody touches the bars, so he rides straight into the next one.
      rideOut(null, seed, 3, () => {}, (h, ride) => {
        if (h.kind === 'fall' && h.who === 'sammy') expect(thrown).toBe(true);
        // What lies on the road goes nowhere, and nobody is thrown off by it at once.
        if (h.kind !== 'bump' || h.who !== 'sammy' || h.v === undefined) return;
        thrown = h.crash === true;
        if (!thrown) return;
        crashes++;
        expect(h.who).toBe('sammy');
        expect(ride.sammy.v).toBeGreaterThanOrEqual(0);
      }, 60);
    }
    expect(crashes).toBeGreaterThan(1);
  });
});

describe('What the river says', () => {
  /** What he had left as he came over the line: behind it he may still push. */
  const left = new Map<RideOut, number>();
  /** And how far in front of him each of them was at the banner. */
  const banner = new Map<RideOut, Map<string, number>>();
  const late = [3, 4, 5, 8, 9].flatMap((n) => [1, 2, 3, 4, 5, 6].map((i) => rideOut(SKILLS.casual!, n * 100 + i, n, (r) => {
    if (r.phase === 'ride') left.set(r, r.fuel);
    if (r.sammy.z >= RACE && !banner.has(r)) banner.set(r, new Map(r.rivals.map((b) => [b.id, b.z - r.sammy.z])));
  }).ride)).filter((r) => !r.made);

  it('names whoever was there first, and by how much, whenever somebody has not made it', () => {
    expect(late.length).toBeGreaterThan(5);
    for (const r of late) {
      expect(r.short!.by).toBeGreaterThan(0);
      expect(r.short!.who).toBe(r.host?.id ?? r.rivals.find((b) => b.home === r.evening.needs)!.id);
    }
    const won = rideOut(SKILLS.perfect!, 5).ride;
    expect(won.made).toBe(true);
    expect([won.short, won.story.why(won)]).toEqual([null, null]);
  });

  it('names what was missing: never a bar that was not there, and a full one that was left if it would have been enough', () => {
    for (const r of late) {
      // Whatever it was, if one thing alone would not have been enough nobody claims to know better.
      const why = r.story.why(r);
      const bars = Math.floor(left.get(r)! / CELL + 0.02);
      if (why?.what === 'bars') expect(why.n).toBe(bars);
      if (bars * 6 >= r.short!.by) expect(why?.what).toBe('bars');
      if (why?.what === 'fall') expect(r.tally.falls).toBeGreaterThan(0);
      if (why?.what !== 'back') continue;
      // Behind the one who is named above it, and by enough to be the reason.
      expect(why.n).toBe(Math.round(banner.get(r)!.get(r.short!.who)!));
      expect(why.n + 0.5).toBeGreaterThanOrEqual(r.short!.by / 2);
    }
    expect(late.filter((r) => r.story.why(r)).length / late.length).toBeGreaterThanOrEqual(0.7);
  });

  it('a fall in the evening sun is the reason only if he was still behind at the banner because of it', () => {
    const says = (falls: number, behind: number): unknown => {
      const story = new Story();
      const look = (z: number, act: string): void => story.step({ phase: 'ride', fuel: 0, sammy: { z, act }, rivals: [{ id: 'chef', z: z + behind }] } as unknown as RideOut);
      look(1700, 'ride');
      if (falls) look(1701, 'fall');
      look(RACE + 1, 'ride');
      return story.why({ short: { who: 'chef', by: 8 } } as RideOut)?.what ?? null;
    };
    expect([says(1, 12), says(0, 12), says(1, 1), says(1, -5), says(0, 0)]).toEqual(['fall', 'back', null, null, null]);
  });

  it('is about one of seven people from the seventh evening on: whoever is ahead of that one goes on, in whatever place', () => {
    for (let i = 0; i < 9; i++) {
      const r = new RideOut(i + 1, WAITS.first, HOSTED + i);
      expect(r.host!.id).toBe(HOSTS[i % HOSTS.length]!.id);
      expect(CREW[HOSTS[i % HOSTS.length]!.id].length).toBeGreaterThan(2);
    }
    const rides = [1, 2, 3, 4, 5, 6, 7, 8].map((s) => rideOut(SKILLS.good!, s, HOSTED + 1).ride);
    for (const r of rides) expect(r.made).toBe(!r.host!.home || r.host!.home > r.sammy.home);
  });

  it('brings whoever it was about right beside him, against the sun', () => {
    for (const r of [...late.slice(0, 4), rideOut(SKILLS.perfect!, 9, HOSTED).ride]) {
      const who = r.host?.id ?? r.short!.who;
      const b = r.rivals.find((x) => x.id === who)!;
      const others = r.rivals.filter((x) => x !== b).map((x) => Math.hypot(x.x - r.sammy.x, x.z - r.sammy.z));
      expect(Math.hypot(b.x - r.sammy.x, b.z - r.sammy.z), who).toBeLessThan(Math.min(...others));
      // When Sammy has won, nobody is level with him: whoever it was about leads the others, right behind him.
      expect(Math.abs(b.z - r.sammy.z), who).toBeLessThan(r.place === 1 ? 2.2 : 1.5);
    }
  });
});

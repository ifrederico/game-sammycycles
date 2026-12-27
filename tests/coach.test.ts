import { describe, expect, it } from 'vitest';
import { Session } from '../src/game/Session.ts';
import { PHYSICS, PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { Coach, RING, noSkills, untold, type Knob, type Told } from '../src/player/Coach.ts';
import { Rng } from '../src/utils/Random.ts';
import { LATE, Phone, type Print } from './phone.ts';
import { good } from './riders.ts';

const SEEDS = [1, 7920, 15839, 23758, 31677, 39596];

const first = (seed: number): Session => {
  const s = new Session();
  s.start({ mode: 'endless', seed, stage: 0, stay: false, intro: true, first: true, auto: false, best: 0 });
  return s;
};

/** Thumbs that nobody tells anything: seconds between seeing and doing, how often they do not notice, and when they begin at all. */
const THUMBS = {
  'often late': { lag: [0.12, 0.42], miss: 0.16, from: 0 },
  'very late': { lag: [0.25, 0.7], miss: 0.3, from: 0 },
  'seldom late': { lag: [0.06, 0.2], miss: 0.05, from: 0 },
  'reading first': { lag: [0.12, 0.42], miss: 0.16, from: 3 },
  'never there': { lag: [0, 0], miss: 0, from: Infinity },
  'always down': { lag: [0, 0], miss: 0, from: -1 },
} as const;

/** A thumb that goes by the road alone, asked before every step. */
const byTheRoad = (seed: number, thumb: (typeof THUMBS)[keyof typeof THUMBS]): ((s: Session) => boolean) => {
  const rng = new Rng(seed ^ 77);
  let want = false;
  let down = false;
  let lag = 0;
  return (s) => {
    const { bike } = s;
    const seen = (bike.platform && bike.mode === 'ground' ? bike.platform.curve : s.track.ground).slope(bike.cx + bike.speed * 0.16) < -0.08;
    if (seen !== want) {
      want = seen;
      lag = rng.range(thumb.lag[0], thumb.lag[1]) + (rng.chance(thumb.miss) ? 0.5 : 0);
    }
    lag -= PHYSICS_DT;
    if (lag <= 0) down = want;
    return thumb.from < 0 || (s.time > thumb.from && down);
  };
};

describe('a beginner without any signs', () => {
  it('has a level road under him until the line is read', () => {
    const s = first(1);
    for (let t = 0; t < 1.5; t += PHYSICS_DT) {
      expect(Math.abs(s.track.ground.slope(s.bike.cx)), `after ${t.toFixed(2)} s`).toBeLessThan(0.02);
      s.step();
    }
    expect(s.distance).toBeLessThan(1);
  });

  it.each(Object.entries(THUMBS))('gets over the first hills and the first taxi, with a thumb that is %s', (_, thumb) => {
    for (const seed of SEEDS) {
      const s = first(seed);
      const press = byTheRoad(seed, thumb);
      let falls = 0;
      let flights = 0;
      s.listener = { onCrash: () => void falls++, onLand: (l) => void (l.airtime > 0.25 && flights++) };
      while (s.distance < 270 && s.time < 60) {
        s.input.dive = press(s);
        s.step();
      }
      expect(falls, `seed ${seed}`).toBe(0);
      expect(s.distance, `seed ${seed}`).toBeGreaterThanOrEqual(270);
      // The road has shown him what letting go is good for. Whoever never lets go stays on it.
      if (thumb.from >= 0) expect(flights, `seed ${seed}`).toBeGreaterThan(0);
    }
  });
});

describe('a beginner in his first five minutes', () => {
  /** Every fall of a new player, over as many rides as fit in: where, whether a landing threw him, how fast he was, and for how long he had seen stars before. */
  const falls = (seed: number): { at: number; landing: boolean; speed: number; stars: number }[] => {
    const thumb = byTheRoad(seed, THUMBS['often late']);
    const list: ReturnType<typeof falls> = [];
    let left = 300;
    for (let rides = 0; left > 0; rides++) {
      const s = new Session();
      s.start({ mode: 'endless', seed: seed + rides, stage: 0, stay: false, intro: true, auto: false, best: 0 });
      let [stars, speed] = [0, 0];
      s.listener = { onCrash: (cause) => void list.push({ at: s.distance, landing: cause === 'impact' || cause === 'wobble', speed, stars }) };
      for (; s.phase !== 'over' && left > 0; left -= PHYSICS_DT) {
        s.input.dive = thumb(s);
        speed = s.bike.mode === 'air' ? Math.hypot(s.bike.vx, s.bike.vy) : s.bike.speed;
        s.step();
        stars = s.bike.dizzy ? stars + PHYSICS_DT : 0;
      }
    }
    return list;
  };

  it('has the first hills to himself, and after them no landing throws him out of the blue', () => {
    const all = Array.from({ length: 60 }, (_, i) => falls(1 + i * 7919)).flat();
    expect(all.filter((f) => f.at < 400)).toEqual([]);
    // His legs feel every climb that he runs into with the button down. Whoever does so at each of them is thrown a little sooner, and that is rare.
    expect(all.filter((f) => f.at < 600).length / 60).toBeLessThan(0.1);
    // Nobody lands softer than anybody else. So here and there somebody falls in the first neighborhood already, and by the end of the second one everybody once.
    expect(all.filter((f) => f.at < 800).length / 60).toBeLessThan(0.2);
    expect(all.filter((f) => f.at < 1600).length / 60).toBeLessThan(1.1);
    // Three falls are a ride: his is one of some minutes, and not of a quarter of an hour.
    expect(all.length / 60).toBeGreaterThan(2.5);
    expect(all.length / 60).toBeLessThan(5.5);
    const thrown = all.filter((f) => f.landing);
    expect(thrown.length).toBeGreaterThan(60);
    // He has seen stars, or he was as fast as the picture calls dangerous: a hundred and thirty. One in eight at most is neither. They are as few as ever, but since the end of
    // a neighborhood is quiet there are fewer of the others: 20 of 266 with 160 beginners, and it was 18 of 330.
    expect(thrown.filter((f) => f.stars < 0.6 && f.speed < PHYSICS.dangerFrom).length / thrown.length).toBeLessThan(0.125);
  }, 600_000);
});

describe('the metres', () => {
  /** How far a thumb gets in the middle one of twenty-five rides. */
  const far = (thumb: (seed: number) => (s: Session) => boolean): number => {
    const all = Array.from({ length: 25 }, (_, i) => {
      const seed = 1 + i * 7919;
      const s = new Session();
      s.start({ mode: 'endless', seed, stage: 0, stay: false, intro: false, auto: false, best: 0 });
      for (const press = thumb(seed); s.phase !== 'over' && s.time < 600; s.step()) s.input.dive = press(s);
      return s.distance;
    });
    return all.sort((a, b) => a - b)[12]!;
  };

  it('tell how well somebody rides', () => {
    const [down, none, slow, late] = (['always down', 'never there', 'very late', 'often late'] as const).map((name) => far((seed) => byTheRoad(seed, THUMBS[name]))) as [number, number, number, number];
    // Whoever holds on or does nothing has three falls behind him after a good kilometer.
    expect(Math.max(down, none)).toBeLessThan(1600);
    // Going down with the road is a ride, however late.
    expect(Math.min(slow, late)).toBeGreaterThan(2 * Math.max(down, none));
    // And whoever thinks of his landing as well is not to be compared with them.
    expect(far(good)).toBeGreaterThan(2 * Math.max(slow, late));
  }, 600_000);
});

/** The button with the ring in this picture. */
const ringed = (ps: readonly Print[], w: number): Knob | null => {
  const ring = ps.find((p) => p.what === 'ui-halo-47');
  if (!ring) return null;
  const x = (ring.x0 + ring.x1) / 2;
  return x > w / 2 ? 'boost' : x < 49 ? 'back' : 'forward';
};

interface Life {
  came: Record<Knob, number>;
  /** The most rings that one button had in one ride, and how many rides there were. */
  most: number;
  rides: number;
  /** Metres into the first ride at the first of them, and seconds of all of them. */
  from: number;
  seconds: number;
  /** For whoever presses what has the ring: falls in the seconds after it, and metres on one wheel. */
  falls: number;
  wheel: number[];
}

/** The first minutes in the life of a player. `obeys`: presses the button with the ring, a little later, for most of a second. */
const life = (seed: number, minutes: number, obeys: boolean, told: Partial<Told> = {}): Life => {
  const phone = new Phone();
  Object.assign(phone.store.data.told, told);
  phone.begin(seed);
  let ride = { boost: 0, back: 0, forward: 0 };
  const out: Life = { came: { boost: 0, back: 0, forward: 0 }, most: 0, rides: 1, from: Infinity, seconds: 0, falls: 0, wheel: [] };
  let was: Knob | null = null;
  let since = 0;
  let doing: Knob | null = null;
  let until = 0;
  let before = 0;
  let metres = 0;
  for (let t = 0; t < minutes * 60; t += 1 / 60) {
    const { session } = phone;
    const { input, bike, scoring } = session;
    phone.thumb(LATE);
    const now = t < until ? doing : null;
    input.boost = now === 'boost';
    input.lean = now === 'back' ? -1 : now === 'forward' ? 1 : 0;
    if (input.lean) input.dive = false;
    if (doing) {
      // Pressed right at a crest it becomes a flip instead, and that is as good.
      metres = bike.flipped ? Infinity : Math.max(metres, bike.oneWheel);
      if (t > until + 2.5) {
        out.falls += scoring.stats.falls - before;
        if (doing !== 'boost') out.wheel.push(metres);
        doing = null;
      }
    }
    const ps = phone.picture();
    const knob = ringed(ps, phone.ui.w);
    expect(ps.filter((p) => p.what === 'ui-halo-47').length).toBeLessThanOrEqual(1);
    if (knob) {
      // While he lies on the road its clock stands still.
      if (session.phase === 'riding') out.seconds += 1 / 60;
      if (knob !== was) {
        out.came[knob]++;
        out.most = Math.max(out.most, ++ride[knob]);
        out.from = Math.min(out.from, session.distance);
        since = t;
      }
      if (obeys && !doing && t - since > 0.4) {
        doing = knob;
        until = t + 0.8;
        metres = 0;
        before = scoring.stats.falls;
      }
    }
    was = knob;
    if (session.phase === 'over' && session.overTime > 1) {
      phone.file();
      phone.begin(++seed);
      ride = { boost: 0, back: 0, forward: 0 };
      out.rides++;
    }
  }
  return out;
};

describe('the ring around a button', () => {
  it.each(SEEDS)('comes at most once a ride for whoever leaves the button alone, one at a time, and not on the first hills (seed %i)', (seed) => {
    const l = life(seed, 11, false);
    expect(l.most).toBe(1);
    // Whoever has missed one gets another chance. Nobody is nagged: three rings in a ride of some minutes, at the very most.
    expect(l.came.boost).toBeGreaterThan(0);
    expect(Math.max(...Object.values(l.came))).toBeLessThanOrEqual(l.rides);
    expect(l.from).toBeGreaterThan(400);
    expect(l.seconds).toBeLessThan((l.came.boost + l.came.back + l.came.forward) * RING + 0.1);
  }, 600_000);

  it.each(SEEDS)('is there when pressing the button does him good, and goes when he does (seed %i)', (seed) => {
    const l = life(seed, 11, true);
    expect(l.came).toEqual({ boost: 1, back: 1, forward: 1 });
    expect(l.falls).toBe(0);
    expect(l.wheel).toHaveLength(2);
    for (const m of l.wheel) expect(m).toBeGreaterThan(4);
    // Half a second to see it, another half until it is gone, three times over.
    expect(l.seconds).toBeLessThan(3.1);
  }, 600_000);

  it('is not for what he has been told or has found by himself', () => {
    // It needs a quiet moment on the right hill, and a ride is shorter than it was: some have none.
    const lives = [7920, 1, 2].map((seed) => life(seed, 6, false, { boost: true, back: true }).came);
    for (const came of lives) expect(came).toMatchObject({ boost: 0, back: 0 });
    expect(lives.reduce((sum, came) => sum + came.forward, 0)).toBeGreaterThan(0);
    const s = first(1);
    const coach = new Coach();
    const told = untold();
    const skills = noSkills();
    s.bike.boostEnergy = 1;
    for (let i = 0; i < 120; i++) {
      s.input.boost = i > 20;
      s.step();
      coach.watch(s.bike, s.track, PHYSICS_DT, told, skills);
    }
    expect(told).toEqual({ ride: false, boost: true, back: false, forward: false });
    expect(skills.boosts).toBe(1);
  });

  it('leaves no trace on the road', () => {
    const ride = (watched: boolean): number => {
      const s = first(7920);
      const coach = new Coach();
      const told = untold();
      for (let i = 0; i < 120 * 90; i++) {
        if (watched && i % 2 === 0) coach.watch(s.bike, s.track, 1 / 60, told, noSkills());
        s.input.dive = Math.sin(i / 40) > 0;
        s.step();
      }
      return s.bike.cx + s.scoring.stats.score;
    };
    expect(ride(true)).toBe(ride(false));
  });
});

describe('a wheel button', () => {
  it.each([['back', -1], ['front', 1]] as const)('does what it shows from the first ride on and nothing else, and held down for good it throws him: %s wheel', (_, lean) => {
    // Once it dived as well and set the wheel down for beginners. Then a thumb that never moved rode 1,000 m in 34 s, and nobody knew why.
    for (const seed of SEEDS) {
      const s = first(seed);
      const falls: string[] = [];
      s.listener = { onCrash: (why) => void falls.push(String(why)) };
      while (s.phase !== 'over' && s.time < 34) {
        s.input.lean = lean;
        expect(s.input.dive).toBe(false);
        s.step();
      }
      expect(falls[0]).toMatch(/^(back|over)$/);
      expect(s.distance).toBeLessThan(620);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { TINY, textWidth } from '../src/art/Font.ts';
import { BELL_ROW, GAME, comboMultiplier } from '../src/game/GameConfig.ts';
import { paceAt } from '../src/game/Difficulty.ts';
import { CITY_LENGTH } from '../src/world/Stages.ts';
import { GameLoop } from '../src/game/GameLoop.ts';
import type { RideSetup } from '../src/game/GameModes.ts';
import { Session } from '../src/game/Session.ts';
import { BicyclePhysics, type Forecast, type Landing } from '../src/physics/BicyclePhysics.ts';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { Autopilot } from '../src/player/Autopilot.ts';
import { GOALS, Progression, itemsFor } from '../src/systems/Progression.ts';
import { Scoring } from '../src/systems/Scoring.ts';
import { Storage } from '../src/systems/Storage.ts';
import { howTo } from '../src/ui/Advice.ts';
import { DIVE, NONE, build } from './helpers.ts';
import { good, late, type Thumb } from './riders.ts';

const setup = (more: Partial<RideSetup> = {}): RideSetup => ({
  mode: 'endless', seed: 11, stage: 0, stay: false, intro: true, auto: false, best: 0, ...more,
});

const begin = (more: Partial<RideSetup> = {}): Session => {
  const s = new Session();
  s.start(setup(more));
  return s;
};
/** A ride that goes on however often he falls. */
const tireless = (more: Partial<RideSetup> = {}): Session => {
  const s = begin(more);
  s.helmets = Infinity;
  return s;
};

/** Rides until `done` or the time is up. `thumb` decides what the button does. */
const ride = (s: Session, seconds: number, thumb: 'good' | 'never' = 'good', done: (s: Session) => boolean = () => false): Session => {
  const pilot = new Autopilot();
  for (let i = 0; i < seconds * 120 && !done(s); i++) {
    s.input.dive = thumb === 'good' && pilot.decide(s.bike, s.track, PHYSICS_DT).dive;
    s.step(PHYSICS_DT);
  }
  return s;
};

const landing = (more: Partial<Landing> = {}): Landing => ({
  quality: 'perfect', angleError: 0, impact: 3, airtime: 1, distance: 20, height: 3, slope: -0.3, speedBefore: 18, speedAfter: 19, flips: 0, x: 0, y: 0, ...more,
});

const memory = (): globalThis.Storage => {
  const m = new Map<string, string>();
  return { get length() { return m.size; }, clear: () => m.clear(), getItem: (k) => m.get(k) ?? null, key: () => null, removeItem: (k) => void m.delete(k), setItem: (k, v) => void m.set(k, v) };
};

describe('scoring', () => {
  it('raises the multiplier at 2, 4, 6, 8 and 10 perfect landings, and no row alone gets it beyond five', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 19, 20, 500].map(comboMultiplier)).toEqual([1, 1, 1.5, 1.5, 2, 2, 3, 3, 4, 4, 5, 5, 5, 5]);
  });

  it('doubles the multiplier with a turn, for five landings after it, and another turn fills that up again', () => {
    const s = new Scoring();
    for (let i = 0; i < 12; i++) s.land(landing({ distance: 0 }));
    expect(s.multiplier).toBe(5);
    expect(s.land(landing({ flips: 1, distance: 0 }))).toBe(true);
    const next = (l: Partial<Landing> = {}): number => {
      s.land(landing({ distance: 0, ...l }));
      return s.multiplier;
    };
    expect([next(), next(), next(), next(), next(), next()]).toEqual([10, 10, 10, 10, 5, 5]);
    next({ flips: -1 });
    expect([next(), next(), next({ flips: 2 }), next(), next(), next(), next(), next()]).toEqual([10, 10, 10, 10, 10, 10, 10, 5]);
    // Only a landing that counts for the row counts here, and a bad one ends it.
    next({ flips: 1 });
    for (let i = 0; i < 9; i++) expect(next({ quality: 'good' })).toBe(10);
    s.breakCombo(true);
    expect(s.multiplier).toBe(comboMultiplier(s.streak));
    // The results show how far it has come.
    expect(s.highest).toBe(10);
    s.reset();
    expect(s.highest).toBe(1);
  });

  it('counts a perfect landing twice, in the row and in points, when the boost has shot him off the ramp', () => {
    const after = (l: Partial<Landing>, hills: number, shot: boolean): number[] => {
      const s = new Scoring();
      s.land(landing({ distance: 30, ...l }), hills, shot);
      return [s.streak, s.stats.score / s.multiplier];
    };
    for (const hills of [0, 2]) {
      const [row, points] = after({}, hills, false);
      expect(after({}, hills, true)).toEqual([row! * 2, points! * 2]);
    }
    expect(after({ quality: 'good' }, 0, true)).toEqual([0, 0]);
  });

  it('knows a boost that shoots him off the ramp from one that burns already, or is lit in the air', () => {
    /** Lights it so many seconds before the wheels leave the road. */
    const shot = (early: number): boolean => {
      const roll = (at: number): { left: number; shot: boolean } => {
        const s = begin({ seed: 7920, intro: false });
        s.bike.boostEnergy = 1;
        let left = 0;
        for (let i = 0; i < 1200 && !left; i++) {
          s.input.dive = s.track.ground.slope(s.bike.cx) < -0.08;
          s.input.boost = s.time >= at;
          s.step(PHYSICS_DT);
          if (s.time > 2 && s.bike.mode === 'air') left = s.time;
        }
        if (early < 0) s.input.boost = true;
        s.step(PHYSICS_DT);
        return { left, shot: s.shot };
      };
      return roll(early < 0 ? Infinity : roll(Infinity).left - early).shot;
    };
    expect([shot(0.15), shot(0.7), shot(-1)]).toEqual([true, false, false]);
  });

  it('counts metres, multiplied by the combo', () => {
    const s = new Scoring();
    s.travel(100, 10, 1);
    expect(s.stats.score).toBe(100);
    for (let i = 0; i < 4; i++) s.land(landing({ distance: 0 }));
    const before = s.stats.score;
    s.travel(200, 10, 1);
    expect(s.stats.score - before).toBe(200);
  });

  it('never counts a metre twice after a fall sends Sammy back', () => {
    const s = new Scoring();
    s.travel(50, 10, 1);
    s.travel(42, 10, 1);
    s.travel(50, 10, 1);
    expect(s.stats.distance).toBe(50);
    expect(s.stats.score).toBe(50);
  });

  it('remembers the most metres in one go without a fall', () => {
    const s = new Scoring();
    s.travel(900, 10, 1);
    s.fall();
    for (const x of [890, 2400]) s.travel(x, 10, 1);
    s.fall();
    s.travel(2900, 10, 1);
    expect([s.stats.falls, s.stats.upright]).toEqual([2, 1500]);
    s.reset();
    s.travel(100, 10, 1);
    expect(s.stats.upright).toBe(100);
  });

  it('keeps the best streak when the combo breaks', () => {
    const s = new Scoring();
    for (let i = 0; i < 5; i++) s.land(landing());
    expect(s.breakCombo()).toBe(5);
    expect(s.multiplier).toBe(1);
    expect(s.stats.bestStreak).toBe(5);
  });

  it('counts every turn for three landings, and pays for it with the cube of the turns', () => {
    const after = (flips: number): number[] => {
      const s = new Scoring();
      s.land(landing({ quality: 'good', distance: 0, flips }));
      return [s.streak, s.stats.score / s.multiplier];
    };
    expect([0, 1, -1, 2, 3].map(after)).toEqual([[0, 0], [3, 800], [3, 800], [6, 6400], [9, 21600]]);
  });

  it('leaves half of the row to whoever has dared something, and nothing to whoever only came down badly', () => {
    const left = (flips: number): number => {
      const s = tireless();
      s.scoring.streak = 47;
      s.onLand(s.bike, landing({ quality: 'poor', flips }));
      return s.scoring.streak;
    };
    expect([left(0), left(1), left(-2)]).toEqual([0, 23, 23]);
    // A fall takes all of it, whatever he was doing.
    const s = ride(begin(), 6);
    s.scoring.streak = 47;
    s.bike.safeTime = 0;
    s.bike.crash('flip');
    expect(s.scoring.streak).toBe(0);
  });

  it('pays for flips, but not for flips that end badly', () => {
    const s = new Scoring();
    s.land(landing({ quality: 'poor', flips: 1 }));
    expect(s.stats.flips).toBe(0);
    s.land(landing({ quality: 'good', flips: -2 }));
    expect(s.stats.flips).toBe(2);
    expect(s.stats.doubleFlips).toBe(1);
  });
});

describe('a ride', () => {
  it('is identical at 30, 60, 144 and irregular frames a second', () => {
    const at = (next: (i: number) => number): number[] => {
      const s = begin();
      let ticks = 0;
      // The same button at the same physics step, whatever the screen does.
      const loop = new GameLoop((dt) => {
        s.input.dive = ticks % 190 < 95;
        ticks++;
        s.step(dt);
      }, () => {});
      for (let i = 0; ticks < 2400; i++) loop.frame(Math.min(next(i), (2400 - ticks) * PHYSICS_DT + 1e-6));
      return [s.bike.cx, s.bike.cy, s.bike.vx, s.scoring.stats.score];
    };
    const reference = at(() => 1 / 60);
    expect(at(() => 1 / 30)).toEqual(reference);
    expect(at(() => 1 / 144)).toEqual(reference);
    expect(at((i) => [0.007, 0.031, 0.016, 0.052, 0.004][i % 5]!)).toEqual(reference);
  });

  it('starts from nothing again after a restart', () => {
    const s = ride(begin(), 25);
    expect(s.distance).toBeGreaterThan(200);
    s.start(setup());
    const fresh = begin();
    expect(s.distance).toBe(0);
    expect(s.scoring.stats).toEqual(fresh.scoring.stats);
    expect(s.helmets).toBe(GAME.helmets);
    ride(s, 20);
    ride(fresh, 20);
    expect(s.bike.cx).toBe(fresh.bike.cx);
    expect(s.scoring.stats).toEqual(fresh.scoring.stats);
  });

  it('picks up stars along the way and earns perfect landings', () => {
    const s = ride(begin(), 45);
    expect(s.scoring.stats.stars).toBeGreaterThan(20);
    expect(s.scoring.stats.perfects).toBeGreaterThan(5);
    expect(s.scoring.stats.bestStreak).toBeGreaterThanOrEqual(2);
  });

  it('forecasts landings where they really happen', () => {
    const s = begin({ seed: 5 });
    const pilot = new Autopilot();
    const f: Forecast = { x: 0, y: 0, slope: 0, time: 0, perfect: false, rough: false };
    const errors: number[] = [];
    for (let i = 0; i < 120 * 100 && errors.length < 25; i++) {
      s.input.dive = pilot.decide(s.bike, s.track, PHYSICS_DT).dive;
      s.step();
      // Past the first quarter of a second it is a jump, not a wheel skipping over a crest.
      if (s.bike.mode !== 'air' || s.bike.airTime < 0.25 || !s.bike.forecast(s.track, f) || f.time < 0.2) continue;
      // Hold the button as it is and see where Sammy comes down.
      for (let k = 0; k < 600 && s.bike.mode === 'air'; k++) s.step();
      errors.push(Math.abs(s.bike.cx - f.x));
    }
    expect(errors.length).toBeGreaterThan(10);
    errors.sort((a, b) => a - b);
    expect(errors[Math.floor(errors.length / 2)]).toBeLessThan(1);
    expect(errors[Math.floor(errors.length * 0.8)]).toBeLessThan(2.2);
  });
});

describe('the road', () => {
  // Each thumb rides a third of the seeds at a time, or it takes too long on a busy machine.
  const rides = (['never', 'good', 'wild'] as const).flatMap((thumb) => [101, 505, 909].map((from) => [thumb, from] as const));
  it.each(rides)('has nothing on it that could hurt Sammy: whoever never leans falls out of the air, or because he pressed on and on up a hill (%s, from %i)', (thumb, from) => {
    let far = 0;
    for (let seed = from; seed < from + 404; seed += 101) {
      const s = tireless({ seed });
      const pilot = new Autopilot();
      const where = (): string => `${thumb}, seed ${seed}, at ${s.distance.toFixed(0)} m`;
      let mode = '';
      let held = 0;
      /** Seconds in which he has pressed uphill, on one climb or on several with little rest between them. */
      let pressed = 0;
      let climbs = false;
      /** When he landed. */
      let down = 0;
      s.listener = {
        onLand: () => (down = s.time),
        onCrash: (cause) => {
          // It adds up, over many climbs: the last of them may be short, but no moment that nobody can see. Or he came down on it with the button held.
          if (mode !== 'air') expect([cause, held > 0, pressed > 0.08 || s.time - down < 0.3, climbs], where()).toEqual(['wobble', true, true, true]);
        },
      };
      for (let i = 0; s.distance < 4000 && i < 500 * 120; i++) {
        s.input.dive = thumb === 'good' ? pilot.decide(s.bike, s.track, PHYSICS_DT).dive : thumb === 'wild' && Math.sin(i / 37) + Math.sin(i / 101 + seed) > 0;
        mode = s.bike.mode;
        held = s.input.dive ? held + PHYSICS_DT : 0;
        climbs = s.bike.slopeAngle > 0;
        pressed = held && climbs && mode === 'ground' ? pressed + PHYSICS_DT : Math.max(0, pressed - PHYSICS_DT / 4);
        const { speed } = s.bike;
        s.step();
        // Wind and hills slow him down bit by bit, most of all with the button held, up a steep hill, at 150 km/h. Nothing ever takes his
        // speed at one blow.
        if (mode === 'ground' && s.bike.mode === 'ground' && speed - s.bike.speed > (held ? 0.7 : 0.12)) expect.unreachable(`lost ${(speed - s.bike.speed).toFixed(1)} m/s: ${where()}`);
      }
      far += s.distance;
    }
    expect(far).toBeGreaterThan(15_000);
  });

  it('has holes that fit into the picture of a phone, and a long slope to come down on behind each of them', () => {
    let holes = 0;
    for (let seed = 1; seed < 9; seed++) {
      const { track, bike, gen } = begin({ seed, intro: false });
      for (let x = 0; x < 6000; x += 40) {
        gen.update(x, true);
        for (const f of track.features) {
          if (f.kind !== 'gap' || f.data === 3 || f.x1 > x + 100 || f.x0 < x + 60) continue;
          holes++;
          expect(f.x1 - f.x0, `course ${seed} at ${f.x0.toFixed(0)}`).toBeLessThanOrEqual(22);
          for (let d = 1; d < 36; d++) expect(track.ground.slope(f.x1 + d), `course ${seed}, ${d} m behind the hole at ${f.x0.toFixed(0)}`).toBeLessThan(-0.05);
        }
      }
      expect(bike.cx).toBeLessThan(100);
    }
    expect(holes).toBeGreaterThan(20);
  });

  it('has room behind every hole for whoever comes over it fast and does nothing any more. Only the fastest have to come down with the button', () => {
    let holes = 0;
    for (let seed = 1; seed < 9; seed++) {
      const { track, gen } = begin({ seed, intro: false });
      const tried = new Set<number>();
      for (let x = 0; x < 6000; x += 40) {
        gen.update(x, true);
        for (const f of track.features) {
          if (f.kind !== 'gap' || f.data === 3 || f.x1 > x + 100 || f.x0 < x + 20 || tried.has(f.x0)) continue;
          tried.add(f.x0);
          holes++;
          // At a hundred and fifty a flight ends in the hill behind the slope, if he lets it.
          for (const [speed, press] of [[25, Infinity], [30, Infinity], [36, Infinity], [42, 0.8]] as const) {
            const where = `course ${seed}, the hole at ${f.x0.toFixed(0)}, ${speed} m/s`;
            const bike = new BicyclePhysics();
            let down = false;
            bike.listener = { onLand: (_, l) => void (down ||= l.airtime > 0.3), onCrash: (_, cause) => expect.unreachable(`${cause}: ${where}`) };
            bike.spawn(track, f.x0 - 1.5, speed);
            for (let t = 0; t < 3 && !down; t += PHYSICS_DT) bike.step(bike.airTime > press ? DIVE : NONE, track);
            expect(down, where).toBe(true);
          }
        }
      }
    }
    expect(holes).toBeGreaterThan(40);
  });

  it('is not crawled along after a fall: he stands on the pedals until it goes down again, uphill as well', () => {
    for (const deg of [0, 8, 16]) {
      const world = build((r) => {
        r.flat(4);
        if (deg) r.arc(8, Math.tan((deg * Math.PI) / 180)).run(200);
        else r.flat(200);
      });
      for (const input of [NONE, DIVE]) {
        const bike = new BicyclePhysics();
        bike.spawn(world, 1, GAME.remountSpeed);
        bike.spurt = true;
        let took = 0;
        for (let t = 0; t < 4 && !took; t += PHYSICS_DT) {
          bike.step(input, world);
          expect(bike.pedalling).toBe(true);
          if (bike.speed * 3.6 >= 50) took = t;
        }
        expect(took, `${deg}°, ${input.dive ? 'held' : 'let go'}`).toBeGreaterThan(0.5);
        expect(took, `${deg}°, ${input.dive ? 'held' : 'let go'}`).toBeLessThan(2.5);
      }
    }
    const s = begin({ intro: false });
    ride(s, 3);
    s.bike.crash('impact');
    ride(s, GAME.crashSeconds + 0.1, 'never');
    expect([s.phase, s.bike.spurt]).toEqual(['riding', true]);
    ride(s, 20);
    expect(s.bike.spurt).toBe(false);
  });

  it('still has its holes and bad landings for whoever is asleep, presses at random or is late', () => {
    // Five minutes at a time of the ride that everybody plays. A hole asks for one good dive on the way to it, and for nothing else.
    const falls = (dive: (i: number, seed: number) => boolean): number => {
      let n = 0;
      for (let seed = 101; seed <= 606; seed += 101) {
        const s = begin({ seed });
        s.listener = {
          onCrash: () => {
            n++;
            s.helmets = GAME.helmets;
          },
        };
        for (let i = 0; i < 300 * 120; i++) {
          s.input.dive = dive(i, seed);
          s.step();
        }
      }
      return n;
    };
    // Asleep he is slow, and slow he does not come to many of them.
    expect(falls(() => false)).toBeGreaterThan(12);
    expect(falls((i, seed) => Math.sin(i / 37) + Math.sin(i / 101 + seed) > 0)).toBeGreaterThan(7);
    /** Rough landings in a kilometer. At an easy pace his legs take them all, so these thumbs are fast ones. */
    const rough = (thumb: (seed: number) => Thumb): number => {
      let [n, km] = [0, 0];
      // Three courses are not enough: one of them has two in a kilometer and the next one has none.
      for (let seed = 101; seed <= 1212; seed += 101) {
        const s = tireless({ seed });
        s.listener = { onLand: (l) => void (l.quality === 'poor' && n++) };
        const press = thumb(seed);
        for (let i = 0; s.distance < 4000 && i < 500 * 120; i++) {
          s.input.dive = press(s);
          s.step();
        }
        km += s.distance / 1000;
      }
      return n / km;
    };
    // Two in three kilometers. It was one more in each as long as two low hills stood in front of the last leap of a neighborhood: that stretch is a long quiet slope now.
    expect(rough(late)).toBeGreaterThan(0.6);
    expect(rough(good)).toBeLessThan(0.5);
  });
});

describe('endless ride', () => {
  it('ends on the third fall', () => {
    const s = begin();
    for (let i = 0; i < 3; i++) {
      ride(s, 6);
      expect(s.phase).not.toBe('over');
      s.bike.safeTime = 0;
      s.bike.crash('impact');
      expect(s.helmets).toBe(2 - i);
      ride(s, 4, 'good', (q) => q.phase === 'over');
    }
    expect(s.phase).toBe('over');
    expect(s.scoring.stats.falls).toBe(3);
  });

  it('gives a helmet back for a row of thirty, and for the next one three times as long a row every time, but none for a flip, a bell or a lap of the city', () => {
    const s = ride(begin(), 5);
    const back: number[] = [];
    s.listener = { onHelmet: () => void back.push(s.scoring.streak) };
    const row = (perfect: number, from = 0): void => {
      if (!from) s.scoring.breakCombo();
      s.since = from ? s.since : 0;
      for (let n = from; n < perfect; n++) s.onLand(s.bike, landing());
    };
    s.helmets = 1;
    // Nearly is not enough, however often. After the first one it goes on from there: ninety more, not thirty.
    for (const n of [29, 29, 119]) row(n);
    expect([back, s.helmets, s.goal]).toEqual([[30], 2, 120]);
    row(120, 119);
    expect([back, s.helmets, s.goal]).toEqual([[30, 120], 3, 390]);
    // Three are all there are. A full row makes the way no longer then, and whoever breaks one begins that same way again.
    row(500, 120);
    expect([back, s.helmets, s.goal]).toEqual([[30, 120], 3, 390 + 270]);
    s.bike.crash('impact');
    expect([s.helmets, s.goal]).toEqual([2, 270]);
  });

  it('counts a golden bell for ten in the row, and a double flip for no helmet', () => {
    const s = ride(begin(), 5);
    s.helmets = 1;
    const { streak } = s.scoring;
    s.track.addPickup('bell', s.bike.cx + 3, s.bike.cy + s.bike.vy * 0.15);
    let landed = 0;
    s.listener = { onLand: () => void landed++ };
    ride(s, 1.5, 'good', (q) => q.scoring.stats.bells > 0);
    expect([s.scoring.stats.bells, s.helmets]).toEqual([1, 1]);
    expect(s.scoring.streak).toBe(streak + landed + BELL_ROW);

    s.scoring.breakCombo();
    s.since = 0;
    for (const l of [landing({ flips: 1 }), landing({ quality: 'poor', flips: 2 }), landing({ quality: 'good', flips: -2 })]) s.onLand(s.bike, l);
    expect(s.helmets).toBe(1);
    // It may be the last piece of the way, though.
    s.scoring.streak = GAME.mendRow - 3;
    s.track.addPickup('bell', s.bike.cx + 3, s.bike.cy + s.bike.vy * 0.15);
    ride(s, 1.5, 'good', (q) => q.scoring.stats.bells > 1);
    expect([s.scoring.stats.bells, s.helmets]).toEqual([2, 2]);
  });

  it('asks for all ten neighborhoods before it calls it a lap, wherever the ride began', () => {
    // From the wharf back to Russian Hill is no lap yet: a lap is all ten neighborhoods, wherever the ride began.
    const late = begin({ stage: 9, intro: false });
    let first = -1;
    ride(late, 900, 'good', (q) => {
      if (q.stage === 0 && first < 0) first = q.cycle;
      if (q.cycle === 1) return true;
      // A row of thirty may be full on the very landing that closes the lap. It is not asked about here.
      q.scoring.breakCombo();
      q.helmets = 1;
      return false;
    });
    expect(first).toBe(0);
    expect(late.stage).toBe(9);
    expect(late.scoring.stats.neighborhoods).toBe(11);
    expect(late.helmets).toBe(1);
  });

  it('takes no second helmet in the same breath, as long as the city has not been around once', () => {
    const after = (cycle: number, seconds: number): number => {
      const s = ride(begin(), 6);
      s.cycle = cycle;
      s.bike.crash('impact');
      ride(s, GAME.crashSeconds + GAME.slideSeconds + 0.1, 'never');
      expect([s.phase, s.helmets]).toEqual(['riding', 2]);
      ride(s, seconds, 'good');
      expect(s.phase).toBe('riding');
      // A hole asks nobody whether it is a good moment.
      s.bike.crash('wall');
      expect(s.scoring.stats.falls).toBe(2);
      return s.helmets;
    };
    expect([after(0, 2), after(0, GAME.spareSeconds - 0.5), after(0, GAME.spareSeconds + 0.5), after(1, 2)]).toEqual([2, 2, 1, 1]);
  });

  it('goes a little faster the further it goes, on the same hills, and only behind the title it never does', () => {
    expect([paceAt(0), paceAt(3000)]).toEqual([1, 1]);
    expect(paceAt(CITY_LENGTH)).toBeCloseTo(1.04, 2);
    expect(paceAt(2 * CITY_LENGTH)).toBeCloseTo(1.3, 2);
    // That is where it ends: any faster, and a flip would be a blur.
    expect(paceAt(50 * CITY_LENGTH)).toBe(1.3);
    // The same ride from the same place, only that the clock of one of them believes it is the third lap.
    const seconds = (more: Partial<RideSetup>, from: number): { took: number; high: number } => {
      const s = tireless({ intro: false, ...more });
      s.scoring.stats.distance = from;
      let high = -Infinity;
      ride(s, 30, 'never', () => {
        high = Math.max(high, s.bike.cy);
        return s.bike.cx > 200;
      });
      return { took: s.time, high };
    };
    const late = 2 * CITY_LENGTH + 250;
    const [first, third] = [seconds({}, 0), seconds({}, late)];
    expect(first.took / third.took).toBeGreaterThan(1.2);
    expect(first.took / third.took).toBeLessThan(1.35);
    expect(third.high).toBeCloseTo(first.high, 0);
    expect(seconds({ auto: true }, late).took).toBeCloseTo(seconds({ auto: true }, 0).took, 1);
  });

  it('is over for everybody some day: nobody has to stop because he is bored', () => {
    // The simplest thumb of all once rode on for a quarter of an hour, and would never have been home.
    for (const seed of [101, 7920]) {
      const s = begin({ seed });
      for (let i = 0; i < 600 * 120 && s.phase !== 'over'; i++) {
        s.input.dive = true;
        s.step();
      }
      expect([s.phase, s.distance < 6000], `never lets go, course ${seed}`).toEqual(['over', true]);
    }
  });

  it('is over sooner for somebody who never does anything', () => {
    const far = [1, 2, 3, 4, 5, 6].map((seed) => ride(begin({ seed: seed * 101 }), 1200, 'never', (q) => q.phase === 'over').distance).sort((a, b) => a - b);
    expect(far[2]).toBeLessThan(4500);
    const good = ride(begin({ seed: 101 }), 300, 'good', (q) => q.phase === 'over').distance;
    expect(good).toBeGreaterThan(5000);
  });
});

describe('a ride that is over', () => {
  it('stays over, whatever happens to Sammy behind the results', () => {
    for (let seed = 1; seed <= 14; seed++) {
      const s = begin({ seed, intro: false });
      s.helmets = 1;
      ride(s, 20);
      s.bike.crash('impact');
      ride(s, 4, 'good', (q) => q.phase === 'over');
      const at = { ...s.scoring.stats };
      for (let i = 0; i < 40 * 120; i++) {
        // The street is full of surprises, and nobody is steering.
        if (i % 700 === 699 && s.bike.mode !== 'crash') s.bike.crash('impact');
        s.step(PHYSICS_DT);
      }
      expect(s.phase).toBe('over');
      expect(s.scoring.stats).toEqual(at);
    }
  });
});

describe('leaning back', () => {
  it('never leaves Sammy hanging on the edge of a hole', () => {
    for (let seed = 1; seed <= 16; seed++) {
      const s = begin({ seed, intro: false });
      s.input.lean = -1;
      let still = 0;
      let last = 0;
      for (let i = 0; i < 100 * 120 && s.phase !== 'over'; i++) {
        s.step(PHYSICS_DT);
        if (i % 120 === 0) {
          still = s.phase === 'riding' && Math.abs(s.bike.cx - last) < 0.6 ? still + 1 : 0;
          last = s.bike.cx;
          expect(still, `seed ${seed} at ${s.bike.cx.toFixed(0)} m`).toBeLessThan(5);
        }
      }
    }
  });

  it('is paid by the metre, once', () => {
    let real = 0;
    let paid = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const s = begin({ seed, intro: false });
      for (let i = 0; i < 60 * 120 && s.phase !== 'over'; i++) {
        const x = s.bike.cx;
        s.input.lean = i % 200 < 170 ? -1 : 0;
        s.step(PHYSICS_DT);
        if (s.bike.mode === 'ground' && !s.bike.frontGrounded) real += Math.max(0, s.bike.cx - x);
      }
      paid += s.scoring.stats.wheelie;
    }
    expect(paid).toBeGreaterThan(100);
    expect(paid).toBeLessThan(real * 1.02 + 5);
  });
});

describe('the street behind the title', () => {
  it('goes on and on in one neighbourhood', () => {
    const s = begin({ stage: 5, stay: true, intro: false, auto: true });
    for (let t = 0; t < 120; t += PHYSICS_DT) s.step();
    expect(s.phase).not.toBe('over');
    expect(s.stage).toBe(5);
    expect(s.distance).toBeGreaterThan(900);
  });
});

describe('saved games', () => {
  it('survive a reload', () => {
    const disk = memory();
    const a = new Storage(disk);
    a.data.best.endless.distance = 3842;
    a.data.settings.music = 3;
    a.data.postcards[4] = true;
    a.save();
    const b = new Storage(disk);
    expect(b.data).toEqual(a.data);
  });

  it('are never a reason to crash', () => {
    for (const junk of ['', '{', 'null', '[]', '42', '{"best":7,"settings":{"music":"loud","muted":1},"postcards":"all","daily":{}}', '{"daily":[null,4,{"key":"x"}],"courier":{"bread":null,"river":7},"goals":{"flip":null},"fresh":[null,3]}']) {
      const disk = memory();
      disk.setItem(GAME.saveKey, junk);
      const s = new Storage(disk);
      expect(s.data.best.endless.distance).toBe(0);
      expect(s.data.settings.music).toBe(7);
      expect(s.data.settings.muted).toBe(false);
      expect(s.data.postcards).toHaveLength(10);
      expect([s.data.goals, s.data.fresh]).toEqual([{}, []]);
    }
    // Private windows can refuse storage altogether.
    const none = new Storage(null);
    none.data.rides = 2;
    expect(() => none.save()).not.toThrow();
  });

  it('never turn the volume up to eleven', () => {
    const disk = memory();
    for (const [saved, loud] of [['"music":999,"effects":-3,"ambience":4.4', { music: 10, sound: 4 }], ['"music":-1,"effects":999', { music: 0, sound: 10 }], ['"sound":-3', { music: 7, sound: 0 }], ['"sound":"loud"', { music: 7, sound: 8 }]] as const) {
      disk.setItem(GAME.saveKey, `{"settings":{${saved}}}`);
      expect(new Storage(disk).data.settings, saved).toMatchObject(loud);
    }
  });

  it('from the days of the seventeen settings become the right six, once and for all, and lose nothing else', () => {
    const old = { music: 3, effects: 5, ambience: 9, muted: true, mode: 2, strength: 3, shake: true, blur: true, buzz: false, calm: false, guide: true, wheelButtons: false, mph: true, weather: 4 };
    const book = {
      version: 1, rides: 31, best: { endless: { distance: 5120, score: 9000 } }, evening: { open: 4, best: 2 }, goals: { neon: 5, lap: 9, crew: 11 },
      postcards: [true, false, true, false, false, false, false, false, false, true], fresh: ['mode:2'],
      look: { bike: 'taxi', frame: 'mini', wheels: 'mag', jacket: 'crew', helmet: 'classic', bag: 'brick', hair: 'raven' },
    };
    const load = (settings: object): Storage => {
      const disk = memory();
      disk.setItem(GAME.saveKey, JSON.stringify({ ...book, evening: { ...book.evening, tries: 1 }, settings }));
      return new Storage(disk);
    };
    const store = load(old);
    // The louder of the two, the same picture and sky, and the rest as it was.
    expect(store.data.settings).toMatchObject({ music: 3, sound: 9, muted: true, mode: 2, weather: 4, mph: true, reduced: null });
    expect(store.data).toMatchObject(book);
    // How often he has come in too late is nobody's business any more.
    expect(store.data.evening).toEqual(book.evening);
    expect(new Progression(store).news).toBe(true);
    // Today's defaults sound as they always did.
    expect(load({ music: 7, effects: 8, ambience: 6 }).data.settings).toMatchObject({ music: 7, sound: 8 });

    // Whoever could not stand blur and shaking gets neither. One of them alone was a matter of taste.
    for (const [was, now] of [[{ blur: false, shake: false }, true], [{ calm: true }, true], [{ blur: false }, null], [{ shake: false }, null], [{ calm: false }, null]] as const) {
      expect(load({ ...old, ...was }).data.settings.reduced, JSON.stringify(was)).toBe(now);
    }

    // What is chosen after that counts, whatever the old switches in the same book say.
    const disk = memory();
    disk.setItem(GAME.saveKey, JSON.stringify({ ...book, settings: { ...old, blur: false, shake: false } }));
    const first = new Storage(disk);
    first.data.settings.sound = 2;
    for (const reduced of [false, null, true]) {
      first.data.settings.reduced = reduced;
      first.save();
      expect(new Storage(disk).data).toEqual(first.data);
    }
  });

  it('from before the road was cleared still load, and nobody has to earn a thing twice', () => {
    const disk = memory();
    disk.setItem(GAME.saveKey, JSON.stringify({
      version: 1, rides: 31, best: { endless: { distance: 5120, score: 9000 } },
      totals: { distance: 60000, smashed: 25, nearMisses: 25, coffees: 3, wheelie: 120, nose: 10 }, peaks: { distance: 5120, smashed: 6, nearMisses: 9 },
      skills: { boosts: 8, hops: 9, landings: 40, wheelies: 3, noses: 1, smashes: 5 },
      goals: { kilometre: 5, smash: 11, nearmiss: 12 }, fresh: ['jacket:crew'], look: { jacket: 'crew', bag: 'brick' },
    }));
    const store = new Storage(disk);
    const p = new Progression(store);
    expect(store.data).toMatchObject({ rides: 31, fresh: ['jacket:crew'], look: { jacket: 'crew', bag: 'brick' }, best: { endless: { distance: 5120 } } });
    expect(store.data.totals).toMatchObject({ distance: 60000, coffees: 3, wheelie: 120, nose: 10 });
    expect(store.data.skills.boosts).toBe(8);
    // He has read all the signs there were. Nothing is explained to him again.
    expect(store.data.told).toEqual({ ride: true, boost: true, back: true, forward: true });
    expect(store.data.goals).toMatchObject({ kilometre: 5, balance: 11, coffee: 12 });
    expect(Object.keys(store.data.goals).sort()).toEqual(['balance', 'coffee', 'kilometre']);
    for (const [slot, id] of [['jacket', 'crew'], ['bag', 'brick']] as const) expect(p.owns(itemsFor(slot).find((i) => i.id === id)!), id).toBe(true);
    // Steps that are younger than the rides come with his next ones, without anything to do for them again.
    for (const steps of [['kilometre#2'], ['kilometre#3'], []]) {
      p.begin();
      const s = ride(begin(), 5);
      expect(p.check(s)).toEqual([]);
      expect(p.reward(s).map((g) => g.id)).toEqual(steps);
    }
    // Whatever is saved now is read again as it is.
    store.save();
    expect(new Storage(disk).data).toEqual(store.data);
  });

  it('can still be read when the disk is full, and follow what another tab wrote', () => {
    const disk = memory();
    const a = new Storage(disk);
    a.data.rides = 41;
    a.save();
    const full = { ...disk, getItem: disk.getItem, setItem: () => { throw new Error('QuotaExceededError'); } } as globalThis.Storage;
    const b = new Storage(full);
    expect(b.data.rides).toBe(41);
    expect(() => b.save()).not.toThrow();
    const c = new Storage(disk);
    a.data.rides = 42;
    a.save();
    c.reload();
    c.data.settings.music = 1;
    c.save();
    expect(new Storage(disk).data).toMatchObject({ rides: 42, settings: { music: 1 } });
  });
});

describe('progress', () => {
  it('keeps the best ride and unlocks things for goals', () => {
    const store = new Storage(memory());
    const p = new Progression(store);
    const crt = itemsFor('mode')[3]!;
    expect(p.owns(crt)).toBe(false);
    p.begin();
    const s = ride(begin(), 90, 'good', (q) => q.distance > 1050);
    const won = p.check(s).map((g) => g.id);
    expect(won).toContain('kilometre');
    expect(p.owns(crt)).toBe(true);
    expect(p.check(s)).toEqual([]);
    expect(p.finish(s)).toMatchObject({ best: true, bestBefore: 0 });
    expect(p.bestFor('endless')).toBeCloseTo(s.distance);
    // Filed again as it goes on, for instance after a pause, it is still one ride and still a record.
    expect(p.finish(s)).toMatchObject({ best: true, bestBefore: 0 });
    expect(store.data.rides).toBe(1);
    p.begin();
    const short = ride(begin({ best: p.bestFor('endless') }), 8);
    expect(p.finish(short).best).toBe(false);
    expect(store.data.rides).toBe(2);
  });

  it('knows the best ride in points as well, whatever it was in metres', () => {
    const store = new Storage(memory());
    const p = new Progression(store);
    const after = (distance: number, score: number): object => {
      p.begin();
      const s = begin({ best: p.bestFor('endless') });
      Object.assign(s.scoring.stats, { distance, score });
      const { best, bestBefore, points } = p.finish(s);
      // It is filed once more at its end, and has not beaten itself.
      expect(p.finish(s)).toMatchObject({ best, bestBefore, points });
      return { best, points };
    };
    // The first one has nothing to beat.
    expect(after(3000, 5000)).toEqual({ best: true, points: 0 });
    expect(after(2000, 9000)).toEqual({ best: false, points: 4000 });
    expect(after(2500, 8000)).toEqual({ best: false, points: 0 });
    expect(after(4000, 9500)).toEqual({ best: true, points: 500 });
  });

  it('gives three trophies in a ride and no more, two of them on the way, the best ones first, and the others with the next rides', () => {
    const p = new Progression(new Storage(memory()));
    const after = (more: object, touched = true): Session => {
      p.begin();
      const s = begin();
      s.touched = touched;
      Object.assign(s.scoring.stats, more);
      return s;
    };
    const much = { distance: 6000, upright: 3200, bestStreak: 45, longestJump: 71, flips: 2, doubleFlips: 1 };
    // Nobody wins anything by sitting there, however far that gets him.
    const idle = after(much, false);
    expect([p.check(idle), p.reward(idle)]).toEqual([[], []]);
    const fresh = new Progression(new Storage(memory()));
    fresh.begin();
    const s = begin();
    s.touched = true;
    Object.assign(s.scoring.stats, much);
    const on = fresh.check(s);
    expect(on).toHaveLength(2);
    expect(fresh.check(s)).toEqual([]);
    const all = [...fresh.reward(s)];
    expect(all).toHaveLength(3);
    expect(all.slice(0, 2)).toEqual(on);
    for (const g of all) expect(fresh.gifts(g), g.id).not.toEqual([]);
    // Looked at again, it is the same three.
    expect(fresh.reward(s)).toEqual(all);
    fresh.finish(s);
    const later: string[] = [];
    for (let n = 0; n < 20; n++) {
      fresh.begin();
      const next = begin();
      next.touched = true;
      const won = fresh.reward(next);
      expect(won.length).toBeLessThanOrEqual(1);
      later.push(...won.map((g) => g.id));
    }
    expect([...all.map((g) => g.id), ...later]).toEqual(expect.arrayContaining(['kilometre', 'kilometre#2', 'kilometre#3', 'upright', 'streak4', 'streak10', 'haul', 'haul#2', 'flip', 'double']));
  });

  it('adds up the metres on either wheel from ride to ride', () => {
    const store = new Storage(memory());
    const p = new Progression(store);
    const { totals } = store.data;
    const crew = itemsFor('jacket').find((i) => i.id === 'crew')!;
    const after = (wheelie: number, nose: number, longestWheelie = 0): string[] => {
      p.begin();
      const s = begin();
      s.touched = true;
      Object.assign(s.scoring.stats, { wheelie, nose, longestWheelie });
      return p.reward(s).map((g) => g.id);
    };
    expect(after(150, 0)).toEqual([]);
    expect(after(149, 100)).toEqual([]);
    // The logbook has the sum. What brings the jacket is thirty of them in one go.
    expect([totals.wheelie, totals.nose]).toEqual([299, 100]);
    expect(p.owns(crew)).toBe(false);
    // Thirty would have done. It is two steps in one, and the second comes with the next ride.
    expect(after(130, 1, 60)).toEqual(['wheelie']);
    expect(p.owns(crew)).toBe(true);
    expect(store.data.fresh).toEqual(['frame:track', 'jacket:crew']);
    expect(after(130, 50, 40)).toEqual(['wheelie#2']);
    expect(after(0, 0)).toEqual([]);
    expect([totals.wheelie, totals.nose]).toEqual([559, 151]);
  });

  it('counts the metres that were really ridden on one wheel', () => {
    const store = new Storage(memory());
    const p = new Progression(store);
    const { totals } = store.data;
    let sum = 0;
    for (let rides = 0; rides < 4; rides++) {
      p.begin();
      const s = tireless({ seed: 7 + rides, intro: false });
      // One second on the back wheel, one on both, one on the front wheel.
      for (let i = 0; i < 20 * 120; i++) {
        s.input.lean = [-1, 0, 1, 0][Math.floor(i / 120) % 4]!;
        s.step(PHYSICS_DT);
      }
      const { wheelie, nose } = s.scoring.stats;
      expect(wheelie + nose).toBeGreaterThan(5);
      sum += wheelie + nose;
      // However often somebody looks.
      for (let i = 0; i < 3; i++) p.check(s);
      expect(totals.wheelie + totals.nose).toBeCloseTo(sum, 6);
    }
  });

  it('says what to do as fully as the room allows, and never more than that', () => {
    for (const g of GOALS.filter((q) => q.lean)) {
      for (const touch of [false, true]) {
        const full = howTo(g, touch);
        expect(full).toMatch(touch ? /BUTTON/ : /[←→]/);
        for (let room = 120; room < 260; room += 7) {
          const line = howTo(g, touch, room);
          expect(textWidth(TINY, line), `${line} on ${room} pixels`).toBeLessThanOrEqual(room);
          if (textWidth(TINY, full) <= room) expect(line).toBe(full);
        }
      }
    }
  });

  it('counts slices of pizza from ride to ride', () => {
    const store = new Storage(memory());
    // The rides before.
    store.data.totals.pizzas = 45;
    const p = new Progression(store);
    const goal = GOALS.find((g) => g.id === 'pizza')!;
    const bakery = itemsFor('bag').find((i) => i.id === 'brick')!;
    const eat = (slices: number): string[] => {
      p.begin();
      const s = begin({ seed: 3, intro: false });
      s.touched = true;
      for (let i = 0; i < slices; i++) {
        s.track.addPickup('pizza', s.bike.cx + 2, s.track.ground.y(s.bike.cx + 2) + 1.2);
        ride(s, 1, 'never', (q) => q.scoring.stats.pizzas > i);
      }
      expect(s.scoring.stats.pizzas).toBe(slices);
      return p.check(s).map((g) => g.id);
    };
    expect(eat(9)).toEqual([]);
    expect(p.progress(goal).words).toBe('54 OF 60');
    expect(p.owns(bakery)).toBe(false);
    expect(eat(6)).toEqual(['pizza']);
    expect(p.owns(bakery)).toBe(true);
  });

  it('leaves something to win after the first evening', () => {
    const p = new Progression(new Storage(memory()));
    const won: string[] = [];
    for (let n = 0; n < 5; n++) {
      p.begin();
      const s = begin({ seed: 101 + n * 7919 });
      s.listener = { onRoute: (r) => p.found(r.kind) };
      ride(s, 540, 'good', (q) => q.phase === 'over');
      won.push(...p.reward(s).map((g) => g.id));
      p.finish(s);
    }
    expect(won).toContain('kilometre');
    // The first steps come early. The last ones do not.
    for (const id of ['roofs#6', 'taxi#3', 'air#6', 'pizza#6']) expect(won, id).not.toContain(id);
  });

  it('names the unfinished goal a ride came closest to', () => {
    const store = new Storage(memory());
    const p = new Progression(store);
    p.begin();
    const s = ride(begin(), 90, 'good', (q) => q.distance > 700);
    p.visit(0);
    p.check(s);
    const near = p.nearest(s)!;
    expect(near.share).toBeGreaterThanOrEqual(0.7);
    expect(near.share).toBeLessThan(1);
    expect(near.goal.id in store.data.goals).toBe(false);
    // Jobs for other kinds of ride are not suggested here.
    expect(near.goal.only ?? ['endless']).toContain('endless');
    // One that began in Chinatown is on its way to the Golden Gate by way of the wharf, not past it already.
    const late = begin({ stage: 7, intro: false });
    ride(late, 5);
    const bridge = GOALS.find((g) => g.id === 'bridge')!;
    expect(p.progress(bridge, late).share).toBeLessThan(0.1);
    expect(p.check(late).map((g) => g.id)).not.toContain('bridge');
  });
});

describe('the locker', () => {
  it('finds him standing in a dip at once', () => {
    for (let seed = 20; seed < 60; seed++) {
      const s = begin({ seed, stay: true, intro: false, auto: true });
      for (let t = 0; t < 1 + (seed % 7); t += PHYSICS_DT) s.step();
      s.rest();
      const { cx } = s.bike;
      const { ground } = s.track;
      for (let i = 0; i < 240; i++) s.step();
      expect(s.bike.speed, `seed ${seed}`).toBe(0);
      expect(s.bike.mode).toBe('ground');
      expect(s.bike.cx).toBeCloseTo(cx, 1);
      expect(Math.min(ground.y(cx - 6), ground.y(cx + 6)), `seed ${seed}`).toBeGreaterThan(ground.y(cx));
    }
  });

  it('lets Sammy stop somewhere safe, wait there, and ride on', () => {
    for (let seed = 20; seed < 32; seed++) {
      const s = begin({ seed, stay: true, intro: false, auto: true });
      const run = (seconds: number): void => { for (let t = 0; t < seconds; t += PHYSICS_DT) s.step(); };
      run(3 + (seed % 5));
      s.halt = true;
      run(12);
      expect(s.bike.speed, `seed ${seed}`).toBe(0);
      expect(s.bike.mode).toBe('ground');
      expect(s.track.ground.isGap(s.bike.cx)).toBe(false);
      const at = s.bike.cx;
      run(5);
      expect(s.bike.cx).toBeCloseTo(at, 5);
      s.halt = false;
      run(4);
      expect(s.bike.cx).toBeGreaterThan(at + 12);
    }
  });
});

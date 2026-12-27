import { describe, expect, it } from 'vitest';
import { whyFell } from '../src/game/Falls.ts';
import { GAME, POINTS } from '../src/game/GameConfig.ts';
import type { RideSetup } from '../src/game/GameModes.ts';
import { Session } from '../src/game/Session.ts';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { Player, Recorder } from '../src/replay/Tape.ts';
import { Progression } from '../src/systems/Progression.ts';
import { Storage } from '../src/systems/Storage.ts';
import { Finder } from '../src/world/Finder.ts';
import { good, late, stateOf, type Thumb } from './riders.ts';

const setup = (more: Partial<RideSetup> = {}): RideSetup => ({ mode: 'endless', seed: 11, stage: 0, stay: false, intro: false, auto: false, best: 0, ...more });

const begin = (more: Partial<RideSetup> = {}): Session => {
  const s = new Session();
  s.start(setup(more));
  return s;
};

/** Rides until `done`. Falls cost nothing. */
const ride = (s: Session, thumb: Thumb, done: (s: Session) => boolean, seconds = 300): void => {
  for (let t = 0; t < seconds && !done(s); t += PHYSICS_DT) {
    s.input.dive = thumb(s);
    s.step();
  }
};

const book = (): { store: Storage; p: Progression } => {
  const m = new Map<string, string>();
  const store = new Storage({ get length() { return m.size; }, clear: () => m.clear(), getItem: (k) => m.get(k) ?? null, key: () => null, removeItem: (k) => void m.delete(k), setItem: (k, v) => void m.set(k, v) });
  return { store, p: new Progression(store) };
};

describe('the helmet of the last ride', () => {
  it('is thrown to him once, wherever it was lost, however fast he comes and however high he flies', () => {
    const heights: number[] = [];
    const speeds: number[] = [];
    for (let seed = 1; seed <= 4; seed++) {
      const s = begin({ seed: seed * 7919 });
      let lost = 300 + seed * 40;
      let found = 0;
      s.finder.reset(lost);
      s.listener = {
        onFound: () => {
          found++;
          heights.push(s.bike.cy - s.track.ground.y(s.bike.cx));
          speeds.push(s.bike.vx);
          expect(Math.abs(s.bike.cx - s.finder.x)).toBeLessThan(6);
        },
      };
      const thumb = seed % 2 ? good() : late(seed);
      for (; lost < 5000; lost += 330) {
        // The flag of the best ride is close by, and that is no reason to hide behind it.
        s.setup.best = lost + 1;
        s.finder.reset(lost);
        found = 0;
        // How far his falls have carried him by the time somebody takes a place. Another one may follow.
        let slid = NaN;
        ride(s, thumb, () => {
          s.helmets = GAME.helmets;
          if (Number.isNaN(slid) && !Number.isNaN(s.finder.x)) slid = s.bike.cx - s.distance;
          return s.distance > lost + 90;
        });
        expect(found, `lost at ${lost} m, ride ${seed}`).toBe(1);
        const { x } = s.finder;
        expect(s.track.ground.isGap(x)).toBe(false);
        expect(Math.abs(x - lost - slid)).toBeLessThanOrEqual(60);
        expect(Math.abs(x - lost - 1 - slid)).toBeGreaterThan(2.999);
      }
    }
    expect(Math.max(...heights)).toBeGreaterThan(6);
    expect(Math.max(...speeds) - Math.min(...speeds)).toBeGreaterThan(12);
  });

  it('goes back into the row if one is missing, and is worth points if none is', () => {
    const get = (helmets: number): { points: number; helmets: number; times: number } => {
      const s = begin({ lost: 400 });
      const out = { points: 0, helmets: 0, times: 0 };
      s.listener = { onFound: (points) => void (out.points = points / s.scoring.multiplier, out.times++) };
      ride(s, good(), () => {
        if (!s.finder.caught) s.helmets = helmets;
        return s.finder.caught;
      });
      out.helmets = s.helmets;
      return out;
    };
    expect(get(1)).toEqual({ points: 0, helmets: 2, times: 1 });
    expect(get(3)).toEqual({ points: POINTS.helmet, helmets: 3, times: 1 });
  });

  it('is not thrown to somebody who lies on the road, but as soon as he rides again', () => {
    const s = begin({ lost: 400 });
    ride(s, good(), () => s.finder.x - s.bike.cx < 14 && !Number.isNaN(s.finder.x));
    s.bike.safeTime = 0;
    s.bike.crash('impact');
    for (let i = 0; s.phase === 'down' && i < 2000; i++) {
      s.step();
      if (s.phase === 'down') expect(s.finder.thrown).toBeLessThan(0);
    }
    ride(s, good(), () => s.finder.caught, 20);
    expect(s.finder.caught).toBe(true);
  });

  it('is in one piece in the air: from the hand to his head without a leap', () => {
    const f = new Finder();
    f.x = 100;
    let was = { x: 0, y: 0 };
    for (let i = 0; i <= 22; i++) {
      f.thrown = i / 60;
      const at = f.flight({ cx: 88 + i * 0.5, cy: 9 }, 5);
      if (i) expect(Math.hypot(at.x - was.x, at.y - was.y)).toBeLessThan(1.6);
      was = at;
    }
    expect(was.y).toBeCloseTo(9.8, 5);
  });

  it('is there in the replay as it was in the ride', () => {
    const at = setup({ lost: 420, best: 500 });
    const s = new Session();
    s.start(at);
    const recorder = (s.recorder = new Recorder(at));
    const thumb = late(3);
    ride(s, thumb, () => s.time > 40 || s.phase === 'over');
    expect(s.finder.caught).toBe(true);
    const again = new Session();
    const tape = recorder.tape();
    again.start(tape.setup);
    const player = new Player(tape);
    while (!player.done) player.ride(again);
    expect(stateOf(again)).toBe(stateOf(s));
    expect([again.finder.x, again.scoring.stats.score]).toEqual([s.finder.x, s.scoring.stats.score]);
  });

  it('is left where the last ride ended, stays there until somebody has got it back, and never lies near the start', () => {
    const { store, p } = book();
    const end = (metres: number, caught: boolean, phase: Session['phase'] = 'over'): number => {
      const s = begin({ lost: store.data.lost });
      s.phase = phase;
      s.scoring.stats.distance = metres;
      if (caught) s.finder.thrown = 9;
      p.begin();
      p.finish(s);
      return store.data.lost;
    };
    expect(end(299, false)).toBe(0);
    expect(end(812.7, false)).toBe(812);
    // Two short rides, and one that he has left by the menu.
    expect(end(120, false)).toBe(812);
    expect(end(700, false, 'riding')).toBe(812);
    // He has it, and goes home by the menu. Or he has it, and loses the next one.
    expect(end(900, true, 'riding')).toBe(0);
    expect(end(812, false)).toBe(812);
    expect(end(1500, true)).toBe(1500);
  });
});

describe('a fall', () => {
  it('from holding on uphill says so, and one from a hard landing does not', () => {
    const s = begin();
    ride(s, good(), () => s.distance > 60);
    s.bike.airTime = 0;
    s.bike.burden = 0.5;
    expect(whyFell('wobble', s)).toBe('HELD ON UPHILL');
    s.bike.burden = 0;
    expect(whyFell('wobble', s)).toBe('ONE KNOCK TOO MANY');
  });
});

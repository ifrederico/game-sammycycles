import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { RideInput } from '../src/physics/BicyclePhysics.ts';
import { Session } from '../src/game/Session.ts';
import { Input, type TouchZone } from '../src/systems/Input.ts';
import { Rng } from '../src/utils/Random.ts';

type Handler = (e: unknown) => void;

/** Everything a page would send, by name. */
const heard = new Map<string, Handler>();
const listen = (name: string, does: Handler): void => void heard.set(name, does);
const el = { addEventListener: listen, focus: () => {}, setPointerCapture: () => {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }) };

beforeAll(() => {
  vi.stubGlobal('addEventListener', listen);
  vi.stubGlobal('document', { addEventListener: listen, hidden: false });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
});
afterAll(() => vi.unstubAllGlobals());

const ZONES: TouchZone[] = [{ id: 'back', x: 0, y: 0.8, w: 0.1, h: 0.1 }, { id: 'forward', x: 0.2, y: 0.8, w: 0.1, h: 0.1 }, { id: 'boost', x: 0.8, y: 0.8, w: 0.1, h: 0.1 }];
/** Every way to press something, and what the ride should make of it. */
const WAYS: [name: string, press: () => void, release: () => void, is: (r: RideInput) => boolean][] = [
  ...([['Space', (r) => r.dive], ['ArrowDown', (r) => r.dive], ['ShiftLeft', (r) => r.boost], ['ArrowUp', (r) => r.boost], ['ArrowLeft', (r) => r.lean === -1], ['KeyD', (r) => r.lean === 1]] as [string, (r: RideInput) => boolean][])
    .map(([code, is]): (typeof WAYS)[number] => [code, () => key('keydown', code), () => key('keyup', code), is]),
  ...([['a finger anywhere', 50, 30, (r) => r.dive], ['the first wheel button', 5, 85, (r) => r.lean === -1], ['the second wheel button', 25, 85, (r) => r.lean === 1], ['the round button', 85, 85, (r) => r.boost]] as [string, number, number, (r: RideInput) => boolean][])
    .map(([name, x, y, is]): (typeof WAYS)[number] => [name, () => finger('pointerdown', x, y), () => finger('pointerup', x, y), is]),
];
const key = (type: string, code: string): void => heard.get(type)!({ code, target: null, preventDefault: () => {} });
const finger = (type: string, clientX: number, clientY: number): void => heard.get(type)!({ type, pointerId: 1, pointerType: 'touch', button: 0, buttons: 0, clientX, clientY, preventDefault: () => {} });

const hands = (): Input => {
  heard.clear();
  const input = new Input(el as unknown as HTMLElement, { press: () => {}, tap: () => {}, hover: () => {}, wake: () => {}, scroll: () => {}, away: () => {}, grab: () => false, drag: () => {}, flick: () => {} } as never);
  input.menus = false;
  input.zones = ZONES;
  return input;
};
const idle = (r: RideInput): boolean => !r.dive && !r.boost && r.lean === 0;

describe('A press', () => {
  it('counts once, also when it is over before the ride has looked', () => {
    for (const [name, press, release, is] of WAYS) {
      const input = hands();
      press();
      release();
      const seen = Array.from({ length: 20 }, () => ({ ...input.next() }));
      const steps = seen.filter(is).length;
      expect(steps, name).toBeGreaterThan(0);
      expect(steps, name).toBeLessThan(6);
      // In one piece from the first step on, and then nothing at all any more.
      expect(seen.slice(0, steps).every(is), name).toBe(true);
      expect(seen.slice(steps).every(idle), name).toBe(true);
    }
  });

  it('lasts exactly as long as it is held if that is longer, whatever comes in between', () => {
    const rng = new Rng(5);
    for (const [name, press, release, is] of WAYS) {
      const input = hands();
      let presses = 0;
      let seen = 0;
      let was = false;
      for (let i = 0; i < 200; i++) {
        const hold = 6 + Math.floor(rng.next() * 30);
        press();
        presses++;
        for (let k = 0; k < hold; k++) {
          const now = is(input.next());
          expect(now, name).toBe(true);
          if (now && !was) seen++;
          was = now;
        }
        release();
        for (let k = 0; k < 4; k++) {
          was = is(input.next());
          expect(was, name).toBe(false);
        }
      }
      expect(seen, name).toBe(presses);
    }
  });

  it('is never seen twice, and none gets lost, however fast they come', () => {
    const rng = new Rng(9);
    for (const [name, press, release, is] of WAYS) {
      const input = hands();
      let presses = 0;
      let seen = 0;
      let was = false;
      const steps = (n: number): void => {
        for (let k = 0; k < n; k++) {
          const now = is(input.next());
          if (now && !was) seen++;
          was = now;
        }
      };
      for (let i = 0; i < 300; i++) {
        press();
        presses++;
        steps(Math.floor(rng.next() * 5));
        release();
        steps(5 + Math.floor(rng.next() * 5));
      }
      expect(seen, name).toBe(presses);
    }
  });

  it('is forgotten when the hands are taken off, so nothing from a menu gets into the ride', () => {
    for (const [name, press, release] of WAYS) {
      const input = hands();
      press();
      release();
      input.letGo();
      for (let i = 0; i < 5; i++) expect(idle(input.next()), name).toBe(true);
    }
  });

  it('is enough for a hop and for a boost', () => {
    const s = new Session();
    const told = { hops: 0, boosts: 0 };
    // The very first ride begins on the level.
    s.start({ mode: 'endless', seed: 1, stage: 0, stay: false, intro: true, first: true, auto: false, best: 0 });
    s.listener = { onHop: () => void told.hops++, onBoost: (on) => void (on && told.boosts++) };
    const input = hands();
    for (let i = 0; i < 240; i++) {
      if (i === 60) for (const code of ['Space', 'ShiftLeft']) for (const type of ['keydown', 'keyup']) key(type, code);
      Object.assign(s.input, input.next());
      s.step();
    }
    expect(told).toEqual({ hops: 1, boosts: 1 });
  });
});

describe('A thumb that goes on tapping when the ride is over', () => {
  const page = { ...el, clientWidth: 400, clientHeight: 800 };
  /** Taps of [ms, x, y, held for so long]. The board comes up at 0. Says of each tap on the board whether it still belongs to the ride. */
  const taps = (...all: [at: number, x: number, y: number, held?: number][]): boolean[] => {
    heard.clear();
    const input = new Input(page as unknown as HTMLElement, { press: () => {}, tap: () => {}, hover: () => {}, wake: () => {}, scroll: () => {}, away: () => {}, grab: () => false, drag: () => {}, flick: () => {} } as never);
    const out: boolean[] = [];
    for (const [at, x, y, held = 80] of all) {
      input.menus = at >= 0;
      const send = (type: string, timeStamp: number): void => heard.get(type)!({ type, pointerId: 1, pointerType: 'touch', button: 0, buttons: 0, clientX: x, clientY: y, timeStamp, preventDefault: () => {} });
      send('pointerdown', at);
      if (at >= 0) out.push(input.pumping);
      input.menus = at + held >= 0;
      send('pointerup', at + held);
    }
    return out;
  };

  it('is known by its rhythm and its place', () => {
    expect(taps([-900, 70, 50], [-450, 71, 50], [50, 70, 51], [500, 70, 50])).toEqual([true, true]);
    // Held down while the board came, and pressed again at once.
    expect(taps([-1500, 70, 50, 1700], [500, 70, 50])).toEqual([true]);
  });

  it('is no longer the same once it has rested, or goes somewhere else', () => {
    // He has stopped, has read MENU, and taps it.
    expect(taps([-900, 70, 50], [700, 70, 50], [900, 70, 50])).toEqual([false, false]);
    // From the button at the edge up to MENU, however quick.
    expect(taps([-300, 90, 90], [100, 80, 50])).toEqual([false]);
    expect(taps([200, 80, 50])).toEqual([false]);
  });
});

describe('A wheel button', () => {
  it('is never the big press as well, however the thumb came to lie there', () => {
    const input = hands();
    for (const [x, lean] of [[5, -1], [25, 1]] as const) {
      finger('pointerdown', x, 85);
      expect(input.next()).toMatchObject({ lean, dive: false });
      finger('pointerup', x, 85);
      for (let i = 0; i < 30; i++) input.next();
      expect(input.next()).toMatchObject({ lean: 0, dive: false });
    }
  });
});

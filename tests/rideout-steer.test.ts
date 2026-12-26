import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { RidePilot } from '../src/rideout/Pilot.ts';
import { RideOut, SWINGS, idle } from '../src/rideout/RideOut.ts';
import { Cab } from '../src/rideout/Traffic.ts';
import { Input } from '../src/systems/Input.ts';
import { REACH, Thumb } from '../src/systems/Thumb.ts';
import { Rng } from '../src/utils/Random.ts';
import { SKILLS } from './rideout-rides.ts';

/** Sammy at `v` metres per second in the middle of an empty street. All the others are far behind. */
const street = (v = 17): RideOut => {
  const ride = new RideOut(5, 0.01);
  for (let t = 0; t < 0.6; t += PHYSICS_DT) ride.step(idle(), PHYSICS_DT);
  ride.traffic.cars.length = 0;
  for (const o of ride.things) o.gone = true;
  Object.assign(ride.sammy, { z: 70, x: 0, v });
  for (const b of ride.rivals) Object.assign(b, { x: 0, z: -400, v: 5, weapon: null });
  return ride;
};

/** A thumb that sets out softly and arrives softly, as thumbs do: 0 to 1. */
const soft = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * u * (10 - 15 * u + 6 * u * u));
/** Where the thumb is after so many seconds, in pixels from where it came down. Null: it has been lifted. */
type Way = (t: number) => number | null;
const swipe = (px: number, secs: number): Way => (t) => px * soft(t / secs);

interface Went {
  /** Metres to the side after every step, and how far over he leans. */
  xs: number[];
  leans: number[];
  /** Metres to the side in the end, and how far he has gone beyond that in between. */
  end: number;
  past: number;
  /** Metres per second at most, and per second. */
  most: number;
  pull: number;
  /** The picture in which one sees him go, after the first pixel. */
  seen: number;
}
/** What becomes of it, from the glass to the street, on a phone that shows `fps` pictures a second. */
const go = (way: Way, { fps = 60, secs = 2.4 } = {}): Went => {
  const ride = street();
  const thumb = new Thumb();
  const h = idle();
  const out: Went = { xs: [], leans: [], end: 0, past: 0, most: 0, pull: 0, seen: 0 };
  const each = Math.round(1 / fps / PHYSICS_DT);
  let down = true;
  let moved = NaN;
  let v = 0;
  thumb.down(1, 200, 500, 0);
  for (let i = 0; i < secs / PHYSICS_DT; i++) {
    if (i % each === 0 && down) {
      const now = (i + each) * PHYSICS_DT;
      const px = way(now);
      if (px === null) thumb.up(1, now * 1000);
      else thumb.move(1, 200 + px, 500, now * 1000);
      down = px !== null;
      if (Number.isNaN(moved) && Math.abs(px ?? 0) >= 1) moved = i;
    }
    h.slide = thumb.take();
    const was = ride.sammy.x;
    ride.step(h, PHYSICS_DT);
    const now = (ride.sammy.x - was) / PHYSICS_DT;
    out.most = Math.max(out.most, Math.abs(now));
    out.pull = Math.max(out.pull, Math.abs(now - v) / PHYSICS_DT);
    v = now;
    out.xs.push(ride.sammy.x);
    out.leans.push(ride.sammy.lean);
    if (!out.seen && Math.abs(ride.sammy.x) >= 0.02) out.seen = Math.floor((i - moved) / each) + 1;
  }
  out.end = out.xs.at(-1)!;
  out.past = Math.max(...out.xs.map((x) => x * Math.sign(out.end))) - Math.abs(out.end);
  return out;
};
/** From a tiny correction to a panic, and slowly all the way across. */
const MOVES = [[12, 0.15], [30, 0.25], [65, 0.3], [65, 0.12], [120, 0.15], [180, 0.18], [180, 1.2]] as const;

describe('A hand on the bars', () => {
  it('a careless swipe is one lane, however long it was', () => {
    for (const [px, secs] of [[120, 0.15], [180, 0.18], [220, 0.12], [90, 0.08]] as const) {
      const { end } = go(swipe(px, secs));
      expect(end, `${px} px in ${secs} s`).toBeGreaterThan(2.3);
      expect(end, `${px} px in ${secs} s`).toBeLessThan(3.3);
    }
    // Lifted in full swing, too.
    const { end } = go((t) => (t < 0.09 ? 100 * (t / 0.09) ** 2 : null));
    expect(end).toBeGreaterThan(2);
    expect(end).toBeLessThan(3.3);
  });

  it('he swings over like somebody on a bicycle: never faster than that, without a jerk, and never too far', () => {
    for (const [px, secs] of MOVES) {
      const w = go(swipe(px, secs));
      expect(w.most, `${px} px in ${secs} s`).toBeLessThan(SWINGS.most + 0.01);
      expect(w.pull, `${px} px in ${secs} s`).toBeLessThan(SWINGS.hard + 0.5);
      expect(w.past, `${px} px in ${secs} s`).toBeLessThan(0.001);
    }
    expect(SWINGS.most).toBeLessThanOrEqual(8);
    expect(SWINGS.most / SWINGS.hard).toBeGreaterThan(0.12);
  });

  it('he answers within two pictures, also to a finger that has just come down', () => {
    for (const [px, secs] of MOVES.slice(0, 5)) expect(go(swipe(px, secs)).seen, `${px} px in ${secs} s`).toBeLessThanOrEqual(2);
    // Those begin so softly that the thumb itself needs one more.
    for (const [px, secs] of MOVES.slice(5)) expect(go(swipe(px, secs)).seen, `${px} px in ${secs} s`).toBeLessThanOrEqual(3);
  });

  it('a thumb that knows what it wants gets that, to a hand\'s breadth, and when it stands, he stands', () => {
    for (const [px, secs] of [[12, 0.15], [-12, 0.15], [30, 0.25], [65, 0.3], [-90, 0.7], [150, 1.2]] as const) {
      const w = go(swipe(px, secs));
      expect(Math.abs(w.end - px * REACH), `${px} px`).toBeLessThan(0.05);
      const stops = w.xs[Math.round(secs / PHYSICS_DT) - 1]!;
      expect(Math.abs(w.end - stops), `${px} px`).toBeLessThan(0.7);
      expect(Math.abs(w.end - w.xs[Math.round((secs + 0.15) / PHYSICS_DT) - 1]!), `${px} px`).toBeLessThan(0.04);
    }
    // There and back again.
    expect(Math.abs(go((t) => 60 * soft(t / 0.35) - 60 * soft((t - 0.5) / 0.35)).end)).toBeLessThan(0.05);
  });

  it('he holds still while the thumb means to, however it trembles', () => {
    const wanders = (big: number, seed: number): number => {
      const rng = new Rng(seed);
      const { xs } = go((t) => Math.round(40 * soft(t / 0.3) + (t > 0.3 ? big * (0.75 * Math.sin(t * 62) + 0.25 * (2 * rng.next() - 1)) : 0)), { secs: 5 });
      const then = xs.slice(Math.round(1 / PHYSICS_DT));
      return Math.max(...then) - Math.min(...then);
    };
    for (let seed = 1; seed < 8; seed++) {
      expect(wanders(1, seed)).toBeLessThan(0.001);
      expect(wanders(2, seed)).toBeLessThan(0.1);
    }
  });

  it('it makes no difference how many pictures a second the phone shows', () => {
    for (const [px, secs] of MOVES) for (const fps of [30, 20]) expect(Math.abs(go(swipe(px, secs), { fps }).end - go(swipe(px, secs)).end), `${px} px at ${fps}`).toBeLessThan(0.1);
  });

  it('he leans over before he is away, and is upright again when he stands', () => {
    for (const [px, secs] of [[30, 0.25], [65, 0.3], [120, 0.15]] as const) {
      const w = go(swipe(px, secs));
      expect(w.leans[w.xs.findIndex((x) => x > 0.1)]!, `${px} px`).toBeGreaterThan(0.3);
      const stands = w.xs.findIndex((x) => x > w.end - 0.03);
      expect(w.leans[stands]!, `${px} px`).toBeLessThan(0.3);
      expect(w.leans[stands + Math.round(0.1 / PHYSICS_DT)]!, `${px} px`).toBeLessThan(0.05);
    }
  });

  it('his legs go on pedalling: a swing takes longer now, and must not keep them off their work for longer', () => {
    let works = 0;
    let steps = 0;
    for (let seed = 1; seed <= 16; seed++) {
      const ride = new RideOut(seed, 0.01, 2);
      const pilot = new RidePilot(SKILLS.casual!, seed);
      for (; ride.t < 40; steps++) {
        ride.step(pilot.decide(ride, PHYSICS_DT), PHYSICS_DT);
        if (ride.sammy.push > 0.35) works++;
      }
    }
    // It was 0.4 when a thumb threw him from kerb to kerb.
    expect(works / steps).toBeGreaterThan(0.33);
  });

  it('whoever is held up loses his swing, and nothing is saved up', () => {
    const ride = street();
    const h = { ...idle(), slide: 0.1 };
    for (let i = 0; i < 60; i++) {
      ride.step(h, PHYSICS_DT);
      ride.sammy.x = 0;
      expect(Math.abs(ride.sammy.vx)).toBeLessThan(1);
    }
    // Six metres it has pushed. He goes one lane, softly, and that is all.
    h.slide = 0;
    ride.step(h, PHYSICS_DT);
    expect(ride.sammy.x).toBeLessThan(0.02);
    for (let i = 0; i < 180; i++) ride.step(h, PHYSICS_DT);
    expect(ride.sammy.x).toBeLessThan(2.5);
  });

  it('is quick enough for whoever needs a third of a second to see it: a door that opens, a cab that is suddenly there', () => {
    for (const v of [17, 21, 25]) for (const door of [true, false]) {
      const ride = street(v);
      const { sammy } = ride;
      const cab = new Cab({ id: 'taxi', n: 1, x: door ? 1.5 : 0, z: 0, v: door ? 0 : 7, does: door ? 'door' : null });
      cab.z = sammy.z + (door ? 60 : 14 + cab.l);
      ride.traffic.cars.push(cab);
      let bumps = 0;
      ride.listener = (h) => { if (h.kind === 'bump' && h.who === 'sammy') bumps++; };
      const thumb = new Thumb();
      const h = idle();
      let sees = NaN;
      thumb.down(1, 200, 500, 0);
      for (let i = 0; i < 480; i++) {
        const t = i * PHYSICS_DT;
        if (Number.isNaN(sees) && (!door || cab.door > 0)) sees = t;
        if (i % 2 === 0 && t > sees + 0.3) thumb.move(1, 200 - 65 * soft((t - sees - 0.3) / 0.2), 500, t * 1000);
        h.slide = thumb.take();
        sammy.v = v;
        ride.step(h, PHYSICS_DT);
      }
      expect(sees, `${v} m/s`).toBeLessThan(2);
      expect(sammy.z).toBeGreaterThan(cab.z + cab.l);
      expect(bumps, `${v} m/s, ${door ? 'door' : 'cab'}`).toBe(0);
    }
  });
});

describe('All kinds of glass, and a mouse', () => {
  const heard = new Map<string, (e: unknown) => void>();
  const listen = (name: string, does: (e: unknown) => void): void => void heard.set(name, does);
  beforeAll(() => {
    vi.stubGlobal('addEventListener', listen);
    vi.stubGlobal('document', { addEventListener: listen, hidden: false });
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
  });
  afterAll(() => vi.unstubAllGlobals());

  /** Something that points moves along `at`, in pixels from the middle of a window that is so wide. Where he is in the end. */
  const points = (type: 'touch' | 'mouse', wide: number, at: (t: number) => number, how: { wheel?: boolean; air?: boolean } = {}): number => {
    heard.clear();
    const el = { clientWidth: wide, addEventListener: listen, focus: () => {}, setPointerCapture: () => {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: wide, height: 600 }) };
    const input = new Input(el as unknown as HTMLElement, { press: () => {}, tap: () => {}, hover: () => {}, wake: () => {} } as never);
    input.menus = false;
    input.street = true;
    const ride = street();
    if (how.air) Object.assign(ride.sammy, { y: 0.5, vy: 5 });
    const h = idle();
    const tell = (what: string, t: number): void => heard.get(what)!({ type: what, pointerId: 1, pointerType: type, button: 0, buttons: type === 'touch' ? 1 : 0, clientX: wide / 2 + at(t), clientY: 400, timeStamp: t * 1000, preventDefault: () => {} });
    tell(type === 'touch' ? 'pointerdown' : 'pointermove', 0);
    for (let i = 1; i <= 480; i++) {
      if (i % 2 === 0) tell('pointermove', i * PHYSICS_DT);
      input.deal(h, ride.nimble * PHYSICS_DT);
      h.wheel = how.wheel === true && i < 200;
      ride.step(h, PHYSICS_DT);
    }
    return ride.sammy.x;
  };

  it('a slow thumb gets him from the middle to the kerb without being lifted, also on the narrowest phone', () => {
    const kerb = points('touch', 430, (t) => 215 * soft(t / 1.2));
    expect(kerb).toBeGreaterThan(5.8);
    for (const wide of [320, 360, 375, 390, 430]) for (const side of [-1, 1]) expect(points('touch', wide, (t) => side * (wide / 2 - 8) * soft(t / 1.2)) * side, `${wide} px`).toBeCloseTo(kerb, 1);
  });

  it('a mouse points at a place, and he gets there, however quick it was: on the back wheel and in the air, too', () => {
    // Twenty-eight metres over the whole window.
    const wide = 1120;
    for (const m of [0.05, 1, 3, 5]) for (const how of [{}, { wheel: true }, { air: true }]) {
      expect(points('mouse', wide, (t) => ((m * wide) / 28) * soft(t / 0.1), how), `${m} m`).toBeCloseTo(m, 2);
      expect(points('mouse', wide, (t) => ((m * wide) / 28) * (soft(t / 0.1) - soft((t - 0.1) / 0.1)), how), `${m} m and back`).toBeCloseTo(0, 2);
    }
    // And it reaches both kerbs in any window.
    for (const wide of [320, 500, 784, 1600]) for (const side of [-1, 1]) expect(points('mouse', wide, (t) => side * (wide / 2 - 1) * soft(t / 0.4)) * side, `${wide} px`).toBeGreaterThan(5.8);
  });
});

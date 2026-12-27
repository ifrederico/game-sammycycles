import { describe, expect, it } from 'vitest';
import { Session } from '../src/game/Session.ts';
import { BicyclePhysics } from '../src/physics/BicyclePhysics.ts';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { TOUR } from '../src/world/Stages.ts';
import { DIVE, NONE, build } from './helpers.ts';
import { casual, type Thumb } from './riders.ts';

/** Down with the road, up without the button, and never late. */
const downhill: Thumb = ({ bike, track }) => track.ground.slope(bike.cx + 2) < -0.02;
const always: Thumb = () => true;
const never: Thumb = () => false;

const begin = (seed: number, more: { stage?: number; intro?: boolean } = {}): Session => {
  const s = new Session();
  s.start({ mode: 'endless', seed, stage: more.stage ?? 0, stay: false, intro: more.intro ?? false, auto: false, best: 0 });
  return s;
};
const middle = (a: number[]): number => a.sort((x, y) => x - y)[a.length >> 1]!;

describe('one button', () => {
  /** The middle one of sixteen rides: metres after half a minute, seconds until the first fall and until it is over, km/h. */
  const ride = (thumb: (seed: number) => Thumb): { half: number; fall: number; over: number; far: number; speed: number } => {
    const [half, fall, over, far, speed]: [number[], number[], number[], number[], number[]] = [[], [], [], [], []];
    for (let i = 0; i < 16; i++) {
      const s = begin(500 + i * 7919);
      const press = thumb(100 + i);
      let [first, at34] = [Infinity, 0];
      s.listener = { onCrash: () => (first = Math.min(first, s.time)) };
      while (s.phase !== 'over' && s.time < 180) {
        s.input.dive = press(s);
        s.step();
        if (s.time <= 34) at34 = s.distance;
      }
      half.push(at34);
      fall.push(first);
      over.push(s.time);
      far.push(s.distance);
      speed.push((s.distance / s.time) * 3.6);
    }
    return { half: middle(half), fall: middle(fall), over: middle(over), far: middle(far), speed: middle(speed) };
  };

  it('is no better held down all the time: with some feeling he is faster and gets further, and best of all is down with the road and up without it', () => {
    const [held, feel, best] = [ride(() => always), ride(casual), ride(() => downhill)];
    // He comes rolling in with some speed, and that is all he has more.
    expect(held.half).toBeLessThan(700);
    expect(feel.half).toBeGreaterThan(1.25 * held.half);
    expect(best.half).toBeGreaterThan(1.1 * feel.half);
    expect(feel.far).toBeGreaterThan(2.5 * held.far);
    // It costs him a helmet soon, and the ride within some hills.
    expect(held.fall).toBeLessThan(40);
    expect(held.over).toBeLessThan(100);
  });

  it('is needed: whoever never touches it is slow, falls into the first hole, and is home within two minutes', () => {
    const nothing = ride(() => never);
    expect(nothing.half).toBeLessThan(360);
    expect(nothing.speed).toBeLessThan(45);
    expect(nothing.fall).toBeLessThan(60);
    expect(nothing.over).toBeLessThan(125);
  });
});

describe('nobody stands still', () => {
  // On the roof of a car, at its bumper, at a kerb: the wheels turned, and he stayed where he was for the rest of the ride.
  const tap = (s: Session): boolean => Math.sin(s.time * 2.1) > 0.9;
  const often = (s: Session): boolean => Math.sin(s.time * 3.7) + Math.sin(s.time * 1.3) > -0.4;
  it.each([['never presses', never], ['always presses', always], ['taps now and then', tap], ['lets go for a moment', often]] as const)('who %s', (_, thumb) => {
    for (let stage = 0; stage < TOUR; stage++) {
      const s = begin(101 + stage * 7919, { stage, intro: stage === 0 });
      s.helmets = Infinity;
      let [mark, since] = [s.bike.cx, 0];
      while (s.time < 60) {
        s.input.dive = thumb(s);
        s.step();
        if (s.phase !== 'riding' || s.bike.mode === 'crash' || s.bike.mode === 'loop' || Math.abs(s.bike.cx - mark) > 2.5) [mark, since] = [s.bike.cx, s.time];
        expect(s.time - since, `place ${stage}, at ${s.bike.cx.toFixed(1)} m`).toBeLessThan(1.5);
      }
    }
  });
});

describe('a held button', () => {
  it('keeps the wheels on the road over every crest, however fast he is, and the same crest lets him fly without it', () => {
    const world = build((r) => r.flat(40).rise(4, 24, 7).drop(8, 27, 9).rise(3, 22, 5).drop(8, 27, 9).flat(120));
    for (const speed of [26, 30, 40, 50]) {
      const air = [DIVE, NONE].map((hands) => {
        const bike = new BicyclePhysics();
        bike.ghost = true;
        bike.spawn(world, 30, speed);
        let up = 0;
        for (let t = 0; t < 4 && bike.cx < 110 && bike.mode !== 'crash'; t += PHYSICS_DT) {
          bike.step(hands, world);
          if (bike.mode === 'air') up += PHYSICS_DT;
        }
        return up;
      });
      expect(air[0], `held at ${speed} m/s`).toBe(0);
      expect(air[1], `let go at ${speed} m/s`).toBeGreaterThan(0.2);
    }
  });

  it('is felt at once in the middle of a flight: a third of a second later the wheels are down, and half a second from the highest there are', () => {
    const world = build((r) => r.flat(40).rise(5, 26, 4).drop(9, 28, 9).flat(200));
    for (const speed of [26, 32, 38]) for (const wait of [0.15, 0.3]) {
      const bike = new BicyclePhysics();
      bike.ghost = true;
      bike.spawn(world, 30, speed);
      let [air, since] = [0, 0];
      for (let t = 0; t < 5 && !(air > 0.1 && bike.mode !== 'air'); t += PHYSICS_DT) {
        if (bike.mode === 'air') air += PHYSICS_DT;
        const press = air > wait;
        if (press) since += PHYSICS_DT;
        bike.step(press ? DIVE : NONE, world);
      }
      expect(bike.mode, `${speed} m/s`).toBe('ground');
      expect(since, `${speed} m/s, pressed after ${wait} s`).toBeGreaterThan(0);
      expect(since, `${speed} m/s, pressed after ${wait} s`).toBeLessThan(speed > 35 ? 0.48 : 0.36);
    }
  });

  it('takes him over waiting cars without a knock, and without the button every one of them throws him', () => {
    let [knocks, over, thrown] = [0, 0, 0];
    // Cabs wait in most of the neighborhoods, and not in all: it takes some rides more to meet enough of them.
    for (let seed = 1; seed <= 20; seed++) {
      for (const hold of [true, false]) {
        const s = begin(seed * 7919);
        s.helmets = Infinity;
        const press = casual(seed);
        s.listener = {
          onCrash: (cause) => void (hold && cause === 'impact' && s.bike.platform?.kind === 'taxi' && knocks++),
          onBounce: (p) => void (p.kind === 'taxi' && (hold ? expect(s.input.dive).toBe(false) : thrown++)),
        };
        while (s.distance < 3000 && s.time < 150) {
          const car = s.track.platforms.some((p) => p.kind === 'taxi' && p.x0 < s.bike.cx + 6 && p.x1 > s.bike.cx - 1);
          s.input.dive = car ? hold : press(s);
          if (car && hold) over += PHYSICS_DT;
          s.step();
        }
      }
    }
    expect(over).toBeGreaterThan(5);
    // Now and then he flies over all of them.
    expect(thrown).toBeGreaterThan(5);
    expect(knocks).toBe(0);
  });
});

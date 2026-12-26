import { describe, expect, it } from 'vitest';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { BACK, CAR_SIZE, PX, type Car, type Happening, type RiderId } from '../src/rideout/Contract.ts';
import { HALF, RideCourse } from '../src/rideout/Course.ts';
import { RAMP, RideOut, idle, type Hands } from '../src/rideout/RideOut.ts';
import { evening } from '../src/rideout/Evening.ts';
import { Cab } from '../src/rideout/Traffic.ts';
import { Lens } from '../src/rideout/view/Lens.ts';
import { rank, rankOf } from '../src/rideout/view/Order.ts';
import { SKILLS, rideOut } from './rideout-rides.ts';
import { insides } from './rideout-solid.ts';

const OFF = 300;
/** An empty street in the first section with whoever and whatever is needed. All the others are far behind. */
const street = (others: Partial<Record<RiderId, readonly [x: number, dz: number, v: number]>>, z = 70): { ride: RideOut; told: Happening[]; put: (id: Car['id'], x: number, dz: number, v: number) => Cab; go: (seconds: number, hands?: Partial<Hands>) => void } => {
  const ride = new RideOut(5, 0.01);
  const told: Happening[] = [];
  const go = (seconds: number, hands: Partial<Hands> = {}): void => {
    for (let t = 0; t < seconds; t += PHYSICS_DT) ride.step({ ...idle(), ...hands }, PHYSICS_DT);
  };
  go(0.6);
  ride.traffic.cars.length = 0;
  for (const o of ride.things) o.gone = true;
  const at = others.sammy ?? [0, 0, 17];
  Object.assign(ride.sammy, { z: z + at[1], x: at[0], v: at[2] });
  for (const b of ride.rivals) {
    const [x, dz, v] = others[b.id] ?? [0, -OFF, 17];
    Object.assign(b, { x, z: z + dz, v, weapon: null });
  }
  ride.listener = (h) => void told.push(h);
  const put = (id: Car['id'], x: number, dz: number, v: number): Cab => {
    const c = new Cab({ id, n: 1, x, z: z + dz, v, does: null });
    c.z = z + dz;
    ride.traffic.cars.push(c);
    return c;
  };
  return { ride, told, put, go };
};
const of = (d: ReturnType<typeof street>, id: RiderId): RideOut['rivals'][number] => d.ride.rivals.find((b) => b.id === id)!;

describe('One set of rules for everybody on the street', () => {
  it('on fifteen evenings nobody and nothing is inside anybody or anything else, as wide as they are drawn', () => {
    const cases = Array.from({ length: 15 }, (_, i) => i + 1).flatMap((n) => ['good', 'casual', 'beginner'].flatMap((skill, i) => insides(skill, n * 1000 + 40 + i, n)));
    const lines = cases.map((c) => `${c.what}: ${c.ride} at ${c.at.toFixed(2)} s, ${c.pictures} pictures, ${c.deep.toFixed(2)} m`);
    // Nothing is ever inside a car, a car in nothing, and nobody rides through a thing.
    expect(lines.filter((l) => /car|door|planks|cone|bags|barrier/.test(l))).toEqual([]);
    // Whoever goes down in the middle of a crowd needs more room than he had. It takes them a moment to make it.
    expect(lines.length, lines.join('\n')).toBeLessThanOrEqual(3);
    expect(Math.max(0, ...cases.map((c) => c.pictures))).toBeLessThan(30);
  }, 120_000);

  it('whoever rides up to a cab goes round it, and if there is no way round he stays behind it', () => {
    const d = street({ sammy: [-4.5, -14, 17], boom: [1.4, -10, 18] });
    const cab = d.put('taxi', 1.6, 12, 7);
    const boom = of(d, 'boom');
    let least = Infinity;
    let most = 0;
    for (let t = 0; t < 4; t += PHYSICS_DT) {
      const { x } = boom;
      d.go(PHYSICS_DT / 2);
      most = Math.max(most, Math.abs(boom.x - x) / PHYSICS_DT);
      if (Math.abs(boom.z - cab.z) < cab.l + 0.8) least = Math.min(least, Math.abs(boom.x - cab.x) - cab.w);
    }
    expect(boom.z).toBeGreaterThan(cab.z + cab.l);
    expect(least).toBeGreaterThan(0.55);
    expect(least).toBeLessThan(3);
    // In time, and in a soft line.
    expect(most).toBeLessThan(6);
    expect(boom.down).toBe(false);
    expect(d.told.some((h) => h.kind === 'bump')).toBe(false);
  });

  it('whoever is knocked into a car hits it like Sammy does: once, with a bang, and he goes down', () => {
    const d = street({ sammy: [0, 0, 17], boom: [1.2, 0.3, 17] });
    const van = d.put('van', 2.6, 9.5, 6.5);
    const boom = of(d, 'boom');
    boom.balance = 0.9;
    d.go(PHYSICS_DT / 2, { swing: true });
    let inside = -Infinity;
    for (let t = 0; t < 2; t += PHYSICS_DT) {
      d.go(PHYSICS_DT / 2);
      if (boom.y < van.h * 0.5 && Math.abs(boom.z - van.z) < van.l + 0.5) inside = Math.max(inside, van.w - Math.abs(boom.x - van.x));
    }
    expect(d.told.filter((h) => h.kind === 'bump' && h.who === 'boom').length).toBe(1);
    expect(d.told.some((h) => h.kind === 'fall' && h.who === 'boom')).toBe(true);
    expect(inside).toBeLessThan(0);
  });

  it('whoever is only pushed against a car tucks in behind it: beside Sammy nobody goes down whom he has not struck', () => {
    const d = street({ sammy: [0, 0, 17], boom: [1, 0.3, 17] });
    // Too near for any brakes, and Sammy is leaning on him.
    const van = d.put('van', 1.3, 4.6, 6.5);
    const boom = of(d, 'boom');
    let inside = -Infinity;
    for (let t = 0; t < 2; t += PHYSICS_DT) {
      d.go(PHYSICS_DT / 2, { slide: 0.03 });
      inside = Math.max(inside, Math.min(van.w - Math.abs(boom.x - van.x), van.l - Math.abs(boom.z - van.z)));
      expect(boom.down).toBe(false);
    }
    expect(inside).toBeLessThan(0);
    // No star, no bang, no fist.
    expect(d.told.filter((h) => (h.kind === 'bump' || h.kind === 'hit' || h.kind === 'fall') && h.who === 'boom')).toEqual([]);
  });

  it('a gap between two cars, or between a car and the kerb, in which nobody fits is as good as a wall', () => {
    for (const kerb of [false, true]) {
      const d = street({ sammy: [-4, -20, 17] });
      const { half, w } = { half: d.ride.course.half(78), w: CAR_SIZE.taxi[0] / 2 };
      // A metre is left, and he needs more than that. He is in front of it already, and far too fast.
      const one = d.put('taxi', kerb ? half - w - 1 : -w - 0.5, 8.5, 7);
      const other = d.put('taxi', kerb ? one.x - 2 * w - 1 : w + 0.5, 8.5, 7);
      const boom = Object.assign(of(d, 'boom'), { x: one.x + w + 0.5, z: one.z - one.l - 1.6, v: 17 });
      for (let t = 0; t < 1.2; t += PHYSICS_DT) {
        d.go(PHYSICS_DT / 2);
        for (const c of [one, other]) if (Math.abs(boom.z - c.z) < c.l) expect(Math.abs(boom.x - c.x) - c.w, `kerb ${kerb}`).toBeGreaterThan(0.58);
      }
    }
  });

  it('whoever goes down in a row of riders pushes them up to the kerb, and nobody into anybody', () => {
    for (const side of [-1, 1] as const) {
      const d = street({ sammy: [0, 0, 17] });
      const edge = side * (d.ride.course.half(70) - 0.4);
      d.ride.sammy.x = edge - side * 3.2;
      const row = [of(d, 'kid1'), of(d, 'boom'), of(d, 'kid2')];
      row.forEach((b, i) => Object.assign(b, { x: edge - side * i, z: 70, v: 17 }));
      Object.assign(row[2]!, { x: edge - side * 2.2 }).hurt(9, side, 14);
      let least = Infinity;
      for (let t = 0; t < 0.8; t += PHYSICS_DT) {
        d.go(PHYSICS_DT / 2, { slide: side * 8 * PHYSICS_DT });
        for (const [a, b] of [[row[0]!, row[1]!], [row[1]!, row[2]!]] as const) if (Math.abs(a.z - b.z) < 1.4 && Math.abs(a.y - b.y) < 1) least = Math.min(least, Math.abs(a.x - b.x));
      }
      expect(least, `side ${side}`).toBeGreaterThan(0.75);
    }
  });

  it('between two cars nobody is knocked off, as he could not lie there, and beside a car whoever flies comes down beside it', () => {
    const d = street({ sammy: [0, -1.7, 9], boom: [0, 0, 9] });
    const w = CAR_SIZE.taxi[0] / 2;
    for (const side of [-1, 1]) d.put('taxi', side * (w + 0.9), 0.5, 7);
    const boom = of(d, 'boom');
    boom.balance = 0.01;
    d.go(PHYSICS_DT / 2, { swing: true });
    d.go(0.7);
    expect(d.told.some((h) => h.kind === 'hit' && h.by === 'sammy' && h.who === 'boom')).toBe(true);
    expect(boom.down).toBe(false);

    const e = street({ sammy: [-4.5, -4, 17] });
    const cab = e.put('taxi', 0, 2, 7);
    const kid = Object.assign(of(e, 'kid1'), { x: w + 0.2, z: 72, y: cab.h * 0.9, vy: -1, v: 7 });
    for (let t = 0; t < 1; t += PHYSICS_DT) {
      e.go(PHYSICS_DT / 2);
      if (kid.y < cab.h * 0.5) expect(kid.x - w).toBeGreaterThan(0.5);
    }
  });

  it('over a car is above its roof: whoever comes too low hits it, whoever just gets up there rides over it, and nobody goes through its top', () => {
    for (const who of ['sammy', 'hotdog'] as const) for (const id of ['taxi', 'carriage', 'bus'] as const) {
      const [w, l, h] = CAR_SIZE[id];
      const met = { hits: 0, over: 0 };
      for (const below of [-0.6, -0.1, 0.2, 0.45, 0.6, 1]) {
        const d = street({ sammy: [who === 'sammy' ? 0 : 5, 0, 17], ...(who === 'sammy' ? {} : { [who]: [0, 0, 17] }) });
        const cab = d.put(id, 0, l / 2 + 2.4, 0);
        const b = d.ride.riders.find((r) => r.id === who)!;
        Object.assign(b, { y: h - below, vy: 0.6 });
        for (let t = 0; t < 1; t += PHYSICS_DT) {
          d.go(PHYSICS_DT / 2);
          if (Math.abs(b.x - cab.x) < w / 2 && Math.abs(b.z - cab.z) < l / 2) expect(b.y, `${who} over the ${id}, ${below} m too low`).toBeGreaterThan(h - 0.05);
        }
        if (d.told.some((e) => e.kind === 'bump' && e.who === who)) met.hits++;
        else if (b.z > cab.z) met.over++;
        // A hand's breadth is no reason to fall, and through half a metre of car nobody gets.
        if (below < 0.4) expect(b.z, `${who} over the ${id}, ${below} m too low`).toBeGreaterThan(cab.z);
        if (below > 0.7) expect(b.z, `${who} into the ${id}`).toBeLessThan(cab.z);
      }
      expect(met.hits, `${who} into the ${id}`).toBeGreaterThan(0);
      expect(met.over, `${who} over the ${id}`).toBeGreaterThan(2);
    }
    // And nobody comes down between two of them where nobody fits: the lower one carries him to its end.
    const d = street({ sammy: [3, 0, 14] });
    d.put('bus', -1.6, 0, 0);
    const low = d.put('carriage', 1.35, 3, 0);
    const nana = Object.assign(of(d, 'nana'), { x: 0.35, z: low.z - low.l + 0.2, y: low.h + 0.15, v: 10 });
    for (let t = 0; t < 0.6; t += PHYSICS_DT) {
      d.go(PHYSICS_DT / 2);
      if (Math.abs(nana.z - low.z) < low.l) expect(nana.y).toBeGreaterThan(low.h - 0.05);
    }
    expect(nana.z).toBeGreaterThan(low.z + low.l);
  });

  it('planks carry everybody who comes over them, and from the side they are a wall for everybody', () => {
    for (const who of ['sammy', 'kid1', 'suit', 'nana'] as const) {
      const d = street({ sammy: [who === 'sammy' ? 0 : 4, 0, 17], ...(who === 'sammy' ? {} : { [who]: [0, 0.4, 17] }) });
      const ramp = d.ride.ramps[0]!;
      Object.assign(ramp, { x: 0, z: 73, gone: false });
      const b = d.ride.riders.find((r) => r.id === who)!;
      let high = 0;
      for (let t = 0; t < 2.8; t += PHYSICS_DT) {
        d.go(PHYSICS_DT / 2);
        high = Math.max(high, b.y);
        const u = (b.z - ramp.z) / RAMP.long;
        if (u > 0.1 && u < 0.95 && Math.abs(b.x - ramp.x) < RAMP.half) expect(b.y, who).toBeGreaterThan(RAMP.high * u - 0.05);
      }
      expect(high, who).toBeGreaterThan(RAMP.high);
      expect(b.y, who).toBe(0);
    }
  });

  it('one puddle is one splash for everybody who rides through it, and one cone is one bump', () => {
    for (let i = 0; i < 6; i++) {
      const met = new Set<string>();
      let last = '';
      let at = -9;
      rideOut(SKILLS.casual!, 5000 + i, 3 + i, undefined, (h, r) => {
        if (h.kind !== 'bump' && (h.kind !== 'splash' || h.of !== 'puddle')) return;
        if (h.kind === 'bump' && h.car in CAR_SIZE) {
          // Nobody sticks to a car.
          const who = `${h.who} ${h.car}`;
          if (who === last) expect(r.t - at, who).toBeGreaterThan(0.5);
          [last, at] = [who, r.t];
          return;
        }
        const key = `${h.kind} ${h.who} ${h.x} ${h.z}`;
        expect(met.has(key), key).toBe(false);
        met.add(key);
      });
    }
  });

  it('a balloon bursts on a car, and does not fly through it', () => {
    const d = street({ sammy: [0, 0, 17], boom: [0.2, 16, 17] });
    d.ride.sammy.take('balloon');
    const truck = d.put('truck', 0.1, 9, 16);
    d.go(PHYSICS_DT / 2, { swing: true });
    d.go(1);
    const bursts = d.told.filter((h) => h.kind === 'splash');
    expect(bursts.length).toBe(1);
    expect(d.told.some((h) => h.kind === 'hit')).toBe(false);
    expect(truck.z).toBeGreaterThan(d.ride.sammy.z);
  });

  it('a car stays behind whoever is slower, and in front of whoever lies on the road', () => {
    const d = street({ sammy: [-4, -20, 6], boom: [1.5, 24, 0] });
    const boom = of(d, 'boom');
    boom.tumble(1);
    boom.v = 0;
    boom.rolls = boom.x;
    const slow = d.put('carriage', -1.6, 14, 3.6);
    const quick = d.put('sedan', -1.6, 4, 8);
    const taxi = d.put('taxi', 1.5, 8, 7);
    let least = Infinity;
    for (let t = 0; t < 2.4; t += PHYSICS_DT) {
      d.go(PHYSICS_DT / 2);
      least = Math.min(least, slow.z - slow.l - quick.z - quick.l);
      if (boom.down) expect(boom.z - taxi.z - taxi.l).toBeGreaterThan(0.6);
    }
    expect(least).toBeGreaterThan(0.5);
  });
});

describe('Whoever rides beside a car is painted beside it', () => {
  const lens = new Lens();
  const course = new RideCourse(evening(1, 3));
  lens.reset(course);
  Object.assign(lens, { f: PX * BACK, gap: BACK, z: 100 - BACK, x: 0, y: lens.rise(100) + 4.2 });
  lens.aim();
  const van = (x: number): Car => Object.assign(new Cab({ id: 'van', n: 1, x, z: 108, v: 7, does: null }), { z: 108 });

  it('in front of the flank one sees, from its rear bumper to its bonnet, and behind it on the other side', () => {
    const [w, l] = CAR_SIZE.van;
    for (const side of [-1, 1] as const) {
      const c = van(side * 3.4);
      for (let z = c.z - l / 2; z <= c.z + l / 2; z += 0.3) {
        // Painted from far to near: whoever stands nearer is painted later.
        expect(rank(lens, [c], c.x - side * (w / 2 + 0.8), z), `${side} ${z}`).toBeLessThan(rankOf(lens, c));
        expect(rank(lens, [c], c.x + side * (w / 2 + 0.8), z), `${side} ${z}`).toBeGreaterThan(rankOf(lens, c));
      }
      // Past the bonnet he is in front of it, and it hides him.
      expect(rank(lens, [c], c.x, c.z + l / 2 + 1)).toBeGreaterThan(rankOf(lens, c));
    }
  });

  it('and whoever rides further on than a car of which only the back can be seen is hidden by it', () => {
    const c = van(lens.x);
    expect(rank(lens, [c], c.x, c.z)).toBeGreaterThan(rankOf(lens, c));
    expect(rank(lens, [c], c.x + 1.8, c.z - CAR_SIZE.van[1] / 2 - 0.5)).toBeLessThan(rankOf(lens, c));
  });
});

it('what lies on the road is as wide in the rules as it is in the picture, near enough', () => {
  expect(HALF.barrier).toBeGreaterThan(0.95);
  expect(HALF.cone).toBeGreaterThan(0.35);
  expect(HALF.bags).toBeGreaterThan(0.7);
});

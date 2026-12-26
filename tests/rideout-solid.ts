import { CAR_SIZE, type Car, type Rider } from '../src/rideout/Contract.ts';
import type { RideOut } from '../src/rideout/RideOut.ts';
import { SKILLS, rideOut } from './rideout-rides.ts';

/**
 * Who is inside whom on the whole street, as wide as they are drawn: half of somebody at his elbows, at his shoulders, and down at his wheels; half of somebody who sits on
 * the road with his bicycle beside him; and half as long as any of them.
 */
const BODY = { elbows: 0.7, shoulders: 0.525, wheels: 0.3, sits: 1.1, long: 0.8 } as const;
/** Half of what stands on the road, to the side and along the street, and how high it is. */
const THING: Readonly<Record<string, readonly [wide: number, long: number, high: number]>> = { cone: [0.39, 0.25, 0.7], bags: [0.73, 0.35, 0.7], barrier: [1.05, 0.15, 1] };
const DOOR = { wide: 0.95, from: 1.6, thick: 0.1 } as const;
/** So deep may somebody touch something, and for so many pictures at sixty a second. */
export const TOUCH = 0.15;
export const PICTURES = 2;
/** Metres below a roof at which somebody still gets onto it. */
const EDGE = 0.5;

/** One case: what was in what, on which ride, when it began, how many metres in front of Sammy, for how many pictures, and how deep. */
export interface Inside {
  readonly what: string;
  readonly ride: string;
  readonly at: number;
  readonly ahead: number;
  pictures: number;
  deep: number;
}

const lies = (b: Rider): boolean => b.act === 'fall' || b.act === 'sit' || b.act === 'up';
/** Half as wide as somebody is who is down: the first drawing of a fall still shows him on his bicycle. */
const wideOf = (b: Rider, upright: number): number => (!lies(b) || (b.act === 'fall' && b.at < 0.25) ? upright : BODY.sits);
/** How deep two boxes are in each other, where it is easiest to get out. */
const deep = (dx: number, dz: number, wide: number, long: number): number => Math.min(wide - Math.abs(dx), long - Math.abs(dz));

/** Rides an evening and tells of everything solid that was in something else solid for longer than somebody can see. */
export const insides = (skill: string, seed: number, n: number, from = -Infinity, to = Infinity): Inside[] => {
  const done: Inside[] = [];
  const now = new Map<string, Inside>();
  const seen = new Set<string>();
  let ride: RideOut;
  const see = (what: string, key: string, d: number, z: number): void => {
    const ahead = z - ride.sammy.z;
    if (d <= TOUCH || ahead < from || ahead > to) return;
    const id = `${what} ${key}`;
    seen.add(id);
    const is = now.get(id);
    if (is) {
      is.pictures++;
      is.deep = Math.max(is.deep, d);
    } else now.set(id, { what, ride: `${skill} ${seed} on evening ${n}`, at: ride.t, ahead, pictures: 1, deep: d });
  };
  const touches = (b: Rider, c: Car, i: number): void => {
    const [w, l, h] = CAR_SIZE[c.id];
    // Over it is above its roof. Whoever comes down on its edge, or goes up over it, may have his wheels a little lower than that as long as he is not above the car yet.
    if (b.y >= h - 0.05) return;
    const wide = wideOf(b, BODY.elbows);
    const long = b.y > h - EDGE ? 0 : BODY.long;
    see(`${b.id === 'sammy' ? 'Sammy' : 'rider'} in a car`, `${b.id} ${i}`, deep(b.x - c.x, b.z - c.z, w / 2 + wide, l / 2 + long), b.z);
    if (c.door <= 0) return;
    const half = (DOOR.wide * c.door) / 2;
    see(`${b.id === 'sammy' ? 'Sammy' : 'rider'} in a door`, `${b.id} ${i}`, deep(b.x - c.x - c.doorSide * (w / 2 + half), b.z - c.z + l / 2 - DOOR.from, half + wide, DOOR.thick + long), b.z);
  };
  let k = 0;
  rideOut(SKILLS[skill]!, seed, n, (r) => {
    if (r.phase !== 'ride' || k++ % 2) return;
    ride = r;
    seen.clear();
    const { riders, cars } = r;
    for (let i = 0; i < riders.length; i++) {
      const a = riders[i]!;
      cars.forEach((c, j) => touches(a, c, j));
      for (let j = i + 1; j < riders.length; j++) {
        const b = riders[j]!;
        const down = lies(a) || lies(b);
        if (Math.abs(a.y - b.y) < (down ? 0.6 : 0.9)) see(`${i ? 'rider' : 'Sammy'} in ${down ? 'somebody lying' : 'a rider'}`, `${a.id} ${b.id}`, deep(a.x - b.x, a.z - b.z, down ? Math.max(2 * BODY.shoulders, wideOf(a, BODY.wheels) + wideOf(b, BODY.wheels)) : 2 * BODY.shoulders, 2 * BODY.long), a.z);
      }
      for (const o of r.hurdles) {
        const [wide, long, high] = THING[o.id] ?? [0, 0, 0];
        if (wide && !o.gone && a.y < high * 0.55) see(`${i ? 'rider' : 'Sammy'} in a ${o.id}`, `${a.id} ${o.z}`, deep(a.x - o.x, a.z - o.z, wide + BODY.wheels, long + BODY.long), a.z);
      }
      // Planks rise: whoever is on them is as high as they are, whoever is not stays beside them.
      for (const o of r.ramps) if (a.z > o.z && a.z < o.z + 3 && a.y < (a.z - o.z) * 0.3 - 0.1) see(`${i ? 'rider' : 'Sammy'} in planks`, `${a.id} ${o.z}`, 1.41 + BODY.wheels - Math.abs(a.x - o.x), a.z);
    }
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i]!;
      const [w, l] = CAR_SIZE[c.id];
      for (let j = i + 1; j < cars.length; j++) {
        const [w2, l2] = CAR_SIZE[cars[j]!.id];
        see('car in a car', `${c.n} ${c.x} ${j - i} ${cars[j]!.n}`, deep(c.x - cars[j]!.x, c.z - cars[j]!.z, (w + w2) / 2, (l + l2) / 2), c.z);
      }
      for (const o of [...r.hurdles, ...r.ramps]) {
        const [wide, long] = o.id === 'ramp' ? [1.41, 1.5] : (THING[o.id] ?? [0, 0]);
        if (wide && !o.gone) see(`car in ${o.id === 'ramp' ? 'planks' : `a ${o.id}`}`, `${o.z}`, deep(c.x - o.x, c.z - o.z - (o.id === 'ramp' ? long : 0), w / 2 + wide, l / 2 + long), c.z);
      }
    }
    for (const [id, is] of now) {
      if (seen.has(id)) continue;
      if (is.pictures > PICTURES) done.push(is);
      now.delete(id);
    }
  });
  return done;
};

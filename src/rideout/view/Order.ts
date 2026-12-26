import { CAR_SIZE, type Car } from '../Contract.ts';
import type { Lens } from './Lens.ts';

/**
 * Whatever is on the road is painted from far to near, but a car is not in one place: it is as long as three bicycles. If only its back can be seen, it stands
 * where that is, and hides whoever rides further on. If one sees a flank as well, whoever rides along that flank is between it and us until he is past the bonnet, and
 * whoever rides on the other side is behind the car all the way.
 */

/** Metres somebody has to be past the bonnet until the car hides him: half a bicycle. */
const NOSE = 0.9;
const TINY = 1e-3;

/** The flank of a car that can be seen: its left one, none, its right one. */
export const flank = (lens: Lens, c: Car): -1 | 0 | 1 => {
  const [w, l] = CAR_SIZE[c.id];
  const beside = lens.beside(c.x, c.z - l / 2);
  return Math.abs(beside) > w / 2 ? (beside < 0 ? 1 : -1) : 0;
};

/** Where a car stands in that order. */
export const rankOf = (lens: Lens, c: Car): number => c.z + (flank(lens, c) ? 0.5 : -0.5) * CAR_SIZE[c.id][1];

/** Where somebody or something at `x`, `z` stands in it, with these cars around. */
export const rank = (lens: Lens, cars: readonly Car[], x: number, z: number): number => {
  let at = z;
  for (const c of cars) {
    const [w, l] = CAR_SIZE[c.id];
    const front = c.z + l / 2;
    if (z < front - l || z > front + NOSE) continue;
    const side = flank(lens, c);
    if (!side) continue;
    // Along the flank one sees, or over the roof. Else he is behind it.
    if ((x - c.x) * side > -w / 2) at = Math.min(at, front - TINY);
    else if (z < front) at = Math.max(at, front + TINY);
  }
  return at;
};

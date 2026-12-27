import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import type { Happening, RiderId, WeaponId } from '../src/rideout/Contract.ts';
import { RideOut, idle, type Hands } from '../src/rideout/RideOut.ts';

export interface Duel {
  readonly ride: RideOut;
  readonly told: Happening[];
  readonly go: (seconds: number, hands?: Partial<Hands>) => void;
}

/** Sammy at full speed with something in his hand, somebody beside him, and everybody else far away. */
export const duel = (weapon: WeaponId | null, others: Partial<Record<RiderId, readonly [dx: number, dz: number]>>, z = 70, n = 1): Duel => {
  const ride = new RideOut(5, 0.01, n);
  const told: Happening[] = [];
  const go = (seconds: number, hands: Partial<Hands> = {}): void => {
    for (let t = 0; t < seconds; t += PHYSICS_DT) ride.step({ ...idle(), ...hands }, PHYSICS_DT);
  };
  // Until the last of them has seen that it is green.
  go(0.6);
  const { sammy } = ride;
  Object.assign(sammy, { z, x: 0, v: 17 });
  for (const b of ride.rivals) {
    const [dx, dz] = others[b.id] ?? [0, -300];
    Object.assign(b, { x: dx, z: z + dz, v: 17, weapon: null });
  }
  sammy.take(weapon);
  ride.listener = (h) => void told.push(h);
  return { ride, told, go };
};
export const tap = (d: Duel): void => {
  d.go(PHYSICS_DT / 2, { swing: true });
  // The heaviest thing takes an eighth of a second to come down.
  d.go(0.14);
};

/** So many seconds in which somebody rides exactly so far beside Sammy and in front of him, as long as nothing hits him. */
export const holding = (d: Duel, id: RiderId, [dx, dz]: readonly [number, number], seconds: number, hands: Partial<Hands> = {}): void => {
  const b = d.ride.rivals.find((o) => o.id === id)!;
  for (let t = 0; t < seconds; t += PHYSICS_DT) {
    if (b.act === 'ride' || b.winding) Object.assign(b, { x: d.ride.sammy.x + dx, z: d.ride.sammy.z + dz, v: d.ride.sammy.v });
    d.go(PHYSICS_DT / 2, t === 0 ? hands : {});
  }
};

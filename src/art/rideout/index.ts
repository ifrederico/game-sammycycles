import type { Atlas } from '../Atlas.ts';
import { POSES, RIDERS, type PoseId } from '../../rideout/Contract.ts';
import { drawRider } from './riders/index.ts';
import { THING_PARTS } from './things/index.ts';
import { CITY, STREET_PARTS } from './street/index.ts';
import { drawViewArt, smallParts } from '../../rideout/view/ViewArt.ts';

/** One picture of one rider after the other, as `drawRiders` does it in one go: nobody should wait for all eleven of them, and a whole fall in one go would be a hitch in the title. */
const RIDER_PARTS = RIDERS.flatMap((who) => (who === 'sammy' ? [] : (Object.keys(POSES) as PoseId[]).flatMap((pose) => Array.from({ length: POSES[pose] }, (_, n) => (atlas: Atlas): void => drawRider(atlas, who, pose, n)))));

/** The artwork of the ride-out. It has a sheet of its own, which is painted step by step while somebody looks at the title. */
export const RIDEOUT_PARTS: readonly ((atlas: Atlas) => void)[] = [
  drawViewArt, ...RIDER_PARTS, ...THING_PARTS, ...STREET_PARTS,
  // Last, as they are made from all the others.
  ...smallParts(() => new Set(Object.values(CITY).flatMap((s) => [...s.left, ...s.right].map((f) => f.name)))),
];

/** Size of the sheet all of it goes on. It throws when it is full, and `tests/things.test.ts` notices that before any player does. */
export const SHEET = { w: 4096, most: 3072 } as const;

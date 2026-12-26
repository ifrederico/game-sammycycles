import type { Atlas } from '../../Atlas.ts';
import { CAR_PARTS } from './Cars.ts';
import { drawFx } from './Fx.ts';
import { STREET_THING_PARTS } from './Street.ts';
import { WEAPON_PARTS } from './Weapons.ts';

/** Cars, what lies on the street, and what the riders swing at each other. */
export const THING_PARTS: readonly ((atlas: Atlas) => void)[] = [...CAR_PARTS, ...WEAPON_PARTS, ...STREET_THING_PARTS, drawFx];

/** All of it at once. */
export const drawThings = (atlas: Atlas): void => THING_PARTS.forEach((part) => part(atlas));

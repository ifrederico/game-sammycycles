import type { Atlas } from '../Atlas.ts';
import { TAXI, VEHICLES, type VehicleSpec } from '../StreetArt.ts';
import { drawAnimals } from './town/Animals.ts';
import { drawGreens } from './town/Greens.ts';
import { drawRails } from './town/Rails.ts';
import { drawRides } from './town/Rides.ts';
import { drawSmall } from './town/Small.ts';
import { drawFurniture } from './town/Furniture.ts';

Object.assign(VEHICLES, {
  'ride-woody': TAXI, 'ride-lowrider': TAXI, 'ride-camper': TAXI, 'ride-camper-b': TAXI, 'ride-camper-c': TAXI, 'ride-bug': TAXI, 'ride-bug-b': TAXI, 'ride-bug-c': TAXI,
  'ride-mail': TAXI, 'ride-taxi-sf': TAXI, 'ride-pickup': TAXI, 'ride-convertible': TAXI,
  'car-sf-0': { wheels: [-13, 12], wheel: 's', lamp: [20, 11], tail: [-20, 12] } satisfies VehicleSpec,
  'car-sf-1': { wheels: [], wheel: 's', lamp: [11, 12], tail: [-11, 12] } satisfies VehicleSpec,
  'car-sf-2': { wheels: [], wheel: 's', lamp: [31, 16], tail: [-24, 18] } satisfies VehicleSpec,
});

/** What belongs to the whole town: cable cars and whatever else stands or drives in its streets. */
export const drawTown = (atlas: Atlas): void => {
  for (const draw of [drawRails, drawRides, drawSmall, drawAnimals, drawFurniture, drawGreens]) draw(atlas);
};

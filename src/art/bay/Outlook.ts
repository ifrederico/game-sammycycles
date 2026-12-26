import type { Atlas } from '../Atlas.ts';
import { TOWN_FARS, TOWN_MIDS } from './outlook/Blocks.ts';
import { hillHouses } from './outlook/Hills.ts';
import { skyBay, skyHills, skyNight, skyOcean, skyTowers } from './outlook/Skies.ts';

/** What is seen from the hills: the bay with its islands, the towers downtown, slopes covered with small pale houses. */
export const drawOutlook = (atlas: Atlas): void => {
  atlas.add('sky-bay', skyBay(), 0);
  atlas.add('sky-towers', skyTowers(), 0);
  atlas.add('sky-ocean', skyOcean(), 0);
  atlas.add('sky-hills', skyHills(), 0);
  atlas.add('sky-night', skyNight(), 0);
  atlas.add('hill-houses', hillHouses(), 0);
};

export { TOWN_FARS, TOWN_MIDS };

import { card } from './oceanbeach/Card.ts';
import { AVENUE } from './oceanbeach/Houses.ts';
import { drawLife } from './oceanbeach/Life.ts';
import { LOTS } from './oceanbeach/Lots.ts';
import { LOW } from './oceanbeach/Low.ts';
import { drawShore } from './oceanbeach/Shore.ts';
import { SHOPS } from './oceanbeach/Shops.ts';
import type { House, Pack } from './Pack.ts';

const homes = Object.keys(AVENUE);

/** Every house counts as a shop of its own in each of its coats, so that the street remembers it: nobody meets the same house twice in one picture. */
export const known = (houses: Readonly<Record<string, House>>): Record<string, House> =>
  Object.fromEntries(Object.entries(houses).map(([name, h]) => [name, { ...h, shops: h.walls.map((_, coat) => `${name}-${coat}`) }]));

/** The avenues behind Ocean Beach: seven faces for one and the same house, and the Pacific at the end of the street. */
export const OCEAN_BEACH: Pack = {
  houses: known({ ...AVENUE, ...SHOPS }),
  shops: LOW,
  lots: LOTS,
  theme: {
    // Four plots fill one stretch of the street exactly, so there is never a gap for a house of another width.
    styles: [], roofs: [], gaps: 0,
    shops: Object.keys(LOW),
    // Homes are named twice: there are two of them for every shop.
    houses: [...homes, ...homes, ...Object.keys(SHOPS)], whole: 1,
    // The sea is the reason to come here: never more than two houses in a row, and hardly one where the road runs down towards the water.
    lots: ['ob-path-0', 'ob-path-1', 'ob-camper', 'ob-cypress', 'ob-washing', 'ob-rack', 'ob-fire', 'ob-kiosk', 'ob-lookout', 'ob-seawall', 'ob-dune'],
    open: 0.42, row: 2, fall: 0.86,
  },
  backdrop: { mid: [], midProps: [], midFloors: [0, 0], far: [], farFloors: [0, 0], farStrip: null, sky: 'sky-ocean' },
  card,
  draw: (atlas) => {
    drawShore(atlas);
    drawLife(atlas);
  },
};

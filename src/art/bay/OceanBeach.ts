import { AVENUES } from './oceanbeach/Avenues.ts';
import { card } from './oceanbeach/Card.ts';
import { AVENUE } from './oceanbeach/Houses.ts';
import { drawLife } from './oceanbeach/Life.ts';
import { LOTS } from './oceanbeach/Lots.ts';
import { LOW } from './oceanbeach/Low.ts';
import { drawSlides } from './oceanbeach/Ground.ts';
import { drawShore } from './oceanbeach/Shore.ts';
import { SHOPS } from './oceanbeach/Shops.ts';
import type { House, Pack } from './Pack.ts';

const homes = Object.keys({ ...AVENUE, ...AVENUES });

/** A house without a word on it counts as a shop of its own in each of its coats, so that the street remembers it: nobody meets the same house twice in one picture. */
export const known = (houses: Readonly<Record<string, House>>): Record<string, House> =>
  Object.fromEntries(Object.entries(houses).map(([name, h]) => [name, { shops: h.walls.map((_, coat) => `${name}-${coat}`), ...h }]));

/** The avenues behind Ocean Beach: twenty faces for one and the same plot, and the Pacific at the end of the street. */
export const OCEAN_BEACH: Pack = {
  houses: known({ ...AVENUE, ...AVENUES, ...SHOPS }),
  shops: LOW,
  lots: LOTS,
  theme: {
    // Four plots fill one stretch of the street exactly, so there is never a gap for a house of another width.
    styles: [], roofs: [], gaps: 0,
    shops: Object.keys(LOW),
    houses: [...homes, ...Object.keys(SHOPS)], turns: true,
    // The sea is the reason to come here: never more than two houses in a row, and hardly one where the road runs down towards the water.
    lots: ['ob-path-0', 'ob-path-1', 'ob-seawall', 'ob-scrub-0', 'ob-scrub-1', 'ob-dune-0', 'ob-dune-1', 'ob-dune-2', 'ob-dune-3', 'ob-cypress', 'ob-pine', 'ob-camper', 'ob-washing', 'ob-rack', 'ob-fire', 'ob-kiosk'],
    seldom: ['ob-path-0', 'ob-path-1', 'ob-cypress', 'ob-pine', 'ob-camper', 'ob-washing', 'ob-rack', 'ob-fire', 'ob-kiosk'],
    open: 0.42, row: 2, fall: 0.86,
    // One watches this whole beach.
    at: [['ob-lookout', 430]],
  },
  backdrop: { mid: [], midProps: [], midFloors: [0, 0], far: [], farFloors: [0, 0], farStrip: null, sky: 'sky-ocean' },
  card,
  draw: (atlas) => {
    drawShore(atlas);
    drawSlides(atlas);
    drawLife(atlas);
  },
};

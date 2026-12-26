import type { Pack } from './Pack.ts';
import { LOTS, drawHarbour } from './wharf/Harbour.ts';
import { HOUSES } from './wharf/Houses.ts';
import { QUAY, SHEDS, SHOPS } from './wharf/Sheds.ts';
import { card, drawStreetLife } from './wharf/Street.ts';

/** Fisherman's Wharf at dawn: piers, sheds and kitchens by the water, with the harbour in every gap between them. */
export const WHARF: Pack = {
  houses: { ...HOUSES, 'fw-quay': QUAY },
  fronts: SHEDS,
  shops: SHOPS,
  lots: LOTS,
  theme: {
    // The shops that exist only here stand between all the others.
    houses: Object.keys(HOUSES).flatMap((name, i) => (i % 3 ? [name] : [name, 'fw-quay'])), whole: 0.86, styles: Object.keys(SHEDS), shops: Object.keys(SHOPS), floors: [0, 1],
    // Listed more often, seen more often: twice the harbour behind a plain rail, everything else once.
    lots: ['fw-lot-boats', 'fw-lot-rail', 'fw-lot-pots', 'fw-lot-lions', 'fw-lot-rail', 'fw-lot-boat', 'fw-lot-nets'],
    open: 0.34, gaps: 0.08, roofs: [],
  },
  backdrop: { mid: [], midProps: [], midFloors: [0, 0], far: [], farFloors: [0, 0], farStrip: null, sky: 'sky-bay' },
  card,
  draw: (atlas) => {
    drawHarbour(atlas);
    drawStreetLife(atlas);
  },
};

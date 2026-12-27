import { known } from './OceanBeach.ts';
import type { Pack } from './Pack.ts';
import { LOTS, drawHarbour } from './wharf/Harbour.ts';
import { HOUSES } from './wharf/Houses.ts';
import { SHOPS } from './wharf/Sheds.ts';
import { card, drawStreetLife } from './wharf/Street.ts';

/** Fisherman's Wharf at dawn: piers, sheds and kitchens by the water, with the harbour in every gap between them. */
export const WHARF: Pack = {
  houses: known(HOUSES),
  shops: SHOPS,
  lots: LOTS,
  theme: {
    houses: Object.keys(HOUSES), turns: true, styles: [], shops: Object.keys(SHOPS),
    lots: ['fw-lot-rail', 'fw-lot-rope', 'fw-lot-piles', 'fw-lot-bench', 'fw-lot-pots', 'fw-lot-nets', 'fw-lot-boats', 'fw-lot-lions', 'fw-lot-boat'],
    seldom: ['fw-lot-boats', 'fw-lot-lions', 'fw-lot-boat', 'fw-lot-nets'],
    open: 0.34, gaps: 0.08, roofs: [],
  },
  backdrop: { mid: [], midProps: [], midFloors: [0, 0], far: [], farFloors: [0, 0], farStrip: null, sky: 'sky-bay' },
  card,
  draw: (atlas) => {
    drawHarbour(atlas);
    drawStreetLife(atlas);
  },
};

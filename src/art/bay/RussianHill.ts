import type { Pack } from './Pack.ts';
import { HOUSES } from './russianhill/houses.ts';
import { card, drawLife } from './russianhill/life.ts';
import { drawLots } from './russianhill/lots.ts';

/** Russian Hill: painted houses shoulder to shoulder, and the bay at the end of the street. */
export const RUSSIAN_HILL: Pack = {
  houses: HOUSES,
  theme: {
    houses: Object.keys(HOUSES), turns: true, styles: [], shops: [], lots: [], roofs: [], open: 0, gaps: 0.02,
    // Every opening has its place, so that no two of a kind come close together: the bay four times, the crooked street, the only one of its kind, once.
    at: [
      ['rh-lot-view', 60], ['rh-lot-stairs', 110], ['rh-lot-garden', 158], ['rh-lot-climb', 204], ['rh-lot-view', 246], ['rh-lot-crooked', 322],
      ['rh-lot-garden', 366], ['rh-lot-climb', 410], ['rh-lot-view', 476], ['rh-lot-stairs', 552], ['rh-lot-climb', 600], ['rh-lot-garden', 650],
      ['rh-lot-view', 730], ['rh-lot-stairs', 780], ['rh-lot-climb', 826],
    ],
  },
  backdrop: { mid: [], midProps: [], midFloors: [1, 4], far: [], farFloors: [1, 4], farStrip: null, midStrip: 'hill-houses', sky: 'sky-bay' },
  card,
  draw: (atlas) => {
    drawLots(atlas);
    drawLife(atlas);
  },
};

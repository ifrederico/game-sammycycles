import { drawFolk } from './mission/Folk.ts';
import { FRONTS, HOUSES } from './mission/Houses.ts';
import { LOTS } from './mission/Lots.ts';
import { MIDS, card, drawPaper } from './mission/Paper.ts';
import { SHOPS } from './mission/Shops.ts';
import { drawSights } from './mission/Sights.ts';
import type { Pack } from './Pack.ts';

/** The Mission at sunset: bay windows over lit shops, walls painted from the roof to the pavement, paper flags across the street. */
export const MISSION: Pack = {
  houses: HOUSES,
  fronts: FRONTS,
  shops: SHOPS,
  lots: LOTS,
  mids: MIDS,
  theme: {
    styles: Object.keys(FRONTS), houses: Object.keys(HOUSES), whole: 0.84, shops: Object.keys(SHOPS), lots: Object.keys(LOTS),
    roofs: ['roof-chimney', 'roof-antenna'], open: 0.16, gaps: 0.04,
  },
  backdrop: { mid: [...Object.keys(MIDS), 'sf-mint', 'sf-twins', 'sf-clay'], midProps: [], midFloors: [0, 2], far: ['sf-row', 'sf-church', 'sf-rise'], farFloors: [0, 2], farStrip: null, midStrip: 'hill-houses', sky: 'sky-towers' },
  card,
  draw: (atlas) => {
    drawSights(atlas);
    drawFolk(atlas);
    drawPaper(atlas);
  },
};

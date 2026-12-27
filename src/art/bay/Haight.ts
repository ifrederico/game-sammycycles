import type { Pack } from './Pack.ts';
import { drawFolk } from './haight/Folk.ts';
import { CORNERS } from './haight/Corners.ts';
import { LADIES } from './haight/Ladies.ts';
import { NEIGHBORS } from './haight/Neighbors.ts';
import { MURALS } from './haight/Murals.ts';
import { FRONTS, SHOPS } from './haight/Shops.ts';
import { MIDS, drawSights } from './haight/Sights.ts';
import { drawTrees } from './haight/Trees.ts';
import { VIEWPOINTS, card } from './haight/Views.ts';

const HOUSES = { ...LADIES, ...NEIGHBORS, ...CORNERS };

/** Haight-Ashbury: painted ladies shoulder to shoulder, and a shop full of colours under every other one. */
export const HAIGHT: Pack = {
  houses: HOUSES,
  fronts: FRONTS,
  shops: SHOPS,
  lots: { ...MURALS, ...VIEWPOINTS },
  mids: MIDS,
  theme: {
    houses: Object.keys(HOUSES), turns: true,
    styles: Object.keys(FRONTS), shops: Object.keys(SHOPS),
    // Every opening has its place: there is one of each mural, and none of them is ever in the picture with another. The seven sisters need a whole block to themselves.
    lots: [], open: 0, gaps: 0.04,
    at: [['ha-bouquet', 56], ['ha-climb', 226], ['ha-row', 300], ['ha-whale', 376], ['ha-climb', 456], ['ha-sun', 540], ['ha-mushrooms', 630], ['ha-row', 720], ['ha-climb', 800]],
    roofs: [],
  },
  backdrop: { mid: Object.keys(MIDS), midProps: [], midFloors: [1, 3], far: ['sf-row', 'sf-pair', 'sf-church'], farFloors: [0, 2], farStrip: null, midStrip: 'hill-houses', sky: 'sky-hills' },
  card,
  draw: (atlas) => {
    drawFolk(atlas);
    drawSights(atlas);
    drawTrees(atlas);
  },
};

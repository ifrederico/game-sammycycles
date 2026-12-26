import { lamp, rail, scope, walkway } from './goldengate/deck.ts';
import { card } from './goldengate/card.ts';
import { bank, fogSea, wisp } from './goldengate/fog.ts';
import { freighter, masts, paraglider, pelican, whale } from './goldengate/sea.ts';
import { cape, farTops, fort, headland, skyStrip } from './goldengate/shores.ts';
import { TOWER, tower, towerPier } from './goldengate/tower.ts';
import type { Atlas } from '../Atlas.ts';
import type { Pack } from './Pack.ts';

/** Banks of cloud: width, height, seed. */
const BANKS = [[230, 58, 5], [180, 46, 9], [270, 70, 23], [150, 36, 31]] as const;

export const drawGoldenGate = (atlas: Atlas): void => {
  atlas.add('gg-tower', tower(), TOWER.w >> 1, TOWER.deck);
  atlas.add('gg-tower-pier', towerPier());
  BANKS.forEach(([w, h, seed], i) => atlas.add(`gg-bank-${i}`, bank(w, h, seed)));
  atlas.add('gg-fogsea', fogSea(512, 40), 0);
  [1, 4].forEach((seed, i) => atlas.add(`gg-wisp-${i}`, wisp(150, 18, seed)));
  atlas.add('gg-sky', skyStrip(), 0);
  atlas.add('gg-fort', fort());
  atlas.add('gg-headland', headland());
  atlas.add('gg-cape', cape());
  atlas.add('gg-tops', farTops());
  atlas.add('gg-freighter', freighter());
  atlas.add('gg-masts', masts());
  for (let f = 0; f < 4; f++) atlas.add(`gg-whale-${f}`, whale(f));
  for (let f = 0; f < 3; f++) atlas.add(`gg-pelican-${f}`, pelican(f), 14, 10);
  for (let i = 0; i < 2; i++) atlas.add(`gg-glider-${i}`, paraglider(i), 22, 21);
  atlas.add('gg-rail', rail(), 0);
  atlas.add('gg-walk', walkway(), 0);
  atlas.add('gg-lamp', lamp(), 24);
  atlas.add('gg-scope', scope());
};

export const GOLDEN_GATE: Pack = {
  backdrop: { mid: [], midProps: [], midFloors: [0, 0], far: [], farFloors: [0, 0], farStrip: null, sky: 'gg-sky' },
  card,
  draw: drawGoldenGate,
};

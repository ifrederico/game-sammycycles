import type { View } from './View.ts';
import { PAPER, type Place } from './Place.ts';

/** What eucalyptus trees drop all year: grey-green leaves and curls of bark. */
const BARK = [0x8fa67c, 0xa9b48a, 0xb89a7c] as const;

/** Pixel of the middle layer where the drum circle sits, or NaN. `Park` finds the slope for it. */
export const DRUMS = { x: NaN };

/** Where a flock of green parrots crosses the lawns, in metres. */
const FLOCK = [['parrots', 268], ['parrots', 742]] as const;

const listen = (v: View): void => {
  if (v.X(DRUMS.x) > -300 && v.X(DRUMS.x) < v.width + 300) v.hear('drummer', DRUMS.x, 0, 1);
  v.sights(FLOCK, 420, (name, x) => {
    // They come from the front and are gone before one has counted them.
    const at = x + Math.round((v.at(v.into) - x) * -0.5);
    v.hear(name, at, 6, x);
    for (let i = 0; i < (v.calm ? 2 : 5); i++) v.put(v.frame('parrot-fly', 4, 11, i * 3), at + i * 19 - (i % 2) * 6, 128 + ((i * 7) % 5) * 5 + Math.round(Math.sin(v.time * 3 + i) * 2));
  });
};

/** Golden Gate Park from the ocean to the city: a windmill, bison, a lake, a tea garden, and at the end the glasshouse. */
export const PARK: Place = {
  dressing: {
    lamp: 'lamp-park', lampEvery: 23, trees: ['pk-cypress-0', 'pk-cypress-1', 'pk-cypress-2', 'pk-cypress-1', 'pk-gum-0', 'pk-gum-1', 'pk-gum-0', 'pk-redwood', 'pk-fern-0'], treeChance: 0.46,
    props: [['park-bench', 5], ['bush-0', 3], ['bush-2', 2], ['pk-fern-1', 5], ['pk-lilies', 5], ['flowers-1', 3], ['pk-map', 1.6], ['pk-drinking', 1.4], ['pk-raccoon', 1.2], ['couple', 1.6], ['yoga', 1.6]],
    propChance: 0.62, people: [['jogger-0', 2], ['jogger-1', 2], ['jogger-2', 2], ['rider-0', 2], ['rider-1', 2], ['rider-2', 2], ['ped-2', 3], ['ped-5', 3], ['ped-1', 3], ['ped-3', 3], ['ped-6', 2]], crowd: 0.34,
    parked: [], parkedChance: 0,
    critters: [['squirrel', 6], ['pigeon', 1], ['dog', 1], ['butterfly', 3]],
    overhead: 'none',
    drift: 1.2, driftColors: [0xa9c990, 0xcbd6a4, 0xf2b8c6], street: 'FERN LANE', deck: [0xb56b5c, 0x9a5850],
  },
  hour: {
    name: 'LATE MORNING',
    sky: [0x4c9bc9, 0x74b6d6, 0xa0cfdc, 0xd2e3d3, 0xf7eac4],
    light: [1.06, 1.03, 0.95], lift: [0.012, 0.012, 0.018], haze: 0xc2dcd0, fog: [0.2, 0.07, 0.03, 0],
    sun: [0.64, 0.2, 12, 0.45], sunColor: 0xfffdec, halo: 0xfff6d4, moon: [0.2, 0.2, 8, 0], stars: 0,
    windows: 0.03, neon: 0.35, lamps: 0, water: 0x4a84a6, glint: 0xffffff, sparkle: 0.6,
    cloud: [1.03, 1.02, 1.0], clouds: 0.55, hero: [1.06, 1.04, 0.99], rim: [0.03, 0.03, 0.02], night: 0, ground: [60, 22, 10],
  },
  line: 0x4f9a55, arrival: 'LATE MORNING',
  weather: { clear: 7, fog: 2, shower: 1 },
  cars: ['ride-woody', 'ride-bug-c', 'ride-camper'],
  scenery: { mid: listen },
  strewn: { leaves: 0.7, scraps: 0, leaf: BARK, scrap: PAPER },
};

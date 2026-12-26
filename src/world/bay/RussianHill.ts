import { PEOPLE, type Place } from './Place.ts';
import { PPM, type View } from './View.ts';

/**
 * Metres into the place. A ride that begins here begins 200 metres into it, and so does the picture behind the menu:
 * what everybody should see stands between 200 and 350.
 */
const CARS: readonly (readonly [name: string, metres: number])[] = [['cable-car-left', 262], ['cable-car', 545], ['cable-car-left', 818]];
const STOPS: readonly (readonly [name: string, metres: number])[] = [['cable-sign', 226], ['cable-sign', 512], ['cable-sign', 790]];
/** A cable car does a fifth of the speed Sammy does. */
const CAR_PACE = 0.2;

const FLOCK = [[0, 0], [-15, 8], [-13, -8], [-30, 15], [-29, 0], [-44, 7], [-47, -9]] as const;

const cableCars = (v: View): void => {
  // Before the bridge the rails turn into a side street. No car stands where there are none any more: they reach a little beyond their place.
  const rails = v.leg.plan - v.leg.x0 - 28;
  v.sights(CARS, 900, (name, x, metres) => {
    if (metres > rails) return;
    const gone = (v.into - metres) * CAR_PACE * PPM;
    v.vehicle(name, x + (name === 'cable-car' ? gone : -gone), false);
  });
};

/** Wild parrots, screeching their way across to the next garden. */
const parrots = (v: View): void => {
  v.sights([['parrot-fly', 352]], 700, (name, x) => {
    // Faster than Sammy: they come in over his shoulder and leave the picture in front of him.
    const across = (v.rider * PPM * v.layer.parallax - x) * 1.45;
    v.hear('parrots', x + across, 0, 5);
    // Always in the upper part of the picture, over everything that counts, and pale like the houses.
    const up = v.row - v.r.viewH * 0.24;
    v.b.pen().fog(v.fog + 0.1);
    FLOCK.forEach(([dx, dy], i) => {
      if (v.calm && i > 2) return;
      v.put(v.frame(name, 4, 10, i * 3), x + across + dx + 90, up + dy + Math.round(3 * Math.sin(v.time * 2.2 + i * 1.7)));
    });
  });
};

/** Russian Hill: cable cars, steep streets, bay windows, and the bay at the end of every block. */
export const RUSSIAN_HILL: Place = {
  dressing: {
    // No street trees: they would stand in front of the views down to the bay. The gardens are green enough.
    lamp: 'lamp-bishop', lampEvery: 31, trees: [], treeChance: 0,
    props: [['hydrant-white', 2], ['cafe-table-0', 2], ['cafe-table-1', 2], ['planter-0', 4], ['planter-1', 4], ['bench', 2], ['mailbox', 1]],
    propChance: 0.4, people: [...PEOPLE, ['ped-5', 3], ['jogger-0', 1]], crowd: 0.3,
    parked: [['car-hatch-0', 2], ['car-vintage-0', 2], ['car-sf-0', 2], ['car-sf-2', 1], ['bike-parked', 1]], parkedChance: 0.16,
    critters: [['pigeon', 4], ['cat', 2], ['dog', 1]],
    overhead: 'none',
    drift: 0, driftColors: [0xa9c990], street: 'HYDE ST', deck: [0xb56b5c, 0x9a5850],
  },
  hour: {
    name: 'EARLY MORNING',
    sky: [0x7fa2c8, 0xa9b4cc, 0xdcb9b4, 0xf6bc92, 0xfde0b2],
    light: [1.06, 0.97, 0.9], lift: [0.018, 0.01, 0.018], haze: 0xf6cba8, fog: [0.44, 0.34, 0.2, 0.045],
    sun: [0.74, 0.8, 15, 0.8], sunColor: 0xfff1cf, halo: 0xffd9a0, moon: [0.2, 0.2, 8, 0], stars: 0,
    windows: 0.14, neon: 0.4, lamps: 0.22, water: 0x5c7196, glint: 0xffe7bd, sparkle: 0.7,
    cloud: [1.0, 0.88, 0.82], clouds: 0.7, hero: [1.04, 0.99, 0.95], rim: [0.05, 0.03, 0], night: 0.05, ground: [56, 18, 8],
  },
  line: 0xe2734e, arrival: 'EARLY MORNING',
  weather: { clear: 7, fog: 3 },
  strewn: { leaves: 0.3, scraps: 0, leaf: [0x8fae62, 0xb9b45a, 0xe58ab4], scrap: [0xd9d3cc] },
  cars: ['ride-mail', 'ride-bug', 'ride-convertible'],
  scenery: {
    // Nothing else stands around the stops of the cable car: their signs are small.
    plots: (v) => v.sights(STOPS, 900, (_, x) => v.claim(x - 40, x + 40)),
    mid: (v) => {
      v.each(96, 100, (x) => v.put(v.here(x + 96) ? 'rh-slope' : 'rh-shore', x, -84));
      v.sights([['rh-tower', 300]], 200, (name, x) => v.put(name, x, 0));
    },
    street: (v) => {
      v.sights(STOPS, 60, (name, x) => v.stand(name, x, 14));
      parrots(v);
    },
    road: cableCars,
  },
};

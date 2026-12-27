import { GREEN, PEOPLE, type Place, type Scenery } from './Place.ts';
import { LAP, PPM, type View } from './View.ts';

/** Where the eucalyptus stands on the hill, in pixels of the strip `hill-houses`: just behind its crests, so that only the crowns show. */
const HILL = 512;
const GROVE = [[30, 12], [52, 6], [216, 74], [248, 70], [270, 40], [344, 24], [462, 34]] as const;

/** Drifts of soap bubbles, metres into the place. */
const BUBBLES = [['ha-bubble', 70], ['ha-bubble', 390], ['ha-bubble', 640]] as const;

/** Sights that need a certain piece of street: the metres between which they look for the lowest place where nothing else happens. On a crest their heads would be out of the picture. */
type Reach = readonly [from: number, to: number];
const LEGS: Reach = [104, 206];
const FLAGS: Reach = [250, 346];
const MORE_FLAGS: Reach = [480, 576];
const LEGS_W = 84;
const SPAN = 150;

/** Whether a piece of street is whole, level enough, and not wanted by a loop, a roof or a jump. */
const free = (v: View, x: number, w: number, drop: number): boolean => {
  const [from, to] = [(x - w / 2) / PPM - 1, (x + w / 2) / PPM + 1];
  if (Math.abs(v.road(x - w / 2) - v.road(x + w / 2)) > drop) return false;
  for (const f of v.track.features) if (f.x1 > from && f.x0 < to && (f.kind === 'gap' || f.kind === 'loop' || f.kind === 'roof' || f.kind === 'awning' || f.kind === 'scaffold')) return false;
  return true;
};

const LAMPS = 27;
/** Metres to the next street lamp, which would stand right in front of it. */
const lamp = (x: number): number => Math.abs(x / PPM - Math.round(x / PPM / LAMPS) * LAMPS);

/** Calls `fn` for the place that a sight has found, if it is in the picture. In a ride that never ends it comes again with every lap. */
const settle = (v: View, [from, to]: Reach, w: number, drop: number, fn: (x: number) => void, ahead = w): void => {
  const lap = Number.isFinite(v.leg.plan) ? 0 : Math.max(0, Math.floor((v.into - from + LAP / 2) / LAP)) * LAP;
  const far = v.at(from + lap);
  // Not before the road is there, or it would change its mind later.
  if (far < v.left - 1500 || far > v.left + v.width + 1500 || v.leg.x0 + to + lap + 8 > v.track.ground.x1) return;
  const best = v.once(`${v.leg.x0}:${from + lap}`, () => {
    let spot = -1;
    let low = -Infinity;
    for (let m = from; m <= to; m += 3) {
      const x = v.at(m + lap);
      if (v.road(x) <= low || !v.here(x) || lamp(x) < 4.5 || !free(v, x, w, drop)) continue;
      spot = x;
      low = v.road(x);
    }
    return spot;
  });
  if (best >= 0 && best > v.left - w && best < v.left + v.width + ahead) fn(best);
};

/** The sock shop goes in front of whatever the street has put there. */
const sockHouse = (v: View): void => settle(v, LEGS, LEGS_W, 26, (mid) => {
  const x = v.X(mid);
  let foot = Infinity;
  for (let i = -LEGS_W / 2; i <= LEGS_W / 2; i += 7) foot = Math.min(foot, v.road(mid + i, 24));
  // Foundations, as under every other house.
  v.b.ink(0x255f6c);
  for (let i = 0; i < LEGS_W; i += 6) {
    const low = Math.max(v.road(mid - LEGS_W / 2 + i, 24), v.road(mid - LEGS_W / 2 + i + 6, 24));
    if (low > foot) v.b.rect(x - LEGS_W / 2 + i, foot, 6, low - foot + 2);
  }
  v.b.ink(0xffffff);
  v.b.sprite(v.s('ha-socks'), x, foot);
  v.b.sprite(v.s(v.calm ? 'ha-legs-0' : v.frame('ha-legs', 4, 4)), x, foot - 66);
  // Somebody waits outside until the shopping is done.
  v.stand(v.frame('ha-dog', 4, 7), mid + 34, 22);
  v.hear('dog', mid + 34, 6);
});

/** Pennants between two painted poles, and the sign that everybody here has over the bed. */
const flags = (v: View, x: number): void => {
  const [l, r] = [x - SPAN / 2, x + SPAN / 2];
  v.stand('ha-pole', l, 22);
  v.stand('ha-pole', r, 22);
  const [a, z] = [v.road(l, 22) - 107, v.road(r, 22) - 107];
  const y = (u: number): number => Math.round(a + (z - a) * u + Math.sin(u * Math.PI) * 13);
  v.b.ink(0x4a3a5c);
  for (let i = 0; i < SPAN; i += 3) v.b.rect(v.X(l + i), y((i + 1.5) / SPAN), 3, 1);
  v.b.ink(0xffffff);
  for (let k = 0; k < 12; k++) {
    if (k === 5 || k === 6) continue;
    const u = (k + 0.5) / 12;
    const sway = v.calm ? 0 : Math.round(Math.sin(v.time * 2 + k) * 0.8);
    v.b.sprite(v.s(`ha-flag-${k % 6}`), v.X(Math.round(l + u * SPAN)) + sway, y(u) + 1);
  }
  v.b.sprite(v.s('ha-peace'), v.X(x), y(0.5) + 1);
};

const bubbles = (v: View): void => {
  if (v.calm) return;
  v.sights(BUBBLES, 320, (name, x) => {
    for (let k = 0; k < 9; k++) {
      const t = (v.time * 0.09 + k * 0.391) % 1;
      const up = 70 + ((k * 37) % 50) + t * 46 + Math.sin(v.time * 1.1 + k * 2) * 5;
      // They burst at the end of their way: gone from one frame to the next.
      v.b.sprite(v.s(`${name}-${k % 3}`), v.X(Math.round(x - 130 + ((k * 83) % 120) + t * 150)), v.road(x) - Math.round(up));
    }
  });
};

const scenery: Scenery = {
  plots: (v) => settle(v, LEGS, LEGS_W, 26, (mid) => v.claim(mid - LEGS_W / 2, mid + LEGS_W / 2, true), 900),
  back: (v) => {
    for (let n = Math.floor((v.left - 80) / HILL); n * HILL < v.left + v.width + 80; n++) {
      GROVE.forEach(([at, up], i) => {
        const x = n * HILL + at;
        if (v.here(x - 60) && v.here(x + 60)) v.put(`ha-gum-${i % 2}`, x, up, i % 3 === 0);
      });
    }
  },
  street: (v) => {
    sockHouse(v);
    settle(v, FLAGS, SPAN, 30, (x) => flags(v, x));
    settle(v, MORE_FLAGS, SPAN, 30, (x) => flags(v, x));
    bubbles(v);
  },
};

export const HAIGHT: Place = {
  dressing: {
    lamp: 'lamp-golden', lampEvery: LAMPS, trees: ['tree-street-1', 'tree-plum', 'tree-berry'], treeChance: 0.24,
    props: [['ha-strummer', 3], ['ha-hula', 3], ['ha-dog', 1], ['planter-0', 2], ['planter-1', 2], ['bench', 1], ['bike-rack', 2]],
    propChance: 0.42, people: [['ped-ha-0', 5], ['ped-ha-1', 5], ...PEOPLE], crowd: 0.46,
    parked: [['ride-camper', 1], ['ride-camper-b', 1], ['ride-camper-c', 1], ['ride-bug', 1], ['ride-bug-b', 1], ['ride-bug-c', 1], ['car-vintage-1', 1]], parkedChance: 0.24,
    critters: [['pigeon', 5], ['dog', 1], ['cat', 1]],
    overhead: 'none',
    drift: 0.4, driftColors: [0xf2b8c6, 0xf6d98a], street: 'HAIGHT ST', deck: [0xb56b5c, 0x9a5850],
  },
  hour: {
    name: 'AFTERNOON',
    sky: [0x4492c8, 0x72b3d6, 0xa9d6dc, 0xeae5c4, 0xffdfa2],
    light: [1.07, 0.99, 0.88], lift: [0.014, 0.01, 0.022], haze: 0xe6dcc0, fog: [0.55, 0.42, 0.22, 0.04],
    sun: [0.58, 0.36, 13, 0.55], sunColor: 0xfff8dc, halo: 0xffeab8, moon: [0.2, 0.2, 8, 0], stars: 0,
    windows: 0.05, neon: 0.25, lamps: 0, water: 0x4d7f9c, glint: 0xfff2cf, sparkle: 0.6,
    cloud: [1.04, 1.0, 0.94], clouds: 0.6, hero: [1.06, 1.02, 0.96], rim: [0.04, 0.03, 0.01], night: 0, ground: [56, 18, 8],
  },
  line: 0xa0569c, arrival: 'AFTERNOON',
  weather: { clear: 7, overcast: 1, shower: 1, fog: 1 },
  cars: ['ride-camper', 'ride-bug', 'ride-woody'],
  scenery,
  strewn: { leaves: 0.5, scraps: 0.12, leaf: GREEN, scrap: [0xef709d, 0xf6be38, 0x68d3d5, 0xffffff] },
};

import { LANTERN_SIZES, RAILS, WET } from '../../art/bay/chinatown/Sights.ts';
import { mix } from '../../art/Bitmap.ts';
import { GREEN, PEOPLE, type Place } from './Place.ts';
import { LAP, PPM, type View } from './View.ts';

/**
 * Metres into the place. The parade dragon of `Moments` has the street to itself from 130 to 300, and in a ride that
 * never leaves Chinatown, which begins 200 metres into it, from 330 to 500.
 */
const PYRAMID = 350;
/** Where the pyramid stands in the strip `sky-night`. */
const SPIRE = 326;
const LIONS = 545;
const CABLE_CAR = 650;

/** Pixels from one string of lanterns across the street to the next. */
const STRINGS = 620;

/** Where the road is most level around some point, rather in a dip than on a hilltop, where the picture ends too soon, in pixels of the street. Looked up once per stretch, not sixty times a second. NaN as long as the road there is not built. */
const seats = new Map<string, number>();
const level = (v: View, want: number, wide: number, reach: number): number => {
  const g = v.track.ground;
  if ((want + (reach + wide) * PPM) / PPM > g.x1) return NaN;
  const key = `${v.seed}:${want}`;
  const known = seats.get(key);
  if (known !== undefined) return known;
  let best = want;
  let least = Infinity;
  for (let d = -reach; d <= reach; d += 1) {
    const x = want / PPM + d;
    let hi = -Infinity;
    let lo = Infinity;
    for (let k = -4; k <= 4; k++) {
      const y = g.y(x + (k / 8) * wide);
      hi = Math.max(hi, y);
      lo = Math.min(lo, y);
    }
    const taken = v.track.features.some((f) => (f.kind === 'loop' || f.kind === 'gap' || f.kind === 'roof') && f.x0 < x + wide && f.x1 > x - wide);
    const hump = Math.max(0, g.y(x) - (g.y(x - wide) + g.y(x + wide)) / 2);
    const cost = hi - lo + hump * 2 + Math.abs(d) * 0.02 + (taken ? 50 : 0);
    if (cost < least) [least, best] = [cost, Math.round(x * PPM)];
  }
  if (seats.size > 24) seats.clear();
  seats.set(key, best);
  return best;
};

/**
 * The gate stands in the deepest part of the dip, at the end of a street that runs away behind it. It is the border to the Mission:
 * see `src/world/Border.ts`. Nothing stands behind its roof but the sky.
 */
export const drawGate = (v: View, x: number): void => {
  const street = v.s('bd-alley');
  const half = street.w / 2;
  const px = v.X(x);
  if (px < -half - 20 || px > v.width + half + 20) return;
  const { b, r, air } = v;
  // Only as high as the light of the paving needs: the pavement rises to both sides and hides the feet of everything else.
  const top = v.road(x, 24) - 3;
  b.pen().fog(v.fog + 0.05).outdoors().sprite(street, px, top);
  r.lights.sprite(street, px, top);
  // The paving runs on to the pavement.
  b.pen().fog(v.fog);
  for (let i = -20; i < 20; i += 4) {
    const low = v.road(x + i + 2, 22) + 1;
    b.ink(mix(WET.stone, WET.warm, 0.5 * (1 - Math.abs(i + 2) / 22))).rect(px + i, top, 4, low - top);
  }
  b.ink(WET.rail);
  for (const i of RAILS) b.rect(px + i, top, 1, v.road(x + i, 22) + 1 - top);
  b.pen().fog(v.fog * 0.6);
  const s = v.s('ct-gate');
  b.sprite(s, px, top);
  r.lights.sprite(s, px, top);
  r.lights.round(px, top - 26, 40, 0xff7a48, 0.3 * air.lamps);
  r.lights.round(px, top + 10, 44, 0xffb070, 0.5 * air.lamps);
  b.pen().fog(v.fog * 0.6).figure();
  b.sprite(v.s('ct-guardian'), px - 39, top - 6);
  b.sprite(v.s('ct-guardian'), px + 40, top - 6, true);
  b.pen().fog(v.fog);
};

/** New year: a lion on a red stage, high enough to be seen over everybody's head, its drummer, and red paper up to the ankles. */
const lionDance = (v: View, x: number): void => {
  const half = 88;
  const px = v.X(x);
  if (px < -half - 30 || px > v.width + half + 30) return;
  const { b, r, air } = v;
  let top = Infinity;
  let foot = -Infinity;
  for (let k = -4; k <= 4; k++) {
    const y = v.road(x + (k * half) / 4, 24);
    top = Math.min(top, y);
    foot = Math.max(foot, y);
  }
  top -= 22;
  v.hear('drummer', x - 62, 0, 3);
  b.pen().fog(v.fog).ink(0x8c2c3c).rect(px - half, top, half * 2, foot - top + 4);
  // A dark curtain between two posts keeps the shop signs out of the picture.
  b.ink(0x33305e).rect(px - half + 6, top - 70, half * 2 - 12, 70);
  b.ink(0x2a274f);
  for (let i = -half + 14; i < half - 8; i += 12) b.rect(px + i, top - 66, 4, 66);
  b.ink(0xb98a45).rect(px - half + 4, top - 73, half * 2 - 8, 1);
  b.ink(0xe0b34a).rect(px - half + 4, top - 72, half * 2 - 8, 3);
  for (const i of [-half + 3, half - 6]) {
    b.ink(0xd23f38).rect(px + i, top - 76, 4, 76);
    b.ink(0xf0c968).rect(px + i - 1, top - 78, 6, 3);
  }
  b.ink(0x6a2338);
  for (let i = -half + 8; i < half; i += 16) b.rect(px + i, top + 8, 2, foot - top - 4);
  b.ink(0xe0b34a).rect(px - half - 2, top, half * 2 + 4, 3);
  b.ink(0xb98a45).rect(px - half - 2, top + 3, half * 2 + 4, 1);
  b.ink(0xd23f38).rect(px - half, top + 4, half * 2, 4);
  b.pen().fog(v.fog * 0.6);
  for (let k = -3; k <= 3; k++) b.sprite(v.s('ct-confetti'), px + k * 24, top + 3);
  for (let k = -5; k <= 5; k++) v.stand('ct-confetti', x + k * 21, 21);
  r.lights.round(px, top - 30, 104, 0xffc890, 0.42 * air.lamps);
  b.pen().fog(v.fog * 0.6);
  for (const i of [-half + 5, half - 4]) b.sprite(v.s('ct-lantern-red-2'), px + i, top - 74);
  b.pen().fog(v.fog * 0.5).figure();
  b.sprite(v.s(`ct-drummer-${Math.floor(v.time * 5) & 1}`), px - 62, top + 1);
  // It rears up on every fourth beat.
  const beat = (v.time * 1.25) % 4;
  const leap = beat > 3 ? Math.sin((beat - 3) * Math.PI) * 10 : 0;
  b.sprite(v.s(v.frame('ct-lion', 4, 5)), px + 4 + Math.round(Math.sin(v.time * 1.1) * 5), top + 1 - Math.round(leap));
  b.pen().fog(v.fog * 0.5).sprite(v.s(v.calm ? 'ct-crackers-0' : v.frame('ct-crackers', 2, 8)), px + 62, top + 1);
  b.pen().fog(v.fog);
};

/** Strings of lanterns from the houses over the road to the other side: they come towards the eye and grow on the way. */
const strings = (v: View, gateAt: number): void => {
  const { b, r, air, track } = v;
  const cx = v.width / 2;
  v.each(STRINGS, 200, (x, h, k) => {
    if (Math.abs(x - gateAt) < 260) return;
    if (track.features.some((f) => (f.kind === 'loop' || f.kind === 'roof' || f.kind === 'cable') && x / PPM > f.x0 - 12 && x / PPM < f.x1 + 12)) return;
    b.pen().fog(v.fog);
    v.stand('ct-pole', x, 24);
    const eye = v.road(x, 46);
    const px = v.X(x) - cx;
    const breeze = Math.sin(v.time * 0.9 + k * 1.7) * 2;
    // Depth 0 is the pole, 1 the other side of the street, behind the one who looks.
    const at = (d: number): [number, number] => {
      const near = 1 / (1 - 0.5 * d);
      return [cx + (px + d * 90 - 40) * near + breeze * Math.sin(d * Math.PI) * 1.5, eye - 76 * near + Math.sin(d * Math.PI) * 17];
    };
    b.pen().fog(v.fog * 0.6).ink(0x1d2040);
    let [ax, ay] = at(0);
    for (let i = 1; i <= 14; i++) {
      const [zx, zy] = at(i / 14);
      b.line(ax, ay, zx, zy, 1);
      [ax, ay] = [zx, zy];
    }
    for (let i = 0; i < LANTERN_SIZES.length; i++) {
      const [lx, ly] = at(0.1 + i * 0.19);
      const gold = (i + h) % 3 === 0;
      const size = LANTERN_SIZES[i]!;
      const X = Math.round(lx + Math.sin(v.time * 1.6 + i * 1.1 + k) * 0.8);
      const Y = Math.round(ly);
      if (Y < -30) continue;
      r.lights.round(X, Y + size / 2, 26 + size * 2, gold ? 0xffa840 : 0xff4a38, 0.42 * air.lamps);
      b.pen().sprite(v.s(`ct-lantern-${gold ? 'gold' : 'red'}-${i}`), X, Y);
    }
  });
  b.pen().fog(v.fog);
};

/** Chinatown: pagoda roofs outlined with light, lanterns over a wet street, the gate, a lion, and the pyramid behind it all. */
export const CHINATOWN: Place = {
  dressing: {
    lamp: 'lamp-dragon', lampEvery: 28, trees: [], treeChance: 0,
    props: [['ct-kumquat', 4], ['ct-parasols', 4], ['ct-steamers', 3], ['ct-booth', 3], ['market-stall-0', 2], ['market-stall-2', 2], ['chess', 1], ['cable-sign', 1]],
    propChance: 0.62, people: PEOPLE, crowd: 0.7,
    parked: [['scooter', 3], ['van-2', 1], ['car-sf-0', 1.5], ['car-sf-1', 1], ['car-sf-2', 1], ['car-vintage-1', 1]], parkedChance: 0.1,
    critters: [['pigeon', 4], ['cat', 3]],
    front: { what: 'fg-lanterns', every: 130 }, overhead: 'lanterns',
    drift: 0, driftColors: [0xf04444], street: 'GRANT AV', deck: [0xb56b5c, 0x9a5850],
  },
  hour: {
    name: 'NIGHT',
    sky: [0x0f1533, 0x191f4b, 0x2d2a62, 0x553273, 0x8a4379],
    light: [0.43, 0.4, 0.66], lift: [0.04, 0.02, 0.07], haze: 0x4a2f6e, fog: [0.3, 0.28, 0.2, 0.02],
    sun: [0.6, 1.4, 0, 0], sunColor: 0xffdf94, halo: 0xff9f62, moon: [0.82, 0.2, 8, 0.5], stars: 0.25,
    windows: 0.62, neon: 1, lamps: 1, water: 0x1a2148, glint: 0xf6be38, sparkle: 0.8,
    cloud: [0.42, 0.32, 0.6], clouds: 0.4, hero: [0.88, 0.82, 1.0], rim: [0.1, 0.02, 0.12], night: 1, ground: [56, 18, 8],
  },
  line: 0xe03c44, arrival: 'NIGHT',
  weather: { rain: 5, clear: 5 },
  strewn: { leaves: 0, scraps: 0.36, leaf: GREEN, scrap: [0xf04444, 0xf04444, 0xd83a4a, 0xf6be38] },
  cars: ['ride-taxi-sf', 'ride-mail', 'ride-bug'],
  scenery: {
    plots(v) {
      // Claimed long before it is seen: animals look for a free place 125 metres ahead, and fill the pavement there.
      // In two halves: a lamp only makes way in the middle of a plot, and these two are wide.
      for (const [name, metres, half, reach] of [['lions', LIONS, 92, 24]] as const) {
        v.sights([[name, metres]], 2200, (_, x) => {
          const at = level(v, x, 14, reach);
          v.claim(at - half, at);
          v.claim(at, at + half);
        });
      }
    },
    sky(v) {
      // The skyline has a small pyramid. Once per visit the great one stands in its place, so there are never two.
      const { w } = v.s('sky-night');
      v.sights([['ct-pyramid', PYRAMID]], w, (name, x) => {
        v.b.pen().fog(v.fog * 0.5);
        v.put(name, Math.round((x - SPIRE) / w) * w + SPIRE);
        v.b.pen().fog(v.fog);
      });
    },
    street(v) {
      strings(v, v.leg.x0 > 0 ? v.leg.x0 * PPM : -Infinity);
      v.sights([['lions', LIONS]], 500, (_, x) => {
        const at = level(v, x, 14, 24);
        if (at > -Infinity) lionDance(v, at);
      });
    },
    road(v) {
      // It climbs at its own pace, a little slower than anybody who lets go of the brakes.
      const lap = Number.isFinite(v.leg.plan) ? 0 : Math.max(0, Math.floor(v.into / LAP)) * LAP;
      const ahead = v.into - lap - CABLE_CAR;
      if (ahead < -120 || ahead > 70) return;
      const x = v.at(lap + CABLE_CAR + ahead * 0.45);
      const k = v.air.lamps;
      for (const i of [-34, 0, 34]) v.r.lights.round(v.X(x + i), v.road(x + i, 48), 44, 0xffd49a, 0.62 * k);
      v.r.lights.cone(v.X(x + 52), v.road(x + 52, 38), 70, 24 + v.slope(x) * -70, 4, 24, 0xffe2b0, 0.6 * k, true);
      v.vehicle('cable-car', x);
    },
  },
};

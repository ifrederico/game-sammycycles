import { GATE } from '../../art/bay/border/Seam.ts';
import { CLIMB, FLAGS, PITCH } from '../../art/bay/mission/Paper.ts';
import { clamp, smoothstep } from '../../utils/Math.ts';
import { behindGate } from '../Buildings.ts';
import { CHINATOWN } from '../Stages.ts';
import { drawVehicle } from '../Vehicle.ts';
import { GREEN, PEOPLE, type Place } from './Place.ts';
import { LAP, PPM, type View } from './View.ts';

/** Row of the wall behind the pavement, over the road. */
const WALL = 24;
/** Metres into the place where the big things stand, give or take what the hills allow. */
const CHURCH = 205;
const PARK = 470;

// ------------------------------------------------------------------------------------------- finding room

/** Nothing big may stand behind a loop or a hole: the way has to stay readable there. */
const clear = (v: View, x0: number, x1: number): boolean => {
  const a = x0 / PPM;
  const z = x1 / PPM;
  for (const f of v.track.features) {
    if (f.x1 < a - 2 || f.x0 > z + 2) continue;
    if (f.kind === 'loop' || f.kind === 'roof' || f.kind === 'awning' || f.kind === 'scaffold' || f.kind === 'gap') return false;
  }
  return true;
};

const found = new WeakMap<object, Map<number, number>>();
/** The most level spot of a given width near a pixel of the street. Looked for once, as soon as the road there is built. */
const level = (v: View, x: number, w: number): number => {
  let known = found.get(v.leg);
  if (!known) found.set(v.leg, (known = new Map()));
  const old = known.get(x);
  if (old !== undefined) return old;
  const g = v.track.ground;
  if ((x + w / 2) / PPM + 50 > g.x1) return NaN;
  let best = NaN;
  let least = Infinity;
  for (let k = 0; k <= 16; k++) {
    const at = x + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 5 * PPM;
    if (!clear(v, at - w / 2, at + w / 2)) continue;
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i <= 8; i++) {
      const y = g.y((at + w * (i / 8 - 0.5)) / PPM);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    // Not on a hilltop either, where the sky ends right over the roofs.
    const crest = g.y(at / PPM) - (g.y(at / PPM - 24) + g.y(at / PPM + 24)) / 2;
    const cost = hi - lo + k * 0.12 + Math.max(0, crest) * 0.7;
    if (cost < least) [best, least] = [at, cost];
  }
  known.set(x, best);
  return best;
};

// ------------------------------------------------------------------------------------------- the sights

/** A building of its own, on a foundation that follows the hill. */
const build = (v: View, name: string, x: number): void => {
  const s = v.s(name);
  const px = v.X(x);
  if (px - s.ax > v.width || px + s.w < 0) return;
  let top = Infinity;
  let foot = -Infinity;
  for (let i = 0; i <= 6; i++) {
    const y = v.road(x - s.ax + (s.w * i) / 6, WALL);
    top = Math.min(top, y);
    foot = Math.max(foot, y);
  }
  const { b } = v;
  b.pen().fog(v.fog).seed(11).outdoors();
  b.sprite(s, px, top);
  if (foot > top) {
    b.ink(0xb89098).rect(px - s.ax, top, s.w, foot - top + 8);
    b.ink(0x8a687c);
    for (let y = top + 7; y < foot + 8; y += 7) b.rect(px - s.ax, y, s.w, 1);
    b.ink(0xe8c8b8).rect(px - s.ax, top, s.w, 1);
    b.ink(0xffffff);
  }
  v.r.lights.sprite(s, px, top);
};

/** Three mariachi, high enough over the pavement that nobody stands in front of them. They play along with the song. */
const band = (v: View, x: number, lift: number, id: number): void => {
  v.b.pen().fog(v.fog * 0.5).outdoors();
  v.b.sprite(v.s(v.frame('mi-mariachi', 4, 6)), v.X(x), v.road(x, lift));
  v.hear('guitarist', x, 0, id);
};

const HILL = 400;
const COLUMN = 8;
/** Height of the grass over the pavement, `u` 0..1 along the park. */
const slope = (u: number): number => Math.round(10 + 90 * smoothstep(0.02, 0.62, u) - 88 * smoothstep(0.76, 1, u));

/** Over the trees of the park stand the towers of downtown. They belong to a layer further back, and pass more slowly than the hill. */
const towers = (v: View): void => {
  const endless = !Number.isFinite(v.leg.plan);
  const lap = endless ? Math.max(0, Math.round((v.into - PARK) / LAP)) * LAP : 0;
  const mid = level(v, Math.round((v.leg.x0 + PARK + lap) * PPM), HILL);
  if (Number.isNaN(mid)) return;
  const { street } = v.r.layers;
  const crest = mid + HILL * 0.12;
  const px = street.X(crest);
  if (px < -400 || px > v.width + 400) return;
  const foot = street.Y(Math.round(v.track.ground.y(crest / PPM) * PPM) + WALL + 84);
  v.b.pen().fog(v.fog + 0.06).seed(5).outdoors();
  v.b.sprite(v.s('mi-downtown'), Math.round(px + (v.width * 0.5 - px) * 0.32) - 20, foot);
};

/** The park climbs up from the street, with palms, blankets and a band. */
const park = (v: View, mid: number): void => {
  const from = mid - HILL / 2;
  if (v.X(from) > v.width + 30 || v.X(from + HILL) < -30) return;
  const { b } = v;
  b.pen().fog(v.fog + 0.06).seed(5).outdoors();
  // A bank of trees, close enough to hide the houses behind the park.
  for (let i = 0; i <= 17; i++) {
    const x = from + (HILL * i) / 17;
    b.sprite(v.s('tree-small-0'), v.X(x), v.road(x, WALL) - slope(i / 17) + 5 + ((i * 5) % 4) * 3, i % 4 > 1);
  }
  b.pen().fog(v.fog).outdoors();
  const grass = v.s('mi-grass');
  for (let i = 0; i < HILL; i += COLUMN) {
    const h = slope((i + COLUMN / 2) / HILL);
    const x = from + i;
    const y = v.road(x + COLUMN / 2, WALL);
    b.part(grass, v.X(x), y - h, i % grass.w, 0, COLUMN, h + 5);
    b.ink(0xf0d8b8).rect(v.X(x), y - 4, COLUMN, 2);
    b.ink(0xb08a90).rect(v.X(x), y - 2, COLUMN, 8);
    b.ink(0xffffff);
  }
  const on = (name: string, u: number, up: number): void => {
    const x = from + HILL * u;
    b.sprite(v.s(name), v.X(x), v.road(x, WALL) - Math.round(slope(u) * up));
  };
  on('palm-1', 0.52, 0.86);
  on('palm-0', 0.72, 0.86);
  on('palm-1', 0.88, 0.7);
  on('mi-picnic-0', 0.24, 0.2);
  on('mi-picnic-1', 0.58, 0.55);
  on('mi-picnic-2', 0.76, 0.24);
  on('palm-0', 0.12, 0.4);
  band(v, from + HILL * 0.42, WALL + 42, 1);
};

// ------------------------------------------------------------------------------------------- paper flags

const COUNT = 11;
const SPAN = COUNT * PITCH;
const HUNG = 126;

/** Over the gate of Chinatown there is only the sky. */
const overGate = (v: View, a: number, z: number): boolean => v.track.legs.some((l) => l.stage === CHINATOWN && z > l.x0 * PPM + GATE - 132 && a < l.x0 * PPM + GATE + 132);

/** Papel picado from pole to pole, a slow wave running through it. */
const paper = (v: View, church: number, green: number): void => {
  const { b } = v;
  const before = (x: number, sight: number, w: number): boolean => x < sight + w / 2 && x + SPAN > sight - w / 2;
  const hung = (h: number, x: number): boolean => (h >>> 5) % 5 > 2 && !before(x, church, 300) && !before(x, green, HILL) && clear(v, x - 30, x + SPAN + 30);
  v.each(SPAN, SPAN + 20, (x, h) => {
    if (!hung(h, x) || !v.here(x + SPAN) || overGate(v, x, x + SPAN)) return;
    const y0 = v.road(x, WALL - 2) - HUNG;
    const y1 = v.road(x + SPAN, WALL - 2) - HUNG;
    b.pen().fog(v.fog).outdoors();
    b.sprite(v.s('mi-pole'), v.X(x), y0 + HUNG);
    b.sprite(v.s('mi-pole'), v.X(x + SPAN), y1 + HUNG);
    let y = y0;
    for (let i = 0; i < COUNT; i++) {
      const u = (i + 1) / COUNT;
      const next = Math.round(y0 + (y1 - y0) * u + 56 * u * (1 - u));
      const k = clamp(y - next, -CLIMB, CLIMB);
      const px = v.X(x + i * PITCH);
      b.sprite(v.s(`mi-cord-${k + CLIMB}`), px, y);
      const sway = Math.round(Math.sin(v.time * 1.7 - i * 0.55 + h) * 0.9);
      b.sprite(v.s(`mi-flag-${(i + (h >>> 9)) % FLAGS.length}-${sway + 1}`), px + PITCH / 2, y - Math.round(k / 2) + 1);
      y = next;
    }
  });
};

export const MISSION: Place = {
  dressing: {
    lamp: 'lamp-golden', lampEvery: 29, trees: ['palm-2', 'tree-street-1'], treeChance: 0.16,
    props: [['mi-mariachi', 2], ['mi-tamales', 2], ['mi-dominoes', 2], ['mi-fruit-cart', 2], ['mi-dog', 2], ['bench', 1.5], ['planter-1', 1.5], ['bike-rack', 1], ['cafe-table-0', 1]],
    propChance: 0.5, people: PEOPLE, crowd: 0.5,
    parked: [['car-vintage-0', 2], ['car-vintage-1', 2], ['car-sf-0', 1.5], ['car-sf-1', 1], ['car-sf-2', 1], ['scooter', 1.5], ['truck-icecream', 1]], parkedChance: 0.1,
    critters: [['pigeon', 6], ['dog', 1], ['cat', 1]],
    overhead: 'none',
    drift: 0, driftColors: [0xef709d], street: 'MISSION ST', deck: [0xb56b5c, 0x9a5850],
  },
  hour: {
    name: 'SUNSET',
    sky: [0x47508d, 0x85598f, 0xcf6379, 0xf28a5e, 0xffc873],
    light: [1.02, 0.82, 0.76], lift: [0.05, 0.012, 0.045], haze: 0xda8486, fog: [0.44, 0.4, 0.26, 0.05],
    sun: [0.6, 0.84, 24, 0.95], sunColor: 0xffdf94, halo: 0xff9f62, moon: [0.2, 0.2, 8, 0], stars: 0.1,
    windows: 0.4, neon: 0.8, lamps: 0.55, water: 0x4a4472, glint: 0xffc27a, sparkle: 1,
    cloud: [1.02, 0.66, 0.64], clouds: 0.8, hero: [1.05, 0.93, 0.88], rim: [0.14, 0.05, 0.02], night: 0.35, ground: [56, 18, 8],
  },
  line: 0xf0508c, arrival: 'SUNSET',
  weather: { clear: 8, wind: 1 },
  strewn: { leaves: 0.1, scraps: 0.3, leaf: GREEN, scrap: [0xef709d, 0xf6be38, 0x68d3d5, 0xa9c990] },
  cars: ['ride-lowrider', 'ride-convertible', 'ride-pickup'],
  scenery: {
    plots: (v) => {
      // Claimed long before it is seen: animals look for a free place 125 metres ahead, and fill the pavement there.
      // Lamps only make way in the middle of a plot: something wide needs more than one.
      v.sights([['church', CHURCH]], 2200, (_, x) => {
        const at = level(v, x, 290);
        v.claim(at - 150, at + 40, true);
        v.claim(at - 40, at + 150, true);
      });
      v.sights([['park', PARK]], 2200, (_, x) => {
        const at = level(v, x, HILL);
        v.claim(at - HILL / 2, at + HILL / 2, true);
        for (const side of [-120, 120]) v.claim(at + side - 60, at + side + 60);
      });
    },
    // A row of palms down the middle of the next street, taller than its houses.
    mid: (v) => {
      towers(v);
      v.b.pen().fog(v.fog);
      // The last of them stands where it never comes behind the gate of Chinatown: over that there is only the sky.
      v.each(74, 60, (x, h) => { if (h % 7 && !behindGate(v.track, 'mid', x - 20, x + 43)) v.put(`palm-${h % 2}`, x + (h % 23), 2 + (h % 13)); });
    },
    street: (v) => {
      let church = NaN;
      let green = NaN;
      v.sights([['church', CHURCH]], 1000, (_, x) => {
        church = level(v, x, 290);
        if (Number.isNaN(church)) return;
        build(v, 'mi-garden', church - 14);
        build(v, 'mi-church', church - 92);
        build(v, 'mi-basilica', church + 76);
      });
      v.sights([['park', PARK]], 1100, (_, x) => {
        green = level(v, x, HILL);
        if (!Number.isNaN(green)) park(v, green);
      });
      paper(v, church, green);
      v.sights([['mi-hydrant', 96], ['mi-hydrant', 340], ['mi-hydrant', 610]], 40, (name, x) => v.stand(name, x, 18));
    },
    // Low and slow behind the pavement, dancing on its springs.
    road: (v) => v.sights([['ride-lowrider', 130], ['ride-lowrider', 385], ['ride-lowrider', 690]], 700, (name, x0, metres) => {
      const x = x0 + (v.into - metres) * PPM * 0.4;
      const px = v.X(x);
      const there = v.firm(x);
      if (px < -60 || px > v.width + 60 || !there) return;
      const hop = v.calm ? 0 : Math.max(0, Math.sin(v.time * 5)) * 0.13;
      drawVehicle(v.r, v.atlas, name, px, v.road(x, 21) - Math.round(hop * 26), v.fog + 0.1, 0, Math.atan(v.slope(x)) + hop, Math.floor(v.time * 9) % 2, there);
    }),
  },
};

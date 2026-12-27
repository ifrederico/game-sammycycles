import { clamp, lerp, mod, smoothstep, span } from '../../utils/Math.ts';
import { noise01 } from '../../utils/Random.ts';
import { cableEnds } from '../Shore.ts';
import type { Track } from '../Track.ts';
import { piers, reflections, towers } from './Piers.ts';
import { GREEN, PAPER, type Bridge, type Place } from './Place.ts';
import { PPM, type View } from './View.ts';

const BRIDGE: Bridge = { towers: 5, tower: 'bb-tower', top: 14.8, sag: 8.6, side: 2.4, pylon: 9.4, cable: 0xb4bccc, hang: 1.5 };
/** Metres from shore to shore where the bridge never ends: the same as in `World`. */
const ENDLESS = 900;

/** Metres from the end of the cable that Sammy rides on to where it hangs well over everybody's head. */
const FOOT = 21;

// ---------------------------------------------------------------------------------------------- the cables

/** Heights where the cables are made fast, remembered as `World` does, because the road below is recycled first. */
const FOOTINGS = new WeakMap<Track, Map<number, number>>();

const deck = (v: View, x: number): number => {
  const g = v.track.ground;
  return g.y(clamp(x, g.x0, g.x1));
};
const smooth = (v: View, x: number): number => (deck(v, x - 9) + deck(v, x) + deck(v, x + 9)) / 3;

const footing = (v: View, x: number): number => {
  let known = FOOTINGS.get(v.track);
  if (!known) FOOTINGS.set(v.track, (known = new Map()));
  let y = known.get(x);
  if (y === undefined) {
    y = smooth(v, x);
    if (x + 9 <= v.track.ground.x1) known.set(x, y);
  }
  return y;
};

/** The shore of the bridge that `x` belongs to, and the metres to the other one. */
const shoreOf = (v: View, x: number): number => (Number.isFinite(v.leg.plan) ? v.leg.x0 : v.leg.x0 + Math.max(0, Math.floor((x - v.leg.x0) / ENDLESS)) * ENDLESS);
const across = (v: View): number => (Number.isFinite(v.leg.plan) ? v.leg.plan - v.leg.x0 : ENDLESS);

/** Height of the main cable over a metre of road, just as `World` hangs it. */
const cable = (v: View, x: number): number => {
  const x0 = shoreOf(v, x);
  const x1 = x0 + across(v);
  const n = BRIDGE.towers;
  const gap = (x1 - x0) / n;
  const i = Math.floor((x - x0) / gap - 0.5);
  const first = i < 0;
  const last = i + 1 >= n;
  const ends = cableEnds(v.track, v.track.legs.indexOf(v.leg), BRIDGE.pylon);
  const xa = first ? x0 - (ends.first ? -0.3 : 4) : x0 + gap * (i + 0.5);
  const xb = last ? ends.end ?? x1 + 4 : x0 + gap * (i + 1.5);
  const ya = footing(v, xa) + (first ? ends.first ?? 0.6 : BRIDGE.top);
  const yb = footing(v, xb) + (last ? ends.last ?? 0.6 : BRIDGE.top);
  const u = clamp((x - xa) / (xb - xa), 0, 1);
  return Math.max(lerp(ya, yb, u) - 4 * u * (1 - u) * (first || last ? BRIDGE.side : BRIDGE.sag), smooth(v, x) + 2.2);
};

// ---------------------------------------------------------------------------------------------- the light show

/** Pixels between two strings of lamps, and between two lamps on a string. */
const STRING = 9;
const LAMP = 5;
/** Height of a picture below the main cable. */
const HIGH = 120;
/** Seconds a picture stays, and how many of them it needs to melt into the next one. */
const SHOWN = 9;
const MELT = 3;

/** How bright a lamp is, 0..1: `x` and `y` in pixels of the world, `h` in the picture, whose upper edge at `HIGH` is the main cable, `t` in seconds. */
type Picture = (x: number, y: number, h: number, t: number) => number;

const PICTURES: readonly Picture[] = [
  // A curtain: lit from the cable down to a hem that swings. Nothing falls: single lamps on their way down look like snow.
  (x, _y, h, t) => {
    const below = HIGH - h;
    const hem = 58 + 26 * Math.sin(x * 0.021 - t * 0.7) + 12 * Math.sin(x * 0.047 + t * 0.45);
    return below < hem ? 0.34 + 0.6 * (below / hem) ** 2 : 0.1;
  },
  // A school of fish, all on their way along the bridge.
  (x, y, h, t) => {
    const row = Math.floor(h / 88);
    const s = x - t * (40 + 6 * (row & 1)) + row * 67;
    const n = Math.floor(s / 142);
    const k = noise01(n * 31 + row * 101 + 7);
    const dx = s - n * 142 - 80;
    const dy = h - row * 88 - 32 - k * 24 - 6 * Math.sin(t * 0.8 + k * 9);
    // Round in front, slim where the tail begins.
    const thick = 17 * Math.sqrt(Math.max(0, 1 - (dx / 44) ** 2)) * (dx < 0 ? 1 + dx / 80 : 1);
    if (Math.abs(dy) < thick) return dx > 22 && dx < 32 && dy > 1 && dy < 7 ? 0.1 : dy > thick * 0.3 ? 1 : 0.74;
    const tail = -36 - dx;
    if (tail > 0 && tail < 26 && Math.abs(dy - Math.sin(t * 4 + k * 9) * tail * 0.2) < 2 + tail * 0.62) return 0.74;
    // The water they swim in.
    return 0.12 + 0.12 * Math.sin(y * 0.09 + x * 0.013 + t * 0.7);
  },
  // One long wave above the other, bright along the crest and fading below it.
  (x, _y, h, t) => {
    const crest = 66 + 24 * Math.sin(x * 0.0165 - t * 1.05) + 8 * Math.sin(x * 0.037 - t * 1.6);
    const below = mod(crest - h, 104);
    return below < 8 ? 1 : 0.1 + 0.75 * Math.exp(-below / 26);
  },
  // Clouds.
  (x, y, _h, t) => {
    const n = Math.sin(x * 0.024 - t * 0.55 + 1.4 * Math.sin(y * 0.031 + t * 0.21)) + 0.7 * Math.sin(y * 0.052 + x * 0.009 + t * 0.32) + 0.5 * Math.sin(x * 0.051 - t * 0.9);
    return smoothstep(-0.3, 1.5, n) * 0.95;
  },
  // Rings, as if something fell into a pond here and there.
  (x, _y, h, t) => {
    let light = 0.05;
    const n = Math.floor(x / 190);
    const m = Math.floor(h / 120);
    for (let i = n - 1; i <= n + 1; i++) {
      for (let j = m - 1; j <= m + 1; j++) {
        const k = noise01(i * 17 + j * 57 + 3);
        const r = mod(t * 30 + k * 170, 170);
        const d = span(x - i * 190 - 95 - (j & 1) * 80, h - j * 120 - 30 - k * 50) - r;
        if (d < 5 && d > -60) light = Math.max(light, (d > -7 ? 1 : 0.5 * Math.exp(d / 18)) * (1 - (r / 170) ** 2));
      }
    }
    return light;
  },
];

/** The brightness of one lamp right now. Lamp by lamp one picture goes over into the next. */
const shine = (v: View, x: number, y: number, h: number): number => {
  const t = v.time;
  if (v.calm) return 0.42 + 0.12 * Math.sin(t * 0.5 + x * 0.012 + y * 0.02);
  const n = Math.floor(t / SHOWN);
  const now = PICTURES[n % PICTURES.length]!(x, y, h, t);
  const left = SHOWN - mod(t, SHOWN);
  if (left > MELT) return now;
  const own = noise01(Math.round(x / STRING) * 53 + Math.round(y / LAMP)) * 0.6;
  return lerp(now, PICTURES[(n + 1) % PICTURES.length]!(x, y, h, t), smoothstep(own, own + 0.4, 1 - left / MELT));
};

/** Six steps from a lamp that is as good as out to one that dazzles: colour and strength. */
const STEPS: readonly (readonly [ink: number, alpha: number])[] = [
  [0x86a6ea, 0.42], [0x96b6f6, 0.56], [0xb0ccff, 0.7], [0xcce0ff, 0.84], [0xe2eeff, 0.92], [0xfffaea, 1],
];
/** Every second string is warmer and holds back, so that one sees strings and not a field of dots. */
const WARM = 0xffcf9c;
const BACK = 0.46;

const lights = (v: View): void => {
  const { b } = v;
  const spark = v.s('bb-spark');
  const l = v.layer;
  const wire = v.track.features.find((f) => f.kind === 'cable' && f.x1 * PPM > v.left && f.x0 * PPM < v.left + v.width);
  const from = Math.max(Math.floor(v.left / STRING), Math.ceil((v.leg.x0 * PPM) / STRING));
  const to = Math.min(Math.ceil((v.left + v.width + 4) / STRING), Math.floor((v.leg.x1 * PPM) / STRING));
  for (let k = from; k <= to; k++) {
    const x = k * STRING;
    const m = x / PPM;
    // Where Sammy can ride up to the top of a tower, the lamps hang from the cable under his wheels.
    const own = cable(v, m);
    const high = wire?.platform && m > wire.x0 && m < wire.x1 ? wire.platform.curve.y(m) - 0.5 : -Infinity;
    const top = Math.max(own, high) * PPM;
    const road = deck(v, m) * PPM + 10;
    const px = v.X(x);
    // `World` hangs every other string.
    if (k & 1 || high > own) b.pen().fog(v.fog + 0.06).ink(BRIDGE.cable, 0.6).rect(px, l.Y(Math.round(top)), 1, Math.max(0, Math.round(top - road)));
    b.pen().glow(1);
    // Counted from the cable, so that the lamps of all strings lie in rows along it.
    for (let y = Math.round(top) - 6; y > road + 14; y -= LAMP) {
      const step = Math.min(5, Math.floor(clamp(shine(v, x, y, y - top + HIGH), 0, 1) * 6));
      const [ink, alpha] = STEPS[step]!;
      // A bright one is a stroke on its string. A square would be a flake.
      b.ink(k & 1 ? WARM : ink, k & 1 ? alpha * BACK : alpha).stretch(spark, px, l.Y(y), 1, step > 3 ? 2 : 1);
    }
    // Amber beads along the main cable, for ever the same.
    const bead = k & 1 ? 1 : 2;
    b.ink(0xffc27a, k & 1 ? 0.6 : 0.95).stretch(spark, px, l.Y(Math.round(own * PPM)) - 1, bead, bead);
  }
  b.pen();
};

/** Lamps at the foot of the towers, the only warm light on the steel. */
const floodlights = (v: View): void => {
  const lamp = (m: number, up: number): void => {
    const px = v.X(Math.round(m * PPM));
    if (px < -90 || px > v.width + 90) return;
    for (const side of [-24, 24]) v.r.lights.cone(px + side, v.layer.Y(Math.round(up * PPM)), side * -0.2, -160, 12, 46, 0xffdcae, 0.5 * v.air.lamps);
  };
  for (const t of towers(v, BRIDGE)) lamp(t.x, t.y + 1);
};

/** Metres between two lamps on the road. `Dressing` sets them up; their cold light is ours. */
const LAMPS = 26;

const roadLamps = (v: View): void => {
  const { ground } = v.track;
  v.each(LAMPS * PPM, 40, (x) => {
    const m = x / PPM;
    if (ground.isGap(m) || ground.isGap(m - 1) || ground.isGap(m + 1)) return;
    const px = v.X(x);
    const y = v.road(x, 13 + 51);
    v.r.lights.cone(px, y, 0, 62, 7, 40, 0xbcd4ff, 0.72 * v.air.lamps);
    v.r.lights.round(px, y, 30, 0xcfe0ff, 0.45 * v.air.lamps);
  });
};

/** How far the far edge of the walkway lies above the line that Sammy rides on, in pixels, and how high its railing is. */
const WALK = 22;
const RAIL = 13;

/** A walkway for everybody on foot, and behind it a rail to lean on. */
const railing = (v: View): void => {
  const { b } = v;
  const { ground } = v.track;
  const walk = v.s('gg-walk');
  b.pen().fog(v.fog);
  const from = Math.max(Math.floor(v.left / 8) * 8, Math.floor(v.leg.x0 * PPM) - 16);
  const to = Math.min(v.left + v.width + 12, Math.floor(v.leg.x1 * PPM) + 9);
  // Both ends lie behind the towers on the shores.
  for (let x = from; x < to; x += 8) {
    if (ground.isGap(x / PPM) || ground.isGap((x + 8) / PPM)) continue;
    const px = v.X(x);
    const [w0, w1] = [v.road(x, WALK), v.road(x + 8, WALK)];
    const u = walk.u + mod(x, walk.w);
    b.ink(0x8f9ccf).patch(px, w0, px + 8, w1, px + 8, w1 + walk.h, px, w0 + walk.h, u, walk.v, u + 8, walk.v + walk.h);
    const [y0, y1] = [w0 - RAIL, w1 - RAIL];
    b.ink(0x8f9cba).line(px, y0, px + 8, y1, 1);
    b.ink(0x66738f).line(px, y0 + 5, px + 8, y1 + 5, 1);
    if (mod(x, 24) === 0) b.ink(0x7c89a8).rect(px, y0, 1, RAIL);
  }
  b.pen();
};

// ---------------------------------------------------------------------------------------------- the bay

type Sight = readonly [name: string, metres: number];

/** The town, the island, the far span and the harbour, one after the other along the shore: once round in `ENDLESS` metres. */
const SHORE: readonly Sight[] = [
  ['bb-city-west', -60], ['bb-city-east', 46], ['bb-city-hill', 142],
  ['bb-quay', -58], ['bb-quay', -26], ['bb-quay', 12], ['bb-ferry-building', 80], ['bb-quay', 118], ['bb-quay', 150], ['bb-quay', 182],
  ['bb-island', 272],
  ['bb-causeway', 480], ['bb-causeway', 512], ['bb-causeway', 544], ['bb-harp', 398],
  ['bb-stacks-0', 604], ['bb-stacks-1', 662], ['bb-stacks-0', 720], ['bb-stacks-1', 778],
  ['bb-crane-up', 598], ['bb-crane-out', 646], ['bb-crane-up', 700], ['bb-crane-up', 744], ['bb-crane-out', 792],
];
/** Where the bridge ends, the harbour goes on instead of the town. */
const BEYOND: readonly Sight[] = [
  ['bb-stacks-0', 836], ['bb-stacks-1', 894], ['bb-stacks-0', 952],
  ['bb-crane-up', 846], ['bb-crane-up', 892], ['bb-crane-out', 938], ['bb-crane-up', 986],
];
/** Column of the round tower in `bb-city-west`. */
const ROUND = 186;

/** Like `View.sights`, but counted from where the ride begins, and round after round as long as the bridge. */
const pass = (v: View, list: readonly Sight[], reach: number, fn: (name: string, x: number, metres: number) => void): void => {
  const p = PPM * v.layer.parallax;
  const start = Math.max(0, v.leg.x0);
  const endless = !Number.isFinite(v.leg.plan);
  const from = endless ? Math.max(0, Math.floor(((v.left - reach) / p - start) / ENDLESS)) : 0;
  for (let n = from; n < from + (endless ? 3 : 1); n++) {
    for (const [name, metres] of list) {
      const at = start + metres + n * ENDLESS;
      const x = Math.round(at * p);
      if (x > v.left - reach && x < v.left + v.width + reach && v.here(x)) fn(name, x, at);
    }
  }
};

const crown = (v: View, x: number): void => {
  const { b } = v;
  const spark = v.s('bb-spark');
  b.pen().glow(1);
  for (let j = 0; j < 7; j++) {
    const wide = 10 + Math.round(8 * Math.sqrt(j / 6));
    for (let i = -wide + 1; i < wide - 2; i += 3) {
      const n = v.calm ? 0.6 : 0.5 + 0.5 * Math.sin(i * 0.16 + j * 0.5 - v.time * 0.8) * Math.sin(j * 0.7 + v.time * 0.37);
      b.ink(n > 0.62 ? 0xffd2ea : n > 0.42 ? 0xb69cff : 0x6f8cff, 0.35 + 0.6 * n).stretch(spark, v.X(x + ROUND + i), v.Y(149 - j * 3), 2, 2);
    }
  }
  b.pen().fog(v.fog * 0.55).above();
};

const shore = (v: View): void => {
  // Everything stands with its feet in the water, wherever the water is right now.
  v.row = Math.min(v.row, Math.round(v.air.horizon)) + 1;
  v.b.pen().fog(v.fog * 0.55).above();
  const stand = (name: string, x: number): void => {
    // Floodlights keep the cranes and the far tower white.
    v.b.glow(name.startsWith('bb-crane') || name === 'bb-harp' ? 0.26 : 0);
    v.put(name, x);
    // Slow colours go round the crown of the round tower.
    if (name === 'bb-city-west') crown(v, x);
  };
  pass(v, SHORE, 440, stand);
  if (Number.isFinite(v.leg.plan)) pass(v, BEYOND, 440, stand);
  v.b.pen();
};

/** Light on the water below something bright: strokes that grow longer towards us, and never keep still. */
const strokes = (v: View, x: number, y: number, rows: number, ink: number, alpha: number, w = 5): void => {
  for (let i = 0; i < rows; i++) {
    const long = w + i;
    const off = Math.round(Math.sin(v.time * 1.7 + i * 1.9 + x) * (0.8 + i * 0.35));
    v.b.ink(ink, alpha * (1 - i / rows)).rect(Math.round(x - long / 2) + off, y + i * 3, long, 1);
  }
};

const water = (v: View): void => {
  if (v.water < 0) return;
  const { b } = v;
  const wave = Math.round(Math.sin(v.time * 1.1) * 1.2);
  // Somewhere out there, far behind everything.
  if (v.into > 0 && v.rider < v.leg.x1) v.hear('foghorn', v.left + v.width * 0.8, 18, 1);
  // What the lamps on the bridge leave on the water.
  const l = v.r.layers.street;
  b.pen().glow(1).add(1);
  for (let k = Math.floor(l.ix / 18); k * 18 < l.ix + v.width + 18; k++) {
    const m = (k * 18) / PPM;
    if (m < v.leg.x0 || m > v.leg.x1) continue;
    const h = 40 + 14 * Math.sin(k);
    strokes(v, l.X(k * 18), v.water + 22 + (k & 1), 5, 0x9fc0ff, 0.1 + 0.3 * shine(v, k * 18, cable(v, m) * PPM - HIGH + h, h), 4);
  }
  b.pen();
  pass(v, [['bb-ferry', 120], ['bb-ferry', 560]], 420, (name, at, metres) => {
    // Under way, so it stays in sight a little longer.
    const px = v.X(at + Math.round((v.rider - metres) * 2.2));
    const y = v.water + 26 + wave;
    b.pen().above().ink(0x0c1430, 0.4).rect(px - 56, y, 112, 3);
    b.pen().fog(v.fog * 0.4).above().sprite(v.s(name), px, y);
    // It sounds its horn once.
    v.hear('boat', at, 0, metres);
    b.pen().glow(1).add(1);
    for (let i = -48; i <= 44; i += 8) strokes(v, px + i, y + 3, 7, 0xffc878, 0.42, 4);
    b.ink(0xdfe8ff, 0.3);
    for (let i = 0; i < 4; i++) b.rect(px - 70 - i * 9, y - 1 + (i & 1), 8 - i, 1);
    b.pen();
  });
  pass(v, [['tugboat', 330], ['tugboat', 760]], 200, (name, at, metres) => {
    const px = v.X(at - Math.round((v.rider - metres) * 1.2));
    const y = v.water + 20 - wave;
    b.pen().fog(v.fog * 0.6).above().sprite(v.s(name), px, y, true);
    b.pen().glow(1).add(1);
    strokes(v, px, y + 2, 5, 0xffc878, 0.4, 7);
    b.pen();
  });
  pass(v, [['bb-buoy', 220]], 80, (name, x) => {
    const px = v.X(x);
    const y = v.water + 40 + Math.round(Math.sin(v.time * 1.3 + x) * 1.6);
    b.pen().above().ink(0x0c1430, 0.45).rect(px - 24, y + 1, 48, 2);
    b.pen().fog(v.fog * 0.25).above().glow(0.3).sprite(v.s(v.frame(name, 2, 0.6)), px, y);
    v.hear('sealion', x);
    // Slowly on, slowly off.
    const on = v.calm ? 0.6 : smoothstep(0.25, 0.7, Math.sin(v.time * 1.25 + x));
    b.pen().above().ink(0x4a4460, 1 - on).rect(px - 7, y - 44, 5, 6);
    b.pen().ink(0xffd9a0, 0.2 * on).glow(1).add(1);
    for (const d of [30, 18]) b.stretch(v.s('glow-disc'), px - 5 - d / 2, y - 41 - d / 2, d, d);
    strokes(v, px - 4, y + 4, 6, 0xffd9a0, 0.5 * on, 5);
    b.pen();
  });
};

/** Bay Bridge: twenty-five thousand lights that never repeat, and the city across the water. */
export const BAY_BRIDGE: Place = {
  dressing: {
    lamp: 'bb-lamp', lampEvery: LAMPS, trees: [], treeChance: 0,
    props: [],
    propChance: 0, people: [['bb-couple', 1], ['photographer', 1.5], ['ped-6', 1.5], ['ped-6b', 1], ['jogger-1', 1], ['jogger-0', 1], ['jogger-2', 1], ['ped-5', 1.5], ['ped-0', 1.5], ['ped-8', 1]], crowd: 0.2,
    parked: [], parkedChance: 0,
    critters: [['gull', 3]],
    overhead: 'none',
    drift: 0, driftColors: [0xffffff], street: 'TO TREASURE ISLAND', deck: [0x3f4a6a, 0x323c59],
  },
  hour: {
    name: 'MIDNIGHT',
    sky: [0x070b24, 0x0c1740, 0x14295a, 0x1e4672, 0x2f6d88],
    light: [0.42, 0.49, 0.75], lift: [0.018, 0.028, 0.06], haze: 0x234a70, fog: [0.3, 0.3, 0.22, 0.03],
    sun: [0.6, 1.4, 0, 0], sunColor: 0xffdf94, halo: 0xff9f62, moon: [0.7, 0.26, 16, 1], stars: 1,
    windows: 0.56, neon: 1, lamps: 1, water: 0x0b1a3a, glint: 0xdfe8ff, sparkle: 1,
    cloud: [0.34, 0.42, 0.66], clouds: 0.3, hero: [0.86, 0.9, 1.08], rim: [0.02, 0.06, 0.13], night: 1, ground: [-26, -34, -20],
  },
  line: 0x4d6cb8, arrival: 'MIDNIGHT',
  weather: { clear: 9, fog: 1 },
  strewn: { leaves: 0, scraps: 0.01, leaf: GREEN, scrap: PAPER },
  water: 'river',
  bridge: BRIDGE,
  cars: ['ride-taxi-sf', 'ride-mail', 'ride-bug'],
  scenery: {
    // Sammy can ride up the main cable: where it leaves the road, nobody stands in the way. Nor behind a sign.
    plots: (v) => {
      for (const f of v.track.features) {
        if (f.x1 < v.rider - 60 || f.x0 > v.rider + 170) continue;
        if (f.kind === 'sign') v.claim(Math.round((f.x0 - 3) * PPM), Math.round((f.x0 + 3) * PPM));
        if (f.kind !== 'cable') continue;
        v.claim(Math.round((f.x0 - 2) * PPM), Math.round((f.x0 + FOOT) * PPM));
        v.claim(Math.round((f.x1 - FOOT) * PPM), Math.round((f.x1 + 2) * PPM));
      }
    },
    far: shore,
    mid: water,
    street: (v) => {
      reflections(v, BRIDGE);
      piers(v, BRIDGE, 0xb9c8ff);
      floodlights(v);
      lights(v);
      railing(v);
      roadLamps(v);
    },
  },
};

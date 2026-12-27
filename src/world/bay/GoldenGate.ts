import { clamp01, smoothstep } from '../../utils/Math.ts';
import { hash2 } from '../../utils/Random.ts';
import { piers, reflections } from './Piers.ts';
import { GREEN, PAPER, type Bridge, type Place } from './Place.ts';
import { LAP, PPM, type View } from './View.ts';

const BRIDGE: Bridge = { towers: 4, tower: 'gg-tower', top: 18.2, sag: 12, side: 4, pylon: 10.4, cable: 0xc9472f, hang: 3 };

/** How high the sea of cloud stands, 0 to 1, by metres into the place. It leaves the first shore and one window for the freighter open. */
const TIDE = [[138, 0], [225, 1], [350, 1], [410, 0.16], [480, 0.16], [560, 1]] as const;

/** Where the north shore lies: at the end of the road over the water, which is often a little longer than planned. */
const landfall = (v: View): number => (!Number.isFinite(v.leg.plan) ? 800 : v.track.legs[v.track.legs.length - 1] === v.leg ? 1e6 : v.leg.x1 - v.leg.x0 - 46);

const tide = (v: View, metres: number): number => {
  const m = Number.isFinite(v.leg.plan) ? metres : ((metres % LAP) + LAP) % LAP;
  const out = 1 - smoothstep(landfall(v) - 104, landfall(v) - 30, m);
  let from = 0;
  let a = 0;
  for (const [to, b] of TIDE) {
    if (m < to) return (a + (b - a) * smoothstep(from, to, m)) * out;
    from = to;
    a = b;
  }
  return a * out;
};

/** How far the far edge of the walkway lies above the line that Sammy rides on, in pixels: joggers, lamps and the telescope stand in front of it. */
const WALK = 22;

/** Metres into the place at a pixel of the layer. */
const metresAt = (v: View, x: number): number => x / (PPM * v.layer.parallax) - v.leg.x0;

/**
 * One row of drifting banks, about `depth` pixels under the horizon: no two of them lie at the same height, or one would see the rows. Those
 * closer to the eye lie lower and move faster. Where the tide goes out they sink and thin.
 */
const banks = (v: View, row: number, step: number, depth: number, speed: number, floor: number, wide = 1, uneven = 3): void => {
  const drift = Math.round(v.time * speed);
  const a = Math.floor((v.left - drift - 160) / step);
  const z = Math.ceil((v.left - drift + v.width + 160) / step);
  const horizon = v.row - v.water;
  for (let k = a; k <= z; k++) {
    const h = hash2(k, v.seed ^ (row * 0x9e37 + 0x6f6));
    const x = k * step + (h % 40) + drift;
    if (!v.here(x)) continue;
    const up = smoothstep(floor, floor + 0.3, tide(v, metresAt(v, x)));
    if (up < 0.04) continue;
    const swell = Math.sin(v.time * 0.5 + k * 1.7) * 1.6;
    const lie = horizon - depth - ((h >>> 12) % 5 - 2) * uneven - (1 - up) * 18 + swell;
    const flip = ((h >>> 5) & 1) === 1;
    // It thins out quickly: half a bank over dark water is a stain.
    const there = Math.min(1, up * 1.6);
    v.b.pen().fog(v.fog * wide).glow(0.28).above();
    // Where one bank ends and the next has not begun, a thin sheet still lies on the water.
    v.b.alpha(there * 0.5);
    v.put(`gg-veil-${h & 1}`, x + step * 0.5 + Math.sin(v.time * 0.2 + k) * 6, lie - 3, flip);
    v.b.alpha(there);
    // Far away the small ones, close to us the large ones.
    v.put(`gg-bank-${Math.min(3, (row > 2 ? 1 : 0) + (h >>> 8) % 3)}`, x, lie, flip);
  }
  v.b.pen().fog(v.fog);
};

/** Something afloat that makes its way while Sammy rides by: `way` pixels to the right for every metre of road. */
const under = (v: View, x: number, metres: number, way: number): number => x + (v.into - metres) * way;

const far = (v: View): void => {
  const sea = v.row - Math.round(v.air.horizon);
  v.sights([['gg-cape', 610]], 200, (what, x) => {
    v.b.pen().fog(v.fog * 0.8).above();
    v.put(what, x, sea);
  });
  v.sights([['gg-tops', 290]], 160, (what, x) => {
    v.b.pen().fog(v.fog * 1.2).above();
    v.put(what, x, sea - 6);
  });
  const l = v.left;
  const drift = Math.round(v.time * 3);
  const s = v.s('gg-fogsea');
  for (let x = Math.floor((l - drift) / 64) * 64 + drift; x < l + v.width + 8; x += 64) {
    if (!v.here(x + 32)) continue;
    const up = tide(v, metresAt(v, x + 32));
    if (up < 0.04) continue;
    v.b.pen().fog(v.fog * 0.8).above().glow(0.28).alpha(Math.min(1, up * 1.4));
    v.b.part(s, v.X(x), v.Y(sea) - 24 + Math.round((1 - up) * 14), (((x - drift) % s.w) + s.w) % s.w, 0, 64, s.h);
  }
  v.b.pen().fog(v.fog);
};

/**
 * Metres into the place where the whale comes up: between 84 and 164 where the road runs highest. In a dip the deck would hide all of it.
 * Undecided, NaN, until the road is laid that far.
 */
const whaleAt = (v: View): number => {
  const { ground } = v.track;
  const start = v.leg.x0 + (Number.isFinite(v.leg.plan) ? 0 : Math.max(0, Math.floor((v.into + 200) / LAP)) * LAP);
  if (start + 170 > ground.x1) return NaN;
  return v.once(`whale:${start}`, () => {
    let best = 104;
    let high = -Infinity;
    for (let m = 84; m <= 164; m += 4) {
      const up = Math.min(ground.y(start + m - 14), ground.y(start + m - 7), ground.y(start + m));
      if (up > high) [best, high] = [m, up];
    }
    return best;
  });
};

const back = (v: View): void => {
  if (v.water < 0) return;
  const sea = v.row - v.water;
  v.b.pen().fog(v.fog * 0.6).above().alpha(clamp01(v.river * 9));
  v.sights([['gg-fort', 26], ['gg-headland', landfall(v)]], 280, (what, x) => v.put(what, x, sea - 12));
  // The fog lies on the water, and on whatever is mirrored in it.
  reflections(v, BRIDGE);
  v.b.fog(v.fog);
  banks(v, 0, 118, 16, 4, 0.05);
  v.sights([['gg-masts', 250]], 400, (what, x, m) => {
    v.b.pen().fog(v.fog * 0.8).above();
    v.put(what, under(v, x, m, 0.5), sea - 34 + Math.sin(v.time * 0.8) * 1.5);
  });
  v.sights([['gg-freighter', 436]], 700, (what, x, m) => {
    const px = under(v, x, m, 1.6);
    v.b.pen().fog(v.fog * 0.3).above();
    v.put(what, px, sea - 30);
    v.hear('foghorn', px, 16, 3);
    // Her wake, and the shadow she lies in.
    v.b.pen().above().ink(0x1a2038, 0.3).rect(v.X(px - 106), v.Y(sea - 30), 206, 2);
    v.b.ink(0xfff0d8, 0.6);
    for (let i = 0; i < 6; i++) v.b.rect(v.X(px - 122 - i * 11 + (Math.floor(v.time * 3 + i) & 1)), v.Y(sea - 30) + (i & 1) * 2, 8 - i, 1);
    v.b.rect(v.X(px + 98), v.Y(sea - 30) - 1, 12, 1);
    v.b.rect(v.X(px + 92), v.Y(sea - 30) + 1, 14, 1);
    v.b.pen();
  });
  const whale = whaleAt(v);
  if (whale > 0) v.sights([['gg-whale', whale]], 60, (what, x, m) => {
    // Up, over, and gone, while he goes by.
    const t = v.into - m + 40;
    const f = t < 2 || t > 66 ? -1 : t < 10 ? 0 : t < 14 ? 1 : t < 50 ? 2 : t < 55 ? 1 : 3;
    v.b.pen().fog(v.fog * 0.4).above();
    if (f >= 0) v.put(`${what}-${f}`, x, sea - 36);
  });
  banks(v, 1, 134, 48, 8, 0.18, 0.7);
  banks(v, 2, 150, 88, 13, 0.34, 0.45);
  // On a phone held upright one sees far down.
  for (let row = 3, depth = 134; v.water + depth < v.r.viewH + 84; row++, depth += 42 + ((row * 5) % 4) * 6) banks(v, row, 168 + (row % 3) * 17, depth, 13 + (row - 2) * 5, 0.34, 0.3, 6);
};

const mid = (v: View): void => {
  const sea = v.row - v.water;
  v.b.pen().fog(v.fog * 0.15).above();
  v.sights([['gg-pelican', 556]], 800, (what, x, m) => {
    for (let i = 0; i < 6; i++) {
      // A beat runs down the line, then all of them glide again.
      const beat = (v.time * 5 - i * 1.4) % 18;
      const f = beat >= 0 && beat < 4 ? 1 + (Math.floor(beat) & 1) : 0;
      v.put(`${what}-${f}`, under(v, x, m, 2) - i * 25, sea + 98 - i * 5 + Math.sin(v.time * 1.1 - i * 0.7) * 3);
    }
  });
  v.sights([['gg-glider-0', landfall(v) - 118], ['gg-glider-1', landfall(v) - 84]], 400, (what, x, m) => v.put(what, under(v, x, m, 0.8) + Math.sin(v.time * 0.35 + m) * 12, sea + 118 + Math.sin(v.time * 0.5 + m) * 7));
};

const street = (v: View): void => {
  piers(v, BRIDGE, 0xffffff);
  // Shreds of cloud between the piers, under the deck.
  if (!v.calm) {
    const drift = Math.round(v.time * 26);
    const a = Math.floor((v.left - drift - 80) / 210);
    const z = Math.ceil((v.left - drift + v.width + 80) / 210);
    for (let k = a; k <= z; k++) {
      const h = hash2(k, v.seed ^ 0x3157);
      const x = k * 210 + (h % 90) + drift;
      const up = v.here(x) ? tide(v, metresAt(v, x)) : 0;
      if (up < 0.3) continue;
      v.b.pen().alpha(up * 0.8);
      v.b.sprite(v.s(`gg-wisp-${h & 1}`), v.X(x), Math.max(v.road(x) + 84, Math.round(v.air.horizon) + 60) + ((h >>> 9) % 40), (h & 2) > 0);
    }
  }
  // A walkway for everybody on foot, and the railing behind it, both sheared piece by piece so that they follow the road.
  const s = v.s('gg-rail');
  const walk = v.s('gg-walk');
  let w = 12;
  v.b.pen().fog(v.fog);
  const { ground } = v.track;
  // Its first and its last pieces are hidden by the pylons.
  const [from, to] = [Math.round(v.leg.x0 * PPM) - 16, Math.min(Math.round(v.leg.x1 * PPM) + 16, v.left + v.width + 12)];
  for (let x = Math.max(from, Math.floor(v.left / 12) * 12); x < to; x += w) {
    // The first and the last piece end where the bridge does.
    w = Math.min(12 - (((x % 12) + 12) % 12), to - x);
    if (ground.isGap(x / PPM) || ground.isGap((x + w) / PPM)) continue;
    const l = v.X(x);
    const y0 = v.road(x, WALK);
    const y1 = v.road(x + w, WALK);
    const u = ((x % s.w) + s.w) % s.w;
    v.b.patch(l, y0, l + w, y1, l + w, y1 + walk.h, l, y0 + walk.h, walk.u + u, walk.v, walk.u + u + w, walk.v + walk.h);
    v.b.patch(l, y0 - s.h, l + w, y1 - s.h, l + w, y1, l, y0, s.u + u, s.v, s.u + u + w, s.v + s.h);
  }
  v.b.pen();
};

/** Golden Gate Bridge: towers in the sunrise, fog on the water below. */
export const GOLDEN_GATE: Place = {
  dressing: {
    lamp: 'gg-lamp', lampEvery: 40, trees: [], treeChance: 0,
    props: [['gg-scope', 1]],
    propChance: 0.06, people: [['jogger-0', 2], ['jogger-1', 2], ['jogger-2', 2], ['rider-0', 2], ['rider-1', 2], ['rider-2', 2], ['photographer', 1], ['ped-6', 1]], crowd: 0.16,
    parked: [], parkedChance: 0,
    critters: [['gull', 5]],
    overhead: 'none',
    drift: 0, driftColors: [0xffffff], street: 'TO MARIN', deck: [0x55607a, 0x424c66],
  },
  hour: {
    name: 'SUNRISE',
    sky: [0x5877b0, 0x9a8dbe, 0xe79ba4, 0xfbb988, 0xffe6ac],
    light: [1.05, 0.92, 0.83], lift: [0.03, 0.012, 0.03], haze: 0xf9c29a, fog: [0.44, 0.36, 0.22, 0.04],
    sun: [0.72, 0.78, 21, 1], sunColor: 0xfff6d6, halo: 0xffcf82, moon: [0.2, 0.2, 8, 0], stars: 0,
    windows: 0.12, neon: 0.3, lamps: 0.12, water: 0x44597f, glint: 0xffe6ae, sparkle: 1,
    cloud: [1.04, 0.8, 0.72], clouds: 0.6, hero: [1.06, 0.98, 0.9], rim: [0.08, 0.04, 0], night: 0, ground: [-8, -18, -6],
  },
  line: 0xd2533a, arrival: 'SUNRISE',
  weather: { clear: 8, fog: 2, wind: 1 },
  strewn: { leaves: 0, scraps: 0.02, leaf: GREEN, scrap: PAPER },
  water: 'river',
  bridge: BRIDGE,
  cars: ['ride-convertible', 'ride-taxi-sf', 'ride-woody'],
  scenery: { far, back, mid, street },
};

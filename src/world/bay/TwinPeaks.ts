import { LAMPS, MAST_FOOT, PEAKS, WINDING, crest } from '../../art/bay/twinpeaks/Hills.ts';
import { HEADINGS } from '../../art/bay/twinpeaks/Verge.ts';
import { TAU, clamp01, lerp, mod, smoothstep } from '../../utils/Math.ts';
import { PAPER, type Place } from './Place.ts';
import { LAP, PPM, type View } from './View.ts';

/** Metres before and after a border over which one skyline turns into the next, as in `Buildings`. */
const FADE = 90;

/** How much of this place there is at the point Sammy has reached, 0..1. */
const share = (v: View): number => {
  const { leg, rider } = v;
  const begun = leg.x0 <= 0 ? 1 : smoothstep(leg.x0 - FADE, leg.x0 + FADE, rider);
  return Number.isFinite(leg.plan) ? begun * (1 - smoothstep(leg.x1 - FADE, leg.x1 + FADE, rider)) : begun;
};

/** The plain of houses lies in front of the bay and comes and goes together with it. */
const plain = (v: View): void => {
  const s = v.s('tp-plain');
  v.b.pen().fog(v.fog * 0.9).alpha(share(v)).seed(31);
  for (let x = Math.floor(v.left / s.w) * s.w; x < v.left + v.width + 8; x += s.w) v.b.part(s, v.X(x), v.Y(22), 0, 0, s.w, s.h);
};

/** Width of the columns in which the slopes rise where this place begins and sink where it ends. In between they are drawn whole. */
const COLUMN = 4;
/** Over how many pixels they do so, and how deep they sink: only to the feet of the plain, or there would be nothing under its last houses. */
const FLANK = 230;
const SINK = 18;
/** First and last pixel of this place on the layer at hand, reckoned as in `stageBehind`. */
const start = (v: View): number => (v.leg.x0 <= 0 ? -Infinity : v.leg.x0 * PPM * v.layer.parallax + 480 * 0.22);
const end = (v: View): number => (Number.isFinite(v.leg.plan) ? v.leg.plan * PPM * v.layer.parallax + 480 * 0.22 : Infinity);

const slope = (v: View): void => {
  const s = v.s('tp-slope');
  const [from, to] = [start(v), end(v)];
  // The first drawing begins well before the picture does.
  const whole = Math.floor(v.left / s.w) * s.w > from + FLANK && v.left + v.width + s.w < to - FLANK;
  const step = whole ? s.w : COLUMN;
  // Beyond the border they come and go together with the plain.
  const beyond = share(v);
  v.b.pen().fog(v.fog).seed(57);
  for (let x = Math.floor(v.left / step) * step; x < v.left + v.width + 8; x += step) {
    const inside = Math.min(x - from, to - x);
    const sunk = 1 - smoothstep(0, FLANK, inside);
    const seen = lerp(beyond, 1, smoothstep(-90, 60, inside));
    if (seen > 0) v.b.alpha(seen).part(s, v.X(x), v.Y(98 - Math.round(sunk * SINK)), mod(x, s.w), 0, step, s.h);
  }
  v.b.alpha(1);
};

/** Fog that comes over a saddle from the left, swells, and pours down on the other side. */
const pour = (v: View, x: number, up: number, reach: number, drop: number, n: number): void => {
  for (let i = 0; i < n; i++) {
    const t = mod(i / n + v.time * 0.014, 1);
    const size = t < 0.1 || t > 0.9 ? 0 : t < 0.24 || t > 0.76 ? 1 : i % 3 === 0 ? 3 : 2;
    const fall = t < 0.4 ? -18 * (1 - t / 0.4) ** 2 : -drop * ((t - 0.4) / 0.6) ** 1.6;
    v.b.alpha(clamp01(Math.min(t, 1 - t) * 12) * share(v));
    v.put(`tp-fog-${size}`, x + (t - 0.4) * reach, up + fall + Math.sin(i * 2.4) * 5, i % 2 === 0);
  }
  v.b.alpha(1);
};

/** Fog that wells up between the two peaks and slides down towards the road, wider and wider. */
const spill = (v: View, x: number, up: number): void => {
  for (let i = 0; i < 15; i++) {
    const t = mod(i / 15 + v.time * 0.017, 1);
    const lane = Math.sin(i * 2.4 + 1);
    v.b.alpha(clamp01(Math.min(t * 1.6, 1 - t) * 9));
    v.put(`tp-fog-${t < 0.2 ? 0 : t < 0.45 ? 1 : 2}`, x + lane * (6 + 84 * t), up - 96 * t ** 1.25, i % 2 === 0);
  }
};

const mast = (v: View, x: number): void => {
  v.b.above();
  v.put('tp-mast', x, 108);
  v.put('tp-wood', x, 44);
  v.b.pen().fog(v.fog * 0.3).above();
  // All at once, slowly, as on every tall mast.
  if (v.calm || Math.sin(v.time * 2.1) > 0) for (const [lx, ly] of LAMPS) v.put('tp-lamp', x + lx - MAST_FOOT[0], 108 + MAST_FOOT[1] - ly);
  v.b.pen().fog(v.fog * 0.7).glow(0.3).above();
  pour(v, x - 10, 112, 330, 44, 9);
};

/** Where the headlights are after `t` of the way round the hills. */
const along = (t: number): readonly [number, number] => {
  const p = t * (WINDING.length - 1);
  const i = Math.min(WINDING.length - 2, Math.floor(p));
  const [a, b] = [WINDING[i]!, WINDING[i + 1]!];
  return [lerp(a[0], b[0], p - i), lerp(a[1], b[1], p - i)];
};

const peaks = (v: View, x: number): void => {
  v.b.above();
  v.put('tp-peaks', x, 60);
  // The lower part of the road lies behind the ridge.
  const [cx, cy] = along(0.27 + 0.69 * mod(v.time * 0.03, 1));
  v.put('tp-car', x + cx - PEAKS.w / 2, 60 + PEAKS.h - cy);
  v.b.pen().fog(v.fog * 0.7).glow(0.3).above();
  spill(v, x - 4, 120);
};

type Sight = 'peaks' | 'mast';
const SIGHTS: readonly (readonly [Sight, number])[] = [['peaks', 110], ['mast', 290], ['peaks', 470], ['mast', 660]];

/** The ridge in front has two saddles in every round of 640 pixels. Each sight stands behind one of them and is seen down to its feet. */
const SADDLE: Readonly<Record<Sight, number>> = { mast: 255, peaks: 515 };
const back = (v: View): void => v.sights(SIGHTS, 600, (what, x) => (what === 'mast' ? mast : peaks)(v, Math.round((x - SADDLE[what]) / 640) * 640 + SADDLE[what]));

const TONGUES: readonly (readonly [string, number])[] = [['fog', 85], ['fog', 215], ['fog', 390], ['fog', 560], ['fog', 740]];
const distance = (v: View): void => {
  slope(v);
  v.sights(TONGUES, 260, (_, x) => {
    v.b.pen().fog(v.fog).glow(0.3).above();
    pour(v, x, 82, 460, 34, 15);
  });
};

/** Who is out on the hills: a coyote on the crest, a hawk going round and round above it. */
const LIFE: readonly (readonly ['coyote' | 'hawk', number])[] = [['hawk', 215], ['coyote', 385], ['hawk', 560]];
/** Pixels over which the ridge comes up behind the last houses. */
const RISE = 150;
const hills = (v: View): void => {
  // The deepest valleys look under the ridge. There the grass simply goes on.
  const [from, to] = [start(v), end(v)];
  const x0 = Math.max(0, v.X(from + RISE));
  const x1 = Math.min(v.width + 4, v.X(to - RISE));
  v.b.pen().fog(v.fog + 0.05).ink(0xc99a53);
  if (x1 > x0) v.b.rect(x0, v.Y(0), x1 - x0, v.r.viewH);
  // At both ends the ridge has not come up yet, or is on its way down (`Buildings.drawStrip`), and the grass begins at its lower edge.
  const { h } = v.s('tp-ridge');
  for (let k = 0; k < 20; k++) {
    const inside = k * 8 - 8;
    const low = v.Y(0) + h - Math.round(h * smoothstep(-10, RISE, inside));
    for (const x of [from + inside, to - inside - 8]) if (Number.isFinite(x)) v.b.rect(v.X(Math.round(x)), low, 8, v.r.viewH);
  }
  v.sights(LIFE, 60, (what, x) => {
    if (what === 'coyote') {
      // It keeps its eyes on him: once he has gone by, it looks the other way.
      v.b.pen().fog(v.fog * 0.4).above();
      v.put(mod(v.time, 4.2) > 3.9 ? 'tp-coyote-1' : 'tp-coyote-0', x, crest(x) - 2, v.X(x) > v.width * 0.3);
    } else {
      v.b.pen().fog(v.fog * 0.6).above();
      // It has the sky behind it, and an upright picture has more of that. Once round takes it fourteen seconds. A quarter of a turn before it gets anywhere, it looks there.
      const round = v.time / 14 + x * 0.37;
      v.put(`tp-hawk-${mod(Math.round((round + 0.25) * HEADINGS), HEADINGS)}`, x + Math.cos(round * TAU) * 26, 210 + 20 * v.r.tall + Math.sin(round * TAU) * 9);
    }
  });
};

// ------------------------------------------------------------------------------------------ the edge of the road

/** A long low thing that climbs and falls with the road, in pieces that lean with it while their posts stay upright. */
const follow = (v: View, name: string, x: number, lift: number, step: number): void => {
  const s = v.s(name);
  for (let i = 0; i < s.w; i += step) {
    const px = v.X(x + i);
    if (px < -step || px > v.width + step || v.track.ground.isGap((x + i) / PPM) || v.track.ground.isGap((x + i + step) / PPM)) continue;
    const l = v.road(x + i, lift);
    const r = v.road(x + i + step, lift);
    v.b.patch(px, l - s.h, px + step, r - s.h, px + step, r, px, l, s.u + i, s.v, s.u + i + step, s.v + s.h);
  }
};

/** Gusts run along the verge like waves: 0 upright, 2 far over. */
const gust = (v: View, x: number): number => Math.max(0, Math.min(2, Math.round(1 + Math.sin(v.time * 1.7 - x * 0.013) * 0.9 + Math.sin(v.time * 4.1 + x * 0.05) * 0.4)));

type Stop = 'lookout' | 'bench' | 'sign' | 'telescope';
const STOPS: readonly (readonly [Stop, number])[] = [['sign', 40], ['lookout', 180], ['bench', 335], ['telescope', 440], ['sign', 500], ['bench', 625]];
const ROOM: Readonly<Record<Stop, number>> = { lookout: 19, telescope: 10, bench: 5, sign: 3 };
const FENCES: readonly (readonly [from: number, to: number])[] = [[48, 112], [506, 580]];

/** Somebody waits for a parcel here, or the road does something of its own: then nobody else stands about. */
const taken = (v: View, x: number, reach: number): boolean => {
  for (const f of v.track.features) if (f.kind !== 'sign' && f.kind !== 'boundary' && f.x0 - reach < x / PPM && f.x1 + reach > x / PPM) return true;
  return false;
};

/** What the wind and the speed may blur: walls, fences and grass along the far edge. */
const verge = (v: View): void => {
  const metres = (x: number): number => mod(x / PPM - v.leg.x0, LAP);
  v.b.pen().fog(v.fog);
  v.each(36, 40, (x) => {
    const m = metres(x);
    if (FENCES.some(([a, z]) => m > a && m < z)) follow(v, 'tp-fence', x, 25, 18);
  });
  v.each(29, 40, (x, h) => {
    const m = metres(x);
    if (h % 100 > 62 || STOPS.some(([what, at]) => Math.abs(m - at) < ROOM[what])) return;
    const at = x + ((h >>> 8) % 14);
    if (h % 100 < 9) v.stand('tp-brush', at, 21);
    else v.stand(`tp-tuft-${h % 3}-${gust(v, at)}`, at, 20 + ((h >>> 4) % 3));
  });
  v.sights(STOPS, 220, (what, x) => {
    const half = what === 'lookout' ? 2 : what === 'telescope' ? 1 : 0;
    if (!half) return;
    for (let k = -half; k < half; k++) follow(v, 'tp-wall', x + k * 96, 24, 16);
    // The wall loses itself in the bushes at both ends.
    for (const side of [-1, 1]) v.stand('tp-brush', x + side * half * 96, 22);
  });
};

/** Somebody or something up to the ankles in the grass. After dark it keeps more of its own colours than the hills do, as in `StreetProps`. */
const plant = (v: View, name: string, x: number, lift: number): void => {
  v.b.pen().fog(v.fog * 0.5).glow(0.68 * v.air.lamps).figure();
  v.stand(name, x, lift);
};

/** What has to be recognised in passing: flowers, and people who have eyes for the view only. */
const lookouts = (v: View): void => {
  v.b.pen().fog(v.fog);
  v.each(34, 40, (x, h) => {
    // Flowers come in drifts.
    const at = x + ((h >>> 8) % 16);
    if (Math.sin(at * 0.0051) + Math.sin(at * 0.0023 + 1) < 0.5 || h % 100 > 66) return;
    v.stand(`tp-${Math.sin(at * 0.0097) > 0 ? 'poppy' : 'lupin'}-${gust(v, at)}`, at, 20 + (h % 3));
  }, 7);
  v.sights(STOPS, 220, (what, x) => {
    if (taken(v, x, what === 'lookout' ? 10 : 4)) return;
    if (what === 'sign') plant(v, 'tp-signpost', x, 24);
    else if (what === 'bench') plant(v, mod(v.time, 9) > 5 ? 'tp-couple-1' : 'tp-couple-0', x, 22);
    else {
      plant(v, 'tp-telescope', x - 26, 23);
      plant(v, 'tp-cleo', x + (what === 'lookout' ? -92 : 18), 22);
      if (what === 'lookout') {
        plant(v, mod(v.time, 3.4) > 1.8 ? 'tp-anna-1' : 'tp-anna-0', x + 24, 22);
        plant(v, 'tp-ben', x + 54, 22);
      }
    }
  });
};

/** Twin Peaks: golden grass, the tower with three prongs, and the whole city at his feet. */
export const TWIN_PEAKS: Place = {
  dressing: {
    lamp: 'lamp-park', lampEvery: 1e6, trees: [], treeChance: 0,
    props: [],
    propChance: 0, people: [['ped-6', 3], ['jogger-0', 2], ['jogger-1', 2], ['ped-5', 2], ['photographer', 2], ['ped-1', 1.5]], crowd: 0.1,
    parked: [], parkedChance: 0,
    critters: [['butterfly', 4], ['gull', 1]],
    overhead: 'none',
    drift: 0.8, driftColors: [0xf0d890, 0xe0b34a], street: 'TWIN PEAKS BLVD', deck: [0xb56b5c, 0x9a5850],
  },
  hour: {
    name: 'GOLDEN HOUR',
    sky: [0x5d8fb8, 0x8fb0b9, 0xd3c6a2, 0xf4bd7c, 0xffd896],
    light: [1.1, 0.95, 0.81], lift: [0.03, 0.014, 0.018], haze: 0xf2c193, fog: [0.34, 0.2, 0.1, 0.03],
    sun: [0.52, 0.74, 17, 1], sunColor: 0xfff4cc, halo: 0xffdb8c, moon: [0.2, 0.2, 8, 0], stars: 0,
    windows: 0.32, neon: 0.3, lamps: 0.16, water: 0x6d7f7c, glint: 0xfff0b8, sparkle: 0.9,
    cloud: [1.06, 0.92, 0.76], clouds: 0.4, hero: [1.08, 1.0, 0.88], rim: [0.1, 0.06, 0], night: 0, ground: [84, -40, -100],
  },
  line: 0xd98a3d, arrival: 'GOLDEN HOUR',
  weather: { clear: 6, wind: 5, fog: 3 },
  strewn: { leaves: 0.2, scraps: 0, leaf: [0xe0b34a, 0xf0d890], scrap: PAPER },
  cars: ['ride-woody', 'ride-camper-c', 'ride-bug'],
  scenery: { sky: plain, far: distance, back, mid: hills, street: verge, road: lookouts },
};

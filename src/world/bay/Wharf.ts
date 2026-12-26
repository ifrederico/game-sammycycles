import { MAT, mix } from '../../art/Bitmap.ts';
import { C } from '../../art/Palette.ts';
import { clamp01 } from '../../utils/Math.ts';
import { PAPER, PEOPLE, type Place } from './Place.ts';
import { PPM, type View } from './View.ts';

// ------------------------------------------------------------------------------------------- on the water

/** Something afloat: `low` rows below the far shore, rising and falling a little with the swell. */
const float = (v: View, name: string, x: number, low: number, flip = false, haze = 1 - low / 90): void => {
  const s = v.s(name);
  const px = v.X(x);
  if (px + s.w < -4 || px - s.w > v.width + 4) return;
  const bob = Math.round(Math.sin(v.time * 1.1 + x * 0.7) * 0.8);
  v.b.fog(v.fog * haze).above().seed(x);
  v.b.sprite(s, px, v.water + low + bob, flip);
};

/** Metres into the place. The ship, the red lightship and the factory on its hill come once. */
const MOORED = [['fw-ship', 225], ['fw-lightship', 430]] as const;
const FLOATS = [['fw-float', 118], ['fw-float', 335], ['fw-float', 545]] as const;
const HILL = [['fw-chocolate', 640]] as const;

/** Little haze on them: brown on blue is what makes them readable from the road. */
const CLEAR = 0.1;

/** One barks, one makes up its mind and slides in. */
const choir = (v: View, x: number): void => {
  const low = 27;
  v.hear('sealion', x, 2.4);
  const px = v.X(x);
  if (px < -110 || px > v.width + 110) return;
  const bob = Math.round(Math.sin(v.time * 1.1 + x * 0.7) * 0.8);
  const deck = v.water + low + bob - 9;
  const sea = deck + 9;
  // Out from behind the others, along the edge, over it, gone.
  const u = ((v.time + x) % 9) - 3;
  const s = v.s('fw-slide');
  const y = deck - 14 + Math.round(Math.max(0, u) ** 2 * 9);
  v.b.fog(v.fog * CLEAR).above();
  if (u < 1.6 && sea > y) v.b.part(s, px + 38 + Math.round(Math.min(u, 0) * 8 + Math.max(u, 0) * 20), y, 0, 0, s.w, Math.min(s.h, sea - y));
  if (u > 1 && u < 1.8 && !v.calm) v.b.sprite(v.s('fw-splash'), px + 80, sea + 1);
  float(v, 'fw-float', x, low, false, CLEAR);
  const t = v.time * 0.9;
  v.b.sprite(v.s(t % 4 < 2.6 && Math.floor(t * 3) % 2 ? 'fw-bark-1' : 'fw-bark-0'), px + 26, deck - 13);
};

const harbour = (v: View): void => {
  if (v.water < 0) return;
  v.b.alpha(clamp01(v.river * 9));
  v.sights(HILL, 130, (name, x) => {
    v.b.fog(v.fog * 0.9).above();
    v.b.sprite(v.s(name), v.X(x), v.water + 10);
  });
  v.sights(MOORED, 130, (name, x) => float(v, name, x, name === 'fw-ship' ? 16 : 22));
  // The fleet: some at anchor, some just coming in with their lamps still lit.
  const middle = v.left + v.width / 2;
  v.each(150, 120, (x, h, k) => {
    if (k % 3 === 0 && h % 4 === 0) return;
    const home = (h >>> 7) % 3 === 0;
    const at = x + ((h >>> 3) % 50) + (home ? Math.round((x - middle) * 0.14) : 0);
    float(v, `fw-boat-${h % 4}`, at, 14 + ((h >>> 9) % 4) * 7, home || (h & 32) > 0);
    if (k % 4 === 0) v.hear('gulls', at, 7);
  });
  v.sights(FLOATS, 110, (_, x) => choir(v, x));
};

/** Column and row of the lighthouse lamp in the sky strip, or a column of -1 if the strip has none. */
let lamp: readonly [x: number, y: number] | null = null;
const LAMP = 0xffe9a8;

const findLamp = (v: View): readonly [number, number] => {
  const s = v.s('sky-bay');
  const { bmp } = v.atlas;
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (bmp.mat(s.u + x, s.v + y) === MAT.glow && bmp.get(s.u + x, s.v + y) === LAMP) return [x + 1, y + 1];
  return [-1, 0];
};

/** The light on the prison island. Its beam turns once in twelve seconds; when it points at us, the lamp flares. */
const lighthouse = (v: View): void => {
  if (!v.atlas.has('sky-bay')) return;
  const s = v.s('sky-bay');
  lamp ??= findLamp(v);
  if (lamp[0] < 0) return;
  const a = (v.time / 12) * Math.PI * 2;
  const reach = Math.cos(a) * 120;
  const wide = 2 + 7 * Math.abs(Math.cos(a));
  const y = v.row - s.h + lamp[1];
  for (let x = Math.floor(v.left / s.w) * s.w + lamp[0]; x < v.left + v.width + 120; x += s.w) {
    const px = v.X(x);
    if (px < -120 || !v.here(x)) continue;
    v.hear('foghorn', x, 16);
    v.b.pen().above().glow(1).add(1).ink(0xffe9b8, 0.045);
    // Bright near the lamp, lost in the air further out.
    for (const k of [1, 0.86, 0.72, 0.58, 0.44, 0.3, 0.16]) v.b.quad(px, y - 1, px + reach * k, y - wide * k, px + reach * k, y + wide * k, px, y + 1);
    v.b.ink(0xffe9b8, 0.25 + 0.5 * Math.max(0, Math.sin(a)) ** 8);
    v.b.rect(px - 2, y - 2, 4, 4);
  }
};

const BEATS = [0, 1, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0] as const;

/** A string of pelicans low over the water, each in the wind of the one before. */
const pelicans = (v: View): void => {
  const middle = v.left + v.width / 2;
  v.sights([['', 60], ['', 370], ['', 600]], 500, (_, x) => {
    const fly = x + (x - middle) * 0.5;
    for (let i = 0; i < 4; i++) {
      const beat = BEATS[(Math.floor(v.time * 6) - i * 2 + 1200) % BEATS.length]!;
      v.put(`fw-pelican-${beat}`, fly + i * 30, 92 + i * 6 + Math.round(Math.sin(v.time + i * 0.8) * 3), true);
    }
  });
};

// ------------------------------------------------------------------------------------------ on the street

/** Metres to look around for a good place. Two neighbours in the list are 62 apart at least, so they never end up in front of each other. */
const TRIES = [0, 4, -4, 8, -8, 12, -12, 16, -16, 20, -20, 24, -24] as const;

/** The lowest level piece of pavement near `x` without a gap or anything else to look at, `half` pixels to both sides: down in a valley tall things fit into the picture. NaN if there is none. */
const site = (v: View, x: number, half: number): number => v.once(`${x}:${half}`, () => {
  const { ground, features } = v.track;
  let best = NaN;
  let low = Infinity;
  for (const d of TRIES) {
    const m = x / PPM + d;
    const w = half / PPM;
    let lo = Infinity;
    let hi = -Infinity;
    let gap = false;
    for (let i = -3; i <= 3; i++) {
      const q = m + (i * w) / 3;
      gap ||= ground.isGap(q);
      const y = ground.y(q);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    if (gap || hi - lo > 3.4 || lo >= low) continue;
    if (features.some((f) => (f.kind === 'loop' || f.kind === 'roof' || f.kind === 'awning' || f.kind === 'scaffold' || f.kind === 'gap') && f.x0 < m + w && f.x1 > m - w)) continue;
    best = Math.round(m * PPM);
    low = lo;
  }
  return best;
});

/** Stands something wide on a level base of stone. Gives back its row. */
const seat = (v: View, x: number, half: number, lift = 24): number => {
  let top = Infinity;
  for (let i = -4; i <= 4; i++) top = Math.min(top, v.road(x + (i * half) / 4, lift));
  v.b.ink(0x6d6478);
  for (let q = -half; q < half; q += 8) {
    const y = v.road(x + q + 4, lift - 2);
    if (y > top) v.b.rect(v.X(x + q), top, Math.min(8, half - q), y - top);
  }
  v.b.ink(0xb3a7a4).rect(v.X(x - half), top, half * 2, 1);
  v.b.ink(0xffffff);
  return top;
};

const HERD = 7;

const carousel = (v: View, x: number): void => {
  const y = seat(v, x, 70);
  const px = v.X(x);
  const s = v.s('fw-carousel');
  v.b.sprite(s, px, y);
  v.r.lights.sprite(s, px, y);
  // Far horses first. They slow down at the sides, as things do that go round.
  for (const back of [true, false]) {
    for (const [floor, wide] of [[12, 50], [53, 46]] as const) {
      for (let i = 0; i < HERD; i++) {
        const a = v.time * 0.7 + (i / HERD) * Math.PI * 2 + floor;
        if (Math.sin(a) < 0 !== back) continue;
        const hx = px - Math.round(Math.cos(a) * wide);
        if (back && Math.abs(hx - px) < 30) continue;
        const up = floor + (back ? 3 : 0) + Math.round(Math.sin(v.time * 3 + i * 2.1) * 1.5);
        v.b.fog(v.fog + (back ? 0.22 : 0)).ink(0xf6d383);
        v.b.rect(hx, y - floor - 25, 1, 26);
        v.b.ink(0xffffff).sprite(v.s(`fw-horse-${i % 3}`), hx, y - up, back);
      }
    }
  }
  v.b.fog(v.fog);
};

/** End of the line: the car has no reverse gear, so two men lean on it until it points up the hill again. */
const turntable = (v: View, x: number): void => {
  const y = seat(v, x, 76, 26);
  const px = v.X(x);
  v.b.sprite(v.s('fw-turntable'), px, y + 4);
  const a = v.time * 0.32;
  const side = Math.cos(a);
  const name = side > 0 ? 'cable-car' : 'cable-car-left';
  const men = side > 0 ? 1 : -1;
  const s = v.atlas.has(name) ? v.s(name) : null;
  const reach = s ? Math.round((s.w / 2) * Math.abs(side)) : 18;
  if (s && Math.abs(side) > 0.34) v.b.stretch(s, px - reach, y - s.h + 2, reach * 2, s.h);
  else v.b.sprite(v.s('fw-car-end'), px, y + 3);
  const at = Math.max(24, reach + 9);
  v.b.sprite(v.s(v.frame('fw-grip-a', 4, 5)), px - men * at, y + 6, men < 0);
  v.b.sprite(v.s(v.frame('fw-grip-b', 4, 5)), px + men * at, y + 1, men > 0);
};

/** Rows between the pavement and the posts as they are drawn, so that a stall fits under the board. */
const RAISE = 20;

const morning = (v: View, x: number): void => {
  const s = v.s('fw-morning');
  let top = Infinity;
  for (const q of [-77, 0, 77]) top = Math.min(top, v.road(x + q, 22) - RAISE);
  const px = v.X(x);
  v.b.ink(0xe2ddcf);
  for (const q of [-77, 77]) v.b.rect(px + q - 3, top - 2, 6, Math.max(0, v.road(x + q, 20) - top + 2));
  v.b.ink(0xffffff).sprite(s, px, top);
  v.r.lights.sprite(s, px, top);
};

const sign = (v: View, x: number): void => {
  const s = v.s('fw-wheel');
  const y = v.road(x, 24);
  v.b.sprite(s, v.X(x), y);
  v.r.lights.sprite(s, v.X(x), y);
};

/** The stalls have their backs to the houses: too wide for the kerb, where in a valley their corners would reach into the road. */
const stall = (name: string) => (v: View, x: number): void => {
  const y = seat(v, x, 39);
  v.b.sprite(v.s(v.frame(name, 3, 4)), v.X(x), y);
};
const CRABS = stall('fw-stand-crab');
const SOUP = stall('fw-stand-soup');

const SIGHTS = [
  [sign, 62, 20],
  [CRABS, 130, 39],
  [SOUP, 197, 39],
  [CRABS, 370, 39],
  [SOUP, 545, 39],
  [CRABS, 612, 39],
  [carousel, 270, 70],
  [turntable, 470, 76],
] as const;
/** Metres before the end of the place. */
const LAST = 46;

const stand = (v: View, metres: number, half: number, draw: (v: View, x: number) => void): void => {
  v.sights([['', metres]], 520, (_, x) => {
    const at = site(v, x, half);
    if (at > v.left - 100 && at < v.left + v.width + 100) draw(v, at);
  });
};

/** The big ones stand in the open, with the harbour behind them. In front of the others there is nothing in the way. */
const plots = (v: View): void => {
  // Claimed long before they are seen: animals look for a free place 125 metres ahead, and fill the pavement there.
  for (const [draw, metres, half] of SIGHTS) {
    v.sights([['', metres]], 2200, (_, x) => {
      const at = site(v, x, half);
      // A stall hides more of a house than it leaves: it stands on the open quay as well.
      const wide = draw === sign ? 62 : draw === CRABS || draw === SOUP ? half + 24 : half + 8;
      v.claim(at - wide, at + wide, true);
    });
  }
  v.sights([['', Math.round(v.length) - LAST]], 2200, (_, x) => {
    const at = site(v, x, 80);
    v.claim(at - 96, at + 96, true);
  });
};

const street = (v: View): void => {
  for (const [draw, metres, half] of SIGHTS) stand(v, metres, half, draw);
  stand(v, Math.round(v.length) - LAST, 80, morning);
};

/** The first streetcars of the day, older than anybody on them: one goes our way, slower than we do, and one comes towards us. */
const road = (v: View): void => {
  const rider = v.rider * PPM;
  v.sights([['streetcar-cream', 175], ['streetcar-green-left', 590]], 900, (name, x) => {
    if (v.atlas.has(name)) v.vehicle(name, x + (rider - x) * (name.endsWith('left') ? -0.35 : 0.5));
  });
};

/** Fisherman's Wharf: crab pots, sea lions, sourdough, and the first streetcar of the day. */
export const WHARF: Place = {
  dressing: {
    lamp: 'lamp-golden', lampEvery: 27, trees: [], treeChance: 0,
    props: [['fw-pots', 3], ['fw-barrels', 3], ['bench', 2], ['bike-rack', 1.5]],
    propChance: 0.34,
    people: [...PEOPLE, ['fw-fisher', 4], ['fw-baker', 3.5], ['fw-chips', 3.5]], crowd: 0.42,
    parked: [], parkedChance: 0,
    critters: [['gull', 6], ['cat', 1]],
    overhead: 'none',
    drift: 0, driftColors: [0xffffff], street: 'JEFFERSON ST', deck: [0xb56b5c, 0x9a5850],
  },
  hour: {
    name: 'DAWN',
    sky: [0x586ba6, 0x9088bb, 0xd2a2bd, 0xf3bdb2, 0xfce0c4],
    light: [0.9, 0.81, 0.87], lift: [0.03, 0.016, 0.045], haze: 0xe4b3b7, fog: [0.46, 0.34, 0.2, 0.06],
    sun: [0.62, 0.95, 13, 0.55], sunColor: 0xffe9cd, halo: 0xffc3b0, moon: [0.16, 0.24, 11, 0.45], stars: 0.2,
    windows: 0.4, neon: 0.6, lamps: 0.6, water: 0x57628f, glint: 0xffe2d2, sparkle: 0.7,
    cloud: [0.98, 0.8, 0.88], clouds: 0.8, hero: [1.0, 0.95, 0.98], rim: [0.07, 0.03, 0.05], night: 0.25, ground: [66, 64, 40],
  },
  line: 0x3f8fb8, arrival: 'DAWN',
  weather: { clear: 6, fog: 4 },
  strewn: { leaves: 0, scraps: 0.06, leaf: [mix(C.park, C.mint, 0.5)], scrap: PAPER },
  water: 'river',
  cars: ['ride-pickup', 'ride-woody', 'ride-camper'],
  scenery: { plots, sky: lighthouse, back: harbour, mid: pelicans, street, road },
};

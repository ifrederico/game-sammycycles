/**
 * The noises of the ride-out: slapstick, so every one of them is soft, round and a little silly. Pitched ones are written in the
 * C major pentatonic like all the others (see sfx.ts); the game moves them to the chord of the moment.
 */
import { Shot, N, air, bell, exp, ring, rub, struck, sweep, thump, tick, tone, vowel } from './kit.ts';
import type { Curve } from './kit.ts';
import { HORNS, WHISTLE, cowbell, pan, timbale } from './latin.ts';
import { nn } from './score.ts';
import type { SfxDef } from './sfx.ts';
import { SR, TAU, VOICES, chip, clap, clav, db, epiano, eq1, kick, lufs, metal, noiseLoop, pad, phrase, place, roundBass, snare, toDb, tom } from './synth.ts';
import type { Rng } from './synth.ts';

/**
 * How many takes, the gain in the game, and how loud each of them has to come out: LU over the music, half way between good
 * headphones and the speaker of a phone, which plays nothing below 350 Hz. The renderer brings every take there (`settle`).
 */
const TABLE: Record<string, readonly [count: number, gain: number, level: number]> = {
  'ro-raise': [3, 0.8, 0.8], 'ro-grab': [8, 0.55, -3.3], 'ro-swing': [12, 0.55, -4], 'ro-shove': [4, 0.8, -5], 'ro-paper': [4, 0.9, -5], 'ro-bread': [4, 0.9, -5.5],
  'ro-umbrella': [3, 0.8, -4.5], 'ro-fish': [4, 0.9, -1.5], 'ro-noodle': [4, 0.8, -4], 'ro-splash': [3, 0.6, -3], 'ro-yum': [4, 0.4, -1.8],
  'ro-oof': [6, 0.6, -2], 'ro-whoa': [4, 0.6, -2], 'ro-eww': [4, 0.4, -4], 'ro-pick': [4, 0.45, -4.5], 'ro-steal': [3, 0.5, -3], 'ro-break': [5, 0.7, -2.5],
  'ro-bump': [2, 0.9, -1.5], 'ro-horn': [4, 0.6, -0.8], 'ro-bell': [4, 0.6, -1.2], 'ro-door': [3, 1.2, 1], 'ro-close': [4, 0.4, -6], 'ro-ramp': [3, 0.7, -5], 'ro-block': [1, 0.7, -2.5],
  'ro-cheer': [4, 0.6, -1.5], 'ro-count': [1, 0.6, -4], 'ro-turn': [2, 0.6, -5], 'ro-go': [1, 0.8, -1], 'ro-finish': [1, 0.85, 0], 'ro-late': [1, 0.7, -2.5], 'ro-lap': [1, 0.4, -5], 'ro-scrape': [1, 0.3, -11], 'ro-dizzy': [2, 0.4, -6],
};
/** Noise and crowds hide what is saved on them. */
const ROUGH: ReadonlySet<string> = new Set(['ro-scrape', 'ro-dizzy', 'ro-cheer']);
export const RO_DEFS: Record<string, SfxDef> = Object.fromEntries(Object.entries(TABLE).map(([k, [count, gain]]) => [k, { count, gain, ...(ROUGH.has(k) ? { q: 8 } : {}), ...(k === 'ro-scrape' ? { loop: 1.28 } : {}) }]));

/** Steel pan, one note per file: moving up through the pack climbs a scale. */
export const RO_NOTES: Record<string, { midi: number[]; gain: number }> = {
  'ro-place': { midi: [62, 67, 72, 77, 82, 87], gain: 0.5 },
};
const PLACE_LEVEL = -2;

/** Loudest 150 ms, K-weighted. */
function impact(x: Float32Array): number {
  const w = Math.round(0.15 * SR), hop = Math.round(0.03 * SR);
  let best = -120;
  for (let a = 0; a === 0 || a + w <= x.length; a += hop) {
    const y = new Float32Array(w);
    y.set(x.subarray(a, Math.min(x.length, a + w)));
    best = Math.max(best, lufs({ l: y, r: y }));
  }
  return best;
}

/** Brings a take to its place in the mix. Tips that would only keep the limiter busy are pressed together, softly. */
export function settle(name: string, x: Float32Array): Float32Array {
  const [gain, level] = name in RO_NOTES ? [RO_NOTES[name]!.gain, PLACE_LEVEL] : [TABLE[name]![1], TABLE[name]![2]];
  const small = (y: Float32Array): Float32Array => { const z = y.slice(); eq1(z, [['hp', 350, 0.7], ['hp', 350, 0.7]], false); return z; };
  for (let i = 0; i < 5; i++) {
    const k = db(level - 16 - toDb(gain) - (impact(x) + impact(small(x))) / 2);
    for (let n = 0; n < x.length; n++) {
      const v = x[n]! * k, a = Math.abs(v);
      x[n] = a < 0.42 ? v : Math.sign(v) * (0.42 + 0.32 * Math.tanh((a - 0.42) / 0.32));
    }
  }
  return x;
}

/** The notes one remembers of each tuned effect. The shout at the green light and the last chord at the river are always in the key of their part. */
export const RO_NOTES_IN: Record<string, number[]> = {
  'ro-pick': [79, 84, 91], 'ro-lap': [67, 79], 'ro-horn': [60, 64, 67], 'ro-bell': [79, 84], 'ro-steal': [67, 69, 72, 76], 'ro-block': [48, 60, 64, 67, 72, 74, 79],
};

export const RO_TUNED = /^ro-(pick|steal|horn|bell|block|place|go|finish|late|lap)$/;

/** A drop of water: a bubble that closes, and so goes up. */
const drop = (r: Rng, f: number): Float32Array => tone('sine', 0.03 + 0.03 * r(), sweep(f, f * 1.8), bell(1.2));

/** Many people at once, each with a voice, a vowel and a moment of their own. */
function people(r: Rng, len: number, n: number, rise: number): Float32Array {
  const s = new Shot(len + 0.3, r);
  for (let k = 0; k < n; k++) {
    const low = k % 2 === 0;
    const f = (low ? 150 : 270) * (0.85 + 0.5 * r());
    const at = 0.22 * r() ** 1.5 * len;
    const d = (len - at) * (0.6 + 0.4 * r());
    const [a, b] = [[[620, 1100], [760, 1250]], [[480, 900], [700, 1150]], [[380, 780], [640, 1080]]][k % 3]! as [[number, number], [number, number]];
    s.add(vowel(r, d, (t, u) => f * (1 + rise * Math.sin(Math.PI * Math.min(1, u * 1.15)) ) * (1 + 0.012 * Math.sin(TAU * (4.6 + k * 0.13) * t)), (_, u) => Math.min(1, u * 7) * (1 - u) ** 0.9, a, b, 0.2), at, 0.5 / Math.sqrt(n));
  }
  return s.x;
}

/** Two fingers in the mouth. */
const whistle = (r: Rng, len: number, f0: number, f1: number): Float32Array => {
  const f: Curve = (_, u) => (u < 0.45 ? f0 * (f1 / f0) ** (u / 0.45) : f1 * (0.62 / 1) ** ((u - 0.45) / 0.55));
  const g: Curve = (_, u) => Math.min(1, u * 12) * Math.min(1, (1 - u) * 6);
  return new Shot(len, r).add(tone('sine', len, f, g), 0, 0.5).add(air(r, len, f, g, 9), 0, 0.5).x;
};

/** What a rider says when something soft hits them: a mouth that closes. */
const oof = (r: Rng, f: number, from: readonly [number, number], to: readonly [number, number], len = 0.16): Float32Array =>
  new Shot(len + 0.08, r).add(vowel(r, len, (_, u) => f * (1.15 - 0.45 * u), (_, u) => Math.min(1, u * 14) * (1 - u) ** 1.1, from, to, 0.18), 0, 1)
    // The f, which is only lips and breath.
    .add(air(r, 0.1, sweep(3600, 2500), bell(0.9), 0.7), len - 0.06, 0.16).x;

/** The tail of a fish, which has not understood yet. */
const flap = (r: Rng, f: number): Float32Array => new Shot(0.09, r).add(air(r, 0.07, sweep(2500, 800), exp(0.013), 0.7), 0, 1).add(tone('tri', 0.06, sweep(f, f * 0.55), exp(0.016)), 0, 0.6).x;

/** What riders say when something soft hits them: a kid, somebody's grandmother, a cook, two who protest and one who has to laugh. */
const OOF: ((r: Rng) => Float32Array)[] = [
  (r) => oof(r, 330, [760, 1300], [360, 860], 0.2),
  (r) => vowel(r, 0.32, (t, u) => 430 * (0.92 + 0.3 * Math.sin(Math.PI * u ** 0.8)) * (1 + 0.02 * Math.sin(TAU * 7 * t)), (_, u) => Math.min(1, u * 12) * (1 - u) ** 0.8, [360, 900], [330, 760], 0.14),
  (r) => oof(r, 128, [540, 980], [330, 740], 0.24),
  (r) => vowel(r, 0.26, (_, u) => 235 * (1 + 0.35 * Math.sin(Math.PI * u ** 0.7)), (_, u) => Math.min(1, u * 14) * (1 - u) ** 0.7, [560, 1500], [320, 2250], 0.12),
  (r) => vowel(r, 0.24, (t, u) => 172 * (1.2 - 0.35 * u) * (1 + 0.05 * Math.sin(TAU * 19 * t)), (_, u) => Math.min(1, u * 14) * (1 - u), [640, 1180], [430, 980], 0.2),
  (r) => new Shot(0.42, r).add(oof(r, 250, [700, 1250], [560, 1050], 0.13), 0, 1).add(oof(r, 285, [720, 1300], [560, 1050], 0.12), 0.14, 0.9).add(oof(r, 245, [720, 1300], [560, 1050], 0.12), 0.27, 0.65).x,
];

export const RO_MAKE: Record<string, (r: Rng, v: number) => Float32Array> = {
  // Somebody lifts a hand against him, and half a second later it comes down: a breath on one, on two, and the third is the blow.
  'ro-raise': (r, v) => {
    const f = [440, 392, 494][v]!;
    const grow: Curve = (_, u) => (0.12 + 0.88 * u ** 1.4) * (0.62 + 0.38 * Math.cos(TAU * 2 * u));
    const up: Curve = (t, u) => f * 2 ** (1.3 * u ** 1.25) * (1 + 0.014 * u * Math.sin(TAU * 9 * t));
    return new Shot(0.466, r).add(air(r, 0.466, sweep(700, 2700), grow, 1.5), 0, 1.1).add(tone('tri', 0.466, up, grow), 0, 0.62).add(tone('reed', 0.466, up, grow), 0, 0.15).x;
  },
  // What is in that hand, before it is used: a sleeve, a newspaper, crust, the catch of an umbrella, something wet, foam, a pint of water, sugar.
  'ro-grab': (r, v) => {
    const s = new Shot([0.16, 0.24, 0.2, 0.22, 0.26, 0.2, 0.26, 0.2][v]!, r);
    const crackle = (n: number, f: number, gap: number, g: number, t = 0): void => { for (let k = 0; k < n; k++) { s.add(air(r, 0.018, sweep(f * (0.8 + 0.5 * r()), f * 0.7), exp(0.004), 1.1), t, g * (0.5 + 0.6 * r())).add(tick(r, f * (0.45 + 0.3 * r()), 0.003), t, 0.3 * g * (0.5 + 0.5 * r())); t += gap * (0.5 + r()); } };
    if (v === 0) s.add(air(r, 0.1, sweep(700, 1700), (t, u) => bell(1)(t, u) * (0.6 + 0.4 * Math.sin(TAU * 44 * t)), 0.9), 0, 0.9).add(thump(r, 230, 150, 0.014, 0.8, 0.6), 0.06, 0.6);
    if (v === 1) crackle(13, 3100, 0.014, 1);
    if (v === 2) { for (const [t, f] of [[0, 640], [0.05, 760]] as const) s.add(struck(0.1, [[f, 0.7, 0.018], [f * 1.9, 0.5, 0.011]], r, 0.8), t, 0.8); crackle(6, 2400, 0.018, 0.7, 0.02); }
    if (v === 3) s.add(tick(r, 1750, 0.007), 0, 0.8).add(tick(r, 2300, 0.006), 0.045, 0.7).add(air(r, 0.12, sweep(420, 1300), (_, u) => u ** 1.3 * Math.min(1, (1 - u) * 8), 0.9), 0.05, 1.1);
    if (v === 4) s.add(flap(r, 520), 0, 0.9).add(flap(r, 430), 0.085, 0.7).add(drop(r, 700), 0.05, 0.5).add(drop(r, 980), 0.14, 0.5).add(drop(r, 620), 0.18, 0.4);
    if (v === 5) s.add(rub(r, 0.15, (_, u) => 400 * (1 + 0.8 * u), (_, u) => Math.min(1, u * 8) * (1 - u) ** 0.6, 38, 0.25), 0, 1).add(thump(r, 260, 170, 0.014, 0.4, 0.6), 0, 0.4);
    if (v === 6) { s.add(rub(r, 0.09, (_, u) => 760 * (1 - 0.25 * u), bell(0.8), 60, 0.2), 0, 0.5); for (const [t, a, b] of [[0.02, 230, 440], [0.12, 420, 250], [0.19, 280, 480]] as const) s.add(tone('sine', 0.075, sweep(a, b), bell(1)), t, 0.8).add(tone('sine', 0.05, sweep(a * 2.2, b * 2.2), bell(1)), t + 0.01, 0.3); }
    if (v === 7) { crackle(7, 2700, 0.012, 0.8); s.add(air(r, 0.13, sweep(2600, 1500), (_, u) => Math.min(1, u * 6) * (1 - u) ** 1.4, 0.8), 0.03, 0.5); }
    return s.eq([['lp', 6200, 0.6]]).x;
  },
  // An arm goes through the air, and one hears what it holds. Two takes each: a sleeve, pages that flutter, a heavy loaf, cloth and ribs, a wet one, and a hollow tube that sings.
  'ro-swing': (r, v) => {
    const k = v >> 1, b = v & 1, z = b ? 0.9 : 1;
    const s = new Shot([0.22, 0.3, 0.38, 0.4, 0.46, 0.36][k]!, r);
    const arc = (len: number, lo: number, hi: number, q: number, tremble = 0, p = 0.72): Float32Array =>
      air(r, len, (_, u) => z * (lo + (hi - lo) * Math.sin(Math.PI * u ** (p + 0.08 * b))), (t, u) => Math.sin(Math.PI * u ** 0.66) ** 1.7 * (1 - (tremble ? 0.62 : 0) * (0.5 + 0.5 * Math.cos(TAU * tremble * t))), q);
    if (k === 0) s.add(arc(0.19, 420, 1350, 1.4), 0, 1).add(arc(0.17, 900, 1900, 0.9, 41), 0.01, 0.5);
    if (k === 1) s.add(arc(0.25, 1100, 2700, 1.1, 36 + 5 * b), 0, 1.2).add(arc(0.21, 420, 1100, 1.6), 0, 0.5);
    if (k === 2) s.add(arc(0.33, 230, 860, 1.7), 0, 1.2).add(tone('tri', 0.3, (_, u) => z * (170 + 120 * Math.sin(Math.PI * u ** 0.8)), (_, u) => Math.sin(Math.PI * u ** 0.7) ** 2), 0.02, 0.32).add(tick(r, 1500, 0.004), 0.2, 0.16).add(tick(r, 1900, 0.004), 0.25, 0.12);
    if (k === 3) { s.add(arc(0.34, 280, 1150, 1.2, 23 + 3 * b), 0, 1.2); for (let i = 0; i < 7; i++) s.add(tick(r, 1450 + 350 * r(), 0.006), 0.05 + 0.034 * i, 0.22 * Math.sin((Math.PI * (i + 1)) / 8)); }
    if (k === 4) {
      s.add(arc(0.33, 220, 820, 1.4), 0, 1.1).add(vowel(r, 0.3, (_, u) => z * (120 + 60 * Math.sin(Math.PI * u)), (_, u) => Math.sin(Math.PI * u ** 0.75) ** 2, [330, 720], [520, 1250], 0.75), 0.02, 0.9);
      for (let i = 0; i < 5; i++) s.add(drop(r, 700 + 900 * r()), 0.17 + 0.05 * i + 0.02 * r(), 0.22 - 0.03 * i);
    }
    if (k === 5) {
      const f: Curve = (t, u) => z * (430 + 270 * Math.sin(Math.PI * u ** 0.75)) * (1 + 0.012 * Math.sin(TAU * 17 * t)), g: Curve = (_, u) => Math.sin(Math.PI * u ** 0.7) ** 1.6;
      s.add(tone('sine', 0.32, f, g), 0, 0.5).add(tone('sine', 0.32, (t, u) => 2 * f(t, u), g), 0, 0.2).add(air(r, 0.32, f, g, 5), 0, 1.3);
    }
    return s.x;
  },
  // Two hands on a padded jacket.
  'ro-shove': (r, v) => new Shot(0.34, r).add(thump(r, [180, 165, 195, 172][v]!, [92, 84, 100, 88][v]!, 0.034, 0.9, 0.7), 0, 0.7)
    .add(air(r, 0.12, sweep([1250, 1100, 1400, 1180][v]!, 480), exp(0.026), 0.8), 0.003, 1.5).add(air(r, 0.14, sweep(2100, 1300), (t, u) => bell(1)(t, u) * (0.6 + 0.4 * Math.sin(TAU * 46 * t)), 0.9), 0.05, 0.3)
    .add(tone('tri', 0.1, sweep([420, 380, 460, 400][v]!, 210), exp(0.026)), 0, 0.55).x,
  // A rolled newspaper is a drum: a slap, a short hollow note, and the pages settle.
  'ro-paper': (r, v) => {
    const f = [430, 390, 480, 410][v]!;
    const s = new Shot(0.36, r);
    s.add(air(r, 0.08, sweep(2700, 1100), exp(0.015), 0.7), 0, 1.5).add(struck(0.16, [[f, 0.8, 0.034], [f * 2.02, 0.55, 0.022], [f * 3.05, 0.25, 0.012]], r, 0.6), 0, 0.95);
    let t = 0.035;
    for (let k = 0; k < 6; k++) { s.add(air(r, 0.028, sweep(2100 + 1200 * r(), 1400), exp(0.007), 1), t, 0.32 * 0.8 ** k); t += 0.018 + 0.022 * r(); }
    return s.add(thump(r, 200, 120, 0.02, 0.2, 0.3), 0, 0.4).x;
  },
  // Crust breaks in three places, and the crumbs fly.
  'ro-bread': (r, v) => {
    const s = new Shot(0.55, r);
    const f = [680, 600, 760, 640][v]!;
    for (const [t, g] of [[0, 1], [0.011 + 0.003 * v, 0.85], [0.028, 0.6]] as const) s.add(struck(0.12, [[f * (1 + 0.3 * r()), 0.75, 0.02], [f * 1.9, 0.55, 0.012], [f * 3.2, 0.25, 0.006]], r, 1), t, g).add(air(r, 0.04, sweep(3000, 1300), exp(0.009), 0.9), t, 1.1 * g);
    let t = 0.06;
    for (let k = 0; k < 14; k++) { s.add(tick(r, 1300 + 1500 * r(), 0.003), t, 0.55 * 0.87 ** k * (0.6 + 0.6 * r())).add(air(r, 0.016, sweep(3500, 2200), exp(0.0035), 1), t, 0.34 * 0.87 ** k); t += 0.012 + 0.032 * r(); }
    return s.add(thump(r, 210, 120, 0.024, 0.3, 0.5), 0, 0.5).eq([['lp', 6200, 0.6]]).x;
  },
  // The catch, a sail that fills, eight ribs that tremble.
  'ro-umbrella': (r, v) => {
    const s = new Shot(0.62, r);
    s.add(tick(r, 1900, 0.006), 0, 0.5).add(air(r, 0.05, sweep(400, 1500, 0.7), (_, u) => u ** 1.4, 1), 0, 0.7);
    s.add(thump(r, [160, 145, 172][v]!, [84, 76, 90][v]!, 0.045, 1.2, 0.8), 0.04, 0.7).add(air(r, 0.24, sweep([1150, 1000, 1280][v]!, 430), exp(0.055), 0.7), 0.04, 2);
    s.add(tone('tri', 0.16, sweep([470, 420, 520][v]!, 190), exp(0.035)), 0.04, 0.7);
    s.add(tone('reed', 0.3, (t) => 330 * (1 + 0.1 * Math.exp(-t / 0.08) * Math.sin(TAU * 21 * t)), (t, u) => exp(0.07)(t, u) * (0.55 + 0.45 * Math.sin(TAU * 21 * t))), 0.055, 0.3);
    return s.verb(0.08, 0.5, 2600).x;
  },
  // Flat, wet and enormous. Then its tail, and once more from the houses.
  'ro-fish': (r, v) => {
    const s = new Shot(1.05, r);
    const f = [520, 460, 580, 420][v]!;
    const slap = (t: number, g: number, dull: number): void => {
      s.add(air(r, 0.2, sweep(3100 * dull, 850 * dull), (x) => Math.min(1, x / 0.0012) * (0.75 * Math.exp(-x / 0.011) + 0.45 * Math.exp(-x / 0.052)), 0.6), t, 2.4 * g);
      s.add(tone('tri', 0.17, (x) => f * (0.34 + 0.66 * Math.exp(-x / 0.028)), exp(0.036)), t, 0.66 * g);
      s.add(vowel(r, 0.15, (_, u) => f * 0.42 * (1.25 - 0.55 * u), (_, u) => Math.min(1, u * 20) * (1 - u) ** 1.3, [980 * dull, 1700 * dull], [380, 850], 0.5), t + 0.004, 1.1 * g);
    };
    slap(0, 1, 1);
    let t = [0.092, 0.105, 0.08, 0.115][v]!;
    for (let k = 0; k < [3, 2, 4, 3][v]!; k++) { s.add(flap(r, f * (0.9 + 0.2 * r())), t, 0.62 * 0.74 ** k); t += 0.058 * 0.92 ** k + 0.008 * r(); }
    slap(0.42, 0.15, 0.42);
    for (let k = 0; k < 7; k++) s.add(drop(r, 600 + 1100 * r()), 0.1 + 0.42 * r(), 0.2 * r());
    return s.add(thump(r, 190, 85, 0.04, 0.6), 0, 0.42).eq([['peak', 1350, 1.5, 0.7]]).drive(1.3).x;
  },
  // Foam on a helmet: it gives, springs back and wobbles itself quiet.
  'ro-noodle': (r, v) => {
    const f = [277, 311, 247, 294][v]!;
    const wob = (k: number): Curve => (t) => f * k * (1 + 0.75 * (1 - Math.exp(-t / 0.035))) * (1 + 0.21 * Math.exp(-t / 0.17) * Math.sin(TAU * [16, 18, 14, 15][v]! * t));
    return new Shot(0.66, r).add(tone('tri', 0.55, wob(1), exp(0.13)), 0, 0.7).add(tone('sine', 0.45, wob(2), exp(0.09)), 0, 0.42).add(tone('reed', 0.4, wob(1), exp(0.07)), 0, 0.16)
      .add(thump(r, 220, 130, 0.022, 0.5, 0.6), 0, 0.6).add(air(r, 0.07, sweep(1000, 450), exp(0.018), 0.9), 0, 1).x;
  },
  // The skin snaps, and a pint of water has nowhere to go.
  'ro-splash': (r, v) => {
    const s = new Shot(0.72, r);
    s.add(air(r, 0.03, sweep(3800, 1500), exp(0.004), 0.8), 0, 1).add(tone('tri', 0.06, sweep([900, 800, 1000][v]!, 260), exp(0.012)), 0, 0.7);
    s.add(air(r, 0.4, sweep(2400, 800), (t) => Math.min(1, t / 0.012) * Math.exp(-t / 0.075), 0.7), 0.006, 1.1).add(air(r, 0.25, sweep(800, 260), exp(0.055), 0.8, 'lp'), 0.006, 0.8);
    for (let k = 0; k < 16; k++) s.add(drop(r, 480 + 1500 * r()), 0.06 + 0.45 * r() ** 1.4, 0.3 * r());
    return s.x;
  },
  // A bite, and somebody is happy.
  'ro-yum': (r, v) => {
    const f = [310, 215, 390, 170][v]!;
    const s = new Shot(0.72, r);
    let t = 0;
    for (let k = 0; k < 7; k++) { s.add(air(r, 0.03, sweep(3000 + 900 * r(), 1700), exp(0.006), 1.2), t, 0.7 * 0.8 ** k).add(tick(r, 1500 + 1200 * r(), 0.003), t, 0.22 * 0.8 ** k); t += 0.009 + 0.017 * r(); }
    s.add(vowel(r, 0.42, (_, u) => f * (0.94 + 0.42 * Math.sin(Math.PI * Math.min(1, u * 1.1)) ** 1.5), (_, u) => Math.min(1, u * 9) * (1 - u) ** 0.7, [290, 950], [460, 1300], 0.06), 0.16, 1);
    return s.eq([['peak', 1500, 6, 0.6], ['lp', 5200, 0.6]]).x;
  },
  // A handle in a fist, and two notes up, or three.
  'ro-pick': (r, v) => {
    const s = new Shot(0.5, r);
    s.add(air(r, 0.07, sweep(900, 2600), bell(1), 1.4), 0, 0.5).add(thump(r, 240, 160, 0.014, 0.6, 0.5), 0.035, 0.4);
    [[79, 84], [79, 84], [84, 91], [79, 84, 91]][v]!.forEach((m, i) => s.add(pan(m, 0.18 + 0.1 * i, 0.8), 0.03 + 0.07 * i, 0.6).add(clav(m - (v === 1 ? 24 : 12), 0.08, 0.8, r), 0.03 + 0.07 * i, 0.4));
    return s.verb(0.1, 0.5).x;
  },
  // Got it! Something for a clavinet with its nose in the air.
  'ro-steal': (r, v) => {
    const s = new Shot(0.95, r);
    const tune = ([
      [[0, 67, 0.08], [0.1, 69, 0.08], [0.2, 72, 0.13], [0.35, 69, 0.07], [0.45, 76, 0.24]], [[0, 76, 0.07], [0.09, 72, 0.07], [0.18, 76, 0.07], [0.29, 67, 0.12], [0.45, 72, 0.24]],
      [[0, 72, 0.12], [0.16, 72, 0.06], [0.25, 69, 0.07], [0.34, 67, 0.09], [0.45, 76, 0.24]],
    ] as [number, number, number][][])[v]!;
    for (const [t, m, d] of tune) s.add(clav(m, d, 0.95, r, { wah: 1.2, dec: 0.25 }), t, 0.7).add(roundBass(m - 24, d, 0.8, r, { decay: 0.3 }), t, 0.22).add(pan(m + 12, d, 0.6), t, 0.2);
    return s.verb(0.1, 0.5).x;
  },
  // Used up. Pages tear and float down, a loaf falls to pieces, an umbrella turns inside out, a fish slips away, and a noodle has had enough.
  'ro-break': (r, v) => {
    const s = new Shot([0.62, 0.55, 0.62, 0.6, 0.6][v]!, r);
    if (v === 0) {
      let t = 0;
      for (let k = 0; k < 20; k++) { s.add(air(r, 0.016, sweep(1500 + 130 * k, 2100 + 130 * k), exp(0.005), 1), t, 0.6 + 0.045 * k); t += 0.0145 - 0.0004 * k; }
      for (const [at, f, g] of [[0.27, 1500, 0.5], [0.4, 1150, 0.36]] as const) s.add(air(r, 0.2, sweep(f, f * 0.6), (x, u) => bell(0.8)(x, u) * (0.5 + 0.5 * Math.sin(TAU * 27 * x)), 1.2), at, g);
    }
    if (v === 1) {
      for (const [t, f, g] of [[0, 560, 1], [0.014, 690, 0.9], [0.05, 500, 0.7]] as const) s.add(struck(0.14, [[f, 0.75, 0.024], [f * 1.87, 0.55, 0.014], [f * 3.1, 0.2, 0.007]], r, 1), t, g).add(air(r, 0.05, sweep(2600, 1000), exp(0.012), 0.8), t, 1.2 * g);
      let t = 0.09;
      for (let k = 0; k < 16; k++) { const g = 0.62 * 0.88 ** k; s.add(tick(r, 1000 + 1500 * r(), 0.004), t, g * (0.6 + 0.6 * r())).add(air(r, 0.018, sweep(3000, 1900), exp(0.004), 1), t, 0.6 * g); t += 0.01 + 0.04 * r(); }
    }
    if (v === 2) {
      s.add(air(r, 0.13, sweep(420, 2000, 0.8), (_, u) => u ** 0.8 * Math.min(1, (1 - u) * 7), 1), 0, 1.5).add(tone('tri', 0.13, sweep(230, 640, 0.8), (_, u) => Math.min(1, u * 10) * (1 - u) ** 0.5), 0, 0.6);
      for (const [f, g] of [[590, 0.4], [830, 0.32], [1130, 0.2]] as const) s.add(tone('tri', 0.42, (t) => f * (1 + 0.07 * Math.exp(-t / 0.1) * Math.sin(TAU * 23 * t)) * (1 - 0.35 * t), (t, u) => exp(0.1)(t, u) * (0.6 + 0.4 * Math.sin(TAU * 23 * t))), 0.12, g);
    }
    if (v === 3) {
      s.add(tone('sine', 0.16, sweep(300, 1100, 0.8), (_, u) => Math.min(1, u * 8) * (1 - u) ** 0.5), 0, 0.7).add(vowel(r, 0.18, sweep(150, 260), (_, u) => Math.min(1, u * 8) * (1 - u) ** 0.7, [380, 800], [820, 2100], 0.6), 0, 0.9);
      for (const [t, f, g] of [[0.27, 420, 1], [0.35, 380, 0.7], [0.44, 340, 0.5]] as const) s.add(flap(r, f), t, g);
      for (let k = 0; k < 4; k++) s.add(drop(r, 600 + 800 * r()), 0.14 + 0.09 * k, 0.25);
    }
    if (v === 4) {
      const f: Curve = (t, u) => 340 * 2 ** (-1.5 * u ** 0.8) * (1 + 0.16 * (1 - u) * Math.sin(TAU * (13 - 7 * u) * t)), g: Curve = (_, u) => Math.min(1, u * 14) * (1 - u) ** 1.1;
      s.add(tone('tri', 0.56, f, g), 0, 0.9).add(tone('reed', 0.56, f, g), 0, 0.22).add(tone('sine', 0.5, (t, u) => 2 * f(t, u), g), 0, 0.35).add(air(r, 0.3, sweep(1000, 400), (_, u) => Math.min(1, u * 8) * (1 - u) ** 1.5, 1), 0.05, 0.4);
    }
    return s.eq([['lp', 6200, 0.6]]).x;
  },
  // A trunk like a mattress: it gives, it groans, and a hubcap makes up its mind.
  'ro-bump': (r, v) => {
    const s = new Shot(1.6, r);
    s.add(thump(r, 150, [64, 58][v]!, 0.07, 1.3, 1.1), 0, 0.75).add(struck(0.4, [[228, 0.6, 0.07], [391, 0.6, 0.065], [604, 0.45, 0.05], [930, 0.25, 0.032], [1410, 0.1, 0.018]], r, 0.35), 0, 0.85);
    // Springs, each with a mind of its own.
    for (let k = 0; k < 3; k++) s.add(tone('tri', 0.55, (t) => [300, 452, 607][k]! * (v ? 0.92 : 1) * (1 + 0.2 * Math.exp(-t / 0.16) * Math.sin(TAU * (9 + 1.7 * k) * t)), exp(0.12)), 0.02 + 0.012 * k, 0.34);
    const hz = [742, 655][v]!;
    let t = [0.36, 0.44][v]!;
    for (let k = 0; k < [13, 9][v]!; k++) { s.add(struck(0.2, [[hz, 0.5, 0.055], [hz * 1.51, 0.4, 0.042], [hz * 2.42, 0.25, 0.026], [hz * 3.6, 0.1, 0.014]], r, 0.12), t, 0.5 * 0.88 ** k); t += [0.17, 0.24][v]! * [0.84, 0.76][v]! ** k + 0.012; }
    return s.eq([['lp', 5600, 0.6]]).drive(1.3).x;
  },
  // A cab, a truck with a big heart, somebody with a collector's car, and the horse of the carriage.
  'ro-horn': (r, v) => {
    const s = new Shot(1.1, r);
    const blow = (t: number, len: number, hz: readonly number[], f: Curve, g = 1): void => { for (const h of hz) s.add(tone('reed', len, (x, u) => h * f(x, u), (_, u) => Math.min(1, u * 26) * (1 - 0.2 * u) * Math.min(1, (1 - u) * 14), 0.004), t, g / hz.length); };
    if (v === 0) for (const [t, d] of [[0, 0.09], [0.15, 0.2]] as const) blow(t, d, [N('e4'), N('g4')], (x) => 1 - 0.05 * Math.exp(-x / 0.012));
    if (v === 1) blow(0, 0.6, [N('g3'), N('c4'), N('e4')], (x) => 1 - 0.09 * Math.exp(-x / 0.05), 1.2);
    if (v === 2) { blow(0, 0.17, [N('c4')], (_, u) => 0.7 + 0.32 * u); blow(0.17, 0.42, [N('c4')], (x, u) => (u < 0.62 ? 1.5 : 1.5 - 0.65 * ((u - 0.62) / 0.38)) * (1 + 0.03 * Math.sin(TAU * 26 * x))); }
    if (v === 3) {
      s.add(vowel(r, 0.85, (t, u) => 620 * (1 + 0.55 * Math.sin(Math.PI * Math.min(1, u * 2.4) * 0.5) - 0.75 * u) * (1 + 0.13 * Math.sin(TAU * 11.5 * t)), (t, u) => Math.min(1, u * 9) * (1 - u) ** 0.6 * (0.7 + 0.3 * Math.sin(TAU * 11.5 * t + 1)), [900, 1900], [620, 1350], 0.3), 0, 1);
      return s.add(air(r, 0.3, sweep(420, 260), (t, u) => bell(0.8)(t, u) * (0.5 + 0.5 * Math.sin(TAU * 24 * t)), 1.2), 0.8, 1.4).eq([['lp', 3600, 0.7]]).verb(0.14, 0.7, 2600).x;
    }
    return s.eq([['peak', 1100, 4, 1.1], ['hp', 180], ['lp', 2700, 0.7]]).verb(0.16, 0.8, 2600).x;
  },
  // Somebody is coming up from behind: the bell of a kid, one that says ding-dong, a rubber ball with a horn on it, and one that has to be turned.
  'ro-bell': (r, v) => {
    const s = new Shot(1, r);
    const ding = (t: number, f: number, g: number, dec: number): void => { s.add(struck(0.7, [[f, 0.55, dec], [f * 1.006, 0.4, dec * 1.1], [f * 1.51, 0.12, dec * 0.6], [f * 2.76, 0.16, dec * 0.35]], r, 0.25), t, g); };
    if (v === 0) for (const t of [0, 0.23]) for (let k = 0; k < 5; k++) ding(t + 0.034 * k, N(k % 2 ? 'g6' : 'c6'), 0.6 + 0.1 * k, 0.07);
    if (v === 1) { ding(0, N('g6'), 1, 0.12); ding(0.17, N('c6'), 1.1, 0.17); }
    if (v === 2) for (const [t, d] of [[0, 0.1], [0.16, 0.17]] as const) {
      s.add(tone('reed', d, (x, u) => N('g4') * (1 + 0.1 * Math.exp(-x / 0.012) - 0.12 * u ** 3), (_, u) => Math.min(1, u * 18) * (1 - u) ** 0.4), t, 0.7).add(air(r, d, sweep(1500, 900), (_, u) => (1 - u) * Math.min(1, u * 10), 1.1), t, 0.7);
    }
    if (v === 3) for (let k = 0; k < 13; k++) ding(0.029 * k, N(k % 3 ? 'c6' : 'g6'), 0.3 + 0.5 * Math.sin((Math.PI * (k + 1)) / 14), k === 12 ? 0.16 : 0.05);
    return s.eq([['peak', 1200, 3, 1], ['hp', 250], ['lp', 5200, 0.7]]).verb(0.12, 0.6, 3600).x;
  },
  // Clack-clack, a hinge that wants oil, and the whole door against its stop. It is a warning, so it speaks where the band does not.
  'ro-door': (r, v) => {
    const s = new Shot(0.66, r);
    const hz = [1720, 1560, 1880][v]!;
    for (const [t, g] of [[0, 0.85], [[0.07, 0.085, 0.06][v]!, 1]] as const) s.add(struck(0.11, [[hz, 0.7, 0.014], [hz * 1.62, 0.5, 0.01], [hz * 0.43, 0.5, 0.016]], r, 0.7), t, g).add(air(r, 0.03, sweep(3200, 1500), exp(0.007), 0.8), t, 0.9 * g);
    s.add(rub(r, 0.2, (_, u) => [820, 720, 900][v]! * (1 + 0.55 * u ** 1.4), (_, u) => Math.min(1, u * 8) * (1 - u) ** 0.4, [46, 40, 52][v]!, 0.5), 0.13, 0.75);
    return s.add(thump(r, 190, 120, 0.026, 1.1, 0.8), 0.34, 0.32).add(struck(0.24, [[410, 0.34, 0.03], [690, 0.5, 0.028], [1180, 0.46, 0.022], [1990, 0.24, 0.012]], r, 0.5), 0.34, 0.85).x;
  },
  // That was close: a breath of wind along the ear.
  'ro-close': (r, v) => new Shot(0.4, r)
    .add(air(r, 0.34, (_, u) => [1050, 920, 1200, 980][v]! * (1.3 - 0.8 * u) + 350 * Math.sin(Math.PI * u), (_, u) => Math.sin(Math.PI * u ** 0.55) ** 2.2, 1.7), 0, 1)
    .add(air(r, 0.3, sweep(620, 300), (_, u) => Math.sin(Math.PI * u ** 0.6) ** 2, 1.2), 0, 0.6).x,
  // The boards have rattled under him already. The last one springs back, and then there is nothing under the wheels.
  'ro-ramp': (r, v) => {
    const s = new Shot(0.72, r);
    const k = [1, 0.92, 1.07][v]!;
    s.add(struck(0.2, [[268 * k, 0.8, 0.03], [590 * k, 0.8, 0.022], [1140 * k, 0.4, 0.012]], r, 0.4), 0, 0.95).add(thump(r, 170, 95, 0.022, 0.8, 0.7), 0, 0.45);
    for (let j = 1; j < 4; j++) s.add(struck(0.1, [[268 * k, 0.6, 0.016], [590 * k, 0.6, 0.012]], r, 0.2), 0.05 * j + 0.012 * v, 0.42 * 0.55 ** (j - 1));
    return s.add(air(r, 0.55, sweep([420, 480, 380][v]!, [2300, 2600, 2100][v]!, 0.8), (_, u) => Math.min(1, u / 0.14) * (1 - u) ** 1.3, 1.3), 0.03, 1.1).add(tone('tri', 0.34, sweep(N('g4') * k, N('g5') * k, 0.8), (_, u) => Math.min(1, u * 8) * (1 - u) ** 1.5), 0.03, 0.25).x;
  },
  // The whole block on one wheel: a breath, and then everybody.
  'ro-block': (r) => {
    const s = new Shot(3.1, r);
    const on = 0.72;
    s.add(air(r, on, sweep(400, 2500, 0.9), (_, u) => u ** 1.8 * Math.min(1, (1 - u) * 20), 1.3), 0, 0.6).add(tone('saw', on, sweep(N('c4'), N('c5')), (_, u) => u ** 1.5 * Math.min(1, (1 - u) * 20), 0.008), 0, 0.14);
    for (const [k, g] of [[6, 0.35], [7, 0.5], [7.5, 0.6]] as const) s.add(snare(r, { dec: 0.06, lp: 4800 }), (on * k) / 8, g * 0.45);
    s.add(people(r, 2, 22, 0.14), on - 0.12, 1.4);
    s.add(whistle(r, 0.42, 1700, 2500), on + 0.35, 0.14);
    for (const [k, g] of [['c4', 0.3], ['e4', 0.28], ['g4', 0.28], ['c5', 0.3], ['d5', 0.2], ['g5', 0.18]] as const) s.add(phrase([{ t: 0, dur: 0.8, midi: nn(k), vel: 0.95 }], HORNS, r), on, g * 1.3).add(epiano(nn(k), 1, 0.8), on, g * 0.7);
    s.add(roundBass(nn('c3'), 0.9, 0.9, r), on, 0.3).add(kick(r, { f0: 58, dec: 0.16 }), on, 0.4).add(metal(r, { dec: 0.7, hp: 4000, lp: 8000, noise: 0.8 }), on, 0.14);
    [72, 79, 84, 88].forEach((m, i) => s.add(pan(m, 0.5, 0.8), on + 0.06 * i, 0.3));
    return s.verb(0.2, 1.3, 3600).x;
  },
  // People on the pavement who like what they see.
  'ro-cheer': (r, v) => {
    const s = new Shot(1.8, r);
    s.add(people(r, [1.25, 1.05, 1.4, 1.15][v]!, [12, 9, 15, 11][v]!, [0.18, 0.32, 0.1, 0.42][v]!), 0, 1);
    if (v !== 2) s.add(whistle(r, 0.36, [1500, 1850, 0, 1700][v]!, [2200, 2600, 0, 2050][v]!), [0.25, 0.42, 0, 0.12][v]!, 0.13);
    if (v === 2) s.add(whistle(r, 0.17, 1650, 2050), 0.3, 0.13).add(whistle(r, 0.26, 1850, 2450), 0.52, 0.13);
    if (v === 3) s.add(whistle(r, 0.3, 1750, 2350), 0.62, 0.12);
    for (let k = 0; k < [14, 10, 24, 12][v]!; k++) s.add(clap(r, { dec: 0.03, f: 1000 + 450 * r() }), 0.1 + 1.1 * r(), 0.1 + 0.1 * r());
    return s.verb(0.2, 0.9, 3000).x;
  },
  // Four on the bell while the light is still red, and a push into the first bar. One bar at 125 beats a minute.
  'ro-count': (r) => {
    const s = new Shot(1.98, r);
    const b = 0.48;
    for (let k = 0; k < 4; k++) s.add(cowbell(r, 562, 0.06), k * b, 0.75 + 0.08 * k);
    for (const [t, g] of [[2.5, 0.3], [3, 0.4], [3.25, 0.5], [3.5, 0.62], [3.75, 0.75]] as const) s.add(snare(r, { dec: 0.07, lp: 6200 }), t * b, g);
    s.add(air(r, 1.9, sweep(400, 3600), (_, u) => u ** 2.6 * Math.min(1, (1 - u) * 24), 1.3), 0, 0.5);
    return s.x;
  },
  // Round the corner into the next part: two beats of drums.
  'ro-turn': (r, v) => {
    const s = new Shot(2.6, r);
    const q = 0.12;
    const hits: [number, number, number][] = v === 0 ? [[0, 247, 0.6], [1, 247, 0.4], [2, 220, 0.65], [3, 220, 0.5], [4, 175, 0.75], [6, 147, 0.8], [7, 131, 0.9]] : [[0, 294, 0.6], [2, 294, 0.65], [3, 247, 0.6], [4, 247, 0.7], [5, 196, 0.6], [6, 165, 0.85], [7, 147, 0.7]];
    for (const [k, f, g] of hits) s.add(tom(f, r, 0.11, 0.8), k * q, 0.7 * g).add(timbale(r, f * 1.6), k * q, 0.4 * g).add(snare(r, { dec: 0.06, lp: 5600 }), k * q, 0.4 * g);
    return s.add(metal(r, { dec: 0.85, hp: 3600, lp: 8000, noise: 0.8 }), 8 * q, 0.42).add(kick(r, { f0: 56, dec: 0.15 }), 8 * q, 0.4).x;
  },
  // A relay clicks inside the box, and the whole street answers.
  'ro-go': (r) => {
    const s = new Shot(1.5, r);
    s.add(tick(r, 1200, 0.01), 0, 0.5).add(metal(r, { dec: 0.8, hp: 3800, lp: 8200, noise: 0.8 }), 0, 0.2);
    for (const k of ['g4', 'b4', 'd5', 'g5']) s.add(phrase([{ t: 0, dur: 0.22, midi: nn(k), vel: 1 }], HORNS, r), 0, 0.4).add(clav(nn(k) - 12, 0.16, 0.9, r), 0, 0.25);
    // Hey!
    s.add(people(r, 0.7, 16, 0.35), 0.02, 1.5);
    return s.verb(0.16, 0.9, 3400).x;
  },
  // Home: the last bar of the song, with everybody on it. The motif in threes, a run of drums, and the last chord falls on the next bar line.
  'ro-finish': (r) => {
    const s = new Shot(4.3, r);
    const q = 0.12;
    const tune: [number, number, string][] = [[0, 3, 'e5'], [3, 3, 'f#5'], [6, 2, 'a5'], [8, 4, 'c#6'], [12, 2, 'b5'], [14, 2, 'c#6'], [16, 14, 'e6']];
    const lead = tune.map(([a, d, k]) => ({ t: a * q, dur: d * q - 0.012, midi: nn(k), vel: 0.95 }));
    s.add(phrase(lead, VOICES.neon, r), 0, 0.8).add(phrase(lead.map((x) => ({ ...x, midi: x.midi - 12 })), HORNS, r), 0, 0.7).add(phrase(lead.slice(3).map((x, i) => ({ ...x, midi: nn(['a5', 'g#5', 'a5', 'c#6'][i]!) - 12, vel: 0.8 })), HORNS, r), 8 * q, 0.5);
    for (const [a, d, k] of tune) s.add(pan(nn(k), d * q + 0.2, 0.8), a * q, 0.26);
    for (const [a, d, ns, b] of [[0, 2.6, ['c#4', 'e4', 'a4'], 'a2'], [3, 2.6, ['d4', 'f#4', 'a4'], 'd3'], [6, 1.6, ['c#4', 'e4', 'a4'], 'c#3'], [8, 3.4, ['d4', 'f#4', 'a4'], 'b2'], [12, 3.2, ['d4', 'g#4', 'b4'], 'e3'], [16, 14, ['c#4', 'e4', 'a4', 'b4'], 'a1']] as [number, number, string[], string][]) {
      for (const k of ns) s.add(chip(nn(k), d * q, 0.85, { shape: 'saw', dec: 0.35, cut: 2700, sus: 0.45 }), a * q, 0.24).add(pad(nn(k), d * q, 0.8, r, { cut: 1700, att: 0.02, rel: 0.25 }), a * q, 0.24);
      s.add(roundBass(nn(b) + 12, d * q, 0.9, r), a * q, 0.28).add(kick(r, { f0: 60, dec: 0.13 }), a * q, 0.35);
    }
    for (const [a, g] of [[12, 0.25], [13, 0.3], [14, 0.36], [14.5, 0.3], [15, 0.42], [15.5, 0.48]] as const) s.add(snare(r, { dec: 0.09, lp: 6200 }), a * q, g).add(tom(250 - 9 * (a - 12) ** 1.6, r, 0.1, 0.8), a * q, 0.8 * g);
    return s.add(metal(r, { dec: 0.9, hp: 4000, lp: 8000, noise: 0.8 }), 16 * q, 0.18).add(people(r, 1.9, 20, 0.15), 16 * q, 0.9).verb(0.2, 1.4).x;
  },
  // Home as well, but too late for tomorrow. The band puts its instruments down, somebody whistles how it began, and leaves the end open.
  'ro-late': (r) => {
    const s = new Shot(3, r);
    const q = 0.12;
    const tune = ([[0, 3, 'e6'], [3, 3, 'f#6'], [6, 2, 'a6'], [8, 8, 'f#6']] as const).map(([a, d, k]) => ({ t: a * q, dur: d * q - 0.01, midi: nn(k), vel: 0.9 }));
    s.add(phrase(tune, WHISTLE, r), 0, 0.8);
    for (const [at, d, ns, b] of [[0, 0.8, ['c#4', 'e4', 'g#4', 'b4'], 'a2'], [8, 1.5, ['d4', 'f#4', 'a4', 'c#5'], 'd3']] as [number, number, string[], string][]) {
      ns.forEach((k, i) => s.add(epiano(nn(k), d, 0.7), at * q + 0.014 * i, 0.27));
      s.add(roundBass(nn(b), d * 0.9, 0.8, r), at * q, 0.35);
    }
    return s.verb(0.16, 0.8, 3600).x;
  },
  // The last bit is a race: somebody at the side of the road swings a hand bell, as they do at a track.
  'ro-lap': (r) => {
    const s = new Shot(2, r);
    const f = N('g5');
    for (let k = 0; k < 9; k++) {
      const side = k % 2, g = [0.5, 0.62, 0.8, 0.86, 1, 0.95, 1, 0.8, 0.7][k]!;
      s.add(struck(k === 8 ? 0.95 : 0.6, [[f / 2, 0.22, 0.3], [f, 0.6, 0.24], [f * 2, side ? 0.5 : 0.34, 0.15], [f * 3, side ? 0.16 : 0.26, 0.09], [f * 4.18, 0.1, 0.05]], r, 0.35), 0.118 * k + 0.008 * side, 0.6 * g);
    }
    return s.eq([['lp', 6200, 0.6]]).verb(0.14, 0.9, 3600).x;
  },
  // The plastic tail of the bike drags on the asphalt: hoarse, hollow, and a little proud.
  'ro-scrape': (r) => ring(1.28, (b, n) => {
    const hiss = noiseLoop(n, 'scrape-hiss', [['bp', 2300, 1.1], ['lp', 5200]]), body = noiseLoop(n, 'scrape-body', [['bp', 820, 3]]), low = noiseLoop(n, 'scrape-low', [['bp', 300, 1.4]]);
    const env = new Float32Array(n).fill(0.25);
    const T = 96;
    for (let k = 0; k < T; k++) { const at = Math.round(((k + 0.5 * r()) * n) / T), g = 0.35 + 0.65 * r(); for (let i = 0; i < 0.012 * SR; i++) env[(at + i) % n]! += g * Math.exp(-i / (0.0045 * SR)); }
    for (let i = 0; i < n; i++) { const v = (hiss[i]! * 0.8 + body[i]! * 1.5 + low[i]! * 0.7) * env[i]!; b.l[i] = v; b.r[i] = v; }
    for (let k = 0; k < 5; k++) place(b, tick(r, 1700 + 700 * r(), 0.005), r() * n, 0.25);
  }),
  // Small birds go round a helmet.
  'ro-dizzy': (r, v) => {
    const s = new Shot(1.9, r);
    for (let k = 0; k < 9; k++) {
      const f = (v ? 1750 : 1500) * [1, 1.19, 1.06, 1.33][k % 4]!;
      for (let j = 0; j < 2; j++) s.add(tone('sine', 0.06, (_, u) => f * (0.9 + 0.35 * Math.sin(Math.PI * u)), bell(1)), k * 0.19 + j * 0.075, 0.4 * (1 - k / 11));
    }
    s.add(tone('tri', 1.6, (t, u) => (v ? 392 : 349) * (1 - 0.25 * u) * (1 + 0.09 * Math.sin(TAU * 3.1 * t)), (_, u) => Math.sin(Math.PI * u) ** 0.7 * (1 - u)), 0, 0.4);
    return s.verb(0.14, 0.7, 3600).x;
  },
  // Everybody has a voice of their own. The names are in AudioRideOut.ts.
  'ro-oof': (r, v) => new Shot(0.5, r).add(OOF[v]!(r), 0, 1).eq([['peak', 1400, 4, 0.7], ['lp', 4400, 0.7]]).verb(0.12, 0.5, 2600).x,
  // It was a fish. It takes a moment to understand that.
  'ro-eww': (r, v) => {
    const f = [262, 395, 158, 205][v]!;
    return new Shot(0.62, r).add(vowel(r, [0.44, 0.4, 0.48, 0.42][v]!, (t, u) => f * (0.96 + 0.22 * Math.sin(Math.PI * u ** 0.6) - 0.16 * u) * (1 + 0.035 * Math.sin(TAU * 6.5 * t)), (_, u) => Math.min(1, u * 10) * (1 - u) ** 0.55, [300, 2250], [345, 860], 0.1), 0, 1)
      .eq([['hp', 280, 0.7], ['peak', 1700, 9, 0.6], ['lp', 3800, 0.7]]).verb(0.1, 0.5, 2600).x;
  },
  // Out of the saddle, and saying so all the way down.
  'ro-whoa': (r, v) => {
    const f = [265, 370, 165, 205][v]!;
    return new Shot(1, r).add(vowel(r, [0.75, 0.62, 0.8, 0.58][v]!, (t, u) => f * (1 + 0.45 * Math.sin(Math.PI * Math.min(1, u * 1.5)) - 0.35 * u) * (1 + 0.07 * u * Math.sin(TAU * 8.5 * t)), (_, u) => Math.min(1, u * 8) * (1 - u) ** 0.6, [330, 740], [690, 1150], 0.1), 0, 1)
      .eq([['peak', 1250, 8, 0.7], ['peak', 420, -3, 0.9], ['lp', 3800, 0.7]]).verb(0.16, 0.7, 2600).x;
  },
  // One place further up, or down.
  'ro-place': (r, v) => new Shot(0.62, r).add(pan(RO_NOTES['ro-place']!.midi[v]!, 0.34, 0.8), 0, 1).add(tick(r, 1900, 0.003), 0, 0.12).verb(0.14, 0.6, 4200).x,
};

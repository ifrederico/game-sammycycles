/**
 * Every sound effect. Pitched ones only use the C major pentatonic (C D E G A), the one set of notes that is
 * diatonic in all seven songs (C, G, F major and A, D, E minor). The game then moves them to the chord of the moment;
 * combos, stars and buskers are single notes (NOTE_DEFS) that it puts together itself.
 */
import { Shot, N, air, bell, chime, exp, ring, rub, struck, sweep, thump, tick, tone, vowel } from './kit.ts';
import type { Curve } from './kit.ts';
import { RO_DEFS, RO_MAKE, RO_NOTES, RO_NOTES_IN, RO_TUNED, settle } from './rideout-sfx.ts';
import { nn } from './score.ts';
import {
  SR, Svf, TAU, chip, clamp, clav, db, epiano, eq1, kick, mallet, metal, mtof, noiseLoop, osc, pad, peak, phrase, place, pluck, rng,
  roundBass, snare, table, tom, VOICES,
} from './synth.ts';
import type { Rng, Shape } from './synth.ts';

export interface SfxDef {
  count: number;
  /** In-game balance, 0–1. */
  gain: number;
  /** Seconds, for the ones that sustain. */
  loop?: number;
  /** Encoder quality override. */
  q?: number;
}

const one = (gain: number): SfxDef => ({ count: 1, gain });
const many = (count: number, gain: number): SfxDef => ({ count, gain });

/** Effects made of notes. They are in key with every song only as long as nobody bends their pitch. */
const TUNED = /^(combo-|chime|blip|guitar|warm|saved|looped|horn|foghorn|cable-bell|coffee|pizza|bell|postcard|boost$|trick|loop$|recover|helmet|game-over|new-best|stage|go$|menu-|unlock|subway-door|wheelie)/;
export const tuned = (name: string): boolean => TUNED.test(name) || RO_TUNED.test(name);

/** Names, variation counts and in-game balance: frequent sounds quiet, rare rewards louder. */
export const SFX_DEFS: Record<string, SfxDef> = {
  tire: { count: 1, gain: 0.16, loop: 2.56 },
  'tire-cobble': { count: 1, gain: 0.24, loop: 2.56 },
  'tire-plank': { count: 1, gain: 0.25, loop: 2.56 },
  'tire-gravel': { count: 1, gain: 0.17, loop: 2.56 },
  'tire-wet': { count: 1, gain: 0.115, loop: 2.56 },
  'tire-snow': { count: 1, gain: 0.21, loop: 2.56 },
  'tire-rail': { count: 1, gain: 0.17, loop: 2.56 },
  freewheel: { count: 1, gain: 0.25, loop: 1.28 },
  'freewheel-fast': { count: 1, gain: 0.2, loop: 1.28 },
  // What legs do: even takes are the right foot and breathing out, odd ones the left foot and breathing in.
  pedal: many(6, 0.23),
  breath: many(6, 0.26),
  dive: many(4, 0.39),
  bite: many(4, 0.4),
  hop: many(4, 0.44),
  launch: many(4, 0.33),
  'land-soft': many(4, 0.8),
  'land-sweet': many(5, 0.53),
  'land-hard': many(2, 0.5),
  'land-poor': many(2, 0.5),
  rattle: many(5, 0.3),
  'combo-lost': one(0.2),
  coffee: many(3, 0.52),
  pizza: many(2, 0.44),
  'bell-golden': one(0.42),
  bell: one(0.32),
  postcard: one(0.4),
  boost: many(4, 0.48),
  'boost-loop': { count: 1, gain: 0.29, loop: 1.28 },
  trick: many(3, 0.4),
  'trick-double': one(0.45),
  wheelie: one(0.46),
  saved: one(0.4),
  looped: one(0.4),
  'wheel-up': many(4, 0.43),
  'wheel-tick': many(4, 0.6),
  'wheel-down': many(4, 0.92),
  honk: many(3, 0.27),
  boing: one(0.61),
  'thud-taxi': one(0.58),
  crash: one(0.62),
  bonk: many(2, 0.89),
  scramble: one(0.58),
  recover: one(0.31),
  helmet: one(0.64),
  'game-over': { count: 1, gain: 0.69, q: 4 },
  'new-best': { count: 1, gain: 0.94, q: 4 },
  stage: { count: 1, gain: 0.42, q: 4 },
  go: one(0.51),
  'menu-move': one(0.24),
  'menu-ok': one(0.25),
  'menu-back': one(0.31),
  unlock: one(0.4),
  pigeons: many(4, 0.4),
  train: { count: 1, gain: 1.05, q: 6 },
  'subway-door': one(0.21),
  splash: many(2, 0.33),
  steam: one(0.15),
  thunder: { count: 2, gain: 0.45, q: 6 },
  loop: one(0.47),
  bark: many(3, 0.45),
  bucket: many(3, 0.5),
  snare: many(3, 0.62),
  // On the streets of New York.
  toss: many(3, 0.48),
  clatter: many(4, 0.7),
  carton: many(2, 0.75),
  // San Francisco.
  sealion: many(3, 0.3),
  parrots: many(2, 0.26),
  gulls: many(2, 0.25),
};

/**
 * Instruments: single notes, a few semitones apart, which the game bends to whatever the song is on at that moment.
 * The number is the MIDI note of each file.
 */
export const NOTE_DEFS: Record<string, { midi: number[]; gain: number }> = {
  chime: { midi: [64, 67, 70, 73, 76, 79, 82, 85, 88, 91, 94], gain: 0.19 },
  blip: { midi: [79, 82, 85, 88, 91, 94, 97, 100], gain: 0.15 },
  guitar: { midi: [50, 55, 60, 65, 70], gain: 0.42 },
  horn: { midi: [46], gain: 0.56 },
  foghorn: { midi: [41], gain: 0.6 },
  'cable-bell': { midi: [81, 81], gain: 0.42 },
  boom: { midi: [36, 40, 43], gain: 0.6 },
  warm: { midi: [44, 48, 52], gain: 0.45 },
};
Object.assign(NOTE_DEFS, RO_NOTES);
for (const [k, d] of Object.entries(NOTE_DEFS)) SFX_DEFS[k] = { count: d.midi.length, gain: d.gain };
Object.assign(SFX_DEFS, RO_DEFS);

/** The notes one remembers of each tuned effect, by file. The game uses them to move the effect into the chord of the moment. */
export const NOTES_IN: Record<string, number[]> = {
  coffee: [60, 64, 67, 74, 79, 84], pizza: [76, 79, 84], 'bell-golden': [84, 86, 88, 91, 93], postcard: [72, 79, 84, 88, 91],
  boost: [72, 79, 86], trick: [72, 76, 79, 84], saved: [67, 72, 79], looped: [67, 72, 76, 79, 84], 'trick-double': [72, 76, 79, 84, 74, 81, 86, 88], loop: [79, 84, 88],
  recover: [79, 84], helmet: [72, 76, 79, 84, 88], stage: [67, 72, 74, 76, 81], go: [67, 72, 79],
  wheelie: [60, 67, 72, 79, 84], ...RO_NOTES_IN,
  ...Object.fromEntries(['chime', 'blip', 'ro-place'].flatMap((k) => NOTE_DEFS[k]!.midi.map((m, i) => [`${k}-${i + 1}`, [m]]))),
};

/* ───────────────────────── the effects ───────────────────────── */

const MAKE: Record<string, (r: Rng, v: number) => Float32Array> = {
  tire: () => ring(2.56, (b, n) => {
    const lo = noiseLoop(n, 'tire-lo', [['bp', 210, 0.9], ['lp', 700]]);
    const mid = noiseLoop(n, 'tire-mid', [['bp', 820, 0.8], ['lp', 1900]]);
    const hi = noiseLoop(n, 'tire-hi', [['hp', 2200], ['lp', 4600, 0.5]]);
    for (let i = 0; i < n; i++) {
      const ph = (TAU * i) / n;
      const tread = 0.75 + 0.25 * Math.sin(ph * 92);
      const hum = 0.05 * Math.sin(ph * 184) + 0.03 * Math.sin(ph * 276 + 1);
      const v = lo[i]! * 1.6 * (0.9 + 0.1 * Math.sin(ph * 3)) + mid[i]! * 0.5 * tread + hi[i]! * 0.12 * tread + hum;
      b.l[i] = v; b.r[i] = v;
    }
  }),
  // Rounded stones: knocks with uneven spacing over a low rumble. The loop holds about twelve metres of street.
  'tire-cobble': (r) => ring(2.56, (b, n) => {
    const lo = noiseLoop(n, 'cobble-lo', [['bp', 180, 0.9], ['lp', 620]]);
    const T = 72;
    const env = new Float32Array(n);
    for (let k = 0; k < T; k++) {
      const at = Math.round(((k + 0.34 * (r() - 0.5)) * n) / T);
      const g = 0.45 + 0.55 * r();
      place(b, thump(r, 210 + 90 * r(), 105, 0.012, 0.9, 0.7), at, 0.5 * g);
      if (r() < 0.4) place(b, tick(r, 1100 + 700 * r(), 0.004), at + 0.004 * SR, 0.2 * g);
      for (let i = 0; i < 0.03 * SR; i++) env[(at + i + n) % n]! += g * Math.exp(-i / (0.009 * SR));
    }
    for (let i = 0; i < n; i++) { const v = lo[i]! * (0.5 + 0.9 * env[i]!); b.l[i]! += v; b.r[i]! += v; }
  }),
  // Boards on steel: a hollow double knock for every board, front wheel and back wheel.
  'tire-plank': (r) => ring(2.56, (b, n) => {
    const hum = noiseLoop(n, 'plank-hum', [['bp', 260, 1.2], ['lp', 900]]);
    const T = 32;
    for (let k = 0; k < T; k++) for (const [o, g] of [[0, 1], [0.36, 0.7]] as const) {
      const hz = 175 + 60 * ((k * 7) % 5) / 5 + 14 * r();
      place(b, struck(0.14, [[hz, 0.8, 0.02], [hz * 2.3, 0.4, 0.012], [hz * 4.1, 0.16, 0.007]], r, 0.16), Math.round(((k + o) * n) / T), g * (0.6 + 0.3 * r()));
    }
    for (let i = 0; i < n; i++) { const v = hum[i]! * 0.9; b.l[i]! += v; b.r[i]! += v; }
  }),
  'tire-gravel': (r) => ring(2.56, (b, n) => {
    const bed = noiseLoop(n, 'gravel', [['bp', 1500, 0.7], ['lp', 4200]]);
    const lo = noiseLoop(n, 'gravel-lo', [['bp', 240, 0.8], ['lp', 700]]);
    for (let k = 0; k < 260; k++) place(b, tick(r, 900 + 2600 * r() ** 1.5, 0.0022), Math.floor(r() * n), 0.5 * r() ** 2);
    for (let i = 0; i < n; i++) { const v = bed[i]! * 0.42 + lo[i]! * 0.7; b.l[i]! += v; b.r[i]! += v; }
  }),
  'tire-wet': () => ring(2.56, (b, n) => {
    const hiss = noiseLoop(n, 'wet-hiss', [['hp', 1800], ['lp', 6500, 0.5]]);
    const lo = noiseLoop(n, 'wet-lo', [['bp', 420, 0.8], ['lp', 1200]]);
    for (let i = 0; i < n; i++) { const ph = (TAU * i) / n; const v = hiss[i]! * (0.7 + 0.16 * Math.sin(ph * 7) + 0.14 * Math.sin(ph * 17 + 1)) + lo[i]! * 0.55; b.l[i] = v; b.r[i] = v; }
  }),
  'tire-snow': (r) => ring(2.56, (b, n) => {
    const soft = noiseLoop(n, 'snow', [['bp', 700, 0.7], ['lp', 1700]]);
    const env = new Float32Array(n).fill(0.35);
    for (let k = 0; k < 46; k++) { const at = Math.floor(((k + 0.5 * r()) * n) / 46), g = 0.5 + 0.6 * r(); for (let i = 0; i < 0.05 * SR; i++) env[(at + i) % n]! += g * Math.exp(-i / (0.014 * SR)) * Math.min(1, i / 120); }
    for (let i = 0; i < n; i++) { const v = soft[i]! * env[i]!; b.l[i] = v; b.r[i] = v; }
  }),
  // Asphalt with a steel slot in it, where the cable runs: it sings, and there is a pulley under it every few metres.
  'tire-rail': (r) => ring(2.56, (b, n) => {
    const lo = noiseLoop(n, 'tire-lo', [['bp', 210, 0.9], ['lp', 700]]), mid = noiseLoop(n, 'tire-mid', [['bp', 820, 0.8], ['lp', 1900]]);
    const song = noiseLoop(n, 'rail-song', [['bp', 1720, 16]]), above = noiseLoop(n, 'rail-above', [['bp', 2610, 20]]);
    for (let i = 0; i < n; i++) {
      const ph = (TAU * i) / n;
      const v = lo[i]! * 1.5 + mid[i]! * 0.42 * (0.75 + 0.25 * Math.sin(ph * 92)) + (song[i]! * 0.5 + above[i]! * 0.28) * (0.62 + 0.38 * Math.sin(ph * 5 + 1.3 * Math.sin(ph * 2)));
      b.l[i] = v; b.r[i] = v;
    }
    for (let k = 0; k < 9; k++) for (const [o, g] of [[0, 1], [0.052, 0.7]] as const) place(b, struck(0.12, [[1180 + 90 * r(), 0.5, 0.012], [2050 + 150 * r(), 0.32, 0.008], [310, 0.5, 0.016]], r, 0.3), ((k + 0.12 * r()) * n) / 9 + o * SR, 0.42 * g * (0.75 + 0.25 * r()));
  }),
  bark: (r, v) => {
    const s = new Shot(0.5, r);
    const f = [430, 620, 350][v]!;
    for (const [t, g] of (v === 1 ? [[0, 0.8], [0.15, 1]] : v === 0 ? [[0, 1], [0.21, 0.8]] : [[0, 1]]) as [number, number][]) {
      s.add(tone('reed', 0.13, (_, u) => f * (0.8 + 0.5 * Math.sin(Math.PI * Math.min(1, u * 1.4)) - 0.25 * u), (_, u) => Math.min(1, u * 12) * (1 - u) ** 1.2), t, 0.8 * g);
      s.add(air(r, 0.1, sweep(1500, 700), exp(0.03), 0.9), t, 0.6 * g);
    }
    return s.eq([['peak', 1100, 5, 1], ['lp', 3600, 0.7]]).verb(0.16, 0.6, 2600).x;
  },
  // Upturned buckets: deep, sharp and light.
  bucket: (r, v) => v === 0 ? new Shot(0.3, r).add(tom(96, r, 0.09, 0.3), 0, 1).x
    : v === 1 ? new Shot(0.2, r).add(tom(240, r, 0.035, 0.6), 0, 0.8).add(snare(r, { dec: 0.05, lp: 5200 }), 0, 0.6).x
    : new Shot(0.09, r).add(tick(r, 2300, 0.006), 0, 0.8).add(air(r, 0.04, sweep(4200, 3000), exp(0.01)), 0, 0.5).x,
  // A small drum with its snares on, for the last metres before something. Two hands, and one of them once more, softer.
  snare: (r, v) => new Shot(0.24, r).add(snare(r, { tone: [205, 196, 212][v]!, dec: [0.055, 0.05, 0.042][v]!, body: 0.45, hp: 1100, lp: [5600, 5200, 4800][v]!, snap: 0.7 }), 0, 1).add(tick(r, [1450, 1330, 1540][v]!, 0.004), 0, 0.3).x,
  // Notes: `v` counts through NOTE_DEFS.
  chime: (r, v) => {
    const m = NOTE_DEFS.chime!.midi[v]!;
    const s = new Shot(0.95, r);
    s.add(mallet(m, 0.55, 0.8, 'vibes'), 0, 1).add(chip(m, 0.14, 0.75, { shape: 'pulse25', dec: 0.075, cut: 3000, sus: 0.06 }), 0, 0.36).add(mallet(m + 12, 0.45, 0.6, 'celesta'), 0, 0.3);
    return s.eq([['lp', 7000, 0.6]]).verb(0.2, 0.9).x;
  },
  blip: (r, v) => {
    const m = NOTE_DEFS.blip!.midi[v]!;
    return new Shot(0.34, r).add(chip(m, 0.07, 0.75, { shape: 'pulse25', dec: 0.055, cut: 3600, sus: 0.15, rel: 0.02 }), 0, 0.5).add(mallet(m, 0.2, 0.6, 'celesta'), 0, 0.45)
      .eq([['lp', 6200, 0.6]]).verb(0.08, 0.4).x;
  },
  guitar: (r, v) => new Shot(0.8, r).add(pluck(NOTE_DEFS.guitar!.midi[v]!, 0.6, 0.8, r), 0, 1).verb(0.12, 0.7).x,
  horn: (r) => {
    const m = NOTE_DEFS.horn!.midi[0]!;
    const s = new Shot(2.3, r);
    for (const [q, g] of [[0, 0.7], [7, 0.4]] as const) s.add(tone('reed', 1.3, () => mtof(m + q), (t, u) => Math.min(1, t / 0.14) * Math.min(1, (1 - u) * 5), 0.004), 0, g);
    return s.eq([['lp', 1300, 0.7], ['peak', 580, 6, 0.8]]).verb(0.5, 2, 1500, 1.3).x;
  },
  // A long low note from somewhere in the fog, that sinks at the end.
  foghorn: (r) => {
    const m = NOTE_DEFS.foghorn!.midi[0]!;
    const s = new Shot(4.4, r);
    s.add(tone('reed', 1.9, (_, u) => mtof(m) * (1 - 0.03 * (1 - u) ** 12), (t, u) => Math.min(1, t / 0.12) * Math.min(1, (1 - u) * 14), 0.003), 0, 0.8);
    s.add(tone('reed', 0.75, () => mtof(m - 5), (t, u) => Math.min(1, t / 0.05) * Math.min(1, (1 - u) * 6), 0.004), 1.88, 0.62);
    s.add(air(r, 2.6, () => 420, (t, u) => Math.min(1, t / 0.2) * Math.min(1, (1 - u) * 4), 0.7), 0, 0.12);
    // Its overtones carry it to whoever has only the speaker of a phone.
    return s.eq([['lp', 900, 0.7], ['lp', 1500, 0.6], ['peak', 500, 8, 0.8]]).verb(0.75, 2.8, 1300, 1.3).x;
  },
  // Everybody who grips a cable car has a rhythm of their own.
  'cable-bell': (r, v) => {
    const s = new Shot(1.9, r);
    const f = mtof(NOTE_DEFS['cable-bell']!.midi[v]!);
    const beat = v === 0 ? [[0, 1], [0.17, 0.75], [0.46, 0.9], [0.575, 0.6], [0.69, 0.75], [0.86, 1]] : [[0, 0.9], [0.14, 0.6], [0.28, 0.95], [0.56, 0.7], [0.7, 1]];
    for (const [t, g] of beat) {
      s.add(struck(0.9, [[f, 0.5, 0.2], [f * 1.003, 0.4, 0.22], [f * 2, 0.34, 0.13], [f * 2.76, 0.24, 0.09], [f * 4.07, 0.14, 0.05], [f * 5.43, 0.08, 0.03]], r, 0.12), t!, 0.75 * g!);
    }
    return s.eq([['lp', 7000, 0.6], ['hp', 420]]).verb(0.2, 1, 4600).x;
  },
  sealion: (r, v) => {
    const s = new Shot(1.9, r);
    const f = [330, 236, 420][v]!;
    const barks = v === 1 ? [0, 0.42, 0.86] : v === 0 ? [0, 0.3, 0.6, 0.92] : [0, 0.22, 0.44, 0.67, 0.9];
    barks.forEach((t, k) => {
      const len = v === 1 ? 0.27 : 0.17;
      const g = (0.75 + 0.25 * r()) * (k === barks.length - 1 ? 0.8 : 1);
      // The rough edge is what makes it one of them, and not a dog.
      s.add(tone('reed', len, (_, u) => f * (0.86 + 0.34 * Math.sin(Math.PI * Math.min(1, u * 1.25)) - 0.12 * u), (x, u) => Math.min(1, u * 9) * (1 - u) ** 0.8 * (0.62 + 0.38 * Math.sin(TAU * 74 * x)), 0.012), t, g);
      s.add(air(r, len, () => 980, (_, u) => Math.sin(Math.PI * u) ** 0.8, 1.6), t, 0.34 * g);
    });
    return s.eq([['peak', 760, 7, 1], ['hp', 170], ['lp', 3200, 0.7]]).verb(0.26, 1, 2600).x;
  },
  parrots: (r, v) => {
    const s = new Shot(1.5, r);
    const n = v === 0 ? 9 : 7;
    for (let k = 0; k < n; k++) {
      const f = 1900 + 900 * r();
      const len = 0.07 + 0.06 * r();
      s.add(tone('pulse25', len, (_, u) => f * (0.8 + 0.5 * Math.sin(Math.PI * u) - 0.1 * u), (x, u) => Math.sin(Math.PI * Math.min(1, u * 1.1)) ** 0.7 * (0.6 + 0.4 * Math.sin(TAU * 135 * x)), 0.01), (k * 1.15) / n + 0.05 * r(), 0.35 + 0.5 * r());
    }
    return s.eq([['hp', 1100], ['lp', 5200, 0.6]]).verb(0.2, 0.9, 4200).x;
  },
  gulls: (r, v) => {
    const s = new Shot(2.1, r);
    const cries = v === 0 ? [[0, 0.42, 1], [0.5, 0.2, 0.9], [0.75, 0.18, 0.8], [0.98, 0.17, 0.66], [1.2, 0.16, 0.5]] : [[0, 0.5, 0.9], [0.72, 0.42, 0.7]];
    for (const [t, len, g] of cries) {
      const f = 1080 * (0.96 + 0.1 * r());
      s.add(tone('pulse25', len!, (_, u) => f * (0.86 + 0.52 * Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.12)) ** 1.5), (_, u) => Math.min(1, u * 8) * (1 - u) ** 0.7, 0.006), t!, 0.6 * g!);
    }
    return s.eq([['hp', 800], ['peak', 2100, 4, 1], ['lp', 4600, 0.6]]).verb(0.42, 1.8, 3400, 1.2).x;
  },
  freewheel: (r) => ring(1.28, (b, n) => {
    const T = 30;
    const fs = [3150, 2920, 3380];
    const ticks = fs.map((f) => tick(r, f, 0.0042));
    for (let k = 0; k < T; k++) {
      const acc = 0.8 + 0.14 * Math.cos((TAU * k) / 10) + 0.06 * (k % 2);
      place(b, ticks[k % 3]!, (k * n) / T, acc);
      place(b, tick(r, 1450, 0.003), (k * n) / T + 0.0065 * SR, 0.22 * acc);
    }
  }),
  // The same hub at full speed: more ticks, not higher ones.
  'freewheel-fast': (r) => ring(1.28, (b, n) => {
    const T = 80;
    const ticks = [3050, 2900, 3250, 2980].map((f) => tick(r, f, 0.0034));
    for (let k = 0; k < T; k++) place(b, ticks[k % 4]!, (k * n) / T, 0.76 + 0.2 * Math.cos((TAU * k) / 20) + 0.06 * (k % 2));
  }),
  // One push: a handful of links runs up onto the chainring, the chain pulls tight, and the tyre bites. The right foot has the chain on its side.
  pedal: (r, v) => {
    const left = v % 2, k = v >> 1;
    const s = new Shot(0.24, r);
    const hz = [2250, 2420, 2120][k]! * (left ? 1.12 : 1), links = [7, 6, 8][k]!;
    for (let i = 0, t = 0; i < links; i++) { s.add(tick(r, hz * (0.93 + 0.14 * r()), 0.0024), t, (0.24 + 0.5 * Math.sin((Math.PI * (i + 1)) / (links + 1))) * (0.8 + 0.4 * r())); t += 0.0125 + 0.004 * r(); }
    s.add(air(r, 0.15, sweep(1250, 2700, 0.8), (_, u) => Math.sin(Math.PI * u ** 0.7) ** 1.4, 1.2), 0, left ? 0.6 : 0.72);
    return s.add(tone('sine', 0.08, sweep(205, 125), exp(0.02)), 0.004, left ? 0.2 : 0.32).x;
  },
  // Out through an open mouth, and in again. Only air: whoever rides has no breath left for a voice.
  breath: (r, v) => {
    const k = v >> 1;
    const s = new Shot(0.32, r);
    if (v % 2) {
      const len = [0.17, 0.19, 0.155][k]!;
      const a: Curve = (_, u) => Math.sin(Math.PI * u ** 1.5) ** 1.4;
      return s.add(air(r, len, sweep([1550, 1450, 1650][k]!, 2050), a, 2.4), 0, 0.8).add(air(r, len, sweep(3000, 3500), a, 1.6), 0, 0.42).x;
    }
    const len = [0.21, 0.24, 0.19][k]!;
    const a: Curve = (t, u) => Math.min(1, t / 0.02) * (1 - u) ** 1.35;
    return s.add(air(r, len, sweep([760, 700, 820][k]!, 560), a, 2.6), 0, 1).add(air(r, len, sweep([1420, 1300, 1520][k]!, 1080), a, 2.8), 0, 1)
      .add(air(r, len, sweep(2900, 2300), a, 1.3), 0, 0.42).add(air(r, 0.05, sweep(3400, 2200), exp(0.012), 0.8), 0, 0.3).x;
  },
  // He folds up: cloth flaps once, and the wind closes over his back.
  dive: (r, v) => new Shot(0.3, r).add(air(r, [0.2, 0.23, 0.18, 0.21][v]!, sweep([1750, 1550, 1950, 1650][v]!, [420, 470, 390, 520][v]!), (t, u) => Math.min(1, t / 0.012) * (1 - u) ** 1.4, 1.2), 0, 1.25)
    .add(air(r, 0.07, sweep([900, 1050, 820, 960][v]!, 2300), (t, u) => bell(0.8)(t, u) * (0.55 + 0.45 * Math.sin(TAU * 44 * t)), 1), [0.028, 0.04, 0.02, 0.034][v]!, 0.7)
    .add(tone('sine', 0.15, sweep([265, 240, 290, 255][v]!, 115), (_, u) => (1 - u) ** 1.3), 0, 0.3).x,
  // The button goes down on the road: rubber takes hold of it, and his weight comes after. So often that one feels it more than one hears it.
  bite: (r, v) => new Shot(0.12, r).add(rub(r, 0.05, sweep([540, 490, 590, 515][v]!, [330, 310, 360, 300][v]!), (_, u) => Math.min(1, u * 5) * (1 - u) ** 1.2, [62, 55, 70, 58][v]!, 0.3), 0, 0.75)
    .add(tone('tri', 0.09, (t) => [205, 190, 220, 198][v]! * (0.7 + 0.5 * Math.exp(-t / 0.012)), exp(0.022)), 0.004, 0.8).add(thump(r, [120, 112, 128, 116][v]!, 82, 0.024, 0.2, 0.3), 0.004, 0.5).x,
  hop: (r, v) => new Shot(0.24, r).add(tone('tri', 0.12, sweep([262, 294, 277, 311][v]!, [560, 640, 530, 600][v]!, 0.7), (_, u) => (1 - u) ** 0.9), 0, 0.8)
    .add(air(r, 0.11, sweep(900, 2300), exp(0.035)), 0, 0.8).add(thump(r, 170, 110, 0.03, 0.2), 0, 0.5).x,
  // Nothing under the wheels any more. No two hills are the same, and neither is this.
  launch: (r, v) => new Shot(0.58, r).add(air(r, [0.46, 0.4, 0.5, 0.43][v]!, sweep([400, 470, 360, 430][v]!, [2700, 2350, 3000, 2500][v]!, [0.8, 0.7, 0.9, 0.62][v]!), (_, u) => Math.min(1, u / 0.12) * (1 - u) ** 1.2, 1.3), 0, 1.15)
    .add(tone('tri', [0.3, 0.26, 0.32, 0.28][v]!, sweep([392, 370, 415, 349][v]!, [587, 523, 659, 554][v]!, 0.8), (_, u) => Math.min(1, u * 8) * (1 - u) ** 1.5), 0, 0.2).verb(0.12, 0.7).x,
  'land-soft': (r, v) => new Shot(0.3, r).add(thump(r, [150, 138, 162, 144][v]!, [72, 66, 78, 70][v]!, 0.042, 0.7, 0.6), 0, 0.4)
    .add(air(r, 0.13, sweep([1250, 1420, 1590, 1340][v]!, 480), exp(0.032), 0.9), 0.002, 1.5).add(tick(r, [1900, 2160, 2420, 2030][v]!, 0.005), 0.021, 0.2).add(tick(r, [1420, 1600, 1780, 1500][v]!, 0.004), [0.043, 0.047, 0.04, 0.051][v]!, 0.1)
    .add(tone('tri', 0.09, (t) => [430, 395, 465, 410][v]! * (0.62 + 0.38 * Math.exp(-t / 0.012)), exp(0.019)), 0, 1.6).x,
  // Both wheels at once: a round knock that a phone can play, too, with the weight of it underneath.
  'land-sweet': (r, v) => {
    const f = [590, 540, 640, 565, 615][v]!;
    return new Shot(0.42, r).add(thump(r, [165, 152, 172, 158, 146][v]!, [74, 70, 78, 72, 68][v]!, 0.05, 0.6, 0.6), 0, 0.46).add(tone('tri', 0.1, (t) => f * (0.62 + 0.38 * Math.exp(-t / 0.012)), exp(0.021)), 0, 0.85)
      .add(air(r, 0.08, sweep([2100, 1900, 2300, 2000, 2200][v]!, 900), exp(0.016), 0.9), 0, 0.62).add(air(r, 0.2, sweep(2600, 4800), exp(0.05), 1.2), 0.004, 0.16).add(tick(r, [2100, 2400, 1950, 2250, 2550][v]!, 0.004), [0.018, 0.022, 0.016, 0.024, 0.02][v]!, 0.18).x;
  },
  // He comes down fast, and goes on just as fast. A big soft drum whose note sinks with the springs and comes up again with them, and air that is let go forwards.
  // A phone cannot play that note, so it gets the same one and its fifth where it can, around 300 Hz.
  boom: (r, v) => {
    const f = mtof(NOTE_DEFS.boom!.midi[v]!);
    const spring: Curve = (t) => (1 + 1.3 * Math.exp(-t / 0.013)) * (1 - 0.2 * Math.exp(-t / 0.12) * Math.sin((TAU * t) / 0.3));
    const s = new Shot(0.52, r);
    s.add(tone('sine', 0.5, (t, u) => f * spring(t, u), (t) => Math.exp(-t / 0.12) * (1 + 0.35 * Math.exp(-t / 0.1) * Math.sin((TAU * (t - 0.07)) / 0.3))), 0, 0.7);
    [[6, 4], [4, 6], [3, 4]][v]!.forEach((k, i) => s.add(tone('tri', 0.36, (t, u) => k * f * spring(t, u), exp(i ? 0.07 : 0.1)), 0, i ? 0.7 : 1));
    s.add(air(r, 0.11, sweep([1500, 1650, 1400][v]!, 420), exp(0.026), 0.8, 'lp'), 0, 1.3);
    return s.add(air(r, 0.42, sweep([420, 470, 390][v]!, [2300, 2500, 2100][v]!, 0.75), (_, u) => Math.min(1, u / 0.3) * (1 - u) ** 1.3, 1.1), 0.045, 0.9).drive(1.5).x;
  },
  // One deep note that means well: strings under a felt hammer, and a body that hums along. What a phone can play of it are the octave and the twelfth.
  warm: (r, v) => {
    const m = NOTE_DEFS.warm!.midi[v]!;
    return new Shot(1.05, r).add(epiano(m, 0.5, 0.62, { bright: 0.75, tine: 0.4, decay: 0.7 }), 0, 0.6).add(roundBass(m, 0.42, 0.6, r, { decay: 0.7, tone: 1.1 }), 0, 0.36)
      .add(epiano(m + 12, 0.45, 0.6, { bright: 0.8, tine: 0.3, decay: 0.7 }), 0, 0.8).add(mallet(m + 19, 0.5, 0.6, 'vibes'), 0.004, 0.55).add(mallet(m + 24, 0.4, 0.5, 'vibes'), 0.006, 0.3).eq([['lp', 2600, 0.6]]).verb(0.1, 0.6, 2400).x;
  },
  // Chain against the frame, mudguard, spokes: what a bicycle says when it comes down.
  rattle: (r, v) => {
    const s = new Shot(0.42, r);
    let t = 0.012;
    for (let k = 0; k < 7; k++) {
      s.add(tick(r, [1350, 1180, 1540, 1260, 1450][v]! + 900 * r(), 0.008), t, 0.75 * 0.74 ** k).add(struck(0.12, [[620 + 260 * r(), 0.4, 0.016], [1240 + 300 * r(), 0.25, 0.012]], r, 0.2), t + 0.004, 0.5 * 0.72 ** k);
      t += 0.024 + 0.03 * r() + 0.004 * k;
    }
    return s.x;
  },
  'land-hard': (r, v) => new Shot(0.5, r).add(thump(r, [120, 108][v]!, [50, 46][v]!, 0.075, 1.1, 0.95), 0, 0.8).add(air(r, 0.2, sweep(2100, 420), exp(0.05), 0.7, 'lp'), 0.002, 1)
    .add(tick(r, 1750, 0.012), 0.03, 0.38).add(tick(r, 2300, 0.01), 0.062 + 0.01 * v, 0.3).add(tick(r, 1500, 0.012), 0.1, 0.2).drive(1.5).x,
  // Rubber and springs, and nothing that knocks: the tyre chirps, the fork creaks down to its stop and wheezes back up.
  'land-poor': (r, v) => {
    const s = new Shot(0.62, r);
    const hz = [1480, 1310][v]!;
    const sink: Curve = (t) => (1 - Math.exp(-t / 0.022)) * Math.exp(-t / 0.05);
    s.add(rub(r, 0.1, (_, u) => hz * (0.8 + 0.34 * Math.sin(Math.PI * u ** 0.6)), (t, u) => Math.min(1, t / 0.009) * (1 - u) ** 0.7, 105, 0.35), 0, 0.6);
    s.add(tone('sine', 0.28, (t) => 80 + 110 * Math.exp(-t / 0.05), sink), 0, 0.46).add(air(r, 0.2, sweep(900, 260), sink, 0.8, 'lp'), 0, 0.55);
    s.add(vowel(r, 0.2, sweep(125, 55), bell(0.9), [1150, 2500], [480, 1250], 0.62), 0.06, 1.3);
    s.add(vowel(r, 0.2, sweep(58, 118), bell(1.1), [500, 1300], [980, 2300], 0.62), 0.272, 1);
    return s.x;
  },
  'combo-lost': (r) => new Shot(0.75, r).add(tone('tri', 0.5, (t, u) => N('e5') * (N('a4') / N('e5')) ** (u ** 0.8) * (1 + 0.014 * Math.sin(TAU * 7 * t)), (_, u) => (1 - u) ** 1.1), 0, 0.7)
    .add(air(r, 0.45, sweep(1700, 420), (_, u) => Math.min(1, u * 6) * (1 - u) ** 1.6, 0.9), 0, 0.28).verb(0.18, 0.8, 2800).x,
  coffee: (r, v) => {
    const s = new Shot(1.6, r);
    const milk = [27, 23, 31][v]!;
    s.add(air(r, 0.34, (t, u) => 700 + 1500 * u ** 1.5 + 260 * Math.sin(TAU * (milk + 4) * t), (t, u) => Math.min(1, u * 5) * (1 - u ** 6) * (0.62 + 0.38 * Math.sin(TAU * milk * t)), 2.6), 0, 0.85);
    s.add(tone('sine', 0.07, sweep(420, 210), exp(0.03)), 0.34, 0.4);
    [['c4', 'e4', 'g4', 'd5'], ['e4', 'g4', 'c5', 'd5'], ['g3', 'c4', 'e4', 'd5']][v]!.forEach((k, i) => {
      s.add(epiano(nn(k), 0.95, 0.72, { bright: 0.9 }), 0.4 + 0.022 * i, 0.42);
      s.add(pad(nn(k), 0.6, 0.7, r, { cut: 1500, att: 0.12, rel: 0.25, det: 0.1 }), 0.4, 0.24);
    });
    s.add(tone('tri', 0.3, sweep(N('g4'), N('g5')), bell(1)), 0.38, 0.12).add(mallet(nn(['g5', 'c6', 'e5'][v]!), 0.6, 0.6, 'celesta'), 0.52, 0.22).add(mallet(nn(['c6', 'e6', 'g5'][v]!), 0.6, 0.5, 'celesta'), 0.6, 0.18);
    return s.verb(0.2, 1.1).x;
  },
  pizza: (r, v) => {
    const s = new Shot(1.05, r);
    for (const [t, g] of [[0, 0.9], [0.13, 0.7]] as const) {
      s.add(air(r, 0.1, sweep(2300, 900), (x) => Math.exp(-x / 0.03) * (0.4 + 0.6 * Math.abs(Math.sin(TAU * 58 * x + r() * 0.6))), 0.9), t, g * 0.8).add(thump(r, 190, 120, 0.025, 0.3), t, 0.4 * g);
    }
    (([[['e5', 0.27], ['g5', 0.36], ['c6', 0.45]], [['g5', 0.27], ['e5', 0.36], ['c6', 0.45]]] as [string, number][][])[v]!).forEach(([k, t], i) => {
      s.add(chip(nn(k), i === 2 ? 0.3 : 0.085, 0.85, { shape: 'pulse25', dec: 0.15, cut: 3000, sus: 0.35 }), t, 0.55);
      s.add(clav(nn(k) - 12, i === 2 ? 0.25 : 0.08, 0.7, r), t, 0.35);
    });
    return s.verb(0.14, 0.7).x;
  },
  'bell-golden': (r) => {
    const s = new Shot(2.1, r);
    for (const [t, g] of [[0, 1], [0.17, 0.85]] as const) s.add(struck(1.5, [[1318.5, 0.55, 0.5], [1325, 0.45, 0.55], [2637, 0.24, 0.3], [2660, 0.2, 0.32], [3520, 0.12, 0.18], [5010, 0.05, 0.1]], r, 0.06), t, g * 0.8);
    ['c6', 'd6', 'e6', 'g6', 'a6', 'c7'].forEach((k, i) => s.add(mallet(nn(k), 0.7, 0.7, 'celesta'), 0.3 + i * 0.055, 0.34 - 0.03 * i));
    ['c5', 'g5'].forEach((k) => s.add(pad(nn(k), 0.7, 0.7, r, { cut: 1700, att: 0.15, rel: 0.4 }), 0.12, 0.16));
    return s.eq([['lp', 7200, 0.6]]).verb(0.34, 1.8, 5200, 1).x;
  },
  bell: (r) => {
    const s = new Shot(1.1, r);
    for (const t0 of [0, 0.27]) for (let k = 0; k < 6; k++) s.add(struck(0.5, [[1568, 0.5, 0.11], [1574, 0.4, 0.12], [2790, 0.3, 0.07], [4180, 0.13, 0.04]], r, 0.1), t0 + k * 0.029, (0.5 + 0.09 * k) * (k === 5 ? 1.25 : 1));
    return s.eq([['lp', 6500, 0.6]]).verb(0.14, 0.7, 5000).x;
  },
  postcard: (r) => {
    const s = new Shot(1.15, r);
    s.add(tick(r, 1900, 0.007), 0, 0.9).add(air(r, 0.05, sweep(3000, 1200), exp(0.013)), 0.002, 0.7).add(tick(r, 1300, 0.01), 0.075, 0.8).add(air(r, 0.06, sweep(2100, 900), exp(0.016)), 0.077, 0.6).add(thump(r, 160, 110, 0.02, 0.2), 0.075, 0.4);
    ['g5', 'c6', 'e6', 'g6'].forEach((k, i) => s.add(mallet(nn(k), 0.5, 0.75, 'celesta'), 0.18 + i * 0.05, 0.5 - 0.05 * i));
    s.add(mallet(nn('c5'), 0.6, 0.6, 'vibes'), 0.18, 0.3);
    return s.verb(0.26, 1.2).x;
  },
  boost: (r, v) => {
    const s = new Shot(1.15, r);
    const up: Curve = (t) => clamp(t / 0.62, 0, 1) ** [1, 1.5, 0.75, 1.2][v]!;
    for (const [a, g] of [['c3', 0.5], ['g3', 0.35], ['c4', 0.3]] as const) s.add(tone('saw', 0.85, (t) => N(a) * 2 ** up(t, 0), (t, u) => (0.35 + 0.65 * u) * Math.min(1, (0.85 - t) / 0.12), 0.007), 0, g);
    const f = new Svf();
    for (let i = 0; i < s.x.length; i++) { if ((i & 15) === 0) f.set(350 + 3300 * clamp(i / SR / 0.7, 0, 1) ** 1.6, 1.2); s.x[i] = f.run(s.x[i]!); }
    s.add(air(r, 0.8, sweep(500, 4200, 0.9), (_, u) => u ** 1.3 * Math.min(1, (1 - u) * 7), 1.2), 0, 0.5);
    s.add(thump(r, 150, 60, 0.07, 0.5), 0, 0.5);
    [['c5', 'g5', 'd6'], ['g5', 'c5', 'd6'], ['g4', 'd5', 'c6'], ['d5', 'g5', 'c6']][v]!.forEach((k, i) => s.add(chip(nn(k), 0.3, 0.8, { shape: 'square', dec: 0.2, cut: 3000, sus: 0.2 }), 0.62 + 0.03 * i, 0.26));
    return s.eq([['peak', 1300, 4, 0.7]]).verb(0.2, 1).x;
  },
  'boost-loop': () => ring(1.28, (b, n) => {
    const parts: [number, number, Shape][] = [[N('c3'), 0.42, 'saw'], [N('c3') + 1.4, 0.36, 'saw'], [N('g3'), 0.28, 'saw'], [N('c4') + 0.7, 0.22, 'square'], [N('d4'), 0.1, 'tri']];
    const x = new Float32Array(n);
    for (const [hz, a, sh] of parts) {
      const c = Math.round((hz * n) / SR), t = table(sh, hz);
      for (let i = 0; i < n; i++) x[i]! += a * osc(t, ((c * i) % n) / n);
    }
    const w = noiseLoop(n, 'boost-air', [['bp', 1900, 0.8], ['lp', 4200]]);
    const f = new Svf();
    for (let p = -n; p < n; p++) {
      const i = p < 0 ? p + n : p;
      const ph = (TAU * i) / n;
      if ((i & 7) === 0) f.set(1250 + 650 * Math.sin(ph * 12) + 150 * Math.sin(ph * 2), 1.1);
      const v = f.run(x[i]!);
      if (p >= 0) { b.l[i] = v * (0.86 + 0.14 * Math.sin(ph * 12)) + w[i]! * 0.55; b.r[i] = b.l[i]!; }
    }
  }),
  // Once round, and one hears the turn: up to the top in one go, over it and back, or there and up again.
  trick: (r, v) => {
    const s = new Shot(0.62, r);
    [['c5', 'e5', 'g5', 'c6'], ['g5', 'e5', 'c5', 'c6'], ['e5', 'c5', 'g5', 'c6']][v]!.forEach((k, i) => s.add(chip(nn(k), i === 3 ? 0.2 : 0.045, 0.8, { shape: 'pulse25', dec: 0.13, cut: 3200, sus: 0.25 }), i * 0.043, 0.6).add(mallet(nn(k), 0.25, 0.6, 'celesta'), i * 0.043, 0.3));
    return s.add(air(r, 0.28, sweep(700, 3400), bell(1.2), 1.4), 0, 0.3).verb(0.18, 0.7).x;
  },
  'trick-double': (r) => {
    const s = new Shot(0.95, r);
    ['c5', 'e5', 'g5', 'c6', 'd5', 'g5', 'a5', 'd6', 'e6'].forEach((k, i) => s.add(chip(nn(k), i === 8 ? 0.28 : 0.042, 0.8, { shape: 'pulse25', dec: 0.15, cut: 3300, sus: 0.25 }), i * 0.042 + (i > 3 ? 0.035 : 0), 0.55).add(mallet(nn(k), i === 8 ? 0.5 : 0.22, 0.65, 'celesta'), i * 0.042 + (i > 3 ? 0.035 : 0), 0.32));
    return s.add(air(r, 0.24, sweep(700, 3000), bell(1.2), 1.4), 0, 0.28).add(air(r, 0.28, sweep(900, 4000), bell(1.2), 1.4), 0.2, 0.3).verb(0.2, 0.9).x;
  },
  // Paid out: rolled upwards, with a ring on top. Only roots and fifths, which are right in every chord of every song.
  wheelie: (r) => {
    const s = new Shot(0.62, r);
    ['c4', 'g4', 'c5', 'g5'].forEach((k, i) => s.add(epiano(nn(k), 0.17, 0.78, { bright: 0.8 }), 0.026 * i, 0.42));
    s.add(roundBass(nn('c3'), 0.14, 0.75, r), 0, 0.26);
    chime(s, 'c6', 0.104, 0.52, 0.12, 0.42);
    return s.verb(0.1, 0.4).x;
  },
  // That was close: he lets go of his breath, and two strings say that it went well.
  saved: (r) => {
    const s = new Shot(0.7, r);
    s.add(air(r, 0.26, sweep(1500, 620), (t, u) => Math.min(1, t / 0.03) * (1 - u) ** 1.3, 1.6), 0, 0.75).add(air(r, 0.22, sweep(2900, 2000), (t, u) => Math.min(1, t / 0.03) * (1 - u) ** 1.6, 1.2), 0, 0.3);
    for (const [k, t, g] of [['g4', 0.03, 0.55], ['c5', 0.13, 0.75], ['g5', 0.135, 0.4]] as const) s.add(pluck(nn(k), 0.34, 0.85, r, { bright: 0.75, t60: 1.1 }), t, g);
    return s.verb(0.12, 0.5).x;
  },
  // Out of the loop: a round figure that ends where it began, one floor higher.
  looped: (r) => {
    const s = new Shot(0.95, r);
    ['c5', 'e5', 'g5', 'e5', 'c5', 'g4', 'c5', 'c6'].forEach((k, i) => {
      const end = i === 7, t = 0.052 * i;
      s.add(mallet(nn(k), end ? 0.5 : 0.16, 0.6 + 0.04 * i, 'vibes'), t, 0.55).add(epiano(nn(k), end ? 0.3 : 0.07, 0.7, { bright: 0.9 }), t, 0.3);
    });
    return s.verb(0.16, 0.7).x;
  },
  // A breath of air going up, and the free wheel begins to tick.
  'wheel-up': (r, v) => {
    const s = new Shot(0.3, r);
    s.add(air(r, [0.15, 0.17, 0.14, 0.16][v]!, sweep([640, 560, 600, 690][v]!, [3200, 2800, 3000, 3400][v]!, 0.8), (_, u) => Math.min(1, u / 0.16) * (1 - u) ** 1.7, 2.6), 0, 0.85);
    for (let k = 0, t = 0.066; k < 4; k++) { s.add(tick(r, [2600, 2720, 2480, 2840][v]! + 160 * (k % 2), 0.004), t, 0.5 - 0.05 * k); t += 0.043 - 0.004 * k; }
    return s.x;
  },
  // A card in the spokes. It is played higher and higher, so it has a colour but no note.
  'wheel-tick': (r, v) => new Shot(0.07, r).add(struck(0.055, [[780, [0.4, 0.5, 0.32, 0.44][v]!, 0.009], [1560 * [1, 0.985, 1.015, 1.005][v]!, [0.6, 0.48, 0.66, 0.54][v]!, 0.0085], [2390 * [1, 1.03, 0.97, 1.05][v]!, [0.42, 0.3, 0.36, 0.5][v]!, 0.006]], r, 0.22), 0, 0.9).add(air(r, 0.014, sweep(2900, 1700), exp(0.003)), 0, 0.4).x,
  // Rubber on the road, and once more, smaller.
  'wheel-down': (r, v) => {
    const s = new Shot(0.2, r);
    for (const [t, g] of [[0, 1], [[0.058, 0.066, 0.052, 0.072][v]!, [0.45, 0.4, 0.5, 0.36][v]!]] as const) {
      s.add(tone('sine', 0.08, (x) => [118, 108, 124, 113][v]! + 90 * Math.exp(-x / 0.012), exp(0.016)), t, 0.4 * g).add(tone('tri', 0.05, (x) => [390, 350, 425, 370][v]! + 260 * Math.exp(-x / 0.007), exp(0.012)), t, 0.7 * g);
      s.add(air(r, 0.05, sweep(2300, 900), exp(0.01), 0.9), t, 1.2 * g);
    }
    return s.x;
  },
  honk: (r, v) => {
    const s = new Shot(0.62, r);
    const [a, b, plan] = ([['g4', 'c5', [[0, 0.17]]], ['e4', 'a4', [[0, 0.09], [0.14, 0.17]]], ['d4', 'g4', [[0, 0.3]]]] as [string, string, [number, number][]][])[v]!;
    for (const [t, len] of plan) for (const [k, g] of [[a, 0.6], [b, 0.55]] as const) s.add(tone('reed', len, (x) => N(k) * (1 - 0.05 * Math.exp(-x / 0.012)), (_, u) => Math.min(1, u * 30) * (1 - 0.25 * u), 0.004), t, g);
    return s.eq([['peak', 1150, 4, 1.2], ['hp', 260], ['lp', 3000, 0.7]]).verb(0.13, 0.7, 2600).x;
  },
  boing: (r) => new Shot(0.75, r).add(tone('tri', 0.6, (t) => 205 * (1 + 0.95 * (1 - Math.exp(-t / 0.05))) * (1 + 0.16 * Math.exp(-t / 0.22) * Math.sin(TAU * 13 * t)), exp(0.17)), 0, 0.85)
    .add(tone('sine', 0.5, (t) => 410 * (1 + 0.95 * (1 - Math.exp(-t / 0.05))) * (1 + 0.16 * Math.exp(-t / 0.22) * Math.sin(TAU * 13 * t)), exp(0.1)), 0, 0.28)
    .add(air(r, 0.12, sweep(500, 1600), exp(0.035)), 0, 0.4).add(thump(r, 170, 95, 0.035, 0.3), 0, 0.5).verb(0.1, 0.5).x,
  'thud-taxi': (r) => new Shot(0.55, r).add(thump(r, 150, 72, 0.055, 0.8), 0, 0.5).add(struck(0.4, [[212, 0.42, 0.09], [387, 0.55, 0.075], [623, 0.4, 0.055], [981, 0.22, 0.035], [1490, 0.11, 0.02]], r, 0.35), 0, 0.95)
    .add(struck(0.2, [[214, 0.4, 0.05], [391, 0.3, 0.04]], r, 0.1), 0.075, 0.3).drive(1.3).x,
  crash: (r) => {
    const s = new Shot(1.9, r);
    s.add(thump(r, 150, 55, 0.07, 1, 0.8), 0, 0.6).add(air(r, 0.22, sweep(2600, 500), exp(0.06), 0.7, 'lp'), 0, 0.55);
    // Cans, spokes and one stray hubcap, thinning out as they settle.
    let t = 0.03;
    for (let k = 0; k < 15; k++) {
      const can = 520 + 900 * r();
      const g = 0.62 * Math.exp(-k / 8) * (0.7 + 0.5 * r());
      s.add(struck(0.28, [[can, 0.5, 0.045], [can * 1.62, 0.36, 0.035], [can * 2.41, 0.24, 0.024], [can * 3.3, 0.1, 0.015]], r, 0.25), t, g);
      if (k % 3 === 1) s.add(thump(r, 140 + 60 * r(), 80, 0.03, 0.5), t, g * 0.7);
      t += 0.035 + 0.05 * r() + k * 0.0035;
    }
    for (let k = 0; k < 9; k++) s.add(struck(0.16, [[690, 0.4, 0.03], [1118, 0.3, 0.024], [1663, 0.15, 0.016]], r, 0.1), 0.98 + 0.4 * (1 - 0.82 ** k), 0.24 * 0.86 ** k);
    s.add(struck(0.7, [[1568, 0.5, 0.15], [1575, 0.4, 0.16], [2790, 0.25, 0.08]], r, 0.05), 0.42, 0.24);
    s.add(tone('tri', 0.42, sweep(N('g5'), N('g4'), 0.8), (_, u) => (1 - u) ** 1.2), 0.06, 0.18);
    return s.eq([['lp', 6500, 0.6]]).drive(1.2).verb(0.12, 0.6).x;
  },
  bonk: (r, v) => new Shot(0.32, r).add(tone('sine', 0.2, (t) => [330, 262][v]! * (0.72 + 0.28 * Math.exp(-t / 0.02)), exp(0.045)), 0, 0.9)
    .add(tone('tri', 0.12, (t) => [742, 590][v]! * (0.8 + 0.2 * Math.exp(-t / 0.015)), exp(0.02)), 0, 0.4).add(air(r, 0.07, sweep(1600, 500), exp(0.018), 0.8), 0, 0.5).x,
  // Up over the edge in little grabs, each higher and quicker than the last, and then: phew.
  scramble: (r) => {
    const s = new Shot(0.85, r);
    let t = 0;
    for (let k = 0; k < 5; k++) {
      const len = 0.078 - 0.008 * k, hz = 440 * 1.19 ** k;
      s.add(rub(r, len, sweep(hz, hz * 1.3), (_, u) => Math.min(1, u * 7) * (1 - u) ** 0.6, 72, 1.1), t, 0.62 + 0.09 * k);
      t += len * 0.95;
    }
    s.add(thump(r, 200, 140, 0.013, 0.5, 0.4), t, 0.2);
    const phew: Curve = (_, u) => 900 + 520 * Math.sin(Math.PI * u ** 0.62) - 260 * u;
    s.add(tone('sine', 0.26, phew, bell(0.9)), t + 0.06, 0.2).add(air(r, 0.27, phew, bell(0.8), 4), t + 0.055, 0.32);
    return s.x;
  },
  recover: (r) => {
    const s = new Shot(0.9, r);
    s.add(tone('tri', 0.3, sweep(N('g4'), N('g5'), 0.9), (_, u) => Math.min(1, u * 9) * (0.55 + 0.45 * u) * Math.min(1, (1 - u) * 6)), 0, 0.5);
    s.add(tone('square', 0.3, sweep(N('g4'), N('g5'), 0.9), (_, u) => Math.min(1, u * 9) * u * Math.min(1, (1 - u) * 6)), 0, 0.12);
    chime(s, 'g5', 0.27, 0.45, 0.3, 0.25);
    chime(s, 'c6', 0.35, 0.5, 0.45, 0.25);
    return s.eq([['lp', 6000, 0.6]]).verb(0.2, 0.9).x;
  },
  helmet: (r) => {
    const s = new Shot(1.7, r);
    s.add(tick(r, 1250, 0.012), 0, 0.5).add(thump(r, 180, 120, 0.02, 0.3), 0, 0.4);
    ['c5', 'e5', 'g5', 'c6', 'e6'].forEach((k, i) => chime(s, k, 0.05 + i * 0.085, 0.5 + 0.05 * i, i === 4 ? 0.9 : 0.3, 0.22));
    ['c4', 'g4', 'c5', 'e5'].forEach((k) => s.add(pad(nn(k), 0.7, 0.75, r, { cut: 1900, att: 0.06, rel: 0.35 }), 0.4, 0.3).add(epiano(nn(k), 0.8, 0.6), 0.39, 0.22));
    return s.verb(0.26, 1.3).x;
  },
  // A flick of the wrist, and something flat that spins away from it: the whoosh flutters eight times a second and more.
  toss: (r, v) => {
    const spin = [21, 24, 18][v]!;
    const s = new Shot(0.42, r);
    s.add(air(r, 0.34, (_, u) => 900 + 1500 * Math.sin(Math.PI * u ** 0.6), (t, u) => Math.min(1, t / 0.014) * (1 - u) ** 1.7 * (0.6 + 0.4 * Math.sin(TAU * spin * t)), 1.5), 0, 1);
    s.add(tone('tri', 0.09, sweep([420, 460, 390][v]!, [700, 760, 650][v]!, 0.7), (_, u) => (1 - u) ** 1.4), 0, 0.28);
    return s.add(tick(r, 1900, 0.004), 0, 0.25).x;
  },
  // A tin bin goes over, and its lid takes its time to lie down.
  clatter: (r, v) => {
    const s = new Shot(1.1, r);
    const hz = [310, 355, 285, 332][v]!;
    s.add(struck(0.5, [[hz, 0.5, 0.06], [hz * 1.58, 0.5, 0.055], [hz * 2.7, 0.62, 0.05], [hz * 4.2, 0.45, 0.03]], r, 0.6), 0, 0.95).add(thump(r, 150, 80, 0.04, 0.9), 0, 0.4);
    let t = 0.16;
    for (let k = 0; k < 11; k++) {
      s.add(struck(0.16, [[hz * 3.1, 0.5, 0.022], [hz * 5.3, 0.35, 0.014], [hz * 7.9, 0.18, 0.008]], r, 0.3), t, 0.42 * 0.86 ** k);
      t += [0.105, 0.092, 0.118, 0.1][v]! * 0.84 ** k + 0.014;
    }
    return s.eq([['lp', 6500, 0.6]]).x;
  },
  // Cardboard, or a bag full of it.
  carton: (r, v) => {
    const s = new Shot(0.5, r);
    s.add(struck(0.2, [[[172, 148][v]!, 1, 0.028], [[405, 366][v]!, 0.6, 0.016]], r, 0.5), 0, 0.6).add(thump(r, 160, 85, 0.035, 1.2, 0.6), 0, 0.6).add(air(r, 0.06, sweep(1900, 800), exp(0.015), 0.8), 0, 1.1);
    let t = 0.03;
    for (let k = 0; k < 7; k++) { s.add(air(r, 0.05, sweep(2100 + 1500 * r(), 900), exp(0.012), 0.9), t, 0.85 * 0.8 ** k); t += 0.02 + 0.03 * r(); }
    return s.x;
  },
  'game-over': (r) => {
    const s = new Shot(2.7, r);
    const chords: [number, number, string[], string][] = [[0, 0.5, ['f3', 'a3', 'c4', 'e4'], 'f2'], [0.5, 0.5, ['f3', 'ab3', 'c4', 'd4'], 'f2'], [1, 1.15, ['e3', 'g3', 'b3', 'd4'], 'c2']];
    for (const [t, d, ns, b] of chords) {
      ns.forEach((k, i) => s.add(epiano(nn(k), d, 0.62, { bright: 0.8 }), t + 0.016 * i, 0.3).add(pad(nn(k), d * 0.9, 0.6, r, { cut: 700, att: 0.1, rel: 0.4 }), t, 0.22));
      s.add(roundBass(nn(b), d, 0.7, r, { tone: 0.7 }), t, 0.42);
    }
    // The Sammy motif, folded downwards.
    s.add(phrase([[0, 0.25, 'e5'], [0.25, 0.25, 'c5'], [0.5, 0.25, 'd5'], [0.75, 0.25, 'c5'], [1, 0.9, 'g4']].map(([t, d, k]) => ({ t: t as number, dur: d as number, midi: nn(k as string), vel: 0.75 })), VOICES.square, r), 0, 0.75);
    s.add(mallet(nn('d6'), 0.9, 0.45, 'celesta'), 1.25, 0.12);
    return s.verb(0.26, 1.7, 3200, 1).x;
  },
  'new-best': (r) => {
    const s = new Shot(3.4, r);
    const st = 0.112;
    const tune: [number, number, string][] = [[0, 1, 'g4'], [1, 1, 'a4'], [2, 2, 'c5'], [4, 3, 'e5'], [7, 3, 'd5'], [10, 2, 'e5'], [12, 11, 'g5']];
    const lead = tune.map(([a, d, k]) => ({ t: a * st, dur: d * st - 0.012, midi: nn(k), vel: 0.92 }));
    s.add(phrase(lead, VOICES.neon, r), 0, 1.15);
    s.add(phrase(lead.slice(3).map((x, i) => ({ ...x, midi: nn(['c5', 'b4', 'c5', 'e5'][i]!), vel: 0.7 })), VOICES.neon, r), 4 * st, 0.55);
    tune.forEach(([a, d, k]) => s.add(mallet(nn(k) + 12, d * st + 0.2, 0.7, 'celesta'), a * st, 0.2));
    const hits: [number, number, string[], string][] = [[0, 3.6, ['e4', 'g4', 'c5'], 'c3'], [4, 2.6, ['f4', 'a4', 'c5'], 'f2'], [7, 2.8, ['g4', 'b4', 'd5'], 'g2'], [10, 1.8, ['g4', 'bb4', 'd5'], 'bb2'], [12, 10, ['e4', 'g4', 'c5', 'd5'], 'c2']];
    for (const [a, d, ns, b] of hits) {
      ns.forEach((k) => s.add(chip(nn(k), d * st, 0.85, { shape: 'saw', dec: 0.35, cut: 2700, sus: 0.45 }), a * st, 0.3).add(pad(nn(k) - 12, d * st, 0.8, r, { cut: 1600, att: 0.02, rel: 0.25 }), a * st, 0.32));
      s.add(roundBass(nn(b), d * st, 0.9, r), a * st, 0.26).add(kick(r, { f0: 62, dec: 0.12, click: 0.3 }), a * st, 0.3);
    }
    for (const [a, g] of [[4, 0.3], [10, 0.25], [11, 0.32], [11.5, 0.36]] as const) s.add(snare(r, { dec: 0.1, lp: 6200 }), a * st, g);
    s.add(metal(r, { dec: 0.8, hp: 4200, lp: 8200, noise: 0.8 }), 12 * st, 0.16);
    ['g5', 'c6', 'e6', 'g6', 'c7'].forEach((k, i) => s.add(mallet(nn(k), 0.6, 0.7, 'celesta'), 13 * st + i * 0.06, 0.2));
    return s.drive(1.1).verb(0.24, 1.6).x;
  },
  stage: (r) => {
    const s = new Shot(1.65, r);
    ['g4', 'c5', 'd5', 'e5', 'a5'].forEach((k, i) => { chime(s, k, i * 0.055, 0.5, 0.8, 0.22); });
    ['c4', 'g4', 'd5'].forEach((k) => s.add(pad(nn(k), 0.75, 0.7, r, { cut: 1300, att: 0.12, rel: 0.4 }), 0, 0.3));
    return s.add(roundBass(nn('c3'), 0.8, 0.6, r), 0, 0.25).verb(0.3, 1.7).x;
  },
  go: (r) => {
    const s = new Shot(1, r);
    ['g4', 'c5', 'g5'].forEach((k, i) => { chime(s, k, 0, 0.5, 0.5, i === 2 ? 0.3 : 0.1); s.add(chip(nn(k), 0.28, 0.85, { shape: 'square', cut: 2600, dec: 0.22, sus: 0.45 }), 0, 0.3); });
    return s.add(air(r, 0.4, sweep(1200, 3600), bell(1.2)), 0, 0.18).verb(0.2, 0.9).x;
  },
  'menu-move': (r) => new Shot(0.12, r).add(chip(nn('e5'), 0.035, 0.7, { shape: 'square', dec: 0.03, cut: 2400, sus: 0.05, rel: 0.012 }), 0, 0.8).add(tick(r, 1500, 0.003), 0, 0.25).x,
  'menu-ok': (r) => { const s = new Shot(0.5, r); chime(s, 'c5', 0, 0.6, 0.12, 0.15); chime(s, 'g5', 0.06, 0.8, 0.3, 0.25); return s.verb(0.14, 0.6).x; },
  'menu-back': (r) => { const s = new Shot(0.42, r); chime(s, 'e5', 0, 0.6, 0.1, 0.1); chime(s, 'e6', 0, 0.3, 0.08, 0.05); chime(s, 'a4', 0.06, 0.6, 0.22, 0.1); chime(s, 'a5', 0.06, 0.4, 0.17, 0.05); return s.verb(0.1, 0.5, 2800).x; },
  unlock: (r) => {
    const s = new Shot(1.8, r);
    s.add(tick(r, 1150, 0.014), 0, 0.9).add(tick(r, 1750, 0.01), 0.055, 0.8).add(thump(r, 200, 130, 0.02, 0.3), 0.055, 0.4);
    ['c5', 'd5', 'g5', 'a5', 'd6', 'g6'].forEach((k, i) => chime(s, k, 0.16 + i * 0.062, 0.5, i === 5 ? 0.7 : 0.35, 0.22));
    ['g3', 'c4', 'e4', 'a4'].forEach((k) => s.add(pad(nn(k), 0.65, 0.7, r, { cut: 1700, att: 0.18, rel: 0.4 }), 0.2, 0.26));
    return s.verb(0.3, 1.5).x;
  },
  pigeons: (r, v) => {
    const s = new Shot(0.95, r);
    for (let bird = 0; bird < 3; bird++) {
      const rate = 13 + 3 * r() + v, ph = r() * TAU, d = 0.5 + 0.25 * r();
      s.add(air(r, d, (t, u) => 900 + 700 * u + 500 * Math.sin(TAU * rate * t + ph), (t, u) => Math.max(0, Math.sin(TAU * rate * t + ph)) ** 1.6 * Math.min(1, u * 9) * (1 - u) ** 1.1, 0.9), bird * 0.05 * r(), 0.75 - 0.15 * bird);
    }
    for (let k = 0; k < 2; k++) s.add(tone('tri', 0.2, (_, u) => (370 + 40 * v + 30 * k) * (1 + 0.12 * Math.sin(Math.PI * u)), (t, u) => Math.sin(Math.PI * u) * (0.65 + 0.35 * Math.sin(TAU * 28 * t))), 0.03 + 0.24 * k, 0.2);
    return s.x;
  },
  train: (r) => {
    const s = new Shot(4.1, r);
    const pass: Curve = (_, u) => Math.sin(Math.PI * clamp(u * 1.02, 0, 1)) ** 1.1;
    s.add(air(r, 4, () => 170, pass, 0.7, 'lp'), 0, 1.7).add(air(r, 4, (_, u) => 680 - 160 * u, pass, 0.8), 0, 0.95).add(air(r, 4, (_, u) => 2300 - 600 * u, (t, u) => pass(t, u) ** 2, 1), 0, 0.2);
    for (const hz of [98, 146.8, 196]) s.add(tone('saw', 4, (_, u) => hz * (1.03 - 0.06 * u), pass, 0.006), 0, 0.035);
    for (let k = 0; k < 9; k++) for (const [o, g] of [[0, 1], [0.105, 0.85]] as const) {
      const t = 0.14 + k * 0.43 + o;
      const e = pass(0, t / 4) ** 0.8;
      s.add(thump(r, 130, 62, 0.05, 1, 0.7), t, e * g * 0.62).add(struck(0.18, [[430, 0.45, 0.034], [905, 0.34, 0.024], [1540, 0.18, 0.015]], r, 0.2), t, e * g * 0.8);
    }
    return s.eq([['lp', 5200, 0.6]]).drive(1.1).verb(0.12, 1.1, 2200).x;
  },
  'subway-door': (r) => {
    const s = new Shot(1.6, r);
    [['a5', 0], ['d5', 0.34]].forEach(([k, t]) => s.add(mallet(nn(k as string), 0.9, 0.75, 'vibes'), t as number, 0.8).add(tone('sine', 0.7, () => N(k as string), exp(0.28)), t as number, 0.35).add(mallet(nn(k as string) + 12, 0.4, 0.5, 'celesta'), t as number, 0.12));
    return s.eq([['lp', 4200, 0.6]]).verb(0.28, 1.2, 3200).x;
  },
  splash: (r, v) => {
    const s = new Shot(0.75, r);
    s.add(air(r, 0.42, sweep(2900 - 400 * v, 700), (t) => Math.min(1, t / 0.008) * Math.exp(-t / 0.09), 0.7), 0, 1).add(air(r, 0.3, sweep(900, 300), exp(0.05), 0.8, 'lp'), 0, 0.7);
    for (let k = 0; k < 14; k++) { const f = 500 + 1500 * r(); s.add(tone('sine', 0.035 + 0.03 * r(), sweep(f, f * 1.7), bell(1.2)), 0.06 + 0.45 * r() ** 1.3, 0.24 * r()); }
    return s.x;
  },
  steam: (r) => new Shot(0.95, r).add(air(r, 0.85, (_, u) => 3400 - 1100 * u, (_, u) => Math.min(1, u * 9) * (1 - u) ** 1.3, 0.7), 0, 0.9).add(air(r, 0.6, sweep(900, 500), (_, u) => Math.min(1, u * 6) * (1 - u) ** 2, 0.8), 0, 0.35).eq([['lp', 6000, 0.6]]).x,
  thunder: (r, v) => {
    const s = new Shot(3.2, r);
    const n = s.x.length;
    const f = new Svf(), g = new Svf();
    let e = 0, target = 1, hold = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      if (hold-- <= 0) { target = 0.35 + 0.9 * r(); hold = (0.05 + 0.16 * r()) * SR; }
      e += (target - e) * 0.0007;
      if ((i & 31) === 0) { f.set(120 + 480 * Math.exp(-t / 0.5), 0.6); g.set(330 + 900 * Math.exp(-t / 0.3), 0.6); }
      s.x[i] = g.run(f.run(r() * 2 - 1)) * e * Math.min(1, t / (v ? 0.12 : 0.05)) * Math.exp(-t / (v ? 1 : 0.8)) * Math.min(1, (3.2 - t) / 0.6);
    }
    return s.verb(0.5, 2, 1300, 1.3).x;
  },
  loop: (r) => {
    const s = new Shot(1.45, r);
    const turn = (u: number): number => Math.sin(TAU * 3 * u ** 1.25);
    s.add(air(r, 1.2, (_, u) => 750 + 900 * u + (450 + 500 * u) * turn(u), (_, u) => (0.6 + 0.4 * turn(u)) * Math.min(1, u * 40) * Math.min(1, (1 - u) * 6), 1.8), 0, 0.85);
    s.add(tone('tri', 1.15, (_, u) => N('c4') * 2 ** (1.25 * u + 0.16 * turn(u)), (_, u) => (0.55 + 0.45 * turn(u)) * Math.min(1, u * 40) * Math.min(1, (1 - u) * 7), 0.004), 0, 0.42);
    ['g5', 'c6', 'e6'].forEach((k, i) => s.add(mallet(nn(k), 0.35, 0.7, 'celesta'), 1 + 0.045 * i, 0.3));
    return s.verb(0.18, 0.9).x;
  },
  ...RO_MAKE,
};

/** Removes leading and trailing silence, fades the ends and normalises to −3 dBFS. */
function finish(x: Float32Array, loop: boolean): Float32Array {
  eq1(x, [['hp', 38]], loop);
  let m = peak(x);
  if (!loop) {
    const n = x.length;
    const at = (i: number): number => Math.abs(x[i]!);
    let a = 0, b = n - 1;
    while (a < b && at(a) < m * 0.006) a++;
    while (b > a && at(b) < m * 0.0025) b--;
    // Whooshes that swell in from nothing would feel late, so they start where they become audible.
    let on = a;
    while (on < b && at(on) < m * 0.045) on++;
    const swell = on - a > 0.002 * SR;
    if (swell) a = on - 30;
    x = x.slice(Math.max(0, a - 20), Math.min(n, b + 200));
    const rise = swell ? 60 : 12;
    const f = Math.min(x.length >> 2, Math.round(0.02 * SR));
    for (let i = 0; i < f; i++) x[x.length - 1 - i]! *= i / f;
    for (let i = 0; i < rise; i++) x[i]! *= i / rise;
    m = peak(x);
  }
  const g = db(-3.2) / m;
  for (let i = 0; i < x.length; i++) x[i]! *= g;
  return x;
}

export function renderSfx(name: string, v: number): Float32Array {
  const make = MAKE[name];
  if (!make) throw new Error(`no recipe for ${name}`);
  const x = finish(make(rng(`sfx/${name}/${v}`), v), !!SFX_DEFS[name]!.loop);
  return name.startsWith('ro-') ? settle(name, x) : x;
}

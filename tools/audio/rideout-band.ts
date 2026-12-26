/**
 * Arranges the parts of the ride-out song (rideout-score.ts). Bed, beat and riff come round after eight bars, the lead after sixteen,
 * so that a part is small enough to be fetched on the way and still has a tune that takes its time. The finale is over before anybody
 * could hear its tune twice. The kits at the end are drums that fit every part, so that no two evenings need to have the same ones.
 */
import { HP, KICK, REST, Session, master, mix } from './arrange.ts';
import type { Hit, Stems } from './arrange.ts';
import { HORNS, WHISTLE, conga, cowbell, dead, pan, slap, timbale } from './latin.ts';
import { OTHER } from './rideout-score.ts';
import type { PartName } from './rideout-score.ts';
import { chordAt, stepsOf } from './score.ts';
import type { Note, Score } from './score.ts';
import { SCORES } from './songs.ts';
import {
  VOICES, addTo, brush, chip, chorus, clap, clav, compress, duck, epiano, eq, hat, kick, level, mallet, metal, mtof, organ, pad, pingpong, pluck, reverb, ride,
  rim, roundBass, saturate, shaker, snare, stereo, swish, synthBass, tape, tom, tremolo, verb, width,
} from './synth.ts';
import type { St } from './synth.ts';

/** How often bed and beat come round while the tune does once. */
export const ROUNDS = 2;

const half = (s: Score): Score => {
  const end = stepsOf(s) / ROUNDS;
  const cut = <T extends { at: number }>(ns: T[]): T[] => ns.filter((x) => x.at < end);
  return { ...s, bars: end / 16, chords: cut(s.chords), bass: cut(s.bass), lead: cut(s.lead), counter: cut(s.counter), lick: cut(s.lick ?? []) };
};

/** Thumb, pop and ghost, as the score accents them. */
function slapped(q: Session, dst: St): void {
  const loud = (n: Note): number => n.vel / 0.78;
  q.notes(dst, q.s.bass.filter((n) => loud(n) < 0.55), (x) => dead(q.r, mtof(x.midi + 12)), { slop: 2 });
  q.notes(dst, q.s.bass.filter((n) => loud(n) >= 0.55 && loud(n) < 1.05), (x, d) => slap(x.midi, d * 0.88, x.vel, q.r, false), { slop: 2 });
  q.notes(dst, q.s.bass.filter((n) => loud(n) >= 1.05), (x, d) => slap(x.midi, d * 0.8, x.vel, q.r, true), { slop: 2 });
}

/** The nearest note of the chord at least `gap` semitones below. */
function under(q: Session, n: Note, gap = 3): number {
  const pcs = chordAt(q.s, n.at).v.map((m) => m % 12);
  let m = n.midi - gap;
  while (!pcs.includes(m % 12)) m--;
  return m;
}

/** A line for the brass: `voices` of them, close together, each a little late in its own way. */
function section(q: Session, dst: St, ns: Note[], voices: number, late = 4): void {
  let line = ns;
  for (let k = 0; k < voices; k++) {
    // One breath per note: they are stabs, not a melody.
    for (const n of line) q.sing(dst, [{ ...n, len: n.len * 0.82 }], HORNS, { pan: [0, -0.3, 0.3][k]!, slop: 5, late: late + 2 * k });
    line = line.map((n) => ({ ...n, midi: under(q, n), vel: n.vel * 0.92 }));
  }
}

/** Long notes get a second voice below. */
const second = (q: Session, ns: Note[], from = 0): Note[] => ns.filter((n) => n.at >= from && n.len >= 2).map((n) => ({ ...n, midi: under(q, n), vel: n.vel * 0.85 }));

/** Kick patterns the bass has to know about: it makes room for each of them. */
const KICKS: Record<'harlem' | 'sunset', string[]> = { harlem: ['9.....6.9..5....', '9..5..6.9....5..'], sunset: ['9..5..6.9..5..6.', '9..5..6.9..5....'] };

interface Desk { bed: (q: Session) => St; beat: (q: Session) => St; lead: (q: Session) => St; riff?: (q: Session) => St; /** Bass and chords for the other way round. */ other?: (q: Session) => St }

const harlem: Desk = {
  bed: (q) => {
    const bass = q.bus(), cl = q.bus(), ky = q.bus();
    slapped(q, bass);
    duck(bass, q.hits(KICKS.harlem), 0.3, 0.12);
    q.comp(cl, [
      [{ s: 2, d: 0.8, v: 0.5, top: true }, { s: 3, d: 1.2, v: 0.78 }, { s: 7, d: 0.8, v: 0.55, top: true }, { s: 10, d: 1.3, v: 0.8 }, { s: 14, d: 1.4, v: 0.68 }],
      [{ s: 3, d: 1.2, v: 0.78 }, { s: 6, d: 0.7, v: 0.5, top: true }, { s: 7, d: 1.4, v: 0.74 }, { s: 10, d: 0.8, v: 0.6, top: true }, { s: 11, d: 1.4, v: 0.78 }, { s: 15, d: 0.8, v: 0.5, push: true }],
    ], [{ s: 2, d: 0.8, v: 0.5, top: true }, { s: 3, d: 1.4, v: 0.78 }, { s: 6, d: 1.2, v: 0.6 }, { s: 10, d: 1.2, v: 0.78 }, { s: 13, d: 1.2, v: 0.62 }],
    (m, d, v) => clav(m, d, v, q.r, { wah: 1, dec: 0.26 }), { strum: 0.003, slop: 3, spread: 0.3 });
    const keys: Hit[][] = [[{ s: 0, d: 5, v: 0.55 }, { s: 6, d: 9, v: 0.48 }]];
    q.comp(ky, keys, [{ s: 0, d: 7.2, v: 0.55 }, { s: 8, d: 7.2, v: 0.5 }], (m, d, v) => epiano(m, d, v, { bright: 1.1, tine: 1.3 }), { strum: 0.008, spread: 0.45 });
    q.notes(ky, q.s.lick ?? [], (x, d) => epiano(x.midi, d + 0.15, x.vel, { bright: 1.1, tine: 1.3 }), { slop: 3, pan: 0.25 });
    tremolo(ky, 5.2, 0.25);
    let bed = mix(q.n, [[bass, -19.8, [HP(36), ['peak', 420, -2, 0.9], ['peak', 1700, 2, 0.8]]], [cl, -25, [HP(300)]], [ky, -24.5, [HP(210), ['peak', 380, -2, 0.9]]]]);
    verb(bed, 0.06, { decay: 0.8, size: 0.6, damp: 3600, hp: 380 });
    bed = tape(bed, { wow: 0.4, flutter: 0.5, drive: 1.4, lp: 9600 });
    return bed;
  },
  beat: (q) => {
    const k = q.bus(), sn = q.bus(), cp = q.bus(), h = q.bus(), oh = q.bus(), cb = q.bus(), hi = q.bus(), lo = q.bus(), sl = q.bus(), sh = q.bus();
    q.drum(k, (r) => kick(r, { f0: 57, f1: 185, dec: 0.15, click: 0.3, drive: 1.7 }), KICKS.harlem, 1, { slop: 1.5, fills: { 8: '9.....6.9..6..7.' } });
    q.drum(sn, (r) => snare(r, { tone: 196, dec: 0.12, noise: 0.62, body: 0.5, lp: 7000 }), ['....9..2....9...', '....9....2..9..3'], 1, { slop: 2, fills: { 4: '....9..2....9.35', 8: '....9..3..4.9567' } });
    q.drum(cp, (r) => clap(r, { dec: 0.09, f: 1300 }), ['....7.......7...'], 1, { slop: 3, late: 3 });
    q.drum(h, (r) => hat(r, 0.026, 6400), ['7354735473547354'], 1, { pan: 0.34, slop: 2 });
    q.drum(oh, (r) => hat(r, 0.1, 5900), ['..............6.', '..5...........6.'], 1, { pan: 0.34 });
    // The bell walks in the rhythm of the tune.
    q.drum(cb, (r) => cowbell(r, 560, 0.045), ['8..5..7...6.5...', '8..5..7...6...5.'], 1, { pan: -0.22, slop: 2 });
    q.drum(hi, (r) => conga(r, 268, 'open'), ['......57......67', '......57.5....67'], 1, { pan: -0.45, slop: 3 });
    q.drum(lo, (r) => conga(r, 190, 'open'), ['..........6.....', '...........6....'], 1, { pan: -0.3, slop: 3 });
    q.drum(sl, (r) => conga(r, 300, 'slap'), ['....6.......5...', '..3.6.......5...'], 1, { pan: -0.42, slop: 3 });
    q.drum(sh, (r) => shaker(r, 0.05, 6600), ['5243524352435243'], 1, { pan: 0.55, slop: 3 });
    const beat = mix(q.n, [[k, -23.5, KICK], [sn, -25.5, [HP(150)]], [cp, -29.5, [HP(550)]], [h, -34, [HP(4500)]], [oh, -36.5, [HP(4500)]], [cb, -34.5, [HP(420)]], [hi, -31], [lo, -31.5], [sl, -34], [sh, -35.5, [HP(3500)]]]);
    compress(beat, { thr: -18, ratio: 2.2, att: 0.018 });
    verb(beat, 0.08, { decay: 0.6, size: 0.55, damp: 4600, hp: 420 });
    return saturate(eq(beat, [['lp', 10500, 0.6]]), 1.4);
  },
  lead: (q) => {
    const ld = q.bus(), pn = q.bus(), br = q.bus();
    q.sing(ld, q.s.lead, WHISTLE, { slop: 4 });
    q.notes(pn, q.s.lead, (x, d) => pan(x.midi, d + 0.12, x.vel), { slop: 3, pan: 0.22 });
    section(q, br, q.s.counter, 3);
    addTo(ld, pingpong(ld, q.dur(0, 3), 0.26, { lp: 2600 }), 0.15);
    const lead = mix(q.n, [[ld, -20], [pn, -25.5, [HP(300)]], [br, -25, [HP(200)]]]);
    return verb(lead, 0.14, { decay: 1.1, size: 0.8, damp: 3800, hp: 420 });
  },
  riff: (q) => {
    const or = q.bus(), lo = q.bus();
    const ns = q.s.riff!;
    q.notes(or, ns, (x, d) => organ(x.midi, d * 0.92, x.vel, q.r, { perc: 0.7, click: 0.4 }), { slop: 3 });
    q.notes(or, second(q, ns).map((n) => ({ ...n, vel: n.vel * 0.8 })), (x, d) => organ(x.midi, d * 0.92, x.vel, q.r, { perc: 0.3, click: 0.2 }), { slop: 3 });
    q.notes(lo, ns, (x, d) => clav(x.midi - 12, d * 0.8, x.vel, q.r, { wah: 0.6, dec: 0.2 }), { slop: 2, pan: 0.25 });
    tremolo(or, 6.4, 0.3);
    return verb(mix(q.n, [[or, -20, [HP(260)]], [lo, -27, [HP(300)]]]), 0.16, { decay: 1, size: 0.8, damp: 3600, hp: 420 });
  },
  // Nobody slaps anything: a round bass that leans into the beat, an electric piano that rings, and a guitar that only scratches.
  other: (q) => {
    const bass = q.bus(), ky = q.bus(), gt = q.bus(), or = q.bus();
    q.notes(bass, q.s.bass, (x, d) => roundBass(x.midi, d, x.vel, q.r, { tone: 1, decay: 0.9, slide: -0.4, growl: 0.45 }), { slop: 3 });
    duck(bass, q.hits(KICKS.harlem), 0.25, 0.12);
    q.comp(ky, [[{ s: 0, d: 5.6, v: 0.66 }, { s: 6, d: 9.4, v: 0.58 }], [{ s: 0, d: 5.6, v: 0.64 }, { s: 6, d: 4.6, v: 0.56 }, { s: 11, d: 4.6, v: 0.5, top: true }]], [{ s: 0, d: 7.4, v: 0.64 }, { s: 8, d: 7.4, v: 0.62 }],
      (m, d, v) => epiano(m, d, v, { bright: 0.95, tine: 1 }), { strum: 0.012, slop: 5, spread: 0.45 });
    const chop: Hit[] = [{ s: 4, d: 0.7, v: 0.8 }, { s: 7, d: 0.4, v: 0.45, top: true }, { s: 10, d: 0.4, v: 0.5, top: true }, { s: 12, d: 0.7, v: 0.78 }, { s: 15, d: 0.4, v: 0.4, top: true }];
    q.comp(gt, [chop], chop, (m, d, v) => pluck(m, d, v, q.r, { t60: 0.4, bright: 0.8, soft: 0.06, pos: 0.12 }), { strum: 0.006, slop: 3, spread: 0.2, up: 12 });
    q.sustain(or, (m, d, r) => stereo2(organ(m, d * 0.98, 0.5, r, { perc: 0, click: 0.05, cut: 1900 })), 12);
    tremolo(ky, 4.2, 0.35);
    tremolo(or, 6.1, 0.2);
    let bed = mix(q.n, [[bass, -19.8, [HP(36), ['peak', 420, -1.5, 0.9], ['peak', 1100, 2.5, 0.8]]], [ky, -23, [HP(200), ['peak', 380, -2, 0.9]]], [gt, -26.5, [HP(420), ['peak', 2600, 3, 0.8]]], [or, -31, [HP(300)]]]);
    verb(bed, 0.09, { decay: 1, size: 0.7, damp: 3600, hp: 380 });
    bed = tape(bed, { wow: 0.5, flutter: 0.5, drive: 1.35, lp: 9400 });
    return bed;
  },
};

const park: Desk = {
  bed: (q) => {
    const bass = q.bus(), gt = q.bus(), ky = q.bus(), pd = q.bus();
    q.notes(bass, q.s.bass, (x, d) => roundBass(x.midi, d, x.vel, q.r, { tone: 0.9, decay: 1.3, slide: -0.5, growl: 0.3 }), { slop: 4 });
    q.comp(gt, [
      [{ s: 0, d: 2.8, v: 0.6 }, { s: 3, d: 2.8, v: 0.5, top: true }, { s: 6, d: 3.8, v: 0.62 }, { s: 10, d: 2.8, v: 0.55, top: true }, { s: 13, d: 2.8, v: 0.5 }],
      [{ s: 2, d: 2.8, v: 0.55 }, { s: 6, d: 2.8, v: 0.62 }, { s: 9, d: 2.8, v: 0.5, top: true }, { s: 12, d: 1.9, v: 0.58 }, { s: 14, d: 2, v: 0.5, push: true }],
    ], [{ s: 0, d: 2.8, v: 0.6 }, { s: 3, d: 2.8, v: 0.5, top: true }, { s: 6, d: 1.9, v: 0.52 }, { s: 8, d: 2.8, v: 0.6 }, { s: 11, d: 2.8, v: 0.5, top: true }, { s: 14, d: 1.9, v: 0.45 }],
    (m, d, v) => pluck(m, d + 0.1, v, q.r, { t60: 2.2, bright: 0.62, soft: 0.16, pos: 0.2 }), { strum: 0.012, slop: 5, spread: 0.35 });
    q.arp(ky, ['0...2.1.3...2.4.', '1...3.2.4...3.2.'], (m, d, v) => epiano(m, d + 0.2, v, { bright: 1, tine: 1.4 }), { up: 12, len: 3, vel: 0.5, spread: 0.6, slop: 5 });
    q.sustain(pd, (m, d, r) => pad(m, d, 0.6, r, { cut: 1100, att: 0.25, rel: 0.5, det: 0.08, shape: 'tri' }), 12);
    eq(gt, [HP(130), ['peak', 420, -2, 1], ['peak', 2600, 3, 0.7]]);
    let bed = mix(q.n, [[bass, -21, [HP(36), ['peak', 750, 2, 0.8]]], [gt, -22.5, [['peak', 850, -2.5, 0.8]]], [ky, -27.5, [HP(300)]], [pd, -30, [HP(280)]]]);
    verb(bed, 0.15, { decay: 1.7, size: 1, damp: 3600, hp: 320 });
    bed = tape(bed, { wow: 0.5, flutter: 0.6, drive: 1.25, lp: 9200 });
    return bed;
  },
  beat: (q) => {
    const k = q.bus(), sh = q.bus(), rm = q.bus(), hi = q.bus(), lo = q.bus(), sl = q.bus(), br = q.bus(), tr = q.bus(), sw = q.bus();
    q.drum(k, (r) => kick(r, { f0: 60, f1: 125, dec: 0.12, click: 0.08, drive: 1.2 }), ['7.....4.7.....4.', '7.....4.7..3..4.'], 1, { slop: 3 });
    q.drum(sh, (r) => shaker(r, 0.06, 6000), ['6243624362436243', '6243624362436354'], 1, { pan: 0.5, slop: 4 });
    q.drum(rm, (r) => rim(r, 1450), ['6..5..5.........', '....5...5.......'], 1, { pan: -0.15, slop: 4 });
    q.drum(hi, (r) => conga(r, 290, 'open'), ['............6.6.', '............6.66'], 1, { pan: -0.45, slop: 4, fills: { 8: '........5.6.6.66' } });
    q.drum(lo, (r) => conga(r, 205, 'open'), ['................', '......5.6.......'], 1, { pan: -0.3, slop: 4 });
    q.drum(sl, (r) => conga(r, 310, 'slap'), ['....5...........', '....5.....3.....'], 1, { pan: -0.42, slop: 4 });
    q.drum(br, (r) => brush(r, 0.08), ['....5.......5...', '....5.......5..2'], 1, { slop: 4, late: 5 });
    q.drum(sw, (r) => swish(r, 0.4, 2800), ['....4.......4...'], 1, { pan: 0.1, late: -40, slop: 8 });
    q.drum(tr, () => mallet(100, 0.7, 0.6, 'glock'), ['4.......3.......', REST], 1, { pan: 0.4 });
    const beat = mix(q.n, [[k, -27.5, KICK], [sh, -31.5, [HP(2800)]], [rm, -32], [hi, -30], [lo, -30.5], [sl, -34], [br, -31, [HP(250)]], [sw, -35, [HP(800)]], [tr, -42]]);
    verb(beat, 0.13, { decay: 1.1, size: 0.8, damp: 4000, hp: 400 });
    return eq(beat, [['lp', 10500, 0.6]]);
  },
  lead: (q) => {
    const fl = q.bus(), ce = q.bus(), pn = q.bus();
    q.sing(fl, q.s.lead, VOICES.flute, { slop: 6 });
    q.notes(ce, q.s.counter, (x, d) => mallet(x.midi, d + 0.7, x.vel, 'celesta'), { pan: 0.35, slop: 5 });
    q.arp(pn, [REST, '..........2.3.4.', REST, '........1.2.3...'], (m, d, v) => pan(m, d + 0.15, v), { up: 12, len: 2, vel: 0.5, spread: 0.4, slop: 5 });
    addTo(fl, pingpong(fl, q.dur(0, 6), 0.3, { lp: 2500 }), 0.15);
    const lead = mix(q.n, [[fl, -20], [ce, -30], [pn, -28.5, [HP(300)]]]);
    return verb(lead, 0.24, { decay: 2, size: 1.05, damp: 3600, hp: 400 });
  },
  riff: (q) => {
    const vb = q.bus(), wd = q.bus();
    const ns = q.s.riff!;
    q.notes(vb, ns, (x, d) => mallet(x.midi, d + 0.5, x.vel, 'vibes'), { slop: 5 });
    q.notes(vb, second(q, ns), (x, d) => mallet(x.midi, d + 0.4, x.vel * 0.7, 'vibes'), { slop: 6, pan: -0.25 });
    // Wood is a string that nobody lets ring.
    q.notes(wd, ns, (x) => pluck(x.midi - 12, 0.12, x.vel, q.r, { t60: 0.35, bright: 0.45, soft: 0.2, pos: 0.4 }), { slop: 4, pan: 0.3 });
    addTo(vb, pingpong(vb, q.dur(0, 3), 0.32, { lp: 2600 }), 0.2);
    return verb(mix(q.n, [[vb, -20, [HP(240)]], [wd, -25, [HP(160)]]]), 0.2, { decay: 1.8, size: 1, damp: 3800, hp: 400 });
  },
  // The stairs down to the lake: a bass that takes them in threes, and an electric piano with one hand on the rail.
  other: (q) => {
    const bass = q.bus(), ky = q.bus(), pl = q.bus(), pd = q.bus();
    q.notes(bass, q.s.bass, (x, d) => roundBass(x.midi, d, x.vel, q.r, { tone: 1.05, decay: 1, slide: -0.6, growl: 0.35 }), { slop: 4 });
    const three: Hit[] = [{ s: 0, d: 2.7, v: 0.6 }, { s: 3, d: 2.7, v: 0.5, top: true }, { s: 6, d: 1.8, v: 0.54 }, { s: 8, d: 2.7, v: 0.6 }, { s: 11, d: 2.7, v: 0.5, top: true }, { s: 14, d: 1.8, v: 0.5 }];
    q.comp(ky, [three], three, (m, d, v) => epiano(m, d + 0.12, v, { bright: 1, tine: 1.4 }), { strum: 0.01, slop: 5, spread: 0.4 });
    q.arp(pl, ['4.3.2.1.3.2.1.0.', '4.3.2.1.4.3.2.3.'], (m, d, v) => pluck(m, d + 0.15, v, q.r, { t60: 1.8, bright: 0.7, soft: 0.14, pos: 0.18 }), { up: 12, len: 2, vel: 0.55, spread: 0.6, slop: 5 });
    q.sustain(pd, (m, d, r) => pad(m, d, 0.6, r, { cut: 1250, att: 0.12, rel: 0.45, det: 0.1, swell: 0.9 }));
    let bed = mix(q.n, [[bass, -21, [HP(36), ['peak', 750, 2.5, 0.8]]], [ky, -23.5, [HP(210), ['peak', 380, -2, 0.9]]], [pl, -25.5, [HP(300)]], [pd, -29, [HP(260)]]]);
    verb(bed, 0.15, { decay: 1.7, size: 1, damp: 3600, hp: 320 });
    bed = tape(bed, { wow: 0.5, flutter: 0.6, drive: 1.25, lp: 9200 });
    return bed;
  },
};

const square: Desk = {
  bed: (q) => {
    const bass = q.bus(), pn = q.bus(), st = q.bus(), ar = q.bus();
    slapped(q, bass);
    // Both hands in octaves: the piano of a dance hall.
    const hands = ['0.21.3.2.31.2.3.', '0.12.3.2.13.2.1.'];
    for (const [up, vel] of [[0, 0.74], [12, 0.52]] as const) q.arp(pn, hands, (m, d, v) => epiano(m, d * 0.8, v, { bright: 1.35, tine: 0.7, decay: 0.7 }), { up, len: 1.4, vel, spread: 0.35, slop: 2 });
    q.comp(st, [
      [{ s: 6, d: 1.3, v: 0.75 }, { s: 14, d: 1.4, v: 0.7 }],
      [{ s: 3, d: 1.2, v: 0.65 }, { s: 6, d: 1.4, v: 0.75 }, { s: 14, d: 1.4, v: 0.7 }],
    ], [{ s: 6, d: 1.4, v: 0.75 }, { s: 14, d: 1.4, v: 0.75 }],
    (m, d, v) => chip(m, d, v, { shape: 'saw', dec: 0.16, cut: 2600, sus: 0.35, rel: 0.05 }), { strum: 0.002, slop: 1.5, spread: 0.6, up: 12 });
    q.arp(ar, ['0123210132123212'], (m, d, v) => chip(m, d * 0.7, v, { shape: 'pulse25', dec: 0.06, cut: 2400, sus: 0.05 }), { up: 12, vel: 0.5, spread: 0.7, slop: 1 });
    const pumps = q.hits(['9...9...9...9...']);
    duck(ar, pumps, 0.45, 0.24);
    duck(bass, pumps, 0.35, 0.12);
    let bed = mix(q.n, [[bass, -19.8, [HP(36), ['peak', 420, -2, 0.9], ['peak', 1700, 2, 0.8]]], [pn, -24.8, [HP(210), ['peak', 380, -2, 0.9], ['peak', 900, -3, 0.8]]], [st, -29.5, [HP(320), ['peak', 900, -3, 0.8]]], [ar, -33, [HP(420)]]]);
    verb(bed, 0.08, { decay: 1, size: 0.75, damp: 4200, hp: 400 });
    bed = tape(bed, { wow: 0.3, flutter: 0.4, drive: 1.5, lp: 10200 });
    return bed;
  },
  beat: (q) => {
    const k = q.bus(), sn = q.bus(), cp = q.bus(), h = q.bus(), oh = q.bus(), cb = q.bus(), ca = q.bus(), hi = q.bus(), lo = q.bus(), sl = q.bus(), t1 = q.bus(), t2 = q.bus(), cr = q.bus();
    q.drum(k, (r) => kick(r, { f0: 55, f1: 200, dec: 0.16, click: 0.36, drive: 1.9 }), ['9...9...9...9...', '9...9...9...9..5'], 1, { slop: 0.8 });
    q.drum(sn, (r) => snare(r, { tone: 205, dec: 0.13, noise: 0.68, body: 0.5, lp: 7400 }), ['....9.......9...', '....9..3....9...'], 1, { slop: 1.5 });
    q.drum(cp, (r) => clap(r, { dec: 0.1, f: 1350 }), ['....8.......8...'], 1, { slop: 2 });
    q.drum(h, (r) => hat(r, 0.024, 6600), ['6354635463546354'], 1, { pan: 0.34, slop: 1.5 });
    q.drum(oh, (r) => hat(r, 0.11, 6000), ['..6...6...6...6.'], 1, { pan: 0.34 });
    q.drum(cb, (r) => cowbell(r, 590, 0.055), ['9...7.6.9...7.65', '9...7.6.9..67.6.'], 1, { pan: -0.2, slop: 1.5 });
    q.drum(ca, (r) => rim(r, 2300), ['7.5.75.57.5.75.5'], 1, { pan: 0.2, slop: 2 });
    q.drum(hi, (r) => conga(r, 276, 'open'), ['......67......67', '......67..5...67'], 1, { pan: -0.48, slop: 2.5 });
    q.drum(lo, (r) => conga(r, 196, 'open'), ['...6......6.....', '..........66....'], 1, { pan: -0.32, slop: 2.5 });
    q.drum(sl, (r) => conga(r, 300, 'slap'), ['5...6..4.4..6...'], 1, { pan: -0.45, slop: 2.5 });
    q.drum(t1, (r) => timbale(r, 330), [REST], 1, { pan: 0.26, slop: 1.5, fills: { 2: '............6.8.', 4: '.........67.8...', 6: '............67..', 8: '7.67.7..........' } });
    q.drum(t2, (r) => timbale(r, 236), [REST], 1, { pan: 0.4, slop: 1.5, fills: { 4: '..............8.', 6: '..............8.', 8: '........7.78.898' } });
    q.drum(cr, (r) => metal(r, { dec: 0.8, hp: 4300, lp: 9000, noise: 0.8 }), [REST], 1, { pan: -0.2, fills: { 1: '5...............', 5: '4...............' } });
    addTo(sn, reverb(sn, { decay: 0.5, size: 0.85, damp: 5200, hp: 500 }), 0.22);
    const beat = mix(q.n, [[k, -22.8, KICK], [sn, -25.5, [HP(150)]], [cp, -29, [HP(550)]], [h, -34.5, [HP(4500)]], [oh, -35, [HP(4500)]], [cb, -33.5, [HP(420)]], [ca, -35.5, [HP(900)]], [hi, -31], [lo, -31.5], [sl, -34], [t1, -32], [t2, -31.5], [cr, -38]]);
    compress(beat, { thr: -17, ratio: 2.4, att: 0.02 });
    verb(beat, 0.06, { decay: 0.6, size: 0.55, damp: 5000, hp: 480 });
    return saturate(eq(beat, [['lp', 11000, 0.6]]), 1.4);
  },
  lead: (q) => {
    const ld = q.bus(), hm = q.bus(), sx = q.bus(), br = q.bus();
    // Trumpets with a tenor an octave below, which gives them a chest. The third player comes in for the second half.
    q.sing(ld, q.s.lead, HORNS, { slop: 3, gap: 0.04 });
    q.sing(sx, q.s.lead, VOICES.sax, { slop: 7, pan: -0.2, up: -12, late: 5, gap: 0.04 });
    q.sing(hm, second(q, q.s.lead, 128), HORNS, { slop: 5, pan: 0.32, late: 3, gap: 0.04 });
    section(q, br, q.s.counter, 3);
    addTo(ld, pingpong(ld, q.dur(0, 3), 0.24, { lp: 2800 }), 0.13);
    const lead = mix(q.n, [[ld, -21], [hm, -25], [sx, -23.5, [HP(200)]], [br, -25, [HP(180)]]]);
    return verb(lead, 0.13, { decay: 1, size: 0.75, damp: 4200, hp: 420 });
  },
  riff: (q) => {
    const ne = q.bus(), cl = q.bus(), lo = q.bus();
    const ns = q.s.riff!;
    q.sing(ne, ns, VOICES.neon, { slop: 2, gap: 0.05 });
    q.sing(lo, ns, VOICES.chip, { slop: 3, up: -12, pan: -0.25, gap: 0.05 });
    q.notes(cl, second(q, ns), (x, d) => clav(x.midi, d * 0.7, x.vel, q.r, { wah: 0.9, dec: 0.22 }), { slop: 2, pan: 0.3 });
    addTo(ne, pingpong(ne, q.dur(0, 3), 0.3, { lp: 2800 }), 0.16);
    return verb(mix(q.n, [[ne, -20.5], [lo, -25, [HP(200)]], [cl, -25.5, [HP(300)]]]), 0.13, { decay: 1, size: 0.75, damp: 4200, hp: 420 });
  },
  // The bass walks in octaves, somebody at a clavinet cannot sit still, and long strings hang over all of it.
  other: (q) => {
    const bass = q.bus(), st = q.bus(), cl = q.bus(), or = q.bus();
    const pumps = q.hits(['9...9...9...9...']);
    q.notes(bass, q.s.bass, (x, d) => synthBass(x.midi, d * 0.72, x.vel, { cut: 360, env: 2000, dec: 0.09, q: 1.1, sub: 0.5, drive: 1.6 }), { slop: 1.5 });
    duck(bass, pumps, 0.35, 0.12);
    q.sustain(st, (m, d, r) => pad(m, d, 0.8, r, { cut: 1700, att: 0.05, rel: 0.3, det: 0.13, swell: 0.8 }), 12);
    const itch: Hit[] = [{ s: 0, d: 0.7, v: 0.6 }, { s: 2, d: 0.7, v: 0.5, top: true }, { s: 5, d: 0.7, v: 0.72 }, { s: 7, d: 0.7, v: 0.5, top: true }, { s: 8, d: 0.7, v: 0.6 }, { s: 11, d: 0.7, v: 0.74 }, { s: 13, d: 0.7, v: 0.52, top: true }, { s: 14, d: 0.7, v: 0.6 }];
    q.comp(cl, [itch], itch, (m, d, v) => clav(m, d, v, q.r, { wah: 0.9, dec: 0.2 }), { strum: 0.002, slop: 2, spread: 0.3 });
    const off: Hit[] = [{ s: 2, d: 1.2, v: 0.7 }, { s: 6, d: 1.2, v: 0.7 }, { s: 10, d: 1.2, v: 0.7 }, { s: 14, d: 1.2, v: 0.74 }];
    q.comp(or, [off], off, (m, d, v) => organ(m, d, v, q.r, { perc: 0.5, click: 0.3 }), { strum: 0.001, slop: 2, spread: 0.55 });
    duck(st, pumps, 0.45, 0.24);
    let bed = mix(q.n, [[bass, -19.8, [HP(36), ['peak', 420, -2, 0.9], ['peak', 1200, 2, 0.8]]], [cl, -26.5, [HP(300), ['peak', 1800, -2.5, 0.8]]], [st, -26.5, [HP(320), ['peak', 1100, -2, 0.7]]], [or, -28, [HP(260), ['peak', 380, -2, 0.9]]]]);
    verb(bed, 0.08, { decay: 1, size: 0.75, damp: 4200, hp: 400 });
    bed = tape(bed, { wow: 0.3, flutter: 0.4, drive: 1.5, lp: 10200 });
    return bed;
  },
};

const sunset: Desk = {
  bed: (q) => {
    const bass = q.bus(), p1 = q.bus(), p2 = q.bus(), ky = q.bus(), pl = q.bus(), rs = q.bus();
    const pumps = q.hits(['9...9...9...9...']);
    q.notes(bass, q.s.bass, (x, d) => synthBass(x.midi, d * 0.84, x.vel, { cut: 300, env: 1900, dec: 0.12, q: 1.1, sub: 0.6, drive: 1.5 }), { slop: 1.5 });
    q.notes(bass, q.s.bass.filter((n) => n.at % 16 === 0 || n.midi > 48), (x, d) => slap(x.midi, d * 0.5, x.vel * 0.7, q.r, x.midi > 44), { slop: 2 });
    duck(bass, q.hits(KICKS.sunset), 0.3, 0.12);
    q.sustain(p1, (m, d, r) => pad(m, d, 0.8, r, { cut: 1500, att: 0.06, rel: 0.4, det: 0.12, swell: 0.8 }));
    q.sustain(p2, (m, d, r) => pad(m, d, 0.6, r, { cut: 2100, att: 0.4, rel: 0.7, det: 0.13, shape: 'tri' }), 12);
    q.comp(ky, [[{ s: 0, d: 5.6, v: 0.6 }, { s: 6, d: 4.6, v: 0.5 }, { s: 11, d: 4.6, v: 0.52, top: true }]], [{ s: 0, d: 7.4, v: 0.6 }, { s: 8, d: 7.4, v: 0.56 }], (m, d, v) => epiano(m, d, v, { bright: 1.1, tine: 1.5 }), { strum: 0.008, spread: 0.5 });
    q.arp(pl, ['0.2.1.3.2.4.3.5.', '1.3.2.4.3.5.4.2.'], (m, d, v) => pluck(m, d, v, q.r, { t60: 1.2, bright: 0.68, soft: 0.1, pos: 0.15 }), { up: 12, len: 2, vel: 0.55, spread: 0.65, slop: 3 });
    q.riser(rs, 112, 16, 400, 3400);
    duck(p1, pumps, 0.4, 0.28);
    duck(p2, pumps, 0.3, 0.28);
    let bed = mix(q.n, [[bass, -20, [HP(36), ['peak', 900, 1.5, 0.9]]], [p1, -24, [HP(200), ['peak', 380, -2, 0.8]]], [p2, -30, [HP(400)]], [ky, -25, [HP(220)]], [pl, -28.5, [HP(320)]], [rs, -36]]);
    bed = chorus(bed, { mix: 0.18, rate: 0.4 });
    verb(bed, 0.13, { decay: 2, size: 1.1, damp: 4200, hp: 360 });
    return tape(bed, { wow: 0.4, flutter: 0.4, drive: 1.4, lp: 9800 });
  },
  beat: (q) => {
    const k = q.bus(), sn = q.bus(), cp = q.bus(), rd = q.bus(), oh = q.bus(), tb = q.bus(), hi = q.bus(), t1 = q.bus(), t2 = q.bus(), cr = q.bus();
    q.drum(k, (r) => kick(r, { f0: 54, f1: 185, dec: 0.18, click: 0.3, drive: 1.7 }), KICKS.sunset, 1, { slop: 1 });
    q.drum(sn, (r) => snare(r, { tone: 180, dec: 0.17, noise: 0.72, body: 0.55, lp: 7200 }), ['....9.......9...'], 1, { slop: 1.5, fills: { 4: '....9.......9..5', 8: '....9.......7789' } });
    q.drum(cp, (r) => clap(r, { dec: 0.12, f: 1250 }), ['....7.......7...'], 1, { slop: 2 });
    q.drum(rd, (r) => ride(r, 0.4), ['7.5.7.5.7.5.7.5.'], 1, { pan: 0.36, slop: 2 });
    q.drum(oh, (r) => hat(r, 0.13, 5800), ['..5...5...5...5.'], 1, { pan: 0.36 });
    q.drum(tb, (r) => metal(r, { dec: 0.05, hp: 6000, lp: 10000, tune: 2.8, noise: 0.45, att: 0.003 }), ['4263426342634263'], 1, { pan: -0.5, slop: 3 });
    q.drum(hi, (r) => conga(r, 268, 'open'), ['......46......56'], 1, { pan: -0.4, slop: 3 });
    q.drum(t1, (r) => tom(165, r, 0.2), [REST], 1, { pan: -0.3, fills: { 4: '..........67....', 8: '........78......' } });
    q.drum(t2, (r) => tom(110, r, 0.24), [REST], 1, { pan: 0.3, fills: { 4: '............78..', 8: '..........89....' } });
    q.drum(cr, (r) => metal(r, { dec: 1.1, hp: 4200, lp: 9000, noise: 0.8 }), [REST], 1, { pan: -0.2, fills: { 1: '6...............' } });
    addTo(sn, reverb(sn, { decay: 0.8, size: 1.1, damp: 4600, hp: 400 }), 0.4);
    const beat = mix(q.n, [[k, -23, KICK], [sn, -24.5, [HP(140)]], [cp, -30, [HP(550)]], [rd, -34, [HP(3000)]], [oh, -35.5, [HP(4500)]], [tb, -35.5, [HP(4500)]], [hi, -33], [t1, -33], [t2, -32], [cr, -36.5]]);
    compress(beat, { thr: -17, ratio: 2.4, att: 0.02 });
    verb(beat, 0.12, { decay: 1.1, size: 0.9, damp: 4400, hp: 420 });
    return saturate(eq(beat, [['lp', 10500, 0.6]]), 1.35);
  },
  lead: (q) => {
    const ld = q.bus(), low = q.bus(), hm = q.bus(), br = q.bus(), pn = q.bus();
    q.sing(ld, q.s.lead, VOICES.neon, { slop: 3 });
    q.sing(low, q.s.lead, VOICES.glide, { slop: 4, up: -12, pan: -0.15 });
    q.sing(hm, second(q, q.s.lead, 128), VOICES.neon, { slop: 4, pan: 0.32 });
    section(q, br, q.s.counter, 3);
    q.arp(pn, [REST, '........1.2.3.4.', REST, '........3.2.4.3.'], (m, d, v) => pan(m, d + 0.2, v), { up: 12, len: 2, vel: 0.5, spread: 0.5, slop: 4 });
    addTo(ld, pingpong(ld, q.dur(0, 6), 0.32, { lp: 2700 }), 0.18);
    const lead = mix(q.n, [[ld, -20.5], [low, -25], [hm, -26.5], [br, -26.5, [HP(200)]], [pn, -29.5, [HP(320)]]]);
    return verb(lead, 0.2, { decay: 2, size: 1.1, damp: 4000, hp: 420 });
  },
  riff: (q) => {
    const pn = q.bus(), hm = q.bus(), gt = q.bus();
    const ns = q.s.riff!;
    q.notes(pn, ns, (x, d) => pan(x.midi, d + 0.22, x.vel), { slop: 3 });
    q.notes(hm, second(q, ns), (x, d) => pan(x.midi, d + 0.2, x.vel), { slop: 5, pan: 0.35 });
    q.notes(gt, ns, (x, d) => pluck(x.midi - 12, d, x.vel, q.r, { t60: 1.1, bright: 0.7, soft: 0.1, pos: 0.15 }), { slop: 3, pan: -0.3 });
    addTo(pn, pingpong(pn, q.dur(0, 6), 0.34, { lp: 2900 }), 0.2);
    return verb(mix(q.n, [[pn, -20, [HP(260)]], [hm, -25, [HP(260)]], [gt, -24.5, [HP(140)]]]), 0.2, { decay: 1.9, size: 1.1, damp: 4200, hp: 420 });
  },
  // The river at slack water: long notes in the bass, one big chord to a bar, and a second one that comes a little late.
  other: (q) => {
    const bass = q.bus(), p1 = q.bus(), ky = q.bus(), ch = q.bus(), pl = q.bus(), rs = q.bus();
    q.notes(bass, q.s.bass, (x, d) => synthBass(x.midi, d * 0.94, x.vel, { cut: 260, env: 1500, dec: 0.2, q: 1, sub: 0.7, drive: 1.5 }), { slop: 2 });
    q.notes(bass, q.s.bass, (x, d) => roundBass(x.midi, d * 0.9, x.vel * 0.8, q.r, { tone: 1.1, decay: 0.8, slide: -0.5, growl: 0.4 }), { slop: 3 });
    duck(bass, q.hits(KICKS.sunset), 0.25, 0.12);
    q.sustain(p1, (m, d, r) => pad(m, d, 0.8, r, { cut: 1700, att: 0.2, rel: 0.6, det: 0.13, swell: 1 }));
    q.comp(ky, [[{ s: 0, d: 9.5, v: 0.66 }, { s: 10, d: 5.6, v: 0.55 }]], [{ s: 0, d: 7.5, v: 0.64 }, { s: 8, d: 7.5, v: 0.62 }], (m, d, v) => epiano(m, d, v, { bright: 1.05, tine: 1.6 }), { strum: 0.02, slop: 4, spread: 0.5 });
    q.comp(ch, [[{ s: 4, d: 1, v: 0.6 }, { s: 12, d: 1, v: 0.6 }]], [{ s: 4, d: 1, v: 0.6 }, { s: 12, d: 1, v: 0.6 }], (m, d, v) => pluck(m, d, v, q.r, { t60: 0.6, bright: 0.78, soft: 0.06, pos: 0.12 }), { strum: 0.012, slop: 3, spread: 0.3, up: 12 });
    q.arp(pl, ['..4...3...5...4.', '..3...4...2...4.'], (m, d, v) => mallet(m, d + 0.5, v, 'celesta'), { up: 12, len: 4, vel: 0.5, spread: 0.65, slop: 5 });
    q.riser(rs, 112, 16, 400, 3400);
    let bed = mix(q.n, [[bass, -20, [HP(36), ['peak', 800, 2, 0.9]]], [p1, -24, [HP(200), ['peak', 380, -2, 0.8]]], [ky, -24, [HP(220)]], [ch, -28, [HP(420)]], [pl, -31, [HP(400)]], [rs, -36]]);
    bed = chorus(bed, { mix: 0.18, rate: 0.35 });
    verb(bed, 0.15, { decay: 2.2, size: 1.15, damp: 4200, hp: 360 });
    return tape(bed, { wow: 0.4, flutter: 0.4, drive: 1.4, lp: 9800 });
  },
};

/** Everybody who has played on the way, all at once, and four on the floor. */
const finale: Desk = {
  bed: (q) => {
    const bass = q.bus(), p1 = q.bus(), ky = q.bus(), st = q.bus(), pl = q.bus(), rs = q.bus();
    const pumps = q.hits(['9...9...9...9...']);
    q.notes(bass, q.s.bass, (x, d) => synthBass(x.midi, d * 0.8, x.vel, { cut: 340, env: 2100, dec: 0.1, q: 1.1, sub: 0.55, drive: 1.6 }), { slop: 1 });
    q.notes(bass, q.s.bass.filter((n) => n.vel > 0.72), (x, d) => slap(x.midi, d * 0.6, x.vel * 0.8, q.r, x.midi > 44), { slop: 2 });
    duck(bass, pumps, 0.35, 0.12);
    q.sustain(p1, (m, d, r) => pad(m, d, 0.8, r, { cut: 1800, att: 0.04, rel: 0.35, det: 0.12, swell: 0.6 }));
    q.comp(ky, [[{ s: 0, d: 2.6, v: 0.7 }, { s: 3, d: 2.6, v: 0.64 }, { s: 6, d: 1.8, v: 0.66 }, { s: 8, d: 2.6, v: 0.68 }, { s: 11, d: 2.6, v: 0.62 }, { s: 14, d: 1.8, v: 0.66 }]],
      [{ s: 0, d: 2.6, v: 0.7 }, { s: 3, d: 2.6, v: 0.64 }, { s: 6, d: 1.8, v: 0.66 }, { s: 8, d: 2.6, v: 0.7 }, { s: 11, d: 2.6, v: 0.64 }, { s: 14, d: 1.8, v: 0.68 }],
      (m, d, v) => epiano(m, d, v, { bright: 1.3, tine: 1, decay: 0.8 }), { strum: 0.004, slop: 3, spread: 0.45 });
    q.comp(st, [[{ s: 2, d: 1.3, v: 0.7 }, { s: 6, d: 1.3, v: 0.72 }, { s: 10, d: 1.3, v: 0.7 }, { s: 14, d: 1.3, v: 0.74 }]], [{ s: 2, d: 1.3, v: 0.7 }, { s: 6, d: 1.3, v: 0.72 }, { s: 10, d: 1.3, v: 0.7 }, { s: 14, d: 1.3, v: 0.74 }],
      (m, d, v) => chip(m, d, v, { shape: 'saw', dec: 0.16, cut: 2900, sus: 0.35, rel: 0.05 }), { strum: 0.002, slop: 1.5, spread: 0.6, up: 12 });
    q.arp(pl, ['0.2.1.3.2.4.3.5.', '1.3.2.4.3.5.4.2.'], (m, d, v) => pluck(m, d, v, q.r, { t60: 1, bright: 0.72, soft: 0.1, pos: 0.15 }), { up: 12, len: 2, vel: 0.55, spread: 0.65, slop: 3 });
    q.riser(rs, 112, 16, 400, 3800);
    duck(p1, pumps, 0.45, 0.28);
    let bed = mix(q.n, [[bass, -19.8, [HP(36), ['peak', 900, 1.5, 0.9]]], [p1, -24.5, [HP(200), ['peak', 380, -2, 0.8]]], [ky, -24, [HP(210), ['peak', 380, -2, 0.9]]], [st, -29, [HP(320)]], [pl, -28.5, [HP(320)]], [rs, -35]]);
    bed = chorus(bed, { mix: 0.14, rate: 0.4 });
    verb(bed, 0.1, { decay: 1.6, size: 1, damp: 4400, hp: 380 });
    return tape(bed, { wow: 0.3, flutter: 0.3, drive: 1.5, lp: 10000 });
  },
  beat: (q) => {
    const k = q.bus(), sn = q.bus(), cp = q.bus(), h = q.bus(), oh = q.bus(), tb = q.bus(), cb = q.bus(), hi = q.bus(), sl = q.bus(), t1 = q.bus(), t2 = q.bus(), cr = q.bus();
    q.drum(k, (r) => kick(r, { f0: 55, f1: 195, dec: 0.16, click: 0.35, drive: 1.8 }), ['9...9...9...9...'], 1, { slop: 0.8, fills: { 8: '9...9...9..77.7.' } });
    q.drum(sn, (r) => snare(r, { tone: 190, dec: 0.16, noise: 0.72, body: 0.55, lp: 7400 }), ['....9.......9...', '....9..3....9..4'], 1, { slop: 1.5, fills: { 4: '....9.......9.56', 8: '....9...5.657789' } });
    q.drum(cp, (r) => clap(r, { dec: 0.12, f: 1300 }), ['....8.......8...'], 1, { slop: 2 });
    q.drum(h, (r) => hat(r, 0.024, 6600), ['6354635463546354'], 1, { pan: 0.34, slop: 1.5 });
    q.drum(oh, (r) => hat(r, 0.12, 5900), ['..6...6...6...6.'], 1, { pan: 0.34 });
    q.drum(tb, (r) => metal(r, { dec: 0.05, hp: 6000, lp: 10000, tune: 2.8, noise: 0.45, att: 0.003 }), ['5374537453745374'], 1, { pan: -0.5, slop: 2.5 });
    q.drum(cb, (r) => cowbell(r, 590, 0.05), ['9..7..7.9..7..7.'], 1, { pan: -0.22, slop: 1.5 });
    q.drum(hi, (r) => conga(r, 276, 'open'), ['......67......67', '......67..5...67'], 1, { pan: -0.45, slop: 2.5 });
    q.drum(sl, (r) => conga(r, 300, 'slap'), ['5...6..4.4..6...'], 1, { pan: -0.42, slop: 2.5 });
    q.drum(t1, (r) => timbale(r, 330), [REST], 1, { pan: 0.28, slop: 1.5, fills: { 4: '........6.7.67..', 8: '......6.7.7.7...' } });
    q.drum(t2, (r) => timbale(r, 236), [REST], 1, { pan: 0.4, slop: 1.5, fills: { 4: '..............89', 8: '.............8.9' } });
    q.drum(cr, (r) => metal(r, { dec: 1.1, hp: 4200, lp: 9000, noise: 0.8 }), [REST], 1, { pan: -0.2, fills: { 1: '7...............', 5: '6...............' } });
    addTo(sn, reverb(sn, { decay: 0.7, size: 1, damp: 5000, hp: 450 }), 0.32);
    const beat = mix(q.n, [[k, -22.6, KICK], [sn, -24.6, [HP(145)]], [cp, -29, [HP(550)]], [h, -35, [HP(4500)]], [oh, -35, [HP(4500)]], [tb, -36, [HP(4500)]], [cb, -34.5, [HP(420)]], [hi, -32], [sl, -34.5], [t1, -31.5], [t2, -31], [cr, -36]]);
    compress(beat, { thr: -17, ratio: 2.4, att: 0.02 });
    verb(beat, 0.08, { decay: 0.8, size: 0.7, damp: 4800, hp: 440 });
    return saturate(eq(beat, [['lp', 10800, 0.6]]), 1.4);
  },
  lead: (q) => {
    const ld = q.bus(), low = q.bus(), hm = q.bus(), br = q.bus(), pn = q.bus();
    q.sing(ld, q.s.lead, HORNS, { slop: 3, gap: 0.04 });
    q.sing(ld, q.s.lead, VOICES.neon, { slop: 4, gap: 0.04 });
    q.sing(low, q.s.lead, VOICES.sax, { slop: 6, up: -12, pan: -0.2, late: 4, gap: 0.04 });
    q.sing(hm, second(q, q.s.lead), HORNS, { slop: 5, pan: 0.32, late: 3, gap: 0.04 });
    q.notes(pn, q.s.lead, (x, d) => pan(x.midi, d + 0.15, x.vel), { slop: 3, pan: 0.2 });
    section(q, br, q.s.counter, 3);
    addTo(ld, pingpong(ld, q.dur(0, 3), 0.24, { lp: 2800 }), 0.12);
    return verb(mix(q.n, [[ld, -20.5], [low, -25, [HP(200)]], [hm, -25.5], [br, -26, [HP(200)]], [pn, -27, [HP(320)]]]), 0.16, { decay: 1.5, size: 0.95, damp: 4200, hp: 420 });
  },
};

/** One player, in the middle. */
const stereo2 = (x: Float32Array): St => ({ l: x, r: x });

const DESKS: Record<PartName, Desk> = { rideout: harlem, 'rideout-park': park, 'rideout-square': square, 'rideout-sunset': sunset, 'rideout-finale': finale };

/** Stem balance (LUFS before the common master gain). */
const BALANCE: Record<PartName, [bed: number, beat: number, lead: number]> = {
  rideout: [-19, -21, -21.5],
  'rideout-park': [-18.8, -23.5, -20.8],
  'rideout-square': [-19.2, -20.6, -20.8],
  'rideout-sunset': [-19, -20.8, -21.3],
  'rideout-finale': [-19.2, -20.4, -20.6],
};

/** On the way somebody of the band always rests, so everybody together is a little louder than in the other songs. The last metres are louder still, and there all of them play (LUFS). */
const LOUD = -15.7;
const FULL = -15.05;

export const isPart = (name: string): name is PartName => name in DESKS;
/** How often each of them comes round in sixteen bars. */
export const roundsOf = (name: PartName, stem: string): number => (stem === 'lead' && name !== 'rideout-finale' ? 1 : ROUNDS);

export function renderPart(name: PartName): Stems {
  const s = SCORES[name];
  const desk = DESKS[name];
  const short = half(s);
  const round = (b: St): St => {
    const out = stereo(b.l.length * ROUNDS);
    for (let k = 0; k < ROUNDS; k++) { out.l.set(b.l, k * b.l.length); out.r.set(b.r, k * b.l.length); }
    return out;
  };
  const [a, b, c] = BALANCE[name];
  const bed = level(desk.bed(new Session(`${name}/bed`, short)), a), beat = level(desk.beat(new Session(`${name}/beat`, short)), b);
  width(bed, 1.4);
  // Drums in the middle, the tune nearly so: what they do not need at the sides is a quarter of the file.
  width(beat, 0);
  /** One of those who carry the tune, together with the others, as loud as it will be with them. */
  const withThem = (k: 'lead' | 'riff', rounds: number, ground = bed): Stems => {
    const solo = width(level(desk[k]!(new Session(`${name}/${k}`, rounds === 1 ? s : { ...short, riff: s.riff })), c), 0.5);
    const st = master({ bed: round(ground), beat: round(beat), lead: rounds === 1 ? solo : round(solo) }, name === 'rideout-finale' ? FULL : LOUD, undefined, ROUNDS);
    // Between the trees everything is a little further away, and the square is all the nearer afterwards.
    if (name === 'rideout-park') for (const x of [st.bed, st.beat, st.lead]) for (const c of [x.l, x.r]) for (let i = 0; i < c.length; i++) c[i]! *= 0.93;
    return st;
  };
  const once = (x: St, rounds = ROUNDS): St => ({ l: x.l.slice(0, x.l.length / rounds), r: x.r.slice(0, x.r.length / rounds) });
  const st = withThem('lead', roundsOf(name, 'lead'));
  const riff = desk.riff ? { riff: once(withThem('riff', ROUNDS).lead) } : {};
  // The other bass has to be as loud as the first one: they take each other's place in the middle of a tune.
  const other = desk.other ? { other: once(withThem('lead', roundsOf(name, 'lead'), width(level(desk.other(new Session(`${name}/other`, half(OTHER[name]!))), a), 1.4)).bed) } : {};
  return { bed: once(st.bed), beat: once(st.beat), lead: once(st.lead, roundsOf(name, 'lead')), ...riff, ...other };
}

/* ───────────────────────── drums for every part ───────────────────────── */

/** Four bars without a note in them, and how loud each kit comes out (LUFS). The drums of the parts are at about -21. */
export const KITS = { soft: -23.6, skip: -21.2, top: -25.2 } as const;
export type KitName = keyof typeof KITS;
export const KIT_SCORE: Score = { ...SCORES.rideout, bars: 4, swing: [2, 0.51], chords: [], bass: [], lead: [], counter: [], lick: [], riff: [] };

const KIT_DESKS: Record<KitName, (q: Session) => St> = {
  // After the rain, and by moonlight: brushes, a rim and somebody's fingers.
  soft: (q) => {
    const k = q.bus(), br = q.bus(), sw = q.bus(), sh = q.bus(), rm = q.bus(), sn = q.bus(), cg = q.bus();
    q.drum(k, (r) => kick(r, { f0: 58, f1: 120, dec: 0.12, click: 0.06, drive: 1.1 }), ['7.....4...6.....', '7.....4.3.6..3..'], 1, { slop: 3 });
    q.drum(br, (r) => brush(r, 0.08), ['3.4.7.3.4.3.7.34', '3.4.7.3.4.4.7.3.'], 1, { slop: 4, late: 4, pan: 0.1 });
    q.drum(sw, (r) => swish(r, 0.42, 2700), ['5.......5.......'], 1, { pan: -0.1, slop: 8 });
    q.drum(sh, (r) => shaker(r, 0.06, 6100), ['5243524352435243'], 1, { pan: 0.5, slop: 4 });
    q.drum(rm, (r) => rim(r, 1500), ['......5.....5...', '...5......5.....'], 1, { pan: -0.2, slop: 4 });
    // Two fingers.
    q.drum(sn, (r) => clap(r, { dec: 0.02, f: 2100 }), ['....6.......6...'], 1, { pan: 0.25, slop: 4 });
    q.drum(cg, (r) => conga(r, 250, 'open'), ['..............5.', '..........5...55'], 1, { pan: -0.4, slop: 4 });
    const beat = mix(q.n, [[k, -24.5, KICK], [br, -27, [HP(250)]], [sw, -32, [HP(700)]], [sh, -33, [HP(2800)]], [rm, -31], [sn, -31, [HP(600)]], [cg, -31]]);
    return eq(verb(beat, 0.14, { decay: 1.1, size: 0.85, damp: 4000, hp: 400 }), [['lp', 10500, 0.6]]);
  },
  // Carnival: the kick walks, and the snare dances round it in threes.
  skip: (q) => {
    const k = q.bus(), sn = q.bus(), rm = q.bus(), h = q.bus(), oh = q.bus(), cb = q.bus(), hi = q.bus(), lo = q.bus(), sh = q.bus(), t1 = q.bus();
    q.drum(k, (r) => kick(r, { f0: 56, f1: 185, dec: 0.15, click: 0.32, drive: 1.7 }), ['9...8...9...8...'], 1, { slop: 1, fills: { 4: '9...8...9..68.6.' } });
    q.drum(sn, (r) => snare(r, { tone: 215, dec: 0.1, noise: 0.66, body: 0.45, lp: 7200 }), ['...8..7....8..7.', '...8..7....8..75'], 1, { slop: 2, fills: { 4: '...8..7..6.8.789' } });
    q.drum(rm, (r) => rim(r, 1700), ['7..7..7...7.7...'], 1, { pan: 0.22, slop: 2 });
    q.drum(h, (r) => hat(r, 0.026, 6500), ['6.546.546.546.54'], 1, { pan: 0.34, slop: 2 });
    q.drum(oh, (r) => hat(r, 0.1, 5900), ['..6...6...6...6.'], 1, { pan: 0.34 });
    q.drum(cb, (r) => cowbell(r, 575, 0.045), ['8.6.8.66.8.6.86.'], 1, { pan: -0.22, slop: 2 });
    q.drum(hi, (r) => conga(r, 280, 'open'), ['......6.6.....67', '......6.6...5.67'], 1, { pan: -0.45, slop: 3 });
    q.drum(lo, (r) => conga(r, 198, 'open'), ['..........66....', '...6......66....'], 1, { pan: -0.3, slop: 3 });
    q.drum(sh, (r) => shaker(r, 0.05, 6600), ['5243524352435243'], 1, { pan: 0.55, slop: 3 });
    q.drum(t1, (r) => timbale(r, 300), [REST], 1, { pan: 0.3, slop: 2, fills: { 2: '.............67.', 4: '........7.67....' } });
    const beat = mix(q.n, [[k, -23.2, KICK], [sn, -25.8, [HP(170)]], [rm, -32], [h, -35, [HP(4500)]], [oh, -36, [HP(4500)]], [cb, -34, [HP(420)]], [hi, -31], [lo, -31.5], [sh, -35.5, [HP(3500)]], [t1, -33]]);
    compress(beat, { thr: -18, ratio: 2.2, att: 0.018 });
    return saturate(eq(verb(beat, 0.07, { decay: 0.6, size: 0.55, damp: 4800, hp: 450 }), [['lp', 10800, 0.6]]), 1.35);
  },
  // On top of everything else, for whoever leads: a tambourine, hands, and a bell with two notes.
  top: (q) => {
    const tb = q.bus(), cp = q.bus(), ag = q.bus(), sl = q.bus(), hi = q.bus();
    q.drum(tb, (r) => metal(r, { dec: 0.055, hp: 5600, lp: 10000, tune: 2.8, noise: 0.5, att: 0.003 }), ['6384638463846384'], 1, { pan: -0.5, slop: 2.5 });
    q.drum(cp, (r) => clap(r, { dec: 0.07, f: 1500 }), ['....7..5....7.5.', '....7..5....7...'], 1, { pan: 0.3, slop: 5 });
    q.drum(ag, (r) => cowbell(r, 860, 0.035), ['7..6......7.6...', '7..6....6...7...'], 1, { pan: 0.45, slop: 2 });
    q.drum(ag, (r) => cowbell(r, 645, 0.035), ['......7.7.....6.', '......7...7...6.'], 1, { pan: 0.45, slop: 2 });
    q.drum(sl, (r) => conga(r, 320, 'slap'), ['..4.5..4..4.5..4'], 1, { pan: -0.4, slop: 3 });
    q.drum(hi, (r) => timbale(r, 420), [REST], 1, { pan: 0.35, slop: 2, fills: { 2: '..............56', 4: '..........5.6.67' } });
    const beat = mix(q.n, [[tb, -28, [HP(4000)]], [cp, -28, [HP(700)]], [ag, -29, [HP(500)]], [sl, -30.5], [hi, -32]]);
    return eq(verb(beat, 0.1, { decay: 0.8, size: 0.7, damp: 5200, hp: 500 }), [['lp', 10800, 0.6]]);
  },
};

export function renderKit(name: KitName): St {
  const kit = width(level(KIT_DESKS[name](new Session(`kit/${name}`, KIT_SCORE)), KITS[name]), 0.2);
  // Nothing sticks out of a kit that has to fit everywhere.
  for (const c of [kit.l, kit.r]) for (let i = 0; i < c.length; i++) { const v = c[i]!, m = Math.abs(v); if (m > 0.3) c[i] = Math.sign(v) * (0.3 + 0.2 * Math.tanh((m - 0.3) / 0.2)); }
  return kit;
}

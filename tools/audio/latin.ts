/** What the band of the ride-out brings along: a slapped bass, congas, cowbell, timbales, steel pan and a small brass section. */
import { SR, Svf, TAU, mtof } from './synth.ts';
import type { LeadVoice, Rng } from './synth.ts';

/**
 * Slapped bass. The thumb throws the string against the frets: every partial at once, gone in a twentieth of a second, and a round
 * note is left. A pop is the string pulled off instead: brighter, thinner and shorter.
 */
export function slap(midi: number, dur: number, vel: number, r: Rng, pop: boolean): Float32Array {
  const f = mtof(midi);
  const on = Math.round(dur * SR);
  const n = on + Math.round(0.07 * SR);
  const y = new Float32Array(n);
  const clank = new Svf().set(pop ? 3100 : 2300, 1.6), thumb = new Svf().set(420, 0.8);
  const body = pop ? 0.28 : 0.62, relK = 1 / (0.016 * SR);
  let p = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    p += (f * (1 + (pop ? 0.02 : 0.012) * Math.exp(-t / 0.014))) / SR;
    if (p >= 1) p -= 1;
    const a = TAU * p;
    const bright = (0.5 + 0.7 * vel) * (Math.exp(-t / (pop ? 0.05 : 0.038)) + 0.32 * Math.exp(-t / 0.2));
    const s = Math.sin(a + 1.7 * bright * Math.sin(a) + 1.25 * bright * Math.sin(3 * a + 0.6) + (pop ? 0.75 : 0.4) * bright * Math.sin(7 * a)) + (pop ? 0.15 : 0.42) * Math.sin(a);
    const w = r() * 2 - 1;
    clank.run(w); thumb.run(w);
    const hit = clank.band * (pop ? 1.5 : 0.95) * Math.exp(-t / 0.0045) + thumb.band * 1.1 * Math.exp(-t / 0.008);
    y[i] = Math.tanh(1.25 * (0.72 * s * Math.exp(-t / (pop ? 0.16 : body)) + hit * vel)) * Math.min(1, i / 18) * (i < on ? 1 : Math.exp(-(i - on) * relK)) * (0.35 + 0.65 * vel);
  }
  return y;
}

/** A thumb that only touches the string: no note, all rhythm. */
export function dead(r: Rng, f: number): Float32Array {
  const n = Math.round(0.07 * SR);
  const y = new Float32Array(n);
  const b = new Svf().set(950, 1.1);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    b.run(r() * 2 - 1);
    y[i] = (b.band * 0.8 * Math.exp(-t / 0.007) + 0.5 * Math.sin(TAU * f * t) * Math.exp(-t / 0.018)) * Math.min(1, i / 12) * Math.min(1, (n - i) / 200);
  }
  return y;
}

/** Conga. `open` rings, `slap` cracks, `heel` only breathes. */
export function conga(r: Rng, f: number, how: 'open' | 'slap' | 'heel'): Float32Array {
  const len = how === 'open' ? 0.42 : how === 'slap' ? 0.14 : 0.1;
  const n = Math.round(len * SR);
  const y = new Float32Array(n);
  const skin = new Svf().set(how === 'slap' ? 2100 : how === 'open' ? 1100 : 520, how === 'slap' ? 1.3 : 0.9);
  const modes = how === 'open' ? [[1, 0.95, 0.1], [1.52, 0.3, 0.05], [2.13, 0.2, 0.035], [2.9, 0.1, 0.02]] : how === 'slap' ? [[1.5, 0.4, 0.022], [2.3, 0.4, 0.016], [3.4, 0.25, 0.01]] : [[0.9, 0.5, 0.018]];
  const ph = modes.map(() => 0);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let s = 0;
    modes.forEach(([m, a, d], k) => { ph[k]! += (f * m! * (1 + 0.06 * Math.exp(-t / 0.018))) / SR; s += a! * Math.exp(-t / d!) * Math.sin(TAU * ph[k]!); });
    skin.run(r() * 2 - 1);
    y[i] = (s + skin.band * (how === 'slap' ? 1.6 * Math.exp(-t / 0.012) : how === 'open' ? 0.5 * Math.exp(-t / 0.005) : 0.7 * Math.exp(-t / 0.012))) * Math.min(1, i / 16) * Math.min(1, (n - i) / 250);
  }
  return y;
}

/** Cowbell, held in the hand: two notes a little wider than a fifth apart, and hardly any ring. */
export function cowbell(r: Rng, f: number, dec = 0.05): Float32Array {
  const n = Math.round((dec * 6 + 0.02) * SR);
  const y = new Float32Array(n);
  for (const [m, a, d] of [[1, 0.6, 1], [1.504, 0.55, 0.85], [2.21, 0.2, 0.5], [3.05, 0.12, 0.35], [4.18, 0.1, 0.25]] as const) {
    const w = (TAU * f * m) / SR;
    for (let i = 0; i < n; i++) y[i]! += a * Math.exp(-i / (dec * d * SR)) * Math.sin(w * i);
  }
  for (let i = 0; i < n; i++) y[i] = (y[i]! + 0.25 * (r() * 2 - 1) * Math.exp(-i / (0.0012 * SR))) * Math.min(1, i / 14) * Math.min(1, (n - i) / 200);
  return y;
}

/** Timbale: a tin drum with a tight skin. */
export function timbale(r: Rng, f: number): Float32Array {
  const n = Math.round(0.5 * SR);
  const y = new Float32Array(n);
  const b = new Svf().set(3000, 0.9);
  const ph = [0, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let s = 0;
    ([[1, 0.8, 0.09], [1.59, 0.42, 0.07], [2.3, 0.3, 0.05], [3.6, 0.16, 0.035]] as const).forEach(([m, a, d], k) => { ph[k]! += (f * m * (1 + 0.05 * Math.exp(-t / 0.012))) / SR; s += a * Math.exp(-t / d) * Math.sin(TAU * ph[k]!); });
    b.run(r() * 2 - 1);
    y[i] = (s + b.band * 0.9 * (Math.exp(-t / 0.004) + 0.16 * Math.exp(-t / 0.05))) * Math.min(1, i / 12) * Math.min(1, (n - i) / 300);
  }
  return y;
}

/** Steel pan: a dent in a drum. The octave and the twelfth bloom a moment after the note. */
export function pan(midi: number, dur: number, vel: number): Float32Array {
  const f = mtof(midi);
  const n = Math.round((dur + 0.25) * SR);
  const y = new Float32Array(n);
  const on = dur * SR;
  for (const [ratio, a, t60, bloom, bend] of [[1, 1, 0.5, 0.002, 0.012], [2.004, 0.62, 0.34, 0.012, 0.006], [3.01, 0.26, 0.2, 0.02, 0], [4.03, 0.12, 0.12, 0.006, 0], [5.1, 0.07, 0.05, 0.001, 0]] as const) {
    if (f * ratio > 9000) continue;
    let p = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      p += (f * ratio * (1 + bend * Math.exp(-t / 0.03))) / SR;
      y[i]! += a * (ratio > 1 ? 0.45 + 0.65 * vel : 1) * (1 - Math.exp(-t / bloom)) * Math.exp(-t / t60) * Math.sin(TAU * p);
    }
  }
  for (let i = 0; i < n; i++) y[i]! *= 0.5 * (0.35 + 0.65 * vel) * (i < on ? 1 : Math.exp(-(i - on) / (0.05 * SR))) * Math.min(1, (n - i) / 300);
  return y;
}

/** Trumpets and a trombone: a short breath in, all at once, and off again. */
export const HORNS: LeadVoice = {
  osc: [['saw', 0.5, 0], ['saw', 0.32, 0.07], ['saw', 0.3, -0.08]], att: 0.02, dec: 0.16, sus: 0.72, rel: 0.045, glide: 0.012, scoop: 0.7, vib: [5.2, 0.1, 0.3],
  cut: 900, track: 0.45, env: 3300, q: 0.75, formants: [[1150, 1.3, 4], [2300, 1.6, 2.5]], breath: 0.03, dip: 0.6, hp: 190, drive: 1.3,
};

/** Somebody who whistles while riding: nearly a sine, a little air, and a slide into the first note. */
export const WHISTLE: LeadVoice = {
  osc: [['sine', 0.62, 0], ['tri', 0.34, 0], ['square', 0.1, 0]], att: 0.02, dec: 0.35, sus: 0.8, rel: 0.07, glide: 0.016, scoop: 1.1, vib: [5.6, 0.17, 0.2],
  cut: 3600, track: 0.4, env: 1600, q: 0.7, breath: 0.07, dip: 0.42, hp: 300, trem: 0.08,
};

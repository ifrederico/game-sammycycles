/** The small sound kit all effects are made of: swept tones, moving air, things that are struck, toy voices. */
import { SR, Svf, TAU, chip, eq1, loopGrid, mallet, mtof, osc, reverb, stereo, table } from './synth.ts';
import type { Eq, Rng, Shape, St } from './synth.ts';
import { nn } from './score.ts';

/** A mono one-shot canvas. */
export class Shot {
  x: Float32Array;
  r: Rng;
  constructor(sec: number, r: Rng) {
    this.x = new Float32Array(Math.round(sec * SR));
    this.r = r;
  }
  add(sig: Float32Array | St, t = 0, g = 1): this {
    const s = sig instanceof Float32Array ? sig : sig.l.map((v, i) => (v + sig.r[i]!) / 2);
    let j = Math.round(t * SR);
    const fade = Math.min(s.length, 200);
    for (let i = 0; i < s.length && j < this.x.length; i++, j++) if (j >= 0) this.x[j]! += s[i]! * g * Math.min(1, (s.length - i) / fade);
    return this;
  }
  eq(st: Eq[]): this { eq1(this.x, st, false); return this; }
  verb(mix: number, decay = 0.9, damp = 4200, size = 0.8): this {
    const w = reverb({ l: this.x, r: this.x }, { decay, damp, size, hp: 350, loop: false, pre: 0.008 });
    for (let i = 0; i < this.x.length; i++) this.x[i]! += mix * 0.5 * (w.l[i]! + w.r[i]!);
    return this;
  }
  drive(d: number): this {
    for (let i = 0; i < this.x.length; i++) this.x[i] = Math.tanh(this.x[i]! * d) / d;
    return this;
  }
}

export type Curve = (t: number, u: number) => number;

/** Swept tone: frequency and amplitude as functions of time (s) and progress (0..1). */
export function tone(shape: Shape, len: number, f: Curve, a: Curve, detune = 0): Float32Array {
  const n = Math.round(len * SR);
  const y = new Float32Array(n);
  let top = 40;
  for (let i = 0; i < n; i += 64) top = Math.max(top, f(i / SR, i / n));
  const t = table(shape, top * 1.03);
  let p = 0, q = 0.4;
  for (let i = 0; i < n; i++) {
    const inc = f(i / SR, i / n) / SR;
    p += inc; p -= Math.floor(p);
    q += inc * (1 + detune); q -= Math.floor(q);
    const s = detune ? 0.5 * (osc(t, p) + osc(t, q)) : osc(t, p);
    y[i] = s * a(i / SR, i / n) * Math.min(1, i / 50) * Math.min(1, (n - i) / 160);
  }
  return y;
}

/** Filtered noise with a moving centre. */
export function air(r: Rng, len: number, f: Curve, a: Curve, q = 1, kind: 'bp' | 'lp' | 'hp' = 'bp'): Float32Array {
  const n = Math.round(len * SR);
  const y = new Float32Array(n);
  const s = new Svf();
  for (let i = 0; i < n; i++) {
    if ((i & 15) === 0) s.set(f(i / SR, i / n), q);
    const lo = s.run(r() * 2 - 1);
    y[i] = (kind === 'bp' ? s.band : kind === 'lp' ? lo : s.high) * a(i / SR, i / n) * Math.min(1, i / 40) * Math.min(1, (n - i) / 200);
  }
  return y;
}

/** Struck object: a handful of decaying partials. */
export function struck(len: number, parts: [hz: number, amp: number, decay: number][], r: Rng, click = 0.2): Float32Array {
  const n = Math.round(len * SR);
  const y = new Float32Array(n);
  for (const [f, a, d] of parts) {
    const w = (TAU * f) / SR, k = Math.exp(-1 / (d * SR));
    let e = a;
    for (let i = 0; i < n; i++) { y[i]! += e * Math.sin(w * i); e *= k; }
  }
  for (let i = 0; i < n; i++) y[i] = (y[i]! + click * (r() * 2 - 1) * Math.exp(-i / (0.0012 * SR))) * Math.min(1, i / 14) * Math.min(1, (n - i) / 200);
  return y;
}

export const exp = (d: number): Curve => (t) => Math.exp(-t / d);
export const bell = (p = 1): Curve => (_, u) => Math.sin(Math.PI * u) ** p;
export const sweep = (a: number, b: number, k = 1): Curve => (_, u) => a * (b / a) ** (u ** k);
export const N = (s: string): number => mtof(nn(s));

/** The house chime: warm bar, a breath of soft pulse, an octave glint. */
export function chime(s: Shot, note: string, t: number, g = 1, len = 0.5, glint = 0.3): void {
  const m = nn(note);
  s.add(mallet(m, len, 0.8, 'vibes'), t, g);
  s.add(chip(m, Math.min(len, 0.14), 0.75, { shape: 'pulse25', dec: 0.075, cut: 3000, sus: 0.06 }), t, g * 0.36);
  if (glint) s.add(mallet(m + 12, len * 0.8, 0.6, 'celesta'), t, g * glint);
}

/** Metal tick used by freehub, chain and spokes. */
export const tick = (r: Rng, f: number, d = 0.004): Float32Array =>
  struck(0.03, [[f, 0.6, d], [f * 1.47, 0.4, d * 0.7], [f * 0.52, 0.35, d * 1.3]], r, 0.35);

/**
 * Soft impact. The low sine gives weight on headphones; the knock around 300 Hz and the scuff carry the same hit on
 * laptop speakers, which play almost nothing below 250 Hz.
 */
export const thump = (r: Rng, f0: number, f1: number, dec: number, scuff: number, knock = 0.45): Float32Array => {
  const s = new Shot(dec * 6 + 0.08, r);
  s.add(tone('sine', dec * 5, (t) => f1 + (f0 - f1) * Math.exp(-t / 0.02), exp(dec)), 0, 0.8);
  s.add(tone('tri', 0.12, (t) => f1 * 1.5 + 190 + 170 * Math.exp(-t / 0.011), exp(0.02 + dec * 0.16)), 0, knock);
  s.add(air(r, 0.09, sweep(1900, 520), exp(0.022), 0.8, 'lp'), 0, scuff);
  return s.x;
};

/** A toy voice: a buzz with some breath in it, through two formants that glide from one vowel to another. */
export function vowel(r: Rng, len: number, f: Curve, a: Curve, from: readonly [number, number], to: readonly [number, number], breath = 0.1): Float32Array {
  const y = tone('saw', len, f, () => 1);
  const lo = new Svf(), hi = new Svf();
  for (let i = 0; i < y.length; i++) {
    const u = i / y.length;
    if ((i & 15) === 0) { lo.set(from[0] * (to[0] / from[0]) ** u, 5); hi.set(from[1] * (to[1] / from[1]) ** u, 8); }
    const x = y[i]! * (1 - breath) + breath * 2 * (r() * 2 - 1);
    lo.run(x); hi.run(x);
    y[i] = (lo.band * lo.k + 0.8 * hi.band * hi.k) * a(i / SR, u);
  }
  return y;
}

/** Rubber on the road, gripping and slipping `rough` times a second: a hoarse tone inside its own hiss. */
export function rub(r: Rng, len: number, f: Curve, a: Curve, rough: number, hiss: number): Float32Array {
  const g: Curve = (t, u) => a(t, u) * (0.7 + 0.3 * Math.sin(TAU * rough * t));
  return new Shot(len, r).add(tone('tri', len, f, g, 0.012), 0, 0.7).add(tone('reed', len, f, g), 0, 0.2).add(air(r, len, (t, u) => f(t, u) * 1.5, g, 3), 0, hiss).x;
}

/** Circular helper for seamless loops: everything placed wraps. */
export function ring(sec: number, build: (dst: St, n: number) => void): Float32Array {
  const n = loopGrid(sec * SR);
  const b = stereo(n);
  build(b, n);
  return b.l.map((v, i) => (v + b.r[i]!) / 2);
}

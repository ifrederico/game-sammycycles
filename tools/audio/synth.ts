/**
 * Offline synthesis toolkit for Sammy Cycles: band-limited oscillators, filters, instruments, drums and effects.
 *
 * Everything is deterministic (seeded RNG) and every loop is rendered *circularly*: notes wrap around the end of the
 * loop, and effects run a warm-up from the loop's tail before the first sample, so a loop is seamless by construction.
 */
export const SR = 44100;
export const TAU = Math.PI * 2;

/* ───────────────────────── basics ───────────────────────── */

export type Rng = () => number;

/** Seeded random generator (FNV hash into mulberry32). */
export function rng(seed: string): Rng {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface St { l: Float32Array; r: Float32Array }
export const stereo = (n: number): St => ({ l: new Float32Array(n), r: new Float32Array(n) });
export const mtof = (m: number): number => 440 * 2 ** ((m - 69) / 12);
export const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
export const db = (x: number): number => 10 ** (x / 20);
export const toDb = (x: number): number => 20 * Math.log10(Math.max(1e-12, x));

/**
 * Loop lengths snap to a 1.28 s grid: 56448 samples is a whole number of MP3 frames (49 x 1152) and also a whole number
 * of samples at 48 kHz (61440). The first makes the encoder quantise both ends of the loop identically; the second keeps
 * the browser's read position on whole samples after every wrap. Together the join is exact at either output rate.
 */
export const LOOP_GRID = 56448;
export const loopGrid = (n: number): number => Math.max(1, Math.round(n / LOOP_GRID)) * LOOP_GRID;

/** Mixes a one-shot into a loop buffer; anything past the end wraps to the start (`wrap`), or is dropped. */
export function place(dst: St, src: Float32Array | St, at: number, gain = 1, pan = 0, wrap = true): void {
  const n = dst.l.length;
  const th = ((clamp(pan, -1, 1) + 1) * Math.PI) / 4;
  const gl = Math.cos(th) * Math.SQRT2 * gain;
  const gr = Math.sin(th) * Math.SQRT2 * gain;
  const sl = src instanceof Float32Array ? src : src.l;
  const sr = src instanceof Float32Array ? src : src.r;
  let j = Math.round(at) % n;
  if (j < 0) j += n;
  // Every one-shot leaves through a 6 ms fade, so a truncated release can never click.
  const fade = Math.min(sl.length, 264);
  for (let i = 0; i < sl.length; i++) {
    const left = sl.length - i;
    const f = left < fade ? left / fade : 1;
    dst.l[j]! += sl[i]! * gl * f;
    dst.r[j]! += sr[i]! * gr * f;
    if (++j >= n) {
      if (!wrap) return;
      j = 0;
    }
  }
}

export function addTo(dst: St, src: St, gain = 1): void {
  for (let i = 0; i < dst.l.length; i++) {
    dst.l[i]! += src.l[i]! * gain;
    dst.r[i]! += src.r[i]! * gain;
  }
}

export function scale(b: St, g: number): St {
  for (let i = 0; i < b.l.length; i++) {
    b.l[i]! *= g;
    b.r[i]! *= g;
  }
  return b;
}

export const copy = (b: St): St => ({ l: b.l.slice(), r: b.r.slice() });
export const mono = (x: Float32Array): St => ({ l: x, r: x.slice() });

/** Mid/side width: 0 = mono, 1 = unchanged. */
export function width(b: St, w: number): St {
  for (let i = 0; i < b.l.length; i++) {
    const m = (b.l[i]! + b.r[i]!) / 2;
    const s = ((b.l[i]! - b.r[i]!) / 2) * w;
    b.l[i] = m + s;
    b.r[i] = m - s;
  }
  return b;
}

/* ───────────────────────── oscillators ───────────────────────── */

export type Shape = 'saw' | 'square' | 'tri' | 'pulse25' | 'pulse12' | 'organ' | 'reed' | 'sine';
const TN = 4096;
const tables = new Map<string, Float32Array>();

/** Band-limited single-cycle table for a pitch: no harmonic above ~15 kHz, gently tapered so there is no Gibbs edge. */
export function table(shape: Shape, f: number): Float32Array {
  const max = shape === 'sine' ? 1 : clamp(Math.floor(15000 / f), 1, 256);
  const h = Math.max(1, Math.floor(2 ** (Math.floor(Math.log2(max) * 4) / 4)));
  const key = shape + h;
  const hit = tables.get(key);
  if (hit) return hit;
  const t = new Float32Array(TN + 1);
  for (let k = 1; k <= h; k++) {
    let a = 0;
    if (shape === 'sine') a = k === 1 ? 1 : 0;
    else if (shape === 'saw') a = 2 / Math.PI / k;
    else if (shape === 'square') a = k % 2 ? 4 / Math.PI / k : 0;
    else if (shape === 'tri') a = k % 2 ? ((8 / Math.PI ** 2) * (k % 4 === 1 ? 1 : -1)) / (k * k) : 0;
    else if (shape === 'pulse25') a = (4 / Math.PI / k) * Math.sin(Math.PI * k * 0.25);
    else if (shape === 'pulse12') a = (4 / Math.PI / k) * Math.sin(Math.PI * k * 0.125);
    else if (shape === 'organ') a = ({ 1: 0.5, 2: 0.8, 3: 0.5, 4: 0.44, 6: 0.26, 8: 0.24, 10: 0.12, 12: 0.13, 16: 0.13 } as Record<number, number>)[k] ?? 0;
    else if (shape === 'reed') a = [0, 0.8, 0.62, 0.7, 0.42, 0.36, 0.24, 0.2, 0.13][k] ?? 0.9 / (k * k * 0.16);
    const taper = h > 6 ? Math.cos((Math.PI / 2) * (k / (h + 1))) ** 0.6 : 1;
    if (a) for (let i = 0; i < TN; i++) t[i]! += a * taper * Math.sin((TAU * k * i) / TN);
  }
  t[TN] = t[0]!;
  tables.set(key, t);
  return t;
}

/** Reads a table at phase 0..1 with linear interpolation. */
export function osc(t: Float32Array, ph: number): number {
  const x = ph * TN;
  const i = x | 0;
  const a = t[i]!;
  return a + (t[i + 1]! - a) * (x - i);
}

/* ───────────────────────── filters ───────────────────────── */

/** Topology-preserving state variable filter; stable under fast cutoff modulation. */
export class Svf {
  a = 0;
  b = 0;
  g = 0;
  k = 1.4;
  d = 1;
  band = 0;
  high = 0;
  set(fc: number, q: number): this {
    this.g = Math.tan((Math.PI * clamp(fc, 10, SR * 0.45)) / SR);
    this.k = 1 / q;
    this.d = 1 / (1 + this.g * (this.g + this.k));
    return this;
  }
  /** Low-pass output; `band` and `high` hold the other two. */
  run(x: number): number {
    const v3 = x - this.b;
    const v1 = this.d * (this.a + this.g * v3);
    const v2 = this.b + this.g * v1;
    this.a = 2 * v1 - this.a;
    this.b = 2 * v2 - this.b;
    this.band = v1;
    this.high = x - this.k * v1 - v2;
    return v2;
  }
}

export type Eq =
  | ['hp' | 'lp', number, number?]
  | ['peak', number, number, number]
  | ['low' | 'high', number, number]
  | ['bp', number, number];

/** RBJ biquad coefficients [b0,b1,b2,a1,a2]. */
function biquad(e: Eq): [number, number, number, number, number] {
  const w = (TAU * clamp(e[1], 5, SR * 0.46)) / SR;
  const c = Math.cos(w);
  const s = Math.sin(w);
  let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
  const p2 = e[2] ?? Math.SQRT1_2;
  if (e[0] === 'lp' || e[0] === 'hp') {
    const al = s / (2 * p2);
    const m = e[0] === 'lp' ? (1 - c) / 2 : (1 + c) / 2;
    b0 = m; b1 = e[0] === 'lp' ? 1 - c : -(1 + c); b2 = m;
    a0 = 1 + al; a1 = -2 * c; a2 = 1 - al;
  } else if (e[0] === 'bp') {
    const al = s / (2 * p2);
    b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al;
  } else if (e[0] === 'peak') {
    const A = 10 ** (p2 / 40);
    const al = s / (2 * e[3]);
    b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A;
  } else {
    const A = 10 ** (p2 / 40);
    const al = (s / 2) * Math.SQRT2;
    const q = 2 * Math.sqrt(A) * al;
    const z = e[0] === 'low' ? 1 : -1;
    b0 = A * (A + 1 - z * (A - 1) * c + q);
    b1 = z * 2 * A * (A - 1 - z * (A + 1) * c);
    b2 = A * (A + 1 - z * (A - 1) * c - q);
    a0 = A + 1 + z * (A - 1) * c + q;
    a1 = z * -2 * (A - 1 + z * (A + 1) * c);
    a2 = A + 1 + z * (A - 1) * c - q;
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

/** Applies EQ stages to one channel. Loops get a warm-up from their own tail; one-shots start from silence. */
export function eq1(x: Float32Array, stages: Eq[], loop = true): Float32Array {
  const n = x.length;
  const warm = loop ? Math.min(n, SR) : 0;
  for (const st of stages) {
    const [b0, b1, b2, a1, a2] = biquad(st);
    let z1 = 0, z2 = 0;
    for (let p = -warm; p < n; p++) {
      const i = p < 0 ? p + n : p;
      const v = x[i]!;
      const y = b0 * v + z1;
      z1 = b1 * v - a1 * y + z2 + 1e-18;
      z2 = b2 * v - a2 * y;
      if (p >= 0) x[i] = y;
    }
  }
  return x;
}

export function eq(b: St, stages: Eq[], loop = true): St {
  eq1(b.l, stages, loop);
  eq1(b.r, stages, loop);
  return b;
}

/* ───────────────────────── loudness ───────────────────────── */

/** Integrated loudness, ITU-R BS.1770 with gating. */
export function lufs(b: St): number {
  const n = b.l.length;
  const kw = (src: Float32Array): Float64Array => {
    const y = new Float64Array(n);
    let K = Math.tan((Math.PI * 1681.974450955533) / SR);
    const Q = 0.7071752369554196;
    const Vh = 10 ** (3.999843853973347 / 20);
    const Vb = Vh ** 0.4996667741545416;
    let a0 = 1 + K / Q + K * K;
    const b0 = (Vh + (Vb * K) / Q + K * K) / a0;
    const b1 = (2 * (K * K - Vh)) / a0;
    const b2 = (Vh - (Vb * K) / Q + K * K) / a0;
    const a1 = (2 * (K * K - 1)) / a0;
    const a2 = (1 - K / Q + K * K) / a0;
    K = Math.tan((Math.PI * 38.13547087602444) / SR);
    const Q2 = 0.5003270373238773;
    a0 = 1 + K / Q2 + K * K;
    const c1 = (2 * (K * K - 1)) / a0;
    const c2 = (1 - K / Q2 + K * K) / a0;
    let z1 = 0, z2 = 0, w1 = 0, w2 = 0;
    for (let i = 0; i < n; i++) {
      const v = src[i]!;
      const u = b0 * v + z1;
      z1 = b1 * v - a1 * u + z2;
      z2 = b2 * v - a2 * u;
      const o = u + w1;
      w1 = -2 * u - c1 * o + w2;
      w2 = u - c2 * o;
      y[i] = o;
    }
    return y;
  };
  const L = kw(b.l);
  const R = kw(b.r);
  const block = Math.min(n, Math.round(0.4 * SR));
  const hop = Math.round(0.1 * SR);
  const e: number[] = [];
  for (let s = 0; s + block <= n; s += hop) {
    let sum = 0;
    for (let i = s; i < s + block; i++) sum += L[i]! * L[i]! + R[i]! * R[i]!;
    e.push(sum / block);
  }
  const loud = (z: number): number => -0.691 + 10 * Math.log10(Math.max(1e-15, z));
  const mean = (a: number[]): number => a.reduce((p, q) => p + q, 0) / Math.max(1, a.length);
  const g1 = e.filter((z) => loud(z) > -70);
  if (!g1.length) return -120;
  const rel = loud(mean(g1)) - 10;
  return loud(mean(g1.filter((z) => loud(z) > rel)));
}

/** Scales a buffer to a loudness. */
export const level = (b: St, target: number): St => scale(b, db(target - lufs(b)));

/* ───────────────────────── effects ───────────────────────── */

/** Integer number of LFO cycles in a loop closest to `hz`, so modulation is loop-periodic. */
const cycles = (hz: number, n: number): number => Math.max(1, Math.round((hz * n) / SR));

/** Stereo chorus: two modulated taps per side. */
export function chorus(b: St, o: { rate?: number; depth?: number; mix?: number; base?: number } = {}): St {
  const n = b.l.length;
  const mix = o.mix ?? 0.45;
  const depth = (o.depth ?? 0.0022) * SR;
  const base = (o.base ?? 0.011) * SR;
  const c1 = cycles(o.rate ?? 0.6, n);
  const c2 = cycles((o.rate ?? 0.6) * 1.37, n);
  const out = stereo(n);
  const tap = (x: Float32Array, i: number, d: number): number => {
    let p = i - d;
    if (p < 0) p += n;
    const k = p | 0;
    const f = p - k;
    const a = x[k]!;
    return a + (x[k + 1 >= n ? 0 : k + 1]! - a) * f;
  };
  for (let i = 0; i < n; i++) {
    const p1 = (TAU * ((c1 * i) % n)) / n;
    const p2 = (TAU * ((c2 * i) % n)) / n;
    const s1 = Math.sin(p1), s2 = Math.sin(p2 + 1.1), s3 = Math.sin(p1 + 2.1), s4 = Math.sin(p2 + 3.9);
    out.l[i] = b.l[i]! * (1 - mix * 0.4) + (mix * 0.6) * (tap(b.l, i, base + depth * (1 + s1)) + tap(b.r, i, base * 1.7 + depth * (1 + s2)));
    out.r[i] = b.r[i]! * (1 - mix * 0.4) + (mix * 0.6) * (tap(b.r, i, base * 1.13 + depth * (1 + s3)) + tap(b.l, i, base * 1.9 + depth * (1 + s4)));
  }
  return out;
}

/** Auto-pan tremolo, the suitcase electric piano shimmer. */
export function tremolo(b: St, hz: number, depth: number, spread = Math.PI): St {
  const n = b.l.length;
  const c = cycles(hz, n);
  for (let i = 0; i < n; i++) {
    const p = (TAU * ((c * i) % n)) / n;
    b.l[i]! *= 1 - depth * (0.5 + 0.5 * Math.sin(p));
    b.r[i]! *= 1 - depth * (0.5 + 0.5 * Math.sin(p + spread));
  }
  return b;
}

/** Tape: wow and flutter (cubic-interpolated varispeed), soft saturation, head bump and softened highs. */
export function tape(b: St, o: { wow?: number; flutter?: number; drive?: number; lp?: number; bump?: number } = {}): St {
  const n = b.l.length;
  const wow = o.wow ?? 1;
  const flutter = o.flutter ?? 1;
  const w1 = cycles(0.55, n), w2 = cycles(0.83, n), f1 = cycles(5.7, n), f2 = cycles(8.9, n);
  const out = stereo(n);
  const rd = (x: Float32Array, p: number): number => {
    const k = Math.floor(p);
    const f = p - k;
    const i1 = ((k % n) + n) % n;
    const y0 = x[i1 === 0 ? n - 1 : i1 - 1]!, y1 = x[i1]!, y2 = x[(i1 + 1) % n]!, y3 = x[(i1 + 2) % n]!;
    const c0 = y1, c1 = 0.5 * (y2 - y0), c2 = y0 - 2.5 * y1 + 2 * y2 - 0.5 * y3, c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2);
    return ((c3 * f + c2) * f + c1) * f + c0;
  };
  for (let i = 0; i < n; i++) {
    const t = (TAU * i) / n;
    const d = 40 + wow * (17 * Math.sin(w1 * t) + 9 * Math.sin(w2 * t + 1.7)) + flutter * (0.5 * Math.sin(f1 * t) + 0.3 * Math.sin(f2 * t + 0.6));
    out.l[i] = rd(b.l, i - d);
    out.r[i] = rd(b.r, i - d);
  }
  saturate(out, o.drive ?? 1.3);
  return eq(out, [['low', 95, o.bump ?? 1.2], ['lp', o.lp ?? 9500, 0.6]]);
}

/** Two-times oversampled tanh saturation with unity small-signal gain and a touch of even harmonics. */
export function saturate(b: St, drive: number, loop = true): St {
  const run = (x: Float32Array): void => {
    const n = x.length;
    const at = (i: number): number => (i < 0 ? (loop ? x[i + n]! : 0) : i >= n ? (loop ? x[i - n]! : 0) : x[i]!);
    const f = (v: number): number => Math.tanh(v * drive + 0.06 * drive * v * v) / drive;
    const y = new Float32Array(n);
    let prev = f(0.5 * (at(-1) + at(0)));
    for (let i = 0; i < n; i++) {
      const mid = f((9 * (x[i]! + at(i + 1)) - (at(i - 1) + at(i + 2))) / 16);
      y[i] = 0.25 * prev + 0.5 * f(x[i]!) + 0.25 * mid;
      prev = mid;
    }
    x.set(y);
  };
  run(b.l);
  run(b.r);
  return b;
}

export interface VerbOpts { decay?: number; size?: number; damp?: number; pre?: number; hp?: number; mix?: number; loop?: boolean; width?: number }

/** Eight-line feedback delay network with input diffusion, damping and gentle modulation. Returns the wet signal. */
export function reverb(b: St, o: VerbOpts = {}): St {
  const n = b.l.length;
  const loop = o.loop ?? true;
  const decay = o.decay ?? 1.8;
  const size = o.size ?? 1;
  const damp = Math.exp((-TAU * (o.damp ?? 4200)) / SR);
  const out = stereo(n);
  const lens = [1423, 1657, 1889, 2131, 2357, 2621, 2887, 3203].map((x) => Math.round(x * size));
  const lines = lens.map((x) => new Float32Array(x + 64));
  const gains = lens.map((x) => 10 ** ((-3 * x) / (decay * SR)));
  const pos = lens.map(() => 0);
  const lp = new Float64Array(8);
  const v = new Float64Array(8);
  const pre = Math.max(1, Math.round((o.pre ?? 0.018) * SR));
  const pl = new Float32Array(pre), pr = new Float32Array(pre);
  const apL = [142, 379, 107, 277].map((x) => new Float32Array(x));
  const apR = [151, 389, 113, 293].map((x) => new Float32Array(x));
  const ap = [0, 0, 0, 0];
  const ar = [0, 0, 0, 0];
  let pp = 0;
  const lfo = [0.31, 0.47, 0.59, 0.73].map((x) => cycles(x, n));
  const warm = loop ? Math.min(n * 2, Math.round((decay * 1.3 + 0.2) * SR)) : 0;
  const hpc = Math.exp((-TAU * (o.hp ?? 220)) / SR);
  let hl = 0, hr = 0;
  const w = o.width ?? 1;
  for (let p = -warm; p < n; p++) {
    let i = p;
    while (i < 0) i += n;
    let xl = pl[pp]!, xr = pr[pp]!;
    pl[pp] = b.l[i]!;
    pr[pp] = b.r[i]!;
    if (++pp >= pre) pp = 0;
    hl = xl + (hl - xl) * hpc; xl -= hl;
    hr = xr + (hr - xr) * hpc; xr -= hr;
    for (let a = 0; a < 4; a++) {
      const g = a < 2 ? 0.72 : 0.6;
      const L = apL[a]!, R = apR[a]!;
      let q = ap[a]!;
      let d = L[q]!;
      let y = d - g * xl;
      L[q] = xl + g * y; xl = y;
      if (++q >= L.length) q = 0;
      ap[a] = q;
      q = ar[a]!;
      d = R[q]!;
      y = d - g * xr;
      R[q] = xr + g * y; xr = y;
      if (++q >= R.length) q = 0;
      ar[a] = q;
    }
    let sum = 0;
    for (let k = 0; k < 8; k++) {
      const line = lines[k]!;
      const len = line.length;
      let d = lens[k]!;
      let frac = 0;
      if (k < 4) {
        const m = 6 + 5 * Math.sin((TAU * ((lfo[k]! * i) % n)) / n + k);
        d += Math.floor(m); frac = m - Math.floor(m);
      }
      let q = pos[k]! - d;
      if (q < 0) q += len;
      const y0 = line[q]!;
      const y1 = line[q === 0 ? len - 1 : q - 1]!;
      const y = (y0 + (y1 - y0) * frac) * gains[k]!;
      lp[k] = y + (lp[k]! - y) * damp;
      v[k] = lp[k]!;
      sum += lp[k]!;
    }
    sum *= 0.25;
    for (let k = 0; k < 8; k++) {
      const line = lines[k]!;
      let q = pos[k]!;
      line[q] = v[k]! - sum + (k % 2 ? xr : xl) * 0.5 + 1e-20;
      if (++q >= line.length) q = 0;
      pos[k] = q;
    }
    if (p >= 0) {
      const a = v[0]! + v[2]! - v[4]! + v[6]!;
      const c = v[1]! - v[3]! + v[5]! + v[7]!;
      out.l[i] = a * 0.7 + c * 0.7 * (1 - w);
      out.r[i] = c * 0.7 + a * 0.7 * (1 - w);
    }
  }
  return out;
}

/** Adds reverb in place. */
export function verb(b: St, mix: number, o: VerbOpts = {}): St {
  addTo(b, reverb(b, o), mix);
  return b;
}

/** Tempo-synced ping-pong echo, filtered so repeats sink behind the source. Returns the wet signal. */
export function pingpong(b: St, time: number, fb: number, o: { lp?: number; hp?: number; loop?: boolean } = {}): St {
  const n = b.l.length;
  const d = Math.round(time * SR);
  const A = new Float32Array(d), B = new Float32Array(d);
  const lc = Math.exp((-TAU * (o.lp ?? 3200)) / SR);
  const hc = Math.exp((-TAU * (o.hp ?? 350)) / SR);
  const out = stereo(n);
  let q = 0, la = 0, lb = 0, ha = 0, hb = 0;
  const loop = o.loop ?? true;
  const warm = loop ? Math.min(n * 2, d * Math.ceil(Math.log(0.001) / Math.log(Math.max(0.05, fb)) + 2)) : 0;
  for (let p = -warm; p < n; p++) {
    let i = p;
    while (i < 0) i += n;
    const a = A[q]!, c = B[q]!;
    la = a + (la - a) * lc;
    lb = c + (lb - c) * lc;
    ha = la + (ha - la) * hc;
    hb = lb + (hb - lb) * hc;
    const ya = la - ha, yb = lb - hb;
    A[q] = (b.l[i]! + b.r[i]!) * 0.5 + yb * fb;
    B[q] = ya * (fb > 0 ? 1 : 0) * 0.92;
    if (++q >= d) q = 0;
    if (p >= 0) {
      out.l[i] = ya;
      out.r[i] = yb;
    }
  }
  return out;
}

/** Feed-forward stereo-linked compressor. */
export function compress(b: St, o: { thr: number; ratio: number; att?: number; rel?: number; loop?: boolean }): St {
  const n = b.l.length;
  const att = Math.exp(-1 / ((o.att ?? 0.012) * SR));
  const rel = Math.exp(-1 / ((o.rel ?? 0.16) * SR));
  let env = 0;
  const warm = (o.loop ?? true) ? Math.min(n, SR * 2) : 0;
  const slope = 1 - 1 / o.ratio;
  for (let p = -warm; p < n; p++) {
    const i = p < 0 ? p + n : p;
    const x = Math.max(Math.abs(b.l[i]!), Math.abs(b.r[i]!));
    env = x > env ? x + (env - x) * att : x + (env - x) * rel;
    if (p < 0) continue;
    const over = toDb(env) - o.thr;
    if (over > 0) {
      const g = db(-over * slope);
      b.l[i]! *= g;
      b.r[i]! *= g;
    }
  }
  return b;
}

/** Sidechain ducking from trigger times (seconds): dips by `depth` and recovers over `rel`. */
export function duck(b: St, hits: number[], depth: number, rel: number): St {
  const n = b.l.length;
  const g = new Float32Array(n).fill(1);
  const len = Math.round(rel * SR);
  const att = Math.round(0.006 * SR);
  for (const h of hits) {
    const s = Math.round(h * SR) - att;
    for (let j = 0; j < len + att; j++) {
      const x = j < att ? 1 - j / att : Math.min(1, (j - att) / len);
      const e = j < att ? 1 - depth * (1 - x) : 1 - depth * (1 - x) ** 2 * (1 + 2 * x);
      const i = (((s + j) % n) + n) % n;
      if (e < g[i]!) g[i] = e;
    }
  }
  for (let i = 0; i < n; i++) {
    b.l[i]! *= g[i]!;
    b.r[i]! *= g[i]!;
  }
  return b;
}

/* ───────────────────────── noise beds ───────────────────────── */

/** Loopable noise through EQ stages. */
export function noiseLoop(n: number, seed: string, stages: Eq[]): Float32Array {
  const r = rng(seed);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = r() * 2 - 1;
  return eq1(x, stages);
}

/** Vinyl: soft surface hush plus sparse, quiet ticks. */
export function vinyl(n: number, seed: string, ticksPerSec = 5): St {
  const b: St = {
    l: noiseLoop(n, seed + 'l', [['hp', 500], ['lp', 5200, 0.5], ['lp', 3800, 0.5]]),
    r: noiseLoop(n, seed + 'r', [['hp', 500], ['lp', 5200, 0.5], ['lp', 3800, 0.5]]),
  };
  scale(b, 0.12);
  const r = rng(seed + 'tick');
  const ticks = Math.round((n / SR) * ticksPerSec);
  for (let k = 0; k < ticks; k++) {
    const len = 30 + Math.floor(r() * 60);
    const t = new Float32Array(len);
    const f = 1500 + r() * 2600;
    const a = 0.05 + 0.3 * r() ** 5;
    for (let i = 0; i < len; i++) t[i] = a * Math.exp((-6 * i) / len) * Math.sin((TAU * f * i) / SR);
    place(b, t, Math.floor(r() * n), 1, r() * 1.2 - 0.6);
  }
  return b;
}

/* ───────────────────────── pitched instruments ───────────────────────── */

/** Linear attack / exponential release tail shaping for one-shots: value of a gate envelope at sample i. */
function gate(i: number, on: number, att: number, relK: number): number {
  const a = i < att ? i / att : 1;
  return i < on ? a : a * Math.exp(-(i - on) * relK);
}

/** Tine electric piano: an FM body whose bark decays, a tine an octave-and-more above, and an asymmetric pickup. */
export function epiano(midi: number, dur: number, vel: number, o: { bright?: number; decay?: number; tine?: number } = {}): Float32Array {
  const f = mtof(midi);
  const on = Math.round(dur * SR);
  const n = on + Math.round(0.35 * SR);
  const y = new Float32Array(n);
  const key = clamp((midi - 40) / 48, 0, 1);
  const T = (o.decay ?? 1) * (2.9 - 2 * key);
  const br = (o.bright ?? 1) * (0.4 + 1.5 * vel) * (1.25 - 0.6 * key);
  const ratio = f * 14 < 3300 ? 14 : f * 7 < 5200 ? 7 : 4;
  const tine = (o.tine ?? 1) * (0.3 + 0.75 * vel);
  const inc = f / SR;
  let p = 0, q = 0, d = 0.31, w = 0;
  const relK = 1 / (0.085 * SR);
  const kA = Math.exp(-1 / (T * SR)), kB = Math.exp(-1 / (T * 0.22 * SR)), kI = Math.exp(-1 / (T * 0.26 * SR)), kT = Math.exp(-1 / (0.2 * SR)), kW = Math.exp(-1 / (0.035 * SR));
  let eA = 0.72, eB = 0.28, eI = 1, eT = 1, eW = 1;
  const amp = 0.35 + 0.65 * vel;
  for (let i = 0; i < n; i++) {
    const I = br * (0.85 * eI + 0.3);
    const m = Math.sin(TAU * p);
    const body = 0.62 * Math.sin(TAU * p + I * m) + 0.3 * Math.sin(TAU * d + 0.75 * I * m);
    const bell = 0.34 * Math.sin(TAU * p + tine * (0.85 * eT + 0.1) * Math.sin(TAU * q));
    const wood = 0.1 * vel * eW * Math.sin(TAU * w);
    const x = (eA + eB) * amp * (body + bell) + wood;
    y[i] = 0.62 * (x + 0.3 * x * x - 0.1 * x * x * x) * gate(i, on, 60, relK);
    eA *= kA; eB *= kB; eI *= kI; eT *= kT; eW *= kW;
    p += inc; if (p >= 1) p -= 1;
    q += inc * ratio; q -= Math.floor(q);
    w += inc * 3.01; w -= Math.floor(w);
    d += inc * 1.0013; if (d >= 1) d -= 1;
  }
  return y;
}

/** Plucked string: Karplus-Strong with tuned allpass, pluck position comb and damped excitation. */
export function pluck(midi: number, dur: number, vel: number, r: Rng, o: { t60?: number; bright?: number; pos?: number; soft?: number; rel?: number } = {}): Float32Array {
  const f = mtof(midi);
  const P = SR / f;
  const on = Math.round(dur * SR);
  const rel = o.rel ?? 0.12;
  const n = on + Math.round(rel * 4 * SR);
  const y = new Float32Array(n);
  const s = clamp(0.5 - (o.bright ?? 0.5) * 0.42, 0.04, 0.5);
  const T = (o.t60 ?? 2.4) * (f < 200 ? 1.2 : 1) * Math.min(1, 1.2 * (330 / f) ** 0.35);
  const g = 10 ** (-3 / (f * T));
  let N = Math.floor(P - s);
  let d = P - s - N;
  if (d < 0.15) { N -= 1; d += 1; }
  const c = (1 - d) / (1 + d);
  const buf = new Float32Array(N);
  const lpK = Math.exp((-TAU * (900 + 5200 * (0.25 + 0.75 * vel) * (1 - (o.soft ?? 0.5)))) / SR);
  // The force a plucked string puts on the bridge is a pulse whose width is the pluck position; a finger rounds it off.
  const duty = clamp(o.pos ?? 0.22, 0.05, 0.5);
  const cut = Math.max(2, Math.round(duty * N));
  const ex = new Float32Array(N);
  for (let i = 0; i < N; i++) ex[i] = (i < cut ? 1 - cut / N : -cut / N) + 0.17 * (r() * 2 - 1);
  let z = 0, z2 = 0;
  for (let i = 0; i < 3 * N; i++) {
    z = ex[i % N]! + (z - ex[i % N]!) * lpK;
    z2 = z + (z2 - z) * lpK;
    if (i >= 2 * N) buf[i - 2 * N] = z2;
  }
  let mean = 0;
  for (let i = 0; i < N; i++) mean += buf[i]! / N;
  let rms = 0;
  for (let i = 0; i < N; i++) { buf[i]! -= mean; rms += buf[i]! ** 2; }
  rms = Math.sqrt(rms / N) || 1;
  for (let i = 0; i < N; i++) buf[i]! *= 0.3 / rms;
  let q = 0, x1 = 0, ax = 0, ay = 0;
  const relK = 1 / (rel * SR);
  const att = 24;
  for (let i = 0; i < n; i++) {
    const x = buf[q]!;
    y[i] = x * gate(i, on, att, relK) * (0.3 + 0.7 * vel);
    const lp = g * ((1 - s) * x + s * x1);
    x1 = x;
    const a = c * lp + ax - c * ay;
    ax = lp; ay = a;
    buf[q] = a;
    if (++q >= N) q = 0;
  }
  return y;
}

/** Round upright/electric bass: decaying harmonics, finger thump, optional slide from a neighbouring pitch. */
export function roundBass(midi: number, dur: number, vel: number, r: Rng, o: { tone?: number; decay?: number; slide?: number; growl?: number } = {}): Float32Array {
  const f = mtof(midi);
  const on = Math.round(dur * SR);
  const n = on + Math.round(0.16 * SR);
  const y = new Float32Array(n);
  const tone = o.tone ?? 1;
  const T = (o.decay ?? 1.5) * clamp(70 / f, 0.5, 1.4) ** 0.5;
  const H = 9;
  const amp = [1, 0.62 * tone, 0.42 * tone, 0.27 * tone, 0.17 * tone, 0.11 * tone, 0.07 * tone, 0.045 * tone, 0.03 * tone];
  const env = new Float64Array(H).fill(1);
  const k = new Float64Array(H);
  for (let h = 0; h < H; h++) k[h] = Math.exp(-1 / ((T / (1 + 0.85 * h)) * SR));
  let p = 0, z = 0;
  const relK = 1 / (0.035 * SR);
  const slide = o.slide ?? 0;
  const grow = o.growl ?? 0.35;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const bend = slide ? slide * Math.exp(-t / 0.035) : 0.35 * Math.exp(-t / 0.012);
    p += (f * 2 ** (bend / 12)) / SR;
    if (p >= 1) p -= 1;
    const a = TAU * p;
    let s = 0;
    for (let h = 0; h < H; h++) {
      if (env[h]! > 0.002) s += amp[h]! * env[h]! * Math.sin(a * (h + 1));
      env[h]! *= k[h]!;
    }
    const w = r() * 2 - 1;
    z += (w - z) * 0.12;
    s += z * 0.8 * Math.exp(-t / 0.006);
    y[i] = Math.tanh(s * (0.55 + grow * vel)) * gate(i, on, 60, relK) * (0.45 + 0.55 * vel);
  }
  return y;
}

/** Subtractive synth bass: saw/square plus sub through a swept 24 dB low-pass. */
export function synthBass(midi: number, dur: number, vel: number, o: { cut?: number; env?: number; dec?: number; q?: number; shape?: Shape; sub?: number; drive?: number; slide?: number } = {}): Float32Array {
  const f = mtof(midi);
  const on = Math.round(dur * SR);
  const n = on + Math.round(0.12 * SR);
  const y = new Float32Array(n);
  const t1 = table(o.shape ?? 'saw', f);
  const ts = table('sine', f);
  const f1 = new Svf(), f2 = new Svf();
  const relK = 1 / (0.022 * SR);
  const dec = o.dec ?? 0.16;
  let p = 0, q = 0.4, s = 0;
  const sub = o.sub ?? 0.6;
  const drive = o.drive ?? 1.4;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    if ((i & 15) === 0) {
      const fc = (o.cut ?? 320) + (o.env ?? 1800) * (0.4 + 0.6 * vel) * Math.exp(-t / dec);
      f1.set(fc, 0.62);
      f2.set(fc, o.q ?? 1.1);
    }
    const inc = (f * (o.slide ? 2 ** ((o.slide * Math.exp(-t / 0.03)) / 12) : 1)) / SR;
    p += inc; if (p >= 1) p -= 1;
    q += inc * 1.004; if (q >= 1) q -= 1;
    s += inc; if (s >= 1) s -= 1;
    const x = 0.5 * (osc(t1, p) + osc(t1, q));
    const v = f2.run(f1.run(x)) + sub * osc(ts, s);
    y[i] = (Math.tanh(v * drive) / drive) * gate(i, on, 50, relK) * (0.5 + 0.5 * vel);
  }
  return y;
}

/** Ensemble pad voice: detuned saws spread left/right through a slowly breathing low-pass. */
export function pad(midi: number, dur: number, vel: number, r: Rng, o: { att?: number; rel?: number; cut?: number; swell?: number; det?: number; shape?: Shape; q?: number } = {}): St {
  const f = mtof(midi);
  const on = Math.round(dur * SR);
  const rel = o.rel ?? 0.7;
  const n = on + Math.round(rel * 3 * SR);
  const y = stereo(n);
  const t = table(o.shape ?? 'saw', f * 1.02);
  const det = o.det ?? 0.09;
  const V = 6;
  const ph = new Float64Array(V), inc = new Float64Array(V);
  for (let v = 0; v < V; v++) {
    ph[v] = r();
    inc[v] = (f * 2 ** ((det * (v - 2.5)) / 2.5 / 12)) / SR;
  }
  const att = Math.max(40, Math.round((o.att ?? 0.35) * SR));
  const fl = [new Svf(), new Svf()], fr = [new Svf(), new Svf()];
  const relK = 1 / (rel * 0.5 * SR);
  const cut = o.cut ?? 1100;
  for (let i = 0; i < n; i++) {
    const a = i < att ? 0.5 - 0.5 * Math.cos((Math.PI * i) / att) : 1;
    const e = i < on ? a : a * Math.exp(-(i - on) * relK);
    if ((i & 31) === 0) {
      const fc = cut * (0.55 + (o.swell ?? 0.6) * e) + f * 0.8;
      for (let c = 0; c < 2; c++) { fl[c]!.set(fc, c ? (o.q ?? 0.8) : 0.6); fr[c]!.set(fc, c ? (o.q ?? 0.8) : 0.6); }
    }
    let L = 0, R = 0;
    for (let v = 0; v < V; v++) {
      let p = ph[v]! + inc[v]!;
      if (p >= 1) p -= 1;
      ph[v] = p;
      const s = osc(t, p);
      if (v & 1) { R += s; L += s * 0.35; } else { L += s; R += s * 0.35; }
    }
    const g = 0.22 * e * vel;
    y.l[i] = fl[1]!.run(fl[0]!.run(L)) * g;
    y.r[i] = fr[1]!.run(fr[0]!.run(R)) * g;
  }
  return y;
}

/** Drawbar organ with percussion and key click. */
export function organ(midi: number, dur: number, vel: number, r: Rng, o: { perc?: number; click?: number; cut?: number } = {}): Float32Array {
  const f = mtof(midi - 12);
  const on = Math.round(dur * SR);
  const n = on + Math.round(0.09 * SR);
  const y = new Float32Array(n);
  const t = table('organ', f * 2);
  const ts = table('sine', f);
  const inc = f / SR;
  let p = r(), q = 0, z = 0;
  const relK = 1 / (0.018 * SR);
  const perc = o.perc ?? 0.5;
  const lp = new Svf().set(o.cut ?? 3400, 0.7);
  for (let i = 0; i < n; i++) {
    const t0 = i / SR;
    p += inc; if (p >= 1) p -= 1;
    q += inc * 6; if (q >= 1) q -= 1;
    const w = r() * 2 - 1;
    z += (w - z) * 0.35;
    const s = 0.42 * osc(t, p) + perc * 0.4 * Math.exp(-t0 / 0.14) * osc(ts, q) + (o.click ?? 0.25) * z * Math.exp(-t0 / 0.004);
    y[i] = lp.run(s) * gate(i, on, 110, relK) * (0.4 + 0.6 * vel);
  }
  return y;
}

/** Clavinet-like pluck: narrow pulse with a snapping band-pass and string-like decay. */
export function clav(midi: number, dur: number, vel: number, r: Rng, o: { wah?: number; dec?: number; shape?: Shape } = {}): Float32Array {
  const f = mtof(midi);
  const on = Math.round(dur * SR);
  const n = on + Math.round(0.08 * SR);
  const y = new Float32Array(n);
  const t1 = table(o.shape ?? 'pulse12', f);
  const t2 = table('tri', f);
  const fl = new Svf();
  const inc = f / SR;
  let p = 0, q = 0.37, z = 0;
  const relK = 1 / (0.012 * SR);
  const dec = o.dec ?? 0.32;
  const wah = o.wah ?? 1;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    if ((i & 15) === 0) fl.set(620 + f * 1.1 + 2300 * wah * (0.35 + 0.65 * vel) * Math.exp(-t / 0.07), 1.5);
    p += inc; if (p >= 1) p -= 1;
    q += inc * 1.0024; if (q >= 1) q -= 1;
    const w = r() * 2 - 1;
    z += (w - z) * 0.4;
    const x = 0.8 * osc(t1, p) + 0.45 * osc(t2, q) + 0.3 * z * Math.exp(-t / 0.003);
    const lo = fl.run(x);
    y[i] = (0.55 * lo + 0.6 * fl.band) * Math.exp(-t / dec) * gate(i, on, 30, relK) * (0.35 + 0.65 * vel);
  }
  return y;
}

/** Chip pluck / arp voice: pulse wave with a quick decay and rounded top. */
export function chip(midi: number, dur: number, vel: number, o: { shape?: Shape; dec?: number; cut?: number; sus?: number; rel?: number } = {}): Float32Array {
  const f = mtof(midi);
  const on = Math.round(dur * SR);
  const rel = o.rel ?? 0.05;
  const n = on + Math.round(rel * 4 * SR);
  const y = new Float32Array(n);
  const t = table(o.shape ?? 'pulse25', f);
  const lp = new Svf();
  const inc = f / SR;
  let p = 0;
  const relK = 1 / (rel * SR);
  const dec = o.dec ?? 0.16;
  const sus = o.sus ?? 0.18;
  const cut = o.cut ?? 3200;
  for (let i = 0; i < n; i++) {
    const e = Math.exp(-i / (dec * SR));
    if ((i & 15) === 0) lp.set(cut * (0.45 + 0.55 * e * (0.5 + 0.5 * vel)), 0.75);
    p += inc; if (p >= 1) p -= 1;
    y[i] = 0.5 * lp.run(osc(t, p)) * (sus + (1 - sus) * e) * gate(i, on, 60, relK) * (0.3 + 0.7 * vel);
  }
  return y;
}

/** Struck bar / bell from inharmonic partials: `vibes`, `glock` or `celesta` flavours. */
export function mallet(midi: number, dur: number, vel: number, kind: 'vibes' | 'glock' | 'celesta' | 'bell' = 'vibes'): Float32Array {
  const f = mtof(midi);
  const sets: Record<string, [number, number, number][]> = {
    vibes: [[1, 1, 1.5], [4, 0.22, 0.4], [10.2, 0.05, 0.08]],
    glock: [[1, 1, 0.8], [2.76, 0.32, 0.3], [5.4, 0.12, 0.12]],
    celesta: [[1, 1, 0.9], [2, 0.25, 0.5], [4, 0.14, 0.2], [6.1, 0.05, 0.07]],
    bell: [[1, 1, 1.3], [2.003, 0.55, 0.9], [2.98, 0.32, 0.6], [4.16, 0.22, 0.4], [5.43, 0.13, 0.25], [6.8, 0.08, 0.16]],
  };
  const set = sets[kind]!;
  const on = Math.round(dur * SR);
  const n = on + Math.round(0.5 * SR);
  const y = new Float32Array(n);
  const relK = 1 / (0.12 * SR);
  for (const [ratio, a, T0] of set) {
    const fr = f * ratio;
    if (fr > 9500) continue;
    const T = T0 * clamp(500 / f, 0.45, 1.5) ** 0.5;
    const k = Math.exp(-1 / (T * SR));
    let e = a * (ratio > 1 ? 0.4 + 0.6 * vel : 1);
    const w = (TAU * fr) / SR;
    for (let i = 0; i < n; i++) {
      y[i]! += e * Math.sin(w * i);
      e *= k;
    }
  }
  for (let i = 0; i < n; i++) y[i]! *= 0.55 * gate(i, on, 50, relK) * (0.35 + 0.65 * vel);
  return y;
}

/* ───────────────────────── expressive monophonic lead ───────────────────────── */

export interface PhraseNote { t: number; dur: number; midi: number; vel: number }
export interface LeadVoice {
  osc: [Shape, number, number][];
  att: number; dec: number; sus: number; rel: number;
  glide: number;
  scoop: number;
  vib: [rate: number, depth: number, delay: number];
  cut: number; track: number; env: number; q: number;
  formants?: [number, number, number][];
  breath?: number;
  drive?: number;
  dip?: number;
  hp?: number;
  trem?: number;
}

export const VOICES = {
  /** Soft square: the williamsburg whistle. */
  square: { osc: [['square', 0.62, 0], ['tri', 0.25, 0], ['square', 0.1, -12]], att: 0.014, dec: 0.4, sus: 0.72, rel: 0.09, glide: 0.018, scoop: 0.35, vib: [5.1, 0.14, 0.22], cut: 2700, track: 0.7, env: 2000, q: 0.7, dip: 0.35, hp: 180 },
  /** Gliding analogue lead for the bridge. */
  glide: { osc: [['saw', 0.55, 0], ['saw', 0.2, 0.09], ['saw', 0.16, -0.08], ['square', 0.24, -12]], att: 0.045, dec: 0.7, sus: 0.8, rel: 0.22, glide: 0.055, scoop: 1.2, vib: [4.8, 0.16, 0.35], cut: 1500, track: 0.55, env: 1700, q: 0.9, dip: 0.15, hp: 180 },
  /** Playful chip voice. */
  chip: { osc: [['pulse25', 0.62, 0], ['square', 0.3, 0]], att: 0.005, dec: 0.18, sus: 0.6, rel: 0.05, glide: 0.008, scoop: 0.6, vib: [6.1, 0.16, 0.16], cut: 2500, track: 0.6, env: 1900, q: 0.8, dip: 0.6, hp: 200 },
  /** Breath-and-triangle flute. */
  flute: { osc: [['tri', 0.8, 0], ['sine', 0.2, 0], ['sine', 0.14, 12]], att: 0.055, dec: 0.5, sus: 0.86, rel: 0.12, glide: 0.022, scoop: 0.4, vib: [4.9, 0.15, 0.26], cut: 3400, track: 0.6, env: 700, q: 0.6, breath: 0.13, dip: 0.3, hp: 220, trem: 0.16 },
  /** Harmon-muted trumpet: narrow nasal formants, warm low cut. */
  trumpet: { osc: [['saw', 0.8, 0], ['pulse25', 0.25, 0]], att: 0.03, dec: 0.25, sus: 0.78, rel: 0.07, glide: 0.014, scoop: 0.9, vib: [5.4, 0.2, 0.24], cut: 2000, track: 0.5, env: 1800, q: 0.8, formants: [[1250, 2.2, 6], [2450, 2.4, 5], [520, 1.2, -2]], breath: 0.03, dip: 0.45, hp: 260, drive: 1.2 },
  /** Lonely tenor-like reed. */
  sax: { osc: [['reed', 0.8, 0], ['saw', 0.3, 0]], att: 0.05, dec: 0.4, sus: 0.8, rel: 0.13, glide: 0.028, scoop: 1.1, vib: [4.7, 0.24, 0.34], cut: 1400, track: 0.65, env: 1800, q: 0.75, formants: [[620, 1.6, 3], [1420, 2, 4], [2600, 2, 3]], breath: 0.09, dip: 0.32, hp: 170, drive: 1.35, trem: 0.1 },
  /** Inner voice: a warm cello-meets-clarinet line that sits under the melody. */
  cello: { osc: [['saw', 0.5, 0.04], ['saw', 0.4, -0.05], ['tri', 0.4, 0]], att: 0.13, dec: 0.8, sus: 0.85, rel: 0.25, glide: 0.04, scoop: 0.2, vib: [4.9, 0.12, 0.4], cut: 900, track: 0.4, env: 700, q: 0.7, dip: 0.12, hp: 150 },
  /** City-pop lead: bright, but rounded off. */
  neon: { osc: [['saw', 0.42, 0], ['pulse25', 0.26, 0], ['saw', 0.18, 0.1], ['square', 0.18, -12]], att: 0.008, dec: 0.3, sus: 0.72, rel: 0.09, glide: 0.014, scoop: 0.5, vib: [5.6, 0.15, 0.2], cut: 1900, track: 0.6, env: 1700, q: 0.85, dip: 0.5, hp: 200, drive: 1.2 },
} satisfies Record<string, LeadVoice>;

/** Plays one legato phrase as a single continuous voice: glide, scoops, delayed vibrato, breath, formants. */
export function phrase(notes: PhraseNote[], v: LeadVoice, r: Rng): Float32Array {
  const last = notes[notes.length - 1]!;
  const t0 = notes[0]!.t;
  const total = last.t + last.dur - t0;
  const n = Math.round((total + v.rel * 5) * SR);
  const y = new Float32Array(n);
  // Unison and octave layers are phase-locked, otherwise they cancel by luck and notes come out uneven.
  const nb = v.osc.map(([, , st]) => (st % 12 === 0 ? 0 : r()));
  const avg = mtof(Math.max(...notes.map((x) => x.midi)) + 1);
  const tabs = v.osc.map(([s, , st]) => table(s, avg * 2 ** (st / 12)));
  const mult = v.osc.map(([, , st]) => 2 ** (st / 12));
  const f1 = new Svf(), f2 = new Svf(), br = new Svf();
  const gl = 1 - Math.exp(-1 / (v.glide * SR));
  let k = 0;
  let pitch = notes[0]!.midi - v.scoop;
  let amp = 0, lvl = 0, vibPh = 0, bright = 0;
  const attK = 1 - Math.exp(-1 / (v.att * 0.45 * SR));
  const decK = 1 - Math.exp(-1 / (v.dec * SR));
  const relK = 1 - Math.exp(-1 / (v.rel * SR));
  const scoopK = 1 - Math.exp(-1 / (Math.max(0.02, v.glide * 1.3) * SR));
  const drift = r() * TAU;
  let stage = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR + t0;
    while (k + 1 < notes.length && t >= notes[k + 1]!.t) {
      const grace = notes[k]!.dur < 0.1;
      k++;
      stage = 0;
      if (!grace) amp *= 1 - (v.dip ?? 0.3);
    }
    const note = notes[k]!;
    const tn = t - note.t;
    const onNow = t < last.t + last.dur;
    pitch += (note.midi - pitch) * (k === 0 ? scoopK : gl);
    vibPh += v.vib[0] / SR;
    const vd = clamp((tn - v.vib[2]) / 0.3, 0, 1) * v.vib[1];
    const vb = Math.sin(TAU * vibPh);
    const peak = 0.4 + 0.6 * note.vel;
    if (!onNow) { amp += (0 - amp) * relK; bright += (0 - bright) * relK; }
    else if (stage === 0) {
      amp += (peak * 1.06 - amp) * attK;
      bright += (1 - bright) * attK;
      if (amp >= peak) stage = 1;
    } else {
      amp += (peak * v.sus - amp) * decK;
      bright += (0.45 - bright) * decK;
    }
    lvl = amp * (1 - (v.trem ?? 0) * vd * (0.5 - 0.5 * vb) * 4);
    const f = mtof(pitch + vb * vd + 0.02 * Math.sin(drift + t * 2.3));
    let x = 0;
    for (let o = 0; o < nb.length; o++) {
      let p = nb[o]! + (f * mult[o]!) / SR;
      if (p >= 1) p -= 1;
      nb[o] = p;
      x += v.osc[o]![1] * osc(tabs[o]!, p);
    }
    if ((i & 15) === 0) {
      const fc = v.cut * (f / 440) ** v.track + v.env * bright * (0.3 + 0.7 * note.vel);
      f1.set(fc, 0.6);
      f2.set(fc, v.q);
      br.set(clamp(f * 2.2, 700, 3400), 1.1);
    }
    if (v.breath) {
      br.run(r() * 2 - 1);
      x += v.breath * br.band * (1 + 2.5 * Math.exp(-tn / 0.03));
    }
    y[i] = f2.run(f1.run(x)) * lvl * 0.55;
  }
  if (v.drive) for (let i = 0; i < n; i++) y[i] = Math.tanh(y[i]! * v.drive * 1.6) / (v.drive * 1.6);
  const st: Eq[] = (v.formants ?? []).map(([f, q, g]): Eq => ['peak', f, g, q]);
  st.push(['hp', v.hp ?? 180], ['lp', 6200, 0.6]);
  return eq1(y, st, false);
}

/* ───────────────────────── drums ───────────────────────── */

export function kick(r: Rng, o: { f0?: number; f1?: number; sweep?: number; dec?: number; click?: number; drive?: number } = {}): Float32Array {
  const dec = o.dec ?? 0.24;
  const n = Math.round((dec * 5 + 0.02) * SR);
  const y = new Float32Array(n);
  const f0 = o.f0 ?? 50, f1 = o.f1 ?? 170, sw = o.sweep ?? 0.028, dr = o.drive ?? 1.6;
  let p = 0, z = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    p += (f0 + (f1 - f0) * Math.exp(-t / sw)) / SR;
    const a = Math.min(1, i / 40) * Math.exp(-t / dec) * Math.min(1, (n - i) / 400);
    const w = r() * 2 - 1;
    z += (w - z) * 0.3;
    y[i] = Math.tanh(dr * (Math.sin(TAU * p) * a + (o.click ?? 0.25) * z * Math.exp(-t / 0.0035))) / Math.tanh(dr);
  }
  return y;
}

export function snare(r: Rng, o: { tone?: number; dec?: number; noise?: number; body?: number; hp?: number; lp?: number; snap?: number } = {}): Float32Array {
  const dec = o.dec ?? 0.13;
  const n = Math.round((dec * 6 + 0.03) * SR);
  const y = new Float32Array(n);
  const hp = new Svf().set(o.hp ?? 900, 0.7), lp = new Svf().set(o.lp ?? 6800, 0.7);
  const f = o.tone ?? 185;
  let p = 0, q = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const pe = 1 + 0.5 * Math.exp(-t / 0.012);
    p += (f * pe) / SR; q += (f * 1.78 * pe) / SR;
    hp.run(r() * 2 - 1);
    const ns = lp.run(hp.high) * (Math.exp(-t / dec) * 0.75 + (o.snap ?? 0.5) * Math.exp(-t / 0.012));
    const tn = (Math.sin(TAU * p) + 0.5 * Math.sin(TAU * q)) * Math.exp(-t / (dec * 0.55));
    y[i] = ((o.noise ?? 0.6) * ns + (o.body ?? 0.5) * tn) * Math.min(1, i / 25) * Math.min(1, (n - i) / 300);
  }
  return y;
}

/** Brush tap: papery, with a soft front. */
export const brush = (r: Rng, dec = 0.1): Float32Array => {
  const n = Math.round((dec * 6 + 0.03) * SR);
  const y = new Float32Array(n);
  const hp = new Svf().set(850, 0.7), lp = new Svf().set(5600, 0.6);
  let p = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    hp.run(r() * 2 - 1);
    const e = (1 - Math.exp(-t / 0.004)) * (0.7 * Math.exp(-t / dec) + 0.5 * Math.exp(-t / 0.02));
    p += (205 * (1 + 0.3 * Math.exp(-t / 0.01))) / SR;
    y[i] = lp.run(hp.high) * e * 0.75 + 0.3 * Math.sin(TAU * p) * Math.exp(-t / 0.05) * (1 - Math.exp(-t / 0.002));
  }
  return y;
};

/** Brush swirl: one long soft stir of the snare head. */
export function swish(r: Rng, len: number, f = 3200): Float32Array {
  const n = Math.round(len * SR);
  const y = new Float32Array(n);
  const s = new Svf();
  for (let i = 0; i < n; i++) {
    const u = i / n;
    if ((i & 31) === 0) s.set(f * (0.75 + 0.5 * Math.sin(Math.PI * u)), 0.8);
    s.run(r() * 2 - 1);
    y[i] = s.band * Math.sin(Math.PI * u) ** 1.6 * 0.5;
  }
  return y;
}

const METAL = [205.3, 304.4, 369.6, 522.7, 540, 800];

/** Cymbal family from a cluster of detuned squares plus noise. */
export function metal(r: Rng, o: { dec: number; hp: number; lp?: number; tune?: number; noise?: number; att?: number; ping?: number }): Float32Array {
  const n = Math.round((o.dec * 5 + 0.02) * SR);
  const y = new Float32Array(n);
  const tune = (o.tune ?? 1.9) * (0.97 + 0.06 * r());
  // Every strike detunes its cluster a little, so repeated hits wash instead of whistling at one pitch.
  const fs = METAL.map((f) => f * tune * (0.96 + 0.08 * r()));
  const tb = fs.map((f) => table('square', f));
  const ph = fs.map(() => r());
  const hp = new Svf().set(o.hp, 0.8), hp2 = new Svf().set(o.hp * 0.8, 0.7), lp = new Svf().set(o.lp ?? 10500, 0.6), pg = new Svf().set(3300 * (tune / 1.9), 2.2);
  const att = Math.max(4, (o.att ?? 0.0006) * SR);
  const nz = o.noise ?? 0.5;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let x = 0;
    for (let k = 0; k < 6; k++) {
      let p = ph[k]! + fs[k]! / SR;
      if (p >= 1) p -= 1;
      ph[k] = p;
      x += osc(tb[k]!, p);
    }
    x = (x / 6) * (1 - nz * 0.5) + nz * (r() * 2 - 1);
    hp.run(x);
    hp2.run(hp.high);
    let s = lp.run(hp2.high);
    if (o.ping) { pg.run(x); s += o.ping * pg.band * Math.exp(-t / 0.09); }
    y[i] = s * Math.min(1, i / att) * (0.75 * Math.exp(-t / o.dec) + 0.35 * Math.exp(-t / 0.012)) * Math.min(1, (n - i) / 300);
  }
  return y;
}

export const hat = (r: Rng, dec = 0.035, hp = 6200): Float32Array => metal(r, { dec, hp, lp: 10000 });
export const ride = (r: Rng, dec = 0.55): Float32Array => metal(r, { dec, hp: 4200, lp: 8200, tune: 2.35, noise: 0.6, ping: 0.45 });

export function shaker(r: Rng, len = 0.07, f = 6200): Float32Array {
  const n = Math.round((len + 0.05) * SR);
  const y = new Float32Array(n);
  const b = new Svf().set(f, 1.1);
  for (let i = 0; i < n; i++) {
    const u = i / (len * SR);
    b.run(r() * 2 - 1);
    y[i] = b.band * (u < 0.35 ? (u / 0.35) ** 2 : Math.exp(-(u - 0.35) * 4.2)) * Math.min(1, (n - i) / 200);
  }
  return y;
}

export function rim(r: Rng, f = 1650): Float32Array {
  const n = Math.round(0.11 * SR);
  const y = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    y[i] = (0.75 * Math.sin(TAU * f * t) * Math.exp(-t / 0.011) + 0.6 * Math.sin(TAU * f * 0.31 * t) * Math.exp(-t / 0.018) + 0.3 * (r() * 2 - 1) * Math.exp(-t / 0.0015)) * Math.min(1, i / 8);
  }
  return y;
}

export function clap(r: Rng, o: { dec?: number; f?: number } = {}): Float32Array {
  const dec = o.dec ?? 0.11;
  const n = Math.round((dec * 5 + 0.05) * SR);
  const y = new Float32Array(n);
  const b = new Svf().set(o.f ?? 1250, 1.3), h = new Svf().set(700, 0.7), l = new Svf().set(6200, 0.7);
  const at = [0, 0.0095, 0.019, 0.0285];
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let e = 0;
    for (let k = 0; k < 4; k++) if (t >= at[k]!) e += (k === 3 ? 0.9 : 0.75) * Math.exp(-(t - at[k]!) / (k === 3 ? dec : 0.0035));
    b.run(r() * 2 - 1);
    h.run(b.band * 1.6 + 0.25 * (r() * 2 - 1));
    y[i] = l.run(h.high) * e * Math.min(1, (n - i) / 300);
  }
  return y;
}

export function tom(f: number, r: Rng, dec = 0.2, slap = 0.15): Float32Array {
  const n = Math.round(dec * 6 * SR);
  const y = new Float32Array(n);
  let p = 0, z = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    p += (f * (1 + 0.45 * Math.exp(-t / 0.03))) / SR;
    const w = r() * 2 - 1;
    z += (w - z) * 0.35;
    y[i] = (Math.sin(TAU * p) + 0.18 * Math.sin(TAU * p * 2.32) * Math.exp(-t / 0.05)) * Math.exp(-t / dec) * Math.min(1, i / 40) * Math.min(1, (n - i) / 300) * 0.85 + slap * z * Math.exp(-t / 0.006);
  }
  return y;
}

/* ───────────────────────── helpers for one-shots ───────────────────────── */

export const seconds = (n: number): number => Math.round(n * SR);

/** Peak of a buffer. */
export function peak(x: Float32Array): number {
  let m = 0;
  for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]!); if (a > m) m = a; }
  return m;
}

/** Approximate true peak with 4x cubic oversampling. */
export function truePeak(x: Float32Array): number {
  let m = 0;
  for (let i = 1; i < x.length - 2; i++) {
    const a = x[i - 1]!, b = x[i]!, c = x[i + 1]!, d = x[i + 2]!;
    const ab = Math.abs(b);
    if (ab > m) m = ab;
    if (ab > m * 0.6 || Math.abs(c) > m * 0.6) {
      for (const f of [0.25, 0.5, 0.75]) {
        const y = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
        const v = Math.abs(y);
        if (v > m) m = v;
      }
    }
  }
  return m;
}

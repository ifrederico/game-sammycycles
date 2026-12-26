/** What `listen.ts` hears with: loudness as broadcasters measure it, spectra in thirds of an octave, the small speaker of a phone, and whether a noise can be told from the music under it. */
import { execFileSync, spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

export const RATE = 48000;
const dB = (e: number): number => 10 * Math.log10(Math.max(1e-14, e));

/** Middle frequencies of thirds of an octave, 50 Hz to 12.5 kHz. */
export const THIRDS: readonly number[] = Array.from({ length: 25 }, (_, i) => 1000 * 2 ** ((i - 13) / 3));
/** From here on a phone can play it. */
const PHONE = 9;

// ------------------------------------------------------------------ files

/** 16 bits, unless there is reason to keep what is over full scale. */
export const writeWav = (file: string, l: Float32Array, r: Float32Array, from = 0, to = l.length, fade = 0): void => {
  const n = to - from;
  const out = Buffer.alloc(44 + n * 4);
  out.write('RIFF', 0); out.writeUInt32LE(36 + n * 4, 4); out.write('WAVEfmt ', 8);
  out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(RATE, 24);
  out.writeUInt32LE(RATE * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(n * 4, 40);
  const edge = Math.max(1, Math.round(fade * RATE));
  for (let i = 0; i < n; i++) {
    const g = fade ? Math.min(1, i / edge, (n - 1 - i) / edge) : 1;
    for (const [c, x] of [l, r].entries()) out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[from + i]! * g * 32767))), 44 + i * 4 + c * 2);
  }
  writeFileSync(file, out);
};

/** Any sound file as one channel. */
export const decode = (file: string): Float32Array => {
  const b = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};

// ------------------------------------------------------------------ loudness

export interface Loudness {
  /** LUFS over all of it, the range between soft and loud passages in LU, and the highest true peak in dB. */
  whole: number;
  range: number;
  peak: number;
  /** Ten times a second: over 0.4 seconds, and over three. */
  blink: number[];
  short: number[];
}

/** EBU R 128, by ffmpeg. `through`: filters in front of it. */
export const loudness = (l: Float32Array, r: Float32Array, through = ''): Loudness => {
  const both = new Float32Array(l.length * 2);
  for (let i = 0; i < l.length; i++) { both[i * 2] = l[i]!; both[i * 2 + 1] = r[i]!; }
  const run = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', '-', '-af', `${through}${through ? ',' : ''}ebur128=peak=true:framelog=info`, '-f', 'null', '-'],
    { input: Buffer.from(both.buffer), maxBuffer: 1 << 28 });
  const log = run.stderr.toString();
  const end = log.slice(log.lastIndexOf('Summary:'));
  const num = (k: string): number => Number(new RegExp(`${k}:\\s+(-?[\\d.]+|-inf)`).exec(end)?.[1] ?? NaN);
  const blink: number[] = [], short: number[] = [];
  for (const m of log.matchAll(/ M:\s*(-?[\d.]+|-inf|nan)\s+S:\s*(-?[\d.]+|-inf|nan)/g)) {
    blink.push(Math.max(-70, Number(m[1]) || -70));
    short.push(Math.max(-70, Number(m[2]) || -70));
  }
  return { whole: num('I'), range: num('LRA'), peak: num('Peak'), blink, short };
};

/** The small speaker of a phone: one channel, hardly anything below 250 Hz, a bump in the middle, no air, and a chip that keeps it from rattling. */
export const SPEAKER = 'pan=mono|c0=0.5*c0+0.5*c1,highpass=f=270:p=2,highpass=f=270:p=2,equalizer=f=2600:t=o:w=1.6:g=3,lowpass=f=11000:p=2,acompressor=threshold=-20dB:ratio=2:attack=8:release=180:makeup=1.6';

// ------------------------------------------------------------------ spectra

const twiddles = new Map<number, readonly [Float64Array, Float64Array]>();
/** In place, for lengths that are powers of two. */
const fft = (re: Float64Array, im: Float64Array): void => {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j]!, re[i]!]; [im[i], im[j]] = [im[j]!, im[i]!]; }
  }
  let t = twiddles.get(n);
  if (!t) {
    t = [Float64Array.from({ length: n / 2 }, (_, k) => Math.cos((-2 * Math.PI * k) / n)), Float64Array.from({ length: n / 2 }, (_, k) => Math.sin((-2 * Math.PI * k) / n))];
    twiddles.set(n, t);
  }
  for (let len = 2; len <= n; len <<= 1) {
    const step = n / len, half = len >> 1;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < half; k++) {
        const c = t[0][k * step]!, s = t[1][k * step]!, a = i + k, b = a + half;
        const x = re[b]! * c - im[b]! * s, y = re[b]! * s + im[b]! * c;
        re[b] = re[a]! - x; im[b] = im[a]! - y;
        re[a]! += x; im[a]! += y;
      }
    }
  }
};

/** Energy in each third of an octave of `n` samples from `at` on (a power of two). `cut`: a gentle filter that takes off the highs from there. */
export const thirds = (x: Float32Array, at: number, n: number, cut = Infinity): Float64Array => {
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = (x[at + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / n));
  fft(re, im);
  const out = new Float64Array(THIRDS.length);
  const hz = RATE / n;
  for (let k = 1; k < n / 2; k++) {
    const f = k * hz;
    const b = Math.round(3 * Math.log2(f / 1000)) + 13;
    if (b < 0 || b >= out.length) continue;
    // 2 for the mirrored half, 8/3 for the window.
    out[b]! += ((re[k]! ** 2 + im[k]! ** 2) * 2 * 8) / 3 / n / n / (1 + (f / cut) ** 4);
  }
  return out;
};

/** How much more the ear, or rather the meter, makes of each band: lows count little, and from 2 kHz on it is 4 dB more. */
const EAR = THIRDS.map((f) => 10 ** ((4 / (1 + (1500 / f) ** 3) - 10 * Math.log10(1 + (55 / f) ** 4)) / 10));

// ------------------------------------------------------------------ one noise against the music

export interface Noise {
  name: string;
  file: string;
  at: number;
  rate: number;
  gain: number;
  skip: number;
  /** -1 left to 1 right, if it comes from somewhere. */
  side: number | null;
  /** Hz from which on it is dulled by the distance. */
  cut: number;
  /** Which way it takes. What the band itself plays does not have to stand out. */
  way: 'effects' | 'music' | 'street';
}

export interface Heard {
  noise: Noise;
  /** dB over the music in the octave it lives in, with headphones and on a phone. */
  over: number;
  phone: number;
  /** The same for all of it, as the ear weighs it. */
  all: number;
  /** Hz: where it lives. */
  hz: number;
  /** What it looks like: 14 bands by 10 moments, dB. */
  print: Float64Array;
}

const files = new Map<string, Float32Array>();
/** The noise by itself, as it is played: bent, and without what is skipped. */
const alone = (s: Noise, folder: string): Float32Array => {
  let x = files.get(s.file);
  if (!x) files.set(s.file, (x = decode(`${folder}/${s.file}`)));
  const n = Math.min(RATE * 4, Math.floor((x.length - s.skip * RATE) / s.rate));
  const out = new Float32Array(Math.max(1024, n));
  for (let i = 0; i < n - 1; i++) {
    const p = s.skip * RATE + i * s.rate, k = Math.floor(p);
    out[i] = ((x[k] ?? 0) + ((x[k + 1] ?? 0) - (x[k] ?? 0)) * (p - k)) * s.gain;
  }
  return out;
};

/** `back`: everything the noise has to be heard over, left and right. */
export const hear = (noise: Noise, folder: string, back: readonly [Float32Array, Float32Array]): Heard => {
  const x = alone(noise, folder);
  // Its loudest moment, no longer than it needs: a click is over before the ear has added up the music around it.
  const step = 240;
  const e: number[] = [];
  for (let i = 0; i + step <= x.length; i += step) { let s = 0; for (let k = 0; k < step; k++) s += x[i + k]! ** 2; e.push(s); }
  const top = Math.max(...e);
  const loud = e.filter((v) => v > top * 0.1).length * step;
  const n = loud <= 1200 ? 1024 : loud <= 2600 ? 2048 : loud <= 5400 ? 4096 : 8192;
  let best = 0, at = 0;
  for (let i = 0; i < e.length; i++) { let s = 0; for (let k = 0; k < n / step; k++) s += e[i + k] ?? 0; if (s > best * 1.0001) { best = s; at = i * step; } }
  const where = Math.round(noise.at * RATE) + at;
  const own = thirds(x, at, n, noise.cut);
  const l = thirds(back[0], where, n), r = thirds(back[1], where, n);
  const mid = new Float32Array(n);
  for (let i = 0; i < n; i++) mid[i] = ((back[0][where + i] ?? 0) + (back[1][where + i] ?? 0)) / 2;
  const m = thirds(mid, 0, n);
  // From the middle it is in both channels. From a place it is shared between them, and a phone adds up what is left and right.
  const both = noise.side === null ? 2 : 1;
  const angle = (((noise.side ?? 0) + 1) * Math.PI) / 4;
  const small = noise.side === null ? 1 : ((Math.cos(angle) + Math.sin(angle)) / 2) ** 2;
  const octave = (b: ArrayLike<number>, k: number): number => b[k - 1]! + b[k]! + b[k + 1]!;
  const home = (from: number): number => {
    let k = from, most = 0;
    for (let i = from; i < THIRDS.length - 1; i++) { const v = own[i - 1]! * EAR[i - 1]! + own[i]! * EAR[i]! + own[i + 1]! * EAR[i + 1]!; if (v > most) { most = v; k = i; } }
    return k;
  };
  const h = home(1), p = home(PHONE + 1);
  let mine = 0, theirs = 0;
  for (let i = 0; i < THIRDS.length; i++) { mine += own[i]! * EAR[i]! * both; theirs += (l[i]! + r[i]!) * EAR[i]!; }
  const print = new Float64Array(140);
  for (let t = 0; t < 10; t++) {
    const b = thirds(x, t * 1440, 2048);
    for (let i = 0; i < 14; i++) print[t * 14 + i] = dB(b[7 + i]! + (i === 13 ? b[21]! + b[22]! : 0));
  }
  return {
    noise, print, hz: Math.round(THIRDS[h]!), all: dB(mine) - dB(theirs), over: dB(octave(own, h) * both) - dB(octave(l, h) + octave(r, h)), phone: dB(octave(own, p) * small) - dB(octave(m, p)),
  };
};

/** dB by which two noises differ, on average over what can be heard of them. Below one they are the same noise. */
export const differ = (a: Float64Array, b: Float64Array): number => {
  const top = Math.max(...a, ...b) - 36;
  let sum = 0, n = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i]! < top && b[i]! < top) continue;
    sum += Math.abs(Math.max(a[i]!, top) - Math.max(b[i]!, top));
    n++;
  }
  return n ? sum / n : 0;
};

// ------------------------------------------------------------------ left and right

/** How wide it is (sides against the middle, dB), how much of it one speaker loses (dB), and how much of the lows is not in the middle (dB). */
export const width = (l: Float32Array, r: Float32Array): { sides: number; lost: number; lows: number } => {
  let m = 0, s = 0, e = 0, ml = 0, sl = 0, a = 0, b = 0;
  const k = 1 - Math.exp((-2 * Math.PI * 140) / RATE);
  for (let i = 0; i < l.length; i++) {
    const mid = (l[i]! + r[i]!) / 2, side = (l[i]! - r[i]!) / 2;
    m += mid * mid; s += side * side; e += (l[i]! ** 2 + r[i]! ** 2) / 2;
    a += (mid - a) * k; b += (side - b) * k;
    ml += a * a; sl += b * b;
  }
  return { sides: dB(s / l.length) - dB(m / l.length), lost: dB(m / l.length) - dB(e / l.length), lows: dB(sl / l.length) - dB(ml / l.length) };
};

export const quantile = (x: readonly number[], q: number): number => {
  const s = [...x].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))]! : NaN;
};

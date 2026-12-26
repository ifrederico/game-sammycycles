/** Seamless ambience beds, rendered circularly. Mono, quiet, with nothing distinctive enough to notice repeating. */
import { SR, TAU, db, eq1, level, lufs, mono, mtof, noiseLoop, place, reverb, rng, stereo, Svf, table, osc, loopGrid } from './synth.ts';
import type { Rng, St } from './synth.ts';

export type AmbienceName = 'city' | 'park' | 'river' | 'rain' | 'wind' | 'crowd' | 'surf';
/** Loop lengths in seconds, on the loop grid and different from the songs' so layers never line up the same way twice. */
export const AMBIENCES: Record<AmbienceName, number> = { city: 19.2, park: 17.92, river: 16.64, rain: 14.08, wind: 15.36, crowd: 17.92, surf: 20.48 };
const LOUD: Record<AmbienceName, number> = { city: -29, park: -31, river: -30, rain: -28, wind: -26, crowd: -30, surf: -28 };

/** Slow loop-periodic swell around 1. */
function swell(n: number, r: Rng, depth: number, rates = [2, 3, 5, 7]): Float32Array {
  const ph = rates.map(() => r() * TAU);
  const y = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = 0; k < rates.length; k++) s += Math.sin((TAU * rates[k]! * i) / n + ph[k]!) / rates.length;
    y[i] = 1 + depth * s * 1.6;
  }
  return y;
}

function layer(out: Float32Array, src: Float32Array, gain: number, mod?: Float32Array): void {
  for (let i = 0; i < out.length; i++) out[i]! += src[i]! * gain * (mod ? mod[i]! : 1);
}

/** Adds a feature layer at a loudness relative to the bed beneath it (LU), so it is audible yet never stands out. */
function under(out: Float32Array, src: Float32Array, rel: number): void {
  layer(out, src, db(lufs(mono(out)) + rel - lufs(mono(src))));
}

const wet = (b: St, decay: number, damp: number): Float32Array => {
  const w = reverb(b, { decay, size: 1.3, damp, hp: 200 });
  return w.l.map((v, i) => (v + w.r[i]!) / 2);
};

function city(n: number, r: Rng): Float32Array {
  const y = new Float32Array(n);
  layer(y, noiseLoop(n, 'city1', [['lp', 260, 0.6], ['lp', 420, 0.6], ['hp', 45]]), 5.5, swell(n, r, 0.28));
  layer(y, noiseLoop(n, 'city2', [['bp', 620, 0.6], ['lp', 1300]]), 0.75, swell(n, r, 0.4, [3, 4, 7, 11]));
  layer(y, noiseLoop(n, 'city3', [['hp', 1500], ['lp', 3600, 0.6]]), 0.16, swell(n, r, 0.5, [2, 5, 9]));
  // Distant horns: soft two-note blurs drowned in the street.
  const far = stereo(n);
  for (let k = 0; k < 9; k++) {
    const m = [57, 60, 62, 64, 65, 67][Math.floor(r() * 6)]!;
    const len = Math.round((0.16 + r() * 0.5) * SR);
    const x = new Float32Array(len);
    for (const [d, a] of [[0, 1], [4 + (r() < 0.5 ? 0 : 1), 0.7]] as const) {
      const f = mtof(m + d), t = table('reed', f);
      let p = r();
      for (let i = 0; i < len; i++) { p += f / SR; if (p >= 1) p -= 1; x[i]! += a * osc(t, p) * Math.sin((Math.PI * i) / len) ** 0.6; }
    }
    place(far, x, r() * n, 0.16 + 0.08 * r());
  }
  under(y, eq1(wet(far, 3.2, 1100), [['lp', 1100, 0.6], ['hp', 220]]), -11);
  return y;
}

function park(n: number, r: Rng): Float32Array {
  const y = new Float32Array(n);
  layer(y, noiseLoop(n, 'leaf1', [['hp', 1400], ['lp', 5200, 0.5]]), 0.32, swell(n, r, 0.5, [2, 3, 5, 8, 13]));
  layer(y, noiseLoop(n, 'leaf2', [['bp', 900, 0.5], ['lp', 1800]]), 0.35, swell(n, r, 0.45, [3, 4, 7]));
  layer(y, noiseLoop(n, 'leaf3', [['lp', 240, 0.6], ['hp', 70]]), 0.9, swell(n, r, 0.3));
  const b = stereo(n);
  // Three species, many quiet calls: whistles, trills and chips.
  for (let k = 0; k < 44; k++) {
    const kind = Math.floor(r() * 3);
    const f0 = [2300, 3100, 2700][kind]! * (0.9 + 0.25 * r());
    const syl = kind === 0 ? 2 + Math.floor(r() * 2) : kind === 1 ? 6 + Math.floor(r() * 6) : 1 + Math.floor(r() * 3);
    const gap = kind === 0 ? 0.17 : kind === 1 ? 0.052 : 0.13;
    const t0 = ((k + 0.9 * r()) / 44) * n;
    const amp = 0.17 + 0.16 * r();
    for (let s = 0; s < syl; s++) {
      const len = Math.round((kind === 0 ? 0.13 : kind === 1 ? 0.034 : 0.05) * SR);
      const x = new Float32Array(len);
      let p = 0;
      const up = kind === 0 ? (s % 2 ? -0.16 : 0.1) : kind === 1 ? -0.2 : 0.25;
      const base = f0 * (kind === 0 ? 1 - 0.13 * s : 1 + 0.02 * s);
      for (let i = 0; i < len; i++) {
        const u = i / len;
        p += (base * (1 + up * (u - 0.5)) * (1 + 0.012 * Math.sin(TAU * 38 * (i / SR)))) / SR;
        x[i] = Math.sin(TAU * p) * Math.sin(Math.PI * u) ** 1.3;
      }
      place(b, x, t0 + s * gap * (0.95 + 0.1 * r()) * SR, amp * (1 - 0.05 * s));
    }
  }
  const w = wet(b, 1.9, 4200);
  under(y, b.l.map((v, i) => v * 0.45 + w[i]! * 1.6), -6.5);
  return y;
}

function river(n: number, r: Rng): Float32Array {
  const y = new Float32Array(n);
  layer(y, noiseLoop(n, 'riv1', [['lp', 480, 0.6], ['hp', 70], ['lp', 900]]), 1.6, swell(n, r, 0.35));
  // Lapping: overlapping soft waves against the piles.
  const w = stereo(n);
  for (let k = 0; k < 34; k++) {
    const len = Math.round((0.5 + r() * 0.9) * SR);
    const x = new Float32Array(len);
    const f = new Svf();
    const f0 = 420 + 700 * r();
    for (let i = 0; i < len; i++) {
      const u = i / len;
      if ((i & 31) === 0) f.set(f0 * (0.7 + 0.8 * Math.sin(Math.PI * u)), 0.9);
      f.run(r() * 2 - 1);
      x[i] = f.band * Math.sin(Math.PI * Math.sqrt(u)) ** 2;
    }
    place(w, x, r() * n, 0.25 + 0.5 * r());
  }
  for (let k = 0; k < 90; k++) {
    const len = Math.round((0.03 + 0.05 * r()) * SR);
    const x = new Float32Array(len);
    const f0 = 260 + 620 * r();
    let p = 0;
    for (let i = 0; i < len; i++) { const u = i / len; p += (f0 * (1 + 0.6 * u * u)) / SR; x[i] = Math.sin(TAU * p) * Math.sin(Math.PI * u) ** 1.5; }
    place(w, x, r() * n, 0.05 + 0.12 * r());
  }
  layer(y, w.l, 0.42);
  layer(y, wet(w, 1.6, 2400), 0.14);
  // The bridge itself: a barely-there steel hum with slow, loop-periodic beating.
  for (const [hz, a] of [[73, 0.05], [73.6, 0.04], [110, 0.026], [110.5, 0.02], [146, 0.01]] as const) {
    const c = Math.round((hz * n) / SR);
    for (let i = 0; i < n; i++) y[i]! += a * Math.sin((TAU * ((c * i) % n)) / n);
  }
  return y;
}

function rain(n: number, r: Rng): Float32Array {
  const y = new Float32Array(n);
  layer(y, noiseLoop(n, 'rain1', [['hp', 900], ['lp', 6800, 0.5], ['peak', 2600, 2, 0.6]]), 0.42, swell(n, r, 0.1));
  layer(y, noiseLoop(n, 'rain2', [['lp', 520, 0.6], ['hp', 110]]), 0.7, swell(n, r, 0.12, [3, 5]));
  const d = stereo(n);
  for (let k = 0; k < 14 * 260; k++) {
    const len = 90 + Math.floor(r() * 260);
    const x = new Float32Array(len);
    const f = 900 + 3800 * r() ** 1.4;
    for (let i = 0; i < len; i++) x[i] = Math.exp((-7 * i) / len) * Math.sin((TAU * f * (1 + 0.15 * (i / len)) * i) / SR) * Math.min(1, i / 6);
    place(d, x, r() * n, 0.03 + 0.5 * r() ** 7);
  }
  layer(y, d.l, 0.5);
  return eq1(y, [['lp', 8000, 0.6]]);
}

function wind(n: number, r: Rng): Float32Array {
  // Rate and volume follow speed in the game, so this stays an even, tilted rush with no gusts of its own.
  const y = new Float32Array(n);
  layer(y, noiseLoop(n, 'wind1', [['hp', 140], ['lp', 620, 0.5], ['lp', 1500, 0.5]]), 2.2, swell(n, r, 0.07));
  layer(y, noiseLoop(n, 'wind2', [['bp', 950, 0.7]]), 0.42, swell(n, r, 0.1, [3, 4, 7]));
  layer(y, noiseLoop(n, 'wind3', [['hp', 1800], ['lp', 4200, 0.5]]), 0.13, swell(n, r, 0.1, [2, 5]));
  return y;
}

function crowd(n: number, r: Rng): Float32Array {
  const b = stereo(n);
  const vowels: [number, number][] = [[700, 1180], [420, 1950], [320, 820], [560, 1700], [620, 1050], [380, 2150], [500, 960]];
  for (let v = 0; v < 26; v++) {
    const base = v % 2 ? 105 + 45 * r() : 175 + 70 * r();
    const dist = 0.25 + 0.75 * r();
    let t = r() * 0.6 * SR;
    while (t < n) {
      const words = 2 + Math.floor(r() * 7);
      let pitch = base * (1.08 + 0.12 * r());
      for (let w = 0; w < words && t < n; w++) {
        const len = Math.round((0.09 + 0.13 * r()) * SR);
        const [f1, f2] = vowels[Math.floor(r() * vowels.length)]!;
        const a = new Svf().set(f1, 5), c = new Svf().set(f2, 6);
        const tb = table('saw', pitch * 1.2);
        const x = new Float32Array(len);
        let p = r();
        const bend = (r() - 0.55) * 0.18;
        for (let i = 0; i < len; i++) {
          const u = i / len;
          p += (pitch * (1 + bend * u)) / SR;
          if (p >= 1) p -= 1;
          const s = osc(tb, p) * 0.8 + (r() * 2 - 1) * 0.12;
          a.run(s); c.run(s);
          x[i] = (a.band * 0.9 + c.band * 0.42) * Math.sin(Math.PI * u) ** 0.8;
        }
        place(b, x, t, 0.3 * dist * (0.6 + 0.5 * r()));
        t += len + (0.01 + 0.05 * r()) * SR;
        pitch *= 0.965 + 0.05 * r();
      }
      t += (0.25 + 1.5 * r() ** 2) * SR;
    }
  }
  const y = new Float32Array(n);
  layer(y, eq1(b.l.slice(), [['lp', 2500, 0.6], ['hp', 160]]), 0.4);
  layer(y, wet(b, 2.2, 2600), 0.55);
  layer(y, noiseLoop(n, 'crowd', [['bp', 480, 0.6], ['lp', 1200]]), 0.14, swell(n, r, 0.25));
  return y;
}

/** Long rollers on a wide beach: each draws breath, breaks, and runs back through the sand. */
function surf(n: number, r: Rng): Float32Array {
  const y = new Float32Array(n);
  layer(y, noiseLoop(n, 'surf1', [['lp', 300, 0.6], ['hp', 55]]), 0.8, swell(n, r, 0.3));
  layer(y, noiseLoop(n, 'surf2', [['bp', 900, 0.5], ['lp', 2400]]), 0.07, swell(n, r, 0.3, [3, 5, 8]));
  const w = stereo(n);
  const band = (len: number, f: (u: number) => number, a: (u: number) => number, q: number, kind: 'band' | 'high'): Float32Array => {
    const x = new Float32Array(Math.round(len * SR));
    const s = new Svf();
    for (let i = 0; i < x.length; i++) {
      const u = i / x.length;
      if ((i & 31) === 0) s.set(f(u), q);
      s.run(r() * 2 - 1);
      x[i] = s[kind] * a(u);
    }
    return x;
  };
  const waves = [0, 0.27, 0.51, 0.78];
  waves.forEach((at, k) => {
    const big = [1, 0.62, 0.9, 0.7][k]!;
    const t = (at + 0.02 * r()) * n;
    place(w, band(5.2, (u) => 130 + 330 * u * u, (u) => (u < 0.72 ? (u / 0.72) ** 2.4 : ((1 - u) / 0.28) ** 1.4), 0.6, 'band'), t, 1.5 * big);
    place(w, band(3.4, (u) => 1250 - 700 * u, (u) => Math.min(1, u * 7) * (1 - u) ** 2.4, 0.5, 'band'), t + 3.5 * SR, 1.1 * big);
    place(w, band(5.4, (u) => 2300 + 1500 * u, (u) => Math.min(1, u * 5) * (1 - u) ** 2.2, 0.6, 'high'), t + 3.7 * SR, 0.42 * big);
  });
  layer(y, w.l, 0.62);
  layer(y, wet(w, 2.2, 2200), 0.12);
  return eq1(y, [['lp', 6500, 0.6]]);
}

const MAKE: Record<AmbienceName, (n: number, r: Rng) => Float32Array> = { city, park, river, rain, wind, crowd, surf };

export const ambienceSamples = (name: AmbienceName): number => loopGrid(AMBIENCES[name] * SR);

export function renderAmbience(name: AmbienceName): Float32Array {
  const n = ambienceSamples(name);
  const x = eq1(MAKE[name](n, rng(`amb/${name}`)), [['hp', 45]]);
  // Mono file: measured as the same signal on both speakers.
  return level(mono(x), LOUD[name]).l;
}

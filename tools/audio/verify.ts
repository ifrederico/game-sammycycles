/**
 * Measures what nobody can listen to: `node tools/audio/verify.ts [all|score|songs|seams|sfx|faults|safari|png] [filter]`.
 * Works on the decoded MP3s in public/audio, so it checks exactly what the game will play.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AMBIENCE, KITS, SFX, SFX_LOOPS, SONGS } from '../../src/systems/AudioManifest.ts';
import type { LoopAsset } from '../../src/systems/AudioManifest.ts';
import { OTHER } from './rideout-score.ts';
import { chordAt, chordInfo } from './score.ts';
import { SCORES } from './songs.ts';
import type { SongName } from './songs.ts';
import { SR, TAU, lufs, toDb, truePeak } from './synth.ts';

const pub = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public');
const tmp = join(tmpdir(), 'sammy-audio');
const f1 = (x: number, w = 6): string => x.toFixed(1).padStart(w);

function decode(file: string, ch: number): Float32Array[] {
  const src = file.startsWith('/') ? file : join(pub, file);
  const raw = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', src, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 28 });
  const n = Math.floor(raw.length / 8);
  const l = new Float32Array(n), r = new Float32Array(n);
  for (let i = 0; i < n; i++) { l[i] = raw.readFloatLE(i * 8); r[i] = raw.readFloatLE(i * 8 + 4); }
  // Averaged here because ffmpeg's own stereo to mono mix comes out 3 dB too loud.
  return ch === 1 ? [l.map((v, i) => (v + r[i]!) / 2)] : [l, r];
}

/** In-place radix-2 FFT. */
function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { const a = re[i]!; re[i] = re[j]!; re[j] = a; const b = im[i]!; im[i] = im[j]!; im[j] = b; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const w = -TAU / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
      const c = Math.cos(w * k), s = Math.sin(w * k);
      const a = i + k, b = a + len / 2;
      const xr = re[b]! * c - im[b]! * s, xi = re[b]! * s + im[b]! * c;
      re[b] = re[a]! - xr; im[b] = im[a]! - xi;
      re[a]! += xr; im[a]! += xi;
    }
  }
}

const EDGES = [20, 60, 120, 250, 500, 1000, 2000, 4000, 8000, 16000];

/** Average power per octave-ish band in dB relative to the total. */
function bands(x: Float32Array): number[] {
  const N = 8192;
  const pow = new Float64Array(N / 2);
  for (let s = 0; s + N <= x.length; s += N) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = x[s + i]! * (0.5 - 0.5 * Math.cos((TAU * i) / N));
    fft(re, im);
    for (let i = 0; i < N / 2; i++) pow[i]! += re[i]! ** 2 + im[i]! ** 2;
  }
  let tot = 0;
  const b = new Array<number>(EDGES.length - 1).fill(0);
  for (let i = 1; i < N / 2; i++) {
    const f = (i * SR) / N;
    tot += pow[i]!;
    for (let k = 0; k < b.length; k++) if (f >= EDGES[k]! && f < EDGES[k + 1]!) b[k]! += pow[i]!;
  }
  return b.map((v) => 10 * Math.log10(v / tot + 1e-12));
}

const rms = (x: Float32Array, a = 0, b = x.length): number => { let s = 0; for (let i = a; i < b; i++) s += x[i]! ** 2; return Math.sqrt(s / Math.max(1, b - a)); };

/** Compares the audio around loopStart and loopEnd: they must be the same moment of music. */
function seam(a: LoopAsset, ch: number): string {
  const xs = decode(a.file, ch);
  const s = Math.round(a.start * SR), L = Math.round(a.length * SR);
  const W = Math.round(0.02 * SR);
  let d = 0, p = 0, jump = 0, typ = 0, whole = 0;
  for (const x of xs) {
    for (let i = -W; i < W; i++) { d += (x[s + i]! - x[s + L + i]!) ** 2; p += x[s + i]! ** 2; }
    jump = Math.max(jump, Math.abs(x[s]! - x[s + L]!));
    for (let i = s; i < s + 2000; i++) typ = Math.max(typ, Math.abs(x[i + 1]! - x[i]!));
    whole = Math.max(whole, rms(x, s, s + L));
  }
  const n = 2 * W * ch;
  const rel = 10 * Math.log10(d / Math.max(1e-12, p));
  const abs = toDb(Math.sqrt(d / n) / whole);
  const ok = abs < -40 && s + L + W < xs[0]!.length;
  return `${ok ? 'ok ' : 'BAD'} ${a.file.padEnd(38)} L=${a.length.toFixed(4)}s  diff ${f1(rel)} dB (local) ${f1(abs)} dB (vs loop RMS)  step ${jump.toFixed(4)} vs typical max ${typ.toFixed(4)}`;
}

function songs(filter: string): void {
  console.log(`\nSONG          LUFS   TP    LRA |  bed   beat  lead | bands ${EDGES.slice(0, -1).map((e) => String(e).padStart(6)).join('')}`);
  for (const [name, s] of Object.entries(SONGS)) {
    if (!name.includes(filter)) continue;
    const st = (['bed', 'beat', 'lead'] as const).map((k) => decode(s.stems[k].file, 2));
    const a = Math.round(0.5 * SR), L = Math.round(s.stems.lead.length * SR);
    // What comes round more often than the lead is laid end to end.
    const cut = st.map((c, k) => {
      const once = Math.round(s.stems[(['bed', 'beat', 'lead'] as const)[k]!].length * SR);
      return c.map((x) => Float32Array.from({ length: L }, (_, i) => x[a + (i % once)]!));
    });
    const n = cut[0]![0]!.length;
    const sum = [new Float32Array(n), new Float32Array(n)];
    for (const c of cut) for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) sum[k]![i]! += c[k]![i] ?? 0;
    // Independent check by ffmpeg's EBU R128 meter.
    mkdirSync(tmp, { recursive: true });
    const raw = Buffer.alloc(n * 8);
    for (let i = 0; i < n; i++) { raw.writeFloatLE(sum[0]![i]!, i * 8); raw.writeFloatLE(sum[1]![i]!, i * 8 + 4); }
    const sumFile = join(tmp, `sum-${name}.f32`);
    writeFileSync(sumFile, raw);
    const r = spawnSync('ffmpeg', ['-hide_banner', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', sumFile, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).stderr;
    const tail = r.slice(r.lastIndexOf('Summary:'));
    const num = (re: RegExp): number => Number(re.exec(tail)?.[1] ?? NaN);
    const m = new Float32Array(n);
    for (let i = 0; i < n; i++) m[i] = (sum[0]![i]! + sum[1]![i]!) / 2;
    const parts = cut.map((c) => lufs({ l: c[0]!, r: c[1]! }));
    console.log(`${name.padEnd(13)}${f1(num(/I:\s+(-?[\d.]+)/), 5)} ${f1(num(/Peak:\s+(-?[\d.]+)/), 5)} ${f1(num(/LRA:\s+(-?[\d.]+)/), 5)} |${parts.map((p) => f1(p)).join('')} | sum   ${bands(m).map((b) => f1(b)).join('')}`);
    cut.forEach((c, k) => {
      const x = new Float32Array(n);
      let side = 0, mid = 0;
      for (let i = 0; i < n; i++) { x[i] = (c[0]![i]! + c[1]![i]!) / 2; mid += x[i]! ** 2; side += ((c[0]![i]! - c[1]![i]!) / 2) ** 2; }
      const dc = x.reduce((p, q) => p + q, 0) / n;
      const bars = Array.from({ length: 16 }, (_, b) => toDb(rms(x, Math.floor((b * n) / 16), Math.floor(((b + 1) * n) / 16))));
      console.log(`${''.padEnd(28)}${['bed ', 'beat', 'lead'][k]} dc ${dc.toExponential(0).padStart(6)} S/M ${f1(10 * Math.log10(side / mid), 5)} pk ${f1(toDb(Math.max(truePeak(c[0]!), truePeak(c[1]!))), 5)} ${bands(x).map((b) => f1(b)).join('')}`);
      console.log(`${''.padEnd(28)}     bars ${bars.map((b) => b.toFixed(0)).join(' ')}`);
    });
  }
}

/** Notes against chords: every strong beat should be a chord tone or a named tension, and nothing may rub the bass by a semitone. */
function score(filter: string): void {
  const nm = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  for (const [name, s] of [...Object.entries(SCORES), ...Object.entries(OTHER).map(([k, o]) => [`${k}, other`, o] as const)]) {
    if (!name.includes(filter)) continue;
    const issues: string[] = [];
    let strong = 0, tone = 0, tens = 0;
    for (const [part, ns] of [['lead', s.lead], ['counter', s.counter], ['inner', s.inner ?? []], ['lick', s.lick ?? []], ['riff', s.riff ?? []]] as const) for (const n of ns) {
      const c = chordAt(s, n.at), i = chordInfo(c.sym), pc = n.midi % 12;
      if (n.len < 1) continue; // grace note
      const isStrong = n.at % 4 === 0 || n.len >= 3;
      const b = s.bass.find((x) => n.at >= x.at && n.at < x.at + x.len);
      if (isStrong) {
        strong++;
        if (i.tones.includes(pc)) tone++;
        else if (i.tensions.includes(pc)) tens++;
        else issues.push(`bar ${Math.floor(n.at / 16) + 1} step ${n.at % 16} ${part} ${nm[pc]} over ${c.sym}`);
      }
      if (b && n.len >= 2 && b.len >= 2) {
        const iv = (n.midi - b.midi) % 12;
        if (iv === 1 && !/b9/.test(c.sym)) issues.push(`bar ${Math.floor(n.at / 16) + 1} step ${n.at % 16} ${part} ${nm[pc]} is a b9 over bass ${nm[b.midi % 12]} (${c.sym})`);
      }
      // A note held into the next chord must also belong there.
      const c2 = chordAt(s, n.at + n.len - 0.01);
      if (c2 !== c) { const j = chordInfo(c2.sym); if (!j.tones.includes(pc) && !j.tensions.includes(pc)) issues.push(`bar ${Math.floor(n.at / 16) + 1} ${part} ${nm[pc]} hangs over into ${c2.sym}`); }
    }
    for (const n of s.inner ?? []) for (const m of s.lead) {
      const over = Math.min(n.at + n.len, m.at + m.len) - Math.max(n.at, m.at);
      if (over >= 3 && [1, 11].includes(Math.abs(n.midi - m.midi) % 12) && Math.abs(n.midi - m.midi) < 3) issues.push(`bar ${Math.floor(n.at / 16) + 1} inner ${nm[n.midi % 12]} rubs lead ${nm[m.midi % 12]}`);
    }
    for (const c of s.chords) {
      const i = chordInfo(c.sym);
      for (const m of c.v) if (!i.tones.includes(m % 12) && !i.tensions.includes(m % 12)) issues.push(`bar ${Math.floor(c.at / 16) + 1} voicing ${nm[m % 12]} not in ${c.sym}`);
      const first = s.bass.find((x) => x.at === c.at);
      if (!first) issues.push(`bar ${Math.floor(c.at / 16) + 1} no bass on ${c.sym}`);
      else if (!i.tones.includes(first.midi % 12)) issues.push(`bar ${Math.floor(c.at / 16) + 1} bass ${nm[first.midi % 12]} under ${c.sym}`);
      for (const m of c.v) if (first && m - first.midi < 3) issues.push(`bar ${Math.floor(c.at / 16) + 1} voicing collides with bass`);
    }
    // Voice leading: average semitone movement of the nearest voices between chords.
    let mv = 0;
    s.chords.forEach((c, k) => { const d = s.chords[(k + 1) % s.chords.length]!; mv += c.v.reduce((p, m) => p + Math.min(...d.v.map((x) => Math.abs(x - m))), 0) / c.v.length; });
    const motif = [7, 9, 0, 4, 2].map((d) => (d + s.major) % 12);
    const pcs = s.lead.filter((n) => n.len >= 1).map((n) => n.midi % 12);
    let quotes = 0;
    for (let i = 0; i + 5 <= pcs.length; i++) if (motif.every((p, k) => pcs[i + k] === p)) quotes++;
    const dens = Array.from({ length: 16 }, (_, b) => s.lead.filter((n) => n.at >= b * 16 && n.at < b * 16 + 16).length);
    const lo = Math.min(...s.lead.map((n) => n.midi)), hi = Math.max(...s.lead.map((n) => n.midi));
    console.log(`${name.padEnd(13)} strong ${strong}: ${Math.round((100 * tone) / strong)}% chord tones, ${Math.round((100 * tens) / strong)}% tensions | motif quoted ${quotes}x | range ${lo}-${hi} | voice movement ${(mv / s.chords.length).toFixed(2)} st | lead notes/bar ${dens.join(' ')}`);
    for (const i of issues) console.log(`    ! ${i}`);
  }
}

/** Loudest 150 ms of a one-shot, K-weighted: how hard it lands on the ear. Mono plays on both speakers. */
function impact(x: Float32Array): number {
  const w = Math.round(0.15 * SR), hop = Math.round(0.05 * SR);
  let best = -120;
  for (let a = 0; a === 0 || a + w <= x.length; a += hop) {
    const y = new Float32Array(w);
    y.set(x.subarray(a, Math.min(x.length, a + w)));
    best = Math.max(best, lufs({ l: y, r: y }));
  }
  return best;
}

/** Apple's decoder (Safari) against ffmpeg's (same as Chrome): a file that comes out late there would drag behind the others. */
/** Samples by which Apple's decoder is late with files at half the usual rate. It leaves the padding in, so they are longer, too: that is how the engine knows (Audio.ts, APPLE). */
const LATE = 576 * 2;

function safari(filter: string): void {
  if (process.platform !== 'darwin') return;
  const files = [
    ...Object.values(SONGS).flatMap((s) => Object.values(s.stems).map((l) => l.file)), ...Object.values(KITS).map((l) => l.file),
    ...Object.values(AMBIENCE).map((l) => l.file), ...Object.values(SFX).flatMap((d) => d.files),
  ].filter((f) => f.includes(filter));
  const out = join(tmp, 'apple.wav');
  let bad = 0, known = 0;
  for (const f of files) {
    execFileSync('afconvert', ['-f', 'WAVE', '-d', 'LEF32', join(pub, f), out]);
    const y = decode(out, 1)[0]!, x = decode(f, 1)[0]!;
    const by = y.length > x.length + LATE ? LATE : 0;
    if (by) known++;
    let diff = 0, pow = 0;
    for (let i = 0; i < Math.min(x.length, SR); i++) { diff += ((y[i + by] ?? 0) - x[i]!) ** 2; pow += x[i]! ** 2; }
    if ((!by && y.length !== x.length) || diff > pow * 0.001) { bad++; console.log(`BAD  ${f} is shifted in Apple's decoder`); }
  }
  console.log(`\nApple decoder: ${files.length - bad} of ${files.length} files sample-aligned with ffmpeg, ${known} of them after the ${((LATE / SR) * 1000).toFixed(0)} ms the engine knows about`);
}

function sfx(filter: string): void {
  console.log('\nSFX                      sec   pk(dB)  rms(dB) onset(ms) t-peak(ms) centroid(Hz)  gain  in-game(LU vs music)');
  for (const [name, d] of Object.entries(SFX)) {
    if (!name.includes(filter)) continue;
    for (const f of d.files) {
      const x = decode(f, 1)[0]!;
      let pk = 0, at = 0;
      for (let i = 0; i < x.length; i++) if (Math.abs(x[i]!) > pk) { pk = Math.abs(x[i]!); at = i; }
      const on = x.findIndex((v) => Math.abs(v) > pk * 0.05);
      const N = 16384;
      const re = new Float64Array(N), im = new Float64Array(N);
      for (let i = 0; i < Math.min(N, x.length); i++) re[i] = x[i]!;
      fft(re, im);
      let a = 0, b = 0;
      for (let i = 1; i < N / 2; i++) { const p = re[i]! ** 2 + im[i]! ** 2; a += p * ((i * SR) / N); b += p; }
      const bad = !x.every(Number.isFinite);
      console.log(`${f.slice(6, -4).padEnd(24)}${(x.length / SR).toFixed(2).padStart(5)} ${f1(toDb(pk), 7)} ${f1(toDb(rms(x)), 8)} ${f1((on / SR) * 1000, 8)} ${f1((at / SR) * 1000, 9)} ${String(Math.round(a / b)).padStart(10)} ${d.gain.toFixed(2).padStart(9)} ${f1(impact(x) + toDb(d.gain) + 16, 7)}${bad ? '  NaN!' : ''}`);
    }
  }
}

function png(filter: string): void {
  const dir = join(tmp, 'png');
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(join(pub, 'audio')).filter((x) => x.includes(filter) && x.endsWith('.mp3'))) {
    const o = join(dir, f.replace('.mp3', '.png'));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(pub, 'audio', f), '-lavfi', 'showspectrumpic=s=1400x420:legend=1:scale=log:fscale=log:start=30:stop=16000:drange=80:color=magma', o]);
    console.log(o);
  }
}

const [what = 'all', filter = ''] = process.argv.slice(2);
if (what === 'score' || what === 'all') score(filter);
if (what === 'songs' || what === 'all') songs(filter);
if (what === 'seams' || what === 'all') {
  console.log('');
  for (const [k, s] of Object.entries(SONGS)) if (k.includes(filter)) for (const [t, a] of Object.entries(s.stems)) console.log(seam(a, t === 'beat' ? 1 : 2));
  for (const [k, a] of [...Object.entries(KITS), ...Object.entries(AMBIENCE), ...Object.entries(SFX_LOOPS)]) if (k.includes(filter)) console.log(seam(a, 1));
}
if (what === 'sfx' || what === 'all') sfx(filter);
if (what === 'png') png(filter);
if (what === 'all') {
  const files = readdirSync(join(pub, 'audio')).filter((x) => x.endsWith('.mp3'));
  const size = (p: string): number => files.filter((f) => f.startsWith(p)).reduce((a, f) => a + statSync(join(pub, 'audio', f)).size, 0) / 1e6;
  console.log(`\n${files.length} files: songs ${size('song-').toFixed(2)} MB, ambience ${size('amb-').toFixed(2)} MB, sfx ${size('sfx-').toFixed(2)} MB, total ${size('').toFixed(2)} MB`);
}

/** Sudden steps in the waveform that no instrument should make, and notes of the tune that jump out or vanish. */
function faults(filter: string): void {
  for (const [name, s] of Object.entries(SONGS)) {
    if (!name.includes(filter)) continue;
    const L = Math.round(s.stems.lead.length * SR), o = Math.round(0.5 * SR);
    for (const k of ['bed', 'lead'] as const) {
      const x = decode(s.stems[k].file, 1)[0]!;
      const whole = rms(x);
      let worst = 0, at = 0, count = 0;
      for (let b = 2048; b + 512 < x.length; b += 256) {
        let loc = 0;
        for (let i = b - 1024; i < b + 1024 && i < x.length; i++) loc += (x[i]! - 2 * x[i - 1]! + x[i - 2]!) ** 2;
        loc = Math.sqrt(loc / 2048) + whole * 0.002;
        for (let i = b; i < b + 256; i++) {
          const d = Math.abs(x[i]! - 2 * x[i - 1]! + x[i - 2]!) / loc;
          if (d > 14) count++;
          if (d > worst) { worst = d; at = i; }
        }
      }
      console.log(`${name.padEnd(13)}${k} sharpest step ${worst.toFixed(1)}x local curvature at ${((at - o) / SR).toFixed(2)}s, ${count} suspicious samples`);
      if (k === 'lead') {
        const sc = SCORES[name as SongName];
        // A tune that comes round after eight bars is written down twice, and is in the file only once.
        const steps = Math.round((s.stems.lead.length * sc.bpm * 4) / 60);
        const lv = sc.lead.filter((n) => n.len >= 2 && n.at < steps).map((n) => { const a = o + Math.round((n.at / steps) * L), b = a + Math.round((n.len / steps) * L); return { n, v: toDb(rms(x, a + 600, b)) }; });
        const mean = lv.reduce((p, q) => p + q.v, 0) / lv.length;
        const out = lv.filter((q) => Math.abs(q.v - mean) > 4.5).map((q) => `bar ${Math.floor(q.n.at / 16) + 1}.${q.n.at % 16} m${q.n.midi} ${(q.v - mean).toFixed(1)}`);
        const sd = Math.sqrt(lv.reduce((p, q) => p + (q.v - mean) ** 2, 0) / lv.length);
        console.log(`${''.padEnd(13)}melody evenness: spread ${sd.toFixed(1)} dB${out.length ? `, outliers ${out.join('; ')}` : ''}`);
      }
    }
  }
}
if (what === 'faults' || what === 'all') faults(filter);
if (what === 'safari' || what === 'all') safari(filter);

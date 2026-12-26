/** Turns scores into three adaptive stems per song: instrumentation, grooves, mixing and mastering. */
import {
  SR, Svf, VOICES, addTo, brush, chip, chorus, clamp, clap, clav, compress, db, duck, epiano, eq, hat, kick, level, lufs, mallet, metal,
  organ, pad, phrase, pingpong, place, pluck, reverb, ride, rim, rng, roundBass, saturate, scale, shaker, snare, stereo, swish, synthBass,
  tape, tom, tremolo, verb, vinyl, width,
} from './synth.ts';
import type { Eq, LeadVoice, PhraseNote, Rng, Shape, St } from './synth.ts';
import { chordAt, timeOf } from './score.ts';
import type { Note, Score } from './score.ts';
import type { PartName } from './rideout-score.ts';
import { SCORES, loopSamples } from './songs.ts';
import type { SongName } from './songs.ts';

export interface Stems { bed: St; beat: St; lead: St; riff?: St; other?: St }

/** One hit of a comping pattern: step in the bar, length, velocity, optional voice subset and chord anticipation. */
export interface Hit { s: number; d: number; v: number; push?: boolean; top?: boolean }

export class Session {
  s: Score;
  n: number;
  bars: number;
  r: Rng;
  name: string;
  constructor(name: string, s: Score) {
    this.name = name;
    this.s = s;
    this.n = loopSamples(s);
    this.bars = s.bars ?? 16;
    this.r = rng(`sammy/${name}`);
  }
  bus(): St { return stereo(this.n); }
  /** Sample position of a step with human timing slop in milliseconds. */
  at(step: number, slop = 0, late = 0): number {
    const h = (this.r() + this.r() - 1) * slop + late;
    return (timeOf(this.s, step) + h / 1000) * SR;
  }
  dur(step: number, len: number): number { return timeOf(this.s, step + len) - timeOf(this.s, step); }
  hv(v: number, amt = 0.1): number { return clamp(v * (1 + (this.r() * 2 - 1) * amt), 0.05, 1.2); }

  notes(dst: St, ns: Note[], play: (n: Note, dur: number) => Float32Array | St, o: { slop?: number; pan?: number; legato?: number; late?: number } = {}): void {
    for (const n of ns) {
      if (n.vel <= 0.01) continue;
      place(dst, play({ ...n, vel: this.hv(n.vel, 0.07) }, this.dur(n.at, n.len) * (o.legato ?? 0.96)), this.at(n.at, o.slop ?? 3, o.late ?? 0), 1, o.pan ?? 0);
    }
  }

  /** Comping: `pats` cycle per bar; bars with two chords use the split pattern so every change is stated. */
  comp(dst: St, pats: Hit[][], split: Hit[], play: (midi: number, dur: number, vel: number) => Float32Array | St, o: { strum?: number; slop?: number; spread?: number; up?: number } = {}): void {
    for (let b = 0; b < this.bars; b++) {
      const inBar = this.s.chords.filter((c) => c.at >= b * 16 && c.at < b * 16 + 16);
      const pat = inBar.length > 1 ? split : pats[b % pats.length]!;
      for (const h of pat) {
        const step = b * 16 + h.s;
        const c = chordAt(this.s, h.push ? step + 2 : step);
        const v = h.top ? c.v.slice(-3) : c.v;
        const t = this.at(step, o.slop ?? 5);
        v.forEach((m, i) => {
          const pan = (o.spread ?? 0.3) * ((i / Math.max(1, v.length - 1)) * 2 - 1);
          const accent = i === v.length - 1 ? 1.08 : i === 0 ? 0.95 : 0.88;
          place(dst, play(m + (o.up ?? 0), this.dur(step, h.d), this.hv(h.v * accent, 0.08)), t + i * (o.strum ?? 0.007) * SR * (0.8 + 0.4 * this.r()), 1, pan);
        });
      }
    }
  }

  /** Filtered-noise riser that swells through `len` steps and lands on the next downbeat. */
  riser(dst: St, step: number, len: number, f0 = 500, f1 = 4200): void {
    const n = Math.round(this.dur(step, len) * SR);
    for (const pan of [-0.6, 0.6]) {
      const y = new Float32Array(n);
      const f = new Svf();
      for (let i = 0; i < n; i++) {
        const u = i / n;
        if ((i & 31) === 0) f.set(f0 * (f1 / f0) ** (u ** 1.3), 1.4);
        f.run(this.r() * 2 - 1);
        y[i] = f.band * u ** 2.2 * Math.min(1, (1 - u) * 18);
      }
      place(dst, y, this.at(step), 1, pan);
    }
  }

  /** Sustained chords, one voice per note for the whole chord length. */
  sustain(dst: St, play: (midi: number, dur: number, r: Rng) => St, up = 0): void {
    for (const c of this.s.chords) for (const m of c.v) place(dst, play(m + up, this.dur(c.at, c.len), this.r), this.at(c.at));
  }

  /** Arpeggio: digits index the chord (4+ goes up an octave), one character per step, patterns cycle per bar. */
  arp(dst: St, pats: string[], play: (midi: number, dur: number, vel: number) => Float32Array, o: { up?: number; len?: number; spread?: number; vel?: number; slop?: number } = {}): void {
    for (let b = 0; b < this.bars; b++) {
      const p = pats[b % pats.length]!;
      for (let i = 0; i < 16; i++) {
        const ch = p[i]!;
        if (ch === '.' || ch === undefined) continue;
        const step = b * 16 + i;
        const c = chordAt(this.s, step);
        const k = Number(ch);
        const m = c.v[k % c.v.length]! + 12 * Math.floor(k / c.v.length) + (o.up ?? 12);
        const acc = i % 4 === 0 ? 1 : i % 2 === 0 ? 0.86 : 0.74;
        place(dst, play(m, this.dur(step, o.len ?? 1), this.hv((o.vel ?? 0.7) * acc, 0.1)), this.at(step, o.slop ?? 2), 1, (o.spread ?? 0.3) * Math.sin(step * 1.7));
      }
    }
  }

  /** Splits a melody into legato phrases at rests and sings each as one continuous line. */
  sing(dst: St, ns: Note[], voice: LeadVoice, o: { pan?: number; slop?: number; up?: number; late?: number; gap?: number } = {}): void {
    let run: Note[] = [];
    const flush = (): void => {
      if (!run.length) return;
      const t0 = this.at(run[0]!.at) / SR;
      const ph: PhraseNote[] = run.map((n, i) => {
        const t = timeOf(this.s, n.at) + (i ? ((this.r() * 2 - 1) * (o.slop ?? 5)) / 1000 : 0);
        return { t, dur: timeOf(this.s, n.at + n.len) - t - (i === run.length - 1 ? (o.gap ?? 0.03) : 0), midi: n.midi + (o.up ?? 0), vel: clamp(this.hv(n.vel, 0.05), 0, 1) };
      });
      place(dst, phrase(ph, voice, this.r), (t0 + (o.late ?? 0) / 1000) * SR, 1, o.pan ?? 0);
      run = [];
    };
    for (const n of ns) {
      const prev = run[run.length - 1];
      if (prev && (n.at - (prev.at + prev.len) > 0.01 || run.length > 14)) flush();
      run.push(n);
    }
    flush();
  }

  /** Drum part from 16-character bars; digits are velocities, bars cycle, `fills` replaces specific bars. */
  drum(dst: St, make: (r: Rng) => Float32Array, bars: string[], gain: number, o: { pan?: number; slop?: number; late?: number; fills?: Record<number, string>; alt?: number } = {}): void {
    const kit = Array.from({ length: 5 }, () => make(this.r));
    let last = -1;
    for (let b = 0; b < this.bars; b++) {
      const p = o.fills?.[b + 1] ?? bars[b % bars.length]!;
      if (p.length !== 16) throw new Error(`${this.name}: drum bar "${p}" is ${p.length} steps`);
      for (let i = 0; i < 16; i++) {
        const v = Number(p[i] === '.' || p[i] === undefined ? 0 : p[i]);
        if (!v) continue;
        let k = Math.floor(this.r() * 5);
        if (k === last) k = (k + 1) % 5;
        last = k;
        place(dst, kit[k]!, this.at(b * 16 + i, o.slop ?? 3, o.late ?? 0), gain * this.hv((v / 9) ** 1.4, 0.08), o.pan ?? 0);
      }
    }
  }

  hits(bars: string[], fills: Record<number, string> = {}): number[] {
    const out: number[] = [];
    for (let b = 0; b < this.bars; b++) {
      const p = fills[b + 1] ?? bars[b % bars.length]!;
      for (let i = 0; i < 16; i++) if (Number(p[i]) > 3) out.push(timeOf(this.s, b * 16 + i));
    }
    return out;
  }
}

/** Sums parts after EQ, each brought to a loudness (LUFS). */
export function mix(n: number, parts: [St, number, Eq[]?][]): St {
  const out = stereo(n);
  for (const [b, target, e] of parts) {
    if (e) eq(b, e);
    const l = lufs(b);
    if (l > -90) addTo(out, b, db(target - l));
  }
  return out;
}

export const HP = (f: number): Eq => ['hp', f];
/** Keeps kicks tight: less sub, more knock, so they read on laptop speakers. */
export const KICK: Eq[] = [['hp', 38], ['low', 62, -2.5], ['peak', 125, 2.5, 0.9]];
export const REST = '................';

/** Sixteen bars from an A pattern and a B pattern. */
const ab = (a: string[], b: string[]): string[] => Array.from({ length: 16 }, (_, i) => (i < 8 ? a[i % a.length]! : b[i % b.length]!));

/** Per-bar gain automation in dB (cycled), eased across the bar lines and around the loop. */
function ride16(b: St, dbs: number[]): St {
  const n = b.l.length;
  const w = n / 16, ease = 0.18 * w;
  for (let i = 0; i < n; i++) {
    const k = Math.floor(i / w);
    const x = i - k * w;
    const cur = dbs[k % dbs.length]!;
    const near = x < ease ? dbs[(k + 15) % 16 % dbs.length]! : x > w - ease ? dbs[(k + 1) % 16 % dbs.length]! : cur;
    const d = x < ease ? 0.5 * (1 - x / ease) : x > w - ease ? 0.5 * (1 - (w - x) / ease) : 0;
    const g = db(cur + (near - cur) * d);
    b.l[i]! *= g;
    b.r[i]! *= g;
  }
  return b;
}
const SWELL = [-2, -2, -1.5, -1.5, -0.5, 0, 0.5, 0, 1, 1, 1, 1.5, 1.5, 2, 1, 0];

/* ───────────────────────── the songs ───────────────────────── */

function williamsburg(q: Session): Stems {
  const { s, n } = q;
  const keys = q.bus(), warm = q.bus(), bass = q.bus();
  q.comp(keys, [
    [{ s: 0, d: 5.5, v: 0.72 }, { s: 6, d: 3.4, v: 0.42, top: true }, { s: 10, d: 5.6, v: 0.56 }],
    [{ s: 0, d: 7, v: 0.7 }, { s: 7, d: 2.4, v: 0.4, top: true }, { s: 10, d: 3.6, v: 0.55 }, { s: 14, d: 2, v: 0.42, push: true }],
  ], [{ s: 0, d: 5.5, v: 0.7 }, { s: 6, d: 1.8, v: 0.4, top: true }, { s: 8, d: 3.8, v: 0.62 }, { s: 12, d: 3.6, v: 0.52 }],
  (m, d, v) => epiano(m, d, v, { bright: 0.95 }), { strum: 0.011, slop: 7, spread: 0.35 });
  q.notes(keys, s.lick ?? [], (x, d) => epiano(x.midi, d + 0.15, x.vel, { bright: 0.9 }), { slop: 7, pan: 0.2 });
  tremolo(keys, 4.6, 0.22);
  q.sustain(warm, (m, d, r) => pad(m, d, 0.7, r, { cut: 620, att: 0.3, rel: 0.5, det: 0.08 }));
  q.notes(bass, s.bass, (x, d) => roundBass(x.midi, d, x.vel, q.r, { tone: 0.85, decay: 1.1 }), { slop: 5, late: 6 });
  let bed = mix(n, [[keys, -20.5, [HP(150), ['peak', 300, -3, 0.9], ['peak', 1600, 4, 0.7]]], [warm, -29, [HP(190)]], [bass, -21.5, [HP(38), ['peak', 750, 2, 0.8]]]]);
  verb(bed, 0.1, { decay: 1.1, size: 0.7, damp: 2800, hp: 300 });
  bed = tape(bed, { wow: 1.7, drive: 1.5, lp: 8200 });
  addTo(bed, vinyl(n, 'wb', 6), 0.15);

  const k = q.bus(), sn = q.bus(), h = q.bus(), sw = q.bus(), pc = q.bus(), sk = q.bus();
  q.drum(sk, (r) => shaker(r, 0.055, 5800), ab([REST], ['3.6.3.6.3.6.3.6.', '3.6.3.6.3.6.3656']), 1, { pan: -0.5, slop: 5 });
  q.drum(k, (r) => kick(r, { f0: 57, f1: 150, dec: 0.15, click: 0.12, drive: 1.3 }), ['9......4..8.....', '9..4......8..5..'], 1, { slop: 4, fills: { 8: '9......4..8..5..', 16: '9......4..8.5...' } });
  q.drum(sn, (r) => brush(r, 0.1), ['....8.....2.8...', '....8..2....8..2'], 1, { slop: 4, late: 9, fills: { 8: '....8..3....8.45', 16: '....8..3..4.8456' } });
  q.drum(h, (r) => hat(r, 0.03, 5600), ['6.4.6.4.6.4.6.4.', '6.4.6.4.6.4.6.42'], 1, { pan: 0.4, slop: 5 });
  q.drum(sw, (r) => swish(r, 0.42, 3000), ['5...4...5...4...'], 1, { pan: -0.18, slop: 8, late: -20 });
  q.drum(pc, (r) => rim(r, 1500), ['................', '...........3....', '................', '......3....3....'], 1, { pan: -0.3 });
  const beat = mix(n, [[k, -25, KICK], [sn, -25.5, [HP(170), ['high', 5000, -1.5]]], [h, -34, [HP(3500)]], [sw, -33, [HP(900)]], [pc, -36], [sk, -36, [HP(2500)]]]);
  compress(beat, { thr: -20, ratio: 2, att: 0.015 });
  verb(beat, 0.1, { decay: 0.7, size: 0.55, damp: 3600, hp: 350 });
  eq(beat, [['lp', 9000, 0.6]]);
  saturate(beat, 1.5);

  const ld = q.bus(), vb = q.bus(), ar = q.bus(), iv = q.bus();
  q.sing(iv, s.inner ?? [], VOICES.cello, { pan: -0.3 });
  q.sing(ld, s.lead, VOICES.square, { slop: 8, late: 6 });
  q.notes(vb, s.counter, (x, d) => mallet(x.midi, d + 0.5, x.vel, 'vibes'), { pan: 0.3, slop: 6 });
  q.arp(ar, ['..0.1.2.3...2.1.', '..1.2.3.4...3.2.', '..0.2.1.3...4.3.', '..1.2.3.2...1.0.'], (m, d, v) => mallet(m, d + 0.25, v, 'celesta'), { up: 12, len: 1.5, vel: 0.45, spread: 0.45, slop: 6 });
  tremolo(vb, 5.2, 0.25);
  addTo(ld, pingpong(ld, q.dur(0, 3), 0.32, { lp: 2300 }), 0.2);
  const lead = mix(n, [[ld, -20, [['peak', 1900, 3.5, 0.6]]], [vb, -29], [ride16(ar, SWELL), -29.5, [HP(320)]], [iv, -28.5]]);
  verb(lead, 0.2, { decay: 1.7, damp: 3400, hp: 380 });
  return { bed, beat, lead };
}

function bridge(q: Session): Stems {
  const { s, n } = q;
  const p1 = q.bus(), p2 = q.bus(), bass = q.bus(), pl = q.bus(), ky = q.bus();
  q.sustain(p1, (m, d, r) => pad(m, d, 0.8, r, { cut: 1150, att: 0.22, rel: 0.6, det: 0.11, swell: 0.9 }));
  q.sustain(p2, (m, d, r) => pad(m, d, 0.6, r, { cut: 1700, att: 0.6, rel: 0.8, det: 0.13, shape: 'tri' }), 12);
  q.notes(bass, s.bass, (x, d) => synthBass(x.midi, d * 0.86, x.vel, { cut: 260, env: 1150, dec: 0.12, q: 1, sub: 0.65 }), { slop: 1.5 });
  q.arp(pl, ['0.2.1.3.0.2.1.3.', '0.2.1.3.2.3.1.2.'], (m, d, v) => pluck(m, d, v, q.r, { t60: 1.3, bright: 0.66, soft: 0.1, pos: 0.16 }), { up: 0, len: 2, vel: 0.62, spread: 0.6 });
  q.comp(ky, [[{ s: 0, d: 14, v: 0.5 }]], [{ s: 0, d: 7.5, v: 0.5 }, { s: 8, d: 7.5, v: 0.46 }], (m, d, v) => epiano(m, d, v, { bright: 0.9 }), { strum: 0.014, spread: 0.4 });
  const rs = q.bus();
  q.riser(rs, 240, 16, 400, 3200);
  q.riser(rs, 112, 16, 400, 2600);
  const pumps = q.hits(['9.......9.......']);
  duck(p1, pumps, 0.22, 0.34);
  let bed = mix(n, [[p1, -23, [HP(170), ['peak', 380, -2, 0.8]]], [p2, -31, [HP(400)]], [bass, -20.5, [HP(36)]], [pl, -28, [HP(220)]], [ky, -26, [HP(200)]], [rs, -35]]);
  bed = chorus(bed, { mix: 0.22, rate: 0.35 });
  eq(bed, [['low', 90, 1]]);
  verb(bed, 0.13, { decay: 2.4, size: 1.1, damp: 3800, hp: 330 });
  bed = tape(bed, { wow: 0.55, flutter: 0.6, drive: 1.35, lp: 9200 });
  addTo(bed, vinyl(n, 'br', 2), 0.07);

  const k = q.bus(), sn = q.bus(), h = q.bus(), oh = q.bus(), tb = q.bus(), tm = q.bus(), tm2 = q.bus(), cr = q.bus();
  q.drum(k, (r) => kick(r, { f0: 55, f1: 175, dec: 0.18, click: 0.26, drive: 1.6 }), ab(['9.....6.9.......', '9.....6.9..5..5.'], ['9...6...9...6.5.', '9...6...9..56...']), 1, { slop: 1.5, fills: { 8: '9.....6.9.......', 16: '9.....6.9..5....' } });
  q.drum(sn, (r) => snare(r, { tone: 178, dec: 0.15, noise: 0.62, body: 0.5, lp: 6200 }), ['....9.......9...', '....9.......9..2'], 1, { slop: 2, fills: { 8: '....9.......9.56', 16: '....9.......9356' } });
  q.drum(h, (r) => hat(r, 0.03, 6000), ['7.5.7.5.7.5.7.5.', '7.5.7.5.7.5.7354'], 1, { pan: 0.42, slop: 2 });
  q.drum(oh, (r) => hat(r, 0.15, 5600), ab([REST, '..............5.'], ['..5...5...5...5.']), 1, { pan: 0.42 });
  q.drum(tb, (r) => shaker(r, 0.05, 7000), ['4253425342534253'], 1, { pan: -0.55, slop: 3 });
  q.drum(tm, (r) => tom(146, r, 0.2), ['................'], 1, { pan: -0.25, fills: { 8: '..........6.7...', 16: '........6.7.....' } });
  q.drum(tm2, (r) => tom(104, r, 0.24), ['................'], 1, { pan: 0.25, fills: { 8: '.............78.', 16: '...........78...' } });
  q.drum(cr, (r) => metal(r, { dec: 0.9, hp: 4200, lp: 8600, noise: 0.8 }), ['................'], 1, { pan: -0.2, fills: { 1: '5...............', 9: '6...............' } });
  const beat = mix(n, [[k, -23.5, KICK], [sn, -24.5, [HP(140)]], [h, -33, [HP(4000)]], [oh, -36, [HP(4000)]], [tb, -34.5, [HP(3500)]], [tm, -35], [tm2, -34], [cr, -38]]);
  compress(beat, { thr: -18, ratio: 2.2, att: 0.018 });
  verb(beat, 0.14, { decay: 1.2, size: 0.8, damp: 3800, hp: 380 });
  eq(beat, [['lp', 10500, 0.6]]);
  saturate(beat, 1.3);

  const ld = q.bus(), cp = q.bus(), ar = q.bus(), iv = q.bus();
  q.sing(iv, s.inner ?? [], VOICES.cello, { pan: 0.3 });
  q.sing(ld, s.lead, VOICES.glide, { slop: 5 });
  q.notes(cp, s.counter, (x, d) => mallet(x.midi, d + 0.7, x.vel, 'celesta'), { pan: -0.35 });
  q.arp(ar, ['0123210112343210', '0121323412321210'], (m, d, v) => chip(m, d * 0.9, v, { shape: 'square', dec: 0.12, cut: 2300, sus: 0.12 }), { up: 12, vel: 0.55, spread: 0.6 });
  addTo(ld, pingpong(ld, q.dur(0, 6), 0.36, { lp: 2400 }), 0.24);
  addTo(ar, pingpong(ar, q.dur(0, 3), 0.42, { lp: 2600 }), 0.3);
  const lead = mix(n, [[ld, -20], [cp, -30], [ride16(ar, SWELL), -28, [HP(350)]], [iv, -28]]);
  verb(lead, 0.26, { decay: 2.6, size: 1.15, damp: 3600, hp: 400 });
  return { bed, beat, lead };
}

function downtown(q: Session): Stems {
  const { s, n } = q;
  const cl = q.bus(), ky = q.bus(), bass = q.bus(), pd = q.bus();
  q.comp(cl, [
    [{ s: 2, d: 0.8, v: 0.55, top: true }, { s: 3, d: 1.2, v: 0.8 }, { s: 6, d: 0.7, v: 0.45, top: true }, { s: 7, d: 1.6, v: 0.75 }, { s: 11, d: 0.8, v: 0.7 }, { s: 14, d: 1.4, v: 0.72 }],
    [{ s: 3, d: 1.2, v: 0.8 }, { s: 5, d: 0.6, v: 0.42, top: true }, { s: 7, d: 1.6, v: 0.72 }, { s: 10, d: 0.7, v: 0.5, top: true }, { s: 11, d: 1.4, v: 0.78 }, { s: 15, d: 0.9, v: 0.55, push: true }],
  ], [{ s: 2, d: 0.8, v: 0.5, top: true }, { s: 3, d: 1.4, v: 0.78 }, { s: 6, d: 1.3, v: 0.65 }, { s: 8, d: 0.8, v: 0.5, top: true }, { s: 10, d: 1.4, v: 0.75 }, { s: 13, d: 1, v: 0.6 }],
  (m, d, v) => clav(m, d, v, q.r, { wah: 0.9, dec: 0.3 }), { strum: 0.003, slop: 3, spread: 0.25 });
  q.comp(ky, [[{ s: 0, d: 12, v: 0.5 }]], [{ s: 0, d: 7.4, v: 0.5 }, { s: 8, d: 7, v: 0.46 }], (m, d, v) => epiano(m, d, v, { bright: 0.75 }), { strum: 0.012, spread: 0.45 });
  tremolo(ky, 5.1, 0.3);
  q.sustain(pd, (m, d, r) => pad(m, d, 0.6, r, { cut: 800, att: 0.15, rel: 0.3, det: 0.07 }));
  q.notes(bass, s.bass, (x, d) => synthBass(x.midi, d * 0.82, x.vel, { cut: 240, env: 1500, dec: 0.1, q: 1.7, shape: 'square', sub: 0.5, drive: 1.6 }), { slop: 2 });
  let bed = mix(n, [[cl, -23, [HP(260)]], [ky, -23.5, [HP(190), ['peak', 350, -2, 0.9]]], [pd, -31, [HP(220)]], [bass, -20.5, [HP(38), ['peak', 900, 1.5, 0.9]]]]);
  verb(bed, 0.07, { decay: 0.8, size: 0.6, damp: 3200, hp: 350 });
  bed = tape(bed, { wow: 0.7, drive: 1.6, lp: 8600 });
  addTo(bed, vinyl(n, 'dt', 4), 0.1);

  const k = q.bus(), rm = q.bus(), cp = q.bus(), sh = q.bus(), cg = q.bus(), cg2 = q.bus(), h = q.bus();
  q.drum(k, (r) => kick(r, { f0: 58, f1: 185, dec: 0.14, click: 0.3, drive: 1.7 }), ['9.....5..58.....', '9..5......8..4..'], 1, { slop: 2, fills: { 8: '9.....5...8.6...', 16: '9..5......8.6.5.' } });
  q.drum(rm, (r) => rim(r, 1700), ['....8..3....8...', '....8.....3.8..3'], 1, { slop: 3, pan: -0.08 });
  q.drum(cp, (r) => clap(r, { dec: 0.08 }), ['....7.......7...'], 1, { slop: 2, late: 3, fills: { 8: '....7.......7.56', 16: '....7.......7.67' } });
  q.drum(sh, (r) => shaker(r, 0.055, 6400), ['6354635463546354'], 1, { pan: 0.55, slop: 3 });
  q.drum(cg, (r) => tom(262, r, 0.1, 0.35), ['..5...4....5..4.', '..5...4...45....'], 1, { pan: -0.4 });
  q.drum(cg2, (r) => tom(196, r, 0.13, 0.2), ['.......6......5.', '.......6.....56.'], 1, { pan: -0.28 });
  q.drum(h, (r) => hat(r, 0.09, 5800), ab(['..........5.....', '..5...........5.'], ['..5...5...5...5.', '..5...5...5..35.']), 1, { pan: 0.2 });
  const beat = mix(n, [[k, -24, KICK], [rm, -30], [cp, -28, [HP(500)]], [sh, -32.5, [HP(3000)]], [cg, -32], [cg2, -31], [h, -37, [HP(4000)]]]);
  compress(beat, { thr: -19, ratio: 2, att: 0.015 });
  verb(beat, 0.09, { decay: 0.6, size: 0.5, damp: 4000, hp: 400 });
  eq(beat, [['lp', 10000, 0.6]]);
  saturate(beat, 1.5);

  const ld = q.bus(), an = q.bus(), ar = q.bus();
  q.sing(ld, s.lead, VOICES.chip, { slop: 3, gap: 0.05 });
  q.notes(an, s.counter, (x, d) => mallet(x.midi, d + 0.4, x.vel, 'glock'), { pan: 0.35 });
  q.arp(ar, ['0.12.3.20.12.3.2', '0.21.3.42.31.2.1'], (m, d, v) => chip(m, d * 0.7, v, { shape: 'pulse12', dec: 0.07, cut: 2700, sus: 0.05 }), { up: 12, vel: 0.5, spread: 0.7 });
  addTo(ld, pingpong(ld, q.dur(0, 3), 0.28, { lp: 2800 }), 0.17);
  const lead = mix(n, [[ld, -20], [an, -30], [ride16(ar, SWELL), -29, [HP(400)]]]);
  verb(lead, 0.13, { decay: 1, size: 0.7, damp: 3800, hp: 420 });
  return { bed, beat, lead };
}

function park(q: Session): Stems {
  const { s, n } = q;
  const gt = q.bus(), pd = q.bus(), bass = q.bus(), ky = q.bus();
  q.comp(gt, [
    [{ s: 0, d: 2.8, v: 0.6 }, { s: 3, d: 2.8, v: 0.5, top: true }, { s: 6, d: 3.8, v: 0.62 }, { s: 10, d: 2.8, v: 0.55, top: true }, { s: 13, d: 2.8, v: 0.48 }],
    [{ s: 0, d: 3.8, v: 0.58 }, { s: 4, d: 2.8, v: 0.5, top: true }, { s: 7, d: 2.8, v: 0.6 }, { s: 10, d: 3.6, v: 0.55 }, { s: 14, d: 2, v: 0.45, push: true }],
  ], [{ s: 0, d: 2.8, v: 0.6 }, { s: 3, d: 2.8, v: 0.5, top: true }, { s: 6, d: 1.9, v: 0.52 }, { s: 8, d: 2.8, v: 0.6 }, { s: 11, d: 2.8, v: 0.5, top: true }, { s: 14, d: 1.9, v: 0.45 }],
  (m, d, v) => pluck(m, d + 0.12, v, q.r, { t60: 2.7, bright: 0.56, soft: 0.22, pos: 0.23 }), { strum: 0.016, slop: 6, spread: 0.3 });
  q.notes(gt, s.lick ?? [], (x, d) => pluck(x.midi, d + 0.35, x.vel, q.r, { t60: 2.5, bright: 0.58, soft: 0.2, pos: 0.23 }), { slop: 6, pan: 0.15 });
  q.sustain(pd, (m, d, r) => pad(m, d, 0.6, r, { cut: 900, att: 0.5, rel: 0.7, det: 0.07, shape: 'tri' }), 12);
  q.comp(ky, [[{ s: 0, d: 15, v: 0.42 }]], [{ s: 0, d: 7.6, v: 0.42 }, { s: 8, d: 7.6, v: 0.4 }], (m, d, v) => epiano(m, d, v, { bright: 0.75 }), { strum: 0.02, spread: 0.4 });
  q.notes(bass, s.bass, (x, d) => roundBass(x.midi, d, x.vel, q.r, { tone: 0.75, decay: 1.4, growl: 0.2 }), { slop: 5 });
  eq(gt, [HP(120), ['peak', 190, 2, 1.1], ['peak', 420, -2, 1], ['peak', 2600, 3, 0.7], ['lp', 7500, 0.6]]);
  let bed = mix(n, [[gt, -21], [pd, -30, [HP(260)]], [ky, -26.5, [HP(170), ['peak', 330, -2, 0.9]]], [bass, -22, [HP(38), ['peak', 700, 1.5, 0.8]]]]);
  verb(bed, 0.17, { decay: 1.9, size: 1, damp: 3200, hp: 300 });
  bed = tape(bed, { wow: 0.75, flutter: 0.7, drive: 1.25, lp: 8600 });
  addTo(bed, vinyl(n, 'pk', 2.5), 0.08);

  const k = q.bus(), sh = q.bus(), rm = q.bus(), sw = q.bus(), tr = q.bus(), br = q.bus();
  q.drum(k, (r) => kick(r, { f0: 60, f1: 115, dec: 0.12, click: 0.06, drive: 1.1 }), ['6.....4.6.....4.'], 1, { slop: 4 });
  q.drum(sh, (r) => shaker(r, 0.075, 5600), ab(['5.3.5.3.5.3.5.3.', '5.3.5.3.5.3.5243'], ['6243624362436243']), 1, { pan: 0.5, slop: 5 });
  q.drum(rm, (r) => rim(r, 1350), ab([REST, REST, '6..5..5...5..5..', '6..5..5....5....'], ['6..5..5...5..5..', '6..5..5....5....']), 1, { pan: -0.45, slop: 5 });
  q.drum(sw, (r) => swish(r, 0.5, 2600), ['....5.......5...'], 1, { pan: 0.1, late: -60, slop: 10 });
  q.drum(br, (r) => brush(r, 0.07), ['....4.......4..2', '....4..2....4...'], 1, { slop: 5, late: 5 });
  q.drum(tr, () => mallet(100, 0.9, 0.6, 'glock'), ['................'], 1, { pan: 0.45, fills: { 1: '4...............', 5: '4...............', 9: '5...............', 13: '4...............' } });
  const beat = mix(n, [[k, -31, KICK], [sh, -32, [HP(2500)]], [rm, -31.5], [sw, -33, [HP(800)]], [br, -31, [HP(250)]], [tr, -42]]);
  verb(beat, 0.16, { decay: 1.2, size: 0.8, damp: 3600, hp: 400 });
  eq(beat, [['lp', 9500, 0.6]]);

  const fl = q.bus(), ct = q.bus(), sp = q.bus(), iv = q.bus();
  q.sing(iv, s.inner ?? [], VOICES.cello, { pan: -0.3 });
  q.sing(fl, s.lead, VOICES.flute, { slop: 8 });
  q.notes(ct, s.counter, (x, d) => mallet(x.midi, d + 0.9, x.vel, 'celesta'), { pan: 0.35, slop: 6 });
  q.arp(sp, ['..0...1...2...3.', '..1...2...3...2.', '..2...1...3...4.', '..3...2...1...2.'], (m, d, v) => pluck(m, d + 0.3, v, q.r, { t60: 1.9, bright: 0.58, soft: 0.3, pos: 0.2 }), { up: 12, len: 3, vel: 0.5, spread: 0.5, slop: 7 });
  addTo(fl, pingpong(fl, q.dur(0, 4), 0.25, { lp: 2300 }), 0.13);
  const lead = mix(n, [[fl, -20], [ct, -30], [ride16(sp, SWELL), -28.5, [HP(300)]], [iv, -27]]);
  verb(lead, 0.3, { decay: 2.4, size: 1.1, damp: 3400, hp: 380 });
  return { bed, beat, lead };
}

function uptown(q: Session): Stems {
  const { s, n } = q;
  const og = q.bus(), ky = q.bus(), bass = q.bus();
  q.comp(og, [
    [{ s: 2, d: 1.5, v: 0.62 }, { s: 6, d: 3.6, v: 0.75 }, { s: 14, d: 1.5, v: 0.6 }],
    [{ s: 0, d: 1.2, v: 0.6 }, { s: 6, d: 1.4, v: 0.72 }, { s: 10, d: 3.8, v: 0.68 }],
    [{ s: 2, d: 1.5, v: 0.6 }, { s: 6, d: 3.6, v: 0.72 }, { s: 12, d: 1.2, v: 0.5 }, { s: 14, d: 1.8, v: 0.66, push: true }],
  ], [{ s: 2, d: 1.5, v: 0.6 }, { s: 6, d: 1.6, v: 0.7 }, { s: 10, d: 3.2, v: 0.72 }, { s: 14, d: 1.4, v: 0.52 }],
  (m, d, v) => organ(m, d, v, q.r, { perc: 0.7, cut: 4200, click: 0.35 }), { strum: 0.002, slop: 5, spread: 0.12 });
  q.comp(ky, [[{ s: 0, d: 13, v: 0.46 }]], [{ s: 0, d: 7.5, v: 0.46 }, { s: 8, d: 7.5, v: 0.42 }], (m, d, v) => epiano(m, d, v, { bright: 0.95 }), { strum: 0.012, spread: 0.4 });
  q.notes(bass, s.bass, (x, d) => roundBass(x.midi, d * 0.95, x.vel, q.r, { tone: 1, decay: 0.75, slide: -0.6, growl: 0.45 }), { slop: 5 });
  q.notes(ky, s.lick ?? [], (x, d) => epiano(x.midi, d + 0.1, x.vel, { bright: 1 }), { slop: 7, pan: -0.2 });
  const lez = chorus(tremolo(saturate(og, 1.8), 6.2, 0.2), { rate: 0.9, depth: 0.0012, mix: 0.4, base: 0.006 });
  let bed = mix(n, [[lez, -22.5, [HP(210), ['peak', 1300, 2, 0.7]]], [ky, -24, [HP(170), ['peak', 330, -2, 0.9], ['peak', 1600, 2, 0.7]]], [bass, -20.5, [HP(40), ['peak', 850, 2.5, 0.9]]]]);
  verb(bed, 0.11, { decay: 1.3, size: 0.8, damp: 3000, hp: 320 });
  bed = tape(bed, { wow: 1.1, drive: 1.6, lp: 8800 });
  addTo(bed, vinyl(n, 'up', 5), 0.12);

  const k = q.bus(), sn = q.bus(), rd = q.bus(), ft = q.bus(), sw = q.bus(), rm = q.bus(), tb = q.bus();
  q.drum(tb, (r) => metal(r, { dec: 0.07, hp: 6000, lp: 10000, tune: 2.8, noise: 0.4, att: 0.004 }), ab([REST], ['....6.......6...', '....6.....3.6.3.']), 1, { pan: -0.4, slop: 5 });
  q.drum(k, (r) => kick(r, { f0: 58, f1: 140, dec: 0.14, click: 0.12, drive: 1.4 }), ['8.....4...7.....', '8.........7...4.'], 1, { slop: 4, fills: { 8: '8.....4...7...6.', 16: '8.....4...7...6.' } });
  q.drum(sn, (r) => brush(r, 0.11), ['....8.....2.8...', '....8.....2.8..3'], 1, { slop: 4, late: 6, fills: { 8: '....8...3.4.7.5.', 16: '....8...4.5.7.6.' } });
  q.drum(rd, (r) => ride(r, 0.5), ['7...7.5.7...7.5.', '7...7.5.7.4.7.5.'], 1, { pan: 0.42, slop: 4 });
  q.drum(ft, (r) => hat(r, 0.025, 6000), ['....6.......6...'], 1, { pan: -0.2 });
  q.drum(sw, (r) => swish(r, 0.4, 2900), ['4...3...4...3...'], 1, { pan: -0.15, late: -30, slop: 8 });
  q.drum(rm, (r) => rim(r, 1500), ['..............4.', '......4.........'], 1, { pan: -0.3 });
  const beat = mix(n, [[k, -25.5, KICK], [sn, -26, [HP(180)]], [rd, -31.5, [HP(2600)]], [ft, -37], [sw, -35, [HP(800)]], [rm, -36], [tb, -36.5]]);
  compress(beat, { thr: -20, ratio: 2, att: 0.015 });
  verb(beat, 0.12, { decay: 0.9, size: 0.7, damp: 3600, hp: 380 });
  eq(beat, [['lp', 9500, 0.6]]);
  saturate(beat, 1.35);

  const tp = q.bus(), vb = q.bus(), ar = q.bus(), iv = q.bus();
  q.sing(iv, s.inner ?? [], VOICES.sax, { pan: 0.35, slop: 10, late: 12 });
  q.sing(tp, s.lead, VOICES.trumpet, { slop: 9, late: 8 });
  q.notes(vb, s.counter, (x, d) => mallet(x.midi, d + 0.7, x.vel, 'vibes'), { pan: -0.35, slop: 6 });
  q.arp(ar, ['........0.1.2.3.', '................', '........1.2.3.4.', '................'], (m, d, v) => mallet(m, d + 0.4, v, 'vibes'), { up: 12, len: 2, vel: 0.5, spread: 0.4, slop: 6 });
  tremolo(vb, 5.6, 0.3);
  addTo(tp, pingpong(tp, q.dur(0, 4), 0.24, { lp: 2300 }), 0.13);
  const lead = mix(n, [[tp, -20], [vb, -28.5], [ar, -30], [iv, -28]]);
  verb(lead, 0.22, { decay: 1.8, size: 0.95, damp: 3300, hp: 380 });
  return { bed, beat, lead };
}

function neon(q: Session): Stems {
  const { s, n } = q;
  const p1 = q.bus(), st = q.bus(), bass = q.bus(), ky = q.bus();
  const kickBars = ['9...9...9...9...'];
  const pumps = q.hits(kickBars);
  q.sustain(p1, (m, d, r) => pad(m, d, 0.8, r, { cut: 1700, att: 0.03, rel: 0.25, det: 0.12, swell: 0.7 }));
  q.comp(st, [
    [{ s: 0, d: 1.6, v: 0.8 }, { s: 3, d: 1.6, v: 0.65 }, { s: 6, d: 2.6, v: 0.78 }, { s: 10, d: 1.4, v: 0.6 }, { s: 12, d: 2.6, v: 0.74 }],
    [{ s: 0, d: 1.6, v: 0.8 }, { s: 3, d: 2.6, v: 0.7 }, { s: 8, d: 1.4, v: 0.7 }, { s: 11, d: 2.4, v: 0.72 }, { s: 14, d: 1.8, v: 0.62, push: true }],
  ], [{ s: 0, d: 1.6, v: 0.8 }, { s: 3, d: 3, v: 0.68 }, { s: 8, d: 1.6, v: 0.78 }, { s: 11, d: 3, v: 0.68 }],
  (m, d, v) => chip(m, d, v, { shape: 'saw', dec: 0.22, cut: 2700, sus: 0.35, rel: 0.06 }), { strum: 0.002, slop: 1.5, spread: 0.55, up: 12 });
  q.comp(ky, [[{ s: 0, d: 7.4, v: 0.55 }, { s: 8, d: 7.4, v: 0.45 }]], [{ s: 0, d: 7.4, v: 0.55 }, { s: 8, d: 7.4, v: 0.52 }], (m, d, v) => epiano(m, d, v, { bright: 1.1, tine: 1.4 }), { strum: 0.005, spread: 0.45, up: 0 });
  q.notes(bass, s.bass, (x, d) => synthBass(x.midi, d * 0.8, x.vel, { cut: 300, env: 2000, dec: 0.09, q: 1.3, sub: 0.6, drive: 1.6 }), { slop: 1 });
  q.notes(ky, s.lick ?? [], (x, d) => epiano(x.midi, d + 0.2, x.vel, { bright: 1.1, tine: 1.4 }), { slop: 1, pan: 0.2 });
  const rs = q.bus();
  q.riser(rs, 240, 16);
  q.riser(rs, 120, 8, 700, 3600);
  duck(p1, pumps, 0.6, 0.27);
  duck(st, pumps, 0.25, 0.2);
  duck(ky, pumps, 0.35, 0.24);
  duck(bass, pumps, 0.3, 0.13);
  let bed = mix(n, [[p1, -24, [HP(210), ['peak', 400, -2, 0.8]]], [st, -27, [HP(300), ['high', 5000, -2]]], [ky, -24.5, [HP(200)]], [bass, -20, [HP(38), ['peak', 1000, 1.5, 0.9]]], [rs, -35]]);
  bed = chorus(bed, { mix: 0.16, rate: 0.5 });
  verb(bed, 0.09, { decay: 1.5, size: 0.9, damp: 4600, hp: 400 });
  bed = tape(bed, { wow: 0.3, flutter: 0.4, drive: 1.5, lp: 10500 });
  addTo(bed, vinyl(n, 'ne', 1), 0.03);

  const k = q.bus(), sn = q.bus(), cl = q.bus(), h = q.bus(), oh = q.bus(), t1 = q.bus(), t2 = q.bus(), cr = q.bus();
  q.drum(k, (r) => kick(r, { f0: 55, f1: 200, dec: 0.17, click: 0.35, drive: 1.9 }), kickBars, 1, { slop: 0.5, fills: { 16: '9...9...9.6.9...' } });
  q.drum(sn, (r) => snare(r, { tone: 196, dec: 0.14, noise: 0.7, body: 0.5, lp: 7400 }), ['....9.......9...', '....9.......9..3'], 1, { slop: 1, fills: { 8: '....9.......9.67', 16: '....9.....6.9678' } });
  q.drum(cl, (r) => clap(r, { dec: 0.12, f: 1350 }), ['....8.......8...'], 1, { slop: 1 });
  q.drum(h, (r) => hat(r, 0.026, 6600), ['7354735473547354'], 1, { pan: 0.35, slop: 1 });
  q.drum(oh, (r) => hat(r, 0.12, 6000), ab(['..5...5...5...5.'], ['..7...7...7...7.']), 1, { pan: 0.35 });
  q.drum(t1, (r) => tom(175, r, 0.18), ['................'], 1, { pan: -0.3, fills: { 8: '.........77.....', 16: '........77......' } });
  q.drum(t2, (r) => tom(117, r, 0.22), ['................'], 1, { pan: 0.3, fills: { 8: '...........78...', 16: '..........78....' } });
  q.drum(cr, (r) => metal(r, { dec: 1.1, hp: 4400, lp: 9200, noise: 0.8 }), ['................'], 1, { pan: -0.2, fills: { 1: '6...............', 9: '7...............' } });
  addTo(sn, reverb(sn, { decay: 0.55, size: 0.9, damp: 5200, hp: 500 }), 0.3);
  const beat = mix(n, [[k, -22.5, KICK], [sn, -24.5, [HP(140)]], [cl, -28.5, [HP(500)]], [h, -34, [HP(4500)]], [oh, -34, [HP(4500)]], [t1, -34], [t2, -33.5], [cr, -37]]);
  compress(beat, { thr: -17, ratio: 2.5, att: 0.02 });
  verb(beat, 0.05, { decay: 0.6, size: 0.5, damp: 5000, hp: 500 });
  eq(beat, [['lp', 11500, 0.6]]);
  saturate(beat, 1.4);

  const ld = q.bus(), hm = q.bus(), ar = q.bus();
  q.sing(ld, s.lead, VOICES.neon, { slop: 2 });
  // The B section gets a second voice a diatonic third or sixth below, always on a chord tone.
  const harm = s.lead.filter((x) => x.at >= 128 && x.len >= 3).map((x) => {
    const c = chordAt(s, x.at);
    const pcs = c.v.map((m) => m % 12);
    let m = x.midi - 3;
    while (!pcs.includes(m % 12)) m--;
    return { ...x, midi: m, vel: x.vel * 0.8 };
  });
  q.sing(hm, harm, VOICES.neon, { slop: 2, pan: -0.3 });
  q.arp(ar, ['0123432101234321', '0213243421324342'], (m, d, v) => chip(m, d * 0.8, v, { shape: 'pulse25' as Shape, dec: 0.09, cut: 3300, sus: 0.08 }), { up: 12, vel: 0.62, spread: 0.7, slop: 1 });
  addTo(ar, pingpong(ar, q.dur(0, 3), 0.4, { lp: 3000 }), 0.28);
  addTo(ld, pingpong(ld, q.dur(0, 6), 0.3, { lp: 2800 }), 0.18);
  duck(ar, pumps, 0.35, 0.2);
  const lead = mix(n, [[ld, -20], [hm, -27], [ride16(ar, SWELL), -26.5, [HP(420)]]]);
  verb(lead, 0.17, { decay: 1.7, size: 1, damp: 4200, hp: 420 });
  return { bed, beat, lead };
}

function midnight(q: Session): Stems {
  const { s, n } = q;
  const ky = q.bus(), pd = q.bus(), bass = q.bus();
  q.comp(ky, [
    [{ s: 0, d: 9.5, v: 0.62 }, { s: 10, d: 5.5, v: 0.4, top: true }],
    [{ s: 0, d: 6.6, v: 0.6 }, { s: 7, d: 4.6, v: 0.4, top: true }, { s: 12, d: 3.8, v: 0.44 }],
  ], [{ s: 0, d: 7.4, v: 0.6 }, { s: 8, d: 5.4, v: 0.54 }, { s: 14, d: 1.9, v: 0.34, top: true }],
  (m, d, v) => epiano(m, d, v, { bright: 0.85, decay: 1.25 }), { strum: 0.022, slop: 9, spread: 0.4 });
  q.notes(ky, s.lick ?? [], (x, d) => epiano(x.midi, d + 0.5, x.vel, { bright: 0.8, decay: 1.2 }), { slop: 10, pan: 0.25 });
  tremolo(ky, 3.6, 0.32);
  q.sustain(pd, (m, d, r) => pad(m, d, 0.6, r, { cut: 560, att: 0.8, rel: 0.9, det: 0.09 }));
  q.notes(bass, s.bass, (x, d) => roundBass(x.midi, d, x.vel, q.r, { tone: 0.65, decay: 1.7, growl: 0.2 }), { slop: 6, late: 6 });
  let bed = mix(n, [[ky, -20, [HP(130), ['peak', 300, -3, 0.9], ['peak', 1500, 2, 0.7]]], [pd, -27.5, [HP(170)]], [bass, -22, [HP(36), ['peak', 650, 2, 0.8]]]]);
  verb(bed, 0.24, { decay: 2.8, size: 1.2, damp: 2600, hp: 300, pre: 0.03 });
  bed = tape(bed, { wow: 1.9, flutter: 1.3, drive: 1.45, lp: 7600 });
  addTo(bed, vinyl(n, 'mn', 8), 0.2);

  const k = q.bus(), sn = q.bus(), h = q.bus(), sw = q.bus(), rm = q.bus(), sk = q.bus();
  q.drum(sk, (r) => shaker(r, 0.08, 4800), ab([REST], ['..4...4...4...4.']), 1, { pan: -0.5, slop: 7 });
  q.drum(k, (r) => kick(r, { f0: 54, f1: 135, dec: 0.2, click: 0.1, drive: 1.4 }), ['9......3..7.....', '9.........7.4...'], 1, { slop: 5 });
  q.drum(sn, (r) => snare(r, { tone: 168, dec: 0.13, noise: 0.5, body: 0.55, lp: 4600, snap: 0.3 }), ['....8.......8...'], 1, { slop: 4, late: 14, fills: { 8: '....8.......8..3', 16: '....8.....3.8.3.' } });
  q.drum(rm, (r) => rim(r, 1250), ['.......3........', '..........3....3'], 1, { pan: -0.35, slop: 6 });
  q.drum(h, (r) => hat(r, 0.028, 5200), ab(['5.3.5.3.5.3.5.3.'], ['5.3.5.3.5.3.5.3.', '5.3.5.3.5.325.3.']), 1, { pan: 0.42, slop: 6 });
  q.drum(sw, (r) => swish(r, 0.6, 2300), ['4.......4.......'], 1, { pan: -0.1, slop: 10, late: -40 });
  const beat = mix(n, [[k, -24.5, KICK], [sn, -26, [HP(130)]], [rm, -36], [h, -35, [HP(3200)]], [sw, -33.5, [HP(600)]], [sk, -37, [HP(2000)]]]);
  compress(beat, { thr: -20, ratio: 2, att: 0.018 });
  verb(beat, 0.26, { decay: 2, size: 1.05, damp: 2800, hp: 380 });
  eq(beat, [['lp', 7800, 0.6]]);
  saturate(beat, 1.5);

  const sx = q.bus(), ce = q.bus(), ar = q.bus(), iv = q.bus();
  q.sing(iv, s.inner ?? [], VOICES.cello, { pan: -0.3 });
  q.sing(sx, s.lead, VOICES.sax, { slop: 12, late: 14 });
  q.notes(ce, s.counter, (x, d) => mallet(x.midi, d + 1.2, x.vel, 'celesta'), { pan: 0.4, slop: 8 });
  q.arp(ar, ['............0.2.', '................', '..........1.2.3.', '................'], (m, d, v) => mallet(m, d + 0.9, v, 'vibes'), { up: 12, len: 3, vel: 0.4, spread: 0.5, slop: 8 });
  addTo(sx, pingpong(sx, q.dur(0, 6), 0.38, { lp: 1900 }), 0.2);
  const lead = mix(n, [[sx, -20], [ce, -30], [ar, -31], [iv, -28]]);
  verb(lead, 0.34, { decay: 3, size: 1.25, damp: 2900, hp: 360, pre: 0.035 });
  return { bed, beat, lead };
}

/** The parts of the ride-out have a band and an arranger of their own (rideout-band.ts). */
type Own = Exclude<SongName, PartName>;

const ARR: Record<Own, (q: Session) => Stems> = { williamsburg, bridge, downtown, park, uptown, neon, midnight };

/** Stem balance (LUFS before the common master gain). */
const BALANCE: Record<Own, [bed: number, beat: number, lead: number]> = {
  williamsburg: [-19, -22.5, -21.5],
  bridge: [-19, -21.5, -21.5],
  downtown: [-19, -21.5, -21.5],
  park: [-18.8, -26, -20.5],
  uptown: [-19, -22.5, -21],
  neon: [-19, -20.5, -21.5],
  midnight: [-18.8, -23.5, -20.8],
};

const combos: [number, number, number][] = [[1, 1, 1], [1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, 0, 1], [0, 1, 1]];

/**
 * Brings the three summed stems to `target` LUFS with one shared look-ahead limiter, so any subset stays under the ceiling.
 * `rounds`: a stem that comes round this many times per loop has to come out the same every time.
 */
export function master(st: Stems, target = -16.05, ceilingDb = -2.9, rounds = 1): Stems {
  const list = [st.bed, st.beat, st.lead];
  const n = st.bed.l.length;
  for (const b of list) eq(b, [HP(28)]);
  const look = Math.round(0.004 * SR);
  const relK = Math.exp(-1 / (0.09 * SR));
  const ceil = db(ceilingDb);
  const orig = list.map((b) => ({ l: b.l.slice(), r: b.r.slice() }));
  let gain = 1;
  for (let pass = 0; pass < 3; pass++) {
    list.forEach((b, k) => { b.l.set(orig[k]!.l); b.r.set(orig[k]!.r); scale(b, gain); });
    // Peak demand across every audible subset, on a 2x interpolated grid.
    const need = new Float32Array(n);
    for (const side of ['l', 'r'] as const) {
      const [a, b, c] = list.map((x) => x[side]) as [Float32Array, Float32Array, Float32Array];
      for (const [x, y, z] of combos) {
        let p1 = x * a[n - 1]! + y * b[n - 1]! + z * c[n - 1]!, p0 = x * a[n - 2]! + y * b[n - 2]! + z * c[n - 2]!;
        for (let i = 0; i < n; i++) {
          const j = i + 1 >= n ? 0 : i + 1;
          const v = x * a[i]! + y * b[i]! + z * c[i]!;
          const w = x * a[j]! + y * b[j]! + z * c[j]!;
          const mid = (9 * (p1 + v) - (p0 + w)) / 16;
          const m = Math.max(Math.abs(v), Math.abs(mid));
          if (m > need[i]!) need[i] = m;
          p0 = p1; p1 = v;
        }
      }
    }
    const w = n / rounds;
    for (let i = 0; rounds > 1 && i < w; i++) {
      let m = 0;
      for (let k = i; k < n; k += w) m = Math.max(m, need[k]!);
      for (let k = i; k < n; k += w) need[k] = m;
    }
    // Sliding maximum over the look-ahead window, then smooth attack and exponential release.
    const g = new Float32Array(n);
    let env = 1;
    const dq: number[] = [];
    let head = 0;
    const val = (i: number): number => need[((i % n) + n) % n]!;
    const att = 1 - Math.exp(-3.2 / look);
    for (let p = -SR; p < n; p++) {
      const add = p + look;
      while (dq.length > head && val(dq[dq.length - 1]!) <= val(add)) dq.pop();
      dq.push(add);
      while (dq[head]! < p - 2) head++;
      if (head > 4096) { dq.splice(0, head); head = 0; }
      const want = Math.min(1, ceil / Math.max(1e-9, val(dq[head]!)));
      env = want < env ? env + (want - env) * att : want + (env - want) * relK;
      if (p >= 0) g[p] = Math.min(env, ceil / Math.max(ceil, val(p)));
    }
    for (const b of list) for (let i = 0; i < n; i++) { b.l[i]! *= g[i]!; b.r[i]! *= g[i]!; }
    const sum = stereo(n);
    for (const b of list) addTo(sum, b);
    gain *= db(target - lufs(sum));
    if (process.env.MASTER_DEBUG && pass === 2) {
      let low = 1, busy = 0;
      for (let i = 0; i < n; i++) { low = Math.min(low, g[i]!); if (g[i]! < 0.89) busy++; }
      console.log(`    limiter: deepest ${(20 * Math.log10(low)).toFixed(1)} dB, over 1 dB for ${((100 * busy) / n).toFixed(1)}% of the time`);
    }
  }
  return st;
}

export function renderSong(name: Own): Stems {
  const q = new Session(name, SCORES[name]);
  const st = ARR[name](q);
  const [a, b, c] = BALANCE[name];
  level(st.bed, a);
  level(st.beat, b);
  level(st.lead, c);
  // Wider than the players sit, so headphones get a street and not a keyhole. The mono sum does not change.
  width(st.bed, 1.75);
  width(st.beat, 0.9);
  width(st.lead, 1.55);
  return master(st);
}


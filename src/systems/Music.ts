import { CHARTS, type ChordSpot, type SongChart } from './MusicChart.ts';

/** Every song is sixteen bars of sixteen steps. */
export const STEPS = 256;
export const BAR = 16;

/** Something that has just happened this short a time after a beat still sounds as if it were on it (seconds). */
const GRACE = 0.012;

/** What to do with a sound that wants to be part of the song. */
export interface Cue {
  /** Seconds to wait. */
  wait: number;
  /** Where in the song it will sound, in sixteenths from the start of the loop. */
  step: number;
}

/** Turns seconds into beats and back, and knows the chord of every moment. */
export class SongGrid {
  readonly chart: SongChart;
  /** Seconds of a straight sixteenth, and of the whole loop. */
  readonly sixteenth: number;
  readonly length: number;
  /** Whether somebody plays the other chords in a bar, counted from the start of the loop. */
  turned: (bar: number) => boolean = () => false;

  constructor(id: keyof typeof CHARTS) {
    this.chart = CHARTS[id];
    this.sixteenth = 15 / this.chart.bpm;
    this.length = this.sixteenth * STEPS;
  }

  /** Seconds from the first downbeat to a step, with the swing of the song. */
  secondsAt(step: number): number {
    const [pair, sw] = this.chart.swing;
    const u = Math.floor(step / pair);
    const x = step / pair - u;
    return (u + (x < 0.5 ? x * 2 * sw : sw + (x - 0.5) * 2 * (1 - sw))) * pair * this.sixteenth;
  }

  /** The other way round. */
  stepAt(seconds: number): number {
    const [pair, sw] = this.chart.swing;
    const p = seconds / (pair * this.sixteenth);
    const u = Math.floor(p);
    const w = p - u;
    return (u + (w < sw ? (w / sw) * 0.5 : 0.5 + ((w - sw) / (1 - sw)) * 0.5)) * pair;
  }

  chordAt(step: number): ChordSpot {
    const x = ((step % STEPS) + STEPS) % STEPS;
    const { chart } = this;
    const chords = chart.other && this.turned(Math.floor(step / BAR)) ? chart.other : chart.chords;
    for (let i = chords.length - 1; i > 0; i--) if (x >= chords[i]!.at) return chords[i]!;
    return chords[0]!;
  }

  /**
   * The next place on a grid of `unit` sixteenths after `seconds`. Never further away than one straight sixteenth:
   * where the swing makes a step longer than that, a step half as long will do.
   */
  next(seconds: number, unit: number, out: Cue): Cue {
    let u = unit;
    for (;;) {
      const step = Math.ceil(this.stepAt(seconds - GRACE) / u - 1e-6) * u;
      const wait = Math.max(0, this.secondsAt(step) - seconds);
      if (wait <= this.sixteenth || u < 0.3) {
        out.wait = wait;
        out.step = step;
        return out;
      }
      u /= 2;
    }
  }
}

/** The note of a chord nearest above (or below) another, both as MIDI numbers. */
export const above = (chord: ChordSpot, midi: number): number => {
  for (let m = Math.floor(midi) + 1; ; m++) if (chord.sing.includes(m % 12)) return m;
};
export const below = (chord: ChordSpot, midi: number): number => {
  for (let m = Math.ceil(midi) - 1; ; m--) if (chord.sing.includes(m % 12)) return m;
};

/**
 * A tune made up as the ride goes. Each success climbs to the next note of the chord the song is on; when it gets too
 * high, it starts again an octave lower. Because chords share notes, the line stays a line when the chord changes.
 */
export class Climb {
  private readonly low: number;
  private readonly high: number;
  private last: number;

  constructor(low: number, high: number) {
    this.low = low;
    this.high = high;
    this.last = low - 1;
  }

  /** Back to the bottom, for a new run. */
  restart(): void {
    this.last = this.low - 1;
  }

  next(chord: ChordSpot): number {
    let m = above(chord, this.last);
    if (m > this.high) m = above(chord, m - 13);
    this.last = m;
    return m;
  }
}

/**
 * The tune of a row of good things. Each note is at least as high as the one before, from the first to the last, and it has to last for a while: it climbs by a plan, from
 * `low` to `high` in `long` steps. Whoever is ahead of the plan stays where he is, if the chord has that note, and waits. Up there it stays as near to the top as the chord allows.
 */
export class Row {
  private readonly low: number;
  private readonly high: number;
  private readonly long: number;
  private count = 0;
  private last = 0;

  constructor(low: number, high: number, long: number) {
    this.low = low;
    this.high = high;
    this.long = long;
  }

  /** It is over. The next one begins at the bottom. */
  restart(): void {
    this.count = 0;
  }

  next(chord: ChordSpot): number {
    const { low, high, count } = this;
    const plan = low + (high - low) * Math.min(1, count / (this.long - 1));
    const m = above(chord, count === 0 ? low - 1 : this.last < plan ? this.last : this.last - 1);
    this.count++;
    this.last = m > high ? below(chord, high + 1) : m;
    return this.last;
  }
}

/**
 * How many semitones to move a ready-made jingle so that it agrees with the chord. Small moves are better: the pitch of
 * a recording changes its length as well.
 */
export const fit = (notes: readonly number[], chord: ChordSpot): number => {
  let best = 0;
  let top = -1e9;
  for (let s = -4; s <= 4; s++) {
    let score = -Math.abs(s) * 0.12;
    for (const n of notes) {
      const pc = (n + s + 12) % 12;
      score += (chord.tones.includes(pc) ? 1 : chord.tensions.includes(pc) ? 0.4 : -1.6) / notes.length * 3;
    }
    if (score > top) {
      top = score;
      best = s;
    }
  }
  return best;
};

/** Moved by `fit`, a jingle has no note that is foreign to the chord. */
export const agrees = (notes: readonly number[], chord: ChordSpot): boolean => {
  const s = fit(notes, chord);
  return notes.every((n) => chord.tones.includes((n + s + 12) % 12) || chord.tensions.includes((n + s + 12) % 12));
};

/** Which recorded note is nearest, and how fast to play it. */
export const pitched = (recorded: readonly number[], midi: number, out: { take: number; rate: number }): void => {
  let take = 0;
  for (let i = 1; i < recorded.length; i++) if (Math.abs(recorded[i]! - midi) < Math.abs(recorded[take]! - midi)) take = i;
  out.take = take;
  out.rate = 2 ** ((midi - recorded[take]!) / 12);
};

/** What street musicians play. One bar each: `n` counts through the notes of the chord from `base` upwards. */
export interface Riff {
  voice: 'guitar' | 'bucket';
  base: number;
  /** [step in the bar, note of the chord, loudness], one list per bar, taken in turn. */
  bars: readonly (readonly (readonly [at: number, n: number, vel: number])[])[];
}

export const RIFFS: Readonly<Record<string, Riff>> = {
  guitarist: { voice: 'guitar', base: 50, bars: [[[0, 0, 1], [2, 2, 0.6], [4, 3, 0.7], [6, 1, 0.6], [8, 4, 0.9], [10, 2, 0.6], [12, 3, 0.7], [14, 1, 0.6]]] },
  drummer: { voice: 'bucket', base: 0, bars: [[[0, 0, 1], [2, 2, 0.5], [3, 2, 0.35], [4, 1, 0.9], [6, 2, 0.5], [7, 0, 0.7], [8, 2, 0.5], [10, 0, 0.9], [12, 1, 1], [14, 2, 0.5], [15, 1, 0.4]]] },
};

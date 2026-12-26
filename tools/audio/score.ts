/** Tiny music notation: note names, chord charts, melodic lines, swing. One bar is always 16 steps (sixteenths). */

export interface Note { at: number; len: number; midi: number; vel: number }
export interface Chord { at: number; len: number; sym: string; v: number[] }

export interface Score {
  bpm: number;
  /** Sixteen, unless it says something else. */
  bars?: number;
  /** Swing grid in steps (2 = sixteenths, 4 = eighths) and the share of the pair taken by its first half. */
  swing: readonly [number, number];
  /** Pitch class of the relative major tonic, used to describe scale degrees. */
  major: number;
  chords: Chord[];
  bass: Note[];
  lead: Note[];
  counter: Note[];
  /** Optional inner voice, sung under the melody in the B section. */
  inner?: Note[];
  /** Optional answering licks for the bed, placed where the lead rests. */
  lick?: Note[];
  /** Optional eight bars that take turns with the lead. */
  riff?: Note[];
}

export const BARS = 16;
export const STEPS = BARS * 16;
export const stepsOf = (s: Score): number => (s.bars ?? BARS) * 16;

const PC: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

/** 'c#4' to MIDI (c4 = 60). */
export function nn(s: string): number {
  const m = /^([a-g])([#b]?)(-?\d)$/.exec(s.trim().toLowerCase());
  if (!m) throw new Error(`bad note "${s}"`);
  return PC[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
}

/** Melody text: bars split by `|`, tokens `note:steps[*velocity]`, `r` rests. Every bar must add up to 16. */
export function line(text: string, vel = 0.78): Note[] {
  const out: Note[] = [];
  const bars = text.split('|').map((b) => b.trim()).filter(Boolean);
  bars.forEach((bar, b) => {
    let at = b * 16;
    for (const tok of bar.split(/\s+/)) {
      const m = /^([a-g][#b]?\d|r):([\d.]+)(?:\*([\d.]+))?$/.exec(tok);
      if (!m) throw new Error(`bad token "${tok}" in bar ${b + 1}`);
      const len = Number(m[2]);
      if (m[1] !== 'r') out.push({ at, len, midi: nn(m[1]!), vel: vel * Number(m[3] ?? 1) });
      at += len;
    }
    if (Math.abs(at - (b + 1) * 16) > 1e-9) throw new Error(`bar ${b + 1} has ${at - b * 16} steps: ${bar}`);
  });
  return out;
}

/** Chord chart: one bar per line, `Sym[/steps] note note …`, chords in a bar split by `;`. */
export function chart(text: string): Chord[] {
  const out: Chord[] = [];
  text.split('\n').map((l) => l.trim()).filter(Boolean).forEach((row, b) => {
    const parts = row.split(';').map((p) => p.trim());
    let at = b * 16;
    for (const p of parts) {
      const [head, ...notes] = p.split(/\s+/);
      const [sym, len] = head!.split('/');
      const steps = len ? Number(len) : 16 / parts.length;
      out.push({ at, len: steps, sym: sym!, v: notes.map(nn) });
      at += steps;
    }
    if (at !== (b + 1) * 16) throw new Error(`chart bar ${b + 1} has ${at - b * 16} steps`);
  });
  return out;
}

/** Interval sets: chord tones first, then the tensions that sit well on top. */
const QUAL: Record<string, [number[], number[]]> = {
  maj7: [[0, 4, 7, 11], [2, 9]],
  maj9: [[0, 2, 4, 7, 11], [9, 6]],
  '6': [[0, 4, 7, 9], [2, 11]],
  '69': [[0, 2, 4, 7, 9], [11]],
  m7: [[0, 3, 7, 10], [2, 5]],
  m9: [[0, 2, 3, 7, 10], [5]],
  m6: [[0, 3, 7, 9], [2, 11]],
  m7b5: [[0, 3, 6, 10], [5, 8]],
  '7': [[0, 4, 7, 10], [2, 9]],
  '9': [[0, 2, 4, 7, 10], [9]],
  '13': [[0, 2, 4, 7, 9, 10], []],
  '9sus': [[0, 2, 5, 7, 10], [9, 4]],
  '7sus': [[0, 5, 7, 10], [2, 9]],
  '7b9': [[0, 1, 4, 7, 10], [8, 9]],
  '7#9': [[0, 3, 4, 7, 10], [8]],
  '13b9': [[0, 1, 4, 7, 9, 10], []],
};

export function chordInfo(sym: string): { root: number; tones: number[]; tensions: number[] } {
  const m = /^([A-G])([#b]?)(.*)$/.exec(sym);
  if (!m) throw new Error(`bad chord ${sym}`);
  const root = (PC[m[1]!.toLowerCase()]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12;
  const q = QUAL[m[3]!];
  if (!q) throw new Error(`unknown quality ${sym}`);
  return { root, tones: q[0].map((x) => (x + root) % 12), tensions: q[1].map((x) => (x + root) % 12) };
}

export const chordAt = (s: Score, step: number): Chord => {
  const all = stepsOf(s);
  const x = ((step % all) + all) % all;
  return s.chords.find((c) => x >= c.at && x < c.at + c.len)!;
};

/** Seconds from the loop start for a (fractional) step, swing applied. */
export function timeOf(s: Score, step: number): number {
  const [pair, sw] = s.swing;
  const u = Math.floor(step / pair);
  const x = (step - u * pair) / pair;
  const w = x < 0.5 ? x * 2 * sw : sw + (x - 0.5) * 2 * (1 - sw);
  return ((u + w) * pair * 60) / s.bpm / 4;
}

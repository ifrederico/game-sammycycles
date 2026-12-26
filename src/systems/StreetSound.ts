import type { AudioKit } from './Audio.ts';
import { NOTES } from './MusicChart.ts';
import { RIFFS, above, pitched, type Riff, type SongGrid } from './Music.ts';
import { clamp, clamp01 } from '../utils/Math.ts';

/** Something on or beside the road that makes itself heard. */
export interface Spot {
  kind: string;
  /** Stays the same for as long as the thing exists. */
  id: number;
  /** World metres, and metres per second. */
  x: number;
  v: number;
}

/** What can be heard from here, filled anew every frame without creating anything. */
export class Spots {
  readonly list: Spot[] = Array.from({ length: 16 }, () => ({ kind: '', id: 0, x: 0, v: 0 }));
  count = 0;

  add(kind: string, id: number, x: number, v = 0): void {
    const s = this.list[this.count];
    if (!s) return;
    s.kind = kind;
    s.id = id;
    s.x = x;
    s.v = v;
    this.count++;
  }
}

/** Slides a setting towards where it should be, and leaves the browser alone while nothing changes. */
export class Glide {
  private readonly param: AudioParam;
  private readonly step: number;
  private want = NaN;

  /** `step`: differences smaller than this are not worth a word. */
  constructor(param: AudioParam, step: number) {
    this.param = param;
    this.step = step;
  }

  to(value: number, now: number, time: number): void {
    if (Math.abs(value - this.want) < this.step) return;
    this.want = value;
    this.param.setTargetAtTime(value, now, time);
  }
}

/** A fader that steps back for a moment and finds its way home by itself. */
export class Fader {
  private readonly param: AudioParam;
  private home: number;
  private value: number;
  private until = 0;

  constructor(param: AudioParam, home: number) {
    this.param = param;
    this.home = this.value = home;
  }

  /** Down to `value` for `hold` seconds. Of two who ask at once, whoever asks for more gets it, for as long as either of them needs. */
  back(value: number, now: number, hold: number, attack: number, release: number): void {
    if (now < this.until) {
      value = Math.min(value, this.value);
      hold = Math.max(hold, this.until - now);
    }
    if (value >= this.home) return;
    this.value = value;
    this.until = now + hold;
    this.param.cancelScheduledValues(now);
    this.param.setTargetAtTime(value, now, attack);
    this.param.setTargetAtTime(this.home, now + hold, release);
  }

  /** Where it belongs when nobody asks for anything. */
  live(home: number, now: number, time: number): void {
    if (home === this.home || now < this.until) return;
    this.home = home;
    this.param.setTargetAtTime(home, now, time);
  }
}

/** A place in the mix for one of them, with its own loudness and direction. */
interface Seat {
  id: number;
  kind: string;
  riff: Riff | null;
  readonly gain: GainNode;
  readonly pan: Glide | null;
  readonly tone: BiquadFilterNode;
  readonly bright: Glide;
  level: number;
  /** Up to which sixteenth of which song its music has been written. */
  written: number;
  grid: SongGrid | null;
  /** When it fell silent. */
  left: number;
  seen: boolean;
}

const SOUND = 340;
/** Metres at which a musician is half as loud: music carries, and a phrase takes time to go by. */
const NEAR = 13;
/**
 * What says something once as Sammy comes past: from how many metres on, how loud, and for how many seconds its kind keeps quiet after that. At the wharf
 * ten ships would blow their horns in twenty seconds, and nobody would hear a single one of them.
 */
export const PASSING: Readonly<Record<string, readonly [reach: number, volume: number, rest: number]>> = {
  dog: [9, 1.3, 2], steam: [4, 0.9, 0], boat: [60, 0.8, 14], foghorn: [90, 0.5, 15], cable: [24, 0.8, 4], tram: [24, 0.65, 4], sealion: [22, 1.2, 6], parrots: [20, 1.4, 6], gulls: [18, 1.1, 7],
};
const CALLS = Object.keys(PASSING);
const LOUD: Readonly<Record<string, number>> = { guitarist: 1.2, drummer: 1.1 };
/** Seconds of music written ahead, enough for a dropped frame or two. */
const AHEAD = 0.12;

/** Buskers, dogs, cable cars and ships' horns, each at its own place along the street. */
export class StreetSound {
  private readonly kit: AudioKit;
  private readonly seats: Seat[] = [];
  /** Dogs that have barked, boats that have blown their horn and manholes that have hissed. */
  private readonly done = new Int32Array(24).fill(-1);
  /** Until when a kind keeps quiet. */
  private readonly quiet = new Map<string, number>();
  private doneAt = 0;
  private readonly take = { take: 0, rate: 1 };
  /** 0..1, how close the nearest musician is. The song's own melody makes room. */
  solo = 0;

  constructor(kit: AudioKit) {
    this.kit = kit;
    const { ctx, out } = kit;
    for (let i = 0; i < 4; i++) {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      const tone = ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = 9000;
      // Older Safari has no panner: everything sits in the middle there.
      const pan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      if (pan) pan.channelCountMode = 'explicit';
      tone.connect(gain);
      if (pan) gain.connect(pan).connect(out);
      else gain.connect(out);
      this.seats.push({ id: -1, kind: '', riff: null, gain, pan: pan && new Glide(pan.pan, 0.01), tone, bright: new Glide(tone.frequency, 120), level: 0, written: -1, grid: null, left: 0, seen: false });
    }
  }

  update(spots: Spots, x: number, height: number, v: number, live: boolean): void {
    const now = this.kit.ctx.currentTime;
    for (const s of this.seats) s.seen = false;
    this.solo = 0;
    for (let i = 0; live && i < spots.count; i++) {
      const p = spots.list[i]!;
      const dx = p.x - x;
      if (p.kind in PASSING && (p.kind !== 'steam' || Math.abs(height) < 3.5)) this.once(p, dx);
      const loud = LOUD[p.kind];
      if (!loud) continue;
      const near = 1 / (1 + (dx * dx + height * height) / (NEAR * NEAR));
      const seat = this.seat(p, near);
      if (!seat) continue;
      seat.seen = true;
      // What lies behind is heard over the shoulder: softer and duller.
      const level = loud * near * (dx < 0 ? 0.8 : 1);
      if (Math.abs(level - seat.level) > 0.004) seat.gain.gain.setTargetAtTime((seat.level = level), now, 0.05);
      seat.pan?.to(clamp(dx / 13, -0.85, 0.85), now, 0.04);
      seat.bright.to((dx < 0 ? 2600 : 5200) + 6000 * near, now, 0.08);
      const closing = (v - p.v) * clamp(dx / 3, -1, 1);
      if (seat.riff) {
        this.solo = Math.max(this.solo, near);
        this.perform(seat, now, 1 + clamp(closing / SOUND, -0.012, 0.012));
      }
    }
    for (const s of this.seats) if (!s.seen && s.id >= 0) this.leave(s, now);
  }

  private seat(p: Spot, near: number): Seat | null {
    let free: Seat | null = null;
    for (const s of this.seats) {
      if (s.id === p.id && s.kind === p.kind) return s;
      if (s.id < 0) free = s;
    }
    if (!free || near < 0.06) return null;
    const riff = RIFFS[p.kind] ?? null;
    if (!riff) return null;
    free.id = p.id;
    free.kind = p.kind;
    free.riff = riff;
    free.grid = null;
    return free;
  }

  private leave(s: Seat, now: number): void {
    if (s.level > 0) {
      s.level = 0;
      s.gain.gain.setTargetAtTime(0, now, 0.08);
      s.left = now;
      return;
    }
    // The seat is free again once nothing can be heard of whoever had it.
    if (now - s.left < 0.6) return;
    s.id = -1;
  }

  /** Writes the next notes of a musician: their own riff, on the beat and the chord of the song. */
  private perform(seat: Seat, now: number, bend: number): void {
    const { grid, zero } = this.kit;
    const riff = seat.riff!;
    if (!grid) return;
    if (seat.grid !== grid) {
      seat.grid = grid;
      seat.written = -1;
    }
    const from = Math.max(Math.floor(grid.stepAt(now - zero)) + 1, seat.written);
    let step = from;
    for (; ; step++) {
      const at = zero + grid.secondsAt(step);
      if (at > now + AHEAD) break;
      const bar = riff.bars[Math.floor(step / 16) % riff.bars.length]!;
      for (const [q, n, vel] of bar) {
        if (q !== ((step % 16) + 16) % 16) continue;
        let take = n;
        let rate = bend;
        if (riff.voice !== 'bucket') {
          const chord = grid.chordAt(step);
          let m = riff.base - 1;
          for (let i = 0; i <= n; i++) m = above(chord, m);
          pitched(NOTES[riff.voice], m, this.take);
          take = this.take.take;
          rate *= this.take.rate;
        }
        this.kit.shot(riff.voice, take, vel, rate, at, seat.tone);
      }
    }
    seat.written = step;
  }

  /** The same course may come again, with the same dogs in the same places. */
  fresh(): void {
    this.done.fill(-1);
    this.quiet.clear();
  }

  /** A dog barks when Sammy comes past, and a boat greets the bridge. */
  private once(p: Spot, dx: number): void {
    const [reach, volume, rest] = PASSING[p.kind]!;
    if (Math.abs(dx) > reach) return;
    const key = (p.id * CALLS.length + CALLS.indexOf(p.kind)) | 0;
    if (this.done.includes(key)) return;
    this.done[this.doneAt++ % this.done.length] = key;
    const now = this.kit.ctx.currentTime;
    if (now < (this.quiet.get(p.kind) ?? 0)) return;
    this.quiet.set(p.kind, now + rest);
    const side = clamp(dx / 13, -0.7, 0.7);
    // The same creature sounds the same every time, and none quite like the next.
    const own = Math.abs(p.id * 7 + (p.id >> 3));
    const { kit } = this;
    if (p.kind === 'steam') return kit.aside('steam', 0, volume, 0.9 + (own % 5) * 0.05, side);
    if (p.kind === 'cable') return kit.aside('cable-bell', own % 2, volume, this.near(NOTES['cable-bell'][0], 0), side);
    if (p.kind === 'tram') return kit.aside('cable-bell', 1, volume, this.near(NOTES['cable-bell'][1], -9), side);
    if (p.kind === 'foghorn') return kit.aside('foghorn', 0, volume, this.root(NOTES.foghorn, 36), side * 0.6);
    if (p.kind === 'sealion') return kit.aside('sealion', own % 3, volume, 0.93 + (own % 8) * 0.02, side);
    if (p.kind === 'parrots' || p.kind === 'gulls') return kit.aside(p.kind, own % 2, volume, 0.94 + (own % 7) * 0.02, side);
    // Not every one of them.
    if (p.id % 3 === 0) return;
    if (p.kind === 'dog') kit.aside('bark', own % 3, volume, 0.94 + (own % 7) * 0.02, side);
    else kit.aside('horn', 0, volume, this.root(NOTES.horn, 41), side);
  }

  /** A horn sounds the root of the chord, so that it belongs. How fast to play it for the first one from `low` upwards. */
  private root(recorded: readonly number[], low: number): number {
    const { grid, zero, ctx } = this.kit;
    const root = grid ? grid.chordAt(grid.stepAt(ctx.currentTime - zero)).root : 0;
    let m = low;
    while (m % 12 !== root) m++;
    pitched(recorded, m, this.take);
    return this.take.rate;
  }

  /** A bell takes the note of the chord that is nearest to its own, `shift` semitones away. */
  private near(recorded: number, shift: number): number {
    const { grid, zero, ctx } = this.kit;
    let d = 12;
    if (!grid) d = 0;
    else for (const n of grid.chordAt(grid.stepAt(ctx.currentTime - zero)).sing) {
      const e = (((n - recorded - shift + 6) % 12) + 12) % 12 - 6;
      if (Math.abs(e) < Math.abs(d)) d = e;
    }
    return 2 ** ((shift + d) / 12);
  }
}

/** A tiled tunnel, made of noise: a few early bounces between the walls, then a tail that loses its highs first. */
export function tunnelRoom(ctx: BaseAudioContext): AudioBuffer {
  const n = Math.round(ctx.sampleRate * 1.3);
  const buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const x = buf.getChannelData(c);
    let low = 0;
    for (let i = 0; i < n; i++) {
      const t = i / ctx.sampleRate;
      const dull = clamp01(0.75 - t * 0.55);
      low += (Math.random() * 2 - 1 - low) * dull;
      x[i] = low * Math.exp(-t / 0.24) * clamp01(t / 0.012) * 0.5;
    }
    for (const [ms, g] of [[11, 0.6], [19, -0.5], [27, 0.42], [38, -0.34], [53, 0.26]] as const) x[Math.round(((ms + c * 1.7) / 1000) * ctx.sampleRate)]! += g;
    // The same energy goes out as comes in; how much of it is heard is up to the mix.
    let sum = 0;
    for (let i = 0; i < n; i++) sum += x[i]! * x[i]!;
    const k = 1 / Math.sqrt(sum);
    for (let i = 0; i < n; i++) x[i]! *= k;
  }
  return buf;
}

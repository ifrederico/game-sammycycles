import { Glide } from './StreetSound.ts';
import { clamp01 } from '../utils/Math.ts';

/** m/s from which on speed is something to listen to: 97 km/h. Nobody in New York ever gets there, so that ride sounds as it always did. */
export const FAST = 27;
/** m/s at which nothing gets any louder: 205 km/h. */
const TOP = 57;
/** 0..1 between the two. */
export const haste = (v: number): number => clamp01((v - FAST) / (TOP - FAST));

/** Seconds of noise, and samples a second. Nobody hears that it comes round: what is done to it never comes at the same time again. */
const NOISE = 3;
const RATE = 24000;
/** How dark it is: 1 would be plain noise. */
const DARK = 0.36;
/** Seconds until the gusts come round at 97 km/h. At twice the speed he is through them in half the time. */
const GUSTS = 12;
/** How often a second cloth flaps then. */
const FLAPS = 10;
/** Seconds of silence after which it is put away. */
const IDLE = 3;

/** Numbers that wander smoothly between -1 and 1 and end where they began: `n` samples with `m` places to go to. */
function wander(n: number, m: number): Float32Array {
  const to = Float32Array.from({ length: m }, () => Math.random() * 2 - 1);
  return Float32Array.from({ length: n }, (_, i) => {
    const k = (i / n) * m, a = Math.floor(k), t = k - a;
    return to[a]! + (to[(a + 1) % m]! - to[a]!) * t * t * (3 - 2 * t);
  });
}

/** How the wind comes. First channel: its gusts, as a share of its strength. Second: a jacket that flaps. Third: only the strongest gusts. */
function gusts(ctx: BaseAudioContext): AudioBuffer {
  const n = RATE / 2;
  const buf = ctx.createBuffer(3, n, RATE);
  const [slow, mid, quick] = [wander(n, 14), wander(n, 42), wander(n, 110)];
  const sway = slow.map((s, i) => Math.exp(0.3 * s + 0.45 * mid[i]! + 0.4 * quick[i]!) - 1);
  buf.getChannelData(0).set(sway);
  buf.getChannelData(2).set(sway.map((s) => Math.max(0, s - 0.15)));
  // Each flap cracks and hangs for a moment. None is as strong as the last, and they come in bunches.
  const flap = new Float32Array(n), count = GUSTS * FLAPS, long = n / count;
  for (let k = 0; k < count; k++) {
    const at = Math.floor((k + 0.5 * Math.random()) * long), strong = (0.35 + 0.65 * Math.random()) * clamp01(0.75 + 0.9 * mid[at]!);
    for (let i = 0; i < long * 1.4; i++) flap[(at + i) % n]! += strong * Math.min(1, i / (long * 0.1)) * Math.exp(-i / (long * 0.3));
  }
  buf.getChannelData(1).set(flap);
  return buf;
}

/**
 * The wind of speed. The one from the file (`amb-wind`) is a soft push of air and says no more than that he moves. This one says how fast: it grows with
 * every km/h up to 205, its voice goes up with it, it comes in gusts, and when it gets dangerous his jacket flaps and something on the bicycle begins to howl.
 * All of it is noise made here, so nobody has to fetch anything, and nothing runs while he is slow.
 */
export class Gale {
  private readonly ctx: BaseAudioContext;
  private readonly noise: AudioBuffer;
  private readonly gusts: AudioBuffer;
  private readonly bands: { readonly tone: BiquadFilterNode; readonly hz: Glide; readonly level: Glide }[];
  /** All of it, and how much it sways. */
  private readonly all: GainNode;
  private readonly sway: GainNode;
  private readonly depth: Glide;
  /** What the gusts and the flaps go to. */
  private readonly split: ChannelSplitterNode;
  private running: { readonly air: AudioBufferSourceNode; readonly pace: AudioBufferSourceNode; readonly through: Glide } | null = null;
  private heard = 0;

  constructor(ctx: BaseAudioContext, out: AudioNode) {
    this.ctx = ctx;
    this.noise = ctx.createBuffer(2, NOISE * RATE, RATE);
    // Each ear has a wind of its own, darker than plain noise. It starts a little before the beginning, so that the end fits.
    for (let c = 0; c < 2; c++) {
      const x = Float32Array.from({ length: NOISE * RATE }, () => Math.random() * 2 - 1);
      let y = 0;
      for (const v of x.subarray(-99)) y += (v - y) * DARK;
      this.noise.getChannelData(c).set(x.map((v) => (y += (v - y) * DARK)));
    }
    this.gusts = gusts(ctx);
    const gain = (to: AudioNode | AudioParam, value: number): GainNode => {
      const g = ctx.createGain();
      g.gain.value = value;
      g.connect(to as AudioNode);
      return g;
    };
    // Nobody rides well for a noise: where the notes of the stars and of the landings are, it leaves them room.
    const room = ctx.createBiquadFilter();
    room.type = 'peaking';
    room.frequency.value = 1450;
    room.Q.value = 0.7;
    room.gain.value = -7;
    room.connect(out);
    this.all = gain(room, 1);
    this.split = ctx.createChannelSplitter(3);
    this.bands = BANDS.map(({ q, from }) => {
      const level = gain(this.all, 0);
      const tone = ctx.createBiquadFilter();
      tone.type = 'bandpass';
      // A new pitch a few hundred times a second is enough for noise, and a third cheaper than one for every sample.
      tone.frequency.automationRate = 'k-rate';
      tone.Q.value = q;
      if (from === undefined) tone.connect(level);
      else {
        // Silent until the gusts or the flaps open it.
        const gate = gain(level, 0);
        tone.connect(gate);
        this.split.connect(gate.gain, from);
      }
      return { tone, hz: new Glide(tone.frequency, 12), level: new Glide(level.gain, 0.002) };
    });
    this.sway = gain(this.all.gain, 0);
    this.depth = new Glide(this.sway.gain, 0.01);
    this.split.connect(this.sway, 0);
  }

  /** Every frame: how fast the air goes past him, how dangerous that is (0..1), and how much of it reaches his ears. */
  blow(v: number, danger: number, open: number, now: number, time: number): void {
    // Most of it comes early: between 100 and 150 he has to hear every slope.
    const h = haste(v);
    const fast = 0.85 * h ** 0.7 + 0.15 * h ** 4;
    const on = fast > 0 && open > 0;
    if (on) this.heard = now;
    if (!this.running) {
      if (!on) return;
      this.start(now, v);
    } else if (now - this.heard > IDLE) return this.stop();
    this.bands.forEach((b, i) => {
      const { hz, loud } = BANDS[i]!;
      b.hz.to(hz * v, now, 0.08);
      b.level.to(open * loud(fast, danger), now, time);
    });
    this.depth.to(0.7 * fast + 0.25 * danger, now, 0.2);
    this.running!.through.to(this.pace(v), now, 0.2);
  }

  /** A single one: over the top of a hill, or when the road has him back. `strong` is 0..1, `wait` seconds until it comes. */
  gust(strong: number, now: number, wait = 0): void {
    if (!this.running || strong < 0.05) return;
    const { gain } = this.all;
    const at = now + wait;
    gain.cancelScheduledValues(at);
    gain.setTargetAtTime(1 + strong, at, 0.045);
    gain.setTargetAtTime(1, at + 0.13, 0.2);
  }

  private pace(v: number): number {
    return (this.gusts.duration / GUSTS) * Math.max(1, v / FAST);
  }

  private start(now: number, v: number): void {
    const { ctx } = this;
    const loop = (buffer: AudioBuffer, rate: number): AudioBufferSourceNode => {
      const s = ctx.createBufferSource();
      s.buffer = buffer;
      s.loop = true;
      s.playbackRate.value = rate;
      s.start(now, Math.random() * buffer.duration);
      return s;
    };
    const air = loop(this.noise, 1), pace = loop(this.gusts, this.pace(v));
    for (const b of this.bands) air.connect(b.tone);
    pace.connect(this.split);
    this.running = { air, pace, through: new Glide(pace.playbackRate, 0.001) };
  }

  private stop(): void {
    for (const s of [this.running!.air, this.running!.pace]) {
      s.stop();
      s.disconnect();
    }
    this.running = null;
  }
}

/** What it is made of: `hz` for each m/s, how narrow, and how loud. `from`: what lets it through, a channel of `gusts`. */
interface Band { readonly hz: number; readonly q: number; readonly from?: 1 | 2; loud(fast: number, danger: number): number }
const BANDS: readonly Band[] = [
  // What pushes against his chest.
  { hz: 6, q: 0.6, loud: (fast, danger) => 0.4 * fast + 0.06 * danger },
  // The roar in his ears.
  { hz: 12, q: 0.9, loud: (fast, danger) => 0.34 * fast + 0.05 * danger },
  // Air that is torn.
  { hz: 78, q: 0.8, loud: (fast, danger) => 0.34 * fast + 0.06 * danger },
  // The jacket.
  { hz: 60, q: 0.9, from: 1, loud: (_, danger) => 0.55 * danger ** 1.5 },
  // Every tube of the bicycle has a note at that speed. One hears it in the strongest gusts only.
  { hz: 13, q: 14, from: 2, loud: (_, danger) => 0.5 * danger ** 1.5 },
];

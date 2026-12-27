import { PLAYERS, arrange, turned, type Levels, type Night, type Part, type Player, type Sheet } from './Arrangement.ts';
import { AMBIENCE, KITS, SFX, SFX_LOOPS, SONGS, type LoopAsset } from './AudioManifest.ts';
import { LAST_STRETCH, RideOutSound, type Evening } from './AudioRideOut.ts';
import { CHARTS, JINGLES, NOTES, type ChordSpot } from './MusicChart.ts';
import { FAST, Gale, haste } from './Gale.ts';
import { BAR, Climb, Row, SongGrid, above, agrees, below, fit, pitched, type Cue } from './Music.ts';
import type { Settings } from './Storage.ts';
import { moodOf } from '../art/rideout/street/Hours.ts';
import type { Landing } from '../physics/BicyclePhysics.ts';
import { PHYSICS } from '../physics/PhysicsConfig.ts';
import type { Happening } from '../rideout/Contract.ts';
import { Fader, Glide, Spots, StreetSound, tunnelRoom } from './StreetSound.ts';
import { clamp, clamp01, damp } from '../utils/Math.ts';

export type SongId = keyof typeof SONGS;
export type AmbienceId = keyof typeof AMBIENCE;

/** Which song plays in which neighbourhood. */
export const STAGE_SONGS: readonly SongId[] = [
  'williamsburg', 'bridge', 'downtown', 'park', 'uptown', 'park', 'uptown', 'neon', 'midnight', 'williamsburg',
];

const STAGE_AMBIENCE: readonly Partial<Record<AmbienceId, number>>[] = [
  { city: 0.7, park: 0.2 }, { river: 0.9, city: 0.15 }, { surf: 1, city: 0.2 }, { park: 1 }, { city: 0.6, crowd: 0.5 },
  { park: 0.6, wind: 0.4 }, { city: 0.7, crowd: 0.5 }, { crowd: 0.9, city: 0.7 }, { river: 1 }, { river: 0.8, crowd: 0.3 },
];

/** The song of the ride-out has a part for every section of the street, and one for the last metres before the river. */
const PARTS: Readonly<Record<Part, SongId>> = { harlem: 'rideout', park: 'rideout-park', square: 'rideout-square', sunset: 'rideout-sunset', finale: 'rideout-finale' };
const LAST = 300;
/** Seconds of its count-in, which is one bar, and of the drums that lead from one part into the next. */
const COUNT = 1.92;
const FILL = 0.96;
/** The tunes have two halves of so many bars. */
const HALF = 8;
/** Seconds after the last bar line until the last chord has rung out: at home in time, and too late. */
const RINGS = { home: 4.4, late: 3.2 } as const;
/** How much louder the band plays on the title, where it has the street to itself, and how much more of its middle (dB): a phone has nothing else to play it with. */
const ALONE = 1.06;
const CLOSE = 6.5;
/** On the hills more of the band plays at once than in New York. This is what makes both equally loud. */
const HILLS = 0.9;
/** How much of that it leaves to the wind when it gets dangerous. */
const YIELDS = 0.22;

/** No road under the wheels, no bass: how far up the band is cut (Hz) on the road, and how many octaves more at the top of a big jump. */
const FLOOR = 20;
const LIFT = 3.6;
/**
 * Once he has a hill behind him the band holds its breath: only what is below `below` Hz is left of it, and the wind. The moment his wheels touch, everybody is back. It takes
 * `least` seconds of flight that are still to come, and as many as `rest` since the last time: a silence that comes every time is a habit. `OPEN`: all of the band.
 */
const HELD = { below: 190, least: 0.38, rest: 14, in: 0.05, out: 0.006, hush: 0.65, wind: 0.5 } as const;
const OPEN = 20000;
/** So many metres before the best he has ever done, the band begins to feel it. */
const NEARLY = 300;

/** Seconds into every song file at which the first bar begins. */
const DOWNBEAT = 0.5;
/** Seconds by which Apple's decoder is late with files at half the usual rate. One can tell by their length: it leaves the padding in. */
const APPLE = 576 / 22050;
/** Those without whom no song begins. */
const STEMS = ['bed', 'beat', 'lead'] as const;
/** The band has not decided yet how loud to play. */
const NEVER = -1e6;

/** Nothing goes over this, however many things happen at once: a small speaker rattles there, and an encoder crackles. */
const ROOF = 0.85;
const roof = (): Float32Array<ArrayBuffer> => {
  const from = 0.62, n = 2048;
  const out = new Float32Array(n + 1);
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * 2 - 1, a = Math.abs(x);
    out[i] = a <= from ? x : Math.sign(x) * (from + (ROOF - from) * Math.tanh((a - from) / (ROOF - from)));
  }
  return out;
};

type LoopId = keyof typeof SFX_LOOPS;

/** What the tyres roll on: a kind of road, or a kind of platform. */
const TYRES: Readonly<Record<string, LoopId>> = {
  bridge: 'tire-plank', cobble: 'tire-cobble', park: 'tire-gravel', wet: 'tire-wet', rail: 'tire-rail',
  scaffold: 'tire-plank', plank: 'tire-plank', ramp: 'tire-plank', kicker: 'tire-plank', cable: 'tire-plank',
};
const TYRE_LOOPS = ['tire', 'tire-cobble', 'tire-plank', 'tire-gravel', 'tire-wet', 'tire-snow', 'tire-rail'] as const;
/** How far the springs of the bicycle are down so many seconds after a landing: most of all after a sixteenth of a second, as one sees them, and then a little too far up. */
const SPRING = (t: number): number => (t < 0.9 ? Math.exp(-t / 0.12) * Math.sin((t * Math.PI) / 0.15) * 1.7 : 0);
/** Below this push on the pedals the chain hangs loose and the hub ticks. Above the other one it takes all the breath he has. */
const ROLLS = 0.35;
const SPRINTS = 1.12;

/** Big moments with a tune of their own: the band steps back for so many seconds. */
const FANFARES: Readonly<Record<string, number>> = {
  'new-best': 2.6, 'game-over': 2.2, stage: 1.1, unlock: 1.2, helmet: 1.1, 'bell-golden': 1.1, 'trick-double': 0.5, postcard: 0.7,
};
/**
 * Who leads, and how far all others step back for it (dB): the band as a whole; its middle, where voices and bells are, and all that a phone can play;
 * and whatever is left of the story before. Then the seconds they take to get out of the way, and to come back. Room that has been made beforehand is
 * room the limiter does not have to make: one would hear it breathe.
 */
const LEADS = {
  /** Somebody lifts a hand against him. */
  threat: [-3, -7, -6, 0.08, 0.2],
  /** Something hits somebody. */
  blow: [-4.5, -4, -9, 0.02, 0.16],
  /** Something enormous hits somebody. The band recoils, and is a moment late. */
  smash: [-9, -4, -9, 0.012, 0.2],
  /** A bell from behind, a door that opens. */
  warning: [-2, -7, -8, 0.015, 0.22],
  /** Something nice, or somebody who has something to say. */
  word: [-0.5, -6, 0, 0.02, 0.25],
} as const;
export type Lead = keyof typeof LEADS;
/** What leads as soon as it is heard, and for how many seconds. */
const LEADING: Readonly<Record<string, readonly [Lead, number]>> = {
  'ro-raise': ['threat', 0.45], 'ro-shove': ['blow', 0.1], 'ro-paper': ['blow', 0.12], 'ro-bread': ['blow', 0.14], 'ro-umbrella': ['smash', 0.2], 'ro-fish': ['smash', 0.26], 'ro-noodle': ['blow', 0.2],
  'ro-splash': ['blow', 0.14], 'ro-bump': ['smash', 0.3], 'ro-bell': ['warning', 0.45], 'ro-door': ['warning', 0.45], 'ro-horn': ['warning', 0.35], 'ro-lap': ['warning', 1],
  'ro-steal': ['word', 0.6], 'ro-pick': ['word', 0.3], 'ro-place': ['word', 0.3], 'ro-cheer': ['word', 0.8], 'ro-whoa': ['word', 0.45], 'ro-oof': ['word', 0.2], 'ro-eww': ['word', 0.4],
  'ro-yum': ['word', 0.4], 'ro-break': ['word', 0.3], 'ro-swing': ['word', 0.15], boost: ['word', 0.5], coffee: ['word', 0.3], pizza: ['word', 0.3],
};
/** What accompanies a story, and is over with it: the bicycle, and what people say. Everything else stands in front. */
const ALONG: ReadonlySet<string> = new Set([
  'rattle', 'wheel-up', 'wheel-down', 'land-soft', 'land-hard', 'pedal', 'breath', 'clatter', 'carton', 'pigeons', 'toss', 'hop', 'launch', 'splash',
  'ro-oof', 'ro-eww', 'ro-whoa', 'ro-break', 'ro-cheer', 'ro-close', 'ro-yum', 'ro-dizzy',
]);
/** Seconds after which nothing of a story can be heard any more. */
const FORGOTTEN = 3;
const dB = (v: number): number => 10 ** (v / 20);

/** Sounds of the street. The ride does not wait for them. */
const STREET: ReadonlySet<string> = new Set(['guitar', 'bucket', 'horn', 'bark', 'foghorn', 'cable-bell', 'sealion', 'parrots', 'gulls']);
/** What the first second after the first touch may need. */
const WELCOME = ['menu-ok', 'go', 'tire-rail', 'freewheel'] as const;
/**
 * The files have two channels because Apple's decoder counts on it (see tools/audio/render.ts), but most sounds come from the middle and say the same in both.
 * It is enough to keep one of them: that saves more than a quarter of all memory.
 */
function narrow(ctx: BaseAudioContext, buf: AudioBuffer): AudioBuffer {
  if (buf.numberOfChannels !== 2) return buf;
  const left = buf.getChannelData(0), right = buf.getChannelData(1);
  for (let i = 0; i < left.length; i += 61) if (left[i] !== right[i]) return buf;
  const one = ctx.createBuffer(1, buf.length, buf.sampleRate);
  one.getChannelData(0).set(left);
  return one;
}
/** Only the ride-out needs these. They are fetched when somebody opens it, and not before. */
const guest = (name: string): boolean => name.startsWith('ro-');
/** No more than this many of the same sound at once. */
const VOICES = 3;
const NOTE_VOICES = 7;

/** What the street musicians need from the engine. */
export interface AudioKit {
  readonly ctx: BaseAudioContext;
  readonly out: AudioNode;
  /** The song that is playing, and when its first downbeat was. */
  readonly grid: SongGrid | null;
  readonly zero: number;
  buffer(name: string, take: number): AudioBuffer | null;
  shot(name: string, take: number, volume: number, rate: number, at: number, to: AudioNode): void;
  aside(name: string, take: number, volume: number, rate: number, side: number): void;
}

/** What the ride sounds like right now. */
export interface RideSound {
  riding: boolean;
  /** Nobody rides yet: the band has the street to itself. */
  alone: boolean;
  speed: number;
  /** 0..1, how dangerous that speed is. */
  danger: number;
  grounded: boolean;
  /** How hard he pushes the pedals: 0 rolls, 1 rides hard, up to 1.5 sprints. */
  push: number;
  /** Half turns of the cranks. At every whole number a foot comes over the top and pushes: the right one at even numbers. */
  crank: number;
  /** 0..1, wind and height. */
  air: number;
  boosting: boolean;
  /** 1..10. */
  multiplier: number;
  under: boolean;
  rain: number;
  paused: boolean;
  /** 0..1, how loud the band plays. */
  energy: number;
  /** Metres along the course and above the road, and metres per second upwards. */
  x: number;
  height: number;
  vy: number;
  airTime: number;
  /** This flight has already been worth something: a hill lies behind him, or he has been all the way round. */
  feat: boolean;
  /** Metres to the best he has ever done. */
  ahead: number;
  /** The kind of road or platform under the wheels. */
  surface: string;
  /** 0..1, water and snow lying on the road. */
  wet: number;
  snow: number;
}

interface Loop {
  source: AudioBufferSourceNode;
  gain: GainNode;
  want: number;
  rate: number;
}

/** A sound that goes on for as long as it is wanted. Nothing runs while it is silent. */
interface Sustained {
  asset: LoopAsset;
  to: AudioNode;
  loop: Loop | null;
  quietSince: number;
}

interface Song {
  id: SongId;
  group: GainNode;
  stems: Partial<Record<Player, Loop>>;
  /** What is planned for it tonight, and the bar in which that begins. The songs of the hills listen to the ride alone. */
  sheet: Sheet | null;
  first: number;
  /** From when it is the one to follow, until when, and when the last of it has died away. */
  from: number;
  until: number;
  gone: number;
  grid: SongGrid;
  /** When the first downbeat was. */
  zero: number;
  /** The bar up to which the band knows how loud to play. */
  bar: number;
}

const NOBODY = new Spots();

/**
 * Three stems per song follow the ride: the bed always plays, the beat comes in as Sammy picks up speed
 * and the lead joins when the combo does. Everything degrades quietly; without sound files the game is
 * simply silent.
 *
 * The ride plays along: what Sammy does well is answered by notes of the chord the song is on, on its beat
 * (see Music.ts). The hit itself is always heard at once; only the notes wait, for less than a sixteenth.
 *
 * The ride-out has a band of its own, with a plan for every evening (see Arrangement.ts).
 */
export class Audio implements AudioKit {
  private context: AudioContext | null = null;
  private readonly buses = {} as Record<'master' | 'music' | 'effects' | 'ambience', GainNode>;
  private tone!: BiquadFilterNode;
  /** What the band goes through: steps back for whatever leads, all of it and its middle, and loses its weight in the air. */
  private dip!: GainNode;
  private gap!: BiquadFilterNode;
  private room!: Fader;
  private middle!: Fader;
  private weight!: Glide;
  private veil!: Glide;
  /** What accompanies the story of the moment, and what is left of those before it. */
  private story!: GainNode;
  private told = false;
  private readonly past: { readonly node: GainNode; readonly gone: number }[] = [];
  /** Steps forward while nobody rides. */
  private front!: Glide;
  private windTone!: BiquadFilterNode;
  private muffle!: Glide;
  private windOpen!: Glide;
  private gale!: Gale;
  private echo!: Glide;
  private street: StreetSound | null = null;
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly loading = new Map<string, Promise<AudioBuffer | null>>();
  private readonly turn = new Map<string, number>();
  private readonly lastPlayed = new Map<string, number>();
  private readonly loops = new Map<string, Sustained>();
  private readonly voices = new Map<string, number>();
  private songs: Song[] = [];
  private wanted: SongId | null = null;
  private settings: Settings;
  private smooth = 0;
  /** How much more there is behind the band, 0..1: it follows the danger as slowly as `smooth` follows the ride. */
  private drive = 0;
  /** Nobody rides yet, and the band has the street to itself. */
  private solo = true;
  /** The foot that pushed last, and how often he has breathed. */
  private foot = 0;
  private breaths = 0;
  private stage = 0;
  private hushed = false;
  /** How fast the freehub turns: the wheel keeps spinning in the air. */
  private wheel = 0;
  /** How dangerous it was a frame ago and how fast (both 0..1), how steeply he has just gone up, and whether he had the road under him. */
  private danger = 0;
  private haste = 0;
  /** The speed his ears have got used to. What a slope gives him on top of it sounds like more than it is. */
  private used = 0;
  private rise = 0;
  private road = true;
  /** When he came down last, how much that shook the bicycle (0..1), and seconds until it rattles again. */
  private down = -9;
  private shock = 0;
  private loose = 0;
  private muffledUntil = 0;
  private readonly row = new Row(67, 95, 23);
  /** How many perfect landings there have been: no two in a row are coloured in the same way. */
  private colour = 0;
  /** The band holds its breath, and from when on it may do so again. */
  private holds = false;
  private rested = 0;
  private readonly sparkle = new Climb(82, 101);
  private starAt = -1;
  private readonly cue: Cue = { wait: 0, step: 0 };
  private readonly bend = { take: 0, rate: 1 };
  /** The sounds of the ride-out are wanted. */
  private guests = false;
  private readonly crew = new RideOutSound({
    from: (name, volume, rate, side, near, take, later) => this.from(name, volume, rate, side, near, take, later),
    play: (name, volume, rate, later) => this.play(name, volume, rate, undefined, undefined, undefined, later),
    climb: (place, won) => this.mount(place, won),
    swell: (name, lead, hold) => this.swell(name, lead, hold),
    lead: (who, hold) => this.lead(who, hold),
    fall: () => this.fall(),
  });
  /** Background noises of the ride-out, in place of those of the neighbourhood. */
  private scenery: Partial<Record<AmbienceId, number>> | null = null;
  /** Up to which sixteenth of which song the drums of the last metres have been written. */
  private readonly drummed = { song: null as Song | null, step: 0 };
  /** Sounds waiting to be told to the outside, for tests. */
  played = 0;

  constructor(settings: Settings) {
    this.settings = settings;
  }

  // ------------------------------------------------------------------ what the street needs to know

  get ctx(): BaseAudioContext {
    return this.context!;
  }

  get out(): AudioNode {
    return this.buses.ambience;
  }

  private get band(): Song | null {
    const now = this.context?.currentTime ?? 0;
    for (let i = this.songs.length - 1; i >= 0; i--) {
      const s = this.songs[i]!;
      if (s.from <= now && now < s.until) return s;
    }
    return null;
  }

  get grid(): SongGrid | null {
    return this.band?.grid ?? null;
  }

  get zero(): number {
    return this.band?.zero ?? 0;
  }

  buffer(name: string, take: number): AudioBuffer | null {
    return this.buffers.get(SFX[name]?.files[take] ?? '') ?? null;
  }

  /** A song has been asked for. */
  get playing(): boolean {
    return this.wanted !== null && this.context !== null;
  }

  get awake(): boolean {
    return this.context?.state === 'running';
  }

  /** Pictures go by, but the clock of the sound stands still: since when, in seconds, and where. */
  private still = 0;
  private clock = -1;

  /** Must be called from a key press or a touch: browsers keep pages silent until then. */
  wake(): void {
    if (this.hushed) return;
    if (!this.context) {
      try {
        this.build(new AudioContext({ latencyHint: 'interactive' }));
      } catch {
        // Half an engine is worse than none.
        this.context = null;
        this.hushed = true;
        return;
      }
    }
    const ctx = this.context!;
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    else if (this.still > 0.4) {
      // After a call or another app an iPhone may say that all is well while its clock stands still. Then only sleeping and waking up again helps.
      this.still = 0;
      void ctx.suspend().then(() => ctx.resume()).catch(() => {});
    }
  }

  /** A page nobody is looking at makes no noise. When somebody comes back to it, the sound does so softly. */
  sleep(on: boolean): void {
    const ctx = this.context;
    if (!ctx) return;
    if (!on) {
      const { gain } = this.buses.master;
      gain.cancelScheduledValues(ctx.currentTime);
      gain.setValueAtTime(0, ctx.currentTime);
      this.applyVolumes(0.12);
    }
    void (on ? ctx.suspend() : ctx.resume()).catch(() => {});
  }

  private build(ctx: AudioContext): void {
    this.context = ctx;
    const gain = (to: AudioNode, v = 1): GainNode => {
      const g = ctx.createGain();
      g.gain.value = v;
      g.connect(to);
      return g;
    };
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -9;
    limit.knee.value = 9;
    limit.ratio.value = 8;
    limit.attack.value = 0.004;
    limit.release.value = 0.16;
    const cap = ctx.createWaveShaper();
    cap.curve = roof();
    cap.oversample = '2x';
    limit.connect(cap).connect(ctx.destination);
    this.buses.master = gain(limit, 0);
    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 18000;
    this.tone.connect(this.buses.master);
    this.gap = ctx.createBiquadFilter();
    this.gap.type = 'peaking';
    this.gap.frequency.value = 1700;
    this.gap.Q.value = 0.6;
    this.gap.connect(this.tone);
    this.middle = new Fader(this.gap.gain, 0);
    const weight = ctx.createBiquadFilter();
    weight.type = 'highpass';
    weight.frequency.value = FLOOR;
    weight.connect(this.gap);
    this.weight = new Glide(weight.frequency, 3);
    this.dip = gain(weight);
    this.room = new Fader(this.dip.gain, 1);
    const front = gain(this.dip);
    this.front = new Glide(front.gain, 0.01);
    const veil = ctx.createBiquadFilter();
    veil.type = 'lowpass';
    veil.frequency.value = OPEN;
    veil.connect(front);
    this.veil = new Glide(veil.frequency, 1);
    this.buses.music = gain(veil);
    this.buses.ambience = gain(this.tone);
    this.buses.effects = gain(this.buses.master);
    this.story = gain(this.buses.effects);
    this.windTone = ctx.createBiquadFilter();
    this.windTone.type = 'lowpass';
    this.windTone.frequency.value = 600;
    this.windTone.Q.value = 0.4;
    this.windTone.connect(this.buses.ambience);
    this.gale = new Gale(ctx, this.buses.ambience);
    const room = ctx.createConvolver();
    room.normalize = false;
    room.buffer = tunnelRoom(ctx);
    room.connect(this.buses.master);
    const send = gain(room, 0);
    this.buses.effects.connect(send);
    this.echo = new Glide(send.gain, 0.01);
    this.muffle = new Glide(this.tone.frequency, 25);
    this.windOpen = new Glide(this.windTone.frequency, 40);
    // Whoever pans or squeezes something further on gets two channels, whether the sound has one or two of them.
    for (const bus of Object.values(this.buses)) bus.channelCountMode = 'explicit';
    this.street = new StreetSound(this);
    this.applyVolumes(0.02);
    void this.warmUp();
  }

  private async warmUp(): Promise<void> {
    const files = (later: boolean): string[] => Object.keys(SFX).filter((k) => !guest(k) && STREET.has(k) === later).flatMap((k) => SFX[k]!.files);
    if (this.guests) void this.fetchGuests();
    // The song has been fetched while nobody had touched the page yet. Then come the short sounds: the first landing should already be heard.
    if (this.wanted && !this.scenery) this.song(this.wanted);
    for (const id of Object.keys(SFX_LOOPS) as LoopId[]) if (!guest(id)) this.addLoop(id, SFX_LOOPS[id], this.buses.effects);
    await Promise.all(files(false).map((f) => this.load(f)));
    for (const id of Object.keys(AMBIENCE) as AmbienceId[]) {
      const a = AMBIENCE[id];
      if (await this.load(a.file)) this.addLoop(`amb-${id}`, a, id === 'wind' ? this.windTone : this.buses.ambience);
    }
    for (const f of files(true)) await this.load(f);
  }

  // ------------------------------------------------------------------ the ride-out

  /** Somebody may ride out soon: fetches the sounds that only that needs. Asking twice costs nothing. */
  openRideOut(): void {
    if (this.guests) return;
    this.guests = true;
    if (this.context) void this.fetchGuests();
  }

  private async fetchGuests(): Promise<void> {
    this.addLoop('ro-scrape', SFX_LOOPS['ro-scrape'], this.buses.effects);
    await Promise.all(Object.keys(SFX).filter(guest).flatMap((k) => SFX[k]!.files).map((f) => this.load(f)));
    // Which bass it takes depends on the evening, and nobody may have opened one yet.
    for (const [k, { file }] of this.cast('harlem')) if (this.tonight || (k !== 'bed' && k !== 'other')) void this.load(file);
  }

  /** Every frame of a ride-out, in place of `update`: wind, tyres, band, crowd and birds all follow from what is going on. */
  along(scene: Evening, dt: number, paused: boolean): void {
    this.openRideOut();
    this.scenery = this.crew.air;
    if (!this.awake) return;
    this.crew.follow(scene, dt, paused);
    this.conduct(scene, paused);
    this.update(this.crew.ride, dt);
  }

  /** What tells the ears that a part begins: the count before the green light and the shout that follows, or the drums before a new one. */
  private heralds: AudioBufferSourceNode[] = [];
  private entered = -1;
  /** The ride that is on, what the band has planned for that evening, and where along the street each part of it begins. */
  private tonight: Evening | null = null;
  private night: Night = arrange(1, 'gold');
  private route: readonly { readonly part: Part; readonly from: number }[] = [];
  /** When the last chord of the song has rung out. 0: it has not been played yet. */
  private over = 0;

  private plan(scene: Evening): void {
    const { evening: { n, seed }, course } = scene;
    this.tonight = scene;
    this.night = arrange(n, moodOf(n, seed));
    this.route = [...course.sections.map((s) => ({ part: s.id, from: s.from })), { part: 'finale' as const, from: course.length - LAST }];
    this.over = 0;
    this.hold();
  }

  /**
   * The band of the ride-out. At the red light it comes out of somebody's loudspeaker, in time for its first bar to fall on the green.
   * After that every section of the street has a part of its own, and they change on the bar line nearest to the border. The last one ends
   * where he crosses the line (see `close`).
   */
  private conduct(scene: Evening, paused: boolean): void {
    const now = this.context!.currentTime;
    const { sammy, phase, t } = scene;
    const song = this.band;
    if (scene !== this.tonight) this.plan(scene);
    const { route } = this;
    if (phase === 'wait') {
      const green = now - t;
      const zero = green - this.opening('harlem') * COUNT;
      this.wanted = PARTS.harlem;
      if (paused) return this.hold();
      if (!this.got('harlem')) return;
      // The light keeps the time of the game, which may stop or stumble; the song does not.
      if (now - this.entered > 0.4 && (song?.id !== PARTS.harlem || Math.abs(song.zero - zero) > 0.05)) {
        this.hold();
        for (const s of this.songs) if (s.until > now) this.leave(s, now, song?.id === PARTS.harlem ? 0.03 : 0.2);
        this.enter('harlem', green, 'light');
      }
      if (!this.heralds.length && -t < COUNT + 0.05) {
        // Whoever starts over has less than a bar to wait: then it is three beats, or two.
        const beat = COUNT / 4;
        const skip = Math.max(0, Math.ceil((COUNT + t) / beat - 0.05)) * beat;
        const late = Math.max(0, COUNT + t - skip);
        if (skip < COUNT) this.announce('ro-count', 0, green - COUNT + skip, this.buses.effects, skip + late);
        this.announce('ro-go', 0, green, this.buses.effects);
      }
      return;
    }
    if (paused) return;
    if (this.over) {
      // Ready for the next ride. While somebody reads the results, the loudspeaker from the red light is on again.
      if (this.got('harlem', true) && phase === 'over' && now > this.over && !this.songs.length) this.enter('harlem', now + 0.1, 'radio');
      return;
    }
    let k = song ? route.length - 1 : -1;
    while (k >= 0 && PARTS[route[k]!.part] !== song!.id) k--;
    if (k < 0) {
      // The files came late: straight into the bar where he is.
      let here = 0;
      while (here < route.length - 1 && sammy.z >= route[here + 1]!.from) here++;
      const { part } = route[here]!;
      this.wanted = PARTS[part];
      if (!this.got(part) || this.songs.some((s) => s.id === PARTS[part])) return;
      for (const s of this.songs) if (s.until > now) this.leave(s, now, 0.2);
      this.enter(part, now + 0.1);
      return;
    }
    // The next part is fetched on the way, but not while the light turns green.
    const next = route[k + 1];
    if (!next || song!.until < Infinity || sammy.z < route[k]!.from + 60 || !this.got(next.part)) return;
    const { grid, zero } = song!;
    const bar = zero + grid.secondsAt(Math.ceil(grid.stepAt(now + FILL + 0.03 - zero) / BAR) * BAR);
    if (now + (next.from - sammy.z) / Math.max(5, sammy.v) > bar + (grid.sixteenth * BAR) / 2) return;
    this.wanted = PARTS[next.part];
    this.enter(next.part, bar);
    this.leave(song!, bar - 0.012, 0.045);
    this.hold();
    this.announce('ro-turn', k % SFX['ro-turn']!.files.length, bar - FILL, this.buses.music);
  }

  /** Across the line. The band plays this bar to its end and then the last one, and that is on the bar line, too. Nothing hangs over. */
  private close(made: boolean): void {
    const now = this.context!.currentTime;
    const song = this.band;
    let at = now + 0.05;
    this.hold();
    if (song && this.settings.music) at = song.zero + song.grid.secondsAt(Math.ceil(song.grid.stepAt(now + 0.1 - song.zero) / BAR) * BAR);
    for (const s of [...this.songs]) {
      if (s.from > at) this.drop(s);
      else if (s.until > at) this.leave(s, at - 0.012, 0.025);
    }
    if (song && at - now > FILL) this.announce('ro-turn', 1, at - FILL, this.buses.music);
    this.announce(made ? 'ro-finish' : 'ro-late', 0, at, this.buses.effects);
    this.wanted = PARTS.harlem;
    this.over = at + (made ? RINGS.home : RINGS.late);
  }

  private announce(name: string, take: number, at: number, to: AudioNode, skip = 0): void {
    const src = this.shot(name, take, 1, 1, at, to, skip);
    if (src) this.heralds.push(src);
  }

  /** The bar with which a part begins tonight. */
  private opening(part: Part): number {
    return this.night[part].second ? HALF : 0;
  }

  /** Who is needed for a part tonight. */
  private cast(part: Part): [Player, LoopAsset][] {
    const { tune, chords, drums } = this.night[part];
    const { bed, other, beat, lead, riff } = SONGS[PARTS[part]].stems;
    const all: [Player, LoopAsset][] = [['beat', beat], ['lead', lead], ['soft', KITS.soft], ['top', KITS.top]];
    if (!other || chords.includes('a')) all.unshift(['bed', bed]);
    if (other && chords.includes('b')) all.unshift(['other', other]);
    if (riff && tune.includes('r')) all.push(['riff', riff]);
    if (drums.includes('k')) all.push(['skip', KITS.skip]);
    return all;
  }

  /**
   * Starts a part of the ride-out so that a bar begins at `on`. If that is a green `light`, it is there at once, but out of a loudspeaker
   * until then. The `radio` is the same loudspeaker, further away.
   */
  private enter(part: Part, on: number, how: 'street' | 'light' | 'radio' = 'street'): void {
    const ctx = this.context!;
    const now = ctx.currentTime;
    const id = PARTS[part];
    const sheet = this.night[part];
    const first = this.opening(part);
    const zero = on - first * COUNT;
    const at = how === 'light' ? now + 0.02 : on - 0.02;
    const group = ctx.createGain();
    const { gain } = group;
    if (how !== 'street') {
      // Tinny: no bass and no air. A phone can play that, too.
      const cone = ctx.createBiquadFilter(), box = ctx.createBiquadFilter();
      cone.type = 'lowpass';
      cone.Q.value = 1.1;
      cone.frequency.setValueAtTime(1500, now);
      box.type = 'highpass';
      box.Q.value = 1.1;
      box.frequency.setValueAtTime(460, now);
      group.connect(cone).connect(box).connect(this.buses.music);
      gain.value = 0;
      if (how === 'light') {
        cone.frequency.setValueAtTime(1500, Math.max(now, on - COUNT));
        cone.frequency.exponentialRampToValueAtTime(3600, on - 0.012);
        cone.frequency.linearRampToValueAtTime(20000, on);
        box.frequency.setValueAtTime(460, on - 0.012);
        box.frequency.linearRampToValueAtTime(10, on);
        gain.setTargetAtTime(0.85, at, 0.05);
        gain.setTargetAtTime(1, on - 0.012, 0.004);
      } else gain.setTargetAtTime(1, at, 0.5);
    } else {
      group.connect(this.buses.music);
      gain.setValueAtTime(0, now);
      gain.setValueAtTime(0, at);
      gain.linearRampToValueAtTime(1, on - 0.004);
    }
    const stems: Song['stems'] = {};
    for (const [k, a] of this.cast(part)) {
      const into = DOWNBEAT - a.start + at - zero;
      const l = this.makeLoop(a, group, at, ((into % a.length) + a.length) % a.length);
      if (l) stems[k] = l;
    }
    const grid = new SongGrid(id);
    // One bass may have to do for both.
    grid.turned = (bar) => (stems.bed && stems.other ? turned(sheet, bar - first) : !stems.bed);
    const song: Song = { id, group, stems, sheet, first, grid, zero, from: how === 'light' ? at : on - 0.012, until: Infinity, gone: Infinity, bar: how === 'street' ? first : NEVER };
    const levels = this.levels(song, first);
    for (const k of PLAYERS) if (stems[k]) stems[k].gain.gain.value = stems[k].want = levels[k];
    this.entered = now;
    this.songs.push(song);
  }

  /** No count and no fill, whatever has been arranged. */
  private hold(): void {
    for (const h of this.heralds) h.stop();
    this.heralds.length = 0;
  }

  /**
   * Everybody who has to be there for a part is there: a bass, the drums and the tune. Whoever is missing is sent for, but nobody waits for a riff.
   * The `radio` under the results has no tune.
   */
  private got(part: Part, radio = false): boolean {
    let all = true, bass = false;
    for (const [k, { file }] of this.cast(part)) {
      if (radio && (k === 'lead' || k === 'riff')) continue;
      const here = this.buffers.has(file);
      if (k === 'bed' || k === 'other') bass ||= here;
      if (here) continue;
      void this.load(file);
      if (k === 'beat' || k === 'lead') all = false;
    }
    return all && bass;
  }

  /** Something has just happened in a ride-out. */
  rideOut(h: Happening, scene: Evening): void {
    if (!this.awake) return;
    // The shout at the green light is part of the count, unless there was none.
    if (h.kind === 'go' && !this.heralds.length) this.play('ro-go');
    if (h.kind === 'finish') this.close(scene.made !== false);
    this.crew.react(h, scene);
  }

  /** How often a file could not be had. */
  private readonly failed = new Map<string, number>();
  /** What has been fetched before the first touch. Until then nothing can be unpacked, but nobody should have to wait for it afterwards. */
  private readonly ahead = new Map<string, Promise<ArrayBuffer | null>>();

  private async bytes(file: string, priority: RequestPriority = 'auto'): Promise<ArrayBuffer | null> {
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}${file}`, { priority });
      return res.ok ? await res.arrayBuffer() : null;
    } catch {
      return null;
    }
  }

  private foresee(id: SongId): void {
    const files = [...STEMS.map((k) => SONGS[id].stems[k].file), ...WELCOME.flatMap((k) => SFX[k]!.files)];
    for (const f of files) if (!this.ahead.has(f)) this.ahead.set(f, this.bytes(f, 'low'));
  }

  private load(file: string): Promise<AudioBuffer | null> {
    let p = this.loading.get(file);
    if (!p) {
      p = (async () => {
        try {
          const early = this.ahead.get(file);
          this.ahead.delete(file);
          const data = (await early) ?? (await this.bytes(file));
          if (!data) return null;
          const buf = narrow(this.context!, await this.context!.decodeAudioData(data));
          this.buffers.set(file, buf);
          return buf;
        } catch {
          return null;
        }
      })();
      this.loading.set(file, p);
      // A download that failed gets another chance, but not at once and not for ever.
      void p.then((b) => {
        const n = (this.failed.get(file) ?? 0) + 1;
        if (b || n > 5) return;
        this.failed.set(file, n);
        setTimeout(() => {
          this.loading.delete(file);
          void this.load(file);
        }, 5000 * n);
      });
    }
    return p;
  }

  private makeLoop(a: LoopAsset, to: AudioNode, at: number, offset = 0): Loop | null {
    const buf = this.buffers.get(a.file);
    if (!buf || !this.context) return null;
    const source = this.context.createBufferSource();
    source.buffer = buf;
    source.loop = true;
    source.loopStart = a.start;
    source.loopEnd = Math.min(buf.duration, a.start + a.length);
    const gain = this.context.createGain();
    gain.gain.value = 0;
    source.connect(gain);
    gain.connect(to);
    const late = buf.duration > a.length + 2 * DOWNBEAT + 0.04 ? APPLE : 0;
    source.start(at, a.start + ((offset + late) % a.length));
    return { source, gain, want: 0, rate: 1 };
  }

  private addLoop(key: string, asset: LoopAsset, to: AudioNode): void {
    if (!this.loops.has(key)) this.loops.set(key, { asset, to, loop: null, quietSince: 0 });
  }

  private setLoop(key: string, gain: number, rate = 1, time = 0.06, bend = 0.05): void {
    const s = this.loops.get(key);
    if (!s || !this.context) return;
    const now = this.context.currentTime;
    if (!s.loop) {
      if (gain < 0.002) return;
      // Somewhere in the middle, so that it is never the same stretch again.
      s.loop = this.makeLoop(s.asset, s.to, now, Math.random() * s.asset.length);
      if (!s.loop) return;
      s.loop.source.playbackRate.value = s.loop.rate = rate;
    }
    const l = s.loop;
    if (Math.abs(gain - l.want) > 0.004 || (gain === 0 && l.want !== 0)) {
      l.want = gain;
      l.gain.gain.setTargetAtTime(gain, now, time);
    }
    if (Math.abs(l.rate - rate) > 0.01) l.source.playbackRate.setTargetAtTime((l.rate = rate), now, bend);
    if (gain >= 0.002) s.quietSince = now;
    else if (now - s.quietSince > time * 8 + 1) {
      l.source.stop();
      l.source.disconnect();
      l.gain.disconnect();
      s.loop = null;
    }
  }

  /** Plays a sound effect. `rate` bends the pitch, `volume` scales the balance from the manifest. Its takes come in turn, unless one is asked for. */
  play(name: string, volume = 1, rate = 1, wobble = SFX[name]?.tuned ? 0 : 0.045, to?: AudioNode, take?: number, later = 0): AudioBufferSourceNode | null {
    const s = SFX[name];
    if (!s || !this.awake) return null;
    const now = this.context!.currentTime;
    // The same sound twice within a blink is only louder, never better.
    if (now - (this.lastPlayed.get(name) ?? -9) < 0.035) return null;
    this.lastPlayed.set(name, now);
    const n = this.turn.get(name) ?? 0;
    this.turn.set(name, n + 1);
    const jingle = JINGLES[name];
    let at = now + later;
    if (jingle) {
      // Half a sixteenth at most: these come with something one has just touched.
      const chord = this.onBeat(0.5, at);
      at = Math.max(at, now + this.cue.wait);
      rate *= 2 ** (fit(jingle, chord) / 12);
    } else if (!s.tuned) {
      rate *= (1 + (Math.random() * 2 - 1) * wobble);
      volume *= 0.92 + Math.random() * 0.16;
    }
    const hold = FANFARES[name];
    if (hold) this.duck(0.45, hold, 0.35);
    const src = this.shot(name, (take ?? n) % s.files.length, volume, rate, at, to ?? this.busOf(name));
    if (src && !to) this.leads(name, at);
    return src;
  }

  /** The same from somewhere on the street: `near` is 1 beside Sammy. Further away is softer, and duller. */
  private from(name: string, volume: number, rate: number, side: number, near: number, take?: number, later = 0): { stop(): void } | null {
    const ctx = this.context!;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 900 + 15000 * near;
    const pan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    if (pan) {
      pan.pan.value = side;
      pan.channelCountMode = 'explicit';
      tone.connect(pan).connect(this.busOf(name));
    } else tone.connect(this.busOf(name));
    const src = this.play(name, volume * near, rate, undefined, tone, take, later);
    if (src && near > 0.6) this.leads(name, ctx.currentTime + later);
    const done = (): void => {
      tone.disconnect();
      pan?.disconnect();
    };
    if (src) src.addEventListener('ended', done);
    else done();
    // Cut short, it closes within a few milliseconds: a wave that just ends would click.
    return src && {
      stop: () => {
        tone.frequency.setTargetAtTime(10, ctx.currentTime, 0.003);
        src.stop(ctx.currentTime + 0.02);
      },
    };
  }

  private busOf(name: string): AudioNode {
    if (!ALONG.has(name)) return this.buses.effects;
    this.told = true;
    return this.story;
  }

  /** Something with a run-up: what comes `lead` seconds into it lands on the next beat, in the chord of that moment. */
  private swell(name: string, lead: number, hold: number): void {
    const now = this.context!.currentTime;
    const song = this.band;
    let at = now;
    let skip = 0;
    let rate = 1;
    if (song && this.settings.music) {
      const { grid, zero } = song;
      const notes = JINGLES[name]!;
      // By then another part may have begun.
      const chord = (k: number): ChordSpot => {
        const t = zero + grid.secondsAt(k) + 0.01;
        const s = this.songs.find((o) => o.from <= t && t < o.until) ?? song;
        return s.grid.chordAt(s.grid.stepAt(t - s.zero));
      };
      // Some chords only want to go somewhere else. Then it lands where they go, if that is no more than two beats away.
      const next = Math.ceil(grid.stepAt(now + 0.24 - zero) / 4) * 4;
      let step = next;
      while (step < next + 8 && !agrees(notes, chord(step))) step += 4;
      if (!agrees(notes, chord(step))) step = next;
      rate = 2 ** (fit(notes, chord(step)) / 12);
      at = zero + grid.secondsAt(step) - lead / rate;
      skip = Math.max(0, now - at) * rate;
    }
    this.duck(0.45, Math.max(0, at - now) + (lead - skip) / rate + hold, 0.35);
    this.shot(name, 0, 1, rate, at, this.buses.effects, skip);
  }

  /** Every place has a note of its own, and the first one the highest. Who loses one hears softly where he is now. */
  private mount(place: number, won: boolean): void {
    const chord = this.onBeat(1);
    const m = place === 1 ? above(chord, 85) : below(chord, 86 - 2 * (place - 2));
    const at = this.context!.currentTime + this.cue.wait;
    pitched(NOTES['ro-place'], m, this.bend);
    this.shot('ro-place', this.bend.take, won ? 1 : 0.45, this.bend.rate, at, this.buses.effects);
    if (won) this.leads('ro-place', at);
    if (place > 1 || !won) return;
    // In front of everybody: that is worth a second voice.
    pitched(NOTES['ro-place'], below(chord, m - 2), this.bend);
    this.shot('ro-place', this.bend.take, 0.6, this.bend.rate, at, this.buses.effects);
  }

  /**
   * It is not far any more, to the river or to the best he has ever done, and the band can feel it: a drum counts along, softly at first, and more and more of it the nearer
   * he comes. Then it stops, and what it has led up to is heard.
   */
  private approach(ahead: number, now: number): void {
    const { drummed, band } = this;
    const race = this.scenery !== null;
    const near = 1 - ahead / (race ? LAST_STRETCH : NEARLY);
    if (!band || near <= 0) {
      drummed.song = null;
      return;
    }
    const { grid, zero } = band;
    const upto = Math.floor(grid.stepAt(now + 0.1 - zero));
    if (drummed.song !== band) {
      drummed.song = band;
      drummed.step = upto;
    }
    while (drummed.step < upto) {
      const k = ++drummed.step, at = zero + grid.secondsAt(k);
      const beat = k % 4 === 0;
      const tap = (name: string, take: number, volume: number): void => void this.shot(name, take, volume, 1, at, this.buses.music);
      if (race) {
        // A roll: quarters, eighths, and at last every sixteenth, with the weight on the beat.
        if (k % (near < 0.35 ? 4 : near < 0.7 ? 2 : 1) === 0) tap('snare', k % 3, (0.5 + 0.5 * near) * (beat ? 1 : k % 2 ? 0.55 : 0.75));
      } else if (k % (near < 0.4 ? 8 : 4) === 0 || (near > 0.75 && k % 4 === 3)) {
        // Low, like a heart. A phone cannot play that, so there is a brush of the snares with it.
        tap('bucket', 0, (0.3 + 0.5 * near) * (beat ? 1 : 0.6));
        tap('snare', k % 3, (0.1 + 0.2 * near) * (beat ? 1 : 0.6));
      }
    }
  }

  /** One recorded sound at one moment, without its first `skip` seconds. */
  shot(name: string, take: number, volume: number, rate: number, at: number, to: AudioNode, skip = 0): AudioBufferSourceNode | null {
    const s = SFX[name];
    const file = s?.files[take];
    const ctx = this.context;
    if (!s || !file || !ctx) return null;
    const buf = this.buffers.get(file);
    if (!buf) {
      void this.load(file);
      return null;
    }
    const busy = this.voices.get(name) ?? 0;
    if (busy >= (name in NOTES ? NOTE_VOICES : VOICES)) return null;
    this.voices.set(name, busy + 1);
    this.played++;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = s.gain * volume;
    src.connect(g);
    g.connect(to);
    src.onended = () => {
      this.voices.set(name, this.voices.get(name)! - 1);
      src.disconnect();
      g.disconnect();
    };
    src.start(Math.max(at, ctx.currentTime), skip);
    return src;
  }

  /** The same, from the left (-1) or the right (1). */
  aside(name: string, take: number, volume: number, rate: number, side: number): void {
    this.across(name, take, volume, rate, rate, side, side);
  }

  /** Something big comes past: `way` is 1 if it goes to the right. Its pitch drops as it leaves. */
  pass(name: string, volume: number, way: number): void {
    if (this.awake) this.across(name, 0, volume, 1.05, 0.93, -0.8 * way, 0.8 * way);
  }

  private across(name: string, take: number, volume: number, r0: number, r1: number, from: number, to: number): void {
    const ctx = this.context!;
    if (typeof ctx.createStereoPanner !== 'function') {
      this.shot(name, take, volume, r0, ctx.currentTime, this.buses.effects);
      return;
    }
    const pan = ctx.createStereoPanner();
    pan.channelCountMode = 'explicit';
    const src = this.shot(name, take, volume, r0, ctx.currentTime, pan);
    if (!src) return;
    pan.connect(this.buses.effects);
    const now = ctx.currentTime;
    const end = now + src.buffer!.duration;
    pan.pan.setValueAtTime(from, now);
    if (from !== to) {
      pan.pan.linearRampToValueAtTime(to, end);
      src.playbackRate.setValueAtTime(r0, now);
      src.playbackRate.linearRampToValueAtTime(r1, end);
    }
    src.addEventListener('ended', () => pan.disconnect());
  }

  // ------------------------------------------------------------------ playing along

  /** Sets `cue` to the next place on the beat and returns the chord that will be sounding there. */
  private onBeat(unit: number, after = 0): ChordSpot {
    const { cue } = this;
    const song = this.band;
    // Nobody can hear the beat with the music turned off, so nobody should have to wait for it. Behind the river the last chord is still in the air.
    if (!song || !this.settings.music) {
      cue.wait = 0;
      cue.step = 0;
      return CHARTS[this.over ? 'rideout-finale' : 'williamsburg'].chords[0]!;
    }
    const now = this.context!.currentTime - song.zero;
    song.grid.next(Math.max(now, after - song.zero), unit, cue);
    cue.wait = Math.max(0, song.grid.secondsAt(cue.step) - now);
    return song.grid.chordAt(cue.step);
  }

  /** There are a hundred of them a minute, and no hand strikes twice in the same way: a few cents and a decibel or two are different every time. */
  private note(voice: 'chime' | 'blip', midi: number, volume: number, wait: number): void {
    pitched(NOTES[voice], midi, this.bend);
    this.shot(voice, this.bend.take, volume * (0.84 + 0.28 * Math.random()), this.bend.rate * 2 ** ((Math.random() - 0.5) / 120), this.context!.currentTime + wait, this.buses.effects);
  }

  /** The next place on the beat for an answer. It may be late for the sake of that, but no longer than a blink. */
  private soon(): ChordSpot {
    const chord = this.onBeat(1);
    return this.cue.wait > 0.1 ? this.onBeat(0.5) : chord;
  }

  /**
   * He comes down. The wheels, chain and mudguard are heard at once, as loud as it was hard. Somebody fast has more behind him: a big soft drum on the root of
   * the chord, springs one can hear in the tyres, and a gust that says he goes on just as fast. After a perfect one comes the next note of the tune, with as much
   * around it as he has flown over.
   */
  land({ quality, impact }: Pick<Landing, 'quality' | 'impact'>, streak: number, raised = false, hills = 0): void {
    if (!this.awake) return;
    const now = this.context!.currentTime;
    const { haste } = this;
    const size = Math.min(3, hills);
    // The first one tells a hop from a jump, and is full for half of all landings. The second one goes on from there.
    const heavy = clamp01((impact - 1.5) / 6), hard = clamp01((impact - 4.5) / 16.5);
    const poor = quality === 'poor';
    this.down = now;
    this.shock = heavy * (0.4 + 0.6 * hard);
    if (haste > 0) {
      pitched(NOTES.boom, 36 + this.onBeat(0.25).root, this.bend);
      this.shot('boom', this.bend.take, haste ** 0.5 * (0.5 + 0.5 * hard) * (0.6 + 0.4 * heavy), this.bend.rate, now, this.buses.effects);
      this.gale.gust(haste * (0.35 + 0.65 * hard), now, 0.05);
      // That takes his breath away.
      if (haste * hard > 0.3) this.play('breath', 0.8, 1.1, 0.06, undefined, 2 * (this.breaths++ % 3), 0.05);
    }
    // Hop or jump, it needs a moment to itself. A band that has been waiting for it does not step back again.
    const room = (poor ? 0 : 0.3 * heavy) + 0.3 * haste * hard;
    if (room > 0.13 && !this.holds) this.duck(room, 0.05, 0.12);
    this.rattle(poor ? heavy * 0.4 : heavy);
    if (poor) this.row.restart();
    if (quality === 'perfect') {
      this.play('land-sweet', 0.62 + 0.1 * size + heavy * 0.38, 1.05 - Math.max(heavy, size / 3) * 0.16);
      // At a speed that frightens others it is worth as much as if there had been one more.
      this.tune(Math.min(3, size + Math.round(this.danger)), raised, streak);
    } else this.play(poor ? 'land-poor' : heavy > 0.55 ? 'land-hard' : 'land-soft', 0.55 + heavy * (poor ? 0.45 : 0.6));
    if (this.holds) {
      this.soon();
      this.exhale(now + this.cue.wait);
    }
  }

  /** Everybody is back, at once and together. */
  private exhale(at: number): void {
    this.holds = false;
    this.rested = at + HELD.rest;
    this.veil.to(OPEN, at, HELD.out);
  }

  /**
   * The next note of the row, on the beat. How high it is says how long the row is, and how much there is around it how far he has flown: a hop is a single note, a hill brings
   * a second voice, two bring a warm one from below and roll up to it, and three do all of that at greater length. Nothing goes above that note: the next one has to be more.
   */
  private tune(size: number, raised: boolean, streak: number): void {
    const chord = this.soon();
    const { wait, step } = this.cue;
    const top = this.row.next(chord);
    const under = (c: ChordSpot, k: number): number => {
      let m = below(c, top - 2);
      while (--k > 0) m = below(c, m);
      return m;
    };
    // Whoever hears thirty of them a minute is glad of a change: on its own, with glass on top, or with its lower octave; and the second voice is not always the nearest one.
    const colour = this.colour++ % 3;
    this.note('chime', top, size ? 0.95 : [0.86, 0.72, 0.76][colour]!, wait);
    if (size) this.note('chime', under(chord, 1 + ((colour + 1) % 3)), 0.5 + 0.06 * size, wait);
    else if (colour) this.note(colour === 1 ? 'blip' : 'chime', colour === 2 || top > 88 ? top - 12 : top < 79 ? top + 12 : top, 0.36, wait);
    if (size > 1) this.deep(chord, 0.5 * size - 0.5, wait);
    const song = this.band;
    if (!song || (wait === 0 && step === 0)) return;
    const from = this.context!.currentTime - song.zero;
    const after = (at: number): number => song.grid.secondsAt(at) - from;
    const roll = size > 1 ? size : 0;
    for (let i = 1; i <= roll; i++) {
      const at = Math.ceil(step) + i;
      const c = song.grid.chordAt(at);
      this.note('chime', i === roll ? below(c, top + 1) : under(c, roll - i), 0.46 + 0.05 * i, after(at));
    }
    // Five times as much, or ten: that is a chord of its own, on the next beat.
    if (!raised || streak < 10) return;
    const at = (Math.floor((Math.ceil(step) + roll) / 4) + 1) * 4;
    const c = song.grid.chordAt(at);
    const full = below(c, top + 1);
    [full, under(c, 1), under(c, 2)].forEach((m) => this.note('chime', m, 0.62, after(at)));
    if (streak >= 20) this.note('blip', full < 88 ? full + 12 : full, 0.6, after(at));
    this.deep(c, 0.7, after(at));
  }

  /** The root of the chord, warm and low. */
  private deep(chord: ChordSpot, volume: number, wait: number): void {
    pitched(NOTES.warm, 43 + ((chord.root + 5) % 12), this.bend);
    this.shot('warm', this.bend.take, volume, this.bend.rate, this.context!.currentTime + wait, this.buses.effects);
  }

  /** He has pushed off with the hill, right at the bottom. */
  push(strength: number): void {
    if (this.awake) this.deep(this.soon(), 0.5 + 0.35 * strength, this.cue.wait);
  }

  /** A star: quick, high and always one step up from the last. */
  star(run: number): void {
    if (!this.awake) return;
    if (run <= 1) this.sparkle.restart();
    const now = this.context!.currentTime;
    let chord = this.onBeat(0.5);
    const song = this.band;
    // Two stars never share a place on the beat, unless the second would have to wait too long.
    if (song && Math.abs(now + this.cue.wait - this.starAt) < 0.02) {
      const { wait, step } = this.cue;
      const next = this.onBeat(0.5, this.starAt + 0.02);
      if (this.cue.wait <= song.grid.sixteenth) chord = next;
      else {
        this.cue.wait = wait;
        this.cue.step = step;
      }
    }
    this.starAt = now + this.cue.wait;
    this.note('blip', this.sparkle.next(chord), 0.9, this.cue.wait);
  }

  /** Chain, mudguard and spokes, as loud as the landing was hard. */
  private rattle(heavy: number): void {
    if (heavy > 0.12) this.play('rattle', 0.25 + heavy * 0.9, 1.12 - heavy * 0.22);
  }

  /** All of the band steps back by `depth` (0..1) for a moment. */
  private duck(depth: number, hold: number, release: number): void {
    this.room.back(1 - depth, this.context!.currentTime, hold, 0.02, release);
  }

  /** This is what matters from `at` on, for `hold` seconds. */
  private lead(who: Lead, hold: number, at = this.context!.currentTime): void {
    const [band, middle, rest, attack, release] = LEADS[who];
    this.room.back(dB(band), at, hold, attack, release);
    this.middle.back(middle, at, hold, attack, release);
    if (!rest || !this.told) return;
    // Another story begins, and what is still to be heard of the last one belongs to the past.
    this.story.gain.setTargetAtTime(dB(rest), at, attack);
    this.past.push({ node: this.story, gone: at + FORGOTTEN });
    this.story = this.context!.createGain();
    this.story.connect(this.buses.effects);
    this.told = false;
  }

  private leads(name: string, at: number): void {
    const l = LEADING[name];
    if (l) this.lead(l[0], l[1], at);
  }

  /** Sammy falls: the music is muffled for a moment. It never slows down. */
  fall(): void {
    if (!this.awake) return;
    const now = this.context!.currentTime;
    this.muffledUntil = now + 0.75;
    this.row.restart();
    if (!this.holds) return;
    // Everybody has been waiting for his wheels, and that was something else. Some come in, stop, come in once more, and then all of them go on.
    const song = this.band;
    this.soon();
    let at = now + this.cue.wait;
    for (const open of [2600, 420, 3400, 700]) {
      this.veil.to(open, at, 0.012);
      at += song ? song.grid.sixteenth : 0.12;
    }
    this.exhale(at);
  }

  /** Changes the music. The new song fades in as the old one leaves. */
  song(id: SongId | null): void {
    this.wanted = id;
    if (!this.context) {
      if (id && !this.hushed) this.foresee(id);
      return;
    }
    for (const s of this.songs) {
      if (s.id === id && s.until === Infinity) return;
    }
    const now = this.context.currentTime;
    for (const s of this.songs) if (s.until > now) this.leave(s, now, 0.7);
    if (!id) return;
    const { stems } = SONGS[id];
    const ctx = this.context;
    void Promise.all(STEMS.map((k) => this.load(stems[k].file))).then((all) => {
      if (this.wanted !== id || this.songs.some((s) => s.id === id && s.until === Infinity)) return;
      if (all.includes(null)) {
        // No connection. `load` tries again by itself, and nobody else would strike up the band once the files are there.
        setTimeout(() => {
          if (this.wanted === id && !this.scenery) this.song(id);
        }, 3000);
        return;
      }
      const group = ctx.createGain();
      group.gain.value = 0;
      group.connect(this.buses.music);
      const at = ctx.currentTime + 0.06;
      const grid = new SongGrid(id);
      // Whoever begins again and again on the same hill hears the first half of its song and the second one in turns.
      const n = this.turn.get(id) ?? 0;
      this.turn.set(id, n + 1);
      const into = (n % 2) * grid.secondsAt(HALF * BAR);
      const [bed, beat, lead] = STEMS.map((k) => this.makeLoop(stems[k], group, at, into)!) as [Loop, Loop, Loop];
      bed.gain.gain.value = 1;
      group.gain.setTargetAtTime(1, at, 0.5);
      this.songs.push({ id, group, from: 0, until: Infinity, gone: Infinity, grid, zero: at + DOWNBEAT - stems.bed.start - into, bar: NEVER, sheet: null, first: (n % 2) * HALF, stems: { bed, beat, lead } });
    });
  }

  /** A song goes quiet from `at` on, and is put away. */
  private leave(s: Song, at: number, time: number): void {
    const { gain } = s.group;
    s.until = at;
    s.gone = at + time * 5.2;
    gain.cancelScheduledValues(at);
    gain.setTargetAtTime(0, at, time);
  }

  private drop(s: Song): void {
    if (!this.songs.includes(s)) return;
    this.songs = this.songs.filter((o) => o !== s);
    for (const { source, gain } of Object.values(s.stems)) {
      try {
        source.stop();
      } catch {
        // Already stopped.
      }
      source.disconnect();
      gain.disconnect();
    }
    s.group.disconnect();
    this.forget(s.id);
  }

  /** Decoded songs are big; keep only what is playing, and what will be next. */
  private forget(id: SongId): void {
    if (this.wanted === id || this.songs.some((o) => o.id === id)) return;
    for (const { file } of Object.values(SONGS[id].stems)) {
      this.buffers.delete(file);
      this.loading.delete(file);
    }
  }

  /** A new ride: every dog may bark again. */
  fresh(): void {
    this.street?.fresh();
    this.row.restart();
  }

  /** Neighbourhood sounds and music for a stage. */
  place(stage: number): void {
    this.stage = stage;
    this.scenery = null;
    this.tonight = null;
    this.over = 0;
    this.hold();
    this.song(STAGE_SONGS[stage] ?? 'williamsburg');
    for (const id of Object.values(PARTS)) this.forget(id);
  }

  applyVolumes(time = 0.05): void {
    if (!this.context) return;
    const s = this.settings;
    const t = this.context.currentTime;
    const curve = (v: number): number => (v / 10) ** 1.6;
    this.buses.master.gain.setTargetAtTime(s.muted ? 0 : 0.88, t, time);
    this.buses.music.gain.setTargetAtTime(curve(s.music) * 1.1, t, time);
    this.buses.effects.gain.setTargetAtTime(curve(s.sound) * 1.25, t, time);
    // The city stays as far behind what happens on the road, however loud both are.
    this.buses.ambience.gain.setTargetAtTime(curve(s.sound) * 0.947, t, time);
  }

  useSettings(s: Settings): void {
    this.settings = s;
    this.applyVolumes();
  }

  private readonly loud: Levels = { bed: 1, other: 0, beat: 0, soft: 0, skip: 0, top: 0, lead: 0, riff: 0 };

  /** How loud everybody is to be in this bar. */
  private levels({ sheet, stems, first }: Song, bar: number): Levels {
    const { loud } = this;
    if (!sheet) {
      // In thirds: a change has to be one that can be heard.
      const third = (k: number): number => Math.round(clamp01(k) * 3) / 3;
      // Whoever rides well has all of them all the time, and nobody can listen to that for ten minutes. So eight bars into every song the tune
      // rests for four, and what Sammy does is the tune; and before it all comes round the drums hold back for two.
      const k = this.solo ? 0 : (bar - first) % (2 * HALF);
      // When it gets dangerous they do not, and step forward: the same song, with more behind it.
      const drive = third(this.drive);
      loud.bed = 1;
      loud.other = 0;
      loud.beat = third(this.smooth * 2.4 - 0.1) * (k >= 14 ? Math.max(0.33, drive) : 1) * (1 + 0.4 * drive);
      loud.lead = this.solo ? 1 : k >= 8 && k < 12 ? 0 : third(this.smooth * 2 - 0.62) * (1 - 0.6 * (this.street?.solo ?? 0));
      return loud;
    }
    this.crew.band(sheet, bar - first, loud);
    // Whoever has not arrived yet is stood in for by somebody who has.
    if (!stems.soft) loud.beat ||= loud.soft * 0.6;
    if (!stems.skip) loud.beat ||= loud.skip;
    if (!stems.riff) loud.lead ||= loud.riff;
    if (!stems.other) loud.bed ||= loud.other;
    if (!stems.bed) loud.other ||= loud.bed;
    return loud;
  }

  /** Called every frame with what the bike is doing, and what stands or drives nearby. */
  update(r: RideSound, dt: number, spots: Spots = NOBODY): void {
    if (!this.context || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    this.still = now === this.clock ? this.still + dt : 0;
    this.clock = now;
    const live = r.riding && !r.paused;
    const v = r.speed;
    // How long he will still be up there: at least as long as if the road below him stayed where it is.
    const left = (r.vy + Math.sqrt(r.vy ** 2 + 2 * PHYSICS.gravity * Math.max(0, r.height))) / PHYSICS.gravity;
    if (this.holds && (!live || r.grounded)) this.exhale(now);
    else if (!this.holds && live && !r.grounded && r.feat && left > HELD.least && now > this.rested) {
      this.holds = true;
      this.veil.to(HELD.below, now, HELD.in);
    }

    // At the top of a big jump everything holds its breath, unless he is fast: then there is no such moment.
    const fast = haste(v);
    // And when the band holds its breath, the street does as well, and the wind is thin.
    const hush = this.holds ? HELD.hush : live && !r.grounded ? clamp01(1.15 - Math.abs(r.vy) / 3.4) * clamp01((r.airTime - 0.26) / 0.16) * clamp01((r.height - 1.2) / 2.6) * (1 - clamp01(fast * 3)) : 0;

    // Over the top the wind has him: a single gust, whether he takes off there or stays on the road.
    const rise = r.vy / Math.max(1, v);
    if (live && this.rise > 0.06 && (r.grounded ? rise < 0 : this.road)) {
      this.gale.gust(fast * (0.4 + 0.6 * r.danger) * clamp01(0.4 + 2 * this.rise), now);
      this.rise = 0;
    }
    this.rise = r.grounded ? Math.max(rise, this.rise - dt / 2) : 0;
    this.road = r.grounded;
    this.haste = live ? fast : 0;
    this.danger = r.danger;

    // Tyres: every road has its own voice, and it speeds up with the wheels, all the way. Uphill, too, for as long as he does not get slower.
    // After a hard landing they go down with the springs and come up again: louder and lower first, then back, just as one sees it.
    const beyond = Math.max(0, v - FAST);
    const since = now - this.down;
    const give = this.shock * SPRING(since);
    const quickly = since < 0.3;
    const road = r.snow > 0.4 && !r.under && r.surface !== 'awning' ? 'tire-snow' : TYRES[r.surface] ?? (r.wet > 0.4 && !r.under ? 'tire-wet' : 'tire');
    for (const id of TYRE_LOOPS) {
      const on = live && r.grounded && id === road;
      this.setLoop(id, on ? SFX[id]!.gain * clamp01((v - 2) / 16) * (1 + beyond / 40) * (1 + 1.5 * give) : 0, Math.max(0.6, 0.62 + (v - beyond) / 36 + beyond / 44) * (1 - 0.32 * give), on ? (quickly ? 0.012 : 0.035) : 0.05, quickly ? 0.015 : 0.05);
    }
    // When it is really dangerous and he stays on the road, the handlebars flutter, and whatever is not screwed on tight rattles along. In the air that is over at once.
    const loose = live && r.grounded && since > 0.3 ? clamp01((r.danger - 0.7) / 0.3) : 0;
    if (loose > 0 && (this.loose -= dt) <= 0) {
      this.loose = (0.16 - 0.05 * loose) * (0.8 + 0.4 * Math.random());
      if ((this.voices.get('rattle') ?? 0) < 2) this.play('rattle', 0.5 + 0.5 * loose, 0.72 + 0.12 * Math.random());
    }
    // The freehub ticks with the wheel: the wheel keeps its speed in the air, and slows down only a little. Somebody fast hears nothing but the wind up there.
    this.wheel = r.grounded ? damp(this.wheel, v, 18, dt) : this.wheel * (1 - 0.22 * dt);
    const w = this.wheel;
    const coast = live && r.push < ROLLS ? (r.grounded ? 0.5 : 0.8 * (1 - 0.8 * clamp01(fast * 3))) * clamp01(w / 9) * (1 - hush * 0.85) : 0;
    const quick = clamp01((w - 9) / 5);
    this.setLoop('freewheel', SFX.freewheel!.gain * coast * (1 - quick), clamp((w * 3) / 23.4, 0.35, 1.7), 0.03);
    this.setLoop('freewheel-fast', SFX['freewheel-fast']!.gain * coast * quick, clamp((w * 3) / 62.5, 0.45, 1.6), 0.03);
    this.setLoop('boost-loop', live && r.boosting ? SFX['boost-loop']!.gain : 0, 1, 0.05);
    const drags = this.scenery ? this.crew.scrape : 0;
    this.setLoop('ro-scrape', SFX['ro-scrape']!.gain * drags, 0.85 + 0.25 * drags, 0.03);

    const amb = this.scenery ?? STAGE_AMBIENCE[this.stage] ?? {};
    const calm = (r.under ? 0.25 : 1) * (1 - hush * 0.6);
    for (const id of ['city', 'park', 'river', 'crowd', 'surf'] as const) this.setLoop(`amb-${id}`, (amb[id] ?? 0) * calm, 1, hush > 0 ? 0.12 : 0.6);
    this.setLoop('amb-rain', r.rain * (r.under ? 0.3 : 0.9), 1, 0.5);
    // Wind: a low push at first, opening up into a rush with speed and height.
    const rush = live ? clamp01((v - 7) / 24) * (r.grounded ? 0.6 : 1) + r.air * 0.3 : 0.05;
    this.setLoop('amb-wind', clamp(rush, 0.05, 1.15) * 0.95 * (1 - hush * 0.95) * (1 - 0.7 * fast), clamp(0.8 + v / 60, 0.8, 1.4), hush > 0 ? 0.06 : 0.14);
    this.windOpen.to(420 + 6200 * clamp01(rush) ** 1.6, now, 0.12);
    // This one is full at 110 km/h. Beyond that the wind of speed takes over. The faster he falls, the more there is of it, until the road has him back.
    this.used = damp(this.used, v, live ? 1.5 : 9, dt);
    const push = live && !this.scenery ? clamp(v - this.used, 0, 6) : 0;
    this.gale.blow(v + push, r.danger, live ? (r.grounded ? 0.8 : clamp(1 - r.vy / 60, 0.8, 1.4) * (this.holds ? HELD.wind : 1)) : 0, now, r.grounded ? 0.05 : 0.1);

    this.street?.update(spots, r.x, r.height, v, live && !r.under);

    for (const s of this.songs) if (now >= s.gone) this.drop(s);
    while (this.past.length && now >= this.past[0]!.gone) this.past.shift()!.node.disconnect();
    // Only on a big jump: the longer and the higher he flies, the less weight the band has. All of it is back with his wheels on the road. When it holds its breath, weight is all that is left.
    const flies = live && !r.grounded && !r.alone && !this.holds ? clamp01((r.airTime - 0.7) / 0.6) * clamp01((r.height - 3) / 4) : 0;
    this.weight.to(FLOOR * 2 ** (LIFT * flies), now, flies ? 0.1 : 0.012);
    if (live) this.approach(r.ahead, now);
    // The band listens to the ride, but it changes only where a bar begins.
    this.solo = r.alone;
    // Whoever stops the game wants to say something to somebody, or to listen.
    this.front.to((r.alone ? ALONE : this.scenery ? 1 : HILLS * (1 - YIELDS * r.danger)) * (r.paused ? 0.6 : 1), now, r.paused ? 0.15 : 0.4);
    this.middle.live(r.alone ? CLOSE : 0, now, 0.4);
    this.smooth = damp(this.smooth, r.energy, r.energy > this.smooth ? 1.4 : 0.6, dt);
    this.drive = damp(this.drive, r.danger, r.danger > this.drive ? 1.4 : 0.6, dt);
    const song = this.band;
    if (song) {
      const { grid, stems } = song;
      const bar = Math.floor(grid.stepAt(now + 0.1 - song.zero) / BAR);
      if (bar > song.bar) {
        const at = song.bar === NEVER ? now : Math.max(now, song.zero + grid.secondsAt(bar * BAR) - 0.012);
        song.bar = bar;
        const levels = this.levels(song, bar);
        for (const k of PLAYERS) {
          const s = stems[k], v = levels[k];
          if (!s || s.want === v) continue;
          // Drums come in on the first beat, and leave more softly. Whoever takes over a tune does not jump in.
          // Two basses at once would be one too many.
          s.gain.gain.setTargetAtTime(v, at, k === 'lead' || k === 'riff' ? 0.05 : v > s.want || k === 'bed' || k === 'other' ? 0.01 : 0.12);
          s.want = v;
        }
      }
    }
    // Underground, on pause and after a fall, everything is heard through a wall.
    this.muffle.to(r.paused ? 620 : now < this.muffledUntil ? 480 : r.under ? 1100 : 18000, now, 0.09);
    this.echo.to(r.under && !r.paused ? 0.32 : 0, now, 0.08);

    // One foot after the other, just when it is seen to push. The sixth of a second in which he gets going again is quieter.
    const foot = Math.floor(r.crank);
    if (foot !== this.foot) {
      this.foot = foot;
      if (live && r.grounded && r.push > ROLLS) this.stroke(foot & 1, r.push, v);
    }
  }

  /** A push on a pedal. In a sprint he breathes along: out with the right foot, in with the left one. */
  private stroke(left: number, push: number, v: number): void {
    const hard = clamp01((push - 1) * 2);
    const take = left + 2 * Math.floor(Math.random() * 3);
    this.play('pedal', (0.35 + 0.45 * clamp01(push)) * (1 + 0.35 * hard), 0.95 + v / 120, 0.05, undefined, take);
    if (push > SPRINTS) this.play('breath', (left ? 0.62 : 1) * (0.7 + 0.3 * hard), 1, 0.06, undefined, left + 2 * (this.breaths++ % 3));
  }
}

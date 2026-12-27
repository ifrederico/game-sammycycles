import { moodOf } from '../art/rideout/street/Hours.ts';
import type { CarId, Happening, Rider, RiderId, Scene, SectionId, WeaponId } from '../rideout/Contract.ts';
import { RAMP } from '../rideout/RideOut.ts';
import { RACE } from '../rideout/Rivals.ts';
import { players, type Levels, type Moment, type Sheet } from './Arrangement.ts';
import type { AmbienceId, Lead, RideSound } from './Audio.ts';
import { clamp, clamp01, damp, lerp } from '../utils/Math.ts';

/** All there is to see, which evening it is, and whether he may come again tomorrow if it stays like this. */
export type Evening = Scene & { readonly made?: boolean; readonly evening: { readonly n: number; readonly seed: number; readonly needs: number } };

/** What the ride-out needs from the engine. */
export interface CrewKit {
  /** Plays something once, `later` seconds from now: `side` -1 left to 1 right, `near` 1 beside Sammy to 0 far away. Without `take` they come in turn. */
  from(name: string, volume: number, rate: number, side: number, near: number, take?: number, later?: number): { stop(): void } | null | void;
  play(name: string, volume?: number, rate?: number, later?: number): void;
  /** The note of a place, on the beat of the song: he has it now, or it is all that is left to him. */
  climb(place: number, won: boolean): void;
  /** Something with a run-up: what comes `lead` seconds into it lands on a beat, and rings for `hold`. */
  swell(name: string, lead: number, hold: number): void;
  /** Everybody else makes room for so many seconds: something is about to happen. */
  lead(who: Lead, hold: number): void;
  /** The music is heard through a wall for a moment. */
  fall(): void;
}

/** What each weapon sounds like when it meets somebody. */
const HIT: Readonly<Record<WeaponId | 'shove', string>> = {
  shove: 'ro-shove', paper: 'ro-paper', bread: 'ro-bread', umbrella: 'ro-umbrella', fish: 'ro-fish', noodle: 'ro-noodle', balloon: 'ro-splash', linzer: 'ro-yum',
};
/** In this order they lie in the files: what one hears of a thing when it is taken in hand, two takes each when it is swung, and when it is used up. */
const HANDS: readonly (WeaponId | 'shove')[] = ['shove', 'paper', 'bread', 'umbrella', 'fish', 'noodle', 'balloon', 'linzer'];
const hand = (w: WeaponId | null): number => HANDS.indexOf(w ?? 'shove');
/** How far an arm is heard, by what it holds. */
const WEIGHT = [0.78, 0.86, 0.95, 0.95, 1, 0.9] as const;
const THROWN: ReadonlySet<WeaponId | null> = new Set<WeaponId>(['balloon', 'linzer']);
/** Everybody has a voice: which "oof", which "whoa" and "eww", how high, and which bell. Sammy keeps quiet and rides on. */
const VOICE: Readonly<Record<Exclude<RiderId, 'sammy'>, readonly [oof: number, whoa: number, rate: number, bell: number]>> = {
  kid1: [0, 1, 1, 0], kid2: [0, 1, 1.12, 0], kid3: [3, 1, 1.18, 3], kid4: [5, 1, 1.1, 2], boom: [3, 3, 1.1, 2], nana: [1, 1, 0.94, 3], hotdog: [2, 2, 1.08, 1],
  liberty: [1, 0, 0.86, 1], suit: [4, 3, 0.96, 3], chef: [2, 2, 0.94, 1], turbo: [5, 0, 0.9, 0],
};
/** Who blows which horn. The carriage has a horse. */
const HORN: Readonly<Record<CarId, number>> = { taxi: 0, sedan: 2, van: 0, truck: 1, bus: 1, carriage: 3 };

/** What the city sounds like in each part. */
const AIR: Readonly<Record<SectionId, Partial<Record<AmbienceId, number>>>> = {
  harlem: { city: 0.8, crowd: 0.45 },
  park: { park: 1.4, city: 0.12 },
  square: { crowd: 1.3, city: 0.9 },
  sunset: { city: 0.45, river: 0.75 },
};
const LAYERS = ['city', 'park', 'river', 'crowd'] as const;
/** How many more people there are at the river, and from how many metres on one hears them. */
const CHEERS = 1.5;
export const LAST_STRETCH = 150;
/** So many of them shout as he comes past, one after the other. */
const SHOUTS = 3;
/** Metres before and after the border over which one part fades into the next. */
const BLEND = 40;
/** Seconds into the big chord of the whole block at which it lands, and for how long everybody in the band plays then. */
const RUN_UP = 0.72;
const TOGETHER = 7.7;
/** Seconds of the breath before a blow. It ends with it. */
const BREATH = 0.466;
/** Whoever lifts a hand further away than this, in metres along the road and across it, means somebody else. */
const MEANT = { z: 1.6, x: 2.6 } as const;
/** A sound: what, how loud, how fast, and how much later. */
type Cue = readonly [name: string, volume: number, rate: number, later?: number];
/**
 * How a blow goes on, one sees for a while, and with closed eyes one should know what it was: this is heard as it begins, every `FLAPS` seconds, and as it ends. It follows
 * the picture, so it is never too early, and it is over when that is.
 */
interface Answer {
  /** `was`: in the last frame. `vx`: metres per second to the right. */
  sees(r: Rider, was: boolean, vx: number): boolean;
  readonly begins?: Cue;
  readonly goes?: Cue;
  readonly ends?: Cue;
  /** How often one hears something of it, how much of it is left each time, and how much higher it is. */
  readonly times: number;
  readonly fades: number;
  readonly rises: number;
}
const aloft = (r: Rider): boolean => r.y > 0.12;
const ANSWERS: Partial<Record<WeaponId, Answer>> = {
  // The pages flutter in his face, until he tears them off and throws them away.
  paper: { sees: (r) => r.shows?.over === 'sheet', goes: ['ro-swing', 0.85, 1.1], ends: ['toss', 1, 0.9], times: 9, fades: 1, rises: 1 },
  // Up goes the front wheel, and down it comes.
  bread: { sees: (r) => r.shows?.pose === 'wheel', ends: ['wheel-down', 1.6, 0.9], times: 1, fades: 1, rises: 1 },
  // Off he sails, as soon as he is well up, and is let down gently.
  umbrella: { sees: (r, was) => (was ? aloft(r) : r.y > 0.6), begins: ['launch', 1.6, 1.4], ends: ['land-soft', 1.3, 1], times: 2, fades: 1, rises: 1 },
  // Slippery: over to the other side, and back again.
  fish: { sees: (r, was, vx) => (Math.abs(vx) > 0.8 && (r.act === 'ride' || r.shows) ? vx > 0 : was), begins: ['ro-swing', 1, 1.3], ends: ['ro-swing', 1, 1.05], times: 3, fades: 0.8, rises: 1 },
  // Boing is what the blow says. What comes after it is smaller.
  noodle: { sees: aloft, ends: ['hop', 1.6, 1], times: 2, fades: 0.65, rises: 1.25 },
  // Sits down in the water and slides on.
  balloon: { sees: (r) => r.shows?.pose === 'sit', begins: ['splash', 1.5, 0.6, 0.1], times: 1, fades: 1, rises: 1 },
};
const FLAPS = 0.3;
/** Seconds until a bicycle lies down after a fall, if its rider does not take longer, and for which one remembers who has struck somebody. */
const LIES = 0.36;
const REMEMBERS = 4;
/**
 * What hits somebody again and again is a little softer each time (`by`), and has recovered after so many seconds. The joke with the foam is only told to the end if it is new:
 * as long as more than `foam` is left of the last time, there is nothing but the blow. `THEIRS` is what is left of whatever comes after a blow between two others.
 */
const TIRED = { by: 0.2, foam: 0.6, for: 6 } as const;
const THEIRS = 0.6;
/** What becomes of whomever he has struck he hears as if it was no further ahead than this, in metres, however far he can throw. */
const BESIDE = 3;
/** How near the others are at most, to the ear. Up to here nobody makes room for it (see `from` in `Audio.ts`), and below `LEAST` nobody hears it. */
const OTHERS = 0.6;
const LEAST = 0.1;
/**
 * Nobody can follow more than a handful of new noises within a tenth of a second. What matters least stays away first: once there are four, whatever the others do, what the
 * bicycles say and what people think of it. The third of a kind and the same one twice never come.
 */
const CROWD = { time: 0.11, minor: 4, all: 9 } as const;
const MINOR: ReadonlySet<string> = new Set(['rattle', 'land-soft', 'land-hard', 'wheel-up', 'wheel-down', 'clatter', 'carton', 'pigeons', 'ro-oof', 'ro-eww', 'ro-close']);
/** As long as somebody is still in it, a cab or a puddle is told again and again. Only after a pause of so many seconds it is a new one. */
const STILL = 0.25;
/** Seconds after the green light in which places change only because somebody is slow to start. */
const SORTS = 1;
/** Sammy's arm takes a moment to get there (seconds), and this is how far it may reach (metres). */
const REACH = { time: 0.2, z: 1.7, x: 2 } as const;
/** The next one is so many metres ahead, for so many seconds: that is a lonely ride. It is over as soon as he comes a good deal nearer. */
const LOST = { far: 30, near: 20, after: 5 } as const;

/** Ears for the ride-out: turns what happens on the street into sounds, each from where it happens. */
export class RideOutSound {
  private readonly kit: CrewKit;
  /** What the ride sounds like, for the engine. */
  readonly ride: RideSound = {
    riding: false, alone: false, speed: 0, danger: 0, grounded: true, push: 0, crank: 0, air: 0, boosting: false, multiplier: 1, under: false, rain: 0, paused: false, energy: 0,
    x: 0, height: 0, vy: 0, airTime: 0, feat: false, ahead: Infinity, surface: 'street', wet: 0, snow: 0,
  };
  /** How loud each of the background noises is, by where Sammy is. */
  readonly air: Partial<Record<AmbienceId, number>> = {};
  /** 0..1, how much of the tail drags on the road. */
  scrape = 0;
  /** Seconds that have gone by, and what has been asked for just now: when, and when it begins. */
  private clock = 0;
  private readonly crowd: { readonly name: string; readonly take: number | undefined; readonly asked: number; readonly at: number }[] = [];
  /** What has hit somebody in this frame, and how tired one is of each of these sounds. */
  private slap = '';
  private readonly tired = new Map<string, number>();
  /** Seconds on one wheel, and until the pavement may cheer again. */
  private up = 0;
  private hoarse = 0;
  private sat = false;
  /** Something has struck him just now. */
  private struck = false;
  /** Somebody has just lashed out at him. It is told together with the hit, and then the hit is enough. */
  private lashed: Extract<Happening, { kind: 'swing' }> | null = null;
  /** A balloon has burst. If somebody was hit by it, that is what one hears. */
  private wet: Extract<Happening, { kind: 'splash' }> | null = null;
  /** What somebody has ridden into, and when that was told last. */
  private readonly into = new Map<string, number>();
  /** Metres of a wheelie that has just ended. Whether that was his own idea is told right after it. */
  private wheeled = -1;
  /** Who spoke last, and how long they need to get their breath back. */
  private last: RiderId = 'sammy';
  private breath = 0;
  private yuck = false;
  private tune = 0;
  private birds = 0;
  /** Seconds until the next one of the crew has something to say at the river, and how many have. */
  private toast = 0;
  private toasts = 0;
  /** The place he was last told about, and how long he has been further back than that. */
  private rank = 12;
  private behind = 0;
  /** Who lifts a hand against him, where that arm was when he saw it first, and the sound that says when it will come down. */
  private raises: Rider | null = null;
  private seen: { t: number; at: number } | null = null;
  private raised: { stop(): void } | null = null;
  private arm = 0;
  /** What the others have been struck by, whether that was Sammy, and how far they have got with it: `n` sounds so far, `lies` seconds until the bicycle does. */
  private readonly taken = new Map<RiderId, { by: WeaponId | null; his: boolean; loud: number; t: number; x: number; on: boolean; next: number; n: number; lies: number }>();
  /** The last bit has been rung in, and how many have shouted there. */
  private rung = false;
  private shouts = 0;
  /** What the band wants to know, how long nobody has been near him, and how much longer all of them play. */
  private readonly moment: Moment = { waits: true, down: false, lost: false, leads: false, all: false, bright: false };
  private lonely = 0;
  private together = 0;

  constructor(kit: CrewKit) {
    this.kit = {
      ...kit,
      from: (name, volume, rate, side, near, take, later) => (this.room(name, near, take, later) ? kit.from(name, volume, rate, side, near, take, later) : null),
      play: (name, volume, rate, later) => void (this.room(name, 1, undefined, later) && kit.play(name, volume, rate, later)),
      climb: (place, won) => void (this.room('ro-place') && kit.climb(place, won)),
      swell: (name, lead, hold) => void (this.room(name) && kit.swell(name, lead, hold)),
    };
  }

  /** Whether one more can be followed just now. */
  private room(name: string, near = 1, take?: number, later = 0): boolean {
    const { clock, crowd } = this, at = clock + later;
    while (crowd.length && clock - crowd[0]!.asked > 1) crowd.shift();
    const others = crowd.filter((o) => clock - o.asked < CROWD.time || Math.abs(o.at - at) < CROWD.time), alike = others.filter((o) => o.name === name);
    if (others.length >= (near <= OTHERS || MINOR.has(name) ? CROWD.minor : CROWD.all) || alike.length > 1 || (take !== undefined && alike.some((o) => o.take === take))) return false;
    crowd.push({ name, take, asked: clock, at });
    return true;
  }

  /** Every frame. */
  follow(scene: Evening, dt: number, paused: boolean): void {
    const { ride, air, moment } = this;
    const { sammy, phase, course } = scene;
    let k = 0;
    while (k < course.sections.length - 1 && sammy.z >= course.sections[k]!.to) k++;
    const part = course.sections[k]!;
    // On a ramp he is up in the air already, but there are boards under his wheels.
    const boards = scene.things.some((o) => {
      const u = (sammy.z - o.z) / RAMP.long;
      return o.id === 'ramp' && u > 0 && u < 1 && Math.abs(sammy.x - o.x) < RAMP.half && Math.abs(sammy.y - u * RAMP.high) < 0.1;
    });
    const up = sammy.y > 0.06 && !boards;
    ride.vy = dt > 0 ? (sammy.y - ride.height) / dt : 0;
    ride.airTime = up ? ride.airTime + dt : 0;
    ride.height = sammy.y;
    ride.riding = phase !== 'over' && sammy.act !== 'fall' && sammy.act !== 'sit';
    ride.paused = paused;
    ride.speed = sammy.v;
    ride.grounded = !up;
    ride.push = up ? 0 : sammy.push;
    ride.crank = sammy.pedal * 2;
    ride.boosting = sammy.boosting;
    // It has rained, and the road is still wet.
    ride.wet = moodOf(scene.evening.n, scene.evening.seed) === 'rain' ? 1 : 0;
    ride.surface = boards ? 'ramp' : 'street';
    ride.x = sammy.z;
    ride.ahead = phase === 'ride' ? course.length - sammy.z : Infinity;
    // Right behind him the wind is in both ears, and between the trees there is more of it.
    ride.air = clamp01(0.7 + sammy.y * 0.3 + (sammy.boosting ? 0.25 : 0)) + (part.id === 'park' ? 0.2 : 0);
    this.scrape = !paused && ride.riding && !up ? clamp01((sammy.wheel - 0.76) / 0.2) * clamp01(sammy.v / 9) : 0;

    // The band thins out while everybody else is far ahead, has one more at the drums while nobody is, and waits for whoever sits on the
    // road. The tune steps forward for the first bars, against the sun, in a sprint, and for whoever is up on one wheel.
    let gap = Infinity;
    for (const o of scene.rivals) if (o.z > sammy.z) gap = Math.min(gap, o.z - sammy.z);
    this.lonely = phase !== 'ride' || scene.place <= Math.max(1, scene.evening.needs) || gap < LOST.near ? 0 : gap > LOST.far || this.lonely > LOST.after ? this.lonely + dt : 0;
    this.together -= dt;
    // Everybody is at his place on the first beat after the red light.
    moment.waits = phase === 'wait' ? scene.t < -0.3 : phase === 'over';
    moment.down = !ride.riding;
    moment.lost = this.lonely > LOST.after;
    moment.leads = phase === 'ride' && this.rank === 1;
    moment.all = this.together > 0;
    moment.bright = phase === 'home' || scene.t < 9 || part.id === 'sunset' || sammy.boosting || sammy.wheel > 0.3;

    for (const id of LAYERS) {
      let v = AIR[part.id][id] ?? 0;
      for (const o of course.sections) {
        if (o === part) continue;
        const gap = o.from >= part.to ? o.from - sammy.z : sammy.z - o.to;
        if (gap >= 0 && gap < BLEND) v = lerp((v + (AIR[o.id][id] ?? 0)) / 2, v, gap / BLEND);
      }
      air[id] = v;
    }
    // They stand along the last metres, and one hears them from afar.
    const last = clamp01(1 - ride.ahead / LAST_STRETCH), n = Math.floor(last * (SHOUTS + 1));
    air.crowd! += CHEERS * last;
    if (n > this.shouts) this.kit.from('ro-cheer', 0.45 + 0.15 * n, 1, n % 2 ? -0.7 : 0.7, 0.9);
    this.shouts = n;
    this.clock += dt;
    this.slap = '';
    for (const [k, n] of this.tired) this.tired.set(k, damp(n, 0, 1 / TIRED.for, dt));
    this.settle(scene);
    this.beware(scene);
    this.suffer(scene, dt);
    if (sammy.boosting && !ride.boosting) this.kit.play('boost', 0.9);
    // From here on it is a race.
    if (phase !== 'ride') this.rung = false;
    else if (!this.rung && sammy.z > RACE) {
      this.rung = true;
      if (sammy.z < RACE + 40) this.kit.play('ro-lap');
    }

    // Whoever stays up for a while is cheered from the pavement.
    this.up = sammy.wheel > 0.5 ? this.up + dt : 0;
    this.hoarse -= dt;
    this.breath -= dt;
    this.tune -= dt;
    if (this.up > 0.9 && this.hoarse < 0 && phase === 'ride') {
      this.hoarse = 9;
      this.kit.from('ro-cheer', part.id === 'park' ? 0.8 : 1, 1, sammy.x > 0 ? 0.6 : -0.6, 0.8);
    }
    // Two who ride side by side change places all the time. A new place is worth a note, and a loss only one that lasts.
    this.behind = phase === 'ride' && scene.place > this.rank ? this.behind + dt : 0;
    if (this.behind > 1.2) {
      this.rank = scene.place;
      this.kit.climb(this.rank, false);
    }
    if (phase === 'wait') this.toasts = 0;
    if (scene.t < SORTS) this.rank = scene.place;
    if (phase === 'over') this.river(scene, dt);
    const sits = sammy.act === 'sit';
    if (sits && !this.sat) this.kit.play('ro-dizzy');
    this.sat = sits;
    this.birds -= dt;
    for (const o of scene.things) {
      if (o.id !== 'pigeons' || !o.gone || o.t > 0.1 || this.birds > 0) continue;
      this.birds = 1;
      this.at('pigeons', 1, 1, o.x, o.z, scene, true);
    }
  }

  /**
   * A hand goes up beside him. One hears at once what is in it, and then a breath that grows and ends with the blow, so that one can answer by ear. With something
   * heavy it takes longer, and how long, one sees as soon as the arm moves. If something else happens to that arm, the breath stops.
   */
  private beware(scene: Evening): void {
    const { sammy, t } = scene;
    const { raises: r, seen } = this;
    if (r && r.id !== 'sammy' && r.act === 'swing' && r.at < 0.5) {
      if (!seen || r.at <= seen.at) return;
      const left = ((0.5 - r.at) * (t - seen.t)) / (r.at - seen.at), rate = VOICE[r.id][2];
      this.seen = null;
      this.raised = this.at('ro-raise', 1, 1, r.x, r.z, scene, true, rate < 1 ? 1 : rate > 1.1 ? 2 : 0, Math.max(0, left - BREATH)) ?? null;
      return;
    }
    this.raised?.stop();
    this.raises = this.raised = this.seen = null;
    for (const o of scene.rivals) {
      if (o.act !== 'swing' || o.at >= 0.5 || Math.abs(o.z - sammy.z) > MEANT.z || Math.abs(o.x - sammy.x) > MEANT.x) continue;
      this.raises = o;
      this.seen = { t, at: o.at };
      this.at('ro-grab', 1, 1, o.x, o.z, scene, true, hand(o.weapon));
      return;
    }
  }

  /** What becomes of whoever has been struck: one hears what one sees, just when one sees it. The lighter somebody is, the higher that sounds. */
  private suffer(scene: Scene, dt: number): void {
    const me = scene.sammy.z;
    for (const [id, o] of this.taken) {
      const r = this.rider(id, scene), a = o.by && ANSWERS[o.by];
      if (a && id !== 'sammy') {
        const on = a.sees(r, o.on, dt > 0 ? (r.x - o.x) / dt : 0), turns = on !== o.on;
        o.on = on;
        o.next = turns || o.next < 0 ? FLAPS : o.next - dt;
        const cue = turns ? (on ? a.begins : a.ends) : on && o.next < 0 ? a.goes : undefined;
        if (cue && o.n < a.times) {
          const [name, volume, rate, later] = cue, k = o.n++;
          if (o.loud) this.at(name, volume * o.loud * a.fades ** k, rate * VOICE[id][2] * a.rises ** k, r.x, o.his ? clamp(r.z, me - BESIDE, me + BESIDE) : r.z, scene, false, name === 'ro-swing' ? 2 * hand(o.by) + (this.arm++ & 1) : undefined, later);
        }
      }
      o.x = r.x;
      o.t += dt;
      // The bicycle lies down when its rider has come to rest.
      if (o.lies < Infinity && (o.lies -= dt) < 0 && !aloft(r) && !r.shows) {
        o.lies = Infinity;
        this.at('clatter', 0.8, 0.95, r.x, r.z, scene, o.his);
      }
      if (o.t > REMEMBERS) this.taken.delete(id);
    }
  }

  /** How loud everybody in the band is to play in the `bar`th bar of a part. */
  band(sheet: Sheet, bar: number, out: Levels): Levels {
    return players(sheet, bar, this.moment, out);
  }

  /** At the river one after the other throws up an arm. They have their say, and calm down after a while. */
  private river(scene: Scene, dt: number): void {
    this.toast -= dt;
    if (this.toast > 0) return;
    for (const r of scene.rivals) {
      if (r.act !== 'cheer' || r.at > 0.3 || r.id === this.last || r.id === 'sammy') continue;
      const [, whoa, rate, bell] = VOICE[r.id];
      this.last = r.id;
      this.toast = 0.9 + 0.35 * this.toasts++;
      if (this.toasts % 2) this.at('ro-bell', 0.6, 1, r.x, r.z, scene, true, bell);
      else this.at('ro-whoa', 0.7, rate * 1.12, r.x, r.z, scene, true, whoa);
      return;
    }
  }

  /** What had to wait until the whole story was told. */
  private settle(scene: Scene): void {
    if (this.lashed) this.whoosh(this.lashed, scene);
    // His own balloon has found nobody: he hears where it came down, further away than one that hits.
    if (this.wet) this.at('ro-splash', this.wet.of === 'balloon' ? 0.55 : 1, 1, this.wet.x, this.wet.z, scene, this.wet.of === 'balloon');
    if (this.wheeled >= 0 && scene.sammy.act !== 'fall') {
      this.kit.play('wheel-down', 0.7);
      // Here everybody is on one wheel all the time: only a long one is worth a tune, and not every time.
      if (this.wheeled >= 36 && this.tune < 0 && !this.struck && scene.phase === 'ride') {
        this.tune = 9;
        this.kit.play('wheelie', 0.9);
      }
    }
    this.lashed = this.wet = null;
    this.wheeled = -1;
    this.struck = false;
  }

  /** Something has happened. */
  react(h: Happening, scene: Evening): void {
    const { kit } = this;
    const me = scene.sammy;
    switch (h.kind) {
      case 'steal':
        // It is in his own hand by now.
        kit.from('ro-grab', 1, 1, 0, 1, hand(me.weapon), 0.03);
        kit.play('ro-steal', 1, 1, 0.08);
        break;
      case 'dry':
        kit.play('menu-back', 1, 0.8);
        break;
      case 'land':
        kit.play('land-soft', 0.9);
        kit.play('rattle', 1);
        break;
      case 'finish':
        // Those at the river do not wait for the bar line, as the band does. Whoever comes first hears it from both sides.
        if (scene.made === false) break;
        kit.from('ro-cheer', 1, 1, -0.5, 1);
        if (scene.place === 1) kit.from('ro-cheer', 1, 1, 0.5, 1, undefined, 0.45);
        break;
      case 'swing':
        if (h.who !== 'sammy') {
          this.lashed = h;
          break;
        }
        this.whoosh(h, scene);
        // Room for the slap before there is one.
        if (!THROWN.has(h.weapon) && scene.rivals.some((r) => Math.abs(r.z - me.z) < REACH.z && Math.abs(r.x - me.x) < REACH.x)) kit.lead('blow', REACH.time);
        break;
      case 'hit': {
        const his = h.by === 'sammy', name = HIT[h.weapon ?? 'shove'], tired = this.tired.get(name) ?? 0;
        // What he gets himself he always gets in full.
        const loud = his ? 1 / (1 + TIRED.by * tired) : 1;
        // Foam hits to both sides at once. The second one answers the first.
        const twin = this.slap === name;
        this.slap = name;
        if (h.weapon === 'balloon') this.wet = null;
        this.at(name, twin ? 0.6 * loud : loud, h.who === 'sammy' ? 0.92 : 1, h.x, h.z, scene, his || h.who === 'sammy', undefined, twin ? 0.07 : 0);
        if (h.who === 'sammy') {
          this.struck = true;
          this.lashed = null;
          break;
        }
        this.taken.set(h.who, { by: h.weapon, his, loud: twin || (h.weapon === 'noodle' && tired > TIRED.foam) ? 0 : his ? loud : THEIRS, t: 0, x: h.x, on: h.weapon === 'fish' && h.side > 0, next: FLAPS, n: 0, lies: Infinity });
        // Two others settle it without a word: a voice would sound as if it was him who had hit somebody.
        if (!his) break;
        this.tired.set(name, tired + 1);
        // Foam hurts nobody, and whoever goes down has more to say in a moment.
        if (h.weapon === 'noodle' || this.rider(h.who, scene).balance <= 0) break;
        this.yuck = h.weapon === 'fish' && !this.yuck;
        this.says(this.yuck ? 'ro-eww' : 'ro-oof', h.who, h.x, h.z, scene, true);
        break;
      }
      case 'fall':
        // One thing after the other: the slap, the opinion about it, and then the bike.
        if (h.who === 'sammy') {
          kit.play('crash', 1, 1, this.struck ? 0.12 : 0);
          kit.fall();
        } else {
          // Whoever rides into a cab with a newspaper in his face has Sammy to thank for it.
          const o = this.taken.get(h.who);
          this.says('ro-whoa', h.who, h.x, h.z, scene, o?.his ?? false);
          this.taken.set(h.who, { ...(o ?? { by: null, his: false, loud: 0, x: h.x, on: false, next: 0, n: 0 }), t: 0, lies: LIES });
        }
        break;
      case 'pick':
        kit.from('ro-grab', 1, 1, 0, 1, hand(h.weapon));
        kit.play('ro-pick', 1, 1, 0.05);
        break;
      case 'broke':
        // Whoever has thrown the last one has nothing in his hand that could break.
        if (!THROWN.has(h.weapon)) kit.from('ro-break', 1, 1, 0, 1, hand(h.weapon) - 1, 0.2);
        break;
      case 'catch': {
        const r = this.rider(h.who, scene);
        this.at('ro-yum', 1, 1, r.x, r.z, scene, true);
        break;
      }
      case 'crumbs':
        // A small dry crack, higher than that of a whole loaf.
        this.at('ro-break', 0.5, 1.35, h.x, h.z, scene, true, hand('bread') - 1);
        break;
      case 'splash': {
        // Tyres in a puddle, his or somebody else's, or a balloon that may have found somebody.
        if (!scene.things.some((o) => o.id === 'puddle' && o.x === h.x && o.z === h.z)) this.wet = h;
        else {
          const own = this.does(h, scene);
          if (!this.still(`puddle ${own}`)) this.at('splash', 1, 1, h.x, h.z, scene, own);
        }
        break;
      }
      case 'bump': {
        // The others ride into cabs as well, and right beside him.
        const own = this.does(h, scene);
        if (this.still(`${h.car} ${own}`)) break;
        if (h.car === 'cone' || h.car === 'bags') this.at('carton', 0.9, 1.05, h.x, h.z, scene, own);
        else if (h.car === 'barrier') this.at('clatter', 1, 1, h.x, h.z, scene, own);
        else if (h.car === 'pothole') this.at('land-hard', 0.8, 1, h.x, h.z, scene, own);
        else {
          this.at('ro-bump', 1, 1, h.x, h.z, scene, own);
          if (own) this.struck = true;
        }
        break;
      }
      case 'close':
        this.at('ro-close', 1, 1, h.x, me.z, scene, true);
        break;
      case 'door':
        // It opens far ahead of him, and he had better know.
        kit.from('ro-door', 1, 1, clamp((h.x - me.x) / 2, -0.8, 0.8), 0.85);
        break;
      case 'horn':
        // Drivers need a moment to find it.
        this.at('ro-horn', 1, 1, h.x, me.z - 3, scene, true, HORN[h.car], 0.18);
        break;
      case 'bell': {
        if (h.who === 'sammy') break;
        const r = this.rider(h.who, scene), bell = VOICE[h.who][3];
        // It is behind him, so all it can say is left or right. At the red light somebody over there only passes the time.
        kit.from('ro-bell', 1, 1, clamp((r.x - me.x) / 1.5, -0.8, 0.8), scene.phase === 'wait' ? 0.4 : 0.9, bell);
        break;
      }
      case 'jump':
        kit.play('ro-ramp');
        break;
      case 'wheel':
        if (h.up) kit.play('wheel-up', 0.9, 1.12);
        else this.wheeled = h.metres;
        break;
      case 'block':
        this.hoarse = 9;
        this.together = TOGETHER;
        kit.from('ro-cheer', 1, 1, -0.5, 1);
        kit.swell('ro-block', RUN_UP, 0.9);
        break;
      case 'place':
        if (h.now >= this.rank || (scene.t > 0 && scene.t < SORTS)) break;
        this.rank = h.now;
        kit.climb(this.rank, true);
        break;
    }
  }

  /** An arm goes through the air: his own, one that has missed him, or somebody else's. Only he throws anything, the others shove with whatever that is. */
  private whoosh(h: Extract<Happening, { kind: 'swing' }>, scene: Scene): void {
    const r = this.rider(h.who, scene), own = h.who === 'sammy', throws = THROWN.has(h.weapon), k = throws ? 0 : hand(h.weapon);
    if (own && throws) this.at('toss', 0.9, 1, r.x, r.z, scene, true);
    else this.at('ro-swing', WEIGHT[k]!, 1, r.x, r.z, scene, own || r === this.raises, 2 * k + (this.arm++ & 1));
  }

  /** First the slap, then the opinion about it. */
  private says(what: 'ro-oof' | 'ro-eww' | 'ro-whoa', who: Exclude<RiderId, 'sammy'>, x: number, z: number, scene: Scene, mine: boolean): void {
    // Not everybody at once, and nobody twice in a row. Only whoever goes down always has a say.
    if (what !== 'ro-whoa' && this.breath > (who === this.last ? 0 : 0.6)) return;
    if (mine) {
      this.last = who;
      this.breath = 1.1;
    }
    const v = VOICE[who];
    this.at(what, 1, v[2], x, z, scene, mine, v[what === 'ro-oof' ? 0 : 1], what === 'ro-oof' ? 0.1 : what === 'ro-eww' ? 0.2 : 0.12);
  }

  /** Whether it is Sammy who rides into something there: whoever is nearest does. */
  private does({ x, z }: { readonly x: number; readonly z: number }, scene: Scene): boolean {
    const far = (r: Rider): number => (r.x - x) ** 2 + (r.z - z) ** 2, his = far(scene.sammy);
    return scene.rivals.every((r) => far(r) > his);
  }

  /** Whether it is the same as a moment ago. */
  private still(what: string): boolean {
    const last = this.into.get(what) ?? -Infinity;
    this.into.set(what, this.clock);
    return this.clock - last < STILL;
  }

  private rider(id: RiderId, scene: Scene): Rider {
    if (id !== 'sammy') for (const r of scene.rivals) if (r.id === id) return r;
    return scene.sammy;
  }

  /** From where it happens. What Sammy does or gets himself is always heard. All that is somebody else's is softer, and only near by. */
  private at(name: string, volume: number, rate: number, x: number, z: number, scene: Scene, mine: boolean, take?: number, later?: number): { stop(): void } | null | void {
    const dx = x - scene.sammy.x, d = dx * dx + (z - scene.sammy.z) ** 2;
    const near = mine ? 1 : OTHERS / (1 + d / 100);
    return near < LEAST ? null : this.kit.from(name, volume, rate, clamp(dx / Math.sqrt(d + 2.5), -0.8, 0.8), near, take, later);
  }
}

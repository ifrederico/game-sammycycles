import { approach, clamp, clamp01, damp, lerp } from '../utils/Math.ts';
import { hash2, noise01 } from '../utils/Random.ts';
import { RIDERS, type Act, type Look, type Rider, type RiderId, type WeaponId } from './Contract.ts';
import { SPLAT, type Reel } from './Gags.ts';
import { TEMPER } from './Stroke.ts';
import { armOf } from './Weapons.ts';

/**
 * Seconds from lifting a hand to the hit, and from there until it is back on the bars. Sammy is quick; the others can be seen coming, and long enough to do
 * something about it: a thumb needs 0.25 to 0.35 s until it taps. How long exactly is a matter of the evening (`Evening.winds`).
 */
const WINDS = { sammy: 0.09, rival: 0.5 } as const;
/** Share of that which a thumb that was down already may save him: the rest of it one sees. */
const SOONER = 0.7;
/** With less of his balance left than this he wobbles, one foot off its pedal, until he has so much of it again: the next blow is likely to be the last one. */
const SHAKY = { from: 0.34, to: 0.5 } as const;
const AFTER_HIT = { sammy: 0.24, rival: 0.3 } as const;
/** A swing at thin air: so many times as long until the hand is back, and metres per second it takes, but nobody gets any slower than that by it. */
const THIN_AIR = { late: 2, slows: 1, least: 9 } as const;
/** Seconds of a fall: off the bicycle, sitting on the road, getting up again. */
const DOWN = { sammy: { fall: 0.5, sit: 0.33, up: 0.32 }, rival: { fall: 1.1, sit: 1, up: 0.4 } } as const;
/** Seconds somebody staggers after a blow. */
const STAGGERS = { sammy: 0.32, rival: 0.5 } as const;
/** An arm that has just swung has little strength: this share of it at once, and all of it after so many seconds of rest. */
const TIRED = 0.3;
const RESTS = 0.8;
/** Leaning further than this he lets his feet rest. Sammy leans over from the first moment of a swing to the last, and would hardly get to pedal otherwise. */
const DEEP = { sammy: 0.45, rival: 0.32 } as const;
export const SNACK = 2.6;
const CHEERS = 1.3;
/** Seconds nothing can hurt somebody who has just got up. */
export const SAFE = 2.5;
/** Seconds without a blow after which the balance comes back, and how much of it per second. */
const CATCH_BREATH = 2;
const RECOVERS = 0.04;
/** Metres per second by which somebody who reels drops back beside Sammy. */
const LAGS = 0.9;
/** How hard the road takes hold of somebody who slides on it, the longer the harder. */
const DRAGS = 9;
/** Down comes whatever flies, in metres per second, per second. */
export const GRAVITY = 12;

/** How somebody swings over to the side: metres per second at most, how hard that is built up and taken away again, and how often per second he makes up what is left at the very end. */
export interface Swerve {
  readonly most: number;
  readonly hard: number;
  readonly soft: number;
}
/** Whoever is faster than that, as he has just left the road or gone up on one wheel, loses it this hard. */
const CATCHES = 64;

/** Somebody on a bicycle: where he is, what he does, and what his body does by itself. */
export class Body implements Rider {
  readonly id: RiderId;
  x = 0;
  y = 0;
  z = 0;
  v = 0;
  lean = 0;
  wheel = 0;
  poised = 0;
  pedal = 0.25;
  push = 0;
  act: Act = 'ride';
  side: -1 | 1 = 1;
  at = 0;
  weapon: WeaponId | null = null;
  wear = 0;
  balance = 1;
  safe = 0;
  boosting = false;
  /** Metres per second sideways and up. */
  vx = 0;
  vy = 0;
  /** And to the side out of somebody else's way. */
  given = 0;
  /** Where he was before this step. */
  x0 = 0;
  z0 = 0;
  /** The speed he is after, and how fast he may go at most because of what is in front of him. */
  want = 0;
  most = Infinity;
  /** How often what he holds has been used. */
  used = 0;
  /** Seconds he has been doing this. */
  clock = 0;
  /** Seconds he still rides in wavy lines, thanks to a fish. */
  woozy = 0;
  /** Sideways speed somebody else gave him. It fades. */
  knock = 0;
  /** Seconds since the last blow. */
  calm = 9;
  /** At the red light: looks at Sammy, or does what he does. */
  nods = false;
  /** The hand has come down: whatever is in reach is hit in this step. */
  strikes = false;
  /** Where he rolls to while he is down, if anywhere. */
  rolls = NaN;
  /** Metres per second at which a blow has sent him sliding along the road, 0 if he just stops, and how much faster than Sammy that is at first. */
  slides = 0;
  thrown = 0;
  /** Place in which he crossed the line. */
  home = 0;
  /** How he takes the last blow, seconds of that, how often he has left the road by it, and what it looks like now. */
  private reel: Reel | null = null;
  /** Metres in front of Sammy where he does that, further back the longer it takes, and whether it was Sammy who struck him. */
  beside = 0;
  his = false;
  /** That is over in this step, and he brakes until he is no faster than this. */
  recovers = false;
  drops = Infinity;
  private reeling = 0;
  private hop = 0;
  shows: Look | null = null;
  waits: 'foot' | 'rolls' | 'stands' | null = null;
  /** Share of its strength that is in this swing, and seconds the arm has rested. */
  force = 1;
  private rested = 9;
  /** How long what is in his hand takes, and how much longer until the hand is back if it has found nobody. */
  private heavy = 1;
  private late = 1;
  private readonly kind: 'sammy' | 'rival';
  /** Seconds from lifting a hand to the hit. */
  winds: number;
  shaky = false;
  /** Turns of the cranks until he lets it roll for a while, seconds of that, how often he has done it, and how fast he was in the last step. */
  private turns: number;
  private rolling = 0;
  private spells = 0;
  private was = 0;

  constructor(id: RiderId) {
    this.id = id;
    this.kind = id === 'sammy' ? 'sammy' : 'rival';
    this.winds = WINDS[this.kind];
    this.turns = this.some(TEMPER[id].goes);
  }

  get down(): boolean {
    return this.act === 'fall' || this.act === 'sit' || this.act === 'up';
  }

  /** Lifted a hand and has not struck yet. */
  get winding(): boolean {
    return this.act === 'swing' && this.at < 0.5;
  }

  /** Swings, or has just swung: the arm has not come to rest yet. */
  get spent(): boolean {
    return this.act === 'swing' || this.rested < RESTS;
  }

  /** Has a newspaper in his face. */
  get blind(): boolean {
    return this.act === 'hit' && this.reel !== null && this.reel.blind;
  }

  /** Is still busy with the last blow, and has other things to do than to be in front. */
  get reels(): boolean {
    return this.woozy > 0 || (this.reel !== null && !this.down);
  }

  /** Share of his weight that is left in the air. */
  get floats(): number {
    return this.reel ? this.reel.floats : 1;
  }

  private begin(act: Act): void {
    this.act = act;
    this.clock = this.at = 0;
    // He may look back while he rides on already. Whatever else he does ends it.
    if (act !== 'ride') this.reel = this.shows = null;
  }

  /** Moves towards `x`, `rate` times per second the way that is left, at `most` metres per second. */
  steer(x: number, rate: number, most: number, dt: number): void {
    const step = clamp((x - this.x) * (1 - Math.exp(-rate * dt)), -most * dt, most * dt);
    this.x += step;
    this.vx = step / dt;
  }

  /** Swings over to `x`: never faster than he can still come to rest there, and never past it. How fast he would like to be is what he leans for, a moment before he is that fast. */
  swerve(x: number, { most, hard, soft }: Swerve, dt: number): number {
    const off = x - this.x;
    const far = Math.abs(off);
    const near = hard / (soft * soft);
    const want = Math.sign(off) * Math.min(most, far < near ? far * soft : Math.sqrt(2 * hard * (far - near / 2)));
    this.vx = approach(this.vx, want, (Math.abs(this.vx) > Math.abs(want) ? CATCHES : hard) * dt);
    this.x += this.vx * dt;
    return want;
  }

  swing(side: -1 | 1): void {
    this.side = side;
    this.heavy = armOf(this.weapon).heavy;
    this.late = 1;
    this.force = lerp(TIRED, 1, clamp01(this.rested / RESTS));
    this.rested = 0;
    this.begin('swing');
  }

  /** The thumb was down so many seconds before anybody could know that it was a tap: his hand is on its way since then. */
  hurries(since: number): void {
    this.clock = Math.min(since, this.winds * this.heavy * SOONER);
  }

  /** The hand has come down where nobody is. */
  misses(): void {
    this.late = THIN_AIR.late;
    this.v = Math.min(this.v, Math.max(THIN_AIR.least, this.v - THIN_AIR.slows));
  }

  /** The answer to the blow that has just landed. `at`: metres in front of Sammy where he takes it, if it was not Sammy's. */
  takes(reel: Reel, at?: number): void {
    this.reel = reel;
    this.his = at === undefined;
    this.beside = at ?? reel.beside;
    this.reeling = this.hop = 0;
    this.knock = this.side * (reel.aside[0] ?? 0);
    // The picture stands still for a moment now, and it has to be the right one.
    this.suffer(reel, 0);
  }

  /** Knocked to a side. False if that was one too many. */
  hurt(take: number, side: -1 | 1, push: number): boolean {
    this.balance = Math.max(0, this.balance - take);
    this.calm = 0;
    this.knock = side * push;
    this.side = side;
    if (this.balance <= 0) {
      this.tumble(side);
      return false;
    }
    this.begin('hit');
    return true;
  }

  /** Has ridden into the back of something that goes on at `v`: flat against it for a moment, and then he comes off. Whose doing it was stays as it is. */
  splats(v: number): void {
    const { his } = this;
    this.takes(SPLAT, 0);
    this.his = his;
    this.knock = this.thrown = 0;
    this.v = this.slides = v;
  }

  tumble(side: -1 | 1): void {
    this.side = side;
    this.rolls = NaN;
    // Whoever sits on the road does not swim any more.
    this.slides = this.woozy = 0;
    this.boosting = false;
    this.begin('fall');
  }

  eat(): void {
    this.boosting = false;
    this.wheel = 0;
    this.begin('eat');
  }

  cheer(): void {
    this.begin('cheer');
  }

  /** Puts something new into his hand. */
  take(w: WeaponId | null): void {
    this.weapon = w;
    this.used = this.wear = 0;
  }

  /** What goes on by itself. */
  live(dt: number): void {
    this.clock += dt;
    this.safe = Math.max(0, this.safe - dt);
    this.woozy = Math.max(0, this.woozy - dt);
    this.calm += dt;
    this.strikes = false;
    // Over the line nobody is about to go down any more.
    this.shaky = this.balance < (this.shaky ? SHAKY.to : SHAKY.from) && !this.down && !this.home;
    const reeled = this.reels;
    if (this.calm > CATCH_BREATH && !this.down) this.balance = Math.min(1, this.balance + RECOVERS * dt);
    this.knock = damp(this.knock, 0, this.reel ? this.reel.fades : 6, dt);
    if (this.reel) this.suffer(this.reel, dt);
    const { kind, clock } = this;
    if (this.act !== 'swing') this.rested += dt;
    if (this.act === 'swing') {
      // Nobody is ever hit sooner than he can do something about it, however light the thing is.
      const wind = this.winds * (kind === 'rival' ? Math.max(1, this.heavy) : this.heavy);
      const was = this.at;
      this.at = clock < wind ? (0.5 * clock) / wind : 0.5 + (0.5 * (clock - wind)) / (AFTER_HIT[kind] * this.heavy * this.late);
      this.strikes = was < 0.5 && this.at >= 0.5;
      if (this.at >= 1) this.begin('ride');
    } else if (this.act === 'hit') this.pass(this.reel ? this.reel.lasts : STAGGERS[kind], 'ride');
    else if (this.act === 'fall') this.pass(DOWN[kind].fall, 'sit');
    else if (this.act === 'sit') this.pass(DOWN[kind].sit, 'up');
    else if (this.act === 'eat') this.pass(SNACK, 'ride');
    else if (this.act === 'cheer') this.pass(CHEERS, 'ride');
    else if (this.act === 'up' && this.pass(DOWN[kind].up, 'ride')) {
      this.safe = SAFE;
      this.balance = 1;
    }
    if (reeled) this.beside -= LAGS * dt;
    this.recovers = reeled && !this.reels && !this.down;
    // Whoever is struck slides along beside the others first, and only then drops back: every fall is a small story, and it wants to be seen.
    if (this.act === 'fall' && this.slides > 0) this.v = Math.max(4, this.slides - DRAGS * this.clock * this.clock);
    else if (this.down) this.v = damp(this.v, 0, this.act === 'fall' ? 2.6 : 9, dt);
    this.poised = this.act === 'ride' && this.wheel > 0.5 && this.wheel < 0.86 ? this.poised + dt : 0;
    this.legs(dt);
  }

  /** Up again as often as the blow is good for, and always the drawing that belongs to this moment. */
  private suffer({ hops, aside, shows }: Reel, dt: number): void {
    this.reeling += dt;
    if (this.y <= 0 && this.hop < hops.length) {
      this.knock = this.side * aside[this.hop]!;
      this.vy = hops[this.hop++]!;
      this.y = 1e-3;
    }
    this.shows = null;
    for (const beat of shows) if (beat.at <= this.reeling) this.shows = this.side < 0 ? beat.left : beat.right;
    if (this.act === 'ride' && !this.shows) this.reel = null;
  }

  /** Something between the two, another every time, and the same on every ride. */
  private some([least, most]: readonly [number, number]): number {
    return lerp(least, most, noise01(hash2(RIDERS.indexOf(this.id) * 17 + 3, this.spells)));
  }

  /**
   * The cranks turn at the pace of his legs, not of the wheels. After some turns he lets it roll, and whenever his body has something else to do: in a bend, on the
   * back wheel, in the air, with a hand off the bars. They never stop just anywhere: the pedals come to rest level, in a bend with the outer foot down.
   */
  private legs(dt: number): void {
    const { id, v } = this;
    const { turns, sprint, goes, rolls } = TEMPER[id];
    const slows = v < this.was - 2.5 * dt;
    this.was = v;
    const deep = Math.abs(this.lean) > DEEP[this.kind];
    const free = this.act === 'ride' && v > 0.5 && this.y <= 0 && this.wheel < 0.12 && !deep;
    this.rolling = Math.max(0, this.rolling - dt);
    if (this.turns <= 0 && !this.boosting) {
      this.spells++;
      this.turns = this.some(goes);
      this.rolling = this.some(rolls);
    }
    const works = free && (this.boosting || (this.rolling <= 0 && !slows));
    this.push = approach(this.push, works ? (this.boosting ? 1.5 : 1) : 0, (works ? 7 : 4.5) * dt);
    const pace = lerp(turns, sprint, clamp01((this.push - 1) * 2)) * clamp(0.4 + v / 14, 0.4, 1);
    if (works) {
      this.pedal = (this.pedal + pace * dt) % 1;
      this.turns -= pace * dt;
      return;
    }
    if (this.down) return;
    // The way that is left to where they come to rest, always forwards.
    const rest = deep ? (this.lean < 0 ? 0.5 : 0) : this.pedal % 1 <= 0.25 || this.pedal > 0.75 ? 0.25 : 0.75;
    const way = (rest - this.pedal + 1) % 1;
    if (way > 0.999 || way < 1e-4) this.pedal = rest;
    else this.pedal = (this.pedal + Math.min(way, pace * clamp(way * 7, 0.25, 1) * dt)) % 1;
  }

  /** True when it is over and the next thing begins. */
  private pass(seconds: number, next: Act): boolean {
    this.at = this.clock / seconds;
    if (this.at < 1) return false;
    this.begin(next);
    return true;
  }
}

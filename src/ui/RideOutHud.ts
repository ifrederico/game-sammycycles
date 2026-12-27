import { BIG, textWidth } from '../art/Font.ts';
import { C } from '../art/Palette.ts';
import type { Renderer } from '../rendering/Renderer.ts';
import { CREW, type Happening, type Rider, type RiderId, type SectionId } from '../rideout/Contract.ts';
import { MOVES, type Move } from '../rideout/Light.ts';
import { CELL, type RideOut } from '../rideout/RideOut.ts';
import type { Evening, Special } from '../rideout/Evening.ts';
import { RACE } from '../rideout/Rivals.ts';
import type { StreetView } from '../rideout/view/StreetView.ts';
import { ARMS } from '../rideout/Weapons.ts';
import { clamp01, damp } from '../utils/Math.ts';
import { armSprite } from './ArmArt.ts';
import { faceSprite, type Rival } from './FaceArt.ts';
import { glass, parts, pauseGlass } from './Glass.ts';
import { grouped, type Ui } from './Ui.ts';
import { GLASS } from './UiArt.ts';

/** Behind the number of a place. */
export const ordinal = (n: number): string => (n === 1 ? 'ST' : n === 2 ? 'ND' : n === 3 ? 'RD' : 'TH');

const PLACES: Readonly<Record<SectionId, string>> = { harlem: 'HARLEM', park: 'THE PARK', square: 'THE SQUARE', sunset: 'INTO THE SUN' };
/** What people call an evening with something special about it. */
const NIGHTS: Readonly<Record<Special, string>> = { rush: 'RUSH HOUR', ramps: 'FLYING NIGHT', water: 'BALLOON NIGHT', market: 'FISH MARKET', wheels: 'WHEELIE NIGHT' };

/** Who may come again tomorrow: the first of them, or whoever is ahead of the one whose evening it is. */
export const whoGoesOn = ({ needs, host }: Evening): string => (host ? `BEAT ${CREW[host.id]}` : needs > 1 ? `TOP ${needs} GO ON` : 'ONLY THE FIRST GOES ON');

/** The same under a loss, where BEAT NANA would read as if he had. The line above it says who is meant. */
export const whoWentOn = (evening: Evening): string => (evening.host ? 'WHOEVER IS AHEAD GOES ON' : whoGoesOn(evening));

/** So far. The setting for miles is about speed alone: ways are metres in both rides. */
export const far = (metres: number, whole: (v: number) => number = Math.round): string => `${grouped(whole(metres))} M`;

/** What it was all about in the end: how far he was behind whoever's evening it was, or behind the last place that was good enough. Less than a metre is a wheel. Or that he was ahead of the host. */
export const versus = ({ short, host, evening }: RideOut): string => {
  if (short) return `${short.by < 1 ? 'A WHEEL' : far(short.by)} BEHIND ${host ? CREW[host.id as Rival] : `${evening.needs}${ordinal(evening.needs)}`}`;
  return host ? `AHEAD OF ${CREW[host.id as Rival]}` : '';
};

/** Seconds a name stays, and between how many metres behind Sammy and in front of him somebody has to be to get his. */
const NAMED = 1.2;
const BESIDE = [-0.2, 1.6] as const;
/** So far behind him nobody is seen any more, and his name would stand over somebody else. */
const LOST = -0.4;
/** Metres from the middle of Sammy to his hands. */
const BROAD = 0.5;
/** Where the middle of a name stands, `wide` pixels long: over its owner, but never across Sammy, who reaches from `from` to `to`. There it goes to the side its owner is on. */
export const nameAt = (x: number, y: number, wide: number, him: { from: number; to: number; top: number; bottom: number }): number => {
  const half = wide / 2 + 2;
  if (y + BIG.height < him.top || y > him.bottom || x + half <= him.from || x - half >= him.to) return x;
  return x >= (him.from + him.to) / 2 ? him.to + half : him.from - half;
};

/** Pixels across the face of whoever's evening it is. */
const FACE = 48;
/** Seconds the light has to have been there to count as seen. */
const READ = 1.5;
/** What one does with a thumb, a pad or keys, and what comes of it. */
const GESTURES: Readonly<Record<Move, readonly [touch: string, pad: string, keys: string, does: string]>> = {
  steer: ['SLIDE', 'STICK', 'ARROWS', 'STEER'],
  swing: ['TAP', 'A', 'SPACE', 'SWING'],
  wheel: ['PULL DOWN', 'B', 'DOWN', 'WHEELIE'],
  boost: ['PUSH UP', 'X', 'UP', 'BOOST'],
};
/** How the book remembers that somebody is still being shown them, and which of them he has used in a ride. Older books have none of this: whoever wrote them knows. */
const SHOWN = 'ny';
const GAP = 7;
const LINE = 12;
const APART = 20;
/** Behind the wheelie stands the bolt of the display, as that is what fills it. */
const BOLT = 10;
const used = (m: Move): string => `${SHOWN}-${m}`;

/** What his thumb can do, under his wheels, where nobody stands. It all works at the red light already, and whatever he has tried there has a tick. */
export const gestures = (ui: Ui, moves: readonly Move[], tried: ReadonlySet<Move> | null = null, pad = false): void => {
  const how = ui.touch ? 0 : pad ? 1 : 2;
  const wide = (m: Move, i: 0 | 1 | 2 | 3): number => textWidth(BIG, GESTURES[m][i]) + (m === 'wheel' && i === 3 ? BOLT : 0);
  const say = (m: Move, x: number, y: number): void => {
    const done = tried?.has(m) ?? false;
    ui.say(GESTURES[m][how], x, y, done ? C.mint : C.paper, 2);
    ui.say(GESTURES[m][3], x + GAP, y, done ? C.mint : C.taxi);
    if (m === 'wheel') ui.stamp('icon-bolt', x + GAP + wide(m, 3) - 4, y + 3);
    if (done) ui.stamp('sign-tick', x + GAP + wide(m, 3) + 6, y + 1, 1, C.mint);
  };
  const mid = Math.round(ui.w / 2);
  if (ui.portrait) {
    // One under the other, and all of them on one axis.
    const [left, right] = [Math.max(0, ...moves.map((m) => wide(m, how))), Math.max(0, ...moves.map((m) => wide(m, 3)))];
    const x = mid + Math.round((left - GAP - right) / 2);
    moves.forEach((m, i) => say(m, x, Math.round(ui.h * 0.815) + i * LINE));
    return;
  }
  // A wide picture has one line of room for it.
  const all = moves.reduce((w, m) => w + wide(m, how) + GAP + wide(m, 3), (moves.length - 1) * APART);
  let x = mid - Math.round(all / 2);
  for (const m of moves) {
    say(m, x + wide(m, how), ui.h - 15 - ui.inset.b);
    x += wide(m, how) + GAP + wide(m, 3) + APART;
  }
};

/** What a ride-out puts on the screen: the place, the weapon, the boost, the way to the river. Now and then a word. */
export class RideOutHud {
  /** Only the street, for pictures. */
  hidden = false;
  private pop = 0;
  private better = true;
  private word = { text: '', rgb: 0, t: 99, life: 1 };
  /** The evening while they wait at the light, the name of the place when they come to another one. */
  private card = { text: '', name: '', small: '', face: '', t: 99, life: 0 };
  private readonly met = new Set<RiderId>();
  private tag = { who: null as RiderId | null, t: 99 };
  private armPop = 0;
  private fuel = 0;
  /** The list in the book of what somebody has been told, and what of it he has not used yet: that is said again at every light. */
  private briefed: string[] = [];
  private missing: Move[] = [];
  private read = 0;

  reset(ride: RideOut, briefed: string[]): void {
    const { n, special, host } = ride.evening;
    const night = special ? NIGHTS[special] : '';
    this.briefed = briefed;
    if (!briefed.includes('rideout') && !briefed.includes(SHOWN)) briefed.push(SHOWN);
    this.missing = briefed.includes(SHOWN) ? MOVES.filter((m) => !briefed.includes(used(m))) : [];
    // Nobody rides without steering, so that one is only for the very first time.
    if (briefed.includes('rideout')) this.missing = this.missing.filter((m) => m !== 'steer');
    this.read = 0;
    this.pop = this.armPop = 0;
    this.word.t = this.tag.t = 99;
    this.card = { text: `EVENING ${n}`, name: host ? `${CREW[host.id]}'S ${night || 'RIDE'}` : night, small: whoGoesOn(ride.evening), face: host ? faceSprite(host.id) : '', t: 0, life: 0.4 - ride.t };
    this.met.clear();
    this.fuel = 0;
  }

  private say(text: string, rgb: number, life = 0.9): void {
    this.word = { text, rgb, t: 0, life };
  }

  /** The same button as in the hills. */
  pause(ui: Ui): void {
    pauseGlass(ui);
  }

  /** He has done it where it counts. */
  private learn(move: Move): void {
    if (this.missing.includes(move) && !this.briefed.includes(used(move))) this.briefed.push(used(move));
  }

  react(h: Happening, ride: RideOut): void {
    if (ride.phase === 'ride') {
      if (h.kind === 'swing' && h.who === 'sammy') this.learn('swing');
      else if (h.kind === 'wheel') this.learn('wheel');
    }
    if (h.kind === 'go') {
      this.say('GO!', C.mint, 0.8);
      // Everybody has read the evening by now, and nothing hangs in the way of the first metres.
      this.card.t = this.card.life;
    }
    else if (h.kind === 'block' && ride.phase === 'ride') this.say('WHOLE BLOCK!', C.taxi, 1.4);
    // Two may be luck.
    else if (h.kind === 'bowl' && h.riders > 2) this.say('STRIKE!', C.taxi, 1.2);
    else if (h.kind === 'steal') this.say('MINE!', C.mint, 0.8);
    else if (h.kind === 'snatch') this.say('HEY!', C.peach, 0.8);
    else if (h.kind === 'pick' || h.kind === 'broke') this.armPop = 1;
    else if (h.kind === 'section') this.card = { text: PLACES[h.id], name: '', small: '', face: '', t: 0, life: 2.4 };
    else if (h.kind === 'place') {
      this.pop = 1;
      this.better = h.now < h.before;
    }
  }

  /** `quiet`: a plate hangs in front of it, and no big words shine through. */
  draw(ui: Ui, ride: RideOut, view: StreetView, r: Renderer, dt: number, pad: boolean, quiet: boolean): void {
    if (this.hidden) return;
    const { inset } = ui;
    const { sammy } = ride;
    if (sammy.boosting) this.learn('boost');
    this.pop = Math.max(0, this.pop - dt * 3);
    this.armPop = Math.max(0, this.armPop - dt * 4);
    this.word.t += dt;
    // One thing at a time: the name of a place waits until a word has been said.
    const talk = this.word.t < this.word.life;
    if (!talk) this.card.t += dt;
    this.tag.t += dt;
    const mid = Math.round(ui.w / 2);
    if (ride.phase === 'home' || ride.phase === 'over') return this.arrival(ui, ride, mid);

    const x = 9 + inset.l;
    const y = 8 + inset.t;
    // On the left how he stands: the place, large, and how far it is to the river.
    const n = String(ride.place);
    const { needs, host } = ride.evening;
    const rgb = this.pop > 0.35 ? (this.better ? C.mint : C.peach) : ride.place === 1 ? C.taxi : C.paper;
    const beside = x + textWidth(BIG, n) * 3 + 7;
    ui.say(n, x, y - (this.pop > 0.7 ? 1 : 0), rgb, 0, 3);
    ui.say(ordinal(ride.place), beside, y + 1, rgb);
    // From the banner over the last stretch on it counts: the metres are gold, and what he has to do is green and ticked as long as this is good enough for tomorrow.
    const last = sammy.z >= RACE;
    const made = last && ride.made;
    const goal = ui.small(host ? `BEAT ${CREW[host.id]}` : needs > 1 ? `TOP ${needs}` : 'BE FIRST', beside, y + 16, made ? C.mint : C.cream);
    if (made) ui.stamp('sign-tick', beside + goal + 7, y + 18, 1, C.mint);
    ui.small(`${far(ride.course.length - sammy.z, (v) => Math.ceil(v / 10) * 10)} TO ${ride.phase === 'wait' ? 'THE RIVER' : 'GO'}`, x, y + 27, last ? C.taxi : C.cream);

    // On the right what he has: the boost in three parts, bright when they are full, with the bolt that means it everywhere.
    const right = ui.w - inset.r - (ui.touch ? 35 : 9);
    this.fuel = damp(this.fuel, ride.fuel, 14, dt);
    for (let i = 0; i < 3; i++) {
      const full = ride.fuel >= (i + 1) * CELL - 0.01;
      ui.bar(right - 46 + i * 16, y + 4, 14, 5, clamp01((this.fuel - i * CELL) / CELL), full ? C.cyan : 0x4a8a9a);
    }
    ui.stamp('icon-bolt', right - 53, y + 6, ride.fuel >= CELL - 0.01 ? 1 : 0.5);
    // And what he holds, and how often it will do.
    const { weapon } = sammy;
    // A plate would hide half of it.
    if (weapon && !quiet) {
      const cx = right - 19;
      const cy = y + 34;
      const { uses } = ARMS[weapon];
      glass(ui, cx, cy, GLASS, 1);
      parts(ui, cx, cy, uses, uses - sammy.used);
      ui.stamp(armSprite(weapon), cx, cy - (ui.still ? 0 : Math.round(3 * this.armPop)));
    }

    // Names, once.
    for (const b of ride.rivals) {
      const by = b.z - sammy.z;
      if (this.met.has(b.id) || by < BESIDE[0] || by > BESIDE[1] || ride.phase !== 'ride' || this.tag.t < NAMED || !this.spot(ui, b, sammy, view, r)) continue;
      this.met.add(b.id);
      this.tag = { who: b.id, t: 0 };
    }
    const who = this.tag.t < NAMED ? ride.rivals.find((b) => b.id === this.tag.who) : null;
    // Whoever is struck has something else to show than his name.
    if (who && (who.down || who.act === 'hit' || who.z - sammy.z < LOST)) this.tag.t = 99;
    else if (who) {
      const at = this.spot(ui, who, sammy, view, r);
      if (at) ui.say(CREW[who.id as Rival], at.x, at.y, C.paper, 1);
    }

    if (quiet) return;
    const { card } = this;
    if (talk) ui.headline(this.word.text, mid, Math.round(ui.h * 0.2), this.word.rgb);
    else if (card.t < card.life) {
      // In a wide picture the light hangs where a tall one has only sky, so there the evening stands beside it.
      // Whoever's evening it is looks at us from the left of it.
      const face = card.face ? FACE + 8 : 0;
      const wide = Math.max(textWidth(BIG, card.text) * 2, textWidth(BIG, card.name), textWidth(BIG, card.small));
      const all = (card.small && !ui.portrait ? Math.round(Math.min(ui.w * 0.77, ui.w - inset.r - (wide + face) / 2 - 12)) : mid);
      const at = all + (face >> 1);
      // On a short phone it moves up: its last line has to end above the red light.
      const top = Math.round(Math.min(ui.h * 0.2, card.name && ui.portrait ? ui.h * 0.31 - 46 : Infinity));
      ui.headline(card.text, at, top, C.cream, card.name ? 25 : card.small ? 13 : 0, Math.max(textWidth(BIG, card.name), textWidth(BIG, card.small)) + 12);
      if (face) ui.stamp(card.face, all - Math.round((wide + 12) / 2) - 2, top + 19);
      if (card.name) ui.say(card.name, at, top + 20, C.taxi, 1);
      if (card.small) ui.say(card.small, at, top + (card.name ? 32 : 21), C.mint, 1);
    }
    if (ride.phase !== 'wait') return;
    if ((this.read += dt) > READ && !this.briefed.includes('rideout')) this.briefed.push('rideout');
    gestures(ui, this.missing, ride.light.tried, pad);
  }

  /** Where somebody's name stands now. Nobody needs half of one at the edge of the picture. */
  private spot(ui: Ui, who: Rider, sammy: Rider, view: StreetView, r: Renderer): { x: number; y: number } | null {
    const { lens } = view;
    const [kx, ky] = [r.uiW / r.seenW, r.uiH / r.seenH];
    const [at, his] = [view.over(who), view.over(sammy)];
    const reach = (lens.X(sammy.x + BROAD, sammy.z) - lens.X(sammy.x, sammy.z)) * kx;
    const wide = textWidth(BIG, CREW[who.id as Rival]);
    const y = at.y * ky - 10;
    const x = nameAt(at.x * kx, y, wide, { from: his.x * kx - reach, to: his.x * kx + reach, top: his.y * ky, bottom: lens.Y(sammy.y, sammy.z) * ky });
    return x > wide / 2 + 3 && x < ui.w - wide / 2 - 3 ? { x, y } : null;
  }

  /** Across the line there is only the place, as large as it deserves, and who it was all about: above the sun when there is sky enough, and otherwise to its left. */
  private arrival(ui: Ui, ride: RideOut, mid: number): void {
    if (ride.rolled < 0.35 || ride.phase === 'over') return;
    const n = String(ride.place);
    const suffix = ordinal(ride.place);
    const w = textWidth(BIG, n) * 4 + 6 + textWidth(BIG, suffix) * 2;
    const x = mid - Math.round(ui.portrait ? w / 2 : w + ui.w * 0.13);
    const y = Math.round(ui.h * 0.13) - Math.round(14 * Math.exp(-(ride.rolled - 0.35) * 9));
    const rgb = ride.place === 1 ? C.taxi : C.paper;
    ui.say(n, x, y, rgb, 0, 4);
    ui.say(suffix, x + textWidth(BIG, n) * 4 + 6, y, rgb, 0, 2);
    const line = versus(ride);
    if (!line) return;
    const at = x + Math.round(w / 2);
    ui.say(line, at, y + 34, ride.made ? C.mint : C.peach, 1);
    if (ride.made) ui.stamp('sign-tick', at + Math.round(textWidth(BIG, line) / 2) + 7, y + 37, 1, C.mint);
  }
}

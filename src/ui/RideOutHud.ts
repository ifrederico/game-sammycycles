import { BIG, TINY, textWidth } from '../art/Font.ts';
import { C } from '../art/Palette.ts';
import type { Renderer } from '../rendering/Renderer.ts';
import type { Happening, RiderId, SectionId } from '../rideout/Contract.ts';
import { CELL, type RideOut } from '../rideout/RideOut.ts';
import type { Special } from '../rideout/Evening.ts';
import type { StreetView } from '../rideout/view/StreetView.ts';
import { ARMS } from '../rideout/Weapons.ts';
import { clamp01, damp } from '../utils/Math.ts';
import { armSprite } from './ArmArt.ts';
import { glass, parts, pauseGlass } from './Glass.ts';
import { grouped, type Ui } from './Ui.ts';
import { GLASS } from './UiArt.ts';

/** Behind the number of a place. */
export const ordinal = (n: number): string => (n === 1 ? 'ST' : n === 2 ? 'ND' : n === 3 ? 'RD' : 'TH');

/** Who is who, once, when he comes alongside for the first time. */
const NAMES: Readonly<Partial<Record<RiderId, string>>> = {
  kid1: 'JUNIOR', kid2: 'MO', kid3: 'ACE', kid4: 'BEANS', boom: 'BIG SOUND', nana: 'NANA', hotdog: 'FRANK', liberty: 'LIBERTY', suit: 'MR. WALL', chef: 'CHEF', turbo: 'TURBO',
};
const PLACES: Readonly<Record<SectionId, string>> = { harlem: 'HARLEM', park: 'THE PARK', square: 'THE SQUARE', sunset: 'INTO THE SUN' };
/** What people call an evening with something special about it. */
const NIGHTS: Readonly<Record<Special, string>> = { rush: 'RUSH HOUR', ramps: 'FLYING NIGHT', water: 'BALLOON NIGHT', market: 'FISH MARKET', wheels: 'WHEELIE NIGHT' };

/** Who may come again tomorrow. */
export const whoGoesOn = (needs: number): string => (needs > 1 ? `TOP ${needs} GO ON` : 'ONLY THE FIRST GOES ON');

/** Seconds a line has to have been there to count as read. */
const READ = 1.5;

/** What a ride-out puts on the screen: the place, the weapon, the boost, the way to the river. Now and then a word. */
export class RideOutHud {
  /** Only the street, for pictures. */
  hidden = false;
  private pop = 0;
  private better = true;
  private word = { text: '', rgb: 0, t: 99, life: 1 };
  /** The evening while they wait at the light, the name of the place when they come to another one. */
  private card = { text: '', name: '', small: '', t: 99, life: 0 };
  private readonly met = new Set<RiderId>();
  private tag = { who: null as RiderId | null, t: 99 };
  private armPop = 0;
  private fuel = 0;
  /** Somebody's very first one: the list in the book on which it stands as soon as the line has been read. */
  private news: string[] | null = null;
  private read = 0;

  reset(ride: RideOut, briefed: string[]): void {
    const { n, needs, special, host } = ride.evening;
    const night = special ? NIGHTS[special] : '';
    this.news = briefed.includes('rideout') ? null : briefed;
    this.read = 0;
    this.pop = this.armPop = 0;
    this.word.t = this.tag.t = 99;
    this.card = { text: `EVENING ${n}`, name: host ? `${NAMES[host.id]}'S ${night || 'RIDE'}` : night, small: whoGoesOn(needs), t: 0, life: 0.4 - ride.t };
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

  react(h: Happening, ride: RideOut): void {
    if (h.kind === 'go') this.say('GO!', C.mint, 0.8);
    else if (h.kind === 'block' && ride.phase === 'ride') this.say('WHOLE BLOCK!', C.taxi, 1.4);
    else if (h.kind === 'steal') this.say('MINE!', C.mint, 0.8);
    else if (h.kind === 'pick' || h.kind === 'broke') this.armPop = 1;
    else if (h.kind === 'section') this.card = { text: PLACES[h.id], name: '', small: '', t: 0, life: 2.4 };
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
    const { needs } = ride.evening;
    const rgb = this.pop > 0.35 ? (this.better ? C.mint : C.peach) : ride.place === 1 ? C.taxi : C.paper;
    const beside = x + textWidth(BIG, n) * 3 + 7;
    ui.say(n, x, y - (this.pop > 0.7 ? 1 : 0), rgb, 0, 3);
    ui.say(ordinal(ride.place), beside, y + 1, rgb);
    // Green and ticked as long as this is good enough for tomorrow.
    const goal = ui.small(needs > 1 ? `TOP ${needs}` : 'BE FIRST', beside, y + 16, ride.made ? C.mint : C.cream);
    if (ride.made) ui.stamp('sign-tick', beside + goal + 7, y + 18, 1, C.mint);
    ui.small(`${grouped(Math.ceil((ride.course.length - sammy.z) / 10) * 10)} M TO ${ride.phase === 'wait' ? 'THE RIVER' : 'GO'}`, x, y + 27, C.cream);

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
      if (this.met.has(b.id) || Math.abs(b.z - sammy.z) > 1.6 || ride.phase !== 'ride' || this.tag.t < 1.2) continue;
      this.met.add(b.id);
      this.tag = { who: b.id, t: 0 };
    }
    const who = this.tag.t < 1.2 ? ride.rivals.find((b) => b.id === this.tag.who) : null;
    if (who && who.z - view.lens.z > 2) {
      const k = r.uiW / r.seenW;
      const at = view.lens.X(view.lens.aside(who.x, who.z), who.z) * k;
      // Nobody needs half a name at the edge of the picture.
      if (at > 20 && at < ui.w - 20) ui.say(NAMES[who.id] ?? '', at, view.lens.Y(who.y + view.tall(who) + 0.06, who.z) * (r.uiH / r.seenH) - 10, C.paper, 1);
    }

    if (quiet) return;
    const { card } = this;
    if (talk) ui.headline(this.word.text, mid, Math.round(ui.h * 0.2), this.word.rgb);
    else if (card.t < card.life) {
      // In a wide picture the light hangs where a tall one has only sky, so there the evening stands beside it.
      const half = Math.max(textWidth(BIG, card.text) * 2, textWidth(BIG, card.name)) / 2 + 12;
      const at = card.small && !ui.portrait ? Math.round(Math.min(ui.w * 0.77, ui.w - inset.r - half)) : mid;
      // On a short phone it moves up: its last line has to end above the red light.
      const top = Math.round(Math.min(ui.h * 0.2, card.name && ui.portrait ? ui.h * 0.31 - 46 : Infinity));
      ui.headline(card.text, at, top, C.cream, card.name ? 23 : card.small ? 10 : 0, textWidth(BIG, card.name) + 12);
      if (card.name) ui.say(card.name, at, top + 20, C.taxi, 1);
      if (card.small) ui.small(card.small, at, top + (card.name ? 33 : 21), C.mint, 1);
    }
    if (this.news && ride.phase === 'wait') {
      if ((this.read += dt) > READ && !this.news.includes('rideout')) this.news.push('rideout');
      const line = ui.touch ? 'SLIDE TO STEER. TAP TO SWING. PULL DOWN: WHEELIE. PUSH UP: BOOST.' : pad ? 'STICK STEERS. A SWINGS. B: WHEELIE. X: BOOST.' : 'ARROWS STEER. SPACE SWINGS. DOWN: WHEELIE. UP: BOOST.';
      // Under his wheels, where nobody stands.
      const y0 = ui.portrait ? Math.round(ui.h * 0.84) : ui.h - 13 - inset.b;
      ui.wrap(line, ui.w - 40, TINY).forEach((s, i) => ui.small(s, mid, y0 + i * 9, C.paper, 1));
    }
  }

  /** Across the line there is only the place, as large as it deserves: above the sun when there is sky enough, and otherwise to its left. */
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
  }
}

import { mix } from '../art/Bitmap.ts';
import { BIG, BIG_OUT, TINY, glyphWidth, textWidth } from '../art/Font.ts';
import { C } from '../art/Palette.ts';
import { COMBO_STEPS, GAME, HOT } from '../game/GameConfig.ts';
import type { Session } from '../game/Session.ts';
import { Coach, noSkills, untold, type Skills, type Told } from '../player/Coach.ts';
import type { Settings } from '../systems/Storage.ts';
import { clamp, clamp01, damp, lerp } from '../utils/Math.ts';
import { ARRIVALS, LINE_COLORS } from '../world/Neighborhoods.ts';
import { STAGES } from '../world/Stages.ts';
import { TIMING, landing, pullIn } from './Motion.ts';
import { TRACK, glass, pauseGlass } from './Glass.ts';
import { EDGE, INK, grouped, type Ui } from './Ui.ts';
import { GLASS, TANK } from './UiArt.ts';
import { WordStack, skyX, skyY } from './WordStack.ts';

/** White, amber, red: the colour of a speed says whether it is still a good idea. */
const heat = (danger: number): number => (danger < 0.5 ? mix(C.paper, C.taxi, danger * 2) : mix(C.taxi, C.red, danger * 2 - 1));

/** Metres before the best distance from which on one feels it, and the share of the best at most: nobody is close to 200 m from the start. */
const CLOSE = 300;
/** Pips from the highest multiplier of a row to the next helmet, and pixels from one to the next. */
const PIPS = 10;
const STEP = 6;
/** Seconds that nothing is said, because a row has just broken. */
const SILENCE = 0.5;

/** The number of a row that has just broken, falling apart. */
interface Wreck {
  text: string;
  rgb: number;
  scale: number;
  t: number;
}

/** Seconds the name of a neighborhood stays up, and news on a phone held upright. */
const PLATE = 2.4;
const GLANCE = 2;
/** Seconds that the name waits for him to come down. Some flights are longer. */
const PATIENCE = 2.5;
/** Whoever has had news in front of him for so long has read it. If a word needs the place any sooner, the news comes back after it. */
const READ = 1.2;
/** Seconds of somebody's very first ride without news. */
const HUSH = 90;
/** How far over he is on one wheel when the button under the thumb turns red. */
const SHAKY = 0.35;
/** Seconds until the round buttons are all there, and until the light of a press is gone. */
const DAWN = 0.7;
const AFTERGLOW = 0.18;
/** The line about the one button stays so many seconds at most, and the keys of the other buttons so many. */
export const LINE = 7;
const KEYS = 5;
/** Seconds that a helmet takes from him to its place in the row. */
const COMES = 0.8;
/** Seconds down that are a dive, and not a finger that tries whether anything happens. */
const MEANT = 0.2;

/** What turns have doubled is pink, the number and the pips that count down until it is over. */
const comboColor = (m: number, hot: boolean): number => (hot ? C.pink : m >= 3 ? C.taxi : m >= 2 ? C.mint : C.paper);

/** Points in the interface that follow the ride, filled in by the game. */
export interface Anchor {
  /** Sammy, in interface pixels. */
  x: number;
  y: number;
  /** World metres → interface pixels. */
  toX: (m: number) => number;
  toY: (m: number) => number;
}

/**
 * Numbers at the edges, words only when something deserves them, and nothing at all across the road.
 */
export class HUD {
  private speed = 0;
  private pop = 0;
  private starPop = 0;
  private boostPop = 0;
  /** The last time the tank was not full. */
  private filling = 0;
  private lastMultiplier = 1;
  private lastHot = 0;
  private lastStreak = 0;
  /** How large a high multiplier may be written. */
  private largest = 3;
  /** When the multiplier last went up. */
  private raised = -9;
  private lastStars = 0;
  /** Seconds since the best distance was passed. */
  private beyond = 99;
  private readonly wreck: Wreck = { text: '', rgb: 0, scale: 2, t: 99 };
  /** The name of a neighborhood: seconds it has been up, and seconds it has waited before that. */
  private card = { stage: 0, cycle: 0, t: 99, waits: 0 };
  private readonly stack = new WordStack();
  /** Metres on one wheel as they are shown, and how long they stay up after it. */
  private readonly wheel = { metres: 0, left: 0, pop: 0 };
  /** Seconds since the start, as far as the round buttons care. */
  private since = 0;
  /** When each of them was last held. */
  private readonly lit: Record<string, number> = {};
  private readonly note = { text: '', icon: '', sub: '', t: 99, end: 0 };
  private readonly news: { text: string; icon: string; sub: string }[] = [];
  /** Seconds left in which only what matters now is said. */
  private hush = 0;
  private helmetPop = 0;
  /** The helmet that was just lost or mended. */
  private helmetAt = 0;
  private lastHelmets = GAME.helmets as number;
  /** A helmet on its way from him to its place in the row: seconds since it left, and from where. */
  private readonly comes = { t: 99, x: 0, y: 0 };
  private readonly coach = new Coach();
  /** The one line about the one button: seconds it has been up, seconds he has held, and whether he has flown since. */
  private readonly line = { t: 99, held: 0, flew: false };
  /** Seconds that the keys of the other buttons have been at the edge. */
  private keys = 99;
  /** What this player can do already, and what has been explained once and for all. */
  skills: Skills = noSkills();
  told: Told = untold();
  /** Sammy is being ridden with a gamepad. */
  pad = false;
  private dusk = 0;

  /** On somebody's very `first` ride there is enough to look at. For a minute and a half nothing is said but what happens to his helmets. */
  reset(first = false): void {
    this.hush = first ? HUSH : 0;
    this.speed = this.since = 0;
    for (const k in this.lit) this.lit[k] = -9;
    this.pop = this.starPop = this.boostPop = this.helmetPop = 0;
    this.lastMultiplier = 1;
    this.lastStreak = this.lastHot = 0;
    this.beyond = 99;
    this.raised = -9;
    this.lastStars = 0;
    this.lastHelmets = GAME.helmets;
    this.comes.t = 99;
    this.card.t = 99;
    this.stack.reset();
    this.note.t = 99;
    this.news.length = 0;
    this.coach.reset();
    this.line.t = this.keys = 99;
    this.wreck.t = 99;
    this.wheel.metres = this.wheel.left = this.wheel.pop = 0;
  }

  /**
   * One word in the sky. More important news, by `weight`, replaces less important news. Praise is only worth something in the moment in which it is earned:
   * so every plate that hangs there makes room for it. Only the name of a neighborhood, once it is up, and the one line of the very first ride stay.
   */
  shout(text: string, rgb: number = C.paper, big = false, life = 0.95, weight = big ? 2 : 1): void {
    if (this.line.t < LINE) {
      if (!this.line.flew) return;
      this.line.t = LINE;
    }
    this.stack.shout(text, rgb, big, life, weight);
  }

  /** He falls. Whatever praise still hangs there is not true any more. */
  unsay(): void {
    this.stack.reset();
  }

  arrive(stage: number, cycle: number): void {
    this.card = { stage, cycle, t: 0, waits: 0 };
  }

  /**
   * A quiet line at the bottom for things found and unlocked, small print below it. News waits its turn, unless it matters `now`.
   * False if it is not going to be said at all.
   */
  say(text: string, icon = '', now = false, sub = ''): boolean {
    if (this.hush > 0 && !now) return false;
    const n = this.note;
    if (now || n.t >= n.end) {
      Object.assign(n, { text, icon, sub, t: 0, end: this.news.length ? 1.9 : 3 });
    } else if (this.news.length < 4) {
      this.news.push({ text, icon, sub });
      // Whoever is showing makes room a little sooner.
      n.end = Math.min(n.end, Math.max(1.9, n.t + 0.15));
    }
    return true;
  }

  // ------------------------------------------------------------------

  draw(ui: Ui, s: Session, at: Anchor, settings: Settings, dt: number): void {
    const { stats, multiplier } = s.scoring;
    const { l, t, r, b } = ui.inset;
    const left = 9 + l;
    const top = 8 + t;
    const right = ui.w - 9 - r;
    const touch = ui.touch;
    const narrow = ui.portrait && right - left < 182;
    this.largest = narrow ? 2 : 3;
    this.speed = damp(this.speed, s.speed, 9, dt);
    this.since += dt;
    this.hush -= dt;

    // Where the city itself is made of bright lettering, the sky darkens a little behind the numbers, and only there: he flies between them.
    this.dusk = damp(this.dusk, STAGES[s.stage]!.id === 'chinatown' ? 1 : 0, 1.4, dt);
    if (this.dusk > 0.02) {
      for (let i = 0; i < 14; i++) {
        const y = i * 4 + (i ? t : -2);
        const a = this.dusk * 0.17 * (1 - i / 14) ** 0.8;
        for (let w = 60; w < 100; w += 8) {
          ui.rect(-2, y, l + w + 2, i ? 4 : 6 + t, INK, a);
          ui.rect(ui.w - r - w, y, r + w + 2, i ? 4 : 6 + t, INK, a);
        }
      }
    }
    this.pop = Math.max(0, this.pop - dt * 4);
    this.starPop = Math.max(0, this.starPop - dt * 7);
    this.boostPop = Math.max(0, this.boostPop - dt * 3);
    this.helmetPop = Math.max(0, this.helmetPop - dt * 1.4);
    const { streak, hot } = s.scoring;
    if (streak < this.lastStreak && this.lastMultiplier > 1) {
      // The very number that stood there falls, and what is left of it shows up in its place. A number that stays the same has not lost anything.
      if (multiplier < this.lastMultiplier) {
        Object.assign(this.wreck, { text: `×${this.lastMultiplier}`, rgb: comboColor(this.lastMultiplier, this.lastHot > 0), scale: this.lastMultiplier >= 5 ? this.largest : 2, t: 0 });
      }
      // Praise for a row that is no more would be mockery.
      this.stack.reset();
    }
    if (multiplier > this.lastMultiplier) this.pop = 1;
    // Every turn is worth the same three flashes, also one that only fills up the pips again.
    if (multiplier > this.lastMultiplier || hot > this.lastHot) this.raised = ui.time;
    this.lastHot = hot;
    this.lastMultiplier = multiplier;
    this.lastStreak = streak;
    if (stats.stars !== this.lastStars) {
      this.lastStars = stats.stars;
      this.starPop = 1;
    }
    if (s.helmets !== this.lastHelmets) {
      // One that is still on its way is not there to be lost.
      if (s.helmets < this.lastHelmets) this.comes.t = 99;
      this.helmetAt = Math.min(s.helmets, this.lastHelmets);
      this.lastHelmets = s.helmets;
      this.helmetPop = 1;
    }

    // Distance and speed.
    const v = this.speed * (settings.mph ? 2.23694 : 3.6);
    const kmh = String(Math.round(v));
    const unit = settings.mph ? 'MPH' : 'KM/H';
    this.metres(ui, s, left, top, dt);
    ui.say(kmh, left, top + 20, heat(s.danger));
    ui.small(unit, left + textWidth(BIG, kmh) + 4, top + 22, C.cream);
    // The multiplier is there for these: what a turn doubles is pink in both places.
    ui.small(`${grouped(stats.score)} PTS`, left, top + 33, hot > 0 ? C.pink : C.paper);

    // Stars, boost and helmets. On glass the boost is the rim of its button.
    let rx = right - (touch ? 26 : 0);
    const stars = grouped(stats.stars);
    ui.say(stars, rx, top - (this.starPop > 0.5 ? 1 : 0), this.starPop > 0 ? 0xffffff : C.paper, 2);
    ui.say('★', rx - textWidth(BIG, stars) - 4, top - (this.starPop > 0.5 ? 2 : 0), C.taxi, 2);
    if (!touch) this.boost(ui, s, rx, top + 12, settings.mode === 4);
    this.helmets(ui, s, rx + 3, top + (touch ? 12 : 21), at, dt);
    rx = ui.w / 2;

    // The multiplier.
    let y = top;
    if (ui.portrait) {
      // Under the first row, which five digits fill, between speed and helmets: in the middle, where there is room.
      rx = (left + right) / 2 - (narrow ? 11 : right - left < 200 ? 6 : 0);
      y += narrow ? 23 : 20;
    }
    this.combo(ui, s, rx, y);

    this.finder(ui, s, at, right);
    this.balance(ui, s, at, dt);
    // The pause of an upright phone may stand there.
    if (dt > 0 || !ui.portrait) this.corner(ui, s, right, ui.h - 9 - b, touch, dt);
    this.teach(ui, s, dt);
    const named = this.arrival(ui, s, dt);
    this.shatter(ui, rx, y, dt);
    // When a row breaks there is nothing else to be read for a moment. What there is to say waits.
    if (this.wreck.t < SILENCE) return;
    if (named) this.stack.wait(dt);
    else this.stack.draw(ui, dt);
    this.footnote(ui, dt);
  }

  /**
   * The metres. Close to the best distance they turn yellow, and the flag that stands there on the pavement stands beside them as well. When he
   * passes it, the red flag turns golden, flies up and stays: whatever comes now has never been there.
   */
  private metres(ui: Ui, s: Session, x: number, y: number, dt: number): void {
    const { best } = s.setup;
    const { distance } = s.scoring.stats;
    const n = grouped(distance);
    const passed = best > 50 && distance > best;
    if (!passed) this.beyond = 0;
    else this.beyond += dt;
    const close = best > 50 && distance > best - Math.min(CLOSE, best / 2);
    ui.say(n, x, y, close && this.beyond < 1.2 ? C.taxi : C.paper, 0, 2);
    const end = x + textWidth(BIG, n) * 2 + 6;
    ui.say('M', end, y + 7, C.cream);
    if (!close) return;
    const hop = passed && !ui.still ? Math.round(7 * Math.max(0, Math.sin(Math.min(1, this.beyond / 0.4) * Math.PI))) : 0;
    this.flag(ui, end + 10, y - hop, passed ? C.taxi : C.red);
  }

  /** His helmet is waiting further on, still out of the picture: at its edge, as high as the road is there, one sees it coming. */
  private finder(ui: Ui, s: Session, at: Anchor, right: number): void {
    const { finder, track, bike } = s;
    const far = finder.x - bike.cx;
    if (!(far > 0) || at.toX(finder.x) < ui.w - 10) return;
    // It comes in at the edge, and it goes out there when the one who holds it comes in.
    const x = right - 13;
    const y = Math.round(clamp(at.toY(track.ground.y(finder.x)) - 40, ui.portrait ? skyY(ui) + 40 : ui.inset.t + 66, ui.h * (ui.touch ? 0.62 : 0.8)));
    ui.icon('icon-helmet', x, y);
    ui.small(`${Math.ceil(far)} M`, right, y + 12, C.cream, 2);
  }

  /** A pole and a little cloth in the wind. */
  private flag(ui: Ui, x: number, y: number, rgb: number): void {
    const wave = ui.still ? 0 : Math.floor(ui.time * 5) % 2;
    ui.rect(x - 1, y - 1, 4, 16, INK);
    ui.rect(x + 2, y - 1, 9, 8 + wave, INK);
    ui.rect(x, y, 2, 14, C.cream);
    ui.rect(x + 2, y, 4, 6, rgb);
    ui.rect(x + 6, y + wave, 4, 6 - wave, rgb);
  }

  /** He throws it up to its place in the row. Returns the seconds it needs. With calm pictures it is simply there. */
  bringHelmet(calm: boolean): number {
    this.comes.t = calm ? 99 : 0;
    return calm ? 0.01 : COMES;
  }

  /** The row of helmets. The one he wears trembles when the next knock takes it, and one that comes back is seen all the way from him to its place. */
  private helmets(ui: Ui, s: Session, right: number, y: number, at: Anchor, dt: number): void {
    const { comes } = this;
    const place = (i: number): number => right - (GAME.helmets - i) * 16;
    if (comes.t === 0) Object.assign(comes, { x: at.x - 6, y: at.y - 26 });
    comes.t += dt;
    const flies = comes.t < COMES;
    /** 0..1 while it hops for joy, just arrived. */
    const joy = flies ? 0 : (comes.t - COMES) / 0.35;
    const back = s.helmets - 1;
    for (let i = 0; i < GAME.helmets; i++) {
      if (joy >= 1 && this.helmetPop > 0 && i === this.helmetAt && Math.floor(this.helmetPop * 14) % 2 === 0) continue;
      const tremble = i === back && s.bike.dizzy && !ui.still ? Math.floor(ui.time * 24) % 2 : 0;
      const hop = i === back && joy < 1 ? Math.round(5 * Math.sin(Math.PI * joy)) : 0;
      ui.icon(i < s.helmets && !(flies && i === back) ? 'icon-helmet' : 'icon-helmet-off', place(i) + tremble, y - hop);
    }
    if (flies) {
      // Thrown in an arc with a trail of light behind it. In an upright picture it goes right around whatever is being said up there.
      // On a phone held sideways it goes up first and then along the row, because the name of the neighborhood hangs under that.
      const along = ui.touch && !ui.portrait;
      const [bend, half] = [ui.portrait ? ui.w + 50 : ui.w - 14, lerp(comes.y, y, 0.42)];
      for (let k = 4; k >= 0; k--) {
        const u = clamp01((comes.t - k * 0.04) / COMES);
        const e = u * u * (3 - 2 * u);
        const x = Math.round(along ? lerp(comes.x, place(back), e ** 3) : lerp(lerp(comes.x, bend, e), lerp(bend, place(back), e), e));
        const h = Math.round(along ? lerp(y, comes.y, (1 - e) ** 2) : lerp(lerp(comes.y, half, e), lerp(half, y, e), e));
        if (k === 0) ui.icon('icon-helmet', x, h);
        else if (u > 0) ui.rect(x + 5, h + 3, 5 - k, 5 - k, C.taxi);
      }
    } else if (joy < 1) {
      for (let k = 0; k < 8; k++) {
        const far = 8 + 9 * joy;
        ui.rect(place(back) + 5 + Math.round(far * Math.cos((k * Math.PI) / 4)), y + 4 + Math.round(far * Math.sin((k * Math.PI) / 4)), joy < 0.5 ? 2 : 1, joy < 0.5 ? 2 : 1, C.taxi);
      }
    }
  }

  /** The row of good landings: it grows, and it breaks. What the next one will be is up to the thumb, and nothing here knows it beforehand. */
  private combo(ui: Ui, s: Session, x: number, y: number): void {
    const { streak, multiplier, hot } = s.scoring;
    // What is left of it shows up when the pieces are gone.
    if (streak <= 0 || this.wreck.t < SILENCE) return;
    const base = comboColor(multiplier, hot > 0);
    // Three flashes when it goes up. After that it stands still: whoever has it for a minute wants to look at the road.
    const beat = Math.floor((ui.time - this.raised) * 8);
    const rgb = multiplier >= 5 && !ui.still && beat > 0 && beat < 7 && beat % 2 ? C.paper : base;
    let py = y + 9;
    if (multiplier <= 1) ui.small('COMBO', x, y, C.cream, 1);
    else {
      const rest = multiplier >= 5 ? this.largest : 2;
      const size = ui.still ? rest : landing((1 - this.pop) / 4, rest);
      ui.say(`×${multiplier}`, x, y - Math.floor((7 * (size - rest)) / 2), this.pop > 0.75 ? 0xffffff : rgb, 1, size);
      py = y + 7 * rest + 5;
    }
    // One row of pips under it, never two. After a turn they say for how many landings the number stays doubled: every landing without a turn puts one of them out.
    if (hot > 0) return this.pips(ui, x, py, HOT, hot, rgb, 0x7c4a72);
    // Otherwise they count towards the next step. Beyond the last one there is nothing more to be had by landing well, except for somebody who has lost a helmet.
    const at = COMBO_STEPS.findIndex(([count]) => count <= streak);
    if (at === 0 && s.helmets === GAME.helmets) return;
    const goal = at > 0 ? COMBO_STEPS[at - 1]![0] : s.goal;
    const from = Math.max(COMBO_STEPS[at]![0], at > 0 ? 0 : s.since);
    const need = Math.min(PIPS, goal - from);
    this.pips(ui, x, py, need, Math.floor(((streak - from) / (goal - from)) * need), base, 0x53618c);
    if (at > 0) return;
    // How long that row has to be this time stands behind them, for it is longer every time, and what it brings.
    const end = Math.round(x - (need * STEP - 1) / 2) + need * STEP + 3;
    ui.small(String(goal), end, py, C.cream);
    ui.icon('icon-mend', end + String(goal).length * 4 + 3, py - 2);
  }

  /** `have` of `n` pips are lit. */
  private pips(ui: Ui, x: number, y: number, n: number, have: number, rgb: number, dark: number): void {
    const left = Math.round(x - (n * STEP - 1) / 2);
    ui.rect(left - 1, y - 1, n * STEP + 1, 6, INK);
    for (let i = 0; i < n; i++) ui.rect(left + i * STEP, y, STEP - 1, 4, i < have ? rgb : dark);
  }

  /** The number of a row that has just broken falls apart where it stood, in front of whatever hangs there. */
  private shatter(ui: Ui, x: number, y: number, dt: number): void {
    const w = this.wreck;
    if (w.t >= 0.7) return;
    w.t += dt;
    let at = x - (textWidth(BIG, w.text) * w.scale) / 2;
    let i = 0;
    for (const ch of w.text) {
      const side = i - (w.text.length - 1) / 2;
      const drift = ui.still ? 0 : side * 34 * w.t;
      const fall = ui.still ? 0 : -46 * w.t + 230 * w.t * w.t;
      if (w.t < 0.45 || Math.floor(w.t * 40) % 2) ui.say(ch, at + drift, y + fall, w.t < 0.06 ? 0xffffff : w.rgb, 0, w.scale);
      at += (glyphWidth(BIG_OUT, ch) + 1) * w.scale;
      i++;
    }
    for (let k = 0; k < 10 && !ui.still; k++) {
      const vx = ((k * 37) % 20) * 6 - 57;
      ui.rect(x + vx * w.t, y + 8 - (30 + ((k * 53) % 40)) * w.t + 260 * w.t * w.t, 2, 2, k % 2 ? w.rgb : C.red);
    }
  }

  /** The colour of what is in the tank. A full one says so three times. Then it is quiet: most people ride with a full one for minutes. */
  private fuel(ui: Ui, s: Session): number {
    if (s.bike.boostEnergy < 0.999 || ui.time < this.filling) this.filling = ui.time;
    const beat = (ui.time - this.filling) * 3;
    return s.bike.boosting ? 0xb4f4ea : beat > 0 && beat < 5 && Math.floor(beat) % 2 === 0 ? C.paper : C.cyan;
  }

  private boost(ui: Ui, s: Session, x: number, y: number, mono: boolean): void {
    const e = s.bike.boostEnergy;
    const w = 46;
    const rgb = this.fuel(ui, s);
    // In black and white a full tank is as white as the sky: a heavy black frame around bar and bolt.
    if (mono) {
      ui.rect(x - w - 2, y - 2, w + 4, 9, INK);
      for (let i = 0; i < 4; i++) ui.stamp('icon-bolt', x - w - 9 + (i % 2) * 2, y + 1 + (i >> 1) * 2, 1, INK);
    }
    ui.bar(x - w, y, w, 5, e, rgb);
    ui.stamp('icon-bolt', x - w - 7 - (mono ? 1 : 0), y + 2, e > 0.08 ? 1 : 0.5);
    if (this.boostPop > 0) ui.rect(x - w - 1, y - 1, w + 2, 7, 0xffffff, this.boostPop * 0.6);
  }

  /** The gauge flashes when there is nothing in it, or when it just grew. */
  flashBoost(): void {
    this.boostPop = 1;
  }

  private corner(ui: Ui, s: Session, x: number, y: number, touch: boolean, dt: number): void {
    const stage = STAGES[s.stage]!;
    const leg = s.track.legAt(s.bike.cx);
    const w = Math.max(48, textWidth(BIG, stage.name));
    let bottom = touch ? ui.thumb.y - 28 : y;
    if (!touch) x -= ui.corner;
    if (touch && !ui.portrait) {
      // On a phone held sideways that corner is for the road and the thumb.
      x -= 26;
      bottom = ui.inset.t + 48;
      if (dt > 0 && this.card.t < PLATE) return this.badge(ui, stage.name, x, bottom - 12);
    }
    ui.say(stage.name, x, bottom - 12, C.paper, 2);
    // How far to the next neighbourhood.
    const to = leg.x1;
    if (!Number.isFinite(to) || s.setup.stay) return;
    const from = Math.max(0, leg.x0);
    const u = clamp01((s.bike.cx - from) / (to - from));
    ui.rect(x - w - 1, bottom - 2, w + 2, 4, INK);
    ui.rect(x - w, bottom - 1, w, 2, 0x3a4668);
    ui.rect(x - w, bottom - 1, w * u, 2, LINE_COLORS[s.stage]!);
    ui.rect(x - w + w * u - 1, bottom - 2, 3, 4, C.paper);
  }

  /**
   * The sign of a phone held sideways. Hills come up to the middle of that picture, but never to where the name stands for the rest of
   * the way: so it hangs right there, and only its colour comes and goes.
   */
  private badge(ui: Ui, name: string, x: number, y: number): void {
    const { t, stage, cycle } = this.card;
    const lap = cycle > 0 ? `LAP ${cycle + 1}` : '';
    const w = textWidth(BIG, name) + 10 + (lap ? textWidth(TINY, lap) + 8 : 0);
    const open = Math.round(w * Math.min(1, t / 0.2, (PLATE - t) / 0.1));
    const at = x + 5 - open;
    ui.rect(at - 1, y - 5, open + 2, 17, INK);
    ui.rect(at, y - 4, open, 15, C.paper);
    ui.rect(at, y - 3, open, 13, ui.mono ? INK : LINE_COLORS[stage]!);
    if (open < w) return;
    ui.type(name, x + 1, y + 1, INK, 2, 1, 0.55);
    ui.type(name, x, y, C.paper, 2);
    if (lap) ui.fine(lap, at + 5, y + 1, C.paper);
  }

  /**
   * Station-tile name plate when a neighbourhood begins. It hangs where the words hang, and it comes once: when he is down, and when all is said about how he came down.
   * True as long as it is there.
   */
  private arrival(ui: Ui, s: Session, dt: number): boolean {
    const c = this.card;
    const lying = ui.touch && !ui.portrait;
    if (c.t === 0 && !lying) {
      c.waits += dt;
      if (this.stack.up || this.wreck.t < SILENCE || (s.bike.mode === 'air' && c.waits < PATIENCE)) return false;
    }
    c.t += dt;
    if (c.t > PLATE || lying) return false;
    const { name } = STAGES[c.stage]!;
    const rgb = ui.mono ? INK : LINE_COLORS[c.stage]!;
    // A phone is looked at from near by.
    const scale = ui.portrait ? 1 : 2;
    const full = textWidth(BIG, name) * scale + 26;
    const open = Math.min(1, c.t / 0.2, (PLATE - c.t) / 0.1);
    const w = Math.max(4, Math.round((full * open) / 2) * 2);
    const h = scale === 2 ? 32 : 25;
    const mid = skyX(ui, full);
    const x = Math.round(mid - w / 2);
    const y = skyY(ui);
    ui.rect(x - 1, y - 1, w + 2, h + 2, INK);
    ui.rect(x, y, w, h, C.paper);
    // Little ceramic tiles all the way round.
    for (let i = 0; i * 4 < w; i++) {
      const tile = i % 2 ? rgb : 0xffffff;
      const tw = Math.min(3, w - i * 4);
      ui.rect(x + i * 4, y + 1, tw, 3, tile);
      ui.rect(x + i * 4, y + h - 4, tw, 3, tile);
    }
    ui.rect(x, y + 5, w, h - 10, rgb);
    ui.rect(x, y + 5, w, 1, 0xffffff, 0.35);
    ui.rect(x, y + h - 6, w, 1, INK, 0.35);
    if (open > 0.98) {
      ui.type(name, mid + 1, y + 10, INK, 1, scale, 0.55);
      ui.type(name, mid, y + 9, C.paper, 1, scale);
      const sub = c.cycle > 0 ? `${ARRIVALS[c.stage]} · LAP ${c.cycle + 1}` : ARRIVALS[c.stage]!;
      if (c.t > 0.35) {
        // On a tab of its own, or the walls behind it would swallow it.
        const tw = textWidth(TINY, sub) + 11;
        ui.rect(Math.round(mid - tw / 2), y + h + 1, tw, 11, INK);
        ui.fine(sub, mid, y + h + 4, C.cream, 1);
      }
    }
    return true;
  }

  private footnote(ui: Ui, dt: number): void {
    // The pause screen would lie over half of it. It waits.
    if (dt === 0) return;
    const n = this.note;
    // Held upright, news hangs where the words hang. Otherwise it lies low, where the keys are shown once. One thing at a time, wherever it is.
    const { portrait, touch } = ui;
    const taken = this.stack.up || this.card.t < PLATE || this.line.t < LINE || (!portrait && this.keys < KEYS);
    // News that nobody can have read yet comes back later.
    if (taken && n.t < n.end) n.t = n.t < READ ? 0 : n.end;
    if (taken && n.t === 0) return;
    n.t += dt;
    if (n.t >= n.end) {
      const next = this.news.shift();
      if (!next) return;
      Object.assign(n, next, { t: 0, end: this.news.length ? 1.9 : 3 });
      if (taken) return;
    }
    // A narrow picture gets the name of it, and the results tell the rest.
    const sub = portrait ? '' : n.sub;
    if (portrait) n.end = Math.min(n.end, GLANCE);
    const show = n.end;
    const w = Math.max(textWidth(BIG, n.text), textWidth(TINY, sub)) + (n.icon ? 22 : 0) + 14;
    const h = sub ? 29 : 21;
    const slide = ui.still ? 1 : Math.min(pullIn(n.t, TIMING.plate), (show - n.t) / TIMING.leave);
    // Otherwise it lies in the corner behind him: the road he comes down on has to stay in sight.
    const x = touch || portrait ? Math.round(ui.w / 2 - w / 2) : 8 + ui.inset.l;
    const y = Math.round(portrait ? skyY(ui) - 12 * (1 - slide) : ui.h - ui.inset.b - (h + 9) * slide + 14 * (1 - slide));
    ui.plate(x, y, w, h);
    if (n.icon) ui.stamp(n.icon, x + 14, y + (sub ? 16 : 12));
    ui.type(n.text, x + (n.icon ? 24 : 7), y + 9, n.sub ? C.taxi : C.paper);
    if (sub) ui.fine(sub, x + (n.icon ? 24 : 7), y + 19, C.paper);
  }

  /** On one wheel the metres count up under him. How far over he is can be seen in Sammy himself, and on glass in the button under the thumb. */
  private balance(ui: Ui, s: Session, at: Anchor, dt: number): void {
    const { wheel } = this;
    const { oneWheel, teeter } = s.bike;
    const up = oneWheel > 3 && s.phase === 'riding';
    if (up) {
      if (oneWheel < wheel.metres) wheel.metres = 0;
      if (Math.floor(oneWheel / 10) > Math.floor(wheel.metres / 10)) wheel.pop = 1;
      wheel.metres = oneWheel;
      wheel.left = 0.22;
    } else if ((wheel.left -= dt) <= 0 || s.phase === 'down') wheel.metres = wheel.left = 0;
    wheel.pop = Math.max(0, wheel.pop - dt * 5);
    if (wheel.left <= 0) return;
    // On a phone held sideways the thumb buttons lie where he is.
    const x = Math.round(ui.touch && !ui.portrait ? Math.max(at.x, 118 + ui.inset.l) : at.x);
    const y = Math.round(Math.min(at.y + 27, ui.h - 24));
    const shaky = up ? teeter : 0;
    const rgb = shaky > SHAKY ? C.red : wheel.pop > 0.4 ? 0xffffff : wheel.metres >= 40 ? C.taxi : C.cyan;
    const tremble = shaky > 0.25 && !ui.still ? (Math.floor(ui.time * 24) % 2 ? 1 : -1) : 0;
    ui.say(`${Math.floor(wheel.metres)} M`, x + tremble, y - (wheel.pop > 0.6 ? 1 : 0), rgb, 1);
    // Without a button to look at, a thin bar shows it.
    if (shaky <= 0.02 || ui.touch) return;
    const w = 34;
    ui.rect(x - w / 2 - 1, y + 12, w + 2, 5, INK);
    ui.rect(x - w / 2, y + 13, w, 3, EDGE);
    ui.rect(x - w / 2, y + 13, w * shaky, 3, shaky > 0.6 ? C.red : shaky > 0.3 ? C.taxi : C.mint);
  }

  /**
   * All that is ever explained: the one button in one line at the very start of the first ride, before anything is at stake, and later each of
   * the others with a quiet ring around it, once a ride until he has used it. A keyboard has no buttons to lay a ring around: there the keys are
   * shown at the edge, all of them at once.
   */
  private teach(ui: Ui, s: Session, dt: number): void {
    const { told, line, coach } = this;
    if (!told.ride && s.phase === 'riding') {
      told.ride = true;
      Object.assign(line, { t: 0, held: 0, flew: false });
      // It takes the place of the name, which stands in the corner as well.
      this.card.t = PLATE;
    }
    // The pause screen would lie over half of it. It waits.
    if (line.t < LINE && dt > 0) this.sentence(ui, s, dt);
    if (dt > 0 && s.phase === 'riding') coach.watch(s.bike, s.track, dt, told, this.skills);
    if (!ui.touch && coach.knob) {
      coach.rest();
      this.keys = 0;
    }
    if (this.keys < KEYS) this.showKeys(ui, dt);
  }

  /** Each half lights up when he does it. Once he flies it has said what it had to say. */
  private sentence(ui: Ui, s: Session, dt: number): void {
    const { line } = this;
    const { bike } = s;
    line.t += dt;
    if (bike.diving) line.held += dt;
    // Taps do not add up to a dive, and a hop on the flat is no flight. Whoever only tries what happens still needs the line on the first hill.
    else if (line.held <= MEANT) line.held = 0;
    else if (!line.flew && bike.mode === 'air' && bike.cx - bike.takeoffX > 8) {
      line.flew = true;
      line.t = Math.max(line.t, LINE - 0.8);
    }
    const a = Math.min(1, line.t / 0.25, (LINE - line.t) / 0.5);
    if (a <= 0) return;
    const hold = `HOLD ${ui.touch ? '' : this.pad ? 'A ' : 'SPACE '}TO DIVE.`;
    const go = 'LET GO TO FLY.';
    const [w0, w1] = [textWidth(BIG, hold) * 2, textWidth(BIG, go) * 2];
    // On a phone held sideways it hangs between the gauges, high above him. Everywhere else there is room below them.
    const side = ui.touch && !ui.portrait;
    const x0 = side ? 52 + ui.inset.l : 12;
    const x1 = ui.w - (side ? 104 + ui.inset.r : 12);
    const row = w0 + w1 + 12 <= x1 - x0;
    const w = row ? w0 + w1 + 12 : Math.max(w0, w1);
    const x = Math.round((x0 + x1 - w) / 2);
    const y = Math.round(side ? 20 : ui.h * (ui.portrait ? 0.17 : 0.235)) + ui.inset.t;
    const first = line.held > MEANT ? C.mint : C.paper;
    const second = line.flew ? C.mint : C.paper;
    const mid = x + w / 2;
    ui.say(hold, row ? x : mid, y, first, row ? 0 : 1, 2, a);
    ui.say(go, row ? x + w0 + 12 : mid, y + (row ? 0 : 23), second, row ? 0 : 1, 2, a);
  }

  /** What else there is to press, with the same buttons as on a phone. */
  private showKeys(ui: Ui, dt: number): void {
    this.keys += dt;
    const a = Math.max(0, Math.min(1, this.keys / 0.3, (KEYS - this.keys) / 0.6));
    let x = 9 + ui.inset.l;
    const y = ui.h - 28 - ui.inset.b;
    for (const [key, letter, what] of [['key-shift', 'X', 'sign-bolt'], ['key-left', '←', 'sign-back'], ['key-right', '→', 'sign-front']] as const) {
      if (this.pad) {
        ui.stamp('ui-disc-13', x + 6, y, a, C.paper);
        ui.type(letter, x + 7, y - 3, INK, 1, 1, a);
        x += 16;
      } else x += ui.icon(key, x, y - 6, a) + 1;
      glass(ui, x + 19, y, GLASS, a);
      ui.stamp(what, x + 19, y, a);
      x += GLASS + 8;
    }
  }

  /** Round buttons for thumbs. */
  touchButtons(ui: Ui, s: Session, at: Anchor, held: ReadonlySet<string>): void {
    const { l, b } = ui.inset;
    const y = ui.h - 27 - b;
    const e = s.bike.boostEnergy;
    const { x, y: high } = ui.thumb;
    const metre = at.toX(1) - at.toX(0);
    const dawn = ui.still ? 1 : clamp01(this.since / DAWN);
    /** Draws the button, and says how clear and how low what stands on it has to be. */
    const disc = (id: string, cx: number, cy: number, on: boolean, hot = false): { a: number; heat: number; cy: number } => {
      // A button gives way a little when the road runs underneath, but never so far that a thumb has to search.
      const road = at.toY(s.track.ground.y((cx - at.toX(0)) / metre));
      const a = dawn * (on ? 1 : 0.72 + 0.28 * clamp01((Math.abs(road - cy) - 12) / 20));
      if (on) this.lit[id] = ui.time;
      const heat = on ? 1 : ui.still ? 0 : clamp01(1 - (ui.time - (this.lit[id] ?? -9)) / AFTERGLOW);
      // Under a thumb it gives way.
      if (on) cy += 1;
      glass(ui, cx, cy, GLASS, a, heat, hot ? C.red : C.paper);
      return { a, heat, cy };
    };
    // A quiet ring around it, the one time that the button is new and would do him good.
    const ring = (cx: number, cy: number, a: number): void => {
      if (a > 0) ui.stamp('ui-halo-47', cx, cy, a, C.paper);
    };
    const { coach } = this;
    ring(x, high, coach.glow('boost'));
    const { boosting } = s.bike;
    const k = disc('boost', x, high, held.has('boost') || boosting);
    // The rim is the gauge: how full the tank is runs around it like the hand of a clock, and as long as it is not full its end is a spark.
    const n = Math.round(TANK.length * clamp01(e));
    ui.stamp(`ui-tank-${GLASS}`, x, k.cy, k.a, ui.mono ? INK : TRACK);
    const fuel = this.fuel(ui, s);
    const rgb = ui.mono ? 0xffffff : fuel;
    for (let i = 0; i < n; i++) ui.rect(x + TANK[i]![0], k.cy + TANK[i]![1], 1, 1, n < TANK.length && i >= n - 4 ? 0xffffff : rgb, k.a);
    if (this.boostPop > 0) ui.stamp(`ui-tank-${GLASS}`, x, k.cy, k.a * this.boostPop, C.paper);
    ui.stamp('sign-bolt', x, k.cy, k.a * (e < 0.05 && !boosting ? 0.45 : 1));
    ring(26 + l, y, coach.glow('back'));
    ring(72 + l, y, coach.glow('forward'));
    // The thumb that holds him up there sees how far over he is.
    const hot = s.bike.oneWheel > 3 && s.bike.teeter > SHAKY;
    for (const [id, cx] of [['back', 26 + l], ['forward', 72 + l]] as const) {
      const on = held.has(id);
      const k = disc(id, cx, y, on, hot && on);
      ui.stamp(id === 'back' ? 'sign-back' : 'sign-front', cx, k.cy, k.a);
    }
    pauseGlass(ui, dawn);
  }

  /** The way out of a ride for somebody with nothing but a mouse, below everything else in that corner. */
  pauseChip(ui: Ui): void {
    const x = ui.w - 18 - ui.inset.r;
    const y = 76 + ui.inset.t;
    const on = Math.abs(ui.mx - x) < 13 && Math.abs(ui.my - y) < 11;
    glass(ui, x, y, 21, 1, on ? 0.6 : 0, C.cyan);
    ui.stamp('sign-pause', x, y);
  }
}

import { BIG, TINY, textWidth } from '../art/Font.ts';
import { C } from '../art/Palette.ts';
import type { Session } from '../game/Session.ts';
import type { Press } from '../systems/Input.ts';
import type { RideStats } from '../systems/Scoring.ts';
import { KINDS, deed, inUnits, type Goal, type Item, type Progress, type RideOutcome } from '../systems/Progression.ts';
import { STAGES } from '../world/Stages.ts';
import { encoreChips, encoreHint } from '../replay/EncoreUi.ts';
import { clamp, clamp01 } from '../utils/Math.ts';
import { howTo } from './Advice.ts';
import { press, rollIn, sidePlate } from './Menu.ts';
import { TIMING, brake, flap, landing } from './Motion.ts';
import type { Screen, Shell } from './Screen.ts';
import { modeBullet, routeMap } from './Screens.ts';
import { DIM, EDGE, INK, START, grouped, type Ui } from './Ui.ts';

const PAPERS = [C.taxi, C.red, C.mint, C.cyan, C.paper] as const;

/** Seconds before which a thumb can still be at its work from the ride. */
const READ = 1.2;

type Button = 'again' | 'quit';
/** From left to right. The first one is the big one, and what the space bar does. */
const BUTTONS: readonly Button[] = ['again', 'quit'];

/** Names in the locker are fancy ones: say what kind of thing it is, and where it waits. */
export const present = (i: Item, width: number): string => {
  const long = `NEW ${KINDS[i.slot]} IN THE ${i.slot === 'mode' || i.slot === 'weather' ? 'SETTINGS' : 'LOCKER'}: ${i.name}`;
  return textWidth(TINY, long) <= width ? long : `NEW ${KINDS[i.slot]}: ${i.name}`;
};

/** The receipt: what the ride was worth, and one big reason to go again. */
export class GameOver implements Screen {
  private readonly shell: Shell;
  private outcome: RideOutcome = { best: false, bestBefore: 0, points: 0, today: false };
  private goals: readonly Goal[] = [];
  private nearest: Progress | null = null;
  private fell = '';
  private t = 0;
  private row = 0;
  /** Seconds the buttons of the replay have been there. */
  private chips = 0;
  /** The finger came down before anybody could have read a word. */
  private early = false;

  constructor(shell: Shell) {
    this.shell = shell;
  }

  /** `fell`: what his last fall was. */
  show(outcome: RideOutcome, goals: readonly Goal[], fell: string): void {
    this.outcome = outcome;
    this.fell = fell;
    this.goals = goals;
    const { progress } = this.shell;
    this.nearest = progress.nearest(this.shell.session);
    if (this.nearest) progress.name(this.nearest);
    this.t = 0;
    this.row = 0;
  }

  open(): void {
    this.t = 0;
  }

  private act(b: Button): void {
    if (b === 'quit') this.shell.quit();
    else this.shell.again();
  }

  /** The result in one breath, for screen readers. */
  spoken(): string {
    const { stats } = this.shell.session.scoring;
    return `Ride over. ${Math.floor(stats.distance)} meters. ${this.fell}.${this.outcome.best ? ' New best!' : this.outcome.points ? ' New best score!' : ''} Press space to ride again.`;
  }

  press(p: Press): void {
    // The key that was held through the crash must not skip the result.
    if (this.t < 0.3) return;
    if (this.unwatch()) return;
    const n = BUTTONS.length;
    if (p === 'ok' && this.row >= n) return this.replay(this.row === n ? 'watch' : 'picture');
    if (p === 'restart') this.shell.again();
    else if (p === 'ok') this.act(BUTTONS[this.row]!);
    else if (p === 'back' || p === 'pause') this.shell.quit();
    else if (p === 'up' || p === 'down' || p === 'left' || p === 'right') {
      const rows = n + (this.shell.encore.ready ? 2 : 0);
      this.row = (this.row + (p === 'up' || p === 'left' ? rows - 1 : 1)) % rows;
      this.shell.sound('menu-move');
      const b = BUTTONS[this.row];
      this.shell.announce(b === 'again' ? 'Ride again' : b === 'quit' ? 'Menu' : this.row === n ? 'Watch the replay' : 'Save a picture');
    }
  }

  /** A thumb that is still pumping when the result comes up means nothing by it. */
  grab(): boolean {
    this.early = this.t < 0.3;
    return false;
  }

  tap(id: string | null): boolean {
    const { early } = this;
    this.early = false;
    if (early || this.t < 0.3) return true;
    if (this.unwatch()) return true;
    if (id === 'watch' || id === 'picture') this.replay(id);
    // A thumb that has never stopped tapping wants to ride, whatever has come up under it. Any other finger means what it touches.
    else this.act(id === 'quit' && !(this.shell.pumping && this.t < READ) ? id : 'again');
    return true;
  }

  /** Back from the replay to the numbers. False if they were never gone. */
  private unwatch(): boolean {
    const { encore } = this.shell;
    if (!encore.watching) return false;
    encore.watching = false;
    this.t = 0.31;
    this.shell.sound('menu-back');
    return true;
  }

  private replay(id: 'watch' | 'picture'): void {
    const { encore } = this.shell;
    if (!encore.ready) return;
    this.shell.sound('menu-ok');
    if (id === 'picture') return encore.picture();
    encore.watching = true;
    this.t = 0.31;
  }

  /** Paper out of a party popper, behind the plaque. */
  private confetti(ui: Ui, x: number, y: number, w: number, t: number): void {
    if (t < 0 || t > 1.1 || ui.still) return;
    for (let i = 0; i < 56; i++) {
      const a = ((i * 137) % 100) / 100;
      const side = i % 2 ? 1 : -1;
      const px = x + side * (w / 2 - 10) + side * (6 + a * 95) * t + Math.sin(t * 9 + i) * 2;
      const py = y - (50 + ((i * 61) % 90)) * t + 130 * t * t;
      if (t > 0.8 && (i + Math.floor(t * 30)) % 2) continue;
      ui.rect(px, py, i % 3 ? 3 : 2, Math.floor(t * 14 + i) % 3 ? 2 : 3, PAPERS[i % PAPERS.length]!);
    }
  }

  draw(ui: Ui, dt: number): void {
    this.t += dt;
    const { encore } = this.shell;
    if (encore.watching) return encoreHint(ui, this.t);
    this.chips = encore.ready ? this.chips + dt : 0;
    if (encore.ready) encoreChips(ui, this.row - BUTTONS.length, this.chips);
    else if (this.row >= BUTTONS.length) this.row = 0;
    const t = ui.still ? 9 : this.t;
    const s: Session = this.shell.session;
    const st = s.scoring.stats;
    const { settings } = this.shell.store.data;
    const { setup } = s;
    const { outcome } = this;
    const ease = brake(t - 0.1, 0.6);
    // One thing won is enough: a trophy goes before the best of a place.
    const place = this.goals.length ? null : (outcome.place ?? null);
    const won = this.goals.length ? 22 : place ? 15 : 0;
    const want = 206 + won + (this.nearest ? 22 : 0);
    const home = sidePlate(ui, 236, want);
    const box = rollIn(ui, home, t);
    const { x, y } = box;
    const mid = x + Math.round(box.w / 2);
    ui.plate(x, y, box.w, box.h);
    const bullet = modeBullet(setup.mode);
    ui.bullet(x + 8, y + 8, bullet.rgb, bullet.ch);
    // Why he fell. On the narrowest phones it takes the place of the headline.
    const aside = textWidth(BIG, 'END OF THE LINE') + textWidth(TINY, this.fell) + 40 <= box.w;
    ui.type(aside ? 'END OF THE LINE' : this.fell, x + 25, y + 11, C.paper);
    if (aside) ui.fine(this.fell, x + box.w - 9, y + 13, C.peach, 2);

    // The number that matters, on a departure board: one digit after the other comes to rest.
    const big = grouped(st.distance);
    const by = y + 25;
    const tile = 20;
    const comma = 7;
    let bw = 0;
    for (const ch of big) bw += ch === ',' ? comma : tile;
    let bx = mid - Math.round((bw + 5 + textWidth(BIG, 'M')) / 2);
    const board = t - 0.12;
    let d = 0;
    for (const ch of big) {
      if (ch === ',') {
        ui.type(ch, bx - 1, by + 16, C.paper, 0, 2);
        bx += comma;
        continue;
      }
      const now = flap(ch, d, board);
      ui.rect(bx, by, tile - 1, 29, INK);
      ui.rect(bx, by, tile - 1, 14, 0x202b50);
      ui.type(now, bx + 2, by + 4, now === ch ? C.paper : 0xb4bdd8, 0, 3);
      ui.rect(bx, by + 14, tile - 1, 1, INK, 0.4);
      bx += tile;
      d++;
    }
    ui.type('M', bx + 5, by + 18, C.cream);

    // The verdict comes down when the last digit has stopped.
    const ly = by + 34;
    const verdict = board - 0.16 - (d - 1) * TIMING.flap;
    // Metres go first. A ride that has not come so far, and has more points than any other, is the best one all the same.
    const far = outcome.best && outcome.bestBefore > 0;
    const best = far || outcome.points > 0;
    // A phone lying on its side gets three columns. On the lowest ones there is not even a row for news left,
    // and it takes turns with the verdict.
    const tight = box.h < 206 + (won || this.nearest ? 18 : 0);
    // Each trophy tells twice: what it was for, then what it brought.
    const beat = Math.floor(this.t / 1.8);
    const goal = this.goals.length ? this.goals[(beat >> 1) % this.goals.length]! : null;
    const sy = ly + 24;
    const last = y + box.h - 27;
    // The bicycle on the map wants some air above it, if there is any to spare.
    const low = sy + (tight ? 50 : 70);
    const mapY = clamp(last - 18 - won - (this.nearest ? 22 : 0), low, low + 3);
    const map = mapY + 15 < last;
    let ny = mapY + (map ? 18 : 0);
    const squeezed = ny + 19 > last;
    if (verdict < 0) {
      // Not yet.
    } else if (squeezed && goal && beat % 2) {
      ui.type(goal.name, mid + 8, ly + 3, C.taxi, 1);
      ui.stamp('icon-trophy', mid - textWidth(BIG, goal.name) / 2 - 3, ly + 7);
    } else if (best) {
      // A taxi-yellow plaque, slapped on.
      const pw = Math.min(box.w - 12, 214);
      const k = landing(verdict, 0, 5);
      if (verdict > TIMING.land) this.confetti(ui, mid, ly + 6, pw, verdict - TIMING.land);
      ui.rect(mid - pw / 2 - k * 3 - 1, ly - 1 - k * 2, pw + k * 6 + 2, 20 + k * 4, INK);
      ui.rect(mid - pw / 2 - k * 3, ly - k * 2, pw + k * 6, 18 + k * 4, verdict < TIMING.land ? 0xffffff : C.taxi);
      ui.rect(mid - pw / 2, ly + 1, pw, 1, 0xffffff, 0.6);
      const more = far ? `+${grouped(Math.max(1, st.distance - outcome.bestBefore))} M` : `+${grouped(outcome.points)} PTS`;
      const left = pw - textWidth(BIG, 'NEW BEST!') * 2;
      ui.type('NEW BEST!', mid - pw / 2 + 9, ly + 2, INK, 0, 2);
      if (textWidth(BIG, more) + 26 <= left) ui.type(more, mid + pw / 2 - 9, ly + 6, 0x8e2038, 2);
      // A million points on the narrowest phone are a million without the word.
      else ui.fine(textWidth(TINY, more) + 20 <= left ? more : more.replace(' PTS', ''), mid + pw / 2 - 7, ly + 7, 0x8e2038, 2);
      // A light runs over it now and then.
      const run = ((this.t * 0.45) % 1) * (pw + 160) - 10;
      if (!ui.still && run < pw - 6) ui.rect(mid - pw / 2 + Math.max(0, run), ly, 6, 18, 0xffffff, 0.45);
    } else if (outcome.best) {
      ui.type('FIRST ONE IN THE BOOK', mid, ly + 4, C.mint, 1);
    } else if (outcome.bestBefore > 0) {
      // How much was missing says more than two numbers.
      const gap = outcome.bestBefore - st.distance;
      const close = gap < Math.max(150, outcome.bestBefore * 0.15);
      const said = close ? `SO CLOSE! ${grouped(gap + 1)} M SHORT` : outcome.today ? 'BEST RIDE TODAY!' : `BEST ${grouped(outcome.bestBefore)} M`;
      ui.type(said, mid, ly, close ? C.taxi : outcome.today ? C.mint : 0xc6cde4, 1);
      const w = box.w - 32;
      ui.rect(x + 15, ly + 11, w + 2, 5, INK);
      ui.rect(x + 16, ly + 12, w, 3, EDGE);
      ui.rect(x + 16, ly + 12, w * clamp01(st.distance / outcome.bestBefore) * brake(verdict, 0.5), 3, C.taxi);
      ui.rect(x + 16 + w - 1, ly + 9, 2, 8, C.paper);
      ui.rect(x + 16 + w - 6, ly + 9, 5, 3, C.red);
    }

    // The small print.
    const speed = st.maxSpeed * (settings.mph ? 2.23694 : 3.6);
    // Three narrow columns have no room for the long words.
    const narrow = tight && box.w < 220;
    const cells: [label: string, value: string, what: keyof RideStats][] = [
      // What all the numbers above his head were for.
      ['SCORE', grouped(st.score * ease), 'score'],
      ['TOP SPEED', `${Math.floor(speed)} ${settings.mph ? 'MPH' : 'KM/H'}`, 'maxSpeed'],
      [narrow ? 'BEST JUMP' : 'LONGEST JUMP', `${Math.floor(st.longestJump)} M`, 'longestJump'],
      [narrow ? 'PERFECT' : 'PERFECT LANDINGS', String(st.perfects), 'perfects'],
      // The number he has seen, and the row that has made it.
      narrow ? ['IN A ROW', String(st.bestStreak), 'bestStreak'] : [`COMBO ×${s.scoring.highest}`, `${st.bestStreak} IN A ROW`, 'bestStreak'],
      st.longestWheelie >= 10 ? [narrow ? 'WHEELIE' : 'LONGEST WHEELIE', `${Math.floor(st.longestWheelie)} M`, 'longestWheelie'] : ['STARS', String(st.stars), 'stars'],
    ];
    const cols = tight ? 3 : 2;
    const col = Math.floor((box.w - 12) / cols);
    cells.forEach(([label, value, what], i) => {
      const late = t - 0.16 - i * TIMING.row;
      if (late < 0) return;
      const cxp = x + 13 + (i % cols) * col + Math.round((1 - brake(late, TIMING.rowIn)) * 24);
      const cy = sy + Math.floor(i / cols) * 20;
      // A very low window has room for the first row only, or for none.
      if (cy + 15 > last) return;
      // More than ever before is worth its color, also in a ride that ends early.
      const record = this.shell.progress.record(what, st[what]);
      ui.fine(label, cxp, cy, DIM);
      ui.type(value, cxp, cy + 7, record ? C.taxi : C.paper);
      // Where there is no room for the word, the color says it.
      const end = textWidth(BIG, value) + 4;
      if (record && !narrow && end + textWidth(TINY, 'RECORD') + 4 <= col) ui.fine('RECORD', cxp + end, cy + 9, C.mint);
    });
    if (map) routeMap(ui, x + 16, mapY, box.w - 32, s.stage, s.cycle, setup.stage);
    // Something won and something almost won. Where there is no room for both, they take turns.
    const near = this.nearest;
    const turns = won > 0 && near !== null && ny + won + 19 > last;
    const second = turns && Math.floor(this.t / 2.4) % 2 === 1;
    if (goal && !squeezed && !second) {
      const gift = this.shell.progress.gifts(goal)[0];
      ui.rect(x + 6, ny, box.w - 12, 19, 0x26335c);
      if (t > 0.5) ui.stamp('icon-trophy', x + 16, ny + 9, 1, 0xffffff, landing(t - 0.5, 1));
      ui.type(goal.name, x + 27, ny + 2, C.taxi);
      ui.fine(gift && beat % 2 ? present(gift, box.w - 34) : deed(goal, settings.mph), x + 27, ny + 11, C.mint);
      if (this.goals.length > 1) ui.fine(`${((beat >> 1) % this.goals.length) + 1}/${this.goals.length}`, x + box.w - 11, ny + 3, 0xb4bdd8, 2);
      ny += 22;
    }
    if (place && !second && ny + 12 <= last) {
      ui.rect(x + 6, ny, box.w - 12, 12, 0x26335c);
      const what = `${STAGES[place.stage]!.name}: ${inUnits(place.words, settings.mph)}`;
      const by = inUnits(place.by, settings.mph);
      // On the narrowest phones they take turns.
      const both = textWidth(TINY, what) + textWidth(TINY, by) + 28 <= box.w;
      if (both || !(beat % 2)) ui.fine(what, x + 11, ny + 3, place.beaten ? C.taxi : C.paper);
      if (both || beat % 2) ui.fine(by, x + box.w - 11, ny + 3, place.beaten ? C.mint : C.peach, 2);
      ny += won;
    }
    if (near && (!turns || second) && ny + 19 <= last) {
      // One bar, almost full.
      const w = box.w - 22 - (near.words ? Math.max(62, textWidth(TINY, near.words) + 6) : 0);
      const fill = near.share * brake(t - 0.45, 0.7);
      ui.rect(x + 6, ny, box.w - 12, 19, 0x1b2648);
      ui.fine('NEXT', x + 11, ny + 3, C.taxi);
      ui.fine(howTo(near.goal, ui.touch, box.w - 42, settings.mph), x + 34, ny + 3, C.paper);
      ui.rect(x + 11, ny + 11, w, 4, EDGE);
      ui.rect(x + 11, ny + 11, w * fill, 4, C.taxi);
      if (near.words) ui.fine(near.words, x + box.w - 11, ny + 11, 0xb4bdd8, 2);
    }

    // Again! Fingers find it at its final place, also while the plate is still rolling in.
    const fy = y + box.h - 26;
    const fh = 21;
    const hy = home.y + home.h - 27;
    const room = box.w - 12;
    const aw = Math.floor(room * 0.66);
    const w = room - aw;
    const overAgain = ui.hot('again', home.x + 4, hy, aw + 2, 29);
    const overQuit = ui.hot('quit', home.x + 6 + aw, hy, w + 2, 29);
    const off = overQuit || (!overAgain && this.row === 1);
    // Under a finger it gives way.
    const give = ui.touch && overAgain ? 1 : 0;
    // In black and white this red would be as black as the words on it.
    const ink = ui.mono && !off && !give ? INK : 0xffffff;
    if (ui.mono && give) press(ui, x + 5, fy, aw, fh);
    else ui.rect(x + 5, fy, aw, fh, ui.mono ? (off ? INK : 0xffffff) : off ? 0xa82a3c : give ? C.red : START);
    ui.rect(x + 5, fy, aw, 1, 0xffffff, 0.45 + give * 0.4);
    if (!give) ui.rect(x + 5, fy + fh - 2, aw, 2, 0x8e2038);
    if (!off && !ui.still) {
      // The light of a passing train.
      const run = ((this.t * 0.55) % 1) * (aw + 90) - 12;
      for (let i = 0; i < 6; i++) {
        const sx = run - i * 2;
        if (sx > 0 && sx < aw - 9) ui.rect(x + 5 + sx, fy + 1 + i * 3, 9, 3, 0xffffff, 0.16);
      }
    }
    const label = 'RIDE AGAIN';
    const lw = textWidth(BIG, label);
    // The key gives way where the button is too narrow for both.
    const icon = !ui.typed ? 15 : lw + 45 <= aw ? 41 : 0;
    const lx = Math.round(x + 5 + (aw - lw - icon) / 2);
    if (!ui.typed) ui.stamp('icon-restart', lx + 5, fy + 10 + give, 1, ink);
    else if (icon) ui.icon(ui.blink(1.25, 0.64) || off ? 'key-space' : 'key-space-on', lx, fy + 4);
    ui.type(label, lx + icon, fy + 7 + give, ink);
    const qx = x + 7 + aw;
    ui.rect(qx, fy, w, fh, !off ? 0x26335c : ui.mono ? 0xffffff : 0x536785);
    if (off) ui.rect(qx, fy, w, 1, C.taxi);
    ui.type('MENU', qx + w / 2, fy + 7, ui.mono && off ? INK : C.paper, 1);
  }
}

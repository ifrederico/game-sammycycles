import { BIG, TINY, textWidth } from '../art/Font.ts';
import { C } from '../art/Palette.ts';
import type { Press } from '../systems/Input.ts';
import type { Why } from '../rideout/Story.ts';
import { KINDS, deed, itemKey, type Goal, type Item, type RiverOutcome } from '../systems/Progression.ts';
import type { LookIds } from '../systems/Storage.ts';
import { faceSprite, type Rival } from './FaceArt.ts';
import { HELD, press, rollIn, sidePlate } from './Menu.ts';
import { TIMING, brake, countdown, counted, landing } from './Motion.ts';
import { far, ordinal, versus, whoWentOn } from './RideOutHud.ts';
import type { Screen, Shell } from './Screen.ts';
import { modeBullet, modeInfo } from './Screens.ts';
import { DIM, INK, START, type Ui } from './Ui.ts';

/** The row above the two buttons. */
const WEAR = 2;
const PAPERS = [C.taxi, C.red, C.mint, C.cyan, C.paper] as const;

/** What was missing in this race, and only if anybody understands it at once. Everything else is said by the place and the metres. */
const missing = (why: Why | null): string => {
  switch (why?.what) {
    case 'bars': return `YOU STILL HAD ${why.n > 1 ? `${why.n > 2 ? 'THREE' : 'TWO'} BOOSTS` : 'A BOOST'} LEFT`;
    case 'fall': return 'A LATE FALL COST YOU THE RACE';
    // The line above says how far it was in the end.
    case 'back': return `ALREADY ${far(why.n)} BEHIND AT THE BANNER`;
    case 'blows': return 'ONE BLOW TOO MANY ON THE LAST STRETCH';
    default: return '';
  }
};

/** What can be put on right here. */
const worn = (i: Item): i is Item & { slot: keyof LookIds } => i.slot !== 'mode' && i.slot !== 'weather';

/** Trophies for what the board says anyway: that he has won, that the fifth evening is open, that he was ahead of whoever's evening it was. */
const SAID = /^(out|crew|host-.*)$/;

/** The end of an evening: the place, large, on the same departure board as everywhere, and whether there is a next one. */
export class AtTheRiver implements Screen {
  private readonly shell: Shell;
  private t = 0;
  private row = 0;
  private early = false;
  private outcome: RiverOutcome = { opens: false, goals: [] };
  /** Has been put on right here, seconds ago. */
  private dressed = 99;

  constructor(shell: Shell) {
    this.shell = shell;
  }


  show(outcome: RiverOutcome): void {
    this.outcome = outcome;
    this.t = 0;
    this.row = 0;
    this.dressed = 99;
  }

  open(): void {
    this.t = 0;
  }

  /** The result in one breath, for screen readers. */
  spoken(): string {
    const ride = this.shell.tour!;
    const { place, tally, evening, made } = ride;
    const at = `Evening ${evening.n}. ${place}${ordinal(place).toLowerCase()} of 12 at the river, ${tally.knocked} knocked off.`;
    return made ? `${at} Evening ${evening.n + 1} is open. Press space to ride it.` : `${at} ${versus(ride).toLowerCase()}. ${whoWentOn(evening).toLowerCase()}. Press space to try again.`;
  }

  press(p: Press): void {
    // The key that swung on the line must not skip the result.
    if (this.t < 0.45) return;
    if (p === 'restart') this.shell.again();
    else if (p === 'ok') this.act(this.row);
    else if (p === 'back' || p === 'pause') this.shell.quit();
    else if (p === 'up' || p === 'down' || p === 'left' || p === 'right') {
      // What they have given him lies above the two buttons.
      const { gift } = this;
      this.row = gift && this.row !== WEAR && (p === 'up' || p === 'down') ? WEAR : this.row === WEAR ? 0 : 1 - this.row;
      this.shell.sound('menu-move');
      this.shell.announce(this.row === WEAR ? `Wear ${gift!.name}` : this.row ? 'Menu' : this.shell.tour?.made ? 'Next evening' : 'Ride again');
    }
  }

  private act(row: number): void {
    if (row === WEAR) this.wear();
    else if (row) this.shell.quit();
    else this.shell.again();
  }

  /** The trophy that is up now. */
  private get goal(): Goal | null {
    const { goals } = this.outcome;
    return goals[Math.floor(this.t / 3.6) % Math.max(1, goals.length)] ?? null;
  }

  /** And the first thing of what it has brought. */
  private get gift(): Item | undefined {
    const { goal } = this;
    return goal ? this.shell.progress.gifts(goal).find(worn) : undefined;
  }

  /** He puts it on where he is, riding against the sun. */
  private wear(): void {
    const { shell, goal } = this;
    const { data } = shell.store;
    if (!goal || this.wears(goal)) return;
    const gifts = shell.progress.gifts(goal).filter(worn);
    for (const i of gifts) data.look[i.slot] = i.id;
    data.fresh = data.fresh.filter((k) => !gifts.some((i) => itemKey(i) === k));
    shell.store.saveSoon();
    shell.lookChanged();
    shell.sound('menu-ok');
    shell.announce(`${gifts.map((i) => i.name).join(', ')} on`);
    this.dressed = 0;
    this.row = 0;
  }

  private wears(goal: Goal): boolean {
    const { progress, store } = this.shell;
    return progress.gifts(goal).filter(worn).every((i) => store.data.look[i.slot] === i.id);
  }

  /** A thumb that is still steering when the result comes up means nothing by it. */
  grab(): boolean {
    this.early = this.t < 0.45;
    return false;
  }

  tap(id: string | null): boolean {
    const { early } = this;
    this.early = false;
    if (early || this.t < 0.45) return true;
    // Beside the plate somebody only looks at the sun.
    if (id === 'wear') this.wear();
    else if (id === 'again' || id === 'quit') this.act(id === 'quit' ? 1 : 0);
    return true;
  }

  /** Its colors on a button: one tap and he has it on. */
  private offer(ui: Ui, { ramp }: Item, x: number, y: number, w: number, on: boolean, over: boolean): void {
    ui.rect(x, y, w, 19, on ? 0x26335c : over ? HELD : 0x34457a);
    if (over && !on) ui.rect(x, y, w, 1, C.taxi);
    (ramp ?? []).slice(1, 4).forEach((c, i) => ui.rect(x + 4 + i * 3, y + 5, 3, 9, c));
    if (on) ui.stamp('sign-tick', x + 24, y + 9, 1, C.mint, landing(this.dressed, 1));
    else ui.fine('WEAR', x + 17, y + 7, C.paper);
  }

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
    this.dressed += dt;
    const ride = this.shell.tour;
    if (!ride) return;
    const t = ui.still ? 9 : this.t;
    const { tally, place, made, short, host } = ride;
    const { n } = ride.evening;
    const { goal, gift } = this;
    const reason = ride.story.why(ride);
    // NOT A SCRATCH and one blow too many do not go together.
    const why = reason?.what === 'blows' && this.outcome.goals.some((g) => g.id === 'clean') ? '' : missing(reason);
    // What he has done tonight, and nothing that he has not.
    const cells: [string, string][] = [];
    if (tally.knocked > 0) cells.push(['KNOCKED OFF', String(tally.knocked)]);
    if (tally.longestWheel >= 0.5) cells.push(['BEST WHEELIE', far(tally.longestWheel)]);
    const told = cells.length ? 21 : 0;
    const home = sidePlate(ui, 236, 117 + told + (goal ? 22 : 0) + (why ? 11 : 0));
    // On a tall phone it hangs at the bottom: the sun, the river and the others are the best there is to see, and the picture has moved up.
    if (ui.portrait) home.y = Math.round(ui.h - ui.inset.b - 8 - home.h);
    this.shell.moor(ui.portrait ? home.y / ui.h : home.x / ui.w);
    const { x, y, w, h } = rollIn(ui, home, t);
    ui.plate(x, y, w, h);
    const bullet = modeBullet('rideout');
    ui.bullet(x + 8, y + 8, bullet.rgb, bullet.ch);
    ui.type(`EVENING ${n}`, x + 25, y + 11, C.paper);
    ui.fine(modeInfo('rideout').name, x + w - 9, y + 12, DIM, 2);

    // The place on the departure board. Its ending comes when the board has stopped, as it would be wrong for all the numbers on the way.
    const big = String(place);
    const tile = 20;
    const top = y + 26;
    // Whoever's evening it was, or who came in where he should have: the rest makes room for the face.
    const face = (host?.id ?? short?.who) as Rival | undefined;
    const mid = x + Math.round(w / 2);
    const axis = mid + (face ? 26 : 0);
    if (face) ui.stamp(faceSprite(face), x + 33, top + 21);
    const board = t - 0.12;
    const now = String(countdown(place, board));
    const verdict = board - 0.16 - counted(place);
    let bx = axis - Math.round((big.length * tile + 2 + textWidth(TINY, 'OF 12')) / 2);
    for (const ch of now) {
      ui.rect(bx, top, tile - 1, 29, INK);
      ui.rect(bx, top, tile - 1, 14, 0x202b50);
      ui.type(ch, bx + 2, top + 4, now === big ? C.paper : 0xb4bdd8, 0, 3);
      ui.rect(bx, top + 14, tile - 1, 1, INK, 0.4);
      bx += tile;
    }
    if (verdict >= 0) ui.type(ordinal(place), bx + 2, top + 4, C.paper);
    ui.fine('OF 12', bx + 2, top + 19, DIM);

    // Tomorrow, or not yet: it comes down at the same moment.
    const ly = top + 36;
    if (verdict >= 0) {
      const text = made ? `EVENING ${n + 1} IS OPEN!` : versus(ride);
      const size = landing(verdict, 1, 2);
      // On the narrowest phones a long name would run into the face.
      const large = !face || textWidth(BIG, text) / 2 <= axis - x - 60;
      ui[large ? 'type' : 'fine'](text, axis, ly + (large ? 0 : 1) - (size - 1) * 4, made ? (ui.blink(3, 0.6) ? 0xffffff : C.taxi) : C.peach, 1, size);
      if (!made) ui.fine(whoWentOn(ride.evening), axis, ly + 11, DIM, 1);
      else if (host) {
        const ahead = versus(ride);
        ui.fine(ahead, axis - 5, ly + 11, C.mint, 1);
        ui.stamp('sign-tick', axis + Math.round(textWidth(TINY, ahead) / 2) + 2, ly + 13, 1, C.mint);
      }
      // Whose face that is: the last one who goes on.
      if (short && !host) ui.fine(`${ride.evening.needs}${ordinal(ride.evening.needs)}`, x + 33, ly + 11, C.peach, 1);
      if (made && verdict > TIMING.land) this.confetti(ui, axis, ly + 4, textWidth(BIG, text) + 30, verdict - TIMING.land);
    }

    const sy = ly + 24;
    cells.forEach(([label, value], i) => {
      const late = t - 0.16 - i * TIMING.row;
      if (late < 0) return;
      const cx = x + Math.round((w * (i + 0.5)) / cells.length) + Math.round((1 - brake(late, TIMING.rowIn)) * 24);
      ui.fine(label, cx, sy, DIM, 1);
      ui.type(value, cx, sy + 7, C.paper, 1);
    });
    const ny = sy + told;
    if (goal) {
      ui.rect(x + 6, ny, w - 12, 19, 0x26335c);
      if (t > 0.5) ui.stamp('icon-trophy', x + 16, ny + 9, 1, 0xffffff, landing(t - 0.5, 1));
      const bw = gift ? 44 : 0;
      const room = w - 37 - bw;
      if (textWidth(BIG, goal.name) <= room) ui.type(goal.name, x + 27, ny + 2, C.taxi);
      else ui.fine(goal.name, x + 27, ny + 3, C.taxi);
      // What he has done for it, and what it brings. A deed that is too long for the room beside the button goes without saying: he has just done it.
      const done = deed(goal);
      const brings = gift && (SAID.test(goal.id) || Math.floor(this.t / 1.8) % 2 > 0 || textWidth(TINY, done) > room);
      const news = gift && `NEW ${KINDS[gift.slot]}: ${gift.name}`;
      ui.fine(!brings ? done : textWidth(TINY, news!) <= room ? news! : gift.name, x + 27, ny + 11, C.mint);
      if (gift) {
        // Fingers find it at its final place, and a little beyond its edges.
        const over = ui.hot('wear', home.x + home.w - 10 - bw, home.y + ny - y - 4, bw + 8, 27) || this.row === WEAR;
        this.offer(ui, gift, x + w - 6 - bw, ny, bw, this.wears(goal), over);
      }
    }
    // Also under a trophy: the first rides always win one, and that is when it is needed.
    if (why) ui.fine(why, mid, ny + (goal ? 23 : 0), C.mint, 1);

    // On to the next one. Fingers find it at its final place, also while the plate is still rolling in.
    const fy = y + h - 26;
    const hy = home.y + home.h - 29;
    // The corner of the page around the game stays empty: the buttons end before it, and so he is seen above the plate on the shortest phone, too.
    const taken = ui.portrait && ui.corner ? home.x + home.w - 6 - (ui.w - ui.inset.r - ui.corner) : 0;
    const room = w - 12 - Math.max(0, taken);
    const aw = Math.floor(room * 0.7);
    const overAgain = ui.hot('again', home.x + 4, hy, aw + 2, 29);
    const overQuit = ui.hot('quit', home.x + 6 + aw, hy, room - aw, 29);
    const lit = overQuit ? 1 : overAgain ? 0 : this.row === WEAR ? -1 : this.row;
    // Under a finger it gives way.
    const give = ui.touch && overAgain ? 1 : 0;
    // In black and white this red would be as black as the words on it.
    const ink = ui.mono && !lit && !give ? INK : 0xffffff;
    if (ui.mono && give) press(ui, x + 5, fy, aw, 21);
    else ui.rect(x + 5, fy, aw, 21, ui.mono ? (lit ? INK : 0xffffff) : lit ? 0xa82a3c : give ? C.red : START);
    ui.rect(x + 5, fy, aw, 1, 0xffffff, 0.45 + give * 0.4);
    if (!give) ui.rect(x + 5, fy + 19, aw, 2, 0x8e2038);
    const label = made ? 'NEXT EVENING' : 'RIDE AGAIN';
    const lw = textWidth(BIG, label);
    const icon = !ui.typed ? (lw + 21 <= aw ? 15 : 0) : lw + 45 <= aw ? 41 : 0;
    const lx = Math.round(x + 5 + (aw - lw - icon) / 2);
    if (!icon) {
      // The words are enough.
    } else if (!ui.typed) ui.stamp(made ? 'icon-play' : 'icon-restart', lx + 5, fy + 10 + give, 1, ink);
    else ui.icon(ui.blink(1.25, 0.64) || lit ? 'key-space' : 'key-space-on', lx, fy + 4);
    ui.type(label, lx + icon, fy + 7 + give, ink);
    const qx = x + 7 + aw;
    const qw = room - aw - 2;
    ui.rect(qx, fy, qw, 21, !lit ? 0x26335c : ui.mono ? 0xffffff : 0x536785);
    if (lit) ui.rect(qx, fy, qw, 1, C.taxi);
    ui.type('MENU', qx + qw / 2, fy + 7, ui.mono && lit ? INK : C.paper, 1);
  }
}

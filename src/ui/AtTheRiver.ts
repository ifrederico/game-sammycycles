import { BIG, TINY, textWidth } from '../art/Font.ts';
import { C } from '../art/Palette.ts';
import type { RideOut } from '../rideout/RideOut.ts';
import type { Press } from '../systems/Input.ts';
import { deed, type RiverOutcome } from '../systems/Progression.ts';
import { present } from './GameOver.ts';
import { press, rollIn, sidePlate } from './Menu.ts';
import { TIMING, brake, flap, landing } from './Motion.ts';
import { ordinal, whoGoesOn } from './RideOutHud.ts';
import type { Screen, Shell } from './Screen.ts';
import { modeBullet, modeInfo } from './Screens.ts';
import { DIM, INK, START, type Ui } from './Ui.ts';

const PAPERS = [C.taxi, C.red, C.mint, C.cyan, C.paper] as const;

/** What would have helped somebody who came in too late, in one line. For a thumb also how: the light at the start is short, and nothing else says it. */
const hint = ({ tally }: RideOut, touch: boolean): string => {
  if (tally.falls > 2) return 'BRAKE LIGHTS MEAN: OTHER LANE';
  if (tally.wheel < 60) return touch ? 'PULL DOWN: A WHEELIE FILLS THE BOOST' : 'A WHEELIE FILLS THE BOOST';
  if (tally.boosts < 3) return touch ? 'PUSH UP TO BOOST. EACH BLUE BAR IS ONE.' : 'THREE BLUE BARS ARE THREE BOOSTS';
  if (tally.held.length < 3) return 'WHAT LIES ON THE ROAD IS YOURS';
  if (tally.steals < 1) return 'HIT FIRST, AND THEIR WEAPON IS YOURS';
  return 'NOBODY IS FASTER THAN A BOOST';
};

/** The end of an evening: the place, large, on the same departure board as everywhere, and whether there is a next one. */
export class AtTheRiver implements Screen {
  private readonly shell: Shell;
  private t = 0;
  private row = 0;
  private early = false;
  private outcome: RiverOutcome = { opens: false, goals: [] };

  constructor(shell: Shell) {
    this.shell = shell;
  }

  show(outcome: RiverOutcome): void {
    this.outcome = outcome;
    this.t = 0;
    this.row = 0;
  }

  open(): void {
    this.t = 0;
  }

  /** The result in one breath, for screen readers. */
  spoken(): string {
    const { place, tally, evening, made } = this.shell.tour!;
    const at = `Evening ${evening.n}. ${place}${ordinal(place).toLowerCase()} of 12 at the river, ${tally.knocked} knocked off.`;
    return made ? `${at} Evening ${evening.n + 1} is open. Press space to ride it.` : `${at} ${whoGoesOn(evening.needs).toLowerCase()}. Press space to try again.`;
  }

  press(p: Press): void {
    // The key that swung on the line must not skip the result.
    if (this.t < 0.45) return;
    if (p === 'restart') this.shell.again();
    else if (p === 'ok') this.act(this.row);
    else if (p === 'back' || p === 'pause') this.shell.quit();
    else if (p === 'up' || p === 'down' || p === 'left' || p === 'right') {
      this.row = 1 - this.row;
      this.shell.sound('menu-move');
      this.shell.announce(this.row ? 'Menu' : this.shell.tour?.made ? 'Next evening' : 'Ride again');
    }
  }

  private act(row: number): void {
    if (row) this.shell.quit();
    else this.shell.again();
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
    if (id === 'again' || id === 'quit') this.act(id === 'quit' ? 1 : 0);
    return true;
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
    const ride = this.shell.tour;
    if (!ride) return;
    const t = ui.still ? 9 : this.t;
    const { tally, place, made } = ride;
    const { n, needs } = ride.evening;
    const { goals } = this.outcome;
    const goal = goals.length ? goals[Math.floor(this.t / 3.6) % goals.length]! : null;
    const home = sidePlate(ui, 236, 138 + (goal ? 22 : 0) + (made ? 0 : 11));
    // On a tall phone it hangs at the bottom: the sun, the river and the others are the best there is to see, and the picture has moved up.
    if (ui.portrait) home.y = Math.round(ui.h - ui.inset.b - 8 - home.h);
    this.shell.moor(ui.portrait ? home.y / ui.h : home.x / ui.w);
    const { x, y, w, h } = rollIn(ui, home, t);
    const mid = x + Math.round(w / 2);
    ui.plate(x, y, w, h);
    const bullet = modeBullet('rideout');
    ui.bullet(x + 8, y + 8, bullet.rgb, bullet.ch);
    ui.type(`EVENING ${n}`, x + 25, y + 11, C.paper);
    ui.fine(modeInfo('rideout').name, x + w - 9, y + 12, DIM, 2);

    // The place on the departure board. Its ending comes when the board has stopped, as it would be wrong for all the numbers on the way.
    const big = String(place);
    const tile = 20;
    const by = y + 26;
    const board = t - 0.12;
    const verdict = board - 0.16 - (big.length - 1) * TIMING.flap;
    let bx = mid - Math.round((big.length * tile + 2 + textWidth(TINY, 'OF 12')) / 2);
    [...big].forEach((ch, i) => {
      const now = flap(ch, i, board);
      ui.rect(bx, by, tile - 1, 29, INK);
      ui.rect(bx, by, tile - 1, 14, 0x202b50);
      ui.type(now, bx + 2, by + 4, now === ch ? C.paper : 0xb4bdd8, 0, 3);
      ui.rect(bx, by + 14, tile - 1, 1, INK, 0.4);
      bx += tile;
    });
    if (verdict >= 0) ui.type(ordinal(place), bx + 2, by + 4, C.paper);
    ui.fine('OF 12', bx + 2, by + 19, DIM);

    // Tomorrow, or not yet: it comes down at the same moment.
    const ly = by + 36;
    if (verdict >= 0) {
      const short = place - needs;
      const text = made ? `EVENING ${n + 1} IS OPEN!` : short === 1 ? 'ONE PLACE SHORT' : `${short} PLACES SHORT`;
      const size = landing(verdict, 1, 2);
      ui.type(text, mid, ly - (size - 1) * 4, made ? (ui.blink(3, 0.6) ? 0xffffff : C.taxi) : C.peach, 1, size);
      if (!made) ui.fine(whoGoesOn(needs), mid, ly + 11, DIM, 1);
      else if (verdict > TIMING.land) this.confetti(ui, mid, ly + 4, textWidth(BIG, text) + 30, verdict - TIMING.land);
    }

    const cells: [string, string][] = [
      ['KNOCKED OFF', String(tally.knocked)], ['WHOLE BLOCK', `${tally.blocks} ${tally.blocks === 1 ? 'TIME' : 'TIMES'}`], ['BEST WHEELIE', `${Math.round(tally.longestWheel)} M`],
    ];
    const sy = ly + 24;
    cells.forEach(([label, value], i) => {
      const late = t - 0.16 - i * TIMING.row;
      if (late < 0) return;
      const cx = x + Math.round((w * (i + 0.5)) / 3) + Math.round((1 - brake(late, TIMING.rowIn)) * 24);
      ui.fine(label, cx, sy, DIM, 1);
      ui.type(value, cx, sy + 7, C.paper, 1);
    });
    const ny = sy + 21;
    if (goal) {
      const gift = this.shell.progress.gifts(goal)[0];
      ui.rect(x + 6, ny, w - 12, 19, 0x26335c);
      if (t > 0.5) ui.stamp('icon-trophy', x + 16, ny + 9, 1, 0xffffff, landing(t - 0.5, 1));
      ui.type(goal.name, x + 27, ny + 2, C.taxi);
      ui.fine(gift && Math.floor(this.t / 1.8) % 2 ? present(gift, w - 36) : deed(goal), x + 27, ny + 11, C.mint);
    }
    // Also under a trophy: the first rides always win one, and that is when it is needed.
    if (!made) ui.fine(hint(ride, ui.touch), mid, ny + (goal ? 23 : 0), C.mint, 1);

    // On to the next one. Fingers find it at its final place, also while the plate is still rolling in.
    const fy = y + h - 26;
    const hy = home.y + home.h - 29;
    // The corner of the page around the game stays empty: the buttons end before it, and so he is seen above the plate on the shortest phone, too.
    const taken = ui.portrait && ui.corner ? home.x + home.w - 6 - (ui.w - ui.inset.r - ui.corner) : 0;
    const room = w - 12 - Math.max(0, taken);
    const aw = Math.floor(room * 0.7);
    const overAgain = ui.hot('again', home.x + 4, hy, aw + 2, 29);
    const overQuit = ui.hot('quit', home.x + 6 + aw, hy, room - aw, 29);
    const lit = overQuit ? 1 : overAgain ? 0 : this.row;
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

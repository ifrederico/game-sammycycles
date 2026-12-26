import { BIG, TINY, textWidth } from '../art/Font.ts';
import { C } from '../art/Palette.ts';
import { MODES, type ModeInfo } from '../game/GameModes.ts';
import { ordinal } from './RideOutHud.ts';
import type { Press } from '../systems/Input.ts';
import { clamp01, mod } from '../utils/Math.ts';
import { board, starter, tab, touched } from './Card.ts';
import { glass, lamp } from './Glass.ts';
import type { Box } from './Menu.ts';
import { pullIn } from './Motion.ts';
import type { Screen, ScreenId, Shell } from './Screen.ts';
import { titlePlan, type TitlePlan } from './TitlePlan.ts';
import { TOOL } from './UiArt.ts';
import { DIM, INK, PANEL, grouped, type Ui } from './Ui.ts';

const ICONS: readonly [id: string, icon: string, label: string, go: ScreenId | 'mute'][] = [
  ['locker', 'icon-bike', 'LOCKER', 'locker'],
  ['album', 'icon-postcard', 'POSTCARDS', 'album'],
  ['settings', 'icon-gear', 'SETTINGS', 'settings'],
  ['mute', 'icon-sound', 'SOUND', 'mute'],
];

/** Seconds until the light of a press is gone from the rim of a tool. */
const AFTERGLOW = 0.18;

/** The line under the name. */
const LINE = 'RIDE THE RHYTHM';

/** Both ways to ride, as they hang on the wall. */
export const CHOICES: readonly ModeInfo[] = MODES;

const planned = (ui: Ui): TitlePlan => titlePlan(ui, CHOICES, ICONS.length);

/** Where he rides on a tall phone: just above the pictures, so that nobody rides without wheels, and never into the name. */
export const streetLine = (ui: Ui): TitlePlan['street'] => planned(ui).street;

/** The box art, alive: Sammy riding over Russian Hill at sunrise with the name over his head, and the ways to ride below. */
export class TitleScreen implements Screen {
  private readonly shell: Shell;
  /** What the space bar starts, and a finger that lands beside everything. */
  private lit = 0;
  /** Where the arrow keys stand: on a choice, or behind those on one of the tools. */
  private at = 0;
  private age = 0;
  /** The tool that was used last, and when. */
  private used = -1;
  private usedAt = -9;
  private lastMx = -1;
  private lastMy = -1;

  constructor(shell: Shell) {
    this.shell = shell;
  }

  open(): void {
    // Whoever last rode something that is gone begins with the first.
    this.at = this.lit = Math.max(0, CHOICES.findIndex((m) => m.id === this.shell.store.data.lastMode));
    this.age = 0;
    this.lastMx = this.shell.ui.mx;
    this.lastMy = this.shell.ui.my;
    this.shell.announce(`Sammy Cycles. ${CHOICES.map((m) => m.name).join(', ')}. Press space for ${CHOICES[this.lit]!.name}.`);
  }

  /** Lets the wordmark arrive with a bounce. */
  private drop(): number {
    const t = Math.min(1, this.age / 0.55);
    return t >= 1 ? 0 : Math.round(-(1 - t) * 90 + Math.sin(t * Math.PI * 1.5) * 7 * (1 - t) * 2);
  }

  private start(i: number): void {
    const { id } = CHOICES[i]!;
    const { data } = this.shell.store;
    this.lit = this.at = i;
    data.lastMode = id;
    this.shell.store.saveSoon();
    this.shell.sound('menu-ok');
    if (id === 'rideout') this.shell.rideOut();
    else this.shell.play(id);
  }

  private use(i: number): void {
    const go = ICONS[i]![3];
    this.used = i;
    this.usedAt = this.shell.ui.time;
    if (go === 'mute') this.shell.toggleMute();
    else {
      this.shell.sound('menu-ok');
      this.shell.go(go);
    }
  }

  /** The arrow keys, or the mouse, arrive somewhere. */
  private stand(i: number): void {
    this.at = i;
    if (CHOICES[i]) this.lit = i;
    this.shell.sound('menu-move');
    this.again();
  }

  /** Says where the arrow keys stand, also to somebody who has just closed what lay on top. */
  again(): void {
    const m = CHOICES[this.at];
    this.shell.announce(m ? `${m.name}. ${m.line}` : ICONS[this.at - CHOICES.length]![2]);
  }

  /** One row up or down, to whatever is closest there. */
  private climb(d: number): void {
    const { spots, tools } = planned(this.shell.ui);
    const middle = [...spots.map((s) => s.x + s.w / 2), ...ICONS.map((_, i) => tools.x + i * tools.step)];
    const level = [...spots.map((s) => s.y), ...ICONS.map(() => tools.y)];
    const rows = [...new Set(level)].sort((a, b) => a - b);
    const to = rows[mod(rows.indexOf(level[this.at]!) + d, rows.length)]!;
    const row = middle.flatMap((_, i) => (level[i] === to ? [i] : []));
    const far = (i: number): number => Math.abs(middle[i]! - middle[this.at]!);
    // Back from the tools to what was lit before.
    this.stand(row.includes(this.lit) && this.at !== this.lit ? this.lit : row.reduce((a, i) => (far(i) < far(a) ? i : a)));
  }

  press(p: Press): void {
    const n = CHOICES.length;
    if (p === 'ok') {
      if (this.at < n) this.start(this.at);
      else this.use(this.at - n);
    } else if (p === 'left' || p === 'right') {
      const d = p === 'left' ? -1 : 1;
      this.stand(this.at < n ? mod(this.at + d, n) : n + mod(this.at - n + d, ICONS.length));
    } else if (p === 'up' || p === 'down') this.climb(p === 'up' ? -1 : 1);
  }

  tap(id: string | null): boolean {
    const tool = ICONS.findIndex((o) => o[0] === id);
    const choice = CHOICES.findIndex((m) => m.id === id);
    if (tool >= 0) this.use(tool);
    else this.start(choice < 0 ? this.lit : choice);
    return true;
  }

  draw(ui: Ui, dt: number): void {
    this.age += dt;
    const plan = planned(ui);
    const { name } = plan;

    const logo = ui.has('wordmark');
    if (logo) {
      ui.b.pen();
      ui.b.sprite(logo, name.x, name.y + (ui.still ? 0 : this.drop()));
    }
    if (this.age > 0.6 && name.line) {
      const k = clamp01((this.age - 0.6) * 4);
      const show = LINE.slice(0, Math.ceil(LINE.length * k));
      // On a strip of its own, whatever passes by behind it. It rolls out just ahead of the letters.
      const strip = textWidth(BIG, LINE) + LINE.length + 14;
      const y = name.y + (logo?.h ?? 71) + 3;
      ui.rect(Math.round(name.x - strip / 2), y, Math.round(strip * k), 15, INK, 0.82);
      ui.spaced(show + ' '.repeat(LINE.length - show.length), name.x, y + 4, C.paper, 1);
    }

    // The mouse lights something only when it moves itself.
    const moved = ui.mx !== this.lastMx || ui.my !== this.lastMy;
    this.lastMx = ui.mx;
    this.lastMy = ui.my;
    CHOICES.forEach((m, i) => {
      const home = plan.spots[i]!;
      // Fingers find everything at its final place, also while it is still rolling in.
      const under = ui.hot(m.id, home.x - 2, home.y - 2, home.w + 4, home.h + 4);
      if (under && moved && !ui.touch && this.at !== i) this.stand(i);
      const away = ui.still ? 0 : 1 - pullIn(this.age - 0.2 - i * 0.06, 0.3);
      const at = { ...home, y: Math.round(home.y + away * (ui.h - home.y + 4)) };
      if (plan.photo) this.card(ui, m, m.card, at, plan, i === this.lit, i === this.at);
      else this.bar(ui, m, at, i === this.lit, i === this.at);
      // Under a finger it lights up at once: starting a ride may take a moment.
      if (under && ui.touch) touched(ui, at);
    });
    this.tools(ui, plan.tools);
  }

  /** What there is to beat, once there is something, as fully as it fits. */
  private best(id: ModeInfo['id'], room: number): string {
    const { best, evening: { open, best: place } } = this.shell.store.data;
    if (id === 'endless') return best.endless.distance >= 1 ? `BEST ${grouped(best.endless.distance)} M` : '';
    if (open === 1 && !place) return '';
    const full = `EVENING ${open} · ${place}${ordinal(place)}`;
    return place && textWidth(TINY, full) <= room ? full : `EVENING ${open}`;
  }

  private card(ui: Ui, m: ModeInfo, { city, what, photo, crop }: ModeInfo['card'], box: Box, { photo: high, words }: TitlePlan, on: boolean, here: boolean): void {
    const { x, y, w } = box;
    board(ui, box, on);
    ui.photo(photo, x + 2, y + 2, w - 4, high, crop);
    const base = y + 2 + high;
    // In large letters, the name leaves less of the line.
    const best = this.best(m.id, w - 14 - (words === 'large' ? textWidth(BIG, what) * 2 + 5 : 0));
    const [ink, dim] = on ? [0xffffff, C.mint] : [C.paper, 0x9aa6c8];
    if (words === 'large') {
      // These two keep their square letters.
      ui.b.pen().ink(ink);
      ui.b.text(BIG, what, x + 6, base + 3, 2);
      ui.fine(city, x + w - 7, base + (best ? 4 : 8), dim, 2);
      if (best) ui.fine(best, x + w - 7, base + 12, C.taxi, 2);
    } else {
      ui.type(what, x + 7, base + (words === 'line' ? 4 : 5), ink);
      if (words === 'line') ui.fine(city, x + w - 7, base + 6, dim, 2);
      // Both in the same letters, also where only one of them would have room for the large ones.
      else if (CHOICES.every((o) => textWidth(BIG, o.card.city) + 14 <= w)) ui.type(city, x + 7, base + 15, dim);
      else ui.fine(city, x + 7, base + 17, dim);
      if (best) tab(ui, x + w - 2, base, best, C.taxi, on);
    }
    if (on && (here || ui.touch)) starter(ui, box);
  }

  /** A quiet one, for the lowest windows: a line of words, as many as there is room for. */
  private bar(ui: Ui, m: ModeInfo, box: Box, on: boolean, here: boolean): void {
    const { x, y, w } = box;
    board(ui, box, on);
    const { city, what } = m.card;
    ui.type(what, x + 7, y + 8, on ? 0xffffff : C.paper);
    const room = w - 24 - textWidth(BIG, what);
    if (here && ui.typed && room >= 34) {
      ui.icon(ui.blink(1.1, 0.76) ? 'key-space' : 'key-space-on', x + w - 41, y + 6);
      return;
    }
    if (textWidth(TINY, city) <= room) ui.fine(city, x + w - 7, y + 10, on ? C.mint : DIM, 2);
  }

  private tools(ui: Ui, { x, y, step }: TitlePlan['tools']): void {
    const { data } = this.shell.store;
    ICONS.forEach(([id, icon, label], i) => {
      const px = x + i * step;
      const over = ui.hot(id, px - step / 2, y - 13, step, 26);
      const here = over || this.at === CHOICES.length + i;
      // Under a finger it gives way, and its rim is all light. A mouse or a key only leaves the afterglow of that.
      const down = over && ui.touch;
      const glow = down ? 1 : this.used === i ? clamp01(1 - (ui.time - this.usedAt) / AFTERGLOW) : 0;
      const at = y + (glow > 0.5 ? 1 : 0);
      // The sky behind is brighter than any street: it takes a second pane to read anything in front of it.
      if (!ui.mono) ui.stamp(`ui-glass-${TOOL - 2}`, px, at, 0.55, PANEL);
      glass(ui, px, at, TOOL, 1, Math.max(glow, here ? 0.8 : 0), glow > 0 ? C.paper : C.taxi);
      ui.stamp(id === 'mute' && data.settings.muted ? 'icon-mute' : icon, px, at);
      if (id === 'locker' && this.shell.progress.news) lamp(ui, px + 8, at - 8);
      if (here) ui.small(label, Math.min(px, ui.w - ui.inset.r - 24), y + (y < ui.h / 2 ? 15 : -20), C.paper, 1);
    });
  }
}

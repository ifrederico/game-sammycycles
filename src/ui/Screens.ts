import { BIG, TINY, textWidth } from '../art/Font.ts';
import { C } from '../art/Palette.ts';
import { MODES, type ModeId } from '../game/GameModes.ts';
import type { Press } from '../systems/Input.ts';
import { canInstall, install, onIphone } from '../systems/Install.ts';
import { deed, goalById, itemKey, itemsFor, type Item, type Slot } from '../systems/Progression.ts';
import { clamp, mod } from '../utils/Math.ts';
import { LINE_COLORS } from '../world/Neighborhoods.ts';
import { STAGES, TOUR } from '../world/Stages.ts';
import { Menu, THUMB, press, rollIn, sidePlate, type Box, type Row } from './Menu.ts';
import { TIMING, brake, pullIn } from './Motion.ts';
import { gestures, whoGoesOn } from './RideOutHud.ts';
import { MOVES } from '../rideout/Light.ts';
import type { Shell, Trying } from './Screen.ts';
import { KEYS, howTo } from './Advice.ts';
import { lamp } from './Glass.ts';
import { VIEW } from './LockerArt.ts';
import { DIM, EDGE, INK, START, grouped, type Ui } from './Ui.ts';

/** Steps through the things in a slot, skipping nothing: locked ones show what they are and how to get them. */
const cycle = (items: readonly Item[], id: string, dir: number): Item => items[mod(items.findIndex((i) => i.id === id) + dir, items.length)]!;

const unlockLine = (i: Item, shell: Shell): string => {
  const g = goalById(i.goal);
  return g ? `TO KEEP IT: ${howTo(g, shell.ui.touch, Infinity, shell.store.data.settings.mph)}.` : '';
};

const isNew = (shell: Shell, slot: string): boolean => shell.store.data.fresh.some((k) => k.startsWith(`${slot}:`));

/** Whoever has been to a slot has seen what is new in it. */
const seen = (shell: Shell, slot: string): void => {
  if (!isNew(shell, slot)) return;
  shell.store.data.fresh = shell.store.data.fresh.filter((k) => !k.startsWith(`${slot}:`));
  shell.store.saveSoon();
};

// ---------------------------------------------------------------------------------------------- pause

/** How to ride out with a thumb. */
const THUMBS = 'SLIDE TO STEER. TAP TO SWING. PULL DOWN: WHEELIE. PUSH UP: BOOST.';

/** Pixels of the pause on a phone held upright: its head, the button that goes on, the three others and all of it. */
const COMPACT = { head: 23, ride: 26, other: 29, all: 85 };
/** What a thumb reads there. */
const SHORT: Readonly<Record<string, string>> = { again: 'START OVER', settings: 'SETTINGS', quit: 'MENU' };

export class PauseMenu extends Menu {
  /** On a phone held upright it is one large button and three small ones: four rows for a thumb would lie on Sammy, wherever they stood. */
  private compact = false;
  /** The button under the finger. */
  private held = '';
  private keys: readonly string[] = [];
  /** Whether there is room for the ten stops. */
  private map = true;

  constructor(shell: Shell) {
    super(shell);
    this.title = 'PAUSED';
    this.width = 200;
    // Below the numbers of the ride, where it comes from above.
    this.from = 0.175;
  }

  override open(): void {
    this.cursor = 0;
    super.open();
  }

  protected rows(): Row[] {
    const s = this.shell;
    return [
      { id: 'resume', label: 'KEEP RIDING', icon: 'icon-play', ok: () => this.ride() },
      { id: 'again', label: 'START OVER', icon: 'icon-restart', ok: () => s.again() },
      { id: 'settings', label: 'SETTINGS', icon: 'icon-cog', ok: () => s.go('settings') },
      { id: 'quit', label: 'BACK TO THE MENU', icon: 'icon-home', ok: () => s.quit() },
    ];
  }

  override press(p: Press): void {
    if (p === 'back' || p === 'pause') this.ride();
    else if (this.compact && (p === 'left' || p === 'right')) this.move(p === 'left' ? -1 : 1);
    else super.press(p);
  }

  override tap(id: string | null, fx: number): boolean {
    // It may come up right under a thumb that was still riding. Nobody has chosen that fast to give the ride up.
    if (this.compact && this.age < 0.3 && (id === 'row:again' || id === 'row:quit')) return true;
    return super.tap(id, fx);
  }

  private ride(): void {
    this.leave();
    this.shell.resume();
  }

  override draw(ui: Ui, dt: number): void {
    const { tour } = this.shell;
    this.compact = ui.touch && ui.portrait;
    if (this.compact) return this.small(ui, dt);
    // A thumb needs no list of keys, and a low window has no room for it.
    this.keys = ui.touch || ui.h < 180 ? [] : KEYS[tour ? 'rideout' : 'hills'];
    this.map = !tour && !ui.portrait;
    this.tall = tour ? 0.62 : 0.41;
    // How to ride out with a thumb takes two lines.
    this.foot = (tour ? (ui.touch ? 22 : 16) : this.map ? 28 : 0) + (this.keys.length ? 4 + this.keys.length * 8 : 0);
    super.draw(ui, dt);
  }

  private small(ui: Ui, dt: number): void {
    this.age += dt;
    this.list = this.rows();
    this.box = this.beside(ui);
    this.held = '';
    // Fingers find everything at its final place, also while it is still rolling in.
    const { box } = this;
    const hot = (id: string, o: Box): void => {
      if (ui.hot(id, o.x, o.y, o.w, o.h)) this.held = id;
    };
    hot('close', { x: box.x + box.w - 30, y: box.y, w: 30, h: COMPACT.head });
    this.list.forEach((r, i) => hot(`row:${r.id}`, this.button(box, i)));
    this.paint(ui, rollIn(ui, box, this.age));
    if (!this.shell.tour) return;
    // How to ride out, under his wheels as at the start.
    gestures(ui, MOVES);
  }

  /** Between the numbers of the ride and him, and when he flies too high for that, under him, beside a button of the page around the game. */
  private beside(ui: Ui): Box {
    const w = Math.min(ui.w - 12 - ui.inset.l - ui.inset.r, 300);
    const x = Math.round((ui.w - w) / 2);
    const { tour, anchor: { y } } = this.shell;
    const low = ui.h - ui.inset.b - 5 - COMPACT.all;
    const top = ui.inset.t + (tour ? 44 : 62);
    const him = tour ? this.shell.span : { top: y - 29, bottom: y + 17 };
    const over = him.top - top - COMPACT.all;
    if (over < 0 && him.bottom - low <= -over) return { x, y: low, w: w - ui.corner, h: COMPACT.all };
    const at = Math.min(ui.inset.t + Math.round(ui.h * 0.175), him.top - COMPACT.all);
    return { x, y: tour ? top : Math.max(top, at), w, h: COMPACT.all };
  }

  /** Where the button of a row is on that plate. */
  private button(box: Box, i: number): Box {
    const { head, ride, other } = COMPACT;
    if (!i) return { x: box.x + 4, y: box.y + head, w: box.w - 8, h: ride };
    const wide = (box.w - 8) / 3;
    const x = Math.round(box.x + 4 + (i - 1) * wide);
    return { x, y: box.y + head + ride, w: Math.round(box.x + 4 + i * wide) - x, h: other };
  }

  protected override paint(ui: Ui, at: Box, dt = 0): void {
    if (!this.compact) return super.paint(ui, at, dt);
    ui.plate(at.x, at.y, at.w, at.h);
    ui.type(this.title, at.x + 9, at.y + 10, C.paper);
    if (this.held === 'close') press(ui, at.x + at.w - 20, at.y + 6, 13, 13);
    ui.type('×', at.x + at.w - 16, at.y + 9, this.held === 'close' ? C.paper : DIM);
    this.list.forEach((r, i) => {
      const { x, y, w, h } = this.button(at, i);
      const under = this.held === `row:${r.id}`;
      const lit = i === this.cursor;
      const mid = Math.round(x + w / 2);
      if (!i) {
        // The same button as after a ride.
        const wide = textWidth(BIG, r.label) + 15;
        const ink = ui.mono && lit && !under ? INK : 0xffffff;
        if (under) press(ui, x + 1, y, w - 2, h - 3);
        else ui.rect(x + 1, y, w - 2, h - 3, ui.mono ? (lit ? 0xffffff : INK) : lit ? START : 0xa82a3c);
        ui.rect(x + 1, y, w - 2, 1, 0xffffff, 0.45);
        if (!under) ui.rect(x + 1, y + h - 5, w - 2, 2, 0x8e2038);
        ui.stamp(r.icon!, mid - Math.round(wide / 2) + 5, y + 11 + (under ? 1 : 0), 1, ink);
        ui.type(r.label, mid - Math.round(wide / 2) + 15, y + 8 + (under ? 1 : 0), ink);
        return;
      }
      if (under) press(ui, x + 1, y, w - 2, h - 2);
      else ui.rect(x + 1, y, w - 2, h - 2, 0x26335c);
      if (lit) ui.rect(x + 1, y, w - 2, 1, C.taxi);
      ui.stamp(r.icon!, mid, y + 9 + (under ? 1 : 0));
      ui.fine(SHORT[r.id]!, mid, y + 18 + (under ? 1 : 0), C.paper, 1);
    });
  }

  protected override place(ui: Ui, height: number): Box {
    const box = super.place(ui, height);
    // On a phone held sideways it hangs as low as it can: the numbers of the ride stay in sight above it.
    if (ui.touch && !ui.portrait) return { ...box, x: Math.min(box.x, ui.w - ui.inset.r - box.w - ui.corner - 3), y: ui.h - ui.inset.b - 7 - box.h };
    if (!ui.portrait || this.shell.tour) return box;
    const { y } = this.shell.anchor;
    const low = { ...box, w: box.w - ui.corner, y: ui.h - ui.inset.b - 8 - box.h };
    const hides = (b: Box): number => Math.min(b.y + b.h, y + 14) - Math.max(b.y, y - 26);
    // Above him it moves up as far as the numbers of the ride let it.
    const high = { ...box, y: Math.min(box.y, Math.max(ui.inset.t + 50, y - 26 - box.h)) };
    return hides(low) <= Math.max(0, hides(high)) ? low : high;
  }

  protected override extra(ui: Ui, box: Box): void {
    const { stage, cycle, setup } = this.shell.session;
    this.keys.forEach((k, i) => ui.fine(k, box.x + box.w / 2, box.y + box.h - this.foot + i * 8, DIM, 1));
    // The ten stops are in San Francisco.
    if (this.shell.tour) ui.wrap(ui.touch ? THUMBS : `EVENING ${this.shell.tour.evening.n} · ${whoGoesOn(this.shell.tour.evening)}`, box.w - 20).forEach((s, i, all) => ui.fine(s, box.x + box.w / 2, box.y + box.h - 5 - (all.length - i) * 8, C.mint, 1));
    else if (this.map) routeMap(ui, box.x + 12, box.y + box.h - 18, box.w - 24, stage, cycle, setup.stage);
  }
}

/** The ten stops as a subway line. */
export const routeMap = (ui: Ui, x: number, y: number, w: number, stage: number, lap: number, from = 0): void => {
  const n = TOUR;
  const at = (i: number): number => Math.round(x + (w * i) / (n - 1));
  const been = (i: number): boolean => lap > 0 || (stage >= from ? i >= from && i <= stage : i >= from || i <= stage);
  for (let i = 0; i < n - 1; i++) ui.rect(at(i), y, at(i + 1) - at(i), 3, been(i) && been(i + 1) ? LINE_COLORS[i]! : EDGE);
  for (let i = 0; i < n; i++) {
    const here = i === stage;
    ui.rect(at(i) - 2, y - 1, 5, 5, INK);
    ui.rect(at(i) - 1, y, 3, 3, been(i) ? C.paper : DIM);
    // It never hangs over either end of the line.
    if (here && ui.blink(2.4, 0.7)) ui.stamp('icon-bike', clamp(at(i), at(0) + 6, at(n - 1) - 6), y - 9);
  }
  ui.fine(STAGES[stage]!.name, x + w / 2, y + 8, C.paper, 1);
};

// ---------------------------------------------------------------------------------------------- settings

/** Six rows, and all of them in sight. */
export class SettingsMenu extends Menu {
  /** ERASE PROGRESS has been pressed once. */
  private sure = false;

  constructor(shell: Shell) {
    super(shell);
    this.title = 'SETTINGS';
    this.width = 232;
    this.tall = 0.8;
    this.lying = THUMB;
  }

  override open(): void {
    this.sure = false;
    super.open();
  }

  private changed(): void {
    this.shell.settingsChanged();
    this.shell.store.saveSoon();
  }

  private volume(key: 'music' | 'sound', label: string): Row {
    const s = this.shell.store.data.settings;
    const turn = (to: number): void => {
      s[key] = clamp(Math.round(to), 0, 10);
      this.changed();
    };
    return { id: key, label, level: s[key] / 10, step: (d) => turn(s[key] + d), set: (v) => turn(v * 10) };
  }

  /** The one way this device has to give the game all of its glass. */
  private glass(): Row[] {
    const { ui } = this.shell;
    const on = Boolean(document.fullscreenElement);
    if (canInstall() && (ui.touch || !document.fullscreenEnabled)) return [{ id: 'install', label: 'INSTALL', value: '→', ok: () => void install() }];
    // On the home screen it has all of it already.
    if (document.fullscreenEnabled) return !on && matchMedia('(display-mode: fullscreen)').matches ? [] : [{ id: 'full', label: 'FULL SCREEN', on, value: on ? 'ON' : 'OFF', ok: () => this.shell.toggleFullscreen() }];
    return onIphone() ? [{ id: 'install', label: 'INSTALL', value: 'HOW?', help: 'SHARE, THEN ADD TO HOME SCREEN.' }] : [];
  }

  protected rows(): Row[] {
    const { shell, sure } = this;
    const s = shell.store.data.settings;
    const calm = shell.calm();
    return [
      this.volume('music', 'MUSIC'),
      this.volume('sound', 'SOUND'),
      { id: 'units', label: 'SPEED IN', among: ['KM/H', 'MPH'], value: s.mph ? 'MPH' : 'KM/H', step: () => { s.mph = !s.mph; this.changed(); } },
      { id: 'calm', label: 'REDUCED EFFECTS', on: calm, value: calm ? 'ON' : 'OFF', step: () => { s.reduced = !calm; this.changed(); }, help: 'NO BLUR, NO SHAKING, NO FLASHES.' },
      ...this.glass(),
      {
        id: 'wipe', label: sure ? 'REALLY ERASE EVERYTHING?' : 'ERASE PROGRESS', valueColor: C.red, value: sure ? 'YES' : '',
        help: sure ? 'RECORDS, POSTCARDS AND THE LOCKER.' : undefined,
        ok: () => {
          this.sure = !sure;
          if (!sure) {
            shell.sound('menu-ok');
            shell.announce('Really erase everything? Press again for yes.');
            return;
          }
          // The next visit does not begin on the most dangerous row.
          this.cursor = 0;
          shell.erase();
          shell.sound('combo-lost');
        },
      },
    ];
  }

  override draw(ui: Ui, dt: number): void {
    // On a low phone held sideways the rows need all there is.
    this.foot = ui.touch && !ui.portrait && ui.h < 220 ? 0 : 18;
    super.draw(ui, dt);
  }

  protected override move(by: number): void {
    this.sure = false;
    super.move(by);
  }

  override tap(id: string | null, fx: number): boolean {
    if (id !== 'row:wipe') this.sure = false;
    return super.tap(id, fx);
  }
}

// ---------------------------------------------------------------------------------------------- locker

/** Three doors. What is behind each is seen at once, and he stands beside it. */
const DOORS: readonly { name: string; slots: readonly (readonly [Slot, string])[] }[] = [
  { name: 'BIKE', slots: [['bike', 'PAINT'], ['frame', 'FRAME'], ['wheels', 'WHEELS']] },
  { name: 'RIDER', slots: [['jacket', 'JACKET'], ['helmet', 'HELMET'], ['bag', 'BAG'], ['hair', 'HAIR']] },
  { name: 'CITY', slots: [['mode', 'PICTURE'], ['weather', 'WEATHER']] },
];
const DOOR = { h: 26, drawn: 21 } as const;

export class LockerMenu extends Menu {
  /** What is being looked at in each slot, owned or not. */
  private readonly looking = {} as Trying;
  private door = 0;

  constructor(shell: Shell) {
    super(shell);
    this.title = "SAMMY'S LOCKER";
    this.width = 232;
    this.tall = 0.66;
    this.lying = THUMB;
    this.brow = DOOR.h + 2;
    this.least = Math.max(...DOORS.map((d) => d.slots.length));
  }

  private get slots(): (typeof DOORS)[number]['slots'] {
    return DOORS[this.door]!.slots;
  }

  private news(door: number): boolean {
    return DOORS[door]!.slots.some(([slot]) => isNew(this.shell, slot));
  }

  /** Whoever stands in front of something has seen it. */
  private see(): void {
    seen(this.shell, this.slots[this.cursor]![0]);
  }

  override open(): void {
    const { store, progress } = this.shell;
    Object.assign(this.looking, store.data.look);
    for (const slot of ['mode', 'weather'] as const) {
      const item = itemsFor(slot)[store.data.settings[slot]];
      this.looking[slot] = item && progress.owns(item) ? item.id : '0';
    }
    // It opens where something new lies.
    const fresh = DOORS.findIndex((_, i) => this.news(i));
    if (fresh >= 0 && !this.news(this.door)) [this.door, this.cursor] = [fresh, 0];
    super.open();
    this.see();
  }

  /** Behind the last thing of one door comes the first of the next. */
  protected override move(by: number): void {
    const to = this.cursor + by;
    if (to >= 0 && to < this.slots.length) super.move(by);
    else this.enter(mod(this.door + by, DOORS.length), by < 0);
    this.see();
  }

  private enter(door: number, last = false): void {
    this.door = door;
    this.list = this.rows();
    this.cursor = last ? this.list.length - 1 : 0;
    this.shell.sound('menu-move');
    this.shell.announce(`${DOORS[door]!.name}. ${this.spoken(this.list[this.cursor]!)}`);
  }

  override tap(id: string | null, fx: number): boolean {
    if (id?.startsWith('door:')) this.enter(Number(id.slice(5)));
    else if (!id?.startsWith('row:')) return super.tap(id, fx);
    else super.tap(id, fx);
    this.see();
    return true;
  }

  protected rows(): Row[] {
    const { store, progress } = this.shell;
    return this.slots.map(([slot, label]) => {
      const items = itemsFor(slot);
      const item = items.find((i) => i.id === this.looking[slot]) ?? items[0]!;
      const owned = progress.owns(item);
      const city = slot === 'mode' || slot === 'weather';
      return {
        id: slot, label, value: item.name, valueColor: owned ? undefined : DIM, view: city ? `view-${itemKey(item).replace(':', '-')}` : undefined,
        chips: item.ramp ? [item.ramp[1], item.ramp[2], item.ramp[3]] : undefined, locked: !owned,
        fresh: isNew(this.shell, slot),
        help: owned ? `${items.filter((i) => progress.owns(i)).length} OF ${items.length} FOUND` : unlockLine(item, this.shell),
        step: (d: -1 | 1) => {
          const next = cycle(items, this.looking[slot], d);
          this.looking[slot] = next.id;
          if (progress.owns(next)) {
            if (city) store.data.settings[slot] = Number(next.id);
            else store.data.look[slot] = next.id;
            store.data.fresh = store.data.fresh.filter((k) => k !== itemKey(next));
            store.saveSoon();
          }
          this.shell.lookChanged(this.looking);
        },
      };
    });
  }

  override draw(ui: Ui, dt: number): void {
    // A low phone held sideways has room for one line only.
    this.foot = ui.touch && !ui.portrait && ui.h < 215 ? 16 : 34;
    super.draw(ui, dt);
    DOORS.forEach((_, i) => {
      const { x, y, w, h } = this.handle(this.box, i);
      ui.hot(`door:${i}`, x, y, w, h);
    });
  }

  private handle({ x, y, w }: Box, i: number): Box {
    const at = (n: number): number => Math.round(x + 4 + ((w - 8) * n) / DOORS.length);
    return { x: at(i), y: y + 25, w: at(i + 1) - at(i), h: DOOR.h };
  }

  protected override extra(ui: Ui, box: Box): void {
    DOORS.forEach(({ name }, i) => {
      const { x, y, w } = this.handle(box, i);
      const here = i === this.door;
      ui.rect(x, y, w - 1, DOOR.drawn, here ? 0x26335c : 0x1a2442);
      ui.rect(x, y + DOOR.drawn, w - 1, here ? 2 : 1, here ? C.taxi : EDGE);
      ui.type(name, x + w / 2, y + 7, here ? 0xffffff : 0x9aa6c8, 1);
      if (!here && this.news(i)) lamp(ui, Math.round(x + w / 2 + textWidth(BIG, name) / 2) + 6, y + 10);
    });
    if (this.foot > 16) ui.fine('EVERYTHING HERE IS EARNED ON THE ROAD', box.x + 9, box.y + box.h - 11, DIM);
  }

  /** What cannot be worn hangs there as a picture, and its name beside it in two lines. */
  protected override row(ui: Ui, r: Row, x: number, y: number, w: number, h: number, on: boolean): void {
    if (!r.view) return super.row(ui, r, x, y, w, h, on);
    // On the narrowest phones the longest name needs some of its room.
    const wide = Math.min(VIEW.w, w - 136);
    ui.photo(r.view, x + 7, y + Math.floor((h - VIEW.h) / 2), wide);
    const left = x + 7 + wide + 8;
    const mid = y + Math.floor(h / 2);
    super.row(ui, { ...r, label: '', fresh: false }, x, mid + 2, w, 9, on);
    ui.type(r.label, left, mid - 10, on ? 0xffffff : C.paper);
    if (r.fresh) lamp(ui, left + textWidth(BIG, r.label) + 6, mid - 7);
  }
}

// ---------------------------------------------------------------------------------------------- album

/** Postcards on one page, goals on the others. */
export class Album extends Menu {
  private page = 0;
  /** Seconds since this page was turned up. */
  private fresh = 9;

  constructor(shell: Shell) {
    super(shell);
    this.title = 'POSTCARDS';
    this.width = 268;
  }

  override open(): void {
    this.page = 0;
    this.age = this.fresh = 0;
    this.shell.announce(this.found);
  }

  private get found(): string {
    return `Postcards, ${this.shell.store.data.postcards.filter(Boolean).length} of 10`;
  }

  private get heading(): string {
    return ['POSTCARDS', 'LOGBOOK'][this.page] ?? 'THINGS TO DO';
  }

  protected rows(): Row[] {
    return [];
  }

  private get pages(): number {
    return 2 + Math.ceil(this.shell.progress.goals.length / this.perPage);
  }

  private perPage = 10;

  private turn(d: number): void {
    this.page = mod(this.page + d, this.pages);
    this.fresh = 0.05;
    this.shell.sound('menu-move');
    this.shell.announce(this.page ? `${this.heading}${this.page > 1 ? `, page ${this.page - 1} of ${this.pages - 2}` : ''}` : this.found);
  }

  override press(p: Press): void {
    if (p === 'left' || p === 'up') this.turn(-1);
    else if (p === 'right' || p === 'down' || p === 'ok') this.turn(1);
    else super.press(p);
  }

  override tap(id: string | null, fx: number): boolean {
    if (id === 'close') return super.tap(id, fx);
    if (id === 'page') this.turn(fx < 0.3 ? -1 : 1);
    return id !== null;
  }

  flick(dir: -1 | 1): void {
    this.turn(dir);
  }

  override draw(ui: Ui, dt: number): void {
    this.age += dt;
    this.fresh += dt;
    // Four rows of postcards and their names need this much, on the smallest phone too.
    const home = sidePlate(ui, this.width, ui.portrait ? Math.max(ui.h * 0.62, 240) : 214, 0.82, 0.88);
    this.box = home;
    const box = rollIn(ui, home, this.age);
    // As few pages as it takes, and none with a single line on it.
    const { goals } = this.shell.progress;
    this.perPage = Math.ceil(goals.length / Math.ceil(goals.length / Math.max(6, Math.floor((box.h - 44) / 18))));
    this.page = Math.min(this.page, this.pages - 1);
    ui.plate(box.x, box.y, box.w, box.h);
    ui.hot('page', home.x, home.y, home.w, home.h);
    const { data } = this.shell.store;
    const cards = data.postcards.filter(Boolean).length;
    const done = goals.filter((g) => g.id in data.goals).length;
    const title = this.heading;
    ui.type(title, box.x + 9, box.y + 11, C.paper);
    if (this.page !== 1) ui.fine(this.page === 0 ? `${cards}/10` : `${done}/${goals.length}`, box.x + 13 + textWidth(BIG, title), box.y + 13, C.taxi);
    if (ui.hot('close', home.x + home.w - 30, home.y, 30, 27)) press(ui, box.x + box.w - 20, box.y + 7, 13, 13);
    ui.type('×', box.x + box.w - 16, box.y + 10, DIM);
    if (this.page === 0) this.cards(ui, box, data.postcards);
    else if (this.page === 1) this.book(ui, box);
    else this.goals(ui, box, data.goals);
    for (let i = 0; i < this.pages; i++) ui.rect(box.x + box.w / 2 - this.pages * 4 + i * 8, box.y + box.h - 12, 4, 4, i === this.page ? C.taxi : EDGE);
    ui.type('←', box.x + 9, box.y + box.h - 13, C.taxi);
    ui.type('→', box.x + box.w - 15, box.y + box.h - 13, C.taxi);
  }

  private cards(ui: Ui, box: Box, found: readonly boolean[]): void {
    const cw = 54;
    const ch = 36;
    const cols = clamp(Math.floor((box.w - 8) / (cw + 1)), 2, 4);
    const pad = Math.min(8, Math.floor((box.w - cols * (cw + 1)) / 2));
    const gapX = (box.w - 2 * pad - cols * cw) / (cols - 1);
    const rowsN = Math.ceil(10 / cols);
    // The names of the last row stay clear of the dots below.
    const free = box.h - 56 - rowsN * ch;
    const gapY = Math.min(18, free / Math.max(1, rowsN - 1));
    // The rack hangs in the middle of what is left between title and arrows.
    const top = box.y + 26 + Math.max(0, (free - (rowsN - 1) * gapY) / 2);
    for (let i = 0; i < 10; i++) {
      const lone = rowsN * cols - 10;
      const last = Math.floor(i / cols) === rowsN - 1;
      const x = Math.round(box.x + pad + (i % cols) * (cw + gapX) + (last ? (lone * (cw + gapX)) / 2 : 0));
      const late = this.fresh - 0.08 - i * TIMING.row;
      if (late < 0 && !ui.still) continue;
      const y = Math.round(top + Math.floor(i / cols) * (ch + gapY)) - (ui.still ? 0 : Math.round((1 - pullIn(late, 0.2)) * 12));
      ui.rect(x + 1, y + 2, cw, ch, INK, 0.6);
      if (found[i]) {
        ui.rect(x, y, cw, ch, C.paper);
        ui.photo(`card-${i}`, x + 2, y + 2);
      } else {
        ui.rect(x, y, cw, ch, 0x222d4f);
        ui.rect(x + 1, y + 1, cw - 2, ch - 2, 0x1a2442);
        ui.type('?', x + cw / 2, y + ch / 2 - 3, DIM, 1);
      }
      ui.fine(CARD_NAMES[i]!, x + cw / 2, y + ch + 4, found[i] ? C.cream : DIM, 1);
    }
  }

  /** Everything Sammy ever did, in eighteen numbers. */
  private book(ui: Ui, box: Box): void {
    const { totals: t, peaks: p, rides, visited, settings, evening } = this.shell.store.data;
    const pace = (ms: number): string => `${Math.floor(ms * (settings.mph ? 2.23694 : 3.6))} ${settings.mph ? 'MPH' : 'KM/H'}`;
    const air = Math.round(t.airtime);
    const cells: [string, string][] = [
      ['RIDDEN', `${(t.distance / 1000).toFixed(1)} KM`], ['RIDES', grouped(rides)],
      ['LONGEST RIDE', `${grouped(p.distance)} M`], ['BEST SCORE', grouped(p.score)],
      ['TOP SPEED', pace(p.maxSpeed)], ['AVERAGE SPEED', pace(t.seconds > 1 ? t.distance / t.seconds : 0)],
      ['LONGEST JUMP', `${Math.floor(p.longestJump)} M`], ['TIME IN THE AIR', `${Math.floor(air / 60)}:${String(air % 60).padStart(2, '0')}`],
      ['PERFECT LANDINGS', grouped(t.perfects)], ['MOST IN A ROW', grouped(p.bestStreak)],
      ['LONGEST WHEELIE', `${Math.floor(p.longestWheelie)} M`], ['ON THE FRONT WHEEL', `${Math.floor(p.longestNose)} M`],
      ['FLIPS', grouped(t.flips)], ['TOTAL ON ONE WHEEL', `${grouped(t.wheelie + t.nose)} M`],
      ['STARS', grouped(t.stars)],
      ['THE RIDE OUT', `EVENING ${evening.open}`],
      ['CUPS OF COFFEE', grouped(t.coffees)], ['NEIGHBORHOODS', `${visited.filter(Boolean).length} OF ${TOUR}`],
    ];
    // Three columns where two would be squeezed until they touch.
    const room = box.h - 44;
    const cols = room / (cells.length / 2) < 20 && box.w > 240 ? 3 : 2;
    const step = Math.min(ui.portrait ? 27 : 21, Math.floor(room / (cells.length / cols)));
    cells.forEach(([label, value], i) => {
      const row = Math.floor(i / cols);
      const late = this.fresh - 0.08 - row * TIMING.row;
      if (late < 0 && !ui.still) return;
      const slide = ui.still ? 0 : Math.round((1 - brake(late, TIMING.rowIn)) * 20);
      const x = box.x + 10 + (i % cols) * Math.floor((box.w - 14) / cols) + slide;
      const y = box.y + 28 + row * step;
      ui.fine(label, x, y, DIM);
      ui.type(value, x, y + 7, C.paper);
    });
  }

  private goals(ui: Ui, box: Box, won: Readonly<Record<string, number>>): void {
    const from = (this.page - 2) * this.perPage;
    const step = Math.min(22, Math.floor((box.h - 44) / this.perPage));
    const { settings } = this.shell.store.data;
    this.shell.progress.goals.slice(from, from + this.perPage).forEach((g, i) => {
      const late = this.fresh - 0.08 - i * TIMING.row;
      if (late < 0 && !ui.still) return;
      const x = box.x + (ui.still ? 0 : Math.round((1 - brake(late, TIMING.rowIn)) * 20));
      const y = box.y + 28 + i * step;
      // The trophy is his with the first step. The line below it always says what comes next.
      const { done, now } = this.shell.progress.step(g);
      const all = now.id in won;
      ui.rect(x + 9, y, 9, 9, done ? C.taxi : EDGE);
      ui.rect(x + 10, y + 1, 7, 7, done ? C.taxi : 0x141c36);
      if (done) ui.type('*', x + 11, y + 1, INK);
      const name = x + 23 + ui.type(g.name, x + 23, y - 1, done ? C.paper : 0xb4bdd8);
      if (g.more) for (let k = 0; k <= g.more.length; k++) ui.rect(name + 5 + k * 5, y + 1, 4, 4, k < done ? C.taxi : EDGE);
      const p = all ? null : this.shell.progress.progress(now);
      const far = p && p.share > 0 && now.unit !== '%' ? p.words : '';
      const line = (room: number): string => (all ? deed(now, settings.mph) : howTo(now, ui.touch, room, settings.mph));
      // Whoever has come some of the way wants to see how far. For that, what to do can be said more briefly.
      const rest = box.w - 38 - textWidth(TINY, far);
      const both = far !== '' && textWidth(TINY, line(rest)) <= rest;
      const end = x + 23 + ui.fine(line(both ? rest : box.w - 30), x + 23, y + 8, all ? C.mint : DIM);
      if (both && end + 4 < box.x + box.w - 10 - textWidth(TINY, far)) ui.fine(far, box.x + box.w - 10, y + 8, 0xb4bdd8, 2);
    });
  }
}

/** Names short enough to stand under a postcard. */
const CARD_NAMES = ['RUSSIAN HILL', 'GOLDEN GATE', 'OCEAN BEACH', 'THE PARK', 'THE HAIGHT', 'TWIN PEAKS', 'THE MISSION', 'CHINATOWN', 'BAY BRIDGE', 'THE WHARF'] as const;

export const modeBullet = (id: ModeId): { rgb: number; ch: string } => ({ endless: { rgb: 0xe0a52e, ch: 'H' }, rideout: { rgb: 0xe2734e, ch: 'R' } })[id];

export const modeInfo = (id: string): (typeof MODES)[number] => MODES.find((m) => m.id === id) ?? MODES[0]!;

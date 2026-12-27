import { BIG, textWidth } from '../art/Font.ts';
import { C } from '../art/Palette.ts';
import type { Press } from '../systems/Input.ts';
import { Spring, clamp, mod } from '../utils/Math.ts';
import { lamp } from './Glass.ts';
import { TIMING, brake, pullIn } from './Motion.ts';
import type { Screen, Shell } from './Screen.ts';
import { DIM, INK, type Ui } from './Ui.ts';

export interface Row {
  id: string;
  label: string;
  /** Text on the right. */
  value?: string;
  valueColor?: number;
  /** 0..1 draws a slider. */
  level?: number;
  /** Shows arrows and answers to left and right. */
  step?: (dir: -1 | 1) => void;
  /** Slider dragged or tapped to a position. */
  set?: (v: number) => void;
  ok?: () => void;
  icon?: string;
  /** A switch, with its state beside it in `value`. */
  on?: boolean;
  /** Both things there are to choose from, side by side. `value` is one of them. */
  among?: readonly [string, string];
  /** A small picture of it. */
  view?: string;
  /** Colour chips after the label. */
  chips?: readonly number[];
  /** Not earned yet: a small padlock next to the value. */
  locked?: boolean;
  fresh?: boolean;
  /** Small print at the foot of the plate while the row is selected. */
  help?: string;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** As tall as a finger is sure to hit: 44 points on a phone. */
export const THUMB = 26;
/** Arrows beside a value that is not lit: there to be seen, but not before the words. */
const QUIET = 0x6b79a3;
/** Where the first row begins. */
const HEAD = 25;
/** What lies under a finger. */
export const HELD = 0x4a5f9e;

/** A row or a button with a finger on it. */
export const press = (ui: Ui, x: number, y: number, w: number, h: number): void => {
  // In black and white every blue is the same black, and only a frame is seen.
  if (ui.mono) ui.rect(x, y, w, h, 0xffffff);
  ui.rect(x + (ui.mono ? 1 : 0), y + (ui.mono ? 1 : 0), w - (ui.mono ? 2 : 0), h - (ui.mono ? 2 : 0), ui.mono ? INK : HELD);
  ui.rect(x, y, w, 1, 0xffffff, 0.6);
};

/** A switch, with the word beside it for whoever does not see which side is which. */
const toggle = (ui: Ui, right: number, y: number, on: boolean, word: string, lit: boolean): void => {
  const x = right - 21;
  const track = ui.mono ? (on ? 0xffffff : INK) : on ? C.taxi : 0x2b3655;
  ui.rect(x, y - 2, 21, 11, ui.mono ? 0xffffff : INK);
  ui.rect(x + 1, y - 1, 19, 9, track);
  ui.rect(on ? x + 11 : x + 2, y, 8, 7, ui.mono && on ? INK : on ? C.paper : 0x9aa6c8);
  ui.type(word, x - 6, y, lit ? C.taxi : 0xc6cde4, 2);
};

/** Two words, and the one that counts stands in the light. */
const either = (ui: Ui, right: number, y: number, words: readonly [string, string], now: string, lit: boolean): void => {
  const wide = Math.max(...words.map((w) => textWidth(BIG, w))) + 10;
  const x = right - 2 * wide;
  ui.rect(x - 1, y - 4, 2 * wide + 1, 15, ui.mono ? 0xffffff : INK);
  words.forEach((w, i) => {
    const on = w === now;
    ui.rect(x + i * wide, y - 3, wide - 1, 13, on ? (ui.mono ? 0xffffff : lit ? C.taxi : 0xc6cde4) : ui.mono ? INK : 0x2b3655);
    ui.type(w, x + i * wide + wide / 2, y, on ? INK : 0x9aa6c8, 1);
  });
};

/** Plates hang on the right so that Sammy stays in view; on a tall phone they hang above him. */
export const sidePlate = (ui: Ui, width: number, height: number, share = 0.62, tall = 0.62, from = 0.055): Box => {
  const { l, t, r, b } = ui.inset;
  if (ui.portrait) {
    const w = Math.min(ui.w - 12 - l - r, 300);
    const h = Math.min(height, ui.h * tall);
    return { x: Math.round((ui.w - w) / 2), y: Math.round(t + Math.max(10, ui.h * from)), w, h };
  }
  const w = Math.min(width, ui.w * share);
  const h = Math.min(height, ui.h - 14 - t - b);
  const y = t + (ui.h - t - b - h) / 2;
  // A long one stays beside a corner that is taken.
  const side = y + h > ui.h - b - ui.corner ? Math.max(10, ui.corner + 3) : 10;
  return { x: Math.round(ui.w - w - side - r), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
};

/** Where that plate is `t` seconds after it was called: it pulls in from the side, or on a tall phone from above or below, whichever is nearer. */
export const rollIn = (ui: Ui, box: Box, t: number): Box => {
  const away = ui.still ? 0 : 1 - pullIn(t, TIMING.plate);
  if (!ui.portrait) return { ...box, x: Math.round(box.x + away * (ui.w - box.x + 8)) };
  const out = box.y + box.h / 2 > ui.h / 2 ? ui.h - box.y + 8 : -(box.y + box.h + 8);
  return { ...box, y: Math.round(box.y + away * out) };
};

/** A plate with a list on it. Works the same with arrows, a mouse, a thumb or a gamepad. */
export abstract class Menu implements Screen {
  protected cursor = 0;
  protected scroll = 0;
  protected readonly shell: Shell;
  protected title = '';
  protected width = 236;
  /** Rows as last drawn. */
  protected list: Row[] = [];
  private lastMx = -1;
  private lastMy = -1;
  private rowH = 14;
  private rowW = 228;
  /** Pixels a finger has pushed the list since the last whole row. */
  private pushed = 0;
  /** Rows that fit on the plate. */
  private fit = 99;
  /** Pixels between the title and the list. */
  protected brow = 0;
  /** So many rows the plate is laid out for. Where there are fewer, each is higher. */
  protected least = 0;
  /** Lines kept free under the list. Without any, the small print stands beside the title. */
  protected foot = 24;
  /** How high a row is on a phone held sideways, if there is room. */
  protected lying = 24;
  /** How much of a tall phone the plate may take. */
  protected tall = 0.62;
  /** How far down on a tall phone the plate begins. */
  protected from = 0.055;
  /** Seconds since the plate was called. */
  protected age = 9;
  protected box: Box = { x: 0, y: 0, w: 0, h: 0 };
  /** What a finger or the mouse is on. */
  private over = '';
  /** The lit bar, in rows from the top of the list. It springs from one to the next. */
  private readonly bar = new Spring(0, 1100, 48);
  /** A value that was just changed is pushed the way the arrow points. */
  protected readonly push = new Spring(0, 900, 44);

  constructor(shell: Shell) {
    this.shell = shell;
  }

  get reach(): number {
    return this.box.y + this.box.h;
  }

  protected abstract rows(): Row[];

  open(): void {
    this.age = 0;
    this.list = this.rows();
    this.cursor = clamp(this.cursor, 0, Math.max(0, this.list.length - 1));
    // A mouse that happens to lie where a row appears has not chosen it.
    this.lastMx = this.shell.ui.mx;
    this.lastMy = this.shell.ui.my;
    this.bar.reset(this.cursor - this.scroll);
    this.push.reset(0);
    const r = this.list[this.cursor];
    this.shell.announce(`${this.title}${r ? `. ${this.spoken(r)}` : ''}`);
  }

  protected spoken(r: Row): string {
    return `${r.label}${r.value ? `, ${r.value}` : r.level !== undefined ? `, ${Math.round(r.level * 10)}` : ''}${r.help ? `. ${r.help}` : ''}`;
  }

  /** Lets the empty plate roll out while the next thing is already there. */
  protected leave(): void {
    const { ui } = this.shell;
    this.over = '';
    ui.leave(this.box, (at) => this.paint(ui, at, 0));
  }

  protected move(by: number): void {
    const n = this.list.length;
    if (!n) return;
    this.cursor = mod(this.cursor + by, n);
    this.shell.sound('menu-move');
    this.shell.announce(this.spoken(this.list[this.cursor]!));
  }

  press(p: Press): void {
    const r = this.list[this.cursor];
    if (p === 'up') this.move(-1);
    else if (p === 'down') this.move(1);
    else if (p === 'left' || p === 'right') {
      if (r?.step) this.change(r, p === 'left' ? -1 : 1);
    } else if (p === 'ok') {
      if (r?.ok) r.ok();
      else if (r?.step) this.change(r, 1);
    } else if (p === 'back' || p === 'pause') {
      this.shell.sound('menu-back');
      this.leave();
      this.shell.back();
    }
  }

  private change(r: Row, dir: -1 | 1): void {
    r.step!(dir);
    this.push.reset(dir * 5);
    this.shell.sound('menu-move');
    this.list = this.rows();
    const now = this.list[this.cursor];
    if (now) this.shell.announce(`${now.label}, ${now.value ?? Math.round((now.level ?? 0) * 10)}`);
  }

  tap(id: string | null, fx: number): boolean {
    if (id === 'close') {
      this.press('back');
      return true;
    }
    if (id?.startsWith('row:')) {
      const i = this.list.findIndex((r) => `row:${r.id}` === id);
      if (i < 0) return true;
      const r = this.list[i]!;
      this.cursor = i;
      if (r.set && fx > 0.5) this.slide(r, fx);
      else if (r.step) {
        // Everything from the middle of the value to the left of it goes back.
        const middle = 1 - (16 + textWidth(BIG, r.value ?? '') / 2) / this.rowW;
        this.change(r, fx > 0.3 && fx < middle ? -1 : 1);
      } else r.ok?.();
      return true;
    }
    return id !== null;
  }

  grab(id: string | null, fx: number): boolean {
    this.pushed = 0;
    const i = this.list.findIndex((r) => `row:${r.id}` === id);
    const r = this.list[i];
    if (!r?.set || fx <= 0.5) return false;
    this.cursor = i;
    this.slide(r, fx);
    return true;
  }

  scrollBy(dy: number): void {
    const last = this.list.length - this.fit;
    if (last <= 0) return;
    this.pushed += dy;
    const rows = Math.trunc(this.pushed / this.rowH);
    this.pushed -= rows * this.rowH;
    this.scroll = clamp(this.scroll - rows, 0, last);
    this.cursor = clamp(this.cursor, this.scroll, this.scroll + this.fit - 1);
  }

  drag(id: string | null, fx: number): void {
    const r = this.list[this.cursor];
    if (r?.set && id === `row:${r.id}`) this.slide(r, fx);
  }

  private slide(r: Row, fx: number): void {
    const v = clamp((fx - this.barFrom()) / 0.36, 0, 1);
    const before = r.level;
    r.set!(v);
    this.list = this.rows();
    if (this.list[this.cursor]?.level !== before) this.shell.sound('menu-move');
  }

  private barFrom(): number {
    return 0.64 - 7 / this.rowW;
  }

  draw(ui: Ui, dt: number): void {
    this.age += dt;
    this.list = this.rows();
    const { length } = this.list;
    const n = Math.max(length, this.least);
    const head = HEAD + this.brow;
    // Thumbs need taller rows than a mouse. They come closer together where there is little room, and only in the very lowest windows is one a swipe away.
    const most = ui.touch ? (ui.portrait ? THUMB : this.lying) : ui.portrait ? 21 : 15;
    const box = this.place(ui, head + n * most + this.foot + 6);
    this.box = box;
    const each = Math.floor((box.h - head - this.foot - 6) / Math.max(1, n));
    this.rowH = !ui.touch ? clamp(each, 12, most) : each >= 19 ? Math.min(each, most) : 21;
    this.rowW = box.w - 8;
    let fit = Math.max(1, Math.floor((box.h - head - this.foot - 6) / this.rowH));
    if (this.cursor < this.scroll) this.scroll = this.cursor;
    if (this.cursor >= this.scroll + fit) this.scroll = this.cursor - fit + 1;
    this.scroll = clamp(this.scroll, 0, Math.max(0, n - fit));
    this.fit = fit;
    if (n > length && fit === n) {
      this.rowH = Math.floor((this.rowH * n) / length);
      this.fit = fit = length;
    }

    // Fingers find everything at its final place, also while it is still rolling in.
    this.over = '';
    const hot = (id: string, x: number, y: number, w: number, h: number): boolean => {
      const on = ui.hot(id, x, y, w, h);
      if (on) this.over = id;
      return on;
    };
    hot('close', box.x + box.w - 30, box.y, 30, 27);
    // The mouse moves the cursor only when it moves itself.
    const moved = ui.mx !== this.lastMx || ui.my !== this.lastMy;
    this.lastMx = ui.mx;
    this.lastMy = ui.my;
    const last = Math.min(length, this.scroll + fit);
    for (let i = this.scroll; i < last; i++) {
      const y = box.y + head + (i - this.scroll) * this.rowH;
      if (hot(`row:${this.list[i]!.id}`, box.x + 4, y, box.w - 8, this.rowH) && moved && i !== this.cursor) {
        this.cursor = i;
        // A finger is heard when it lets go.
        if (!ui.touch) this.shell.sound('menu-move');
      }
    }
    this.paint(ui, rollIn(ui, box, this.age), dt);
  }

  /** Everything that is to be seen, wherever the plate is on its way in or out. */
  protected paint(ui: Ui, at: Box, dt: number): void {
    const { fit, over } = this;
    const n = this.list.length;
    const head = HEAD + this.brow;
    const last = Math.min(n, this.scroll + fit);
    ui.plate(at.x, at.y, at.w, at.h);
    ui.type(this.title, at.x + 9, at.y + 11, C.paper);
    if (over === 'close') press(ui, at.x + at.w - 20, at.y + 7, 13, 13);
    ui.type('×', at.x + at.w - 16, at.y + 10, over === 'close' ? C.paper : DIM);
    const spot = this.cursor - this.scroll;
    if (ui.still) {
      this.bar.reset(spot);
      this.push.reset(0);
    }
    const by = at.y + head + clamp(this.bar.step(spot, dt), 0, fit - 1) * this.rowH;
    this.push.step(0, dt);
    if (n) {
      ui.rect(at.x + 4, by, at.w - 8, this.rowH - 1, 0x26335c);
      ui.rect(at.x + 4, by, 2, this.rowH - 1, C.taxi);
      // The bar takes a moment to get there. Under a finger the row answers at once.
      if (ui.touch && over.startsWith('row:')) press(ui, at.x + 4, at.y + head + spot * this.rowH, at.w - 8, this.rowH - 1);
    }
    for (let i = this.scroll; i < last; i++) {
      // Rows follow the plate one after the other, like the cars of a train.
      const late = this.age - 0.05 - (i - this.scroll) * TIMING.row;
      if (late < 0 && !ui.still) continue;
      const dx = ui.still ? 0 : Math.round((1 - brake(late, TIMING.rowIn)) * 26);
      this.row(ui, this.list[i]!, at.x + 4 + dx, at.y + head + (i - this.scroll) * this.rowH, at.w - 8 - dx, this.rowH, i === this.cursor);
    }
    if (fit < n) {
      // How far down the list this is.
      const h = fit * this.rowH - 1;
      ui.rect(at.x + at.w - 3, at.y + head, 2, h, 0x26335c);
      ui.rect(at.x + at.w - 3, at.y + head + (h * this.scroll) / n, 2, (h * fit) / n, C.taxi);
    }
    const help = this.list[this.cursor]?.help;
    if (help && !this.foot) ui.fine(help, at.x + 19 + textWidth(BIG, this.title), at.y + 13, C.mint);
    else if (help) {
      const lines = ui.wrap(help, at.w - 18);
      const y = at.y + at.h - this.foot + 3 + (lines.length === 1 ? 4 : lines.length > 2 ? -4 : 0);
      lines.slice(0, 3).forEach((s, k) => ui.fine(s, at.x + 9, y + k * 7, C.mint));
    }
    this.extra(ui, at);
  }

  protected place(ui: Ui, height: number): Box {
    return sidePlate(ui, this.width, height, undefined, this.tall, this.from);
  }

  /** Room for a screen's own flourishes. */
  protected extra(_ui: Ui, _box: Box): void {}

  protected row(ui: Ui, r: Row, x: number, y: number, w: number, h: number, on: boolean): void {
    const my = y + Math.floor((h - 7) / 2);
    let lx = x + 7;
    if (r.icon) {
      ui.stamp(r.icon, lx + 5, my + 3);
      lx += 16;
    }
    ui.type(r.label, lx, my, on ? 0xffffff : C.paper);
    if (r.fresh) lamp(ui, lx + textWidth(BIG, r.label) + 6, my + 3);
    const right = x + w - 7;
    if (r.level !== undefined) {
      const bw = Math.round(w * 0.36);
      const bx = right - bw;
      ui.bar(bx, my + 1, bw, 5, r.level, on ? C.taxi : 0x9aa6c8);
      ui.rect(bx + bw * r.level - 2, my - 1, 4, 9, INK);
      ui.rect(bx + bw * r.level - 1, my, 2, 7, C.paper);
      return;
    }
    if (r.on !== undefined) return toggle(ui, right, my, r.on, r.value!, on);
    if (r.among) return either(ui, right, my, r.among, r.value!, on);
    if (r.value !== undefined) {
      const arrows = r.step !== undefined;
      const col = on && r.valueColor === DIM ? 0x9aa6c8 : (r.valueColor ?? (on ? C.taxi : 0xc6cde4));
      const vx = (arrows ? right - 9 : right) + (on ? Math.round(this.push.value) : 0);
      const vw = textWidth(BIG, r.value);
      ui.type(r.value, vx, my, col, 2);
      if (r.chips) r.chips.forEach((c, i) => ui.rect(vx - vw - 8 - (r.chips!.length - i) * 5, my + 1, 5, 5, c));
      const extras = (r.chips ? r.chips.length * 5 + 12 : 0) + (r.locked ? 12 : 0);
      if (r.locked) ui.stamp('icon-lock', vx - vw - (r.chips ? 32 : 9), my + 3, 0.8);
      if (arrows) {
        ui.type('→', right - 4, my, on ? C.taxi : QUIET);
        ui.type('←', (arrows ? right - 9 : right) - vw - extras - 9, my, on ? C.taxi : QUIET);
      }
    }
  }
}

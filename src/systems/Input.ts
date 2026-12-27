import type { RideInput } from '../physics/BicyclePhysics.ts';
import type { Hands } from '../rideout/RideOut.ts';
import { clamp } from '../utils/Math.ts';
import { REACH, Thumb } from './Thumb.ts';

/** One-off presses, for menus and for the ride's own shortcuts. */
export type Press = 'ok' | 'back' | 'up' | 'down' | 'left' | 'right' | 'restart' | 'mute' | 'fullscreen' | 'pause' | 'tune';

export interface TouchZone {
  id: 'boost' | 'back' | 'forward' | 'pause';
  /** Window fractions. */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface InputEvents {
  press(p: Press, source: 'key' | 'pad'): void;
  /** Something was picked at a point, in window fractions: by the mouse on its way down, in menus by a finger on its way up. */
  tap(x: number, y: number, touch: boolean): void;
  /** Mouse moved, for highlighting. A finger that leaves points nowhere. */
  hover(x: number, y: number): void;
  drag(x: number, y: number): void;
  /** A finger came down on a menu. True when it took hold of something that follows it, such as a slider. */
  grab(x: number, y: number): boolean;
  /** A finger or the wheel pushes a list up or down, in window heights. */
  scroll(dy: number): void;
  /** A quick sideways swipe: -1 turns back, 1 goes on. */
  flick(dir: -1 | 1): void;
  /** Any input at all: the browser now allows sound. */
  wake(): void;
  /** The window lost focus. */
  away(): void;
}

const DIVE = new Set(['Space', 'ArrowDown', 'KeyS', 'Enter', 'NumpadEnter']);
const BACK = new Set(['ArrowLeft', 'KeyA']);
const FORWARD = new Set(['ArrowRight', 'KeyD']);
const BOOST = new Set(['ShiftLeft', 'ShiftRight', 'ArrowUp', 'KeyW', 'KeyX']);
/** In a ride-out one hand steers, and the keys mean something else. */
const SWING = new Set(['Space', 'Enter', 'NumpadEnter']);
const PULL = new Set(['ArrowDown', 'KeyS']);
const PUSH = new Set(['ArrowUp', 'KeyW', 'ShiftLeft', 'ShiftRight']);
const TAKEN = new Set([...DIVE, ...BACK, ...FORWARD, ...BOOST, 'Escape', 'KeyP', 'KeyR', 'KeyM', 'KeyF', 'KeyT', 'Backspace', 'Tab']);

const PRESSES: Record<string, Press> = {
  Space: 'ok', Enter: 'ok', NumpadEnter: 'ok', Escape: 'back', Backspace: 'back', KeyP: 'pause', KeyR: 'restart', KeyM: 'mute', KeyF: 'fullscreen',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', KeyT: 'tune',
};

/** Metres of street a mouse crosses on its way over the whole window. Half of that is as much as there is. */
const WHOLE = 28;
/** And a thumb at least so many on its way over the whole glass, however narrow the phone: from kerb to kerb. */
const STREET = 12.6;

/** Pixels at the edges of the glass where the ball of a hand may touch it. */
const RIM = 14;

/** Pixels a finger may wander and still mean the spot where it came down. */
const STEADY = 10;
/** From lifting a finger to setting it down again no longer than this, in ms, and no further apart, in pixels: the same thumb at the same work. */
const NONSTOP = 900;
const THUMB = 40;

interface Motor {
  playEffect?(kind: 'dual-rumble', how: { duration: number; strongMagnitude: number; weakMagnitude: number }): Promise<unknown>;
}

/** The motors of all gamepads that have one. */
export const shakers = (): Motor[] => {
  try {
    return [...(navigator.getGamepads?.() ?? [])].flatMap((p) => {
      const motor = (p as { vibrationActuator?: Motor | null } | null)?.vibrationActuator;
      return motor?.playEffect ? [motor] : [];
    });
  } catch {
    return [];
  }
};

/** Buttons of a standard gamepad. */
const PAD = { south: 0, east: 1, west: 2, l1: 4, r1: 5, l2: 6, r2: 7, select: 8, start: 9, up: 12, down: 13, left: 14, right: 15 } as const;

/** Steps a press counts for at least, however quickly it is let go. Between two pictures a tap can come and go, and with fewer steps he would not hop. */
const LEAST = 3;

/**
 * Keyboard, mouse, touch and gamepad boiled down to one held button, a lean and a boost. The whole game
 * can be played with a single finger or the space bar; the rest is seasoning.
 */
export class Input {
  readonly ride: RideInput = { dive: false, lean: 0, boost: false };
  /** The last thing the player used was a finger. Changes the prompts and shows the touch buttons. */
  touch: boolean;
  /** Live touch buttons, set by the screen that is showing. */
  zones: readonly TouchZone[] = [];
  /** Buttons being held, so they can be drawn pressed. */
  readonly held = new Set<TouchZone['id']>();
  /** Set while menus are open: holding the screen does nothing then. */
  menus = true;
  /** Set during a ride-out: the glass is there to steer. */
  street = false;
  readonly thumb = new Thumb();
  /** The finger that came down last on a menu goes on doing what it did in the ride: it taps in the same place, and has never stopped. */
  pumping = false;
  /** That finger: where it tapped last, as shares of the picture, and when it was lifted, in ms. */
  private readonly beat = { id: -1, x: 0, y: 0, at: -Infinity };

  /** For how many more steps each press counts, held or not, and which way the last one leaned. */
  private readonly quick = { dive: 0, lean: 0, boost: 0, way: 0 };
  private readonly given: RideInput = { dive: false, lean: 0, boost: false };
  private readonly keys = new Set<string>();
  private readonly pointers = new Map<number, TouchZone['id'] | 'dive'>();
  /** The finger on a menu. It picks when it is lifted, so that a swipe can move the list, and because only then do browsers allow sound and full screen. */
  private finger: { id: number; x: number; y: number; px: number; py: number; last: number; does: 'pick' | 'drag' | 'swipe' } | null = null;
  private readonly events: InputEvents;
  private readonly el: HTMLElement;
  private padDown: boolean[] = [];
  private padDive = false;
  private padLean = 0;
  private padBoost = false;
  /** The second button of a mouse. */
  private second = false;
  /** The hands are on a gamepad, not on the keys or the glass. */
  private padHeld = false;
  private padPull = false;
  /** The stick of a ride-out, finer than on the hills. */
  private padTurn = 0;
  /** Metres from the middle of the street a mouse pointed at last. */
  private pointed = NaN;

  constructor(el: HTMLElement, events: InputEvents) {
    this.el = el;
    this.events = events;
    this.touch = matchMedia('(pointer: coarse)').matches;
    addEventListener('keydown', this.onKeyDown);
    addEventListener('keyup', this.onKeyUp);
    addEventListener('blur', () => this.letGo(true));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.letGo(true);
    });
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointermove', this.onMove);
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(n, this.onUp);
    // A touch that has already begun to scroll the page cannot be stopped anymore, and trying it is an error.
    const stop = (e: Event): void => { if (e.cancelable) e.preventDefault(); };
    for (const n of ['contextmenu', 'selectstart', 'dragstart', 'gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(n, stop, { passive: false });
    for (const n of ['touchstart', 'touchmove', 'touchend', 'wheel']) el.addEventListener(n, stop, { passive: false });
    el.addEventListener('touchend', () => events.wake());
    el.addEventListener('wheel', (e) => events.scroll(-e.deltaY / Math.max(1, el.clientHeight)), { passive: true });
  }

  /** Drops everything that is held. */
  letGo(away = false): void {
    this.keys.clear();
    this.pointers.clear();
    this.finger = null;
    this.held.clear();
    this.thumb.drop();
    this.second = false;
    this.combine();
    this.quick.dive = this.quick.lean = this.quick.boost = 0;
    if (away) this.events.away();
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    this.padHeld = false;
    if (e.metaKey || e.ctrlKey || e.altKey || !TAKEN.has(e.code)) return;
    const el = e.target as HTMLElement | null;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA')) return;
    if (e.code === 'Tab') return;
    e.preventDefault();
    if (e.repeat) {
      // Holding an arrow keeps stepping through menus.
      const p = PRESSES[e.code];
      if (this.menus && (p === 'up' || p === 'down' || p === 'left' || p === 'right')) this.events.press(p, 'key');
      // Whoever still holds the key that chose RESUME means to dive.
      if (!this.menus && !this.keys.has(e.code)) {
        this.keys.add(e.code);
        this.combine();
      }
      return;
    }
    this.touch = false;
    this.events.wake();
    this.keys.add(e.code);
    this.combine();
    if (this.steers) {
      if (SWING.has(e.code)) this.thumb.taps++;
      if (PUSH.has(e.code)) this.thumb.pushes++;
    }
    const p = PRESSES[e.code];
    if (p) this.events.press(p, 'key');
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    this.combine();
  };

  private at(e: PointerEvent): [number, number] {
    const r = this.el.getBoundingClientRect();
    return [(e.clientX - r.left) / Math.max(1, r.width), (e.clientY - r.top) / Math.max(1, r.height)];
  }

  /** At the very edge of the glass lies the hand that holds the phone. From there one may steer, but not strike. */
  private rim(x: number, y: number): boolean {
    return Math.min(x, 1 - x) * this.el.clientWidth < RIM || Math.min(y, 1 - y) * this.el.clientHeight < RIM;
  }

  private zoneAt(x: number, y: number): TouchZone | null {
    for (const z of this.zones) if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) return z;
    return null;
  }

  /** The ride-out is on, and no menu lies over it. */
  private get steers(): boolean {
    return this.street && !this.menus;
  }

  /** What the hands have done since this was last asked, for the next step of a ride-out. `most`: metres he can go to the side in that step. */
  deal(h: Hands, most: number): void {
    const { thumb } = this;
    const left = this.any(BACK);
    h.slide = thumb.take(most);
    h.turn = left !== this.any(FORWARD) ? (left ? -1 : 1) : this.padTurn;
    h.wheel = thumb.wheel || this.any(PULL) || this.padPull;
    h.swing = thumb.taps > 0;
    h.since = thumb.since / 1000;
    h.boost = thumb.pushes > 0;
    thumb.taps = thumb.pushes = thumb.since = 0;
  }

  /** While one button of a mouse is down, a browser reports the other one as a movement. */
  private mouse(e: PointerEvent): void {
    const second = e.pointerType === 'mouse' && (e.buttons & 2) !== 0;
    if (second === this.second) return;
    this.second = second;
    if (second && this.steers) this.thumb.pushes++;
    this.combine();
  }

  private readonly onDown = (e: PointerEvent): void => {
    this.padHeld = false;
    this.mouse(e);
    if (e.button > 0) return;
    e.preventDefault();
    this.el.focus({ preventScroll: true });
    this.touch = e.pointerType !== 'mouse';
    this.events.wake();
    const [x, y] = this.at(e);
    const { beat, el } = this;
    this.pumping = this.menus && e.timeStamp - beat.at < NONSTOP && Math.hypot((x - beat.x) * el.clientWidth, (y - beat.y) * el.clientHeight) < THUMB;
    if (!this.menus || this.pumping) Object.assign(beat, { id: e.pointerId, x, y, at: e.timeStamp });
    else beat.id = -1;
    const z = this.zoneAt(x, y);
    if (z?.id === 'pause') {
      this.events.press('pause', 'key');
      return;
    }
    try {
      this.el.setPointerCapture(e.pointerId);
    } catch {
      // A pointer that is already gone; nothing to capture.
    }
    if (this.touch && this.menus && !z) {
      // One finger at a time.
      this.finger ??= { id: e.pointerId, x, y, px: e.clientX, py: e.clientY, last: y, does: this.events.grab(x, y) ? 'drag' : 'pick' };
      return;
    }
    if (this.steers) {
      this.thumb.down(e.pointerId, e.clientX, e.clientY, e.timeStamp, !this.touch, !this.rim(x, y));
      this.events.tap(x, y, this.touch);
      return;
    }
    this.take(e.pointerId, x, y);
    if (!z) this.events.tap(x, y, this.touch);
  };

  private readonly onMove = (e: PointerEvent): void => {
    this.mouse(e);
    const [x, y] = this.at(e);
    if (this.steers) return this.steer(e, x, y);
    const f = this.finger;
    if (f?.id === e.pointerId) {
      if (f.does === 'pick' && Math.hypot(e.clientX - f.px, e.clientY - f.py) > STEADY) {
        f.does = 'swipe';
        this.events.hover(-1, -1);
      }
      if (f.does === 'drag') this.events.drag(x, y);
      else if (f.does === 'swipe') this.events.scroll(y - f.last);
      f.last = y;
    } else if (this.pointers.has(e.pointerId)) {
      this.slide(e.pointerId, x, y);
      this.events.drag(x, y);
    } else if (e.pointerType === 'mouse') this.events.hover(x, y);
    else if (!this.menus && e.buttons > 0) this.take(e.pointerId, x, y);
  };

  /** A finger lies on something in a menu and has not moved away. */
  get pressing(): boolean {
    return this.finger?.does === 'pick';
  }

  /** Every point the glass has felt since the last picture, not only the latest one. */
  private steer(e: PointerEvent, x: number, y: number): void {
    const { thumb } = this;
    const wide = this.el.clientWidth;
    thumb.reach = Math.max(REACH, STREET / wide);
    if (e.pointerType === 'mouse') {
      // Whether it holds anything or not. What lies beyond the kerbs does not count, so it never runs out of window on one side.
      const at = clamp((x - 0.5) * wide * Math.min(thumb.reach, WHOLE / wide), -WHOLE / 4, WHOLE / 4);
      if (!Number.isNaN(this.pointed)) thumb.glide(at - this.pointed);
      this.pointed = at;
      this.events.hover(x, y);
      if (e.buttons === 0) return;
    } else if (e.buttons > 0 && !thumb.has(e.pointerId)) {
      // It has been lying there all along while a menu closed, and is no tap.
      thumb.down(e.pointerId, e.clientX, e.clientY, e.timeStamp, false, false);
    }
    const all = e.getCoalescedEvents?.() ?? [];
    if (all.length) for (const o of all) thumb.move(e.pointerId, o.clientX, o.clientY, o.timeStamp);
    else thumb.move(e.pointerId, e.clientX, e.clientY, e.timeStamp);
  }

  /** A finger that holds something during the ride, or has been lying there all along while a menu closed. */
  private take(id: number, x: number, y: number): void {
    const z = this.zoneAt(x, y);
    if (z?.id === 'pause') return;
    this.pointers.set(id, z ? z.id : 'dive');
    if (z) this.held.add(z.id);
    this.combine();
  }

  /** A thumb that slides from one wheel button onto the other changes wheels. */
  private slide(id: number, x: number, y: number): void {
    const was = this.pointers.get(id);
    if (was !== 'back' && was !== 'forward') return;
    const now = this.zoneAt(x, y)?.id;
    if (now === was || (now !== 'back' && now !== 'forward')) return;
    this.pointers.set(id, now);
    this.release(was);
    this.held.add(now);
    this.combine();
  }

  /** Nobody holds that button any more, unless another finger does. */
  private release(what: TouchZone['id'] | 'dive'): void {
    if (what !== 'dive' && ![...this.pointers.values()].includes(what)) this.held.delete(what);
  }

  private readonly onUp = (e: PointerEvent): void => {
    this.mouse(e);
    if (e.type === 'pointerup') this.events.wake();
    if (e.pointerId === this.beat.id) this.beat.at = e.timeStamp;
    // The last bit of its way may only come with the lift.
    if (e.type === 'pointerup' && e.pointerType !== 'mouse') this.thumb.move(e.pointerId, e.clientX, e.clientY, e.timeStamp);
    this.thumb.up(e.pointerId, e.timeStamp, e.type === 'pointerup');
    const f = this.finger;
    if (f?.id === e.pointerId) {
      this.finger = null;
      const dx = e.clientX - f.px;
      if (e.type === 'pointerup' && f.does === 'pick') this.events.tap(f.x, f.y, true);
      else if (e.type === 'pointerup' && f.does === 'swipe' && Math.abs(dx) > 44 && Math.abs(dx) > 1.6 * Math.abs(e.clientY - f.py)) this.events.flick(dx < 0 ? 1 : -1);
      this.events.hover(-1, -1);
      return;
    }
    const what = this.pointers.get(e.pointerId);
    if (!what) return;
    this.pointers.delete(e.pointerId);
    this.release(what);
    this.combine();
  };

  private any(set: ReadonlySet<string>): boolean {
    for (const k of this.keys) if (set.has(k)) return true;
    return false;
  }

  private combine(): void {
    const { ride, quick } = this;
    const { dive: dived, lean: leaned, boost: boosted } = ride;
    let dive = false;
    for (const v of this.pointers.values()) if (v === 'dive') dive = true;
    const back = this.any(BACK) || this.held.has('back');
    const forward = this.any(FORWARD) || this.held.has('forward');
    ride.dive = dive || this.any(DIVE) || this.padDive;
    ride.lean = back === forward ? this.padLean : back ? -1 : 1;
    ride.boost = this.any(BOOST) || this.held.has('boost') || this.padBoost || this.second;
    if (ride.dive && !dived) quick.dive = LEAST;
    if (ride.boost && !boosted) quick.boost = LEAST;
    if (ride.lean !== 0 && ride.lean * leaned <= 0) [quick.lean, quick.way] = [LEAST, ride.lean];
  }

  /** What the next step of the ride gets: whatever is held, and a press that is over already for as long as it takes to count. */
  next(): RideInput {
    const { ride, quick, given } = this;
    given.dive = ride.dive || quick.dive > 0;
    given.lean = ride.lean || (quick.lean > 0 ? quick.way : 0);
    given.boost = ride.boost || quick.boost > 0;
    quick.dive--;
    quick.lean--;
    quick.boost--;
    return given;
  }

  /** The prompts should show the buttons of a gamepad. */
  get pad(): boolean {
    return this.padHeld;
  }

  /** Gamepads have no events; ask once a frame. */
  poll(): void {
    let pads: readonly (Gamepad | null)[] = [];
    try {
      pads = navigator.getGamepads?.() ?? [];
    } catch {
      // Some hosts forbid gamepads. The keyboard still works.
    }
    let pad: Gamepad | null = null;
    for (const p of pads) if (p && p.connected && p.mapping === 'standard') pad = p;
    if (!pad) {
      // Unplugged with a button down: nobody is holding it any more.
      if (this.padDive || this.padBoost || this.padLean || this.padPull || this.padTurn) {
        this.padDive = this.padBoost = this.padPull = false;
        this.padLean = this.padTurn = 0;
        this.combine();
      }
      this.padDown.length = 0;
      return;
    }
    const down = (i: number): boolean => pad.buttons[i]?.pressed === true;
    const once = (i: number): boolean => down(i) && !this.padDown[i];
    const pressed: [number, Press][] = [
      [PAD.south, 'ok'], [PAD.east, 'back'], [PAD.start, 'pause'], [PAD.select, 'restart'], [PAD.up, 'up'], [PAD.down, 'down'], [PAD.left, 'left'], [PAD.right, 'right'],
    ];
    const events: Press[] = [];
    // In a ride-out the button that goes back pulls on the bars.
    for (const [i, p] of pressed) if (once(i) && !(this.steers && i === PAD.east)) events.push(p);
    if (this.steers) {
      if (once(PAD.south)) this.thumb.taps++;
      if (once(PAD.west)) this.thumb.pushes++;
    }
    this.padDown = pad.buttons.map((b) => b.pressed);
    // In eighths: a thumb never holds a stick quite still, and every change is written down for the replay.
    const axis = Math.round((pad.axes[0] ?? 0) * 8) / 8;
    this.padDive = down(PAD.south) || down(PAD.down) || down(PAD.r2);
    this.padLean = down(PAD.left) || down(PAD.l1) ? -1 : down(PAD.right) || down(PAD.r1) ? 1 : Math.abs(axis) > 0.35 ? axis : 0;
    this.padBoost = down(PAD.west) || down(PAD.l2);
    this.padPull = down(PAD.east) || down(PAD.l2);
    const raw = pad.axes[0] ?? 0;
    this.padTurn = Math.abs(this.padLean) === 1 ? this.padLean : Math.sign(raw) * clamp((Math.abs(raw) - 0.12) / 0.8, 0, 1) ** 1.3;
    this.combine();
    if (events.length || this.padDive || this.padBoost) {
      this.padHeld = true;
      this.events.wake();
    }
    for (const p of events) this.events.press(p, 'pad');
  }

  /** Shakes the gamepad, if that is what Sammy is being ridden with. */
  rumble(ms: number, force: number): void {
    if (!this.padHeld) return;
    for (const m of shakers()) void m.playEffect!('dual-rumble', { duration: ms, strongMagnitude: force, weakMagnitude: Math.min(1, force * 1.5) }).catch(() => {});
  }
}

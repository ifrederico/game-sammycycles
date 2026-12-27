import { clamp, clamp01 } from '../utils/Math.ts';

/** Metres Sammy moves for every CSS pixel the thumb slides: one lane is a short, comfortable way for a thumb. */
export const REACH = 1 / 28;

/**
 * A tap is short: at most so many milliseconds, and so many pixels, as a hurried thumb rolls a little. It is clear that it is one if it was as good as `still` to the side,
 * or if it is over within `quick` milliseconds and has gone up or down at least `askew` times as far as to the side.
 */
const TAP = { ms: 250, px: 10, still: 3.5, quick: 185, askew: 0.65 } as const;
/**
 * All others look just like a very short slide, and whatever steers him must not strike. No rule tells the two apart by one touch alone, but what this thumb has done
 * before does: its taps roll at most `more` pixels further to the side than they have rolled lately, and each of them forgets a little of that.
 */
const ROLL = { more: 2, fades: 0.97 } as const;
/** And after so many slides as short as this without a clear tap in between it is steering that way, and only a clear tap counts. */
const SLIDE = { ms: 250, px: 30, many: 5 } as const;
/** A glass that loses a thumb for a moment finds it again within so many milliseconds and pixels. That is no new touch, and nobody taps that quickly. */
const LOST = { ms: 40, px: 20 } as const;
/** The bars have a little play: so many pixels to either side a thumb trembles while it means to hold still. */
const PLAY = 1;
/** Pixels down that are a pull on the bars, and pixels up again that let go of them. */
const PULL = 24;
const EASE = 16;
/** A push: so many pixels up within so many milliseconds. Out of a pull it has to be quicker, as going back up only lets go. */
const PUSH = { px: 26, ms: 170, back: 34, quick: 90 } as const;
/** A thumb that slides sideways swings in an arc. So much of the way is forgiven, up and down. */
const ARC = 0.55;
/** Wherever a thumb rests is where it starts from: slower than so many pixels per millisecond, its way down or up is forgotten in so many milliseconds. */
const REST = { pace: 0.065, down: 300, up: 700 } as const;
/** Movements that are remembered for a push. */
const PAST = 32;

class Finger {
  id = -1;
  mouse = false;
  /** Where and when it came down, and where and when it was last. */
  x0 = 0;
  y0 = 0;
  t0 = 0;
  x = 0;
  y = 0;
  t = 0;
  /** Where it holds the bars: it drags that point along behind it. */
  grip = 0;
  /** Pixels it has steered so far. It does so from the first one on, but a tap means nothing by it and gives them back. */
  lent = 0;
  /** It has pulled or pushed, or came down where or when nobody taps: it is no tap any more. */
  spent = false;
  /** When another finger that has steered was lifted beside it. */
  alone = Infinity;
  /** In the middle of a push: the rest of the way up is not another one. */
  pushing = false;
  /** It has just let go of the bars by going back up. */
  eased = false;
  /** Pixels down so far that might become a pull; negative after a way up, as the way back means nothing. While pulling, pixels back up. */
  pull = 0;
  /** Pixels it has been away from where it came down, at most: in any direction, and to the side. */
  far = 0;
  side = 0;
}

/**
 * What one thumb means on the glass during a ride-out. Sliding steers, from the first pixel on, as far as the thumb goes and from wherever it came down;
 * a short tap swings, as it is lifted; pulling down and holding goes up on the back wheel; a quick push up boosts. Another finger may tap or steer while the first
 * one is down. Works in CSS pixels and milliseconds and knows nothing about browsers.
 */
export class Thumb {
  /** Pulling on the bars right now. */
  wheel = false;
  /** Taps and pushes that nobody has asked for yet. */
  taps = 0;
  pushes = 0;
  /** Milliseconds the thumb was down for the last tap: he has made up his mind that much sooner than anybody could know. */
  since = 0;
  /** Metres for every pixel on this glass. */
  reach = REACH;
  /** Pixels slid that nobody has asked for yet, and metres a mouse has gone. */
  private slid = 0;
  private owed = 0;
  private readonly hand: readonly Finger[] = Array.from({ length: 5 }, () => new Finger());
  /** The one that pulls and pushes. */
  private lead: Finger | null = null;
  /** When and where the last finger was lifted that was no tap. */
  private left = -Infinity;
  private leftAt = 0;
  /**
   * The habits of this thumb, which it keeps from ride to ride: how many pixels its taps have rolled lately, and its short slides since the last clear tap.
   * Of a thumb nobody knows yet the first such slide already says that it steers that way.
   */
  private rolls: number = TAP.still;
  private slides: number = SLIDE.many - 1;
  /** The last movements of that one, round and round: pixels to the side and up, and when. */
  private readonly px = new Float64Array(PAST);
  private readonly py = new Float64Array(PAST);
  private readonly pt = new Float64Array(PAST).fill(-Infinity);
  private n = 0;

  private finger(id: number): Finger | null {
    for (const f of this.hand) if (f.id === id) return f;
    return null;
  }

  /** Whether this finger is down already. */
  has(id: number): boolean {
    return this.finger(id) !== null;
  }

  /** `mouse`: it steers without being held, so that its button can only mean one thing. `taps`: whether it may be a tap at all. */
  down(id: number, x: number, y: number, t: number, mouse = false, taps = true): void {
    const f = this.finger(-1);
    if (!f || this.has(id)) return;
    f.id = id;
    f.x0 = f.x = f.grip = x;
    f.y0 = f.y = y;
    f.t0 = f.t = t;
    f.pushing = f.eased = false;
    f.pull = f.far = f.side = f.lent = 0;
    f.alone = Infinity;
    f.mouse = mouse;
    f.spent = mouse || !taps || (t - this.left < LOST.ms && Math.abs(x - this.leftAt) < LOST.px);
    if (mouse) this.taps++;
    if (this.lead) return;
    this.lead = f;
    this.pt.fill(-Infinity);
  }

  move(id: number, x: number, y: number, t: number): void {
    const f = this.finger(id);
    if (!f) return;
    const dx = x - f.x;
    const dy = y - f.y;
    const dt = Math.max(0, t - f.t);
    f.x = x;
    f.y = y;
    f.t = t;
    f.far = Math.max(f.far, Math.hypot(x - f.x0, y - f.y0));
    f.side = Math.max(f.side, Math.abs(x - f.x0));
    if (f === this.lead) {
      this.pulls(f, dx, dy, dt);
      this.pushed(f, dx, dy, t);
    }
    if (f.mouse) return;
    const grip = clamp(f.grip, x - PLAY, x + PLAY);
    const way = this.aside(grip - f.grip, dy);
    f.grip = grip;
    f.lent += way;
    this.slid += way;
  }

  /** What a movement is worth for steering: a thumb that pulls down or pushes up never does it quite straight, and does not mean that. */
  private aside(dx: number, dy: number): number {
    return dx * (dy === 0 ? 1 : clamp01(Math.abs(dx) / (Math.abs(dy) * 0.6)));
  }

  private pulls(f: Finger, dx: number, dy: number, dt: number): void {
    const arc = Math.abs(dx) * ARC;
    const rests = Math.abs(dy) <= REST.pace * dt ? Math.exp(-dt / (f.pull > 0 ? REST.down : REST.up)) : 1;
    if (this.wheel) {
      f.pull = Math.max(0, f.pull * rests - dy - (dy < 0 ? arc : 0));
      if (f.pull <= EASE) return;
      this.wheel = false;
      f.eased = true;
      f.pull = -EASE;
      return;
    }
    if (dy >= 0) f.eased = false;
    f.pull = f.pull * rests + dy;
    if (f.pull > 0) f.pull = Math.max(0, f.pull - arc);
    if (f.pull < PULL) return;
    this.wheel = f.spent = true;
    f.pull = 0;
  }

  /** Only a way up that is quick, and more up than sideways, is a push. */
  private pushed(f: Finger, dx: number, dy: number, t: number): void {
    const { px, py, pt } = this;
    const i = this.n++ % PAST;
    px[i] = Math.abs(dx);
    py[i] = -dy;
    pt[i] = t;
    let up = 0;
    let across = 0;
    let quick = 0;
    for (let k = 0; k < PAST; k++) {
      const age = t - pt[k]!;
      if (age > PUSH.ms) continue;
      up += py[k]!;
      across += px[k]!;
      if (age <= PUSH.quick) quick += py[k]!;
    }
    if (up < 5) f.pushing = false;
    if (f.pushing || up < across * 1.3 || (this.wheel || f.eased ? quick < PUSH.back : up < PUSH.px)) return;
    this.pushes++;
    this.wheel = false;
    f.pushing = f.spent = true;
    // The way back down belongs to the push.
    f.pull = Math.min(f.pull, -up);
  }

  /** Whether it was a tap, now that it is over. */
  private tapped(f: Finger, t: number): boolean {
    const ms = t - f.t0;
    if (f.spent || ms > TAP.ms || f.far > TAP.px) return false;
    const quick = ms <= TAP.quick;
    // Whoever is still there after the other thumb has gone has taken over from it.
    if (!quick && t > f.alone) return false;
    const clear = f.side <= TAP.still || (quick && Math.abs(f.y - f.y0) >= TAP.askew * Math.abs(f.x - f.x0));
    if (!clear && (!quick || this.slides >= SLIDE.many || f.side > this.rolls + ROLL.more)) return false;
    if (clear) this.slides = 0;
    this.rolls = Math.max(f.far, this.rolls * ROLL.fades);
    return true;
  }

  /** `lifted`: by whoever it belongs to. Otherwise the phone has taken it away, and that is no tap. */
  up(id: number, t: number, lifted = true): void {
    const f = this.finger(id);
    if (!f) return;
    f.id = -1;
    if (lifted && this.tapped(f, t)) {
      this.taps++;
      this.since = t - f.t0;
      this.slid -= f.lent;
    } else {
      this.left = t;
      this.leftAt = f.x;
      if (!f.spent && t - f.t0 <= SLIDE.ms && f.side <= SLIDE.px) this.slides++;
      for (const o of this.hand) if (o.id !== -1) o.alone = t;
    }
    if (f !== this.lead) return;
    this.wheel = false;
    this.lead = null;
    // Whichever finger is still there takes over.
    for (const o of this.hand) if (o.id !== -1) this.lead = o;
    if (this.lead) this.lead.pull = 0;
    this.pt.fill(-Infinity);
  }

  /** Metres it has slid since this was last asked. A mouse is quicker than any bicycle: of its way no more than `most`, the rest comes later. */
  take(most = Infinity): number {
    const { slid } = this;
    const way = clamp(this.owed, -most, most);
    this.slid = 0;
    this.owed -= way;
    return slid * this.reach + way;
  }

  /** A mouse that moves without holding anything, in metres. It points at a place, and nothing of the way there is lost, however quick it was. */
  glide(metres: number): void {
    this.owed += metres;
  }

  drop(): void {
    for (const f of this.hand) f.id = -1;
    this.lead = null;
    this.wheel = false;
    this.left = -Infinity;
    this.taps = this.pushes = this.since = this.slid = this.owed = 0;
  }
}

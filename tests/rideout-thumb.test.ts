import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { idle } from '../src/rideout/RideOut.ts';
import { Input } from '../src/systems/Input.ts';
import { REACH, Thumb } from '../src/systems/Thumb.ts';
import { Rng } from '../src/utils/Random.ts';

/** Milliseconds between two reports of an ordinary phone. */
const RATE = 1000 / 60;

interface Way {
  /** Pixels to the right and down, and how long it takes. */
  dx: number;
  dy: number;
  ms: number;
  /** Pixels the thumb swings up or down half way. */
  arc?: number;
}

/** A finger of flesh and blood: it speeds up and brakes, trembles, and is reported in whole pixels. */
class Hand {
  readonly thumb = new Thumb();
  t = 1000;
  x: number;
  y: number;
  private readonly rng: Rng;
  private readonly id: number;

  constructor(seed: number, id = 1, x = 200, y = 500) {
    this.rng = new Rng(seed);
    this.id = id;
    this.x = x;
    this.y = y;
  }

  private tremble(): number {
    return (this.rng.next() - 0.5) * 1.6;
  }

  down(): this {
    this.thumb.down(this.id, Math.round(this.x), Math.round(this.y), this.t);
    return this;
  }

  go(w: Way): this {
    const { x, y } = this;
    const n = Math.max(1, Math.round(w.ms / RATE));
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      const s = u * u * (3 - 2 * u);
      this.t += RATE;
      this.x = x + w.dx * s;
      this.y = y + w.dy * s + (w.arc ?? 0) * Math.sin(Math.PI * s);
      this.thumb.move(this.id, Math.round(this.x + this.tremble()), Math.round(this.y + this.tremble()), this.t);
    }
    return this;
  }

  hold(ms: number): this {
    return this.go({ dx: 0, dy: 0, ms });
  }

  up(): this {
    this.thumb.up(this.id, (this.t += 4));
    return this;
  }
}

const many = (n: number, one: (rng: Rng, seed: number) => boolean): number => {
  let good = 0;
  for (let i = 1; i <= n; i++) if (one(new Rng(i * 77), i)) good++;
  return good / n;
};

describe('one thumb on the glass', () => {
  it('takes a tap for a tap, though a thumb of flesh and blood never holds quite still', () => {
    let slid = 0;
    const right = many(1000, (r, seed) => {
      const h = new Hand(seed);
      const [way, to] = [r.range(0, 6), r.range(0, 2 * Math.PI)];
      h.down().go({ dx: way * Math.cos(to), dy: way * Math.sin(to), ms: r.range(50, 150) });
      // Not before it is lifted: until then nobody can know.
      if (h.thumb.taps > 0) return false;
      h.up();
      // Whatever it has steered meanwhile it gives back.
      if (h.thumb.taps === 1) slid = Math.max(slid, Math.abs(h.thumb.take()));
      return h.thumb.taps === 1 && h.thumb.pushes === 0 && !h.thumb.wheel;
    });
    expect(right).toBeGreaterThan(0.97);
    expect(slid).toBeLessThan(0.001);
  });

  it('never strikes with what has moved him to the side, however short it was', () => {
    const quiet = many(1000, (r, seed) => {
      const h = new Hand(seed);
      // Further than any tap rolls, or just as far but at the pace of a hand that steers.
      const far = r.next() < 0.5;
      const dx = (far ? r.range(7, 15) : r.range(5, 15)) * (r.next() < 0.5 ? -1 : 1);
      h.down().go({ dx, dy: r.range(-0.3, 0.3) * dx, ms: far ? r.range(80, 250) : r.range(165, 250) }).up();
      return h.thumb.taps === 0;
    });
    expect(quiet).toBe(1);
  });

  it('does not strike for somebody who steers in small steps and lifts the thumb after each of them', () => {
    const r = new Rng(3);
    const h = new Hand(3);
    const steps = 3000;
    let strikes = 0;
    for (let i = 0; i < steps; i++) {
      const dx = r.range(4, 15) * (r.next() < 0.5 ? -1 : 1);
      h.x = r.range(180, 230);
      h.t += r.range(150, 1200);
      h.down().go({ dx, dy: r.range(-0.3, 0.3) * dx, ms: r.range(80, 250) }).up();
      strikes += h.thumb.taps;
      h.thumb.taps = 0;
    }
    // Four pixels to the side are as much as a tap may roll, so a very few of the smallest ones cannot be told from it.
    expect(strikes / steps).toBeLessThan(0.005);
    // And whoever means it still strikes, a moment later.
    h.t += 300;
    h.down().go({ dx: 2, dy: 3, ms: 90 }).up();
    expect(h.thumb.taps).toBe(1);
  });

  it('never takes a short, quick slide for a tap, and hardly ever misses a tap of a hurried thumb that rolls, however often the glass reports', () => {
    for (const hz of [60, 120]) {
      for (const whole of [false, true]) {
        const r = new Rng(hz + (whole ? 1 : 0));
        const felt = (v: number): number => (whole ? Math.round(v) : v);
        let t = 0;
        /** One touch that goes so far in so many milliseconds. Returns whether he strikes. */
        const touch = (thumb: Thumb, dx: number, dy: number, ms: number): boolean => {
          const [x, y] = [r.range(150, 230), r.range(480, 560)];
          t += r.range(100, 500);
          thumb.down(1, felt(x), felt(y), t);
          for (let e = r.range(0, 1000 / hz); e < ms + 1000 / hz; e += 1000 / hz) {
            const u = Math.min(1, e / ms);
            thumb.move(1, felt(x + dx * u * u * (3 - 2 * u) + r.range(-0.6, 0.6)), felt(y + dy * u * u * (3 - 2 * u) + r.range(-0.6, 0.6)), t + Math.min(e, ms));
          }
          thumb.up(1, (t += ms));
          const strikes = thumb.taps > 0;
          thumb.taps = 0;
          return strikes;
        };
        const name = `${hz} reports a second${whole ? ', whole pixels' : ''}`;
        const slides = new Thumb();
        let blows = 0;
        for (let i = 0; i < 5000; i++) {
          const dx = r.range(6, 26) * (r.next() < 0.5 ? -1 : 1);
          if (touch(slides, dx, dx * r.range(-0.3, 0.3), r.range(50, 160))) blows++;
        }
        expect(blows, name).toBe(0);
        // The habits of a thumb are soon known, and until then most of its taps count as well.
        const taps = new Thumb();
        let missed = 0;
        for (let i = 0; i < 5000; i++) {
          const [far, to] = [r.range(3, 9), r.range(0, 2 * Math.PI)];
          if (!touch(taps, far * Math.cos(to), far * Math.sin(to), r.range(60, 180))) missed++;
        }
        expect(missed / 5000, name).toBeLessThan(0.01);
      }
    }
  });

  it('lets a tap roll as far as the taps of this thumb do, until it steers in short slides again', () => {
    const thumb = new Thumb();
    let t = 0;
    const touch = (dx: number, dy: number): number => {
      thumb.down(1, 200, 500, (t += 600));
      thumb.move(1, 200 + dx, 500 + dy, t + 60);
      thumb.up(1, (t += 110));
      const { taps } = thumb;
      thumb.taps = 0;
      return taps;
    };
    // Eight pixels to the side are a slide, until its taps have gone that far in a way that only a tap does.
    expect(touch(8, 1)).toBe(0);
    expect(touch(2, 8)).toBe(1);
    expect(touch(8, 1)).toBe(1);
    // A menu does not change a thumb, and neither does a long way to the side.
    thumb.drop();
    for (let i = 0; i < 8; i++) expect(touch(60, 0)).toBe(0);
    expect(touch(8, 1)).toBe(1);
    for (let i = 0; i < 5; i++) expect(touch(i % 2 ? 16 : -16, 1)).toBe(0);
    expect(touch(8, 1)).toBe(0);
    // Whoever holds still is always understood.
    expect(touch(1, 1)).toBe(1);
    expect(touch(8, 1)).toBe(1);
  });

  it('steers exactly as far as the thumb slides, wherever it came down', () => {
    let worst = 0;
    const right = many(400, (r, seed) => {
      // From the very edge of the glass, too.
      const h = new Hand(seed, 1, r.next() < 0.5 ? 2 : 388);
      const dx = r.range(18, 170) * (r.next() < 0.5 ? -1 : 1);
      h.down().go({ dx, dy: r.range(-0.2, 0.2) * Math.abs(dx), ms: r.range(90, 450), arc: r.range(-0.12, 0.12) * Math.abs(dx) }).hold(120).up();
      worst = Math.max(worst, Math.abs(h.thumb.take() - dx * REACH));
      return h.thumb.taps === 0 && h.thumb.pushes === 0;
    });
    expect(right).toBeGreaterThan(0.99);
    expect(worst).toBeLessThan(0.28);
  });

  it('does not go up on one wheel while somebody only steers', () => {
    const right = many(300, (r, seed) => {
      const h = new Hand(seed).down();
      let up = false;
      for (let i = 0; i < 14; i++) {
        const dx = r.range(15, 130) * (i % 2 ? -1 : 1);
        h.go({ dx, dy: r.range(-0.14, 0.14) * Math.abs(dx), ms: r.range(110, 420), arc: r.range(-0.1, 0.1) * Math.abs(dx) }).hold(r.range(0, 500));
        up ||= h.thumb.wheel;
      }
      return !up && h.thumb.pushes === 0;
    });
    expect(right).toBeGreaterThan(0.97);
  });

  it('pulls: up while the thumb is held down, steering meanwhile, and down when it is lifted', () => {
    let aside = 0;
    const right = many(400, (r, seed) => {
      const h = new Hand(seed);
      const dy = r.range(42, 130);
      h.down().hold(r.range(0, 400)).go({ dx: r.range(-0.25, 0.25) * dy, dy, ms: r.range(80, 320) });
      const at = h.thumb.wheel;
      aside = Math.max(aside, Math.abs(h.thumb.take()));
      h.go({ dx: r.range(-60, 60), dy: 0, ms: 240 }).hold(400);
      const still = h.thumb.wheel;
      h.up();
      return at && still && !h.thumb.wheel && h.thumb.taps === 0 && h.thumb.pushes === 0;
    });
    expect(right).toBeGreaterThan(0.98);
    expect(aside).toBeLessThan(0.8);
  });

  it('pushes once for every push, and the way back down is no pull', () => {
    const right = many(400, (r, seed) => {
      const h = new Hand(seed).down().hold(r.range(0, 500));
      const dy = r.range(38, 110);
      h.go({ dx: r.range(-0.25, 0.25) * dy, dy: -dy, ms: r.range(60, 150) });
      const once = h.thumb.pushes === 1;
      h.hold(r.range(0, 150)).go({ dx: r.range(-6, 6), dy: dy * r.range(0.6, 1), ms: r.range(150, 380) });
      const quiet = !h.thumb.wheel;
      h.up();
      return once && quiet && h.thumb.pushes === 1 && h.thumb.taps === 0;
    });
    expect(right).toBeGreaterThan(0.97);
  });

  it('swings with a second finger that taps, as it is lifted again, while the first goes on steering', () => {
    const thumb = new Thumb();
    thumb.down(1, 100, 500, 0);
    for (let i = 1; i <= 10; i++) thumb.move(1, 100 + i * 4, 500, i * 16);
    thumb.down(2, 300, 480, 170);
    expect(thumb.taps).toBe(0);
    for (let i = 11; i <= 20; i++) thumb.move(1, 100 + i * 4, 500, i * 16);
    thumb.up(2, 290);
    expect(thumb.taps).toBe(1);
    // All of it but the pixel of play in the bars.
    expect(thumb.take()).toBeCloseTo(79 * REACH, 5);
  });

  it('does not swing with a second finger that stays, that slides or that takes over', () => {
    const steering = (): Thumb => {
      const thumb = new Thumb();
      thumb.down(1, 100, 500, 0);
      for (let i = 1; i <= 10; i++) thumb.move(1, 100 + i * 4, 500, i * 16);
      thumb.take();
      thumb.down(2, 300, 480, 170);
      return thumb;
    };
    const stays = steering();
    stays.up(2, 170 + 400);
    expect(stays.taps).toBe(0);
    // It steers as well, then.
    const slides = steering();
    for (let i = 1; i <= 6; i++) slides.move(2, 300 - i * 2, 480, 170 + i * 16);
    slides.up(2, 280);
    expect(slides.taps).toBe(0);
    expect(slides.take()).toBeCloseTo(-11 * REACH, 5);
    // The first one goes a moment after the second one has come, however still that one lies.
    for (const [gone, lifted] of [[10, 190], [60, 200], [119, 190]] as const) {
      const change = steering();
      change.up(1, 170 + gone);
      change.up(2, 170 + lifted);
      expect(change.taps, `after ${gone} ms`).toBe(0);
    }
  });

  it('does not take it for a tap when the glass has lost a thumb for a moment, or when the phone takes it away', () => {
    const thumb = new Thumb();
    thumb.down(1, 200, 500, 0);
    for (let i = 1; i <= 20; i++) thumb.move(1, 200 + i * 3, 500, i * 16);
    thumb.up(1, 330);
    thumb.down(2, 261, 501, 350);
    thumb.up(2, 450);
    expect(thumb.taps).toBe(0);
    thumb.down(3, 200, 500, 2000);
    thumb.up(3, 2090, false);
    expect(thumb.taps).toBe(0);
    thumb.down(4, 200, 500, 3000);
    thumb.up(4, 3090);
    expect(thumb.taps).toBe(1);
  });

  it('lets the other finger take over when the first one is lifted, without a jump', () => {
    const thumb = new Thumb();
    thumb.down(1, 100, 500, 0);
    for (let i = 1; i <= 10; i++) thumb.move(1, 100 + i * 4, 500, i * 16);
    thumb.take();
    thumb.down(2, 300, 480, 170);
    thumb.up(1, 200);
    expect(thumb.take()).toBe(0);
    thumb.move(2, 321, 480, 220);
    expect(thumb.take()).toBeCloseTo(20 * REACH, 5);
  });
});

describe('fingers on the glass of a phone', () => {
  const heard = new Map<string, (e: unknown) => void>();
  const listen = (name: string, does: (e: unknown) => void): void => void heard.set(name, does);
  const [WIDE, HIGH] = [390, 700];
  beforeAll(() => {
    vi.stubGlobal('addEventListener', listen);
    vi.stubGlobal('document', { addEventListener: listen, hidden: false });
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
  });
  afterAll(() => vi.unstubAllGlobals());

  const phone = (): Input => {
    heard.clear();
    const el = { clientWidth: WIDE, clientHeight: HIGH, addEventListener: listen, focus: () => {}, setPointerCapture: () => {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: WIDE, height: HIGH }) };
    const input = new Input(el as unknown as HTMLElement, { tap: () => {}, hover: () => {}, wake: () => {} } as never);
    input.menus = false;
    input.street = true;
    return input;
  };
  const touch = (type: string, id: number, clientX: number, clientY: number, timeStamp: number): void =>
    heard.get(type)!({ type, pointerId: id, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX, clientY, timeStamp, preventDefault: () => {} });
  /** Whether he strikes in the next step. */
  const swings = (input: Input): boolean => {
    const h = idle();
    input.deal(h, 1);
    return h.swing;
  };

  it('strikes once, in the first step after a tap was lifted', () => {
    const input = phone();
    touch('pointerdown', 1, 200, 500, 0);
    expect(swings(input)).toBe(false);
    touch('pointerup', 1, 201, 502, 90);
    expect(swings(input)).toBe(true);
    expect(swings(input)).toBe(false);
  });

  it('does not strike when the ball of the hand touches the edge, alone or beside a thumb that steers', () => {
    for (const steers of [false, true]) {
      for (const [x, y] of [[3, 420], [WIDE - 4, 600], [200, HIGH - 5]] as const) {
        const input = phone();
        if (steers) touch('pointerdown', 1, 150, 500, 0);
        touch('pointerdown', 2, x, y, 200);
        touch('pointerup', 2, x, y, 290);
        expect(swings(input), `${x}, ${y}`).toBe(false);
        // From there one may still steer.
        touch('pointerdown', 3, x, y, 900);
        touch('pointermove', 3, x + (x > 195 ? -29 : 29), y, 960);
        const h = idle();
        input.deal(h, 1);
        expect(Math.abs(h.slide)).toBeCloseTo(28 * REACH, 5);
      }
    }
  });

  it('counts the last bit of the way, which may only come with the lift', () => {
    const input = phone();
    touch('pointerdown', 1, 200, 500, 0);
    touch('pointerup', 1, 212, 500, 110);
    const h = idle();
    input.deal(h, 1);
    expect(h.swing).toBe(false);
    expect(h.slide).toBeCloseTo(11 * REACH, 5);
  });

  it('does not strike with a finger that has been lying there while a menu closed, or that the phone has taken away', () => {
    const input = phone();
    touch('pointermove', 1, 200, 500, 0);
    touch('pointerup', 1, 200, 500, 90);
    expect(swings(input)).toBe(false);
    touch('pointerdown', 2, 200, 500, 1000);
    touch('pointercancel', 2, 0, 0, 1080);
    expect(swings(input)).toBe(false);
  });

  it('feels every point of the way, also those that an iPhone sends along with the next picture', () => {
    const send = (points: [number, number][], up: [number, number]): boolean => {
      const input = phone();
      touch('pointerdown', 1, 200, 500, 0);
      const all = points.map(([clientX, timeStamp]) => ({ clientX, clientY: 500, timeStamp }));
      const last = all.at(-1)!;
      heard.get('pointermove')!({ type: 'pointermove', pointerId: 1, pointerType: 'touch', button: -1, buttons: 1, ...last, preventDefault: () => {}, getCoalescedEvents: () => all });
      touch('pointerup', 1, up[0], 500, up[1]);
      return swings(input);
    };
    expect(send([[201, 8], [202, 16], [201, 25]], [201, 90])).toBe(true);
    // To the side and back again within one picture.
    expect(send([[207, 8], [214, 16], [203, 25]], [201, 90])).toBe(false);
  });
});

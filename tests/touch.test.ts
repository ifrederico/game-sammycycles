import { describe, expect, it } from 'vitest';
import { Effects, type Stagehands } from '../src/game/Effects.ts';
import type { Landing } from '../src/physics/BicyclePhysics.ts';
import { CameraRig, LEAVES, type CameraSubject } from '../src/rendering/Camera.ts';
import { Rings, type Loop, type Ring } from '../src/rendering/Rings.ts';
import { Session } from '../src/game/Session.ts';
import type { Ui } from '../src/ui/Ui.ts';
import { WordStack } from '../src/ui/WordStack.ts';
import { createPose } from '../src/physics/BicyclePhysics.ts';
import { PushLight } from '../src/rendering/PushLight.ts';
import type { Renderer } from '../src/rendering/Renderer.ts';
import { WheelLight } from '../src/rendering/WheelLight.ts';
import { ARRIVALS } from '../src/world/Neighborhoods.ts';
import { Phone } from './phone.ts';

const FRAME = 1 / 60;

describe('a word of praise', () => {
  /** Somebody who knows the game, three seconds into a ride, with nothing up there. */
  const rolling = () => {
    const phone = new Phone();
    phone.store.data.rides = 20;
    phone.store.data.told.ride = true;
    phone.begin(5);
    for (let i = 0; i < 180; i++) phone.picture();
    const words = (): string[] => phone.picture().filter((p) => p.text).map((p) => p.what);
    return { hud: phone.hud, words, wait: (n: number) => { for (let i = 0; i < n; i++) phone.picture(); } };
  };

  it('is never swallowed by news, which waits and comes back after it', () => {
    const { hud, words, wait } = rolling();
    hud.say('LONG HAUL', 'icon-trophy');
    wait(30);
    expect(words()).toContain('LONG HAUL');
    hud.shout('NICE!', 1, false, 0.95, 1);
    const during = words();
    expect(during).toContain('NICE!');
    expect(during).not.toContain('LONG HAUL');
    wait(90);
    const after = words();
    expect(after).not.toContain('NICE!');
    expect(after).toContain('LONG HAUL');
  });

  it('goes before the name of a place, which then hangs there in peace: a word comes after it, or never if that is too late', () => {
    /** The line of the arrival stands only on the sign. The name is written beside the course as well. */
    const sign = ARRIVALS[3]!;
    for (const [after, late] of [[30, false], [110, true]] as const) {
      const { hud, words, wait } = rolling();
      hud.shout('BACKFLIP!', 1, false, 1.2, 3);
      hud.arrive(3, 0);
      wait(40);
      expect(words()).toContain('BACKFLIP!');
      expect(words()).not.toContain(sign);
      let n = 0;
      while (!words().includes(sign) && n < 200) n++;
      expect(n).toBeLessThan(60);
      wait(after);
      hud.shout('NICE!', 1, false, 0.95, 1);
      let heard = 0;
      let there = 0;
      for (let i = 0; i < 180; i++) {
        const now = words();
        if (now.includes(sign)) there++;
        if (now.includes('NICE!')) heard++;
        expect(now.includes(sign) && now.includes('NICE!')).toBe(false);
      }
      // It stays for as long as it would have without the word.
      expect((there + after) / 60).toBeGreaterThan(1.8);
      expect(heard > 50, `after ${after}`).toBe(late);
    }
  });

  it('leaves the one line of the very first ride alone until he has flown', () => {
    const phone = new Phone();
    phone.begin(5);
    const { hud } = phone;
    expect(phone.session.setup.first).toBe(true);
    for (let i = 0; i < 20; i++) phone.picture();
    hud.shout('NICE!', 1, false, 0.95, 1);
    expect(phone.picture().map((p) => p.what)).not.toContain('NICE!');
  });

  it('sinks away in three small steps, for the pips are above it, without a flicker', () => {
    const lines: { y: number; alpha: number }[] = [];
    const ui = { w: 227, h: 407, touch: true, portrait: true, still: false, inset: { l: 0, t: 0, r: 0, b: 0 }, say: (_s: string, _x: number, y: number, _c: number, _a: number, _k: number, alpha = 1) => lines.push({ y, alpha }) };
    const s = new WordStack();
    s.shout('NICE!', 1, false, 0.95, 1);
    let pictures = 0;
    while (s.up && pictures++ < 200) s.draw(ui as unknown as Ui, FRAME);
    // One line in every picture from the first to the last: it is never away in between.
    expect(lines.length).toBeGreaterThan(54);
    for (let i = 1; i < lines.length; i++) {
      expect(lines[i]!.y).toBeGreaterThanOrEqual(lines[i - 1]!.y);
      expect(lines[i]!.alpha).toBeLessThanOrEqual(lines[i - 1]!.alpha);
    }
    expect(new Set(lines.map((l) => l.y)).size).toBe(4);
  });
});

/** What is seen of a landing: rings on the road, loops of light and paper. */
const seen = (l: Partial<Landing>, hills: number): { rings: number; heads: number; paper: number; pride: string } => {
  const out = { rings: 0, heads: 0, paper: 0, pride: '' };
  const mute = (): never => new Proxy(() => {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : mute()), apply: () => mute() }) as never;
  const session = new Session();
  session.start({ mode: 'endless', seed: 3, stage: 0, stay: false, intro: false, auto: false, best: 0 } as never);
  session.bike.vx = 30;
  const effects = new Effects({
    session, hud: mute(), audio: mute(), world: mute(), camera: { zoom: 2, dip: () => {}, shake: () => {} },
    animator: new Proxy({}, { get: (_t, k) => (k === 'celebrate' ? (_s: number, pride: string) => { out.pride = pride; } : mute()) }),
    particles: { family: () => [], emit: (n: number, o: { flutter?: number }) => { if (o.flutter) out.paper += n; }, rings: { open: (_r: Ring) => out.rings++, close: (o: Loop) => { out.heads = o.heads; }, follow: () => {} } },
    live: () => true, buzz: () => {}, calm: () => false,
  } as unknown as Stagehands);
  effects.reset();
  effects.onLand({ quality: 'perfect', impact: 1, airtime: 1.2, flips: 0, x: session.bike.cx, y: session.bike.cy, ...l } as Landing, 1, false, hills);
  return out;
};

describe('the bigger the deed, the bigger the answer', () => {
  it('a hop is left alone, every hill gets its ring, and no two deeds look the same', () => {
    expect(seen({ airtime: 0.4 }, 0)).toEqual({ rings: 0, heads: 0, paper: 0, pride: '' });
    const [one, two, three] = [seen({}, 1), seen({}, 2), seen({}, 3)];
    expect([one.rings, two.rings, three.rings]).toEqual([1, 2, 3]);
    const [flip, double] = [seen({ flips: 1 }, 0), seen({ flips: 2 }, 0)];
    // What he did is drawn by his wheels while he does it, and not once more afterwards.
    expect([flip.heads, double.heads]).toEqual([0, 0]);
    // Paper is for the big ones only.
    expect(flip.paper).toBe(0);
    expect(double.paper).toBeGreaterThan(20);
    expect(new Set([one, two, three, flip, double].map((d) => d.pride)).size).toBe(5);
  });

  it('and nothing of it flies across him: sparks, stars and paper are behind his back', () => {
    const across: string[] = [];
    const mute = (): never => new Proxy(() => {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : mute()), apply: () => mute() }) as never;
    let all = 0;
    for (const quality of ['perfect', 'poor', 'fall'] as const) {
      const session = new Session();
      session.start({ mode: 'endless', seed: 3, stage: 0, stay: false, intro: false, auto: false, best: 0 } as never);
      session.bike.vx = 30;
      const effects = new Effects({
        session, hud: mute(), audio: mute(), world: mute(), camera: mute(), animator: mute(), leap: mute(), pose: createPose(),
        particles: {
          family: (name: string) => name, rings: mute(),
          emit: (_n: number, o: { frames?: string; flutter?: number; shrink?: boolean; road?: boolean; front?: boolean }) => {
            // Dust and what comes off a tyre stay on the road below him.
            if (o.road || (o.frames && o.frames !== 'spark')) return;
            all++;
            if (o.front !== false) across.push(`${quality}: ${JSON.stringify(o)}`);
          },
        },
        stop: () => {}, live: () => true, buzz: () => {}, calm: () => false,
      } as unknown as Stagehands);
      effects.reset();
      if (quality === 'fall') effects.onCrash('flip');
      else effects.onLand({ quality, impact: 12, airtime: 1.2, flips: quality === 'perfect' ? 2 : 0, x: session.bike.cx, y: session.bike.cy } as Landing, 1, false, 0);
    }
    expect(all).toBeGreaterThan(4);
    expect(across).toEqual([]);
  });

  it('a landing that was only just alright, or worse, is no reason to be proud', () => {
    for (const quality of ['ok', 'poor'] as const) {
      expect(seen({ quality, impact: 14 }, 0)).toEqual({ rings: 0, heads: 0, paper: 0, pride: '' });
      expect(seen({ quality, impact: 14 }, 2)).toEqual({ rings: 0, heads: 0, paper: 0, pride: '' });
    }
  });

  it('is over a moment later, however many there are', () => {
    const rings = new Rings();
    const slots = (rings as unknown as { all: { life: number }[] }).all;
    for (let i = 0; i < 40; i++) rings.open({ x: 0, vx: 20, size: 40, thick: 2, life: 0.5, wait: 0.15, color: 1 });
    expect(slots.length).toBeLessThan(16);
    for (let t = 0; t < 0.7; t += FRAME) rings.update(FRAME);
    expect(slots.every((r) => r.life <= 0)).toBe(true);
  });
});

/** Somebody who rides along on the flat. */
const rider = (more: Partial<CameraSubject> = {}): CameraSubject => ({ x: 0, y: 1.2, vy: 0, speed: 30, ground: 0, ahead: 0, low: 0, average: 0, boosting: false, reach: 0, diving: false, wide: 0, hole: 0, edge: 0, rush: 0, ...more });
const rig = (tall: number): CameraRig => {
  const c = new CameraRig();
  Object.assign(c, tall ? { viewW: 252, viewH: 545, tall, anchorY: 0.72 } : { viewW: 480, viewH: 270, tall, anchorY: 0.66, floor: 4.4 });
  const s = rider();
  c.snap(s);
  for (let i = 0; i < 240; i++) { s.x += s.speed * FRAME; c.update(s, FRAME); }
  return c;
};

describe('one wheel', () => {
  it('is paid out in light: nothing for a short one, the wheel he sets down from 15 metres on, both and some specks from 40', () => {
    const paid = (metres: number): { heads: number; specks: number } => {
      const out = { heads: 0, specks: 0 };
      const quiet = (): void => {};
      const e = new Effects({
        session: { bike: { cx: 0, cy: 2, angle: 0, vx: 20, vy: 0 } }, hud: { shout: quiet, flashBoost: quiet }, audio: { play: quiet }, animator: { smile: quiet }, camera: { zoom: 1 },
        particles: { emit: (n: number) => { out.specks += n; }, rings: { close: () => out.heads++ } }, live: () => true,
      } as unknown as Stagehands);
      e.onOneWheel(metres, true, 10);
      return out;
    };
    expect(paid(12)).toEqual({ heads: 0, specks: 0 });
    expect(paid(20)).toEqual({ heads: 1, specks: 0 });
    expect(paid(60).heads).toBe(2);
    expect(paid(60).specks).toBeGreaterThan(3);
  });
});

describe('the camera', () => {
  it.each([1, 0])('goes in to him after a fall and is back when he rides on, without a jump, however often he falls (upright: %i)', (tall) => {
    const c = rig(tall);
    const s = rider({ x: 120, speed: 12 });
    c.snap(s);
    let was = c.zoom;
    let nearest = 9;
    let fastest = 0;
    let turns = 0;
    for (let fall = 0; fall < 4; fall++) {
      for (let t = 0; t < 1.6; t += FRAME) {
        // As the game does it: he rides on after 1.15 seconds, and by then it is back.
        c.close = t < 1.15 - LEAVES;
        s.speed = c.close ? 4 : 14;
        s.x += s.speed * FRAME;
        c.update(s, FRAME);
        const step = Math.log(c.zoom / was);
        fastest = Math.max(fastest, Math.abs(step));
        nearest = Math.min(nearest, c.zoom);
        was = c.zoom;
        if (t > 1.15) turns += c.zoom > 0.98 ? 1 : 0;
      }
    }
    expect(nearest).toBeLessThan(0.8);
    expect(nearest).toBeGreaterThan(0.68);
    // Three pictures out of a hundred per picture is a hand that turns a lens, not a cut.
    expect(fastest).toBeLessThan(0.035);
    // Every picture from then on, in all four falls.
    expect(turns).toBeGreaterThan(4 * 26);
  });

  it('lets him climb into the sky of an upright phone on a long flight, but leaves a hop and a wide picture as they were', () => {
    /** Share of the picture that he rises by on a jump that goes so many metres up. */
    const climbs = (tall: number, up: number): number => {
      const c = rig(tall);
      const s = rider({ x: 120 });
      c.snap(s);
      for (let i = 0; i < 60; i++) { s.x += 0.5; c.update(s, FRAME); }
      const from = c.above(s);
      const vy = Math.sqrt(2 * 20 * up);
      let best = 0;
      for (let t = 0; t < (2 * vy) / 20; t += FRAME) {
        Object.assign(s, { y: 1.2 + vy * t - 10 * t * t, vy: vy - 20 * t, x: s.x + 0.5 });
        c.update(s, FRAME);
        best = Math.max(best, c.above(s) - from);
      }
      return best * (tall ? 545 : 270);
    };
    expect(climbs(1, 6)).toBeGreaterThan(climbs(1, 1) * 3);
    // More than he rises himself: the camera goes down a little while he goes up.
    expect(climbs(1, 6)).toBeGreaterThan(climbs(0, 6));
  });
});

/** A layer that only writes down which squares are painted into it. */
const canvas = (): { r: Renderer; squares: { x: number; y: number; w: number; h: number }[] } => {
  const squares: { x: number; y: number; w: number; h: number }[] = [];
  const batch = { pen: () => batch, ink: () => batch, glow: () => batch, rect: (x: number, y: number, w: number, h: number) => void squares.push({ x, y, w, h }) };
  const layer = { ix: 0, X: (x: number) => x, Y: (y: number) => 1000 - y };
  return { r: { batch, layers: { street: layer } } as unknown as Renderer, squares };
};

describe('the light of the wheels', () => {
  /** What is painted in each picture of a jump with so many turns, six metres over the road or closer. */
  const film = (turns: number, high = 6): ReturnType<typeof canvas>['squares'][] => {
    const light = new WheelLight();
    const pose = createPose();
    const bike = { mode: 'air', airTurn: 0, flipped: 0, vx: 30, vy: 0, cy: high };
    const pictures = [];
    const n = Math.round((turns * Math.PI * 2) / (8 * FRAME));
    for (let i = 0; i < n + 40; i++) {
      if (i < n) bike.airTurn -= 8 * FRAME;
      Object.assign(pose, { cx: 10 + i * 0.5, cy: high, angle: bike.airTurn });
      light.update({ bike, surfaceY: () => 0 }, pose, FRAME);
      const { r, squares } = canvas();
      light.draw(r, 'street');
      pictures.push(squares);
    }
    return pictures;
  };
  const most = (f: ReturnType<typeof film>): number => Math.max(...f.map((s) => s.reduce((sum, q) => sum + q.w * q.h, 0)));

  it('is drawn by a turn while it lasts, and by nothing else', () => {
    expect(most(film(0.1))).toBe(0);
    const once = film(1);
    expect(most(once)).toBeGreaterThan(20);
    expect(once.at(-1)).toEqual([]);
  });

  it('is clearly more in the second turn than in the first', () => {
    expect(most(film(2))).toBeGreaterThan(most(film(1)) * 2.5);
  });

  it('never goes into the road', () => {
    for (const { y, h } of film(2, 1).flat()) expect(y + h).toBeLessThanOrEqual(1000);
  });
});

describe('the light of a push', () => {
  /** Pixels in each picture. */
  const film = (strength: number): number[] => {
    const light = new PushLight();
    light.start(strength, 1.5);
    return Array.from({ length: 50 }, (_, i) => {
      light.update(i * 0.6, 0, FRAME);
      const { r, squares } = canvas();
      light.draw(r, 'street');
      return squares.reduce((sum, q) => sum + q.w * q.h, 0);
    });
  };

  it('is there in the third picture, gone after half a second, and bigger for the better one', () => {
    const [half, exact] = [film(0.5), film(1)];
    expect(half[2]).toBeGreaterThan(25);
    expect(Math.max(...exact)).toBeGreaterThan(Math.max(...half) * 1.3);
    for (const f of [half, exact]) expect(f.slice(32).every((n) => n === 0)).toBe(true);
  });
});

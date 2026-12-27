import { describe, expect, it } from 'vitest';
import { GAME, POINTS } from '../src/game/GameConfig.ts';
import { Session } from '../src/game/Session.ts';
import { BicyclePhysics, type Landing } from '../src/physics/BicyclePhysics.ts';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { Autopilot } from '../src/player/Autopilot.ts';
import { CameraRig, type CameraSubject, heed, widest } from '../src/rendering/Camera.ts';
import { Scoring } from '../src/systems/Scoring.ts';
import { STAGES, TOUR } from '../src/world/Stages.ts';
import { type Feature, hillsBetween, type Track } from '../src/world/Track.ts';
import { World } from '../src/world/World.ts';
import { DIVE, NONE, build } from './helpers.ts';
import { casual, flights, good, late } from './riders.ts';

/** Three hills of the same size, close together. */
const hills = (): ReturnType<typeof build> =>
  build((r) => {
    r.flat(30);
    for (let i = 0; i < 6; i++) r.crest(6).drop(6.5, 29, 8).rise(6.5, 29, 6);
    r.flat(60);
  });

/** A long slope with a row of low hills behind it, as they stand in the city. */
const lows = (): ReturnType<typeof build> =>
  build((r) => {
    r.flat(30).crest(6).drop(8, 29, 10);
    for (let i = 0; i < 8; i++) r.rise(1.95, 27, 2.35).drop(2.45, 30, 3.6);
    r.flat(80);
  });

/** Leaves the first lip at this speed and never touches the button, or holds it from `press` seconds on. */
const leap = (speed: number, press = Infinity): { airtime: number; over: number } => {
  const world = lows();
  const bike = new BicyclePhysics();
  let out: { airtime: number; over: number } | null = null;
  bike.listener = {
    onLand: (_b, l) => {
      if (l.airtime > 0.35) out ??= { airtime: l.airtime, over: hillsBetween(world.ground, l.x - l.distance, l.x) };
    },
  };
  bike.spawn(world, 53, speed);
  for (let t = 0; t < 8 && !out; t += PHYSICS_DT) bike.step(bike.mode === 'air' && bike.airTime >= press ? DIVE : NONE, world);
  return out ?? { airtime: 0, over: 0 };
};

describe('flying over hills', () => {
  it('takes speed: slow riders come down in front of the next one, fast riders behind it', () => {
    for (const speed of [18, 24, 28]) expect(leap(speed).over, `at ${speed} m/s`).toBe(0);
    for (const speed of [30, 32, 35]) expect(leap(speed).over, `at ${speed} m/s`).toBe(1);
  });

  it('stays a jump on a bicycle: nobody is in the air for long, however fast he is', () => {
    for (const speed of [26, 30, 34, 38, 42, 46]) expect(leap(speed).airtime, `at ${speed} m/s`).toBeLessThan(1.4);
    expect(leap(52).airtime).toBeLessThan(1.6);
    // Two of these low ones take a hundred and thirty kilometres an hour, and three more than a hundred and sixty.
    for (const speed of [34, 35]) expect(leap(speed).over, `at ${speed} m/s`).toBeLessThan(2);
    for (const speed of [40, 42, 44]) expect(leap(speed).over, `at ${speed} m/s`).toBe(2);
  });

  it('is a choice: the button brings him down on this side', () => {
    for (const [speed, over] of [[32, 1], [35, 1], [40, 2]] as const) expect([leap(speed).over, leap(speed, 0.05).over], `at ${speed} m/s`).toEqual([over, 0]);
  });

  it('counts hills, not bumps', () => {
    const { ground } = hills();
    const tops: number[] = [];
    for (let x = 31; x < ground.x1 - 60; x += 0.5) if (ground.slope(x) > 0 && ground.slope(x + 0.5) <= 0) tops.push(x);
    expect(hillsBetween(ground, tops[0]! - 2, tops[1]! - 1)).toBe(0);
    expect(hillsBetween(ground, tops[0]! - 2, tops[1]! + 4)).toBe(1);
    expect(hillsBetween(ground, tops[0]! - 2, tops[3]! + 4)).toBe(3);
    const bumps = build((r) => r.arc(3, 0.3).arc(4, -0.3).arc(4, 0.3).arc(4, -0.3).arc(4, 0.3).arc(4, 0).flat(20)).ground;
    expect(hillsBetween(bumps, 0, bumps.x1 - 1)).toBe(0);
  });

  it('keeps the chain going, so nobody has to press on every hill', () => {
    const landing = { quality: 'perfect', angleError: 0, impact: 2, airtime: 1.6, distance: 10, height: 5, slope: -0.4, speedBefore: 30, speedAfter: 30, flips: 0, x: 0, y: 0 } satisfies Landing;
    const one = new Scoring();
    one.land(landing);
    const over = new Scoring();
    over.land(landing, 1);
    expect([one.streak, over.streak]).toEqual([1, 2]);
    expect(over.stats.hills).toBe(1);
    expect(over.stats.score).toBeGreaterThanOrEqual(one.stats.score + POINTS.hill);
    over.land({ ...landing, quality: 'poor' }, 1);
    expect(over.stats.hills).toBe(1);
  });

  it('happens on every ride of somebody who is good at it', () => {
    for (const seed of [3, 7920]) {
      const f = flights(good(), seed, { first: true, metres: 6000 });
      expect(f.one, `seed ${seed}`).toBeGreaterThanOrEqual(5);
      expect(f.falls).toBe(0);
    }
  });
});

const PLACES = Array.from({ length: TOUR }, (_, stage) => [STAGES[stage]!.id, stage] as const);

describe('rows of hills', () => {
  it('let a good thumb fly over one of them again and again, over two at once now and then, and over three only as a rare gift', () => {
    let [one, two, three, km] = [0, 0, 0, 0];
    const air: number[] = [];
    for (const [id, stage] of PLACES) {
      for (const seed of [1, 7920, 15839]) {
        const f = flights(good(), seed, { stage, metres: 1200 }, (l) => void (l.airtime > 0.3 && air.push(l.airtime)));
        one += f.one;
        two += f.two;
        three += f.three;
        km += f.km;
        expect(f.falls, `${id}, course ${seed}`).toBe(0);
      }
    }
    expect(one / km).toBeGreaterThan(2.5);
    // The magic of it: more than once in a minute, and always something to look forward to.
    expect(two / km).toBeGreaterThan(0.7);
    expect(two / km).toBeLessThan(2);
    expect(two).toBeLessThan(0.6 * one);
    expect(three / km).toBeLessThan(0.2);
    // He flies like somebody on a bicycle, and not like a bird.
    air.sort((a, b) => a - b);
    expect(air[Math.floor(air.length * 0.95)]).toBeLessThan(1.4);
    expect(air.at(-1)).toBeLessThan(2.1);
  });

  it('let a casual thumb fly over some of them, too, and over two when everything goes well', () => {
    let [one, two, falls, km] = [0, 0, 0, 0];
    for (const [, stage] of PLACES) {
      for (const seed of [1, 7920, 15839]) {
        const f = flights(casual(seed), seed, { stage, metres: 1200 });
        one += f.one;
        two += f.two + f.three;
        falls += f.falls;
        km += f.km;
      }
    }
    expect(one / km).toBeGreaterThan(2);
    expect(two / km).toBeGreaterThan(0.1);
    expect(two / km).toBeLessThan(0.7);
    // One fall in some kilometers: he may ride on for minutes.
    expect(falls / km).toBeLessThan(0.4);
  });

  it('give a thumb that is always late fewer of them: letting go in time is the skill', () => {
    // Far enough that everybody has the speed of his own thumb, and not that of the start.
    const over = (thumb: (seed: number) => ReturnType<typeof good>): [one: number, falls: number] => {
      const all = PLACES.flatMap(([, stage]) => [1, 7920].map((seed) => flights(thumb(seed), seed, { stage, metres: 3000 })));
      return [all.reduce((n, f) => n + f.one, 0), all.reduce((n, f) => n + f.falls, 0)];
    };
    const [slow, quick] = [over(late), over(good)];
    expect(slow[0]).toBeGreaterThan(50);
    expect(quick[0]).toBeGreaterThan(1.2 * slow[0]);
    // And they cost him something: the hill that he does not get over is a wall.
    expect([quick[1], slow[1] > 10]).toEqual([0, true]);
  });

  it('are nothing for somebody who never lets go', () => {
    for (const [id, stage] of PLACES) {
      const f = flights(() => true, 1 + stage, { stage, metres: 1500 });
      expect(f.one + f.two + f.three, id).toBe(0);
    }
  });

  it('come on a first ride, too, within its first two minutes', () => {
    const first = Array.from({ length: 12 }, (_, i) => flights(casual(i * 7919 + 1), i * 7919 + 1, { first: true, seconds: 120 }).first);
    expect(first.filter(([one]) => one < 120).length).toBeGreaterThanOrEqual(9);
  });
});

/**
 * Every crest of a course with the valley in front of it, and only where nothing but hills lies between it and the next one. A ride
 * begins with three big jumps from slope to slope; the rows of hills come behind them.
 */
const crests = (stage: number, seed: number, metres: number): { track: Track; tops: { x: number; low: number; next: number }[] } => {
  const s = new Session();
  s.start({ mode: 'endless', seed, stage, stay: true, intro: false, auto: false, best: 0 });
  for (let x = 0; x < metres; x += 40) s.gen.update(x, true);
  const { ground } = s.track;
  const turns: { x: number; y: number; up: boolean }[] = [];
  let [up, x0, y0] = [false, 0, ground.y(0)];
  for (let x = 0; x < metres; x += 0.5) {
    const y = ground.y(x);
    if (up ? y > y0 : y < y0) [x0, y0] = [x, y];
    else if (up ? y < y0 - 1.2 : y > y0 + 1.7) {
      turns.push({ x: x0, y: y0, up });
      [up, x0, y0] = [!up, x, y];
    }
  }
  const hills = new Set(['rollers', 'range', 'ripples', 'spans', 'waves', 'valley', 'camel', 'climb']);
  const plain = (a: number, b: number): boolean => s.gen.log.every((q) => q.x1 <= a || q.x0 >= b || hills.has(q.name));
  const tops = turns.flatMap((t, i) => {
    const next = turns[i + 2];
    return t.up && t.x > 250 && next && plain(turns[i - 1]!.x, next.x + 8) ? [{ x: t.x, low: turns[i - 1]!.x, next: next.x }] : [];
  });
  return { track: s.track, tops };
};

describe('every hill', () => {
  /** Through the valley at `v`, with the button held for a while and pressed again later. How many hills does that go over? */
  const from = (track: Track, low: number, v: number, hold: number, press: number): number => {
    const bike = new BicyclePhysics();
    let hills = -1;
    bike.ghost = true;
    bike.listener = {
      onLand: (_, l) => {
        if (l.airtime > 0.35 && hills < 0) hills = l.quality === 'poor' ? 0 : hillsBetween(track.ground, l.x - l.distance, l.x);
      },
      onCrash: () => (hills = 0),
    };
    bike.spawn(track, low, v);
    for (let t = 0; t < 7 && hills < 0; t += PHYSICS_DT) bike.step({ dive: t < hold || (bike.mode === 'air' && bike.airTime > press), lean: 0, boost: false }, track);
    return hills;
  };

  it('takes less speed than the dive in front of it has given', () => {
    const gains: number[] = [];
    for (const [id, stage] of PLACES) {
      const { track, tops } = crests(stage, 1 + 7919 * stage, 1200);
      for (const { x, next } of tops) for (const v of [14, 18, 22]) {
        let low = x;
        for (let q = x; q < next; q += 0.5) if (track.ground.y(q) < track.ground.y(low)) low = q;
        const bike = new BicyclePhysics();
        bike.ghost = true;
        bike.spawn(track, x, v);
        // Down with the button, up without it.
        for (let t = 0; t < 12 && bike.cx < next; t += PHYSICS_DT) bike.step({ dive: bike.cx < low, lean: 0, boost: false }, track);
        expect(bike.speed - v, `${id}, from the crest at ${x.toFixed(0)} m to the next one, at ${v} m/s`).toBeGreaterThan(v < 20 ? 0.4 : 0);
        gains.push(bike.speed - v);
      }
    }
    expect(gains.length).toBeGreaterThan(300);
    // Five km/h from one crest to the next, the low ones as well, and most of all for whoever is slow.
    expect(gains.sort((a, b) => a - b)[gains.length >> 1]).toBeGreaterThan(1.3);
  });

  it('is one of many, and some of them can be flown over at a speed that a good dive gives', () => {
    let [all, one] = [0, 0];
    for (const [, stage] of PLACES) {
      const { track, tops } = crests(stage, 1 + 7919 * stage, 1200);
      for (const { x, low } of tops) {
        let best = 0;
        for (const v of [32, 36, 28, 40]) for (const hold of [1, 0.8, 0.6, 1.2, 0]) for (const press of [Infinity, 1.3, 0.9]) if (best < 1) best = Math.max(best, from(track, low, v, (hold * (x - low)) / v, press));
        all++;
        if (best > 0) one++;
      }
    }
    expect(all).toBeGreaterThan(100);
    // The others are there to gain speed on. If every one could be cleared, nobody would come down between them.
    expect(one / all).toBeGreaterThan(0.33);
    expect(one / all).toBeLessThan(0.75);
  });

  it('gives the speed back after a mistake: from a fall he is at seventy in a moment, and at a hundred in three seconds', () => {
    const [seventy, hundred]: [number[], number[]] = [[], []];
    for (const [, stage] of PLACES) {
      const { track, tops } = crests(stage, 1 + 7919 * stage, 900);
      for (const { x } of tops) {
        const bike = new BicyclePhysics();
        const pilot = new Autopilot();
        const at = [Infinity, Infinity];
        bike.ghost = true;
        bike.spawn(track, x + 0.5, GAME.remountSpeed);
        bike.spurt = true;
        for (let t = 0; t < 12 && at[1] === Infinity; t += PHYSICS_DT) {
          bike.step({ dive: pilot.decide(bike, track, PHYSICS_DT).dive, lean: 0, boost: false }, track);
          [70, 100].forEach((kmh, i) => bike.speed > kmh / 3.6 && (at[i] = Math.min(at[i]!, t)));
        }
        seventy.push(at[0]!);
        hundred.push(at[1]!);
      }
    }
    const q = (a: number[], share: number): number => a.sort((x, y) => x - y)[Math.floor(a.length * share)]!;
    expect(seventy.length).toBeGreaterThan(60);
    expect([q(seventy, 0.5) < 1.7, q(seventy, 0.9) < 2.7]).toEqual([true, true]);
    expect([q(hundred, 0.5) < 3, q(hundred, 0.9) < 3.9]).toEqual([true, true]);
  });
});

describe('the picture on a long flight', () => {
  const subject = (reach: number): CameraSubject => ({
    x: 0, y: 6, vy: 8, speed: 28, ground: 0, ahead: 0, low: -4, average: 0, boosting: false, reach, diving: false, wide: 0, hole: 0, edge: 0, rush: 0,
  });
  const film = (reach: number, tall = 0): CameraRig => {
    const cam = new CameraRig();
    cam.tall = tall;
    cam.viewW = tall ? 250 : 480;
    cam.viewH = tall ? 540 : 270;
    const s = subject(reach);
    cam.snap(s);
    for (let i = 0; i < 240; i++) cam.update(s, 1 / 60);
    return cam;
  };
  const zoom = (reach: number, tall = 0): number => film(reach, tall).zoom;

  it('opens up until the place where he comes down is in it', () => {
    expect(zoom(44)).toBeGreaterThan(zoom(20) + 0.05);
    const cam = film(44);
    expect(cam.px / 12 + (480 * cam.zoom * (1 - cam.anchorX)) / 12).toBeGreaterThan(44);
  });

  it('never needs more than the canvas has room for', () => {
    for (const reach of [0, 30, 60, 120]) {
      expect(zoom(reach)).toBeLessThanOrEqual(widest(0));
      expect(zoom(reach, 1)).toBeLessThanOrEqual(widest(1));
    }
  });

  it('shows the place where he comes down in time, on a phone held upright, too', () => {
    /** Art pixels of a phone, 390 by 700, and how many of them make a metre. */
    const [w, h, metre] = [264, 474, 12];
    /** Seconds in the air before it can be seen, where less than a second is left from there on. */
    const early: number[] = [];
    for (const [, stage] of PLACES) {
      const s = new Session();
      s.start({ mode: 'endless', seed: 7920, stage, stay: true, intro: false, auto: false, best: 0 });
      const cam = Object.assign(new CameraRig(), { viewW: w, viewH: h, tall: 1, shakeScale: 0 });
      const at: CameraSubject = subject(0);
      const eye = new Autopilot();
      const thumb = good();
      /** How far the picture reaches, step by step since his wheels left the road. */
      let edges: number[] = [];
      s.listener = {
        onLand: (l, _streak, _raised, hills) => {
          const left = (edges.length - edges.findIndex((x) => x > l.x)) * PHYSICS_DT;
          if (hills > 0) early.push(left > 1 ? 0 : l.airtime - left);
        },
      };
      const { bike, track } = s;
      for (let i = 0; bike.cx < 1200; i++) {
        s.input.dive = thumb(s);
        s.step();
        const { hit, x } = bike.mode === 'air' ? eye.forecast(bike, track, bike.diving ? 0 : Infinity) : { hit: true, x: bike.cx };
        const ground = s.surfaceY(bike.cx, bike.cy);
        const low = Math.min(ground, World.lowest(track, bike.cx, bike.speed));
        Object.assign(at, { x: bike.cx, y: bike.cy, vy: bike.vy, speed: bike.speed, ground, low, ahead: World.ahead(track, bike.cx, bike.speed), diving: bike.diving, reach: hit ? x - bike.cx : at.reach });
        if (!i) cam.snap(at);
        cam.update(at, PHYSICS_DT);
        const wide = (w * cam.zoom) / metre;
        const left = cam.px / metre - wide * cam.anchorX;
        const top = cam.py / metre + ((h * cam.zoom) / metre) * cam.anchorY;
        if (bike.mode === 'air') edges.push(left + wide);
        else edges = [];
        expect(bike.cx - left, `place ${stage} at ${bike.cx.toFixed(0)} m`).toBeGreaterThan(1.5);
        expect(top - bike.cy, `place ${stage} at ${bike.cx.toFixed(0)} m`).toBeGreaterThan(4);
      }
    }
    expect(early.length).toBeGreaterThan(15);
    // From the moment on in which he takes off, or with a whole second to choose.
    expect(Math.max(...early)).toBeLessThan(0.1);
  });

  it('is one picture for a whole row of hills on a phone held upright: it never breathes with them, and never starts up or down in one jolt', () => {
    let [minutes, breaths, tenths, hasty, jolts] = [0, 0, 0, 0, 0];
    for (const [, stage] of PLACES) {
      const s = new Session();
      s.start({ mode: 'endless', seed: 7 + 131 * stage, stage, stay: true, intro: false, auto: false, best: 0 });
      const cam = Object.assign(new CameraRig(), { viewW: 252, viewH: 545, tall: 1, shakeScale: 0 });
      const at: CameraSubject = subject(0);
      const [thumb, eye] = [good(), new Autopilot()];
      const { bike, track } = s;
      const size: number[] = [];
      // How high the camera is, and the speed of that on the glass of a phone, in its pixels a second.
      let [high, climbs] = [0, 0];
      for (let i = 0; i < 45 / PHYSICS_DT; i++) {
        s.input.dive = thumb(s);
        s.step();
        const { hit, x } = bike.mode === 'air' ? eye.forecast(bike, track, bike.diving ? 0 : Infinity) : { hit: true, x: bike.cx };
        const ground = s.surfaceY(bike.cx, bike.cy);
        Object.assign(at, { x: bike.cx, y: bike.cy, vy: bike.vy, speed: s.speed, ground, low: Math.min(ground, World.lowest(track, bike.cx, s.speed)), ahead: World.ahead(track, bike.cx, s.speed), diving: bike.diving, reach: hit ? x - bike.cx : at.reach });
        heed(at, track.warned(bike.cx));
        if (!i) cam.snap(at);
        cam.update(at, PHYSICS_DT);
        const speed = (((cam.py - high) / PHYSICS_DT) * 390) / 252 / cam.zoom;
        if (i * PHYSICS_DT > 5 && bike.mode !== 'crash' && Math.abs(speed - climbs) > 60) jolts++;
        [high, climbs] = [cam.py, speed];
        // The first seconds belong to the start, and a hole is given the room that it needs.
        if (i * PHYSICS_DT > 5 && !at.hole) size.push(cam.zoom);
      }
      minutes += (size.length * PHYSICS_DT) / 60;
      const turns = (by: (from: number, to: number) => number, least: number): number[] => {
        const found: number[] = [];
        let [way, top] = [0, 0];
        size.forEach((z, i) => {
          const d = by(size[top]!, z);
          if (way && d * way > 0) top = i;
          else if (Math.abs(d) > least) {
            if (way) found.push(top * PHYSICS_DT);
            [way, top] = [Math.sign(d), i];
          }
        });
        return found;
      };
      breaths += turns((a, b) => b - a, 0.3).length / 2;
      tenths += turns((a, b) => b / a - 1, 0.1).length;
      hasty += turns((a, b) => b - a, 0.1).filter((t, i, all) => i && t - all[i - 1]! < 1.5).length;
    }
    expect(minutes).toBeGreaterThan(4);
    // Every hill would be thirty a minute.
    expect(breaths / minutes).toBeLessThan(2);
    expect(tenths / minutes).toBeLessThan(3);
    expect(hasty / minutes).toBeLessThan(0.5);
    // What begins or ends below him in one step, a car or a cable, must not pull the picture along.
    expect(jolts / minutes).toBeLessThan(1);
  });
});

describe('the picture at a hole', () => {
  /**
   * Comes to every hole of a ride at a steady speed, or gets a `push` 90 metres before it and loses it again at 45. Seconds in which its far bank
   * is in the picture before the edge, how fast the picture grows, and how fast he moves in it.
   */
  const approach = (w: number, h: number, steady: number, seed: number, push = 0): { far: number[]; growth: number; left: number; drift: number } => {
    const s = new Session();
    s.start({ mode: 'endless', seed, stage: 0, stay: false, intro: false, auto: false, best: 0 });
    const { track } = s;
    const cam = Object.assign(new CameraRig(), { viewW: w, viewH: h, tall: w < h ? 1 : 0, shakeScale: 0 });
    const seen = new Map<number, number>();
    const [dt, metre] = [1 / 60, 12];
    let [growth, left, drift, was, place, speed] = [0, Infinity, 0, 0, 0, steady];
    for (let x = 20; x < 6000; x += speed * dt) {
      // The session only lays the road here.
      s.gen!.update(x);
      const { ground } = track;
      const y = ground.y(x) + 1.2;
      const next: Feature | undefined = track.features.find((f) => f.kind === 'gap' && f.data !== 3 && f.x1 > x);
      speed = next && next.x0 - x < 90 && next.x0 - x > 45 ? steady + push : steady;
      const at: CameraSubject = {
        x, y, vy: ground.slope(x) * speed, speed, ground: ground.y(x), ahead: World.ahead(track, x, speed), low: Math.min(ground.y(x), World.lowest(track, x, speed)),
        average: World.average(track, x), boosting: false, reach: 0, diving: false, wide: 0, hole: 0, edge: 0, rush: 0,
      };
      heed(at, track.warned(x));
      if (!was) cam.snap(at);
      cam.update(at, dt);
      const wide = (w * cam.zoom) / metre;
      const high = (h * cam.zoom) / metre;
      const from = cam.px / metre - wide * cam.anchorX;
      const top = cam.py / metre + high * cam.anchorY;
      // Two metres of the other side are enough to know where it is.
      const bank = next && next.x1 + 2 < from + wide && next.y1 < top && next.y1 > top - high;
      if (bank && !seen.has(next.x0)) seen.set(next.x0, Math.max(0, (next.x0 - x) / speed));
      // The first second belongs to the start: nobody begins a ride at full speed.
      if (next && was && x > 20 + speed) growth = Math.max(growth, Math.abs(cam.zoom / was - 1) / dt);
      left = Math.min(left, x - from);
      if (was) drift = Math.max(drift, Math.abs(x - from - place) / dt);
      place = x - from;
      was = cam.zoom;
    }
    return { far: [...seen.values()], growth, left, drift };
  };

  it.each([[264, 474], [485, 270]])('hurries but never leaps when he is pushed or slowed down on the way there, at %i × %i', (w, h) => {
    for (const speed of [18, 26, 32]) for (const push of [6, -7]) {
      const { growth, drift } = approach(w, h, speed, 2, push);
      expect(growth, `${speed} m/s and ${push}`).toBeLessThan(0.8);
      expect(drift, `${speed} m/s and ${push}`).toBeLessThan(8);
    }
  });

  it.each([[264, 474], [264, 469], [485, 270]])('has its far bank in it more than a second before the edge, at %i × %i', (w, h) => {
    for (const speed of [14, 18, 24, 28, 32]) {
      const far: number[] = [];
      for (const seed of [1, 2, 3]) {
        const ride = approach(w, h, speed, seed);
        far.push(...ride.far);
        // No faster than the picture opens and closes on every long flight, so nobody notices it as a movement of its own, not even where
        // the next hole comes before it has closed after the last one. And he stays in it.
        expect(ride.growth, `${speed} m/s, seed ${seed}`).toBeLessThan(speed > 24 ? 0.55 : 0.45);
        expect(ride.left, `${speed} m/s, seed ${seed}`).toBeGreaterThan(3);
      }
      expect(far.length).toBeGreaterThan(15);
      expect(Math.min(...far), `${speed} m/s`).toBeGreaterThan(w < h ? 1.1 : 1);
    }
  });
});

describe('the picture at a dangerous speed', () => {
  /** Rides over the hills at a steady speed. Least seconds of road in front of him, his width and least distance from the left edge as shares of the picture, and the tremble. */
  const film = (w: number, h: number, speed: number, shake = 0): { least: number; size: number; left: number; shook: number } => {
    const s = new Session();
    s.start({ mode: 'endless', seed: 5, stage: 0, stay: true, intro: false, auto: false, best: 0 });
    const cam = Object.assign(new CameraRig(), { viewW: w, viewH: h, tall: w < h ? 1 : 0, shakeScale: shake });
    const calm = Object.assign(new CameraRig(), { viewW: w, viewH: h, tall: w < h ? 1 : 0, shakeScale: 0 });
    let [least, size, left, shook] = [Infinity, Infinity, Infinity, 0];
    for (let x = 20; x < 1500; x += speed / 60) {
      s.gen!.update(x);
      const { ground } = s.track;
      const at: CameraSubject = {
        x, y: ground.y(x) + 1.2, vy: ground.slope(x) * speed, speed, ground: ground.y(x), ahead: World.ahead(s.track, x, speed),
        low: Math.min(ground.y(x), World.lowest(s.track, x, speed)), average: World.average(s.track, x), boosting: false, reach: 0, diving: false, wide: 0, hole: 0, edge: 0, rush: 0,
      };
      if (x === 20) for (const c of [cam, calm]) c.snap(at);
      for (const c of [cam, calm]) c.update(at, 1 / 60);
      shook = Math.max(shook, Math.abs(cam.py - calm.py));
      if (x < 200) continue;
      least = Math.min(least, (cam.px / 12 + (w * cam.zoom * (1 - cam.anchorX)) / 12 - x) / speed);
      size = Math.min(size, 46 / (w * cam.zoom));
      left = Math.min(left, cam.anchorX - ((cam.px / 12 - x) * 12) / (w * cam.zoom));
    }
    return { least, size, left, shook };
  };

  it('comes closer in a wide picture while he presses down a slope, so that what he gains goes into the street, and leaves him road enough', () => {
    /** Two seconds from 105 to 140 km/h down an even slope: how much faster the street goes by afterwards, as a share of the picture, and the least seconds of road. */
    const down = (diving: boolean): { more: number; least: number; gain: number } => {
      const cam = Object.assign(new CameraRig(), { viewW: 480, viewH: 270, tall: 0, shakeScale: 0 });
      const at: CameraSubject = { x: 0, y: 1.2, vy: 0, speed: 29, ground: 0, ahead: 0, low: 0, average: 0, boosting: false, reach: 0, diving: false, wide: 0, hole: 0, edge: 0, rush: 0 };
      cam.snap(at);
      const go = (): void => {
        at.x += (at.speed * 0.95) / 60;
        at.ground += at.vy / 60;
        Object.assign(at, { y: at.ground + 1.2, ahead: at.ground, low: at.ground, average: at.ground });
        cam.update(at, 1 / 60);
      };
      for (let i = 0; i < 300; i++) go();
      const before = at.speed / cam.zoom;
      let [least, gain] = [Infinity, 0];
      for (let i = 0; i < 90; i++) {
        at.speed += 10 / 90;
        Object.assign(at, { vy: -0.3 * at.speed, diving });
        go();
        least = Math.min(least, (cam.px / 12 + (480 * cam.zoom * (1 - cam.anchorX)) / 12 - at.x) / at.speed);
        gain = Math.max(gain, cam.gain);
      }
      return { more: at.speed / cam.zoom / before, least, gain };
    };
    const [pressed, rolled] = [down(true), down(false)];
    expect(pressed.more).toBeGreaterThan(rolled.more + 0.03);
    // Over whole rides 98 % of all pictures show 0.8 seconds and more. This is the last moment of a long, even slope.
    expect(pressed.least).toBeGreaterThan(0.77);
    // And the wind knows of it.
    expect(pressed.gain).toBeGreaterThan(0.6);
  });

  it.each([[264, 474], [264, 469], [264, 572]])('opens up with his speed, and he stays somebody one can see, at %i × %i', (w, h) => {
    // Kilometres per hour, how wide he and the bicycle are on a phone of 390, and seconds of road.
    let last = Infinity;
    for (const [kmh, wide, road] of [[120, 36.5, 0.9], [140, 34.5, 0.87], [160, 31.5, 0.85], [190, 28, 0.8]] as const) {
      const { least, size, left } = film(w, h, kmh / 3.6);
      expect(least, `${kmh} km/h`).toBeGreaterThan(road);
      expect(size * 390, `${kmh} km/h`).toBeGreaterThan(wide);
      expect(size, `${kmh} km/h`).toBeLessThan(last);
      expect(left, `${kmh} km/h`).toBeGreaterThan(0.11);
      last = size;
    }
    expect(film(w, h, 58).size * 390).toBeGreaterThan(28);
  });

  it('trembles by one art pixel at the very top, and never with reduced effects', () => {
    expect(film(264, 474, 55, 1).shook).toBeGreaterThan(0.8);
    expect(film(264, 474, 55, 1).shook).toBeLessThanOrEqual(1);
    expect(film(264, 474, 46, 1).shook).toBe(0);
    expect(film(264, 474, 55, 0).shook).toBe(0);
  });
});

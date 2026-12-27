import { describe, expect, it } from 'vitest';
import { GAME, PPM } from '../src/game/GameConfig.ts';
import { Tempo } from '../src/game/Tempo.ts';
import { CameraRig, type CameraSubject } from '../src/rendering/Camera.ts';
import { MotionBlur, type Smear } from '../src/rendering/MotionBlur.ts';
import { Session } from '../src/game/Session.ts';
import { BicyclePhysics, createPose } from '../src/physics/BicyclePhysics.ts';
import { SammyAnimator } from '../src/player/Animation.ts';
import { Autopilot } from '../src/player/Autopilot.ts';
import { Leap } from '../src/player/Leap.ts';
import { Plunge } from '../src/player/Plunge.ts';
import { RideCourse } from '../src/rideout/Course.ts';
import { evening } from '../src/rideout/Evening.ts';
import { Flecks } from '../src/rideout/view/Flecks.ts';
import { Lens } from '../src/rideout/view/Lens.ts';
import { SammyArt } from '../src/player/SammyArt.ts';
import { counted, countdown } from '../src/ui/Motion.ts';
import { waterOf } from '../src/world/Track.ts';
import { NONE, course } from './helpers.ts';
import { good } from './riders.ts';

const subject = (speed: number): CameraSubject => ({
  x: 0, y: 1.2, vy: 0, speed, ground: 0, ahead: 0, low: 0, average: 0, boosting: false, reach: 0, diving: false, wide: 0, hole: 0, edge: 0, rush: 0,
});

/** Rides on level ground and returns how long the smear of the road gets, in art pixels. */
const ride = (speed: number, fps: number, pace = 1, seconds = 6): number => {
  const cam = new CameraRig();
  const s = subject(speed);
  cam.snap(s);
  for (let i = 0; i < seconds * fps; i++) {
    s.x += (speed * pace) / fps;
    cam.update(s, pace / fps);
  }
  return length(cam, pace);
};

const out: Smear = { stepX: 0, stepY: 0, reach: 0 };
const length = (cam: CameraRig, pace = 1, parallax = 1, road = true): number => {
  const blur = new MotionBlur();
  blur.open(cam, pace, 1);
  return blur.smear(parallax, out, road) ? out.reach * 2 * Math.max(Math.abs(out.stepX), Math.abs(out.stepY)) : 0;
};

describe('motion blur', () => {
  it('is as long at 60 as at 90, 120 and 144 frames per second', () => {
    const at60 = ride(28, 60);
    expect(at60).toBeGreaterThan(3);
    for (const fps of [90, 120, 144]) expect(ride(28, fps)).toBeCloseTo(at60, 1);
  });

  it('starts gently and grows with speed', () => {
    expect(ride(12, 60)).toBe(0);
    expect(ride(28, 60)).toBeGreaterThan(ride(22, 60));
    expect(ride(36, 60)).toBeGreaterThan(ride(28, 60));
  });

  it('leaves whatever stands beside the road alone at any speed: houses, people and lamps are one picture, and every sign can be read', () => {
    const cam = new CameraRig();
    const long = (kmh: number, road: boolean, parallax = 1): number => {
      cam.vx = (kmh / 3.6) * PPM;
      return length(cam, 1, parallax, road);
    };
    for (let v = 40; v <= 200; v += 5) for (const layer of [0.25, 0.55, 1]) expect(long(v, false, layer), `${v} km/h`).toBe(0);
    // The road and what passes close to the lens say all the while how fast he is.
    expect(long(110, true)).toBeGreaterThan(3.5);
    expect(long(110, false, 1.15)).toBeGreaterThan(3.5);
  });

  it('gets shorter in slow motion and is gone when time stands still', () => {
    expect(ride(34, 60, 0.5)).toBeCloseTo(ride(34, 60) / 2, 1);
    const cam = new CameraRig();
    cam.vx = 30 * PPM;
    expect(length(cam, 0)).toBe(0);
  });

  it('shows nothing on a cut and after a fall', () => {
    const cam = new CameraRig();
    const s = subject(30);
    cam.snap(s);
    expect(length(cam)).toBe(0);
    for (let i = 0; i < 120; i++) {
      s.x += 0.5;
      cam.update(s, 1 / 60);
    }
    expect(length(cam)).toBeGreaterThan(3);
    s.x += 14;
    cam.carryOver(s.x);
    cam.update(s, 1 / 60);
    expect(length(cam)).toBe(0);
    s.x = 900;
    cam.snap(s);
    expect(length(cam)).toBe(0);
  });

  it('stays with the street when he falls into a hole, and lets him come back from the lower edge in one movement', () => {
    for (const [w, h, tall] of [[250, 541, 1], [584, 270, 0]] as const) {
      const cam = new CameraRig();
      Object.assign(cam, { viewW: w, viewH: h, tall });
      const s = subject(24);
      cam.snap(s);
      for (let i = 0; i < 60; i++) cam.update(Object.assign(s, { x: s.x + 0.4 }), 1 / 60);
      const level = cam.py;
      /** How high a point is in the picture, from the lower edge, as a share of it. */
      const at = (y: number): number => ((y - cam.bottom) * PPM) / (h * cam.zoom);
      for (let i = 0; i < 90; i++) {
        s.vy -= 0.4;
        s.y += s.vy / 60;
        cam.update(s, 1 / 60);
      }
      expect(s.y).toBeLessThan(-20);
      expect(Math.abs(cam.py - level)).toBeLessThan(3.2 * PPM);
      expect(at(s.y)).toBeLessThan(0);
      // He rides on eight metres further on.
      const leap = new Leap();
      const pose = createPose();
      leap.start(s.x, Math.max(s.y, cam.bottom - 1.5), s.x + 8, 1.2, true);
      Object.assign(s, { x: s.x + 8, y: 1.2, vy: 0, speed: 8 });
      cam.carryOver(s.x);
      let [was, before, street] = [at(cam.bottom - 1.5), cam.py, 0];
      for (let i = 0; i < 60; i++) {
        leap.update(1 / 60);
        Object.assign(pose, { cx: s.x, cy: s.y });
        leap.apply(pose, () => 0);
        cam.update(s, 1 / 60);
        expect(Math.abs(at(pose.cy) - was), `${w} × ${h}, picture ${i}`).toBeLessThan(0.1);
        street = Math.max(street, Math.abs(cam.py - before) / (h * cam.zoom));
        [was, before] = [at(pose.cy), cam.py];
      }
      expect(street).toBeLessThan(0.05);
      expect(at(1.2)).toBeGreaterThan(0.2);
    }
  });

  it('eases a sudden change over a tenth of a second, alike on every screen', () => {
    const slow = new CameraRig();
    slow.vx = 17 * PPM;
    const fast = new CameraRig();
    fast.vx = 36 * PPM;
    const after = (fps: number, seconds: number): number => {
      const blur = new MotionBlur();
      blur.open(slow, 1, 1);
      for (let i = 0; i < Math.round(seconds * fps); i++) blur.open(fast, 1, 1 / fps);
      return blur.smear(1, out, true) ? out.reach * 2 : 0;
    };
    const full = after(60, 2);
    expect(after(60, 1 / 60)).toBeLessThan(2);
    expect(after(60, 0.15)).toBeGreaterThan(full * 0.88);
    for (const fps of [30, 120, 144]) expect(after(fps, 0.1)).toBeCloseTo(after(60, 0.1), 0);
  });

  it('leaves nothing behind after a pause', () => {
    const cam = new CameraRig();
    cam.vx = 36 * PPM;
    const blur = new MotionBlur();
    blur.open(cam, 1, 1);
    blur.open(cam, 0, 1 / 60);
    expect(blur.smear(1, out, true)).toBe(false);
  });

  it('smears nothing at all when it is switched off', () => {
    const cam = new CameraRig();
    cam.vx = 32 * PPM;
    const blur = new MotionBlur();
    blur.on = false;
    blur.open(cam, 1, 1);
    expect(blur.smear(1, out, true)).toBe(false);
  });
});

describe('the lens', () => {
  it('gets going softly when he takes off, and when the thumb changes its mind in the air', () => {
    const cam = new CameraRig();
    const s = subject(30);
    cam.snap(s);
    const zoom: number[] = [];
    for (let i = 0; i < 240; i++) {
      s.x += 30 / 60;
      // In the air from the second second on, with a dive that comes and goes.
      s.reach = i < 60 ? 0 : i % 60 < 30 ? 43 : 11;
      s.diving = s.reach === 11;
      cam.update(s, 1 / 60);
      zoom.push(cam.zoom);
    }
    const speed = zoom.slice(1).map((z, i) => z - zoom[i]!);
    const top = Math.max(...speed.map(Math.abs));
    expect(top).toBeGreaterThan(0);
    // From one picture to the next it never gains more than a part of its highest speed.
    expect(Math.max(...speed.slice(1).map((v, i) => Math.abs(v - speed[i]!)))).toBeLessThan(top * 0.35);
  });
});

describe('bits that fly off a blow', () => {
  const order = (f: Flecks): number[] => Array.from({ length: f.count }, (_, k) => f.z[f.order[k]!]!);

  it('are in the order of their distance in the very picture they come up in', () => {
    const f = new Flecks();
    for (const z of [9, 3, 6, 1, 8]) f.emit(3, { x: 0, y: 1, z, spread: 0.4 });
    expect(order(f)).toEqual([...order(f)].sort((a, b) => a - b));
  });

  it('never fly towards the camera, where they would stick to a face', () => {
    const f = new Flecks();
    f.emit(40, { x: 0, y: 1, z: 5, vz: 10, jitter: 4, ahead: 0.17 });
    expect(Math.min(...order(f))).toBeGreaterThanOrEqual(5);
    // And they are apart already.
    expect(Math.max(...order(f))).toBeGreaterThan(5.3);
  });
});

describe('time', () => {
  it('stands still for a few pictures after a blow, and otherwise passes as it does on the wall', () => {
    const tempo = new Tempo();
    const second = (): number[] => Array.from({ length: 60 }, () => tempo.next(1 / 60));
    tempo.reset();
    expect(new Set(second())).toEqual(new Set([1]));
    tempo.stop(0.075);
    const blow = second();
    expect(blow[0]).toBeLessThan(0.1);
    // Nothing in between: that would be slow motion.
    expect(blow.filter((pace) => pace < 1).length).toBeLessThan(6);
    expect(new Set(blow.slice(6))).toEqual(new Set([1]));
  });
});

describe('a fall', () => {
  /** The first lake of a course, some eight metres of it, as they are when the first lap is a few minutes old. */
  const water = () => {
    const { track, gen } = course(4, { startStage: 3, intro: false, difficulty: () => 0.4 });
    for (let x = 0; x < 900; x += 50) gen.update(x, true);
    const lake = track.features.find((f) => f.kind === 'gap')!;
    expect(lake.data).toBe(2);
    expect(lake.x1 - lake.x0).toBeGreaterThan(7);
    return { track, lake };
  };

  it('on a scaffold ends on the scaffold, and does not happen again right away', () => {
    let decks = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const s = new Session();
      const pilot = new Autopilot();
      s.start({ mode: 'endless', seed, stage: 2, stay: true, intro: false, auto: false, best: 0 });
      const ride = (): void => {
        const d = pilot.decide(s.bike, s.track, 1 / 120);
        s.input.dive = d.dive;
        s.input.lean = d.lean;
        s.step();
      };
      const { bike } = s;
      for (let i = 0; i < 120 * 60 && !(bike.mode === 'ground' && bike.platform?.kind === 'scaffold'); i++) ride();
      const deck = bike.platform;
      if (deck?.kind !== 'scaffold') continue;
      decks++;
      bike.crash('impact');
      for (let i = 0; i < 400 && s.phase === 'down'; i++) {
        ride();
        if (s.phase !== 'down') break;
        expect(deck.covers(bike.cx)).toBe(true);
        expect(bike.cy).toBeGreaterThan(deck.curve.y(bike.cx) + 0.3);
      }
      const falls = s.scoring.stats.falls;
      for (let i = 0; i < 240; i++) ride();
      expect(s.scoring.stats.falls).toBe(falls);
    }
    expect(decks).toBeGreaterThan(2);
  });

  it('into a hole happens where one can see it: he tumbles beside his bicycle, and both on this side of the far wall', () => {
    const art = new SammyArt();
    const pose = createPose();
    let falls = 0;
    for (const speed of [6, 8, 10]) {
      const { track, gen } = course(5, { startStage: 1, intro: false });
      for (let x = 0; x < 900; x += 50) gen.update(x, true);
      const hole = track.features.find((f) => f.kind === 'gap')!;
      const bike = new BicyclePhysics();
      const sammy = new SammyAnimator();
      bike.spawn(track, hole.x0 - 3, speed);
      for (let i = 0; i < 60 * 8 && !(bike.mode === 'crash' && bike.crashTime > GAME.crashSeconds); i++) {
        bike.step(NONE, track);
        bike.step(NONE, track);
        bike.pose(1, pose);
        sammy.update(bike, pose, 1 / 60, track.ground.y(pose.cx));
        if (bike.mode !== 'crash') continue;
        expect(bike.cx, `${speed} m/s, ${bike.crashTime} s`).toBeLessThan(hole.x1);
        // The whole of him, wherever he turns: as far from the edge of the canvas as he is long.
        const { apart, riderX, riderY } = sammy.pose;
        expect(apart).toBe(1);
        expect(Math.min(art.cx + riderX, 128 - art.cx - riderX, art.cy + riderY, 128 - art.cy - riderY), `${speed} m/s, ${bike.crashTime} s`).toBeGreaterThan(18);
      }
      if (bike.crashCause === 'fall' || bike.crashCause === 'wall') falls++;
    }
    expect(falls).toBe(3);
  });

  it('into a lake is one as soon as he is in the water, not only once he has sunk below its bed', () => {
    const { track, lake } = water();
    const bike = new BicyclePhysics();
    // Slow enough to come down in the middle of it.
    bike.spawn(track, lake.x0 - 2, 5);
    for (let i = 0; i < 120 * 6 && bike.mode !== 'crash'; i++) bike.step(NONE, track);
    expect([bike.mode, bike.crashCause]).toEqual(['crash', 'fall']);
    expect(bike.cy).toBeLessThan(waterOf(lake));
    expect(bike.cy).toBeGreaterThan(waterOf(lake) - 0.3);
  });

  it('into a lake ends beside the bicycle, with his helmet above the water and nothing drawn below it', () => {
    const art = new SammyArt();
    const pose = createPose();
    /** Rows of him or the bicycle above the water, in the columns around `x`. */
    const above = (x: number, row: number): number => {
      let rows = 0;
      for (let y = 0; y < row; y++) if ([-3, 0, 3].some((d) => art.bmp.get(Math.round(x) + d, y) >= 0)) rows++;
      return rows;
    };
    let dips = 0;
    for (const speed of [5, 7, 9, 11]) {
      const { track, lake } = water();
      const bike = new BicyclePhysics();
      const sammy = new SammyAnimator();
      bike.spawn(track, lake.x0 - 3, speed);
      for (let i = 0; i < 60 * 8 && bike.crashTime < GAME.crashSeconds; i++) {
        bike.step(NONE, track);
        bike.step(NONE, track);
        bike.pose(1, pose);
        sammy.update(bike, pose, 1 / 60, track.ground.y(pose.cx));
        if (bike.lake === -Infinity) continue;
        art.draw(sammy.pose);
        const row = Math.round(art.cy + sammy.pose.water);
        // Counted first and asked once: a question for every pixel took half a minute on a busy machine.
        let below = 0;
        for (let y = row + 1; y < 128; y++) for (let x = 0; x < 128; x++) if (art.bmp.get(x, y) !== -1) below++;
        expect(below, `${speed} m/s, ${bike.crashTime.toFixed(2)} s: drawn below the water`).toBe(0);
        if (bike.crashTime < 0.6) continue;
        const at = `${speed} m/s, ${bike.crashTime.toFixed(2)} s`;
        expect(above(art.cx + sammy.pose.riderX, row), at).toBeGreaterThan(8);
        expect(above(art.cx, row), at).toBeGreaterThan(2);
        expect(sammy.pose.riderX, at).toBeGreaterThan(12);
        dips++;
      }
    }
    expect(dips).toBeGreaterThan(90);
  });

  it('into any hole is a drop out of sight, never in front of the earth, and he is back on the road within 1.1 seconds', () => {
    const met: Record<string, number> = {};
    for (const [seed, stage] of [[7920, 0], [20, 9], [5, 1], [17, 8], [17, 6]] as const) {
      const s = new Session();
      // A ride that stays in one neighborhood for ever has no holes: they come at a certain part of its length.
      s.start({ mode: 'endless', seed, stage, stay: false, intro: false, auto: false, best: 0 });
      const { bike, track } = s;
      const plunge = new Plunge();
      const pose = createPose();
      const thumb = good();
      const seen = new Set<number>();
      for (let t = 0; t < 120; t += 1 / 60) {
        s.helmets = GAME.helmets;
        const hole = track.warned(bike.cx);
        // Comes to every one of them much too slowly, now a little more and now a little less.
        if (hole && hole.data < 2 && hole.x0 - bike.cx < 25 && !seen.has(hole.x0)) {
          seen.add(hole.x0);
          bike.spawn(track, hole.x0 - 22, 7 + (seen.size % 3) * 3);
        }
        s.input.dive = !hole && thumb(s);
        s.step();
        s.step();
        bike.pose(1, pose);
        plunge.update(s, pose, false, 1 / 60);
        if (s.phase !== 'down' || !plunge.hole) continue;
        const { deep, floor, gone, hole: { x1, y1 } } = plunge;
        const at = `${deep} at ${x1.toFixed(0)} m, ${bike.crashTime.toFixed(2)} s`;
        // As far below the edge as he is long, he has given way to the wall, for he lies beside his bicycle.
        if (pose.cy < y1 - 3.2) expect(x1 - pose.cx, at).toBeGreaterThan(2.2);
        if (gone > 0) expect(pose.cy, at).toBeLessThan(floor - 3);
        if (bike.crashTime > 0.42) expect(gone, at).toBeGreaterThan(0);
        if (bike.crashTime < 0.42 && gone > 0) met[deep] = (met[deep] ?? 0) + 1;
      }
    }
    expect(Object.keys(met).sort()).toEqual(['bay', 'cut', 'pit']);

    // From down there he is thrown out over the edge, and only above it does he go forward.
    const leap = new Leap();
    leap.start(100, -8, 106, 1.2, true, 2);
    const pose = createPose();
    let [last, t] = [100, 0];
    for (; leap.on; t += 1 / 60) {
      leap.update(1 / 60);
      Object.assign(pose, { cx: 106, cy: 1.2 });
      leap.apply(pose, () => 0);
      if (leap.on && pose.cy < 1.5 && t < 0.2) expect(pose.cx).toBeCloseTo(100, 1);
      expect(pose.cx).toBeGreaterThanOrEqual(last - 1e-6);
      last = pose.cx;
    }
    expect(GAME.holeSeconds + t).toBeLessThan(1.12);
  });

  it('leads back onto the road without a jump in the picture', () => {
    const leap = new Leap();
    const pose = createPose();
    leap.start(100, 9, 112, 4, false);
    let x = 100;
    let y = 9;
    let landed = 0;
    for (let i = 0; i < 60; i++) {
      if (leap.update(1 / 60)) landed++;
      pose.cx = 112;
      pose.cy = 4;
      leap.apply(pose, () => 2.85);
      expect(Math.hypot(pose.cx - x, pose.cy - y)).toBeLessThan(1);
      x = pose.cx;
      y = pose.cy;
    }
    expect(landed).toBe(1);
    expect([x, y]).toEqual([112, 4]);
  });
});

describe('the star of a blow', () => {
  it('hangs behind both riders and is seen in the column of the one who is hit', () => {
    const lens = new Lens();
    lens.reset(new RideCourse(evening(1, 1)));
    for (const at of [40, 700, 1700]) {
      lens.x = 1.2;
      lens.z = at;
      lens.aim();
      for (const [x, z] of [[-2.5, 4.4], [0.3, 5.2], [3.1, 6.6]] as const) {
        const far = at + 7;
        const seen = lens.behind(lens.X(x, at + z), lens.Y(1.5, at + z), far);
        expect(lens.X(seen.x, far)).toBeCloseTo(lens.X(x, at + z), 6);
        expect(lens.Y(seen.y, far)).toBeCloseTo(lens.Y(1.5, at + z), 6);
      }
    }
  });
});

describe('The board at the river', () => {
  it('counts down to his place, never past it, and is there before anybody gets impatient', () => {
    for (let place = 1; place <= 12; place++) {
      let last = 13;
      for (let t = -0.1; t < 1; t += 1 / 60) {
        const now = countdown(place, t);
        expect(now).toBeGreaterThanOrEqual(place);
        expect(now).toBeLessThanOrEqual(last);
        // The number of its tiles does not change.
        expect(String(now).length).toBe(String(place).length);
        if (t >= counted(place) + 1e-6) expect(now).toBe(place);
        last = now;
      }
      expect(counted(place)).toBeLessThan(0.4);
    }
  });
});

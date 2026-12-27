import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { BicyclePhysics, createPose, type Forecast, type Landing } from '../src/physics/BicyclePhysics.ts';
import { BIKE, PHYSICS, PHYSICS_DT, PHYSICS_INFO, resetPhysics } from '../src/physics/PhysicsConfig.ts';
import { LoopTrack, Platform, Span, type RideWorld } from '../src/physics/TerrainPhysics.ts';
import { RoadBuilder } from '../src/world/RoadBuilder.ts';
import { DIVE, NONE, build, flatWorld } from './helpers.ts';
import { withTable } from '../tools/physics-doc.ts';

afterEach(resetPhysics);

const ride = (world: RideWorld, seconds: number, dive: (b: BicyclePhysics, t: number) => boolean, start = 0, speed = PHYSICS.startSpeed): BicyclePhysics => {
  const bike = new BicyclePhysics();
  bike.spawn(world, start, speed);
  for (let t = 0; t < seconds; t += PHYSICS_DT) bike.step(dive(bike, t) ? DIVE : NONE, world);
  return bike;
};

describe('rolling', () => {
  it('pedals up to cruising speed on the flat and stays there', () => {
    const bike = ride(flatWorld(), 12, () => false);
    expect(bike.speed).toBeGreaterThan(PHYSICS.cruiseSpeed * 0.85);
    expect(bike.speed).toBeLessThanOrEqual(PHYSICS.cruiseSpeed + 0.5);
  });

  it('never drops below the assisted minimum, even up a wall of a hill', () => {
    const world = build((r) => r.rise(40, 34, 8));
    let slowest = Infinity;
    ride(world, 8, (b) => {
      slowest = Math.min(slowest, b.speed);
      return true;
    });
    expect(slowest).toBeGreaterThanOrEqual(PHYSICS.minSpeed - 1e-6);
  });

  it('keeps its speed around a frictionless curve', () => {
    PHYSICS.gravity = PHYSICS.rollGravity = 1e-6;
    PHYSICS.wind = PHYSICS.rollingResistance = PHYSICS.pedalAccel = PHYSICS.climbAccel = 0;
    const world = build((r) => {
      r.arc(12, 0.5);
      r.run(6);
    });
    const bike = ride(world, 0.7, () => false, 0, 20);
    expect(bike.mode).toBe('ground');
    expect(bike.speed).toBeCloseTo(20, 2);
  });

  it('gains far more from a descent when the rider pumps it', () => {
    const world = build((r) => {
      r.drop(9, 28, 12);
      r.flat(80);
    });
    const at = (dive: boolean): number => {
      const bike = new BicyclePhysics();
      bike.spawn(world, 0, 7);
      while (bike.cx < 31) bike.step(dive ? DIVE : NONE, world);
      return bike.speed;
    };
    expect(at(true)).toBeGreaterThan(at(false) + 3);
  });

  it('earns its speed in the dive: a held button pulls harder down a hill than back on the way up', () => {
    /** What the button adds to the pull of a slope, in m/s for a tenth of a second. */
    const extra = (deg: number): number => {
      const m = Math.tan((deg * Math.PI) / 180);
      const world = build((r) => {
        r.arc(6, m);
        r.run(120);
      });
      const [held, free] = [DIVE, NONE].map((hands) => {
        const bike = new BicyclePhysics();
        bike.spawn(world, 40, 18);
        for (let t = 0; t < 0.1; t += PHYSICS_DT) bike.step(hands, world);
        return bike.speed;
      });
      return Math.abs(held! - free!);
    };
    expect(extra(-25)).toBeGreaterThan(extra(25) * 2);
  });

  /** Share of the speed that is left on top of a climb of so many metres, for somebody who lets go so many seconds after it has begun, or whose thumb trembles all the way up. */
  const climbed = (speed: number, height: number, late = 0, trembles = false): number => {
    const world = build((r) => {
      r.flat(60);
      r.rise(height, 26, 10);
      r.flat(200);
    });
    const bike = new BicyclePhysics();
    // The foot of it: from here on it goes up.
    bike.spawn(world, 55, speed);
    let foot = 0;
    let since = 0;
    let top = 0;
    for (let t = 0; t < 12 && !top; t += PHYSICS_DT) {
      const up = world.ground.slope(bike.cx) > 0.01;
      if (up && !foot) foot = bike.speed;
      if (foot) since += PHYSICS_DT;
      bike.step(!foot || since < late || (trembles && since % 0.2 < 0.1) ? DIVE : NONE, world);
      if (foot && since > 0.1 && (!up || bike.mode === 'air')) top = bike.speed;
    }
    return top / foot;
  };

  it('keeps what a slope has given: a climb takes only what lifting him costs', () => {
    // A hundred kilometres an hour, and the two heights that most hills have.
    for (const speed of [28, 34, 42]) for (const height of [4, 7]) expect(climbed(speed, height), `${speed} m/s, ${height} m`).toBeGreaterThan(0.83);
    expect(climbed(40, 5)).toBeGreaterThan(0.9);
    // It is the weight of a real bicycle, and it is still there: slow and high is hard.
    expect(climbed(14, 7)).toBeLessThan(0.75);
  });

  it('does not punish a thumb that lets go a moment too late, only one that never does', () => {
    for (const speed of [28, 36]) {
      const clean = climbed(speed, 7);
      expect(climbed(speed, 7, 0.16), `${speed} m/s`).toBeGreaterThan(clean - 0.01);
      // A quarter of a second is a mistake that can be felt, and more than three quarters of his speed are still there. Held to the top, about half of it is gone.
      expect(climbed(speed, 7, 0.25), `${speed} m/s`).toBeGreaterThan(0.75);
      expect(climbed(speed, 7, 5), `${speed} m/s`).toBeLessThan(0.53);
      // Tapping is no way around it: every press on one and the same climb is added to the last.
      expect(climbed(speed, 7, 0, true), `${speed} m/s`).toBeLessThan(clean - 0.1);
    }
  });

  it('has no other brake than the hill and the wind, and the wind is one law: with the square of the speed, the same up, down and in the air', () => {
    PHYSICS.gravity = PHYSICS.rollGravity = 1e-6;
    PHYSICS.rollingResistance = PHYSICS.pedalAccel = PHYSICS.climbAccel = 0;
    /** What a fifth of a second costs him, divided by the square of his speed. */
    const cost = (deg: number, speed: number, air: boolean): number => {
      const m = Math.tan((deg * Math.PI) / 180);
      const world = build((r) => {
        r.arc(6, m);
        r.run(900);
      });
      const bike = new BicyclePhysics();
      bike.spawn(world, 60, speed);
      if (air) Object.assign(bike, { mode: 'air', cy: world.ground.y(60) + 30, vx: speed, vy: 0 });
      const v = (): number => (bike.mode === 'air' ? Math.hypot(bike.vx, bike.vy) : bike.speed);
      const before = v();
      for (let t = 0; t < 0.2; t += PHYSICS_DT) bike.step(NONE, world);
      expect(bike.mode).toBe(air ? 'air' : 'ground');
      return (before - v()) / 0.2 / ((before + v()) / 2) ** 2;
    };
    // Up to three hundred kilometres an hour: nothing waits there for him.
    for (const speed of [15, 30, 45, 60, 85]) {
      for (const deg of [-25, 0, 20]) expect(cost(deg, speed, false), `${deg} degrees at ${speed} m/s`).toBeCloseTo(PHYSICS.wind, 3);
      expect(cost(0, speed, true), `in the air at ${speed} m/s`).toBeCloseTo(PHYSICS.wind, 3);
    }
  });

  it('gets slower again by itself, within a few hills, for whoever stops diving', () => {
    /** Where the hills end. They fall as much as those of the city do. */
    const ends: number[] = [];
    const world = build((r) => {
      for (let i = 0; i < 12; i++) {
        r.drop(9, 26, 12);
        r.rise(5.5, 24, 9);
        ends.push(r.x);
      }
      r.run(200);
    });
    const bike = new BicyclePhysics();
    bike.ghost = true;
    bike.spawn(world, 2, 36);
    const speeds = ends.map((x) => {
      while (bike.cx < x && bike.mode !== 'crash') bike.step(NONE, world);
      return bike.mode === 'air' ? Math.hypot(bike.vx, bike.vy) : bike.speed;
    });
    expect(bike.mode).not.toBe('crash');
    // From a hundred and thirty to an easy ride, and not all at once. (Any faster, and hands that do nothing do not bring him down in one piece.)
    expect(speeds[0]).toBeGreaterThan(28);
    expect(speeds[2]).toBeGreaterThan(18);
    expect(speeds[7]).toBeLessThan(12);
  });

  it('is fast enough to fly after a single dive down a long slope, however slow he came', () => {
    const world = build((r) => {
      r.drop(11, 30, 10);
      r.rise(2.1, 20, 2.5);
      r.drop(9, 28, 12);
      r.flat(120);
    });
    for (const speed of [PHYSICS.climbSpeed, 14]) {
      const bike = new BicyclePhysics();
      const flights: number[] = [];
      bike.listener = { onLand: (_b, l) => void flights.push(l.airtime) };
      bike.spawn(world, 0, speed);
      // Down with the button held, and let go at the foot of the next hill.
      for (let i = 0; i < 1200 && bike.cx < 90; i++) bike.step(bike.cx < 24 && world.ground.slope(bike.cx) < -0.02 ? DIVE : NONE, world);
      expect(bike.mode).not.toBe('crash');
      expect(Math.max(...flights), `from ${speed} m/s`).toBeGreaterThan(0.8);
    }
  });
});

describe('flying', () => {
  it('leaves a crest when it is fast and hugs it when it is slow', () => {
    const world = build((r) => {
      r.flat(20);
      r.rise(5, 24, 9);
      r.drop(9, 26, 12);
      r.flat(60);
    });
    const airtime = (speed: number): number => {
      let air = 0;
      ride(world, 60 / speed + 1.5, (b) => {
        if (b.mode === 'air') air += PHYSICS_DT;
        return false;
      }, 16, speed);
      return air;
    };
    expect(airtime(7)).toBeLessThan(0.05);
    // A hill of five metres is a hop at a hundred. The heavy air of this city brings him down again soon.
    expect(airtime(28)).toBeGreaterThan(0.25);
  });

  it('follows an exact parabola, so frame rate cannot change a jump', () => {
    PHYSICS.wind = 0;
    const world = flatWorld();
    const land = (dt: number): number => {
      const bike = new BicyclePhysics();
      bike.spawn(world, 0, 15);
      bike.mode = 'air';
      bike.vx = 15;
      bike.vy = 11;
      bike.cy = 6;
      let t = 0;
      while (bike.mode === 'air' && t < 5) {
        bike.step(NONE, world, dt);
        t += dt;
      }
      return bike.cx;
    };
    expect(Math.abs(land(1 / 120) - land(1 / 480))).toBeLessThan(0.3);
  });

  it('falls faster while diving', () => {
    const world = flatWorld();
    const time = (dive: boolean): number => {
      const bike = new BicyclePhysics();
      bike.spawn(world, 0, 15);
      bike.mode = 'air';
      bike.cy = 14;
      bike.vx = 15;
      bike.vy = 0;
      let t = 0;
      while (bike.mode === 'air' && t < 5) {
        bike.step(dive ? DIVE : NONE, world);
        t += PHYSICS_DT;
      }
      return t;
    };
    expect(time(true)).toBeLessThan(time(false) * 0.75);
  });
});

describe('landing', () => {
  /** The end of a jump: `above` metres are left of it, and `room` is what there has been under him. */
  const landOn = (slopeDeg: number, vx: number, vy: number, dive = false, above = 0.9, room = 3): { bike: BicyclePhysics; landing: Landing | null; crash: string | null } => {
    const m = Math.tan((slopeDeg * Math.PI) / 180);
    const world = build((r) => {
      r.arc(6, m);
      r.run(400);
    });
    const bike = new BicyclePhysics();
    let landing: Landing | null = null;
    let crash: string | null = null;
    bike.spawn(world, 40, 10);
    bike.mode = 'air';
    bike.airborneAnnounced = true;
    bike.airTime = PHYSICS.hopSeconds;
    bike.room = room;
    bike.vx = vx;
    bike.vy = vy;
    bike.angle = Math.atan2(vy, vx);
    bike.cy += above;
    bike.listener = {
      onLand: (_b, l) => {
        landing ??= { ...l };
      },
      onCrash: (_b, c) => {
        crash = c;
      },
    };
    for (let i = 0; i < 240 && !landing && !crash; i++) bike.step(dive ? DIVE : NONE, world);
    return { bike, landing, crash };
  };

  it('rewards matching the slope with extra speed', () => {
    const { landing } = landOn(-28, 18, -8, false, 0.3);
    expect(landing!.quality).toBe('perfect');
    expect(landing!.speedAfter).toBeGreaterThan(landing!.speedBefore * 1.02);
    expect(landing!.speedAfter).toBeLessThan(landing!.speedBefore * 1.07);
  });

  it('is beautiful only after a real jump: a crest that he brushes by a hand\'s breadth is none, and the light on the road knows it', () => {
    for (const [room, quality] of [[0.3, 'good'], [0.85, 'good'], [0.95, 'perfect']] as const) {
      expect(landOn(-28, 18, -8, false, 0.3, room).landing!.quality, `${room} m`).toBe(quality);
      const { bike } = landOn(-28, 18, -8, false, 0.3, room);
      const world = build((r) => r.arc(6, Math.tan((-28 * Math.PI) / 180)).run(400));
      const sees: Forecast = { x: 0, y: 0, slope: 0, time: 0, perfect: false, rough: false };
      Object.assign(bike, { mode: 'air', airTime: 0.6, room, cx: 40, vx: 18, vy: -8, angle: Math.atan2(-8, 18), cy: world.ground.y(40) + 1.3 });
      expect(bike.forecast(world, sees)).toBe(true);
      expect(sees.perfect, `${room} m, forecast`).toBe(quality === 'perfect');
    }
  });

  it('gives a crouched rider a wider window', () => {
    const standing = landOn(-28, 19, -17);
    const crouched = landOn(-28, 19, -16, true);
    expect(standing.landing!.quality).not.toBe('perfect');
    expect(crouched.landing!.quality).toBe('perfect');
  });

  it('on a climb takes a tenth of the speed at the very most, and shakes him instead', () => {
    for (const deg of [10, 18, 24, 30]) for (const [vx, vy] of [[18, -12], [24, -18], [30, -14], [36, -10]] as const) {
      const { landing, bike, crash } = landOn(deg, vx, vy);
      const where = `${vx} m/s and ${-vy} down, onto ${deg} degrees`;
      expect(crash, where).toBeNull();
      expect(landing!.speedAfter, where).toBeGreaterThan(landing!.speedBefore * 0.9);
      // What went into the road can be seen on him. A light one his legs take.
      expect(bike.shaken > 0, where).toBe(landing!.impact > PHYSICS.shakeImpact);
      expect(bike.wobbleTime > 0, where).toBe(landing!.quality === 'poor');
      expect(landing!.quality === 'poor', where).toBe(bike.hardness(landing!.impact, landing!.airtime) > 0.25);
    }
  });

  it('costs nothing at an easy pace, shakes him at a fast one and throws him at a mad one, however alike the mistakes are', () => {
    /** Comes down at 26 degrees onto a climb of 24, at so many km/h. */
    const sloppy = (kmh: number): [string | null, number] => {
      const down = (26 * Math.PI) / 180;
      const { bike, crash } = landOn(24, (kmh / 3.6) * Math.cos(down), -(kmh / 3.6) * Math.sin(down), false, 0.3);
      return [crash, bike.shaken];
    };
    expect(sloppy(80)).toEqual([null, 0]);
    const [cause, shaken] = sloppy(130);
    expect(cause).toBeNull();
    expect(shaken).toBeGreaterThan(0.15);
    expect(sloppy(170)[1]).toBeGreaterThan(2.3 * shaken);
    expect(sloppy(240)[0]).toBe('impact');
  });

  it('only crashes from an impact that is clearly severe', () => {
    // What counts is how high he comes from. From a first floor onto a level street, or at a hundred into a climb: that is held.
    expect(landOn(0, 28, 0, false, 5).crash).toBeNull();
    expect(landOn(26, 28, -10, false, 3).crash).toBeNull();
    // From a roof onto the street, or at a hundred and seventy into the hill: that is not.
    expect(landOn(0, 28, 0, false, 29).crash).toBe('impact');
    expect(landOn(26, 48, -10, false, 3).crash).toBe('impact');
  });

  it('crashes when the bike comes down on its side', () => {
    const world = flatWorld();
    const bike = new BicyclePhysics();
    let cause = '';
    bike.listener = { onCrash: (_b, c) => (cause = c) };
    bike.spawn(world, 0, 12);
    bike.mode = 'air';
    bike.airborneAnnounced = true;
    bike.cy = 2.4;
    bike.vx = 12;
    bike.vy = -6;
    bike.angle = 2.4;
    for (let i = 0; i < 120 && !cause; i++) bike.step(NONE, world);
    expect(cause).toBe('flip');
  });

  describe('one after the other', () => {
    /** Sammy, and what he makes of it when he is dropped onto the road: straight down, or along a slope. */
    const rider = () => {
      const bike = new BicyclePhysics();
      const seen = { cause: '', quality: '' };
      bike.listener = { onCrash: (_b, c) => (seen.cause = c), onLand: (_b, l) => (seen.quality = l.quality) };
      bike.spawn(flatWorld(), 0, 14);
      const [down, up] = [-0.53, 0.445].map((m) => build((r) => r.arc(6, m).run(400))) as [RideWorld, RideWorld];
      const drop = (world: RideWorld, above: number, at: Partial<BicyclePhysics>): void => {
        Object.assign(bike, { mode: 'air', airborneAnnounced: true, airTime: 1, cx: 40, cy: world.ground.y(40) + above, ...at });
        for (let i = 0; i < 60 && bike.mode === 'air' && !seen.cause; i++) bike.step(NONE, world);
      };
      return {
        bike,
        seen,
        /** Down at 26 degrees onto a climb of 24, with so many m/s straight into it. */
        bad: (into = 17) => {
          const v = into / Math.sin((50 * Math.PI) / 180);
          const down = v * Math.sin((26 * Math.PI) / 180);
          // As high above the road as he has to come from for that.
          drop(up, 0.8, { vx: v * Math.cos((26 * Math.PI) / 180), vy: -down, angle: 0, peakY: up.ground.y(40) + 0.8 + (down * down) / (2 * PHYSICS.rollGravity) });
        },
        fine: (room = 4) => drop(down, 1.3, { vx: 18, vy: -9, angle: -0.46, room }),
      };
    };

    it('adds up what is not good: after a second hard one he sees stars, and the next one throws him', () => {
      const { bike, seen, bad } = rider();
      const roll = (seconds: number): void => {
        for (let t = 0; t < seconds; t += PHYSICS_DT) bike.step(NONE, flatWorld());
      };
      for (const [shaken, stars] of [[0.4, false], [0.8, true]] as const) {
        bad();
        expect([seen.quality, seen.cause, bike.dizzy], `shaken ${shaken}`).toEqual(['poor', '', stars]);
        expect(Math.abs(bike.shaken - shaken)).toBeLessThan(0.1);
        expect(bike.wobbleTime).toBeGreaterThan(0.7);
        roll(0.7);
      }
      bad();
      expect(seen.cause).toBe('wobble');
      // Whoever gets up again starts from the beginning.
      bike.spawn(flatWorld(), 0, 14);
      expect([bike.shaken, bike.dizzy]).toEqual([0, false]);
    });

    it('calms down with perfect landings, and by itself in some seconds', () => {
      const { bike, seen, bad, fine } = rider();
      for (let n = 0; n < 2; n++) bad();
      expect(bike.dizzy).toBe(true);
      // One good landing for every bad one.
      for (let n = 0; n < 2; n++) fine();
      expect([seen.quality, bike.dizzy]).toEqual(['perfect', false]);
      // He sits still again at once.
      expect(bike.wobbleTime).toBe(0);
      for (let n = 0; n < 5; n++) fine();
      expect(bike.shaken).toBe(0);

      // The higher the flight, the better for his nerves. After a hop he is as shaken as before.
      const left = [1, 2.4, 4].map((room) => {
        const { bike: shaky, bad: hard, fine: down } = rider();
        for (let n = 0; n < 2; n++) hard();
        const before = shaky.shaken;
        down(room);
        return before - shaky.shaken;
      }) as [number, number, number];
      expect(left[0]).toBeLessThan(0.05);
      expect(left[1]).toBeCloseTo(PHYSICS.calmPerfect / 2, 1);
      expect(left[2]).toBeCloseTo(PHYSICS.calmPerfect, 1);

      const alone = rider();
      alone.bad();
      const from = alone.bike.shaken;
      for (let t = 0; t < 2; t += PHYSICS_DT) alone.bike.step(NONE, flatWorld());
      expect(alone.bike.shaken).toBeCloseTo(from - 2 / PHYSICS.calmSeconds, 1);
    });

    it('throws nobody with a soft one', () => {
      const shaken = rider();
      for (let n = 0; n < 2; n++) shaken.bad();
      const before = shaken.bike.shaken;
      for (let n = 0; n < 10; n++) shaken.bad(PHYSICS.softImpact - 1);
      expect([shaken.seen.cause, shaken.bike.shaken <= before]).toEqual(['', true]);
    });

    it('throws nobody who does not see stars, however hard it was, and nobody at all with a small one', () => {
      const { bike, seen, bad } = rider();
      // Just before the stars, and then the hardest that can be borne at once.
      bike.shaken = 0.69;
      bad(22);
      expect([seen.quality, seen.cause, bike.dizzy]).toEqual(['poor', '', true]);
      for (let t = 0; t < 1; t += PHYSICS_DT) bike.step(NONE, flatWorld());
      // Small ones add up, and are never the one.
      for (let n = 0; n < 20; n++) {
        const before = bike.shaken;
        bad(11.5);
        expect([seen.quality, seen.cause]).not.toContain('poor');
        expect(bike.shaken).toBeGreaterThanOrEqual(before);
      }
      expect([seen.cause, bike.shaken]).toEqual(['', 1]);
      bad(15);
      expect(seen.cause).toBe('wobble');
    });

    it('gives him the time to see the stars: two within half a second are one mistake', () => {
      const { bike, seen, bad } = rider();
      for (let n = 0; n < 4; n++) bad();
      expect([seen.cause, bike.dizzy, bike.shaken]).toEqual(['', true, 1]);
      for (let t = 0; t < PHYSICS.warnSeconds; t += PHYSICS_DT) bike.step(NONE, flatWorld());
      bad();
      expect(seen.cause).toBe('wobble');
    });
  });
});

describe('a hole', () => {
  it('takes whoever holds on over it, and lets everybody across who lets go in front of it', () => {
    /** Goes over the edge at so many m/s with the button down, and lets go so many seconds later. A hole as wide as those of the city. */
    const over = (late: number, speed = 28): string => {
      const world = build((r) => r.arc(8, 0.38).run(12).gap(10, -1.8, -0.16).crest(6).arc(5, -0.45).run(40));
      const edge = world.ground.spans.find((s) => s.gap)!.x0;
      const bike = new BicyclePhysics();
      let cause = '';
      bike.listener = { onCrash: (_b, c) => (cause = c) };
      bike.spawn(world, edge - 4, speed);
      let past = 0;
      for (let i = 0; i < 360 && !cause && bike.cx < edge + 24; i++) {
        if (bike.cx > edge) past += PHYSICS_DT;
        bike.step(past < late ? DIVE : NONE, world);
      }
      return cause;
    };
    // Pressing means down, over a hole as well.
    for (const speed of [24, 28, 34]) {
      expect(over(0, speed), `${speed} m/s`).toBe('');
      expect(['fall', 'wall'], `${speed} m/s`).toContain(over(9, speed));
    }
    // Speed is what makes a moment too late less bad, and nothing else does.
    expect(over(0.1, 34)).toBe('');
    expect(over(0.1, 28)).not.toBe('');
  });
});

describe('hopping', () => {
  it('hops on level ground when the button is let go', () => {
    const world = flatWorld();
    let peak = 0;
    const bike = ride(world, 1, (b, t) => {
      peak = Math.max(peak, b.cy - BIKE.comHeight);
      return t > 0.2 && t < 0.45;
    });
    expect(peak).toBeGreaterThan(0.95);
    expect(peak).toBeLessThan(2.2);
    expect(bike.mode).not.toBe('crash');
  });

  it('rolls instead of hopping out of a valley', () => {
    const world = build((r) => {
      r.drop(8, 27, 12);
      r.rise(8, 26, 10);
      r.flat(40);
    });
    let hops = 0;
    const bike = new BicyclePhysics();
    bike.listener = { onHop: () => hops++ };
    bike.spawn(world, 0, 8);
    let low = false;
    while (bike.cx < 34) {
      if (world.ground.slope(bike.x) > -0.1 && bike.cx > 8) low = true;
      bike.step(low ? NONE : DIVE, world);
    }
    expect(hops).toBe(0);
  });
});

describe('robustness', () => {
  it('cannot fall through the road at any speed or angle', () => {
    const world = build((r) => {
      for (let i = 0; i < 12; i++) {
        r.drop(10, 32, 10);
        r.rise(10, 32, 9);
      }
      r.flat(500);
    });
    for (let i = 0; i < 160; i++) {
      const bike = new BicyclePhysics();
      bike.spawn(world, 5 + i * 1.7, 10);
      bike.mode = 'air';
      bike.cy += 3 + (i % 9) * 3;
      bike.vx = 6 + (i % 14) * 5;
      bike.vy = -((i * 7) % 60);
      for (let k = 0; k < 360; k++) {
        bike.step(k % 3 === 0 ? DIVE : NONE, world);
        expect(bike.cy).toBeGreaterThan(world.ground.y(bike.cx) - 0.05);
        expect(Number.isFinite(bike.cx + bike.cy + bike.speed + bike.angle)).toBe(true);
      }
    }
  });

  it('rolls off the end of a ramp instead of landing on it again', () => {
    const world = flatWorld(300);
    const p = new Platform();
    p.kind = 'kicker';
    p.entry = 'flush';
    const b = new RoadBuilder(p.curve, () => new Span()).start(20, 0, 0, 0);
    b.arc(4, 0.45);
    b.run(1.5);
    p.x0 = 20;
    p.x1 = b.x;
    world.platforms.push(p);
    let entries = 0;
    const bike = new BicyclePhysics();
    bike.listener = { onPlatform: () => entries++ };
    bike.spawn(world, 0, 6);
    for (let i = 0; i < 120 * 8; i++) bike.step(NONE, world);
    expect(entries).toBe(1);
    // Eight seconds of a leisurely roll.
    expect(bike.cx).toBeGreaterThan(55);
  });

  it('carries a fast rider all the way round a loop and lets a slow one pass', () => {
    const go = (speed: number): { turned: boolean; x: number } => {
      const world = flatWorld(300);
      const loop = new LoopTrack();
      loop.x = 20;
      loop.r = 5.2;
      world.loops.push(loop);
      let turned = false;
      const bike = new BicyclePhysics();
      bike.listener = { onLoopEnd: () => (turned = true) };
      bike.spawn(world, 0, speed);
      for (let i = 0; i < 120 * 6; i++) bike.step(NONE, world);
      return { turned, x: bike.cx };
    };
    expect(go(22)).toMatchObject({ turned: true });
    expect(go(9)).toMatchObject({ turned: false });
    expect(go(22).x).toBeGreaterThan(40);
  });

  it('blends poses smoothly between steps', () => {
    const world = flatWorld();
    const bike = ride(world, 1, () => false);
    const a = { ...bike.pose(0, createPose()) };
    const b = { ...bike.pose(1, createPose()) };
    const mid = bike.pose(0.5, createPose());
    expect(mid.cx).toBeCloseTo((a.cx + b.cx) / 2, 6);
    expect(b.cx).toBeGreaterThan(a.cx);
  });

  it('has a document that lists the values that ship', () => {
    const doc = readFileSync(new URL('../docs/PHYSICS.md', import.meta.url), 'utf8');
    expect(withTable(doc)).toBe(doc);
  });

  it('documents every tuning value and keeps each default inside its slider', () => {
    for (const [key, info] of Object.entries(PHYSICS_INFO)) {
      const v = PHYSICS[key as keyof typeof PHYSICS];
      expect(v, key).toBeGreaterThanOrEqual(info.min);
      expect(v, key).toBeLessThanOrEqual(info.max);
      expect(info.help.length, key).toBeGreaterThan(8);
    }
  });
});

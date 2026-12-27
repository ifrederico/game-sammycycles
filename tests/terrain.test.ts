import { describe, expect, it } from 'vitest';
import { GAME } from '../src/game/GameConfig.ts';
import { Session } from '../src/game/Session.ts';
import { BicyclePhysics } from '../src/physics/BicyclePhysics.ts';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { BAY_BRIDGE, GOLDEN_GATE, STAGES, TOUR } from '../src/world/Stages.ts';
import { waterOf } from '../src/world/Track.ts';
import { DIVE, NONE, course, rideCourse } from './helpers.ts';
import { casual } from './riders.ts';

describe('course generation', () => {
  it('is the same every time for the same seed, and different for another', () => {
    const read = (seed: number): string => {
      const { track, gen } = course(seed);
      for (let x = 0; x < 1500; x += 5) gen.update(x, true);
      return [
        ...track.ground.spans.map((s) => `${s.x0.toFixed(4)},${s.y(s.x0).toFixed(4)},${s.gap}`),
        ...track.pickups.map((p) => `${p.kind}${p.x.toFixed(3)},${p.y.toFixed(3)}`),
      ].join('|');
    };
    expect(read(42)).toBe(read(42));
    expect(read(42)).not.toBe(read(43));
  });

  it('has the water under a bridge until the bridge is over', () => {
    // On one course in four the last piece of road reached beyond the end of its neighborhood, and the bay went dry under it.
    const wet = new Set([GOLDEN_GATE, BAY_BRIDGE]);
    for (let seed = 1; seed <= 24; seed++) {
      const { track, gen } = course(seed);
      for (let x = 0; x < 9000; x += 5) {
        gen.update(x, true);
        if ([-20, 0, 20, 40].some((d) => wet.has(track.legAt(x + d).stage))) expect(track.inSight(x, wet, 40, 20), `seed ${seed}, at ${x} m`).toBeGreaterThan(0.99);
      }
    }
  });

  it('does not depend on how the frames fall', () => {
    const read = (step: number, rush: boolean): string => {
      const { track, gen } = course(7);
      for (let x = 0; x < 900; x += step) gen.update(x, rush);
      return track.pickups.filter((p) => p.x < 850).map((p) => `${p.kind}${p.x.toFixed(3)},${p.y.toFixed(3)}`).join('|');
    };
    expect(read(0.2, false)).toBe(read(9, true));
  });

  it('has no kinks: height, slope and curvature all join up', () => {
    for (const seed of [1, 2, 3, 4]) {
      const { track, gen } = course(seed);
      for (let x = 0; x < 6000; x += 60) gen.update(x, true);
      const spans = track.ground.spans;
      for (let i = 1; i < spans.length; i++) {
        const a = spans[i - 1]!;
        const b = spans[i]!;
        expect(b.x0).toBeCloseTo(a.x1, 6);
        if (a.gap || b.gap) continue;
        expect(Math.abs(b.y(b.x0) - a.y(a.x1)), `height at ${b.x0}`).toBeLessThan(1e-6);
        expect(Math.abs(b.slope(b.x0) - a.slope(a.x1)), `slope at ${b.x0}`).toBeLessThan(1e-6);
      }
      for (const s of spans) {
        for (let t = 0; t <= 1; t += 0.1) expect(Math.abs(s.slope(s.x0 + s.w * t))).toBeLessThan(1.1);
      }
    }
  });

  it('settles where a bridge stands before anybody can see it', () => {
    const { track, gen } = course(4);
    const plans = new Map<number, number>();
    // A neighborhood is a little longer than its plan: it ends behind its biggest hill.
    for (let x = 0; x < 10_500; x += 20) {
      gen.update(x, true);
      for (const l of track.legs) {
        if (plans.has(l.x0)) expect(l.plan).toBe(plans.get(l.x0));
        plans.set(l.x0, l.plan);
      }
    }
    expect(plans.size).toBeGreaterThan(10);
  });

  it('throws nobody up steeply where he is fastest: off the biggest hill of a neighborhood and into the next one', () => {
    for (const seed of [4, 11, 23]) {
      const { track, gen } = course(seed);
      let seen = 0;
      for (let x = 0; x < 15_500; x += 20) {
        gen.update(x, true);
        for (const e of gen.log.slice(seen)) {
          // Bridges are climbed onto.
          if ((e.name !== 'crown' && e.name !== 'arrival') || STAGES[e.stage]!.surface === 'bridge') continue;
          for (let at = e.x0; at < e.x1; at += 0.5) expect(track.ground.slope(at), `${e.name} of ${STAGES[e.stage]!.name} at ${at.toFixed(0)} m`).toBeLessThan(Math.tan((30.5 * Math.PI) / 180));
        }
        seen = gen.log.length;
      }
      expect(gen.log.filter((e) => e.name === 'crown').length).toBeGreaterThan(15);
    }
  });

  it('ends every neighborhood with a leap over the border, and is quiet before it: one long slope, and nothing else', () => {
    let quiet = 0;
    for (const seed of [4, 11, 23, 42]) {
      const { track, gen } = course(seed);
      let last: (typeof gen.log)[number] | undefined;
      let seen = 0;
      for (let x = 0; x < 18_000; x += 20) {
        gen.update(x, true);
        for (const e of gen.log.slice(seen)) {
          if (last?.name === 'crown') {
            expect(e.name, `behind the last hill of ${STAGES[last.stage]!.name}`).toBe('arrival');
            expect(e.stage).toBe((last.stage + 1) % TOUR);
          }
          last = e;
          if (e.name !== 'crown' || STAGES[e.stage]!.last) continue;
          quiet++;
          let [from, top, ramps] = [e.x0, e.x0, 0];
          for (let at = e.x0; at < e.x1; at += 0.5) {
            if (track.ground.y(at) > track.ground.y(top)) top = at;
            if (track.ground.slope(at) <= 0 && track.ground.slope(at + 0.5) > 0) [from, ramps] = [at, ramps + 1];
          }
          // Two and a half seconds and more downhill, for whoever is fast.
          expect(from - top, `${STAGES[e.stage]!.name} at ${e.x0.toFixed(0)} m`).toBeGreaterThan(90);
          expect(ramps).toBe(1);
        }
        seen = gen.log.length;
      }
    }
    expect(quiet).toBeGreaterThan(15);
  });

  it('leaves out the moment of no neighborhood, however long the pieces before it were', () => {
    for (const seed of [4, 11, 23, 42, 7919, 15838]) {
      const { gen } = course(seed);
      const told = new Set<string>();
      let place = 0;
      let seen = 0;
      for (let x = 0; x < 9500; x += 20) {
        gen.update(x, true);
        for (const e of gen.log.slice(seen)) {
          if (e.name === 'arrival') place++;
          // Where it is the peak as well, it goes by that name.
          if (e.name === 'signature' || (e.name === 'crown' && STAGES[e.stage]!.last)) told.add(`${place} ${STAGES[e.stage]!.name}`);
        }
        seen = gen.log.length;
      }
      expect(told.size, `course ${seed}: ${[...told].join(', ')}`).toBeGreaterThanOrEqual(place);
    }
  });

  it('leaves less room to come down in from the second lap on', () => {
    /** The middle one of all long slopes: how steep. */
    const slope = (d: number): number => {
      const { track, gen } = course(7, { difficulty: () => d, intro: false });
      const steep: number[] = [];
      for (let x = 0; x < 7000; x += 20) {
        gen.update(x, true);
        for (const s of track.ground.spans) if (!s.gap && s.x0 >= x && s.x0 < x + 20 && s.w > 6 && s.slope(s.x0 + s.w / 2) < -0.3) steep.push(-s.slope(s.x0 + s.w / 2));
      }
      return steep.sort((a, b) => a - b)[steep.length >> 1]!;
    };
    expect(slope(2.2)).toBeGreaterThan(slope(1) * 1.15);
  });

  it('has the river there before the bridge comes into the picture, and for as long as the ride stays', () => {
    const river = new Set([1, 8, 9]);
    for (const stage of [1, 8, 9]) {
      const { track, gen } = course(6, { startStage: stage, stay: true });
      for (let x = 0; x < 4000; x += 40) {
        gen.update(x, true);
        expect(track.inSight(x, river, 40, 20), `${STAGES[stage]!.name} at ${x} m`).toBe(1);
      }
    }
    const { track, gen } = course(6);
    let wet = 0;
    for (let x = 0; x < 9000; x += 5) {
      gen.update(x, true);
      const k = track.inSight(x, river, 40, 20);
      expect(k).toBeGreaterThanOrEqual(0);
      expect(k).toBeLessThanOrEqual(1);
      if ([-20, 0, 20, 40].some((d) => river.has(track.legAt(x + d).stage))) expect(k, `at ${x} m`).toBeGreaterThan(0.99);
      if (k === 1) wet++;
    }
    expect(wet).toBeGreaterThan(100);
    expect(wet).toBeLessThan(1500);
  });

  it('visits all ten neighbourhoods in order and then starts a harder lap', () => {
    const { gen } = course(5);
    const seen: number[] = [];
    for (let x = 0; x < 9500; x += 50) {
      gen.update(x, true);
      const s = gen.log[gen.log.length - 1]!.stage;
      if (seen[seen.length - 1] !== s) seen.push(s);
    }
    expect(seen.slice(0, TOUR + 1)).toEqual([...Array(TOUR).keys(), 0]);
  });
});

describe('every course can be ridden', () => {
  it('the scout that lays the stars rides its own road without trouble', () => {
    let falls = 0;
    let km = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { gen } = course(seed * 41);
      for (let x = 0; x < 9000; x += 60) gen.update(x, true);
      falls += gen.scoutFalls;
      km += 9;
    }
    // A fall leaves a stretch without stars, so there must be next to none.
    expect(falls / km, `${falls} falls in ${km} km`).toBeLessThan(0.1);
  });

  it('a capable rider almost never falls, on any seed', () => {
    let falls = 0;
    let km = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const r = rideCourse(seed * 101, 8000, 'good');
      falls += r.falls;
      km += 8;
      expect(r.bike.cx, `seed ${seed}`).toBeGreaterThan(7990);
    }
    expect(falls / km).toBeLessThan(0.12);
  });

  it('the first stretch is safe for someone who has not found the button yet', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const r = rideCourse(seed * 31, 650, 'never');
      expect(r.falls, `seed ${seed}`).toBe(0);
    }
  });

  it('a hole is no trap for whoever has just shot over the crest in front of it: he comes down on the way to it, not on its ramp', () => {
    let holes = 0;
    let falls = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const thumb = casual(seed);
      const s = new Session();
      s.start({ mode: 'endless', seed, stage: 0, stay: false, first: true, intro: true, auto: false, best: 0 });
      s.listener = {
        onCrash: (cause) => {
          s.helmets = 3;
          if (cause === 'fall' || cause === 'wall') falls++;
        },
      };
      const passed = new Set<unknown>();
      while (s.time < 240) {
        s.input.dive = thumb(s);
        s.step();
        for (const f of s.track.features) if (f.kind === 'gap' && f.x0 < s.bike.cx) passed.add(f);
      }
      holes += passed.size;
    }
    expect(holes).toBeGreaterThan(60);
    // One in ten. It was one in three while the run-up was no longer than any other hill.
    expect(falls / holes).toBeLessThan(0.18);
  });

  it('tells a lake from a pit all the way, also where a piece of road is used for the second time', () => {
    const seen = new Set<string>();
    for (const seed of [1, 2, 3]) {
      const { track, gen } = course(seed);
      for (let x = 0; x < 24000; x += 40) {
        gen.update(x, true);
        track.dropBefore(x - GAME.keepBehind);
        for (const f of track.features) {
          if (f.kind !== 'gap' || f.data === 3) continue;
          const s = track.ground.find((f.x0 + f.x1) / 2);
          // In the cut through the quay he is in the water long before he is at the bottom of it.
          const cut = f.data === 1 && STAGES[track.legAt(f.x0).stage]!.surface !== 'bridge';
          expect([s.lake, s.y(s.x0) - s.bottom > 6.9], `seed ${seed} at ${f.x0.toFixed(0)} m`).toEqual([f.data === 2, f.data !== 2 && !cut]);
          if (cut) expect(s.bottom, `seed ${seed} at ${f.x0.toFixed(0)} m`).toBeCloseTo(waterOf(f), 5);
          seen.add(`${f.data}`);
        }
      }
    }
    expect([...seen].sort()).toEqual(['0', '1', '2']);
  });

  it('good timing is at least one and a half times as fast as doing nothing', () => {
    const lazy = rideCourse(77, 1500, 'never');
    const keen = rideCourse(77, 1500, 'good');
    expect(lazy.time / keen.time).toBeGreaterThan(1.5);
  });

  it('stars mark a line that has really been flown', () => {
    const { track, gen } = course(12);
    for (let x = 0; x < 2000; x += 40) gen.update(x, true);
    const stars = track.pickups.filter((p) => p.kind === 'star');
    expect(stars.length).toBeGreaterThan(40);
    for (const s of stars) {
      if (track.ground.isGap(s.x)) continue;
      const above = s.y - track.ground.y(s.x);
      // The highest leaps of all. Before he kept what a slope had given him it was 23.
      expect(above === above && above < 35).toBe(true);
    }
  });
});

describe('long rides', () => {
  it('recycle everything they build', () => {
    const { track, gen } = course(3);
    const at = (from: number, to: number): number => {
      for (let x = from; x < to; x += 20) {
        gen.update(x, true);
        track.dropBefore(x - GAME.keepBehind);
      }
      return track.allocated;
    };
    const early = at(0, 9000);
    const late = at(9000, 40000);
    expect(late).toBeLessThan(early * 1.35);
    expect(track.ground.spans.length).toBeLessThan(160);
    expect(track.pickups.length).toBeLessThan(260);
  });
});

describe('the way down to the subway', () => {
  it('is there on every lap, wherever a neighborhood has a station', () => {
    for (let seed = 1; seed <= 24; seed++) {
      const { track, gen } = course(seed, { startStage: 5, intro: false });
      for (let x = 0; x < 1500; x += 25) gen.update(x, true);
      const at = track.legs.find((l) => STAGES[l.stage]!.station !== undefined)!;
      const down = gen.log.filter((s) => s.name === 'subway' && s.x0 >= at.x0 && s.x0 < at.x1);
      expect(down.length, `seed ${seed}`).toBeGreaterThan(0);
      // And the great moment of the neighborhood still has its place.
      expect(gen.log.some((s) => s.name === 'signature' && s.stage === at.stage), `seed ${seed}`).toBe(true);
    }
  });
});

describe('the way to a hole', () => {
  it('has no place where somebody comes down on the ramp itself, too slow for the hole and with nothing left to do', () => {
    const thumbs = [
      // Holds on every slope down, and in the air as soon as he falls; or never up there.
      (b: BicyclePhysics) => b.vy < -4,
      () => false,
    ];
    let [ways, falls] = [0, 0];
    for (const seed of [1, 7920]) {
      const { track, gen } = course(seed);
      for (let x = 0; x < 8000; x += 100) gen.update(x, true);
      const { ground } = track;
      for (const hole of track.features.filter((f) => f.kind === 'gap')) {
        for (let from = 240; from > 100; from -= 45) for (const speed of [16, 24, 31]) for (const thumb of thumbs) {
          if (hole.x0 < from + 20 || ground.isGap(hole.x0 - from)) continue;
          const bike = new BicyclePhysics();
          let down = false;
          bike.listener = {
            onLand: (_b, l) => {
              const ramp = l.x < hole.x0 && l.x > hole.x0 - 20;
              if (ramp && l.quality === 'poor') expect.unreachable(`course ${seed}: down on the ramp, ${(hole.x0 - l.x).toFixed(0)} m before the hole at ${hole.x0.toFixed(0)}`);
            },
            onCrash: () => (down = true),
          };
          bike.spawn(track, hole.x0 - from, speed);
          for (let t = 0; t < 16 && bike.cx < hole.x1 + 3 && !down; t += PHYSICS_DT) {
            bike.step(bike.mode === 'air' ? { ...NONE, dive: thumb(bike) } : ground.slope(bike.cx) < -0.05 ? DIVE : NONE, track);
          }
          ways++;
          if (down) falls++;
        }
      }
    }
    expect(ways).toBeGreaterThan(400);
    expect(falls / ways).toBeLessThan(0.05);
  });
});

describe('the two bridges', () => {
  /** Metres from the foot of one great slope to the next, for every row of hills on a bridge that is laid in one piece. */
  const beats = (id: string): number[][] => {
    const rows: number[][] = [];
    for (let seed = 1; seed <= 24; seed++) {
      const { track, gen } = course(seed, { startStage: STAGES.findIndex((s) => s.id === id), intro: false });
      const { ground } = track;
      // Every ride begins with the same few hills, wherever that is.
      let read = 1;
      for (let x = 0; x < 700; x += 10) {
        gen.update(x, true);
        for (; gen.log[read] && gen.log[read]!.x1 < x + GAME.buildAhead - 40; read++) {
          const { x0, x1 } = gen.log[read]!;
          const feet: number[] = [];
          let [top, low, down] = [x0, x0, false];
          for (let at = x0; at <= x1; at += 0.25) {
            const y = ground.y(at);
            if (!down && y >= ground.y(top)) top = at;
            if (!down && ground.y(top) - y > 9) [down, low] = [true, at];
            if (down && y < ground.y(low)) low = at;
            if (down && y - ground.y(low) > 2) {
              feet.push(low);
              [down, top] = [false, at];
            }
          }
          if (feet.length > 2) rows.push(feet.slice(1).map((t, i) => t - feet[i]!));
        }
      }
    }
    return rows;
  };
  /** How much longer the longest way is than the shortest, as a share of that. */
  const uneven = (row: readonly number[]): number => Math.max(...row) / Math.min(...row) - 1;

  it('feel different: over the Bay Bridge the hills come like a beat, each as far from the last as that from the one before', () => {
    const [bay, gate] = [beats('bay-bridge'), beats('golden-gate')];
    expect(Math.min(bay.length, gate.length)).toBeGreaterThan(10);
    expect(Math.max(...bay.map(uneven))).toBeLessThan(0.05);
    expect(gate.filter((r) => uneven(r) < 0.05).length).toBeLessThan(gate.length / 4);
  });
});

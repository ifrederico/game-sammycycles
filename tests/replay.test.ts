import { describe, expect, it } from 'vitest';
import { GameLoop } from '../src/game/GameLoop.ts';
import type { RideSetup } from '../src/game/GameModes.ts';
import { Session } from '../src/game/Session.ts';
import { Autopilot } from '../src/player/Autopilot.ts';
import { Player, Recorder, readRuns, type Tape } from '../src/replay/Tape.ts';
import { stateOf, stir } from './riders.ts';

const setup = (more: Partial<RideSetup>): RideSetup => ({ mode: 'endless', seed: 7, stage: 0, stay: false, intro: true, auto: false, best: 0, ...more });
const RIDES: Record<string, RideSetup> = {
  endless: setup({}),
  first: setup({ seed: 41, first: true }),
  chinatown: setup({ seed: 90, stage: 7, intro: false }),
  park: setup({ seed: 501, stage: 3, stay: true, intro: false }),
};

interface Ridden {
  tape: Tape;
  trace: number;
  session: Session;
  falls: number;
}

/** Rides the way the game does: a thumb read once per frame, and a short stop at every fall. */
const ride = (at: RideSetup, fps: number, seconds: number, skill: number, session = new Session(), helmets = 3): Ridden => {
  session.start(at);
  session.helmets = helmets;
  const recorder = (session.recorder = new Recorder(at));
  const pilot = new Autopilot();
  pilot.reaction = skill;
  let trace = 1;
  let stop = 0;
  let falls = 0;
  session.listener = { onCrash: () => { stop = 0.075; falls++; } };
  const loop = new GameLoop(() => {
    const open = session.phase === 'riding' || session.phase === 'down';
    session.step();
    if (open) trace = stir(trace, stateOf(session));
  }, () => {});
  for (let i = 0; i < seconds * fps && session.phase !== 'over'; i++) {
    const { bike, track, input } = session;
    input.dive = pilot.decide(bike, track, 1 / fps).dive;
    // Reckless every now and then, so that there are flips and boosts, and falls: every fourth time he holds on for too long.
    input.lean = i % 700 > (i % 2800 < 2100 ? 600 : 440) ? (i % 1400 > 700 ? 1 : -0.62) : 0;
    input.boost = i % 500 > 400;
    stop = Math.max(0, stop - 1 / fps);
    loop.timeScale = stop > 0 ? 0.04 : 1;
    loop.frame(1 / fps);
  }
  return { tape: recorder.tape(), trace, session, falls };
};

const replay = (tape: Tape, session = new Session(), helmets = 3): { trace: number; session: Session } => {
  session.start(tape.setup);
  session.helmets = helmets;
  session.listener = {};
  const player = new Player(tape);
  let trace = 1;
  while (!player.done) {
    player.ride(session);
    trace = stir(trace, stateOf(session));
  }
  return { trace, session };
};

describe('a recorded ride', () => {
  for (const [name, at] of Object.entries(RIDES)) {
    for (const fps of [30, 60, 90, 144]) {
      it(`${name} at ${fps} frames per second comes back bit for bit`, () => {
        const was = ride(at, fps, 100, 0.05);
        // Through the same narrow gate it goes through in the browser, onto a session that has seen other rides.
        const used = new Session();
        used.start(RIDES.chinatown!);
        for (let i = 0; i < 977; i++) {
          used.input.dive = i % 60 > 30;
          used.step();
        }
        const now = replay(JSON.parse(JSON.stringify(was.tape)) as Tape, used);
        expect(was.tape.steps).toBeGreaterThan(1500);
        expect(now.trace).toBe(was.trace);
        expect(now.session.scoring.stats).toEqual({ ...was.session.scoring.stats });
      });
    }
  }

  it('comes back with falls, side routes and a whole lap', () => {
    // Three helmets are not enough for all of it.
    const lap = ride(setup({ seed: 12 }), 60, 640, 0, undefined, Infinity);
    expect(lap.session.cycle).toBeGreaterThan(0);
    expect(lap.session.scoring.stats.routes).toBeGreaterThan(0);
    expect(lap.falls).toBeGreaterThan(0);
    const now = replay(lap.tape, undefined, Infinity);
    expect(now.trace).toBe(lap.trace);
    expect(now.session.scoring.stats).toEqual({ ...lap.session.scoring.stats });
    expect(lap.tape.runs.length / (lap.tape.steps / 120)).toBeLessThan(16);
  });

  it('does not depend on what was ridden before', () => {
    const used = new Session();
    ride(RIDES.endless!, 60, 20, 0.05, used);
    expect(ride(RIDES.chinatown!, 60, 40, 0.05, used).trace).toBe(ride(RIDES.chinatown!, 60, 40, 0.05).trace);
  });

  it('starts afresh even when the last ride ended in the middle of a hop', () => {
    const tap = (s: Session): number => {
      s.listener = {};
      s.start(RIDES.chinatown!);
      let trace = 1;
      for (let i = 0; i < 400; i++) {
        s.input.dive = i % 40 > 2 && i % 40 < 24;
        s.step();
        trace = stir(trace, stateOf(s));
      }
      return trace;
    };
    const used = new Session();
    used.start(RIDES.chinatown!);
    let hopped = false;
    used.listener = { onHop: () => { hopped = true; } };
    for (let i = 0; i < 6000 && !hopped; i++) {
      used.input.dive = i % 40 < 24;
      used.step();
    }
    expect(hopped).toBe(true);
    expect(tap(used)).toBe(tap(new Session()));
  });

  it('refuses a damaged one', () => {
    expect(readRuns('Az5B1')).toHaveLength(2);
    expect(readRuns('M0.31_5A2')![0]).toMatchObject({ lean: 0.31, n: 5 });
    expect(readRuns('Az5?B1')).toBeNull();
    expect(readRuns('<b>')).toBeNull();
  });
});

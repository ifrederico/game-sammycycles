import { describe, expect, it } from 'vitest';
import { PPM } from '../src/game/GameConfig.ts';
import { Session } from '../src/game/Session.ts';
import { createPose } from '../src/physics/BicyclePhysics.ts';
import { Autopilot } from '../src/player/Autopilot.ts';
import { CameraRig } from '../src/rendering/Camera.ts';
import { Encore, type EncoreStage } from '../src/replay/Encore.ts';
import { Recorder } from '../src/replay/Tape.ts';

/** A phone held upright, in interface pixels. */
const PHONE = { w: 228, h: 400, inset: { l: 0, t: 0, r: 0, b: 0 }, portrait: true };

describe('the replay behind the results', () => {
  it('keeps him above its buttons, downhill too', () => {
    const camera = new CameraRig();
    const nothing = (): void => {};
    const stage = { camera, world: { reset: nothing }, animator: { reset: nothing }, particles: { clear: nothing, emit: nothing, family: () => [] } };
    for (const seed of [4, 7, 11]) {
      const setup = { mode: 'endless', seed, stage: 0, stay: false, intro: false, auto: false, best: 0 } as const;
      const session = new Session();
      session.start(setup);
      const recorder = (session.recorder = new Recorder(setup));
      const pilot = new Autopilot();
      for (let i = 0; i < 120 * 60; i++) {
        session.input.dive = pilot.decide(session.bike, session.track, 1 / 120).dive;
        session.step();
      }
      const encore = new Encore(stage as unknown as EncoreStage, nothing);
      encore.begin(recorder.tape(), recorder.highlights.best, 0);
      const pose = createPose();
      let seen = 0;
      let deepest = 0;
      for (let i = 0; i < 60 * 12; i++) {
        encore.update(1 / 60);
        if (!encore.session) continue;
        encore.session.bike.pose(1, pose);
        encore.film(pose, 1 / 60, PHONE);
        seen++;
        deepest = Math.max(deepest, camera.py / PPM - pose.cy);
      }
      expect(seen).toBeGreaterThan(300);
      expect(deepest).toBeLessThan(0.4);
    }
  });
});

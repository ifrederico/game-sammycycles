import { PHYSICS_DT } from '../physics/PhysicsConfig.ts';

/**
 * Fixed 120 Hz steps, however fast the screen refreshes. What is left over after the last whole step is
 * handed to `draw`, which blends the two latest physics states, so 60, 90 and 144 Hz all look smooth and
 * ride exactly the same.
 */
export class GameLoop {
  private last = 0;
  private bank = 0;
  private readonly step: (dt: number) => void;
  private readonly draw: (blend: number, dt: number) => void;
  /** 1 = real time. A blow in New York stops it for a moment. */
  timeScale = 1;
  /** Frames are counted, not timed, while a test drives the game by hand. */
  manual = false;
  frameMs = 16.7;
  /** Milliseconds of work in the last picture. */
  busy = 0;

  constructor(step: (dt: number) => void, draw: (blend: number, dt: number) => void) {
    this.step = step;
    this.draw = draw;
  }

  start(): void {
    this.last = performance.now();
    const tick = (now: number): void => {
      requestAnimationFrame(tick);
      if (this.manual) {
        this.last = now;
        return;
      }
      // The first frame can carry a time stamp from before start() was called.
      const ms = Math.max(0, now - this.last);
      this.last = now;
      if (ms > 0 && ms < 250) this.frameMs += (ms - this.frameMs) * 0.06;
      // A tab that was asleep resumes where it left off instead of fast-forwarding.
      this.frame(Math.min(ms / 1000, 0.1));
    };
    requestAnimationFrame(tick);
  }

  frame(dt: number): void {
    const from = performance.now();
    this.bank += dt * this.timeScale;
    let guard = 0;
    while (this.bank >= PHYSICS_DT && guard++ < 24) {
      this.step(PHYSICS_DT);
      this.bank -= PHYSICS_DT;
    }
    if (guard >= 24) this.bank = 0;
    this.draw(this.bank / PHYSICS_DT, dt);
    this.busy = performance.now() - from;
  }
}

import type { RidePose } from '../physics/BicyclePhysics.ts';
import { clamp01 } from '../utils/Math.ts';

/**
 * After a fall the ride goes on where the road is safe, which may be a few metres further on or a storey below.
 * The physics are there at once. The picture takes half a second longer and shows Sammy jumping across, so
 * that nobody has to look for him.
 */
export class Leap {
  private dx = 0;
  private dy = 0;
  private high = 0;
  private deep = false;
  private time = 0;
  private length = 0;

  reset(): void {
    this.time = this.length = 0;
  }

  /** From where he was last seen to where he rides on. `below` is true when he comes up from under the street. */
  start(fromX: number, fromY: number, toX: number, toY: number, below: boolean): void {
    this.dx = fromX - toX;
    this.dy = fromY - toY;
    this.deep = below;
    const far = Math.hypot(this.dx, this.dy);
    this.length = Math.min(0.62, 0.34 + far * 0.018);
    this.high = Math.min(3, 0.8 + far * 0.12);
    this.time = 0;
  }

  get on(): boolean {
    return this.time < this.length;
  }

  /** True in the moment he touches down. */
  update(dt: number): boolean {
    if (!this.on) return false;
    this.time += dt;
    return !this.on;
  }

  /** Moves a pose from the ride to where it is shown. `road` tells how high the street is, which he never dips into. */
  apply(pose: RidePose, road: (x: number) => number): void {
    if (!this.on) return;
    const u = clamp01(this.time / this.length);
    // Quick off the mark, as the camera is: he must not drop out of a narrow picture.
    const left = (1 - u) * (1 - u);
    const above = pose.cy - road(pose.cx);
    pose.cx += this.dx * left;
    pose.cy += this.dy * left + this.high * 4 * u * (1 - u);
    if (!this.deep) pose.cy = Math.max(pose.cy, road(pose.cx) + Math.min(above, 1.15 - 0.8 * left));
  }
}

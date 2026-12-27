import type { RidePose } from '../physics/BicyclePhysics.ts';
import { clamp01, lerp } from '../utils/Math.ts';

/** Out of a hole: seconds from the bottom back onto the road, the share of them that he goes up for, and metres he gets above the far edge. */
const OUT = 0.5;
const UP = 0.56;
const OVER = 3;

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
  /** Where he comes up inside of a hole, and how high he has to be there before he may cross its far edge. */
  private x = 0;
  private y = 0;
  private rim = NaN;

  reset(): void {
    this.time = this.length = 0;
  }

  /** From where he was last seen to where he rides on. `below` is true when he comes up from under the street, and `rim` is what he then has to get over. */
  start(fromX: number, fromY: number, toX: number, toY: number, below: boolean, rim = NaN): void {
    this.x = fromX;
    this.y = fromY;
    this.rim = rim;
    this.dx = fromX - toX;
    this.dy = fromY - toY;
    this.deep = below;
    const far = Math.hypot(this.dx, this.dy);
    this.length = Math.min(0.62, 0.34 + far * 0.018);
    this.high = Math.min(3, 0.8 + far * 0.12);
    this.time = 0;
    if (!Number.isNaN(rim)) this.length = OUT;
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
    if (!Number.isNaN(this.rim)) return this.shoot(pose, u);
    // Quick off the mark, as the camera is: he must not drop out of a narrow picture.
    const left = (1 - u) * (1 - u);
    const above = pose.cy - road(pose.cx);
    pose.cx += this.dx * left;
    pose.cy += this.dy * left + this.high * 4 * u * (1 - u);
    if (!this.deep) pose.cy = Math.max(pose.cy, road(pose.cx) + Math.min(above, 1.15 - 0.8 * left));
  }

  /** Straight up between the walls, and only once he is above the edge on and forward, down to the road. */
  private shoot(pose: RidePose, u: number): void {
    const { x, y, rim } = this;
    const top = rim + OVER;
    const clear = UP * (1 - Math.sqrt(1 - clamp01((rim - y) / (top - y))));
    const on = clamp01((u - clear) / (1 - clear));
    pose.cy = u < UP ? top - (top - y) * (1 - u / UP) ** 2 : lerp(top, pose.cy, ((u - UP) / (1 - UP)) ** 2);
    pose.cx = lerp(x, pose.cx, on * (2 - on));
  }
}

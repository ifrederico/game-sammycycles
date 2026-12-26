/**
 * Spring-damper for one wheel. It carries the visible compression of the bike and softens how the
 * chassis follows the road; it never adds or removes forward speed.
 */
export class WheelSuspension {
  /** 0 = fully extended, 1 = bottomed out. */
  compression = 0;
  velocity = 0;
  private readonly stiffness: number;
  private readonly damping: number;

  constructor(stiffness = 420, damping = 26) {
    this.stiffness = stiffness;
    this.damping = damping;
  }

  /** `load` is in multiples of the resting load; 1 means standing still on level ground. */
  step(load: number, dt: number): void {
    const target = Math.min(0.9, load * 0.16);
    this.velocity += ((target - this.compression) * this.stiffness - this.velocity * this.damping) * dt;
    this.compression += this.velocity * dt;
    if (this.compression > 1) {
      this.compression = 1;
      this.velocity = Math.min(0, this.velocity * -0.2);
    } else if (this.compression < 0) {
      this.compression = 0;
      this.velocity = Math.max(0, this.velocity);
    }
  }

  /** A sudden hit, in m/s straight into the ground. */
  impact(speed: number): void {
    this.velocity += speed * 1.15;
  }

  reset(): void {
    this.compression = 0.16;
    this.velocity = 0;
  }
}

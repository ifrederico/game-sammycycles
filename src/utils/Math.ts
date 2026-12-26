/** Small numeric helpers shared by the whole game. Nothing in here allocates. */

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const smoothstep = (a: number, b: number, v: number): number => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Frame-rate independent exponential approach. `rate` is roughly "how many e-folds per second". */
export const damp = (current: number, target: number, rate: number, dt: number): number =>
  target + (current - target) * Math.exp(-rate * dt);

/** Move towards a target by at most `step`. */
export const approach = (v: number, target: number, step: number): number =>
  v < target ? Math.min(v + step, target) : Math.max(v - step, target);

/** Wrap an angle to (-PI, PI]. */
export const wrapAngle = (a: number): number => {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
};

export const mod = (a: number, n: number): number => ((a % n) + n) % n;

/** A damped spring stepped with a semi-implicit integrator. Used for body language, never for physics. */
export class Spring {
  value: number;
  velocity = 0;
  stiffness: number;
  damping: number;

  constructor(value = 0, stiffness = 200, damping = 20) {
    this.value = value;
    this.stiffness = stiffness;
    this.damping = damping;
  }

  step(target: number, dt: number): number {
    // Sub-step so that a long frame can never make a stiff spring explode.
    const n = Math.max(1, Math.ceil(dt * 120));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.velocity += (-this.stiffness * (this.value - target) - this.damping * this.velocity) * h;
      this.value += this.velocity * h;
    }
    return this.value;
  }

  reset(value: number): void {
    this.value = value;
    this.velocity = 0;
  }
}

/** Length of an arrow. `Math.hypot` is careful with enormous numbers, slow, and leaves garbage behind on every call. */
export const span = (x: number, y: number): number => Math.sqrt(x * x + y * y);

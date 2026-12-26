import { clamp, span } from '../utils/Math.ts';

/** The air is kept in upright slices of this width (metres), in a ring that travels with Sammy. */
const CELL = 0.5;
const CELLS = 256;
const MASK = CELLS - 1;
/** How far ahead of Sammy the ring reaches. The rest of it lies behind him. */
const AHEAD = 150;
/** Share of his speed that the air behind Sammy takes over. */
const DRAG = 0.62;
/** Landings and take-offs whose rings may be under way at once. */
const GUSTS = 4;
const RING_SPEED = 13;

/**
 * The air over the street: a breeze with slow waves in it, the slipstream Sammy leaves behind, and a ring of wind
 * from every landing. Asking costs next to nothing, so every leaf can do it. Nothing in here ever touches the ride.
 */
export class Wind {
  /** Metres per second, from the weather. */
  breeze = 1;
  time = 0;
  /** Answer of the last `at`. */
  u = 0;
  v = 0;
  private head = 0;
  private readonly wake = new Float32Array(CELLS);
  private readonly high = new Float32Array(CELLS);
  private readonly bent = new Float32Array(CELLS);
  private readonly bentV = new Float32Array(CELLS);
  private readonly gx = new Float64Array(GUSTS);
  private readonly gy = new Float64Array(GUSTS);
  private readonly power = new Float32Array(GUSTS);
  private readonly age = new Float32Array(GUSTS).fill(9);
  private next = 0;
  private blowing = false;

  reset(x: number): void {
    this.wake.fill(0);
    this.bent.fill(0);
    this.bentV.fill(0);
    this.age.fill(9);
    this.head = Math.floor(x / CELL) + AHEAD;
    this.time = 0;
    this.blowing = false;
  }

  /** `x`, `y`, `vx`: Sammy. `up`: metres of air under him. */
  step(dt: number, x: number, y: number, vx: number, up: number): void {
    this.time += dt;
    const here = Math.floor(x / CELL);
    // New air in front, never more than one whole ring of it.
    for (let i = Math.max(this.head + 1, here + AHEAD - MASK); i <= here + AHEAD; i++) {
      this.wake[i & MASK] = this.bent[i & MASK] = this.bentV[i & MASK] = 0;
    }
    this.head = Math.max(this.head, here + AHEAD);

    const pull = vx * DRAG;
    const reach = Math.max(4, Math.ceil((vx * dt) / CELL) + 3);
    for (let i = here - reach; i <= here + 1; i++) {
      const c = i & MASK;
      if (pull > this.wake[c]!) this.wake[c] = this.wake[c]! + (pull - this.wake[c]!) * Math.min(1, dt * 26);
      this.high[c] = y;
    }
    const near = 1 / (1 + (up / 5) * (up / 5));
    for (let c = 0; c < CELLS; c++) {
      const w = this.wake[c]!;
      this.wake[c] = w < 0.02 ? 0 : w * (1 - Math.min(0.9, (0.75 + w * 0.06) * dt));
      // Everything rooted in the ground is a spring that leans out of the wind and swings back.
      let a = w * near * 90 - this.bent[c]! * 90 - this.bentV[c]! * 3.4;
      if (Math.abs(a) < 0.01 && Math.abs(this.bentV[c]!) < 0.01) a = 0;
      this.bentV[c]! += a * dt;
      this.bent[c]! += this.bentV[c]! * dt;
    }
    this.blowing = false;
    for (let g = 0; g < GUSTS; g++) {
      this.age[g]! += dt;
      if (this.age[g]! < 0.9) this.blowing = true;
    }
  }

  /** A ring of wind along the road, from the point where Sammy came down or took off. */
  gust(x: number, y: number, power: number): void {
    const g = this.next;
    this.next = (this.next + 1) % GUSTS;
    this.gx[g] = x;
    this.gy[g] = y;
    this.power[g] = power;
    this.age[g] = 0;
    this.blowing = true;
    const here = Math.floor(x / CELL);
    for (let i = here - 18; i <= here + 18; i++) {
      if (i > this.head || i <= this.head - CELLS) continue;
      const d = (i - here) * CELL;
      this.bentV[i & MASK]! += clamp(d, -1, 1) * power * 5 * Math.exp(-Math.abs(d) / 4);
    }
  }

  /** True while a landing is blowing down the street or the weather is rough: then even things at rest have to ask. */
  get windy(): boolean {
    return this.blowing || this.breeze > 3;
  }

  private covers(i: number): boolean {
    return i < this.head && i > this.head - CELLS;
  }

  /** How strong the slipstream still is at `x`, whatever the height. For things at rest: they only need to know when to get up. */
  stir(x: number): number {
    const i = Math.floor(x / CELL);
    return this.covers(i) ? this.wake[i & MASK]! : 0;
  }

  /** How far anything that stands at `x` leans, in metres per second of the wind that would do it. */
  lean(x: number): number {
    const i = Math.floor(x / CELL);
    return this.waft(x) + (this.covers(i) ? this.bent[i & MASK]! : 0);
  }

  /** The breeze alone. It comes in waves that travel down the street. */
  waft(x: number): number {
    const t = this.time;
    return this.breeze * (0.65 + 0.35 * Math.sin(x * 0.09 - t * 1.1) + 0.25 * Math.sin(x * 0.31 - t * 2.3));
  }

  /** Leaves the wind at a point in `u` and `v`. `reach`: metres above and below Sammy in which half of his slipstream is felt. */
  at(x: number, y: number, reach = 2.2): void {
    let u = this.waft(x);
    let v = 0;
    const q = x / CELL - 0.5;
    const i = Math.floor(q);
    if (this.covers(i)) {
      const a = this.wake[i & MASK]!;
      const b = this.wake[(i + 1) & MASK]!;
      const w = a + (b - a) * (q - i);
      if (w > 0.05) {
        const d = (y - this.high[i & MASK]!) / reach;
        const k = w / (1 + d * d);
        const t = this.time;
        // It drags things along, lifts them, and curls.
        u += k * (0.75 + 0.5 * Math.sin(y * 2.1 + x * 0.9 + t * 6));
        v += k * (0.42 + 0.46 * Math.cos(x * 1.3 - t * 6));
      }
    }
    if (this.blowing) {
      for (let g = 0; g < GUSTS; g++) {
        const age = this.age[g]!;
        if (age > 0.9) continue;
        const dx = x - this.gx[g]!;
        const dy = y - this.gy[g]!;
        const r = span(dx, dy) + 0.2;
        const off = (r - age * RING_SPEED) / 1.7;
        if (off > 2.5 || off < -2.5) continue;
        const k = this.power[g]! * Math.exp(-off * off - age * 2.4);
        u += (dx / r) * k;
        v += Math.max(0, dy / r) * k + k * 0.55;
      }
    }
    this.u = u;
    this.v = v;
  }
}

import { PPM } from '../game/GameConfig.ts';
import type { RidePose } from '../physics/BicyclePhysics.ts';
import { BIKE } from '../physics/PhysicsConfig.ts';
import { clamp01, TAU } from '../utils/Math.ts';
import type { LayerName, Renderer } from './Renderer.ts';

/** Pictures it remembers. */
const MAX = 48;
/** Seconds for which one can see where the wheels have been, in the first turn and in every one after it, and how thick the line is at the tyre, in art pixels. */
const LASTS = [0.15, 0.27] as const;
const THICK = [2, 3.4] as const;
/** So much of his way the light stays behind. */
const LAGS = 0.22;
/** Radians he has to have turned before it begins: every jump tips him a little. And radians a second at which it is full: whoever only drifts draws nothing. */
const TURNS = 0.8;
const SPINS = [2, 5] as const;
/** From the middle of him to the outer edge of a tyre in metres, and at which angle to the bicycle each of them is. */
const DOWN = BIKE.comHeight - BIKE.axleY;
const REACH = (Math.hypot(BIKE.axleX, DOWN) + BIKE.axleY) * PPM + 1;
const AT = [Math.atan2(-DOWN, BIKE.axleX), Math.atan2(-DOWN, -BIKE.axleX)] as const;
/** The dye of the light itself. It is painted like everything else in the street, so the sun, the fog or the night make it theirs. */
const LIGHT = 0xfff6e0;

/** Whoever turns over in the air: how far, how fast, and the height of the road below. */
export interface Turning {
  readonly bike: { readonly mode: string; readonly airTurn: number; readonly flipped: number; readonly vx: number; readonly vy: number; readonly cy: number };
  surfaceY(x: number, y: number): number;
}

/**
 * The light that both wheels draw into the air for as long as he goes over: short, thin and tapering in the first turn, longer and stronger in the
 * second one. It is made of nothing but where the tyres have just been, so it says how fast he turns and which way, and it is gone when he comes out of it.
 */
export class WheelLight {
  private readonly angle = new Float32Array(MAX);
  private readonly age = new Float32Array(MAX);
  private readonly thick = new Float32Array(MAX);
  private readonly lasts = new Float32Array(MAX);
  private next = 0;
  private count = 0;
  private turned = 0;
  private rider: Turning | null = null;
  private pose: RidePose | null = null;

  clear(): void {
    this.count = 0;
  }

  update(rider: Turning, pose: RidePose, dt: number): void {
    this.rider = rider;
    this.pose = pose;
    if (dt <= 0) return;
    const { angle, age } = this;
    for (let i = 0; i < MAX; i++) age[i]! += dt;
    const { mode, airTurn, flipped } = rider.bike;
    const turned = Math.abs(airTurn + flipped * TAU);
    if (mode !== 'air') this.count = 0;
    else if (turned > TURNS) {
      const i = this.next;
      this.next = (i + 1) % MAX;
      this.count = Math.min(this.count + 1, MAX);
      angle[i] = pose.angle;
      age[i] = 0;
      const k = turned > TAU + 0.3 ? 1 : 0;
      this.thick[i] = THICK[k] * clamp01((Math.abs(turned - this.turned) / dt - SPINS[0]) / (SPINS[1] - SPINS[0]));
      this.lasts[i] = LASTS[k];
    } else this.count = 0;
    this.turned = turned;
  }

  /** Behind Sammy, and never into the road. */
  draw(r: Renderer, layer: LayerName): void {
    const { rider, pose, count, angle, age, thick, lasts } = this;
    if (!rider || !pose || count < 2) return;
    const l = r.layers[layer];
    const b = r.batch;
    const { vx, vy, cy } = rider.bike;
    b.pen().ink(LIGHT).glow(0.35);
    for (const at of AT) {
      let [px, py, was] = [0, 0, 0];
      for (let n = 0; n < count; n++) {
        const i = (this.next - 1 - n + MAX * 2) % MAX;
        const u = age[i]! / lasts[i]!;
        if (u >= 1) break;
        const a = angle[i]! + at;
        const back = age[i]! * LAGS;
        const x = pose.cx * PPM + REACH * Math.cos(a) - vx * back * PPM;
        const y = pose.cy * PPM + REACH * Math.sin(a) - vy * back * PPM;
        const size = thick[i]! * (1 - u);
        if (n > 0) this.piece(b, l.X(px), l.Y(py), l.X(x), l.Y(y), was, size, (sx) => l.Y(rider.surfaceY((sx + l.ix) / PPM, cy) * PPM));
        [px, py, was] = [x, y, size];
      }
    }
    b.pen();
  }

  /** Squares along a line that get smaller, down to one pixel, and further apart towards the end: no half-transparent pixels. */
  private piece(b: Renderer['batch'], x0: number, y0: number, x1: number, y1: number, from: number, to: number, road: (x: number) => number): void {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 1.2));
    for (let i = 0; i < n; i++) {
      const v = i / n;
      const size = from + (to - from) * v;
      const x = x0 + (x1 - x0) * v;
      const y = y0 + (y1 - y0) * v;
      if (size < 0.2 || (size < 0.55 && (i & 1) === 1)) continue;
      const q = Math.max(1, Math.round(size));
      if (y + q < road(x)) b.rect(Math.round(x - q / 2), Math.round(y - q / 2), q, q);
    }
  }
}

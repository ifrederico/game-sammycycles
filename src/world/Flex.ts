import type { Curve, Platform } from '../physics/TerrainPhysics.ts';
import { clamp01 } from '../utils/Math.ts';

/** Pixels a surface gives under a bicycle. */
const GIVE: Partial<Record<Platform['kind'], number>> = { cable: 6, scaffold: 3 };
/** Metres to either side of the wheels that go down with them, and over which the ends are held fast. */
const DENT = 2.6;
const HELD = 5;

/**
 * Planks and wires that give way under Sammy and swing back behind him. The ride itself knows nothing of it and rolls on
 * the undisturbed line, so the surface is drawn higher everywhere else and exactly on the line under the wheels.
 */
export class Flex {
  curve: Curve | null = null;
  private kind: Platform['kind'] = 'scaffold';
  private x0 = 0;
  private x1 = 0;
  private x = 0;
  /** How far the whole of it has come up, and how deep the dent is. While he is on it they are the same. */
  private rise = 0;
  private riseV = 0;
  private dent = 0;
  private dentV = 0;

  reset(): void {
    this.curve = null;
    this.rise = this.riseV = this.dent = this.dentV = 0;
  }

  step(dt: number, on: Platform | null, x: number, vy: number): void {
    const give = on ? GIVE[on.kind] ?? 0 : 0;
    if (on && give && this.curve !== on.curve) {
      this.reset();
      this.curve = on.curve;
      this.kind = on.kind;
      this.riseV = this.dentV = Math.min(60, Math.max(0, -vy) * 5);
    }
    if (!this.curve) return;
    const loaded = on?.curve === this.curve;
    if (loaded) {
      this.x = x;
      this.x0 = on!.x0;
      this.x1 = on!.x1;
      this.riseV += ((GIVE[this.kind]! - this.rise) * 160 - this.riseV * 13) * dt;
      this.rise += this.riseV * dt;
      this.dent = this.rise;
      this.dentV = this.riseV;
      return;
    }
    // He is off: it settles, and the dent swings up and down a few times.
    this.riseV += (-this.rise * 120 - this.riseV * 20) * dt;
    this.rise += this.riseV * dt;
    this.dentV += (-this.dent * 420 - this.dentV * 3.6) * dt;
    this.dent += this.dentV * dt;
    if (Math.abs(this.dent) + Math.abs(this.rise) < 0.3 && Math.abs(this.dentV) < 4) this.reset();
  }

  /** Pixels to draw the surface higher at `x`. */
  lift(x: number): number {
    const d = (x - this.x) / DENT;
    const q = d * d;
    const free = clamp01((x - this.x0) / HELD) * clamp01((this.x1 - x) / HELD);
    return Math.round(free * (this.rise - this.dent / (1 + q * q)));
  }
}

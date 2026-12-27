import { PPM } from '../game/GameConfig.ts';
import type { LayerName, Renderer } from './Renderer.ts';

const MAX = 40;
/** Seconds for which the back tyre draws after he has pushed off, seconds until a piece of it is gone, and art pixels at the thick end: for one that was only just exact, and for a perfect one. */
const DRAWS = [0.16, 0.24] as const;
const LASTS = 0.3;
const THICK = [4.5, 7.5] as const;
/** Nearly all of it is light, and what is around it only a thin glow of gold: a bar of gold would be one more line that somebody has painted on the road. */
const GOLD = 0xffb52e;
const GLOW = 0.6;
const LIGHT = 0xfff6d8;
/** It begins as a point, and so far along the stroke it is as thick as it gets. Once the wheel has left it, it ends as one too, over so many art pixels. */
const POINT = 0.7;
const TIP = 18;

/**
 * He let go exactly at the bottom and pushes off with the hill: one stroke of light that leaves the back wheel where he did it, follows the wheel up
 * the hill and runs after him until it is gone. It lies on his own way, so it says from where he got it, and nothing else in the hills looks like it.
 */
export class PushLight {
  private readonly x = new Float64Array(MAX);
  private readonly y = new Float64Array(MAX);
  private readonly age = new Float32Array(MAX);
  private count = 0;
  private left = 0;
  private thick = 0;

  clear(): void {
    this.count = this.left = 0;
  }

  /** `strength`: 0.5 to 1. `lens` makes up for a picture that has opened. */
  start(strength: number, lens: number): void {
    const k = Math.max(0, strength * 2 - 1);
    this.count = 0;
    this.left = DRAWS[0] + (DRAWS[1] - DRAWS[0]) * k;
    this.thick = (THICK[0] + (THICK[1] - THICK[0]) * k) * lens ** 0.6;
  }

  /** `x`, `y`: where the back tyre is now, in metres. */
  update(x: number, y: number, dt: number): void {
    if (dt <= 0 || (this.left <= 0 && this.count === 0)) return;
    for (let i = 0; i < this.count; i++) this.age[i]! += dt;
    if (this.left > 0 && this.count < MAX) {
      [this.x[this.count], this.y[this.count], this.age[this.count]] = [x, y, 0];
      this.count++;
    }
    this.left -= dt;
    if (this.left <= 0 && this.age[this.count - 1]! > LASTS) this.count = 0;
  }

  /** On the road behind Sammy. */
  draw(r: Renderer, layer: LayerName): void {
    const { x, y, age, count } = this;
    if (count < 2) return;
    const l = r.layers[layer];
    const b = r.batch.pen().glow(1);
    const [old, last] = [l.X(x[0]! * PPM), l.X(x[count - 1]! * PPM)];
    const full = Math.max(1, (last - old) * POINT);
    const tip = this.left > 0 ? 1 : TIP;
    for (let i = 1; i < count; i++) {
      const from = [l.X(x[i - 1]! * PPM), l.Y(y[i - 1]! * PPM)] as const;
      const to = [l.X(x[i]! * PPM), l.Y(y[i]! * PPM)] as const;
      const n = Math.max(1, Math.ceil(to[0] - from[0]));
      for (let j = 0; j < n; j++) {
        const v = j / n;
        const along = from[0] + (to[0] - from[0]) * v;
        const size = this.thick * Math.min(1, (along - old) / full, (last - along) / tip) * (1 - (age[i - 1]! + (age[i]! - age[i - 1]!) * v) / LASTS);
        const heart = Math.round(size * 0.7);
        if (heart < 1) continue;
        const [px, foot] = [Math.round(along), Math.round(from[1] + (to[1] - from[1]) * v)];
        const rim = size > 3 ? 1 : 0;
        if (rim) b.ink(GOLD, GLOW).rect(px, foot - heart - 2 * rim, 1, heart + 2 * rim);
        b.ink(LIGHT).rect(px, foot - heart - rim, 1, heart);
      }
    }
    r.batch.pen();
  }
}

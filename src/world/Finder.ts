import type { BicyclePhysics } from '../physics/BicyclePhysics.ts';
import { clamp01, lerp } from '../utils/Math.ts';
import type { Track } from './Track.ts';

/** She takes her place so many metres before he gets there: long before anybody can see it, and as late as the fall that might still move it. */
const EARLY = 200;
/** Metres either way that she may have to look for a place to stand. */
const ROAM = 60;
/** Metres of level pavement on either side of her, and metres that the flag of the best ride keeps from her. */
const ELBOW = 2.4;
const FLAG = 3;
/** Steeper than this nobody jumps up and down. */
const STEEP = 0.45;
/** Seconds the helmet is in the air. It goes up when he is so far away, and he picks it out of the air as he goes by. */
const TOSS = 0.36;
/** Where the helmet is as long as it is held up, in metres from the spot, and how far his head is above the middle of his ride. */
const HELD = { x: -1.8, y: 4.2 } as const;
const HEAD = 0.8;

/**
 * The neighbor who has found the helmet of his last ride. She stands on the pavement about where he lost it, holds it up, and throws it to him as he
 * comes by, however fast he is and however high he flies. Nothing of hers lies on the road, and nobody has to press anything.
 */
export class Finder {
  /** Where she stands, in metres. NaN as long as there is nobody. */
  x = NaN;
  /** Seconds since it left her hands. Below 0 while she still holds it. */
  thrown = -1;
  private lost = 0;

  /** `lost`: metres to where the last ride ended, 0 if there is nothing to be found. */
  reset(lost: number): void {
    this.lost = lost;
    this.x = NaN;
    this.thrown = -1;
  }

  /** He has it. */
  get caught(): boolean {
    return this.thrown >= TOSS;
  }

  /** `slid`: metres of the road that he has not ridden. True in the one step in which the helmet reaches him. */
  step(bike: BicyclePhysics, track: Track, slid: number, best: number, riding: boolean, dt: number): boolean {
    if (this.lost <= 0) return false;
    if (Number.isNaN(this.x)) {
      if (bike.cx > this.lost + slid - EARLY) this.x = this.place(track, this.lost + slid, best + slid);
      return false;
    }
    if (this.thrown < 0) {
      // Not to somebody who is lying on the road.
      if (!riding || bike.cx < this.x - Math.max(0, bike.vx) * TOSS) return false;
      this.thrown = 0;
    }
    const was = this.caught;
    this.thrown += dt;
    return this.caught && !was;
  }

  /** The nearest place where somebody can stand and be seen. In a hole that is its far side: he comes from the near one. */
  private place(track: Track, x: number, flag: number): number {
    // Where the street is steep all around, on the slope, and if it is full all around, behind something: anything is better than a hole.
    for (const [steep, full] of [[STEEP, false], [Infinity, false], [Infinity, true]] as const) {
      for (let d = 0; d < ROAM; d++) for (const at of [x + d, x - d]) if (Math.abs(at - flag) >= FLAG && this.free(track, at, steep, full)) return at;
    }
    return x;
  }

  private free(track: Track, x: number, steep: number, full: boolean): boolean {
    const { ground, features } = track;
    if (Math.abs(ground.slope(x)) > steep) return false;
    for (let d = -ELBOW; d <= ELBOW; d += ELBOW / 2) if (ground.isGap(x + d)) return false;
    // Whatever stands in front of the pavement, or hangs over it.
    return full || !features.some((f) => f.kind !== 'gap' && f.kind !== 'boundary' && f.kind !== 'metro' && f.kind !== 'roof' && f.kind !== 'tower' && x > f.x0 - ELBOW && x < f.x1 + ELBOW);
  }

  /** Where the helmet is in the air, in metres. It goes up at once, and comes down on him wherever he is by then. */
  flight(bike: { cx: number; cy: number }, road: number): { x: number; y: number } {
    const u = clamp01(this.thrown / TOSS);
    return { x: lerp(this.x + HELD.x, bike.cx, u ** 3), y: lerp(road + HELD.y, bike.cy + HEAD, u * u) + 2.4 * Math.sin(Math.PI * u) };
  }
}

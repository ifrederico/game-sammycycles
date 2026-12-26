import { BicyclePhysics, type RideInput } from '../physics/BicyclePhysics.ts';
import type { RideWorld } from '../physics/TerrainPhysics.ts';

const DT = 1 / 60;
/** Seconds a thumb may hold on for longer than it has to. */
const LONGER = 0.4;
/** Metres of air from which on that is no wheelie any more, but the beginning of a flip. */
const JUMP = 0.5;

/** Rides a moment ahead with the real physics, to see where a thumb would lead. Leaves no trace on the road. */
export class Scout {
  private readonly bike = new BicyclePhysics();
  private readonly input: RideInput = { dive: false, lean: 0, boost: false };

  private follow(from: BicyclePhysics): void {
    const to = this.bike as unknown as Record<string, unknown>;
    const src = from as unknown as Record<string, unknown>;
    for (const k in src) if (typeof src[k] === 'number' || typeof src[k] === 'boolean' || typeof src[k] === 'string') to[k] = src[k];
    this.bike.platform = from.platform;
    this.bike.loop = from.loop;
    this.bike.ghost = true;
    this.input.boost = from.boosting;
  }

  /**
   * Metres on one wheel for somebody who leans that way from `press` until `release` and keeps rolling all the while. 0 if the road does not let him, or
   * if whoever holds on for a little longer would go over a crest like that: there he turns over. A thumb that comes from the other button makes him hop.
   */
  wheels(from: BicyclePhysics, world: RideWorld, lean: -1 | 1, press: number, release: number): number {
    return Math.min(this.metres(from, world, lean, press, release, false), this.metres(from, world, lean, press, release, true));
  }

  private metres(from: BicyclePhysics, world: RideWorld, lean: -1 | 1, press: number, release: number, dive: boolean): number {
    this.follow(from);
    const { bike, input } = this;
    let metres = 0;
    for (let t = 0; t < release + LONGER; t += DT) {
      input.lean = t >= press ? lean : 0;
      input.dive = dive && t < press;
      bike.step(input, world, DT);
      if (bike.mode !== 'ground' && (t < release || bike.mode !== 'air' || bike.room > JUMP)) return 0;
      if (t < release) metres = Math.max(metres, bike.oneWheel);
    }
    return metres;
  }
}

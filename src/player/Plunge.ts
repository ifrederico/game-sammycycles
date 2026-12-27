import type { Session } from '../game/Session.ts';
import type { RidePose } from '../physics/BicyclePhysics.ts';
import { clamp, lerp } from '../utils/Math.ts';
import { STAGES } from '../world/Stages.ts';
import { type Feature, waterOf } from '../world/Track.ts';

/** What waits at the bottom: the stones of a street that has fallen in, the water of a cut through the quay, or the bay under a bridge. */
export type Deep = 'pit' | 'cut' | 'bay';

/** Metres from the road down to the stones that hide him. The ground shader heaps them up there (`bottom`). */
const STONES = 7.6;
/** The bay really lies further down, but there he would be out of the picture. */
const BAY = 9;
/** Metres below that at which his middle is when nothing of him sticks out any more, and at which he then waits. */
const UNDER = 1.6;
const WAITS = 3.4;
/** Metres from the far wall that he needs beside his bicycle, and m/s at which he gets there. */
const CLEAR = 3;
const YIELDS = 6;

/**
 * Whoever falls into a hole drops out of sight: behind the stones, or under water. This says where that is and when it has happened, so that he is never
 * drawn in front of the earth, and so that something down there can answer.
 */
export class Plunge {
  /** The hole that he is in or comes out of. */
  hole: Feature | null = null;
  deep: Deep = 'pit';
  /** Where in it he was seen last. */
  x = 0;
  /** Nothing of him is to be seen below this height, in metres. */
  floor = -Infinity;
  /** Seconds for which nothing at all has been seen of him. */
  gone = 0;
  /** Metres that he has given way. */
  private aside = 0;

  reset(): void {
    this.hole = null;
    this.floor = -Infinity;
    this.gone = 0;
    this.aside = 0;
  }

  /** `rises`: he is on his way out again. True in the picture in which the last of him disappears. */
  update(s: Session, pose: RidePose, rises: boolean, dt: number): boolean {
    const { bike, track } = s;
    if (!rises) {
      const hole = bike.platform || bike.mode === 'ground' ? undefined : track.features.find((f) => f.kind === 'gap' && f.data < 2 && f.x0 < pose.cx && f.x1 > pose.cx);
      if (!hole) {
        this.reset();
        return false;
      }
      this.hole = hole;
      // Below the edge he gives way to the far wall, by as much as he lies beside his bicycle, or his helmet would hang in front of the earth.
      const want = pose.cy < hole.y1 ? Math.max(0, pose.cx - hole.x1 + CLEAR) : 0;
      this.aside += clamp(want - this.aside, -YIELDS * dt, YIELDS * dt);
      pose.cx -= this.aside;
      this.x = pose.cx;
      this.deep = hole.data === 0 ? 'pit' : STAGES[track.legAt(hole.x0).stage]!.surface === 'bridge' ? 'bay' : 'cut';
      const { x0, x1, y0, y1 } = hole;
      this.floor = this.deep === 'cut' ? waterOf(hole) : this.deep === 'bay' ? Math.min(y0, y1) - BAY : lerp(y0, y1, (pose.cx - x0) / (x1 - x0)) - STONES;
    }
    const under = this.hole !== null && pose.cy < this.floor - UNDER;
    const now = under && this.gone === 0;
    this.gone = under ? this.gone + dt : 0;
    if (under) pose.cy = this.floor - WAITS;
    return now;
  }
}

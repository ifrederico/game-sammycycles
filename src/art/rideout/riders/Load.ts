import type { Tone } from '../../Figure.ts';
import type { Pose, Rig, V } from './Rig.ts';

/** What stands on the rack of a bicycle. */
/** For a spot that is needed for a moment. */
export const spot: V = { x: 0, y: 0, z: 0, X: 0, Y: 0 };

/** The rack behind the saddle, and where whatever stands on it has its middle. `up`: pixels above the rack. */
export const rack = (r: Rig, height: number, up: number, paint: Tone): V => {
  for (const s of [-1, 1]) {
    r.at(spot, s * 5, height, -2);
    const { X, Y } = spot;
    r.at(spot, s * 3, 16, 0);
    r.pen.limb(X, Y, spot.X, spot.Y, 1, 1, paint);
  }
  r.pen.lay();
  return r.at(spot, 0, height + up, -4);
};
/** How much something that stands on the bicycle slants. */
export const tilt = (p: Pose): number => Math.max(-0.9, Math.min(0.9, p.roll));

export const WICKER: Tone = [0x8a5a34, 0xc48a4c, 0xe8bc78];
export const MUSTARD: Tone = [0xd89a1e, 0xffd23f, 0xfff08a];

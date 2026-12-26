import type { Session } from '../game/Session.ts';
import type { RidePose } from '../physics/BicyclePhysics.ts';
import { BIKE } from '../physics/PhysicsConfig.ts';
import { clamp, wrapAngle } from '../utils/Math.ts';

/** A tyre presses a third of a pixel into the road rather than hovering over it by as much. */
const WEIGHT = 0.033;
/** Metres the road may rise or fall under one wheel, against a straight one, before that is an edge and not a bend. */
const EDGE = 0.8;
/** Metres to either side of an axle between which the slope under it is measured. */
const NEAR = 0.3;
/** Seconds until both wheels are down after one of them, and when he presses them down. */
const LANDING = 0.12;
const PRESSED = 0.06;

/**
 * Puts the bicycle one sees down on the road one sees. The physics know one point and one slope; two tyres need two points, or the back one
 * hovers over every crest, and after a landing both of them do until the bicycle has eased into its place.
 */
export const stand = (pose: RidePose, s: Session): void => {
  const { bike } = s;
  if (bike.mode !== 'ground') return;
  const m = Math.tan(bike.slopeAngle);
  // Square down from him to the road.
  const mid = pose.cx + BIKE.comHeight * Math.sin(bike.slopeAngle);
  const base = s.surfaceY(mid, pose.cy);
  const road = (x: number): number => {
    const straight = base + m * (x - mid);
    const y = s.surfaceY(x, pose.cy);
    return Math.abs(y - straight) < EDGE ? y : straight;
  };
  const down = BIKE.comHeight - BIKE.axleY;
  /** How far one tyre is off the road, there where the two are closest: on a slope that is beside the axle, and in a tight bowl a little higher up. */
  const room = (way: number): number => {
    const c = Math.cos(pose.angle);
    const n = Math.sin(pose.angle);
    const x = pose.cx + way * BIKE.axleX * c + down * n;
    const y = pose.cy + way * BIKE.axleX * n - down * c;
    const slope = Math.atan2(road(x + NEAR) - road(x - NEAR), 2 * NEAR);
    const beside = BIKE.axleY * Math.sin(slope);
    let least = Infinity;
    for (const o of [beside, beside - NEAR, beside + NEAR]) {
      if (Math.abs(o) < BIKE.axleY) least = Math.min(least, y - Math.sqrt(BIKE.axleY ** 2 - o * o) - road(x + o));
    }
    return least;
  };
  if (bike.tip === 0) {
    // Its springy turning is for the eye in the first moment of a landing. After that it would lift a wheel in every hollow.
    const askew = wrapAngle(pose.angle - bike.slopeAngle) * clamp(1 - bike.groundTime / (bike.diving ? PRESSED : LANDING), 0, 1);
    pose.angle = bike.slopeAngle;
    for (let i = 0; i < 2; i++) pose.angle -= ((room(1) - room(-1)) / (2 * BIKE.axleX)) * Math.cos(pose.angle);
    pose.angle += askew;
  }
  pose.cy -= clamp(Math.min(room(-1), room(1)) + WEIGHT, -0.8, 0.8);
};

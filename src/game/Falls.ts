import type { CrashCause } from '../physics/BicyclePhysics.ts';
import type { Session } from './Session.ts';

/** What went wrong, in as few words as fit over a tumbling rider. */
export const whyFell = (cause: CrashCause, s: Session): string => {
  const { bike, track } = s;
  if (cause === 'fall' || cause === 'wall') {
    if (bike.diving) return 'DIVED INTO THE GAP';
    // Whoever took off long before the edge was not slow, only unlucky with the landing.
    const gap = track.ground.spans.find((g) => g.gap && g.x1 > bike.cx - 3);
    return gap && bike.takeoffX < gap.x0 - 5 ? 'CAME DOWN IN THE GAP' : 'TOO SLOW FOR THE GAP';
  }
  // On the road and not out of the air: he has held the button up a hill until his arms gave way.
  if (cause === 'wobble') return bike.burden > 0 && bike.airTime === 0 ? 'HELD ON UPHILL' : 'ONE KNOCK TOO MANY';
  if (cause === 'back') return 'TOO FAR BACK';
  if (cause === 'over') return 'OVER THE HANDLEBARS';
  if (cause === 'flip') return Math.abs(bike.airTurn) > 2 ? 'FLIP NOT FINISHED' : bike.airTurn > 0 ? 'LEANED BACK TOO FAR' : 'LANDED ON THE NOSE';
  const curve = bike.platform ? bike.platform.curve : track.ground;
  return curve.slope(bike.cx) > 0.07 ? 'LANDED UPHILL' : 'CAME DOWN TOO HARD';
};

import type { RiderId } from '../../../rideout/Contract.ts';
import { TAU } from '../../../utils/Math.ts';
import type { Bike, Build, Pose } from './Rig.ts';

/**
 * The red light. Everybody has a foot on the road and his weight on it, and does what he does when there is nothing to do. The first drawing is how he stands,
 * the second is the small thing that is his.
 */
export interface Wait {
  /** The foot he stands on: -1 left, 1 right. 0: both stay on the pedals. */
  readonly foot: -1 | 0 | 1;
  readonly does: readonly [(p: Pose) => void, (p: Pose) => void];
  /** How many seconds before green he is done with it, and how long he stands like the second and like the first before that. Nobody counts like his neighbour. */
  readonly beat: readonly [ready: number, second: number, first: number];
  /** The hand that lets go of the bars in the second. What he brought along may be in it, and then he does without. */
  readonly busy?: -1 | 1;
}

/** Pixels from the ankle down to the road. */
const ANKLE = 5.5;
/** Off the saddle and onto one leg: the bicycle leans to that side, the hip is over the foot, the other foot waits on its pedal, and the bars turn a little. */
export const stands = (p: Pose, bike: Bike, build: Build, lean: number, w: Wait, n: number): void => {
  const s = w.foot;
  if (s) {
    const high = bike.seat[0] + build.hipR - 1 + (build.sits ? 3 : 11.5);
    p.hipY = Math.min(0, ANKLE + build.leg * 1.94 - high);
    p.roll = s * 0.13;
    p.yaw = s * 0.12;
    p.steer = s * 0.3;
    p.hipX = s * 1.5;
    p.hipTilt = -s * 0.1;
    p.lean = lean * 0.6;
    p.side = -s * 0.03;
    p.shrug = s * 0.09;
    // The first push comes from the foot that is up there already.
    p.crank = (s < 0 ? 0.13 : 0.35) * TAU;
    const [x, y] = [s * 7, ANKLE - high - p.hipY];
    if (s < 0) [p.kickL, p.klx, p.kly, p.klz, p.shoeL] = [1, x, y, -2, 'side'];
    else [p.kickR, p.krx, p.kry, p.krz, p.shoeR] = [1, x, y, -2, 'side'];
  }
  w.does[n ? 1 : 0](p);
};

const left = (p: Pose, x: number, y: number, z: number): void => { [p.left, p.lx, p.ly, p.lz] = [1, x, y, z]; };
const still = (): void => {};

export const WAIT: Readonly<Record<Exclude<RiderId, 'sammy'>, Wait>> = {
  // JUNIOR has music on.
  kid1: { foot: -1, does: [still, (p) => { p.headY = -3.5; p.headX = -1.5; p.turn = -0.35; p.side = 0.07; p.shrug = 0.1; }], beat: [0.3, 0.8, 1] },
  // MO is off before the light is: low over the bars, up on her toes.
  kid2: { foot: 1, does: [still, (p) => { p.lean = 0.75; p.hipX -= 1.5; p.hipY += 1.5; p.headY = -1; p.shoeR = 'heel'; p.roll = 0.07; }], beat: [0.45, 1.2, 0.9] },
  // ACE wants to know whether anybody else is any good.
  kid3: { foot: -1, does: [still, (p) => { p.turn = 2.1; p.twist = 0.3; p.shrug = 0.1; p.mood = 'grin'; }], beat: [1.2, 1.1, 1.3] },
  // BEANS loosens his neck, one side and the other.
  kid4: { foot: 1, does: [(p) => { p.headX = 1.5; p.side = 0.04; }, (p) => { p.headX = -3; p.headY = -1; p.side = -0.08; p.shrug = -0.16; }], beat: [0.75, 0.9, 1.1] },
  // BIG SOUND has the beat in her hips.
  boom: { foot: -1, does: [still, (p) => { p.hipX += 3.5; p.hipTilt = -0.12; p.side = -0.1; p.shrug = -0.12; p.turn = 0.3; p.headX = 1.5; }], beat: [0.35, 1, 1] },
  // NANA has waited for longer than this. The dog looks round, and she looks where he looks.
  nana: { foot: 1, does: [still, (p) => { p.turn = -2.05; p.mood = 'calm'; }], beat: [0.9, 1.1, 1.5] },
  // FRANK cannot turn his head without the rest of him.
  hotdog: { foot: -1, does: [(p) => { p.own = -3; }, (p) => { p.own = 7; p.turn = -2.05; p.mood = 'calm'; }], beat: [0.55, 1.1, 1.5] },
  // LIBERTY has stood in a harbour since 1886. Nothing moves but her head.
  liberty: { foot: 1, does: [(p) => { p.lean = 0.04; p.headY = 1; p.side = 0; }, (p) => { p.lean = 0.04; p.headY = 1; p.side = 0; p.turn = 2.05; p.mood = 'cool'; }], beat: [1.4, 1.2, 1.7] },
  // MR. WALL is late, and his watch agrees.
  suit: { foot: -1, busy: -1, does: [still, (p) => { left(p, -9, -3, -8); p.turn = -0.9; p.headY = -2; p.headX = -1; }], beat: [0.65, 1.2, 1] },
  // CHEF: a hat stands straight, or one is not a chef.
  chef: { foot: 1, busy: -1, does: [still, (p) => { left(p, -2.5, 20, -2); p.headY = -1; p.headX = 1; }], beat: [1.05, 0.9, 1.2] },
  // TURBO stands on both pedals without moving. It can be done.
  turbo: { foot: 0, does: [(p) => { p.lean = 0.95; p.roll = 0.05; p.yaw = 0.16; p.steer = 0.5; p.crank = 0.25 * TAU; }, (p) => { p.lean = 0.95; p.roll = -0.05; p.yaw = 0.16; p.steer = 0.62; p.hipX = 1.5; p.crank = 0.25 * TAU; p.side = 0.05; }], beat: [0.5, 1, 1.2] },
};

/** Which drawing shows him at `t`, in seconds from green and negative before it. `hand`: the one with something in it, or 0. `nods`: whether it is his turn or not. */
export const waitOf = (who: RiderId, t: number, hand: -1 | 0 | 1, nods = false): number => {
  if (who === 'sammy') return 0;
  const { beat, busy } = WAIT[who];
  if (nods) return busy === hand ? 0 : 1;
  // Counted back from green: when the light changes everybody has his hands on the bars and looks ahead.
  const [ready, second, first] = beat;
  const left = -t - ready;
  return left > 0 && busy !== hand && left % (second + first) < second ? 1 : 0;
};

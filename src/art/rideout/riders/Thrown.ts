import type { Hand, PoseId } from '../../../rideout/Contract.ts';
import type { Pose, Rig } from './Rig.ts';
import { mirrored, puppet, type Puppet, type Reach } from './Puppet.ts';

/**
 * Knocked off the line, seen from behind: the shoulders go one way, the bicycle goes the other way under them. Every drawing is made for a knock to the
 * left: there the right hand keeps the bars and the left foot its pedal; for a knock to the right all of it is mirrored.
 */
export interface Thrown extends Omit<Puppet, 'armR' | 'legL'> {
  /** How far the elbow of the hand on the bars and the knee over the pedal stick out. */
  readonly elbow: number;
  readonly knee: number;
}

/** The bicycle of such a drawing: `roll` and `yaw` as for a knock to the left, `bx` how far it has gone to the right. */
export const slides = (p: Pose, s: -1 | 1, roll: number, yaw: number, steer: number, bx: number): void => {
  p.roll = -s * roll;
  p.yaw = -s * yaw;
  p.steer = -s * steer;
  p.bx = -s * bx;
  // The foot that stays has all his weight on it.
  p.crank = s < 0 ? 0.2 : Math.PI + 0.2;
};

/** Puts the joints there. */
export const thrown = (r: Rig, s: -1 | 1, d: Thrown): void => {
  const left = s < 0;
  const grip = left ? r.gripR : r.gripL;
  const pedal = left ? r.pedalL : r.pedalR;
  const at = (X: number, Y: number, bend: number): Reach => [(X - r.cx) * -s, r.cy - Y, bend];
  const { elbow, knee, ...rest } = d;
  const whole: Puppet = { ...rest, armR: at(grip.X, grip.Y, elbow), legL: at(pedal.X, pedal.Y - 5, knee) };
  puppet(r, left ? whole : mirrored(whole));
};

/** What he fights with is in his right hand. Knocked to the right, that hand has let go and is busy: it goes over to the one on the bars. */
export const OTHER: readonly Partial<Hand>[] = [{ x: -32, y: 34, flip: true }, { x: -28, y: 42, flip: true }];

/** For a blow the pedals are level: he stands on both feet. Into a bend with a back like a door. */
export const feet = (p: Pose, pose: PoseId): void => {
  if (pose === 'swingL' || pose === 'swingR') p.crank = Math.PI / 2;
  // Broad backs lean less, or they would hide the hand of the outer arm.
  if (pose === 'leanL' || pose === 'leanR') [p.side, p.lean, p.hipX] = [p.side * 0.45, p.lean * 0.8, p.hipX * 0.5];
};

/**
 * Both hands on the grips, and both of them to be seen. On the side where the bars come close, the forearm runs away from us: without the fist below the elbow and
 * clear of his ribs that arm would end in the air. The grip goes with the hand.
 */
export const grasps = (r: Rig, p: Pose, pose: PoseId, n: number): void => {
  const bend = pose === 'leanL' || pose === 'leanR';
  const up = pose === 'wheel' && n < 2;
  if (!bend && !up && pose !== 'ride' && pose !== 'coast' && pose !== 'wait') return;
  for (const s of [-1, 1] as const) {
    if ((s < 0 ? p.left : p.right) >= 0.5) continue;
    const [sh, el, ha, g] = s < 0 ? [r.shL, r.elL, r.haL, r.gripL] : [r.shR, r.elR, r.haR, r.gripR];
    // Into a bend the outer elbow goes out and up; the inner arm is stretched, and seen anyway.
    const outer = bend && s === (pose === 'leanL' ? 1 : -1);
    if (bend && !outer) continue;
    // The arm that is stretched already stays as it is: long on one side, bent on the other, that is what pedalling looks like.
    if (!bend && !up && s * (ha.X - sh.X) >= 9 && ha.Y - sh.Y >= 12) continue;
    const x = s * Math.max(s * ha.X, s * sh.X + (up ? 12 : outer ? 10 : 9));
    const y = up ? Math.max(ha.Y, sh.Y + 5) : Math.max(ha.Y, Math.max(sh.Y + 7, el.Y + (outer ? 0 : 7)));
    if (up) [el.X, el.Y] = [s * Math.min(s * el.X, s * x - 3), Math.max(el.Y, (sh.Y + y) / 2 + 2)];
    else [el.X, el.Y] = [s * Math.max(s * el.X, s * x + 3.5), outer ? Math.min(el.Y, sh.Y + 0.5) : el.Y];
    g.X += x - ha.X;
    g.Y += y - ha.Y;
    [ha.X, ha.Y] = [x, y];
  }
};

/** Up on the back wheel: the frame stands nearly upright, and he stands long and proud above it. `n` as in `wheel`: coming up, balanced, too far. */
export const rears = (p: Pose, n: number): void => {
  p.pitch = [0.5, 1.1, 1.3][n]!;
  p.roll = [0.04, 0.05, -0.1][n]!;
  p.yaw = [0.05, 0.08, -0.12][n]!;
  p.steer = [0.1, 0.2, -0.3][n]!;
  p.hipX = [0, 0, 2][n]!;
  p.hipY = [5, 13, 10][n]!;
  p.lean = [0.35, 0.06, -0.1][n]!;
  p.side = [0, -0.03, 0.12][n]!;
  p.headX = 0;
  p.shoeL = p.shoeR = 'heel';
  // The cranks have come up with the frame: like this both feet are close together over the wheel.
  p.crank = [1.1, 0.45, 0.3][n]!;
};

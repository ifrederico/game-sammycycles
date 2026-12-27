import type { Hand, PoseId } from '../../../rideout/Contract.ts';
import { PIVOT, createStroke, stroke } from '../../../rideout/Stroke.ts';
import { TAU } from '../../../utils/Math.ts';
import { Atlas } from '../../Atlas.ts';
import { Bitmap } from '../../Bitmap.ts';
import { drawLinzer } from '../../LinzerArt.ts';
import { Pen } from './Pen.ts';
import { Rig, createPose, type Bike, type Build, type Clothes, type Pose } from './Rig.ts';
import { stands, type Wait } from './Wait.ts';

/** Somebody in the ride-out: a bicycle, a build, clothes, and drawings of his own for everything that makes him who he is. */
export interface Cast {
  readonly bike: Bike;
  readonly build: Build;
  readonly clothes: Clothes;
  /** The reflector under the saddle, unless something hides it. */
  readonly lamp?: boolean;
  /** How he sits when nothing happens: radians forward, and how much he bobs. */
  readonly lean: number;
  readonly bob?: number;
  /** What he does at the red light. */
  readonly wait: Wait;
  /** His own idea of a pose, after everybody else's. */
  readonly pose?: (p: Pose, pose: PoseId, n: number) => void;
  /** Hidden behind him: what blows about on the far side. */
  readonly under?: (r: Rig, p: Pose) => void;
  readonly body: (r: Rig, p: Pose) => void;
  readonly head: (r: Rig, p: Pose) => void;
  /** On the rack, between him and us. It stays with the bicycle. */
  readonly load?: (r: Rig, p: Pose) => void;
  /** A whole drawing of his own, from the empty canvas to the last line: for hits, falls and whatever nobody else does like that. False = drawn as usual. */
  readonly scene?: (r: Rig, p: Pose, pose: PoseId, n: number) => boolean;
  /** Moves single joints on the canvas after everything has been put in its place; weapons follow the hand. */
  readonly pins?: (r: Rig, p: Pose, pose: PoseId, n: number) => void;
  /** Holds a weapon in another way than everybody else: which of its drawings, and whether that is mirrored. */
  readonly holds?: (pose: PoseId, n: number) => Partial<Hand> | null;
  /** In his trick there is something of his own in his left hand already. */
  readonly full?: boolean;
  /** On top of everything. */
  readonly extra?: (r: Rig, p: Pose, pose: PoseId, n: number) => void;
}

const W = 168;
const H = 144;
export const AX = 84;
export const AY = 132;

/** Into a bend: the bicycle first, his hips hang inside it, his head stays level. */
const bends = (p: Pose, k: number): void => {
  p.roll = k * 0.5;
  p.yaw = k * 0.34;
  p.steer = k * 0.12;
  p.hipX = k * 4.5;
  p.hipY -= Math.abs(k) * 2;
  p.hipTilt = k * 0.4;
  p.side = k * 0.3;
  p.shrug = -k * 0.2;
  p.twist = k * 0.25;
  p.turn = k * 0.5;
  p.headX = -k * 1.5;
  // From level pedals the inner foot comes up, its knee points the way, and he stands on the outer leg.
  const m = Math.abs(k);
  p.crank = (k > 0 ? 0 : Math.PI) + (m > 0.7 ? 0 : (k > 0 ? 1 : -1) * (TAU / 8));
  if (k > 0) p.kneeR = 1.45 + 0.55 * m;
  else p.kneeL = 1.45 + 0.55 * m;
};

const hand = (p: Pose, s: -1 | 1, off: number, x: number, y: number, z: number): void => {
  if (s < 0) [p.left, p.lx, p.ly, p.lz] = [off, -x, y, z];
  else [p.right, p.rx, p.ry, p.rz] = [off, x, y, z];
};
const foot = (p: Pose, s: -1 | 1, x: number, y: number, z: number, shoe: Pose['shoeL']): void => {
  if (s < 0) [p.kickL, p.klx, p.kly, p.klz, p.shoeL] = [1, -x, y, z, shoe];
  else [p.kickR, p.krx, p.kry, p.krz, p.shoeR] = [1, x, y, z, shoe];
};

/** The bicycle on its side, `u` of the way there. */
const lies = (p: Pose, s: -1 | 1, u: number, x: number): void => {
  p.roll = -s * 1.02 * u;
  p.yaw = -s * 0.86 * u;
  p.bx = -s * x;
};

const beat = createStroke();
/** Pedalling and rolling, as `Stroke` says. `bob`: how much of it is his. */
const rides = (p: Pose, pedal: number, push: number, seated: number, bob: number): void => {
  const k = stroke(pedal, push, 0, beat, seated);
  p.crank = pedal * TAU;
  p.roll = k.roll * bob;
  p.hipX = k.hipX * bob;
  // Between two drawings nobody may drop as far as somebody who sinks down slowly.
  p.hipY = push ? k.hipY : k.hipY * 0.6;
  p.hipZ = push ? k.hipZ : k.hipZ * 0.6;
  p.hipTilt = k.hipTilt * bob;
  p.lean += k.lean;
  p.side = k.side * bob;
  p.twist = k.twist * bob;
  p.shrug = k.shrug * bob;
  p.headX = k.headX * bob;
  p.headY = push ? k.headY : 1;
};

/** Radians a bicycle swings at least, or nobody sees it at the size they have on the street; and of somebody in the saddle. */
const SWING = 0.148;
const ROCK = 0.06;
const swings = (p: Pose, c: Cast): void => {
  const least = (c.build.sits ? ROCK : SWING) * Math.cos(p.crank);
  const was = Math.sin(p.roll);
  if (Math.abs(p.roll) < Math.abs(least)) p.roll = least;
  const is = Math.sin(p.roll);
  p.bx = -is * PIVOT;
  p.hipX += (was - is) * c.bike.seat[0] - p.bx;
  // The knee on its way over the top goes out a little.
  p.kneeR += 0.1 * Math.max(0, Math.cos(p.crank));
  p.kneeL += 0.1 * Math.max(0, -Math.cos(p.crank));
};

/** What everybody does, before anybody does it in a way of his own. */
export const poseOf = (c: Cast, pose: PoseId, n: number): Pose => {
  const p = createPose();
  const bob = c.bob ?? 1;
  p.lean = c.lean;
  p.crank = 0.6;
  p.spin = n * 0.9;
  const s = pose.endsWith('L') ? -1 : 1;
  switch (pose) {
    case 'ride':
      rides(p, n / 8, 1, c.build.sits ? 1 : 0, bob);
      break;
    case 'coast':
      rides(p, n ? 0.75 : 0.25, 0, c.build.sits ? 1 : 0, bob);
      break;
    case 'leanL':
    case 'leanR':
      bends(p, s * (n ? 0.95 : 0.45));
      break;
    case 'wheel': {
      // The wheel stands under the middle of him, the frame nearly upright over it, and he on top, long and proud.
      const k = [0.45, 1, 1.25][n]!;
      p.pitch = [0.42, 0.9, 1.12][n]!;
      p.roll = [0.03, 0.05, 0.1][n]!;
      // The front wheel looks out beside his hip, or nobody would know that it is up there.
      p.yaw = 0.32 * k;
      p.steer = 0.3 * k;
      p.crank = 0.25 * TAU;
      p.hipX = -k;
      p.hipZ = -4 * k;
      p.lean = c.lean * (1 - 0.8 * Math.min(1, k));
      p.side = [0, -0.02, -0.12][n]!;
      p.turn = -0.2 * k;
      if (n === 2) {
        p.turn = -2.05;
        p.twist = -0.3;
        p.mood = 'oh';
      }
      break;
    }
    case 'trick':
      // Straight up over the wheel, and a leg swings out for balance: to the left, to the right.
      p.pitch = 0.9;
      p.crank = 0.25 * TAU;
      p.roll = n ? -0.06 : 0.06;
      p.steer = 0.2;
      p.hipY = 3;
      p.lean = 0.1;
      p.side = n ? -0.08 : 0.08;
      foot(p, n ? 1 : -1, 17, -15, 3, 'side');
      break;
    case 'swingL':
    case 'swingR':
      p.mood = 'angry';
      if (n === 0) {
        hand(p, s, 1, 13, 15, -5);
        p.side = -s * 0.2;
        p.shrug = -s * 0.26;
        p.twist = s * 0.4;
        p.roll = s * 0.08;
        p.hipX = -s * 1.5;
        p.turn = s * 2.68;
      } else if (n === 1) {
        hand(p, s, 1, 23, 7, 2);
        p.lean = c.lean + 0.15;
        p.side = s * 0.32;
        p.shrug = s * 0.06;
        p.twist = -s * 0.3;
        p.roll = -s * 0.12;
        p.hipX = s * 2;
        p.turn = s * 2.68;
        p.mood = 'grit';
      } else {
        hand(p, s, 1, 15, -11, 6);
        p.side = s * 0.2;
        p.shrug = s * 0.22;
        p.twist = -s * 0.5;
        p.roll = -s * 0.05;
        p.hipX = s;
        p.turn = s * 0.85;
      }
      break;
    case 'hitL':
    case 'hitR': {
      const k = n ? 0.6 : 1;
      p.roll = s * 0.36 * k;
      p.yaw = s * 0.32 * k;
      p.side = s * 0.5 * k;
      p.shrug = s * 0.2 * k;
      p.hipX = s * 5 * k;
      p.headX = s * 3 * k;
      p.headY = -2 * k;
      p.turn = -s * 2.72;
      p.mood = n ? 'grit' : 'oh';
      const o = -s as -1 | 1;
      hand(p, o, 1, n ? 16 : 17, n ? 3 : 10, -2);
      foot(p, o, n ? 17 : 19, n ? -17 : -12, 4, 'side');
      break;
    }
    case 'fall': {
      p.free = true;
      p.mood = 'oh';
      p.front = n > 0;
      p.turn = n ? Math.PI - 0.25 : 2.7;
      lies(p, 1, [0.35, 0.8, 1, 1][n]!, [-4, -16, -20, -20][n]!);
      p.hipX = [8, 9, 7, 6][n]!;
      p.hipY = [44, 37, 9, 6.5][n]!;
      p.lean = [0.4, 0.1, -0.1, -0.1][n]!;
      p.side = [0.35, 0.5, 0.15, -0.08][n]!;
      const face = n ? -1 : 1;
      hand(p, -1, 1, [15, 16, 14, 13][n]!, [13, 12, 14, -10][n]!, 0);
      hand(p, 1, 1, [16, 15, 16, 13][n]!, [6, 14, 10, -10][n]!, 0);
      const shoe = n ? 'sole' : 'heel';
      foot(p, -1, [8, 12, 11, 10][n]!, [-20, -3, 9, -2][n]!, face * 15, shoe);
      foot(p, 1, [13, 14, 13, 11][n]!, [-14, -9, 13, -2][n]!, face * 15, shoe);
      break;
    }
    case 'sit':
      p.free = p.front = true;
      lies(p, 1, 1, -20);
      p.hipX = 6;
      p.hipY = 6.5;
      p.lean = -0.1;
      p.side = n ? 0.05 : -0.05;
      p.turn = Math.PI - 0.22;
      p.mood = 'angry';
      hand(p, -1, 1, 13, -10, 2);
      hand(p, 1, 1, n ? 15 : 11, n ? 12 : 17, -4);
      foot(p, -1, 10, -2, -20, 'sole');
      foot(p, 1, 11, -2, -20, 'sole');
      break;
    case 'cheer':
      hand(p, 1, 1, n ? 16 : 13, n ? 18 : 21, -1);
      p.shrug = -0.2;
      p.lean = 0.12;
      p.hipY = n;
      p.turn = 2.85;
      p.headX = -1.5;
      p.mood = 'joy';
      break;
    case 'wobble': {
      // The bars go one way and he goes the other one, and the foot that is too high up to help has come off its pedal.
      const k = n ? -1 : 1;
      p.roll = k * 0.2;
      p.yaw = k * 0.3;
      p.steer = -k * 0.55;
      p.hipX = -k * 3;
      p.side = -k * 0.3;
      p.shrug = k * 0.22;
      p.twist = -k * 0.2;
      p.headX = -k * 2;
      p.turn = -k * 0.4;
      p.crank = k > 0 ? 0.25 * TAU : 0.75 * TAU;
      p.mood = 'oh';
      foot(p, k > 0 ? -1 : 1, 18, -14, 3, 'side');
      break;
    }
    case 'eat':
      hand(p, -1, 1, -1, n - 8, -7);
      p.lean = 0.08;
      p.turn = -2.7;
      p.mood = 'bliss';
      break;
  }
  c.pose?.(p, pose, n);
  if (pose === 'wait') stands(p, c.bike, c.build, c.lean, c.wait, n);
  if (pose === 'ride') swings(p, c);
  return p;
};

/** Where a rider holds what he has in his hand. `other`: he carries it in his left one. A blow comes from the side it goes to, whatever that says, unless it is only a `fist`. */
export const gripOf = (c: Cast, pose: PoseId, n: number, r: Rig, other = false, fist = false): Hand => {
  const p = poseOf(c, pose, n);
  r.place(c.bike, c.build, p);
  c.pins?.(r, p, pose, n);
  const swings = !fist && (pose === 'swingL' || pose === 'swingR');
  const left = swings ? pose === 'swingL' : other && !(pose === 'trick' && c.full);
  const h = left ? r.haL : r.haR;
  return { x: Math.round(h.X - r.cx), y: Math.round(r.cy - h.Y), k: swings ? ([0, 3, 4] as const)[n]! : 1, flip: left, behind: !swings && pose !== 'cheer', ...(fist && pose.startsWith('swing') ? null : c.holds?.(pose, n)) };
};

let sweets: Atlas | null = null;
/** The one linzer there is, from the baker's own drawings. */
const linzer = (r: Rig, x: number, y: number, name: string): void => {
  if (!sweets) drawLinzer((sweets = new Atlas(512, 1024)));
  sweets.pack();
  const s = sweets.get(name);
  for (let j = 0; j < s.h; j++) {
    for (let i = 0; i < s.w; i++) {
      const c = sweets.bmp.get(s.u + i, s.v + j);
      if (c >= 0) r.pen.dot(Math.round(x) - s.ax + i, Math.round(y) - s.ay + j, c);
    }
  }
  r.pen.lay();
};

const stage = new Bitmap(W, H);
let rig: Rig | null = null;
export const rigFor = (): Rig => (rig ??= new Rig(new Pen(stage), AX, AY));

/** One drawing of somebody. The canvas is used again for the next one, unless it is drawn with a rig of its own. */
export const paintRider = (c: Cast, pose: PoseId, n: number, r = rigFor()): Bitmap => {
  const p = poseOf(c, pose, n);
  r.pen.begin();
  r.place(c.bike, c.build, p);
  c.pins?.(r, p, pose, n);
  if (c.scene?.(r, p, pose, n)) {
    r.pen.outline();
    return r.pen.bmp;
  }
  const { clothes: k } = c;
  const line = k.sleeve[0];
  if (p.free) {
    r.bikeFront();
    r.bikeFrame();
    r.bikeBack(c.lamp);
    c.load?.(r, p);
    c.under?.(r, p);
    if (!p.front) {
      r.leg(true, k);
      r.leg(false, k);
    }
    c.body(r, p);
    r.arm(true, k, line);
    r.arm(false, k, line);
    c.head(r, p);
    if (p.front) {
      r.leg(true, k);
      r.leg(false, k);
    }
  } else {
    c.under?.(r, p);
    r.bikeFront();
    // Whatever arm is off the bars is on our side of him.
    if (p.left < 0.5) r.arm(true, k, line);
    if (p.right < 0.5) r.arm(false, k, line);
    r.bikeFrame();
    r.leg(true, k);
    r.leg(false, k);
    r.bikeBack(c.lamp);
    c.body(r, p);
    if (p.left >= 0.5 && pose !== 'eat') r.arm(true, k, line);
    if (p.right >= 0.5) r.arm(false, k, line);
    c.head(r, p);
    if (pose === 'eat') r.arm(true, k, line, false);
    c.load?.(r, p);
    if (pose === 'eat') {
      linzer(r, r.haL.X + 1, r.haL.Y - 7, n ? 'linzer-bite-0' : 'linzer-0');
      r.fist(true, k);
    }
  }
  c.extra?.(r, p, pose, n);
  r.pen.outline();
  return r.pen.bmp;
};

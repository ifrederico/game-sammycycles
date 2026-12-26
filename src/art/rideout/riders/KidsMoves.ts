import { TAU } from '../../../utils/Math.ts';
import type { PoseId } from '../../../rideout/Contract.ts';
import type { Tone } from '../../Figure.ts';
import type { Cast } from './Cast.ts';
import { createPose, type Pose, type Rig } from './Rig.ts';

/**
 * What the four kids do that nobody else does: how each of them rides the back wheel, strikes, takes a blow, comes off and sits there. A move only
 * says what is different from sitting still on the bicycle. Everything to one side is drawn for the right and turned round for the left.
 */
type Part = 'front' | 'frame' | 'back' | 'body' | 'head' | 'armL' | 'armR' | 'legL' | 'legR';
export type Draw = (r: Rig, p: Pose) => void;
export type Move = Partial<Pose> & {
  /** From the back to the front, if the usual order will not do. */
  readonly order?: readonly (Part | Draw)[];
};
export type Moves = {
  readonly wheel: readonly [Move, Move, Move];
  readonly trick: readonly [Move, Move];
  readonly swing: readonly [Move, Move, Move];
  readonly hit: readonly [Move, Move];
  readonly fall: readonly [Move, Move, Move, Move];
  readonly sit: readonly [Move, Move];
  readonly cheer: readonly [Move, Move];
  readonly eat: readonly [Move, Move];
};

const SIDED: Readonly<Record<string, keyof Moves>> = { swingL: 'swing', swingR: 'swing', hitL: 'hit', hitR: 'hit' };
const moveOf = (m: Moves, pose: PoseId, n: number): Move | undefined => (m as Partial<Record<string, readonly Move[]>>)[SIDED[pose] ?? pose]?.[n];

/** The same from the other side. */
const turnRound = (p: Pose): void => {
  for (const k of ['roll', 'yaw', 'steer', 'bx', 'hipX', 'hipTilt', 'side', 'twist', 'shrug', 'turn', 'headX'] as const) p[k] = -p[k];
  [p.left, p.lx, p.ly, p.lz, p.right, p.rx, p.ry, p.rz] = [p.right, -p.rx, p.ry, p.rz, p.left, -p.lx, p.ly, p.lz];
  [p.kickL, p.klx, p.kly, p.klz, p.kickR, p.krx, p.kry, p.krz] = [p.kickR, -p.krx, p.kry, p.krz, p.kickL, -p.klx, p.kly, p.klz];
  [p.shoeL, p.shoeR] = [p.shoeR, p.shoeL];
  [p.kneeL, p.kneeR] = [p.kneeR, p.kneeL];
  p.crank = Math.PI - p.crank;
};

/** Hands and feet that go somewhere, written shortly. Sideways, up and away from us, from the shoulder or the hip. */
export const L = (x: number, y: number, z = 0): Partial<Pose> => ({ left: 1, lx: x, ly: y, lz: z });
export const R = (x: number, y: number, z = 0): Partial<Pose> => ({ right: 1, rx: x, ry: y, rz: z });
export const FL = (x: number, y: number, z: number, shoeL: Pose['shoeL']): Partial<Pose> => ({ kickL: 1, klx: x, kly: y, klz: z, shoeL });
export const FR = (x: number, y: number, z: number, shoeR: Pose['shoeR']): Partial<Pose> => ({ kickR: 1, krx: x, kry: y, krz: z, shoeR });
/** On the back wheel, which stands under him, the front wheel up and off to one side. */
export const up = (pitch: number, roll: number, yaw: number, steer: number): Partial<Pose> => ({ pitch, roll, yaw, steer });

/** How somebody pedals: how much of the swing, of the bobbing and of the shoulders is his; how much higher he stands; how far his knees open. */
export interface Gait {
  readonly swing: number;
  readonly bounce: number;
  readonly shoulders: number;
  readonly tall: number;
  readonly knees: number;
}
export const posing = (m: Moves, lean: number, g: Gait): NonNullable<Cast['pose']> => (p, pose, n) => {
  if (pose === 'ride' || pose === 'coast') {
    const twice = Math.cos(2 * p.crank);
    const beat = pose === 'ride' ? 1 : 0;
    p.roll *= g.swing;
    p.hipX *= g.swing;
    p.hipY += g.tall + twice * (g.bounce - 1) * beat;
    // Whoever bounces takes his head along, a little late.
    p.headY += Math.cos(2 * p.crank - 1) * (g.bounce - 1) * 0.5 * beat;
    p.side *= g.shoulders;
    p.shrug *= g.shoulders;
    p.twist *= g.shoulders;
    p.kneeL = p.kneeR = g.knees;
    return;
  }
  const o = moveOf(m, pose, n);
  if (!o) return;
  Object.assign(p, createPose(), { lean, crank: 0.25 * TAU, spin: n * 0.9 }, o);
  if (pose === 'swingL' || pose === 'hitL') turnRound(p);
};

/** Draws a move that has an order of its own. */
export const staging = (m: Moves, who: () => Cast): NonNullable<Cast['scene']> => (r, p, pose, n) => {
  const o = moveOf(m, pose, n);
  if (!o?.order) return false;
  const c = who();
  const { clothes: k } = c;
  for (const part of o.order) {
    if (typeof part === 'function') part(r, p);
    else if (part === 'front') r.bikeFront();
    else if (part === 'frame') r.bikeFrame();
    else if (part === 'back') r.bikeBack(c.lamp);
    else if (part === 'body') c.body(r, p);
    else if (part === 'head') c.head(r, p);
    else if (part === 'armL' || part === 'armR') r.arm(part === 'armL', k, k.sleeve[0]);
    else r.leg(part === 'legL', k);
  }
  return true;
};

/** Puts a knee somewhere, from its hip: for a leg that is folded towards us, which no joint can guess. */
export const knee = (left: boolean, x: number, y: number): Draw => (r) => {
  const [h, k] = left ? [r.hipL, r.knL] : [r.hipR, r.knR];
  k.X = h.X + x;
  k.Y = h.Y - y;
};
export const BIKE = ['front', 'frame', 'back'] as const;

// ------------------------------------------------------------------ what a slide leaves behind

const PUFF: Tone = [0xa58e8c, 0xd2b7a6, 0xf0dcc4];
/** Dust, from the middle of each puff: right of the back wheel, above the road, how big. */
export const dust = (...at: readonly (readonly [x: number, y: number, r: number])[]): Draw => (r) => {
  for (const [x, y, q] of at) r.pen.ball(r.cx + x, r.cy - y, q, q * 0.8, PUFF, 0.35, -0.5);
  r.pen.lay();
};
/** The music goes on. */
export const note = (x: number, y: number, two = false): Draw => (r) => {
  const rows = two ? ['.eeeee', '.eeeee', '.e...e', '.e...e', 'ee..ee', 'ee..ee'] : ['..ee.', '..e.e', '..e..', 'eee..', 'eee..'];
  r.pen.art(r.cx + x, r.cy - y, rows, { e: 0xf4e5c3 });
  r.pen.lay();
};

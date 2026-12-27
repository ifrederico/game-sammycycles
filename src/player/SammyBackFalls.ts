import type { Mood } from '../art/rideout/riders/Globe.ts';
import type { Pose, Rig, Shoe } from '../art/rideout/riders/Rig.ts';
import { clamp01 } from '../utils/Math.ts';

type Two = readonly [x: number, y: number];
type Three = readonly [x: number, y: number, z: number];

/**
 * A moment of a fall. `t`: 0..1 off the bicycle, 1..2 on the road, 2..3 up and into the saddle again. What is not said stays as it was. Pixels, x to the
 * right, y up from the road; hands from the shoulders, feet from the hips. All of it is written down for a fall to the right.
 */
interface Key {
  readonly t: number;
  /** How he gets here: gathering speed, losing it, or both. */
  readonly go?: 'in' | 'out';
  readonly hip?: Three;
  readonly tilt?: number;
  readonly lean?: number;
  readonly side?: number;
  readonly twist?: number;
  readonly shrug?: number;
  readonly turn?: number;
  readonly head?: Two;
  /** How far the helmet has slid round his head. */
  readonly askew?: number;
  readonly lh?: Three;
  readonly rh?: Three;
  readonly lf?: Three;
  readonly rf?: Three;
  /** His knees, from the hips, for as much as `knees` says: 0 leaves them where legs bend by themselves. */
  readonly lk?: Three;
  readonly rk?: Three;
  readonly knees?: number;
  /** His hands on the bars: 1, and off them: 0. */
  readonly hold?: number;
  /** Metres the bicycle is ahead of him, and pixels it is beside and above its place there. */
  readonly away?: number;
  readonly bike?: Two;
  readonly pitch?: number;
  readonly roll?: number;
  readonly yaw?: number;
  readonly steer?: number;
  // What changes from one picture to the next.
  /** Still sits on it, as far as drawing is concerned. */
  readonly on?: boolean;
  readonly front?: boolean;
  /** Legs on our side of him. */
  readonly near?: boolean;
  /** The bicycle on our side of him. */
  readonly over?: boolean;
  readonly shoes?: readonly [Shoe, Shoe];
  /** Which leg lies on top of the other. */
  readonly top?: 'l' | 'r';
  /** Hands with their fingers spread. */
  readonly open?: boolean;
  readonly mood?: Mood;
}

/** Places in a row of numbers. */
const N = { hip: 0, tilt: 3, lean: 4, side: 5, twist: 6, shrug: 7, turn: 8, head: 9, askew: 11, lh: 12, rh: 15, lf: 18, rf: 21, hold: 24, away: 25, bike: 26, pitch: 28, roll: 29, yaw: 30, steer: 31, lk: 32, rk: 35, knees: 38 } as const;
const SIZE = 39;

interface Story {
  readonly keys: readonly Key[];
  readonly rows: readonly Float64Array[];
  readonly flags: readonly Required<Pick<Key, 'on' | 'front' | 'near' | 'over' | 'shoes' | 'mood' | 'open' | 'top'>>[];
}

const story = (keys: readonly Key[]): Story => {
  let row = new Float64Array(SIZE);
  let flag: Story['flags'][number] = { on: false, front: false, near: false, over: false, shoes: ['heel', 'heel'], mood: 'oh', open: false, top: 'r' };
  const rows: Float64Array[] = [];
  const flags: Story['flags'][number][] = [];
  for (const k of keys) {
    row = row.slice();
    for (const [name, at] of Object.entries(N)) {
      const v = k[name as keyof typeof N];
      if (typeof v === 'number') row[at] = v;
      else v?.forEach((n, i) => { row[at + i] = n; });
    }
    flag = { on: k.on ?? flag.on, front: k.front ?? flag.front, near: k.near ?? flag.near, over: k.over ?? flag.over, shoes: k.shoes ?? flag.shoes, mood: k.mood ?? flag.mood, open: k.open ?? flag.open, top: k.top ?? flag.top };
    rows.push(row);
    flags.push(flag);
  }
  return { keys, rows, flags };
};

/**
 * Off the back wheel. Too far; the arms get longer and longer; the bicycle shoots out from under him. He sits down, slides after it with his legs
 * stretched out, and it rolls on alone, thinks about it, and tips over in front of him.
 */
const BACK = story([
  { t: 0, hip: [-6, 30, 0], on: true, lean: -0.7, hold: 1, pitch: 1.4, roll: 0.35, yaw: 0.12, lf: [-10, -10, 12], rf: [9, -8, 12], turn: -0.2 },
  { t: 0.14, hip: [-10, 24, -4], lean: -0.95, side: -0.3, tilt: -0.2, head: [0, -1], pitch: 1.75, roll: 0.42, yaw: 0.2, bike: [2, 0], lf: [-14, 5, 14], rf: [12, 8, 14], shoes: ['toe', 'toe'] },
  { t: 0.3, go: 'out', on: false, hip: [-13, 19, 0], lean: -0.8, side: -0.36, head: [0, -2], pitch: 1.1, roll: 0.3, yaw: 0.35, bike: [17, 6], away: 0.25, lf: [-16, 12, 12], rf: [14, 14, 12] },
  { t: 0.38, hold: 0, hip: [-14, 14, 0], pitch: 0.7, away: 0.6, bike: [22, 5], lh: [-4, 18, 8], rh: [17, 14, 8], open: true, lf: [-20, 12, 12], rf: [19, 13, 12] },
  // Down he sits: as short as he can get.
  { t: 0.5, go: 'in', hip: [-13, 5, 0], tilt: 0, lean: -0.9, side: -0.1, head: [0, -5], pitch: 0, away: 1.15, bike: [27, 0], yaw: 0.2, roll: -0.12, lh: [-17, 7, 0], rh: [17, 7, 0], lf: [-21, 17, 8], rf: [21, 18, 8] },
  { t: 0.64, go: 'out', hip: [-12, 11, 0], lean: -0.35, head: [0, 1], side: 0.1, lh: [-14, 16, 0], rh: [14, 16, 0], lf: [-23, 13, 8], rf: [23, 10, 8], away: 1.55, roll: 0.16, yaw: 0.05 },
  { t: 0.76, go: 'in', hip: [-12, 5.5, 0], lean: -0.75, head: [0, -2], side: -0.08, lh: [-18, 9, 0], rh: [17, 12, 0], lf: [-24, 6, 8], rf: [24, 9, 8], away: 1.85, roll: -0.2, yaw: 0.2, bike: [29, 0], open: false },
  { t: 1, go: 'out', hip: [-11, 6, 0], lean: -0.45, side: 0.05, head: [0, 0], lh: [-7, -11, -4], rh: [7, -11, -4], lf: [-23, 6, 8], rf: [23, 6, 8], away: 2.2, roll: 0.26, yaw: 0.1, bike: [31, 0], open: false },
  // It thinks about it.
  { t: 1.2, roll: -0.2, yaw: -0.3, away: 2.3, side: -0.05, steer: -0.3, mood: 'calm' },
  { t: 1.5, go: 'in', roll: -1.15, yaw: -0.9, bike: [42, 0], away: 2.3, side: 0.04 },
  // Clang: his shoulders go up to his ears.
  { t: 1.56, bike: [43, 4], roll: -0.95, head: [0, -5], hip: [-11, 8, 0], lh: [-8, -12, -4], rh: [8, -12, -4], turn: 0.3 },
  { t: 1.68, bike: [43, 0], roll: -1.15, head: [0, -3], hip: [-11, 6, 0] },
  // And over his shoulder to us, both hands in the air: what can one do?
  { t: 1.85, turn: 1.95, twist: 0.35, head: [1, -2], side: 0.06, shrug: 0.1, lh: [-17, 3, 0], rh: [17, 3, 0], mood: 'grin', open: true },
  { t: 2.18, turn: 1.95, lh: [-18, 5, 0], rh: [18, 5, 0] },
  // After it.
  { t: 2.4, hip: [-9, 24, 0], lean: 0.8, side: 0.25, twist: 0, shrug: 0, head: [0, 0], turn: 0.3, lh: [-13, 4, 8], rh: [15, 6, 10], lf: [-9, -20, 0], rf: [10, -11, 10], away: 1.4, bike: [33, 0], roll: -0.6, yaw: -0.4, steer: 0, mood: 'calm' },
  { t: 2.62, hip: [-2, 40, 0], lean: 0.7, side: 0.15, turn: 0, hold: 1, lf: [-17, -10, -4], rf: [5, -30, 0], away: 0.35, bike: [9, 0], roll: -0.12, yaw: 0, shoes: ['side', 'heel'], open: false },
  { t: 3, hip: [0, 34, 14], on: true, side: 0, lean: 0.5, lf: [-4, -17, 8], rf: [4, -24, 8], away: 0, bike: [0, 0], roll: 0, shoes: ['heel', 'heel'] },
]);

/**
 * Knocked off to the side. A hand down, over the shoulder like a ball, legs in the air, and up he sits: facing the wrong way, helmet askew, with
 * nobody more surprised than he is.
 */
const SIDE = story([
  { t: 0, on: true, hip: [4, 36, 8], lean: 0.4, side: 0.4, hold: 1, lf: [-6, -18, 8], rf: [4, -20, 8], turn: -0.4 },
  { t: 0.12, on: false, hold: 0, hip: [8, 38, 4], tilt: 0.4, side: 0.85, lean: 0.2, shrug: 0.1, roll: -0.2, yaw: -0.1, lh: [-12, 15, 0], rh: [13, -10, 4], lf: [-20, 5, 0], rf: [-8, -20, 0], shoes: ['side', 'heel'], turn: 0.3, open: true },
  { t: 0.26, go: 'in', hip: [8, 31, 0], tilt: 1.2, side: 1.6, lean: 0.3, roll: -0.6, yaw: -0.4, bike: [0, 0], lh: [6, 15, 0], rh: [3, -15, 2], lf: [-24, 13, 0], rf: [-23, -3, 0], shoes: ['side', 'side'], turn: 0 },
  // Round his shoulder.
  { t: 0.4, go: 'in', hip: [18, 26, 0], tilt: 2.6, side: 2.7, lean: 0.7, roll: -0.95, yaw: -0.75, bike: [2, 0], lh: [13, -6, 0], rh: [-13, -4, 0], lf: [-14, 20, 0], rf: [7, 23, 0], shoes: ['toe', 'toe'], open: false },
  { t: 0.55, go: 'out', hip: [32, 16, 0], tilt: 4.2, side: 4.2, lean: 0.8, front: true, near: true, roll: -1.05, yaw: -0.85, bike: [3, 0], lh: [2, 9, 0], rh: [-2, -7, 0], lf: [8, 14, -6], rf: [14, 3, -6], shoes: ['sole', 'sole'] },
  // Up he sits, half turned away: one leg along the road, one knee up, a hand behind him to lean on.
  { t: 0.68, go: 'in', hip: [23, 5, 0], tilt: 6.283, side: 6.4, twist: 0.5, lean: 0.5, head: [0, -4], turn: 2.7, askew: 0.2, lh: [-15, 6, 0], rh: [15, 8, 0], lf: [27, 7, -10], rf: [9, 8, -6], lk: [13, 6, -8], rk: [7, 14, -4], knees: 1, top: 'l', shoes: ['side', 'side'], open: true },
  { t: 0.78, go: 'out', hip: [20, 9, 0], side: 6.0, lean: 0, head: [0, 2], askew: 0.5, lh: [-15, 4, 0], rh: [14, 13, 0], lf: [29, 0, -10], rf: [8, 0, -4], lk: [15, 3, -8], rk: [8, 14, -4] },
  { t: 0.9, go: 'in', hip: [19, 6, 0], side: 6.1, lean: 0.1, head: [0, -1], askew: 0.4, lh: [-10, -22, 0], rh: [10, -8, -8], lf: [30, -3, -10], rf: [7, -4, -4], lk: [15, 1, -8], rk: [9, 13, -4], open: false, mood: 'calm' },
  { t: 1.04, mood: 'dizzy', side: 6.2, askew: 0.45 },
  { t: 1.25, side: 6.04 },
  { t: 1.42, side: 6.1, rh: [6, 15, 0], shrug: -0.1, mood: 'blink' },
  // One push, and the world is straight again.
  { t: 1.58, askew: -0.08, rh: [3, 21, 0], head: [-1, 0] },
  { t: 1.7, askew: 0, rh: [11, 17, 0], head: [0, 0], mood: 'grin' },
  { t: 1.95, rh: [10, -8, -8], shrug: 0 },
  { t: 2.12, rh: [10, -8, -8] },
  { t: 2.4, hip: [16, 22, 0], tilt: 6.283, side: 6.283, twist: 0, turn: 0.4, front: false, near: false, lean: 0.8, lh: [-16, -4, 6], rh: [8, -8, 6], lf: [-10, -18, 0], rf: [8, -18, 0], knees: 0, roll: -0.5, yaw: -0.4, bike: [0, 0], shoes: ['heel', 'heel'], mood: 'calm' },
  { t: 2.65, hip: [6, 41, 6], turn: 0, hold: 1, roll: -0.1, yaw: 0, bike: [0, 0], lf: [-19, -8, -2], rf: [4, -31, 0], shoes: ['side', 'heel'] },
  { t: 3, hip: [0, 34, 14], on: true, lean: 0.5, lf: [-4, -17, 8], rf: [4, -24, 8], shoes: ['heel', 'heel'] },
]);

/**
 * Into the back of a cab. The bicycle stops and kicks, he does not: flat against the boot with everything he has got, a moment of silence, and
 * down he slides, hands last, onto his knees. A shake of the head, and a shrug.
 */
const OVER = story([
  // At once: the picture stands still on the very first of these, and nobody who sits there as if nothing had happened has run into anything.
  { t: 0, hip: [1, 50, 10], lean: 1.15, hold: 1, pitch: -0.6, bike: [0, 24], near: true, lf: [-10, -9, -18], rf: [11, -6, -18], shoes: ['toe', 'toe'] },
  { t: 0.16, hold: 0, hip: [2, 54, 20], lean: 1.35, pitch: -0.75, bike: [-1, 27], lh: [-21, 9, 8], rh: [21, 9, 8], lf: [-15, -4, -24], rf: [16, 0, -24], shoes: ['sole', 'sole'], open: true },
  // Flat as a poster.
  { t: 0.22, go: 'in', near: false, hip: [3, 40, 14], lean: 0.85, side: 0.04, head: [0, -7], lh: [-25, 3, 0], rh: [25, 6, 0], lf: [-26, -8, 0], rf: [26, -5, 0], pitch: -0.5, bike: [0, 19], shoes: ['side', 'side'] },
  { t: 0.27, lean: 0.85, head: [0, -7] },
  { t: 0.35, go: 'out', hip: [4, 43, 14], lean: 0, head: [0, 0], lh: [-20, 12, 0], rh: [20, 14, 0], lf: [-23, -18, 0], rf: [23, -16, 0], pitch: -0.2, roll: -0.25, bike: [0, 7] },
  { t: 0.62, hip: [5, 40, 14], side: 0.08, lh: [-20, 14, 0], rh: [20, 16, 0], lf: [-21, -20, 0], rf: [22, -18, 0], pitch: 0, roll: -0.6, yaw: -0.4, bike: [0, 0] },
  // He peels off and slides down, the hands come last, and lands on his knees.
  { t: 0.86, go: 'in', hip: [14, 24, 6], side: -0.04, lean: 0, lh: [-10, 22, 0], rh: [10, 22, 0], lf: [-7, -14, -4], rf: [7, -14, -4], roll: -1.05, yaw: -0.85, bike: [3, 0], shoes: ['toe', 'toe'], mood: 'calm' },
  { t: 1.02, go: 'in', near: true, hip: [19, 13, 0], lean: 0.35, side: 0, head: [0, -4], lh: [-13, 10, 0], rh: [13, 10, 0], lf: [-3, -6, -8], rf: [3, -6, -8], lk: [-4, -8, 8], rk: [4, -8, 8], knees: 1, shoes: ['sole', 'sole'], open: false },
  { t: 1.14, go: 'out', hip: [19, 15, 0], lean: 0.1, head: [0, 1], lh: [-8, -14, 4], rh: [8, -14, 4], turn: 0 },
  // A shake of the head: is everything still on?
  { t: 1.24, hip: [19, 13, 0], turn: -0.8, head: [-1, 0] },
  { t: 1.36, turn: 0.8, head: [1, 0] },
  { t: 1.48, turn: -0.7, head: [-1, 0] },
  { t: 1.58, turn: 0.2, head: [0, 0] },
  // Chin to his shoulder, palms up: nothing happened.
  { t: 1.76, go: 'out', turn: 1.95, twist: 0.35, side: 0.04, shrug: 0.1, head: [1, -2], lh: [-17, 1, 0], rh: [17, 3, 0], mood: 'grin', open: true },
  { t: 2.16, turn: 1.95, lh: [-17, 3, 0], rh: [17, 5, 0] },
  { t: 2.4, near: false, hip: [12, 24, 0], turn: 0, twist: 0, side: 0, shrug: 0, head: [0, 0], lean: 0.8, lh: [-16, -3, 8], rh: [8, -6, 10], lf: [-10, -19, 0], rf: [8, -20, 0], knees: 0, roll: -0.5, yaw: -0.4, bike: [0, 0], shoes: ['heel', 'heel'], mood: 'calm', open: false },
  { t: 2.65, hip: [5, 41, 6], hold: 1, roll: -0.1, yaw: 0, bike: [0, 0], lf: [-19, -8, -2], rf: [4, -31, 0], shoes: ['side', 'heel'] },
  { t: 3, hip: [0, 34, 14], on: true, lean: 0.5, lf: [-4, -17, 8], rf: [4, -24, 8], shoes: ['heel', 'heel'] },
]);

const STORIES = { back: BACK, side: SIDE, over: OVER } as const;
export type Way = keyof typeof STORIES;
/**
 * How far he has left his way of riding behind already in the first drawing, 0..0.12. The back wheel throws him little by little; a blow and the boot of a cab do not,
 * and the picture stands still on just that drawing.
 */
const STRUCK: Readonly<Record<Way, number>> = { back: 0, side: 0.07, over: 0.12 };

const smooth = (u: number): number => u * u * (3 - 2 * u);
/** What changes its sign when the whole thing is seen in a mirror. */
const TURNED = [N.hip, N.tilt, N.side, N.twist, N.shrug, N.turn, N.head, N.askew, N.lh, N.rh, N.lf, N.rf, N.bike, N.roll, N.yaw, N.steer, N.lk, N.rk];

/** How Sammy comes off his bicycle in the ride-out, sits there, and gets back on. Three ways, each a little story of its own. */
export class Falls {
  /** Metres the bicycle is ahead of him. */
  away = 0;
  askew = 0;
  on = false;
  near = false;
  /** How much he still sits, or already sits again, the way he rides. */
  sits = 0;
  /** The left leg lies on top of the right one. */
  left = false;
  private readonly now = new Float64Array(SIZE);
  /** How he sat on his bicycle, the last time he did. */
  private readonly home = new Float64Array(SIZE);

  /** Remembers how he sits on his bicycle. `neck`: how long that is. */
  keep(rig: Rig, p: Pose): void {
    const h = this.home;
    const { hip, shL, shR, haL, haR, hipL, hipR, ftL, ftR } = rig;
    h.fill(0);
    h[0] = hip.x;
    h[1] = hip.y;
    h[2] = hip.z;
    h[N.tilt] = p.hipTilt;
    h[N.lean] = p.lean;
    h[N.side] = p.side;
    h[N.twist] = p.twist;
    h[N.shrug] = p.shrug;
    h[N.turn] = p.turn;
    h[N.head] = p.headX;
    h[N.head + 1] = p.headY;
    h[N.lh] = haL.x - shL.x;
    h[N.lh + 1] = haL.y - shL.y;
    h[N.lh + 2] = haL.z - shL.z;
    h[N.rh] = haR.x - shR.x;
    h[N.rh + 1] = haR.y - shR.y;
    h[N.rh + 2] = haR.z - shR.z;
    h[N.lf] = ftL.x - hipL.x;
    h[N.lf + 1] = ftL.y - hipL.y;
    h[N.lf + 2] = ftL.z - hipL.z;
    h[N.rf] = ftR.x - hipR.x;
    h[N.rf + 1] = ftR.y - hipR.y;
    h[N.rf + 2] = ftR.z - hipR.z;
    h[N.pitch] = p.pitch;
    h[N.roll] = p.roll;
    h[N.yaw] = p.yaw;
    h[N.steer] = p.steer;
  }

  /** Bends his knees where the story wants them. */
  knees(rig: Rig): void {
    const { now } = this;
    const k = clamp01(now[N.knees]!);
    if (k < 0.01) return;
    for (const [knee, hip, n] of [[rig.knL, rig.hipL, N.lk], [rig.knR, rig.hipR, N.rk]] as const) {
      rig.set(knee, knee.x + (hip.x + now[n]! - knee.x) * k, knee.y + (hip.y + now[n + 1]! - knee.y) * k, knee.z + (hip.z + now[n + 2]! - knee.z) * k);
    }
  }

  /** `t` as in the stories, `s`: the side he goes to. */
  pose(way: Way, t: number, s: -1 | 1, p: Pose): void {
    const { keys, rows, flags } = STORIES[way];
    let i = 0;
    while (i < keys.length - 2 && t >= keys[i + 1]!.t) i++;
    const next = keys[i + 1]!;
    const u = clamp01((t - keys[i]!.t) / (next.t - keys[i]!.t));
    const k = next.go === 'in' ? u * u : next.go === 'out' ? 1 - (1 - u) * (1 - u) : smooth(u);
    const a = rows[i]!;
    const b = rows[i + 1]!;
    const { now, home } = this;
    for (let n = 0; n < SIZE; n++) now[n] = a[n]! + (b[n]! - a[n]!) * k;
    const flag = flags[i]!;
    let [shoeL, shoeR] = flag.shoes;
    if (s < 0) {
      for (const n of TURNED) now[n] = -now[n]!;
      for (let n = 0; n < 3; n++) {
        [now[N.lh + n], now[N.rh + n]] = [now[N.rh + n]!, now[N.lh + n]!];
        [now[N.lf + n], now[N.rf + n]] = [now[N.rf + n]!, now[N.lf + n]!];
        [now[N.lk + n], now[N.rk + n]] = [now[N.rk + n]!, now[N.lk + n]!];
      }
      [shoeL, shoeR] = [shoeR, shoeL];
    }
    // It begins with him as he was, and ends with him as he will be.
    const from = 1 - smooth(clamp01((t + STRUCK[way]) / 0.12));
    const to = smooth(clamp01((t - 2.66) / 0.34));
    const w = Math.max(from, to);
    this.sits = w;
    if (w > 0) {
      // A whole turn more or less is no turn at all.
      if (to > 0) for (const n of [N.side, N.tilt, N.turn]) now[n] = Math.atan2(Math.sin(now[n]!), Math.cos(now[n]!));
      const { hold } = N;
      const held = now[hold]!;
      for (let n = 0; n < SIZE; n++) now[n] = now[n]! + (home[n]! - now[n]!) * w;
      now[hold] = Math.max(held, w > 0.98 ? 1 : held);
    }
    this.away = Math.max(0, now[N.away]!);
    this.askew = now[N.askew]!;
    this.on = flag.on || to > 0.3;
    this.near = flag.near;
    this.left = (flag.top === 'l') === s > 0;
    p.free = true;
    p.front = flag.front;
    p.over = flag.over;
    p.mood = flag.mood;
    p.openL = p.openR = flag.open;
    p.shoeL = shoeL;
    p.shoeR = shoeR;
    p.hipX = now[0]!; p.hipY = now[1]!; p.hipZ = now[2]!;
    p.hipTilt = now[3]!; p.lean = now[4]!; p.side = now[5]!; p.twist = now[6]!; p.shrug = now[7]!; p.turn = now[8]!;
    p.headX = now[9]!; p.headY = now[10]!;
    p.lx = now[12]!; p.ly = now[13]!; p.lz = now[14]!;
    p.rx = now[15]!; p.ry = now[16]!; p.rz = now[17]!;
    p.klx = now[18]!; p.kly = now[19]!; p.klz = now[20]!;
    p.krx = now[21]!; p.kry = now[22]!; p.krz = now[23]!;
    p.hold = now[24]!;
    p.bx = now[26]!; p.by = now[27]!;
    p.pitch = now[28]!; p.roll = now[29]!; p.yaw = now[30]!; p.steer = now[31]!;
  }
}

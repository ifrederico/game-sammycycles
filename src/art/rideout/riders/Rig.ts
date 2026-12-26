import { mix } from '../../Bitmap.ts';
import { INK, type Rows, type Tone } from '../../Figure.ts';
import { clamp } from '../../../utils/Math.ts';
import type { Mood } from './Globe.ts';
import { GLOW, type Pen } from './Pen.ts';

/**
 * A rider on a bicycle, seen from behind: joints in space (x to the right, y up, z away from us, in pixels from where the back wheel stands), and from
 * those the bicycle and everything a body is made of. Whoever rides brings a `Bike`, a `Build` and `Clothes`, and draws his own body, head and luggage.
 */
export interface Bike {
  /** Radius of the wheels, and half the width of a tyre. */
  readonly r: number;
  readonly h: number;
  /** From one hub to the other. */
  readonly base: number;
  /** Height and distance from the back hub: saddle, bottom bracket, head of the steering tube, crown of the fork. */
  readonly seat: readonly [y: number, z: number];
  readonly bb: readonly [y: number, z: number];
  readonly head: readonly [y: number, z: number];
  readonly crown: readonly [y: number, z: number];
  readonly grip: readonly [x: number, y: number, z: number];
  readonly crank: number;
  /** How far the feet are apart. */
  readonly tread: number;
  readonly paint: Tone;
  readonly bars: Tone;
  readonly tape: number;
  readonly wheels: 'spoke' | 'mag' | 'disc' | 'glow';
  readonly rim: Tone;
  readonly drop?: boolean;
  /** Where nobody has hold of the bars, their end is hidden behind him. */
  readonly shy?: boolean;
  readonly bare?: boolean;
}

export interface Build {
  readonly hips: number;
  readonly hipR: number;
  readonly back: number;
  readonly shoulders: number;
  readonly shoulderR: number;
  readonly waistR: number;
  readonly arm: number;
  readonly armR: readonly [number, number, number];
  readonly leg: number;
  readonly legR: readonly [number, number, number];
  /** From the shoulders up to the middle of the head. */
  readonly neck: number;
  /** Sits on the saddle and pedals from there. */
  readonly sits?: boolean;
}

export interface Clothes {
  readonly trousers: Tone;
  readonly shin: Tone;
  /** Bare or stockinged ankle. */
  readonly sock: Tone;
  readonly shoe: Tone;
  readonly tab: number;
  readonly sole: number;
  readonly sleeve: Tone;
  readonly fore: Tone;
  readonly hand: Tone;
}

export type Shoe = 'heel' | 'side' | 'sole' | 'toe';

export interface Pose {
  crank: number;
  spin: number;
  /** Radians: up on the back wheel, over to the right, turned to the right, front wheel turned to the right. */
  pitch: number;
  roll: number;
  yaw: number;
  steer: number;
  /** Pixels the bicycle is away from its place. */
  bx: number;
  by: number;
  /** Hips: pixels from the saddle, or from the ground if `free`. */
  hipX: number;
  hipY: number;
  hipZ: number;
  hipTilt: number;
  /** Radians the back leans forward, and to the right. */
  lean: number;
  side: number;
  /** Shoulders turned to the right, and the right one lower. */
  twist: number;
  shrug: number;
  turn: number;
  headX: number;
  headY: number;
  mood: Mood;
  /** A hand off the bars: how far (0..1), and where it is then, from its shoulder. The same for the feet, from the hips. */
  left: number;
  lx: number;
  ly: number;
  lz: number;
  right: number;
  rx: number;
  ry: number;
  rz: number;
  kickL: number;
  klx: number;
  kly: number;
  klz: number;
  kickR: number;
  krx: number;
  kry: number;
  krz: number;
  shoeL: Shoe;
  shoeR: Shoe;
  /** He is not on his bicycle; and whether he faces us; and whether the bicycle lies in front of him. */
  free: boolean;
  front: boolean;
  over: boolean;
  /** Off his bicycle, but his hands still have hold of the bars: 1. */
  hold: number;
  /** Something of his own: papers, crown, dog, crumbs. */
  own: number;
  /** An open hand, fingers spread: it reaches for something, or lands on the road. */
  openL: boolean;
  openR: boolean;
  /** How far a knee opens outwards: 1 as usual, 2 far into a bend. */
  kneeL: number;
  kneeR: number;
}

export const createPose = (): Pose => ({
  crank: 0, spin: 0, pitch: 0, roll: 0, yaw: 0, steer: 0, bx: 0, by: 0, hipX: 0, hipY: 0, hipZ: 0, hipTilt: 0, lean: 0.5, side: 0, twist: 0, shrug: 0,
  turn: 0, headX: 0, headY: 0, mood: 'calm', left: 0, lx: 0, ly: 0, lz: 0, right: 0, rx: 0, ry: 0, rz: 0,
  kickL: 0, klx: 0, kly: 0, klz: 0, kickR: 0, krx: 0, kry: 0, krz: 0, shoeL: 'heel', shoeR: 'heel', free: false, front: false, over: false, hold: 0, own: 0,
  openL: false, openR: false, kneeL: 1, kneeR: 1,
});

/** A joint: in space, and on the canvas. */
export interface V { x: number; y: number; z: number; X: number; Y: number }
const v = (): V => ({ x: 0, y: 0, z: 0, X: 0, Y: 0 });

/** Arcsine of -1..1 in 256 steps, for the tread: it is asked for at every pixel of a tyre. */
const ARC = Float32Array.from({ length: 257 }, (_, i) => Math.asin(i / 128 - 1));

/** How far the end of a grip sticks out beyond the middle of the hand. Long arms have elbows so wide that it takes a little more to be seen next to them. */
const GRIP = 7;
/** While he rides: how far his hands are outside his shoulders, and how far under them. */
const REACH = 10;
const BELOW = 11.5;
/**
 * On his bicycle he stands on the pedals: how far his hips are above the saddle then. He leans forward, so that we look along his back: it is shorter and
 * broader than when he stands in the street. Most of somebody who rides away from us is legs.
 */
const RISE = 11.5;
const SHORT = 0.76;
const BROAD = 1.16;
/** The light along a dark leg, cool on cloth and warm on skin, or -1 for whatever is light enough to be seen on any road. */
const skyline = (t: Tone): number => {
  const [r, g, b] = [(t[1] >> 16) & 255, (t[1] >> 8) & 255, t[1] & 255];
  return r * 0.3 + g * 0.59 + b * 0.11 < 125 ? mix(t[2], r > b ? 0xffdcb8 : 0xd6e6ff, 0.45) : -1;
};
/** And his jacket ends above the seat of his trousers. */
const HEM = 3.5;
/** How much more than the frame the bars tip to the side, as they turn, too. */
const TIPS = 0.55;
/** How far a knee over a pedal points outwards; 1 would be half sideways. */
const KNEE = 0.1;
/** How much longer an arm is drawn that reaches for the bars. */
const WIDE = 1.24;
/** We look down a little: what is further away stands higher. */
const DOWN = 0.14;
const TYRE: Tone = [0x1c2440, 0x2b3558, 0x48557f];
const STEEL: Tone = [0x5b6787, 0x98a3bf, 0xdde3ee];
const BLACK: Tone = [INK, 0x2a3252, 0x4a567e];

// Shoes. 4 3 5: leather in light, middle, shade. 2 1: the sole and its dark side. a: tab at the heel, w: laces.
const HEEL: Rows = ['..4aa3..', '.44aa33.', '.444433.', '.444433.', '44444333', '45555553', '22222222', '11111111'];
const SIDE: Rows = ['.a44........', '.4444.......', '44445w......', '444445w4....', '43444444443.', '333334444222', '222222222222', '1111..111111'];
export const SOLE: Rows = ['..2222..', '.222222.', '22111122', '22222222', '22111122', '22222222', '.211112.', '..2222..', '..2222..', '.211112.', '.222222.', '..2222..'];
const TOE: Rows = ['..4443..', '..4w43..', '.44w433.', '.4w4433.', '44444433', '42222223', '22222222', '11111111'];
const flip = (rows: Rows): Rows => rows.map((r) => [...r].reverse().join(''));
const SIDE_L = flip(SIDE);

export class Rig {
  readonly pen: Pen;
  readonly cx: number;
  readonly cy: number;
  readonly hub = v();
  readonly wheel = v();
  readonly seat = v();
  readonly post = v();
  readonly bb = v();
  readonly top = v();
  readonly crown = v();
  readonly stem = v();
  readonly gripL = v();
  readonly gripR = v();
  readonly pedalL = v();
  readonly pedalR = v();
  readonly crankL = v();
  readonly crankR = v();
  readonly hip = v();
  readonly hipL = v();
  readonly hipR = v();
  readonly neck = v();
  readonly shL = v();
  readonly shR = v();
  readonly elL = v();
  readonly elR = v();
  readonly haL = v();
  readonly haR = v();
  readonly knL = v();
  readonly knR = v();
  readonly ftL = v();
  readonly ftR = v();
  readonly skull = v();
  /** Off his bicycle or half-way back on it: how much of the wide bars and elbows of somebody who rides there is, 0..1. */
  sits = 0;
  /** How far the hem is above the hips just now. */
  private hem = 0;
  private bike!: Bike;
  private build!: Build;
  private p!: Pose;
  private key: Record<string, number> = {};

  constructor(pen: Pen, cx: number, cy: number) {
    this.pen = pen;
    this.cx = cx;
    this.cy = cy;
  }

  /** From space to the canvas. */
  private see(j: V): V {
    j.X = this.cx + j.x;
    j.Y = this.cy - j.y - j.z * DOWN;
    return j;
  }

  /** A point of the bicycle, wherever that is and however it stands. */
  at(j: V, x: number, y: number, z: number): V {
    const { p, bike } = this;
    const c = Math.cos(p.pitch);
    const s = Math.sin(p.pitch);
    const Y = bike.r + (y - bike.r) * c + z * s;
    const Z = z * c - (y - bike.r) * s;
    // First it leans over on its tyres, then it turns: both of them stay on the road.
    const cr = Math.cos(p.roll);
    const sr = Math.sin(p.roll);
    const X = x * cr + Y * sr;
    const cy = Math.cos(p.yaw);
    const sy = Math.sin(p.yaw);
    j.x = X * cy + Z * sy + p.bx;
    j.y = Y * cr - x * sr + p.by;
    j.z = Z * cy - X * sy;
    return this.see(j);
  }

  /** The elbow or the knee between `a` and `b`, on the side the pole points to. Bones stretch rather than let go. */
  private bend(j: V, a: V, b: V, l: number, px: number, py: number, pz: number): void {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const d2 = dx * dx + dy * dy + dz * dz || 1e-6;
    const k = (px * dx + py * dy + pz * dz) / d2;
    const ex = px - dx * k;
    const ey = py - dy * k;
    const ez = pz - dz * k;
    const h = Math.sqrt(Math.max(0, l * l - d2 / 4)) / (Math.hypot(ex, ey, ez) || 1);
    j.x = a.x + dx / 2 + ex * h;
    j.y = a.y + dy / 2 + ey * h;
    j.z = a.z + dz / 2 + ez * h;
    this.see(j);
  }

  /** Puts every joint in its place. */
  place(bike: Bike, build: Build, p: Pose): void {
    this.bike = bike;
    this.build = build;
    this.p = p;
    const { r, base } = bike;
    this.at(this.hub, 0, r, 0);
    this.at(this.wheel, 0, r, base);
    this.at(this.bb, 0, ...bike.bb);
    this.at(this.seat, 0, ...bike.seat);
    this.at(this.post, 0, bike.seat[0] - 6, bike.seat[1] + 1);
    this.at(this.top, 0, ...bike.head);
    this.at(this.crown, 0, ...bike.crown);
    // Straight from behind his own forearms would hide his hands. So as long as he sits there, the bars are as wide as he is and a good way under his shoulders.
    const [wide, high, gz] = bike.grip;
    const on = p.free ? this.sits : 1;
    const near = on * clamp(1.25 - p.pitch * 2, 0, 1);
    // On the back wheel one gets taller: up on the pedals over the wheel, the back straight, and we see all of it.
    const proud = on * clamp(p.pitch, 0, 1);
    const rise = on * (build.sits ? 3 : RISE) + 3 * proud;
    const back = build.back * (1 + ((build.sits ? 0.9 : SHORT) - 1) * (on - proud * 0.9));
    const broad = build.shoulders * (1 + (BROAD - 1) * on);
    const shoulder = bike.seat[0] + build.hipR + rise + back * 0.93 + (bike.seat[1] - gz) * DOWN;
    const gx = wide + Math.max(0, broad + REACH - wide) * (bike.drop ? 0 : on) + 4 * proud;
    const gy = high - Math.max(0, high - shoulder + BELOW) * near;
    // The bars turn less than the wheel seems to, or one hand would be up in the air.
    const st = Math.sin(p.steer * 0.35);
    const ct = Math.cos(p.steer * 0.35);
    this.at(this.stem, 0, gy - 3, gz + 1);
    const tip = clamp(p.roll, -0.3, 0.3) * TIPS * near * gx;
    // They come along only a part of the way that the frame swings, or the hand on the higher side would be gone behind his back.
    const stay = -Math.sin(p.roll) * gy * 0.25 * near * clamp(1.6 - Math.abs(p.roll) * 5, 0, 1);
    this.at(this.gripL, stay - gx * ct, gy + tip, gz + gx * st);
    this.at(this.gripR, stay + gx * ct, gy - tip, gz - gx * st);
    const a = p.crank;
    const s = Math.sin(a) * bike.crank;
    const c = Math.cos(a) * bike.crank;
    this.at(this.crankR, bike.tread - 3, bike.bb[0] + c, bike.bb[1] + s);
    this.at(this.crankL, 3 - bike.tread, bike.bb[0] - c, bike.bb[1] - s);
    this.at(this.pedalR, bike.tread, bike.bb[0] + c, bike.bb[1] + s);
    this.at(this.pedalL, -bike.tread, bike.bb[0] - c, bike.bb[1] - s);

    const face = p.front ? -1 : 1;
    const { hip } = this;
    hip.x = (p.free ? 0 : this.seat.x) + p.hipX;
    hip.y = (p.free ? 0 : this.seat.y + build.hipR - 1 + rise) + p.hipY;
    hip.z = (p.free ? 0 : this.seat.z) + p.hipZ;
    this.see(hip);
    const seat = build.hips * (1 + 0.18 * on);
    this.hem = HEM * on;
    const ch = Math.cos(p.hipTilt) * seat;
    const sh = Math.sin(p.hipTilt) * seat;
    this.set(this.hipL, hip.x - ch, hip.y + sh, hip.z);
    this.set(this.hipR, hip.x + ch, hip.y - sh, hip.z);
    const cs = Math.cos(p.side);
    const { neck } = this;
    this.set(neck, hip.x + back * Math.sin(p.side), hip.y + back * cs * Math.cos(p.lean), hip.z + back * cs * Math.sin(p.lean) * face);
    const w = broad;
    const wx = w * Math.cos(p.twist) * Math.cos(p.side + p.shrug);
    const wy = -w * Math.sin(p.side + p.shrug);
    const wz = -w * Math.sin(p.twist);
    this.set(this.shR, neck.x + wx, neck.y + wy, neck.z + wz);
    this.set(this.shL, neck.x - wx, neck.y - wy, neck.z - wz);
    this.set(this.skull, neck.x + Math.sin(p.side) * build.neck * 0.8 + p.headX, neck.y + build.neck + p.headY, neck.z + 2 * face);

    this.reach(this.haL, this.gripL, this.shL, p.free ? 1 - p.hold : p.left, p.lx, p.ly, p.lz);
    this.reach(this.haR, this.gripR, this.shR, p.free ? 1 - p.hold : p.right, p.rx, p.ry, p.rz);
    // On the bars the elbows stand out, well clear of his sides: that is what makes him look awake. The arms run away from us there, so they are drawn longer
    // than they are, or one would see nothing of them. Off the bars they point outwards and down.
    for (const [el, sh, ha, s] of [[this.elL, this.shL, this.haL, -1], [this.elR, this.shR, this.haR, 1]] as const) {
      if (this.holds(s < 0)) this.bend(el, sh, ha, build.arm * (WIDE - 0.34 * proud), s, 0.12 - 0.5 * proud, -0.35);
      else this.bend(el, sh, ha, build.arm, s, -0.35, -0.3 * face);
    }
    this.reach(this.ftL, this.pedalL, this.hipL, p.free ? 1 : p.kickL, p.klx, p.kly, p.klz);
    this.reach(this.ftR, this.pedalR, this.hipR, p.free ? 1 : p.kickR, p.krx, p.kry, p.krz);
    this.ftL.y += p.kickL > 0.5 || p.free ? 0 : 5;
    this.ftR.y += p.kickR > 0.5 || p.free ? 0 : 5;
    this.see(this.ftL);
    this.see(this.ftR);
    this.bend(this.knL, this.hipL, this.ftL, build.leg, -this.apart(p.kneeL, p.kickL), 0.5, face);
    this.bend(this.knR, this.hipR, this.ftR, build.leg, this.apart(p.kneeR, p.kickR), 0.5, face);
  }

  /** How far a knee points to the side. On the pedals a leg hangs from the hip like a column, the knee over the foot. */
  private apart(knee: number, kick: number): number {
    return this.p.free || kick > 0.5 ? 0.75 * knee : KNEE + 1.35 * (knee - 1);
  }

  /** Has this hand got hold of the bars while he sits on his bicycle? */
  private holds(left: boolean): boolean {
    return this.p.free ? this.sits > 0.5 : (left ? this.p.left : this.p.right) < 0.5;
  }

  set(j: V, x: number, y: number, z: number): V {
    j.x = x;
    j.y = y;
    j.z = z;
    return this.see(j);
  }

  private reach(j: V, held: V, from: V, off: number, x: number, y: number, z: number): void {
    this.set(j, held.x + (from.x + x - held.x) * off, held.y + (from.y + y - held.y) * off, held.z + (from.z + z - held.z) * off);
  }

  // ------------------------------------------------------------------ bicycle

  private tube(a: V, b: V, r: number, t: Tone): void {
    this.pen.limb(a.X, a.Y, b.X, b.Y, r, r, t, 0.2, -0.6);
  }

  /** Front wheel, fork and bars: everything that is on the far side of the rider. */
  bikeFront(): void {
    const { pen, bike, p } = this;
    // Straight ahead it is hidden behind the back wheel and him.
    if (p.free || p.pitch > 0.1 || Math.abs(p.roll) + Math.abs(p.yaw) > 0.05) {
      this.tyre(this.wheel, p.steer, p.spin * 1.03 + 0.8);
      pen.lay();
    }
    this.tube(this.crown, this.wheel, 1.4, STEEL);
    pen.lay();
    this.tube(this.top, this.stem, 1.4, bike.bars);
    if (!bike.bare) {
      const long = GRIP + (this.build.arm > 12.2 ? 0.8 : 0);
      const { stem } = this;
      const ends = ([[this.gripL, p.left], [this.gripR, p.right]] as const).map(([g, off]) => {
        const dx = g.X - stem.X;
        const dy = g.Y - stem.Y;
        const n = Math.hypot(dx, dy) || 1;
        // An end that nobody holds is a short thing close to him. As long and as thick as the others it would be a club, or worse, that points at somebody.
        const free = !p.free && off >= 0.5;
        const back = free ? (bike.shy ? 15 : 5) : 0;
        const [ux, uy] = [dx / n, dy / n];
        return { x: g.X - ux * back, y: g.Y - uy * back, ux, uy, free };
      });
      for (const e of ends) pen.limb(stem.X, stem.Y, e.x, e.y, 1.3, 1.3, bike.bars, 0.2, -0.6);
      pen.lay();
      for (const { x, y, ux, uy, free } of ends) {
        if (free && bike.shy) continue;
        const end = p.free ? 2.6 + (long - 2.6) * this.sits : free ? 3.6 : long;
        const q = free ? 1.6 : 1.8;
        pen.limb(x - ux * (free ? 1.5 : 3), y - uy * (free ? 1.5 : 3), x + ux * end, y + uy * end + (bike.drop ? 4 : 0), q, q, [mix(bike.tape, INK, 0.4), bike.tape, mix(bike.tape, 0xffffff, 0.3)]);
      }
    }
    pen.lay();
  }

  /** Frame, cranks and pedals. */
  bikeFrame(): void {
    const { pen, bike } = this;
    this.tube(this.bb, this.crankL, 1.2, STEEL);
    this.tube(this.bb, this.crankR, 1.2, STEEL);
    pen.lay();
    for (const q of [this.pedalL, this.pedalR]) pen.limb(q.X - 3, q.Y + 0.5, q.X + 3, q.Y + 0.5, 1.4, 1.4, BLACK);
    pen.lay();
    this.tube(this.top, this.crown, 2, bike.paint);
    this.tube(this.crown, this.bb, 2, bike.paint);
    this.tube(this.top, this.seat, 1.7, bike.paint);
    this.tube(this.bb, this.post, 1.9, bike.paint);
    pen.lay();
  }

  private readonly t0 = v();
  private readonly t1 = v();

  /** The back wheel, its stays and the saddle: closest to us. */
  bikeBack(lamp = true): void {
    const { pen, bike, p, t0, t1 } = this;
    this.tyre(this.hub, 0, p.spin);
    pen.lay();
    const w = bike.h + 1.6;
    for (const s of [-1, 1]) {
      this.at(t0, s * w, bike.r, 0);
      this.at(t1, s * w * 0.8, bike.r * 1.9, bike.r * 0.45);
      this.tube(t0, t1, 1.1, bike.paint);
      this.tube(t1, this.post, 1.1, bike.paint);
      pen.lay();
      pen.ball(t0.X, t0.Y, 2, 2, STEEL);
      pen.lay();
    }
    this.saddle(lamp);
  }

  saddle(lamp: boolean): void {
    const { pen, seat, post, p } = this;
    this.tube(post, seat, 1.3, STEEL);
    pen.lay();
    const c = Math.cos(p.roll) * 4;
    const s = Math.sin(p.roll) * 4;
    pen.trunk(seat.X - c, seat.Y - s, seat.X + c, seat.Y + s, seat.X + c * 0.6, seat.Y + s + 1, seat.X - c * 0.6, seat.Y - s + 1, 2, 1.6, BLACK);
    pen.lay();
    if (lamp) {
      // The reflector is what one sees first of him in the dusk.
      const x = Math.round(post.X);
      const y = Math.round(post.Y);
      for (let j = -2; j < 2; j++) for (let i = -2; i < 3; i++) pen.dot(x + i, y + j, (i + j < -1 ? 0xffb3a0 : 0xf04444) | GLOW);
      pen.lay();
    }
  }

  /** A wheel in space. Seen from straight behind it is a tyre with its tread, at an angle one sees rim and spokes. */
  private tyre(c: V, steer: number, spin: number): void {
    const { pen, bike, p } = this;
    const { r, h } = bike;
    const a = p.yaw + steer * Math.cos(p.pitch);
    // The axle, turned the way the wheel is.
    const over = p.roll + (p.pitch > 0 ? steer * Math.sin(p.pitch) * 0.5 : 0);
    const nx = Math.cos(over) * Math.cos(a);
    const ny = -Math.sin(over);
    const nz = -Math.cos(over) * Math.sin(a);
    let mx = nx;
    let my = ny + nz * DOWN;
    const s = Math.hypot(mx, my) || 1;
    mx /= s;
    my /= s;
    const flat = Math.abs(nz - ny * DOWN);
    const ra = r * flat;
    const wide = h * Math.min(1, s);
    const to = (nz < 0 ? 1 : -1) * wide * 0.7;
    const R = Math.ceil(r + 1);
    const W = Math.min(R, Math.ceil(Math.abs(mx) * (ra + wide) + Math.abs(my) * r) + 1);
    const cx = Math.floor(c.X) + 0.5;
    const cy = Math.floor(c.Y) + 0.5;
    const rim = bike.rim;
    for (let j = -R; j <= R; j++) {
      for (let i = -W; i <= W; i++) {
        const u = i * mx - j * my;
        const b = -i * my - j * mx;
        const q = b / r;
        if (q * q > 1) continue;
        if (u > ra + wide || -u > ra + wide) continue;
        const k = Math.sqrt(1 - q * q);
        if (Math.abs(u) > ra * k + wide * Math.min(1, k * 1.7)) continue;
        const e = ra > 1.5 ? (u - to) / ra : 9;
        const d = e * e + q * q;
        let col: number;
        if (d > 1) {
          const step = Math.floor((ARC[Math.round(q * 128) + 128]! + spin) * r * 0.36);
          col = u < -ra * k - wide * 0.45 ? TYRE[2] : ((step + (u > 0 ? 1 : 0)) & 1) === 0 ? TYRE[0] : TYRE[1];
        } else if (d > 0.68) col = d > 0.9 ? TYRE[1] : e * 0.6 - q > 0.55 ? TYRE[2] : TYRE[0];
        else if (bike.wheels === 'mag') {
          // Cast in one piece: a broad rim, five fat spokes, and holes that one can look through. Edge on there is only room for the colour.
          const g = ((((Math.atan2(q, e) + spin * 0.7) / (Math.PI * 2)) * 5) % 1 + 1) % 1;
          const hole = ra > 5 && d < 0.47 && d > 0.07 && Math.abs(g - 0.5) < 0.08 + d * 0.42;
          col = hole ? 0x232c4a : e * 0.5 + q > 0.35 ? rim[0] : d > 0.47 && e * 0.5 + q < -0.1 ? rim[2] : rim[1];
        } else if (d > 0.48) col = bike.wheels === 'glow' ? 0x68d3d5 | GLOW : q > -0.1 ? rim[2] : rim[1];
        else if (bike.wheels === 'disc') col = q > 0.15 ? rim[2] : rim[1];
        else {
          const g = ((((Math.atan2(q, e) + spin * 0.7) / (Math.PI * 2)) * 6) % 1 + 1) % 1;
          col = d < 0.05 || g < 0.24 ? 0xb4bdd2 : 0x232c4a;
        }
        pen.dot(cx + i - 0.5, cy + j - 0.5, col);
      }
    }
  }

  // ------------------------------------------------------------------ body

  /** One arm, sleeve and hand. */
  arm(left: boolean, c: Clothes, edge = INK, hand = true): void {
    const { pen, build } = this;
    const s = left ? this.shL : this.shR;
    const e = left ? this.elL : this.elR;
    const h = left ? this.haL : this.haR;
    const [r0, r1, r2] = build.armR;
    const dx = h.X - e.X;
    const dy = h.Y - e.Y;
    const n = Math.max(3, Math.hypot(dx, dy));
    // From behind, the forearm comes towards us from the bars: the fist is the far end of it.
    const far = this.holds(left);
    if (hand && far) this.fist(left, c);
    const wrist = far ? 4.6 : 2.4;
    pen.limb(e.X, e.Y, h.X - (dx / n) * wrist, h.Y - (dy / n) * wrist, r1, r2, c.fore);
    pen.lay(edge);
    pen.limb(s.X, s.Y, e.X, e.Y, r0, r1, c.sleeve);
    pen.lay(c.sleeve === c.fore ? -1 : edge);
    if (hand && !far) this.fist(left, c);
  }

  /** A hand at the end of its arm: a fist with a thumb and knuckles, or an open one with its fingers spread. */
  fist(left: boolean, c: Clothes): void {
    const { pen, p } = this;
    const h = left ? this.haL : this.haR;
    const e = left ? this.elL : this.elR;
    const r = this.build.armR[2] + 0.5;
    const t = c.hand;
    const dx = h.X - e.X;
    const dy = h.Y - e.Y;
    const n = Math.hypot(dx, dy) || 1;
    // Along the hand, and across it to the side of the thumb: towards his body, or up when the arm is stretched out.
    const ux = n < 3 ? 0 : dx / n;
    const uy = n < 3 ? 1 : dy / n;
    let vx = -uy;
    let vy = ux;
    if (vx * (left ? 1 : -1) * Math.abs(uy) - vy * Math.abs(ux) < 0) [vx, vy] = [-vx, -vy];
    const line = mix(t[0], INK, 0.4);
    if (left ? p.openL : p.openR) {
      for (const a of [-0.62, -0.22, 0.18, 0.56]) {
        const c0 = Math.cos(a);
        const s0 = Math.sin(a);
        const long = r + (Math.abs(a) < 0.3 ? 4 : 3);
        pen.limb(h.X, h.Y, h.X + (ux * c0 + vx * s0) * long, h.Y + (uy * c0 + vy * s0) * long, 1.2, 1.05, t, 0.3, -0.5);
      }
      pen.limb(h.X, h.Y, h.X + (ux * 0.25 + vx) * (r + 1.8), h.Y + (uy * 0.25 + vy) * (r + 1.8), 1.3, 1.1, t);
      pen.ball(h.X, h.Y, r - 0.3, r - 0.3, t, 0.3, -0.45);
      pen.lay();
      return;
    }
    pen.limb(h.X - ux * 0.6, h.Y - uy * 0.6, h.X + ux * 1.1, h.Y + uy * 1.1, r, r * 0.96, t, 0.35, -0.4);
    // Four fingers, three gaps between them.
    for (const k of [-1, 0, 1]) {
      const x = h.X + ux * r * 0.55 + vx * k * r * 0.52;
      const y = h.Y + uy * r * 0.55 + vy * k * r * 0.52;
      pen.crease(x, y, x + ux * 1.4, y + uy * 1.4, t[0]);
    }
    pen.lay();
    pen.limb(h.X - ux * 1.4 + vx * r * 0.72, h.Y - uy * 1.4 + vy * r * 0.72, h.X + ux * 1.2 + vx * r * 0.92, h.Y + uy * 1.2 + vy * r * 0.92, 1.35, 1.2, [t[1], t[1], t[2]]);
    pen.lay(line);
  }

  leg(left: boolean, c: Clothes): void {
    const { pen, build, p } = this;
    const h = left ? this.hipL : this.hipR;
    const k = left ? this.knL : this.knR;
    const f = left ? this.ftL : this.ftR;
    const shoe = left ? p.shoeL : p.shoeR;
    const [r0, r1, r2] = build.legR;
    const on = (left ? p.kickL : p.kickR) < 0.5 && !p.free;
    const dx = f.X - k.X;
    const dy = f.Y - k.Y;
    // On the pedals one sees the back of a leg: the thigh, the hollow of the knee, the calf high up on the shin, and a narrow ankle.
    const ankle = on ? r2 - 0.7 : r2;
    // Dark trousers are the colour of a road in the shade. The light of the sky along the outside keeps the leg, and all it does, in sight.
    const edge = p.free ? -1 : skyline(c.trousers);
    const below = p.free ? -1 : skyline(c.shin);
    pen.limb(k.X, k.Y, k.X + dx * 0.94, k.Y + dy * 0.94, ankle + 0.1, ankle - 0.1, c.sock);
    pen.lay();
    if (on) {
      pen.limb(k.X, k.Y, k.X + dx * 0.36, k.Y + dy * 0.36, r1 - 0.5, r1 + 0.2, c.shin);
      pen.limb(k.X + dx * 0.36, k.Y + dy * 0.36, k.X + dx * 0.78, k.Y + dy * 0.78, r1 + 0.2, ankle + 0.2, c.shin);
      if (below >= 0) pen.rim(left, below);
      pen.lay();
      pen.limb(h.X, h.Y, k.X, k.Y, r0, r1 - 0.2, c.trousers);
      if (edge >= 0) pen.rim(left, edge);
      pen.lay(c.trousers[0]);
      pen.crease(k.X - 1.5, k.Y + 1, k.X + 1.5, k.Y + 1, c.shin[0]);
    } else {
      pen.limb(h.X, h.Y, k.X, k.Y, r0, r1, c.trousers);
      if (edge >= 0) pen.rim(left, edge);
      pen.lay();
      pen.limb(k.X, k.Y, k.X + dx * 0.74, k.Y + dy * 0.74, r1, r2, c.shin);
      if (below >= 0) pen.rim(left, below);
      pen.lay(c.trousers[0]);
    }
    const { key } = this;
    key['4'] = c.shoe[2];
    key['3'] = c.shoe[1];
    key['2'] = c.sole;
    key['5'] = c.shoe[0];
    key['1'] = mix(c.sole, INK, 0.4);
    key['w'] = c.sole;
    key['a'] = c.tab;
    const slant = !on ? 0 : clamp(Math.tan(p.roll) * 0.6, -0.5, 0.5);
    if (shoe === 'heel') pen.art(f.X, f.Y + 2.5, HEEL, key, slant);
    else if (shoe === 'side') {
      // The toes point the way the leg goes, also when it crosses over to the other side.
      const l = Math.abs(f.X - h.X) > 8 ? f.X < h.X : left;
      pen.art(f.X + (l ? -2.5 : 2.5), f.Y + 1, l ? SIDE_L : SIDE, key, 0);
    }
    else if (shoe === 'sole') pen.art(f.X, f.Y, SOLE, key, 0, left ? 0.15 : -0.15);
    else pen.art(f.X, f.Y + 1, TOE, key, 0);
    pen.lay();
  }

  /** The seat of his trousers. */
  hips(t: Tone, seam = true): void {
    const { pen, build, hip, hipL: l, hipR: r } = this;
    pen.trunk(l.X, l.Y - 1, r.X, r.Y - 1, r.X, r.Y + 1, l.X, l.Y + 1, build.hipR, build.hipR, t, -0.5, 0.45);
    if (seam) pen.crease(hip.X, hip.Y - 1, hip.X, hip.Y + build.hipR + 1, t[0]);
    pen.lay();
  }

  /** Between collar and head: a neck. When we see his face, the shade of his chin lies on it. */
  nape(t: Tone): void {
    const { pen, neck, skull, p } = this;
    const face = Math.cos(p.turn) < -0.3;
    pen.limb(neck.X, neck.Y + (p.front ? -2 : -3), skull.X, skull.Y + 6, 3.9, 3.7, t, 0.6, -0.1);
    if (face) {
      const x = Math.floor(skull.X + Math.sin(p.turn) * 3);
      const y = Math.floor(skull.Y);
      for (let j = 8; j < 16; j++) for (let i = -5; i < 6; i++) if (j < 15 - Math.abs(i) * 0.5) pen.on(x + i, y + j, t[0]);
    }
    pen.lay();
  }

  /** The back, from the shoulders to below the waist. Left in the hand, so that seams and stripes can be painted on it before it is laid down. */
  torso(t: Tone, down = 0): void {
    const { pen, build, shL, shR, hipL, hipR } = this;
    down -= this.hem;
    pen.trunk(shL.X, shL.Y, shR.X, shR.Y, hipR.X, hipR.Y - 1 + down, hipL.X, hipL.Y - 1 + down, build.shoulderR, build.waistR, t);
  }

  /** A point on the back: `u` -1..1 from the left shoulder to the right, `w` 0..1 from the neck to the hips. */
  backX(u: number, w: number): number {
    const { shL, shR, hipL, hipR } = this;
    const a = (u + 1) / 2;
    const top = shL.X + (shR.X - shL.X) * a;
    return top + (hipL.X + (hipR.X - hipL.X) * a - top) * w;
  }

  backY(u: number, w: number): number {
    const { shL, shR, hipL, hipR } = this;
    const a = (u + 1) / 2;
    const top = shL.Y + (shR.Y - shL.Y) * a;
    return top + (hipL.Y + (hipR.Y - hipL.Y) * a - this.hem - top) * w;
  }
}

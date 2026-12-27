import type { Bitmap } from '../art/Bitmap.ts';
import type { Rows, Tone } from '../art/Figure.ts';
import type { Ramp } from '../art/Palette.ts';
import { Pen } from '../art/rideout/riders/Pen.ts';
import { Rig, createPose, type Bike, type Build, type Clothes, type Pose } from '../art/rideout/riders/Rig.ts';
import { heldAt } from '../art/rideout/riders/index.ts';
import type { Hand, Rider } from '../rideout/Contract.ts';
import { PIVOT, createStroke, stroke } from '../rideout/Stroke.ts';
import { Spring, TAU, clamp, clamp01, damp, lerp, smoothstep } from '../utils/Math.ts';
import type { SammyLook } from './SammyArt.ts';
import { Falls, type Way } from './SammyBackFalls.ts';
import { BackHead } from './SammyBackHead.ts';
import { SKIN } from './SammyHead.ts';

const three = (r: Ramp): Tone => [r[1], r[2], r[3]];
/** Jeans. Lighter than from the side: from behind they ride on dark asphalt, and his legs are what one looks at. */
const NAVY: Tone = [0x2f4279, 0x4c69ae, 0x7a9adb];
const STEEL: Tone = [0x5b6787, 0x98a3bf, 0xdde3ee];
const FIST: Tone = [SKIN[2], SKIN[3], SKIN[4]];

/** The bicycles of the locker, as in `SammyArt`, but nearer. */
const BIKES: Record<SammyLook['frame'], Pick<Bike, 'r' | 'h' | 'base' | 'seat' | 'bb' | 'head' | 'crown' | 'grip' | 'crank' | 'tread'> & { drop?: boolean }> = {
  bmx: { r: 15, h: 3.4, base: 50, seat: [28, 14], bb: [15.6, 22], head: [34, 40], crown: [28, 42], grip: [20, 41, 39], crank: 6.6, tread: 8 },
  cruiser: { r: 15, h: 3.9, base: 52, seat: [27, 13], bb: [15.2, 22], head: [36, 40], crown: [28, 43], grip: [21, 45, 35], crank: 6.6, tread: 8.4 },
  track: { r: 15.4, h: 2.3, base: 48, seat: [30, 15], bb: [16, 21], head: [34, 40], crown: [28, 42], grip: [12.5, 38, 42], crank: 6.6, tread: 7.4, drop: true },
  mini: { r: 11.6, h: 3, base: 46, seat: [27, 12], bb: [14.5, 20], head: [31, 37], crown: [23, 39], grip: [19.5, 43, 37], crank: 6.4, tread: 8 },
};

const BODY: Build = {
  hips: 4.6, hipR: 5.4, back: 19, shoulders: 8.2, shoulderR: 4.6, waistR: 4.4,
  arm: 12, armR: [4.2, 3.7, 3.1], leg: 15.4, legR: [5, 4, 3], neck: 15.5,
};

/** Small and flat: lid in the light, a dark line under the flap, one buckle. */
const BAG: Rows = [
  '..44444444433..',
  '.4444444443333.',
  '443333333333332',
  '433333333333322',
  '4333333w3333322',
  '2222222w2222221',
  '111111www111111',
  '322222222222221',
  '.2222222222211.',
  '..22222222111..',
];

/** Comes, stays and goes again: from `a` to `b` it grows, from `c` to `d` it fades. */
const pulse = (u: number, a: number, b: number, c: number, d: number): number => smoothstep(a, b, u) * (1 - smoothstep(c, d, u));

type Moving<T> = { -readonly [K in keyof T]: T[K] extends readonly [number, number] ? [number, number] : T[K] extends readonly [number, number, number] ? [number, number, number] : T[K] };

/** Pixels the road rises in the picture on its way to the horizon, and how far behind him the camera is, in metres. */
const UPHILL = 150;
const CAMERA = 6;
/** Where what he holds points in a blow, in radians against the clock with the right hand, and how far it turns for that in the time in which it changes hands by half. */
const REST = [0.7, 0.42] as const;
const COILS = [2.25, 1.05] as const;
const LANDS = [0, 2.7] as const;
const FOLLOWS = [-0.87, 0.5] as const;
/** And held up for everybody to see. */
const LIFTED = [1.2, 0.3] as const;
/** Behind the line, when he has won: seconds until he has understood it, until he turns round to the others, and from one time to the next. */
const GETS_IT = 0.2;
const THANKS = 4.4;
const AGAIN = 5.6;

/** Sammy from behind, for the ride-out. Drawn afresh every frame, in whatever he is wearing. */
export class SammyBack {
  /** The canvas `SammyArt` draws on, too: 128 by 128. The road is at (`cx`, `cy`). */
  readonly bmp: Bitmap;
  readonly cx = 64;
  readonly cy = 120;
  private readonly grip: { -readonly [K in keyof Hand]: Hand[K] } = { x: 14, y: 40, k: 1, flip: false, behind: false };
  private readonly pen: Pen;
  private readonly rig: Rig;
  private readonly pose: Pose = createPose();
  private readonly head = new BackHead();
  private look: SammyLook | null = null;
  private bike!: Bike;
  /** The same bicycle, further down the road. */
  private far!: Moving<Bike>;
  private clothes!: Clothes;
  private jacket: Tone = [0, 0, 0];
  private bagKey: Record<string, number> = {};
  private strap = 0;

  private last = 0;
  /** Seconds he has been up on the back wheel. */
  private up = 0;
  /** And seconds since he has begun to boost. */
  private boost = 0;
  private spin = 0;
  /** How far the wobble on the back wheel has come. Counted up, as its pace changes. */
  private wobble = 0;
  private before: Rider['act'] = 'ride';
  /** How he comes off: over the back, to the side, or over the bars. */
  private way: Way = 'side';
  private toward: -1 | 1 = 1;
  private readonly falls = new Falls();
  /** Whether he had something in his hand when he began to swing. */
  private struck = false;
  /** Which hand has the weapon: -1 the left one, 1 the right one, and in between it is on its way. And where it points, in radians against the clock. */
  private armed = 1;
  /** Seconds since he has won. */
  private joy = 0;
  private angle: number = REST[0];
  /** Radians his head goes round in a somersault. */
  private tip = 0;
  /** How far it gets in this picture. */
  private pass = 0;
  /** How hard he sprints, and how far he is into a bend: 0..1 and -1..1. */
  private low = 0;
  private into = 0;
  /** What is left of a bend when one waits a little: a quick turn has hardly any of it, a long bend all. */
  private held = 0;
  /** How high he was in the last picture. */
  private high = 0;
  /** How fast he was in the last picture. */
  private pace = 0;
  private readonly bag = new Spring(0, 120, 9);
  private readonly hair = new Spring(0, 90, 7);
  private readonly rise = new Spring(0, 90, 8);
  private readonly beat = createStroke();
  /** Sits in the saddle: at the light, and when he rolls out. */
  private readonly rest = new Spring(1, 70, 14);
  private readonly bend = new Spring(0, 700, 46);
  /** How deep he goes into his knees when he comes down. */
  private readonly squat = new Spring(0, 240, 15);

  constructor(bmp: Bitmap, pen = new Pen(bmp)) {
    this.bmp = bmp;
    this.pen = pen;
    this.rig = new Rig(this.pen, this.cx, this.cy);
  }

  /** Where he holds what he has in his hand. Nowhere, until he has his hands on the bars again. */
  get hand(): Hand | null {
    return this.pose.free && !this.falls.on ? null : this.grip;
  }

  /** Pixels his back tyre is to the right of him. */
  get tyre(): number {
    return this.pose.bx;
  }

  private dress(look: SammyLook): void {
    this.look = look;
    const jacket = three(look.jacket);
    this.jacket = jacket;
    this.bike = {
      ...BIKES[look.frame], paint: three(look.bike), bars: STEEL, tape: look.bag[2], wheels: look.wheels,
      rim: look.wheels === 'spoke' ? [0x7f8bab, 0xaab4cc, 0xf2f4fa] : [look.bike[1], look.bike[2], look.bike[4]],
    };
    this.clothes = { trousers: NAVY, shin: NAVY, sock: [0xaab4cc, 0xe8ecf5, 0xffffff], shoe: [0x9aa6c4, 0xd3d9e6, 0xffffff], tab: look.jacket[2], sole: 0x8a96b8, sleeve: jacket, fore: jacket, hand: FIST };
    // iPhones have `structuredClone` only since iOS 15.4.
    this.far = JSON.parse(JSON.stringify(this.bike)) as Moving<Bike>;
    const g = look.bag;
    this.bagKey = { 1: g[0], 2: g[1], 3: g[2], 4: g[3], w: 0xfff3d9 };
    this.strap = g[2];
  }

  /** `time`: seconds of city life, for hair and blinking. */
  draw(look: SammyLook, rider: Rider, time: number): void {
    if (look !== this.look) this.dress(look);
    const dt = Math.min(0.05, Math.max(0, time - this.last));
    this.last = time;
    this.pass = dt / 0.03;
    this.think(rider, time, dt);
    const { pen, rig, falls, pose: p } = this;
    pen.begin();
    rig.place(this.bike, BODY, p);
    if (rider.act === 'fall' || rider.act === 'sit' || rider.act === 'up') {
      // Until he is up again, `think` has only said how he will sit then.
      if (rider.act === 'up') falls.keep(rig, p);
      falls.pose(this.way, rider.act === 'fall' ? rider.at : rider.act === 'sit' ? 1 + rider.at : 2 + rider.at, this.toward, p);
      this.tumbling();
    } else {
      falls.keep(rig, p);
      p.hold = falls.askew = this.tip = 0;
      this.limber();
      this.riding();
    }
    if (p.mood === 'dizzy') this.stars(time);
    pen.outline();
    this.holds(rider);
  }

  // ------------------------------------------------------------------ how he moves

  private think(r: Rider, time: number, dt: number): void {
    const { pose: p } = this;
    // With balance left it was the back wheel that threw him. A car takes the speed away at once, a blow does not.
    if (r.act === 'fall' && this.before !== 'fall') {
      this.way = r.balance > 0 ? 'back' : r.v < this.pace * 0.75 ? 'over' : 'side';
      // On the back wheel he hangs to the left of his bicycle, so that is where he sits down.
      this.toward = this.way === 'back' ? 1 : r.side;
    }
    this.before = r.act;
    this.pace = r.v;
    this.joy = r.home === 1 ? this.joy + dt : 0;
    this.up = r.wheel > 0.25 && r.act !== 'fall' ? this.up + dt : 0;
    this.boost = r.boosting ? this.boost + dt : 0;
    this.spin = (this.spin + (r.act === 'sit' ? 0 : r.v) * dt * 1.4) % (TAU * 64);
    const lean = this.bend.step(r.lean, dt);
    this.held = damp(this.held, lean, 2.2, dt);
    const { held } = this;
    const rest = clamp01(this.rest.step(r.v < 2.5 && r.wheel < 0.1 && r.act === 'ride' ? 1 : 0, dt));
    const a = r.pedal * TAU;
    const k = stroke(r.pedal, r.push * (1 - rest), lean, this.beat);
    const sprint = clamp01((r.push - 1) * 2);

    p.crank = a;
    p.spin = this.spin;
    p.free = p.front = p.over = p.openL = p.openR = false;
    p.bx = p.by = 0;
    p.kickL = p.kickR = p.left = p.right = 0;
    p.shoeL = p.shoeR = 'heel';
    p.mood = time % 3.7 < 0.13 ? 'blink' : 'calm';

    // Everything goes on below his head, and that stays calm. In a quick turn his shoulders go further than the bicycle, in a long bend it is the other way round.
    p.pitch = 0;
    p.roll = k.roll + held * 0.2;
    p.yaw = lean * 0.32 + held * 0.1;
    p.steer = k.steer;
    // It swings around the pedals: they stay, he stays, and the tyre goes from side to side.
    p.bx = -Math.sin(k.swing) * PIVOT;
    p.hipX = k.hipX - p.bx - (lean * 0.34 + held * 0.2) * 14;
    p.hipY = k.hipY - rest * 6 - Math.abs(held) * 1.5;
    p.hipZ = k.hipZ + rest * 3;
    p.hipTilt = k.hipTilt;
    p.lean = 0.45 + k.lean - rest * 0.45;
    p.side = k.side - held * 0.16;
    p.shrug = k.shrug;
    p.twist = k.twist;
    // He looks into the bend.
    p.turn = lean * 0.85;
    p.headX = k.headX;
    p.headY = k.headY - sprint * 1.5;
    this.low = sprint;
    this.into = lean;
    // Waiting, he has a foot on the road.
    const foot = smoothstep(0.6, 1, rest) * (1 - smoothstep(0.3, 2.2, r.v));
    if (foot > 0) {
      p.kickL = foot;
      [p.klx, p.kly, p.klz] = [-8, -38 - p.hipY, -2];
      p.shoeL = foot > 0.5 ? 'side' : 'heel';
      p.hipX -= foot * 1.5;
    }

    // He throws himself into it: for a moment he lies low over the bars, then he is up on his pedals and sprints.
    const dives = smoothstep(0, 0.09, this.boost) * (1 - smoothstep(0.26, 0.46, this.boost));
    p.lean += 0.42 * dives;
    p.hipY -= 4 * dives;
    p.hipZ -= 3 * dives;
    p.headY -= 4 * dives;

    this.flies(r, dt);
    if (r.wheel > 0) this.wheelie(r, dt, time);
    if (r.act === 'swing') this.swing(r);
    else if (r.act === 'hit') this.knocked(r.side, r.at, r.weapon !== null);
    else if (this.joy > GETS_IT) this.wins(r, time);
    else if (r.act === 'eat') {
      p.right = 1;
      [p.rx, p.ry, p.rz] = [-3, 10, 4];
      p.turn = 1.95;
      p.mood = 'bliss';
    } else if (r.act === 'ride' && r.wheel < 0.1 && sprint < 0.1 && Math.abs(lean) < 0.25) {
      // Now and then a look over his shoulder: chin down to it, the shoulder goes back and drops, and at once his eyes are on the road again.
      const u = time % 9.3;
      const k = smoothstep(0, 0.12, u) * (1 - smoothstep(0.34, 0.46, u));
      if (time > 6 && k > 0) {
        const s = Math.floor(time / 9.3) % 2 ? 1 : -1;
        p.turn += (s * 1.95 - p.turn) * k;
        p.twist += s * 0.55 * k;
        p.shrug += s * 0.2 * k;
        p.side += s * 0.06 * k;
        p.headX += s * 1.5 * k;
        p.headY -= 2 * k;
      }
    }
    // Whatever hangs on him comes a little later.
    const late = r.act === 'ride' ? Math.cos(a - 1) * r.push * (1 - rest) : 0;
    this.bag.step(-p.side * 7 - p.roll * 3 + late * 1.3, dt);
    this.hair.step(-(this.bend.velocity * 1.1) - p.side * 4 - late * 1.2 + Math.sin(time * 7.3) * 0.5, dt);
    this.rise.step(Math.min(4, r.v * 0.12) + Math.sin(time * 11) * 0.6 + r.y * 2 + sprint * 1.5, dt);
  }

  /** Off a ramp: he stands up out of the saddle, pulls the bicycle up after him and stretches his legs for the road. Down there they give way. */
  private flies(r: Rider, dt: number): void {
    const { pose: p } = this;
    const climb = dt > 0 ? (r.y - this.high) / dt : 0;
    if (r.y <= 0 && this.high > 0) this.squat.velocity = -110;
    this.high = r.y;
    const low = this.squat.step(0, dt);
    p.hipY += low;
    p.headY += low * 0.35;
    p.lean -= low * 0.03;
    if (r.y <= 0) return;
    const k = clamp01(r.y / 0.35);
    p.hipY += 7 * k;
    p.hipZ -= 3 * k;
    p.lean += 0.25 * k;
    p.pitch += clamp01(climb / 5) * 0.32 * k - clamp01(-climb / 5) * 0.16 * k;
  }

  /**
   * Up on the back wheel one gets taller. The wheel stands under his middle, the frame rises in front of him, and he stands long and proud above it. A leg swings
   * out for balance, then the other one, and when that goes well a hand trails over the road.
   */
  private wheelie(r: Rider, dt: number, time: number): void {
    const { pose: p } = this;
    const k = smoothstep(0, 1, clamp01(r.wheel / 0.7));
    const far = clamp01((r.wheel - 0.74) / 0.26);
    // First he looks for his balance, then he has it, and the longer it lasts the more he has to work for it.
    const tired = clamp01((this.up - 1.6) / 1.4);
    const shake = (0.05 * Math.exp(-this.up * 2.6) + 0.025 + tired * 0.05 + far * 0.13) * k;
    this.wobble = (this.wobble + (3.2 + tired * 1.6 + far * 4.5) * dt) % (TAU * 64);
    const w = Math.sin(this.wobble) * shake + Math.sin(this.wobble * 2 + 1) * shake * 0.25;
    p.pitch = Math.max(p.pitch, r.wheel * 1.55);
    p.roll = p.roll * (1 - 0.5 * k) + w + 0.07 * k;
    p.steer = (0.35 - w * 2) * k;
    p.yaw = p.yaw * 0.5 + 0.16 * k;
    p.side = p.side * (1 - 0.4 * k) - w * 1.1;
    p.lean += (0.05 - far * 0.55 - p.lean) * k;
    // Over the wheel, whatever that does.
    p.bx *= 1 - k;
    p.hipX = p.hipX * (1 - k) - Math.sin(p.roll) * 30 * k;
    p.hipY += (5.5 - far * 9 - p.hipY) * k;
    p.hipZ -= (2 + far * 5) * k;
    p.hipTilt = p.hipTilt * (1 - k) - w * 0.6;
    p.shrug = w * 0.4;
    p.twist *= 1 - k;
    // His head stays where it is, whatever goes on below it.
    p.headX = w * 6 * k;
    p.headY *= 1 - k;
    p.turn *= 0.7;
    const sure = (r.act === 'ride' ? 1 : 0) * clamp01((0.88 - r.wheel) * 12) * clamp01((r.wheel - 0.5) * 8);
    const u = this.up - 0.75;
    if (sure > 0 && u > 0) {
      // Legs for 1.3 seconds, the hand for 1.1, and from the beginning.
      const t = u % 2.6;
      const legL = sure * pulse(t, 0, 0.16, 0.44, 0.62);
      const legR = sure * pulse(t, 0.6, 0.78, 1.06, 1.24);
      const hand = sure * pulse(t, 1.24, 1.5, 2.3, 2.56);
      const out = legL + legR;
      p.hipY += 2.5 * out;
      p.side += (legL - legR) * 0.12 - hand * 0.2;
      p.hipX += (legL - legR) * 2 + hand * 2;
      p.hipTilt += (legR - legL) * 0.2;
      p.roll += (legL - legR) * 0.04;
      p.headX += (legR - legL) * 1.5;
      if (legL > 0) [p.kickL, p.klx, p.kly, p.klz] = [legL, -17, -14 + 2 * legL, 2];
      if (legR > 0) [p.kickR, p.krx, p.kry, p.krz] = [legR, 17, -14 + 2 * legR, 2];
      if (legL > 0.45) p.shoeL = 'side';
      if (legR > 0.45) p.shoeR = 'side';
      if (hand > 0) {
        p.left = hand;
        [p.lx, p.ly, p.lz] = [-11 + Math.sin(time * 5) * 1.5, -23, -2];
        p.shrug -= 0.22 * hand;
        p.turn -= 0.5 * hand;
        p.openL = hand > 0.5 && !(r.weapon && this.armed < 0);
      }
    }
    if (far > 0) {
      p.kickL = far;
      [p.klx, p.kly, p.klz] = [-12, -13, 12];
      p.shoeL = far > 0.5 ? 'toe' : 'heel';
    }
  }

  /**
   * Coils up with his hand far behind him, throws all he has into the blow, and is carried on by it until he has to catch himself on the bars.
   * With nothing in his hand it is the open hand on the side of whoever is there, and the shoulder behind it.
   */
  private swing(r: Rider): void {
    const { pose: p } = this;
    const { at, side: s } = r;
    const wind = pulse(at, 0, 0.26, 0.34, 0.47);
    const hit = pulse(at, 0.34, 0.47, 0.6, 0.76);
    const down = pulse(at, 0.6, 0.76, 0.84, 1);
    const off = clamp01(wind + hit + down);
    // Bread that breaks, or a biscuit that flies off, leaves him in the middle of the same swing.
    if (r.weapon || at < 0.4) this.struck = r.weapon !== null;
    if (this.struck) {
      const x = s * (wind * 9 + hit * 24 + down * 12);
      const y = wind * 18 + hit * 5 - down * 14;
      const z = -wind * 6 + hit * 2 + down * 8;
      if (s < 0) [p.left, p.lx, p.ly, p.lz] = [off, x / (off || 1), y / (off || 1), z / (off || 1)];
      else [p.right, p.rx, p.ry, p.rz] = [off, x / (off || 1), y / (off || 1), z / (off || 1)];
      p.side += s * (-wind * 0.34 + hit * 0.44 + down * 0.34);
      p.shrug += s * (-wind * 0.3 + hit * 0.02 + down * 0.26);
      p.twist += s * (wind * 0.6 - hit * 0.35 - down * 0.7);
      p.hipX += s * (-wind * 2.5 + hit * 3 + down * 1);
      p.headY += wind * 1 - down * 3;
    } else {
      const x = s * (wind * 5 + hit * 25 + down * 11);
      const y = wind * 1 + hit * 2 - down * 9;
      const z = -wind * 4 + hit * 3 + down * 8;
      if (s < 0) [p.left, p.lx, p.ly, p.lz, p.openL] = [off, x / (off || 1), y / (off || 1), z / (off || 1), true];
      else [p.right, p.rx, p.ry, p.rz, p.openR] = [off, x / (off || 1), y / (off || 1), z / (off || 1), true];
      p.side += s * (-wind * 0.3 + hit * 0.5 + down * 0.2);
      p.shrug += s * (-wind * 0.1 - hit * 0.1 + down * 0.1);
      p.twist += s * (wind * 0.5 - hit * 0.3 - down * 0.3);
      p.hipX += s * (-wind * 3 + hit * 5 + down * 2);
    }
    // The bicycle goes the other way.
    p.roll += s * (wind * 0.12 - hit * 0.2 - down * 0.08);
    p.lean += hit * 0.12 + down * 0.2;
    p.turn = s * (0.7 * wind + 0.95 * hit + 0.7 * down);
  }

  /**
   * Knocked towards `s`. It goes through him from top to bottom: the shoulder gives way, the head is left behind and then flies after it, the hips
   * follow, then the bicycle. A foot goes down on the road, pushes, and up he comes, a little too far.
   */
  private knocked(s: -1 | 1, at: number, armed: boolean): void {
    const { pose: p } = this;
    const shoulder = pulse(at, 0, 0.1, 0.4, 0.68);
    const late = pulse(at, 0, 0.07, 0.09, 0.2);
    const head = pulse(at, 0.12, 0.28, 0.42, 0.72);
    const hips = pulse(at, 0.06, 0.36, 0.5, 0.92);
    const wheels = pulse(at, 0.12, 0.42, 0.55, 0.95);
    const back = pulse(at, 0.68, 0.84, 0.88, 1);
    p.side += s * (0.62 * shoulder - 0.2 * back);
    p.shrug += s * (0.3 * shoulder - 0.12 * back);
    p.twist += s * 0.45 * shoulder;
    p.headX += s * (5.5 * head - 6 * late - 1.5 * back);
    p.headY -= 3 * head + 2 * late;
    p.hipX += s * (7 * hips - 2.5 * back);
    p.hipTilt += s * 0.35 * hips;
    p.roll += s * (0.42 * wheels - 0.1 * back);
    p.yaw += s * 0.3 * wheels;
    p.turn = -s * 0.7 * shoulder;
    if (at > 0.08 && at < 0.8) p.mood = 'oh';
    // The hand on the other side looks for something to hold on to. Never the one on the side the blow came from: in front of the star that would be a blow of his own.
    const grab = pulse(at, 0.04, 0.2, 0.52, 0.8);
    const beat = Math.sin(at * 34) * 3;
    const foot = pulse(at, 0.08, 0.36, 0.55, 0.96);
    // He drops into the saddle, or that foot would never get there.
    p.hipY -= 8 * foot;
    const road = -37 - p.hipY;
    if (s > 0) {
      [p.right, p.rx, p.ry, p.rz] = [grab, 18, 13 + beat, -2];
      p.openR = grab > 0.5 && !(armed && this.armed > 0);
      [p.kickR, p.krx, p.kry, p.krz] = [foot, 17, road, 0];
      if (foot > 0.4) p.shoeR = 'side';
    } else {
      [p.left, p.lx, p.ly, p.lz] = [grab, -18, 13 + beat, -2];
      p.openL = grab > 0.5 && !(armed && this.armed < 0);
      [p.kickL, p.klx, p.kly, p.klz] = [foot, -17, road, 0];
      if (foot > 0.4) p.shoeL = 'side';
    }
  }

  /**
   * First of all of them. Up on the back wheel, and a fist goes up; when the wheel is down again, both of them, right in front of the sun; and then he turns round and
   * waves to those behind him, and again. What he holds goes up with his hand. He never stands still in it, also when the bicycle does.
   */
  private wins(r: Rider, time: number): void {
    const { pose: p } = this;
    const t = this.joy - GETS_IT;
    const k = smoothstep(0, 0.2, t);
    const down = 1 - smoothstep(0.08, 0.5, r.wheel);
    const waves = t < THANKS ? 0 : down * pulse((t - THANKS) % AGAIN, 0, 0.3, 2, 2.35);
    const both = k * down * (1 - waves);
    const beat = Math.abs(Math.sin(time * 7.2));
    const s = this.armed < 0 ? -1 : 1;
    // The other hand holds the bars while the wheel is up.
    const one = [lerp(10, 9 + 5 * Math.sin(time * 9), waves), 19.5 + 4.5 * beat, -1] as const;
    const two = [11, 19.5 + 4 * beat, -1] as const;
    if (s > 0) {
      [p.right, p.rx, p.ry, p.rz] = [k, ...one];
      if (both > 0) [p.left, p.lx, p.ly, p.lz] = [both, -two[0], two[1], two[2]];
    } else {
      [p.left, p.lx, p.ly, p.lz] = [k, -one[0], one[1], one[2]];
      if (both > 0) [p.right, p.rx, p.ry, p.rz] = [both, ...two];
    }
    if (!r.weapon) [p.openL, p.openR] = [s < 0 && waves > 0.4, s > 0 && waves > 0.4];
    // Up out of the saddle with every beat, chest out, and his fists above his head.
    const stands = down * (1 - clamp01(this.rest.value));
    p.hipY += k * (3.5 * stands + 1.6 * beat * down);
    p.lean += (-0.06 - p.lean) * k * down;
    p.side += s * 0.1 * k * (1 - both);
    p.shrug -= s * 0.18 * k * (1 - both);
    p.roll += 0.05 * Math.sin(time * 3.6) * both * stands;
    p.headY -= 1.5 * k;
    p.turn += (s * 1.95 - p.turn) * waves;
    p.twist += s * 0.3 * waves;
    p.mood = 'joy';
  }

  // ------------------------------------------------------------------ how he looks

  /** What a rider's joints do that bones and pedals alone would not make them do. */
  private limber(): void {
    const { rig, pose: p, low, into } = this;
    // In a sprint his elbows go down. In a bend the outer one rises to his shoulder, and the inner knee opens.
    // Up on the back wheel he has long arms, and his hands are further out than his elbows.
    const up = smoothstep(0.35, 0.9, p.pitch);
    for (const [e, sh, ha, grip, off, s] of [[rig.elL, rig.shL, rig.haL, rig.gripL, p.left, -1], [rig.elR, rig.shR, rig.haR, rig.gripR, p.right, 1]] as const) {
      const outer = Math.max(0, -into * s);
      // The grip on the outside would be gone behind his shoulder. It stays beside his waist, where one sees what he holds on to,
      // and in a deep bend, where his whole back turns over it, a hand's breadth further out.
      // The same when he turns his back on it for a blow.
      const gone = clamp01((3 - s * (grip.X - sh.X)) / 7);
      const near = Math.max(clamp01(outer * 1.3), gone) * (1 - up) * 0.85;
      if (near > 0) {
        rig.set(grip, lerp(grip.x, sh.x + s * (4 + outer * 8), near), lerp(grip.y, sh.y - 13 + outer * 2, near), lerp(grip.z, sh.z, near));
        if (off < 0.5) rig.set(ha, grip.x, grip.y, grip.z);
      }
      // On the back wheel the bars would come up to his ears. He pulls them wide and low, with long arms.
      if (up > 0) {
        const k = up * 0.75;
        rig.set(grip, lerp(grip.x, sh.x + s * 13, k), lerp(grip.y, sh.y - 9, k), grip.z);
        if (off < 0.5) rig.set(ha, grip.x, grip.y, grip.z);
      }
      if (off > 0.5) continue;
      const x = lerp(e.x, sh.x + s * (12 + outer * 3), near);
      // Never as high as the shoulder, or his forearm would be gone behind it.
      const y = Math.min(e.y - 2.5 * low + outer * 2, sh.y - 4 + outer * 1.5);
      rig.set(e, lerp(x, (sh.x + ha.x) / 2 + s * 1.5, up), lerp(y, (sh.y + ha.y) / 2 - 3, up), e.z);
    }
    const out = Math.max(0, Math.abs(into) - 0.15) * 6;
    if (out > 0) {
      const left = into < 0;
      const k = left ? rig.knL : rig.knR;
      if ((left ? p.kickL : p.kickR) < 0.1) rig.set(k, k.x + Math.sign(into) * out, k.y + out * 0.15, k.z);
    }
  }

  private riding(): void {
    const { rig, pose: p, clothes: c } = this;
    const l = p.left > 0.3;
    const r = p.right > 0.3;
    rig.bikeFront();
    // In a bend the arm on the inside reaches down past his knee.
    const past = Math.abs(this.into) > 0.3 && !this.falls.on ? Math.sign(this.into) : 0;
    if (!l && past >= 0) rig.arm(true, c, this.jacket[0]);
    if (!r && past <= 0) rig.arm(false, c, this.jacket[0]);
    rig.bikeFrame();
    rig.leg(true, c);
    rig.leg(false, c);
    if (!l && past < 0) rig.arm(true, c, this.jacket[0]);
    if (!r && past > 0) rig.arm(false, c, this.jacket[0]);
    rig.bikeBack();
    this.trunk();
    if (l) rig.arm(true, c, this.jacket[0]);
    if (r) rig.arm(false, c, this.jacket[0]);
    this.top();
  }

  private trunk(): void {
    const { rig, pen, jacket: t, pose: p } = this;
    rig.hips(NAVY);
    rig.torso(t, -1);
    const X = (u: number, w: number): number => rig.backX(u, w);
    const Y = (u: number, w: number): number => rig.backY(u, w);
    // The yoke, and two folds that pull towards the side he bends to.
    pen.crease(X(-0.95, 0.3), Y(-0.95, 0.3), X(0.95, 0.3), Y(0.95, 0.3), t[0]);
    const k = p.side + p.roll;
    pen.crease(X(-0.7, 0.5), Y(-0.7, 0.5), X(-0.1 + k * 0.5, 0.72), Y(-0.1, 0.72), t[0]);
    pen.crease(X(0.9, 0.45), Y(0.9, 0.45), X(0.35 + k * 0.5, 0.66), Y(0.35, 0.66), t[0]);
    pen.lay();
    this.sling();
  }

  /** The bag on the small of his back and its strap over the left shoulder. It is late for every bend. */
  private sling(): void {
    const { rig, pen, pose: p } = this;
    if (p.front) {
      pen.limb(rig.shR.X - 3, rig.shR.Y - 3, rig.hipL.X, rig.hipL.Y - 3, 1.2, 1.2, [this.strap, this.strap, this.strap]);
      pen.lay(this.jacket[0]);
      return;
    }
    const swing = clamp(this.bag.value, -5, 5);
    const x = rig.backX(0.16, 0.66) + swing;
    const y = rig.backY(0.16, 0.66) + Math.abs(swing) * 0.15;
    const strap: Tone = [this.strap, this.strap, this.strap];
    // From the left shoulder down to it.
    pen.limb(rig.shL.X + 1, rig.shL.Y - 3, x - 4, y - 3, 1.6, 1.4, strap);
    pen.lay(this.jacket[0]);
    // Slanted as long as that will do. In a roll it goes round with him.
    const a = p.side * 0.8 - swing * 0.03;
    if (Math.abs(a) < 0.72) pen.art(x, y, BAG, this.bagKey, Math.tan(a) * 0.9);
    else pen.panel((rig.neck.X + rig.hip.X) / 2, (rig.neck.Y + rig.hip.Y) / 2, 15, 10, p.side, this.bagAt);
    pen.lay();
  }

  private readonly bagAt = (i: number, j: number): number => this.bagKey[BAG[j]![i]!] ?? -1;

  private top(): void {
    const { rig, pen, jacket: t, pose: p } = this;
    const { neck, skull } = rig;
    // From the shoulders to the head, whichever way that is.
    const dx = skull.X - neck.X;
    const dy = skull.Y - neck.Y;
    const n = Math.hypot(dx, dy) || 1;
    const x = dx / n;
    const y = dy / n;
    const from = p.front ? -1 : 4;
    pen.limb(neck.X + x * from, neck.Y + y * from, skull.X - x * 6, skull.Y - y * 6, 4, 4, FIST);
    pen.lay();
    const a = neck.X + x * 3;
    const b = neck.Y + y * 3;
    pen.trunk(a + y * 4.5, b - x * 4.5, a - y * 4.5, b + x * 4.5, neck.X + x - y * 5, neck.Y + y + x * 5, neck.X + x + y * 5, neck.Y + y - x * 5, 2, 2, t);
    pen.lay(t[0]);
    this.head.draw(pen, this.look!, skull.X, skull.Y, p.turn, p.mood, clamp(this.hair.value, -5, 5), this.rise.value, this.tip, this.falls.askew);
  }

  /** Off the bicycle, which may be some way ahead of him. */
  private tumbling(): void {
    const { rig, falls, far, bike, pose: p, clothes: c } = this;
    if (falls.away > 0.01) {
      const k = CAMERA / (CAMERA + falls.away);
      far.r = bike.r * k;
      far.h = bike.h * k;
      far.base = bike.base * k;
      far.crank = bike.crank * k;
      far.tread = bike.tread * k;
      for (let i = 0; i < 2; i++) for (const part of ['seat', 'bb', 'head', 'crown'] as const) far[part][i] = bike[part][i]! * k;
      // From here they are as wide as they are. While he rides, they are drawn wider, for his hands to be seen.
      for (let i = 0; i < 3; i++) far.grip[i] = bike.grip[i]! * k * (i ? 1 : 0.8);
      p.by += UPHILL * (1 - k);
    }
    // Upside down, his head is below his shoulders.
    const over = Math.atan2(Math.sin(p.side), Math.cos(p.side));
    this.tip = over * smoothstep(0.4, 0.8, Math.abs(over));
    p.headX += Math.sin(p.side) * BODY.neck * 0.2;
    p.headY += (Math.cos(p.side) - 1) * BODY.neck;
    rig.sits = falls.sits;
    const machine = falls.away > 0.01 ? far : bike;
    rig.place(machine, BODY, p);
    // Whatever is lowest lies on the road, not in it.
    const top = this.look!.helmetStyle === 'crown' ? 24 : 14;
    const deep = Math.max(rig.skull.Y - Math.cos(this.tip) * top, rig.shL.Y + 4, rig.shR.Y + 4, rig.hip.Y + 4) - this.cy;
    // Nor does a crown stick out of the picture.
    const tipX = rig.skull.X + Math.sin(this.tip) * top - this.cx;
    const out = Math.max(0, Math.abs(tipX) - 61) * Math.sign(tipX);
    if (deep > 0 || out) {
      p.hipY += Math.max(0, deep);
      p.hipX -= out;
      rig.place(machine, BODY, p);
    }
    if (falls.on) return this.riding();
    falls.knees(rig);
    const roll = (): void => {
      rig.bikeFront();
      rig.bikeFrame();
      rig.bikeBack();
    };
    const legs = (): void => {
      rig.leg(!falls.left, c);
      rig.leg(falls.left, c);
    };
    const arms = (): void => {
      rig.arm(true, c, this.jacket[0]);
      rig.arm(false, c, this.jacket[0]);
    };
    if (!p.over) roll();
    if (p.front) {
      this.trunk();
      arms();
      this.top();
      legs();
    } else {
      if (!falls.near) legs();
      arms();
      this.trunk();
      this.top();
      if (falls.near) legs();
    }
    if (p.over) roll();
  }

  /** Three little stars go round his helmet. */
  private stars(time: number): void {
    const { pen, rig: { skull } } = this;
    for (let k = 0; k < 3; k++) {
      const a = time * 5 + (k * TAU) / 3;
      const X = Math.round(skull.X + Math.cos(a) * 16);
      const Y = Math.round(skull.Y - 13 + Math.sin(a) * 4);
      const c = Math.sin(a) > 0 ? 0xffe08a : 0xf6be38;
      for (let i = -2; i < 3; i++) {
        pen.dot(X + i, Y, c);
        pen.dot(X, Y + i, c);
      }
      for (let i = -1; i < 2; i += 2) for (let j = -1; j < 2; j += 2) pen.dot(X + i, Y + j, c);
      pen.dot(X, Y, 0xfff3d9);
      pen.lay();
    }
  }

  private holds(r: Rider): void {
    const { rig, grip: g, pose: p } = this;
    // It stays in the hand that struck last. To strike with the other one he passes it on, over the bars.
    if (r.act === 'swing') this.armed += clamp(r.side - this.armed, -this.pass, this.pass);
    else if (Math.abs(this.armed) < 1) this.armed += clamp(Math.sign(this.armed || 1) - this.armed, -this.pass, this.pass);
    const left = this.armed < 0;
    const u = (this.armed + 1) / 2;
    const over = 1 - this.armed * this.armed;
    g.x = Math.round(lerp(rig.haL.X, rig.haR.X, u) - this.cx);
    g.y = Math.round(this.cy - lerp(rig.haL.Y, rig.haR.Y, u) + over * 6);
    g.behind = over > 0.1 || (left ? p.left : p.right) < 0.3;
    // Back over the shoulder, down like a flail, past him, and up again. Over from the other hand it points there already.
    const [to, pace] = this.joy > GETS_IT ? LIFTED : r.act !== 'swing' || r.at >= 0.86 ? REST : r.at < 0.35 ? COILS : r.at < 0.66 ? LANDS : FOLLOWS;
    const want = (r.act === 'swing' ? r.side : this.armed) < 0 ? Math.PI - to : to;
    // At the moment of the blow it is there, whatever came before.
    this.angle = r.act === 'swing' && r.at >= 0.47 && r.at < 0.66 ? want : this.angle + clamp(want - this.angle, -pace * this.pass, pace * this.pass);
    Object.assign(g, heldAt(this.angle, left));
  }
}

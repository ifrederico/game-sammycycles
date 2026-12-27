import type { BicyclePhysics, RidePose } from '../physics/BicyclePhysics.ts';
import { PPM } from '../game/GameConfig.ts';
import { TAU, clamp01, damp, lerp, smoothstep, wrapAngle } from '../utils/Math.ts';
import { COM, type SammyPose } from './SammyArt.ts';

/** Seconds from sitting on the road until he is back in the saddle. */
const MOUNT = 0.32;
/** … and out of a hole, for which he is in the air without it. */
const FLUNG = 0.15;
/** Seconds in which his body goes over from a flip into the fall, and how he lies when he goes over the bars. */
const SWINGS = 0.13;
const FACE_DOWN = 1.2;

type Point = readonly [x: number, y: number];
/** Hips and back in his own frame, hands from the shoulder and feet from the hip, near ones first. */
interface Stance {
  hip: Point;
  lean: number;
  hands: readonly [Point, Point];
  feet: readonly [Point, Point];
}

/** Out from behind the handlebars, everything stretched after the bicycle that leaves without him. */
const DROP: Stance = { hip: [0, 9], lean: -0.62, hands: [[10, 5], [12, 8]], feet: [[12, 1], [13, 5]] };
/** On his bottom, one hand behind him, one in the air and both feet up. */
const SLIDE: Stance = { hip: [0, 7], lean: -0.72, hands: [[-9, -7], [7, 11]], feet: [[10, 9], [12, 4]] };
/** Over the bars, as long as he is. */
const DIVE: Stance = { hip: [-5, 15], lean: 1.5, hands: [[12, 1], [12, 5]], feet: [[-13, 4], [-13, -1]] };
/** As round as he can. */
/** The same at a speed that carries him: arms and legs as far apart as they go. */
const SAIL: Stance = { hip: [-6, 16], lean: 1.5, hands: [[14, 2], [13, 6]], feet: [[-17, 2], [-16, -2]] };
const TUCK: Stance = { hip: [-3, 11], lean: 1.55, hands: [[3, -8], [5, -7]], feet: [[5, -5], [6, -4]] };
/** Rolled out, and still too fast: feet first on his trousers, leaning back, both arms up. */
const SKID: Stance = { hip: [0, 6.8], lean: -0.6, hands: [[-10, -5], [6, 12]], feet: [[13, 5], [12, 1.5]] };
const SIT: Stance = { hip: [0, 6.6], lean: -0.12, hands: [[-5.5, -10.5], [8, -7]], feet: [[12, 1.2], [10, 2.1]] };

/**
 * How it looks when Sammy comes off his bicycle: backwards onto his bottom, or over the handlebars into a ball. Where he and the
 * bicycle are is up to `Tumble`; here are his back, his arms, his legs and his face, from the moment his hands come off the bars until
 * they are back on them.
 */
export class Spill {
  /** 1 while he is down, and on its way to 0 while he climbs back on. */
  on = 0;
  private up = false;
  /** He comes out of a hole. */
  private flung = false;
  private time = 0;
  private hipX = 0;
  private hipY = 0;
  private lean = 0;
  private look = 0;
  /** He was in the middle of a flip. */
  private swung = false;
  private stretch = 0;
  private loose = 0;
  private turn = 0;
  private bikeX = 0;
  private bikeY = 0;
  private bikeAngle = 0;
  private sammyX = 0;
  private sammyY = 0;
  private road = 0;
  private rise = 0;
  /** Near hand, far hand, near foot, far foot. */
  private readonly limbs: [number, number][] = [[0, 0], [0, 0], [0, 0], [0, 0]];

  reset(): void {
    this.on = 0;
    this.up = false;
  }

  /** From exactly how he was in the last picture. His own frame stands upright from now on, whatever the bicycle does. */
  start(p: SammyPose): void {
    const a = p.angle + p.sway;
    const c = Math.cos(a);
    const s = Math.sin(a);
    this.on = 1;
    this.up = this.flung = false;
    this.time = this.loose = this.stretch = 0;
    this.hipX = p.hipX * c - (p.hipY - COM) * s;
    this.hipY = COM + p.hipX * s + (p.hipY - COM) * c;
    // Out of a flip he goes on from where he is by the shorter way, and not back through all the turns he has made.
    this.lean = FACE_DOWN + wrapAngle(p.lean - a - FACE_DOWN);
    this.look = wrapAngle(a - 0.7 * (1 - p.tuck) * Math.sin(a) + p.look);
    this.swung = Math.abs(a) > 1.2;
    this.limbs[0] = [4, 8];
    this.limbs[1] = [10, 8];
    this.limbs[2] = [8, -8];
    this.limbs[3] = [8, -8];
  }

  /** Shot out of a hole: arms and legs in the air, and the bicycle below him with its nose up. It has caught him before they are back on the road. */
  launch(): void {
    this.on = 1 + FLUNG / MOUNT;
    this.up = this.flung = true;
    this.loose = 1;
    [this.hipX, this.hipY, this.lean, this.look] = [-3, 21, 0.1, 0.25];
    [this.stretch, this.turn, this.sammyX, this.sammyY] = [1.5, 0.35, 3, -15];
    [this.bikeX, this.bikeY, this.bikeAngle] = [-3, 5, 1.15];
    this.limbs[0] = [9, 9];
    this.limbs[1] = [-7, 11];
    this.limbs[2] = [9, -9];
    this.limbs[3] = [-8, -9];
  }

  /** Up again, and over to the bicycle. */
  mount(): void {
    this.up = this.on > 0;
    this.turn = wrapAngle(this.turn);
    this.bikeAngle = wrapAngle(this.bikeAngle);
  }

  /** While he is down. */
  fall(p: SammyPose, bike: BicyclePhysics, ride: RidePose, dt: number): void {
    const { tumble } = bike;
    this.time += dt;
    const t = this.time;
    const over = tumble.kind === 'over';
    const down = tumble.time > 0.1 && tumble.height < 0.05;
    const { swift } = tumble;
    // The last metre of a long slide he spends on his helmet already.
    const still = tumble.time > tumble.length - 0.14 * swift;
    const s = still ? SIT : over ? (t < 0.17 + 0.2 * swift ? (swift > 0.2 ? SAIL : DIVE) : t < tumble.length * lerp(0.86, 0.68, swift) ? TUCK : swift > 0.2 ? SKID : SIT) : t < 0.24 ? DROP : tumble.time > tumble.length * 0.9 ? SIT : SLIDE;
    const quick = s === DIVE || s === DROP ? 13 : s === SAIL ? 26 : 20;
    this.loose = Math.min(1, this.loose + dt / 0.09);
    this.hipX = damp(this.hipX, s.hip[0], quick, dt);
    this.hipY = damp(this.hipY, s.hip[1], quick, dt);
    this.lean = damp(this.lean, s.lean, this.swung ? quick * Math.min(1, t / SWINGS) : quick, dt);
    this.look = damp(this.look, s === TUCK ? -0.35 : s === SLIDE ? 0.12 : 0, 10, dt);
    // Every bump on the road goes up his back.
    this.stretch = damp(this.stretch, down && !still && !over ? -1.6 : 0, 18, dt);
    this.turn = ride.turn;
    this.limbs.forEach((at, k) => {
      const want = (k < 2 ? s.hands : s.feet)[k % 2]!;
      let [x, y] = want;
      const wild = s === SLIDE || s === SKID ? 1 : s === DROP ? 0.7 : 0;
      // What does not hold on to anything beats the air.
      if (wild && k > 0) {
        x += Math.cos(t * 19 + k * 2) * 2.2 * wild;
        y += Math.sin(t * 19 + k * 2) * 3.4 * wild;
      }
      // A pat on the trousers, or after a long way on them one on the helmet: still there.
      if (still && k === 0 && swift > 0.2) {
        x = -9 + Math.sin((t - tumble.length) * 26) * 1.6;
        y = 11 + Math.cos((t - tumble.length) * 26) * 1.6;
      } else if (still && k === 0) {
        x = 5 + Math.sin((t - tumble.length) * 34) * 2;
        y = -7.5 + Math.cos((t - tumble.length) * 34) * 1.6;
      }
      at[0] = damp(at[0], x, 22, dt);
      at[1] = damp(at[1], y, 22, dt);
    });
    this.bikeX = ride.bikeX * PPM;
    this.bikeY = -ride.bikeY * PPM;
    this.bikeAngle = ride.angle;
    this.sammyX = ride.sammyX * PPM;
    this.sammyY = -ride.sammyY * PPM;
    this.road = tumble.above * PPM;
    this.rise = Math.tan(tumble.slope);
    this.show(p, 1);
    p.gap = tumble.height * PPM;
    p.hold = smoothstep(0, 0.14, t);
    p.mood = still ? (swift > 0.2 ? 3 : 0) : 2;
    // Eyes shut for a moment, then he shakes his head: to us, to the road, to us.
    const awake = tumble.time - tumble.length;
    p.blink = still && awake < 0.07;
    p.glance = still && Math.floor((awake - 0.07) / 0.075) % 2 === 0 ? 1 : 0;
  }

  /** While he climbs back on: from what he was to what he would be if nothing had happened. */
  climb(p: SammyPose, ride: RidePose, dt: number): void {
    this.on = Math.max(0, this.on - dt / MOUNT);
    if (this.on === 0) {
      this.up = false;
      return;
    }
    const k = smoothstep(0, 1, this.on);
    this.show(p, k);
    // Whee, and then: there it is.
    if (this.flung && this.on > 0.5) p.mood = 3;
    // From upside down the bicycle goes on turning the way it fell.
    const left = wrapAngle(this.bikeAngle - ride.angle);
    p.angle = ride.angle + (left < -2 ? left + TAU : left) * k;
    p.gap = 0;
    // Shot out of a hole he has no road under him to lie on.
    p.hold = this.flung ? 0 : k;
  }

  get climbing(): boolean {
    return this.up;
  }

  private show(p: SammyPose, k: number): void {
    const { limbs, turn } = this;
    p.apart = p.posed = p.loose = 1;
    p.sit = p.stand = p.cheer = p.tip = p.sway = p.sweat = p.focus = 0;
    // Up between his shoulders, or he would sit on it.
    p.bagSlide = 4 * k;
    p.flat = false;
    p.riderX = this.sammyX * k;
    p.riderY = this.sammyY * k;
    p.riderAngle = k === 1 ? turn : lerp(wrapAngle(p.angle), turn, k);
    p.bikeX = this.bikeX * k;
    p.bikeY = this.bikeY * k;
    p.road = this.road;
    p.rise = this.rise;
    p.hipX = lerp(p.hipX, this.hipX, k);
    p.hipY = lerp(p.hipY, this.hipY, k);
    p.lean = lerp(p.lean, this.lean, k);
    p.look = lerp(p.look, this.look, k);
    p.stretch = lerp(p.stretch, this.stretch, k);
    // His limbs move with him: over the bars everything goes round together.
    const c = Math.cos(p.riderAngle);
    const s = Math.sin(p.riderAngle);
    const X = (i: number): number => limbs[i]![0] * c - limbs[i]![1] * s;
    const Y = (i: number): number => limbs[i]![0] * s + limbs[i]![1] * c;
    p.both = p.wave = p.kick = p.kickFar = clamp01(this.loose * k);
    p.bothX = X(0);
    p.bothY = Y(0);
    p.waveX = X(1);
    p.waveY = Y(1);
    p.kickX = X(2);
    p.kickY = Y(2);
    p.kickFarX = X(3);
    p.kickFarY = Y(3);
  }
}

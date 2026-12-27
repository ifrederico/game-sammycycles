import { DEG, TAU, approach, clamp, clamp01, damp, lerp, smoothstep, wrapAngle } from '../utils/Math.ts';
import { crossesFromAbove, footprintX, groundDepth } from './Collision.ts';
import { BIKE, PHYSICS, PHYSICS_DT } from './PhysicsConfig.ts';
import { WheelSuspension } from './Suspension.ts';
import type { Curve, LoopTrack, Platform, RideWorld } from './TerrainPhysics.ts';
import { Tumble, type Spill } from './Tumble.ts';

export type RideMode = 'ground' | 'air' | 'loop' | 'crash';
export type LandingQuality = 'perfect' | 'good' | 'ok' | 'poor';
/** `back` and `over`: held one wheel up for too long, and off he went. */
export type CrashCause = 'flip' | 'impact' | 'fall' | 'wall' | 'wobble' | Spill;

export interface RideInput {
  /** The one button. */
  dive: boolean;
  /** -1 leans back (up on the back wheel, backflip), +1 leans forward (up on the front wheel, frontflip). */
  lean: number;
  boost: boolean;
  /** Brings the bike to a stand on the road. Only the menus do that: on a ride, Sammy never stops. */
  brake?: boolean;
}

/** Filled in by `BicyclePhysics.forecast`. */
export interface Forecast {
  x: number;
  y: number;
  slope: number;
  /** Seconds until touchdown. */
  time: number;
  perfect: boolean;
  rough: boolean;
}

export interface Landing {
  quality: LandingQuality;
  /** Radians between the flight path and the slope. */
  angleError: number;
  /** m/s straight into the ground. */
  impact: number;
  airtime: number;
  distance: number;
  /** Highest point above the lower of take-off and touchdown. */
  height: number;
  slope: number;
  speedBefore: number;
  speedAfter: number;
  /** Whole turns: positive for backflips, negative for frontflips. */
  flips: number;
  x: number;
  y: number;
}

export interface RideListener {
  onTakeoff?(bike: BicyclePhysics): void;
  onLand?(bike: BicyclePhysics, landing: Landing): void;
  onHop?(bike: BicyclePhysics, strength: number): void;
  /** He let go right in the bottom of a valley, and the hill pushes back. 1 is exact. */
  onPush?(bike: BicyclePhysics, strength: number): void;
  onBounce?(bike: BicyclePhysics, platform: Platform, speed: number): void;
  onCrash?(bike: BicyclePhysics, cause: CrashCause): void;
  /** Off one wheel: he or his bicycle hits the road. */
  onThud?(bike: BicyclePhysics, sammy: boolean, force: number): void;
  /** A wheel leaves the road because Sammy leans, or comes down on it again. */
  onWheel?(bike: BicyclePhysics, front: boolean, up: boolean, force: number): void;
  onLedge?(bike: BicyclePhysics): void;
  onPlatform?(bike: BicyclePhysics, platform: Platform): void;
  onLoopStart?(bike: BicyclePhysics, loop: LoopTrack): void;
  onLoopEnd?(bike: BicyclePhysics, loop: LoopTrack): void;
}

/** Everything a renderer needs, blended between two physics steps. */
export interface RidePose {
  cx: number;
  cy: number;
  angle: number;
  wheelSpin: number;
  crank: number;
  rearCompression: number;
  frontCompression: number;
  legs: number;
  /** Off one wheel he and the bicycle part ways: where each of them is from `cx`, `cy`, and what Sammy has turned. */
  sammyX: number;
  sammyY: number;
  bikeX: number;
  bikeY: number;
  turn: number;
}

export const createPose = (): RidePose => ({
  cx: 0, cy: 0, angle: 0, wheelSpin: 0, crank: 0, rearCompression: 0, frontCompression: 0, legs: 0, sammyX: 0, sammyY: 0, bikeX: 0, bikeY: 0, turn: 0,
});

const copyPose = (from: RidePose, to: RidePose): void => {
  to.cx = from.cx;
  to.cy = from.cy;
  to.angle = from.angle;
  to.wheelSpin = from.wheelSpin;
  to.crank = from.crank;
  to.rearCompression = from.rearCompression;
  to.frontCompression = from.frontCompression;
  to.legs = from.legs;
  to.sammyX = from.sammyX;
  to.sammyY = from.sammyY;
  to.bikeX = from.bikeX;
  to.bikeY = from.bikeY;
  to.turn = from.turn;
};

/** Radians between bike and road from which on one of the wheels is off the ground. */
const OFF = 0.08;
/** Seconds after a landing until both wheels are down. */
export const SETTLED = 0.12;
/** So much quicker the bicycle levels out if one of the wheels was up. */
const LEVEL = 1.6;
/** Seconds after which there has to be air under him, or he has never left the road. */
const LIFT = 0.12;
/** Metres of air under him that one can see: two pixels. */
const AIR = 0.17;
/** … and that make a flight as good for his nerves as any. */
const BEAUTIFUL = 4;
/** … and from which on it counts as riding on the other one. */
const RIDING = 0.25;
/** A stick that is not quite in the middle does not mean anything. */
const REST = 0.2;
/** To so many seconds on one wheel it comes over a bump at most. A little more, on the road, and he falls. */
const BRINK = 2.1;
/** Metres off the road up to which a bump or a hop still belongs to it: a wheel that is up stays up. From here on it is a jump, and he turns. */
const BUMP = 0.5;
/**
 * Radians of a turn after which a hand that wants only one has let go. Whoever holds on wants another one: he pulls himself in, and is small after so many
 * seconds. At the lip his nose points up and where he lands it points down, so two turns forward are a quarter of a turn longer than two back: there he does it sooner.
 */
const MORE = { back: 5.6, front: 4.9 };
const TUCKS = 0.15;
/** Radians from his flight path, and rad/s, below which nothing is left of a turn: he flies like anybody. */
const LIES = 0.25;
const RESTS = 2.5;
/** Metres down a slope with the button held that belong to a push off its foot. */
const DEEP = 4;
/** Seconds into a held climb between which his legs get used to it. */
const WEARY = [0.2, 0.5] as const;
/** … and in which nobody is thrown yet, however shaken he is: that is no mistake one could see. */
const MOMENT = 0.1;
/** Seconds on one wheel after which it is a wheelie, and no longer the beginning of a flip. */
const RIDES = 0.3;
/** Adds flips to the ones that are finished already. The last ones give them all their name. */
const plus = (before: number, now: number): number => (now ? Math.sign(now) * (Math.abs(before) + Math.abs(now)) : before);
/** m/s² for somebody who has come off, and m/s at most with which a hole swallows him. A fall is a picture: one has to see it, however heavy he jumps. */
const FALL = 25;
const SEEN = 16;
/** Whoever has run into the far wall of a hole is thrown back by it, hangs there for so many seconds, and then it pulls him down with this. So many metres below its bottom is far enough. */
const HANGS = 0.09;
const SWALLOWS = 230;
const BURIED = 5;
/** Metres he keeps from both walls of it on his way down, if it is wide enough. */
const SHAFT = 2;
/** From this share of what throws him on, a landing is a poor one: one sees it, and the chain is gone. What is less only adds up. */
const POOR = 0.25;
/**
 * Sammy's bike: two wheel contact points on a rigid wheelbase with a centre of mass above them.
 *
 * With the wheels down, momentum is a single number carried along the road, so curvature alone never
 * costs speed. In the air the centre of mass follows an exact parabola and the chassis turns around it.
 * The hand-over between the two is where all the skill lives, and it is written out in `land`.
 */
export class BicyclePhysics {
  mode: RideMode = 'ground';
  /** Contact point midway between the wheels while grounded. */
  x = 0;
  y = 0;
  /** Centre of mass. */
  cx = 0;
  cy: number = BIKE.comHeight;
  vx = 0;
  vy = 0;
  /** Speed along the road (ground and loop) or through the air. */
  speed = 0;
  /** Chassis pitch, counter-clockwise, unwrapped while flipping. */
  angle = 0;
  angVel = 0;
  platform: Platform | null = null;
  /** In the subway: the road overhead is a ceiling. */
  under = false;
  loop: LoopTrack | null = null;
  loopAngle = 0;

  readonly rear = new WheelSuspension();
  readonly front = new WheelSuspension();
  rearGrounded = true;
  frontGrounded = true;
  rearX = 0;
  rearY = 0;
  frontX = 0;
  frontY = 0;
  private headX = 0;
  private headY = 0;

  diving = false;
  boosting = false;
  boostEnergy = 0;
  /** The speed upwards with which this flight began: what it has cost him, and what its landing is measured by. */
  private rise = 0;
  /** Seconds since the button came up. */
  private upTime = 1;
  /** Seconds the button has been held uphill. */
  private late = 0;
  /** 0..1: how much of his weight goes into the hill instead of over it, because he holds on. Tyres flat, knees deep. */
  burden = 0;
  pedalling = false;
  /** After a fall he stands on the pedals until the road has taken over again. */
  spurt = false;
  /** 0..1 crouch, charges the hop. */
  load = 0;
  /** Radians between bike and road while he rides on one wheel: the front one is up if positive, the back one if negative. */
  tip = 0;
  private tipVel = 0;
  /** Seconds he has been up there without catching the balance anew. */
  private poise = 0;
  /** Metres ridden like that without a break. A jump in between does not count, but does not end it either. */
  oneWheel = 0;
  /** One of the wheels was up as he left the road. */
  private askew = false;
  slopeAngle = 0;
  curvature = 0;
  normalLoad = 1;

  airTime = 0;
  /** There is air to be seen under him. A crest that he only skims by a hand's breadth is no jump: nobody hears of it, and it counts for nothing. */
  airborneAnnounced = false;
  /** The most metres of air there were under his wheels in this flight. */
  room = 0;
  /** So many metres he has been lifted off the road, square to it and however he lies, and how high above it he was at the lip. */
  private lift = 0;
  private stood = 0;
  takeoffX = 0;
  takeoffY = 0;
  peakY = 0;
  lowY = 0;
  /** Flips he has finished since take-off: back flips if positive, front flips if negative. */
  flipped = 0;
  /** … and how far he has turned apart from them. */
  airTurn = 0;
  groundTime = 0;
  crashTime = 0;
  /** Height of the water he has fallen into. -Infinity everywhere else. */
  lake = -Infinity;
  crashCause: CrashCause = 'impact';
  crashSpin = 0;
  /** Every fall that ends on the road. */
  readonly tumble = new Tumble();
  /** Seconds of protection after getting back on. */
  safeTime = 0;
  /** How much his landings have shaken him. At 1 he is thrown. */
  shaken = 0;
  /** Seconds he has been seeing stars. */
  private dizzyFor = 0;
  /** Counts down after a poor landing, for everybody to see. */
  wobbleTime = 0;
  /** Scouts and look-ahead copies ride the same world without leaving footprints in it. */
  ghost = false;
  /** Visual offset that eases out after a snap onto a surface. */
  private offX = 0;
  private offY = 0;
  private legs = 0;
  private legsVel = 0;
  private wheelSpin = 0;
  private crank = 0;
  private hopLock = 0;
  leaning = 0;
  /** He lost his balance: before he can pull again he has to let go. */
  private spent = false;
  /** He is turning over, or has not come to rest from it yet. */
  private turned = false;
  /** 0..1. How far he has pulled himself in for another turn, because he holds on. The smaller he is, the quicker he turns. As soon as he lets go he opens up again. */
  tuck = 0;
  /** How steep it is what lies under him. */
  private floorTilt = 0;
  /** This flight is a jump, or will be one in a moment: whoever leans now turns over. */
  private jumps = false;
  /** Metres he has come down on his wheels since the button went down. */
  private pumped = 0;

  readonly landing: Landing = {
    quality: 'ok', angleError: 0, impact: 0, airtime: 0, distance: 0, height: 0, slope: 0,
    speedBefore: 0, speedAfter: 0, flips: 0, x: 0, y: 0,
  };
  listener: RideListener = {};

  private readonly poseA = createPose();
  private readonly poseB = createPose();

  /** Puts Sammy on the road at `x`. */
  spawn(world: RideWorld, x: number, speed = PHYSICS.startSpeed): void {
    const m = world.ground.slope(x);
    this.mode = 'ground';
    this.platform = null;
    this.under = false;
    this.loop = null;
    this.x = x;
    this.y = world.ground.y(x);
    this.speed = speed;
    this.slopeAngle = Math.atan(m);
    this.angle = this.slopeAngle;
    this.angVel = 0;
    this.vx = speed * Math.cos(this.slopeAngle);
    this.vy = speed * Math.sin(this.slopeAngle);
    this.airTime = 0;
    this.airborneAnnounced = false;
    this.airTurn = 0;
    this.groundTime = 0;
    this.crashTime = 0;
    this.lake = -Infinity;
    this.tumble.kind = null;
    this.shaken = this.dizzyFor = this.wobbleTime = 0;
    this.load = 0;
    this.settle();
    this.spent = this.leaning !== 0;
    this.offX = this.offY = 0;
    this.legs = this.legsVel = 0;
    this.diving = this.boosting = this.spurt = false;
    this.rear.reset();
    this.front.reset();
    this.placeFromContact();
    this.updateWheels();
    this.capture(this.poseA);
    this.capture(this.poseB);
  }

  addBoost(amount: number): void {
    this.boostEnergy = clamp01(this.boostEnergy + amount);
  }

  crash(cause: CrashCause): void {
    if (this.mode === 'crash') return;
    this.mode = 'crash';
    this.tumble.kind = null;
    this.crashCause = cause;
    this.crashTime = 0;
    this.crashSpin = -(3 + Math.min(9, Math.abs(this.vx) * 0.35)) * (cause === 'wall' ? -0.6 : 1);
    this.boosting = false;
    this.settle();
    this.platform = cause === 'fall' ? null : this.platform;
    if (cause === 'wall') {
      this.vx *= -0.22;
      this.vy = Math.max(3, this.vy * -0.2);
    }
    this.listener.onCrash?.(this, cause);
  }

  step(input: RideInput, world: RideWorld, dt = PHYSICS_DT): void {
    copyPose(this.poseB, this.poseA);

    const released = this.diving && !input.dive;
    const lean = Math.abs(input.lean) > REST ? input.lean : 0;
    if (input.dive && !this.diving) this.pumped = 0;
    if (lean === 0) this.spent = false;
    const pressed = lean !== 0 && !this.spent && this.leaning * lean <= 0;
    this.leaning = this.spent ? 0 : lean;
    this.diving = input.dive && this.mode !== 'crash';
    this.upTime = this.diving ? 0 : this.upTime + dt;
    // It builds quickly and drains slowly: losing it is a pity, not a wall.
    if (this.safeTime > 0) this.safeTime = Math.max(0, this.safeTime - dt);
    if (this.wobbleTime > 0) this.wobbleTime = Math.max(0, this.wobbleTime - dt);
    if (this.shaken > 0) this.shaken = Math.max(0, this.shaken - dt / PHYSICS.calmSeconds);
    this.dizzyFor = this.dizzy ? this.dizzyFor + dt : 0;
    if (this.hopLock > 0) this.hopLock -= dt;

    // Boost burns energy while held and needs a sip in the tank to light up.
    const wantsBoost = input.boost && this.mode !== 'crash' && this.boostEnergy > (this.boosting ? 0 : PHYSICS.boostStart);
    if (wantsBoost) this.boostEnergy = Math.max(0, this.boostEnergy - PHYSICS.boostDrain * dt);
    // An empty tank is empty: the drops that one wheel brings in do not keep the fire going.
    this.boosting = wantsBoost && this.boostEnergy > 0;

    if (this.mode === 'ground') this.stepGround(input, released, world, dt);
    else if (this.mode === 'air') this.stepAir(input, released, pressed, world, dt);
    else if (this.mode === 'loop') this.stepLoop(input, world, dt);
    else this.stepCrash(world, dt);

    this.tuck = approach(this.tuck, this.goesOn ? 1 : 0, dt / TUCKS);
    this.stepBody(input, dt);
    this.capture(this.poseB);
  }

  // ------------------------------------------------------------------ wheels on the road

  private stepGround(input: RideInput, released: boolean, world: RideWorld, dt: number): void {
    const P = PHYSICS;
    const plat = this.platform;
    const curve = plat ? plat.curve : world.ground;
    const lo = plat ? plat.x0 : -Infinity;
    const hi = plat ? plat.x1 : Infinity;

    // Each wheel reads the road under itself; the bike feels the average of the two.
    const mMid = curve.slope(this.x);
    const reach = BIKE.halfBase / Math.sqrt(1 + mMid * mMid);
    const xr = this.x - reach;
    const xf = this.x + reach;
    const rearOn = xr >= lo && (plat !== null || !world.ground.isGap(xr));
    const frontOn = xf <= hi && (plat !== null || !world.ground.isGap(xf));
    this.rearGrounded = rearOn && this.tip > -OFF;
    this.frontGrounded = frontOn && this.tip < OFF;
    const mR = rearOn ? curve.slope(xr) : mMid;
    const mF = frontOn ? curve.slope(xf) : mMid;
    const m = (mR + mF + mMid) / 3;
    const cos = 1 / Math.sqrt(1 + m * m);
    const sin = m * cos;

    // Forces along the road.
    let v = this.speed;
    if (this.spurt && sin < -0.1 && v > P.spurtSpeed * 0.9) this.spurt = false;
    const spurt = this.spurt && !input.brake && this.tip > -OFF;
    // Whoever presses nothing sits up and lets it roll: a slope gives him little, and the next climb takes it back.
    // What a slope gives, he keeps: a hill pulls on the wheels as a real one does, up and down, and the rest is the wind. A dive is where
    // speed comes from. Held a moment too long into the climb it costs no speed; held on, he presses his tyres flat into the hill, and it gives
    // nothing back: that takes a share of his speed with every metre.
    // It counts how long he has pressed on this climb in all: a trembling thumb is no way around it. The bumper of a car is no hill.
    this.late = sin > 0 && !plat?.bounce ? this.late + (input.dive ? dt : 0) : 0;
    this.burden = input.dive ? smoothstep(P.climbGrace, 2 * P.climbGrace, this.late) : 0;
    let a = spurt && sin > 0 ? 0 : -P.rollGravity * sin * (sin < 0 ? (input.dive ? P.diveSlopeGain : P.coastGain) : 1);
    if (this.burden > 0) a -= P.climbPress * v * v * sin * this.burden;
    // His legs feel it sooner than his wheels, from the bottom of the valley on: the later he lets go, the more. What hurts is running into the hill
    // with bent legs. Whoever is still holding halfway up is only slow.
    const jolt = input.dive ? smoothstep(0, P.climbJolt, this.late) * (1 - smoothstep(...WEARY, this.late)) : 0;
    // It adds up bit by bit, so here it takes the full measure and not only stars: a moment too late is no hard landing.
    if (jolt > 0 && this.strain((v * sin * jolt * dt) / P.climbStrain) && this.shaken === 1 && this.late > MOMENT) return this.crash('wobble');
    a -= P.rollingResistance * P.rollGravity * cos;
    a -= P.wind * v * v;
    if (Math.abs(this.tip) > RIDING) a -= P.wheelDrag;
    // With the back wheel in the air the pedals push nothing.
    this.pedalling = !input.dive && !input.brake && v < P.cruiseSpeed * 1.02 && this.tip > -OFF;
    if (this.pedalling) {
      a += P.pedalAccel * (1 - v / P.cruiseSpeed);
      if (v < P.climbSpeed) a += P.climbAccel * (1 - v / P.climbSpeed) + Math.max(0, P.rollGravity * sin) * 0.55;
    }
    if (spurt && v < P.spurtSpeed) {
      this.pedalling = true;
      a += P.spurtAccel * (1 - v / P.spurtSpeed);
    }
    if (this.boosting) a += P.boostAccel;
    v += a * dt;
    if (input.brake) v = Math.max(0, Math.min(v, this.speed) - 13 * dt);
    else if (v < P.minSpeed) v = Math.min(P.minSpeed, v + 30 * dt);
    this.speed = v;

    // Advance along the arc with a midpoint estimate of the slope.
    const oldX = this.x;
    const c0 = 1 / Math.sqrt(1 + mMid * mMid);
    const guess = clamp(oldX + v * dt * c0, lo, Infinity);
    const m1 = curve.slope(guess);
    const c1 = 1 / Math.sqrt(1 + m1 * m1);
    const nx = oldX + v * dt * 0.5 * (c0 + c1);
    this.groundTime += dt;

    // A loop takes over if Sammy is fast enough. Otherwise he rolls past its foot.
    for (const loop of world.loops) {
      if (plat || !(oldX < loop.x && nx >= loop.x)) continue;
      if (v < loop.minSpeed) continue;
      return this.enterLoop(loop);
    }
    if (!plat) {
      for (const p of world.platforms) {
        if (p.entry === 'none' || !(oldX < p.x0 && nx >= p.x0)) continue;
        if ((p.entry === 'dive' && !input.dive) || (p.entry === 'release' && input.dive)) continue;
        if (Math.abs(p.curve.y(p.x0) - world.ground.y(p.x0)) > 0.7) continue;
        this.platform = p;
        if (!this.ghost) p.touched = true;
        if (p.under) this.under = true;
        this.offY -= p.curve.y(nx) - world.ground.y(nx);
        this.listener.onPlatform?.(this, p);
        break;
      }
    }

    const now = this.platform;
    const surf = now ? now.curve : world.ground;

    // Running off the end of a platform or into a gap.
    if (now && nx > now.x1) {
      if (now.flushExit) {
        this.platform = null;
        this.under = false;
      } else {
        this.leaveGround(surf, now.x1, nx, v);
        this.under = false;
        this.platform = null;
        return;
      }
    } else if (!now && world.ground.isGap(nx)) {
      const edge = world.ground.find(nx).x0;
      this.leaveGround(surf, edge - 1e-4, nx, v);
      return;
    }

    const here = this.platform ? this.platform.curve : world.ground;
    this.x = nx;
    this.y = here.y(nx);
    const mNew = here.slope(nx);
    const cosN = 1 / Math.sqrt(1 + mNew * mNew);
    const sinN = mNew * cosN;
    this.slopeAngle = Math.atan(mNew);
    this.vx = v * cosN;
    this.vy = v * sinN;

    // Pressing into the ground: gravity plus the push of a valley, minus the lift of a crest.
    this.curvature = here.curvature(nx);
    const gN = P.gravity * cosN * (input.dive ? P.diveGravity : 1);
    const press = gN + v * v * this.curvature;
    this.normalLoad = Math.max(0, press / P.gravity) + 3 * this.burden;

    // Settle the chassis onto the line between the wheels, and let him balance on one of them.
    const before = this.angle;
    const flat = this.angle - this.tip;
    const turned = wrapAngle(Math.atan(m) - flat) * (1 - Math.exp(-P.groundAlign * dt));
    this.balance(input, turned, v, dt);
    // Over he went, and off the bike.
    if (this.mode !== 'ground') return;
    this.angle = flat + turned + this.tip;
    this.angVel += ((this.angle - before) / dt - this.angVel) * 0.25;
    this.placeFromContact();
    this.updateWheels();

    // Crouching charges a hop. It only fires where the road is level or falling away, so letting go in
    // a valley rolls smoothly into the climb instead of popping off it.
    if (input.dive) {
      this.load = Math.min(1, this.load + dt / P.hopLoadTime);
      this.pumped -= Math.min(0, this.vy) * dt;
    } else {
      if (released) this.push(here);
      if (released && this.canHop() && this.curvature < 0.012) {
        this.hop(cosN, sinN);
        return;
      }
      this.load = Math.max(0, this.load - dt * 5);
    }

    // Pressing means down: then only an edge takes his wheels off the road, and no crest, however fast he is.
    if (press < 0 && !input.dive && this.clears(world)) this.leaveGround(here, nx, nx, v);
  }

  /**
   * Whether his wheels would really come off here. On half the crests they would be up for a hundredth of a second and no higher than a hair, again and
   * again: that is no flight, and the picture, the sound and his legs need not hear of it. They stay on the road until there is air to be seen under them.
   * And while his legs are still taking a landing they press the wheels down: whoever lands just in front of a crest rolls over it.
   */
  private clears(world: RideWorld): boolean {
    if (this.groundTime < SETTLED) return false;
    const x = this.x + this.vx * LIFT;
    const y = this.y + (this.vy - 0.5 * PHYSICS.gravity * LIFT) * LIFT;
    const { platform } = this;
    if (platform ? x > platform.x1 : world.ground.isGap(x)) return true;
    return y - (platform ? platform.curve : world.ground).y(x) > 0.02;
  }

  /**
   * Whoever lets go right in the bottom of a valley pushes off with the hill, and rolls out of it faster. A moment too soon or too late, and there is
   * nothing at all: no gain, no loss and nothing to be heard. It takes legs that are bent all the way, and a slope he has come down with the button held.
   */
  private push(road: Curve): void {
    const { pumped } = this;
    this.pumped = 0;
    if (this.load < 1 || pumped < DEEP || this.curvature <= 0) return;
    // Seconds to the bottom, or since then, on the bend he is in.
    let x = this.x;
    for (let i = 0; i < 3; i++) {
      const m = road.slope(x);
      const bend = road.curvature(x) * (1 + m * m) ** 1.5;
      if (bend <= 0) return;
      x -= m / bend;
    }
    const strength = 1 - Math.abs(x - this.x) / this.vx / PHYSICS.pushSeconds;
    // Less than half of it would be neither fish nor fowl: something to be heard, and nothing to be felt.
    if (strength < 0.5) return;
    this.speed *= 1 + PHYSICS.pushGain * strength;
    this.legsVel -= 7 * strength;
    this.listener.onPush?.(this, strength);
  }

  /** Both wheels belong to the road again. */
  private settle(): void {
    this.tip = this.tipVel = this.poise = this.oneWheel = 0;
  }

  /**
   * Leaning on the road: back pulls the front wheel up, forward lifts the back one. Up there he is held by a spring
   * that gives a little, so the bike sways over every bump. After a while it goes on over, until he lets go for a
   * moment and catches it again. Let go for good, and the wheel drops onto the road. Hold on, and he falls.
   */
  private balance(input: RideInput, turned: number, v: number, dt: number): void {
    const P = PHYSICS;
    const lean = input.brake ? 0 : this.leaning;
    const before = this.tip;
    if (lean === 0 && before === 0) {
      this.oneWheel = 0;
      return;
    }
    if (lean !== 0) {
      this.poise = before * lean > 0 ? 0 : this.poise + dt;
      const slip = Math.max(0, this.poise - P.tipGrace) * P.tipDrift;
      // A stick held halfway lifts the wheel halfway. What has to be balanced hangs straight down, whatever the road does.
      const part = lerp(0.55, 1, clamp01((Math.abs(lean) - REST) / 0.6));
      const high = lean < 0 ? P.wheelieAngleDeg * part + slip : -P.noseAngleDeg * part - slip;
      const want = high * DEG - this.slopeAngle * P.tipSlope + (this.boosting ? 0.1 : 0);
      const goal = lean < 0 ? Math.max(want, 0.38) : Math.min(want, -0.28);
      // The first pixel moves in the very next picture.
      if (before === 0) this.tipVel = goal > 0 ? 3.2 : -3.2;
      this.tipVel += ((goal - before) * P.tipStiffness - this.tipVel * P.tipDamping) * dt;
      // The bike keeps some of its own direction: the raised wheel floats up over a crest and sinks into a dip.
      if (goal * before > 0) this.tip -= turned * 0.4;
    } else {
      this.poise = Math.max(0, this.poise - 10 * dt);
      this.tipVel -= Math.sign(before) * P.tipFall * dt;
    }
    this.tip += this.tipVel * dt;
    // As long as he pulls, no bump gets it down.
    if (lean * before < 0) this.tip = Math.sign(before) * Math.max(Math.abs(this.tip), 0.06);

    const down = before !== 0 && this.tip * before <= 0;
    if (down) {
      const force = Math.abs(this.tipVel) * 2 * BIKE.axleX;
      (before > 0 ? this.front : this.rear).impact(force * 0.45);
      this.legsVel += force * 0.14;
      this.listener.onWheel?.(this, before > 0, false, force);
      if (lean === 0) this.tip = this.tipVel = 0;
      this.oneWheel = this.poise = 0;
    }
    if (lean !== 0 && (before === 0 || down)) this.listener.onWheel?.(this, lean < 0, true, Math.abs(this.tipVel));
    if (Math.abs(this.tip) > RIDING) this.oneWheel += v * dt;
    // Whoever has let go by now is saved, by however little.
    if (lean !== 0 && this.teeter >= 1) this.crash(this.tip > 0 ? 'back' : 'over');
  }

  /** Off the road as one sees it. A crest that he skims by a pixel is still rolling, for the ears, the shadow and the leaves. */
  get flies(): boolean {
    return this.mode === 'air' && this.airborneAnnounced;
  }

  /** 0 while he is safe on one wheel, 1 when the bike goes over. */
  get teeter(): number {
    const { tip } = this;
    const P = PHYSICS;
    const late = this.poise - P.tipGrace;
    const up = tip || (this.skims ? -this.leaning : 0);
    if (late <= 0 || up === 0) return 0;
    const [rest, over] = up > 0 ? [P.wheelieAngleDeg, P.wheelieOverDeg] : [P.noseAngleDeg, P.noseOverDeg];
    const share = (lean: number): number => clamp01((lean - 2) / (over - rest - 2));
    // Over a bump there is no road to measure the angle by, only the time. It goes on where he left the road, and where he lands.
    const waited = share(late * P.tipDrift);
    if (tip === 0) return waited;
    // Uphill, less of an angle is enough to fall over backwards.
    return Math.max(Math.min(waited, 0.9), share(Math.abs(tip / DEG + (this.slopeAngle / DEG) * P.tipSlope) - rest));
  }

  /** A hop needs a road that is all but level. A ramp throws him high enough. */
  private canHop(): boolean {
    return this.load > 0.12 && this.hopLock <= 0 && Math.abs(this.slopeAngle) < PHYSICS.hopMaxSlopeDeg * DEG;
  }

  private hop(nx: number, ny: number): void {
    const P = PHYSICS;
    const strength = clamp01((this.load - 0.12) / 0.88);
    const push = lerp(P.hopMin, P.hopMax, strength);
    // Mostly straight up, so a hop never throws Sammy backwards on a climb.
    this.vx += -ny * push * 0.35;
    this.vy = Math.max(0, this.vy + (0.65 + nx * 0.35) * push);
    this.load = 0;
    this.hopLock = 0.12;
    this.legsVel -= 7;
    if (this.mode === 'ground') this.beginAir();
    this.rise = this.vy;
    this.announceTakeoff();
    this.listener.onHop?.(this, strength);
  }

  /**
   * How a fall with `vy` counts when the road is at height `y` and the highest point of this flight was `top`: by how far he has come down, and not by how
   * heavy he is up there. What that and the button add his legs take back. So a press sets him down sooner, and the lower he still is, the softer.
   */
  fallen(vy: number, y: number, top = this.peakY): number {
    return Math.max(vy, -Math.sqrt(2 * PHYSICS.rollGravity * Math.max(0, top - y)));
  }

  /** What his speed is worth at height `y`: a metre up or down costs and gives there what it does on wheels, however soon he is through it. Neither a jump nor a dive is an engine. Slopes are. */
  worth(vx: number, y: number): number {
    return Math.sqrt(vx * vx + Math.max(0, this.rise * this.rise + 2 * PHYSICS.rollGravity * (this.takeoffY - y)));
  }

  /**
   * On the road his frame trails behind the bend, and the picture puts it straight (`stand`). In the air nothing does: he would jump by as much in the moment
   * his wheels come off, with one of them in the road. So he leaves it as one sees him, with both wheels on it.
   */
  private square(): void {
    this.angle += wrapAngle(this.slopeAngle + this.tip - this.angle) * clamp01(this.groundTime / SETTLED);
  }

  private leaveGround(curve: Curve, edgeX: number, newX: number, v: number): void {
    const m = curve.slope(edgeX);
    const cos = 1 / Math.sqrt(1 + m * m);
    this.vx = v * cos;
    this.vy = v * m * cos;
    this.x = newX;
    this.y = curve.y(edgeX) + m * (newX - edgeX);
    this.slopeAngle = Math.atan(m);
    this.square();
    this.placeFromContact();
    this.beginAir();
    this.rise = this.vy;
  }

  private beginAir(): void {
    this.mode = 'air';
    this.airTime = 0;
    this.airTurn = 0;
    this.airborneAnnounced = false;
    this.room = this.lift = 0;
    this.takeoffX = this.cx;
    this.takeoffY = this.cy;
    this.peakY = this.cy;
    this.lowY = this.cy;
    this.rearGrounded = this.frontGrounded = false;
    const metres = this.oneWheel;
    const { poise } = this;
    const holds = this.leaning * this.tip < 0;
    this.askew = this.tip !== 0;
    // A wheel that is up already is the beginning of the turn, and keeps its swing.
    if (holds) this.airTurn = this.tip;
    else this.angVel = clamp(this.angVel, -3, 2) * 0.6;
    this.settle();
    this.flipped = 0;
    this.turned = this.jumps = false;
    if (holds) {
      this.oneWheel = metres;
      this.poise = poise;
    }
    this.updateWheels();
  }

  private announceTakeoff(): void {
    if (this.airborneAnnounced) return;
    this.airborneAnnounced = true;
    this.listener.onTakeoff?.(this);
  }

  // ------------------------------------------------------------------ in the air

  private stepAir(input: RideInput, released: boolean, pressed: boolean, world: RideWorld, dt: number): void {
    const P = PHYSICS;
    if (this.airTime === 0) this.stood = Math.min(this.over(world), 2 * BIKE.comHeight);
    const g = this.pull(input.dive);
    const drag = P.wind * this.speed;
    this.rise -= this.rise * drag * dt;
    this.vx -= this.vx * drag * dt;
    this.vy -= this.vy * drag * dt;
    if (this.boosting) this.vx += P.boostAccel * 0.55 * dt;
    if (this.vx < 1.5) this.vx = Math.min(1.5, this.vx + 20 * dt);
    this.cx += this.vx * dt;
    this.cy += this.vy * dt - 0.5 * g * dt * dt;
    this.vy = Math.max(this.vy - g * dt, -P.terminalFall);
    this.airTime += dt;
    this.speed = this.worth(this.vx, this.cy);
    this.pedalling = false;
    this.normalLoad = 0;
    this.peakY = Math.max(this.peakY, this.cy);
    this.lowY = Math.min(this.lowY, this.cy);

    // Let go a hair too late at a lip and the hop still counts.
    if (released && this.airTime < P.lipGrace && this.canHop()) {
      this.hop(1, 0);
    }
    this.load = input.dive ? Math.min(1, this.load + dt / P.hopLoadTime) : Math.max(0, this.load - dt * 5);

    const before = this.angle;
    // A button that was meant for this jump turns him at once. Whoever has been riding on one wheel for a while wants to keep it up, and goes on over a crest.
    if (this.leaning !== 0 && this.poise < RIDES) this.jumps ||= this.soars(world);
    if (this.leaning !== 0 && !this.skims) this.turn(pressed, dt);
    else {
      let flat = clamp(Math.atan2(this.vy, Math.max(4, this.vx)), -0.95, 0.75) * 0.88 - (input.dive ? 0.06 : 0);
      if (this.leaning === 0) this.poise = this.oneWheel = 0;
      else {
        // Whoever holds on over a bump goes on tipping, only slower, and not to the end: he falls on the road, where one sees it coming.
        this.poise = Math.max(this.poise, Math.min(BRINK, this.poise + dt * 0.75));
        this.lookDown(world);
        flat = this.floorTilt + (this.leaning < 0 ? 0.55 : -0.44);
      }
      // His nose follows his way through the air, the shorter way round. So whoever lets go after half a turn comes round, and before it he swings back.
      const target = flat + TAU * Math.round((this.angle - flat) / TAU);
      if (Math.abs(target - this.angle) < LIES && Math.abs(this.angVel) < RESTS) this.turned = false;
      const soon = this.askew ? LEVEL : 1;
      this.angVel += (clamp(target - this.angle, -0.95, 0.95) * P.alignStiffness * soon * soon - this.angVel * P.alignDamping * soon) * dt;
    }
    this.angle += this.angVel * dt;
    this.airTurn += this.angle - before;

    const rx = this.rearX;
    const ry = this.rearY;
    const fx = this.frontX;
    const fy = this.frontY;
    const hx = this.headX;
    const hy = this.headY;
    this.updateWheels();
    const ground = world.ground;
    const mid = (this.rearX + this.frontX) / 2;
    const above = (this.rearY + this.frontY) / 2;
    this.room = Math.max(this.room, this.air(world, mid, above));
    this.lift = Math.max(this.lift, this.over(world) - this.stood);
    this.jumps ||= this.lift >= BUMP;
    if (this.airTime > 0.07 && this.room > AIR) this.announceTakeoff();

    // Subway ceiling.
    if (this.under) {
      if (ground.isGap(this.cx)) this.under = false;
      else {
        const roof = ground.y(this.cx) - 0.7;
        const top = this.cy + (BIKE.tunnelHeight - BIKE.comHeight) * Math.max(0, Math.cos(this.angle));
        if (top > roof && this.vy > 0) {
          this.cy -= top - roof;
          this.vy = 0;
          this.updateWheels();
        }
      }
    }

    // Raised (or sunken) one-way surfaces first, so a rooftop always beats the street below it.
    for (const p of world.platforms) {
      // Once the middle of the bike is past the end it is rolling off, not landing.
      if (this.frontX < p.x0 - 0.5 || mid > p.x1 - 0.05) continue;
      if (p.under && !this.under && !ground.isGap(clamp(this.cx, p.x0, p.x1))) continue;
      if (mid > p.x0 && above < p.curve.y(mid) + 0.5 && this.leaves(p.curve, mid, above)) {
        this.rollOff(p.curve, before, dt);
        return;
      }
      const hit = crossesFromAbove(p, rx, ry, this.rearX, this.rearY) || crossesFromAbove(p, fx, fy, this.frontX, this.frontY);
      if (hit && this.land(p.curve, p, p.x0, p.x1)) return;
      // Upside down it is the helmet that gets there first.
      if (!hit && p.bounce === 0 && Math.cos(this.angle) < 0 && crossesFromAbove(p, hx, hy, this.headX, this.headY)) return this.crash('flip');
    }

    if (this.under) return;

    // The far lip of a gap: close misses scramble up, clear misses hit the wall. Whatever part of the bike
    // reaches the far side first decides it.
    if (ground.isGap(this.cx) || ground.find(fx).gap) {
      const reach = Math.max(this.frontX, this.headX, this.rearX);
      const far = ground.find(reach);
      if (!far.gap) {
        const drop = ground.y(far.x0) - Math.min(this.frontY, this.rearY);
        if (drop > 0.35 && reach - far.x0 < 2.2) {
          if (drop <= BIKE.wheelRadius) {
            if (this.frontX >= far.x0) {
              this.scramble(far.x0, ground);
              return;
            }
          } else {
            this.crash('wall');
            return;
          }
        }
      }
    }

    if (groundDepth(ground, this.headX, this.headY) > 0) {
      this.crash('flip');
      return;
    }
    const midX = (this.rearX + this.frontX) / 2;
    const midY = (this.rearY + this.frontY) / 2;
    if (this.leaves(ground, midX, midY)) {
      this.rollOff(ground, before, dt);
      return;
    }
    // For the first moments a wheel may brush the road without that counting as touching down. The point between the wheels always counts.
    const brush = this.airTime < 0.14 ? 0.16 : 0.02;
    // Rolling off the edge of a hole is not a landing either, or leaning back would keep him there for good.
    const rearIn = !ground.isGap(midX) && groundDepth(ground, this.rearX, this.rearY) > brush;
    const frontIn = groundDepth(ground, this.frontX, this.frontY) > brush;
    if (rearIn || frontIn || groundDepth(ground, midX, midY) > 0) {
      const s = ground.find(rearIn ? this.rearX : frontIn ? this.frontX : midX);
      if (this.land(ground, null, s.x0, Infinity)) return;
    }

    if (ground.isGap(this.cx)) {
      const s = ground.find(this.cx);
      if (this.cy < s.bottom) {
        if (s.lake) this.lake = s.bottom;
        this.vy = Math.max(this.vy, -SEEN);
        this.crash('fall');
      }
    }
  }

  /** He holds a wheel up over a bump or a hop: that is still riding. */
  private get skims(): boolean {
    return this.mode === 'air' && this.leaning !== 0 && !this.jumps;
  }

  /** He is as good as round, and still holds on. */
  private get goesOn(): boolean {
    return this.mode === 'air' && this.leaning !== 0 && !this.skims && Math.abs(this.angle - Math.atan2(this.vy, Math.max(4, this.vx))) > (this.leaning > 0 ? MORE.front : MORE.back);
  }

  /**
   * The flip is all his. As long as a wheel button is down he turns, back or front, and whoever holds on pulls himself in and turns quicker. Nobody looks
   * whether there is time for it: he comes down as he is.
   */
  private turn(pressed: boolean, dt: number): void {
    const P = PHYSICS;
    if (pressed) {
      // What is as good as round counts, whichever way he turns next.
      const turns = this.airTurn / TAU;
      const round = Math.trunc(turns + 0.24 * Math.sign(turns));
      this.flipped = plus(this.flipped, round);
      this.angle -= TAU * round;
      this.airTurn -= TAU * round;
    }
    this.poise = this.oneWheel = 0;
    this.turned = true;
    this.askew &&= Math.abs(this.airTurn) < Math.PI;
    this.angVel -= (Math.sign(this.leaning) * lerp(P.spinCalm, P.spinTuck, this.tuck) + this.angVel) * Math.min(1, P.spinUp * dt);
  }

  /** Metres of air between a point and whatever solid is under it. Over a hole there is no end to it. */
  private air(world: RideWorld, x: number, y: number): number {
    let air = this.under ? Infinity : -groundDepth(world.ground, x, y);
    for (const p of world.platforms) if (x > p.x0 && x < p.x1 && y > p.curve.y(x) - 0.1) air = Math.min(air, y - p.curve.y(x));
    return air;
  }

  /** How far he is above the road, square to it: on a steep hill that is much less than straight down. */
  private over(world: RideWorld, x = this.cx, y = this.cy): number {
    return this.air(world, x, y) / Math.hypot(1, world.ground.slope(x));
  }

  /** Whether the way he flies takes him off the road by more than a bump does, within a blink. */
  private soars(world: RideWorld): boolean {
    const t = PHYSICS.turnAhead;
    return this.over(world, this.cx + this.vx * t, this.cy + (this.vy - 0.5 * this.pull(this.diving) * t) * t) - this.stood >= BUMP;
  }

  /** Whether the road is still falling away under him just after the crest. Only who comes closer to it again can land. */
  private leaves(ground: Curve, x: number, y: number): boolean {
    if (this.airTime > 0.3 || ground.isGap(x)) return false;
    return (this.airTime < 0.03 || this.vy >= this.vx * ground.slope(x)) && groundDepth(ground, x, y) < 0.02;
  }

  /** The front wheel is over the crest first, and the back one rolls on until it is off, too: the frame tips over with the hill, and no wheel is ever in the road. */
  private rollOff(ground: Curve, before: number, dt: number): void {
    const rear = Math.max(0, groundDepth(ground, this.rearX, this.rearY));
    const front = Math.max(0, groundDepth(ground, this.frontX, this.frontY));
    if (rear === front) return;
    if (this.leaning !== 0) {
      // The wheel over which he pulls the bicycle is still on the road, and lifts him.
      this.cy += Math.max(rear, front);
      this.updateWheels();
      return;
    }
    const turn = (front - rear) / (2 * BIKE.halfBase);
    this.angle += turn;
    this.airTurn += turn;
    this.cy += Math.max(rear, front) / 2;
    this.angVel = clamp((this.angle - before) / dt, -4, 4);
    this.updateWheels();
  }

  /**
   * Where this flight comes down if the button stays as it is, and how the touchdown would be judged.
   * Flies the same equations as `stepAir`, only in coarser steps.
   */
  forecast(world: RideWorld, out: Forecast): boolean {
    if (this.mode !== 'air' || this.under) return false;
    const P = PHYSICS;
    const dt = 1 / 60;
    let x = this.cx;
    let y = this.cy - BIKE.comHeight;
    let { vx, vy } = this;
    const drag = 1 - P.wind * this.speed * dt;
    let top = this.peakY;
    let { room } = this;
    for (let t = dt; t < 3; t += dt) {
      const g = this.pull(this.diving);
      vx *= drag;
      vy = Math.max(vy * drag - g * dt, -P.terminalFall);
      const nx = x + vx * dt;
      const ny = y + vy * dt;
      let curve: Curve | null = null;
      for (const p of world.platforms) {
        if (p.under || nx < p.x0 || nx > p.x1 || x < p.x0) continue;
        if (y >= p.curve.y(x) - 0.05 && ny < p.curve.y(nx)) curve = p.curve;
      }
      if (!curve && !world.ground.isGap(nx) && ny < world.ground.y(nx)) curve = world.ground;
      x = nx;
      y = ny;
      top = Math.max(top, y + BIKE.comHeight);
      if (!curve) {
        if (room < P.perfectMinHeight) room = Math.max(room, this.air(world, x, y));
        continue;
      }
      const slope = Math.atan(curve.slope(x));
      const down = this.fallen(vy, y + BIKE.comHeight, top);
      const off = Math.abs(wrapAngle(Math.atan2(down, vx) - slope)) / DEG;
      out.x = x;
      out.y = curve.y(x);
      out.slope = slope;
      out.time = t;
      out.perfect =
        slope < -P.perfectMinSlopeDeg * DEG && off <= this.perfectWindow(t) && this.airTime + t >= P.perfectMinAirtime && room >= P.perfectMinHeight;
      const into = Math.hypot(vx, down) * Math.sin(off * DEG);
      out.rough = !out.perfect && this.hardness(into, this.airTime + t) > POOR;
      return true;
    }
    return false;
  }

  private lookDown(world: RideWorld): void {
    const { ground } = world;
    const x = this.cx + this.vx * 0.12;
    const open = !this.under && !ground.isGap(x);
    let top = open ? ground.y(x) : -1e6;
    let slope = open ? ground.slope(x) : 0;
    for (const p of world.platforms) {
      if (p.under !== this.under || x < p.x0 || x > p.x1) continue;
      const y = p.curve.y(x);
      if (y <= top || y > this.cy) continue;
      top = y;
      slope = p.curve.slope(x);
    }
    this.floorTilt = Math.atan(slope);
  }

  /** Gravity in the air, with the button down or up. */
  pull(dive: boolean): number {
    const P = PHYSICS;
    return dive ? P.gravity * P.diveGravity : P.gravity;
  }

  /** Shaken through, and everybody can see it: the next hard landing throws him, and before that none does. A quiet while or a perfect flight brings him round. */
  get dizzy(): boolean {
    return this.shaken > 0.7;
  }

  /** Degrees between flight path and slope that still count as perfect, now or a moment `ahead` with the same button. */
  private perfectWindow(ahead = 0): number {
    const P = PHYSICS;
    return P.perfectAngleDeg + (this.diving || this.upTime + ahead <= P.crouchGrace ? P.perfectDiveDeg : 0);
  }

  private scramble(edge: number, ground: Curve): void {
    const oldX = this.cx;
    const oldY = this.cy;
    this.mode = 'ground';
    this.platform = null;
    this.x = edge + 0.3;
    this.y = ground.y(this.x);
    this.slopeAngle = Math.atan(ground.slope(this.x));
    this.speed = Math.max(PHYSICS.climbSpeed, Math.abs(this.vx) * 0.7);
    this.angle = wrapAngle(this.angle);
    this.airTime = 0;
    this.groundTime = 0;
    this.settle();
    this.placeFromContact();
    this.offX = oldX - this.cx;
    this.offY = oldY - this.cy;
    this.updateWheels();
    this.rear.impact(6);
    this.legsVel += 6;
    this.listener.onLedge?.(this);
  }

  /**
   * How hard it is to come down with so many m/s straight into the road: up to 0 his legs take it, at 1 it throws him. It counts as energy does, with
   * its square, so the same careless landing costs nothing at an easy pace, shakes him at a fast one and throws him at a mad one. After a hop of a few
   * tenths of a second there is little of it, or whoever dives at once, and hops from slope to slope, would be worse off than whoever is slow.
   */
  hardness(into: number, seconds: number): number {
    const P = PHYSICS;
    const legs = P.shakeImpact * P.shakeImpact;
    return ((into * into - legs) / (P.crashImpact * P.crashImpact - legs)) * clamp01(seconds / P.hopSeconds) ** 1.5;
  }

  /**
   * He takes so much more of what he can take. True if he has seen stars for a moment: two hard ones within half a second are one mistake, and nobody could
   * have done anything about the second.
   */
  private strain(share: number): boolean {
    if (this.safeTime > 0) return false;
    this.shaken = Math.min(1, this.shaken + share);
    return this.dizzyFor >= PHYSICS.warnSeconds;
  }

  /** What the road gives back shakes him. Returns why he fell, if he did: small ones add up, but only a hard one, the kind that ends a combo, throws him. */
  private knock(into: number): CrashCause | null {
    const P = PHYSICS;
    const hard = this.hardness(into, this.airTime);
    if (hard <= 0 || this.safeTime > 0) return null;
    if (hard >= 1) return 'impact';
    const warned = this.strain(hard);
    if (hard <= POOR) return null;
    this.wobbleTime = P.wobbleSeconds;
    return warned ? 'wobble' : null;
  }

  /**
   * Touchdown. Returns false if the surface threw Sammy back into the air.
   *
   * The flight velocity splits into a part along the slope, which rolls on, and a part into it. Of that his legs save
   * most, so no landing that he survives ever feels like a wall. What it costs is not speed but his balance.
   */
  private land(curve: Curve, platform: Platform | null, lo: number, hi: number): boolean {
    const P = PHYSICS;
    const oldX = this.cx;
    const oldY = this.cy;
    const { vx: fast, vy: fell } = this;
    // Never behind the place where he has left it, or he would come down on the edge of a car's roof for good.
    const x = Math.max(footprintX(curve, this.cx, BIKE.comHeight, lo + 0.01, hi - 0.01), Math.min(this.x, this.cx, hi - 0.01));
    const mMid = curve.slope(x);
    const reach = BIKE.halfBase / Math.sqrt(1 + mMid * mMid);
    const m = (curve.slope(clamp(x - reach, lo, hi)) + curve.slope(clamp(x + reach, lo, hi)) + mMid) / 3;
    const theta = Math.atan(m);
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    const down = this.fallen(this.vy, this.cy);
    const speedIn = this.speed;
    // A car or an awning is no hill: it gives way in front. Met anywhere it throws him, but only how deep he falls on it can hurt.
    const firm = !platform || platform.bounce === 0;
    const along = firm ? this.vx * cos + down * sin : this.vx;
    const met = Math.max(0, this.vx * sin - down * cos);
    const into = firm ? met : Math.max(0, -down);
    const error = Math.abs(wrapAngle(Math.atan2(down, this.vx) - (firm ? theta : 0)));
    const tilt = wrapAngle(this.angle - theta);
    // The wheel that touches first stops, and what is left of a turn carries him on over it, the more so the quicker it is, and that with its
    // square: it counts as if he were askew by so much more.
    const swing = this.turned ? P.swingTiltDeg * DEG * (this.angVel / P.spinCalm) ** 2 : 0;
    const askew = Math.abs(tilt) + swing;

    // Skimming over a bump: the wheels barely left, so nothing happened.
    const real = this.airborneAnnounced || into > 6;

    if (real && askew > P.crashTiltDeg * DEG && this.safeTime <= 0) {
      this.crash('flip');
      return true;
    }

    // Whoever presses is not thrown: he stays down.
    if (platform && platform.bounce > 0 && met > 2.5 && !this.diving) {
      // A gift, wherever it is hit: the way forward is kept, and it goes up from the top, not from the bumper.
      const up = clamp(met * platform.bounce, 9.5, P.bounceMax);
      let top = curve.y(x);
      for (let d = 0.5; d <= 3; d += 0.5) top = Math.max(top, curve.y(Math.min(x + d, hi)));
      this.vx = Math.max(P.climbSpeed, this.vx);
      this.vy = this.rise = up;
      this.cy = Math.max(this.cy, top + BIKE.comHeight + 0.05);
      this.offY += oldY - this.cy;
      if (!this.ghost) {
        platform.touched = true;
        platform.wobble = 1;
      }
      this.rear.impact(met);
      this.front.impact(met);
      this.legsVel += met * 0.6;
      this.airTime = 0;
      this.takeoffX = this.cx;
      this.takeoffY = this.peakY = this.lowY = this.cy;
      this.updateWheels();
      this.listener.onBounce?.(this, platform, up);
      return false;
    }

    // Fallen down the stairs of a station: nobody chose that, so nobody pays for it.
    const lucky = platform !== null && platform.under;
    let quality: LandingQuality = 'ok';
    let after = speedIn;
    if (real) {
      const deg = error / DEG;
      const downhill = theta < -P.perfectMinSlopeDeg * DEG;
      const window = this.perfectWindow();
      const jumped = this.airTime >= P.perfectMinAirtime && this.room >= P.perfectMinHeight;
      // A beautiful one has hardly any of that left.
      if (downhill && deg + (2 * swing) / DEG <= window && jumped && Math.abs(tilt) < (this.leaning ? 1.05 : 0.8)) {
        quality = 'perfect';
        after = speedIn * (1 + lerp(P.perfectBonusMax, P.perfectBonusMin, deg / window));
        // A beautiful flight brings him round, and the higher it was, the more. A hop does nothing.
        this.shaken = Math.max(0, this.shaken - P.calmPerfect * clamp01((this.room - P.perfectMinHeight) / (BEAUTIFUL - P.perfectMinHeight)));
        this.wobbleTime = 0;
      } else {
        after = lerp(Math.max(along, 0), speedIn, P.landingKeep);
        const why = lucky ? null : this.knock(into);
        if (why) {
          this.crash(why);
          return true;
        }
        if (!lucky && this.hardness(into, this.airTime) > POOR) quality = 'poor';
        else if (this.turned && askew > P.roughTiltDeg * DEG) {
          // Not quite round, or a little too far: he saves it, but nobody claps.
          quality = 'poor';
          this.wobbleTime = P.wobbleSeconds;
        }
        else if (deg <= P.goodAngleDeg + (downhill && this.diving ? P.goodDiveDeg : 0)) quality = 'good';
      }
    }
    // Coming down softly never costs the way forward, or whoever hops on a climb would crawl up it.
    if (into <= P.softImpact) after = Math.max(after, Math.min(P.climbSpeed, this.vx / cos));
    after = Math.max(P.minSpeed, after);

    // He is on his wheels, so every turn is a whole one.
    const flips = plus(this.flipped, Math.round((this.angle - theta) / TAU));

    const L = this.landing;
    L.quality = quality;
    L.angleError = error;
    L.impact = into;
    L.airtime = this.airTime;
    L.distance = this.cx - this.takeoffX;
    L.height = this.peakY - Math.min(this.takeoffY, this.cy);
    L.slope = theta;
    L.speedBefore = speedIn;
    L.speedAfter = after;
    L.flips = flips;
    L.x = x;
    L.y = curve.y(x);

    this.mode = 'ground';
    this.platform = platform;
    if (platform) {
      if (platform.under) this.under = true;
      if (!platform.touched) {
        if (!this.ghost) platform.touched = true;
        this.listener.onPlatform?.(this, platform);
      }
    }
    this.x = x;
    this.y = curve.y(x);
    this.slopeAngle = theta;
    this.speed = after;
    this.vx = after * cos;
    this.vy = after * sin;
    // Whoever leans on through the landing keeps that wheel in the air and rolls on.
    const metres = this.oneWheel;
    const { poise } = this;
    this.settle();
    // A rough landing knocks the wheel down for a moment, but it is neither a rest nor the end for whoever still holds on.
    if (this.leaning !== 0) {
      this.poise = poise;
      this.oneWheel = metres;
    }
    if (Math.abs(this.leaning) > 0.2 && this.leaning * tilt < 0 && Math.abs(tilt) > OFF) {
      this.tip = clamp(tilt, -0.7, 0.95);
      this.oneWheel = metres;
    }
    this.angle = theta + (this.tip || tilt);
    this.angVel = clamp(this.angVel, -4, 4);
    this.groundTime = 0;
    // Whoever drives himself into a climb has no grace left there.
    this.late = this.diving ? P.climbGrace : 0;
    this.airTime = 0;
    this.airTurn = 0;
    this.load = 0;
    this.placeFromContact();
    this.offX = oldX - this.cx;
    this.offY = oldY - this.cy;
    this.updateWheels();

    // Nose-up lands on the back wheel first and the other way round.
    const bias = clamp(tilt * 1.6, -0.6, 0.6);
    // Here is where it goes what his legs take back: one sees them do it.
    const hit = Math.max(0, firm ? fast * sin - fell * cos : -fell) * (quality === 'perfect' ? 0.55 : 1);
    this.rear.impact(hit * (0.55 + bias));
    this.front.impact(hit * (0.55 - bias));
    this.legsVel += hit * 0.62;

    if (real) this.listener.onLand?.(this, L);
    this.airborneAnnounced = false;
    return true;
  }

  // ------------------------------------------------------------------ loops

  private enterLoop(loop: LoopTrack): void {
    this.mode = 'loop';
    this.loop = loop;
    this.loopAngle = 0;
    this.tipVel = this.oneWheel = 0;
    if (!this.ghost) loop.ridden = true;
    this.listener.onLoopStart?.(this, loop);
  }

  private stepLoop(input: RideInput, world: RideWorld, dt: number): void {
    const loop = this.loop!;
    const P = PHYSICS;
    let a = this.loopAngle;
    // A loop is a road like any other: what it takes on the way up it gives back on the way down.
    let v = this.speed - P.rollGravity * Math.sin(a) * dt;
    if (input.dive) v += 5 * dt;
    if (this.boosting) v += P.boostAccel * dt;
    v -= P.wind * v * v * dt;
    // Whoever came fast enough gets round with a swing, and nobody hangs in the top of it.
    v = Math.max(v, 9);
    a += (v * dt) / loop.r;
    this.speed = v;
    this.loopAngle = a;
    this.pedalling = false;
    this.curvature = 1 / loop.r;
    this.normalLoad = Math.cos(a) + (v * v) / (loop.r * P.gravity);
    if (a >= TAU) {
      this.mode = 'ground';
      this.loop = null;
      this.x = loop.exitX;
      this.y = world.ground.y(this.x);
      this.slopeAngle = Math.atan(world.ground.slope(this.x));
      this.angle = this.slopeAngle;
      this.groundTime = 0;
      this.vx = v;
      this.vy = 0;
      this.placeFromContact();
      this.updateWheels();
      this.listener.onLoopEnd?.(this, loop);
      return;
    }
    this.x = loop.posX(a);
    this.y = loop.posY(a);
    this.vx = v * Math.cos(a);
    this.vy = v * Math.sin(a);
    // Whoever rides in on one wheel gets the other one down on the way up.
    this.tip = Math.abs(this.tip) > 0.01 ? this.tip * Math.exp(-14 * dt) : 0;
    this.angle = a + this.tip;
    this.slopeAngle = a;
    this.placeFromContact();
    this.updateWheels();
  }

  // ------------------------------------------------------------------ tumbling

  /** A lake carries the bicycle: under it goes, and up again, and lies there half under water until he gets back on it. */
  private float(world: RideWorld, dt: number): void {
    const { x0, x1 } = world.ground.find(this.cx);
    this.vy += ((this.lake - 0.65 - this.cy) * 60 - this.vy * 9) * dt;
    this.vx *= Math.exp(-5 * dt);
    this.cx += this.vx * dt;
    // They come up where the water is open, clear of the boulders on both banks.
    const from = Math.min(x0 + 4.5, (x0 + x1) / 2 - 1.5);
    this.cx = damp(this.cx, clamp(this.cx, from, Math.max(from, x1 - 8)), 9, dt);
    this.cy += this.vy * dt;
    this.angle = damp(wrapAngle(this.angle), 0.55, 4, dt);
    this.speed = Math.hypot(this.vx, this.vy);
    this.pedalling = false;
    this.updateWheels();
  }

  private stepCrash(world: RideWorld, dt: number): void {
    const { crashCause, tumble } = this;
    if (this.crashTime === 0 && crashCause !== 'fall' && crashCause !== 'wall') {
      const deck = this.deckBelow(world);
      const rolled = crashCause === 'back' || crashCause === 'over';
      // What he had he keeps, whatever it was that threw him. Out of the air only what went forward: the rest has gone into the road.
      if (deck || !world.ground.isGap(this.cx)) tumble.begin(crashCause === 'back' ? 'back' : 'over', world, deck, this.cx, this.cy, this.angle, rolled ? this.speed : Math.max(0, this.vx));
    }
    if (tumble.kind) {
      this.crashTime += dt;
      tumble.step(world, dt, (sammy, force) => this.listener.onThud?.(this, sammy, force));
      this.vx = (tumble.midX - this.cx) / dt;
      this.vy = (tumble.midY - this.cy) / dt;
      this.speed = Math.hypot(this.vx, this.vy);
      this.cx = tumble.midX;
      this.cy = tumble.midY;
      this.angle = tumble.bikeAngle;
      this.pedalling = false;
      return;
    }
    this.crashTime += dt;
    if (this.lake > -Infinity) return this.float(world, dt);
    const { gap, x0, x1, lake, bottom } = world.ground.find(this.cx);
    const deep = gap && !lake && this.cy < world.ground.y(x1) + BIKE.comHeight && !this.deckBelow(world);
    this.vy -= (deep && this.crashTime > HANGS ? SWALLOWS : FALL) * dt;
    if (lake && this.cy < bottom) {
      // Off the far bank and in. The clock starts again, or he would be out before he has come up.
      this.lake = bottom;
      this.crashTime = Math.min(this.crashTime, 0.15);
    }
    const wall = Math.max(this.cx, x1 - BIKE.halfBase);
    this.cx += this.vx * dt;
    // Whoever falls into a hole slides down its far side, not into the earth behind it.
    if (gap && this.cx > wall && this.cy < world.ground.y(x1)) {
      this.cx = wall;
      this.vx = 0;
    }
    this.cy += this.vy * dt;
    if (deep) {
      // Down the middle, where it is widest.
      const room = Math.min(SHAFT, (x1 - x0) / 2);
      this.cx = damp(this.cx, clamp(this.cx, x0 + room, x1 - room), 9, dt);
      this.cy = Math.max(this.cy, bottom - BURIED);
    }
    this.angle += this.crashSpin * dt;
    // Down there he gets nowhere: neither the camera nor the wind may take it for a ride.
    this.speed = deep ? Math.abs(this.vx) : Math.hypot(this.vx, this.vy);
    this.pedalling = false;
    const plat = this.deckBelow(world);
    // He comes to rest on what he fell on, and does not slide off the end of it.
    if (plat && plat.bounce === 0 && !plat.covers(this.cx + Math.sign(this.vx) * 2)) this.vx = 0;
    const ground = plat ? plat.curve : world.ground;
    const floor = !plat && world.ground.isGap(this.cx) ? -Infinity : ground.y(this.cx);
    // The bike rolls over its wheels and its saddle, and none of them may sink into the road.
    const slope = floor > -Infinity ? Math.atan(ground.slope(this.cx)) : 0;
    const tilt = wrapAngle(this.angle - slope);
    const c = Math.cos(tilt);
    const wheel = BIKE.comHeight - BIKE.wheelRadius;
    const room = Math.max(BIKE.wheelRadius + wheel * c + BIKE.halfBase * Math.abs(Math.sin(tilt)), 0.35) / Math.cos(slope);
    if (this.crashCause !== 'fall' && this.cy < floor + room) {
      this.cy = floor + room;
      if (this.vy < 0) this.vy = this.vy < -4 ? this.vy * -0.34 : 0;
      this.vx *= Math.exp(-3.2 * dt) * (this.vy > 0 ? 0.82 : 1);
      // It settles on its wheels, ready to be climbed onto again.
      this.crashSpin = this.crashSpin * 0.9 - tilt * 0.9;
    }
    this.updateWheels();
  }

  /** The platform a tumble happens on: the one he was riding, or the highest one he comes down on. */
  private deckBelow(world: RideWorld): Platform | null {
    if (this.crashCause === 'fall') return null;
    if (this.platform?.covers(this.cx)) return this.platform;
    let best: Platform | null = null;
    let top = world.ground.isGap(this.cx) ? -Infinity : world.ground.y(this.cx);
    for (const p of world.platforms) {
      if (p.under !== this.under || !p.covers(this.cx)) continue;
      const y = p.curve.y(this.cx);
      if (y > top && y < this.cy - 0.2) {
        top = y;
        best = p;
      }
    }
    this.platform = best;
    return best;
  }

  // ------------------------------------------------------------------ body

  /** Springs and cosmetics that never feed back into the ride. */
  private stepBody(input: RideInput, dt: number): void {
    const grounded = this.mode === 'ground' || this.mode === 'loop';
    const load = clamp(grounded ? this.normalLoad : 0, 0, 5);
    // One wheel carries what two did.
    this.rear.step(this.rearGrounded && grounded ? load * (this.tip > OFF ? 1.7 : 1) : 0, dt);
    this.front.step(this.frontGrounded && grounded ? load * (this.tip < -OFF ? 1.7 : 1) : 0, dt);

    // Legs are the real suspension: a soft spring that sinks under load and stretches out in the air.
    const crouch = input.dive ? 0.62 : 0;
    const rest = grounded ? crouch + clamp((load - 1) * 0.12, -0.15, 0.35) : input.dive ? 0.5 : -0.22;
    this.legsVel += ((rest - this.legs) * 240 - this.legsVel * 21) * dt;
    this.legs = clamp(this.legs + this.legsVel * dt, -0.5, 1.25);

    const roll = grounded ? this.speed : this.speed * 0.6;
    this.wheelSpin += (roll * dt) / BIKE.wheelRadius;
    if (this.pedalling) this.crank += Math.min(13, 4.5 + this.speed * 0.75) * dt;
    else if (grounded && !input.dive && !input.brake && this.speed > 1 && (this.boosting || this.slopeAngle > -0.12)) {
      // Too fast for the chain to pull, but nobody sits still at that speed: the legs go round with it.
      this.crank += (this.boosting ? 12 : 6.5) * dt;
    } else {
      // Down a hill and through the air the pedals are level.
      const level = Math.PI * Math.round((this.crank + 0.35) / Math.PI);
      this.crank += (level - this.crank) * (1 - Math.exp(-9 * dt));
    }
    const ease = Math.exp(-17 * dt);
    this.offX *= ease;
    this.offY *= ease;
  }

  private placeFromContact(): void {
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    this.cx = this.x - s * BIKE.comHeight;
    this.cy = this.y + c * BIKE.comHeight;
    if (this.tip === 0) return;
    // On one wheel everything turns around the axle of that wheel, which stays where it was.
    const flat = this.angle - this.tip;
    const ax = this.tip > 0 ? -BIKE.axleX : BIKE.axleX;
    const dc = Math.cos(flat) - c;
    const ds = Math.sin(flat) - s;
    this.cx += ax * dc - BIKE.axleY * ds;
    this.cy += ax * ds + BIKE.axleY * dc;
  }

  private updateWheels(): void {
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    const h = BIKE.comHeight;
    const b = BIKE.halfBase;
    this.rearX = this.cx - b * c + h * s;
    this.rearY = this.cy - b * s - h * c;
    this.frontX = this.cx + b * c + h * s;
    this.frontY = this.cy + b * s - h * c;
    const up = BIKE.headHeight - h;
    this.headX = this.cx - up * s;
    this.headY = this.cy + up * c;
  }

  private capture(p: RidePose): void {
    p.cx = this.cx + this.offX;
    p.cy = this.cy + this.offY;
    p.angle = this.angle;
    p.wheelSpin = this.wheelSpin;
    p.crank = this.crank;
    p.rearCompression = this.rear.compression;
    p.frontCompression = this.front.compression;
    p.legs = this.legs;
    const { tumble } = this;
    const off = tumble.kind !== null;
    p.sammyX = off ? tumble.x - this.cx : 0;
    p.sammyY = off ? tumble.y - this.cy : 0;
    p.bikeX = off ? tumble.bikeX - this.cx : 0;
    p.bikeY = off ? tumble.bikeY - this.cy : 0;
    p.turn = off ? tumble.turn + tumble.slope : 0;
  }

  /** Blends the last two steps. `t` is how far the display is between them. */
  pose(t: number, out: RidePose): RidePose {
    const a = this.poseA;
    const b = this.poseB;
    out.cx = lerp(a.cx, b.cx, t);
    out.cy = lerp(a.cy, b.cy, t);
    out.angle = a.angle + wrapAngle(b.angle - a.angle) * t;
    out.wheelSpin = lerp(a.wheelSpin, b.wheelSpin, t);
    out.crank = lerp(a.crank, b.crank, t);
    out.rearCompression = lerp(a.rearCompression, b.rearCompression, t);
    out.frontCompression = lerp(a.frontCompression, b.frontCompression, t);
    out.legs = lerp(a.legs, b.legs, t);
    out.sammyX = lerp(a.sammyX, b.sammyX, t);
    out.sammyY = lerp(a.sammyY, b.sammyY, t);
    out.bikeX = lerp(a.bikeX, b.bikeX, t);
    out.bikeY = lerp(a.bikeY, b.bikeY, t);
    out.turn = lerp(a.turn, b.turn, t);
    return out;
  }
}

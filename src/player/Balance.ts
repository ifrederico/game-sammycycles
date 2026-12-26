import type { BicyclePhysics } from '../physics/BicyclePhysics.ts';
import { BIKE } from '../physics/PhysicsConfig.ts';
import { clamp, clamp01, damp, smoothstep, type Spring, wrapAngle } from '../utils/Math.ts';
import { HUB, HUB_X, type SammyPose } from './SammyArt.ts';

/** Seconds he gathers himself before he throws his weight. */
const GATHER = 0.06;
/** Seconds in which he gets there, or back, at the earliest. */
const EASE = 0.12;
/** Metres on one wheel before he starts to enjoy it. */
const FUN = 10;
/** Radians per second at which the eye can no longer tell the spokes apart. */
const BLUR = 20;

/** The springs of his body. */
export interface Body {
  readonly hipX: Spring;
  readonly hipY: Spring;
  readonly lean: Spring;
  readonly look: Spring;
  readonly stretch: Spring;
}

/**
 * What Sammy does on one wheel. On the back one he hangs on long arms like a water-skier, on the front one he
 * stands on the bars like on two pillars; both are worked out from the hub that stays down and from what is upright
 * for him, not from the bike, which turns underneath. The longer it goes well, the more he shows off, and the closer
 * he is to going over, the more he fights: slow and small at first, then with everything that is not holding on.
 */
export class Balance {
  /** 1 on the back wheel, -1 on the front one, 0 on both. */
  side = 0;
  /** 0..1: how far he is into it. */
  on = 0;
  /** What the hips and the back are after, in the bike's own frame, and how much they listen to it. */
  pull = 0;
  hipX = 0;
  hipY = 0;
  lean = 0;
  /** Pixels he sinks into his knees when the wheel comes down. */
  sink = 0;
  /** 0..1: about to fall. */
  fear = 0;
  /** 0..1: the very last of it. */
  private panic = 0;
  /** He has it under control, and he knows it: 1 with a grin, 2 with his eyes shut for joy. */
  fun: 0 | 1 | 2 = 0;
  /** Seconds he goes on grinning after a good one. */
  proud = 0;
  /** Seconds that his teeth are set, from the pull. */
  strain = 0;
  private readonly body: Body;
  /** Seconds left of the thud of a wheel coming down, and how hard that was. */
  private thud = 0;
  private force = 0;
  private tip = 0;
  /** The same for his feet and arms, which take a few pictures to follow when a wheel comes down hard. */
  private shown = 0;
  /** True as long as the last wheel he was on was the back one. */
  private rear = true;
  /** Where the raised wheel last stopped rising: from there it falls. */
  private peak = 0;
  /** Seconds since the wheel came up. */
  private time = 0;
  private flying = false;
  /** He ducks: the button is held, or there is the ceiling of the subway right above his helmet. */
  private low = false;
  private sweat = 0;
  private phase = 0;
  private row = 0;
  private reach = 0;
  private wave = 0;
  private both = 0;
  private kick = 0;
  private kickFar = 0;
  private crank = 0;
  private spin = 0;
  private lag = 0;
  private joy = 0;
  private pedalling = false;
  /** Speed of the wheel in the air, as a share of the other one's. */
  private roll = 1;

  constructor(body: Body) {
    this.body = body;
  }

  reset(): void {
    this.thud = this.sink = 0;
    this.side = this.on = this.pull = this.fear = this.strain = this.tip = this.peak = this.time = 0;
    this.shown = 0;
    this.reach = this.wave = this.both = this.kick = this.kickFar = this.crank = this.lag = 0;
    this.fun = this.joy = this.proud = 0;
    this.flying = false;
    this.roll = 1;
  }

  /** Before the springs move: where everything wants to be, and a push for whatever has just happened. */
  update(bike: BicyclePhysics, angle: number, dt: number): void {
    const { body } = this;
    const flying = bike.mode === 'air';
    this.flying = flying;
    this.low = bike.diving || bike.under;
    let tip = bike.mode === 'crash' ? 0 : bike.tip || 0;
    let road = bike.slopeAngle;
    if (flying && this.side !== 0 && Math.abs(bike.angVel) < 3.2) {
      // Over a crest the bike keeps its nose up, and he stays where he is on it.
      road = Math.atan2(bike.vy, Math.max(4, bike.vx));
      const off = wrapAngle(angle - road);
      if (off * this.side > 0.12) tip = clamp(off, -1, 1.2);
    }
    const was = this.tip;
    this.tip = tip;
    if (Math.abs(tip) > Math.abs(was)) this.peak = Math.abs(tip);
    this.time += dt;
    this.strain = Math.max(0, this.strain - dt);

    if (was !== 0 && tip * was <= 0) {
      if (bike.mode === 'ground') {
        this.down(was > 0 ? 1 : -1, clamp(Math.sqrt(this.peak * 1.35), 0.25, 1.5));
        if (this.joy > 0) this.proud = 1.2;
      }
      this.side = 0;
    }
    if (tip !== 0 && this.side === 0) this.up(tip);
    const { side } = this;
    if (side !== 0) this.rear = side > 0;
    const back = this.rear;
    const high = Math.abs(tip);
    const teeter = bike.teeter || 0;
    this.fear = damp(this.fear, side === 0 ? 0 : smoothstep(0.2, 0.6, teeter), 9, dt);
    if (this.fear < 0.004 && teeter === 0) this.fear = 0;
    this.panic = side === 0 ? 0 : smoothstep(0.45, 1, teeter);
    const { fear } = this;
    this.sweat = fear > 0.35 && !bike.under ? clamp01(fear * 1.2 - 0.2) : 0;

    // The wheel is down: into the knees, and up again.
    if (this.thud > 0) {
      this.thud -= dt;
      if (this.thud <= 0 || side !== 0) {
        this.thud = 0;
        body.hipY.velocity += 90 * this.force;
      }
    }
    this.sink = this.thud > 0 ? 5.5 * this.force : 0;

    const gathering = side !== 0 && this.time < GATHER;
    if (side !== 0 && !gathering && this.time - dt < GATHER) {
      // Now with all his weight.
      body.hipY.velocity += back ? 120 : 200;
      body.hipX.velocity += back ? -80 : 60;
      body.lean.velocity += back ? -13 : 5;
    }
    const on = gathering ? 0 : smoothstep(0.05, 0.3, high);
    // A bicycle may stand on one wheel from one picture to the next. He cannot.
    this.on += clamp(on - this.on, -dt / EASE, dt / EASE);
    this.proud = Math.max(0, this.proud - dt);
    const fun = side !== 0 && this.strain === 0 && fear < 0.15 && teeter < 0.3 && (bike.oneWheel > FUN || (flying && this.joy > 0));
    this.joy = fun ? this.joy + dt : 0;
    this.fun = !fun ? 0 : this.joy % 2.8 < 1.7 ? 2 : 1;

    // ---- where the body goes
    this.phase += dt * (5 + 10 * fear);
    const swing = Math.sin(this.phase) * 0.7 + Math.sin(this.phase * 1.63 + 1) * 0.5;
    const thrown = smoothstep(0.34, 0.12, this.time);
    let x: number;
    let y: number;
    let lean: number;
    if (back) {
      x = -3.6 - 3.4 * fear - 1.2 * thrown + swing * (1.1 + 2.5 * fear);
      y = 21.5 - 2.5 * fear - thrown + Math.cos(this.phase * 1.3) * (0.4 + 1.2 * fear);
      lean = -0.82 + 0.07 * fear + 0.3 * this.both - 0.15 * thrown + swing * (0.1 + 0.45 * fear);
      if (this.low) {
        x -= 2;
        y -= 5;
        lean += 0.35;
      }
    } else {
      const free = this.kickFar * (1 - fear);
      x = -7 + 3 * free + 7 * fear + 1.6 * thrown + swing * (0.9 + 1.6 * fear);
      y = 25 + 3 * free + 2 * fear + thrown + Math.cos(this.phase * 1.3) * (0.4 + 0.8 * fear);
      lean = 1.35 + 0.1 * free + 0.25 * fear + swing * (0.07 + 0.17 * fear);
      if (this.low) {
        x -= 1.5;
        y -= 4.5;
        lean += 0.15;
      }
    }
    // On a hill the bike stands at another angle, but he stands on the bike as he would on level road.
    let a = tip + road * 0.4;
    if (flying) a = back ? Math.max(a, 0.55) : Math.min(a, -0.4);
    const c = Math.cos(a);
    const s = Math.sin(a);
    this.hipX = (back ? -HUB_X : HUB_X) + x * c + y * s;
    this.hipY = HUB + y * c - x * s;
    this.lean = lean + a;
    this.pull = this.on;
    if (gathering) {
      this.pull = 1;
      this.hipX = back ? -4 : -7;
      this.hipY = 17;
      this.lean = back ? 1.05 : 0.8;
    }

    // ---- arms and legs that have nothing to hold on to
    // Quick where head and body hide the hand, slow in front of him and behind.
    this.row += dt * (5 + 8 * fear) * (0.55 + 1.3 * Math.sin(this.row) ** 2);
    const rowing = back && fear > 0.15;
    const showing = back && fun && !this.low;
    // First one hand, then: look, no hands! Until the wheel comes down.
    const beat = this.joy % 2.8;
    const none = showing && beat > 0.6 && beat < 1.7 && high > Math.max(0.45, this.peak - 0.1);
    this.wave = damp(this.wave, rowing || showing ? 1 : 0, 13, dt);
    this.both = damp(this.both, none ? 1 : 0, none || side !== 0 ? 13 : 22, dt);
    const flick = side !== 0 && !fun && this.time > 0.5 && Math.sin(this.time * 4.3) > 0.86 ? 0.55 : 0;
    const flail = side !== 0 && fear > 0.3;
    const fly = !back && fun && !this.low;
    this.kick = damp(this.kick, flail || fly ? 1 : flick, flail ? 16 : 11, dt);
    this.kickFar = damp(this.kickFar, fly || (flail && (!back || teeter > 0.75)) ? 1 : 0, flail ? 16 : 11, dt);
    this.reach = damp(this.reach, side === 0 ? 0 : (back ? 1.6 : 0.8) + 0.4 * thrown, 14, dt);
    this.turnWheel(bike, dt);
  }

  /** After the springs: everything the ordinary pose does not know about. */
  finish(p: SammyPose, angle: number, crank: number, dt: number): void {
    const { side, on, fear, phase, row, rear: back } = this;
    this.shown += clamp((side === 0 ? 0 : this.tip) - this.shown, -9 * dt, 9 * dt);
    p.tip = this.shown;
    // The bike never quite stands still, and he answers a moment later.
    // Close to the end it shivers as well.
    p.sway = on === 0 ? 0 : (Math.sin(phase + 1.1) * (0.03 + 0.045 * fear) + Math.sin(this.time * 47) * 0.05 * this.panic) * on;
    p.flat = (side !== 0 && !this.flying) || this.thud > 0;
    p.stretch += this.reach * on;
    p.wave = smoothstep(0.02, 1, this.wave);
    if (p.wave > 0) {
      const wild = clamp01(fear * 2.2);
      const wx = 14 + Math.sin(this.time * 10) * 3;
      const wy = 16.5 + Math.cos(this.time * 10) * 1.5;
      p.waveX = wx + (Math.cos(row + 0.5) * 17 - wx) * wild;
      p.waveY = wy + (6 + Math.sin(row + 0.5) * 11 - wy) * wild;
      p.bothX = -p.waveX;
      p.bothY = p.waveY;
    }
    p.both = smoothstep(0.02, 1, this.both);
    p.kick = smoothstep(0.02, 1, this.kick);
    p.kickFar = smoothstep(0.02, 1, this.kickFar);
    const step = Math.sin(phase * 1.2);
    if (back) {
      // One foot out in front, feeling for the road.
      p.kickX = 13 + 2.5 * fear;
      p.kickY = -7 - fear + step * 4 * fear;
      p.kickFarX = 12;
      p.kickFarY = -7 - step * 4;
    } else {
      // Both feet up behind him, first for fun, then because nothing else is left to do.
      p.kickX = -16 + 3 * fear;
      p.kickY = 5 + Math.sin(this.time * 6) * 1.5 + (step * 8 - 6) * fear;
      p.kickFarX = -16 + 4 * fear;
      p.kickFarY = 10 + Math.sin(this.time * 6 - 0.7) * 1.5 - (step * 8 + 6) * fear;
    }
    // His eyes stay on the road ahead, whatever the bike does underneath him.
    p.look -= (angle - 0.5 * Math.sin(angle)) * (back ? 0.85 : 0.75) * on;
    // The bag hangs straight down from his shoulder, or slides up to his neck.
    p.bagSlide = back ? 0 : 4 * on;
    if (back) p.bagSwing += (angle - p.lean * 0.2 - p.bagSwing * 0.4) * on;
    p.sweat = this.sweat;
    p.drip = (this.time * 2.1) % 1;

    // Pedals level, the near foot in front, and little corrections with the knees.
    if (dt > 0 && side !== 0 && on > 0 && !this.pedalling) {
      const hold = (back ? 0.75 : 1.5) + Math.sin(phase * 0.9) * (0.12 + 0.3 * fear);
      this.crank += wrapAngle(hold - crank - this.crank) * (1 - Math.exp(-15 * dt));
    } else this.crank = damp(wrapAngle(this.crank), 0, 6, dt);
    if (Math.abs(this.crank) < 0.004) this.crank = 0;
    p.crank = crank + this.crank;

    p.lag = this.lag;
    p.slow = side !== 0 && this.spin * this.roll < BLUR;
  }

  /** The wheel leaves the road: down first, into the arms, then up with everything. */
  private up(tip: number): void {
    this.side = tip > 0 ? 1 : -1;
    this.time = Math.abs(tip) > 0.12 ? GATHER : 0;
    this.strain = 0.32;
    if (this.time === 0) {
      this.body.hipY.velocity -= 150;
      this.body.lean.velocity += tip > 0 ? 7 : 2;
    }
  }

  /** And drops back onto it. From higher up it goes through his whole body. */
  private down(side: number, force: number): void {
    const { body } = this;
    this.thud = 0.09;
    this.force = force;
    body.hipY.velocity -= 150 * force;
    body.hipX.velocity += side * 30 * force;
    body.lean.velocity += (side > 0 ? 8 : -4) * force;
    body.look.velocity -= 8 * force;
    body.stretch.velocity -= 30 * force;
  }

  /** Nothing drives the wheel in the air: it turns ever more slowly, until it is back on the road. */
  private turnWheel(bike: BicyclePhysics, dt: number): void {
    this.pedalling = bike.pedalling && this.side > 0;
    this.spin = bike.speed / BIKE.wheelRadius;
    const free = Math.abs(this.tip) > 0.08;
    this.roll = free ? this.roll * Math.exp(-1.3 * dt) : damp(this.roll, 1, 30, dt);
    if (free) this.lag += this.spin * (1 - this.roll) * dt;
    else this.lag = damp(wrapAngle(this.lag), 0, 8, dt);
    if (Math.abs(this.lag) < 0.004) this.lag = 0;
  }
}

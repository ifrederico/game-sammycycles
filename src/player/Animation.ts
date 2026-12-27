import type { BicyclePhysics, RidePose } from '../physics/BicyclePhysics.ts';
import { PPM } from '../game/GameConfig.ts';
import { PHYSICS } from '../physics/PhysicsConfig.ts';
import { TAU, clamp, clamp01, damp, lerp, smoothstep, span, Spring, wrapAngle } from '../utils/Math.ts';
import { Balance } from './Balance.ts';
import { Climb } from './Climb.ts';
import { Jolt } from './Jolt.ts';
import { Pedals } from './Pedals.ts';
import type { Plunge } from './Plunge.ts';
import { Spill } from './Spill.ts';
import { COM, DRY, HAIR_LOCKS, HAIR_POINTS, createSammyPose, type SammyPose } from './SammyArt.ts';

/**
 * Turns what the bike is doing into body language. Nothing here is keyframed: hips, back, head, bag and
 * hair are springs with somewhere to be, so every bump and every landing moves Sammy differently.
 */
/** Pixels from one joint of a lock to the next. */
const LOCKS = [1.5, 1.9, 1.7] as const;
/** How much of the shaking after a knock stays with him while he is dizzy: on the road, where one has to see it in the front wheel, and in the air. */
const DIZZY = { road: 0.85, air: 0.4 } as const;
const JOINTS = HAIR_LOCKS * HAIR_POINTS;
/** Hips in the saddle; as low as they get, right above the back wheel; and seconds he pushes at most. */
const SEAT = 23;
const LOWEST = 17.6;
const PUSH = 0.7;
/** Pixels per second at which his hips go down at most. */
const FALL = 170;
/** What a press on the road does at once: hips and chest go down with it, and the bicycle sinks into its tyres. Pixels and radians per second. */
const PRESS = { hips: -165, chest: 5, rear: 62, front: 74 } as const;
/** Seconds after a perfect landing in which the road gives him back what it has taken, and for which he sits deep after one that was only just alright. */
const SPRINGS = 0.09;
const SACK = 0.5;
/** Flights shorter than this say nothing. */
const FLOWN = 0.5;
/** What a landing does to the bicycle under him: pixels it goes down at most, and m/s into the road that count as nothing and as everything. */
const DIP = 4.6;
const SOFT = 2.7;
const BRUTAL = 15.5;
/** Seconds a foot is off its pedal when the road shakes it loose, and between two such moments, at least and at most. */
const SLIP = 0.46;
const FIRM = [0.9, 2.4] as const;
/** In the lake: pixels between the middle of the bicycle and him, and from his own middle up to the water. */
const BESIDE = 17;
const CHIN = 4;
/** The far shore stands so many pixels higher in the picture than the water around him. */
const SHORE = 4;

/** Pulled in as small as he gets: hips right above the back wheel, back round, chin behind the bars, bag up on his back. */
const BALL = { hipX: -6.5, hipY: 16.2, lean: 1, stretch: -1.6, look: -0.1, duck: 0, slide: 2 };
/** Pixels from the middle of the turn to his hair, and somewhat more, because one has to see it. */
const SWING = 24;
/** … and as he opens up again: off the saddle, on long arms and legs. */
const OPEN = { hipX: -5.6, hipY: 28, lean: 0.5, stretch: 2.2 };

/** How he shows that he is proud: a wave, a fist in the air, a fist that goes up again and again, a hand that draws the turn once more, or look, no hands. */
export type Pride = 'wave' | 'fist' | 'pump' | 'lasso' | 'hands';

export class SammyAnimator {
  readonly pose = createSammyPose();
  private readonly hipX = new Spring(-5.6, 170, 19);
  private readonly hipY = new Spring(22.4, 230, 17);
  private readonly lean = new Spring(0.6, 150, 18);
  private readonly look = new Spring(0, 120, 16);
  private readonly stretch = new Spring(0, 260, 16);
  /** Seconds for which he is still at full length after pushing off with a hill. */
  private sprung = 0;
  private readonly bag = new Spring(0, 90, 7);
  private readonly cheer = new Spring(0, 200, 20);
  /** Pixels a landing presses the frame down over the back wheel and over the front one, which springs back further. */
  private readonly dipRear = new Spring(0, 300, 21);
  private readonly dipFront = new Spring(0, 420, 15);
  /** 0..1 and a little more: how far a landing throws his chest down on the bars. */
  private readonly thrown = new Spring(0, 120, 15);
  readonly balance = new Balance({ hipX: this.hipX, hipY: this.hipY, lean: this.lean, look: this.look, stretch: this.stretch });
  private readonly spill = new Spill();
  private readonly sx = new Float32Array(JOINTS);
  private readonly sy = new Float32Array(JOINTS);
  private readonly px = new Float32Array(JOINTS);
  private readonly py = new Float32Array(JOINTS);
  private clock = 0;
  private blinkAt = 2;
  private cheerFor = 0;
  private pride: Pride = 'wave';
  private proudAt = 0;
  private lastVx = 0;
  private lastVy = 0;
  private lastHeave = 0;
  private rideHigh = 0;
  private crouched = 0;
  private folded = false;
  /** Seconds since the tyres touched the road. */
  private rolled = 0;
  /** 0..1: out of the saddle. */
  private up = 0;
  /** Seconds left of pushing the bicycle down into the hollow. */
  private push = 0;
  /** 0..1: how hard the last landing was. */
  private hard = 0;
  /** Metres between the tyres and the road, and how quickly that shrinks. */
  private room = 0;
  private sink = 0;
  /** 0..1: how high the road throws him this time. */
  private lift = 0;
  /** m/s² with which a hollow throws the bicycle up at him. */
  private load = 0;
  readonly pedals = new Pedals();
  private readonly jolt = new Jolt();
  readonly climb = new Climb();
  /** 0..1: how dangerously fast it is, as his body knows it. */
  private fast = 0;
  private airborne = false;
  /** 0..1: how much a landing still shakes the bars. */
  private rattle = 0;
  /** Seconds left of a foot looking for its pedal, seconds of shaking until the next time, and how often it has happened. */
  private slip = 0;
  private loose = 0;
  private chin = 0;
  private firm: number = FIRM[0];
  private slips = 0;
  private waited = 0;
  /** Seconds until he springs up from a perfect landing, and seconds left of getting over a dull one. */
  private springs = 0;
  private sack = 0;
  /** Seconds of grinning left. */
  private grin = 0;
  // Tumble.
  private rx = 0;
  private ry = 0;
  private rvx = 0;
  private rvy = 0;
  private ra = 0;
  private rva = 0;
  private wasDown = false;
  private hitRoad = false;
  /** 0..1: how far he is pulled in, how far he had been in the last picture, and how far his body is after the opened pose. */
  private ball = 0;
  private wasTucked = 0;
  private open = 0;
  /** 0..1: how much of a flight this is by now, and how far his legs have let go of the pedals. */
  private flight = 0;
  private free = 0;
  /** Steepness of the road where he comes down, read off the road the bike slides over. */
  private hill = 0;
  private roadX = 0;
  private roadY = 0;

  reset(): void {
    this.hipX.reset(-5.6);
    this.hipY.reset(22.4);
    this.lean.reset(0.6);
    this.look.reset(0);
    this.stretch.reset(0);
    this.sprung = 0;
    this.bag.reset(0);
    this.cheer.reset(0);
    this.dipRear.reset(0);
    this.dipFront.reset(0);
    this.thrown.reset(0);
    this.fast = this.rattle = this.slip = this.slips = this.loose = this.chin = 0;
    this.airborne = false;
    this.firm = FIRM[0];
    this.balance.reset();
    this.spill.reset();
    this.jolt.reset();
    this.climb.reset();
    this.pose.posed = this.pose.hop = this.pose.tuck = this.ball = this.wasTucked = this.open = 0;
    this.cheerFor = this.grin = this.flight = this.free = 0;
    this.springs = this.sack = 0;
    this.crouched = this.push = this.waited = this.hard = this.room = this.sink = 0;
    this.folded = false;
    this.pedals.reset();
    this.pose.stand = this.pose.glance = this.pose.duck = this.pose.long = this.lift = 0;
    this.wasDown = false;
    this.lastVx = this.lastVy = this.lastHeave = 0;
    for (let i = 0; i < JOINTS; i++) {
      this.sx[i] = this.px[i] = -1;
      this.sy[i] = this.py[i] = ((i % HAIR_POINTS) + 1) * 2.4;
    }
  }

  /** After a fall: back in the saddle. Out of a hole the bicycle comes flying up right behind him, and catches him in the air. */
  remount(out = false): void {
    if (this.spill.on > 0) return this.spill.mount();
    this.reset();
    if (out) this.spill.launch();
  }

  celebrate(seconds = 0.7, pride: Pride = 'wave'): void {
    this.cheerFor = Math.max(this.cheerFor, seconds);
    this.pride = pride;
    this.proudAt = this.clock;
    this.grin = Math.max(this.grin, seconds + 1);
  }

  /** He has pushed off with the hill: a quick stretch, from the pedals up to the helmet. */
  bound(strength: number): void {
    this.sprung = 0.2 + 0.12 * strength;
    this.hipY.velocity += 130 + 90 * strength;
    this.stretch.velocity += 34 + 26 * strength;
    this.lean.velocity -= 2.4 * strength;
    this.smile(0.5 + 0.4 * strength);
  }

  smile(seconds: number): void {
    this.grin = Math.max(this.grin, seconds);
  }

  /** After a hard landing: true in the picture in which the wheels are down for the second time. */
  downAgain(): boolean {
    return this.jolt.down;
  }

  /** `danger` is `Session.danger`. */
  update(bike: BicyclePhysics, ride: RidePose, dt: number, groundY: number, danger = 0, plunge?: Plunge): void {
    const p = this.pose;
    const { spill } = this;
    const lost = bike.mode === 'crash' && bike.tumble.kind !== null;
    if (lost && (spill.on === 0 || spill.climbing)) spill.start(p);
    this.clock += dt;
    const t = this.clock;
    const air = bike.mode === 'air' && bike.airborneAnnounced;
    const flipping = air && Math.abs(bike.angVel) > 3.2 && (bike.flipped !== 0 || Math.abs(bike.airTurn) > 0.7);

    const snap = clamp(wrapAngle(ride.angle - p.angle), -0.5, 0.5);
    p.angle = ride.angle;
    p.tuck = 0;
    // Faster than about fourteen metres per second at the tyre.
    p.whirl = Math.abs(ride.wheelSpin - p.wheelSpin) > 20 * dt;
    p.wheelSpin = ride.wheelSpin;
    p.rearDrop = clamp(ride.rearCompression * PPM, 0, 3.2);
    p.frontDrop = clamp(ride.frontCompression * PPM, 0, 3.2);
    this.fast = damp(this.fast, bike.mode === 'crash' ? 0 : danger, danger > this.fast ? 5 : 3, dt);
    const { fast } = this;
    // Down over the bars by about 160 km/h, and hanging on for dear life a little later.
    const tuck = clamp01(fast * 1.2);
    const live = smoothstep(0.88, 1, fast);
    if (bike.mode === 'ground' && this.rolled === 0 && this.airborne && dt > 0) {
      this.hit(bike.landing.impact, this.jolt.start(bike));
      this.judge(bike);
    }
    this.airborne = air;
    const dip = this.dipRear.step(0, dt);
    const nose = this.dipFront.step(0, dt);
    const chest = Math.max(0, this.thrown.step(0, dt));
    p.rearDrop = clamp(p.rearDrop + dip, 0, DIP);
    p.frontDrop = clamp(p.frontDrop + nose, -1.6, DIP);

    // What the road does to him since the last picture, across the bicycle and along it: his own weight does not change its mind as quickly as the wheels.
    const c = Math.cos(ride.angle);
    const s = Math.sin(ride.angle);
    const dvx = clamp(bike.vx - this.lastVx, -20, 20);
    const dvy = clamp(bike.vy - this.lastVy, -20, 20);
    const across = dvy * c - dvx * s;
    if (dt > 0 && (bike.mode === 'ground' ? this.rolled < 0.12 : air)) this.meet(across, dvx * c + dvy * s);
    // Landing askew, the bicycle snaps round to the road. He comes after it.
    if (dt > 0 && bike.mode === 'ground' && this.rolled < 0.12) this.lag(snap);
    this.rolled = bike.mode === 'ground' ? this.rolled + dt : 0;

    const { pedals, climb } = this;
    climb.update(bike, bike.tip === 0 && bike.speed > 0.6, dt);
    pedals.update(bike, dt, tuck > 0.25 || climb.resting, climb.toil, climb.strain);
    p.crank = pedals.angle;

    // Seconds until the tyres are on the road again.
    const room = ride.cy - groundY - 1.15;
    if (dt > 0) this.sink = damp(this.sink, clamp((this.room - room) / dt, -30, 40), 25, dt);
    this.room = room;
    const soon = air && this.sink > 1 ? smoothstep(0.24, 0.08, room / this.sink) : 0;

    const waiting = bike.mode === 'ground' && bike.speed < 0.6 && !bike.diving;
    const left = air ? (bike.vy + Math.sqrt(Math.max(0, bike.vy * bike.vy + 2 * PHYSICS.gravity * (room - 0.05)))) / PHYSICS.gravity : 0;
    this.flight = damp(this.flight, air && !flipping ? smoothstep(0.1, 0.5, bike.airTime) : 0, 9, dt);
    this.free = damp(this.free, air && !flipping && !bike.diving && bike.airTime > 0.33 && left > 0.33 && room > 2 ? 1 : 0, left > 0.33 ? 7 : 11, dt);
    this.waited = waiting ? this.waited + dt : 0;

    // Rolling: light on the saddle where it is flat, off it and behind it where it goes down.
    const steep = clamp(bike.slopeAngle, -0.7, 0.7);
    this.up = damp(this.up, smoothstep(0.06, 0.3, Math.abs(steep)), Math.abs(steep) > 0.15 ? 9 : 1.6, dt);
    const off = this.up;
    let hx = -5.4 + (steep > 0 ? -1.8 : 5.5) * steep;
    let hy = SEAT + 2.4 * off;
    let ln = 0.66 + 0.24 * off;
    let nod = 0;
    let tall = 0;
    let glance = false;
    // How hard the road throws him up: a small hop he swallows with soft knees, for a long flight he grows out of the lip as long as he is.
    if (!air || bike.airTime < 0.03) this.lift = smoothstep(5, 13, bike.vy);
    // Off a gentle lip it takes a moment to see how far down the road is.
    else if (bike.airTime < 0.25) this.lift = Math.max(this.lift, smoothstep(0.47, 0.66, bike.airTime + left));
    // It begins where the road starts to fall away from under him.
    let long = flipping || bike.diving ? 0 : this.lift * (air ? smoothstep(0.42, 0.22, bike.airTime) : dt > 0 ? smoothstep(6, 26, -across / dt) : 0);
    if (bike.diving) {
      this.crouched += dt;
      this.push = 0;
    } else {
      if (this.crouched > 0.12 && bike.mode === 'ground') this.push = PUSH;
      this.crouched = 0;
      this.push = air || steep < -0.2 ? 0 : Math.max(0, this.push - dt);
    }
    this.pullIn(bike, dt);
    if (flipping) {
      hx = -6.9;
      hy = 19.5;
      ln = 0.98;
    } else if (bike.diving) {
      // Folded down behind the saddle, chest over the bars.
      hx = -8.6 - 2 * steep * (air ? 0 : 1);
      hy = air ? 19.4 : 19.8 - 2.2 * bike.burden;
      ln = 1.24;
      // Before the road comes, his legs reach for it.
      hy += (26 - hy) * soon;
      ln += (0.95 - ln) * soon;
    } else if (air) {
      // He grows out of the launch, hangs weightless over the saddle at the top, and makes his legs long for the road again.
      const up = clamp(bike.vy / 9, -1, 1);
      const { flight, free } = this;
      if (up > 0) {
        hx = -5.4 - 1.6 * up * flight;
        hy = 26 + 1.6 * flight;
        ln = 0.42 - 0.2 * up * flight;
      } else {
        hx = -5.4 + 3.2 * up * flight;
        hy = 26 + 0.4 * flight;
        ln = 0.5 - 0.34 * up * flight;
      }
      hx += (-9.6 - hx) * free;
      hy += (28 - hy) * free;
      ln += (1.18 - ln) * free;
      nod = 0.16 * up;
      tall = 1.2 + 1.3 * Math.max(up, 0);
      const reach = soon * (1 - free);
      hy += (27.4 - hy) * reach;
      ln += (0.78 - ln) * reach;
    } else if (this.push > 0) {
      // Everything he has goes down into the pedals, and he grows over the lip.
      const grown = smoothstep(0.05, 0.4, PUSH - this.push);
      long = Math.max(long, grown * this.lift);
      hx = -5.5;
      hy = lerp(23.4, 27, grown);
      ln = lerp(0.95, 0.6, grown) + 0.2 * Math.max(steep, 0);
      tall = 1.6 * grown;
    } else if (waiting) {
      // Off the saddle, astride the frame, one foot down.
      hx = -2.2;
      hy = 18.6;
      ln = 0.26;
      // Now and then he looks over at us, or up at the city.
      const w = this.waited % 7;
      glance = w > 2 && w < 3.5;
      if (w > 5 && w < 6.2) nod = 0.3;
    }
    // The bicycle pushed away beneath him: hips high, chest open, arms and legs long.
    hx += (-5.6 - hx) * long;
    hy += (30 - hy) * long;
    ln += (0.5 - ln) * long;
    tall += (2.5 - tall) * long;
    p.long = damp(p.long, long, long > p.long ? 22 : 9, dt);
    // Too fast for sitting up, and on the way uphill as well: elbows in, back flat, chin over the bars, still.
    if (tuck > 0 && !flipping && !waiting) {
      if (air) {
        // The lip still throws him up long; then he makes himself small behind the bars, or as flat as a board once his legs fly.
        const low = tuck * (1 - soon) * (1 - 0.75 * long);
        hx += (lerp(-8.6, -9.8, this.free) - hx) * low;
        hy += (lerp(24, 26.4, this.free) - hy) * low;
        ln += Math.max(0, 1.38 - ln) * low;
        tall += (0.6 - tall) * low;
      } else if (bike.diving) {
        hy -= 0.6 * tuck;
        ln += 0.16 * tuck;
      } else {
        const low = tuck * (this.push > 0 ? 0.8 : 1);
        hx += (-9.4 - 2 * Math.max(steep, 0) - hx) * low;
        hy += (22.6 - hy) * low;
        ln += (1.48 - 0.4 * Math.max(steep, 0) - ln) * low;
        tall += (0.8 - tall) * low;
      }
    }
    // Pedalling, out of the saddle whenever it is work: his hips come forward over each push and are highest when that leg is long. His shoulders answer it, his head does not.
    const { drive } = pedals;
    const work = bike.boosting ? 1 : bike.spurt || bike.speed < 6 ? 0.9 : smoothstep(0.02, 0.16, steep);
    const turn = 2 * pedals.angle;
    const beat = drive * (0.35 + 0.65 * work);
    if (drive > 0.01 && !air && !bike.diving && this.push <= 0) {
      // The steeper it gets, the further he stands back from the bars: only on long arms does one see his arms at all.
      const climb = Math.max(steep, 0);
      hx += (lerp(-5.2, -4.1 + (steep > 0 ? -4.4 : 3.5) * steep, work) + Math.sin(turn - 0.5) * lerp(0.25, 0.9, work) - hx) * drive;
      hy += (lerp(SEAT, 24.2 + 2.4 * climb, work) + Math.cos(turn - 0.35) * lerp(0.15, 0.9, work) - hy) * drive;
      ln += (lerp(0.68, 0.74 + 0.2 * climb, work) + (bike.boosting ? 0.2 : 0) - Math.sin(turn - 1) * 0.05 * work - ln) * drive;
      tall += (1.8 * climb - Math.cos(turn - 0.35) * 0.7) * work * drive;
    }
    // Behind the ball he is as long as he can be already, so that one sees it at once when he lets go.
    if (this.open > 0) {
      const { open } = this;
      hx += (OPEN.hipX - hx) * open;
      hy += (OPEN.hipY - hy) * open;
      ln += (OPEN.lean - ln) * open;
      tall += (OPEN.stretch - tall) * open;
    }
    const aim = { hx, hy, ln, tall };
    climb.aim(aim, pedals.angle, steep);
    ({ hx, hy, ln, tall } = aim);
    // Rolling, he is never quite still either: small corrections, one elbow, then the other one.
    const idle = waiting || air ? 0 : (1 - drive) * 0.4 * (1 - 0.7 * tuck) * (Math.sin(t * 3.1) * 0.6 + Math.sin(t * 7.3 + 1) * 0.4);
    p.rock = -Math.cos(pedals.angle - 0.3) * beat + idle;
    // The bicycle gives a little under each push.
    p.rearDrop += drive * work * (0.5 + 0.5 * Math.sin(turn - 0.6)) * 0.9;
    // Breathing: the chest and head rise while the seat stays put.
    if (!air && !bike.diving) tall += Math.sin(t * 2.6) * 0.6 * (1 - drive) * (1 - tuck);
    // Speed folds Sammy over the bars.
    if (!air && !bike.diving && this.push <= 0) ln += 0.14 * clamp01((bike.speed - 14) / 16) * (1 - tuck);
    // The first pixel moves in the very next picture; the springs only finish what the thumb began.
    if (dt > 0 && bike.mode !== 'crash' && bike.diving !== this.folded) {
      this.hipY.velocity += !bike.diving ? 70 : air ? -90 : PRESS.hips;
      if (bike.diving && bike.mode === 'ground') {
        this.lean.velocity += PRESS.chest;
        this.dipRear.velocity += PRESS.rear;
        this.dipFront.velocity += PRESS.front;
      }
    }
    this.folded = bike.diving;
    // Only just: his legs give way at once, and it takes him a moment to get up from there.
    if (this.sack > 0) {
      const k = smoothstep(0, SACK, (this.sack -= dt));
      hy += (17 - hy) * k;
      ln += Math.max(0, 1.3 - ln) * k;
      tall -= 1.6 * k;
    }
    if (this.springs > 0 && (this.springs -= dt) <= 0) {
      this.hipY.velocity += bike.diving ? 40 : 120;
      this.stretch.velocity += 26;
      this.lean.velocity -= bike.diving ? 1 : 3.4;
    }
    // On one wheel he is somewhere else altogether.
    const { balance } = this;
    balance.update(bike, ride.angle, dt);
    if (balance.pull > 0) {
      hx += (balance.hipX - hx) * balance.pull;
      hy += (balance.hipY - hy) * balance.pull;
      ln += (balance.lean - ln) * balance.pull;
      nod *= 1 - balance.pull;
    }
    hy -= balance.sink;
    ln += balance.sink * 0.05;
    p.stand = damp(p.stand, waiting && !bike.pedalling ? 1 : 0, waiting ? 9 : 16, dt);
    p.glance = glance ? 1 : 0;

    // A hollow is there to be pushed into: longest where it is deepest, so that his head cuts the corner that the wheels go round.
    this.load = damp(this.load, bike.mode === 'ground' && dt > 0 ? clamp(across / dt, 0, 130) : 0, 22, dt);
    hy += this.load * (bike.diving ? 0.012 : this.push > 0 ? 0.025 : 0.04) * (1 - 0.85 * tuck);
    p.hipX = this.hipX.step(hx, dt);
    // Whoever has pushed off with the hill is longer than he ever is otherwise, for the blink of an eye.
    const sprung = smoothstep(0, 0.1, this.sprung);
    this.sprung = Math.max(0, this.sprung - dt);
    hy += 5 * sprung;
    tall += 4 * sprung;
    const top = 28 + 4 * balance.on + 2 * p.long + 3 * sprung;
    // A hard landing takes longer.
    this.hipY.stiffness = lerp(150, 95, this.hard);
    this.hipY.damping = lerp(14, 12.5, this.hard);
    this.hard = damp(this.hard, 0, 3, dt);
    // However hard it comes, one has to see him go down.
    this.hipY.velocity = Math.max(this.hipY.velocity, -FALL);
    p.hipY = this.hipY.step(clamp(hy, 16, top), dt);
    // Below that there is the back wheel.
    const low = balance.pull > 0 ? 16 : LOWEST;
    if (p.hipY < low + 2) p.hipY = low + 2 * Math.exp((p.hipY - low - 2) / 2);
    p.hipY = Math.min(p.hipY, top);
    // What his legs cannot swallow goes on into arms and back, a moment later.
    const deep = clamp(hy - p.hipY, -2, 7) * (air ? 0 : 1);
    p.lean = this.lean.step(ln + deep * 0.05, dt);
    // Arms give way, chest and chin go down on the bars.
    if (balance.pull <= 0) p.lean += Math.max(0, 1.62 - p.lean) * clamp01(chest);
    if (this.cheerFor > 0) tall += 0.6 + Math.sin(t * 16) * 0.6;
    p.stretch = clamp(this.stretch.step(tall - clamp(deep * 0.35, -0.6, 2.2), dt), -2.4 - chest, 2.6 + 2.4 * sprung);
    p.look = this.look.step(clamp(nod - bike.angVel * 0.03, -0.5, 0.5), dt);

    // Chin down behind the bars, but not while legs and arms are long.
    this.chin = damp(this.chin, flipping || balance.pull > 0 || bike.mode === 'crash' ? 0 : tuck * (air ? 0.9 * (1 - long) * (1 - 0.6 * soon) : 1), 9, dt);
    p.duck = this.chin + (balance.pull > 0 ? 0 : 0.7 * clamp01(chest));

    // Bag: lags behind every change of speed.
    const ax = dt > 0 ? clamp((bike.vx - this.lastVx) / dt, -60, 60) : 0;
    // They feel what his body does as well as what the road does.
    const heave = (this.hipY.velocity - this.lastHeave) / PPM;
    this.lastHeave = this.hipY.velocity;
    const ay = dt > 0 ? clamp((bike.vy - this.lastVy + heave) / dt, -90, 90) : 0;
    this.lastVx = bike.vx;
    this.lastVy = bike.vy;
    this.bag.velocity += (ax * 0.02 - ay * 0.05) * dt * 60 * 0.12;
    p.bagSwing = clamp(this.bag.step(Math.sin(t * 5) * 0.03, dt), -0.55, 0.55);

    this.cheerFor = Math.max(0, this.cheerFor - dt);
    // Nobody lets go of the bars at that speed.
    // With the button down he stays low, and only the arm goes up.
    p.cheer = clamp01(this.cheer.step(this.cheerFor > 0 && !(air && bike.diving) && !flipping && tuck < 0.88 ? 1 : 0, dt));
    this.grin = Math.max(0, this.grin - dt);
    // Below the edge of the road it dawns on him.
    const falling = air && ride.cy < groundY;
    p.mood = bike.mode === 'crash' || falling || bike.wobbleTime > 0 || bike.dizzy || balance.fear > 0.4 || this.slip > 0.12 ? 2 : balance.fun === 2 || (this.cheerFor > 0 && tuck >= 0.88) ? 3 : balance.fun === 1 || balance.proud > 0 || this.grin > 0 || tuck > 0.3 || flipping || (air && bike.airTime > 0.7) ? 1 : 0;
    p.focus = damp(p.focus, this.sack > 0.1 || (bike.diving && this.grin <= 0 && tuck <= 0.3) || balance.strain > 0 || balance.fear > 0.05 ? 1 : 0, balance.strain > 0 ? 40 : 16, dt);
    this.blinkAt -= dt;
    // Who would close his eyes now?
    p.blink = this.blinkAt < 0.12 && tuck < 0.3 && this.ball === 0;
    if (this.blinkAt < 0) this.blinkAt = 1.6 + ((Math.sin(t * 91.7) + 1) / 2) * 3.4;

    // After a rough landing the whole bicycle shakes, as hard as it can from the first moment on. Shaken through, it never comes quite to rest.
    const { jolt } = this;
    const shake = Math.max(Math.min(1, bike.wobbleTime * 2), bike.dizzy ? (bike.mode === 'ground' ? DIZZY.road : DIZZY.air) : 0) * (1 - 0.8 * jolt.quiet);
    if (shake > 0) {
      // Off the road the whole bicycle, on it only the bars: there both tyres stay where they are.
      if (bike.mode === 'ground') this.rattle = Math.max(this.rattle, shake);
      else p.angle += Math.sin(t * 34) * 0.12 * shake;
      p.lean += Math.sin(t * 27) * 0.16 * shake;
    }
    p.dizzy = bike.dizzy;
    p.round = (t * 5) % TAU;
    balance.finish(p, ride.angle, p.crank, dt);
    if (p.cheer > 0.01 && this.pride !== 'wave' && balance.side === 0) this.boast(p);
    this.storm(p, bike, live, dt);
    if (this.free > 0.02 && balance.side === 0) this.fly(p);
    if (balance.side === 0 && balance.pull <= 0) climb.show(p);
    else p.roll = p.toil = 0;
    jolt.update(bike, bike.mode !== 'crash' && bike.leaning === 0 && balance.side === 0, dt);
    jolt.show(p);
    if (this.ball > 0) this.curl(p, bike);
    this.hair(bike, ax + climb.toss(pedals.angle), ay, dt);
    if (lost) spill.fall(p, bike, ride, dt);
    else {
      p.posed = 0;
      this.tumble(bike, ride, dt, groundY);
      if (spill.on > 0) spill.climb(p, ride, dt);
      if (plunge?.hole) {
        // Whoever has just hit the stones needs a moment until he can open his eyes. Then he blinks once, and up he goes.
        const { gone, deep } = plunge;
        p.water = Math.min(DRY - 1, (ride.cy - plunge.floor) * PPM);
        p.stones = deep === 'pit';
        // Rings run away from where he went under.
        p.ring = !p.stones && gone > 0 ? 5 + gone * 90 : 0;
        p.eyes = p.stones ? smoothstep(0.06, 0.1, gone) * (1 - smoothstep(0, 0.03, 0.045 - Math.abs(gone - 0.19))) : 0;
      }
    }
    this.rideHigh = damp(this.rideHigh, air ? 1 : 0, 6, dt);
  }

  /** What his hands do up there. The near one goes up behind his helmet and the far one in front of it: one always sees how he grins. */
  private boast(p: SammyPose): void {
    const { pride, clock } = this;
    const k = p.cheer;
    const t = clock - this.proudAt;
    p.mood = 3;
    p.both = Math.max(p.both, k);
    p.bothX = -10;
    p.bothY = 15;
    if (pride === 'hands') {
      const swing = Math.sin(t * 11) * 1.6;
      p.bothX += swing;
      p.wave = Math.max(p.wave, k);
      p.waveX = 11.5 + swing;
      p.waveY = 15;
      return;
    }
    p.cheer = 0;
    if (pride === 'pump') p.bothY = 9.5 + 6.5 * Math.cos(t * 17);
    else if (pride === 'lasso') {
      p.bothX = -8 + 6 * Math.cos(t * 16);
      p.bothY = 14 + 4 * Math.sin(t * 16);
    }
  }

  /** In as the ride says; out quicker than that, because it is the answer to a thumb. */
  private pullIn(bike: BicyclePhysics, dt: number): void {
    const { tuck } = bike;
    const lets = tuck < this.wasTucked || bike.mode !== 'air';
    this.wasTucked = tuck;
    this.ball = damp(this.ball, lets ? 0 : tuck, lets ? 20 : 26, dt);
    if (tuck === 0 && this.ball < 0.01) this.ball = 0;
    this.open = damp(this.open, this.ball > 0 && (lets || this.ball > 0.7) && bike.mode === 'air' ? 1 : 0, lets ? 24 : 9, dt);
    if (this.ball === 0 && this.open < 0.01) this.open = 0;
  }

  /** Whoever wants to turn quicker makes himself small. */
  private curl(p: SammyPose, bike: BicyclePhysics): void {
    const k = this.ball;
    const rest = 1 - k;
    p.tuck = k;
    p.hipX += (BALL.hipX - p.hipX) * k;
    p.hipY += (BALL.hipY - p.hipY) * k;
    p.lean += (BALL.lean - p.lean) * k;
    p.stretch += (BALL.stretch - p.stretch) * k;
    p.look += (BALL.look - p.look) * k;
    p.duck += (BALL.duck - p.duck) * k;
    p.long *= rest;
    p.kick *= rest;
    p.kickFar *= rest;
    // The bag comes round a moment after him.
    p.bagSlide += (BALL.slide - p.bagSlide) * k;
    p.bagSwing += (0.03 * bike.angVel - p.bagSwing) * k;
  }

  /** The bicycle has changed its mind by so many metres per second, and his weight has not: legs and arms make up for it. */
  private meet(across: number, along: number): void {
    this.hipY.velocity -= Math.min(across, 14) * PPM;
    this.hipX.velocity -= along * PPM * 0.6;
    this.look.velocity -= clamp(across, -4, 6) * 0.25;
    if (across > 4) this.hard = Math.max(this.hard, clamp01((across - 4) / 7));
  }

  /** So many radians of the bicycle's turn he does not follow at first. */
  private lag(snap: number): void {
    const { hipX, hipY, lean } = this;
    const x = hipX.value;
    hipX.value += snap * (hipY.value - COM) * 0.5;
    hipY.value -= snap * x * 0.3;
    lean.value += snap * 0.35;
  }

  /** Down goes the bicycle under him, and he goes further down on it. What the road does not take in speed any more has to go somewhere. */
  private hit(impact: number, hard: number): void {
    const force = Math.max(clamp01((impact - SOFT) / (BRUTAL - SOFT)) * (0.6 + 0.4 * clamp01(this.fast * 1.7)), hard > 0 ? 0.8 + 0.2 * hard : 0);
    this.dipRear.velocity += force * 130;
    this.dipFront.velocity += force * 175;
    this.stretch.velocity -= force * 46 * this.fast;
    this.thrown.velocity += force * 24;
    this.rattle = Math.max(this.rattle, force * smoothstep(0, 0.5, this.fast));
  }

  /** Three landings that one can tell apart by looking at him: light, plain, and like a sack. A poor one has its own way (`Jolt`). */
  private judge(bike: BicyclePhysics): void {
    const { quality, airtime } = bike.landing;
    this.springs = quality === 'perfect' && airtime > FLOWN ? SPRINGS : 0;
    this.sack = quality === 'ok' ? SACK : 0;
    if (quality !== 'ok') return;
    this.grin = 0;
    this.hipY.velocity -= 70;
    this.dipRear.velocity += 60;
    this.dipFront.velocity += 80;
    this.thrown.velocity += 9;
  }

  /** What the wind and the road do to somebody who is much too fast. */
  private storm(p: SammyPose, bike: BicyclePhysics, live: number, dt: number): void {
    const t = this.clock;
    const { fast } = this;
    const road = bike.mode === 'ground' && this.balance.side === 0;
    p.bagSlide -= 1.6 * this.chin;
    p.gust = bike.mode === 'crash' ? 0 : fast;
    p.flap = (t * (17 + 16 * fast)) % TAU;
    p.bagSwing += fast * (0.1 + 0.13 * Math.sin(t * (15 + 12 * fast)));
    // It comes and goes, so that one never knows.
    const swell = 0.35 + 0.65 * smoothstep(-0.2, 0.9, Math.sin(t * 2.3) + 0.5 * Math.sin(t * 1.1 + 2));
    this.rattle = damp(this.rattle, 0, 3.2, dt);
    p.shimmy = road ? Math.max(live * swell, this.rattle) * Math.sin(t * 52) : 0;
    // Shaken off its pedal, a foot finds it again.
    if (bike.mode === 'crash' || this.balance.side !== 0) this.slip = 0;
    else if (this.slip > 0) this.slip = Math.max(0, this.slip - dt);
    else if (road && this.rolled > 0.15 && !bike.diving) {
      this.firm -= dt * live;
      if (this.firm < 0) {
        this.slip = SLIP;
        this.slips++;
        this.firm = lerp(FIRM[0], FIRM[1], (this.slips * 0.618) % 1);
      }
    }
    this.loose = damp(this.loose, this.slip > 0.16 ? 1 : 0, this.slip > 0.16 ? 20 : 15, dt);
    if (this.loose < 0.01 || p.kick > this.loose) return;
    p.kick = this.loose;
    p.kickX = -6.5 + Math.sin(t * 23) * 1.2;
    p.kickY = -11.5 + Math.cos(t * 19) * 1.4;
  }

  /** At the top of a long flight his legs trail behind him, and the bag floats up on its strap. */
  private fly(p: SammyPose): void {
    const k = this.free;
    const swim = Math.sin(this.clock * 4.5);
    // A leg that is still up from one wheel, or off its pedal, comes along from where it is.
    const near = k / (k + p.kick);
    const far = k / (k + p.kickFar);
    p.kickX = lerp(p.kickX, -16, near);
    p.kickY = lerp(p.kickY, -2 + swim * 1.4, near);
    p.kickFarX = lerp(p.kickFarX, -15.4, far);
    p.kickFarY = lerp(p.kickFarY, 1.5 - swim * 1.4, far);
    p.kick = Math.max(p.kick, k);
    p.kickFar = Math.max(p.kickFar, k);
    // In a great wind it stays down, out of the way of his hair.
    p.bagSlide += 2.6 * k * (1 - 0.8 * this.fast);
    p.bagSwing += 0.3 * k;
  }

  /** Three short chains that hang from under the helmet, fly in the wind of the ride and bounce with every landing. */
  private hair(bike: BicyclePhysics, ax: number, ay: number, dt: number): void {
    const n = 2;
    const h = Math.min(dt, 1 / 30) / n;
    if (h <= 0) return;
    // There is always a little wind between the buildings.
    const breeze = 1.6 + Math.sin(this.clock * 1.3) * 1.4;
    let wx = -Math.max(bike.vx, bike.mode === 'crash' ? 0 : breeze) * PPM;
    let wy = bike.vy * PPM;
    // As small as that he turns so quickly that his hair feels nothing but the swing: away from the middle, and never into his face.
    if (this.ball > 0) {
      const a = this.pose.angle;
      const back = -Math.abs(bike.angVel) * SWING * (bike.angVel > 0 ? 0.5 : 1);
      const out = Math.abs(bike.angVel) * SWING * 0.7;
      const k = 0.75 * this.ball;
      wx += (back * Math.cos(a) - out * Math.sin(a) - wx) * k;
      wy += (-back * Math.sin(a) - out * Math.cos(a) - wy) * k;
    }
    const wind = span(wx, wy) || 1;
    // Nothing weighs anything while he falls.
    const weight = bike.mode === 'air' ? 60 : 520;
    // Such a wind pulls every curl out of it, and it beats like a rope.
    const { fast } = this;
    const long = 1 + 0.55 * fast;
    const lash = 2.2 + 3.2 * fast;
    const { sx, sy, px, py } = this;
    for (let s = 0; s < n; s++) {
      for (let k = 0; k < HAIR_LOCKS; k++) {
        const first = k * HAIR_POINTS;
        for (let i = 0; i < HAIR_POINTS; i++) {
          const j = first + i;
          const flap = Math.sin(this.clock * (13 + bike.speed * 0.5) - i * 0.9 + k * 1.7) * (0.3 + 0.35 * i) * Math.min(wind, 400) * lash;
          // The ends turn outwards by themselves.
          const fx = wx * 3.4 - (wy / wind) * flap - ax * 5 - i * 120 * (1 - fast);
          const fy = wy * 2.6 + (wx / wind) * flap + ay * 5 + weight * (1 - 0.8 * fast);
          const nx = sx[j]! + (sx[j]! - px[j]!) * 0.86 + fx * h * h;
          const ny = sy[j]! + (sy[j]! - py[j]!) * 0.86 + fy * h * h;
          px[j] = sx[j]!;
          py[j] = sy[j]!;
          sx[j] = nx;
          sy[j] = ny;
        }
        for (let pass = 0; pass < 3; pass++) {
          let x = 0;
          let y = 0;
          for (let i = 0; i < HAIR_POINTS; i++) {
            const j = first + i;
            const dx = sx[j]! - x;
            const dy = sy[j]! - y;
            const f = 1 - (LOCKS[k]! * long) / (span(dx, dy) || 1e-3);
            sx[j]! -= dx * f;
            sy[j]! -= dy * f;
            x = sx[j]!;
            y = sy[j]!;
          }
        }
      }
    }
    for (let j = 0; j < JOINTS; j++) {
      this.pose.hair[j * 2] = sx[j]!;
      this.pose.hair[j * 2 + 1] = sy[j]!;
    }
  }

  /** Sammy and the bike part ways, bounce, and end up sitting next to each other looking surprised. */
  /** Into the lake he goes, and up he comes again beside his bicycle, helmet first. */
  private swim(bike: BicyclePhysics, ride: RidePose, dt: number): void {
    const p = this.pose;
    const t = bike.crashTime;
    const up = smoothstep(0.26, 0.5, t);
    p.water = (ride.cy - bike.lake) * PPM + SHORE;
    this.rx = damp(this.rx, BESIDE, 7, dt);
    this.ra = damp(this.ra, 0, 9, dt);
    p.apart = p.sit = 1;
    p.riderX = this.rx;
    p.riderY = p.water + CHIN + 26 * (1 - up) + Math.sin(t * 8) * 1.2 * up;
    p.riderAngle = this.ra;
    p.loose = 1;
    p.ring = t > 0.34 ? 7 + (t - 0.34) * 30 : 0;
  }

  private tumble(bike: BicyclePhysics, ride: RidePose, dt: number, groundY: number): void {
    const p = this.pose;
    if (bike.mode !== 'crash') {
      this.wasDown = false;
      p.apart = p.sit = p.ring = 0;
      p.water = DRY;
      p.loose = damp(p.loose, 0, 14, dt);
      return;
    }
    if (!this.wasDown) {
      this.wasDown = true;
      this.rx = 2;
      this.ry = -3;
      this.rvx = clamp(bike.speed * 1.6, 14, 46);
      this.rvy = -95 - Math.min(40, bike.speed * 1.5);
      this.ra = ride.angle;
      this.rva = -7.5;
      p.sit = 0;
      this.hitRoad = false;
      this.hill = clamp(Math.tan(bike.slopeAngle), -1, 1);
      this.roadX = ride.cx;
      this.roadY = groundY;
    }
    if (bike.lake > -Infinity) return this.swim(bike, ride, dt);
    // Pixels, y down, relative to the bike's centre. In a hole both of them fall, side by side, and there is nothing to sit down on.
    const deep = ride.cy < groundY;
    if (deep) {
      this.rx = damp(this.rx, 0, 5, dt);
      this.rvx = damp(this.rvx, 0, 6, dt);
      this.rvy = damp(this.rvy, 0, 6, dt);
    } else this.rvy += 330 * dt;
    this.rx += this.rvx * dt;
    this.ry += this.rvy * dt;
    this.ra += this.rva * dt;
    const along = ride.cx - this.roadX;
    if (Math.abs(along) > 0.02) this.hill = damp(this.hill, clamp((groundY - this.roadY) / along, -1, 1), 9, dt);
    this.roadX = ride.cx;
    this.roadY = groundY;
    const floor = (ride.cy - groundY) * PPM - 11 - this.hill * this.rx;
    if (!deep && this.ry > floor && this.rvy > 0) {
      this.ry = floor;
      this.hitRoad = true;
      this.rvy *= -0.42;
      this.rvx *= 0.5;
      this.rva *= 0.45;
      if (Math.abs(this.rvy) < 26) {
        this.rvy = 0;
        this.rva = 0;
      }
    }
    // From the first bounce on he is on his way to sitting up.
    if (this.hitRoad) {
      this.ra = damp(this.ra, Math.round(this.ra / (Math.PI * 2)) * Math.PI * 2 + Math.atan(this.hill), 7, dt);
      p.sit = damp(p.sit, 1, 8, dt);
    }
    this.rx = Math.min(this.rx, 32);
    p.apart = 1;
    p.riderX = this.rx;
    p.riderY = this.ry;
    p.riderAngle = this.ra;
    p.loose = 1;
  }
}

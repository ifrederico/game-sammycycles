import { TAU, clamp, clamp01, lerp, smoothstep, wrapAngle } from '../utils/Math.ts';
import { BIKE } from './PhysicsConfig.ts';
import type { Curve, Platform, RideWorld } from './TerrainPhysics.ts';

/** Off the back wheel onto his bottom, or over the handlebars. */
export type Spill = 'back' | 'over';

/** m/s², harder than on the ride: a fall that takes its time looks like floating. */
const GRAVITY = 27;
/** Metres from the road to the middle of Sammy when he sits on it. */
const SITTING = 0.917;
/** How sharply both of them brake: distance = speed × seconds / BRAKE. In front of a hole it may be up to HARDEST. */
const BRAKE = 2.2;
const HARDEST = 5;
/** Metres to look ahead for a hole: the longest slide there is, and the bicycle in front of him. */
const REACH = 42;
/** Share of the speed at which the road curves away that throws him up from a crest. All of it, and he would fly over the next house. */
const LIFT = 0.4;
/** Metres above the road that this may take Sammy and the bicycle to. They are to go far, not high. */
const CEILING = 1.6;
const LOWER = 0.9;
/** Radians a bicycle leans when it stands on its saddle and its handlebars. */
const HEADSTAND = 0.2;
/** Metres down from the end of a ramp or a scaffold that he may still go over it. Two more when he is fast, but not off a roof. */
const LEDGE = 2.5;
/** What a bicycle can touch the road with, from its middle in metres: x, y and how thick it is there. */
const CORNERS: readonly (readonly [number, number, number])[] = [
  [-BIKE.axleX, BIKE.axleY - BIKE.comHeight, BIKE.axleY], [BIKE.axleX, BIKE.axleY - BIKE.comHeight, BIKE.axleY], [-0.6, 0.53, 0.13], [0.85, 0.82, 0.12],
];

/** How high the middle of the bicycle is when it touches a level road at this angle. */
export const roomFor = (tilt: number): number => {
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  let low = 0;
  for (const [x, y, r] of CORNERS) low = Math.max(low, r - x * s - y * c);
  return low;
};

/** Something that falls, jumps up again a few times and then stays down. Heights are above the road, wherever that is by then. */
class Bouncer {
  h = 0;
  v = 0;
  /** What is under it, and how steep that is. */
  floor = 0;
  slope = 0;
  private ledge = false;
  private grade = 0;
  /** Share of a blow that throws it up again, and what is left of that the next time. */
  private back = 0;
  private tired = 0.5;
  /** The fastest it may still leave the road, to be down again in time. */
  private most = Infinity;

  set(h: number, v: number, back: number, tired = 0.5): void {
    this.h = h;
    this.v = v;
    this.back = back;
    this.tired = tired;
    this.most = Infinity;
    this.ledge = false;
  }

  /** Over a crest it leaves the road again, and in a dip it is down sooner. Never for longer than `left` seconds, or higher than `ceiling`. */
  roll(before: number, pace: number, left: number, ceiling: number): void {
    const lift = (before - this.grade) * pace * LIFT;
    this.most = Math.max(0, left) * GRAVITY * 0.4;
    const cap = Math.min(this.most, Math.sqrt(2 * GRAVITY * Math.max(0, ceiling - this.h)));
    if (this.h > 0 || lift > 0.4) this.v = Math.min(this.v + lift, Math.max(this.v, cap));
  }

  /** How much the road rises per metre. */
  get rise(): number {
    return this.grade;
  }

  /** Reads the road at its new place. Off the end of a ramp it does not drop with the road, but flies on from there. */
  over(world: RideWorld, deck: Platform | null, x: number): void {
    const on = deck !== null && x >= deck.x0 && x <= deck.x1;
    const curve: Curve = on ? deck.curve : world.ground;
    this.floor = curve.y(x);
    if (this.ledge && !on) this.h = Math.max(0, this.h + deck!.curve.y(deck!.x1) - this.floor);
    this.ledge = on;
    this.grade = clamp(curve.slope(x), -2, 2);
    this.slope = Math.atan(this.grade);
  }

  /** The force of a blow against the road, or 0. */
  step(dt: number): number {
    if (this.h === 0 && this.v <= 0) return 0;
    this.v -= GRAVITY * dt;
    this.h += this.v * dt;
    if (this.h > 0) return 0;
    const force = -this.v;
    this.h = 0;
    const up = Math.min(force * this.back, this.most);
    this.v = up > 1 ? up : 0;
    this.back *= this.tired;
    return force;
  }
}

/**
 * The two falls of somebody who has held one wheel up for too long. Sammy and his bicycle part ways, and each of them comes
 * to rest somewhere else on the road. How far they get, and how they turn, is known from the first moment; how high they are is counted
 * from the road under each of them. So neither can sink into a hill, float over a crest or slide into a hole.
 */
export class Tumble {
  kind: Spill | null = null;
  /** Seconds since he lost it, and how many of them everything takes until it lies still. */
  time = 0;
  length = 1;
  /** Sammy. */
  x = 0;
  y = 0;
  /** What he has turned since he let go, against the road: nothing on his bottom, once or twice round over the handlebars. */
  turn = 0;
  slope = 0;
  /** What the picture follows: Sammy, or a place between the two of them where both find room in it. */
  midX = 0;
  midY = 0;
  /** The bicycle. */
  bikeX = 0;
  bikeY = 0;
  bikeAngle = 0;
  private readonly body = new Bouncer();
  private readonly wheels = new Bouncer();
  private from = 0;
  private far = 0;
  private apart = 0;
  private tilt = 0;
  private fast = 0;
  /** 0..1 from 100 to 165 km/h: from there on it is the way that grows, not the height. */
  swift = 0;
  private brake = BRAKE;
  private turns = 0;
  private slammed = false;
  private deck: Platform | null = null;

  /** Metres of air under him. */
  get height(): number {
    return this.body.h;
  }

  /** Metres from the road to his middle. */
  get above(): number {
    return SITTING + this.body.h;
  }

  begin(kind: Spill, world: RideWorld, deck: Platform | null, x: number, y: number, angle: number, speed: number): void {
    this.kind = kind;
    this.time = 0;
    this.slammed = false;
    this.deck = deck;
    const fast = (this.fast = smoothstep(12, 28, speed));
    const swift = (this.swift = smoothstep(28, 46, speed));
    this.length = 0.78 + 0.14 * fast + 0.38 * swift;
    this.from = this.x = this.bikeX = this.midX = x;
    this.y = this.bikeY = this.midY = y;
    this.bikeAngle = angle;
    const over = kind === 'over';
    // He stops in front of a hole, and so does the bicycle, however hard they have to brake.
    const room = Math.max(0, this.clear(world, x) - (over ? 1.2 : 2));
    this.apart = over ? -3.3 : 3.5;
    const keeps = speed * (over ? lerp(0.78, 0.95, smoothstep(12, 26, speed)) : 0.8) * this.length;
    // The faster, the longer he goes on sliding before that bites.
    const soft = BRAKE - 0.3 * swift;
    this.far = keeps / soft;
    if (over) {
      this.far = Math.min(this.far, room);
      this.apart = Math.max(this.apart, -0.8 * this.far - 0.4);
    } else {
      this.apart = Math.min(this.apart, Math.max(room * 0.6, 0.5));
      this.far = Math.min(this.far, Math.max(0, room - this.apart));
    }
    // With less room than that he brakes harder, but starts as fast as he was.
    this.brake = clamp(keeps / Math.max(this.far, 0.1), soft, HARDEST);
    this.turn = 0;
    this.turns = over ? (speed > 19 ? 2 : 1) : 0;
    const { body, wheels } = this;
    body.set(0, over ? 4.4 + 1.2 * fast + 0.7 * swift : 0.6, over ? 0.24 + 0.28 * swift : 0.44 + 0.22 * fast, 0.5 + 0.2 * swift);
    wheels.set(0, over ? 2.6 + 2 * fast : 0, 0.42 + 0.2 * swift, 0.5 + 0.2 * swift);
    body.over(world, this.deck, x);
    wheels.over(world, this.deck, x);
    body.h = Math.max(0.05, y - body.floor - SITTING);
    this.slope = body.slope;
    this.tilt = wrapAngle(angle - body.slope);
  }

  /** `hit` hears every blow against the road: whether it was Sammy, and how hard. */
  step(world: RideWorld, dt: number, hit: (sammy: boolean, force: number) => void): void {
    const over = this.kind === 'over';
    this.time += dt;
    const { fast, swift, length, brake, body, wheels } = this;
    const u = clamp01(this.time / length);
    const gone = 1 - (1 - u) ** brake;
    const left = length - this.time;
    // m/s along the road at this moment.
    const pace = (this.far * brake * (1 - u) ** (brake - 1)) / length;

    this.x = this.from + this.far * gone;
    let before = body.rise;
    body.over(world, this.deck, this.x);
    body.roll(before, pace, left, CEILING);
    const blow = body.step(dt);
    if (blow > 0) hit(true, blow);
    this.slope = body.slope;
    this.y = body.floor + SITTING + body.h;
    // By the time he is down it is his shoulders that touch, not his helmet.
    // The faster he is, the longer he flies stretched out before he rolls, and after it he slides on, sitting.
    const spin = clamp01((u - lerp(0.03, 0.2, swift)) / lerp(0.95, 0.54, swift));
    this.turn = -TAU * this.turns * spin * spin * (3 - 2 * spin);

    // At speed he is out ahead of it at once.
    this.bikeX = this.from + this.far * gone + this.apart * lerp(gone, gone * (2 - gone), over ? swift : 0);
    before = wheels.rise;
    wheels.over(world, this.deck, this.bikeX);
    wheels.roll(before, pace, left, LOWER);
    const thud = wheels.step(dt);
    if (thud > 0) hit(false, thud);
    const tilt = over ? this.flip(u) : this.run();
    if (!over && !this.slammed && this.time >= SLAM) {
      this.slammed = true;
      hit(false, 6 + 4 * fast);
    }
    this.bikeAngle = wheels.slope + tilt;
    this.bikeY = wheels.floor + roomFor(tilt) / Math.cos(wheels.slope) + wheels.h;

    const between = over ? 0.45 : 0;
    this.midX = lerp(this.x, this.bikeX, between);
    this.midY = lerp(this.y, this.bikeY, between);
  }

  /** Without him the bicycle goes past the point where it could still stand, then its front wheel comes down, twice, and it rolls out. */
  private run(): number {
    const t = this.time;
    const top = this.tilt + 0.38;
    if (t < RISE) return lerp(this.tilt, top, 1 - (1 - t / RISE) ** 2);
    if (t < SLAM) return top * (1 - ((t - RISE) / (SLAM - RISE)) ** 2);
    const v = clamp01((t - SLAM) / 0.24);
    return (0.34 + 0.16 * this.fast) * 4 * v * (1 - v);
  }

  /** Its front wheel stops, everything behind it comes over, and it ends upside down. When it was fast, after another turn. */
  private flip(u: number): number {
    const end = -Math.PI - HEADSTAND - (this.turns > 1 ? TAU : 0);
    const v = clamp01(u / 0.9);
    return lerp(this.tilt, end, v * (2 - v));
  }

  /** Metres of road ahead before a hole or the end of the deck he fell on. A ramp that begins there he slides up. */
  private clear(world: RideWorld, x: number): number {
    const { ground } = world;
    let on = this.deck;
    let past = false;
    for (let d = 0; d < REACH; d += 0.25) {
      const at = x + d;
      if (!on && !past) {
        for (const p of world.platforms) {
          if (p.entry !== 'flush' || p.x0 <= at - 0.25 || p.x0 > at || Math.abs(p.curve.y(p.x0) - ground.y(p.x0)) > 0.7) continue;
          on = p;
          this.deck ??= p;
        }
      }
      if (on && at > on.x1) {
        if (!on.flushExit && (on !== this.deck || ground.isGap(at) || on.curve.y(on.x1) - ground.y(at) > LEDGE + 2 * this.fast)) return d;
        on = null;
        past = true;
      }
      if (!on && ground.isGap(at)) return d;
    }
    return Infinity;
  }
}

/** Seconds in which the front wheel still rises, and until it is back on the road. */
const RISE = 0.09;
const SLAM = 0.42;

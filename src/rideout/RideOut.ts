import { approach, clamp, clamp01, damp, lerp, smoothstep } from '../utils/Math.ts';
import { cameraOf, RIDERS, type Car, type Happening, type Phase, type Rider, type RiderId, type Scene, type SectionId, type Shot, type Thing, type WeaponId } from './Contract.ts';
import { Body, GRAVITY, type Swerve } from './Body.ts';
import { HALF, RideCourse, inTheWay, nearest, over, solid } from './Course.ts';
import { evening, heat, type Evening } from './Evening.ts';
import { BOWLED, GAGS } from './Gags.ts';
import { APART, BEATEN, CROSSES, FINALE, HOME, OWES, RACE, Rival, crew, earned, onStage, inset, shownFrom, type Seat } from './Rivals.ts';
import { DOOR_WIDE, Traffic, type Cab } from './Traffic.ts';
import type { Block } from './Way.ts';
import { Light } from './Light.ts';
import { Story } from './Story.ts';
import { ARMS, SHOVE, armOf } from './Weapons.ts';
import { noise01 } from '../utils/Random.ts';

/** What the player's hands do in one step. Everything a ride needs to be ridden again. */
export interface Hands {
  /** Metres to the right the thumb has slid since the last step. */
  slide: number;
  /** Arrow keys or a stick: -1 left, 1 right. */
  turn: number;
  /** Pulling on the bars. */
  wheel: boolean;
  /** A tap, and how many seconds ago the thumb came down for it: only as it is lifted anybody knows that it was one. */
  swing: boolean;
  since?: number;
  boost: boolean;
}

export const idle = (): Hands => ({ slide: 0, turn: 0, wheel: false, swing: false, boost: false });

/** Seconds at the red light: on somebody's very first ride, with four things to read, on an evening nobody has seen yet, and when somebody starts over. */
export const WAITS = { ever: 5.5, first: 3.2, again: 1.5 } as const;
/**
 * Seconds they roll out to the river until the results come up, and from when on a tap brings them: a thumb that was still swinging on the line has come to
 * rest by then. Whoever has made it should see where he has got to, whoever has not wants to go again. Behind them they stop: so many metres after the line,
 * and that hard.
 */
export const ROLLS = 5.6;
export const ENOUGH = { made: 2.6, late: 1.4 } as const;
const QUAY = 81;
const STOPS = 5;
/** How closely all of them keep to that: whoever brakes later than Sammy would come to stand in front of him. */
const AS_HE_DOES = 6;
/** Seconds behind the line until he lets the front wheel down again. */
const PROUD = 2.1;

/** Metres between the kerb and the middle of the bicycle. */
const EDGE = 0.42;
/** Half as wide and half as long as a rider is for everything he can run into. */
const BODY_W = 0.32;
const BODY_L = 0.85;
/** So much of a corner somebody may touch and still slip past. */
const GRAZE = 0.26;
/**
 * What is solid is solid for everybody, and as wide as it is drawn: metres from the middle of somebody to the side of a car beside him, elbows and all, to the middle of
 * whoever rides beside him, down at his wheels, and half of somebody who sits on the road with his bicycle beside him.
 */
const ELBOWS = 0.6;
const SHOULDERS = 0.95;
const WHEELS = 0.3;
const SITS = 1.1;
/** Metres by which somebody still gets through where it is too narrow for him. */
const SCRAPES = 0.1;
/** Half as wide as somebody is, and `upright` as long as he rides. A fall begins with somebody on a bicycle. */
const girth = (b: Body, upright: number): number => (!b.down ? upright : b.act === 'fall' ? lerp(upright, SITS, clamp01(b.at * 4)) : SITS);
/** Metres beside a corner at which somebody runs into it. Whoever rides may touch it and still slip past, whoever reels or slides does not. */
const corner = (b: Body): number => (b.down ? girth(b, BODY_W) * 0.6 : b.reels ? BODY_W : BODY_W - GRAZE);
/** Metres by which somebody in the air may be too low for a roof and still gets his wheels onto it. Any lower, and he hits the car. And metres per second at which he gets up there from beside it, and out of whatever is too close. */
const LIP = 0.5;
const LIFTS = 15;
const GIVES = 11;
/** So much faster than a car somebody may be who rides into the back of it, and he only tucks in. And metres per second to the side at which he bounces off, and what that takes. */
const TUCKS = 4;
const BOUNCES = 2.4;
const BUMPS = 0.2;
/** Metres in front of a car and behind it within which nobody can lie down beside it, and seconds after a blow in which he could still slide in there. */
const ALONGSIDE = 2.5;
const SKIDS = 0.4;
/** Metres from one to the next, one behind the other, wheel to wheel. */
const LONG = 1.6;
/** Metres in front of Sammy's wheel over which somebody makes room for him, and metres per second at which he does. */
const WEDGE = 1.6;
const MAKES_ROOM = 8.5;
/** Metres by which two are too close to go on beside each other, and metres per second at which one of them gets in front of the other then. */
const CLOSELY = 0.1;
const FIRST = 4;
const LETS_PAST = 1;
/** And by so many he still gets past somebody who cannot get away. */
const CORNERS = 0.35;
/** So often at most the push goes round, from one to the next. */
const ROUNDS = 4;
/** Metres away from a car at which somebody who ran into it is clear of it again. */
const PARTS = 0.5;
/** Metres everybody would like to have to what he rides past: to cars, to what lies there, to whoever rides there and to whoever sits there. */
const ROOM = { car: 0.85, thing: 0.45, rider: 1.1, party: 0.75, sits: 1.9 } as const;
/** From the rear bumper of a car to its door. */
const HINGE = 1.6;
/**
 * Whoever rides alone in front has the wind in his face. Behind somebody there is less of it: so many metres per second for everybody whose way is broken by another one, up to
 * so many metres in front of him and so many to the side.
 */
const LEE = { gives: 1.4, from: 1.2, to: 14, wide: 2.2 } as const;
/** Metres per second up from any planks, at most, and how far beside their edge a tyre still holds. */
const HIGHEST = 7.5;
const TYRE = 0.15;

/** How he swings over to where the thumb wants him: on two wheels, up on the back one, and in the air, where there is little to steer with. */
export const SWINGS: Swerve = { most: 8, hard: 64, soft: 22 };
const UPRIGHT: Swerve = { most: 4.6, hard: 26, soft: 11 };
const AIR: Swerve = { most: 2, hard: 12, soft: 6 };
/** Metres per second to the side at which he leans over as far as he can, and how quickly, per second. */
const FOR_LEAN = 7;
const TILTS = 30;
/** Metres the thumb may be ahead of him. What it wants beyond that he cannot do anyway, and it is not saved up for later. */
const LEAD = 2.2;
/** The arrow keys: metres per second sideways, and how quickly that builds up and dies down. */
const KEYS = { most: 7.2, up: 46, down: 100 } as const;

/** Seconds it takes to get up on the back wheel, and from there until he goes over. */
const RISES = 0.32;
const HOLDS = 2.55;
/** From here on he is up. */
export const UP = 0.5;
export const BALANCED = 0.7;
/** How high the wheel is after so many seconds of pulling. */
const rises = (pull: number): number => BALANCED * smoothstep(0, RISES, pull);
/** Whoever is in the picture, up to so many metres ahead, goes up with him, one after the other. So many of them, Sammy counted, are the whole block. */
const TOGETHER = 22;
const JOIN = 0.24;
export const BLOCK = 4;
/** Only whoever is in the picture and no further ahead than this counts for that. */
const NEAR_HIM = 14;
/** So many of them have to have gone up after him, or it is not his doing. At the light everybody is up, so it takes until here. */
const HIS = 2;
const BLOCKS_FROM = 100;
/** Seconds until the block can do it again: a feast every day is none. */
const FEAST = 12;

/** A push spends one of three cells and lasts so long. */
export const CELL = 1 / 3;
const BURNS = 1.15;
const BOOST = 5.6;
/** Seconds on one wheel that fill a cell, and what a second is worth: less than that at first, and more and more the nearer he is to going over. Nerve pays. */
const FILLS = 1.7;
const nerve = (u: number): number => 0.55 + 1.9 * u ** 1.5;
const FOR_CLOSE = 0.08;
/** For planks: a whole cell, and as much for the whole block. */
const FOR_JUMP = CELL;
const FOR_BLOCK = CELL;
/** For somebody he has knocked off. */
const FOR_KNOCK = CELL;
/**
 * Metres that somebody has to be further ahead or behind until that is a place: side by side nobody changes it all the time. Over the last metres before the line that
 * play goes down to nothing, and there it is exact.
 */
const PLAY = 1.4;
const TO_THE_LINE = 40;
/** Metres beside a car that count as close. */
const CLOSE = 0.6;

export const RAMP = { half: 1.35, long: 3, high: 0.9, kick: 0.37 } as const;
/** What running into something costs: balance, and share of the speed that is left. */
const HURTS = { cone: [0.08, 0.86], bags: [0.2, 0.72], pothole: [0.24, 0.78], barrier: [0.5, 0.5] } as const;
/** Share of a blow that Sammy feels, and what one of them takes at most, whatever it was: nobody is thrown off by two in a row. */
const TENDER = 0.85;
const HARDEST = 0.48;
/** And what it takes from him besides: metres per second, and as much of his boost as he would have got for being quicker (`QUICKER`). */
const SMARTS = 3;
/** Metres to the side within which somebody rides nearly in line with him. */
const IN_LINE = 0.35;
/**
 * How he throws: from so many metres above the road, so fast up, and so much faster than he rides himself, which is some 16 m until it is down. It never gets higher than a head,
 * so it cannot fly over anybody. `wide`: half as wide as what flies there is drawn, `body`: half as wide as somebody is from shoulder to shoulder, and how high up there is
 * somebody to be hit, on a bicycle and on the road. `deep`: half as long.
 */
const THROW = { from: 1.4, up: 3.2, ahead: 19, wide: 0.3, body: 0.5, tall: 2.1, sits: 1.1, deep: 0.4 } as const;
/** Metres in front of somebody and behind him that an arm reaches: whoever can strike Sammy from behind or from the front is struck by him just as well. */
const FORE = 1.5;
const AFT = 1.5;
/** Only Sammy reaches further ahead: seen from behind him, what he holds covers whoever rides there. */
const LUNGE = 2.8;
/** Whoever was in reach when he began to swing is hit, unless he has got away by so many metres, along the street and across it, before the hand comes down a tenth of a second later. */
const MEANT = { along: 0.4, aside: 0.15 } as const;
const EXACT = { along: 0, aside: 0 } as const;
/** Somebody this near to where the hand comes down, and it was a moment too early or too late, which costs nothing. With nobody there it was a swing at thin air. */
const NEARLY = { along: 1, aside: 0.5 } as const;
/** Whoever is struck while his hand is up feels so much more of it, and it fills half a cell. */
const QUICKER = { takes: 1.5, fills: CELL / 2 } as const;
/** A blow with less strength than this in it, from an arm that has hardly come to rest, makes him stagger, but he keeps his place. */
const FEEBLE = 0.5;
/** Metres per second whoever is struck loses on the way. */
const BRAKES = 1.8;
/** And so many more for every metre he was ahead of Sammy, up to so many metres: a hit on somebody in front is worth a place. */
const DROPS = 1.6;
const DROPS_TO = 3;
/** Seconds after a push, and after a blow, in which getting past somebody is Sammy's own doing. */
const OWN_DOING = 2;
/** Seconds after somebody has been in Sammy's reach in which a push of his shoulder may have sent him to where he is. */
const PUSHED = 1;
/** Metres from Sammy within which it looks like his doing whatever happens to somebody. */
const LOOKS_HIS = 3;
/**
 * Bowling. Whoever Sammy has knocked off takes along whoever he slides into, and that one the next: from here to there of his fall. Any sooner, and it would look as if the
 * two had been struck at once, any later, and he hardly moves any more. They have to touch as they are drawn, half as wide as somebody is who still rides, and it has to
 * be seen. Whoever is slid into goes on in front, so many metres per second faster, and whoever has slid into him loses that.
 */
const ROLLS_ON = [0.1, 0.6] as const;
const HALF_OF_HIM = 0.4;
const PASSES_ON = 1.5;
/** The distance to the side that somebody who slides along beside Sammy keeps from him. */
const CLEAR = 1.9;
/** Metres in front of Sammy that somebody may slide without being ahead of him. */
const SLIDES = 15;
/**
 * Whoever is struck no further away than this takes it at Sammy's side, and only then falls back: so many metres, as far as he may be in front afterwards without
 * being ahead, and metres per second he is slower when he rides on.
 */
const SHOWN = 6;
const RETURNS = 3;
const LOST = 5;
/** Metres per second somebody gets rid of in a second who brakes as hard as he can. */
const HARD = 16;
/** Metres to the side at which two of them are beside each other, and metres in front of Sammy at which nobody is inside him. */
const BESIDE = 0.8;
const PAST = 1.5;
/** Seconds before somebody gets past Sammy at which he rings, metres per second he has to be faster for that, metres behind Sammy from which on he can ring again, and seconds from one bell to the next. */
const RINGS = 1.4;
const PASSES = 1.3;
const RINGS_AGAIN = -12;
const HUSH = 1.5;
/** Metres in front of Sammy at which the street must still be wide enough for whoever rides between him and the kerb. */
const NARROWS = 24;
/** How quickly a rival is as fast as he would like to be, per second. */
const GETS_GOING = 1.6;
/** Share of a blow that somebody feels who is still busy with the last one: nobody is finished off while he cannot see. */
const AGAIN = 0.2;
/** Metres beyond the kerb somebody may slide. */
const OVER_KERB = 1;
/**
 * Somebody rides up to Sammy again so many seconds after the last one has set out, when a fight is hardly in the air and when it is as wild as it gets, and this wild it
 * has to be for one on each side at the same time. Metres from which he may come, and in the race, where nobody gives away a lead for it. And seconds after which
 * somebody who has just been there is as good as everybody else.
 */
const LULLS = [6.5, 3.6] as const;
const BOTH = 0.6;
const VISITS = 30;
const RACERS = 6;
/** But the one to beat sees to his place himself, and from this far. */
const COMES_HIMSELF = 8;
const AGAIN_AFTER = 16;
/** Seconds without anything happening after which the next one comes twice as soon. */
const PRESSING = 2.5;
/** Seconds until the next one comes if Sammy has struck the last one. */
const SOON = 0.4;
/** Seconds after a blow in which nobody lifts a hand against him who does not owe him one, on the first evening, and when it is as wild as it gets. */
const MERCY = [16, 9] as const;
/** And in the race. There everybody fights for his place, also those who would not hurt a fly, and seconds after one of them has come up to him it is the turn of the next. */
const RACING = 2.5;
const PRESSES = 1;
/**
 * Metres beside Sammy that have to be free of cars for that, until he is there and for some seconds more, and metres more to the kerb than somebody needs who only rides
 * past there. Metres per second at which he comes, and seconds between two looks.
 */
const GUEST_ROOM = 1.9;
const SPARE = 0.6;
const COMES_AT = 5;
const FREE_FOR = 1.8;
const LOOKS = 0.1;
/**
 * Seconds without a blow, a fall or anything of that kind after which two of the others settle something in front of him: as far ahead, and as far from each other, in
 * metres. Never where his own arm reaches, or it would look as if it was him who has struck somebody.
 */
const DULL = 2.8;
const SCENE = [6, 16] as const;
const NEAR_BY = 7;
/** The last metres are a pause before the line, and nobody fills them. */
const HOLDS_BREATH = 100;
/** What of a blow counts among them: nobody but Sammy ever knocks anybody off. */
const AMONG = 0.1;
/** So many of them he should always have in sight, and as far as he looks for them. If there are fewer, up to two come up at his shoulders. */
const COMPANY = 3;
const IN_SIGHT = 18;
/** Metres behind Sammy from which on somebody is missing in front of him. */
const LEFT = 5;
/** Metres behind Sammy at which somebody has just left the picture. */
const EDGE_OF_SIGHT = 2.6;
/** Metres from which somebody comes up there, and seconds until it is somebody else's turn. */
const FROM = 26;
const SHIFT = 9;
/** Metres behind Sammy from which on nobody changes sides any more for that: it would be right behind him, in the picture. */
const IN_PICTURE = -4;
/** Seconds after the light at which the first one comes to say hello. */
const GREETS = 3;
/** Seconds it takes to get going. From then on every metre of the ride counts, from the light to the race. */
const OFF = 1.3;
/**
 * The others ride on when he falls. Their pace, in metres per second faster than a bicycle by itself: whoever loses metres to them has lost them until he is faster than that.
 * How far he can fall behind, and how far he can get away from those he has left.
 */
const PACK = 0.4;
const LAGS = 45;
const LEADS = 5;
/** Metres behind from which on the last three of them wait for him, and where he is one of them again. And the least they ride, as a share of the usual speed. */
const MISSED = 8;
const THERE = 3;
const FRIENDS = 3;
const SLOWEST = 0.97;
/** A tap that comes a moment too early still counts. */
const EARLY = 0.16;

/** Metres ahead at which it is decided where a weapon lies, and what it is instead if he has that one already. */
const DEALS = 80;
/** And if nothing else has happened for so many seconds, the next one lies this near already, right in his way. */
const BORED = 3;
const OFFERS = 58;
/** And if that did not help, somebody rides past him, or lets him past. */
const LATEST = 6;
const NEXT_ONE: Readonly<Record<WeaponId, WeaponId>> = { paper: 'bread', bread: 'umbrella', umbrella: 'fish', fish: 'noodle', noodle: 'balloon', balloon: 'linzer', linzer: 'paper' };

class Lying implements Thing {
  readonly id: Thing['id'];
  weapon: WeaponId | null;
  dealt = false;
  x: number;
  z: number;
  gone = false;
  t = 0;
  /** Who has been through it, one bit each: a puddle and a hole are still there afterwards. */
  met = 0;
  readonly seed: number;

  constructor(id: Thing['id'], weapon: WeaponId | null, x: number, z: number, seed: number) {
    this.id = id;
    this.weapon = weapon;
    this.x = x;
    this.z = z;
    this.seed = seed;
  }
}

/** Something in the air. It has left his hand, and nobody steers it any more: it goes where he was going, only faster, and comes down. */
class Thrown implements Shot {
  readonly weapon: 'balloon' | 'linzer';
  readonly from: RiderId;
  x: number;
  y: number;
  z: number;
  t = 0;
  readonly vx: number;
  private vy: number = THROW.up;
  readonly vz: number;

  constructor(weapon: 'balloon' | 'linzer', from: Body) {
    this.weapon = weapon;
    this.from = from.id;
    this.x = from.x;
    this.y = from.y + THROW.from;
    this.z = from.z + 0.6;
    this.vx = from.vx;
    this.vz = from.v + THROW.ahead;
  }

  step(dt: number): void {
    this.t += dt;
    this.vy -= GRAVITY * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;
  }
}

/** A ride-out from the red light to the river. Pure rules: no pixels, no sound, no clock. The same hands give the same ride. */
export class RideOut implements Scene {
  readonly evening: Evening;
  readonly course: RideCourse;
  readonly traffic: Traffic;
  readonly riders: readonly Body[] = RIDERS.map((id) => new Body(id));
  readonly sammy = this.riders[0]!;
  readonly rivals = this.riders.slice(1);
  /** The others, from the one he catches first to the one he catches last. */
  readonly crew: readonly Seat[];
  readonly minds: readonly Rival[];
  /** The same, one for each of `rivals`. */
  private readonly mindOf: readonly Rival[];
  readonly things: Lying[];
  readonly shots: Thrown[] = [];
  /** Whoever has to be beaten tonight, metres that Sammy is ahead of him, and whether that counts as ahead: with some play as for the places, and exact on the line. */
  readonly host: Body | null;
  lead = 0;
  beaten = false;
  /** Who has come in where Sammy should have, and how many metres ahead of him, if he has not made it. */
  short: { readonly who: RiderId; readonly by: number } | null = null;
  phase: Phase = 'wait';
  t: number;
  place: number = RIDERS.length;
  /** 0..1, in three cells. */
  fuel = CELL;
  /** Seconds until anybody may lift a hand against Sammy. */
  truce = 5.4;
  /** Sammy is up on the back wheel. */
  lifted = false;
  /** Seconds of this ride's end. */
  rolled = 0;
  /** Metres to either side of Sammy that the picture shows. Only for the end: nothing that counts depends on it. */
  frame = 4;
  /** What there is to tell about it afterwards. */
  readonly tally = { knocked: 0, hits: 0, falls: 0, boosts: 0, blocks: 0, wheel: 0, longestWheel: 0, longestJump: 0, topSpeed: 0, steals: 0, seconds: 0, passed: 0, held: [] as WeaponId[] };
  listener: (h: Happening) => void = () => {};

  /** Where the thumb wants him, and how fast the keys are moving that. */
  private aim = 0;
  private keyV = 0;
  /** Where he was when the bars moved him last, and the metres per second to the side that he leans over for. */
  private stood = 0;
  private leans = 0;
  /** Seconds he has been pulling, and metres on one wheel. */
  private pull = 0;
  readonly light = new Light();
  readonly story = new Story();
  private wheeled = 0;
  private feast = 0;
  /** What is left to burn, and seconds a tap or a push may still wait for its turn. */
  private burn = 0;
  /** When he last pushed. */
  private pushed = -Infinity;
  private tapped = 0;
  private since = 0;
  private arrived = 0;
  /** Somebody in front, rider by rider: beside each other nobody changes places all the time. */
  private readonly front: boolean[] = this.rivals.map(() => true);
  /** Seconds until the next one may ride up to Sammy. */
  private lull = 0;
  /** Metres he is ahead of a good ride, since the light. What a fall costs is the time he lies there. */
  private form = 0;
  /** Metres the pack has ridden on without him, or less than none if he has got away from those he has left behind. */
  lag = 0;
  private was = 0;
  /** How many of the others he has earned to leave behind, and which bunch that puts him in. */
  earned = 0;
  bunch = 0;
  /** How fast he usually rides, and by how much a bad ride pulls the pack apart. */
  usual: number;
  strung = 1;
  /** 0 = they are arranged round him, 1 = everybody rides for himself. */
  race = 0;
  /** How many are missing in front of him, 0..2, and who makes up for them: at his left and at his right, and for how long. */
  private missing = 0;
  private readonly wings = ([-1, 1] as const).map((side) => ({ side, who: null as Rival | null, t: 0 }));
  /** Seconds until there may be another bell. */
  private hush = 0;
  /** Somebody still has to say hello after the light. */
  private hello = true;
  /** Seconds without anything to laugh about, who was the last to be struck by one of the others, and who was the last to try. */
  dull = 0;
  private sore: Rival | null = null;
  private tried: Rival | null = null;
  /** When each of the others was last in reach, and who was when he began to swing. */
  private readonly near: number[] = this.rivals.map(() => -Infinity);
  private mark: Body | null = null;
  /** What he has just done was a throw, and his hand is empty when it comes down. */
  private threw = false;
  /** Everybody who slides because of him and may still take somebody along, and with how many others he belongs together: how many they are by now, and how many of them still slide. */
  private readonly bowls = new Map<Body, { riders: number; slide: number }>();
  readonly ramps: readonly Lying[];
  /** What one has to ride around, from the light to the river, and that with the planks. */
  readonly hurdles: readonly Lying[];
  private readonly solidThings: readonly Lying[];

  /** `n`: which evening. The same numbers are the same evening. */
  constructor(seed = 1, waits: number = WAITS.first, n = 1) {
    this.t = -waits;
    this.evening = evening(n, seed);
    this.usual = this.evening.cruise;
    this.course = new RideCourse(this.evening);
    this.crew = crew(this.evening);
    this.minds = this.crew.map((seat, i) => new Rival(this.riders.find((b) => b.id === seat.id)!, seat, i, seed));
    this.host = this.riders.find((b) => b.id === this.evening.host?.id) ?? null;
    this.mindOf = this.rivals.map((b) => this.minds.find((m) => m.body === b)!);
    this.things = this.course.things.map((p, i) => new Lying(p.id, p.weapon, p.x, p.z, i * 7 + seed));
    this.ramps = this.things.filter((o) => o.id === 'ramp');
    this.hurdles = this.things.filter((o) => inTheWay(o.id));
    this.solidThings = this.things.filter((o) => inTheWay(o.id) || o.id === 'ramp');
    this.traffic = new Traffic(this.course, this.things.filter((o) => o.id !== 'pick' && o.id !== 'pigeons' && solid(o.id) > 0));
    for (const { body, seat } of this.minds) {
      body.winds = this.evening.winds;
      body.z = seat.from;
      body.x = seat.side * (this.course.half(seat.from) - 0.6);
      body.weapon = seat.brings;
    }
    this.traffic.onDoor = (c) => this.tell({ kind: 'door', x: c.x + c.doorSide * c.w, z: c.z });
  }

  /** How much of a fight is in the air here. */
  get heat(): number {
    return heat(this.sammy.z / this.course.length);
  }

  /** Whether he may come again tomorrow, if it stays like this: far enough in front, or ahead of whoever's evening it is. */
  get made(): boolean {
    return this.host ? this.beaten : this.place <= this.evening.needs;
  }

  /** Where the thumb wants him. */
  get aimed(): number {
    return this.aim;
  }

  /** Metres per second to the side that he is good for now. */
  get nimble(): number {
    return this.swerves.most;
  }

  private get swerves(): Swerve {
    const { sammy } = this;
    return sammy.y > 0 ? AIR : sammy.wheel > UP ? UPRIGHT : SWINGS;
  }

  get cars(): readonly Car[] {
    return this.traffic.cars;
  }

  /** Everything that moves, a fraction of a step further on, for a picture between two steps. `behind` puts it back exactly. */
  ahead(rest: number): void {
    let i = 0;
    for (const b of this.riders) {
      this.kept[i++] = b.x;
      this.kept[i++] = b.y;
      this.kept[i++] = b.z;
      if (b.down) continue;
      b.x += (b.vx + b.given) * rest;
      b.z += b.v * rest;
      if (b.y > 0 && b.vy !== 0) b.y = Math.max(0, b.y + b.vy * rest);
    }
    for (const c of this.traffic.cars) {
      this.kept[i++] = c.z;
      c.z += c.v * rest;
    }
  }

  behind(): void {
    let i = 0;
    for (const b of this.riders) {
      b.x = this.kept[i++]!;
      b.y = this.kept[i++]!;
      b.z = this.kept[i++]!;
    }
    for (const c of this.traffic.cars) c.z = this.kept[i++]!;
  }

  private readonly kept = new Float64Array(200);

  private tell(h: Happening): void {
    // What the others run into somewhere up the street entertains nobody.
    if ((h.kind === 'bump' || h.kind === 'splash') && h.who !== 'sammy') return this.listener(h);
    if (h.kind !== 'bell' && h.kind !== 'swing' && h.kind !== 'wheel' && h.kind !== 'section' && h.kind !== 'door' && h.kind !== 'dry' && h.kind !== 'horn' && h.kind !== 'miss') this.dull = 0;
    this.listener(h);
  }

  /** Across the line. */
  get home(): boolean {
    return this.phase === 'home' || this.phase === 'over';
  }

  /** Metres per second at which they roll out, until they stand at the water. */
  get pace(): number {
    return Math.min(HOME, Math.sqrt(2 * STOPS * Math.max(0, this.course.length + QUAY - 0.1 - this.sammy.z)));
  }

  step(hands: Hands, dt: number): void {
    this.t += dt;
    const { sammy } = this;
    if (this.phase === 'wait') {
      if (this.t < 0) return this.hold(hands, dt);
      this.phase = 'ride';
      this.pull = this.light.pulled;
      this.light.over();
      this.tell({ kind: 'go' });
    }
    if (this.phase === 'ride') this.tally.seconds += dt;
    else if ((this.rolled += dt) > ROLLS || (hands.swing && this.rolled > (this.made ? ENOUGH.made : ENOUGH.late))) this.phase = 'over';
    this.truce = Math.max(0, this.truce - dt);
    for (const b of this.riders) {
      b.x0 = b.x;
      b.z0 = b.z;
    }
    this.traffic.step(sammy.z, sammy.v, this.riders, dt);
    // Whoever was knocked off right on the line does not sit there for long: they all want to be in the picture.
    for (const b of this.riders) b.live(this.home && b.act === 'sit' ? dt * 3 : dt);
    this.ride(hands, dt);
    this.stir(dt);
    this.survey();
    for (const m of this.minds) {
      m.step(this, dt);
      this.roll(m.body, dt);
    }
    for (const b of this.riders) {
      this.stumble(b);
      for (const c of this.traffic.cars) this.squeeze(b, c, dt);
    }
    this.bowl();
    this.apart(dt);
    this.ring(dt);
    for (let i = 0; i < this.near.length; i++) if (this.reaches(this.rivals[i]!)) this.near[i] = this.t;
    for (const b of this.riders) if (b.strikes) this.strike(b);
    this.fly(dt);
    this.story.step(this);
    this.count();
  }

  /** Sees to it that somebody has something to settle with Sammy, but never two of them at once, and that he is never alone for long. */
  private stir(dt: number): void {
    const { sammy, minds } = this;
    const { cruise, good } = this.evening;
    if (this.t > OFF) this.form += sammy.z - this.was - good * dt;
    this.was = sammy.z;
    this.earned = earned(sammy.z, this.form);
    this.loses(dt);
    let gaps = 0;
    let next: Rival | null = null;
    for (const m of minds) {
      m.closes = gaps;
      if (m.due(this) <= -0.1) continue;
      // Has just been beaten, or is far behind for some other reason: whoever is further ahead lets Sammy come nearer until he is back.
      if (m.beaten > 0 || m.body.z < sammy.z - LEFT) gaps++;
      else next ??= m;
    }
    this.bunch = (next ?? minds[minds.length - 1]!).seat.bunch;
    this.race = smoothstep(RACE - 60, RACE, sammy.z);
    if (!sammy.down) this.usual = damp(this.usual, clamp(sammy.v, SLOWEST * cruise, 1.2 * cruise), 0.4, dt);
    this.strung = 1 + clamp01((cruise * this.t - 80 - sammy.z) / 400) * 3;
    this.dull += dt;
    if (this.home) for (let i = 0; i < minds.length; i++) for (let j = 0; j < i; j++) minds[i]!.trade(minds[j]!, this.frame, cameraOf(this).back);
    if (this.phase !== 'ride') return;
    this.shoulders(dt);
    // Not while he is up on one wheel: then they had better come up with him.
    if (this.dull > DULL && !this.lifted && sammy.z < this.course.length - HOLDS_BREATH && !minds.some((m) => m.quarrels)) this.scuffle();
    if (this.dull > BORED && !sammy.down) this.offer();
    if (this.dull > LATEST && !sammy.down && this.race === 0 && !minds.some((m) => m.goes > 0)) this.change();
    if (this.hello && this.t > GREETS && !sammy.down) this.greet();
    this.defends();
    this.invite(dt);
  }

  /** How far the pack has got away from him, and who waits: whoever comes past him last. Not the one to beat, he looks ahead. */
  private loses(dt: number): void {
    const { sammy, minds } = this;
    if (this.t < OFF || this.race > 0) return;
    this.lag = clamp(this.lag + (this.evening.cruise + PACK - sammy.v) * dt, -LEADS, LAGS);
    if (this.lag < THERE) for (const m of minds) m.lingers = -1;
    else if (this.lag > MISSED && !minds.some((m) => m.lingers >= 0)) minds.filter((m) => !m.leads && m.body !== this.host && !m.body.down).sort((a, b) => a.body.z - b.body.z).slice(0, FRIENDS).forEach((m, i) => (m.lingers = i));
  }

  /** The first one to come up to Sammy has something in his hand, and lifts it: whoever is nearest, rather from the front. */
  private greet(): void {
    const { sammy } = this;
    let who: Rival | null = null;
    let least = Infinity;
    for (const m of this.minds) {
      const { body: b } = m;
      const dz = b.z - sammy.z;
      const score = Math.abs(dz) + (dz < 0 ? 3 : 0);
      if (!m.rough || m.leads || !b.weapon || b.act !== 'ride' || b.reels || score >= least) continue;
      least = score;
      who = m;
    }
    if (!who) return;
    who.greet(this, who.body.x >= sammy.x ? 1 : -1);
    this.hello = false;
    this.lull = LULLS[1];
  }

  /**
   * Somebody has a blow to give back, would like to have what Sammy holds, or is just cheeky: he rides up to him until their handlebars are side by side, stays for a swing
   * or two, and is off again. One on each side at most, so that he is never shut in.
   */
  private invite(dt: number): void {
    const { sammy, minds, heat, course, evening: e } = this;
    this.lull -= this.dull > PRESSING ? 2 * dt : dt;
    if (this.lull > 0 || this.hello || sammy.down || sammy.safe > 0 || sammy.z > course.length - FINALE) return;
    const left = this.taken(-1);
    const right = this.taken(1);
    if ((left && right) || ((left || right) && heat * (0.8 + 0.4 * e.wild) < BOTH)) return;
    const rough = heat > 0.4;
    const far = this.race > 0 ? RACERS : VISITS;
    let who: Rival | null = null;
    let to: -1 | 1 = 1;
    let least = Infinity;
    for (let side: -1 | 1 = -1; ; side = 1) {
      if (!(side < 0 ? left : right)) for (const m of minds) {
        const { body: b } = m;
        const dz = b.z - sammy.z;
        // On his side, or far enough away to change over.
        const across = (b.x - sammy.x) * side < 0;
        if (m.guest || m.quarrels || (m.leads && !this.race) || b.act !== 'ride' || b.reels || dz < -far || dz > far || (across && Math.abs(dz) < CROSSES)) continue;
        // Rather from the front: him one sees coming.
        const score = Math.abs(dz) * 0.7 + (dz < 0 ? 3 : 0) + (across ? 3 : 0) + Math.max(0, AGAIN_AFTER - this.t + m.last) * 0.6 + (m.rough === rough ? 0 : 4) - m.wants(this);
        if (score >= least || !this.roomAt(side, Math.abs(dz) / COMES_AT + FREE_FOR)) continue;
        least = score;
        who = m;
        to = side;
      }
      if (side === 1) break;
    }
    this.lull = LOOKS;
    if (!who) return;
    who.visit(this, to, this.race > 0 ? !who.friend : rough && this.may(who));
    this.lull = this.race > 0 ? PRESSES : lerp(LULLS[0], LULLS[1], clamp01(heat));
  }

  /** The one to beat, near him in the race, as long as he has not lifted a hand there. */
  dares(m: Rival): boolean {
    const { body } = m;
    return this.race > 0 && body === this.host && !m.dared && !m.friend && body.act === 'ride' && !this.sammy.down && Math.abs(body.z - this.sammy.z) < COMES_HIMSELF;
  }

  /** He waits for nobody to invite him: whoever is on that side of Sammy makes room. */
  private defends(): void {
    const { sammy, minds, course } = this;
    const his = minds.find((m) => !m.guest && this.dares(m));
    if (!his || sammy.safe > 0 || sammy.z > course.length - FINALE) return;
    const side = his.body.x >= sammy.x ? 1 : -1;
    if (!this.roomAt(side, Math.abs(his.body.z - sammy.z) / COMES_AT + FREE_FOR)) return;
    for (const m of minds) if (m.guest === side) m.leaves(this);
    his.visit(this, side, true);
  }

  /** Sammy has been quicker than whoever came to see him: that brings the next one. */
  next(): void {
    this.lull = Math.min(this.lull, SOON);
  }

  /** Still nothing. So whoever is nearest rides past him, or lets him past. */
  private change(): void {
    const { sammy } = this;
    let who: Rival | null = null;
    let least = NEAR_BY;
    for (const m of this.minds) {
      const { body: b } = m;
      const dz = b.z - sammy.z;
      if (m.guest || m.leads || b.act !== 'ride' || b.reels || (dz < 0 && Math.abs(b.x - sammy.x) < APART) || Math.abs(dz) >= least) continue;
      least = Math.abs(dz);
      who = m;
    }
    who?.passes(this);
  }

  /** Whether he may lift a hand against Sammy: whoever has had enough for now is left alone, unless he has started it. */
  may(m: Rival): boolean {
    if (this.race > 0) return !m.friend && this.sammy.calm > RACING;
    return m.rough && (m.owes > 0 || this.sammy.calm > lerp(MERCY[0], MERCY[1], this.evening.wild));
  }

  /** Somebody is on that side of Sammy already, or on his way there. */
  taken(side: -1 | 1): boolean {
    for (const m of this.minds) if (m.guest === side) return true;
    return false;
  }

  /** Whether there is room for somebody between Sammy and the kerb, now and a little further on. */
  roomy(side: -1 | 1, spare = 0): boolean {
    const { sammy, course } = this;
    return sammy.x * side + SHOULDERS + spare < Math.min(course.half(sammy.z), course.half(sammy.z + NARROWS)) - EDGE;
  }

  /** And whether there is enough of it for a guest, for so many seconds. */
  private roomAt(side: -1 | 1, seconds: number): boolean {
    const { sammy, traffic } = this;
    if (!this.roomy(side, SPARE)) return false;
    for (const c of traffic.cars) {
      const dx = (c.x - sammy.x) * side;
      if (dx > -c.w && dx < GUEST_ROOM + c.w && c.z + c.l > sammy.z - 2 && c.z - c.l < sammy.z + (sammy.v - c.v) * seconds) return false;
    }
    return true;
  }

  /** Two of the others have something to settle with each other, where Sammy can see it. Whoever got the last one gives it back. */
  private scuffle(): void {
    const { sammy, minds, sore } = this;
    let by: Rival | null = null;
    let foe: Rival | null = null;
    let least = Infinity;
    for (const m of minds) {
      const dz = m.body.z - sammy.z;
      if (m.body.act !== 'ride' || m.guest || dz < SCENE[0] || dz > SCENE[1]) continue;
      for (const o of minds) {
        const d = o.body.z - sammy.z;
        if (o === m || o.guest || o.body.act !== 'ride' || o.body.safe > 0 || d < SCENE[0] || d > SCENE[1] || Math.abs(d - dz) > NEAR_BY) continue;
        const out = Math.abs(m.body.x - onStage(m.body.x, dz, sammy.x)) + Math.abs(o.body.x - onStage(o.body.x, d, sammy.x));
        const score = (dz + d) * 0.4 + Math.abs(d - dz) + Math.abs(o.body.x - m.body.x) + out * 2 + (m.rough ? 0 : 5) - (m === sore ? 6 : 0) + (m === this.tried ? 6 : 0);
        if (score >= least) continue;
        [least, by, foe] = [score, m, o];
      }
    }
    if (by && foe) by.quarrel(foe);
    this.tried = by;
  }

  /** In the picture. When Sammy rides at the kerb, whoever is beside him in the middle of the street is not. */
  private shown(b: Body): boolean {
    const dz = b.z - this.sammy.z;
    return dz < IN_SIGHT && dz > Math.max(-EDGE_OF_SIGHT, shownFrom(b.x, this.sammy.x));
  }

  /** And on his bicycle. */
  private isSeen(b: Body): boolean {
    return !b.down && this.shown(b);
  }

  /** Whoever leads sees nobody any more. So two of those he has left behind hang on to him, one at each side, where he can see them. */
  private shoulders(dt: number): void {
    const { sammy, minds, wings } = this;
    if (this.race > 0) {
      // Whoever he sees there is there on his own legs.
      for (const w of wings) {
        if (w.who) w.who.wing = 0;
        w.who = null;
      }
      return;
    }
    let shown = 0;
    for (const { body: b, wing } of minds) if (!wing && this.isSeen(b)) shown++;
    this.missing = damp(this.missing, clamp(COMPANY - shown, 0, 2), 2.5, dt);
    // If one is enough, it is the side where somebody is already.
    const [first, second] = wings;
    if (!first!.who && (second!.who || this.hanger(second!.side).score < this.hanger(first!.side).score)) wings.reverse();
    for (let i = 0; i < 2; i++) {
      const w = wings[i]!;
      const { side, who } = w;
      w.t += dt;
      const { next } = this.hanger(side);
      if (who && this.hangsOn(who) && this.missing > i + 0.3 && (w.t < SHIFT || !next)) continue;
      if (who) who.wing = 0;
      w.who = this.missing > i + 0.6 ? next : null;
      w.t = 0;
      if (w.who) w.who.wing = side;
    }
    // Both still behind him, each of them on the side of the other one: they would wait there until somebody lets them through.
    const a = first!.who;
    const b = second!.who;
    if (!a || !b || (a.body.x - b.body.x) * first!.side > 0 || Math.max(a.body.z, b.body.z) > sammy.z - EDGE_OF_SIGHT) return;
    first!.who = b;
    second!.who = a;
    b.wing = first!.side;
    a.wing = second!.side;
  }

  /** Whoever rides right beside one of them, on that side of him, so that he cannot get over there. */
  between({ body: b }: Rival, side: -1 | 1): Rival | null {
    for (const m of this.minds) {
      const { x, z, down } = m.body;
      if (!down && (x - b.x) * side > 0 && (x - b.x) * side < 2 * APART && Math.abs(z - b.z) < LONG * 1.5) return m;
    }
    return null;
  }

  /** Who has the shortest way to that shoulder. */
  private hanger(side: -1 | 1): { next: Rival | null; score: number } {
    const { sammy, minds } = this;
    let next: Rival | null = null;
    let least = Infinity;
    for (const m of minds) {
      const { body: b } = m;
      const dz = b.z - sammy.z;
      const across = (b.x - sammy.x) * side < 0;
      const score = Math.abs(dz) + (across ? 3 : 0);
      if (m.wing || !this.hangsOn(m) || (across && dz > IN_PICTURE) || score >= least) continue;
      least = score;
      next = m;
    }
    return { next, score: least };
  }

  /** Sammy boosts. Whoever is nearest of the two at his shoulders goes with him, the other one has to let him go. */
  private answer(): void {
    const gap = ({ who }: { who: Rival | null }): number => (who?.body.act === 'ride' ? Math.abs(who.body.z - this.sammy.z) : Infinity);
    const [left, right] = this.wings;
    if (left!.who) left!.who.answers = gap(left!) <= gap(right!);
    if (right!.who) right!.who.answers = gap(right!) < gap(left!);
  }

  /** Has been left behind, and is still near enough to come up again. */
  private hangsOn({ body, passed }: Rival): boolean {
    return passed && !body.down && Math.abs(body.z - this.sammy.z) < FROM;
  }

  /** At the red light. The thumb already does everything it can do, so that nobody has to find out how while it matters. */
  private hold(h: Hands, dt: number): void {
    const { sammy, rivals } = this;
    // Here nobody makes room: he stops at his neighbour's elbow, and so does the thumb, or he would lean on him until it is green.
    let from = -Infinity;
    let to = Infinity;
    for (const b of rivals) {
      if (Math.abs(b.z - sammy.z) >= LONG) continue;
      if (b.x < sammy.x) from = Math.max(from, Math.min(sammy.x, b.x + SHOULDERS));
      else to = Math.min(to, Math.max(sammy.x, b.x - SHOULDERS));
    }
    this.steer(h, dt, from, to);
    sammy.x = clamp(sammy.x, from, to);
    sammy.lean = damp(sammy.lean, clamp(this.leans / FOR_LEAN, -1, 1), TILTS, dt);
    sammy.v = 0;
    for (const m of this.minds) m.waits(this, dt);
    this.light.step(this, h, rises, dt);
  }

  // ------------------------------------------------------------------ Sammy

  private steer(h: Hands, dt: number, from = -Infinity, to = Infinity): void {
    const { sammy } = this;
    const half = this.course.half(sammy.z) - EDGE;
    // Whatever has held him up since then, a car or somebody's shoulder, has taken that speed from him.
    const went = (sammy.x - this.stood) / dt;
    this.stood = sammy.x;
    sammy.vx = clamp(went, Math.min(0, sammy.vx), Math.max(0, sammy.vx));
    this.leans = 0;
    if (sammy.down || this.home) {
      // On the road there is nothing to steer. Afterwards the thumb counts from where he got up.
      this.keyV = 0;
      if (this.home && !sammy.down) sammy.steer(0, 1.4, 3, dt);
      else {
        if (Number.isNaN(sammy.rolls)) sammy.steer(clamp(sammy.x + sammy.knock * dt, -half, half), 99, 9, dt);
        // First he sticks to the boot of the cab for a moment.
        else sammy.steer(sammy.act === 'fall' && sammy.at < 0.4 ? sammy.x : clamp(sammy.rolls, -half, half), 5, 4.5, dt);
        this.aim = sammy.x;
      }
      return;
    }
    const want = h.turn * KEYS.most;
    this.keyV = approach(this.keyV, want, (Math.abs(want) > Math.abs(this.keyV) ? KEYS.up : KEYS.down) * dt);
    // The aim stops at the kerb: a thumb that comes back moves him at once.
    const aim = this.aim + h.slide + (this.keyV + sammy.knock * 0.5) * dt;
    this.aim = clamp(clamp(aim, sammy.x - LEAD, sammy.x + LEAD), Math.max(from, -half), Math.min(to, half));
    this.leans = sammy.swerve(this.aim, this.swerves, dt);
  }

  private ride(h: Hands, dt: number): void {
    const { sammy, tally } = this;
    this.steer(h, dt);
    this.pullUp(h.wheel, dt);

    // A push.
    if (h.boost && !sammy.down && this.phase === 'ride') {
      if (this.fuel - this.burn > 0.06) {
        if (this.burn <= 0) this.answer();
        this.burn = Math.min(this.fuel, this.burn + CELL);
        this.tally.boosts++;
      }
      else if (this.burn <= 0) this.tell({ kind: 'dry' });
    }
    if (sammy.down) this.burn = 0;
    sammy.boosting = this.burn > 0;
    if (sammy.boosting) {
      const used = Math.min(this.burn, (CELL * dt) / BURNS);
      this.burn -= used;
      this.pushed = this.t;
      this.fuel = Math.max(0, this.fuel - used);
      if (this.burn < 1e-6) this.burn = 0;
    }

    // A tap.
    if (h.swing) this.since = h.since ?? 0;
    this.tapped = h.swing ? EARLY : Math.max(0, this.tapped - dt);
    if (this.tapped > 0 && sammy.act === 'ride' && sammy.wheel < 0.3 && this.phase === 'ride') this.swing();

    if (!sammy.down) {
      const top = this.home ? this.pace : this.evening.cruise + this.lee(sammy) + (sammy.boosting ? BOOST : 0) - this.course.slope(sammy.z) * 12;
      sammy.v = damp(sammy.v, top, this.home && top < HOME ? AS_HE_DOES : sammy.v > top ? 1.1 : sammy.boosting ? 3.2 : 1.5, dt);
      tally.topSpeed = Math.max(tally.topSpeed, sammy.v);
    }
    this.roll(sammy, dt);
    this.meet(dt);
  }

  /** Metres per second that somebody is faster because another one rides in front of him and breaks the wind. */
  lee(b: Body): number {
    return this.shelter(b, LEE.wide) ? LEE.gives : 0;
  }

  /** The nearest one in front of somebody who breaks the wind, no further to the side than that. */
  shelter(b: Body, wide: number): Body | null {
    let best: Body | null = null;
    for (const o of this.riders) if (!o.down && o.z > b.z + LEE.from && o.z < (best?.z ?? b.z + LEE.to) && Math.abs(o.x - b.x) < wide) best = o;
    return best;
  }

  /** Up on the back wheel, for as long as he pulls, and over if that is too long. Behind the line it goes up by itself, once, and nobody can pull too long there. */
  private pullUp(pulls: boolean, dt: number): void {
    const { sammy, tally, home } = this;
    // A tap of another finger comes first: down goes the wheel, and he strikes.
    const wants = home ? this.pace > 5 && (pulls || (this.rolled > 0.25 && this.rolled < PROUD)) : pulls && this.tapped <= 0;
    const up = wants && sammy.act === 'ride' && sammy.y <= 0;
    if (up) {
      this.pull += dt;
      const over = home ? 0 : clamp01((this.pull - RISES) / HOLDS);
      sammy.wheel = Math.max(sammy.wheel - 6 * dt, rises(this.pull) + (1 - BALANCED) * over ** 1.7);
      if (over >= 1) {
        sammy.wheel = 1;
        this.touchDown();
        this.fall(sammy, sammy.lean < 0 ? -1 : 1);
        return;
      }
    } else {
      this.pull = 0;
      if (!sammy.down) sammy.wheel = approach(sammy.wheel, 0, 4.6 * dt);
      else if (sammy.act !== 'fall') sammy.wheel = 0;
    }
    if (sammy.down) return;
    const high = sammy.wheel > UP;
    if (high && !this.lifted) {
      this.lifted = true;
      this.wheeled = 0;
      this.tell({ kind: 'wheel', up: true, metres: 0 });
      // The others see it and cannot help it.
      const near = this.minds.filter((m) => m.body.act === 'ride' && this.seen(m.body))
        .sort((a, b) => Math.abs(a.body.z - sammy.z) - Math.abs(b.body.z - sammy.z));
      near.forEach((m, i) => {
        m.joins = 0.1 + i * JOIN;
        m.before = m.body.wheel > UP;
        // Whatever they had to settle with each other can wait.
        m.settles();
      });
    } else if (!high && this.lifted) this.touchDown();
    if (!this.lifted) return;
    this.wheeled += sammy.v * dt;
    if (home) return;
    tally.wheel += sammy.v * dt;
    if (!sammy.boosting) this.fuel = Math.min(1, this.fuel + (nerve(clamp01((this.pull - RISES) / HOLDS)) * CELL * dt) / (this.evening.special === 'wheels' ? FILLS * 0.8 : FILLS));
    if (this.t < this.feast || sammy.z < BLOCKS_FROM) return;
    let n = 1;
    let his = 0;
    for (const m of this.minds) {
      if (m.body.wheel <= UP || !this.isSeen(m.body) || m.body.z > sammy.z + NEAR_HIM) continue;
      n++;
      if (m.joins <= 0 && !m.before) his++;
    }
    if (n < BLOCK || his < HIS) return;
    this.feast = this.t + FEAST;
    tally.blocks++;
    this.fuel = Math.min(1, this.fuel + FOR_BLOCK);
    this.tell({ kind: 'block', riders: n });
  }

  /** Near enough to see him go up. */
  private seen(b: Body): boolean {
    const dz = b.z - this.sammy.z;
    return dz > -4 && dz < TOGETHER;
  }

  private touchDown(): void {
    if (!this.lifted) return;
    this.lifted = false;
    if (!this.home) this.tally.longestWheel = Math.max(this.tally.longestWheel, this.wheeled);
    this.tell({ kind: 'wheel', up: false, metres: this.wheeled });
  }

  private fall(b: Body, side: -1 | 1): void {
    b.tumble(side);
    if (b === this.sammy) {
      this.touchDown();
      this.burn = 0;
      b.boosting = false;
      for (const m of this.minds) m.beaten = 0;
      this.tally.falls++;
    }
    this.tell({ kind: 'fall', who: b.id, x: b.x, z: b.z });
  }

  // ------------------------------------------------------------------ along the street

  /** Moves somebody along, up planks and through the air. */
  private roll(b: Body, dt: number): void {
    const { course, sammy } = this;
    if (b !== sammy) {
      const dz = b.z - sammy.z;
      // Whoever has got himself together again has lost touch.
      if (b.recovers && b.his && Math.abs(dz) < SHOWN) b.drops = sammy.v - LOST - Math.max(0, dz) * GETS_GOING;
      if (b.v <= b.drops || b.act !== 'ride') b.drops = Infinity;
      // Near the kerb the picture ends right beside Sammy: whoever is thrown that way flies on to where it is wider. And where there is no room at his side, on past him.
      const ahead = Math.max(shownFrom(b.x, sammy.x), Math.abs(b.x - sammy.x) < BESIDE ? PAST : -Infinity);
      if (b.reels && !sammy.down && Math.abs(dz) < SHOWN) b.v = damp(b.v, sammy.v + clamp((Math.max(b.beside, ahead) - dz) * 3, -7, 6) + this.crowded(b) * 4, 9, dt);
      else if (!b.down && Math.min(b.drops, b.most) < b.v) b.v = Math.max(Math.min(b.drops, b.most), b.v - HARD * dt);
      else if (!b.down) b.v = damp(b.v, b.want, b.v > b.want ? (this.home ? AS_HE_DOES : 3) : b.boosting ? 3.2 : GETS_GOING, dt);
      else if (b.slides > 0 && b.thrown > 0 && Math.abs(dz) < 5) b.slides = Math.max(b.slides, sammy.v + b.thrown + clamp(ahead - dz, 0, 1) * 3);
      const half = course.half(b.z) - EDGE + (b.down ? OVER_KERB : 0);
      // First he sticks to the boot of the cab for a moment.
      const aside = !b.down ? 0 : Number.isNaN(b.rolls) ? this.roomFor(b) : b.act === 'fall' && b.at < 0.4 ? 0 : clamp((b.rolls - b.x) * 5, -4.5, 4.5);
      b.x = clamp(b.x + (b.knock + aside) * dt, -half, half);
      b.vx += b.knock;
    }
    const was = b.z;
    // The inside of a bend is the shorter way.
    b.z += (b.v * dt) / (1 - clamp(b.x * course.bend(b.z), -0.2, 0.2));
    const aside = b === sammy ? this.leans / FOR_LEAN : (b.vx + b.given) / 5.5;
    b.lean = damp(b.lean, b.down ? 0 : clamp(aside + course.bend(b.z) * b.v * 2.2, -1, 1), b === sammy ? TILTS : 15, dt);
    let plank = this.climb.get(b);
    if (!plank) {
      for (const o of this.ramps) {
        const u = (b.z - o.z) / RAMP.long;
        const far = Math.abs(b.x - o.x);
        if (u <= 0 || u >= 1 || far >= RAMP.half + WHEELS || b.y > RAMP.high * u) continue;
        // From the front, or down onto them. From the side they are a wall.
        if (far < RAMP.half + TYRE && (was <= o.z || b.y > RAMP.high * u - 0.3)) this.climb.set(b, (plank = o));
        else this.off(b, o.x, b.x < o.x ? -1 : 1, RAMP.half + girth(b, WHEELS), Math.abs(b.x0 - o.x), dt);
      }
    }
    if (plank) {
      const u = (b.z - plank.z) / RAMP.long;
      const on = Math.abs(b.x - plank.x) < RAMP.half + TYRE;
      if (u < 1 && on) {
        b.y = RAMP.high * u;
        return;
      }
      this.climb.delete(b);
      b.vy = on ? this.kick(b, plank) : 0;
      if (b === sammy && on) {
        const air = (b.vy + Math.sqrt(b.vy * b.vy + 2 * GRAVITY * b.y)) / GRAVITY;
        this.tally.longestJump = Math.max(this.tally.longestJump, air * b.v);
        this.fuel = Math.min(1, this.fuel + FOR_JUMP);
        this.tell({ kind: 'jump', metres: air * b.v });
      }
    }
    if (b.y <= 0) return;
    b.vy -= GRAVITY * b.floats * dt;
    b.y += b.vy * dt;
    if (b.y > 0) return;
    b.y = b.vy = 0;
    if (b !== sammy) return;
    this.tell({ kind: 'land' });
  }

  /** Metres per second up at the end of the planks: enough to get over what stands behind them, from its rear bumper to its front one. */
  private kick(b: Body, plank: Lying): number {
    let up = 0;
    for (const c of this.traffic.cars) {
      if (c.plan.does !== 'jump' || Math.abs(c.z - plank.z - over(c.id)) > 0.1) continue;
      for (let end = -1; end < 2; end += 2) {
        const t = (c.z + end * (c.l + BODY_L / 2) - b.z) / Math.max(5, b.v);
        up = Math.max(up, (c.h - b.y) / t + (GRAVITY * b.floats * t) / 2);
      }
    }
    return Math.max(b.v * RAMP.kick, Math.min(up, HIGHEST));
  }

  /** Two who reel in the same place had better do it one in front of the other: 1 for whoever is ahead, -1 for whoever is behind, 0 if he is alone there. */
  private crowded(b: Body): number {
    for (const o of this.rivals) if (o !== b && !o.down && Math.abs(o.x - b.x) < BESIDE && Math.abs(o.z - b.z) < 1.3) return b.z >= o.z ? 1 : -1;
    return 0;
  }

  /** Metres per second sideways at which somebody on the ground gets out of Sammy's way, but not out of the picture. */
  private roomFor(b: Body): number {
    const { sammy } = this;
    const dz = b.z - sammy.z;
    if (dz < -2.5 || dz > 16) return 0;
    const dx = b.x - sammy.x;
    const half = this.course.half(b.z);
    // To the side on which he is, unless that ends at a wall.
    const side = Math.abs(dx) < 0.5 && Math.abs(b.x) > half - 1 ? (b.x > 0 ? -1 : 1) : dx >= 0 ? 1 : -1;
    const at = onStage(b.x, dz, sammy.x, inset(dz));
    if (at !== b.x) {
      // Not if he would push somebody who rides there up to Sammy.
      for (const o of this.rivals) if (!o.down && (o.x - b.x) * (at - b.x) > 0 && Math.abs(o.x - b.x) < Math.abs(at - b.x) + SITS + WHEELS && Math.abs(o.z - b.z) < LONG) return 0;
      return clamp((at - b.x) * 7, -7, 7);
    }
    return side * clamp((Math.min(CLEAR, Math.abs(onStage(sammy.x + side * CLEAR, dz, sammy.x, inset(dz)) - sammy.x)) - Math.abs(dx)) * 9, 0, 9);
  }

  /** Everything that nobody can ride through, as it is in this step: the first `solids` of them count. */
  readonly blocks: Block[] = Array.from({ length: 96 }, () => ({ x: 0, z: 0, v: 0, long: 0, left: 0, right: 0, who: null, flown: false }));
  solids = 0;

  private block(x: number, z: number, v: number, long: number, left: number, right: number, who: Body | null = null, flown = false): void {
    const o = this.blocks[this.solids];
    if (!o) return;
    this.solids++;
    o.x = x;
    o.z = z;
    o.v = v;
    o.long = long + BODY_L;
    o.left = left;
    o.right = right;
    o.who = who;
    o.flown = flown;
  }

  /** What the others see when they look ahead. */
  private survey(): void {
    const { sammy, riders } = this;
    this.solids = 0;
    for (const c of this.traffic.cars) {
      const wide = c.w + ROOM.car;
      const door = c.acts && c.plan.does === 'door' ? DOOR_WIDE : 0;
      this.block(c.x, c.z, c.v, c.l, wide + (c.doorSide < 0 ? door : 0), wide + (c.doorSide > 0 ? door : 0), null, c.plan.does === 'jump');
    }
    for (const o of this.solidThings) {
      if (o.gone || o.z < sammy.z - 40 || o.z > sammy.z + 120) continue;
      const wide = (o.id === 'ramp' ? RAMP.half : HALF[o.id as keyof typeof HALF]) + ROOM.thing;
      const long = o.id === 'ramp' ? RAMP.long / 2 : 0.3;
      this.block(o.x, o.id === 'ramp' ? o.z + long : o.z, 0, long, wide, wide, null, o.id === 'ramp');
    }
    for (const b of riders) {
      if (b.down) {
        // All the way to where he will sit.
        const slides = b.act === 'fall' ? Math.max(0, 1 - b.at) * b.v * 0.8 : 0;
        this.block(b.x, b.z + slides / 2, 0, slides / 2 + 0.7, ROOM.sits, ROOM.sits, b);
      } else if (b.y < 0.9) {
        const wide = this.home ? ROOM.party : b === sammy ? SHOULDERS : ROOM.rider;
        this.block(b.x, b.z, b.v, BODY_L, wide, wide, b);
      }
    }
  }

  /** Who is on which planks, and who has run into which car and is still there. */
  private readonly climb = new Map<Body, Lying>();
  private readonly touch = new Map<Body, Cab>();

  /** Nothing has happened for a while: what comes next lies a good deal nearer, unless there is something in front of him anyway. */
  private offer(): void {
    const { sammy } = this;
    let next: Lying | null = null;
    for (const o of this.things) {
      if (o.id !== 'pick' || o.gone || o.z < sammy.z + 8) continue;
      if (o.z < sammy.z + DEALS) return;
      if (!next || o.z < next.z) next = o;
    }
    if (!next || sammy.z + OFFERS > this.course.length) return;
    next.z = sammy.z + OFFERS;
    this.deal(next);
  }

  /** What lies far ahead moves over to where Sammy rides, as long as it is only a dot: right in his way if he needs it, at the kerb if he does not. */
  private deal(o: Lying): void {
    const { sammy } = this;
    o.dealt = true;
    const half = this.course.half(o.z) - 0.8;
    const has = sammy.weapon;
    if (o.weapon === has) o.weapon = NEXT_ONE[o.weapon!];
    const bored = this.dull > BORED;
    const spare = has !== null && sammy.wear < 0.5 && !bored;
    const off = (noise01(o.seed * 13.7) * 2 - 1) * (bored ? 0.5 : 1.5);
    const at = spare ? (o.x < 0 ? -half : half) : clamp(sammy.x + off, -half, half);
    // Not where somebody drives over it before he is there.
    const soon = (o.z - sammy.z) / Math.max(8, sammy.v);
    o.x = nearest(at, solid('pick'), half, this.traffic.cars.filter((c) => c.z < o.z + c.l && c.z + c.v * soon > o.z - c.l - 4));
  }

  /** Sammy, and what is on the road. */
  private meet(dt: number): void {
    const { sammy } = this;
    for (const o of this.things) {
      if (o.gone) {
        o.t += dt;
        continue;
      }
      const dz = o.z - sammy.z;
      if (o.id === 'pick' && !o.dealt && dz < DEALS) this.deal(o);
      if (dz > 9 || dz < -3) continue;
      if (o.id === 'pigeons') {
        if (dz < 7.5 && Math.abs(o.x - sammy.x) < 5) o.gone = true;
        continue;
      }
      const dx = Math.abs(o.x - sammy.x);
      if (o.id === 'pick') {
        if (dx < 1 && Math.abs(dz) < 0.9 && sammy.y < 1.2 && !sammy.down) {
          o.gone = true;
          this.arm(o.weapon!);
          this.tell({ kind: 'pick', weapon: o.weapon! });
        }
        continue;
      }
    }
  }

  /** Whoever rides over something feels it, whoever he is. */
  private stumble(b: Body): void {
    if (b.y > 0.55) return;
    for (const o of this.things) {
      // With the front wheel first.
      if (o.gone || o.z - b.z > 1 || b.z - o.z > 0.6 || (b.y > 0.35 && o.id !== 'barrier')) continue;
      const far = Math.abs(o.x - b.x);
      if (o.id === 'puddle') {
        if (far < 1.2 && this.meets(o, b)) this.tell({ kind: 'splash', x: o.x, z: o.z, who: b.id, of: 'puddle' });
        continue;
      }
      if (!inTheWay(o.id) || far > HALF[o.id] + girth(b, BODY_W * 0.6) || !this.meets(o, b)) continue;
      // A hole stays where it is.
      if (o.id !== 'pothole') o.gone = true;
      if ((!b.down && (b.wheel > 0.35 || b.safe > 0)) || (b.down && o.id === 'pothole')) continue;
      this.tell({ kind: 'bump', car: o.id, x: o.x, z: o.z, who: b.id });
      if (b.down) continue;
      const [takes, keeps] = HURTS[o.id];
      b.v *= keeps;
      this.shakes(b, takes, b.x >= o.x ? 1 : -1, 1.2);
    }
  }

  /** Whether that is the first time he comes across it. */
  private meets(o: Lying, b: Body): boolean {
    const bit = 1 << this.riders.indexOf(b);
    if (o.met & bit) return false;
    o.met |= bit;
    return true;
  }

  /** Something solid takes some of his balance. Among the others that is only the end of it if Sammy has sent him there. */
  private shakes(b: Body, takes: number, side: -1 | 1, push: number): void {
    const sent = b.his && b.calm < OWN_DOING && !this.tight(b, b.v);
    if (b.hurt(b === this.sammy || sent ? takes : Math.min(takes, b.balance / 2), side, push)) return;
    if (sent) this.knocked(b);
    this.fall(b, side);
  }

  private looksHis(b: Body): boolean {
    return Math.max(Math.abs(b.x - this.sammy.x), Math.abs(b.z - this.sammy.z)) < LOOKS_HIS;
  }

  /** Sammy has knocked him off, one way or the other, or `by` somebody he has sent into him. */
  private knocked(b: Body, by?: Body): void {
    const all = (by && this.bowls.get(by)) ?? { riders: 0, slide: 0 };
    all.riders++;
    all.slide++;
    this.bowls.set(b, all);
    this.tally.knocked++;
    this.fuel = Math.min(1, this.fuel + FOR_KNOCK);
    this.minds.find((m) => m.body === b)!.fell();
  }

  /** Whoever slides because of Sammy slides into the next one: down he goes as well, and on it rolls. */
  private bowl(): void {
    for (const [a, all] of this.bowls) {
      if (a.act === 'fall' && a.at < ROLLS_ON[1] && this.phase === 'ride') {
        if (a.at < ROLLS_ON[0] || !this.shown(a)) continue;
        const wide = girth(a, HALF_OF_HIM) + HALF_OF_HIM;
        for (const b of this.rivals) {
          // Into somebody beside him or in front of him, never the other way round.
          if (b.down || b.safe > 0 || b.v > a.v || b.z < a.z - BODY_L || b.z > a.z + LONG || Math.abs(b.x - a.x) > wide || Math.abs(b.y - a.y) > 0.9 || !this.shown(b) || this.tight(b, a.v)) continue;
          const side = b.x >= a.x ? 1 : -1;
          const held = b.weapon;
          this.tell({ kind: 'hit', who: b.id, by: a.id, weapon: null, x: b.x, z: b.z, side });
          this.knocked(b, a);
          b.balance = 0;
          this.fall(b, side);
          b.takes(BOWLED);
          b.thrown = a.thrown + PASSES_ON;
          b.slides = a.v + PASSES_ON;
          a.thrown = Math.max(0, a.thrown - PASSES_ON);
          a.slides -= PASSES_ON;
          this.drops(b, held);
        }
        continue;
      }
      this.bowls.delete(a);
      if (!--all.slide && all.riders > 1) this.tell({ kind: 'bowl', riders: all.riders });
    }
  }

  /** What somebody held flies out of his hand and lands further on, for whoever comes past. */
  private drops(b: Body, held: WeaponId | null): void {
    if (!held) return;
    const { sammy } = this;
    b.take(null);
    const half = this.course.half(sammy.z + 30) - 0.9;
    this.things.push(new Lying('pick', held, clamp(lerp(sammy.x, b.x, 0.4), -half, half), sammy.z + 30, this.things.length));
  }

  /** Whether somebody is on his way who takes along whoever he touches. */
  rollsOn(b: Body): boolean {
    return this.bowls.has(b);
  }

  /** Somebody and a car: over it, beside it, or into it, and the same for everybody. */
  private squeeze(b: Body, c: Cab, dt: number): void {
    const sammy = b === this.sammy;
    const dz = c.z - b.z;
    const long = c.l + BODY_L;
    if (sammy && !c.passed && dz < -long) {
      c.passed = true;
      const gap = Math.abs(b.x - c.x) - c.wide(b.x > c.x ? 1 : -1) - BODY_W;
      if (gap < CLOSE && b.y <= 0 && !b.down && c.bumped > 2 && this.phase === 'ride') {
        this.fuel = Math.min(1, this.fuel + FOR_CLOSE);
        this.tell({ kind: 'close', x: c.x });
        if (c.n % 2 === 0) this.tell({ kind: 'horn', car: c.id, x: c.x });
      }
    }
    const side = b.x >= c.x ? 1 : -1;
    const far = Math.abs(b.x - c.x);
    if (this.touch.get(b) === c && (Math.abs(dz) > long + PARTS || far > c.wide(side) + SITS + PARTS)) this.touch.delete(b);
    if (Math.abs(dz) >= long) return;
    if (side === c.doorSide && c.door > 0) this.door(b, c, dt);
    const wide = c.w + girth(b, ELBOWS);
    if (far >= wide || b.y >= c.h) return;
    if (b.y > c.h - LIP) {
      // Nobody comes down beside it where nobody fits.
      if (far < c.w + (b.down ? SITS / 2 : 0) || this.shut(c, side)) this.carries(b, c, Math.abs(dz) - c.l, far < c.w ? 1 : LIFTS * dt);
      else this.off(b, c.x, side, wide, Math.abs(b.x0 - c.x0), dt);
      return;
    }
    const came = c.z0 - b.z0;
    const comes = came >= long - 1e-6;
    if (far <= c.w + corner(b) || (comes && this.shut(c, side))) {
      if (comes || (dz > long - 0.5 && b.v > c.v)) return this.bump(b, c, side, c.z - long);
      if (came <= 1e-6 - long) {
        // It comes from behind, and pushes him along until it stands.
        b.z = c.z + long;
        b.v = Math.max(b.v, c.v);
        return;
      }
    }
    // Beside it he cannot get in, and a corner he only grazes lets him go.
    this.off(b, c.x, side, wide, Math.abs(b.x0 - c.x0), dt);
    if (b.down || b.knock * side > -BOUNCES) return;
    this.clash(b, c);
    const back = -b.knock * 0.45;
    if (sammy) b.knock = back;
    else this.shakes(b, BUMPS, side, 0);
    b.knock = back;
  }

  /** The roof carries him, and `before` it and behind it he is still on his way up, or down again. Up to `most` metres at once. */
  private carries(b: Body, c: Cab, before: number, most: number): void {
    b.y = Math.max(b.y, Math.min(b.y + most, c.h - LIP * clamp01(before / BODY_L)));
    b.vy = Math.max(0, b.vy);
  }

  /** Between this side of it and the next car, or the kerb, nobody fits: that gap is as good as a wall. */
  private shut(c: Cab, side: -1 | 1): boolean {
    const edge = c.x * side + c.w;
    if (this.course.half(c.z) - edge < ELBOWS + EDGE - SCRAPES) return true;
    for (const o of this.traffic.cars) if (o !== c && (o.x - c.x) * side > 0 && Math.abs(o.z - c.z) < o.l + c.l + 2 * BODY_L && o.x * side - o.w - edge < 2 * ELBOWS - SCRAPES) return true;
    return false;
  }

  /** Somebody is between two cars, or between one and the kerb, or would slide in there at `v`, and could not lie there. */
  private tight(b: Body, v: number): boolean {
    let to = this.course.half(b.z) + OVER_KERB;
    let from = -to;
    for (const c of this.traffic.cars) {
      const gap = c.z - b.z;
      if (gap <= -c.l - ALONGSIDE || gap >= c.l + Math.max(ALONGSIDE, (v - c.v) * SKIDS)) continue;
      if (c.x > b.x) to = Math.min(to, c.x - c.w);
      else from = Math.max(from, c.x + c.w);
    }
    return to - from < 2 * SITS;
  }

  /** Metal, and everybody hears it: once, for as long as the two of them stay together. */
  private clash(b: Body, c: Cab, crash = false): boolean {
    if (this.touch.get(b) === c) return false;
    this.touch.set(b, c);
    c.bumped = 0;
    this.tell({ kind: 'bump', car: c.id, x: b.x, z: b.z, who: b.id, v: c.v, ...(crash ? { crash } : null) });
    return true;
  }

  /** The open door is a wall as well, but only as thick as a door. */
  private door(b: Body, c: Cab, dt: number): void {
    const at = c.z - c.l + HINGE;
    const long = BODY_L + 0.1;
    if (Math.abs(at - b.z) >= long || b.y >= c.h) return;
    const wide = c.wide(c.doorSide);
    const far = Math.abs(b.x - c.x);
    if (far >= wide + girth(b, ELBOWS)) return;
    if (b.y > c.h - LIP) this.carries(b, c, Math.abs(at - b.z) - 0.1, 1);
    else if (at - b.z0 >= long - 1e-6 && far <= wide + corner(b)) this.bump(b, c, c.doorSide, at - long);
    else this.off(b, c.x, c.doorSide, wide + girth(b, ELBOWS), Math.abs(b.x0 - c.x0), dt);
  }

  /** Out of something `wide`, softly, and never any further in than he was. */
  private off(b: Body, x: number, side: -1 | 1, wide: number, was: number, dt: number): void {
    b.x = x + side * Math.min(wide, Math.max(Math.abs(b.x - x), was) + GIVES * dt);
  }

  /** Into the back of it, at `z`. */
  private bump(b: Body, c: Cab, side: -1 | 1, z: number): void {
    const sammy = b === this.sammy;
    const own = b.his && b.calm < OWN_DOING;
    const faster = b.v - c.v;
    b.z = Math.min(b.z, z);
    // Whoever has braked tucks in, and fresh from a fall he only bounces off. And right beside Sammy nobody goes down whom he has not struck, or it would look as if he had.
    if (!sammy && (faster < (b.reels ? 1 : TUCKS) || (!own && !b.down && (this.t - this.near[this.rivals.indexOf(b)]! < PUSHED || this.looksHis(b))))) return void (b.v = Math.min(b.v, c.v));
    if (b.safe > 0) return void (b.v = Math.min(b.v, c.v));
    const fresh = this.clash(b, c, sammy && !b.down);
    if (b.down) {
      // There his slide ends.
      b.v = b.slides = c.v;
      b.thrown = 0;
      return;
    }
    // Between two of them there is no room to lie down: he only bounces off.
    if (!sammy && this.traffic.cars.some((o) => o !== c && Math.abs(o.z - b.z) < o.l + ALONGSIDE && Math.abs(o.x - b.x) < o.w + SITS)) {
      b.v = Math.min(b.v, c.v);
      if (fresh) b.hurt(Math.min(BUMPS, b.balance / 2), side, 0);
      return;
    }
    if (sammy && fresh) this.tell({ kind: 'horn', car: c.id, x: c.x });
    if (!sammy && own) this.knocked(b);
    b.balance = 0;
    this.fall(b, side);
    if (sammy) b.v = c.v * 0.6;
    else b.splats(c.v);
    // He gets up beside it, where the road is free, and not in front of the same bumper or the same door again.
    const half = this.course.half(b.z) - EDGE;
    const past = (s: -1 | 1): number => c.x + s * (c.wide(s) + 0.9);
    const far = (s: -1 | 1): number => (Math.abs(past(s)) < half ? Math.abs(past(s) - b.x) : Infinity);
    b.rolls = past(far(-1) < far(1) ? -1 : 1);
  }

  /** How far somebody gets to the side at once: not over the kerb, and not into a car beside him. */
  private free(b: Body, x: number): number {
    const half = this.course.half(b.z) - EDGE + (b.down ? OVER_KERB : 0);
    let to = clamp(x, Math.min(b.x, -half), Math.max(b.x, half));
    for (const c of this.traffic.cars) {
      const at = b.x - c.x;
      if (Math.abs(c.z - b.z) >= c.l + BODY_L || b.y >= c.h || (b.y > c.h - LIP && Math.abs(at) < c.w)) continue;
      const side = at >= 0 ? 1 : -1;
      // An open door is as solid as the rest of it.
      const wide = (Math.abs(c.z - c.l + HINGE - b.z) < BODY_L + 0.1 ? c.wide(side) : c.w) + girth(b, ELBOWS);
      to = at >= 0 ? Math.max(to, c.x + Math.min(at, wide)) : Math.min(to, c.x + Math.max(at, -wide));
    }
    for (const o of this.ramps) {
      const u = (b.z - o.z) / RAMP.long;
      if (u <= 0 || u >= 1 || b.y >= RAMP.high * u) continue;
      const wide = RAMP.half + girth(b, WHEELS);
      const at = b.x - o.x;
      to = at >= 0 ? Math.max(to, o.x + Math.min(at, wide)) : Math.min(to, o.x + Math.max(at, -wide));
    }
    return to;
  }

  /** Nobody rides through anybody else, and nobody over whoever lies there. */
  private apart(dt: number): void {
    const { riders, rivals, sammy } = this;
    for (const b of riders) b.given = b.x;
    // They hear Sammy coming, and make room for him before he is there: hardly faster than he swings over, or it would look as if he had thrown them there.
    for (const b of rivals) {
      const dz = b.z - sammy.z;
      const side = b.x >= sammy.x ? 1 : -1;
      const near = SHOULDERS * (1 - (dz - LONG) / WEDGE) - (b.x - sammy.x) * side;
      if (dz > LONG && near > 0 && !b.down && !sammy.down && Math.abs(b.y - sammy.y) < 0.9) b.x = this.free(b, b.x + side * Math.min(near, Math.max(0, MAKES_ROOM - b.vx * side) * dt));
    }
    // And again, as whoever gets out of somebody's way may get into somebody else's. If there are too many between Sammy and the kerb, he has to give way as well.
    const n = riders.length;
    let moved = false;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) moved = this.shoulder(riders[i]!, riders[j]!, dt, false) || moved;
    for (let round = 0; moved && round < ROUNDS; round++) {
      moved = false;
      for (let i = n - 1; i >= 0; i--) for (let j = n - 1; j > i; j--) moved = this.shoulder(riders[i]!, riders[j]!, round === 0 ? dt : 0, true) || moved;
    }
    for (const b of riders) b.given = (b.x - b.given) / dt;
  }

  /** Two of them in the same place. Whoever is shouldered gives way, and Sammy only if the other one cannot. */
  private shoulder(a: Body, b: Body, dt: number, again: boolean): boolean {
    const { sammy } = this;
    const dz = b.z - a.z;
    const lies = a.down || b.down;
    // Behind the line each of them has a place of his own, and nobody holds up anybody else who still has to get to his.
    if (Math.abs(dz) >= LONG || (this.home && a !== sammy && !lies)) return false;
    const wide = lies ? Math.max(SHOULDERS, girth(a, WHEELS) + girth(b, WHEELS)) : SHOULDERS;
    const beside = Math.abs(b.z0 - a.z0) < LONG - 1e-6;
    const had = b.x0 - a.x0;
    const side = (beside ? had : b.x - a.x) >= 0 ? 1 : -1;
    const far = (b.x - a.x) * side;
    if (far >= wide || Math.abs(a.y - b.y) > (lies ? 1 : 1.5)) return false;
    const front = dz >= 0 ? b : a;
    const rear = dz >= 0 ? a : b;
    // Whoever comes from right behind stays there. Only Sammy gets through.
    if (rear !== sammy && !beside && far < wide - 0.25) {
      rear.z = front.z - LONG;
      // And gives him a push.
      const pushes = Math.max(0, rear.v - front.v) * (front === sammy ? 1 : 0.5);
      rear.v -= pushes;
      if (front !== sammy) front.v += pushes;
      return true;
    }
    // Out of there, softly, and never any closer than they were.
    const gives = again ? (a === sammy ? FIRST : 0) : a.act === 'sit' || b.act === 'sit' ? GIVES / 2 : GIVES;
    const step = Math.min(wide, Math.max(far, beside ? Math.abs(had) : 0) + gives * dt) - far;
    if (step > 0) {
      // Whoever sits on the road moves only if whoever rides cannot, be it for the kerb or for somebody between him and the kerb.
      // They make room for Sammy, and if there is none left they share, or he would only be pushed to and fro between two of them.
      const mine = a === sammy ? (again ? 0.5 : 0) : again || a.down === b.down ? 0.5 : a.down ? 0 : 1;
      const from = a.x;
      a.x = this.free(a, a.x - side * step * mine);
      const to = b.x + side * (step - Math.abs(a.x - from));
      b.x = this.free(b, to);
      a.x = this.free(a, a.x - side * Math.abs(to - b.x));
      if (a === sammy && a.x !== from) this.aim = a.x;
    }
    // Not enough room for two: one of them goes first.
    if (wide - Math.abs(b.x - a.x) < CLOSELY && (!again || wide - far < CLOSELY)) return step > 0;
    // Not into the back of a car.
    const shut = this.traffic.cars.some((c) => c.z > front.z && c.z - front.z < c.l + BODY_L + 1 && Math.abs(c.x - front.x) < c.w + girth(front, WHEELS));
    if (rear === sammy && again && !beside && (!shut || far < wide - CORNERS)) {
      // Whoever cannot get out of Sammy's way slides along in front of him. If that is a car, it is he who has to wait.
      if (shut) {
        sammy.z = Math.min(sammy.z, front.z - LONG);
        sammy.v = Math.min(sammy.v, front.v);
        return true;
      }
      front.z = Math.max(front.z, sammy.z + LONG);
      front.v = Math.max(front.v, sammy.v);
      return true;
    }
    if (again) return step > 0;
    const along = Math.min(LONG - Math.abs(dz), FIRST * dt);
    const goes = shut || front === sammy ? 0 : rear === sammy ? 1 : 0.5;
    front.z += along * goes;
    rear.z -= along * (1 - goes);
    // Whoever is behind waits until the other one is past, or he would catch up with him as fast as they get apart.
    if (rear !== sammy) rear.v = Math.min(rear.v, Math.max(0, front.v - LETS_PAST));
    return true;
  }

  // ------------------------------------------------------------------ elbows

  /** Metres to the side that somebody reaches with what he holds. */
  reachOf(b: Body): number {
    const a = armOf(b.weapon);
    return a.thrown ? SHOVE.reach : a.reach;
  }

  /** Whom an arm reaches now. That is a promise: a tap now hits him, unless there is something to throw in that hand. */
  reaches(r: Rider): boolean {
    const b = this.rivals.find((o) => o === r);
    return b !== undefined && this.beside(this.sammy, b, this.reachOf(this.sammy));
  }

  /** Beside somebody: close enough along the street for an arm. `more`: metres that are forgiven. */
  private beside(by: Body, b: Body, reach: number, more: { along: number; aside: number } = EXACT): boolean {
    const dz = b.z - by.z;
    const fore = (by === this.sammy ? LUNGE : FORE) + more.along;
    return !b.down && b.safe <= 0 && b.act !== 'eat' && dz < fore && dz > -AFT - more.along && Math.abs(b.x - by.x) <= reach + more.aside && Math.abs(b.y - by.y) < 1.2;
  }

  /** Sammy strikes at whoever is there. Whoever is about to hit him comes first. */
  private swing(): void {
    const { sammy } = this;
    const { weapon } = sammy;
    this.tapped = 0;
    // What he would throw goes straight to whoever is about to strike him.
    const foe = weapon && ARMS[weapon].thrown ? this.rivals.find((b) => b.winding && this.beside(sammy, b, this.reachOf(sammy))) : undefined;
    this.threw = weapon !== null && ARMS[weapon].thrown && !foe;
    if (this.threw) {
      const w = weapon as 'balloon' | 'linzer';
      this.shots.push(new Thrown(w, sammy));
      this.wearOut();
      sammy.swing(sammy.side);
      this.tell({ kind: 'swing', who: 'sammy', weapon: w });
      return;
    }
    const reach = this.reachOf(sammy);
    let best: Body | null = null;
    let far = Infinity;
    for (const b of this.rivals) {
      if (b.down || Math.abs(b.z - sammy.z) >= 6) continue;
      // Whoever an arm reaches, and rather somebody new than whoever is still busy with the last one.
      const d = Math.abs(b.x - sammy.x) + Math.abs(b.z - sammy.z) * 0.6 - (b.winding ? 2 : 0) - (this.beside(sammy, b, reach) ? 3 : 0) + (b.reels ? 4 : 0);
      if (d >= far) continue;
      far = d;
      best = b;
    }
    this.mark = best && this.beside(sammy, best, reach) ? best : null;
    sammy.swing(best ? (best.x >= sammy.x ? 1 : -1) : sammy.side === 1 ? -1 : 1);
    // It is a matter of hundredths then, and the thumb was there first.
    if (this.mark?.winding) sammy.hurries(this.since);
    this.tell({ kind: 'swing', who: 'sammy', weapon });
  }

  private wearOut(): void {
    const { sammy } = this;
    const { weapon } = sammy;
    if (!weapon) return;
    const { uses, whole } = ARMS[weapon];
    sammy.used++;
    // Whatever breaks is half as long at once.
    sammy.wear = Math.min(1, Math.max(whole > 1 ? 0.5 : 0, sammy.used / uses));
    if (sammy.used < uses) return;
    sammy.take(null);
    this.tell({ kind: 'broke', weapon });
  }

  /** The hand comes down. */
  private strike(by: Body): void {
    const { sammy, tally } = this;
    const reach = this.reachOf(by);
    if (by !== sammy) {
      const mind = this.minds.find((m) => m.body === by)!;
      this.tell({ kind: 'swing', who: by.id, weapon: by.weapon });
      const foe = mind.settles();
      if (foe) {
        if (!this.beside(by, foe, reach, MEANT) || this.looksHis(foe)) return this.misses(by);
        this.blow(by, foe, Math.min(AMONG, foe.balance / 2), 0, by.weapon === 'linzer' ? null : by.weapon);
        if (by.weapon === 'fish') foe.woozy = 1.6;
        this.sore = this.minds.find((m) => m.body === foe)!;
        return;
      }
      if (!this.beside(by, sammy, reach) || (sammy.x >= by.x ? 1 : -1) !== by.side || sammy.y > 0.3) return this.misses(by);
      const arm = armOf(by.weapon);
      // Whoever has nothing in his hand and catches Sammy in mid-swing, or before his arm has come to rest again, has something now.
      const loot = !by.weapon && sammy.spent ? sammy.weapon : null;
      const take = (arm.thrown ? SHOVE.take : arm.take) * by.force * mind.who.force * TENDER * (0.65 + 0.75 * this.evening.wild);
      this.blow(by, sammy, Math.min(HARDEST, take), arm.push * 0.8, by.weapon === 'linzer' ? null : by.weapon);
      mind.greeted();
      if (loot) {
        sammy.take(null);
        by.take(loot);
        mind.bare = 0;
        this.tell({ kind: 'snatch', who: by.id, weapon: loot });
      }
      return;
    }
    if (this.threw) return;
    const { mark } = this;
    // Whoever is still about to strike has it now. Once his hand has come down, an empty one has to do.
    if (sammy.weapon && ARMS[sammy.weapon].thrown && mark?.winding && this.beside(sammy, mark, reach, MEANT)) return this.hands(sammy.weapon as Shot['weapon'], mark);
    const weapon = sammy.weapon && ARMS[sammy.weapon].thrown ? null : sammy.weapon;
    const arm = armOf(weapon);
    const take = arm.take * (sammy.used ? 1 : arm.whole);
    let hits = 0;
    let best = mark && this.beside(sammy, mark, reach, MEANT) ? mark : null;
    for (const b of this.rivals) {
      if (b === mark || !this.beside(sammy, b, reach)) continue;
      const side = b.x >= sammy.x ? 1 : -1;
      if (weapon === 'noodle') {
        hits++;
        this.knock(b, take, arm.push, weapon);
      } else if (best !== mark && (side === sammy.side || Math.abs(b.x - sammy.x) < IN_LINE) && (!best || Math.abs(b.z - sammy.z) < Math.abs(best.z - sammy.z))) best = b;
    }
    if (best) {
      hits++;
      // An empty hand is always the one on the side of the other one.
      if (!weapon) sammy.side = best.x >= sammy.x ? 1 : -1;
      this.knock(best, take, arm.push, weapon);
    }
    if (!hits) return this.misses(sammy);
    tally.hits += hits;
    if (sammy.weapon === weapon) this.wearOut();
  }

  /** From hand to hand: the balloon bursts on him, and whoever is handed a linzer has made a friend in the last moment. */
  private hands(w: Shot['weapon'], b: Body): void {
    this.wearOut();
    this.reached(w, b, b.x, b.z);
  }

  /** What was thrown, or handed over, has got to somebody. */
  private reached(w: Shot['weapon'], b: Body, x: number, z: number): void {
    if (w === 'linzer') {
      b.eat();
      const mind = this.minds.find((m) => m.body === b)!;
      mind.friend = true;
      mind.greeted();
      this.tell({ kind: 'catch', who: b.id });
      return;
    }
    this.tell({ kind: 'splash', x, z, who: b.id, of: 'balloon' });
    this.tally.hits++;
    this.knock(b, ARMS.balloon.take, ARMS.balloon.push, 'balloon');
  }

  /** The hand has come down on nobody. With somebody just out of its reach that is all there is to it, whoever strikes. */
  private misses(by: Body): void {
    const reach = this.reachOf(by) + NEARLY.aside;
    const fore = (by === this.sammy ? LUNGE : FORE) + NEARLY.along;
    if (this.riders.some((b) => b !== by && Math.abs(b.x - by.x) < reach && b.z - by.z < fore && by.z - b.z < AFT + NEARLY.along)) return;
    by.misses();
    this.tell({ kind: 'miss', who: by.id });
  }

  /** Sammy hits one of them. */
  private knock(b: Body, take: number, push: number, weapon: WeaponId | null): void {
    const { sammy } = this;
    const mind = this.minds.find((m) => m.body === b)!;
    // Whoever had lifted a hand loses what was in it, and feels it more: that was worth waiting for. Out of a wet one it only slips.
    const quicker = b.winding && sammy.force === 1;
    const loot = quicker && weapon !== 'balloon' ? b.weapon : null;
    const held = b.weapon;
    this.blow(sammy, b, take * sammy.force * mind.who.tough * (b.reels ? AGAIN : quicker ? QUICKER.takes : 1), push * sammy.force, weapon, quicker);
    if (quicker) this.fuel = Math.min(1, this.fuel + QUICKER.fills);
    if (weapon === 'fish' && !b.down) b.woozy = 3.2;
    mind.owes = OWES;
    if (loot) {
      b.take(null);
      mind.bare = 14;
      mind.greeted();
      this.arm(loot);
      this.tally.steals++;
      this.tell({ kind: 'steal' });
    } else if (b.down || quicker) this.drops(b, held);
  }

  /** Something new in Sammy's hand. */
  private arm(w: WeaponId): void {
    this.sammy.take(w);
    if (!this.tally.held.includes(w)) this.tally.held.push(w);
  }

  bell(who: RiderId): void {
    this.tell({ kind: 'bell', who });
  }

  /** Whoever is about to get past Sammy from behind says so, whoever he is. Whoever only rides along beside him does not. */
  private ring(dt: number): void {
    const { sammy } = this;
    this.hush = Math.max(0, this.hush - dt);
    if (this.phase !== 'ride') return;
    for (const m of this.minds) {
      const { body: b } = m;
      const dz = b.z - sammy.z;
      if (dz > 0 || dz < RINGS_AGAIN || b.down) m.rang = false;
      else if (!m.rang && this.hush <= 0 && b.v - sammy.v > PASSES && -dz < (b.v - sammy.v) * RINGS) {
        m.rang = true;
        this.hush = HUSH;
        this.bell(b.id);
      }
    }
  }

  private blow(by: Body, b: Body, take: number, push: number, weapon: WeaponId | null, quicker = false): void {
    // Whoever rides nearly in line with him goes the way of what he swings, and not through it.
    const along = weapon !== null && !ARMS[weapon].thrown && by.act === 'swing' && Math.abs(b.x - by.x) < IN_LINE;
    const side = along ? by.side : b.x >= by.x ? 1 : -1;
    const gag = GAGS[weapon ?? 'shove'];
    // Where there is no room to lie down he stays on, just so.
    const stands = b.hurt(b !== this.sammy && this.tight(b, Math.max(b.v, by.v) + gag.slides) ? Math.min(take, b.balance * 0.9) : take, side, push);
    if (b === this.sammy) this.touchDown();
    b.wheel = Math.min(b.wheel, 0.3);
    if (b === this.sammy) {
      b.v = Math.max(0, b.v - SMARTS);
      if (this.phase === 'ride') this.fuel = Math.max(0, this.fuel - QUICKER.fills);
    } else b.v = Math.max(0, Math.min(b.v, by.v) - by.force * (BRAKES + gag.stops + DROPS * clamp(b.z - by.z, 0, DROPS_TO)));
    // Sammy feels it himself. The others stand, or it would look as if he had struck them.
    if (by === this.sammy) by.knock -= side * gag.kicks;
    this.tell({ kind: 'hit', who: b.id, by: by.id, weapon, x: b.x, z: b.z, side, quicker });
    if (stands) {
      if (b !== this.sammy) b.takes(gag.stands, by === this.sammy && by.force > FEEBLE ? undefined : b.z - this.sammy.z);
      return;
    }
    if (by === this.sammy) this.knocked(b);
    this.fall(b, side);
    if (by !== this.sammy) return;
    b.takes(gag.falls);
    b.thrown = gag.slides;
    b.slides = Math.max(b.v, b.z - by.z < 6 ? by.v + b.thrown : 0);
  }

  private fly(dt: number): void {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]!;
      s.step(dt);
      const c = this.traffic.cars.find((o) => s.y < o.h && Math.abs(s.x - o.x) < o.w && Math.abs(s.z - o.z) < o.l);
      const to = c ? undefined : this.rivals.find((b) => Math.abs(b.x - s.x) < THROW.body + THROW.wide && Math.abs(b.z - s.z) < THROW.deep && s.y > b.y && s.y < b.y + (b.down ? THROW.sits : THROW.tall));
      if (!c && !to && s.y > 0) continue;
      this.shots.splice(i, 1);
      if (c) this.stops(s, c);
      else if (!to || to.down) this.tell(s.weapon === 'balloon' ? { kind: 'splash', x: s.x, z: s.z, of: 'balloon' } : { kind: 'crumbs', x: s.x, y: s.y, z: s.z });
      else this.reached(s.weapon, to, s.x, s.z);
    }
  }

  /** A car is in the way of what somebody has thrown. Water bursts on it, a linzer drops behind it, and whoever comes past may have it. */
  private stops(s: Thrown, c: Cab): void {
    const z = c.z - c.l;
    c.bumped = 0;
    if (s.weapon === 'balloon') return this.tell({ kind: 'splash', x: s.x, z, of: 'balloon' });
    const half = this.course.half(z) - 0.8;
    const o = new Lying('pick', 'linzer', clamp(s.x, -half, half), z - 1, this.things.length);
    o.dealt = true;
    this.things.push(o);
  }

  // ------------------------------------------------------------------ who is where

  private count(): void {
    const { sammy, rivals, front, course, mindOf } = this;
    const near = clamp01((course.length - sammy.z) / TO_THE_LINE);
    for (let i = 0; i < rivals.length; i++) {
      const b = rivals[i]!;
      const d = b.z - sammy.z;
      const mind = mindOf[i]!;
      // Whoever lies on the road or has just been struck is not ahead of anybody, however far he slides, not even on the line.
      const beaten = b.down ? d < SLIDES : b.reels && b.his && d < SHOWN;
      if (d < -PLAY * near || beaten) {
        if (front[i] && ((b.his && b.calm < OWN_DOING) || this.t - this.pushed < OWN_DOING)) mind.beaten = BEATEN;
        front[i] = false;
      } else if (d > (mind.beaten > 0 ? RETURNS : PLAY) * near) front[i] = true;
      if (!b.home && !beaten && !b.down && b.z >= course.length) b.home = ++this.arrived;
    }
    if (this.phase !== 'ride') return;
    const { host } = this;
    const before = this.place;
    let n = 1;
    for (const f of front) if (f) n++;
    this.place = n;
    if (host) {
      this.lead = sammy.z - host.z;
      this.beaten = !front[rivals.indexOf(host)];
    }
    if (sammy.z >= course.length) {
      // On the line only what is in front counts.
      this.place = sammy.home = 1 + this.arrived;
      this.arrived++;
      if (host) {
        this.beaten = !host.home;
        // Whoever has just been struck may slide over the line beside him, and is behind him all the same.
        if (this.beaten) this.lead = Math.max(0, this.lead);
      }
      const first = this.made ? undefined : (host ?? rivals.find((b) => b.home === this.evening.needs));
      if (first) this.short = { who: first.id, by: first.z - sammy.z };
      this.phase = 'home';
      this.tell({ kind: 'finish' });
      const best = host ?? first;
      Rival.lineUp(this, mindOf.slice().sort((a, b) => (a.body.home || 99) - (b.body.home || 99) || b.body.z - a.body.z), best && mindOf[rivals.indexOf(best)]);
    }
    if (this.place !== before) {
      if (this.place < before) this.tally.passed += before - this.place;
      this.tell({ kind: 'place', now: this.place, before });
    }
    const id = course.sectionAt(sammy.z);
    if (id !== this.section && this.phase === 'ride') {
      this.section = id;
      this.tell({ kind: 'section', id });
    }
  }

  private section: SectionId = 'harlem';
}

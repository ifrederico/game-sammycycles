import { Rng, hash2, noise01 } from '../utils/Random.ts';
import { clamp, damp, lerp, TAU } from '../utils/Math.ts';
import { BACK, cameraOf, type RiderId, type WeaponId } from './Contract.ts';
import type { Body } from './Body.ts';
import type { Evening } from './Evening.ts';
import type { RideOut } from './RideOut.ts';
import { look, type Way } from './Way.ts';
import { SHOVE } from './Weapons.ts';

/** What somebody is like on the road, every evening. */
export interface Character {
  /** 0 = never lifts a hand, 1 = whenever he can. */
  readonly temper: number;
  /** Share of a blow that Sammy gets from them, and that they get from him. */
  readonly force: number;
  readonly tough: number;
  /** Where they like to ride, from the left kerb to the right one, and how far they weave, in metres. */
  readonly lane: number;
  readonly weave: number;
  /** How often they go up on the back wheel just for fun. */
  readonly up: number;
  /** Moves in front of whoever comes from behind. */
  readonly guards: number;
  /** What they would never leave at home. */
  readonly likes: WeaponId | null;
  /** While the light is red: a foot on the road, a little back and forth, or on the pedals without moving. And seconds after green until they have noticed. */
  readonly waits: 'foot' | 'rolls' | 'stands';
  readonly late: number;
}
type Name = Exclude<RiderId, 'sammy'>;

export const CAST: Readonly<Record<Name, Character>> = {
  kid1: { temper: 0.15, force: 0.5, tough: 1.2, lane: 0.2, weave: 1.6, up: 0.8, guards: 0, likes: null, waits: 'rolls', late: 0 },
  kid2: { temper: 0.15, force: 0.5, tough: 1.25, lane: -0.1, weave: 1.5, up: 0.7, guards: 0, likes: null, waits: 'foot', late: 0.22 },
  kid3: { temper: 0.12, force: 0.5, tough: 1.3, lane: 0.1, weave: 1.6, up: 0.75, guards: 0, likes: null, waits: 'foot', late: 0.1 },
  kid4: { temper: 0.12, force: 0.5, tough: 1.35, lane: 0.3, weave: 1.5, up: 0.7, guards: 0, likes: null, waits: 'rolls', late: 0.16 },
  boom: { temper: 0.45, force: 0.7, tough: 0.8, lane: -0.4, weave: 0.2, up: 0, guards: 0.5, likes: null, waits: 'foot', late: 0.42 },
  hotdog: { temper: 0.65, force: 0.8, tough: 1, lane: 0.5, weave: 0.7, up: 0.1, guards: 0, likes: 'noodle', waits: 'foot', late: 0.34 },
  nana: { temper: 0.85, force: 1.5, tough: 0.6, lane: -0.3, weave: 0.1, up: 0, guards: 0.2, likes: 'umbrella', waits: 'foot', late: 0.06 },
  suit: { temper: 0.7, force: 0.9, tough: 1, lane: 0.6, weave: 0.3, up: 0, guards: 0, likes: 'paper', waits: 'foot', late: 0.12 },
  liberty: { temper: 0.65, force: 1, tough: 0.9, lane: -0.5, weave: 0.2, up: 0.1, guards: 0.3, likes: 'fish', waits: 'foot', late: 0.48 },
  chef: { temper: 0.85, force: 1.1, tough: 0.8, lane: 0, weave: 0.2, up: 0, guards: 1, likes: 'bread', waits: 'foot', late: 0.28 },
  turbo: { temper: 0.45, force: 0.9, tough: 0.9, lane: 0, weave: 0.4, up: 0.15, guards: 0.4, likes: null, waits: 'stands', late: 0 },
};
/** From here on somebody is one for a fight. */
const ROUGH = 0.4;

/** Where somebody is tonight. */
export interface Seat {
  readonly id: Name;
  /** Metres ahead of Sammy at the red light, and where across the street, -1..1. */
  readonly from: number;
  readonly side: number;
  /** Metres from the start at which a good ride gets past them. */
  readonly caught: number;
  /** Who rides together with whom. */
  readonly bunch: number;
  readonly brings: WeaponId | null;
}

/** At the light, one behind the other. */
const SPOTS: readonly (readonly [from: number, side: number])[] = [
  [3.4, 0.42], [4.6, -0.45], [6.4, 0.1], [8.6, 0.6], [10, -0.55], [12, 0.2], [13.6, -0.25], [15.6, 0.55], [17.4, -0.5], [19.4, 0.15], [22, -0.1],
];
/** Whoever's evening it is waits right beside Sammy, and nobody else at that corner. And share of the others who have brought what he likes. */
const WELCOME = [0.3, 0.23] as const;
const HIS = 0.5;
const CAUGHT = [140, 300, 475, 640, 825, 1000, 1175, 1365, 1560, 1770, 2080] as const;
/** Three loose bunches, and the one to beat. */
const BUNCHES = [[4, 3, 3, 1], [3, 4, 3, 1], [3, 3, 4, 1], [4, 4, 2, 1]] as const;
/** Who likes to be in front. */
const LEADS: Readonly<Partial<Record<Name, number>>> = { turbo: 5, liberty: 1.5, chef: 1.5, suit: 1, kid1: 1 };
const SWUNG = ['paper', 'bread', 'umbrella', 'fish', 'noodle'] as const;
const MARKET = ['fish', 'bread', 'noodle'] as const;

/** Tonight's crew, from the one Sammy catches first to the one he catches last: friends at the back, fighters further on. */
export const crew = (e: Evening): readonly Seat[] => {
  const r = new Rng(e.seed).fork(5);
  const names = Object.keys(CAST) as Name[];
  const leader = e.host ? e.host.id : e.n === 1 ? 'turbo' : r.weighted(names, (id) => LEADS[id] ?? 0);
  const mixed = e.n === 1 ? 0.4 : 0.85;
  const row = names.filter((id) => id !== leader).map((id) => ({ id, at: CAST[id].temper + mixed * r.next() })).sort((a, b) => a.at - b.at).map((o) => o.id);
  // One of the first three is good for an elbow, or nothing would happen until the park.
  const first = row.findIndex((id) => CAST[id].temper >= ROUGH);
  if (first > 2) row.splice(2, 0, ...row.splice(first, 1));
  const sizes = r.pick(BUNCHES);
  const greeter = row.findIndex((id) => CAST[id].temper >= ROUGH);
  return [...row, leader].map((id, i): Seat => {
    const { temper, likes } = CAST[id];
    // Whoever says hello has something in his hand that one can take from him.
    const armed = r.chance(temper >= ROUGH ? 0.5 + 0.5 * e.wild : 0.4 * e.wild) || e.special === 'market' || i === greeter;
    const what = e.host && (id === e.host.id || r.chance(HIS)) ? e.host.brings : e.special === 'market' ? r.pick(MARKET) : likes && r.chance(0.65) ? likes : r.pick(SWUNG);
    let bunch = 0;
    for (let k = i; k >= sizes[bunch]!; bunch++) k -= sizes[bunch]!;
    const [from, side] = id === e.host?.id ? WELCOME : SPOTS[e.host ? i + 1 : i]!;
    return { id, from, side, caught: CAUGHT[i]!, bunch, brings: armed ? what : null };
  });
};

/** Places that every metre ahead of a good ride or behind it is worth, from the light on. */
const WORTH = 0.02;
/**
 * From here on it is a race. Until then they are arranged round Sammy, from now on everybody rides to the river on his own legs: whatever Sammy wins or
 * loses there is his own doing. Nobody waits for him any more, not even when he falls, and nobody he has left is drawn after him.
 */
export const RACE = 1950;
/** The bunch that is the leader alone. */
const LEADER = 3;
/** From the last corner on the leader and those behind him are one bunch. */
const CORNER = 1660;

/**
 * How many of the eleven a ride like this has earned to leave behind by now, in parts of a rider. Whoever rides like a good rider gets
 * past each of them at his own metre; better riders sooner, others later, or not at all. `form`: metres he is ahead of such a ride.
 */
export const earned = (z: number, form: number): number => {
  let i = 0;
  while (i < CAUGHT.length && CAUGHT[i]! <= z) i++;
  const from = i ? CAUGHT[i - 1]! : 0;
  const plan = i + (i < CAUGHT.length ? (z - from) / (CAUGHT[i]! - from) : 0);
  return clamp(plan + form * WORTH, -1, CAUGHT.length + 1);
};

/** Metres from one to the next of a bunch in front of Sammy, and from one bunch to the next. */
const NEXT = 3.4;
const BETWEEN = 10;
/** Whoever he has passed stays behind him, just out of the picture: metres to the first, and from there to the next. */
const BEHIND = 3.6;
const THEN = 1.5;
/** Whoever waits for him: metres to the first of them, and from there to the next. */
const FRIEND = { first: 2.4, next: 2.6 } as const;
/** At his shoulders: metres back on the left and on the right, and how much faster than usual they come up there. */
const SHOULDER = { left: 0.8, right: 1.4 } as const;
/**
 * Whoever is one too many at his side gets out of there so many metres per second faster or slower, until there are so many metres between them, and more if somebody comes
 * to see him: nobody rides up to him through somebody else. And how far his side goes.
 */
const LETS_IN = 3.5;
const ABREAST = 3;
const FOR_GUESTS = 4.6;
const SIDE = 4;
/** Whoever comes off his bicycle needs so much room on either side, over so many metres in front of him and behind him, and goes on to the side for so many seconds. */
const CLEAR = 2.3;
const TUMBLES = 3;
const SLIDES_ON = 0.12;
/** Metres behind Sammy from which whoever says hello can already reach him. */
const REACHES = -1.1;
const CLINGS = 7;
/** So much faster or slower at most than Sammy usually is, to be where he belongs, and a little slower still when he has lost sight of them: they let it roll, and nobody ever stops. */
const HURRY = 3;
const EASY = 2.4;
const WAITS = 2.5;
/** In the race: metres per second by which somebody is faster or slower tonight than his place in the bunch says, and for a moment. */
const BREATH = 0.3;
const WAVERS = 0.4;
/**
 * And everybody has one sprint left for it, as fast and as long as three of Sammy's own, which is all he can have, too: metres per second, seconds, and the metres of the race in which it begins, each of
 * them somewhere else. Where that is has been settled at the light. Nobody looks at Sammy for it.
 */
const SPURT = { by: 5.6, lasts: 3.45, from: 0, to: 180 } as const;
/** Places somebody loses when he has been knocked off, for good: the time he lies there, like Sammy. And seconds until he has found something new to swing. */
const LOSES = 1;
const FINDS = 22;
/** Seconds somebody stays behind whom Sammy has got past by a blow or a push: what he takes himself is his for a while. */
export const BEATEN = 6;
/** The fastest anybody goes to catch up with Sammy, as a share of his usual speed. */
const HUNTS = 1.42;
/**
 * Whoever rides up to Sammy ends handlebar to handlebar with him, a hand in front, where one sees all of him. So long he tries to get there, and so long he stays: a
 * thumb has to find him first. After a moment he lifts a hand, if that is what he has come for, and that moment gets shorter evening by evening: whoever is quicker
 * gets the better of him.
 */
const LEVEL_WITH = 0.35;
const NEARLY = 1.1;
const TRIES = 5;
const HELLO = 9;
const WITH_HIM = [2.3, 3.1] as const;
const SIZES_UP = [1.1, 0.5] as const;
/** Seconds without anything happening after which whoever only keeps him company lifts a hand, or rides on: that is something, too. And seconds he takes for it at most. */
const ENOUGH = 5.5;
const GOES = 2.5;
/** Metres in front of Sammy or behind him within which he can only be on the side on which he is. */
export const CROSSES = 2.6;
/** And what is left of that after his blow. */
const DONE = 0.45;
/** Whoever has come from the front lets Sammy past then, and whoever has come from behind rides on past him: metres in front of him where that ends. */
const PASSED = -1.3;
const PASSES = 2.7;
/** Metres in front of Sammy from which on it takes a sign that somebody is waiting for him. */
const WAVES = 4.5;
/** Seconds somebody waits for Sammy who has fallen behind until he looks round for him, and for the first time after that. And how many of them do. */
const LOOKS_ROUND = 1.2;
/** Seconds somebody remembers a blow that he has not given back. */
export const OWES = 26;
/** Metres per second at which they roll out to the river, and by which somebody is faster who is still on his way to them: twice as many where nobody can see it. */
export const HOME = 13;
const JOINS = 17;
/** And whoever was far in front lets it roll as slowly as this until they are there. */
const COMES_BACK = 2.5;
/** Whoever is there before him has done what he came for, and lets it roll until he is there, too. */
const DONE_IT = 3;

/** At the light: metres somebody rolls to the front and back again, how quickly he does that and how quickly somebody sways on the pedals, and when there is a bell. */
const ROLLS = 0.3;
const ROCKS = 2.6;
const SWAYS = 3.4;
const RINGS = -1.1;

/** Metres per second to the side at which one of the kids gets to a ramp. */
const AIMS = 2.4;
/** Metres per second they move aside at most, and when they are in front of the camera and he comes their way. */
const AWAY = 3.8;
const QUICK = 7.5;
/** Metres in front of him from which they hear him coming. */
const HEARS = 4;
/** Seconds between the hits of any two rivals: nobody gangs up. */
const TURNS = 1.4;
/** Seconds Sammy is left alone while two of the others are at it. */
const ASIDE = 0.6;
/** Seconds somebody goes on trying to get at one of the others, and metres in front of Sammy at least: any nearer, and it would look like his doing. */
const QUARRELS = 3.2;
const FAR_OFF = 6.4;
/** How quickly somebody goes from side to side who has met a fish, and who sees nothing, in radians per second. */
const SWIMS = 5.5;
const DRIFTS = 4.2;
/** Seconds somebody stays on the side of the street to which a blow has sent him. */
const STAYS = 2.6;
/** How much of a fighter everybody is at least when it is about his place at the river. */
const WILL = 0.5;
/** Metres per second the one to beat gives away in the race to have Sammy beside him, once. He is never faster for it. */
const EASES = 2.5;
/** Seconds somebody has to have been in the picture before he may lift a hand. */
const SEEN = 0.9;
/** Metres before the river from which on nobody comes to see him any more: there they all look ahead. */
export const FINALE = 40;
/**
 * Where they ride behind the line, from left to right: the share of the way from Sammy to the edge of the picture, and metres in front of him. Whoever is
 * further away looks over the shoulders of two others, so nobody hides anybody's face, and nobody stands in anybody's elbows, even in the narrowest picture.
 * Whoever has won rides in front of all of them, right against the sun, with the next two behind his shoulders.
 */
type Spot = readonly [number, number];
const RANKS: readonly Spot[] = [[-1, 2.2], [-0.8, 4.4], [-0.66, 6.4], [-0.4, 5], [0.36, 4.6], [0.5, 6.4], [0.62, 3.2], [0.84, 5], [1, 2]];
const AHEAD: readonly Spot[] = [[0, 10.4], [-0.27, 8.4], [0.3, 8.4]];
/** And when that is Sammy, they fly in behind him like geese, on both sides of the light that the sun lays on the road, and a second arrow inside the first one. */
const AFTER_HIM: readonly Spot[] = [[-1.09, -4.9], [-0.96, -3.9], [-0.82, -2.9], [-0.68, -5.4], [-0.38, -4.3], [0.38, -4.3], [0.82, -2.9], [0.96, -3.9], [1.09, -4.9]];
/** Whoever it was all about tonight: wheel to wheel with him. When Sammy has won, he and the next one lead the arrow. */
const AT_HIS_SIDE: readonly Spot[] = [[-0.78, 0.5], [0.78, 0.5]];
const NEXT_TO_HIM: readonly Spot[] = [[-0.6, -2], [0.6, -2]];
/** Metres in front of Sammy, so behind him, where somebody goes over to his other side: any nearer, and he would hide him. */
const GOES_OVER = -3.6;
/** Metres behind his place from which on nobody is in his way any more. */
const THERE = 2;
/** And this near to his row he is in it. In the arrow behind Sammy the rows are closer than anybody would ride behind somebody else, so there it is `THERE`. */
const IN_ROW = 0.8;
/** Whoever rides at Sammy's side is let through by the others over the last metres. */
const COMES_UP = 4;
/** So much shorter their two ways have to be, or they would do that all the time: in square metres. */
const SWAPS = 0.25;
/** Half of the widest of them, and metres beside Sammy that are enough in the widest picture, or it would not be a crew. Behind him they need more, or they would cover each other. */
const OWN = 0.6;
const TOGETHER = 3.2;
const WEDGE = 4.6;
/** And half of the slimmest: whoever stands next to somebody pushes him this near to the edge and no further. */
const SLIM = 0.45;
/** Metres behind Sammy that nobody can see any more: whoever wants to catch up there is not held up by cars. */
export const UNSEEN = 7;
/** Metres per second more than Sammy that somebody may ride there. */
const CATCHES_UP = 8;
/** An arm's length, and the distance he keeps while he waits for his turn. */
const ARM = 1.05;
export const APART = 1.9;
/** Metres behind Sammy from which somebody swings out, and how far to the side. */
const SWINGS_OUT = 8;
const BESIDE_HIM = 1.85;
/**
 * Whoever reels does it where it can be seen. A phone held upright shows the whole of somebody so many metres in front of Sammy only up to here on either side, and the
 * camera goes only `FOLLOWS` of the way to the kerb with him (`FOLLOW` in `StreetView.ts`): over there he has less room at his side than in the middle of the street.
 * Answers the place nearest to `x` that is in the picture, and `inside` metres from its edge.
 */
export const onStage = (x: number, dz: number, sammyX: number, inside = 0): number => {
  const half = STAGE.half + STAGE.wider * dz - inside;
  return clamp(x, sammyX * FOLLOWS - half, sammyX * FOLLOWS + half);
};
/** And metres in front of him from which on somebody at `x` is in the picture. */
export const shownFrom = (x: number, sammyX: number): number => (Math.abs(x - sammyX * FOLLOWS) - STAGE.half) / STAGE.wider;
const STAGE = { half: 2.3, wider: 0.45 } as const;
const FOLLOWS = 0.8;
/** How much further in somebody rides whom the others are to see. */
const IN_FULL = 0.6;
/** And somebody who has been struck, or who lies there with his bicycle beside him: all of him is to be seen. Right beside Sammy there is less room for that. */
export const inset = (dz: number): number => clamp(0.4 + dz * 0.25, 0.4, 0.9);
/** Whoever gets between him and the eye nearer than this pulls level with him, whoever is further back drops behind. */
const LEVEL_UP = -1.4;
/** In the race: metres to the side within which he goes over to somebody who breaks the wind for him. */
const SEEKS = 5;

/** Decides for one rival what he does next. Reads the ride and changes only him. */
export class Rival {
  readonly body: Body;
  readonly who: Character;
  readonly seat: Seat;
  readonly seed: number;
  /** Seconds until he may strike again, and that he has been in the picture beside Sammy. */
  rest = 0;
  seen = 0;
  /** When he last came by. */
  last = -Infinity;
  /** Rides up to Sammy's left (-1) or right (1), or is there already. */
  guest: -1 | 0 | 1 = 0;
  /** Seconds he goes on trying to get there, seconds he still stays then, how long he has been there, and whether he means to lift a hand. */
  private visits = 0;
  private stays = 0;
  private means = false;
  /** Metres in front of Sammy to which he goes after that, and for how many seconds. */
  private past = 0;
  goes = 0;
  /** Seconds until he looks round for Sammy, while he waits for him. */
  private looks = LOOKS_ROUND;
  /** Seconds he remembers that Sammy has had the last word. */
  owes = 0;
  /** Has rung on his way past Sammy. */
  rang = false;
  /** Has waved to him on his way back to him. */
  private waved = false;
  /** How long he has been level with him. */
  private level = 0;
  /** Will lift a hand as soon as he is there, whatever the others do. */
  private greets = false;
  /** One of the others with whom he has something to settle, and seconds he goes on trying. */
  private foe: Body | null = null;
  private cross = 0;
  /** Seconds one of the others has something to settle with him: both of them ride where it can be seen. */
  private sought = 0;
  /** Has had one of Sammy's linzers, and never lifts a hand against him again: he comes up beside him on one wheel instead. */
  friend = false;
  /** Has lifted a hand against him in the race. */
  dared = false;
  /** Has the legs to go with him when he boosts. */
  answers = false;
  /** Where he belongs, from the back of the pack to the front, and by how many places he has been thrown back. */
  private readonly place: number;
  private back = 0;
  /** Seconds until he has found something new to swing. */
  bare = 0;
  /** What makes him ride a little off his place, so that no two of them are ever a row. */
  private readonly own: number;
  /** What he has left for the race tonight, -1..1: one flies, another one is tired. */
  private readonly breath: number;
  /** Metres along the road at which he sprints, and the seconds of it that are left. */
  private readonly spurts: number;
  private spurt: number = SPURT.lasts;
  /** Seconds he stays up on the back wheel, and until he thinks about it again. */
  private high = 0;
  private think = 0;
  /** Follows Sammy up when this runs out, unless he was up before him. */
  joins = Infinity;
  before = false;
  private phase: number;
  /** Rides at Sammy's left shoulder (-1) or at his right one (1), as there is nobody else to be seen. */
  wing: -1 | 0 | 1 = 0;
  /** Sammy has fallen behind, and he is one of those who wait for him: the first, second or third of them, or -1. */
  lingers = -1;
  /** Sammy has earned to leave him behind. */
  passed = false;
  /** Seconds he puts up with it that Sammy has got past him, and how many of those between them do: whoever is further ahead closes the gap. */
  beaten = 0;
  closes = 0;
  /** Has seen that it is green. */
  private gone = false;
  /** Where he wants to go with everything that is in front of him, and how fast he would like to if there was nothing. */
  private readonly way: Way = { x: 0, most: Infinity };
  private wish = 0;
  private rolls = 0;

  /** `place`: from the back of the pack to the front. */
  constructor(body: Body, seat: Seat, place: number, seed: number) {
    this.body = body;
    this.who = CAST[seat.id];
    this.seat = seat;
    this.place = place;
    this.seed = hash2(seed, place + 1);
    this.phase = noise01(this.seed) * TAU;
    this.think = 1 + noise01(this.seed + 1) * 3;
    this.own = noise01(this.seed + 2) * TAU;
    this.breath = noise01(this.seed + 3) * 2 - 1;
    this.spurts = RACE + lerp(SPURT.from, SPURT.to, noise01(this.seed + 4));
    body.waits = this.who.waits;
  }

  /** The next number of his own dice. */
  private roll(): number {
    return noise01(hash2(this.seed, ++this.rolls));
  }

  /** The light is red, and nobody is ever quite still: whoever cannot wait rolls to the line and back, whoever can shows that he can stand on the pedals. */
  waits(ride: RideOut, dt: number): void {
    const { body, who, seat } = this;
    this.phase += dt;
    if (who.waits === 'rolls') {
      // There, a rest with a foot on the road, back again, a rest.
      const way = Math.sin(this.phase * ROCKS + this.own) * 1.8;
      const at = seat.from + ROLLS * clamp(way, -1, 1);
      body.waits = Math.abs(way) < 1 ? 'rolls' : 'foot';
      body.pedal = (body.pedal + (at - body.z) * 0.3 + 1) % 1;
      body.z = at;
    } else if (who.waits === 'stands') {
      const sways = Math.sin(this.phase * SWAYS + this.own);
      body.x += sways * 0.09 * dt;
      body.lean = clamp(sways * 1.5, -1, 1) * 0.24;
    } else if (body.id === 'nana' && ride.t >= RINGS && ride.t - dt < RINGS) ride.bell(body.id);
  }

  /** The light is green, and they all go up. */
  private go(): void {
    this.gone = true;
    this.body.waits = null;
    this.high = 1.6 + this.roll() * 1.2;
  }

  /** Sammy has knocked him off. What he had in his hand is gone for a while. */
  fell(): void {
    this.back += LOSES;
    this.greets = false;
    this.bare = FINDS;
  }

  /** Rides up to that side of Sammy, and on past him. `means`: to lift a hand there, and not just to show what he can do on one wheel. */
  visit(ride: RideOut, side: -1 | 1, means: boolean): void {
    this.guest = side;
    this.means = means;
    this.past = this.body.z > ride.sammy.z ? PASSED : PASSES;
    this.goes = 0;
    this.visits = TRIES;
    this.stays = lerp(WITH_HIM[0], WITH_HIM[1], this.roll());
    this.level = 0;
    this.waved = false;
  }

  /** Rides on past Sammy, or lets him past. */
  passes(ride: RideOut): void {
    this.past = this.body.z > ride.sammy.z ? PASSED : PASSES;
    this.goes = GOES;
  }

  /** And off again. */
  leaves(ride: RideOut): void {
    this.guest = 0;
    this.visits = 0;
    this.means = this.greets = false;
    this.last = ride.t;
  }

  /** How much he would like to see Sammy from near by: he has a blow to give back, or nothing in his hand and sees what Sammy has, or he is just cheeky. */
  wants(ride: RideOut): number {
    return (this.owes > 0 ? 5 : 0) + (ride.sammy.weapon && !this.body.weapon ? 2.5 : 0) + (this.who.up > 0.5 || this.friend ? 1.5 : 0);
  }

  /** Goes for one of the others. */
  quarrel(foe: Rival): void {
    this.foe = foe.body;
    this.cross = foe.sought = QUARRELS;
  }

  get quarrels(): boolean {
    return this.foe !== null;
  }

  /** The hand has come down on whoever it was meant for, if that was not Sammy. */
  settles(): Body | null {
    const { foe } = this;
    this.foe = null;
    return foe;
  }

  /** The first one to say hello, with whatever is in his hand. */
  greet(ride: RideOut, side: -1 | 1): void {
    this.visit(ride, side, true);
    this.visits = HELLO;
    this.greets = true;
  }

  /** Said, or struck out of his hand. */
  greeted(): void {
    if (this.greets) this.greets = this.means = false;
  }

  /** The one to beat. As long as nobody has got past him he looks ahead, and comes to see nobody. */
  get leads(): boolean {
    return this.seat.bunch === LEADER && !this.passed;
  }

  /** Is one for a fight. */
  get rough(): boolean {
    return !this.friend && this.who.temper >= ROUGH;
  }

  step(ride: RideOut, dt: number): void {
    const { body, who } = this;
    const { sammy } = ride;
    if (!this.gone) {
      if (ride.t < who.late) return this.waits(ride, dt);
      this.go();
    }
    this.rest = Math.max(0, this.rest - dt);
    this.owes = Math.max(0, this.owes - dt);
    this.goes = Math.abs(this.past - body.z + sammy.z) < 0.4 || body.reels || body.down ? 0 : Math.max(0, this.goes - dt);
    this.phase += dt;
    if (this.bare > 0 && (this.bare -= dt) <= 0) body.weapon = this.seat.brings;
    const dz = body.z - sammy.z;
    const near = dz > -1.2 && dz < 14;
    this.seen = near ? this.seen + dt : 0;
    if (this.guest) this.calls(ride, dz, dt);

    this.wish = ride.home ? this.rollsOut(ride, dz) : body.act === 'eat' ? 8.5 : body.home ? DONE_IT : this.pace(ride, dz, dt);
    body.most = this.steer(ride, dt);
    body.want = Math.min(this.wish, body.most);

    // The back wheel: for fun, or because Sammy is up.
    this.think -= dt;
    if (this.think < 0) {
      this.think = 1.5 + this.roll() * 2.5;
      if (this.roll() < who.up + (ride.evening.special === 'wheels' ? 0.45 : 0)) this.high = 1.2 + this.roll() * 2.2;
    }
    if (this.joins !== Infinity && (this.joins -= dt) <= 0) {
      this.high = Math.max(this.high, 0.35);
      if (!ride.lifted || Math.abs(dz) > 24) this.joins = Infinity;
    }
    this.high = Math.max(0, this.high - dt);
    // Whoever wobbles needs both wheels.
    const up = (ride.home ? ride.pace > 5 : this.high > 0) && body.act === 'ride' && body.y === 0 && !body.shaky;
    body.wheel = damp(body.wheel, up ? 0.8 + 0.12 * Math.sin(this.phase * 1.1) : 0, up ? 7 : 9, dt);
    if (!up && body.wheel < 0.01) body.wheel = 0;

    if (this.foe && (((this.cross -= dt) < 0 && body.act !== 'swing') || (this.foe.act !== 'ride' && this.foe.act !== 'swing') || body.act === 'hit' || body.down)) this.foe = null;
    if (ride.phase === 'ride' && body.act === 'ride') this.fight(ride, dz);
    // Whoever waits for him looks round, with an arm in the air. The next three, and each at a moment of his own.
    if (this.looks < 0 && body.act === 'ride' && body.y === 0 && dz > WAVES) {
      this.looks = LOOKS_ROUND * (1 + this.roll());
      body.cheer();
    }
    // They have made it, and one after the other throws up an arm.
    if (ride.pace < 5 && body.act === 'ride' && this.think < 0.8) body.cheer();
  }

  /** How fast he would like to go. */
  private pace(ride: RideOut, dz: number, dt: number): number {
    const { body } = this;
    const { sammy } = ride;
    this.beaten = Math.max(0, this.beaten - dt);
    const off = this.stands(ride) - dz;
    // Whoever waits for him looks round and lets it roll until he is there again. Everybody else rides on.
    const waits = this.lingers < 0 ? 0 : clamp((-off - 2) * 0.4, 0, WAITS);
    this.looks = waits > 0 && ride.race === 0 ? this.looks - dt : LOOKS_ROUND;
    const pulled = clamp(off * 0.4, -EASY - waits, HURRY);
    // In the race only his own legs count, a little more now and a little less then.
    const { cruise, legs, trails } = ride.evening;
    const alone = cruise + legs + (ride.race > 0 ? ride.lee(body) : 0) - trails * (1 - this.place / (ride.minds.length - 1)) + this.breath * BREATH + Math.sin(this.phase * 0.9 + this.own) * WAVERS;
    // The one to beat has something to see to first, if Sammy is right behind him.
    const dares = ride.dares(this) && dz > LEVEL_WITH;
    const sprints = body.z > this.spurts && this.spurt > 0 && body.act === 'ride' && !dares;
    if (sprints) this.spurt -= dt;
    let want = lerp(ride.usual + pulled, alone + (sprints ? SPURT.by : 0), ride.race);
    // Of the two who hang on to him one can go with him when he boosts. The other has to let him go, and is back soon after.
    body.boosting = sprints || (this.wing !== 0 && this.answers && sammy.boosting && body.act === 'ride');
    if (this.wing && (body.boosting || !sammy.boosting)) want = sammy.v + clamp(off, -3, CLINGS);
    if (dz < -0.2 && dz > LEVEL_UP && Math.abs(body.x - sammy.x) < 1) want = Math.max(want, sammy.v - dz * 3);
    if (this.foe) want = this.foe.v + clamp((this.foe.z - body.z) * 1.8, -5, 6);
    else if (this.guest || this.goes > 0) {
      const comes = Math.min(HUNTS * cruise, sammy.v + clamp(((this.goes > 0 ? this.past : this.beaten > 0 ? -LEVEL_WITH : LEVEL_WITH) - dz) * 1.6, -5.5, 6));
      // In the race he rides beside him as long as their legs are the same, and not a metre longer. Only the one to beat lets it roll for his one blow.
      const own = alone + (sprints ? SPURT.by : 0);
      want = lerp(comes, dares ? clamp(comes, own - EASES, own) : own, ride.race);
    }
    // Behind the camera nobody sees how somebody catches up whom Sammy needs beside him, nor how quickly he gets going.
    if (dz < -UNSEEN && ride.race === 0 && (this.wing || this.guest)) {
      want = Math.max(want, sammy.v + Math.min(CATCHES_UP, 3 - UNSEEN - dz));
      body.boosting = true;
    } else if (this.goes <= 0 && this.row(ride, !this.guest && ride.taken(body.x >= sammy.x ? 1 : -1) ? FOR_GUESTS : ABREAST)) want = sammy.v + (dz > -0.4 ? LETS_IN : -LETS_IN);
    if (body.woozy > 0) want *= 0.86;
    // Nobody pushes the pedals while he reels.
    return body.act === 'hit' ? Math.min(want, body.v) : want;
  }

  /** Across the line they all come together once more, against the sun, and here is his place. `beside`: right next to Sammy. `earned`: he trades it with nobody. */
  private takes(spot: Spot, earned = false, beside = false): void {
    this.wing = 0;
    this.spot = spot;
    this.earned = earned;
    this.beside = beside;
  }

  /** Who rides where. `minds`: as they have come in, or will. `his`: whoever it was all about tonight. */
  static lineUp(ride: RideOut, minds: readonly Rival[], his: Rival | undefined): void {
    const { sammy } = ride;
    const won = ride.place === 1;
    const rest = minds.filter((m) => m !== his);
    const beside = [...(his ? [his] : []), ...(won ? rest.splice(0, his ? 1 : 2) : [])].sort((a, b) => a.body.x - b.body.x);
    const sides = won ? NEXT_TO_HIM : AT_HIS_SIDE;
    beside.forEach((m, i) => {
      const [x, z] = sides[beside.length > 1 ? i : m.body.x < sammy.x ? 0 : 1]!;
      // Whoever it was all about is the nearest.
      m.takes(his && m !== his ? [x * 1.1, z - 0.2] : [x, z], true, true);
    });
    // From left to right as they are, so that nobody has to cross anybody else.
    if (!won) [rest.shift()!, ...rest.splice(0, 2).sort((a, b) => a.body.x - b.body.x)].forEach((m, i) => m.takes(AHEAD[i]!, true));
    const rows = won ? AFTER_HIM : RANKS;
    rest.sort((a, b) => a.body.x - b.body.x).forEach((m, i) => m.takes(rows[i < rest.length / 2 ? i : i + rows.length - rest.length]!));
  }

  /** Each of them would have to get through the other one, or past him. So they trade places, and whoever is there first goes furthest. `wide`: metres to either side of Sammy that can be seen. */
  trade(o: Rival, wide: number, eye: number): void {
    const { spot } = this;
    if (this.earned || o.earned) return;
    // Further away the same place in the picture is further out on the street.
    const out = spot[0] * (1 + spot[1] / eye) - o.spot[0] * (1 + o.spot[1] / eye);
    if ((this.body.x - o.body.x) * out * wide + (this.body.z - o.body.z) * (spot[1] - o.spot[1]) > -SWAPS) return;
    this.spot = o.spot;
    o.spot = spot;
  }

  private spot: Spot = RANKS[0]!;
  private earned = false;
  private beside = false;

  private crosses(ride: RideOut, dz: number): boolean {
    return this.beside && dz < 0 && Math.sign(this.spot[0]) * (this.body.x - ride.sammy.x) < ARM - 0.4;
  }

  private rollsOut(ride: RideOut, dz: number): number {
    // Whoever has his place on the other side of Sammy gets over there behind his back wheel.
    const there = this.crosses(ride, dz) ? GOES_OVER : this.spot[1];
    // Whoever it was all about may have been far in front, and has to be back at Sammy's side before the picture stands: he nearly waits for him.
    // And as soon as they brake for the water, all of them do it alike.
    return clamp((ride.pace < HOME ? ride.pace : Math.max(ride.pace, ride.sammy.v)) + (there - dz) * 1.2, Math.min(COMES_BACK, ride.pace), ride.pace + (dz < -2 * UNSEEN ? 2 * JOINS : JOINS));
  }

  /** On his way to Sammy: first a bell (`RideOut.ring`), then a front wheel beside him, then a shoulder, or a friendly wheelie. And after a while he has seen enough. */
  private calls(ride: RideOut, dz: number, dt: number): void {
    const { body } = this;
    const { sammy } = ride;
    // Whoever lets himself fall back from the front looks round with an arm in the air.
    if (!this.waved && dz > WAVES && body.act === 'ride' && body.y === 0) {
      this.waved = true;
      body.cheer();
    }
    const dx = body.x - sammy.x;
    const other = this.guest === 1 ? -1 : 1;
    if (dx * this.guest < 0) {
      // Sammy has changed over to the other side of him. If somebody is there already, that was it.
      if (Math.abs(dz) < CROSSES) this.guest = ride.taken(other) ? 0 : other;
      else if (dz < 0 && this.guest) {
        // Still behind him, and somebody else is in his way: he takes the side he is on, and if that one was on his way there, they trade.
        const o = ride.between(this, this.guest);
        if (o && (o.guest === other || !ride.taken(other)) && ride.roomy(other)) {
          if (o.guest) o.guest = this.guest;
          this.guest = other;
        }
      }
    }
    if (Math.abs(dz - LEVEL_WITH) < NEARLY && Math.abs(dx) < NEARLY + ARM / 2) {
      this.level += dt;
      if (!this.greets) this.stays -= dt;
      if (ride.dull > ENOUGH && !this.means) {
        if (this.rough) this.means = true;
        else this.stays = 0;
      }
      // Side by side on one wheel, if he is not one for a fight.
      if (!this.means) this.high = Math.max(this.high, 0.4);
    } else if ((this.visits -= dt) <= 0) this.stays = 0;
    const struck = body.down || body.act === 'eat' || (body.reels && body.his);
    const over = this.stays <= 0;
    // Long enough, or he has not got through to him: he rides on. In the race nobody gives anything away.
    if (over && !struck && ride.race === 0) this.goes = GOES;
    if (over || !this.guest || sammy.down || struck) this.leaves(ride);
    if (struck) ride.next();
  }

  /** Places between Sammy and him, as far as Sammy has earned them: negative if he has left him behind. */
  due(ride: RideOut): number {
    return this.place - this.back + 0.5 - ride.earned;
  }

  /** Metres in front of Sammy where he belongs now: in his bunch around him, with the next one, or with those he has left behind. */
  private stands(ride: RideOut): number {
    const due = this.due(ride);
    const ahead = due <= 0 ? due : this.beaten > 0 ? 0 : Math.max(0.1, due - this.closes);
    this.passed = ahead <= 0;
    const drifts = Math.sin(this.phase * 0.45 + this.own) * 1.6;
    if (this.lingers >= 0) return FRIEND.first + this.lingers * FRIEND.next + drifts * 0.5;
    if (this.wing) return drifts * 0.4 - (this.wing < 0 ? SHOULDER.left : SHOULDER.right);
    if (this.passed) return ahead * THEN - BEHIND + drifts + ride.lag;
    const last = this.body.z > CORNER ? LEADER - 1 : LEADER;
    const between = Math.max(0, Math.min(last, this.seat.bunch) - Math.min(last, ride.bunch));
    return 1.6 + between * BETWEEN + ahead * NEXT * (between ? ride.strung : 1) + drifts + Math.max(0, ride.lag);
  }

  /**
   * Beside Sammy there is room for one on each side, or nobody could fall there without taking somebody else with him: for whoever has come to see him, or else for whoever
   * is nearest. Answers how many of those who ride on his side, no further than so many metres in front of Sammy or behind him, have a better right to it.
   */
  private row(ride: RideOut, within: number): number {
    const { x, z } = ride.sammy;
    const mine = this.body.x - x;
    if (Math.abs(this.body.z - z) > within || Math.abs(mine) > SIDE) return 0;
    // None at all between him and the kerb if the street is too narrow there.
    let n = ride.roomy(mine >= 0 ? 1 : -1) ? 0 : 1;
    if (this.guest) return n;
    for (const m of ride.minds) {
      const { body: b } = m;
      const his = b.x - x;
      if (m !== this && !b.down && his * mine > 0 && Math.abs(b.z - z) < within && (m.guest !== 0 || Math.abs(his) < Math.abs(mine))) n++;
    }
    return n;
  }

  /** Where he is out of the way of whoever comes off beside him. */
  private clear = 0;

  private flees(ride: RideOut): boolean {
    const { x, z } = this.body;
    let near = CLEAR;
    for (const o of ride.riders) {
      // Whoever slides because of Sammy comes too fast for that.
      if (o.act !== 'fall' || ride.rollsOn(o) || Math.abs(o.z - z) > TUMBLES) continue;
      const ends = o.x + o.knock * SLIDES_ON;
      const off = Math.abs(x - o.x);
      if (off < near) {
        near = off;
        this.clear = ends + (x >= o.x ? CLEAR : -CLEAR);
      }
    }
    return near < CLEAR;
  }

  /** Where to ride. Returns how fast he may go at most because of what is right in front of him. */
  private steer(ride: RideOut, dt: number): number {
    const { body, who } = this;
    const { course, sammy } = ride;
    const half = course.half(body.z) - 0.6;
    let to = who.lane * half + Math.sin(this.phase * 1.7) * who.weave * (body.wheel > 0.4 ? 1 : 0.4);
    let most = Infinity;
    const dz = body.z - sammy.z;
    // In the race nobody stays in the wind who can ride behind somebody.
    const shelter = ride.race > 0 ? ride.shelter(body, SEEKS) : null;
    if (shelter) to = shelter.x + (body.x >= shelter.x ? ARM : -ARM);
    // Where a blow has sent him he stays for a while: half of the joke is how far that is.
    if (body.calm < STAYS) to = body.x;
    // Stays in front of Sammy when he comes from behind.
    if (who.guards > 0 && dz > 1.5 && dz < 16 && body.act === 'ride') to = lerp(to, sammy.x, who.guards * 0.8);
    // Sammy swings over towards him from behind, and he hears it.
    const hears = dz > 0 && dz < HEARS && Math.abs(body.x - sammy.x) < APART && (body.x >= sammy.x ? sammy.vx : -sammy.vx) > 1;
    // Whoever comes to see him rides up at arm's length and leans in when he is there. Everybody else keeps his distance.
    if (this.guest) to = sammy.x + this.guest * (Math.abs(dz - LEVEL_WITH) < NEARLY ? ARM : APART);
    else if ((Math.abs(dz) < 3.2 || hears) && !sammy.down && Math.abs(to - sammy.x) < APART) to = sammy.x + (body.x >= sammy.x ? APART : -APART);
    if (this.foe) to = this.foe.x + (body.x >= this.foe.x ? ARM : -ARM);
    this.sought -= dt;
    const shown = (this.foe !== null || this.sought > 0) && dz > 0;
    if (shown) to = onStage(to, dz, sammy.x, IN_FULL);
    // Whoever has just been struck goes where the blow sends him, whoever has met a fish swims, and with a newspaper in his face it goes wherever the bicycle likes.
    const reels = body.reels && body.his && Math.abs(dz) < 4 && !sammy.down;
    if (body.woozy > 0) to = body.x + Math.cos(this.phase * SWIMS) * 1.5;
    if (body.act === 'hit') to = body.x + (body.blind ? Math.sin(body.clock * DRIFTS) * 0.3 : 0);
    // Somebody comes off right beside him: he makes room before the other one gets there.
    const flees = body.act === 'ride' && this.flees(ride);
    if (flees) to = this.clear;
    if (reels) to = onStage(sammy.x + (body.x >= sammy.x ? 1 : -1) * Math.max(Math.abs(to - sammy.x), ARM), Math.min(dz, body.beside), sammy.x, inset(Math.min(dz, body.beside)));
    to = clamp(to, -half, half);

    // Behind the line they spread as far as the picture shows them, and it shows less of the street the nearer they are.
    const eye = cameraOf(ride).back;
    if (ride.home) to = clamp(this.spot[0] * Math.min(ride.frame - OWN, eye > BACK ? WEDGE : TOGETHER) * (1 + clamp(dz, Math.min(-BACK * 0.3, this.spot[1]), this.spot[1]) / eye), -half, half);
    // The kids never miss a ramp, unless they would not get there in time.
    let flies = body.y > 0;
    if (who.up > 0.5 && !reels) {
      for (const o of ride.ramps) {
        const gap = o.z - body.z;
        // Beside them, he has missed them, and what stands behind them is in his way like everything else.
        if (gap < (body.y > 0 ? -4 : 0) || gap > 30 || Math.abs(o.x - body.x) > Math.min(3.5, 0.9 + (Math.max(0, gap) * AIMS) / Math.max(4, body.v))) continue;
        flies = true;
        to = o.x + Math.sin(this.own) * 0.7;
      }
    }
    // Whoever is behind Sammy rides between him and the eye: he swings out in time, or stays back until he can.
    // Not whoever is to ride at his side behind the line: from there he would be out of the picture.
    if (eye === BACK && dz < (this.beside && ride.home ? LEVEL_UP : -0.3) && dz > -SWINGS_OUT && !sammy.down && !reels) {
      const dx = body.x - sammy.x;
      if (Math.abs(to - sammy.x) < BESIDE_HIM) {
        const side = Math.abs(sammy.x) > half - BESIDE_HIM ? -Math.sign(sammy.x) : this.wing || (dx >= 0 ? 1 : -1);
        to = sammy.x + side * BESIDE_HIM;
      }
      // No room at his side: up to him, or back.
      if (Math.abs(dx) < (dz < -2.6 ? 1.2 : 1) && dz < LEVEL_UP) most = Math.min(most, sammy.v - Math.max((dz + 4.4) * 0.8, dz < -2.6 ? -Infinity : 3));
    }
    // Behind the line nobody is pushed out of the picture by whoever stands next to him. Only whoever still has to get past somebody there may go round him.
    const edge = ride.home && (dz > 0 || eye > BACK) && this.spot[1] - dz < THERE ? Math.min(half, (ride.frame - SLIM) * (1 + dz / eye)) : half;
    to = clamp(to, -edge, edge);
    // Around whatever is in the way, or behind it. With a newspaper in his face he sees none of it. And who has reached his row behind the line rides as fast as all of
    // them: whoever is in front there is in nobody's way.
    if (!body.blind && !(ride.home && (Math.abs(this.spot[1] - dz) < (eye > BACK ? THERE : IN_ROW) || (this.beside && Math.abs(dz) < COMES_UP)))) {
      look(body, to, this.wish, edge, ride.blocks, ride.solids, flies, this.way);
      to = this.way.x;
      most = Math.min(most, this.way.most);
    }
    const quick = reels || shown || flees || (hears && (to - body.x) * sammy.vx > 0) || (this.guest !== 0 && Math.abs(dz) < ABREAST && Math.abs(body.x - sammy.x) < ABREAST) || (dz < 0 && dz > -4 && Math.abs(body.x - sammy.x) < BESIDE_HIM && body.act === 'ride');
    body.steer(to, quick ? 7 : 4.2, quick ? QUICK : AWAY, dt);
    return most;
  }

  /** Lifts a hand, if Sammy is beside him and it is his turn. */
  private fight(ride: RideOut, dz: number): void {
    const { body, who, foe } = this;
    const { sammy } = ride;
    if (foe) {
      const off = foe.x - body.x;
      // Not before it can be seen, and never two hands up at the same time.
      if (Math.min(dz, foe.z - sammy.z) < FAR_OFF || Math.abs(foe.z - body.z) > 0.8 || Math.abs(off) > ride.reachOf(body) || onStage(foe.x, foe.z - sammy.z, sammy.x) !== foe.x || ride.rivals.some((b) => b.winding)) return;
      this.high = 0;
      this.rest = TURNS;
      ride.truce = Math.max(ride.truce, ASIDE);
      return body.swing(off >= 0 ? 1 : -1);
    }
    if (this.friend || this.rest > 0 || (ride.truce > 0 && !this.greets) || this.seen < SEEN || sammy.safe > 0 || sammy.y > 0.3 || sammy.down) return;
    const dx = sammy.x - body.x;
    // Whatever he holds, he comes so close that an empty hand can answer.
    if (dz < (this.greets ? REACHES : -0.7) || dz > 1.3 || Math.abs(dx) > SHOVE.reach) return;
    if (this.greets) {
      // Until it lands.
      this.high = 0;
      this.rest = TURNS;
      ride.truce = TURNS;
      return body.swing(dx >= 0 ? 1 : -1);
    }
    const { heat, evening } = ride;
    const race = ride.race > 0;
    if (this.guest) {
      // In the race there is no time to look him over first.
      if (!this.means || (!race && this.level < lerp(SIZES_UP[0], SIZES_UP[1], evening.wild))) return;
      this.means = false;
      this.dared ||= race;
      this.owes = 0;
      this.stays = Math.max(this.stays, body.winds + DONE);
    } else {
      // Now or in a moment: nobody is a machine.
      this.rest = 0.5 + this.roll() * 0.6;
      if (!ride.may(this)) return;
      // The one to beat does not give it away. He does that once, and after that he is like all the others.
      if (!(race && body === ride.host && !this.dared) && this.roll() > Math.max(who.temper, race ? WILL : 0) * heat * (0.75 + 0.5 * evening.wild)) return;
      this.dared ||= race;
    }
    this.rest = (5.5 - who.temper * 3.6 + this.roll() * 1.6) / (0.55 + 0.45 * heat);
    ride.truce = (TURNS * (1.3 - 0.45 * evening.wild)) / (0.45 + 0.55 * heat);
    this.high = 0;
    body.swing(dx >= 0 ? 1 : -1);
  }
}

import type { Hour } from '../rendering/Lighting.ts';

/**
 * What the parts of the ride-out agree on: how the street is measured, what everybody and everything is called, and how big it is
 * drawn. The rules (`RideOut.ts`) fill in a `Scene`, the view draws it, and neither knows more about the other than what stands here.
 *
 * Metres: `x` across the street, 0 in the middle of the roadway, right is positive. `z` along it, from the start. `y` up from the road.
 */

/** Art pixels per metre right where Sammy rides. Whoever and whatever stands on the street is drawn at this size; the view scales it. */
export const PX = 44;
/** Metres from the camera to Sammy's back wheel at an easy pace. */
export const BACK = 6;
/** `back`: how far the camera is from him, `size`: how large he is there. Whoever has come in first is seen from further away and higher up: he rides alone against the sun, and there is room for the whole crew below him. */
const NEAR = { back: BACK, size: 1 };
const AFAR = { back: 11, size: 0.8 };
export const cameraOf = (s: Pick<Scene, 'phase' | 'place'>): Readonly<typeof NEAR> => (s.place === 1 && (s.phase === 'home' || s.phase === 'over') ? AFAR : NEAR);
/** Art pixels per metre of house fronts and everything else that is only ever seen from further away. As on the other streets. */
export const WALL_PX = 12;

// ------------------------------------------------------------------ the course

/** Down from Harlem along the park, through the lights, and west into the setting sun. */
export const SECTIONS = ['harlem', 'park', 'square', 'sunset'] as const;
export type SectionId = (typeof SECTIONS)[number];

export interface Section {
  id: SectionId;
  /** Metres from the start. */
  from: number;
  to: number;
}

export interface Course {
  /** Metres to the finish. The street goes on behind it for at least `AFTER` metres, and before the start for `BEFORE`. */
  readonly length: number;
  readonly sections: readonly Section[];
  /** How sharply the street bends at `z`: 1 / radius in metres, positive to the right. */
  bend(z: number): number;
  /** Height of the road in metres, smooth. */
  rise(z: number): number;
  /** Half the width of the roadway between the kerbs, in metres. */
  half(z: number): number;
}
export const BEFORE = 60;
export const AFTER = 260;
/** Width of the pavement between the kerb and the houses, in metres. */
export const PAVEMENT = 4.5;

// ------------------------------------------------------------------ who rides

/** Sammy, and the eleven in front of him. `kid1` to `kid4` are the same drawing in four outfits. */
export const RIDERS = ['sammy', 'kid1', 'kid2', 'kid3', 'kid4', 'boom', 'nana', 'hotdog', 'liberty', 'suit', 'chef', 'turbo'] as const;
export type RiderId = (typeof RIDERS)[number];
/** Who is who, once, when he comes alongside for the first time. */
export const CREW: Readonly<Record<Exclude<RiderId, 'sammy'>, string>> = {
  kid1: 'JUNIOR', kid2: 'MO', kid3: 'ACE', kid4: 'BEANS', boom: 'BIG SOUND', nana: 'NANA', hotdog: 'FRANK', liberty: 'LIBERTY', suit: 'MR. WALL', chef: 'CHEF', turbo: 'TURBO',
};

/**
 * Drawings of a rider from behind, and how many of each. L and R are the left and right of the picture.
 * - `ride`: pedalling out of the saddle, one turn of the cranks: `pedal` = n / 8, at 0 the right pedal is on top. `coast`: rolls with level pedals, 0 with the right foot in
 *   front (`pedal` 1/4), 1 with the left one (3/4). `lean*`: into a bend, a little and a lot.
 * - `wheel`: on the back wheel: coming up, balanced, too far. `trick`: what somebody does up there who has it well in hand, two drawings to swing between.
 * - `swing*`: winds up, strikes out to that side, follows through. `hit*`: knocked towards that side.
 * - `fall`: off the bike, the bike apart from him. `sit`: on the road with the bike beside him, dizzy. `cheer`: an arm in the air.
 * - `wobble`: hardly any balance left: the bars go to and fro, and a foot has come off its pedal.
 * - `eat`: has caught a linzer, and nothing else matters. `wait`: at the red light, one foot on the road, and the small thing that is his. See `Wait.ts`.
 */
export const POSES = { ride: 8, coast: 2, leanL: 2, leanR: 2, wheel: 3, trick: 2, swingL: 3, swingR: 3, hitL: 2, hitR: 2, fall: 4, sit: 2, cheer: 2, eat: 2, wait: 2, wobble: 2 } as const;
export type PoseId = keyof typeof POSES;
/** Name of a drawing in the sheet. Its anchor is where the back wheel stands on the road. Sammy himself is drawn afresh every frame. */
export const riderSprite = (who: Exclude<RiderId, 'sammy'>, pose: PoseId, n: number): string => `ro-${who}-${pose}-${n}`;

/**
 * What a rider is doing. `side`: -1 left, 1 right. `at`: 0..1, how far along it is. In a `swing` he winds up until 0.5, strikes just then,
 * and follows through until 1.
 */
export type Act = 'ride' | 'swing' | 'hit' | 'fall' | 'sit' | 'up' | 'eat' | 'cheer';

export interface Rider {
  readonly id: RiderId;
  x: number;
  y: number;
  z: number;
  /** Metres per second. */
  v: number;
  /** -1 leans hard left, 1 hard right. */
  lean: number;
  /** 0 = both wheels on the road, 0.7 = balanced on the back one, 1 = over he goes. */
  wheel: number;
  /** Seconds he has been balancing on the back wheel. */
  poised: number;
  /** 0..1, one turn of the cranks: at 0 the right pedal is on top. */
  pedal: number;
  /** How hard he pushes them: 0 rolls with level pedals, 1 rides hard, up to 1.5 sprints. */
  push: number;
  act: Act;
  side: -1 | 1;
  at: number;
  weapon: WeaponId | null;
  /** 0 = new, 1 = used up: the baguette gets shorter with every hit. */
  wear: number;
  /** 0..1, what is left of the balance. */
  balance: number;
  /** Hardly any: he wobbles, and one more blow is likely to be the last one. */
  readonly shaky?: boolean;
  /** Seconds left in which nothing can hurt him; he blinks. */
  safe: number;
  boosting: boolean;
  /** How he takes the last blow: as long as that lasts he looks like this, whatever else he does. */
  readonly shows?: Look | null;
  /** The how manyth he has come in, 0: not yet. */
  readonly home?: number;
  /** What he does at the red light, until he has seen that it is green: a foot on the road, or both on the pedals on purpose, rolling a little or not at all. */
  readonly waits?: 'foot' | 'rolls' | 'stands' | null;
  /** And that he answers somebody there: right now, and not when it is his turn, he does the small thing that is his. */
  readonly nods?: boolean;
}

/** One of somebody's drawings, and which of the small things is stuck to his face or goes round over his head: so many pixels above the road, and so much larger than usual. */
export interface Look {
  readonly pose: PoseId;
  readonly n: number;
  readonly over: FxId | null;
  readonly up: number;
  readonly big: number;
}

// ------------------------------------------------------------------ what they swing and throw

export const WEAPONS = ['paper', 'bread', 'umbrella', 'fish', 'noodle', 'balloon', 'linzer'] as const;
export type WeaponId = (typeof WEAPONS)[number];
/**
 * A weapon in the hand is a drawing of its own, laid over or under the rider. Its anchor is the grip. Five drawings: 0 back over the
 * shoulder, 1 straight up, 2 up and out to the right, 3 flat out to the right, 4 down to the right. Mirrored for the left.
 * The bread has four lengths (`wear` 0..3), everything else has only the first.
 */
export const weaponSprite = (w: WeaponId, k: 0 | 1 | 2 | 3 | 4, wear = 0): string => `ro-w-${w}-${k}-${w === 'bread' ? wear : 0}`;
/** The umbrella as it bursts open on impact, held out to the right; for positions 2 and 3. Same anchor, the grip. */
export const OPEN_UMBRELLA = 'ro-w-umbrella-open';
/** Lying on the street to be picked up: larger than life already (about 1 m), so it is drawn like everything else, 44 pixels to the metre. */
export const pickSprite = (w: WeaponId): string => `ro-pick-${w}`;
/** Thrown, in the air: the balloon wobbles (4 drawings, 10 a second), the linzer turns (8, 16 a second). Anchored in the middle. */
export const flySprite = (w: 'balloon' | 'linzer', n: number): string => `ro-fly-${w}-${n}`;

/** Radians at which the five drawings point, from the right and against the clock. */
export const ANGLES = [2.25, 0.7, 0.87, 0, -0.87] as const;
/** Where the grip of a weapon is, in pixels from the anchor of the rider (x to the right, y up), which of its drawings fits, and whether it is behind the rider. */
export interface Hand {
  readonly x: number;
  readonly y: number;
  readonly k: 0 | 1 | 2 | 3 | 4;
  readonly flip: boolean;
  readonly behind: boolean;
  /** Radians it is turned from there, against the clock, while it is on its way from one drawing to the next. */
  readonly turn?: number | undefined;
}

// ------------------------------------------------------------------ what else is on the street

/** All of them drive the same way as Sammy. From behind; `-side` shows the left flank as well and is mirrored for the right one. */
export const CARS = ['taxi', 'sedan', 'van', 'truck', 'bus', 'carriage'] as const;
export type CarId = (typeof CARS)[number];
export const carSprite = (c: CarId, side: boolean, n = 0): string => `ro-car-${c}-${side ? 'side' : 'back'}-${n}`;
/**
 * From three sides: 0 straight from behind, 1 a little of the flank (`-mid`), 2 a lot of it (`-side`). `beside`: metres from the camera to the middle of the car,
 * to the side; `d`: metres to its rear bumper, which is at `z - l / 2`. So a car turns while one rides past it, instead of jumping.
 */
export const carAngle = (c: CarId, beside: number, d: number): 0 | 1 | 2 => {
  const k = (Math.abs(beside) - CAR_SIZE[c][0] / 2) / Math.max(1, d);
  return k < 0.045 ? 0 : k < 0.16 ? 1 : 2;
};
/**
 * The drawings of a car, to be laid one over the other: all with the same anchor (the middle of the rear bumper, on the road) and the same scale. A car on the
 * left of the camera shows its right flank, and that is the mirrored drawing. As lettering must stay readable, its back is laid over it once more, not mirrored.
 */
export const carLayers = (c: CarId, n: number, angle: 0 | 1 | 2, left: boolean): readonly { readonly name: string; readonly flip: boolean }[] => {
  if (!angle) return [{ name: carSprite(c, false, n), flip: false }];
  const all = [{ name: angle === 1 ? `ro-car-${c}-mid-${n}` : carSprite(c, true, n), flip: left }];
  // Nothing can be seen of the roof of a truck or a bus: there the back alone is the same drawing.
  if (left && c !== 'carriage') all.push({ name: c === 'truck' || c === 'bus' ? carSprite(c, false, n) : `ro-car-${c}-face-${n}`, flip: false });
  if (left && c === 'taxi') all.push({ name: `ro-car-taxi-sign-${angle}`, flip: false });
  return all;
};
/** Brake lights, laid over whichever of them is shown: same anchor, same scale, never mirrored. The carriage has none. */
export const brakeSprite = (c: CarId, n = 0): string => `ro-car-${c}-brake-${n}`;
/** An open door on the left, seen from behind; mirrored for the right one. Its anchor is the hinge, on the road: `w / 2` to the side, `z - l / 2 + 1.6`. Only taxi, sedan and van have one. */
export const doorSprite = (c: CarId): string => `ro-car-${c}-door`;
/** Coats of paint. */
export const COATS: Readonly<Record<CarId, number>> = { taxi: 2, sedan: 3, van: 2, truck: 2, bus: 2, carriage: 1 };
/** Metres: how wide, how long, how high. */
export const CAR_SIZE: Readonly<Record<CarId, readonly [w: number, l: number, h: number]>> = {
  taxi: [1.9, 4.6, 1.5], sedan: [1.85, 4.5, 1.45], van: [2.1, 5.4, 2.3], truck: [2.5, 7.5, 3.3], bus: [2.6, 11, 3.1], carriage: [1.8, 4.2, 2.3],
};

export interface Car {
  readonly id: CarId;
  /** Coat of paint. */
  readonly n: number;
  x: number;
  z: number;
  v: number;
  /** Brake lights. */
  brakes: boolean;
  /** 0..1: the door on this side is opening. */
  door: number;
  doorSide: -1 | 1;
  /** Seconds since somebody rode into it. */
  bumped: number;
}

/** What stands or lies on the roadway. `ramp`: planks, 2.6 m wide, 3 m long, 0.9 m high at the end. */
export const THINGS = ['cone', 'barrier', 'bags', 'pothole', 'puddle', 'steam', 'ramp', 'pigeons'] as const;
export type ThingId = (typeof THINGS)[number];
export const thingSprite = (t: ThingId, n = 0): string => `ro-${t}-${n}`;
/**
 * How many drawings there are of each. Looks to choose from by `seed`: cone, bags, pothole, puddle, ramp. Moments of a movement: barrier (lamp off, on),
 * steam (8 a second, in a loop), pigeons (0 1 2 pecking, 3 startled, 4 5 6 7 one beat of the wings as they fly off).
 */
export const THING_DRAWINGS: Readonly<Record<ThingId, number>> = { cone: 2, barrier: 2, bags: 3, pothole: 2, puddle: 2, steam: 6, ramp: 1, pigeons: 8 };
/** The small things for the moments, `ro-fx-<what>-<n>`: how many drawings, how many a second. Anchored in the middle. What each is for stands in `src/art/rideout/things/Fx.ts`. */
export const FX = {
  splash: [5, 14], crumb: [4, 0], sheet: [4, 8], dizzy: [6, 10], slap: [3, 16], thump: [3, 16], heart: [4, 8], dust: [4, 12], confetti: [6, 9], puff: [4, 8], spark: [3, 12], drop: [3, 0], scale: [2, 0],
} as const satisfies Record<string, readonly [drawings: number, perSecond: number]>;
export type FxId = keyof typeof FX;
export const fxSprite = (what: FxId, n: number): string => `ro-fx-${what}-${n}`;

export interface Thing {
  readonly id: ThingId | 'pick';
  /** What there is to pick up. */
  readonly weapon: WeaponId | null;
  x: number;
  z: number;
  /** Taken, knocked over, flown away; and the seconds since then. */
  gone: boolean;
  t: number;
  readonly seed: number;
}

/** Something thrown, in the air. */
export interface Shot {
  readonly weapon: 'balloon' | 'linzer';
  readonly from: RiderId;
  x: number;
  y: number;
  z: number;
  /** Seconds in the air. */
  t: number;
}

// ------------------------------------------------------------------ all of it

/** `wait`: at the red light. `ride`. `home`: across the line, rolling out to the river. `over`. */
export type Phase = 'wait' | 'ride' | 'home' | 'over';

/** Everything the view needs to know. It never changes any of it. */
export interface Scene {
  /** Sammy's arm, or what he holds, reaches this rider at this moment. */
  reaches(r: Rider): boolean;
  readonly course: Course;
  readonly sammy: Rider;
  readonly rivals: readonly Rider[];
  readonly cars: readonly Car[];
  readonly things: readonly Thing[];
  readonly shots: readonly Shot[];
  readonly phase: Phase;
  /** Seconds since the light turned green; negative while everybody waits. */
  readonly t: number;
  /** 1 = leading. */
  readonly place: number;
}

/** What happened just now: for sounds, sparks, words and the shaking of the camera. `x`, `z`: where. */
export type Happening =
  | { kind: 'go' | 'steal' | 'dry' | 'land' | 'finish' }
  | { kind: 'swing'; who: RiderId; weapon: WeaponId | null }
  /** `quicker`: Sammy has struck somebody whose hand was up already. */
  | { kind: 'hit'; who: RiderId; by: RiderId; weapon: WeaponId | null; x: number; z: number; side: -1 | 1; quicker?: boolean }
  /** A swing at thin air. It costs whoever it was some speed, and his hand is back later. */
  | { kind: 'miss'; who: RiderId }
  /** One of the others has caught Sammy in mid-swing, and has taken it out of his hand. */
  | { kind: 'snatch'; who: RiderId; weapon: WeaponId }
  /** Whoever Sammy has knocked off has slid into the next one and taken him along. Told once, when it is over: so many of them, the first one counted. */
  | { kind: 'bowl'; riders: number }
  | { kind: 'fall'; who: RiderId; x: number; z: number }
  | { kind: 'pick'; weapon: WeaponId }
  | { kind: 'broke'; weapon: WeaponId }
  | { kind: 'catch'; who: RiderId }
  /** A linzer that nobody has caught breaks on the road. */
  | { kind: 'crumbs'; x: number; y: number; z: number }
  /** Somebody rides through a puddle, or a balloon bursts: on somebody, or without `who` on the road or a car. */
  | { kind: 'splash'; x: number; z: number; who?: RiderId; of?: 'puddle' | 'balloon' }
  /** Anybody runs into a car or something on the road. Once, however long they stay together. `v`: metres per second the car goes on with. `crash`: straight into the back of it or into its open door, and off the bicycle: Sammy only. */
  | { kind: 'bump'; car: CarId | ThingId; x: number; z: number; who?: RiderId; v?: number; crash?: true }
  | { kind: 'close'; x: number }
  | { kind: 'door'; x: number; z: number }
  | { kind: 'horn'; car: CarId; x: number }
  /** Somebody comes up from behind and rings, so that nobody is ever hit out of nowhere. */
  | { kind: 'bell'; who: RiderId }
  /** Pushes at the red light, where a push does nothing but raise some dust. */
  | { kind: 'rev'; who: RiderId }
  | { kind: 'jump'; metres: number }
  | { kind: 'wheel'; up: boolean; metres: number }
  /** Everybody around him is up on the back wheel, too. */
  | { kind: 'block'; riders: number }
  | { kind: 'place'; now: number; before: number }
  | { kind: 'section'; id: SectionId };

// ------------------------------------------------------------------ what the city looks like

/** A house front, a fence or a wall along the street: a flat drawing at `WALL_PX`, seen at a slant. It stands on the pavement with its bottom edge. */
export interface Front {
  readonly name: string;
  /** Metres it stands back from the line of the houses, or forward if negative. */
  readonly back?: number;
  /** What sticks out of it into the street and faces us: a stoop, a marquee, an awning over the door, a sign on a bracket. */
  readonly juts?: readonly Jut[];
}

export interface Jut {
  /** Several names are the moments of one movement, about eight a second. Its anchor touches the wall of the house; it is drawn for the left side of the street. */
  readonly names: readonly string[];
  readonly px: number;
  /** Metres from the end of the house that is nearer to us, and metres above the ground. */
  readonly at: number;
  readonly up: number;
  /** Mirrored on the right side. What carries letters is not: its anchor is then moved to the other edge. */
  readonly flip?: boolean;
  /** `[k, n]`: only on the house number `k` of every `n` of its kind on that side, or one would read the same sign every five seconds. */
  readonly nth?: readonly [number, number];
}

/**
 * The hanging light the pack waits at, `LIGHT.z` metres from the start: `ro-light-red`, and `ro-light-green` as soon as `Scene.t` is 0.
 * The others over the street are ordinary posts. The banner over the finish is `ro-finish`, at `Course.length`. Both hang by their anchor
 * `up` metres over the middle of the street and are drawn at `px`.
 */
export const LIGHT = { z: 9, up: 7.4, px: 14 } as const;
export const FINISH = { up: 9, px: 12 } as const;

/** Something upright beside or over the street that always faces us: lamps, trees, stoops, people, hanging signs. Its anchor is where it stands or hangs. */
export interface Post {
  /** One of them is chosen each time. With `frames` they are the moments of one movement instead. */
  readonly names: readonly string[];
  readonly frames?: number;
  /** Pixels per metre it is drawn at. */
  readonly px: number;
  readonly side: 'left' | 'right' | 'both' | 'over';
  /** Metres from the kerb outwards. For `over` the metres from the middle of the street, right is positive. */
  readonly out: number;
  /** Metres above the ground. */
  readonly up?: number;
  /** Metres from one to the next (0 = there is only one), where the first one stands in its section, and how far each may be off, 0..1. */
  readonly every: number;
  readonly at?: number;
  readonly loose?: number;
  /** Mirrored on the right side. */
  readonly flip?: boolean;
}

export interface SectionLook {
  /** In this order, one beside the other, and again from the beginning. A front has its letters the right way round on both sides. */
  readonly left: readonly Front[];
  readonly right: readonly Front[];
  readonly posts: readonly Post[];
  /** Asphalt in two tones, lines, gutter, kerb and pavement in two tones. */
  readonly road: { readonly a: number; readonly b: number; readonly line: number; readonly gutter: number; readonly kerb: number; readonly walk: number; readonly walkB: number };
  /** Lanes, and metres from one crossing to the next (0 = none). */
  readonly lanes: number;
  readonly block: number;
  /** What stands at the far end of the street, on the horizon, drawn at its size on the screen. It shifts sideways with the bends. */
  readonly far: readonly { readonly name: string; readonly x: number }[];
  /** Sky, sun and light. `sun[0]` and `sun[1]` count for `sunset`: there the view keeps the sun exactly at the end of the street. */
  readonly hour: Hour;
}
export type CityLook = Readonly<Record<SectionId, SectionLook>>;

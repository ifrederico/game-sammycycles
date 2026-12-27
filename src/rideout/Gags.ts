import type { FxId, Look, PoseId, WeaponId } from './Contract.ts';

/**
 * How somebody takes a blow. Every weapon has an answer of its own, and one should know which it was with the sound off and nothing but the shape to see: a shove is a
 * step to the side and a fist, a newspaper stays on the face, bread throws the front wheel up, an umbrella carries people off, a fish makes them swim, a noodle makes
 * them bounce, and whoever is hit by a balloon sits down in it and slides on. But the first thing one sees is always that it has landed: the picture stands still on the
 * blow, so whoever is struck looks struck in that very drawing, and sees stars if the thing was heavy. His joke comes after that.
 */
export interface Reel {
  /** Seconds in which nobody steers and nobody pedals. A fall takes as long as it takes. */
  readonly lasts: number;
  /** Metres per second to the side and up, hop by hop, and how quickly the way to the side fades. */
  readonly aside: readonly number[];
  readonly hops: readonly number[];
  readonly fades: number;
  /** Share of the weight that is left in the air. */
  readonly floats: number;
  /** Sees nothing, not even a cab. */
  readonly blind: boolean;
  /** Metres in front of Sammy where all this happens. A joke that is over before it is in the picture is none. */
  readonly beside: number;
  readonly shows: readonly Beat[];
}

/** From this second on it looks like that, knocked to the left and to the right. */
interface Beat {
  readonly at: number;
  readonly left: Look | null;
  readonly right: Look | null;
}

export interface Gag {
  /** Metres per second whoever strikes is thrown back himself. */
  readonly kicks: number;
  /** Metres per second it takes from the other one besides what every blow takes. */
  readonly stops: number;
  /** Stays on the bicycle. */
  readonly stands: Reel;
  /** One too many: how much faster than Sammy he slides along beside him, and how he does that. */
  readonly slides: number;
  readonly falls: Reel;
}

/** What is stuck to somebody's face, how many pixels above the road, and how large. */
type Over = readonly [what: FxId, up: number, big: number];
const PAGE: readonly [Over, Over] = [['sheet', 78, 2.3], ['sheet', 76, 2.2]];
/** Round his head, wherever that is just then. */
const STARS: Over = ['dizzy', 0, 1];

type Sided = 'hit' | 'swing' | 'lean';
const look = (pose: PoseId, n: number, over?: Over): Look => ({ pose, n, over: over?.[0] ?? null, up: over?.[1] ?? 0, big: over?.[2] ?? 1 });
/** The way he is knocked, back towards whoever it was, or the same from both sides. */
const away = (at: number, pose: Sided, n: number, over?: Over): Beat => ({ at, left: look(`${pose}L`, n, over), right: look(`${pose}R`, n, over) });
const back = (at: number, pose: Sided, n: number, over?: Over): Beat => ({ at, left: look(`${pose}R`, n, over), right: look(`${pose}L`, n, over) });
const both = (at: number, pose: PoseId, n: number, over?: Over): Beat => ({ at, left: look(pose, n, over), right: look(pose, n, over) });
const over = (at: number): Beat => ({ at, left: null, right: null });
/** Two drawings in turns, `every` so many seconds. */
const flaps = (from: number, to: number, every: number, pose: PoseId, what?: readonly [Over, Over]): Beat[] =>
  Array.from({ length: Math.round((to - from) / every) }, (_, i) => both(from + i * every, pose, i % 2, what?.[i % 2]));

const reel = (o: Partial<Reel>): Reel => ({ lasts: 0.3, aside: [], hops: [], fades: 6, floats: 1, blind: false, beside: -0.4, shows: [], ...o });

/** Into the back of a cab. For a moment he sticks to it with both arms up, and only then he remembers how it goes on. */
export const SPLAT: Reel = reel({ aside: [0], hops: [1.6], floats: 0.5, shows: [both(0, 'cheer', 0), both(0.12, 'cheer', 1), over(0.42)] });

/** Somebody who has been knocked off slides into him: up he goes like a pin, off his bicycle at once, and higher than all the others ride. */
export const BOWLED: Reel = reel({ aside: [1.6], hops: [4.4], shows: [away(0, 'hit', 0), both(0.07, 'wheel', 2), both(0.16, 'fall', 0), both(0.36, 'fall', 1), over(0.5)] });

export const GAGS: Readonly<Record<WeaponId | 'shove', Gag>> = {
  // Only a shove: a step to the side, and a fist for it.
  shove: {
    kicks: 1.5,
    stops: 0,
    stands: reel({ lasts: 0.32, aside: [5], fades: 7, shows: [away(0, 'hit', 0), away(0.16, 'hit', 1), back(0.32, 'swing', 0), back(0.86, 'swing', 2), over(1.1)] }),
    slides: 3.4,
    falls: reel({ aside: [4] }),
  },
  // Weighs nothing, and there is nothing to be seen any more. He rides on, wherever that is.
  paper: {
    kicks: 0.5,
    stops: 0,
    stands: reel({ lasts: 1.5, aside: [1], blind: true, beside: -0.2, shows: [away(0, 'hit', 1, PAGE[0]), ...flaps(0.1, 1.38, 0.16, 'cheer', PAGE), back(1.38, 'swing', 2), over(1.75)] }),
    slides: 3.6,
    falls: reel({ aside: [0.6], shows: [...flaps(0, 0.7, 0.14, 'cheer', PAGE), over(0.7)] }),
  },
  // On the head. He sees stars, and only then the news gets to his bicycle: up goes the front wheel, he stands still in the middle of it all, and down it comes.
  // One too many, and it goes on over: he sits down on nothing, and then on the road.
  bread: {
    kicks: 1.1,
    stops: 2.6,
    stands: reel({ lasts: 0.95, aside: [0.6], beside: -0.2, shows: [away(0, 'hit', 0, STARS), both(0.12, 'wheel', 0, STARS), both(0.17, 'wheel', 2, STARS), both(0.5, 'wheel', 0, STARS), away(0.58, 'hit', 1, STARS), over(1.3)] }),
    slides: 3.6,
    falls: reel({ aside: [0.6], shows: [away(0, 'hit', 0, STARS), both(0.12, 'wheel', 0, STARS), both(0.17, 'wheel', 2, STARS), both(0.4, 'fall', 0), both(0.52, 'fall', 1), both(0.66, 'fall', 2), over(0.78)] }),
  },
  // Opens, and off he sails, to the other side of the street.
  umbrella: {
    kicks: 1.8,
    stops: 0,
    stands: reel({ lasts: 1.3, aside: [3.3], hops: [4.6], fades: 1.4, floats: 0.6, beside: 1.8, shows: [away(0, 'hit', 0, STARS), away(1.1, 'hit', 1, STARS), over(1.4)] }),
    slides: 4.6,
    falls: reel({ aside: [3.6], hops: [4.2], fades: 1.4, floats: 0.62, shows: [away(0, 'hit', 0, STARS), over(0.16)] }),
  },
  // Slippery. He swims for a while: that is what `woozy` does. One too many, and he slips to one side, to the other, nearly has it, and has not.
  fish: {
    kicks: 0.8,
    stops: 0,
    stands: reel({ lasts: 0.3, aside: [3.4], beside: 1, shows: [away(0, 'hit', 0, STARS), away(0.16, 'hit', 1, STARS), over(0.5)] }),
    slides: 5,
    falls: reel({ aside: [4.2, -5.6, 5], hops: [1.3, 1.3, 1.3], fades: 3, shows: [away(0, 'hit', 0, STARS), back(0.22, 'hit', 0, STARS), away(0.44, 'hit', 0, STARS), both(0.6, 'fall', 1), over(0.72)] }),
  },
  // Foam. Nothing hurts, everything bounces.
  noodle: {
    kicks: 2.4,
    stops: 0,
    stands: reel({ lasts: 1.36, aside: [1.2, 0.8, 0.5], hops: [3.5, 2.7, 1.9], fades: 0.6, beside: 0.9, shows: [away(0, 'hit', 0), back(0.58, 'hit', 0), away(1.03, 'hit', 0), away(1.36, 'hit', 1), over(1.5)] }),
    slides: 4.2,
    falls: reel({ aside: [1.8, 1.2, 0.8], hops: [3.7, 2.7, 1.7], fades: 0.6 }),
  },
  // Sits down in the water, and it goes on without him doing anything about it.
  balloon: {
    kicks: 0,
    stops: -1,
    stands: reel({ lasts: 1.15, aside: [0.8], beside: 0.6, shows: [away(0, 'hit', 0), ...flaps(0.1, 1, 0.18, 'sit'), away(1, 'hit', 1), over(1.2)] }),
    slides: 4.5,
    falls: reel({ aside: [0.8], shows: [away(0, 'hit', 0), ...flaps(0.1, 1.18, 0.18, 'sit')] }),
  },
  // Eaten, not hit.
  linzer: { kicks: 0, stops: 0, stands: reel({}), slides: 0, falls: reel({}) },
};

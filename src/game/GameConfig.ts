/** Shared numbers that are about the game around the ride rather than the ride itself. */

/** Pixels per metre in the playing plane. All artwork is drawn 1:1 at this scale. */
export const PPM = 12;

/** Internal picture height at normal zoom. The width follows the window. */
export const BASE_HEIGHT = 270;

export const GAME = {
  /** Metres ridden in each neighbourhood before the next one begins. */
  stageLength: 720,
  bridgeLength: 820,
  /** How far ahead of Sammy the city is built, in metres. A bridge cable reaches from the edge of the picture to the next tower. */
  buildAhead: 280,
  /** How far behind Sammy it is recycled. */
  keepBehind: 70,
  /** Spills allowed in one Endless Ride. */
  helmets: 3,
  /** The streak that brings one of them back, and again whenever it has grown by as much. The ×10 comes first, and then the helmet for whoever keeps it. */
  mendRow: 30,
  crashSeconds: 1.15,
  /** Added to them for the longest slides. */
  slideSeconds: 0.35,
  /** In a hole he is on his way back before he has dropped out of the picture. */
  holeSeconds: 0.6,
  remountSpeed: 8,
  safeSeconds: 1.6,
  /** The same on the first lap of the city: time to find the rhythm again. What can still throw him then, a hole, takes no second helmet. */
  spareSeconds: 3,
  saveKey: 'sammy-cycles/v1',
  /** Shown inside another page, the game leaves its bottom right corner to that page's round button: this many CSS pixels either way. */
  corner: 60,
} as const;

/** Consecutive perfect landings needed for each multiplier. */
export const COMBO_STEPS: readonly (readonly [count: number, multiplier: number])[] = [
  [20, 10],
  [10, 5],
  [6, 3],
  [4, 2],
  [2, 1.5],
  [0, 1],
];

export const comboMultiplier = (streak: number): number => {
  for (const [n, m] of COMBO_STEPS) if (streak >= n) return m;
  return 1;
};

export const POINTS = {
  star: 25,
  pizza: 250,
  coffee: 25,
  bell: 1500,
  postcard: 2000,
  perfect: 100,
  flip: 400,
  wheeliePerMetre: 6,
  nosePerMetre: 9,
  longJumpPerMetre: 8,
  hill: 150,
  taxi: 150,
  loop: 500,
  route: 300,
} as const;

/** What fills the boost, and how much of it. On one wheel that is for every metre. */
export const BOOST_FROM = { coffee: 0.34, perfect: 0.05, flip: 0.16, star: 0.004, loop: 0.2, wheelie: 0.006, nose: 0.009 } as const;

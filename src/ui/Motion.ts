import { clamp01 } from '../utils/Math.ts';

/**
 * How everything that is not the city moves. One style for all of it: things come in like a train, fast and
 * then braking hard; what follows, follows a few hundredths of a second later; what matters lands with
 * weight. Nothing here ever holds up a finger: a plate can be pressed while it is still rolling in.
 */
export const TIMING = {
  /** Seconds a plate needs to pull in, and to pull out again. */
  plate: 0.19,
  leave: 0.13,
  /** Between one row and the next. */
  row: 0.014,
  rowIn: 0.14,
  /** Something heavy coming down. */
  land: 0.16,
  /** Between two digits of the board coming to rest. */
  flap: 0.08,
  /** From one place to the next while the board at the river counts down. */
  counts: 0.045,
} as const;

/** 0 → 1, braking all the way. */
export const brake = (t: number, seconds: number): number => 1 - (1 - clamp01(t / seconds)) ** 3;

/** 0 → 1 like a train: overshoots the platform by a hair and settles back. */
export const pullIn = (t: number, seconds: number): number => {
  const u = clamp01(t / seconds) - 1;
  return 1 + 1.55 * u * u * u + 0.55 * u * u;
};

/** Whole sizes from big down to `rest`, for a stamp that hits the paper. */
export const landing = (t: number, rest: number, from = rest + 2): number =>
  t >= TIMING.land ? rest : rest + Math.ceil((from - rest) * (1 - clamp01(t / TIMING.land)) ** 1.5);

/** A digit of a split-flap board: runs through the others until its turn comes to stop. */
export const flap = (ch: string, i: number, t: number): string => {
  if (ch < '0' || ch > '9' || t >= 0.16 + i * TIMING.flap) return ch;
  return String((Math.floor(Math.max(0, t) * 34) + i * 3) % 10);
};

/** The last place out of twelve with as many digits as this one: from there the board at the river counts down. */
const from = (place: number): number => (place > 9 ? 12 : 9);
/** What it shows, `t` seconds after it has begun: never a better place than his, or he would believe for a moment that he had done better. */
export const countdown = (place: number, t: number): number => Math.max(place, from(place) - Math.floor(Math.max(0, t) / TIMING.counts));
/** And seconds until it is there. */
export const counted = (place: number): number => (from(place) - place) * TIMING.counts;

import { CITY_LENGTH } from '../world/Stages.ts';

/**
 * How hard the course is at a given distance: nothing for the first few hundred metres, a steady climb
 * through the first lap of the city, and a gentle tail that keeps later laps getting harder for a while.
 */
export const curveDifficulty = (distance: number): number => {
  const lap = Math.max(0, distance - 250) / CITY_LENGTH;
  return lap < 1 ? Math.pow(lap, 0.7) : Math.min(1.6, 1 + (lap - 1) * 0.35);
};

/**
 * Around again, faster: after the first lap the clock of the ride runs quicker and quicker, a tenth by the end of the second one and never more than a fifth.
 * The hills stay the same, and so do the jumps. There is only less time for them.
 */
export const paceAt = (distance: number): number => 1.2 - 0.2 * Math.exp(-0.6 * Math.max(0, (distance - 250) / CITY_LENGTH - 1));

export const EASY = (): number => 0.12;

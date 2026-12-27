import { CITY_LENGTH } from '../world/Stages.ts';

/**
 * How hard the course is at a given distance: nothing for the first few hundred metres, a steady climb
 * through the first lap of the city, and nearly as steep a one through the second and half of the third: whoever gets that far is good.
 */
export const curveDifficulty = (distance: number): number => {
  const lap = Math.max(0, distance - 250) / CITY_LENGTH;
  return lap < 1 ? Math.pow(lap, 0.7) : Math.min(2.2, 1 + (lap - 1) * 0.8);
};

/**
 * Further on, faster: from the fourth neighborhood on the clock of the ride runs a little quicker, 4 % by the end of the first lap and 30 % by the end of the
 * second. There it stays: any more, and flips would be a blur and a bicycle an aeroplane. The hills stay the same, and so do the jumps.
 */
export const paceAt = (distance: number): number => {
  const u = Math.min(1, Math.max(0, distance - 3000) / 12_000);
  return 1 + 0.3 * u * u;
};

export const EASY = (): number => 0.12;

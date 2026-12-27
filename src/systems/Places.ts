import { TOUR } from '../world/Stages.ts';
import type { RideStats } from './Scoring.ts';

type Mark = 'longestJump' | 'highestJump' | 'bestStreak' | 'maxSpeed';

/** What a ride is measured by in each neighborhood: jumps where the roofs and the water are, height on the Peaks, speed on the long straights, and a row where one hill follows the other. */
export const MARKS: readonly Mark[] = [
  'longestJump', 'bestStreak', 'maxSpeed', 'longestJump', 'bestStreak', 'highestJump', 'maxSpeed', 'bestStreak', 'maxSpeed', 'longestJump',
];

const WORDS: Record<Mark, [name: string, unit: string, scale: number]> = {
  longestJump: ['BEST JUMP', ' M', 1], highestJump: ['HIGHEST JUMP', ' M', 1], bestStreak: ['MOST IN A ROW', '', 1], maxSpeed: ['TOP SPEED', ' KM/H', 3.6],
};

/** From this share of the old best on, it was close. */
const CLOSE = 0.95;

/** The one place of a ride that is worth a line in the results. */
export interface PlaceBest {
  stage: number;
  /** What it was, how much, and by how much that is more than before, or how much was missing. */
  words: string;
  by: string;
  beaten: boolean;
}

export const noMarks = (): number[] => new Array<number>(TOUR).fill(0);

/**
 * Where this ride has been better than any before it, or all but: the furthest above the old best of its place goes first. Nobody has a best where he has never been before.
 * `told`: the small print says it already, because it is the best of the whole city.
 */
export const bestPlace = (now: readonly number[], before: readonly number[], told: (what: keyof RideStats, value: number) => boolean): PlaceBest | null => {
  let best: PlaceBest | null = null;
  let most = CLOSE;
  MARKS.forEach((what, stage) => {
    const [name, unit, scale] = WORDS[what];
    const [a, b] = [Math.floor(now[stage]! * scale), Math.floor(before[stage]! * scale)];
    if (!b || a === b || a / b < most || told(what, now[stage]!)) return;
    most = a / b;
    best = { stage, words: `${name} ${Math.max(a, b)}${unit}`, by: a > b ? `+${a - b}${unit}` : `${b - a}${unit} SHORT`, beaten: a > b };
  });
  return best;
};

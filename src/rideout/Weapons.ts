import type { WeaponId } from './Contract.ts';

/** What something in the hand does to whoever it hits. */
export interface Arm {
  /** Share of the balance it takes. */
  readonly take: number;
  /** Metres to the middle of whoever it still touches in the picture, whoever swings it. */
  readonly reach: number;
  readonly uses: number;
  /** Metres per second Sammy is knocked aside by it. What becomes of the others stands in `Gags.ts`. */
  readonly push: number;
  /** How much longer than usual it takes to swing it. */
  readonly heavy: number;
  /** Thrown, straight ahead. */
  readonly thrown: boolean;
  /** How much more the first blow takes. It breaks on that one, and half of it stays in the hand. */
  readonly whole: number;
}

const arm = (take: number, reach: number, uses: number, push: number, heavy = 1, thrown = false, whole = 1): Arm => ({ take, reach, uses, push, heavy, thrown, whole });

/** With empty hands. */
export const SHOVE = arm(0.36, 1.5, Infinity, 3.4);

/** Used up quickly: there is always another one on its way. */
export const ARMS: Readonly<Record<WeaponId, Arm>> = {
  // Light and quick, and one page after the other comes off.
  paper: arm(0.46, 2, 5, 2.8, 0.75),
  // Heavy and slow. The first blow is the one that counts.
  bread: arm(0.6, 2.2, 3, 3.6, 1.4, false, 2),
  // Opens on impact, and off he sails.
  umbrella: arm(0.55, 2.4, 4, 8, 1.15),
  // He rides in wavy lines afterwards.
  fish: arm(0.66, 2.3, 4, 3.2),
  // Hits to both sides at once.
  noodle: arm(0.42, 2.5, 5, 5),
  balloon: arm(0.8, 30, 3, 2, 1, true),
  // Takes nothing. Whoever catches it stops to eat it.
  linzer: arm(0, 32, 2, 0, 1, true),
};

export const armOf = (w: WeaponId | null): Arm => (w ? ARMS[w] : SHOVE);

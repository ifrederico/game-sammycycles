import { PLACES } from './bay/index.ts';

/** What each neighbourhood is dressed with. Names are sprites; numbers are how often they turn up. */
export type Mix = readonly (readonly [name: string, weight: number])[];

export interface Dressing {
  /** Tall things at a steady rhythm along the far kerb. */
  lamp: string;
  lampEvery: number;
  /** Trees between the lamps, and how many slots get one. */
  trees: readonly string[];
  treeChance: number;
  /** Furniture on the far pavement. */
  props: Mix;
  propChance: number;
  /** People, and how busy the pavement is: the chance that somebody has a given seven metres of it. */
  people: Mix;
  crowd: number;
  /** Parked along the far kerb. */
  parked: Mix;
  parkedChance: number;
  /** Animals on the pavement ahead that scatter when he comes. */
  critters: Mix;
  /** Hanging into the picture from above, close to the lens, and how many metres apart. */
  front?: { what: string; every: number };
  /** Strings of lanterns across the street. */
  overhead: 'none' | 'lanterns';
  /** Falling leaves, embers or blossom, per second. */
  drift: number;
  driftColors: readonly number[];
  street: string;
  deck: readonly [number, number];
}

export const DRESSING: readonly Dressing[] = PLACES.map((p) => p.dressing);

/** Each neighbourhood's colour on the route map, in riding order. */
export const LINE_COLORS: readonly number[] = PLACES.map((p) => p.line);

/** What the hour is called on the arrival card. */
export const ARRIVALS: readonly string[] = PLACES.map((p) => p.arrival);

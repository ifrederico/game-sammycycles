import type { Hour } from '../../rendering/Lighting.ts';
import type { WeatherKind } from '../Weather.ts';
import type { Strewn } from '../Loose.ts';
import type { Dressing, Mix } from '../Neighborhoods.ts';
import type { View } from './View.ts';

/** A suspension bridge: what `World` needs to know to hang its cables. */
export interface Bridge {
  /** Towers from shore to shore, and the sprite of one. What carries it is `<tower>-legs` and `<tower>-foot`, see `Piers.ts`. */
  towers: number;
  tower: string;
  /** Metres from the deck to the saddle on top of a tower. */
  top: number;
  /** Metres the main cable hangs through between two towers, and between a tower and the shore. */
  sag: number;
  side: number;
  /** Metres from the deck to where the main cable leaves the pylon on the shore of the city. */
  pylon?: number;
  /** Colour of the cables, and metres between two suspenders. */
  cable: number;
  hang: number;
}

/** What a place draws for itself, layer by layer from the back to the front. Each is called once for every stretch of it that is in the picture. */
export interface Scenery {
  /** Before anything is built: `View.claim` keeps the stretches free that the big sights need. */
  plots?: (v: View) => void;
  /** In front of the sky strip. */
  sky?: (v: View) => void;
  /** Over the distant blocks. */
  far?: (v: View) => void;
  /** The layer of the next block: behind its houses, on top of water, and in front of its houses. */
  back?: (v: View) => void;
  mid?: (v: View) => void;
  /** At the far side of the road: in front of the houses, behind people, lamps and everything that counts. */
  street?: (v: View) => void;
  /** For what drives: in front of the houses, but behind the pavement and everybody on it, so that nobody takes it for something to jump over. See `View.drive`. */
  road?: (v: View) => void;
  /** Closer than Sammy. Keep it rare and small. */
  near?: (v: View) => void;
}

/** One of the ten places in San Francisco: everything about it that is not a drawing. */
export interface Place {
  dressing: Dressing;
  hour: Hour;
  /** Its colour on the route map. */
  line: number;
  /** What the hour is called on the arrival card. */
  arrival: string;
  /** How often it has which weather. */
  weather: Partial<Record<WeatherKind, number>>;
  strewn: Strewn;
  /** `river`: water behind the houses, from a shore. `sea`: water all the way from the horizon. */
  water?: 'river' | 'sea';
  bridge?: Bridge;
  /** The cars that stand in the road here to be bounced off. Same size and roof line as `TAXI_SHELL`, and an entry in `VEHICLES`. */
  cars: readonly string[];
  scenery?: Scenery;
}

export const PEOPLE: Mix = [
  ['ped-0', 3], ['ped-1', 1.5], ['ped-2', 2], ['ped-3', 1.5], ['ped-4', 2.5], ['ped-5', 2.5], ['ped-6', 2], ['ped-7', 2.5], ['ped-8', 2], ['ped-9', 1.5],
  ['photographer', 1],
];

/** Colours of small things on the ground. */
export const GREEN = [0x8fae62, 0xb9b45a, 0xd9a648] as const;
/** Off-white, so that nobody takes a scrap of it for a line on the road. */
export const PAPER = [0xd9d3cc, 0xe6ddcb] as const;

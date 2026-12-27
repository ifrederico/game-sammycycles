
export type ModeId = 'endless' | 'rideout';

export interface ModeInfo {
  id: ModeId;
  name: string;
  line: string;
  /** Hangs on the title as a picture of its city. */
  card: { city: string; what: string; photo: string; crop: Crop };
}

/** How a picture is cut where there is less room than it takes: everybody in it keeps his head, and nobody is cut in half. */
export interface Crop {
  /** The first row of a picture that is `h` high. */
  top: (h: number) => number;
  /** The first column of one that is `w` wide. */
  left: (w: number) => number;
  /** What else is in it, from far to near, and how many pixels from its middle: each is a drawing of its own. */
  parts?: (w: number, h: number) => readonly (readonly [name: string, x: number])[];
}

/** The bridge has both legs or none, and both wheels are always there. */
const BAY: Crop = { top: (h) => Math.max(28, 89 - h), left: (w) => (w > 90 ? Math.max(106 - (w >> 1), 154 - w) : 141 - w) };
/**
 * Five of the ride-out. They close up where there is less room, and where there is little only some of them come along: the smaller ones first, and nobody
 * whose head would be behind the button in the corner.
 */
const CREW: Crop = {
  top: (h) => 21 - Math.round(Math.max(0, h - 66) * 0.36),
  left: (w) => 106 - (w >> 1),
  parts: (w, h) => {
    const half = w >> 1;
    const all: [string, number, boolean][] = [
      ['avenue-tower', -36, w >= 140 && h > 110],
      ['avenue-mo', w < 117 ? 16 - half : -30, w > 180 || (w > 72 && w < 117)],
      ['avenue-chef', w < 100 ? half - 16 : 31, w > 160 || (w > 72 && w < 100)],
      ['avenue-frank', -Math.min(66, h < 100 ? half - 34 : half - 21), w >= 117],
      ['avenue-liberty', Math.min(67, half - 20), w >= 100],
      ['avenue-sammy', 0, true],
    ];
    return all.flatMap(([name, x, there]) => (there ? [[name, x] as const] : []));
  },
};

export const MODES: readonly ModeInfo[] = [
  { id: 'endless', name: 'THE HILLS', line: 'THREE HELMETS. ALL OF SAN FRANCISCO.', card: { city: 'SAN FRANCISCO', what: 'THE HILLS', photo: 'poster-bay', crop: BAY } },
  { id: 'rideout', name: 'THE RIDE OUT', line: 'TWELVE BIKES. ONE BAGUETTE. THE RIVER.', card: { city: 'NEW YORK', what: 'THE RIDE OUT', photo: 'rideout-hero', crop: CREW } },
];

export interface RideSetup {
  mode: ModeId;
  seed: number;
  stage: number;
  /** Stay in one neighbourhood. */
  stay: boolean;
  /** Somebody's very first ride: some more level road before the first hill. */
  first?: boolean;
  /** Ride the hand-made opening. */
  intro: boolean;
  /** Title screen: Sammy rides alone. */
  auto: boolean;
  /** Personal best to plant a flag at, in metres. */
  best: number;
  /** Metres to the helmet he lost at the end of his last ride. Missing or 0 if none is waiting. */
  lost?: number;
}

export const dayKey = (d = new Date()): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

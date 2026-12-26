import { GAME } from '../game/GameConfig.ts';

/**
 * How each neighbourhood rides. How it looks lives in Neighborhoods.ts; keeping the two apart means the
 * course generator can run in tests and in Node without touching a single pixel.
 */
export type SectionName =
  | 'rollers' | 'range' | 'ripples' | 'spans' | 'valley' | 'descent' | 'climb' | 'camel' | 'tabletop' | 'kicker' | 'gap'
  | 'rooftops' | 'scaffold' | 'subway' | 'loop' | 'bumps' | 'waves' | 'awnings' | 'signature';

/** `park` is a path between lawns, `hill` a road through open grass. Neither has houses beside it. */
export type SurfaceStyle = 'street' | 'bridge' | 'park' | 'hill' | 'cobble' | 'wet';
export type GapStyle = 'pit' | 'river' | 'lake';

export interface StageShape {
  id: string;
  name: string;
  length: number;
  surface: SurfaceStyle;
  gap: GapStyle;
  /** Hill height range in metres. */
  h: readonly [number, number];
  /** Slope range in degrees. */
  deg: readonly [number, number];
  /** Length of the rounded crest, one side. Short lips throw, long ones carry. */
  lip: readonly [number, number];
  bowl: readonly [number, number];
  /** Relative chance of each kind of section. */
  mix: Partial<Record<SectionName, number>>;
  /** How far into the neighborhood the subway can always be taken, from 0 to 1. */
  station?: number;
}

/** The journey goes through all ten, all over San Francisco, and round again. */
export const TOUR = 10;
/** A ride that never leaves a neighborhood comes past its sights again after this many metres. */
export const LAP = 860;
export const RUSSIAN_HILL = 0;
export const GOLDEN_GATE = 1;
export const OCEAN_BEACH = 2;
export const PARK_STAGE = 3;
export const HAIGHT = 4;
export const TWIN_PEAKS = 5;
export const MISSION = 6;
export const CHINATOWN = 7;
export const BAY_BRIDGE = 8;
export const WHARF = 9;

export const STAGES: readonly StageShape[] = [
  {
    id: 'russian-hill', name: 'RUSSIAN HILL', length: GAME.stageLength, surface: 'street', gap: 'pit',
    h: [8.5, 12.5], deg: [24, 29.5], lip: [6.5, 8], bowl: [10, 13],
    mix: { range: 6, rollers: 1, valley: 1, camel: 0.8, tabletop: 0.8, kicker: 1.6 },
  },
  {
    id: 'golden-gate', name: 'GOLDEN GATE BRIDGE', length: GAME.bridgeLength, surface: 'bridge', gap: 'river',
    h: [9, 13], deg: [26, 31.5], lip: [7.5, 10], bowl: [11.5, 15.5],
    mix: { range: 6, waves: 1.5, descent: 2, gap: 2.2, climb: 0.6, valley: 1 },
  },
  {
    id: 'ocean-beach', name: 'OCEAN BEACH', length: GAME.stageLength, surface: 'street', gap: 'pit',
    h: [10.5, 14], deg: [28, 33], lip: [6.5, 8.5], bowl: [9.5, 12.5],
    mix: { range: 4.5, scaffold: 0.8, rooftops: 2.4, kicker: 1.4, camel: 0.7, bumps: 0.6, gap: 0.6 },
  },
  {
    id: 'golden-gate-park', name: 'GOLDEN GATE PARK', length: 860, surface: 'park', gap: 'lake',
    h: [8.5, 12.5], deg: [26.5, 31.5], lip: [8, 10.5], bowl: [10.5, 15],
    mix: { range: 7, waves: 1, valley: 1.6, camel: 0.6, gap: 1, descent: 1 },
  },
  {
    id: 'haight', name: 'HAIGHT-ASHBURY', length: GAME.stageLength, surface: 'street', gap: 'pit',
    h: [11, 15], deg: [28, 33], lip: [7, 9], bowl: [10, 13],
    mix: { range: 4.5, scaffold: 2.6, rooftops: 1.4, awnings: 1.2, tabletop: 0.8, kicker: 1.4, gap: 0.9 }, station: 0.16,
  },
  {
    // Up here nobody has built anything: grass, sky, and the whole city below.
    id: 'twin-peaks', name: 'TWIN PEAKS', length: GAME.stageLength, surface: 'hill', gap: 'pit',
    h: [12, 16], deg: [28.5, 33.5], lip: [7.5, 10], bowl: [10.5, 14.5],
    mix: { range: 6.5, descent: 2, valley: 2, climb: 1.2, camel: 0.7, gap: 0.8 },
  },
  {
    id: 'mission', name: 'THE MISSION', length: GAME.stageLength, surface: 'street', gap: 'pit',
    h: [12, 16], deg: [28.5, 34], lip: [7.5, 10], bowl: [9.5, 13.5],
    mix: { range: 4.8, descent: 1.6, valley: 1.2, rooftops: 1.2, kicker: 1.8, awnings: 1, subway: 0.8, gap: 1 }, station: 0.18,
  },
  {
    id: 'chinatown', name: 'CHINATOWN', length: GAME.stageLength, surface: 'wet', gap: 'pit',
    h: [12, 16.5], deg: [28.5, 34], lip: [7, 9], bowl: [8.5, 12],
    mix: { range: 4.6, loop: 2.2, kicker: 1.8, ripples: 0.6, awnings: 1.8, subway: 1.2, rooftops: 0.8, gap: 0.8, tabletop: 0.4 },
  },
  {
    // The other bridge goes up and down as it likes. This one has a beat.
    id: 'bay-bridge', name: 'BAY BRIDGE', length: 900, surface: 'bridge', gap: 'river',
    h: [12.5, 16.5], deg: [29, 34.5], lip: [8, 10.5], bowl: [13, 17],
    mix: { spans: 7, gap: 2.4 },
  },
  {
    id: 'wharf', name: "FISHERMAN'S WHARF", length: GAME.stageLength, surface: 'cobble', gap: 'river',
    h: [11.5, 16], deg: [28.5, 33.5], lip: [7.5, 9], bowl: [9.5, 13.5],
    mix: { range: 5, kicker: 1.6, scaffold: 1.2, camel: 0.7, gap: 1.4, valley: 1, loop: 0.7, rooftops: 0.8 },
  },
];

export const CITY_LENGTH = STAGES.reduce((sum, s) => sum + s.length, 0);

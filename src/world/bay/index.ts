import { BAY_BRIDGE } from './BayBridge.ts';
import { CHINATOWN } from './Chinatown.ts';
import { GOLDEN_GATE } from './GoldenGate.ts';
import { HAIGHT } from './Haight.ts';
import { MISSION } from './Mission.ts';
import { OCEAN_BEACH } from './OceanBeach.ts';
import { PARK } from './Park.ts';
import { RUSSIAN_HILL } from './RussianHill.ts';
import { TWIN_PEAKS } from './TwinPeaks.ts';
import { WHARF } from './Wharf.ts';
import type { Place } from './Place.ts';

/** The ten places of San Francisco in riding order, like the first ten of `STAGES`. */
export const PLACES: readonly Place[] = [
  RUSSIAN_HILL, GOLDEN_GATE, OCEAN_BEACH, PARK, HAIGHT, TWIN_PEAKS, MISSION, CHINATOWN, BAY_BRIDGE, WHARF,
];

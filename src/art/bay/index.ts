import type { Atlas } from '../Atlas.ts';
import { Bitmap } from '../Bitmap.ts';
import { SHOPS, type BlockStyle, type BlockTheme } from '../BlockArt.ts';
import { FAR_FLOOR, MID_FLOOR, stack, styles, type Backdrop, type StackStyle } from '../SkylineArt.ts';
import { BAY_BRIDGE } from './BayBridge.ts';
import { CHINATOWN } from './Chinatown.ts';
import { GOLDEN_GATE } from './GoldenGate.ts';
import { HAIGHT } from './Haight.ts';
import { MISSION } from './Mission.ts';
import { OCEAN_BEACH } from './OceanBeach.ts';
import { drawBorders } from './border/index.ts';
import { drawFooting } from './Footing.ts';
import { drawOutlook, TOWN_FARS, TOWN_MIDS } from './Outlook.ts';
import type { Front, House, Pack } from './Pack.ts';
import { PARK } from './Park.ts';
import { RUSSIAN_HILL } from './RussianHill.ts';
import { drawTown } from './Town.ts';
import { drawShores } from './shore/index.ts';
import { TWIN_PEAKS } from './TwinPeaks.ts';
import { WHARF } from './Wharf.ts';

/** San Francisco, one package for each of its ten places. The keys are those of the stages. */
export const PACKS: Readonly<Record<string, Pack>> = {
  'russian-hill': RUSSIAN_HILL,
  'golden-gate': GOLDEN_GATE,
  'ocean-beach': OCEAN_BEACH,
  'golden-gate-park': PARK,
  haight: HAIGHT,
  'twin-peaks': TWIN_PEAKS,
  mission: MISSION,
  chinatown: CHINATOWN,
  'bay-bridge': BAY_BRIDGE,
  wharf: WHARF,
};

const all = Object.values(PACKS);

const asStyle = (name: string, f: Front): BlockStyle => ({
  bays: (f.mix ?? f.bays.map((_, i) => i)).map((i) => `near-${name}-bay-${i}`),
  top: `near-${name}-top`,
  bases: f.bases.map(([w], i) => ({ name: `near-${name}-base-${i}`, w })),
  wall: f.wall[2],
  side: f.wall[1],
  floors: f.floors,
});

/** What the street builder can choose from. */
export const HOUSE_STYLES: Readonly<Record<string, BlockStyle>> = Object.assign({}, ...all.map((p) => Object.fromEntries(Object.entries(p.fronts ?? {}).map(([n, f]) => [n, asStyle(n, f)]))));
export const HOUSES: Readonly<Record<string, House>> = Object.assign({}, ...all.map((p) => p.houses ?? {}));
export const SHOPFRONTS: Readonly<Record<string, { w: number }>> = Object.assign({}, SHOPS, ...all.map((p) => Object.fromEntries(Object.entries(p.shops ?? {}).map(([n, [w]]) => [n, { w }]))));
export const THEMES: Readonly<Record<string, BlockTheme | undefined>> = Object.fromEntries(Object.entries(PACKS).map(([k, p]) => [k, p.theme]));
export const VIEWS: Readonly<Record<string, Backdrop>> = Object.fromEntries(Object.entries(PACKS).map(([k, p]) => [k, p.backdrop]));
export const NEXT_BLOCK: Readonly<Record<string, StackStyle>> = Object.assign({}, styles('mid', TOWN_MIDS, MID_FLOOR), ...all.map((p) => styles('mid', p.mids ?? {}, MID_FLOOR)));
export const DISTANCE: Readonly<Record<string, StackStyle>> = Object.assign({}, styles('far', TOWN_FARS, FAR_FLOOR), ...all.map((p) => styles('far', p.fars ?? {}, FAR_FLOOR)));

const paint = (w: number, h: number, draw: (b: Bitmap) => void): Bitmap => {
  const b = new Bitmap(w, h);
  draw(b);
  return b;
};

const drawPack = (atlas: Atlas, p: Pack): void => {
  for (const [name, h] of Object.entries(p.houses ?? {})) h.walls.forEach((_, coat) => atlas.add(`${name}-${coat}`, paint(h.w, h.h, (b) => h.draw(b, coat))));
  for (const [name, f] of Object.entries(p.fronts ?? {})) {
    f.bays.forEach((draw, i) => atlas.add(`near-${name}-bay-${i}`, paint(24, 36, draw)));
    atlas.add(`near-${name}-top`, paint(24, f.top.h, f.top.draw));
    f.bases.forEach(([w, draw], i) => atlas.add(`near-${name}-base-${i}`, paint(w, 48, draw)));
  }
  for (const [name, [w, draw]] of Object.entries(p.shops ?? {})) atlas.add(name, paint(w, 48, draw));
  for (const [name, { w, h, draw }] of Object.entries({ ...p.roofs, ...p.lots, ...p.blades })) atlas.add(name, paint(w, h, draw));
  stack(atlas, 'mid', p.mids ?? {}, MID_FLOOR);
  stack(atlas, 'far', p.fars ?? {}, FAR_FLOOR);
  p.draw?.(atlas);
};

/** The small pale houses in the distance, which every place may use. */
const drawBlocks = (atlas: Atlas): void => {
  stack(atlas, 'mid', TOWN_MIDS, MID_FLOOR);
  stack(atlas, 'far', TOWN_FARS, FAR_FLOOR);
};

/** One step for each place, and five for what they share. */
export const BAY: readonly ((atlas: Atlas) => void)[] = [...all.map((p) => (atlas: Atlas) => drawPack(atlas, p)), drawOutlook, drawFooting, drawBlocks, drawTown, drawBorders, drawShores];

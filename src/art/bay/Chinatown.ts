import type { Bitmap } from '../Bitmap.ts';
import { HOUSES, walkup } from './chinatown/Houses.ts';
import { NEIGHBORS } from './chinatown/Neighbors.ts';
import { drawSights } from './chinatown/Sights.ts';
import { drawStreetThings, FARS, LOTS, MIDS } from './chinatown/Street.ts';
import { GLOW, lantern, NIGHT, roof, TILE, TUBE } from './chinatown/Tools.ts';
import type { Pack } from './Pack.ts';

/** Two roofs against the night, and a lantern as big as the moon. */
const card = (b: Bitmap): void => {
  for (let y = 0; y < 32; y++) b.hline(0, y, 50, [0x232458, 0x343070, 0x5a3a80, 0x8a4482, 0xc85a78][Math.min(4, Math.floor(y / 6))]!);
  for (const [x, y] of [[4, 3], [44, 4], [21, 2], [47, 11]] as const) b.px(x, y, 0xfff2dc, GLOW);
  b.rect(27, 24, 20, 8, 0x9c2f38);
  for (let i = 0; i < 3; i++) b.rect(29 + i * 6, 26, 4, 6, 0xffc860, GLOW);
  b.rect(31, 13, 12, 6, 0x9c2f38).rect(33, 14, 3, 4, 0xffc860, GLOW).rect(38, 14, 3, 4, 0xffc860, GLOW);
  roof(b, 23, 23, 27, 6, TILE.green, { lift: 4, top: 0.5, tube: TUBE.gold });
  roof(b, 28, 12, 18, 5, TILE.green, { lift: 3, top: 0.36, tube: TUBE.gold });
  for (let x = 0; x < 28; x++) b.px(x, 3 + Math.round(5 * Math.sin((x / 28) * Math.PI)), NIGHT);
  lantern(b, 12, 8, 17);
  lantern(b, 24, 6, 5, true);
};

export const CHINATOWN: Pack = {
  houses: { ...HOUSES, ...NEIGHBORS },
  fronts: { 'ct-walkup': walkup },
  lots: LOTS,
  mids: MIDS,
  fars: FARS,
  theme: { styles: ['ct-walkup'], shops: [], lots: Object.keys(LOTS), roofs: ['roof-vent-1', 'roof-garden', 'roof-chimney'], houses: [...Object.keys(HOUSES), ...Object.keys(NEIGHBORS)], turns: true, gaps: 0.03, open: 0.05 },
  backdrop: { mid: Object.keys(MIDS), midProps: [], midFloors: [3, 7], far: Object.keys(FARS), farFloors: [5, 12], farStrip: null, sky: 'sky-night' },
  card,
  draw(atlas) {
    drawSights(atlas);
    drawStreetThings(atlas);
  },
};

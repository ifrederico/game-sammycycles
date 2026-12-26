import type { Atlas } from '../../Atlas.ts';
import { drawAlley } from './Alley.ts';
import { drawGate } from './Gate.ts';
import { drawHill } from './Hill.ts';
import { drawRails } from './Rails.ts';
import { AT, BED_AT, SEAMS, beds } from './Seam.ts';

/** Everything that stands or lies between two neighborhoods. */
export const drawBorders = (atlas: Atlas): void => {
  for (const [stage, draw] of Object.entries(SEAMS)) atlas.add(`seam-${stage}`, draw(), AT, 0);
  atlas.add('seam-beds', beds(), BED_AT, 0);
  drawGate(atlas);
  drawHill(atlas);
  drawAlley(atlas);
  drawRails(atlas);
};

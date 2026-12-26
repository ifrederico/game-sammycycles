import type { Track } from './Track.ts';
import { smoothstep } from '../utils/Math.ts';
import { PARALLAX, PPM } from './bay/View.ts';

const BEACH = 2;
/** Pixels of the middle layer from the border to where the woods of the park stand high enough to hide the sea. */
const WOODS = 256;
/** Metres in which it goes down behind them. */
const DOWN = 90;
/** Rows under the feet of the woods where it has gone altogether: the lawns cover it there. */
export const SUNK = 110;

/**
 * How far the sea has gone since the beach was left: -1 while there is no question of it, 0 while it is still seen past the
 * first woods, then up to 1, when it is gone. Water that thins out in dots looks like a fault. This one sinks out of sight
 * where only the gaps between the trunks still show it. `wide`: metres of street in the picture.
 */
export const ebb = (track: Track, x: number, wide: number): number => {
  for (let i = track.legs.length - 1; i >= 0; i--) {
    const g = track.legs[i]!;
    if (g.stage !== BEACH || !Number.isFinite(g.x1) || x < g.x1) continue;
    const hidden = g.x1 + WOODS / (PPM * PARALLAX.mid) + wide * 0.3;
    return smoothstep(hidden, hidden + DOWN, x);
  }
  return -1;
};

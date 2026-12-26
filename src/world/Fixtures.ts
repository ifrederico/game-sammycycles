import type { LoopTrack, Platform } from '../physics/TerrainPhysics.ts';
import { DEG } from '../utils/Math.ts';
import { RoadBuilder } from './RoadBuilder.ts';
import type { Track } from './Track.ts';

/** Things to ride on that stand on level road. */

/** A wooden ramp. Returns where its lip is. */
export const addKicker = (t: Track, x0: number, len: number, deg: number, seed: () => number): number => {
  const p = t.addPlatform();
  p.kind = 'kicker';
  p.entry = 'flush';
  const m0 = t.ground.slope(x0);
  const b = new RoadBuilder(p.curve, t.takeSpan).start(x0, t.ground.y(x0), m0, 0);
  b.arc(len * 0.72, m0 + Math.tan(deg * DEG));
  b.run(len * 0.28);
  p.x0 = x0;
  p.x1 = b.x;
  const f = t.addFeature('kicker', p.x0, p.x1, p.curve.y(p.x0), b.y, 0, seed());
  f.platform = p;
  return p.x1;
};

/** A waiting cab: whoever comes down on its roof is thrown back up. */
export const addTaxi = (t: Track, x0: number, style: number, seed: () => number): void => {
  const y = t.ground.y(x0 + 2.6);
  const p = t.addPlatform();
  p.kind = 'taxi';
  p.entry = 'flush';
  p.bounce = 0.5;
  p.style = style;
  const b = new RoadBuilder(p.curve, t.takeSpan).start(x0, y + 0.45, 0.95, 0);
  b.to(x0 + 0.65, y + 1.02, 0.25, 0);
  b.to(x0 + 1.35, y + 1.24, 0.6, 0);
  b.to(x0 + 2.05, y + 1.86, 0.3, 0);
  b.to(x0 + 2.8, y + 1.98, 0, 0);
  b.to(x0 + 3.6, y + 1.86, -0.32, 0);
  b.to(x0 + 4.2, y + 1.36, -0.6, 0);
  b.to(x0 + 5.2, y + 1.05, -0.1, 0);
  p.x0 = x0;
  p.x1 = b.x;
  const f = t.addFeature('taxi', p.x0, p.x1, y, y + 2, style, seed());
  f.platform = p;
};

/** A loop with its foot on level road. */
export const addLoop = (t: Track, x: number, y: number, r: number, style: number): LoopTrack => {
  const l = t.addLoop();
  l.r = r;
  l.x = x;
  l.y = y;
  l.minSpeed = 15.5;
  l.style = style;
  const f = t.addFeature('loop', l.x - l.r - 1, l.exitX + l.r + 1, l.y, l.y + 2 * l.r, style, 0);
  f.loop = l;
  return l;
};

/** A second surface, built piece by piece from a point. */
export const addDeck = (t: Track, kind: Platform['kind'], build: (b: RoadBuilder) => void, x0: number, y0: number, m0: number): Platform => {
  const p = t.addPlatform();
  p.kind = kind;
  const b = new RoadBuilder(p.curve, t.takeSpan).start(x0, y0, m0, 0);
  build(b);
  p.x0 = x0;
  p.x1 = b.x;
  return p;
};

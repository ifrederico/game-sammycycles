import { describe, expect, it } from 'vitest';
import { buildArt } from '../src/art/index.ts';
import { PPM } from '../src/game/GameConfig.ts';
import { Session } from '../src/game/Session.ts';
import { Atmosphere } from '../src/rendering/Lighting.ts';
import type { Renderer } from '../src/rendering/Renderer.ts';
import { Mist } from '../src/world/Mist.ts';

const { atlas } = buildArt();

/** Just enough of a renderer to see what gets drawn. */
const canvas = (ix: number): { r: Renderer; rects: { x: number; y: number; w: number; h: number }[] } => {
  const rects: { x: number; y: number; w: number; h: number }[] = [];
  const batch = { pen: () => batch, ink: () => batch, glow: () => batch, rect: (x: number, y: number, w: number, h: number) => { rects.push({ x, y, w, h }); return batch; }, sprite: () => batch };
  const street = { ix, parallax: 1, X: (wx: number) => wx - ix, Y: (wy: number) => -wy };
  return { r: { viewW: 640, batch, layers: { street } } as unknown as Renderer, rects };
};

describe('fog', () => {
  it('lies in the valleys, on the road and nowhere below it, and stays out of clear days', () => {
    const s = new Session();
    s.start({ mode: 'endless', seed: 9, stage: 2, stay: true, intro: false, auto: false, best: 0 });
    s.gen.update(60, true);
    const mist = new Mist(atlas);
    const air = new Atmosphere();
    const { r, rects } = canvas(60 * PPM);
    mist.valleys(r, air, s.track, 0.72, 3);
    expect(rects.length).toBeGreaterThan(20);
    for (const q of rects) {
      const road = Math.round(s.track.ground.y((q.x + 60 * PPM + 2) / PPM) * PPM);
      expect(-(q.y + q.h)).toBe(road);
      expect(q.h).toBeGreaterThan(0);
      // Never deep enough to drown the houses.
      expect(q.h).toBeLessThan(110);
    }
    const dry = canvas(60 * PPM);
    mist.valleys(dry.r, air, s.track, 0, 3);
    expect(dry.rects).toHaveLength(0);
  });

  it('drifts between the layers at the height of the street, not along the top of the picture', () => {
    const rows: number[] = [];
    const batch = { pen: () => batch, ink: () => batch, glow: () => batch, sprite: (_: unknown, _x: number, y: number) => { rows.push(y); return batch; } };
    const mid = { ix: 900, parallax: 0.55, X: (wx: number) => wx - 900, Y: (wy: number) => 700 - wy };
    new Mist(atlas).banks({ viewW: 640, batch, layers: { mid } } as unknown as Renderer, 'mid', new Atmosphere(), 0.72, 3, () => 120, 40);
    expect(rows.length).toBeGreaterThan(5);
    for (const y of rows) {
      expect(y).toBeLessThanOrEqual(700 - 120);
      expect(y).toBeGreaterThan(700 - 120 - 60);
    }
  });

  it('never ends in a wall of fog beside a hole in the road', () => {
    const mist = new Mist(atlas);
    const air = new Atmosphere();
    let holes = 0;
    for (const [stage, seed] of [[8, 22], [9, 10], [8, 1]] as const) {
      const s = new Session();
      s.start({ mode: 'endless', seed, stage, stay: false, intro: false, auto: false, best: 0 });
      s.gen.update(700, true);
      for (const gap of s.track.features.filter((f) => f.kind === 'gap' && f.x0 > 40)) {
        holes++;
        const from = Math.round((gap.x0 - 30) * PPM);
        const { r, rects } = canvas(from);
        mist.valleys(r, air, s.track, 0.72, 3);
        const high = new Map<number, number>();
        for (const q of rects) high.set(q.x, Math.max(high.get(q.x) ?? 0, q.h));
        for (const [x, h] of high) {
          const at = (x + from + 2) / PPM;
          expect(at < gap.x0 || at > gap.x1).toBe(true);
          expect(Math.abs(h - (high.get(x + 4) ?? 0)) < 9 || x > 620).toBe(true);
        }
      }
    }
    expect(holes).toBeGreaterThan(1);
  });
});

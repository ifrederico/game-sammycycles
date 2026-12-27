import { describe, expect, it } from 'vitest';
import type { Session } from '../src/game/Session.ts';
import type { CameraRig } from '../src/rendering/Camera.ts';
import type { Renderer } from '../src/rendering/Renderer.ts';
import { drawSlipstream } from '../src/world/Slipstream.ts';

const hill = (x: number): number => 20 + 5 * Math.sin(x / 9);
const deep = (x: number): number => 12 + 0.6 * Math.sin(x / 7);
interface Streak { x0: number; y0: number; x1: number; y1: number; deep: number; alpha: number; rgb: number }

/** All the pieces of streaks in forty pictures at a speed, so many metres above the road, on the street or in the subway: their upper edge, and how many rows they are deep. */
const film = (speed: number, { high = 1.2, under = false, zoom = 2.3, vx = speed * 12, stage = 0 } = {}): Streak[] => {
  const lines: Streak[] = [];
  let [rgb, alpha] = [0, 0];
  const batch = {
    pen: () => batch,
    ink: (c: number, a: number) => ([rgb, alpha] = [c, a], batch),
    quad: (x0: number, y0: number, x1: number, y1: number, _x2: number, y2: number) => void lines.push({ x0, y0, x1, y1, deep: y2 - y1, alpha, rgb }),
  };
  const layer = { ix: 2400, X: (x: number) => x - 2400, Y: (y: number) => 700 - y };
  const r = { viewW: 580, viewH: 1250, batch, layers: { street: layer } } as unknown as Renderer;
  const tunnel = { under: true, covers: (x: number) => x > 190 && x < 240, curve: { y: deep, x0: 190, x1: 240 } };
  const road = under ? deep : hill;
  for (let k = 0; k < 40; k++) {
    const cx = 200 + k * 0.4;
    const s = {
      speed, bike: { speed, boosting: false, under, cx, cy: road(cx) + high }, surfaceY: road,
      track: { ground: { y: hill, x0: 0, x1: 1e4, isGap: (x: number) => !under && x > 225 && x < 232 }, platforms: [tunnel], legAt: () => ({ stage }) },
    } as unknown as Session;
    drawSlipstream(r, s, { vx, vy: -90, px: 2600, py: 300, gain: 0.5, zoom } as unknown as CameraRig, 0, false);
  }
  return lines;
};
const metres = (lines: readonly Streak[]): number => lines.reduce((sum, l) => sum + Math.hypot(l.x1 - l.x0, l.y1 - l.y0), 0) / 12 / 40;

describe('The wind around Sammy', () => {
  it('lies on the road and nowhere else: not on the kerbs, nor on what is below, nor on the line in the middle, never over a hole and never outside of the tunnel', () => {
    for (const under of [false, true]) for (const speed of [28, 39, 47]) {
      const lines = film(speed, { under });
      expect(lines.length, `${speed} m/s`).toBeGreaterThan(20);
      for (const [x, y, thick] of lines.flatMap((l) => [[l.x0, l.y0, l.deep], [l.x1, l.y1, l.deep]] as const)) {
        const m = (x + 2400) / 12;
        // The upper edge of it, in rows above the one he rides on. The stone in front of the road begins three below that one, the kerb behind it nine above, and what is painted lies two and three above.
        const top = 700 - y - (under ? deep : hill)(m) * 12;
        const rows = Array.from({ length: thick }, (_, i) => top - i);
        for (const row of rows) {
          expect(row, `${speed} m/s, ${under ? 'subway' : 'street'}, column ${x}`).toBeGreaterThan(-2.5);
          expect(row).toBeLessThan(8.5);
          expect(row > 1.5 && row < 3.5).toBe(false);
        }
        if (under) expect(tunnelled(m)).toBe(true);
        else expect(m > 225.05 && m < 231.95).toBe(false);
      }
    }
  });

  it('is more at 170 km/h than at 140, and hardly there at 100', () => {
    const [slow, fast, wild] = [film(27.8, { zoom: 1.4 }), film(39, { zoom: 2 }), film(47)].map(metres) as [number, number, number];
    expect(fast).toBeGreaterThan(slow * 2);
    expect(wild).toBeGreaterThan(fast * 1.15);
  });

  it('gets longer and more towards 250 km/h, but no brighter: the road stays a road', () => {
    const [fast, wild] = [film(47), film(69)];
    expect(metres(wild)).toBeGreaterThan(metres(fast) * 1.3);
    for (const speed of [28, 39, 47, 69, 90]) for (const { alpha } of film(speed)) expect(alpha).toBeLessThanOrEqual(0.5);
    // Never white, and warm on the path through the park.
    expect(new Set(film(47).map((l) => l.rgb)).has(0xffffff)).toBe(false);
    expect(film(47, { stage: 3 })[0]!.rgb).not.toBe(film(47)[0]!.rgb);
  });

  it('stays below when he flies, and stops when the picture stands still', () => {
    expect(film(47, { high: 6.5 })).toEqual([]);
    expect(film(47, { vx: 0 })).toEqual([]);
  });
});

const tunnelled = (x: number): boolean => x > 190 && x < 240;

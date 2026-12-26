import { describe, expect, it } from 'vitest';
import type { Session } from '../src/game/Session.ts';
import type { CameraRig } from '../src/rendering/Camera.ts';
import type { Renderer } from '../src/rendering/Renderer.ts';
import { drawSlipstream } from '../src/world/Slipstream.ts';

/** The longest line of wind in a picture 852 high, with the camera going this fast. */
const longest = (vx: number, vy: number): number => {
  let best = 0;
  const batch = { pen: () => batch, ink: () => batch, glow: () => batch, line: (x0: number, y0: number, x1: number, y1: number) => (best = Math.max(best, Math.hypot(x1 - x0, y1 - y0))) };
  const layer = { ix: 0, X: (x: number) => x, Y: (y: number) => 700 - y };
  const r = { viewW: 393, viewH: 852, batch, layers: { front: layer, street: layer } } as unknown as Renderer;
  const s = { speed: 45, bike: { speed: 45, boosting: false, cx: 0, cy: 0 }, track: { ground: { y: () => 0, x0: 0, x1: 1e4 } } } as unknown as Session;
  drawSlipstream(r, s, { vx, vy, px: 5000, py: 300, gain: 0 } as unknown as CameraRig, false);
  return best;
};

describe('The wind around Sammy', () => {
  it('is drawn in short lines when he races down a hill', () => {
    expect(longest(600, -300)).toBeGreaterThan(20);
    expect(longest(600, -300)).toBeLessThan(70);
  });

  it('never shoots up over the whole screen while the camera stands still sideways and settles up or down', () => {
    for (const vx of [0.001, 0.5, 5, 40]) for (const vy of [-900, -60, 60, 900]) expect(longest(vx, vy), `${vx} sideways, ${vy} up`).toBeLessThan(70);
  });
});

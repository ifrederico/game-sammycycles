import { describe, expect, it } from 'vitest';
import { Atlas } from '../src/art/Atlas.ts';
import { drawLife } from '../src/art/LifeArt.ts';
import type { Renderer } from '../src/rendering/Renderer.ts';
import { TOOL, drawUi } from '../src/ui/UiArt.ts';
import { Ui } from '../src/ui/Ui.ts';

const atlas = new Atlas(2048);
drawLife(atlas);
drawUi(atlas);
atlas.pack();

/** Where the pixels of a drawing are, once it has been stamped on 100, 100. `from`: only those at least so bright, as a shadow is not. */
const stamped = (name: string, from = 0): { x: number; y: number }[] => {
  const all: { x: number; y: number }[] = [];
  const pen = { ink: () => pen };
  const batch = {
    pen: () => pen,
    stretch: (s: { u: number; v: number; w: number; h: number }, x: number, y: number) => {
      for (let j = 0; j < s.h; j++) {
        for (let i = 0; i < s.w; i++) {
          const c = atlas.bmp.get(s.u + i, s.v + j);
          if (c >= 0 && (c >> 16) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11 >= from) all.push({ x: x + i, y: y + j });
        }
      }
    },
  };
  new Ui({ batch } as unknown as Renderer, atlas).stamp(name, 100, 100);
  return all;
};

const middle = (all: { x: number; y: number }[]): { x: number; y: number } => ({
  x: all.reduce((n, p) => n + p.x, 0) / all.length,
  y: all.reduce((n, p) => n + p.y, 0) / all.length,
});

const TOOLS = ['icon-bike', 'icon-postcard', 'icon-gear', 'icon-sound', 'icon-mute'];

describe('round buttons', () => {
  const disc = stamped(`ui-lit-${TOOL}`);

  it('have a pixel in their middle', () => {
    expect(middle(disc)).toEqual({ x: 100, y: 100 });
  });

  it.each([...TOOLS, 'icon-cog', 'icon-play', 'icon-restart', 'icon-home', 'icon-lock'])('carry %s in the middle, by the weight of its bright pixels', (name) => {
    const at = middle(stamped(name, 107));
    expect(Math.abs(at.x - 100)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(at.y - 100)).toBeLessThanOrEqual(0.5);
  });

  it.each(TOOLS)('leave glass free around %s', (name) => {
    for (const p of stamped(name)) expect(Math.hypot(p.x - 100, p.y - 100)).toBeLessThan(TOOL / 2 - 2);
  });

  it.each(['icon-gear', 'icon-cog'])('have a gear that is the same from all four sides: %s', (name) => {
    const gear = stamped(name).map((p) => `${p.x - 100},${p.y - 100}`);
    const has = new Set(gear);
    for (const p of gear) {
      const [x, y] = p.split(',').map(Number) as [number, number];
      for (const q of [[-x, y], [x, -y], [y, x]]) expect(has.has(`${q[0]! + 0},${q[1]! + 0}`)).toBe(true);
    }
  });
});

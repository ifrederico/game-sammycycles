import { describe, expect, it } from 'vitest';
import { buildArt } from '../src/art/index.ts';
import { PPM } from '../src/game/GameConfig.ts';
import { Session } from '../src/game/Session.ts';
import type { Renderer } from '../src/rendering/Renderer.ts';
import type { Atmosphere } from '../src/rendering/Lighting.ts';
import { Critters } from '../src/world/Critters.ts';
import { CHINATOWN, MISSION } from '../src/world/Stages.ts';
import { StreetProps } from '../src/world/StreetProps.ts';

interface Somebody { x: number; range: number; look: string }
interface Slot { walkers: Somebody[]; parked: { x: number; name: string } | null; from: number; to: number }

const { atlas } = buildArt();

/** Everything on the first 600 metres of pavement of a neighborhood. */
const pavement = (stage: number, seed: number): Slot[] => {
  const s = new Session();
  s.start({ mode: 'endless', seed, stage, stay: true, intro: false, auto: false, best: 0 });
  const street = new StreetProps(atlas);
  street.reset(seed);
  for (let x = 0; x < 600; x += 7) {
    s.gen.update(x, true);
    street.free(x, x + 7, s.track);
  }
  return [...(street as unknown as { slots: Map<number, Slot> }).slots.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1]);
};

describe('the pavement', () => {
  it('gives everybody a place of their own, however busy the street is', () => {
    let people = 0;
    for (const stage of [0, 2, 3, 4, 6, 7, 9]) {
      for (const seed of [3, 11]) {
        const taken: { a: number; z: number; who: string }[] = [];
        for (const s of pavement(stage, seed)) {
          for (const w of s.walkers) {
            taken.push({ a: w.x - w.range * PPM - 8, z: w.x + w.range * PPM + 8, who: w.look });
            people++;
          }
          if (s.parked) {
            const half = atlas.get(s.parked.name).w / 2;
            taken.push({ a: s.parked.x - half, z: s.parked.x + half, who: s.parked.name });
          }
        }
        taken.sort((p, q) => p.a - q.a);
        for (let i = 1; i < taken.length; i++) {
          expect(taken[i]!.a, `${taken[i - 1]!.who} and ${taken[i]!.who} in stage ${stage}`).toBeGreaterThanOrEqual(taken[i - 1]!.z);
        }
      }
    }
    // And that is not because the streets are empty.
    expect(people).toBeGreaterThan(200);
  });

  it('never shows the same person twice on one screen', () => {
    for (const stage of [MISSION, CHINATOWN]) {
      const crowd = pavement(stage, 21).flatMap((s) => s.walkers);
      for (let i = 0; i < crowd.length; i++) {
        for (let j = i + 1; j < crowd.length && crowd[j]!.x - crowd[i]!.x < 40 * PPM; j++) expect(crowd[j]!.look).not.toBe(crowd[i]!.look);
      }
      expect(new Set(crowd.map((w) => w.look)).size).toBeGreaterThan(12);
    }
  });
});

describe('animals on four legs', () => {
  it('stop in front of a hole and stay in the picture', () => {
    const lip = 30;
    const track = { ground: { x0: 0, x1: 200, y: () => 0, slope: () => 0, isGap: (x: number) => x > lip && x < lip + 6 } };
    for (const kind of ['squirrel', 'dog']) {
      const critters = new Critters(atlas, new StreetProps(atlas));
      const flock = { k: 0, x: 20, kind, look: 0, animals: [{ dx: 0, lift: 16, vx: 9, vy: 0, delay: 0.1, seed: 5, flip: false }], t: -1 };
      (critters as unknown as { flocks: Map<number, unknown> }).flocks.set(0, flock);
      const seen: number[] = [];
      const pen = { fog: () => pen, glow: () => pen, figure: () => pen };
      const batch = { pen: () => pen, sprite: (_: unknown, x: number) => seen.push(x / PPM) };
      const r = { viewW: 900, batch, layers: { street: { X: (x: number) => x, Y: (y: number) => y } } } as unknown as Renderer;
      for (let i = 0; i < 60 * 6; i++) {
        flock.t = i / 60 - 1;
        critters.draw(r, { fog: [0, 0, 0, 0], lamps: 0 } as unknown as Atmosphere, track as never, i / 60);
        expect(seen.length, `${kind} after ${i} pictures`).toBe(i + 1);
      }
      expect(Math.max(...seen)).toBeGreaterThan(lip - 4);
      expect(Math.max(...seen)).toBeLessThan(lip);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { buildArt } from '../src/art/index.ts';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { Autopilot } from '../src/player/Autopilot.ts';
import { LAP } from '../src/world/Stages.ts';
import type { View } from '../src/world/bay/View.ts';
import { Theatre } from './theatre.ts';

const art = buildArt();
const t = new Theatre(art);

/** One number for everything that is in a picture: every quad with its place, its drawing and its colours. */
const print = (): number => {
  const { batch } = t.r;
  const { pos, uv, col, fx } = batch as unknown as Record<string, Float32Array | Uint8Array>;
  let h = batch.count;
  for (const [data, size] of [[pos!, 8], [uv!, 8], [col!, 16], [fx!, 16]] as const) for (let i = 0; i < batch.count * size; i++) h = (Math.imul(h, 31) + Math.round(data[i]! * 16)) | 0;
  return h;
};

const ride = (setup: Parameters<Theatre['begin']>[0], pictures = 240): number[] => {
  t.time = 0;
  t.begin(setup);
  const out: number[] = [];
  for (let i = 0; i < pictures; i++) {
    t.picture();
    out.push(print());
  }
  return out;
};

describe('The border of two places', () => {
  it('is crossed smoothly: neither the light nor the houses at the back jump, wherever the border comes to lie in the end', () => {
    let most = 0;
    let borders = 0;
    for (const seed of [5, 7, 9, 12]) {
      t.begin({ mode: 'endless', seed, stage: 0, stay: false });
      const { session: s, world } = t;
      const pilot = new Autopilot();
      let leg = s.track.legAt(s.bike.cx);
      let was: number[] = [];
      while (s.bike.cx < 8600) {
        for (let i = 0; i < 2; i++) {
          s.input.dive = pilot.decide(s.bike, s.track, PHYSICS_DT).dive;
          s.helmets = 3;
          s.step();
        }
        world.light(s.track, s.bike.cx);
        const now = [...world.air.ground];
        was.forEach((y, i) => (most = Math.max(most, Math.abs(now[i]! - y))));
        was = now;
        if (s.track.legAt(s.bike.cx) !== leg) {
          leg = s.track.legAt(s.bike.cx);
          borders++;
        }
      }
    }
    expect(borders).toBeGreaterThan(30);
    // Pixels in a sixtieth of a second.
    expect(most).toBeLessThan(1.5);
  });
});

describe('A place that never ends', () => {
  it('hands out the metres of the round it is in', () => {
    t.begin({ stage: 1, seed: 3 });
    t.picture();
    const { view } = t.world as unknown as { view: View };
    const seen: number[] = [];
    view.sights([['ship', 250]], 1e5, (_, x, metres) => {
      expect(x).toBe(view.at(metres));
      seen.push(metres);
    });
    expect(seen).toEqual([250, 250 + LAP, 250 + 2 * LAP]);
  });
});

describe('One page, many rides', () => {
  it('shows the same ride again, whatever was ridden in between', () => {
    for (const stage of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      const first = ride({ stage, seed: 7 });
      ride({ stage: (stage + 3) % 10, seed: 4 }, 90);
      ride({ stage: (stage + 6) % 10, seed: 12, stay: false }, 30);
      const again = ride({ stage, seed: 7 });
      expect(again.findIndex((h, i) => h !== first[i]), `place ${stage}`).toBe(-1);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { course } from './helpers.ts';

describe('The loops in the hills of San Francisco', () => {
  it('stand on the road, for the fast ones', () => {
    let seen = 0;
    for (let seed = 1; seed < 9; seed++) {
      const { track, gen } = course(seed);
      for (let x = 0; x < 9000; x += 200) {
        gen.update(x);
        for (const l of track.loops) {
          seen++;
          expect(l.y).toBeCloseTo(track.ground.y(l.x), 5);
          expect(l.minSpeed).toBe(15.5);
        }
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
});

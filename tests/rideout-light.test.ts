import { describe, expect, it } from 'vitest';
import { QuadBatch } from '../src/rendering/QuadBatch.ts';
import { Stage } from '../src/rideout/view/Stage.ts';

/** A stage in full sunset: 44 pixels per metre at Sammy, six metres in front of the camera, and the sun straight ahead. */
const stage = (): Stage => {
  const lens = { z: 0, scale: (z: number) => 264 / z, X: (x: number, z: number) => 132 + (x * 264) / z, Y: (y: number, z: number) => 200 + ((4 - y) * 264) / z };
  return Object.assign(Object.create(Stage.prototype) as Stage, { lens, b: new QuadBatch(), h: 473, sunset: 1, sunny: 0, sunX: 132 });
};
/** What the shader is told about how much sun lies on somebody. */
const told = (s: Stage, x: number, z: number): number => {
  s.pen(x, z, 1, 0);
  return (s.b as unknown as { seedV: number }).seedV;
};

describe('the low sun on the riders', () => {
  it('is strongest right in front of the sun, and does not go out there', () => {
    const s = stage();
    let last = told(s, 0, 6);
    expect(last).toBeGreaterThan(250);
    for (let x = 0.25; x < 9; x += 0.25) {
      const here = told(s, x, 6);
      expect(here).toBeLessThanOrEqual(last);
      last = here;
    }
    expect(last).toBe(0);
  });

  it('leaves whoever is only a few pixels wide alone', () => {
    const s = stage();
    expect(told(s, 0, 30)).toBe(0);
    expect(told(s, 0, 12)).toBeGreaterThan(100);
  });
});

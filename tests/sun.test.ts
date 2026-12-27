import { describe, expect, it } from 'vitest';
import { CITY } from '../src/art/rideout/street/index.ts';
import { sunAt, HOURS } from '../src/rendering/Lighting.ts';

/** A neighborhood is about this long. */
const PLACE = 880;
/** From the pier at dawn, the last place in the list, to the first one at night. */
const DAY = [9, 0, 1, 2, 3, 4, 5, 6, 7];

describe('the sun over San Francisco', () => {
  it('wanders from the right to the left all day, slowly, and never comes back', () => {
    let last: readonly number[] | null = null;
    for (const [i, stage] of DAY.entries()) {
      for (let x = 0; x < PLACE; x++) {
        const before = DAY[i - 1];
        const now = sunAt(before === undefined ? undefined : HOURS[before], HOURS[stage]!, HOURS[(stage + 1) % 10], x, PLACE - x);
        if (last && last[1]! < 1.05) {
          expect(now[0]!, `${HOURS[stage]!.name}, ${x} m`).toBeLessThanOrEqual(last[0]! + 1e-9);
          // At full speed one metre takes three pictures: less than a twentieth of the screen in a second.
          expect(Math.abs(now[0]! - last[0]!) + Math.abs(now[1]! - last[1]!), `${HOURS[stage]!.name}, ${x} m`).toBeLessThan(0.0025);
        }
        last = now;
      }
    }
  });

  it('is down before the lamps of Chinatown are lit', () => {
    expect(sunAt(HOURS[5], HOURS[6]!, HOURS[7], PLACE, 0)[1]).toBeGreaterThan(1.05);
  });
});

describe('the sun at the end of the street in New York', () => {
  it('has no traffic light in front of it at the finish', () => {
    const lights = CITY.sunset.posts.filter((p) => p.names[0]!.startsWith('ro-mast'));
    expect(lights.length).toBeGreaterThan(3);
    // The section is 550 m long and ends at the river.
    for (const p of lights) expect(p.at!).toBeLessThan(550 - 60);
  });
});

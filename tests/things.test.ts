import { describe, expect, it } from 'vitest';
import { Atlas } from '../src/art/Atlas.ts';
import { RIDEOUT_PARTS, SHEET } from '../src/art/rideout/index.ts';
import { drawThings } from '../src/art/rideout/things/index.ts';
import {
  CARS, CAR_SIZE, COATS, FX, OPEN_UMBRELLA, PX, THINGS, THING_DRAWINGS, WEAPONS, brakeSprite, carLayers, doorSprite, flySprite, fxSprite, pickSprite,
  thingSprite, weaponSprite, type FxId,
} from '../src/rideout/Contract.ts';

const atlas = new Atlas(4096, 2048);
drawThings(atlas);
atlas.pack();
const all = (names: readonly string[]): void => expect(names.filter((n) => !atlas.has(n))).toEqual([]);

describe('what stands on the street of the ride-out', () => {
  it('has every car from every side, and no letter is mirrored', () => {
    for (const c of CARS) {
      for (let n = 0; n < COATS[c]; n++) {
        for (const angle of [0, 1, 2] as const) {
          for (const left of [false, true]) {
            const layers = carLayers(c, n, angle, left);
            all(layers.map((l) => l.name));
            if (left && angle && c !== 'carriage') expect(layers.at(-1)!.flip).toBe(false);
          }
        }
        if (c !== 'carriage') all([brakeSprite(c, n)]);
      }
      const back = atlas.get(carLayers(c, 0, 0, false)[0]!.name);
      const [w, , h] = CAR_SIZE[c];
      // As wide as the rules say, so that a gap that looks wide enough is wide enough.
      expect(Math.abs(back.w - 2 - w * PX)).toBeLessThanOrEqual(3);
      expect(back.h).toBeGreaterThan(h * PX * 0.95);
      expect(back.h).toBeLessThan(h * PX * 1.4);
    }
    all((['taxi', 'sedan', 'van'] as const).map(doorSprite));
  });

  it('has every weapon in every position, to pick up and to throw', () => {
    for (const w of WEAPONS) {
      all([pickSprite(w)]);
      for (const k of [0, 1, 2, 3, 4] as const) all(w === 'bread' ? [0, 1, 2, 3].map((wear) => weaponSprite(w, k, wear)) : [weaponSprite(w, k)]);
    }
    all([OPEN_UMBRELLA, ...[0, 1, 2, 3].map((n) => flySprite('balloon', n)), ...[0, 1, 2, 3, 4, 5, 6, 7].map((n) => flySprite('linzer', n))]);
  });

  it('has everything that lies about, and the small things for the moments', () => {
    for (const t of THINGS) for (let n = 0; n < THING_DRAWINGS[t]; n++) all([thingSprite(t, n)]);
    for (const f of Object.keys(FX) as FxId[]) for (let n = 0; n < FX[f][0]; n++) all([fxSprite(f, n)]);
  });

  it('is anchored on whole pixels, as the smaller versions are counted out from there', () => {
    expect(atlas.names().filter((n) => !Number.isInteger(atlas.get(n).ax) || !Number.isInteger(atlas.get(n).ay))).toEqual([]);
  });

  it('stays within its share of the sheet', () => {
    const area = atlas.names().reduce((sum, n) => sum + (atlas.get(n).w + 1) * (atlas.get(n).h + 4), 0);
    expect(area).toBeLessThan(900_000);
  });

  it('fits on the sheet together with the city and the riders', () => {
    const sheet = new Atlas(SHEET.w, SHEET.most);
    for (const part of RIDEOUT_PARTS) part(sheet);
    expect(() => sheet.pack()).not.toThrow();
  });
});

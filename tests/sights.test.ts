import { describe, expect, it } from 'vitest';
import { buildArt } from '../src/art/index.ts';
import { OCEAN_BEACH as OCEAN_BEACH_ART } from '../src/art/bay/OceanBeach.ts';
import { HOURS, Atmosphere, CLEAR } from '../src/rendering/Lighting.ts';

const { atlas } = buildArt();

describe('the sights of San Francisco', () => {
  it('shows only one mast over the park, however wide the screen', () => {
    // 21:9 at the height of the picture.
    expect(atlas.get('pk-sky').w).toBeGreaterThan(840);
  });

  it('leaves room for every painted wall between two columns of the tunnel', () => {
    for (let i = 0; i < 8; i++) expect(atlas.get(`graffiti-${i}`).w).toBeLessThan(58);
  });

  it('keeps the colour of the high sky in the thickest fog', () => {
    for (const hour of HOURS) {
      const clear = new Atmosphere();
      const foggy = new Atmosphere();
      clear.set(hour, hour, 0, CLEAR);
      foggy.set(hour, hour, 0, { ...CLEAR, overcast: 0.18, fog: 0.72 });
      expect(foggy.sky[0]!.distanceTo(clear.sky[0]!), hour.name).toBeLessThan(0.16);
      // Down at the horizon it is fog all the same.
      expect(foggy.fog[0]!).toBeGreaterThan(clear.fog[0]! + 0.3);
    }
  });

  it('never makes the fog of a bright day look like dust', () => {
    // The park and the Haight, where the hour itself is yellow.
    for (const hour of [HOURS[3]!, HOURS[4]!]) {
      const foggy = new Atmosphere();
      foggy.set(hour, hour, 0, { ...CLEAR, fog: 0.72 });
      expect(foggy.haze.z, hour.name).toBeGreaterThanOrEqual(foggy.haze.x);
    }
  });

  it('has three different couples for the lawn of the Mission, and two pictures of every new cellar', () => {
    for (let i = 0; i < 3; i++) expect(atlas.has(`mi-picnic-${i}`)).toBe(true);
    for (const name of ['library', 'trains', 'aquarium', 'clocks', 'painter', 'piano']) expect(atlas.has(`room-${name}-1`), name).toBe(true);
  });

  it('never closes the view of the ocean with more than two houses in a row', () => {
    const theme = OCEAN_BEACH_ART.theme!;
    expect(theme.row).toBe(2);
    expect(theme.fall).toBeGreaterThan(theme.open!);
    for (const name of [...theme.lots, ...theme.shops]) expect(atlas.has(name), name).toBe(true);
  });
});

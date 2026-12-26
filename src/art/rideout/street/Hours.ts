import type { Hour } from '../../../rendering/Lighting.ts';
import type { SectionId } from '../../../rideout/Contract.ts';
import { hash2, noise01 } from '../../../utils/Random.ts';

/** One evening: gold in Harlem, long rays along the park, the blue hour under the signs, and then the sun at the end of the street. */
export const HOUR: Readonly<Record<SectionId, Hour>> = {
  harlem: {
    name: 'GOLDEN HOUR',
    sky: [0x3f86c4, 0x6fabd2, 0xa9cdd0, 0xf0dcae, 0xffd48c],
    light: [1.1, 0.97, 0.8], lift: [0.03, 0.012, 0.03], haze: 0xf6cf96, fog: [0.5, 0.36, 0.2, 0.04],
    sun: [0.3, 0.62, 13, 0.7], sunColor: 0xfff6cf, halo: 0xffdf9a, moon: [0.2, 0.2, 8, 0], stars: 0,
    windows: 0.14, neon: 0.45, lamps: 0, water: 0x5a7fa0, glint: 0xffe2a0, sparkle: 0.7,
    cloud: [1.08, 0.98, 0.86], clouds: 0.55, hero: [1.07, 1.0, 0.92], rim: [0.07, 0.045, 0.01], night: 0.05, ground: [56, 18, 8],
  },
  park: {
    name: 'LONG SHADOWS',
    sky: [0x3b7fb8, 0x6aa8c8, 0xa6c9bc, 0xf2d79a, 0xffc676],
    light: [1.06, 0.96, 0.78], lift: [0.025, 0.018, 0.035], haze: 0xeccf8c, fog: [0.5, 0.36, 0.2, 0.04],
    sun: [0.36, 0.72, 15, 0.9], sunColor: 0xfff2bc, halo: 0xffd484, moon: [0.2, 0.2, 8, 0], stars: 0,
    windows: 0.2, neon: 0.5, lamps: 0.25, water: 0x5a7fa0, glint: 0xffe2a0, sparkle: 0.7,
    cloud: [1.08, 0.94, 0.8], clouds: 0.5, hero: [1.06, 0.99, 0.9], rim: [0.08, 0.05, 0.01], night: 0.1, ground: [60, 22, 10],
  },
  square: {
    name: 'THE LIGHTS',
    sky: [0x161a44, 0x262a66, 0x4a3b86, 0x8b4c94, 0xe0708a],
    light: [0.6, 0.55, 0.84], lift: [0.05, 0.025, 0.08], haze: 0x7a4a8e, fog: [0.4, 0.3, 0.18, 0.03],
    sun: [0.5, 1.3, 0, 0], sunColor: 0xffdf94, halo: 0xff9f62, moon: [0.2, 0.2, 8, 0], stars: 0.15,
    windows: 0.62, neon: 1, lamps: 0.8, water: 0x2a2a5c, glint: 0xf6be38, sparkle: 0.8,
    cloud: [0.6, 0.42, 0.72], clouds: 0.4, hero: [0.95, 0.88, 1.0], rim: [0.12, 0.03, 0.12], night: 0.75, ground: [56, 18, 8],
  },
  sunset: {
    name: 'STRAIGHT INTO THE SUN',
    sky: [0x4a3f86, 0x8d4d8c, 0xdc5f74, 0xff8f56, 0xffd272],
    light: [0.98, 0.76, 0.86], lift: [0.06, 0.012, 0.06], haze: 0xff9d66, fog: [0.44, 0.4, 0.26, 0.05],
    sun: [0.5, 0.86, 30, 1], sunColor: 0xfff0a8, halo: 0xffa24e, moon: [0.2, 0.2, 8, 0], stars: 0,
    windows: 0.3, neon: 0.7, lamps: 0.45, water: 0x7a4a7c, glint: 0xffd27a, sparkle: 1,
    cloud: [1.1, 0.7, 0.62], clouds: 0.6, hero: [1.04, 0.9, 0.88], rim: [0.2, 0.08, 0.02], night: 0.3, ground: [56, 18, 8],
  },
};

/**
 * Evenings are not all alike. `gold`: as above. `rose`: thin high clouds that all turn pink. `rain`: it has just stopped, the air is clear and the
 * road shines. `moon`: they set off late, the lamps are lit already and a large moon stands over the square.
 */
export type Mood = 'gold' | 'rose' | 'rain' | 'moon';
type Day = Readonly<Record<SectionId, Hour>>;
const day = (harlem: Partial<Hour>, park: Partial<Hour>, square: Partial<Hour>, sunset: Partial<Hour>): Day => ({
  harlem: { ...HOUR.harlem, ...harlem }, park: { ...HOUR.park, ...park }, square: { ...HOUR.square, ...square }, sunset: { ...HOUR.sunset, ...sunset },
});

export const MOODS: Readonly<Record<Mood, Day>> = {
  gold: HOUR,
  rose: day(
    {
      sky: [0x6878be, 0x9a8ecb, 0xd2a2c6, 0xf6b4b2, 0xffcfa4], light: [1.08, 0.93, 0.89], lift: [0.045, 0.012, 0.045], haze: 0xf5b6aa,
      sunColor: 0xfff0d6, halo: 0xffb4a4, cloud: [1.12, 0.82, 0.86], clouds: 0.75, hero: [1.07, 0.97, 0.94],
    },
    {
      sky: [0x5a6cb4, 0x8e82c2, 0xcf96be, 0xf8aaa4, 0xffc494], light: [1.06, 0.92, 0.86], lift: [0.045, 0.012, 0.05], haze: 0xf2aa9c,
      sunColor: 0xffeccc, halo: 0xffa898, cloud: [1.12, 0.8, 0.84], clouds: 0.7, hero: [1.06, 0.96, 0.92],
    },
    { sky: [0x2c1a54, 0x4e2874, 0x86398a, 0xca548c, 0xff8c7e], light: [0.68, 0.54, 0.8], lift: [0.065, 0.02, 0.075], haze: 0x9a4a8a },
    { sky: [0x5c3c90, 0xa84a96, 0xea5a88, 0xff827c, 0xffc490], light: [1, 0.74, 0.9], haze: 0xff8c86, halo: 0xff8e78, cloud: [1.12, 0.66, 0.74] },
  ),
  rain: day(
    {
      sky: [0x456a94, 0x6c92ae, 0xa0bcc2, 0xdcdcc6, 0xffe9b8], light: [1, 0.98, 0.92], lift: [0.016, 0.022, 0.045], haze: 0xdcdcc4,
      sunColor: 0xfffbe4, halo: 0xffefbc, windows: 0.3, lamps: 0.2, cloud: [0.86, 0.9, 1], clouds: 0.95, hero: [1.03, 1.01, 0.97],
    },
    {
      sky: [0x3f668e, 0x688faa, 0x9cb8b8, 0xdcd6b0, 0xffe0a0], light: [0.98, 0.97, 0.86], lift: [0.018, 0.024, 0.045], haze: 0xd8d2ac,
      windows: 0.32, lamps: 0.35, cloud: [0.88, 0.9, 0.98], clouds: 0.9, hero: [1.02, 1, 0.94],
    },
    { sky: [0x12224a, 0x20356e, 0x35528e, 0x6a6ca8, 0xc884a0], light: [0.56, 0.58, 0.86], lift: [0.03, 0.035, 0.09], haze: 0x5c5c98 },
    { sky: [0x3c5a96, 0x7484b4, 0xd29aa0, 0xffb266, 0xffe38e], light: [1, 0.84, 0.8], haze: 0xffbc74, halo: 0xffc468, cloud: [0.98, 0.8, 0.78], clouds: 0.8 },
  ),
  moon: day(
    {
      sky: [0x2e4c8a, 0x5c70aa, 0x9c8cb4, 0xe8a48c, 0xffc27a], light: [0.96, 0.84, 0.86], lift: [0.03, 0.018, 0.06], haze: 0xdc9e8c,
      sunColor: 0xffe4a8, halo: 0xffab70, sun: [0.3, 0.8, 15, 0.8], windows: 0.5, neon: 0.75, lamps: 0.5, cloud: [0.98, 0.74, 0.8], hero: [1.02, 0.94, 0.95], night: 0.25,
    },
    {
      sky: [0x24407c, 0x4a5e9e, 0x887eb0, 0xd69094, 0xffb27c], light: [0.88, 0.8, 0.86], lift: [0.032, 0.022, 0.07], haze: 0xc08a94,
      sunColor: 0xffd898, halo: 0xff9c6c, sun: [0.36, 0.9, 16, 0.8], windows: 0.6, neon: 0.8, lamps: 0.65, cloud: [0.9, 0.7, 0.82], hero: [1, 0.93, 0.97], night: 0.35,
    },
    {
      sky: [0x0c1236, 0x162056, 0x2a3a80, 0x4e5298, 0x8c6aa8], light: [0.55, 0.56, 0.86], lift: [0.035, 0.03, 0.09], haze: 0x4e4a8c,
      moon: [0.6, 0.3, 12, 1], stars: 0.6,
    },
    { sky: [0x2c2c70, 0x6c3a84, 0xc44a6c, 0xff7649, 0xffc262], light: [0.92, 0.7, 0.86], haze: 0xf5804e, halo: 0xff8444, stars: 0.3, windows: 0.5, lamps: 0.6 },
  ),
};

/** The very first evening is golden. After that the street decides, between two kinds in turns, so that no evening looks like the one before. */
export const moodOf = (n: number, seed: number): Mood => {
  const other = noise01(hash2(seed, 41)) < 0.5;
  return n < 2 ? 'gold' : n % 2 ? (other ? 'gold' : 'moon') : other ? 'rose' : 'rain';
};

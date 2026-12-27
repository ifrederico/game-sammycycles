import { Vector3 } from 'three';
import { clamp01, lerp, smoothstep } from '../utils/Math.ts';
import { PLACES } from '../world/bay/index.ts';

type RGB = readonly [number, number, number];

/** The light in one neighbourhood. The ride drifts from one hour to the next as the blocks go by. */
export interface Hour {
  name: string;
  /** Sky from zenith to horizon. */
  sky: readonly [number, number, number, number, number];
  /** Multiplies every surface at street level. */
  light: RGB;
  /** Added on top: the colour of the shadows. */
  lift: RGB;
  haze: number;
  /** Share of haze on the skyline, distant blocks, the next block and the street front. */
  fog: readonly [number, number, number, number];
  /** x, y (0 = top, 1 = horizon), radius, halo. */
  sun: readonly [number, number, number, number];
  sunColor: number;
  halo: number;
  moon: readonly [number, number, number, number];
  stars: number;
  /** Share of windows with the lights on. */
  windows: number;
  neon: number;
  /** Street lamps, headlights. */
  lamps: number;
  water: number;
  glint: number;
  sparkle: number;
  cloud: RGB;
  clouds: number;
  hero: RGB;
  rim: RGB;
  night: number;
  /** Height of the skyline, the distant blocks and the next block above street level, in pixels. */
  ground: readonly [number, number, number];
}

/** One per neighbourhood, in riding order. */
export const HOURS: readonly Hour[] = PLACES.map((p) => p.hour);

/** What the weather does to the light. */
export interface Skies {
  /** 0..1 grey lid on the sky. */
  overcast: number;
  rain: number;
  snow: number;
  /** Snow lying on the ground. */
  settled: number;
  fog: number;
  wet: number;
  wind: number;
}

export const CLEAR: Skies = { overcast: 0, rain: 0, snow: 0, settled: 0, fog: 0, wet: 0, wind: 0 };

/** How much of the skyline, the distant blocks, the next block and the street a thick fog swallows. */
const FOGGY = [0.62, 0.52, 0.34, 0.12] as const;

const rgb = (hex: number, out: Vector3): Vector3 => out.set((hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
const tmpA = new Vector3();
const tmpB = new Vector3();

/** Metres in which the sun goes on to where a neighborhood wants it, and in which it sets before the night. */
const SUN_WAY = 400;
const SUN_SETS = 380;
/** So far down that every roof hides it. */
const GONE = 1.12;

/**
 * Where the sun stands: x, y and radius. The light changes at a border, within a few seconds. The sun must not: it takes over from the last place
 * exactly where it stood and wanders on slowly, from the right to the left as the day goes by. `into`: metres since this place has begun, `left`: metres
 * until it ends, `last` and `next`: the hours before and after it.
 */
export const sunAt = (last: Hour | undefined, now: Hour, next: Hour | undefined, into: number, left: number): readonly [number, number, number] => {
  const up = (h: Hour | undefined): boolean => !!h && h.sun[2] > 0;
  if (!up(now)) {
    // It has set already, and goes on down behind the roofs.
    return up(last) ? [last!.sun[0], lerp(GONE, 1.4, smoothstep(0, 160, into)), last!.sun[2]] : [now.sun[0], now.sun[1], now.sun[2]];
  }
  const k = last ? smoothstep(0, SUN_WAY, into) : 1;
  const from = up(last) ? last!.sun : [now.sun[0], 1.25, now.sun[2]];
  const y = lerp(from[1]!, now.sun[1], k);
  return [lerp(from[0]!, now.sun[0], k), next && !up(next) ? lerp(y, GONE, smoothstep(SUN_SETS, 0, left)) : y, lerp(from[2]!, now.sun[2], k)];
};

/** The blended light of this very moment, in the form the shaders want it. */
export class Atmosphere {
  readonly sky = Array.from({ length: 5 }, () => new Vector3());
  /** Row of the horizon, written by the world view. */
  horizon = 170;
  /** 1 while the sun stands just above the roofs with nothing in its way: the hours of long shadows. */
  get lowSun(): number {
    return smoothstep(0.5, 0.74, this.sunY) * (1 - smoothstep(1, 1.12, this.sunY)) * Math.min(1, this.halo) * (1 - 0.6 * this.night);
  }

  /** 1 while the sun stands low and blinds a little. */
  get blaze(): number {
    return this.sunR > 0 ? smoothstep(0.5, 0.75, this.sunY) * (1 - smoothstep(1, 1.12, this.sunY)) * this.halo : 0;
  }

  sunX = 0.7;
  sunY = 0.7;
  sunR = 14;
  halo = 1;
  readonly sun = new Vector3();
  readonly haloColor = new Vector3();
  moonX = 0;
  moonY = 0;
  moonR = 8;
  moon = 0;
  stars = 0;
  windows = 0;
  neon = 0;
  lamps = 0;
  night = 0;
  readonly light = new Vector3(1, 1, 1);
  readonly lift = new Vector3();
  readonly haze = new Vector3();
  readonly fog = [0, 0, 0, 0];
  readonly glass = new Vector3();
  readonly water = new Vector3();
  readonly glint = new Vector3();
  sparkle = 0;
  readonly cloud = new Vector3(1, 1, 1);
  clouds = 0.6;
  readonly hero = new Vector3(1, 1, 1);
  readonly rim = new Vector3();
  readonly ground = [28, 18, 8];
  wet = 0;
  snow = 0;

  /** Blend of two hours with the weather laid over it. `sun` says where the sun stands (x, y, radius) when it goes its own way, see `sunAt`. */
  set(a: Hour, b: Hour, t: number, w: Skies, sun?: readonly [number, number, number]): void {
    const mixHex = (x: number, y: number, out: Vector3): Vector3 => out.copy(rgb(x, tmpA)).lerp(rgb(y, tmpB), t);
    const mixRgb = (x: RGB, y: RGB, out: Vector3): Vector3 => out.set(lerp(x[0], y[0], t), lerp(x[1], y[1], t), lerp(x[2], y[2], t));
    for (let i = 0; i < 5; i++) mixHex(a.sky[i]!, b.sky[i]!, this.sky[i]!);
    mixHex(a.sunColor, b.sunColor, this.sun);
    mixHex(a.halo, b.halo, this.haloColor);
    mixHex(a.haze, b.haze, this.haze);
    mixHex(a.water, b.water, this.water);
    mixHex(a.glint, b.glint, this.glint);
    mixRgb(a.light, b.light, this.light);
    mixRgb(a.lift, b.lift, this.lift);
    mixRgb(a.cloud, b.cloud, this.cloud);
    mixRgb(a.hero, b.hero, this.hero);
    mixRgb(a.rim, b.rim, this.rim);
    // A sun that is setting on one side and rising on the other must not fly across the sky.
    const s = t < 0.5 ? a : b;
    const near = Math.abs(a.sun[0] - b.sun[0]) < 0.2 && a.sun[2] > 0 && b.sun[2] > 0;
    this.sunX = near ? lerp(a.sun[0], b.sun[0], t) : s.sun[0];
    this.sunY = near ? lerp(a.sun[1], b.sun[1], t) : s.sun[1] + (0.5 - Math.abs(t - 0.5)) * 2 * (1.25 - s.sun[1]);
    this.sunR = near ? lerp(a.sun[2], b.sun[2], t) : s.sun[2];
    if (sun) [this.sunX, this.sunY, this.sunR] = sun;
    this.halo = lerp(a.sun[3], b.sun[3], t) * (1 - 0.85 * w.overcast);
    // Two nights that keep the moon in different corners: it sets in one before it rises in the other.
    const m = t < 0.5 ? a.moon : b.moon;
    const away = a.moon[3] > 0 && b.moon[3] > 0 && Math.abs(a.moon[0] - b.moon[0]) > 0.2;
    const seen = a.moon[3] > 0 ? (b.moon[3] > 0 ? null : a.moon) : b.moon;
    this.moonX = away ? m[0] : seen ? seen[0] : lerp(a.moon[0], b.moon[0], t);
    this.moonY = away ? m[1] : seen ? seen[1] : lerp(a.moon[1], b.moon[1], t);
    this.moonR = away ? m[2] : seen ? seen[2] : lerp(a.moon[2], b.moon[2], t);
    this.moon = (away ? m[3] * Math.abs(1 - 2 * t) : lerp(a.moon[3], b.moon[3], t)) * (1 - w.overcast);
    this.stars = lerp(a.stars, b.stars, t) * (1 - w.overcast);
    this.windows = clamp01(lerp(a.windows, b.windows, t) + 0.14 * w.overcast);
    this.neon = clamp01(lerp(a.neon, b.neon, t) + 0.3 * w.overcast);
    this.lamps = clamp01(lerp(a.lamps, b.lamps, t) + 0.35 * w.overcast);
    this.night = lerp(a.night, b.night, t);
    this.sparkle = lerp(a.sparkle, b.sparkle, t) * (1 - 0.7 * w.overcast);
    this.clouds = lerp(a.clouds, b.clouds, t);
    for (let i = 0; i < 4; i++) this.fog[i] = clamp01(lerp(a.fog[i]!, b.fog[i]!, t) + w.fog * FOGGY[i]! + w.overcast * 0.06 + w.snow * 0.08);
    for (let i = 0; i < 3; i++) this.ground[i] = lerp(a.ground[i]!, b.ground[i]!, smoothstep(0, 1, t));
    if (this.sunR > 0 && w.overcast > 0.6) this.sunR *= 1 - smoothstep(0.6, 0.9, w.overcast);

    // Overcast: the sky loses its colour and the light goes flat.
    if (w.overcast > 0) {
      const day = 1 - this.night;
      const grey = tmpA.set(0.62, 0.66, 0.74).multiplyScalar(0.3 + 0.7 * day);
      for (let i = 0; i < 5; i++) this.sky[i]!.lerp(tmpB.copy(grey).multiplyScalar(0.86 + i * 0.045), 0.62 * w.overcast);
      this.haze.lerp(grey, 0.55 * w.overcast);
      this.light.multiply(tmpB.set(0.9, 0.93, 1.0).lerp(tmpA.set(1, 1, 1), 1 - w.overcast));
      this.cloud.multiply(tmpB.set(0.8, 0.83, 0.92).lerp(tmpA.set(1, 1, 1), 1 - w.overcast));
    }
    // Fog: the lights of the city hang in it at night, and no cloud keeps an edge. It lies low, so the top of the sky stays as it was.
    if (w.fog > 0.1) {
      const thick = smoothstep(0.1, 0.72, w.fog);
      // By day it is water and not dust: whatever yellow the haze of the hour has goes out of it, only a low sun may keep it.
      this.haze.lerp(tmpA.set(0.82, 0.87, 0.9), 0.72 * thick * (1 - this.night) * (1 - this.lowSun));
      this.haze.multiplyScalar(1 + 0.3 * thick * this.night).addScalar(0.03 * thick * this.night);
      for (let i = 0; i < 5; i++) this.sky[i]!.lerp(this.haze, thick * (0.06 + i * 0.2));
      this.clouds *= 1 - 0.9 * thick;
      this.stars *= 1 - thick;
    }
    this.wet = w.wet;
    this.snow = w.settled;
    this.glass.copy(this.sky[2]!).lerp(this.sky[1]!, 0.5);
  }
}

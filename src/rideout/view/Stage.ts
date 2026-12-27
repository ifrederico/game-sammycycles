import type { Atlas } from '../../art/Atlas.ts';
import type { QuadBatch } from '../../rendering/QuadBatch.ts';
import type { Renderer } from '../../rendering/Renderer.ts';
import { clamp01, smoothstep } from '../../utils/Math.ts';
import { PAVEMENT } from '../Contract.ts';
import { Layout } from './Layout.ts';
import { Lens } from './Lens.ts';
import type { Sized } from './Sizes.ts';

/** The outline of everything that rides, drives or can be picked up. */
export const INK = 0x141a30;
/** What somebody in the shade of a house is multiplied with. */
const SHADY = 0xb4b2d0;
/** A quarter of the way along the street on which somebody gets into the shade. */
const LONG = 0.55;
/** Metres above his wheels where somebody's hips end: the low sun lies on what is above. */
export const HIPS = 1.05;
/** Metres of shade on the ground per metre of house. */
const SLANT = 0.5;

/** What all parts of the picture share: the lens, the street, the light of this moment, and how a drawing gets onto it. */
export class Stage {
  readonly lens = new Lens();
  readonly layout: Layout;
  r!: Renderer;
  b!: QuadBatch;
  /** Pixels of the picture, with its spare border. */
  w = 264;
  h = 473;
  /** Seconds of city life. */
  time = 0;
  /** And those since the last picture, next to none while a blow holds it. */
  dt = 0;
  calm = false;
  /** How far into the sunset the ride has come, 0..1, and how much of everybody is a mere silhouette. */
  sunset = 0;
  dusk = 0;
  /** The picture is wider than high. */
  wide = false;
  /** Column of the low sun in the picture. */
  sunX = 0;
  /** How much of the sun falls on the street, from the left. */
  sunny = 0;
  /** It has rained. */
  wet = false;
  private house = 0;

  constructor(atlas: Atlas) {
    this.layout = new Layout(atlas);
  }

  /** Share of haze at a distance. Against the sun one sees less far. */
  haze(d: number): number {
    const near = 30 - 14 * this.sunset;
    const k = clamp01((d - near) / (220 - 80 * this.sunset - near));
    return 1 - (1 - k) * (1 - k);
  }

  /** The far end of the street dissolves into the light, so that nothing ever pops up. */
  solid(d: number): number {
    return 1 - smoothstep(190 - 104 * this.sunset, 250 - 120 * this.sunset, d);
  }

  /** How much of the low sun lies on somebody: most near its column, and nothing on whoever is too small to have shoulders. */
  rim(x: number, z: number): number {
    if (this.sunset <= 0) return 0;
    const off = Math.abs(this.lens.X(x, z) - this.sunX) / this.lens.scale(z);
    return this.sunset * (1 - smoothstep(1, 7, off)) * smoothstep(10, 24, this.lens.scale(z));
  }

  /** What passes overhead is gone before it gets behind the display. `top`: its upper edge in the picture. */
  passing(top: number): number {
    // In a wide picture everything hangs lower, and the display leaves the middle free.
    return this.wide ? smoothstep(24, 36, top) : smoothstep(54, 68, top);
  }

  /** Metres from the middle of the street up to which the houses on the left throw their shade. */
  shadeEnd(z: number): number {
    const [list] = this.layout.houses;
    if (!list.length) return -999;
    let i = Math.min(this.house, list.length - 1);
    while (i < list.length - 1 && list[i]!.z1 <= z) i++;
    while (i > 0 && list[i]!.z0 > z) i--;
    this.house = i;
    const h = list[i]!;
    return z < h.z0 || z > h.z1 ? -999 : -this.lens.half(z) - PAVEMENT - h.back + h.height * SLANT;
  }

  inShade(x: number, z: number): boolean {
    return this.sunny > 0.05 && x < this.shadeEnd(z);
  }

  /** How much of somebody lies in the shade, 0..1. It comes over him from front to back, or it would be a switch. */
  shaded(x: number, z: number): number {
    if (this.sunny <= 0.05) return 0;
    let n = 0;
    for (let k = -1.5; k < 2; k++) if (x < this.shadeEnd(z + k * LONG)) n++;
    return n / 4;
  }

  /** The pen for whatever stands there: lit or in the shade, a little lost in the haze, `seen` 0..1. `up`: for a rider, how high above the road he is. The low sun lies on him from the hips upwards. */
  pen(x: number, z: number, seen: number, up = -1): void {
    this.b.pen().fog(this.haze(z - this.lens.z) * 0.8).figure().glow(up < 0 ? 0 : this.lens.Y(up + HIPS, z) / this.h).seed(254 * this.rim(x, z)).ink(between(0xffffff, SHADY, this.shaded(x, z)), seen).stands(this.lens.Y(0, z));
  }

  /** A drawing with its anchor at a point of the picture, `k` times its size. Nothing below the row `hem` is shown. */
  put(a: Sized, x: number, y: number, k: number, flip: boolean, hem: number): void {
    const w = Math.max(1, Math.round(a.w * k));
    const h = Math.max(1, Math.round(a.h * k));
    const l = Math.round(x - (flip ? a.w - a.ax : a.ax) * k);
    const t = Math.round(y - a.ay * k);
    if (l > this.w || l + w < 0 || t > this.h || t + h < 0) return;
    const show = Math.min(h, hem - t);
    if (show <= 0) return;
    // The smallest version that still has a pixel for each of the picture.
    let n = 0;
    while (n + 1 < a.levels.length && a.levels[n + 1]!.w >= w * 0.98) n++;
    const s = a.levels[n]!;
    this.b.patch(l, t, l + w, t, l + w, t + show, l, t + show, flip ? s.u + s.w : s.u, s.v, flip ? s.u : s.u + s.w, s.v + (s.h * show) / h);
  }

  /** The same, turned round its anchor by so many radians, against the clock. */
  turn(a: Sized, x: number, y: number, k: number, flip: boolean, by: number): void {
    let n = 0;
    while (n + 1 < a.levels.length && a.levels[n + 1]!.w >= a.w * k * 0.98) n++;
    const s = a.levels[n]!;
    this.b.spin(s, Math.round(x), Math.round(y), by, (k * a.w) / s.w, flip);
  }

  /** As long as nobody has drawn it. */
  box(x: number, y: number, w: number, h: number, color: number, hem: number): void {
    const l = Math.round(x - w / 2);
    const t = Math.round(y - h);
    const foot = Math.min(Math.round(y), hem);
    if (foot <= t) return;
    this.b.ink(INK).rect(l - 1, t - 1, Math.round(w) + 2, foot - t + 1);
    this.b.ink(color).rect(l, t, Math.round(w), foot - t);
  }
}

/** One colour seen through another. */
export const shade = (c: number, by: number): number =>
  (((c >> 16) * (by >> 16)) / 255 << 16) | ((((c >> 8) & 255) * ((by >> 8) & 255)) / 255 << 8) | (((c & 255) * (by & 255)) / 255);

/** Between two colours. */
export const between = (a: number, b: number, t: number): number =>
  (((a >> 16) + ((b >> 16) - (a >> 16)) * t) << 16) | ((((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t) << 8) | ((a & 255) + ((b & 255) - (a & 255)) * t);

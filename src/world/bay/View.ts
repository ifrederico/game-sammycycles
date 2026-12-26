import type { Atlas, Sprite } from '../../art/Atlas.ts';
import { PPM } from '../../game/GameConfig.ts';
import type { QuadBatch } from '../../rendering/QuadBatch.ts';
import type { Atmosphere } from '../../rendering/Lighting.ts';
import { PARALLAX, type Layer, type Renderer } from '../../rendering/Renderer.ts';
import { clamp } from '../../utils/Math.ts';
import { hash2 } from '../../utils/Random.ts';
import { stageBehind } from '../Buildings.ts';
import { LAP } from '../Stages.ts';
import type { Leg, Track } from '../Track.ts';
import { Spots } from '../../systems/StreetSound.ts';
import { drawVehicle } from '../Vehicle.ts';

/** A stretch of the street, in pixels, where no tree, stall or passer-by stands. `bare`: no houses either. */
export interface Plot {
  readonly x0: number;
  readonly x1: number;
  readonly bare: boolean;
}

/**
 * One layer of the picture, seen from one stretch of one place. Everything a scenery needs to put its sprites
 * where they belong: `x` always counts in pixels of this layer, to the right, and `up` in pixels over the ground of it.
 */
export class View {
  readonly atlas: Atlas;
  r!: Renderer;
  air!: Atmosphere;
  track!: Track;
  layer!: Layer;
  leg!: Leg;
  time = 0;
  seed = 1;
  /** The settings ask for less: leave out flashes and crowds. */
  calm = false;
  /** Where Sammy is, in metres of road. */
  rider = 0;
  /** Row of the picture where the ground of this layer lies. For the street itself ask `road(x)`. */
  row = 0;
  /** First row of the water behind the houses, or -1. */
  water = -1;
  /** Column and row where the lake of the park begins: whatever lies further out ends there. Infinity without one. */
  readonly lake = { x: Infinity, y: Infinity };
  /** How much of the river is in the picture yet, or still, 0..1. Whatever stands in it or on its banks comes and goes with it. */
  river = 0;
  /** Haze between the eye and this layer, 0..1. Already on the pen. */
  fog = 0;
  /** Pixels that `sights` looks further ahead and back than it is asked to. */
  early = 0;

  /** Stretches of the street that a sight has to itself, from a little behind Sammy to as far ahead as the places look. */
  readonly plots: Plot[] = [];
  private readonly known = new Map<string, number>();

  /** A new ride: everything finds its place anew. */
  reset(): void {
    this.plots.length = 0;
    this.known.clear();
  }

  /** Works out once per ride where something stands. Asked again later, the answer could be another one, because the road behind Sammy is forgotten. */
  once(key: string, work: () => number): number {
    let it = this.known.get(key);
    if (it === undefined) this.known.set(key, (it = work()));
    return it;
  }

  /** What can be heard here. Collected while drawing, and told to the sound engine with the next step of the ride. */
  readonly heard = new Spots();

  constructor(atlas: Atlas) {
    this.atlas = atlas;
  }

  /**
   * Something at a pixel of this layer can be heard as Sammy comes past: `cable`, `tram`, `foghorn`, `boat`, `sealion`, `parrots`, `gulls`, `dog`.
   * With `every` it has something to say again after so many seconds. Whatever moves needs an `id` of its own.
   */
  hear(kind: string, x: number, every = 0, id = Math.round(x)): void {
    const px = this.X(x) - this.r.layers.street.X(this.rider * PPM);
    this.heard.add(kind, every > 0 ? id + Math.floor(this.time / every) * 977 : id, this.rider + px / PPM);
  }

  /** Keeps a stretch of the street free for something that everybody should see. Call it from the hook `plots`, well before it comes into the picture. */
  claim(x0: number, x1: number, bare = false): void {
    if (Number.isNaN(x0) || this.plots.some((p) => p.x0 === x0 && p.bare === bare)) return;
    // What lies far behind is not needed any more.
    while (this.plots.length && this.plots[0]!.x1 < this.rider * PPM - 3000) this.plots.shift();
    this.plots.push({ x0, x1, bare });
  }

  get b(): QuadBatch {
    return this.r.batch;
  }

  get width(): number {
    return this.r.viewW;
  }

  /** First pixel of the layer in the picture. */
  get left(): number {
    return this.layer.ix;
  }

  /** How many metres Sammy has come into this place, and how many there are. Less than 0 shortly before it. */
  get into(): number {
    return this.rider - this.leg.x0;
  }

  get length(): number {
    return Number.isFinite(this.leg.plan) ? this.leg.plan - this.leg.x0 : LAP;
  }

  s(name: string): Sprite {
    return this.atlas.get(name);
  }

  /** Column of the picture for a pixel of the layer. */
  X(x: number): number {
    return this.layer.X(x);
  }

  /** Row of the picture for a height over the ground of the layer. */
  Y(up: number): number {
    return this.row - Math.round(up);
  }

  /** Whether a pixel of the layer still belongs to this place. */
  here(x: number): boolean {
    return stageBehind(this.track, x, this.layer.parallax, 480) === this.leg.stage;
  }

  /** The pixel of the layer that is level with Sammy when he has come this many metres into the place. */
  at(metres: number): number {
    return Math.round((this.leg.x0 + metres) * PPM * this.layer.parallax);
  }

  /** Height of the pavement behind the road at a pixel of the street, as a row of the picture. */
  road(x: number, up = 0): number {
    const g = this.track.ground;
    return this.layer.Y(Math.round(g.y(clamp(x / PPM, g.x0, g.x1)) * PPM) + up);
  }

  /** Steepness of the road at a pixel of the street. */
  slope(x: number): number {
    const g = this.track.ground;
    return g.slope(clamp(x / PPM, g.x0, g.x1));
  }

  /** One sprite, standing on its anchor. */
  put(name: string, x: number, up = 0, flip = false): void {
    if (!this.atlas.has(name)) return;
    const s = this.atlas.get(name);
    const px = this.X(x);
    if (px + s.w < -4 || px - s.w > this.r.viewW + 4) return;
    this.b.sprite(s, px, this.Y(up), flip);
  }

  /** How firmly somebody stands at a world pixel: 1, less and less towards a hole in the road, 0 above it. Whatever drives fades with it, or it would be gone from one picture to the next. */
  firm(x: number): number {
    const { ground } = this.track;
    let n = 0;
    while (n < 8 && !ground.isGap((x - n * 6) / PPM) && !ground.isGap((x + n * 6) / PPM)) n++;
    return n / 8;
  }

  /** A vehicle, driving behind the pavement at a pixel of the street and leaning with the hill. A little paler than Sammy's own things, so that nobody waits to bounce off it. */
  vehicle(name: string, x: number, driving = true, lift = 21): void {
    const px = this.X(x);
    if (px < -120 || px > this.r.viewW + 120) return;
    const there = this.firm(x);
    if (!there) return;
    if (name.startsWith('cable-car')) this.hear('cable', x, 9, 1);
    else if (name.startsWith('streetcar')) this.hear('tram', x, 11, 2);
    // It stands on two axles: over the top of a hill the slope in its middle would lift both of them off the road.
    const half = this.s(name).w * 0.32;
    const [a, z] = [this.road(x - half, lift), this.road(x + half, lift)];
    drawVehicle(this.r, this.atlas, name, px, Math.round((a + z) / 2), this.fog + 0.12, 0, Math.atan((a - z) / (2 * half)), driving ? Math.floor(this.time * 14) % 2 : 0, there);
  }

  /** One sprite on the pavement at a pixel of the street, `lift` pixels behind the edge of the road. 8 is the kerb, 24 the wall. */
  stand(name: string, x: number, lift = 24, flip = false): void {
    if (!this.atlas.has(name)) return;
    const s = this.atlas.get(name);
    const px = this.X(x);
    if (px + s.w < -4 || px - s.w > this.r.viewW + 4 || this.track.ground.isGap(x / PPM)) return;
    this.b.sprite(s, px, this.road(x, lift), flip);
  }

  /** The picture of a series that is due now: `name-0`, `name-1`, … */
  frame(name: string, frames: number, fps: number, offset = 0): string {
    return `${name}-${(((Math.floor(this.time * fps) + offset) % frames) + frames) % frames}`;
  }

  /** Calls `fn` for every place, `step` pixels apart, that is in sight and belongs here. `h` is a random number that stays with the place. */
  each(step: number, reach: number, fn: (x: number, h: number, k: number) => void, salt = 0): void {
    const a = Math.floor((this.left - reach) / step);
    const z = Math.ceil((this.left + this.r.viewW + reach) / step);
    for (let k = a; k <= z; k++) if (this.here(k * step)) fn(k * step, hash2(k, this.seed ^ (salt * 0x9e37 + 0x51f1)), k);
  }

  /** Calls `fn` for a list of sights, given in metres into the place. They come again in a ride that never ends, and `metres` counts on: what moves is as far on its way as Sammy has passed it. */
  sights<T>(list: readonly (readonly [what: T, metres: number])[], reach: number, fn: (what: T, x: number, metres: number) => void, lap = LAP): void {
    const p = PPM * this.layer.parallax;
    reach += this.early;
    const round = Number.isFinite(this.leg.plan) ? 0 : Math.max(0, Math.floor(((this.left - reach) / p - this.leg.x0) / lap));
    for (let n = round; n < round + (Number.isFinite(this.leg.plan) ? 1 : 3); n++) {
      for (const [what, metres] of list) {
        const x = this.at(metres + n * lap);
        if (x < this.left - reach || x > this.left + this.r.viewW + reach || !this.here(x)) continue;
        fn(what, x, metres + n * lap);
      }
    }
  }
}

export { LAP, PARALLAX, PPM };

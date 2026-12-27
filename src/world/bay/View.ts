import type { Atlas, Sprite } from '../../art/Atlas.ts';
import { PPM } from '../../game/GameConfig.ts';
import type { QuadBatch } from '../../rendering/QuadBatch.ts';
import type { Atmosphere } from '../../rendering/Lighting.ts';
import { PARALLAX, type Layer, type Renderer } from '../../rendering/Renderer.ts';
import { clamp, lerp } from '../../utils/Math.ts';
import { hash2 } from '../../utils/Random.ts';
import { stageBehind } from '../Buildings.ts';
import { LAP } from '../Stages.ts';
import type { Leg, Track } from '../Track.ts';
import { Spots } from '../../systems/StreetSound.ts';
import { drawVehicle, rests, stance } from '../Vehicle.ts';

/** Pixels above the riding line where the rails lie, behind the pavement. */
const RAIL = 21;
/** From the middle of one part of a streetcar to the next, and folds in the bellows between them. */
const JOINT = 56;
const FOLDS = 6;
/** Pixels to both sides in which something that drives looks for its stretch of road, how much of it is enough, and seconds that it takes to stop. */
const SEEK = 540;
const ROOM = 420;
const HALT = 2.4;

/** The stretch that somebody drives along, and since when. NaN: not yet, or never. */
interface Run {
  from: number;
  to: number;
  since: number;
}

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
  private readonly runs = new Map<number, Run>();

  /** A new ride: everything finds its place anew. */
  reset(): void {
    this.plots.length = 0;
    this.known.clear();
    this.runs.clear();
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

  /**
   * Where something that drives here is by now, in pixels of the street, or NaN if there is no room for it. It looks for a stretch of road near `want` that
   * has no hole in it and suits its length (`rests`), sets out as it comes into the picture, `pace` pixels a second to the right or with a minus to the left, and
   * rolls to a halt before the stretch ends.
   */
  drive(want: number, pace: number, half: number, axle: number, slack: number): number {
    let run = this.runs.get(want);
    if (!run) {
      if (this.track.ground.x1 * PPM < want + SEEK + half) return NaN;
      this.runs.set(want, (run = this.stretch(want, pace, half, axle, slack)));
    }
    if (Number.isNaN(run.from)) return NaN;
    if (Number.isNaN(run.since)) {
      const px = this.X(run.from);
      if (px - half > this.r.viewW + 40) return run.from;
      run.since = this.time;
    }
    const speed = Math.abs(pace);
    const long = Math.abs(run.to - run.from);
    const slow = Math.min(HALT, long / speed);
    const t = Math.max(0, this.time - run.since);
    const u = clamp(t - long / speed + slow / 2, 0, slow);
    return run.from + Math.sign(pace) * (Math.min(t, long / speed - slow / 2) * speed + speed * (u - (u * u) / (2 * slow)));
  }

  private stretch(want: number, pace: number, half: number, axle: number, slack: number): Run {
    const { ground } = this.track;
    const row = (x: number): number => ground.y(x / PPM) * PPM;
    const fits = (x: number): boolean => {
      for (let d = -half; d <= half; d += 10) if (ground.isGap((x + d) / PPM)) return false;
      return rests(row, x, axle, half, slack);
    };
    // Clear of the borders: there the rails turn into a side street.
    const first = Math.max(want - SEEK, (this.leg.x0 + 16) * PPM + half, ground.x0 * PPM + half);
    const last = Math.min(want + SEEK, (this.leg.plan - 28) * PPM - half);
    const best = { from: NaN, to: NaN, since: NaN };
    let most = 60;
    let a = NaN;
    for (let x = first; x <= last + 8; x += 8) {
      const ok = x <= last && fits(x);
      if (ok && Number.isNaN(a)) a = x;
      if (ok || Number.isNaN(a)) continue;
      const z = x - 8;
      // Long enough is long enough. After that the nearest one is the best.
      const worth = Math.min(z - a, ROOM) - Math.abs(clamp(want, a, z) - want) * 0.2;
      if (worth > most) {
        most = worth;
        // As near to where it was wanted as the way still to go allows.
        const from = pace > 0 ? Math.min(Math.max(want, a), Math.max(a, z - ROOM)) : Math.max(Math.min(want, z), Math.min(z, a + ROOM));
        [best.from, best.to] = [Math.round(from), pace > 0 ? z : a];
      }
      a = NaN;
    }
    return best;
  }

  /** A cable car, behind the pavement: a rigid thing, which only ever drives where the road is straight. A little paler than Sammy's own things, so that nobody waits to bounce off it. */
  cableCar(want: number, pace: number): number {
    const name = pace > 0 ? 'cable-car' : 'cable-car-left';
    const half = this.s(name).w / 2;
    const x = this.drive(want, pace, half, half * 0.62, 2.4);
    const px = this.X(x);
    if (!(px > -half - 10 && px < this.r.viewW + half + 10)) return NaN;
    this.hear('cable', x, 9, 1);
    const { y, slope } = stance((q) => this.road(q, RAIL), x, half * 0.62);
    drawVehicle(this.r, this.atlas, name, px, y, this.fog + 0.12, 0, slope);
    return x;
  }

  /** A streetcar in three jointed parts, each on its own slope, with bellows between them that open over a hilltop and close in a valley. */
  tram(coat: string, want: number, pace: number): void {
    const way = Math.sign(pace);
    // Over a sharp hump the bellows would stand open like a fan.
    const x = this.drive(want, pace, JOINT * 1.5, JOINT, 12);
    if (Number.isNaN(x) || this.X(x) < -JOINT * 2 || this.X(x) > this.r.viewW + JOINT * 2) return;
    this.hear('tram', x, 11, 2);
    const row = (q: number): number => this.road(q, RAIL);
    // The parts are as far apart along the road as they are on level ground: on a steep one that is less across the picture.
    const beside = (dir: number): number => {
      let d = JOINT;
      for (let i = 0; i < 3; i++) d = JOINT / Math.hypot(1, (row(x + dir * d) - row(x)) / d);
      return x + dir * d;
    };
    const { b } = this;
    const parts = [beside(way), x, beside(-way)].map((q) => {
      const { y, slope } = stance(row, q, 11);
      return { px: Math.round(this.X(q)), y, slope, c: Math.cos(slope), n: Math.sin(slope) };
    });
    const at = ({ px, y, c, n }: (typeof parts)[number], along: number, up: number): [number, number] => [px + along * c - up * n, y - along * n - up * c];
    b.pen().fog(this.fog + 0.12);
    for (const i of [0, 1]) {
      const [l, r] = way > 0 ? [parts[i + 1]!, parts[i]!] : [parts[i]!, parts[i + 1]!];
      // One edge is that of the left part, the other that of the right one. The folds share out what lies between them.
      const [tl, tr, br, bl] = [at(l, 22, 37), at(r, -22, 37), at(r, -22, 7), at(l, 22, 7)];
      for (let k = 0; k < FOLDS; k++) {
        const [u, w] = [k / FOLDS, (k + 1) / FOLDS];
        b.ink(k % 2 ? 0x56648a : 0x2b3452);
        b.quad(lerp(tl[0], tr[0], u), lerp(tl[1], tr[1], u), lerp(tl[0], tr[0], w), lerp(tl[1], tr[1], w), lerp(bl[0], br[0], w), lerp(bl[1], br[1], w), lerp(bl[0], br[0], u), lerp(bl[1], br[1], u));
      }
      b.ink(0x141a30);
      b.line(tl[0], tl[1], tr[0], tr[1]);
      b.line(bl[0], bl[1], br[0], br[1]);
    }
    for (const i of [2, 1, 0]) {
      const p = parts[i]!;
      drawVehicle(this.r, this.atlas, `tram-${coat}-${i}${way < 0 ? '-left' : ''}`, p.px, p.y, this.fog + 0.12, 0, p.slope);
    }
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

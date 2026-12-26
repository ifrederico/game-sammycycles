import type { Atlas, Sprite } from '../art/Atlas.ts';
import { PPM } from '../game/GameConfig.ts';
import type { LayerName, Renderer } from '../rendering/Renderer.ts';
import type { Curve } from '../physics/TerrainPhysics.ts';
import { hash2 } from '../utils/Random.ts';
import { PLACES } from './bay/index.ts';
import type { Track } from './Track.ts';
import type { Wind } from './Wind.ts';

const MAX = 320;
/** Metres of road that are looked at together when things are laid out. */
const PATCH = 0.5;
/** Metres ahead of Sammy where the street is strewn, and behind him where it is forgotten. */
const AHEAD = 60;
const BEHIND = 34;

/** Share of a level wind that gets under something flat. */
const PUSH = 0.42;

interface Kind {
  art: string;
  /** Metres per second it sinks in still air. */
  sinks: number;
  /** How quickly the air takes it along. */
  light: number;
  /** Wind that gets it off the ground. */
  wakes: number;
}

const KINDS = [
  { art: 'leaf', sinks: 1.25, light: 4.2, wakes: 2.4 },
  { art: 'big-leaf', sinks: 1.05, light: 3.4, wakes: 2.8 },
  { art: 'scrap', sinks: 1.2, light: 4.6, wakes: 2.2 },
] as const satisfies readonly Kind[];
export const LEAF = 0;
export const BIG_LEAF = 1;
export const SCRAP = 2;

/** What lies about, per metre: leaves and scraps of paper; and in which colours. */
export interface Strewn {
  leaves: number;
  scraps: number;
  leaf: readonly number[];
  scrap: readonly number[];
}

const STREWN: readonly Strewn[] = PLACES.map((p) => p.strewn);

/**
 * Leaves and litter. They lie by the kerb until the wind gets hold of them, whirl up behind Sammy, come down
 * again and stay where they land. A fixed number of slots; the oldest makes room for the newest.
 */
export class Loose {
  private readonly x = new Float64Array(MAX);
  private readonly y = new Float64Array(MAX);
  private readonly vx = new Float32Array(MAX);
  private readonly vy = new Float32Array(MAX);
  /** Metres above the riding line where it belongs: further back on the pavement, or nearer. */
  private readonly lift = new Float32Array(MAX);
  /** Turns over as it flies. */
  private readonly turn = new Float32Array(MAX);
  private readonly color = new Uint32Array(MAX);
  private readonly kind = new Uint8Array(MAX);
  /** 0 nothing, 1 lying, 2 in the air, 3 in the air in front of Sammy. */
  private readonly state = new Uint8Array(MAX);
  private readonly art: (readonly Sprite[])[];
  private next = 0;
  private laid = 0;
  private seed = 1;
  private salt = 0;
  /** 0..1, share of the litter that is there. */
  density = 1;

  constructor(atlas: Atlas) {
    this.art = KINDS.map((k) => {
      const list: Sprite[] = [];
      for (let i = 0; atlas.has(`${k.art}-${i}`); i++) list.push(atlas.get(`${k.art}-${i}`));
      return list;
    });
  }

  reset(seed: number, x: number): void {
    this.state.fill(0);
    this.next = this.salt = 0;
    this.seed = seed;
    this.laid = Math.floor((x - BEHIND) / PATCH);
  }

  private put(kind: number, x: number, y: number, lift: number, color: number): number {
    const i = this.next;
    this.next = (this.next + 1) % MAX;
    this.kind[i] = kind;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = this.vy[i] = 0;
    this.lift[i] = lift;
    this.color[i] = color;
    this.turn[i] = (this.salt = (this.salt + 7) % 40) / 10;
    this.state[i] = 1;
    return i;
  }

  /** Something in the air that will find its own way down. */
  fall(kind: number, x: number, y: number, vx: number, vy: number, color: number, front = false): void {
    const i = this.put(kind, x, y, 0, color);
    this.lift[i] = ((i * 5) % 13) / PPM;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.state[i] = front ? 3 : 2;
  }

  /** Strews the street ahead. The same street always has the same litter. */
  lay(track: Track, x: number): void {
    const { ground } = track;
    const to = Math.floor(Math.min(x + AHEAD, ground.x1 - 1) / PATCH);
    if (to - this.laid > 400) this.laid = to - 400;
    for (; this.laid < to; this.laid++) {
      const at = this.laid * PATCH;
      if (at < ground.x0 || ground.isGap(at)) continue;
      const d = STREWN[track.legAt(at).stage]!;
      // The wind has already swept some of it together.
      const heap = Math.max(0, 1 + Math.sin(at * 0.7) * 0.7 + Math.sin(at * 0.23 + 2) * 0.6) * this.density;
      for (let n = 0; n < 3; n++) {
        const h = hash2(this.seed ^ 0x51ed27, this.laid * 4 + n);
        const roll = ((h & 1023) / 1024) * 3;
        const kind = roll < d.leaves * PATCH * heap ? ((h >>> 26) % 2 === 0 ? BIG_LEAF : LEAF)
          : roll < (d.leaves + d.scraps) * PATCH * heap ? SCRAP : -1;
        if (kind < 0) continue;
        const px = at + ((h >>> 10) % 50) / 100;
        // It has come to rest along the far kerb. The road itself stays clean, so that nothing on it looks like something to avoid.
        const lift = (8 + ((h >>> 20) % 6)) / PPM;
        const colors = kind === SCRAP ? d.scrap : d.leaf;
        this.put(kind, px, ground.y(px) + lift, lift, colors[(h >>> 22) % colors.length]!);
      }
    }
  }

  step(dt: number, wind: Wind, ground: Curve, sammyX: number): void {
    for (let i = 0; i < MAX; i++) {
      const state = this.state[i]!;
      if (!state) continue;
      const x = this.x[i]!;
      if (x < sammyX - BEHIND || x > sammyX + AHEAD + 20 || x < ground.x0) {
        this.state[i] = 0;
        continue;
      }
      const k = KINDS[this.kind[i]!]!;
      if (state === 1 && !wind.windy && wind.stir(x) < k.wakes) continue;
      wind.at(x, this.y[i]!);
      const { u, v } = wind;
      if (state === 1) {
        if (Math.abs(u) * PUSH + Math.abs(v) < k.wakes) continue;
        this.state[i] = 2;
        // Straight from under the wheels it goes up like a splash.
        const kick = Math.min(7.5, wind.stir(x) * 0.42) * (0.25 + (i % 7) * 0.13);
        this.vy[i] = 0.6 + Math.abs(v) * 0.3 + kick;
        this.vx[i] = u * 0.35;
      }
      // No two leaves are alike, or they would fly in a flock.
      const grip = Math.min(1, k.light * (0.55 + ((i * 7) % 11) * 0.09) * dt);
      this.vx[i]! += (u - this.vx[i]!) * grip;
      this.vy[i]! += (v - k.sinks - this.vy[i]!) * grip;
      // Flat things slide from side to side on their way down.
      const sway = Math.sin(wind.time * (3 + (i % 5) * 0.7) + i * 1.7) * (0.9 + Math.min(1.6, Math.abs(u) * 0.14));
      this.x[i]! += (this.vx[i]! + sway) * dt;
      this.y[i]! += (this.vy[i]! + sway * sway * 0.4) * dt;
      this.turn[i]! += (1.5 + Math.abs(this.vx[i]!) * 0.7 + Math.abs(this.vy[i]!) * 0.8) * dt * 2.2;
      const floor = ground.y(this.x[i]!) + this.lift[i]!;
      if (this.y[i]! > floor) continue;
      if (ground.isGap(this.x[i]!)) {
        if (this.y[i]! < floor - 7) this.state[i] = 0;
        continue;
      }
      this.y[i] = floor;
      this.vx[i]! *= 1 - Math.min(1, 7 * dt);
      this.vy[i] = 0;
      if (v < 0.6 && Math.abs(u) * PUSH + Math.abs(v) < k.wakes * 0.8) this.state[i] = 1;
    }
  }

  /** `front`: those that drift past before Sammy. `late`: seconds since the last step. */
  draw(r: Renderer, layer: LayerName, front: boolean, late: number, glow: number): void {
    const l = r.layers[layer];
    const b = r.batch;
    b.pen();
    for (let i = 0; i < MAX; i++) {
      const state = this.state[i]!;
      if (!state || (state === 3) !== front) continue;
      const flying = state > 1;
      const px = l.X(Math.round((this.x[i]! + (flying ? this.vx[i]! * late : 0)) * PPM));
      if (px < -8 || px > r.viewW + 8) continue;
      const py = l.Y(Math.round((this.y[i]! + (flying ? this.vy[i]! * late : 0)) * PPM));
      const art = this.art[this.kind[i]!]!;
      const n = art.length;
      if (!n) continue;
      const s = art[flying ? Math.floor(this.turn[i]!) % n : n - 1]!;
      b.ink(this.color[i]!).glow(glow).sprite(s, px, py, flying && (Math.floor(this.turn[i]! / n) & 1) === 1);
    }
    b.pen();
  }

  /** How many there are, and how many of them are in the air. */
  count(): { all: number; flying: number } {
    let all = 0;
    let flying = 0;
    for (const s of this.state) {
      if (s) all++;
      if (s > 1) flying++;
    }
    return { all, flying };
  }
}

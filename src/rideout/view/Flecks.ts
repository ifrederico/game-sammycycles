import { clamp } from '../../utils/Math.ts';
import { PX } from '../Contract.ts';
import type { Sized } from './Sizes.ts';
import type { Stage } from './Stage.ts';

const MAX = 320;

export interface Fleck {
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  /** Random spread of the speed, the same in all directions. */
  jitter?: number;
  /** Random spread of the place. */
  spread?: number;
  life?: number;
  /** Share of its life that is over when one sees it first. */
  from?: number;
  /** Seconds it has flown apart already when one sees it first. */
  ahead?: number;
  gravity?: number;
  drag?: number;
  /** Metres. It is never smaller than a pixel. */
  size?: number;
  /** One of them. */
  colors?: readonly number[];
  /** Drawings instead of a square: a film that runs once over its life, one that goes round, or one of them for each speck. */
  art?: readonly (Sized | null)[];
  play?: 'once' | 'loop' | 'one';
  /** How large the drawings are, 1 = as they are. */
  big?: number;
  alpha?: number;
  /** Ignores the light of the hour. */
  glow?: number;
  /** Grows or shrinks to this share of its size. */
  end?: number;
  /** Drawn out along the way it moves past the camera, by this many seconds. */
  streak?: number;
  /** Does not fly by itself but stays with somebody: where that is now. */
  with?: () => { x: number; y: number; z: number };
}

/**
 * Dust, crumbs, drops, leaves, and the specks in the air that show how fast one is. A fixed block of slots, kept in the order of their
 * distance, so that a crumb can be behind one rider and in front of another.
 */
export class Flecks {
  /** Slots that are in use, from near to far. */
  readonly order = new Int16Array(MAX);
  count = 0;
  readonly z = new Float32Array(MAX);
  /** 0..1, less with reduced effects. */
  density = 1;
  private readonly x = new Float32Array(MAX);
  private readonly y = new Float32Array(MAX);
  private readonly vx = new Float32Array(MAX);
  private readonly vy = new Float32Array(MAX);
  private readonly vz = new Float32Array(MAX);
  private readonly age = new Float32Array(MAX);
  private readonly life = new Float32Array(MAX);
  private readonly gravity = new Float32Array(MAX);
  private readonly drag = new Float32Array(MAX);
  private readonly size = new Float32Array(MAX);
  private readonly end = new Float32Array(MAX);
  private readonly streak = new Float32Array(MAX);
  private readonly alpha = new Float32Array(MAX);
  private readonly glow = new Float32Array(MAX);
  private readonly color = new Uint32Array(MAX);
  private readonly big = new Float32Array(MAX);
  private readonly art: (readonly (Sized | null)[] | null)[] = new Array(MAX).fill(null);
  /** First drawing, and drawings per second: 0 = it stays, -1 = once over its life. */
  private readonly first = new Uint8Array(MAX);
  private readonly pace = new Float32Array(MAX);
  private readonly mate: (Fleck['with'] | null)[] = new Array(MAX).fill(null);
  private seed = 1;

  clear(): void {
    this.life.fill(0);
    this.count = 0;
    this.seed = 1;
  }

  /** Only for looks; the rules never see it. */
  rnd(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  emit(n: number, f: Fleck): void {
    n *= this.density;
    n = Math.floor(n) + (this.rnd() < n % 1 ? 1 : 0);
    const jitter = f.jitter ?? 0;
    const spread = f.spread ?? 0;
    for (; n > 0 && this.count < MAX; n--) {
      let i = 0;
      while (this.life[i]! > 0) i++;
      this.x[i] = f.x + (this.rnd() * 2 - 1) * spread;
      this.y[i] = Math.max(0, f.y + (this.rnd() * 2 - 1) * spread);
      this.z[i] = f.z + (this.rnd() * 2 - 1) * spread;
      this.vx[i] = (f.vx ?? 0) + (this.rnd() * 2 - 1) * jitter;
      this.vy[i] = (f.vy ?? 0) + (this.rnd() * 2 - 1) * jitter;
      this.vz[i] = (f.vz ?? 0) + (this.rnd() * 2 - 1) * jitter;
      this.life[i] = (f.life ?? 0.5) * (0.7 + 0.6 * this.rnd());
      this.age[i] = this.life[i]! * (f.from ?? 0);
      if (f.ahead) {
        // Only apart, not along the street with whoever was hit. And never towards the camera: there they would stick to somebody's face.
        const away = Math.abs(this.vz[i]! - (f.vz ?? 0));
        this.vz[i] = (f.vz ?? 0) + away;
        this.x[i]! += this.vx[i]! * f.ahead;
        this.y[i]! += this.vy[i]! * f.ahead;
        this.z[i]! += away * f.ahead;
      }
      this.gravity[i] = f.gravity ?? 0;
      this.drag[i] = f.drag ?? 0;
      this.size[i] = f.size ?? 0.06;
      this.end[i] = f.end ?? 1;
      this.streak[i] = f.streak ?? 0;
      this.alpha[i] = f.alpha ?? 1;
      this.glow[i] = f.glow ?? 0;
      this.color[i] = f.colors ? f.colors[Math.floor(this.rnd() * f.colors.length)]! : 0xffffff;
      this.art[i] = f.art?.[0] ? f.art : null;
      this.big[i] = f.big ?? 1;
      this.mate[i] = f.with ?? null;
      this.first[i] = f.art && f.play !== 'once' ? Math.floor(this.rnd() * f.art.length) : 0;
      this.pace[i] = f.play === 'once' ? -1 : f.play === 'loop' ? 9 : 0;
      // In its place at once: at the end of the row it would be before or behind the wrong rider for one picture.
      let j = this.count++;
      for (; j > 0 && this.z[this.order[j - 1]!]! > this.z[i]!; j--) this.order[j] = this.order[j - 1]!;
      this.order[j] = i;
    }
  }

  /** `behind`: whatever is nearer than this has flown past. */
  update(dt: number, behind: number): void {
    let n = 0;
    const { order, z } = this;
    for (let k = 0; k < this.count; k++) {
      const i = order[k]!;
      const age = (this.age[i]! += dt);
      if (age >= this.life[i]! || z[i]! < behind) {
        this.life[i] = 0;
        continue;
      }
      const slow = this.drag[i]! > 0 ? Math.exp(-this.drag[i]! * dt) : 1;
      this.vx[i]! *= slow;
      this.vy[i] = this.vy[i]! * slow - this.gravity[i]! * dt;
      this.vz[i]! *= slow;
      this.x[i]! += this.vx[i]! * dt;
      this.y[i]! += this.vy[i]! * dt;
      z[i]! += this.vz[i]! * dt;
      const mate = this.mate[i]?.();
      if (mate) [this.x[i], this.y[i], z[i]] = [mate.x, mate.y, mate.z];
      if (this.y[i]! < 0) {
        this.y[i] = 0;
        this.vy[i]! *= -0.35;
        this.vx[i]! *= 0.6;
        this.vz[i]! *= 0.6;
      }
      // Hardly anything changes places from one picture to the next.
      let j = n++;
      for (; j > 0 && z[order[j - 1]!]! > z[i]!; j--) order[j] = order[j - 1]!;
      order[j] = i;
    }
    this.count = n;
  }

  /** `v`: speed of the camera. */
  draw(s: Stage, i: number, v: number): void {
    const { b, lens } = s;
    const z = this.z[i]!;
    const u = this.age[i]! / this.life[i]!;
    // Specks blink out instead of fading.
    if (u > 0.75 && this.pace[i]! >= 0 && ((i + Math.floor(this.age[i]! * 30)) & 1) === 0) return;
    const k = lens.scale(z);
    const x = Math.round(lens.X(this.x[i]!, z));
    const y = Math.round(lens.Y(this.y[i]!, z));
    if (y > lens.hem(z)) return;
    b.pen().ink(this.color[i]!, this.alpha[i]!).glow(this.glow[i]!).fog(s.haze(z - lens.z));
    const list = this.art[i];
    if (list) {
      const p = this.pace[i]!;
      const n = p < 0 ? Math.floor(u * list.length) : (this.first[i]! + Math.floor(this.age[i]! * p)) % list.length;
      const art = list[n];
      if (art) s.put(art, x, y, (k / PX) * this.big[i]!, false, 9999);
      return;
    }
    if (this.streak[i]! > 0) {
      // Right before the lens it would be a beam.
      if (z - lens.z < 4) return;
      const far = z + Math.max(0, v) * this.streak[i]!;
      const x1 = Math.round(lens.X(this.x[i]!, far));
      const y1 = Math.round(lens.Y(this.y[i]!, far));
      b.line(x + 0.5, y + 0.5, x1 + 0.5, y1 + 0.5, Math.min(2, Math.max(1, Math.round(this.size[i]! * k))));
      return;
    }
    // Never more than a speck, however near it comes.
    const q = clamp(Math.round(this.size[i]! * k * (1 + (this.end[i]! - 1) * u)), 1, 3);
    b.rect(x - (q >> 1), y - (q >> 1), q, q);
  }
}

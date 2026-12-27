import type { Atlas, Sprite } from '../art/Atlas.ts';
import { PPM } from '../game/GameConfig.ts';
import type { Wind } from '../world/Wind.ts';
import type { LayerName, Renderer } from './Renderer.ts';
import { Rings } from './Rings.ts';

const MAX = 700;

export interface Spray {
  /** Metres. */
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  /** Random spread added to the velocity. */
  jx?: number;
  jy?: number;
  life?: number;
  gravity?: number;
  drag?: number;
  /** Pixels for a plain square. */
  size?: number;
  shrink?: boolean;
  color?: number;
  /** 0..1, for steam and smoke. */
  alpha?: number;
  glow?: number;
  /** Sprite frames played over its life. */
  frames?: readonly Sprite[];
  loop?: boolean;
  spin?: number;
  front?: boolean;
  /** Stops at this height. */
  floor?: number;
  /** Comes off the road and never sinks into it: over rising ground it slides along on top. */
  road?: boolean;
  flutter?: number;
  /** 0..1, how much of the wind in the street it takes, slipstream and all. Needs `drag`. */
  airy?: number;
}

/**
 * Dust, sparks, leaves and confetti. A fixed block of slots, reused forever: the oldest speck makes room
 * for the newest and nothing is ever allocated during a ride.
 */
export class Particles {
  private readonly x = new Float64Array(MAX);
  private readonly y = new Float64Array(MAX);
  private readonly vx = new Float32Array(MAX);
  private readonly vy = new Float32Array(MAX);
  private readonly age = new Float32Array(MAX);
  private readonly life = new Float32Array(MAX);
  private readonly grav = new Float32Array(MAX);
  private readonly drag = new Float32Array(MAX);
  private readonly size = new Float32Array(MAX);
  private readonly color = new Uint32Array(MAX);
  private readonly alpha = new Float32Array(MAX);
  private readonly glow = new Float32Array(MAX);
  private readonly angle = new Float32Array(MAX);
  private readonly spin = new Float32Array(MAX);
  private readonly floor = new Float32Array(MAX);
  private readonly flutter = new Float32Array(MAX);
  private readonly airy = new Float32Array(MAX);
  private readonly flags = new Uint8Array(MAX);
  private readonly frames: (readonly Sprite[] | null)[] = new Array(MAX).fill(null);
  private next = 0;
  readonly rings = new Rings();
  /** 0..1, from the reduced-effects setting and the frame-rate governor. */
  density = 1;
  private seed = 1;
  private readonly families = new Map<string, readonly Sprite[]>();
  private readonly atlas: Atlas;

  constructor(atlas: Atlas) {
    this.atlas = atlas;
  }

  /** Cosmetic randomness only; the course never sees it. */
  private rnd(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  /** All frames of an animated sprite, looked up once. */
  family(name: string): readonly Sprite[] {
    let f = this.families.get(name);
    if (!f) {
      const list: Sprite[] = [];
      for (let i = 0; this.atlas.has(`${name}-${i}`); i++) list.push(this.atlas.get(`${name}-${i}`));
      if (!list.length && this.atlas.has(name)) list.push(this.atlas.get(name));
      this.families.set(name, (f = list));
    }
    return f;
  }

  /** Nothing in the air, and the next ride blows up its dust just like the last one with the same course. */
  clear(): void {
    this.life.fill(0);
    this.rings.clear();
    this.next = 0;
    this.seed = 1;
  }

  emit(n: number, s: Spray): void {
    n = n * this.density;
    n = Math.floor(n) + (this.rnd() < n % 1 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const i = this.next;
      this.next = (this.next + 1) % MAX;
      const life = (s.life ?? 0.5) * (0.7 + 0.6 * this.rnd());
      this.x[i] = s.x;
      this.y[i] = s.y;
      this.vx[i] = (s.vx ?? 0) + (this.rnd() * 2 - 1) * (s.jx ?? 0);
      this.vy[i] = (s.vy ?? 0) + (this.rnd() * 2 - 1) * (s.jy ?? 0);
      this.age[i] = 0;
      this.life[i] = life;
      this.grav[i] = s.gravity ?? 0;
      this.drag[i] = s.drag ?? 0;
      this.size[i] = s.size ?? 1;
      this.color[i] = s.color ?? 0xffffff;
      this.alpha[i] = s.alpha ?? 1;
      this.glow[i] = s.glow ?? 0;
      this.angle[i] = s.spin ? this.rnd() * 6.28 : 0;
      this.spin[i] = s.spin ? s.spin * (this.rnd() < 0.5 ? -1 : 1) * (0.6 + 0.8 * this.rnd()) : 0;
      this.floor[i] = s.floor ?? -1e9;
      this.flutter[i] = s.flutter ?? 0;
      this.airy[i] = s.airy ?? 0;
      this.frames[i] = s.frames && s.frames.length ? s.frames : null;
      this.flags[i] = (s.front === false ? 0 : 1) | (s.loop ? 2 : 0) | (s.shrink ? 4 : 0) | (s.road ? 8 : 0);
    }
  }

  update(dt: number, wind: number, street?: Wind): void {
    this.rings.update(dt);
    for (let i = 0; i < MAX; i++) {
      if (this.life[i]! <= 0) continue;
      const age = (this.age[i]! += dt);
      if (age >= this.life[i]!) {
        this.life[i] = 0;
        continue;
      }
      const f = this.flutter[i]!;
      if (this.drag[i]! > 0) {
        const k = Math.exp(-this.drag[i]! * dt);
        this.vx[i] = wind * f + (this.vx[i]! - wind * f) * k;
        this.vy[i]! *= k;
        const a = this.airy[i]!;
        if (a > 0 && street) {
          street.at(this.x[i]!, this.y[i]!);
          this.vx[i]! += street.u * a * (1 - k);
          this.vy[i]! += street.v * a * (1 - k);
        }
      }
      this.vy[i]! -= this.grav[i]! * dt;
      this.x[i]! += (this.vx[i]! + (f > 0 ? Math.sin(age * 5 + i) * f * 1.4 : 0)) * dt;
      this.y[i]! += this.vy[i]! * dt;
      this.angle[i]! += this.spin[i]! * dt;
      if (this.flags[i]! & 8) {
        const least = this.rings.road(this.x[i]!) + (this.frames[i] ? 0.3 : 0.08);
        if (this.y[i]! < least) {
          this.y[i] = least;
          this.vy[i] = Math.max(0, this.vy[i]!);
        }
        continue;
      }
      if (this.y[i]! < this.floor[i]!) {
        this.y[i] = this.floor[i]!;
        this.vy[i]! *= -0.3;
        this.vx[i]! *= 0.6;
        this.spin[i]! *= 0.4;
      }
    }
  }

  /** `front` picks the half that flies in front of Sammy. */
  draw(r: Renderer, layer: LayerName, front: boolean): void {
    this.rings.draw(r, layer, front);
    const l = r.layers[layer];
    const b = r.batch;
    b.pen();
    for (let i = 0; i < MAX; i++) {
      const life = this.life[i]!;
      if (life <= 0 || (this.flags[i]! & 1) !== (front ? 1 : 0)) continue;
      const px = l.X(this.x[i]! * PPM);
      const py = l.Y(this.y[i]! * PPM);
      if (px < -30 || px > r.viewW + 30 || py < -30 || py > r.viewH + 30) continue;
      const u = this.age[i]! / life;
      const fr = this.frames[i];
      b.ink(this.color[i]!, this.alpha[i]!).glow(this.glow[i]!);
      if (fr) {
        const k = this.flags[i]! & 2 ? Math.floor(this.age[i]! * 10) % fr.length : Math.min(fr.length - 1, Math.floor(u * fr.length));
        const s = fr[k]!;
        if (this.spin[i] !== 0) b.spin(s, Math.round(px), Math.round(py), Math.round(this.angle[i]! / 0.785) * 0.785);
        else b.sprite(s, px, py);
      } else {
        const q = this.flags[i]! & 4 ? Math.max(1, Math.round(this.size[i]! * (1 - u))) : this.size[i]!;
        // Specks blink out instead of fading: no half-transparent pixels.
        if (u > 0.72 && ((i + Math.floor(this.age[i]! * 30)) & 1) === 0) continue;
        b.rect(Math.round(px - q / 2), Math.round(py - q / 2), q, q);
      }
    }
    b.pen();
  }
}

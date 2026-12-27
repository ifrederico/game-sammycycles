import type { Atlas } from '../art/Atlas.ts';
import { torn } from '../art/bay/goldengate/fog.ts';
import { Bitmap } from '../art/Bitmap.ts';
import { PPM } from '../game/GameConfig.ts';
import type { Session } from '../game/Session.ts';
import type { Atmosphere } from '../rendering/Lighting.ts';
import type { Particles } from '../rendering/Particles.ts';
import type { LayerName, Renderer } from '../rendering/Renderer.ts';
import { clamp01, lerp, smoothstep } from '../utils/Math.ts';
import { hash2 } from '../utils/Random.ts';
import type { Track } from './Track.ts';

/** Length, height, and the bumps along the top of each bank. */
const BANKS = [[176, 34, 5], [138, 26, 4], [212, 40, 7]] as const;
/** Width of a column of valley mist in pixels, and how many columns share one look at the hills. */
const COLUMN = 4;
const SHARE = 6;
/** Metres over which it ends beside a hole in the road. */
const FADE = 11;
/** The lake gets thicker in steps: share of its depth, and what that step adds. */
const BANDS = [[1, 0.24], [0.68, 0.22], [0.36, 0.2]] as const;

/** Long, low banks that hold together in the middle. Towards the ends, the top and the ground the wind has pulled them into strands; single dots would look like sand. */
export const drawMist = (atlas: Atlas): void => {
  BANKS.forEach(([w, h, bumps], n) => {
    const b = new Bitmap(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = x / (w - 1);
        const v = y / (h - 1);
        const top = 0.44 + 0.16 * Math.sin(u * bumps * Math.PI + n * 1.7) + 0.1 * Math.sin(u * bumps * 5.3 + n);
        const ends = smoothstep(0, 0.4, u) * smoothstep(1, 0.6, u);
        const thick = ends * smoothstep(top - 0.4, top + 0.3, v) * (1 - 0.8 * smoothstep(0.72, 1, v)) * 1.25;
        const hole = 0.12 + 0.86 * torn(x, y, 60 + n * 7);
        if (thick > hole) b.px(x, y, thick > hole + 0.34 ? 0xffffff : 0xe4eaf2);
      }
    }
    atlas.add(`mist-${n}`, b, w >> 1, h - 4);
  });
};

/**
 * Fog with a body: banks drift between the layers of the city, and in the valleys it lies like water, so
 * that Sammy dives into it and comes out again on the other side.
 */
export class Mist {
  private readonly atlas: Atlas;
  private bank = 0;
  /** The holes in the road around the place in question: from, to, from, to. */
  private readonly holes: number[] = [];

  constructor(atlas: Atlas) {
    this.atlas = atlas;
  }

  private tint(air: Atmosphere, lighter: number): number {
    const { haze } = air;
    const c = (v: number): number => Math.round(clamp01(lerp(v, 1, lighter)) * 255);
    return (c(haze.x) << 16) | (c(haze.y) << 8) | c(haze.z);
  }

  /** Banks in front of everything a layer holds so far. `row` is the height they lie at above the sea, at a pixel of the layer. */
  banks(r: Renderer, name: LayerName, air: Atmosphere, amount: number, time: number, row: (wx: number) => number, rise: number): void {
    if (amount < 0.12) return;
    const l = r.layers[name];
    const b = r.batch;
    const step = 118;
    const seed = name.length * 97;
    b.pen().ink(this.tint(air, 0.12 * (1 - air.night)), 0.62 * smoothstep(0.12, 0.7, amount)).glow(1);
    for (let tier = 0; tier < 2; tier++) {
      const drift = time * (5 + tier * 4) * (0.35 + l.parallax);
      const k0 = Math.floor((l.ix + drift - 120) / step);
      const k1 = Math.floor((l.ix + drift + r.viewW + 120) / step);
      for (let k = k0; k <= k1; k++) {
        const h = hash2(k, seed + tier);
        if (h % 100 > 78) continue;
        const wx = Math.round(k * step + ((h >>> 7) % 60) - drift);
        const s = this.atlas.get(`mist-${(h >>> 13) % BANKS.length}`);
        b.sprite(s, l.X(wx), Math.round(l.Y(row(wx))) - rise * tier - ((h >>> 17) % 9), (h & 1) === 1);
      }
    }
    b.pen();
  }

  private look(track: Track, x0: number, x1: number): void {
    this.holes.length = 0;
    for (const f of track.features) if (f.kind === 'gap' && f.x1 > x0 - 40 && f.x0 < x1 + 40) this.holes.push(f.x0, f.x1);
  }

  /** 0 in a hole in the road, 1 from `reach` metres beside it. */
  private clear(x: number, reach: number): number {
    const { holes } = this;
    let k = 1;
    for (let i = 0; i < holes.length; i += 2) k = Math.min(k, clamp01(Math.max(holes[i]! - x, x - holes[i + 1]!) / reach));
    return k;
  }

  /** Height of the lake of fog at a point of the road, in pixels: a little under the average of the hills around it. */
  private level(track: Track, x: number, time: number): number {
    const { ground } = track;
    let sum = 0;
    let n = 0;
    for (let i = -3; i <= 3; i++) {
      const at = x + i * 8;
      // Holes do not count, and what lies next to one counts less: the lake never jumps when one comes near.
      const k = this.clear(at, 5);
      sum += ground.y(at) * k;
      n += k;
    }
    if (n < 0.01) return -1e9;
    return (sum / n) * PPM - 2 + Math.sin(x * 0.35 + time * 0.7) * 3 + Math.sin(x * 0.13 - time * 0.4) * 4;
  }

  /**
   * The mist lying in the valleys. Most of it lies behind the people, a breath of it in front of them, and
   * none in front of whatever one has to react to.
   */
  valleys(r: Renderer, air: Atmosphere, track: Track, amount: number, time: number, share = 1): void {
    if (amount < 0.12) return;
    const l = r.layers.street;
    const b = r.batch;
    const ink = this.tint(air, 0.2 * (1 - air.night));
    const strong = smoothstep(0.12, 0.7, amount) * share;
    const wide = COLUMN * SHARE;
    this.look(track, l.ix / PPM, (l.ix + r.viewW) / PPM);
    let from = this.level(track, (Math.floor(l.ix / wide) * wide) / PPM, time);
    for (let g = Math.floor(l.ix / wide) * wide; g < l.ix + r.viewW + wide; g += wide) {
      const to = this.level(track, (g + wide) / PPM, time);
      for (let i = 0; i < SHARE; i++) {
        const wx = g + i * COLUMN;
        const top = lerp(from, to, i / SHARE);
        const floor = Math.round(track.ground.y((wx + 2) / PPM) * PPM);
        // Towards a hole in the road it sinks and thins out, step by step.
        const near = this.clear((wx + 2) / PPM, FADE);
        const deep = (top - floor) * smoothstep(0, 1, near);
        if (deep < 3) continue;
        const thin = Math.min(1, Math.ceil(near * 5) / 5);
        const x = l.X(wx);
        for (let j = 0; j < BANDS.length; j++) {
          const band = BANDS[j]!;
          const high = Math.round(deep * band[0]);
          b.pen().ink(ink, band[1] * strong * thin).glow(1).rect(x, l.Y(floor + high), COLUMN, high);
        }
      }
      from = to;
    }
    b.pen();
  }

  /** Wheels stir it up. */
  update(s: Session, particles: Particles, air: Atmosphere, amount: number, time: number, dt: number): void {
    const { bike } = s;
    if (amount < 0.3 || bike.mode !== 'ground' || bike.platform || bike.speed < 5) return;
    this.look(s.track, bike.cx, bike.cx);
    if (this.level(s.track, bike.cx, time) - s.track.ground.y(bike.cx) * PPM < 6) return;
    this.bank += dt * bike.speed * 0.9;
    while (this.bank > 1) {
      this.bank--;
      particles.emit(1, {
        x: bike.tip < 0 ? bike.frontX : bike.rearX, y: (bike.tip < 0 ? bike.frontY : bike.rearY) + 0.3, vx: bike.vx * 0.22, vy: 1.7, jx: 2.4, jy: 1.2, life: 0.7, gravity: 1.4, drag: 2.4,
        frames: particles.family('puff'), color: this.tint(air, 0.35), glow: 1,
      });
    }
  }
}

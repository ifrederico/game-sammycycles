import type { Atlas } from '../art/Atlas.ts';
import { BASE_HEIGHT, PPM } from '../game/GameConfig.ts';
import type { Session } from '../game/Session.ts';
import { CLEAR, type Atmosphere, type Skies } from '../rendering/Lighting.ts';
import type { Particles } from '../rendering/Particles.ts';
import type { LayerName, Renderer } from '../rendering/Renderer.ts';
import type { Spots } from '../systems/StreetSound.ts';
import { clamp01, damp, mod } from '../utils/Math.ts';
import { Rng, hash2 } from '../utils/Random.ts';
import { BIG_LEAF, LEAF } from './Loose.ts';
import type { Nature } from './Nature.ts';
import { DRESSING } from './Neighborhoods.ts';
import { PLACES } from './bay/index.ts';
import { CHINATOWN, STAGES } from './Stages.ts';
import type { Track } from './Track.ts';

export type WeatherKind = 'clear' | 'overcast' | 'rain' | 'shower' | 'wind' | 'snow' | 'fog';

const SKIES: Record<WeatherKind, Skies> = {
  clear: CLEAR,
  overcast: { overcast: 0.45, rain: 0, snow: 0, settled: 0, fog: 0.08, wet: 0, wind: 0.3 },
  rain: { overcast: 0.95, rain: 0.7, snow: 0, settled: 0, fog: 0.22, wet: 1, wind: 0.5 },
  // Sun and rain at once.
  shower: { overcast: 0.3, rain: 0.4, snow: 0, settled: 0, fog: 0.06, wet: 0.8, wind: 0.3 },
  wind: { overcast: 0.12, rain: 0, snow: 0, settled: 0, fog: 0, wet: 0, wind: 1 },
  snow: { overcast: 0.75, rain: 0, snow: 0.8, settled: 1, fog: 0.22, wet: 0.1, wind: 0.35 },
  // The lid is thin: every place keeps its own light, and a pale sun shines through.
  fog: { overcast: 0.18, rain: 0, snow: 0, settled: 0, fog: 0.72, wet: 0.25, wind: 0.05 },
};

/** How likely each sky is in each neighbourhood. */
const ODDS: readonly Partial<Record<WeatherKind, number>>[] = PLACES.map((p) => p.weather);

/** Locker → weather. 0 follows the journey. */
export const FIXED_WEATHER: readonly (WeatherKind | null)[] = [null, 'clear', 'rain', 'fog', 'snow', 'wind'];

/** Rain, snow, fog, puddles, steam and falling leaves. Never thick enough to hide the road. */
export class Weather {
  readonly skies: Skies = { ...CLEAR };
  kind: WeatherKind = 'clear';
  /** 0..1, flash of distant lightning. */
  flash = 0;
  /** 0..1, share of drops and flakes. */
  density = 1;
  onThunder: () => void = () => {};
  onSplash: () => void = () => {};
  private readonly atlas: Atlas;
  private seed = 1;
  private fixed: WeatherKind | null = null;
  private rng = new Rng(3);
  /** The place, and the time round, that `kind` was picked for. */
  private stage = 0;
  private cycle = 0;
  private nextFlash = 9;
  private driftBank = 0;
  private steamAt = 0;
  /** Takes over the leaves once they fall. */
  nature: Nature | null = null;
  /** True where nobody stands between two points (metres). */
  clear: (x0: number, x1: number, track: Track) => boolean = () => true;
  private lastPuddle = -1;

  constructor(atlas: Atlas) {
    this.atlas = atlas;
  }

  reset(seed: number, fixed: WeatherKind | null, first: number): void {
    this.seed = seed;
    this.rng = new Rng(seed ^ 0x5bd1e995);
    this.stage = first;
    this.cycle = 0;
    this.turn(fixed);
    this.flash = 0;
    this.nextFlash = 9;
    this.lastPuddle = -1;
    this.driftBank = this.steamAt = 0;
  }

  /** Another sky, at once. */
  turn(fixed: WeatherKind | null): void {
    this.fixed = fixed;
    this.kind = this.pick(this.stage, this.cycle);
    Object.assign(this.skies, SKIES[this.kind]);
  }

  private pick(stage: number, cycle: number): WeatherKind {
    if (this.fixed) return this.fixed;
    const rng = new Rng(hash2(this.seed ^ 0x7f4a7c15, cycle * 16 + stage));
    // The very first street is always sunny: that is the picture on the box.
    if (stage === 0 && cycle === 0) return 'clear';
    // The second time round the fog has come in from the sea.
    if (cycle > 0 && rng.chance(0.25)) return 'fog';
    const odds = Object.entries(ODDS[stage]!) as [WeatherKind, number][];
    return rng.weighted(odds, (o) => o[1])[0];
  }

  update(s: Session, particles: Particles, dt: number): void {
    const { bike, track } = s;
    const leg = track.legAt(bike.cx + 40);
    if (leg.stage !== this.stage || leg.cycle !== this.cycle) {
      this.stage = leg.stage;
      this.cycle = leg.cycle;
      this.kind = this.pick(leg.stage, leg.cycle);
    }
    const want = SKIES[this.kind];
    for (const k of ['overcast', 'rain', 'snow', 'settled', 'fog', 'wet', 'wind'] as const) {
      this.skies[k] = damp(this.skies[k], want[k], k === 'settled' || k === 'wet' ? 0.28 : 0.5, dt);
      if (Math.abs(this.skies[k] - want[k]) < 0.004) this.skies[k] = want[k];
    }

    // Lightning far away, only in real rain.
    this.flash = Math.max(0, this.flash - dt * 2.6);
    if (this.skies.rain > 0.55 && (this.nextFlash -= dt) < 0) {
      this.nextFlash = this.rng.range(11, 26);
      this.flash = 1;
      this.onThunder();
    }

    // Leaves and petals on the wind.
    const d = DRESSING[leg.stage]!;
    const rate = (d.drift * (1 + this.skies.wind * 1.6) + (this.skies.wind > 0.6 && STAGES[leg.stage]!.surface !== 'bridge' ? 4 : 0)) * this.density;
    this.driftBank += rate * dt;
    while (this.driftBank > 1) {
      this.driftBank--;
      const x = bike.cx + this.rng.range(-8, 46);
      this.nature?.loose.fall(this.rng.chance(0.3) ? BIG_LEAF : LEAF, x, bike.cy + this.rng.range(3, 15), 0.5, -1, this.rng.pick(d.driftColors), this.rng.chance(0.3));
    }

    // Steam from the manholes, in the old streets that have it.
    if ((this.steamAt -= dt) < 0) {
      this.steamAt = 0.2;
      this.eachManhole(track, bike.cx - 16, bike.cx + 60, (x) => {
        // Never in anybody's face.
        if (!this.clear(x - 1, x + 3, track)) return;
        particles.emit(0.8, {
          x, y: track.ground.y(x) + 0.5, vx: 0.3, vy: 2.3, jx: 0.7, jy: 0.8, life: 1.5, gravity: -3.2, drag: 2, airy: 0.75, alpha: 0.62, frames: particles.family('steam'), front: false,
        });
      });
    }

    // Puddles go up in spray.
    if (this.skies.wet > 0.3 && bike.mode === 'ground' && !bike.platform && !bike.under) {
      const k = this.puddleAt(track, bike.cx);
      if (k !== this.lastPuddle) {
        this.lastPuddle = k;
        if (k >= 0) {
          particles.emit(16, {
            x: bike.cx, y: track.ground.y(bike.cx) + 0.15, vx: bike.vx * 0.45, vy: 4.6 + bike.speed * 0.1, jx: 4.5, jy: 2.4, life: 0.55, gravity: 21, size: 2, shrink: true, color: 0xbfe0ea,
          });
          this.onSplash();
        }
      }
      if (bike.speed > 5) {
        particles.emit(dt * bike.speed * 1.4, {
          x: bike.tip < 0 ? bike.frontX : bike.rearX, y: (bike.tip < 0 ? bike.frontY : bike.rearY) + 0.1, vx: bike.vx * 0.25 - 2, vy: 2.6, jx: 1.4, jy: 1.2, life: 0.3, gravity: 14, color: 0xa9cbdc,
        });
      }
    }
  }

  /** The manholes close by, for the ear. */
  sounds(track: Track, x: number, out: Spots): void {
    this.eachManhole(track, x - 5, x + 8, (at) => {
      if (this.clear(at - 1, at + 3, track)) out.add('steam', Math.round(at), at);
    });
  }

  private eachManhole(track: Track, a: number, b: number, fn: (x: number) => void): void {
    const step = 23;
    for (let k = Math.floor(a / step); k <= Math.floor(b / step); k++) {
      const h = hash2(k, this.seed ^ 0xabc1);
      if (h % 5 > 1) continue;
      const x = k * step + 3 + ((h >>> 8) % 170) / 10;
      const { stage } = track.legAt(x);
      // Chinatown has it, at night. The other hills do not smoke.
      if (stage !== CHINATOWN || x < a || x > b) continue;
      if (track.ground.isGap(x - 1.5) || track.ground.isGap(x + 1.5)) continue;
      fn(x);
    }
  }

  private puddle(track: Track, k: number): [x: number, w: number] | null {
    const h = hash2(k, this.seed ^ 0x9d2c);
    if (h % 3 !== 0) return null;
    const x = k * 9 + ((h >>> 6) % 60) / 10;
    const g = track.ground;
    // Water gathers in the hollows, not on the slopes.
    if (x < g.x0 + 2 || x > g.x1 - 2 || Math.abs(g.slope(x)) > 0.16 || g.isGap(x - 2) || g.isGap(x + 2)) return null;
    if (STAGES[track.legAt(x).stage]!.surface === 'bridge') return null;
    return [x, 1.2 + ((h >>> 14) % 14) / 10];
  }

  private puddleAt(track: Track, x: number): number {
    for (let k = Math.floor(x / 9) - 1; k <= Math.floor(x / 9); k++) {
      const p = this.puddle(track, k);
      if (p && Math.abs(x - p[0]) < p[1]) return k;
    }
    return -1;
  }

  /** Lids and puddles, on the road. */
  drawGround(r: Renderer, air: Atmosphere, track: Track, time: number): void {
    const l = r.layers.street;
    const b = r.batch;
    const x0 = (l.ix - 20) / PPM;
    const x1 = (l.ix + r.viewW + 20) / PPM;
    if (this.atlas.has('manhole')) {
      const s = this.atlas.get('manhole');
      this.eachManhole(track, x0, x1, (x) => {
        const slope = Math.atan(track.ground.slope(x));
        // Worn down to the colour of the road, so that nobody takes it for something that lies on it.
        b.pen().alpha(0.4).spin(s, Math.round(l.X(x * PPM)), Math.round(l.Y(track.ground.y(x) * PPM)) - 1, slope);
      });
    }
    if (this.skies.wet > 0.25) {
      const a = clamp01((this.skies.wet - 0.25) * 1.6);
      for (let k = Math.floor(x0 / 9) - 1; k <= Math.floor(x1 / 9); k++) {
        const p = this.puddle(track, k);
        if (!p) continue;
        const px = Math.round(l.X(p[0] * PPM));
        const y = Math.round(l.Y(track.ground.y(p[0]) * PPM));
        const w = Math.round(p[1] * PPM * (0.5 + 0.5 * a));
        const sky = air.sky[2]!;
        const c = ((sky.x * 255) << 16) | ((sky.y * 255) << 8) | (sky.z * 255);
        b.pen().glow(0.85).ink(c, 0.62 * a);
        b.rect(px - w, y - 1, w * 2, 2);
        b.rect(px - w + 3, y - 2, w * 2 - 7, 4);
        b.ink(0xffffff, 0.5 * a);
        const g = Math.floor(mod(time * 9 + k * 7, w * 2 - 6));
        b.rect(px - w + 3 + g, y - 1, 3, 1);
      }
    }
    b.pen();
  }

  /** True where a drop would be falling through solid ground. It stays dry down there; under a bridge it does not. */
  private below(r: Renderer, track: Track, px: number, py: number): boolean {
    const l = r.layers.street;
    const x = (l.ix + px) / PPM;
    const { ground } = track;
    if (x < ground.x0 || x > ground.x1 || ground.isGap(x) || STAGES[track.legAt(x).stage]!.surface === 'bridge') return false;
    return py > l.Y(ground.y(x) * PPM) + 3;
  }

  /** Falling water and snow. `depth` 0 = around Sammy, 1 = close to the lens. */
  drawFall(r: Renderer, layer: LayerName, track: Track, time: number, depth: 0 | 1): void {
    const { rain, snow } = this.skies;
    if (rain < 0.02 && snow < 0.02) return;
    const l = r.layers[layer];
    const b = r.batch;
    const W = r.viewW + 60;
    const H = r.viewH + 40;
    const area = (r.viewW * r.viewH) / (480 * BASE_HEIGHT);
    if (rain >= 0.02) {
      const n = Math.floor((depth ? 26 : 120) * rain * this.density * area);
      const fall = depth ? 560 : 430;
      const slant = 0.24 + this.skies.wind * 0.12;
      b.pen().ink(depth ? 0xd9ecf5 : 0xb7d3e6, depth ? 0.34 : 0.42).glow(0.55);
      for (let i = 0; i < n; i++) {
        const h = hash2(i, 77 + depth);
        const y = mod((h >>> 12) % H + time * fall * (0.85 + (h % 30) / 100) + l.iy, H) - 20;
        const x = mod((h % 4096) - time * fall * slant - l.ix, W) - 30;
        const len = depth ? 13 : 5 + (h % 4);
        // Stepped by hand so the streaks stay on the pixel grid.
        const half = len >> 1;
        const px = Math.round(x);
        const py = Math.round(y);
        if (this.below(r, track, px, py + half)) continue;
        b.rect(px, py, 1, half);
        b.rect(px - 1, py + half, 1, len - half);
      }
      if (!depth) {
        // Little crowns where the drops land.
        const m = Math.floor(26 * rain * this.density * area);
        b.pen().ink(0xe4f3fa, 0.75).glow(0.5);
        for (let i = 0; i < m; i++) {
          const beat = time * 3.4 + i * 0.37;
          const h = hash2(i * 131 + Math.floor(beat), 5);
          const wx = l.ix + (h % Math.max(1, r.viewW));
          const x = wx / PPM;
          if (track.ground.isGap(x)) continue;
          const y = Math.round(l.Y(track.ground.y(x) * PPM)) + ((h >>> 12) % 12) - 8;
          const u = beat % 1;
          const px = Math.round(l.X(wx));
          if (u < 0.35) b.rect(px, y - 1, 1, 2);
          else if (u < 0.7) {
            b.rect(px - 2, y - 2, 1, 1);
            b.rect(px + 2, y - 2, 1, 1);
            b.rect(px - 1, y, 3, 1);
          }
        }
      }
    }
    if (snow >= 0.02) {
      const n = Math.floor((depth ? 26 : 120) * snow * this.density * area);
      b.pen().ink(0xffffff, 0.92).glow(0.6);
      for (let i = 0; i < n; i++) {
        const h = hash2(i, 991 + depth);
        const fall = (depth ? 58 : 34) * (0.7 + (h % 60) / 100);
        const y = mod((h >>> 12) % H + time * fall + l.iy, H) - 20;
        const sway = Math.sin(time * (0.8 + (h % 7) * 0.12) + i) * 9;
        const x = mod((h % 4096) + sway - time * (18 + this.skies.wind * 40) - l.ix, W) - 30;
        const q = depth ? 3 : 1 + ((h >>> 5) % 2);
        let dx = 0;
        let dy = 0;
        const air = this.nature?.wind;
        if (air && !depth) {
          // Behind Sammy the flakes whirl along with him.
          const wx = (l.ix + x) / PPM;
          if (air.stir(wx) > 0.5) {
            air.at(wx, (l.Y(0) - y) / PPM, 3);
            dx = (air.u - air.waft(wx)) * 1.3;
            dy = air.v * 1.6;
          }
        }
        if (!this.below(r, track, x + dx, y - dy)) b.rect(Math.round(x + dx), Math.round(y - dy), q, q);
      }
    }
    b.pen();
  }
}

import type { Atlas } from '../art/Atlas.ts';
import { TINY, textWidth } from '../art/Font.ts';
import { C } from '../art/Palette.ts';
import { PPM } from '../game/GameConfig.ts';
import type { Atmosphere } from '../rendering/Lighting.ts';
import type { Renderer } from '../rendering/Renderer.ts';
import { Rng, hash2 } from '../utils/Random.ts';
import type { Spots } from '../systems/StreetSound.ts';
import { PLACES } from './bay/index.ts';
import { BAY_BRIDGE, CHINATOWN } from './Stages.ts';
import type { Track } from './Track.ts';

interface Drifter {
  on: boolean;
  name: string;
  /** Layer pixels. */
  x: number;
  y: number;
  v: number;
  t: number;
}

const DARK: ReadonlySet<number> = new Set([CHINATOWN, BAY_BRIDGE]);
/** How fast balloons and airships fall behind while Sammy rides on: a little nearer than the clouds. */
const ALOFT = 0.075;
/** Pixels of the middle layer between two buoys. */
const BUOY_EVERY = 430;
/** What the little yellow plane has to say. */
const BANNERS = ['BURRITOS! 2 FOR 1', 'HI MOM!', 'RIDE MORE', 'MARRY ME, LOU?', 'FOG TONIGHT', 'HILLS! HILLS! HILLS!', 'MIND THE CABLE'];

/** Boats and blimps: the city minding its own business. Nothing drives on the road: whatever moves there looks like something to run into. */
export class Traffic {
  private readonly atlas: Atlas;
  private rng = new Rng(7);
  private readonly boats: Drifter[] = Array.from({ length: 4 }, () => ({ on: false, name: '', x: 0, y: 0, v: 0, t: 0 }));
  private readonly flyers: Drifter[] = Array.from({ length: 3 }, () => ({ on: false, name: '', x: 0, y: 0, v: 0, t: 0 }));
  private nextBoat = 0;
  private nextFlyer = 4;
  /** Where Sammy is, in metres. */
  private rider = 0;
  /** The middle of the picture, in pixels of the middle layer. */
  private midX = 0;

  constructor(atlas: Atlas) {
    this.atlas = atlas;
  }

  reset(seed: number): void {
    this.rng = new Rng(seed ^ 0x51ed270b);
    for (const v of this.boats) v.on = false;
    for (const v of this.flyers) v.on = false;
    this.nextBoat = 0;
    this.nextFlyer = 4;
  }

  update(r: Renderer, track: Track, x: number, dt: number): void {
    const { rng } = this;
    const ridden = Math.abs(x - this.rider) < 4 ? (x - this.rider) * PPM : 0;
    this.rider = x;
    const leg = track.legAt(x);

    const mid = r.layers.mid;
    this.midX = mid.ix + r.viewW / 2;
    this.nextBoat -= dt;
    if (this.nextBoat <= 0 && PLACES[leg.stage]?.water === 'river') {
      this.nextBoat = rng.range(5, 10);
      const slot = this.boats.find((v) => !v.on);
      if (slot) {
        slot.on = true;
        slot.name = rng.pick(['tugboat', 'sailboat-0', 'sailboat-1', 'barge', 'sailboat-1', 'sailboat-0']);
        const right = rng.chance(0.6);
        slot.x = mid.ix + (right ? r.viewW + 70 : -70);
        slot.y = rng.range(10, 34);
        slot.v = right ? -rng.range(4, 14) : x > 0 ? 240 : 10;
        slot.t = rng.range(0, 9);
      }
    }
    for (const v of this.boats) {
      if (!v.on) continue;
      v.x += v.v * dt;
      v.t += dt;
      if (v.x < mid.ix - 130 || v.x > mid.ix + r.viewW + 160) v.on = false;
    }

    this.nextFlyer -= dt;
    if (this.nextFlyer <= 0) {
      this.nextFlyer = rng.range(12, 26);
      const slot = this.flyers.find((v) => !v.on);
      if (slot) {
        slot.on = true;
        // Nobody goes up in a balloon at night, and birds sleep.
        slot.name = rng.pick(DARK.has(leg.stage) ? ['plane', 'helicopter', 'plane', 'blimp'] : ['plane', 'birds', 'birds', 'blimp', 'helicopter', 'birds', 'balloon-0', 'balloon-1', 'banner-plane']);
        // What has writing on it only ever flies nose first to the right.
        const written = slot.name === 'blimp' || slot.name === 'banner-plane';
        const slow = slot.name === 'blimp' || slot.name.startsWith('balloon');
        const right = !written && rng.chance(0.5);
        // Sammy catches up with whatever hangs in the air.
        slot.x = right || (slow && ridden > 0) ? r.viewW + 60 : -60;
        // Slow ones stay below the numbers in the corners. Those of an upright phone reach further down, with the multiplier and the words for a jump.
        const tall = r.viewH > r.viewW;
        slot.y = written || slot.name.startsWith('balloon') ? (tall ? r.viewH * rng.range(0.28, 0.33) : rng.range(48, 84)) : rng.range(16, 74);
        const speed = slot.name === 'plane' ? 26 : slot.name === 'blimp' ? 6 : slot.name === 'helicopter' ? 24 : slow ? 5 : slot.name === 'banner-plane' ? 17 : 15;
        slot.v = right ? -speed : speed;
        slot.t = slot.name === 'banner-plane' ? rng.int(0, BANNERS.length - 1) * 20 : 0;
      }
    }
    for (const v of this.flyers) {
      if (!v.on) continue;
      v.x += v.v * dt - (v.name === 'blimp' || v.name.startsWith('balloon') ? ridden * ALOFT : 0);
      v.t += dt;
      if (v.x < -100 || v.x > r.viewW + (v.name === 'banner-plane' ? 180 : 100)) v.on = false;
    }
  }

  /** Tells the sound engine what sails close by. */
  sounds(x: number, out: Spots): void {
    // How deep a boat lies in the water is as good as a name.
    for (const v of this.boats) if (v.on && v.name === 'tugboat') out.add('boat', Math.round(v.y * 1000), x + (v.x - this.midX) / PPM);
  }

  /** Placed on the screen, but drawn in the cloud layer: that slides by fractions of a pixel, which have to be made up for. */
  drawSky(r: Renderer, time: number): void {
    const b = r.batch;
    const { shift } = r.layers.clouds;
    for (const v of this.flyers) {
      if (!v.on) continue;
      const animated = v.name === 'birds' || v.name === 'helicopter';
      const name = animated ? `${v.name}-${Math.floor(time * (v.name === 'birds' ? 4 : 14)) % 2}` : v.name;
      if (!this.atlas.has(name)) continue;
      if (name === 'banner-plane') this.banner(r, v.x + shift.x - 14, v.y + shift.y, v.t);
      b.pen().fog(0.25).seed(3).sprite(this.atlas.get(name), v.x + shift.x, v.y + shift.y + Math.sin(v.t * 1.4) * 1.5, v.v < 0);
    }
    b.pen();
  }

  /** Letters on a strip of cloth, flapping behind the plane. The clock of the plane says which words. */
  private banner(r: Renderer, x: number, y: number, t: number): void {
    const b = r.batch;
    const words = BANNERS[Math.floor(t / 20) % BANNERS.length]!;
    const w = textWidth(TINY, words) + 8;
    const nose = Math.round(x) - 9;
    const wave = (px: number): number => Math.round(Math.sin(t * 5 + px * 0.14) * Math.min(1.6, px * 0.06));
    b.pen().fog(0.3).ink(C.slate).line(x + 1, y + 1, nose, y - 1, 1);
    b.pen().fog(0.2).ink(C.paper);
    for (let px = 0; px < w; px += 4) b.rect(nose - px - 4, Math.round(y) - 5 + wave(px), 4, 9);
    b.pen().fog(0.2).ink(C.red);
    let at = nose - w + 4;
    for (const ch of words) {
      b.text(TINY, ch, at, Math.round(y) - 3 + wave(nose - at - 2));
      at += textWidth(TINY, ch) + TINY.gap;
    }
  }

  /** `shown`: 0..1, how much of the river is there. They fade with it. */
  drawBoats(r: Renderer, air: Atmosphere, waterRow: number, time: number, shown: number): void {
    if (shown <= 0) return;
    const l = r.layers.mid;
    const b = r.batch;
    // Buoys mark the channel.
    const buoy = this.atlas.has('buoy') ? this.atlas.get('buoy') : null;
    for (let k = Math.floor((l.ix - 20) / BUOY_EVERY); buoy && k * BUOY_EVERY < l.ix + r.viewW + 20; k++) {
      const h = hash2(k, 0x60a7);
      const x = l.X(k * BUOY_EVERY + (h % 160));
      const y = waterRow + 20 + ((h >>> 9) % 26) + Math.round(Math.sin(time * 1.6 + k) * 1.2);
      b.pen().above().ink(0x10162c, 0.24 * shown).rect(x - 5, y, 10, 1);
      b.pen().alpha(shown).fog(air.fog[2]! * 0.5).above().sprite(buoy, x, y);
    }
    for (const v of this.boats) {
      if (!v.on || !this.atlas.has(v.name)) continue;
      const s = this.atlas.get(v.name);
      const x = l.X(v.x);
      const y = waterRow + v.y + Math.sin(v.t * 1.1) * 0.9;
      b.pen().alpha(shown).fog(air.fog[2]! * (0.9 - v.y * 0.012)).above().sprite(s, x, y, v.v < 0);
      // Wake and reflection.
      b.pen().above().ink(0xffffff, 0.28 * shown);
      const dir = Math.sign(v.v) || 1;
      for (let i = 0; i < 4; i++) b.rect(Math.round(x - dir * (s.w / 2 + 4 + i * 7) - 3), Math.round(y) + (i & 1), 6 - i, 1);
      b.ink(0x10162c, 0.22 * shown);
      for (let i = 0; i < 3; i++) b.rect(Math.round(x - s.w / 2 + 3 + Math.sin(time * 2 + i) * 2 + i * 2), Math.round(y) + 1 + i * 2, s.w - 6 - i * 4, 1);
    }
    b.pen();
  }
}

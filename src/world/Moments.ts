import type { Atlas, Sprite } from '../art/Atlas.ts';
import { C, R } from '../art/Palette.ts';
import { PPM } from '../game/GameConfig.ts';
import type { Session } from '../game/Session.ts';
import type { Atmosphere } from '../rendering/Lighting.ts';
import type { Renderer } from '../rendering/Renderer.ts';
import { clamp, lerp, smoothstep } from '../utils/Math.ts';
import { hash2 } from '../utils/Random.ts';
import { BAY_BRIDGE, CHINATOWN, LAP, PARK_STAGE } from './Stages.ts';
import type { Track } from './Track.ts';

/** Things in the distance are in sight this many metres before and after their neighborhood. */
const NEAR = 280;
/** Metres from shore to shore on the bridge at night. Its sights come again after that, and not after `LAP`. */
const BRIDGE_LAP = 900;
/** Seconds from the launch of a rocket until its last spark is out, and between two launches. */
const ROCKET = 0.7;
const BURST = 2.1;
const EVERY = 0.42;
const FIRE: readonly (readonly [number, number])[] = [
  [C.taxi, C.paper], [C.pink, C.taxi], [C.cyan, C.paper], [C.red, C.peach], [C.mint, C.cyan], [C.paper, C.sky],
];
/** Balloons over the park: sprite, metres into the park, height above the horizon, and how far away (0 near, 1 far). */
const BALLOONS: readonly (readonly [name: string, at: number, height: number, away: number])[] = [
  ['balloon-0', 90, 60, 1], ['big-balloon-1', 330, 88, 0], ['balloon-1', 540, 78, 1],
];

/** Metres into Chinatown where the parade is on, and how many Sammy rides until he has overtaken it: about six seconds. */
const PARADE = 130;
const PASSING = 165;

/** What people tell at home: once per visit every neighborhood below shows something, always at the same place, always far behind the ride. */
export class Moments {
  /** Reduced effects: fewer rockets, no flashes. */
  calm = false;
  private readonly atlas: Atlas;

  constructor(atlas: Atlas) {
    this.atlas = atlas;
  }

  private s(name: string): Sprite | null {
    return this.atlas.has(name) ? this.atlas.get(name) : null;
  }

  /** How many metres Sammy has come in the nearest neighborhood of this kind, less than 0 shortly before it. In one that never ends they start again with every lap. NaN when there is none around. */
  private into(track: Track, x: number, stage: number, lap = LAP): number {
    for (const leg of track.legs) {
      if (leg.stage !== stage || x < leg.x0 - NEAR || x > leg.x1 + NEAR) continue;
      // The first one begins behind the start.
      const m = x - Math.max(0, leg.x0);
      return Number.isFinite(leg.plan) ? m : m % lap;
    }
    return NaN;
  }

  // ------------------------------------------------------------------ behind the skyline: fireworks at the end of the bridge

  drawSky(r: Renderer, air: Atmosphere, s: Session, time: number): void {
    const m = this.into(s.track, s.bike.cx, BAY_BRIDGE, BRIDGE_LAP);
    if (!(m > 560 && m < 720)) return;
    const { shift } = r.layers.skyline;
    const every = this.calm ? EVERY * 2.5 : EVERY;
    const now = Math.floor(time / every);
    for (let n = now - Math.ceil((ROCKET + BURST) / every); n <= now; n++) {
      const h = hash2(n, 0x4f17);
      // They stop one after another towards the end.
      if (m > 640 && h % 80 < m - 640) continue;
      const age = time - n * every;
      const x = Math.round(r.viewW * (0.08 + ((h >>> 3) % 1000) * 0.00086) + shift.x);
      const y = Math.round(air.horizon * (0.2 + ((h >>> 13) % 100) * 0.0042));
      this.rocket(r, x, y, air.horizon, age, h);
    }
    r.batch.pen();
  }

  private rocket(r: Renderer, x: number, y: number, ground: number, age: number, h: number): void {
    const b = r.batch;
    const [first, second] = FIRE[(h >>> 7) % FIRE.length]!;
    if (age < ROCKET) {
      const u = age / ROCKET;
      const at = lerp(ground, y, 1 - (1 - u) * (1 - u));
      b.pen().ink(0xffd9a0, 0.9).glow(1).rect(x, Math.round(at), 1, 3);
      b.ink(0xf4a47b, 0.45).rect(x, Math.round(at) + 3, 1, 6);
      return;
    }
    const t = age - ROCKET;
    if (t > BURST) return;
    const u = t / BURST;
    const open = 1 - (1 - Math.min(1, u * 1.25)) ** 3;
    const fade = 1 - smoothstep(0.5, 1, u);
    const size = 44 + ((h >>> 17) % 34);
    const disc = this.s('glow-disc');
    if (disc && !this.calm) {
      // The sky lights up for a moment.
      const a = 0.09 * (1 - u) ** 2;
      b.pen().ink(first, a).add(1).glow(1);
      for (const k of [0.5, 0.8, 1.15]) {
        const d = size * k * (0.6 + 0.4 * open);
        b.stretch(disc, x - d, y - d, d * 2, d * 2);
      }
    }
    const kind = h % 3;
    const rings = kind === 1 ? 2 : 3;
    for (let ring = 0; ring < rings; ring++) {
      const n = kind === 1 ? 22 : 28 - ring * 7;
      const reach = size * (kind === 1 ? 1 - ring * 0.12 : 1 - ring * 0.32) * open;
      for (let i = 0; i < n; i++) {
        const a = ((i + ring * 0.5) / n) * Math.PI * 2 + (h % 7);
        // Willows hang down, peonies stay round.
        const drop = (kind === 2 ? 34 : 12) * u * u;
        const px = Math.round(x + Math.cos(a) * reach);
        const py = Math.round(y + Math.sin(a) * reach + drop);
        const c = ring === 1 ? second : first;
        // A tail that burns off from behind.
        const back = lerp(kind === 2 ? 0.35 : 0.62, 1, u * u);
        const tx = x + Math.cos(a) * reach * back;
        const ty = y + Math.sin(a) * reach * back + drop * back * back;
        b.pen().ink(c, fade * 0.42).glow(1).line(tx, ty, px + 1, py + 1, 1);
        b.ink(c, fade * 0.75).line(lerp(tx, px, 0.6), lerp(ty, py, 0.6), px + 1, py + 1, 1);
        const spark = u > 0.5 && (hash2(i + ring * 31, Math.floor(t * 12)) & 3) === 0;
        b.ink(spark || u < 0.3 ? C.paper : c, Math.min(1, fade * 1.3)).rect(px, py, 2, 2);
      }
    }
  }

  // ------------------------------------------------------------------ over the trees: balloons in the evening

  drawFar(r: Renderer, air: Atmosphere, s: Session, time: number): void {
    const { track } = s;
    const m = this.into(track, s.bike.cx, PARK_STAGE);
    if (Number.isNaN(m)) return;
    // Where the park never ends, those of the next lap are in sight before the last ones have gone.
    if (!Number.isFinite(track.legAt(s.bike.cx).plan)) this.balloons(r, air, s.bike.cx, m - LAP, time);
    this.balloons(r, air, s.bike.cx, m, time);
    r.batch.pen();
  }

  private balloons(r: Renderer, air: Atmosphere, rider: number, m: number, time: number): void {
    const l = r.layers.far;
    for (const [name, at, height, away] of BALLOONS) {
      const sprite = this.s(name);
      if (!sprite) continue;
      // Each comes past when Sammy is that far into the park. The distant ones pass more slowly.
      const slow = away ? 0.55 : 1;
      const x = l.X(Math.round((rider - m) * PPM * l.parallax)) + (at + (m - at) * (1 - slow)) * PPM * l.parallax + r.viewW * 0.42;
      if (x < -40 || x > r.viewW + 40) continue;
      const climb = clamp((m - at) * 0.08, -14, 18);
      const y = r.viewH * 0.52 - height - climb + Math.sin(time * 0.7 + at) * 2.5;
      r.batch.pen().fog(away ? 0.42 : air.fog[1]! * 0.32).above().sprite(sprite, x, y + sprite.ay * 0.5);
    }
  }

  // ------------------------------------------------------------------ in front of the houses, behind everything that counts

  drawNear(r: Renderer, air: Atmosphere, s: Session, time: number): void {
    const { track, bike } = s;
    const parade = this.into(track, bike.cx, CHINATOWN);
    if (parade > PARADE && parade < PARADE + PASSING) this.dragon(r, air, track, (parade - PARADE) / PASSING, time);
    r.batch.pen();
  }

  /** New Year in the street: a dragon on poles, and those who carry it dance along the pavement in front of the shops. Sammy overtakes them. */
  private dragon(r: Renderer, air: Atmosphere, track: Track, u: number, time: number): void {
    const b = r.batch;
    const l = r.layers.street;
    const parts = 12;
    const gap = 15;
    const tail = this.s('parade-tail');
    const front = this.s(`parade-head-${Math.floor(time * 2.6) & 1}`);
    if (!tail || !front) return;
    const head = Math.round(lerp(r.viewW + (parts + 3) * gap, -64, u));
    const fog = air.fog[3]! + 0.06;
    // It is lit from inside, like the lanterns: where the shops end it goes on shining through the dark.
    const lit = 0.5 * air.lamps;
    const { ground } = track;
    // The pavement where it passes, smoothed: cloth does not follow every kerb.
    const floor = (x: number): number => l.Y(Math.round(ground.y(clamp((l.ix + x) / PPM, ground.x0, ground.x1)) * PPM)) - 15;
    const cloth = (i: number): number => {
      const x = head - i * gap;
      return (floor(x - 24) + floor(x) + floor(x + 24)) / 3 - 50 + Math.sin(time * 5 - i * 0.62) * 6;
    };
    // Carriers first: one under the head, then one under every other hoop.
    for (let i = parts + 1; i >= -1; i -= 2) {
      const x = head - i * gap + (i < 0 ? 4 : 0);
      if (x < -20 || x > r.viewW + 20) continue;
      const beat = time * 2.6 + i * 0.5;
      const who = this.s(`parade-dancer-${(i >> 1) & 1}-${Math.floor(beat) & 1}`);
      const foot = floor(x) - Math.round(Math.abs(Math.sin(beat * Math.PI)) * 3);
      const top = Math.round(cloth(i));
      if (who) b.pen().fog(fog).above().sprite(who, x, foot);
      b.pen().fog(fog).above().ink(0x141a30).rect(x + 4, top, 4, foot - 9 - top);
      b.ink(R.wood[3]).rect(x + 5, top, 2, foot - 10 - top);
    }
    b.pen().fog(fog).above().glow(lit).sprite(tail, head - (parts + 0.4) * gap, cloth(parts + 1));
    for (let i = parts; i >= 1; i--) {
      const s = this.s(`parade-body-${(i >> 1) & 1}`);
      if (s) b.pen().fog(fog).above().glow(lit).sprite(s, head - i * gap, cloth(i));
      if (i % 4 === 1) r.lights.round(head - i * gap, Math.round(cloth(i)) + 20, 44, 0xff7a50, 0.35 * air.lamps);
    }
    b.pen().fog(fog).above().glow(lit).sprite(front, head, cloth(0) - 4);
    r.lights.round(head + 10, Math.round(cloth(0)) + 14, 60, 0xffa060, 0.45 * air.lamps);
    // Confetti in its wake.
    const bits = this.calm ? 0 : 46;
    for (let i = 0; i < bits; i++) {
      const h = hash2(i, 0xc0f);
      const t = (time * (0.24 + (h % 10) * 0.012) + (h % 1000) / 1000) % 1;
      const cx = head - 10 - ((h >>> 5) % (parts * gap)) + Math.sin(time * 3 + i) * 4;
      b.pen().fog(fog).above().ink(FIRE[h % 5]![0], 1 - t).rect(Math.round(cx), Math.round(cloth(6) - 34 + t * 84), 2, (Math.floor(time * 8) + i) & 1 ? 1 : 2);
    }
  }
}

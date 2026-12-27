import { THEMES } from '../art/bay/index.ts';
import type { Atlas, Sprite } from '../art/Atlas.ts';
import { mix } from '../art/Bitmap.ts';
import { VEHICLES } from '../art/StreetArt.ts';
import { C, R, ramp } from '../art/Palette.ts';
import { PPM } from '../game/GameConfig.ts';
import type { Session } from '../game/Session.ts';
import type { Atmosphere } from '../rendering/Lighting.ts';
import { MARGIN, type Layer, type Renderer } from '../rendering/Renderer.ts';
import type { Curve, LoopTrack, Platform } from '../physics/TerrainPhysics.ts';
import { TAU, clamp, clamp01, lerp } from '../utils/Math.ts';
import { hash2 } from '../utils/Random.ts';
import { PLACES } from './bay/index.ts';
import { BAY_BRIDGE, CHINATOWN, HAIGHT, MISSION, OCEAN_BEACH, RUSSIAN_HILL, STAGES, WHARF } from './Stages.ts';
import { SURFACE } from './Border.ts';
import type { Metro } from './Metro.ts';
import type { Nature } from './Nature.ts';
import { type Feature, type Leg, type Pickup, type Track, waterOf } from './Track.ts';
import { RoadEdges } from './RoadEdges.ts';
import { coastBetween } from './Shore.ts';

/** Foot of the shops under a rooftop route, in pixels above the riding line. */
const ROOF_SHOP_LIFT = 10;
/** The low houses on the hills are made of painted boards. Where a street has no shops of its own, these are under them. */
const BOARDS = [ramp(0x9cc4ae), ramp(0xa6bfd8), ramp(0xf0bd9c), ramp(0xe8aab4), ramp(0xe9d7a6)] as const;
const LOW_SHOPS = ['shop-icecream', 'shop-flowers', 'shop-records', 'shop-books', 'shop-laundromat', 'shop-tea'] as const;
/** Pixels of cut stone between the city and the water, and of turf that rounds off into a pond. */
const QUAY = 48;
const BANK = 15;

/** Name tablets of the stations, by neighbourhood. */
const STATION: Record<number, number> = { [RUSSIAN_HILL]: 0, [OCEAN_BEACH]: 1, [HAIGHT]: 2, [MISSION]: 3, [CHINATOWN]: 4, [WHARF]: 5 };
const SIGNS = ['', 'sign-gap', 'sign-water', 'sign-up', 'sign-down', 'sign-up'];
const SPIN: Record<Pickup['kind'], { name: string; frames: number; fps: number }> = {
  star: { name: 'star', frames: 6, fps: 9 },
  coffee: { name: 'coffee', frames: 4, fps: 6 },
  pizza: { name: 'pizza', frames: 4, fps: 6 },
  bell: { name: 'bell', frames: 4, fps: 8 },
  postcard: { name: 'postcard', frames: 4, fps: 6 },
};

/** Everything the bike can touch, drawn exactly where the physics says it is. */
export class CourseArt {
  private readonly atlas: Atlas;
  private readonly missing = new Set<string>();
  metro: Metro | null = null;
  nature: Nature | null = null;
  private readonly edges: RoadEdges;

  constructor(atlas: Atlas) {
    this.atlas = atlas;
    this.edges = new RoadEdges(atlas);
  }

  /** Looks a sprite up without ever stopping the game over a missing drawing. */
  private s(name: string): Sprite | null {
    if (this.atlas.has(name)) return this.atlas.get(name);
    if (!this.missing.has(name)) {
      this.missing.add(name);
      if (import.meta.env.DEV) console.warn(`missing sprite ${name}`);
    }
    return null;
  }

  // ------------------------------------------------------------------ road

  /** One road height per screen column, for the terrain shader. */
  writeHeights(r: Renderer, track: Track): void {
    const l = r.layers.street;
    const out = r.heightData;
    const w = r.viewW + MARGIN * 2;
    let f0 = 0;
    const gaps = track.features;
    let leg = track.legAt((l.ix - MARGIN) / PPM);
    let seen: Leg | null = null;
    /** Is there a bridge on the left and on the right of this neighborhood? */
    let left = false;
    let right = false;
    for (let i = 0; i < w; i++) {
      const x = (l.ix + i - MARGIN + 0.5) / PPM;
      if (x > leg.x1) leg = track.legAt(x);
      const stage = STAGES[leg.stage]!;
      const dry = stage.surface !== 'bridge';
      if (leg !== seen) {
        seen = leg;
        const n = track.legs.indexOf(leg);
        left = dry && n > 0 && STAGES[track.legs[n - 1]!.stage]!.surface === 'bridge' && !coastBetween(track.legs[n - 1]!.stage, leg.stage);
        right = dry && n + 1 < track.legs.length && STAGES[track.legs[n + 1]!.stage]!.surface === 'bridge' && !coastBetween(leg.stage, track.legs[n + 1]!.stage);
      }
      const y = track.ground.y(x);
      let surf: number = SURFACE[stage.surface];
      let row = l.Y(Math.round(y * PPM));
      let edge = 99;
      let half = 0;
      while (f0 < gaps.length && (gaps[f0]!.kind !== 'gap' || gaps[f0]!.x1 < x - QUAY / PPM)) f0++;
      const g = gaps[f0];
      if (g && g.kind === 'gap') {
        const pond = stage.surface === 'park';
        if (x >= g.x0 && x <= g.x1) {
          if (g.data === 3) {
            // Stairs up from the station: earth starts under the ramp.
            surf = 13;
            edge = g.platform ? (g.y0 - g.platform.curve.y(x)) * PPM + 9 : 0;
          }
          else if (g.data === 1 && !dry) surf = 11;
          else if (g.data === 0) {
            // How far this column is from the near edge, and how wide the hole is: the ground shader breaks its walls out of the earth.
            surf = 10;
            row = l.Y(Math.round(lerp(g.y0, g.y1, (x - g.x0) / (g.x1 - g.x0)) * PPM));
            edge = (x - g.x0) * PPM;
            half = (g.x1 - g.x0) * PPM;
          } else {
            // Water: how far the bank is and how wide the water shape its bed.
            const water = l.Y(Math.round(waterOf(g) * PPM));
            const before = x - g.x0 < g.x1 - x;
            const from = (before ? x - g.x0 : g.x1 - x) * PPM;
            surf = 12;
            row = water;
            edge = pond ? from - BANK : from;
            half = (g.x1 - g.x0) * 0.5 * PPM - (pond ? BANK : 0);
            if (pond && from < BANK) {
              // The lawn rounds off into the pond.
              const top = l.Y(Math.round((before ? g.y0 : g.y1) * PPM));
              const u = from / BANK;
              surf = 14;
              row = Math.round(top + (water - top + 3) * (1 - Math.sqrt(1 - u * u)));
              edge = 99;
              half = before ? -1.1 : 1.1;
            }
          }
        } else if (g.data !== 3) {
          const from = Math.abs(x < g.x0 ? g.x0 - x : x - g.x1) * PPM;
          // Nothing breaks off at a pond, and the city stands on cut stone wherever it meets a river.
          // 200 more on the far side of it, which has the light.
          if (g.data === 0 || !dry) edge = x < g.x0 ? from : 200 + from;
          else if (!pond && from < QUAY) edge = x < g.x0 ? -1 - from : -101 - from;
        }
      }
      if (right && (leg.x1 - x) * PPM < QUAY) edge = -1 - (leg.x1 - x) * PPM;
      else if (left && (x - leg.x0) * PPM < QUAY) edge = -101 - (x - leg.x0) * PPM;
      const k = i * 4;
      out[k] = row;
      // The fraction tells the ground shader the neighborhood.
      out[k + 1] = surf + leg.stage * 0.04;
      out[k + 2] = half || track.ground.slope(x);
      out[k + 3] = edge;
    }
  }

  /** Runs `fn` over the visible pixel columns of a curve. */
  private columns(r: Renderer, l: Layer, curve: Curve, x0: number, x1: number, step: number, fn: (px: number, row: number, wx: number) => void): void {
    const a = Math.max(Math.round(x0 * PPM), l.ix - 4);
    const b = Math.min(Math.round(x1 * PPM), l.ix + r.viewW + 6);
    // Planks and wires give way under Sammy.
    const flex = this.nature?.flex.curve === curve ? this.nature.flex : null;
    for (let w = Math.ceil(a / step) * step; w < b; w += step) fn(l.X(w), l.Y(Math.round(curve.y((w + step / 2) / PPM) * PPM)) - (flex ? flex.lift((w + step / 2) / PPM) : 0), w);
  }

  private visible(r: Renderer, l: Layer, x0: number, x1: number, pad = 40): boolean {
    return x1 * PPM > l.ix - pad && x0 * PPM < l.ix + r.viewW + pad;
  }

  // ------------------------------------------------------------------ behind the road

  drawBehind(r: Renderer, air: Atmosphere, s: Session): void {
    const l = r.layers.street;
    for (const f of s.track.features) {
      if (!this.visible(r, l, f.x0 - 8, f.x1 + 8, 120)) continue;
      // It belongs to the place it stands in, wherever Sammy is.
      const { stage } = s.track.legAt((f.x0 + f.x1) / 2);
      if (f.kind === 'roof') this.roofWalls(r, l, f, stage);
      else if (f.kind === 'tower') this.tower(r, l, f, stage, air.fog[3]! + 0.04);
      else if (f.kind === 'cable') this.cable(r, l, f, false);
    }
    r.batch.pen();
  }

  private roofWalls(r: Renderer, l: Layer, f: Feature, stage: number): void {
    const b = r.batch;
    const p = f.platform!;
    const x0 = Math.round(f.x0 * PPM);
    const x1 = Math.round(f.x1 * PPM);
    // The shops stand a little lower than their neighbours, so their signs fit under the roof line.
    const street = l.Y(Math.round(f.y0 * PPM) + ROOF_SHOP_LIFT);
    // Brick in Chinatown, painted boards on the hills.
    const boards = stage !== CHINATOWN;
    const walls = (boards ? BOARDS : [R.brick, R.terracotta, R.sand, R.plum, R.brown])[f.data % 5]!;
    b.pen();
    // Side wall towards the vanishing point.
    const cx = r.viewW / 2;
    const roofL = l.Y(Math.round(p.curve.y(f.x0) * PPM));
    const roofR = l.Y(Math.round(p.curve.y(f.x1) * PPM));
    for (const [e, row] of [[x0, roofL], [x1, roofR]] as const) {
      const x = l.X(e);
      const back = cx + (x - cx) * 0.88;
      if (e === x0 ? back >= x : back <= x) continue;
      b.ink(mix(walls[1], C.navy, 0.2));
      b.quad(Math.round(x), row + 4, Math.round(back), row + 2, Math.round(back), street, Math.round(x), street);
    }
    // Wall up to the roof line, then shopfronts along the pavement.
    this.columns(r, l, p.curve, f.x0, f.x1, 2, (px, row, w) => {
      b.ink(((w >> 3) & 7) === 0 ? walls[1] : walls[2]);
      b.rect(px, row + 3, 2, street - row - 3);
    });
    // Courses of brick or boards, and a cornice for the gutter.
    const wx = l.X(x0);
    const top = Math.max(roofL, roofR) + 3;
    if (boards) {
      for (let y = top + 6; y < street - 2; y += 3) b.ink(walls[1], 0.5).rect(wx, y, x1 - x0, 1);
      b.ink(C.cream).rect(wx, top, x1 - x0, 3);
      for (let q = 5; q < x1 - x0 - 4; q += 9) b.rect(wx + q, top + 4, 3, 3);
      b.ink(mix(C.cream, C.navy, 0.3)).rect(wx, top + 3, x1 - x0, 1);
      for (let q = 5; q < x1 - x0 - 4; q += 9) b.rect(wx + q + 2, top + 4, 1, 3);
    } else for (let y = top + 5, i = 0; y < street - 2; y += 4, i++) {
      b.ink(walls[1], 0.55);
      b.rect(wx, y, x1 - x0, 1);
      b.ink(i % 3 ? walls[1] : walls[3]!, 0.5);
      for (let q = (i & 1) * 6 + 4; q < x1 - x0 - 4; q += 24) b.rect(wx + q, y + 1, 4, 3);
    }
    const names = this.shopNames(stage);
    let x = x0 + 4;
    let i = 0;
    b.pen();
    // Up to four such roofs stand in a row, 20 metres from one to the next, with two shops below each. The whole row goes through the list once, so no shop comes twice.
    const first = Math.round(f.x0 / 20) * 2;
    while (x < x1 - 40) {
      const h = hash2(f.seed, i);
      const s = i < 2 ? this.s(names[(first + i) % names.length]!) : undefined;
      i++;
      if (!s || x + s.w > x1 - 2) {
        // What is left over gets posters and a side door.
        const wall = this.s('lot-wall');
        if (wall && x + wall.w <= x1 - 2) {
          b.pen().sprite(wall, l.X(x) + wall.ax, street);
          x += wall.w;
        }
        x += 24;
        continue;
      }
      if (l.X(x) < r.viewW + 8 && l.X(x) + s.w > -8) {
        b.seed(h >>> 8);
        b.sprite(s, l.X(x) + s.ax, street);
      }
      x += s.w + ((h >>> 5) % 3) * 6;
    }
    b.pen();
    b.ink(C.navy, 0.35);
    b.rect(l.X(x1) - 1, roofR + 3, 1, street - roofR - 3);
    b.pen();
  }

  private shopNames(stage: number): readonly string[] {
    const own = THEMES[STAGES[stage]!.id]?.shops ?? [];
    // Too few of its own would stand side by side with themselves.
    return own.length > 4 ? own : [...own, ...LOW_SHOPS.slice(own.length)];
  }

  private awningShop(r: Renderer, l: Layer, f: Feature): void {
    const s = this.s(`awning-shop-${f.seed % 4}`);
    if (!s) return;
    r.batch.pen().seed(f.seed).sprite(s, l.X(((f.x0 + f.x1) / 2) * PPM), l.Y(Math.round(f.y0 * PPM) + 10));
  }

  private tower(r: Renderer, l: Layer, f: Feature, stage: number, fog: number): void {
    const mid = ((f.x0 + f.x1) / 2) * PPM;
    const deck = l.Y(Math.round(f.y0 * PPM) + 10);
    r.batch.pen().fog(fog);
    this.bridgeTower(r, l.X(mid), deck, (PLACES[stage]?.bridge ?? PLACES[BAY_BRIDGE]!.bridge!).tower);
  }

  bridgeTower(r: Renderer, x: number, deck: number, name: string): void {
    const s = this.s(name);
    if (s && x > -90 && x < r.viewW + 90) r.batch.sprite(s, x, deck);
  }

  private cable(r: Renderer, l: Layer, f: Feature, front: boolean): void {
    const b = r.batch;
    const p = f.platform!;
    const deck = Math.round(f.y0 * PPM);
    b.pen();
    if (!front) {
      b.ink(0x8f9cba, 0.75);
      this.columns(r, l, p.curve, f.x0 + 3, f.x1 - 1, 24, (px, row) => b.rect(px, row, 1, Math.max(0, l.Y(deck + 10) - row)));
      return;
    }
    this.columns(r, l, p.curve, f.x0, f.x1, 1, (px, row, w) => {
      b.ink(R.brown[1]);
      b.rect(px, row, 1, 6);
      b.ink(C.cream);
      b.rect(px, row, 1, 1);
      b.ink((w & 7) < 2 ? R.brown[3] : R.brown[2]);
      b.rect(px, row + 1, 1, 3);
    });
  }

  /** It stands on the road itself: it leaves the asphalt where he rides in, and comes down on it again a little further on, where he rides out. */
  private loop(r: Renderer, l: Layer, lp: LoopTrack, air: Atmosphere, time: number): void {
    const b = r.batch;
    const n = 72;
    const neon = lp.style === CHINATOWN;
    // Paper thin at both ends, so that a wheel would not feel where it begins.
    const at = (a: number, thick: number): [number, number] => {
      const rad = lp.r + thick * Math.min(1, a / 0.7, (TAU - a) / 0.7);
      return [l.X((lp.x + (lp.drift * a) / TAU + rad * Math.sin(a)) * PPM), l.Y((lp.y + lp.r - rad * Math.cos(a)) * PPM)];
    };
    // Legs of the frame.
    b.pen().ink(R.iron[2]);
    const ground = l.Y(lp.y * PPM + 8);
    for (const k of [-0.86, -0.4, 0.4, 0.86]) {
      const x = l.X((lp.x + lp.drift / 2 + lp.r * k * 1.12) * PPM);
      const top = l.Y((lp.y + lp.r + lp.r * Math.sqrt(1 - k * k) * 0.9) * PPM);
      b.rect(Math.round(x), top, 2, ground - top);
    }
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU;
      const a1 = ((i + 1) / n) * TAU;
      const [x0, y0] = at(a0, 0.46);
      const [x1, y1] = at(a1, 0.46);
      const [x2, y2] = at(a1, 0.12);
      const [x3, y3] = at(a0, 0.12);
      b.pen().ink(i % 6 === 0 ? R.steel[3] : R.steel[1]);
      b.quad(x0, y0, x1, y1, x2, y2, x3, y3);
      b.pen().ink(neon ? (((i >> 1) + Math.floor(time * 14)) % 4 === 0 ? C.paper : i % 12 < 6 ? C.pink : C.cyan) : C.cream);
      if (neon) b.glow(0.4 + 0.6 * air.neon);
      b.line(x3, y3, x2, y2, 2);
    }
    b.pen();
  }

  // ------------------------------------------------------------------ on the road, behind Sammy

  drawOn(r: Renderer, air: Atmosphere, s: Session, time: number): void {
    const l = r.layers.street;
    const { track } = s;
    this.edges.paint(r, track);
    for (const f of track.features) {
      if (!this.visible(r, l, f.x0 - 3, f.x1 + 3, 60)) continue;
      if (f.kind === 'subway') this.subway(r, l, f, track.legAt(f.x0).stage, time);
    }
    for (const f of track.features) {
      if (!this.visible(r, l, f.x0 - 3, f.x1 + 3, 60)) continue;
      switch (f.kind) {
        case 'kicker': this.kicker(r, l, f, track); break;
        case 'taxi': this.taxi(r, l, f, air, time, PLACES[track.legAt(f.x0).stage]!.cars); break;
        case 'roof': this.roofTop(r, l, f); break;
        case 'scaffold': this.scaffold(r, l, f, track); break;
        // On the pavement: behind the road all of it but the cloth would be hidden.
        case 'awning': this.awningShop(r, l, f); this.awning(r, l, f, time); break;
        case 'cable': this.cable(r, l, f, true); break;
        case 'sign': this.sign(r, l, f, track); break;
        case 'loop': this.loop(r, l, f.loop!, air, time); break;
        case 'gap': this.gapEdges(r, l, f, track); break;
        default: break;
      }
    }
    for (const p of track.pickups) if (this.visible(r, l, p.x, p.x, 30)) this.pickup(r, l, p, air, time);
    r.batch.pen();
  }

  private kicker(r: Renderer, l: Layer, f: Feature, track: Track): void {
    const b = r.batch;
    const p = f.platform!;
    const w = R.wood;
    const end = Math.round(f.x1 * PPM) - 1;
    this.columns(r, l, p.curve, f.x0, f.x1, 1, (px, row, wx) => {
      const base = l.Y(Math.round(track.ground.y(wx / PPM) * PPM)) + 2;
      const h = base - row;
      if (h < 1) return;
      b.pen().ink(mix(w[0], C.navy, 0.35));
      b.rect(px, row, 1, h);
      const k = ((wx % 14) + 14) % 14;
      if (k < 2 || wx >= end - 1) {
        b.ink(k === 0 || wx >= end - 1 ? w[2] : w[1]);
        b.rect(px, row, 1, h);
      } else if (h > 12) {
        // Cross braces between the posts.
        const d = Math.round(((k - 2) / 12) * (h - 6));
        b.ink(w[1]);
        b.rect(px, row + 4 + d, 1, 2);
      }
      b.ink(w[4]);
      b.rect(px, row, 1, 1);
      b.ink(((wx % 5) + 5) % 5 === 0 ? w[1] : w[3]);
      b.rect(px, row + 1, 1, 3);
    });
    b.pen();
  }

  private taxi(r: Renderer, l: Layer, f: Feature, air: Atmosphere, time: number, cars: readonly string[]): void {
    const b = r.batch;
    const p = f.platform!;
    const name = cars[p.style % cars.length]!;
    const s = this.s(name);
    if (!s) return;
    const spec = VEHICLES[name];
    // It goes down on its springs, comes up again and rocks from end to end. The wheels stay where they are.
    const t = p.wobble;
    const hit = t > 0 && t < 2;
    const down = hit ? Math.sin(t * 15 + 0.35) * Math.exp(-t * 2.9) * 6.5 : 0;
    const rock = hit ? Math.sin(t * 9.5) * Math.exp(-t * 2) * (f.seed & 1 ? 2.6 : -2.6) : 0;
    const x = l.X(((f.x0 + f.x1) / 2) * PPM);
    const y = l.Y(Math.round(f.y0 * PPM));
    b.pen();
    this.shadow(b, x, y + 1, 30, 0.35);
    // Standing upright slices keep it crisp.
    const n = 8;
    const at = (dx: number): number => Math.round(clamp(down + (rock * dx) / (s.w / 2), -4, 5));
    for (let i = 0; i < n; i++) {
      const from = Math.round((s.w * i) / n);
      const to = Math.round((s.w * (i + 1)) / n);
      const sink = at((from + to) / 2 - s.ax);
      // Whatever sinks below the sills is gone behind the wheels.
      b.part(s, x - s.ax + from, y - s.ay + sink, from, 0, to - from, s.h - Math.max(0, sink));
    }
    if (spec) {
      for (const hub of spec.wheels) {
        const ws = this.s(`wheel-${spec.wheel}-0`);
        if (ws) b.sprite(ws, x + hub, y - (spec.wheel === 's' ? 5 : 7));
      }
      const front = y - spec.lamp[1] + at(spec.lamp[0]);
      const back = y - spec.tail[1] + at(spec.tail[0]);
      this.glowAt(r, air, x + spec.lamp[0], front, 11, 0xffe9b0, 0.5);
      this.glowAt(r, air, x + spec.tail[0], back, 7, 0xf04444, 0.45);
      // The alarm goes off: all lights, three times. Or once, for who wants it quiet.
      if (hit && t < 1.1 && (this.nature?.calm || Math.floor(t * 5.5) % 2 === 0)) {
        const disc = this.s('glow-disc');
        for (const [q, row, rgb] of [[spec.lamp[0], front, 0xffe08a], [spec.tail[0], back, 0xff6a4a]] as const) {
          if (disc) for (const k of [9, 5]) b.pen().ink(rgb, 0.3).add(1).glow(1).stretch(disc, x + q - k, row - k, k * 2, k * 2);
          b.pen().ink(C.paper).glow(1).rect(x + q - 1, row - 1, 3, 3);
        }
      }
    }
    if (hit && t < 0.5) {
      b.pen();
      const beat = Math.floor(time * 12) % 2;
      b.ink(C.paper);
      for (const k of [-1, 1]) b.line(x + k * (18 + beat * 2), y - 30, x + k * (23 + beat * 2), y - 35, 1);
    }
  }

  private roofTop(r: Renderer, l: Layer, f: Feature): void {
    const b = r.batch;
    const p = f.platform!;
    this.columns(r, l, p.curve, f.x0, f.x1, 1, (px, row, wx) => {
      b.pen().ink(C.navy, 0.45);
      b.rect(px, row + 4, 1, 2);
      b.ink(C.cream);
      b.rect(px, row, 1, 1);
      b.ink(((wx % 18) + 18) % 18 === 0 ? R.lavender[1] : R.lavender[2]);
      b.rect(px, row + 1, 1, 3);
    });
    b.pen();
    // Roof hatches and vents stay at the back, behind the riding line.
    const kinds = ['roof-vent-0', 'roof-vent-1', 'roof-antenna', 'roof-chimney', 'roof-skylight'];
    const n = Math.floor((f.x1 - f.x0) / 5);
    for (let i = 1; i < n; i++) {
      const h = hash2(f.seed, 900 + i);
      if ((h & 3) === 0) continue;
      const s = this.s(kinds[h % kinds.length]!);
      const x = f.x0 + i * 5;
      if (s) b.fog(0.12).sprite(s, l.X(x * PPM), l.Y(Math.round(p.curve.y(x) * PPM)) + 1);
    }
    b.pen();
  }

  private scaffold(r: Renderer, l: Layer, f: Feature, track: Track): void {
    const b = r.batch;
    const p = f.platform!;
    const top = p.curve;
    const x0 = Math.round(f.x0 * PPM);
    const x1 = Math.round(f.x1 * PPM);
    const green = R.park;
    // Posts and braces, back row then front row.
    for (let pass = 0; pass < 2; pass++) {
      const off = pass === 0 ? 6 : 0;
      // The ramp needs none under it.
      for (let w = x0 + 60; w < x1; w += 34) {
        const px = l.X(w + off);
        if (px < -40 || px > r.viewW + 40) continue;
        const row = l.Y(Math.round(top.y(Math.min(w + off, x1 - 1) / PPM) * PPM)) + 4;
        const base = l.Y(Math.round(track.ground.y(w / PPM) * PPM) + (pass === 0 ? 9 : -2));
        if (base - row < 16) continue;
        b.pen().ink(pass === 0 ? R.steel[0] : R.steel[2]);
        b.rect(px, row, pass === 0 ? 1 : 2, base - row);
        if (pass === 1) {
          b.ink(R.steel[4]);
          b.rect(px, row, 1, base - row);
          b.ink(R.iron[2]);
          b.rect(px - 1, base - 1, 4, 2);
        }
        if (pass === 0 && w + 34 < x1) {
          b.ink(R.steel[0]);
          b.line(px, base - 2, px + 34, row + 6, 1);
          b.line(px, row + 6, px + 34, base - 2, 1);
        }
      }
    }
    // Plywood parapet behind the rider.
    this.columns(r, l, top, f.x0 + 5, f.x1 - 0.5, 2, (px, row, w) => {
      const k = ((w % 40) + 40) % 40;
      b.pen().ink(k < 2 ? green[0] : k < 4 ? green[3] : green[1]);
      b.rect(px, row - 9, 2, 10);
      b.ink(green[3]);
      b.rect(px, row - 10, 2, 1);
    });
    this.columns(r, l, top, f.x0, f.x1, 1, (px, row, w) => {
      b.pen().ink(R.wood[4]);
      b.rect(px, row, 1, 1);
      b.ink(((w % 11) + 11) % 11 === 0 ? R.wood[0] : R.wood[2]);
      b.rect(px, row + 1, 1, 3);
      b.ink(R.steel[1]);
      b.rect(px, row + 4, 1, 2);
    });
    b.pen();
  }

  private awning(r: Renderer, l: Layer, f: Feature, time: number): void {
    const b = r.batch;
    const p = f.platform!;
    const s = this.s(`awning-${p.style % 4}`);
    if (!s) return;
    const w = p.wobble > 0 ? Math.sin(p.wobble * 22) * Math.exp(-p.wobble * 4.5) * 4 : 0;
    const x = Math.round(l.X(((f.x0 + f.x1) / 2) * PPM)) - s.ax;
    const y = l.Y(Math.round(f.y1 * PPM));
    b.pen();
    // The cloth sags in the middle when it is hit.
    const n = 6;
    for (let i = 0; i < n; i++) {
      const cut = (s.w * i) / n;
      const u = (i + 0.5) / n;
      b.part(s, x + cut, y + Math.round(w * Math.sin(u * Math.PI)), cut, 0, s.w / n, s.h);
    }
    void time;
  }

  private subway(r: Renderer, l: Layer, f: Feature, stage: number, time: number): void {
    const b = r.batch;
    const p = f.platform!;
    const street = Math.round(f.y0 * PPM);
    const openPx = Math.round(f.y1 * PPM);
    const wall = this.s('subway-wall');
    const x0 = Math.round(f.x0 * PPM);
    const ceilRow = l.Y(street) + 15;
    this.columns(r, l, p.curve, f.x0, f.x1, 2, (px, row, w) => {
      const open = w >= openPx;
      const top = open ? l.Y(street) - 0 : ceilRow;
      const from = Math.max(top, w < x0 + 60 ? l.Y(street) + Math.min(15, (w - x0) * 0.4) : top);
      if (row <= from) return;
      b.pen().ink(0x232c4a).glow(0.35);
      b.rect(px, from, 2, row - from);
      if (wall) {
        const h = Math.min(wall.h, row - from);
        const u = ((w % wall.w) + wall.w) % wall.w;
        b.pen().ink(0xd6dbe8).glow(0.45);
        b.part(wall, px, row - h, u, wall.h - h, 2, h);
      }
      // Ceiling beam.
      if (!open) {
        b.pen().ink(R.iron[1]);
        b.rect(px, from, 2, 2);
      }
    });
    // The train on the other track goes past between the wall and the platform.
    if (this.metro) {
      const deep = f.y0 - 6.8;
      let a = x0 + 100;
      let z = openPx;
      while (a < openPx && p.curve.y(a / PPM) > deep + 0.9) a += 6;
      while (z > a && p.curve.y(z / PPM) > deep + 0.9) z -= 6;
      this.metro.drawTrain(r, l, f.x0, a, z, l.Y(Math.round(deep * PPM)) - 41, 0xffffff);
      b.pen().glow(0.5).ink(0x141b33, 0.34);
      for (let i = 0; i < 4; i++) {
        b.rect(l.X(a) - 4, ceilRow + 2, 26 - i * 6, 66);
        b.rect(l.X(z) - 22 + i * 6, ceilRow + 2, 26 - i * 6, 66);
      }
    }
    this.columns(r, l, p.curve, f.x0, f.x1, 2, (px, row, w) => {
      const top = w >= openPx ? l.Y(street) : ceilRow;
      if (row <= (w < x0 + 60 ? l.Y(street) + Math.min(15, (w - x0) * 0.4) : top)) return;
      // Platform edge.
      b.pen().ink(C.taxi).glow(0.5);
      b.rect(px, row, 2, 1);
      b.ink(C.cream).glow(0.3);
      b.rect(px, row + 1, 2, 1);
      b.ink(R.lavender[1]).glow(0.2);
      b.rect(px, row + 2, 2, 5);
      b.ink(0x141b33);
      b.rect(px, row + 7, 2, 14);
    });
    const lamp = this.s('subway-light');
    const sign = this.s(`subway-sign-${STATION[stage] ?? 0}`);
    const bench = this.s('subway-bench');
    b.pen();
    for (let w = x0 + 96, i = 0; w < openPx - 20; w += 58, i++) {
      const px = l.X(w);
      if (px < -60 || px > r.viewW + 60) continue;
      const floor = l.Y(Math.round(p.curve.y(w / PPM) * PPM));
      if (floor - ceilRow < 40) continue;
      if (lamp) {
        b.pen().sprite(lamp, px, ceilRow + 8);
        const on = hash2(Math.floor(time * 9), i) % 40 === 0 ? 0.4 : 1;
        b.ink(0xcfe6ff, 0.13 * on).add(1).glow(1);
        b.quad(px - 8, ceilRow + 9, px + 8, ceilRow + 9, px + 26, floor, px - 26, floor);
        r.lights.under = true;
        r.lights.cone(px, ceilRow + 9, 0, floor - ceilRow, 9, 34, 0xcfe6ff, 0.5 * on * r.lights.power);
        r.lights.under = false;
      }
      if (sign && i % 3 === 1) b.pen().glow(0.4).sprite(sign, px + 28, floor - 34 + sign.ay - Math.floor(sign.h / 2));
      // A bench for whoever is waiting. Level ground only.
      if (bench && i % 3 === 0 && Math.abs(p.curve.slope((w + 29) / PPM)) < 0.08) b.pen().ink(0xc6cce0).glow(0.25).sprite(bench, px + 29, floor - bench.h + bench.ay);
    }
    b.pen();
  }

  /** Steel columns pass in front of Sammy while he is in the station. */
  drawSubwayFront(r: Renderer, s: Session): void {
    const l = r.layers.front;
    const col = this.s('subway-column');
    if (!col) return;
    for (const f of s.track.features) {
      if (f.kind !== 'subway' || !this.visible(r, l, f.x0, f.x1)) continue;
      const ceil = l.Y(Math.round(f.y0 * PPM)) + 15;
      for (let w = Math.round(f.x0 * PPM) + 130; w < f.y1 * PPM - 30; w += 116) {
        const px = l.X(w);
        if (px < -20 || px > r.viewW + 20) continue;
        const floor = l.Y(Math.round(f.platform!.curve.y(w / PPM) * PPM)) + 5;
        const h = floor - ceil;
        r.batch.pen().ink(0x9aa6c4).glow(0.25);
        for (let y = 0; y < h; y += col.h) r.batch.part(col, px, ceil + y, 0, 0, col.w, Math.min(col.h, h - y));
      }
    }
    r.batch.pen();
  }

  private sign(r: Renderer, l: Layer, f: Feature, track: Track): void {
    // Waves only where there is a bank to ride off. A bridge or a street breaks off.
    const broken = f.data === 2 && STAGES[track.legAt(f.x0).stage]!.surface !== 'park';
    const s = this.s(broken ? 'sign-gap' : SIGNS[f.data] ?? 'sign-gap');
    if (!s) return;
    r.batch.pen().glow(0.7).sprite(s, l.X(f.x0 * PPM), l.Y(Math.round(track.ground.y(f.x0) * PPM) + 9));
    r.batch.pen();
  }

  private gapEdges(r: Renderer, l: Layer, f: Feature, track: Track): void {
    if (f.data === 2) this.banks(r, l, f);
    this.edges.posts(r, l, f, track);
  }

  /** Boulders and reeds where the road breaks off into the lake. */
  private banks(r: Renderer, l: Layer, f: Feature): void {
    const row = l.Y(Math.round(waterOf(f) * PPM));
    const b = r.batch.pen().fog(0.06).outdoors();
    const w = f.x1 - f.x0;
    for (const [name, x, down] of [['reeds', f.x0 + 2.5, 3], ['rock-0', f.x0 + 0.7, 9], ['reeds', f.x1 - 3.3, 4], ['rock-1', f.x1 - 0.9, 12]] as const) {
      const s = w > 7 || name !== 'reeds' ? this.s(name) : null;
      if (s) b.seed(3).sprite(s, l.X(Math.round(x * PPM)), row + down);
    }
    b.pen();
  }

  private pickup(r: Renderer, l: Layer, p: Pickup, air: Atmosphere, time: number): void {
    const b = r.batch;
    const x = l.X(p.x * PPM);
    if (p.taken) {
      if (p.t > 0.3) return;
      const spark = this.s(`spark-${Math.min(3, Math.floor(p.t * 13))}`);
      const y = l.Y(p.y * PPM) - p.t * 40;
      if (spark) b.pen().glow(1).sprite(spark, x, y);
      return;
    }
    const a = SPIN[p.kind];
    const f = Math.floor(time * a.fps + p.phase * 0.8) % a.frames;
    const s = this.s(`${a.name}-${f}`);
    if (!s) return;
    const y = l.Y(p.y * PPM) + Math.sin(time * 3.2 + p.phase) * 1.4;
    const rare = p.kind === 'bell' || p.kind === 'postcard';
    if (rare || p.kind === 'coffee' || air.night > 0.3) {
      b.pen().ink(rare ? 0xffe08a : 0xf6be38, rare || p.kind === 'coffee' ? 0.22 + 0.08 * Math.sin(time * 4) : 0.14 * air.night).add(1).glow(1);
      const disc = this.s('glow-disc');
      if (disc) {
        for (const k of rare ? [17, 11] : p.kind === 'coffee' ? [15, 11] : [9]) b.stretch(disc, Math.round(x - k), Math.round(y - k), k * 2, k * 2);
      }
    }
    b.pen().glow(clamp01(0.35 + 0.65 * air.night)).sprite(s, x, y);
    b.pen();
  }

  // ------------------------------------------------------------------ helpers

  shadow(b: Renderer['batch'], x: number, y: number, half: number, alpha: number): void {
    b.ink(0x10162c, alpha);
    b.rect(Math.round(x - half), Math.round(y) - 1, half * 2, 2);
    b.rect(Math.round(x - half + 3), Math.round(y) - 2, half * 2 - 6, 4);
    b.ink(0xffffff);
  }

  /** A stepped pool of light: three flat discs, brighter towards the middle. */
  glowAt(r: Renderer, air: Atmosphere, x: number, y: number, radius: number, rgb: number, strength: number): void {
    const k = air.lamps * strength;
    if (k < 0.02) return;
    r.lights.round(x, y, radius * 3.2, rgb, k * 0.8);
    const b = r.batch;
    const s = this.s('glow-disc');
    b.pen().ink(rgb, 0.2 * k).add(1).glow(1);
    for (let i = 0; i < 3; i++) {
      const q = radius * (1 - i * 0.32);
      if (s) b.stretch(s, Math.round(x - q), Math.round(y - q), Math.round(q * 2), Math.round(q * 2));
      else b.rect(Math.round(x - q), Math.round(y - q), Math.round(q * 2), Math.round(q * 2));
    }
    b.pen();
  }

  platformsAnimate(track: Track, dt: number): void {
    for (const p of track.platforms as Platform[]) if (p.wobble > 0) p.wobble += dt;
  }
}

/** Shopfronts under the rooftop routes, by neighbourhood. */

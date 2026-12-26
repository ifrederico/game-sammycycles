import type { Atlas, Sprite } from '../art/Atlas.ts';
import { GATE_STACKS, gateShore } from '../art/bay/shore/gate.ts';
import { PILES, quayShore, wharfShore } from '../art/bay/shore/harbour.ts';
import { PPM } from '../game/GameConfig.ts';
import type { Atmosphere } from '../rendering/Lighting.ts';
import type { Layer, Renderer } from '../rendering/Renderer.ts';
import { clamp } from '../utils/Math.ts';
import { BAY_BRIDGE, CHINATOWN, GOLDEN_GATE, OCEAN_BEACH, RUSSIAN_HILL, WHARF } from './Stages.ts';
import type { Track } from './Track.ts';
import type { View } from './bay/View.ts';

/** Foot of whatever stands at the far side of the pavement, in pixels over the riding line. */
const WALK = 22;
/** Rows under the riding line at which the ground begins: below the kerb of a street, and below the girder of a bridge. */
const UNDER_STREET = 8;
const UNDER_DECK = 15;
/** The last texel of the height texture tells the ground shader where the next shore is. */
const NOTE = 4095 * 4;

/** A border between the city and a bridge. */
interface Coast {
  /** 0 and 2: the city ends, a bridge begins. 1 and 3: the bridge ends. The ground shader counts the same way. */
  kind: number;
  from: number;
  to: number;
  /** Pixels of the street that belong to it alone, on the bridge and on the land, and how many of those on land no house may stand on. */
  over: number;
  land: number;
  bare: number;
  /** Metres of the ground on this side in which nobody digs. */
  solid: number;
}

const COASTS: readonly Coast[] = [
  { kind: 0, from: RUSSIAN_HILL, to: GOLDEN_GATE, over: 70, land: 330, bare: 318, solid: 12 },
  { kind: 1, from: GOLDEN_GATE, to: OCEAN_BEACH, over: 70, land: 330, bare: 318, solid: 12 },
  { kind: 2, from: CHINATOWN, to: BAY_BRIDGE, over: 70, land: 330, bare: 300, solid: 13 },
  { kind: 3, from: BAY_BRIDGE, to: WHARF, over: 70, land: 330, bare: 310, solid: 12 },
];

/** Whether the border between two neighborhoods is a shore of its own, so that nobody has to build a quay there. */
export const coastBetween = (from: number, to: number): boolean => COASTS.some((c) => c.from === from && c.to === to);

/** Where the main cable of a bridge is made fast on its shores: metres over the deck, if there is something to make it fast to, and the metre of the road at the far end. */
export const cableEnds = (track: Track, i: number, height: number | undefined): { first?: number; last?: number; end?: number } => {
  const { legs } = track;
  const out: { first?: number; last?: number; end?: number } = {};
  if (!height) return out;
  if (i > 0 && coastBetween(legs[i - 1]!.stage, legs[i]!.stage)) out.first = height;
  const next = legs[i + 1];
  if (next && coastBetween(legs[i]!.stage, next.stage)) {
    out.last = height;
    out.end = next.x0 - 0.4;
  }
  return out;
};

/** Whether a stretch of the road, in metres, reaches into the solid ground of a shore: nobody digs a cellar there. */
export const solid = (track: Track, a: number, b: number): boolean => {
  const { legs } = track;
  for (let i = 1; i < legs.length; i++) {
    const c = COASTS.find((q) => q.from === legs[i - 1]!.stage && q.to === legs[i]!.stage);
    if (c && b > legs[i]!.x0 - c.solid && a < legs[i]!.x0 + c.solid) return true;
  }
  return false;
};

/** What carries the first span, by kind of coast. */
const PIERS = ['shore-gate-abutment', 'shore-beach-pier', 'shore-quay-pier', 'shore-wharf-pier'] as const;
/** The middle of the pier house, in pixels before the bridge, and where the boats lie, in pixels behind it. */
const SHED = 152;
const BOATS = [78, 168, 262] as const;

interface Place {
  c: Coast;
  /** The end of the road on land, in world pixels, and its height. */
  x: number;
  y: number;
}

/** Where the city meets the water: the land runs out, a bridge begins, and both belong to the same picture. */
export class Shore {
  private readonly atlas: Atlas;
  private readonly heights = new Map<number, number>();
  private readonly here: Place[] = [];

  constructor(atlas: Atlas) {
    this.atlas = atlas;
  }

  reset(): void {
    this.heights.clear();
  }

  /** The shores between two pixels of the street. */
  private find(track: Track, x0: number, x1: number): readonly Place[] {
    const { here } = this;
    const { legs, ground } = track;
    here.length = 0;
    for (let i = 1; i < legs.length; i++) {
      const c = COASTS.find((q) => q.from === legs[i - 1]!.stage && q.to === legs[i]!.stage);
      const x = Math.round(legs[i]!.x0 * PPM);
      if (!c || x < x0 || x > x1) continue;
      let y = this.heights.get(x);
      if (y === undefined) this.heights.set(x, (y = Math.round(ground.y(clamp(legs[i]!.x0, ground.x0, ground.x1)) * PPM)));
      here.push({ c, x, y });
    }
    return here;
  }

  /** Keeps the street free around it, long before anything is built there. */
  claim(v: View): void {
    for (const { c, x } of this.find(v.track, v.left - 1200, v.left + 6000)) {
      const land = c.kind & 1 ? 1 : -1;
      for (const [wide, bare] of [[c.bare, true], [c.land, false]] as const) v.claim(Math.min(x - land * c.over, x + land * wide), Math.max(x - land * c.over, x + land * wide), bare);
    }
  }

  /** What the ground shader has to know: how the road changes there. */
  note(r: Renderer, track: Track): void {
    const l = r.layers.street;
    const it = this.find(track, l.ix - 400, l.ix + r.viewW + 400)[0];
    r.heightData[NOTE] = it ? it.x : 0;
    r.heightData[NOTE + 1] = it ? it.c.kind : -1;
    r.heightData[NOTE + 2] = it ? it.y : 0;
  }

  private s(name: string): Sprite {
    return this.atlas.get(name);
  }

  /** The land itself: behind the road, the deck and its railing. */
  drawLand(r: Renderer, air: Atmosphere, track: Track, time: number): void {
    const l = r.layers.street;
    const b = r.batch;
    for (const { c, x, y } of this.find(track, l.ix - 480, l.ix + r.viewW + 480)) {
      const px = l.X(x);
      const row = l.Y(y);
      b.pen().fog(air.fog[3]! + 0.03);
      if (c.kind === 0) {
        const cliff = this.s('shore-gate-cliff');
        b.sprite(this.s('shore-gate-knoll'), px, row);
        b.sprite(cliff, px, row);
        this.surf(r, px, row, time, air.night, gateShore, 58, cliff.h, GATE_STACKS);
      } else if (c.kind === 1) {
        b.sprite(this.s('shore-beach-land'), px, row);
      } else if (c.kind === 2) {
        const [house, heap] = [this.s('shore-quay-shed'), this.s('shore-quay-land')];
        b.sprite(house, px - SHED, row - 4);
        r.lights.sprite(house, px - SHED, row - 4);
        b.sprite(heap, px, row);
        this.surf(r, px, row, time, air.night, quayShore, 70, heap.h, []);
      } else {
        const heap = this.s('shore-wharf-land');
        // Boats at the quay, their hulls behind it.
        for (const [i, u] of BOATS.entries()) b.sprite(this.s(`fw-boat-${i}`), l.X(x + u), this.road(l, track, x + u, WALK - 9) + Math.round(Math.sin(time * 1.1 + i * 2)), i === 1);
        b.sprite(heap, px, row);
        this.surf(r, px, row, time, air.night, wharfShore, 70, heap.h, [], -1);
      }
    }
    b.pen();
  }

  /** What stands beside the road: the wall along the pavement, and the pylon at which the bridge begins or ends. */
  drawGate(r: Renderer, air: Atmosphere, track: Track): void {
    const l = r.layers.street;
    const b = r.batch;
    for (const { c, x, y } of this.find(track, l.ix - 480, l.ix + r.viewW + 480)) {
      b.pen().fog(air.fog[3]! + 0.03);
      if (c.kind === 0) {
        this.band(r, l, track, 'shore-gate-wall', x - 236, x - 8);
        b.sprite(this.s('shore-gate-post'), l.X(x - 238), this.road(l, track, x - 238, WALK - 2));
        b.sprite(this.s('shore-gate-pylon'), l.X(x) + 4, l.Y(y) - WALK + 1);
      } else if (c.kind === 1) {
        this.band(r, l, track, 'shore-beach-dune', x + 4, x + 316, WALK + 6);
        this.band(r, l, track, 'shore-beach-wall', x + 8, x + 296);
        b.sprite(this.s('shore-gate-post'), l.X(x + 298), this.road(l, track, x + 298, WALK - 2));
        b.sprite(this.s('shore-gate-pylon'), l.X(x) - 5, l.Y(y) - WALK + 1);
      } else {
        const tower = this.s('shore-bay-tower');
        const px = l.X(x) + (c.kind === 2 ? 4 : -5);
        if (c.kind === 2) this.band(r, l, track, 'shore-quay-wall', x - 296, x - 8);
        else this.band(r, l, track, 'shore-wharf-rail', x + 14, x + 302);
        b.sprite(tower, px, l.Y(y) - WALK + 1);
        r.lights.sprite(tower, px, l.Y(y) - WALK + 1);
      }
    }
    b.pen();
  }

  /** A wall or whatever else runs along the road, sheared piece by piece like the railing it leads to. Its foot stands `up` pixels over the riding line. */
  private band(r: Renderer, l: Layer, track: Track, name: string, from: number, to: number, up = WALK - 2): void {
    const s = this.s(name);
    const b = r.batch;
    for (let x = from; x < to; x += 12) {
      const px = l.X(x);
      if (px < -14 || px > r.viewW + 2) continue;
      const y0 = this.road(l, track, x, up);
      const y1 = this.road(l, track, x + 12, up);
      const u = s.u + ((x - from) % s.w);
      b.patch(px, y0 - s.h, px + 12, y1 - s.h, px + 12, y1, px, y0, u, s.v, u + 12, s.v + s.h);
    }
  }

  /** Foam that comes and goes along the foot of the rocks: a thin edge, wider where a wave runs into a cove, and what flows back in broken lines. */
  private surf(r: Renderer, px: number, row: number, time: number, night: number, line: (down: number) => number, from: number, to: number, stacks: readonly (readonly [number, number, number])[], way = 1): void {
    const b = r.batch;
    b.pen().fog(0.04);
    const white = 0.95 - 0.35 * night;
    for (let d = from; d < to; d += 2) {
      const y = row + d;
      if (y < -4 || y > r.viewH + 4) continue;
      const near = 0.55 + (d - from) / 240;
      const at = Math.round(line(d + 1));
      const cove = clamp((line(d - 13) + line(d + 13)) / 2 - at, -4, 4);
      const swell = Math.sin(time * 1.2 + d * 0.06) + 0.7 * Math.sin(time * 0.7 - d * 0.17);
      const w = Math.round((3 + 1.6 * swell + cove * 1.5) * near);
      if (w > 0) b.ink(0xfff3e0, white).rect(way > 0 ? px + at - 1 : px - at - w, y, 1 + w, 2);
      const k = Math.sin(d * 2.9) + Math.sin(d * 0.43 + 2);
      const long = Math.round((5 + 6 * k) * near);
      const out = at + 5 + Math.round((7 + 3 * swell) * near);
      if (d % 6 === 0 && k > 0.2) b.ink(0xf6ecdc, 0.7).rect(way > 0 ? px + out : px - out - long, y, long, 1);
    }
    for (const [u, down, half] of stacks) {
      const w = Math.round(half + 2 + Math.sin(time * 1.2 + u) * 1.5);
      b.ink(0xfff3e0, 0.95).rect(px + u - w, row + down, w * 2, 2);
      b.ink(0xf6ecdc, 0.6).rect(px + u - w + 5, row + down + 4, w * 2, 1);
    }
  }

  private road(l: Layer, track: Track, x: number, up: number): number {
    const g = track.ground;
    return l.Y(Math.round(g.y(clamp(x / PPM, g.x0, g.x1)) * PPM) + up);
  }

  /** In front of the earth under the street: the wall that carries the first span. */
  drawUnder(r: Renderer, air: Atmosphere, track: Track, time: number): void {
    const l = r.layers.street;
    for (const { c, x, y } of this.find(track, l.ix - 480, l.ix + r.viewW + 480)) {
      r.batch.pen().fog(air.fog[3]! + 0.03);
      const pier = this.s(PIERS[c.kind]!);
      this.below(r, pier, x, y - 4);
      if (c.kind === 2) r.lights.sprite(pier, l.X(x), l.Y(y - 4));
      // Rings of foam round the piles that stand in the water.
      if (c.kind === 3) {
        for (const [m, foot] of PILES) {
          if (m < wharfShore(foot) - 8) continue;
          const w = 8 + Math.round(1.6 * Math.sin(time * 1.4 + m));
          r.batch.pen().ink(0xf6ecdc, 0.8).rect(l.X(x) - m - w + 1, l.Y(y - 4) + foot - 1, w * 2, 1);
          r.batch.ink(0xf6ecdc, 0.4).rect(l.X(x) - m - w + 5, l.Y(y - 4) + foot + 2, w * 2 - 5, 1);
        }
      }
    }
    r.batch.pen();
  }

  /** A drawing of which every column begins at the lower edge of the road. */
  private below(r: Renderer, s: Sprite, x: number, y: number): void {
    const l = r.layers.street;
    const top = l.Y(y);
    const left = l.X(x) - s.ax;
    const h = r.heightData;
    const at = (u: number): number => {
      const k = (left + u) * 4;
      const deck = Math.floor(h[k + 1]! + 0.5) === 1;
      return Math.max(0, h[k]! + (deck ? UNDER_DECK : UNDER_STREET) - top);
    };
    const end = Math.min(s.w, r.viewW + 4 - left);
    let a = Math.max(0, -left);
    for (let u = a; u < end; ) {
      const cut = at(u);
      a = u;
      while (u < end && at(u) === cut) u++;
      if (cut < s.h) r.batch.part(s, left + a, top + cut, a, cut, u - a, s.h - cut);
    }
  }
}

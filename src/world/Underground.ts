import type { Atlas, Sprite } from '../art/Atlas.ts';
import { ROOMS, WHEEL_TURNS } from '../art/UnderArt.ts';
import { PPM } from '../game/GameConfig.ts';
import type { Layer, Renderer } from '../rendering/Renderer.ts';
import { clamp } from '../utils/Math.ts';
import { hash2 } from '../utils/Random.ts';
import { SHEAVE_TURNS } from '../art/bay/border/Rails.ts';
import { cabled } from './Border.ts';
import { BAY_BRIDGE, CHINATOWN, OCEAN_BEACH, PARK_STAGE, RUSSIAN_HILL, STAGES, TWIN_PEAKS, WHARF } from './Stages.ts';
import { solid } from './Shore.ts';
import type { Track } from './Track.ts';

/** World pixels from one cellar stairs to the next. */
const PLOT = 150;
/** From the riding line to the first ceiling: pavement, wall, old paving. */
const COVER = 40;
/** Earth between two floors. */
const BETWEEN = 13;
const WILD: ReadonlySet<number> = new Set([PARK_STAGE, TWIN_PEAKS]);
/** World pixels from one painters' cradle under a bridge to the next, on average: four on a whole bridge. */
const CRADLES = 2600;
/** Metres of cut stone where the road breaks off, and where it meets a bridge. Nobody digs through that. */
const QUAY = 4.2;
const EARTH = 0x10172c;
/** How much light the rooms keep when it gets dark up there. */
const lit = (stage: number): number => (stage === CHINATOWN ? 0.4 : stage === WHARF ? 0.32 : 0.26);

/** So many plots at least until the same neighbours come again there: 240 metres for cellars, 290 for what lies deep. Odd, so that finds take turns too. */
const CELLARS_AGAIN = 19;
const DEEP_AGAIN = 23;

/** Who has the cellars of each neighborhood. Bridges have none. Nobody has two. */
const CELLARS: readonly (readonly string[])[] = [
  ['bakery', 'library', 'garage', 'aquarium', 'pottery', 'trains', 'chocolate', 'piano', 'records', 'gallery', 'darkroom', 'clocks', 'denim', 'painter', 'jazz', 'brewery', 'wine', 'tavern', 'posters', 'laundry'],
  [],
  ['surf', 'crabs', 'painter', 'darkroom', 'grotto', 'pottery', 'aquarium', 'tavern', 'garage', 'denim', 'library', 'laundry'],
  ['gophers', 'badger', 'owls', 'coyotes', 'colony', 'picnic', 'foxes'],
  ['lightshow', 'posters', 'pottery', 'records', 'denim', 'laundry', 'band', 'garage', 'piano', 'darkroom', 'bakery', 'clocks', 'wine', 'chocolate', 'aquarium'],
  ['coyotes', 'owls', 'gophers', 'colony', 'badger', 'foxes', 'picnic'],
  ['pinata', 'records', 'bakery', 'denim', 'lucha', 'garage', 'band', 'chocolate', 'laundry', 'painter', 'pottery', 'trains', 'tavern', 'darkroom'],
  ['fortune', 'noodles', 'jazz', 'dragon', 'pottery', 'mahjong', 'laundry', 'bakery', 'darkroom', 'tavern', 'records', 'wine'],
  [],
  ['tavern', 'submarine', 'bakery', 'hold', 'chocolate', 'grotto', 'clocks', 'brewery', 'crabs', 'library', 'wine'],
];
/** What lies below them, where a hill is high enough to show it. Under this town lie the ships that brought its first people. */
const DEEP: readonly (readonly string[])[] = [
  ['gold', 'tram', 'hull', 'mammoth', 'bottle'], [], ['baths', 'whale', 'hull', 'tram', 'bottle'],
  ['mammoth', 'miners', 'gold'], ['tram', 'mammoth', 'bottle', 'hold', 'gold'],
  ['miners', 'mammoth', 'gold'], ['tram', 'gold', 'hull', 'bottle', 'mammoth'], ['ship', 'bottle', 'hold', 'gold', 'tram'], [],
  ['hull', 'bottle', 'ship', 'tram', 'whale'],
];
/** Things that lie in the earth as they are, without walls around them. */
const BURIED: ReadonlySet<string> = new Set(['ship', 'hull', 'bottle', 'gold', 'mammoth', 'whale']);
/** Rooms that no water main leads to: some have enough of it. */
const DRY: ReadonlySet<string> = new Set(['submarine', 'grotto', 'hold', 'crabs']);

/** Small things in the ground where a cellar was never dug. */
const TOWN = ['find-safe', 'find-nugget', 'find-bottle', 'find-chest', 'find-cat', 'find-boot', 'find-mole', 'find-anchor'] as const;
const WILDS = ['find-fossil', 'find-mole', 'find-boot', 'find-bone', 'find-nugget', 'find-bottle', 'find-skull'] as const;
const SHORE = ['find-shells', 'find-starfish', 'find-anchor', 'find-bottle', 'find-boot', 'find-chest', 'find-fossil'] as const;
const finds = (stage: number): readonly string[] => (WILD.has(stage) ? WILDS : stage === OCEAN_BEACH || stage === WHARF ? SHORE : TOWN);

const wrap = (n: number, by: number): number => ((n % by) + by) % by;

/** What stands on a plot: the rooms are spread unevenly over a round, with empty plots between them. */
const tenant = (list: readonly string[], plot: number, again = CELLARS_AGAIN): string | null => {
  const round = Math.max(again, Math.ceil(list.length * 1.9) | 1);
  const at = wrap(plot, round);
  for (let j = 0; j < list.length; j++) if (Math.floor((j * round) / list.length) === at) return list[j]!;
  return null;
};

/** Where a cable runs under the tracks: the channel, below the edge of the road, in pieces of one metre. */
const CHANNEL = 15;
const PIECE = 12;
/** Pixels per second: nine miles an hour, as ever. */
const CABLE_SPEED = 48;
const PULLEYS = 48;
/** Hubs of the three wheels in the winding house, and how far the wheels reach. */
const HUBS = [28, 74, 120] as const;
const HUB_ROW = 39;
const WHEEL = 20;

/** The city below the road: cellars with a light on, older things under them, pipes in between. */
export class Underground {
  private readonly atlas: Atlas;
  /** Both pictures of every room. */
  private readonly rooms = new Map<string, readonly [Sprite, Sprite]>();
  private readonly wheels: readonly Sprite[];
  private readonly pulleys: readonly Sprite[];
  /** Holes that the cable goes round, filled anew for every picture. */
  private readonly holes: number[] = [];
  /** Column and row of the picture where the cable ends, one after the other. */
  private readonly ends: number[] = [];
  private seed = 1;
  /** Middle of the winding house in world pixels: the first broad hilltop some way into Russian Hill. */
  private winding = NaN;
  /** Hilltops found so far, by the point from which they were looked for. */
  private readonly crests = new Map<number, number>();

  constructor(atlas: Atlas) {
    this.atlas = atlas;
    this.wheels = Array.from({ length: WHEEL_TURNS }, (_, f) => atlas.get(`winding-wheel-${f}`));
    this.pulleys = [0, 1, 2, 3].map((f) => atlas.get(`cable-pulley-${f}`));
    for (const name of Object.keys(ROOMS)) this.rooms.set(name, [atlas.get(`room-${name}-0`), atlas.get(`room-${name}-1`)]);
  }

  reset(seed: number): void {
    this.seed = seed;
    this.winding = NaN;
    this.crests.clear();
  }

  /** A bridge is never finished: under the deck hang those who paint it. */
  drawBridge(r: Renderer, track: Track, time: number): void {
    const l = r.layers.street;
    const b = r.batch;
    const s = this.s(Math.floor(time * 2) & 1 ? 'cradle-1' : 'cradle-0');
    if (!s) return;
    for (let k = Math.floor((l.ix - 60) / CRADLES); k * CRADLES < l.ix + r.viewW + 60; k++) {
      const x = this.crest(track, k * CRADLES + 200 + (hash2(k, this.seed ^ 0x51a) % 900));
      if (Number.isNaN(x)) continue;
      const { stage } = track.legAt(x / PPM);
      // Nobody paints at midnight.
      if (STAGES[stage]!.surface !== 'bridge' || stage === BAY_BRIDGE || this.broken(track, (x - 40) / PPM, (x + 40) / PPM)) continue;
      const row = l.Y(this.low(track, x - 40, x + 40)) + 74 + Math.round(Math.sin(time * 0.9 + k));
      if (row > r.viewH + 2) continue;
      b.pen().ink(0x343d57);
      for (const side of [-30, 28]) {
        const top = l.Y(Math.round(track.ground.y((x + side) / PPM) * PPM)) + 12;
        b.rect(l.X(x + side), top, 2, row + 12 - top);
      }
      b.pen().glow(0.1).sprite(s, l.X(x), row);
    }
    b.pen();
  }

  private s(name: string): Sprite | null {
    return this.atlas.has(name) ? this.atlas.get(name) : null;
  }

  /**
   * The top of the next hill, where the picture has room under the road. NaN where there is only a slope, and as long as the road there is not built.
   * Looked for once: the road behind Sammy is forgotten, and a rope must not jump to another hill.
   */
  private crest(track: Track, from: number): number {
    const known = this.crests.get(from);
    if (known !== undefined) return known;
    if ((from + 600) / PPM > track.ground.x1) return NaN;
    let best = from;
    for (let x = from; x <= from + 600; x += 40) if (track.ground.y(x / PPM) > track.ground.y(best / PPM)) best = x;
    if (best === from || best === from + 600) best = NaN;
    this.crests.set(from, best);
    return best;
  }

  /** Is there a hole, its cut stone or a tunnel between two points (metres)? */
  private broken(track: Track, a: number, b: number): boolean {
    for (const f of track.features) {
      if (f.kind !== 'subway' && f.kind !== 'metro' && f.kind !== 'gap') continue;
      const [before, after] = f.kind === 'subway' ? [5, 3] : f.kind === 'gap' ? [QUAY, QUAY] : [1, 1];
      if (b > f.x0 - before && a < f.x1 + after) return true;
    }
    return false;
  }

  /** Lowest point of the road over a stretch of world pixels, or NaN where nothing can be built. */
  private roof(track: Track, x0: number, x1: number): number {
    const [a, b] = [x0 / PPM, x1 / PPM];
    const bridge = STAGES[track.legAt(a - QUAY).stage]!.surface === 'bridge' || STAGES[track.legAt(b + QUAY).stage]!.surface === 'bridge';
    return bridge || solid(track, a, b) || this.broken(track, a, b) ? NaN : this.low(track, x0, x1);
  }

  private low(track: Track, x0: number, x1: number): number {
    const a = x0 / PPM;
    const b = x1 / PPM;
    let low = Infinity;
    for (let i = 0; i <= 6; i++) low = Math.min(low, track.ground.y(clamp(a + ((b - a) * i) / 6, track.ground.x0, track.ground.x1)));
    return Math.round(low * PPM);
  }

  draw(r: Renderer, track: Track, time: number): void {
    const l = r.layers.street;
    const k0 = Math.floor((l.ix - 90) / PLOT);
    const k1 = Math.floor((l.ix + r.viewW + 90) / PLOT);
    this.findWinding(track, k1 + 2);
    this.cable(r, l, track, time);
    if (Math.abs(this.winding - l.ix - r.viewW / 2) < r.viewW / 2 + 90) this.windingHouse(r, l, track, time);
    for (let k = k0; k <= k1; k++) {
      const h = hash2(k, this.seed ^ 0x1234);
      const { stage } = track.legAt((k * PLOT + 75) / PPM);
      // The rooms are wide: they keep close to the middle of their plots.
      const x = k * PLOT + 71 + (h % 9);
      if (STAGES[stage]!.surface === 'bridge' || track.legAt((x - 60) / PPM).stage !== stage || track.legAt((x + 60) / PPM).stage !== stage) continue;
      this.plot(r, l, track, k, h, x, stage, time);
    }
    r.batch.pen();
  }

  private plot(r: Renderer, l: Layer, track: Track, k: number, h: number, x: number, stage: number, time: number): void {
    const upper = CELLARS[stage]!;
    const turn = this.seed % 97;
    const beat = Math.floor(time * 2.6 + (h % 7) * 0.37) & 1;
    // About half of the plots were never dug out. Something was left behind in some of those.
    const cellar = tenant(upper, k + turn);
    const below = tenant(DEEP[stage]!, k + turn + 5, DEEP_AGAIN);
    let floor = NaN;
    if (cellar) {
      const s = this.rooms.get(cellar)?.[beat];
      if (!s) return;
      const y = this.roof(track, x - s.w / 2, x + s.w / 2);
      if (Number.isNaN(y) || this.nextDoor(x, s.w)) return;
      const top = y - (WILD.has(stage) ? COVER + 4 : COVER) - ((h >>> 9) % 8);
      this.room(r, l, track, s, x, top, !WILD.has(stage) && !DRY.has(cellar), lit(stage));
      floor = top - s.h;
      if (cellar === 'submarine') this.periscope(r, l, track, x + 4, top);
    } else if (below) {
      // Nobody has dug here yet: what lies in the ground lies close to the road.
      const y = this.roof(track, x - 32, x + 32);
      if (Number.isNaN(y)) return;
      floor = y - COVER + BETWEEN - 4 - ((h >>> 9) % 8);
    } else {
      const y = this.roof(track, x - 32, x + 32);
      if (Number.isNaN(y) || this.nextDoor(x, 100)) return;
      const things = finds(stage);
      const s = (h >>> 5) % 5 < 3 ? this.s(things[wrap(k + turn, things.length)]!) : null;
      if (s) r.batch.pen().ink(0xc4c8dc).glow(0.18).sprite(s, l.X(x), l.Y(y - COVER - 14 - ((h >>> 20) % 12)) + s.ay);
      // Mains run past it, but not through a meadow.
      const main = WILD.has(stage) ? null : this.s(h & 64 ? 'cable-bundle' : 'pipe-h');
      const joint = this.s(h & 128 ? 'pipe-valve' : 'pipe-joint');
      floor = y - COVER - 32 - (s?.h ?? 0);
      if (main && l.Y(floor) < r.viewH + 20) {
        r.batch.pen().ink(0x9aa2c4);
        for (let i = -1; i < 1; i++) r.batch.part(main, l.X(x) + i * main.w, l.Y(floor), 0, 0, main.w, main.h);
        if (joint && !(h & 64)) r.batch.sprite(joint, l.X(x) + (s ? (s.w >> 1) + 12 : 0), l.Y(floor));
      }
      floor -= 10;
    }

    // Further down only under hills: valleys end above it.
    if (!below || l.Y(floor) > r.viewH + 4) return;
    const buried = BURIED.has(below) ? this.s(`deep-${below}`) : null;
    if (buried) {
      // It is wider than the cellar above, so the road may come down closer to its ends.
      const y = this.roof(track, x - buried.w / 2, x + buried.w / 2);
      if (Number.isNaN(y) || this.nextDoor(x, buried.w)) return;
      floor = Math.min(floor, y - COVER + BETWEEN - 4);
      this.fade(r, l, floor - BETWEEN);
      r.batch.glow(lit(stage) - 0.06).sprite(buried, l.X(x), l.Y(floor - BETWEEN - 4));
      return;
    }
    const s = this.rooms.get(below)?.[beat];
    if (!s) return;
    const at = x + ((h >>> 12) % 17) - 8;
    const y = this.roof(track, at - s.w / 2, at + s.w / 2);
    if (Number.isNaN(y) || this.nextDoor(at, s.w)) return;
    if (!cellar) floor = Math.min(floor, y - COVER + BETWEEN - 4);
    // A shaft with a ladder leads down.
    const ladder = cellar ? this.s('under-ladder') : null;
    const px = l.X(x - 26);
    const row = l.Y(floor);
    if (ladder) {
      r.batch.pen().ink(EARTH).rect(px - 6, row - 1, 12, BETWEEN + 4);
      r.batch.ink(0x6f7a9f).part(ladder, px - (ladder.w >> 1), row - 1, 0, 0, ladder.w, Math.min(ladder.h, BETWEEN + 4));
    }
    this.fade(r, l, floor - BETWEEN);
    r.batch.glow(lit(stage) - 0.06).sprite(s, l.X(at), l.Y(floor - BETWEEN));
  }

  /** Every ride passes the house from which the cable is driven, once: under a hilltop, where there is room for it. */
  private findWinding(track: Track, k: number): void {
    if (!Number.isNaN(this.winding)) return;
    const { ground } = track;
    const m = (k * PLOT) / PPM;
    const leg = track.legAt(m);
    if (leg.stage !== RUSSIAN_HILL || m < Math.max(leg.x0, 0) + 90 || m > leg.x1 - 30 || m + 22 > ground.x1) return;
    for (let x = m; x < m + PLOT / PPM; x++) {
      const y = ground.y(x);
      if (y < ground.y(x - 1) || y < ground.y(x + 1) || y < ground.y(x - 9) || y < ground.y(x + 9)) continue;
      const low = this.roof(track, x * PPM - 74, x * PPM + 74);
      if (!Number.isNaN(low) && y * PPM - low < 34) this.winding = Math.round(x * PPM);
      return;
    }
  }

  /** Would something this wide reach into the winding house? */
  private nextDoor(x: number, w: number): boolean {
    return Math.abs(this.winding - x) < 78 + w / 2;
  }

  private windingHouse(r: Renderer, l: Layer, track: Track, time: number): void {
    const b = r.batch;
    const s = this.rooms.get('winding')![0];
    const x = this.winding;
    const low = this.roof(track, x - s.w / 2, x + s.w / 2);
    if (Number.isNaN(low)) return;
    const top = l.Y(low - COVER);
    const left = l.X(x) - s.ax;
    if (top > r.viewH + 2) return;
    b.pen().ink(0xa9b0cc).glow(0.26).sprite(s, l.X(x), top);
    const turn = (time * CABLE_SPEED) / WHEEL / (Math.PI / 3);
    for (let i = 0; i < 3; i++) {
      // The one in the middle goes round the other way: the cable passes under it.
      const at = Math.floor((i === 1 ? -turn : turn) * WHEEL_TURNS);
      b.sprite(this.wheels[wrap(at, WHEEL_TURNS)]!, left + HUBS[i]!, top + HUB_ROW);
    }
    b.sprite(this.atlas.get(`winding-oiler-${Math.floor(time * 1.3) & 1}`), left + 47, top + s.h - 5);
    // On both sides it climbs through the earth to its channel.
    for (let way = -1; way <= 1; way += 2) {
      const px = way > 0 ? left + HUBS[0] - WHEEL : left + HUBS[2] + WHEEL;
      const from = this.row(l, track, x - s.ax + px - left) + CHANNEL + 9;
      const to = top + HUB_ROW;
      b.pen().ink(0x0e1428).rect(px - 2, from, 5, top + 5 - from);
      b.ink(0x5f6884).rect(px, from, 2, to - from);
      b.ink(0x8b92a8);
      for (let y = from + wrap(-way * time * CABLE_SPEED, PIECE); y < to - 3; y += PIECE) b.rect(px, Math.floor(y), 2, 3);
    }
  }

  private row(l: Layer, track: Track, x: number): number {
    const { ground } = track;
    return l.Y(Math.round(ground.y(clamp(x / PPM, ground.x0, ground.x1)) * PPM));
  }

  /** The cable that pulls the cars up the hills runs all day, right below the road, whether a car is coming or not. */
  private cable(r: Renderer, l: Layer, track: Track, time: number): void {
    // Two pieces more: the wheel at its end is wider than a piece.
    const from = Math.floor(l.ix / PIECE) - 2;
    const to = Math.floor((l.ix + r.viewW) / PIECE) + 2;
    // Where a bridge comes the ground ends before the neighborhood does, and the cable with it.
    const runs = (x: number): boolean => cabled(track, x) && !solid(track, x / PPM, x / PPM);
    if (!cabled(track, from * PIECE) && !cabled(track, (to + 1) * PIECE)) return;
    const b = r.batch;
    const trough = this.atlas.get('cable-channel');
    const rope = this.atlas.get('cable-rope');
    const { holes } = this;
    holes.length = 0;
    for (const f of track.features) if ((f.kind === 'gap' || f.kind === 'subway') && f.x1 * PPM > l.ix - 80 && f.x0 * PPM < l.ix + r.viewW + 80) holes.push(f.x0 * PPM - 12, f.x1 * PPM + 12);
    const slide = PIECE - 1 - Math.floor(wrap(time * CABLE_SPEED, PIECE));
    const pulley = this.pulleys[Math.floor(wrap(time * 9, 4))]!;
    b.pen().glow(0.12);
    const { ends } = this;
    ends.length = 0;
    let y1 = this.row(l, track, from * PIECE) + CHANNEL;
    for (let i = from; i <= to; i++) {
      const y0 = y1;
      const x = i * PIECE;
      y1 = this.row(l, track, x + PIECE) + CHANNEL;
      if (Math.min(y0, y1) > r.viewH + 16 || !runs(x + 6)) continue;
      let hole = false;
      for (let n = 0; n < holes.length; n += 2) hole ||= x + PIECE > holes[n]! && x < holes[n + 1]!;
      if (hole) continue;
      const px = l.X(x);
      const u = trough.u + wrap(x, PULLEYS);
      b.ink(0x9aa2c0).patch(px, y0, px + PIECE, y1, px + PIECE, y1 + trough.h, px, y0 + trough.h, u, trough.v, u + PIECE, trough.v + trough.h);
      if (wrap(x, PULLEYS) === 24) b.ink(0xb4b8cc).sprite(pulley, px, y0 + 7);
      const o = rope.u + slide;
      b.ink(0xa4abc4).patch(px, y0 + 3, px + PIECE, y1 + 3, px + PIECE, y1 + 5, px, y0 + 5, o, rope.v, o + PIECE, rope.v + 2);
      // At its end it goes round a wheel. It is drawn over the last piece, and the next one would cover it.
      if (!runs(x + 6 - PIECE)) ends.push(px, y0);
      if (!runs(x + 6 + PIECE)) ends.push(px + PIECE, y1);
    }
    b.ink(0xb4b8cc);
    for (let n = 0; n < ends.length; n += 2) b.sprite(this.atlas.get(`bd-sheave-${Math.floor(wrap(time * 5, SHEAVE_TURNS))}`), ends[n]!, ends[n + 1]! + 9);
    b.pen();
  }

  /** It would love to see the bay. So far it has seen the pavement from below. */
  private periscope(r: Renderer, l: Layer, track: Track, x: number, top: number): void {
    const b = r.batch;
    const px = l.X(x);
    const from = this.row(l, track, x) + 36;
    if (from > r.viewH) return;
    b.pen().ink(0x5a6480).rect(px, from, 2, l.Y(top) + 2 - from);
    b.ink(0x737e9c).rect(px, from, 6, 4);
    b.ink(0xffdf9a).glow(0.6).rect(px + 5, from + 1, 1, 2);
    b.pen();
  }

  /** The deeper it lies, the less light it gets. */
  private fade(r: Renderer, l: Layer, top: number): void {
    const v = clamp((l.Y(top) - r.viewH * 0.55) / (r.viewH * 0.5), 0, 1);
    const g = Math.round(0x86 - v * 0x18);
    r.batch.pen().ink((g << 16) | ((g + 6) << 8) | (g + 30));
  }

  private room(r: Renderer, l: Layer, track: Track, s: Sprite, x: number, top: number, pipes: boolean, glow: number): void {
    const b = r.batch;
    const row = l.Y(top);
    const left = l.X(x) - s.ax;
    if (pipes) {
      // Water comes in from the street, and leaves on the other side for the neighbours.
      const v = this.s('pipe-v');
      if (v) {
        b.pen().ink(0x8089ab);
        const px = left + s.w - 16;
        const from = this.row(l, track, x - s.ax + s.w - 13) + 31;
        for (let y = from; y < Math.min(row + 3, r.viewH); y += v.h) b.part(v, px, y, 0, 0, v.w, Math.min(v.h, row + 3 - y));
      }
    }
    if (row > r.viewH + 2) return;
    b.pen().ink(pipes ? 0xa9b0cc : 0xccd0e0).glow(glow).sprite(s, l.X(x), row);
  }
}

import type { Atlas, Sprite } from '../art/Atlas.ts';
import { ROOMS, WHEEL_TURNS } from '../art/UnderArt.ts';
import { PPM } from '../game/GameConfig.ts';
import type { Layer, Renderer } from '../rendering/Renderer.ts';
import { clamp } from '../utils/Math.ts';
import { Rng, hash2 } from '../utils/Random.ts';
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
/** World pixels from one painters' cradle under a bridge to the next, on average: one or two on a whole bridge. */
const CRADLES = 9000;
/** Metres of cut stone where the road breaks off, and where it meets a bridge. Nobody digs through that. */
const QUAY = 4.2;
const EARTH = 0x10172c;
/** How much light the rooms keep when it gets dark up there. */
const lit = (stage: number): number => (stage === CHINATOWN ? 0.4 : stage === WHARF ? 0.32 : 0.26);

/**
 * So many plots until a neighborhood has shown everything it has, once. Sammy passes 120 of them in a minute, and a good rider 170: nothing comes by a third time in that.
 * Most plots are nothing but earth, so that a room is something one finds.
 */
const ROUND = 104;
/** Every round is dealt anew. It comes in so many hands that keep their turn: what was in the last one is never in the first one of the next. */
const HANDS = 3;
/** What is dealt: rooms under the street, what lies below them, and small things. */
export const [ROOM, DEEPER, FIND] = [1, 2, 3];

/** Who has the cellars of each neighborhood. Bridges have none. */
export const CELLARS: readonly (readonly string[])[] = [
  ['bakery', 'library', 'garage', 'aquarium', 'pottery', 'trains', 'chocolate', 'piano', 'records', 'gallery', 'darkroom', 'clocks', 'denim', 'painter', 'jazz', 'brewery', 'wine', 'tavern', 'posters', 'laundry'],
  [],
  ['surf', 'crabs', 'painter', 'darkroom', 'grotto', 'pottery', 'aquarium', 'tavern', 'garage', 'denim', 'library', 'laundry', 'records', 'chocolate', 'band', 'clocks'],
  ['gophers', 'badger', 'owls', 'coyotes', 'colony', 'picnic', 'foxes', 'snails', 'rabbits', 'cinema', 'raccoon', 'squirrel'],
  ['lightshow', 'posters', 'pottery', 'records', 'denim', 'laundry', 'band', 'garage', 'piano', 'darkroom', 'bakery', 'clocks', 'wine', 'chocolate', 'aquarium'],
  ['coyotes', 'owls', 'gophers', 'colony', 'badger', 'foxes', 'picnic', 'bats', 'snails', 'rabbits', 'cinema', 'raccoon'],
  ['pinata', 'records', 'bakery', 'denim', 'lucha', 'garage', 'band', 'chocolate', 'laundry', 'painter', 'pottery', 'trains', 'tavern', 'darkroom', 'jazz', 'posters'],
  ['fortune', 'noodles', 'jazz', 'dragon', 'pottery', 'mahjong', 'laundry', 'bakery', 'darkroom', 'tavern', 'records', 'wine', 'aquarium', 'painter', 'clocks', 'library'],
  [],
  ['tavern', 'submarine', 'bakery', 'hold', 'chocolate', 'grotto', 'clocks', 'brewery', 'crabs', 'library', 'wine', 'laundry', 'jazz', 'aquarium', 'trains'],
];
/** What lies below them, where a hill is high enough to show it. Under this town lie the ships that brought its first people. */
export const DEEP: readonly (readonly string[])[] = [
  ['gold', 'tram', 'hull', 'mammoth', 'bottle'], [], ['baths', 'whale', 'hull', 'tram', 'bottle'],
  ['mammoth', 'miners', 'gold', 'whale'], ['tram', 'mammoth', 'bottle', 'hold', 'gold'],
  ['miners', 'mammoth', 'gold', 'whale'], ['tram', 'gold', 'hull', 'bottle', 'mammoth'], ['ship', 'bottle', 'hold', 'gold', 'tram'], [],
  ['hull', 'bottle', 'ship', 'tram', 'whale'],
];
/** Things that lie in the earth as they are, without walls around them. */
const BURIED: ReadonlySet<string> = new Set(['ship', 'hull', 'bottle', 'gold', 'mammoth', 'whale']);
/** The room that a water main leads to. The others have water, too, but a pipe above every room is a pattern. */
const WET = 'laundry';

/** Small things in the ground where a cellar was never dug, and a piece of what the city needs to run. */
const MAINS: ReadonlySet<string> = new Set(['pipe-h', 'cable-bundle']);
const TOWN = ['find-safe', 'find-nugget', 'find-bottle', 'find-chest', 'find-cat', 'find-boot', 'find-mole', 'find-anchor', 'pipe-h', 'cable-bundle'] as const;
const WILDS = ['find-fossil', 'find-mole', 'find-boot', 'find-bone', 'find-nugget', 'find-bottle', 'find-skull'] as const;
const SHORE = ['find-shells', 'find-starfish', 'find-anchor', 'find-bottle', 'find-boot', 'find-chest', 'find-fossil', 'pipe-h', 'cable-bundle'] as const;
export const finds = (stage: number): readonly string[] => (WILD.has(stage) ? WILDS : stage === OCEAN_BEACH || stage === WHARF ? SHORE : TOWN);

const wrap = (n: number, by: number): number => ((n % by) + by) % by;

/** The list as it comes in one round. */
const deal = (list: readonly string[], round: number, seed: number): readonly string[] => {
  const shuffled = (cards: readonly string[], rng: Rng): string[] => {
    const out = [...cards];
    for (let i = out.length - 1; i > 0; i--) {
      const j = rng.int(0, i);
      [out[i], out[j]] = [out[j]!, out[i]!];
    }
    return out;
  };
  // Who sits in which hand is the same for the whole ride, the order within a hand never.
  const all = shuffled(list, new Rng(hash2(seed, 0x6a09)));
  const rng = new Rng(hash2(seed, round));
  return Array.from({ length: HANDS }, (_, h) => shuffled(all.slice(Math.round((h * all.length) / HANDS), Math.round(((h + 1) * all.length) / HANDS)), rng)).flat();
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
  /** Rounds that were dealt already. */
  private readonly rounds = new Map<number, readonly string[]>();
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
    this.rounds.clear();
  }

  /** What lies on a plot, or null: each thing has a share of the round to itself, and is somewhere in it, but never at the end, where it would touch the next one. */
  tenant(kind: number, list: readonly string[], stage: number, plot: number): string | null {
    if (!list.length) return null;
    const round = Math.floor(plot / ROUND);
    const i = Math.floor(((plot - round * ROUND) * list.length) / ROUND);
    const from = round * ROUND + Math.ceil((i * ROUND) / list.length);
    const share = Math.ceil(((i + 1) * ROUND) / list.length) - Math.ceil((i * ROUND) / list.length);
    if (plot - from !== hash2(from, this.seed ^ kind) % (share - 1)) return null;
    const key = round * 64 + stage * 4 + kind;
    let cards = this.rounds.get(key);
    if (!cards) this.rounds.set(key, (cards = deal(list, round, hash2(this.seed ^ kind, stage))));
    return cards[i]!;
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
    const beat = Math.floor(time * 2.6 + (h % 7) * 0.37) & 1;
    const cellar = this.tenant(ROOM, upper, stage, k);
    const below = this.tenant(DEEPER, DEEP[stage]!, stage, k);
    let floor = NaN;
    if (cellar) {
      const s = this.rooms.get(cellar)?.[beat];
      if (!s) return;
      const y = this.roof(track, x - s.w / 2, x + s.w / 2);
      if (Number.isNaN(y) || this.nextDoor(x, s.w)) return;
      const top = y - (WILD.has(stage) ? COVER + 4 : COVER) - ((h >>> 9) % 8);
      this.room(r, l, track, s, x, top, cellar === WET, !WILD.has(stage), lit(stage));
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
      const name = this.tenant(FIND, finds(stage), stage, k);
      const s = name ? this.s(name) : null;
      if (!s) this.earth(r, l, track, h, x, y - COVER, stage);
      else if (MAINS.has(name!)) this.main(r, l, s, h, x, y - COVER - 24);
      else r.batch.pen().ink(0xc4c8dc).glow(0.18).sprite(s, l.X(x), l.Y(y - COVER - 14 - ((h >>> 20) % 12)) + s.ay);
      return;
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

  /** A piece of a main, with a valve or a joint. */
  private main(r: Renderer, l: Layer, s: Sprite, h: number, x: number, y: number): void {
    const b = r.batch;
    b.pen().ink(0x9aa2c4);
    for (let i = -1; i < 1; i++) b.part(s, l.X(x) + i * s.w, l.Y(y), 0, 0, s.w, s.h);
    const joint = this.s(h & 128 ? 'pipe-valve' : 'pipe-joint');
    if (joint && s === this.s('pipe-h')) b.sprite(joint, l.X(x), l.Y(y));
  }

  /** Where nobody has dug: stones, a seam of pebbles, or roots. Each is made from the number of its plot, so that none is like another. `y`: how high the ground begins. */
  private earth(r: Renderer, l: Layer, track: Track, h: number, x: number, y: number, stage: number): void {
    const b = r.batch;
    const rng = new Rng(h);
    const kind = rng.next();
    const [roots, stones] = WILD.has(stage) ? [0.42, 0.78] : [0, 0.5];
    b.pen();
    if (kind < roots) {
      // It comes down from the grass, and what grows out of it is thinner.
      const root = (from: number, top: number, long: number, lean: number, thick: number): void => {
        const bend = rng.range(0.05, 0.09);
        for (let i = 0; i < long; i += 2) {
          const px = l.X(from + Math.round(i * lean + 3 * Math.sin(i * bend)));
          const w = Math.max(1, Math.round(thick * (1 - i / long) ** 0.8));
          const [row, dim] = [l.Y(top - i), 0.9 - (0.55 * i) / long];
          b.ink(0x6e4c3c, dim);
          b.rect(px, row, w, 2);
          if (w > 1) {
            b.ink(0x9a7256, dim * 0.8);
            b.rect(px, row, 1, 2);
          }
          if (thick > 3 && i > 11 && i < long - 14 && rng.next() < 0.16) root(from + Math.round(i * lean), top - i, rng.int(12, 26), rng.range(0.7, 1.1) * (rng.next() < 0.5 ? -1 : 1), thick / 2);
        }
      };
      for (let n = rng.int(1, 2); n > 0; n--) {
        const from = x + rng.int(-34, 34);
        root(from, Math.round(track.ground.y(from / PPM) * PPM) - 13, rng.int(40, 76), rng.range(-0.35, 0.35), rng.range(4, 6));
      }
    } else if (kind < stones) {
      for (let n = rng.int(2, 5); n > 0; n--) {
        const w = rng.int(5, 13);
        const tall = Math.max(4, Math.round(w * rng.range(0.45, 0.7)));
        const deep = rng.int(4, 58);
        const [px, py] = [l.X(x + rng.int(-52, 52)), l.Y(y - deep)];
        const dim = 1 - deep / 110;
        b.ink(0xd8c8bc, 0.17 * dim);
        const round = w > 8 ? 3 : w > 6 ? 2 : 1;
        b.rect(px + round, py, w - round * 2, 1);
        b.rect(px + 1, py + 1, w - 2, 1);
        b.rect(px, py + 2, w, tall - 3);
        b.rect(px + round, py + tall - 1, w - round * 2, 1);
        // The light comes from the upper left, even down here.
        b.ink(0xf0e2d4, 0.2 * dim);
        b.rect(px + round, py, w - round * 2 - 1, 1);
        b.rect(px, py + 2, 1, tall - 3);
      }
    } else if (kind < 0.92) {
      const [from, long, slope, row] = [x - rng.int(30, 60), rng.int(50, 100), rng.range(-0.12, 0.12), y - rng.int(10, 46)];
      for (let i = 0; i < long; i += rng.int(3, 9)) b.ink(0xe8d8c8, rng.range(0.12, 0.26)).rect(l.X(from + i), l.Y(Math.round(row + i * slope + rng.range(-3, 3))), rng.int(1, 3), rng.int(1, 2));
    }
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

  private room(r: Renderer, l: Layer, track: Track, s: Sprite, x: number, top: number, pipes: boolean, built: boolean, glow: number): void {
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
    b.pen().ink(built ? 0xa9b0cc : 0xccd0e0).glow(glow).sprite(s, l.X(x), row);
  }
}

import type { Atlas, Sprite } from '../art/Atlas.ts';
import { DISTANCE, HOUSES, HOUSE_STYLES, NEXT_BLOCK, SHOPFRONTS, THEMES, VIEWS } from '../art/bay/index.ts';
import type { BlockTheme } from '../art/BlockArt.ts';
import type { Backdrop, StackStyle } from '../art/SkylineArt.ts';
import { GATE } from '../art/bay/border/Seam.ts';
import { SLIDES } from '../art/bay/oceanbeach/Ground.ts';
import { mix } from '../art/Bitmap.ts';
import { C } from '../art/Palette.ts';
import { PPM } from '../game/GameConfig.ts';
import type { Atmosphere } from '../rendering/Lighting.ts';
import type { QuadBatch } from '../rendering/QuadBatch.ts';
import { PARALLAX, type Renderer } from '../rendering/Renderer.ts';
import { clamp, lerp, mod, smoothstep } from '../utils/Math.ts';
import { Rng, hash2 } from '../utils/Random.ts';
import { BAY_BRIDGE, CHINATOWN, GOLDEN_GATE, LAP, OCEAN_BEACH, PARK_STAGE, STAGES, WHARF } from './Stages.ts';
import type { Leg, Track } from './Track.ts';
import type { Plot } from './bay/View.ts';
import { sway } from './Sway.ts';
import type { Wind } from './Wind.ts';

/** Where the near buildings stand: this many pixels above the riding line, behind the far pavement. */
const FRONT_LIFT = 24;
/** How strongly side walls lean towards the vanishing point. */
const DEPTH = 0.87;

const view = (stage: number): Backdrop => VIEWS[STAGES[stage]!.id]!;

interface NearBuilding {
  kind: 'building' | 'lot';
  x: number;
  w: number;
  /** Pixel height of the pavement at the uphill end, and of the lowest point. */
  base: number;
  low: number;
  floors: number;
  seed: number;
  style: string;
  /** Ground floor pieces from left to right. */
  pieces: { s: Sprite; w: number }[];
  bays: Sprite[];
  top: Sprite | null;
  topH: number;
  roofs: { s: Sprite; x: number }[];
  wall: number;
  side: number;
  /** A house in one drawing, and the height of its side walls. */
  whole: { s: Sprite; eaves: number } | null;
  /** An open place through which one sees far. Nobody stands in front of it. */
  view: boolean;
  /** Whether a tree or a bush stands on it. */
  leafy: boolean;
  /** Whether it is loose sand. */
  sandy: boolean;
  /** Whether something green grows over the wall below it. */
  ivy: boolean;
}

interface NearCell {
  items: NearBuilding[];
  /** The last things built here, so the next cell does not start with the same. */
  last: Recent;
}

/** What the street has just seen, to keep neighbours different. */
interface Recent {
  style: string;
  shops: string[];
  houses: string[];
  /** The last whole houses in the coats they had. */
  coats: string[];
  /** The colour of the wall next door. */
  paint: number;
  lots: string[];
  /** Where the houses take turns: all shapes in the order in which they stood here, and the pixel at which a shop sign hung or an open place lay last. */
  turns: string[];
  signs: Record<string, number>;
  /** Houses since the last open place. */
  row: number;
}

interface Stack {
  x: number;
  style: StackStyle;
  top: Sprite;
  floor: Sprite;
  floors: number;
  seed: number;
  prop: Sprite | null;
}

/** By the sea and in the middle of town nothing grows on the walls. */
const BARE_WALLS: ReadonlySet<number> = new Set([OCEAN_BEACH, CHINATOWN, WHARF]);

/** Where the river comes right up to the last house. */
const WATERSIDE: ReadonlySet<number> = new Set([GOLDEN_GATE, BAY_BRIDGE]);

/**
 * Which neighbourhood a point of a slower layer belongs to: the one it is seen from. A city stops a little
 * early before a river and begins a little late behind it, so that nothing ever stands in the water.
 */
export const stageBehind = (track: Track, wx: number, parallax: number, viewW: number): number => {
  const per = parallax * PPM;
  const here = track.legAt((wx - viewW * 0.22) / per).stage;
  if (WATERSIDE.has(here)) return here;
  const ahead = track.legAt((wx + viewW * 0.14) / per).stage;
  if (WATERSIDE.has(ahead)) return ahead;
  const before = track.legAt((wx - viewW * 0.34) / per).stage;
  return WATERSIDE.has(before) ? before : here;
};

/** How far to the left and to the right of the gate of Chinatown a layer stays empty. The middle one does so on the widest screen too, the far one on a phone: nobody shall miss the towers. */
const EMPTY = { mid: [150, 280], far: [110, 180] } as const;

/** Whether something would come behind the gate of Chinatown while that is in the picture. There is only the sky over the gate. */
export const behindGate = (track: Track, layer: 'mid' | 'far', a: number, z: number): boolean => track.legs.some((leg) => {
  const at = (leg.x0 * PPM + GATE) * PARALLAX[layer];
  return leg.stage === CHINATOWN && z > at - EMPTY[layer][0] && a < at + EMPTY[layer][1];
});

/** Whether two walls next to each other can be told apart. */
const apart = (a: number, b: number): boolean => b < 0 || Math.abs((a >> 16) - (b >> 16)) + Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) + Math.abs((a & 255) - (b & 255)) > 48;

const NEAR_CELL = 288;
/** So many open places until one that everybody would know again may come back: about 15 seconds. */
const SELDOM = 28;
/** Where the houses take turns, neither a shop sign nor an open place comes back before so many pixels: 15 seconds at 124 km/h. */
const SIGN_REST = 6200;
/**
 * Of all shapes this share has to stand between a house and the next of its kind. Where none of those that have waited so long fits,
 * the next share counts: a hole in the street would be worse. The house is drawn from the `WAITING` that have waited longest.
 */
const TURNS = [0.84, 0.72, 0.6, 0.4] as const;
const WAITING = 5;
/** How long a house of modules may be where they take turns, and how much of a block may stay empty at its end. */
const LENGTHS = [72, 96, 120] as const;
const SLACK = 10;
/** Open places with something in them that the wind can move. */
const LEAFY = /^ob-(cypress|pine|scrub)/;
/** Plots of loose sand. It runs down to a plot below them, and the height of its edge. */
const SANDY = /^ob-(path|cypress|pine|scrub|dune|fire)/;
const SAND_EDGE = 9;
/** Open places through which one sees far. */
const VIEW = /-(view|climb|crooked|stairs|row|path-\d)$/;
/** Hillsides are put together from columns this wide, so that they can fall away towards the edge of their neighborhood. */
const COLUMN = 8;
const MID_CELL = 300;
const FAR_CELL = 240;

/**
 * Lays out the city around the road. Every block is a pure function of the seed and its position, worked
 * out once when it comes into view and forgotten when it has gone.
 */
export class Buildings {
  private readonly atlas: Atlas;
  private readonly near = new Map<number, NearCell>();
  private readonly mid = new Map<number, Stack[]>();
  private readonly far = new Map<number, Stack[]>();
  private seed = 1;
  /** In which block each of the open places of a theme stands. */
  private readonly sites = new Map<string, number>();
  /** What moves the trees that stand in the open places. */
  wind: Wind | null = null;
  /** Stretches that belong to a sight. */
  plots: readonly Plot[] = [];

  constructor(atlas: Atlas) {
    this.atlas = atlas;
  }

  reset(seed: number): void {
    this.seed = seed;
    this.sites.clear();
    this.near.clear();
    this.mid.clear();
    this.far.clear();
  }

  private static prune<T>(map: Map<number, T>, lo: number, hi: number): void {
    if (map.size < 14) return;
    for (const k of map.keys()) if (k < lo - 2 || k > hi + 2) map.delete(k);
  }

  // ------------------------------------------------------------------ street front

  private makeNear(cell: number, track: Track): NearCell {
    const items: NearBuilding[] = [];
    const x0 = cell * NEAR_CELL;
    const rng = new Rng(hash2(this.seed, cell * 7 + 1));
    const leg = track.legAt((x0 + NEAR_CELL / 2) / PPM);
    const theme = THEMES[STAGES[leg.stage]!.id];
    const before = this.near.get(cell - 1)?.last;
    const last: Recent = {
      style: before?.style ?? '', shops: [...(before?.shops ?? [])], houses: [...(before?.houses ?? [])], coats: [...(before?.coats ?? [])], paint: before?.paint ?? -1,
      lots: [...(before?.lots ?? [])], turns: [...(before?.turns ?? [])], signs: { ...before?.signs }, row: before?.row ?? 0,
    };
    if (!theme) return { items, last };
    const due = this.due(cell, track, leg, theme);
    const ivy = !BARE_WALLS.has(leg.stage);
    let x = x0;
    const end = x0 + NEAR_CELL;
    while (x < end - 40) {
      const room = end - x;
      const must = due.shift();
      if (must && this.atlas.has(must) && this.atlas.get(must).w <= room) {
        const s = this.atlas.get(must);
        const lot = this.blank('lot', x, s.w, rng.int(0, 255));
        lot.pieces.push({ s, w: s.w });
        lot.ivy = ivy;
        lot.view = true;
        last.lots.push(must);
        last.signs[must] = x;
        if (this.clear(track, x / PPM, (x + s.w) / PPM, 'lot') && !this.kept(x, s.w, 6)) {
          this.seat(lot, track);
          items.push(lot);
          x += s.w;
          continue;
        }
      }
      if (rng.chance(theme.gaps ?? 0.13)) {
        x += rng.pick([24, 36, 48]);
        continue;
      }
      const at = (px: number): number => track.ground.y(clamp(px / PPM, track.ground.x0, track.ground.x1)) * PPM;
      const falls = theme.fall !== undefined && at(x) - at(x + 96) > 5;
      const open = last.row >= (theme.row ?? Infinity) ? 1 : falls ? theme.fall! : theme.open ?? 0.17;
      const lot = rng.chance(open) && theme.lots.length > 0;
      const item = (lot ? this.makeLot(rng, theme, x, falls ? Math.min(room, 96) : room, last) : null)
        ?? (theme.turns ? this.makeNext(rng, theme, x, room, last) : lot ? null
        : (theme.whole && rng.chance(theme.whole) ? this.makeHouse(rng, theme, x, room, last) : null) ?? this.makeBuilding(rng, theme, x, room, last));
      if (!item) break;
      item.ivy = ivy;
      last.row = item.kind === 'building' ? last.row + 1 : 0;
      if (this.clear(track, item.x / PPM, (item.x + item.w) / PPM, item.kind) && !this.kept(item.x, item.w, item.view ? 6 : item.w * 0.4)) {
        this.seat(item, track);
        items.push(item);
      }
      x += item.w;
    }
    return { items, last };
  }

  /** Whether more than `most` pixels of a stretch are to stay bare, for something that is built there by other hands. */
  private kept(x: number, w: number, most: number): boolean {
    return this.plots.some((p) => p.bare && Math.min(p.x1, x + w) - Math.max(p.x0, x) > most);
  }

  /** The open places of a theme that belong into this block: each into the most level of three. */
  private due(cell: number, track: Track, leg: Leg, theme: BlockTheme): string[] {
    const out: string[] = [];
    for (const [i, [name, metres]] of (theme.at ?? []).entries()) {
      const first = leg.x0 + metres;
      const lap = Number.isFinite(leg.plan) ? 0 : Math.max(0, Math.round((((cell + 0.5) * NEAR_CELL) / PPM - first) / LAP));
      const c = Math.floor(((first + lap * LAP) * PPM) / NEAR_CELL);
      if (Math.abs(cell - c) > 1) continue;
      const key = `${leg.x0}:${i}:${lap}`;
      let site = this.sites.get(key);
      if (site === undefined) {
        site = c;
        let least = Infinity;
        for (const q of [c, c - 1, c + 1]) {
          const cost = this.unrest(track, q * NEAR_CELL, this.atlas.has(name) ? this.atlas.get(name).w : 96) + (q === c ? 0 : 4);
          if (q >= cell && cost < least) [site, least] = [q, cost];
        }
        this.sites.set(key, site);
      }
      if (site === cell) out.push(name);
    }
    return out;
  }

  /** How little a stretch is suited for something to look at: slopes, hilltops, where the picture ends right over the roofs, and whatever closes the view. */
  private unrest(track: Track, x: number, w: number): number {
    const at = (px: number): number => track.ground.y(clamp(px / PPM, track.ground.x0, track.ground.x1)) * PPM;
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i <= 6; i++) {
      const y = at(x + (w * i) / 6);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    const crest = Math.max(0, at(x + w / 2) - (at(x - 260) + at(x + w + 260)) / 2);
    return hi - lo + crest * 0.8 + (this.clear(track, x / PPM, (x + w) / PPM, 'lot') && !this.kept(x, w, 6) ? 0 : 400);
  }

  /** Whether one can see far between two pixels of the street, because an open place with a view is there. */
  outlook(from: number, to: number, track: Track): boolean {
    for (let c = Math.floor(from / NEAR_CELL); c <= Math.floor(to / NEAR_CELL); c++) {
      if (this.cell(c, track).items.some((it) => it.view && it.x < to && it.x + it.w > from)) return true;
    }
    return false;
  }

  private cell(c: number, track: Track): NearCell {
    let it = this.near.get(c);
    if (!it) {
      // Whoever asks for a block further on gets those before it as well: each one has to know what its neighbour has built.
      let a = c;
      while (a > c - 4 && !this.near.has(a - 1)) a--;
      for (; a <= c; a++) this.near.set(a, (it = this.makeNear(a, track)));
    }
    return it!;
  }

  /** Stretches of the block without a house, as pairs of world pixels: where a low sun gets through. */
  openings(from: number, to: number, out: number[]): number[] {
    out.length = 0;
    let at = from;
    for (let c = Math.floor(from / NEAR_CELL); c <= Math.floor(to / NEAR_CELL); c++) {
      for (const it of this.near.get(c)?.items ?? []) {
        if (it.kind !== 'building') continue;
        if (it.x > at) out.push(at, Math.min(to, it.x));
        at = Math.max(at, it.x + it.w);
      }
    }
    if (to > at) out.push(at, to);
    return out;
  }

  /**
   * The nearest place to a world pixel where one house ends and the next begins, or that pixel itself if there is none within `reach`:
   * whatever is put up in front of the houses hides neither a shop window nor a sign there.
   */
  between(wx: number, reach: number, track: Track): number {
    let best = wx;
    let least = reach;
    for (let c = Math.floor((wx - reach) / NEAR_CELL); c <= Math.floor((wx + reach) / NEAR_CELL); c++) {
      for (const it of this.cell(c, track).items) {
        if (it.kind !== 'building') continue;
        for (const x of [it.x, it.x + it.w]) if (Math.abs(x - wx) < least) [best, least] = [x, Math.abs(x - wx)];
      }
    }
    return best;
  }

  /** Height of the wall that stands behind a world pixel, or NaN where there is no house. */
  roofAt(wx: number): number {
    for (const it of this.near.get(Math.floor(wx / NEAR_CELL))?.items ?? []) {
      if (it.kind !== 'building' || wx < it.x + 4 || wx > it.x + it.w - 4) continue;
      if (!it.whole) return it.base + 48 + it.floors * 36 + it.topH;
      // Up to its highest pixel in this column: a gable or a second roof may stand above the eaves.
      const { s, eaves } = it.whole;
      const { bmp } = this.atlas;
      let y = 0;
      while (y < s.h - eaves && bmp.mat(s.u + Math.round(wx) - it.x, s.v + y) === 0) y++;
      return it.base + s.h - y;
    }
    return NaN;
  }

  /** A pick that is not one of `not`, which has the latest last. If all of them are, one that was seen longest ago. */
  private static other(rng: Rng, names: readonly string[], not: readonly string[]): string {
    for (let i = 0; i < not.length; i++) {
      const fresh = names.filter((n) => !not.includes(n, i));
      if (fresh.length) return rng.pick(fresh);
    }
    return rng.pick(names);
  }

  /** Keeps the view open behind roofs, scaffolds, loops and cables, so routes stay readable. */
  private clear(track: Track, a: number, b: number, kind: string): boolean {
    for (const f of track.features) {
      if (f.x1 < a - 1 || f.x0 > b + 1) continue;
      if (f.kind === 'roof' || f.kind === 'loop' || f.kind === 'awning' || (f.kind === 'gap' && f.data === 1)) return false;
      if (f.kind === 'scaffold' && kind === 'building') return true;
    }
    const mid = (a + b) / 2;
    const s = STAGES[track.legAt(mid).stage]!;
    return s.surface !== 'bridge' && s.surface !== 'park' && s.surface !== 'hill' && s === STAGES[track.legAt(a - 3).stage] && s === STAGES[track.legAt(b + 3).stage];
  }

  private seat(b: NearBuilding, track: Track): void {
    let hi = -Infinity;
    let lo = Infinity;
    for (let i = 0; i <= 6; i++) {
      const y = track.ground.y((b.x + (b.w * i) / 6) / PPM);
      hi = Math.max(hi, y);
      lo = Math.min(lo, y);
    }
    b.base = Math.round(hi * PPM) + FRONT_LIFT;
    b.low = Math.round(lo * PPM) + FRONT_LIFT;
  }

  private blank(kind: NearBuilding['kind'], x: number, w: number, seed: number): NearBuilding {
    return {
      kind, x, w, base: 0, low: 0, floors: 0, seed, style: '', pieces: [], bays: [], top: null, topH: 0, roofs: [],
      wall: 0x6b5a66, side: 0x4a4258, whole: null, view: false, leafy: false, sandy: false, ivy: false,
    };
  }

  private makeLot(rng: Rng, theme: BlockTheme, x: number, room: number, last: Recent): NearBuilding | null {
    const names = theme.lots.filter((n) => this.atlas.has(n) && this.atlas.get(n).w <= room && !(theme.seldom?.includes(n) && last.lots.includes(n))
      // By the sea half of the street stands open: no plot can wait so long there, or houses would close the view.
      && !(theme.turns && (theme.open ?? 0) < 0.3 && x - (last.signs[n] ?? -Infinity) < SIGN_REST));
    if (!names.length) return null;
    const name = Buildings.other(rng, names, theme.turns ? last.lots : last.lots.slice(-5));
    last.lots.push(name);
    last.signs[name] = x;
    if (last.lots.length > SELDOM) last.lots.shift();
    const s = this.atlas.get(name);
    const b = this.blank('lot', x, s.w, rng.int(0, 255));
    b.pieces.push({ s, w: s.w });
    b.view = VIEW.test(name);
    b.leafy = LEAFY.test(name);
    b.sandy = SANDY.test(name);
    return b;
  }

  /**
   * The next house where they take turns (`BlockTheme.turns`): one of those that have waited longest, whether it is drawn whole or put together.
   * It has to leave a rest of the block that other rested houses can fill, or the narrow ones would have to stand in every gap.
   */
  private makeNext(rng: Rng, theme: BlockTheme, x: number, room: number, last: Recent): NearBuilding | null {
    const quiet = (sign: string): boolean => !sign || x - (last.signs[sign] ?? -Infinity) > SIGN_REST;
    const kinds: { name: string; widths: readonly number[]; since: number; walls: readonly number[] }[] = [];
    const add = (name: string, widths: readonly number[], walls: readonly number[]): void => {
      const at = last.turns.lastIndexOf(name);
      // Those that have not been here yet come first, in any order.
      kinds.push({ name, widths, since: at < 0 ? 1000 + rng.next() : last.turns.length - at, walls });
    };
    for (const n of theme.houses ?? []) {
      const h = HOUSES[n];
      if (h && this.atlas.has(`${n}-0`)) add(n, h.walls.some((_, i) => quiet(h.shops?.[i] ?? '')) ? [h.w] : [], h.walls);
    }
    for (const n of theme.styles) add(n, LENGTHS, [HOUSE_STYLES[n]!.wall]);
    let pool: (readonly [name: string, w: number])[] = [];
    for (const share of TURNS) {
      const rested = kinds.filter((k) => k.since > kinds.length * share && k.widths.length);
      // Which rests can be filled to the end with houses that are rested.
      const full: boolean[] = [];
      for (let rest = 0; rest <= room; rest++) full[rest] = rest <= SLACK || rested.some((k) => k.widths.some((w) => w <= rest && full[rest - w]!));
      const fits = (k: (typeof kinds)[number]): number[] => k.widths.filter((w) => w <= room && full[room - w]!);
      pool = rested.filter((k) => fits(k).length && k.walls.some((c) => apart(c, last.paint)))
        .sort((a, b) => b.since - a.since).slice(0, WAITING).map((k) => [k.name, rng.pick(fits(k))]);
      if (pool.length) break;
    }
    if (!pool.length) return null;
    const [name, w] = rng.pick(pool);
    last.turns.push(name);
    if (last.turns.length > 90) last.turns.shift();
    if (HOUSES[name]) return this.makeHouse(rng, { ...theme, houses: [name] }, x, room, last, quiet);
    last.paint = HOUSE_STYLES[name]!.wall;
    return this.makeBuilding(rng, { ...theme, styles: [name] }, x, room, last, w, quiet);
  }

  /** One of the houses that are drawn whole, in a coat of paint that the neighbours do not have. */
  private makeHouse(rng: Rng, theme: BlockTheme, x: number, room: number, last: Recent, quiet?: (sign: string) => boolean): NearBuilding | null {
    const names = (theme.houses ?? []).filter((n) => HOUSES[n] && HOUSES[n]!.w <= room && this.atlas.has(`${n}-0`));
    if (!names.length) return null;
    const name = Buildings.other(rng, names, last.houses);
    const house = HOUSES[name]!;
    last.houses.push(name);
    if (last.houses.length > 4) last.houses.shift();
    // A sign that was read a moment ago is out of the question; after that only the colour next door matters.
    const all = house.walls.map((_, i) => i).filter((i) => !quiet || quiet(house.shops?.[i] ?? ''));
    const other = all.filter((i) => (quiet ? apart(house.walls[i]!, last.paint) : house.walls[i] !== last.paint));
    // Another colour than next door, and a shop that has not been seen for a while.
    const fresh = other.filter((i) => !last.shops.includes(house.shops?.[i] ?? ''));
    // Of those the one that was seen longest ago: the very same house does not come back while anybody still remembers it.
    const seen = (i: number): number => last.coats.lastIndexOf(`${name}-${i}`);
    const pool = fresh.length ? fresh : other.length ? other : all;
    const oldest = Math.min(...pool.map(seen));
    const coat = rng.pick(pool.filter((i) => seen(i) === oldest));
    last.coats.push(`${name}-${coat}`);
    if (last.coats.length > 28) last.coats.shift();
    const shop = house.shops?.[coat];
    if (shop) {
      last.shops.push(shop);
      if (last.shops.length > 8) last.shops.shift();
      last.signs[shop] = x;
    }
    const wall = house.walls[coat]!;
    last.paint = wall;
    const b = this.blank('building', x, house.w, rng.int(0, 255));
    b.whole = { s: this.atlas.get(`${name}-${coat}`), eaves: house.eaves };
    b.wall = wall;
    b.side = mix(wall, C.navy, 0.3);
    return b;
  }

  private makeBuilding(rng: Rng, theme: BlockTheme, x: number, room: number, last: Recent, length = 0, quiet?: (sign: string) => boolean): NearBuilding | null {
    const { atlas } = this;
    if (!theme.styles.length) return null;
    const styleName = theme.styles.length > 2 || rng.chance(0.8) ? Buildings.other(rng, theme.styles, [last.style]) : rng.pick(theme.styles);
    const style = HOUSE_STYLES[styleName]!;
    const most = Math.floor(room / 24) * 24;
    const want = length || Math.min(most, rng.pick([72, 72, 96, 96, 120, 144]));
    if (want < 48) return null;
    const b = this.blank('building', x, want, rng.int(0, 255));
    b.style = styleName;
    last.style = styleName;
    b.wall = style.wall;
    b.side = style.side;
    const [low, high] = theme.floors ?? style.floors;
    b.floors = rng.int(low, high);
    let left = want;
    if (rng.chance(0.72)) {
      const shops = theme.shops.filter((n) => atlas.has(n) && SHOPFRONTS[n]!.w <= left && (!quiet || quiet(n)));
      if (shops.length) {
        const name = Buildings.other(rng, shops, last.shops);
        last.shops.push(name);
        if (last.shops.length > 5) last.shops.shift();
        last.signs[name] = x;
        const w = SHOPFRONTS[name]!.w;
        b.pieces.push({ s: atlas.get(name), w });
        left -= w;
      }
    }
    if (left === want) {
      // Nobody can live in a house without a door.
      const door = style.bases[0]!;
      if (atlas.has(door.name) && door.w <= left) {
        b.pieces.push({ s: atlas.get(door.name), w: door.w });
        left -= door.w;
      }
    }
    let guard = 0;
    while (left >= 24 && guard++ < 8) {
      const fits = style.bases.filter((p) => p.w <= left && atlas.has(p.name));
      if (!fits.length) break;
      const p = rng.pick(fits);
      const piece = { s: atlas.get(p.name), w: p.w };
      if (rng.chance(0.5)) b.pieces.push(piece);
      else b.pieces.unshift(piece);
      left -= p.w;
    }
    for (const n of style.bays) if (atlas.has(n)) b.bays.push(atlas.get(n));
    if (!b.bays.length) b.floors = 0;
    if (atlas.has(style.top)) {
      b.top = atlas.get(style.top);
      b.topH = b.top.h;
    }
    const count = rng.weighted([0, 1, 2], (n) => [0.35, 0.5, 0.15][n]!);
    let at = 8;
    for (let i = 0; i < count; i++) {
      const names = theme.roofs.filter((n) => atlas.has(n) && atlas.get(n).w <= want - at - 4);
      if (!names.length) break;
      const s = atlas.get(rng.pick(names));
      const rx = at + rng.int(0, Math.max(0, want - at - s.w - 4));
      b.roofs.push({ s, x: rx + s.ax });
      at = rx + s.w + 6;
    }
    // Nobody needs this number any more, but without it the rest of the street would be built differently.
    rng.next();
    return b;
  }

  drawNear(r: Renderer, air: Atmosphere, track: Track, time: number): void {
    const l = r.layers.street;
    const b = r.batch;
    const c0 = Math.floor((l.ix - 60) / NEAR_CELL);
    const c1 = Math.floor((l.ix + r.viewW + 60) / NEAR_CELL);
    const cx = r.viewW / 2;
    const cy = l.Y(0) - track.ground.y((l.ix + cx) / PPM) * PPM - 40;
    const fog = air.fog[3]!;
    for (let c = c0; c <= c1; c++) this.cell(c, track);
    Buildings.prune(this.near, c0, c1);

    // Side walls first; the fronts then cover what should not be seen.
    b.pen().fog(fog + 0.08);
    for (let c = c0; c <= c1; c++) {
      for (const it of this.near.get(c)!.items) {
        if (it.kind !== 'building') continue;
        const top = l.Y(it.base + (it.whole ? it.whole.eaves - 2 : 48 + it.floors * 36 + Math.max(4, it.topH - 6)));
        const bottom = l.Y(it.low) + 8;
        for (const edge of [it.x, it.x + it.w]) {
          const x = l.X(edge);
          const back = cx + (x - cx) * DEPTH;
          if (edge === it.x ? back >= x : back <= x) continue;
          const deep = (y: number): number => cy + (y - cy) * DEPTH;
          const [x0, x1] = [Math.round(x), Math.round(back)];
          b.ink(mix(it.side, C.navy, 0.18));
          b.quad(x0, top, x1, deep(top), x1, bottom, x0, bottom);
          if (Math.abs(x1 - x0) < 5) continue;
          // Its boards run away from us like everything else on it, under a dark edge of the roof.
          b.ink(mix(it.side, C.navy, 0.3));
          b.quad(x0, top, x1, deep(top), x1, deep(top + 4), x0, top + 4);
          for (let y = top + 12; y < bottom - 6; y += 8) b.quad(x0, y, x1, deep(y), x1, deep(y) + 1, x0, y + 1);
        }
      }
    }
    let last: NearBuilding | null = null;
    for (let c = c0; c <= c1; c++) {
      for (const it of this.near.get(c)!.items) {
        if (last?.sandy && it.base < last.base) this.slide(r, last, it, fog);
        else if (last && it.sandy && last.base < it.base) this.slide(r, it, last, fog);
        last = it;
      }
    }
    for (let c = c0; c <= c1; c++) for (const it of this.near.get(c)!.items) this.drawFront(r, it, fog, time);
  }

  /** Down a hill the plots of a beach lie one below the other like stairs. Their sand does not: it runs down behind the next one. */
  private slide(r: Renderer, from: NearBuilding, to: NearBuilding, fog: number): void {
    const right = to.x > from.x;
    const i = SLIDES.findIndex((h) => h >= from.base - to.base + 2);
    const s = this.atlas.get(`ob-slide-${right ? 'right' : 'left'}-${i < 0 ? SLIDES.length - 1 : i}`);
    r.batch.pen().fog(fog).outdoors().sprite(s, r.layers.street.X(right ? from.x + from.w : from.x - 1), r.layers.street.Y(from.base + SAND_EDGE));
  }

  /** What stands open on a slope stands on big stones. */
  private footing(b: QuadBatch, it: NearBuilding, x: number, y: number, deep: number): void {
    const s = this.atlas.get('footing');
    const ivy = it.ivy ? this.atlas.get('footing-ivy') : null;
    const shift = (it.seed * 18) % s.w;
    for (let u = -shift; u < it.w; u += s.w) {
      const from = Math.max(0, -u);
      const wide = Math.min(s.w, it.w - u) - from;
      // Below its lower edge the pattern starts again after the coping.
      for (let v = 0, top = 0; v < deep; top = 4) {
        const high = Math.min(s.h - top, deep - v);
        b.part(s, x + u + from, y + v, from, top, wide, high);
        v += high;
      }
      if (ivy) b.part(ivy, x + u + from, y - 1, from, 0, wide, Math.min(ivy.h, deep));
    }
  }

  private drawFront(r: Renderer, it: NearBuilding, fog: number, time: number): void {
    const l = r.layers.street;
    const b = r.batch;
    const x = l.X(it.x);
    if (x > r.viewW + 80 || x + it.w < -80) return;
    const y = l.Y(it.base);
    b.pen().fog(fog).seed(it.seed);
    if (it.low < it.base) {
      // Foundations step down the hill.
      const deep = it.base - it.low + 10;
      if (it.kind === 'lot' && this.atlas.has('footing')) this.footing(b, it, x, y, deep);
      else {
        b.ink(mix(it.wall, C.navy, 0.42));
        b.rect(x, y, it.w, deep);
        b.ink(mix(it.wall, C.navy, 0.56));
        for (let i = 7; i < deep; i += 7) b.rect(x, y + i, it.w, 1);
        b.ink(mix(it.wall, C.navy, 0.2));
        b.rect(x, y, it.w, 1);
        b.ink(0xffffff);
      }
    }
    if (it.whole) {
      b.sprite(it.whole.s, x + it.whole.s.ax, y);
      r.lights.sprite(it.whole.s, x + it.whole.s.ax, y);
      b.add(0).ink(C.navy, 0.28);
      b.rect(x + it.w - 1, y - it.whole.eaves + 1, 1, it.whole.eaves - 1);
      b.ink(0xffffff);
      return;
    }
    let px = x;
    if (it.kind === 'lot') b.outdoors();
    for (const p of it.pieces) {
      if (it.leafy && this.wind) sway(b, this.wind, p.s, px + p.s.ax, y, it.x, it.seed);
      else b.sprite(p.s, px + p.s.ax, y);
      r.lights.sprite(p.s, px + p.s.ax, y);
      px += p.w;
    }
    if (it.kind === 'lot') return;
    let fy = y - 48;
    const n = Math.floor(it.w / 24);
    for (let f = 0; f < it.floors; f++) {
      for (let i = 0; i < n; i++) {
        const h = hash2(it.seed * 31 + f * 7, i);
        const s = it.bays[(h & 7) < 4 ? 0 : (h >>> 4) % it.bays.length]!;
        b.seed(h >>> 8);
        b.sprite(s, x + i * 24 + s.ax, fy);
      }
      fy -= 36;
    }
    b.seed(it.seed).outdoors();
    if (it.top) for (let i = 0; i < n; i++) b.sprite(it.top, x + i * 24 + it.top.ax, fy);
    // Corners read as corners.
    b.add(0).ink(C.navy, 0.28);
    b.rect(x + it.w - 1, fy - it.topH + 2, 1, y - fy + it.topH - 2);
    b.ink(0xffffff).outdoors();
    const roofY = fy - it.topH;
    for (const p of it.roofs) {
      b.sprite(p.s, x + p.x, roofY + 1);
      r.lights.sprite(p.s, x + p.x, roofY + 1);
    }
    void time;
  }

  // ------------------------------------------------------------------ the blocks behind

  private makeStacks(cell: number, size: number, salt: number, names: readonly string[], styles: Readonly<Record<string, StackStyle>>, floors: readonly [number, number], gapChance: number, props: readonly string[], avoid: readonly string[]): Stack[] {
    const out: Stack[] = [];
    const rng = new Rng(hash2(this.seed + salt, cell));
    if (!names.length && !props.length) return out;
    let x = cell * size + rng.int(0, 14);
    const end = (cell + 1) * size;
    const seen: string[] = [];
    while (x < end - 30) {
      if (rng.chance(gapChance)) {
        x += rng.int(18, 54);
        continue;
      }
      if (props.length && (rng.chance(0.2) || !names.length)) {
        const name = rng.pick(props);
        if (this.atlas.has(name)) {
          const s = this.atlas.get(name);
          if (x + s.w > end) break;
          out.push({ x: x + s.ax, style: null as unknown as StackStyle, top: s, floor: s, floors: 0, seed: rng.int(0, 255), prop: s });
          x += s.w + rng.int(2, 26);
          continue;
        }
      }
      if (!names.length) {
        x += 40;
        continue;
      }
      const name = Buildings.other(rng, names, [...seen, ...avoid]);
      seen.push(name);
      if (seen.length > 3) seen.shift();
      const st = styles[name];
      if (!st || !this.atlas.has(st.top)) {
        x += 30;
        continue;
      }
      if (x + st.w > end + 8) break;
      out.push({
        x, style: st, top: this.atlas.get(st.top), floor: this.atlas.get(st.floor), floors: rng.int(floors[0], floors[1]),
        seed: rng.int(0, 255), prop: null,
      });
      x += st.w + (rng.chance(0.6) ? 0 : rng.int(3, 16));
    }
    return out;
  }

  /** What the last two towers of a stretch were called. */
  private static names(stacks: Stack[] | undefined, styles: Readonly<Record<string, StackStyle>>): string[] {
    if (!stacks) return [];
    const near = stacks.slice(-2).map((s) => s.style);
    return Object.keys(styles).filter((n) => near.includes(styles[n]!));
  }

  /** The rows where a lake and a river begin, if there are any: what stands behind them ends there. No house stands at the lake. */
  drawMid(r: Renderer, air: Atmosphere, track: Track, lake: number, water: number, shown: number): void {
    const l = r.layers.mid;
    const b = r.batch;
    const c0 = Math.floor((l.ix - 40) / MID_CELL);
    const c1 = Math.floor((l.ix + r.viewW + 40) / MID_CELL);
    Buildings.prune(this.mid, c0, c1);
    for (let c = c0; c <= c1; c++) {
      if (this.mid.has(c)) continue;
      // A block that is half river takes its houses from the half that is not.
      const stages = [0.5, 0.05, 0.95].map((u) => stageBehind(track, (c + u) * MID_CELL, PARALLAX.mid, 480));
      const stage = stages.find((s) => !WATERSIDE.has(s)) ?? stages[0]!;
      const d = view(stage);
      this.mid.set(c, this.makeStacks(c, MID_CELL, 11, d.mid, NEXT_BLOCK, d.midFloors, stage === PARK_STAGE ? 0.3 : 0.24, d.midProps, Buildings.names(this.mid.get(c - 1), NEXT_BLOCK)));
    }
    const lift = air.ground[2]!;
    b.pen().fog(clamp(air.fog[2]! + 0.05, 0, 1)).seed(23).outdoors();
    const foot = r.viewH + 4;
    this.drawStrip(r, 'mid', track, l.Y(lift), lake >= 0 ? Math.min(foot, lake) : water < 0 ? foot : Math.round(lerp(foot, Math.min(foot, water), shown)));
    for (let c = c0; c <= c1; c++) {
      for (const s of this.mid.get(c)!) {
        const w = s.prop ? s.prop.w : s.style.w;
        if ([0.15, 0.85].some((u) => WATERSIDE.has(stageBehind(track, s.x + w * u, PARALLAX.mid, 480)))) continue;
        if (behindGate(track, 'mid', s.x, s.x + w)) continue;
        this.drawStack(r, 'mid', s, lift, air.fog[2]!, water, shown);
      }
    }
    b.pen();
  }

  /**
   * Hills, woods or roofs along the foot of a layer, column by column: they rise where their place begins and sink where it ends.
   * `ground` is the row they stand on, `bottom` the first one that they do not reach.
   */
  private drawStrip(r: Renderer, layer: 'mid' | 'far', track: Track, ground: number, bottom: number): void {
    const l = r.layers[layer];
    const b = r.batch;
    const per = l.parallax * PPM;
    let known = -1;
    let s: Sprite | null = null;
    for (let x = Math.floor(l.ix / COLUMN) * COLUMN; x < l.ix + r.viewW + COLUMN; x += COLUMN) {
      const stage = stageBehind(track, x, l.parallax, 480);
      if (stage !== known) {
        const name = view((known = stage))[layer === 'mid' ? 'midStrip' : 'farStrip'];
        s = name && this.atlas.has(name) ? this.atlas.get(name) : null;
      }
      if (!s) continue;
      const at = x - 480 * 0.22;
      const leg = track.legAt(at / per);
      // Where a ride begins they have always been there.
      const from = leg.x0 <= 0 ? Infinity : at - leg.x0 * per;
      const to = Number.isFinite(leg.plan) ? leg.plan * per - at : Infinity;
      const top = ground - Math.round(s.h * smoothstep(-10, 150, Math.min(from, to)));
      const h = Math.min(s.h, bottom - top);
      if (h > 0) b.part(s, l.X(x), top, mod(x, s.w), 0, COLUMN, h);
    }
  }

  drawFar(r: Renderer, air: Atmosphere, track: Track): void {
    const l = r.layers.far;
    const b = r.batch;
    const c0 = Math.floor((l.ix - 40) / FAR_CELL);
    const c1 = Math.floor((l.ix + r.viewW + 40) / FAR_CELL);
    Buildings.prune(this.far, c0, c1);
    for (let c = c0; c <= c1; c++) {
      if (this.far.has(c)) continue;
      const stage = track.legAt(((c + 0.5) * FAR_CELL - 120) / (PARALLAX.far * PPM)).stage;
      const d = view(stage);
      this.far.set(c, this.makeStacks(c, FAR_CELL, 29, d.far, DISTANCE, d.farFloors, 0.2, [], Buildings.names(this.far.get(c - 1), DISTANCE)));
    }
    const lift = air.ground[1]!;
    for (let c = c0; c <= c1; c++) for (const s of this.far.get(c)!) {
      if (!behindGate(track, 'far', s.x, s.x + s.style.w)) this.drawStack(r, 'far', s, lift, air.fog[1]!);
    }

    // A low strip of rooftops or trees ties the blocks together.
    b.pen().fog(clamp(air.fog[1]! - 0.04, 0, 1)).outdoors();
    this.drawStrip(r, 'far', track, l.Y(lift), l.Y(lift));
    b.pen();
  }

  private drawStack(r: Renderer, name: 'mid' | 'far', s: Stack, lift: number, fog: number, water = -1, shown = 1): void {
    const l = r.layers[name];
    const b = r.batch;
    const x = l.X(s.x);
    if (x > r.viewW + 130 || x < -170) return;
    b.pen().fog(fog).seed(s.seed).outdoors();
    if (s.prop) {
      b.sprite(s.prop, x, l.Y(lift));
      return;
    }
    const roof = l.Y(lift + s.floors * s.style.floorH);
    if (roof - s.top.h > r.viewH + 4) return;
    b.part(s.top, x, roof - s.top.h, 0, 0, s.top.w, s.top.h);
    b.add(0);
    const bottom = water < 0 ? r.viewH + 4 : Math.round(lerp(r.viewH + 4, Math.min(r.viewH + 4, water - 2), shown));
    for (let y = roof, i = 0; y < bottom; y += s.style.floorH, i++) {
      b.seed(hash2(s.seed, i));
      b.part(s.floor, x, y, 0, 0, s.floor.w, water < 0 ? s.floor.h : Math.min(s.floor.h, bottom - y));
    }
  }

  // ------------------------------------------------------------------ skyline

  /** One horizon turns into the next around each border: the new hills come up while the old ones are still there, and only then do those go. */
  drawSkyline(r: Renderer, air: Atmosphere, track: Track, x: number): void {
    const { legs } = track;
    const FADE = 90;
    const turned = (k: number): number => {
      const leg = legs[k];
      if (!leg) return 0;
      // The little Golden Gate out there is gone before he rides on the real one.
      const end = leg.stage === GOLDEN_GATE ? leg.x0 : leg.x0 + FADE;
      return clamp(1 + (x - end) / (2 * FADE), 0, 1);
    };
    const here = legs.indexOf(track.legAt(x));
    const k = turned(here + 1) > 0 ? here + 1 : here;
    const t = turned(k);
    const to = view(legs[k]!.stage).sky;
    const from = legs[k - 1] ? view(legs[k - 1]!.stage).sky : to;
    if (from === to) this.strip(r, air, to, 1);
    else {
      this.strip(r, air, from, 1 - smoothstep(0.35, 1, t));
      this.strip(r, air, to, smoothstep(0, 0.65, t));
    }
  }

  private strip(r: Renderer, air: Atmosphere, name: string, alpha: number): void {
    if (alpha <= 0 || !this.atlas.has(name)) return;
    const l = r.layers.skyline;
    const s = this.atlas.get(name);
    const b = r.batch;
    const y = l.Y(air.ground[0]!);
    b.pen().fog(air.fog[0]!).alpha(alpha).seed(name.length * 7);
    for (let x = Math.floor(l.ix / s.w) * s.w; x < l.ix + r.viewW + 8; x += s.w) {
      b.part(s, l.X(x), y - s.h, 0, 0, s.w, s.h);
    }
    // Haze pools at the foot of the skyline.
    b.ink(0xffffff, alpha).fog(1);
    b.rect(0, y, r.viewW + 4, r.viewH);
    b.pen();
  }
}

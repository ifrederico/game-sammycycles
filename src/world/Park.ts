import type { Atlas } from '../art/Atlas.ts';
import { LEAVES } from '../art/bay/park/Brush.ts';
import { mix } from '../art/Bitmap.ts';
import { C } from '../art/Palette.ts';
import { PPM } from '../game/GameConfig.ts';
import type { Atmosphere } from '../rendering/Lighting.ts';
import { PARALLAX, type Layer, type Renderer } from '../rendering/Renderer.ts';
import { clamp, lerp, smoothstep } from '../utils/Math.ts';
import { Rng, hash2 } from '../utils/Random.ts';
import { DRUMS } from './bay/Park.ts';
import { PARK_STAGE } from './Stages.ts';
import type { Leg, Track } from './Track.ts';

/** Pixels of the middle layer per metre of road, and how far from the left edge something is when Sammy passes it. */
const PER_M = PPM * PARALLAX.mid;
const OFFSET = 150;
/** Half the length of the lake, and how far its far shore lies below the lawns. */
const HALF = 350;
const SHORE = 9;
const CELL = 120;
/** Grass that is watered all summer. */
const MEADOW = 0x9ac455;
/** Where the sun lies on it, and where it does not. */
const SUNLIT = 0xe9e67e;
const COOL = 0x2f6a52;
/** A ride that never leaves the park walks past everything again after this many metres. */
const LAP = 860;
/** Metres a great sight may move from where it is planned, and how far ahead of Sammy everything has to be decided. */
const ROAM = 46;
const AHEAD = 96;
/** The lawns pass more slowly than the road: this many metres nearer, and a sight stands over its valley in the middle of the picture. */
const NEAR = 5;

type Name = 'windmill' | 'kite' | 'bison' | 'taichi' | 'tea' | 'picnic' | 'museum' | 'drums' | 'stage' | 'skaters' | 'glasshouse';

/**
 * The park from the ocean to the city, by metres into it, with half the width of each sight in pixels. Each one moves to the
 * valley nearest to it, where the view is widest, and makes room for the lake.
 */
const SIGHTS: readonly (readonly [name: Name, at: number, half: number])[] = [
  ['windmill', 62, 122], ['kite', 122, 60], ['bison', 180, 180], ['taichi', 242, 50], ['tea', 304, 126], ['picnic', 368, 44], ['museum', 424, 104], ['drums', 484, 60],
  ['stage', 550, 126], ['skaters', 620, 56], ['glasshouse', 692, 164], ['kite', 780, 60],
];

/** People on the grass, as wide as this at most, make room for what people come from far away to see. */
const SMALL = 60;

/** Three lawns, one in front of the other. Sights stand on the second. */
const LAWNS = [
  { drop: 0, wave: 8, len: 0.0127, tone: 0 },
  { drop: 24, wave: 9, len: 0.0171, tone: 0.34 },
  { drop: 58, wave: 11, len: 0.0143, tone: 0.7 },
] as const;
/** How high the lawns lie where a sight needs level ground. */
const LEVEL = [2, -12, -62] as const;

/** The herd: which way each of them faces, where it stands, and when it lifts its head. */
const HERD = [[-96, 6, false, 0], [-28, 17, true, 3], [34, 4, false, 5], [98, 14, true, 8]] as const;

interface Lake {
  /** Where the road jumps over the water, in metres. */
  at: number;
  /** The middle of the lake in the middle layer. */
  c: number;
}

interface Sight {
  name: Name;
  half: number;
  /** Metres of road, and where that is in the middle layer. */
  x: number;
  wx: number;
}

interface Tree {
  x: number;
  name: string;
  down: number;
  flip: boolean;
}

/**
 * What lies behind the trees of Golden Gate Park: rolling lawns with the sights on them, mist that is not gone yet, and a
 * lake wherever the road jumps over the water, with an island, a waterfall and a Chinese pavilion.
 */
export class Park {
  private readonly atlas: Atlas;
  private readonly lakes: Lake[] = [];
  private readonly sights: Sight[] = [];
  /** Small and great sights up to here have found their place. */
  private readonly placed: [small: number, great: number] = [-Infinity, -Infinity];
  /** A great sight that the lake has driven away. It takes the place of the next small one. */
  private waiting: Pick<Sight, 'name' | 'half'> | null = null;
  private readonly groves = new Map<number, Tree[]>();
  private seed = 1;

  constructor(atlas: Atlas) {
    this.atlas = atlas;
  }

  reset(seed: number): void {
    this.seed = seed;
    this.lakes.length = 0;
    this.sights.length = 0;
    this.placed.fill(-Infinity);
    this.waiting = null;
    this.groves.clear();
  }

  /** The road is forgotten soon after Sammy has passed, the lake is seen for longer. */
  update(track: Track, x: number): void {
    for (const f of track.features) {
      if (f.kind !== 'gap' || f.data !== 2) continue;
      const at = (f.x0 + f.x1) / 2;
      if (this.lakes.some((k) => Math.abs(k.at - at) < 90)) continue;
      this.lakes.push({ at, c: Math.round(at * PER_M + OFFSET) });
      // The road over there is new. Whatever was planned on its shores and has not been seen makes way.
      for (let i = this.sights.length - 1; i >= 0; i--) {
        const s = this.sights[i]!;
        if (s.x < x + AHEAD || !this.wet(s.x, s.half)) continue;
        this.sights.splice(i, 1);
        if (s.half > SMALL) this.waiting = s;
      }
    }
    while (this.lakes.length && this.lakes[0]!.at < x - 260) this.lakes.shift();
    for (let i = this.sights.length - 1; i >= 0; i--) if (this.sights[i]!.x < x - 260) this.sights.splice(i, 1);
    for (const leg of track.legs) if (leg.stage === PARK_STAGE) this.settle(track, leg, x);
    DRUMS.x = this.sights.find((s) => s.name === 'drums' && s.x > x - 90)?.wx ?? NaN;
  }

  private wet(x: number, half: number): boolean {
    return this.lakes.some((k) => Math.abs(k.at - x) * PER_M < HALF + half * 0.7);
  }

  /** Finds a place for every sight that is about to come into view: early for the great ones, late for the small ones in between. */
  private settle(track: Track, leg: Leg, x: number): void {
    // The first neighborhood of a ride begins a little before the start.
    const from = Math.max(0, leg.x0);
    for (const great of [true, false]) {
      const roam = great ? ROAM : ROAM / 2;
      const ahead = great ? AHEAD * 2 : AHEAD;
      for (let k = Math.max(0, Math.floor((x - from) / LAP) - 1); from + k * LAP < x + ahead + roam; k++) {
        for (const [planned, at, size] of SIGHTS) {
          const want = from + k * LAP + at;
          if (size > SMALL !== great || want <= this.placed[great ? 1 : 0] || want < x - 60 || want > leg.x1 - 40) continue;
          if (want > x + ahead + roam || want + roam > track.ground.x1 - 24) break;
          this.placed[great ? 1 : 0] = want;
          const { name, half } = !great && this.waiting ? this.waiting : { name: planned, half: size };
          const q = this.valley(track, want, half > SMALL ? ROAM : roam, x + AHEAD - 40, half);
          if (Number.isNaN(q)) {
            if (half > SMALL) this.waiting = { name, half };
            continue;
          }
          if (name === this.waiting?.name) this.waiting = null;
          this.sights.push({ name, half, x: q - NEAR, wx: Math.round((q - NEAR) * PER_M + OFFSET) });
        }
        if (Number.isFinite(leg.plan)) break;
      }
    }
  }

  /** The bottom of the deepest dip around a point that has room for a sight, or NaN. */
  private valley(track: Track, want: number, roam: number, least: number, half: number): number {
    const { ground } = track;
    let best = NaN;
    let most = -Infinity;
    for (let q = Math.max(want - roam, least); q <= want + roam; q += 2) {
      if (q < ground.x0 + 24 || q > ground.x1 - 24 || ground.isGap(q) || this.wet(q - NEAR, half)) continue;
      if (this.sights.some((o) => Math.abs(o.x - q + NEAR) * PER_M < o.half + half + 24)) continue;
      const dip = (ground.y(q - 22) + ground.y(q + 22)) / 2 - ground.y(q) - Math.abs(q - want) * 0.05;
      if (dip > most) [best, most] = [q, dip];
    }
    return best;
  }

  /** How open the view is at a point of the road. Trees keep out of the way of the lake and the sights; from 1.14 on there are none at all. */
  openness(x: number): number {
    let open = 0;
    for (const k of this.lakes) open = Math.max(open, smoothstep(62, 38, Math.abs(x - k.at - 6)));
    for (const s of this.sights) open = Math.max(open, smoothstep(10, 2, Math.abs(x - s.x - NEAR) - s.half / PER_M));
    return open * 1.14;
  }

  /** Where water is in sight, the row of its far shore; otherwise -1. */
  waterRow(r: Renderer, air: Atmosphere): number {
    const l = r.layers.mid;
    const seen = this.lakes.some((k) => k.c + HALF > l.ix - 8 && k.c - HALF < l.ix + r.viewW + 8);
    return seen ? l.Y(Math.round(air.ground[2]!)) + SHORE : -1;
  }

  /** Column of the picture where the first lake begins, under the lawns of its near bank. No lake: Infinity. */
  bank(r: Renderer): number {
    const l = r.layers.mid;
    const k = this.lakes.find((q) => q.c + HALF > l.ix - 8);
    return k ? l.X(k.c - HALF + 6) : Infinity;
  }

  /** The stretch of the middle layer that is park, faded out at both gates. */
  private gate(leg: Leg, wx: number): number {
    const a = leg.x0 * PER_M + OFFSET;
    const z = leg.x1 * PER_M + OFFSET;
    // Who asked to stay here never gets to the far gate.
    return smoothstep(a - 40, a + 90, wx) * (Number.isFinite(leg.plan) ? 1 - smoothstep(z - 90, z + 40, wx) : 1);
  }

  /** 0 far from any water, 1 in the middle of the lake. */
  private inLake(wx: number): number {
    let u = 1;
    for (const k of this.lakes) u = Math.min(u, Math.abs(wx - k.c) / HALF);
    return 1 - u;
  }

  /** Height of a lawn above the ground line of the layer. */
  private lawn(i: number, wx: number): number {
    const g = LAWNS[i]!;
    const a = (this.seed % 97) + i * 2.1;
    const y = Math.sin(wx * g.len + a) * g.wave + Math.sin(wx * g.len * 2.3 + a * 1.7) * g.wave * 0.45 - g.drop;
    const lake = this.inLake(wx);
    let flat = y;
    for (const s of this.sights) flat = lerp(flat, LEVEL[i]!, smoothstep(s.half + 70, s.half, Math.abs(wx - s.wx)));
    // The first lawn is the far shore. The others end in the water.
    return i === 0 ? lerp(flat, 3 + Math.sin(wx * 0.031 + a) * 2.4, smoothstep(0, 0.2, lake)) : flat - 190 * smoothstep(0.01, 0.3 + i * 0.07, lake);
  }

  /** Row of the water's edge below the far shore: flat across the middle, closing in at both ends. */
  private edge(wx: number): number {
    const u = clamp(1 - this.inLake(wx), 0, 1);
    return SHORE + 130 * (1 - Math.sqrt(1 - Math.pow(u, 5))) + Math.sin(wx * 0.05) * 1.3;
  }

  private grove(cell: number): Tree[] {
    let g = this.groves.get(cell);
    if (g) return g;
    if (this.groves.size > 40) this.groves.clear();
    g = [];
    const rng = new Rng(hash2(this.seed ^ 0x51a7, cell));
    for (let i = 0; i < 3; i++) {
      if (!rng.chance([0.55, 0.6, 0.4][i]!)) continue;
      g.push({ x: cell * CELL + rng.int(0, CELL - 1), name: `pk-mid-${rng.int(0, 4)}`, down: i, flip: rng.chance(0.5) });
    }
    this.groves.set(cell, g);
    return g;
  }

  private put(r: Renderer, name: string, wx: number, row: number, flip = false): void {
    const l = r.layers.mid;
    const x = l.X(Math.round(wx));
    if (x < -260 || x > r.viewW + 260 || !this.atlas.has(name)) return;
    r.batch.sprite(this.atlas.get(name), x, Math.round(row), flip);
  }

  draw(r: Renderer, air: Atmosphere, track: Track, time: number): void {
    const l = r.layers.mid;
    const legs = track.legs.filter((g) => g.stage === PARK_STAGE && g.x0 * PER_M + OFFSET < l.ix + r.viewW + 60 && g.x1 * PER_M + OFFSET > l.ix - 60);
    if (!legs.length) return;
    for (const leg of legs) this.drawLeg(r, l, air, leg, time);
    r.batch.pen();
  }

  private drawLeg(r: Renderer, l: Layer, air: Atmosphere, leg: Leg, time: number): void {
    const b = r.batch;
    const zero = l.Y(Math.round(air.ground[2]!));
    const lo = Math.floor((l.ix - 8) / 4) * 4;
    const hi = l.ix + r.viewW + 8;
    const fog = air.fog[2]!;
    const sunk = (wx: number): number => 150 * (1 - this.gate(leg, wx));
    const top = (i: number, wx: number): number => zero - Math.round(this.lawn(i, wx) - sunk(wx));

    for (let i = 0; i < LAWNS.length; i++) {
      const { tone } = LAWNS[i]!;
      const haze = Math.max(0.1, fog * (1 - tone * 0.5));
      const body = mix(mix(MEADOW, LEAVES.oak[2], tone * 0.62), 0xe9eefb, 0.86 * air.snow);
      const crest = mix(body, mix(SUNLIT, 0xe9eefb, air.snow), 0.55);
      const shade = mix(body, COOL, 0.34 * (1 - air.snow * 0.6));
      if (i === 0) this.drawMuseum(r, air, top);
      // Trees stand behind the brow of their lawn, so their feet are in the grass.
      b.pen().fog(haze).outdoors();
      for (let c = Math.floor((lo - 60) / CELL); c <= Math.floor((hi + 60) / CELL); c++) {
        for (const t of this.grove(c)) {
          if (t.down !== i || this.gate(leg, t.x) < 0.01 || (i > 0 && this.inLake(t.x) > 0.005) || this.crowded(t.x, i)) continue;
          b.seed(t.x & 255);
          this.put(r, t.name, t.x, top(i, t.x) + 5, t.flip);
        }
      }
      b.pen().fog(haze);
      if (i > 0) b.above();
      // The bank of the lake is steep, and drawn in finer steps.
      const wide = (wx: number): number => (i > 0 && this.inLake((wx & ~3) + 4) > 0 ? 2 : 4);
      for (let wx = lo, w = 4; wx < hi; wx += w) {
        w = wide(wx);
        const y = top(i, wx + 2);
        if (y > r.viewH + 4) continue;
        const x = l.X(wx);
        const bottom = i === 0 && this.inLake(wx + 2) > 0 ? Math.max(y + 5, zero + Math.round(this.edge(wx + 2))) : r.viewH + 4;
        if (bottom <= y) continue;
        // Where the bank falls to the lake, the light runs down along its edge.
        const brow = clamp(top(i, wx + 2 - w) - y, 2, 9);
        b.ink(crest).rect(x, y, w, brow);
        b.ink(body).rect(x, y + brow, w, bottom - y - brow);
        // Lower down the slope the grass turns away from the sun.
        const low = y + 24 + Math.round(Math.sin(wx * 0.043 + i) * 4) + ((wx >> 2) & 1) * 2;
        if (bottom > low) b.ink(shade).rect(x, low, w, bottom - low);
        // Mown stripes and a darker foot give the grass a surface.
        if (i > 0) b.ink(mix(body, LEAVES.oak[2], 0.45), 0.5).rect(x, y + 12 + ((wx >> 2) & 1), w, 3);
        if (bottom < r.viewH) {
          b.ink(mix(body, C.navy, 0.4)).rect(x, bottom - 1, 4, 1);
          // The trees on the bank, upside down in the water.
          const deep = 7 + (hash2(wx >> 2, 7) % 9) + Math.round(Math.sin(time * 1.4 + wx * 0.11) * 1.5);
          b.ink(mix(C.park, C.navy, 0.45), 0.34).rect(x + Math.round(Math.sin(time + wx * 0.07)), bottom, 4, deep);
        }
      }
      if (i > 0) this.drawLight(r, l, leg, i, lo, hi, top);
      if (i === 0) {
        // What stands on the far shore stands in front of its grass.
        this.drawLakes(r, air, zero, time);
        this.drawMist(r, leg, (wx) => top(0, wx) + 6, time);
      }
      if (i === 1) this.drawSights(r, air, top, time);
    }
  }

  /** Long patches of sun on the grass, and the shadow that every tree throws away from it: down the slope, to the right. */
  private drawLight(r: Renderer, l: Layer, leg: Leg, i: number, lo: number, hi: number, top: (i: number, wx: number) => number): void {
    const b = r.batch;
    const pool = (wx: number, down: number, half: number, rgb: number, alpha: number): void => {
      b.ink(rgb, alpha);
      for (const [k, w] of [[0, 0.62], [1, 1], [2, 0.86], [3, 0.5]] as const) {
        const w2 = Math.round(half * w);
        // In short pieces, so that it follows the ground.
        for (let x = -w2; x < w2; x += 8) b.rect(l.X(wx + x + k * 3), top(i, wx + x) + down + k * 2, Math.min(8, w2 - x), 2);
      }
    };
    for (let c = Math.floor((lo - 90) / CELL); c <= Math.floor((hi + 90) / CELL); c++) {
      const h = hash2(this.seed ^ 0x2c1f, c * 4 + i);
      const wx = c * CELL + (h % CELL);
      if (this.inLake(wx) < 0.005 && this.gate(leg, wx) > 0.9) pool(wx, 5 + ((h >>> 9) % 6), 22 + ((h >>> 13) % 16), SUNLIT, 0.4);
      for (const t of this.grove(c)) {
        if (t.down !== i || this.gate(leg, t.x) < 0.9 || this.inLake(t.x) > 0.005 || this.crowded(t.x, i)) continue;
        pool(t.x + 12, 3, 24, COOL, 0.42);
      }
    }
    b.pen();
  }

  /** No tree in front of a sight, and none behind it that sticks out of a roof. */
  private crowded(wx: number, lawn: number): boolean {
    if (lawn === 0 && this.lakes.some((k) => Math.abs(wx - k.c + 226) < 84)) return true;
    return this.sights.some((q) => Math.abs(wx - q.wx) < q.half + (lawn ? 56 : 0) && (lawn > 0 || q.name === 'windmill' || q.name === 'tea' || q.name === 'museum'));
  }

  /** What is left of the morning mist lies where the wood begins, and moves inland. */
  private drawMist(r: Renderer, leg: Leg, row: (wx: number) => number, time: number): void {
    const l = r.layers.mid;
    const b = r.batch;
    const drift = time * 5;
    for (let k = Math.floor((l.ix - drift - 120) / 130); k <= Math.ceil((l.ix - drift + r.viewW + 120) / 130); k++) {
      const h = hash2(k, this.seed ^ 0x77);
      const wx = Math.round(k * 130 + (h % 50) + drift);
      const here = this.gate(leg, wx) * (0.14 + ((h >>> 8) % 5) * 0.04);
      if (here < 0.05) continue;
      b.pen().ink(0xeaf3e6, here).glow(1);
      this.put(r, `mist-${(h >>> 12) % 3}`, wx, row(wx) - ((h >>> 16) % 16), (h & 1) === 1);
    }
    b.pen();
  }

  /** The tower looks over the trees; its house is lost among them. */
  private drawMuseum(r: Renderer, air: Atmosphere, top: (i: number, wx: number) => number): void {
    for (const { name, wx } of this.sights) {
      if (name !== 'museum') continue;
      const row = top(0, wx) + 12;
      r.batch.pen().fog(air.fog[2]! * 0.6).seed(5).outdoors();
      this.put(r, 'pk-museum', wx, row);
      this.put(r, 'pk-mid-2', wx - 92, row + 2);
      this.put(r, 'pk-mid-0', wx - 26, row + 4);
      this.put(r, 'pk-mid-2', wx + 92, row + 4, true);
    }
  }

  private drawSights(r: Renderer, air: Atmosphere, top: (i: number, wx: number) => number, time: number): void {
    const b = r.batch;
    const frame = (stem: string, frames: number, fps: number): string => `${stem}-${Math.floor(time * fps) % frames}`;
    for (const { name, wx } of this.sights) {
      const row = top(1, wx);
      const put = (sprite: string, dx: number, dy: number, flip = false): void => this.put(r, sprite, wx + dx, row + dy, flip);
      b.pen().fog(air.fog[2]! * 0.45).seed(9).above().outdoors();
      switch (name) {
        case 'windmill':
          put('pk-windmill', -14, 5);
          put(frame('pk-sails', 6, 5), -14, -99);
          put('pk-tulips', 0, 45);
          break;
        case 'bison':
          for (const [dx, dy, flip, late] of HERD) {
            // Mostly they graze.
            const t = (time * 0.4 + late) % 9;
            put(`pk-bison-${t < 1.6 ? 2 : Math.floor(time * 2.4 + late) % 7 === 0 ? 1 : 0}`, dx, dy + 6, flip);
          }
          for (let i = -1; i < 2; i++) put('pk-rails', i * 120, 38);
          break;
        case 'tea':
          put('pk-pagoda', -66, 5);
          put('pk-mid-0', 104, 4, true);
          put('pk-maple', -6, 8);
          put('pk-lantern', -28, 20);
          put('pk-moonbridge', 48, 34);
          put('pk-lantern', 108, 22);
          put('pk-fern-1', -104, 18);
          break;
        case 'stage':
          put('pk-stage', 0, 5);
          for (const dx of [-94, -62, 62, 94]) put('pk-plane', dx, 24, dx > 0);
          put('pk-benches', 0, 30);
          for (const dx of [-112, -78, 78, 112]) put('pk-plane', dx, 42, dx < 0);
          break;
        case 'glasshouse':
          put('pk-palm', -146, 6);
          put('pk-palm', 146, 6, true);
          put('pk-glasshouse', 0, 5);
          put('pk-carpet', 0, 36);
          break;
        case 'taichi':
          put(frame('pk-taichi', 8, 1.4), 0, 14);
          break;
        case 'picnic':
          put('pk-picnic', 0, 14);
          break;
        case 'drums':
          put(frame('pk-drums', 4, 7), 0, 14);
          break;
        case 'skaters':
          put(frame('pk-skaters', 6, 6), 0, 14);
          break;
        case 'kite': {
          put('pk-kiter', 0, 14);
          const x = r.layers.mid.X(wx) + 58 + Math.round(Math.sin(time * 0.7) * 9);
          const y = row - 92 + Math.round(Math.sin(time * 1.1) * 5);
          if (x > -80 && x < r.viewW + 140) {
            b.pen().fog(0.2).ink(C.paper, 0.5).line(x - 50, row - 9, x, y + 6, 1);
            b.pen().fog(0.12).sprite(this.atlas.get('kite-0'), x, y);
          }
          break;
        }
        case 'museum':
      }
    }
    b.pen();
  }

  /** Everything that floats or stands at the water, from the far shore to the near one. */
  private drawLakes(r: Renderer, air: Atmosphere, zero: number, time: number): void {
    const b = r.batch;
    for (const { c } of this.lakes) {
      const row = zero + SHORE;
      const bob = (k: number): number => Math.round(Math.sin(time * 1.3 + k) * 0.8);
      const glide = (k: number, span: number, speed: number): [number, boolean] => {
        const t = time * speed + k;
        return [Math.sin(t) * span, Math.cos(t) < 0];
      };
      b.pen().fog(air.fog[2]! * 0.55).seed(3).above().outdoors();
      // First of all what the water shows of them: the arch of the bridge closes to a ring in it.
      this.mirror(r, 'park-bridge', c + 172, row + 22, time);
      this.mirror(r, 'pk-pavilion', c - 226, row + 18, time);
      // The island with its waterfall, and the stone bridge that leads over to it.
      this.put(r, 'pk-mid-1', c - 44, row - 34);
      this.put(r, 'pk-mid-0', c + 36, row - 38, true);
      this.put(r, 'park-bridge', c + 172, row + 22);
      this.put(r, 'pk-island', c, row + 24);
      this.put(r, `pk-fall-${Math.floor(time * 9) % 4}`, c, row + 24);
      this.put(r, 'pk-pavilion', c - 226, row + 18);
      this.put(r, 'reeds', c - 116, row + 28);
      this.put(r, 'reeds', c + 262, row + 32, true);
      // A dark line where stone meets water.
      this.ripple(r, c - 226, row + 18, 90, time);
      this.ripple(r, c, row + 24, 196, time);
      this.ripple(r, c + 172, row + 22, 150, time);
      this.put(r, `pk-heron-${time % 11 < 2.4 ? 1 : 0}`, c - 132, row + 38);
      this.ripple(r, c - 132, row + 38, 12, time);
      const [ax, af] = glide(1.3, 60, 0.07);
      this.put(r, `pk-pedalo-a-${Math.floor(time * 5) % 2}`, c + 50 + ax, row + 50 + bob(1), af);
      this.ripple(r, c + 50 + ax, row + 50, 42, time);
      const [bx, bf] = glide(4, 50, 0.06);
      this.put(r, `pk-pedalo-b-${Math.floor(time * 5 + 1) % 2}`, c - 196 + bx, row + 64 + bob(2), bf);
      this.ripple(r, c - 196 + bx, row + 64, 42, time);
      this.put(r, 'pk-turtles', c + 146, row + 66);
      // One duck and two behind it. Each turns where the first one has turned.
      for (let i = 0; i < 3; i++) {
        const [dx, df] = glide(2.2 - i * 0.8, 60, 0.07);
        this.put(r, `duck-${Math.floor(time * 2 + i * 2.7) % 8}`, c + 196 + dx, row + 46 + (i & 1) * 3, df);
      }
    }
  }

  /** Something on the bank upside down in the water, in lines that sway the more the closer they are to us. */
  private mirror(r: Renderer, name: string, wx: number, row: number, time: number): void {
    const s = this.atlas.get(name);
    const x = r.layers.mid.X(Math.round(wx)) - s.ax;
    if (x < -s.w || x > r.viewW) return;
    const b = r.batch;
    const lines = s.ay >> 1;
    for (let i = 0; i < lines; i++) {
      const sway = Math.round(Math.sin(time * 1.3 + i * 0.9) * (0.4 + i * 0.05) + Math.sin(time * 0.7 - i * 2.3) * 0.7);
      b.alpha(0.5 * (1 - (0.8 * i) / lines)).part(s, x + sway, Math.round(row) + 1 + i * 2, 0, s.ay - 2 - i * 2, s.w, 2);
    }
    b.alpha(1);
  }

  /** Broken lines under something that floats. */
  private ripple(r: Renderer, wx: number, row: number, w: number, time: number): void {
    const x = r.layers.mid.X(Math.round(wx));
    if (x < -90 || x > r.viewW + 90) return;
    const b = r.batch;
    b.pen().ink(C.paper, 0.3).rect(Math.round(x - w / 2 + Math.sin(time * 1.7) * 2), Math.round(row), w, 1);
    b.ink(0x10162c, 0.2);
    for (let i = 1; i < 4; i++) b.rect(Math.round(x - w / 2 + 2 * i + Math.sin(time * 2 + i) * 2), Math.round(row) + i * 2, Math.max(2, w - i * 5), 1);
    b.pen().fog(0.3).outdoors();
  }
}

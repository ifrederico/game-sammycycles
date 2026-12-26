import type { Atlas } from '../art/Atlas.ts';
import { CAPS } from '../art/bay/border/Gate.ts';
import { GATE, MOUTH } from '../art/bay/border/Seam.ts';
import { SAND } from '../art/bay/oceanbeach/Shore.ts';
import { mix } from '../art/Bitmap.ts';
import { C } from '../art/Palette.ts';
import { PPM } from '../game/GameConfig.ts';
import type { Renderer } from '../rendering/Renderer.ts';
import { mod, smoothstep } from '../utils/Math.ts';
import { hash2 } from '../utils/Random.ts';
import { CHINATOWN, HAIGHT, MISSION, OCEAN_BEACH, PARK_STAGE, RUSSIAN_HILL, STAGES, TWIN_PEAKS, WHARF } from './Stages.ts';
import type { Track } from './Track.ts';
import { drawGate } from './bay/Chinatown.ts';
import type { View } from './bay/View.ts';

/** Numbers of the surfaces in `terrain.frag.glsl`. */
export const SURFACE = { street: 0, bridge: 1, park: 2, hill: 2, cobble: 3, wet: 4 } as const;
/** Pixels to both sides of a border within which the two places still run into each other. */
const REACH = 420;
/** Width of the columns in which walls and banks follow the road. */
const COLUMN = 4;
/** Where the walls stand: behind the far pavement, their feet hidden by it. */
const FOOT = 21;

const code = (stage: number): number => SURFACE[STAGES[stage]!.surface] + 16 * stage;

/** How high something is at a pixel of the street, counted from the border. */
type Height = (at: number) => number;

/** Up over `rise` pixels from `a`, and down again over `fall` to `z`. */
const hump = (at: number, a: number, rise: number, z: number, fall: number): number => Math.min(smoothstep(a, a + rise, at), smoothstep(z, z - fall, at));

/** What stands at a border, behind the pavement. All of it is measured in pixels from the border. */
interface Scene {
  /** The stretch it needs for itself. No houses, lamps or people there. */
  from: number;
  to: number;
  draw: (e: Edge) => void;
}

/** The pen for it. */
class Edge {
  v!: View;
  /** Pixel of the street where the border is. */
  x = 0;
  /** How often the ride has been round. Every time other trees stand here. */
  lap = 0;

  /** A wall drawn from a pattern that goes on side by side, its coping `high` pixels over the road. */
  wall(name: string, a: number, z: number, high: Height): void {
    const { v } = this;
    const s = v.s(name);
    v.b.pen().fog(v.fog).outdoors();
    this.columns(a, z, (at, px, row) => {
      const h = Math.round(high(at));
      if (h > 0) v.b.part(s, px, row - h, mod(this.x + at, s.w), 0, COLUMN, Math.min(s.h, h + 4));
    });
  }

  /** Something thin that leans with the road, while its posts stay upright. It comes out of the ground at one end and goes into it at the other. */
  rail(name: string, a: number, z: number, sunk: Height): void {
    const { v } = this;
    const s = v.s(name);
    const step = 8;
    v.b.pen().fog(v.fog).outdoors();
    const at0 = Math.ceil((this.x + a) / step) * step;
    for (let x = at0; x < this.x + z; x += step) {
      const px = v.X(x);
      if (px < -step || px > v.width + step || v.track.ground.isGap(x / PPM) || v.track.ground.isGap((x + step) / PPM)) continue;
      const l = v.road(x, FOOT) + 4 + Math.round(sunk(x - this.x));
      const r = v.road(x + step, FOOT) + 4 + Math.round(sunk(x + step - this.x));
      const u = s.u + mod(x, s.w);
      v.b.patch(px, l - s.h, px + step, r - s.h, px + step, r, px, l, u, s.v, u + step, s.v + s.h);
    }
  }

  /** Grass or sand, heaped up behind the pavement. `crest` is the light on its back. */
  bank(a: number, z: number, body: number, crest: number, high: Height): void {
    const { v } = this;
    v.b.pen().fog(v.fog).outdoors();
    this.columns(a, z, (at, px, row) => {
      const tuft = (((this.x + at) >> 2) * 7) % 5 === 0 ? 1 : 0;
      const h = Math.round(high(at));
      if (h < 1) return;
      v.b.ink(body).rect(px, row - h, COLUMN, h + 4);
      // Blades and shadows in it, so that it is a slope and not a sheet of paper.
      const grain = hash2((this.x + at) >> 2, 0x9a5);
      if (h > 8 && grain % 3 < 2) v.b.ink(grain & 64 ? mix(body, crest, 0.45) : mix(body, C.navy, 0.16)).rect(px, row - h + 5 + ((grain >>> 8) % (h - 5)), 2 + ((grain >>> 16) & 3), 1);
      v.b.ink(crest).rect(px, row - h - tuft, COLUMN, 2 + tuft);
    });
    v.b.pen();
  }

  stand(name: string, at: number, lift = FOOT, flip = false, haze = 0): void {
    const { v } = this;
    v.b.pen().fog(v.fog + haze).outdoors();
    v.stand(name, this.x + at, lift, flip);
  }

  /** One of several, another one with every lap. */
  one(names: readonly string[], nth: number): string {
    return names[(nth + this.lap) % names.length]!;
  }

  /** Something wide with a level foot, on a base of its own. Gives back the row of its foot. */
  seat(name: string, at: number, base: number, edge: number, joint: number, ivy = false): number {
    const { v } = this;
    const s = v.s(name);
    const from = this.x + at - s.ax;
    if (v.X(from) > v.width + 8 || v.X(from + s.w) < -8) return NaN;
    let top = Infinity;
    for (let i = 0; i <= 8; i++) top = Math.min(top, v.road(from + (s.w * i) / 8, FOOT + 2));
    v.b.pen().fog(v.fog).outdoors();
    for (let i = 0; i < s.w; i += COLUMN) {
      const low = v.road(from + i + COLUMN / 2, FOOT - 3);
      const w = Math.min(COLUMN, s.w - i);
      if (low > top) v.b.ink(base).rect(v.X(from + i), top, w, low - top);
      v.b.ink(joint);
      for (let y = top + 6; y < low; y += 6) v.b.rect(v.X(from + i), y, w, 1);
    }
    v.b.ink(edge).rect(v.X(from), top, s.w, 1);
    if (ivy) {
      const green = v.s('footing-ivy');
      for (let i = 0; i < s.w; i += COLUMN) {
        const deep = Math.min(green.h, v.road(from + i + COLUMN / 2, FOOT - 3) - top + 1);
        if (deep > 2) v.b.ink(0xffffff).part(green, v.X(from + i), top - 1, i % green.w, 0, Math.min(COLUMN, s.w - i), deep);
      }
    }
    v.b.ink(0xffffff).sprite(s, v.X(this.x + at), top);
    v.r.lights.sprite(s, v.X(this.x + at), top);
    return top;
  }

  private columns(a: number, z: number, fn: (at: number, px: number, row: number) => void): void {
    const { v } = this;
    // Columns lie on whole steps of the street, not of the border: so none of them reaches over the edge of its pattern.
    const from = Math.ceil(Math.max(this.x + a, v.left - 8) / COLUMN) * COLUMN - this.x;
    for (let at = from; at < Math.min(z, v.left + v.width + 8 - this.x); at += COLUMN) {
      if (!v.track.ground.isGap((this.x + at) / PPM)) fn(at, v.X(this.x + at), v.road(this.x + at + COLUMN / 2, FOOT));
    }
  }
}

const GRASS = mix(C.park, C.mint, 0.22);
const GRASS_LIT = mix(C.park, C.mint, 0.7);

/** The dry grass of the peaks. */
const GOLD = 0xc39a52;
const GOLD_LIT = 0xeccb7c;

const CYPRESSES = ['pk-cypress-1', 'pk-cypress-0', 'pk-cypress-2'] as const;
const GUMS = ['pk-gum-0', 'pk-gum-1'] as const;

/** By the place that ends there. */
export const SCENES: Readonly<Record<number, Scene>> = {
  // The sea wall comes out of the sand and ends at the gate of the park. Behind it a wall of field stones sinks into the grass, under old cypresses.
  [OCEAN_BEACH]: {
    from: -236, to: 176,
    draw: (e) => {
      e.stand(e.one(CYPRESSES, 0), -86, 27, e.lap % 2 > 0, 0.05);
      e.stand(e.one(CYPRESSES, 1), 62, 27, e.lap % 2 > 0, 0.03);
      e.stand(e.one(CYPRESSES, 2), 138, 30, false, 0.06);
      e.wall('bd-seawall', -236, -60, () => 17);
      e.bank(-260, -84, SAND.damp, SAND.dry, (at) => 19 * hump(at, -260, 34, -132, 70) + 7 * hump(at, -150, 30, -84, 44) + Math.sin(at * 0.09));
      e.wall('bd-wall', 16, 196, () => 19);
      e.bank(28, 260, GRASS, GRASS_LIT, (at) => 24 * smoothstep(20, 170, at) * smoothstep(262, 176, at) + Math.sin(at * 0.07) * 1.5 * smoothstep(20, 60, at));
      const pillar = `bd-pillar-${e.lap % CAPS}`;
      e.stand(pillar, -54);
      e.stand(pillar, 12);
      e.stand('bd-ivy', e.lap % 2 ? -59 : 7);
    },
  },
  // The wall comes out of the grass again and ends at the last pillar, under a row of eucalyptus trees. Behind it the first painted house looks out.
  [PARK_STAGE]: {
    from: -214, to: 24,
    draw: (e) => {
      e.stand(e.one(GUMS, 0), -182, 28, false, 0.05);
      e.stand(e.one(GUMS, 1), -112, 27, e.lap % 3 > 0, 0.03);
      e.stand(e.one(GUMS, 0), -44, 28, e.lap % 2 === 0, 0.04);
      e.wall('bd-wall', -224, -4, () => 19);
      e.bank(-280, -70, GRASS, GRASS_LIT, (at) => 24 * smoothstep(-280, -210, at) * smoothstep(-72, -190, at) + Math.sin(at * 0.07) * 1.5 * smoothstep(-70, -110, at));
      e.stand(`bd-pillar-${e.lap % CAPS}`, 4);
      e.stand('bd-ivy', -1);
    },
  },
  // The last house has one floor and no neighbours. Behind it the dry grass begins, and with it the guard rail.
  [HAIGHT]: {
    from: -292, to: 210,
    draw: (e) => {
      e.stand(e.one(GUMS, 0), -128, 27, e.lap % 2 > 0, 0.05);
      e.bank(-176, 330, GOLD, GOLD_LIT, (at) => 11 * hump(at, -176, 60, -20, 90) + 25 * smoothstep(-70, 90, at) * smoothstep(330, 190, at) + 1.6 * Math.sin(at * 0.06) + Math.sin(at * 0.017 + 1) * 2 * smoothstep(-176, -100, at));
      e.seat('bd-cottage', -226, 0x9c7a76, 0xd8b8a0, 0x86666a);
      e.stand('tp-brush', -166, 22);
      e.rail('bd-guard', 24, 268, (at) => 15 - 15 * hump(at, 24, 40, 268, 30));
      e.stand('tp-brush', 262, 22);
    },
  },
  // Down from the hill: the guard rail goes into the ground, stairs of tiles climb up through the grass, and a painted wall leads into the city, under palms.
  [TWIN_PEAKS]: {
    from: -330, to: 214,
    draw: (e) => {
      e.stand(e.one(['palm-1', 'palm-0', 'palm-2'], 0), 66, 25, false, 0.05);
      e.stand(e.one(['palm-0', 'palm-2', 'palm-1'], 0), 142, 25, true, 0.05);
      e.bank(-370, 44, GOLD, GOLD_LIT, (at) => 25 * smoothstep(-370, -250, at) * smoothstep(-20, -170, at) + 40 * hump(at, -190, 100, 44, 54) + 1.6 * Math.sin(at * 0.06));
      e.stand('bd-stairs', -58, FOOT - 12);
      e.rail('bd-guard', -318, -100, (at) => 15 - 15 * hump(at, -318, 30, -100, 40));
      e.stand('tp-brush', -314, 22);
      e.wall('bd-mural', -20, 208, (at) => 41 - 13 * smoothstep(130, 208, at));
      e.stand('bd-pier', -20, FOOT - 6);
      e.stand('bd-pier', 206, FOOT - 20);
    },
  },
  // The gate of Chinatown. The first tracks of the cable cars come out of it.
  [MISSION]: {
    from: GATE - 136, to: GATE + 136,
    draw: (e) => drawGate(e.v, e.x + GATE),
  },
  // The piles of the wharf end at the foot of the first steep street. One sees the cable cars climb it.
  [WHARF]: {
    from: MOUTH - 190, to: MOUTH + 112,
    draw: (e) => {
      e.wall('bd-piles', MOUTH - 200, MOUTH - 74, () => 26);
      e.seat('rh-lot-view', MOUTH, 0x8b7f8c, 0xb3a7a8, 0x7a6e7e, true);
      e.stand('cable-sign', MOUTH + 88, 20);
    },
  },
};

/** The two neighborhoods with a cable under the road. */
const CABLED: ReadonlySet<number> = new Set([RUSSIAN_HILL, CHINATOWN]);
/** Pixels from a border to the wheel that the cable goes round: where the rails have come out of the side street, and well before a bridge. */
const CABLE_BEGINS = 24;
const CABLE_ENDS = -96;

/** Whether the cable runs under a pixel of the street. */
export const cabled = (track: Track, x: number): boolean => CABLED.has(track.legAt((x - CABLE_BEGINS) / PPM).stage) && CABLED.has(track.legAt((x - CABLE_ENDS) / PPM).stage);

/** Where one neighborhood ends and the next begins: how the ground changes, and what stands there. */
export class Border {
  private readonly atlas: Atlas;
  private readonly edge = new Edge();

  constructor(atlas: Atlas) {
    this.atlas = atlas;
  }

  /** Tells the shader of the street where the border is and which drawings lie on it. Places are much longer than any picture, so there is never more than one. */
  mark(r: Renderer, track: Track): void {
    const { ix } = r.layers.street;
    const { seam } = r;
    seam[3] = 0;
    for (let i = 1; i < track.legs.length; i++) {
      const x = Math.round(track.legs[i]!.x0 * PPM);
      const before = track.legs[i - 1]!.stage;
      if (x < ix - REACH || x > ix + r.viewW + REACH || !this.atlas.has(`seam-${before}`)) continue;
      seam[0] = x;
      seam[1] = code(before);
      seam[2] = code(track.legs[i]!.stage);
      seam[3] = 1;
      this.rect(seam, 4, `seam-${before}`);
      this.rect(seam, 8, 'seam-beds');
    }
  }

  private rect(out: Int32Array, at: number, name: string): void {
    const s = this.atlas.get(name);
    out[at] = s.u;
    out[at + 1] = s.v;
    out[at + 2] = s.w;
    out[at + 3] = s.ax;
  }

  /** Keeps the street free for what stands at the borders. Call it before anything is built there, right after the hook `plots`. */
  claim(v: View): void {
    this.each(v, (scene, x) => v.claim(x + scene.from, x + scene.to, true));
  }

  /** Behind the pavement, on the layer of the street. */
  draw(v: View): void {
    this.each(v, (scene, x, lap) => {
      if (x + scene.to < v.left - 160 || x + scene.from > v.left + v.width + 160) return;
      this.edge.v = v;
      this.edge.x = x;
      this.edge.lap = lap;
      scene.draw(this.edge);
    });
    v.b.pen();
  }

  private each(v: View, fn: (scene: Scene, x: number, lap: number) => void): void {
    const { legs } = v.track;
    for (let i = 1; i < legs.length; i++) {
      const scene = SCENES[legs[i - 1]!.stage];
      if (scene) fn(scene, Math.round(legs[i]!.x0 * PPM), legs[i - 1]!.cycle);
    }
  }
}

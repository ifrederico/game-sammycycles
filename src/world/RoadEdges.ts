import type { Atlas, Sprite } from '../art/Atlas.ts';
import { C } from '../art/Palette.ts';
import { EDGE_WIDE, KERB_ROWS, ROAD_BACK, ROAD_ROWS } from '../art/RoadArt.ts';
import { PPM } from '../game/GameConfig.ts';
import type { Layer, Renderer } from '../rendering/Renderer.ts';
import type { Feature, Track } from './Track.ts';

/** What says that the road breaks off, and that the way goes over it: a painted kerb, posts, and a board. */
export class RoadEdges {
  private readonly atlas: Atlas;

  constructor(atlas: Atlas) {
    this.atlas = atlas;
  }

  private s(name: string): Sprite | null {
    return this.atlas.has(name) ? this.atlas.get(name) : null;
  }

  /** The kerb on this side of every hole. No long shadow and no evening sun falls on it: its colour has to mean the same at every hour. */
  paint(r: Renderer, track: Track): void {
    const kerb = this.s('edge-kerb');
    if (!kerb) return;
    const l = r.layers.street;
    r.batch.pen().glow(0.8);
    for (const f of track.features) {
      const at = l.X(Math.round(f.x0 * PPM)) - EDGE_WIDE;
      if (f.kind === 'gap' && at > -EDGE_WIDE && at < r.viewW) this.lie(r, kerb, at);
    }
    r.batch.pen();
  }

  /** Lays a drawing into the road, as deep as the ground shader has it in every column. Nothing is painted over a hole. */
  private lie(r: Renderer, s: Sprite, x: number): void {
    const h = r.heightData;
    const b = r.batch;
    const end = Math.min(s.w, r.viewW + 4 - x);
    let from = -1;
    let row = 0;
    let rows = 0;
    for (let u = Math.max(0, -x); u <= end; u++) {
      const k = (x + u) * 4;
      const surf = u < end ? Math.floor(h[k + 1]! + 0.5) : 99;
      const edge = h[k + 3]!;
      const solid = surf < 10 && !(edge >= 0 && edge < 4);
      if (from >= 0 && (!solid || h[k] !== row)) {
        b.part(s, x + from, row - ROAD_BACK, from, 0, u - from, rows);
        from = -1;
      }
      if (solid && from < 0) {
        from = u;
        row = h[k]!;
        // A bridge and a park have no kerb to paint.
        rows = surf === 1 || surf === 2 ? ROAD_ROWS : ROAD_ROWS + KERB_ROWS;
      }
    }
  }

  /** Posts with reflectors that grow towards the hole on this side of it, up to a board that says over it, and shrink away from it on the other. */
  posts(r: Renderer, l: Layer, f: Feature, track: Track): void {
    const b = r.batch;
    for (const side of [-1, 1]) {
      const at = Math.round((side < 0 ? f.x0 : f.x1) * PPM) + side * 5;
      let px = 0;
      let py = 0;
      for (let i = 0; i < 3; i++) {
        const board = side < 0 && i === 0;
        const s = this.s(board ? 'edge-board' : `edge-post-${2 - i}`);
        const wx = at + side * i * 13;
        if (!s || track.ground.isGap(wx / PPM)) break;
        const x = l.X(wx);
        const y = l.Y(Math.round(track.ground.y(wx / PPM) * PPM) + 9);
        // White tape from one to the next. It hangs through a little.
        const top = y - (board ? 9 : s.ay - 2);
        if (i) {
          const mx = (px + x) >> 1;
          const my = Math.round((py + top) / 2) + 2;
          b.pen().glow(0.4).ink(C.paper);
          b.line(px, py, mx, my, 1);
          b.line(mx, my, x, top, 1);
        }
        px = x;
        py = top;
        b.pen().glow(0.45).sprite(s, x, y);
      }
    }
    b.pen();
  }
}

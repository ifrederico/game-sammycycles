import { describe, expect, it } from 'vitest';
import type { Sprite } from '../src/art/Atlas.ts';
import { buildArt } from '../src/art/index.ts';
import { EDGE_WIDE, ROAD_BACK } from '../src/art/RoadArt.ts';
import { PPM } from '../src/game/GameConfig.ts';
import type { Renderer } from '../src/rendering/Renderer.ts';
import { CourseArt } from '../src/world/CourseArt.ts';
import { RoadEdges } from '../src/world/RoadEdges.ts';
import type { Feature, Track } from '../src/world/Track.ts';
import { course } from './helpers.ts';

const { atlas } = buildArt();
const edges = new RoadEdges(atlas);
const VIEW = 480;

/** Just enough of a renderer to paint the road and to put things up on it: it writes down what goes where. */
const easel = () => {
  const painted: { s: Sprite; x: number; y: number; w: number }[] = [];
  const stood: { s: Sprite; x: number; y: number }[] = [];
  const pen = new Proxy({}, {
    get: (_, what) => (...a: number[]) => {
      const [x, y] = [a[1]!, a[2]!];
      if (what === 'part') painted.push({ s: a[0] as unknown as Sprite, x, y, w: a[5]! });
      if (what === 'sprite') stood.push({ s: a[0] as unknown as Sprite, x, y });
      return pen;
    },
  });
  const street = { ix: 0, iy: 0, X: (x: number) => x - street.ix + 2, Y: (y: number) => street.iy - y };
  return { painted, stood, street, r: { viewW: VIEW, heightData: new Float32Array((VIEW + 4) * 4), layers: { street }, batch: pen } as unknown as Renderer };
};

/** Every hole of a lap around the city. */
const holes = (seed: number, see: (f: Feature, track: Track) => void): number => {
  const { track, gen } = course(seed);
  let n = 0;
  for (let x = 0; x < 9000; x += 40) {
    gen.update(x, true);
    for (const f of track.features) {
      if (f.kind !== 'gap' || f.x0 < x || f.x0 >= x + 40) continue;
      see(f, track);
      n++;
    }
  }
  return n;
};

describe('what marks the edge of a hole', () => {
  it('is paint that lies in the road, right up to the edge, and never over the hole', () => {
    const ground = new CourseArt(atlas);
    const { r, street, painted } = easel();
    let seen = 0;
    for (const seed of [3, 7, 11]) {
      seen += holes(seed, (f, track) => {
        // Coming into the picture on the right, passing by, and leaving it on the left.
        for (const lip of [VIEW + 20, VIEW - 30, 200, EDGE_WIDE, 15]) {
          street.ix = Math.round(f.x0 * PPM) - lip;
          street.iy = Math.round(track.ground.y(f.x0 - 1) * PPM) + 150;
          ground.writeHeights(r, track);
          painted.length = 0;
          edges.paint(r, track);
          const here = painted.filter((p) => Math.abs(p.x - lip) < EDGE_WIDE + 4);
          for (const p of painted) {
            expect(p.s).toBe(atlas.get('edge-kerb'));
            for (let x = p.x; x < p.x + p.w; x++) {
              expect(track.ground.isGap((street.ix + x - 2 + 0.5) / PPM)).toBe(false);
              expect(p.y + ROAD_BACK).toBe(r.heightData[x * 4]);
            }
          }
          const wide = here.reduce((w, p) => w + p.w, 0);
          if (lip >= EDGE_WIDE && lip < VIEW) expect(wide, `the hole at ${f.x0.toFixed(0)} m`).toBeGreaterThanOrEqual(EDGE_WIDE - 4);
          expect(wide).toBeLessThanOrEqual(EDGE_WIDE);
        }
      });
    }
    expect(seen).toBeGreaterThan(20);
  });

  it('is as wide in the picture as it is in the ride', () => {
    const ground = new CourseArt(atlas);
    const { r, street } = easel();
    let seen = 0;
    for (const seed of [3, 7]) {
      seen += holes(seed, (f, track) => {
        if (f.data !== 0) return;
        street.ix = Math.round(f.x0 * PPM) - 120;
        street.iy = Math.round(track.ground.y(f.x0 - 1) * PPM) + 150;
        ground.writeHeights(r, track);
        let wide = 0;
        for (let x = 0; x < VIEW; x++) if (Math.floor(r.heightData[x * 4 + 1]! + 0.5) === 10 && Math.abs(r.heightData[x * 4 + 2]! - (f.x1 - f.x0) * PPM) < 0.01) wide++;
        expect(Math.abs(wide - (f.x1 - f.x0) * PPM), `the hole at ${f.x0.toFixed(0)} m`).toBeLessThanOrEqual(1);
      });
    }
    expect(seen).toBeGreaterThan(8);
  });

  it('is a row of posts on both sides, and the last thing before it is the board that says over it', () => {
    const { r, street, stood } = easel();
    const seen = holes(3, (f, track) => {
      street.ix = Math.round(f.x0 * PPM) - 200;
      stood.length = 0;
      edges.posts(r, r.layers.street, f, track);
      const at = stood.map(({ s, x }) => ({ s, x: (street.ix + x - 2) / PPM }));
      for (const p of at) expect(track.ground.isGap(p.x), `a post in the hole at ${f.x0.toFixed(0)} m`).toBe(false);
      const before = at.filter((p) => p.x < f.x0).sort((a, b) => b.x - a.x);
      expect(before.length).toBeGreaterThan(0);
      expect(at.length).toBeGreaterThan(before.length);
      expect(before[0]!.s).toBe(atlas.get('edge-board'));
      expect(f.x0 - before[0]!.x).toBeLessThan(1);
    });
    expect(seen).toBeGreaterThan(6);
  });
});

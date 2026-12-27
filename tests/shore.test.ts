import { describe, expect, it } from 'vitest';
import { buildArt } from '../src/art/index.ts';
import { bluff } from '../src/art/bay/shore/beach.ts';
import { GATE_CLIFF, gateCliff, gateShore } from '../src/art/bay/shore/gate.ts';
import { heap, PILES, quayShore, trestle, wharfShore } from '../src/art/bay/shore/harbour.ts';
import type { Bitmap } from '../src/art/Bitmap.ts';
import { PPM } from '../src/game/GameConfig.ts';
import { PLACES } from '../src/world/bay/index.ts';
import { cableEnds, coastBetween, solid } from '../src/world/Shore.ts';
import { BAY_BRIDGE, CHINATOWN, GOLDEN_GATE, OCEAN_BEACH, PARK_STAGE, RUSSIAN_HILL, WHARF } from '../src/world/Stages.ts';
import type { View } from '../src/world/bay/View.ts';
import { course } from './helpers.ts';
import { Theatre } from './theatre.ts';

/** The longest straight line down the outline of a drawing: rows in which it ends at the very same column. */
const longest = (b: Bitmap, side: 1 | -1, from: number, to: number): number => {
  let run = 0;
  let most = 0;
  let last = -1;
  for (let y = from; y < to; y++) {
    let x = side > 0 ? b.w - 1 : 0;
    while (x >= 0 && x < b.w && !b.mat(x, y)) x -= side;
    run = x === last ? run + 1 : 1;
    last = x;
    most = Math.max(most, run);
  }
  return most;
};

describe('the shore at the Golden Gate', () => {
  it('has no straight cut: neither where the rock meets the water nor where it becomes earth', () => {
    const b = gateCliff();
    expect(b.w).toBe(GATE_CLIFF.w);
    for (const side of [1, -1] as const) expect(longest(b, side, 70, b.h)).toBeLessThanOrEqual(10);
  });

  it('slopes: the water begins further out the deeper one looks', () => {
    for (let d = 70; d < 270; d += 10) expect(gateShore(d + 100)).toBeGreaterThan(gateShore(d));
  });

  it('is no quay', () => {
    expect(coastBetween(RUSSIAN_HILL, GOLDEN_GATE)).toBe(true);
    expect(coastBetween(GOLDEN_GATE, BAY_BRIDGE)).toBe(false);
  });

  it('leaves the ground around it alone, and no house stands there', () => {
    const t = new Theatre(buildArt());
    t.begin({ mode: 'endless', stage: RUSSIAN_HILL, seed: 5, stay: false });
    const { track } = t.session;
    while (track.legs.length < 2) t.picture();
    const edge = track.legs[1]!.x0;
    expect(solid(track, edge - 5, edge - 4)).toBe(true);
    expect(solid(track, edge - 40, edge - 30)).toBe(false);
    let seen = 0;
    while (t.session.bike.cx < edge + 5) {
      t.picture();
      const l = t.r.layers.street;
      const h = t.r.heightData;
      for (let x = Math.max(0, Math.round(l.X(edge * PPM)) - 60); x < Math.min(t.r.viewW, l.X(edge * PPM) + 60); x++) {
        seen++;
        // Less than nothing is the cut stone of a quay.
        expect(h[x * 4 + 3]).toBeGreaterThanOrEqual(0);
      }
    }
    expect(seen).toBeGreaterThan(1000);
    // Sky, trees and the pylon have the last 24 metres to themselves.
    const open = t.world.buildings.openings((edge - 24) * PPM, edge * PPM, []);
    expect(open).toHaveLength(2);
    expect(open[1]! - open[0]!).toBeCloseTo(24 * PPM, 0);
  }, 600_000);

  it('meets the same hilltop in every ride, so that the drawing fits the road', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { track, gen } = course(seed, { startStage: RUSSIAN_HILL, intro: false });
      for (let x = 0; track.legs.length < 2 || x < track.legs[1]!.x0; x += 20) gen.update(x, true);
      const { ground } = track;
      const x = track.legs[1]!.x0;
      expect(Math.abs(ground.slope(x)), `course ${seed}`).toBeLessThan(0.02);
      // The deck lies over the turf from its first metre on.
      for (let q = 1; q < 8; q++) expect(ground.y(x + q) - ground.y(x), `course ${seed}, ${q} m`).toBeGreaterThan(-3.6);
    }
  });
});

describe('the three other shores', () => {
  const drawn = [['the beach', bluff(), OCEAN_BEACH], ['the quay', heap(1), BAY_BRIDGE], ['the wharf', heap(-1), WHARF]] as const;
  for (const [name, b] of drawn) {
    it(`${name}: no straight cut towards the water, none towards the earth`, () => {
      for (const side of [1, -1] as const) expect(longest(b, side, 70, b.h), `side ${side}`).toBeLessThanOrEqual(10);
    });
  }

  it('slope into the water', () => {
    for (const shore of [quayShore, wharfShore]) for (let d = 70; d < 270; d += 10) expect(shore(d + 100)).toBeGreaterThan(shore(d));
  });

  it('puts a pile under the cap of the trestle at each end, and the first of them in the water', () => {
    expect(trestle().w).toBeGreaterThan(200);
    const [m, foot] = PILES[0]!;
    expect(m).toBeGreaterThan(wharfShore(foot));
    for (let i = 1; i < PILES.length; i++) expect(PILES[i - 1]![0] - PILES[i]![0]).toBeLessThan(24);
  });

  it('makes the cable fast where the road ends, before and after the next place has been laid', () => {
    for (const [stage, next] of [[GOLDEN_GATE, OCEAN_BEACH], [BAY_BRIDGE, WHARF]] as const) {
      const { track, gen } = course(5, { startStage: stage, intro: false });
      for (let x = 0; track.legs.length < 2; x += 20) gen.update(x, true);
      expect(track.legs[1]!.stage).toBe(next);
      const ends = cableEnds(track, 0, 9);
      expect(ends.last).toBe(9);
      expect(Math.abs(ends.end! - track.legs[1]!.x0)).toBeLessThan(1);
      expect(cableEnds(track, 0, undefined)).toEqual({});
    }
  });

  it('meets a hilltop with a level tangent in every ride', () => {
    for (const stage of [GOLDEN_GATE, CHINATOWN, BAY_BRIDGE]) {
      for (let seed = 1; seed <= 6; seed++) {
        const { track, gen } = course(seed, { startStage: stage, intro: false });
        for (let x = 0; track.legs.length < 2 || x < track.legs[1]!.x0; x += 20) gen.update(x, true);
        expect(Math.abs(track.ground.slope(track.legs[1]!.x0)), `${stage}, course ${seed}`).toBeLessThan(0.02);
      }
    }
  });
});

describe('the lake behind the beach', () => {
  it('holds water, not the sand of the beach', () => {
    const t = new Theatre(buildArt());
    const scenery = PLACES[OCEAN_BEACH]!.scenery as { back: (v: View) => void };
    const { back } = scenery;
    let seen = 0;
    let worst = '';
    scenery.back = (v) => {
      const from = v.b.count;
      back(v);
      if (v.lake.x > v.width) return;
      seen++;
      const { pos } = v.b as unknown as { pos: Float32Array };
      // Quads count from the top left of the layer, which begins outside of the picture.
      for (let q = from * 8; q < v.b.count * 8; q += 8) {
        const x = Math.max(pos[q]!, pos[q + 2]!) - v.lake.x;
        const y = Math.max(pos[q + 1]!, pos[q + 5]!) - v.lake.y;
        if (x > 1.5 && y > 1.5) worst ||= `${Math.round(x)} px into the lake and ${Math.round(y)} px down at ${t.session.bike.cx.toFixed(0)} m`;
      }
    };
    try {
      for (const seed of [2, 7, 11, 19]) {
        t.begin({ mode: 'endless', stage: OCEAN_BEACH, seed, stay: false });
        let gate = Infinity;
        while (t.session.bike.cx < gate + 150) {
          t.picture();
          gate = t.session.track.legs.find((l) => l.stage === PARK_STAGE)?.x0 ?? gate;
        }
      }
    } finally {
      scenery.back = back;
    }
    expect(worst).toBe('');
    expect(seen).toBeGreaterThan(200);
  }, 600_000);
});

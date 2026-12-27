import { describe, expect, it } from 'vitest';
import { AT, BEDS, BED_WIDE, LEFT, RIGHT, ROWS, SEAMS, UP, WIDE, beds } from '../src/art/bay/border/Seam.ts';
import type { Sprite } from '../src/art/Atlas.ts';
import type { Bitmap } from '../src/art/Bitmap.ts';
import { buildArt } from '../src/art/index.ts';
import { SCENES } from '../src/world/Border.ts';
import { STAGES } from '../src/world/Stages.ts';
import { PPM } from '../src/world/bay/View.ts';
import { Theatre } from './theatre.ts';

/** The longest straight upright edge between two places, or between a place and something painted, that anybody may see in the ground. */
const LONGEST = 10;
/** Rows of the cables: they end at a bracket, see `border.glsl`. */
const CABLES = 40;

/** Which place a pixel belongs to; 3 is a painted one. */
const kind = (b: Bitmap, x: number, y: number): number => Math.min(3, b.mat(x, y));

/** The longest upright edge, and where it is. */
const upright = (b: Bitmap, rows: number): { long: number; x: number; y: number } => {
  const worst = { long: 0, x: 0, y: 0 };
  for (let x = 1; x < b.w; x++) {
    let long = 0;
    for (let y = 0; y < rows; y++) {
      long = kind(b, x, y) !== kind(b, x - 1, y) ? long + 1 : 0;
      if (long > worst.long) Object.assign(worst, { long, x, y });
    }
  }
  return worst;
};

describe('the ground between two neighborhoods', () => {
  for (const [stage, draw] of Object.entries(SEAMS)) {
    const b = draw();
    const name = `${STAGES[Number(stage)]!.name} and what comes after it`;

    it(`has no upright edge: ${name}`, () => {
      const worst = upright(b, UP + CABLES);
      expect(worst.long, `column ${worst.x - AT}, row ${worst.y - UP}`).toBeLessThanOrEqual(LONGEST);
    });

    it(`is all one place at one end and all the other at the other end: ${name}`, () => {
      for (let y = 0; y < ROWS; y++) {
        expect(kind(b, 0, y)).toBe(LEFT);
        expect(kind(b, WIDE - 1, y)).toBe(RIGHT);
      }
    });

    it(`does not change everywhere at once: ${name}`, () => {
      const ends: number[] = [];
      for (let y = 0; y < UP + CABLES; y++) {
        let x = WIDE - 1;
        while (kind(b, x, y) === RIGHT) x--;
        ends.push(x);
      }
      expect(Math.max(...ends) - Math.min(...ends)).toBeGreaterThan(60);
    });
  }

  it('has beds of earth that reach into each other', () => {
    const b = beds();
    expect(upright(b, BEDS).long).toBeLessThanOrEqual(LONGEST);
    for (let y = 0; y < BEDS; y++) {
      expect(kind(b, 0, y)).toBe(LEFT);
      expect(kind(b, BED_WIDE - 1, y)).toBe(RIGHT);
    }
  });
});

describe('what stands at a border', () => {
  const t = new Theatre(buildArt());

  const PATTERNS: Readonly<Record<number, readonly string[]>> = { 2: ['bd-seawall'], 3: ['bd-wall'], 5: ['bd-mural'], 9: ['bd-piles'] };
  for (const [stage, names] of Object.entries(PATTERNS).map(([k, v]) => [Number(k), v] as const)) {
    it(`never shows a piece of another picture: after ${STAGES[stage]!.name}`, () => {
      const { batch } = t.r;
      const part = batch.part.bind(batch);
      let walls = 0;
      let over = 0;
      batch.part = (s: Sprite, x: number, y: number, sx: number, sy: number, w: number, h: number): void => {
        if (names.some((n) => s === t.art.atlas.get(n))) {
          walls++;
          if (sx < 0 || sy < 0 || sx + w > s.w || sy + h > s.h) over++;
        }
        part(s, x, y, sx, sy, w, h);
      };
      // Borders lie on any pixel of the street: four courses, so that no lucky one hides it.
      for (const seed of [2, 3, 5, 9]) {
        t.begin({ stage, seed, stay: false });
        const { legs } = t.session.track;
        const before = walls;
        for (let n = 0; n < 6000 && t.session.phase !== 'over' && !(legs.length > 1 && t.session.bike.cx > legs[1]!.x0 + 10); n++) t.picture();
        expect(walls, `course ${seed}`).toBeGreaterThan(before);
      }
      batch.part = part;
      expect(over).toBe(0);
    }, 600_000);
  }

  it('has no open place with a view from the neighborhood before it', () => {
    let borders = 0;
    // Metres at which such places are due come round again with every lap. The first course is one where the painted ladies of the Haight once stood in the grass of Twin Peaks.
    for (const [stage, seed] of [[5, 3], [0, 2], [0, 9]] as const) {
      t.begin({ stage, seed, stay: false });
      const { legs } = t.session.track;
      const seen = new Set<number>();
      for (let n = 0; n < 24_000 && t.session.phase !== 'over' && t.session.bike.cx < 8900; n++) {
        t.picture();
        const i = legs.findIndex((g) => g.x0 > 0 && Math.abs(g.x0 - t.session.bike.cx) < 6);
        if (i < 1 || !SCENES[legs[i - 1]!.stage] || seen.has(legs[i]!.x0)) continue;
        seen.add(legs[i]!.x0);
        borders++;
        const x = Math.round(legs[i]!.x0 * PPM);
        const { from, to } = SCENES[legs[i - 1]!.stage]!;
        expect(t.world.buildings.outlook(x + from + 8, x + to - 8, t.session.track), `course ${seed}, after ${STAGES[legs[i - 1]!.stage]!.name}`).toBe(false);
      }
    }
    expect(borders).toBeGreaterThan(14);
  }, 600_000);
});

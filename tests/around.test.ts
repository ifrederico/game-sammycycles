import { describe, expect, it } from 'vitest';
import type { Sprite } from '../src/art/Atlas.ts';
import { HOUSES, SHOPFRONTS, THEMES } from '../src/art/bay/index.ts';
import { buildArt } from '../src/art/index.ts';
import { PPM } from '../src/game/GameConfig.ts';
import { Buildings } from '../src/world/Buildings.ts';
import { CHINATOWN, HAIGHT, MISSION, OCEAN_BEACH, RUSSIAN_HILL, STAGES, WHARF } from '../src/world/Stages.ts';
import { rests, stance } from '../src/world/Vehicle.ts';
import { Theatre } from './theatre.ts';
import { Session } from '../src/game/Session.ts';

const art = buildArt();
const names = new Map<Sprite, string>(art.atlas.names().map((n) => [art.atlas.get(n), n]));

interface Seen { name: string; x: number; y: number; slope: number; alpha: number }

/** Everything the batch is asked to draw whose name is like this. */
const listen = (stage: Theatre, like: RegExp, heard: (s: Seen) => void): void => {
  const b = stage.r.batch as unknown as Record<'sprite' | 'spin', (s: Sprite, x: number, y: number, ...more: number[]) => void> & { a: number };
  for (const way of ['sprite', 'spin'] as const) {
    const draw = b[way].bind(b);
    b[way] = (s, x, y, ...more) => {
      const name = names.get(s) ?? '';
      if (like.test(name)) heard({ name, x, y, slope: way === 'spin' ? more[0]! : 0, alpha: b.a });
      draw(s, x, y, ...more);
    };
  }
};

describe('what is long on a hill', () => {
  const hill = (x: number): number => 60 * Math.cos(x / 60);

  it('stands on its two axles, and only where the road is straight enough', () => {
    for (const x of [-120, 0, 60, 94, 300]) {
      const { y, slope } = stance(hill, x, 24);
      for (const d of [-24, 24]) expect(Math.abs(y - Math.tan(slope) * d - hill(x + d))).toBeLessThan(1);
    }
    // Halfway down it does, on the top it does not.
    expect(rests(hill, 94, 24, 40, 3)).toBe(true);
    expect(rests(hill, 0, 24, 40, 3)).toBe(false);
  });

  it('never hangs in the air with one end, and no hilltop swallows it', () => {
    let seen = 0;
    for (const [stage, seed] of [[OCEAN_BEACH, 13], [WHARF, 20], [RUSSIAN_HILL, 3]] as const) {
      const theatre = new Theatre(art);
      theatre.begin({ stage, seed });
      const { ground } = theatre.session.track;
      const { street } = theatre.r.layers;
      listen(theatre, /^(tram-|cable-car)/, ({ name, x, y, slope }) => {
        const half = art.atlas.get(name).w / 2 - 4;
        const road = (px: number): number => street.Y(ground.y((px - street.X(0)) / PPM) * PPM);
        if (x < half || x > theatre.r.viewW - half) return;
        seen++;
        const off = [-1, -0.5, 0, 0.5, 1].map((k) => road(x + half * k) - (y - Math.tan(slope) * half * k));
        expect(Math.max(...off) - Math.min(...off), `${name} in stage ${stage}, ${theatre.time.toFixed(2)} s`).toBeLessThan(5);
      });
      for (let i = 0; i < 60 * 24; i++) theatre.picture();
    }
    expect(seen).toBeGreaterThan(100);
  }, 120000);
});

describe('people near a fall', () => {
  it('are never seen through, and nobody stays standing in his place', () => {
    let near = 0;
    let falls = 0;
    let leaps = 0;
    for (const [stage, seed] of [[RUSSIAN_HILL, 5], [RUSSIAN_HILL, 13], [WHARF, 5], [WHARF, 13]] as const) {
      const theatre = new Theatre(art);
      theatre.begin({ stage, seed });
      const street = theatre.world.props as unknown as { slots: Map<number, { walkers: { family: string; leap?: number }[] }>; stroll(w: object, time: number): { wx: number }; time: number };
      let alpha = 255;
      listen(theatre, /^(ped|walker)/, (s) => {
        near++;
        alpha = Math.min(alpha, s.alpha);
      });
      const { bike } = theatre.session;
      const jumping = new Set<object>();
      let closest = Infinity;
      let ahead = false;
      let last = 0;
      for (let i = 0; i < 60 * 24; i++) {
        // Every four seconds at the latest, and sooner where somebody stands about where he will come to lie.
        if (bike.mode !== 'crash' && (i - last >= 240 || (ahead && i - last > 150))) {
          bike.crash('impact');
          last = i;
        }
        const down = bike.mode === 'crash';
        theatre.picture();
        // He is about to get up: whoever was in his place has left it.
        if (down && bike.mode !== 'crash') {
          falls++;
          expect(closest, `stage ${stage}, course ${seed}, ${theatre.time.toFixed(1)} s`).toBeGreaterThan(36);
        }
        const people = [...street.slots.values()].flatMap((q) => q.walkers).filter((w) => w.family.startsWith('ped'));
        for (const w of people) {
          if (w.leap === undefined) jumping.delete(w);
          else if (!jumping.has(w)) {
            jumping.add(w);
            leaps++;
          }
        }
        const far = people.map((w) => street.stroll(w, street.time).wx - bike.cx * PPM);
        closest = Math.min(...far.map(Math.abs));
        ahead = far.some((d) => d > 4 * PPM && d < 12 * PPM);
      }
      expect(alpha).toBe(255);
    }
    expect(near).toBeGreaterThan(200);
    expect(falls).toBeGreaterThan(12);
    expect(leaps).toBeGreaterThan(3);
  }, 120000);
});

describe('a street that remembers', () => {
  interface Plot { x: number; name: string; style: string; pieces: string[] }
  const row = (stage: number, seed: number): Plot[] => {
    const s = new Session();
    s.start({ mode: 'endless', seed, stage, stay: true, intro: false, auto: false, best: 0 });
    const houses = new Buildings(art.atlas);
    houses.reset(seed);
    const out: Plot[] = [];
    const cells = houses as unknown as { cell(c: number, track: unknown): { items: { x: number; style: string; whole: { s: Sprite } | null; pieces: { s: Sprite }[] }[] } };
    for (let c = 0; c < 60; c++) {
      s.gen.update(c * 25, true);
      for (const it of cells.cell(c, s.track).items) out.push({ x: it.x, name: names.get((it.whole ?? it.pieces[0]!).s)!, style: it.style, pieces: it.pieces.map((p) => names.get(p.s)!) });
    }
    return out.sort((a, b) => a.x - b.x);
  };

  it('does not bring the same house in the same coat, or the same tree, back at once', () => {
    for (const stage of [OCEAN_BEACH, WHARF]) {
      const seldom = new Set(THEMES[STAGES[stage]!.id]!.seldom);
      expect(seldom.size).toBeGreaterThan(2);
      for (const seed of [13, 31]) {
        const street = row(stage, seed);
        expect(street.length).toBeGreaterThan(60);
        const last = new Map<string, number>();
        street.forEach(({ name }, i) => {
          const gap = i - (last.get(name) ?? -Infinity);
          if (seldom.has(name)) expect(gap, `${name} in stage ${stage}`).toBeGreaterThan(26);
          last.set(name, i);
        });
      }
    }
  });

  it('has so many shapes in the Haight, the Mission and Chinatown that the eye finds no pattern', () => {
    // A minute at 90 km/h, 15 seconds at 120 km/h, and more than the widest picture there is, in pixels.
    const [MINUTE, FORGOTTEN, PICTURE] = [18000, 6000, 1000];
    for (const stage of [HAIGHT, MISSION, CHINATOWN]) {
      expect(THEMES[STAGES[stage]!.id]!.turns).toBe(true);
      for (const seed of [13, 31, 77]) {
        const shapes = new Map<string, number[]>();
        const signs = new Map<string, number>();
        const street = row(stage, seed);
        for (const { x, name, style, pieces } of street) {
          const coat = /^(.+)-(\d+)$/.exec(name);
          const house = coat && HOUSES[coat[1]!];
          const shape = house ? coat[1]! : style || name;
          const at = shapes.get(shape) ?? [];
          expect(x - (at.at(-1) ?? -Infinity), `${shape} in stage ${stage}`).toBeGreaterThan(PICTURE);
          expect(at.filter((q) => x - q < MINUTE).length + 1, `${shape} in a minute of stage ${stage}`).toBeLessThanOrEqual(8);
          shapes.set(shape, [...at, x]);
          // Fifteen seconds until one reads the same word again.
          for (const sign of house ? [house.shops?.[+coat[2]!] ?? ''] : pieces.filter((p) => SHOPFRONTS[p])) {
            if (!sign) continue;
            expect(x - (signs.get(sign) ?? -Infinity), `${sign} in stage ${stage}`).toBeGreaterThan(FORGOTTEN);
            signs.set(sign, x);
          }
        }
        expect(shapes.size).toBeGreaterThan(38);
        // And nobody pays for it with holes in the street.
        expect(street.length).toBeGreaterThan(170);
      }
    }
  });

  it('has so many shapes on Russian Hill, at Ocean Beach and on the Wharf too, and keeps the view to the water open', () => {
    // As above: more than the widest picture, and 15 seconds at 120 km/h. A house in the same coat is as easy to know again as a word.
    const [PICTURE, FORGOTTEN] = [1000, 6000];
    for (const [stage, shapes, open] of [[RUSSIAN_HILL, 50, 0.1], [OCEAN_BEACH, 24, 0.6], [WHARF, 32, 0.3]] as const) {
      const theme = THEMES[STAGES[stage]!.id]!;
      expect(theme.turns).toBe(true);
      for (const seed of [13, 31, 77]) {
        const last = new Map<string, number>();
        const seen = new Set<string>();
        const street = row(stage, seed);
        let built = 0;
        for (const { x, name } of street) {
          const [, shape, coat] = /^(.+)-(\d+)$/.exec(name) ?? [];
          const house = theme.houses!.includes(shape!) && HOUSES[shape!];
          if (!house) continue;
          built += house.w;
          expect(x - (last.get(shape!) ?? -Infinity), `${shape} in stage ${stage}`).toBeGreaterThan(PICTURE);
          const sign = house.shops![Number(coat)]!;
          expect(x - (last.get(sign) ?? -Infinity), `${sign} in stage ${stage}`).toBeGreaterThan(FORGOTTEN);
          last.set(shape!, x).set(sign, x);
          seen.add(shape!);
        }
        expect(seen.size).toBeGreaterThanOrEqual(shapes);
        expect(1 - built / street.at(-1)!.x, `stage ${stage}`).toBeGreaterThan(open);
      }
    }
  });
});

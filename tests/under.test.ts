import { describe, expect, it } from 'vitest';
import { buildArt } from '../src/art/index.ts';
import { DENS } from '../src/art/under/Dens.ts';
import { STAGES } from '../src/world/Stages.ts';
import { CELLARS, DEEP, DEEPER, FIND, ROOM, Underground, finds } from '../src/world/Underground.ts';

const { atlas } = buildArt();
/** Plots that Sammy passes in a minute when he takes it easy (1500 m), and in the picture at one time. */
const MINUTE = 120;
const IN_SIGHT = 4;
const PLOTS = 900;

/** What lies on each plot of a long ride. */
const row = (stage: number, seed: number, kind: number): (string | null)[] => {
  const under = new Underground(atlas);
  under.reset(seed);
  const list = kind === ROOM ? CELLARS[stage]! : kind === DEEPER ? DEEP[stage]! : finds(stage);
  return Array.from({ length: PLOTS }, (_, k) => under.tenant(kind, list, stage, k));
};

describe('under the street', () => {
  const places = STAGES.map((_, i) => i).filter((i) => CELLARS[i]?.length);

  it('has a picture for everybody, and a home for every den', () => {
    for (const i of places) {
      for (const n of CELLARS[i]!) expect(atlas.has(`room-${n}-1`), n).toBe(true);
      for (const n of DEEP[i]!) expect(atlas.has(`room-${n}-1`) || atlas.has(`deep-${n}`), n).toBe(true);
      for (const n of finds(i)) expect(atlas.has(n), n).toBe(true);
      expect(new Set([...CELLARS[i]!, ...DEEP[i]!]).size, STAGES[i]!.name).toBe(CELLARS[i]!.length + DEEP[i]!.length);
    }
    for (const n of Object.keys(DENS)) expect(CELLARS.some((c) => c.includes(n)), n).toBe(true);
  });

  it('shows nothing a third time within a minute', () => {
    for (const stage of places) for (const seed of [3, 13, 31]) for (const kind of [ROOM, DEEPER, FIND]) {
      const last = new Map<string, number[]>();
      row(stage, seed, kind).forEach((name, k) => {
        if (!name) return;
        const seen = last.get(name) ?? [];
        if (seen.length > 1) expect(k - seen.at(-2)!, `${name} in ${STAGES[stage]!.name}, course ${seed}`).toBeGreaterThan(MINUTE + IN_SIGHT);
        last.set(name, [...seen, k]);
      });
      expect(last.size).toBeGreaterThan(3);
    }
  });

  it('never brings the rooms in the same order twice, and leaves earth between them', () => {
    for (const stage of places) {
      const plots = row(stage, 13, ROOM);
      const names = plots.filter((n) => n);
      const n = CELLARS[stage]!.length;
      const orders = new Set<string>();
      for (let i = 0; i + n <= names.length; i += n) orders.add(names.slice(i, i + n).join(' '));
      expect(orders.size, STAGES[stage]!.name).toBe(Math.floor(names.length / n));
      plots.forEach((name, k) => expect(name && plots[k + 1], `plot ${k}`).toBeFalsy());
      expect(names.length / PLOTS).toBeLessThan(0.25);
    }
  });
});

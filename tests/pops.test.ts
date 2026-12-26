import { describe, expect, it } from 'vitest';
import { buildArt } from '../src/art/index.ts';
import { Theatre, Watcher } from './theatre.ts';

const art = buildArt();
const t = new Theatre(art);
const w = new Watcher(art);

/** What the places draw themselves has a name that begins like this. `tools/pop-check.ts` looks at that as well. */
const SIGHTS = /^(rh|gg|ob|pk-(mid|glasshouse|tulips)|ha|tp-(fog|slope)|mi|ct|bb|fw|under|pipe|squirrel)/;

const pops = (setup: Parameters<Theatre['begin']>[0], from: number, to: number): string[] => {
  w.cut();
  w.surprises.length = 0;
  t.begin(setup);
  while (t.session.bike.cx < to) {
    t.picture();
    if (t.session.bike.cx > from) w.look(t);
  }
  return w.surprises.filter((s) => !SIGHTS.test(s.name)).map((s) => `${s.name} ${s.what} at ${s.at.toFixed(1)} m`);
};

describe('Nothing pops up, vanishes or jumps', () => {
  it('where one place turns into the next', () => {
    // A river with boats comes and goes, and the woods of the park rise behind the houses.
    expect(pops({ mode: 'endless', seed: 3, stay: false }, 700, 1000)).toEqual([]);
    expect(pops({ mode: 'endless', seed: 3, stage: 2, stay: false }, 700, 1000)).toEqual([]);
  });

  it('where a place that never ends comes round again', () => {
    expect(pops({ stage: 3 }, 560, 1000)).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { Session } from '../src/game/Session.ts';
import { MARKS, bestPlace, noMarks } from '../src/systems/Places.ts';
import { Progression } from '../src/systems/Progression.ts';
import { Storage } from '../src/systems/Storage.ts';
import { TOUR } from '../src/world/Stages.ts';
import { good } from './riders.ts';

const at = (stage: number, value: number): number[] => noMarks().map((_, i) => (i === stage ? value : 0));
const never = (): boolean => false;

describe('the best of each neighborhood', () => {
  it('has something of its own in every one of them', () => {
    expect(MARKS).toHaveLength(TOUR);
    expect(new Set(MARKS).size).toBe(4);
  });

  it('is told when it has been beaten or all but, and never of a place where he has not been before', () => {
    expect(bestPlace(at(0, 58), noMarks(), never)).toBeNull();
    expect(bestPlace(at(0, 58.4), at(0, 55.9), never)).toEqual({ stage: 0, words: 'BEST JUMP 58 M', by: '+3 M', beaten: true });
    expect(bestPlace(at(0, 56), at(0, 58), never)).toEqual({ stage: 0, words: 'BEST JUMP 58 M', by: '2 M SHORT', beaten: false });
    expect(bestPlace(at(1, 40), at(1, 36), never)).toMatchObject({ words: 'MOST IN A ROW 40', by: '+4' });
    // Far from it, or the same number again, is no news.
    expect(bestPlace(at(0, 40), at(0, 58), never)).toBeNull();
    expect(bestPlace(at(0, 58.9), at(0, 58.1), never)).toBeNull();
  });

  it('is one place at most, one that was beaten before one that was not, and none that the small print tells already', () => {
    const [now, before] = [noMarks(), noMarks()];
    Object.assign(now, { 0: 57, 3: 66, 9: 61 });
    Object.assign(before, { 0: 58, 3: 60, 9: 60 });
    expect(bestPlace(now, before, never)!.stage).toBe(3);
    expect(bestPlace(now, before, (_, value) => value === 66)!.stage).toBe(9);
    expect(bestPlace(now, before, () => true)).toBeNull();
  });

  it('is kept in the book, however often a ride is filed, and compared with the rides before it', () => {
    const p = new Progression(new Storage(null));
    const ride = (jump: number): string | undefined => {
      const s = new Session();
      s.start({ mode: 'endless', seed: 1, stage: 0, stay: false, intro: false, auto: false, best: 0 });
      s.marks[0] = jump;
      p.begin();
      p.finish(s);
      return p.finish(s).place?.by;
    };
    expect([ride(50), ride(53), ride(52), ride(20), ride(54)]).toEqual([undefined, '+3 M', '1 M SHORT', undefined, '+1 M']);
  });

  it('comes from what he does there, and starts anew with every ride', () => {
    const s = new Session();
    const setup = { mode: 'endless', seed: 101, stage: 0, stay: false, intro: false, auto: false, best: 0 } as const;
    s.start(setup);
    s.helmets = Infinity;
    for (const press = good(); s.stage < 3; s.step()) s.input.dive = press(s);
    expect(s.marks[0]).toBeGreaterThan(20);
    expect(s.marks[0]).toBeLessThanOrEqual(s.scoring.stats.longestJump);
    expect(s.marks[1]).toBeLessThanOrEqual(s.scoring.stats.bestStreak);
    expect(s.marks[2]).toBeGreaterThan(20);
    expect(s.marks.slice(4)).toEqual([0, 0, 0, 0, 0, 0]);
    s.start(setup);
    expect(s.marks).toEqual(noMarks());
  });
});

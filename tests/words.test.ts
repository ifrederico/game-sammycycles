import { describe, expect, it } from 'vitest';
import type { Ui } from '../src/ui/Ui.ts';
import { WordStack } from '../src/ui/WordStack.ts';
import { textWidth, BIG } from '../src/art/Font.ts';

/** Notes down what is printed, and where. */
const paper = (w: number, h: number, touch = true) => {
  const lines: { text: string; x0: number; x1: number; y0: number; y1: number }[] = [];
  const ui = {
    w, h, touch, portrait: w < h, still: true, inset: { l: 0, t: 0, r: 0, b: 0 },
    say: (text: string, x: number, y: number, _rgb: number, _align: number, scale: number) => {
      const wide = textWidth(BIG, text) * scale;
      lines.push({ text, x0: x - wide / 2, x1: x + wide / 2, y0: y, y1: y + 9 * scale });
    },
  } as unknown as Ui;
  const s = new WordStack();
  return {
    s,
    /** What is printed a frame later. */
    read: () => {
      lines.length = 0;
      s.draw(ui, 1 / 60);
      return [...lines];
    },
  };
};

const GLASSES = [[227, 407, true], [186, 330, true], [490, 226, true], [480, 270, false], [270, 270, false]] as const;

describe('words in the sky', () => {
  it.each(GLASSES)('come one at a time, and always in the same place: %i×%i', (w, h, touch) => {
    const { s, read } = paper(w, h, touch);
    const heights = new Set<number>();
    for (let f = 0; f < 900; f++) {
      if (f % 23 === 0) s.shout(`WORD ${f}!`, 1, f % 2 === 0, 1.2, 1 + (f % 4));
      const said = read();
      expect(said.length).toBeLessThanOrEqual(1);
      for (const l of said) {
        heights.add(l.y0);
        expect(l.x0).toBeGreaterThan(0);
        expect(l.x1).toBeLessThan(w);
        // On a phone held upright Sammy never comes higher than 40 % of the picture. In a wide one the word stays beside the column he flies in.
        if (w < h) expect(l.y1).toBeLessThan(h * 0.25);
        else if (w > 300) expect(l.x0).toBeGreaterThan(w * 0.3);
      }
    }
    expect(heights.size).toBe(1);
  });

  it('let the important news go first', () => {
    const { s, read } = paper(227, 407);
    s.shout('PERFECT!', 1, false, 0.95, 1);
    expect(read()[0]!.text).toBe('PERFECT!');
    // What weighs less is not said at all, and what weighs more does not wait.
    s.shout('NICE!', 1, false, 0.95, 0);
    expect(read()[0]!.text).toBe('PERFECT!');
    s.shout('GOLDEN BELL!', 1, true, 1.5, 4);
    expect(read()[0]!.text).toBe('GOLDEN BELL!');
  });

  it('wait while something else hangs there, but no longer than they would have lasted', () => {
    for (const [wait, there] of [[1, 1], [1.4, 0]] as const) {
      const { s, read } = paper(227, 407);
      s.shout('BACKFLIP!', 1, false, 1.2, 3);
      for (let t = 0; t < wait; t += 1 / 60) s.wait(1 / 60);
      expect(read().length, `after ${wait} s`).toBe(there);
    }
  });

  it('take two thirds of the width at most in large letters', () => {
    for (const [w, h, touch] of GLASSES) {
      for (const text of ['NICE!', 'ON A ROLL!', '3 HILLS IN ONE!', 'KING OF THE ROAD!']) {
        const { s, read } = paper(w, h, touch);
        s.shout(text, 1, true, 1, 2);
        const [l] = read();
        if (l!.y1 - l!.y0 > 9) expect((l!.x1 - l!.x0) / w, `${text} on ${w}×${h}`).toBeLessThan(0.67);
      }
    }
  });
});

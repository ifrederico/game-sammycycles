import { beforeAll, describe, expect, it, vi } from 'vitest';
import { BIG, TINY, textWidth, type Face } from '../src/art/Font.ts';
import { CREW } from '../src/rideout/Contract.ts';
import { HOSTED, HOSTS, evening } from '../src/rideout/Evening.ts';
import type { RideOut } from '../src/rideout/RideOut.ts';
import type { Why } from '../src/rideout/Story.ts';
import { GOALS, ITEMS, Progression, type Goal } from '../src/systems/Progression.ts';
import { Storage } from '../src/systems/Storage.ts';
import type { AtTheRiver as Board } from '../src/ui/AtTheRiver.ts';
import { nameAt, versus } from '../src/ui/RideOutHud.ts';
import type { Shell } from '../src/ui/Screen.ts';
import type { Ui } from '../src/ui/Ui.ts';

let AtTheRiver: typeof Board;
beforeAll(async () => {
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('document', { fullscreenEnabled: false });
  ({ AtTheRiver } = await import('../src/ui/AtTheRiver.ts'));
});

interface Word {
  text: string;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** An evening that is over, `by` metres behind whoever it was about, or ahead with nothing. */
const over = (n: number, place: number, by: number | null, why: Why | null = null): RideOut => {
  const e = evening(n, 3);
  return {
    phase: 'over', evening: e, host: e.host, place, made: by === null, short: by === null ? null : { who: e.host?.id ?? 'suit', by },
    tally: { knocked: 7, longestWheel: 42 }, story: { why: () => (by === null ? null : why) },
  } as unknown as RideOut;
};

/** What the board says about it in the first eight seconds, and where. On a phone 320 pixels wide by default, the narrowest there is. */
const board = (tour: RideOut, goals: readonly Goal[] = [], { w = 186, h = 330, mph = false } = {}): { spoken: string; pictures: Word[][]; wear: number } => {
  const store = new Storage(null);
  store.data.settings.mph = mph;
  let words: Word[] = [];
  let wear = Infinity;
  const print = (face: Face) => (text: string, x: number, y: number, _rgb = 0, align = 0, scale = 1): number => {
    const wide = textWidth(face, text) * scale;
    const x0 = x - (wide * align) / 2;
    words.push({ text, x0, x1: x0 + wide, y0: y, y1: y + face.height * scale });
    return wide;
  };
  const quiet = (): number => 0;
  const ui = {
    w, h, portrait: w < h, touch: true, still: true, mono: false, corner: 0, inset: { l: 0, t: 0, r: 0, b: 0 }, blink: () => true, hot: (id: string, x: number) => (id === 'wear' && (wear = x), false),
    type: print(BIG), fine: print(TINY), rect: quiet, plate: quiet, bullet: quiet, icon: quiet, stamp: quiet,
  } as unknown as Ui;
  const river = new AtTheRiver({ ui, store, tour, progress: new Progression(store), moor: () => {} } as unknown as Shell);
  river.show({ opens: tour.made, goals: [...goals] });
  const pictures = Array.from({ length: 5 }, () => {
    words = [];
    river.draw(ui, 1.8);
    return words;
  });
  return { spoken: river.spoken(), pictures, wear };
};
const said = (pictures: readonly Word[][]): string[] => [...new Set(pictures.flat().map((w) => w.text))];

const REASONS: readonly (Why | null)[] = [null, { what: 'bars', n: 1 }, { what: 'bars', n: 3 }, { what: 'fall' }, { what: 'back', n: 124 }, { what: 'blows' }];
const HERE = GOALS.filter((g) => g.only?.includes('rideout'));

describe('The words at the river', () => {
  it('say after a loss how far he was behind whom, and never what could be read as a win', () => {
    for (let n = 1; n < HOSTED + HOSTS.length; n++) for (const by of [0.4, 5.6, 160]) for (const why of REASONS) for (const mph of [false, true]) {
      const ride = over(n, n < HOSTED ? 9 : 3, by, why);
      const { spoken, pictures } = board(ride, HERE, { mph });
      const words = [...said(pictures), versus(ride), spoken.toUpperCase()];
      for (const w of words) {
        expect(w).not.toMatch(/\bBEAT\b/);
        expect(w).not.toMatch(/\bBY\b/);
      }
      expect(words.filter((w) => / BEHIND /.test(w) && !/BANNER/.test(w))).toContain(versus(ride));
    }
  });

  it('name the place that was needed, or the one whose evening it was', () => {
    expect(versus(over(1, 9, 16.2))).toBe('16 M BEHIND 5TH');
    expect(versus(over(6, 4, 0.7))).toBe('A WHEEL BEHIND 3RD');
    expect(versus(over(7, 3, 6.1))).toBe('6 M BEHIND NANA');
    // The setting for miles is about speed: ways stay metres, as on the hills.
    const miles = said(board(over(7, 3, 6.1, { what: 'back', n: 12 }), [], { mph: true }).pictures);
    expect(miles).toEqual(expect.arrayContaining(['42 M', '6 M BEHIND NANA', 'ALREADY 12 M BEHIND AT THE BANNER']));
    expect(miles.filter((w) => /\bYD\b/.test(w))).toEqual([]);
    expect(versus(over(7, 3, null))).toBe('AHEAD OF NANA');
    expect(said(board(over(1, 9, 16.2)).pictures)).toEqual(expect.arrayContaining(['16 M BEHIND 5TH', 'TOP 5 GO ON', '5TH']));
    expect(said(board(over(7, 3, 6.1)).pictures)).toEqual(expect.arrayContaining(['6 M BEHIND NANA', 'WHOEVER IS AHEAD GOES ON']));
  });

  it('say nothing twice, and nothing against each other', () => {
    const won = said(board(over(7, 3, null), HERE.filter((g) => g.id === 'host-nana')).pictures);
    expect(won).toEqual(expect.arrayContaining(['EVENING 8 IS OPEN!', 'AHEAD OF NANA', "NANA'S EVENING", 'NEW JACKET: CARDIGAN']));
    expect(won).not.toContain('BEAT NANA TO THE RIVER');
    expect(said(board(over(4, 2, null), HERE.filter((g) => g.id === 'crew')).pictures)).not.toContain('GOT TO EVENING 5');
    const clean = HERE.filter((g) => g.id === 'clean');
    expect(said(board(over(7, 3, 5, { what: 'blows' }), clean).pictures).join()).not.toContain('BLOW');
    expect(said(board(over(7, 3, 5, { what: 'blows' })).pictures).join()).toContain('BLOW');
  });

  it('have room for every name, every trophy and every gift beside the button, on the narrowest phone as well', () => {
    const progress = new Progression(new Storage(null));
    // Every gift there is, whatever it is for, and every trophy of this ride.
    const gifts = GOALS.filter((g) => progress.gifts(g).some((i) => i.slot !== 'mode' && i.slot !== 'weather'));
    const shown = new Set<string>();
    for (const [w, h] of [[186, 330], [209, 372], [227, 491], [407, 186]] as const) for (const goal of new Set([...HERE, ...gifts])) {
      const { pictures, wear } = board(over(11, 3, 0.4, { what: 'back', n: 124 }), [goal], { w, h });
      const button = pictures[0]!.find((p) => p.text === 'WEAR')!;
      expect(wear).toBeLessThan(button.x0);
      for (const words of pictures) for (const a of words) {
        shown.add(a.text);
        expect(a.x0, `${a.text} at ${w}`).toBeGreaterThanOrEqual(0);
        expect(a.x1, `${a.text} at ${w}`).toBeLessThanOrEqual(w);
        // The button begins 17 pixels before its word.
        if (a.text !== 'WEAR' && a.y0 < button.y1 + 7 && a.y1 > button.y0 - 7) expect(a.x1, `${a.text} at ${w}`).toBeLessThanOrEqual(button.x0 - 17);
        for (const b of words) if (a !== b && a.x0 <= b.x0 && Math.min(a.y1, b.y1) > Math.max(a.y0, b.y0)) expect(b.x0 - a.x1, `${a.text} and ${b.text} at ${w}`).toBeGreaterThanOrEqual(2);
      }
    }
    expect(shown).toContain('STRAWBERRY');
    expect(shown).toContain('NEW HAIR COLOR: STRAWBERRY');
    expect(ITEMS.some((i) => shown.has(i.name))).toBe(true);
    // The face reaches to 57 pixels from the edge of the plate, which is 6 from the edge of the picture.
    for (const n of [7, 8, 9, 10, 11, 12, 13]) for (const by of [0.4, 160]) for (const mph of [false, true]) {
      const line = versus(over(n, 3, by));
      expect(board(over(n, 3, by), [], { mph }).pictures[0]!.find((p) => p.text === line)!.x0, line).toBeGreaterThanOrEqual(6 + 58);
    }
  });
});

describe('A name on the street', () => {
  const him = { from: 90, to: 120, top: 200, bottom: 280 };
  it('stands over whoever has it, and never across Sammy', () => {
    for (const name of Object.values(CREW)) {
      const wide = textWidth(BIG, name);
      for (let x = 20; x < 200; x += 3) for (const y of [150, 191, 198, 230, 279, 300]) {
        const at = nameAt(x, y, wide, him);
        const across = at + wide / 2 > him.from && at - wide / 2 < him.to && y + BIG.height > him.top && y < him.bottom;
        expect(across, `${name} at ${x}, ${y}`).toBe(false);
        // It moves only if it has to, and to the side its owner is on.
        if (y < 190 || y > 280) expect(at).toBe(x);
        else if (at !== x) expect(Math.sign(at - 105)).toBe(x >= 105 ? 1 : -1);
      }
    }
  });
});

import type { Atlas } from '../../Atlas.ts';
import { Bitmap, mix } from '../../Bitmap.ts';
import { HONEY, INK, PAPER, ROSY, limb, pedestrian, tone, type Key, type Look, type Rows, type Tone, family } from '../../Figure.ts';
import { ramp } from '../../Palette.ts';

const cloth = (c: number): Tone => tone(ramp(c));
const make = (w: number, h: number, draw: (b: Bitmap) => void): Bitmap => {
  const b = new Bitmap(w, h);
  draw(b);
  return b;
};

// ---------------------------------------------------------------------------------------------- surfers

/** Wet hair, down to the collar or tied up. */
const SHORT: Rows = [
  '....LLHHHH...', '..LLHHHHHHH..', '.LHHHHHHHHHH.', '.HHHHHHHHHHHH', '.HHHHHHHHhhHh', '.HHHHhsSSSSh.', '.HHHHhSSSSSS.', '.HHHhsSSSSSSS', '..HHhsSSSSSSSl', '..hhhsSSSSSSS', '....sSSSSSS..', '....sSSSSSs..', '.....sSSSs...', '......kkk....',
];
const BUN: Rows = [
  '.LHHH........', 'LHHHHh.......', 'HHHHHLLHHHH..', '.hhLLHHHHHHHH', '..LHHHHHHHHHH', '..HHHHHHhhHHh', '..HHHhSSSSSSh', '..HHhsSSSSSSS', '..HHhsSSSSSSSl', '...hhsSSSSSSS', '....ssSSSSSS.', '....sSSSSSs..', '.....sSSSs...', '......kkk....',
];
/** Rubber from the neck to the ankles, with one bright panel. */
const SUIT: Rows = ['....KKKk...', '..LKKKKKk..', '.LKKPPPPKk.', '.LKKPPPPKk.', '.KKKKPPKKk.', '.KKKKKKKKk.', '..KKKKKKk..', '..KKKKKKk..', '..KKKKKKk..'];

interface Surfer {
  readonly board: number;
  readonly stripe: number;
  readonly panel: number;
  readonly hair: readonly [mid: number, shade: number, light: number];
  readonly head: Rows;
  readonly fair: boolean;
}

/** The board is longer than its owner: that is what they are told by. It is carried under the near arm. */
const surfer = (o: Surfer): Look => {
  const suit = cloth(0x36456a);
  const [low, mid, light] = cloth(o.board);
  const key: Key = { K: suit[1], k: suit[0], L: suit[2], P: o.panel, H: o.hair[0], h: o.hair[1], b: 0xe08a74 };
  return {
    skin: o.fair ? ROSY : HONEY, key, head: o.head, headAt: [0, 1], face: { eye: [7, 6], far: [11, 6], mouth: [9, 10] },
    torso: SUIT, sleeve: suit, arm: 1.8,
    legs: { thigh: suit, shoe: [0x9f6547, 0xd49a72, 0xe9b78f], width: [2.3, 1.9, 1.5] },
    near: (f) => (f.kind === 'cheer' ? undefined : [1.2, 6.4]),
    front: (b, s) => {
      if (s.f.kind === 'cheer') return;
      const t = new Bitmap(b.w, b.h);
      const y = s.hip - 2;
      const x = s.x + 6;
      for (let i = -23; i <= 23; i++) {
        const half = 3.4 * Math.sqrt(Math.max(0, 1 - Math.abs(i / 23.5) ** 3.2));
        const mid0 = y - (i > 14 ? (i - 14) * 0.22 : 0) + i * -0.05;
        for (let j = Math.round(mid0 - half); j <= Math.round(mid0 + half); j++) t.px(x + i, j, j <= mid0 - half + 1 ? light : j >= mid0 + half - 1 ? low : mid);
        if (half > 1.2) t.px(x + i, Math.round(mid0), o.stripe);
      }
      for (const j of [0, 1, 2, 3]) t.hline(x - 22 + j, y + 3 + j, 4 - j, mix(o.stripe, INK, 0.35));
      t.outline(INK);
      b.blit(t, 0, 0);
      // The hand and the arm lie on top of it.
      limb(b, s.x + 4.2, s.top + 3, s.near[0], s.near[1] - 1, 1.8, 1.4, suit, 0, INK);
      b.rect(s.near[0] - 1, s.near[1], 3, 3, o.fair ? ROSY.S : HONEY.S);
    },
  };
};

// ---------------------------------------------------------------------------------------------- kites

const kites: readonly ((b: Bitmap) => void)[] = [
  // A diamond in four colours.
  (b) => {
    for (const [p, c] of [[[[12, 1], [12, 12], [3, 12]], 0xf0704f], [[[12, 1], [22, 12], [12, 12]], 0xf3b93f], [[[3, 12], [12, 12], [12, 27]], 0x3f8f94], [[[12, 12], [22, 12], [12, 27]], 0x5a83b8]] as const) b.poly(p, c);
  },
  // A delta with a keel.
  (b) => {
    b.poly([[17, 2], [33, 17], [17, 13], [1, 17]], 0xe8647c).poly([[17, 2], [17, 13], [1, 17]], 0xf48a8a).poly([[17, 6], [22, 15], [17, 13], [12, 15]], 0xfff0cf);
  },
  // A fish that swims in the wind.
  (b) => {
    b.oval(13, 9, 12, 7, 0x3f9f9f).oval(12, 7, 10, 4, 0x6cc4bb).poly([[23, 9], [33, 2], [31, 9], [33, 16]], 0xf3b93f).rect(6, 6, 3, 3, PAPER).rect(6, 7, 2, 2, INK);
    for (const x of [12, 16, 20]) b.vline(x, 5, 9, 0x2f7f86);
  },
  // A box.
  (b) => {
    for (const y of [2, 14]) b.poly([[4, y + 3], [12, y], [20, y + 3], [12, y + 6]], 0x3b4a78).poly([[4, y + 3], [12, y + 6], [12, y + 12], [4, y + 9]], 0xfff0cf).poly([[12, y + 6], [20, y + 3], [20, y + 9], [12, y + 12]], 0xf0704f);
    for (const [x, y] of [[4, 4], [12, 7], [19, 4]] as const) b.vline(x, y, 18, 0x4b5a80);
  },
];

export const KITE_KINDS = kites.length;
export const TRAIN = 3;

// ---------------------------------------------------------------------------------------------- a dog

/** The proudest dog of the beach: the stick is longer than he is. */
const dog = (n: number): Bitmap => make(40, 30, (b) => {
  const up = [0, 1, 0, 0][n]!;
  const tail = [['....', 'cc..', '.cc.', '..cc'], ['.c..', '.cc.', '..cc', '..cc']][n % 2]!;
  b.art(3, 10 - (n % 2), tail, { c: 0xd89a56 });
  b.art(6, 5 - up, [
    '..............cccc......', '.............cccccc.....', '............dccccccc....', '............ddcckcccck..', '............ddcccccckk..', '............ddccwwww....', '.............dcww.......',
  ], { c: 0xe2a862, d: 0xa8693f, k: INK, w: 0xfbe6c2 });
  b.art(6, 12, [
    '..cccccccccccccc........', '.cccccccccccccwww.......', '.ccccccccccccwwww.......', '.dcccccccccccwww........', '.dccccccccccccc.........', '..dccdddddddccc.........',
    '..ccc.......ccc.........', '..cc.d......cc.d........', '..cc.d......cc.d........', '..cc.dd.....cc.dd.......', '..www.......www.........',
  ], { c: 0xe2a862, d: 0xa8693f, w: 0xfbe6c2 });
  b.rect(19, 12 - up, 6, 2, 0x3f8f94);
  // Driftwood, held in the middle.
  b.rect(13, 11 - up, 25, 2, 0x8f6b56).hline(13, 11 - up, 25, 0xb99a7c).rect(33, 9 - up, 2, 2, 0x8f6b56);
  b.outline(INK);
});

/** A gull so far away that it is a stroke and two wings. */
const GULLS: readonly Rows[] = [['w.....w', 'gww.wwg', '..www..', '...g...'], ['.......', '..www..', 'ww.w.ww', 'g..g..g']];

export const drawLife = (atlas: Atlas): void => {
  pedestrian(atlas, 'ped-ob-0', surfer({ board: 0xf3d9a0, stripe: 0xd9583f, panel: 0x3f9f9f, hair: [0xb98a4e, 0x8a6240, 0xe0b878], head: SHORT, fair: true }));
  pedestrian(atlas, 'ped-ob-1', surfer({ board: 0x7cc3c0, stripe: 0xfff3d9, panel: 0xe8847a, hair: [0x5b3c3f, 0x40303f, 0x86604f], head: BUN, fair: false }));
  family(atlas, 'ob-dog', { frames: 4, fps: 5 }, dog);
  GULLS.forEach((rows, n) => atlas.add(`ob-gull-${n}`, make(7, 4, (b) => b.art(0, 0, rows, { w: 0xf8f3e6, g: 0x8e9ab0 }))));
  kites.forEach((draw, k) => {
    const { bmp } = make(36, 32, draw).trimmed();
    atlas.add(`ob-kite-${k}`, bmp, bmp.w >> 1, bmp.h >> 1);
  });
  for (let k = 0; k < TRAIN; k++) {
    const c = [0xf0704f, 0xf3b93f, 0x3f8f94][k]!;
    atlas.add(`ob-train-${k}`, make(11, 13, (b) => b.poly([[5.5, 0], [11, 5], [5.5, 13], [0, 5]], c).poly([[5.5, 0], [5.5, 13], [0, 5]], mix(c, 0xfff0cf, 0.4))), 5, 6);
  }
};

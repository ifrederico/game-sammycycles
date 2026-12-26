import type { Atlas } from '../../Atlas.ts';
import { AMBER, FH, FW, HONEY, INK, SOLE, UMBER, family, limb, person, type Key, type Look, type Mood, type Rows, type Tone } from '../../Figure.ts';
import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { TINY, paintText } from '../../Font.ts';
import { C } from '../../Palette.ts';

/** Who is out on the pavement at this hour: music, dominoes, tamales, cut fruit, and a dog in the last sun. */

/** Lays a part over a figure, with a dark line only where the two overlap. */
const layer = (b: Bitmap, draw: (t: Bitmap) => void): void => {
  const t = new Bitmap(b.w, b.h);
  draw(t);
  const line = new Bitmap(b.w, b.h).blit(t, 0, 0).outline(INK);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    if (t.mat(x, y)) b.px(x, y, t.get(x, y), t.mat(x, y));
    else if (line.mat(x, y) && b.mat(x, y)) b.px(x, y, INK);
  }
};

const BRASS: Tone = [0xb9722f, 0xf6be38, 0xffe58a];
const SUIT: Tone = [0x2a2450, 0x453c80, 0x6a60ac];
const STRAW: Key = { Y: 0xf6d684, y: 0xc99a4c, L: 0xfff0b8, R: 0xe04a5c };

const SOMBRERO: Rows = [
  '.........LYYYY........',
  '........LYYYYYY.......',
  '........LYYYYYYy......',
  '.......LYYYYYYYYy.....',
  '.......RRRRRRRRRR.....',
  'LY.....RRRRRRRRRR...Yy',
  'LYYLLYYYYYYYYYYYYYYYYy',
  '.yYYYYYYYYYYYYYYYYYyy.',
  '...yyyyyyyyyyyyyyyy...',
  '......HHhSSSSSSS......',
  '......HhSSSSSSSS......',
  '......HhSSSSSSSSs.....',
  '......hsSSSSSSSS......',
  '.......sSSMMMMMM......',
  '........sSSSSSs.......',
  '.........ssss.........',
];

/** The three of them wear the same suit: silver down the trousers, a big bow at the neck. */
const charro = (hair: number, o: Partial<Look>): Look => ({
  skin: AMBER,
  key: { ...STRAW, H: hair, h: mix(hair, INK, 0.4), M: hair, J: SUIT[1], j: SUIT[0], i: SUIT[2], V: C.cream, B: 0xe04a5c, G: 0xffe08a },
  head: SOMBRERO,
  headAt: [-4, 2],
  face: { eye: [10, 10], far: [14, 10], mouth: [12, 14] },
  torso: ['...iiBVBj..', '..iiJBBBJj.', '.iiJJVVJJj.', '.iJGJVVJJj.', '.iJJJVJGJj.', '.JJGJVJJJj.', '.JJJJJJGjj.', '.JJJJJJJjj.', '.jGGGGGGjj.'],
  legs: { thigh: SUIT, shoe: [0x6d4c3b, 0x9a6a45, 0xb98a5c], sole: 0x2a2040 },
  sleeve: SUIT,
  feet: () => [-2.8, 3.4],
  ...o,
});

const trumpeter = (n: number): Bitmap => {
  const up = n === 1 || n === 2 ? 2 : 0;
  return person(charro(0x3a2433, {
    beat: () => ({ lean: up ? -1 : 0, head: [up ? -1 : 0, 0], mood: 'bliss' as Mood }),
    near: () => [9, 0.4 - up],
    far: () => [8.4, 0.2 - up],
    middle: (b, s) => layer(b, (t) => {
      const y = s.headY + 13;
      limb(t, s.headX + 16, y, s.headX + 28, y - up, 1.1, 1.1, BRASS);
      limb(t, s.headX + 19, y + 3, s.headX + 25, y + 3 - up, 1, 1, BRASS);
      t.poly([[s.headX + 27, y - 1 - up], [s.headX + 33, y - 5 - up], [s.headX + 33, y + 5 - up], [s.headX + 27, y + 1 - up]], BRASS[1]).vline(s.headX + 32, y - 4 - up, 9, BRASS[2]);
    }),
  }), { kind: 'act', n });
};

const violinist = (n: number): Bitmap => {
  const bow = [-3, 1, 4, 1][n]!;
  return person(charro(0x8a8494, {
    skin: UMBER,
    beat: () => ({ head: [n > 1 ? 1 : 0, 0], mood: (n > 1 ? 'joy' : 'calm') as Mood }),
    near: () => [7 + bow * 0.7, 2.4 + bow * 0.5],
    far: () => [10.6, -0.6],
    middle: (b, s) => layer(b, (t) => {
      const x = s.x + 8;
      const y = s.top + 2;
      t.oval(x + 1, y + 1.4, 3.2, 3, 0x8a3a2c).oval(x + 6, y - 0.6, 2.8, 2.6, 0x8a3a2c).oval(x + 0.7, y + 0.9, 2.6, 2.4, 0xd86a34).oval(x + 5.7, y - 1, 2.2, 2, 0xd86a34);
      limb(t, x + 8, y - 1.6, x + 14, y - 4, 0.9, 0.8, [0x3a2433, 0x56333a, 0x7a4a3c]);
    }),
    front: (b, s) => {
      b.line(s.near[0], s.near[1], s.near[0] + 11, s.near[1] - 12, 0xfff3d9);
    },
  }), { kind: 'act', n });
};

const guitarist = (n: number): Bitmap => {
  const strum = [0, 3, 5, 2][n]!;
  return person(charro(0x2c2440, {
    skin: HONEY,
    beat: () => ({ head: [0, n === 2 ? 1 : 0], mood: (n ? 'joy' : 'calm') as Mood }),
    near: () => [4.4, 3.4 + strum * 0.8],
    far: () => [11.6, 0.2],
    middle: (b, s) => layer(b, (t) => {
      const x = s.x + 3;
      const y = s.top + 9;
      t.oval(x, y, 7.4, 6.8, 0xa85a34).oval(x + 9, y - 3.4, 5.2, 5, 0xa85a34).oval(x - 0.6, y - 0.8, 6.6, 5.9, 0xffc77a).oval(x + 8.6, y - 4, 4.4, 4.3, 0xffc77a).oval(x + 0.2, y, 6, 5.4, 0xee9a44).oval(x + 9, y - 3.5, 4, 3.8, 0xee9a44);
      limb(t, x + 9, y - 4, x + 20, y - 9, 1.3, 1.1, [0x56333a, 0x7a4a3c, 0x7a4a3c]);
      t.oval(x + 6.6, y - 2.4, 2.6, 2.6, 0x3a2433);
    }),
  }), { kind: 'act', n });
};


/** Several drawings of FW x FH side by side, each with its middle at the given column. */
const group = (w: number, parts: readonly (readonly [Bitmap, number, boolean?])[]): Bitmap => {
  const b = new Bitmap(w, FH);
  for (const [p, x, flip] of parts) b.blit(p, x - FW / 2, 0, flip);
  return b;
};

const PANAMA: Rows = [
  '...LYYYYy....', '..LYYYYYYy...', '..LYYYYYYy...', '..RRRRRRRR...', 'LYYYYYYYYYYYy', '.yyyyyyyyyyy.', '.HHhSSSSSSS..', '.HhSSSSSSSS..', '.HhSSSSSSSSs.', '.hsSSSSSSSS..', '..sSSMMMMM...', '...sSSSSs....', '....sss......',
];
const player = (shirt: Tone, hair: number, move: number, dark: boolean): Bitmap => person({
  skin: dark ? UMBER : AMBER,
  key: { ...STRAW, R: dark ? 0x3264d2 : 0x2f8a5e, H: hair, h: mix(hair, INK, 0.4), M: hair, J: shirt[1], j: shirt[0], i: shirt[2], V: C.cream },
  head: PANAMA, headAt: [0, 1],
  face: { eye: [5, 7], far: [9, 7], mouth: [7, 11] },
  torso: ['...iiVVJj..', '..iiJJVJJj.', '.iiJJJJJJj.', '.iJJJJJJJj.', '.iJJJJJJJj.', '.JJJJJJJJj.', '.JJJJJJJjj.', '.jJJJJJjjj.'],
  legs: { thigh: [0x3a3458, 0x5a5480, 0x5a5480], shoe: [0x4a3340, 0x7a4a3c, 0x9a6a45] },
  sleeve: shirt, bare: true, leg: 10,
  beat: () => ({ head: [0, move > 1 ? 1 : 0], mood: move === 3 ? 'joy' : 'calm' }),
  near: () => [8 + (move === 2 ? 3 : 0), 4.6 - (move === 1 ? 3 : 0)],
  far: () => [8.6, 4],
}, { kind: 'act', n: move });

/** Two old friends, one table, and no hurry. */
const dominoes = (n: number): Bitmap => {
  const b = group(76, [[player([0x2c7a78, 0x3fb8a8, 0x8ae0cc], 0xd9d3d6, n, false), 14], [player([0xb0603c, 0xffa03c, 0xffd08a], 0x4a4460, (n + 2) % 4, true), 61, true]]);
  layer(b, (t) => {
    const y = SOLE - 15;
    t.rect(19, y, 38, 3, 0xe8c090).hline(19, y, 38, 0xfff0d0).hline(19, y + 2, 38, 0x9a6a45);
    t.rect(21, y + 3, 34, 6, 0xe04a5c).hline(21, y + 3, 34, 0x9c2b41);
    for (let x = 22; x < 54; x += 4) t.rect(x, y + 8, 2, 2, 0xfff0d8);
    t.rect(25, y + 9, 2, 7, 0x7a4a3c).rect(49, y + 9, 2, 7, 0x7a4a3c);
    for (const [x, w] of [[29, 4], [34, 4], [39, 2], [42, 4]] as const) t.rect(x, y - 2, w, 2, 0xfff8e6).rect(x + (w >> 1), y - 1, 1, 1, INK);
  });
  b.outline(INK);
  return b;
};

/** Tamales, kept hot under a cloth. */
const tamalera = (n: number): Bitmap => {
  const wave = n === 2 || n === 3;
  const pink: Tone = [0xb02a68, 0xf0508c, 0xff9ac0];
  const lady = person({
    skin: HONEY,
    key: { H: 0x3a2433, h: 0x2a1c30, L: 0x6a4450, K: 0xffc42e, k: 0xd08a2c, J: pink[1], j: pink[0], i: pink[2], V: C.cream, A: 0xfff3d9, a: 0xd8c0b4 },
    head: ['..HHHH.......', '..HLHHH......', '...HHKKKKK...', '..KKKKKKKKK..', '.KKKKKKKKKKk.', '.HHHhhSSSSS..', '.HLHhSSSSSS..', '.HHhSSSSSSS..', '.HHhSSSSSSSs.', '.hHsSSSSSSS..', '..hsSSSSSSS..', '...sSSSSSs...', '.....sss.....'],
    headAt: [0, 1],
    face: { eye: [5, 6], far: [9, 6], mouth: [7, 10] },
    torso: ['...iiAJAj..', '..iiJAAAJj.', '.iiJAAAAJj.', '.iJJAAAAJj.', '.iJJAAAAaj.', '.JJJAAAAaj.', '.JJAAAAAaj.', '.JJAAAAAaj.', '.jJAAAAAaj.'],
    hem: [['.JAAAAAAaj.', '.JAAAAAAaj.', 'JJAAAAAAajj', 'JJJAAAAAjjj', 'JJJJJJJJjjj', 'jjjjjjjjjjj'], ['.JAAAAAAaj.']],
    legs: { thigh: [0x4a3458, 0x6a5480, 0x6a5480], calf: [HONEY.s, HONEY.S, HONEY.l], shoe: [0x4a3340, 0x9a4a5c, 0xc06a7a] },
    sleeve: pink, bare: true,
    beat: () => ({ mood: wave ? 'joy' : n === 1 ? 'blink' : 'calm' }),
    near: () => (wave ? [-7 + (n === 3 ? 2 : 0), -6] : undefined),
    far: () => [9, 6],
  }, { kind: 'act', n });
  const b = group(70, [[lady, 13]]);
  layer(b, (t) => {
    // The cool box on its trolley, a cloth over the edge, and what is in it.
    const y = SOLE - 20;
    for (const x of [29, 36, 43, 50]) t.poly([[x, y + 1], [x + 2, y - 5], [x + 5, y - 5], [x + 7, y + 1]], 0xf6d684).vline(x + 3, y - 4, 4, 0xc99a4c).rect(x + 1, y - 2, 5, 1, 0x7ac043);
    t.rect(25, y, 36, 15, 0x3264d2).rect(25, y, 36, 3, 0xfff6e6).hline(25, y, 36, 0xfffaf0).vline(60, y + 3, 12, 0x24408a).hline(25, y + 14, 36, 0x24408a);
    t.rect(27, y + 4, 32, 8, 0xffd23e);
    paintText(t, 29, y + 6, 'TAMALES', 0xa8203c, TINY);
    t.oval(31, SOLE - 2, 3, 3, 0x4a4468).oval(55, SOLE - 2, 3, 3, 0x4a4468).rect(30, SOLE - 3, 2, 2, 0xd8d0dc).rect(54, SOLE - 3, 2, 2, 0xd8d0dc);
  });
  b.outline(INK);
  for (const [x, k] of [[38, 0], [47, 2]] as const) for (let j = 0; j < 6; j++) if ((j + n + k) % 4 < 2) b.px(x + ((j + n) % 4 < 2 ? 0 : 1), SOLE - 29 - j, 0xfff3d9, MAT.glow);
  return b;
};

/** Cut fruit with chilli and lime, under an umbrella in all colours. */
const fruitCart = (n: number): Bitmap => {
  const b = new Bitmap(62, 72);
  const hues = [0xf0407c, 0xffd23e, 0x1fb8ae, 0xff8a3c, 0x3264d2, 0x7ac043];
  b.rect(30, 12, 2, 36, 0xd8d0dc).vline(31, 12, 36, 0x8a84a0);
  for (let y = 0; y < 17; y++) {
    const half = 29 * Math.sqrt(1 - ((17 - y) / 18) ** 2);
    for (let x = Math.ceil(31 - half); x < 31 + half; x++) {
      const k = Math.min(5, Math.max(0, Math.floor(((x - 31) / half + 1) * 3)));
      b.px(x, y + 1, y < 2 ? mix(hues[k]!, 0xfff3d9, 0.5) : k > 3 ? mix(hues[k]!, 0x2a1c48, 0.18) : hues[k]!);
    }
  }
  for (let x = 3; x < 60; x++) if (Math.floor((x - 3) / 5) % 2) b.rect(x, 18, 1, 2, hues[Math.min(5, Math.floor((x - 2) / 9.7))]!);
  b.rect(30, 0, 2, 2, 0xfff3d9);
  // Glass box full of cups, then the painted cart.
  b.rect(8, 34, 46, 15, 0xc8f0ec).rect(8, 34, 46, 2, 0xfff6e6).rect(8, 34, 2, 15, 0xfff6e6).rect(52, 34, 2, 15, 0xb8a8b8);
  for (const [i, c] of [0xff5a5c, 0xffb52e, 0x8ad048, 0xffe06a, 0xff5a5c, 0xffb52e].entries()) b.rect(11 + i * 7, 41, 5, 7, 0xfff6e6).rect(11 + i * 7, 38, 5, 5, c).rect(12 + i * 7, 37, 2, 1, mix(c, 0xfff3d9, 0.5)).rect(14 + i * 7, 40, 1, 1, 0xb01c34);
  b.rect(5, 49, 52, 13, 0x1fb8ae).hline(5, 49, 52, 0x8af0dc).hline(5, 61, 52, 0x14707c).rect(8, 51, 46, 8, 0xfff0c8);
  paintText(b, 19, 53, 'FRUTAS', 0xb3202c, TINY);
  for (const x of [15, 47]) b.oval(x, 64, 6, 6, 0x4a4468).oval(x, 64, 4, 4, 0xe8dce0).oval(x, 64, 1.5, 1.5, 0x4a4468);
  b.outline(INK);
  // He stands beside it with his hand on the glass.
  const all = new Bitmap(76, FH).blit(b, 14, SOLE - 70);
  layer(all, (t) => t.blit(player([0x3a5ac0, 0x6a9af0, 0xb0d0ff], 0x3a2433, n, false), 12 - FW / 2, 0));
  return all;
};

const DOG: readonly Rows[] = [
  ['.................AA..', '................AAAAA', '.....aAAAAAAAAAAAAK.A', '...aAAAAAAAAAAAAAAAAK', 'T.aAAAAAAAAAAAaAAWWW.', '.TAAAAAWWWWAAAaAAAWW.', '..AAAAWWWWWWAAAAAAAA.'],
  ['.................AA..', '.....aAAAAAA....AAAAA', 'T..aAAAAAAAAAAAAAAK.A', 'T.aAAAAAAAAAAAAAAAAAK', '.TaAAAAAAAAAAAaAAWWW.', '..AAAAAWWWWAAAaAAAWW.', '..AAAAWWWWWWAAAAAAAA.'],
];

const HYDRANT: Rows = ['...LYy...', '..LYYYy..', '.LYYYYYy.', '.yyyyyyy.', '..LYYYy..', 'LYLYYYyYy', 'LYLYWYyYy', '..LYYYy..', '..LYYYy..', '..LYYYy..', '..LYYYy..', '.LYYYYYy.', '.yyyyyyy.'];

export const drawFolk = (atlas: Atlas): void => {
  family(atlas, 'mi-mariachi', { frames: 4, fps: 6 }, (n) => group(84, [[violinist(n), 15], [guitarist((n + 1) % 4), 36], [trumpeter(n), 58]]), 40, SOLE + 1);
  family(atlas, 'mi-dominoes', { frames: 4, fps: 2 }, dominoes, 38, SOLE + 1);
  family(atlas, 'mi-tamales', { frames: 4, fps: 3 }, tamalera, 35, SOLE + 1);
  family(atlas, 'mi-fruit-cart', { frames: 4, fps: 1.5 }, fruitCart, 40, SOLE + 1);
  family(atlas, 'mi-dog', { frames: 2, fps: 1 }, (n) => new Bitmap(25, 11).art(2, 3, DOG[n]!, { A: 0xd98a3d, a: 0xa8602c, W: 0xfff0d8, K: INK, T: 0xd98a3d }).outline(INK));
  // It is painted gold once a year.
  atlas.add('mi-hydrant', new Bitmap(11, 15).art(1, 1, HYDRANT, { L: 0xfff0a8, Y: 0xffc83c, y: 0xb97a2c, W: 0xfff8e0 }).outline(0x4a3458));
};

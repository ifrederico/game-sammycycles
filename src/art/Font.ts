import { Bitmap, MAT } from './Bitmap.ts';

/**
 * Two hand-drawn faces. `BIG` is the seven-pixel face used for the interface: square shoulders, open
 * counters, digits all the same width so the distance counter does not jitter. `TINY` is five pixels tall
 * and lives on shop signs, street signs and small print.
 */
export interface Face {
  readonly height: number;
  readonly gap: number;
  readonly glyphs: Readonly<Record<string, readonly string[]>>;
}

const parse = (src: string): Record<string, readonly string[]> => {
  const out: Record<string, readonly string[]> = {};
  for (const line of src.trim().split('\n')) {
    const at = line.indexOf(' ');
    out[line.slice(0, at)] = line.slice(at + 1).trim().split(' ');
  }
  out[' '] = ['...', '...', '...'];
  return out;
};

export const BIG: Face = {
  height: 7,
  gap: 1,
  glyphs: parse(`
A .###. ##.## ##.## ##### ##.## ##.## ##.##
B ####. ##.## ##.## ####. ##.## ##.## ####.
C .#### ##... ##... ##... ##... ##... .####
D ####. ##.## ##.## ##.## ##.## ##.## ####.
E ##### ##... ##... ####. ##... ##... #####
F ##### ##... ##... ####. ##... ##... ##...
G .#### ##... ##... ##.## ##.## ##.## .####
H ##.## ##.## ##.## ##### ##.## ##.## ##.##
I ## ## ## ## ## ## ##
J ...## ...## ...## ...## ##.## ##.## .###.
K ##..# ##.## ####. ###.. ####. ##.## ##..#
L ##... ##... ##... ##... ##... ##... #####
M ##..## ###### ###### ##..## ##..## ##..## ##..##
N ##..# ###.# ##### ##### ##.## ##..# ##..#
O .###. ##.## ##.## ##.## ##.## ##.## .###.
P ####. ##.## ##.## ##.## ####. ##... ##...
Q .###. ##.## ##.## ##.## ##.## ##.## .####
R ####. ##.## ##.## ####. ####. ##.## ##.##
S .#### ##... ##... .###. ...## ...## ####.
T ###### ..##.. ..##.. ..##.. ..##.. ..##.. ..##..
U ##.## ##.## ##.## ##.## ##.## ##.## .###.
V ##.## ##.## ##.## ##.## ##.## .###. ..#..
W ##..## ##..## ##..## ##..## ###### ###### ##..##
X ##.## ##.## .###. ..#.. .###. ##.## ##.##
Y ##..## ##..## .####. ..##.. ..##.. ..##.. ..##..
Z ##### ...## ..##. .##.. ##... ##... #####
0 .###. ##.## ##.## ##.## ##.## ##.## .###.
1 ..##. .###. ..##. ..##. ..##. ..##. .####
2 .###. ##.## ...## ..##. .##.. ##... #####
3 ####. ...## ...## .###. ...## ...## ####.
4 ##.## ##.## ##.## ##### ...## ...## ...##
5 ##### ##... ####. ...## ...## ##.## .###.
6 .###. ##... ##... ####. ##.## ##.## .###.
7 ##### ...## ...## ..##. ..##. .##.. .##..
8 .###. ##.## ##.## .###. ##.## ##.## .###.
9 .###. ##.## ##.## .#### ...## ...## .###.
. .. .. .. .. .. ## ##
, .. .. .. .. ## ## #.
: .. ## ## .. ## ## ..
! ## ## ## ## ## .. ##
? .###. ##.## ...## ..##. ..##. ..... ..##.
' ## ## #. .. .. .. ..
- .... .... .... #### .... .... ....
+ ...... ..##.. ..##.. ###### ..##.. ..##.. ......
/ ....# ...## ...#. ..##. .##.. .#... ##...
( .## ##. ##. ##. ##. ##. .##
) ##. .## .## .## .## .## ##.
[ ### ##. ##. ##. ##. ##. ###
] ### .## .## .## .## .## ###
% ##..# ##.## ...#. ..#.. .#... ##.## #..##
× ..... ..... ##.## .###. ..#.. .###. ##.##
★ ...#... ...#... ####### .#####. ..###.. .##.##. .#...#.
♥ .##.##. ####### ####### .#####. ..###.. ...#... .......
← ..#.. .##.. ##### ##### .##.. ..#.. .....
→ ..#.. ..##. ##### ##### ..##. ..#.. .....
↑ ..#.. .###. ##### ..#.. ..#.. ..#.. .....
↓ ..#.. ..#.. ..#.. ##### .###. ..#.. .....
▶ ##... ####. ##### ##### ##### ####. ##...
· .. .. .. ## ## .. ..
° .##. #..# .##. .... .... .... ....
& .##.. ##.#. ##.#. .##.. ##.## ##.#. .##.#
" ##.## ##.## #..#. ..... ..... ..... .....
= .... .... #### .... #### .... ....
_ ..... ..... ..... ..... ..... ..... #####
* ..... #.#.# .###. ##### .###. #.#.# .....
# .#.#. ##### .#.#. .#.#. ##### .#.#. .....
$ ..#.. .#### #.#.. .###. ..#.# ####. ..#..
`),
};

export const TINY: Face = {
  height: 5,
  gap: 1,
  glyphs: parse(`
A .#. #.# ### #.# #.#
B ##. #.# ##. #.# ##.
C .## #.. #.. #.. .##
D ##. #.# #.# #.# ##.
E ### #.. ##. #.. ###
F ### #.. ##. #.. #..
G .## #.. #.# #.# .##
H #.# #.# ### #.# #.#
I # # # # #
J ..# ..# ..# #.# .#.
K #.# #.# ##. #.# #.#
L #.. #.. #.. #.. ###
M #...# ##.## #.#.# #...# #...#
N #..# ##.# #.## #..# #..#
O ### #.# #.# #.# ###
P ### #.# ### #.. #..
Q ### #.# #.# ### ..#
R ##. #.# ##. #.# #.#
S .## #.. .#. ..# ##.
T ### .#. .#. .#. .#.
U #.# #.# #.# #.# ###
V #.# #.# #.# #.# .#.
W #...# #...# #.#.# ##.## #...#
X #.# #.# .#. #.# #.#
Y #.# #.# .#. .#. .#.
Z ### ..# .#. #.. ###
0 ### #.# #.# #.# ###
1 .#. ##. .#. .#. ###
2 ##. ..# .#. #.. ###
3 ##. ..# .#. ..# ##.
4 #.# #.# ### ..# ..#
5 ### #.. ##. ..# ##.
6 .## #.. ### #.# ###
7 ### ..# ..# .#. .#.
8 ### #.# ### #.# ###
9 ### #.# ### ..# ##.
. . . . . #
, .. .. .. .# #.
: . # . # .
! # # # . #
? ##. ..# .#. ... .#.
" #.# #.# ... ... ...
' # # . . .
- ... ... ### ... ...
+ ... .#. ### .#. ...
/ ..# ..# .#. #.. #..
& .#. #.# .#. #.# .##
% #.# ..# .#. #.. #.#
× ... #.# .#. #.# ...
$ .## ##. .#. .## ##.
← ..#.. .#... ##### .#... ..#..
→ ..#.. ...#. ##### ...#. ..#..
↑ .#. ### #.# .#. .#.
↓ .#. .#. #.# ### .#.
( .# #. #. #. .#
) #. .# .# .# #.
· . . # . .
`),
};

export const glyphWidth = (face: Face, ch: string): number => (face.glyphs[ch] ?? face.glyphs['?']!)[0]!.length;

export const textWidth = (face: Face, text: string): number => {
  let w = 0;
  for (const ch of text) w += glyphWidth(face, ch) + face.gap;
  return Math.max(0, w - face.gap);
};

/** Paints text into a bitmap: signs, billboards, painted walls. */
export const paintText = (bmp: Bitmap, x: number, y: number, text: string, rgb: number, face: Face = TINY, mat: number = MAT.solid): void => {
  for (const ch of text) {
    const g = face.glyphs[ch] ?? face.glyphs['?']!;
    for (let j = 0; j < g.length; j++) {
      const row = g[j]!;
      for (let i = 0; i < row.length; i++) if (row[i] === '#') bmp.px(x + i, y + j, rgb, mat);
    }
    x += g[0]!.length + face.gap;
  }
};

export const glyphBitmap = (face: Face, ch: string): Bitmap => {
  const g = face.glyphs[ch]!;
  const bmp = new Bitmap(g[0]!.length, face.height);
  for (let j = 0; j < g.length; j++) for (let i = 0; i < g[j]!.length; i++) if (g[j]![i] === '#') bmp.px(i, j, 0xffffff);
  return bmp;
};

/** The same faces with a dark rim baked in, for lettering that floats over the city. */
export const BIG_OUT: Face = { ...BIG };
export const TINY_OUT: Face = { ...TINY };

/** Doubles a mask and rounds its corners, the way 16-bit artists smoothed blown-up lettering by hand. */
export const twice = (src: boolean[][]): boolean[][] => {
  const h = src.length;
  const w = src[0]!.length;
  const at = (x: number, y: number): boolean => src[y]?.[x] ?? false;
  const out: boolean[][] = Array.from({ length: h * 2 }, () => new Array<boolean>(w * 2).fill(false));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = at(x, y);
      const a = at(x, y - 1);
      const b = at(x + 1, y);
      const c = at(x - 1, y);
      const d = at(x, y + 1);
      out[y * 2]![x * 2] = c === a && c !== d && a !== b ? a : p;
      out[y * 2]![x * 2 + 1] = a === b && a !== c && b !== d ? b : p;
      out[y * 2 + 1]![x * 2] = d === c && d !== b && c !== a ? c : p;
      out[y * 2 + 1]![x * 2 + 1] = b === d && b !== a && d !== c ? d : p;
    }
  }
  return out;
};

/** The same, three times as large. */
const thrice = (src: boolean[][]): boolean[][] => {
  const at = (x: number, y: number): boolean => src[y]?.[x] ?? false;
  const out: boolean[][] = Array.from({ length: src.length * 3 }, () => new Array<boolean>(src[0]!.length * 3).fill(false));
  src.forEach((row, y) => row.forEach((p, x) => {
    const [a, b, c, d] = [at(x, y - 1), at(x + 1, y), at(x - 1, y), at(x, y + 1)];
    const [ne, nw, sw, se] = [at(x + 1, y - 1), at(x - 1, y - 1), at(x - 1, y + 1), at(x + 1, y + 1)];
    const [q, r, s, t] = [c === a && c !== d && a !== b, a === b && a !== c && b !== d, d === c && d !== b && c !== a, b === d && b !== a && d !== c];
    const cells = [
      q ? a : p, (q && p !== ne) || (r && p !== nw) ? a : p, r ? b : p,
      (s && p !== nw) || (q && p !== sw) ? c : p, p, (r && p !== se) || (t && p !== ne) ? b : p,
      s ? c : p, (t && p !== sw) || (s && p !== se) ? d : p, t ? d : p,
    ];
    cells.forEach((on, i) => { out[y * 3 + Math.floor(i / 3)]![x * 3 + (i % 3)] = on; });
  }));
  return out;
};

const enlarged = (n: number, chars: Iterable<string>, how: (src: boolean[][]) => boolean[][]): Face => ({
  height: BIG.height * n,
  gap: BIG.gap * n,
  glyphs: Object.fromEntries([...chars].map((ch) => [ch, how(BIG.glyphs[ch]!.map((row) => [...row].map((c) => c === '#'))).map((row) => row.map((on) => (on ? '#' : '.')).join(''))])),
});

/** Large lettering has a drawing of its own, with round corners and a rim no thicker than that of the small one: twice as large everything, further up only numbers. */
const FIGURES = '0123456789.,×';
export const LARGE: Readonly<Record<number, Face>> = { 2: enlarged(2, Object.keys(BIG.glyphs), twice), 3: enlarged(3, FIGURES, thrice), 4: enlarged(4, FIGURES, (m) => twice(twice(m))) };
export const LARGE_OUT: Readonly<Record<number, Face>> = { 2: { ...LARGE[2]! }, 3: { ...LARGE[3]! }, 4: { ...LARGE[4]! } };

export const outlinedGlyph = (face: Face, ch: string): Bitmap => {
  const src = glyphBitmap(face, ch);
  const out = new Bitmap(src.w + 2, src.h + 3);
  for (let y = 0; y < src.h; y++) {
    for (let x = 0; x < src.w; x++) {
      if (!src.mat(x, y)) continue;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) out.px(x + i, y + j, 0x1a2340);
    }
  }
  out.blit(src, 1, 1);
  return out;
};

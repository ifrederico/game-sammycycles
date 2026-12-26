import { Bitmap, mix } from '../../Bitmap.ts';
import { C, ramp, type Ramp } from '../../Palette.ts';

/** Dry fur is gold, wet fur nearly black. */
const FUR: readonly Ramp[] = [ramp(0xb98a5e), ramp(0x8d6350), ramp(0xcfa473), ramp(0x67505a)];

const ASLEEP = [
  '..........LLLLLLL.................',
  '.......LLHHHHHHHHHL...............',
  '.....LHHHHHHHHHHHHHHL.............',
  '...LHHHmmmmmmmmmmmHHHHL..LLLL.....',
  'f.LHHmmmmmmmmmmmmmmmmHHLLHHHHL....',
  'ffHmmmmmmmmmmmmmmmmmmmHHHHkkHHLL..',
  '.fdmmmmmmmmmmmmdmmmmmmmmmmmmmmmHmk',
  'ffddmmmmmmmmmdmmmmddmmmmmmdmmmmmm.',
  'f..dddddddddddffddddddddd.dddddd..',
  '.............fffff................',
] as const;
const CURLED = [
  '.......LLLLL..............',
  '....LLHHHHHHHL............',
  '...LHHHHHHHHHHHL..LLL.....',
  '..LHHmmmmmmmmmHHLLHHHL....',
  'f.LHmmmmmmmmmmmmHHHkkHLL..',
  'ffHmmmmmmmmmmmmmmmmmmmmHmk',
  '.fdmmmmmmdmmmmddmmmmmmmmm.',
  'ff.dddddddddffddddd.dddd..',
  'f..........ffff...........',
] as const;
const SITTING = [
  '...........LLLL......',
  '.........LLHHHHLL....',
  '.........LHHmkmmmmk..',
  '........dHHmmmmmmmm..',
  '........LHHmmmmmdd...',
  '........LHmmmmdd.....',
  '.......LHHmmmd.......',
  '.......LHmmmmd.......',
  '......LHHmmmmd.......',
  '.....LHHmmmmmmd......',
  '....LHHmmmmmmmd......',
  '...LHHmmmmmmmmmd.....',
  '..LHHmmmmmmmmmmd.....',
  '.LHHmmmmmmmdmmmmd....',
  '.LHmmmmmmmmddmmmdd...',
  'dHmmmmmmmmmmddmmddf..',
  'ddmmmmmmmmmdddd.dfff.',
  'dddddddddddd...fffff.',
] as const;
/** Head thrown back, mouth wide open: this one is telling everybody. */
const BARKING = [
  '..............mm.....',
  '...........LLHmk.....',
  '.........LLHHmm......',
  '.........LHkmmrr.....',
  '........dHHmmmrrmmm..',
  '........LHHmmmmmmk...',
  '........LHmmmmdd.....',
  '.......LHHmmmd.......',
  '......LHHmmmmd.......',
  '.....LHHmmmmmmd......',
  '....LHHmmmmmmmd......',
  '...LHHmmmmmmmmmd.....',
  '..LHHmmmmmmmmmmd.....',
  '.LHHmmmmmmmdmmmmd....',
  '.LHmmmmmmmmddmmmdd...',
  'dHmmmmmmmmmmddmmddf..',
  'ddmmmmmmmmmdddd.dfff.',
  'dddddddddddd...fffff.',
] as const;
/** On its belly, nose first, over the edge. */
const SLIDING = [
  'dd...................',
  'ddLLL................',
  '.dHHHLLL.............',
  '.ddmmHHHLLL..........',
  '..ddmmmmHHHLL........',
  '...ddmmmmmHHHLL......',
  '....ddmmmmmmHHHL.....',
  '.....ddmmmmmmmHHL....',
  '......fdmmmmmmmHHL...',
  '.....ffddmmmmmmmHHL..',
  '....ff..ddmmmmmmmHHL.',
  '..........ddmmmmmkmH.',
  '............ddmmmmmm.',
  '..............ddmmmk.',
  '................ddm..',
] as const;

const POSES = { ASLEEP, CURLED, SITTING, BARKING, SLIDING } as const;

/** One sea lion with a dark line round it, so that ten of them in a heap are still ten. `x, y` is its lower left corner. */
export const lion = (b: Bitmap, pose: keyof typeof POSES, x: number, y: number, fur: number, flip = false): void => {
  const rows = POSES[pose];
  const [deep, low, mid, high, light] = FUR[fur % FUR.length]!;
  const one = new Bitmap(rows[0].length + 2, rows.length + 2);
  one.art(1, 1, rows, { L: light, H: high, m: mid, d: low, f: mix(low, deep, 0.6), k: 0x2a2440, r: 0xe0706a });
  one.outline(mix(deep, C.navy, 0.35));
  b.blit(one, x - 1, y - one.h + 1, flip);
};

/** The whole choir on two planks. `w` is the width of the float; the heap is highest in the middle. */
export const choir = (b: Bitmap, x: number, deck: number, w: number, seed: number): void => {
  const n = Math.floor(w / 25);
  lion(b, 'ASLEEP', x + Math.round(w / 2) - 20, deck - 14, seed + 2, true);
  for (let i = 0; i < n - 1; i++) lion(b, i % 2 ? 'CURLED' : 'ASLEEP', x + 13 + i * 25, deck - 7 - ((i * 3 + seed) % 2), i + seed, (i + seed) % 3 === 0);
  for (let i = 0; i < n; i++) lion(b, (i + seed) % 3 === 1 ? 'CURLED' : 'ASLEEP', x + i * 25 - (i ? 3 : 0), deck, i * 3 + seed + 1, (i * 5 + seed) % 3 === 1);
};

import { DOOR, art, awning, board, bucket, bust, crate, front, frontDoor, heap, label, make, pane, pendant } from '../../BlockArt.ts';
import { MAT, mix, type Bitmap } from '../../Bitmap.ts';
import { TINY, paintText } from '../../Font.ts';
import { C, R, type Ramp } from '../../Palette.ts';
import { GILT, LEAF, shrub, type Coat } from './parts.ts';

/** The ground floors with something to sell, 48 tall. Their signs say what it is. */

const CREAMY: Ramp = [0x8f7468, 0xc4a486, 0xecd9b3, 0xf6e8c8, 0xfff6e2];
const GREENS: Ramp = [0x2c4a4c, 0x3d6a5c, 0x558a6a, 0x7dab80, 0xb8d4a4];
const REDS: Ramp = [0x6e3546, 0x9c4448, 0xc9594f, 0xdd8068, 0xf2b494];
const BLUES: Ramp = [0x2f4468, 0x44648c, 0x6189b0, 0x88adc8, 0xbcd6de];
const ROSES: Ramp = [0x8a5068, 0xbf7086, 0xe496a2, 0xf0b6b6, 0xfcdcd4];
const NIGHT: Ramp = [0x1d2440, 0x2b3558, 0x35446c, 0x51658a, 0x8398b4];
const LIGHT = [0xf3c4a0, 0xd0967a, 0xf09c88] as const;
const TANNED = [0xd79a6c, 0xad7352, 0xd07a5a] as const;
const BROWN = [0xa8704f, 0x7f4f3e, 0xb0604c] as const;

type Shop = (b: Bitmap, x: number, y: number, w: number, c: Coat, k: number) => void;

/** Draws a shop on a sheet of its own and puts it under the house. */
const shop = (draw: (b: Bitmap, k: number) => void): Shop => (b, x, y, w, _c, k) => {
  b.blit(make(w, 48, (q) => draw(q, k)), x, y);
};

/** A cup of coffee, steaming. */
const cup = (b: Bitmap, x: number, y: number): void => {
  art(b, x, y, ['..W..W..', '.W..W...', '..W..W..']);
  b.rect(x, y + 4, 8, 6, C.paper).hline(x + 1, y + 4, 6, R.brown[2]).vline(x + 7, y + 5, 5, 0xd9c4ae).hline(x + 1, y + 10, 6, C.paper).rect(x + 8, y + 5, 2, 1, C.paper).rect(x + 9, y + 6, 1, 1, C.paper).hline(x + 8, y + 7, 2, C.paper);
  b.hline(x - 1, y + 11, 10, 0xd9c4ae);
};

const FRUIT: readonly (readonly [number, number, number])[] = [
  [0xe8873a, 0xf9b562, 0xc96a35], [0x8fae5a, 0xb9cf82, 0x64865b], [0xf0c14a, 0xffe08a, 0xc9963a],
  [0xc64f4a, 0xe88a72, 0x8c4149], [0x7a4c70, 0xa9789a, 0x573a5c], [0xe07a94, 0xf7b0ac, 0xb0587a],
];

export const SHOPS = {
  grocery: shop((b) => {
    front(b, GREENS);
    board(b, 2, 3, 68, 11, GREENS);
    label(b, 2, 5, 68, 'GROCERY', 0xffedc0);
    b.rect(2, 21, 68, 27, 0x2f4056);
    awning(b, 0, 14, 72, 9, GREENS, CREAMY, 6);
    for (const x of [14, 36, 58]) pendant(b, x, 23, 25);
    bust(b, 47, 34, 10, { shirt: 0xc9594f, hair: 0x4a3340, apron: 0xf6e8c8, skin: BROWN, style: 'bun', left: true });
    // Bananas and a string of garlic.
    art(b, 24, 24, ['..#....', '..yy...', '.yYyy..', 'yYy.yy.', 'yy...y.']);
    for (const [r, y] of [33, 40].entries()) {
      for (let i = 0; i < 4; i++) {
        const [c, hi, lo] = FRUIT[(i * 2 + r * 3 + (i > 2 ? 1 : 0)) % 6]!;
        heap(b, 3 + i * 13, y, 12, c, hi, lo);
        if (i % 2 === r) b.rect(7 + i * 13, y - 3, 5, 3, C.paper).hline(8 + i * 13, y - 2, 3, 0xb0504a);
      }
      crate(b, 2, y + 3, 53, 5);
      for (let i = 1; i < 4; i++) b.vline(2 + i * 13, y + 3, 5, R.wood[0]);
    }
    // Flowers by the bucket.
    bucket(b, 56, 40, 0xe87f9c, 0xfff0dc, 3);
    bucket(b, 64, 40, 0xf0b840, 0xe0605a);
  }),
  laundry: shop((b) => {
    front(b, BLUES);
    board(b, 2, 3, 68, 11, CREAMY, MAT.glow);
    b.rect(3, 4, 66, 9, 0xfff3d9, MAT.glow);
    label(b, 2, 5, 68, 'LAUNDRY', 0x3f6a9c);
    b.oval(9, 8.5, 2.5, 2.5, 0x88b8d8).oval(63, 8, 2.5, 2.5, 0x88b8d8).rect(8, 7, 1, 1, C.paper).px(62, 7, C.paper);
    pane(b, 4, 17, 46, 26, 0, BLUES);
    b.rect(4, 17, 46, 11, 0xe6d9bc, MAT.window).hline(4, 28, 46, 0xc4b49c);
    // Folded linen on the shelf, and four machines at work.
    for (const [x, c, d] of [[7, 0xe496a2, 5], [15, 0xf6e8c8, 4], [23, 0x88adc8, 6], [32, 0xf0c14a, 4], [40, 0x8ecab4, 5]] as const) for (let j = 0; j < d; j += 2) b.rect(x, 26 - j, 7, 2, j % 4 ? mix(c, C.navy, 0.16) : c);
    for (let i = 0; i < 4; i++) {
      const x = 4 + i * 12;
      b.rect(x, 30, 11, 13, 0xf0ead8).hline(x, 30, 11, 0xfffaf0).vline(x + 10, 31, 12, 0xb8b6bc).hline(x, 42, 11, 0xb8b6bc);
      b.oval(x + 5.5, 37.5, 4, 4, 0x8a94a8).oval(x + 5.5, 37.5, 3, 3, 0x3f5878).oval(x + 5.5, 38.5, 2.4, 1.8, [0xe496a2, 0xf0c14a, 0xc64f4a, 0x8ecab4][i]!).px(x + 4, 36, C.paper);
      b.rect(x + 2, 32, 2, 1, 0xc9594f).rect(x + 6, 32, 3, 1, 0x8a94a8);
    }
    frontDoor(b, 54, 48, DOOR.blue, 1, 'glass');
    paintText(b, 53, 16, 'OPEN', 0xffd0a0, TINY, MAT.neon + 2);
  }),
  icecream: shop((b) => {
    front(b, ROSES);
    board(b, 2, 3, 68, 11, ROSES);
    label(b, 2, 5, 68, 'ICE CREAM', 0xfff8e6, undefined, MAT.glow);
    awning(b, 0, 14, 72, 9, ROSES, CREAMY, 6);
    pane(b, 4, 24, 34, 13, 0, ROSES);
    for (const x of [28]) pendant(b, x, 24, 25);
    bust(b, 13, 37, 11, { shirt: 0xfff3d9, hair: 0x7a4552, style: 'bow', hat: 0x5fa8a8, apron: 0xe496a2, skin: TANNED });
    for (const [k, c] of [0xe87f9c, 0xfff3d9, 0x9ccfa0, 0x9a6a45, 0xf0b062, 0xb79ad8].entries()) b.oval(6.5 + k * 6, 37, 2.6, 2, c).px(5 + k * 6, 35, mix(c, C.paper, 0.6));
    b.rect(3, 38, 36, 3, CREAMY[3]).hline(3, 38, 36, CREAMY[4]).hline(3, 40, 36, CREAMY[1]);
    for (let x = 4; x < 38; x += 5) b.vline(x, 41, 4, ROSES[1]);
    frontDoor(b, 41, 48, DOOR.blue, 1, 'glass');
    // The cone children steer their parents towards.
    b.oval(63, 27, 6, 5, 0xf0a8b0).oval(61.5, 25.5, 3, 2.4, 0xfddcd0).oval(63, 31, 6.4, 3.2, 0xfff3d9).oval(61, 30, 3, 1.4, 0xfffaf0).oval(63, 21.5, 1.7, 1.7, 0xd9546a);
    b.poly([[57, 34], [69, 34], [63.5, 47], [62.5, 47]], 0xe0a85c);
    for (let k = 0; k < 10; k += 3) b.line(58 + k / 2, 34 + k, 64 + k / 6, 38 + k * 0.8, 0xb87a45);
    b.line(58, 35, 62, 45, 0xf6d196);
  }),
  flowers: shop((b) => {
    front(b, CREAMY);
    board(b, 2, 3, 68, 11, REDS);
    label(b, 2, 5, 68, 'FLOWERS', 0xfff3d9);
    b.rect(2, 21, 52, 27, 0x2f4056);
    awning(b, 0, 14, 54, 8, REDS, CREAMY, 6);
    bust(b, 40, 35, 11, { shirt: 0x558a6a, hair: 0xd9a45a, style: 'long', apron: 0x44648c });
    for (const [i, [a, c]] of ([[0xe87f9c, 0xfff0dc], [0xf0b840, 0xf0b840], [0xb79ad8, 0xfff0dc], [0xe0605a, 0xe87f9c]] as const).entries()) bucket(b, 4 + i * 8, 32, a, c, i % 2 ? 0 : 3);
    b.rect(2, 39, 52, 2, R.wood[3]).hline(2, 41, 52, R.wood[0]);
    for (const [i, [a, c]] of ([[0xf0b840, 0xe8873a], [0xe0605a, 0xfff0dc], [0xe87f9c, 0xe87f9c], [0xfff0dc, 0x88adc8], [0xb79ad8, 0xe87f9c], [0xf0b840, 0xfff0dc]] as const).entries()) bucket(b, 4 + i * 8, 41, a, c);
    frontDoor(b, 57, 48, DOOR.green, 1, 'glass');
    // Hanging basket.
    b.vline(63, 14, 3, C.asphalt);
    shrub(b, 63, 23, 5, 3.5, 0xe87f9c);
  }),
  bakery: shop((b) => {
    front(b, BLUES);
    board(b, 2, 3, 68, 11, NIGHT);
    label(b, 2, 5, 68, 'BAKERY', 0xffdf9c, undefined, MAT.glow);
    awning(b, 18, 14, 54, 8, BLUES, CREAMY, 6);
    pane(b, 21, 23, 47, 18, 0, BLUES);
    bust(b, 58, 38, 11, { shirt: C.paper, hair: 0x4a3340, style: 'toque', hat: 0xf0e6dc, skin: LIGHT, left: true });
    for (const [k, y] of [29, 36].entries()) {
      for (let i = 0; i < 4; i++) {
        const x = 23 + i * 7 + k * 2;
        const c = [0xd6963a, 0xb87440, 0xe0b36a][(i + k) % 3]!;
        b.oval(x + 3, y + 1, 3.4, 2.4, c).hline(x + 1, y - 1, 3, mix(c, C.paper, 0.5)).rect(x + 3, y + 1, 1, 1, R.brown[1]).px(x + 5, y, R.brown[1]);
      }
      b.hline(21, y + 3, 30, CREAMY[4]).hline(21, y + 4, 30, CREAMY[1]);
    }
    frontDoor(b, 4, 48, DOOR.mustard, 1, 'glass');
  }),
  cafe: shop((b, k) => {
    const r = [GREENS, NIGHT, REDS][k]!;
    front(b, r);
    board(b, 2, 3, 92, 11, r);
    label(b, 2, 5, 92, ['CAFE', 'TEA ROOM', 'BREAKFAST'][k]!, 0xffe7b0, undefined, MAT.glow);
    for (const x of [7, 83]) b.oval(x + 3, 8.5, 2.6, 2, R.brown[3]).line(x + 1, 8, x + 5, 8, R.brown[0]);
    pane(b, 4, 17, 38, 23, 0, r);
    pane(b, 60, 17, 32, 23, 2, r);
    for (const x of [16, 31, 76]) pendant(b, x, 17, 21);
    // The machine, two early guests and the one who makes the coffee.
    bust(b, 34, 36, 13, { shirt: 0xe6b35a, hair: 0x3a2c3c, style: 'bun', apron: 0x35706c, skin: BROWN, left: true });
    b.rect(4, 36, 38, 4, R.wood[2]).hline(4, 36, 38, R.wood[4]);
    art(b, 8, 27, ['.zzzzzzzzz.', 'ZSSSSSSSSSx', 'ZSySSSSRSSx', 'ZSSSSSSSSSx', 'xx.xx.xx.xx', '..#..#..#..', '..w..w..w..', '.www.www.w.', 'SSSSSSSSSSx']);
    bust(b, 69, 37, 12, { shirt: 0x6189b0, hair: 0x9a5a3a, style: 'long', skin: LIGHT });
    bust(b, 84, 37, 13, { shirt: 0xc9594f, hair: 0xb8b0b4, beard: true, glasses: true, left: true });
    b.rect(73, 37, 8, 1, C.paper).rect(75, 34, 3, 3, C.paper).rect(60, 38, 32, 2, R.wood[2]).hline(60, 38, 32, R.wood[4]);
    frontDoor(b, 45, 48, DOOR.wood, 1, 'glass');
    awning(b, 43, 15, 17, 6, GILT, CREAMY, 4);
    // Boxes with laurel under the windows.
    for (const [x, w] of [[4, 38], [60, 32]] as const) {
      b.rect(x, 43, w, 5, R.wood[1]).hline(x, 43, w, R.wood[3]);
      for (let i = 0; i < w; i++) b.vline(x + i, 41 - ((i * 3) % 4 === 0 ? 1 : 0), 3, LEAF[i % 3 ? 2 : 3]);
    }
    cup(b, 47, 28);
  }),
} as const satisfies Record<string, Shop>;


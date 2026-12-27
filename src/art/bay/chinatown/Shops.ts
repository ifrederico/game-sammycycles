import { mix, type Bitmap } from '../../Bitmap.ts';
import { bust } from '../../BlockArt.ts';
import { BIG, paintText, textWidth, TINY } from '../../Font.ts';
import { C, R, type Ramp } from '../../Palette.ts';
import { CREAM, GLOW, GOLD, JADE, LACQUER, lantern, neon, NIGHT, sign, TUBE, type Sign, type Tube, win } from './Tools.ts';

/** The shops, 48 wide and 48 tall: a lit board, one window that shows what is sold, and a door. */

type Goods = (b: Bitmap, x: number, y: number) => void;

/** The window is 28 wide and 23 tall. */
const W = 28;
const H = 23;

const back = (b: Bitmap, x: number, y: number, c: number): void => {
  b.rect(x, y, W, H, c, GLOW).hline(x, y, W, mix(c, C.navy, 0.35), GLOW);
};
const shelf = (b: Bitmap, x: number, y: number, w: number): void => {
  b.hline(x, y, w, 0x7a4630, GLOW).hline(x, y + 1, w, 0x4e2c30, GLOW);
};
const art = (b: Bitmap, x: number, y: number, rows: readonly string[], key: Readonly<Record<string, number>>): void => {
  b.art(x, y, rows, key, GLOW);
};

/** Drawers up to the ceiling, each with its brass pull, and whoever knows what is in them. */
const tea: Goods = (b, x, y) => {
  back(b, x, y, 0x8a4c30);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) {
    const X = x + 1 + i * 5 + (i > 2 ? 1 : 0);
    b.rect(X, y + 1 + j * 4, 4, 3, 0xb86c3c, GLOW).hline(X, y + 1 + j * 4, 4, 0xd98f52, GLOW).px(X + 1, y + 3 + j * 4, 0xffe08a, GLOW);
    b.px(X + 2, y + 3 + j * 4, 0xffe08a, GLOW);
  }
  shelf(b, x, y + 18, W);
  b.rect(x, y + 20, W, 3, 0x5e3230, GLOW);
  bust(b, x + 19, y + 19, 14, { shirt: 0x3f7f80, hair: 0xd8d4d0, beard: true });
  art(b, x + 2, y + 12, ['..tt...', '.tTTt.t', 'tTttttt', 'tTtttt.', '.tttt..'], { t: 0x2f7f70, T: 0x7fd0b0 });
};

/** Bamboo steamers in stacks. The steam runs like a sign. */
const dimsum: Goods = (b, x, y) => {
  back(b, x, y, 0xa8583a);
  b.rect(x, y + 1, W, 5, 0xc87848, GLOW);
  bust(b, x + 21, y + 21, 14, { shirt: 0xf4ead8, hair: 0x2b2738, style: 'toque', hat: 0xf4ead8, left: true });
  const stack = (sx: number, n: number, w: number): void => {
    for (let k = 0; k < n; k++) {
      const Y = y + 18 - k * 4;
      b.rect(x + sx, Y, w, 3, 0xe8c07c, GLOW).hline(x + sx, Y, w, 0xffe7ae, GLOW).hline(x + sx, Y + 2, w, 0xb67c44, GLOW).hline(x + sx + 1, Y + 3, w - 2, 0x8a5636, GLOW);
      b.vline(x + sx + w - 1, Y, 3, 0xb67c44, GLOW);
    }
  };
  stack(1, 3, 11);
  stack(11, 2, 8);
  [[3, 6], [4, 5], [3, 4], [4, 3], [8, 7], [9, 6], [8, 5], [9, 4]].forEach(([i, j], k) => b.px(x + i!, y + j!, 0xfff6e2, neon(16 + (k % 4))));
  shelf(b, x, y + 21, W);
};

/** Roast ducks on hooks under a warm lamp. */
const duck: Goods = (b, x, y) => {
  back(b, x, y, 0xe8a048);
  b.rect(x, y + 1, W, 2, 0xffe2a0, GLOW).hline(x, y + 3, W, 0x6b5a60, GLOW);
  for (let i = 0; i < 4; i++) {
    art(b, x + 1 + i * 7, y + 3, ['..k..', '..k..', '.kd..', '..dk.', '.dRd.', 'dRrrd', 'dRrrd', 'dRrrd', 'drrrd', '.drd.', '.d.d.', '.d.d.'], { k: 0x5a3038, d: 0x8a3226, r: 0xc4502c, R: 0xf08a4a });
  }
  b.rect(x, y + 18, W, 5, 0xd8d0c4, GLOW).hline(x, y + 18, W, 0xfff6e2, GLOW).hline(x, y + 22, W, 0x9a8c90, GLOW);
  art(b, x + 4, y + 16, ['.gg.gg.', 'gGggGgg'], { g: 0x4f9a50, G: 0x9ad070 });
  art(b, x + 16, y + 16, ['.rrrr.', 'rRrRrr'], { r: 0xc4502c, R: 0xf08a4a });
};

/** Herbs and roots in tall jars. */
const herbs: Goods = (b, x, y) => {
  back(b, x, y, 0x8a5038);
  const hues = [0x7fae5a, 0xb84a3a, 0xe8c25a, 0x6a4a70, 0xd98a4a, 0x4f8f78, 0xe8d8a8];
  for (const [row, n] of [[1, 0], [12, 3]] as const) {
    for (let i = 0; i < 4; i++) {
      const X = x + 1 + i * 7;
      const c = hues[(i + n) % 7]!;
      b.rect(X + 1, y + row, 3, 1, 0x8a2f34, GLOW).rect(X, y + row + 1, 5, 8, 0xcfe4d8, GLOW).rect(X, y + row + 3, 5, 6, c, GLOW);
      b.vline(X, y + row + 3, 6, mix(c, C.paper, 0.45), GLOW).vline(X + 4, y + row + 3, 6, mix(c, C.navy, 0.3), GLOW);
    }
    shelf(b, x, y + row + 9, W);
  }
};

/** Bolts of silk, and one dress made of it. */
const silk: Goods = (b, x, y) => {
  back(b, x, y, 0x8a4a5c);
  const hues = [0xe0486a, 0x3f9ab0, 0xf0c04a, 0x8a56a0, 0x48a878];
  hues.forEach((c, i) => {
    const Y = y + 3 + i * 4;
    b.rect(x + 1, Y, 14, 3, c, GLOW).hline(x + 1, Y, 14, mix(c, C.paper, 0.5), GLOW).hline(x + 1, Y + 3, 14, mix(c, C.navy, 0.5), GLOW).rect(x + 14, Y, 2, 3, 0xfff0d0, GLOW);
  });
  art(b, x + 17, y + 2, ['....y....', '...rrr...', '.rrrRrrr.', 'rr.rRr.rr', '...rRr...', '...rrr...', '..rRrrr..', '..rRyrr..', '..rRrrr..', '..rRrrr..', '..rRryr..', '..rRrrr..', '..rRrrr..', '..rRrr.r.', '..rrrr...', '..yyyy...'], { r: 0xc8283c, R: 0xff7060, y: 0xffd868 });
  shelf(b, x + 16, y + 20, 11);
};

/** Paper parasols and a fish that wants to fly. */
const kites: Goods = (b, x, y) => {
  back(b, x, y, 0x3f6f98);
  const parasol = (cx: number, cy: number, r: number, c: number): void => {
    for (let j = -r; j <= 0; j++) for (let i = -r; i <= r; i++) {
      if (Math.hypot(i, j * 1.25) > r + 0.3) continue;
      b.px(cx + i, cy + j, Math.abs(i) % 4 === 0 ? mix(c, C.navy, 0.35) : i < 0 ? mix(c, C.paper, 0.4) : c, GLOW);
    }
    b.vline(cx, cy + 1, 8, 0xe8c07c, GLOW);
  };
  parasol(x + 7, y + 11, 6, 0xf0504a);
  parasol(x + 20, y + 14, 7, 0xffc650);
  art(b, x + 13, y + 2, ['.oooo...o', 'oOwOoo.oo', 'oOkOooooo', 'oOOOoo.oo', '.oooo...o'], { o: 0xf0803c, O: 0xffc070, w: 0xffffff, k: NIGHT });
  b.rect(x, y + 20, W, 3, 0x2a4a70, GLOW);
};

/** Jade on dark velvet: rings, a bowl, a small mountain. */
const jade: Goods = (b, x, y) => {
  back(b, x, y, 0x5a2844);
  b.rect(x, y + 1, W, 3, 0x7a3850, GLOW);
  for (const [cx, cy] of [[6, 9], [15, 7], [23, 9]] as const) {
    b.ring(x + cx, y + cy, 4, 1.6, 0x4fc090, GLOW);
    b.px(x + cx - 3, y + cy - 2, 0xd0ffe0, GLOW);
  }
  shelf(b, x, y + 14, W);
  art(b, x + 1, y + 16, ['....g....', '...gGg...', '..gGgg...', '.gGgggg..', 'gGggggggg'], { g: 0x3a9c78, G: 0xa0f0c8 });
  art(b, x + 12, y + 17, ['GGGGGGG', 'gGgggg.', '.ggggg.', '..ggg..'], { g: 0x3a9c78, G: 0xa0f0c8 });
  art(b, x + 21, y + 16, ['.gg.', 'gGgg', 'gGgg', '.gg.', '.gg.'], { g: 0x3a9c78, G: 0xa0f0c8 });
  b.hline(x, y + 21, W, GOLD[2], GLOW).hline(x, y + 22, W, GOLD[1], GLOW);
};

/** Egg tarts, moon cakes and buns on trays. */
const bakery: Goods = (b, x, y) => {
  back(b, x, y, 0xb8683c);
  const rows: readonly (readonly [string[], number, number])[] = [
    [['.yyy.', 'oYYYo', '.ooo.'], 0xffd850, 0xc87838],
    [['.ooo.', 'oyYyo', 'ooooo'], 0xc8783c, 0xa05a30],
    [['.www.', 'wwwww', 'wwwwo'], 0xfff6e2, 0xe0b890],
  ];
  rows.forEach(([cake, c, o], j) => {
    for (let i = 0; i < 4; i++) art(b, x + 1 + i * 7, y + 3 + j * 7, cake, { y: c, Y: mix(c, C.paper, 0.5), o, w: c });
    b.hline(x, y + 6 + j * 7, W, 0xfff0d0, GLOW).hline(x, y + 7 + j * 7, W, 0xa86a48, GLOW);
  });
};

/** Round ones, long ones, red ones, golden ones. */
const lanterns: Goods = (b, x, y) => {
  back(b, x, y, 0x5a2440);
  lantern(b, x + 6, y + 1, 11);
  lantern(b, x + 16, y + 1, 7, true);
  lantern(b, x + 23, y + 3, 9);
  lantern(b, x + 15, y + 11, 9);
  lantern(b, x + 5, y + 15, 7, true);
  lantern(b, x + 24, y + 14, 7, true);
};

/** The noodle cook pulls them by hand. */
const noodles: Goods = (b, x, y) => {
  back(b, x, y, 0xc8743c);
  b.rect(x, y + 1, W, 4, 0xf0b45e, GLOW);
  bust(b, x + 14, y + 19, 15, { shirt: 0xf4ead8, hair: 0x2b2738, style: 'cap', hat: 0xd8483c });
  for (let k = 0; k < 4; k++) for (let i = 0; i < 25; i++) b.px(x + 2 + i, y + 11 + k + Math.round((5 - k * 0.6) * Math.sin((i / 24) * Math.PI)), k % 2 ? 0xe8c070 : 0xfff0c0, GLOW);
  b.rect(x + 1, y + 9, 3, 4, 0xf3c4a0, GLOW).rect(x + 25, y + 9, 3, 4, 0xf3c4a0, GLOW);
  b.rect(x, y + 19, W, 4, 0x7a3c34, GLOW).hline(x, y + 19, W, 0xffd8a0, GLOW);
};

/** The catch on ice, and a tank with those who are still thinking about it. */
const catchOfTheDay: Goods = (b, x, y) => {
  back(b, x, y, 0x2f6f8c);
  b.rect(x + 1, y + 1, 26, 10, 0x4fb0c0, GLOW).hline(x + 1, y + 1, 26, 0xc0f4f0, GLOW).frame(x, y, W, 12, 0x24405c);
  for (const [i, j, c] of [[3, 3, 0xf0803c], [13, 6, 0xffd868], [20, 3, 0xf0604a]] as const) art(b, x + i, y + j, ['.ooo.o', 'okoooo', '.ooo.o'], { o: c, k: NIGHT });
  for (const i of [9, 24]) for (let k = 0; k < 3; k++) b.px(x + i, y + 3 + k * 3, 0xe8ffff, neon(16 + k));
  b.rect(x, y + 13, W, 10, 0xd0e8f0, GLOW).hline(x, y + 13, W, 0xffffff, GLOW).hline(x, y + 22, W, 0x8ab0c8, GLOW);
  for (const [i, j, c] of [[1, 14, 0x7088a8], [10, 14, 0xe88a7a], [19, 14, 0x7088a8], [4, 18, 0xe88a7a], [14, 18, 0x7088a8]] as const) art(b, x + i, y + j, ['.wwww..w', 'wkwwwwww', '.cccc..c'], { w: mix(c, C.paper, 0.35), c, k: NIGHT });
};

/** Orchids, plum blossom, a tangerine tree. */
const flowers: Goods = (b, x, y) => {
  back(b, x, y, 0x6a4a68);
  bust(b, x + 14, y + 20, 14, { shirt: 0xf0a0b0, hair: 0x2b2738, style: 'long' });
  for (const [i, c, h] of [[3, 0xff7aa4, 15], [8, 0xffd868, 10], [20, 0xf4f0ff, 13], [25, 0xf0604a, 16]] as const) {
    b.vline(x + i, y + 20 - h, h, 0x3f8a5c, GLOW);
    for (let k = 0; k < 4; k++) b.rect(x + i - 1 + (k % 2 ? 1 : -1), y + 20 - h + k * 3, 3, 2, c, GLOW).px(x + i - 1 + (k % 2 ? 1 : -1), y + 20 - h + k * 3, mix(c, C.paper, 0.6), GLOW);
    b.rect(x + i - 2, y + 18, 5, 4, 0x3a6ca8, GLOW).hline(x + i - 2, y + 18, 5, 0xa0d0f0, GLOW);
  }
  b.hline(x, y + 22, W, 0x3a2440, GLOW);
};

/** Books, read from the other end. */
const books: Goods = (b, x, y) => {
  back(b, x, y, 0x8a5a3c);
  const hues = [0xc8443c, 0x3f7f80, 0xe8b850, 0x4a5a9a, 0xf0e0c0, 0x6a9a5a];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < (row === 2 ? 4 : 9); i++) {
      const c = hues[(i * 5 + row * 2) % 6]!;
      const h = 4 + ((i * 3 + row) % 3);
      b.rect(x + 1 + i * 3, y + 7 + row * 7 - h, 2, h, c, GLOW).px(x + 1 + i * 3, y + 7 + row * 7 - h + 1, mix(c, C.paper, 0.6), GLOW);
    }
    shelf(b, x, y + 7 + row * 7, W);
  }
  bust(b, x + 20, y + 21, 14, { shirt: 0x4a5a9a, hair: 0xd8d4d0, glasses: true });
};

/** Folded while they are hot, a paper in each of them. */
const cookies: Goods = (b, x, y) => {
  back(b, x, y, 0xc8783c);
  b.rect(x, y + 1, W, 3, 0xffd890, GLOW);
  bust(b, x + 7, y + 19, 14, { shirt: 0xfff0d8, hair: 0xd8d4d0, style: 'bun', apron: 0xd8483c });
  for (const [i, j] of [[14, 14], [20, 14], [17, 10], [23, 10], [20, 6]] as const) art(b, x + i, y + j, ['.ooo.', 'oOOoo', 'oo.oo'], { o: 0xd89040, O: 0xffd88a });
  b.rect(x, y + 18, W, 5, 0x8a4430, GLOW).hline(x, y + 18, W, 0xffd8a0, GLOW);
  for (let i = 2; i < 26; i += 6) b.rect(x + i, y + 20, 4, 1, 0xfff6e2, GLOW);
};

/** Tin and paper: a top, a kite reel, a boat, a windmill that turns. */
const toys: Goods = (b, x, y) => {
  back(b, x, y, 0x3f7f98);
  art(b, x + 2, y + 2, ['rr..yy', 'rrr.yy', '..kk..', '..kk..', 'gg.bbb', 'gg..bb'], { r: 0xf0504a, y: 0xffd868, g: 0x58c888, b: 0x8a6ad0, k: 0xfff6e2 });
  b.vline(x + 5, y + 8, 5, 0xe8c07c, GLOW);
  art(b, x + 12, y + 3, ['....w....', '....ww...', '....www..', '....wwww.', '....k....', 'rrrrrrrrr', '.rrrrrrr.'], { w: 0xfff6e2, k: 0x7a4630, r: 0xf0504a });
  shelf(b, x, y + 12, W);
  art(b, x + 2, y + 14, ['...k...', '.yyyyy.', 'rrrrrrr', '.bbbbb.', '..bbb..', '...k...'], { k: 0xfff6e2, y: 0xffd868, r: 0xf0504a, b: 0x3a6ca8 });
  art(b, x + 11, y + 15, ['..gggg...', '..gcgcg..', 'ggggggggg', '.kk...kk.', '.kk...kk.'], { g: 0x58c888, c: 0xe8ffff, k: NIGHT });
  art(b, x + 22, y + 15, ['.rr..', 'rrrr.', 'yyyyk', 'bbbbk', '.bb..'], { r: 0xf0504a, y: 0xffd868, b: 0x8a6ad0, k: 0xe8c07c });
  shelf(b, x, y + 20, W);
};

/** Strings of them hang from a bar, single ones lie on velvet. */
const pearls: Goods = (b, x, y) => {
  back(b, x, y, 0x3a2f6c);
  b.rect(x, y + 1, W, 2, 0xd8c8ff, GLOW).hline(x + 2, y + 4, W - 4, GOLD[3], GLOW);
  for (let k = 0; k < 6; k++) for (let j = 0; j < 7 - (k % 2) * 2; j++) b.rect(x + 3 + k * 4, y + 5 + j, 1, 1, j % 2 ? 0xc8b0e0 : k % 3 ? 0xfff6ea : 0xffd0dc, GLOW).px(x + 4 + k * 4, y + 5 + j, j % 2 ? 0xfff6ea : 0xc8b0e0, GLOW);
  shelf(b, x, y + 14, W);
  for (let i = 0; i < 3; i++) {
    b.rect(x + 1 + i * 9, y + 17, 8, 4, [0x8a2f4c, 0x2f5a7c, 0x8a2f4c][i]!, GLOW).hline(x + 1 + i * 9, y + 16, 8, GOLD[3], GLOW);
    b.rect(x + 4 + i * 9, y + 18, 2, 2, 0xfff6ea, GLOW).px(x + 5 + i * 9, y + 19, 0xc8b0e0, GLOW);
  }
  b.rect(x, y + 21, W, 2, 0x6a3a7c, GLOW);
};

/** They all agree, which is worth something. */
const clocks: Goods = (b, x, y) => {
  back(b, x, y, 0x7a5238);
  const dial = (cx: number, cy: number, r: number, c: number): void => {
    b.oval(x + cx, y + cy, r, r, c, GLOW).oval(x + cx, y + cy, r - 1, r - 1, 0xfff6e2, GLOW);
    b.vline(x + Math.floor(cx), y + Math.floor(cy) - 2, 3, NIGHT, GLOW).px(x + Math.floor(cx) + 1, y + Math.floor(cy), NIGHT, GLOW);
  };
  dial(5, 6, 4, 0xe0b34a);
  dial(15, 5, 3.4, 0xc8443c);
  dial(23.5, 6.5, 4, 0x3f7f80);
  shelf(b, x, y + 12, W);
  b.rect(x + 3, y + 14, 6, 8, 0x9a5a34, GLOW);
  dial(6, 16.6, 2.6, 0xe0b34a);
  bust(b, x + 18, y + 21, 13, { shirt: 0x3f7f80, hair: 0x8a8494, glasses: true, beard: true });
  b.rect(x, y + 21, W, 2, 0x5e3230, GLOW);
};

/** Woks by size, bowls by colour. */
const woks: Goods = (b, x, y) => {
  back(b, x, y, 0xb0643c);
  b.hline(x, y + 2, W, 0x5a3438, GLOW);
  for (const [cx, r] of [[6, 5], [17, 4], [25, 2.6]] as const) b.vline(x + Math.floor(cx), y + 2, 2, 0x5a3438, GLOW).oval(x + cx, y + 4 + r, r, r, 0x3a3a58, GLOW).oval(x + cx - 0.6, y + 3.4 + r, r - 1.4, r - 1.4, 0x6a6a8a, GLOW).px(x + cx - r / 2, y + 3 + r / 2, 0xd0d0e0, GLOW);
  shelf(b, x, y + 14, W);
  for (let i = 0; i < 4; i++) b.rect(x + 1 + i * 7, y + 17, 6, 3, [0xd8483c, 0x4fa0b0, 0xf0c050, 0x58a878][i]!, GLOW).hline(x + 1 + i * 7, y + 17, 6, 0xfff6e2, GLOW).hline(x + 2 + i * 7, y + 20, 4, NIGHT, GLOW);
  b.rect(x, y + 21, W, 2, 0x5e3230, GLOW);
};

/** Blue on white, up to vases in which one could hide. */
const vases: Goods = (b, x, y) => {
  back(b, x, y, 0x8a3f4c);
  const VASE = ['..ww..', '..bb..', '.wwww.', 'wwwwwg', 'bwwbwg', 'wbbwbg', 'wwwwgg', '.wwgg.', '..bb..'];
  const key = { w: 0xfff6ea, b: 0x3a6cc8, g: 0xc8c0d8 };
  for (const i of [1, 9, 20]) art(b, x + i, y + 2, VASE, key);
  shelf(b, x, y + 11, W);
  art(b, x + 2, y + 13, ['wwwwwwwww', '.wbwbwbg.', '..wwwgg..', '...bbb...'], key);
  art(b, x + 13, y + 14, ['....w....', '.b.www.b.', '.bwwbwgbb', '..wwwgg..'], key);
  art(b, x + 23, y + 13, ['wwww', 'wbbg', 'wwgg', '.bb.'], key);
  shelf(b, x, y + 17, W);
  b.rect(x, y + 19, W, 4, 0x6a2c3c, GLOW);
  for (let i = 2; i < 27; i += 5) b.rect(x + i, y + 20, 3, 2, 0xfff6ea, GLOW).px(x + i + 1, y + 21, 0x3a6cc8, GLOW);
};

/** Shirts by the window, steam from the back. */
const laundry: Goods = (b, x, y) => {
  back(b, x, y, 0x4f8f98);
  b.hline(x, y + 3, W, 0x2f5060, GLOW);
  for (const [i, c] of [[1, 0xfff6e2], [8, 0xa8d8f0], [15, 0xffd8d0], [22, 0xfff6e2]] as const) art(b, x + i, y + 3, ['..k...', 'cc.cc.', 'ccccc.', '.cccd.', '.cccd.', '.cccd.', '.cccd.'], { k: NIGHT, c, d: mix(c, C.navy, 0.25) });
  bust(b, x + 9, y + 21, 14, { shirt: 0xf0c050, hair: 0x2b2738, style: 'bun' });
  b.rect(x, y + 19, W, 4, 0x2f5a68, GLOW).hline(x, y + 19, W, 0xd8f4f0, GLOW);
  b.rect(x + 17, y + 16, 7, 3, 0xd8483c, GLOW).rect(x + 18, y + 14, 5, 1, NIGHT, GLOW);
  for (const [i, j, k] of [[19, 12, 0], [21, 11, 1], [20, 10, 2], [22, 9, 3]] as const) b.px(x + i, y + j, 0xffffff, neon(16 + k));
};

/** Candied everything, in jars and by weight. */
const sweets: Goods = (b, x, y) => {
  back(b, x, y, 0xc85a6c);
  for (const [row, n] of [[1, 0], [9, 2]] as const) for (let i = 0; i < 4; i++) {
    const c = [0xffd868, 0x8ad070, 0xf0504a, 0xffa04a, 0xf4a0d0, 0xfff6e2][(i + n) % 6]!;
    b.oval(x + 3.5 + i * 7, y + row + 3.6, 3, 3, 0xe8f4f0, GLOW).oval(x + 3.5 + i * 7, y + row + 4.2, 2.4, 2.2, c, GLOW).rect(x + 2 + i * 7, y + row, 3, 1, 0x8a2f34, GLOW).px(x + 2 + i * 7, y + row + 3, C.paper, GLOW);
  }
  shelf(b, x, y + 8, W);
  shelf(b, x, y + 16, W);
  for (let k = 0; k < 5; k++) b.vline(x + 3 + k * 5, y + 18, 5, 0xe8c07c, GLOW).rect(x + 2 + k * 5, y + 18, 3, 2, 0xf0504a, GLOW).px(x + 2 + k * 5, y + 18, 0xffb0a0, GLOW);
};

interface Shop { goods: Goods; text: string; ch?: Sign; paint: Ramp; board: number; ink: Tube }

const RED_BOARD = 0x5c1f30;
const GREEN_BOARD = 0x173f42;
const BLUE_BOARD = 0x24305c;

export const SHOPS = {
  tea: { goods: tea, text: 'TEA', ch: '茶', paint: JADE, board: GREEN_BOARD, ink: TUBE.gold },
  dimsum: { goods: dimsum, text: 'DIM SUM', paint: LACQUER, board: RED_BOARD, ink: TUBE.gold },
  duck: { goods: duck, text: 'ROAST DUCK', paint: LACQUER, board: 0x5a2a20, ink: [0xff9a4a, 6] },
  herbs: { goods: herbs, text: 'HERBS', paint: R.wood, board: GREEN_BOARD, ink: TUBE.green },
  silk: { goods: silk, text: 'SILK', paint: R.plum, board: 0x43204c, ink: TUBE.pink },
  kites: { goods: kites, text: 'KITES', paint: R.teal, board: BLUE_BOARD, ink: TUBE.cyan },
  jade: { goods: jade, text: 'JADE', ch: '玉', paint: JADE, board: GREEN_BOARD, ink: TUBE.green },
  lanterns: { goods: lanterns, text: 'LANTERNS', paint: LACQUER, board: 0x3a1c44, ink: [0xff8a5a, 6] },
  noodles: { goods: noodles, text: 'NOODLES', paint: R.terracotta, board: BLUE_BOARD, ink: TUBE.cyan },
  bakery: { goods: bakery, text: 'BAKERY', paint: CREAM, board: 0x6a3040, ink: TUBE.gold },
  fish: { goods: catchOfTheDay, text: 'FISH', paint: R.teal, board: BLUE_BOARD, ink: TUBE.cyan },
  flowers: { goods: flowers, text: 'FLOWERS', paint: R.plum, board: 0x43204c, ink: TUBE.pink },
  books: { goods: books, text: 'BOOKS', paint: R.wood, board: BLUE_BOARD, ink: TUBE.gold },
  cookies: { goods: cookies, text: 'COOKIES', paint: R.terracotta, board: RED_BOARD, ink: TUBE.gold },
  toys: { goods: toys, text: 'TOYS', paint: LACQUER, board: BLUE_BOARD, ink: TUBE.pink },
  pearls: { goods: pearls, text: 'PEARLS', paint: R.plum, board: 0x241c4c, ink: [0xf4e8ff, 6] },
  clocks: { goods: clocks, text: 'CLOCKS', paint: R.wood, board: GREEN_BOARD, ink: TUBE.gold },
  woks: { goods: woks, text: 'KITCHEN', paint: JADE, board: RED_BOARD, ink: TUBE.gold },
  vases: { goods: vases, text: 'PORCELAIN', paint: R.teal, board: BLUE_BOARD, ink: TUBE.cyan },
  laundry: { goods: laundry, text: 'LAUNDRY', paint: R.teal, board: 0x173f4c, ink: TUBE.green },
  sweets: { goods: sweets, text: 'SWEETS', paint: LACQUER, board: 0x5a1f44, ink: TUBE.pink },
} as const satisfies Record<string, Shop>;
export type ShopName = keyof typeof SHOPS;

/** A lacquered door with a lit pane and brass. 12 wide. */
export const door = (b: Bitmap, x: number, y: number, r: Ramp, id: number, h = 30): void => {
  b.rect(x - 1, y - 1, 14, h + 1, r[0]).rect(x, y, 12, h, r[2]).vline(x, y, h, r[3]).vline(x + 11, y, h, r[1]);
  b.rect(x + 2, y + 2, 8, 12, 0xf0b45e, win(id)).vline(x + 5, y + 2, 12, r[1]).hline(x + 2, y + 7, 8, r[1]);
  b.rect(x + 2, y + 17, 8, 8, r[1]).hline(x + 2, y + 24, 8, r[3]).px(x + 9, y + 15, GOLD[4]);
  b.px(x + 9, y + 16, GOLD[2]);
};

/** The whole shop, its upper left corner at `x`, `y`. */
export const shop = (b: Bitmap, x: number, y: number, name: ShopName): void => {
  const s: Shop = SHOPS[name];
  const p = s.paint;
  b.rect(x, y, 48, 48, p[1]).vline(x, y, 48, p[3]).vline(x + 47, y, 48, p[0]);
  // The board, framed in gold.
  const tall = s.ch ? 14 : 13;
  b.rect(x, y, 48, tall, s.board).hline(x, y, 48, GOLD[4]).hline(x, y + 1, 48, GOLD[1]).hline(x, y + tall - 1, 48, GOLD[2]);
  const face = textWidth(BIG, s.text) <= 42 ? BIG : TINY;
  const wide = textWidth(face, s.text);
  const from = s.ch ? x + 17 + Math.floor((29 - wide) / 2) : x + Math.floor((48 - wide) / 2);
  paintText(b, from, y + (face === BIG ? 3 : 4), s.text, s.ink[0], face, neon(s.ink[1]));
  if (s.ch) sign(b, x + 4, y + 2, s.ch, s.ink[0], neon(s.ink[1]));
  b.rect(x + 1, y + tall, 46, 1, p[0]);
  // Window, sill and panels below.
  b.rect(x + 2, y + 15, 30, 25, p[0]).hline(x + 2, y + 39, 30, p[4]).hline(x + 2, y + 40, 30, p[0]);
  s.goods(b, x + 3, y + 16);
  for (const i of [3, 18]) b.rect(x + i, y + 42, 13, 4, p[2]).hline(x + i, y + 42, 13, p[0]).hline(x + i, y + 45, 13, p[3]);
  b.hline(x, y + 47, 48, p[0]);
  door(b, x + 34, y + 18, p, name.length * 5 + 3);
};

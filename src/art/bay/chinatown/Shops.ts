import { mix, type Bitmap } from '../../Bitmap.ts';
import { bust } from '../../BlockArt.ts';
import { BIG, paintText, textWidth, TINY } from '../../Font.ts';
import { C, R, type Ramp } from '../../Palette.ts';
import { CREAM, GLOW, GOLD, JADE, LACQUER, lantern, neon, NIGHT, sign, TUBE, type Sign, type Tube, win } from './Tools.ts';

/** Ten shops, 48 wide and 48 tall: a lit board, one window that shows what is sold, and a door. */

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

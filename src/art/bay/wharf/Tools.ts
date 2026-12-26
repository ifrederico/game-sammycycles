import { mix, MAT, type Bitmap } from '../../Bitmap.ts';
import { BIG, textWidth } from '../../Font.ts';
import { C, R, type Ramp } from '../../Palette.ts';

/** Paint that has seen forty winters of salt: shadow, shade, wall, light, edge. */
export const WHITE: Ramp = [0x7d8298, 0xb3b5c1, 0xe2ddcf, 0xeee8d8, 0xfff6e4];
export const SEA: Ramp = [0x28505a, 0x437d7b, 0x69a898, 0x86bba8, 0xbcdac3];
export const NAVY: Ramp = [0x1e2b4b, 0x2b3f68, 0x3f5889, 0x5a75a4, 0x93a9c8];
export const RUST: Ramp = [0x5a3340, 0x8f4b42, 0xbd6648, 0xcd7f5d, 0xe8ae88];
export const BRICK: Ramp = [0x4d3140, 0x7b4342, 0xa15947, 0xb16c56, 0xd49b7d];
export const SAND: Ramp = [0x84695c, 0xb99879, 0xdfc293, 0xe9d1a6, 0xf9e9c7];
export const BLUE: Ramp = [0x35587a, 0x5584a5, 0x83b0c7, 0x9dc4d3, 0xcce1e0];
export const CRAB: Ramp = [0x6b2a3a, 0xa63b3c, 0xdd573e, 0xec7a5a, 0xfab08a];
/** Planks and piles that were never painted. */
export const DRIFT: Ramp = [0x463f52, 0x6c6170, 0x958786, 0xac9e94, 0xd0c3af];
export const ORANGE: Ramp = [0x7c3d38, 0xbd5f38, 0xee8a3e, 0xf5a765, 0xfdd2a0];
export const CRUST: Ramp = [0x7a4534, 0xb4713c, 0xe2a052, 0xf0bd77, 0xfbdfa8];
/** What is under a deck, behind a gate, inside a shed. */
export const GLOOM = [0x1f2744, 0x2b3453, 0x3b4665] as const;

/** The seven-pixel face blown up for walls that are read from a boat. With a shadow it stands off the wall. */
export const lettering = (b: Bitmap, cx: number, y: number, text: string, scale: number, rgb: number, shadow = -1, mat: number = MAT.solid): void => {
  for (const drop of shadow < 0 ? [0] : [1, 0]) {
    let x = Math.round(cx - (textWidth(BIG, text) * scale) / 2);
    for (const ch of text) {
      const g = BIG.glyphs[ch]!;
      g.forEach((row, j) => [...row].forEach((on, i) => {
        if (on === '#') b.rect(x + i * scale + drop, y + j * scale + drop, scale, scale, drop ? shadow : rgb, drop ? MAT.solid : mat);
      }));
      x += (g[0]!.length + 1) * scale;
    }
  }
};

/** Lying boards, four rows each. */
export const clapboard = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp): void => {
  b.rect(x, y, w, h, r[2]);
  const line = mix(r[2], r[1], 0.55);
  for (let j = 3; j < h; j += 4) b.hline(x, y + j, w, line);
  b.vline(x, y, h, r[4]).vline(x + 1, y, h, r[3]).vline(x + w - 1, y, h, r[1]);
};

/** Standing boards with a batten over every joint. */
export const battens = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp, pitch = 6): void => {
  b.rect(x, y, w, h, r[2]);
  const line = mix(r[2], r[1], 0.6);
  for (let i = pitch - 1; i < w; i += pitch) b.vline(x + i, y, h, line).vline(x + i + 1, y, h, r[3]);
};

/** An opening with a flat arch on top; `rise` is the height of the arch. */
export const arch = (b: Bitmap, x: number, y: number, w: number, h: number, rise: number, rgb: number | ((i: number, j: number) => number), mat: number = MAT.solid): void => {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5 - w / 2) / (w / 2);
      if (j < rise && j + 0.5 < rise * (1 - Math.sqrt(1 - u * u))) continue;
      b.px(x + i, y + j, typeof rgb === 'number' ? rgb : rgb(i, j), mat);
    }
  }
};

/** A pitched roof seen from its gable end: boards along the edge, sky above. */
export const gable = (b: Bitmap, x: number, top: number, w: number, foot: number, board: Ramp): void => {
  const m = x + w / 2;
  for (const [d, c] of [[0, board[3]], [1, board[2]], [2, board[1]]] as const) {
    b.line(m - 1, top + d, x, foot + d, c).line(m, top + d, x + w - 1, foot + d, mix(c, board[1], 0.4));
  }
};

/** Piles and braces under a deck, and what glints between them. */
export const stilts = (b: Bitmap, x: number, y: number, w: number, h: number, pitch: number): void => {
  b.rect(x, y, w, h, GLOOM[0]).dither(x, y + h - 6, w, 6, GLOOM[1], 6);
  for (let i = 0; i + pitch <= w; i += pitch) b.line(x + i + 2, y + h - 2, x + i + pitch, y + 2, GLOOM[2]).line(x + i + 2, y + 2, x + i + pitch, y + h - 2, GLOOM[1]);
  for (let i = 0; i < w; i += pitch) b.rect(x + i, y, 4, h, DRIFT[1]).vline(x + i, y, h, DRIFT[3]).vline(x + i + 3, y, h, DRIFT[0]).rect(x + i, y + h - 4, 4, 4, mix(DRIFT[0], SEA[0], 0.5));
};

/** A trap for crabs: a round cage of net on iron hoops, with its float. */
export const pot = (b: Bitmap, x: number, y: number, float = -1): void => {
  b.rect(x, y, 13, 7, 0x4b5872);
  for (let i = 1; i < 12; i += 2) {
    b.px(x + i, y + 2, 0x8492a4);
    b.px(x + i + 1, y + 4, 0x8492a4);
  }
  b.hline(x, y, 13, 0xc1b48e).hline(x, y + 6, 13, 0x2f3855).vline(x, y + 1, 5, 0xa3977c).vline(x + 12, y + 1, 5, 0x3a4462).vline(x + 6, y + 1, 5, 0x6d7586);
  if (float >= 0) b.rect(x + 4, y + 2, 5, 3, float).hline(x + 4, y + 2, 5, mix(float, C.paper, 0.5)).vline(x + 6, y + 2, 3, C.paper);
};

/** A boiled crab, nine by six. */
export const smallCrab = (b: Bitmap, x: number, y: number): void => {
  b.art(x, y, ['R.......R', 'rR.....Rr', '.r.lRl.r.', '..RRRRr..', '.rRRRRrr.', 'r.r...r.r'], { R: CRAB[2], r: CRAB[1], l: CRAB[4] });
};

/** The crab of the sign: a wide shell, eyes on stalks, two claws held up. `s` is half the width of its shell, `ground` what is seen between its fingers. */
export const bigCrab = (b: Bitmap, cx: number, cy: number, s: number, ground: number): void => {
  const [deep, low, mid, high, light] = CRAB;
  const legs = [[0.75, 0.2, 1.45, 0.45, 1.6, 0.95], [0.65, 0.4, 1.2, 0.8, 1.25, 1.25], [0.45, 0.5, 0.8, 1.0, 0.8, 1.4]] as const;
  for (const side of [-1, 1]) {
    const X = (u: number): number => cx + side * u * s;
    const Y = (v: number): number => cy + v * s;
    for (const [x0, y0, x1, y1, x2, y2] of legs) {
      for (const d of [0, 1]) b.line(X(x0), Y(y0) + d, X(x1), Y(y1) + d, d ? low : mid).line(X(x1) + d * side, Y(y1), X(x2), Y(y2), low);
    }
    for (const d of [0, 1, 2]) b.line(X(0.7), Y(-0.1) + d, X(1.25), Y(-0.45) + d, d === 2 ? low : mid).line(X(1.25) + d, Y(-0.45), X(1.2) + d, Y(-0.8), d === 2 ? low : mid);
    // Claw: a fat thumb, a finger, and air between them.
    b.oval(X(1.12), Y(-1.12), s * 0.42, s * 0.5, mid).oval(X(1.12) - 1, Y(-1.1), s * 0.26, s * 0.3, high);
    b.poly([[X(1.0), Y(-0.95)], [X(0.72), Y(-1.75)], [X(1.16), Y(-1.8)]], ground);
    b.line(X(0.25), Y(-0.5), X(0.3), Y(-0.85), mid).rect(Math.round(X(0.3)) - 1, Math.round(Y(-0.95)) - 1, 2, 2, deep);
  }
  b.oval(cx, cy, s, s * 0.62, low).oval(cx - 0.5, cy - 1, s - 1, s * 0.55, mid).oval(cx - s * 0.15, cy - s * 0.2, s * 0.66, s * 0.27, high);
  b.hline(cx - s * 0.5, cy - s * 0.38, s * 0.55, light);
  b.hline(cx - s * 0.25, cy + s * 0.32, s * 0.5, deep);
};

/** A gull that has nowhere to go: thirteen by nine, its feet on the last row. */
export const gull = (b: Bitmap, x: number, y: number, flip = false): void => {
  const rows = ['.........WW..', '........WWkWy', '........WWWWo', '.lllllWWWWW..', 'llllllllWWW..', 'kkdlllllWW...', '.kkddWWWW....', '.....o.o.....', '.....o.o.....'];
  b.art(x, y, flip ? rows.map((r) => [...r].reverse().join('')) : rows, { W: 0xfbf4e6, l: 0xaab6ce, d: 0x7f8db0, k: 0x2c3452, y: C.taxi, o: 0xe58a48 });
};

/** A pelican at rest, all beak: seventeen by seventeen, feet on the last row. */
export const pelican = (b: Bitmap, x: number, y: number): void => {
  b.art(x, y, [
    '.....WWW.........', '....WWWWW........', '....WWkWWyyy.....', '....WWWWyyyyyyy..', '.....WWooyyyyyyyy', '.....WW.ooooooy..', '....WWW...ooo....', '....WWW..........', '.bbbWWWW.........', 'bBBBBWWWW........',
    'bBBBBBWWW........', 'kBBbBBBWW........', 'kkBBbbBW.........', '.kkkbbBb.........', '....bbb..........', '....o.o..........', '....o.o..........',
  ], { W: 0xf6ecd8, B: 0x9d8c8c, b: 0x74677a, k: 0x3a3a58, y: 0xf0b85c, o: 0xd9854a });
};

export const rope = (b: Bitmap, x0: number, y0: number, x1: number, y1: number, sag: number, rgb: number = R.sand[2]): void => {
  const n = Math.max(1, Math.abs(x1 - x0));
  let last = y0;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const y = Math.round(y0 + (y1 - y0) * u + sag * 4 * u * (1 - u));
    b.vline(x0 + (x1 > x0 ? i : -i), Math.min(y, last), Math.max(1, Math.abs(y - last)), rgb);
    last = y;
  }
};

/** Warm bulbs on a drooping wire. */
export const bulbs = (b: Bitmap, x0: number, y0: number, x1: number, y1: number, sag: number, pitch = 6): void => {
  rope(b, x0, y0, x1, y1, sag, 0x3a4463);
  for (let x = x0 + (pitch >> 1); x < x1; x += pitch) {
    const u = (x - x0) / (x1 - x0);
    b.rect(x, Math.round(y0 + (y1 - y0) * u + sag * 4 * u * (1 - u)) + 1, 2, 2, 0xffe2a0, MAT.glow);
  }
};

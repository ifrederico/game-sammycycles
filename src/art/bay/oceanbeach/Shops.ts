import { type Bitmap, MAT, mix } from '../../Bitmap.ts';
import { PALE, ROOM, awning, blinds, bust, curtains, frontDoor, glass, label, ledge, shade } from '../../BlockArt.ts';
import { BIG, TINY } from '../../Font.ts';
import { C, R, ramp, type Ramp } from '../../Palette.ts';
import type { House } from '../Pack.ts';
import { CREAM, EAVES, LOT_W as W, RAIL, SHINGLE, box, panes, stucco, through, tiles } from './Kit.ts';
import { boardUp } from './Lots.ts';

/** Shops have the same width as everybody else, and somebody lives above. */
const TOP = 18;
const H = EAVES + TOP;
/** Row where the shop begins. */
const SHOP = H - 47;

const RED = ramp(0xc4553f);
const NAVY = ramp(0x3f5f8c);
const GOLD = ramp(0xe6b548);
const TEAL = ramp(0x3f8f94);
const PINK = ramp(0xd8607c);

/** Two windows over the shop. Each pair of curtains tells of somebody else. */
const upstairs = (b: Bitmap, r: Ramp, bar: number, kind: number): void => {
  for (const [i, x] of [9, 41].entries()) {
    through(b, x, 27, 22, 25, kind === 1 ? 'low' : kind === 2 ? 'step' : 'flat', CREAM, 2, (t) => {
      panes(t, 2, 2, bar, 25 + i, PALE);
      if ((i + kind) % 3 === 0) curtains(t, 0, 0, 22, 25, C.paper, 0xd9cdc4);
      else if ((i + kind) % 3 === 1) shade(t, 0, 0, 22, 9, 0xf0dfb8, 0xc9ab86);
      else blinds(t, 0, 0, 22, 11, 0xf3e6cc, 0xc8b8ac);
    });
    ledge(b, x - 3, 52, 28, 2, CREAM, r[1]);
  }
};

/** Board over the shop, with room for a word. */
const sign = (b: Bitmap, c: Ramp, text: string, ink = 0xfff3d9, x = 0, w = W): void => {
  b.rect(0, SHOP, W, 12, c[1]).rect(0, SHOP + 1, W, 10, c[2]).hline(0, SHOP, W, c[4]).hline(0, SHOP + 11, W, c[0]);
  label(b, x, SHOP + 3, w, text, ink, BIG);
};

/** Shop window from the sign down to the sill. */
const pane = (b: Bitmap, x: number, w: number, frame: Ramp, y = SHOP + 14, h = 24): void => {
  b.rect(x - 2, y - 2, w + 4, h + 4, frame[2]).hline(x - 2, y - 2, w + 4, frame[4]).vline(x - 2, y - 2, h + 4, frame[3]).vline(x + w + 1, y - 2, h + 4, frame[1]);
  glass(b, x, y, w, h, 28, ROOM, x, y, 14);
  b.hline(x - 2, y + h + 1, w + 4, frame[1]);
};

/** A straw hat with a ribbon, seen from the front: `w` pixels from brim to brim. */
const hat = (b: Bitmap, cx: number, y: number, w: number, ribbon: number, straw = 0xf0c868): void => {
  const half = Math.round(w * 0.25);
  const brim = y + Math.round(w * 0.28);
  const [dark, light] = [mix(straw, 0x7a4a3c, 0.4), mix(straw, 0xfff6d8, 0.7)];
  b.oval(cx, brim + 1, w / 2, Math.max(1.4, w * 0.075), dark).oval(cx, brim, w / 2, Math.max(1.4, w * 0.07), straw);
  for (let i = -half; i < half; i++) {
    const top = y + Math.round(half * 0.8 * (1 - Math.sqrt(1 - ((i + 0.5) / half) ** 2)));
    b.vline(Math.round(cx) + i, top, brim - top, i < 0 ? straw : mix(straw, dark, i / half / 2)).rect(Math.round(cx) + i, top, 1, 1, light);
  }
  const band = Math.max(1, Math.round(w * 0.1));
  b.rect(Math.round(cx) - half, brim - band, half * 2, band, ribbon);
  if (w > 20) for (let x = Math.round(cx - w / 2) + 4; x < cx + w / 2 - 4; x += 4) b.rect(x, brim, 2, 1, light);
};

/** For the days without waves. */
const hats = (b: Bitmap, r: Ramp): void => {
  box(b, r, TOP);
  b.rect(0, TOP, W, 4, CREAM[2]).hline(0, TOP, W, CREAM[4]).hline(0, TOP + 3, W, CREAM[1]);
  // One on the roof, for somebody very tall.
  hat(b, 36, 0, 50, 0xd9583f);
  upstairs(b, r, 0x5a7a86, 2);
  sign(b, TEAL, 'SUN HATS');
  pane(b, 5, 24, CREAM);
  hat(b, 11.5, SHOP + 17, 11, 0x4f7fb0);
  hat(b, 22.5, SHOP + 17, 11, 0xd9583f, 0xfff0c8);
  hat(b, 17, SHOP + 28, 13, 0x3f8f94, 0xe9a95a);
  frontDoor(b, 33, H, TEAL, 27, 'glass');
  // A tree full of them stands outside.
  b.rect(61, H - 30, 2, 30, SHINGLE[2]).vline(61, H - 30, 30, SHINGLE[4]).rect(57, H - 2, 10, 2, SHINGLE[1]);
  hat(b, 62, H - 33, 13, 0xd9583f);
  hat(b, 57, H - 24, 11, 0x3f8f94, 0xfff0c8);
  hat(b, 67, H - 17, 11, 0x7a3b6c, 0xe9a95a);
  hat(b, 57, H - 10, 11, 0xd9583f);
};

const surf = (b: Bitmap, r: Ramp): void => {
  box(b, r, TOP);
  b.rect(0, TOP, W, 4, CREAM[2]).hline(0, TOP, W, CREAM[4]).hline(0, TOP + 3, W, CREAM[1]);
  // A board on the roof that can be seen from the water.
  for (let i = 0; i < 58; i++) {
    const half = Math.round(5 * Math.sqrt(Math.max(0, 1 - Math.abs(i / 29 - 1) ** 3)));
    b.vline(7 + i, 9 - half, half * 2, 0xf3b93f).rect(7 + i, 9 - half, 1, 1, 0xffe9ab).rect(7 + i, 8 + half, 1, 1, 0xc98a34);
    if (half > 3) b.rect(7 + i, 8, 1, 2, 0xd9583f);
  }
  for (const x of [20, 50]) b.rect(x, 14, 2, 4, RAIL[2]);
  upstairs(b, r, 0x5a7a86, 0);
  sign(b, NAVY, 'SURFBOARDS');
  pane(b, 5, 24, CREAM);
  for (const [x, c, s, t] of [[10, 0xe8847a, 0xfff3d9, 20], [18, 0x7cc3a6, 0x3f5f8c, 22], [25, 0xf0dfae, 0xd9583f, 19]] as const) boardUp(b, x, SHOP + 38, t, ramp(c), s);
  frontDoor(b, 33, H, NAVY, 27, 'glass');
  // The best ones stand outside.
  boardUp(b, 52, H - 1, 33, ramp(0xf0b94f), 0xd9583f, 1);
  boardUp(b, 60, H - 1, 29, ramp(0x6cb8c0), 0xfff3d9, 1);
  boardUp(b, 67, H - 1, 32, ramp(0xe8715a), 0xf6d98c, 0);
};

/** A stepped parapet, with room for something good to eat the size of a door. */
const parapet = (b: Bitmap, r: Ramp): void => {
  box(b, r, TOP);
  b.rect(20, 5, 32, 14, r[2]).rect(20, 5, 2, 14, r[3]).rect(18, 4, 36, 2, CREAM[3]).rect(0, TOP - 1, 20, 3, CREAM[2]).rect(52, TOP - 1, 20, 3, CREAM[2]).hline(0, TOP - 1, 19, CREAM[4]).hline(53, TOP - 1, 19, CREAM[4]);
};

const donuts = (b: Bitmap, r: Ramp): void => {
  parapet(b, r);
  b.oval(36, 9, 11, 9, 0xb0703f).oval(36, 8.5, 10.5, 8.5, 0xe0a45c).oval(36, 8, 9.5, 7.5, 0xf08aa4).oval(34, 5.5, 5, 2.6, 0xfab4c0).oval(36, 9, 3.6, 3, 0xb0703f).oval(36, 9.5, 2.8, 2.3, r[1]);
  for (const [x, y, c] of [[30, 6, 0xfff3d9], [41, 5, 0xf3c04c], [43, 9, 0x5fa58a], [29, 10, 0x4f7fb0], [36, 3, 0x4f7fb0], [32, 13, 0xf3c04c], [39, 13, 0xfff3d9]] as const) b.rect(x, y, 2, 1, c);
  upstairs(b, r, 0x7a4f44, 0);
  sign(b, PINK, 'DONUTS');
  awning(b, 2, SHOP + 12, 46, 8, PINK, CREAM, 6);
  pane(b, 5, 40, SHINGLE, SHOP + 22, 16);
  // Two shelves of them, each with another icing.
  for (const [i, c] of [0xf08aa4, 0x7a4a3c, 0xfff3d9, 0xf3c04c, 0x8ccfcf, 0xf08aa4, 0x7a4a3c, 0xf3c04c].entries()) {
    const [x, y] = [7 + (i % 4) * 9, SHOP + 23 + Math.floor(i / 4) * 8];
    b.art(x, y, ['.iiiii.', 'iiidiii', 'ooooooo', '.ooooo.'], { i: c, d: 0x3a4966, o: 0xd99a55 });
  }
  b.hline(5, SHOP + 29, 40, SHINGLE[3]).hline(5, SHOP + 37, 40, SHINGLE[3]);
  frontDoor(b, 53, H, PINK, 27, 'glass');
};

const cafe = (b: Bitmap, r: Ramp): void => {
  parapet(b, r);
  b.art(28, 1, ['..ccccccccccc..', '.cttttttttttcc.', 'cttttttttttttcd', 'cttttyyyyttttcd', 'cttttyyyyttttcd', '.ctttyyyytttcd.', '.cttttttttttcd.', '.cttttttttttcd.', '.cttttttttttcd.', '.cttttttttttcd.', '.cccccccccccdd.'], { c: 0xb0703f, t: 0xf0c883, y: 0xfff0b8, d: 0x86503a });
  upstairs(b, r, 0x7a4f44, 1);
  sign(b, ramp(0x7a4a3c), 'TOAST');
  awning(b, 2, SHOP + 12, 46, 8, RED, CREAM, 6);
  pane(b, 5, 40, SHINGLE, SHOP + 22, 16);
  label(b, 5, SHOP + 23, 40, 'COFFEE', 0xfff3d9, TINY);
  // Cups in the window, and a loaf that is still warm.
  for (const x of [8, 18]) b.art(x, SHOP + 31, ['wwwww.', 'wwwwww', 'wwwww.', '.www..'], { w: 0xfff3d9 }).vline(x + 1, SHOP + 29, 1, 0xd3dde6).vline(x + 3, SHOP + 28, 2, 0xd3dde6);
  b.art(29, SHOP + 31, ['.oooooooooo.', 'oOoooOoooOoo', 'oooooooooooo', 'rrrrrrrrrrrr'], { o: 0xd98a4a, O: 0xf4c07c, r: 0x9a5c3c });
  frontDoor(b, 53, H, RED, 27, 'glass');
};

const noodles = (b: Bitmap, r: Ramp, fish: boolean): void => {
  box(b, r, TOP);
  tiles(b, 0, TOP - 4, W, 10, fish ? [0x2b3350, 0x3b4a70, 0x51658f, 0x7288ab, 0xa9bcd0] : [0x2c5560, 0x37706f, 0x4b8a83, 0x69a294, 0x9cc6ae]);
  upstairs(b, r, fish ? 0x3f5f8c : 0x7a3b3c, fish ? 0 : 2);
  sign(b, fish ? NAVY : RED, fish ? 'SUSHI' : 'NOODLES', 0xffe2a0, 12, 60);
  // A bowl with steam, or a slice of salmon on its rice: nobody needs to read the word.
  b.rect(1, SHOP - 5, 17, 18, CREAM[2]).hline(1, SHOP - 5, 17, CREAM[4]).hline(1, SHOP + 12, 17, CREAM[0]);
  if (fish) b.art(2, SHOP - 2, ['...ssssssss....', '.sssSssSsssss..', 'sssSssSssSsssss', 'ssSssSssSssSsss', 'oosoosnnnoosooo', 'wwwwwwnnnwwwwww', 'wWwwwwnnnwwwwWw', 'wwwwWwnnnwwwwww', '.wwwwwnnnwwwwd.', '..ddddnnndddd..'], { s: 0xef7f4e, S: 0xfac49a, o: 0xc9583a, w: 0xfffaea, W: 0xe6dccb, d: 0xc8b8ac, n: 0x24404a });
  else b.art(3, SHOP - 4, ['..s...s...kk.', '...s...s.kk..', '..s...s.kk...', '.......kk....', '.yYyYyYkyYyY.', 'yYyYyYyYyYyYy', 'bbbbbbbbbbbbb', '.bBwwbwwbwwb.', '..bBbbbbbbb..', '...bbbbbbb...', '....bbbbb....'], { s: 0x9aa4b8, y: 0xe0a83c, Y: 0xf6d98c, b: 0x3b5f94, B: 0x6d92bd, w: 0xfff3d9, k: 0x7a3b3c });
  pane(b, 5, 42, R.teal, SHOP + 15, 21);
  // Three people at the counter: two of them know each other.
  bust(b, 13, SHOP + 34, 13, { shirt: 0x5b83b8, hair: 0x4b3540, style: 'long' });
  bust(b, 25, SHOP + 34, 12, { shirt: 0xe0a13c, hair: 0x8a5a44, left: true, skin: [0xe3a877, 0xb87c58, 0xd9806a] });
  bust(b, 38, SHOP + 34, 13, { shirt: 0x7a9a5c, hair: 0x2f3956, glasses: true, skin: [0x9c6448, 0x74463a, 0xa9574a] });
  b.rect(5, SHOP + 34, 42, 2, 0x8a5a44).hline(5, SHOP + 34, 42, 0xb98a5c);
  for (const x of [12, 40]) b.oval(x, SHOP + 18, 3, 3, 0xe8674a, MAT.glow).rect(x - 1, SHOP + 17, 1, 2, 0xf7a56e, MAT.glow);
  // Curtains over the door say that it is open.
  frontDoor(b, 53, H, SHINGLE, 27, 'glass', 14, 30);
  for (let i = 0; i < 3; i++) b.rect(54 + i * 4, H - 29, 4, 10, fish ? 0xc4553f : 0x3b5f94).vline(54 + i * 4, H - 29, 10, fish ? 0xe08a72 : 0x6d92bd).rect(55 + i * 4, H - 25, 2, 2, 0xfff3d9);
};

const chowder = (b: Bitmap, r: Ramp, lemons: boolean): void => {
  const roof = (x: number): number => TOP + 4 - Math.round(16 * (1 - Math.abs(x + 0.5 - W / 2) / (W / 2)));
  box(b, r, TOP + 4);
  // Shingles, and up there a fish that turns with the wind, or a lemon that does not.
  for (let x = 0; x < W; x++) {
    const y = roof(x);
    b.vline(x, y, TOP + 6 - y, r[2]).vline(x, y, 3, CREAM[2]).rect(x, y, 1, 1, CREAM[4]).rect(x, y + 3, 1, 1, r[1]);
  }
  for (let y = 12; y < SHOP; y += 5) for (let x = 0; x < W; x++) if (b.get(x, y) === r[2]) b.px(x, y, mix(r[2], r[1], 0.55));
  if (lemons) b.art(27, 0, ['.....yyyyyy.lll', '...yyYYyyyyyllL', '..yyYyyyyyyyylL', '.yyyyyyyyyyyyyy', 'gyyyyyyyyyyyyyg', '.gyyyyyyyyyyyg.', '...ggyyyyyygg..', '.....gggggg....'], { y: 0xf6d34a, Y: 0xfff2a8, g: 0xd39a34, l: 0x6fae6c, L: 0x4b8a5c });
  else b.vline(36, 0, 7, RAIL[2]).art(28, 0, ['....gggg...g', '..ggggggggGg', '.gkggggggGGg', '..gGGGGGG..g'], { g: 0xe6b548, G: 0xb98a45, k: 0x2b3350 });
  upstairs(b, r, 0x4a5f80, lemons ? 1 : 0);
  sign(b, lemons ? GOLD : ramp(0x3f7d86), lemons ? 'LEMONADE' : 'CHOWDER', lemons ? 0x7a3b3c : undefined);
  // A hatch with a counter: soup in a loaf, or a cold glass, handed out over the pavement.
  awning(b, 3, SHOP + 12, 46, 7, lemons ? GOLD : ramp(0x4f8fb0), CREAM, 5);
  b.rect(5, SHOP + 19, 42, 15, 0x3a4966).rect(5, SHOP + 19, 42, 2, 0x2a3552).rect(8, SHOP + 22, 12, 1, 0x8b9db6).rect(9, SHOP + 23, 2, 4, 0x8b9db6).rect(14, SHOP + 23, 3, 3, 0xc98a5c);
  bust(b, 27, SHOP + 34, 11, { shirt: lemons ? 0x5fa58a : 0xfff3d9, hair: 0x3a2c3c, style: lemons ? 'kerchief' : 'cap', hat: lemons ? 0xf0c868 : 0xfffaea, skin: [0xc98a5c, 0x9a6248, 0xc86a56] });
  if (lemons) {
    for (const x of [8, 36]) b.art(x, SHOP + 24, ['wwwwwww..', 'wiiiiiwww', 'wyyyyyw.w', 'wyYYyyw.w', 'wyYyyywww', 'wyyyyyw..', 'wyyyyyw..', 'wyyyyyw..', '.wwwww...', '.wwwww...'], { w: 0xe6f0f0, i: 0xb9d6dc, y: 0xf6d34a, Y: 0xfff2a8 });
  } else {
    for (const x of [8, 36]) b.art(x, SHOP + 29, ['..www...', '.wwwww..', 'oOOOOOo.', 'oooooooo', '.oooooo.'], { w: 0xfff3d9, o: 0xc9823f, O: 0xe8b068 });
  }
  b.rect(2, SHOP + 34, 48, 3, SHINGLE[3]).hline(2, SHOP + 34, 48, SHINGLE[4]).hline(2, SHOP + 37, 48, r[0]);
  for (let x = 5; x < 48; x += 6) b.vline(x, SHOP + 38, 6, r[1]);
  frontDoor(b, 54, H, lemons ? GOLD : ramp(0x3f7d86), 27, 'panel');
};

const BOW = [0xd9583f, 0xf0914f, 0xf3c04c, 0x5fa58a, 0x4f7fb0];

/** A lollipop with its swirl, and the stick down to `foot`. */
const lolly = (b: Bitmap, x: number, y: number, size: number, c: number, foot: number): void => {
  b.vline(x, y + size, foot - y - size, 0xfff3d9).oval(x + 0.5, y + 0.5, size + 0.5, size + 0.5, c).oval(x, y, size * 0.72, size * 0.72, 0xfff3d9).oval(x + 0.5, y + 0.5, size * 0.42, size * 0.42, c);
};

const candy = (b: Bitmap, r: Ramp): void => {
  box(b, r, TOP);
  // The arch over the roof is one long stick of candy.
  for (let x = 0; x < W; x++) {
    const d = (x + 0.5 - W / 2) / (W / 2);
    const y = 2 + Math.round(17 * d * d);
    b.vline(x, y, TOP + 6 - y, r[2]);
    for (let i = 0; i < 8; i++) {
      const c = (x + i) % 14 < 7 ? 0xd9485a : 0xfff8ea;
      b.rect(x, y + i, 1, 1, i === 0 ? mix(c, 0xffffff, 0.5) : i > 5 ? mix(c, 0x5a4468, 0.25) : c);
    }
    b.rect(x, y + 8, 1, 1, r[1]);
  }
  upstairs(b, r, 0x5a7a86, 2);
  sign(b, PINK, 'CANDY');
  pane(b, 5, 42, CREAM);
  lolly(b, 14, SHOP + 22, 6, 0xe8715a, SHOP + 38);
  lolly(b, 28, SHOP + 20, 5, 0x4f9fb0, SHOP + 38);
  // Two jars, and what is in them.
  for (const [k, x] of [18, 34].entries()) {
    b.rect(x, SHOP + 27, 11, 11, 0xdcecec).rect(x + 1, SHOP + 25, 9, 2, k ? 0x5fa58a : 0xd9485a);
    for (let i = 0; i < 12; i++) b.rect(x + 1 + (i % 4) * 2 + (Math.floor(i / 4) & 1), SHOP + 36 - Math.floor(i / 4) * 3, 2, 2, BOW[(i * 3 + k) % 5]!);
  }
  frontDoor(b, 53, H, ramp(0x7a5a9c), 27, 'glass');
  // Three more in a bucket, for the way home.
  for (const [x, y, c] of [[65, H - 19, 0x5fa58a], [69, H - 14, 0xe8715a]] as const) lolly(b, x, y, 3, c, H - 5);
  b.rect(63, H - 6, 8, 6, 0x8b9db6).hline(63, H - 6, 8, 0xc6dcda);
};

const kites = (b: Bitmap, r: Ramp): void => {
  box(b, r, TOP);
  // Rainbow along the parapet, in five flat stripes.
  for (let x = 0; x < W; x++) {
    const d = (x + 0.5 - W / 2) / (W / 2);
    const y = 2 + Math.round(17 * d * d);
    b.vline(x, y, TOP + 6 - y, r[2]);
    BOW.forEach((c, i) => b.rect(x, y + i * 2, 1, 2, c));
    b.rect(x, y, 1, 1, mix(BOW[0]!, 0xfff3d9, 0.4)).rect(x, y + 10, 1, 1, r[1]);
  }
  upstairs(b, r, 0x5a7a86, 1);
  sign(b, GOLD, 'KITES', 0x7a3b3c);
  pane(b, 5, 42, CREAM);
  b.poly([[14, SHOP + 15], [21, SHOP + 22], [14, SHOP + 33], [7, SHOP + 22]], 0xe8715a).poly([[14, SHOP + 15], [14, SHOP + 33], [7, SHOP + 22]], 0xf6a184);
  b.poly([[34, SHOP + 15], [46, SHOP + 26], [34, SHOP + 23], [23, SHOP + 26]], 0x4f9fb0).poly([[34, SHOP + 15], [34, SHOP + 23], [23, SHOP + 26]], 0x8ccfcf);
  for (let i = 0; i < 6; i++) b.rect(20 + i * 4, SHOP + 32 + (i % 2) * 2, 3, 2, BOW[i % 5]!);
  frontDoor(b, 53, H, ramp(0x4f7fb0), 27, 'glass');
  // Pinwheels in a bucket.
  b.rect(68, H - 14, 1, 10, RAIL[3]).rect(66, H - 17, 3, 3, 0xe8715a).rect(69, H - 14, 2, 3, 0xf3c04c).rect(66, H - 14, 2, 2, 0x4f9fb0).rect(66, H - 6, 6, 6, 0x8b9db6);
};

type Trade = (b: Bitmap, r: Ramp, second: boolean) => void;

const shop = (coats: readonly [number, number], shops: readonly [string, string], draw: Trade): House => ({ w: W, h: H, eaves: EAVES, walls: coats, shops, draw: (b, coat) => draw(b, stucco(coats[coat]!), coat === 1) });

/**
 * Each shop comes in two coats, and in the second one somebody else sells something else, so that two of a kind hardly ever meet.
 * The colours are close to those of the homes, but not the same: the street gives no house the colour of its neighbour, and that must not decide who opens here.
 */
export const SHOPS: Readonly<Record<string, House>> = {
  'ob-surf': shop([0x74bfae, 0xf4ead4], ['SURFBOARDS', 'SUN HATS'], (b, r, second) => (second ? hats : surf)(b, r)),
  'ob-cafe': shop([0xf4d478, 0x86b8de], ['TOAST', 'DONUTS'], (b, r, second) => (second ? donuts : cafe)(b, r)),
  'ob-noodles': shop([0xf2a877, 0xf2e8d6], ['NOODLES', 'SUSHI'], noodles),
  'ob-chowder': shop([0x7aaed6, 0xea8a7c], ['CHOWDER', 'LEMONADE'], chowder),
  'ob-kites': shop([0xf6eedc, 0xb8a2d0], ['KITES', 'CANDY'], (b, r, second) => (second ? candy : kites)(b, r)),
};

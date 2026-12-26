import { type Bitmap, MAT, mix } from '../../Bitmap.ts';
import { DEEP, PALE, curtains, ledge, shade } from '../../BlockArt.ts';
import { C, R, ramp, type Ramp } from '../../Palette.ts';
import type { House } from '../Pack.ts';
import {
  CREAM, DOORS, EAVES, LOT_W as W, PAINT as P, RAIL, SHINGLE, STEEL_BLUE, STOREY, TILE, balcony, belt, box, garage, panes, stucco, through, tiles, tunnel,
} from './Kit.ts';

/** Room for the gables over the edge of the roof. */
const RISE = 36;
const H = EAVES + RISE;
/** Row of the parapet and of the floor between garage and parlour. */
const TOP = RISE;
const MID = H - STOREY;

type Paint = (b: Bitmap, r: Ramp, door: Ramp, coat: number) => void;

const house = (coats: readonly number[], draw: Paint): House => ({
  w: W, h: H, eaves: EAVES, walls: coats, draw: (b, coat) => draw(b, stucco(coats[coat]!), DOORS[(coat * 2 + (coats[0]! % 5)) % DOORS.length]!, coat),
});

/** Fills the wall up to a line that is different in every column, and lays a coping of `thick` pixels on it. */
const gable = (b: Bitmap, r: Ramp, line: (x: number) => number, cap: Ramp, thick: number, x0 = 0, x1 = W): void => {
  for (let x = x0; x < x1; x++) {
    const y = Math.round(line(x));
    b.vline(x, y, TOP + 4 - y, x < 2 ? r[3] : x > W - 4 ? mix(r[2], r[1], 0.6) : r[2]);
    // Where the outline drops, the coping turns the corner with it.
    const low = Math.max(y, Math.round(line(Math.max(x0, x - 1))), Math.round(line(Math.min(x1 - 1, x + 1))));
    b.vline(x, y, Math.max(thick, low - y + 1), cap[2]).rect(x, y, 1, 1, cap[4]);
    b.px(x, Math.max(y + thick, low + 1), r[1]);
  }
};

/** Red tiles, bells and curves: half of the street believes it is in Spain. */
const mission: Paint = (b, r, door) => {
  box(b, r, TOP);
  gable(b, r, (x) => {
    const d = Math.abs(x + 0.5 - W / 2);
    if (d < 14) return 3 + 9 * (1 - Math.sqrt(1 - (d / 14) ** 2));
    if (d < 17) return 13;
    if (d < 28) return 13 + 14 * Math.sqrt(1 - ((28 - d) / 11) ** 2);
    return 28;
  }, TILE, 4);
  // A bell that has never been rung.
  through(b, 31, 12, 10, 13, 'round', CREAM, 1, (t) => {
    t.rect(0, 0, 10, 13, mix(r[0], C.navy, 0.3));
    t.art(2, 3, ['..yy..', '.yYyo.', '.yYyo.', 'yYyyoo', '..kk..'], { y: 0xe0b34a, Y: 0xffe9ab, o: 0xb98a45, k: 0x5b3c3f });
  });
  tiles(b, 4, 35, W - 8, 5);
  b.hline(4, 40, W - 8, r[1]);
  through(b, 20, 45, 32, 30, 'round', CREAM, 3, (t) => {
    panes(t, 4, 3, 0x7a4f44, 11, PALE);
    curtains(t, 0, 2, 32, 28, C.paper, 0xd9cdc4);
  });
  balcony(b, 15, 67, 42, 11);
  belt(b, MID, CREAM, r);
  garage(b, 6, 38, door, r, 'planks');
  tunnel(b, 51, 15, 36, 'round', r, CREAM, DOORS[1]!);
};

/** A ship that ran aground on the avenue. */
const liner: Paint = (b, r, _door, coat) => {
  const line = [ramp(0xc4553f), R.teal, ramp(0x4f6f9c), ramp(0xc4553f)][coat]!;
  // Funnel, mast and a railing for the captain.
  b.rect(12, 8, 13, 14, CREAM[2]).rect(12, 8, 3, 14, CREAM[4]).rect(22, 8, 3, 14, CREAM[1]).rect(12, 11, 13, 4, line[2]).rect(12, 11, 3, 4, line[3]).rect(22, 11, 3, 4, line[1]).hline(12, 8, 13, RAIL[1]);
  for (let x = 31; x < 68; x += 6) b.rect(x, 12, 2, 12, CREAM[1]).vline(x, 12, 12, CREAM[3]);
  b.rect(29, 11, 41, 2, CREAM[2]).hline(29, 11, 41, CREAM[4]).hline(29, 16, 41, CREAM[2]).hline(29, 20, 41, CREAM[1]);
  box(b, r, TOP);
  for (let x = 0; x < W; x++) {
    const d = Math.max(0, 11 - x, x - (W - 12));
    const y = 22 + Math.round(11 - Math.sqrt(Math.max(0, 121 - d * d)));
    b.vline(x, y, TOP - y, x < 5 ? r[3] : x > W - 7 ? r[1] : r[2]).vline(x, y, 2, CREAM[x < 40 ? 4 : 2]).rect(x, y + 2, 1, 1, r[1]);
  }
  for (const y of [29, 33, 37]) b.hline(0, y, W, line[2]).hline(0, y + 1, W, r[1]);
  // The bridge: one long window that runs around the corner.
  b.rect(0, 43, 50, 25, CREAM[2]).hline(0, 43, 50, CREAM[4]).hline(0, 67, 50, CREAM[1]).vline(49, 44, 24, CREAM[1]);
  through(b, 0, 46, 47, 19, 'flat', CREAM, 0, (t) => panes(t, 4, 4, STEEL_BLUE[1], 5, PALE));
  b.vline(12, 46, 19, CREAM[2]).vline(13, 46, 19, CREAM[1]);
  b.hline(0, 68, 50, r[1]);
  // A porthole for the bathroom.
  b.oval(60, 56, 7, 7, CREAM[2]).ring(60, 56, 7, 1, CREAM[4]).oval(60, 56, 5, 5, line[1]).oval(60, 56, 4, 4, PALE[1], MAT.window + 9).rect(57, 54, 3, 2, PALE[3], MAT.window + 9);
  for (const y of [72, 75, 78]) b.hline(0, y, W, line[2]).hline(0, y + 1, W, mix(r[2], r[1], 0.7));
  garage(b, 6, 38, STEEL_BLUE, r, 'ribs');
  tunnel(b, 51, 15, 36, 'low', r, CREAM, line);
};

/** The witch has moved to the seaside. */
const story: Paint = (b, r, door) => {
  const left = (x: number): number => 3 + (25 - x) * 1.18;
  const right = (x: number): number => 3 + 45 * (1 - (1 - (x - 25) / 47) ** 1.75);
  const roof = (x: number): number => Math.round(x < 25 ? left(x) : right(x));
  // A chimney that leans a little.
  for (let y = 4; y < 40; y++) {
    const x = 54 + Math.round((40 - y) * 0.08);
    b.rect(x, y, 10, 1, y % 4 === 0 ? 0x9b6a5c : R.brick[2]).rect(x, y, 1, 1, R.brick[3]).rect(x + 7, y, 3, 1, R.brick[1]);
  }
  b.rect(55, 2, 14, 3, R.brick[3]).hline(55, 4, 14, R.brick[0]).rect(59, 0, 5, 2, R.terracotta[1]);
  box(b, r, 48);
  for (let x = 0; x < W; x++) {
    const y = roof(x);
    b.vline(x, y + 4, Math.max(0, 50 - y), x < 2 ? r[3] : x > W - 4 ? r[1] : r[2]);
  }
  // Beams in the gable, before the roof covers their ends.
  const wood = SHINGLE[0];
  b.rect(6, 38, 45, 3, wood).hline(6, 38, 45, SHINGLE[2]);
  b.rect(24, 12, 3, 27, wood).vline(24, 12, 27, SHINGLE[2]);
  b.line(13, 37, 23, 24, wood).line(14, 37, 24, 24, wood).line(37, 37, 27, 24, wood).line(38, 37, 28, 24, wood);
  // Shingles like waves, thicker at the eaves.
  for (let x = 0; x < W; x++) {
    const y = roof(x);
    const thick = 7 + (x > 40 ? Math.min(3, (x - 40) >> 3) : 0);
    for (let j = 0; j < thick; j++) {
      const wave = Math.round(Math.sin(x * 0.45) * 0.9);
      const k = (y + j + wave + 200) % 4;
      b.px(x, y + j, j === 0 ? SHINGLE[4] : j >= thick - 1 ? SHINGLE[0] : k === 0 ? SHINGLE[1] : k === 1 ? SHINGLE[3] : SHINGLE[2]);
    }
    b.vline(x, y + thick, 2, r[1]);
  }
  // Leaded glass in a pointed window.
  through(b, 13, 46, 26, 28, 'low', CREAM, 3, (t) => {
    panes(t, 1, 1, 0, 13, DEEP);
    for (let j = 0; j < t.h; j++) for (let i = 0; i < t.w; i++) if ((i + j) % 7 === 0 || (i - j + 70) % 7 === 0) t.px(i, j, 0x9fb4b8);
    t.vline(12, 0, 28, CREAM[1]).vline(13, 0, 28, CREAM[2]);
  });
  // Shutters with a heart-sized hole, and something in flower.
  for (const x of [3, 43]) {
    b.rect(x, 50, 6, 24, door[2]).vline(x, 50, 24, door[3]).vline(x + 5, 50, 24, door[1]).hline(x, 73, 6, door[0]).rect(x + 2, 55, 2, 2, door[0]);
    for (let y = 60; y < 72; y += 3) b.hline(x + 1, y, 4, door[1]);
  }
  b.rect(11, 75, 30, 4, SHINGLE[1]).hline(11, 75, 30, SHINGLE[3]);
  for (let x = 12; x < 40; x += 2) b.rect(x, 72 + (x % 3), 2, 3, x % 4 ? C.park : C.mint).rect(x, 72 + (x % 3), 1, 1, x % 6 ? C.pink : C.taxi);
  belt(b, MID, SHINGLE, r);
  garage(b, 6, 38, SHINGLE, r, 'planks');
  tunnel(b, 51, 15, 36, 'point', r, CREAM, door);
};

/** Nobody has ever laid siege to it. */
const castle: Paint = (b, r, door, coat) => {
  const flag = [C.red, C.taxi, 0x3f8f94, C.red][coat]!;
  const merlon = (x: number, y: number, w: number, h: number): void => {
    b.rect(x, y, w, h, r[2]).hline(x, y, w, r[4]).hline(x, y + 1, w, r[3]).vline(x + w - 1, y + 1, h - 1, r[1]);
  };
  for (let x = 25; x < W; x += 10) merlon(x, 23, x > 60 ? W - x : 6, 9);
  box(b, r, 31);
  b.rect(22, 31, 50, 5, r[2]).hline(22, 31, 50, r[4]).hline(22, 36, 50, r[1]);
  for (let x = 25; x < W - 2; x += 5) b.rect(x, 37, 3, 3, r[1]).rect(x, 37, 1, 1, r[3]);
  // A round tower at the corner: it is lit where it faces the morning.
  const shades = [r[3], r[4], r[4], r[3], r[3], r[2], r[2], r[2], r[2], r[2], r[2], r[2], r[2], mix(r[2], r[1], 0.5), mix(r[2], r[1], 0.5), r[1], r[1], r[1], mix(r[1], r[0], 0.3), mix(r[1], r[0], 0.5)] as const;
  shades.forEach((c, i) => b.vline(2 + i, 18, MID - 18, c));
  b.vline(22, 34, MID - 34, r[1]).vline(23, 38, MID - 38, mix(r[2], r[1], 0.5));
  for (let i = 0; i < 24; i++) {
    const c = shades[Math.min(19, Math.max(0, Math.round((i / 23) * 19)))]!;
    b.vline(i, 11, 8, c);
    if (i % 7 < 4 && i < 24) b.vline(i, 6, 5, c).rect(i, 6, 1, 1, r[4]);
    b.rect(i, 18, 1, 1, i % 4 < 2 ? r[1] : r[0]).rect(i, 19, 1, 1, i % 4 < 2 ? r[1] : c);
  }
  for (const [x, y] of [[10, 26], [10, 58]] as const) b.rect(x - 1, y - 1, 5, 13, r[1]).rect(x, y, 3, 11, DEEP[0], MAT.window + 15).rect(x, y + 2, 1, 1, DEEP[3], MAT.window + 15).hline(x - 1, y + 12, 5, r[4]);
  // A pennant, as if the owner were at home.
  b.vline(12, 0, 7, RAIL[2]);
  b.art(13, 0, ['ff......', 'ffffff..', 'ffffffff', 'ffff....'], { f: flag });
  through(b, 31, 45, 31, 29, 'point', CREAM, 3, (t) => {
    panes(t, 3, 1, CREAM[1], 17, DEEP);
    t.hline(0, 12, 31, CREAM[1]);
    for (const x of [5, 15, 25]) t.line(x - 4, 12, x, 6, CREAM[1]).line(x + 4, 12, x, 6, CREAM[1]);
  });
  ledge(b, 27, 74, 39, 3, CREAM, r[1]);
  belt(b, MID, [r[0], r[1], r[3], r[3], r[4]], r);
  // Corner stones.
  for (let y = MID + 6; y < H - 6; y += 10) b.rect(0, y, 5, 5, r[3]).hline(0, y + 5, 5, r[1]).rect(W - 4, y, 4, 5, r[2]).hline(W - 4, y + 5, 4, r[1]);
  garage(b, 7, 37, SHINGLE, r, 'planks');
  tunnel(b, 51, 15, 37, 'point', r, CREAM, door);
};

/** A column twisted like barley sugar. */
const barley = (b: Bitmap, x: number, y: number, h: number): void => {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < 4; i++) b.px(x + i, y + j, [CREAM[4], CREAM[2], CREAM[2], CREAM[0], CREAM[1]][(i + j) % 5]!);
  }
  b.rect(x - 1, y - 2, 6, 2, CREAM[3]).hline(x - 1, y, 6, CREAM[1]).rect(x - 1, y + h, 6, 2, CREAM[2]);
};

/** Three arches and a roof of tiles. */
const spanish: Paint = (b, r, door) => {
  b.rect(8, 7, 11, 18, r[2]).rect(8, 7, 2, 18, r[4]).rect(16, 7, 3, 18, r[1]).rect(10, 11, 6, 3, r[0]);
  tiles(b, 6, 4, 15, 4);
  box(b, r, TOP);
  // The roof comes forward and gets wider towards the eaves.
  for (let j = 0; j < 20; j += 5) tiles(b, Math.max(0, 9 - j / 1.6) | 0, 16 + j, W - 2 * (Math.max(0, 9 - j / 1.6) | 0), 5);
  b.hline(9, 15, W - 18, TILE[4]).hline(0, 36, W, TILE[0]).rect(0, 37, W, 2, r[1]);
  for (let x = 3; x < W; x += 8) b.rect(x, 37, 3, 3, SHINGLE[1]);
  for (const x of [8, 28, 48]) {
    through(b, x, 45, 16, 29, 'round', CREAM, 2, (t) => {
      panes(t, 2, 3, 0x6a4a48, 19, DEEP);
      if (x === 28) shade(t, 0, 0, 16, 9, 0xf0dfb8, 0xc9ab86);
    });
  }
  barley(b, 24, 53, 21);
  barley(b, 44, 53, 21);
  // Painted tiles under the sill.
  for (let i = 0; i < 60; i++) for (let j = 0; j < 5; j++) b.px(6 + i, 75 + j, j === 0 ? CREAM[4] : (i % 6 === 2 || i % 6 === 3) && j > 1 && j < 4 ? 0xf0b840 : (i + j) % 6 === 0 ? CREAM[2] : 0x3b6fa6);
  belt(b, MID + 1, CREAM, r);
  garage(b, 6, 38, door, r, 'arch', 32);
  tunnel(b, 51, 15, 36, 'round', r, CREAM, DOORS[4]!);
  b.rect(46, 91, 3, 5, 0xffe2a0, MAT.glow).hline(45, 90, 5, RAIL[1]).hline(46, 96, 3, RAIL[1]).vline(47, 87, 3, RAIL[1]);
};

/** The picture palace of its owner. */
const deco: Paint = (b, r, _door, coat) => {
  const g: Ramp = [0x8a5a3c, 0xbd853f, 0xe6b548, 0xf4cd72, 0xffebb0];
  const a = [R.teal, ramp(0x7a5a9a), ramp(0xc4553f), R.teal][coat]!;
  const top = (x: number): number => {
    const d = Math.abs(x + 0.5 - W / 2);
    return d < 7 ? 2 : d < 14 ? 8 : d < 22 ? 14 : d < 30 ? 20 : 26;
  };
  box(b, r, TOP);
  gable(b, r, top, CREAM, 2);
  // Fins run up through every step.
  for (const d of [7, 14, 22, 30]) {
    for (const x of [W / 2 - d, W / 2 + d - 2]) {
      const y = top(x + (x < W / 2 ? 1 : 0));
      b.rect(x, y, 2, TOP - y + 3, CREAM[2]).vline(x, y, TOP - y + 3, CREAM[4]).vline(x + 2, y + 3, TOP - y, r[1]);
    }
  }
  // Half a sun over the window.
  for (let j = 0; j < 14; j++) {
    for (let i = -13; i <= 13; i++) {
      const d = Math.hypot(i, 14 - j);
      if (d > 13.5) continue;
      const ray = Math.floor(((Math.atan2(14 - j, i) / Math.PI) * 9 + 18.5) % 2);
      b.px(36 + i, 17 + j, d < 5 ? g[4] : ray ? g[2] : a[2]);
    }
  }
  b.hline(22, 31, 28, g[1]);
  // Zigzag, the word for modern.
  b.rect(2, 34, W - 5, 8, a[1]);
  for (let x = 2; x < W - 3; x++) {
    const k = (x + 2) % 10;
    const y = k < 5 ? k : 9 - k;
    b.vline(x, 35 + y, 2, g[3]).rect(x, 37 + y, 1, 1, g[1]);
  }
  b.hline(2, 33, W - 5, CREAM[4]).hline(2, 42, W - 5, CREAM[1]).hline(0, 43, W, r[1]);
  through(b, 19, 47, 34, 28, 'step', CREAM, 3, (t) => {
    panes(t, 4, 1, a[1], 21, PALE);
    t.hline(0, 9, 34, a[1]).hline(0, 19, 34, a[1]);
  });
  for (const x of [7, 60]) for (let k = 0; k < 3; k++) b.rect(x + k * 2, 50 + k * 3, 1, 24 - k * 6, a[2]).rect(x + k * 2 + 1, 50 + k * 3, 1, 24 - k * 6, r[1]);
  belt(b, MID, CREAM, r);
  garage(b, 6, 38, a, r, 'ribs');
  tunnel(b, 51, 15, 36, 'step', r, CREAM, g);
};

/** More icing than cake: garlands, urns and a bay. */
const cake: Paint = (b, r, door) => {
  const s = CREAM;
  for (const x of [3, 60]) b.art(x, 11, ['...ws...', '..wwss..', '.wwwsss.', 'w.wwss.s', 'wwwwssss', '.wwwsss.', '..wwss..', '...ws...', '..wwss..'], { w: s[4], s: s[1] });
  box(b, r, TOP);
  // Balusters between two posts.
  b.rect(0, 20, W, 16, mix(r[1], r[0], 0.4));
  for (let x = 2; x < W; x += 5) b.rect(x, 23, 3, 9, s[2]).vline(x, 23, 9, s[4]).rect(x, 26, 1, 1, s[1]).rect(x + 2, 26, 1, 1, s[0]);
  for (const x of [2, 24, 38, 58]) if (x < 12 || x > 50) b.rect(x, 20, 11, 14, s[2]).vline(x, 20, 14, s[4]).vline(x + 10, 20, 14, s[1]);
  b.rect(0, 20, W, 3, s[2]).hline(0, 20, W, s[4]).hline(0, 22, W, s[1]);
  // The shield in the middle.
  b.oval(36, 22, 11, 9, s[2]).ring(36, 22, 10, 1, s[4]).oval(36, 22, 6, 5, r[3]).oval(36.5, 22.5, 4, 3, r[2]);
  ledge(b, 0, 32, W, 4, s, r[1]);
  // Garlands.
  for (const [x, w] of [[4, 21], [26, 20], [47, 21]] as const) {
    for (let i = 0; i < w; i++) {
      const y = 38 + Math.round(3.4 * (1 - ((i - (w - 1) / 2) / (w / 2)) ** 2));
      b.rect(x + i, y, 1, 1, s[4]).rect(x + i, y + 1, 1, 1, i % 3 ? s[2] : C.pink).rect(x + i, y + 2, 1, 1, r[1]);
    }
    b.rect(x - 1, 37, 2, 4, s[3]);
  }
  // A bay with three panes; its sides turn away from the street.
  const y = 46;
  b.rect(8, y, 56, 30, s[2]).hline(8, y, 56, s[4]).hline(8, y + 1, 56, s[4]).vline(8, y, 30, s[4]).rect(54, y + 2, 10, 28, s[1]);
  through(b, 11, y + 4, 8, 21, 'flat', s, 0, (t) => panes(t, 1, 2, s[1], 23, PALE));
  through(b, 22, y + 4, 29, 21, 'flat', s, 0, (t) => {
    panes(t, 1, 1, 0, 23, PALE);
    curtains(t, 0, 0, 29, 21, C.paper, 0xd9cdc4);
    t.hline(0, 5, 29, s[2]);
  });
  through(b, 54, y + 4, 7, 21, 'flat', s, 0, (t) => panes(t, 1, 2, s[0], 23, DEEP));
  b.hline(8, 74, 56, s[4]).hline(8, 75, 56, s[1]).rect(11, 76, 50, 2, s[1]).rect(15, 78, 42, 2, r[1]);
  belt(b, MID, s, r);
  garage(b, 6, 38, s, r, 'panes');
  tunnel(b, 51, 15, 36, 'low', r, s, door);
};

export const AVENUE: Readonly<Record<string, House>> = {
  'ob-mission': house([P.lemon, P.apricot, P.white, P.foam], mission),
  'ob-liner': house([P.sky, P.white, P.coral, P.foam], liner),
  'ob-story': house([P.sand, P.foam, P.lemon, P.sky], story),
  'ob-castle': house([P.foam, P.lilac, P.sand, P.apricot], castle),
  'ob-spanish': house([P.coral, P.sand, P.sky, P.lemon], spanish),
  'ob-deco': house([P.apricot, P.lemon, P.sky, P.lilac], deco),
  'ob-cake': house([P.lilac, P.sky, P.coral, P.foam], cake),
};

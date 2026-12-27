import type { Atlas } from '../../Atlas.ts';
import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { make } from '../../BlockArt.ts';
import { TINY, paintText } from '../../Font.ts';
import { C, R, type Ramp } from '../../Palette.ts';
import { Rng } from '../../../utils/Random.ts';
import { lion, choir } from './SeaLions.ts';
import { BLUE, BRICK, CRAB, DRIFT, NAVY, ORANGE, SAND, SEA, WHITE, arch, gull, lettering, pelican, pot } from './Tools.ts';

const RIPPLE = 0xe8d4d4;

/** Where a hull meets the water: broken light, and a dark line under it. */
const ripples = (b: Bitmap, x0: number, x1: number, y: number, seed: number): void => {
  const rng = new Rng(seed);
  for (let x = x0; x < x1;) {
    const w = rng.int(4, 9);
    b.hline(x, y, Math.min(w, x1 - x), RIPPLE);
    if (rng.chance(0.6)) b.hline(x + 3, y + 1, Math.min(w, x1 - x - 3), 0x8f9cc0);
    x += w + rng.int(2, 5);
  }
};

/** A hull drawn column by column: `sheer` lifts the bow and half as much the stern. */
const hull = (b: Bitmap, x0: number, w: number, mid: number, keel: number, sheer: number, r: Ramp, strake: number, boot: number): void => {
  for (let i = 0; i < w; i++) {
    const t = ((i + 0.5) / w) * 2 - 1;
    const top = Math.round(mid - sheer * t * t * (t > 0 ? 1 : 0.6));
    const bottom = Math.round(keel - Math.max(0, Math.abs(t) - 0.8) * (keel - mid) * 3.2);
    for (let y = top; y < bottom; y++) {
      const d = y - top;
      const c = d === 0 ? WHITE[4] : d === 1 ? strake : y >= keel - 3 ? boot : d < 5 ? r[3] : d < 9 ? r[2] : r[1];
      b.px(x0 + i, y, t > 0.8 && c === r[2] ? r[1] : c);
    }
  }
};

// ------------------------------------------------------------------------------------ the crab boats

const COATS: readonly (readonly [hull: Ramp, house: Ramp, roof: number, float: number])[] = [
  [BLUE, WHITE, NAVY[2], ORANGE[2]], [WHITE, ORANGE, NAVY[2], C.taxi], [ORANGE, WHITE, SEA[1], CRAB[2]], [NAVY, WHITE, CRAB[2], ORANGE[2]],
];

/** Pointed at both ends, as they build them where the first fishermen here came from. 76×66, afloat on its last rows. */
const boat = (b: Bitmap, coat: number): void => {
  const [r, house, roof, float] = COATS[coat]!;
  // Mast, boom and stays first; everything else stands in front of them.
  b.rect(46, 4, 2, 46, DRIFT[3]).vline(47, 4, 46, DRIFT[1]);
  b.line(46, 8, 5, 43, 0x6c6a88).line(47, 8, 73, 40, 0x6c6a88).line(47, 34, 24, 16, DRIFT[2]).line(47, 35, 24, 17, DRIFT[0]).line(24, 16, 20, 40, 0x6c6a88);
  b.rect(45, 1, 4, 3, 0xffe9b0, MAT.glow).hline(45, 0, 4, NAVY[0]);
  b.poly([[49, 9], [58, 12], [49, 15]], coat === 2 ? SEA[2] : CRAB[2]);
  hull(b, 1, 74, 50, 62, 9, r, coat === 1 ? BLUE[1] : WHITE[2], CRAB[1]);
  // Wheelhouse with a lamp lit.
  b.rect(27, 31, 19, 18, house[2]).vline(27, 31, 18, house[4]).rect(41, 31, 5, 18, house[1]);
  b.rect(25, 28, 23, 3, roof).hline(25, 28, 23, mix(roof, C.paper, 0.4));
  for (const x of [29, 35]) b.rect(x, 34, 5, 6, 0xffd994, MAT.window + 30 + coat).hline(x, 34, 5, 0xfff0c8, MAT.window + 30 + coat);
  b.rect(42, 34, 3, 6, 0x5d7b96, MAT.window + 30 + coat);
  // Pots stacked on the stern, buoys on the rail, somebody in oilskins at the bow.
  pot(b, 9, 41, float);
  pot(b, 13, 34, -1);
  pot(b, 11, 27, float);
  b.art(55, 34, ['.yyyy..', 'yyyyyy.', '.SSkS..', '.SSSS..', '.yyyyy.', 'yYyyyyS', 'yYyyy..', 'yYyyy..', '.yyyy..', '.nnnn..'], { y: 0xf0b83e, Y: 0xb98236, S: 0xe3a877, k: 0x2a2440, n: 0x3f5889 });
  for (const x of [22, 50, 64]) b.oval(x, 52, 2, 2.5, float);
  paintText(b, 60, 50, ['12', '7', '31', '9'][coat]!, coat === 1 ? NAVY[1] : WHITE[4], TINY);
  ripples(b, 5, 72, 62, 40 + coat);
};

/** A square-rigger that went round the Horn seventeen times and is allowed to rest now. */
const ship = (b: Bitmap): void => {
  const LINE = 0x5b5a7c;
  const deck = 122;
  const masts = [[58, 20, 0.86], [108, 8, 1], [158, 14, 0.94]] as const;
  // Stays from mast to mast and out to the bowsprit.
  for (const [x0, y0, x1, y1] of [[58, 22, 20, 112], [58, 50, 24, 114], [108, 10, 60, 62], [108, 44, 62, 104], [158, 16, 110, 60], [158, 48, 112, 104], [158, 16, 226, 98], [158, 44, 212, 104], [158, 70, 200, 108]] as const) b.line(x0, y0, x1, y1, LINE);
  b.poly([[186, 114], [228, 96], [229, 98], [190, 119]], SAND[1]).line(186, 113, 228, 95, SAND[3]);
  for (const [x, top, k] of masts) {
    // Shrouds: a fan of lines with ratlines across.
    for (const d of [-13, -8, 8, 13]) b.line(x, top + 38, x + d, deck, LINE);
    for (let y = top + 52; y < deck; y += 6) {
      const half = Math.round((13 * (y - top - 38)) / (deck - top - 38));
      b.hline(x - half, y, half * 2, 0x77759a);
    }
    b.rect(x - 2, top + 40, 4, deck - top - 40, SAND[2]).vline(x - 2, top + 40, deck - top - 40, SAND[4]).vline(x + 1, top + 40, deck - top - 40, SAND[0]);
    b.rect(x - 1, top, 2, 42, SAND[2]).vline(x, top, 42, SAND[0]).rect(x - 5, top + 40, 10, 2, DRIFT[1]);
    // Yards with their canvas rolled up tight.
    [[10, 26], [24, 34], [44, 42], [62, 48]].forEach(([dy, w]) => {
      const half = Math.round((w! * k) / 2);
      const y = top + dy!;
      b.hline(x - half - 2, y, half * 2 + 4, SAND[0]).rect(x - half, y + 1, half * 2, 3, WHITE[2]).hline(x - half, y + 1, half * 2, WHITE[4]).hline(x - half + 1, y + 4, half * 2 - 2, WHITE[1]);
      for (let i = -half + 5; i < half; i += 7) b.vline(x + i, y + 1, 4, SAND[1]);
    });
  }
  b.poly([[109, 1], [120, 3], [118, 5], [121, 8], [109, 7]], CRAB[2]);
  hull(b, 12, 184, 124, 146, 7, NAVY, SAND[2], CRAB[1]);
  b.rect(20, 118, 22, 6, WHITE[2]).hline(20, 118, 22, WHITE[4]).rect(76, 117, 20, 7, WHITE[2]).hline(75, 116, 22, SAND[2]).rect(126, 118, 18, 6, WHITE[2]).hline(125, 117, 20, SAND[2]);
  for (const x of [24, 32, 79, 86, 130, 137]) b.rect(x, 120, 4, 3, 0xffd994, MAT.window + 36);
  b.hline(22, 129, 160, WHITE[2]).hline(22, 130, 160, WHITE[1]);
  for (let x = 30; x < 180; x += 13) b.rect(x, 129, 4, 2, NAVY[0]);
  ripples(b, 14, 194, 146, 77);
};

/** The lighthouse that could swim. */
const lightship = (b: Bitmap): void => {
  b.line(30, 6, 4, 46, 0x6c6a88).line(30, 6, 78, 6, 0x6c6a88).line(78, 6, 106, 42, 0x6c6a88);
  for (const x of [29, 77]) {
    b.rect(x, 4, 3, 44, SAND[2]).vline(x, 4, 44, SAND[4]).vline(x + 2, 4, 44, SAND[0]);
    b.rect(x - 3, 8, 9, 8, NAVY[1]).rect(x - 2, 10, 7, 4, 0xffe9b0, MAT.glow).hline(x - 3, 7, 9, NAVY[3]);
  }
  b.rect(47, 22, 12, 20, SAND[2]).vline(47, 22, 20, SAND[4]).rect(55, 22, 4, 20, SAND[1]).rect(46, 20, 14, 5, NAVY[1]);
  b.rect(24, 36, 62, 12, WHITE[2]).hline(22, 35, 66, WHITE[4]).hline(24, 47, 62, WHITE[1]).rect(80, 37, 6, 11, WHITE[1]);
  for (let x = 28; x < 78; x += 9) b.rect(x, 39, 5, 4, 0xffd994, MAT.window + 38);
  hull(b, 1, 108, 50, 72, 7, CRAB, WHITE[2], NAVY[1]);
  lettering(b, 55, 54, 'LIGHT', 2, WHITE[4]);
  ripples(b, 6, 104, 72, 91);
};

/** Brick upon brick up the hill, and a word that can be read from the ferries. */
const chocolate = (b: Bitmap): void => {
  const h = R.park;
  b.poly([[0, 150], [6, 138], [30, 122], [54, 114], [190, 112], [214, 124], [234, 140], [240, 150]], h[2]);
  b.poly([[0, 150], [40, 134], [110, 128], [180, 132], [240, 150]], h[1]);
  const block = (x: number, y: number, w: number, tall: number): void => {
    b.rect(x, y, w, tall, BRICK[2]).vline(x, y, tall, BRICK[3]).rect(x + w - 4, y, 4, tall, BRICK[1]);
    b.rect(x - 1, y - 3, w + 2, 3, WHITE[2]).hline(x - 1, y - 3, w + 2, WHITE[4]).hline(x, y, w, BRICK[0]);
    for (let i = x + 4; i < x + w; i += 6) b.rect(i, y - 6, 3, 3, BRICK[2]).hline(i, y - 6, 3, WHITE[3]);
    for (let j = y + 6; j + 10 < y + tall; j += 15) for (let i = x + 5; i + 8 < x + w - 3; i += 11) {
      b.rect(i - 1, j - 2, 8, 2, WHITE[2]);
      b.rect(i, j, 6, 9, (i + j) % 3 ? 0x5d7b96 : 0xffd994, MAT.window + 40 + ((i + j) % 5)).vline(i + 3, j, 9, WHITE[1]).hline(i, j + 4, 6, WHITE[1]).hline(i - 1, j + 9, 8, WHITE[1]);
    }
  };
  block(36, 66, 168, 52);
  block(150, 86, 62, 40);
  block(62, 90, 78, 42);
  // Clock tower with a slate cap.
  b.rect(14, 48, 28, 84, BRICK[2]).vline(14, 48, 84, BRICK[4]).rect(37, 48, 5, 84, BRICK[1]);
  b.poly([[18, 30], [38, 30], [43, 46], [13, 46]], NAVY[2]).poly([[18, 30], [24, 30], [21, 46], [13, 46]], NAVY[3]).hline(18, 29, 20, WHITE[4]).rect(12, 46, 32, 3, WHITE[2]).hline(12, 46, 32, WHITE[4]).vline(28, 18, 11, NAVY[1]).poly([[29, 18], [36, 20], [29, 23]], 0xf6d383);
  b.oval(28, 60, 9, 9, WHITE[1]).oval(28, 60, 8, 8, 0xfff0cc, MAT.glow).vline(28, 54, 7, NAVY[0]).hline(28, 60, 5, NAVY[0]);
  for (const y of [76, 94, 112]) arch(b, 24, y, 9, 12, 4, 0x5d7b96, MAT.window + 45);
  b.rect(13, 71, 30, 2, WHITE[2]).rect(13, 90, 30, 2, WHITE[2]);
  // The letters stand on iron on the roof.
  for (let x = 46; x <= 202; x += 12) b.vline(x, 38, 24, 0x4b5a80).line(x, 60, x + 11, 50, 0x5f6d92);
  b.hline(44, 50, 160, 0x4b5a80).hline(44, 60, 160, 0x3a4463);
  lettering(b, 125, 33, 'CHOCOLATE', 3, 0xffefc4, 0x7b3f3c, MAT.glow);
  // Cypresses and a path with lamps.
  for (const [x, y] of [[8, 146], [48, 132], [146, 134], [214, 138], [226, 146]] as const) b.oval(x, y - 7, 4, 9, h[0]).oval(x - 1, y - 9, 2.4, 6, h[2]);
  b.line(52, 149, 110, 139, SAND[2]).line(52, 150, 110, 140, SAND[2]).line(110, 139, 196, 146, SAND[2]).line(110, 140, 196, 147, SAND[2]);
  for (const x of [70, 110, 160]) b.vline(x, 131, 9, NAVY[1]).rect(x - 1, 129, 3, 3, 0xffe9b0, MAT.glow);
};

// ---------------------------------------------------------------------------------------- in the gaps

/** The edge of the quay: a heavy beam and the heads of its bolts. What floats behind it is cut off by it. */
const quay = (b: Bitmap, h = 9): void => {
  const y = b.h - h;
  b.rect(0, y, b.w, h, DRIFT[1]).hline(0, y, b.w, DRIFT[4]).hline(0, y + 1, b.w, DRIFT[3]).rect(0, y + 2, b.w, 2, DRIFT[2]).hline(0, y + 4, b.w, DRIFT[0]).hline(0, b.h - 1, b.w, DRIFT[0]);
  for (let x = 7; x < b.w; x += 16) b.rect(x, y + 6, 2, 1, DRIFT[3]);
};

const bollard = (b: Bitmap, x: number, y: number): void => {
  b.rect(x + 1, y - 8, 6, 8, NAVY[1]).vline(x + 1, y - 8, 8, NAVY[3]).rect(x, y - 10, 8, 3, NAVY[2]).hline(x, y - 10, 8, NAVY[4]).rect(x + 1, y - 5, 6, 2, SAND[2]).hline(x + 1, y - 4, 6, SAND[1]);
};

/** One of the boats on wooden cradles, with its red belly in the air. */
const stocks = (b: Bitmap, x: number, y: number, coat: number, flip = false): void => {
  b.blit(make(76, 62, (o) => boat(o, coat)), x, y, flip);
  for (const [at, h] of [[14, 9], [36, 8], [58, 9]] as const) {
    b.rect(x + at, y + 62, 6, h, DRIFT[1]).vline(x + at, y + 62, h, DRIFT[3]).rect(x + at - 4, y + 60, 3, h + 2, DRIFT[2]).rect(x + at + 7, y + 60, 3, h + 2, DRIFT[0]);
  }
  b.rect(x + 10, y + 61, 54, 2, CRAB[0]);
};

export const LOTS = {
  /** Hauled out for a new coat of paint. A quay may lie as high as it likes, a boat afloat may not. */
  'fw-lot-boats': { w: 144, h: 82, draw: (b: Bitmap): void => {
    stocks(b, 0, 2, 0);
    stocks(b, 66, 6, 2, true);
    quay(b);
  } },
  'fw-lot-boat': { w: 96, h: 80, draw: (b: Bitmap): void => {
    stocks(b, 2, 2, 1);
    // A ladder, a pot of paint, and nobody in a hurry.
    b.line(79, 71, 70, 42, DRIFT[4]).line(84, 71, 75, 42, DRIFT[2]);
    for (let i = 0; i < 6; i++) b.hline(80 - Math.round(i * 1.6), 67 - i * 5, 4, DRIFT[3]);
    b.rect(87, 66, 6, 5, ORANGE[2]).hline(87, 66, 6, C.paper).vline(92, 67, 4, ORANGE[1]);
    quay(b);
  } },
  /** Everybody comes for them, and they could not care less. */
  'fw-lot-lions': { w: 144, h: 56, draw: (b: Bitmap): void => {
    for (const x of [6, 127]) b.rect(x, 8, 7, 48, DRIFT[1]).vline(x, 8, 48, DRIFT[3]).vline(x + 6, 8, 48, DRIFT[0]).hline(x, 8, 7, WHITE[4]);
    b.rect(2, 43, 140, 5, DRIFT[2]).hline(2, 43, 140, DRIFT[4]).hline(2, 47, 140, DRIFT[0]);
    choir(b, 16, 43, 112, 1);
    lion(b, 'BARKING', 90, 34, 1);
    lion(b, 'SITTING', 18, 34, 0, true);
    gull(b, 125, -1, true);
    lion(b, 'SLIDING', 119, 52, 3);
    b.rect(0, 48, 144, 3, 0x4f6596).hline(6, 48, 40, RIPPLE).hline(70, 49, 34, RIPPLE).hline(126, 47, 16, C.paper).hline(122, 49, 20, C.paper).rect(128, 44, 2, 2, C.paper).rect(138, 42, 2, 2, C.paper).rect(133, 40, 1, 2, C.paper);
    quay(b, 6);
  } },
  'fw-lot-pots': { w: 72, h: 52, draw: (b: Bitmap): void => {
    quay(b);
    for (const [n, y] of [[5, 36], [4, 29], [4, 22], [2, 15]] as const) for (let i = 0; i < n; i++) pot(b, 2 + (y === 29 || y === 15 ? 6 : 0) + i * 13, y, (i * 3 + y) % 4 === 0 ? ORANGE[2] : (i + y) % 5 === 0 ? C.cream : -1);
    pelican(b, 53, 19);
    b.oval(63, 39, 6, 3.4, SAND[1]).oval(63, 38, 6, 3, SAND[2]).oval(63, 38, 3, 1.4, SAND[0]);
  } },
  /** Nets hung up to dry. One looks right through them. */
  'fw-lot-nets': { w: 96, h: 59, draw: (b: Bitmap): void => {
    quay(b);
    for (const x of [4, 46, 88]) b.rect(x, 4, 3, 44, DRIFT[2]).vline(x, 4, 44, DRIFT[4]).vline(x + 2, 4, 44, DRIFT[0]);
    b.rect(1, 7, 94, 2, DRIFT[2]).hline(1, 7, 94, DRIFT[4]);
    for (const [x0, x1, c, low] of [[8, 45, 0x4f8f8c, 40], [50, 87, 0xc77a4c, 35]] as const) for (let x = x0; x < x1; x++) {
      const u = (x - x0) / (x1 - x0);
      const bottom = Math.round(low - Math.abs(Math.sin(u * Math.PI * 2.5)) * 7);
      for (let y = 9; y < bottom; y++) if ((x + y) % 4 === 0 || (x - y + 100) % 4 === 0) b.px(x, y, y < 14 ? mix(c, C.paper, 0.25) : c);
      if (x % 5 === 0) b.rect(x, bottom, 3, 3, x % 2 ? ORANGE[2] : C.cream);
    }
    bollard(b, 60, 47);
    gull(b, 20, 1);
  } },
  /** Rope from bollard to bollard, and the rest of it laid out neatly between them. */
  'fw-lot-rope': { w: 72, h: 30, draw: (b: Bitmap): void => {
    quay(b);
    for (const [r, c] of [[8, SAND[1]], [6.4, SAND[3]], [4.6, SAND[1]], [3, SAND[3]]] as const) b.oval(30, 21, r, r * 0.4, c);
    for (let x = 10; x < 58; x++) b.rect(x, 12 + Math.round(5 * Math.sin(((x - 10) / 48) * Math.PI)), 1, 2, SAND[2]).px(x, 12 + Math.round(5 * Math.sin(((x - 10) / 48) * Math.PI)), SAND[4]);
    bollard(b, 6, 22);
    bollard(b, 54, 22);
  } },
  /** The piles of a pier that is no longer there. On the highest of them somebody always sits. */
  'fw-lot-piles': { w: 96, h: 52, draw: (b: Bitmap): void => {
    for (const [x, h] of [[6, 26], [17, 20], [36, 33], [48, 24], [70, 29], [82, 18]] as const) {
      const y = b.h - 6 - h;
      b.rect(x, y, 6, h, DRIFT[1]).vline(x, y, h, DRIFT[3]).vline(x + 5, y, h, DRIFT[0]).hline(x, y, 6, DRIFT[4]).hline(x, y + 1, 6, DRIFT[2]);
      // Weed as high as the tide comes.
      b.rect(x, b.h - 13, 6, 7, SEA[0]).hline(x + 1, b.h - 14, 4, SEA[1]).hline(x - 2, b.h - 8, 10, RIPPLE);
    }
    pelican(b, 33, 2);
    gull(b, 68, 11, true);
    quay(b, 6);
  } },
  /** A bench that looks at the water, and a lifebelt that hopes to stay where it is. */
  'fw-lot-bench': { w: 72, h: 40, draw: (b: Bitmap): void => {
    quay(b, 7);
    b.rect(8, 21, 30, 3, DRIFT[2]).hline(8, 21, 30, DRIFT[4]).rect(8, 16, 30, 3, DRIFT[2]).hline(8, 16, 30, DRIFT[4]).rect(7, 26, 32, 2, DRIFT[3]).hline(7, 27, 32, DRIFT[0]);
    for (const x of [10, 34]) b.rect(x, 15, 2, 18, NAVY[1]).vline(x, 15, 18, NAVY[3]);
    b.rect(55, 8, 3, 25, WHITE[2]).vline(55, 8, 25, WHITE[4]).vline(57, 8, 25, WHITE[0]).rect(53, 6, 7, 2, CRAB[2]).hline(53, 6, 7, CRAB[3]);
    b.oval(56.5, 18, 6, 6, CRAB[2]).oval(56.5, 18, 3, 3, WHITE[1]).rect(55, 12, 3, 3, C.paper).rect(55, 21, 3, 3, C.paper).rect(50, 17, 3, 3, C.paper).rect(60, 17, 3, 3, C.paper);
  } },
  /** Nothing but a rail, a telescope for a coin, and the whole bay. */
  'fw-lot-rail': { w: 96, h: 44, draw: (b: Bitmap): void => {
    quay(b, 7);
    for (let x = 0; x < 96; x += 24) b.rect(x, 14, 3, 24, WHITE[2]).vline(x, 14, 24, WHITE[4]).vline(x + 2, 14, 24, WHITE[0]).rect(x - 1, 12, 5, 2, WHITE[3]);
    b.rect(0, 16, 96, 2, WHITE[3]).hline(0, 18, 96, WHITE[0]).hline(0, 25, 96, WHITE[1]).hline(0, 31, 96, WHITE[1]);
    b.rect(60, 22, 3, 16, SEA[1]).rect(58, 35, 7, 3, SEA[0]).poly([[52, 9], [68, 6], [70, 14], [53, 16]], SEA[2]).line(52, 9, 68, 6, SEA[4]).rect(68, 5, 4, 10, SEA[3]).rect(50, 10, 3, 5, SEA[0]).rect(59, 16, 5, 6, SEA[1]).rect(60, 18, 3, 1, C.taxi);
    gull(b, 8, 7);
    gull(b, 28, 7, true);
  } },
} as const;

// ----------------------------------------------------------------------------------------- what flies

/** The three places of the near wing: spread flat in the glide, up, and down. */
const WINGS = [
  [[17, 9], [9, 9], [0, 4], [4, 2]],
  [[17, 9], [9, 9], [3, 0], [9, 0]],
  [[17, 9], [9, 9], [4, 17], [10, 16]],
] as const;

/** Pelicans keep a line, neck drawn in, and hardly ever beat their wings. A dark wing, a white head and a bill as long as the body: from far away nothing else has that. */
const pelicanFlight = (n: number): Bitmap => make(34, 18, (b) => {
  const dark = 0x4f4660;
  const body = 0x8b7a84;
  b.oval(14, 10, 7, 3, body).hline(9, 8, 9, 0xc9b6ae).rect(4, 10, 5, 2, dark);
  // Head and neck, laid back on the shoulders.
  b.rect(18, 7, 5, 4, 0xf6ecd8).rect(20, 5, 4, 4, 0xf6ecd8).hline(18, 11, 4, body).px(22, 6, dark);
  // The bill, and the pouch below it.
  b.hline(24, 7, 9, 0xf0b85c).hline(24, 8, 8, 0xd9854a).hline(24, 9, 5, 0xb8663f);
  const w = WINGS[n]!;
  b.poly(w.map(([x, y]) => [x, y]), dark).line(w[2][0], w[2][1], w[1][0], w[1][1], n === 2 ? body : 0xc9b6ae);
});

export const drawHarbour = (atlas: Atlas): void => {
  COATS.forEach((_, i) => atlas.add(`fw-boat-${i}`, make(76, 66, (b) => boat(b, i)), 38, 63));
  atlas.add('fw-ship', make(230, 150, ship), 104, 147);
  atlas.add('fw-lightship', make(110, 76, lightship), 55, 73);
  atlas.add('fw-chocolate', make(240, 150, chocolate));
  atlas.add('fw-float', make(150, 44, (b) => {
    b.rect(1, 33, 148, 5, DRIFT[2]).hline(1, 33, 148, DRIFT[4]).hline(1, 36, 148, DRIFT[0]);
    for (const x of [8, 48, 90, 132]) b.rect(x, 38, 12, 3, DRIFT[0]);
    choir(b, 6, 33, 128, 2);
    ripples(b, 2, 148, 41, 5);
  }), 75, 42);
  atlas.add('fw-bark-0', make(24, 22, (b) => lion(b, 'SITTING', 1, 20, 1)));
  atlas.add('fw-bark-1', make(24, 22, (b) => lion(b, 'BARKING', 1, 20, 1)));
  atlas.add('fw-slide', make(24, 18, (b) => lion(b, 'SLIDING', 1, 16, 3)), 0, 0);
  atlas.add('fw-splash', make(22, 11, (b) => void b.art(0, 0, ['..........w...........', '....w.....w....w......', '.....w...ww...w.......', '..w..ww..ww..ww...w...', '...w..ww.ww.ww...w....', '....ww.wwwwww..ww.....', '..w..wwwwwwwwwww...w..', '...wwwwWWWWWWwwwwww...', '..wwWWWWWWWWWWWWwwww..', '.wWWWWWWWWWWWWWWWWWww.', '..bbbb.bbbbbb.bbbbb...'], { w: 0xe9e4ea, W: C.paper, b: 0x9aa6c8 })));
  for (let n = 0; n < 3; n++) atlas.add(`fw-pelican-${n}`, pelicanFlight(n), 17, 8);
};

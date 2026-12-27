import { CAT, DEEP, DOOR, GINGER, PALE, ROOM, STONE, art, awning, bust, curtains, flecks, frontDoor, glass, lamp, ledge, pendant, sash, shade } from '../../BlockArt.ts';
import { MAT, mix, type Bitmap } from '../../Bitmap.ts';
import { C, R, type Ramp } from '../../Palette.ts';
import type { House } from '../Pack.ts';
import { BLUE, BRICK, CRAB, DRIFT, GLOOM, NAVY, ORANGE, RUST, SAND, SEA, WHITE, arch, battens, clapboard, gable, gull, lettering, pelican, pot, rope, smallCrab, stilts } from './Tools.ts';

/** The part of the harbour that works and does not advertise: sheds, lofts, tanks and towers. Hardly a word on any of them. */

const TIN: Ramp = [0x4b5570, 0x6d7a92, 0x93a0b0, 0xaebac2, 0xd3dad6];
const PLUM: Ramp = [0x40304a, 0x633b50, 0x844e58, 0x986470, 0xc09394];
const LILAC: Ramp = [0x4b4a78, 0x716ea0, 0x9d97c0, 0xb3add0, 0xdcd3e4];
const LEAF: Ramp = [0x33525a, 0x4a7058, 0x64865b, 0x86a869, 0xb4cd8c];
const TANNED = [0xd79a6c, 0xad7352, 0xd07a5a] as const;
const BROWN = [0xa8704f, 0x7f4f3e, 0xb0604c] as const;

const brickwork = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp, seed: number): void => {
  b.rect(x, y, w, h, r[2]).vline(x, y, h, r[4]).vline(x + w - 1, y, h, r[1]);
  flecks(b, seed, Math.round((w * h) / 210), r, x + 2, x + w - 6, y + 3, y + h - 3);
};

/** Corrugated iron, lit rib by rib, only where the roof is already. */
const ribs = (b: Bitmap, y0: number, y1: number, r: Ramp = TIN): void => {
  for (let y = y0; y < y1; y++) for (let x = 0; x < b.w; x++) if (b.get(x, y) === r[2]) b.px(x, y, x % 4 === 0 ? r[3] : x % 4 === 3 ? r[1] : r[2]);
};

/** A coil of rope as it hangs on a nail. */
const coil = (b: Bitmap, cx: number, cy: number, r: Ramp): void => {
  b.oval(cx, cy, 4, 4, r[1]).oval(cx - 0.4, cy - 0.4, 3.2, 3.2, r[3]).ring(cx, cy, 2.6, 0.8, r[2]).oval(cx, cy, 1.4, 1.4, GLOOM[1]);
};

/** Laid shingles, only where the roof is already. */
const laid = (b: Bitmap, x: number, y: number, w: number, h: number, r: Ramp): void => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (b.get(x + i, y + j) !== r[2]) continue;
    if (j % 4 === 3) b.px(x + i, y + j, r[1]);
    else if (j % 4 === 0 && (i + (j >> 2) * 5) % 12 < 4) b.px(x + i, y + j, r[3]);
  }
};

/** An iron window with small panes under a flat arch. */
const iron = (b: Bitmap, x: number, y: number, w: number, h: number, id: number, r: Ramp, lit = false): void => {
  arch(b, x - 2, y - 2, w + 4, h + 2, 4, r[1]);
  const t = lit ? [0xf3c887, 0xf9d9a0, 0xffe8bd] : [DEEP[1], DEEP[2], DEEP[3]];
  arch(b, x, y, w, h, 3, (i, j) => (i + j < 6 ? t[2]! : i + j < 11 ? t[1]! : t[0]!), MAT.window + id);
  for (let j = 2; j < h; j++) for (let i = 0; i < w; i++) if (i % 5 === 4 || j % 6 === 5) b.px(x + i, y + j, SEA[1]);
  ledge(b, x - 2, y + h, w + 4, 2, STONE, r[1]);
};

/** A round float with a stripe, on its rope. */
const float = (b: Bitmap, x: number, y: number, c: number, band: number): void => {
  b.vline(x + 2, y - 3, 3, R.sand[2]).oval(x + 2.5, y + 4, 2.6, 4.2, c).rect(x, y + 3, 5, 2, band).rect(x + 1, y + 1, 1, 2, mix(c, C.paper, 0.6)).rect(x + 4, y + 2, 1, 4, mix(c, C.navy, 0.3));
};

const lifebuoy = (b: Bitmap, cx: number, cy: number): void => {
  b.ring(cx, cy, 5, 3, WHITE[3]);
  for (const [x, y] of [[-1, -5], [-1, 3], [-5, -1], [3, -1]] as const) b.rect(cx + x, cy + y, 2, 2, CRAB[2]);
  b.hline(cx - 3, cy + 5, 6, WHITE[1]);
};

/** Smoke that is going to be somebody's supper. */
const smoke = (b: Bitmap, x: number, y: number, n: number): void => {
  for (let k = 0; k < n; k++) b.oval(x + k * 2.2, y - k * 4.2, 2.4 + k * 0.7, 2 + k * 0.5, k % 2 ? 0xe6d3d4 : 0xf1e2de);
};

/** A hull seen from the front, on its cradle: `half` wide, `h` high. */
const hull = (b: Bitmap, cx: number, foot: number, half: number, h: number, top: Ramp, belly: Ramp): void => {
  for (let j = 0; j < h; j++) {
    const u = j / (h - 1);
    const w = half * (u < 0.35 ? 1 - u * 0.12 : 0.96 * Math.sqrt(Math.max(0, 1 - ((u - 0.35) / 0.68) ** 2)));
    const r = u < 0.5 ? top : belly;
    for (let i = -Math.round(w); i < Math.round(w); i++) {
      const t = (i + w) / (2 * w);
      b.px(cx + i, foot - h + j, t < 0.12 ? r[4] : t < 0.48 ? r[3] : t < 0.8 ? r[2] : r[1]);
    }
    if (Math.abs(u - 0.5) < 0.5 / h) b.hline(cx - Math.round(w), foot - h + j, Math.round(w) * 2, WHITE[4]);
  }
  b.rect(cx - half - 1, foot - h - 1, half * 2 + 2, 2, WHITE[2]).hline(cx - half - 1, foot - h - 1, half * 2 + 2, WHITE[4]);
  b.vline(cx, foot - h + 1, h - 1, mix(top[1], belly[1], 0.5)).rect(cx - 1, foot - 3, 2, 5, belly[0]);
};

// ------------------------------------------------------------------------------------------- brick

/** Two halls and an iron bridge. Under it one sees the morning. */
const bridge = (b: Bitmap, coat: number): void => {
  const r = [BRICK, PLUM][coat]!;
  const H = b.h;
  brickwork(b, 0, 14, 38, H - 14, r, 11 + coat);
  brickwork(b, 66, 32, 30, H - 32, r, 17 + coat);
  // The tall one ends in steps, the lower one in a saw.
  b.rect(6, 8, 26, 6, r[2]).rect(13, 2, 12, 6, r[2]).vline(6, 8, 6, r[4]).vline(31, 8, 6, r[1]).vline(13, 2, 6, r[4]).vline(24, 2, 6, r[1]);
  for (const [x, y, w] of [[-1, 13, 8], [5, 7, 9], [12, 1, 14], [24, 7, 9], [31, 13, 8], [65, 31, 32]] as const) b.rect(x, y, w, 2, STONE[2]).hline(x, y, w, STONE[4]).hline(x, y + 2, w, r[1]);
  b.oval(19, 12, 3.5, 3.5, STONE[1]).oval(19, 12, 2.4, 2.4, PALE[2], MAT.window + 1);
  for (let x = 68; x < 94; x += 5) b.rect(x, 35, 3, 3, r[1]).hline(x, 35, 3, r[3]);
  iron(b, 6, 26, 10, 18, 2, r);
  iron(b, 22, 26, 10, 18, 3, r, true);
  iron(b, 72, 46, 14, 16, 4, r);
  // The bridge: two girders full of crosses, a roof, and somebody on the way with a tray.
  const y = 58;
  b.rect(36, y - 14, 32, 3, SEA[1]).hline(36, y - 15, 32, SEA[4]).hline(36, y - 11, 32, SEA[0]);
  for (const x of [38, 52, 65]) b.vline(x, y - 11, 12, SEA[1]);
  bust(b, 58, y + 1, 11, coat ? { shirt: 0x558a6a, hair: 0x3a2c3c, style: 'bun', skin: BROWN } : { shirt: 0xf3ead8, hair: 0x5a3a3a, style: 'toque', hat: 0xf6efe0, left: true });
  b.rect(36, y + 1, 32, 2, SEA[3]).rect(36, y + 9, 32, 3, SEA[2]).hline(36, y + 11, 32, SEA[0]);
  for (let x = 36; x < 68; x += 8) b.line(x, y + 9, x + 7, y + 3, SEA[1]).line(x, y + 3, x + 7, y + 9, SEA[2]).vline(x, y + 2, 8, SEA[1]);
  for (const x of [40, 61]) b.vline(x, y + 12, 3, GLOOM[2]).rect(x - 1, y + 15, 3, 2, 0xffe2a0, MAT.glow);
  b.rect(0, 74, 38, 3, STONE[2]).hline(0, 74, 38, STONE[4]).hline(0, 77, 38, r[1]).rect(66, 74, 30, 3, STONE[2]).hline(66, 74, 30, STONE[4]).hline(66, 77, 30, r[1]);
  // Below: a gate, a door, and a yard with barrels and a tree in a tub between them.
  arch(b, 6, 84, 26, H - 84, 10, STONE[2]);
  arch(b, 8, 86, 22, H - 86, 9, [SEA, NAVY][coat]![1]);
  for (let x = 11; x < 30; x += 4) for (let j = 88; j < H; j++) if (b.get(x, j) === [SEA, NAVY][coat]![1]) b.px(x, j, [SEA, NAVY][coat]![2]);
  b.hline(8, 100, 22, [SEA, NAVY][coat]![0]).vline(18, 86, H - 86, GLOOM[0]).rect(16, 106, 1, 4, C.taxi).rect(20, 106, 1, 4, C.taxi);
  frontDoor(b, 74, H, coat ? DOOR.mustard : DOOR.green, 5, 'glass', 14, 28);
  lamp(b, 80, 80);
  b.rect(38, H - 3, 28, 3, STONE[1]).hline(38, H - 3, 28, STONE[3]);
  b.oval(52, H - 22, 7, 7, LEAF[1]).oval(51, H - 23, 6, 5, LEAF[2]).oval(49, H - 25, 3, 2.4, LEAF[3]).vline(52, H - 16, 6, DRIFT[0]).rect(48, H - 11, 9, 8, R.wood[2]).hline(48, H - 11, 9, R.wood[4]).hline(48, H - 8, 9, TIN[1]);
  for (const x of [39, 59]) b.rect(x, H - 13, 7, 10, R.wood[1]).vline(x + 1, H - 13, 10, R.wood[3]).hline(x, H - 11, 7, TIN[2]).hline(x, H - 6, 7, TIN[2]).hline(x, H - 13, 7, R.wood[4]);
};

/** Goods up, goods down, for a hundred years. The iron shutters close before the fog comes in. */
const warehouse = (b: Bitmap, coat: number): void => {
  const r = [BRICK, SAND, PLUM][coat]!;
  const t = [SEA, RUST, SEA][coat]!;
  const H = b.h;
  brickwork(b, 0, 14, 72, H - 14, r, 23 + coat);
  b.poly([[0, 14], [36, 3], [72, 14]], r[2]);
  for (const d of [0, 1, 2]) b.line(35, 2 + d, 0, 13 + d, STONE[d ? 3 - d : 4]!).line(36, 2 + d, 71, 13 + d, STONE[d ? 2 - (d >> 1) : 3]!);
  // The beam that lifts everything.
  b.rect(34, 12, 4, 7, DRIFT[1]).rect(31, 11, 10, 2, DRIFT[3]).vline(36, 19, 28, 0xd8c49a);
  for (const [f, y] of [24, 60].entries()) {
    b.rect(29, y, 14, 28, GLOOM[0]).rect(28, y - 1, 1, 30, STONE[1]).rect(43, y - 1, 1, 30, STONE[1]).hline(28, y - 2, 16, STONE[3]);
    b.rect(26, y + 28, 20, 2, STONE[2]).hline(26, y + 28, 20, STONE[4]);
    for (const [i, x] of [11, 52].entries()) {
      sash(b, x, y + 3, 9, 19, 8 + f * 2 + i, WHITE[1], 1, 2, DEEP);
      // Shutters, thrown wide open; one of them never quite.
      for (const s of [x - 7, x + 10]) {
        b.rect(s, y + 2, 6, 21, t[2]).vline(s, y + 2, 21, t[4]).vline(s + 5, y + 2, 21, t[1]).hline(s + 1, y + 9, 4, t[1]).hline(s + 1, y + 16, 4, t[1]);
      }
      ledge(b, x - 1, y + 22, 11, 2, STONE, r[1]);
    }
  }
  // Barrels on the second floor, a bale on the hook.
  for (const x of [30, 36]) b.rect(x, 79, 6, 9, R.wood[1]).vline(x + 1, 79, 9, R.wood[3]).hline(x, 81, 6, TIN[2]).hline(x, 85, 6, TIN[2]);
  b.oval(36, 47, 6, 4.5, SAND[2]).oval(35, 46, 4, 2.6, SAND[3]).vline(33, 43, 9, R.wood[1]).vline(39, 43, 9, R.wood[1]).line(36, 41, 31, 45, 0xd8c49a).line(36, 41, 41, 45, 0xd8c49a);
  b.rect(0, 96, 72, 3, STONE[2]).hline(0, 96, 72, STONE[4]).hline(0, 99, 72, r[1]);
  // A dock on the ground, with a roof that hangs from two chains.
  b.rect(8, 106, 38, H - 106, GLOOM[1]).rect(8, 106, 38, 4, GLOOM[0]);
  for (const x of [14, 33]) pendant(b, x, 106, 110);
  b.rect(12, H - 20, 11, 11, R.wood[2]).frame(12, H - 20, 11, 11, R.wood[0]).line(13, H - 19, 21, H - 11, R.wood[3]).rect(25, H - 17, 10, 8, R.wood[3]).frame(25, H - 17, 10, 8, R.wood[1]);
  bust(b, 39, H - 8, 18, [{ shirt: 0x4f7fb0, hair: 0x4a3340, style: 'cap' as const, hat: 0xc65a4a, left: true }, { shirt: 0xc9594f, hair: 0x3a2c3c, style: 'bun' as const, skin: BROWN, left: true }, { shirt: 0xe0b45a, hair: 0xb8b0b4, beard: true, skin: TANNED, left: true }][coat]!);
  b.rect(6, H - 9, 42, 9, STONE[2]).hline(6, H - 9, 42, STONE[4]).vline(47, H - 9, 9, STONE[0]);
  for (const x of [10, 24, 38]) b.rect(x, H - 7, 5, 4, GLOOM[2]);
  b.rect(4, 102, 46, 4, t[2]).hline(4, 102, 46, t[4]).hline(4, 105, 46, t[0]);
  frontDoor(b, 54, H, coat === 1 ? DOOR.blue : DOOR.wine, 13, 'glass', 14, 28);
  lamp(b, 60, 102);
};

/** Four chimneys and no fire brigade: this is how salmon turns to gold. */
const smokery = (b: Bitmap, coat: number): void => {
  const r = [PLUM, BRICK][coat]!;
  const H = b.h;
  const tops = [22, 14, 26, 18];
  tops.forEach((y, i) => {
    const x = 6 + i * 16;
    if (i % 2 === coat) smoke(b, x + 6, y - 6, 3);
    b.rect(x, y, 11, 48 - y, r[2]).vline(x, y, 48 - y, r[4]).rect(x + 8, y, 3, 48 - y, r[1]);
    b.rect(x - 1, y, 13, 3, STONE[2]).hline(x - 1, y, 13, STONE[4]).hline(x - 1, y + 3, 13, r[0]);
    b.rect(x + 2, y - 3, 7, 3, 0xc07a58).hline(x + 2, y - 3, 7, 0xe3a884).hline(x, y + 10, 11, r[0]);
  });
  b.poly([[4, 44], [68, 44], [72, 58], [0, 58]], TIN[2]);
  ribs(b, 44, 58);
  b.hline(4, 44, 64, TIN[4]).rect(0, 57, 72, 3, WHITE[2]).hline(0, 57, 72, WHITE[4]).hline(0, 59, 72, WHITE[0]);
  brickwork(b, 1, 60, 70, H - 60, r, 31 + coat);
  b.hline(1, 60, 70, r[0]);
  // Three ovens: one shut, one glowing, one that is being emptied.
  for (const [i, x] of [5, 25].entries()) {
    arch(b, x, 66, 16, H - 66, 7, STONE[2]);
    arch(b, x + 2, 68, 12, H - 68, 6, i ? GLOOM[0] : SEA[1]);
    if (i) {
      b.rect(x + 2, H - 8, 12, 8, 0xc9694a, MAT.glow).rect(x + 4, H - 6, 8, 4, 0xf6b45e, MAT.glow).hline(x + 6, H - 7, 4, 0xffe2a0, MAT.glow);
      b.hline(x + 2, 76, 12, DRIFT[3]);
      for (let k = 0; k < 3; k++) b.art(x + 2 + k * 4, 77, ['o.o', '.O.', 'OYo', 'OYo', 'OOo', 'OOo', '.O.'], { O: ORANGE[2], o: ORANGE[1], Y: ORANGE[4] });
    } else {
      for (let k = x + 4; k < x + 13; k += 3) b.vline(k, 74, H - 74, SEA[2]);
      b.hline(x + 2, 82, 12, TIN[1]).hline(x + 2, H - 9, 12, TIN[1]).rect(x + 11, 88, 2, 3, C.taxi);
    }
  }
  // Wood for a week, cut to length.
  b.rect(46, H - 14, 23, 14, R.wood[0]);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 5 - (j % 2); i++) b.oval(48.5 + i * 4.6 + (j % 2) * 2.3, H - 2.5 - j * 4.4, 2.2, 2.2, R.wood[3]).rect(48 + Math.round(i * 4.6 + (j % 2) * 2.3), H - 3 - Math.round(j * 4.4), 1, 1, R.wood[1]);
  sash(b, 49, 66, 17, 13, 6, WHITE[2], 2, 1, ROOM);
  shade(b, 49, 66, 17, 4, 0xf0dfb8, 0xc9ab86);
  ledge(b, 47, 79, 21, 2, STONE, r[1]);
  if (coat === 0) art(b, 57, 79, GINGER);
};

// -------------------------------------------------------------------------------------------- wood and tin

/** Three teeth of glass towards the north, and under them a boat that is nearly finished. */
const yard = (b: Bitmap, coat: number): void => {
  const r = [SEA, RUST, WHITE][coat]!;
  const t = coat === 2 ? NAVY : WHITE;
  const H = b.h;
  battens(b, 0, 34, 96, H - 34, r, 6);
  b.vline(0, 34, H - 34, r[4]).vline(95, 34, H - 34, r[1]);
  for (let k = 0; k < 3; k++) {
    const x = k * 32;
    b.poly([[x, 34], [x, 12], [x + 32, 34]], r[2]);
    for (let i = 5; i < 32; i += 6) b.vline(x + i, 13 + Math.ceil(i * 0.69), 21 - Math.ceil(i * 0.69), r[1]);
    // Glass on the steep side; the long one is tin.
    b.poly([[x + 2, 32], [x + 2, 16], [x + 25, 32]], DEEP[2], MAT.window + 14 + k);
    for (const [i, h] of [[4, 13], [11, 8], [18, 3]] as const) b.vline(x + 2 + i, 32 - h, h, t[2]);
    b.hline(x + 2, 26, 15, t[2]).hline(x + 2, 32, 26, t[2]).line(x + 4, 25, x + 8, 21, DEEP[3], MAT.window + 14 + k);
    for (const d of [0, 1, 2]) b.line(x, 10 + d, x + 32, 32 + d, [TIN[4], TIN[2], TIN[0]][d]!);
    b.vline(x, 11, 23, t[4]).vline(x + 1, 13, 21, t[2]);
  }
  b.rect(0, 34, 96, 3, t[2]).hline(0, 34, 96, t[4]).hline(0, 36, 96, t[0]).hline(0, 37, 96, r[0]);
  // Doors that slide the whole width of a trawler.
  b.rect(16, 44, 64, H - 44, GLOOM[1]).rect(16, 44, 64, 5, GLOOM[0]).rect(10, 42, 76, 2, TIN[1]).hline(10, 42, 76, TIN[3]);
  b.rect(16, H - 5, 64, 5, 0x6b5a6c).hline(16, H - 5, 64, 0x8f7a84);
  for (const x of [22, 74]) b.vline(x, 49, H - 54, GLOOM[2]).line(x, 60, x + (x < 40 ? 7 : -7), 49, GLOOM[2]);
  hull(b, 48, H - 7, 20, 35, [NAVY, SEA, CRAB][coat]!, [CRAB, RUST, NAVY][coat]!);
  // A wheelhouse on top, props at the sides, and light to work by.
  b.rect(38, 53, 20, H - 98, WHITE[2]).vline(38, 53, H - 98, WHITE[4]).vline(57, 53, H - 98, WHITE[1]).rect(36, 51, 24, 2, WHITE[3]).hline(36, 50, 24, WHITE[4]).hline(38, 53, 20, WHITE[1]);
  for (const x of [40, 46, 52]) b.rect(x, 55, 4, 4, 0xffd68c, MAT.window + 17);
  b.line(23, H - 6, 31, H - 24, R.wood[3]).line(24, H - 6, 32, H - 24, R.wood[1]).line(73, H - 6, 65, H - 24, R.wood[2]).line(74, H - 6, 66, H - 24, R.wood[1]).rect(38, H - 7, 20, 3, R.wood[2]).hline(38, H - 7, 20, R.wood[4]);
  for (const x of [28, 68]) pendant(b, x, 49, 53);
  // The painter has got as far as the stripe.
  b.rect(59, H - 25, 14, 2, R.wood[3]).vline(60, H - 23, 18, R.wood[1]).vline(72, H - 23, 18, R.wood[1]).line(60, H - 7, 72, H - 22, R.wood[1]);
  bust(b, 67, H - 25, 14, [{ shirt: 0xe0b45a, hair: 0x4a3340, style: 'bun' as const, left: true }, { shirt: 0x6189b0, hair: 0xb8b0b4, beard: true, left: true }, { shirt: 0x558a6a, hair: 0x2f2a3c, style: 'long' as const, skin: BROWN, left: true }][coat]!);
  for (const x of [2, 81]) {
    b.rect(x, 44, 14, H - 46, t[2]).vline(x, 44, H - 46, t[4]).vline(x + 13, 44, H - 46, t[1]).hline(x, 44, 14, t[4]).line(x + 1, H - 4, x + 12, 46, t[1]).hline(x + 1, 70, 12, t[1]);
  }
  pot(b, 1, H - 7, ORANGE[2]);
};

/** Half boat, half house: the boat lives on the ground floor. */
const boathouse = (b: Bitmap, coat: number): void => {
  const r = [NAVY, WHITE, RUST][coat]!;
  const t = coat === 1 ? SEA : WHITE;
  const H = b.h;
  b.poly([[36, 8], [70, 42], [2, 42]], r[2]);
  clapboard(b, 3, 40, 66, H - 40, r);
  for (let y = 11; y < 40; y += 4) for (let x = 3; x < 69; x++) if (b.get(x, y) === r[2]) b.px(x, y, mix(r[2], r[1], 0.55));
  gable(b, 0, 5, 72, 41, t);
  gable(b, 1, 8, 70, 42, [r[0], r[1], r[1], r[1], r[1]]);
  // A room under the ridge, with a balcony as deep as one chair.
  b.rect(24, 27, 24, 24, t[2]).hline(24, 27, 24, t[4]).vline(24, 27, 24, t[4]).vline(47, 28, 23, t[1]);
  for (const x of [26, 37]) {
    glass(b, x, 29, 9, 22, 18, PALE, 26, 29, 11);
    curtains(b, x, 29, 9, 22, C.paper, 0xd9cdc4);
  }
  b.rect(18, 51, 36, 3, t[2]).hline(18, 51, 36, t[4]).hline(18, 53, 36, t[0]).hline(18, 54, 36, r[0]);
  for (let x = 19; x < 54; x += 4) b.vline(x, 43, 8, t[x < 40 ? 3 : 2]);
  b.hline(18, 42, 36, t[4]).hline(18, 43, 36, t[1]);
  for (const x of [20, 50]) b.line(x, 58, x + (x < 40 ? 3 : -3), 54, t[1]);
  if (coat === 1) gull(b, 40, 33);
  // Open doors: the hull on its slip, oars above it.
  b.rect(12, 60, 48, H - 60, GLOOM[1]).rect(12, 60, 48, 3, GLOOM[0]);
  b.line(16, 65, 54, 68, R.wood[3]).line(16, 68, 54, 65, R.wood[2]).rect(14, 63, 5, 3, R.wood[4]).rect(53, 63, 5, 3, R.wood[4]);
  hull(b, 36, H - 5, 15, 25, [CRAB, NAVY, SEA][coat]!, [WHITE, CRAB, ORANGE][coat]!);
  b.poly([[26, H - 4], [46, H - 4], [52, H], [20, H]], R.wood[2]).hline(26, H - 4, 20, R.wood[4]);
  for (const [x, w] of [[4, 8], [60, 8]] as const) b.rect(x, 60, w, H - 60, t[2]).vline(x, 60, H - 60, t[4]).vline(x + w - 1, 60, H - 60, t[1]).line(x + 1, H - 2, x + w - 2, 62, t[1]).hline(x, 60, w, t[4]);
  lifebuoy(b, 13, 51);
  lamp(b, 58, 47);
};

/** Tin and more tin, a lantern along the ridge, and on the wall the colours by which one finds one's own pots again. */
const gear = (b: Bitmap, coat: number): void => {
  const r = [TIN, SEA, CRAB][coat]!;
  const H = b.h;
  b.rect(20, 6, 32, 16, WHITE[2]).vline(20, 6, 16, WHITE[4]).vline(51, 6, 16, WHITE[1]);
  for (let x = 22; x < 50; x += 7) glass(b, x, 11, 6, 8, 20, DEEP, 22, 11, 9);
  b.poly([[16, 9], [26, 2], [46, 2], [56, 9]], r[2]).hline(26, 2, 20, r[4]).hline(16, 9, 40, r[0]).line(16, 9, 25, 3, r[4]);
  b.poly([[14, 20], [58, 20], [72, 34], [0, 34]], r[2]);
  ribs(b, 3, 34, r);
  b.hline(14, 20, 44, r[4]).rect(0, 34, 72, 3, WHITE[2]).hline(0, 34, 72, WHITE[4]).hline(0, 36, 72, WHITE[0]);
  const w = [DRIFT, WHITE, SAND][coat]!;
  battens(b, 1, 37, 70, H - 37, w, 5);
  b.hline(1, 37, 70, w[0]).vline(1, 37, H - 37, w[4]).vline(70, 37, H - 37, w[1]);
  // Thirty years of floats.
  rope(b, 4, 43, 68, 43, 3, R.sand[2]);
  const hues = [CRAB[2], C.taxi, BLUE[2], WHITE[4], ORANGE[2], SEA[2]] as const;
  for (let i = 0; i < 9; i++) float(b, 5 + i * 7, 47 + Math.round(3 * Math.sin(((i + 0.5) / 9) * Math.PI)), hues[(i * 5 + coat) % 6]!, hues[(i * 5 + coat + 3) % 6]!);
  // A wide door half pushed aside; behind it shelves full of rope.
  b.rect(6, 64, 34, H - 64, GLOOM[1]).rect(6, 64, 34, 3, GLOOM[0]).rect(4, 61, 60, 2, TIN[1]).hline(4, 61, 60, TIN[3]);
  for (const y of [77, 90]) {
    b.hline(6, y, 34, DRIFT[2]).hline(6, y + 1, 34, DRIFT[0]);
    for (let x = 9; x < 38; x += 10) coil(b, x + 4, y - 4, (x + y) % 3 ? SAND : ORANGE);
  }
  pendant(b, 23, 64, 68);
  const d = [SEA, NAVY, NAVY][coat]!;
  b.rect(40, 63, 24, H - 65, d[2]).vline(40, 63, H - 65, d[4]).vline(63, 63, H - 65, d[1]).hline(40, 63, 24, d[4]).hline(41, 80, 22, d[1]).hline(41, 81, 22, d[3]).line(41, H - 4, 62, 82, d[1]).line(41, 79, 62, 65, d[1]).rect(42, 78, 2, 6, TIN[3]);
  pot(b, 8, H - 7, ORANGE[2]);
  pot(b, 22, H - 7);
  pot(b, 14, H - 14, C.taxi);
  if (coat === 1) art(b, 28, H - 7, CAT);
};

/** The sail is as high as the house. It has to be dry before anybody may sew it. */
const sail = (b: Bitmap, coat: number): void => {
  const r = [WHITE, NAVY][coat]!;
  const t = coat ? WHITE : NAVY;
  const cloth: Ramp = coat ? [0x8a4a44, 0xb5613f, 0xd8814c, 0xe89c68, 0xf8c79c] : [0xa89c98, 0xcdbfae, 0xf2e6cc, 0xf9f0dc, 0xfffaee];
  const H = b.h;
  b.poly([[36, 12], [66, 32], [66, 40], [6, 40], [6, 32]], r[2]);
  clapboard(b, 4, 38, 64, H - 38, r);
  for (let y = 15; y < 38; y += 4) for (let x = 4; x < 68; x++) if (b.get(x, y) === r[2]) b.px(x, y, mix(r[2], r[1], 0.55));
  gable(b, 0, 10, 72, 36, DRIFT);
  b.rect(34, 8, 4, 8, DRIFT[1]).vline(34, 8, 8, DRIFT[3]).rect(18, 6, 36, 2, DRIFT[2]).hline(18, 6, 36, DRIFT[4]);
  for (const [i, x] of [6, 54].entries()) {
    sash(b, x, 48, 12, 18, 22 + i, t[2], 1, 2, DEEP);
    if (i) shade(b, x, 48, 12, 7, 0xf0dfb8, 0xc9ab86);
    ledge(b, x - 2, 66, 16, 2, t, r[1]);
  }
  // It fills a little, even here.
  for (let y = 18; y < 82; y++) {
    const u = (y - 18) / 64;
    const [l, q] = [Math.round(33 - 13 * u - 3 * Math.sin(u * Math.PI)), Math.round(37 + 13 * u + 2 * Math.sin(u * Math.PI))];
    for (let x = l; x < q; x++) {
      const s = (x - l) / (q - l);
      b.px(x, y, y % 11 === 7 ? cloth[1] : s < 0.08 ? cloth[4] : s < 0.4 ? cloth[3] : s < 0.78 ? cloth[2] : cloth[1]);
    }
    b.shade(q, y + 1, 2, 1, 0.82);
  }
  b.hline(19, 81, 32, cloth[0]).vline(36, 8, 10, 0xd8c49a);
  // An anchor on the cloth, as a promise.
  const ink = coat ? 0xfff0cf : NAVY[2];
  b.ring(35.5, 48, 2.5, 1, ink).vline(35, 50, 16, ink).vline(36, 50, 16, ink).hline(31, 53, 10, ink).line(28, 60, 31, 64, ink).line(31, 64, 35, 66, ink).line(43, 60, 40, 64, ink).line(40, 64, 36, 66, ink).hline(27, 60, 4, ink).hline(41, 60, 4, ink);
  b.rect(4, 85, 64, 3, t[2]).hline(4, 85, 64, t[4]).hline(4, 87, 64, t[0]).hline(4, 88, 64, r[1]);
  // The long table by the window: needle, thread, patience.
  b.rect(8, 92, 38, 20, t[2]).hline(8, 92, 38, t[4]);
  glass(b, 10, 94, 34, 16, 24, ROOM, 10, 94, 15);
  for (const x of [19, 35]) pendant(b, x, 94, 97);
  bust(b, 25, 108, 12, coat ? { shirt: 0xe0b45a, hair: 0x3a2c3c, style: 'bun', skin: BROWN } : { shirt: 0x5c8a6a, hair: 0xb8b0b4, beard: true, glasses: true });
  b.rect(10, 107, 34, 3, cloth[2]).hline(10, 107, 34, cloth[4]);
  ledge(b, 6, 112, 42, 2, t, r[1]);
  frontDoor(b, 51, H, coat ? DOOR.mustard : DOOR.wine, 25, 'glass', 14, 30);
  coil(b, 14, H - 4, SAND);
  pot(b, 26, H - 7, ORANGE[2]);
};

/** Low, long and open to the street. What is in front was in the sea when the sun came up. */
const stalls = (b: Bitmap, coat: number): void => {
  const r = [WHITE, SEA, SAND][coat]!;
  const H = b.h;
  // Two ventilators and a tin roof, no upstairs.
  for (const x of [20, 66]) b.rect(x, 5, 9, 9, TIN[2]).vline(x, 5, 9, TIN[4]).vline(x + 8, 5, 9, TIN[1]).poly([[x - 3, 6], [x + 4.5, 0], [x + 12, 6]], TIN[2]).hline(x - 2, 5, 13, TIN[1]).hline(x + 1, 9, 7, TIN[0]).hline(x + 1, 11, 7, TIN[0]);
  if (coat === 0) gull(b, 42, 4);
  b.poly([[6, 12], [90, 12], [96, 26], [0, 26]], TIN[2]);
  ribs(b, 12, 26);
  b.hline(6, 12, 84, TIN[4]);
  b.rect(1, 26, 94, H - 26, r[2]).rect(0, 25, 96, 3, r[2]).hline(0, 25, 96, r[4]).hline(0, 27, 96, r[1]);
  b.rect(4, 38, 88, H - 44, 0x34445e);
  for (let x = 6; x < 92; x += 5) b.vline(x, 38, 14, 0x3d4f6a);
  for (const x of [12, 28, 45, 61, 78]) pendant(b, x, 38, 42);
  bust(b, 21, H - 14, 16, { shirt: 0xf3ead8, hair: 0x4a3340, style: 'cap', hat: 0x4f7fb0, apron: 0xdd573e, skin: TANNED });
  bust(b, 53, H - 14, 16, [{ shirt: 0xe0b45a, hair: 0x3a2c3c, style: 'bun' as const, apron: 0xf3ead8, skin: BROWN }, { shirt: 0xc9594f, hair: 0xd8b070, style: 'long' as const, apron: 0xf3ead8 }, { shirt: 0x558a6a, hair: 0xb8b0b4, beard: true, apron: 0xf3ead8 }][coat]!);
  // Steam, a kettle as big as a barrel.
  for (const [x, y, q] of [[78, 50, 3], [82, 46, 2.4], [80, 42, 1.8]] as const) b.oval(x, y, q, q * 0.7, 0xb9c3cf);
  b.rect(72, 53, 14, 12, TIN[2]).vline(73, 53, 12, TIN[4]).vline(85, 53, 12, TIN[1]).rect(71, 52, 16, 2, TIN[3]).hline(74, 51, 10, CRAB[2]);
  // Ice, sloping towards the customer.
  b.poly([[6, H - 16], [68, H - 16], [70, H - 6], [4, H - 6]], 0xd5e6e8).hline(6, H - 16, 62, 0xf2faf6);
  for (let i = 0; i < 26; i++) b.rect(6 + ((i * 17) % 62), H - 15 + ((i * 5) % 9), 2, 1, i % 2 ? 0xb3cfd8 : 0xf2faf6);
  for (const x of [7, 17]) smallCrab(b, x, H - 14);
  for (let i = 0; i < 3; i++) b.art(29 + i * 6, H - 15 + i * 2, ['....ss...', 'd.ssssss.', 'dssSSSsks', 'd.lllll..'], { s: [0x7f9cb8, 0xe58a68, 0x7f9cb8][i]!, S: mix([0x7f9cb8, 0xe58a68, 0x7f9cb8][i]!, C.navy, 0.3), l: 0xf4f0e4, d: 0x5f7a9a, k: GLOOM[0] });
  for (let i = 0; i < 6; i++) b.oval(54 + (i % 3) * 5, H - 12 + (i > 2 ? 4 : 0), 2.4, 1.7, 0x8d8494).rect(53 + (i % 3) * 5, H - 13 + (i > 2 ? 4 : 0), 2, 1, 0xded4d0);
  b.rect(3, H - 6, 90, 6, r[2]).hline(3, H - 6, 90, r[4]).hline(3, H - 1, 90, r[0]).rect(72, H - 17, 20, 11, r[2]).hline(71, H - 18, 22, r[4]).vline(91, H - 17, 11, r[1]);
  awning(b, 0, 28, 96, 10, [CRAB, WHITE, NAVY][coat]!, [WHITE, SEA, WHITE][coat]!, 6);
  for (const x of [1, 92]) b.rect(x, 38, 3, H - 38, r[2]).vline(x, 38, H - 38, r[4]).vline(x + 2, 38, H - 38, r[1]);
};

/** As small as a shop can be: one hatch, one stove, one pelican who counts as staff. */
const hatch = (b: Bitmap, coat: number): void => {
  const r = [CRAB, BLUE, SAND][coat]!;
  const H = b.h;
  b.rect(35, 8, 5, 14, TIN[1]).vline(35, 8, 14, TIN[3]).rect(33, 6, 9, 3, TIN[2]).hline(33, 6, 9, TIN[4]);
  if (coat !== 1) smoke(b, 37, 3, 1);
  else pelican(b, 9, 4);
  b.poly([[2, 20], [46, 14], [48, 26], [0, 26]], DRIFT[2]).line(2, 20, 46, 14, DRIFT[4]);
  laid(b, 0, 14, 48, 12, DRIFT);
  battens(b, 2, 26, 44, H - 26, r, 5);
  b.rect(0, 25, 48, 3, WHITE[2]).hline(0, 25, 48, WHITE[4]).hline(0, 27, 48, WHITE[0]).hline(2, 28, 44, r[0]);
  b.vline(2, 28, H - 28, r[4]).vline(45, 28, H - 28, r[1]);
  // The flap is up; it holds the sun off the soup.
  b.rect(6, 38, 26, 19, 0x34445e).rect(5, 37, 28, 1, WHITE[2]);
  pendant(b, 13, 38, 42);
  bust(b, 21, 56, 15, [{ shirt: 0xf3ead8, hair: 0x5a3a3a, style: 'toque' as const, hat: 0xf6efe0 }, { shirt: 0xe0b45a, hair: 0x7a4552, style: 'bun' as const, apron: 0xf3ead8 }, { shirt: 0x4f7fb0, hair: 0x2f2a3c, beard: true, skin: BROWN, apron: 0xf3ead8 }][coat]!);
  b.poly([[4, 37], [34, 37], [37, 31], [1, 31]], WHITE[2]).hline(1, 31, 36, WHITE[4]);
  for (let x = 4; x < 36; x += 6) b.rect(x, 32, 3, 5, [NAVY, CRAB, SEA][coat]![2]);
  b.rect(3, 56, 32, 3, WHITE[2]).hline(3, 56, 32, WHITE[4]).hline(3, 58, 32, WHITE[0]).hline(3, 59, 32, r[0]);
  b.rect(7, 52, 5, 4, WHITE[4]).hline(8, 51, 3, ORANGE[3]).rect(29, 51, 2, 5, CRAB[2]).rect(32, 52, 2, 4, C.taxi);
  frontDoor(b, 35, H, coat === 1 ? DOOR.mustard : DOOR.blue, 26, 'glass', 9, 27);
  // Oyster shells, a season of them.
  for (let i = 0; i < 22; i++) {
    const row = i < 10 ? 0 : i < 17 ? 1 : 2;
    const k = i - [0, 10, 17][row]!;
    b.oval(5 + row * 2 + k * 2.8, H - 1.5 - row * 2.4, 2, 1.5, (i * 7) % 3 ? 0xa79ba6 : 0x857c92).rect(4 + row * 2 + Math.round(k * 2.8), H - 2 - Math.round(row * 2.4), 2, 1, 0xe8dcd6);
  }
};

// ---------------------------------------------------------------------------------------------- towers

/** The harbour master sees every mast, and every mast can see the time. */
const watch = (b: Bitmap, coat: number): void => {
  const r = [WHITE, RUST][coat]!;
  const t = [NAVY, WHITE][coat]!;
  const H = b.h;
  // Signal mast with three flags.
  b.vline(24, 0, 22, DRIFT[1]).vline(23, 0, 22, DRIFT[3]).hline(15, 6, 18, DRIFT[2]);
  for (const [x, c, d] of [[14, CRAB[2], WHITE[4]], [30, C.taxi, NAVY[2]]] as const) b.rect(x, 7, 5, 4, c).rect(x, 12, 5, 4, d).vline(x + 5, 7, 9, 0xb9a98c);
  // A glazed room with a rail around it.
  b.poly([[8, 30], [17, 20], [31, 20], [40, 30]], t[2]).hline(17, 20, 14, t[4]).line(8, 29, 16, 20, t[4]);
  b.rect(6, 29, 36, 3, WHITE[2]).hline(6, 29, 36, WHITE[4]).hline(6, 31, 36, WHITE[0]);
  b.rect(10, 32, 28, 16, WHITE[2]);
  for (const [x, w, g] of [[11, 6, PALE], [19, 10, DEEP], [31, 6, DEEP]] as const) glass(b, x, 34, w, 11, 27, g, 11, 34, 9);
  bust(b, 24, 45, 10, coat ? { shirt: 0x3f5889, hair: 0x3a2c3c, style: 'bun', skin: BROWN } : { shirt: 0xc9594f, hair: 0x9a5a3a, style: 'bun' });
  b.rect(3, 48, 42, 3, t[2]).hline(3, 48, 42, t[4]).hline(3, 50, 42, t[0]);
  for (let x = 4; x < 45; x += 4) b.vline(x, 42, 6, WHITE[x < 24 ? 3 : 1]);
  b.hline(3, 41, 42, WHITE[4]);
  // The shaft, with its clock.
  clapboard(b, 9, 51, 30, 52, r);
  b.shade(9, 51, 30, 2, 0.8);
  b.oval(24, 65, 9.5, 9.5, t[1]).oval(24, 65, 8.4, 8.4, WHITE[4]).oval(24.5, 65.5, 7.6, 7.6, WHITE[3]);
  for (let k = 0; k < 12; k++) b.rect(Math.round(23.5 + Math.sin((k * Math.PI) / 6) * 6.6), Math.round(64.5 - Math.cos((k * Math.PI) / 6) * 6.6), 1, 1, NAVY[1]);
  b.vline(24, 60, 5, NAVY[0]).line(24, 65, 28, 67, NAVY[0]).rect(23, 64, 2, 2, CRAB[2]);
  sash(b, 20, 81, 8, 15, 28, t[coat ? 2 : 1], 1, 2, DEEP);
  ledge(b, 18, 96, 12, 2, WHITE, r[1]);
  // A small office leans against its foot.
  b.poly([[2, 112], [8, 102], [40, 102], [46, 112]], t[2]).hline(8, 102, 32, t[4]).line(2, 112, 7, 103, t[4]);
  clapboard(b, 2, 113, 44, H - 113, r);
  b.rect(0, 111, 48, 3, WHITE[2]).hline(0, 111, 48, WHITE[4]).hline(0, 113, 48, WHITE[0]);
  frontDoor(b, 6, H, coat ? DOOR.green : DOOR.wine, 29, 'glass', 13, 27);
  sash(b, 26, 119, 14, 12, 30, t[coat ? 2 : 1], 2, 1, ROOM);
  ledge(b, 24, 131, 18, 2, WHITE, r[1]);
  b.rect(27, H - 16, 13, 14, t[coat ? 1 : 2]);
  lifebuoy(b, 33, H - 9);
};

/** The light went out in 1937. The keeper stayed on, for the view. */
const lantern = (b: Bitmap, coat: number): void => {
  const r = [WHITE, BLUE, SAND][coat]!;
  const t = [CRAB, WHITE, SEA][coat]!;
  const roof = [CRAB, NAVY, RUST][coat]!;
  const H = b.h;
  // Lantern: cap, glass, gallery.
  b.vline(52, 0, 4, GLOOM[2]).rect(51, 3, 3, 2, C.taxi).poly([[43, 12], [52, 4], [61, 12]], roof[2]).line(43, 11, 51, 5, roof[4]).hline(42, 12, 20, roof[0]);
  b.rect(45, 13, 14, 13, 0x9cc3cf, MAT.window + 31).rect(46, 13, 3, 13, 0xd0e6e4, MAT.window + 31);
  b.oval(52, 20, 3.4, 4.6, 0xffe2a0, MAT.glow).oval(51.5, 19.5, 2, 3, 0xfff6dc, MAT.glow);
  for (const x of [45, 50, 54, 58]) b.vline(x, 13, 13, GLOOM[2]);
  b.rect(40, 26, 24, 3, WHITE[2]).hline(40, 26, 24, WHITE[4]).hline(40, 28, 24, WHITE[0]).hline(40, 20, 24, GLOOM[2]);
  for (let x = 40; x < 65; x += 4) b.vline(x === 64 ? 63 : x, 20, 6, GLOOM[2]);
  // The tower tapers, and its light turns round it.
  for (let y = 29; y < 74; y++) {
    const half = 8 + (y - 29) * 0.07;
    for (let x = Math.round(52 - half); x < Math.round(52 + half); x++) {
      const u = (x - 52 + half) / (2 * half);
      const band = coat === 0 && y > 40 && y < 52 ? CRAB : r;
      b.px(x, y, u < 0.1 ? band[4] : u < 0.36 ? band[3] : u < 0.72 ? band[2] : band[1]);
    }
  }
  b.rect(50, 56, 5, 9, DEEP[1], MAT.window + 32).hline(50, 56, 5, DEEP[3], MAT.window + 32).rect(48, 65, 9, 1, WHITE[4]);
  // The house, grown to it.
  b.poly([[36, 56], [68, 56], [72, 74], [0, 74], [12, 56]], roof[2]);
  laid(b, 0, 56, 72, 18, roof);
  b.hline(12, 56, 29, roof[4]).hline(62, 56, 6, roof[4]);
  for (let y = 56; y < 66; y++) for (let x = 42; x < 62; x++) {
    const half = 8 + (y - 29) * 0.07;
    const u = (x - 52 + half) / (2 * half);
    if (u >= 0 && u < 1) b.px(x, y, u < 0.1 ? r[4] : u < 0.36 ? r[3] : u < 0.72 ? r[2] : r[1]);
  }
  b.rect(41, 65, 22, 2, roof[0]);
  b.rect(16, 58, 14, 13, WHITE[2]).poly([[13, 60], [23, 51], [33, 60]], roof[1]).line(13, 59, 22, 51, WHITE[4]).line(23, 51, 33, 59, WHITE[3]).rect(18, 61, 10, 9, DEEP[1], MAT.window + 33).hline(18, 61, 10, DEEP[3], MAT.window + 33).vline(23, 61, 9, WHITE[2]);
  clapboard(b, 2, 76, 68, H - 76, r);
  b.rect(0, 73, 72, 3, WHITE[2]).hline(0, 73, 72, WHITE[4]).hline(0, 75, 72, WHITE[0]).hline(2, 76, 68, r[1]);
  for (const [i, x] of [8, 51].entries()) {
    sash(b, x, 84, 13, 16, 34 + i, t[2], 2, 2, DEEP);
    curtains(b, x, 84, 13, 16, C.paper, 0xd9cdc4);
    ledge(b, x - 2, 100, 17, 2, WHITE, r[1]);
    b.rect(x - 1, 103, 15, 4, R.wood[2]).hline(x - 1, 103, 15, R.wood[4]);
    for (let k = 0; k < 14; k += 3) b.rect(x + k, 100 + (k % 2), 2, 3, LEAF[2]).rect(x + k, 99 + (k % 2), 2, 2, [C.taxi, CRAB[2], 0xe87f9c][(coat + (k >> 2)) % 3]!);
  }
  frontDoor(b, 28, H, [DOOR.blue, DOOR.mustard, DOOR.wine][coat]!, 36, 'glass', 15, 30);
  b.rect(25, H - 34, 21, 4, WHITE[2]).hline(25, H - 34, 21, WHITE[4]).hline(25, H - 31, 21, WHITE[0]);
  if (coat === 2) art(b, 12, 100, CAT);
};

/** Fresh water for every ship, straight from the sky. */
const tank = (b: Bitmap, coat: number): void => {
  const r = [SEA, SAND, RUST][coat]!;
  const w: Ramp = [0x5a4048, 0x7f5a50, 0xa87a5e, 0xc3977a, 0xe3c4a4];
  const H = b.h;
  b.vline(24, 0, 4, GLOOM[2]).poly([[4, 15], [24, 2], [44, 15]], TIN[2]).line(4, 14, 23, 2, TIN[4]).poly([[24, 3], [44, 15], [30, 15]], TIN[1]).rect(3, 14, 42, 2, TIN[0]);
  for (let x = 7; x < 41; x++) {
    const u = (x - 7) / 34;
    b.vline(x, 16, 32, x % 4 === 3 ? w[0] : u < 0.15 ? w[3] : u < 0.3 ? w[4] : u < 0.55 ? w[3] : u < 0.8 ? w[2] : w[1]);
  }
  for (const y of [20, 29, 38, 45]) b.hline(7, y, 34, TIN[0]).hline(9, y - 1, 12, TIN[3]);
  b.rect(4, 48, 40, 3, w[1]).hline(4, 48, 40, w[4]).hline(4, 50, 40, w[0]);
  // Legs and their crosses: the harbour shows between them.
  b.line(9, 74, 39, 52, w[1]).line(9, 52, 39, 74, w[2]);
  for (const x of [7, 37]) b.rect(x, 51, 4, 25, w[2]).vline(x, 51, 25, w[4]).vline(x + 3, 51, 25, w[0]);
  b.rect(23, 51, 2, 25, TIN[1]).vline(23, 51, 25, TIN[3]);
  // Below it a pump house one could live in.
  b.poly([[4, 76], [44, 76], [48, 86], [0, 86]], DRIFT[2]).hline(4, 76, 40, DRIFT[4]);
  laid(b, 0, 77, 48, 9, DRIFT);
  battens(b, 2, 86, 44, H - 86, r, 5);
  b.rect(0, 85, 48, 3, WHITE[2]).hline(0, 85, 48, WHITE[4]).hline(0, 87, 48, WHITE[0]).vline(2, 88, H - 88, r[4]).vline(45, 88, H - 88, r[1]);
  frontDoor(b, 28, H, [DOOR.mustard, DOOR.green, DOOR.blue][coat]!, 38, 'glass', 13, 28);
  sash(b, 7, 94, 14, 13, 39, WHITE[2], 2, 1, ROOM);
  ledge(b, 5, 107, 18, 2, WHITE, r[1]);
  b.rect(8, H - 9, 13, 9, w[2]).hline(8, H - 9, 13, w[4]).hline(8, H - 5, 13, TIN[1]).oval(14, H - 11, 6, 3.6, LEAF[2]).rect(10, H - 13, 2, 2, C.taxi).rect(15, H - 14, 2, 2, C.taxi).rect(18, H - 11, 2, 2, WHITE[4]);
  lamp(b, 24, 91);
};

/** A captain's ark that will not sail again: it has geraniums. */
const ark = (b: Bitmap, coat: number): void => {
  const r = [BLUE, CRAB, SAND][coat]!;
  const h = [NAVY, SEA, CRAB][coat]!;
  const H = b.h;
  b.rect(16, 6, 4, 14, TIN[1]).vline(16, 6, 14, TIN[3]).rect(14, 4, 8, 3, TIN[2]).hline(14, 4, 8, TIN[4]);
  if (coat === 0) smoke(b, 18, 2, 1);
  // Wheelhouse, then the long cabin with a vaulted roof.
  b.rect(38, 8, 24, 20, WHITE[2]).vline(38, 8, 20, WHITE[4]).vline(61, 8, 20, WHITE[1]).rect(36, 5, 28, 4, DRIFT[2]).hline(37, 4, 26, DRIFT[4]).hline(36, 8, 28, DRIFT[0]);
  for (const x of [40, 47, 54]) glass(b, x, 12, 6, 9, 45, DEEP, 40, 12, 8);
  b.poly([[4, 28], [10, 23], [62, 23], [68, 28]], DRIFT[2]).hline(10, 22, 52, DRIFT[4]).rect(2, 27, 68, 3, WHITE[2]).hline(2, 27, 68, WHITE[4]).hline(2, 29, 68, WHITE[0]);
  clapboard(b, 5, 30, 62, 32, r);
  b.hline(5, 30, 62, r[0]);
  for (const [i, x] of [9, 50].entries()) {
    sash(b, x, 36, 13, 14, 46 + i, WHITE[2], 2, 2, DEEP);
    curtains(b, x, 36, 13, 14, C.paper, 0xd9cdc4);
    b.rect(x - 1, 52, 15, 4, R.wood[2]).hline(x - 1, 52, 15, R.wood[4]);
    for (let k = 0; k < 14; k += 3) b.rect(x + k, 49 + (k % 2), 2, 3, LEAF[2]).rect(x + k, 48 + (k % 2), 2, 2, coat === 1 ? C.taxi : CRAB[2]);
  }
  frontDoor(b, 29, 62, coat === 1 ? DOOR.blue : DOOR.wine, 46, 'glass', 13, 27);
  lamp(b, 45, 40);
  // The hull, tarred below, moored to nothing in particular.
  for (let j = 0; j < 14; j++) {
    const cut = j < 9 ? Math.round(j * 0.3) : Math.round(2.7 + (j - 9) * 1.3);
    const c = j < 3 ? WHITE : j < 9 ? h : DRIFT;
    b.hline(cut, 62 + j, 72 - cut * 2, j === 0 ? c[4] : j === 13 ? c[0] : c[c === DRIFT ? 1 : 2]).rect(72 - cut - 5, 62 + j, 5, 1, c[1]).rect(cut, 62 + j, 1, 1, c[4]);
  }
  for (const x of [14, 40, 58]) b.oval(x, 72, 3, 3, C.taxi).oval(x, 72, 1.4, 1.4, GLOOM[0]).vline(x, 65, 4, R.sand[2]);
  stilts(b, 4, 76, 64, H - 76, 15);
  b.rect(0, 74, 6, H - 74, DRIFT[2]).vline(0, 74, H - 74, DRIFT[4]).vline(5, 74, H - 74, DRIFT[0]).rect(66, 74, 6, H - 74, DRIFT[1]).vline(66, 74, H - 74, DRIFT[3]);
  // A gangway for one at a time.
  for (let i = 0; i < 9; i++) b.rect(26 + i, 63 + i * 3, 16, 3, DRIFT[i % 2 ? 2 : 3]).hline(26 + i, 65 + i * 3, 16, DRIFT[0]);
};

/** Upstairs they wait for the boats; the stair is outside because the ground floor is full of rope. */
const chandler = (b: Bitmap, coat: number): void => {
  const r = [LILAC, SEA, WHITE][coat]!;
  const t = coat === 2 ? RUST : WHITE;
  const H = b.h;
  b.rect(52, 6, 8, 16, BRICK[2]).vline(52, 6, 16, BRICK[4]).vline(59, 6, 16, BRICK[1]).rect(50, 4, 12, 3, STONE[2]).hline(50, 4, 12, STONE[4]);
  b.poly([[10, 12], [62, 12], [72, 26], [0, 26]], DRIFT[2]).hline(10, 12, 52, DRIFT[4]);
  laid(b, 0, 13, 72, 13, DRIFT);
  clapboard(b, 2, 27, 68, H - 27, r);
  b.rect(0, 25, 72, 3, t[2]).hline(0, 25, 72, t[4]).hline(0, 27, 72, t[0]).hline(2, 28, 68, r[1]);
  // The gallery, and what dries on it.
  for (const [i, x] of [8, 28].entries()) {
    sash(b, x, 35, 12, 18, 8 + i, t[2], 1, 2, DEEP);
    if ((i + coat) % 2) curtains(b, x, 35, 12, 18, C.paper, 0xd9cdc4);
    else shade(b, x, 35, 12, 8, 0xf0dfb8, 0xc9ab86);
  }
  frontDoor(b, 50, 66, [DOOR.mustard, DOOR.wine, DOOR.green][coat]!, 10, 'glass', 13, 29);
  b.rect(0, 66, 72, 3, t[2]).hline(0, 66, 72, t[4]).hline(0, 68, 72, t[0]).rect(2, 69, 68, 3, r[0]);
  for (let x = 2; x < 48; x += 4) b.vline(x, 57, 9, t[x < 30 ? 3 : 2]);
  b.hline(0, 56, 48, t[4]).hline(0, 57, 48, t[1]);
  for (const [x, w, c] of [[5, 7, C.taxi], [14, 9, 0x5f86b0], [26, 7, CRAB[2]], [35, 9, WHITE[4]]] as const) b.rect(x, 56, w, 8 + (x % 3), c).hline(x, 56, w, mix(c, C.paper, 0.5)).vline(x + w - 1, 57, 7 + (x % 3), mix(c, C.navy, 0.25)).vline(x + (w >> 1), 58, 6 + (x % 3), mix(c, C.navy, 0.15));
  // A stair down along the wall.
  for (let i = 0; i < 14; i++) {
    const y = 69 + i * 3;
    b.rect(52 - i * 1, y, 17, 3, STONE[1]).rect(52 - i, y, 17, 2, i % 2 ? STONE[3] : STONE[4]);
  }
  for (const x0 of [51, 69]) for (let i = 0; i < 42; i++) {
    const x = x0 - Math.round(i / 3);
    b.rect(x, 57 + i, 1, 2, t[x0 > 60 ? 1 : 4]);
    if (i % 7 === 3) b.vline(x, 58 + i, Math.min(11, H - 58 - i), t[2]);
  }
  // A window for people who need shackles, lanterns or an excuse.
  b.rect(4, 74, 32, 27, t[2]).hline(4, 74, 32, t[4]).vline(35, 74, 27, t[1]);
  glass(b, 6, 76, 28, 23, 11, ROOM, 6, 76, 16);
  b.hline(6, 77, 28, DRIFT[3]);
  for (const [x, c] of [[8, CRAB[2]], [17, SEA[2]], [26, C.taxi]] as const) b.vline(x + 2, 78, 3, DRIFT[3]).rect(x, 81, 6, 2, c).rect(x + 1, 83, 4, 5, 0xffe2a0, MAT.glow).rect(x, 88, 6, 2, c);
  for (const x of [8, 18, 28]) coil(b, x + 1, 95, x === 18 ? ORANGE : SAND);
  ledge(b, 2, 101, 36, 2, t, r[0]);
  b.rect(2, H - 3, 36, 3, r[1]);
};

/** For those who come back, and for those who do not. Its spire is painted new every spring. */
const chapel = (b: Bitmap, coat: number): void => {
  const r = [WHITE, BLUE][coat]!;
  const roof = [BLUE, NAVY][coat]!;
  const H = b.h;
  b.vline(24, 0, 6, C.taxi).hline(21, 2, 7, C.taxi).poly([[17, 30], [24, 5], [31, 30]], roof[2]).line(17, 29, 23, 6, roof[4]).poly([[25, 6], [31, 30], [27, 30]], roof[1]);
  b.rect(14, 29, 20, 3, WHITE[2]).hline(14, 29, 20, WHITE[4]).hline(14, 31, 20, WHITE[0]);
  clapboard(b, 16, 32, 16, 28, r);
  arch(b, 20, 36, 8, 14, 4, GLOOM[0]);
  b.art(21, 39, ['..yy..', '.yYyo.', '.yyoo.', 'yyyooo', '..kk..'], { y: 0xd6a24c, Y: 0xf4cf7e, o: 0x9a6a45, k: GLOOM[2] });
  b.poly([[3, 78], [24, 54], [45, 78]], r[2]);
  clapboard(b, 3, 76, 42, H - 76, r);
  for (let y = 57; y < 76; y += 4) for (let x = 3; x < 45; x++) if (b.get(x, y) === r[2]) b.px(x, y, mix(r[2], r[1], 0.55));
  gable(b, 0, 51, 48, 77, roof);
  // A small ship in the round window: somebody's thanks.
  b.oval(24, 72, 8, 8, WHITE[2]).ring(24, 72, 8, 1, WHITE[4]).oval(24, 72, 6, 6, 0xf3c9a4).rect(19, 74, 10, 2, 0x6f9cc8).rect(21, 76, 6, 1, 0x6f9cc8).vline(24, 67, 6, NAVY[1]).poly([[25, 67], [28, 72], [25, 72]], WHITE[4]).hline(21, 73, 7, CRAB[1]).hline(22, 74, 5, CRAB[1]);
  for (const x of [6, 35]) {
    arch(b, x - 1, 88, 9, 22, 4, WHITE[2]);
    arch(b, x, 89, 7, 21, 3, (i, j) => [0x6f9cc8, 0xe6c06a, 0x74b098, 0xd98a6f][((i > 3 ? 1 : 0) + Math.floor(j / 5)) % 4]!, MAT.glow);
    b.vline(x + 3, 89, 21, NAVY[1]);
    for (let j = 94; j < 110; j += 5) b.hline(x, j, 7, NAVY[1]);
    b.rect(x - 2, 110, 11, 2, WHITE[3]).hline(x - 2, 112, 11, r[1]);
  }
  arch(b, 16, H - 32, 16, 32, 8, WHITE[2]);
  arch(b, 18, H - 30, 12, 30, 6, NAVY[2]);
  b.vline(23, H - 30, 30, NAVY[0]).vline(24, H - 30, 30, NAVY[3]).rect(21, H - 14, 1, 3, C.taxi).rect(26, H - 14, 1, 3, C.taxi).hline(18, H - 22, 12, NAVY[1]);
  b.rect(15, H - 3, 18, 3, STONE[2]).hline(15, H - 3, 18, STONE[4]);
  for (const x of [7, 41]) b.oval(x, H - 5, 5, 5, LEAF[1]).oval(x - 1, H - 6, 4, 4, LEAF[2]).rect(x - 3, H - 8, 2, 2, WHITE[4]).rect(x, H - 6, 2, 2, CRAB[3]).rect(x + 2, H - 9, 2, 2, WHITE[4]);
};

/** A tower without windows, because what lives in it hates the sun. */
const ice = (b: Bitmap, coat: number): void => {
  const r = [WHITE, SEA][coat]!;
  const H = b.h;
  // Tower of planks, belts of iron, a small hoist house on top.
  b.rect(9, 6, 18, 12, TIN[2]).vline(9, 6, 12, TIN[4]).vline(26, 6, 12, TIN[1]).poly([[6, 7], [18, 1], [30, 7]], TIN[1]).line(6, 6, 17, 1, TIN[4]);
  b.rect(14, 9, 8, 9, GLOOM[0]);
  battens(b, 2, 18, 34, H - 18, r, 6);
  b.vline(2, 18, H - 18, r[4]).vline(35, 18, H - 18, r[1]).rect(0, 16, 38, 3, TIN[2]).hline(0, 16, 38, TIN[4]).hline(0, 18, 38, TIN[0]).hline(2, 19, 34, r[1]);
  for (const y of [40, 66]) b.rect(2, y, 34, 2, TIN[1]).hline(2, y, 34, TIN[3]);
  // A flake of snow says it all.
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI) / 3 + Math.PI / 2;
    b.line(Math.round(18.5 - Math.cos(a) * 8), Math.round(53 - Math.sin(a) * 8), Math.round(18.5 + Math.cos(a) * 8), Math.round(53 + Math.sin(a) * 8), coat ? WHITE[4] : BLUE[1]);
  }
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 + Math.PI / 2;
    const [x, y] = [18.5 + Math.cos(a) * 5, 53 + Math.sin(a) * 5];
    for (const d of [-0.7, 0.7]) b.line(Math.round(x), Math.round(y), Math.round(x + Math.cos(a + d) * 3), Math.round(y + Math.sin(a + d) * 3), coat ? WHITE[4] : BLUE[1]);
  }
  // The slide: out of the tower, over the roof, down to the carts.
  b.rect(12, 25, 14, 11, GLOOM[0]).frame(11, 24, 16, 13, WHITE[1]);
  clapboard(b, 36, 78, 34, H - 78, r);
  b.poly([[36, 68], [66, 68], [72, 79], [36, 79]], TIN[2]).hline(36, 68, 30, TIN[4]);
  ribs(b, 68, 79);
  b.rect(36, 78, 36, 3, WHITE[2]).hline(36, 78, 36, WHITE[4]).hline(36, 80, 36, WHITE[0]);
  for (const d of [0, 1, 2]) b.line(24, 34 + d, 62, 60 + d, DRIFT[4 - d * 2]!);
  for (const x of [44, 56]) b.vline(x, 36 + Math.round((x - 24) * 0.68), 68 - 36 - Math.round((x - 24) * 0.68), DRIFT[1]).vline(x + 1, 37 + Math.round((x - 24) * 0.68), 67 - 36 - Math.round((x - 24) * 0.68), DRIFT[3]);
  for (const [x, y] of [[29, 30], [43, 40], [57, 49]] as const) b.poly([[x, y], [x + 8, y + 5], [x + 5, y + 11], [x - 3, y + 6]], 0xb9dbe4).line(x, y, x + 8, y + 5, 0xf2faf6).line(x + 8, y + 5, x + 5, y + 11, 0x83b0c7);
  // Below: a thick door like a safe, and three blocks that are already dripping.
  b.rect(6, H - 40, 24, 40, WHITE[2]).hline(6, H - 40, 24, WHITE[4]).vline(29, H - 40, 40, WHITE[0]).rect(9, H - 37, 18, 37, [SEA, NAVY][coat]![2]).vline(9, H - 37, 37, [SEA, NAVY][coat]![4]).frame(11, H - 34, 14, 30, [SEA, NAVY][coat]![1]);
  for (const y of [H - 32, H - 12]) b.rect(5, y, 9, 3, TIN[3]).hline(5, y + 2, 9, TIN[0]);
  b.rect(20, H - 22, 8, 2, TIN[4]).rect(26, H - 24, 2, 6, TIN[2]);
  sash(b, 42, 88, 20, 12, 3, WHITE[2], 2, 1, ROOM);
  ledge(b, 40, 100, 24, 2, WHITE, r[1]);
  for (const [x, y] of [[38, H - 12], [51, H - 12], [44, H - 23]] as const) b.rect(x, y, 12, 11, 0xa8cfdc).rect(x + 1, y + 1, 10, 3, 0xd8eef0).hline(x, y, 12, 0xf2faf6).vline(x, y, 11, 0xf2faf6).vline(x + 11, y, 11, 0x6f9db8).line(x + 3, y + 8, x + 6, y + 5, 0xf2faf6);
  b.hline(37, H - 1, 28, 0x6f9db8).line(66, H - 1, 69, H - 26, R.wood[3]).line(67, H - 1, 70, H - 26, R.wood[1]).rect(66, H - 28, 6, 2, TIN[3]);
};

/** Its roof is a wave. Under it the bay goes on, only quieter. */
const aquarium = (b: Bitmap, coat: number): void => {
  const r = [WHITE, SAND][coat]!;
  const lid = [SEA, NAVY][coat]!;
  const H = b.h;
  const top = (x: number): number => Math.round(17 - 9 * Math.sin((x / 96) * Math.PI * 1.6 + 0.35) - x * 0.02);
  for (let x = 1; x < 95; x++) b.vline(x, top(x), H - top(x), r[2]);
  b.vline(1, top(1), H - top(1), r[4]).vline(94, top(94), H - top(94), r[1]);
  // A band of light follows the roof.
  for (let x = 6; x < 90; x++) if (x % 12 > 1) b.vline(x, top(x) + 8, 7, x % 12 < 4 ? DEEP[3] : DEEP[2], MAT.window + 4);
  for (let x = 0; x < 96; x++) {
    const y = top(Math.min(94, Math.max(1, x)));
    b.vline(x, y - 3, 6, lid[2]).vline(x, y - 3, 1, lid[4]).vline(x, y + 2, 1, lid[0]).vline(x, y + 3, 1, r[1]);
  }
  const y = 40;
  const tankH = H - y - 12;
  b.rect(4, y - 3, 64, tankH + 6, lid[1]).hline(4, y - 3, 64, lid[4]).hline(4, y + tankH + 2, 64, lid[0]);
  for (let j = 0; j < tankH; j++) b.hline(6, y + j, 60, mix(0x7fc8cf, 0x2c5f86, j / tankH), MAT.glow);
  // Light falls in from above.
  for (const x of [14, 31, 50]) for (let j = 0; j < 22; j++) for (let i = 0; i < 4; i++) b.px(x + i - (j >> 1) + 4, y + j, mix(0xa8dfe0, 0x2c5f86, 0.25 + j / 34), MAT.glow);
  // Kelp, as tall as the house.
  for (const [x, h] of [[10, 34], [15, 26], [58, 36], [62, 22]] as const) for (let j = 0; j < h; j++) {
    const sx = x + Math.round(Math.sin(j * 0.28 + x) * 1.6);
    b.vline(sx, y + tankH - j - 1, 1, LEAF[1]);
    if (j % 4 === 2) b.hline(sx + 1, y + tankH - j - 1, 3, LEAF[3]);
    if (j % 4 === 0) b.hline(sx - 3, y + tankH - j - 1, 3, LEAF[2]);
  }
  const fish = (x: number, fy: number, c: number, flip = false): void => {
    const rows = ['t..ccc..', 'tt.cwccc', '.tcccckc', 'tt.cccc.', 't...cc..'];
    b.art(x, fy, flip ? rows.map((q) => [...q].reverse().join('')) : rows, { c, t: mix(c, C.navy, 0.25), w: mix(c, C.paper, 0.6), k: GLOOM[0] });
  };
  for (const [x, dy, c, f] of [[20, 8, ORANGE[2], 0], [44, 5, C.taxi, 1], [30, 20, CRAB[3], 0], [48, 24, ORANGE[3], 1]] as const) fish(x, y + dy, c, f === 1);
  for (let i = 0; i < 9; i++) b.hline(22 + ((i * 7) % 18), y + 14 + ((i * 5) % 9), 3, 0xd6e8ea);
  // A ray, flying past; stars on the ground.
  b.poly([[24, y + 33], [33, y + 28], [42, y + 33], [33, y + 36]], 0x4b5a80).hline(29, y + 30, 6, 0x6d7a9c).line(33, y + 35, 38, y + 40, 0x4b5a80);
  b.rect(6, y + tankH - 4, 60, 4, SAND[2]).hline(6, y + tankH - 4, 60, SAND[3]);
  for (const [x, c] of [[22, CRAB[2]], [46, ORANGE[2]]] as const) b.art(x, y + tankH - 5, ['..s..', 'sssss', '.sss.', 's...s'], { s: c });
  b.vline(35, y, tankH, lid[2]).vline(36, y, tankH, lid[0]);
  // Two who should have been at school an hour ago.
  bust(b, 24, H, 17, { shirt: CRAB[2], hair: 0x4a3340, style: 'cap', hat: C.taxi, left: true });
  bust(b, 34, H, 14, { shirt: 0x5c8a6a, hair: 0x2f2a3c, style: 'bun', skin: BROWN });
  b.rect(72, 46, 20, H - 46, lid[1]).hline(72, 46, 20, lid[4]);
  frontDoor(b, 74, H, coat ? DOOR.wine : DOOR.blue, 6, 'double', 16, H - 50);
  b.rect(69, 41, 26, 4, WHITE[2]).hline(69, 41, 26, WHITE[4]).hline(69, 44, 26, WHITE[0]);
};

/** They row before breakfast, all year, and call it pleasure. */
const club = (b: Bitmap, coat: number): void => {
  const r = [RUST, SEA, SAND][coat]!;
  const t = coat === 2 ? NAVY : WHITE;
  const H = b.h;
  // A vault of shingles with a fan of glass in it.
  for (let x = 0; x < 72; x++) {
    const y = Math.round(36 - 30 * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - 36) / 36.4) ** 2)));
    b.vline(x, y, 40 - y, r[2]);
  }
  laid(b, 0, 6, 72, 34, r);
  for (let x = 0; x < 72; x++) {
    const y = Math.round(36 - 30 * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - 36) / 36.4) ** 2)));
    b.vline(x, y, 4, x < 48 ? t[3] : t[2]).vline(x, y, 1, t[4]).vline(x, y + 3, 1, t[0]);
  }
  b.rect(2, 38, 68, H - 38, r[2]);
  laid(b, 2, 38, 68, H - 38, r);
  b.vline(2, 38, H - 38, r[4]).vline(69, 38, H - 38, r[1]);
  for (let y = 15; y < 38; y++) for (let x = 14; x < 58; x++) {
    const d = Math.hypot(x + 0.5 - 36, (38 - y) * 1.02);
    if (d > 22) continue;
    const ray = Math.abs((((Math.atan2(38 - y, x + 0.5 - 36) / Math.PI) * 6 + 0.5) % 1) - 0.5) * d;
    if (d > 20 || ray < 1 || (d < 9 && d > 7.6)) b.px(x, y, t[2]);
    else b.px(x, y, (x + y) % 22 < 5 ? PALE[3] : (x + y) % 22 < 12 ? PALE[2] : PALE[1], MAT.window + 7);
  }
  // The deck, two flags, someone wrapped in a towel who has already been in.
  b.rect(0, 58, 72, 3, t[2]).hline(0, 58, 72, t[4]).hline(0, 60, 72, t[0]).hline(2, 61, 68, r[0]);
  bust(b, 21, 58, 16, [{ shirt: WHITE[3], hair: 0xb8b0b4, beard: true, skin: TANNED }, { shirt: C.taxi, hair: 0x7a4552, style: 'bun' as const }, { shirt: CRAB[3], hair: 0x2f2a3c, style: 'long' as const, skin: BROWN }][coat]!);
  for (let x = 2; x < 71; x += 4) b.vline(x, 49, 9, t[x < 40 ? 3 : 2]);
  b.hline(1, 48, 70, t[4]).hline(1, 49, 70, t[1]);
  for (const [x, c] of [[43, CRAB[2]], [54, C.taxi]] as const) b.rect(x, 49, 8, 9, c).hline(x, 49, 8, mix(c, C.paper, 0.5)).vline(x + 7, 50, 8, mix(c, C.navy, 0.25)).hline(x, 54, 8, WHITE[3]);
  // Open below: boats like needles on their racks.
  b.rect(6, 66, 42, H - 66, GLOOM[1]).frame(5, 65, 44, H - 64, t[2]).hline(5, 65, 44, t[4]).rect(6, 66, 42, 3, GLOOM[0]);
  for (const x of [12, 40]) b.rect(x, 69, 2, H - 69, DRIFT[1]).vline(x, 69, H - 69, DRIFT[3]);
  for (const [y, c] of [[76, CRAB], [86, WHITE], [96, BLUE]] as const) b.poly([[6, y], [10, y - 3], [44, y - 3], [48, y], [42, y + 2], [12, y + 2]], c[2]).hline(10, y - 3, 34, c[4]).hline(12, y + 1, 30, c[1]);
  for (const [i, x] of [18, 23, 28].entries()) b.line(x, H - 1, x + 3, H - 10, R.wood[3]).rect(x + 2, H - 13, 3, 5, i % 2 ? C.taxi : CRAB[2]);
  frontDoor(b, 53, H, [DOOR.blue, DOOR.wine, DOOR.green][coat]!, 8, 'glass', 13, 29);
  b.rect(51, H - 34, 17, 3, t[2]).hline(51, H - 34, 17, t[4]).hline(51, H - 32, 17, t[0]);
};

const MILL = ['FLOUR', 'PASTA'] as const;
/** The ships bring the wheat, the wind brings the smell. */
const mill = (b: Bitmap, coat: number): void => {
  const r = [BRICK, PLUM][coat]!;
  const H = b.h;
  // Letters on a scaffold, to be read from the other shore.
  for (let x = 4; x < 72; x += 11) b.vline(x, 20, 28, TIN[0]).line(x, 46, x + 10, 22, TIN[1]);
  b.hline(2, 24, 70, TIN[1]).hline(2, 42, 70, TIN[1]);
  lettering(b, 37, 26, MILL[coat]!, 2, 0xffe7b0, r[0], MAT.neon + 3);
  brickwork(b, 0, 48, 74, H - 48, r, 41 + coat);
  b.rect(0, 46, 74, 4, STONE[2]).hline(0, 46, 74, STONE[4]).hline(0, 49, 74, STONE[1]).hline(0, 50, 74, r[0]);
  for (let x = 2; x < 72; x += 6) b.rect(x, 52, 3, 3, r[1]).hline(x, 52, 3, r[3]);
  // A corner tower with a roof like a hat box.
  brickwork(b, 72, 22, 24, H - 22, r, 47 + coat);
  b.poly([[74, 22], [77, 8], [91, 8], [94, 22]], SEA[2]).line(74, 21, 77, 8, SEA[4]).poly([[86, 8], [91, 8], [94, 22], [88, 22]], SEA[1]).hline(77, 7, 14, SEA[4]).vline(84, 0, 7, GLOOM[2]).oval(84, 3, 1.5, 1.5, C.taxi);
  b.rect(80, 12, 8, 7, STONE[2]).rect(81, 13, 6, 5, 0xffdc98, MAT.window + 10);
  b.rect(70, 21, 26, 4, STONE[2]).hline(70, 21, 26, STONE[4]).hline(70, 24, 26, STONE[1]).hline(72, 25, 24, r[0]);
  for (const y of [32, 60]) iron(b, 78, y, 12, 18, 11 + (y >> 5), r, y === 60);
  for (const [i, x] of [6, 24, 42, 58].entries()) iron(b, x, 60, 10, 20, 13 + i, r, i === 1);
  b.rect(0, 88, 96, 3, STONE[2]).hline(0, 88, 96, STONE[4]).hline(0, 90, 96, STONE[1]).hline(0, 91, 96, r[0]);
  // Behind the glass: two mills of granite, and somebody who has to taste everything.
  b.rect(4, 96, 62, 30, STONE[2]).hline(4, 96, 62, STONE[4]).vline(65, 97, 29, STONE[1]);
  glass(b, 6, 98, 58, 26, 18, ROOM, 6, 98, 20);
  for (const x of [14, 34, 54]) pendant(b, x, 98, 102);
  for (const x of [10, 44]) b.oval(x + 7, 117, 9, 3, SAND[1]).oval(x + 7, 116, 8, 2.2, SAND[3]).hline(x + 1, 115, 8, SAND[4]).rect(x - 2, 117, 18, 6, TIN[2]).hline(x - 2, 117, 18, TIN[4]).hline(x - 2, 122, 18, TIN[0]).rect(x + 4, 108, 6, 7, STONE[1]).hline(x + 4, 108, 6, STONE[4]).vline(x + 7, 99, 9, TIN[1]);
  bust(b, 34, 123, 16, coat ? { shirt: 0xf3ead8, hair: 0x3a2c3c, style: 'toque', hat: 0xf6efe0, skin: BROWN } : { shirt: 0xf3ead8, hair: 0x9a5a3a, style: 'toque', hat: 0xf6efe0 });
  b.rect(3, 125, 64, 2, STONE[3]).hline(3, 127, 64, r[0]);
  arch(b, 74, 98, 20, H - 98, 8, STONE[2]);
  frontDoor(b, 77, H, coat ? DOOR.mustard : DOOR.green, 19, 'glass', 14, 30);
  b.rect(0, H - 4, 72, 4, r[1]).hline(0, H - 4, 72, r[3]);
};

/** The smallest house in the harbour, the biggest catch. She mends, he tells how large it was. */
const mender = (b: Bitmap, coat: number): void => {
  const r = [SEA, WHITE, CRAB][coat]!;
  const roof = coat === 1 ? RUST : DRIFT;
  const H = b.h;
  b.rect(33, 4, 7, 16, BRICK[2]).vline(33, 4, 16, BRICK[4]).vline(39, 4, 16, BRICK[1]).rect(31, 3, 11, 2, STONE[3]);
  b.poly([[8, 12], [40, 12], [48, 28], [0, 28]], roof[2]).hline(8, 12, 25, roof[4]);
  laid(b, 0, 13, 48, 15, roof);
  clapboard(b, 2, 30, 44, H - 30, r);
  b.rect(0, 27, 48, 3, WHITE[2]).hline(0, 27, 48, WHITE[4]).hline(0, 29, 48, WHITE[0]).hline(2, 30, 44, r[0]);
  // A net from the eaves to the fence, full of the morning.
  frontDoor(b, 30, H, [DOOR.mustard, DOOR.blue, DOOR.blue][coat]!, 9, 'glass', 12, 27);
  sash(b, 7, 36, 14, 13, 10, WHITE[2], 2, 2, DEEP);
  curtains(b, 7, 36, 14, 13, C.paper, 0xd9cdc4);
  ledge(b, 5, 49, 18, 2, WHITE, r[1]);
  bust(b, 14, H - 4, 20, [{ shirt: 0xe0b45a, hair: 0x9a8f9c, style: 'bun' as const, glasses: true }, { shirt: 0xc9594f, hair: 0x3a2c3c, style: 'long' as const, skin: BROWN }, { shirt: 0x3f5889, hair: 0xb8b0b4, style: 'cap' as const, hat: 0x2b3f68, beard: true, skin: TANNED }][coat]!);
  for (let y = H - 11; y < H; y++) for (let x = 3; x < 27; x++) {
    const lip = H - 11 + Math.round(2 * Math.sin(x * 0.4));
    if (y < lip) continue;
    b.px(x, y, (x + y) % 4 === 0 || (x - y + 80) % 4 === 0 ? 0x6fb0a4 : 0x35606c);
  }
  for (const [x, c] of [[5, ORANGE[2]], [12, WHITE[4]], [20, ORANGE[2]]] as const) b.oval(x + 1, H - 9, 2, 2, c);
  lamp(b, 26, 42);
};

/** Two floors, one room each, and a sunshade on top for the hour when the fog lets go. */
const perch = (b: Bitmap, coat: number): void => {
  const r = [SAND, LILAC][coat]!;
  const cloth = [CRAB, SEA][coat]!;
  const H = b.h;
  const e = 34;
  b.vline(17, 8, e - 8, DRIFT[1]).vline(18, 8, e - 8, DRIFT[3]).poly([[4, 14], [17.5, 4], [31, 14]], cloth[2]).poly([[4, 14], [17.5, 4], [12, 14]], WHITE[3]).poly([[17.5, 4], [22, 14], [27, 14]], WHITE[2]).hline(4, 14, 27, cloth[1]);
  bust(b, 9, e - 4, 15, coat ? { shirt: 0x4f7fb0, hair: 0x9a5a3a, style: 'long' } : { shirt: 0x558a6a, hair: 0x3a2c3c, style: 'bun', skin: BROWN });
  bust(b, 27, e - 4, 15, coat ? { shirt: C.taxi, hair: 0x4a3340, beard: true, left: true } : { shirt: 0xc9594f, hair: 0xd8b070, left: true });
  b.rect(12, e - 9, 12, 2, WHITE[3]).rect(15, e - 13, 2, 4, 0xd8eef0).rect(20, e - 12, 2, 3, CRAB[2]);
  b.rect(36, e - 9, 8, 6, 0xb5654c).hline(36, e - 9, 8, 0xe0a07c).oval(40, e - 14, 5, 6, LEAF[1]).oval(39, e - 15, 4, 4, LEAF[2]).rect(37, e - 17, 2, 2, C.taxi).rect(41, e - 13, 2, 2, C.taxi);
  for (let x = 1; x < 48; x += 4) b.vline(x, e - 7, 7, GLOOM[2]);
  b.hline(0, e - 8, 48, GLOOM[2]).hline(0, e - 7, 48, 0x6d7a92);
  clapboard(b, 2, e, 44, H - e, r);
  b.rect(0, e, 48, 4, WHITE[2]).hline(0, e, 48, WHITE[4]).hline(0, e + 3, 48, WHITE[0]).hline(2, e + 4, 44, r[1]);
  // A bay of glass on two brackets.
  b.rect(8, 44, 32, 28, WHITE[2]).hline(8, 44, 32, WHITE[4]).vline(8, 44, 28, WHITE[4]).vline(39, 45, 27, WHITE[0]);
  for (const [x, w, g] of [[10, 6, PALE], [18, 12, DEEP], [32, 6, DEEP]] as const) glass(b, x, 48, w, 18, 20, g, 10, 48, 11);
  curtains(b, 18, 48, 12, 18, C.paper, 0xd9cdc4);
  b.hline(10, 57, 28, WHITE[2]).rect(10, 68, 28, 3, cloth[2]).hline(10, 68, 28, cloth[4]).hline(8, 72, 32, r[0]);
  for (const x of [11, 34]) b.poly([[x, 73], [x + 4, 73], [x + (x < 20 ? 4 : 0), 78]], WHITE[1]);
  // A counter to the street.
  awning(b, 3, 80, 42, 8, cloth, WHITE, 6);
  b.rect(5, 88, 24, 16, 0x34445e);
  pendant(b, 11, 88, 91);
  bust(b, 20, 103, 13, coat ? { shirt: 0xf3ead8, hair: 0xb8b0b4, beard: true, skin: TANNED } : { shirt: 0xf3ead8, hair: 0x7a4552, style: 'bun', apron: 0xdd573e });
  b.rect(8, 98, 3, 5, WHITE[4]).rect(12, 99, 3, 4, C.taxi).rect(3, 103, 28, 3, WHITE[2]).hline(3, 103, 28, WHITE[4]).hline(3, 105, 28, WHITE[0]);
  frontDoor(b, 32, H, coat ? DOOR.wine : DOOR.blue, 21, 'glass', 12, 28);
  pot(b, 6, H - 7, ORANGE[2]);
};

/** A hut on long legs with a net as wide as itself. One turns the wheel, waits, turns it back, and has lunch. */
const dipper = (b: Bitmap, coat: number): void => {
  const r = [CRAB, WHITE, SEA][coat]!;
  const H = b.h;
  const floor = 72;
  // Two spars hold the net out to the left; a cork shows where it ends.
  b.line(40, 34, 3, 4, DRIFT[3]).line(40, 35, 3, 5, DRIFT[1]).line(44, 34, 21, 2, DRIFT[3]).line(44, 35, 21, 3, DRIFT[1]);
  for (let y = 5; y < 27; y++) {
    const u = (y - 5) / 21;
    const [x0, x1] = [Math.round(3 + 7 * u * u), Math.round(21 - 5 * u * u)];
    for (let x = x0; x <= x1; x++) if ((x + y) % 4 === 0 || (x - y + 80) % 4 === 0 || y === 26) b.px(x, y, 0x4b8a8c);
  }
  b.oval(13, 27, 2, 2, ORANGE[2]);
  // The hut.
  b.poly([[12, 44], [26, 30], [46, 40], [46, 44]], TIN[2]).line(12, 43, 26, 30, TIN[4]).line(26, 30, 46, 40, TIN[3]).line(12, 44, 46, 44, TIN[0]);
  ribs(b, 30, 44);
  battens(b, 15, 45, 29, floor - 45, r, 5);
  b.vline(15, 45, floor - 45, r[4]).vline(43, 45, floor - 45, r[1]).hline(15, 45, 29, r[0]);
  b.rect(18, 50, 14, 13, WHITE[2]).rect(19, 51, 12, 11, 0x3b4a66);
  bust(b, 25, 62, 11, [{ shirt: C.taxi, hair: 0x4a3340, style: 'cap' as const, hat: 0x4f7fb0 }, { shirt: 0x558a6a, hair: 0x2f2a3c, style: 'bun' as const, skin: BROWN }, { shirt: 0xc9594f, hair: 0xb8b0b4, beard: true, skin: TANNED }][coat]!);
  b.rect(17, 62, 16, 2, WHITE[3]);
  b.rect(35, 50, 7, floor - 50, [NAVY, CRAB, NAVY][coat]![2]).vline(35, 50, floor - 50, [NAVY, CRAB, NAVY][coat]![4]).rect(37, 53, 3, 5, DEEP[2], MAT.window + 22);
  b.rect(2, floor, 46, 3, DRIFT[2]).hline(2, floor, 46, DRIFT[4]).hline(2, floor + 2, 46, DRIFT[0]);
  for (let x = 3; x < 15; x += 4) b.vline(x, floor - 9, 9, WHITE[2]);
  b.hline(2, floor - 10, 13, WHITE[4]);
  gull(b, 1, floor - 19);
  // Legs, braces, a ladder; the water shows between them.
  for (const x of [5, 24, 42]) b.rect(x, floor + 3, 3, H - floor - 3, DRIFT[1]).vline(x, floor + 3, H - floor - 3, DRIFT[3]).rect(x, H - 6, 3, 6, mix(DRIFT[0], SEA[0], 0.5));
  b.line(8, H - 8, 24, floor + 5, DRIFT[1]).line(8, floor + 5, 24, H - 8, DRIFT[2]).line(27, H - 8, 42, floor + 5, DRIFT[1]);
  for (const x of [32, 38]) b.vline(x, floor + 3, H - floor - 3, DRIFT[4]);
  for (let y = floor + 5; y < H; y += 4) b.hline(32, y, 7, DRIFT[3]);
  b.rect(0, H - 4, 48, 4, STONE[1]).hline(0, H - 4, 48, STONE[3]);
  pot(b, 9, H - 11, ORANGE[2]);
};

/** Oak, iron and a hammer: everything that is salted here goes into one of these. */
const cooper = (b: Bitmap, coat: number): void => {
  const r = [NAVY, RUST][coat]!;
  const H = b.h;
  const barrel = (cx: number, cy: number): void => {
    b.oval(cx, cy, 6, 6, TIN[1]).oval(cx, cy, 5, 5, R.wood[2]).oval(cx - 0.8, cy - 0.8, 3.8, 3.8, R.wood[3]);
    for (const d of [-3, 0, 3]) b.vline(cx + d, cy - (d ? 3 : 5), d ? 6 : 10, R.wood[1]);
  };
  // Three on the roof beam, ready to be let down.
  for (const [x, y] of [[12, 24], [24, 24], [36, 24], [18, 14], [30, 14], [24, 6]] as const) barrel(x, y);
  b.rect(2, 30, 44, 3, DRIFT[2]).hline(2, 30, 44, DRIFT[4]);
  for (const x of [3, 42]) b.rect(x, 22, 3, 9, DRIFT[1]).vline(x, 22, 9, DRIFT[3]);
  clapboard(b, 2, 36, 44, H - 36, r);
  b.rect(0, 33, 48, 3, WHITE[2]).hline(0, 33, 48, WHITE[4]).hline(0, 35, 48, WHITE[0]).hline(2, 36, 44, r[0]);
  b.rect(5, 42, 25, H - 42, GLOOM[1]).frame(4, 41, 27, H - 40, WHITE[2]).hline(4, 41, 27, WHITE[4]).rect(5, 42, 25, 3, GLOOM[0]);
  pendant(b, 17, 42, 46);
  bust(b, 21, 74, 19, coat ? { shirt: 0x558a6a, hair: 0x2f2a3c, style: 'bun', skin: BROWN, apron: 0xb58762, left: true } : { shirt: 0xecd9b3, hair: 0x9a5a3a, beard: true, apron: 0x8a6250, left: true });
  // The one that is being made still has its staves open at the top.
  for (let i = 0; i < 6; i++) b.line(8 + i * 3, 64, 9 + i * 2.6, H - 1, R.wood[3]).line(9 + i * 3, 64, 10 + i * 2.6, H - 1, R.wood[i % 2 ? 2 : 4]);
  for (const y of [69, 77]) b.rect(8, y, 17, 2, TIN[2]).hline(8, y, 9, TIN[4]);
  frontDoor(b, 33, H, coat ? DOOR.blue : DOOR.mustard, 23, 'glass', 12, 28);
};

/** Narrow, dark and never closed. The fish over the door has been blinking since the war. */
const tavern = (b: Bitmap, coat: number): void => {
  const r = [BRICK, PLUM, BLUE][coat]!;
  const H = b.h;
  brickwork(b, 2, 14, 44, H - 14, r, 61 + coat);
  b.rect(0, 10, 48, 6, WHITE[2]).hline(0, 10, 48, WHITE[4]).hline(0, 15, 48, WHITE[0]).hline(2, 16, 44, r[0]).rect(14, 5, 20, 5, WHITE[2]).hline(14, 5, 20, WHITE[4]);
  for (let x = 3; x < 46; x += 6) b.rect(x, 16, 3, 4, WHITE[2]).vline(x + 2, 16, 4, WHITE[1]);
  for (const [i, x] of [8, 28].entries()) {
    sash(b, x, 26, 12, 20, 40 + i, WHITE[2], 1, 2, DEEP);
    if (i === coat % 2) shade(b, x, 26, 12, 9, 0xf0dfb8, 0xc9ab86);
    else curtains(b, x, 26, 12, 20, C.paper, 0xd9cdc4);
    ledge(b, x - 2, 46, 16, 2, STONE, r[1]);
  }
  // One line of light, bent into a fish.
  b.rect(8, 53, 32, 17, NAVY[0]).frame(8, 53, 32, 17, 0xd6a24c);
  b.art(12, 56, ['.......ppppppp.........', '.....pp.......pp.....p.', '...pp...........pp..pp.', '..p...p...........pp.p.', '.p.....................', '..p...............pp.p.', '...pp...........pp..pp.', '.....pp.......pp.....p.', '.......ppppppp.........'], { p: 0x8fe0dc }, MAT.neon + 6);
  b.rect(2, 74, 44, H - 74, [SEA, NAVY, CRAB][coat]![1]).rect(0, 73, 48, 3, WHITE[2]).hline(0, 73, 48, WHITE[4]).hline(0, 75, 48, WHITE[0]);
  b.rect(5, 80, 22, 20, WHITE[1]);
  glass(b, 6, 81, 20, 18, 42, ROOM, 6, 81, 12);
  for (const x of [11, 21]) pendant(b, x, 81, 84, 0xffc98e);
  bust(b, 12, 99, 12, [{ shirt: 0xe0b45a, hair: 0x4a3340, style: 'cap' as const, hat: 0x2b3f68 }, { shirt: 0x558a6a, hair: 0x9a5a3a, style: 'long' as const }, { shirt: 0x4f7fb0, hair: 0x3a2c3c, beard: true, skin: BROWN }][coat]!);
  b.rect(19, 95, 3, 4, C.taxi).hline(19, 94, 3, WHITE[4]).rect(5, 99, 22, 2, WHITE[3]);
  for (let x = 6; x < 26; x += 5) b.rect(x, 104, 4, H - 107, [SEA, NAVY, CRAB][coat]![0]);
  frontDoor(b, 31, H, [DOOR.wine, DOOR.mustard, DOOR.blue][coat]!, 43, 'glass', 13, 32);
  lamp(b, 28, 78);
};

const mids = (coats: readonly Ramp[]): number[] => coats.map((r) => r[2]);

export const WORKS: Readonly<Record<string, House>> = {
  'fw-bridge': { w: 96, h: 124, eaves: 88, walls: mids([BRICK, PLUM]), draw: bridge },
  'fw-warehouse': { w: 72, h: 140, eaves: 122, walls: mids([BRICK, SAND, PLUM]), draw: warehouse },
  'fw-smokery': { w: 72, h: 108, eaves: 48, walls: mids([PLUM, BRICK]), draw: smokery },
  'fw-yard': { w: 96, h: 106, eaves: 70, walls: mids([SEA, RUST, WHITE]), draw: yard },
  'fw-boathouse': { w: 72, h: 100, eaves: 58, walls: mids([NAVY, WHITE, RUST]), draw: boathouse },
  'fw-gear': { w: 72, h: 104, eaves: 67, walls: mids([DRIFT, WHITE, SAND]), draw: gear },
  'fw-sail': { w: 72, h: 130, eaves: 92, walls: mids([WHITE, NAVY]), draw: sail },
  'fw-stalls': { w: 96, h: 76, eaves: 48, walls: mids([WHITE, SEA, SAND]), draw: stalls },
  'fw-hatch': { w: 48, h: 78, eaves: 50, walls: mids([CRAB, BLUE, SAND]), draw: hatch },
  'fw-watch': { w: 48, h: 152, eaves: 38, walls: mids([WHITE, RUST]), draw: watch },
  'fw-lantern': { w: 72, h: 124, eaves: 48, walls: mids([WHITE, BLUE, SAND]), draw: lantern },
  'fw-tank': { w: 48, h: 124, eaves: 36, walls: mids([SEA, SAND, RUST]), draw: tank },
  'fw-ark': { w: 72, h: 90, eaves: 16, walls: [DRIFT[1], DRIFT[1], DRIFT[1]], draw: ark },
  'fw-chandler': { w: 72, h: 112, eaves: 84, walls: mids([LILAC, SEA, WHITE]), draw: chandler },
  'fw-chapel': { w: 48, h: 142, eaves: 62, walls: mids([WHITE, BLUE]), draw: chapel },
  'fw-ice': { w: 72, h: 134, eaves: 54, walls: mids([WHITE, SEA]), draw: ice },
  'fw-aquarium': { w: 96, h: 92, eaves: 66, walls: mids([WHITE, SAND]), draw: aquarium },
  'fw-club': { w: 72, h: 106, eaves: 66, walls: mids([RUST, SEA, SAND]), draw: club },
  'fw-mill': { w: 96, h: 140, eaves: 90, walls: mids([BRICK, PLUM]), shops: MILL, draw: mill },
  'fw-mender': { w: 48, h: 72, eaves: 42, walls: mids([SEA, WHITE, CRAB]), draw: mender },
  'fw-perch': { w: 48, h: 120, eaves: 84, walls: mids([SAND, LILAC]), draw: perch },
  'fw-dipper': { w: 48, h: 104, eaves: 60, walls: [DRIFT[1], DRIFT[1], DRIFT[1]], draw: dipper },
  'fw-cooper': { w: 48, h: 88, eaves: 54, walls: mids([NAVY, RUST]), draw: cooper },
  'fw-tavern': { w: 48, h: 118, eaves: 106, walls: mids([BRICK, PLUM, BLUE]), draw: tavern },
};

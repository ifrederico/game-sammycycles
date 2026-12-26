import type { Atlas } from '../../Atlas.ts';
import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { INK } from '../../Figure.ts';
import { BIG, TINY } from '../../Font.ts';
import { C, R, type Ramp } from '../../Palette.ts';
import { CAR_SIZE, PX, brakeSprite, carLayers, doorSprite, type CarId } from '../../../rideout/Contract.ts';
import { AMBER, BONE, CAB, CHROME, COAL, GLASS, LAMPLIGHT, RUBBER, flank, head, huge, inGlass, lid, pane, plate, rear, round, text, tyre, wheel, type Head } from './CarBits.ts';
import { Solid, decal, glass, type Face } from './Solid.ts';
import { strand } from './Strand.ts';

/** Metres to the left of the car from which each of the three drawings is seen: straight behind, a little, and a lot of flank. */
const FROM = [0, 1.1, 2.7] as const;

type Draw = (s: Solid, angle: number) => void;

const three = (atlas: Atlas, id: CarId, n: number, tall: number, draw: Draw, bright: readonly number[] = []): void => {
  const [w, l] = CAR_SIZE[id];
  FROM.forEach((far, k) => {
    const reach = Math.ceil(far * (l / (12 + l)) * PX) + 6;
    const half = Math.ceil((w / 2) * PX) + 6;
    const s = new Solid(reach + half * 2, tall, reach + half, k ? -w / 2 - far : 0);
    draw(s, k);
    s.b.outline(INK);
    shine(s.b, bright);
    const t = s.b.trimmed();
    atlas.add(carLayers(id, n, k as 0 | 1 | 2, false)[0]!.name, t.bmp, s.ax - t.dx, s.ay - t.dy);
  });
};

/**
 * These colours throw back the lights of the city. Only in the middle of a field: from far away what glows counts for more than what
 * does not, and it would swallow checkers and letters.
 */
const shine = (b: Bitmap, bright: readonly number[]): Bitmap => {
  const field: [x: number, y: number][] = [];
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    let all = true;
    for (let j = -2; all && j <= 2; j++) for (let i = -2; all && i <= 2; i++) all = bright.includes(b.get(x + i, y + j));
    if (all) field.push([x, y]);
  }
  for (const [x, y] of field) b.px(x, y, b.get(x, y), MAT.glow);
  return b;
};

/** The back once more, to be laid over the mirrored drawing: letters must not be mirrored. */
const face = (atlas: Atlas, id: CarId, n: number, back: Bitmap): void => {
  const b = new Bitmap(back.w, back.h).blit(back, 0, 0);
  // The outermost pixels are left out, as the two may be off by one.
  for (let y = 0; y < b.h; y++) for (const x of [0, 1, b.w - 2, b.w - 1]) b.clearPx(x, y);
  atlas.add(carLayers(id, n, 1, true)[1]!.name, b, b.w >> 1, b.h);
};

/** Lights that come on, laid over any of the three: a hot core, and a rim that spills onto the paint. As wide as high: a round lamp. */
const brakes = (atlas: Atlas, id: CarId, n: number, [x, up, sw, sh]: readonly [x: number, up: number, w: number, h: number]): void => {
  const half = Math.ceil(x + sw) + 4;
  const top = up + sh + 4;
  const b = new Bitmap(half * 2, sh + 8);
  for (const left of [half + x, half - x - sw]) {
    for (const [grow, c] of [[2, 0xd8303c], [0, 0xff4b3e], [-1.4, 0xffb27a], [-2.6, 0xfff3d9]] as const) {
      const [w, h] = [sw + grow * 2, sh + grow * 2];
      if (w < 1 || h < 1) continue;
      if (sw === sh) b.oval(left + sw / 2, 4 + sh / 2, w / 2, h / 2, c, MAT.glow);
      else b.rect(left - grow + 1, 4 - grow, w - 2, h, c, MAT.glow).rect(left - grow, 5 - grow, w, h - 2, c, MAT.glow);
    }
  }
  atlas.add(brakeSprite(id, n), b, half, top);
};

/** One door, wide open, seen from behind: its edge, the inside with its pocket, the window. Its anchor is the hinge at the flank, on the road. */
const door = (atlas: Atlas, id: CarId, t: Ramp, w: number, sill: number, belt: number, top: number): void => {
  const b = new Bitmap(w + 2, top + 1);
  const y = (up: number): number => top + 1 - up;
  b.rect(1, y(belt), w, belt - sill, t[1]).hline(1, y(belt), w, t[4]).vline(1, y(belt), belt - sill, t[3]).vline(2, y(belt), belt - sill, t[2]);
  b.rect(5, y(belt) + 4, w - 8, belt - sill - 8, RUBBER[2]).hline(5, y(belt) + 4, w - 8, RUBBER[3]).rect(6, y(sill) - 13, w - 10, 5, INK).hline(8, y(belt) + 9, 7, CHROME[3]);
  b.poly([[2, y(belt)], [7, y(top) + 1], [w + 1, y(top) + 1], [w + 1, y(belt)]], t[2]);
  b.poly([[5, y(belt) - 1], [9, y(top) + 4], [w - 1, y(top) + 4], [w - 1, y(belt) - 1]], GLASS[1], MAT.window + 40);
  b.poly([[7, y(belt) - 1], [11, y(top) + 4], [15, y(top) + 4], [11, y(belt) - 1]], GLASS[2], MAT.window + 40);
  b.rect(2, y(sill) - 5, 3, 3, 0xff6a4a, MAT.glow);
  round(b, 1, y(belt), w, belt - sill, [], [2, 1]);
  b.outline(INK);
  atlas.add(doorSprite(id), b, b.w - 1, b.h + sill - 1);
};

// ------------------------------------------------------------------------------------------------ cab and family car

interface Low {
  readonly coat: Ramp;
  readonly back: Bitmap;
  readonly side: (z: number, y: number) => number;
  readonly heads: readonly (readonly [Head, number, number])[];
  readonly roof?: (s: Solid) => void;
}

const BELT = 0.98;

/** Boot, sloping window, roof: the same bones for the cab and for everybody else. */
const low = (s: Solid, w: number, l: number, c: Low): void => {
  const t = c.coat;
  const h = w / 2;
  const side = (z: number, v: number): number => {
    const y = v + 0.02;
    for (const cz of [0.86, l - 0.9]) {
      const got = wheel(z, y, cz, 0.33);
      if (got !== -2) return got;
    }
    if (y < 0.17 || (z < 0.12 && y < 0.3)) return -1;
    // The bonnet falls away to the front.
    if (y > BELT - Math.max(0, z - 3.3) * 0.09) return -1;
    const own = c.side(z, y);
    if (own >= 0) return own;
    if (y < 0.28) return t[0];
    if (z > 0.75 && z < 3.4 && y > BELT - 0.05) return t[4];
    for (const seam of [1.28, 2.2, 3.15]) if (Math.abs(z - seam) < 0.05 && y > 0.3) return t[1];
    if (y > 0.76 && y < 0.8 && (Math.abs(z - 1.55) < 0.12 || Math.abs(z - 2.5) < 0.12)) return CHROME[3];
    return y < 0.46 ? t[1] : t[2];
  };
  const top = 0.66;
  const base = 0.86;
  const house = (z: number, v: number): number => {
    // From the belt to the roof the cabin gets shorter and narrower.
    const k = v / 0.52;
    const z0 = 0.78 + k * 0.5;
    const z1 = 3.3 - k * 0.62;
    if (z < z0 || z > z1) return -1;
    if (k > 0.92) return t[3];
    if (z < z0 + 0.16 || z > z1 - 0.08 || k < 0.05) return t[2];
    if (Math.abs(z - 2.18) < 0.07) return t[1];
    return glass(k > 0.8 ? GLASS[2] : z - z0 < 0.6 - k * 0.3 ? GLASS[2] : Math.abs(z - k * 0.6 - 2.3) < 0.12 ? GLASS[3] : GLASS[1], 41);
  };
  const window = (u: number, v: number): number => {
    const k = v / 0.69;
    const x = u - base;
    const wide = base + (top - base) * k;
    if (Math.abs(x) > wide) return -1;
    if (Math.abs(x) > wide - 0.09 || k > 0.93) return x < 0 ? t[3] : t[1];
    if (k < 0.05) return INK;
    return pane(x + wide, v, wide * 2, 0.69, 40);
  };
  const faces: Face[] = [
    { ...rear(w, 0, BELT), paint: decal(c.back) },
    { ...lid(w, BELT, 0, 0.8), lip: t[4], paint: (u, v) => (v < 0.12 && (u < 0.06 || u > w - 0.06) ? -1 : u < 0.12 ? t[4] : u > w - 0.2 ? t[2] : v > 0.7 ? t[1] : t[3]) },
    // The shoulder below the side windows.
    { o: [-h, BELT, 0.8], a: [0, 0, 2.6], b: [h - base + 0.02, 0, 0], paint: () => t[3] },
    { o: [-base, BELT, 0.78], a: [base * 2, 0, 0], b: [0, 0.48, 0.5], paint: window },
    { ...lid(top * 2, 1.47, 1.27, 1.42), lip: t[4], paint: (u) => (u < 0.08 ? t[4] : u > top * 2 - 0.16 ? t[2] : t[3]) },
    { ...lid(w - 0.16, BELT - 0.04, 3.3, l - 3.3, -0.1), paint: () => t[2] },
    { ...flank(-h, 0, BELT + 0.02, l), paint: side },
    { o: [-base, BELT, 0], a: [0, 0, l], b: [base - top, 0.49, 0], paint: house },
  ];
  s.draw(faces);
  for (const [who, x, up] of c.heads) s.stamp(head(who), x, BELT + up, 0.8, inGlass);
  c.roof?.(s);
};

/** A cab has to be a cab among all the neon as well. */
const CAB_SHINE = [CAB[2], CAB[3], CAB[4]];

const rearCab = (n: number): Bitmap => {
  const w = 84;
  const t = CAB;
  const b = new Bitmap(w, 43);
  tyre(b, 5, 14, 13);
  tyre(b, 65, 14, 13);
  b.rect(19, 34, 46, 4, INK).rect(24, 38, 36, 1, RUBBER[1]);
  // Fat hips: a light shoulder on the left, a dark one on the right.
  b.rect(1, 0, w - 2, 31, t[2]).rect(1, 0, w - 2, 1, t[4]).rect(1, 1, 3, 26, t[3]).vline(0, 4, 22, t[3]).rect(w - 7, 2, 6, 27, t[1]).vline(w - 1, 5, 21, t[1]).rect(2, 26, w - 4, 5, t[1]);
  round(b, 0, 0, w, 43, [3, 2, 1, 1]);
  // The lid of the boot.
  b.vline(20, 2, 25, t[1]).vline(21, 2, 25, t[4]).vline(63, 2, 25, t[0]).hline(21, 26, 43, t[0]);
  // The checkers run from lamp to lamp.
  for (let x = 0; x < 40; x++) for (let y = 0; y < 6; y++) b.px(22 + x, 3 + y, (Math.floor(x / 3.34) + Math.floor(y / 3)) % 2 ? C.paper : INK);
  b.hline(22, 2, 40, t[3]).hline(22, 9, 40, t[1]);
  text(b, 42, 12, n ? '7W15' : '4K72', INK, BIG);
  // Lamps: a chrome bezel, the red over the amber, and a lens in between that catches the sky.
  for (const x of [4, 66]) {
    b.rect(x, 6, 14, 16, INK).rect(x, 6, 14, 1, CHROME[4]).vline(x, 6, 16, CHROME[3]).vline(x + 13, 7, 15, CHROME[1]).hline(x, 21, 14, CHROME[1]);
    b.rect(x + 1, 7, 12, 8, COAL, MAT.glow).hline(x + 1, 7, 12, 0xef5a55, MAT.glow).rect(x + 2, 8, 3, 2, 0xff9a86, MAT.glow).hline(x + 1, 14, 12, 0x8e2338, MAT.glow);
    b.rect(x + 1, 16, 7, 5, AMBER, MAT.glow).rect(x + 8, 16, 5, 5, 0xd3d9ea).hline(x + 1, 16, 7, 0xffc67a, MAT.glow);
  }
  // The bumper has met many others. On it, what the driver thinks about the theater.
  b.rect(0, 31, w, 5, CHROME[2]).hline(1, 30, w - 2, CHROME[4]).hline(0, 31, w, CHROME[3]).hline(0, 35, w, CHROME[0]).rect(w - 8, 32, 8, 3, CHROME[1]).px(41, 33, CHROME[1]);
  b.rect(3, 28, 25, 7, n ? 0x3fa39c : C.pink).hline(3, 28, 25, n ? 0x86d5c8 : 0xffa9c6).hline(4, 34, 24, n ? 0x2b7a80 : 0xa8436f);
  text(b, 15.5, 29, n ? 'CATS!' : 'HONK!', C.paper);
  plate(b, 42, 21, n ? 'BARK 2' : 'BEEP 1', C.paper, 0xc0392f);
  // A dent, and a plaster on it.
  b.art(66, 23, ['..lll.....', '.ldddll...', 'ldDDddl...', '.lddddl...', '...lll....'], { l: t[4], d: t[0], D: 0x5d3a34 });
  b.art(72, 22, ['.pp...', 'pppp..', '.pwwp.', '..wwpp', '...ppp', '....p.'], { p: 0xf7c3a0, w: 0xffe6cf });
  b.rect(56, 38, 5, 3, CHROME[1]).hline(56, 38, 5, CHROME[3]).rect(57, 39, 3, 2, INK);
  return b;
};

/** The lamp on the roof: larger than life, because from far away it is what makes a cab a cab. */
const roofLamp = (): Bitmap => {
  const b = new Bitmap(38, 15);
  b.rect(4, 13, 30, 2, RUBBER[1]);
  b.rect(2, 1, 34, 12, LAMPLIGHT, MAT.glow).hline(4, 0, 30, C.paper, MAT.glow).hline(2, 11, 34, 0xffc861, MAT.glow).hline(3, 12, 32, 0xe89a3c, MAT.glow);
  round(b, 2, 1, 34, 12, [1]);
  text(b, 19, 3, 'TAXI', 0x9c3a2a, BIG, MAT.glow);
  b.outline(INK);
  return b;
};

const checkers = (z: number, y: number): number => (y > 0.6 && y < 0.78 && z > 0.2 && z < 4.3 ? ((Math.floor(z / 0.22) + (y > 0.69 ? 1 : 0)) % 2 ? C.paper : INK) : -1);

const rearSedan = (t: Ramp, n: number): Bitmap => {
  const w = 81;
  const b = new Bitmap(w, 43);
  tyre(b, 5, 13, 13);
  tyre(b, 63, 13, 13);
  b.rect(18, 35, 45, 4, INK);
  b.rect(1, 0, w - 2, 32, t[2]).hline(1, 0, w - 2, t[4]).rect(1, 1, 3, 25, t[3]).vline(0, 4, 22, t[3]).rect(w - 7, 2, 6, 27, t[1]).vline(w - 1, 5, 21, t[1]).rect(2, 25, w - 4, 7, t[1]);
  round(b, 0, 0, w, 43, [3, 2, 1, 1]);
  b.hline(18, 3, 45, t[1]).hline(18, 4, 45, t[3]);
  if (n === 0) {
    // One lamp from side to side.
    b.rect(4, 8, 73, 8, INK).rect(5, 9, 20, 6, COAL, MAT.glow).rect(56, 9, 20, 6, COAL, MAT.glow).hline(5, 9, 20, 0xef5a55, MAT.glow).hline(56, 9, 20, 0xef5a55, MAT.glow).rect(18, 10, 5, 5, AMBER, MAT.glow).rect(58, 10, 5, 5, AMBER, MAT.glow).rect(26, 9, 29, 6, t[1]).hline(26, 9, 29, t[2]);
  } else if (n === 1) {
    // Fins and round lamps: older than its driver.
    for (const x of [4, 63]) {
      b.oval(x + 7, 10.5, 7, 7, CHROME[3]).oval(x + 7.5, 11, 6, 6, INK).oval(x + 7, 10.5, 5, 5, COAL, MAT.glow).rect(x + 4, 7, 3, 2, 0xff9a86, MAT.glow).oval(x + 7, 11, 2, 2, AMBER, MAT.glow);
    }
    b.rect(20, 10, 41, 2, CHROME[3]).hline(20, 12, 41, CHROME[1]);
  } else {
    for (const x of [4, 69]) b.rect(x, 5, 8, 19, INK).rect(x + 1, 6, 6, 9, COAL, MAT.glow).hline(x + 1, 6, 6, 0xef5a55, MAT.glow).rect(x + 1, 16, 6, 4, AMBER, MAT.glow).rect(x + 1, 21, 6, 2, 0xd3d9ea);
    b.oval(40.5, 11, 4, 4, CHROME[2]).oval(40, 10.5, 2.5, 2.5, CHROME[4]);
  }
  b.rect(0, 29, w, 6, n === 1 ? CHROME[2] : t[1]).hline(1, 28, w - 2, n === 1 ? CHROME[4] : t[4]).hline(0, 34, w, n === 1 ? CHROME[0] : t[0]).rect(w - 7, 29, 7, 5, n === 1 ? CHROME[1] : t[0]);
  plate(b, 40.5, 19, ['ZZZ 08', 'OLD 57', 'MOO 22'][n]!, C.taxi);
  if (n === 0) b.rect(61, 19, 14, 7, C.paper).art(62, 20, ['r.r', 'rrr', 'rrr', '.r.'], { r: 0xe0454f }).rect(67, 21, 7, 1, 0x4a6188).rect(67, 23, 5, 1, 0x4a6188);
  if (n === 2) b.art(14, 20, ['.y.y.', 'yyryy', '.rrr.', 'yyryy', '.y.y.'], { y: C.paper, r: C.taxi }).art(20, 23, ['.p.', 'pyp', '.p.'], { p: C.pink, y: C.taxi });
  b.rect(18, 39, 5, 2, CHROME[1]).hline(18, 39, 5, CHROME[3]);
  return b;
};

const DENIM: Ramp = [0x1f3a7c, 0x2b5cb4, 0x3b82e0, 0x74aef4, 0xc4e0ff];
const LAGOON: Ramp = [0x155a68, 0x1f8a8c, 0x2fb8ac, 0x72dcc8, 0xcdf6e6];
const CORAL: Ramp = [0x94423e, 0xd4684e, 0xff9068, 0xffb48e, 0xffdfc4];
/** Paint, who sits in it, where its brake lights are. */
const SEDANS: readonly (readonly [Ramp, Low['heads'], readonly [number, number, number, number]])[] = [
  [DENIM, [['child', 0.3, 0], ['cap', -0.38, 0]], [16, 28, 20, 6]],
  [CORAL, [['bun', -0.36, 0], ['cap', 0.36, -0.02]], [25, 28, 10, 10]],
  [LAGOON, [['curls', -0.36, 0], ['dog', 0.32, 0]], [30, 28, 6, 9]],
];

/** A tube with a handle, a surfboard and a suitcase: nobody drives through the city with an empty roof. */
const luggage = (n: number) => (s: Solid): void => {
  if (n === 1) {
    const b = new Bitmap(44, 16);
    b.rect(1, 4, 24, 12, 0xb5624a).hline(1, 4, 24, 0xd98a66).rect(6, 4, 2, 12, 0x7a3f3a).rect(18, 4, 2, 12, 0x7a3f3a).rect(10, 2, 6, 2, 0x7a3f3a).hline(1, 15, 24, 0x7a3f3a);
    b.rect(25, 7, 18, 9, R.mint[2]).hline(25, 7, 18, R.mint[4]).vline(33, 7, 9, C.paper).hline(25, 15, 18, R.mint[1]);
    b.outline(INK);
    s.stamp(b, 0, 1.47, 1.5);
  } else if (n === 2) {
    const b = new Bitmap(56, 8).poly([[1, 4], [6, 1], [50, 1], [55, 4], [50, 7], [6, 7]], 0xffe6b0);
    b.hline(5, 2, 46, 0xfff6e2).hline(5, 5, 46, 0xe5b98a).hline(8, 4, 40, 0xef709d);
    b.outline(INK);
    s.stamp(b, 0, 1.52, 1.5);
  }
};

// ------------------------------------------------------------------------------------------------ boxes on wheels

/** Van, truck and bus: a back that is drawn by hand, a flank, and a roof if one can see it from up here. */
const box = (s: Solid, w: number, l: number, h: number, back: Bitmap, side: Face['paint'], roof: Ramp | null, floor = 0): void => {
  const faces: Face[] = [
    { ...rear(w, 0, h), paint: decal(back) },
    { ...flank(-w / 2, floor, h - floor, l), paint: (z, v) => side(z, v + floor) },
  ];
  if (roof) faces.push({ ...lid(w, h, 0.02, l), lip: roof[4], paint: (u, v) => (u < 0.12 ? roof[4] : (v * 1.2) % 1 < 0.12 ? roof[2] : roof[3]) });
  s.draw(faces);
};

const PIZZA = [
  '......cccccccc........',
  '...cccbbbbbbbbcccc....',
  '.ccbbbbbbBbbbbbbbbcc..',
  'cbbbyyyyyyyyyyybbbbbcc',
  'cbyyyyyyrrryyyyyyybbbc',
  '.yyLyyyrRrrryyyyyyyyb.',
  '.yyyyyyrrrrdyyygyyyyy.',
  '..yyyyyyrrdyyyyyyyyy..',
  '..yygyyyyyyyyyrrryyy..',
  '...yyyyyyyyyyrRrrdyy..',
  '...yyyrrryyyyrrrrdy...',
  '....yrRrrdyyyyrrdyy...',
  '....yrrrrdyyyyyyyy....',
  '.....yrrdyygyyyyyy....',
  '.....yyyyyyyyyyyy.....',
  '......yyyyyyyyyy......',
  '......yLyyrrryyy......',
  '.......yyrRrrdy.......',
  '.......yyrrrdyy.......',
  '........yyyyyy........',
  '........yyygy.........',
  '.........yyyy.........',
  '.........yyy..........',
  '..........yy..........',
  '..........yy..........',
  '..........y...........',
];
const PIZZA_KEY = { c: 0xa8623a, b: 0xe0a060, B: 0xf3c57c, y: 0xf9cf5c, L: 0xffe9a6, r: 0xe5483f, R: 0xff8a70, d: 0xa82f38, g: 0x5f9a4c };

/** A dumpling that is very pleased with itself. */
const DUMPLING = [
  '...........ww..ww..........',
  '..........wwwswwws.........',
  '........wwwswwwswws........',
  '.......wwwswwwwswwws.......',
  '.....wwwwswwwwwswwwwss.....',
  '....wwwwwwwwwwwwwwwwwss....',
  '...wwwwwwwwwwwwwwwwwwwss...',
  '..wwwwwwwwwwwwwwwwwwwwwss..',
  '..wwwwkkwwwwwwwwkkwwwwwss..',
  '.wwwwkwwkwwwwwwkwwkwwwwsss.',
  '.wwwwwwwwwwwwwwwwwwwwwwsss.',
  'wwwpppwwwkwwwwkwwwpppwwssss',
  'wwwpppwwwkkkkkkwwwpppwwssss',
  'wwwwwwwwwwkrrkwwwwwwwwsssss',
  '.wwwwwwwwwwkkwwwwwwwwwssss.',
  '.wwwwwwwwwwwwwwwwwwwwsssss.',
  '..sswwwwwwwwwwwwwwwwsssss..',
  '...ssssswwwwwwwwwsssssss...',
  '.....ssssssssssssssss......',
];

const VANS = [
  { body: BONE, low: R.red, roof: BONE },
  { body: R.red, low: CAB, roof: R.red },
] as const;

const rearVan = (n: number): Bitmap => {
  const { body: t, low: u } = VANS[n]!;
  const w = 92;
  const b = new Bitmap(w, 101);
  tyre(b, 5, 15, 16);
  tyre(b, 72, 15, 16);
  b.rect(20, 88, 52, 5, INK);
  b.rect(0, 2, w, 84, t[2]).rect(0, 0, w, 2, t[4]).rect(0, 2, 3, 82, t[3]).rect(w - 5, 2, 5, 82, t[1]);
  round(b, 0, 0, w, 101, [4, 2, 1, 1]);
  b.rect(0, 64, w, 20, u[2]).hline(0, 64, w, u[4]).rect(w - 5, 65, 5, 19, u[1]).rect(0, 65, 3, 19, u[3]).hline(0, 83, w, u[1]);
  // Two doors and what one sees through them.
  for (const x of [10, 48]) {
    b.rect(x, 7, 34, 20, INK);
    for (let j = 0; j < 18; j++) for (let i = 0; i < 32; i++) b.px(x + 1 + i, 8 + j, j < 1 ? GLASS[3] : i + j < 14 ? GLASS[2] : Math.abs(i + j - 27) < 2 ? GLASS[2] : j > 14 ? GLASS[0] : GLASS[1], MAT.window + 42);
  }
  if (n === 0) {
    // Boxes up to the roof.
    b.rect(12, 18, 14, 8, 0xc58f58, MAT.window + 42).hline(12, 18, 14, 0xe0b27c, MAT.window + 42).rect(14, 13, 11, 5, 0xe3cfae, MAT.window + 42).hline(14, 13, 11, C.paper, MAT.window + 42).rect(53, 16, 13, 10, 0xe3cfae, MAT.window + 42).hline(53, 16, 13, C.paper, MAT.window + 42).hline(53, 21, 13, 0xa8573f, MAT.window + 42);
  } else {
    b.blit(clip(tint(head('cap'), MAT.window + 42), 14), 20, 12).blit(clip(tint(head('dog'), MAT.window + 42), 16), 57, 10);
  }
  b.vline(45, 5, 79, t[0]).vline(46, 5, 79, t[4]).vline(6, 6, 76, t[1]).vline(85, 6, 76, t[0]);
  for (const y of [32, 74]) b.rect(5, y, 3, 5, CHROME[1]).rect(84, y, 3, 5, CHROME[1]);
  if (n === 0) {
    b.art(10, 32, PIZZA, PIZZA_KEY);
    const a = huge('SLICE', 1, [0xb03438, C.red, C.red]);
    b.blit(a, 41, 33);
    b.blit(huge('CITY', 2, [0xb03438, C.red, 0xff7f6e], 0xe3c39f), 36, 44);
    b.blit(huge('SLICE', 1, [C.red, C.red, C.red]), 41, 33);
    text(b, 45.5, 69, 'HOT IN 9 MINUTES', C.paper);
  } else {
    b.art(9, 32, DUMPLING, { w: C.paper, s: 0xdcbf9c, k: INK, p: C.peach, r: 0xe0454f });
    b.blit(huge('LUCKY', 1, [C.taxi, C.taxi, C.taxi]), 42, 33);
    text(b, 63, 44, 'DUMPLING', C.paper);
    b.hline(41, 53, 44, C.taxi).hline(41, 55, 44, C.taxi);
    text(b, 46, 69, 'STILL STEAMING', 0x9c2f3a);
  }
  b.rect(40, 57, 4, 2, CHROME[3]).rect(48, 57, 4, 2, CHROME[3]).hline(40, 59, 4, t[0]).hline(48, 59, 4, t[0]);
  for (const x of [1, 82]) b.rect(x, 60, 9, 21, INK).rect(x + 1, 61, 7, 10, COAL, MAT.glow).hline(x + 1, 61, 7, 0xef5a55, MAT.glow).rect(x + 2, 62, 2, 3, 0xff9a86, MAT.glow).rect(x + 1, 72, 7, 4, AMBER, MAT.glow).rect(x + 1, 77, 7, 3, 0xd3d9ea);
  b.rect(0, 84, w, 6, CHROME[2]).hline(0, 84, w, CHROME[4]).hline(0, 89, w, CHROME[0]).rect(w - 8, 85, 8, 4, CHROME[1]);
  plate(b, 46, 77, n === 0 ? 'YUM 5' : 'WOK 08', C.taxi);
  b.rect(62, 91, 6, 3, CHROME[1]).hline(62, 91, 6, CHROME[3]);
  return b;
};

/** Its upper rows only: the rest is behind the door. */
const clip = (src: Bitmap, rows: number): Bitmap => new Bitmap(src.w, rows).blit(src, 0, 0);

/** Behind glass everything is glass, so that it goes dark and lights up with it. */
const tint = (src: Bitmap, mat: number): Bitmap => {
  const b = new Bitmap(src.w, src.h);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (src.get(x, y) >= 0) b.px(x, y, mix(src.get(x, y), GLASS[1], 0.25), mat);
  return b;
};

const sideVan = (n: number): Face['paint'] => (z, y) => {
  const { body: t, low: u } = VANS[n]!;
  for (const cz of [1.05, 4.4]) {
    const got = wheel(z, y, cz, 0.37);
    if (got !== -2) return got;
  }
  if (y < 0.26) return -1;
  // The nose slopes down in front of the windscreen.
  if (z > 4.5 && y > 2.26 - (z - 4.5) * 1.1) return -1;
  if (y > 1.45 && y < 2.05 && z > 3.6 && z < 4.6) return glass(z < 3.95 ? GLASS[2] : GLASS[1], 43);
  if (Math.abs(z - 3.4) < 0.05 || Math.abs(z - 4.75) < 0.05) return t[1];
  if (y < 0.84) return y > 0.8 ? u[4] : y < 0.38 ? u[1] : u[2];
  // The name goes round the corner as a band of colour: from this side nobody can read it anyway.
  if (z > 0.35 && z < 3.1 && y > 1.1 && y < 1.75) {
    if (n === 0) return Math.abs(y - 1.42) < 0.09 + 0.16 * ((z * 1.6) % 1) ? C.red : t[2];
    return (z * 1.5) % 1 < 0.62 && y > 1.24 && y < 1.6 ? C.taxi : t[2];
  }
  return y > 2.2 ? t[4] : z < 0.08 ? t[3] : t[2];
};

const TEALBOX: Ramp = [0x4a5270, 0x8088a8, 0xb9bcd2, 0xd6d6e4, C.paper];
const SPRAY = 0x252b52;

/** Fat letters straight from the can. */
const piece = (s: string, colours: readonly number[]): Bitmap => {
  const out = new Bitmap(100, 34);
  let x = 1;
  [...s].forEach((ch, i) => {
    const c = colours[i % colours.length]!;
    const g = huge(ch, 3, [mix(c, 0x4a3f7a, 0.35), c, mix(c, C.paper, 0.7)], SPRAY);
    const l = new Bitmap(g.w + 4, g.h + 4).blit(g, 2, 2);
    // Fades towards the bottom, one drip per letter.
    for (let y = 14; y < l.h; y++) for (let k = 0; k < l.w; k++) if (l.get(k, y) === c && (y > 17 || (y + k) % 2 === 0)) l.px(k, y, mix(c, 0x4a3f7a, 0.3));
    l.outline(SPRAY, true);
    out.blit(l, x, i % 2 ? 4 : 1);
    x += g.w - 1;
  });
  return out.trimmed().bmp;
};

/** Somebody on the back wheel, in seven strokes of the can. It is an ode, after all. */
const WHEELIE = [
  '..............ppp........',
  '.............ppppp.......',
  '.............ppppp.......',
  '..............ppp........',
  '...........cccc..........',
  '.........ccccc...........',
  '........ccccccccc........',
  '........cccc....cc..yyy..',
  '.........cccc....byyyyyyy',
  '..........cccc..bbyy...yy',
  '.....bbbbbbbcccbbyyy.b.yy',
  '....b.....ccc.bb..yy...yy',
  '..yyyy...ccbbbb...yyyyyyy',
  '.yyyyyybbbbb........yyy..',
  'yyy..yyb.cc..............',
  'yy.bb.yy.................',
  'yy.bb.yy.................',
  'yyy..yyy.................',
  '.yyyyyy..................',
  '..yyyy...................',
];

const rearTruck = (n: number): Bitmap => {
  const w = 110;
  const h = 145;
  const t = n === 0 ? BONE : TEALBOX;
  const u = n === 0 ? R.leafAutumn : R.teal;
  const b = new Bitmap(w, h);
  tyre(b, 8, 20, 24);
  tyre(b, 82, 20, 24);
  b.rect(6, 119, 98, 8, RUBBER[1]).rect(28, 126, 54, 4, INK);
  b.rect(0, 0, w, 116, t[2]).rect(0, 0, w, 3, t[4]).rect(0, 3, 4, 113, t[3]).rect(w - 6, 3, 6, 113, t[1]);
  round(b, 0, 0, w, h, [2, 1]);
  // The frame, and in it the roller door with its slats.
  b.rect(7, 10, w - 14, 101, t[0]).rect(8, 11, w - 16, 99, n === 0 ? 0xe9d8b4 : 0xa9aec8);
  for (let y = 11; y < 110; y += 11) b.hline(8, y, w - 16, n === 0 ? 0xf7e9c9 : 0xc3c7dc).hline(8, y + 10, w - 16, n === 0 ? 0xcdb795 : 0x8c92b4);
  for (let x = 14; x < w - 8; x += 16) b.rect(x, 4, 6, 3, n === 0 ? AMBER : 0xf05a50, MAT.glow);
  if (n === 0) {
    // A bagel with everything, and it can see you.
    const cx = 55;
    const cy = 46;
    b.oval(cx + 2, cy + 3, 31, 30, 0xcdb795).oval(cx, cy, 31, 30, 0x9a5a34).oval(cx - 0.5, cy - 1, 29.5, 28, 0xd6904e).oval(cx - 2, cy - 4, 26, 23, 0xe9ae66).oval(cx - 5, cy - 10, 17, 11, 0xf4c686);
    b.oval(cx, cy + 1, 9, 8, 0x9a5a34).oval(cx + 0.5, cy + 2, 7.5, 6.5, 0xcdb795);
    for (const [x, y] of [[-20, -10], [-14, -17], [-4, -22], [6, -21], [15, -15], [21, -6], [-24, 2], [-21, 11], [-12, 19], [12, 20], [20, 12], [23, 4], [-9, -13], [10, -12]] as const) b.rect(cx + x, cy + y, 3, 2, C.paper).px(cx + x + 2, cy + y + 1, 0xdcc49a);
    for (const [x, y] of [[-17, -14], [1, -18], [18, -11], [-25, -4], [-16, 15], [16, 16], [24, -1], [-8, -20], [11, -18]] as const) b.rect(cx + x, cy + y, 2, 2, 0x4a3040);
    for (const x of [-15, 11]) b.rect(cx + x, cy - 6, 5, 7, C.paper).rect(cx + x + 2, cy - 5, 3, 5, INK).px(cx + x + 2, cy - 5, C.paper);
    b.art(cx - 9, cy + 13, ['kk..............kk', '.kkk..........kkk.', '...kkkkkkkkkkkk...', '.....kkkkkkkk.....'], { k: 0x6b3230 });
    b.rect(cx - 25, cy + 5, 6, 3, 0xe98a66).rect(cx + 19, cy + 5, 6, 3, 0xd87a58);
    b.blit(huge('BAGEL', 2, [0x7f3a35, 0xac5543, 0xac5543]), 12, 82);
    text(b, 88, 81, 'BROS', 0xac5543, BIG);
    text(b, 88, 91, 'ALL DAY', 0x536785);
  } else {
    // The cloud first, then the letters, then the rider.
    for (const [x, y, r] of [[22, 30, 15], [40, 23, 14], [60, 25, 16], [82, 27, 15], [30, 42, 15], [52, 45, 14], [76, 42, 16], [92, 38, 9]] as const) b.oval(x, y, r, r * 0.85, R.plum[2]);
    for (const [x, y, r] of [[22, 28, 13], [40, 21, 12], [60, 23, 14], [82, 25, 13]] as const) b.oval(x, y, r, r * 0.75, mix(R.plum[2], C.pink, 0.3));
    b.rect(0, 0, 7, 116, t[3]).rect(w - 7, 0, 1, 116, t[0]).rect(w - 6, 3, 6, 113, t[1]);
    const p = piece('WHEE!', [C.pink, C.cyan, C.taxi, C.mint, 0xff8f4a]);
    b.blit(p, Math.round(55 - p.w / 2), 20);
    for (const [x, y, l] of [[19, 52, 9], [44, 55, 6], [66, 53, 11], [84, 53, 5]] as const) b.rect(x, y, 2, l, R.plum[2]).px(x, y + l, R.plum[2]);
    const r = new Bitmap(29, 24).art(2, 2, WHEELIE, { p: 0xffd08a, c: C.pink, b: C.cyan, y: C.taxi }).outline(SPRAY, true);
    b.blit(r.scaled(1), 24, 70);
    b.hline(18, 95, 44, C.pink).hline(22, 97, 30, C.cyan).hline(60, 90, 12, C.paper).hline(64, 86, 10, C.paper);
    text(b, 80, 76, 'UPTOWN', SPRAY);
    b.art(74, 84, ['..y..', '.yyy.', 'yyyyy', 'y.y.y', '..y..'], { y: C.taxi });
  }
  b.rect(50, 106, 10, 3, CHROME[3]).hline(50, 109, 10, CHROME[0]);
  b.rect(0, 112, w, 8, u[2]).hline(0, 112, w, u[4]).hline(0, 119, w, u[0]).rect(w - 8, 113, 8, 6, u[1]);
  // The step at the back, striped so that nobody walks into it.
  for (let x = 4; x < w - 4; x++) for (let y = 0; y < 5; y++) b.px(x, 121 + y, (x + y) % 12 < 6 ? C.taxi : INK);
  b.hline(4, 125, w - 8, 0x865032);
  for (const [x, red, amber] of [[3, 4, 14], [91, 97, 92]] as const) b.rect(x, 111, 16, 9, INK).rect(red, 112, 9, 7, COAL, MAT.glow).hline(red, 112, 9, 0xef5a55, MAT.glow).rect(red + 1, 113, 3, 2, 0xff9a86, MAT.glow).rect(amber, 112, 4, 7, AMBER, MAT.glow);
  plate(b, 55, 127, n === 0 ? 'HOLE 1' : 'WHEE 7', C.taxi);
  b.rect(9, 124, 18, 9, RUBBER[2]).rect(83, 124, 18, 9, RUBBER[2]).hline(9, 124, 18, RUBBER[3]).hline(83, 124, 18, RUBBER[3]);
  return b;
};

const sideTruck = (n: number): Face['paint'] => (z, y) => {
  const t = n === 0 ? BONE : TEALBOX;
  const u = n === 0 ? R.leafAutumn : R.teal;
  for (const cz of [1.4, 6.4]) {
    // Dark rims: seen so much from behind, pale ones are holes in the tyre.
    const got = wheel(z, y, cz, 0.5, [INK, 0x8088a8, 0x46526f, 0x5a6688, 0x8088a8]);
    if (got !== -2) return got;
  }
  if (z < 5.4) {
    // Under the box it is dark down to the axles.
    if (y < 0.42) return y > 0.2 ? INK : -1;
    if (y < 0.62) return z > 2.2 && z < 5 ? RUBBER[2] : RUBBER[1];
    if (y < 0.78) return u[2];
    if (y > 3.22) return t[4];
    if (z < 0.1) return t[3];
    if (Math.abs(z - 5.36) < 0.06) return t[0];
    if (n === 0) {
      // A row of bagels rolls along it.
      const d = Math.hypot((((z - 0.3) % 1.7) - 0.85) * 1.15, y - 2);
      if (z > 0.3 && z < 5.2 && d < 0.68) return d < 0.2 ? t[2] : d > 0.6 ? 0x9a5a34 : y > 2.2 ? 0xf4c686 : 0xe0a060;
    } else {
      const c = [C.pink, C.cyan, C.taxi, C.mint, 0xff8f4a][Math.floor(z / 1.05) % 5]!;
      const k = (z / 1.05) % 1;
      const top = 2.55 + (Math.floor(z / 1.05) % 2) * 0.12;
      if (z > 0.15 && z < 5.2 && y > 1.35 && y < 2.85) return k < 0.16 || k > 0.9 || y < 1.5 || y > top ? (y > top + 0.1 || y < 1.42 ? R.plum[2] : SPRAY) : y > top - 0.12 ? mix(c, C.paper, 0.7) : y < 1.85 ? mix(c, 0x4a3f7a, 0.3) : c;
    }
    return y < 0.86 ? t[1] : t[2];
  }
  if (z < 5.55 || y > 2.65 || y < 0.4) return -1;
  if (y > 1.75 && y < 2.45 && z > 5.8 && z < 6.9) return glass(z < 6.2 ? GLASS[2] : GLASS[1], 44);
  return y > 2.58 ? u[4] : y < 0.62 ? u[0] : Math.abs(z - 5.72) < 0.05 ? u[1] : u[2];
};

const BLUE: Ramp = [0x24386a, 0x2f55a0, 0x3f74c4, 0x6b9ada, 0xa9c9ea];
const SHELL: Ramp = [0x8a8fae, 0xc6c9d8, 0xeee9df, 0xf8f1e2, 0xfffaf0];

/** The star of the musical. It honks. */
const GOOSE = [
  '......wwwww..........',
  '....wwwwwwww.........',
  '...wwwkkwwwws....oo..',
  '...wwwkkwwwwsoooooo..',
  '...wwwwwwwwsoooo.....',
  '...wwwwwwwwsrr.......',
  '....wwwwwwssoooo.....',
  '....wwwwws...ooooo...',
  '....wwwws......ooo...',
  '....wwwws............',
  '....wwwws............',
  '...wwwwws............',
  '...wwwwws............',
  '..rrrrrrrr...........',
  '.wrrrrrrrrw..........',
  'wwwwrrwwwwww.........',
  'wwwwwrwwwwwws........',
  'wwwwwwwwwwwwss.......',
];

const CAT = [
  'y.........y..........',
  'yy.......yy..........',
  'yoy.....yoy..........',
  'yyyyyyyyyyy..........',
  'yyyyyyyyyyyy.........',
  'ywkyyyywkyyy.........',
  'ywkyyyywkyyy.........',
  'yyyyyppyyyyy.........',
  'wwyykppkyyww.........',
  'yyyyykkyyyyy.........',
  '.yyyyyyyyyy..........',
  '.byyyyyyyyb..........',
  'bbbbbyybbbbb.........',
  'bbbbbbbbbbbbb........',
  'bbbbbbbbbbbbb........',
];

const rearBus = (n: number): Bitmap => {
  const w = 114;
  const h = 136;
  const t = SHELL;
  const b = new Bitmap(w, h);
  tyre(b, 8, 20, 20);
  tyre(b, 86, 20, 20);
  b.rect(28, 118, 58, 6, INK);
  b.rect(0, 0, w, 116, t[2]).rect(0, 0, w, 3, t[4]).rect(0, 3, 4, 112, t[3]).rect(w - 7, 3, 7, 112, t[1]);
  round(b, 0, 0, w, h, [7, 4, 3, 2, 1, 1]);
  // Where it goes: read from two blocks away.
  b.rect(14, 6, 86, 21, INK).rect(15, 7, 84, 19, 0x1c2540);
  b.blit(huge('M42', 2, [0xe8862c, 0xffb03a, 0xffd98a]), 18, 9);
  for (let y = 9; y < 25; y++) for (let x = 18; x < 60; x++) if (b.get(x, y) >= 0 && b.get(x, y) !== 0x1c2540) b.px(x, y, b.get(x, y), MAT.glow);
  text(b, 80, 9, 'ACROSS', 0xffb03a, TINY, MAT.glow);
  text(b, 80, 18, 'TOWN', 0xffb03a, TINY, MAT.glow);
  for (const x of [5, 102]) b.rect(x, 9, 7, 5, 0xf05a50, MAT.glow).hline(x, 9, 7, 0xff9a86, MAT.glow);
  // The poster of the season.
  b.rect(9, 31, 96, 45, INK).rect(10, 32, 94, 43, n === 0 ? C.taxi : 0x3fa39c).hline(10, 32, 94, n === 0 ? CAB[4] : 0x86d5c8).hline(10, 74, 94, n === 0 ? CAB[1] : 0x2b7a80);
  if (n === 0) {
    const g = new Bitmap(21, 18).art(0, 0, GOOSE, { w: 0xfffaf0, s: 0xcfc9dc, k: INK, o: 0xf07a2c, r: 0xe0454f });
    b.blit(g.scaled(2), 11, 38);
    for (const [x, y, x1, y1] of [[52, 46, 58, 41], [54, 50, 62, 49]] as const) b.line(x, y, x1, y1, C.red);
    b.blit(huge('HONK!', 2, [0xb03438, 0xe5383a, 0xff7f6e], 0xb0692c), 45, 38);
    text(b, 73, 58, 'THE MUSICAL', INK);
    text(b, 73, 66, 'IT IS LOUD', 0xb03438);
  } else {
    const g = new Bitmap(13, 15).art(0, 0, CAT, { y: 0xf2a03c, o: 0xf59ac0, w: C.paper, k: INK, p: 0xef709d, b: 0x24386a });
    b.blit(g.scaled(2), 14, 41);
    b.blit(huge('CATS', 2, [0xe8c56a, C.paper, C.paper], 0x2b7a80), 48, 36);
    text(b, 74, 54, '& CABS', C.taxi, BIG);
    text(b, 74, 66, 'NINE LIVES', C.paper);
  }
  // Blue belly, gold line, and the flaps the engine breathes through.
  b.rect(0, 79, w, 37, BLUE[2]).hline(0, 79, w, C.taxi).hline(0, 80, w, C.taxi).hline(0, 81, w, BLUE[3]).rect(0, 82, 4, 34, BLUE[3]).rect(w - 7, 81, 7, 35, BLUE[1]).hline(0, 115, w, BLUE[0]);
  b.rect(24, 84, 66, 27, BLUE[0]).rect(25, 85, 64, 25, BLUE[1]);
  for (let y = 87; y < 100; y += 3) b.hline(28, y, 27, INK).hline(28, y + 1, 27, BLUE[3]).hline(59, y, 27, INK).hline(59, y + 1, 27, BLUE[3]);
  b.vline(57, 85, 25, BLUE[0]).rect(52, 104, 3, 2, CHROME[3]).rect(60, 104, 3, 2, CHROME[3]);
  for (const x of [6, 94]) {
    b.oval(x + 7, 91, 7, 7, CHROME[2]).oval(x + 7, 91, 6, 6, INK).oval(x + 7, 91, 5, 5, COAL, MAT.glow).rect(x + 4, 88, 3, 2, 0xff9a86, MAT.glow);
    b.oval(x + 7, 105, 6, 6, CHROME[1]).oval(x + 7, 105, 5, 5, INK).oval(x + 7, 105, 4, 4, AMBER, MAT.glow).rect(x + 5, 102, 2, 2, 0xffd08a, MAT.glow);
  }
  b.rect(1, 116, w - 2, 7, RUBBER[2]).hline(1, 116, w - 2, RUBBER[4]).hline(1, 122, w - 2, INK).rect(w - 9, 117, 8, 5, RUBBER[1]);
  plate(b, 57, 111, 'M42-07', C.paper);
  b.rect(16, 122, 8, 5, CHROME[1]).hline(16, 122, 8, CHROME[3]).rect(18, 124, 4, 3, INK);
  return b;
};

const sideBus: Face['paint'] = (z, y) => {
  for (const cz of [2.7, 8.4]) {
    const got = wheel(z, y, cz, 0.48);
    if (got !== -2) return got;
  }
  if (y < 0.4) return -1;
  if (y > 1.4 && y < 2.45 && z > 0.4) {
    const k = (z - 0.4) % 1.3;
    if (k > 1.16) return INK;
    return glass(y > 2.3 ? GLASS[3] : k + (2.45 - y) < 0.7 ? GLASS[2] : y < 1.75 && k > 0.4 && k < 0.95 ? 0x222c4c : GLASS[1], 45);
  }
  if (y > 2.98) return SHELL[4];
  if (y > 1.24 && y < 1.3) return C.taxi;
  if (y < 1.24) return y < 0.52 ? BLUE[0] : y > 1.16 ? BLUE[3] : BLUE[2];
  return z < 0.12 ? SHELL[3] : SHELL[2];
};

// ------------------------------------------------------------------------------------------------ the carriage

/** The horse, as much of it as one sees past the driver: a crest, two ears, a plume, and one eye on whatever comes from behind. */
const horse = (): Bitmap => {
  const b = new Bitmap(50, 62);
  const coat = (lit: number): number => (lit > 0.55 ? 0xc98a5e : lit > -0.35 ? 0xa0603f : 0x74423a);
  strand(b, [[12, 62], [15, 44], [22, 28], [27, 20]], (t) => 11.5 - t * 4.5, (_t, _k, lit) => coat(lit));
  strand(b, [[25, 19], [33, 25], [41, 33]], (t) => 7.6 - t * 2.4, (_t, _k, lit) => coat(lit));
  strand(b, [[38, 31], [42, 35]], () => 4.6, (_t, _k, lit) => (lit > 0.3 ? 0x8d5b52 : 0x5d3a3c));
  b.poly([[20, 14], [21, 3], [27, 13]], 0xa0603f).poly([[22, 13], [22, 6], [25, 12]], 0x5d3a3c).poly([[27, 14], [31, 4], [33, 16]], 0x74423a);
  // The mane falls to our side.
  strand(b, [[23, 12], [16, 24], [9, 40], [5, 58]], (t) => 5 + Math.sin(t * 21) * 1.2, (_t, k, lit) => (Math.abs(((k * 2 + 5) % 1) - 0.5) < 0.12 ? 0x231a30 : lit > 0.3 ? 0x5c4468 : 0x3a2a44));
  b.rect(31, 21, 4, 4, INK).rect(31, 21, 2, 2, C.paper).px(42, 36, INK);
  // Bridle and plume.
  strand(b, [[27, 26], [34, 18]], () => 1.1, () => C.taxi);
  strand(b, [[35, 33], [40, 27]], () => 1.1, () => C.taxi);
  strand(b, [[25, 11], [26, 4], [32, 1]], (t) => 2 + Math.sin(t * Math.PI) * 2, (_t, _k, lit) => (lit > 0.2 ? 0xffa0cc : 0xf0508c));
  return b.outline(INK);
};

const coachman = (): Bitmap => {
  const b = new Bitmap(36, 54);
  b.rect(10, 2, 16, 15, 0x323a66).rect(10, 2, 3, 15, 0x5c6aa6).rect(23, 2, 3, 15, 0x20264a).hline(10, 1, 16, 0x5c6aa6).rect(10, 12, 16, 4, 0xf0508c).rect(10, 12, 3, 4, 0xffa0cc).rect(5, 17, 26, 3, 0x323a66).hline(5, 17, 26, 0x6c7ab8);
  // Ears, a neck, and white hair combed down to the collar, in locks.
  b.oval(10, 23, 2.4, 3, 0xe3a877).oval(26, 23, 2.4, 3, 0xb97c57).rect(10, 22, 1, 2, 0xb97c57).rect(13, 25, 10, 5, 0xb97c57).rect(13, 27, 5, 3, 0xe3a877);
  b.rect(11, 20, 14, 5, 0xd9d3e4).rect(12, 25, 12, 2, 0xd9d3e4).rect(14, 27, 8, 1, 0xb9b2cc).rect(11, 20, 4, 5, 0xf8f5fb).rect(22, 20, 3, 5, 0xa59dbe).rect(11, 20, 14, 1, 0x9a92b4);
  for (const [x, y] of [[14, 23], [17, 22], [20, 23]] as const) b.vline(x, y, 4, 0xb3abc8);
  b.poly([[8, 29], [28, 29], [34, 38], [35, 54], [1, 54], [2, 38]], 0x3f6f9a).poly([[8, 29], [13, 29], [8, 54], [1, 54], [2, 38]], 0x6b9cc4).poly([[26, 29], [28, 29], [34, 38], [35, 54], [30, 54]], 0x2c4e78).rect(9, 28, 18, 3, C.paper).vline(18, 33, 20, 0x2c4e78).rect(16, 41, 2, 2, C.taxi).rect(20, 41, 2, 2, C.taxi);
  return b.outline(INK);
};

const carriage = (s: Solid, angle: number): void => {
  const W: Ramp = [0x8f8aa6, 0xcfc9d6, 0xf7efe2, 0xfff6e8, 0xfffdf6];
  const red = R.red;
  // First the horse, far ahead; then the driver on his high seat; then the two behind the hood.
  s.stamp(horse(), 0.5, 0.72, 3.3);
  s.stamp(coachman(), -0.24, 0.9, 1.9);

  if (angle) {
    const spin = (z: number, r: number): Face => ({ ...flank(-0.88, 0, r * 2, r * 2, z - r), paint: (u, v) => {
      const d = Math.hypot(u - r, v - r);
      if (d > r) return -1;
      if (d > r * 0.88) return INK;
      if (d > r * 0.66) return red[3];
      if (d < r * 0.24) return C.taxi;
      return Math.abs(Math.sin(Math.atan2(v - r, u - r) * 3)) > 0.8 ? red[2] : -1;
    } });
    s.draw([
      spin(2.95, 0.42),
      { ...flank(-0.72, 0.5, 1, 2.75, 0.05), paint: (z, v) => {
        // Between the wheels it hangs like a boat, with a door one can step over.
        const dip = 0.06 + 0.3 * ((z - 1.35) / 1.35) ** 2;
        const top = z < 0.55 ? 0.92 : z < 0.95 ? 0.8 : z < 1.75 ? 0.66 : 0.84;
        if (v < dip || v > top) return -1;
        if (z < 0.6 && v > 0.62) return v > top - 0.08 ? 0x6c74a4 : 0x3b3f66;
        return v > top - 0.1 ? C.taxi : v < dip + 0.09 ? 0xc27c38 : Math.abs(z - 0.95) < 0.06 || Math.abs(z - 1.75) < 0.06 ? W[1] : v < dip + 0.26 ? W[1] : W[2];
      } },
      // The seat of the coachman, and what holds it all together.
      { ...flank(-0.72, 0.62, 0.72, 1, 2.35), paint: (z, v) => (v > 0.62 ? red[4] : z > 0.7 && v > 0.45 ? -1 : v < 0.12 ? red[1] : red[2]) },
      { ...flank(-0.74, 0.46, 0.12, 3.2, 0.1), paint: () => red[1] },
    ]);
  }
  const b = new Bitmap(82, 74);
  // Wheels, as thin as they are from behind, but round enough to be wheels.
  for (const x of [1, 70]) {
    b.oval(x + 5.5, 48, 5.5, 25, INK).oval(x + 5.5, 48, 4.4, 22.5, red[2]).oval(x + 5, 47, 3.6, 21, red[3]).oval(x + 6, 48.5, 3, 19, 0x7a2338);
    b.rect(x + 4, 28, 2, 40, red[2]).rect(x + 1, 47, 9, 2, red[3]).oval(x + 5.5, 48, 3, 3, C.taxi);
  }
  b.rect(10, 52, 62, 3, red[1]).hline(10, 52, 62, red[3]);
  // The shell, round like a teacup, with a gold line and a crest.
  for (let y = 0; y < 34; y++) {
    const cut = y < 26 ? Math.max(0, 2 - y) : Math.round(((y - 25) / 9) ** 2 * 13);
    for (let x = 13 + cut; x < 69 - cut; x++) b.px(x, 20 + y, x < 16 + cut ? W[4] : x > 62 - cut ? W[1] : y > 27 ? W[1] : W[2]);
  }
  b.hline(15, 22, 52, C.taxi).hline(15, 23, 52, 0xc27c38).hline(17, 43, 48, C.taxi);
  b.art(35, 27, ['..rr.rr..', '.rRrrrrr.', '.rrrrrrr.', '..rrrrr..', 'y..rrr..y', '.yy.r.yy.', '...yyy...'], { r: red[2], R: red[4], y: C.taxi });
  // Two of them under the folded hood. One head leans on the other.
  const p = new Bitmap(56, 26);
  p.poly([[4, 26], [5, 21], [10, 18], [21, 18], [26, 21], [27, 26]], 0x4f9a8a).hline(9, 19, 13, 0x7cc4ae).rect(13, 15, 7, 4, 0x96624e);
  p.oval(16, 10, 6.6, 7, 0x6b3a34).oval(14.5, 7.5, 4, 3.6, 0x8f5245).rect(12, 6, 3, 1, 0xb87a62).oval(9.6, 12, 1.6, 2.2, 0xc78a66).rect(12, 14, 9, 2, 0x54302e);
  p.poly([[24, 26], [25, 21], [30, 18], [41, 18], [47, 21], [48, 26]], 0xd8659a).hline(29, 19, 13, 0xf59ac0).rect(30, 15, 6, 4, 0xba7c5a);
  p.oval(32.5, 12, 6.4, 6, 0xe7b64c).oval(30.5, 12, 3, 4, 0xffdc86).vline(33, 12, 6, 0xbf8434).vline(36, 11, 6, 0xbf8434).rect(29, 17, 7, 1, 0xbf8434);
  p.oval(32.5, 5, 6, 4, C.paper).rect(23, 8, 19, 3, C.paper).hline(26, 7, 13, 0xf078a8).hline(24, 10, 17, 0xcfbfc8).px(29, 3, 0xffffff);
  p.outline(INK);
  b.blit(p, 13, -3);
  b.rect(12, 17, 58, 6, 0x3b3f66).hline(13, 16, 56, 0x6c74a4).hline(12, 19, 58, 0x565f92).hline(12, 22, 58, 0x252b4d);
  // Roses all along the edge.
  for (let i = 0; i < 9; i++) {
    const x = 12 + i * 6.4;
    const y = 20 + Math.round(Math.sin((i / 8) * Math.PI) * 5);
    b.oval(x + 3, y + 2, 3.4, 2.6, i % 2 ? 0x4f9a5b : 0x6fb86a).oval(x + 3, y + 1, 2.4, 2.2, [0xf0508c, C.paper, C.taxi][i % 3]!).rect(x + 2, y, 1, 1, [0xffa9c6, 0xfff6e8, 0xffe9a6][i % 3]!);
  }
  for (const x of [15, 61]) b.rect(x, 33, 6, 8, C.taxi).rect(x + 1, 34, 4, 6, COAL, MAT.glow).rect(x + 1, 34, 2, 2, 0xff9a86, MAT.glow);
  b.outline(INK);
  s.stamp(b, 0, 0, 0);
};

/** In several helpings, so that the page stays alive while they are painted. */
export const CAR_PARTS: readonly ((atlas: Atlas) => void)[] = [
  ...[0, 1].map((n) => (atlas: Atlas): void => {
    three(atlas, 'taxi', n, 100, (s) => low(s, 1.9, 4.6, {
      coat: CAB, back: rearCab(n), side: checkers,
      heads: n === 0 ? [['cap', -0.4, 0], ['bun', 0.36, 0]] : [['cap', -0.4, 0], ['dog', 0.3, 0]],
      roof: (at) => at.stamp(roofLamp(), 0, 1.47, 1.6),
    }), CAB_SHINE);
  }),
  ...[0, 1].map((n) => (atlas: Atlas): void => {
    face(atlas, 'taxi', n, shine(rearCab(n), CAB_SHINE));
    brakes(atlas, 'taxi', n, [25, 28, 12, 8]);
  }),
  (atlas) => {
    // The lamp on the roof, where it stands on the two mirrored drawings.
    for (const k of [1, 2] as const) {
      const s = new Solid(160, 100, 80, 0.95 + FROM[k]);
      const t = s.stamp(roofLamp(), 0, 1.47, 1.6).b.trimmed();
      atlas.add(`ro-car-taxi-sign-${k}`, t.bmp, s.ax - t.dx, s.ay - t.dy);
    }
    door(atlas, 'taxi', CAB, 42, 9, 43, 64);
    door(atlas, 'sedan', DENIM, 41, 9, 43, 62);
    door(atlas, 'van', BONE, 43, 13, 60, 92);
  },
  ...SEDANS.map(([coat, heads, lamps], n) => (atlas: Atlas): void => {
    three(atlas, 'sedan', n, 100, (s) => low(s, 1.85, 4.5, { coat, back: rearSedan(coat, n), side: () => -1, heads, roof: luggage(n) }));
    face(atlas, 'sedan', n, rearSedan(coat, n));
    brakes(atlas, 'sedan', n, lamps);
  }),
  ...[0, 1].flatMap((n) => [
    (atlas: Atlas): void => {
      three(atlas, 'van', n, 140, (s) => box(s, 2.1, 5.4, 2.3, rearVan(n), sideVan(n), VANS[n]!.roof));
      face(atlas, 'van', n, rearVan(n));
      brakes(atlas, 'van', n, [37, 30, 7, 10]);
    },
    (atlas: Atlas): void => {
      three(atlas, 'truck', n, 160, (s) => box(s, 2.5, 7.5, 3.3, rearTruck(n), sideTruck(n), null));
      brakes(atlas, 'truck', n, [42, 26, 9, 7]);
    },
    (atlas: Atlas): void => {
      three(atlas, 'bus', n, 150, (s) => box(s, 2.6, 11, 3.1, rearBus(n), sideBus, null));
      brakes(atlas, 'bus', n, [39, 40, 10, 10]);
    },
  ]),
  (atlas) => three(atlas, 'carriage', 0, 150, carriage),
];

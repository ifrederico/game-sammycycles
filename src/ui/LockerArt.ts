import type { Atlas } from '../art/Atlas.ts';
import { Bitmap, mix } from '../art/Bitmap.ts';
import { C } from '../art/Palette.ts';

/** Pixels of the small pictures in the locker, frame included. */
export const VIEW = { w: 44, h: 26 } as const;

const FRAME = 0x0b1022;
/** The street falls to the right, from row to row. */
const road = (x: number): number => Math.round(18 + 2.5 * Math.sin((x - 8) / 11));
/** Three houses on it: where, how high, wall and roof. */
const HOUSES = [[5, 11, 0xd9665c, 0x7d3440], [14, 13, 0xf0d9a8, 0x8a5a44], [23, 10, 0x5fb0a2, 0x2f5a62]] as const;

interface Sky {
  /** From the top down to the roofs. */
  from: number;
  to: number;
  sun?: number;
  street?: number;
  /** What lies on roofs and street. */
  lid?: number;
}

/** One street of the hills, as large as a stamp. */
const street = ({ from, to, sun = C.taxi, street: tar = 0x3c4468, lid }: Sky): Bitmap => {
  const b = new Bitmap(VIEW.w, VIEW.h);
  for (let y = 0; y < VIEW.h; y++) b.hline(0, y, VIEW.w, mix(from, to, Math.min(1, Math.floor(y / 3) / 5)));
  if (sun >= 0) for (let y = 2; y < 11; y++) for (let x = 32; x < 41; x++) if (Math.hypot(x - 36, y - 6) < 4.2) b.px(x, y, sun);
  for (const [x, high, wall, roof] of HOUSES) {
    const foot = road(x + 4) + 2;
    b.rect(x, foot - high, 8, high, wall);
    b.rect(x, foot - high, 1, high, mix(wall, 0xffffff, 0.35));
    b.rect(x - 1, foot - high - 1, 10, 2, lid ?? roof);
    b.rect(x + 2, foot - high - 3, 4, 2, lid ?? roof);
    for (const wx of [2, 5]) b.rect(x + wx, foot - high + 3, 2, 3, 0x2c3a5e);
  }
  for (let x = 0; x < VIEW.w; x++) {
    b.rect(x, road(x), 1, VIEW.h, tar);
    b.rect(x, road(x), 1, lid === undefined ? 1 : 3, lid ?? C.paper);
  }
  return b;
};

const DAY: Sky = { from: 0x6fa8d8, to: 0xf6cfa6 };

/** Every pixel through the same glass. */
const through = (b: Bitmap, glass: (rgb: number, x: number, y: number) => number): Bitmap => {
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) b.px(x, y, glass(b.get(x, y), x, y));
  return b;
};
const bright = (rgb: number): number => ((rgb >> 16) * 0.3 + ((rgb >> 8) & 255) * 0.59 + (rgb & 255) * 0.11) / 255;

const cloud = (b: Bitmap, x: number, y: number, rgb: number): void => {
  b.rect(x + 2, y, 5, 2, rgb);
  b.rect(x, y + 2, 11, 3, rgb);
  b.rect(x + 5, y - 1, 4, 3, mix(rgb, 0xffffff, 0.25));
};
const rain = (b: Bitmap, from: number): void => {
  for (let i = 0; i < 26; i++) {
    const [x, y] = [(i * 17) % VIEW.w, (i * 7) % 21];
    if (x < from) continue;
    b.px(x, y, 0xd6ecfa);
    b.px(x - 1, y + 1, 0xd6ecfa);
    b.px(x - 1, y + 2, 0x9cc4e4);
  }
};

/** What the city looks like in each picture, in the order of the locker. */
const PICTURES: readonly (() => Bitmap)[] = [
  () => street(DAY),
  () => through(street(DAY), (rgb, x, y) => [0x071821, 0x306850, 0x86c06c, 0xe0f8cf][Math.min(3, Math.max(0, Math.floor(bright(rgb) * 4.4 + ((x + y) % 2) * 0.16)))]!),
  () => {
    const b = street({ from: 0x120f30, to: 0x4a2468, sun: 0xf2f0ff, street: 0x17142e });
    for (const [i, [x, high]] of HOUSES.entries()) {
      const top = road(x + 4) + 2 - high;
      b.rect(x, top, 8, high, 0x241c48);
      for (const wx of [2, 5]) b.rect(x + wx, top + 3, 2, 3, 0xffd45e);
      b.rect(x, top + 7, 8, 1, [0xff5aa8, 0x4ce0e6, 0xff5aa8][i]!);
    }
    for (let x = 0; x < VIEW.w; x++) b.px(x, road(x), x % 9 < 5 ? 0xff5aa8 : 0x4ce0e6);
    return b;
  },
  () => through(street(DAY), (rgb, x, y) => {
    // A tube: dark lines, and round at the corners.
    const [dx, dy] = [Math.min(x, VIEW.w - 1 - x), Math.min(y, VIEW.h - 1 - y)];
    if (dx + dy < 5) return FRAME;
    return y % 2 ? mix(rgb, 0x05070f, 0.5) : mix(rgb, 0xffffff, 0.12);
  }),
  () => through(street(DAY), (rgb, x, y) => (bright(rgb) > ((x + y) % 2 ? 0.44 : 0.56) ? 0xf6f2ea : 0x0c0c12)),
];

const SKIES: readonly (() => Bitmap)[] = [
  () => {
    // Half and half: nobody knows what comes.
    const [b, wet] = [street({ ...DAY, sun: -1 }), street({ from: 0x465878, to: 0x8c9cb4, sun: -1, street: 0x2c3454 })];
    rain(wet, 0);
    for (let y = 0; y < VIEW.h; y++) for (let x = 27 - (y >> 1); x < VIEW.w; x++) b.px(x, y, wet.get(x, y));
    for (let y = 2; y < 11; y++) for (let x = 4; x < 14; x++) if (Math.hypot(x - 8, y - 6) < 4.2 && y < 7) b.px(x, y, C.taxi);
    cloud(b, 29, 3, 0xb9c4d6);
    return b;
  },
  () => street({ from: 0x3f9ae0, to: 0xb4e0f2 }),
  () => {
    const b = street({ from: 0x3c4c6c, to: 0x7f90aa, sun: -1, street: 0x2c3454 });
    cloud(b, 3, 3, 0x9aa8c0);
    cloud(b, 28, 3, 0xb4c0d2);
    rain(b, 0);
    return b;
  },
  () => through(street({ from: 0xb4c0c8, to: 0xdcdcd4, sun: 0xf6efd8 }), (rgb, x, y) => mix(rgb, 0xd8dcda, Math.min(0.9, (y > 11 && y < 18 ? 0.72 : 0.38) + (Math.floor(y + Math.sin(x / 7) * 1.5) % 5 < 2 ? 0.16 : 0)))),
  () => {
    const b = street({ from: 0x8aa2c4, to: 0xd4deec, sun: -1, lid: 0xffffff });
    for (let i = 0; i < 24; i++) b.rect((i * 19) % VIEW.w, (i * 11) % 22, i % 3 ? 1 : 2, i % 3 ? 1 : 2, 0xffffff);
    return b;
  },
  () => {
    const b = street({ from: 0x7f9cc0, to: 0xf4c98a, sun: -1 });
    for (const [x, y, w] of [[2, 3, 15], [20, 6, 12], [30, 3, 11], [32, 11, 10]] as const) b.hline(x, y, w, 0xf2f6fa);
    for (let i = 0; i < 13; i++) {
      const [x, y] = [(i * 13 + 4) % (VIEW.w - 3), (i * 5 + 1) % 17];
      b.rect(x, y, 2, 1, [0xe8622c, 0xf0a030, 0xb83a2a][i % 3]!);
      b.px(x + (i % 2 ? 2 : 0), y + 1, [0xe8622c, 0xf0a030, 0xb83a2a][i % 3]!);
    }
    return b;
  },
];

/** For what cannot be worn: `view-mode-0` and on, `view-weather-0` and on. */
export const drawLocker = (atlas: Atlas): void => {
  for (const [slot, all] of [['mode', PICTURES], ['weather', SKIES]] as const) {
    all.forEach((draw, i) => {
      const b = draw();
      b.rect(0, 0, VIEW.w, 1, FRAME).rect(0, VIEW.h - 1, VIEW.w, 1, FRAME).rect(0, 0, 1, VIEW.h, FRAME).rect(VIEW.w - 1, 0, 1, VIEW.h, FRAME);
      atlas.add(`view-${slot}-${i}`, b, 0, 0);
    });
  }
};

import type { Atlas } from './Atlas.ts';
import { Bitmap, mix } from './Bitmap.ts';
import { C, type Ramp, ramp } from './Palette.ts';
import { clamp01, smoothstep } from '../utils/Math.ts';
import { HAIR_LOCKS, HAIR_POINTS, SammyArt, createSammyPose, type SammyPose } from '../player/SammyArt.ts';

/** Each city has a whole wall on the title. It is seen lying on a phone and standing on a desk: what matters is in the middle 135 by 72. */
export const WALL = { w: 212, h: 124 } as const;

const sammy = (b: Bitmap, x: number, y: number, more: Partial<SammyPose>, wind: number): void => {
  const art = new SammyArt();
  const p = createSammyPose();
  Object.assign(p, { hipX: -4.6, hipY: 25.2, lean: 0.7, look: -0.04, mood: 1, crank: 0.4, wheelSpin: 0.5, bagSwing: 0.12, ...more });
  // His hair stands in the wind. `wind` lifts the ends.
  for (let k = 0; k < HAIR_LOCKS; k++) {
    for (let i = 0; i < HAIR_POINTS; i++) {
      const j = (k * HAIR_POINTS + i) * 2;
      p.hair[j] = -(i + 1) * 2.7;
      p.hair[j + 1] = (i + 1) * (wind + k * 0.12) + (i === HAIR_POINTS - 1 ? -0.8 : 0);
    }
  }
  art.draw(p);
  const { bmp } = art.bmp.trimmed();
  b.blit(bmp, x, y - bmp.h + 1);
};

/** Bands of sky from top to bottom, dithered into each other. */
export const sky = (b: Bitmap, bands: readonly (readonly [y: number, rgb: number])[]): void => {
  bands.forEach(([y, c], i) => {
    b.rect(0, y, b.w, b.h - y, c);
    if (i) b.dither(0, y - 2, b.w, 2, c, 8);
  });
};

/** The street of San Francisco: up from the left, and down out of the picture. */
const crest = (x: number): number => (x < 72 ? 87 + 11 * ((72 - x) / 32) ** 1.8 : 87 + 13 * ((x - 72) / 52) ** 1.8);
/** The next hill, on the right. */
const beyond = (x: number): number => 108 - 27 * smoothstep(140, 214, x);

/** The hills: over the top of one, with the next one ahead and the bridge behind it. */
const bay = (): Bitmap => {
  const b = new Bitmap(WALL.w, WALL.h);
  sky(b, [[0, 0x7fa6d2], [34, 0xa9b0d3], [52, 0xe2aeb6], [64, 0xf8bf94], [75, 0xffe0a4]]);
  b.oval(127, 68, 10, 10, 0xffe9b4).oval(127, 68, 7.5, 7.5, 0xfffbe6);
  // Where the picture hangs upright there is more of the sky: two small clouds and the gulls.
  for (const [x, y, rx, ry] of [[62, 17, 17, 3], [55, 14, 8, 4], [67, 13, 9, 5], [168, 12, 20, 3], [160, 9, 8, 4], [173, 8, 10, 5]] as const) b.oval(x, y + 1, rx, ry, 0xb9c3df).oval(x - 1, y, rx - 1, ry, 0xf3e3e6);
  for (const [x, y] of [[104, 14], [116, 18], [111, 8]] as const) b.hline(x - 2, y - 1, 2, C.paper).hline(x + 1, y - 1, 2, C.paper).hline(x - 3, y, 1, C.paper).hline(x, y, 1, C.paper).hline(x + 3, y, 1, C.paper);
  // The other side of the bay, and the fog that comes in under the bridge.
  b.poly([[96, 83], [118, 75], [134, 78], [152, 68], [170, 74], [190, 65], [212, 70], [212, 96], [96, 96]], 0x9d90b0);
  b.poly([[126, 86], [148, 78], [172, 81], [196, 74], [212, 77], [212, 96], [126, 96]], 0x82769c);
  const s: Ramp = [0x8e2f2a, 0xbb3f2e, 0xe4573a, 0xf57d52, 0xffb184];
  // The bridge: its towers, the cables between them, what hangs from those, and the road on it.
  // The second one stands where a phone still shows all of it.
  const [near, far] = [146, 196];
  for (let x = 92; x < b.w; x++) {
    const u = x < near ? (near - x) / 62 : Math.min(x - near, Math.abs(far - x)) / 25;
    const y = Math.round(33 + 37 * (1 - (1 - clamp01(u)) ** 2));
    if (x % 4 === 1) b.vline(x, y + 1, Math.max(0, 75 - y), mix(s[2], 0xffd9b0, 0.45));
    b.vline(x, y, 2, s[2]);
  }
  b.rect(92, 75, b.w - 92, 3, s[2]).hline(92, 75, b.w - 92, s[4]).hline(92, 77, b.w - 92, s[0]);
  for (const m of [near, far]) {
    for (const x of [m - 5, m + 3]) b.rect(x, 31, 4, 62, s[2]).vline(x, 31, 62, s[4]).vline(x + 3, 31, 62, s[0]);
    for (const y of [34, 45, 58]) b.rect(m - 1, y, 4, 4, s[2]).hline(m - 1, y, 4, s[3]).hline(m - 1, y + 3, 4, s[0]);
  }
  for (const [x, y, rx, ry] of [[136, 88, 15, 4], [164, 85, 16, 4], [186, 84, 14, 4], [150, 94, 24, 7], [178, 93, 18, 6], [122, 97, 12, 5]] as const) b.oval(x, y + 1, rx, ry, 0xd9b9c4).oval(x - 1, y, rx - 2, ry - 1, 0xfff1de);
  b.rect(108, 98, b.w - 108, b.h - 98, 0xfff1de);
  // The next hill, house above house up its side.
  for (let x = 132; x < b.w; x++) b.vline(x, Math.round(beyond(x)), b.h, x % 3 ? 0x7f9c78 : 0x8fab82);
  const paints = [0xf2c9a8, 0xe9a79a, 0xa9cfc0, 0xf3dc9c, 0xd9b4cf, 0xf6efe0];
  for (let row = 2; row >= 0; row--) {
    for (let k = 0; k < 9; k++) {
      const x = 140 + k * 9 - row * 3;
      const y = Math.round(beyond(x + 4)) + 1 + (2 - row) * 9;
      const wall = mix(paints[(k * 2 + row * 5) % paints.length]!, 0xf4cdb0, 0.25);
      b.rect(x, y - 7, 8, 13, wall).vline(x + 7, y - 7, 13, mix(wall, 0x6d4a6a, 0.35)).poly([[x - 1, y - 6], [x + 4, y - 11], [x + 9, y - 6]], mix(0xb4584a, 0xf4cdb0, 0.2));
      b.rect(x + 1, y - 4, 2, 3, 0x5c6d92).rect(x + 4, y - 4, 2, 3, 0x5c6d92).rect(x + 1, y + 1, 2, 3, 0x5c6d92).rect(x + 4, y + 1, 2, 3, 0x5c6d92);
    }
  }
  // Painted houses, each a step higher than the last.
  const house = (x: number, y: number, w: number, c: number, gable: boolean): void => {
    const r = ramp(c);
    if (gable) b.poly([[x - 1, y + 1], [x + w / 2, y - 7], [x + w + 1, y + 1]], r[1]).poly([[x + 1, y + 1], [x + w / 2, y - 5], [x + w - 1, y + 1]], r[3]);
    b.rect(x, y, w, b.h - y, r[2]).vline(x + w - 1, y, b.h - y, r[1]).rect(x - 1, y, w + 2, 2, 0xfff4e2).hline(x, y + 2, w, r[1]);
    for (let yy = y + 5; yy < b.h; yy += 10) {
      b.rect(x + 1, yy - 1, 6, 8, 0xfff4e2).rect(x + 2, yy, 4, 6, 0x4d6484).rect(x + 2, yy, 4, 2, 0x8bb1c3);
      if (w > 11) b.rect(x + 9, yy - 1, w - 11, 8, 0xfff4e2).rect(x + 10, yy, w - 13, 6, 0x4d6484).hline(x + 10, yy, w - 13, 0x8bb1c3);
    }
  };
  house(-7, 78, 13, 0xd9a0b8, false);
  house(6, 73, 15, 0xf2d79a, true);
  house(21, 66, 15, 0x9fb7d6, false);
  house(36, 60, 13, 0x8fc0b4, true);
  house(49, 53, 14, 0xeb9a8e, false);
  house(63, 47, 14, 0xf0c66e, true);
  // The road as it is in the game: two pale lines, asphalt between them, bricks below.
  for (let x = 0; x < 150; x++) {
    const y = Math.round(crest(x));
    for (let d = 10; y + d < b.h; d++) {
      const course = Math.floor(d / 5);
      const along = x + (course % 2) * 5;
      const joint = d % 5 === 4 || along % 10 === 0;
      const brick = (Math.floor(along / 10) * 3 + course * 5) % 7 === 0 ? 0x824c4c : 0x6d3d44;
      b.px(x, y + d, mix(joint ? 0x54303c : brick, 0x2c1c30, clamp01((d - 12) / 34)));
    }
    b.vline(x, y, 9, 0x353c58).px(x, y, C.paper);
    b.px(x, y + 1, 0x8f93ab);
    b.px(x, y + 6, 0xe7d5b4);
    b.px(x, y + 9, 0x3a2438);
  }
  // Where he left the ground, and how fast.
  for (const [x, y, r] of [[83, 85, 2.4], [78, 84, 1.8], [74, 85, 1.4]] as const) b.oval(x, y, r, r, 0xfff1d8);
  for (const [x, y, w] of [[81, 45, 7], [78, 54, 9], [82, 63, 6]] as const) b.hline(x, y, w, C.paper);
  sammy(b, 88, 87, { angle: 0.2, hipY: 26, lean: 0.78, mood: 3, look: 0.02 }, -0.25);
  return b;
};

export const drawPosters = (atlas: Atlas): void => {
  atlas.add('poster-bay', bay(), WALL.w / 2, 66);
};

import { Bitmap, mix } from '../../Bitmap.ts';
import type { Ramp } from '../../Palette.ts';
import { clamp01, smoothstep } from '../../../utils/Math.ts';
import { DEEP, wave } from './cliff.ts';

/** Where the Golden Gate Bridge comes down at the ocean: a bluff of pale sandstone with ice plants hanging over it, and dunes behind a low sea wall. */

export const SANDSTONE: Ramp = [0x7f6a66, 0xaf9379, 0xd3b98e, 0xe5cd9f, 0xf5e4ba];
const PLANT: Ramp = [0x33504a, 0x47694f, 0x67895a, 0x8fab66, 0xb9c985];
const REED: Ramp = [0x4e6350, 0x74855a, 0x9da568, 0xc3bf7c, 0xe4d99c];

/** Pixels from the end of the road towards the sea at which the sand of the beach begins, by pixels under it. */
export const beachShore = (down: number): number => 74 + (down - 60) * 0.42 + Math.max(0, Math.min(down, 330) - 150) ** 2 * 0.0016 + wave(down / 34, 81) * 12 + wave(down / 9, 82) * 3 + wave(down / 3.7, 104) * 3;
/** How wide the beach is before the bluff: wider the closer it comes to the eye. */
export const beachWidth = (down: number): number => 34 + Math.max(0, down - 60) * 0.3 + 12 * Math.sin(down / 47);
export const beachDusk = (down: number): number => -52 + down * 0.3 + Math.sin(down / 26) * 4;

export const BLUFF = { w: 402, h: 520, at: 340 } as const;

/** Row in which the ground begins. */
const crest = (u: number): number => 12 + Math.max(0, u - 22) * 0.55 + wave(u / 11, 83) * 5;

/** The sea lies on the left: `u` counts towards it. */
export const bluff = (): Bitmap => {
  const { w, h, at } = BLUFF;
  const b = new Bitmap(w, h);
  const s = SANDSTONE;
  for (let y = 0; y < h; y++) {
    const to = Math.round(beachShore(y));
    for (let u = -(w - 1 - at); u < to && u <= at; u++) {
      const top = crest(u);
      const down = y - top;
      if (down < 0) continue;
      const out = to - u;
      // Rain has washed gullies into it. They run down and a little towards the sea, and sand has gathered at its foot.
      const lean = u - y * 0.34;
      const g = lean / 23 + wave(y / 31, 84) * 1.1 + 0.5 * wave(u / 27, 103);
      const n = Math.floor(g);
      const wide = 0.3 + 0.4 * wave(n * 1.7, 85);
      const f = g - n;
      const fan = 26 + 30 * wave(y / 40, 86) + y * 0.3;
      const bed = y + u * 0.16 + 9 * wave(u / 41, 87);
      const layer = Math.floor(bed / 47);
      const inLayer = bed - layer * 47 - 20 * wave(layer * 3.7, 100);
      let v: number;
      if (out < fan * (0.72 + 0.4 * wave(u / 8 + y / 13, 88))) {
        // Loose sand, blown smooth: long low ripples.
        const ripple = (y + u * 0.4 + 4 * wave(u / 15, 89)) % 13;
        v = out < 3 ? s[1] : ripple < 1 ? s[2] : ripple < 2 && wave(u / 9 + y, 90) > 0.4 ? s[4] : s[3];
      } else {
        // The side towards the sea and the morning has the light.
        v = f > 1 - wide * 0.55 ? s[3] : f > 0.42 ? s[2] : f > 0.14 ? mix(s[2], s[1], 0.6) : s[1];
        if (f > 0.93 && wave(y / 13 + n * 5, 91) > 0.35) v = s[4];
        // Harder beds stand out.
        if (inLayer >= 0 && inLayer < 1.5 && wave(u / 10 + layer * 7, 92) > 0.32) v = s[4];
        else if (inLayer >= 1.5 && inLayer < 3.5 && wave(u / 10 + layer * 7, 92) > 0.32) v = mix(v, s[0], 0.5);
      }
      // Ice plants hang over the edge in cushions, long ones and short ones.
      const hang = 11 + 52 * wave(u / 13, 93) ** 2 + 12 * smoothstep(70, 10, u) + 6 * wave(u / 3.4, 94);
      if (down < hang) {
        const leaf = wave(u / 4.2 + y / 7, 95) + 0.6 * wave(u / 2.1, 96 + (y >> 2));
        const low = down / hang;
        v = down < 2 ? PLANT[4] : low > 0.84 ? PLANT[0] : leaf - low * 0.5 > 0.86 ? PLANT[3] : leaf - low * 0.5 > 0.42 ? PLANT[2] : PLANT[1];
        // Their flowers, in patches.
        if (wave(u / 17, 97) > 0.42 && low < 0.8 && (u * 7 + y * 13 + (y >> 1) * 5) % 23 === 0) v = (u + y) % 3 ? 0xd9679c : 0xf3c566;
      }
      const inland = u - beachDusk(y);
      if (inland < 9 * wave(y / 2, 98) - 5) continue;
      const lost = Math.min(1, Math.max(0, 1 - inland / 84) + Math.max(0, (y - 120) / 800));
      const k = Math.round((lost + (wave(u / 6, 99) - 0.5) * 0.1) * 7) / 7;
      b.px(at - u, y, mix(v, mix(0x4a3a40, DEEP, Math.round(clamp01((y - 14) / 176) * 11) / 12), clamp01(k)));
    }
  }
  return b;
};

/** The dunes behind the pavement, as a band that is laid along the road. It rises out of nothing at the bridge and sinks away before the first house. */
export const DUNE = { w: 312, h: 62 } as const;

const back = (x: number): number => (14 + 20 * Math.sin((x / DUNE.w) * Math.PI) ** 0.8 + 9 * wave(x / 43, 111) + 2 * wave(x / 9, 112)) * smoothstep(DUNE.w, DUNE.w - 40, x);

export const dune = (): Bitmap => {
  const { w, h } = DUNE;
  const b = new Bitmap(w, h);
  const s = SANDSTONE;
  for (let x = 0; x < w; x++) {
    const up = Math.round(back(x));
    for (let y = h - up; y < h; y++) {
      const d = y - (h - up);
      const fold = wave((x + d * 1.8) / 37, 113) - d * 0.014;
      b.px(x, y, d < 1 ? s[4] : fold > 0.5 ? s[3] : fold > 0.22 ? s[2] : mix(s[2], s[1], 0.6));
    }
  }
  // Reeds on its back, bent by the wind from the sea.
  for (const [x0, n, long] of [[26, 9, 13], [58, 14, 17], [97, 7, 11], [131, 16, 18], [172, 10, 14], [204, 15, 16], [246, 8, 11]] as const) {
    for (let i = 0; i < n; i++) {
      const x = x0 + Math.round((i - n / 2) * 1.8);
      if (x < 1 || x >= w) continue;
      const foot = h - Math.round(back(x)) + 2;
      const l = long * (0.6 + 0.4 * wave(i * 1.7 + x0, 114)) * (1 - Math.abs(i - n / 2) / n);
      for (let k = 0; k < l; k++) {
        const t = k / l;
        b.px(x + Math.round(t * t * l * 0.55), foot - k, t < 0.3 ? REED[1] : i % 3 === 0 ? REED[3] : i % 3 === 1 ? REED[2] : t > 0.7 ? REED[4] : REED[1]);
      }
    }
    b.oval(x0, h - back(x0) + 3, n * 1.1, 2.6, REED[1]).hline(Math.round(x0 - n * 0.7), Math.round(h - back(x0) + 1), Math.round(n * 1.2), REED[2]);
  }
  return b;
};

/** The sea wall: smooth concrete with a rolled top, as it runs along the whole beach. 48 pixels of it. */
export const seaWall = (): Bitmap => {
  const b = new Bitmap(48, 14);
  const c: Ramp = [0x857c8c, 0xb3a7a2, 0xd8c9b0, 0xe9dcc0, 0xfbf0d4];
  b.rect(0, 3, 48, 11, mix(c[2], c[1], 0.4)).hline(0, 0, 48, c[4]).hline(0, 1, 48, c[3]).hline(0, 2, 48, c[3]).hline(0, 3, 48, c[1]).hline(0, 4, 48, mix(c[2], c[1], 0.5)).hline(0, 13, 48, c[1]);
  b.vline(24, 5, 8, c[1]).vline(25, 5, 8, c[3]);
  // Sand has blown against it.
  for (let x = 0; x < 48; x++) {
    const k = Math.round(2.6 * Math.sin((x / 48) * Math.PI * 2) + 1.4);
    if (k > 0) b.vline(x, 14 - k, k, SANDSTONE[3]).px(x, 14 - k, SANDSTONE[4]);
  }
  return b;
};

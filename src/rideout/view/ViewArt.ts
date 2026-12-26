import type { Atlas } from '../../art/Atlas.ts';
import { Bitmap, MAT } from '../../art/Bitmap.ts';

/** What the view itself needs in the sheet of the ride-out. */
export const drawViewArt = (atlas: Atlas): void => {
  const white = new Bitmap(4, 4);
  white.rect(0, 0, 4, 4, 0xffffff);
  atlas.add('white', white, 0, 0);
  // The shape of somebody on a bike from behind, for Sammy's long shadow: his own drawing is not in the sheet.
  const s = new Bitmap(44, 82);
  // Only round shapes: laid flat and slanted, every corner would become a spike.
  s.rect(20, 50, 5, 32, 0xffffff).oval(22, 56, 9, 7, 0xffffff).oval(22, 43, 9, 14, 0xffffff).oval(22, 34, 14, 8, 0xffffff);
  s.rect(17, 20, 10, 12, 0xffffff).oval(22, 14, 11, 12, 0xffffff);
  atlas.add('ro-shade', s, 22, 82);
};

/** Materials that carry further than others (see `MAT`): bulbs and neon first. */
const weight = (a: number): number => (a >= 192 && a < 220 ? 2.4 : a >= 128 && a < 160 ? 2.2 : 1);

/**
 * A drawing `kx` times narrower and `ky` times lower. A pixel is there if half of what it stands for is there. It takes the material that
 * counts most in it and the mean colour of that material, so that a lit bulb stays a bulb and an outline does not vanish.
 */
export const smaller = (src: Bitmap, ax: number, ay: number, kx: number, ky: number): { bmp: Bitmap; ax: number; ay: number } => {
  // The grid is laid through the anchor, so that all sizes stand on the same spot.
  const nx = Math.ceil(ax / kx);
  const ny = Math.ceil(ay / ky);
  const x0 = ax - nx * kx;
  const y0 = ay - ny * ky;
  const out = new Bitmap(Math.ceil((src.w - x0) / kx), Math.ceil((src.h - y0) / ky));
  const { data } = src;
  const sum = new Float64Array(256);
  const reds = new Float64Array(256);
  const greens = new Float64Array(256);
  const blues = new Float64Array(256);
  for (let y = 0; y < out.h; y++) {
    const top = Math.max(0, y0 + y * ky);
    const bottom = Math.min(src.h, y0 + (y + 1) * ky);
    for (let x = 0; x < out.w; x++) {
      const left = Math.max(0, x0 + x * kx);
      const right = Math.min(src.w, x0 + (x + 1) * kx);
      // Nearly everything is ordinary surface, and then there is nothing to choose. It has to be quick: every pixel comes by three times.
      let n = 0;
      let r = 0;
      let g = 0;
      let b = 0;
      let plain = true;
      for (let j = top; j < bottom && plain; j++) {
        for (let i = left, p = (j * src.w + left) * 4; i < right; i++, p += 4) {
          const a = data[p + 3]!;
          if (a === 0) continue;
          if (a !== MAT.solid) {
            plain = false;
            break;
          }
          n++;
          r += data[p]!;
          g += data[p + 1]!;
          b += data[p + 2]!;
        }
      }
      if (plain) {
        if (n * 2 >= kx * ky) out.px(x, y, (Math.round(r / n) << 16) | (Math.round(g / n) << 8) | Math.round(b / n));
        continue;
      }
      n = 0;
      let best = 0;
      let much = 0;
      sum.fill(0);
      for (let j = top; j < bottom; j++) {
        for (let i = left; i < right; i++) {
          const p = (j * src.w + i) * 4;
          const a = data[p + 3]!;
          if (!a) continue;
          n++;
          if (!sum[a]) reds[a] = greens[a] = blues[a] = 0;
          sum[a]!++;
          reds[a]! += data[p]!;
          greens[a]! += data[p + 1]!;
          blues[a]! += data[p + 2]!;
          const m = sum[a]! * weight(a);
          if (m > much) {
            much = m;
            best = a;
          }
        }
      }
      if (n * 2 < kx * ky) continue;
      const m = sum[best]!;
      out.px(x, y, (Math.round(reds[best]! / m) << 16) | (Math.round(greens[best]! / m) << 8) | Math.round(blues[best]! / m), best);
    }
  }
  return { bmp: out, ax: nx, ay: ny };
};

/** In how many helpings the smaller versions are made, so that the page stays alive meanwhile. */
const HELPINGS = 48;

/** Makes the smaller versions of everything drawn so far. Houses get narrower much faster than lower, as they are only seen at a slant. */
export const smallParts = (houses: () => ReadonlySet<string>): ((atlas: Atlas) => void)[] =>
  Array.from({ length: HELPINGS }, (_, part) => (atlas: Atlas): void => {
    const all = atlas.waiting().filter((q) => !q.name.includes('@') && q.name !== 'white');
    const set = houses();
    // Equal helpings by the number of pixels, as a house takes as long as fifty cones.
    const total = all.reduce((sum, q) => sum + q.bmp.w * q.bmp.h, 0);
    let before = 0;
    for (const { name, bmp, ax, ay } of all) {
      const mine = Math.floor((before / total) * HELPINGS) === part;
      before += bmp.w * bmp.h;
      if (!mine) continue;
      const house = set.has(name);
      for (let k = 2; k <= 8; k *= 2) {
        if (atlas.knows(`${name}@${k}`)) continue;
        const kx = house ? k * k : k;
        if (!house && (bmp.w / kx < 2.5 || bmp.h / k < 2.5)) break;
        const s = smaller(bmp, ax, ay, kx, k);
        atlas.add(`${name}@${k}`, s.bmp, s.ax, s.ay);
      }
    }
  });

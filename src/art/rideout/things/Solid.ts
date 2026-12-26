import { Bitmap, MAT } from '../../Bitmap.ts';
import { PX } from '../../../rideout/Contract.ts';

/** Metres: x to the right, y up, z away from us. The middle of the rear bumper stands at 0, 0, 0. */
export type V3 = readonly [x: number, y: number, z: number];

/**
 * A flat piece of something. `paint` is asked for the colour `u` metres along `a` and `v` metres along `b`; below 0 there is nothing.
 * Colours may carry a material, see `lamp` and `glass`.
 */
export interface Face {
  readonly o: V3;
  readonly a: V3;
  readonly b: V3;
  readonly paint: (u: number, v: number) => number;
  /** Colour of the bright line where this piece begins, seen from above. After dark the lights of the city run along it. */
  readonly lip?: number;
}

/** Packs a material into a colour. */
export const made = (rgb: number, mat: number): number => rgb + mat * 0x1000000;
export const lamp = (rgb: number): number => made(rgb, MAT.glow);
export const glass = (rgb: number, id: number): number => made(rgb, MAT.window + id);
export const put = (b: Bitmap, x: number, y: number, c: number): void => {
  if (c >= 0) b.px(x, y, c % 0x1000000, Math.floor(c / 0x1000000) || MAT.solid);
};

/** Where we look from: this far behind the thing, this high above the road. A car in the middle distance, neither near nor far. */
const BACK = 12;
const HIGH = 3;

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * A drawing of something solid, seen from behind and from a point `from` metres to the side of its middle. Whatever stands upright at
 * z = 0 comes out pixel for pixel at 44 px per metre, wherever we stand, so signs and lamps are drawn by hand and laid on it.
 */
export class Solid {
  readonly b: Bitmap;
  /** The pixel where the middle of the rear bumper stands on the road. */
  readonly ax: number;
  readonly ay: number;
  private readonly from: number;

  constructor(w: number, h: number, ax: number, from: number) {
    this.b = new Bitmap(w, h);
    this.ax = ax;
    this.ay = h - 2;
    this.from = from;
  }

  /** The pixel where a point is seen, not yet rounded. */
  at(x: number, y: number, z: number): [number, number] {
    const k = BACK / (BACK + z);
    return [this.ax + PX * (this.from + (x - this.from) * k), this.ay - PX * (HIGH + (y - HIGH) * k)];
  }

  /** The nearest of the faces wins at every pixel. */
  draw(faces: readonly Face[]): this {
    const { b } = this;
    const eye: V3 = [this.from, HIGH, -BACK];
    const flat = faces.map((f) => {
      const n = cross(f.a, f.b);
      const s: V3 = [eye[0] - f.o[0], eye[1] - f.o[1], eye[2] - f.o[2]];
      return { f, n, s, sn: dot(s, n), aa: dot(f.a, f.a), bb: dot(f.b, f.b) };
    });
    const hit = new Int16Array(b.w * b.h).fill(-1);
    for (let y = 0; y < b.h; y++) {
      for (let x = 0; x < b.w; x++) {
        const d: V3 = [(x + 0.5 - this.ax) / PX - eye[0], (this.ay - y - 0.5) / PX - eye[1], BACK];
        let near = Infinity;
        let c = -1;
        flat.forEach(({ f, n, s, sn, aa, bb }, i) => {
          const dn = dot(d, n);
          if (Math.abs(dn) < 1e-9) return;
          const t = -sn / dn;
          if (t <= 0 || t >= near) return;
          // a and b stand at right angles or nearly so; what is slanted is cut to shape by its own paint.
          const p: V3 = [s[0] + d[0] * t, s[1] + d[1] * t, s[2] + d[2] * t];
          const u = dot(p, f.a) / aa;
          const v = dot(p, f.b) / bb;
          if (u < 0 || u > 1 || v < 0 || v > 1) return;
          const got = f.paint(u * Math.sqrt(aa), v * Math.sqrt(bb));
          if (got < 0) return;
          near = t;
          c = got;
          hit[y * b.w + x] = i;
        });
        if (c >= 0) put(b, x, y, c);
      }
    }
    for (let y = 1; y < b.h; y++) {
      for (let x = 0; x < b.w; x++) {
        const i = hit[y * b.w + x]!;
        if (i >= 0 && hit[(y - 1) * b.w + x] !== i && faces[i]!.lip !== undefined) put(b, x, y, lamp(faces[i]!.lip!));
      }
    }
    return this;
  }

  /** A drawing that faces us, with its lower middle at a point; `on` keeps it to what it may cover. */
  stamp(src: Bitmap, x: number, y: number, z: number, on?: (mat: number) => boolean): this {
    const [px, py] = this.at(x, y, z);
    const x0 = Math.round(px - src.w / 2);
    const y0 = Math.round(py) - src.h;
    for (let j = 0; j < src.h; j++) {
      for (let i = 0; i < src.w; i++) {
        const c = src.get(i, j);
        if (c < 0 || (on && !on(this.b.mat(x0 + i, y0 + j)))) continue;
        this.b.px(x0 + i, y0 + j, c, src.mat(i, j));
      }
    }
    return this;
  }
}

/** A drawing as the paint of a face, one pixel for every 1/44 m, its lower left corner at the origin. */
export const decal = (src: Bitmap) => (u: number, v: number): number => {
  const x = Math.min(src.w - 1, Math.floor(u * PX));
  const y = src.h - 1 - Math.min(src.h - 1, Math.floor(v * PX));
  const c = src.get(x, y);
  const m = src.mat(x, y);
  return c < 0 ? -1 : m === MAT.solid ? c : made(c, m);
};

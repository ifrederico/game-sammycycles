import { Bitmap } from '../../Bitmap.ts';
import { PixelSprite, SET } from '../../../player/PixelSprite.ts';
import { GLOW, Pen } from './Pen.ts';
import { Rig, type Clothes, type Pose, type Shoe, type V } from './Rig.ts';

/**
 * For the moments nobody shares: a body whose joints are set down by hand, one by one, in pixels from where the back wheel stood (x to the right, y up).
 * Head, hands, shoes and cloth are the same as on the bicycle.
 */
export type Two = readonly [x: number, y: number];
/** Elbow and hand, or knee and foot. */
export type Bone = readonly [x: number, y: number, X: number, Y: number];
export interface Doll {
  readonly hips: Two;
  /** Half the width of hips and shoulders, and how much the right one is lower. */
  readonly wide?: readonly [hips: number, tilt: number, shoulders: number, slant: number];
  readonly neck: Two;
  readonly head: Two;
  readonly armL: Bone;
  readonly armR: Bone;
  readonly legL?: Bone;
  readonly legR?: Bone;
  readonly shoes?: readonly [Shoe, Shoe];
}

/** Everything a doll is made of, turned by `a` round a spot and moved. */
export interface Frame { readonly a?: number; readonly px?: number; readonly py?: number; readonly dx?: number; readonly dy?: number }

export const put = (r: Rig, j: V, x: number, y: number, f: Frame = {}): V => {
  const { a = 0, px = 0, py = 0, dx = 0, dy = 0 } = f;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const u = x - px;
  const w = y - py;
  j.X = r.cx + px + u * c + w * s + dx;
  j.Y = r.cy - (py - u * s + w * c + dy);
  return j;
};

export const pose = (r: Rig, p: Pose, d: Doll, f: Frame = {}): void => {
  const [hw, ht, sw, st] = d.wide ?? [5, 0, 8.6, 0];
  put(r, r.hip, ...d.hips, f);
  put(r, r.hipL, d.hips[0] - hw, d.hips[1] + ht, f);
  put(r, r.hipR, d.hips[0] + hw, d.hips[1] - ht, f);
  put(r, r.neck, ...d.neck, f);
  put(r, r.shL, d.neck[0] - sw, d.neck[1] + st, f);
  put(r, r.shR, d.neck[0] + sw, d.neck[1] - st, f);
  put(r, r.skull, ...d.head, f);
  const bone = (a: V, b: V, q: Bone): void => {
    put(r, a, q[0], q[1], f);
    put(r, b, q[2], q[3], f);
  };
  bone(r.elL, r.haL, d.armL);
  bone(r.elR, r.haR, d.armR);
  if (d.legL) bone(r.knL, r.ftL, d.legL);
  if (d.legR) bone(r.knR, r.ftR, d.legR);
  if (d.shoes) [p.shoeL, p.shoeR] = d.shoes;
};

/** The bicycle by itself. */
export const bicycle = (r: Rig, lamp = true): void => {
  r.bikeFront();
  r.bikeFrame();
  r.bikeBack(lamp);
};

export const arms = (r: Rig, k: Clothes, which: 'both' | 'left' | 'right' = 'both'): void => {
  if (which !== 'right') r.arm(true, k, k.sleeve[0]);
  if (which !== 'left') r.arm(false, k, k.sleeve[0]);
};
export const legs = (r: Rig, k: Clothes, which: 'both' | 'left' | 'right' = 'both'): void => {
  if (which !== 'right') r.leg(true, k);
  if (which !== 'left') r.leg(false, k);
};

const SIZE = 168;
let second: Rig | null = null;
/**
 * Something drawn upright and then turned as one piece, stiff as a board: `draw` gets a canvas of its own, (0, 0) of which lands at `x`, `y`.
 * Turned by a quarter to the left it is mirrored along the diagonal instead, so that not one pixel changes and the light still comes from the upper left.
 */
export const stiff = (r: Rig, a: number | 'down', x: number, y: number, draw: (r: Rig) => void): void => {
  second ??= new Rig(new Pen(new Bitmap(SIZE, SIZE)), SIZE / 2, SIZE - 24);
  const q = second;
  q.pen.begin();
  draw(q);
  const { bmp } = q.pen;
  const pixel = (i: number, j: number): number => (bmp.mat(i, j) ? bmp.get(i, j) | (bmp.mat(i, j) === 200 ? GLOW : 0) : -1);
  const X = Math.round(r.cx + x);
  const Y = Math.round(r.cy - y);
  if (a === 'down') {
    for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
      const c = pixel(i, j);
      if (c >= 0) r.pen.dot(X + j - q.cy, Y + i - q.cx, c);
    }
  } else {
    const all = new Int32Array(SIZE * SIZE);
    for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
      const c = pixel(i, j);
      if (c >= 0) all[j * SIZE + i] = c | SET;
    }
    const s = new PixelSprite(SIZE, SIZE, q.cx, q.cy, all);
    const c = Math.cos(a);
    const n = Math.sin(a);
    const { reach } = s;
    for (let v = -reach; v <= reach; v++) for (let u = -reach; u <= reach; u++) {
      const hit = s.at(q.cx + (u + 0.5) * c + (v + 0.5) * n, q.cy + (v + 0.5) * c - (u + 0.5) * n);
      if (hit) r.pen.dot(X + u, Y + v, hit & ~SET);
    }
  }
  r.pen.lay();
};

import type { Rig, V } from './Rig.ts';

/**
 * Somebody who is not sitting on a bicycle: drawn from joints like everybody else, but every one of them is put down by hand, for one drawing only.
 * Pixels from the anchor, x to the right, y up. `left` and `right` are the left and right of the picture, whichever way he faces.
 */
export type Spot = readonly [x: number, y: number];
/** Where a hand or a foot is, and how far its elbow or knee sticks out: to the left of the way there if positive, to the right if negative. */
export type Reach = readonly [x: number, y: number, bend: number];

export interface Puppet {
  readonly hip: Spot;
  readonly neck: Spot;
  /** The middle of the head. */
  readonly head: Spot;
  /** Half as wide as one sees them, and how much the right side hangs, in radians. */
  readonly hips: readonly [half: number, slant: number];
  readonly shoulders: readonly [half: number, slant: number];
  readonly armL: Reach;
  readonly armR: Reach;
  readonly legL: Reach;
  readonly legR: Reach;
}

const pair = (r: Rig, l: V, q: V, [x, y]: Spot, [half, slant]: readonly [number, number]): void => {
  const dx = Math.cos(slant) * half;
  const dy = Math.sin(slant) * half;
  r.set(l, x - dx, y + dy, 0);
  r.set(q, x + dx, y - dy, 0);
};
const reach = (r: Rig, from: V, joint: V, end: V, [x, y, bend]: Reach): void => {
  const dx = x - from.x;
  const dy = y - from.y;
  const n = Math.hypot(dx, dy) || 1;
  r.set(joint, from.x + dx / 2 - (dy / n) * bend, from.y + dy / 2 + (dx / n) * bend, 0);
  r.set(end, x, y, 0);
};

/** Puts every joint of the body where the drawing wants it. The bicycle stays where the pose has put it. */
export const puppet = (r: Rig, d: Puppet): void => {
  r.set(r.hip, d.hip[0], d.hip[1], 0);
  r.set(r.neck, d.neck[0], d.neck[1], 0);
  r.set(r.skull, d.head[0], d.head[1], 0);
  pair(r, r.hipL, r.hipR, d.hip, d.hips);
  pair(r, r.shL, r.shR, d.neck, d.shoulders);
  reach(r, r.shL, r.elL, r.haL, d.armL);
  reach(r, r.shR, r.elR, r.haR, d.armR);
  reach(r, r.hipL, r.knL, r.ftL, d.legL);
  reach(r, r.hipR, r.knR, r.ftR, d.legR);
};

/** The same drawing the other way round. The light stays where it is, as it is only the joints that change places. */
export const mirrored = (d: Puppet): Puppet => {
  const spot = ([x, y]: Spot): Spot => [-x, y];
  const arm = ([x, y, b]: Reach): Reach => [-x, y, -b];
  return {
    hip: spot(d.hip), neck: spot(d.neck), head: spot(d.head), hips: [d.hips[0], -d.hips[1]], shoulders: [d.shoulders[0], -d.shoulders[1]],
    armL: arm(d.armR), armR: arm(d.armL), legL: arm(d.legR), legR: arm(d.legL),
  };
};

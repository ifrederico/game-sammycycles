import type { Body } from './Body.ts';

/** Something on the street that nobody can ride through, as whoever comes up to it sees it: where, how fast, half its length, and metres that are not free on either side of its middle. */
export interface Block {
  x: number;
  z: number;
  v: number;
  long: number;
  left: number;
  right: number;
  /** The one it is, if it is one of them. He does not have to ride around himself. */
  who: Body | null;
  /** Belongs to planks: nothing to be afraid of for whoever is about to fly over it. */
  flown: boolean;
}

/** Where somebody rides who has looked ahead, and how fast he may go at most until he is past what is in front of him. */
export interface Way {
  x: number;
  most: number;
}

/** Seconds he looks ahead, metres per second to the side he counts on, and how hard he brakes if there is no way. */
const LOOK = 2.4;
const ASIDE = 2.4;
const BRAKES = 6;
/** Metres he leaves to whatever he cannot get past. */
const LEAVES = 0.7;
/** What a way costs, in metres: every metre away from where he is and from where he wanted to go a moment ago, and being held up, the sooner the worse. */
const FAR = 0.25;
const TWICE = 0.3;
const HELD = 3;
const SOON = 5;
/** Metres beyond an edge that he aims for. */
const PAST = 0.12;

/** The seconds he has until he is there, if he brakes as hard as he can. `gap`: metres, `u`: how much faster he is. */
const until = (gap: number, u: number): number => {
  const free = u * u - 2 * BRAKES * gap;
  return u <= 0.05 || free <= 0 ? Infinity : (u - Math.sqrt(free)) / BRAKES;
};

const near: Block[] = [];

/**
 * The way past everything in front of somebody that is nearest to `to`: early, in a soft line, and never through anything. If there is none, he brakes and tucks in behind.
 * `v`: how fast he would like to go. `half`: metres from the middle of the street to where he can still ride. `way` still holds what he wanted the last time.
 */
export const look = (b: Body, to: number, v: number, half: number, blocks: readonly Block[], many: number, flies: boolean, way: Way): void => {
  const fast = Math.max(b.v, v);
  let n = 0;
  for (let i = 0; i < many; i++) {
    const o = blocks[i]!;
    if (o.who === b || (flies && o.flown)) continue;
    const gap = o.z - b.z - o.long;
    if (gap < -2 * o.long || gap > Math.max(0.5, fast - o.v) * LOOK) continue;
    near[n++] = o;
  }
  let best = to;
  let least = Infinity;
  // Where he would like to be, where he is, where he was going, and right beside everything that is in the way.
  for (let i = -3; i < 2 * n; i++) {
    const o = i < 0 ? null : near[i >> 1]!;
    const x = i === -3 ? to : i === -2 ? b.x : i === -1 ? way.x : i % 2 ? o!.x + o!.right + PAST : o!.x - o!.left - PAST;
    if (x < -half || x > half) continue;
    let free = LOOK;
    for (let j = 0; j < n; j++) {
      const k = near[j]!;
      const gap = k.z - b.z - k.long;
      const there = Math.max(0, gap / Math.max(0.1, fast - k.v));
      if (there >= free) continue;
      const right = x >= k.x;
      if (right ? x < k.x + k.right : x > k.x - k.left) {
        // Beside it he only has to get out of there.
        if (gap <= 0 && right === b.x >= k.x && (right ? x > b.x : x < b.x)) continue;
        free = there;
        continue;
      }
      const way = right ? k.x + k.right - b.x : b.x - k.x + k.left;
      if (way <= 0 || (gap <= 0 ? right === b.x >= k.x : way / ASIDE < until(gap, b.v - k.v))) continue;
      free = there;
    }
    const cost = Math.abs(x - to) + FAR * Math.abs(x - b.x) + TWICE * Math.abs(x - way.x) + (free < LOOK ? HELD + (LOOK - free) * SOON : 0);
    if (cost >= least) continue;
    least = cost;
    best = x;
  }
  way.x = best;
  way.most = Infinity;
  // As far as he gets to either side with what is beside him now.
  let from = -half;
  let till = half;
  for (let j = 0; j < n; j++) {
    const k = near[j]!;
    if (k.z - b.z > k.long) continue;
    if (k.x > b.x) till = Math.min(till, Math.max(b.x, k.x - k.left));
    else from = Math.max(from, Math.min(b.x, k.x + k.right));
  }
  for (let j = 0; j < n; j++) {
    const k = near[j]!;
    const gap = k.z - b.z - k.long;
    if (gap <= 0 || b.x >= k.x + k.right || b.x <= k.x - k.left) continue;
    // Until he is beside it he must not get there.
    const edge = best >= k.x ? k.x + k.right : k.x - k.left;
    const gets = best >= k.x ? best >= edge && edge <= till : best <= edge && edge >= from;
    const stops = Math.sqrt(2 * BRAKES * Math.max(0, gap - LEAVES));
    way.most = Math.min(way.most, k.v + (gets ? Math.max(stops, (gap * ASIDE) / Math.max(0.05, Math.abs(edge - b.x))) : stops));
  }
};

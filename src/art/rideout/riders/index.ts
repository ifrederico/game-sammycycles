import { ANGLES as POINTS, POSES, RIDERS, riderSprite, type Hand, type PoseId, type RiderId } from '../../../rideout/Contract.ts';
import type { Atlas } from '../../Atlas.ts';
import { AX, AY, gripOf, paintRider, poseOf, rigFor, type Cast } from './Cast.ts';
import { chef, suit, turbo } from './Crowd.ts';
import { kid1, kid2, kid3, kid4 } from './Kids.ts';
import { boom, hotdog, liberty, nana } from './Show.ts';

type Rival = Exclude<RiderId, 'sammy'>;
export const CAST: Readonly<Record<Rival, Cast>> = { kid1, kid2, kid3, kid4, boom, nana, hotdog, liberty, suit, chef, turbo };
const NAMES = Object.keys(POSES) as PoseId[];

/** Where his head is, drawing by drawing, for whatever goes round it: pixels to the right of his anchor, and up from it. Known as soon as he is drawn. */
const heads = new Map<string, { x: number; up: number }>();
export const headOf = (who: RiderId, pose: PoseId, n: number): { x: number; up: number } | undefined => (who === 'sammy' ? undefined : heads.get(riderSprite(who, pose, n)));

/** One pose of one rider: all its pictures, or only one of them. */
export const drawRider = (atlas: Atlas, who: Rival, pose: PoseId, only = -1): void => {
  for (let n = 0; n < POSES[pose]; n++) {
    if (only >= 0 && n !== only) continue;
    const { bmp, dx, dy } = paintRider(CAST[who], pose, n).trimmed();
    atlas.add(riderSprite(who, pose, n), bmp, AX - dx, AY - dy);
    const { skull } = rigFor();
    heads.set(riderSprite(who, pose, n), { x: skull.X - AX, up: AY - skull.Y });
  }
};

/** Everybody in the ride-out except Sammy, from behind. */
export const drawRiders = (atlas: Atlas): void => {
  for (const who of RIDERS) if (who !== 'sammy') for (const pose of NAMES) drawRider(atlas, who, pose);
};

/** Where something points that is held like that, in radians against the clock. */
export const angleOf = ({ k, flip }: Pick<Hand, 'k' | 'flip'>): number => (flip ? Math.PI - POINTS[k] : POINTS[k]);

/** The drawing that comes closest to that angle, best of all one for this hand, and how much further it has to be turned. Less than that nobody sees. */
const TINY_TURN = 0.06;
export const heldAt = (angle: number, left: boolean): Pick<Hand, 'k' | 'flip' | 'turn'> => {
  let best = { k: 1 as Hand['k'], flip: left, turn: 9 };
  for (const flip of [left, !left]) for (const k of [0, 1, 2, 3, 4] as const) {
    const turn = angle - angleOf({ k, flip });
    if (Math.abs(turn) < Math.abs(best.turn) - 0.05) best = { k, flip, turn };
  }
  return Math.abs(best.turn) < TINY_TURN ? { ...best, turn: 0 } : best;
};

const hands = Array.from({ length: 4 }, () => new Map<Cast, Partial<Record<PoseId, Hand[]>>>());
/** Where a rider holds what he has in his hand, drawing by drawing. `left`: he carries it in that one. `fist`: he only shakes the other one, and strikes nobody with it. */
export const handOf = (pose: PoseId, n: number, who: RiderId = 'kid1', left = false, fist = false): Hand => {
  const c = CAST[who === 'sammy' ? 'kid1' : who];
  const kept = hands[(left ? 1 : 0) + (fist ? 2 : 0)]!;
  let all = kept.get(c);
  if (!all) kept.set(c, (all = {}));
  return ((all[pose] ??= Array.from({ length: POSES[pose] }, (_, k) => gripOf(c, pose, k, rigFor(), left, fist)))[n] ?? all[pose][0])!;
};

const looks = new Map<string, -1 | 0 | 1>();
/** To which side he looks round in this drawing. 0: he looks ahead. */
export const looksTo = (pose: PoseId, n: number, who: Rival): -1 | 0 | 1 => {
  const key = riderSprite(who, pose, n);
  let to = looks.get(key);
  if (to === undefined) {
    const { turn } = poseOf(CAST[who], pose, n);
    looks.set(key, (to = Math.abs(turn) < 1.5 ? 0 : turn < 0 ? -1 : 1));
  }
  return to;
};

const tyres = new Map<Cast, number[]>();
/** Pixels his back tyre is to the right of his anchor: it goes from side to side while he pedals. */
export const tyreOf = (pose: PoseId, n: number, who: Rival): number => {
  if (pose !== 'ride') return 0;
  const c = CAST[who];
  let all = tyres.get(c);
  if (!all) tyres.set(c, (all = Array.from({ length: POSES.ride }, (_, k) => poseOf(c, 'ride', k).bx)));
  return all[n] ?? 0;
};

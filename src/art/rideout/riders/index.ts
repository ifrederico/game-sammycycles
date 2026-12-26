import { POSES, RIDERS, riderSprite, type Hand, type PoseId, type RiderId } from '../../../rideout/Contract.ts';
import type { Atlas } from '../../Atlas.ts';
import { AX, AY, gripOf, paintRider, poseOf, rigFor, type Cast } from './Cast.ts';
import { chef, suit, turbo } from './Crowd.ts';
import { kid1, kid2, kid3, kid4 } from './Kids.ts';
import { boom, hotdog, liberty, nana } from './Show.ts';

type Rival = Exclude<RiderId, 'sammy'>;
export const CAST: Readonly<Record<Rival, Cast>> = { kid1, kid2, kid3, kid4, boom, nana, hotdog, liberty, suit, chef, turbo };
const NAMES = Object.keys(POSES) as PoseId[];

/** Where the head is of somebody who sits on the road: pixels to the right of his anchor, and up from it. Known as soon as he is drawn. */
const heads = new Map<RiderId, { x: number; up: number }[]>();
export const headOf = (who: RiderId, n: number): { x: number; up: number } | undefined => heads.get(who)?.[n];

/** One pose of one rider: all its pictures, or only one of them. */
export const drawRider = (atlas: Atlas, who: Rival, pose: PoseId, only = -1): void => {
  for (let n = 0; n < POSES[pose]; n++) {
    if (only >= 0 && n !== only) continue;
    const { bmp, dx, dy } = paintRider(CAST[who], pose, n).trimmed();
    atlas.add(riderSprite(who, pose, n), bmp, AX - dx, AY - dy);
    if (pose !== 'sit') continue;
    const { skull } = rigFor();
    if (!heads.has(who)) heads.set(who, []);
    heads.get(who)![n] = { x: skull.X - AX, up: AY - skull.Y };
  }
};

/** Everybody in the ride-out except Sammy, from behind. */
export const drawRiders = (atlas: Atlas): void => {
  for (const who of RIDERS) if (who !== 'sammy') for (const pose of NAMES) drawRider(atlas, who, pose);
};

const hands = [new Map<Cast, Partial<Record<PoseId, Hand[]>>>(), new Map<Cast, Partial<Record<PoseId, Hand[]>>>()] as const;
/** Where a rider holds what he has in his hand, drawing by drawing. `left`: he carries it in that one. */
export const handOf = (pose: PoseId, n: number, who: RiderId = 'kid1', left = false): Hand => {
  const c = CAST[who === 'sammy' ? 'kid1' : who];
  const kept = hands[left ? 1 : 0];
  let all = kept.get(c);
  if (!all) kept.set(c, (all = {}));
  return ((all[pose] ??= Array.from({ length: POSES[pose] }, (_, k) => gripOf(c, pose, k, rigFor(), left)))[n] ?? all[pose][0])!;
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

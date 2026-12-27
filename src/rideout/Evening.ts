import { clamp01, lerp, smoothstep } from '../utils/Math.ts';
import { Rng } from '../utils/Random.ts';
import type { RiderId, WeaponId } from './Contract.ts';

/**
 * What there is special about an evening, in the order in which it comes: from the second to the sixth each of them brings something nobody has seen yet.
 * After that there is a plain one, and it all comes round again, faster and wilder. So no evening is ever like the one before.
 */
export const SPECIALS = ['ramps', 'market', 'wheels', 'water', 'rush'] as const;
export type Special = (typeof SPECIALS)[number];
/**
 * And from the seventh on every evening belongs to somebody. He waits beside Sammy at the light, what he likes to swing is in most hands and on most corners, and he
 * is the one to beat at the river. Seven of them and six kinds of evenings: it takes 42 evenings until the same one comes round again.
 */
export interface Host {
  readonly id: Exclude<RiderId, 'sammy'>;
  readonly brings: WeaponId;
  /** Metres per second he is faster on the last stretch than the evening says, or slower: what one of them loses with his tricks on the way, another one has in his legs. */
  readonly legs?: number;
}
export const HOSTS: readonly Host[] = [
  { id: 'nana', brings: 'umbrella', legs: -0.25 }, { id: 'kid1', brings: 'linzer', legs: 0.15 }, { id: 'chef', brings: 'bread', legs: 0.2 }, { id: 'hotdog', brings: 'noodle' },
  { id: 'liberty', brings: 'fish', legs: -1 }, { id: 'suit', brings: 'paper' }, { id: 'boom', brings: 'balloon', legs: -0.3 },
];
export const HOSTED = 7;

/** They ride out every evening, and every evening is another one: other streets, other people at the front, other things in their hands. */
export interface Evening {
  /** 1 for the first one. Every evening is a little faster, wilder and better armed than the one before. */
  readonly n: number;
  /** Where everything else about it comes from. */
  readonly seed: number;
  /** Whoever comes in at this place or better may come again tomorrow. 0 = no place counts: he has to be ahead of the host. */
  readonly needs: number;
  /** Metres per second Sammy rides when nothing is in his way. The street is laid for this pace. */
  readonly cruise: number;
  /** Metres per second, on average, that it takes to be at the front when the race begins. */
  readonly good: number;
  /** Metres per second faster than `cruise` at which the first of them sprints to the river tonight, whoever Sammy is and however he has ridden. */
  readonly legs: number;
  /** And by which the last of them is slower than the first there. Whoever rides at the front has the better legs, so whoever Sammy has got to is about as fast as he is. */
  readonly trails: number;
  /** Seconds from a lifted hand to the blow: how long there is to answer it. */
  readonly winds: number;
  /** 0 = the first evening, 1 = as wild as it gets. */
  readonly wild: number;
  readonly special: Special | null;
  /** Whose evening it is. */
  readonly host: Host | null;
}

/** The places that are good enough, evening by evening, until they belong to somebody. It stands on the card before every ride. */
const PLACES = [5, 5, 4, 4, 4, 3] as const;
/** Evenings after which it is about two thirds as wild as it gets. */
const GROWS = 5.5;
/** So much faster than usual one has to ride, from the light to the race, to be right at the front when it begins. */
const TO_WIN = 1.12;
/**
 * How the first of them rides the last stretch, in metres per second faster than usual, how much more that is on each evening until they belong to somebody, on each one from there to the
 * fifteenth, and from there on. It never stops, and no step is a big one.
 */
const SPRINT = { front: 0.3, first: 0.015, more: 0.25, until: 15, on: 0.07 } as const;
/** So much slower than the first of them is the last one there. On the first evenings friends ride at the back, and from evening to evening they are more of a bunch. */
const TRAILS = { first: 2.5, host: 1.2 } as const;
/** Seconds there are to answer a lifted hand, on the first evening and from the tenth on. */
const WINDS = { first: 0.64, last: 0.5, by: 10 } as const;
/** By so many metres per second it may be more or less than anybody could have known. */
const LUCK = 0.2;
export const evening = (n: number, seed: number): Evening => {
  const wild = 1 - Math.exp((1 - n) / GROWS);
  const cruise = 16.8 + 3.2 * wild;
  const luck = new Rng(seed).fork(78);
  const host = n < HOSTED ? null : HOSTS[(n - HOSTED) % HOSTS.length]!;
  return {
    n, seed, cruise, wild,
    needs: host ? 0 : PLACES[n - 1]!,
    good: cruise * TO_WIN,
    legs: SPRINT.front + (host?.legs ?? 0) + SPRINT.first * Math.min(n, HOSTED) + SPRINT.more * Math.max(0, Math.min(n, SPRINT.until) - HOSTED) + SPRINT.on * Math.max(0, n - SPRINT.until) + LUCK * (luck.next() + luck.next() - 1),
    trails: lerp(TRAILS.first, TRAILS.host, clamp01((n - 1) / (HOSTED - 1))),
    winds: lerp(WINDS.first, WINDS.last, clamp01((n - 1) / (WINDS.by - 1))),
    special: SPECIALS[((n - 1) % (SPECIALS.length + 1)) - 1] ?? null,
    host,
  };
};

/**
 * How much of a fight is in the air, share by share of the way: friends at the light, first elbows in Harlem, the wild middle on the square, a deep breath in the
 * evening sun, and in the race everybody wants the place he has.
 */
export const heat = (u: number): number => 0.72 * smoothstep(0.02, 0.06, u) + 0.18 * smoothstep(0.22, 0.32, u) + 0.4 * smoothstep(0.48, 0.55, u)
  - 0.35 * smoothstep(0.74, 0.8, u) + 0.3 * smoothstep(0.885, 0.9, u);

import { smoothstep } from '../utils/Math.ts';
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
}
const HOSTS: readonly Host[] = [
  { id: 'nana', brings: 'umbrella' }, { id: 'kid1', brings: 'linzer' }, { id: 'chef', brings: 'bread' }, { id: 'hotdog', brings: 'noodle' },
  { id: 'liberty', brings: 'fish' }, { id: 'suit', brings: 'paper' }, { id: 'boom', brings: 'balloon' },
];
export const HOSTED = 7;

/** They ride out every evening, and every evening is another one: other streets, other people at the front, other things in their hands. */
export interface Evening {
  /** 1 for the first one. Every evening is a little faster, wilder and better armed than the one before. */
  readonly n: number;
  /** Where everything else about it comes from. */
  readonly seed: number;
  /** Whoever comes in at this place or better may come again tomorrow. */
  readonly needs: number;
  /** Metres per second Sammy rides when nothing is in his way. The street is laid for this pace. */
  readonly cruise: number;
  /** Metres per second, on average, that it takes to be at the front when the race begins. */
  readonly good: number;
  /** Metres per second faster than `cruise` at which the first of them sprints to the river tonight, whoever Sammy is and however he has ridden. */
  readonly legs: number;
  /** 0 = the first evening, 1 = as wild as it gets. */
  readonly wild: number;
  readonly special: Special | null;
  /** Whose evening it is. */
  readonly host: Host | null;
}

/** The places that are good enough, evening by evening. It stands on the card before every ride. From the sixth evening on only the first one will do. */
const PLACES = [6, 6, 4, 3, 2, 1] as const;
/** Evenings after which it is about two thirds as wild as it gets. */
const GROWS = 5.5;
/**
 * So much faster than usual one has to ride, from the light to the race, to be right at the front when it begins. Evening by evening it takes a little more. As soon as
 * only the first or the second place is good enough, that alone makes it hard, and this comes down again. The last one is for all that follow.
 */
const TO_WIN = [1.11, 1.125, 1.19, 1.2, 1.165, 1.05, 1.06] as const;
/** How the first of them sprints on the last stretch: metres per second faster than usual. From the eighth evening on it is a little more every time, up to a point. */
const SPRINT = 0.2;
const MORE = 0.17;
const MOST = 1.05;
/** By so many metres per second it may be more or less than anybody could have known. */
const LUCK = 0.2;
export const evening = (n: number, seed: number): Evening => {
  const wild = 1 - Math.exp((1 - n) / GROWS);
  const cruise = 16.8 + 3.2 * wild;
  const luck = new Rng(seed).fork(78);
  const host = n < HOSTED ? null : HOSTS[(n - HOSTED) % HOSTS.length]!;
  return {
    n, seed, cruise, wild,
    needs: PLACES[n - 1] ?? 1,
    good: cruise * (TO_WIN[n - 1] ?? TO_WIN[TO_WIN.length - 1]!),
    legs: Math.min(MOST, SPRINT + MORE * Math.max(0, n - TO_WIN.length)) + LUCK * (luck.next() + luck.next() - 1),
    special: SPECIALS[((n - 1) % (SPECIALS.length + 1)) - 1] ?? null,
    host,
  };
};

/**
 * How much of a fight is in the air, share by share of the way: friends at the light, first elbows in Harlem, the wild middle on the square, and
 * in the end it is a race.
 */
export const heat = (u: number): number => 0.72 * smoothstep(0.02, 0.06, u) + 0.18 * smoothstep(0.22, 0.32, u) + 0.4 * smoothstep(0.48, 0.55, u)
  - 0.35 * smoothstep(0.74, 0.8, u) - 0.5 * smoothstep(0.92, 0.97, u);

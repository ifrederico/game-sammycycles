import type { RiderId } from './Contract.ts';
import { RACE } from './Rivals.ts';
import { CELL, type RideOut } from './RideOut.ts';

/**
 * What was missing in the end, if one thing was: so many full `bars` left at the river, a `fall` in the evening sun or in the race, so many metres `back` at the banner behind
 * whoever was there in his place, or `blows` that nobody has answered.
 */
export type Why = { readonly what: 'bars' | 'back'; readonly n: number } | { readonly what: 'fall' | 'blows' };

/** Metres from which on a fall can hardly be made good before the race: there the street turns into the sun. */
const SUN = 1650;
/** Metres each of them is worth: a bar, a fall, and a blow. */
const A_BAR = 6;
const A_FALL = 22;
const A_BLOW = 5;
const full = (fuel: number): number => Math.floor(fuel / CELL + 0.02);

/**
 * How it went for Sammy in the end, so that the board can say what was missing and not what would have been good advice for anybody. It only looks on.
 */
export class Story {
  /** Before the banner, and after it. */
  private readonly falls = [0, 0];
  private blows = 0;
  /** Full bars he has brought to the river. */
  private bars = 0;
  private act = '';
  /** How far each of the others was in front of him at the banner. */
  private readonly ahead = new Map<RiderId, number>();

  step(ride: RideOut): void {
    const { sammy, phase, rivals } = ride;
    if (phase === 'home' || phase === 'over' || sammy.z < SUN) return;
    const race = sammy.z >= RACE;
    if (race && !this.ahead.size) for (const b of rivals) this.ahead.set(b.id, b.z - sammy.z);
    this.bars = full(ride.fuel);
    if (sammy.act === this.act) return;
    if (sammy.act === 'fall') this.falls[race ? 1 : 0]!++;
    else if (sammy.act === 'hit' && race) this.blows++;
    this.act = sammy.act;
  }

  /** A bar he had left, or else what was worth most of all this, if that was at least half of what was missing. If none of it was, nobody claims to know better. */
  why({ short }: RideOut): Why | null {
    if (!short) return null;
    const { falls, blows, bars } = this;
    const enough = Math.max(1, short.by / 2);
    if (bars * A_BAR >= enough) return { what: 'bars', n: bars };
    const back = this.ahead.get(short.who) ?? 0;
    const all: [Why, number][] = [
      // What he has made good again by the banner was not the reason.
      [{ what: 'fall' }, falls[1]! * A_FALL + Math.min(falls[0]! * A_FALL, back)],
      [{ what: 'back', n: Math.round(back) }, back],
      [{ what: 'blows' }, blows * A_BLOW],
    ];
    const [why, metres] = all.reduce((a, b) => (b[1] > a[1] ? b : a));
    return metres >= enough ? why : null;
  }
}

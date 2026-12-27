import { approach } from '../utils/Math.ts';
import type { Body } from './Body.ts';
import type { Rival } from './Rivals.ts';
import type { Hands, RideOut } from './RideOut.ts';

/** The four things one can do in New York. */
export const MOVES = ['steer', 'swing', 'wheel', 'boost'] as const;
export type Move = (typeof MOVES)[number];

/** Seconds he pulls until the wheel is as high as it gets on the spot: half way to where it balances, and never any higher. */
const LIFTS = 0.16;
/** Seconds of a push, and one turn of the cranks in that time. */
const REVS = 0.42;
/** Sprints, for as long as that lasts. */
const HARD = 1.4;
/** Leans, and this far to the side means that he has slid there on purpose. */
const LEANS = 0.3;
/** Seconds before green from which on nobody begins anything any more, neither Sammy nor whoever answers him: at green everybody has his hands on the bars. */
const READY = 0.3;
const TOO_LATE = 1.25;
/** Seconds until somebody answers, seconds he looks over or holds up his wheel, and seconds until the next answer. */
const THINKS = 0.3;
const LOOKS = 0.75;
const LIFTED = 0.45;
const NEXT = 0.8;
/** Metres in front of Sammy, and to the side, from which an answer can be seen. */
const FROM = -1;
const TO = 9;
const ASIDE = 4;
/** Those whose small thing it is to look round. */
const CURIOUS: readonly string[] = ['kid3', 'nana', 'hotdog', 'liberty'];

interface Answer {
  readonly body: Body;
  readonly does: Move | 'looks';
  /** Seconds until he begins, and seconds it still lasts. */
  in: number;
  for: number;
}

/**
 * Playing at the red light. All four of Sammy's gestures do on the spot what they do in the ride, only that nothing comes of it: no hit, no boost, no metre. So
 * everybody finds them before they matter, and the others show that they have seen it.
 */
export class Light {
  /** What he has tried here already. */
  readonly tried = new Set<Move>();
  private pull = 0;
  private revs = 0;
  private quiet = 0;
  private answers: Answer[] = [];

  /** How long he has been pulling: at green his wheel goes on from where it is. */
  get pulled(): number {
    return this.pull;
  }

  /** `rises`: how high the wheel is after so many seconds of pulling. */
  step(ride: RideOut, h: Hands, rises: (pull: number) => number, dt: number): void {
    const { sammy } = ride;
    const early = ride.t < -READY;
    // The drawing of a swing goes on, but nobody asks whom it strikes.
    if (sammy.act !== 'ride') sammy.live(dt);
    if (h.swing && early && sammy.act === 'ride') {
      sammy.swing(sammy.side === 1 ? -1 : 1);
      ride.listener({ kind: 'swing', who: 'sammy', weapon: sammy.weapon });
      this.does(ride, 'swing');
    }
    const up = h.wheel && sammy.act === 'ride';
    this.pull = up ? Math.min(LIFTS, this.pull + dt) : 0;
    sammy.wheel = Math.max(approach(sammy.wheel, 0, 4.6 * dt), rises(this.pull));
    if (this.pull >= LIFTS) this.does(ride, 'wheel');
    if (h.boost && early && this.revs <= 0) {
      this.revs = REVS;
      ride.listener({ kind: 'rev', who: 'sammy' });
      this.does(ride, 'boost');
    }
    if (Math.abs(sammy.lean) > LEANS) this.does(ride, 'steer');
    if (this.revs > 0) {
      this.revs -= dt;
      sammy.pedal = (sammy.pedal + dt / REVS) % 1;
    }
    sammy.push = this.revs > 0 ? HARD : 0;
    this.quiet -= dt;
    this.reply(ride, dt);
  }

  /** The first time somebody looks over; and whenever it is quiet somebody does the same. */
  private does(ride: RideOut, move: Move): void {
    const first = !this.tried.has(move);
    this.tried.add(move);
    if (ride.t > -TOO_LATE || (!first && this.quiet > 0)) return;
    this.quiet = NEXT;
    const { x, z } = ride.sammy;
    const near = ride.minds
      .filter(({ body: b }) => b.z - z > FROM && b.z - z < TO && Math.abs(b.x - x) < ASIDE && !this.answers.some((a) => a.body === b))
      .sort((a, b) => Math.hypot(a.body.x - x, a.body.z - z) - Math.hypot(b.body.x - x, b.body.z - z));
    const host = ride.evening.host?.id;
    const looks = near.find((m) => m.body.id === host) ?? near.find((m) => CURIOUS.includes(m.body.id)) ?? near[0];
    if (first && looks) this.answers.push({ body: looks.body, does: 'looks', in: THINKS, for: LOOKS });
    // Whoever's evening it is does not ape anybody. And who stands on both pedals needs all of himself for that.
    const copies = (m: Rival): boolean => m !== looks && m.body.id !== host && m.who.waits !== 'stands';
    const ape = move === 'steer' ? undefined : near.find(copies);
    if (ape) this.answers.push({ body: ape.body, does: move, in: THINKS + (first ? 0.25 : 0), for: LIFTED });
  }

  private reply(ride: RideOut, dt: number): void {
    for (const a of this.answers) {
      const { body } = a;
      const begins = a.in > 0 && a.in <= dt;
      a.in -= dt;
      if (a.in > 0) continue;
      a.for -= dt;
      if (a.does === 'looks') body.nods = a.for > 0;
      else if (a.does === 'wheel') body.wheel = approach(body.wheel, a.for > 0 ? 0.36 : 0, 2.6 * dt);
      else if (a.does === 'swing') {
        // To the side where Sammy is, as an answer.
        if (begins) {
          body.swing(ride.sammy.x > body.x ? 1 : -1);
          ride.listener({ kind: 'swing', who: body.id, weapon: body.weapon });
        } else if (body.act === 'swing') body.live(dt);
      } else if (begins) ride.listener({ kind: 'rev', who: body.id });
    }
    this.answers = this.answers.filter((a) => a.for > 0 || a.body.act === 'swing' || a.body.wheel > 0);
  }

  /** Green. */
  over(): void {
    for (const { body } of this.answers) body.nods = false;
    this.answers.length = 0;
  }
}

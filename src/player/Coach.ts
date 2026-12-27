import type { BicyclePhysics } from '../physics/BicyclePhysics.ts';
import type { RideWorld } from '../physics/TerrainPhysics.ts';
import { Scout } from './Scout.ts';

/** A button beside the one that does everything: the boost, the back wheel, the front wheel. */
export type Knob = 'boost' | 'back' | 'forward';

/** What needs no explaining any more: the one button once its line has been up, each of the others once he has really used it. Kept from ride to ride. */
export type Told = Record<'ride' | Knob, boolean>;

const KNOBS: readonly Knob[] = ['boost', 'back', 'forward'];

export const untold = (): Told => ({ ride: false, boost: false, back: false, forward: false });

/** What somebody has shown to know. */
export interface Skills {
  boosts: number;
}

/** Somebody's very first ride. */
export const noSkills = (): Skills => ({ boosts: 0 });

/** Seconds a ring stays around its button. */
export const RING = 2.6;
/** Between two rings: one thing at a time, and long enough apart that nobody waits for the next. */
const REST = 16;
/** Nobody has to find more than the one button in the first few hundred metres. */
const FROM = 420;
/** Seconds between two looks at the road ahead. */
const LOOK = 0.12;
/** Seconds of boost, and metres on one wheel, that are meant, and not a slip of the finger. */
const REAL_BOOST = 0.35;
const REAL_WHEELIE = 7;
/** Seconds a thumb needs to get there, so long the road has to be good for one wheel, and so many metres it has to be up by then. Between two flights there is no more time. */
const LEAD = 0.34;
const TRY = 0.3;
const UP = 4;
/** Whoever is told about the boost needs so many seconds without a hole in the road, on a hill that goes up for so long. */
const CLEAR = 4;
const CLIMB = 0.25;

/**
 * Knows when one of the other buttons would do him good. Then a quiet ring lies around it for a moment: at most once a ride for each button,
 * and never again once he has used it. About the one button that matters it has nothing to say.
 */
export class Coach {
  /** The button with the ring. */
  knob: Knob | null = null;
  private readonly scout = new Scout();
  /** Seconds the ring has been there. */
  private age = 0;
  private pause = 0;
  private look = 0;
  private boosted = 0;
  /** The buttons that have had their ring in this ride. */
  private readonly rung = new Set<Knob>();

  reset(): void {
    this.knob = null;
    this.age = this.pause = this.look = this.boosted = 0;
    this.rung.clear();
  }

  /** Has said all there is to say in this ride. */
  rest(): void {
    this.knob = null;
    for (const knob of KNOBS) this.rung.add(knob);
  }

  /** How much of the ring around this button is to be seen, 0 to 1. */
  glow(knob: Knob): number {
    return this.knob === knob ? Math.max(0, Math.min(1, this.age / 0.3, (RING - this.age) / 0.6)) : 0;
  }

  watch(bike: BicyclePhysics, world: RideWorld, dt: number, told: Told, skills: Skills): void {
    const was = this.boosted;
    this.boosted = bike.boosting ? was + dt : 0;
    if (was < REAL_BOOST && this.boosted >= REAL_BOOST) {
      skills.boosts++;
      told.boost = true;
    }
    // In the air the metres stay, but no wheel is up: that says nothing about which one it was. Nor does a wheel that came up with a dive.
    if (bike.oneWheel >= REAL_WHEELIE && bike.tip !== 0 && !bike.diving) told[bike.tip > 0 ? 'back' : 'forward'] = true;

    if (this.knob) {
      this.age += dt;
      // He has got it: the ring goes at once.
      if (this.knob === 'boost' ? bike.boosting : bike.tip * (this.knob === 'back' ? 1 : -1) > 0.05) this.age = Math.max(this.age, RING - 0.3);
      if (this.age < RING) return;
      this.knob = null;
      this.pause = REST;
    }
    this.pause -= dt;
    this.look -= dt;
    if (this.pause > 0 || this.look > 0 || KNOBS.every((knob) => told[knob] || this.rung.has(knob))) return;
    this.look = LOOK;
    this.knob = this.find(bike, world, told);
    if (!this.knob) return;
    this.age = 0;
    this.rung.add(this.knob);
  }

  private find(bike: BicyclePhysics, world: RideWorld, told: Told): Knob | null {
    if (bike.cx < FROM || bike.mode !== 'ground' || bike.platform || bike.under || bike.diving || bike.boosting || bike.groundTime < 0.12 || bike.wobbleTime > 0) return null;
    if (!told.boost && !this.rung.has('boost') && bike.boostEnergy > 0.999 && this.climbs(bike, world)) return 'boost';
    for (const [knob, lean] of [['back', -1], ['forward', 1]] as const) {
      // One after the other: first the one that everybody knows from the street.
      if (!told[knob] && !this.rung.has(knob)) return this.scout.wheels(bike, world, lean, LEAD, LEAD + TRY) > UP ? knob : null;
    }
    return null;
  }

  /** At the foot of a hill, and no hole behind it: here a boost shows best what it can do, and nothing can go wrong. */
  private climbs(bike: BicyclePhysics, world: RideWorld): boolean {
    const v = Math.max(6, bike.speed);
    for (let t = 0; t <= CLIMB; t += 0.25) if (world.ground.slope(bike.x + v * t) < 0.06) return false;
    for (const s of world.ground.spans) if (s.gap && s.x0 > bike.cx && s.x0 < bike.cx + v * CLEAR) return false;
    return true;
  }
}

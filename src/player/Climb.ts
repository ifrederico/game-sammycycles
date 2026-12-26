import type { BicyclePhysics } from '../physics/BicyclePhysics.ts';
import { clamp, clamp01, damp, lerp, smoothstep } from '../utils/Math.ts';
import type { SammyPose } from './SammyArt.ts';

/** m/s at which a climb begins to be heavy, and at which it is as heavy as it gets. */
const EASY = 8.4;
const HEAVY = 6.6;
/** Seconds of hard work after which the top of the hill is worth a sigh, and between two of his small gestures there. */
const EARNED = 0.8;
const APART = 9;
/** Seconds he breathes out, and seconds a gesture takes. */
const BREATH = 0.75;
const GESTURE = 1.25;
/** Seconds a face stays at least. Shorter, and it would only be a flicker. */
const MIEN = 0.25;

/** What the springs in his body aim at. */
export interface Aim {
  hx: number;
  hy: number;
  ln: number;
  tall: number;
}

/**
 * Uphill without speed he is out of the saddle, over the bars, and the bicycle leans away from every push. Whoever holds the button on a climb
 * grinds his own weight into the hill. When it is over he breathes out, and now and then shakes a hand or lets his legs hang.
 */
export class Climb {
  /** 0..1: how hard the hill is, and how hard he presses himself into it. */
  toil = 0;
  strain = 0;
  /** Seconds of work that nobody has paid him for yet. */
  private spent = 0;
  private breath = 0;
  private gesture = 0;
  /** 0..1: how much of him the gesture has. */
  private ease = 0;
  private since = APART;
  private tops = 0;
  private flat = false;
  private set = false;
  private teeth = false;
  private face: SammyPose['toil'] = 0;
  private held = MIEN;
  private clock = 0;

  reset(): void {
    this.toil = this.strain = this.spent = this.breath = this.gesture = this.ease = this.tops = this.clock = 0;
    this.since = APART;
    this.flat = this.set = this.teeth = false;
    this.face = 0;
    this.held = MIEN;
  }

  /** His feet have something better to do than to pedal. */
  get resting(): boolean {
    return this.gesture > 0;
  }

  /** `may`: false while he falls, stands still or rides on one wheel. */
  update(bike: BicyclePhysics, may: boolean, dt: number): void {
    const road = may && bike.mode === 'ground';
    const { slopeAngle: slope, speed, diving } = bike;
    this.clock += dt;
    this.since += dt;
    const toil = road && !diving ? smoothstep(EASY, HEAVY, speed) * smoothstep(0.07, 0.3, slope) : 0;
    // Gone more slowly than it came: between two hills he does not sit down for a moment.
    this.toil = damp(this.toil, toil, !road || diving ? 9 : toil > this.toil ? 6.5 : 3.6, dt);
    this.strain = damp(this.strain, road && diving ? bike.burden : 0, road && diving ? 9 : 4.5, dt);
    if (road && (toil > 0.3 || bike.burden > 0.5)) this.spent += dt;
    // Over the top, on the road or off it, or he has let go and only rolls.
    else if (road ? slope < 0.05 || (this.strain < 0.3 && !diving && toil === 0) : bike.airTime > 0.25) {
      if (this.spent > 0.35 && may) this.breath = BREATH;
      if (this.spent > EARNED && road && !diving && slope < 0.08 && speed < EASY + 1) {
        // Every other time at most: a habit would soon be a nuisance.
        if (this.tops++ % 2 === 0 && this.since > APART) {
          this.gesture = GESTURE;
          this.since = 0;
        }
      }
      this.spent = 0;
    }
    this.breath = Math.max(0, this.breath - dt);
    this.gesture = road && !diving && toil < 0.3 ? Math.max(0, this.gesture - dt) : 0;
    this.ease = damp(this.ease, this.gesture > 0.2 ? 1 : 0, diving || !road ? 18 : 10, dt);
    // His face and his tyres do not change with every pebble.
    this.set = this.toil > (this.set ? 0.15 : 0.45);
    this.teeth = this.strain > (this.teeth ? 0.12 : 0.5);
    this.flat = this.strain > (this.flat ? 0.25 : 0.45);
    const face = this.teeth ? 2 : this.breath > 0.1 ? 3 : this.set ? 1 : 0;
    this.held += dt;
    if (face !== this.face && this.held >= MIEN) {
      this.face = face;
      this.held = 0;
    }
  }

  /** Where hips and back go. `angle` is that of the near pedal, a quarter turn has it in front. */
  aim(a: Aim, angle: number, slope: number): void {
    const { toil, strain, ease } = this;
    const beat = 2 * angle;
    const steep = clamp(slope, 0, 0.6);
    if (toil > 0.01) {
      // Back over the bars, and the steeper it is the longer his arms have to be. Highest on the long leg, forward with every push.
      a.hx += (-5.8 - 5 * steep + 2.1 * Math.sin(beat - 0.5) - a.hx) * toil;
      a.hy += (25.8 + 2.9 * Math.cos(beat - 0.35) - a.hy) * toil;
      a.ln += (1.02 + 0.75 * steep + 0.2 * Math.sin(beat - 0.2) - a.ln) * toil;
      a.tall += (1 + 0.6 * Math.cos(beat - 0.35) - a.tall) * toil;
    }
    if (strain > 0.01) {
      a.hx += (-8.2 + 0.8 * Math.sin(beat - 0.5) - a.hx) * strain;
      a.hy += (21.4 + 1.8 * Math.cos(beat - 0.35) - a.hy) * strain;
      a.ln += (1.22 - 0.06 * Math.sin(beat - 0.9) - a.ln) * strain;
    }
    if (ease > 0.01) {
      a.hx += (-5.8 - a.hx) * ease;
      a.hy += (22.6 - a.hy) * ease;
      a.ln += (0.5 - a.ln) * ease;
    }
    // Out goes the air, and his shoulders come down with it.
    if (this.breath > 0) a.tall += lerp(1.6, -1.8, smoothstep(BREATH, BREATH * 0.4, this.breath)) - a.tall * 0.5;
  }

  /** m/s² with which his head, forward over every push and back again, throws his hair about. */
  toss(angle: number): number {
    return 70 * Math.sin(2 * angle - 0.9) * Math.max(this.toil, 0.6 * this.strain);
  }

  /** Over what the rest of him does. */
  show(p: SammyPose): void {
    const { toil, strain, ease } = this;
    const work = clamp01(toil + 0.6 * strain);
    // Away from the foot that pushes, held by the hand on that side.
    const sway = Math.sin(p.crank - 0.25) * work;
    // However it leans, it is never as high as upright. Higher, and his hand would be under his chin.
    p.roll = sway - work - 0.3 * strain;
    p.rock *= 1 + 0.9 * toil;
    p.rock += -Math.cos(p.crank - 0.3) * 1.2 * strain;
    p.shimmy += 0.4 * sway;
    p.duck = Math.max(p.duck, 0.55 * strain);
    if (this.flat) p.flat = true;
    p.toil = this.face;
    if (ease < 0.01) return;
    const t = this.clock;
    if (this.tops & 2) {
      // Out in front of the bars, where one sees it: the hand has held on for long enough.
      p.wave = Math.max(p.wave, ease);
      p.waveX = 14 + Math.cos(t * 29) * 0.7;
      p.waveY = -0.5 + Math.sin(t * 29) * 2.6;
    } else {
      p.kick = Math.max(p.kick, ease);
      p.kickFar = Math.max(p.kickFar, ease);
      p.kickX = 3 + 2.4 * Math.sin(t * 7);
      p.kickFarX = 3 - 2.4 * Math.sin(t * 7);
      p.kickY = p.kickFarY = -14.6;
    }
  }
}

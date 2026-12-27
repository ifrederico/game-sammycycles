import type { BicyclePhysics } from '../physics/BicyclePhysics.ts';
import { clamp01, lerp, smoothstep } from '../utils/Math.ts';
import { COM, type SammyPose } from './SammyArt.ts';

/** Hardness from which one sees it at all, and from which it nearly throws him. Half of that is enough while he sees stars. */
const FELT = 0.1;
const NEARLY = 0.6;
/** Seconds the road presses him down before the bicycle comes up again, and in which he finds everything afterwards. */
const PRESS = 0.075;
const SETTLE = 0.14;
/** Seconds in which it is over when somebody wants something else. */
const CUT = 0.07;

/**
 * A landing so hard that his legs cannot take it, and which he survives: down on the bicycle, then the two of them hop once more. If it nearly
 * throws him, the bicycle kicks out behind, a foot and a hand come off, and he pulls himself back. Only the picture does that. The ride, its
 * speed and its controls know nothing of it, and whoever presses something in the middle has it at once.
 */
export class Jolt {
  /** True in the picture in which the wheels are down again. */
  down = false;
  /** 0..1: how hard it was. */
  hard = 0;
  /** Out of the saddle, by a hair not off it. */
  near = false;
  private time = Infinity;
  private length = 0;
  private left = 0;
  private folded = false;
  private rolls = true;
  /** He held the button when he came down: then the wheels stay where he wants them. */
  private holds = false;

  reset(): void {
    this.time = Infinity;
    this.left = 0;
    this.down = false;
  }

  /** What the last landing was: 0 if his legs took it. */
  start(bike: BicyclePhysics): number {
    const { landing } = bike;
    const hard = landing.quality === 'poor' ? clamp01(bike.hardness(landing.impact, landing.airtime)) : 0;
    if (hard < FELT) return 0;
    this.hard = hard;
    this.near = hard >= (bike.dizzy ? NEARLY / 2 : NEARLY);
    this.time = 0;
    this.left = 1;
    this.length = this.near ? 0.36 : 0.2 + 0.14 * hard;
    this.folded = this.holds = bike.diving;
    return hard;
  }

  get on(): boolean {
    return this.time < PRESS + this.length + SETTLE && this.left > 0;
  }

  /** 0..1: how much of the usual shaking has to wait until this is over. */
  get quiet(): number {
    return this.on ? this.left : 0;
  }

  update(bike: BicyclePhysics, held: boolean, dt: number): void {
    this.down = false;
    if (!this.on) return;
    const before = this.time;
    this.time += dt;
    // A press, a flip, a wheelie: that is what he does now. Whoever only lets go was late, and has not asked for anything else.
    if (this.left < 1 || !held || (bike.diving && !this.folded)) this.left = Math.max(0, this.left - dt / CUT);
    this.folded &&= bike.diving;
    const end = PRESS + this.length;
    // Over the next crest he may have left the road by then. What he does in his fright he does up there as well.
    this.rolls = bike.mode === 'ground';
    this.down = this.rolls && this.left === 1 && before < end && this.time >= end;
  }

  /** Over everything else he does in this picture. */
  show(p: SammyPose): void {
    p.hop = 0;
    if (!this.on) return;
    const { hard, near, left, time, length } = this;
    const u = clamp01((time - PRESS) / length);
    const up = 4 * u * (1 - u);
    // Down with the chest at first, and once more when the wheels are back.
    const after = time - PRESS - length;
    const press = Math.max(smoothstep(0, 0.05, time) * smoothstep(PRESS + 0.07, PRESS, time), after > 0 && this.rolls ? 0.6 * smoothstep(0, 0.04, after) * smoothstep(SETTLE, 0.05, after) : 0) * left;
    const air = this.holds ? 0 : up;
    p.hop = (near ? 8 + 1.5 * hard : 3.4 + 7 * hard) * air * left;
    const deep = lerp(0.7, 1, hard) * press;
    p.hipY += (17.8 - p.hipY) * 0.75 * deep;
    p.lean += Math.max(0, 1.5 - p.lean) * 0.8 * deep;
    p.rearDrop = Math.max(p.rearDrop, 4.6 * deep);
    p.frontDrop = Math.max(p.frontDrop, 4.6 * deep);
    // Up there it kicks: a little with the front wheel first, or right out behind him.
    const turn = (near ? -0.36 * Math.sin(Math.PI * u) * (1 - 0.35 * u) : 0.09 * hard * Math.sin(2 * Math.PI * u)) * (this.holds ? 0 : left);
    p.angle += turn;
    // He does not turn with it, and leaves the saddle.
    const x = p.hipX;
    p.hipX -= -turn * (p.hipY - COM) * 0.8;
    p.hipY -= turn * x * 0.8;
    p.lean += turn * 0.8;
    p.hipY += (near ? 6.5 : 1.5 + 2 * hard) * (this.holds ? 0.4 * up : up) * left;
    if (!near) return;
    p.hipX -= 2 * up * left;
    // One foot in the air, one arm up behind him like somebody on a wild horse, and both of them back in time.
    const off = smoothstep(0.02, 0.3, u) * smoothstep(1, 0.72, u) * left;
    if (off <= 0) return;
    p.kick = Math.max(p.kick, off);
    p.kickX = -13;
    p.kickY = -8 + 5 * up;
    p.both = Math.max(p.both, off);
    p.bothX = -12;
    p.bothY = 6 + 3 * up;
  }
}

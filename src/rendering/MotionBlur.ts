import { PPM } from '../game/GameConfig.ts';
import { smoothstep } from '../utils/Math.ts';

/** Seconds the shutter stays open. A time and not a number of frames, so every screen shows the same picture. */
export const SHUTTER = 1 / 42;
/** Metres per second at which things start to smear, and from which they do so fully. */
const FROM = 15;
const FULL = 38;
/** The smear of the road and of what passes close to the lens creeps up on this many art pixels and never gets there. */
const LONGEST = 6;
/** Dangerously fast it creeps up on so many, between these m/s. */
const TORN = 20;
const TEARS = [36, 54] as const;
/** The houses are there to be looked at. Up to 125 km/h every sign can be read, and from there on they catch up with the road by and by, over these m/s. */
const HOUSES = [33, 58] as const;
/** Seconds in which most of a sudden change shows. It fades faster than it builds. */
const BUILD = 0.06;
const FADE = 0.04;

/** How the camera moves, in world pixels per second, y up. */
export interface Pan {
  vx: number;
  vy: number;
  /** The street level the scenery hangs from. */
  baseVy: number;
}

export interface Smear {
  /** From one tap to the next, in art pixels, y up. The longer side is whole. */
  stepX: number;
  stepY: number;
  /** Taps on either side of the middle. Up to a half, nothing would change. */
  reach: number;
}

/**
 * Works out how far each layer slides across the picture while the shutter is open. The camera follows Sammy,
 * so he stays sharp and the street behind him turns into streaks, as when a photographer pans with a racer.
 */
export class MotionBlur {
  /** Not with reduced effects. */
  on = true;
  /** Weaker machines look at every second pixel only, and leave the pavement alone. */
  coarse = false;
  private x = 0;
  private y = 0;
  private baseY = 0;
  /** Length on the road in art pixels, eased: a landing changes the speed of the camera from one frame to the next. */
  private long = 0;
  /** How much of it the houses get, 0..1, eased as well. */
  private houses = 0;

  /**
   * `pace` is how fast time passes: a blow in New York stops it for a moment, and that picture
   * keeps its streaks, as a photograph would. `dt` is in seconds of the person watching. After a cut and
   * while time stands still there is nothing to ease, and nothing is left over.
   */
  open(pan: Pan, pace: number, dt: number): void {
    const speed = Math.hypot(pan.vx, pan.vy);
    const raw = this.on ? SHUTTER * speed * smoothstep(FROM, FULL, speed / PPM) : 0;
    const longest = LONGEST + (TORN - LONGEST) * smoothstep(...TEARS, speed / PPM);
    const want = pace * longest * (1 - Math.exp(-raw / longest));
    this.long = this.on && pace > 0 && speed > 0 ? want + (this.long - want) * Math.exp(-dt / (want > this.long ? BUILD : FADE)) : 0;
    // Only by how fast they go past: when a landing shakes the picture up and down, they stay sharp.
    const share = smoothstep(...HOUSES, Math.abs(pan.vx) / PPM);
    this.houses = pace > 0 ? share + (this.houses - share) * Math.exp(-dt / (share > this.houses ? BUILD : FADE)) : 0;
    const k = speed > 0 ? this.long / speed : 0;
    this.x = pan.vx * k;
    this.y = pan.vy * k;
    this.baseY = pan.baseVy * k;
  }

  /** False when a layer moves too little for a smear to show. */
  smear(parallax: number, share: number, out: Smear, road = false): boolean {
    // The skyline hardly moves. A pass of its own for one pixel would be wasted.
    if (parallax < 0.2) return false;
    const k = road || parallax > 1 ? share : share * this.houses;
    const x = this.x * parallax * k;
    const y = (parallax === 1 ? this.y : (this.y - this.baseY) * parallax) * k;
    const long = Math.max(Math.abs(x), Math.abs(y));
    if (long <= 1 || (this.coarse && share < 1)) return false;
    // Along the road nobody sees that only every second pixel went into a long smear, and there each one costs three times as much.
    const stride = (this.coarse && long > 4) || (road && long > LONGEST) ? 2 : 1;
    out.stepX = (x / long) * stride;
    out.stepY = (y / long) * stride;
    out.reach = long / 2 / stride;
    return true;
  }
}

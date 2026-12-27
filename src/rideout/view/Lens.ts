import { clamp } from '../../utils/Math.ts';
import { AFTER, BACK, BEFORE, type Course } from '../Contract.ts';

/** Metres one can see, and the nearest metre in front of the camera that is ever drawn. */
export const SIGHT = 260;
/** The road itself is measured on to the horizon. */
const END = 2400;
const NEAR = 1.2;
/** The road is measured this often between the camera and the end of sight, each time a little further on. */
const STEPS = 190;
const GROW = Math.pow(END / NEAR, 1 / (STEPS - 1));
/** How much of their growth is taken from them. */
export const TAMED = 0.88;
/** Rows a picture may have. */
export const ROWS = 1200;
const Z0 = -BEFORE - 60;

/**
 * Turns metres into art pixels. The street bends sideways and up and down; seen from the camera a bend is a shift that grows with the
 * distance, as in the arcades. All of it hangs on one table, so that road, houses and riders can never come apart.
 */
export class Lens {
  /** Focal length in pixels, middle column, and the row where a flat street would vanish. */
  f = 264;
  cx = 132;
  horizon = 199;
  /** Where the camera is: across the street, height, and along it. */
  x = 0;
  y = 4;
  z = -6;
  /** Metres to Sammy. */
  gap = 6;
  /** 0: everybody is as large as he is far away. 1: see `grown`. */
  tame = 0;
  /** For each row of the picture: metres along the street, or -1 where there is no road. */
  readonly rowZ = new Float64Array(ROWS);
  /** First row that shows road. */
  top = 0;

  private course!: Course;
  private n = 0;
  private bend = new Float64Array(0);
  /** Heading of the street, and how far it has got to the side, metre by metre. */
  private turn = new Float64Array(0);
  private side = new Float64Array(0);
  private rises = new Float64Array(0);
  private halves = new Float64Array(0);
  private zi = 0;
  private zt = 0;
  private turn0 = 0;
  private side0 = 0;
  /** The highest row reached by the road up to each step: whatever stands behind a crest ends there. */
  private readonly crest = new Float64Array(STEPS);

  reset(course: Course): void {
    this.course = course;
    this.n = Math.ceil(course.length + AFTER - Z0 + SIGHT + 20);
    if (this.bend.length !== this.n) {
      this.side = new Float64Array(this.n);
      this.bend = new Float64Array(this.n);
      this.turn = new Float64Array(this.n);
      this.rises = new Float64Array(this.n);
      this.halves = new Float64Array(this.n);
    }
    for (let i = 0; i < this.n; i++) {
      const z = clamp(Z0 + i, -BEFORE, course.length + AFTER);
      this.bend[i] = z === Z0 + i ? course.bend(z + 0.5) : 0;
      this.rises[i] = course.rise(z);
      this.halves[i] = course.half(z);
      if (!i) continue;
      this.turn[i] = this.turn[i - 1]! + this.bend[i - 1]!;
      this.side[i] = this.side[i - 1]! + this.turn[i - 1]! + this.bend[i - 1]! / 2;
    }
  }

  private seek(z: number): void {
    const q = clamp(z - Z0, 0, this.n - 1.001);
    this.zi = Math.floor(q);
    this.zt = q - this.zi;
  }

  /** Heading of the street at `z`, in radians. */
  heading(z: number): number {
    this.seek(z);
    return this.turn[this.zi]! + this.bend[this.zi]! * this.zt;
  }

  rise(z: number): number {
    this.seek(z);
    return this.rises[this.zi]! + (this.rises[this.zi + 1]! - this.rises[this.zi]!) * this.zt;
  }

  half(z: number): number {
    this.seek(z);
    return this.halves[this.zi]! + (this.halves[this.zi + 1]! - this.halves[this.zi]!) * this.zt;
  }

  /** Puts the camera down. It looks along the street where it stands. */
  aim(): void {
    this.turn0 = this.heading(this.z);
    this.side0 = this.at(this.z);
    this.measure();
  }

  private at(z: number): number {
    this.seek(z);
    const { zi } = this;
    // Behind the last metre it goes straight on.
    const zt = Math.max(this.zt, z - Z0 - zi);
    return this.side[zi]! + this.turn[zi]! * zt + (this.bend[zi]! * zt * zt) / 2;
  }

  /** How far the middle of the street has got to the side at `z`, seen from the camera. */
  drift(z: number): number {
    return this.at(z) - this.side0 - this.turn0 * (z - this.z);
  }

  /** Metres to the side from the camera to something at `x`, `z` that points along the street there, across the way it points: in a bend one sees the flank of whoever has turned already. */
  beside(x: number, z: number): number {
    return x + this.drift(z) - this.x - (this.heading(z) - this.turn0) * (z - this.z);
  }

  /** Pixels per metre at `z`. */
  scale(z: number): number {
    return this.f / Math.max(0.2, z - this.z);
  }

  /**
   * And of somebody who stands there. When Sammy has won, the others come in behind him, nearer to us, and as large as they would be there they were what one looks at:
   * so they grow only a little. The road under them is where it is.
   */
  grown(z: number): number {
    const k = this.scale(z);
    const near = this.gap / Math.max(0.2, z - this.z);
    return this.tame > 0 && near > 1 ? k * near ** (-TAMED * this.tame) : k;
  }

  /**
   * Who falls back swings out to the side in the picture, so that nobody passes right before the lens: so many metres. In the rules he rides on
   * straight, and as long as he can be hit he is where they say: an arm reaches a metre and a half back.
   */
  wide(z: number): number {
    const late = clamp((Math.min(BACK, this.gap) - 1.5 - (z - this.z)) / 1.7, 0, 1.3);
    return late * late * 2.6;
  }

  X(x: number, z: number): number {
    return this.cx + (x + this.drift(z) - this.x) * this.scale(z);
  }

  /** `y` is measured from the road. */
  Y(y: number, z: number): number {
    return this.horizon + (this.y - this.rise(z) - y) * this.scale(z);
  }

  /** Where something at `z` has to hang to be seen at that very point of the picture. */
  behind(X: number, Y: number, z: number): { x: number; y: number; z: number } {
    const k = this.scale(z);
    return { x: (X - this.cx) / k - this.drift(z) + this.x, y: this.y - this.rise(z) - (Y - this.horizon) / k, z };
  }

  /** Pixels a wall at `x` moves to the side per metre of street. */
  slide(x: number, z: number): number {
    const d = z - this.z;
    return (this.f * ((this.heading(z) - this.turn0) * d - (x + this.drift(z) - this.x))) / (d * d);
  }

  /** Nothing that stands at `z` can be seen below this row. */
  hem(z: number): number {
    const d = z - this.z;
    if (d <= NEAR) return ROWS;
    const k = Math.log(d / NEAR) / Math.log(GROW);
    const crest = this.crest[Math.min(STEPS - 1, Math.floor(k))]!;
    // Whoever stands on a piece of road one can see is not cut off, even where he reaches down in front of it.
    return this.Y(0, z) <= crest + 2 ? ROWS : crest;
  }

  /** Finds out which metre of the road each row shows. The nearest wins, so a hill hides what lies behind it. */
  private measure(): void {
    const { rowZ } = this;
    rowZ.fill(-1);
    let was = 1e9;
    let wasD = NEAR;
    let top = ROWS;
    let d = NEAR;
    for (let k = 0; k < STEPS; k++, d *= GROW) {
      const y = this.Y(0, this.z + d);
      if (k && y < was) {
        // Between two measurements the road is straight, and then a row is linear in 1 / distance.
        const from = Math.max(0, Math.ceil(y - 0.5));
        const a = 1 / wasD;
        const b = 1 / d;
        for (let r = Math.min(top - 1, Math.ceil(was - 0.5) - 1); r >= from; r--) rowZ[r] = this.z + 1 / (a + ((b - a) * (was - r - 0.5)) / (was - y));
        top = Math.min(top, from);
      }
      this.crest[k] = top;
      was = y;
      wasD = d;
    }
    this.top = top;
  }

  get street(): Course {
    return this.course;
  }
}

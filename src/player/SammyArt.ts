import { Bitmap, mix } from '../art/Bitmap.ts';
import { C, R, type Ramp } from '../art/Palette.ts';
import { clamp, lerp, smoothstep, span, TAU } from '../utils/Math.ts';
import { SET, paint, type PixelSprite } from './PixelSprite.ts';
import { CHESTNUT, HEAD_STEPS, Head, INK, SKIN, type Face, type HelmetStyle } from './SammyHead.ts';

/**
 * Sammy is put together on the pixel grid every frame. The head, the bag and the shoes are hand-placed pixels
 * turned by `PixelSprite`; back, limbs and bicycle are drawn from joints, so the hands stay on the bars and
 * the feet on the pedals whatever the hill does. Each part is laid down as a flat cut-out with its own dark edge
 * where it overlaps the one behind, and one outline goes round the whole figure at the end.
 *
 * Measurements are in pixels in the bike's own frame: x forward, y up, origin on the road between the wheels.
 */
export interface SammyLook {
  bike: Ramp;
  jacket: Ramp;
  helmet: Ramp;
  helmetStyle: HelmetStyle;
  bag: Ramp;
  frame: 'bmx' | 'cruiser' | 'track' | 'mini';
  wheels: 'spoke' | 'disc' | 'mag' | 'glow';
  hair: Ramp;
}

export const DEFAULT_LOOK: SammyLook = {
  bike: R.cyan,
  jacket: R.red,
  helmet: R.cream,
  helmetStyle: 'classic',
  bag: R.taxi,
  frame: 'bmx',
  wheels: 'spoke',
  hair: CHESTNUT,
};

export interface SammyPose {
  angle: number;
  /** Suspension travel at each wheel, in pixels. */
  rearDrop: number;
  frontDrop: number;
  wheelSpin: number;
  /** Too fast for the eye to follow the spokes. */
  whirl: boolean;
  crank: number;
  /** Hip position in the bike's frame. */
  hipX: number;
  hipY: number;
  /** Torso angle forward from upright. */
  lean: number;
  /** Head angle relative to level. */
  look: number;
  bagSwing: number;
  /** -1..1: his weight on the near foot (1) or on the far one. That hip is the lower one, and the shoulder above it the higher one. */
  rock: number;
  /** 0 = both hands on the bars, 1 = near fist in the air. */
  cheer: number;
  /** 0 = feet on pedals, 1 = legs flying loose. */
  loose: number;
  blink: boolean;
  /** 0 calm, 1 grin, 2 alarmed, 3 beside himself with joy. */
  mood: 0 | 1 | 2 | 3;
  /** Pixels the back is longer (breathing in, taking off) or shorter (landing) than usual. */
  stretch: number;
  /** 1 = teeth set, eyes on the landing. */
  focus: number;
  /** 0 = tumbling, 1 = sitting on the ground after a spill. */
  sit: number;
  /** 1 = waiting: near foot on the road. */
  stand: number;
  /** 1 = glancing over at us. */
  glance: number;
  /** Radians the bike stands off the road on one wheel. Shoes turn back towards the road by a good part of it. */
  tip: number;
  /** Radians the bike rocks around the wheel that stays down, and whether the load presses the tyres flat. */
  sway: number;
  flat: boolean;
  /** Pixels the bag has slid up the back towards the neck, or down it. */
  bagSlide: number;
  /** The far hand off the bars: how far (0..1), and where it is then, in pixels from the shoulder on the screen, y up. */
  wave: number;
  waveX: number;
  waveY: number;
  /** Look, no hands: how far the near one is up as well, and where. */
  both: number;
  bothX: number;
  bothY: number;
  /** The same for each foot off its pedal, from the hip. */
  kick: number;
  kickX: number;
  kickY: number;
  kickFar: number;
  kickFarX: number;
  kickFarY: number;
  /** Radians the wheel in the air has fallen behind the one on the road, and whether its spokes can be told apart. */
  lag: number;
  slow: boolean;
  /** 0..1: drops of sweat flying off his helmet, and how far they have come. */
  sweat: number;
  drip: number;
  /** Stars go round his head, and how far round they are. */
  dizzy: boolean;
  round: number;
  /** Lock by lock, where the hair bends and ends, relative to where it grows, in screen pixels: x, y, x, y… */
  hair: Float32Array;
  /** 0..1: how hard the wind tears at him, and where his shirt is in its beating. */
  gust: number;
  flap: number;
  /** 0..1: chin down over the bars. */
  duck: number;
  /** 0..1: pulled in to a ball for a double flip, with a round back. */
  tuck: number;
  /** -1..1: how far the bars have turned, one way or the other, while the front wheel shivers. */
  shimmy: number;
  /** The bicycle leans away from us (more than 0) or towards us (down to -2) under him, while the wheels stay on their line. */
  roll: number;
  /** What a climb does to his face: 1 work, 2 teeth together, 3 breathing out. */
  toil: 0 | 1 | 2 | 3;
  /** Pixels the two of them hop up from a hard landing, while the ride goes on along the road. */
  hop: number;
  /** 0..1: thrown up off a hill, when arms and legs may be a little longer than they are. */
  long: number;
  /** Set while tumbling: the rider's own offset from the bike and rotation, in screen pixels. */
  apart: number;
  riderX: number;
  riderY: number;
  riderAngle: number;
  /** The same for the bicycle, in the falls off one wheel. */
  bikeX: number;
  bikeY: number;
  /** 1 = in such a fall. His limbs go where `both`, `wave` and the kicks say, and from the bars and pedals to there. */
  posed: number;
  /** Pixels from his own middle down to the road, how much that rises per pixel, how high above it his lowest pixel is, and how far (0..1) that counts. */
  road: number;
  rise: number;
  gap: number;
  hold: number;
  /** Rows from the middle of the bicycle down to the lake they are in, and how far a ring has run away from him on it. */
  water: number;
  ring: number;
  /** It is no water but the stones in a pit: no foam. All that is left of him there are his eyes in the dark, so far open (0..1). */
  stones: boolean;
  eyes: number;
}

/** Locks that hang out from under the helmet, and joints in each. */
export const HAIR_LOCKS = 3;
export const HAIR_POINTS = 3;

export const createSammyPose = (): SammyPose => ({
  angle: 0, rearDrop: 0, frontDrop: 0, wheelSpin: 0, whirl: false, crank: 0, hipX: -5.6, hipY: 23, lean: 0.6, look: 0,
  bagSwing: 0, rock: 0, cheer: 0, loose: 0, blink: false, mood: 0, stretch: 0, focus: 0, sit: 0, stand: 0, glance: 0,
  tip: 0, sway: 0, flat: false, bagSlide: 0, wave: 0, waveX: 0, waveY: 0, both: 0, bothX: 0, bothY: 0, kick: 0, kickX: 0, kickY: 0, kickFar: 0, kickFarX: 0, kickFarY: 0, lag: 0, slow: false, sweat: 0, drip: 0, dizzy: false, round: 0,
  hair: new Float32Array(HAIR_LOCKS * HAIR_POINTS * 2),
  gust: 0, flap: 0, duck: 0, tuck: 0, shimmy: 0, roll: 0, toil: 0, hop: 0, long: 0, apart: 0, riderX: 0, riderY: 0, riderAngle: 0, bikeX: 0, bikeY: 0, posed: 0, road: 0, rise: 0, gap: 0, hold: 0, water: DRY, ring: 0, stones: false, eyes: 0,
});

export const HUB = 8.8;
export const COM = 13.8;
export const HUB_X = 14.5;
const CRANK = 3.7;
const N = 128;
/** What `water` says when there is none. */
export const DRY = N;
const FOAM = 0xdff1f5;
/** The jeans he wears from behind as well, and the leg on the other side one step darker. */
const JEANS: Ramp = [0x1c2650, 0x2f4279, 0x4c69ae, 0x7a9adb, 0x7a9adb];
const JEANS_FAR: Ramp = [0x141c36, 0x283a70, 0x3a5291, 0x4c69ae, 0x4c69ae];
/** Thigh and shin, upper arm and forearm, and how much of that he ever uses while he has something to hold on to: nobody locks a knee on a bicycle. */
const LEG = [8.3, 7.8] as const;
const ARM = [6.5, 6.2] as const;
const LONG = 0.965;
/** Pixels by which his back is rounder when he is pulled in. */
const ROUND = 2;
/** … and by which his face stays behind the arm that he hugs the bars with. */
const BEHIND = 3;
/** From here on that arm is in front of his chin. Any earlier it would hide an eye. */
const HUGS = 0.75;
/** On other bars the arm lies higher, or flatter: pixels by which he lifts his chin to look out over it. */
const PEEPS: Record<SammyLook['frame'], number> = { bmx: 0, cruiser: 2.6, track: 0.8, mini: 1 };
/** Pixels a shoulder comes forward after the hand. */
const SHRUG = 1.8;
/** The same two for the moment in which a hill throws him up: a touch of squash and stretch, over before anybody could measure it. */
const LONGER = 1.06;
const REACH = 3;
/** We look down on the road a little: pixels by which the bars rise when the bicycle leans away from us, and each grip against the middle. */
const LEAN = 2.6;
const GRIP = 0.4;
const STEEL: Ramp = [0x4a5675, 0x7f8bab, 0xb4bdd2, 0xdde3ee, 0xffffff];

/** Light comes from the upper left, as on every sprite in the game. */
const LX = -0.5;
const LY = 0.866;

/** Hand-made parts turn in steps, so that small movements do not make their edges crawl. */
const STEP = TAU / HEAD_STEPS;

/** Where the locks grow, from the point under his chin around which the head turns (x forward, y down), and how thick they are. */
const ROOTS: readonly (readonly [x: number, y: number, thick: number])[] = [[-4.4, -2, 1.7], [-5.2, -4.2, 1.9], [-5, -6.6, 1.6]];

const TOIL = { 1: 'effort', 2: 'strain', 3: 'phew' } as const;

/** What a canvas pixel holds: nothing, something that needs an outline, something that brings its own. */
const FIGURE = 1;
const WHEEL = 2;

interface Shape {
  seat: [number, number];
  head: [number, number];
  neck: [number, number];
  bb: [number, number];
  grip: [number, number];
}

const FRAMES: Record<SammyLook['frame'], Shape> = {
  bmx: { seat: [-6, 16.6], head: [9.2, 19], neck: [10.6, 15.4], bb: [-1.4, 9], grip: [10.2, 23.6] },
  cruiser: { seat: [-7, 16], head: [8.8, 20.4], neck: [10.6, 15.6], bb: [-1.4, 8.6], grip: [8.6, 25.2] },
  track: { seat: [-5, 19], head: [10, 20], neck: [11.4, 16], bb: [-1.6, 8.8], grip: [11.6, 21.8] },
  mini: { seat: [-6.4, 14.6], head: [8.6, 16.6], neck: [10.2, 13.8], bb: [-1.4, 8.8], grip: [9.6, 23.8] },
};

/** The small flat bag he wears from behind as well: lid in the light, a dark line under the flap, one buckle. */
const BAG = [
  '.444444443..',
  '444443333333',
  '433333333333',
  '33333w333332',
  '11111w111111',
  '222222222222',
  '.2222222221.',
];

const SHOE = [
  '.444...',
  'j44444.',
  '4444443',
  '2222222',
];

/** They go round above a dizzy head: small ones, and never in front of his face. */
const STAR = ['..n..', '.nyn.', 'nywyn', '.nyn.', '..n..'];
const FAR_STAR = ['.n.', 'nyn', '.n.'];
const STARLIGHT = { n: INK, y: C.taxi, w: 0xffffff };

export class SammyArt {
  /** Square canvas; the bike's centre of mass sits at (`cx`, `cy`). There is more room ahead, for falling off. */
  readonly bmp = new Bitmap(N, N);
  readonly cx = 56;
  readonly cy = 68;
  look: SammyLook = DEFAULT_LOOK;

  private c = 1;
  private s = 0;
  private ox = 0;
  private oy = 0;
  private readonly body = new Uint8Array(N * N);
  /** The part being cut out: 0 is empty, otherwise a colour plus `SET`. */
  private readonly part = new Int32Array(N * N);
  /** Where the light on the part in hand comes from. */
  private lx = LX;
  private ly = LY;
  private x0 = N;
  private y0 = N;
  private x1 = -1;
  private y1 = -1;
  private headStep = 0;

  private dressed: SammyLook | null = null;
  private skull!: Head;
  private bag!: PixelSprite;
  private shoe!: PixelSprite;
  private farShoe!: PixelSprite;
  private farJacket: Ramp = R.red;

  /** Repaints the hand-made parts in the colours Sammy wears now. */
  private dress(): void {
    const { look } = this;
    this.dressed = { ...look };
    this.skull = new Head(look.helmetStyle, look.helmet, look.jacket, look.hair);
    const g = look.bag;
    this.bag = paint(12, 7, 9.5, 2.5, { 1: g[0], 2: mix(g[1], g[2], 0.45), 3: g[2], 4: g[3], w: 0xfff3d9 }, [[0, 0, BAG]]);
    const j = look.jacket;
    this.shoe = paint(7, 4, 2.5, 0.5, { 2: 0x9aa6c4, 3: 0xd3d9e6, 4: 0xffffff, j: j[2] }, [[0, 0, SHOE]]);
    this.farShoe = paint(7, 4, 2.5, 0.5, { 2: 0x6a759c, 3: 0xa3adc8, 4: 0xbfc7da, j: 0xa3adc8 }, [[0, 0, SHOE]]);
    this.farJacket = [j[0], j[0], j[1], j[1], j[2]];
  }

  private sameLook(): boolean {
    const a = this.look;
    const b = this.dressed;
    return b !== null && a.helmetStyle === b.helmetStyle && a.helmet === b.helmet && a.jacket === b.jacket && a.bag === b.bag && a.hair === b.hair;
  }

  // ------------------------------------------------------------------ pen

  /** Points the pen at a frame of reference centred `COM` pixels above the road line. */
  private frame(x: number, y: number, angle: number): void {
    this.ox = x;
    this.oy = y;
    this.c = Math.cos(angle);
    this.s = Math.sin(angle);
  }

  private X(x: number, y: number): number {
    return this.ox + x * this.c - (y - COM) * this.s;
  }

  private Y(x: number, y: number): number {
    return this.oy - (x * this.s + (y - COM) * this.c);
  }

  private pen(x: number, y: number, col: number): void {
    if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) return;
    this.part[y * N + x] = col | SET;
    if (x < this.x0) this.x0 = x;
    if (x > this.x1) this.x1 = x;
    if (y < this.y0) this.y0 = y;
    if (y > this.y1) this.y1 = y;
  }

  /** Lays the part on the canvas, with `edge` round it wherever something is already there. */
  private lay(edge: number): void {
    const { part, body, bmp, x0, y0, x1, y1 } = this;
    for (let y = y0 - 1; y <= y1 + 1; y++) {
      for (let x = x0 - 1; x <= x1 + 1; x++) {
        const i = y * N + x;
        const v = part[i]!;
        if (v) {
          bmp.px(x, y, v & 0xffffff);
          body[i] = FIGURE;
        } else if (edge >= 0 && body[i] && (part[i - 1] || part[i + 1] || part[i - N] || part[i + N])) {
          bmp.px(x, y, edge);
          body[i] = FIGURE;
        }
      }
    }
    for (let y = y0; y <= y1; y++) part.fill(0, y * N + x0, y * N + x1 + 1);
    this.x0 = this.y0 = N;
    this.x1 = this.y1 = -1;
  }

  /** Tapered capsule between two points of the current frame, shaded by which side faces the light. */
  private limb(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, t: Ramp, hi = 0.45, lo = -0.45): void {
    this.capsule(this.X(ax, ay), this.Y(ax, ay), this.X(bx, by), this.Y(bx, by), ra, rb, t, hi, lo);
  }

  private capsule(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, t: Ramp, hi = 0.45, lo = -0.45): void {
    const r = Math.max(ra, rb) + 0.5;
    const x0 = Math.floor(Math.min(ax, bx) - r);
    const x1 = Math.ceil(Math.max(ax, bx) + r);
    const y0 = Math.floor(Math.min(ay, by) - r);
    const y1 = Math.ceil(Math.max(ay, by) + r);
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy || 1e-6;
    const { lx, ly } = this;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5 - ax;
        const py = y + 0.5 - ay;
        const u = clamp((px * dx + py * dy) / l2, 0, 1);
        const ex = px - dx * u;
        const ey = py - dy * u;
        const rad = ra + (rb - ra) * u;
        if (ex * ex + ey * ey > rad * rad) continue;
        const lit = (ex * lx - ey * ly) / rad;
        this.pen(x, y, lit > hi ? t[3] : lit < lo ? t[1] : t[2]);
      }
    }
  }

  /** A hand-made part, its pivot on a whole pixel so that it moves without shimmering. */
  private stamp(sp: PixelSprite, x: number, y: number, angle: number): void {
    angle = Math.round(angle / STEP) * STEP;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    // Keep the pivot's own fraction, so that an unturned sprite lands exactly on the grid.
    const X = Math.round(x - sp.px) + sp.px;
    const Y = Math.round(y - sp.py) + sp.py;
    const n = sp.reach;
    for (let j = Math.floor(Y) - n; j <= Y + n; j++) {
      for (let i = Math.floor(X) - n; i <= X + n; i++) {
        const dx = i + 0.5 - X;
        const dy = j + 0.5 - Y;
        const v = sp.at(sp.px + dx * c - dy * s, sp.py + dx * s + dy * c);
        if (v) this.pen(i, j, v & 0xffffff);
      }
    }
  }

  // ------------------------------------------------------------------ picture

  draw(p: SammyPose): void {
    if (!this.sameLook()) this.dress();
    this.bmp.clear();
    this.body.fill(0);
    const apart = p.apart > 0;
    const lift = p.posed > 0 ? this.touchdown(p) : 0;
    // Upside down it stands on its bars, and some are taller than others.
    const bars = p.posed > 0 ? Math.max(0, FRAMES[this.look.frame].grip[1] - 23.6) * Math.max(0, -Math.cos(p.angle)) : 0;
    this.frame(this.cx + p.bikeX, this.cy + p.bikeY - bars - p.hop, p.angle);
    if (p.sway !== 0 && !apart) {
      const hub = p.tip > 0 ? -HUB_X : HUB_X;
      const x = this.X(hub, HUB);
      const y = this.Y(hub, HUB);
      this.frame(this.cx, this.cy, p.angle + p.sway);
      this.frame(this.cx + x - this.X(hub, HUB), this.cy + y - this.Y(hub, HUB), p.angle + p.sway);
    }
    this.joints(p, apart);
    if (p.posed > 0) this.holds(p);
    if (!apart) this.riderBack(p, false);
    this.wheels(p);
    this.bikeFrame(p);
    if (apart) {
      this.frame(this.cx + p.riderX, this.cy + p.riderY + lift, p.riderAngle);
      this.riderBack(p, true);
    }
    this.riderFront(p, apart);
    this.outline();
    if (p.sweat > 0) this.drops(p);
    if (p.dizzy) this.stars(p);
    if (p.water < DRY) this.waterline(p);
  }

  /** What is under water is not to be seen. Foam lies where it closes around him and the bicycle, and a ring runs away from him. */
  private waterline(p: SammyPose): void {
    const { bmp } = this;
    const row = clamp(Math.round(this.cy + p.water), 1, N - 1);
    const wet = (x: number): boolean => bmp.get(x, row - 1) >= 0;
    const foam: number[] = [];
    for (let x = 1; x < N - 1; x++) if (wet(x - 1) || wet(x) || wet(x + 1)) foam.push(x);
    bmp.data.fill(0, row * N * 4);
    if (p.stones) return this.peep(p.eyes, row);
    for (const x of foam) bmp.px(x, row, FOAM);
    const at = Math.round(this.cx + p.riderX);
    if (p.ring > 0) for (const side of [-1, 1]) for (let i = 0; i < 3; i++) bmp.px(at + side * (Math.round(p.ring) + i), row, FOAM);
  }

  /** Two eyes in the dark of a pit, right above the stones, that look up to where he came from. */
  private peep(open: number, row: number): void {
    if (open <= 0) return;
    const { bmp } = this;
    const tall = Math.max(1, Math.round(7 * open));
    const y = row - 14 + Math.floor((7 - tall) / 2);
    for (const x of [this.cx - 6, this.cx + 2]) {
      bmp.rect(x, y, 5, tall, FOAM);
      if (tall > 3) bmp.rect(x + 2, y, 3, 3, JEANS[0]);
    }
  }

  /** Where the bars and the pedals are on the canvas: near hand, far hand, near foot, far foot. */
  private readonly held = new Float32Array(8);

  private holds(p: SammyPose): void {
    const { j, held } = this;
    for (let k = 0; k < 4; k++) {
      const a = p.crank + (k === 3 ? Math.PI : 0);
      this.ankle(a, this.toe(a));
      const x = k < 2 ? j.gripX + k * 1.4 : this.kx;
      const y = k < 2 ? j.gripY : this.ky;
      held[k * 2] = this.X(x, y);
      held[k * 2 + 1] = this.Y(x, y);
    }
  }

  /** … and in his own frame, which is another one by now. */
  private reach(k: number): [number, number] {
    const dx = this.held[k * 2]! - this.ox;
    const dy = this.oy - this.held[k * 2 + 1]!;
    return [dx * this.c + dy * this.s, COM - dx * this.s + dy * this.c];
  }

  /**
   * Pixels he has to be moved down so that he lies on the road and not in it or over it. He is drawn once for that alone: whatever he wears
   * and however he is folded, the lowest pixel of him is the one that touches. Hair does not carry anybody.
   */
  private touchdown(p: SammyPose): number {
    const { body, cx, cy } = this;
    const step = this.headStep;
    this.frame(cx + p.bikeX, cy + p.bikeY, p.angle);
    this.joints(p, true);
    this.holds(p);
    this.frame(cx + p.riderX, cy + p.riderY, p.riderAngle);
    this.bald = true;
    this.riderBack(p, true);
    this.riderFront(p, true);
    this.bald = false;
    let low = -N;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (body[y * N + x]) low = Math.max(low, y + 1 - (cy + p.riderY + p.road - p.rise * (x + 0.5 - cx - p.riderX)));
    this.bmp.clear();
    body.fill(0);
    this.headStep = step;
    return Math.round((-p.gap - low) * p.hold);
  }

  private bald = false;

  // ------------------------------------------------------------------ bicycle

  private frontHub(): number {
    return this.look.frame === 'cruiser' ? HUB_X + 0.8 : HUB_X;
  }

  private wheels(p: SammyPose): void {
    // The wheel in the air has a turn of its own.
    const rear = p.tip < 0;
    this.wheel(-HUB_X, p.wheelSpin - (rear ? p.lag : 0), p.whirl && !(rear && p.slow), p.flat && !rear, 0);
    this.wheel(this.frontHub(), p.wheelSpin * 1.02 + 0.6 - (rear ? 0 : p.lag), p.whirl && (rear || !p.slow), p.flat && p.tip <= 0, p.shimmy);
  }

  /** The mini rolls on smaller wheels; they still touch the same road. */
  private hubY(): number {
    return this.look.frame === 'mini' ? 7.6 : HUB;
  }

  /** `turned`: how far it stands across the road, -1..1. One sees it a little narrower then. */
  private wheel(hx: number, spin: number, whirl: boolean, flat: boolean, turned: number): void {
    const { bmp, look, body } = this;
    // Snapped to a pixel centre, so the circle is the same clean circle in every frame.
    const x = Math.floor(this.X(hx, this.hubY()));
    // With all the weight on one tyre, it gives by a pixel and stands on a broader foot.
    const y = Math.floor(this.Y(hx, this.hubY())) + (flat ? 1 : 0);
    const glow = look.wheels === 'glow';
    const mag = look.wheels === 'mag';
    const disc = look.wheels === 'disc';
    const b = look.bike;
    const fender = look.frame === 'cruiser';
    const small = look.frame === 'mini';
    // Squared radii of the tyre's edge, tread, wall and rim.
    const r0 = small ? 56 : 72;
    const r1 = small ? 41 : 54;
    const r2 = small ? 20 : 33;
    const r3 = small ? 10 : 21;
    const foot = flat ? (small ? 6 : 7) : 8;
    const wide = Math.abs(turned) > 0.45 ? 1.3 : 1;
    for (let j = -8; j <= foot; j++) {
      for (let i = -8; i <= 8; i++) {
        const d2 = i * i * wide + j * j;
        if (d2 > r0) continue;
        const lit = i * LX - j * LY;
        let col = -1;
        let mat = 255;
        if (fender && d2 > 42 && -i * this.s - j * this.c > 2.6) col = lit > 4 ? b[3] : b[2];
        else if (d2 > r1) col = INK;
        else if (d2 > r2) col = lit > 4.4 ? 0x7281b4 : 0x36426b;
        else if (d2 > r3) {
          col = glow ? C.cyan : mag ? b[2] : lit > 0 ? 0xf2f4fa : 0xaab4cc;
          if (glow) mat = 200;
        } else if (disc) col = lit > 1.4 ? b[4] : lit < -2 ? b[1] : b[2];
        if (col >= 0) bmp.px(x + i, y + j, col, mat);
        const at = (y + j) * N + x + i;
        if (x + i >= 0 && x + i < N && y + j >= 0 && y + j < N) body[at] = fender && (col === b[2] || col === b[3]) ? FIGURE : WHEEL;
      }
    }
    if (whirl && !disc) this.whirl(x, y, spin, r3, mag ? b[2] : 0x8d98b8, mag ? b[4] : 0xf2f4fa);
    else if (disc) {
      const a = -spin;
      bmp.px(x + 0.5 + Math.cos(a) * 3, y + 0.5 + Math.sin(a) * 3, b[0]);
      bmp.px(x + 0.5 - Math.cos(a) * 3, y + 0.5 - Math.sin(a) * 3, b[0]);
    } else {
      const n = mag ? 3 : 4;
      for (let k = 0; k < n; k++) {
        const a = -spin + (k * TAU) / n;
        const ex = x + 0.5 + Math.cos(a) * (small ? 3.2 : 4.6);
        const ey = y + 0.5 + Math.sin(a) * (small ? 3.2 : 4.6);
        bmp.line(x, y, Math.floor(ex), Math.floor(ey), mag ? b[2] : k === 0 ? 0xffffff : 0x8d98b8);
        if (mag) bmp.line(x + 1, y, Math.floor(ex) + (Math.abs(Math.sin(a)) > 0.5 ? 1 : 0), Math.floor(ey) + (Math.abs(Math.sin(a)) > 0.5 ? 0 : 1), b[2]);
      }
    }
    bmp.rect(x - 1, y, 3, 1, INK);
    bmp.rect(x, y - 1, 1, 3, INK);
  }

  /** Fast spokes melt into a mesh the street shines through, with two glints that seem to turn slowly, as on film. */
  private whirl(x: number, y: number, spin: number, r2: number, mesh: number, glint: number): void {
    const a = spin * 0.13;
    const c = Math.cos(a);
    const s = Math.sin(a);
    for (let j = -4; j <= 4; j++) {
      for (let i = -4; i <= 4; i++) {
        const d2 = i * i + j * j;
        if (d2 > r2 || d2 < 2) continue;
        const along = Math.abs(i * c - j * s);
        if (along * along > d2 * 0.86) this.bmp.px(x + i, y + j, glint);
        else if ((i + j) & 1) this.bmp.px(x + i, y + j, mesh);
      }
    }
  }

  /** Chassis points sink with the suspension while the wheels stay on the road. */
  private sag(p: SammyPose, x: number): number {
    const u = clamp((x + HUB_X) / (HUB_X * 2), 0, 1);
    return -(p.rearDrop + (p.frontDrop - p.rearDrop) * u);
  }

  /** The same for a point at some height, with the lean of the bicycle. */
  private sit(p: SammyPose, x: number, y: number): number {
    return y + this.sag(p, x) + (p.roll * LEAN * y) / 24;
  }

  private tube(ax: number, ay: number, bx: number, by: number, t: Ramp, r = 1.05): void {
    this.limb(ax, ay, bx, by, r, r, t, 0.35, -0.7);
  }

  private bikeFrame(p: SammyPose): void {
    const { look } = this;
    const b = look.bike;
    const f = FRAMES[look.frame];
    const drop = (x: number, y: number): number => this.sit(p, x, y);
    const [sx] = f.seat;
    const sy = drop(...f.seat);
    const [hx] = f.head;
    const hy = drop(...f.head);
    const [nx] = f.neck;
    const ny = drop(...f.neck);
    const [bx] = f.bb;
    const by = drop(...f.bb);
    const [gx] = f.grip;
    const gy = drop(...f.grip) + p.roll * GRIP;

    // Far crank and pedal.
    const sn = Math.sin(p.crank);
    const cs = Math.cos(p.crank);
    this.tube(bx, by, bx - sn * CRANK, by - cs * CRANK, [INK, INK, 0x4a5675, 0x4a5675, 0x4a5675], 0.8);
    this.pedal(bx - sn * CRANK, by - cs * CRANK);
    this.lay(-1);

    // Fork and stays, then the big tubes over them.
    const hub = this.hubY();
    this.tube(nx, ny, this.frontHub(), hub, STEEL, 1);
    this.lay(INK);
    this.tube(-HUB_X, hub, sx, sy, [b[0], b[0], b[1], b[1], b[1]], 0.85);
    this.tube(-HUB_X, hub, bx, by, [b[0], b[0], b[1], b[1], b[1]], 0.85);
    this.lay(INK);
    // Bars.
    this.tube(hx, hy, gx + 0.6, gy - 0.4, STEEL, 0.95);
    this.lay(INK);
    const g = look.bag;
    const tape: Ramp = [g[0], g[0], g[1], g[2], g[2]];
    if (look.frame === 'track') {
      // Drop bars.
      this.tube(gx + 1, gy + 0.2, gx + 3.6, gy - 0.6, tape, 0.95);
      this.tube(gx + 3.6, gy - 0.6, gx + 3.2, gy - 3.4, tape, 0.95);
      this.tube(gx + 3.2, gy - 3.4, gx + 0.8, gy - 4, tape, 0.95);
    } else this.tube(gx + 1.6, gy + 0.2, gx - 1.8, gy + 0.8, tape, 0.9);
    this.lay(-1);
    if (look.frame === 'cruiser') {
      const mx = (sx + hx) / 2;
      const my = (sy + hy) / 2 - 2.6;
      this.tube(sx, sy, mx, my, b, 1.2);
      this.tube(mx, my, hx, hy, b, 1.2);
    } else this.tube(sx, sy, hx, hy, b, 1.2);
    this.tube(bx, by, sx, sy, b, 1.1);
    this.tube(bx, by, nx, ny, b, 1.35);
    this.tube(hx, hy, nx, ny, b, 1.35);
    this.lay(INK);
    // The red light one sees from behind, and the saddle.
    this.limb(sx - 3.8, sy + 1, sx - 3.8, sy + 0.4, 1, 1, [R.red[0], R.red[1], R.red[2], R.red[3], R.red[3]]);
    this.tube(sx, sy, sx - 0.3, sy + 1.6, STEEL, 0.9);
    this.limb(sx - 3, sy + 2.4, sx + 2.4, sy + 2.2, 1.4, 0.9, [INK, 0x232b48, 0x39446e, 0x5a6793, 0x5a6793]);
    this.lay(INK);
    // Chainring and near crank.
    this.limb(bx, by, bx + 0.01, by, 2.3, 2.3, [b[0], b[0], b[1], b[2], b[2]]);
    this.lay(INK);
    this.tube(bx, by, bx + sn * CRANK, by + cs * CRANK, STEEL, 0.8);
    this.pedal(bx + sn * CRANK, by + cs * CRANK);
    this.lay(-1);
  }

  private pedal(x: number, y: number): void {
    this.tube(x - 1.3, y, x + 1.3, y, [INK, INK, 0x39446e, 0x39446e, 0x39446e], 0.8);
  }

  // ------------------------------------------------------------------ rider

  private readonly j = { hipX: 0, hipY: 0, midX: 0, midY: 0, neckX: 0, neckY: 0, sx: 0, sy: 0, gripX: 0, gripY: 0, bbX: 0, bbY: 0, upX: 0, upY: 0 };

  private joints(p: SammyPose, loose: boolean): void {
    const j = this.j;
    const f = FRAMES[this.look.frame];
    j.gripX = f.grip[0];
    j.gripY = this.sit(p, 8, f.grip[1]);
    j.bbX = f.bb[0];
    j.bbY = this.sit(p, ...f.bb);
    j.hipX = p.hipX;
    j.hipY = p.hipY + this.sag(p, -2) * 0.7;
    this.fold = 0;
    if (!loose) this.attach(p, smoothstep(0.05, 0.35, Math.abs(p.tip)));
    let lean = p.lean + this.fold;
    if (loose) {
      j.hipX += (0 - j.hipX) * p.sit;
      j.hipY += (6.6 - j.hipY) * p.sit;
      lean += (-0.12 - lean) * p.sit;
    }
    j.upX = Math.sin(lean);
    j.upY = Math.cos(lean);
    const back = 9.4 + p.stretch;
    j.neckX = j.hipX + j.upX * back;
    j.neckY = j.hipY + j.upY * back;
    // The back rounds itself more the further he folds.
    const hunch = 0.6 + 1.5 * clamp(lean - 0.5, 0, 0.7) * (1 - 0.6 * p.gust) + p.gust * 0.6 * Math.sin(p.flap) + ROUND * p.tuck;
    j.midX = j.hipX + j.upX * back * 0.52 - j.upY * hunch;
    j.midY = j.hipY + j.upY * back * 0.52 + j.upX * hunch;
    j.sx = j.neckX - j.upX * 2.6 + j.upY * 0.3;
    j.sy = j.neckY - j.upY * 2.6 - j.upX * 0.3;
  }

  private kx = 0;
  private ky = 0;

  /** Where the elbow or knee goes. Bones stretch a little rather than let go of what they hold. */
  private bend(ax: number, ay: number, bx: number, by: number, l1: number, l2: number, side: number): void {
    const dx = bx - ax;
    const dy = by - ay;
    const d = span(dx, dy) || 1e-4;
    const k = Math.max(1, d / (l1 + l2 - 0.02));
    l1 *= k;
    l2 *= k;
    const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)) * side;
    const base = Math.atan2(dy, dx) + a;
    this.kx = ax + Math.cos(base) * l1;
    this.ky = ay + Math.sin(base) * l1;
  }

  /** How he holds a foot at this point of the turn: the heel sinks through the push, and the toes point down as the pedal comes round behind. */
  private toe(a: number): number {
    return -0.15 + 0.24 * Math.sin(a - 0.25);
  }

  /** Where that puts his ankle: the ball of the foot is what stays on the pedal. */
  private ankle(a: number, toe: number): void {
    const { j } = this;
    const c = Math.cos(toe);
    const s = Math.sin(toe);
    this.kx = j.bbX + Math.sin(a) * CRANK - 1.8 * c - 3.1 * s;
    this.ky = j.bbY + Math.cos(a) * CRANK - 1.8 * s + 3.1 * c;
  }

  /** Hands on the bars, feet on the pedals: hips and back come after them before anything has to be longer than it is. `hang`: 1 on one wheel, where his arms are as long as he can make them. */
  private attach(p: SammyPose, hang: number): void {
    const { j } = this;
    const most = lerp(LONG, LONGER, p.long);
    for (let k = 0; k < 2; k++) {
      const held = 1 - (k ? p.kickFar : Math.max(p.kick, p.stand));
      if (held <= 0) continue;
      const a = p.crank + k * Math.PI;
      this.ankle(a, this.toe(a));
      const l = (LEG[0] + LEG[1]) * most;
      const dx = j.hipX + (k ? 1.4 : 0.4) - this.kx;
      const top = this.ky + Math.sqrt(Math.max(1, l * l - dx * dx)) + 0.9;
      if (j.hipY > top) j.hipY -= (j.hipY - top) * held;
    }
    const held = 1 - p.both;
    const l = (ARM[0] + ARM[1]) * most + lerp(SHRUG, REACH, p.long) + 1.2 * hang;
    if (held <= 0 || this.short(p.lean, p) <= l) return;
    // Further forward with the back, and if that is not enough, with all of him.
    let a = 0;
    let b = Math.max(0, 1.35 - p.lean) * (1 - hang);
    const over = this.short(p.lean + b, p) - l;
    if (over > 0) {
      const x = j.gripX - j.hipX;
      const y = j.gripY - j.hipY - 6;
      const far = span(x, y) || 1;
      j.hipX += (x / far) * over * held;
      j.hipY += (y / far) * over * held * hang;
    } else {
      for (let i = 0; i < 6; i++) {
        const m = (a + b) / 2;
        if (this.short(p.lean + m, p) > l) a = m;
        else b = m;
      }
    }
    this.fold = b * held;
  }

  /** Radians he folds further than he wanted to, so as to reach the bars. */
  private fold = 0;

  /** From his shoulder to the grip, if he leans like that. */
  private short(lean: number, p: SammyPose): number {
    const { j } = this;
    const x = Math.sin(lean);
    const y = Math.cos(lean);
    const up = 9.4 + p.stretch - 2.6;
    return span(j.hipX + x * up + y * 0.3 - 0.4 - j.gripX, j.hipY + y * up - x * 0.3 - j.gripY);
  }

  private leg(p: SammyPose, near: boolean, loose: boolean): void {
    const j = this.j;
    const k = near ? 1 : -1;
    const a = p.crank + (near ? 0 : Math.PI);
    let toe = this.toe(a);
    this.ankle(a, toe);
    let fx = this.kx;
    let fy = this.ky;
    if (p.tip !== 0 && !loose) {
      // On one wheel the soles stay with the road and let the bike turn underneath them.
      toe -= p.tip * 0.7;
      this.ankle(a, toe);
      fx = this.kx;
      fy = this.ky;
    }
    if (near && !loose && p.stand > 0) {
      // Down on the road, on our side of the bike, so a pixel lower than the tyres.
      fx += (3.4 - fx) * p.stand;
      fy += (2.4 - fy) * p.stand;
      toe *= 1 - p.stand;
    }
    if (p.posed > 0) [fx, fy] = this.reach(near ? 2 : 3);
    else if (loose) {
      const ax = j.hipX + 4 + 4 * k + Math.sin(p.riderAngle * 1.7 + k) * 3;
      const ay = j.hipY - 11 + Math.cos(p.riderAngle * 2.1 + k * 2) * 3;
      fx = ax + (j.hipX + (near ? 12.5 : 11) - ax) * p.sit;
      fy = ay + (j.hipY + (near ? 0.3 : 1.2) - ay) * p.sit;
      toe = -0.3 * k + (1.15 + 0.3 * k) * p.sit;
    }
    const hx = j.hipX + (near ? 0.4 : 1.4);
    const hy = j.hipY - 0.9 - k * p.rock * 0.6;
    const off = loose && !p.posed ? 0 : near ? p.kick : p.kickFar;
    if (off > 0) {
      const X = near ? p.kickX : p.kickFarX;
      const Y = near ? p.kickY : p.kickFarY;
      fx += (hx + X * this.c + Y * this.s - fx) * off;
      fy += (hy + Y * this.c - X * this.s - fy) * off;
      // Toes up on a leg held out in front, down on one thrown out behind.
      toe += (Math.atan2(Y, Math.abs(X)) * Math.sign(X) + 0.9 * Math.sign(X) - Math.atan2(this.s, this.c) - toe) * off;
    }
    // Head over heels, the toes go with the legs.
    if (p.posed > 0) toe = (Math.atan2(fy - hy, Math.abs(fx - hx) + 1) + 0.9) * clamp((fx - hx) / 4, -1, 1);
    this.bend(hx, hy, fx, fy, LEG[0], LEG[1], 1);
    const t = near ? JEANS : JEANS_FAR;
    // A light line runs from the hip over the knee down to the shoe: it shows how the leg is bent.
    this.shin(hx, hy, this.kx, this.ky, 2.9, 2.4, t);
    this.shin(this.kx, this.ky, fx, fy + 0.6, 2.4, 1.8, t);
    this.lx = LX;
    this.ly = LY;
    this.lay(near ? JEANS[0] : INK);
    const turn = Math.atan2(this.s, this.c) + toe;
    this.stamp(near ? this.shoe : this.farShoe, this.X(fx, fy), this.Y(fx, fy), turn);
    this.lay(INK);
  }

  /** Half a leg, with the light on the side where the knee points. */
  private shin(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, t: Ramp): void {
    const x = this.X(bx, by) - this.X(ax, ay);
    const y = this.Y(bx, by) - this.Y(ax, ay);
    const l = span(x, y) || 1;
    this.lx = y / l;
    this.ly = x / l;
    this.limb(ax, ay, bx, by, ra, rb, t, 0.5, -0.5);
  }

  private arm(p: SammyPose, near: boolean, loose: boolean): void {
    const j = this.j;
    // The far hand goes up in front of him, so the arm passes behind his head and the grin stays in the picture.
    const cheer = loose || near ? 0 : p.cheer;
    const tilt = near ? p.rock : -p.rock;
    let sx = j.sx + (near ? -0.4 : 1.4) - tilt * 0.4;
    let sy = j.sy + tilt * 0.8;
    // Turned bars bring one hand back and take the other one away.
    let gx = j.gripX + (near ? 1.3 * p.shimmy : 1.4 - 1.3 * p.shimmy);
    let gy = j.gripY + (near ? GRIP : -GRIP) * p.roll;
    if (p.posed > 0) [gx, gy] = this.reach(near ? 0 : 1);
    else if (loose) {
      const k = near ? 1 : -1;
      const ax = sx + Math.cos(p.riderAngle * 1.3 + k * 1.4) * 9;
      const ay = sy + 4 + Math.sin(p.riderAngle * 1.9 + k) * 7;
      gx = ax + (sx + (near ? -5.5 : 8) - ax) * p.sit;
      gy = ay + (sy + (near ? -10.5 : -7) - ay) * p.sit;
    } else if (cheer > 0) {
      // Up is up, on a hill as well.
      const hill = clamp(Math.atan2(this.s, this.c), -0.6, 0.6);
      const c = Math.cos(hill);
      const s = Math.sin(hill);
      gx += (sx + 14.5 * c + 11.5 * s - gx) * cheer;
      gy += (sy + 11.5 * c - 14.5 * s - gy) * cheer;
    }
    const far = span(gx - sx, gy - sy);
    const more = loose ? 0 : clamp(far - (ARM[0] + ARM[1]) * LONG, 0, lerp(SHRUG, REACH, p.long));
    sx += ((gx - sx) / (far || 1)) * more;
    sy += ((gy - sy) / (far || 1)) * more;
    const wave = loose && !p.posed ? 0 : near ? p.both : p.wave;
    if (wave > 0) {
      const X = near ? p.bothX : p.waveX;
      const Y = near ? p.bothY : p.waveY;
      gx += (sx + X * this.c + Y * this.s - gx) * wave;
      gy += (sy + Y * this.c - X * this.s - gy) * wave;
    }
    this.bend(sx, sy, gx, gy, ARM[0], ARM[1], -1);
    // An arm thrown up behind him bends the other way: his elbow swings over there.
    const over = near ? (loose ? 1 : smoothstep(0.2, 0.8, wave)) : 0;
    if (over > 0) {
      const ex = this.kx;
      const ey = this.ky;
      this.bend(sx, sy, gx, gy, ARM[0], ARM[1], 1);
      this.kx = lerp(ex, this.kx, over);
      this.ky = lerp(ey, this.ky, over);
    }
    const lit = near || cheer > 0.4 || wave > 0.4;
    const t = lit ? this.look.jacket : this.farJacket;
    const dx = gx - this.kx;
    const dy = gy - this.ky;
    const l = span(dx, dy) || 1;
    this.limb(sx, sy, this.kx, this.ky, 2.6, 2.3, t);
    this.limb(this.kx, this.ky, gx - (dx / l) * 1.6, gy - (dy / l) * 1.6, 2.3, 2.1, t);
    this.lay(this.look.jacket[0]);
    this.limb(gx, gy, gx + 0.01, gy, 2.1, 2.1, lit ? [SKIN[0], SKIN[2], SKIN[3], SKIN[4], SKIN[4]] : [SKIN[0], SKIN[1], SKIN[2], SKIN[2], SKIN[2]]);
    this.lay(lit ? SKIN[0] : INK);
  }

  private riderBack(p: SammyPose, loose: boolean): void {
    this.arm(p, false, loose);
    this.leg(p, false, loose);
  }

  private riderFront(p: SammyPose, loose: boolean): void {
    const { look, j } = this;
    const t = look.jacket;
    const turn = Math.atan2(this.s, this.c);

    // Messenger bag on the small of the back, swinging on its strap.
    const lean = Math.atan2(j.upX, j.upY);
    const slide = 4.2 + p.bagSlide;
    const out = 3.4 + 0.6 * ROUND * p.tuck;
    const bx = j.hipX + j.upX * slide - j.upY * out;
    const by = j.hipY + j.upY * slide + j.upX * out;
    // His shirt has come out at the back.
    if (p.gust > 0.08 && !loose) {
      const x = j.hipX + j.upX * 0.5 - j.upY * 1.6;
      const y = j.hipY + j.upY * 0.5 + j.upX * 1.6;
      const long = 3.4 + 2.8 * p.gust;
      const beat = Math.sin(p.flap) * (0.6 + p.gust);
      this.limb(x, y, x - long * 0.5, y - beat * 0.7, 1.9, 1.6, t);
      this.limb(x - long * 0.5, y - beat * 0.7, x - long, y + beat, 1.5, 0.9, t);
      this.lay(INK);
    }
    this.stamp(this.bag, this.X(bx, by), this.Y(bx, by), turn - lean * 0.2 - p.bagSwing);
    this.lay(INK);

    const hem = 3.4;
    this.limb(j.hipX + j.upX * hem, j.hipY + j.upY * hem, j.midX, j.midY, 3.9, 4.4, t, 0.5, -0.4);
    this.limb(j.midX, j.midY, j.neckX - j.upX * 2, j.neckY - j.upY * 2, 4.4, 4.1, t, 0.5, -0.4);
    this.lay(INK);
    this.leg(p, true, loose);
    // Neck, and a collar that stands up around it.
    this.limb(j.neckX - 0.4, j.neckY - 1.4, j.neckX + 0.6, j.neckY + 1.6, 2, 2, [SKIN[0], SKIN[1], SKIN[2], SKIN[2], SKIN[3]]);
    this.lay(t[0]);
    this.limb(j.neckX - 2.6, j.neckY - 0.7, j.neckX + 2.2, j.neckY - 1.6, 1.6, 1.4, t, 0.1, -0.8);
    this.lay(t[0]);
    const over = p.tuck > HUGS;
    if (!over) this.arm(p, true, loose);
    // Strap, from the bag up across the back and over the shoulder.
    const strap = look.bag[2];
    this.limb(j.hipX + j.upX * 2.9 - j.upY * 2.4, j.hipY + j.upY * 2.9 + j.upX * 2.4, j.neckX - 0.6, j.neckY + 0.2, 0.8, 0.8, [strap, strap, strap, strap, strap]);
    this.lay(-1);
    this.head(p, turn);
    if (over) this.arm(p, true, loose);
  }

  private head(p: SammyPose, turn: number): void {
    const j = this.j;
    // Eyes on the horizon: the head stays nearly level on a hill and goes all the way round in a flip.
    const want = (turn - 0.7 * (1 - p.tuck) * Math.sin(turn) + p.look) / STEP;
    // A little stickiness keeps it from flickering between two steps.
    const off = want - this.headStep;
    if (Math.abs(off - Math.round(off / 32) * 32) > 0.7) this.headStep = Math.round(want);
    const angle = this.headStep * STEP;
    // Uphill the bars come up to meet his chin: he stays behind them, or the hand would sit in his face.
    const hill = clamp(this.s, 0, 0.4);
    const nx = j.neckX + 0.6 + (1.6 - 6.5 * hill) * p.duck - 5 * hill * Math.max(0, p.duck - 1) - BEHIND * p.tuck;
    const ny = j.neckY + 1.5 - (2 - 5 * hill) * p.duck + PEEPS[this.look.frame] * p.tuck;
    const x = this.X(nx, ny);
    const y = this.Y(nx, ny);
    if (!this.bald) this.locks(p, x, y, angle);
    const face: Face = p.mood === 2 ? 'alarm' : p.cheer > 0.5 || p.mood === 3 ? 'joy' : p.toil ? TOIL[p.toil] : p.focus > 0.5 ? 'focus' : p.blink ? 'blink' : p.mood === 1 ? 'grin' : p.glance > 0.5 ? 'aside' : 'calm';
    const cut = this.skull.cut(face, this.headStep, p.dizzy);
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    for (let i = 0; i < cut.length; i += 3) this.pen(cx + cut[i]!, cy + cut[i + 1]!, cut[i + 2]!);
    this.lay(INK);
  }

  /** What the helmet does not hold down. It becomes one piece with the head, which is stamped on top of it. */
  private locks(p: SammyPose, x: number, y: number, angle: number): void {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const t = this.look.hair;
    // Once he sits on the road it does not hang through it.
    const floor = p.apart > 0 && p.sit > 0.3 ? this.Y(0, 5.4) : N;
    ROOTS.forEach(([rx, ry, thick], k) => {
      const X = x + rx * c + ry * s;
      const Y = y - rx * s + ry * c;
      let ax = X;
      let ay = Y;
      for (let i = 0; i < HAIR_POINTS; i++) {
        const n = (k * HAIR_POINTS + i) * 2;
        const bx = X + p.hair[n]!;
        const by = Math.min(Y + p.hair[n + 1]!, p.posed > 0 ? this.cy + p.riderY + p.road - p.rise * (bx - this.cx - p.riderX) - 2.5 : floor);
        this.capsule(ax, ay, bx, by, thick * (1 - (0.6 * i) / HAIR_POINTS), thick * (1 - (0.6 * (i + 1)) / HAIR_POINTS), t, k === 0 ? 0.1 : 0.55, -0.35);
        ax = bx;
        ay = by;
      }
    });
  }

  /** Three drops flying off whatever he has on his head, each with its own dark edge. */
  private drops(p: SammyPose): void {
    const j = this.j;
    const x = this.X(j.neckX, j.neckY) + 1.5;
    const y = this.Y(j.neckX, j.neckY) - (this.look.helmetStyle === 'crown' ? 14 : 10);
    for (let k = 0; k < 3; k++) {
      const u = (p.drip + k * 0.37) % 1;
      if (u > p.sweat) continue;
      const a = 1.15 + k * 0.62;
      const d = 12 + u * 6;
      const X = Math.floor(x + Math.cos(a) * d);
      const Y = Math.floor(y - Math.sin(a) * d + u * u * 4);
      this.bmp.rect(X - 1, Y, 4, 3, INK).rect(X, Y - 1, 2, 5, INK).rect(X, Y, 2, 3, 0x8fe3ff).px(X, Y + 1, 0xffffff);
    }
  }

  /** Three stars going round his helmet, small behind it and large in front. */
  private stars(p: SammyPose): void {
    const { bmp } = this;
    const j = this.j;
    const x = Math.round(this.X(j.neckX + 0.6, j.neckY + 1.5)) + 1;
    const y = Math.round(this.Y(j.neckX + 0.6, j.neckY + 1.5)) - (this.look.helmetStyle === 'crown' ? 23 : 20);
    for (let k = 0; k < 3; k++) {
      const a = p.round + (k * TAU) / 3;
      const X = Math.round(x + Math.cos(a) * 12);
      const Y = Math.round(y + Math.sin(a) * 3);
      if (Math.sin(a) > -0.2) bmp.art(X - 2, Y - 2, STAR, STARLIGHT);
      else if (bmp.get(X, Y) < 0) bmp.art(X - 1, Y - 1, FAR_STAR, STARLIGHT);
    }
  }

  /** One dark line round everything. The tyres are dark already and bring their own. */
  private outline(): void {
    const { bmp, body } = this;
    for (let y = 1; y < N - 1; y++) {
      for (let x = 1; x < N - 1; x++) {
        const i = y * N + x;
        if (body[i]) continue;
        if (body[i - 1] === FIGURE || body[i + 1] === FIGURE || body[i - N] === FIGURE || body[i + N] === FIGURE) bmp.px(x, y, INK);
      }
    }
  }
}

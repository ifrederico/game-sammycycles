import { mix } from '../art/Bitmap.ts';
import type { Ramp } from '../art/Palette.ts';
import { INK, type Skin, type Tone } from '../art/Figure.ts';
import { faceOn, globe, noggin, spotX, spotZ, tipped, type Mood, type Touch } from '../art/rideout/riders/Globe.ts';
import type { Pen } from '../art/rideout/riders/Pen.ts';
import type { SammyLook } from './SammyArt.ts';
import { SKIN } from './SammyHead.ts';

const FACE: Skin = { S: SKIN[3], s: SKIN[2], l: SKIN[4], b: 0xef8a76, m: 0x7a2b35 };
const FLESH: Tone = [SKIN[2], SKIN[3], SKIN[4]];
const three = (r: Ramp): Tone => [r[1], r[2], r[3]];
/** Cream needs a warmer shade than the ramp has, or half of his helmet looks dirty. */
const shell = (r: Ramp): Tone => [r[1], r[2], r[4]];

const RX = 11.3;
const RY = 11.6;

/** Where the locks grow, as an angle from the middle of the back of his head, how thick each is and how long. */
const LOCKS: readonly (readonly [lon: number, thick: number, long: number])[] = [[-1.25, 2.6, 8], [1.25, 2.6, 8], [-0.72, 3.1, 10], [0.72, 3.1, 10], [0, 3.6, 11]];

/** Sammy's head for the ride-out: the hair he was born with or bought, whatever he wears on it, and his face when he turns round. */
export class BackHead {
  private look: SammyLook | null = null;
  private hair: Tone = [0, 0, 0];
  private hat: Tone = [0, 0, 0];
  private mark: Tone = [0, 0, 0];
  private rim: Tone = [0, 0, 0];
  private line: Tone = [0, 0, 0];
  private touch: Touch = {};
  /** How far up his forehead goes. A helmet hides that, unless it has slid. */
  private brow = 0.62;
  /** Whether his face is on our side. */
  private seen = false;

  private dress(look: SammyLook): void {
    this.look = look;
    this.hair = three(look.hair);
    this.line = [this.hair[0], this.hair[0], this.hair[0]];
    this.hat = shell(look.helmet);
    this.mark = three(look.jacket);
    // Brows of the colour of his hair, dark enough to be read.
    this.touch = { brow: mix(look.hair[0], look.hair[1], 0.35) };
    this.rim = [look.helmet[0], look.helmet[1], look.helmet[1]];
  }

  /**
   * `swing`, `lift`: pixels his hair hangs to the right of where it would by itself, and higher. `roll`: radians his head is tipped over to the right, in a
   * somersault. `askew`: how far the helmet has slid round it.
   */
  draw(pen: Pen, look: SammyLook, x: number, y: number, turn: number, mood: Mood, swing: number, lift: number, roll = 0, askew = 0): void {
    if (look !== this.look) this.dress(look);
    x = Math.floor(x) + 0.5;
    y = Math.floor(y) + 0.5;
    // Any higher and it would be a roll round his neck instead of hair.
    lift = Math.min(lift, 2.6);
    this.brow = askew ? 0.34 : 0.62;
    if (Math.abs(roll) > 0.02) return this.somersault(pen, x, y, turn, roll, look);
    this.locks(pen, x, y, turn, swing, lift, false);
    this.seen = Math.cos(turn) < -0.15;
    noggin(pen, x, y, RX, RY, turn, this.skull, 0.58, look.helmetStyle === 'crown' || askew ? 1 : 0.6);
    faceOn(pen, x, y, RX, RY, turn, mood, FACE, look.helmetStyle === 'crown' ? 0 : 1, this.touch);
    this.locks(pen, x, y, turn, swing, lift, true);
    pen.lay();
    this.helmet(pen, x + askew * 2, y - Math.abs(askew) * 4, turn, look, askew);
  }

  /** Head over heels: helmet below, hair all over the place, and no face to be seen. */
  private somersault(pen: Pen, x: number, y: number, turn: number, roll: number, look: SammyLook): void {
    const c = Math.cos(roll);
    const s = Math.sin(roll);
    this.seen = false;
    globe(pen, x, y, RX, RY, turn, tipped(this.skull, turn, roll));
    pen.lay();
    for (const k of [-2, 2, -1, 1, 0]) {
      const from = k * 4;
      const to = k * 5.2;
      const long = 13 - Math.abs(k);
      pen.limb(x + from * c - 2 * s, y + from * s + 2 * c, x + to * c - long * s, y + to * s + long * c, 3, 1.3, this.hair, 0.5, -0.45);
      pen.lay(this.hair[0]);
    }
    this.helmet(pen, x + s * 1.5, y + (1 - c) * 1.5, turn, look, roll);
  }

  /** Face in front, hair everywhere else. */
  private readonly skull = (f: number, s: number, u: number): Tone => {
    if (this.seen && u < -0.24 && f > -0.02 - Math.abs(s) * 0.1) return FLESH;
    const edge = f - 0.22 - Math.abs(s) * 0.1;
    if (edge > 0 && u < this.brow) return FLESH;
    return edge > -0.1 && u < this.brow && this.seen ? this.line : this.hair;
  };

  private locks(pen: Pen, x: number, y: number, turn: number, swing: number, lift: number, near: boolean): void {
    for (const [lon, thick, long] of LOCKS) {
      // The back of the head is half a turn away from the face.
      const z = -spotZ(lon, turn);
      if (z > 0.3 !== near) continue;
      const side = -spotX(lon, turn);
      // What hangs behind his chin would look like a beard.
      if (!near && Math.abs(side) < 0.62) continue;
      const ax = x + side * RX * 0.76;
      const ay = y + 3;
      const out = side * 1.6;
      const ex = ax + out + swing * (1 + Math.abs(lon) * 0.15);
      const ey = ay + long - lift - Math.abs(swing) * 0.25;
      const mx = ax + out * 0.8 + swing * 0.35;
      const my = ay + (ey - ay) * 0.55;
      pen.limb(ax, ay, mx, my, thick, thick * 0.95, this.hair, 0.5, -0.45);
      pen.limb(mx, my, ex, ey, thick * 0.95, thick * 0.4, this.hair, 0.5, -0.45);
    }
  }

  private helmet(pen: Pen, x: number, y: number, turn: number, look: SammyLook, tip: number): void {
    const { hat, mark, rim, hair } = this;
    const style = look.helmetStyle;
    // Head over heels, whatever stands out from the shell cannot be seen.
    const over = Math.abs(tip) > 0.6;
    if (style === 'classic') {
      globe(pen, x, y - 1.5, 13, 13, turn, tipped((f, s, u) => {
        const edge = -0.02 + f * 0.2;
        if (u < edge) return null;
        if (Math.abs(s) < 0.23) return mark;
        return u < edge + 0.13 ? rim : hat;
      }, turn, tip), 0.5, 0.06);
      pen.shade(FLESH, 1);
      pen.lay(INK);
    } else if (style === 'skate') {
      // A deep bucket: down over the ears and the back of the neck.
      globe(pen, x, y - 1, 13.2, 13.2, turn, tipped((f, s, u) => {
        const edge = f > 0.3 ? 0.18 : -0.42 + Math.max(0, f) * 0.6;
        if (u < edge) return null;
        // One sticker at the back, one on each side, as big as a hand.
        if (u > 0.12 && u < 0.5 && ((f < -0.6 && Math.abs(s) < 0.2) || (Math.abs(f) < 0.22 && Math.abs(s) > 0.4))) return mark;
        return u < edge + 0.12 ? rim : hat;
      }, turn, tip));
      pen.shade(FLESH, 1);
      pen.lay(INK);
    } else if (style === 'racer') {
      const tail = Math.cos(turn);
      if (!over && tail < 0 && Math.abs(spotX(0, turn)) > 0.6) pen.ball(x - spotX(0, turn) * 11, y - 3, 6, 4, hat);
      globe(pen, x, y - 1.5, 13, 12.6, turn, tipped((f, s, u) => {
        const edge = 0.02 + f * 0.17;
        if (u < edge) return null;
        const a = Math.abs(s);
        // Three long vents from front to back.
        if (u > 0.3 && f * f < 0.72 && (a < 0.1 || (a > 0.36 && a < 0.54))) return [INK, INK, 0x39446e];
        return u < edge + 0.12 ? rim : hat;
      }, turn, tip));
      pen.shade(FLESH, 1);
      pen.lay(INK);
      if (tail > 0.2 && !over) {
        // The tail stands out towards us.
        const X = Math.round(x + Math.sin(-turn) * 8);
        pen.trunk(X - 4, y - 5, X + 4, y - 5, X + 2, y - 0.5, X - 2, y - 0.5, 1.6, 1.4, hat);
        pen.lay(rim[0]);
      }
    } else if (style === 'cap') {
      const front = Math.cos(turn) < -0.2;
      const side = spotX(0, turn);
      const brim = (): void => {
        if (over) return;
        const low = tip * 7;
        const drop = side * 4 * tip;
        pen.trunk(x + side * 8 - 8, y - 4 - low + drop, x + side * 8 + 8, y - 4 + low + drop, x + side * 13 + 7, y - 2.6 + low + drop, x + side * 13 - 7, y - 2.6 - low + drop, 1.4, 1.3, rim);
        pen.lay(INK);
      };
      if (!front && Math.abs(side) > 0.3) brim();
      globe(pen, x, y - 2, 12.6, 11.8, turn, tipped((f, s, u) => {
        if (u < 0.02) return null;
        // The gap over the strap, with hair in it.
        if (f < -0.5 && Math.abs(s) < 0.26 && u > 0.12 && u < 0.42) return hair;
        return u < 0.24 ? mark : hat;
      }, turn, tip));
      const bx = Math.round(x + Math.sin(tip) * 12);
      const by = Math.round(y - 2 - Math.cos(tip) * 12);
      pen.dot(bx - 1, by, rim[1]);
      pen.dot(bx, by, rim[1]);
      pen.lay(INK);
      if (front) brim();
    } else {
      // Bare hair, and a crown on top of it.
      globe(pen, x, y - 1, 12.6, 12.4, turn, tipped((f, s, u) => (f > 0.2 && u < 0.34 + s * 0.16 ? null : hair), turn, tip));
      // Combed from the crown down.
      if (Math.cos(turn) > 0.2 && !over) for (const k of [-8, -5, -1, 3, 7]) pen.crease(x + k * 0.8, y - 7, x + k * 1.2, y + 7 - Math.abs(k) * 0.4, hair[k < 0 ? 2 : 0]);
      pen.lay(-1);
      if (tip) {
        this.slipped(pen, x, y, tip);
        return;
      }
      const X = Math.round(x);
      const Y = Math.round(y) - 10;
      for (const k of [-8, -3, 2, 7]) {
        pen.flat([X + k - 2.5, Y - 4, X + k + 0.5, Y - 12, X + k + 3.5, Y - 4], hat[k < 0 ? 2 : k < 5 ? 1 : 0]);
        pen.dot(X + k, Y - 13, hat[2]);
      }
      pen.trunk(X - 8, Y - 4, X + 8, Y - 4, X + 8, Y + 1, X - 8, Y + 1, 2, 2, hat);
      for (let i = -9; i < 10; i++) pen.on(X + i, Y + 2, rim[0]);
      for (const k of [-6, 0, 6]) for (let i = 0; i < 6; i++) pen.on(X + k - 1 + (i % 3), Y - 3 + Math.floor(i / 3), 0xe2566a);
      pen.lay(INK);
    }
  }

  /** The crown on a tipped head. */
  private slipped(pen: Pen, x: number, y: number, tip: number): void {
    const { hat } = this;
    const c = Math.cos(tip);
    const s = Math.sin(tip);
    const X = (u: number, v: number): number => x + u * c + v * s;
    const Y = (u: number, v: number): number => y - v * c + u * s;
    for (const k of [-8, -3, 2, 7]) pen.flat([X(k - 2.5, 14), Y(k - 2.5, 14), X(k + 0.5, 23), Y(k + 0.5, 23), X(k + 3.5, 14), Y(k + 3.5, 14)], hat[k < 0 ? 2 : k < 5 ? 1 : 0]);
    pen.trunk(X(-8, 14), Y(-8, 14), X(8, 14), Y(8, 14), X(8, 9), Y(8, 9), X(-8, 9), Y(-8, 9), 2, 2, hat);
    for (const k of [-6, 0, 6]) for (let i = 0; i < 4; i++) pen.on(X(k, 12) + (i & 1), Y(k, 12) + (i >> 1), 0xe2566a);
    pen.lay(INK);
  }
}

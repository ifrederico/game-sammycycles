import { type Rows, type Tone } from '../../Figure.ts';
import type { Cast } from './Cast.ts';
import { puppet, type Puppet } from './Puppet.ts';
import { ears, faceOn, noggin, spotX, type Touch } from './Globe.ts';
import { ADULT, CITY_BIKE, DARK, GOLD, RX, RY, cloth, faceTone, headX, headY, skull, wear } from './Heads.ts';
import { combed, grows, lugs } from './Nape.ts';
import type { Pose, Rig } from './Rig.ts';
import { OTHER, grasps, feet, rears, slides, thrown, type Thrown } from './Thrown.ts';
import { WAIT } from './Wait.ts';

/** Chef: a hat as tall as his back, a moustache with a will of its own, and tomorrow's bread in the pannier. The bread comes first. */
const LINEN: Tone = [0xb4bcd4, 0xeceef6, 0xffffff];
const APRON = cloth(0x4a6fc0);
const CANVAS: Tone = [0x4c6a3a, 0x74994e, 0xa3c678];
const CHECK: Tone = [0x3a4468, 0x6a7598, 0x8f9aba];
const CRUST: Tone = [0xa8662c, 0xe0a04c, 0xf8cc84];
const SCARF: Tone = [0xb03a3a, 0xe05048, 0xff8a70];
const HAIR: Tone = [0x251a2c, 0x40293a, 0x64484a];
const EDGE: Tone = [HAIR[0], HAIR[0], HAIR[0]];
const FLESH = faceTone(GOLD);
/** How much shorter than the longest his strands are in the nape. */
const ENDS: readonly number[] = [0, 0.12, 0.02, 0.18, 0.05, 0, 0.1];
const CLOTHES = wear({ sleeve: LINEN, trousers: CHECK, shoe: LINEN, tab: 0x9aa6c4, sole: 0x6a4a3a }, GOLD);

// ------------------------------------------------------------------ the bread, the hat, the moustache

const loaf = (r: Rig, ax: number, ay: number, bx: number, by: number): void => {
  const n = Math.hypot(bx - ax, by - ay) || 1;
  const ux = (bx - ax) / n;
  const uy = (by - ay) / n;
  r.pen.limb(ax, ay, bx, by, 2.9, 2.6, CRUST);
  for (let i = 4; i < n - 1; i += 5) {
    const x = ax + ux * i;
    const y = ay + uy * i;
    r.pen.crease(x - uy * 1.8 - ux, y + ux * 1.8 - uy, x + uy * 1.8 + ux * 1.4, y - ux * 1.8 + uy * 1.4, 0xffe6b0);
  }
  r.pen.lay();
};

/** `x`, `y`: the middle of its brim. `a`: how far it has tipped over. `air`: how full it is. */
const hat = (r: Rig, x: number, y: number, a: number, air = 1): void => {
  const ux = Math.sin(a);
  const uy = -Math.cos(a);
  const at = (s: number, u: number): readonly [number, number] => [x - uy * s + ux * u, y + ux * s + uy * u];
  const h = 9 * (0.6 + 0.4 * air);
  // The puffs first, then the band over them: tall, straight, and full of air at the top.
  const lag = -a * 1.6;
  for (const [s, u, q] of [[-7.6, h + 3.4, 5.6], [7.6, h + 3.4, 5.6], [0, h + 5.4 * air, 7.2]] as const) {
    const [X, Y] = at(s + lag, u);
    r.pen.ball(X, Y, q, q, LINEN, 0.35, -0.6);
  }
  r.pen.trunk(...at(-7.6 + lag, h + 3), ...at(7.6 + lag, h + 3), ...at(7.4, h), ...at(-7.4, h), 3, 3, LINEN);
  for (const s of [-4, 3]) r.pen.crease(...at(s, h), ...at(s * 1.2 + lag, h + 6), LINEN[0]);
  r.pen.lay();
  r.pen.trunk(...at(-7.2, h - 2), ...at(7.2, h - 2), ...at(7.6, 1), ...at(-7.6, 1), 2, 2, LINEN);
  for (const s of [-6, -2, 2, 6]) r.pen.crease(...at(s, h), ...at(s, 1.5), LINEN[0]);
  r.pen.lay();
};
/** What the hat has done to his hair by the evening. */
const dent = (r: Rig, x: number, y: number): void => {
  for (const [a, b] of [[-6, 3], [-2, 4], [3, 5], [6, 3]] as const) {
    r.pen.limb(x + a, y - 9, x + a + 1.5, y - 10 - b, 2, 0.8, HAIR);
  }
  r.pen.lay(-1);
};

/** In `own`: the hat is in his hand. */
const BARE = 3;
/** In `own`: a loaf is in the air, or back in his hand. */
const TOSSED = 4;
const CAUGHT = 5;
/** The right hand keeps the bars, the left one goes there, from its shoulder. */
const hold = (p: Pose, x: number, y: number): void => {
  [p.right, p.left, p.lx, p.ly, p.lz] = [0, 1, x, y, -3];
};
/** As far as he can look round. */
const OVER = 1.88;
const TASH: Rows = ['h.......h', 'hhhh.hhhh', '.hh...hh.'];
const DROOP: Rows = ['..hh.hh..', '.hhhhhhh.', 'hh.....hh', 'h.......h'];
const PROUD: Rows = ['h.......h', 'h.......h', 'hhhh.hhhh', '.hh...hh.'];
const head = (r: Rig, p: Pose, bare = false): void => {
  const x = headX(r);
  const y = headY(r);
  const { pen } = r;
  const o = spotX(0, p.turn);
  // Over the shoulder one sees half of it, and its tip stands out.
  const half = Math.abs(o) > 0.7;
  const touch: Touch = { mute: !half, ...(half ? { tache: HAIR[0] } : {}), brow: HAIR[0], bushy: true };
  const behind = Math.cos(p.turn) > -0.6;
  if (behind) {
    r.nape(FLESH);
    scarf(r);
    lugs(pen, x, y, p.turn, FLESH);
    ears(pen, x, y, RX, p.turn, FLESH, false);
    // Short strands down to the scarf, and none of them as long as the next.
    noggin(pen, x, y, RX, RY, p.turn, (f, s, u) => {
      if (f > 0.24 && u < 0.5) return FLESH;
      if (f > 0.14 && u < 0.58 && u > -0.12) return EDGE;
      return !grows(f, u) || u < -0.86 + ENDS[Math.floor((s + 1) * 5.5) % ENDS.length]! ? FLESH : combed(f, s, u, HAIR);
    }, 0.8);
    ears(pen, x, y, RX, p.turn, FLESH, true);
    faceOn(pen, x, y, RX, RY, p.turn, p.mood, GOLD, 0, touch);
  } else skull(r, p, GOLD, HAIR, 0, -0.74, bare ? 0.56 : 0.5, touch, 0.8);
  if (Math.cos(p.turn) < -0.2 && half) {
    // Waxed: thick under the nose, and turned up at the end.
    const d = Math.sign(o);
    const e = Math.floor(x) + d * (RX - 6);
    const Y = Math.floor(y) + 7;
    for (const [i, j] of [[0, 0], [-1, 0], [-2, -1], [-2, -2], [1, 1], [2, 1], [3, 1], [1, 0], [2, 0], [3, 0], [4, 0], [3, -1], [4, -1]] as const) pen.on(e + i * d, Y + j, HAIR[0]);
  } else if (Math.cos(p.turn) < -0.4) {
    // Up when he is pleased, down when the bread is in danger.
    const rows = p.mood === 'oh' || p.mood === 'wince' ? DROOP : p.mood === 'joy' || p.mood === 'bliss' || p.mood === 'grin' ? PROUD : TASH;
    const m = Math.floor(x) + Math.round(o * RX * 0.86) + (Math.abs(o) < 0.2 ? 0 : Math.sign(o));
    const Y = Math.floor(y) + 9 - rows.length;
    const under = p.mood === 'grit' || p.mood === 'joy' || p.mood === 'grin';
    if (under || rows === DROOP) for (let i = -1; i < 2; i++) for (let j = 0; j < 2; j++) if (j === 0 || i === 0 || p.mood === 'grit') pen.on(m + i, Y + (rows === DROOP ? 2 : rows.length - 1) + j, under && j === 0 ? 0xf0dcc4 : 0x5a2c30);
    rows.forEach((row, j) => [...row].forEach((c, i) => c === 'h' && pen.on(m - 4 + i, Y + j, HAIR[0])));
  }
  pen.lay();
  if (behind) tied(r);
  if (bare) dent(r, x, y);
};

// ------------------------------------------------------------------ the body

const back = (r: Rig, p: Pose): void => {
  r.hips(CHECK);
  r.torso(LINEN, 0);
  r.pen.crease(r.backX(-0.9, 0.35), r.backY(-0.9, 0.35), r.backX(-0.2, 0.55), r.backY(-0.2, 0.55), LINEN[0]);
  r.pen.crease(r.backX(0.8, 0.5), r.backY(0.8, 0.5), r.backX(0.3, 0.7), r.backY(0.3, 0.7), LINEN[0]);
  r.pen.lay();
  // The apron is tied behind him, in a bow, and its ends fly.
  const x = r.backX(0, 0.92);
  const y = r.backY(0, 0.92);
  const [ax, ay, bx, by] = [r.backX(-2.1, 0.86), r.backY(-2.1, 0.86), r.backX(2.1, 0.86), r.backY(2.1, 0.86)];
  r.pen.limb(ax, ay, x, y, 1.2, 1.2, APRON);
  r.pen.limb(x, y, bx, by, 1.2, 1.2, APRON);
  r.pen.lay(LINEN[0]);
  for (const s of [-1, 1]) {
    const w = Math.sin(p.crank * 2 + s) * 2;
    r.pen.limb(x, y, x + s * (3.4 + w), y + 9 - w, 1.2, 1.6, APRON);
    r.pen.limb(x, y, x + s * 5, y + 1, 1.2, 2.2, APRON);
  }
  r.pen.lay();
  r.pen.ball(x, y, 2, 2, APRON);
  r.pen.lay(APRON[0]);
  scarf(r);
};
const scarf = (r: Rig): void => {
  const { neck } = r;
  r.pen.trunk(neck.X - 4.5, neck.Y - 4, neck.X + 4.5, neck.Y - 4, neck.X + 5, neck.Y - 2, neck.X - 5, neck.Y - 2, 1.8, 1.8, SCARF);
  r.pen.lay(LINEN[0]);
};
/** Tied behind, with two tips that hang over his jacket. */
const tied = (r: Rig): void => {
  const { X, Y } = r.neck;
  // Both to the side without the bread: in the middle of his back they were one thing too many.
  for (const [x, y, t] of [[-8.5, 3.5, 1], [-5.5, 6.5, 2]] as const) {
    r.pen.flat([X - 1.5, Y - 1.5, X + 0.5, Y + 0.5, X + x + 2, Y + y + 1.5, X + x, Y + y - 1.5], SCARF[t]);
    r.pen.lay();
  }
  r.pen.ball(X, Y - 0.5, 2.4, 2, SCARF);
  r.pen.lay();
};
/** Two rows of buttons, and the apron. */
const front = (r: Rig): void => {
  r.hips(CHECK);
  r.torso(LINEN, 0);
  for (const u of [-0.35, 0.35]) for (const w of [0.14, 0.38, 0.62]) for (let k = 0; k < 4; k++) r.pen.on(r.backX(u, w) + (k & 1), r.backY(u, w) + (k >> 1), CHECK[0]);
  r.pen.lay();
  const { hipL, hipR } = r;
  r.pen.trunk(hipL.X, hipL.Y - 4, hipR.X, hipR.Y - 4, hipR.X + 1, hipR.Y + 5, hipL.X - 1, hipL.Y + 5, 4.6, 3, APRON);
  r.pen.lay();
  scarf(r);
};
const arm = (r: Rig, left: boolean): void => r.arm(left, CLOTHES, LINEN[0]);
/** The elbow of somebody who beats egg whites for a living: always above the hand. */
const whisks = (r: Rig, left: boolean): void => {
  const s = left ? r.shL : r.shR;
  const e = left ? r.elL : r.elR;
  const h = left ? r.haL : r.haR;
  const dx = h.X - s.X;
  const dy = h.Y - s.Y;
  const k = ((e.X - s.X) * dx + (e.Y - s.Y) * dy) / (dx * dx + dy * dy || 1);
  const y = 2 * (s.Y + dy * k) - e.Y;
  if (y < e.Y) [e.X, e.Y] = [2 * (s.X + dx * k) - e.X, y];
};

/** Across his back, over one shoulder: a long bag for long bread. `loaves`: how many are still in it. */
const quiver = (r: Rig, loaves: number): void => {
  const [ax, ay, bx, by] = [r.backX(-0.75, 0.86), r.backY(-0.75, 0.86), r.backX(0.62, 0.06), r.backY(0.62, 0.06)];
  const n = Math.hypot(bx - ax, by - ay) || 1;
  const [ux, uy] = [(bx - ax) / n, (by - ay) / n];
  for (const [side, long] of ([[-2.4, 21], [2.4, 17]] as const).slice(0, loaves)) loaf(r, bx - uy * side - ux * 4, by + ux * side - uy * 4, bx - uy * side + ux * long, by + ux * side + uy * long);
  // From corner to corner this way round: the other way it was only a rim, with his white jacket in the middle of it.
  r.pen.trunk(ax + uy * 3.2, ay - ux * 3.2, bx + uy * 4, by - ux * 4, bx - uy * 4, by + ux * 4, ax - uy * 3.2, ay + ux * 3.2, 1.2, 1.2, CANVAS);
  r.pen.crease(bx - uy * 6, by + ux * 6, bx + uy * 6, by - ux * 6, 0x9c5f3c, 2);
  r.pen.lay();
};

// ------------------------------------------------------------------ hit

const HIT: readonly Thrown[] = [
  // Out they hop, bread and hat. He knows at once which of them matters.
  { hip: [4, 39], neck: [-8, 56], head: [-7, 71], hips: [6, -0.2], shoulders: [10, -0.4], armL: [-34, 84, 7], elbow: 3, knee: -3, legR: [37, 27, 8] },
  // Got it. The hat finds its own way home.
  { hip: [-3, 36], neck: [2, 53], head: [1, 68], hips: [6, 0.12], shoulders: [10.4, 0.1], armL: [-35, 57, 5], elbow: 6, knee: -5, legR: [18, 17, 7] },
];
const hit = (r: Rig, p: Pose, s: -1 | 1, n: number): void => {
  const left = s < 0;
  if (left) [p.shoeR, p.openL] = [n ? 'heel' : 'sole', n === 0];
  else [p.shoeL, p.openR] = [n ? 'heel' : 'sole', n === 0];
  p.turn = s * (n ? 0.5 : 1.8);
  p.mood = 'oh';
  r.bikeFront();
  arm(r, !left);
  r.bikeFrame();
  r.leg(left, CLOTHES);
  r.bikeBack();
  r.leg(!left, CLOTHES);
  back(r, p);
  quiver(r, 1);
  head(r, p, true);
  const at = (x: number, y: number): readonly [number, number] => [r.cx - s * x, r.cy - y];
  const h = left ? r.haL : r.haR;
  if (n === 0) {
    hat(r, ...at(15, 87), -s * 0.5, 1.2);
    loaf(r, ...at(-37, 88), ...at(-27, 106));
  } else {
    hat(r, headX(r) - s * 2, headY(r) - 7, -s * 0.34, 0.75);
    loaf(r, h.X - 9, h.Y + 5, h.X + 11, h.Y - 14);
  }
  arm(r, left);
};

// ------------------------------------------------------------------ the fall: the bread is saved

const FALL: readonly Puppet[] = [
  // The bicycle goes one way, the bread goes the other. So does he.
  { hip: [4, 45], neck: [13, 62], head: [17, 77], hips: [6, 0.2], shoulders: [9.6, 0], armL: [5, 92, 5], armR: [43, 78, -7], legL: [-7, 22, -5], legR: [2, 24, 7] },
  // A dive no goalkeeper would be ashamed of.
  { hip: [-8, 36], neck: [13, 42], head: [22, 55], hips: [4, 1], shoulders: [6.5, 1.1], armL: [46, 62, 3], armR: [47, 48, -4], legL: [-41, 43, 5], legR: [-38, 27, -5] },
  // Down on his belly, and not a crumb has touched the road.
  { hip: [-12, 8], neck: [10, 12], head: [18, 28], hips: [4, 0.8], shoulders: [6, 0.9], armL: [41, 47, 5], armR: [46, 34, -4], legL: [-33, 29, -11], legR: [-42, 8, -4] },
  // Both arms round it. The hat? What hat?
  { hip: [-4, 9], neck: [-7, 28], head: [-10, 42], hips: [6.4, 0], shoulders: [10, -0.1], armL: [2, 19, -9], armR: [-12, 24, 9], legL: [25, 3, 8], legR: [29, 7, 12] },
];
const CRADLE: Puppet = { hip: [-4, 8], neck: [-4, 28], head: [-8, 43], hips: [6.4, 0], shoulders: [10.4, 0], armL: [-8, 14, -9], armR: [13, 22, 7], legL: [25, 3, 7], legR: [29, 7, 11] };
/** Both legs to the same side: the far one, and the near one over it. */
const legs = (r: Rig, d: Puppet): void => {
  r.leg(false, CLOTHES);
  puppet(r, { ...d, legR: d.legL });
  r.leg(false, CLOTHES);
};

const fall = (r: Rig, p: Pose, n: number): void => {
  const at = (x: number, y: number): readonly [number, number] => [r.cx + x, r.cy - y];
  [p.shoeL, p.shoeR] = n === 0 ? ['heel', 'heel'] : ['sole', 'side'];
  [p.openL, p.openR] = [n === 0, n === 0];
  p.front = false;
  p.turn = n === 3 ? 2.75 : 2.6;
  p.mood = (['oh', 'grit', 'wince', 'joy'] as const)[n]!;
  puppet(r, FALL[n]!);
  r.bikeFront();
  r.bikeFrame();
  r.bikeBack();
  if (n < 3) {
    if (n === 0) hat(r, ...at(-17, 82), -0.6, 1.2);
    if (n === 1) hat(r, ...at(-22, 66), -1.1, 1.2);
    arm(r, true);
    r.leg(true, CLOTHES);
    r.leg(false, CLOTHES);
    // Of all the places where it could have come down.
    if (n === 2) hat(r, ...at(-34, 34), -0.28, 0.9);
    if (n === 0) {
      loaf(r, ...at(7, 96), ...at(12, 116));
      loaf(r, ...at(49, 84), ...at(65, 104));
    }
    back(r, p);
    head(r, p, true);
    if (n) {
      const [x, y] = [(r.haL.X + r.haR.X) / 2, (r.haL.Y + r.haR.Y) / 2];
      loaf(r, x - 9, y + 11, x + 9, y - 13);
      loaf(r, x - 3, y + 12, x + 14, y - 10);
      r.fist(true, CLOTHES);
    }
    arm(r, false);
    return;
  }
  front(r);
  legs(r, FALL[3]!);
  head(r, p, true);
  loaf(r, ...at(5, 14), ...at(11, 42));
  loaf(r, ...at(-1, 13), ...at(4, 40));
  arm(r, false);
  arm(r, true);
  hat(r, ...at(13, 58), -0.4, 1.2);
};

/** It has had such a fright. He rocks it, and it wears the hat. */
const sit = (r: Rig, p: Pose, n: number): void => {
  const k = n ? 1 : -1;
  p.shoeR = 'side';
  p.front = false;
  p.turn = 2.72;
  p.mood = 'bliss';
  const d: Puppet = { ...CRADLE, neck: [-5 - k, 28], head: [-9 - k * 2, 43], armL: [-8 - k * 2, 14, -9], armR: [13 - k * 2, 22, 7] };
  puppet(r, d);
  r.bikeFront();
  r.bikeFrame();
  r.bikeBack();
  front(r);
  legs(r, d);
  arm(r, false);
  head(r, p, true);
  // Held like a child: the head high in the crook of one arm.
  const [x, y] = [r.cx - 2 - k * 2, r.cy - 22];
  const up = 11 + k * 2;
  hat(r, x + 17, y - up - 1, 0.95 - k * 0.12, 0.8);
  loaf(r, x + 15, y - up - 1, x - 14, y + 6);
  loaf(r, x + 18, y - up + 5, x - 10, y + 11);
  r.fist(false, CLOTHES);
  arm(r, true);
};

export const chef: Cast = {
  wait: WAIT.chef,
  full: true,
  bike: { ...CITY_BIKE, h: 3.2, paint: DARK, rim: cloth(0xf4e5c3), grip: [18, 45, 34], seat: [28, 13], bars: DARK, tape: 0x9a6a45 },
  build: { ...ADULT, back: 20, hips: 6.4, hipR: 7.2, shoulders: 10, shoulderR: 6, waistR: 8.4, arm: 12.5, armR: [5, 4.5, 3.4], legR: [5.1, 4.1, 3], neck: 14.5 }, lean: 0.24,
  clothes: CLOTHES,
  pose: (p, pose, n) => {
    feet(p, pose);
    // Seen from behind he looks over his shoulder: a neck does not turn any further.
    if (pose !== 'fall' && pose !== 'sit' && Math.abs(p.turn) > OVER) p.turn = Math.sign(p.turn) * OVER;
    const way = pose.endsWith('L') ? -1 : 1;
    if (pose === 'hitL' || pose === 'hitR') n ? slides(p, way, 0.1, 0.08, 0.15, 1) : slides(p, way, 0.32, 0.24, 0.5, 5);
    if (pose === 'ride') {
      // Broad and heavy: the bicycle goes far, and he hardly moves above it.
      p.roll *= 1.12;
      p.hipX *= 1.12;
      p.hipTilt *= 1.25;
      p.shrug *= 0.8;
    }
    if (pose === 'wheel') rears(p, n);
    // Chin up: this, too, has risen well.
    if (pose === 'wheel' && n === 2) [p.mood, p.twist, p.shrug, p.headY] = ['cool', -0.45, -0.12, 2];
    // He has slid on, the bicycle has not.
    if (pose === 'sit' || (pose === 'fall' && n === 3)) [p.bx, p.yaw, p.roll] = [-12, -0.5, -1.2];
    if (pose === 'trick') {
      // A loaf goes up, turns over once and comes down into the same hand. The leg on the other side keeps the balance.
      rears(p, 1);
      hold(p, n ? -17 : -15, n ? 4 : 13);
      p.own = n ? CAUGHT : TOSSED;
      p.openL = n === 0;
      p.kickL = 0;
      [p.kickR, p.krx, p.kry, p.krz, p.shoeR] = [1, n ? 12 : 15, n ? -23 : -21, 3, 'side'];
      [p.turn, p.mood] = [-OVER, n ? 'grin' : 'cool'];
    } else if (pose === 'swingL' || pose === 'swingR') {
      // Round and round, out of the shoulder: high beside the hat, out over the bowl, down and round again.
      const s = pose === 'swingL' ? -1 : 1;
      const [x, y, z] = [[13, 17, -6], [24, 0, 0], [13, -13, -6]][n]!;
      if (s < 0) [p.lx, p.ly, p.lz] = [-x!, y!, z!];
      else [p.rx, p.ry, p.rz] = [x!, y!, z!];
      p.own = s;
      p.side = s * [-0.24, 0.36, 0.14][n]!;
      p.shrug = s * [-0.34, -0.2, 0.1][n]!;
      p.hipY = [1, 4, 0][n]!;
      if (n === 2) [p.turn, p.mood] = [s * OVER, 'grin'];
    } else if (pose === 'cheer') {
      // Hat off to all of you.
      hold(p, n ? -18 : -13, n ? 24 : 17);
      p.turn = -OVER;
      p.mood = 'joy';
      p.own = BARE;
    } else if (pose === 'eat') {
      // Not his own work, so there is a verdict to be found first.
      p.ly -= 3;
      p.lx -= 2;
      if (n) p.mood = 'cool';
    }
  },
  body: (r, p) => {
    if (Math.abs(p.own) === 1) whisks(r, p.own < 0);
    back(r, p);
    quiver(r, p.own === TOSSED || p.own === CAUGHT ? 1 : 2);
  },
  head: (r, p) => {
    head(r, p, p.own === BARE);
    if (p.own === BARE) {
      hat(r, r.haL.X - 1, r.haL.Y - 5, -0.3, 1.1);
      r.fist(true, CLOTHES);
    } else hat(r, headX(r), headY(r) - 6, -p.side * 0.35 - p.roll * 0.35, 1 + 0.12 * Math.cos(p.crank * 2 + 1));
  },
  extra: (r, p) => {
    if (p.own !== TOSSED && p.own !== CAUGHT) return;
    const { X, Y } = r.haL;
    if (p.own === TOSSED) loaf(r, X - 13, Y - 16, X + 9, Y - 23);
    else loaf(r, X - 12, Y - 1, X + 11, Y - 7);
    if (p.own === CAUGHT) r.fist(true, CLOTHES);
    r.pen.lay();
  },
  pins: (r, p, pose, n) => {
    grasps(r, p, pose, n);
    if (pose === 'hitL' || pose === 'hitR') thrown(r, pose === 'hitL' ? -1 : 1, HIT[n]!);
  },
  holds: (pose, n) => (pose === 'hitR' ? OTHER[n]! : pose === 'cheer' ? { behind: true } : null),
  scene: (r, p, pose, n) => {
    if (pose === 'hitL' || pose === 'hitR') hit(r, p, pose === 'hitL' ? -1 : 1, n);
    else if (pose === 'fall') fall(r, p, n);
    else if (pose === 'sit') sit(r, p, n);
    else return false;
    return true;
  },
};

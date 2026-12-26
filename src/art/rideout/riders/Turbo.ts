import { INK, PAPER, skinTone, type Rows, type Skin, type Tone } from '../../Figure.ts';
import type { Cast } from './Cast.ts';
import { puppet, type Puppet } from './Puppet.ts';
import { ears, faceOn, noggin, type Mood } from './Globe.ts';
import { ADULT, CITY_BIKE, DARK, DUSK, RX, RY, WHITE, cloth, faceTone, headX, headY, wear } from './Heads.ts';
import { MUSTARD } from './Load.ts';
import type { Pose, Rig } from './Rig.ts';
import { OTHER, feet, grasps, rears, slides, thrown, type Thrown } from './Thrown.ts';
import { WAIT } from './Wait.ts';

/** The messenger everybody wants to catch: the best rider in town, a dancer on two wheels, and somebody one would like to be. */
const VIOLET = cloth(0x7a4fc0);
const NEON: Tone = [0x7fa82c, 0xc6f04a, 0xf2ffb0];
const LOCKS: Tone = [0x1f1828, 0x3a2838, 0x6a4a50];
const TURBO: Skin = DUSK;
const FLESH = faceTone(TURBO);

// ------------------------------------------------------------------ the head

/** Three quarters, looking to the right: hair, headband, ear, face, and the shade along the jaw. */
const PROFILE: Rows = [
  '......hhhhhhhhh.......',
  '....hhhhhhhhhhhhh.....',
  '...hhhhhhhhhhhhhhh....',
  '..hhhhhhhhhhhhhhhhh...',
  '.hhhhhhhhhhhhhhhhhhh..',
  '.vvvvvvvvvvvvvvvvvvvv.',
  '.vvvvvvvvvvvvvvvvvvvv.',
  '.vvvvvvvvvvvvvvvvvvvv.',
  '.hhhhhhSSSSSSSSSSSSSS.',
  '.hhhhhSSSSSSSSSSSSSSS.',
  '.hhhhhSSSSSSSSSSSSSS..',
  '.hhhaaSSSSSSSSSSSSSS..',
  '..hhaaSSSSSSSSSSSSSS..',
  '..hhaaSSSSSSSSSSSSSSS.',
  '..hh.gSSSSSSSSSSSSSSS.',
  '...h.jSSSSSSSSSSSSSS..',
  '.....jSSSSSSSSSSSSSS..',
  '.....jjSSSSSSSSSSSS...',
  '......jjSSSSSSSSSSS...',
  '.......jjjSSSSSSSS....',
  '.........jjSSSSS......',
];

export type Air = 'cool' | 'dare' | 'fury' | 'grit' | 'laugh' | 'oh' | 'taste';
type Bit = readonly [x: number, y: number, rows: Rows];
const NEAR = 12;
const FAR = 17;
/** Lids and brows do the acting. Upper left corners on the drawing above. */
const AIRS: Readonly<Record<Air, readonly Bit[]>> = {
  cool: [[11, 9, ['.bbb', 'b...']], [17, 9, ['bbb']], [NEAR - 1, 11, ['eeee', '.we.', '.ee.']], [FAR, 11, ['eee', 'we.', 'ee.']], [14, 17, ['mmmm', '...m'].reverse()]],
  dare: [[10, 8, ['.bbb', 'b...']], [17, 10, ['bbb']], [NEAR - 1, 11, ['eeee', '.we.', '.ee.']], [FAR, 11, ['eee', 'we.', 'ee.']], [13, 16, ['....m', 'mmmm.']]],
  fury: [[10, 8, ['bb...', '.bbb.', '...bb']], [16, 9, ['..bb', 'bbb.']], [NEAR - 1, 11, ['eeee', '.ee.', '.ee.']], [FAR, 11, ['eee', 'ee.', 'ee.']], [13, 16, ['.mmmm', 'm....']]],
  grit: [[10, 9, ['bb..', '.bbb']], [17, 9, ['.bb', 'bb.']], [NEAR - 1, 11, ['eeee', '.we.', '.ee.']], [FAR, 11, ['eee', 'we.', 'ee.']], [13, 16, ['mmmmm', 'mwwwm', '.mmm.']]],
  laugh: [[11, 8, ['.bb.', 'b..b']], [17, 8, ['.bb', 'b..']], [NEAR - 1, 11, ['.ee.', 'e..e']], [FAR, 11, ['.ee', 'e..']], [12, 15, ['mmmmmm', 'mwwwwm', '.mmmm.']]],
  oh: [[11, 8, ['.bb.', 'b..b']], [17, 8, ['.bb', 'b..']], [NEAR, 10, ['ee', 'we', 'ee', 'ee']], [FAR, 10, ['ee', 'we', 'ee', 'ee']], [14, 16, ['mm', 'mm']]],
  taste: [[11, 9, ['.bbb', 'b...']], [17, 9, ['bbb']], [NEAR - 1, 12, ['e..e', '.ee.']], [FAR, 12, ['e.e', '.e.']], [14, 16, ['...m', 'mmm.']]],
};

/** What the locks are doing: where the wind takes their tips, how wide they spread, and a number that makes no two drawings alike. */
export interface Wind { readonly x: number; readonly y: number; readonly wide?: number; readonly beat?: number }

/** One lock: thick, twisted, a golden bead near its tip. It leaves the head sideways and then goes where the wind takes it. */
const lock = (r: Rig, ax: number, ay: number, out: number, w: Wind, k: number): void => {
  const beat = Math.sin((w.beat ?? 0) + k * 1.7);
  const L = 17.5 + (k % 2) * 2.5;
  let dx = w.x + out * (0.28 + (w.wide ?? 0)) + beat * 0.12;
  let dy = -1 + w.y + beat * 0.08 * Math.hypot(w.x, w.y);
  const n = Math.hypot(dx, dy) || 1;
  // Each a little apart from the next, like fingers.
  const fan = ((k * 3) % 7 - 3) * 0.1 * Math.min(1.4, Math.hypot(w.x, w.y)) * (w.x < 0 ? -1 : 1);
  [dx, dy] = [(dx * Math.cos(fan) - dy * Math.sin(fan)) / n, (dy * Math.cos(fan) + dx * Math.sin(fan)) / n];
  // Down out of the root, then round into the wind.
  const bx = ax + out * 4 + dx * L * 0.35;
  const by = ay + 1 - dy * L * 0.3 + (w.y > 0.8 ? -2 : 2);
  const ex = ax + dx * L;
  const ey = ay - dy * L;
  let px = ax;
  let py = ay;
  const N = 6;
  for (let i = 1; i <= N; i++) {
    const u = i / N;
    const v = 1 - u;
    const x = v * v * ax + 2 * u * v * bx + u * u * ex;
    const y = v * v * ay + 2 * u * v * by + u * u * ey;
    r.pen.limb(px, py, x, y, 2.2 - u * 0.5, 2.1 - u * 0.5, LOCKS);
    px = x;
    py = y;
  }
  for (let i = 1; i < N; i += 2) {
    const u = i / N;
    const v = 1 - u;
    const x = v * v * ax + 2 * u * v * bx + u * u * ex;
    const y = v * v * ay + 2 * u * v * by + u * u * ey;
    r.pen.on(x - 0.7, y - 0.7, LOCKS[2]);
    r.pen.on(x + 0.6, y + 0.9, LOCKS[0]);
  }
  r.pen.lay(LOCKS[0]);
  r.pen.ball(ex - dx * 2, ey + dy * 2, 1.7, 1.7, MUSTARD);
  r.pen.lay(-1);
};

/** Long and slim, with the shade of the chin on it. */
const neck = (r: Rig, x: number, y: number): void => {
  const low = r.neck.Y - (r.hip.Y > r.neck.Y + 4 ? 2 : 0);
  r.pen.limb(r.neck.X, low, x, y + 5, 3.8, 3.6, FLESH, 0.7, -0.25);
  for (let j = 0; j < 11; j++) for (let i = -5; i < 6; i++) if (j < 9 - Math.abs(i) * 0.4) r.pen.on(x + i, y + 2 + j, FLESH[0]);
  r.pen.lay();
};

/** Over a shoulder: `s` is the side of the picture he looks to. */
export const faceHead = (r: Rig, s: -1 | 1, air: Air, wind: Wind): void => {
  const x = Math.floor(r.skull.X);
  const y = Math.floor(r.skull.Y);
  const { pen } = r;
  const at = (i: number): number => (s > 0 ? x - 11 + i : x + 10 - i);
  // Most of them hang behind the face, and are seen on both sides of it.
  const past = wind.x * s > 0.5;
  [-8, 8, -5, 5, -9.5].forEach((o, k) => (o > 0 || !past) && lock(r, x + o * s, y + 1, Math.sign(o) * s, wind, k));
  // Blown past the face, they are seen beyond it.
  if (past) [9, 10, 7].forEach((o, k) => lock(r, x + o * s, y - 4 + k * 4, s, { ...wind, y: wind.y + 0.5 - k * 0.6 }, k * 2 + 1));
  neck(r, x, y);
  const top = y - 12;
  PROFILE.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const c = row[i]!;
      if (c === '.') continue;
      const X = at(i);
      const u = (X - x) / 11;
      const v = (j - 10) / 11;
      const lit = -0.55 * u - 0.62 * v + 0.3;
      const t = c === 'v' ? VIOLET : c === 'h' ? LOCKS : FLESH;
      pen.dot(X, top + j, c === 'j' ? FLESH[0] : c === 'g' ? 0xffd23f : lit > (t === LOCKS ? 0.9 : 0.62) ? t[2] : lit < -0.32 ? t[0] : t[1]);
    }
  });
  const key: Record<string, number> = { b: LOCKS[0], e: INK, w: PAPER, m: TURBO.m };
  for (const [X, Y, rows] of AIRS[air]) rows.forEach((row, j) => [...row].forEach((c, i) => c !== '.' && pen.on(at(X + i), top + Y + j, key[c]!)));
  // The nose is a touch of shade, the ear a fold.
  pen.on(at(15), top + 13, TURBO.s);
  pen.on(at(16), top + 14, TURBO.s);
  pen.on(at(15), top + 14, TURBO.s);
  pen.on(at(15), top + 12, TURBO.l);
  pen.on(at(15), top + 11, TURBO.l);
  pen.on(at(4), top + 12, TURBO.s);
  crown(r, x, top);
  pen.lay();
  // Two of them have come over the shoulder, but never across the face.
  if (past) return;
  lock(r, at(2), y + 1, -s, wind, 5);
  lock(r, at(4), y - 1, -s * 0.3, wind, 6);
};

/** The same locks where they are pulled back under the band: rows that run together at the crown, each with its twists. */
const crown = (r: Rig, x: number, top: number): void => {
  for (let i = -3; i < 4; i++) {
    for (let j = 0; j < 5; j++) {
      const X = x + i * (1.5 + j * 0.42) + 0.5;
      r.pen.on(X, top + j, LOCKS[0]);
      if ((j + i + 6) % 2) r.pen.on(X + 1, top + j, i < 2 ? LOCKS[2] : LOCKS[1]);
    }
  }
};

/** From behind. `s`: how much of the cheek can be seen, and on which side of the picture. */
export const backHead = (r: Rig, s: number, wind: Wind): void => {
  const x = Math.floor(r.skull.X);
  const y = Math.floor(r.skull.Y);
  const { pen } = r;
  neck(r, x, y);
  for (const q of [-1, 1]) {
    const u = q * 10.6 + s * 1.2;
    pen.ball(x + u, y + 1.5, 2.2, 3, FLESH);
  }
  pen.lay();
  if (s) {
    // The line of a cheek and a jaw, no more.
    const q = Math.sign(s);
    pen.trunk(x - 2 + q * 5, y - 2, x + 2 + q * 5, y - 2, x + q * 5.5 + 1, y + 6, x + q * 5.5 - 2, y + 6, 4.5, 3, FLESH);
    pen.lay();
  }
  for (let j = 0; j < 17; j++) {
    const v = (j - 10) / 11;
    const half = j < 5 ? [4, 6, 8, 9, 10][j]! : 10 - Math.max(0, j - 12) * 1.2;
    for (let i = -Math.floor(half); i < half; i++) {
      const lit = -0.55 * (i / 11) - 0.62 * v + 0.3;
      const t = j > 4 && j < 8 ? VIOLET : LOCKS;
      pen.dot(x + i, y - 12 + j, lit > (t === LOCKS ? 0.9 : 0.62) ? t[2] : lit < -0.32 ? t[0] : t[1]);
    }
  }
  crown(r, x, y - 12);
  pen.lay();
  [-9, 9, -6, 6, -3, 3, 0].forEach((o, k) => lock(r, x + o - s * 2, y - 2, (o / 9), wind, k));
};

/** Over his shoulder: we see an ear, one eye, the tip of his nose, and behind them all his locs. `s`: the side of the picture he looks to. */
const lookHead = (r: Rig, s: -1 | 1, mood: Mood, wind: Wind): void => {
  const x = headX(r);
  const y = headY(r);
  const { pen } = r;
  neck(r, Math.floor(x), Math.floor(y));
  const turn = s * 1.88;
  noggin(pen, x, y, RX - 0.4, RY, turn, (f, _s, u) => (u > 0.28 && u < 0.56 ? VIOLET : f > 0.16 && u <= 0.28 ? FLESH : LOCKS), 0.62);
  ears(pen, x, y, RX - 0.4, turn, FLESH, true, 0xffd23f);
  faceOn(pen, x, y, RX - 0.4, RY, turn, mood, TURBO, 0, { brow: LOCKS[0] });
  crown(r, Math.floor(x) - s * 2, Math.floor(y - RY));
  pen.lay();
  [-9.5, -8, -6, -4, -2.5].forEach((o, k) => lock(r, x + o * s, y - 1 - (k > 2 ? 1 : 0), -s * (0.9 - k * 0.2), wind, k));
};

// ------------------------------------------------------------------ the body

const CLOTHES = wear({ sleeve: VIOLET, fore: skinTone(TURBO), trousers: DARK, shin: skinTone(TURBO), shoe: WHITE, tab: 0xff4f7a, sock: NEON }, TURBO);

const back = (r: Rig): void => {
  r.hips(DARK);
  r.torso(VIOLET, 0);
  r.pen.lay();
  // A roll of a bag, slung across the whole back.
  const { hipL, shR } = r;
  r.pen.limb(hipL.X - 4, hipL.Y - 5, shR.X + 3, shR.Y - 1, 6.6, 6.2, NEON, 0.45, -0.4);
  r.pen.lay();
  const X = (hipL.X + shR.X) / 2;
  const Y = (hipL.Y + shR.Y) / 2 - 2;
  r.pen.limb(X - 7, Y - 3, X + 1, Y + 7, 1.1, 1.1, DARK);
  r.pen.limb(X - 1, Y - 8, X + 7, Y + 2, 1.1, 1.1, DARK);
  r.pen.lay(-1);
};
/** A band of light round the end of each sleeve: a messenger wants to be seen. */
const arm = (r: Rig, left: boolean): void => {
  r.arm(left, CLOTHES, VIOLET[0], false);
  r.fist(left, CLOTHES);
};

/** The same from the front: the strap across the chest, the bag behind the hip. */
const chest = (r: Rig): void => {
  const { hipL, shR, neck, hip } = r;
  r.pen.limb(hipL.X - 6, hipL.Y - 6, hipL.X + 6, hipL.Y - 10, 5.4, 5, NEON, 0.45, -0.4);
  r.pen.lay();
  r.hips(DARK, false);
  r.torso(VIOLET, 0);
  r.pen.crease(neck.X, neck.Y + 2, hip.X, hip.Y - 2, VIOLET[0]);
  r.pen.lay();
  r.pen.limb(shR.X - 1, shR.Y - 2, hipL.X - 1, hipL.Y - 4, 1.6, 1.6, NEON);
  r.pen.lay(VIOLET[0]);
};

// ------------------------------------------------------------------ hit, nearly saved, furious

const HIT: readonly Thrown[] = [
  // Off balance? A step in a dance: one arm and one leg, as long as they get.
  { hip: [5, 41], neck: [-10, 56], head: [-15, 70], hips: [5, -0.3], shoulders: [9.4, -0.35], armL: [-43, 66, 4], elbow: 3, knee: -3, legR: [41, 36, 5] },
  // And low over the bars again, before anybody has seen it.
  { hip: [-5, 37], neck: [1, 50], head: [3, 63], hips: [5, 0.2], shoulders: [9.8, 0.2], armL: [-28, 36, 7], elbow: 7, knee: -6, legR: [24, 19, 8] },
];
const hit = (r: Rig, p: Pose, s: -1 | 1, n: number): void => {
  const left = s < 0;
  if (left) [p.shoeR, p.openL] = [n ? 'heel' : 'sole', true];
  else [p.shoeL, p.openR] = [n ? 'heel' : 'sole', true];
  r.bikeFront();
  arm(r, !left);
  r.bikeFrame();
  r.leg(left, CLOTHES);
  r.bikeBack();
  r.leg(!left, CLOTHES);
  back(r);
  if (n) arm(r, left);
  // The locs still go where he was, and then past him.
  backHead(r, n ? 0 : s, n ? { x: s * 1.1, y: 0.3, wide: 0.1 } : { x: -s * 1.7, y: 1.3, beat: 2 });
  if (!n) arm(r, left);
};

const FALL: readonly Puppet[] = [
  // The bicycle goes. Up and off it, one hand still on the bars.
  { hip: [8, 45], neck: [15, 64], head: [16, 80], hips: [4.6, 0.3], shoulders: [9, -0.3], armL: [-14, 44, -4], armR: [42, 58, 4], legL: [-4, 20, -4], legR: [37, 40, 4] },
  // A whole turn on the tip of one foot. Saved!
  { hip: [9, 38], neck: [9, 60], head: [9, 74], hips: [4.4, 0.1], shoulders: [9, -0.15], armL: [-18, 60, 3], armR: [17, 95, -8], legL: [6, 4, -1], legR: [11, 17, 15] },
  // Almost.
  { hip: [8, 19], neck: [2, 36], head: [-2, 49], hips: [5, -0.1], shoulders: [9.4, -0.5], armL: [-17, 3, -2], armR: [33, 56, 3], legL: [-8, 5, 9], legR: [27, 4, 9] },
  { hip: [7, 16], neck: [3, 33], head: [1, 46], hips: [5, 0], shoulders: [9.6, 0.05], armL: [-16, 3, -4], armR: [24, 24, 5], legL: [-9, 5, 9], legR: [25, 4, 9] },
];
/** One knee on the road, an arm on the other one. */
const KNEEL: Puppet = { hip: [7, 17], neck: [5, 37], head: [4, 51], hips: [5, 0], shoulders: [9.4, 0.05], armL: [-13, 4, -4], armR: [23, 25, 5], legL: [-9, 5, 9], legR: [25, 4, 9] };

const down = (r: Rig, p: Pose, d: Puppet, n: number): void => {
  [p.shoeL, p.shoeR] = n === 0 ? ['heel', 'side'] : n === 1 ? ['toe', 'heel'] : ['side', 'toe'];
  p.openL = n > 0;
  p.openR = n < 3;
  puppet(r, d);
  r.bikeFront();
  r.bikeFrame();
  r.bikeBack();
  if (n === 0) {
    arm(r, true);
    r.leg(true, CLOTHES);
    r.leg(false, CLOTHES);
    back(r);
    arm(r, false);
    faceHead(r, -1, 'grit', { x: 2.2, y: 2 });
    return;
  }
  if (n > 1) arm(r, true);
  // In the spin the free foot is behind the knee of the other leg.
  if (n === 1) r.leg(false, CLOTHES);
  chest(r);
  r.leg(true, CLOTHES);
  if (n > 1) r.leg(false, CLOTHES);
  if (n === 1) arm(r, true);
  arm(r, false);
  if (n === 1) faceHead(r, -1, 'dare', { x: 3, y: 0.9, wide: 0.3 });
  else if (n === 2) faceHead(r, -1, 'grit', { x: 0.6, y: 2.3 });
  else faceHead(r, -1, n === 3 ? 'fury' : n === 4 ? 'dare' : 'taste', { x: n === 3 ? 1.5 : 0, y: n === 3 ? 0.7 : 0, beat: n });
};

export const turbo: Cast = {
  wait: WAIT.turbo,
  bike: { ...CITY_BIKE, r: 15.6, h: 2.2, base: 48, paint: cloth(0xff4f7a), rim: NEON, wheels: 'disc', seat: [32, 14], bb: [16.4, 21], head: [35, 40], crown: [29, 42], grip: [12, 38, 44], drop: true, tape: 0xc6f04a, bars: DARK },
  build: { ...ADULT, back: 22, hips: 4.4, hipR: 5, shoulders: 9.6, shoulderR: 4.6, waistR: 4, arm: 14.5, armR: [4, 3.4, 2.8], leg: 18, legR: [4.8, 4, 2.8], neck: 15 }, lean: 0.86,
  clothes: CLOTHES,
  pose: (p, pose, n) => {
    const s = pose.endsWith('L') ? -1 : 1;
    feet(p, pose);
    if (pose === 'hitL' || pose === 'hitR') n ? slides(p, s, 0.12, 0.1, 0.15, 1) : slides(p, s, 0.4, 0.28, 0.5, 6);
    else if (pose === 'swingL' || pose === 'swingR') {
      // Winds up like a dancer, strikes out as long as a leg and an arm can get, and comes round with a whole back behind it.
      const [x, y, z] = [[10, 21, -4], [27, 9, 0], [7, -15, -7]][n]!;
      if (s < 0) [p.lx, p.ly, p.lz] = [-x!, y!, z!];
      else [p.rx, p.ry, p.rz] = [x!, y!, z!];
      p.lean = [0.3, 0.5, 0.9][n]!;
      p.side = s * [-0.36, 0.5, 0.28][n]!;
      p.hipX = s * [-3, 1, 2][n]!;
      p.hipY = [2, 5, 1][n]!;
      p.roll = s * [0.14, -0.2, -0.06][n]!;
      p.yaw = s * [0.1, -0.14, 0][n]!;
      if (n === 0) p.mood = 'cool';
      if (n === 1) {
        // The leg on the other side keeps the balance.
        if (s < 0) [p.kickR, p.krx, p.kry, p.krz, p.shoeR] = [1, 25, -14, 2, 'side'];
        else [p.kickL, p.klx, p.kly, p.klz, p.shoeL] = [1, -25, -14, 2, 'side'];
      }
    } else if (pose === 'ride' || pose === 'coast') {
      // Low and long, and nothing in a hurry.
      p.lean = 1.12;
      p.hipY += 1.5;
      p.roll *= 1.2;
      p.hipX *= 1.15;
      p.headY -= 1;
    } else if (pose === 'cheer') {
      // Up on the pedals, taller than everybody.
      p.hipY = 7 + n * 2;
      p.lean = 0;
      p.side = 0.12;
      [p.rx, p.ry] = n ? [13, 27] : [9, 28];
      p.openR = true;
    } else if (pose === 'sit' || (pose === 'fall' && n > 0)) {
      // The bicycle comes to rest along the road, not across it.
      const k = pose === 'sit' ? 2 : n - 1;
      p.yaw = [-0.8, -0.62, -0.5][k]!;
      p.roll = [-0.85, -1.12, -1.2][k]!;
      p.bx = [-10, -13, -14][k]!;
    } else if (pose === 'wheel') {
      rears(p, n);
      p.hipY += 2;
      // Of course there is time to look round and see who is coming.
      if (n) [p.turn, p.mood] = [-1.88, n === 1 ? 'cool' : 'calm'];
    } else if (pose === 'trick') {
      // Look, no hands. Arms like wings, up on one side and down on the other.
      rears(p, 1);
      const w = n ? 1 : -1;
      p.hipY += 3;
      [p.kickL, p.kickR, p.left, p.right] = [0, 0, 1, 1];
      [p.lx, p.ly, p.lz] = [-24, 2 + w * 6, 0];
      [p.rx, p.ry, p.rz] = [24, 2 - w * 6, 0];
      p.openL = p.openR = true;
      p.side = w * 0.12;
      p.roll = -w * 0.08;
    } else if (pose === 'eat') {
      // Chewing, and not for a moment out of the race.
      p.ly -= 2;
      p.lx -= 2;
      if (n) p.mood = 'cool';
    }
  },
  body: back,
  pins: (r, p, pose, n) => {
    if (pose !== 'wheel') grasps(r, p, pose, n);
    if (pose === 'hitL' || pose === 'hitR') thrown(r, pose === 'hitL' ? -1 : 1, HIT[n]!);
  },
  holds: (pose, n) => (pose === 'hitR' ? OTHER[n]! : null),
  head: (r, p) => {
    // They swing with every stroke of the pedals, a little late.
    const wind: Wind = { x: -p.side * 1.6 - Math.cos(p.crank - 1) * 0.3 * (p.pitch > 0.2 ? 0 : 1), y: 0.12, wide: -0.1, beat: p.crank };
    if (Math.cos(p.turn) > -0.1) backHead(r, Math.abs(p.turn) > 0.4 ? Math.sign(p.turn) : 0, wind);
    else {
      // Never across the face.
      const to = Math.sin(p.turn) > 0 ? 1 : -1;
      lookHead(r, to, p.mood, { ...wind, x: -to * Math.abs(wind.x) });
    }
  },
  scene: (r, p, pose, n) => {
    if (pose === 'hitL' || pose === 'hitR') hit(r, p, pose === 'hitL' ? -1 : 1, n);
    else if (pose === 'fall') down(r, p, FALL[n]!, n);
    else if (pose === 'sit') down(r, p, n ? { ...KNEEL, head: [2, 48], neck: [4.5, 36] } : KNEEL, 4 + n);
    else return false;
    return true;
  },
};

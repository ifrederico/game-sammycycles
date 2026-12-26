import { PAPER, skinTone, type Rows, type Tone } from '../../Figure.ts';
import type { Cast } from './Cast.ts';
import { faceOn, globe, noggin, spotX, spotZ } from './Globe.ts';
import { COCOA, DARK, DUSK, PEACH, TAN, WHITE, braid, cloth, curls, faceTone, headX, headY, skull, wear } from './Heads.ts';
import { BIKE, FL, FR, L, R, dust, knee, note, posing, staging, up, type Draw, type Moves } from './KidsMoves.ts';
import { SOLE, type Bike, type Build, type Pose, type Rig } from './Rig.ts';
import { grasps } from './Thrown.ts';
import { WAIT } from './Wait.ts';

/**
 * The kids whose ride-out it is: big wheels with coloured mags, hardly ever both of them on the road. Each rides the back wheel in a way of his or her
 * own, and none of them seems to find it difficult.
 */
const c = cloth;

const bike = (paint: number, mags: number): Bike => ({
  r: 17.4, h: 3.8, base: 50, seat: [28, 14], bb: [17, 22], head: [36, 40], crown: [33, 42], grip: [16.5, 44, 38], crank: 6.2, tread: 8.4,
  paint: c(paint), bars: DARK, tape: mags, wheels: 'mag', rim: c(mags),
});
const build: Build = {
  hips: 4.2, hipR: 5.2, back: 17.5, shoulders: 7.6, shoulderR: 4.6, waistR: 4.8, arm: 12, armR: [4.3, 3.9, 2.9], leg: 15, legR: [4.9, 4.2, 3.3], neck: 15,
};
/**
 * Bicycles that lie there, each in a way of its own, so that four of them beside each other never look like one stamp: on its left side; on its right one; with
 * its front wheel in the air, still going round; and standing on its head.
 */
const DOWN = { roll: -1.02, yaw: -0.68 } as const;
const RIGHT = { roll: 1.02, yaw: 0.74 } as const;
const SPINS = { roll: -1.02, yaw: -0.62, steer: -1.15 } as const;
const HEAD = { roll: Math.PI - 0.1, yaw: -0.62, by: 45 } as const;
/** Shoulders, a hem and two folds: what every one of them has under whatever comes on top. */
const top = (r: Rig, t: Tone, hem: Tone, down = 1): void => {
  r.torso(t, down);
  for (let k = 0; k < 2; k++) r.pen.crease(r.backX(-1.7, 1.0) , r.backY(-1.7, 1.0) + 2 + k + down, r.backX(1.7, 1.0), r.backY(1.7, 1.0) + 2 + k + down, hem[k]!);
};

// ------------------------------------------------------------------ one: a hood, and headphones over it

const ORANGE = c(0xff8a3c);
/** On his sleeves the light lies brighter than on the rest, or he is one dark lump when he rides in the shade. */
const LIT: Tone = [ORANGE[0], ORANGE[1], 0xffedc4];
/** Dark enough for him, light enough for his legs to be seen against the road. */
const SLATE: Tone = [0x363d61, 0x56608c, 0x7e89b4];
const BOLT: Rows = ['...44', '..44.', '.4444', '...4.', '..4..', '.4...'];
/** His arm lies on the raised knee, and the hand hangs from it. */
const rests: Draw = (r) => {
  const { X, Y } = r.knL;
  const k = kid1.clothes;
  r.elL.X = (r.shL.X + X) / 2 + 1;
  r.elL.Y = (r.shL.Y + Y) / 2 + 1;
  r.haL.X = X - 6;
  r.haL.Y = Y - 5;
  r.arm(true, k, ORANGE[0], false);
  r.elL.X = r.haL.X;
  r.elL.Y = r.haL.Y;
  r.haL.X -= 1;
  r.haL.Y += 7;
  r.fist(true, k);
};
/**
 * JUNIOR has done all of this before. A blow only takes the headphones off him, and he goes up on the back wheel while he puts them on again. If he has to
 * come off, he steps off behind, runs along, rides his own soles for a while, and sits down on his wheel as if it were a bench. The music goes on.
 */
const JUNIOR: Moves = {
  wheel: [
    { ...up(0.42, 0.04, 0.04, 0.15), hipX: -0.5, hipZ: -2, lean: 0.25, turn: -0.12 },
    { ...up(0.9, 0.06, 0.34, 0.3), hipX: -1, hipZ: -4, lean: 0.05, side: -0.04, turn: -0.3 },
    // One hand is enough, and time to look who is watching.
    { ...up(1.02, 0.1, 0.4, 0.4), ...L(-8, -19, 1), hipX: -2, hipZ: -5, lean: 0.02, side: -0.1, twist: -0.3, shrug: -0.1, turn: -2.1, mood: 'cool' },
  ],
  trick: [
    // Both legs to one side, one over the other, and then to the other side.
    { ...up(0.9, -0.06, 0.2, 0.3), ...FL(19, -14, -6, 'side'), hipX: -2, hipY: 1, hipZ: -5, lean: 0.05, side: -0.1, turn: 0.35, order: ['front', 'frame', 'legR', 'back', 'body', 'legL', 'armL', 'armR', 'head'] },
    { ...up(0.9, 0.06, -0.2, -0.3), ...FR(-19, -14, -6, 'side'), hipX: 2, hipY: 1, hipZ: -5, lean: 0.05, side: 0.1, turn: -0.35, order: ['front', 'frame', 'legL', 'back', 'body', 'legR', 'armL', 'armR', 'head'] },
  ],
  swing: [
    { ...R(14, 15, -7), hipX: -4, hipY: 3, lean: 0.25, side: -0.28, shrug: -0.4, twist: 0.6, roll: 0.12, turn: 2.1, mood: 'calm' },
    { ...R(24, 3, 2), hipX: 3, lean: 0.5, side: 0.3, shrug: 0.05, twist: -0.4, roll: -0.16, turn: 2.1, mood: 'grit' },
    // He does not even look any more.
    { ...R(15, -15, 8), hipX: 3, lean: 0.75, side: 0.34, shrug: 0.35, twist: -0.6, roll: -0.1, turn: -0.5 },
  ],
  hit: [
    { ...L(-19, 9, -2), ...FL(-17, -18, 3, 'side'), roll: 0.34, yaw: 0.3, steer: 0.3, hipX: 6, lean: 0.4, side: 0.55, shrug: 0.25, headX: 3, headY: -2, turn: -2.1, mood: 'oh', own: 1 },
    { ...up(0.98, 0.32, 0.14, 0.55), ...L(-5, 13, 2), hipX: -5, lean: -0.45, side: -0.12, turn: -2.1, mood: 'grin', own: 2 },
  ],
  fall: [
    // Off the back, with one foot on the road already and one hand still on the bars.
    {
      free: true, ...up(1.42, 0.12, 0.3, 0.3), bx: 13, hipX: -13, hipY: 33, hipZ: -4, lean: 0.05, side: -0.22, turn: 0.9,
      ...R(20, 9, 10), ...L(-17, 6), ...FR(3, -30, 6, 'heel'), ...FL(-9, -17, -8, 'sole'),
      order: [...BIKE, 'legR', 'legL', 'armR', 'body', 'armL', 'head'],
    },
    // After it.
    {
      free: true, ...up(0.62, 0.3, 0.42, 0.5), bx: 22, by: 5, hipX: -14, hipY: 31, lean: 0.55, side: 0.3, turn: 0.75,
      ...R(20, 5, 12), ...L(-13, -8, -10), ...FR(9, -18, 14, 'heel'), ...FL(-8, -15, -12, 'sole'),
      order: [...BIKE, 'legR', 'armR', 'body', 'legL', 'armL', 'head', dust([-25, 3, 4], [-32, 5, 3])],
    },
    // On his own soles.
    {
      free: true, front: true, roll: 0.98, yaw: 0.86, bx: -14, hipX: -12, hipY: 17, lean: -0.25, side: -0.34, turn: -2.6, mood: 'grin',
      ...R(21, 7), ...L(-17, 11), ...FR(20, -15, -4, 'side'), ...FL(21, -14, -8, 'side'),
      order: [...BIKE, 'armR', 'body', 'armL', 'head', knee(false, 11, 1), 'legR', knee(true, 11, 3), 'legL', dust([-10, 2, 4], [-26, 3, 5], [-34, 6, 3])],
    },
    // And there is his wheel, just right to sit on.
    {
      free: true, front: true, ...RIGHT, bx: -14, hipX: -5, hipY: 11, lean: -0.25, side: 0.2, turn: -2.6, mood: 'grin',
      ...L(-17, 10), ...R(14, -14, 6), ...FL(-20, -9, -10, 'side'), ...FR(-22, -8, -8, 'side'),
      order: [...BIKE, 'armR', 'body', knee(false, -10, 1), 'legR', knee(true, -10, 5), 'legL', 'armL', 'head', dust([-40, 2, 4])],
    },
  ],
  sit: [
    // One knee up, an arm on it, the hand hanging down. He leans back on the other one. The song is not over yet.
    {
      free: true, front: true, ...RIGHT, bx: -14, hipX: -4, hipY: 10, lean: -0.2, side: 0.3, turn: -2.6, mood: 'bliss',
      ...L(-20, -6), ...R(13, -14, 6), ...FL(-11, -7, -8, 'side'), ...FR(-27, -8, -8, 'side'),
      order: [...BIKE, 'armR', 'body', knee(false, -13, 1), 'legR', knee(true, -9, 12), 'legL', rests, 'head', note(-30, 52)],
    },
    {
      free: true, front: true, ...RIGHT, bx: -14, hipX: -4, hipY: 10, lean: -0.15, side: 0.2, turn: -2.6, headX: -2, headY: -1, mood: 'cool',
      ...L(-20, -6), ...R(14, -14, 6), ...FL(-11, -7, -8, 'side'), ...FR(-27, -8, -8, 'side'),
      order: [...BIKE, 'armR', 'body', knee(false, -13, 1), 'legR', knee(true, -9, 12), 'legL', rests, 'head', note(-36, 58, true)],
    },
  ],
  cheer: [
    { ...up(0.75, 0.2, 0.1, 0.4), ...R(15, 18, -1), hipX: -3, lean: 0, side: -0.1, shrug: -0.3, turn: -2.1, headX: -1.5, mood: 'grin' },
    { ...up(0.85, 0.24, 0.1, 0.5), ...R(18, 14, -1), hipX: -4, lean: -0.05, side: -0.16, shrug: -0.3, turn: -2.1, headX: -1.5, mood: 'joy' },
  ],
  eat: [
    { ...L(-1, -8, -7), lean: 0.08, side: -0.05, turn: -2.1, mood: 'bliss' },
    { ...L(-1, -6, -7), lean: 0.05, side: 0.06, turn: -2.1, headX: 1, mood: 'joy' },
  ],
};

const HOLLOW: Tone = [0x4a2420, 0x4a2420, 0x4a2420];
const CURLS: Tone = [0x1f1626, 0x3a2632, 0x624247];
const VIOLET = c(0x9a5be0);
/** One cup of the headphones, broad when it looks at us and narrow at the edge of the head: a box with slits. Anything round beside an orange hood is the eye of a bird. */
const cup = (r: Rig, p: Pose, lon: number, x: number, y: number, slant: number): void => {
  const { pen } = r;
  const at = spotX(lon, p.turn) * 13;
  const X = Math.floor(x + at);
  const w = Math.round(1.6 + Math.abs(spotZ(lon, p.turn)) * 1.9);
  const Y = Math.floor(y + 1.5 + at * slant);
  for (let j = -5; j <= 5; j++) for (let i = -w; i <= w; i++) {
    if (Math.abs(j) === 5 && Math.abs(i) === w) continue;
    const slit = w > 2 && Math.abs(i) < w - 0.5 && (j === -1 || j === 1 || j === 3);
    pen.dot(X + i, Y + j, VIOLET[slit || i === w || j === 5 ? 0 : i === -w || j === -5 ? 2 : 1]!);
  }
  // The end of the band holds it from above.
  if (w < 3) for (let j = -7; j <= -4; j++) for (const i of [-1, 0]) pen.dot(X + i, Y + j, WHITE[i + 2]!);
  pen.lay();
};
/** The headphones, on his ears or somewhere above them: the band and the near cup, or the cup on the far side (`far`), which comes before the head. */
const phones = (r: Rig, p: Pose, far: boolean): void => {
  const off = p.own === 1;
  const x = headX(r) + (off ? 5 : 0);
  const y = headY(r) - (off ? 9 : 0);
  const slant = off ? 0.35 : 0;
  // Which cup looks at us, if one does. Then the band is seen from its side and runs from that cup straight up over the head: without it the cup is an eye. Off his head they are a whole arch in the air.
  const lon = off || Math.abs(spotZ(1.45, p.turn)) < 0.7 ? 0 : spotZ(1.45, p.turn) > 0 ? 1.45 : -1.45;
  if (!far && lon) {
    const at = spotX(lon, p.turn) * 13;
    r.pen.limb(x + at, y - 2, x + at * 0.5, y - 14.5, 2.3, 1.9, WHITE);
    r.pen.lay();
  } else if (!far) {
    for (let k = -11; k <= 11; k++) {
      const top = y - 14.5 + (k * k) / 17 + k * slant;
      for (let j = 0; j < 3; j++) r.pen.dot(Math.floor(x + k), Math.floor(top) + j, WHITE[j === 2 || k > 8 ? 0 : j === 0 && k < 5 ? 2 : 1]!);
    }
    r.pen.lay();
  }
  for (const l of [-1.45, 1.45]) if (spotZ(l, p.turn) > -0.2 !== far) cup(r, p, l, x, y, slant);
};
export const kid1: Cast = {
  wait: WAIT.kid1,
  bike: bike(0xf4e5c3, 0x9a5be0), build: { ...build, neck: 16.5 }, lean: 0.45,
  clothes: wear({ sleeve: LIT, trousers: SLATE, shoe: c(0xb9e04a) }, DUSK),
  pose: posing(JUNIOR, 0.45, { swing: 1.2, bounce: 1.9, shoulders: 1, tall: 0.5, knees: 1 }), scene: staging(JUNIOR, () => kid1), pins: grasps,
  body: (r, p) => {
    r.hips(SLATE);
    top(r, ORANGE, [ORANGE[0], ORANGE[0], ORANGE[0]]);
    if (p.front) {
      // The pocket, and the two strings of the hood.
      r.pen.crease(r.backX(-0.7, 0.75), r.backY(-0.7, 0.75), r.backX(0.7, 0.75), r.backY(0.7, 0.75), ORANGE[0]);
      for (const u of [-0.25, 0.25]) r.pen.crease(r.backX(u, 0.05), r.backY(u, 0.05), r.backX(u, 0.4), r.backY(u, 0.4), PAPER);
    } else {
      r.pen.crease(r.backX(-1.3, 0.5), r.backY(-1.3, 0.5), r.backX(-0.8, 0.75), r.backY(-0.8, 0.75), ORANGE[0]);
    }
    if (!p.front) r.pen.art(r.backX(0, 0.72), r.backY(0, 0.72), BOLT, { 4: PAPER }, 0, 0, true);
    r.pen.lay();
  },
  head: (r, p) => {
    const { pen } = r;
    const x = headX(r);
    const y = headY(r);
    const o = spotX(0, p.turn);
    const facing = -Math.cos(p.turn);
    const flesh = faceTone(DUSK);
    phones(r, p, true);
    // Cloth has weight: it lies on the shoulders in folds and hangs down behind the head.
    pen.trunk(x - 5, y + 8, x + 5, y + 8, r.neck.X + 7, r.neck.Y - 1, r.neck.X - 7, r.neck.Y - 1, 4, 3.4, ORANGE, -0.5, 0.35);
    for (const q of [-6, 1, 7]) pen.crease(x + q * 0.8, y + 11, r.neck.X + q * 1.1, r.neck.Y + 2, ORANGE[0]);
    pen.lay(ORANGE[0]);
    pen.trunk(x - 2.6, y - 3.2, x + 2.6, y - 3.2, x + 5.4, y + 6, x - 5.4, y + 6, 9.2, 5.8, ORANGE, -0.36, 0.5);
    if (facing < 0.5) {
      const m = x - o * 9;
      // One seam over the crown and down to the collar, and folds that run to it at different heights: two of anything here would be eyes or cheeks.
      pen.crease(m, y - 13, m, y + 12, ORANGE[0]);
      pen.crease(m - 10, y + 5, m - 2, y + 9, ORANGE[0]);
      pen.crease(m + 9, y + 9, m + 2, y + 11, ORANGE[0]);
      pen.lay();
      // The tip has fallen over and hangs behind.
      const w = 1 - Math.abs(o) * 0.3;
      pen.trunk(m - 4 * w, y - 4, m + 4 * w, y - 4, m + 1.6, y + 4.5, m + 0.4, y + 4.5, 3, 2, ORANGE, -0.3, 0.45);
      pen.crease(m - 3, y - 5, m + 1, y + 3, ORANGE[2]);
      pen.lay(ORANGE[0]);
    }
    pen.lay();
    if (facing > -0.25) {
      // His face, chin and all, with short curls over the forehead, in the shade of the cloth.
      if (facing > 0.05) globe(pen, x, y - 0.5, 13, 13.2, p.turn, (f, q, u) => (f > 0.32 && q * q + (u + 0.02) * (u + 0.02) < 0.84 ? HOLLOW : ORANGE));
      noggin(pen, x + o * 1.6, y + 0.6, 10.4, 11.4, p.turn, (f, q, u) => {
        if (f < 0.16) return null;
        const curl = 0.42 + 0.07 * Math.sin(q * 16);
        if (u > curl) return u > curl + 0.12 && Math.sin(q * 16 + u * 9) > 0.2 ? [CURLS[1], CURLS[2], CURLS[2]] : [CURLS[0], CURLS[1], CURLS[1]];
        return u > curl - 0.12 ? [flesh[0], flesh[0], flesh[1]] : flesh;
      }, 0.7);
      faceOn(pen, x + o * 1.6, y, 10.4, 11.4, p.turn, p.mood, DUSK, 1, { brow: CURLS[0] });
      pen.lay(HOLLOW[0]);
      // The thick hem of the opening, over forehead and cheeks.
      globe(pen, x, y - 0.5, 13.6, 13.8, p.turn, (f, _q, u) => (f > 0.3 && f < 0.63 && u > -0.5 ? ORANGE : null), 0.2, -0.5);
      pen.shade(flesh, 1);
      pen.lay(ORANGE[0]);
    }
    phones(r, p, false);
  },
};

// ------------------------------------------------------------------ two: two long braids, and a cap the wrong way round

const TEAL = c(0x2fa7a0);
const BLACK: Tone = [0x1d1829, 0x34293c, 0x6a5468];
const CAP: Tone = [0xd9a92e, 0xffdf52, 0xfff3a0];
const STAR: Rows = ['...4...', '...4...', '4444444', '.44444.', '..444..', '.44.44.', '.4...4.'];
/**
 * MO plays third base. She takes corners with a foot on the road, throws overhand, ducks under a blow, and nobody has ever tagged her out: she slides,
 * comes up on one knee and gives the verdict herself.
 */
const MO: Moves = {
  wheel: [
    { ...up(0.42, -0.04, -0.04, -0.15), hipX: 0.5, hipZ: -2, lean: 0.25, turn: 0.15 },
    // A foot out to the side, and the wheel stands still under her.
    { ...up(0.88, -0.07, -0.34, -0.3), ...FR(16, -15, 3, 'side'), hipX: 1, hipZ: -4, lean: 0.05, side: 0.04, turn: 0.35 },
    { ...up(1.02, -0.1, -0.4, -0.4), ...FR(20, -11, 3, 'side'), hipX: 2, hipZ: -5, lean: 0.02, side: 0.1, twist: 0.3, turn: 2.1, mood: 'grin' },
  ],
  trick: [
    // Up on the saddle, as if the avenue were a wave.
    { ...up(0.62, 0.04, 0.05, 0.2), ...L(-20, 5, 0), openL: true, ...FL(5, -21, 0, 'heel'), ...FR(7, -8, 7, 'heel'), hipX: -1, hipY: 9, hipZ: -4, lean: 0.3, side: -0.1, turn: 0.2 },
    { ...up(0.62, -0.05, 0.05, 0.2), ...L(-19, 10, 0), openL: true, ...FL(5, -20, 0, 'heel'), ...FR(12, -11, 5, 'side'), hipX: 1, hipY: 8, hipZ: -4, lean: 0.35, side: 0.12, turn: 0.4 },
  ],
  swing: [
    { ...R(9, 21, -6), hipX: -4, hipY: 6, lean: 0.05, side: -0.4, shrug: -0.4, twist: 0.7, roll: 0.16, turn: 2.1, mood: 'angry' },
    { ...R(22, 11, 4), hipX: 2, hipY: 4, lean: 0.6, side: 0.3, shrug: -0.1, twist: -0.4, roll: -0.12, turn: 2.1, mood: 'grit' },
    { ...R(17, -15, 6), hipX: 5, lean: 1, side: 0.55, shrug: 0.4, twist: -0.6, roll: -0.2, turn: 1.1 },
  ],
  hit: [
    { ...FL(-21, -22, 2, 'side'), roll: 0.42, yaw: 0.34, steer: 0.3, hipX: 6, hipY: -4, hipTilt: 0.2, lean: 0.45, side: 0.72, shrug: 0.3, headX: 1, headY: 0, turn: -2.1, mood: 'oh', own: 1 },
    { ...L(-2, 15, 0), ...FL(-20, -21, 2, 'side'), roll: 0.2, yaw: 0.2, hipX: 2, lean: 0.35, side: 0.2, turn: -2.1, mood: 'angry' },
  ],
  fall: [
    // The bicycle slides away under her, and she goes with it on purpose.
    {
      free: true, roll: -0.62, yaw: -0.4, bx: 2, hipX: 15, hipY: 26, lean: 0.2, side: 0.6, turn: -0.7,
      ...L(-13, 15), ...R(12, -13), ...FL(-20, -9, 8, 'side'), ...FR(-3, -23, 2, 'heel'),
      order: [...BIKE, 'legL', 'legR', 'body', 'armL', 'armR', 'head'],
    },
    {
      free: true, front: true, roll: -1.02, yaw: -0.7, bx: -2, by: 1, hipX: 14, hipY: 7, lean: 0.05, side: 0.8, headX: 4, headY: -5, turn: -2.6, mood: 'grit',
      ...L(-10, 18), ...R(11, -16), ...FL(-24, -3, -2, 'side'), ...FR(-13, -5, -8, 'side'),
      order: [...BIKE, 'armR', 'body', 'armL', 'head', 'legL', 'legR', dust([-22, 2, 4], [-10, 2, 3])],
    },
    {
      free: true, front: true, ...DOWN, bx: 6, hipX: 13, hipY: 9, lean: 0.05, side: 0.5, headX: 2, headY: -2, turn: -2.6, mood: 'grin',
      ...L(-6, 15, -2), ...R(13, -21), ...FL(-25, -4, -2, 'side'), ...FR(-3, -8, -10, 'side'),
      order: [...BIKE, 'legL', 'armR', 'body', 'head', 'armL', 'legR', dust([-22, 3, 5], [-8, 2, 3])],
    },
    {
      free: true, front: true, ...DOWN, bx: 8, hipX: 9, hipY: 16, lean: 0.15, side: 0.12, turn: -2.7, mood: 'calm',
      ...L(-16, -8, -4), ...R(14, -7, -4), ...FL(19, -14, -8, 'side'), ...FR(14, -14, -8, 'side'),
      order: [...BIKE, 'armL', 'body', knee(false, 13, 1), 'legR', knee(true, 15, 2), 'legL', 'armR', 'head', dust([38, 2, 4])],
    },
  ],
  sit: [
    // Safe!
    {
      free: true, front: true, ...DOWN, bx: 8, hipX: 9, hipY: 16, lean: 0.05, turn: -2.8, mood: 'joy',
      ...L(-24, 1, -2), ...R(24, 1, -2), ...FL(19, -14, -8, 'side'), ...FR(14, -14, -8, 'side'),
      order: [...BIKE, 'body', knee(false, 13, 1), 'legR', knee(true, 15, 2), 'legL', 'armL', 'armR', 'head'],
    },
    {
      free: true, front: true, ...DOWN, bx: 8, hipX: 9, hipY: 15, lean: 0.2, turn: -2.8, headY: -1, mood: 'grin',
      ...L(11, -7, -12), ...R(-11, -9, -12), ...FL(19, -13, -8, 'side'), ...FR(14, -13, -8, 'side'),
      order: [...BIKE, 'body', knee(false, 13, 1), 'legR', knee(true, 15, 2), 'legL', 'head', 'armL', 'armR'],
    },
  ],
  cheer: [
    { ...R(11, 20, -1), hipX: 1, hipY: 5, lean: 0.1, side: -0.12, shrug: -0.35, turn: 2.1, headX: -1.5, mood: 'joy' },
    { ...R(17, 12, -1), hipX: -1, hipY: 7, lean: 0.1, side: 0.05, shrug: -0.15, turn: 2.1, headX: -1.5, mood: 'joy' },
  ],
  eat: [
    { ...L(-1, -7, -7), lean: 0.12, side: 0.06, turn: -2.1, mood: 'bliss' },
    { ...L(-1, -9, -7), lean: 0.05, side: 0, turn: -2.1, headY: 1, mood: 'grin' },
  ],
};

export const kid2: Cast = {
  wait: WAIT.kid2,
  bike: bike(0xef5f9a, 0xffd23f), build: { ...build, back: 17, shoulders: 6.8, hips: 4.6, neck: 16.5 }, lean: 0.4,
  clothes: wear({ sleeve: WHITE, fore: WHITE, trousers: c(0x7fa6da), shoe: c(0xef5f9a) }, TAN),
  pose: posing(MO, 0.4, { swing: 1.2, bounce: 0.6, shoulders: 0.8, tall: -3, knees: 1 }), scene: staging(MO, () => kid2), pins: grasps,
  body: (r, p) => {
    r.hips(c(0x7fa6da));
    top(r, TEAL, [PAPER, TEAL[0], PAPER]);
    if (!p.front) r.pen.art(r.backX(0, 0.62), r.backY(0, 0.62), STAR, { 4: CAP[1] }, 0, 0, true);
    else r.pen.crease(r.backX(0, 0), r.backY(0, 0), r.backX(0, 1), r.backY(0, 1) + 4, PAPER);
    r.pen.lay();
  },
  head: (r, p) => {
    const x = headX(r);
    const y = headY(r);
    const plait = (lon: number): void => {
      const s = -spotX(lon, p.turn);
      const drift = p.free ? 0 : -p.side * 4 - p.roll * 1.6;
      const wild = p.own === 1;
      braid(r.pen, x + s * 9.4, y + 6.5, s * (wild ? 3 : 1) + drift * 0.5, wild ? 1.6 : 4, drift * 0.22, 5, BLACK, c(0xef5f9a));
    };
    const far = [-1.05, 1.05].filter((l) => -spotZ(l, p.turn) <= 0);
    far.forEach(plait);
    skull(r, p, TAN, BLACK, 1, -1.3, 0.16, { brow: BLACK[1], lash: true, ring: 0xffd23f }, 0.56);
    // The parting between the two braids: only the back of a head has one.
    if (Math.cos(p.turn) > 0.3) for (let j = 0; j < 12; j++) r.pen.on(x + spotX(0, p.turn) * -10, y + j, faceTone(TAN)[j < 8 ? 1 : 0]);
    r.pen.lay();
    [-1.05, 1.05].filter((l) => !far.includes(l)).forEach(plait);
    globe(r.pen, x, y - 2.4 - (p.own === 1 ? 5 : 0), 12.8, 12.6, p.turn, (f, s, u) => {
      if (u < 0.1) return null;
      // Over the forehead sits the strap, and hair comes out of the gap over it.
      if (f > 0.5 && Math.abs(s) < 0.42 && u > 0.22) {
        const d = s * s * 5.6 + (u - 0.22) ** 2 * 9;
        if (d < 0.75) return [BLACK[0], BLACK[0], BLACK[1]];
        if (d < 1.05) return [CAP[0], CAP[0], CAP[0]];
      }
      return Math.abs(s) < 0.05 || u < 0.19 ? [CAP[0], CAP[0], CAP[0]] : CAP;
    });
    r.pen.shade(faceTone(TAN), 1);
    r.pen.lay();
    // The peak points at us as long as she looks ahead.
    const b = spotX(0, p.turn);
    if (Math.cos(p.turn) > 0.2) {
      const X = x - b * 11;
      r.pen.trunk(X - 7.5, y - 1.5, X + 7.5, y - 1.5, X + 6, y + 0.5, X - 6, y + 0.5, 1.6, 1.8, [CAP[0], CAP[0], CAP[1]], -0.3, 0.6);
      r.pen.lay();
    }
  },
};

// ------------------------------------------------------------------ three: a bobble hat, and a waistcoat like a stack of tyres

const LIME = c(0x8fd14f);
const RED = c(0xd8573c);
const PURPLE = c(0x7a4fc0);
/** Dark denim: next to his skin nothing may look like skin. */
const DENIM: Tone = [0x2c3d70, 0x4560a0, 0x6c88c8];
/**
 * ACE is dressed for a snowstorm, and bounces. Over the bars, into a ball, once round, and there he sits and laughs until his belly hurts. His hat
 * always takes a little longer.
 */
/** The hat, wherever it is just now. `swing`: which way the bobble hangs. */
const bobble = (r: Rig, x: number, y: number, swing: number): void => {
  const { pen } = r;
  x = Math.floor(x) + 0.5;
  y = Math.floor(y) + 0.5;
  globe(pen, x, y, 13, 13, 0, (_f, _s, u) => (u < 0.02 ? null : u > 0.44 && u < 0.62 ? WHITE : PURPLE));
  pen.lay();
  // The brim is turned up and ribbed.
  globe(pen, x, y, 13.8, 13.8, 0, (_f, q, u) => (u < -0.02 || u > 0.27 ? null : Math.floor((q + 2) * 7) & 1 ? PURPLE : [PURPLE[1], PURPLE[2], PURPLE[2]]));
  pen.lay();
  // Wool, not a snowball.
  const Y = y - 15 + Math.abs(swing) * 0.4;
  pen.ball(x + swing, Y, 5.2, 4.8, WHITE, 0.45, -0.3);
  for (const [i, j] of [[-6, 0], [-4, -4], [0, -6], [4, -4], [6, 1], [3, 4]] as const) pen.dot(Math.round(x + swing + i * 0.95 - 0.5), Math.round(Y + j * 0.95), WHITE[1]);
  for (const [i, j] of [[2, 1], [-1, 2], [0, -2], [3, -1]] as const) pen.on(x + swing + i, Y + j, WHITE[0]);
  pen.lay();
};
const HIS = { brow: 0xa8452f, freckles: true } as const;
const hat = (x: number, y: number, swing: number): Draw => (r) => bobble(r, r.cx + x, r.cy - y, swing);
/** Once round, from the side: hair on the road, his back bent like a spring, his knees at his chest, and the soles come last. */
const rolled: Draw = (r) => {
  const { pen } = r;
  const X = Math.round(r.hip.X) + 0.5;
  const Y = Math.round(r.hip.Y) + 0.5;
  pen.art(X - 20, Y + 7, SOLE, { 2: PAPER, 1: 0x9a8f8c }, 0, 0.2);
  pen.lay();
  pen.limb(X + 1, Y + 5, X - 13, Y + 9, 4.4, 3.6, DENIM);
  pen.lay();
  pen.limb(X - 10, Y - 3, X + 1, Y + 4, 6.6, 4.8, DENIM);
  pen.lay(DENIM[0]);
  // His waistcoat: tyre behind tyre, from the hips to the neck.
  for (const a of [2.75, 2.1, 1.45, 0.8, 0.2]) {
    pen.ball(X + Math.cos(a) * 11, Y - 2 - Math.sin(a) * 10, 7.6, 7.6, LIME, 0.4, -0.45);
    pen.lay(LIME[0]);
  }
  for (const [a, b] of [[19, 14], [21, 20], [14, 24], [6, 24]] as const) pen.limb(X + 12, Y + 12, X + a + 2, Y + b, 4, 0.8, RED);
  pen.ball(X + 11, Y + 12, 10, 9.6, RED, 0.45, -0.4);
  pen.lay();
  // As much of his face as his knees leave: an eye shut tight, and a cheek.
  pen.ball(X + 5.5, Y + 12, 5.4, 6.6, faceTone(PEACH), 0.5, -0.5);
  for (const [i, j] of [[3, 9], [4, 10], [5, 10], [6, 9]] as const) pen.on(X + i, Y + j, 0x3a2430);
  pen.on(X + 5, Y + 14, PEACH.b);
  pen.on(X + 6, Y + 14, PEACH.b);
  pen.lay(RED[0]);
  // Both arms round his shins.
  pen.limb(X + 9, Y - 1, X + 3, Y + 7, 4.4, 4, PURPLE);
  pen.limb(X + 3, Y + 7, X - 5, Y + 9, 4, 3, PURPLE);
  pen.lay();
  pen.ball(X - 8, Y + 9, 3.4, 3.4, kid3.clothes.hand);
  pen.lay();
};
const ACE: Moves = {
  wheel: [
    { ...up(0.42, 0.04, 0.04, 0.15), hipX: -0.5, hipZ: -2, lean: 0.2, turn: -0.2 },
    { ...up(0.9, 0.07, 0.36, 0.3), hipX: -1, hipZ: -4, lean: 0.02, side: -0.04, turn: -0.4 },
    { ...up(1.02, 0.1, 0.4, 0.4), ...L(-15, 16, -2), hipX: -2, hipZ: -5, lean: 0, side: -0.1, twist: -0.3, shrug: 0.15, turn: -2.1, mood: 'joy' },
  ],
  trick: [
    // Far over to one side, and a hand in the wind just above the road.
    { ...up(0.92, 0.16, 0.12, 0.5), ...L(-13, -25, 0), openL: true, hipX: -6, hipY: -6, hipZ: -5, lean: 0.05, side: -0.42, shrug: -0.2, turn: -0.9, headX: 1 },
    { ...up(0.92, 0.2, 0.12, 0.5), ...L(-17, -24, 0), openL: true, hipX: -7, hipY: -7, hipZ: -5, lean: 0.05, side: -0.5, twist: -0.3, shrug: -0.25, turn: -2.05, headX: 1, mood: 'joy' },
  ],
  swing: [
    { ...R(17, 14, -8), hipX: -5, hipY: 8, lean: -0.1, side: -0.3, shrug: -0.3, twist: 0.6, roll: 0.1, turn: 2.1, mood: 'angry' },
    { ...R(23, 1, 2), hipX: 5, hipY: 3, lean: 0.5, side: 0.42, shrug: 0.1, twist: -0.3, roll: -0.2, turn: 2.1, mood: 'grit' },
    { ...R(12, -19, 6), hipX: 7, hipY: -1, lean: 0.8, side: 0.62, shrug: 0.3, twist: -0.5, roll: -0.26, turn: 2.1, mood: 'oh' },
  ],
  hit: [
    { ...FL(-22, -7, 2, 'side'), roll: 0.34, yaw: 0.3, steer: 0.3, hipX: 6, hipY: 5, hipTilt: 0.25, lean: 0.5, side: 0.5, shrug: 0.1, headX: 2, turn: -2.1, mood: 'oh', own: 1 },
    { ...L(-6, 16, 0), ...FL(-16, -23, 2, 'side'), roll: 0.16, yaw: 0.14, hipX: 1, hipY: -2, lean: 0.25, side: 0.08, headY: -2, turn: -2.1, mood: 'joy', own: 2 },
  ],
  fall: [
    // The front wheel stops, and he does not.
    {
      free: true, ...up(-0.72, 0.16, 0.24, 0.6), by: 27, bx: -10, hipX: 10, hipY: 58, hipZ: 18, lean: 1.35, side: 0.35, turn: 0.5, headY: -7, own: 9,
      ...L(-19, 8, 8), ...R(20, 1, 8), ...FL(-15, 0, -24, 'sole'), ...FR(10, 6, -24, 'sole'),
      order: ['front', 'armL', 'armR', 'head', 'body', 'legL', 'legR', 'frame', 'back', hat(-18, 88, -4)],
    },
    {
      free: true, pitch: -1.9, roll: 0.2, yaw: -0.5, by: 43, bx: -23, hipX: 17, hipY: 23, own: 9, order: [...BIKE, rolled, hat(12, 64, 3), dust([42, 2, 4])],
    },
    // Upside down for a moment, and quite happy there.
    {
      free: true, front: true, ...HEAD, bx: -13, hipX: 14, hipY: 15, lean: 1.5, headY: -14, turn: 2.8, mood: 'oh', own: 9,
      ...L(-17, -7), ...R(17, -7), ...FL(-14, 19, -10, 'sole'), ...FR(13, 23, -10, 'sole'),
      order: [...BIKE, 'armL', 'armR', 'legL', 'legR', 'body', 'head', dust([38, 3, 4]), hat(14, 60, 5)],
    },
    // On his belly, and the hat comes down last.
    {
      free: true, front: true, ...HEAD, bx: -13, hipX: 25, hipY: 9, hipZ: 12, lean: 1.2, side: -0.62, headX: -2, headY: -7, turn: 2.8, mood: 'joy', own: 9,
      ...L(-20, -5, -6), ...R(14, -6, -10), ...FL(3, 12, 10, 'sole'), ...FR(12, 5, 10, 'sole'),
      order: [...BIKE, 'legR', 'legL', 'armL', 'body', 'armR', 'head', hat(16, 54, -5)],
    },
  ],
  sit: [
    // As if he had meant to lie down here all along: chin in his hands, feet in the air.
    {
      free: true, front: true, ...HEAD, bx: -13, hipX: 25, hipY: 9, hipZ: 12, lean: 1.2, side: -0.62, headX: -2, headY: -3, turn: 2.8, mood: 'grin', own: 2,
      ...L(0, -2, -10), ...R(-6, -4, -12), ...FL(-2, 22, 6, 'sole'), ...FR(13, 13, 6, 'sole'),
      order: [...BIKE, 'legR', 'legL', 'body', 'head', 'armL', 'armR'],
    },
    {
      free: true, front: true, ...HEAD, bx: -13, hipX: 25, hipY: 9, hipZ: 12, lean: 1.2, side: -0.62, headX: -1, headY: -3, turn: 2.8, mood: 'joy', own: 2,
      ...L(0, -2, -10), ...R(-6, -4, -12), ...FL(4, 13, 6, 'sole'), ...FR(8, 23, 6, 'sole'),
      order: [...BIKE, 'legL', 'legR', 'body', 'head', 'armL', 'armR'],
    },
  ],
  cheer: [
    // The hat in his hand.
    { ...R(10, 19, -1), hipX: 1, hipY: 3, lean: 0.05, side: -0.08, shrug: -0.3, turn: 2.1, headX: -1.5, mood: 'joy', own: 3 },
    { ...R(17, 15, -1), hipX: -1, hipY: 5, lean: 0.05, side: -0.02, shrug: -0.2, turn: 2.1, headX: -1.5, mood: 'joy', own: 3 },
  ],
  eat: [
    { ...L(-1, -7, -7), lean: 0, side: -0.05, turn: -2.1, mood: 'bliss' },
    { ...L(0, -5, -7), lean: -0.05, side: 0.05, turn: -2.1, mood: 'joy' },
  ],
};

export const kid3: Cast = {
  wait: WAIT.kid3,
  bike: bike(0x3f8fe0, 0xef5f9a), build: { ...build, back: 16, shoulders: 9, shoulderR: 5.6, waistR: 6.4, neck: 16.5 }, lean: 0.35,
  clothes: wear({ sleeve: PURPLE, trousers: DENIM, shoe: WHITE, tab: 0xef5f9a }, PEACH),
  pose: posing(ACE, 0.35, { swing: 1.57, bounce: 1.1, shoulders: 1.8, tall: -0.5, knees: 1.05 }), scene: staging(ACE, () => kid3), pins: grasps,
  body: (r) => {
    r.hips(DENIM);
    r.torso(LIME, 1);
    for (const w of [0.12, 0.5, 0.88]) {
      for (const u of [-1.8, 0]) r.pen.crease(r.backX(u, w), r.backY(u, w) + (u ? 0 : 2), r.backX(u + 1.8, w), r.backY(u + 1.8, w) + (u ? 2 : 0), LIME[0]);
    }
    r.pen.lay();
    r.pen.trunk(r.neck.X - 4.5, r.neck.Y - 3.5, r.neck.X + 4.5, r.neck.Y - 3.5, r.neck.X + 5, r.neck.Y - 1, r.neck.X - 5, r.neck.Y - 1, 2.4, 2.4, LIME);
    r.pen.lay(LIME[0]);
  },
  head: (r, p) => {
    const { pen } = r;
    const x = headX(r);
    const y = headY(r);
    const bare = p.own === 1 || p.own === 3 || p.own === 9;
    skull(r, p, PEACH, RED, 1, -0.78, bare ? 0.46 : 0.3, HIS, 0.78);
    pen.lay();
    // Red hair that nobody has combed.
    const back = Math.cos(p.turn) > 0;
    // At the back it runs down over ears and collar in loose locks that flick outwards, none of them as long as the next. An even edge, or one that
    // comes to a point, would be a beard under a hat.
    if (back) {
      const blow = -p.side * 5 - p.roll * 2;
      for (const [lon, down, flick] of [[0.1, 15.5, 1], [-0.42, 18, -2], [0.62, 16.5, 2.5], [-0.95, 12.5, -4], [1.2, 11, 4.5]] as const) {
        if (spotZ(lon, p.turn) > 0.3) continue;
        const X = x + spotX(lon, -p.turn) * 10.5;
        pen.limb(X, y + 1, X, y + down - 6, 4, 3.2, RED, 0.3, -0.5);
        pen.limb(X, y + down - 6, X + flick + blow, y + down, 3.2, 0.8, RED, 0.3, -0.5);
        pen.lay(RED[0]);
      }
    }
    // From the front it sticks out over the ear in three wisps. A round tuft there would be an earmuff.
    const s = p.turn > 0 ? -1 : 1;
    if (!back) for (const [a, b, u, v] of [[8.5, 0, 14, 1], [9, 2.5, 14, 6], [8.5, 5, 11.5, 10]] as const) pen.limb(x + s * a, y + b, x + s * u, y + v, 2.4, 0.8, RED);
    if (bare) {
      for (const [a, b, q] of [[-9, -5, 4], [-5, -10, 4.6], [1, -12, 5], [7, -9, 4.4], [10, -4, 3.6]] as const) pen.ball(x + a, y + b, q, q, RED, 0.4, -0.5);
      for (const [a, b] of [[-6, -16], [2, -18], [9, -14]] as const) pen.limb(x + a * 0.8, y + b + 5, x + a, y + b, 2, 0.8, RED);
    }
    pen.lay(RED[0]);
    if (p.own === 1) bobble(r, x + 3, y - 10, 3);
    else if (p.own === 2) bobble(r, x + 2, y - 1, 5);
    else if (!bare) bobble(r, x, y - 2, -p.side * 6);
  },
  extra: (r, p) => {
    if (p.own === 3) bobble(r, r.haR.X + 1, r.haR.Y - 1, 6);
  },
};

// ------------------------------------------------------------------ four: hair like a cloud, number eight

const CLOUD: Tone = [0x2a1c2e, 0x46303f, 0x76505a];
const BAND = c(0xf6643c);
const SKY = c(0x4fb4f0);
const EIGHT: Rows = ['.4444.', '44..44', '44..44', '.4444.', '44..44', '44..44', '.4444.'];
/**
 * BEANS is all arms and legs and plays centre. Standing on the pedals is sitting down to him. When he falls there is a great deal of him to come down,
 * and the headband arrives over his eyes.
 */
const BEANS: Moves = {
  wheel: [
    { ...up(0.42, -0.04, -0.04, -0.15), hipX: 0.5, hipY: 2, hipZ: -2, lean: 0.25, turn: 0.15 },
    // Up on the pedals, as tall as a lamp post.
    { ...up(0.88, -0.05, -0.34, -0.3), hipX: 1, hipY: 4, hipZ: -4, lean: 0.05, side: 0.03, turn: 0.3 },
    { ...up(1, -0.08, -0.4, -0.4), ...R(14, 19, 0), hipX: 2, hipY: 4, hipZ: -5, lean: 0.02, side: 0.08, shrug: -0.25, turn: 2.1, mood: 'grin' },
  ],
  trick: [
    // A leg like a boom, out over the next lane, and then the other one.
    { ...up(0.88, 0.07, 0.2, 0.3), ...FL(-26, -8, 2, 'side'), hipX: 2, hipY: 3, hipZ: -4, hipTilt: 0.15, lean: 0.05, side: 0.1, turn: -0.35 },
    { ...up(0.88, -0.07, -0.2, -0.3), ...FR(26, -8, 2, 'side'), hipX: -2, hipY: 3, hipZ: -4, hipTilt: -0.15, lean: 0.05, side: -0.1, turn: 0.35 },
  ],
  swing: [
    { ...R(14, 20, -4), hipX: -2, hipY: 11, lean: 0, side: -0.18, shrug: -0.45, twist: 0.4, roll: 0.08, turn: 2.1, mood: 'calm' },
    { ...R(23, 9, 2), hipX: 3, hipY: 11, lean: 0.35, side: 0.36, shrug: -0.05, twist: -0.3, roll: -0.14, turn: 2.1, mood: 'grit' },
    { ...R(19, -13, 5), hipX: 4, hipY: 7, lean: 0.5, side: 0.42, shrug: 0.3, twist: -0.4, roll: -0.1, turn: 2.1, mood: 'grin' },
  ],
  hit: [
    { ...L(-17, 16), ...FL(-24, -3, 2, 'side'), roll: 0.3, yaw: 0.28, steer: 0.3, hipX: 6, hipY: 3, hipTilt: 0.3, lean: 0.4, side: 0.6, shrug: 0.2, headX: 3, headY: -2, turn: -2.1, mood: 'oh' },
    { ...L(-19, -8), ...FL(-17, -19, 3, 'side'), roll: -0.14, yaw: -0.1, steer: -0.3, hipX: -2, hipY: 2, lean: 0.6, side: -0.26, shrug: -0.2, turn: -2.1, mood: 'grit' },
  ],
  fall: [
    // The bicycle goes on without him, between his legs.
    {
      free: true, roll: -0.34, yaw: -0.26, steer: -0.4, bx: -3, hipX: 6, hipY: 49, lean: 0.25, side: 0.16, turn: -0.5,
      ...L(-17, 15), ...R(19, 9), ...FL(-24, -14, 4, 'side'), ...FR(23, -17, 4, 'side'),
      order: [...BIKE, 'legL', 'legR', 'body', 'armL', 'armR', 'head'],
    },
    // One foot down, and everything else rowing.
    {
      free: true, front: true, roll: -0.95, yaw: -0.7, bx: -4, hipX: 14, hipY: 31, lean: -0.25, side: 0.3, turn: -2.55, mood: 'oh',
      ...L(-13, 18), ...R(19, -6), ...FL(-22, -8, -8, 'side'), ...FR(1, -29, -4, 'toe'),
      order: [...BIKE, 'armR', 'body', 'armL', 'head', 'legR', 'legL'],
    },
    // Down on his hip, knees together, and the band slips.
    {
      free: true, front: true, ...SPINS, spin: 1.8, bx: 0, hipX: 9, hipY: 8, lean: 0, side: -0.32, twist: 0.35, turn: 2.6, mood: 'blink', own: 1,
      ...L(-15, -14), ...R(15, 15, -2), ...FL(33, 6, -8, 'side'), ...FR(28, 12, -8, 'side'),
      order: [...BIKE, 'armL', knee(true, 19, 14), 'legL', 'body', knee(false, 14, 17), 'legR', 'armR', 'head', dust([-6, 2, 4], [28, 2, 5])],
    },
    // Who has turned the light off? One hand goes ahead and has a look.
    {
      free: true, front: true, ...SPINS, spin: 2.7, bx: 0, hipX: 9, hipY: 7, lean: 0.05, side: -0.2, twist: 0.35, turn: 2.6, mood: 'oh', own: 2,
      ...L(-14, -15), ...R(24, 2, -4), openR: true, ...FL(31, -2, -8, 'side'), ...FR(25, -1, -10, 'side'),
      order: [...BIKE, 'armL', knee(true, 18, 9), 'legL', 'body', knee(false, 13, 11), 'legR', 'armR', 'head'],
    },
  ],
  sit: [
    {
      free: true, front: true, ...SPINS, spin: 3.6, bx: 0, hipX: 9, hipY: 7, lean: 0.05, side: -0.12, twist: 0.35, turn: 2.6, headX: 1, mood: 'oh', own: 2,
      ...L(-14, -15), ...R(24, 6, -4), openR: true, ...FL(31, -2, -8, 'side'), ...FR(25, -1, -10, 'side'),
      order: [...BIKE, 'armL', knee(true, 18, 9), 'legL', 'body', knee(false, 13, 11), 'legR', 'armR', 'head'],
    },
    // Ah, there you are.
    {
      free: true, front: true, ...SPINS, spin: 4.5, bx: 0, hipX: 9, hipY: 7, lean: 0, side: -0.2, twist: 0.35, turn: 2.6, mood: 'grin', own: 3,
      ...L(-14, -15), ...R(7, 15, -8), ...FL(31, -2, -8, 'side'), ...FR(25, -1, -10, 'side'),
      order: [...BIKE, 'armL', knee(true, 18, 9), 'legL', 'body', knee(false, 13, 11), 'legR', 'head', 'armR'],
    },
  ],
  cheer: [
    { ...R(13, 21, -1), hipX: 1, hipY: 10, lean: 0.05, side: -0.06, shrug: -0.4, turn: 2.1, headX: -2, mood: 'joy' },
    { ...R(17, 18, -1), hipX: -1, hipY: 12, lean: 0.05, side: 0, shrug: -0.4, turn: 2.1, headX: -2, mood: 'joy' },
  ],
  eat: [
    { ...L(-1, -8, -7), hipY: 2, lean: 0.05, side: 0.04, turn: -2.1, mood: 'bliss' },
    { ...L(-1, -5, -7), hipY: 2, lean: 0, side: -0.04, turn: -2.1, mood: 'grin' },
  ],
};

/** Where the band is tied: a knot a little off the middle, and two tails in the wind. Without it the band is the slit of a visor. On the back wheel both fly
 * up to the same side: one to each side would be a pair of eyebrows. */
const knot = (r: Rig, p: Pose, x: number, y: number): void => {
  const X = Math.floor(x) + 0.5;
  const Y = Math.floor(y) + 0.5;
  const wave = Math.max(-3.5, Math.min(3.5, -p.side * 28));
  const tails = p.pitch > 0.3 ? ([[18, -3, 9, -4], [15, 7, 8, 1]] as const) : ([[-5, 13, -3, 6], [8, 11, 5, 5]] as const);
  for (const [dx, dy, mx, my] of tails) {
    r.pen.limb(X, Y, X + mx + wave * 0.3, Y + my, 1.6, 2, BAND);
    r.pen.limb(X + mx + wave * 0.3, Y + my, X + dx + wave, Y + dy, 2, 2.5, BAND);
    r.pen.lay();
  }
  r.pen.ball(X, Y, 3.2, 3.4, BAND, 0.35, -0.5);
  r.pen.lay();
};
export const kid4: Cast = {
  wait: WAIT.kid4,
  bike: bike(0xf6643c, 0x7fd858), build: { ...build, back: 18, shoulders: 7.2, armR: [3.6, 3.3, 2.8], legR: [5.2, 3.6, 3], leg: 16, arm: 13, neck: 17 }, lean: 0.42,
  clothes: wear({ sleeve: skinTone(COCOA), trousers: SKY, shin: skinTone(COCOA), shoe: c(0xf6643c), sock: WHITE }, COCOA),
  pose: posing(BEANS, 0.42, { swing: 1.25, bounce: 0.8, shoulders: 1.5, tall: 2.5, knees: 1 }), scene: staging(BEANS, () => kid4), pins: grasps,
  body: (r, p) => {
    r.hips(SKY);
    top(r, SKY, [PAPER, SKY[0], PAPER], 1);
    r.pen.art(r.backX(0, p.front ? 0.42 : 0.6), r.backY(0, p.front ? 0.42 : 0.6), EIGHT, { 4: PAPER }, 0, 0, true);
    // Straps instead of sleeves.
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) r.pen.crease(r.backX(s * 1.25, -0.2) - k * s, r.backY(s * 1.25, -0.2), r.backX(s * 1.35, 0.4) - k * s, r.backY(s * 1.35, 0.4), k ? PAPER : SKY[0]);
    r.pen.lay();
  },
  head: (r, p) => {
    const x = headX(r);
    const y = headY(r);
    const back = Math.cos(p.turn) > 0;
    const o = spotX(0, p.turn);
    // A cloud, and it takes its time: it follows the head half a beat later.
    const lag = -p.side * 5 - o * 2.4;
    if (!back) {
      curls(r.pen, x + lag, y - 5, 16, 14, CLOUD);
      r.pen.lay();
    }
    skull(r, p, COCOA, back ? CLOUD : null, 1, -0.78, 0.4, { brow: CLOUD[0] }, 0.7);
    r.pen.lay();
    if (back) {
      curls(r.pen, x + lag, y - 4, 16, 15, CLOUD, 0.12);
      r.pen.lay();
    }
    // Where the band sits: on the forehead, askew, over both eyes, or held up on one side.
    const [mid, slope, wide] = ([[0.33, 0, 0.13], [0.16, 0.3, 0.13], [-0.16, 0.05, 0.24], [0.1, 0.5, 0.17]] as const)[p.own]!;
    // It presses in, and the hair comes out over it on both sides.
    globe(r.pen, x + lag * (back ? 0.6 : 0.3), y - 1.5, back ? 15 : 12.4, 12.4, p.turn, (_f, q, u) => (Math.abs(u - mid - q * slope) < wide ? BAND : null));
    if (!back) r.pen.shade(faceTone(COCOA), 1);
    r.pen.lay(back ? CLOUD[0] : undefined);
    if (back) knot(r, p, x + lag * 0.6 - spotX(-0.22, p.turn) * 14, y - 5.5);
  },
};

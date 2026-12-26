import type { PoseId } from '../../../rideout/Contract.ts';
import { AMBER, FAIR, INK, PAPER, ROSY, skinTone, type Rows, type Tone } from '../../Figure.ts';
import { TAU, clamp } from '../../../utils/Math.ts';
import type { Cast } from './Cast.ts';
import { arms, bicycle, legs, pose as set, put, stiff, type Bone, type Doll, type Frame } from './Doll.ts';
import { faceOn, noggin, spotX, spotZ } from './Globe.ts';
import { ADULT, CHROME, CITY_BIKE, COCOA, RX, WHITE, aside, behind, cloth, faceTone, headX, headY, skull, wear } from './Heads.ts';
import { MUSTARD, WICKER, rack, spot, tilt } from './Load.ts';
import { GLOW } from './Pen.ts';
import type { Pose, Rig } from './Rig.ts';
import { WAIT } from './Wait.ts';

/** The show of the ride-out: a girl with a loudspeaker, Nana and her dog, somebody in a hot dog, and the statue herself. */

/** Which drawing is being made: hair, ears and robes ask for it. */
let now: PoseId = 'ride';
let frame = 0;
const down = (): boolean => now === 'fall' || now === 'sit';
const side = (pose: PoseId): -1 | 1 => (pose.endsWith('L') ? -1 : 1);

/** One hand of a pose, `s` its side: how far out from its shoulder, how high, how far ahead. */
const reach = (p: Pose, s: -1 | 1, x: number, y: number, z: number): void => {
  if (s < 0) [p.left, p.lx, p.ly, p.lz] = [1, -x, y, z];
  else [p.right, p.rx, p.ry, p.rz] = [1, x, y, z];
};
const kick = (p: Pose, s: -1 | 1, x: number, y: number, shoe: Pose['shoeL'] = 'side'): void => {
  if (s < 0) [p.kickL, p.klx, p.kly, p.klz, p.shoeL] = [1, -x, y, 4, shoe];
  else [p.kickR, p.krx, p.kry, p.krz, p.shoeR] = [1, x, y, 4, shoe];
};
/** The bicycle on its side, its front wheel to the left (`s` = 1) or to the right. */
const lying = (p: Pose, s: -1 | 1, u: number, x: number, y = 0): void => {
  p.roll = -s * 1.02 * u;
  p.yaw = -s * 0.86 * u;
  // No further from them than it must: every empty column between the two costs room on the sheet.
  p.bx = x - Math.sign(x) * 9;
  p.by = y;
};

/**
 * Both hands on the grips, and both of them to be seen: at least `least` pixels outside his shoulders, the elbow out and up on the side where the grip is
 * close, the arm stretched where it is far. The grip goes with the hand.
 */
const clear = (r: Rig, p: Pose, least: number): void => {
  if (down()) return;
  const lean = now === 'leanL' ? -1 : now === 'leanR' ? 1 : 0;
  const high = now === 'wheel' || now === 'trick';
  for (const s of [-1, 1] as const) {
    const [sh, el, ha, g] = s < 0 ? [r.shL, r.elL, r.haL, r.gripL] : [r.shR, r.elR, r.haR, r.gripR];
    if ((s < 0 ? p.left : p.right) >= 0.5) {
      // The free end of the bars stays level with the other one.
      if (high) [g.X, g.Y] = [sh.X + s * least, sh.Y + 6];
      continue;
    }
    if (now !== 'ride' && now !== 'coast') {
      const x = s * Math.max(s * ha.X, s * sh.X + least);
      // On the back wheel the bars come up to his chest, and he hangs in his long arms.
      const y = high ? sh.Y + (now === 'trick' ? 6 : 5) : Math.max(ha.Y, sh.Y + 3);
      g.X += x - ha.X;
      g.Y += y - ha.Y;
      [ha.X, ha.Y] = [x, y];
      const far = Math.hypot(ha.X - sh.X, ha.Y - sh.Y);
      const out = clamp(13 - far * 0.42, 1.5, 8);
      // Never further out than the hand, or that would be gone behind it.
      el.X = s * Math.min(s * (sh.X + ha.X) * 0.5 + out * 0.9, s * ha.X - 2.5);
      el.Y = (sh.Y + ha.Y) / 2 + (high ? out * 0.7 : s === -lean ? -out * 0.6 : -out * 0.25);
    }
  }
  if (high) [r.stem.X, r.stem.Y] = [(r.gripL.X + r.gripR.X) / 2, (r.gripL.Y + r.gripR.Y) / 2 + 3];
};

/** Up there on the back wheel they look round at us, over the left shoulder, which comes along. Three quarters of a face, not more. */
const round3 = (p: Pose, mood: Pose['mood']): void => {
  p.turn = -2.4;
  p.twist = -0.4;
  p.shrug = -0.1;
  p.mood = mood;
};

/** Whoever looks round does so over a shoulder: in profile when somebody is beside him, never more than three quarters of a face over a back. */
const over = (p: Pose, pose: PoseId, n: number): void => {
  const s = side(pose);
  if (pose.startsWith('swing') && n < 2) p.turn = s * 2.05;
  if (pose.startsWith('hit')) p.turn = -s * (n ? 2.05 : 1.95);
  if (pose === 'cheer') p.turn = 2.3;
  if (pose === 'eat') p.turn = -2.3;
};

const NOTE: Rows = ['..aaa', '..a.a', '..a..', '..a..', 'aaa..', 'aaa..'];
const NOTES: Rows = ['..aaaaaa', '..a....a', '..a....a', 'aaa..aaa', 'aaa..aaa'];
const note = (r: Rig, x: number, y: number, c: number, two = false): void => {
  r.pen.art(r.cx + x, r.cy - y, two ? NOTES : NOTE, { a: c });
  r.pen.lay();
};

// ------------------------------------------------------------------ boom: a girl with a loudspeaker

/** Turquoise, from the bottom of the curls to where the sun is on them. */
const CURLS = [0x1c6472, 0x2a8f96, 0x4fc9be, 0x8cebd6, 0xd6fff0] as const;
const MINT: Tone = [CURLS[1], CURLS[2], CURLS[3]];
const BOX: Tone = [0xb03a78, 0xef5f9a, 0xffa3c4];
const STRAP = cloth(0x6a48a8);
const JACKET: Tone = [0xdc9a2c, 0xffcf3f, 0xffe884];
const JEANS = cloth(0x4a5f94);
const LOUD = [5, 7, 4, 8] as const;

/** A membrane with its chrome ring: `out` pixels it is pushed towards us. */
const cone = (dx: number, dy: number, q: number, out: number): number => {
  const d = Math.hypot(dx, dy);
  if (d > q) return -1;
  const lit = -dx - dy * 1.3;
  if (d > q - 1.3) return lit > 0 ? CHROME[2] : CHROME[1];
  if (d < q * 0.36 + out * 0.8) return lit > 0 ? 0xffe08a : JACKET[1];
  return lit < -2 ? (out ? 0x6d7bab : 0x5a6793) : 0x39446e;
};
const BOX_W = 21;
const BOX_H = 27;
/** The two membranes sit over each other, a small one and a big one: that is a loudspeaker to everybody. A single one in a square box is a camera, and two side by side are eyes. */
const speaker = (r: Rig, x: number, y: number, a: number, beat: number, lights: number): void => {
  const [w, h] = [BOX_W, BOX_H];
  r.pen.panel(x, y, w, h, a, (i, j) => {
    const [u, v] = [Math.min(i, w - 1 - i), Math.min(j, h - 1 - j)];
    if (u + v < 2) return -1;
    if (Math.min(u, v) < 2) return j < 2 || (i < 2 && j < h - 2) ? BOX[2] : j > h - 3 || i > w - 3 ? BOX[0] : BOX[1];
    const big = cone(i + 0.5 - 10.5, j + 0.5 - 17.6, 6.6 + beat * 0.4, beat);
    if (big >= 0) return big;
    const d = Math.hypot(i + 0.5 - 10.5, j + 0.5 - 8);
    if (d < 3) return d < 1.2 ? 0x8d9ac4 : d < 2.1 ? 0x39446e : i + j < 18 ? CHROME[2] : CHROME[1];
    // One row of lights from side to side, as long as the music is loud.
    if (j === 3 && i > 2 && i < 18 && i % 2) return (i - 1) / 2 <= LOUD[lights & 3]! ? (i > 12 ? 0xff7a90 : 0x7fe0b0) | GLOW : 0x39446e;
    return 0x232c4a;
  });
  r.pen.lay();
};
/** Which beat of the music it is: she steps on every one of them. */
const beatOf = (p: Pose): number => (now === 'coast' ? frame : now === 'ride' ? (Math.abs(Math.cos(p.crank)) > 0.9 ? 2 : Math.abs(Math.cos(p.crank)) > 0.5 ? 1 : 0) : frame & 1);

const boomBody = (r: Rig, p: Pose): void => {
  const { pen, neck, hip } = r;
  r.hips(JEANS);
  r.torso(JACKET, -1);
  if (p.front) {
    // It is open over a white shirt.
    pen.crease(neck.X - 1, neck.Y - 2, hip.X - 1, hip.Y - 2, WHITE[1], 3);
    pen.crease(neck.X - 3, neck.Y - 3, hip.X - 2, hip.Y - 2, JACKET[0]);
    pen.crease(neck.X + 3, neck.Y - 3, hip.X + 2, hip.Y - 2, JACKET[0]);
  }
  // A waistband, and a collar.
  pen.crease(r.backX(-1.8, 1), r.backY(-1.8, 1) + 2, r.backX(1.8, 1), r.backY(1.8, 1) + 2, JACKET[0], 2);
  pen.lay();
  if (p.front || now === 'fall') return;
  // On her back, with straps, like a rucksack. `p.own`: how far it has slipped off, to the right.
  const beat = beatOf(p);
  const a = Math.atan2(r.shR.Y - r.shL.Y, r.shR.X - r.shL.X) * 0.85 + p.own * 0.035;
  const x = r.backX(p.own * 0.05, 0.5) + p.own;
  const y = r.backY(0, 0.5) + 4 - (beat > 1 ? 1 : 0) - Math.abs(p.own) * 0.3;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  for (const e of [-1, 1]) {
    // Over the shoulder; and round the waist, where the end of it flutters.
    if (e * p.own <= 2) {
      pen.limb(x + e * 8 * c + 8 * s, y + e * 8 * s - 8 * c, r.backX(e * 0.86, 0) - e, r.backY(e * 0.86, 0) - 4, 1.8, 1.8, STRAP);
      pen.lay();
    }
    pen.limb(x + e * 10 * c - 8 * s, y + e * 10 * s + 8 * c, r.backX(e * 1.5, 1), r.backY(e * 1.5, 1) - 1, 1.2, 1.2, STRAP);
    pen.lay(-1);
  }
  speaker(r, x, y, a, beat, now === 'ride' ? frame >> 1 : frame + (now === 'leanR' ? 2 : 0));
};

/** Where the coils of a puff sit: away from the bobble that ties it, and across. By hand, or they would be a honeycomb, and that the eye of an insect. */
const COILS = [
  [2, 0, 3.4], [5.5, -3.6, 3.2], [5, 3.4, 3.2], [9, 0, 4], [9, -7, 2.9], [9.5, 6, 3.2], [12.4, -4, 3.4], [13, 3, 3.6], [6.2, -7.4, 1.9], [12.6, -9.4, 2.1], [16.4, -6.6, 2.1], [17, -1, 2.7], [16.6, 4.6, 2.2], [13.6, 8.8, 2.2], [7.6, 9.4, 1.9],
] as const;
/** Single curls that catch the light or lie in the shade: like a C, two pixels thick where it turns. */
const GLINTS = [[4.4, -3], [8, 3], [10.4, -5.4], [12.4, 0], [15.4, -3.4], [14.6, 5.6], [8.6, -1.4], [6, 6.4]] as const;
/**
 * An afro puff: it goes off out of its bobble like a firework, narrow at the root and broad at the end, coil by coil, light on its shoulder.
 * Never a plain ball, and never on top: two of those over a head are the ears of a mouse. They sit at the sides, as high as her ears. `a`: where it points, from straight up to the right.
 */
const puff = (pen: Rig['pen'], X: number, Y: number, s: number, a: number, wide: number, long: number): void => {
  const [C, S] = [Math.cos(a), Math.sin(a)];
  const at = (d: number, w: number): [number, number] => [X + d * long * S + w * wide * s * C, Y - d * long * C + w * wide * s * S];
  const spots = COILS.map(([d, w, q]) => [...at(d, w), (q + 0.5) ** 2] as const);
  const [mx, my] = at(9.5, 0);
  const shine = (x: number, y: number): number => (-0.6 * (x - mx) - 0.8 * (y - my)) / 9.5;
  // Coil by coil: looking at every pixel around her for the coil it is in takes ten times as long.
  for (const [p, q, d] of spots) {
    const far = Math.ceil(Math.sqrt(d));
    for (let y = Math.floor(q) - far + 0.5; y <= q + far; y++) for (let x = Math.floor(p) - far + 0.5; x <= p + far; x++) {
      if ((x - p) ** 2 + (y - q) ** 2 >= d) continue;
      const l = shine(x, y);
      pen.dot(x - 0.5, y - 0.5, CURLS[l > 0.52 ? 3 : l > -0.3 ? 2 : 1]!);
    }
  }
  for (const [d, w] of GLINTS) {
    const [x, y] = at(d, w).map(Math.floor) as [number, number];
    const l = shine(x, y);
    const [hi, lo] = l > 0.42 ? [4, 2] : l > -0.3 ? [3, 1] : [2, 0];
    for (const [i, j] of [[-1, 1], [-1, 0], [0, -1], [1, -1]] as const) pen.on(x + i, y + j, CURLS[hi]!);
    for (const [i, j] of [[0, 1], [1, 1], [2, 0]] as const) pen.on(x + i, y + j, CURLS[lo]!);
  }
};

type Swung = readonly [far: Bone, near: Bone];
/** Two legs next to each other, both to the right: first the far one, then the near one. Knee and foot of each. */
const swung = (r: Rig, p: Pose, [far, near]: Swung, f: Frame, shoe: Pose['shoeR'] = 'side'): void => {
  const { hipR, knR, ftR, hip } = r;
  const { X, Y } = hipR;
  for (const [q, dx] of [[far, 3], [near, -1]] as const) {
    hipR.X = hip.X + dx;
    hipR.Y = hip.Y + 1;
    put(r, knR, q[0], q[1], f);
    put(r, ftR, q[2], q[3], f);
    p.shoeR = shoe;
    r.leg(false, boom.clothes);
  }
  [hipR.X, hipR.Y] = [X, Y];
};

export const boom: Cast = {
  wait: WAIT.boom,
  bike: { ...CITY_BIKE, paint: cloth(0x7a4fc0), rim: WHITE, h: 3.2, grip: [18, 45, 34], seat: [30, 15] },
  build: { ...ADULT, back: 21, shoulders: 9.4, shoulderR: 5, waistR: 5.2, arm: 13.5, neck: 17 }, lean: 0.3, bob: 1.6,
  clothes: wear({ sleeve: JACKET, trousers: JEANS, shoe: WHITE, tab: 0xef5f9a }, COCOA),
  pins: (r, p) => clear(r, p, 13),
  // `own`: how far the loudspeaker has slipped off her back.
  pose: (p, pose, n) => {
    [now, frame] = [pose, n];
    const s = side(pose);
    if (pose === 'wheel') p.pitch *= 0.85;
    // The best place for a chorus.
    if (pose === 'wheel' && n === 2) round3(p, 'joy');
    over(p, pose, n);
    if (pose === 'trick') {
      // One fist up, and up again on every beat.
      p.kickL = p.kickR = 0;
      p.shoeL = p.shoeR = 'heel';
      reach(p, -1, n ? 19 : 18, n ? 11 : 23, -1);
      p.hipY += n ? -1 : 2.5;
      p.side = n ? 0.06 : -0.08;
      p.headY = n ? -2 : 1;
      p.turn = n ? 0.3 : -0.4;
    }
    if (pose === 'swingL' || pose === 'swingR') {
      // Like the last beat on a big drum: all the way up, and all the way down.
      if (n < 2) p.turn = s * 2.1;
      if (n === 0) {
        reach(p, s, 15, 23, -4);
        p.hipY += 4;
        p.side = -s * 0.14;
      } else if (n === 1) {
        reach(p, s, 23, 2, 2);
        p.mood = 'grin';
        p.side = s * 0.42;
        p.headY = -2;
      } else {
        reach(p, s, 13, -17, 6);
        p.side = s * 0.36;
        p.headY = -4;
      }
    }
    if (pose === 'hitL' || pose === 'hitR') {
      const o = -s as -1 | 1;
      if (n === 0) {
        // The box goes on where she was, she does not.
        p.roll = -s * 0.24;
        p.yaw = -s * 0.2;
        p.steer = s * 0.3;
        p.side = s * 0.56;
        p.shrug = s * 0.1;
        p.twist = s * 0.3;
        p.hipX = s * 5;
        p.hipY += 4;
        p.headX = s * 2;
        p.turn = -s * 1.95;
        p.own = -s * 8;
        reach(p, o, 19, 15, -2);
        p.openL = p.openR = true;
        kick(p, o, 17, -17);
      } else {
        // First of all: is it all right? One hand behind her, on the box.
        p.roll = s * 0.12;
        p.yaw = 0;
        p.side = -s * 0.14;
        p.shrug = 0;
        p.hipX = -s;
        p.hipY += 2;
        p.headX = 0;
        p.turn = -s * 1.9;
        p.mood = 'grit';
        p.own = -s * 2;
        reach(p, o, 7, -9, -12);
        p.kickL = p.kickR = 0;
        p.shoeL = p.shoeR = 'heel';
      }
    }
    if (pose === 'cheer') {
      reach(p, 1, n ? 15 : 9, n ? 17 : 24, -1);
      p.turn = 2.3;
      p.headY = n ? -2 : 1;
      p.side = n ? 0.1 : -0.06;
    }
    if (pose === 'eat') p.headY = n ? -1 : 0;
    if (pose === 'fall') {
      p.turn = Math.PI + [-0.9, -0.4, -0.35, -0.4][n]!;
      p.mood = (['oh', 'oh', 'wince', 'joy'] as const)[n]!;
      p.openL = p.openR = n > 0;
      if (n === 0) {
        // The box wants to get off, and takes her along.
        p.free = p.front = false;
        p.left = p.hipY = 0;
        p.pitch = 0.5;
        p.roll = -0.42;
        p.yaw = -0.4;
        p.steer = -0.5;
        p.turn = 2;
        p.side = 0.5;
        p.hipX = 9;
        p.hipY = 5;
        p.lean = -0.1;
        reach(p, 1, 17, 14, 0);
        p.openR = true;
        kick(p, -1, 9, -22);
        kick(p, 1, 19, -13);
      } else lying(p, 1, n === 1 ? 0.75 : 1, n === 1 ? -10 : -14, n === 1 ? 4 : 5);
    }
    if (pose === 'sit') {
      lying(p, 1, 1, -14, 5);
      p.turn = Math.PI - (n ? 0.3 : 0.5);
      p.side = n ? 0.12 : -0.06;
      p.mood = n ? 'bliss' : 'joy';
    }
  },
  scene: (r, p, pose, n) => {
    if (!down() || (pose === 'fall' && n === 0)) return false;
    bicycle(r, false);
    const box = (x: number, y: number, a: number, beat: number, l = 0): void => speaker(r, r.cx + x, r.cy - y, a, beat, l);
    const rings = (x: number, y: number): void => {
      for (const [k, c] of [[-1.2, 0xffe08a], [-0.72, 0xffa3c4], [0.72, 0xffa3c4], [1.2, 0xffe08a]] as const) {
        const [u, w] = [Math.sin(k), Math.cos(k)];
        for (let q = 25; q < 32; q++) for (let i = 0; i < 2; i++) r.pen.dot(Math.round(r.cx + x + u * q) + i, Math.round(r.cy - y - w * q), c);
      }
      r.pen.lay();
    };
    if (pose === 'fall' && n === 1) {
      // It lands first, the right way up, as it always does. And there she comes, with her heels tucked in.
      box(18, 10, -0.05, 0);
      set(r, p, { hips: [15, 45], neck: [12, 63], head: [13, 80], wide: [4.6, 0.6, 7.8, 1], armL: [-4, 70, -12, 81], armR: [27, 66, 35, 78] });
      boomBody(r, p);
      arms(r, boom.clothes);
      boom.head(r, p);
      swung(r, p, [[31, 45, 24, 33], [27, 41, 16, 31]], {}, 'side');
      return true;
    }
    if (pose === 'fall' && n === 2) {
      // Boom.
      box(17, 9, 0, 3, 2);
      set(r, p, { hips: [16, 22], neck: [12, 38], head: [11, 53], wide: [5, 0, 8.4, 0], armL: [-2, 43, -8, 53], armR: [27, 43, 33, 54] });
      boomBody(r, p);
      swung(r, p, [[33, 27, 42, 32], [31, 22, 40, 22]], {});
      arms(r, boom.clothes);
      boom.head(r, p);
      rings(17, 9);
      return true;
    }
    // Quite comfortable. The music goes on: she nods, and her feet keep the beat.
    const beat = pose === 'fall' ? 1 : n;
    box(17, 10, 0, beat ? 2 : 0, n);
    set(r, p, {
      hips: [16, 25], neck: [pose === 'fall' ? 14 : 13, 42], head: pose === 'fall' ? [13, 59] : beat ? [15, 57] : [11, 59], wide: [5, 0, 8.4, 0],
      armL: pose === 'fall' ? [0, 47, -7, 58] : [-1, 32, 5, 24], armR: pose === 'fall' ? [28, 46, 34, 58] : [28, 34, 33, 26],
    });
    boomBody(r, p);
    if (pose === 'sit') r.arm(false, boom.clothes, JACKET[0]);
    swung(r, p, beat ? [[32, 23, 37, 5], [29, 20, 34, 9]] : [[32, 23, 38, 9], [29, 20, 32, 4]], {});
    if (pose === 'sit') r.arm(true, boom.clothes, JACKET[0]);
    else arms(r, boom.clothes);
    boom.head(r, p);
    note(r, beat ? 42 : 39, beat ? 52 : 62, beat ? 0x7fe0b0 : 0xffa3c4, !beat);
    note(r, beat ? -24 : -28, beat ? 62 : 50, 0xffe08a);
    return true;
  },
  body: boomBody,
  extra: (r) => {
    if (now === 'fall') speaker(r, r.cx - 12, r.cy - 82, -0.5, 1, 0);
    if (now === 'trick') note(r, frame ? 34 : 32, frame ? 96 : 86, frame ? 0xffe08a : 0x7fe0b0, frame > 0);
    if (now === 'wheel' && frame > 1) {
      note(r, -31, 104, 0xffe08a, true);
      note(r, -34, 88, 0x7fe0b0);
    }
  },
  head: (r, p) => {
    const { pen } = r;
    const x = headX(r);
    const y = headY(r);
    const o = spotX(0, p.turn);
    const back = Math.cos(p.turn) > 0;
    const hit = now.startsWith('hit') && !frame;
    // Her hair comes half a beat after the head: still up when that goes down, and wide when it comes up again.
    const up = now === 'ride' ? -Math.cos(p.crank * 2 - 0.9) * 1.2 : now === 'fall' ? [2, 4, -3, 1][frame]! : hit ? 2.5 : now === 'cheer' ? (frame ? -1 : 2) : 0;
    const drift = hit ? -side(now) * 3 : 0;
    const flat = Math.max(0.7, Math.abs(Math.cos(p.turn)));
    const [C, S] = [Math.cos(p.side * 0.6), Math.sin(p.side * 0.6)];
    /** A spot above her head, `u` to the right and `v` up, which goes along when she leans. */
    const above = (u: number, v: number): [number, number] => [x - o * 2 + u * C + v * S, y + u * S - v * C];
    const puffs = (): void => {
      for (const s of [-1, 1]) {
        const [X, Y] = above(s * 9 * flat, 1.6);
        // The band at its root, most of it under the hair: two whole ones would look at us like a pair of eyes.
        for (const e of [-1, 1]) pen.ball(X - s * 0.6, Y + e * 1.6, 1.9, 1.8, STRAP);
        pen.lay();
        puff(pen, X + s * 0.8, Y, s, s * (1.42 - up * 0.07) + p.side * 0.6 + drift * 0.08, 1.08 - up * 0.03, 0.86 + up * 0.03);
        pen.lay();
      }
    };
    if (!back) puffs();
    skull(r, p, COCOA, MINT, 0, back ? -0.86 : -0.74, 0.42, { brow: 0x2f1c24, lash: true, ring: 0xffd23f }, 0.6);
    if (back) {
      // Combed tight, from a parting that goes zig-zag up to the bobbles, with one broad light over it.
      const m = x - o * 9;
      for (const s of [-1, 1]) {
        // Every strand runs from the parting out to the band.
        for (const [k, c] of [[-7, CURLS[3]], [-3, CURLS[1]], [1, CURLS[3]], [5, CURLS[1]]] as const) pen.crease(m + s * 2, y + k, x + s * 8 - o * 2, y - 1.6 + k * 0.25, c);
      }
      const scalp = faceTone(COCOA)[0];
      for (const [i, j] of [[0, -10], [0, -9], [1, -8], [1, -7], [0, -6], [0, -5], [-1, -4], [-1, -3], [0, -2], [0, -1]] as const) pen.on(m + i, y + j, scalp);
    } else {
      // Pulled back tightly: every strand starts at the hairline and runs to its band, and the light lies across them.
      const mid = x + o * 5;
      pen.crease(mid, y - 5, mid - o * 2, y - 11, CURLS[0]);
      for (const s of [-1, 1]) {
        const X = x + s * 8 - o * 2;
        for (const [k, c] of [[1.2, MINT[1]], [2.6, MINT[0]], [4, MINT[1]], [5.4, MINT[2]], [6.8, MINT[0]], [8.2, MINT[1]]] as const) pen.crease(mid + s * k, y - 5 + k * 0.12, X, y - 10, c);
        pen.on(mid + s * 3.6, y - 8, CURLS[4]);
        pen.on(mid + s * 4.6, y - 8, CURLS[4]);
        // The fine ones never stay where they were combed: at the forehead and at the temples.
        for (const [i, j] of [[1.6, -5], [2.6, -4], [6, -4]] as const) pen.on(mid + s * i, y + j, CURLS[1]);
        if (s * o > 0.15) continue;
        const t = x + s * 9.4 + o * 0.6;
        for (const [i, j] of [[0, -3], [0, -2], [-1, -1], [-1, 0], [0, 1]] as const) pen.on(t + s * i, y + j, CURLS[1]);
      }
    }
    pen.lay();
    if (back) puffs();
  },
};

// ------------------------------------------------------------------ nana: a white bun, a cardigan, a dog in the basket

const LILAC = cloth(0xb48ad6);
const PLAID = cloth(0x3f8f94);
const SNOW: Tone = [0xa9b0cc, 0xe0e4f0, 0xffffff];
const DOG: Tone = [0xc9a47c, 0xf0dcb8, 0xfff8e8];
const EAR: Tone = [0x6a4030, 0x9a6040, 0xb87a50];
const HOSE = cloth(0xd9a37c);

/** How his ears are: hanging, in the wind, or up. */
type Ears = -1 | 0 | 1 | 2;
type DogLook = 'calm' | 'scared' | 'glad' | 'bark' | 'stern';
/** From behind: two ears, the back of a head, and the wind. */
const dogBack = (r: Rig, x: number, y: number, ears: readonly [Ears, Ears]): void => {
  const { pen } = r;
  [-1, 1].forEach((s, i) => {
    const e = ears[i]!;
    pen.limb(x + s * 4.6, y - 5, x + s * (e < 0 ? 7 : e > 1 ? 7 : 10.5), y - 5 + (e < 0 ? 6 : e === 0 ? 1.5 : e === 1 ? -3 : -9), 2.4, 2.8, EAR);
    pen.lay();
  });
  pen.ball(x, y - 1, 6.6, 6.6, DOG);
  for (const [i, j] of [[-3, -5], [-2, -5], [-1, -4], [-3, -4], [-2, -4], [-4, -4], [-3, -3], [-4, -3]] as const) pen.on(x + i, y + j, EAR[1]);
  pen.lay();
};
/** He looks at us, or `s` to one side. */
const dogFace = (r: Rig, x: number, y: number, look: DogLook, s = 0, wind: Ears | readonly [Ears, Ears] = look === 'scared' ? 2 : 0): void => {
  const { pen } = r;
  const X = Math.round(x);
  const Y = Math.round(y);
  for (const e of [-1, 1]) {
    const ears = typeof wind === 'number' ? wind : wind[e < 0 ? 0 : 1];
    pen.limb(X + e * 5.4, Y - 5, X + e * (ears < 0 ? 8 : ears > 1 ? 8 : 11), Y - 5 + (ears < 0 ? 7 : ears === 0 ? 3 : ears === 1 ? -3 : -9), 2.5, 2.8, EAR);
    pen.lay();
  }
  pen.ball(X, Y - 2, 7.4, 7, DOG);
  // A patch over one eye.
  for (let j = -7; j < 0; j++) for (let i = 1; i < 6; i++) if (Math.hypot(i - 3 - s, j + 4) < 3.2) pen.on(X + i, Y + j, EAR[1]);
  pen.lay();
  const m = X + s * 3;
  if (look === 'bark') {
    pen.ball(m, Y + 1.5, 4, 4.4, [DOG[0], DOG[2], DOG[2]]);
    pen.lay(-1);
    for (let j = 0; j < 4; j++) for (let i = -2; i < 2; i++) if (j < 3 || (i > -2 && i < 1)) pen.dot(m + i, Y + 1 + j, 0x5a3634);
    pen.lay(-1);
  } else {
    pen.ball(m, Y + 0.5, 3.8, 2.8, [DOG[0], DOG[2], DOG[2]]);
    pen.lay(-1);
  }
  for (const e of [-1, 1]) {
    const q = m + e * 3 - (e > 0 ? 1 : 0);
    if (look === 'glad') for (const [i, j] of [[-1, 0], [0, -1], [1, 0]] as const) pen.dot(q + i, Y - 4 + j, INK);
    else for (let j = 0; j < 3; j++) pen.dot(q, Y - 5 + j, INK);
    if (look === 'stern') pen.dot(q - e, Y - 6, EAR[0]);
    if (look === 'scared') pen.dot(q, Y - 8, EAR[0]);
  }
  for (let i = -1; i < 1; i++) pen.dot(m + i, Y - 2, INK);
  pen.dot(m - 1, Y - 1, INK);
  pen.dot(m, Y - 1, INK);
  if (look !== 'bark') for (const [i, j] of look === 'glad' ? [[-2, 1], [-1, 2], [0, 2], [1, 1]] : [[-1, 1], [0, 1]]) pen.dot(m + i!, Y + j!, 0x7a4a3c);
  pen.lay(-1);
};
/** In his basket he is a small dog. `ears`: hanging, in the wind, or up. */
const pup = (r: Rig, x: number, y: number, look: DogLook, s: number, ears: readonly [Ears, Ears]): void => {
  const { pen } = r;
  const [X, Y] = [Math.round(x), Math.round(y)];
  for (const [i, e] of [[0, -1], [1, 1]] as const) {
    const q = ears[i]!;
    pen.limb(X + e * 4, Y - 3, X + e * (q < 0 ? 6 : q > 1 ? 6 : 8.6), Y - 3 + (q < 0 ? 5 : q === 0 ? 2.4 : q === 1 ? -2 : -7), 2, 2.2, EAR);
    pen.lay();
  }
  pen.ball(X, Y - 1, 5.9, 5.6, DOG);
  for (let j = -5; j < 1; j++) for (let i = 1; i < 5; i++) if (Math.hypot(i - 2.4 - s, j + 2.6) < 2.6) pen.on(X + i, Y + j, EAR[1]);
  pen.lay();
  const m = X + s * 2;
  pen.ball(m, Y + 1.4, 3.1, look === 'bark' ? 3.4 : 2.2, [DOG[0], DOG[2], DOG[2]]);
  pen.lay(-1);
  for (const e of [-1, 1]) {
    const q = m + e * 2.5 - 0.5;
    if (look === 'glad') for (const [i, j] of [[-1, 0], [0, -1], [1, 0]] as const) pen.dot(q + i, Y - 2 + j, INK);
    else for (let j = 0; j < 2; j++) pen.dot(q, Y - 3 + j, INK);
    if (look === 'stern') pen.dot(q - e, Y - 4, EAR[0]);
    if (look === 'scared') pen.dot(q, Y - 5, EAR[0]);
  }
  for (let i = -1; i < 1; i++) pen.dot(m + i, Y, INK);
  if (look === 'bark') for (let i = -1; i < 1; i++) for (let j = 2; j < 4; j++) pen.dot(m + i, Y + j, 0x5a3634);
  else for (const [i, j] of look === 'glad' ? [[-2, 1], [-1, 2], [0, 2], [1, 1]] : [[-1, 2], [0, 2]]) pen.dot(m + i!, Y + j!, 0x7a4a3c);
  pen.lay(-1);
};
/** Her skirt while she rides: down to the knee, up and down with it, and never in the way of a calf. */
const lap = (r: Rig): void => {
  const { pen, hipL, hipR, knL, knR, hip } = r;
  const hem = (kn: typeof hipL, hp: typeof hipL, s: number): [number, number] => [s * Math.max(s * kn.X + 1.6, s * hp.X + 3), Math.max(kn.Y + 1.5, hp.Y + 6)];
  const [lx, ly] = hem(knL, hipL, -1);
  const [rx, ry] = hem(knR, hipR, 1);
  pen.trunk(hipL.X, hipL.Y - 1, hipR.X, hipR.Y - 1, rx, ry, lx, ly, 6, 2.6, PLAID, -0.5, 0.45);
  pen.crease(lx - 3, ly + 0.5, rx + 3, ry + 0.5, PLAID[2]);
  for (const u of [-0.6, 0.6]) pen.crease(hip.X + u * 7, hip.Y + 1, (lx + rx) / 2 + (u * (rx - lx)) / 1.6, (ly + ry) / 2 + 2, PLAID[0]);
  pen.lay();
};
/** All of him, sitting or about to jump. (`x`, `y`): the ground between his paws. */
const wholeDog = (r: Rig, x: number, y: number, look: DogLook, s = 0, wag = 1, hop = 0): void => {
  const { pen } = r;
  const X = r.cx + x;
  const Y = r.cy - y;
  pen.limb(X - s * 5 - (s ? 0 : 5), Y - 5, X - (s || 1) * 11, Y - 9 - wag * 3, 1.8, 1.3, DOG);
  pen.lay();
  pen.trunk(X - 3, Y - 10, X + 3, Y - 10, X + 4, Y - 4, X - 4, Y - 4, 3, 3.4, DOG);
  pen.lay();
  for (const e of [-1, 1]) {
    pen.limb(X + e * 3, Y - 6, X + e * (3 + hop) + s * hop * 2, Y - 1.6 + hop * 0.6, 1.9, 2, DOG);
    pen.lay();
  }
  pen.limb(X - 4, Y - 11, X + 4, Y - 11, 1.2, 1.2, cloth(0xc0453f));
  pen.lay(-1);
  dogFace(r, X + s * 2, Y - 17 - hop, look, s, look === 'bark' ? 1 : look === 'scared' ? 2 : 0);
};
/** Small enough for her calves to go up and down on both sides of it. Upside down it is a stool. */
const basket = (r: Rig, x: number, y: number, a: number, over = false): void => {
  const [w, h] = over ? [24, 14] : [16, 10];
  r.pen.panel(x, y, w, h, a, (i, J) => {
    const j = over ? h - 1 - J : J;
    const in_ = Math.floor(j / 5);
    if (i < in_ || i >= w - in_) return -1;
    const lit = i < w * 0.2 ? 2 : i > w * 0.74 ? 0 : 1;
    if (j < 3) return WICKER[lit ? 2 : 1]!;
    return (Math.floor(i / 3) + Math.floor(j / 2)) & 1 ? WICKER[lit]! : WICKER[Math.max(0, lit - 1)]!;
  });
  r.pen.lay();
};
/** The skirt of somebody who is not on her saddle: as wide as the air under it. */
const skirt = (r: Rig, x: number, y: number, wide: number, blow = 0): void => {
  const { pen, hipL, hipR } = r;
  const Y = r.cy - y;
  pen.trunk(hipL.X, hipL.Y - 3, hipR.X, hipR.Y - 3, r.cx + x + wide + blow, Y - 2, r.cx + x - wide + blow, Y - 2, 3.4, 2, PLAID);
  for (const u of [-0.55, 0, 0.55]) pen.crease(r.hip.X + u * 6, r.hip.Y, r.cx + x + u * wide * 1.2 + blow, Y, PLAID[0]);
  pen.crease(r.cx + x - wide - 3 + blow, Y - 3, r.cx + x + wide + 3 + blow, Y - 3, PLAID[2]);
  pen.lay();
};
const cardigan = (r: Rig, p: Pose, hem = 7): void => {
  r.torso(LILAC, hem - 4);
  r.pen.crease(r.backX(-1.8, 1), r.backY(-1.8, 1) + hem, r.backX(1.8, 1), r.backY(1.8, 1) + hem, LILAC[0], 2);
  if (p.front) {
    r.pen.crease(r.neck.X, r.neck.Y - 2, r.hip.X, r.hip.Y + 6, LILAC[0]);
    for (const w of [0.3, 0.65, 1]) r.pen.on(r.backX(0, w) + 2, r.backY(0, w), PAPER);
  } else {
    // Knitted, one can see.
    for (const u of [-0.9, 0, 0.9]) r.pen.crease(r.backX(u, 0.15), r.backY(u, 0.15), r.backX(u, 1), r.backY(u, 1) + 4, LILAC[0]);
  }
  r.pen.lay();
  r.pen.trunk(r.neck.X - 4, r.neck.Y - 4, r.neck.X + 4, r.neck.Y - 4, r.neck.X + 5, r.neck.Y - 2, r.neck.X - 5, r.neck.Y - 2, 1.8, 1.8, WHITE);
  r.pen.lay(LILAC[0]);
};
export const nana: Cast = {
  wait: WAIT.nana,
  bike: { ...CITY_BIKE, paint: cloth(0xc0453f), rim: WHITE, grip: [15, 48, 31], seat: [33, 13] },
  build: { ...ADULT, sits: true, back: 20, hips: 5.4, hipR: 6.4, shoulders: 8, shoulderR: 5.2, waistR: 6, arm: 11.5, legR: [5, 4, 2.9], neck: 15.5 }, lean: 0.06, bob: 1, lamp: false,
  clothes: wear({ sleeve: LILAC, trousers: PLAID, shin: HOSE, sock: HOSE, shoe: cloth(0x7a4a3c) }, ROSY),
  // Over the other shoulder, as they do it in Forest Hills.
  holds: (pose, n) => (n === 2 && pose.startsWith('swing') ? { k: 0 } : null),
  pins: (r, p) => clear(r, p, 12),
  pose: (p, pose, n) => {
    [now, frame] = [pose, n];
    const s = side(pose);
    if (pose === 'wheel') p.pitch *= 0.8;
    // They need not know this at home.
    if (pose === 'wheel' && n === 2) round3(p, 'grin');
    over(p, pose, n);
    if (pose === 'trick') {
      // A lady keeps it low, and waves to the people on the pavement.
      p.kickL = p.kickR = 0;
      p.shoeL = p.shoeR = 'heel';
      p.pitch = 0.3;
      p.roll = 0;
      p.side = n ? 0.03 : -0.03;
      p.turn = -2.05;
      p.mood = 'grin';
      reach(p, -1, n ? 18 : 11, n ? 14 : 20, -2);
      p.openL = true;
    }
    if (pose === 'swingL' || pose === 'swingR') {
      if (n === 0) {
        // She means it: from further back than anybody else.
        reach(p, s, 23, 13, -12);
        p.side = -s * 0.36;
        p.twist = s * 0.5;
        p.hipX = -s * 4;
        p.hipY += 2;
        p.roll = s * 0.16;
      } else if (n === 1) {
        reach(p, s, 23, 4, 2);
        p.hipY += 6;
        p.side = s * 0.4;
        p.hipX = s * 3;
        p.roll = -s * 0.2;
      } else {
        reach(p, s, -25, 7, -10);
        p.hipY += 5;
        p.side = -s * 0.16;
        p.twist = -s * 0.8;
        p.turn = s * 2.1;
        p.mood = 'grin';
      }
    }
    if (pose === 'hitL' || pose === 'hitR') {
      const o = -s as -1 | 1;
      if (n === 0) reach(p, o, -3, 22, -6);
      else {
        // One does not do that, young man: her open hand, all five of it.
        p.roll = -s * 0.1;
        p.yaw = 0;
        p.side = -s * 0.1;
        p.shrug = 0;
        p.hipX = 0;
        p.headX = p.headY = 0;
        p.turn = -s * 2.05;
        p.mood = 'angry';
        reach(p, o, 15, 15, -4);
        if (o < 0) p.openL = true;
        else p.openR = true;
        p.kickL = p.kickR = 0;
        p.shoeL = p.shoeR = 'heel';
      }
    }
    if (pose === 'cheer') reach(p, 1, n ? 17 : 10, n ? 17 : 22, -1);
    if (pose === 'fall') {
      p.front = n > 0;
      p.turn = [2.5, Math.PI - 0.35, Math.PI + 0.25, Math.PI][n]!;
      p.mood = (['cool', 'bliss', 'calm', 'joy'] as const)[n]!;
      p.openL = p.openR = n > 0;
      p.side = 0;
      lying(p, 1, [0.3, 0.8, 1, 1][n]!, [-8, -14, -20, -20][n]!, [0, 3, 6, 6][n]!);
    }
    if (pose === 'sit') {
      p.turn = Math.PI + 0.3;
      p.mood = 'angry';
      p.side = 0;
      lying(p, 1, 1, -14, 6);
    }
  },
  scene: (r, p, pose, n) => {
    if (!down()) return false;
    const k = nana.clothes;
    bicycle(r, false);
    if (pose === 'fall' && n === 0) {
      // Off she steps, while it is still going over.
      const at = rack(r, 26, 6, CHROME);
      const b = tilt(p);
      dogBack(r, at.X - b * 9, at.Y - 12, [2, 2]);
      basket(r, at.X, at.Y, b);
      set(r, p, { hips: [13, 35], neck: [13, 52], head: [13, 67], armL: [-1, 46, -9, 41], armR: [25, 44, 29, 34], legL: [8, 24, 4, 14], legR: [20, 20, 22, 5], shoes: ['heel', 'heel'] });
      legs(r, k);
      skirt(r, 14, 15, 11, 2);
      cardigan(r, p, 3);
      arms(r, k);
      nana.head(r, p);
      return true;
    }
    if (pose === 'fall' && n === 1) {
      // The cardigan and the skirt do the rest.
      const at = rack(r, 26, 6, CHROME);
      basket(r, at.X, at.Y, tilt(p));
      // With a body under him. A head over two paws alone would be the flag of a pirate.
      wholeDog(r, -24, 29, 'glad', 0, 1, 1);
      set(r, p, { hips: [15, 46], neck: [15, 63], head: [14, 78], armL: [2, 63, -7, 70], armR: [28, 63, 37, 70], legL: [12, 34, 12, 22], legR: [18, 34, 18, 20], shoes: ['toe', 'toe'] });
      legs(r, k);
      skirt(r, 15, 31, 19);
      cardigan(r, p, 3);
      arms(r, k);
      nana.head(r, p);
      return true;
    }
    if (pose === 'fall' && n === 2) {
      wholeDog(r, -18, 4, 'scared', 0, 1, 2);
      set(r, p, { hips: [14, 18], neck: [14, 34], head: [14, 48], armL: [0, 36, -11, 40], armR: [28, 36, 39, 40], legL: [7, 14, 10, 3], legR: [21, 14, 18, 3], shoes: ['toe', 'toe'] });
      legs(r, k);
      skirt(r, 14, 9, 13);
      cardigan(r, p, 2);
      arms(r, k);
      nana.head(r, p);
      return true;
    }
    if (pose === 'fall') {
      // Ten points.
      wholeDog(r, -14, 0, 'glad', 0, 1);
      set(r, p, { hips: [14, 32], neck: [14, 50], head: [14, 64], armL: [0, 60, -7, 72], armR: [28, 60, 35, 72], legL: [10, 14, 10, 3], legR: [18, 14, 18, 3], shoes: ['toe', 'toe'] });
      legs(r, k);
      skirt(r, 14, 14, 11);
      cardigan(r, p, 3);
      arms(r, k);
      nana.head(r, p);
      return true;
    }
    // Her chair is the basket. Fists on her hips, chin up, one foot tapping: she can wait. So can he.
    basket(r, r.cx + 16, r.cy - 7, 0, true);
    set(r, p, {
      hips: [16, 25], neck: [16, 42], head: [15, n ? 58 : 57], wide: [5.6, 0, 9, 0], armL: [-7, 35, 4, 26], armR: [39, 35, 28, 26],
      legL: [17, 14, 20, 2], legR: [25, 14, 30, n ? 6 : 2], shoes: ['side', 'side'],
    });
    legs(r, k);
    skirt(r, 16, 13, 13);
    cardigan(r, p, 2);
    arms(r, k);
    nana.head(r, p);
    wholeDog(r, -14, 0, 'stern', 0, n ? 1 : -1);
    return true;
  },
  body: (r, p) => {
    lap(r);
    cardigan(r, p, 4);
  },
  load: (r, p) => {
    const at = rack(r, 21, 5, CHROME);
    const { X, Y } = at;
    const k = tilt(p) * 0.8;
    const s = side(now);
    const hit = now === 'hitL' || now === 'hitR';
    const swing = now === 'swingL' || now === 'swingR';
    // He keeps an eye on whoever comes from behind.
    const flap = Math.sin(p.crank) > 0 ? 1 : 0;
    const ears: readonly [Ears, Ears] = now === 'ride' ? [flap, (1 - flap) as Ears] : now === 'coast' ? [1, 1] : now === 'leanL' ? [-1, 1] : now === 'leanR' ? [1, -1] : now === 'wheel' && frame > 1 ? [2, 2] : [1, 1];
    if (hit) pup(r, X - k * 10 + (frame ? 0 : -s * 3), Y - (frame ? 10 : 19), frame ? 'bark' : 'scared', frame ? -s : 0, frame ? [1, 1] : [2, 2]);
    else if (now === 'cheer' || now === 'trick') pup(r, X, Y - 10 - (frame ? 0 : 2), 'glad', 0, frame ? [0, 0] : [1, 1]);
    else if (now === 'eat') pup(r, X, Y - 10, frame ? 'glad' : 'stern', -1, frame ? [0, 0] : [1, 1]);
    else if (swing) pup(r, X - k * 9, Y - 10, (['stern', 'scared', 'glad'] as const)[frame]!, frame ? 0 : s, frame === 1 ? [2, 2] : [0, 0]);
    else pup(r, X - k * 9, Y - 10 - (now === 'ride' && Math.cos(p.crank * 2) > 0.5 ? 1 : 0), now === 'wheel' && frame > 1 ? 'glad' : 'calm', now === 'wait' ? (frame ? -1 : 1) : 0, ears);
    basket(r, X, Y, k);
    if (now !== 'wheel' && !(hit && !frame)) {
      for (const e of [-1, 1]) r.pen.ball(X + e * 3.4 - k * 5, Y - 4.5 + e * 4 * k, 1.8, 1.7, DOG);
      r.pen.lay();
    }
  },
  extra: (r) => {
    if (now.startsWith('swing') && frame === 2) r.arm(now === 'swingL', nana.clothes, LILAC[0]);
  },
  head: (r, p) => {
    const x = headX(r);
    const y = headY(r);
    const { pen } = r;
    // In the moment of a hit her spectacles are quicker than she is.
    skull(r, p, ROSY, SNOW, 0, Math.cos(p.turn) > 0 ? -0.98 : -0.8, 0.4, { brow: 0x9a93a8, glasses: 0x6a4a8a, jump: now.startsWith('hit') && !frame ? 3 : 0, lines: true }, 0.68);
    // White hair, combed back in waves.
    for (const lon of [-0.9, -0.3, 0.3, 0.9]) if (behind(lon, p) > 0.25) pen.crease(x + aside(lon, p) * 6, y - 9, x + aside(lon, p) * 11, y + 5, SNOW[0]);
    if (Math.cos(p.turn) < 0) for (const s of [-1, 1]) pen.crease(x + spotX(0, p.turn) * 3 + s * 2, y - 7, x + s * 9, y - 4, SNOW[0]);
    pen.lay();
    // The bun squashes when the road is bumpy.
    const up = now === 'ride' ? Math.sin(p.crank * 2) * 0.8 : now === 'fall' ? [1, 3, -2.4, 0][frame]! : now.startsWith('hit') && !frame ? 2.4 : 0;
    const X = x - p.side * 6 - spotX(0, p.turn) * 4;
    pen.ball(X, y - 13 - up, 6.8 - up * 0.5, 5.8 + up * 0.5, SNOW);
    pen.crease(X - 4, y - 12 - up, X, y - 10 - up, SNOW[0]);
    pen.crease(X, y - 10 - up, X + 4, y - 13 - up, SNOW[0]);
    pen.crease(X - 2, y - 16 - up, X + 2, y - 15 - up, SNOW[0]);
    pen.lay();
    // A knitting needle holds it.
    pen.limb(X - 9, y - 17 - up, X + 9, y - 10 - up, 0.8, 0.8, PLAID);
    pen.ball(X - 9, y - 17 - up, 1.8, 1.8, BOX);
    pen.lay(-1);
  },
};

// ------------------------------------------------------------------ hotdog: somebody in a hot dog

const BUN: Tone = [0xc07a34, 0xeaaa58, 0xffd596];
const SAUSAGE: Tone = [0x9c3a2c, 0xd65a3c, 0xf58a5c];
const TIGHTS = cloth(0xb8443a);

/** Half a roll, a sausage and another half, bent like a banana: from one end over the middle to the other, on the canvas. */
interface Bow { readonly ax: number; readonly ay: number; readonly mx: number; readonly my: number; readonly bx: number; readonly by: number; readonly fat?: number }
const along = (b: Bow, t: number, out = 0): [number, number] => {
  const u = 1 - t;
  const x = u * u * b.ax + 2 * u * t * b.mx + t * t * b.bx;
  const y = u * u * b.ay + 2 * u * t * b.my + t * t * b.by;
  const dx = u * (b.mx - b.ax) + t * (b.bx - b.mx);
  const dy = u * (b.my - b.ay) + t * (b.by - b.my);
  const l = Math.hypot(dx, dy) || 1;
  return [x - (dy / l) * out, y + (dx / l) * out];
};
const STEPS = 24;
/** One long round thing that follows the curve, lit as one piece. */
const round = (r: Rig, b: Bow, t0: number, t1: number, out: number, ra: number, t: Tone, hi: number): void => {
  const at = Array.from({ length: STEPS + 1 }, (_, i) => along(b, t0 + ((t1 - t0) * i) / STEPS, out));
  const X = at.map((q) => q[0]);
  const Y = at.map((q) => q[1]);
  for (let y = Math.floor(Math.min(...Y) - ra); y <= Math.max(...Y) + ra; y++) {
    for (let x = Math.floor(Math.min(...X) - ra); x <= Math.max(...X) + ra; x++) {
      let best = ra * ra;
      let [ex, ey] = [0, 0];
      for (let i = 0; i < STEPS; i++) {
        const dx = X[i + 1]! - X[i]!;
        const dy = Y[i + 1]! - Y[i]!;
        const px = x + 0.5 - X[i]!;
        const py = y + 0.5 - Y[i]!;
        const u = clamp((px * dx + py * dy) / (dx * dx + dy * dy || 1e-6), 0, 1);
        const d = (px - dx * u) ** 2 + (py - dy * u) ** 2;
        if (d < best) [best, ex, ey] = [d, px - dx * u, py - dy * u];
      }
      if (best >= ra * ra) continue;
      const lit = (-0.55 * ex - 0.83 * ey) / ra;
      r.pen.dot(x, y, lit > hi ? t[2] : lit < -0.45 ? t[0] : t[1]);
    }
  }
};
const half = (r: Rig, b: Bow, s: -1 | 1): void => {
  const f = b.fat ?? 1;
  round(r, b, 0.06, 0.88, s * 8 * f, 8.4 * f, BUN, 0.45);
  // Sesame.
  for (const [t, o] of [[0.16, 13], [0.34, 14], [0.52, 12.6], [0.7, 14], [0.84, 12.6]] as const) {
    const [x, y] = along(b, t, s * o * f);
    r.pen.on(x, y, 0xfff0cc);
    r.pen.on(x + 1, y, 0xfff0cc);
  }
  r.pen.lay();
};
const wiener = (r: Rig, b: Bow, from: number, to: number): void => {
  const f = b.fat ?? 1;
  round(r, b, 0, 1, 0, 7.8 * f, SAUSAGE, 0.5);
  if (to > from) {
    // One long squirt of mustard.
    const n = Math.round(46 * (to - from));
    for (let i = 0; i <= n; i++) {
      const t = from + ((to - from) * i) / n;
      const [x, y] = along(b, t, Math.sin(t * TAU * 2.6) * 4.2 * f);
      for (let j = 0; j < 3; j++) for (let k = 0; k < 2; k++) r.pen.on(x - 1 + k + (j === 1 ? 1 : 0), y - 1 + j, MUSTARD[j === 0 ? 2 : j === 1 ? 1 : 0]!);
    }
  }
  r.pen.lay(SAUSAGE[0]);
};
const FRANK_AT = 0.73;
const SHOCK: Tone = [0x5a3226, 0x8a5236, 0xb87848];
const peek = (r: Rig, p: Pose, x: number, y: number): void => {
  const X = Math.floor(x) + 0.5 + spotX(0, p.turn) * 2;
  const Y = Math.floor(y) + 0.5;
  const look = !down() ? p.turn : Math.PI - spotX(0, p.turn) * 0.75;
  const flesh = faceTone(FAIR);
  // The hole he looks out of has a rim, and a bit of shadow in it.
  r.pen.ball(X, Y + 0.5, 11.6, 11.8, [SAUSAGE[0], SAUSAGE[0], SAUSAGE[2]], 0.4, 0.2);
  r.pen.lay();
  noggin(r.pen, X, Y, 10.2, 10.2, look, (_f, _s, u) => (u > 0.72 ? [flesh[0], flesh[0], flesh[0]] : flesh), 0.86);
  faceOn(r.pen, X, Y - 1, 10.2, 10.2, look, p.mood, FAIR, 0, { brow: 0x6b3f2e, bushy: true });
  r.pen.lay();
  // A lock of his own hair has found its way out.
  const w = spotX(0, p.turn) * -1.5;
  r.pen.ball(X + w - 2.5, Y - 8.6, 4, 2.2, SHOCK);
  r.pen.ball(X + w + 2, Y - 8, 3, 2.4, SHOCK);
  r.pen.ball(X + w + 4.2, Y - 6.4, 1.4, 1.6, SHOCK);
  r.pen.lay(SHOCK[0]);
};
const freeArms = (r: Rig, p: Pose): void => {
  if (p.left >= 0.5) r.arm(true, hotdog.clothes, TIGHTS[0]);
  if (p.right >= 0.5) r.arm(false, hotdog.clothes, TIGHTS[0]);
  p.left = Math.min(p.left, 0.49);
  p.right = Math.min(p.right, 0.49);
};
const whole = (r: Rig, p: Pose, b: Bow): void => {
  // On the back wheel nothing holds him together: the halves flap like wings, and the sausage slips. Only a little, and never out of the roll.
  const up = now === 'wheel' ? frame + 1 : 0;
  // After a blow his arm hangs out from behind the roll. In front of the sausage, and as red as that, it would seem to grow out of the middle of it.
  if (now.startsWith('swing') && frame === 2) freeArms(r, p);
  for (const s of [-1, 1] as const) half(r, up ? { ...b, bx: b.bx + s * [0, 4, 9, 13][up]!, by: b.by - up * 2, mx: b.mx - s * up * 1.4 } : b, s);
  if (!down() && now !== 'eat') {
    // An arm that is off the bars comes out of the slit, between roll and sausage. Then it is there, and nobody has to draw it again.
    freeArms(r, p);
  }
  // He looks round the edge of his sausage: half a face, between that and the roll.
  const away = !down() && Math.abs(p.turn) > 1.5;
  if (away) {
    const d = Math.sin(p.turn) < 0 ? -1 : 1;
    const [x, y] = along(b, now.startsWith('hit') ? 0.64 : FRANK_AT - 0.03, d * 9);
    peek(r, p, x, y);
  }
  if (up) {
    const l = Math.hypot(b.bx - b.ax, b.by - b.ay) || 1;
    const out = [0, 0, 1, 2][up]!;
    const lean = [0, 1, 3, 5][up]!;
    const slid: Bow = { ...b, bx: b.bx + ((b.bx - b.ax) / l) * out - lean, by: b.by + ((b.by - b.ay) / l) * out, mx: b.mx + lean * 0.7 };
    wiener(r, slid, 0.05, 0.94);
    return;
  }
  const front = !away && Math.cos(p.turn) < -0.5;
  wiener(r, b, 0.04, front ? 0.52 : 0.98);
  if (front) {
    const [x, y] = along(b, FRANK_AT);
    peek(r, p, x, y);
  }
};
const bow = (r: Rig, ax: number, ay: number, mx: number, my: number, bx: number, by: number, fat = 1): Bow => (
  { ax: r.cx + ax, ay: r.cy - ay, mx: r.cx + mx, my: r.cy - my, bx: r.cx + bx, by: r.cy - by, fat }
);
/** From below his seat to well over his head, `own` pixels out of the straight line. */
const asBent = (r: Rig, p: Pose): Bow => {
  const { hip, neck } = r;
  const ax = hip.X;
  // It ends at his hips. Below it he has legs like everybody else.
  const ay = hip.Y - 5;
  const bx = headX(r) + (neck.X - hip.X) * 0.4;
  const by = headY(r) - 14;
  const l = Math.hypot(bx - ax, by - ay) || 1;
  // A curve goes half as far as the point that pulls it.
  const q = p.own * 1.6;
  return { fat: 0.9, ax, ay, bx, by, mx: (ax + bx) / 2 - ((by - ay) / l) * q, my: (ay + by) / 2 + ((bx - ax) / l) * q };
};
export const hotdog: Cast = {
  wait: WAIT.hotdog,
  bike: { ...CITY_BIKE, r: 12.6, h: 3.6, base: 44, paint: cloth(0x58b04a), rim: WHITE, seat: [25, 13], bb: [13.4, 20], head: [31, 35], crown: [24, 37], grip: [19, 42, 34] },
  build: { ...ADULT, back: 20, shoulders: 11.5, arm: 11.5, armR: [4, 3.7, 3], legR: [4.8, 4.1, 3], neck: 14 }, lean: 0.12, bob: 1.3,
  clothes: wear({ sleeve: TIGHTS, trousers: TIGHTS, shoe: WHITE, tab: 0xffd23f }, FAIR),
  // `own`: pixels his middle is bent to the right.
  pose: (p, pose, n) => {
    [now, frame] = [pose, n];
    const s = side(pose);
    // Busy: his middle is always where his legs are not yet.
    if (pose === 'ride') p.own = Math.cos(p.crank + 0.7) * 7;
    if (pose === 'coast') p.own = n ? 2 : -2;
    if (pose === 'leanL' || pose === 'leanR') p.own = s * (n ? 11 : 6);
    if (pose === 'wheel') p.own = [2, 8, 13][n]!;
    if (pose === 'wheel' && n === 2) round3(p, 'grin');
    over(p, pose, n);
    if (pose === 'trick') {
      // He holds on for dear life. The rest of him is a flag.
      const o = n ? 1 : -1;
      p.own = -o * 13;
      p.side = 0;
      p.roll = o * 0.08;
      p.hipX = o * 5;
      p.hipY = 5;
      kick(p, -1, o < 0 ? 21 : -4, o < 0 ? -9 : -15);
      kick(p, 1, o > 0 ? 21 : -4, o > 0 ? -9 : -15);
      p.turn = o * 2;
      p.mood = 'oh';
    }
    if (pose === 'swingL' || pose === 'swingR') {
      // The whole of him is the spring.
      p.own = s * [16, -13, -14][n]!;
      p.side = s * [-0.42, 0.34, 0.5][n]!;
      p.hipX = s * [2, -2, -2][n]!;
      p.twist = 0;
      if (n === 0) reach(p, s, 21, 9, -5);
      if (n === 1) reach(p, s, 24, 4, 2);
      if (n === 2) reach(p, s, 22, -9, 5);
    }
    if (pose === 'hitL' || pose === 'hitR') {
      // Rubber: first the middle goes, then everything comes back.
      p.own = s * (n ? -20 : 26);
      p.side = s * (n ? 0.42 : -0.16);
      p.roll = s * (n ? -0.12 : 0.34);
      p.hipX = s * (n ? -1 : 4);
      p.headY = n ? 3 : -4;
      p.mood = n ? 'dizzy' : 'oh';
      if (n) p.kickL = p.kickR = 0;
      if (n) p.shoeL = p.shoeR = 'heel';
      reach(p, -s as -1 | 1, n ? 20 : 17, n ? 6 : 9, -2);
      p.openL = s > 0;
      p.openR = s < 0;
    }
    if (pose === 'cheer') {
      p.own = n ? 11 : -11;
      p.side = n ? -0.12 : 0.16;
      reach(p, 1, n ? 21 : 19, n ? 13 : 17, -1);
      p.openR = true;
    }
    if (pose === 'eat') p.own = n ? 4 : 0;
    if (pose === 'fall') {
      p.turn = [Math.PI - 0.2, Math.PI, Math.PI, 0][n]!;
      p.mood = (['oh', 'wince', 'oh', 'dizzy'] as const)[n]!;
      p.openL = p.openR = true;
      lying(p, 1, [0.35, 0.8, 1, 1][n]!, [-10, -14, -12, -20][n]!, [0, 4, 8, 12][n]!);
    }
    if (pose === 'sit') {
      p.turn = Math.PI + 0.2;
      p.mood = n ? 'blink' : 'cool';
      lying(p, 1, 1, -20, 12);
    }
  },
  scene: (r, p, pose, n) => {
    if (!down()) return false;
    const k = hotdog.clothes;
    bicycle(r);
    if (pose === 'fall' && n === 0) {
      // Folded over like a clothes peg, as high as he will ever get.
      const b = bow(r, 38, 46, 26, 108, -16, 88);
      set(r, p, { hips: [36, 50], neck: [0, 72], head: [0, 82], armL: [-20, 70, -27, 58], armR: [10, 60, 12, 49], legL: [31, 35, 26, 26], legR: [45, 36, 47, 25], shoes: ['toe', 'toe'], wide: [4, 0, 9, 0] });
      legs(r, k);
      arms(r, k, 'left');
      whole(r, p, b);
      arms(r, k, 'right');
      return true;
    }
    if (pose === 'fall' && n === 1) {
      // Squash,
      const b = bow(r, 16, 15, 16, 24, 16, 34, 1.35);
      set(r, p, { hips: [16, 13], neck: [16, 24], head: [16, 28], armL: [-6, 30, -15, 38], armR: [38, 30, 47, 38], legL: [9, 9, 11, 3], legR: [23, 9, 21, 3], shoes: ['toe', 'toe'], wide: [5, 0, 14, 0] });
      legs(r, k);
      arms(r, k);
      whole(r, p, b);
      return true;
    }
    if (pose === 'fall' && n === 2) {
      // and stretch.
      const b = bow(r, 18, 41, 14, 80, 20, 119, 0.84);
      set(r, p, { hips: [18, 41], neck: [17, 83], head: [18, 99], armL: [2, 93, -5, 105], armR: [32, 93, 40, 104], legL: [13, 28, 12, 17], legR: [23, 28, 25, 16], shoes: ['toe', 'toe'], wide: [4, 0, 9, 0] });
      legs(r, k);
      arms(r, k);
      whole(r, p, b);
      return true;
    }
    if (pose === 'fall') {
      // Rolling, with his back to us.
      const b = bow(r, 46, 14, 10, 20, -26, 14);
      set(r, p, { hips: [44, 12], neck: [-4, 14], head: [-14, 14], armL: [-22, 36, -33, 38], armR: [-2, 0, 4, -6], legL: [54, 20, 63, 25], legR: [54, 8, 64, 6], shoes: ['side', 'side'], wide: [1, 4, 4, 4] });
      legs(r, k);
      arms(r, k, 'left');
      whole(r, p, b);
      return true;
    }
    // Served. He lies in his own roll, chin in his hand, and waits for somebody to say something.
    const b = bow(r, 48, 15, 8, 8, -22, 26);
    set(r, p, {
      hips: [44, 16], neck: [-13, 11], head: [-10, 22], wide: [2, 2, 9, 2],
      armL: [-32, 3, -27, 13], armR: [-4, 3, 8, n ? 2 : 4], legL: n ? [56, 26, 52, 38] : [58, 22, 64, 32], legR: n ? [58, 18, 65, 26] : [57, 20, 54, 34], shoes: ['toe', 'toe'],
    });
    legs(r, k);
    half(r, b, 1);
    wiener(r, b, 0.04, 0.5);
    half(r, b, -1);
    const [x, y] = along(b, 0.8);
    peek(r, p, x, y - 1);
    arms(r, k);
    return true;
  },
  // His arms come out where the roll is, however he is bent.
  pins: (r, p) => {
    if (down()) return;
    const b = asBent(r, p);
    clear(r, p, 11);
    // They come out of the slit between roll and sausage, wherever he is bent to, and each has an elbow.
    for (const s of [-1, 1] as const) {
      if ((s < 0 ? p.left : p.right) >= 0.5) continue;
      const [sh, el, ha, g] = s < 0 ? [r.shL, r.elL, r.haL, r.gripL] : [r.shR, r.elR, r.haR, r.gripR];
      [sh.X, sh.Y] = along(b, 0.56, s * 9);
      const x = s * Math.max(s * ha.X, s * sh.X + 11);
      g.X += x - ha.X;
      ha.X = x;
      const out = clamp(12 - Math.hypot(ha.X - sh.X, ha.Y - sh.Y) * 0.35, 1, 7);
      el.X = (sh.X + ha.X) / 2 + s * out;
      el.Y = (sh.Y + ha.Y) / 2 - out * 0.6;
    }
    for (const s of [-1, 1] as const) {
      if ((s < 0 ? p.left : p.right) < 0.5 || now === 'eat') continue;
      const [sh, el, ha] = s < 0 ? [r.shL, r.elL, r.haL] : [r.shR, r.elR, r.haR];
      const low = now.startsWith('swing') && frame === 2;
      [sh.X, sh.Y] = along(b, low ? 0.5 : 0.54, s * (low ? 11 : 5));
      ha.X = s < 0 ? Math.min(ha.X, sh.X - 21) : Math.max(ha.X, sh.X + 21);
      el.X = (sh.X + ha.X) / 2 + s * 2;
      el.Y = (sh.Y + ha.Y) / 2 + 4;
    }
  },
  body: (r, p) => whole(r, p, asBent(r, p)),
  // The face is part of the sausage.
  head: () => undefined,
};

// ------------------------------------------------------------------ liberty: somebody dressed up as the statue

const ROBE: Tone = [0x3f8f84, 0x6fc4a6, 0xb4ecca];
const FOAM: Tone = [0x2f6f70, 0x4a9a8c, 0x7cc4aa];
const FLAME: Tone = [0xf0782c, 0xffb63c, 0xfff0a0];
const GOLD = cloth(0xe0b34a);

/** (`X`, `Y`): the middle of the cup. `f`: which way the flame blows. */
const torch = (r: Rig, X: number, Y: number, k: number, f: number): void => {
  r.pen.trunk(X - 3, Y - 1, X + 3, Y - 1, X + 1.4 - k * 5, Y + 6, X - 1.4 - k * 5, Y + 6, 1.4, 1, GOLD);
  r.pen.lay();
  for (let j = 0; j < 10; j++) {
    const w = [1, 1, 2, 3, 4, 4, 5, 4, 3, 2][j]!;
    for (let i = -w; i < w; i++) {
      const c = FLAME[j < 3 || Math.abs(i + 0.5) > w - 1 ? 0 : j > 5 && Math.abs(i + 0.5) < 2 ? 2 : 1]! | GLOW;
      r.pen.dot(Math.round(X + i + (j < 5 ? f * (5 - j) * 0.5 : 0) + k * (9 - j) * 0.6), Math.round(Y - 12 + j), c);
    }
  }
  r.pen.lay();
};
/** Seven rays, with air between them. `e`: how crooked it sits. */
const crown = (r: Rig, cx: number, cy: number, e: number): void => {
  const { pen } = r;
  const C = Math.cos(e);
  const S = Math.sin(e);
  for (let i = 0; i < 7; i++) {
    // When she strikes, it trembles.
    const a = (i - 3) * 0.4 + e + (frame && now.startsWith('swing') ? (((i + frame) & 1) - 0.5) * 0.11 : 0);
    const s = Math.sin(a);
    const c = Math.cos(a);
    pen.flat([cx + s * 11 - c * 2.1, cy - c * 9 - s * 2.1, cx + s * 24, cy - c * 22, cx + s * 11 + c * 2.1, cy - c * 9 + s * 2.1], ROBE[i < 3 ? 2 : i < 5 ? 1 : 0]!);
    pen.lay();
  }
  const X = (u: number, w: number): number => cx + u * C - w * S;
  const Y = (u: number, w: number): number => cy + u * S + w * C;
  pen.trunk(X(-9.4, -5), Y(-9.4, -5), X(9.4, -5), Y(9.4, -5), X(11, -1.5), Y(11, -1.5), X(-11, -1.5), Y(-11, -1.5), 2, 1.8, ROBE);
  for (let i = -8; i <= 8; i += 4) for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) pen.on(X(i, -4) + k - 1, Y(i, -4) + j, 0x2f6f70);
  pen.lay();
};
/** The book with the date in it. */
const tablet = (r: Rig, x: number, y: number, a: number): void => {
  r.pen.panel(x, y, 13, 17, a, (i, j) => {
    if ((i === 0 || i === 12) && (j === 0 || j === 16)) return -1;
    if (i < 2 || j < 2) return ROBE[2];
    if (i > 10 || j > 14) return FOAM[0];
    return j > 4 && j < 13 && (j & 3) === 1 && i > 3 && i < 9 ? FOAM[0] : ROBE[1];
  });
  r.pen.lay();
};
const drapes = (r: Rig): void => {
  r.torso(ROBE, 1);
  // From the left shoulder to the right hip.
  for (const u of [0, 0.45, 0.9]) r.pen.crease(r.backX(-1.3 + u, -0.05), r.backY(-1.3 + u, -0.05), r.backX(0.3 + u, 0.95), r.backY(0.3 + u, 0.95), ROBE[u === 0.45 ? 2 : 0]!, u === 0.45 ? 2 : 1);
  r.pen.lay();
};
/** A robe down to the ground, or wherever its hem is. */
const gown = (r: Rig, x: number, y: number, wide: number, blow = 0): void => {
  const { pen, hipL, hipR, hip } = r;
  const X = r.cx + x + blow;
  const Y = r.cy - y;
  pen.trunk(hipL.X, hipL.Y - 2, hipR.X, hipR.Y - 2, X + wide, Y - 3, X - wide, Y - 3, 5.4, 3, ROBE, -0.5, 0.45);
  for (const u of [-0.72, -0.3, 0.2, 0.66]) pen.crease(hip.X + u * 7, hip.Y - 2, X + u * wide * 1.2, Y, ROBE[0], u > 0 ? 2 : 1);
  pen.lay();
};
/** Upright, feet together, as she stands in the harbour. The torch is lit afterwards, wherever the hand is by then. */
const statue = (p: Pose, armL: Doll['armL'], hat: number, head = true) => (q: Rig): void => {
  const k = liberty.clothes;
  q.place(liberty.bike, liberty.build, p);
  set(q, p, { hips: [0, 27], neck: [0, 48], head: [0, 63], armL, armR: [16, 40, 9, 34], legL: [-4, 14, -4, 3], legR: [4, 14, 4, 3], shoes: ['toe', 'toe'] });
  legs(q, k);
  gown(q, 0, 7, 10);
  drapes(q);
  arms(q, k);
  tablet(q, q.cx + 12, q.cy - 40, 0.12);
  q.fist(false, k);
  p.own = hat;
  if (head) liberty.head(q, p);
};
/** Her head on its way down. A face does not survive being turned pixel by pixel, so this one is set by hand. */
const tipped = (r: Rig, x: number, y: number, a: number): void => {
  const { pen } = r;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const X = (u: number, v: number): number => x + u * c - v * s;
  const Y = (u: number, v: number): number => y + u * s + v * c;
  const flesh = faceTone(AMBER);
  pen.limb(X(0, 14), Y(0, 14), X(0, 6), Y(0, 6), 3.7, 3.7, [flesh[0], flesh[0], flesh[1]], 0.6, -0.1);
  pen.lay();
  for (const e of [-1, 1]) for (const [u, v, q] of [[9.6, -4, 3.6], [11, 0.5, 3], [10.4, 4.5, 2.4]] as const) pen.ball(X(e * u, v), Y(e * u, v), q, q, FOAM);
  pen.lay();
  pen.ball(X(0, -1), Y(0, -1), 10.6, 10.6, flesh);
  pen.ball(X(1, 5), Y(1, 5), 7.2, 7.2, [flesh[1], flesh[1], flesh[1]]);
  pen.limb(X(-7.5, -8), Y(-7.5, -8), X(7.5, -8), Y(7.5, -8), 3, 3, FOAM);
  pen.lay();
  const bits = (u: number, v: number, rows: Rows, col: number): void => {
    const i0 = Math.round(X(u, v) - rows[0]!.length / 2);
    const j0 = Math.round(Y(u, v) - rows.length / 2);
    rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== '.') pen.dot(i0 + i, j0 + j, row[i] === 'w' ? PAPER : col); });
    pen.lay(-1);
  };
  for (const u of [-2.8, 5.4]) {
    bits(u, 1.4, ['we..', 'eee.', '.eee', '..e.'], INK);
    bits(u, -2.6, ['..h', '.h.', '.h.'], 0x4a2c2c);
  }
  bits(1.8, 7.6, ['mm.', 'mmm', '.mm'], 0x4c2829);
};
const OFF = 9;
const OVER = 8;
/** Where the torch stands while she rides: beside the rack, clear of the robe, as high as her hips. */
const holder = (r: Rig): typeof spot => r.at(spot, 22, now === 'wheel' ? 33 + frame * 4 : 27, -3);
export const liberty: Cast = {
  wait: WAIT.liberty,
  full: true,
  bike: { ...CITY_BIKE, paint: cloth(0xc8743c), rim: cloth(0xc8743c), grip: [17, 46, 33], seat: [29, 13], shy: true },
  build: { ...ADULT, back: 21, shoulders: 8.8, arm: 13, armR: [5, 4.8, 3], neck: 15.5 }, lean: 0.14, bob: 0.6, lamp: false,
  clothes: wear({ sleeve: ROBE, fore: skinTone(AMBER), trousers: skinTone(AMBER), shin: skinTone(AMBER), shoe: WHITE, tab: 0xe0b34a, sock: WHITE }, AMBER),
  holds: (pose, n) => (n === 0 && pose.startsWith('swing') ? { k: 1 } : null),
  // `own`: how far the crown has slipped.
  pins: (r, p) => clear(r, p, 12),
  pose: (p, pose, n) => {
    [now, frame] = [pose, n];
    const s = side(pose);
    if (pose === 'wheel') p.pitch *= 0.88;
    if (pose === 'wheel' && n === 2) round3(p, 'cool');
    over(p, pose, n);
    if (pose === 'trick') {
      // The torch goes up, one foot leaves its pedal, and for a moment she stands in the harbour.
      reach(p, -1, n ? 8 : 10, 26, -2);
      p.kickL = 0;
      p.shoeL = 'heel';
      kick(p, 1, n ? 20 : 12, n ? -11 : -19);
      p.roll = n ? -0.05 : 0;
      p.side = n ? -0.05 : -0.02;
      p.hipY += 2;
      p.turn = 0;
    }
    if (pose === 'swingL' || pose === 'swingR') {
      // An arm like the barrier at a crossing: up, level, down. Nothing else moves.
      if (n === 0) reach(p, s, 11, 26, -2);
      p.mood = 'cool';
      if (n === 1) reach(p, s, 26, 3, 0);
      if (n === 2) reach(p, s, 14, -19, 3);
      p.side = s * [-0.06, 0.1, 0.12][n]!;
      p.shrug = s * [-0.3, 0, 0.12][n]!;
      p.hipY += [3, 2, 0][n]!;
      p.hipX = 0;
      p.twist = 0;
      // Only her crown is not quite as firm as it was.
      p.own = s * [0, -2.4, 2.4][n]!;
    }
    if (pose === 'hitL' || pose === 'hitR') {
      // As stiff as she is, she goes over like a metronome: she to one side, the bicycle to the other, and back.
      const a = s * (n ? -0.22 : 0.5);
      p.roll = s * (n ? 0.12 : -0.26);
      p.yaw = p.roll * 0.6;
      p.side = a;
      p.shrug = 0;
      p.hipX = a * 9;
      p.headX = p.headY = 0;
      p.kickL = p.kickR = 0;
      p.shoeL = p.shoeR = 'heel';
      if (!n) kick(p, -s as -1 | 1, 18, -16);
      p.mood = n ? 'blink' : 'oh';
      reach(p, -s as -1 | 1, 16, 22, -2);
      p.own = n ? s * 4 : -s * 2;
    }
    if (pose === 'cheer') {
      p.right = 0;
      reach(p, -1, n ? 9 : 12, n ? 26 : 24, -2);
      p.hipY += 4;
      p.turn = -2.3;
    }
    if (pose === 'fall') {
      p.free = p.front = true;
      p.turn = Math.PI - 0.2;
      p.side = 0;
      p.mood = (['calm', 'oh', 'wince', 'blink'] as const)[n]!;
      lying(p, -1, [0.3, 0.75, 1, 1][n]!, [2, 9, 11, 12][n]!, [0, 2, 6, 8][n]!);
    }
    if (pose === 'sit') {
      p.free = p.front = true;
      p.turn = Math.PI + 0.25;
      p.side = 0;
      p.mood = 'cool';
      lying(p, -1, 1, 14, 9);
    }
  },
  scene: (r, p, pose, n) => {
    if (!down()) return false;
    const k = liberty.clothes;
    bicycle(r, false);
    if (pose === 'fall' && n < 2) {
      const a = [-0.32, -0.92][n]!;
      const [dx, dy] = [[-6, 9], [2, 14]][n]! as [number, number];
      const hand = [-13, 78] as const;
      stiff(r, a, dx, dy, statue(p, [-13, 63, ...hand], n, !n));
      if (n) {
        const h = put(r, spot, 0, 63, { a, dx, dy });
        const [X, Y] = [Math.round(h.X), Math.round(h.Y)];
        tipped(r, X, Y, a);
        crown(r, X + 7.5 * Math.sin(a), Y - 7.5 * Math.cos(a), a - 0.1);
      }
      const at = put(r, spot, ...hand, { a, dx, dy });
      torch(r, at.X - 2, at.Y - 7, 0, n ? 2 : 1);
      return true;
    }
    if (pose === 'fall') {
      const [x, y] = n === 2 ? [42, 17] : [42, 10];
      stiff(r, 'down', x, y, statue(p, [-19, 47, -30, 50], OFF));
      torch(r, r.cx + x - 50, r.cy - y - 36, 0, n === 2 ? -2 : 1);
      if (n === 2) crown(r, r.cx - 31, r.cy - 53, -0.5);
      else crown(r, r.cx - 27, r.cy - 22, -0.12);
      return true;
    }
    // Bolt upright from the hips, legs as they were cast, and she can see nothing at all.
    set(r, p, { hips: [-13, 10], neck: [-15, 31], head: [-14, 46], armL: [-29, 42, -35, 55], armR: n ? [4, 36, -1, 49] : [2, 25, 3, 15], wide: [5, 0, 8.8, 0] });
    r.hips(ROBE, false);
    const { pen, cx, cy } = r;
    for (const [y, dx] of [[11, 2], [5, 0]] as const) {
      // A trainer, its sole to the right, toes to the sky.
      pen.trunk(cx + 32 + dx, cy - y - 9, cx + 34 + dx, cy - y - 9, cx + 34 + dx, cy - y + 2, cx + 32 + dx, cy - y + 2, 1.8, 2.2, WHITE);
      pen.crease(cx + 35 + dx, cy - y - 10, cx + 35 + dx, cy - y + 4, 0xf4e5c3);
      pen.lay();
      pen.limb(cx + 18 + dx, cy - y, cx + 30 + dx, cy - y, 3.4, 2.8, skinTone(AMBER), 0.35, -0.5);
      pen.lay();
      pen.limb(cx - 12, cy - y, cx + 17 + dx, cy - y, 5.6, 5, ROBE, 0.35, -0.5);
      for (const [a, b] of [[-2, 1], [6, -2], [12, 1]] as const) pen.crease(cx + a, cy - y + b, cx + a + 6, cy - y + b + 1, ROBE[0]);
      pen.lay();
    }
    drapes(r);
    if (!n) tablet(r, r.cx + 8, r.cy - 20, 0.1);
    arms(r, k, n ? 'left' : 'both');
    torch(r, r.haL.X, r.haL.Y - 8, 0, n ? -1 : 1);
    r.fist(true, k);
    p.own = n ? 3 : OVER;
    liberty.head(r, p);
    if (n) arms(r, k, 'right');
    return true;
  },
  under: (r) => {
    if (now === 'cheer' || now === 'trick') return;
    // The arm that carries it comes out from behind the robe.
    const { X, Y } = holder(r);
    r.at(spot, 6, 27, 0);
    r.pen.limb(spot.X, spot.Y, X, Y + 3, 1.2, 1.2, CHROME);
    r.pen.lay();
  },
  body: (r, p) => {
    // For riding she has tucked it up: gathered round her hips, knotted at the right one, and the end of it flies.
    const { pen, hipL, hipR, hip } = r;
    const swing = now.startsWith('swing');
    const w = now === 'ride' ? Math.sin(p.crank) * 1.4 : now === 'leanL' ? 2 : now === 'leanR' ? -2 : swing ? side(now) * [2, -4, 4][frame]! : 0;
    const [kx, ky] = [hipR.X + 5, hipR.Y + 1];
    const flap = now === 'ride' ? Math.sin(p.crank * 2) * 2 : (frame & 1) * 2;
    pen.limb(kx, ky, kx + 6, ky + 5 + flap, 2.4, 3, ROBE);
    pen.limb(kx + 6, ky + 5 + flap, kx + 10, ky + 5 - flap, 2.8, 1.4, ROBE);
    pen.lay();
    pen.trunk(hipL.X, hipL.Y, hipR.X, hipR.Y, hipR.X + 3 + w, hipR.Y + 5, hipL.X - 4 + w, hipL.Y + 9, 6, 4.4, ROBE, -0.5, 0.45);
    for (const u of [-0.8, -0.35, 0.1, 0.5]) pen.crease(hip.X + u * 9 + w, hip.Y + 9, hipR.X + 2, hipR.Y + 1 + u * 2, ROBE[u < 0 ? 0 : 2]!);
    pen.lay();
    drapes(r);
    pen.ball(kx, ky, 2.8, 2.6, ROBE);
    pen.lay(ROBE[0]);
  },
  load: (r, p) => {
    if (now === 'cheer' || now === 'trick') return;
    // Her torch is the lamp.
    const at = holder(r);
    torch(r, at.X, at.Y, tilt(p), now === 'ride' ? 2 + Math.round(Math.sin(p.crank * 2)) : now === 'leanL' ? 3 : now === 'leanR' ? 1 : 2 + (frame & 1));
  },
  extra: (r) => {
    if (now !== 'cheer' && now !== 'trick') return;
    torch(r, r.haL.X, r.haL.Y - 8, 0, now === 'trick' ? 2 + frame : frame ? 2 : -2);
    r.fist(true, liberty.clothes);
  },
  head: (r, p) => {
    const x = headX(r);
    const y = headY(r);
    skull(r, p, AMBER, FOAM, 1, -1.1, 0.24, { brow: 0x4a2c2c, lash: true }, 0.54);
    if (Math.cos(p.turn) > 0) {
      // Waves down to her collar, all of them made of foam, over both ears. A knot with an ear on each side of it was a nose between two eyes.
      const blow = -p.side * 5 - p.roll * 2 + (now === 'ride' ? Math.sin(p.crank * 2) * 0.8 : 0);
      for (const [lon, down, curl] of [[1.25, 9, -3.4], [-1.25, 9.5, 3.4], [0.7, 10.5, -2], [-0.7, 11, 2], [0.08, 12, 1.5]] as const) {
        // Measured from the middle of the back of her head. In front of her face there is none.
        if (spotZ(Math.PI + lon, p.turn) < 0.1) continue;
        const X = x + spotX(Math.PI + lon, p.turn) * 9.6;
        const [mx, my] = [X + curl * 0.3, y + down * 0.5];
        r.pen.limb(X, y - 2, mx, my, 3.4, 3.4, FOAM, 0.35, -0.5);
        r.pen.limb(mx, my, X + curl + blow, y + down, 3.4, 1.6, FOAM, 0.35, -0.5);
        r.pen.crease(X, y - 3, mx + 0.6, my + 2, FOAM[0]);
        r.pen.lay(FOAM[0]);
      }
    }
    r.pen.lay();
    if (Math.cos(p.turn) < -0.3) {
      // Parted in the middle, a wave to each side, as she wears it.
      for (const s of [-1, 1]) {
        const at = s * RX + spotX(0, p.turn) * -1.5;
        // On the side turned away there is only a bit of it over the brow: never in front of an eye.
        const far = s * spotX(0, p.turn);
        if (far > 0.2) {
          if (far < 0.75) r.pen.ball(x + s * RX * 0.86, y - 6.5, 2.4, 2.4, FOAM);
          r.pen.lay();
          continue;
        }
        r.pen.ball(x + at * 0.86, y - 6, 4, 4, FOAM);
        r.pen.ball(x + at, y - 1.5, 2.8, 3.6, FOAM);
        r.pen.ball(x + at * 0.97, y + 3.5, 2.2, 3, FOAM);
        r.pen.crease(x + at * 0.8, y - 6, x + at, y - 2, FOAM[0]);
        r.pen.crease(x + at * 1.1, y + 1, x + at * 0.9, y + 2, FOAM[0]);
        r.pen.lay();
      }
    }
    if (p.own === OFF) return;
    if (p.own === OVER) crown(r, x + 1, y + 5, 0.08);
    else crown(r, x + p.own * 1.4, y - 5 + Math.abs(p.own) * 0.4, p.own * 0.11 + p.side * 0.5);
  },
};

import type { Atlas } from '../Atlas.ts';
import { Bitmap, MAT, mix } from '../Bitmap.ts';
import { C, R } from '../Palette.ts';
import {
  AMBER, FAIR, HONEY, INK, PAPER, ROSY,
  dots, face, family, far, joint, limb, over, rim, skinTone, tone,
  type Features, type Key, type Mood, type Rows, type Skin, type Tone,
} from '../Figure.ts';

const TAU = Math.PI * 2;
const FRAMES = 8;
type Point = readonly [x: number, y: number];

/** Dark skin with enough light in it for the night stages. */
const NUT: Skin = { S: 0xb47a55, s: 0x8a5644, l: 0xd29a70, b: 0xc4654f, m: 0x5a3030 };

/** The dark line that keeps an arm or a leg apart from cloth of its own colour. */
const seam = (t: Tone): number => mix(t[0], INK, 0.35);
const at = <T>(list: readonly T[], n: number): T => list[((n % list.length) + list.length) % list.length]!;

const mitt = (b: Bitmap, x: number, y: number, k: Skin, near: boolean): void => {
  const px = Math.round(x - 1.5);
  const py = Math.round(y - 1.5);
  const d = near ? 0 : 0.22;
  b.rect(px, py, 3, 3, mix(k.S, INK, d));
  b.hline(px, py, 2, mix(k.l, INK, d));
  b.px(px + 2, py + 2, mix(k.s, INK, d));
};

// -------------------------------------------------------------------------------------------- joggers

const W = 96;
const H = 88;
const GROUND = H - 2;
const HIP = 12;

type Shoe = 'flat' | 'heel' | 'toe' | 'kick';
/**
 * One leg through a running stride. The foot is down for three frames and goes back exactly four pixels in
 * each, which is also what the body covers. In the fourth and the eighth frame nobody touches the ground.
 */
const STEPS: readonly (readonly [x: number, lift: number, shoe: Shoe])[] = [
  [5, 0, 'flat'], [1, 0, 'flat'], [-3, 0, 'toe'], [-7, 3, 'toe'],
  [-8, 7, 'kick'], [-3, 7.5, 'kick'], [4, 6, 'toe'], [7.5, 3, 'heel'],
];
const RUN_STRIDE = 32;
/** How high the hips are: they sink into every landing and fly after every push. */
const RISE = [0, -1, 0, 2];
/** What hangs loose follows two frames later. */
const LATE = [2, 1, -1, 0];

const SHOE: Record<Shoe, Rows> = {
  flat: ['OOO..', 'OOOOo', 'kkkkk'],
  heel: ['..OOO', 'OOOOk', 'OOkk.', 'kk...'],
  toe: ['OOO..', 'kOOO.', '.kOOo', '..kkk'],
  kick: ['kOOO', 'kOOO', 'kOO.', 'koo.'],
};

interface Runner {
  readonly skin: Skin;
  readonly key: Key;
  readonly head: Rows;
  readonly headAt: Point;
  readonly face: Features;
  readonly mood: Mood;
  readonly torso: Rows;
  /** How far the shoulders are ahead of the hips. */
  readonly lean: number;
  readonly leg: Tone;
  readonly width: readonly [number, number, number];
  readonly shorts?: Tone;
  /** How much of the thigh they cover. */
  readonly short?: number;
  /** Bony knees. */
  readonly knob?: boolean;
  readonly sock?: number;
  readonly shoe: Tone;
  readonly sole: number;
  readonly sleeve?: Tone;
  readonly nod?: readonly number[];
  readonly behind?: (b: Bitmap, x: number, y: number, n: number) => void;
  readonly over?: (b: Bitmap, x: number, y: number, n: number) => void;
  readonly thin?: (b: Bitmap, x: number, y: number, n: number) => void;
}

const runner = (o: Runner, n: number): Bitmap => {
  const b = new Bitmap(W, H);
  const cx = W / 2;
  const hip = GROUND + 1 - HIP - at(RISE, n);
  const top = hip - o.torso.length + 1;

  const leg = (phase: number, near: boolean): void => {
    const [fx, lift, shoe] = at(STEPS, phase);
    const dim = (t: Tone): Tone => (near ? [t[0], t[1], t[1]] : far(t));
    const hx = cx + (near ? -0.8 : 1);
    const ax = cx + fx - 0.4;
    const ay = GROUND - 2 - lift;
    const [kx, ky] = joint(hx, hip, ax, ay, 5.6, 5.8, -1);
    const [r0, r1, r2] = o.width;
    const edge = near ? seam(o.leg) : -1;
    limb(b, hx, hip, kx, ky, r0, r1, dim(o.leg), 0, edge);
    limb(b, kx, ky, ax, ay, r1, r2, dim(o.leg), 0, edge);
    if (o.knob && near) limb(b, kx + 0.3, ky, kx + 0.3, ky, 2, 2, dim(o.leg), 0.2);
    if (o.sock !== undefined) limb(b, kx + (ax - kx) * 0.7, ky + (ay - ky) * 0.7, ax, ay, r2 + 0.2, r2 + 0.2, near ? [mix(o.sock, INK, 0.2), o.sock, o.sock] : far([o.sock, o.sock, o.sock]));
    if (o.shorts) limb(b, hx, hip - 0.5, hx + (kx - hx) * (o.short ?? 0.55), hip + (ky - hip) * (o.short ?? 0.55), 2.8, 2.7, dim(o.shorts), 0, near ? seam(o.shorts) : -1);
    const s = near ? o.shoe : far(o.shoe);
    const rows = SHOE[shoe];
    const x = Math.round(ax - (shoe === 'kick' ? 2 : 1.8));
    const y = Math.round(GROUND - lift) - (shoe === 'kick' ? 2 : rows.length - 1) + (shoe === 'heel' ? 1 : 0);
    b.art(x, y, shoe === 'heel' ? rows.slice(0, 3) : rows, { O: s[1], o: s[0], k: near ? o.sole : mix(o.sole, INK, 0.45) });
  };

  // Elbows stay bent; the whole arm swings from the shoulder, against the leg of its own side.
  const arm = (k: number, near: boolean): void => {
    const sx = cx + o.lean * 0.75 + (near ? -1.8 : 2.4);
    const sy = top + 3;
    const ex = sx - 1.6 - k * 3.2;
    const ey = sy + 3.6 - Math.abs(k) * 0.9 - (k > 0 ? k * 0.6 : 0);
    const hx = ex + 3.9 - k * 0.6;
    const hy = ey + 0.8 + k * 2.2;
    const bare = skinTone(o.skin);
    const dim = (t: Tone): Tone => (near ? t : far(t));
    const line = near ? seam(o.sleeve ?? bare) : -1;
    limb(b, sx, sy, ex, ey, 1.5, 1.3, dim(bare), 0, line);
    limb(b, ex, ey, hx, hy, 1.3, 1.1, dim(bare), 0, line);
    if (o.sleeve) limb(b, sx, sy, sx + (ex - sx) * 0.62, sy + (ey - sy) * 0.62, 2, 2, dim(o.sleeve), 0, line);
    mitt(b, hx + 0.6, hy, o.skin, near);
  };
  const swing = Math.cos(((n + 0.5) / FRAMES) * TAU);

  const headX = cx - 6 + o.lean + o.headAt[0];
  const headY = top - o.head.length + 2 + o.headAt[1] + (o.nod ? at(o.nod, n) : 0);
  arm(-swing, false);
  o.behind?.(b, headX, headY, n);
  leg(n + 4, false);
  leg(n, true);
  const key: Key = { ...o.skin, ...o.key };
  o.torso.forEach((row, j) => b.art(cx - 5 + Math.round(o.lean * (1 - j / (o.torso.length - 1))), top + j, [row], key));
  b.art(headX, headY, o.head, key);
  face(b, headX, headY, o.face, o.skin, o.mood);
  o.over?.(b, headX, headY, n);
  arm(swing, true);
  b.outline(INK);
  o.thin?.(b, headX, headY, n);
  return b;
};

const JOGGERS: readonly Runner[] = [
  // Fifth kilometre, still smiling.
  {
    skin: AMBER,
    key: { H: 0x68424c, h: 0x482f3d, L: 0x9a6664, B: PAPER, w: 0xd8cfc4, J: C.pink, i: 0xf794b4, j: 0xbb4f80, P: 0x7189b8 },
    head: [
      '....HHHHH....',
      '..HHLLLHHHH..',
      '.HHLLHHHHHHH.',
      '.BBBBBBBBBBBB',
      '.wwBBBBBBBBBB',
      'HHHHHhSSSSSSS',
      'HHHHhsSSSSSSS',
      '.HHhsSSSSSSSS',
      '.HHhSSSSSSSSSl',
      '..HhSSSSSSSSS',
      '...hSSSSSSSS.',
      '....sSSSSSs..',
      '.....sss.....',
    ],
    headAt: [0, 0],
    face: { eye: [7, 6], far: [11, 6], mouth: [9, 10] },
    mood: 'calm',
    lean: 2,
    torso: [
      '....SSSs...',
      '...JJSSJ...',
      '..iJJJJJJ..',
      '..iJJJJJJj.',
      '..iJJJJJJj.',
      '..JJJJJJjj.',
      '..JJJJJJj..',
      '..jJJJJjj..',
      '..PPPPPPP..',
    ],
    leg: [0x52679a, 0x7189b8, 0x93a9cf],
    width: [2.3, 1.8, 1.4],
    shoe: tone(R.mint),
    sole: PAPER,
    sleeve: tone(R.pink),
    behind: (b, x, y, n) => {
      const hair: Tone = [0x482f3d, 0x68424c, 0x9a6664];
      const k = at(LATE, n);
      limb(b, x + 0.5, y + 4.5, x - 3.5, y + 4.5 - k, 1.6, 2.1, hair);
      limb(b, x - 3.5, y + 4.5 - k, x - 6, y + 9 - at(LATE, n - 1) * 1.6, 2.1, 1.1, hair);
    },
    over: (b, x, y) => dots(b, 0x5f2f30, x + 8, y + 9, x + 9, y + 10, x + 10, y + 10, x + 11, y + 9),
  },
  // Has run every morning since 1961 and will not be hurried.
  {
    skin: ROSY,
    key: { H: 0xf3eee6, h: 0xb9b7cc, L: 0xffffff, B: C.red, r: 0xb93a4c, J: 0xbfe0a6, i: 0xdcf0c4, j: 0x88b583, P: 0x4a63a6, p: 0x36487f },
    head: [
      '...HHHHHHH...',
      '.HHHLLLLHHHH.',
      'HHHLLLHHHHHHH',
      'hBBBBBBBBBBBB',
      '.rrBBBBBBBBBB',
      'HHHhSSSSSSSSS',
      'HHHhSSSSSSSSS',
      '.HHhSSSSSSSSSl',
      '.HHHSSSSSSSSSl',
      '..HHHSSHHHHHH.',
      '..HHHHHHHHHHHH',
      '..hHHHHHHHHHH.',
      '...hHHHHHHHH..',
      '....hhHHHHh...',
    ],
    headAt: [0, 1],
    face: { eye: [7, 6], far: [11, 6], mouth: [9, 9], blush: false },
    mood: 'calm',
    lean: 0,
    torso: [
      '....SSSs...',
      '...JSSSSJ..',
      '..iJJSSJJJ.',
      '..iJJJJJJJj',
      '..iJJJJJJJj',
      '..JJJJJJJjj',
      '..JJJJJJJj.',
      '..jJJJJJjj.',
      '..PPPPPPp..',
    ],
    leg: skinTone(ROSY),
    width: [1.5, 1.5, 1.1],
    shorts: [0x36487f, 0x4a63a6, 0x6d86c4],
    short: 0.3,
    knob: true,
    sock: PAPER,
    shoe: tone(R.red),
    sole: PAPER,
    sleeve: [0x88b583, 0xbfe0a6, 0xdcf0c4],
    behind: (b, x, y, n) => {
      const k = at(LATE, n);
      limb(b, x, y + 4, x - 4.5, y + 4.5 - k, 1, 1.2, [0xb93a4c, 0xd8404a, C.red]);
      limb(b, x, y + 4.5, x - 3, y + 8 - k, 1, 1.2, [0xb93a4c, 0xb93a4c, 0xd8404a]);
    },
    over: (b, x, y) => {
      // Heavy lids under heavy brows: dignity.
      b.hline(x + 6, y + 5, 4, 0xffffff).hline(x + 11, y + 5, 2, 0xffffff).px(x + 5, y + 6, 0xffffff);
      b.hline(x + 6, y + 6, 4, ROSY.s).hline(x + 11, y + 6, 2, ROSY.s).px(x + 7, y + 7, PAPER);
    },
  },
  // Side B, track three. Has not heard a car horn in weeks.
  {
    skin: NUT,
    key: { H: 0x4b374c, h: 0x352740, L: 0x715570, E: PAPER, e: 0xc4bccb, C: C.sky, c: 0x5b93b4, J: C.taxi, i: 0xffd978, j: 0xc98a3a, P: 0x6a5a9a, p: 0x4f4378 },
    head: [
      '.....EEE.....',
      '...HHEEHHHH..',
      '..HHEELLHHHH.',
      '.HHHEEHHHHHHH',
      '.HHEEHHHHHHHH',
      '.CCCCCHSSSSSS',
      'CCEECCCSSSSSS',
      'CEECCCcSSSSSS',
      'CECCCCcSSSSSSl',
      'CCCCCccSSSSSS',
      '.CcccchSSSSS.',
      '...hhsSSSSs..',
      '.....sss.....',
    ],
    headAt: [0, 0],
    face: { eye: [8, 5], far: [12, 5], mouth: [9, 10] },
    mood: 'bliss',
    lean: 1,
    nod: [0, 1, 1, 0],
    torso: [
      '....SSSs...',
      '...JJSSJ...',
      '..iJJJJJJ..',
      '..iJJJJJJj.',
      '..iJJJJJJj.',
      '..JJJJJJjj.',
      '..JJJJJJjj.',
      '..jJJJJjjj.',
      '..PPPPPPp..',
    ],
    leg: skinTone(NUT),
    width: [1.9, 1.6, 1.3],
    shorts: [0x4f4378, 0x6a5a9a, 0x8878b8],
    sock: PAPER,
    shoe: tone(R.terracotta),
    sole: PAPER,
    sleeve: tone(R.taxi),
    thin: (b, x, y, n) => {
      // What he hears, drifting off behind him.
      const px = x - 5 - Math.floor(n / 2);
      const py = y + 1 - n + at(RISE, n);
      b.blit(new Bitmap(8, 8).art(1, 1, ['..PP.', '..PPP', '..P.P', 'PPP..', 'PPP..'], { P: PAPER }).outline(INK), px - 2, py - 1);
    },
    over: (b, x, y) => dots(b, 0x4a2530, x + 8, y + 9, x + 9, y + 10, x + 10, y + 10, x + 11, y + 9),
  },
];

// ------------------------------------------------------------------------------------------- cyclists

const BW = 78;
const BH = 70;
const HUB = BH - 8.5;
const REAR = 22.5;
const FORE = 50.5;
const CRANK: Point = [35.5, HUB - 0.5];
const SEAT: Point = [31, 48.5];
const GRIP: Point = [45.5, 44.5];
const TYRE = 0x232b48;
const RIM = 0xb4bdd2;
const SPOKE = 0x8d97b0;
/** One turn of the wheel for one turn of the crank. */
const RIDE_STRIDE = 17 * Math.PI;

interface Cyclist {
  readonly skin: Skin;
  readonly key: Key;
  readonly head: Rows;
  readonly headAt: Point;
  readonly face: Features;
  readonly mood?: Mood;
  readonly coat: Tone;
  readonly sleeve?: Tone;
  readonly legs: Tone;
  readonly shoe: Tone;
  readonly bike: Tone;
  /** A low frame that is easy to step through. */
  readonly low?: boolean;
  readonly rack?: boolean;
  /** A bigger red light behind, below the luggage. */
  readonly tail?: boolean;
  readonly cargo: (b: Bitmap, n: number, bob: number) => void;
  /** Behind the rider's back, on the body, and over the finished head. */
  readonly behind?: (b: Bitmap, n: number, bob: number) => void;
  readonly body?: (b: Bitmap, n: number, bob: number) => unknown;
  readonly ankle?: (b: Bitmap, x: number, y: number) => unknown;
  readonly over?: (b: Bitmap, x: number, y: number, n: number) => unknown;
}

const wheel = (b: Bitmap, cx: number, n: number): void => {
  // Three spokes, an eighth of a turn each frame: the eye cannot mistake that for rolling backwards.
  for (let k = 0; k < 3; k++) {
    const a = (n / FRAMES + k / 3) * TAU;
    b.line(cx - 0.5, HUB - 0.5, cx - 0.5 + Math.cos(a) * 5.6, HUB - 0.5 + Math.sin(a) * 5.6, SPOKE);
  }
  b.ring(cx, HUB, 8.6, 1.9, TYRE);
  b.ring(cx, HUB, 6.8, 1.1, RIM);
  b.rect(cx - 1.5, HUB - 1.5, 3, 3, TYRE).px(cx - 0.5, HUB - 0.5, RIM);
};

const cyclist = (o: Cyclist, n: number): Bitmap => {
  const b = new Bitmap(BW, BH);
  const back = new Bitmap(BW, BH);
  const bike = new Bitmap(BW, BH);
  const cargo = new Bitmap(BW, BH);
  const front = new Bitmap(BW, BH);
  const turn = ((n + 0.5) / FRAMES) * TAU;
  // Shoulders dip on every push, the head a frame later.
  const bob = at([0, 1, 1, 0], n);
  const nod = at([0, 0, 1, 1], n);
  const sleeve = o.sleeve ?? o.coat;

  const leg = (to: Bitmap, a: number, near: boolean): void => {
    const px = CRANK[0] + Math.sin(a) * 3.6;
    const py = CRANK[1] - Math.cos(a) * 3.6;
    const hx = SEAT[0] + (near ? 0 : 1.2);
    const ax = px - 1;
    const ay = py - 2.6;
    const [kx, ky] = joint(hx, SEAT[1], ax, ay, 8, 8, -1);
    const t: Tone = near ? [o.legs[0], o.legs[1], o.legs[2]] : far(o.legs);
    const edge = near ? seam(o.legs) : -1;
    limb(to, hx, SEAT[1], kx, ky, 2.8, 2.2, t, 0, edge);
    limb(to, kx, ky, ax, ay, 2.2, 1.6, t, 0, edge);
    if (near) o.ankle?.(to, Math.round(ax), Math.round(ay));
    const s = near ? o.shoe : far(o.shoe);
    to.art(Math.round(px - 2.6), Math.round(py - 1.8), ['OOO..', 'OOOOO', 'kkkkk'], { O: s[1], k: s[0] });
  };

  const arm = (to: Bitmap, near: boolean): void => {
    const sx = near ? 34 : 38;
    const sy = 40.5 + bob;
    const gx = GRIP[0] + (near ? -0.5 : 1);
    const t = near ? sleeve : far(sleeve);
    const edge = near ? seam(sleeve) : -1;
    const [ex, ey] = joint(sx, sy, gx - 1, GRIP[1], 6, 6, 1);
    limb(to, sx, sy, ex, ey, 2.2, 1.9, t, 0, edge);
    limb(to, ex, ey, gx - 1, GRIP[1], 1.9, 1.5, t, 0.1, edge);
    mitt(to, gx, GRIP[1], o.skin, near);
  };

  leg(back, turn + Math.PI, false);
  arm(back, false);
  o.behind?.(back, n, bob);
  b.blit(back, 0, 0);

  wheel(b, REAR, n);
  wheel(b, FORE, n);
  const t = o.bike;
  const tube = (x0: number, y0: number, x1: number, y1: number, r = 1.05, c: Tone = t): void => limb(bike, x0, y0, x1, y1, r, r, c, 0.2);
  tube(REAR, HUB, CRANK[0], CRANK[1], 0.9, [t[0], t[0], t[0]]);
  tube(REAR, HUB, 31.5, 53, 0.9, [t[0], t[0], t[1]]);
  tube(CRANK[0], CRANK[1], 31, 51);
  if (o.low) {
    tube(CRANK[0], CRANK[1], 41, 57.5);
    tube(41, 57.5, 46, 49.5);
  } else {
    tube(CRANK[0], CRANK[1], 46, 50.5);
    tube(32, 53.5, 45.5, 48);
  }
  const chrome: Tone = [0x8d97b0, 0xc3cbdc, 0xe4e8f0];
  tube(47, 51, FORE, HUB, 1, chrome);
  tube(45.5, 47, 47, 51, 1.3);
  tube(45.2, 45, 45.6, 47, 0.9, chrome);
  bike.rect(27, 50, 8, 2, 0x3a3f5c).hline(26, 50, 2, 0x3a3f5c);
  if (o.rack) bike.rect(13, 51, 15, 1, 0x8d97b0).line(16, 52, 21, 60, 0x8d97b0);
  bike.oval(CRANK[0], CRANK[1], 2.5, 2.5, 0x8d97b0).px(CRANK[0], CRANK[1], TYRE);
  // Lights that burn at night, so that nobody gets lost on the dark stages.
  bike.rect(47, 47, 2, 3, 0x6c7a94).rect(49, 47, 2, 3, 0xffe9a8, MAT.glow);
  const tail = o.rack ? 12 : 25;
  if (o.tail) bike.rect(10, 51, 3, 3, 0xff4a44, MAT.glow).px(10, 51, 0xffc0a8, MAT.glow);
  else bike.rect(tail, 52, 2, 2, 0xf0524a, MAT.glow);
  b.blit(bike, 0, 0);
  o.cargo(cargo, n, bob);
  b.blit(cargo, 0, 0);

  leg(front, turn, true);
  limb(front, SEAT[0] + 0.3, SEAT[1] - 1.2, 35.2, 41 + bob, 3.5, 4.2, o.coat);
  o.body?.(front, n, bob);
  const hx = 29 + o.headAt[0];
  const hy = 39 - o.head.length + o.headAt[1] + nod;
  front.art(hx, hy, o.head, { ...o.skin, ...o.key });
  face(front, hx, hy, o.face, o.skin, o.mood ?? 'calm');
  o.over?.(front, hx, hy, n);
  arm(front, true);
  b.blit(front, 0, 0);
  // Between the spokes it stays bright: no dark line around fork and stays there.
  const open: number[] = [];
  for (const cx of [REAR, FORE]) {
    for (let y = Math.floor(HUB - 6); y < HUB + 6; y++) {
      for (let x = Math.floor(cx - 6); x < cx + 6; x++) if (Math.hypot(x + 0.5 - cx, y + 0.5 - HUB) < 6 && b.mat(x, y) === 0) open.push(x, y);
    }
  }
  rim(b, back, bike, front, cargo);
  for (let i = 0; i < open.length; i += 2) if (front.mat(open[i]! - 1, open[i + 1]!) === 0 && front.mat(open[i]! + 1, open[i + 1]!) === 0) b.clearPx(open[i]!, open[i + 1]!);
  return b;
};

const RIDERS: readonly Cyclist[] = [
  // The dog wanted to see the city. It sits in front and has the better view.
  {
    skin: FAIR,
    key: { H: 0x8a5540, h: 0x653c38, L: 0xb0785a, C: 0x9db3a2, c: 0x6f8a80, D: 0xc8d6c0 },
    head: [
      '....CCCCCC...',
      '..CCDDDCCCC..',
      '.CCDDCCCCCCC.',
      '.CDDCCCCCCCCC',
      'cccccccccccccc',
      'HHLHHHHSSSSSS',
      'HLLHHHSSSSSSS',
      'HLHHHhSSSSSSS',
      'HHHHHhSSSSSSSl',
      'HHHHHhSSSSSSS',
      'HHHHHhSSSSSS.',
      'hHHHhsSSSSs..',
      '.hhh.sss.....',
    ],
    headAt: [0, 0],
    face: { eye: [7, 6], far: [11, 6], mouth: [9, 10] },
    coat: tone(R.sand),
    legs: tone(R.plum),
    shoe: tone(R.brick),
    bike: [0x4f7a58, 0x7fae7c, 0xb2d3a0],
    low: true,
    cargo: (b, n) => {
      const k = at([0, 0, 1, 1], n);
      const pup = [
        '...GGGGGG......',
        '..GLLGGGGG.....',
        '.BGLGGGGGGG....',
        'BBBGGKKGGKK....',
        'BBBGGKKGGKKG...',
        'BBBGGGWWWWWNNN.',
        'BBBGGWWWWWWNNN.',
        'BBBGGWWWWWWWN..',
        '.BBGGWWkkkkkW..',
        '..BGGGWWPPP....',
        '...GGGGWPPP....',
        '..GGGGGWWP.....',
        '..GGGGGGWW.....',
      ];
      // Ear up in the headwind.
      const wind = [...pup];
      wind.splice(1, 7, 'BBGLLGGGGG.....', 'BBBGGGGGGGG....', 'BBBGGKKGGKK....', '.BBGGKKGGKKG...', '...GGGWWWWWNNN.', '...GGWWWWWWNNN.', '...GGWWWWWWWN..');
      wind[8] = '...GGWWkkkkkW..';
      over(b, 48, 27 + k, at([0, 1, 1, 0], n) ? wind : pup, { G: 0xe8a04c, L: 0xffcf86, B: 0x84452f, W: PAPER, N: INK, K: INK, k: 0x5a2f34, P: C.pink });
      b.art(47, 39, ['LLLLLLLLLLLLLLL', 'llllllllllllll.', '.WwWWwWWwWWwWw.', '.wWwwWwwWwwWww.', '.WwWWwWWwWWwWw.', '..wwwwwwwwwww..'], { L: 0xf0d09a, l: 0x7a4c38, W: 0xc99a68, w: 0x93623f });
      // Both paws over the edge.
      for (const x of [50, 56]) b.rect(x, 38, 4, 3, PAPER).rect(x + 1, 40, 1, 1, 0xb9a79c).rect(x + 3, 40, 1, 1, 0xb9a79c);
    },
    over: (b, x, y) => dots(b, FAIR.m, x + 8, y + 9),
  },
  // Out of the office at five sharp. The tie noticed first.
  {
    // A pale raincoat and a face without a beard's worth of shadow: he rides home after dark.
    skin: HONEY,
    key: { H: 0x8a5644, h: 0x68403c, L: 0xb07a58, C: 0x8fb4d0, c: 0x5f86a8, D: 0xc8e0ec },
    head: [
      '....CCCCCC...',
      '..CCDDDCCCC..',
      '.CCDDCCCCCCC.',
      '.CDDCCCCCCCCC',
      'cccccccccccccc',
      '.HHHhSSSSSSSS',
      '.HHhSSSSSSSSS',
      '.HHhSSSSSSSSS',
      '..HsSSSSSSSSSl',
      '..HHSSSSHHHHH',
      '..hHHSSSSSSSH',
      '...hHHHSSHHH.',
      '....hHHHHHh..',
    ],
    headAt: [0, 0],
    face: { eye: [7, 6], far: [11, 6], mouth: [9, 10], blush: false },
    coat: [0xb8a084, 0xeed8ac, 0xfff3d4],
    legs: [0x4d5f86, 0x7088b0, 0x8fa6c8],
    shoe: tone(R.brown),
    bike: tone(R.lavender),
    rack: true,
    tail: true,
    cargo: (b, n) => {
      const y = 41 + at([0, 0, 1, 0], n);
      b.art(13, y, ['....hhhhh....', '....h...h....', 'BBBBBBBBBBBBB', 'BbbbbbbbbbbbB', 'bbbbbccbbbbbk', 'bbbbbccbbbbbk', 'bbbbbbbbbbbbk', 'bbbbbbbbbbbkk', '.kkkkkkkkkkk.'], { h: 0x5a3838, b: 0xa5674a, B: 0xc98a62, k: 0x7a4a3c, c: 0xf3d27c });
    },
    behind: (b, n, bob) => {
      const tie: Tone = [0x7a4a86, 0xa56bad, 0xc793c6];
      const k = at([0, 1, 2, 1], n);
      limb(b, 35, 39 + bob, 29, 39 - k, 0.9, 1.3, tie);
      limb(b, 29, 39 - k, 24.5, 37.5 + at([0, 1, 2, 1], n - 1), 1.3, 2.1, tie);
    },
    body: (b, _n, bob) => b.rect(37, 38 + bob, 3, 2, PAPER).rect(38, 39 + bob, 2, 3, 0xa56bad),
    ankle: (b, x, y) => b.rect(x - 2, y - 1, 4, 2, C.taxi),
    over: (b, x, y) => b.hline(x + 9, y + 10, 3, 0xf3e6d8),
  },
  // Forty years of rolls before sunrise.
  {
    skin: ROSY,
    key: { H: 0xd6d3de, h: 0x9899b5, L: 0xf3eee6, C: 0x9a6655, c: 0x6b4642, D: 0xbf8a70 },
    head: [
      '...CCCCCCC....',
      '.CCDDDDCCCCC..',
      'CCDDDCCCCCCCCC',
      'CCCCCCCCCCCCCC',
      '.ccccccccccccc',
      'HHHhSSSSSSSS..',
      'HHHhSSSSSSSSS.',
      'HHsSSSSSSSSSSl',
      '.HsSSSSSSSSSSl',
      '..sSSSSHHHHHH.',
      '..sSSSHHHHHHHH',
      '...sSSHhSSShH.',
      '....ssSSSSs...',
    ],
    headAt: [0, 0],
    face: { eye: [7, 6], far: [11, 6], mouth: [9, 11] },
    coat: [0x5f7a96, 0x86a2ba, 0xafc6d2],
    legs: tone(R.brown),
    shoe: tone(R.wood),
    bike: [0xa07a45, 0xcfa65e, 0xecd092],
    rack: true,
    cargo: (b, n) => {
      const k = at([0, 1, 2, 1], n);
      const crust: Tone = [0xb9702f, 0xe09a48, 0xf6c67e];
      const tx = 10.5 - k;
      const ty = 29 + k * 0.7;
      limb(b, 18, 43, tx, ty, 2.2, 1.7, crust);
      // Three cuts of the baker's knife.
      for (const u of [0.25, 0.5, 0.75]) {
        const x = Math.round(tx + (18 - tx) * u);
        const y = Math.round(ty + (43 - ty) * u);
        for (const [i, j] of [[-1, 0], [0, 0], [1, -1]] as const) if (b.mat(x + i, y + j) !== 0) b.px(x + i, y + j, 0xffe2a8);
      }
      const y = 42 + at([0, 0, 1, 0], n);
      limb(b, 24, y, 25.5, y, 3, 3, crust);
      limb(b, 15, y, 18.5, y, 2.7, 2.7, crust, 0, 0x8f5228);
      dots(b, 0xffe2a8, 15, y - 1, 16, y - 2, 18, y - 1, 19, y - 2, 24, y - 1, 25, y - 2);
      b.art(12, y + 1, ['WWWWWWWWWWWWWWW', 'WWWWWWWWWWWWWWW', 'wwwwwwwwwwwwwww', 'WWWWWWWWWWWWWWW', 'WWWWWWWWWWWWWWW', 'wwwwwwwwwwwwwww', 'WWWWWWWWWWWWWWW'], { W: 0xc0946a, w: 0x7f5740 });
    },
  },
];

/** Joggers, and everybody else on a bicycle. */
export const drawRiders = (atlas: Atlas): void => {
  JOGGERS.forEach((o, i) => family(atlas, `jogger-${i}-run`, { frames: FRAMES, fps: 9, stride: RUN_STRIDE }, (n) => runner(o, n)));
  RIDERS.forEach((o, i) => family(atlas, `rider-${i}-ride`, { frames: FRAMES, fps: 9, stride: RIDE_STRIDE }, (n) => cyclist(o, n), 36, BH));
};

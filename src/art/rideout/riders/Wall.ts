import { INK, type Rows, type Tone } from '../../Figure.ts';
import type { Cast } from './Cast.ts';
import { puppet, type Puppet } from './Puppet.ts';
import { ears, faceOn, noggin, spotX } from './Globe.ts';
import { ADULT, CHROME, CITY_BIKE, PEACH, RX, RY, WHITE, cloth, faceTone, headX, headY, wear } from './Heads.ts';
import { CROWN, combed, grows, lugs } from './Nape.ts';
import type { Pose, Rig } from './Rig.ts';
import { OTHER, grasps, feet, rears, slides, thrown, type Thrown } from './Thrown.ts';
import { WAIT } from './Wait.ts';

/** In `own`: the cup is in his hand. */
const TOAST = 9;
/** As far as he can look round. */
const OVER = 1.88;

/** Mr. Wall, who is something in an office downtown: tie over the shoulder, a briefcase on the rack, and a bicycle that folds. Sometimes it folds by itself. */
const FLANNEL: Tone = [0x5a6684, 0x8c99b8, 0xbcc6dc];
const TIE = cloth(0xffcf3a);
/** What nobody in the office has ever seen: lining, socks, pocket square. */
const PINK = cloth(0xef5f9a);
const CASE: Tone = [0x6a3c2c, 0x9c5f3c, 0xc88850];
const HAIR: Tone = [0x3a2a34, 0x64484a, 0x8c6c60];
const PAINT = cloth(0xf6843c);
const FLESH = faceTone(PEACH);
const CLOTHES = wear({ sleeve: FLANNEL, trousers: FLANNEL, shoe: cloth(0x6a3c2c), sock: PINK, sole: 0xd9b48a, tab: 0x6a3c2c }, PEACH);

// ------------------------------------------------------------------ what is his

/** A page full of figures. `k`: how it slants, `bent`: how it curls in the wind. */
const sheet = (r: Rig, x: number, y: number, k: number, bent = 0.4, edge = INK): void => {
  const X = Math.round(x);
  const Y = Math.round(y);
  for (let j = 0; j < 11; j++) {
    for (let i = 0; i < 9; i++) {
      const line = j > 1 && j < 10 && j % 2 === 0 && i > 0 && i < 8 - (j % 3);
      r.pen.dot(X + i - 4 + Math.round((j - 5) * k * bent), Y + j - 5 - Math.round((i - 4) * k * 0.5), j === 2 && i < 4 ? PINK[1] : line ? 0x9aa6c4 : i + j < 4 ? 0xffffff : i + j > 16 ? 0xcfd4e4 : 0xf4f0e8);
    }
  }
  r.pen.lay(edge);
};

/** One page that has been put to better use in a long meeting. `s`: where it flies to. */
const PLANE: Rows = [
  '..........ww',
  '.......wwwwg',
  '....wwwwwgg.',
  '.wwwwwwggw..',
  'wwwwwggwww..',
  '....gg.www..',
  '....g...w...',
];
const plane = (r: Rig, x: number, y: number, s: number): void => {
  PLANE.forEach((row, j) => [...row].forEach((c, i) => c !== '.' && r.pen.dot(Math.round(x) + (i - 6) * s, Math.round(y) + j - 3, c === 'w' ? 0xf4f0e8 : 0x9aa6c4)));
  r.pen.lay();
};

/** The briefcase. `open`: the lid stands up and everything wants to get out. */
const briefcase = (r: Rig, X: number, Y: number, k: number, open: boolean): void => {
  if (open) {
    const up = (n: number): readonly [number, number] => [X + Math.sin(k) * n, Y - Math.cos(k) * n];
    const [lx, ly] = up(11);
    r.pen.panel(lx, ly, 20, 11, k, (i, j) => ((i === 0 || i === 19) && j === 0 ? -1 : i < 1 || i > 18 || j < 1 ? CASE[1] : i < 3 || j < 3 ? 0x7c2f52 : 0xb0436f));
    r.pen.lay();
    const [sx, sy] = up(9);
    sheet(r, sx - 4, sy, 0.5);
    sheet(r, sx + 5, sy + 1, -0.5);
  }
  r.pen.panel(X, Y, 20, 12, k, (i, j) => {
    if ((i === 0 || i === 19) && (j === 0 || j === 11)) return -1;
    if ((i === 1 || i === 18) && (j === 1 || j === 10)) return CASE[2];
    if (j === 4) return CASE[0];
    // One lock. Two of them would be a pair of eyes.
    if ((i === 9 || i === 10) && j > 2 && j < 7) return j === 3 ? 0xfff08a : 0xffd23f;
    if ((i === 4 || i === 15) && j > 1) return CASE[0];
    return j < 2 || i < 3 ? CASE[2] : j > 9 || i > 16 ? CASE[0] : CASE[1];
  });
  r.pen.lay();
};

/** Coffee, without a lock or a strap, on top of the case. In all these years not one drop. */
const coffee = (r: Rig, x: number, y: number, k: number): void => {
  r.pen.panel(x, y, 8, 11, k, (i, j) => {
    if (j < 2) return j === 0 && (i === 0 || i === 7) ? -1 : i > 5 ? 0x3f8f8a : 0x63c2b4;
    if (j > 4 && j < 8) return i < 2 ? 0x63c2b4 : i > 5 ? 0x2c6c70 : 0x3f8f8a;
    return (i === 0 || i === 7) && j > 7 ? -1 : i > 5 ? 0xb8c0d8 : i < 2 ? 0xffffff : 0xf4f0e8;
  });
  r.pen.lay();
};
/** In its holder on the bars, between his arm and his side. */
const holder = (r: Rig): void => {
  const { stem, gripR } = r;
  const at = (k: number): readonly [number, number] => [stem.X + (gripR.X - stem.X) * k, stem.Y + (gripR.Y - stem.Y) * k];
  const [x, y] = at(0.68);
  coffee(r, x, y - 7, 0);
};
/** Where it stands on the case. */
const onTop = (r: Rig, X: number, Y: number, k: number): void => coffee(r, X + 3 * Math.cos(k) + Math.sin(k) * 11, Y - Math.cos(k) * 11 + 3 * Math.sin(k), k);

/** The tie, wherever it flies: along these points, narrow at the knot, wide at its end, and that end is a V. */
const tie = (r: Rig, ...at: readonly (readonly [x: number, y: number])[]): void => {
  const last = at.length - 1;
  const spot = (i: number): readonly [number, number] => at[Math.max(0, Math.min(last, i))]!;
  let [px, py] = at[0]!;
  let far = 0;
  const line: [x: number, y: number, far: number][] = [];
  for (let k = 0; k <= last * 24; k++) {
    const i = Math.min(last - 1, Math.floor(k / 24));
    const u = k / 24 - i;
    const [a, b, c, d] = [spot(i - 1), spot(i), spot(i + 1), spot(i + 2)];
    const on = (n: 0 | 1): number => 0.5 * (2 * b[n] + (c[n] - a[n]) * u + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * u * u + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * u ** 3);
    const [x, y] = [on(0), on(1)];
    far += Math.hypot(x - px, y - py);
    line.push([x, y, far]);
    [px, py] = [x, y];
  }
  line.forEach(([x, y, l], k) => {
    const [ax, ay] = line[Math.max(0, k - 2)]!;
    const [bx, by] = line[Math.min(line.length - 1, k + 2)]!;
    const n = Math.hypot(bx - ax, by - ay) || 1;
    const half = Math.min(0.9 + (l / far) * 3.1, (far - l) * 0.6);
    for (let q = -half; q <= half; q += 0.4) {
      const stripe = (l + q * 0.8 + 60) % 7 < 2;
      r.pen.dot(Math.floor(x - ((by - ay) / n) * q), Math.floor(y + ((bx - ax) / n) * q), stripe ? 0x2b3a78 : q < -half * 0.3 ? TIE[2] : q > half * 0.6 ? TIE[0] : TIE[1]);
    }
  });
  r.pen.lay();
};
/** Its knot, between the two points of a white collar. `d`: to which side he has turned it, 0 = to us. */
const knot = (r: Rig, x: number, y: number, d: number): void => {
  for (const s of d ? [d] : [-1, 1]) {
    r.pen.flat([x - s, y - 3, x + s * 5, y - 4, x + s * 4, y + 2], WHITE[2]);
    r.pen.lay(-1);
  }
  r.pen.flat([x - 2, y - 2, x + 3, y - 2, x + 2, y + 2, x - 1, y + 2], TIE[1]);
  r.pen.dot(Math.floor(x) - 1, Math.floor(y) - 2, TIE[2]);
  r.pen.lay();
};

/** The last long hairs, combed over a place nobody has told him about. `up`: the wind has found them. */
const strands = (r: Rig, x: number, y: number, side: number, up: number): void => {
  for (let k = 0; k < 3; k++) {
    const mx = x - side * (2 - k);
    const my = y - 10 - k - up * 4;
    r.pen.limb(x - side * 9, y - 5 - k * 1.5, mx, my, 0.8, 0.8, HAIR);
    r.pen.limb(mx, my, x + side * (6 + k), y - 6.5 - k * 1.4 - up * (6 + k * 2), 0.8, 0.7, HAIR);
  }
  r.pen.lay(-1);
};

/** The white collar stands up behind, and leaves next to nothing of the neck. */
const collar = (r: Rig): void => {
  const { neck } = r;
  r.pen.trunk(neck.X - 4, neck.Y - 3, neck.X + 4, neck.Y - 3, neck.X + 5, neck.Y - 1, neck.X - 5, neck.Y - 1, 1.5, 1.5, WHITE);
  r.pen.lay();
};

const head = (r: Rig, p: Pose, up = 0): void => {
  const x = headX(r);
  const y = headY(r);
  const { pen } = r;
  const edge: Tone = [HAIR[0], HAIR[0], HAIR[0]];
  r.nape(FLESH);
  const side = Math.sign(spotX(0, p.turn));
  if (Math.cos(p.turn) > -0.6) collar(r);
  if (Math.abs(spotX(0, p.turn)) > 0.7) knot(r, r.neck.X + side * 5, r.neck.Y - 1, side);
  lugs(pen, x, y, p.turn, FLESH);
  ears(pen, x, y, RX, p.turn, FLESH, false);
  // A wreath of hair down to the collar, round a bald spot high on the crown. Skin under it would make it a pair of dark glasses.
  noggin(pen, x, y, RX, RY, p.turn, (f, s, u) => {
    if (f > 0.3 || (f > 0.05 && u > 0.36) || f * CROWN.f + u * CROWN.u > 0.915) return FLESH;
    if ((f > 0.2 && u > -0.12) || (f > -0.05 && u > 0.28)) return edge;
    return grows(f, u) ? combed(f, s, u, HAIR) : FLESH;
  }, 0.72);
  ears(pen, x, y, RX, p.turn, FLESH, true);
  // The shine on it.
  const q = Math.floor(x - 2 - spotX(0, p.turn) * 6);
  for (const [i, j] of [[0, 0], [1, 0], [0, 1]] as const) pen.on(q + i, y - 9 + j, 0xfff3e0);
  faceOn(pen, x, y, RX, RY, p.turn, p.mood, PEACH, 0, { brow: HAIR[0], bushy: true });
  if (p.mood === 'grin' && Math.abs(spotX(0, p.turn)) > 0.7) {
    // From the side a smile needs a corner that goes up, or nobody sees it.
    const d = Math.sign(spotX(0, p.turn));
    const e = Math.floor(x) + d * (RX - 6);
    const Y = Math.floor(y) + 8;
    for (const [i, j] of [[-2, -2], [-1, -1], [0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [0, 2], [1, 2], [2, 2]] as const) pen.on(e + i * d, Y + j, 0x8a4a42);
    for (const i of [0, 1, 2, 3]) pen.on(e + i * d, Y + 1, 0xfff6ea);
  }
  pen.lay();
  strands(r, x, y, p.side > 0.15 ? -1 : 1, up);
};

const arm = (r: Rig, left: boolean): void => {
  r.arm(left, CLOTHES, FLANNEL[0], false);
  // A white cuff, always.
  const e = left ? r.elL : r.elR;
  const h = left ? r.haL : r.haR;
  const n = Math.max(3, Math.hypot(h.X - e.X, h.Y - e.Y));
  const ux = (h.X - e.X) / n;
  const uy = (h.Y - e.Y) / n;
  r.pen.limb(h.X - ux * 3.4, h.Y - uy * 3.4, h.X - ux * 2.6, h.Y - uy * 2.6, 3.2, 3.2, WHITE);
  r.pen.lay();
  r.fist(left, CLOTHES);
};

/** The two tails of his jacket fly over the saddle, never both the same way, and their lining is not at all what one wears in an office. */
const tails = (r: Rig, p: Pose): void => {
  const { hip } = r;
  for (const s of [-1, 1]) {
    const w = Math.sin(p.crank * 2 + s * 1.2);
    const [x, y] = [hip.X + s * 1.5, hip.Y + 3];
    const [tx, ty] = [x + s * (12 + w * 2), y + 6 - w * 3.4];
    // The lining shows where the wind turns the hem over.
    r.pen.flat([x, y - 3, x + s * 9, y - 5, tx, ty - 3, tx - s, ty + 2, x + s * 2, y + 8], PINK[1]);
    r.pen.lay();
    r.pen.flat([x - s, y - 5, x + s * 9, y - 7, tx + s * 0.5, ty - 5, tx - s * 3, ty - 0.5, x + s * 1.5, y + 5], FLANNEL[s < 0 ? 2 : 1]);
    r.pen.crease(x + s * 5, y - 4, tx - s * 3, ty - 2, FLANNEL[s < 0 ? 1 : 0]);
    r.pen.lay();
  }
};

const back = (r: Rig, p: Pose): void => {
  const { neck, hip } = r;
  tails(r, p);
  r.hips(FLANNEL);
  r.torso(FLANNEL, 4);
  r.pen.crease(neck.X, neck.Y, hip.X, hip.Y + 1, FLANNEL[0]);
  for (const u of [-0.55, 0.5]) r.pen.crease(r.backX(u, 0.05), r.backY(u, 0.05), r.backX(u * 1.05, 0.95), r.backY(u, 0.95), u < 0 ? 0xa4b0cb : 0x7482a2);
  // Two tails with a slit between them.
  r.pen.crease(hip.X, hip.Y - 1, hip.X, hip.Y + 10, INK);
  r.pen.lay();
  r.pen.trunk(neck.X - 3.4, neck.Y - 4, neck.X + 3.4, neck.Y - 4, neck.X + 4, neck.Y - 3, neck.X - 4, neck.Y - 3, 1.4, 1.4, WHITE);
  r.pen.lay(FLANNEL[0]);
};

/** Shirt, lapels, one button, a handkerchief in the pocket. */
const front = (r: Rig): void => {
  const { neck, hip } = r;
  r.hips(FLANNEL, false);
  r.torso(FLANNEL, 3);
  r.pen.lay();
  const dx = (hip.X - neck.X) * 0.55;
  const dy = (hip.Y - neck.Y) * 0.55;
  r.pen.flat([neck.X - 5, neck.Y - 4, neck.X + 5, neck.Y - 4, neck.X + dx, neck.Y + dy], WHITE[1]);
  r.pen.lay(FLANNEL[0]);
  for (const s of [-1, 1]) {
    r.pen.limb(neck.X + s * 5, neck.Y - 3, neck.X + dx + s * 0.8, neck.Y + dy, 1.7, 1, s < 0 ? [FLANNEL[1], FLANNEL[2], FLANNEL[2]] : [FLANNEL[0], FLANNEL[1], FLANNEL[2]]);
    r.pen.lay(FLANNEL[0]);
  }
  const X = Math.round(r.backX(0.6, 0.3));
  const Y = Math.round(r.backY(0.6, 0.3));
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) r.pen.dot(X + i - 2, Y + j - (i === 2 ? 1 : 0), PINK[j ? 1 : 2]);
  r.pen.lay(-1);
};

// ------------------------------------------------------------------ a bicycle that folds

const wheel = (r: Rig, x: number, y: number, rx: number): void => {
  const R = 9.4;
  r.pen.ball(x, y, rx, R, [0x1c2440, 0x2b3558, 0x48557f]);
  r.pen.lay();
  r.pen.ball(x, y, rx * 0.72, R * 0.72, WHITE);
  r.pen.lay(-1);
  r.pen.ball(x, y, rx * 0.54, R * 0.54, [0x232c4a, 0x232c4a, 0x232c4a]);
  for (let i = 0; i < 3; i++) {
    const a = i * 1.05 + 0.3;
    r.pen.crease(x - Math.cos(a) * rx * 0.5, y - Math.sin(a) * 5, x + Math.cos(a) * rx * 0.5, y + Math.sin(a) * 5, 0xb4bdd2);
  }
  r.pen.lay(-1);
};
/** Seen at a slant. `d`: from hub to hub. The hinge goes up as the wheels come together, and at last it is no bigger than the briefcase. */
const folding = (r: Rig, x: number, y: number, d: number, bars: number): void => {
  const X = r.cx + x;
  const Y = r.cy - y - 9.4;
  const hy = Y - 3 - Math.sqrt(Math.max(0, 400 - (d * d) / 4)) * 0.62;
  const { pen } = r;
  const b = X + d / 2;
  const a = X - d / 2;
  const far = Y - 3;
  wheel(r, a, far, 7);
  pen.limb(a, far, a + 2, far - 14, 1.5, 1.4, CHROME);
  const gx = a + 2 + Math.sin(bars) * 13;
  const gy = far - 14 - Math.cos(bars) * 13;
  pen.limb(a + 2, far - 14, gx, gy, 1.3, 1.3, CHROME);
  pen.lay();
  pen.limb(gx - 5, gy - 1, gx + 5, gy + 1, 1.7, 1.7, [0x1c2440, 0x39446e, 0x4a567e]);
  pen.lay();
  pen.limb(a + 1, far - 5, X, hy, 2, 2.2, PAINT);
  pen.lay();
  wheel(r, b, Y, 7.4);
  pen.limb(b, Y, X, hy, 1.8, 2.2, PAINT);
  pen.lay();
  pen.limb(b - 3, Y - 7, b + 2, Y - 17, 1.3, 1.3, CHROME);
  pen.lay();
  pen.limb(b - 3, Y - 18, b + 7, Y - 18, 2.4, 1.8, [0x1c2440, 0x2f395e, 0x4a567e]);
  pen.lay();
  pen.ball(X, hy, 2.4, 2.4, CHROME);
  pen.lay();
};

// ------------------------------------------------------------------ hit

/** The case on his back, its strap over one shoulder: there it hides neither his legs nor the bicycle. */
const slung = (r: Rig, open: boolean): void => {
  const { shL, shR, hipR } = r;
  const k = Math.atan2(shR.Y - shL.Y, shR.X - shL.X);
  r.pen.limb(shL.X + 2, shL.Y - 4, hipR.X + 2, hipR.Y - 3, 1.2, 1.2, CASE);
  r.pen.lay(FLANNEL[0]);
  briefcase(r, r.backX(0, 0.5), r.backY(0, 0.5), k, open);
};

const HIT: readonly Thrown[] = [
  // Gone are the shoulders, the line and all the papers. The coffee stays level.
  { hip: [4, 38], neck: [-8, 55], head: [-8, 70], hips: [5, -0.25], shoulders: [9, -0.4], armL: [-33, 86, 9], elbow: 3, knee: -3, legR: [31, 24, 9] },
  // Down behind the bars, and there he is again.
  { hip: [-3, 35], neck: [2, 51], head: [1, 66], hips: [5, 0.12], shoulders: [9.4, 0.16], armL: [-31, 62, 7], elbow: 6, knee: -5, legR: [17, 17, 7] },
];
const hit = (r: Rig, p: Pose, s: -1 | 1, n: number): void => {
  const left = s < 0;
  if (left) p.shoeR = n ? 'heel' : 'sole';
  else p.shoeL = n ? 'heel' : 'sole';
  p.turn = s * (n ? 0.5 : 1.75);
  p.mood = 'oh';
  r.bikeFront();
  arm(r, !left);
  r.bikeFrame();
  r.leg(left, CLOTHES);
  r.bikeBack();
  r.leg(!left, CLOTHES);
  back(r, p);
  slung(r, n === 0);
  const { neck } = r;
  const at = (x: number, y: number): readonly [number, number] => [neck.X - s * x, neck.Y - y];
  // Whatever is loose stays where he was.
  if (n === 0) tie(r, at(3, 1), at(12, 6), at(21, 3), at(35, 12));
  else tie(r, at(-4, 2), at(6, -3), at(14, 3), at(26, -2));
  head(r, p, n ? 0.6 : 1.2);
  const h = left ? r.haL : r.haR;
  coffee(r, h.X, h.Y - 6, 0);
  arm(r, left);
  const page = (x: number, y: number, k: number): void => sheet(r, r.cx - s * x, r.cy - y, -s * k);
  if (n === 0) for (const [x, y, k] of [[27, 84, 0.6], [44, 58, -0.6], [8, 96, -0.4]] as const) page(x, y, k);
  else page(38, 74, 0.7);
};

// ------------------------------------------------------------------ the fall: a great success, until the last one

// Whenever he faces us, both knees point to the same side. One does not sit any other way in these trousers.

const FALL: readonly Puppet[] = [
  // The bicycle claps together under him, and up he goes.
  { hip: [8, 44], neck: [14, 64], head: [16, 79], hips: [5, 0.15], shoulders: [9.4, -0.1], armL: [-8, 82, 6], armR: [38, 80, -6], legL: [-15, 33, -7], legR: [-8, 26, -8] },
  // On the seat of his good trousers. One!
  { hip: [6, 8], neck: [16, 26], head: [21, 40], hips: [5, 0], shoulders: [9.4, 0.25], armL: [-12, 50, 5], armR: [34, 5, 5], legL: [-27, 12, -7], legR: [-23, 3, -9] },
  // Two! Three!
  { hip: [2, 8], neck: [-6, 27], head: [-9, 41], hips: [5, 0], shoulders: [9.4, -0.25], armL: [-19, 17, -5], armR: [26, 52, -5], legL: [28, 3, 9], legR: [32, 12, 7] },
  // And the fourth with both feet.
  { hip: [2, 8], neck: [15, 23], head: [20, 37], hips: [5, 0], shoulders: [9.4, 0.3], armL: [1, 49, 6], armR: [42, 40, -5], legL: [-22, 34, 3], legR: [-13, 38, 4] },
];
/** Knees up, arms round them. */
const HUDDLE: Puppet = { hip: [8, 8], neck: [8, 28], head: [6, 43], hips: [5.4, 0], shoulders: [9, 0], armL: [-12, 17, -3], armR: [-9, 13, 7], legL: [-14, 4, -18], legR: [-9, 2, -19] };

const fall = (r: Rig, p: Pose, n: number): void => {
  const at = (x: number, y: number, k: number, bent?: number): void => sheet(r, r.cx + x, r.cy - y, k, bent);
  [p.shoeL, p.shoeR] = ['sole', 'sole'];
  [p.openL, p.openR] = [n === 0, n < 2];
  p.mood = (['oh', 'grin', 'joy', 'joy'] as const)[n]!;
  p.front = false;
  p.turn = n === 2 ? 2.62 : n ? -2.62 : Math.PI - 0.24;
  puppet(r, FALL[n]!);
  folding(r, [2, -29, -33, -35][n]!, [0, 5, 0, 0][n]!, [30, 14, 9, 8][n]!, [-0.7, -0.4, 0.1, 0.1][n]!);
  const { neck } = r;
  if (n === 0) briefcase(r, r.cx + 27, r.cy - 23, 0.6, true);
  else if (n === 1) briefcase(r, r.cx - 44, r.cy - 35, -0.7, true);
  else briefcase(r, r.cx + (n === 2 ? 41 : 43), r.cy - 5, 0, true);
  if (n === 0) {
    r.leg(true, CLOTHES);
    r.leg(false, CLOTHES);
    front(r);
    tie(r, [neck.X, neck.Y], [neck.X + 9, neck.Y + 1], [neck.X + 17, neck.Y + 7], [neck.X + 30, neck.Y + 5]);
    knot(r, neck.X, neck.Y, 0);
    arm(r, true);
    arm(r, false);
    head(r, p, 1.6);
    at(-24, 74, 0.6);
    at(-10, 100, -0.5);
    at(27, 101, 0.7);
    plane(r, r.cx + 49, r.cy - 62, 1);
    coffee(r, r.cx - 30, r.cy - 52, -0.5);
    return;
  }
  // It takes its own way, and arrives.
  if (n === 1) coffee(r, r.cx - 34, r.cy - 62, 0.5);
  if (n === 2) coffee(r, r.cx + 46, r.cy - 36, -0.2);
  if (n === 3) coffee(r, r.cx + 43, r.cy - 27, 0);
  if (n === 1) arm(r, false);
  front(r);
  if (n === 1) tie(r, [neck.X, neck.Y - 1], [neck.X + 11, neck.Y - 5], [neck.X + 20, neck.Y - 2], [neck.X + 33, neck.Y - 10]);
  else if (n === 2) tie(r, [neck.X, neck.Y - 1], [neck.X - 11, neck.Y - 4], [neck.X - 20, neck.Y - 1], [neck.X - 33, neck.Y - 9]);
  else tie(r, [neck.X, neck.Y], [neck.X - 5, neck.Y + 5], [neck.X - 5, neck.Y + 10], [neck.X - 9, neck.Y + 16]);
  knot(r, neck.X, neck.Y + 1, 0);
  r.leg(true, CLOTHES);
  r.leg(false, CLOTHES);
  head(r, p, n === 3 ? 0.3 : 0.9);
  const { haL, haR } = r;
  if (n === 1) {
    sheet(r, haL.X - 2, haL.Y - 6, 0.5);
    arm(r, true);
    at(14, 76, -0.6);
    plane(r, r.cx + 38, r.cy - 68, -1);
  } else if (n === 2) {
    sheet(r, haL.X + 1, haL.Y - 5, 0.2);
    sheet(r, haL.X - 2, haL.Y - 3, -0.3);
    arm(r, true);
    sheet(r, haR.X + 2, haR.Y - 6, -0.5);
    arm(r, false);
    at(8, 78, 0.5);
    plane(r, r.cx - 24, r.cy - 72, -1);
  } else {
    sheet(r, haL.X + 1, haL.Y - 5, 0.2);
    sheet(r, haL.X - 2, haL.Y - 3, -0.3);
    arm(r, true);
    sheet(r, haR.X + 2, haR.Y - 6, -0.4);
    arm(r, false);
    // Between the tips of his shoes.
    at(-19, 43, 0.2, 0);
    at(18, 74, -0.6);
  }
};

const sit = (r: Rig, p: Pose, n: number): void => {
  p.shoeL = 'side';
  p.front = false;
  p.turn = Math.PI;
  p.mood = n ? 'calm' : 'blink';
  puppet(r, HUDDLE);
  folding(r, -36, 0, 7, 0.1);
  // Everything is in order again.
  briefcase(r, r.cx + 34, r.cy - 5, 0, false);
  onTop(r, r.cx + 34, r.cy - 5, 0);
  front(r);
  const { neck } = r;
  tie(r, [neck.X, neck.Y], [neck.X, neck.Y + 8], [neck.X - 1, neck.Y + 21]);
  knot(r, neck.X, neck.Y + 2, 0);
  arm(r, true);
  // Both feet point to the same side.
  r.leg(true, CLOTHES);
  puppet(r, { ...HUDDLE, legL: HUDDLE.legR });
  r.leg(true, CLOTHES);
  arm(r, false);
  head(r, p, n ? 0.6 : 0);
  // Except for this one. He blows, and it comes down again.
  const x = Math.floor(headX(r)) - 6;
  const y = headY(r);
  for (let j = 0; j < 12; j++) {
    for (let i = 0; i < 13; i++) {
      const Y = n ? y - 9 - j + Math.round(Math.abs(i - 6) * 0.3) : y - 7 + j + Math.round(Math.abs(i - 6) * 0.25);
      r.pen.dot(x + i, Math.floor(Y), (j & 1) && j > 1 && j < 11 && i > 1 && i < 11 - (j % 3) ? 0x9aa6c4 : i + j < 5 ? 0xffffff : 0xf4f0e8);
    }
  }
  r.pen.lay();
};

export const suit: Cast = {
  wait: WAIT.suit,
  full: true,
  bike: { ...CITY_BIKE, r: 9.6, h: 2.8, base: 44, paint: PAINT, rim: WHITE, seat: [28, 12], bb: [13, 19], head: [28, 34], crown: [19, 36], grip: [14, 44, 32] },
  build: { ...ADULT, back: 22, shoulders: 9.4, waistR: 4, leg: 16.5, legR: [4.6, 3.8, 2.9], arm: 13, neck: 15 }, lean: 0.2,
  clothes: CLOTHES,
  pose: (p, pose, n) => {
    feet(p, pose);
    // Seen from behind he looks over his shoulder: a neck does not turn any further.
    if (pose !== 'fall' && pose !== 'sit' && Math.abs(p.turn) > OVER) p.turn = Math.sign(p.turn) * OVER;
    const s = pose.endsWith('L') ? -1 : 1;
    if (pose === 'hitL' || pose === 'hitR') n ? slides(p, s, 0.1, 0.08, 0.15, 1) : slides(p, s, 0.34, 0.24, 0.5, 5);
    if (pose === 'ride') {
      // Late, as every day: everything about him does a little too much.
      p.roll *= 1.25;
      p.hipX *= 1.25;
      p.hipY *= 1.5;
      p.shrug *= 1.7;
      p.own = 0.25 + 0.2 * Math.cos(p.crank * 2);
    }
    if (pose === 'wheel') rears(p, n);
    // Look at that. He, of all people. The shoulder comes round with the head.
    if (pose === 'wheel' && n === 2) [p.mood, p.twist, p.shrug] = ['grin', -0.45, -0.12];
    if (pose !== 'ride') p.own = pose === 'wheel' ? n * 0.4 : pose.startsWith('swing') ? 0.2 : 0;
    if (pose === 'trick') {
      // There is always time for coffee. Both feet stay where they are, one is not a child.
      rears(p, 1);
      [p.kickL, p.kickR, p.left, p.own] = [0, 0, 1, TOAST];
      [p.lx, p.ly, p.lz] = n ? [-7, 7, -4] : [-15, 9, -3];
      [p.turn, p.mood] = [-OVER, n ? 'bliss' : 'cool'];
      p.side = n ? 0.03 : -0.05;
    } else if (pose === 'swingL' || pose === 'swingR') {
      // He once fenced for his college. Back as straight as a rule, chin up, and out.
      const s = pose === 'swingL' ? -1 : 1;
      const [x, y, z] = [[15, 19, -4], [26, 4, 0], [12, -14, -6]][n]!;
      if (s < 0) [p.lx, p.ly, p.lz] = [-x!, y!, z!];
      else [p.rx, p.ry, p.rz] = [x!, y!, z!];
      p.lean = [-0.1, 0.1, 0.2][n]!;
      p.hipY = [3, 6, 1][n]!;
      p.side = s * [-0.22, 0.3, 0.12][n]!;
      p.headY = n === 1 ? 1 : 0;
      p.mood = n ? 'grit' : 'cool';
      if (n === 2) [p.turn, p.mood] = [-s * OVER, 'blink'];
    } else if (pose === 'cheer') {
      // To everybody's health.
      [p.right, p.left, p.lx, p.ly, p.lz, p.own] = [0, 1, n ? -15 : -12, n ? 22 : 16, -2, TOAST];
      p.turn = -OVER;
      p.mood = 'grin';
    } else if (pose === 'eat') {
      // One bite, and a look whether anybody has seen it.
      p.lx -= 2;
      if (n) [p.turn, p.mood] = [-OVER, 'calm'];
    }
  },
  under: (r, p) => {
    if (p.own !== TOAST) holder(r);
  },
  body: (r, p) => {
    back(r, p);
    slung(r, false);
  },
  pins: (r, p, pose, n) => {
    grasps(r, p, pose, n);
    if (pose === 'hitL' || pose === 'hitR') thrown(r, pose === 'hitL' ? -1 : 1, HIT[n]!);
  },
  holds: (pose, n) => (pose === 'hitR' ? OTHER[n]! : pose === 'cheer' ? { behind: true } : null),
  head: (r, p) => {
    // The tie flies over his shoulder, and tells how fast he is. The head goes over it.
    const w = Math.sin(p.crank + 1) * 1.8;
    const d = p.turn > 1.5 || p.own === TOAST ? 1 : -1;
    const { X, Y } = d < 0 ? r.shL : r.shR;
    tie(r, [X - d * 7, Y - 3], [X, Y - 5 - w * 0.5], [X + d * 9, Y + w * 1.4], [X + d * 22, Y - 3 - w * 2.4]);
    head(r, p, (p.own === TOAST ? 0.2 : p.own) + Math.abs(w) * 0.1);
  },
  extra: (r, p) => {
    if (p.own !== TOAST) return;
    coffee(r, r.haL.X, r.haL.Y - 6, 0);
    r.fist(true, CLOTHES);
  },
  scene: (r, p, pose, n) => {
    if (pose === 'hitL' || pose === 'hitR') hit(r, p, pose === 'hitL' ? -1 : 1, n);
    else if (pose === 'fall') fall(r, p, n);
    else if (pose === 'sit') sit(r, p, n);
    else return false;
    return true;
  },
};

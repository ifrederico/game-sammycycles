import type { Atlas } from '../Atlas.ts';
import { Bitmap, MAT, mix } from '../Bitmap.ts';
import { INK, PAPER, dots, family, far, joint, limb, over, type Key, type Rows, type Tone } from '../Figure.ts';
import { C, R } from '../Palette.ts';

/**
 * Dogs, cats and squirrels. Heads and bodies are pixelled by hand; legs and tails are drawn from joints,
 * so everybody trots and leaps with weight. All face right and stand on the last row but one.
 */
type Point = readonly [x: number, y: number];

const TAU = Math.PI * 2;
const turn = (t: number): number => ((t % 1) + 1) % 1;

/** Nearly the outline's colour: a nose may stick out where there is nothing behind it. */
const NOSE = 0x262c4a;

/** A tail: a soft curve through three or five points, `ra` thick at the root and `rb` at the tip, shaded as one shape. */
const curve = (b: Bitmap, p: readonly Point[], ra: number, rb: number, t: Tone, bias = 0, edge = -1): void => {
  const path: Point[] = [];
  for (let k = 0; k + 2 < p.length; k += 2) {
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const v = 1 - u;
      const mid = (n: 0 | 1): number => v * v * p[k]![n] + 2 * v * u * p[k + 1]![n] + u * u * p[k + 2]![n];
      path.push([mid(0), mid(1)]);
    }
  }
  const reach = Math.max(ra, rb) + 2;
  const xs = path.map((q) => q[0]);
  const ys = path.map((q) => q[1]);
  for (let y = Math.floor(Math.min(...ys) - reach); y <= Math.max(...ys) + reach; y++) {
    for (let x = Math.floor(Math.min(...xs) - reach); x <= Math.max(...xs) + reach; x++) {
      let best = Infinity;
      let lit = 0;
      path.forEach(([cx, cy], i) => {
        const r = ra + ((rb - ra) * i) / (path.length - 1);
        const ex = x + 0.5 - cx;
        const ey = y + 0.5 - cy;
        const d = Math.hypot(ex, ey) - r;
        if (d < best) {
          best = d;
          lit = (ex * -0.6 - ey * 0.75) / r + bias;
        }
      });
      if (best <= 0) b.px(x, y, lit > 0.45 ? t[2] : lit < -0.5 ? t[0] : t[1]);
      else if (edge >= 0 && best <= 1 && b.mat(x, y) !== 0) b.px(x, y, edge);
    }
  }
};

/** Two by three pixels of ink with a light in it; closed, it is a lid. */
const eye = (b: Bitmap, x: number, y: number, shut = false): void => {
  if (shut) b.hline(x - 1, y + 2, 3, INK);
  else b.rect(x, y, 2, 3, INK).px(x, y, PAPER);
};

// ---------------------------------------------------------------------------------------------- dogs

const DW = 56;
const DH = 40;
const FLOOR = DH - 2;
const TROT = 8;

/** A paw at `t` of a trot: half the time on the ground and going back, half the time up and forward. */
const paw = (t: number, step: number, lift: number): Point => {
  const u = turn(t);
  if (u < 0.5) return [step * (0.5 - u * 2), 0];
  const v = (u - 0.5) * 2;
  return [step * (v * v * (3 - 2 * v) - 0.5), Math.sin(v * Math.PI) * lift];
};

interface Dog {
  readonly hip: Point;
  readonly chest: Point;
  readonly step: number;
  readonly lift: number;
  readonly leg: Tone;
  readonly foot: Tone;
  /** Radius at the top and at the ankle. */
  readonly thick: Point;
  /** Fluffy bracelets above the paws. */
  readonly cuff?: Tone;
}

/** `t` is a moment of the trot, or null for a leg that just stands there. */
const dogLeg = (b: Bitmap, d: Dog, t: number | null, hind: boolean, near: boolean): void => {
  const [ox, oy] = hind ? d.hip : d.chest;
  const [dx, up] = t === null ? [hind ? -0.6 : 0.4, 0] : paw(t, d.step, d.lift);
  const x = ox + (near ? 0 : t === null ? 4 : 2.5);
  const fx = x + dx + (hind ? -1 : 0);
  const fy = FLOOR - 1 - up;
  const bone = (FLOOR - 1 - oy) / 2 + 0.7;
  const [kx, ky] = t === null ? [(x + fx) / 2, (oy + fy) / 2] : joint(x, oy, fx, fy, bone, bone, hind ? 1 : -1);
  const leg = near ? d.leg : far(d.leg);
  const foot = near ? d.foot : far(d.foot);
  limb(b, x, oy, kx, ky, d.thick[0], d.thick[1] + 0.2, leg);
  limb(b, kx, ky, fx, fy, d.thick[1] + 0.2, d.thick[1], leg);
  const px = Math.round(fx - 1.4);
  const py = Math.round(FLOOR - up) - 1;
  if (d.cuff) {
    const c = near ? d.cuff : far(d.cuff);
    limb(b, fx, fy - 1.6, fx, fy - 1.4, 2.5, 2.5, c);
    b.rect(px + 1, py + 1, 3, 1, foot[1]);
    return;
  }
  b.rect(px, py, 3, 2, foot[1]).px(px + 3, py + 1, foot[1]);
  b.hline(px, py + 1, 2, foot[0]);
};

const trot = (d: Dog, n: number, still: boolean, parts: { behind(b: Bitmap, y: number): void; body(b: Bitmap, y: number): void; front(b: Bitmap, y: number, head: number): void }): Bitmap => {
  const b = new Bitmap(DW, DH);
  const t = (k: number): number | null => (still ? null : n / TROT + k);
  // Up when a diagonal pair carries the dog, down when the pairs change over. The head follows a frame later.
  const bob = (k: number): number => ([0, -1, -1, 0][((k % 4) + 4) % 4]!);
  const y = still ? 0 : bob(n);
  parts.behind(b, y);
  dogLeg(b, d, t(0.5), false, false);
  dogLeg(b, d, t(0), true, false);
  parts.body(b, y);
  dogLeg(b, d, t(0.5), true, true);
  dogLeg(b, d, t(0), false, true);
  parts.front(b, y, still ? (n % TROT < 4 ? 0 : -1) : bob(n - 1));
  return b.outline(INK);
};

const BROWN: Tone = [0x8a5540, 0xb8764a, 0xd39a66];
const WHITE: Tone = [0xcbbdc0, 0xf4e5d0, C.paper];
const MUTT: Key = { W: C.paper, w: WHITE[0], B: BROWN[1], b: BROWN[0], L: BROWN[2], n: NOSE, R: C.red, r: R.red[1], p: C.pink, d: 0x6b4038 };

const drawMutt = (n: number, still = false): Bitmap => {
  const d: Dog = { hip: [18.5, FLOOR - 7], chest: [31.5, FLOOR - 7], step: 7, lift: 2.6, leg: [WHITE[0], C.paper, C.paper], foot: [WHITE[0], C.paper, C.paper], thick: [2.4, 1.5] };
  const wag = Math.sin((n / TROT) * TAU * 2);
  const flap = [0, 0, 1, 1][n % 4]!;
  const top = FLOOR - 12;
  return trot(d, n, still, {
    behind: (b, y) => {
      curve(b, [[17, top + 2 + y], [11, top + 1 + y], [10.5 + wag * 2, top - 5 + y]], 2, 1.5, BROWN);
      b.rect(Math.round(10.5 + wag * 2) - 2, top - 7 + y, 3, 3, C.paper);
    },
    body: (b, y) => b.art(15, top + y, [
      '...BBBBBWWWWWWWW...',
      '.BBLLLBBBWWWWWWWW..',
      'BBLLLBBBBBWWWWWWWW.',
      'BBBBBBBBBBWWWWWWWWW',
      'BBBBBBBBBWWWWWWWWWW',
      'bBBBBBBWWWWWWWWWWWW',
      '.bbBBwwwwwwwwWWWWW.',
      '..bbw...ww..wwwWw..',
    ], MUTT),
    front: (b, y, h) => {
      const x = 28;
      const v = top - 7 + h;
      dots(b, C.paper, 34, top + 3 + y, 34, top + 5 + y, 35, top + 4 + y);
      b.art(x + 2, top + 2 + y, ['RRRRRRR', 'RRRRRRR', '.rrrrr.'], MUTT);
      // The ear that listens.
      b.art(x + 5, v - 3, ['...B.', '..BB.', '.BpB.', 'BBpBB'], MUTT);
      over(b, x, v, [
        '....BB.WW.W...',
        '..BBBBBWWWW...',
        '.BLLLBBBWWWW..',
        '.BBBBBBBWWWW..',
        '.BBBBBBBWWWWnnn',
        '.BBBBBBWWWWWnnn',
        '.bBBBdWWWWWWWn.',
        'b.bBBWdWWWWWW..',
        '.bbWWWWddddW...',
        '...wwWWWWWw....',
      ], MUTT);
      eye(b, x + 8, v + 2, still && n === 6);
      if (n % 4 < 2) b.rect(x + 7, v + 9, 2, 2, C.pink);
      // The ear that does not.
      over(b, x - 1, v + 1 - flap, flap ? ['..dbb.', '.dbbbb', 'dbbbbb', 'dbbbb.', '.dd...'] : ['..bbb.', '.dbbbb', '.dbbbb', '.dbbb.', '.dbbb.', '..dd..'], MUTT);
    },
  });
};

const ORANGE: Tone = [0xb9632f, 0xe8944a, 0xf9bd78];
const CORGI: Key = { O: ORANGE[1], o: ORANGE[0], L: ORANGE[2], W: C.paper, w: WHITE[0], p: 0xf4a08b, n: NOSE, C: C.cyan, c: R.teal[2], T: C.pink, t: 0xb84a78, d: 0x7a3f2a };

const drawCorgi = (n: number, still = false): Bitmap => {
  const d: Dog = { hip: [15.5, FLOOR - 4.6], chest: [32, FLOOR - 4.6], step: 6, lift: 2, leg: [WHITE[0], C.paper, C.paper], foot: [WHITE[0], C.paper, C.paper], thick: [2.1, 1.6] };
  const flop = [0, 0, 1, 1][n % 4]!;
  const pant = [0, 1, 1, 0][n % 4]!;
  const top = FLOOR - 11;
  return trot(d, n, still, {
    behind: () => {},
    body: (b, y) => b.art(11, top + y, [
      '..OOOOOOOOOOOOOOOOWWWW...',
      '.OLLLLLLLLLLOOOOOOWWWWW..',
      'OLLLOOOOOOOOOOOOOWWWWWWW.',
      'OOOOOOOOOOOOOOOOOWWWWWWW.',
      'OOOOOOOOOOOOOOOOWWWWWWWW.',
      'WOOOOOOOOOOOOOOWWWWWWWWW.',
      'WWooOOOOOOoooWWWWWWWWWw..',
      '.wwWWWWWWWWWWWWWWWWWww...',
      '....wwwwwwwwwwwwwwww.....',
    ], CORGI),
    front: (b, y, h) => {
      const x = 28;
      const v = top - 6 + h;
      b.art(x + 1, top + 4 + y, ['CCCCCCCC', 'cCCCCCCC'], CORGI);
      b.art(x + 8, v - 5, flop ? ['..O', '.OO', 'OpO', 'OpO', 'OpO'] : ['.O.', '.OO', 'OpO', 'OpO', 'OpO'], CORGI);
      over(b, x, v, [
        '.OOOOOWWOOO..',
        'OLLOOOWWOOOO.',
        'OLOOOOWWOOOO.',
        'OOOOOOWWOOOO.',
        'OOOOOWWWWWOW.',
        'OOOOWWWWWnnnW',
        'oOWWWdWWWnnnW',
        '.oWWWWdWWWWW.',
        '..wWWWWdddW..',
        '...wwWWWww...',
      ], CORGI);
      b.art(x + 1, v - 5, flop ? ['O...', 'OO..', 'OpO.', 'OppO', 'OppO'] : ['.O..', '.OO.', 'OpO.', 'OppO', 'OppO'], CORGI);
      eye(b, x + 4, v + 2, still && n === 6);
      b.vline(x + 10, v + 2 + (still && n === 6 ? 2 : 0), still && n === 6 ? 1 : 3, INK);
      b.art(x + 7, v + 9, pant ? ['TTT', 'TTt', '.T.'] : ['TTT', '.T.'], CORGI);
    },
  });
};

const POODLE: Key = { S: 0xf0d2c4, s: 0xcb9fa6, L: 0xffe9dc, n: NOSE, C: 0x3fb4c4, c: R.teal[1], d: 0x8a5068 };
const FLUFF: Tone = [0xc4b8d4, 0xf3ecf0, 0xffffff];
const SHAVED: Tone = [0xcb9fa6, 0xf0d2c4, 0xffe9dc];

const drawPoodle = (n: number, still = false): Bitmap => {
  const d: Dog = { hip: [17.5, FLOOR - 7], chest: [30, FLOOR - 7], step: 8, lift: 3.4, leg: SHAVED, foot: SHAVED, thick: [1.6, 1.2], cuff: FLUFF };
  const late = [1, 0, 0, 1][n % 4]!;
  const sway = Math.sin((n / TROT) * TAU);
  const top = FLOOR - 14;
  return trot(d, n, still, {
    behind: (b, y) => {
      limb(b, 15, top + 2 + y, 12 + sway, top - 4 + y, 0.9, 0.9, SHAVED);
      limb(b, 11.5 + sway, top - 6 + y + late, 11.6 + sway, top - 6 + y + late, 3.4, 3.4, FLUFF);
    },
    body: (b, y) => {
      b.rect(16, top + 1 + y, 14, 5, SHAVED[1]).hline(16, top + 6 + y, 14, SHAVED[0]);
      limb(b, 18, top + 4 + y, 18, top + 5 + y, 4, 3.8, FLUFF, 0, SHAVED[0]);
      limb(b, 28.5, top + 2.5 + y, 29, top + 4.5 + y, 5.4, 5.2, FLUFF, 0, SHAVED[0]);
    },
    front: (b, _y, h) => {
      const x = 28;
      const v = top - 6 + h;
      limb(b, 30, top + 2 + h, 32, top - 2 + h, 2.6, 2.4, SHAVED);
      b.art(x + 2, v + 8, ['CCCCCCC', 'CCCCCCC', '.ccccc.'], POODLE);
      over(b, x + 2, v + 1, [
        '...SSSS......',
        '..SSSSSS.....',
        '..SSSSSSS....',
        '..SSSSSSLLLnn',
        '..SSSSSSSSSnn',
        '..sSSSdSSSSS.',
        '...sSSSdddS..',
        '....sssss.....',
      ], POODLE);
      eye(b, x + 7, v + 3, still && n === 6);
      limb(b, x + 5.3, v - 1.6 + late, x + 6, v - 1.6 + late, 4.2, 3.9, FLUFF, 0, SHAVED[0]);
      limb(b, x + 2.4, v + 3, x + 1.8, v + 6 + late, 2.2, 2.7, FLUFF, 0, SHAVED[0]);
    },
  });
};

// ---------------------------------------------------------------------------------------------- cats

const CW = 36;
const CH = 34;

/** What a cat does all day, frame by frame. */
const CAT: readonly { eyes: 'open' | 'half' | 'shut'; back?: boolean; tip: number }[] = [
  { eyes: 'open', tip: 0 }, { eyes: 'open', tip: 1 }, { eyes: 'half', tip: 2 }, { eyes: 'shut', tip: 1 },
  { eyes: 'half', tip: 0 }, { eyes: 'open', tip: 1, back: true }, { eyes: 'open', tip: 2, back: true }, { eyes: 'half', tip: 1 },
];

interface Cat {
  readonly key: Key;
  readonly head: Rows;
  readonly body: Rows;
  readonly fur: Tone;
  readonly tip: Tone;
  readonly iris: number;
  readonly lid: number;
}

const mirror = (rows: Rows, w: number): string[] => rows.map((r) => [...r.padEnd(w, '.')].reverse().join(''));

const drawCat = (c: Cat, n: number): Bitmap => {
  const b = new Bitmap(CW, CH);
  const f = CAT[n]!;
  const floor = CH - 2;
  const tips: readonly Point[] = [[4, floor - 5], [3, floor - 8], [6, floor - 10]];
  const [tx, ty] = tips[f.tip]!;
  curve(b, [[13, floor - 1.5], [2, floor], [tx, ty]], 2, 1.7, c.fur);
  limb(b, tx, ty, tx, ty + 1, 1.8, 1.8, c.tip);
  b.art(11, floor - c.body.length + 1, c.body, c.key);
  const w = 13;
  const hx = f.back ? 8 : 11;
  const hy = floor - c.body.length - 7;
  over(b, hx, hy, f.back ? mirror(c.head, w) : c.head, c.key);
  const at = (x: number): number => (f.back ? hx + w - 1 - x : hx + x);
  for (const x of [3, 9]) {
    const l = Math.min(at(x - 1), at(x + 1));
    const y = hy + 5;
    if (f.eyes === 'shut') b.hline(l, y + 1, 3, INK);
    else {
      const top = f.eyes === 'half' ? 1 : 0;
      b.hline(l, y - 1 + top, 3, c.lid);
      b.rect(l, y + top, 3, 2 - top, c.iris, MAT.glow).vline(at(x) + (f.back ? -1 : 1), y + top, 2 - top, INK);
    }
  }
  return b.outline(INK);
};

const TUX: Tone = [0x2c3158, 0x464d78, 0x6d76a4];
const TUXEDO: Cat = {
  key: { K: TUX[1], k: TUX[0], L: TUX[2], W: C.paper, w: WHITE[0], p: C.pink, m: 0x8a5068 },
  fur: TUX, tip: [WHITE[0], C.paper, C.paper], iris: 0xf6e04a, lid: TUX[0],
  head: [
    '.K.........K.',
    '.KK.......KK.',
    '.KpKKKKKKKpK.',
    'KLLKKKKKKKKKK',
    'KLKKKKKKKKKKK',
    'KKKKKKKKKKKKK',
    'KKKKKKWKKKKKK',
    'KKKKWWpWWKKKK',
    '.KKWWWmWWWKK.',
    '..KKWWWWWKK..',
  ],
  body: [
    '...LKKWWWKK..',
    '...LKKWWWKK..',
    '..LKKKWWWWK..',
    '..LKKKWWWWKK.',
    '.LKKKKWWWWKK.',
    '.LKKKKKWWKKK.',
    'LLKKKKKKKKKK.',
    'LKKKkKKKkKKK.',
    'KKKkkKKKkKKK.',
    'KKkkkKKKkKKK.',
    'KkkkKWWWkWWW.',
    '.kkkkWWWWWWWW',
  ],
};

const GINGER: Tone = [0xb9592c, 0xec9040, 0xffbf74];
const TOM: Cat = {
  key: { K: GINGER[1], k: GINGER[0], L: GINGER[2], W: C.paper, w: WHITE[0], p: 0xe0646a, m: 0x8a3f3a },
  fur: GINGER, tip: GINGER, iris: 0xb8e08a, lid: GINGER[0],
  head: [
    '.K.........K.',
    '.KK.......KK.',
    '.KpKKkKkKKpK.',
    'KLLKKkKkKKKKK',
    'KLKKKKKKKKKKK',
    'KKKKKKKKKKKKK',
    'KKKKKKWKKKKKK',
    'kKKKWWpWWKKKk',
    '.KKWWWmWWWKK.',
    '..KKWWWWWKK..',
  ],
  body: [
    '..LKKKWWWWKK..',
    '..LKKKWWWWKK..',
    '.LkkKWWWWWWKK.',
    '.LKKKWWWWWWKK.',
    'LLkkkWWWWWWKKK',
    'LLKKKKWWWWWKKK',
    'LkkkKKWWWWKKKK',
    'LKKKkKKKKkKKKK',
    'KkkkkKKKKkKKKK',
    'KKKkkKKKKkKKKK',
    'KkkkkWWWkWWWK.',
    '.kkkkWWWWWWWW.',
  ],
};

// ---------------------------------------------------------------------------------------------- squirrels

const GREY: Tone = [0x74484a, 0xb07458, 0xd89f78];
const BRUSH: Tone = [0x8c5650, 0xc68a68, 0xf3cfa4];
const SQ: Key = { B: GREY[1], b: GREY[0], L: GREY[2], W: C.paper, w: 0xd8bfae, n: NOSE, p: 0xe58a80, A: 0xeea23a, a: 0x6b4038, H: 0xffd070 };

const drawNibble = (n: number): Bitmap => {
  const b = new Bitmap(32, 30);
  const f = 28;
  const chew = n % 2;
  const flick = [0, 0, 0, 1, 2, 1][n]!;
  // The tail is a question mark bigger than its owner.
  curve(b, [[13, f - 3], [5.5 - flick, f - 5], [8, f - 12], [9.5 - flick * 0.5, f - 18 - flick], [4.5 + flick, f - 17]], 3.8, 2.6, BRUSH, 0.2);
  const x = 12;
  b.rect(x - 1, f - 12, 4, 7, GREY[1]);
  over(b, x, f - 9, [
    '.BBBBBBB..',
    'BBBBBWWWW.',
    '.LBBBWWWW.',
    'LLBBBWWWWW',
    'LBBBBWWWWW',
    'LBBBBBWWWW',
    'BBBBBBWWWW',
    'BBBBBBBWWW',
    'bBBBBBBBBBB',
    '.bbbBBBBBBB',
  ], SQ);
  const hy = f - 19 - (n === 3 || n === 4 ? 1 : 0);
  over(b, x, hy, [
    '.B...B.....',
    '.BB..BB....',
    '.BpB.BpB...',
    '.LBBBBBBB..',
    'LLBBBBBBBB.',
    'LBBBBBBBBB.',
    'BBBBBBBBBBn',
    'BBBBBWWWWWn',
    'bBBBWWWWWW.',
    '.bBBwWWWw..',
  ], SQ);
  eye(b, x + 6, hy + 4);
  const ay = f - 9 - chew;
  over(b, x + 8, ay, ['...a..', '.hhaa.', 'hhaaaa', 'HHAAAo', 'HAAAAo', '.AAAo.', '..Ao..'], { ...SQ, o: 0xb86a28, a: 0x8a5540, h: 0xb07a50 });
  limb(b, x + 4, f - 7, x + 8.5, ay + 4.5, 1.4, 1.3, GREY, 0.2, GREY[0]);
  return b.outline(INK);
};

/** Six moments of a leap: crouch, push, stretch, float, reach, land. */
const LEAP: readonly { y: number; tilt: number; hind: Point; fore: Point; tail: number }[] = [
  { y: 0, tilt: 0, hind: [2, 0], fore: [2, 0], tail: 0 },
  { y: 1, tilt: -2, hind: [-3, 0], fore: [5, 3], tail: 1 },
  { y: 3, tilt: -1.5, hind: [-6, 3], fore: [6, 5], tail: 2 },
  { y: 4, tilt: 0, hind: [-6, 5], fore: [6, 4], tail: 3 },
  { y: 2, tilt: 1.5, hind: [-3, 4], fore: [5, 1], tail: 4 },
  { y: 0, tilt: 1, hind: [1, 2], fore: [1, 0], tail: 5 },
];

const drawLeap = (n: number): Bitmap => {
  const b = new Bitmap(48, 32);
  const f = 30;
  const l = LEAP[n]!;
  const hx = 20;
  const sx = 28;
  const hy = f - 6 - l.y + l.tilt * -0.5;
  const sy = f - 6 - l.y + l.tilt * 0.7;
  const wave = Math.sin((n / 6) * TAU);
  const wave2 = Math.sin((n / 6) * TAU - 1.6);
  curve(b, [[hx - 2, hy - 1], [hx - 8, hy - 4 + wave * 3], [hx - 14, hy - 3 - wave2 * 3]], 2.4, 3.2, BRUSH, 0.15);
  const leg = (x: number, y: number, to: Point, t: Tone, off: number): void => {
    const fx = x + to[0] + off;
    const fy = f - 0.6 - to[1];
    limb(b, x, y, fx, fy, 1.8, 1.1, t);
    b.rect(Math.round(fx - 0.8), Math.round(fy - 0.4), 3, 1, t[1]);
  };
  leg(hx, hy + 1, l.hind, far(GREY), 2);
  leg(sx, sy + 1, l.fore, far(GREY), 1.5);
  limb(b, hx, hy, sx, sy, 3.7, 3, GREY);
  limb(b, hx + 3, hy + 2.2, sx, sy + 1.6, 1.3, 1.2, [SQ.w!, C.paper, C.paper]);
  leg(hx, hy + 1, l.hind, GREY, 0);
  leg(sx, sy + 1, l.fore, GREY, 0);
  const x = sx - 1;
  const y = Math.round(sy - 7);
  over(b, x, y, [
    'B..B.....',
    'BB.BB....',
    '.BBBBBB..',
    'LLBBBBBB.',
    'LBBBBBBBn',
    'BBBBWWWW.',
    '.bBWWWW..',
  ], SQ);
  eye(b, x + 5, y + 2);
  return b.outline(INK);
};

const SKIN: Tone = [0xb8666e, 0xf0a09c, 0xffc4b8];

// ---------------------------------------------------------------------------------------------- down below

/** Lamplight does not reach far under the road: whatever lives there is a little darker and bluer. */
const below = (b: Bitmap, t = 0.14): Bitmap => {
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) if (b.mat(x, y) === MAT.solid) b.px(x, y, mix(b.get(x, y), INK, t));
  }
  return b;
};

const mole = (): Bitmap => {
  const b = new Bitmap(34, 27);
  const fur: Tone = [0x4a3a56, 0x6b5574, 0x8f789a];
  const soil: Tone = [0x4e3430, 0x7a4f3c, 0x9a6a4c];
  limb(b, 17, 13, 17, 20, 8.4, 9, fur);
  b.art(9, 2, [
    '....yyyyyyyy....',
    '..yyYYYYyyyyyy..',
    '.yyYYYyyyyyyyyo.',
    '.yYYYyyyyyyyyyo.',
    'yyYYyyyyyyyyyyoo',
    'oooooooooooooooo',
  ], { y: C.taxi, Y: R.taxi[4], o: R.taxi[1] });
  b.rect(15, 3, 5, 4, R.steel[1]).rect(16, 3, 3, 3, C.paper, MAT.glow);
  eye(b, 12, 10);
  eye(b, 20, 10);
  // All nose, some teeth.
  b.oval(17, 14, 4, 2.6, 0xf08a96).hline(15, 12, 2, 0xffc4c4).hline(15, 16, 5, 0xc25a72);
  b.hline(13, 18, 8, INK).rect(15, 18, 2, 2, C.paper).rect(18, 18, 2, 2, C.paper);
  b.rect(2, 22, 30, 4, soil[1]).rect(5, 21, 24, 1, soil[2]).hline(2, 22, 6, soil[2]).hline(2, 25, 30, soil[0]);
  b.rect(12, 23, 2, 1, soil[0]).rect(19, 22, 2, 1, soil[0]);
  for (const x of [3, 25]) {
    limb(b, x + 3, 20, x + 3, 21, 3.4, 3.2, SKIN, 0.2, INK);
    for (const k of [0, 2, 4]) b.vline(x + k + 1, 22, 3, C.paper);
  }
  b.outline(INK).hline(8, 26, 18, INK);
  return below(b);
};

const catOnPipe = (): Bitmap => {
  const b = new Bitmap(46, 32);
  const pipe = [0x8fa6c4, 0x7288aa, 0x5d7196, 0x4c5e84, 0x3d4c70, 0x313d5e, 0x293250];
  pipe.forEach((c, j) => b.hline(1, 20 + j, 44, c));
  for (const x of [0, 42]) for (let j = 0; j < 11; j++) b.hline(x, 18 + j, 4, pipe[Math.min(6, Math.floor(j / 1.6))]!);
  const cat = new Bitmap(46, 32);
  curve(cat, [[12, 17], [4, 17], [7, 28]], 2.4, 1.8, GINGER);
  limb(cat, 13, 14.5, 25, 14.5, 6, 5.6, GINGER);
  for (const x of [11, 15, 19]) cat.vline(x, 9, 5, GINGER[0]).px(x + 1, 13, GINGER[0]);
  cat.rect(13, 19, 14, 1, GINGER[0]);
  limb(cat, 24, 18.4, 35, 18.8, 1.7, 1.6, [WHITE[0], C.paper, C.paper], 0, GINGER[0]);
  over(cat, 24, 8, TOM.head, TOM.key);
  // Fast asleep, and warm.
  for (const x of [26, 32]) dots(cat, INK, x, 14, x + 1, 15, x + 2, 15, x + 3, 14);
  b.blit(cat.outline(INK), 0, 0);
  const z = mix(C.cream, INK, 0.2);
  b.art(38, 5, ['zzz', '.z.', 'zzz'], { z }).art(41, 0, ['zzzz', '..z.', '.z..', 'zzzz'], { z });
  return below(b);
};

/** Two neighbours who live under the road. They hang from their upper edge. */
export const UNDERGROUND: Readonly<Record<string, () => Bitmap>> = {
  'find-mole': mole, 'find-cat': catOnPipe,
};

export const drawFourlegs = (atlas: Atlas): void => {
  // The anchor sits behind the middle, so that a dog on the lead keeps its tail out of its owner.
  const pack = [['dog', drawMutt, 12, 14], ['corgi', drawCorgi, 14, 12], ['poodle', drawPoodle, 11, 16]] as const;
  for (const [name, draw, fps, stride] of pack) {
    family(atlas, `${name}-walk`, { frames: TROT, fps, stride }, (n) => draw(n), 23);
    family(atlas, `${name}-idle`, { frames: TROT, fps: 7 }, (n) => draw(n, true), 23);
  }
  family(atlas, 'cat-sit', { frames: 8, fps: 3 }, (n) => drawCat(TUXEDO, n));
  family(atlas, 'cat-orange', { frames: 8, fps: 2.5 }, (n) => drawCat(TOM, n));
  family(atlas, 'squirrel-idle', { frames: 6, fps: 6 }, drawNibble);
  family(atlas, 'squirrel-run', { frames: 6, fps: 16 }, drawLeap);
};

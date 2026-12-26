import { mix } from '../../Bitmap.ts';
import { INK, PAPER, type Rows, type Skin, type Tone } from '../../Figure.ts';
import { clamp } from '../../../utils/Math.ts';
import type { Pen } from './Pen.ts';

/**
 * Heads as they are seen from behind, from the side of the shoulder and from the front. A head is a ball with a face on one side of it: `turn` says
 * how far that side is away from straight ahead (0 = we see the back of the head, half a turn = he looks at us, negative = over the left shoulder).
 * What is in the face is pixelled by hand and only ever moved, never turned: two eyes, both whole, or none at all.
 */
export type Mood = 'calm' | 'cool' | 'grin' | 'joy' | 'blink' | 'angry' | 'grit' | 'oh' | 'wince' | 'dizzy' | 'bliss';

/** What a spot on the ball is made of. `f` towards the face, `s` towards his right ear, `u` up, each -1..1. Null = nothing there. */
export type Paint = (f: number, s: number, u: number) => Tone | null;

/** `top`: nothing above this height is drawn, for what a hat covers anyway. */
export const globe = (pen: Pen, cx: number, cy: number, rx: number, ry: number, turn: number, paint: Paint, hi = 0.62, lo = -0.18, top = 1): void => {
  const c = Math.cos(turn);
  const n = Math.sin(turn);
  for (let y = Math.floor(cy - ry * top); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const a = (x + 0.5 - cx) / rx;
      const b = (cy - y - 0.5) / ry;
      const d = 1 - a * a - b * b;
      if (d < 0) continue;
      const z = Math.sqrt(d);
      const t = paint(a * n - z * c, a * c + z * n, b);
      if (!t) continue;
      const lit = -0.5 * a + 0.62 * b + 0.45 * z;
      pen.dot(x, y, lit > hi ? t[2] : lit < lo ? t[0] : t[1]);
    }
  }
};

/** The same head tipped over to the right by so many radians: painted anew, so that no pixel is ever turned. For a hat that has slid, and for a somersault. */
export const tipped = (paint: Paint, turn: number, angle: number): Paint => {
  if (Math.abs(angle) < 0.02) return paint;
  const [c, n, ca, sa] = [Math.cos(turn), Math.sin(turn), Math.cos(angle), Math.sin(angle)];
  return (f, s, u) => {
    const a = f * n + s * c;
    const z = s * n - f * c;
    const b = a * ca - u * sa;
    return paint(b * n - z * c, b * c + z * n, a * sa + u * ca);
  };
};

/** Where a spot on the ball lands: pixels to the right of its middle, and how far on our side it is (negative = hidden). */
export const spotX = (lon: number, turn: number): number => Math.sin(lon + turn);
export const spotZ = (lon: number, turn: number): number => -Math.cos(lon + turn);

/**
 * A head with a shape: round from behind, and the more of the face one sees, the more it has cheeks, a jaw and a chin, which points where he looks.
 * `jaw`: how broad the chin is, 0.45 for a slender girl, 0.8 for a square man. Everything else is as in `globe`.
 */
export const noggin = (pen: Pen, cx: number, cy: number, rx: number, ry: number, turn: number, paint: Paint, jaw = 0.62, top = 1): void => {
  const c = Math.cos(turn);
  const n = Math.sin(turn);
  const k = clamp(-c * 1.7, 0, 1);
  const low = ry + k * 0.9;
  for (let y = Math.floor(cy - ry * top); y <= cy + low; y++) {
    const up = cy - y - 0.5;
    const b = up / (up > 0 ? ry : low);
    if (b * b >= 1) continue;
    const e = Math.max(0, -b);
    let w = Math.sqrt(1 - b * b);
    if (e > 0) w += ((1 - (1 - jaw) * Math.max(0, (e - 0.22) / 0.78) ** 1.7) * Math.sqrt(1 - e ** 5) - w) * k;
    const mid = cx + clamp(n * 2.2, -1, 1) * k * rx * 0.2 * e ** 1.2;
    // Three quarters: between brow and cheek the far side of the face goes in a little.
    const dent = Math.abs(n) > 0.3 && k > 0.5 && b < 0.24 && b > -0.16 ? 0.9 : 0;
    const lo = mid - rx * w + (n < 0 ? dent : 0);
    const hi = mid + rx * w - (n > 0 ? dent : 0);
    const ring = Math.sqrt(1 - b * b);
    for (let x = Math.floor(lo + 0.5); x + 0.5 <= hi; x++) {
      const q = clamp((x + 0.5 - mid) / (rx * w), -1, 1);
      const a = q * ring;
      const z = Math.sqrt(Math.max(0, 1 - a * a - b * b));
      const t = paint(a * n - z * c, a * c + z * n, b);
      if (!t) continue;
      const lit = -0.5 * a + 0.62 * b + 0.45 * z;
      pen.dot(x, y, lit > 0.6 ? t[2] : lit < -0.24 ? t[0] : t[1]);
    }
  }
};

/**
 * An ear on each side that can be seen, small and close to the head, as high as eyes and nose: before the head is painted for one that stands out behind
 * it (`near` false), after it for one that lies on it. `ring`: colour of a hoop in it.
 */
export const ears = (pen: Pen, cx: number, cy: number, rx: number, turn: number, flesh: Tone, near: boolean, ring = -1): void => {
  const o = spotX(0, turn);
  for (const lon of [-1.5, 1.5]) {
    const z = spotZ(lon, turn);
    if (z < -0.3 || z > 0.2 !== near) continue;
    const s = spotX(lon, turn);
    const x = Math.floor(cx + s * rx * (near ? 0.96 : 1)) + 0.5;
    const y = Math.floor(cy) + 3.5;
    if (near) {
      // Lying on the head it is an edge of shade and a fold.
      pen.ball(x + Math.sign(o) * 0.9, y, 2.2, 3, [flesh[0], flesh[0], flesh[0]]);
      pen.ball(x, y, 2, 2.8, [flesh[1], flesh[1], flesh[2]]);
      pen.on(x, y, flesh[0]);
      pen.on(x, y + 1, flesh[0]);
    } else pen.ball(x + Math.sign(s) * 0.4, y, 1.9, 2.8, flesh);
    if (ring < 0) continue;
    // A hoop with air in it.
    const X = Math.floor(x);
    const Y = Math.floor(y) + 3;
    for (const [i, j] of [[0, 0], [-1, 1], [1, 1], [-1, 2], [1, 2], [0, 3]] as const) pen.dot(X + i, Y + j, ring);
  }
};

/** Hand-pixelled for the eye on the left; the right one is its mirror image. `x`: from the outer column of the eye, negative = further out. `y`: rows below the bridge. */
interface Bit {
  readonly x: number;
  readonly y: number;
  readonly rows: Rows;
}
interface Look {
  readonly eye: Bit;
  /** One pixel of light in the eye: only when it is open. */
  readonly light?: number;
  readonly brow: Bit;
  /** The other brow, if it does something else. */
  readonly brow2?: Bit;
  readonly mouth: Rows;
  readonly my: number;
  /** How rosy: a hint, or two. */
  readonly warm: number;
}
const bit = (x: number, y: number, ...rows: string[]): Bit => ({ x, y, rows });
// e: eye, k: lid, h: brow, m: line of the mouth, d: dark inside it, t: teeth.
const OPEN = bit(0, 1, 'ee', 'ee', 'ee', 'ee');
const ARCH = bit(-1, -2, '.hhh', 'h...');
const DOWN = bit(-1, -1, 'hh..', '.hhh');
const SQUEEZE = bit(0, 1, 'ee.', '.ee', 'ee.');
const LOOKS: Readonly<Record<Mood, Look>> = {
  calm: { eye: OPEN, light: 1, brow: ARCH, mouth: ['....m', 'mmmm.'], my: 7, warm: 0.3 },
  cool: { eye: bit(-1, 2, 'kkk', '.ee', '.ee'), light: 3, brow: bit(-1, -1, 'hhhh'), brow2: bit(-1, -2, '.hhh', 'h...'), mouth: ['.....m', 'mmmmm.'], my: 7, warm: 0.2 },
  grin: { eye: bit(0, 1, 'ee', 'ee', 'ee'), light: 1, brow: ARCH, mouth: ['m....m', 'mttttm', '.mmmm.'], my: 6, warm: 0.45 },
  joy: { eye: bit(-1, 1, '.ee.', 'e..e'), brow: bit(-1, -3, '.hhh', 'h...'), mouth: ['mttttm', 'mddddm', '.mmmm.'], my: 6, warm: 0.55 },
  blink: { eye: bit(-1, 3, 'eeee'), brow: ARCH, mouth: ['....m', 'mmmm.'], my: 7, warm: 0.3 },
  angry: { eye: bit(0, 1, 'ee', 'ee', 'ee'), light: 2, brow: DOWN, mouth: ['.mmmm', 'm....'], my: 8, warm: 0.2 },
  grit: { eye: bit(0, 1, 'ee', 'ee'), brow: DOWN, mouth: ['mmmmmm', 'mttttm', '.mmmm.'], my: 6, warm: 0.3 },
  oh: { eye: OPEN, light: 1, brow: bit(-1, -4, '.hhh', 'h...'), mouth: ['dd', 'dd', 'mm'], my: 7, warm: 0.2 },
  wince: { eye: SQUEEZE, brow: bit(-1, -2, 'hh..', '..hh'), mouth: ['mttttm', '.mmmm.'], my: 7, warm: 0.4 },
  dizzy: { eye: SQUEEZE, brow: bit(-1, -3, '.hhh', 'h...'), brow2: DOWN, mouth: ['.mm...', 'm..mmm'], my: 7, warm: 0.35 },
  bliss: { eye: bit(-1, 2, 'e..e', '.ee.'), brow: bit(-1, -3, '.hh.', 'h..h'), mouth: ['m...m', '.mmm.'], my: 7, warm: 0.55 },
};

/** What makes one face different from the next. */
export interface Touch {
  /** Colour of the brows. */
  readonly brow?: number;
  /** Lashes: one pixel at the outer corner of an open eye. */
  readonly lash?: boolean;
  /** Pixels the eyes are further apart. */
  readonly wide?: number;
  /** Freckles over nose and cheeks. */
  readonly freckles?: boolean;
  /** Hair on the chin and along the jaw: how much of it, 1 or 2 rows. */
  readonly beard?: number;
  /** An earring. */
  readonly ring?: number;
  /** Round spectacles: the colour of their rims. */
  readonly glasses?: number;
  /** Pixels they have come off the nose, upwards. */
  readonly jump?: number;
  /** A moustache with its tips turned up. */
  readonly tache?: number;
  /** Laughter lines at the corners of the eyes, and a line from the nose to the mouth. */
  readonly lines?: boolean;
  /** Brows two pixels thick. */
  readonly bushy?: boolean;
  /** No mouth: something is in front of it. */
  readonly mute?: boolean;
}
const PLAIN: Touch = {};
const RIM: Rows = ['.gggg.', 'g....g', 'g....g', 'g....g', 'g....g', '.gggg.'];
const TACHE: Rows = ['h.......h', 'hhhh.hhhh', '.hh...hh.'];

/**
 * Puts the face on a head that has been drawn but not laid down. Does nothing unless both eyes can be seen. `low`: pixels the whole face sits lower.
 * Small dark eyes, brows that do the acting, a mouth in a darker shade of the same skin: the same care and the same number of tones for everybody.
 */
export const faceOn = (pen: Pen, cx: number, cy: number, rx: number, ry: number, turn: number, mood: Mood, skin: Skin, low = 0, touch: Touch = PLAIN): void => {
  const o = spotX(0, turn);
  const front = -Math.cos(turn);
  if (front < -0.25) return;
  // Behind spectacles nobody's eyes get any bigger.
  const look = mood === 'oh' && touch.glasses !== undefined ? { ...LOOKS.oh, eye: OPEN, light: 1, brow: { ...ARCH, y: -3 } } : LOOKS[mood];
  const y = Math.floor(cy) + low;
  const d = Math.abs(o) < 0.2 ? 0 : o < 0 ? -1 : 1;
  const wide = touch.wide ?? 0;
  const brow = touch.brow ?? mix(skin.m, INK, 0.45);
  const key: Readonly<Record<string, number>> = { e: INK, k: mix(skin.s, skin.m, 0.45), h: brow, m: mix(skin.s, INK, 0.5), d: mix(skin.s, INK, 0.8), t: mix(PAPER, skin.l, 0.25) };
  /** `cut`: its outer columns, up to this one, are round the corner. */
  const put = (b: Bit, at: number, right: boolean, cut = -9): void => {
    b.rows.forEach((row, j) => {
      for (let i = Math.max(0, cut - b.x); i < row.length; i++) if (row[i] !== '.') pen.on(right ? at + 1 - b.x - i : at + b.x + i, y + b.y + j, key[row[i]!]!);
    });
  };
  const jump = touch.jump ?? 0;
  const rim6 = (at: number, cut: number, right: boolean): void => {
    RIM.forEach((row, j) => {
      for (let i = 0; i < 6; i++) if (row[i] === 'g' && (right ? i < 6 - cut : i >= cut)) pen.on(at + i, y + j - jump, touch.glasses!);
    });
  };
  const rosy = mix(skin.S, skin.b, look.warm);
  if (front < 0.73) {
    // From the side: one eye, and a nose that stands out from the head.
    /** The last column of the head on the side he looks to. */
    const last = (row: number): number => {
      let x = Math.floor(cx + d * (rx + 3));
      for (let i = 0; i < 12 && !pen.has(x, row); i++) x -= d;
      return x;
    };
    const rim = last(y + 4);
    const at = rim - (d > 0 ? 5 : -4) - (front > 0.5 ? d * 2 : front > 0.3 ? d : 0);
    for (let i = 0; i < 2; i++) pen.on(at - d * 2 + i, y + 6, rosy);
    put(look.eye, at, d > 0);
    put(d > 0 ? look.brow : look.brow2 ?? look.brow, at, d > 0);
    if (look.light !== undefined) pen.on(at, y + look.light, PAPER);
    if (touch.lash && look.light !== undefined) pen.on(at + (d > 0 ? 2 : -1), y + look.light, INK);
    pen.dot(rim, y + 4, skin.l);
    pen.dot(rim + d, y + 5, skin.S);
    pen.dot(rim, y + 6, skin.s);
    if (touch.glasses !== undefined) {
      rim6(at - 2, 0, false);
      for (let i = 0; i < 6; i++) pen.on(at + (d > 0 ? -3 - i : 4 + i), y + 2 - jump, touch.glasses);
    }
    if (touch.tache !== undefined) {
      for (let i = 0; i < 5; i++) pen.on(rim - d * i, y + 7, touch.tache);
      for (let i = 1; i < 6; i++) pen.on(rim - d * i, y + 8, touch.tache);
      pen.on(rim - d * 6, y + 7, touch.tache);
      return;
    }
    if (touch.mute) return;
    const open = look.mouth.length > 2 || look.mouth[0]![0] === 'd';
    const lip = last(y + 8) + d;
    for (let i = 1; i < 5; i++) pen.on(lip - d * i, y + 8, i === 4 && !open ? skin.s : key.m!);
    if (open) for (let i = 1; i < 4; i++) pen.on(lip - d * i, y + 9, look.mouth.some((r) => r.includes('t')) ? key.t! : key.d!);
    return;
  }
  const steep = Math.abs(o) > 0.5;
  const m = Math.floor(cx) + Math.round(o * rx * 0.84);
  // The eye on the far side of the nose comes a pixel closer, and gets narrower where the head turns away.
  const L = m - 4 - wide + (d < 0 ? (steep ? 2 : 1) : 0);
  const R = m + 3 + wide - (d > 0 ? (steep ? 2 : 1) : 0);
  // Cheeks, out of the skin's own colours.
  for (const x of [L - 2, R + 2]) for (let i = 0; i < 2; i++) pen.on(x + i, y + 6, rosy);
  // The nose: light on its bridge, shade under its tip.
  const q = d || 1;
  pen.on(m + d, y + 4, skin.l);
  pen.on(m + d, y + 5, skin.l);
  pen.on(m + d + q, y + 5, skin.s);
  pen.on(m + d, y + 6, skin.s);
  pen.on(m + d + q, y + 6, skin.s);
  if (touch.freckles) for (const [i, j] of [[-3, 5], [-5, 6], [-2, 6], [4, 5], [3, 6], [6, 6]] as const) pen.on(m + i, y + j, mix(skin.S, skin.s, 0.75));
  put(look.eye, L, false, d < 0 && steep ? 1 : -9);
  put(look.eye, R, true, d > 0 && steep ? 1 : -9);
  put(d > 0 ? look.brow2 ?? look.brow : look.brow, L, false, d < 0 && steep ? 0 : -9);
  put(d > 0 ? look.brow : look.brow2 ?? look.brow, R, true, d > 0 && steep ? 0 : -9);
  if (look.light !== undefined) {
    for (const x of [d < 0 && steep ? L + 1 : L, R]) pen.on(x, y + look.light, PAPER);
    if (touch.lash && look.light) {
      if (!steep || d > 0) pen.on(L - 1, y + look.light, INK);
      if (!steep || d < 0) pen.on(R + 2, y + look.light, INK);
    }
  }
  if (touch.bushy) for (const [q, right] of [[L, false], [R, true]] as const) {
    const w = d !== 0 && steep && right === d > 0 ? 2 : 3;
    const b = right === d > 0 || !look.brow2 ? look.brow : look.brow2;
    if (b !== DOWN) for (let i = 0; i < w; i++) pen.on(right ? q + 1 - i : q + i, y + b.y + 1, brow);
  }
  if (touch.lines) {
    pen.on(L - 2, y + 3, skin.s);
    pen.on(R + 3, y + 3, skin.s);
    pen.on(m + d - 4, y + 7, skin.s);
    pen.on(m + d + 4, y + 7, skin.s);
  }
  if (touch.glasses !== undefined) {
    rim6(L - 2, d < 0 && steep ? 2 : d < 0 ? 1 : 0, false);
    rim6(R - 2, d > 0 && steep ? 2 : d > 0 ? 1 : 0, true);
    for (let x = L + 4; x < R - 2; x++) pen.on(x, y + 2 - jump, touch.glasses);
    // One wire to the ear we see.
    if (d) for (let i = 0; i < 5; i++) pen.on(d > 0 ? L - 3 - i : R + 4 + i, y + 2 - jump, touch.glasses);
  }
  if (touch.beard) {
    // Short, and only where the chin is.
    const under = Math.floor(cy + ry + 0.9);
    for (let j = 0; j <= touch.beard; j++) for (let i = -2 - j; i <= 2 + j; i++) pen.on(m - d + i, under - j - 1 + (Math.abs(i) > 2 ? -1 : 0), brow);
  }
  if (touch.mute) return;
  const rows = look.mouth;
  const w = rows[0]!.length;
  const left = m + d - Math.floor(w / 2) + (w & 1 ? 0 : d > 0 ? 0 : 1);
  const down = touch.tache === undefined ? 0 : 9 - look.my;
  rows.forEach((row, j) => {
    // The corner that goes up is on the side we see more of.
    for (let i = 0; i < w; i++) {
      const ch = row[d > 0 ? w - 1 - i : i]!;
      if (ch !== '.') pen.on(left + i, y + look.my + down + j, key[ch]!);
    }
  });
  if (touch.tache !== undefined) TACHE.forEach((row, j) => {
    for (let i = 0; i < 9; i++) if (row[i] === 'h') pen.on(m + d - 4 + i, y + 6 + j, touch.tache!);
  });
};

import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { INK } from '../../Figure.ts';
import { BIG, TINY, paintText, textWidth, type Face as Letters } from '../../Font.ts';
import { C, type Ramp } from '../../Palette.ts';
import { glass, type V3 } from './Solid.ts';

export const CHROME: Ramp = [0x46526f, 0x7480a0, 0xa9adc6, 0xd3d3e0, C.paper];
export const RUBBER: Ramp = [INK, 0x20284a, 0x2f3a5a, 0x4a5880, 0x7c8db0];
export const CAB: Ramp = [0x865032, 0xdc9238, C.taxi, 0xfad162, 0xffe9a6];
export const BONE: Ramp = [0x8f8494, 0xc9b9a9, C.cream, 0xfaecd0, 0xfff8e8];
export const GLASS = [0x33456a, 0x4a6188, 0x6f94b4, 0xa6ccd9] as const;
/** A tail light that is on, but not braking: a coal. The brake light is a drawing of its own that is laid over it. */
export const COAL = 0xc62f3f;
export const AMBER = 0xff9a3c;
export const LAMPLIGHT = 0xffe9b0;

export const text = (b: Bitmap, cx: number, y: number, s: string, rgb: number, face: Letters = TINY, mat: number = MAT.solid): void =>
  paintText(b, Math.round(cx - textWidth(face, s) / 2), y, s, rgb, face, mat);

/** Letters of the big face, every pixel `n` wide, lit along the top and with a shadow thrown to the lower right. */
export const huge = (s: string, n: number, t: readonly [low: number, mid: number, light: number], shade = -1): Bitmap => {
  const g = new Bitmap(textWidth(BIG, s), 7);
  paintText(g, 0, 0, s, 1, BIG);
  const b = new Bitmap(g.w * n + n, 7 * n + n);
  const on = (x: number, y: number): boolean => x >= 0 && y >= 0 && g.mat(Math.floor(x / n), Math.floor(y / n)) !== 0;
  if (shade >= 0) for (let k = 1; k < n; k++) for (let y = 0; y < g.h * n; y++) for (let x = 0; x < g.w * n; x++) if (on(x, y)) b.px(x + k, y + k, shade);
  for (let y = 0; y < g.h * n; y++) {
    for (let x = 0; x < g.w * n; x++) if (on(x, y)) b.px(x, y, !on(x, y - 1) ? t[2] : !on(x, y + 1) ? t[0] : t[1]);
  }
  return b;
};

/** Cuts the corners of a rectangle in even steps. */
export const round = (b: Bitmap, x: number, y: number, w: number, h: number, cuts: readonly number[], lower: readonly number[] = []): void => {
  cuts.forEach((c, j) => { for (let i = 0; i < c; i++) { b.clearPx(x + i, y + j); b.clearPx(x + w - 1 - i, y + j); } });
  lower.forEach((c, j) => { for (let i = 0; i < c; i++) { b.clearPx(x + i, y + h - 1 - j); b.clearPx(x + w - 1 - i, y + h - 1 - j); } });
};

/** A tyre seen from behind, with its tread, standing on the lower edge of the drawing. */
export const tyre = (b: Bitmap, x: number, w: number, h: number): void => {
  b.rect(x, b.h - h, w, h, RUBBER[1]).vline(x, b.h - h, h, RUBBER[2]).vline(x + w - 1, b.h - h, h, INK);
  for (let y = b.h - h; y < b.h; y += 3) b.hline(x + 2, y, 3, INK).hline(x + w - 5, y + 1, 3, INK);
};

/** A pane with sky in its upper left and one slanted streak. `u`, `v` in metres from its lower left corner, `w`, `h` its size. */
export const pane = (u: number, v: number, w: number, h: number, id: number): number => {
  const d = u + (h - v) * 0.9;
  const s = d / (w + h);
  return glass(v < h * 0.2 ? GLASS[0] : h - v < 0.05 ? GLASS[3] : s < 0.3 ? GLASS[2] : s > 0.5 && s < 0.58 ? GLASS[2] : s > 0.62 && s < 0.65 ? GLASS[2] : GLASS[1], id);
};

/** A wheel on the flank: tyre, rim, hub. -2 where there is none of it. */
export const wheel = (z: number, y: number, cz: number, r: number, rim: Ramp = CHROME): number => {
  const d = Math.hypot(z - cz, y - r);
  if (d < r * 0.18) return rim[1];
  if (d < r * 0.6) return z < cz ? rim[3] : rim[2];
  if (d < r) return RUBBER[1];
  return d < r + 0.09 && y > r * 0.4 ? INK : -2;
};

/** Plate of the state of haste. */
export const plate = (b: Bitmap, cx: number, y: number, s: string, ground: number = C.taxi, ink = 0x24386a): void => {
  const w = textWidth(TINY, s) + 6;
  const x = Math.round(cx - w / 2);
  b.rect(x - 1, y - 1, w + 2, 11, INK).rect(x, y, w, 9, ground).hline(x, y, w, mix(ground, C.paper, 0.6)).hline(x, y + 8, w, mix(ground, C.navy, 0.35));
  b.px(x + 1, y + 1, CHROME[0]);
  b.px(x + w - 2, y + 1, CHROME[0]);
  text(b, cx, y + 2, s, ink);
};

/** An upright face at the back, `w` metres wide. */
export const rear = (w: number, y: number, h: number): { o: V3; a: V3; b: V3 } => ({ o: [-w / 2, y, 0], a: [w, 0, 0], b: [0, h, 0] });
/** The left flank, from the back to the front. */
export const flank = (x: number, y: number, h: number, l: number, z = 0): { o: V3; a: V3; b: V3 } => ({ o: [x, y, z], a: [0, 0, l], b: [0, h, 0] });
/** A lid or a roof. */
export const lid = (w: number, y: number, z: number, l: number, rise = 0): { o: V3; a: V3; b: V3 } => ({ o: [-w / 2, y, z], a: [w, 0, 0], b: [0, rise, l] });

/** Who sits in there, seen through the rear window: larger than life, or nobody would see them. */
export const HEADS = {
  /** The driver in a flat cap, with ears. */
  cap: {
    rows: [
      '.....ccccccc....', '...ccCCCCcccc...', '..cCCCcccccccc..', '..cCCcccccccccc.', '..ccccccccccccc.', '..hhhhhhhhhhhh..', '.ehHHhhhhhhhhhe.', '.eehHhhhhhhhhee.', '..ehhhhhhhhhhe..',
      '...hhhhhhhhhh...', '....ssssssSS....', '....ssssssSS....', '..jjjjjjjjjjjj..', '.jJJjjjjjjjjjjj.', 'jJJjjjjjjjjjjjjj'],
    key: { c: 0x3d4a78, C: 0x6276a6, h: 0x2a2440, H: 0x463a5c, e: 0xc78a66, s: 0xc78a66, S: 0x96624e, j: 0x3f6f8a, J: 0x5f93aa },
  },
  /** A bun, and earrings. */
  bun: {
    rows: [
      '......hhhh......', '.....hHHhhh.....', '.....hHhhhh.....', '......hhhh......', '....hhhhhhhh....', '...hHHhhhhhhh...', '..hHHhhhhhhhhh..', '..hHhhhhhhhhhh..', '..hhhhhhhhhhhh..',
      '..hhhhhhhhhhhh..', '.y.hhhhhhhhhh.y.', '.y..ssssssSS..y.', '....ssssssSS....', '...ppppppppppp..', '..pPPpppppppppp.', '.pPPpppppppppppp'],
    key: { h: 0x9a4636, H: 0xc96c4c, s: 0xd99a72, S: 0xa8694f, y: 0xffd766, p: 0xc75f8c, P: 0xea92b4 },
  },
  /** He sits the wrong way round and looks at whoever rides behind. */
  dog: {
    rows: [
      '..ddd......ddd..', '.ddddllllllDddd.', 'ddddlLLlllllDddd', 'dddlLLlllllllDdd', 'dddlLlllllllllDd', 'ddllkkllllkkllDd', '.dllkwllllkwll..', '..llkkllllkkll..', '...lllwwwwlll...', '..llwwkkkkwwll..',
      '..lwwwwkkwwwwl..', '..lwwkwwwwkwwl..', '...wwwkppkwww...', '..RRRRwppwRRRR..', '...RRRRppRRRR...', '...llllpPllll...', '...lllllllll....'],
    key: { d: 0x7a4a36, D: 0x643a30, l: 0xd08a4c, L: 0xedb878, w: 0xfaeed4, k: INK, p: 0xff8aa0, P: 0xd8627c, R: 0xe0454f },
  },
  /** A child that waves out of the back window. */
  child: {
    rows: [
      '................ss.ss.', '....hhhhhhhh....sssss.', '...hhHHHhhhhh...ssssS.', '..hhHHhhhhhhhh...ssS..', '..hhhssshhshh...ggg..', '..hsLLssssssh...ggg..', '..EsshhsshhsSE..gggg..', '..EssksssskSSE..ggg...', '...ssksssskSS..gggg...',
      '...sLsssssssS..ggg....', '...ssswwwwsSS.gggg....', '....ssrrrrsS..ggg.....', '.....sssssS..gggg.....', '......SSSS..gggg......', '...ggggggggggggg......', '..gGGggggggggggg......', '.gGGgggggggggggg......'],
    key: { h: 0x4a2f3c, H: 0x76505a, s: 0xe3a877, S: 0xb97c57, L: 0xf6cb9e, E: 0xc98a62, k: INK, w: C.paper, r: 0x6a3a38, g: 0x5fb47c, G: 0x9adba4 },
  },
  /** Big curls, big headphones. */
  curls: {
    rows: [
      '.....hhhhhhh....', '...hhHHhhHHhhh..', '..hHHhhhHhhhhhh.', '..hHhhHHhhhHHhh.', '.hhhhHHhhhHHhhhh', '.yyhhhhhhhhhhhyy', 'yYyyhhHHhhHhhyyy', 'yYyyhhHhhhhhhyyy', 'yyyyhhhhhhHhhyyy', '.yyhhhHhhhhhhhy.',
      '..hhhhhhHHhhhh..', '...hhhhhhhhhh...', '.....ssssSS.....', '...tttttttttt...', '..tTTttttttttt..', '.tTTttttttttttt.'],
    key: { h: 0x3f2c50, H: 0x67507c, y: 0xffc93c, Y: 0xfff0b0, s: 0x8a5a4a, S: 0x6a4238, t: 0xf0906a, T: 0xffbe9a },
  },
} as const;
export type Head = keyof typeof HEADS;
export const head = (h: Head): Bitmap => {
  const { rows, key } = HEADS[h];
  return new Bitmap(Math.max(...rows.map((r) => r.length)), rows.length).art(0, 0, rows, key);
};
export const inGlass = (m: number): boolean => m >= MAT.window && m < MAT.neon;

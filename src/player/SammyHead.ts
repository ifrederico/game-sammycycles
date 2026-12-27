import type { Ramp } from '../art/Palette.ts';
import { SET, paint, type PixelSprite } from './PixelSprite.ts';

export const FACE_NAMES = ['calm', 'blink', 'grin', 'joy', 'focus', 'alarm', 'aside', 'effort', 'strain', 'phew'] as const;
export type Face = (typeof FACE_NAMES)[number];
export type HelmetStyle = 'classic' | 'skate' | 'racer' | 'cap' | 'crown';

export const INK = 0x141a30;
export const SKIN: Ramp = [0x8f4a3a, 0xc27a56, 0xe39d74, 0xf6be95, 0xffd9b4];
/** The hair he was born with. */
export const CHESTNUT: Ramp = [0x4a2630, 0x743b34, 0x9d5638, 0xc27c46, 0xe2a866];

/** Head without its outline, from under the helmet's rim to the chin. Hair covers the ear. The nose is the last column. */
const SKULL = [
  '.hHhhhkkkkkkkkk.',
  '.hHHhhSSSSSSSSS.',
  'hhHHhSSSSSSSSSS.',
  'hhHhhSSSSSSSSSSS',
  'hhHhhsSSSSSSSSSS',
  '.hHhlsSSSSSSSSS.',
  '.hhl.ssSSSSSSS..',
  '..h...sssssss...',
];

/** A part of the face: where its middle belongs, in columns and rows of the skull, and its pixels. */
interface Part {
  x: number;
  y: number;
  rows: readonly string[];
  /** What is drawn instead where a low helmet leaves too little room. */
  small?: readonly string[];
}

const at = (x: number, y: number, ...rows: string[]): Part => ({ x, y, rows });
/** The same thing twice, for eyes and cheeks. */
const pair = (x: number, gap: number, y: number, ...rows: string[]): [Part, Part] => [at(x - gap / 2, y, ...rows), at(x + gap / 2, y, ...rows)];

const OPEN = ['we', 'ee', 'ee'];
const SMILE: Part = { ...at(9.5, 5.5, '...m', 'mmm.'), small: ['mmm'] };
const LAUGH: Part = { ...at(10, 5.5, 'mwwwm', '.mtm.'), small: ['mwwm'] };
const CHEEKS = pair(9.5, 7, 4, 'b');

/**
 * What is in the face. These are never turned with the head, only moved: an eye of two pixels by three has to stay two by
 * three, and the same as the other one. `eyes` come first and get their place first.
 */
const FACES: Record<Face, { eyes: readonly [Part, Part]; rest: readonly Part[] }> = {
  calm: { eyes: pair(9.5, 4, 2, ...OPEN), rest: [SMILE, ...CHEEKS] },
  blink: { eyes: pair(9.5, 4, 3, 'ee'), rest: [SMILE, ...CHEEKS] },
  grin: { eyes: pair(9.5, 4, 2, ...OPEN), rest: [LAUGH, ...CHEEKS] },
  joy: { eyes: pair(9.5, 4, 2.5, '.e.', 'e.e'), rest: [LAUGH, ...CHEEKS] },
  focus: { eyes: pair(9.5, 4, 2, 'll', 'we', 'ee'), rest: [at(9.5, 5, 'mmmm')] },
  aside: { eyes: pair(7.5, 4, 2, ...OPEN), rest: [at(7.5, 5.5, '...m', 'mmm.'), ...pair(7.5, 7, 4, 'b')] },
  // Working, and too busy to smile; teeth together; and all the air out again.
  effort: { eyes: pair(9.5, 4, 2, 'll', 'we', 'ee'), rest: [at(9.5, 5.5, 'mm'), ...CHEEKS] },
  strain: { eyes: pair(9.5, 4, 2, 'll', 'we', 'ee'), rest: [{ ...at(9.5, 5.5, '.mmm.', 'mwwwm'), small: ['mwwm'] }, ...CHEEKS] },
  phew: { eyes: pair(9.5, 4, 3, 'ee'), rest: [at(10, 5.5, 'mm', 'mm'), ...CHEEKS] },
  alarm: { eyes: pair(9.5, 4, 1.5, 'www', 'wew', 'wew', 'www'), rest: [at(9.5, 5.5, 'mm', 'mm')] },
};

/** Column 0 of each helmet is column 0 of the skull; `x`, `y` shift the block. */
const HELMETS: Record<HelmetStyle, { x: number; y: number; rows: readonly string[] }> = {
  // Cream shell, one bold stripe in the jacket's colour running over the crown.
  classic: {
    x: 0,
    y: 0,
    rows: [
      '.....4444jjj....',
      '...4444444Jjj2..',
      '..444444422Jjj2.',
      '.4444422222Jjj2.',
      '.44222222222jjj2',
      '122222222222jjj2',
      '1111111111111iii1',
    ],
  },
  // Deep bucket that covers the ear, with a sticker.
  skate: {
    x: 0,
    y: 0,
    rows: [
      '.....4443333....',
      '...444433332222.',
      '..44443333322222',
      '.444333jjj322222',
      '.443333jjj322222',
      '2333333jjj322222',
      '22222222222222222',
      '222221..........',
      '122221..........',
      '122221..........',
      '.12211..........',
      '..111...........',
    ],
  },
  // Long and low, three vents, a pointed tail that stands clear of the neck.
  racer: {
    x: -6,
    y: 1,
    rows: [
      '..........4444433.....',
      '......4444444433333...',
      '...444444004440033300.',
      '.44443330033300333002.',
      '3333333333333333333322',
      '....111111111111111111',
    ],
  },
  // Soft cap, long brim, button on top.
  cap: {
    x: 0,
    y: 0,
    rows: [
      '.......11.......',
      '....444433322...',
      '..4444333333222.',
      '.44443333333222.',
      '.44333333333322.',
      '1jjjjjjjjjjjjjj2',
      '1111111111444333333',
      '..........111111111',
    ],
  },
  // Hair, and a crown on top of it.
  crown: {
    x: 0,
    y: -4,
    rows: [
      '...4....4....4..',
      '...4....4....4..',
      '..444..444..342.',
      '..4443444333332.',
      '..444333333322..',
      '..433tt33tt322..',
      '..433tt33tt322..',
      '.h1111111111111h',
      '.hHHHhhhHHhhhhh.',
      'hhHHhhhhHhhhhhhh',
      'hhHhhhhhhhhhhhhh',
    ],
  },
};

/** Pixels by which the brow of a slipped helmet goes up, and its back down. */
const SLIP = { up: 5, down: 3 } as const;
/**
 * A helmet that has slipped to the back of his head: every column of it moves by whole pixels, so that its edges stay clean. What it has covered before comes
 * out in front of it.
 */
const slipped = (rows: readonly string[]): string[] => {
  const wide = Math.max(...rows.map((row) => row.length));
  const out = Array.from({ length: rows.length + SLIP.up + SLIP.down }, () => new Array<string>(wide).fill('.'));
  rows.forEach((row, y) => [...row].forEach((c, x) => (out[y + SLIP.up + SLIP.down - Math.round((x / (wide - 1)) * (SLIP.up + SLIP.down))]![x] = c)));
  return out.map((row) => row.join(''));
};
/** His brow, and the hair that falls into it. */
const BROW = ['.....hhhhhhhh...', '...hhHHHHHHhhh..', '..hHHHhHHhhHHhh.', '..hHHhhHhhShHhS.', '.hHHhhSShSSShSS.'];

const W = 30;
const H = 24;
const OX = 7;
const OY = 6;
/** The neck joint sits under the back half of the jaw. The head turns around it. */
const PX = OX + 6.5;
const PY = OY + 14.5;

/** Steps in a full turn. */
export const HEAD_STEPS = 32;
/** The largest distance of any pixel from the joint. */
const REACH = 26;
const SIDE = REACH * 2 + 1;

/** How much worse it is for one part of the face to touch another than to touch the edge. */
const TOUCH = 9;

/** A finished head: x and y from the joint, and a colour, one after the other. */
export type HeadCut = Int32Array;

/** Turns a block of pixels by quarters, which is the only turn that does not hurt it. */
const quarter = (rows: readonly string[], q: number): readonly string[] => {
  for (; q > 0; q--) {
    const from = rows;
    rows = Array.from({ length: from[0]!.length }, (_, y) => from.map((row) => row[from[0]!.length - 1 - y]).join(''));
  }
  return rows;
};

export class Head {
  /** As it should sit, and slipped. */
  private readonly skulls: readonly [PixelSprite, PixelSprite];
  private readonly key: Readonly<Record<string, number>>;
  private readonly cuts = new Map<number, HeadCut>();

  constructor(style: HelmetStyle, helmet: Ramp, jacket: Ramp, hair: Ramp) {
    this.key = {
      0: helmet[0], 1: helmet[1], 2: helmet[2], 3: helmet[3], 4: helmet[4],
      i: jacket[1], j: jacket[2], J: jacket[3],
      k: SKIN[1], s: SKIN[2], S: SKIN[3], b: 0xef8a76,
      l: hair[1], h: hair[2], H: hair[3],
      e: INK, w: 0xffffff, m: 0x7a2b35, t: 0xe2566a,
    };
    const h = HELMETS[style];
    this.skulls = [
      paint(W, H, PX, PY, this.key, [[OX, OY + 7, SKULL], [OX + h.x, OY + h.y, h.rows]]),
      paint(W, H, PX, PY, this.key, [[OX, OY + 7, SKULL], [OX, OY + 2, BROW], [Math.max(0, OX + h.x - 2), OY + h.y - SLIP.up, slipped(h.rows)]]),
    ];
  }

  /** The head with this face, turned to the left by so many steps. `askew`: his helmet has slipped. */
  cut(face: Face, step: number, askew = false): HeadCut {
    step = ((step % HEAD_STEPS) + HEAD_STEPS) % HEAD_STEPS;
    const id = (FACE_NAMES.indexOf(face) * 2 + (askew ? 1 : 0)) * HEAD_STEPS + step;
    let c = this.cuts.get(id);
    if (!c) this.cuts.set(id, (c = this.make(face, step, this.skulls[askew ? 1 : 0])));
    return c;
  }

  private make(face: Face, step: number, skull: PixelSprite): HeadCut {
    const { key } = this;
    const angle = (step / HEAD_STEPS) * Math.PI * 2;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const grid = new Int32Array(SIDE * SIDE);
    for (let y = -REACH; y <= REACH; y++) {
      for (let x = -REACH; x <= REACH; x++) grid[(y + REACH) * SIDE + x + REACH] = skull.at(PX + x * c - y * s, PY + x * s + y * c);
    }
    const bare = grid.slice();
    const skin = (x: number, y: number): boolean => {
      const v = bare[(y + REACH) * SIDE + x + REACH]! & 0xffffff;
      return v === SKIN[1] || v === SKIN[2] || v === SKIN[3];
    };
    /** How bad it is to stand next to this pixel: hair and helmet are, and what is in the face already is worse. */
    const harm = (x: number, y: number): number => (!skin(x, y) ? 1 : grid[(y + REACH) * SIDE + x + REACH] === bare[(y + REACH) * SIDE + x + REACH] ? 0 : TOUCH);
    const q = Math.round(step / (HEAD_STEPS / 4)) % 4;

    /** What is wrong with a place for a part: 0 is skin all around. */
    const crowd = (rows: readonly string[], left: number, top: number): number => {
      let n = 0;
      for (let y = -1; y <= rows.length; y++) {
        for (let x = -1; x <= rows[0]!.length; x++) {
          const on = (rows[y]?.[x] ?? '.') !== '.';
          const by = on || (rows[y]?.[x - 1] ?? '.') !== '.' || (rows[y]?.[x + 1] ?? '.') !== '.' || (rows[y - 1]?.[x] ?? '.') !== '.' || (rows[y + 1]?.[x] ?? '.') !== '.';
          if (by) n += harm(left + x, top + y) * (on ? 3 : 1);
        }
      }
      return n;
    };
    const lay = (rows: readonly string[], left: number, top: number): void => {
      rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) if (row[x] !== '.') grid[(top + y + REACH) * SIDE + left + x + REACH] = key[row[x]!]! | SET;
      });
    };
    /** Where the corner of a part would be if pixels had no size. */
    const corner = (p: Part, rows: readonly string[]): [number, number] => {
      const u = OX + p.x + 0.5 - PX;
      const v = OY + 7 + p.y + 0.5 - PY;
      return [u * c + v * s - (rows[0]!.length - 1) / 2, v * c - u * s - (rows.length - 1) / 2];
    };

    const { eyes, rest } = FACES[face];
    const eye = quarter(eyes[0].rows, q);
    const [ax, ay] = corner(eyes[0], eye);
    const [bx, by] = corner(eyes[1], eye);
    // Both eyes move together, to the nearest place where neither of them touches anything.
    const wide = Math.round(bx - ax);
    const high = Math.round(by - ay);
    let best = Infinity;
    let ex = 0;
    let ey = 0;
    const mx = (ax + bx - wide) / 2;
    const my = (ay + by - high) / 2;
    for (let y = Math.round(my) - 2; y <= Math.round(my) + 2; y++) {
      for (let x = Math.round(mx) - 2; x <= Math.round(mx) + 2; x++) {
        const cost = (crowd(eye, x, y) + crowd(eye, x + wide, y + high)) * 4 + (x - mx) ** 2 + (y - my) ** 2;
        if (cost < best) [best, ex, ey] = [cost, x, y];
      }
    }
    lay(eye, ex, ey);
    lay(eye, ex + wide, ey + high);
    for (const p of rest) {
      for (const drawn of p.small ? [p.rows, p.small] : [p.rows]) {
        const rows = quarter(drawn, q);
        const [px, py] = corner(p, rows);
        const far = drawn.length > 1 || drawn[0]!.length > 1 ? 2 : 0;
        let least = Infinity;
        let X = 0;
        let Y = 0;
        for (let y = Math.round(py) - far; y <= Math.round(py) + far; y++) {
          for (let x = Math.round(px) - far; x <= Math.round(px) + far; x++) {
            const cost = crowd(rows, x, y) * 2 + (x - px) ** 2 + (y - py) ** 2;
            if (cost < least) [least, X, Y] = [cost, x, y];
          }
        }
        const bad = crowd(rows, X, Y);
        if (bad >= TOUCH && drawn === p.rows && p.small) continue;
        // A cheek that finds no room is not missed.
        if (far || !bad) lay(rows, X, Y);
        break;
      }
    }

    const out: number[] = [];
    for (let y = -REACH; y <= REACH; y++) {
      for (let x = -REACH; x <= REACH; x++) {
        const v = grid[(y + REACH) * SIDE + x + REACH]!;
        if (v) out.push(x, y, v & 0xffffff);
      }
    }
    return Int32Array.from(out);
  }
}

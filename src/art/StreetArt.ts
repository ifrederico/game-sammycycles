import { Rng } from '../utils/Random.ts';
import type { Atlas } from './Atlas.ts';
import { Bitmap, MAT, mix } from './Bitmap.ts';
import { BIG, TINY, paintText, textWidth, type Face } from './Font.ts';
import { C, R, type Ramp } from './Palette.ts';

/**
 * Everything that stands, parks or drives on the street. Vehicles and gameplay objects wear a dark ink
 * outline; furniture on the far sidewalk is edged in a deep shade of its own colour so it stays behind Sammy.
 */
export interface VehicleSpec {
  /** Wheel hubs, x from the sprite's anchor (+ = right). A hub rides one wheel radius above the road. */
  readonly wheels: readonly number[];
  readonly wheel: 's' | 'l';
  /** Head and tail lights from the anchor, y up. */
  readonly lamp: readonly [number, number];
  readonly tail: readonly [number, number];
}

const TAXI: VehicleSpec = { wheels: [-17, 18], wheel: 's', lamp: [29, 9.5], tail: [-27, 8] };
const HATCH: VehicleSpec = { wheels: [-15, 14], wheel: 's', lamp: [22.5, 10.5], tail: [-23, 12.5] };
const VINTAGE: VehicleSpec = { wheels: [-18, 19], wheel: 's', lamp: [30, 10], tail: [-31, 13.5] };
const VAN: VehicleSpec = { wheels: [-20, 22], wheel: 'l', lamp: [34, 11.5], tail: [-34, 14] };
/** The wheels of parked bikes are part of the drawing. */
const PEDAL: VehicleSpec = { wheels: [], wheel: 's', lamp: [22, 17], tail: [-11, 20] };

export const VEHICLES: Record<string, VehicleSpec> = {
  'car-hatch-0': HATCH,
  'car-vintage-0': VINTAGE, 'car-vintage-1': VINTAGE,
  'van-2': VAN,
  'truck-icecream': { wheels: [-20, 23], wheel: 'l', lamp: [35, 11.5], tail: [-35, 12.5] },
  'bike-parked': PEDAL,
  scooter: { wheels: [-11, 11], wheel: 's', lamp: [11, 20], tail: [-16, 14] },
};

/* ------------------------------------------------------------------------------------------- tools */

type Pt = readonly [number, number];

/** Lettering on a drawing, and what it covers. */
interface Writing {
  readonly x: number;
  readonly y: number;
  readonly ink: Bitmap;
  readonly under: Bitmap;
}

/** A bitmap whose single pixels chain like its other marks do, and which remembers what is written on it. */
class Pen extends Bitmap {
  private readonly writing: Writing[] = [];

  dot(x: number, y: number, rgb: number, mat: number = MAT.solid): this {
    this.px(x, y, rgb, mat);
    return this;
  }

  write(ink: Bitmap, x: number, y: number): this {
    this.writing.push({ x, y, ink, under: new Bitmap(ink.w, ink.h).blit(this, -x, -y) });
    return this.blit(ink, x, y);
  }

  /** The other side of the same thing: turned round, but still readable. */
  turned(): Pen {
    const out = new Pen(this.w, this.h).blit(this, 0, 0, true);
    for (const { x, y, ink, under } of this.writing) {
      const at = this.w - x - ink.w;
      out.blit(under, at, y, true).blit(ink, at, y);
    }
    return out;
  }
}

const INK = 0x141a30;
const GLOW = MAT.glow;
const LAMPLIGHT = 0xffe9b0;
const TAILLIGHT = 0xff5a4a;

const IRON: Ramp = [0x1c2540, 0x2b3452, 0x3e4a6c, 0x5d6f93, 0x90a2c0];
const CHROME: Ramp = [0x46526f, 0x7480a0, 0xa9adc6, 0xd3d3e0, C.paper];
const BONE: Ramp = [0x8f8494, 0xc9b9a9, C.cream, 0xfaecd0, 0xfff8e8];
const CAB: Ramp = [0x865032, 0xdc9238, C.taxi, 0xfad162, 0xffe9a6];
const APPLE: Ramp = [0x44683c, 0x6a9a48, 0x98c756, 0xb5d975, 0xdcefab];
const RUBBER: Ramp = [INK, 0x20284a, 0x2f3a5a, 0x4a5880, 0x7c8db0];

/** Height of a profile at x: straight runs between points. */
const along = (pts: readonly Pt[], x: number): number => {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i]!;
    const [x1, y1] = pts[i + 1]!;
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1);
  }
  return pts[pts.length - 1]![1];
};

/** Rectangle in road coordinates: lower left corner at (x, up), `up` pixels above the bottom edge. */
const slab = (bmp: Pen, x: number, up: number, w: number, h: number, rgb: number, mat: number = MAT.solid): void => {
  bmp.rect(x, bmp.h - up - h, w, h, rgb, mat);
};

/** Road-coordinate points (x, up) as bitmap points. */
const raise = (bmp: Pen, pts: readonly Pt[]): Pt[] => pts.map(([x, up]) => [x, bmp.h - up] as const);

/** Copies a mask into the drawing with lit top and left edges and shaded bottom and right ones. */
const emboss = (bmp: Pen, m: Pen, t: Ramp): void => {
  for (let y = 0; y < m.h; y++) {
    for (let x = 0; x < m.w; x++) {
      if (m.mat(x, y) === 0) continue;
      const up = m.mat(x, y - 1) === 0;
      const left = m.mat(x - 1, y) === 0;
      const c = up ? (left ? t[4] : t[3]) : left ? t[3] : m.mat(x, y + 1) === 0 || m.mat(x + 1, y) === 0 ? t[1] : t[2];
      bmp.dot(x, y, c);
    }
  }
};

const hull = (bmp: Pen, pts: readonly Pt[], t: Ramp): void => emboss(bmp, new Pen(bmp.w, bmp.h).poly(pts, 1), t);

const panel = (bmp: Pen, x: number, y: number, w: number, h: number, t: Ramp): void => {
  bmp.rect(x, y, w, h, t[2]);
  bmp.hline(x, y + h - 1, w, t[1]).vline(x + w - 1, y, h, t[1]);
  bmp.hline(x, y, w, t[3]).vline(x, y, h, t[3]);
  bmp.dot(x, y, t[4]);
};

/** A round post or pipe standing upright. */
const post = (bmp: Pen, x: number, y: number, w: number, h: number, t: Ramp): void => {
  bmp.rect(x, y, w, h, t[2]);
  bmp.vline(x, y, h, w > 1 ? t[3] : t[2]);
  if (w > 1) bmp.vline(x + w - 1, y, h, t[1]);
};

const label = (bmp: Pen, cx: number, y: number, text: string, rgb: number, face: Face = TINY, mat: number = MAT.solid): void => {
  const ink = new Bitmap(textWidth(face, text), face.height);
  paintText(ink, 0, 0, text, rgb, face, mat);
  bmp.write(ink, Math.round(cx - ink.w / 2), y);
};

/** The same thing on its way back, `name-left`: it faces the other way with its signs still readable. */
const twin = (atlas: Atlas, name: string, bmp: Pen): void => atlas.add(`${name}-left`, bmp.turned());

/** Turns the outermost pixels of a drawing into its outline, so it keeps its exact size. */
const inkRim = (bmp: Pen, rgb: number = INK): void => {
  const hit: number[] = [];
  for (let y = 0; y < bmp.h; y++) {
    for (let x = 0; x < bmp.w; x++) {
      if (bmp.mat(x, y) === 0) continue;
      if (bmp.mat(x - 1, y) && bmp.mat(x + 1, y) && bmp.mat(x, y - 1) && bmp.mat(x, y + 1)) continue;
      hit.push(x, y);
    }
  }
  for (let i = 0; i < hit.length; i += 2) bmp.dot(hit[i]!, hit[i + 1]!, rgb);
};

/** Outline for the far sidewalk: each edge pixel is a deep shade of whatever it touches. */
const selfEdge = (bmp: Pen, depth = 0.6): void => {
  const hit: number[] = [];
  for (let y = 0; y < bmp.h; y++) {
    for (let x = 0; x < bmp.w; x++) {
      if (bmp.mat(x, y) !== 0) continue;
      for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]] as const) {
        const c = bmp.get(x + dx, y + dy);
        if (c < 0) continue;
        hit.push(x, y, bmp.mat(x + dx, y + dy) === GLOW ? 0x4a3f52 : mix(c, 0x1a2240, depth));
        break;
      }
    }
  }
  for (let i = 0; i < hit.length; i += 3) bmp.dot(hit[i]!, hit[i + 1]!, hit[i + 2]!);
};

/** Trims a drawing and plants its lowest pixel on the ground, with `ax` as the horizontal anchor. */
const plant = (atlas: Atlas, name: string, bmp: Pen, ax?: number): void => {
  const t = bmp.trimmed();
  atlas.add(name, t.bmp, ax === undefined ? Math.floor(t.bmp.w / 2) : ax - t.dx, t.bmp.h);
};

/** Far-sidewalk furniture: coloured edge, then planted. */
const furnish = (atlas: Atlas, name: string, bmp: Pen, ax?: number, depth?: number): void => {
  selfEdge(bmp, depth);
  plant(atlas, name, bmp, ax);
};

const GLASS = [0x33456a, 0x4a6188, 0x6f94b4, 0xa6ccd9] as const;

/** Window glass inside a polygon: sky in the upper left, one slanted streak, darker towards the seats. */
const pane = (bmp: Pen, pts: readonly Pt[], id: number): void => {
  const m = new Pen(bmp.w, bmp.h).poly(pts, 1);
  let x0 = bmp.w;
  let y0 = bmp.h;
  let y1 = 0;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  for (let y = 0; y < m.h; y++) {
    for (let x = 0; x < m.w; x++) {
      if (m.mat(x, y) === 0) continue;
      const d = x - x0 + (y - y0) * 1;
      const c = y - y0 > (y1 - y0) * 0.72 ? GLASS[0] : d < (y1 - y0) * 0.7 ? GLASS[2] : d > (y1 - y0) + 2 && d < (y1 - y0) + 5 ? GLASS[2] : GLASS[1];
      bmp.dot(x, y, c, MAT.window + id);
    }
  }
  for (let x = 0; x < m.w; x++) {
    for (let y = 0; y < m.h; y++) {
      if (m.mat(x, y) === 0) continue;
      if (x - x0 < 3) bmp.dot(x, y, GLASS[3], MAT.window + id);
      break;
    }
  }
};

const paneRect = (bmp: Pen, x: number, y: number, w: number, h: number, id: number): void =>
  pane(bmp, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], id);

/** Somebody behind the glass. Only covers window pixels, so shoulders never spill onto the door. */
const sitter = (bmp: Pen, x: number, y: number, rows: readonly string[], rgb = 0x222c4c): void => {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const m = bmp.mat(x + i, y + j);
      if (row[i] !== ' ' && m >= MAT.window && m < MAT.neon) bmp.dot(x + i, y + j, rgb);
    }
  });
};
const DRIVER = [' ### ', '#####', ' ####', ' ### ', '#####', '######'] as const;
const CAP_DRIVER = [' ### ', '######', ' ####', ' ### ', '#####', '######'] as const;
const PASSENGER = [' ## ', '####', '####', ' ## ', '####'] as const;

/* ------------------------------------------------------------------------------------------ wheels */

/** Four frames of a quarter turn: a still highlight with four slots marching round the hub. */
const drawWheels = (atlas: Atlas): void => {
  for (const [size, d, rim, orbit, reach] of [['s', 11, 3.6, 2.35, 0.6], ['l', 14, 4.7, 2.9, 0.85]] as const) {
    const r = d / 2;
    for (let f = 0; f < 2; f++) {
      const bmp = new Pen(d, d);
      for (let y = 0; y < d; y++) {
        for (let x = 0; x < d; x++) {
          const dx = x + 0.5 - r;
          const dy = y + 0.5 - r;
          const dist = Math.hypot(dx, dy);
          if (dist > r) continue;
          const lit = -(dx + dy) / (dist || 1);
          let c: number = INK;
          if (dist <= rim) {
            c = lit > 0.2 ? CHROME[3] : CHROME[2];
            if (dist > rim - 1.1) c = lit > 0.7 ? CHROME[4] : lit < -0.7 ? CHROME[1] : c;
            for (let k = 0; k < 4; k++) {
              const a = (f / 4 + k) * (Math.PI / 2);
              if (Math.hypot(dx - Math.sin(a) * orbit, dy + Math.cos(a) * orbit) < reach) c = CHROME[0];
            }
            if (dist < 0.9) c = CHROME[4];
          } else if (dist <= r - 1) c = lit > 0.6 ? RUBBER[3] : RUBBER[1];
          bmp.dot(x, y, c);
        }
      }
      // Whole-pixel anchors: a small wheel is planted by its hub pixel, a big one by the middle of its four.
      atlas.add(`wheel-${size}-${f}`, bmp, Math.floor(r), Math.ceil(r));
    }
  }
};

/* ------------------------------------------------------------------------------------------- cars */

interface Shell {
  readonly w: number;
  readonly h: number;
  /** Silhouette from the rear bumper to the nose, in pixels above the road. */
  readonly top: readonly Pt[];
  readonly sill: number;
}

const shell = (s: Shell, t: Ramp): Pen => {
  const bmp = new Pen(s.w, s.h);
  for (let x = 0; x < s.w; x++) {
    const h = Math.round(along(s.top, x + 0.5));
    const slope = along(s.top, x + 2) - along(s.top, x - 1);
    const base = s.sill + ((x < 1 && h > s.sill + 4) || x > s.w - 2 ? 1 : 0);
    for (let up = base; up < h; up++) {
      const depth = h - 1 - up;
      let c = up < s.sill + 3 ? t[1] : t[2];
      if (depth === 1) c = slope > 1 ? t[4] : slope < -1.4 ? t[2] : t[3];
      bmp.dot(x, s.h - 1 - up, c);
    }
  }
  return bmp;
};

/** Dark hollows for the wheels, with a lit lip where the fender folds over them. */
const arches = (bmp: Pen, spec: VehicleSpec, t: Ramp): void => {
  const r = spec.wheel === 's' ? 5.5 : 7;
  for (const hub of spec.wheels) {
    const cx = hub + bmp.w / 2 + (r % 1);
    const cy = bmp.h - r;
    for (let y = 0; y < bmp.h; y++) {
      for (let x = 0; x < bmp.w; x++) {
        if (bmp.mat(x, y) === 0) continue;
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        const d = Math.hypot(dx, dy);
        if (d < r + 0.8) bmp.dot(x, y, INK);
        else if (d < r + 1.8 && dy < 1 && bmp.get(x, y) !== INK) bmp.dot(x, y, dx < 1 ? t[3] : t[1]);
      }
    }
  }
};

/** Chrome across both ends, painted only where there is body underneath. */
const bumpers = (bmp: Pen, up: number, reach: number, t: Ramp = CHROME): void => {
  for (const x0 of [0, bmp.w - reach]) {
    for (let x = x0; x < x0 + reach; x++) {
      for (let k = 0; k < 3; k++) if (bmp.mat(x, bmp.h - 1 - up - k)) bmp.dot(x, bmp.h - 1 - up - k, k === 2 ? t[4] : k === 1 ? t[2] : t[1]);
    }
  }
};

const seam = (bmp: Pen, x: number, up: number, h: number, t: Ramp): void => {
  slab(bmp, x, up, 1, h, t[1]);
};

const handle = (bmp: Pen, x: number, up: number, t: Ramp): void => {
  slab(bmp, x, up, 3, 1, t[4]);
  slab(bmp, x, up - 1, 3, 1, t[0]);
};

const TAXI_SHELL: Shell = {
  w: 62, h: 24, sill: 3,
  top: [[0, 4.6], [2, 7.2], [4, 9.4], [6, 11.3], [8, 12.2], [12, 13.2], [16.2, 15], [20.4, 18.9], [24.4, 22], [43.6, 22], [47, 19.4], [50.4, 16.2], [56.4, 13.9], [62, 13]],
};

const HATCH_SHELL: Shell = {
  w: 50, h: 23, sill: 3,
  top: [[0, 11], [1, 14], [4, 18], [8, 22], [11, 23], [25, 23], [28, 22], [36, 14.6], [46, 12.6], [49, 11], [50, 9.4]],
};
const VINTAGE_SHELL: Shell = {
  w: 66, h: 23, sill: 3,
  top: [[0, 12], [1, 16], [5, 16], [13, 14.4], [18, 15], [25, 21], [29, 22.6], [38, 22.6], [42, 21], [48, 15], [58, 14], [63, 13], [66, 9.6]],
};

const drawHatch = (atlas: Atlas): void => {
  const t = R.pink;
  const bmp = shell(HATCH_SHELL, t);
  slab(bmp, 2, 12, 46, 1, t[3]);
  arches(bmp, HATCH, t);
  bumpers(bmp, 4, 4, RUBBER);
  pane(bmp, raise(bmp, [[5, 14], [9.6, 20], [18, 20], [18, 14]]), 37);
  pane(bmp, raise(bmp, [[20, 14], [20, 20], [27.6, 20], [34.4, 14]]), 37);
  sitter(bmp, 23, 3, DRIVER);
  seam(bmp, 19, 4, 10, t);
  seam(bmp, 31, 4, 8, t);
  handle(bmp, 21, 11, t);
  slab(bmp, 32, 14, 2, 2, t[0]);
  slab(bmp, 46, 9, 3, 3, LAMPLIGHT, GLOW);
  slab(bmp, 1, 11, 2, 3, TAILLIGHT, GLOW);
  inkRim(bmp);
  atlas.add('car-hatch-0', bmp);
};

const drawVintage = (atlas: Atlas): void => {
  ([[R.cyan, BONE], [R.peach, BONE]] as const).forEach(([t, roof], v) => {
    const bmp = shell(VINTAGE_SHELL, t);
    for (let x = 16; x < 47; x++) {
      for (let y = 0; y < 23 - 15; y++) if (bmp.mat(x, y)) bmp.dot(x, y, bmp.get(x, y) === t[2] ? roof[2] : roof[4]);
    }
    arches(bmp, VINTAGE, t);
    slab(bmp, 3, 10, 58, 1, CHROME[4]);
    slab(bmp, 3, 9, 58, 1, CHROME[1]);
    bumpers(bmp, 4, 6);
    pane(bmp, raise(bmp, [[20, 15], [25.4, 20], [32, 20], [32, 15]]), 39);
    pane(bmp, raise(bmp, [[34, 15], [34, 20], [41, 20], [46, 15]]), 39);
    sitter(bmp, 36, 4, DRIVER);
    seam(bmp, 33, 4, 11, t);
    seam(bmp, 45, 4, 10, t);
    handle(bmp, 35, 13, t);
    slab(bmp, 61, 8, 4, 4, CHROME[2]);
    slab(bmp, 62, 9, 3, 3, LAMPLIGHT, GLOW);
    slab(bmp, 1, 12, 2, 3, TAILLIGHT, GLOW);
    inkRim(bmp);
    atlas.add(`car-vintage-${v}`, bmp);
  });
};

/* ------------------------------------------------------------------------------- vans and trucks */

/** Fills the wheel arches of a tall vehicle and gives it bumpers, sill and lights in one go. */
const undercarriage = (bmp: Pen, spec: VehicleSpec, x0: number, x1: number, up = 6): void => {
  slab(bmp, x0, up, x1 - x0, 3, RUBBER[1]);
  slab(bmp, x0, up + 2, x1 - x0, 1, RUBBER[2]);
  const cy = bmp.h - 7;
  for (const hub of spec.wheels) {
    const cx = hub + bmp.w / 2;
    for (let y = bmp.h - 16; y < bmp.h - up; y++) {
      for (let x = 0; x < bmp.w; x++) if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < 8.4) bmp.dot(x, y, INK);
    }
  }
};

const dumplingFace = (bmp: Pen, x: number, y: number): void => {
  bmp.art(x, y, [
    '....w.w....',
    '...wswsw...',
    '..wwswsww..',
    '.wwwwwwwww.',
    '.wwkwwwkwws',
    'wwwkwwwkwws',
    'wppwkkkwpps',
    'wwwwwkwwwss',
    '.wwwwwwwss.',
    '..sssssss..',
  ], { w: 0xfff3d9, s: 0xdcbf9c, k: INK, p: C.peach });
};

const drawVan = (atlas: Atlas): void => {
  const w = 72;
  const h = 36;
  const bmp = new Pen(w, h);
  const body = R.red;
  hull(bmp, raise(bmp, [[1, 7], [1, 33], [3, 35], [50, 35], [53, 33.6], [61, 20.4], [69, 17.4], [71, 14], [71, 7]]), body);
  // Lower half in a second colour, like every hand-painted delivery van in Brooklyn.
  const low = R.taxi;
  slab(bmp, 1, 7, 70, 5, low[2]);
  slab(bmp, 1, 11, 70, 1, low[4]);
  slab(bmp, 1, 7, 70, 1, low[1]);
  undercarriage(bmp, VAN, 1, 71, 5);
  slab(bmp, 0, 5, 5, 3, CHROME[2]);
  slab(bmp, 0, 7, 5, 1, CHROME[4]);
  slab(bmp, 66, 5, 6, 3, CHROME[2]);
  slab(bmp, 66, 7, 6, 1, CHROME[4]);
  pane(bmp, raise(bmp, [[48, 21], [48, 31], [53, 31], [59.4, 21]]), 41);
  sitter(bmp, 50, 6, CAP_DRIVER);
  bmp.vline(46, 3, 24, body[1]).vline(58, 17, 8, body[1]).hline(47, 16, 11, body[3]);
  slab(bmp, 48, 17, 3, 1, body[0]);
  slab(bmp, 58, 20, 3, 4, INK);
  slab(bmp, 58, 21, 2, 2, CHROME[2]);
  slab(bmp, 68, 9, 3, 4, CHROME[1]);
  slab(bmp, 69, 10, 2, 3, LAMPLIGHT, GLOW);
  slab(bmp, 1, 12, 2, 4, TAILLIGHT, GLOW);
  dumplingFace(bmp, 2, 6);
  label(bmp, 29.5, 5, 'LUCKY', C.taxi, BIG);
  label(bmp, 29.5, 14, 'DUMPLING', C.paper);
  bmp.outline(INK);
  atlas.add('van-2', bmp);
};

const SPRAY = 0x252b52;

/** Fat graffiti lettering: BIG glyphs doubled, two-tone, thrown shadow, dark edge, loose baseline. */
const bubble = (bmp: Pen, x: number, y: number, text: string, colours: readonly number[], track = 1): number => {
  const ink = new Pen([...text].reduce((sum, ch) => sum + textWidth(BIG, ch) * 2 + track, 6 - track), 21);
  let at = 0;
  [...text].forEach((ch, n) => {
    const w = textWidth(BIG, ch);
    const g = new Pen(w, 7);
    paintText(g, 0, 0, ch, 1, BIG);
    const c = colours[n % colours.length]!;
    const layer = new Pen(w * 2 + 6, 20);
    const on = (i: number, j: number): boolean => i >= 0 && j >= 0 && g.mat(i >> 1, j >> 1) !== 0;
    for (let j = 0; j < 14; j++) for (let i = 0; i < w * 2; i++) if (on(i, j)) layer.dot(i + 3, j + 3, SPRAY).dot(i + 4, j + 4, SPRAY);
    for (let j = 0; j < 14; j++) {
      for (let i = 0; i < w * 2; i++) {
        if (!on(i, j)) continue;
        // Fade downwards, one bright lick along the top of each stroke.
        const lick = !on(i, j - 1) && on(i + 1, j) && i % 6 < 4 && j < 8;
        layer.dot(i + 2, j + 2, lick ? mix(c, C.paper, 0.72) : j < 6 ? c : j < 8 && (i + j) % 2 === 0 ? c : mix(c, 0x4a3f7a, 0.3));
      }
    }
    layer.outline(SPRAY);
    ink.blit(layer, at, n % 2);
    at += w * 2 + track;
  });
  bmp.write(ink, x - 1, y - 2);
  return at + 1;
};

const softServe = (bmp: Pen, x: number, y: number): void => {
  bmp.art(x, y, [
    '......pp......',
    '.....pppw.....',
    '....ppwppp....',
    '...pppppdd....',
    '..ppwwpppppp..',
    '.pppppppppddd.',
    '.ddpwwppppppp.',
    'pppppppppppddd',
    '.kkkkkkkkkkkk.',
    '..aAaAaAaAab..',
    '..AaAaAaAabb..',
    '...AaAaAab....',
    '...aAaAabb....',
    '....aAabb.....',
    '....AaAb......',
    '.....aAb......',
  ], { p: C.pink, w: 0xffd9e6, d: 0xc24f80, k: 0x9a5a34, a: 0xeeb266, A: 0xcf8a45, b: 0xa8653a });
};

const drawIceCreamTruck = (atlas: Atlas): void => {
  const w = 74;
  const h = 42;
  const bmp = new Pen(w, h);
  const spec = VEHICLES['truck-icecream']!;
  hull(bmp, raise(bmp, [[1, 7], [1, 28], [3, 30], [52, 30], [56, 28], [64, 19], [71, 17], [73, 14], [73, 7]]), BONE);
  slab(bmp, 1, 7, 72, 6, C.pink);
  slab(bmp, 1, 12, 72, 1, R.pink[4]);
  for (let x = 1; x < 73; x += 6) slab(bmp, x, 13, 3, 1, C.pink);
  undercarriage(bmp, spec, 1, 73, 5);
  pane(bmp, raise(bmp, [[51, 18], [51, 27], [55, 27], [62.4, 18]]), 44);
  sitter(bmp, 52, 16, CAP_DRIVER);
  bmp.vline(49, 13, 17, BONE[1]);
  // Serving hatch under a striped awning.
  bmp.rect(22, 16, 24, 11, INK).rect(23, 17, 22, 9, GLASS[1], MAT.window + 45).rect(23, 17, 22, 3, GLASS[2], MAT.window + 45);
  sitter(bmp, 29, 19, [' ### ', '#####', '#####', ' ### ', '#####', '#####', '#####'], 0x3a4468);
  bmp.hline(30, 18, 4, C.paper).hline(30, 19, 4, C.paper);
  bmp.hline(21, 27, 26, CHROME[4]).hline(21, 28, 26, CHROME[1]);
  for (let x = 20; x < 48; x++) {
    const on = Math.floor((x - 20) / 4) % 2 === 0;
    bmp.vline(x, 13, 4, on ? C.pink : C.paper);
    if ((x - 20) % 4 === 1 || (x - 20) % 4 === 2) bmp.dot(x, 17, on ? R.pink[1] : BONE[1]);
    bmp.dot(x, 12, on ? R.pink[3] : C.paper);
  }
  // Menu of ices on the panel behind the hatch.
  bmp.rect(4, 15, 14, 13, R.mint[2]).frame(4, 15, 14, 13, R.mint[1]);
  bmp.rect(6, 17, 3, 6, C.red).dot(6, 17, R.red[4]).vline(7, 23, 3, R.sand[2]);
  bmp.rect(12, 17, 3, 3, C.taxi).rect(12, 20, 3, 3, C.cyan).dot(12, 17, C.paper).vline(13, 23, 3, R.sand[2]);
  slab(bmp, 0, 5, 4, 3, CHROME[2]);
  slab(bmp, 69, 5, 5, 3, CHROME[2]);
  slab(bmp, 69, 7, 5, 1, CHROME[4]);
  slab(bmp, 70, 9, 3, 4, CHROME[1]);
  slab(bmp, 71, 10, 2, 3, LAMPLIGHT, GLOW);
  slab(bmp, 1, 11, 2, 3, TAILLIGHT, GLOW);
  for (const [x, y, c] of [[27, 31, C.taxi], [31, 33, C.cyan], [36, 31, C.paper], [40, 34, C.taxi], [45, 32, C.cyan], [48, 34, C.paper], [67, 31, C.cyan], [64, 30, C.taxi]] as const) bmp.hline(x, y, 2, c);
  // The cone lies on the roof, pointing down the road.
  softServeLying(bmp, 6, 1);
  bmp.outline(INK);
  atlas.add('truck-icecream', bmp);
};

/** The rooftop cone, tipped so it fits under the bridges. */
const softServeLying = (bmp: Pen, x: number, y: number): void => {
  const up = new Pen(14, 16);
  softServe(up, 0, 0);
  bmp.rect(x + 3, y + 9, 24, 2, CHROME[1]);
  for (let j = 0; j < 16; j++) {
    for (let i = 0; i < 14; i++) {
      const c = up.get(i, j);
      if (c >= 0 && i < 12) bmp.dot(x + 2 + j * 1.6, y + 10 - i * 0.8, c);
      if (c >= 0 && i < 12) bmp.dot(x + 3 + j * 1.6, y + 10 - i * 0.8, c);
    }
  }
};

/* ------------------------------------------------------------------------------------ two wheelers */

/** A bicycle wheel you can see through: tyre, bright rim, a few spokes. */
const bikeWheel = (bmp: Pen, cx: number, cy: number, r: number, tyre: number): void => {
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 4 + 0.35;
    const dx = Math.cos(a) * (r - 1.5);
    const dy = Math.sin(a) * (r - 1.5);
    bmp.line(cx - 0.5 - dx, cy - 0.5 - dy, cx - 0.5 + dx, cy - 0.5 + dy, CHROME[k % 2 ? 1 : 2]);
  }
  for (let y = Math.floor(cy - r); y <= cy + r; y++) {
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d <= r && d > r - 1.35) bmp.dot(x, y, tyre);
      else if (d <= r - 1.35 && d > r - 2.3) bmp.dot(x, y, CHROME[3]);
    }
  }
  bmp.rect(cx - 1, cy - 1, 2, 2, CHROME[0]);
};

/** A grown-up bicycle, as big as Sammy's: 46 px from tyre to tyre. */
const parkedBike = (bmp: Pen, x: number, ground: number, t: Ramp, basket: boolean, edge = INK): void => {
  const cy = ground - 9;
  bikeWheel(bmp, x + 9, cy, 8.6, edge);
  bikeWheel(bmp, x + 37, cy, 8.6, edge);
  const f = new Pen(bmp.w, bmp.h);
  const tube = (x0: number, y0: number, x1: number, y1: number, lit: number, dim: number): void => {
    f.line(x + x0, cy + y0 + 1, x + x1, cy + y1 + 1, dim).line(x + x0, cy + y0, x + x1, cy + y1, lit);
  };
  tube(9, 0, 21, 2, t[1], t[1]);
  tube(9, -1, 17, -11, t[1], t[1]);
  f.line(x + 21, cy + 2, x + 17, cy - 13, t[2]).line(x + 22, cy + 2, x + 18, cy - 13, t[1]);
  tube(22, 1, 32, -10, t[2], t[1]);
  tube(17, -12, 32, -13, t[4], t[2]);
  f.line(x + 32, cy - 15, x + 36, cy - 1, t[3]).line(x + 33, cy - 15, x + 37, cy - 1, t[2]);
  f.rect(x + 20, cy, 4, 4, CHROME[1]).rect(x + 21, cy + 1, 2, 2, CHROME[4]);
  f.outline(edge);
  bmp.blit(f, 0, 0);
  // Saddle, handlebar with a grip, a pedal, and the red light under the saddle.
  bmp.hline(x + 13, cy - 17, 9, 0x9a6a45).hline(x + 12, cy - 16, 9, 0x7f5340).hline(x + 13, cy - 15, 6, 0x6b3f36).hline(x + 13, cy - 14, 4, edge);
  bmp.vline(x + 32, cy - 18, 3, CHROME[2]).hline(x + 27, cy - 19, 6, CHROME[3]).hline(x + 26, cy - 18, 3, 0x6b3f36).hline(x + 26, cy - 19, 2, 0x9a6a45);
  bmp.hline(x + 20, cy + 6, 5, edge).hline(x + 21, cy + 5, 3, CHROME[2]);
  bmp.rect(x + 12, cy - 12, 2, 3, TAILLIGHT, GLOW);
  if (!basket) return;
  const b = new Pen(bmp.w, bmp.h);
  b.rect(x + 34, cy - 18, 12, 8, 0xc79255).hline(x + 34, cy - 18, 12, 0xeac58c).hline(x + 34, cy - 15, 12, 0x9a6a45).hline(x + 34, cy - 12, 12, 0x9a6a45).vline(x + 45, cy - 17, 7, 0x9a6a45);
  for (const k of [36, 39, 42]) b.vline(x + k, cy - 17, 6, 0xb07f48);
  // Flowers from the market, and a loaf.
  b.oval(x + 36.5, cy - 20.5, 2, 2, C.red).dot(x + 36, cy - 21, R.red[4]).oval(x + 40, cy - 22, 2, 2, C.taxi).dot(x + 39, cy - 23, R.taxi[4]);
  b.dot(x + 38, cy - 19, C.mint).rect(x + 41, cy - 20, 2, 2, C.mint).vline(x + 44, cy - 22, 4, 0xd98f50).vline(x + 45, cy - 23, 5, 0xeab070);
  b.outline(edge);
  bmp.blit(b, 0, 0);
  bmp.rect(x + 45, cy - 9, 2, 3, LAMPLIGHT, GLOW);
};

const drawTwoWheelers = (atlas: Atlas): void => {
  const bike = new Pen(56, 42);
  parkedBike(bike, 4, 40, R.mint, true);
  plant(atlas, 'bike-parked', bike);

  // Delivery scooter with a pie box on the rack.
  const s = new Pen(36, 28);
  const t = R.cyan;
  s.art(1, 6, [
    '.........................ccll.....',
    '....................gggGGcCll.....',
    '........................cCCK......',
    '.........................cCK......',
    '.........................cCK......',
    '.............SSSSSSS.....cCK......',
    '..........sssssssssss....cCCK.....',
    '..........ccccccccccK....cCCK.....',
    '.....ccccccCCCCCCCCCK....cCCK.....',
    '....cCCCCCCCCCCCCCCCCK...cCCKccc..',
    '...cCCCCCCCCCCCCCCCCCK...cCCCCCCc.',
    '...cCCCCCCCCCCCCCCCCCKcccCCCCCCCCK',
    '...CCCCCCCCCCCCCCCCCCCCCCCCCCCCCKK',
    '...CCCCCCCCCCCCCCCCCCCCCCCCK......',
    '...KKKKKKKKKKKKKKKKKKKKKKKKK......',
  ], { c: t[4], C: t[2], K: t[1], g: 0x2a3556, G: CHROME[3], l: CHROME[3], S: 0x9a6a58, s: 0x5a3f48 });
  s.rect(28, 7, 2, 2, LAMPLIGHT, GLOW);
  s.rect(22, 2, 3, 3, CHROME[3]).dot(22, 2, CHROME[4]).dot(24, 5, CHROME[1]).dot(24, 6, CHROME[1]);
  hull(s, raise(s, [[1, 15], [1, 27], [13, 27], [13, 15]]), R.red);
  s.hline(1, 3, 12, R.red[1]).art(3, 5, ['.bbbbb.', 'byyyyyb', 'yyryyry', '.yyyyy.', '..yry..', '...y...'], { b: 0xd98f50, y: 0xf9cf5c, r: C.red });
  s.rect(1, 13, 2, 2, TAILLIGHT, GLOW).rect(4, 13, 7, 1, CHROME[1]);
  arches(s, VEHICLES['scooter']!, t);
  s.outline(INK);
  atlas.add('scooter', s, 18, 28);
};

/* ----------------------------------------------------------------------------------------- lamps */

const RAIL: Ramp = [0x1d3b3a, 0x2a5a4e, 0x3d7a62, 0x67a083, 0xa5cba6];
const BLUEBOX: Ramp = [0x22325a, 0x2f4a86, 0x4468b0, 0x6f94d0, 0xb0cdea];

const drawLamps = (atlas: Atlas): void => {
  const cobra = new Pen(50, 100);
  post(cobra, 37, 16, 3, 76, IRON);
  cobra.rect(36, 60, 5, 1, IRON[1]);
  panel(cobra, 34, 90, 9, 8, IRON);
  cobra.hline(35, 89, 7, IRON[3]).rect(37, 92, 3, 3, IRON[1]);
  // The arm leans out over the road and ends in a cobra head.
  for (const [x, y, w] of [[37, 13, 3], [36, 11, 3], [35, 9, 3], [33, 8, 3], [31, 7, 3], [28, 6, 4], [24, 5, 5], [18, 4, 7]] as const) {
    cobra.hline(x, y, w, IRON[4]).hline(x, y + 1, w, IRON[2]);
  }
  cobra.vline(37, 14, 3, IRON[3]).vline(38, 13, 3, IRON[2]).vline(39, 14, 3, IRON[1]);
  cobra.hline(8, 3, 10, IRON[4]).hline(5, 4, 14, IRON[3]).hline(3, 5, 16, IRON[2]).hline(3, 6, 14, IRON[1]);
  cobra.hline(4, 7, 11, LAMPLIGHT, GLOW).hline(6, 8, 7, 0xfff6dc, GLOW);
  cobra.rect(35, 70, 7, 9, C.paper).hline(36, 72, 5, R.slate[2]).rect(37, 74, 3, 3, C.peach).hline(35, 78, 7, BONE[1]);
  selfEdge(cobra);
  cobra.line(35, 27, 25, 8, IRON[2]).rect(35, 26, 2, 3, IRON[3]);
  plant(atlas, 'lamp-cobra', cobra, 38);

  const crook = new Pen(44, 90);
  post(crook, 30, 16, 3, 56, IRON);
  crook.ring(21.5, 15, 10.5, 2.1, IRON[2]);
  crook.ring(21.2, 14.7, 10.5, 1, IRON[3]);
  for (let y = 15; y < 28; y++) for (let x = 8; x < 30; x++) crook.clearPx(x, y);
  crook.rect(29, 15, 5, 2, IRON[3]).rect(29, 30, 5, 2, IRON[3]).rect(29, 44, 5, 1, IRON[3]).dot(31, 13, IRON[3]).dot(31, 14, IRON[3]);
  crook.dot(21, 3, IRON[3]).dot(22, 2, IRON[4]).dot(22, 3, IRON[3]).dot(22, 1, IRON[3]);
  // Bell-shaped luminaire.
  crook.rect(11, 14, 2, 3, IRON[2]).hline(10, 17, 4, IRON[3]).hline(9, 18, 6, IRON[3]).hline(8, 19, 8, IRON[2]).hline(7, 20, 10, IRON[2]).hline(7, 21, 10, IRON[1]);
  crook.dot(9, 18, IRON[4]).dot(8, 19, IRON[4]).dot(7, 20, IRON[4]);
  crook.rect(9, 22, 6, 2, LAMPLIGHT, GLOW).hline(10, 24, 4, 0xfff6dc, GLOW).hline(11, 25, 2, LAMPLIGHT, GLOW);
  // Fluted base with a stepped foot.
  crook.rect(29, 70, 5, 3, IRON[3]).hline(29, 72, 5, IRON[1]);
  panel(crook, 28, 73, 7, 9, IRON);
  crook.vline(30, 74, 8, IRON[1]).vline(32, 74, 8, IRON[1]);
  panel(crook, 27, 82, 9, 3, IRON);
  panel(crook, 26, 85, 11, 3, IRON);
  selfEdge(crook);
  // Scrollwork drawn as bare wrought-iron line, so the sky shows through it: a fiddlehead and a small curl.
  crook.dot(20, 8, IRON[1]).art(15, 9, [
    '...aaaaa.......',
    '.aa.....aa.....',
    '.a........a....',
    'a....aa...a....',
    'a...a..a...a...',
    'a...a..a...a...',
    'a...aa.a...a...',
    '.a.....a...a...',
    '.aa...a....a...',
    '...aaa.....a...',
    '...........a...',
    '........aa..a..',
    '.......a..a.a..',
    '.......a...aa..',
    '........a...aa.',
    '..............a',
  ], { a: IRON[1] });
  plant(atlas, 'lamp-bishop', crook, 31);

  const park = new Pen(24, 50);
  post(park, 11, 16, 2, 22, RAIL);
  park.rect(10, 22, 4, 1, RAIL[3]).rect(10, 36, 4, 2, RAIL[3]);
  panel(park, 9, 38, 6, 6, RAIL);
  panel(park, 8, 44, 8, 2, RAIL);
  panel(park, 7, 46, 10, 2, RAIL);
  park.oval(12, 10, 5, 5, LAMPLIGHT, GLOW).oval(11.4, 9, 3, 3, 0xfff6dc, GLOW);
  park.hline(8, 15, 8, RAIL[2]).hline(9, 16, 6, RAIL[1]).rect(8, 4, 8, 2, RAIL[2]).hline(9, 3, 6, RAIL[3]).rect(11, 1, 2, 2, RAIL[3]);
  park.vline(7, 6, 8, RAIL[2]).vline(16, 6, 8, RAIL[1]);
  furnish(atlas, 'lamp-park', park, 12);
};

/* ------------------------------------------------------------------------------ boxes and benches */

const drawBoxes = (atlas: Atlas): void => {
  const mail = new Pen(20, 26);
  const b = BLUEBOX;
  mail.oval(9.5, 9, 7, 7, b[2]).rect(3, 9, 13, 12, b[2]);
  mail.vline(3, 8, 13, b[3]).vline(15, 9, 12, b[1]).hline(6, 2, 6, b[4]).hline(5, 3, 3, b[3]).hline(3, 20, 13, b[1]);
  mail.hline(4, 9, 11, b[1]).rect(5, 6, 8, 2, b[0]).hline(5, 5, 8, b[3]);
  mail.rect(5, 12, 9, 6, C.paper).line(5, 12, 9, 15, b[2]).line(13, 12, 9, 15, b[2]);
  mail.rect(4, 21, 2, 3, b[1]).rect(13, 21, 2, 3, b[0]);
  furnish(atlas, 'mailbox', mail);

  const bench = new Pen(44, 22);
  const wood = R.wood;
  for (const y of [2, 5, 8]) bench.rect(3, y, 36, 2, wood[2]).hline(3, y, 36, wood[4]).hline(3, y + 1, 36, wood[1]);
  bench.rect(2, 12, 38, 2, wood[3]).hline(2, 12, 38, wood[4]).hline(2, 14, 38, wood[1]);
  for (const x of [5, 20, 35]) bench.rect(x, 1, 2, 18, IRON[2]).vline(x, 1, 18, IRON[3]).rect(x - 1, 18, 4, 2, IRON[1]);
  bench.hline(2, 10, 3, IRON[3]).vline(2, 10, 3, IRON[2]).hline(37, 10, 3, IRON[3]).vline(39, 10, 3, IRON[2]);
  furnish(atlas, 'bench', bench);
};

/* -------------------------------------------------------------------------- food and market stalls */

/** Striped cloth seen from the front, with a scalloped lower edge. */
const canopy = (bmp: Pen, x: number, y: number, w: number, h: number, a: Ramp, b: Ramp, stripe = 6): void => {
  for (let i = 0; i < w; i++) {
    const n = Math.floor(i / stripe);
    const t = n % 2 === 0 ? a : b;
    const k = i % stripe;
    bmp.vline(x + i, y, h, t[2]);
    bmp.dot(x + i, y, t[4]).dot(x + i, y + 1, t[3]);
    bmp.dot(x + i, y + h - 2, t[1]);
    if (k === 0 || k === stripe - 1) bmp.clearPx(x + i, y + h - 1);
    else bmp.dot(x + i, y + h - 1, t[1]);
  }
};

/** Umbrella over a cart: segments fan out from the tip. */
const umbrella = (bmp: Pen, cx: number, y: number, rx: number, h: number, a: Ramp, b: Ramp): void => {
  const segs = 6;
  for (let j = 0; j < h; j++) {
    const half = rx * Math.sqrt(1 - ((h - 1 - j) / h) ** 2);
    for (let i = -Math.round(half); i < Math.round(half); i++) {
      const u = (i + 0.5) / half;
      const seg = Math.floor((Math.asin(Math.max(-1, Math.min(1, u))) / Math.PI + 0.5) * segs);
      const t = seg % 2 === 0 ? a : b;
      const lit = u < -0.35 ? 3 : u > 0.55 ? 1 : 2;
      bmp.dot(cx + i, y + j, t[j < 2 ? 4 : lit]!);
    }
  }
  for (let i = -rx; i < rx; i++) {
    const u = (i + 0.5) / rx;
    const seg = Math.floor((Math.asin(u) / Math.PI + 0.5) * segs);
    const edge = Math.floor((Math.asin(Math.min(1, (i + 1.5) / rx)) / Math.PI + 0.5) * segs) !== seg;
    if (!edge) bmp.dot(cx + i, y + h, (seg % 2 === 0 ? a : b)[1]);
  }
  bmp.rect(cx - 1, y - 2, 2, 2, CHROME[3]);
};

const tray = (bmp: Pen, x: number, y: number, w: number, crate: Ramp): void => {
  bmp.rect(x - 1, y + 6, w + 2, 4, crate[2]).hline(x - 1, y + 6, w + 2, crate[4]).hline(x - 1, y + 8, w + 2, crate[1]);
};

/** A tray of round fruit, two rows deep, with a dark gap between neighbours. */
const fruit = (bmp: Pen, x: number, y: number, w: number, t: Ramp, crate: Ramp = R.wood): void => {
  bmp.rect(x + 1, y + 3, w - 2, 3, t[1]);
  for (let j = 0; j < 2; j++) {
    for (let i = j; i + 3 <= w; i += 3) {
      const fx = x + i;
      const fy = y + 3 - j * 2;
      bmp.rect(fx, fy, 3, 3, t[2]).dot(fx, fy, t[4]).dot(fx + 2, fy + 2, t[1]).dot(fx + 2, fy, t[3]);
    }
  }
  tray(bmp, x, y, w, crate);
};

/** Striped watermelons. */
const melons = (bmp: Pen, x: number, y: number, w: number, crate: Ramp = R.wood): void => {
  for (let i = 0; i + 6 <= w; i += 6) {
    bmp.oval(x + i + 3, y + 3.5, 3.4, 3.4, 0x3f7a4c).vline(x + i + 1, y + 1, 5, 0x9ccb6e).vline(x + i + 3, y, 6, 0x9ccb6e).vline(x + i + 5, y + 2, 4, 0x2c5a44).dot(x + i + 2, y, 0xd4ecb0);
  }
  tray(bmp, x, y, w, crate);
};

/** Hands of bananas. */
const bananas = (bmp: Pen, x: number, y: number, w: number, crate: Ramp = R.wood): void => {
  for (let i = 0; i + 5 <= w; i += 5) {
    bmp.art(x + i, y, ['..b..', '.yyl.', 'yoyoy', 'yoyoy', 'yoyoy', '.y.y.'], { b: 0x7a5a3a, y: 0xf6c83e, l: 0xffe58c, o: 0xd09a34 });
  }
  tray(bmp, x, y, w, crate);
};

/** Bok choy: white ribs, dark leaves. */
const greens = (bmp: Pen, x: number, y: number, w: number, crate: Ramp = R.wood): void => {
  for (let i = 0; i + 4 <= w; i += 4) bmp.art(x + i, y, ['.gg.', 'gGgd', 'gGgd', '.ww.', '.ww.', '.ww.'], { g: 0x568a58, G: 0x8fbf74, d: 0x3a684c, w: 0xf3f1dc });
  tray(bmp, x, y, w, crate);
};

const priceTag = (bmp: Pen, x: number, y: number, n: '1' | '2' | '3' = '2'): void => {
  bmp.rect(x, y, 7, 7, C.paper).hline(x, y + 6, 7, BONE[1]);
  paintText(bmp, x + 2, y + 1, n, C.red);
};

const drawStalls = (atlas: Atlas): void => {
  ([[0, R.red], [2, R.park]] as const).forEach(([v, a]) => {
    const bmp = new Pen(62, 46);
    post(bmp, 5, 10, 2, 33, R.wood);
    post(bmp, 54, 10, 2, 33, R.wood);
    canopy(bmp, 2, 3, 56, 11, a, BONE, 7);
    if (v === 0) {
      fruit(bmp, 9, 20, 12, R.leafAutumn);
      greens(bmp, 24, 20, 12);
      melons(bmp, 39, 20, 12);
    } else {
      for (let i = 0; i < 9; i++) {
        const x = 9 + i * 5;
        bmp.vline(x + 1, 24, 6, R.park[2]).vline(x + 3, 25, 5, R.park[1]);
        const c = [C.pink, C.taxi, C.red, C.paper, C.peach][i % 5]!;
        bmp.rect(x, 20 + (i % 2), 4, 3, c).dot(x + 1, 21 + (i % 2), mix(c, C.brick, 0.5)).dot(x, 19 + (i % 2), c).dot(x + 2, 19 + (i % 2), c);
      }
    }
    panel(bmp, 6, 30, 49, 6, R.wood);
    if (v === 0) bananas(bmp, 9, 32, 10, R.sand);
    else fruit(bmp, 9, 32, 12, R.plum, R.sand);
    fruit(bmp, 25, 32, 12, v === 0 ? R.red : R.mint, R.sand);
    fruit(bmp, 41, 32, 12, v === 2 ? R.leafAutumn : R.peach, R.sand);
    priceTag(bmp, 13, 14, '1');
    priceTag(bmp, 43, 14, '3');
    furnish(atlas, `market-stall-${v}`, bmp);
  });
};

/* ---------------------------------------------------------------------------------------- sidewalk */

const drawManhole = (atlas: Atlas): void => {
  const lid = new Pen(16, 4);
  lid.hline(2, 0, 12, IRON[3]).hline(1, 1, 14, IRON[2]).hline(0, 2, 16, IRON[1]).hline(1, 3, 14, INK);
  for (let x = 3; x < 13; x += 3) lid.dot(x, 1, IRON[4]).dot(x + 1, 1, IRON[0]);
  lid.hline(3, 0, 4, IRON[4]);
  atlas.add('manhole', lid);
};

const drawSidewalk = (atlas: Atlas): void => {
  const cafe = (v: number): void => {
    const bmp = new Pen(44, 44);
    const g = 42;
    const t = v === 0 ? R.red : R.teal;
    // Two bentwood chairs facing a marble top.
    for (const [x, flip] of [[4, 1], [38, -1]] as const) {
      bmp.vline(x, g - 16, 16, t[2]).line(x + 2 * flip, g - 14, x + 2 * flip, g - 10, t[1]).hline(Math.min(x, x + 3 * flip), g - 16, 4, t[3]);
      bmp.hline(Math.min(x, x + 7 * flip), g - 8, 8, t[3]).hline(Math.min(x, x + 7 * flip), g - 7, 8, t[1]).vline(x + 6 * flip, g - 7, 7, t[1]);
    }
    bmp.rect(12, g - 13, 19, 2, CHROME[4]).hline(12, g - 12, 19, CHROME[2]).rect(20, g - 11, 3, 10, IRON[2]).vline(20, g - 11, 10, IRON[3]).hline(17, g - 1, 9, IRON[2]);
    bmp.rect(15, g - 16, 3, 3, C.paper).dot(18, g - 15, C.paper).dot(16, g - 18, C.cream);
    if (v === 0) bmp.rect(24, g - 15, 5, 1, 0xe0a060).hline(24, g - 14, 5, C.paper).rect(21, g - 17, 1, 4, C.mint).dot(21, g - 18, C.pink).dot(20, g - 17, C.pink);
    else {
      post(bmp, 21, 10, 1, g - 23, CHROME);
      umbrella(bmp, 22, 3, 19, 9, R.teal, BONE);
      bmp.rect(25, g - 15, 4, 2, C.taxi).dot(26, g - 16, C.red);
    }
    furnish(atlas, `cafe-table-${v}`, bmp);
  };
  cafe(0);
  cafe(1);

  const plant0 = new Pen(32, 28);
  crown(plant0, [[10, 12, 6, 5], [21, 12, 6, 5], [15.5, 8, 7, 6]], R.park, 11);
  for (const [x, y, c] of [[8, 10, C.pink], [13, 6, C.paper], [19, 8, C.pink], [23, 12, C.taxi], [15, 12, C.red], [10, 14, C.taxi]] as const) plant0.dot(x, y, c).dot(x + 1, y, c).dot(x, y + 1, mix(c, C.brick, 0.4));
  hull(plant0, [[4, 16], [28, 16], [26, 26], [6, 26]], R.lavender);
  plant0.hline(3, 15, 26, R.lavender[4]).hline(3, 16, 26, R.lavender[3]).hline(5, 19, 22, R.lavender[1]);
  furnish(atlas, 'planter-0', plant0);

  const plant1 = new Pen(24, 34);
  // Clipped box ball.
  plant1.oval(12, 9, 7, 7, R.park[1]).oval(11.5, 8.4, 6, 6, R.park[2]).oval(10, 6.6, 3.6, 3.2, R.park[3]).oval(9.4, 5.6, 1.6, 1.2, R.mint[3]);
  for (const [x, y] of [[13, 6], [15, 9], [9, 11], [12, 10], [7, 8]] as const) plant1.hline(x, y, 2, R.park[3]).hline(x + 1, y + 1, 2, R.park[1]);
  plant1.vline(11, 15, 6, R.wood[1]).vline(12, 15, 6, R.wood[0]);
  hull(plant1, [[4, 21], [19, 21], [18, 32], [5, 32]], R.wood);
  plant1.vline(8, 22, 10, R.wood[1]).vline(12, 22, 10, R.wood[1]).vline(16, 22, 10, R.wood[1]).hline(4, 23, 16, CHROME[1]).hline(5, 29, 14, CHROME[1]);
  furnish(atlas, 'planter-1', plant1);

  // A bicycle leans on one staple rack. On the other, only the front wheel is still locked up: this is New York.
  const rack = new Pen(74, 42);
  for (const x of [20, 56]) rack.rect(x, 21, 2, 19, CHROME[3]).rect(x + 12, 21, 2, 19, CHROME[1]).hline(x + 1, 19, 12, CHROME[4]).hline(x, 20, 14, CHROME[2]);
  selfEdge(rack);
  bikeWheel(rack, 61, 31, 8.6, 0x2a3354);
  parkedBike(rack, 3, 40, R.pink, false, 0x2a3354);
  for (const [x, y] of [[19, 26], [55, 25]] as const) rack.rect(x, y, 4, 4, C.red).hline(x, y, 4, R.red[4]).hline(x, y + 4, 4, 0x2a3354);
  plant(atlas, 'bike-rack', rack);
};

/* ----------------------------------------------------------------------------------------- trees */

/**
 * Leafy mass built from overlapping tufts. Rows are laid from the top down, so every tuft shows its lit
 * crown against the shaded underside of the one above, and the whole tree darkens to the lower right.
 */
const crown = (bmp: Pen, blobs: readonly (readonly [number, number, number, number])[], t: Ramp, seed: number, tuft = 3.3): void => {
  const rng = new Rng(seed);
  const m = new Pen(bmp.w, bmp.h);
  let x0 = bmp.w;
  let y0 = bmp.h;
  let x1 = 0;
  let y1 = 0;
  for (const [cx, cy, rx, ry] of blobs) {
    m.oval(cx, cy, rx - tuft * 0.55, ry - tuft * 0.45, 1);
    bmp.oval(cx, cy + 0.6, rx - 1, ry - 1, t[1]);
    x0 = Math.min(x0, cx - rx);
    x1 = Math.max(x1, cx + rx);
    y0 = Math.min(y0, cy - ry);
    y1 = Math.max(y1, cy + ry);
  }
  let row = 0;
  for (let gy = y0; gy <= y1; gy += tuft * 1.05, row++) {
    for (let gx = x0 + (row % 2) * tuft * 0.85; gx <= x1; gx += tuft * 1.7) {
      const x = gx + rng.range(-0.9, 0.9);
      const y = gy + rng.range(-0.7, 0.7);
      if (m.mat(Math.floor(x), Math.floor(y)) === 0) continue;
      const light = -((x - (x0 + x1) / 2) / (x1 - x0)) * 1.2 - ((y - (y0 + y1) / 2) / (y1 - y0)) * 1.5 + rng.range(-0.16, 0.16);
      const k = light > 0.42 ? 1 : light < -0.38 ? -1 : 0;
      const tone = (i: number): number => t[Math.max(0, Math.min(4, i + k))]!;
      const r = tuft * rng.range(0.88, 1.14);
      bmp.oval(x + 0.3, y + 0.9, r, r * 0.84, tone(1));
      bmp.oval(x - 0.2, y, r * 0.94, r * 0.74, tone(2));
      bmp.oval(x - r * 0.24, y - r * 0.26, r * 0.55, r * 0.36, tone(3));
    }
  }
};

/** A broad plane tree in its pit. */
const drawTree = (atlas: Atlas): void => {
  const bark: Ramp = [0x33293c, 0x4d3a45, 0x6e5250, 0x927265, 0xb99a84];
  const bmp = new Pen(52, 78);
  const g = 76;
  // Trunk, forking under the crown.
  bmp.poly([[22, 40], [27, 40], [28, g - 3], [30, g], [20, g], [22, g - 3]], bark[2]);
  bmp.vline(22, 40, g - 41, bark[3]).vline(23, 44, g - 48, bark[4]).vline(26, 40, g - 41, bark[1]).vline(27, 50, g - 52, bark[1]);
  bmp.rect(24, 52, 2, 1, bark[1]).rect(23, 58, 2, 1, bark[1]).rect(25, 47, 1, 3, bark[1]);
  bmp.line(23, 45, 14, 35, bark[3]).line(24, 45, 15, 35, bark[2]).line(26, 44, 36, 34, bark[2]).line(27, 44, 37, 34, bark[1]).line(24, 46, 25, 32, bark[2]);
  crown(bmp, [[11, 28, 9, 9], [39, 28, 9, 9], [25, 32, 13, 9], [13, 17, 10, 9], [36, 16, 11, 10], [24, 12, 12, 9], [25, 22, 13, 11]], [0x27473f, 0x3a684c, 0x538556, 0x78a668, 0xaecd8c], 32);
  // The shade the crown throws on its own trunk.
  for (let x = 21; x < 29; x++) for (let y = 40; y < 48; y++) if (bmp.get(x, y) === bark[2] || bmp.get(x, y) === bark[3] || bmp.get(x, y) === bark[4]) bmp.dot(x, y, bark[1]);
  // Iron pit guard with a few flowers inside.
  bmp.rect(12, g - 3, 26, 3, 0x5a4440).hline(12, g - 3, 26, 0x7a5a4c);
  for (const [x, c] of [[14, C.pink], [18, C.taxi], [32, C.pink], [35, C.paper]] as const) bmp.vline(x, g - 5, 3, R.park[2]).dot(x, g - 6, c);
  bmp.hline(10, g - 8, 30, IRON[3]).hline(10, g - 2, 30, IRON[2]);
  for (let x = 10; x < 40; x += 4) bmp.vline(x, g - 9, 9, IRON[2]);
  bmp.vline(39, g - 9, 9, IRON[2]).dot(10, g - 10, IRON[4]).dot(39, g - 10, IRON[4]);
  selfEdge(bmp, 0.5);
  plant(atlas, 'tree-street-1', bmp, 25);
};

/* -------------------------------------------------------------------------------- walls and windows */

const drawWallPieces = (atlas: Atlas): void => {
  const words: readonly (readonly [string, readonly number[], number])[] = [
    ['RIDE', [C.pink, C.taxi, C.cyan, C.pink], 1],
    ['WOW', [C.cyan, C.taxi, C.pink], 1],
    ['SAMMY', [C.red, C.taxi], -1],
    ['FLOW', [C.mint, C.cyan, C.lavender, C.pink], 1],
    ['HI!', [C.taxi, C.peach, C.red], 1],
  ];
  words.forEach(([text, colours, track], v) => {
    const bmp = new Pen(90, 30);
    const end = bubble(bmp, 4, 7, text, colours, track);
    if (v === 1) {
      const crownTag = new Pen(90, 30).art(6, 2, ['y..y..y', 'yy.y.yy', 'yyyyyyy'], { y: C.taxi });
      bmp.blit(crownTag.outline(SPRAY), 0, 0);
    }
    if (v === 4) {
      const face = new Pen(90, 30);
      const x = end + 13;
      face.oval(x, 15, 7, 7, C.cyan).oval(x - 1.5, 13, 4, 3.5, 0xa5ebe8).rect(x - 4, 12, 2, 3, SPRAY).rect(x + 1, 12, 2, 3, SPRAY).hline(x - 4, 17, 7, SPRAY).hline(x - 3, 18, 5, SPRAY).hline(x - 2, 18, 3, C.pink);
      bmp.blit(face.outline(SPRAY), 0, 0);
    }
    plant(atlas, `graffiti-${v}`, bmp);
  });
  // A pigeon who knows whose city this is.
  const pigeon = new Pen(34, 26);
  pigeon.art(3, 2, [
    '....t..t..t...........',
    '....tt.t.tt...........',
    '....ttttttt...........',
    '....yyyyyyy...........',
    '...aaaaaaaa...........',
    '..aaaaaakka...........',
    '..aaaaaakwaoo.........',
    '..aaaaaaaaaooo........',
    '..gggpppaaa...........',
    '.gggppppaaabb.........',
    '.aaggppaaabbbbb.......',
    '.aaaaaaaabbbbbbbb.....',
    '.aaaaaaabbbccbbbbbbb..',
    '..aaaaaabbccbbccbbbbbb',
    '..aaaaaaabbbccbbbccbb.',
    '...aaaaaaaabbbbbbbb...',
    '.....aaaaaaaaaaa......',
    '.......r....r.........',
    '......rrr..rrr........',
  ], { t: C.taxi, y: R.taxi[1], a: C.lavender, b: C.slate, c: R.slate[1], g: C.mint, p: C.pink, k: INK, w: C.paper, o: C.peach, r: C.red });
  pigeon.outline(SPRAY, true);
  plant(atlas, 'graffiti-5', pigeon);

  // A flying heart.
  const heart = new Pen(48, 26);
  const wing = ['...........ww', '.......wwwwww', '....wwwwwwwbw', '..wwwwwbbbwww', '.wwwbbbwwwwbw', '..wwwwwwbbwww', '....wwbbwwww.', '......wwwww..'] as const;
  const left = new Pen(13, 8).art(0, 0, wing, { w: C.paper, b: C.sky });
  heart.blit(left, 3, 4).blit(left, 31, 4, true);
  heart.art(15, 3, [
    '...pppp...pppp...',
    '..pppppp.pppppp..',
    '.pplllpppppppppp.',
    '.pllppppppppppdp.',
    '.plpkkppppkkppdd.',
    '.pppkkppppkkppdd.',
    '..pppppppppppdd..',
    '..ppppkkkkppddd..',
    '...pppprrppddd...',
    '....ppppppddd....',
    '.....ppppddd.....',
    '......ppddd......',
    '.......ddd.......',
    '........d........',
  ], { p: C.pink, l: 0xffd9e6, d: 0xb84a80, k: SPRAY, r: C.red });
  heart.outline(SPRAY, true);
  plant(atlas, 'graffiti-6', heart);

  // A rainbow from one cloud to another.
  const bow = new Pen(48, 26);
  const bands = [C.pink, C.taxi, C.mint, C.sky] as const;
  for (let y = 2; y < 21; y++) {
    for (let x = 4; x < 44; x++) {
      const band = Math.floor((18.5 - Math.hypot(x - 23.5, y - 21)) / 2.5);
      if (band >= 0 && band < bands.length) bow.dot(x, y, bands[band]!);
    }
  }
  for (const x of [10, 37]) {
    bow.oval(x - 4, 20, 4, 3, C.paper).oval(x + 4, 20, 4, 3, C.paper).oval(x, 18, 5, 4, C.paper).hline(x - 6, 22, 13, C.sky);
  }
  bow.outline(SPRAY, true);
  plant(atlas, 'graffiti-7', bow);
};

/* ----------------------------------------------------------------------------- on the gameplay plane */

const SIGNPOST: Ramp = [0x3a3050, 0x7a5a50, 0xa9805f, 0xd1ab82, 0xf0d6ae];

const drawRoadSigns = (atlas: Atlas): void => {
  const orange: Ramp = [0x9a4a30, 0xe07a2c, 0xffa02e, 0xffc266, 0xffe3ae];
  const board: Ramp = [0x1d4a42, 0x2b7a5a, 0x3aa474, 0x74c99a, 0xc2ecca];
  const diamond = (name: string, draw: (bmp: Pen) => void): void => {
    const bmp = new Pen(28, 42);
    post(bmp, 13, 20, 3, 21, SIGNPOST);
    const d = (r: number, c: number): Pen => bmp.poly([[14, 13.5 - r], [14 + r, 13.5], [14, 13.5 + r], [14 - r, 13.5]], c);
    d(13, orange[4]);
    d(12, INK);
    d(11, orange[2]);
    for (let i = 0; i < 9; i++) bmp.dot(4 + i, 12 - i, orange[3]).dot(23 - i, 15 + i, orange[1]);
    draw(bmp);
    bmp.outline(INK);
    plant(atlas, name, bmp, 14);
  };
  // A board, because a broken road needs room: asphalt that ends, crumbs that fall, and a hop to the other side.
  const gap = new Pen(32, 42);
  post(gap, 15, 21, 3, 20, SIGNPOST);
  gap.rect(1, 1, 30, 21, INK).rect(2, 2, 28, 19, orange[4]).rect(3, 3, 26, 17, orange[2]).hline(3, 3, 26, orange[3]).hline(3, 19, 26, orange[1]);
  gap.art(3, 4, [
    '...........kkkkk..........',
    '........kkkkkkkkkk........',
    '.......kkk......kkk.......',
    '......kkk........kk.......',
    '......kk.......kkkkkk.....',
    '................kkkk......',
    '.................kk.......',
    'kkkkkkkkk.........kkkkkkkk',
    'kwwwkkwwkk.......kkwwkkwww',
    'kkkkkkkk.........kkkkkkkkk',
    'kkkkkkkkk.........kkkkkkkk',
    '..........k....k..........',
    '............kk............',
    '..........................',
    '..........................',
  ], { k: INK, w: orange[4] });
  gap.outline(INK);
  plant(atlas, 'sign-gap', gap, 16);
  diamond('sign-water', (b) => {
    const crest = ['..kk..', '.kkkk.', 'kk..kk'] as const;
    for (const [y, n] of [[7, 2], [11, 3], [15, 2]] as const) for (let i = 0; i < n; i++) b.art(14 - n * 3 + i * 6, y, crest, { k: INK });
  });
  const arrow = (name: string, up: boolean, text: string): void => {
    const bmp = new Pen(32, 42);
    const w = textWidth(TINY, text) + 7;
    post(bmp, 15, 30, 3, 11, SIGNPOST);
    const x = Math.round(16 - w / 2);
    panel(bmp, x, 1, w, 30, board);
    bmp.frame(x + 1, 2, w - 2, 28, C.paper);
    const c = C.paper;
    const cx = x + Math.floor(w / 2);
    for (let i = 0; i < 7; i++) {
      const y = up ? 4 + i : 20 - i;
      bmp.hline(cx - i, y, i * 2 + 1, c);
    }
    bmp.rect(cx - 2, up ? 11 : 4, 5, 10, c);
    label(bmp, cx + 0.5, 23, text, c);
    bmp.outline(INK);
    plant(atlas, name, bmp, 16);
  };
  arrow('sign-up', true, 'LET GO');
  arrow('sign-down', false, 'HOLD');

  const flag = new Pen(28, 36);
  post(flag, 4, 4, 2, 31, CHROME);
  flag.rect(4, 1, 2, 3, C.taxi).dot(4, 1, 0xffe9a6);
  flag.poly([[6, 5], [26, 11], [6, 18]], C.taxi).line(6, 5, 24, 10, CAB[4]).line(6, 17, 22, 12, CAB[1]);
  flag.art(8, 8, ['..k..', 'kkkkk', '.kkk.', '.k.k.'], { k: INK });
  flag.outline(INK);
  plant(atlas, 'flag-best', flag, 5);
};

const drawAwnings = (atlas: Atlas): void => {
  const cloth: readonly (readonly [Ramp, Ramp])[] = [[R.red, BONE], [R.teal, BONE], [CAB, R.terracotta], [R.pink, BONE]];
  cloth.forEach(([a, b], v) => {
    const bmp = new Pen(78, 15);
    // Thirteen stripes of six pixels, so both ends wear the same colour.
    for (let x = 0; x < 78; x++) {
      const t = Math.floor(x / 6) % 2 === 0 ? a : b;
      const k = x % 6;
      const drop = k === 0 || k === 5 ? 0 : k === 1 || k === 4 ? 1 : 2;
      bmp.vline(x, 0, 13 + drop, t[2]);
      bmp.dot(x, 1, t[4]).dot(x, 2, t[3]).dot(x, 3, t[3]);
      if (k === 0) bmp.vline(x, 1, 8, t[3]);
      if (k === 5) bmp.vline(x, 3, 10, t[1]);
      bmp.dot(x, 9, t[1]).dot(x, 10, t[3]);
    }
    inkRim(bmp);
    atlas.add(`awning-${v}`, bmp, 39, 0);
  });

  // The market below them: one row of goods between two posts, at the edge of the pavement. The cloth hangs over the upper half of it.
  const market: readonly ((b: Pen) => void)[] = [
    (b) => {
      fruit(b, 8, 15, 12, R.leafAutumn);
      bananas(b, 23, 15, 15);
      greens(b, 41, 15, 12);
      fruit(b, 56, 15, 15, R.red);
    },
    (b) => {
      // Buckets full of flowers, each with one kind.
      const kinds = [[C.red, 0xffb0a0], [C.taxi, 0xfff0b0], [0xe887a8, 0xffd3df], [C.paper, 0xffd66b], [0x8d7bd0, 0xd6c8ff], [0xff9a4a, 0xffd9a0]] as const;
      kinds.forEach(([petal, heart], i) => {
        const x = 8 + i * 10 + (i > 2 ? 2 : 0);
        b.rect(x + 1, 15, 8, 5, 0x3f7a4c).dot(x, 17, 0x568a58).dot(x + 9, 16, 0x568a58).dot(x + 2, 18, 0x2c5a44).dot(x + 6, 19, 0x2c5a44);
        for (const [dx, dy] of [[0, 14], [3, 12], [6, 14], [2, 16], [5, 17]] as const) b.rect(x + dx, dy, 3, 3, petal).dot(x + dx + 1, dy + 1, heart);
        b.rect(x + 1, 20, 8, 6, CHROME[1]).hline(x, 20, 10, CHROME[3]).vline(x + 2, 21, 5, CHROME[3]).vline(x + 8, 21, 5, CHROME[0]).hline(x + 1, 25, 8, CHROME[0]);
      });
    },
    (b) => {
      // Second-hand books, spines out, three boxes of them.
      const spines = [C.red, C.taxi, C.cream, C.pink, C.sky, C.terracotta, C.mint, R.plum[2]];
      for (const [x, w, k] of [[8, 19, 0], [30, 19, 3], [52, 19, 5]] as const) {
        b.rect(x, 14, w, 8, INK);
        for (let i = 1; i < w - 1; ) {
          const thick = Math.min(w - 1 - i, 2 + ((i * 7 + k) % 3 === 0 ? 1 : 0));
          const tall = 7 + ((i * 5 + k) % 3);
          const c = spines[(i * 3 + k) % 8]!;
          b.rect(x + i, 22 - tall, thick, tall, c).vline(x + i + thick - 1, 22 - tall, tall, mix(c, C.navy, 0.35)).dot(x + i, 18, mix(c, C.paper, 0.5));
          i += thick;
        }
        b.rect(x, 21, w, 5, R.wood[2]).hline(x, 21, w, R.wood[4]).hline(x, 25, w, R.wood[0]).vline(x, 21, 5, R.wood[3]).vline(x + w - 1, 21, 5, R.wood[1]);
      }
      priceTag(b, 14, 19, '1');
      priceTag(b, 58, 19, '2');
    },
    (b) => {
      // Bread: long loaves that stand in a basket, round ones, and buns.
      const crust = [0x8f5a2c, 0xb8743f, 0xe0a060, 0xf4c98c] as const;
      for (let i = 0; i < 5; i++) {
        const x = 9 + i * 4;
        const y = 11 + ((i * 5) % 3);
        b.rect(x, y, 3, 22 - y, crust[2]).vline(x, y + 1, 20 - y, crust[3]).vline(x + 2, y + 1, 20 - y, crust[1]).dot(x + 1, y + 3, crust[3]).dot(x + 1, y + 6, crust[3]);
      }
      for (const [x, y] of [[32, 15], [41, 15], [36, 18], [45, 18]] as const) b.oval(x + 3.5, y + 2.5, 4, 3, crust[1]).oval(x + 3, y + 2, 3, 2, crust[2]).line(x + 1, y + 1, x + 4, y + 2, crust[3]);
      for (const [x, y] of [[56, 17], [61, 17], [66, 17], [58, 14], [63, 14]] as const) b.oval(x + 2, y + 2, 2.6, 2.4, crust[2]).dot(x + 1, y + 1, crust[3]).dot(x + 3, y + 3, crust[0]);
      for (const [x, w] of [[8, 21], [31, 22], [55, 16]] as const) {
        b.rect(x, 21, w, 5, R.sand[1]).hline(x, 21, w, R.sand[4]).hline(x, 25, w, R.sand[0]);
        for (let i = 1; i < w - 1; i += 3) b.rect(x + i, 22 + (i % 2), 2, 1, R.sand[3]);
      }
    },
  ];
  market.forEach((goods, v) => {
    const bmp = new Pen(78, 27);
    post(bmp, 2, 8, 4, 19, R.wood);
    post(bmp, 72, 8, 4, 19, R.wood);
    goods(bmp);
    // Under the cloth it is a little darker.
    bmp.shade(0, 0, 78, 17, 0.78);
    inkRim(bmp);
    atlas.add(`awning-shop-${v}`, bmp, 39, 27);
  });
};

/* ------------------------------------------------------------------------------------------- entry */

export const drawStreet = (atlas: Atlas): void => {
  drawWheels(atlas);
  drawHatch(atlas);
  drawVintage(atlas);
  drawVan(atlas);
  drawIceCreamTruck(atlas);
  drawTwoWheelers(atlas);
  drawLamps(atlas);
  drawBoxes(atlas);
  drawStalls(atlas);
  drawManhole(atlas);
  drawSidewalk(atlas);
  drawTree(atlas);
  drawWallPieces(atlas);
  drawRoadSigns(atlas);
  drawAwnings(atlas);
};

/** The tools of this file, for the streets of San Francisco. */
export {
  APPLE, BONE, CAB, CHROME, CAP_DRIVER, DRIVER, GLOW, HATCH, INK, IRON, LAMPLIGHT, PASSENGER, RUBBER, TAILLIGHT, TAXI, TAXI_SHELL, VAN, VINTAGE,
  along, arches, bumpers, emboss, furnish, handle, hull, inkRim, label, pane, paneRect, panel, Pen, post, raise, seam, shell, sitter, slab, twin,
};
export type { Pt, Shell };

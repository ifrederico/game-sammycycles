import type { Atlas } from './Atlas.ts';
import { Bitmap, mix } from './Bitmap.ts';
import { C, type Ramp } from './Palette.ts';
import { clamp } from '../utils/Math.ts';

/**
 * What every living thing in the game is built with: frames, limbs, faces and one adjustable body.
 * People are puppets. Heads and torsos are pixelled by hand, arms and legs are drawn from joints for every
 * frame, so everybody walks with weight and no foot ever slides.
 */
export interface Anim {
  readonly frames: number;
  readonly fps: number;
  /** Pixels covered in one round of the frames. Whoever has one is animated by distance, not by time. */
  readonly stride?: number;
}
export const ANIMS: Record<string, Anim> = {};

export const INK = 0x141a30;
export const PAPER = C.paper;

export type Key = Readonly<Record<string, number>>;
export type Rows = readonly string[];
/** Shade, middle, light. */
export type Tone = readonly [shade: number, mid: number, light: number];

export const tone = (r: Ramp): Tone => [r[1], r[2], r[3]];
/** The same cloth on the far side of the body, out of the light. */
export const far = (t: Tone): Tone => {
  const c = mix(t[0], INK, 0.22);
  return [mix(c, INK, 0.2), c, c];
};

/** Cuts away the empty border but remembers the planted pixel, so frames of any size never jitter. */
export const plant = (atlas: Atlas, name: string, b: Bitmap, x: number, y: number): void => {
  const { bmp, dx, dy } = b.trimmed();
  atlas.add(name, bmp, x - dx, y - dy);
};

/** Registers a family of frames that share one canvas and one anchor (middle of the bottom edge unless given). */
export const family = (atlas: Atlas, name: string, anim: Anim, draw: (n: number) => Bitmap, ax?: number, ay?: number): void => {
  ANIMS[name] = anim;
  if (!atlas.wants(name)) return;
  for (let n = 0; n < anim.frames; n++) {
    const b = draw(n);
    plant(atlas, `${name}-${n}`, b, ax ?? b.w / 2, ay ?? b.h);
  }
};

/** Loose pixels of one colour: x, y, x, y… */
export const dots = (b: Bitmap, rgb: number, ...at: number[]): void => {
  for (let i = 0; i < at.length; i += 2) b.px(at[i]!, at[i + 1]!, rgb);
};

/**
 * Limb: a tapered capsule in three tones, lit from the upper left. With `edge`, a line of that colour keeps it
 * apart from whatever is already behind it, and from nothing else.
 */
export const limb = (b: Bitmap, ax: number, ay: number, bx: number, by: number, ra: number, rb: number, t: Tone, bias = 0, edge = -1): void => {
  const r = Math.max(ra, rb) + 1.5;
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy || 1e-6;
  for (let pass = edge >= 0 ? 0 : 1; pass < 2; pass++) {
    for (let y = Math.floor(Math.min(ay, by) - r); y <= Math.max(ay, by) + r; y++) {
      for (let x = Math.floor(Math.min(ax, bx) - r); x <= Math.max(ax, bx) + r; x++) {
        const px = x + 0.5 - ax;
        const py = y + 0.5 - ay;
        const u = clamp((px * dx + py * dy) / l2, 0, 1);
        const ex = px - dx * u;
        const ey = py - dy * u;
        const rad = ra + (rb - ra) * u;
        const d = Math.hypot(ex, ey);
        if (pass === 0) {
          if (d > rad && d <= rad + 1 && b.mat(x, y) !== 0) b.px(x, y, edge);
          continue;
        }
        if (d > rad) continue;
        const lit = (ex * -0.6 - ey * 0.75) / rad + bias;
        b.px(x, y, lit > 0.5 ? t[2] : lit < -0.42 ? t[0] : t[1]);
      }
    }
  }
};

/** Where a two-bone limb bends. In screen pixels: side -1 bends a leg's knee forward, +1 an arm's elbow back. */
export const joint = (ax: number, ay: number, bx: number, by: number, l1: number, l2: number, side: number): [number, number] => {
  const dx = bx - ax;
  const dy = by - ay;
  const d = clamp(Math.hypot(dx, dy), 0.01, l1 + l2 - 0.01);
  const a = Math.atan2(dy, dx) + Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)) * side;
  return [ax + Math.cos(a) * l1, ay + Math.sin(a) * l1];
};

/** Outlines only what was drawn in `parts`; thin things such as spokes and strings carry themselves. */
export const rim = (b: Bitmap, ...parts: Bitmap[]): void => {
  const on = (x: number, y: number): boolean => parts.some((p) => p.mat(x, y) !== 0);
  const hit: number[] = [];
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      if (b.mat(x, y) === 0 && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) hit.push(x, y);
    }
  }
  for (let i = 0; i < hit.length; i += 2) b.px(hit[i]!, hit[i + 1]!, INK);
};

/** Lays a prop over a figure with a dark line only where the two overlap; the final outline does the rest. */
export const over = (b: Bitmap, x: number, y: number, rows: Rows, key: Key): void => {
  const w = Math.max(...rows.map((r) => r.length));
  const t = new Bitmap(w + 2, rows.length + 2).art(1, 1, rows, key).outline(INK);
  for (let j = 0; j < t.h; j++) {
    for (let i = 0; i < t.w; i++) {
      const c = t.get(i, j);
      if (c < 0 || (c === INK && b.mat(x - 1 + i, y - 1 + j) === 0)) continue;
      b.px(x - 1 + i, y - 1 + j, c);
    }
  }
};

// ---------------------------------------------------------------------------------------------- faces

export interface Skin {
  readonly S: number;
  readonly s: number;
  readonly l: number;
  /** Blush, and the closed mouth. */
  readonly b: number;
  readonly m: number;
}
const skin = (S: number, s: number, l: number, b: number, m: number): Skin => ({ S, s, l, b, m });
export const FAIR = skin(0xf5c9a2, 0xd49b7c, 0xffe3c2, 0xf09c88, 0xa35a54);
export const ROSY = skin(0xf0b08c, 0xcd8168, 0xffd0aa, 0xe8766a, 0x94484a);
export const HONEY = skin(0xe3a877, 0xb97c57, 0xf4c594, 0xdf8566, 0x8f5243);
export const AMBER = skin(0xc98a5c, 0x9f6547, 0xe0a877, 0xc56c52, 0x743f38);
export const UMBER = skin(0xa0674a, 0x7a493b, 0xbd8460, 0xa9574a, 0x54302f);
export const DEEP = skin(0x7a4b3d, 0x5a3634, 0x996650, 0x8d4a48, 0x3b2229);

export const skinTone = (k: Skin): Tone => [k.s, k.S, k.l];

export type Mood = 'calm' | 'blink' | 'aside' | 'joy' | 'oh' | 'bliss';

/** Near eye (its upper left pixel), far eye, and the left end of the mouth, all in the head's own grid. */
export interface Features {
  readonly eye: readonly [number, number];
  readonly far: readonly [number, number];
  readonly mouth: readonly [number, number];
  /** Two pixels of colour under the near eye unless this is false. */
  readonly blush?: boolean;
}

/** Two eyes two and one pixels wide, and a mouth that says how it is going. */
export const face = (b: Bitmap, x: number, y: number, f: Features, k: Skin, mood: Mood): void => {
  const ex = x + f.eye[0];
  const ey = y + f.eye[1];
  const fx = x + f.far[0];
  const fy = y + f.far[1];
  const mx = x + f.mouth[0];
  const my = y + f.mouth[1];
  if (f.blush !== false) b.hline(ex - 1, ey + 3, 2, k.b);
  if (mood === 'joy' || mood === 'bliss') {
    // Happy eyes are arches; bliss is the same eye upside down.
    const top = mood === 'joy' ? 1 : 2;
    const end = mood === 'joy' ? 2 : 1;
    dots(b, INK, ex - 1, ey + end, ex, ey + top, ex + 1, ey + top, ex + 2, ey + end, fx, ey + top, fx + 1, ey + end);
    if (mood === 'joy') {
      b.hline(mx, my, 3, PAPER);
      b.hline(mx, my + 1, 3, 0x8a2f3f);
    } else b.hline(mx, my, 2, k.m);
    return;
  }
  if (mood === 'blink') {
    b.hline(ex, ey + 2, 2, k.m);
    b.px(fx, fy + 2, k.m);
    b.hline(mx, my, 2, k.m);
    return;
  }
  const dx = mood === 'aside' ? -1 : 0;
  b.rect(ex + dx, ey, 2, 3, INK);
  b.px(ex + dx, ey, PAPER);
  b.rect(fx + dx, fy, 1, 3, INK);
  if (mood === 'oh') b.rect(mx, my - 1, 2, 2, 0x5a2030);
  else b.hline(mx, my, 2, k.m);
};

// ---------------------------------------------------------------------------------------------- bodies

export interface Frame {
  readonly kind: 'walk' | 'run' | 'idle' | 'cheer' | 'gasp' | 'act';
  readonly n: number;
}
export const WALK_FRAMES = 8;
export const IDLE_FRAMES = 6;
export const CHEER_FRAMES = 4;
/** Out of the way with both hands in the air, and then both hands on the head. */
export const GASP_FRAMES = 2;

/** A hand relative to its shoulder, in pixels, y down. */
export type Reach = readonly [x: number, y: number];

export interface Legwear {
  readonly thigh: Tone;
  /** Bare or stockinged calves; the thigh's cloth if left out. */
  readonly calf?: Tone;
  readonly shoe: Tone;
  readonly sole?: number;
  /** Radius at hip, knee and ankle. */
  readonly width?: readonly [number, number, number];
}

/** Everything a drawing hook needs to find its way around a figure. All in canvas pixels. */
export interface Spot {
  readonly f: Frame;
  /** Upper left of the torso map, and the row of the hips. */
  readonly x: number;
  readonly top: number;
  readonly hip: number;
  /** Last row that touches the ground. */
  readonly sole: number;
  readonly headX: number;
  readonly headY: number;
  /** Middle of the two hands. */
  readonly near: readonly [number, number];
  readonly far: readonly [number, number];
}

/** What a performer does with their weight on a given frame. */
export interface Beat {
  readonly sink?: number;
  readonly lean?: number;
  readonly head?: readonly [number, number];
  readonly mood?: Mood;
}

export interface Look {
  readonly skin: Skin;
  /** Letters used by the maps below. S s l b m (skin) are known already. */
  readonly key: Key;
  /** About 13 x 13, hair or hat included, drawn without eyes and mouth. Its lowest row sits on the collar. */
  readonly head: Rows;
  /** Nudges the head from its usual place. */
  readonly headAt?: readonly [number, number];
  readonly face: Features;
  /** Usually 9 rows of 11 columns; the spine is column 5, the chest is on the right. */
  readonly torso: Rows;
  /** Skirt, coat or gown over the legs: standing, and mid-stride. Its first row is the row of the hips. */
  readonly hem?: readonly [Rows, Rows];
  readonly legs: Legwear;
  readonly sleeve: Tone;
  /** Short sleeves: the forearm is bare. */
  readonly bare?: boolean;
  /** Gloves. */
  readonly hand?: Tone;
  /** Radius of the arm at the shoulder. */
  readonly arm?: number;
  /** Hip height above the pavement; 11 for adults, 7 for children. */
  readonly leg?: number;
  /** Pixels between the furthest foot positions of a step; 8 for adults. */
  readonly step?: number;
  /** Nobody can see the eyes. */
  readonly shades?: boolean;
  readonly beat?: (f: Frame) => Beat;
  /** Where the hands go instead of swinging. Null hides the arm (a hook draws it). Undefined keeps the usual swing. */
  readonly near?: (f: Frame) => Reach | null | undefined;
  readonly far?: (f: Frame) => Reach | null | undefined;
  /** Feet for poses that are not a walk: near and far foot relative to the hips' middle, on the ground. */
  readonly feet?: (f: Frame) => readonly [near: number, far: number];
  readonly behind?: (b: Bitmap, s: Spot) => void;
  readonly middle?: (b: Bitmap, s: Spot) => void;
  readonly front?: (b: Bitmap, s: Spot) => void;
  /** Drawn after the outline: strings, leads, steam. */
  readonly thin?: (b: Bitmap, s: Spot) => void;
}

export const FW = 96;
export const FH = 88;
/** The row the soles stand on. The outline takes one more row below it. */
export const SOLE = FH - 2;

const SHOES = {
  flat: ['OOO..', 'OOOOo', 'kkkkk'],
  heel: ['.OO.OO', 'OOOOOk', 'OOOkk.', 'kk....'],
  toe: ['OO...', 'OOO..', '.OOOo', '..kkk'],
} as const;

/** One foot at `t` of a stride: on the ground and going back for three fifths, then up and forward. */
const foot = (t: number, step: number, lift: number): { x: number; y: number; shoe: keyof typeof SHOES } => {
  const u = ((t % 1) + 1) % 1;
  if (u < 0.6) return { x: step * (0.5 - u / 0.6), y: 0, shoe: u < 0.07 ? 'heel' : u > 0.5 ? 'toe' : 'flat' };
  const v = (u - 0.6) / 0.4;
  return { x: step * (v * v * (3 - 2 * v) - 0.5), y: Math.sin(v * Math.PI) * lift, shoe: v < 0.55 ? 'toe' : 'heel' };
};

/** Pixels a walk covers in one round of its frames. */
export const strideOf = (step = 8): number => step / 0.6;

const legs = (b: Bitmap, l: Legwear, hx: number, hy: number, fx: number, lift: number, shoe: keyof typeof SHOES, near: boolean, len: number): void => {
  // Two tones only: a highlight on every shin would flicker with every step.
  const dim = (t: Tone): Tone => (near ? [t[0], t[1], t[1]] : far(t));
  const [r0, r1, r2] = l.width ?? [2.2, 1.9, 1.6];
  const ax = fx;
  const ay = SOLE - 1.6 - lift;
  // Just long enough to reach the ends of a step, so nobody stands with bent knees.
  const bone = (len - 3.4) / 2 + 0.5;
  const [kx, ky] = joint(hx, hy, ax, ay, bone, bone, -1);
  limb(b, hx, hy, kx, ky, r0, r1, dim(l.thigh));
  limb(b, kx, ky, ax, ay, l.calf ? Math.min(r1, 1.6) : r1, l.calf ? 1.3 : r2, dim(l.calf ?? l.thigh));
  const s = near ? l.shoe : far(l.shoe);
  const rows = SHOES[shoe];
  const key: Key = { O: s[1], o: s[0], k: near ? (l.sole ?? s[0]) : mix(l.sole ?? s[0], INK, 0.4) };
  b.art(Math.round(ax - 1.8), Math.round(SOLE - lift) - rows.length + 1 + (shoe === 'heel' ? 1 : 0), shoe === 'heel' ? rows.slice(0, 3) : rows, key);
};

const arm = (b: Bitmap, sx: number, sy: number, to: Reach, o: Look, near: boolean): [number, number] => {
  const hx = sx + to[0];
  const hy = sy + to[1];
  const dim = (t: Tone): Tone => (near ? t : far(t));
  const r = o.arm ?? 1.9;
  const [ex, ey] = joint(sx, sy, hx, hy, 4.3, 4.5, to[1] < -2 ? -1 : 1);
  const cloth = dim(o.sleeve);
  const edge = near ? mix(o.sleeve[0], INK, 0.3) : -1;
  const bare = o.hand ?? skinTone(o.skin);
  const hand: Tone = near ? bare : [mix(bare[0], INK, 0.25), mix(bare[0], INK, 0.08), bare[0]];
  if (o.bare) {
    limb(b, ex, ey, hx, hy, 1.4, 1.3, hand, 0, edge);
    limb(b, sx, sy, sx + (ex - sx) * 0.75, sy + (ey - sy) * 0.75, r + 0.1, r, cloth, 0, edge);
  } else {
    limb(b, sx, sy, ex, ey, r, r - 0.15, cloth, 0, edge);
    limb(b, ex, ey, hx, hy, r - 0.15, r - 0.35, cloth, 0, edge);
  }
  const px = Math.round(hx - 1.5);
  const py = Math.round(hy - 1.2);
  b.rect(px, py, 3, 3, hand[1]);
  b.hline(px, py, 2, hand[2]);
  b.px(px + 2, py + 2, hand[0]);
  return [px + 1, py + 1];
};

/** Hands up on both sides of the head, where they can be seen. */
const CHEER: readonly (readonly [near: Reach, far: Reach])[] = [[[-7.4, -4], [7.4, -4.6]], [[-6.4, -6.2], [6.8, -6.8]], [[-5.8, -7], [6.4, -7.4]], [[-6.8, -5.4], [7, -6]]];
const GASP: readonly (readonly [near: Reach, far: Reach])[] = [[[-8, -2.6], [8.2, -3.4]], [[-4.4, -6.6], [5.2, -7.2]]];

/** One frame of one person, facing right, standing on `SOLE` in the middle of a FW x FH canvas. */
export const person = (o: Look, f: Frame): Bitmap => {
  const b = new Bitmap(FW, FH);
  const cx = FW / 2;
  const x = cx - 5;
  const len = o.leg ?? 11;
  const step = o.step ?? 8;
  const moving = f.kind === 'walk' || f.kind === 'run';
  const t = f.n / WALK_FRAMES;
  const beat: Beat = o.beat?.(f) ?? {};
  const hop = f.kind === 'cheer' ? [0, 2, 3, 1][f.n % 4]! : 0;
  // Highest when one leg passes the other, lowest when both are on the ground.
  const bob = f.kind === 'walk' ? (f.n % 4 === 1 || f.n % 4 === 2 ? 1 : 0) : 0;
  const breath = f.kind === 'idle' && f.n % IDLE_FRAMES >= 3 ? 1 : 0;
  const hip = SOLE + 1 - len - hop - bob + (beat.sink ?? 0);
  const top = hip - o.torso.length + breath;
  const lean = beat.lean ?? 0;
  const headX = x - 1 + lean + (o.headAt?.[0] ?? 0) + (beat.head?.[0] ?? 0);
  const headY = top - o.head.length + 2 + (o.headAt?.[1] ?? 0) + (beat.head?.[1] ?? 0);
  const key: Key = { ...o.skin, ...o.key };

  const swing = moving ? Math.cos(t * Math.PI * 2) : 0;
  const usual = (near: boolean): Reach => {
    if (f.kind === 'cheer' || f.kind === 'gasp') return (f.kind === 'gasp' ? GASP : CHEER)[f.n]![near ? 0 : 1];
    const k = near ? -swing : swing;
    return [k * 4.2 + 0.4, 7.4 - Math.abs(k) * 1.1];
  };
  const pick = (r: Reach | null | undefined, near: boolean): Reach | null => (r === null ? null : (r ?? usual(near)));
  const nearTo = pick(o.near?.(f), true);
  const farTo = pick(o.far?.(f), false);
  const sy = top + 2.6;
  const nx = x + 4.2 + lean * 0.7;
  const ax = x + 7.4 + lean * 0.7;
  const spot: Spot = {
    f, x, top, hip, sole: SOLE, headX, headY,
    near: [Math.round(nx + (nearTo?.[0] ?? 0) - 1.5) + 1, Math.round(sy + (nearTo?.[1] ?? 0) - 1.2) + 1],
    far: [Math.round(ax + (farTo?.[0] ?? 0) - 1.5) + 1, Math.round(sy + (farTo?.[1] ?? 0) - 1.2) + 1],
  };

  o.behind?.(b, spot);
  if (farTo) arm(b, ax, sy, farTo, o, false);
  const stand = f.kind === 'gasp' && !f.n ? [-3.4, 4] : o.feet?.(f) ?? [-1.6, 2.2];
  const n = moving ? foot(t, step, 2.6) : { x: stand[0], y: hop, shoe: 'flat' as const };
  const a = moving ? foot(t + 0.5, step, 2.6) : { x: stand[1], y: hop, shoe: 'flat' as const };
  legs(b, o.legs, cx + 1.4, hip + 0.8, cx + 0.6 + a.x, a.y, a.shoe, false, len);
  legs(b, o.legs, cx - 0.6, hip + 0.8, cx - 0.6 + n.x, n.y, n.shoe, true, len);
  // The torso leans by rows, so it never turns to mush.
  o.torso.forEach((row, j) => b.art(x + Math.round(lean * (1 - j / o.torso.length)), top + j, [row], key));
  if (o.hem) b.art(x, hip, o.hem[moving && f.n % 4 !== 1 && f.n % 4 !== 2 ? 1 : 0], key);
  o.middle?.(b, spot);
  b.art(headX, headY, o.head, key);
  const mood: Mood = f.kind === 'gasp' ? 'oh' : beat.mood ?? (f.kind === 'cheer' ? 'joy' : f.kind === 'idle' ? (['calm', 'calm', 'aside', 'aside', 'calm', 'blink'] as const)[f.n % 6]! : 'calm');
  if (!o.shades) face(b, headX, headY, o.face, o.skin, mood);
  if (nearTo) arm(b, nx, sy, nearTo, o, true);
  o.front?.(b, spot);
  b.outline(INK);
  o.thin?.(b, spot);
  return b;
};

/** Walking, standing about, cheering and getting a fright: what everybody on the pavement can do. */
export const pedestrian = (atlas: Atlas, name: string, look: Look): void => {
  family(atlas, `${name}-walk`, { frames: WALK_FRAMES, fps: 8, stride: strideOf(look.step) }, (n) => person(look, { kind: 'walk', n }));
  family(atlas, `${name}-idle`, { frames: IDLE_FRAMES, fps: 2 }, (n) => person(look, { kind: 'idle', n }));
  family(atlas, `${name}-gasp`, { frames: GASP_FRAMES, fps: 1 }, (n) => person(look, { kind: 'gasp', n }));
  family(atlas, `${name}-cheer`, { frames: CHEER_FRAMES, fps: 9 }, (n) => person(look, { kind: 'cheer', n }));
};

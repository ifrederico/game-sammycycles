import type { Atlas } from '../art/Atlas.ts';
import { Bitmap, mix } from '../art/Bitmap.ts';
import { INK, type Rows, type Tone } from '../art/Figure.ts';
import { WALL, sky } from '../art/PosterArt.ts';
import { AX, AY, paintRider, type Cast } from '../art/rideout/riders/Cast.ts';
import { CAST } from '../art/rideout/riders/index.ts';
import { Pen } from '../art/rideout/riders/Pen.ts';
import { Rig, type Pose } from '../art/rideout/riders/Rig.ts';
import { DEFAULT_LOOK } from '../player/SammyArt.ts';
import { SammyBack } from '../player/SammyBack.ts';
import type { PoseId, Rider } from '../rideout/Contract.ts';
import { baguette } from './ArmArt.ts';

/**
 * New York on the title: a street that ends in the sun, and five who ride towards it. The street is one drawing and each of them another, so that they
 * close up where a window has less room for them and nobody is ever cut in half: `CREW` in `GameModes.ts` says who rides where.
 */
const { w: W, h: H } = WALL;
/** The horizon, and the point all lines of the street run to. */
const FAR = 66;
const MID = W / 2;
/** Rows from the horizon down to the wheels of somebody who is as large as in the ride. */
const EYES = 45;

// ------------------------------------------------------------------ the street

/** One house of a row, `near` pixels from the middle where it ends. Its roof runs away from the horizon that much faster than the street does: `top`. */
interface House {
  readonly near: number;
  readonly top: number;
  readonly rgb: number;
  /** Windows side by side. */
  readonly across: number;
}
/** From the end of the street to us, on the left and on the right. */
const ROWS: readonly (readonly House[])[] = [
  [
    { near: 27, top: 0.95, rgb: 0xd98a5a, across: 1 }, { near: 33, top: 1.5, rgb: 0xb8584e, across: 2 }, { near: 42, top: 1.12, rgb: 0xa8605a, across: 2 },
    { near: 57, top: 1.6, rgb: 0x8a4058, across: 3 }, { near: 82, top: 1.12, rgb: 0x7a4a66, across: 3 }, { near: 122, top: 1.5, rgb: 0x5c3058, across: 3 },
  ],
  [
    { near: 26, top: 1.35, rgb: 0xd07a56, across: 1 }, { near: 34, top: 0.92, rgb: 0xc06a58, across: 2 }, { near: 45, top: 1.45, rgb: 0x95485a, across: 3 },
    { near: 60, top: 1.02, rgb: 0x885068, across: 3 }, { near: 86, top: 1.5, rgb: 0x6c3860, across: 3 }, { near: 128, top: 1.2, rgb: 0x5a345e, across: 3 },
  ],
];
/** From one floor to the next, and from the horizon down to the foot of a house, at a pixel from the middle. */
const FLOOR = 0.21;
const FOOT = 0.2;
const NIGHT = 0x2c1740;
const GLOW = 0xffb86a;
const AWNINGS = [[0xd8483e, 0xf4e5c3], [0x2f8a86, 0xf4e5c3], [0xd8a23a, 0x8a3a4a]] as const;

const houses = (b: Bitmap, side: -1 | 1, row: readonly House[]): void => {
  const at = (x: number, up: number): [number, number] => [MID + side * x, FAR - up * x];
  /** A part of a front between two distances from the middle and two heights. */
  const pane = (a: number, z: number, high: number, low: number, rgb: number): void => void b.poly([at(a, high), at(z, high), at(z, low), at(a, low)], rgb);
  let far = 22;
  row.forEach(({ near, top, rgb, across }, n) => {
    const wall = mix(rgb, 0xffa860, 0.6 * Math.max(0, 1 - near / 60));
    const roof = Math.round(FAR - top * near);
    // The side that looks at us is in the shade.
    b.rect(side < 0 ? 0 : MID + near, roof, side < 0 ? MID - near : W, FAR - roof, mix(wall, NIGHT, 0.55));
    pane(far, near, top, -FOOT, wall);
    // Along a street, whatever is as long as the last one looks shorter.
    const along = (u: number): number => 1 / (1 / near + (1 / far - 1 / near) * u);
    for (let i = 0; i < across; i++) {
      const [a, z] = [along((i + 0.78) / across), along((i + 0.22) / across)];
      if (z - a < 1.6) continue;
      for (let f = 0, up = 0.14; up + FLOOR < top + 0.02; f++, up += FLOOR) {
        const lit = (n * 5 + i * 3 + f * 7 + (side > 0 ? 2 : 0)) % 9 < 2;
        pane(a, z, up + 0.145, up + 0.03, lit ? 0xffcf78 : mix(wall, NIGHT, 0.42));
        if (lit && near > 50) pane(a, z, up + 0.145, up + 0.11, 0xffe6a8);
      }
    }
    if (n) {
      // Shops with awnings.
      const [cloth, stripe] = AWNINGS[(n + (side > 0 ? 1 : 0)) % 3]!;
      pane(along(0.94), along(0.06), 0.03, -0.15, mix(wall, NIGHT, 0.5));
      for (let i = 0; i < across; i++) pane(along((i + 0.88) / across), along((i + 0.12) / across), 0.01, -0.13, mix((i + n) % 3 ? 0xffb65c : 0xe88a52, wall, 0.18));
      for (let i = 0; i < across * 4; i++) pane(along((i + 1) / (across * 4)), along(i / (across * 4)), 0.075, 0, mix(i % 2 ? stripe : cloth, near > 50 ? 0x5a2a5c : GLOW, 0.38));
    }
    // The last light runs along the roof, and down the edge that looks at the sun.
    b.line(...at(far, top), ...at(near, top), mix(0xffc070, wall, Math.min(0.75, near / 110)));
    const before = n ? row[n - 1]!.top : 0;
    if (before < top) b.vline(Math.round(MID + side * far - (side < 0 ? 1 : 0)), Math.round(FAR - top * far), Math.round((top - before) * far), GLOW);
    far = near;
  });
};

const road = (b: Bitmap): void => {
  for (let y = FAR; y < H; y++) {
    const u = (y - FAR) / (H - FAR);
    const band = (half: number, rgb: number): void => void b.rect(Math.round(MID - half), y, Math.round(half * 2), 1, rgb);
    const half = 2 + (y - FAR) / 0.34;
    band(3 + (y - FAR) / FOOT, mix(0xe08a68, 0x7a4a72, Math.min(1, u * 1.6)));
    band(half + 1, mix(0xffc070, 0x9a6286, Math.min(1, u * 1.8)));
    band(half, mix(0xc06a5e, 0x3a2850, Math.min(1, u ** 0.6 * 1.35)));
  }
  // Two lines of dashes. They run past everybody and end in the sun.
  for (let y = FAR + 8; y < H; y++) {
    const k = (y - FAR) / EYES;
    if (k > 1.15 || (1 / k + 0.1) % 0.62 > 0.3) continue;
    for (const s of [-1, 1]) b.rect(Math.round(MID + s * 47 * k - 2.2 * k), y, Math.max(1, Math.round(4.4 * k)), 1, mix(0xffc88a, 0xa88aa0, Math.min(1, k * 0.8)));
  }
};

/** A water tower, as it stands on every second roof. */
const tower = (): Bitmap => {
  const b = new Bitmap(13, 21);
  const [dark, wood] = [0x4a2450, 0x6a3a5e];
  for (const x of [2, 6, 10]) b.vline(x, 13, 8, dark);
  b.hline(1, 16, 11, dark);
  for (let i = 0; i < 5; i++) b.hline(1 + i, 4 - i, 11 - 2 * i, 0x5c2f5a);
  return b.rect(1, 5, 11, 9, dark).hline(1, 7, 11, wood).hline(1, 11, 11, wood).vline(11, 5, 9, GLOW).px(10, 4, GLOW), b;
};

const avenue = (): Bitmap => {
  const b = new Bitmap(W, H);
  sky(b, [[0, 0x5a3380], [11, 0x7d3f8a], [22, 0xa84f86], [32, 0xd06a78], [42, 0xee8c62], [51, 0xffb05c], [59, 0xffc96e]]);
  for (const [r, rgb] of [[31, 0xffb866], [28, 0xffd27e], [25, 0xffedb0], [22, 0xfffbe0]] as const) b.oval(MID, FAR - 16, r, r, rgb);
  houses(b, -1, ROWS[0]!);
  houses(b, 1, ROWS[1]!);
  road(b);
  return b;
};

// ------------------------------------------------------------------ who rides there

/**
 * Draws everything `k` times as large, and every line is still one pixel wide: a small drawing is clearer than a large one that has been made smaller.
 * The spot at (`ax`, `ay`) lies on a whole pixel again.
 */
class Fine extends Pen {
  private readonly k: number;
  private readonly ox: number;
  private readonly oy: number;

  constructor(bmp: Bitmap, k: number, ax: number, ay: number) {
    super(bmp);
    this.k = k;
    this.ox = Math.round(ax * k) - ax * k;
    this.oy = Math.round(ay * k) - ay * k;
  }

  x(x: number): number {
    return x * this.k + this.ox;
  }

  y(y: number): number {
    return y * this.k + this.oy;
  }

  override dot(x: number, y: number, c: number): void {
    super.dot(Math.floor(this.x(x + 0.5)), Math.floor(this.y(y + 0.5)), c);
  }

  override on(x: number, y: number, c: number): void {
    super.on(this.x(Math.floor(x) + 0.5), this.y(Math.floor(y) + 0.5), c);
  }

  override has(x: number, y: number): boolean {
    return super.has(this.x(x), this.y(y));
  }

  override limb(ax: number, ay: number, bx: number, by: number, ra: number, rb: number, t: Tone, hi?: number, lo?: number): void {
    super.limb(this.x(ax), this.y(ay), this.x(bx), this.y(by), Math.max(0.6, ra * this.k), Math.max(0.6, rb * this.k), t, hi, lo);
  }

  override trunk(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number, ra: number, rb: number, t: Tone, hi?: number, lo?: number): void {
    super.trunk(this.x(ax), this.y(ay), this.x(bx), this.y(by), this.x(cx), this.y(cy), this.x(dx), this.y(dy), ra * this.k, rb * this.k, t, hi, lo);
  }
}

interface Piece {
  readonly bmp: Bitmap;
  readonly x: number;
  readonly y: number;
}

/** Where his mind is in this picture: `more` comes on top of the pose he has in the ride. */
const posing = (c: Cast, more: (p: Pose) => void, bike = c.bike): Cast => ({ ...c, bike, pose: (p, pose, n) => (c.pose?.(p, pose, n), more(p)) });

/** So small, a face is a matter of single pixels: they are put into it by hand. From the middle of the head. */
interface Face {
  readonly x: number;
  readonly y: number;
  readonly rows: Rows;
  readonly key: Readonly<Record<string, number>>;
}

const crew = (c: Cast, pose: PoseId, n: number, k: number, ...faces: Face[]): Piece => {
  const bmp = new Bitmap(168 * k + 2, 144 * k + 2);
  const pen = new Fine(bmp, k, AX, AY);
  const rig = new Rig(pen, AX, AY);
  paintRider(c, pose, n, rig);
  for (const { x, y, rows, key } of faces) bmp.art(Math.round(pen.x(rig.skull.X)) + x, Math.round(pen.y(rig.skull.Y)) + y, rows, key);
  return { bmp, x: Math.round(AX * k), y: Math.round(AY * k) };
};

/** On the back wheel, his right leg out, the baguette beside his helmet. */
const hero = (k: number): Piece => {
  const bmp = new Bitmap(128 * k + 2, 128 * k + 2);
  const art = new SammyBack(bmp, new Fine(bmp, k, 64, 120));
  const he: Rider = { id: 'sammy', x: 0, y: 0, z: 0, v: 14, lean: 0, wheel: 0.7, pedal: 0.25, push: 0, poised: 0, act: 'ride', side: 1, at: 0, weapon: 'bread', wear: 0, balance: 1, safe: 0, boosting: false };
  // It takes him a moment to get there: up, the left leg, the right leg.
  for (let t = 0; t < 1.68; t += 0.05) art.draw(DEFAULT_LOOK, he, t);
  const [x, y] = [Math.round(art.cx * k), Math.round(art.cy * k)];
  const whole = new Bitmap(bmp.w, bmp.h);
  const { x: hx, y: hy } = art.hand!;
  baguette(whole, [x + hx * k, y - hy * k + 2], [x + hx * k + 3, y - hy * k - 25], 2.5);
  whole.blit(bmp, 0, 0);
  return { bmp: whole, x, y };
};

const SKIN = { s: 0xf5c9a2, e: INK, c: 0xf0a08a, w: 0xfff3d9, r: 0x9c3a3a };
const AMBER = { s: 0xc98a5c, e: INK, c: 0xd0725c, w: 0xfff3d9, r: 0x7a2c30 };
const CROWN = { m: 0x6fc4a6, o: 0x2f6f70, l: 0xb4ecca, d: 0x3f8f84 };

/** Everybody in the picture, from the end of the street to us: how large he is there, and what he does. */
const RIDERS: readonly (readonly [name: string, k: number, paint: (k: number) => Piece])[] = [
  ['mo', 0.42, (k) => crew(CAST.kid2, 'trick', 0, k)],
  ['chef', 0.42, (k) => crew(CAST.chef, 'wheel', 1, k)],
  ['frank', 0.56, (k) => crew(posing(CAST.hotdog, (p) => { p.turn = 2.3; }), 'trick', 1, k, { x: 0, y: 0, rows: ['ssssss', 'sssess', 'sseses', 'sccsss', 'sssrww', 'ssssrr'], key: SKIN })],
  // One arm is up with the torch. Without a hand on it, the end of the bars would look like something she points at the others.
  ['liberty', 0.56, (k) => crew(posing(CAST.liberty, (p) => { p.turn = -2.3; }, { ...CAST.liberty.bike, bare: true }), 'trick', 0, k,
    { x: -7, y: -2, rows: ['ssssssss', 'ssssssss', 'sssessss', 'ssesesss', 'ssssssss', 'sssscc..', '.wwrss..', '..rs....'], key: AMBER },
    { x: -6, y: -6, rows: ['llmommommom', 'llmmmmmmmdd'], key: CROWN })],
  ['sammy', 0.64, hero],
];

/** The long shadow of somebody with the sun in front of him. It falls away from the middle of the street. */
const SLANT: Readonly<Record<string, number>> = { mo: -0.45, chef: 0.45, frank: -1, liberty: 1, sammy: 0 };

/** The street, and everybody on it: their anchor is the middle of the upper edge of the whole picture. */
export const drawAvenue = (atlas: Atlas): void => {
  atlas.add('rideout-hero', avenue(), MID, FAR);
  atlas.add('avenue-tower', tower(), 6, -6);
  for (const [name, k, paint] of RIDERS) {
    const { bmp, x, y } = paint(k);
    const all = new Bitmap(bmp.w + 40, bmp.h + 24);
    for (let i = 0; i < 26 * k; i++) {
      const half = (4 + i * 0.28) * k;
      all.rect(Math.round(20 + x + SLANT[name]! * i - half), y + i, Math.round(half * 2), 1, 0x2a1a40);
    }
    all.oval(20 + x, y, 12 * k, 2.4 * k, 0x22143a).blit(bmp, 20, 0);
    const { bmp: cut, dx, dy } = all.trimmed();
    atlas.add(`avenue-${name}`, cut, 20 + x - dx, y - dy - Math.round(FAR + EYES * k));
  }
};

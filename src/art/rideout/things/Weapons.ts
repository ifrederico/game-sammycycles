import { Atlas } from '../../Atlas.ts';
import { Bitmap, MAT } from '../../Bitmap.ts';
import { INK } from '../../Figure.ts';
import { drawLinzer } from '../../LinzerArt.ts';
import { type Ramp } from '../../Palette.ts';
import { OPEN_UMBRELLA, WEAPONS, flySprite, pickSprite, weaponSprite, type WeaponId } from '../../../rideout/Contract.ts';
import { curve, strand, type P2 } from './Strand.ts';

const PULP: Ramp = [0x8d86a0, 0xc9c2cc, 0xf4ead6, 0xfff6e6, 0xfffdf4];
const CRUST: Ramp = [0x8a4a26, 0xb96a2e, 0xdf9a48, 0xf3bf6e, 0xffe2a4];
const CRUMB = 0xfff0c8;
const SILVER: Ramp = [0x3d5790, 0x6f92c2, 0xa9c9e4, 0xd8ecf6, 0xfbffff];
const PINK: Ramp = [0xa32a78, 0xdc3f8e, 0xff5fa8, 0xff94c6, 0xffd4ea];
const VIOLET: Ramp = [0x3d2a70, 0x5b3fa4, 0x7f5ad0, 0xa98bea, 0xd9c8ff];
const WATER: Ramp = [0x1f5fc0, 0x2f8ae6, 0x46b8f6, 0x8fdcff, 0xe6faff];
const GOLD = 0xffd23c;

/** The step of a ramp for this much light. */
const step = (t: Ramp, lit: number): number => t[lit > 0.72 ? 4 : lit > 0.32 ? 3 : lit > -0.42 ? 2 : 1];

/** Where something is held, which way it points (radians, 0 = right, counter-clockwise), and how far it bends on its way. */
type Hold = (b: Bitmap, grip: P2, dir: number, bend: number, wear: number) => void;

/** Yesterday's news: a fat roll with a headline, a photo and a rubber band. */
const paper: Hold = (b, grip, dir, bend) => {
  const long = 40;
  const spine = curve(curve(grip, dir + Math.PI, 6)[24]!, dir, long, bend);
  const [tx, ty] = spine[24]!;
  const end = dir + bend;
  const [cos, sin] = [Math.cos(end), Math.sin(end)];
  // Cut off flat at the end, where one looks into it.
  strand(b, spine, (t) => (t > 0.995 ? 0 : 5.4 + t * 2.2), (_t, k, lit, d) => {
    if (d < 13 && d > 9.6) return lit > 0.2 ? 0xff6a5a : 0xc8323c;
    const across = Math.round(k * 6.5);
    if (d > 15 && d < 33) {
      // Read from the side: a photo of a pigeon, the headline, small print.
      if (across >= -3 && across <= 1 && d > 24) return across === 0 && d > 27 && d < 31 ? PULP[4] : 0x5d6c9c;
      if (across >= -3 && across <= -2) return 0x2f3558;
      if (across === 0 || across === 3) return Math.floor(d * 0.8 + across) % 5 === 0 ? step(PULP, lit) : 0x9a94b0;
    }
    return step(PULP, lit);
  });
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const [px, py] = [x + 0.5 - tx, y + 0.5 - ty];
    const across = (px * sin + py * cos) / 7.9;
    const r = Math.hypot((px * cos - py * sin) / 3.4, across);
    if (r < 1) b.px(x, y, r < 0.42 ? 0x2a2c4c : r < 0.62 ? PULP[3] : r < 0.8 ? 0x8a86a6 : PULP[4]);
  }
};

/** From new to a stump. */
const LOAF = [56, 45, 34, 23] as const;
const bread: Hold = (b, grip, dir, bend, wear) => {
  const from = curve(grip, dir + Math.PI, 7)[24]!;
  const long = LOAF[wear]!;
  const whole = curve(from, dir, 60, bend);
  const spine = whole.slice(0, Math.round((long / 60) * 24) + 1);
  strand(b, spine, (t) => {
    const d = t * long;
    return Math.min(6.4, 3.2 + d * 0.34, wear ? 9 : 3 + (long - d) * 0.42);
  }, (_t, k, lit, d) => {
    if (wear) {
      // Torn off: a ragged edge, and the soft inside.
      const edge = long - 1 - (Math.floor((k + 1) * 3.5) % 2 ? 0 : 2.5);
      if (d > edge) return -1;
      if (d > edge - 4) return lit < -0.5 ? 0xecc98a : CRUMB;
      // And somebody was hungry.
      const bite = Math.hypot(d - long * 0.62, (k - 1.15) * 6.4);
      if (wear > 1 && bite < 4.6) return -1;
      if (wear > 1 && bite < 6.2) return CRUMB;
    }
    // Cuts across the top, opened in the oven.
    const cut = (d + k * 4.5) % 10;
    if (d > 16 && d < long - 3 && k > -0.75 && k < 0.62) {
      if (cut < 3) return cut < 1 ? CRUST[1] : cut < 2 ? CRUMB : CRUST[4];
    }
    return step(CRUST, lit);
  });
  // The bag from the bakery round the end one holds.
  strand(b, curve(from, dir, 13, 0), (t) => 5.2 + t * 1.9, (t, k, lit) => (t > 0.8 && t > 0.99 - Math.abs(((k + 1) * 1.5) % 1 - 0.5) * 0.4 ? -1 : Math.abs(t - 0.52) < 0.1 ? 0xe0454f : step(PULP, lit)));
};

const umbrella: Hold = (b, grip, dir) => {
  // The crook, the shaft, the furled cloth with its ribbon, the spike.
  const back = curve(grip, dir + Math.PI, 5)[24]!;
  strand(b, curve(back, dir + Math.PI, 11, 3.3), () => 2.1, (_t, _k, lit) => (lit > 0.2 ? 0xd98a52 : 0x9a5a38));
  strand(b, curve(back, dir, 14), () => 2.1, (_t, _k, lit) => (lit > 0.2 ? 0xd98a52 : 0x9a5a38));
  strand(b, curve(curve(grip, dir, 42)[24]!, dir, 8), () => 1.2, () => 0xd3d9ea);
  strand(b, curve(curve(grip, dir, 7)[24]!, dir, 37), (t) => (t < 0.14 ? 5.4 + t * 13 : 7.2 - (t - 0.14) * 6), (t, k, lit, d) => {
    if (t < 0.09 && Math.floor((k + 1) * 3) % 2) return -1;
    if (d > 12 && d < 15) return lit > 0 ? 0xffe27a : 0xe0a83a;
    // The folds wind round it.
    const fold = (k * 1.5 + t * 1.6 + 8) % 1;
    if (fold < 0.16) return VIOLET[0];
    return (Math.floor(k * 1.5 + t * 1.6 + 8) % 2 ? 0 : 1) ? step(PINK, lit) : step(VIOLET, lit);
  });
};

const fish: Hold = (b, grip, dir, bend) => {
  // Held by the tail. It has had better days, and it shows.
  const long = 52;
  const spine = curve(grip, dir, long, bend);
  const [gx, gy] = grip;
  for (const s of [-1, 1]) {
    const a = dir + Math.PI + s * 0.62;
    const tip: P2 = [gx + Math.cos(a) * 15, gy - Math.sin(a) * 15];
    const side = dir + (Math.PI / 2) * -s;
    const root: P2 = [gx + Math.cos(dir) * 5, gy - Math.sin(dir) * 5];
    b.poly([root, [gx - Math.cos(side) * 3, gy + Math.sin(side) * 3], tip, [gx - Math.cos(dir) * 5, gy + Math.sin(dir) * 5]], s > 0 ? SILVER[1] : SILVER[2]);
    b.line(gx, gy, (gx + tip[0]) / 2, (gy + tip[1]) / 2, SILVER[0]);
  }
  const at = (t: number, off: number): P2 => {
    const i = Math.min(23, Math.floor(t * 24));
    const [x, y] = spine[i]!;
    const [x1, y1] = spine[i + 1]!;
    const l = Math.hypot(x1 - x, y1 - y);
    return [x - ((y1 - y) / l) * off, y + ((x1 - x) / l) * off];
  };
  // Fins: a sail on the back, two rags below.
  b.poly([at(0.36, -6), at(0.4, -15), at(0.7, -9)], SILVER[1]).line(...at(0.42, -13), ...at(0.5, -8), SILVER[0]).line(...at(0.52, -11), ...at(0.58, -8), SILVER[0]);
  b.poly([at(0.36, 6), at(0.32, 13), at(0.5, 8)], SILVER[1]);
  const half = (t: number): number => (t < 0.62 ? 3.2 + 7.2 * Math.sin((t / 0.62) * Math.PI * 0.5) ** 1.5 : 10.4 * Math.sqrt(Math.max(0, 1 - ((t - 0.62) / 0.44) ** 2)));
  strand(b, spine, half, (t, k, lit, d) => {
    if (t > 0.985 && Math.abs(k) < 0.5) return 0xc65a78;
    // Gills behind the cheek.
    const gill = t - 0.7 + (1 - k * k) * -0.045;
    if (Math.abs(gill) < 0.013) return SILVER[0];
    if (gill > 0) return k < -0.5 ? SILVER[1] : lit > 0.55 ? SILVER[4] : k > 0.35 ? SILVER[3] : SILVER[2];
    if (k < -0.52) return (Math.floor(d) + Math.floor(k * 7)) % 4 === 0 ? SILVER[0] : SILVER[1];
    if (k > 0.42) return lit < -0.7 ? 0xc9c0dc : SILVER[4];
    // Scales, in rows that overlap.
    const row = Math.floor((k + 1) * 4.5);
    if (t > 0.12 && (d + (row % 2) * 2.5) % 5 < 1) return SILVER[1];
    return lit > 0.15 ? SILVER[4] : SILVER[3];
  });
  const [ex, ey] = at(0.83, -2.6);
  b.oval(ex, ey, 4, 4, SILVER[0]).oval(ex, ey, 3.2, 3.2, 0xfff8dc).rect(Math.round(ex - 1), Math.round(ey - 1), 3, 3, INK).px(Math.round(ex - 1), Math.round(ey - 1), 0xfff8dc);
  const [cx, cy] = at(0.82, 5);
  b.oval(cx, cy, 2.2, 1.8, 0xf59ab4);
  const lips = [at(0.9, 4.4), at(0.95, 2.4), at(1, 0.6)] as const;
  b.line(...lips[0], ...lips[1], 0x7a2f5a).line(...lips[1], ...lips[2], 0x7a2f5a);
};

const noodle: Hold = (b, grip, dir, bend) => {
  const back = curve(grip, dir + Math.PI, 12, -bend * 0.2)[24]!;
  strand(b, curve(back, dir + bend * 0.1, 88, bend, 32), () => 4.3, (t, k, lit, d) => {
    if (t > 0.985 && Math.abs(k) < 0.42) return PINK[0];
    // A stripe that winds round it from end to end.
    const s = (d + k * 5) % 14;
    return s < 4.5 ? step([0xb07a20, 0xe8a82c, 0xffd84a, 0xffe88a, 0xfff8cc], lit) : step(PINK, lit);
  });
};

const balloon: Hold = (b, grip, dir, bend) => {
  // It is full to the brim: the water stays behind when the hand moves.
  const spine = curve(curve(grip, dir, 1)[24]!, dir, 22, bend);
  strand(b, spine, (t) => 1.6 + 8.6 * Math.sin(Math.min(1, t * 1.02) ** 0.72 * Math.PI * 0.93) ** 0.72, (t, _k, lit) => (t < 0.1 ? WATER[0] : lit < -0.62 ? WATER[1] : lit > 0.86 ? WATER[3] : WATER[2]));
  const [mx, my] = spine[14]!;
  b.art(Math.round(mx) - 6, Math.round(my) - 6, ['.WWW.', 'WWW..', 'WW...', 'W....'], { W: WATER[4] }).art(Math.round(mx) + 2, Math.round(my) + 4, ['..l', '.ll', 'll.'], { l: WATER[3] });
};

const HOLDS: Readonly<Partial<Record<WeaponId, Hold>>> = { paper, bread, umbrella, fish, noodle, balloon };

/** Back over the shoulder, carried (see `CARRY`), up and out, flat out, down: in degrees. */
const SWEEP = [128, 0, 46, 2, -48] as const;
/**
 * While somebody rides with it, it points away from him, in degrees, and what is soft hangs over: how far it bends. Helmet, shoulder and the arm that holds it stay
 * free, and it neither sweeps the road nor reaches into the next lane.
 */
const CARRY: Readonly<Record<WeaponId, readonly [dir: number, bend: number]>> = {
  paper: [40, 0], bread: [40, 0.04], umbrella: [38, 0], fish: [62, -1.2], noodle: [125, -3.8], balloon: [-58, 0], linzer: [40, 0],
};
/** What is soft comes after the hand, and flies past it when the hand stops. */
const LAG: Readonly<Partial<Record<WeaponId, readonly number[]>>> = {
  fish: [0.95, 0, 0.7, 0.15, -1.15],
  noodle: [0.9, 0, 1.25, 0.5, -1.3],
  balloon: [0.3, 0, 0.5, 0.2, -0.5],
  paper: [0.1, 0, 0.1, 0, -0.12],
  bread: [0.06, 0, 0.06, 0.02, -0.06],
};

const RAD = Math.PI / 180;
/** Room for the longest of them in every direction. */
const ROOM: Readonly<Partial<Record<WeaponId, number>>> = { noodle: 204, bread: 126, fish: 136 };

const finish = (atlas: Atlas, name: string, b: Bitmap, x: number, y: number): void => {
  const t = b.trimmed();
  atlas.add(name, t.bmp, x - t.dx, y - t.dy);
};

/** Bursts open towards whoever is in the way: seen from the side, eight panels, the wet edge towards us. */
const open = (): Bitmap => {
  const b = new Bitmap(74, 70);
  const cy = 35;
  strand(b, curve([14, cy + 1], Math.PI, 9, 3.3), () => 2.1, (_t, _k, lit) => (lit > 0.2 ? 0xd98a52 : 0x9a5a38));
  strand(b, [[14, cy], [52, cy]], () => 1.6, (_t, _k, lit) => (lit > 0 ? 0xf4f6ff : 0xa9adc6));
  strand(b, [[60, cy], [72, cy]], () => 1.4, () => 0xd3d9ea);
  for (const y of [-18, 18]) b.line(34, cy, 42, cy + y, 0x7480a0);
  for (let y = 1; y < 69; y++) {
    const v = (y + 0.5 - cy) / 33.5;
    if (Math.abs(v) >= 1) continue;
    const right = 36 + 27 * Math.sqrt(1 - v * v);
    // The edge hangs in scallops between the ribs.
    const p = ((v + 1) / 2) * 6;
    const left = 36 + 6 * Math.sin((p % 1) * Math.PI) + 2;
    for (let x = Math.ceil(left); x < right; x++) {
      const u = (x - 36) / 27;
      // Ribs run together at the spike.
      const w = v / Math.sqrt(Math.max(0.02, 1 - u * u));
      const n = ((w + 1) / 2) * 6;
      const i = Math.max(0, Math.min(5, Math.floor(n)));
      const t = i % 2 ? PINK : VIOLET;
      const lit = v * -0.9 + (x < left + 2 ? 0.4 : 0) - u * 0.15;
      b.px(x, y, n % 1 < 0.07 ? t[1] : x < left + 1 ? t[0] : step(t, lit));
    }
  }
  return b.outline(INK);
};

/** What can be picked up shines: a golden rim that nothing else on the street has, and a spark. */
const shine = (src: Bitmap, sparks: readonly P2[] = []): Bitmap => {
  const b = new Bitmap(src.w + 8, src.h + 8).blit(src, 4, 4).outline(INK, true).trimmed().bmp;
  return rimmed(b, sparks);
};

const rimmed = (src: Bitmap, sparks: readonly P2[], within = true): Bitmap => {
  const b = new Bitmap(src.w + 8, src.h + 8).blit(src, 4, 4);
  const ring = (c: number): void => {
    const at: number[] = [];
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (!b.mat(x, y) && (b.mat(x - 1, y) || b.mat(x + 1, y) || b.mat(x, y - 1) || b.mat(x, y + 1))) at.push(x, y);
    for (let i = 0; i < at.length; i += 2) b.px(at[i]!, at[i + 1]!, c, MAT.glow);
  };
  // All of it glows, not the rim alone: what glows counts for more in the small versions, and there would be nothing left but rim.
  if (within) for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (b.mat(x, y)) b.px(x, y, b.get(x, y), MAT.glow);
  ring(0xfff6d0);
  ring(GOLD);
  for (const [x, y] of sparks) b.art(x, y, ['...w...', '...w...', '..www..', 'wwwwwww', '..www..', '...w...', '...w...'], { w: 0xfffdf0 }, MAT.glow);
  return b.trimmed().bmp;
};

const on = (w: number, h: number, draw: (b: Bitmap) => void): Bitmap => {
  const b = new Bitmap(w, h);
  draw(b);
  return b;
};

/** The one and only linzer comes from its own artist. */
/** Its sheet, only as long as somebody needs it. */
let own: Atlas | null = null;
const linzer = (name: string): Bitmap => {
  if (!own) {
    own = new Atlas(1024);
    drawLinzer(own);
    own.pack();
  }
  const { bmp } = own;
  const s = own.get(name);
  const b = new Bitmap(s.w, s.h);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (bmp.mat(s.u + x, s.v + y)) b.px(x, y, bmp.get(s.u + x, s.v + y), bmp.mat(s.u + x, s.v + y));
  return b;
};

/** One weapon in one of the five ways to hold it, as good as new or worn. */
const held = (atlas: Atlas, w: WeaponId, k: 0 | 1 | 2 | 3 | 4, wear: number): void => {
  const size = ROOM[w] ?? 112;
  const c = size / 2;
  const hold = HOLDS[w];
  const dir = (k === 1 ? CARRY[w][0] : SWEEP[k]) * RAD;
  const b = new Bitmap(size, size);
  if (hold) hold(b, [c, c], dir, k === 1 ? CARRY[w][1] : LAG[w]?.[k] ?? 0, wear);
  else b.blit(linzer(`linzer-${k}`), c - 9 + Math.cos(dir) * 8, c - 9 - Math.sin(dir) * 8);
  finish(atlas, weaponSprite(w, k, wear), hold ? b.outline(INK) : b, c, c);
};

/** What flies, and the umbrella as it bursts open. */
const drawFlying = (atlas: Atlas): void => {
  atlas.add(OPEN_UMBRELLA, open(), 14, 35);

  // In the air: the balloon wobbles, the linzer turns.
  [[1, 1], [1.12, 0.88], [1, 1], [0.9, 1.12]].forEach(([x, y], n) => {
    const b = on(28, 28, (d) => {
      d.oval(14, 14, 9 * x!, 9 * y!, WATER[1]).oval(13.5, 13.4, 8.3 * x!, 8.2 * y!, WATER[2]);
      d.art(8, 8 + (n & 1), ['..WWW', '.WWW.', 'WWW..', 'WW...'], { W: WATER[4] }).art(16, 17 - (n & 1), ['...l', '..ll', 'lll.'], { l: WATER[3] }).rect(12, 3 + (n === 3 ? 0 : 1), 3, 2, WATER[0]);
    }).outline(INK);
    atlas.add(flySprite('balloon', n), b, 14, 14);
  });
  for (let n = 0; n < 8; n++) atlas.add(flySprite('linzer', n), linzer(`linzer-${n}`), 9, 9);
};

/** What lies on the street to be picked up. */
const lying: Readonly<Record<WeaponId, () => Bitmap>> = {
  paper: () => shine(on(60, 60, (b) => { paper(b, [15, 45], 0.7, 0, 0); }), [[29, 0]]),
  bread: () => shine(on(70, 60, (b) => { bread(b, [15, 45], 0.62, 0.06, 0); }), [[29, 1]]),
  // It lies there open, as closed it is only a stroke from far away. The drawing for the blow, set upright.
  umbrella: () => rimmed(on(70, 74, (b) => {
    const o = open();
    for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) if (o.get(x, y) >= 0) b.px(y, o.w - 1 - x, o.get(x, y));
  }).trimmed().bmp, [[52, 0]]),
  fish: () => shine(on(90, 60, (b) => { fish(b, [18, 34], 0.25, -0.5, 0); }), [[8, 2]]),
  noodle: () => shine(on(50, 50, (b) => {
    const s: P2[] = [];
    for (let i = 0; i <= 40; i++) s.push([8 + i * 0.8, 24 - Math.sin((i / 40) * Math.PI * 2) * 11]);
    strand(b, s, () => 4.4, (t, k, lit, d) => (t > 0.98 && Math.abs(k) < 0.4 ? PINK[0] : (d + k * 5) % 14 < 4.5 ? step([0xb07a20, 0xe8a82c, 0xffd84a, 0xffe88a, 0xfff8cc], lit) : step(PINK, lit)));
  }), [[1, 1]]),
  balloon: () => shine(on(32, 30, (b) => {
    // Three of them, as many as one can throw.
    const one = (x: number, y: number, t: Ramp): void => {
      const o = new Bitmap(20, 20).oval(10, 10, 7.4, 7.6, t[1]).oval(9.6, 9.5, 6.7, 6.8, t[2]).art(5, 5, ['.WW', 'WW.', 'W..'], { W: t[4] }).rect(9, 17, 2, 2, t[0]).outline(INK);
      b.blit(o, x, y);
    };
    one(6, 0, [0x9c6a1c, 0xe8a82c, 0xffd23c, 0xffe88a, 0xfffbe0]);
    one(0, 9, WATER);
    one(12, 9, PINK);
  }), [[22, 2]]),
  // Its own colours have to stay as they are, and light would bleach them.
  linzer: () => rimmed(linzer('linzer-big'), [[25, 1]], false),
};

/** In small helpings, so that the page stays alive while they are painted. */
export const WEAPON_PARTS: readonly ((atlas: Atlas) => void)[] = [
  ...WEAPONS.flatMap((w) => ([0, 1, 2, 3, 4] as const).flatMap((k) => Array.from({ length: w === 'bread' ? 4 : 1 }, (_, wear) => (atlas: Atlas): void => held(atlas, w, k, wear)))),
  drawFlying,
  ...WEAPONS.map((w) => (atlas: Atlas): void => atlas.add(pickSprite(w), lying[w]())),
  // The last one that needed the sheet of the linzer is done.
  (): void => { own = null; },
];

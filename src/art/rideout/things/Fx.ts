import type { Atlas } from '../../Atlas.ts';
import { Bitmap, MAT } from '../../Bitmap.ts';
import { INK, type Key, type Rows } from '../../Figure.ts';
import { FX, fxSprite, type FxId } from '../../../rideout/Contract.ts';

/**
 * The small things for the moments. All of them are anchored in their middle and drawn at 44 px per metre.
 *
 * - `splash`: a water balloon bursts, or somebody rides through a puddle: jets of water to both sides, 5 drawings, the road 20 pixels below the anchor, once. `drop`: single drops that fly out of it, one of three each.
 * - `crumb`: off the baguette, or a bite of linzer: one of four each, they tumble and fall.
 * - `sheet`: a page of the newspaper in the air: 4 in a loop.
 * - `scale`: what flies off the fish: one of two each.
 * - `dizzy`: stars and small birds in a circle round a head, 44 px wide: 6 in a loop, over whoever sits on the road.
 * - `slap`: where the fish lands, a flat hand's worth of red rays: 3, once. `thump`: every other hit: 3, once.
 * - `heart`: rises from whoever eats a linzer: 4 in a loop.
 * - `dust`: behind a wheel that slides, or under one who falls: 4, once. `puff`: exhaust: 4, once.
 * - `confetti`: a strip of paper that turns, white, to be tinted: 6 in a loop. `spark`: something was picked up: 3, once.
 */
type Drawing = (n: number) => Bitmap;

const art = (rows: Rows, key: Key, ink = true, mat: number = MAT.solid): Bitmap => {
  const w = Math.max(...rows.map((r) => r.length));
  const b = new Bitmap(w + 2, rows.length + 2).art(1, 1, rows, key, mat);
  return ink ? b.outline(INK) : b;
};

/**
 * Jets of water, seen from behind: where they leave the road, how far out and how high they go, how thick they are at the foot. They fly apart to both
 * sides, uneven and pointed: a neat round crown with a ball on every tongue is a blue hand with seven fingers.
 */
const JETS = [[-7, -40, 11, 3.2], [-6, -33, 22, 3.8], [-5, -21, 29, 3.4], [-3, -11, 20, 2.8], [1, 3, 13, 2.2], [3, 12, 25, 3], [5, 24, 31, 3.6], [6, 35, 19, 3.8], [7, 41, 9, 3]] as const;
const SPRAY = { d: 0x5fb4dc, m: 0x9ad6ee, l: 0xd2f0fa, w: 0xffffff };

/** Water leaps up and outwards, thins out, and comes down as drops. The road is 20 pixels under the middle. */
const splash: Drawing = (n) => {
  const b = new Bitmap(88, 72);
  const cx = 44;
  const road = 56;
  // How far along its way the head of each jet is, and how far its tail has let go of the road.
  const head = [0.42, 0.74, 0.94, 1.04, 1.1][n]!;
  const tail = [0, 0.05, 0.38, 0.74, 1][n]!;
  const wide = [13, 21, 28, 33, 36][n]!;
  if (n < 4) b.oval(cx, road, wide, [3.4, 3.6, 3, 1.6][n]!, SPRAY.d).oval(cx, road - 0.5, wide - 3, [2.2, 2.2, 1.6, 0.8][n]!, SPRAY.m);
  JETS.forEach(([from, to, up, fat], i) => {
    const at = (t: number): readonly [number, number] => [cx + from + (to - from) * t, road - 1 - up * Math.sin(Math.min(1.35, t) * 1.9)];
    for (let t = tail; t <= head && n < 4; t += 0.02) {
      const [x, y] = at(t);
      const r = Math.max(0.6, fat * (1 - (t - tail) / (head - tail)) ** 0.7 * (1 - 0.6 * tail));
      b.oval(x, y, r, r, SPRAY.m).oval(x - r * 0.3, y - r * 0.3, r * 0.6, r * 0.6, SPRAY.l);
    }
    // One drop ahead of each jet, and one that has lost its way.
    if (n) {
      const [x, y] = at(head + 0.1);
      b.rect(Math.round(x), Math.round(y), i % 3 ? 1 : 2, 2, SPRAY.w);
      const [u, v] = at(head - 0.12);
      if (n > 1) b.rect(Math.round(u + 3), Math.round(v - 4), 1, i % 2 ? 2 : 1, SPRAY.l);
    }
  });
  return b;
};

/** A hit: a star, a larger one, and then only its rays, flying apart. Never a ring round a dark hole: that is an eye. */
const burst = (n: number, colours: readonly [number, number, number], rays: number): Bitmap => {
  const b = new Bitmap(52, 52);
  const c = 26;
  const out = [14, 24, 25][n]!;
  const at = (i: number, r: number): [number, number] => {
    const a = (i / (rays * 2)) * Math.PI * 2 - 1.4;
    return [c + Math.cos(a) * r, c + Math.sin(a) * r];
  };
  if (n > 1) {
    for (let i = 0; i < rays * 2; i += 2) {
      const far = i % 4 ? out * 0.84 : out;
      b.poly([at(i, far), at(i + 0.32, far - 5), at(i, far - 9), at(i - 0.32, far - 5)], i % 4 ? colours[2] : colours[1], MAT.glow);
    }
    return b.outline(INK);
  }
  const star = (k: number): [number, number][] => Array.from({ length: rays * 2 }, (_, i) => at(i, out * k * (i % 2 ? 0.52 : i % 4 ? 0.84 : 1)));
  b.poly(star(1), colours[2], MAT.glow).poly(star(0.78), colours[1], MAT.glow).poly(star(0.5), colours[0], MAT.glow);
  return b.outline(INK);
};

const STAR = ['...y...', '...y...', '.yyyyy.', 'yywyyyy', '.yyyyy.', '.yy.yy.', '.y...y.'];
const TWEET = [['..yyy..', '.yyyyy.', 'okykyyy', 'ooyyyywy', '.yyyywy.', '..yyyy..', '...o.o..'], ['.w.yyy..', '.wyyyyy.', '.okykyyy', '.ooyyyy.', '..yyyyy.', '..yyyy..', '...o.o..']] as const;

/** Round a dizzy head, three stars and two birds. Those behind the head are drawn first and are smaller. */
const dizzy: Drawing = (n) => {
  const b = new Bitmap(56, 26);
  const at = [0, 1, 2, 3, 4].map((i) => ({ i, a: ((i + n / 6) / 5) * Math.PI * 2 })).sort((p, q) => Math.sin(p.a) - Math.sin(q.a));
  for (const { i, a } of at) {
    const x = 28 + Math.cos(a) * 21;
    const y = 13 + Math.sin(a) * 6;
    const far = Math.sin(a) < -0.3;
    if (i % 2 === 0) {
      const s = far ? art(['..y..', '.yyy.', 'yywyy', '.yyy.', '.y.y.'], { y: 0xf0b02c, w: 0xffe88a }, true, MAT.glow) : art(STAR, { y: 0xffd23c, w: 0xfffbe0 }, true, MAT.glow);
      b.blit(s, Math.round(x - s.w / 2), Math.round(y - s.h / 2));
    } else {
      const s = art(TWEET[(n + i) & 1]!, { y: i === 1 ? 0x6fd3f0 : 0xff94c6, w: i === 1 ? 0x2f9fd0 : 0xe0559a, o: 0xff9a2c, k: INK });
      b.blit(s, Math.round(x - s.w / 2), Math.round(y - s.h / 2), Math.sin(a) < 0);
    }
  }
  return b;
};

const SHEETS = [
  ['.wwwwwwwwww.', 'wwnnnnnnwws.', 'wwwwwwwwwws.', 'wnnnwnnnwwss', '.wnnwnnnwwws', '.wwwwwwwwwws', '.wnnnwnnnnws', '..wnnwnnnwws', '..wwwwwwwwss', '...ssssssss.'],
  ['..wwww......', '.wwnnwwww...', 'wwwnnnnwwwww', 'swwwwwnnnnww', '.sswwwwwwwws', '...sssswwws.', '.......sss..'],
  ['.......www..', '....wwwnnww.', '..wwnnnnwwww', '.wnnnwwnnwws', 'wwwwnnnwwws.', 'swnnnwwwss..', '.swwwwss....', '..ssss......'],
  ['....www...', '...wnnw...', '..wwnnws..', '..wnnnws..', '..wwwwws..', '.wnnnwws..', '.wwnnws...', 'wwwwwws...', 'sswwss....', '..sss.....'],
];
const HEARTS = [
  ['.rr...rr.', 'rllr.rrrr', 'rlrrrrrrd', 'rrrrrrrrd', '.rrrrrrd.', '..rrrrd..', '...rrd...', '....d....'],
  ['..rr.rr..', '.rllrrrr.', '.rlrrrrd.', '.rrrrrrd.', '..rrrrd..', '...rrd...', '....d....'],
  ['.rr...rr.', 'rllr.rrrr', 'rlrrrrrrd', 'rrrrrrrrd', '.rrrrrrd.', '..rrrrd..', '...rrd...', '....d....'],
  ['.rrr...rrr.', 'rlllr.rrrrr', 'rllrrrrrrrd', 'rlrrrrrrrrd', 'rrrrrrrrrrd', '.rrrrrrrrd.', '..rrrrrrd..', '...rrrrd...', '....rrd....', '.....d.....'],
];

const cloud = (t: readonly [number, number, number], size: number): Drawing => (n) => {
  const s = Math.ceil(size * 4);
  const b = new Bitmap(s, s);
  const r = size * [0.55, 0.85, 1, 0.8][n]!;
  for (const [x, y, k] of [[0, 0, 0.8], [-0.8, 0.3, 0.55], [0.8, 0.2, 0.6], [0.1, -0.55, 0.5]] as const) {
    const px = s / 2 + x * r * (1 + n * 0.12);
    const py = s / 2 + y * r - n;
    const q = r * k * (n === 3 ? 0.6 : 1);
    b.oval(px, py, q, q * 0.9, t[0]).oval(px - q * 0.12, py - q * 0.16, q * 0.8, q * 0.7, t[1]).oval(px - q * 0.25, py - q * 0.32, q * 0.45, q * 0.36, t[2]);
  }
  return b.trimmed().bmp;
};

const CRUMBS = [['.hhl', 'hllm', 'lmmr', '.rr.'], ['hl.', 'lmr', '.r.'], ['.hhhl.', 'hhllmr', 'lmmrr.'], ['lm', 'mr']];
const SPARKS = [
  ['..w..', '..w..', 'wwwww', '..w..', '..w..'],
  ['....w....', '....w....', '....w....', '...www...', 'wwwwwwwww', '...www...', '....w....', '....w....', '....w....'],
  ['y.......y', '.........', '....w....', '....w....', '..wwwww..', '....w....', '....w....', '.........', 'y.......y'],
];
const DROPS = [['.w', '.l', 'lm', 'md'], ['w', 'l', 'm'], ['w', 'm']];
/** A narrow strip of paper that turns over, light on one side and darker on the other. Never a square: a square on the road is something to pick up. */
const STRIPS = [
  ['a', 'a', 'a', 'a', 'a', 'a'],
  ['..a', '..a', '.a.', '.a.', 'a..', 'a..'],
  ['....a', '...a.', '..a.', '.a..', 'a...'],
  ['bbb'],
  ['b....', '.b...', '..b..', '...b.', '....b'],
  ['b..', 'b..', '.b.', '.b.', '..b', '..b'],
];

const DRAWINGS: Readonly<Record<FxId, Drawing>> = {
  splash,
  crumb: (n) => art(CRUMBS[n]!, { h: 0xfff0c8, l: 0xf3bf6e, m: 0xdf9a48, r: 0xb96a2e }),
  sheet: (n) => art(SHEETS[n]!, { w: 0xfff6e6, s: 0xc9c2cc, n: 0x5d6488 }),
  dizzy,
  slap: (n) => burst(n, [0xfffbe8, 0xffa8b8, 0xf0508c], 9),
  thump: (n) => burst(n, [0xfffbe8, 0xffe27a, 0xff9a2c], 8),
  heart: (n) => art(HEARTS[n]!, { r: 0xff4f86, l: 0xffc0d8, d: 0xc22a68 }, true, MAT.glow),
  dust: cloud([0xa39ab4, 0xd2c6c8, 0xf4e8d8], 12),
  confetti: (n) => art(STRIPS[n]!, { a: 0xffffff, b: 0xb8b8c8 }, false, MAT.glow),
  puff: cloud([0x7d86aa, 0xa8b0cc, 0xd6dbea], 8),
  spark: (n) => art(SPARKS[n]!, { w: 0xfffdf0, y: 0xffd23c }, false, MAT.glow),
  // Without a dark edge: with one they are gems.
  drop: (n) => art(DROPS[n]!, { d: 0x8fcbe6, m: 0xb4e2f2, l: 0xd6f2fa, w: 0xffffff }, false),
  scale: (n) => art([['.ww.', 'wlls', '.ss.'], ['wl', 'ls']][n]!, { w: 0xfbffff, l: 0xa9c9e4, s: 0x6f92c2 }, false),
};

export const drawFx = (atlas: Atlas): void => {
  for (const what of Object.keys(DRAWINGS) as FxId[]) {
    for (let n = 0; n < FX[what][0]; n++) {
      const b = DRAWINGS[what](n);
      atlas.add(fxSprite(what, n), b, b.w >> 1, b.h >> 1);
    }
  }
};

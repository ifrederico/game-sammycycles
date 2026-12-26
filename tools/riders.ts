/**
 * Everybody in the ride-out from behind, for a close look and without a browser:
 *   node tools/riders.ts sammy|looks|speed|cast|heads|light|faces|poses|stroke|small|dark|size [scale] [names…]
 * stroke: one turn of the pedals and rolling, one rider per row. heads: every head in every mood, and turned. light: the same heads in the light of the four sections.
 * The pictures land in tools/out.
 */
import { Bitmap } from '../src/art/Bitmap.ts';
import { TINY, paintText } from '../src/art/Font.ts';
import { DEFAULT_LOOK, type SammyLook } from '../src/player/SammyArt.ts';
import { SammyBack } from '../src/player/SammyBack.ts';
import { AX, paintRider, poseOf, rigFor, type Cast } from '../src/art/rideout/riders/Cast.ts';
import { headX, headY } from '../src/art/rideout/riders/Heads.ts';
import type { Mood } from '../src/art/rideout/riders/Globe.ts';
import { Pen } from '../src/art/rideout/riders/Pen.ts';
import { HOUR } from '../src/art/rideout/street/Hours.ts';
import { BackHead } from '../src/player/SammyBackHead.ts';
import { CAST } from '../src/art/rideout/riders/index.ts';
import { POSES, type PoseId, type Rider } from '../src/rideout/Contract.ts';
import { lookFrom } from '../src/systems/Progression.ts';
import { writePng } from './png.ts';

const [what = 'sammy', size = '3', ...names] = process.argv.slice(2);
const scale = Number(size);
const ROAD = 0x5a5670;

const sammy = (o: Partial<Rider>): Rider => ({
  id: 'sammy', x: 0, y: 0, z: 0, v: 14, lean: 0, wheel: 0, pedal: 0.1, push: 1, poised: 0, act: 'ride', side: 1, at: 0, weapon: null, wear: 0, balance: 1, safe: 0, boosting: false, ...o,
});
const art = new SammyBack(new Bitmap(128, 128));
/** Lets his springs settle, then keeps the picture. `lead` is what he did just before. */
const shoot = (look: SammyLook, r: Partial<Rider>, time = 2, lead: Partial<Rider> = r): Bitmap => {
  art.draw(look, sammy({}), time - 2);
  for (let i = 60; i > 0; i--) art.draw(look, sammy(lead), time - i / 60);
  art.draw(look, sammy(r), time);
  const b = new Bitmap(128, 128);
  b.blit(art.bmp, 0, 0);
  return b;
};
/** Cells as large as the largest drawing on the board, so that nobody is ever cut off. Everybody stands on the same line. */
const board = (file: string, cols: number, _w: number, _h: number, list: readonly (readonly [string, Bitmap])[], back = ROAD): void => {
  let [l, r, t, d] = [0, 0, 0, 0];
  for (const [name, b] of list) {
    for (let y = 0; y < b.h; y++) {
      for (let x = 0; x < b.w; x++) {
        if (!b.mat(x, y)) continue;
        l = Math.max(l, (b.w >> 1) - x);
        r = Math.max(r, x + 1 - (b.w >> 1));
        t = Math.max(t, b.h - y);
        d = Math.max(d, y + 1 - b.h);
        if (x < 1 || y < 1 || x > b.w - 2 || y > b.h - 2) console.log(`${file}: ${name} touches the edge of its canvas at ${x},${y}`);
      }
    }
  }
  const [w, h] = [l + r + 6, t + d + 12];
  const sheet = new Bitmap(cols * w, Math.ceil(list.length / cols) * h);
  sheet.rect(0, 0, sheet.w, sheet.h, back);
  list.forEach(([name, b], n) => {
    const x = (n % cols) * w;
    const y = Math.floor(n / cols) * h;
    sheet.blit(b, x + 3 + l - (b.w >> 1), y + 10 + t - b.h);
    paintText(sheet, x + 2, y + 2, name.toUpperCase(), 0xf4e5c3, TINY);
  });
  writePng(`tools/out/${file}.png`, sheet.scaled(scale));
  console.log(`tools/out/${file}.png ${sheet.w * scale}x${sheet.h * scale}`);
};

if (what === 'sammy') {
  const d = DEFAULT_LOOK;
  board('back-sammy', 8, 124, 106, [
    ...[0, 0.25, 0.5, 0.75].map((pedal): [string, Bitmap] => [`ride ${pedal}`, shoot(d, { pedal })]),
    ['boost', shoot(d, { boosting: true, pedal: 0.1 })],
    ['boost', shoot(d, { boosting: true, pedal: 0.6 })],
    ['looks', shoot(d, {}, 18.8)],
    ['looks', shoot(d, {}, 28.1)],
    ...[-1, -0.6, -0.3, 0, 0.3, 0.6, 1].map((lean): [string, Bitmap] => [`lean ${lean}`, shoot(d, { lean })]),
    ['cheer', shoot(d, { act: 'cheer', at: 0.5 })],
    ...[0.2, 0.45, 0.7, 0.7, 0.7, 0.85, 0.95].map((wheel, n): [string, Bitmap] => [`wheel ${wheel}`, shoot(d, { wheel }, 2 + n * 0.23)]),
    ['eat', shoot(d, { act: 'eat', at: 0.5 })],
    ...[0.25, 0.5, 0.72].map((at): [string, Bitmap] => [`swing r ${at}`, shoot(d, { act: 'swing', side: 1, at })]),
    ...[0.25, 0.5, 0.72].map((at): [string, Bitmap] => [`swing l ${at}`, shoot(d, { act: 'swing', side: -1, at })]),
    ['hit l', shoot(d, { act: 'hit', side: -1, at: 0.3 })],
    ['hit r', shoot(d, { act: 'hit', side: 1, at: 0.3 })],
    ...[0.1, 0.25, 0.4, 0.55, 0.7, 0.95].map((at): [string, Bitmap] => [`back ${at}`, shoot(d, { act: 'fall', side: 1, at }, 2, { wheel: 1 })]),
    ['sit', shoot(d, { act: 'sit', side: 1, at: 0.8 }, 2, { act: 'fall' })],
    ['up', shoot(d, { act: 'up', side: 1, at: 0.4 }, 2, { act: 'fall' })],
    ...[0.1, 0.25, 0.4, 0.55, 0.7, 0.95].map((at): [string, Bitmap] => [`side ${at}`, shoot(d, { act: 'fall', side: -1, at, balance: 0 }, 2, { act: 'hit', side: -1 })]),
    ['sit', shoot(d, { act: 'sit', side: -1, at: 0.2 }, 2, { act: 'fall', balance: 0 })],
    ['sit', shoot(d, { act: 'sit', side: -1, at: 0.9 }, 2, { act: 'fall', balance: 0 })],
    ...[0.1, 0.25, 0.4, 0.55, 0.7, 0.95].map((at): [string, Bitmap] => [`over ${at}`, shoot(d, { act: 'fall', side: 1, at, balance: 0, v: 4 }, 2, {})]),
    ['sit', shoot(d, { act: 'sit', side: 1, at: 0.2 }, 2, { act: 'fall', balance: 0, v: 4 })],
    ['up', shoot(d, { act: 'up', side: 1, at: 0.75 }, 2, { act: 'fall', balance: 0, v: 4 })],
  ]);
}

if (what === 'looks') {
  const outfits = [
    {}, { jacket: 'rain', helmet: 'skate', bag: 'mail', hair: 'surf', bike: 'taxi', wheels: 'mag' },
    { jacket: 'mint', helmet: 'racer', bag: 'plum', hair: 'raven', bike: 'chrome', frame: 'track', wheels: 'disc' },
    { jacket: 'denim', helmet: 'cap', bag: 'brick', hair: 'raven', bike: 'brick', frame: 'cruiser' },
    { jacket: 'satin', helmet: 'skate', bag: 'canvas', hair: 'ocean', bike: 'pink', wheels: 'glow' },
    { jacket: 'cream', helmet: 'classic', bag: 'canvas', hair: 'copper', bike: 'mint', frame: 'mini' },
    { jacket: 'baker', helmet: 'crown', bag: 'linzer', hair: 'surf', bike: 'gold' },
  ].map((o) => lookFrom(o));
  board('back-looks', 7, 80, 108, [
    ...outfits.map((l): [string, Bitmap] => ['', shoot(l, {})]), ...outfits.map((l): [string, Bitmap] => ['', shoot(l, {}, 18.8)]),
    ...outfits.map((l): [string, Bitmap] => ['', shoot(l, { lean: 0.8 })]), ...outfits.map((l): [string, Bitmap] => ['', shoot(l, { wheel: 0.7 })]),
  ]);
}

if (what === 'speed') {
  for (const [name, r] of [['ride', {}], ['lean', { lean: 0.8 }], ['wheel', { wheel: 0.8 }], ['looks', {}], ['sit', { act: 'sit', at: 0.5 }]] as const) {
    const me = sammy(r as Partial<Rider>);
    for (let i = 0; i < 2000; i++) art.draw(DEFAULT_LOOK, me, i / 60);
    const t = performance.now();
    for (let i = 0; i < 4000; i++) {
      me.pedal = (i / 90) % 1;
      art.draw(DEFAULT_LOOK, me, name === 'looks' ? 18.8 + (i % 9) / 1000 : 2 + (i % 60) / 60);
    }
    console.log(name, ((performance.now() - t) / 4000).toFixed(3), 'ms');
  }
}

type Name = keyof typeof CAST;
const chosen = (names[0] === 'sammy' ? [] : names.length ? names : Object.keys(CAST)) as Name[];
const copy = (b: Bitmap): Bitmap => {
  const c = new Bitmap(b.w, b.h);
  c.data.set(b.data);
  return c;
};
const rival = (who: Name, pose: PoseId, n: number): Bitmap => copy(paintRider(CAST[who], pose, n));

// Everybody riding, in one row after the other: straight on, into a bend, on the back wheel, winding up.
if (what === 'cast') {
  const rows: readonly (readonly [PoseId, number])[] = [['ride', 0], ['leanL', 1], ['wheel', 1], ['hitR', 0], ['fall', 1], ['sit', 0]];
  board('back-cast', chosen.length + 1, 84, 112, rows.flatMap(([pose, n]) => [
    ['sammy', shoot(DEFAULT_LOOK, pose === 'ride' ? { pedal: 0 } : pose === 'leanL' ? { lean: -1 } : pose === 'wheel' ? { wheel: 0.75 } : pose === 'hitR' ? { act: 'hit', at: 0.3 } : pose === 'fall' ? { act: 'fall', at: 0.4 } : { act: 'sit', at: 0.3 })] as [string, Bitmap],
    ...chosen.map((who): [string, Bitmap] => [who, rival(who, pose, n)]),
  ]));
}

const HEAD_W = 60;
/** A head alone with a bit of shoulder under it, turned and in a mood of our choice. */
const headOf = (c: Cast, turn: number, mood: Mood): Bitmap => {
  const r = rigFor();
  const p = poseOf(c, 'ride', 0);
  p.turn = turn;
  p.mood = mood;
  p.front = Math.abs(turn) > 3;
  r.pen.begin();
  r.place(c.bike, c.build, p);
  c.body(r, p);
  c.head(r, p);
  r.pen.outline();
  return around(r.pen.bmp, headX(r), headY(r));
};
const around = (from: Bitmap, x: number, y: number): Bitmap => {
  const b = new Bitmap(HEAD_W, 62);
  for (let j = 0; j < 58; j++) for (let i = 0; i < HEAD_W - 2; i++) {
    const c = from.get(Math.floor(x) - HEAD_W / 2 + 1 + i, Math.floor(y) - 38 + j);
    if (c >= 0) b.px(i + 1, j + 2, c);
  }
  return b;
};
const backHead = new BackHead();
const sammyHead = (look: SammyLook, turn: number, mood: Mood): Bitmap => {
  const pen = new Pen(new Bitmap(96, 96));
  pen.begin();
  backHead.draw(pen, look, 48, 48, turn, mood, 0, 0);
  pen.outline();
  return around(pen.bmp, 48.5, 48.5);
};
const MOODS: readonly Mood[] = ['calm', 'cool', 'grin', 'joy', 'blink', 'angry', 'grit', 'oh', 'wince', 'dizzy', 'bliss'];
const LOOKS_AROUND: readonly number[] = [0, 0.7, -1.3, 1.9, -2.3];
/** The light of a section, as the renderer lays it over everything. */
const lit = (b: Bitmap, id: keyof typeof HOUR): Bitmap => {
  const { light, lift } = HOUR[id];
  const c = new Bitmap(b.w, b.h);
  for (let i = 0; i < b.data.length; i += 4) {
    for (let k = 0; k < 3; k++) c.data[i + k] = Math.min(255, b.data[i + k]! * light[k]! + 255 * lift[k]!);
    c.data[i + 3] = b.data[i + 3]!;
  }
  return c;
};

if (what === 'heads') {
  const side = (n: number): number => (n % 3 === 2 ? Math.PI : n % 2 ? -2.7 : 2.7);
  const rows = (make: (turn: number, mood: Mood) => Bitmap, who: string): [string, Bitmap][] => [
    ...MOODS.map((m, n): [string, Bitmap] => [n ? m : who, make(side(n), m)]), ...LOOKS_AROUND.map((t): [string, Bitmap] => ['', make(t, 'calm')])];
  const helmets = names.length && names[0] !== 'sammy' ? [] : (['classic', 'skate', 'racer', 'cap', 'crown'] as const);
  board('back-heads', scale > 4 ? 8 : MOODS.length + LOOKS_AROUND.length, 0, 0, [
    ...helmets.flatMap((h) => rows((t, m) => sammyHead({ ...DEFAULT_LOOK, helmetStyle: h }, t, m), h)),
    ...chosen.flatMap((who) => rows((t, m) => headOf(CAST[who], t, m), who))]);
}

if (what === 'light') {
  for (const id of ['harlem', 'park', 'square', 'sunset'] as const) {
    const moods: readonly (readonly [Mood, number])[] = [['calm', 2.7], ['oh', -2.7], ['joy', Math.PI], ['angry', 2.7]];
    const all: [string, Bitmap][] = moods.flatMap(([m, t]) => [['', sammyHead(DEFAULT_LOOK, t, m)] as [string, Bitmap], ...chosen.map((who): [string, Bitmap] => ['', headOf(CAST[who], t, m)])]);
    board(`back-light-${id}`, chosen.length + 1, 0, 0, all.map(([n, b]) => [n, lit(b, id)]), { harlem: 0x7a6a66, park: 0x77695f, square: 0x3d3560, sunset: 0x6a4a62 }[id]);
  }
}

// The faces in the poses they are really seen in, close up.
if (what === 'faces') {
  const list: readonly (readonly [PoseId, number])[] = [['wheel', 1], ['wheel', 2], ['swingL', 0], ['swingR', 1], ['hitL', 0], ['hitR', 1], ['fall', 0], ['fall', 1], ['fall', 2], ['fall', 3], ['sit', 0], ['sit', 1], ['cheer', 1], ['eat', 0]];
  board('back-faces', list.length, 0, 0, chosen.flatMap((who) => list.map(([pose, n]): [string, Bitmap] => {
    const b = paintRider(CAST[who], pose, n);
    const r = rigFor();
    return [`${pose} ${n}`, around(b, headX(r), headY(r))];
  })));
}

// One turn of the pedals and the two drawings that roll.
if (what === 'stroke') {
  board('back-stroke', 10, 0, 0, chosen.flatMap((who) => (['ride', 'coast'] as const).flatMap((pose) => Array.from({ length: POSES[pose] }, (_, n): [string, Bitmap] => {
    const b = paintRider(CAST[who], pose, n);
    const copy = new Bitmap(b.w, b.h);
    copy.data.set(b.data);
    return [`${who} ${pose} ${n}`, copy];
  }))));
}

// Everything one of them can do.
if (what === 'poses') {
  for (const who of chosen) {
    board(`back-${who}`, 8, 118, 124, (Object.keys(POSES) as PoseId[]).flatMap((pose) => Array.from({ length: POSES[pose] }, (_, n): [string, Bitmap] => [`${pose} ${n}`, rival(who, pose, n)])));
  }
}

// How they are seen most of the time: at full, half, quarter and eighth size, and as cut-outs.
if (what === 'small' || what === 'dark') {
  const all = chosen.map((who) => rival(who, 'ride', 0)).concat(chosen.map((who) => rival(who, 'wheel', 1)));
  const sheet = new Bitmap(chosen.length * 78, 270);
  sheet.rect(0, 0, sheet.w, sheet.h, what === 'dark' ? 0xf4e5c3 : ROAD);
  all.forEach((b, i) => {
    const x = (i % chosen.length) * 78 + 39;
    const row = Math.floor(i / chosen.length);
    if (what === 'dark') {
      for (let y = 0; y < b.h; y++) for (let u = 0; u < b.w; u++) if (b.mat(u, y)) sheet.px(x + u - AX, row * 130 + y - 8, 0x141a30);
      return;
    }
    let foot = row * 134 + 120;
    let left = x - 30;
    for (const k of [2, 4, 8]) {
      for (let y = 0; y < b.h; y += k) {
        for (let u = 0; u < b.w; u += k) {
          let [R, G, B, n] = [0, 0, 0, 0];
          for (let j = 0; j < k; j++) for (let q = 0; q < k; q++) {
            const c = b.get(u + q, y + j);
            if (c >= 0) [R, G, B, n] = [R + (c >> 16), G + ((c >> 8) & 255), B + (c & 255), n + 1];
          }
          if (n * 2 >= k * k) sheet.px(left + (u - AX) / k + 10, foot + (y - 132) / k, (Math.round(R / n) << 16) | (Math.round(G / n) << 8) | Math.round(B / n));
        }
      }
      left += k === 2 ? 30 : 16;
    }
    foot += 0;
  });
  writePng(`tools/out/back-${what}.png`, sheet.scaled(scale));
}

if (what === 'size') {
  let sum = 0;
  for (const who of chosen) {
    let own = 0;
    for (const pose of Object.keys(POSES) as PoseId[]) {
      if (chosen.length === 1) console.log(pose, Array.from({ length: POSES[pose] }, (_, n) => { const { bmp } = paintRider(CAST[who], pose, n).trimmed(); return `${bmp.w}x${bmp.h}`; }).join(' '));
      for (let n = 0; n < POSES[pose]; n++) {
      const { bmp } = paintRider(CAST[who], pose, n).trimmed();
      own += (bmp.w + 1) * (bmp.h + 4);
      }
    }
    console.log(who, own);
    sum += own;
  }
  console.log('together', sum);
}

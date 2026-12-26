/**
 * Draws the cast for a close look, without a browser: `node tools/preview-art.ts [sammy|looks|cast]`.
 * The pictures land in tools/out. Sammy is posed by the same animator that runs in the game.
 */
import type { Sprite } from '../src/art/Atlas.ts';
import { Bitmap } from '../src/art/Bitmap.ts';
import { ANIMS } from '../src/art/Figure.ts';
import { TINY, paintText, textWidth } from '../src/art/Font.ts';
import { buildArt } from '../src/art/index.ts';
import { SammyAnimator } from '../src/player/Animation.ts';
import { DEFAULT_LOOK, SammyArt, type SammyLook } from '../src/player/SammyArt.ts';
import { lookFrom } from '../src/systems/Progression.ts';
import { writePng } from './png.ts';

const want = process.argv.slice(2);
const wanted = (what: string): boolean => !want.length || want.includes(what);
const WALL = 0xe7b996;
const ROAD = 0x4a4660;
const LINE = 0xe9d9bb;
const INK = 0x2a2f4a;

const label = (b: Bitmap, text: string, middle: number, y: number): void => {
  paintText(b, Math.round(middle - textWidth(TINY, text) / 2), y, text, INK);
};

// ------------------------------------------------------------------------------------------------ Sammy

type Bike = Parameters<SammyAnimator['update']>[0];
type Rider = Parameters<SammyAnimator['update']>[1];

const bike = (o: object): Bike => ({
  mode: 'ground', airborneAnnounced: false, angVel: 0, airTurn: 0, pedalling: false, slopeAngle: 0, diving: false, boosting: false,
  tip: 0, teeter: 0, oneWheel: 0, stumbleTime: 0, speed: 12, vx: 12, vy: 0, wobbleTime: 0, dizzy: false, airTime: 0, ...o,
}) as unknown as Bike;
const body = (o: object): Rider => ({
  angle: 0, wheelSpin: 1, crank: 0.4, rearCompression: 0.05, frontCompression: 0.05, legs: 0, cx: 0, cy: 1.15, ...o,
}) as unknown as Rider;
const fly = (o: object): object => ({ mode: 'air', airborneAnnounced: true, airTime: 0.4, speed: 18, vx: 17, vy: 3, ...o });
const HANG = { rearCompression: 0, frontCompression: 0 };

interface Pose { name: string; bike?: object; body?: { angle?: number } & Record<string, number>; seconds?: number; cheer?: boolean; air?: boolean }

const POSES: readonly Pose[] = [
  { name: 'standing', bike: { speed: 0, vx: 0 } },
  { name: 'pedalling', bike: { pedalling: true }, body: { crank: 0.2 } },
  { name: 'pedalling', bike: { pedalling: true }, body: { crank: 1.77, wheelSpin: 1.6 } },
  { name: 'pedalling', bike: { pedalling: true }, body: { crank: 3.34, wheelSpin: 2.1 } },
  { name: 'pedalling', bike: { pedalling: true }, body: { crank: 4.9, wheelSpin: 2.6 } },
  { name: 'climbing', bike: { pedalling: true, slopeAngle: 0.42, speed: 8, vx: 7, vy: 3 }, body: { angle: 0.42, crank: 0.9 } },
  { name: 'diving', bike: { diving: true, slopeAngle: -0.45, speed: 16, vx: 14, vy: -7 }, body: { angle: -0.45 } },
  { name: 'boosting', bike: { boosting: true, speed: 34, vx: 34 }, body: { crank: 2 } },
  { name: 'taking off', bike: fly({ vy: 8 }), body: { angle: 0.45, ...HANG }, air: true },
  { name: 'floating', bike: fly({ vy: 0, airTime: 0.8 }), body: { angle: 0.05, ...HANG }, air: true },
  { name: 'nose down', bike: fly({ diving: true, vy: -9 }), body: { angle: -0.5, ...HANG }, air: true },
  { name: 'landing', bike: { diving: true, speed: 20, vx: 18, vy: -6, slopeAngle: -0.35 }, body: { angle: -0.35, rearCompression: 0.25, frontCompression: 0.25, legs: 0.4 } },
  { name: 'cheering', cheer: true },
  { name: 'back wheel', bike: { tip: 0.73, oneWheel: 5 }, body: { angle: 0.73 } },
  { name: 'no hands', bike: { tip: 0.73, oneWheel: 30 }, body: { angle: 0.73 } },
  { name: 'too far back', bike: { tip: 1.15, teeter: 0.7 }, body: { angle: 1.15 } },
  { name: 'front wheel', bike: { tip: -0.54, oneWheel: 5 }, body: { angle: -0.54 } },
  { name: 'feet up', bike: { tip: -0.54, oneWheel: 30 }, body: { angle: -0.54 } },
  { name: 'too far over', bike: { tip: -0.95, teeter: 0.7 }, body: { angle: -0.95 } },
  { name: 'wobbling', bike: { wobbleTime: 0.8 }, body: { angle: 0.1 } },
  { name: 'seeing stars', bike: { dizzy: true } },
  { name: 'flip 60', bike: fly({ angVel: 7, airTurn: 1 }), body: { angle: 1.05 }, air: true },
  { name: 'flip 120', bike: fly({ angVel: 7, airTurn: 2 }), body: { angle: 2.1 }, air: true },
  { name: 'flip 180', bike: fly({ angVel: 7, airTurn: 3 }), body: { angle: 3.14 }, air: true },
  { name: 'flip 240', bike: fly({ angVel: 7, airTurn: 4 }), body: { angle: 4.19 }, air: true },
  { name: 'spill', bike: { mode: 'crash', speed: 14 }, body: { angle: -0.1 }, seconds: 0.15 },
  { name: 'spill', bike: { mode: 'crash', speed: 14 }, seconds: 0.4 },
  { name: 'ouch', bike: { mode: 'crash', speed: 0, vx: 0 }, seconds: 1.6 },
];

const art = new SammyArt();
const CELL = { w: 72, h: 80 };

/** One Sammy in a cell of the sheet, on a road that leans the way the bicycle does. */
const pose = (sheet: Bitmap, n: number, cols: number, p: Pose, look: SammyLook = DEFAULT_LOOK): void => {
  const animator = new SammyAnimator();
  animator.reset();
  if (p.cheer) animator.celebrate(9);
  const b = bike(p.bike ?? {});
  const r = body(p.body ?? {});
  const before = p.seconds ? bike({ ...p.bike, mode: 'ground' }) : b;
  for (let i = 0; i < 90; i++) animator.update(before, r, 1 / 60, 0);
  for (let t = 0; t < (p.seconds ?? 0); t += 1 / 60) animator.update(b, r, 1 / 60, 0);
  animator.pose.blink = false;
  art.look = look;
  art.draw(animator.pose);
  const x0 = (n % cols) * CELL.w;
  const y0 = Math.floor(n / cols) * CELL.h;
  // On one wheel the road stays level, and he is further above it.
  const { tip } = b;
  const lean = (p.body?.angle ?? 0) - tip;
  const high = 8.8 + 5 * Math.cos(tip) + 14.5 * Math.abs(Math.sin(tip));
  for (let y = 0; y < CELL.h; y++) {
    for (let x = 0; x < CELL.w; x++) {
      const u = x - CELL.w / 2 + art.cx;
      const v = y - (tip ? 47 : 44) + art.cy;
      const under = (v + 0.5 - art.cy) * Math.cos(lean) + (u + 0.5 - art.cx) * Math.sin(lean) - high;
      const seen = u >= 0 && v >= 0 && u < art.bmp.w && v < art.bmp.h ? art.bmp.get(u, v) : -1;
      sheet.px(x0 + x, y0 + y, seen >= 0 ? seen : p.air || under < 0 || y > 69 ? WALL : under < 1.2 ? LINE : ROAD);
    }
  }
  label(sheet, p.name.toUpperCase(), x0 + CELL.w / 2, y0 + 73);
};

if (wanted('sammy')) {
  const cols = 8;
  const sheet = new Bitmap(cols * CELL.w, Math.ceil(POSES.length / cols) * CELL.h);
  sheet.rect(0, 0, sheet.w, sheet.h, WALL);
  POSES.forEach((p, n) => pose(sheet, n, cols, p));
  writePng('tools/out/sammy.png', sheet.scaled(3));
}

if (wanted('looks')) {
  const outfits = [
    { name: 'day one' },
    { name: 'raincoat', jacket: 'rain', helmet: 'skate', bag: 'mail', hair: 'surf', bike: 'taxi', wheels: 'mag' },
    { name: 'racer', jacket: 'mint', helmet: 'racer', bag: 'plum', hair: 'raven', bike: 'chrome', frame: 'track', wheels: 'disc' },
    { name: 'courier', jacket: 'denim', helmet: 'cap', bag: 'brick', hair: 'raven', bike: 'brick', frame: 'cruiser' },
    { name: 'neon', jacket: 'satin', helmet: 'skate', bag: 'canvas', hair: 'ocean', bike: 'pink', wheels: 'glow' },
    { name: 'folder', jacket: 'cream', helmet: 'classic', bag: 'canvas', hair: 'copper', bike: 'mint', frame: 'mini' },
    { name: 'royal', jacket: 'cream', helmet: 'crown', bag: 'plum', hair: 'surf', bike: 'gold' },
  ];
  const sheet = new Bitmap(outfits.length * CELL.w, CELL.h);
  outfits.forEach(({ name, ...ids }, n) => pose(sheet, n, outfits.length, { name, bike: { pedalling: true }, body: { crank: 1.77 } }, lookFrom(ids)));
  writePng('tools/out/looks.png', sheet.scaled(3));
}

// ------------------------------------------------------------------------------------- everybody else

/** Family, frame, name, and how many pixels up in the air. */
const CAST: readonly (readonly (readonly [string, number, string, number?])[])[] = [
  [['ped-0-walk', 1, 'late'], ['ped-1-walk', 0, 'grandpa'], ['ped-2-walk', 1, 'balloon'], ['ped-3-walk', 1, 'market'], ['ped-4-walk', 1, 'builder'],
    ['ped-5-walk', 1, 'dog walker'], ['ped-6-walk', 1, 'tourist'], ['ped-7-walk', 1, 'skater'], ['ped-8-walk', 1, 'pizza'], ['ped-9-walk', 1, 'diva']],
  // The same ten walks, other people.
  [['ped-0b-walk', 3, ''], ['ped-1b-walk', 2, ''], ['ped-2b-walk', 3, ''], ['ped-3b-walk', 3, ''], ['ped-4b-walk', 5, ''],
    ['ped-5b-walk', 3, ''], ['ped-6b-walk', 5, ''], ['ped-7b-walk', 2, ''], ['ped-8b-walk', 5, ''], ['ped-9b-walk', 4, '']],
  [['ped-0c-walk', 5, ''], ['ped-1c-walk', 5, ''], ['ped-2c-cheer', 2, ''], ['ped-3c-walk', 5, ''], ['ped-4c-walk', 3, ''],
    ['ped-5c-walk', 5, ''], ['ped-6c-walk', 3, ''], ['ped-7c-cheer', 1, ''], ['ped-8c-walk', 3, ''], ['ped-9c-walk', 1, '']],
  [['jogger-0-run', 1, 'runner'], ['jogger-1-run', 1, 'veteran'], ['jogger-2-run', 1, 'music'], ['rider-0-ride', 0, 'flowers'], ['rider-1-ride', 2, 'office'], ['rider-2-ride', 0, 'bakery']],
  [['photographer', 1, 'photos'], ['chess', 4, 'chess'], ['couple', 2, 'picnic'], ['yoga', 0, 'yoga'], ['dog-walk', 1, 'mutt'], ['corgi-walk', 1, 'corgi'], ['poodle-walk', 1, 'poodle']],
  [['cat-sit', 0, 'tuxedo'], ['cat-orange', 0, 'ginger'], ['squirrel-idle', 1, 'squirrel'], ['pigeon-walk', 0, 'pigeon'], ['pigeon-fly', 1, 'take-off', 12], ['gull-fly', 1, 'gull', 14]],
];

if (wanted('cast')) {
  const { atlas } = buildArt();
  const w = 400;
  const rows = CAST.map((row) => row.map(([family, n, name, up = 0]) => {
    const key = `${family}-${n % (ANIMS[family]?.frames ?? 1)}`;
    if (!atlas.has(key)) throw new Error(`Nobody called ${key}`);
    return { s: atlas.get(key), name: name.toUpperCase(), up, wide: atlas.get(key).w + (family.startsWith('ped-5') ? 14 : 0) };
  }));
  const tall = rows.map((row) => Math.max(...row.map((c) => c.s.ay)) + (row[0]!.name ? 24 : 16));
  const sheet = new Bitmap(w, tall.reduce((a, b) => a + b, 0));
  sheet.rect(0, 0, sheet.w, sheet.h, WALL);
  let y = 0;
  rows.forEach((row, k) => {
    const ground = y + tall[k]! - (row[0]!.name ? 14 : 6);
    sheet.rect(0, ground - 1, w, 4, 0x8b8098).rect(0, ground - 1, w, 1, 0xb3a3b0);
    const room = (w - 8 - row.reduce((a, c) => a + c.wide, 0)) / row.length;
    let x = 4 + room / 2;
    const put = (s: Sprite, left: number, foot: number): void => {
      for (let j = 0; j < s.h; j++) {
        for (let i = 0; i < s.w; i++) {
          const c = atlas.bmp.get(s.u + i, s.v + j);
          if (c >= 0) sheet.px(left + i, foot - s.ay + j, c);
        }
      }
    };
    for (const { s, name, up, wide } of row) {
      const at = Math.round(x);
      // The lead needs a dog.
      if (wide > s.w) {
        const dog = atlas.get(`${['poodle', 'corgi', 'dog'][k % 3]!}-walk-${k}`);
        put(dog, at + s.ax + 24 - dog.ax, ground);
      }
      put(s, at, ground - up);
      label(sheet, name, at + wide / 2, ground + 5);
      x += wide + room;
    }
    y += tall[k]!;
  });
  writePng('tools/out/cast.png', sheet.scaled(4));
}

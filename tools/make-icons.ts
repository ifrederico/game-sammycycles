/** Draws the app icons with the game's own artwork: `npm run icons` writes public/icons. */
import { BAYER4, Bitmap, mix } from '../src/art/Bitmap.ts';
import { C } from '../src/art/Palette.ts';
import { HAIR_LOCKS, HAIR_POINTS, SammyArt, createSammyPose, type SammyPose } from '../src/player/SammyArt.ts';
import { writePng } from './png.ts';

/** Hair in a steady wind: every joint so far back and so far down from the one before. */
const blow = (p: SammyPose, back: number, down: number): void => {
  for (let j = 0; j < HAIR_LOCKS * HAIR_POINTS; j++) {
    p.hair[j * 2] = -back * ((j % HAIR_POINTS) + 1);
    p.hair[j * 2 + 1] = down * ((j % HAIR_POINTS) + 1);
  }
};

/** Sammy, launched off a hill at sunrise. */
const scene = (n: number, round: number): Bitmap => {
  const b = new Bitmap(n, n);
  const at = (y: number): number => (y / 64) * n;
  const bands = [0x5f7fb0, 0x8f93bb, 0xc79bb0, 0xf0a184, 0xf7b98a, 0xffd9a0, 0xffe9bf];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const f = Math.min(1, y / (n * 0.74)) * (bands.length - 1);
      const k = Math.floor(f);
      const up = f - k > (BAYER4[(y & 3) * 4 + (x & 3)]! + 0.5) / 16 ? 1 : 0;
      b.px(x, y, bands[Math.min(bands.length - 1, k + up)]!);
    }
  }
  const sunX = Math.round(n * 0.62);
  const sunY = Math.round(n * 0.47);
  b.oval(sunX, sunY, n * 0.29, n * 0.29, 0xffe3a6).oval(sunX, sunY, n * 0.25, n * 0.25, 0xfff6dc);

  // Midtown, far away.
  const foot = Math.round(at(56));
  const far = 0xc98a86;
  const towers = [[0, 14, 6], [6, 20, 5], [11, 12, 4], [15, 24, 5], [20, 16, 6], [26, 11, 5], [36, 13, 5], [41, 19, 5], [46, 15, 4], [50, 26, 5], [55, 18, 5], [60, 22, 5]] as const;
  for (const [x, h, w] of towers) b.rect(Math.round(at(x)), foot - Math.round(at(h)), Math.ceil(at(w)), Math.round(at(h)) + 8, mix(far, 0xe9a58c, (x % 3) * 0.24));
  const e = Math.round(at(17));
  b.rect(e - 1, foot - Math.round(at(29)), 3, 8, far).vline(e, foot - Math.round(at(35)), 8, far);

  // The hill he came from and the street that waits for him.
  const road = (x: number): number => Math.round(at(58.4) + Math.cos((x / n) * 6.1 + 0.55) * at(5.2));
  for (let x = 0; x < n; x++) {
    const y = road(x);
    b.vline(x, y - 1, 1, C.cream);
    b.vline(x, y, 6, 0x3c4766);
    b.vline(x, y + 6, 1, 0xe8dcc6);
    b.vline(x, y + 7, 2, 0x7a3f3c);
    b.vline(x, y + 9, n - y, C.navy);
    if (x % 9 < 5) b.px(x, y + 3, C.taxi);
  }

  const art = new SammyArt();
  const p = createSammyPose();
  // The moment right after the lip, when he is as long as he gets: the clearest outline he has.
  Object.assign(p, { hipX: -5.6, hipY: 28.6, lean: 0.55, stretch: 0.6, long: 1, angle: 0.22, mood: 1, crank: 1.7 });
  blow(p, 2.3, 0.9);
  art.draw(p);
  const { bmp } = art.bmp.trimmed();
  b.blit(bmp, Math.round((n - bmp.w) / 2) - 1, Math.max(3, Math.round(at(29) - bmp.h / 2)));

  if (round) {
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const dx = Math.max(round - x - 0.5, x + 0.5 - (n - round), 0);
        const dy = Math.max(round - y - 0.5, y + 0.5 - (n - round), 0);
        if (dx * dx + dy * dy > round * round) b.clearPx(x, y);
      }
    }
  }
  return b;
};

/** For browser tabs: the head as it is in the game, sixteen pixels wide. */
const portrait = (): Bitmap => {
  const art = new SammyArt();
  const p = createSammyPose();
  Object.assign(p, { mood: 1, lean: 0.5 });
  blow(p, 0.5, 1.6);
  art.draw(p);
  const { bmp } = art.bmp.trimmed();
  // The helmet is the topmost thing: find its middle from the first few rows.
  let left = bmp.w;
  let right = 0;
  for (let y = 0; y < 8; y++) for (let x = 0; x < bmp.w; x++) if (bmp.get(x, y) >= 0) { left = Math.min(left, x); right = Math.max(right, x); }
  const b = new Bitmap(16, 16);
  b.blit(bmp, Math.round(7.5 - (left + right) / 2), 0);
  return b;
};

const crop = (src: Bitmap, by: number): Bitmap => {
  const out = new Bitmap(src.w - by * 2, src.h - by * 2);
  out.blit(src, -by, -by);
  return out;
};

const rounded = scene(64, 11);
writePng('public/icons/icon-512.png', rounded.scaled(8));
writePng('public/icons/icon-192.png', rounded.scaled(3));
writePng('public/icons/icon-180.png', crop(scene(64, 0), 2).scaled(3));
// Launchers may cut a circle out of this one, so it has more air around Sammy.
writePng('public/icons/icon-maskable-640.png', scene(80, 0).scaled(8));
writePng('public/icons/icon-32.png', portrait().scaled(2));
console.log('public/icons: 32, 180, 192, 512 and a maskable 640');

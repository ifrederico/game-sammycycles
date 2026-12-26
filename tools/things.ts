/**
 * Lays out what the ride-out has on its street, at full, half, quarter and eighth size, on asphalt.
 *
 *   node tools/things.ts tools/out/things.png ro-car-taxi,ro-w-bread [--zoom=3] [--width=460] [--sizes=1,2,4,8] [--back=3a4260]
 */
import { Atlas } from '../src/art/Atlas.ts';
import { Bitmap } from '../src/art/Bitmap.ts';
import { THING_PARTS } from '../src/art/rideout/things/index.ts';
import { writePng } from './png.ts';

const [out, what] = process.argv.slice(2);
if (!out || !what) throw new Error('usage: node tools/things.ts <out.png> <beginnings of names> [options]');
const opt = Object.fromEntries(process.argv.slice(4).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? '1']));
const width = Number(opt.width ?? 460);
const sizes = String(opt.sizes ?? '1,2,4,8').split(',').map(Number);

const atlas = new Atlas(4096, 2048);
const took = THING_PARTS.map((part) => {
  const from = performance.now();
  part(atlas);
  return Math.round(performance.now() - from);
});
atlas.pack();
let area = 0;
for (const n of atlas.names()) area += (atlas.get(n).w + 1) * (atlas.get(n).h + 4);

/** The colour most of the pixels have in common wins, as small versions are made for the game. */
const smaller = (name: string, k: number): Bitmap => {
  const s = atlas.get(name);
  const b = new Bitmap(Math.ceil(s.w / k), Math.ceil(s.h / k));
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      let r = 0, g = 0, l = 0, n = 0;
      for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) {
        const c = x * k + i < s.w && y * k + j < s.h ? atlas.bmp.get(s.u + x * k + i, s.v + y * k + j) : -1;
        if (c < 0) continue;
        n++; r += c >> 16; g += (c >> 8) & 255; l += c & 255;
      }
      if (n * 2 >= k * k) b.px(x, y, (Math.round(r / n) << 16) | (Math.round(g / n) << 8) | Math.round(l / n));
    }
  }
  return b;
};

const names = atlas.names().filter((n) => what.split(',').some((o) => n.startsWith(o))).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
const spots: [Bitmap, number, number][] = [];
let y = 4;
for (const k of sizes) {
  let x = 4;
  let row = 0;
  for (const n of names) {
    const b = smaller(n, k);
    if (x + b.w + 4 > width) { x = 4; y += row + 6; row = 0; }
    spots.push([b, x, y]);
    x += b.w + 6;
    row = Math.max(row, b.h);
  }
  y += row + 8;
}
const sheet = new Bitmap(width, y);
sheet.rect(0, 0, sheet.w, sheet.h, parseInt(opt.back ?? '3f4866', 16));
for (const [b, x, sy] of spots) sheet.blit(b, x, sy);
writePng(out, sheet.scaled(Number(opt.zoom ?? 3)));
console.log(`${names.length} of ${atlas.names().length} drawings, ${(area / 1e6).toFixed(3)} million pixels in all, painted in ${took.join(' + ')} ms -> ${out}`);

/**
 * Lays out sprites on a labelled contact sheet so artwork can be judged by eye.
 *
 *   node tools/sheet.ts src/art/StreetArt.ts drawStreet tools/out/street.png [--only=taxi,bus] [--scale=3]
 *        [--back=f0b590] [--night] [--width=520]
 */
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Atlas } from '../src/art/Atlas.ts';
import { Bitmap, MAT, mix } from '../src/art/Bitmap.ts';
import { TINY, paintText } from '../src/art/Font.ts';
import { hash2, noise01 } from '../src/utils/Random.ts';
import { writePng } from './png.ts';

const [file, fn, out] = process.argv.slice(2);
if (!file || !fn || !out) throw new Error('usage: node tools/sheet.ts <module> <draw function> <out.png> [options]');
const opt = Object.fromEntries(process.argv.slice(5).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? '1']));
const scale = Number(opt.scale ?? 3);
const width = Number(opt.width ?? 520);
const back = parseInt(opt.back ?? (opt.night ? '1b2547' : 'e9b796'), 16);
const only = opt.only ? String(opt.only).split(',') : null;

const mod = await import(pathToFileURL(resolve(file)).href);
const atlas = new Atlas(2048);
mod[fn](atlas);
atlas.pack();

const names = atlas.names().filter((n) => !only || only.some((o) => n.startsWith(o))).sort();
let x = 4;
let y = 4;
let row = 0;
const spots: [string, number, number][] = [];
for (const n of names) {
  const s = atlas.get(n);
  const w = Math.max(s.w, n.length * 4);
  if (x + w + 4 > width) {
    x = 4;
    y += row + 12;
    row = 0;
  }
  spots.push([n, x, y]);
  x += w + 6;
  row = Math.max(row, s.h);
}
const sheet = new Bitmap(width, y + row + 12);
sheet.rect(0, 0, sheet.w, sheet.h, back);
for (const [n, sx, sy] of spots) {
  const s = atlas.get(n);
  for (let j = 0; j < s.h; j++) {
    for (let i = 0; i < s.w; i++) {
      let c = atlas.bmp.get(s.u + i, s.v + j);
      const a = atlas.bmp.mat(s.u + i, s.v + j);
      if (c < 0) continue;
      if (opt.night) {
        if (a >= 64 && a < 128) c = noise01(hash2(a, 7)) < 0.55 ? 0xffd98a : mix(c, 0x141a35, 0.55);
        else if (a === MAT.solid) c = mix(c, 0x1b2550, 0.58);
      }
      sheet.px(sx + i, sy + j, c);
    }
  }
  paintText(sheet, sx, sy + s.h + 2, n.toUpperCase(), opt.night ? 0xf4e5c3 : 0x172038, TINY);
}
writePng(out, sheet.scaled(scale));
console.log(`${names.length} sprites, sheet ${sheet.w * scale}×${sheet.h * scale}, atlas ${(atlas.filled * 100).toFixed(0)}% full -> ${out}`);

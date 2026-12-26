/**
 * Looks down the street of the ride-out without a browser: the fronts at a slant, the posts, the sky, in the light of the hour.
 *
 *   node tools/street-view.ts tools/out/harlem.png harlem 40,120 [--w=264] [--h=473] [--scale=2]
 *   node tools/street-view.ts tools/out/fronts.png fronts harlem [--scale=2]     every front of a section, flat
 */
import { CITY, drawStreetArt } from '../src/art/rideout/street/index.ts';
import { Atlas } from '../src/art/Atlas.ts';
import { Bitmap, MAT, mix } from '../src/art/Bitmap.ts';
import { PAVEMENT, WALL_PX, type SectionId } from '../src/rideout/Contract.ts';
import { hash2, noise01 } from '../src/utils/Random.ts';
import { writePng } from './png.ts';

const [out, what, arg] = process.argv.slice(2);
if (!out || !what || !arg) throw new Error('usage: see the top of the file');
const opt = Object.fromEntries(process.argv.slice(5).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? '1']));
const scale = Number(opt.scale ?? 2);

const atlas = new Atlas(4096, 4096);
const before = performance.now();
drawStreetArt(atlas);
const took = performance.now() - before;
atlas.pack();
let area = 0;
for (const n of atlas.names()) area += atlas.get(n).w * atlas.get(n).h;
console.log(`${atlas.names().length} drawings, ${(area / 1e6).toFixed(2)} million pixels, ${took.toFixed(0)} ms`);

type Rgb = [number, number, number];
const split = (c: number): Rgb => [c >> 16, (c >> 8) & 255, c & 255];

/** What the shader makes of a pixel at this hour. */
const lit = (id: SectionId, c: number, a: number, seed: number): Rgb => {
  const { light, lift, windows, neon } = CITY[id].hour;
  const s = split(c);
  const day = s.map((v, i) => v * light[i]! + lift[i]! * 255) as Rgb;
  if (a >= 64 && a < 128) {
    if (noise01(hash2(a, seed)) < windows) return [255 * 0.95, 217 * 0.95, 150 * 0.95].map((v) => v * (0.62 + (0.55 * (s[0] + s[1] + s[2])) / 765)) as Rgb;
    return day;
  }
  if (a >= 128 && a < 160) return day.map((v, i) => v + (s[i]! * 1.3 - v) * neon) as Rgb;
  return a === MAT.glow ? s : day;
};

if (what === 'fronts') {
  const look = CITY[arg as SectionId];
  const names = [...new Set([...look.left, ...look.right].map((f) => f.name))];
  if (opt.posts) names.push(...new Set([...look.posts.flatMap((p) => p.names), ...look.far.map((f) => f.name)]));
  const wide = Number(opt.width ?? 1000);
  const rows: { y: number; h: number; items: [string, number][] }[] = [];
  let row = { y: 0, h: 0, items: [] as [string, number][] };
  let x = 0;
  for (const n of names) {
    const s = atlas.get(n);
    if (x + s.w > wide && row.items.length) {
      rows.push(row);
      row = { y: row.y + row.h + 6, h: 0, items: [] };
      x = 0;
    }
    row.items.push([n, x]);
    row.h = Math.max(row.h, s.h);
    x += s.w + Number(opt.gap ?? 0);
  }
  rows.push(row);
  const b = new Bitmap(wide, row.y + row.h).rect(0, 0, wide, row.y + row.h, look.hour.sky[3]);
  for (const r of rows) for (const [n, x0] of r.items) {
    const s = atlas.get(n);
    for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) {
      const c = atlas.bmp.get(s.u + i, s.v + j);
      if (c < 0) continue;
      const [R, G, B] = opt.plain ? split(c) : lit(arg as SectionId, c, atlas.bmp.mat(s.u + i, s.v + j), s.u);
      b.px(x0 + i, r.y + r.h - s.h + j, (Math.min(255, R) << 16) | (Math.min(255, G) << 8) | Math.min(255, B | 0));
    }
  }
  writePng(out, b.scaled(scale));
} else {
  const id = what as SectionId;
  const look = CITY[id];
  const W = Number(opt.w ?? 264);
  const H = Number(opt.h ?? 473);
  const horizon = Math.round(H * 0.42);
  const near = Math.round(H * (H > W ? 0.78 : 0.88));
  const F = 230;
  const tall = (near - horizon) / 44;
  const half = id === 'park' ? 5 : 6.5;
  const wallX = half + PAVEMENT;
  const places = arg.split(',').map(Number);
  const sheet = new Bitmap(places.length * (W + 4), H);
  const buf = new Float32Array(W * H * 3);
  places.forEach((from, at) => {
    const haze = split(look.hour.haze);
    const fogAt = (z: number): number => Math.min(0.55, Math.max(0, (z - 40) / 320));
    const set = (x: number, y: number, c: Rgb, fog: number): void => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      for (let i = 0; i < 3; i++) buf[(y * W + x) * 3 + i] = Math.min(255, c[i]! + (haze[i]! - c[i]!) * fog);
    };
    /** The average of what lies under one pixel of the picture, or null where most of it is empty. */
    const sample = (name: string, u: number, v: number, du: number, dv: number, seed: number): Rgb | null => {
      const s = atlas.get(name);
      const n = Math.min(4, Math.max(1, Math.round(Math.max(du, 1))));
      const m = Math.min(4, Math.max(1, Math.round(Math.max(dv, 1))));
      const sum: Rgb = [0, 0, 0];
      let k = 0;
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
        const x = Math.floor(u + ((i + 0.5) / n - 0.5) * du);
        const y = Math.floor(v + ((j + 0.5) / m - 0.5) * dv);
        if (x < 0 || y < 0 || x >= s.w || y >= s.h) continue;
        const c = atlas.bmp.get(s.u + x, s.v + y);
        if (c < 0) continue;
        lit(id, c, atlas.bmp.mat(s.u + x, s.v + y), seed).forEach((q, p) => { sum[p] = sum[p]! + q; });
        k++;
      }
      return k * 2 < n * m ? null : [sum[0] / k, sum[1] / k, sum[2] / k];
    };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const t = Math.min(3.999, Math.max(0, (y / horizon) * 4));
      set(x, y, split(mix(look.hour.sky[Math.floor(t)]!, look.hour.sky[Math.floor(t) + 1]!, t % 1)), 0);
    }
    const [sx, sy, sr] = look.hour.sun;
    const mid = id === 'sunset' ? 0.5 : sx;
    for (let y = 0; y < horizon; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - mid * W, y - (id === 'sunset' ? 0.9 : sy) * horizon) < sr) set(x, y, split(look.hour.sunColor), 0);
    for (const f of look.far) {
      const s = atlas.get(f.name);
      for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
        const c = atlas.bmp.get(s.u + x, s.v + y);
        if (c >= 0) set(Math.round(W / 2 + f.x) - s.ax + x, horizon - s.ay + y, lit(id, c, atlas.bmp.mat(s.u + x, s.v + y), 1), 0);
      }
    }
    // The ground.
    for (let y = horizon + 1; y < H; y++) {
      const k = (y - horizon) / tall;
      const z = from + F / k;
      for (let x = 0; x < W; x++) {
        const X = (x + 0.5 - W / 2) / k;
        const a = Math.abs(X);
        const r = look.road;
        let c = a > wallX ? r.walkB : a > half + 0.25 ? (Math.floor(z / 3) % 2 ? r.walk : r.walkB) : a > half ? r.kerb : a > half - 0.4 ? r.gutter : Math.floor(z / 6) % 2 ? r.a : r.b;
        if (a < half - 0.4) for (let q = 1; q < look.lanes; q++) if (Math.abs(X + half - (q * 2 * half) / look.lanes) < 0.09 && z % 8 < 3.4) c = r.line;
        set(x, y, lit(id, c, 255, 0), fogAt(z - from));
      }
    }
    // The houses.
    for (const side of [-1, 1]) {
      const list = side < 0 ? look.left : look.right;
      const spans: { name: string; z0: number; w: number; back: number }[] = [];
      let z = side < 0 ? 0 : -3;
      for (let i = 0; list.length && z < from + 420; i++) {
        const f = list[i % list.length]!;
        const w = atlas.get(f.name).w / WALL_PX;
        spans.push({ name: f.name, z0: z, w, back: f.back ?? 0 });
        z += w;
      }
      for (let i = spans.length - 1; i >= 0; i--) {
        const s = spans[i]!;
        const sp = atlas.get(s.name);
        const X = wallX + s.back;
        for (let x = 0; x < W; x++) {
          const d = side * (x + 0.5 - W / 2);
          if (d <= 0) continue;
          const zz = (F * X) / d;
          const u = zz + from - s.z0;
          if (u < 0 || u >= s.w) continue;
          const k = F / zz;
          const du = (zz / d) * WALL_PX;
          const uu = (side < 0 ? u : s.w - u) * WALL_PX;
          for (let y = 0; y < H; y++) {
            const v = sp.h - ((horizon - y) / k + tall) * WALL_PX;
            if (v < 0 || v >= sp.h) continue;
            const c = sample(s.name, uu, v, du, WALL_PX / k, i * 7 + side);
            if (c) set(x, y, c, fogAt(zz));
          }
        }
      }
    }
    // Everything that faces us, from far to near.
    const posts: { name: string; x: number; z: number; up: number; px: number; flip: boolean }[] = [];
    look.posts.forEach((p, n) => {
      for (const side of p.side === 'both' ? [-1, 1] : p.side === 'left' ? [-1] : p.side === 'right' ? [1] : [0]) {
        for (let i = 0, z = p.at ?? 0; z < 600 && i < 300; i++, z += p.every) {
          const h = hash2(i * 31 + n, side + 5);
          posts.push({
            name: p.names[p.frames ? i % p.names.length : h % p.names.length]!, x: side ? side * (half + p.out) : p.out,
            z: z + (noise01(h) - 0.5) * (p.loose ?? 0) * p.every, up: p.up ?? 0, px: p.px, flip: side > 0 && !!p.flip,
          });
        }
      }
    });
    posts.sort((a, b) => b.z - a.z);
    for (const p of posts) {
      const d = p.z - from;
      if (d < 3 || d > 380) continue;
      const k = F / d;
      const s = atlas.get(p.name);
      const q = k / p.px;
      const left = W / 2 + p.x * k - (p.flip ? s.w - s.ax : s.ax) * q;
      const top = horizon + (tall - p.up) * k - s.ay * q;
      for (let y = Math.max(0, Math.floor(top)); y < Math.min(H, top + s.h * q); y++) {
        for (let x = Math.max(0, Math.floor(left)); x < Math.min(W, left + s.w * q); x++) {
          const u = (x + 0.5 - left) / q;
          const c = sample(p.name, p.flip ? s.w - u : u, (y + 0.5 - top) / q, 1 / q, 1 / q, 3);
          if (c) set(x, y, c, fogAt(d));
        }
      }
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      sheet.px(at * (W + 4) + x, y, (Math.round(buf[i]!) << 16) | (Math.round(buf[i + 1]!) << 8) | Math.round(buf[i + 2]!));
    }
  });
  writePng(out, sheet.scaled(scale));
}

/**
 * Rides through the whole city without a browser and reports everything that pops up, vanishes or jumps while it is in the picture.
 *
 *   node tools/pop-check.ts                               every place for 1100 m without an end, and one ride through all of them
 *   node tools/pop-check.ts --only=6,7 --seeds=3,5,8 --metres=2600
 *   node tools/pop-check.ts --tour --wide=728 --each=8    only the long ride, on a wide screen, with the first 8 spots of each
 *
 * It ends with an error if it has found anything. What may come and go as it likes is listed in `tests/theatre.ts`.
 */
import { createServer } from 'vite';

const opt = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, ...v]) => [k, v.join('=') || '1']));
const list = (s: string | undefined, or: number[]): number[] => (s ? s.split(',').map(Number) : or);

const server = await createServer({ configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
const { buildArt } = await server.ssrLoadModule('/src/art/index.ts') as typeof import('../src/art/index.ts');
const { Theatre, Watcher } = await server.ssrLoadModule('/tests/theatre.ts') as typeof import('../tests/theatre.ts');
const t0 = performance.now();
const art = buildArt();
console.log(`art ${Math.round(performance.now() - t0)} ms`);
const w = new Watcher(art);
type Ride = { name: string; setup: Parameters<InstanceType<typeof Theatre>['begin']>[0]; metres: number; wide: number };
const metres = Number(opt.metres ?? 1100);
const rides: Ride[] = [];
for (const seed of list(opt.seeds, [3, 5])) {
  if (!opt.tour) for (const stage of list(opt.only, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9])) rides.push({ name: `place ${stage}`, setup: { stage, seed }, metres, wide: 480 });
  if (opt.tour || !opt.only) rides.push({ name: 'all of San Francisco', setup: { mode: 'endless', stage: 0, seed, stay: false }, metres: 8600, wide: 480 });
}
if (opt.wide) for (const r of rides) r.wide = Number(opt.wide);

let bad = 0;
const t = new Theatre(art);
for (const { name, setup, metres: to, wide } of rides) {
  const start = performance.now();
  w.cut();
  w.surprises.length = 0;
  t.r.baseW = wide;
  t.begin(setup);
  let n = 0;
  while (t.session.bike.cx < to && t.session.phase !== 'over' && n < 60000) {
    t.picture();
    w.look(t);
    n++;
  }
  const by = new Map<string, { n: number; big: (typeof w.surprises)[0]; all: string[] }>();
  for (const s of w.surprises) {
    const k = `${s.layer} ${s.name.replace(/-\d+$/, '')} ${s.what}`;
    const it = by.get(k) ?? { n: 0, big: s, all: [] };
    by.set(k, it);
    it.n++;
    if (s.size > it.big.size) it.big = s;
    it.all.push(`${s.at.toFixed(1)}(${s.px},${s.py})`);
  }
  bad += w.surprises.length;
  console.log(`\n${name}, course ${setup.seed}: ${Math.round(t.session.bike.cx)} m, ${n} pictures, ${Math.round(performance.now() - start)} ms, ${w.surprises.length} surprises`);
  for (const [k, { n: c, big: f, all }] of [...by].sort((x, y) => y[1].big.size - x[1].big.size).slice(0, Number(opt.top ?? 40))) {
    console.log(`  ${String(c).padStart(4)} × ${k}, the biggest at ${f.at.toFixed(1)} m (${f.px}, ${f.py}) of ${f.wide}, ${f.size} px in sight, ${f.far === Infinity ? 'alone' : `${f.far} px off`}${opt.each ? `  ${all.slice(0, Number(opt.each)).join(' ')}` : ''}`);
  }
}
await server.close();
process.exitCode = bad ? 1 : 0;

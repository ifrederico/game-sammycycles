/** Rides plain hills with three different thumbs and prints how the bike behaves. `node tools/feel.ts` */
import { BicyclePhysics } from '../src/physics/BicyclePhysics.ts';
import { PHYSICS, PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { Curve, Span, type RideWorld } from '../src/physics/TerrainPhysics.ts';
import { Autopilot } from '../src/player/Autopilot.ts';
import { Rng } from '../src/utils/Random.ts';

for (const arg of process.argv.slice(2)) {
  const [k, v] = arg.split('=');
  if (!k || v === undefined) continue;
  if (!(k in PHYSICS) || !Number.isFinite(Number(v))) throw new Error(`Bad setting: ${arg}`);
  (PHYSICS as unknown as Record<string, number>)[k] = Number(v);
}

/** Trail-shaped hills: a tight lip, straight ramps and a broad valley. */
const hills = (h: number, deg: number, lip: number, bowl: number, seed: number, vary = 0.2): RideWorld => {
  const rng = new Rng(seed);
  const ground = new Curve();
  let x = 0;
  let y = 0;
  const node = { x: -40, y: 0, m: 0, k: 0 };
  const to = (nx: number, ny: number, m: number, k: number): void => {
    ground.push(new Span().set(node.x, node.y, node.m, node.k, nx, ny, m, k));
    Object.assign(node, { x: nx, y: ny, m, k });
  };
  let mUp = Math.tan((deg * Math.PI) / 180);
  to(0, 0, 0, -mUp / lip);
  while (x < 4000) {
    for (const dir of [-1, 1]) {
      const m = dir * Math.tan((deg * rng.range(1 - vary * 0.6, 1 + vary * 0.4) * Math.PI) / 180);
      const H = h * rng.range(1 - vary, 1 + vary) + (dir < 0 ? h * 0.08 : 0);
      const first = dir < 0 ? lip : bowl;
      const last = dir < 0 ? bowl : lip;
      const arc = 0.7026 * Math.abs(m);
      const straight = Math.max(0.5, H / Math.abs(m) - 0.7026 * (first + last));
      const nextK = (dir < 0 ? 1 : -1) * (2 * Math.abs(m)) / last;
      to(x + first, y + dir * arc * first, m, 0);
      to(x + first + straight, y + dir * (arc * first + Math.abs(m) * straight), m, 0);
      x += first + straight + last;
      y += dir * (arc * (first + last) + Math.abs(m) * straight);
      to(x, y, 0, nextK);
      mUp = m;
    }
  }
  return { ground, platforms: [], loops: [] };
};

type Thumb = 'never' | 'always' | 'good' | 'late' | 'rule' | 'human';
export interface Ride {
  avg: number; max: number; air: number; slow: number; hang: number; far: number; crashes: number;
  perfect: number; good: number; ok: number; poor: number; minutes: number;
}
const ride = (world: RideWorld, thumb: Thumb, seed = 5): Ride => {
  const bike = new BicyclePhysics();
  const pilot = new Autopilot();
  if (thumb === 'late') pilot.reaction = 0.16;
  const q = { perfect: 0, good: 0, ok: 0, poor: 0 };
  const rng = new Rng(seed);
  let held = false;
  let want = false;
  let lag = 0;
  let crashes = 0;
  let air = 0;
  let vmax = 0;
  let clock = 0;
  let hang = 0;
  let longest = 0;
  bike.listener = {
    onLand: (_b, l) => {
      if (l.airtime > 0.25) q[l.quality]++;
      hang = Math.max(hang, l.airtime);
      longest = Math.max(longest, l.distance);
    },
    onCrash: () => crashes++,
  };
  bike.spawn(world, 0);
  const secs = 90;
  let slow = 0;
  for (let i = 0; i < secs / PHYSICS_DT; i++) {
    // 'rule' is the thing every new player works out: hold while the street below falls away, let go when
    // it rises. 'human' does the same with a wobbling reaction time.
    if (thumb === 'rule' || thumb === 'human') {
      const seen = world.ground.slope(bike.cx + bike.speed * (thumb === 'human' ? 0.16 : 0.05)) < -0.08;
      if (seen !== want) {
        want = seen;
        lag = thumb === 'human' ? rng.range(0.06, 0.3) : 0;
      }
      lag -= PHYSICS_DT;
      if (lag <= 0) held = want;
    }
    const inp = thumb === 'rule' || thumb === 'human' ? { dive: held, lean: 0, boost: false } : thumb === 'never' ? { dive: false, lean: 0, boost: false } : thumb === 'always' ? { dive: true, lean: 0, boost: false } : pilot.decide(bike, world, PHYSICS_DT);
    bike.step(inp, world);
    clock += PHYSICS_DT;
    if (bike.mode === 'air') air++;
    if (bike.speed < 6) slow++;
    vmax = Math.max(vmax, bike.speed);
    if (bike.mode === 'crash' && bike.crashTime > 0.9) {
      bike.spawn(world, bike.cx, 7);
    }
    if (bike.cx > 3900) break;
  }
  const t = Math.min(secs, clock);
  return {
    avg: bike.cx / t, max: vmax, air: (air * PHYSICS_DT) / t, slow: (slow * PHYSICS_DT) / t, hang, far: longest, crashes, ...q, minutes: t / 60,
  };
};
const show = (name: string, r: Ride): string =>
  `${name.padEnd(6)} avg ${r.avg.toFixed(1).padStart(5)} m/s  max ${r.max.toFixed(1).padStart(5)}  air ${(r.air * 100).toFixed(0).padStart(3)}%  slow ${(r.slow * 100).toFixed(0).padStart(3)}%  perfect ${String(r.perfect).padStart(3)} good ${String(r.good).padStart(3)} ok ${String(r.ok).padStart(3)} poor ${String(r.poor).padStart(3)}  crash ${r.crashes}  hang ${r.hang.toFixed(2)}s  far ${r.far.toFixed(0)}m`;


if (process.argv.includes('sweep')) {
  // Which hill shapes let an ordinary thumb find the rhythm?
  const rows: { name: string; score: number; text: string }[] = [];
  for (const h of [4, 5.5, 7, 9, 11, 13])
    for (const deg of [22, 26, 30, 34])
      for (const lip of [6, 8, 10, 13])
        for (const bowl of [8, 11, 15]) {
          if (h / Math.tan((deg * Math.PI) / 180) < 0.72 * (lip + bowl)) continue;
          let p = 0, bad = 0, air = 0, avg = 0, gp = 0, gavg = 0, crash = 0;
          for (let i = 0; i < 4; i++) {
            const w = hills(h, deg, lip, bowl, 11 + i * 7);
            const r = ride(w, 'human', 3 + i);
            p += r.perfect / r.minutes / 4;
            bad += r.poor / r.minutes / 4;
            crash += r.crashes / r.minutes / 4;
            air += r.air / 4;
            avg += r.avg / 4;
            const g = ride(w, 'good', 3 + i);
            gp += g.perfect / g.minutes / 4;
            gavg += g.avg / 4;
          }
          const spacing = 2 * (h / Math.tan((deg * Math.PI) / 180) + 0.3 * (lip + bowl));
          rows.push({
            name: `H${h} ${deg}deg lip${lip} bowl${bowl}`,
            score: p - bad * 1.2 - crash * 6 + gp * 0.4,
            text: `spacing ${spacing.toFixed(0).padStart(3)}m  human: ${p.toFixed(1).padStart(5)} perfect/min ${bad.toFixed(1).padStart(4)} poor ${crash.toFixed(1)} crash  air ${(air * 100).toFixed(0)}%  ${avg.toFixed(1)} m/s   good: ${gp.toFixed(1).padStart(5)} perfect/min ${gavg.toFixed(1)} m/s`,
          });
        }
  rows.sort((a, b) => b.score - a.score);
  console.log('best shapes'); for (const r of rows.slice(0, 26)) console.log(' ', r.name.padEnd(24), r.text);
  console.log('worst shapes'); for (const r of rows.slice(-8)) console.log(' ', r.name.padEnd(24), r.text);
  process.exit(0);
}

const cases: [string, number, number, number, number][] = [
  ['easy    H3.6 24deg lip6 bowl8', 3.6, 24, 6, 8],
  ['rolling H4.6 29deg lip6 bowl7', 4.6, 29, 6, 7],
  ['steep   H6   34deg lip5 bowl8', 6, 34, 5, 8],
  ['tight   H2.8 27deg lip4 bowl5', 2.8, 27, 4, 5],
  ['big     H9   36deg lip7 bowl11', 9, 36, 7, 11],
  ['park    H8   30deg lip10 bowl14', 8, 30, 10, 14],
];
for (const [name, h, deg, lip, bowl] of cases) {
  console.log(`\n${name}  (spacing about ${(2 * (h / Math.tan((deg * Math.PI) / 180) + 0.3 * (lip + bowl))).toFixed(0)}m)`);
  for (const t of ['never', 'rule', 'human', 'good'] as Thumb[]) console.log('  ' + show(t, ride(hills(h, deg, lip, bowl, 7), t)));
}

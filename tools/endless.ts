/**
 * Plays whole Endless Rides, by the real rules, with thumbs of different skill, and reports how far they get.
 *   node tools/endless.ts [rider|all] [rides] [km limit]
 */
import { Session } from '../src/game/Session.ts';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { Autopilot } from '../src/player/Autopilot.ts';
import { Rng } from '../src/utils/Random.ts';

interface Rider {
  /** Seconds between seeing and doing. */
  lag: [number, number];
  /** Chance of not noticing that the road changed. */
  miss: number;
}
const RIDERS: Record<string, Rider | 'never' | 'pilot'> = {
  never: 'never',
  beginner: { lag: [0.12, 0.42], miss: 0.16 },
  casual: { lag: [0.05, 0.24], miss: 0.03 },
  expert: 'pilot',
};

const who = process.argv[2] ?? 'all';
const rides = Number(process.argv[3] ?? 16);
const limit = Number(process.argv[4] ?? 20) * 1000;

const play = (name: string, seed: number): { m: number; t: number; stage: number; causes: Record<string, number>; back: number } => {
  const rider = RIDERS[name]!;
  const s = new Session();
  s.start({ mode: 'endless', seed, stage: 0, stay: false, intro: true, auto: false, best: 0 });
  const causes: Record<string, number> = {};
  let back = 0;
  s.listener = { onCrash: (c) => (causes[c] = (causes[c] ?? 0) + 1), onHelmet: () => back++ };
  const rng = new Rng(seed ^ 77);
  const pilot = new Autopilot();
  let held = false;
  let want = false;
  let lag = 0;
  let t = 0;
  while (s.phase !== 'over' && s.distance < limit && t < 6000) {
    const b = s.bike;
    if (rider === 'pilot') {
      if (Math.floor(t * 120) % 240 === 0) pilot.prefer = rng.chance(0.5) ? 'high' : 'low';
      s.input.dive = pilot.decide(b, s.track, PHYSICS_DT).dive;
    } else if (rider !== 'never') {
      const c = b.platform && b.mode === 'ground' ? b.platform.curve : s.track.ground;
      const seen = c.slope(b.cx + b.speed * 0.16) < -0.08;
      if (seen !== want) {
        want = seen;
        lag = rng.range(rider.lag[0], rider.lag[1]) + (rng.chance(rider.miss) ? 0.5 : 0);
      }
      lag -= PHYSICS_DT;
      if (lag <= 0) held = want;
      s.input.dive = held;
    }
    s.step();
    t += PHYSICS_DT;
  }
  return { m: s.distance, t, stage: s.stage + s.cycle * 10, causes, back };
};

for (const name of who === 'all' ? Object.keys(RIDERS) : who.split(',')) {
  const all = Array.from({ length: rides }, (_, i) => play(name, 1 + i * 7919));
  const sorted = (f: (r: (typeof all)[number]) => number): number[] => all.map(f).sort((a, b) => a - b);
  const q = (v: number[], p: number): number => v[Math.min(v.length - 1, Math.floor(v.length * p))]!;
  const m = sorted((r) => r.m);
  const t = sorted((r) => r.t);
  const causes: Record<string, number> = {};
  for (const r of all) for (const [c, n] of Object.entries(r.causes)) causes[c] = (causes[c] ?? 0) + n;
  const falls = Object.values(causes).reduce((a, b) => a + b, 0);
  const km = all.reduce((a, r) => a + r.m, 0) / 1000;
  console.log(
    `${name.padEnd(9)} metres ${[0, 0.25, 0.5, 0.75, 0.99].map((p) => Math.round(q(m, p))).join(' / ')}   median ${(q(t, 0.5) / 60).toFixed(1)} min, ` +
    `neighborhood ${q(sorted((r) => r.stage), 0.5) + 1}   ${(falls / km).toFixed(2)} falls/km  helmets back ${(all.reduce((a, r) => a + r.back, 0) / rides).toFixed(1)}   ${JSON.stringify(causes)}`,
  );
}

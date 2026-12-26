/**
 * Rides generated courses with simulated thumbs. `node tools/sim.ts [seeds] [km] [stage]`
 * Riders: never (no input at all), human (watches the slope, reacts late), good (plans every flight).
 */
import { BicyclePhysics, type CrashCause } from '../src/physics/BicyclePhysics.ts';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { Autopilot } from '../src/player/Autopilot.ts';
import { GAME } from '../src/game/GameConfig.ts';
import { TerrainGenerator } from '../src/world/TerrainGenerator.ts';
import { Track } from '../src/world/Track.ts';
import { STAGES } from '../src/world/Stages.ts';
import { Rng } from '../src/utils/Random.ts';
import { curveDifficulty } from '../src/game/Difficulty.ts';

const seeds = Number(process.argv[2] ?? 4);
const km = Number(process.argv[3] ?? 4);
const only = process.argv[4] === undefined ? -1 : Number(process.argv[4]);
const seedBase = Number(process.argv[5] ?? 100);

type Thumb = 'never' | 'human' | 'good';
interface Tally {
  time: number; dist: number; perfect: number; good: number; ok: number; poor: number; air: number; vmax: number;
  crashes: Record<CrashCause, number>; ledges: number; bounces: number; routes: Record<string, number>; stars: number; starsSeen: number;
  loops: number; hang: number; where: Record<string, number>; firstCrash: number[]; thirdCrash: number[];
}
const tally = (): Tally => ({
  time: 0, dist: 0, perfect: 0, good: 0, ok: 0, poor: 0, air: 0, vmax: 0, crashes: { flip: 0, impact: 0, fall: 0, wall: 0, wobble: 0, back: 0, over: 0 }, ledges: 0,
  bounces: 0, routes: {}, stars: 0, starsSeen: 0, loops: 0, hang: 0, where: {}, firstCrash: [], thirdCrash: [],
});

const run = (thumb: Thumb, seed: number, T: Tally): void => {
  const track = new Track();
  const gen = new TerrainGenerator(track, { seed, startStage: only < 0 ? 0 : only, intro: only < 0, difficulty: curveDifficulty, stay: only >= 0 });
  gen.update(0, true);
  const bike = new BicyclePhysics();
  bike.spawn(track, 0);
  const pilot = new Autopilot();
  const rng = new Rng(seed ^ 77);
  let held = false;
  let want = false;
  let lag = 0;
  let first = true;
  let falls = 0;
  bike.listener = {
    onLand: (_b, l) => {
      if (l.airtime > 0.25) T[l.quality]++;
      T.hang = Math.max(T.hang, l.airtime);
    },
    onCrash: (b, cause) => {
      T.crashes[cause]++;
      if (++falls === 3) T.thirdCrash.push(b.cx);
      const s = gen.log.find((e) => b.cx >= e.x0 && b.cx < e.x1);
      const k = `${s ? STAGES[s.stage]!.id + '/' + s.name : '?'}:${cause}`;
      T.where[k] = (T.where[k] ?? 0) + 1;
      if (first) T.firstCrash.push(b.cx);
      first = false;
    },
    onLedge: () => T.ledges++,
    onBounce: () => T.bounces++,
    onPlatform: (_b, p) => (T.routes[p.kind] = (T.routes[p.kind] ?? 0) + 1),
    onLoopStart: () => T.loops++,
  };
  let t = 0;
  let frame = 0;
  while (bike.cx < km * 1000 && t < km * 200) {
    let dive = false;
    if (thumb === 'good') {
      if (frame % 200 === 0) pilot.prefer = rng.chance(0.5) ? 'high' : 'low';
      dive = pilot.decide(bike, track, PHYSICS_DT).dive;
    } else if (thumb === 'human') {
      const c = bike.platform && bike.mode === 'ground' ? bike.platform.curve : track.ground;
      const seen = c.slope(bike.cx + bike.speed * 0.16) < -0.08;
      if (seen !== want) {
        want = seen;
        lag = rng.range(0.05, 0.24);
      }
      lag -= PHYSICS_DT;
      if (lag <= 0) held = want;
      dive = held;
    }
    bike.step({ dive, lean: 0, boost: false }, track);
    for (const p of track.pickups) {
      if (p.taken) continue;
      if (Math.abs(p.x - bike.cx) < 1.5 && Math.abs(p.y - bike.cy) < 1.7) {
        p.taken = true;
        if (p.kind === 'star') T.stars++;
      } else if (p.x < bike.cx - 2 && p.t === 0) {
        p.t = 0.001;
        if (p.kind === 'star') T.starsSeen++;
      }
    }
    if (bike.mode === 'air') T.air += PHYSICS_DT;
    T.vmax = Math.max(T.vmax, bike.speed);
    if (bike.mode === 'crash' && bike.crashTime > GAME.crashSeconds) {
      bike.spawn(track, track.safeSpot(bike.cx + 1), GAME.remountSpeed);
      bike.safeTime = GAME.safeSeconds;
    }
    if (!Number.isFinite(bike.cx + bike.cy + bike.speed)) throw new Error(`NaN at seed ${seed}, x ${bike.cx}`);
    if (frame++ % 2 === 0) {
      gen.update(bike.cx);
      if (frame % 240 === 0) track.dropBefore(bike.cx - GAME.keepBehind);
    }
    t += PHYSICS_DT;
  }
  if (first) T.firstCrash.push(bike.cx);
  if (falls < 3) T.thirdCrash.push(Infinity);
  T.time += t;
  T.dist += bike.cx;
};

for (const thumb of ['never', 'human', 'good'] as Thumb[]) {
  const T = tally();
  const t0 = performance.now();
  for (let i = 0; i < seeds; i++) run(thumb, seedBase + i * 13, T);
  const min = T.time / 60;
  const falls = Object.values(T.crashes).reduce((a, b) => a + b, 0);
  T.firstCrash.sort((a, b) => a - b);
  T.thirdCrash.sort((a, b) => a - b);
  console.log(`\n${thumb.toUpperCase()}  ${(T.dist / T.time).toFixed(1)} m/s avg, ${T.vmax.toFixed(0)} max, air ${((T.air / T.time) * 100).toFixed(0)}%, longest flight ${T.hang.toFixed(1)}s   (${((performance.now() - t0) / 1000).toFixed(1)}s)`);
  console.log(`  per minute: perfect ${(T.perfect / min).toFixed(1)}  good ${(T.good / min).toFixed(1)}  ok ${(T.ok / min).toFixed(1)}  poor ${(T.poor / min).toFixed(1)}  stars ${(T.stars / min).toFixed(0)}/${((T.stars + T.starsSeen) / min).toFixed(0)}`);
  console.log(`  falls ${falls} = one per ${(T.dist / Math.max(1, falls) / 1000).toFixed(2)} km  ${JSON.stringify(T.crashes)}  first fall median ${T.firstCrash[T.firstCrash.length >> 1]!.toFixed(0)} m  third ${T.thirdCrash[T.thirdCrash.length >> 1]!.toFixed(0)} m  ledges ${T.ledges}  bounces ${T.bounces}  loops ${T.loops}`);
  console.log(`  routes ${JSON.stringify(T.routes)}`);
  const w = Object.entries(T.where).sort((a, b) => b[1] - a[1]).slice(0, 8);
  if (w.length) console.log(`  where ${w.map(([k, n]) => `${k}×${n}`).join('  ')}`);
}

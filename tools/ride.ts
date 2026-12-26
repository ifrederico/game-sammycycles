/**
 * Measures how a ride feels: rhythm, reward, forgiveness. Every rider covers the same roads and gets up after each fall.
 *   node tools/ride.ts [rider|all] [rides] [km] [stages] [value=number …]
 */
import { BicyclePhysics, type LandingQuality } from '../src/physics/BicyclePhysics.ts';
import { PHYSICS, PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import type { RideWorld } from '../src/physics/TerrainPhysics.ts';
import { Session } from '../src/game/Session.ts';
import { GAME } from '../src/game/GameConfig.ts';
import { Autopilot } from '../src/player/Autopilot.ts';
import { Rng } from '../src/utils/Random.ts';
import { STAGES } from '../src/world/Stages.ts';

interface Thumb {
  /** Seconds between seeing and doing. */
  lag: readonly [number, number];
  /** Chance of being half a second late. */
  miss: number;
}
const RIDERS: Record<string, Thumb | 'never' | 'pilot'> = {
  never: 'never',
  beginner: { lag: [0.12, 0.42], miss: 0.16 },
  casual: { lag: [0.05, 0.24], miss: 0.03 },
  expert: 'pilot',
};
for (const arg of process.argv.slice(5)) {
  const [k, v] = arg.split('=');
  if (v === undefined) continue;
  if (!(k! in PHYSICS) || !Number.isFinite(Number(v))) throw new Error(`Bad setting: ${arg}`);
  (PHYSICS as unknown as Record<string, number>)[k!] = Number(v);
}
const QUALITIES: readonly LandingQuality[] = ['perfect', 'good', 'ok', 'poor'];

const who = process.argv[2] ?? 'all';
const rides = Number(process.argv[3] ?? 12);
const metres = Number(process.argv[4] ?? 5) * 1000;

/** The same bike in the same moment, free to be ridden differently from here on. */
const twin = (from: BicyclePhysics): BicyclePhysics => {
  const b = new BicyclePhysics();
  const own = { rear: b.rear, front: b.front, landing: b.landing, poseA: (b as unknown as Record<string, object>).poseA, poseB: (b as unknown as Record<string, object>).poseB };
  Object.assign(b, from, own, { listener: {}, ghost: true });
  return b;
};

/** How this flight ends if the button goes down after `press` seconds and comes up `early` seconds before touchdown. */
const fly = (from: BicyclePhysics, world: RideWorld, press: number, release = Infinity): { q: LandingQuality | 'crash' | 'none'; t: number; v: number } => {
  const b = twin(from);
  const input = { dive: false, lean: 0, boost: false };
  for (let t = 0; t < 4; t += PHYSICS_DT) {
    input.dive = t >= press && t < release;
    b.step(input, world);
    if (b.mode === 'crash') return { q: 'crash', t, v: 0 };
    if (b.mode === 'ground') return { q: b.landing.quality, t, v: b.speed };
  }
  return { q: 'none', t: 4, v: 0 };
};

for (const name of who === 'all' ? Object.keys(RIDERS) : who.split(',')) {
  const rider = RIDERS[name]!;
  const land: Record<string, number> = { perfect: 0, good: 0, ok: 0, poor: 0 };
  const causes: Record<string, number> = {};
  const dull: { s: number; what: string }[] = [];
  const speeds: number[] = [];
  const streaks: number[] = [];
  const stageRows = STAGES.map(() => ({ t: 0, m: 0, air: 0, perfect: 0, flights: 0, hang: 0, beats: 0 }));
  const back: number[] = [];
  /** Speed two seconds after getting up. */
  const again: number[] = [];
  /** Bounces off taxis, by how the flight after them ended. */
  const cabs: Record<string, number> = {};
  let laid = 0;
  const sections: Record<string, { perfect: number; good: number; ok: number; poor: number; falls: number }> = {};
  const row = (k: string) => (sections[k] ??= { perfect: 0, good: 0, ok: 0, poor: 0, falls: 0 });
  let time = 0, air = 0, dist = 0, falls = 0, vmax = 0, longest = 0, highest = 0, far = 0;
  let flights = 0, windowMs = 0, noPerfect = 0, letGoLate = 0, letGoLost = 0, gain = 0, gains = 0, uneven = 0, bars = 0;
  for (let i = 0; i < rides; i++) {
    const seed = 1 + i * 7919;
    const s = new Session();
    s.start({ mode: 'endless', seed, stage: 0, stay: false, intro: true, auto: false, best: 0 });
    const b = s.bike;
    const rng = new Rng(seed ^ 77);
    const pilot = new Autopilot();
    let held = false, want = false, lag = 0, t = 0, quiet = 0, quietX = 0, was = false, up = -1, lastLand = 0, lastBar = 0, lastSection = -1, risen = -1, bounced = -1;
    const name0 = (): string => s.gen.log.find((e) => b.cx >= e.x0 && b.cx < e.x1)?.name ?? '?';
    const taxis = new Set<number>();
    const beat = (): void => {
      if (quiet > 2) {
        const at = s.gen.log.find((e) => quietX >= e.x0 && quietX < e.x1);
        dull.push({ s: quiet, what: at?.name ?? '?' });
      }
      quiet = 0;
      quietX = b.cx;
      stageRows[s.stage]!.beats++;
    };
    s.listener = {
      onTakeoff: () => {
        if (i > 3) return;
        flights++;
        // Every moment one could press in this flight, and what comes of it.
        const free = fly(b, s.track, Infinity);
        if (free.t < 0.45) { flights--; return; }
        let wide = 0;
        for (let p = 0; p < free.t; p += 0.05) if (fly(b, s.track, p).q === 'perfect') wide += 50;
        if (free.q === 'perfect') wide += 50;
        windowMs += wide;
        if (!wide) noPerfect++;
        const dive = fly(b, s.track, free.t * 0.5);
        if (dive.q === 'perfect') {
          letGoLate++;
          if (fly(b, s.track, free.t * 0.5, dive.t - 0.06).q !== 'perfect') letGoLost++;
        }
      },
      onLand: (l, streak) => {
        if (bounced >= 0) { cabs[l.quality] = (cabs[l.quality] ?? 0) + 1; bounced = -1; }
        if (l.airtime > 0.25) {
          // Two landings, then two more in the same stretch of hills: is it a beat, or just noise?
          const here = s.gen.log.findIndex((e) => b.cx >= e.x0 && b.cx < e.x1);
          const at = here < 0 ? -1 : s.gen.log[here]!.x0;
          if (at === lastSection && lastBar > 0) {
            uneven += Math.abs(t - lastLand - lastBar) / (t - lastLand + lastBar);
            bars++;
          }
          lastBar = at === lastSection ? t - lastLand : 0;
          lastLand = t;
          lastSection = at;
          land[l.quality]!++;
          row(name0())[l.quality]++;
          stageRows[s.stage]!.flights++;
          stageRows[s.stage]!.hang += l.airtime;
          if (l.quality === 'perfect') {
            stageRows[s.stage]!.perfect++;
            gain += l.speedAfter - l.speedBefore;
            gains++;
            if (up >= 0) back.push(t - up);
            up = -1;
          }
          beat();
        }
        longest = Math.max(longest, l.airtime);
        highest = Math.max(highest, l.height);
        far = Math.max(far, l.distance);
        streaks.push(streak);
      },
      onCrash: (c) => { if (bounced >= 0) { cabs.crash = (cabs.crash ?? 0) + 1; bounced = -1; } row(name0()).falls++; causes[c] = (causes[c] ?? 0) + 1; falls++; up = t; s.helmets = GAME.helmets; beat(); },
      onRemount: () => { risen = t; },
      onBounce: (p) => { if (p.kind === 'taxi') bounced = t; beat(); },
      onHop: beat,
      onLoop: beat,
      onRoute: beat,
    };
    while (b.cx < metres && t < metres / 3) {
      if (rider === 'pilot') {
        if (Math.floor(t * 120) % 240 === 0) pilot.prefer = rng.chance(0.5) ? 'high' : 'low';
        s.input.dive = pilot.decide(b, s.track, PHYSICS_DT).dive;
      } else if (rider !== 'never') {
        const c = b.platform && b.mode === 'ground' ? b.platform.curve : s.track.ground;
        const seen = c.slope(b.cx + b.speed * 0.16) < -0.08;
        if (seen !== want) { want = seen; lag = rng.range(rider.lag[0], rider.lag[1]) + (rng.chance(rider.miss) ? 0.5 : 0); }
        lag -= PHYSICS_DT;
        if (lag <= 0) held = want;
        s.input.dive = held;
      }
      if (s.input.dive !== was) { was = s.input.dive; beat(); }
      s.step();
      t += PHYSICS_DT;
      quiet += PHYSICS_DT;
      if (Math.floor(t * 120) % 60 === 0) for (const p of s.track.platforms) if (p.kind === 'taxi' && p.x0 < b.cx) taxis.add(p.x0);
      const here = stageRows[s.stage]!;
      here.t += PHYSICS_DT;
      here.m += b.vx * PHYSICS_DT;
      if (b.mode === 'air') { air += PHYSICS_DT; here.air += PHYSICS_DT; }
      if (risen >= 0 && t - risen > 2) { again.push(b.speed); risen = -1; }
      if (b.mode !== 'crash') vmax = Math.max(vmax, b.speed);
      if (Math.floor(t * 120) % 60 === 0) speeds.push(b.speed);
    }
    laid += taxis.size;
    time += t;
    dist += b.cx;
  }
  const min = time / 60;
  speeds.sort((a, b) => a - b);
  back.sort((a, b) => a - b);
  dull.sort((a, b) => b.s - a.s);
  const q = (p: number): string => speeds[Math.floor(speeds.length * p)]!.toFixed(1);
  const by: Record<string, number> = {};
  for (const d of dull) if (d.s > 3) by[d.what] = (by[d.what] ?? 0) + 1;
  console.log(`\n${name.toUpperCase()}  ${(dist / time).toFixed(1)} m/s average, speed 10/50/90 % ${q(0.1)}/${q(0.5)}/${q(0.9)}, top ${vmax.toFixed(1)}   air ${((air / time) * 100).toFixed(0)} %, longest flight ${longest.toFixed(2)} s / ${far.toFixed(0)} m, highest ${highest.toFixed(1)} m`);
  console.log(`  per minute  ${QUALITIES.map((k) => `${k} ${(land[k]! / min).toFixed(1)}`).join('  ')}   falls ${(falls / (dist / 1000)).toFixed(2)}/km ${JSON.stringify(causes)}`);
  console.log(`  dull: longest ${dull[0]?.s.toFixed(1)} s, over 3 s ${(dull.filter((d) => d.s > 3).length / min).toFixed(2)}/min, over 4 s ${(dull.filter((d) => d.s > 4).length / min).toFixed(2)}/min  ${JSON.stringify(by)}`);
  console.log(`  streak: mean ${(streaks.reduce((a, b) => a + b, 0) / streaks.length).toFixed(1)}, best ${Math.max(...streaks)}   perfect gains ${(gain / Math.max(1, gains)).toFixed(2)} m/s   uneven beat ${((uneven / Math.max(1, bars)) * 100).toFixed(0)} %   first perfect after a fall ${back.length ? back[back.length >> 1]!.toFixed(1) : '-'} s, speed two seconds after getting up ${(again.reduce((a, b) => a + b, 0) / Math.max(1, again.length)).toFixed(1)} m/s`);
  console.log(`  taxis: ${(laid / (dist / 1000)).toFixed(2)} laid and ${(Object.values(cabs).reduce((a, b) => a + b, 0) / (dist / 1000)).toFixed(2)} bounced off per km, and then ${JSON.stringify(cabs)}`);
  console.log(`  flights: moments to press for a perfect ${(windowMs / flights).toFixed(0)} ms wide, none at all in ${((noPerfect / flights) * 100).toFixed(0)} %, lost by letting go 60 ms early ${((letGoLost / Math.max(1, letGoLate)) * 100).toFixed(0)} %`);
  if (process.argv.includes('stages')) for (const [k, r] of stageRows.entries()) if (r.t > 0) console.log(`    ${STAGES[k]!.name.padEnd(20)} ${(r.m / r.t).toFixed(1)} m/s  air ${((r.air / r.t) * 100).toFixed(0)} %  flight ${(r.hang / Math.max(1, r.flights)).toFixed(2)} s  perfect ${((r.perfect / Math.max(1, r.flights)) * 100).toFixed(0)} %  beats/min ${((r.beats / r.t) * 60).toFixed(0)}`);
  if (process.argv.includes('sections')) for (const [k, r] of Object.entries(sections)) console.log(`    ${k.padEnd(12)} perfect ${r.perfect}  good ${r.good}  ok ${r.ok}  poor ${r.poor}  falls ${r.falls}`);
}

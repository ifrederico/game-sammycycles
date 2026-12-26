/**
 * Can he fly over the next hill, and over the one behind it? Rides every place on many courses with three thumbs and tries out
 * every crest on its own.   node tools/hills.ts [courses] [metres] [project folder]
 */
import type { BicyclePhysics, Landing } from '../src/physics/BicyclePhysics.ts';
import type { Track } from '../src/world/Track.ts';

const courses = Number(process.argv[2] ?? 8);
const metres = Number(process.argv[3] ?? 1200);
const root = process.argv[4] ?? new URL('..', import.meta.url).pathname;
const { Session } = (await import(root + '/src/game/Session.ts')) as typeof import('../src/game/Session.ts');
const { BicyclePhysics: Bike } = (await import(root + '/src/physics/BicyclePhysics.ts')) as typeof import('../src/physics/BicyclePhysics.ts');
const { PHYSICS, PHYSICS_DT } = (await import(root + '/src/physics/PhysicsConfig.ts')) as typeof import('../src/physics/PhysicsConfig.ts');
const { Autopilot } = (await import(root + '/src/player/Autopilot.ts')) as typeof import('../src/player/Autopilot.ts');
const { hillsBetween } = (await import(root + '/src/world/Track.ts')) as typeof import('../src/world/Track.ts');
const { STAGES, TOUR } = (await import(root + '/src/world/Stages.ts')) as typeof import('../src/world/Stages.ts');
const { Rng } = (await import(root + '/src/utils/Random.ts')) as typeof import('../src/utils/Random.ts');
// Try other values without changing the file: TUNE='{"diveSlopeGain":2}'
Object.assign(PHYSICS, JSON.parse(process.env.TUNE ?? '{}'));

/** Hills to choose from. Everywhere else the road is level for a while, or missing. */
const ROLLING = new Set(['rollers', 'range', 'ripples', 'spans', 'waves', 'valley', 'camel', 'climb', 'descent']);

type Thumb = (b: BicyclePhysics, track: Track, dt: number) => boolean;

const mark = { x: 0, y: 0, slope: 0, time: 0, perfect: false, rough: false };
/**
 * Holds on the way down, a tenth of a second or a little more too late, and sleeps through one hill in ten. In the air he waits
 * until he falls, and lets go on where the mark on the road shows a good landing.
 */
export const casual = (seed: number): Thumb => {
  const rng = new Rng(seed ^ 77);
  let want = false;
  let held = false;
  let lag = 0;
  return (b, track, dt) => {
    const c = b.platform && b.mode === 'ground' ? b.platform.curve : track.ground;
    const seen = c.slope(b.cx) < -0.08 && (b.mode !== 'air' || (b.vy < 0 && (b.diving || !b.forecast(track, mark) || mark.slope > -0.08)));
    if (seen !== want) {
      want = seen;
      lag = rng.range(0.1, 0.15) + (seen && rng.chance(0.1) ? 9 : 0);
    }
    lag -= dt;
    if (lag <= 0) held = want;
    return held;
  };
};
/** Plans every flight, and likes it up there. */
export const good = (): Thumb => {
  const pilot = new Autopilot();
  return (b, track, dt) => pilot.decide(b, track, dt).dive;
};

interface Top { x: number; y: number; low: number; lowY: number }
/** The hills of a road: every crest with the valley in front of it, told from bumps like `hillsBetween` does. */
const tops = (track: Track, to: number): Top[] => {
  const out: Top[] = [];
  let climbing = false;
  let mark = track.ground.y(0);
  let at = 0;
  let low = 0;
  let lowY = 0;
  for (let x = 1; x <= to; x += 0.5) {
    const y = track.ground.y(x);
    if (climbing ? y > mark : y < mark) {
      mark = y;
      at = x;
    } else if (climbing ? y < mark - 1.2 : y > mark + 2.5) {
      if (climbing) out.push({ x: at, y: mark, low, lowY });
      else [low, lowY] = [at, mark];
      climbing = !climbing;
      mark = y;
      at = x;
    }
  }
  return out;
};

const trial = new Bike();
let landed: Landing | null = null;
let crashed = false;
trial.listener = { onLand: (_b, l) => { if (l.airtime > 0.35) landed ??= { ...l }; }, onCrash: () => (crashed = true) };
interface Try { hills: number; airtime: number; v: number; quality: string }
/** From the valley on, or from anywhere: holds for `hold` seconds, and presses again `press` seconds after take-off. */
const leap = (track: Track, x: number, v: number, hold: number, press = Infinity): Try => {
  trial.ghost = true;
  trial.spawn(track, x, v);
  landed = null;
  crashed = false;
  let up = 0;
  let speed = 0;
  for (let t = 0; t < 9 && !landed && !crashed; t += PHYSICS_DT) {
    if (trial.mode === 'air' && !up) speed = trial.speed;
    up = trial.mode === 'air' ? up + PHYSICS_DT : 0;
    trial.step({ dive: t < hold || up > press, lean: 0, boost: false }, track);
    if (trial.cx > x + 260) break;
  }
  const l = landed as Landing | null;
  return l && !crashed ? { hills: hillsBetween(track.ground, l.x - l.distance, l.x), airtime: l.airtime, v: speed, quality: l.quality } : { hills: -1, airtime: 0, v: 0, quality: 'crash' };
};
/** The most hills in one flight from this crest by somebody who comes through the valley at `v`. */
const best = (track: Track, top: Top, v: number): Try => {
  let out: Try = { hills: 0, airtime: 0, v: 0, quality: '-' };
  const reach = (top.x - top.low) / Math.max(6, v);
  for (const k of [0, 0.35, 0.55, 0.7, 0.8, 0.9, 1, 1.1, 1.25]) {
    let r = leap(track, top.low, v, k * reach);
    if (r.hills > out.hills && r.quality === 'poor') {
      for (const p of [0.55, 0.75, 0.9]) {
        const q = leap(track, top.low, v, k * reach, r.airtime * p);
        if (q.hills >= r.hills && q.quality !== 'poor') { r = q; break; }
      }
    }
    if (r.hills > out.hills && r.quality !== 'poor') out = r;
  }
  return out;
};
/** The slowest way through the valley that still gets over `n` hills from this crest, or Infinity. */
const need = (track: Track, top: Top, n: number): number => {
  for (let v = 12; v <= 38; v += 2) if (best(track, top, v).hills >= n) return best(track, top, v - 1).hills >= n ? v - 1 : v;
  return Infinity;
};
/** Down to a crawl on this crest. How many dives, and how many seconds, until he flies over a hill? 9 dives are never, or a fall. */
const comeback = (track: Track, list: Top[], i: number, thumb: Thumb): { dives: number; seconds: number } => {
  trial.ghost = true;
  trial.spawn(track, list[i]!.x + 0.5, 9.5);
  landed = null;
  crashed = false;
  for (let t = 0; t < 30 && !crashed; t += PHYSICS_DT) {
    trial.step({ dive: thumb(trial, track, PHYSICS_DT), lean: 0, boost: false }, track);
    const l = landed as Landing | null;
    if (!l) continue;
    const from = l.x - l.distance;
    if (hillsBetween(track.ground, from, l.x) > 0) return { dives: list.filter((q) => q.x > list[i]!.x + 1 && q.x < from + 6).length, seconds: t - l.airtime };
    landed = null;
  }
  return { dives: 9, seconds: 30 };
};

const pct = (n: number, of: number): string => `${Math.round((100 * n) / Math.max(1, of))}%`;
const mid = (v: number[], p = 0.5): number => [...v].sort((a, b) => a - b)[Math.floor(v.length * p)] ?? NaN;
const f1 = (n: number): string => n.toFixed(1);

const sum = { crests: 0, never1: 0, never2: 0, two1: 0, two2: 0 };
const bySection = new Map<string, { n: number; never1: number; slow1: number; never2: number; need1: number[]; need2: number[]; gap: number[]; tall: number[] }>();
const stuck: string[] = [];
/** Seconds from a crawl to a flight over a hill, for every crest. */
const again = { good: [] as number[], casual: [] as number[] };
for (let stage = 0; stage < TOUR; stage++) {
  const flights = { casual: [0, 0, 0, 0], good: [0, 0, 0, 0] };
  const speeds = { casual: [] as number[], good: [] as number[] };
  const falls = { casual: 0, good: 0 };
  const airs: number[] = [];
  let km = 0;
  let crests = 0;
  let never1 = 0;
  let never2 = 0;
  let two1 = 0;
  let two2 = 0;
  for (let c = 0; c < courses; c++) {
    const seed = 1 + c * 7919;
    for (const who of ['casual', 'good'] as const) {
      const s = new Session();
      s.start({ mode: 'endless', seed, stage, stay: true, intro: false, auto: false, best: 0 });
      s.listener = {
        onLand: (l, _s, _r, hills) => {
          flights[who][Math.min(3, hills)]!++;
          if (hills > 1) airs.push(l.airtime);
        },
        onCrash: () => {
          falls[who]++;
          s.helmets = 3;
        },
      };
      const thumb = who === 'casual' ? casual(seed) : good();
      let slope = -1;
      for (let i = 0; i < 120 * 200 && s.bike.cx < metres; i++) {
        s.input.dive = thumb(s.bike, s.track, PHYSICS_DT);
        s.step();
        const m = s.track.ground.slope(s.bike.cx);
        if (slope > 0 && m <= 0 && s.bike.mode !== 'crash') speeds[who].push(s.bike.speed);
        slope = m;
      }
      if (who === 'good') km += s.bike.cx / 1000;
    }
    // The same road again, crest by crest.
    const s = new Session();
    s.start({ mode: 'endless', seed, stage, stay: true, intro: false, auto: false, best: 0 });
    for (let x = 0; x < metres; x += 40) s.gen.update(x, true);
    const list = tops(s.track, metres + 60);
    const name = (x: number): string => s.gen.log.find((e) => x >= e.x0 && x < e.x1)?.name ?? '?';
    for (let i = 2; i < list.length - 2; i++) {
      const [top, next, third] = [list[i]!, list[i + 1]!, list[i + 2]!];
      let rolling = true;
      for (let x = top.low; x <= next.x + 6; x += 3) if (!ROLLING.has(name(x)) || s.track.ground.isGap(x)) rolling = false;
      if (!rolling) continue;
      let far = true;
      for (let x = next.x; x <= third.x + 6; x += 3) if (!ROLLING.has(name(x)) || s.track.ground.isGap(x)) far = false;
      crests++;
      const n1 = need(s.track, top, 1);
      const n2 = far ? need(s.track, top, 2) : NaN;
      const { dives, seconds } = comeback(s.track, list, i, good());
      again.good.push(seconds);
      again.casual.push(comeback(s.track, list, i, casual(seed + i)).seconds);
      if (n1 === Infinity) never1++;
      if (dives <= 2) two1++;
      if (dives <= 3) two2++;
      if (n1 === Infinity) stuck.push(`${STAGES[stage]!.id} course ${seed} at ${top.x.toFixed(0)} m (${name(top.x)} → ${name(next.x)}): next hill ${f1(next.y - next.lowY)} m high, ${f1(next.x - top.x)} m on, ${f1(next.y - top.y)} m higher`);
      if (far && n2 === Infinity) never2++;
      const k = name(top.x);
      let e = bySection.get(k);
      if (!e) bySection.set(k, (e = { n: 0, never1: 0, slow1: 0, never2: 0, need1: [], need2: [], gap: [], tall: [] }));
      e.n++;
      if (n1 === Infinity) e.never1++;
      else e.need1.push(n1);
      if (far && n2 === Infinity) e.never2++;
      else if (far) e.need2.push(n2);
      if (dives > 2) e.slow1++;
      e.gap.push(next.x - top.x);
      e.tall.push(next.y - next.lowY);
    }
  }
  sum.crests += crests; sum.never1 += never1; sum.never2 += never2; sum.two1 += two1; sum.two2 += two2;
  const row = (who: 'casual' | 'good'): string => {
    const f = flights[who];
    const v = speeds[who];
    return `${who}: per km ${f1(f[1]! / km)} one, ${f1(f[2]! / km)} two, ${f1(f[3]! / km)} three; at crests ${f1(mid(v))} m/s (${f1(mid(v, 0.1))}–${f1(mid(v, 0.9))}); ${f1(falls[who] / km)} falls`;
  };
  console.log(`${STAGES[stage]!.id.padEnd(17)}${row('casual')}\n${' '.repeat(17)}${row('good')}; doubles last ${f1(mid(airs))} s, at most ${f1(mid(airs, 0.99))}\n${' '.repeat(17)}${crests} crests: one is never possible at ${pct(never1, crests)}, two never at ${pct(never2, crests)}; from a crawl he flies over a hill after two dives at ${pct(two1, crests)}, after three at ${pct(two2, crests)}`);
}
console.log(`\nALL ${sum.crests} crests: one never possible ${pct(sum.never1, sum.crests)}, two never ${pct(sum.never2, sum.crests)}; from a crawl over a hill after two dives ${pct(sum.two1, sum.crests)}, after three ${pct(sum.two2, sum.crests)}; seconds until he takes off for it: good ${f1(mid(again.good))} (90 %: ${f1(mid(again.good, 0.9))}), casual ${f1(mid(again.casual))} (75 %: ${f1(mid(again.casual, 0.75))})`);
for (const [k, e] of [...bySection].sort((a, b) => b[1].n - a[1].n)) {
  console.log(`  ${k.padEnd(10)}${String(e.n).padStart(4)} crests  next hill ${f1(mid(e.tall))} m high, ${f1(mid(e.gap))} m on   one: never ${pct(e.never1, e.n)}, more than two dives from a crawl ${pct(e.slow1, e.n)}, needs ${f1(mid(e.need1))} (90 %: ${f1(mid(e.need1, 0.9))})   two: never ${pct(e.never2, e.n)}, needs ${f1(mid(e.need2))}`);
}
// First rides: when does he fly over his first hill, and over his first two?
for (const who of ['casual', 'good'] as const) {
  const first: number[][] = [[], []];
  for (let c = 0; c < courses * 3; c++) {
    const seed = 1 + c * 7919;
    const s = new Session();
    s.start({ mode: 'endless', seed, stage: 0, stay: false, intro: true, auto: false, best: 0 });
    const at = [Infinity, Infinity];
    s.listener = { onLand: (_l, _s, _r, hills) => { for (const n of [0, 1]) if (hills > n) at[n] = Math.min(at[n]!, s.time); }, onCrash: () => (s.helmets = 3) };
    const thumb = who === 'casual' ? casual(seed) : good();
    while (s.time < 240 && at[1] === Infinity) {
      s.input.dive = thumb(s.bike, s.track, PHYSICS_DT);
      s.step();
    }
    at.forEach((t, n) => first[n]!.push(t));
  }
  console.log(`first ride, ${who}: over a hill after ${first.map((v) => `${mid(v).toFixed(0)} s (25/75/90 %: ${mid(v, 0.25).toFixed(0)}/${mid(v, 0.75).toFixed(0)}/${mid(v, 0.9).toFixed(0)})`).join(', over two after ')}`);
}
if (process.env.STUCK) console.log(stuck.slice(0, Number(process.env.STUCK)).join('\n'));

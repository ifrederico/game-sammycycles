/**
 * Listens to whole rides exactly as the game mixes them, and judges them like a mastering engineer. Faster than real time, and without a sound card:
 *   node tools/audio/listen.ts <url> <out folder> <ride> …
 *     york:<evening>[:<CLUMSY|CASUAL|GOOD|PERFECT>[:<seed>]]   a ride out from the red light to half a minute behind the river
 *     hills:<stage>[:<seconds>[:<seed>]]                       from this neighbourhood on (0 to 9), with somebody on the bike who is good, but no machine
 *     title[:<seconds>]
 *     deeds:<stage>[:<seconds>[:<seed>]]                       every deed of the hills over and over to the song of this neighbourhood: how big is the answer to it?
 * TUNE='{"gravity":20}' lets the bicycle ride with other numbers on the hills (see src/physics/PhysicsConfig.ts), FLIPS=0.3 turns on three jumps of ten, once or twice as the
 * jump allows, and BEST=1200 is the distance to beat.
 * For every ride it leaves a WAV, a spectrogram and a JSON file with everything that was measured. `curves.ts` draws the loudness of all of them.
 *
 * The page gets an OfflineAudioContext instead of a real one. The clock stops at every frame of the game, the game moves on by one frame, and the
 * engine does whatever it does. Besides the finished mix it hands out what goes into it: the noises by themselves, and all they have to be heard over.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer, { type Browser } from 'puppeteer-core';
import { SONGS } from '../../src/systems/AudioManifest.ts';
import { RATE, SPEAKER, differ, hear, loudness, quantile, thirds, width, writeWav, type Heard, type Noise } from './ears.ts';
import { OTHER } from './rideout-score.ts';
import { chordAt, chordInfo, timeOf } from './score.ts';
import { NOTES_IN } from './sfx.ts';
import { SCORES, type SongName } from './songs.ts';

const [url = 'http://localhost:5173/', folder = '/tmp/listen', ...rides] = process.argv.slice(2);
const PUBLIC = fileURLToPath(new URL('../../public', import.meta.url));

/** What the page tells about a ride, apart from the sound itself. */
interface Told {
  noises: Noise[];
  /** Loops that have been started: songs, and everything that goes on for a while. */
  loops: { file: string; at: number; offset: number }[];
  /** The sixtieths of a second in which the other bass is heard. */
  turned: number[];
  /** dB the limiter takes away, 60 times a second. */
  squeeze: number[];
  /** Seconds, and what happened then: parts, falls, the river. */
  marks: [number, string][];
  /** On the hills: seconds, what he has done, and how many perfect ones in a row that makes (-1: the row is over). */
  deeds: [number, string, number][];
  /** Seconds in which the band held its breath. */
  breaths: [number, number][];
  /** On the hills: km/h, 60 times a second, and below zero while he flies. */
  speed: number[];
  /** Seconds in which the ride is on. */
  from: number;
  to: number;
  info: string;
  /** Seconds for which each of the band was heard during the ride, and for which it had no bass, because he flew. */
  band: Record<string, number>;
  light: number;
}

/** Runs in the page: the clock, the taps, and a list of every sound that starts. */
const WIRE = `
  const wire = (seconds) => {
    const off = new OfflineAudioContext(6, seconds * ${RATE}, ${RATE});
    Object.defineProperty(off, 'state', { get: () => 'running' });
    off.resume = () => Promise.resolve();
    const real = off.destination, merger = off.createChannelMerger(6), two = (n) => { const g = off.createGain(); g.channelCount = n; g.channelCountMode = 'explicit'; return g; };
    merger.connect(real);
    const out = two(2);
    Object.defineProperty(off, 'destination', { get: () => out });
    const tap = (node, k, gain, mono) => {
      const g = two(mono ? 1 : 2), split = off.createChannelSplitter(2);
      g.gain.value = gain;
      node.connect(g);
      if (mono) return g.connect(merger, 0, k);
      g.connect(split);
      split.connect(merger, 0, k);
      split.connect(merger, 1, k + 1);
    };
    tap(out, 0, 1);
    window.AudioContext = function () { return off; };
    const told = { noises: [], loops: [], turned: [], squeeze: [], marks: [], deeds: [], breaths: [], speed: [], from: 0, to: seconds, info: '', band: {}, light: 0 };
    let limit = null;
    const comp = off.createDynamicsCompressor.bind(off);
    off.createDynamicsCompressor = () => (limit = comp());
    const go = OfflineAudioContext.prototype.resume, hold = OfflineAudioContext.prototype.suspend;
    return {
      off, told,
      /** After the engine has been built. */
      listen(A, SFX) {
        const own = 0.88;
        tap(A.tone, 2, own);
        tap(A.buses.effects, 4, own, true);
        tap(A.gap, 5, own, true);
        let from = null;
        const place = A.from.bind(A), shot = A.shot.bind(A), across = A.across.bind(A);
        A.from = (name, volume, rate, side, near, ...rest) => { from = { side, cut: 900 + 15000 * near }; try { return place(name, volume, rate, side, near, ...rest); } finally { from = null; } };
        A.across = (name, take, volume, r0, r1, a, b) => { from = { side: (a + b) / 2, cut: 20000 }; try { return across(name, take, volume, r0, r1, a, b); } finally { from = null; } };
        A.shot = (name, take, volume, rate, at, to, skip = 0, ...rest) => {
          const src = shot(name, take, volume, rate, at, to, skip, ...rest);
          const way = to === A.buses.music ? 'music' : to === A.buses.effects || to === A.story || from ? 'effects' : 'street';
          if (src) told.noises.push({ name, file: SFX[name].files[take], at: Math.max(at, off.currentTime), rate, skip, side: from ? from.side : null, cut: from ? from.cut : 20000, way,
            gain: SFX[name].gain * volume * own * A.buses[way === 'street' ? 'ambience' : way].gain.value });
          return src;
        };
        const loop = A.makeLoop.bind(A);
        A.makeLoop = (a, to, at, offset = 0) => { const l = loop(a, to, at, offset); if (l) told.loops.push({ file: a.file, at, offset }); return l; };
      },
      frames(A, each) {
        let other = false;
        const frame = async (t) => {
          await each(t);
          told.squeeze.push(limit ? limit.reduction : 0);
          // The faders are set a moment before the bar they are for.
          const s = A.band;
          if (s && s.bar <= s.grid.stepAt(t - s.zero) / 16) other = !!s.stems.other && s.stems.other.want > 0;
          if (other) told.turned.push(Math.round(t * 60));
          if (t < told.from || t > told.to || !A.band) return;
          if (A.weight.want > 90) told.light += 1 / 60;
          for (const [k, l] of Object.entries(A.band.stems)) if (l.want > 0.01) told.band[k] = (told.band[k] || 0) + 1 / 60;
        };
        for (let i = 1; i / 60 < seconds; i++) hold.call(off, i / 60).then(() => frame(i / 60)).finally(() => go.call(off));
      },
      async done(port) {
        const buf = await off.startRendering();
        for (let c = 0; c < 6; c++) await fetch('http://127.0.0.1:' + port + '/' + c, { method: 'POST', mode: 'no-cors', body: buf.getChannelData(c) });
        return told;
      },
    };
  };
  /** Whatever has been asked for in this frame is there before the clock goes on: it runs faster here than any line. */
  const need = async (A) => { for (let n = -1; n !== A.loading.size;) { n = A.loading.size; await Promise.all(A.loading.values()); } };
  /** Since when the band holds its breath. */
  let since = 0;
  const hush = (A) => { const t = A.context.currentTime; if (A.holds && !since) since = t; else if (!A.holds && since) { w.told.breaths.push([since, t]); since = 0; } };
  /** Everything that has been asked for is there. */
  const there = async (A, calm = 8) => { for (let i = 0, last = -1, n = 0; i < 600 && n < calm; i++) { await new Promise((r) => setTimeout(r, 60)); n = A.buffers.size === last && A.buffers.size ? n + 1 : 0; last = A.buffers.size; } };
`;

/** The rules of the ride out and the engine, without a picture. */
const york = (evening: number, skill: string, seed: number, port: number): string => `(async () => {
  ${WIRE}
  const [{ Audio }, { RideOut, idle }, pilots, { DEFAULT_SETTINGS }, { SFX }] = await Promise.all(['systems/Audio', 'rideout/RideOut', 'rideout/Pilot', 'systems/Storage', 'systems/AudioManifest'].map((f) => import('/src/' + f + '.ts')));
  const w = wire(210), A = new Audio({ ...DEFAULT_SETTINGS }), { told } = w;
  A.openRideOut();
  A.wake();
  w.listen(A, SFX);
  await there(A);
  const skill = { CLUMSY: { reacts: 0.55, misses: 1.1, slides: 5, swings: 0.25, rests: 30, tricks: false } }['${skill}'] ?? pilots['${skill}'];
  const ride = new RideOut(${seed}, undefined, ${evening}), pilot = new pilots.RidePilot(skill, ${seed});
  let now = 0, over = 0;
  told.to = 210;
  ride.listener = (h) => {
    if (h.kind === 'section' || h.kind === 'go' || h.kind === 'finish' || h.kind === 'block' || (h.kind === 'fall' && h.who === 'sammy')) told.marks.push([now, h.kind === 'section' ? h.id : h.kind]);
    if (h.kind === 'go') told.from = now;
    if (h.kind === 'finish') told.to = now;
    A.rideOut(h, ride);
  };
  w.frames(A, async (t) => {
    now = t;
    for (let k = 0; k < 2; k++) ride.step(ride.phase === 'over' ? idle() : pilot.decide(ride, 1 / 120), 1 / 120);
    A.along(ride, 1 / 60, false);
    await need(A);
    if (ride.phase === 'over' && !over) told.marks.push([(over = now), 'over']);
  });
  await w.done(${port});
  told.info = 'place ' + ride.place + ' (needs ' + ride.evening.needs + ') after ' + ride.tally.seconds.toFixed(1) + ' s, ' + ride.tally.falls + ' falls, ' + ride.tally.blocks + ' blocks';
  return told;
})()`;

/** Nobody rides: he flies as far as each deed takes, one every five seconds, and comes down perfectly. */
const deeds = (stage: number, seconds: number, seed: number, port: number): string => `(async () => {
  ${WIRE}
  const [{ Audio }, { DEFAULT_SETTINGS }, { SFX }] = await Promise.all(['systems/Audio', 'systems/Storage', 'systems/AudioManifest'].map((f) => import('/src/' + f + '.ts')));
  const w = wire(${seconds}), A = new Audio({ ...DEFAULT_SETTINGS }), { told } = w;
  A.wake();
  w.listen(A, SFX);
  A.place(${stage});
  await there(A, 20);
  let dice = ${seed};
  const roll = () => (dice = (dice * 48271) % 2147483647) / 2147483647;
  // Seconds in the air, metres up, hills, turns.
  const DEEDS = { hop: [0.5, 1.5, 0, 0], 'one hill': [0.75, 4, 1, 0], 'two hills': [1.1, 6, 2, 0], flip: [1.2, 7, 1, 1], 'three hills': [1.3, 8, 3, 0], double: [1.75, 11, 2, 2], 'new best': [0, 0, 0, 0] };
  const r = { riding: true, alone: false, speed: 21, danger: 0, grounded: true, push: 0.2, crank: 0, air: 0, boosting: false, multiplier: 2, under: false, rain: 0, paused: false, energy: 0.85, x: 0, height: 0, vy: 0, airTime: 0, feat: false, ahead: Infinity, surface: 'street', wet: 0, snow: 0 };
  let bag = [], next = '', at = 4, row = 3;
  w.frames(A, async (t) => {
    if (!next) {
      if (!bag.length) bag = Object.keys(DEEDS).map((k) => [roll(), k]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
      next = bag.pop();
    }
    const [air, high, hills, turns] = DEEDS[next];
    // Up at once and down again: a road that falls away under him is left out.
    const up = air ? 1 - (at - t) / air : -1, flies = up > 0 && up < 1;
    r.airTime = flies ? up * air : 0;
    r.height = flies ? 4 * high * up * (1 - up) : 0;
    r.vy = flies ? (4 * high * (1 - 2 * up)) / air : 0;
    r.air = Math.min(1, r.height / 14);
    r.grounded = !flies;
    r.feat = flies && hills > 0 && up > 0.45;
    r.x += r.speed / 60;
    if (t >= at) {
      told.deeds.push([t, next + (A.holds ? ' after a breath' : ''), 0]);
      if (next === 'new best') A.play('new-best');
      else {
        A.land({ quality: 'perfect', impact: 0, flips: turns }, ++row, false, hills);
        if (turns) A.play(turns > 1 ? 'trick-double' : 'trick');
      }
      at += next === 'new best' ? 6.5 : 4.5 + roll();
      next = '';
    }
    A.update(r, 1 / 60);
    hush(A);
    await need(A);
  });
  await w.done(${port});
  told.info = told.deeds.length + ' deeds';
  return told;
})()`;

/** The whole game without painting. */
const hills = (stage: number, seconds: number, seed: number, title: boolean, port: number): string => `(async () => {
  ${WIRE}
  const g = window.__sammy, A = g.audio, w = wire(${seconds}), { told } = w;
  g.loop.manual = true;
  const [{ Autopilot }, { SFX }, { STAGES }, { PHYSICS }] = await Promise.all(['player/Autopilot', 'systems/AudioManifest', 'world/Stages', 'physics/PhysicsConfig'].map((f) => import('/src/' + f + '.ts')));
  Object.assign(PHYSICS, ${process.env.TUNE ?? '{}'});
  const pilot = new Autopilot();
  pilot.reaction = 0.045;
  let dice = ${seed};
  const roll = () => (dice = (dice * 48271) % 2147483647) / 2147483647;
  if (!${title}) {
    g.stack.length = 0; g.input.menus = false; g.state.to('ride');
    g.begin({ mode: 'endless', seed: ${seed}, stage: ${stage}, route: null, stay: false, intro: false, auto: false, best: ${Number(process.env.BEST ?? 1e9)} });
  }
  g.renderer.render = () => {};
  A.wake();
  w.listen(A, SFX);
  A.place(${stage});
  if (!${title}) told.marks.push([0.1, STAGES[${stage}].name.toLowerCase()]);
  await there(A, 20);
  const near = g.effects.onStage.bind(g.effects);
  g.effects.onStage = (s, c) => { told.marks.push([w.off.currentTime, STAGES[s].name.toLowerCase()]); near(s, c); };
  const fell = g.effects.onCrash.bind(g.effects);
  g.effects.onCrash = (c) => { told.marks.push([w.off.currentTime, 'fall']); told.deeds.push([w.off.currentTime, 'fall', -1]); fell(c); };
  /** What he does, by its name: the bigger it is, the more there has to be to hear. "row" says how many perfect ones in a row, 0 if this was none of them, and -1 if it is over. */
  const deed = (name, row = 0) => told.deeds.push([w.off.currentTime, name, row]);
  const { onLand, onBest, onOneWheel } = g.effects;
  g.effects.onLand = function (l, row, raised, hills) {
    const n = Math.abs(l.flips);
    if (l.airtime > 0.16) deed(l.quality === 'poor' ? 'poor' : n > 1 ? 'double' : n ? 'flip' : l.quality !== 'perfect' ? 'not quite' : hills > 2 ? 'three hills' : hills > 1 ? 'two hills' : hills ? 'one hill' : 'hop', l.quality === 'perfect' ? row : l.quality === 'poor' ? -1 : 0);
    onLand.apply(this, arguments);
  };
  g.effects.onBest = function () { deed('new best'); onBest.apply(this, arguments); };
  g.effects.onOneWheel = function (m) { if (m >= 15) deed('one wheel'); onOneWheel.apply(this, arguments); };
  const { BicyclePhysics } = await import('/src/physics/BicyclePhysics.ts');
  const ghost = new BicyclePhysics();
  ghost.ghost = true;
  /** What becomes of a turn if he leans for so many seconds from here on. */
  const turns = (hold, lean) => {
    const { bike, track } = g.session, how = { dive: false, lean: 0, boost: false };
    for (const [k, v] of Object.entries(bike)) if (typeof v !== 'object' && typeof v !== 'function') ghost[k] = v;
    ghost.platform = bike.platform;
    ghost.loop = bike.loop;
    ghost.ghost = true;
    let done = 0, over = false;
    ghost.listener = new Proxy({}, { get: (_, k) => k === 'onLand' ? (b, l) => { over = true; done = l.quality === 'poor' ? 0 : Math.abs(l.flips); } : k === 'onCrash' ? () => { over = true; } : () => {} });
    for (let t = 0; t < 4 && !over; t += 1 / 120) { how.lean = t < hold ? lean : 0; ghost.step(how, track, 1 / 120); }
    return done;
  };
  const plan = (n, lean) => { const good = []; for (let h = 0.3; h < 2; h += 0.05) if (turns(h, lean) === n) good.push(h); return good[good.length >> 1] ?? 0; };
  let late = 0, wheel = 0, boost = false, flew = false, hold = 0, way = 0;
  const drive = () => {
    const d = pilot.decide(g.session.bike, g.session.track, 1 / 60), { bike } = g.session, { ride } = g.input;
    const flies = bike.mode === 'air';
    if (flies && !flew && hold <= 0 && ${Number(process.env.FLIPS ?? 0)} && roll() < ${Number(process.env.FLIPS ?? 0)}) {
      way = roll() < 0.6 ? -1 : 1;
      hold = plan(2, way) || plan(1, way);
    }
    flew = flies;
    if (hold > 0) {
      hold -= 1 / 60;
      ride.dive = false;
      ride.lean = hold > 0 ? way : 0;
      return;
    }
    // A thumb that is a little late every now and then, a boost when there is one, and a wheelie on a good stretch.
    if (d.dive !== ride.dive && --late < 0) { ride.dive = d.dive; late = roll() < 0.5 ? 0 : Math.floor(roll() * 7); }
    boost = boost ? roll() > 0.02 : roll() < 0.004;
    ride.boost = boost;
    wheel = wheel > 0 ? wheel - 1 : bike.mode === 'ground' && roll() < 0.0016 ? 70 : 0;
    ride.lean = wheel > 0 ? -1 : d.lean;
  };
  if (!${title}) w.frames(A, async () => { g.session.helmets = 3; g.advance(1 / 60, 60, drive); told.speed.push(Math.round(g.session.speed * 3.6) * (g.session.bike.mode === 'air' ? -1 : 1)); hush(A); await need(A); });
  else w.frames(A, () => g.advance(1 / 60, 60));
  await w.done(${port});
  const s = g.session.scoring.stats;
  told.info = s.perfects + ' perfect landings, ' + s.stars + ' stars, ' + Math.round(g.session.bike.cx) + ' m';
  return told;
})()`;

/** Who plays the bass of which song. */
const BASS = /song-([\w-]+)-(?:bed|other)/;

/** Notes against the chord and the beat of the song under them: share in the chord, share outside chord and scale, and how many were off the beat. */
const tuning = (told: Told): string => {
  const beds = told.loops.filter((l) => BASS.test(l.file)).map((l) => ({ name: BASS.exec(l.file)![1] as SongName, zero: l.at + 0.25 - l.offset, at: l.at }));
  const turned = new Set(told.turned);
  let count = 0, off = 0, notes = 0, chord = 0, bad = 0;
  for (const s of told.noises) {
    const key = s.file.replace(/^audio\/sfx-|\.mp3$/g, '');
    const midi = NOTES_IN[key] ?? NOTES_IN[key.replace(/-\d+$/, '')];
    const bed = beds.filter((b) => b.at <= s.at + 0.02).at(-1);
    // Behind the river there is no beat any more that one could miss.
    if (!midi || !bed || s.way !== 'effects' || /block|stage|unlock/.test(s.name) || s.at > told.to) continue;
    const score = SCORES[bed.name];
    const steps = (score.bars ?? 16) * 16, loop = timeOf(score, steps - 0.001);
    const at = (((s.at - bed.zero) % loop) + loop) % loop;
    const other = turned.has(Math.round((s.at + 0.014) * 60)) ? OTHER[bed.name as keyof typeof OTHER] : undefined;
    let near = 0, gap = 9;
    for (let i = 0; i <= steps * 2; i++) { const d = Math.abs(timeOf(score, i / 2) - at); if (d < gap) { gap = d; near = i / 2; } }
    count++;
    if (gap > 0.014) off++;
    const c = chordInfo(chordAt(other ?? score, (near % steps) + 0.01).sym);
    for (const m of midi) {
      const pc = ((Math.round(m + 12 * Math.log2(s.rate)) % 12) + 12) % 12;
      notes++;
      if (c.tones.includes(pc)) chord++;
      else if (!c.tensions.includes(pc)) bad++;
    }
  }
  return count ? `${count} tuned noises: ${((chord / notes) * 100).toFixed(0)} % of their notes in the chord, ${((bad / notes) * 100).toFixed(0)} % foreign to it, ${off} off the beat` : 'no tuned noises';
};

/** How much louder it gets within 1.2 seconds of whatever he has done (LU over the 1.2 before), from the smallest to the biggest; and whether one hears a row grow. */
const answers = (told: Told, blink: readonly number[], music: Float32Array, mix: Float32Array): string[] => {
  const by = new Map<string, number[]>();
  for (const [t, name] of told.deeds) {
    const i = Math.round(t * 10), before = blink.slice(Math.max(0, i - 12), i), after = blink.slice(i, i + 12);
    if (before.length === 12 && after.length === 12) by.set(name, [...(by.get(name) ?? []), Math.max(...after) - before.reduce((p, q) => p + q, 0) / 12]);
  }
  const mean = (x: readonly number[]): number => x.reduce((p, q) => p + q, 0) / x.length;
  const list = [...by].sort((x, y) => mean(x[1]) - mean(y[1])).map(([k, v]) => `${k} ${mean(v).toFixed(1)} (${v.length})`);
  // The highest note within half a second of a landing is the one that stays in the ear.
  let last = 0, count = 0, lower = 0, deep = 0;
  const tops: number[][] = [];
  let n = 0;
  for (const [t, , row] of told.deeds) {
    if (row <= 0) { if (row) last = n = 0; continue; }
    const notes = told.noises.filter((s) => s.name === 'chime' && s.at >= t && s.at < t + 0.5).map((s) => NOTES_IN[s.file.replace(/^audio\/sfx-|\.mp3$/g, '')]![0]! + 12 * Math.log2(s.rate));
    if (!notes.length) continue;
    const top = Math.round(Math.max(...notes));
    if (n++) { count++; if (top < last) { lower++; deep = Math.max(deep, last - top); } }
    (tops[n] ??= []).push(top);
    last = top;
  }
  const held = told.breaths.map(([a, b]) => b - a);
  // How quiet that is, from an eighth of a second into it to its end, against the second before.
  const loud = (x: Float32Array, from: number, to: number): number => { let e = 0; const a = Math.round(from * RATE), b = Math.round(to * RATE); for (let i = a + 1; i < b; i++) e += (x[i]! - x[i - 1]!) ** 2; return 10 * Math.log10(e / (b - a) + 1e-12); };
  const falls = (x: Float32Array): string => quantile(told.breaths.filter(([a, b]) => b - a > 0.3).map(([a, b]) => loud(x, a + 0.12, b) - loud(x, a - 1, a)), 0.5).toFixed(0);
  return [
    `answers, LU: ${list.join(', ')}`,
    `the row: highest note of landing 1, 5, 10, 15, 20, 30: ${[1, 5, 10, 15, 20, 30].map((k) => (tops[k] ? mean(tops[k]).toFixed(0) : '-')).join(' ')}; lower than the one before in ${lower} of ${count}, by ${deep} at most`,
    ...(held.length ? [`the band held its breath ${held.length} times, for ${Math.min(...held).toFixed(2)} to ${Math.max(...held).toFixed(2)} s, usually ${quantile(held, 0.5).toFixed(2)}: the band falls by ${falls(music)} dB, all there is to hear by ${falls(mix)}`] : []),
  ];
};

/** What the ear would take for a fault: holes, seams that click, a limiter one can hear at work. */
const faults = (told: Told, music: Float32Array, blink: readonly number[], usual: number): string[] => {
  const out: string[] = [];
  const secs = (i: number): number => i / 10;
  let hole = 0;
  for (let i = Math.ceil(told.from * 10) + 10; i < Math.min(told.to * 10, blink.length); i++) {
    if (blink[i]! < usual - 9) hole++;
    else {
      if (hole >= 8) out.push(`hole of ${(hole / 10).toFixed(1)} s at ${secs(i - hole).toFixed(1)}`);
      hole = 0;
    }
  }
  // At a seam the music must not jump: the sharpest bend within 4 ms, against what is usual around it.
  const bend = (i: number): number => Math.abs(music[i + 1]! - 2 * music[i]! + music[i - 1]!);
  for (const l of told.loops) {
    if (!BASS.test(l.file)) continue;
    const long = SONGS[BASS.exec(l.file)![1] as SongName].stems.bed.length;
    for (let t = l.at + (long - l.offset); t < music.length / RATE - 1; t += long) {
      const c = Math.round(t * RATE);
      let sharp = 0;
      const around: number[] = [];
      for (let i = c - 9600; i < c + 9600; i++) (Math.abs(i - c) < 192 ? (sharp = Math.max(sharp, bend(i))) : around.push(bend(i)));
      const most = quantile(around, 0.9995);
      if (sharp > 2.5 * most && sharp > 0.01) out.push(`click at a seam, ${t.toFixed(2)} s (${(sharp / most).toFixed(1)} times as sharp)`);
    }
  }
  return out;
};

const listen = async (browser: Browser, ride: string): Promise<void> => {
  const [kind, a, b, c] = ride.split(':');
  const parts: Float32Array[] = [];
  const server = createServer((req, res) => {
    const got: Buffer[] = [];
    req.on('data', (d: Buffer) => got.push(d)).on('end', () => {
      const all = Buffer.concat(got);
      parts[Number(req.url!.slice(1))] = new Float32Array(all.buffer.slice(all.byteOffset, all.byteOffset + all.byteLength));
      res.end();
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address() as AddressInfo;
  const page = await browser.newPage();
  page.setDefaultTimeout(300000);
  page.on('pageerror', (e) => console.log('[error]', String(e)));
  await page.setViewport({ width: 390, height: 700 });
  const began = performance.now();
  let told: Told;
  if (kind === 'york' || kind === 'deeds') {
    // Any file of the server will do: this is only to be at home there.
    await page.goto(`${url}src/systems/Music.ts`);
    told = await page.evaluate(kind === 'york' ? york(Number(a ?? 1), b ?? 'GOOD', Number(c ?? 1), port) : deeds(Number(a ?? 0), Number(b ?? 120), Number(c ?? 7), port)) as Told;
  } else {
    await page.goto(`${url}?debug`, { waitUntil: 'load' });
    await page.waitForFunction('window.__sammy');
    told = await page.evaluate(kind === 'title' ? hills(0, Number(a ?? 60), 7, true, port) : hills(Number(a ?? 0), Number(b ?? 180), Number(c ?? 501), false, port)) as Told;
  }
  await page.close();
  server.close();
  const [l, r, bl, br, fx, music] = parts as [Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array];
  const name = ride.replaceAll(':', '-').toLowerCase(), out = join(folder, name);
  writeWav(`${out}.wav`, l, r);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${out}.wav`, '-lavfi', 'showspectrumpic=s=1500x420:legend=1:scale=log:fscale=log:start=40:stop=16000:drange=80:color=magma', `${out}.png`]);

  // The ride itself. What comes after the river is for whoever reads the results, and may be softer.
  const s0 = Math.round(told.from * RATE), s1 = Math.round(Math.min(l.length / RATE, told.to) * RATE);
  const L = l.slice(s0, s1), R = r.slice(s0, s1);
  const all = loudness(l, r), body = loudness(L, R), phone = loudness(L, R, SPEAKER), sides = width(L, R);
  const squeeze = told.squeeze.slice(Math.round(told.from * 60) + 60, Math.round(told.to * 60));
  const over = (d: number): number => (squeeze.filter((x) => x < -d).length / squeeze.length) * 100;
  console.log(`\n${ride}: ${told.info}   (${((performance.now() - began) / 1000).toFixed(0)} s)`);
  console.log(`  loudness ${body.whole} LUFS, range ${body.range} LU, true peak ${all.peak} dB; on a phone ${phone.whole} LUFS, range ${phone.range} LU`);
  console.log(`  limiter over 1 dB in ${over(1).toFixed(0)} % of the time, over 3 dB in ${over(3).toFixed(0)} %, most ${(-Math.min(...squeeze)).toFixed(1)} dB; sides ${sides.sides.toFixed(1)} dB, lost in mono ${sides.lost.toFixed(1)} dB, sides below 140 Hz ${sides.lows.toFixed(0)} dB`);
  const steady = body.short.slice(30);
  console.log(`  over three seconds: ${quantile(steady, 0.02).toFixed(1)} to ${quantile(steady, 0.98).toFixed(1)} LUFS, mostly ${quantile(steady, 0.5).toFixed(1)}`);
  // Part by part: a ride has to get somewhere.
  const entries = told.loops.filter((x) => BASS.test(x.file) && x.at < told.to).map((x): [number, string] => [Math.max(x.at, told.from), BASS.exec(x.file)![1]!.replace('rideout-', '').replace('rideout', 'harlem')]);
  const starts = kind === 'york' ? entries.filter(([, k], i) => k !== entries[i - 1]?.[1]) : told.marks.filter(([, k]) => k !== 'fall');
  const mean = (from: number, to: number): number => {
    const m = all.blink.slice(Math.round((from + 1) * 10), Math.round(to * 10));
    return 10 * Math.log10(m.reduce((p, q) => p + 10 ** (q / 10), 0) / m.length);
  };
  console.log(`  part by part: ${starts.map(([t, k], i) => [k, t, starts[i + 1]?.[0] ?? told.to] as const).filter(([, t, u]) => u - t > 5).map(([k, t, u]) => `${k} ${mean(t, u).toFixed(1)}`).join(', ')}`);
  console.log(`  seconds each of the band was heard: ${Object.entries(told.band).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')}; without weight: ${told.light.toFixed(0)}`);
  // An average spectrum, in thirds, against pink noise of the same loudness: how it leans.
  const sum = new Float64Array(25);
  for (let i = s0; i + 8192 < s1; i += 24000) { const x = thirds(l, i, 8192), y = thirds(r, i, 8192); for (let k = 0; k < 25; k++) sum[k]! += x[k]! + y[k]!; }
  const level = sum.map((v) => 10 * Math.log10(v));
  const middle = quantile([...level], 0.5);
  console.log(`  spectrum in thirds from 50 Hz: ${[...level].map((v) => (v - middle).toFixed(0)).join(' ')}`);
  const wrong = faults(told, music, all.blink, quantile(steady, 0.5));
  console.log(`  ${wrong.length ? wrong.join('; ') : 'no holes, no clicks at the seams'}`);
  console.log(`  ${tuning(told)}`);
  if (told.deeds.length) for (const line of answers(told, all.blink, music, l)) console.log(`  ${line}`);

  const heard = told.noises.filter((n) => n.way === 'effects' && n.at < l.length / RATE - 0.2).map((n) => hear(n, PUBLIC, [bl, br]));
  const kinds = new Map<string, Heard[]>();
  for (const h of heard) kinds.set(h.noise.name, [...(kinds.get(h.noise.name) ?? []), h]);
  const minutes = (told.to - told.from) / 60;
  // Some have the stage to themselves: the band has stopped for them.
  const power = (from: number, to: number): number => { let e = 0; for (let i = Math.round(from * RATE); i < to * RATE; i++) e += (music[i] ?? 0) ** 2; return e / (to - from); };
  const usual = power(told.from, told.to);
  const band = (h: readonly Heard[]): number => Math.max(...h.map(({ noise: { at } }) => 10 * Math.log10(power(at + 0.15, at + 0.6) / usual + 1e-9)));
  console.log('  noise            a minute  takes  alike    Hz   dB over the music in its octave: usual, weakest tenth; phone: usual, weakest tenth; in all: usual, loudest tenth');
  const rows = [...kinds].sort((x, y) => y[1].length - x[1].length).map(([k, h]) => {
    const next = h.slice(1).map((x, i) => differ(x.print, h[i]!.print));
    return {
      name: k, count: h.length, minute: h.length / minutes, takes: new Set(h.map((x) => x.noise.file)).size, differ: next.length ? next.reduce((p, q) => p + q, 0) / next.length : NaN, hz: quantile(h.map((x) => x.hz), 0.5),
      over: quantile(h.map((x) => x.over), 0.5), overWeak: quantile(h.map((x) => x.over), 0.1), phone: quantile(h.map((x) => x.phone), 0.5), phoneWeak: quantile(h.map((x) => x.phone), 0.1),
      all: quantile(h.map((x) => x.all), 0.5), allLoud: quantile(h.map((x) => x.all), 0.9), band: band(h),
    };
  });
  for (const x of rows) {
    console.log(`  ${x.name.padEnd(15)} ${String(x.count).padStart(4)} ${x.minute.toFixed(1).padStart(5)} ${String(x.takes).padStart(5)} ${(Number.isNaN(x.differ) ? '-' : x.differ.toFixed(1)).padStart(7)} ${String(x.hz).padStart(6)}   ${[x.over, x.overWeak, x.phone, x.phoneWeak, x.all, x.allLoud].map((v) => v.toFixed(0).padStart(5)).join('')}${x.band < -12 ? `   the band is quiet (${x.band.toFixed(0)} dB)` : x.over < 5.5 || x.phone < 5.5 ? '   too soft' : x.all > 14 ? '   too loud' : ''}`);
  }
  const share = (x: Float32Array): number => loudness(x.slice(s0, s1), x.slice(s0, s1)).whole;
  console.log(`  before the limiter: band ${share(music)} LUFS, noises ${share(fx)} LUFS`);
  // What is left when no noise is sounding: tyres, hub and chain.
  const bare: number[] = [];
  const busy = told.noises.filter((n) => n.way === 'effects' && n.name !== 'pedal' && n.name !== 'breath');
  for (let t = told.from + 3; t < told.to - 1; t += 0.17) {
    if (busy.some((n) => n.at < t + 0.17 && n.at > t - 0.6)) continue;
    const i = Math.round(t * RATE), f = thirds(fx, i, 8192), m = thirds(music, i, 8192);
    bare.push(10 * Math.log10(f.reduce((p, q) => p + q, 1e-12) / m.reduce((p, q) => p + q, 1e-12)));
  }
  console.log(`  the bicycle by itself is ${quantile(bare, 0.5).toFixed(0)} dB against the band (${bare.length} moments)`);
  writeFileSync(`${out}.json`, JSON.stringify({ ride, told, body: { ...body, blink: 0, short: 0 }, blink: all.blink, short: all.short, phone: { whole: phone.whole, range: phone.range, short: loudness(l, r, SPEAKER).short }, rows, heard: heard.map((h) => ({ ...h, print: 0 })) }));
};

mkdirSync(folder, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'sammy-listen-'));
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, userDataDir: profile, protocolTimeout: 300000,
  args: ['--no-first-run', '--mute-audio', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'],
});
try {
  for (const ride of rides) await listen(browser, ride);
} finally {
  await browser.close();
  rmSync(profile, { recursive: true, force: true });
}
// Everything is written. Chrome sometimes holds on to a pipe, and that is no reason to wait.
process.exit(0);

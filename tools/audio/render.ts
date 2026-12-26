/**
 * Renders every sound in the game: `node tools/audio/render.ts [filter]`.
 *
 * Jobs run in parallel worker processes. Each renders a WAV into the temp folder and encodes an MP3 into public/audio.
 * The manifest is derived from the definitions alone, so a filtered run never leaves it half-written.
 */
import { execFile, spawn } from 'node:child_process';
import { mkdirSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderSong } from './arrange.ts';
import { OTHER } from './rideout-score.ts';
import { BARS, chordInfo } from './score.ts';
import type { Chord, Score } from './score.ts';
import { AMBIENCES, ambienceSamples, renderAmbience } from './ambience.ts';
import type { AmbienceName } from './ambience.ts';
import { KITS, KIT_SCORE, isPart, renderKit, renderPart, roundsOf } from './rideout-band.ts';
import type { KitName } from './rideout-band.ts';
import { NOTES_IN, NOTE_DEFS, SFX_DEFS, renderSfx, tuned } from './sfx.ts';
import { SCORES, loopSamples } from './songs.ts';
import type { SongName } from './songs.ts';
import { SR, loopGrid } from './synth.ts';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const outDir = join(root, 'public', 'audio');
const wavDir = join(tmpdir(), 'sammy-audio');
const PAD = 0.5;
const START = 0.25;

/** 32-bit float WAV. */
function wav(path: string, ch: Float32Array[]): void {
  const n = ch[0]!.length, c = ch.length;
  const b = Buffer.alloc(44 + n * c * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 4, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(3, 20); b.writeUInt16LE(c, 22); b.writeUInt32LE(SR, 24);
  b.writeUInt32LE(SR * c * 4, 28); b.writeUInt16LE(c * 4, 32); b.writeUInt16LE(32, 34);
  b.write('data', 36); b.writeUInt32LE(n * c * 4, 40);
  let o = 44;
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) { b.writeFloatLE(ch[k]![i]!, o); o += 4; }
  writeFileSync(path, b);
}

/**
 * LAME in VBR mode: bits follow the local signal only, with no reservoir state carried along. Together with
 * frame-aligned loop lengths this makes both ends of a loop decode to identical samples.
 *
 * Mono signals are written as two identical channels: Apple's decoder only trims the encoder delay of stereo files, so
 * in Safari a mono drum stem would trail the bass by 13 ms. Joint stereo stores the empty side channel almost for free.
 */
function encode(name: string, signal: Float32Array[], quality: number, cutoff: number, rate = SR): Promise<void> {
  const ch = signal.length === 1 ? [signal[0]!, signal[0]!] : signal;
  mkdirSync(wavDir, { recursive: true });
  mkdirSync(outDir, { recursive: true });
  for (const x of ch) for (let i = 0; i < x.length; i++) if (!Number.isFinite(x[i]!)) throw new Error(`${name}: non-finite sample at ${i}`);
  const src = join(wavDir, `${name}.wav`);
  wav(src, ch);
  const args = ['-y', '-loglevel', 'error', '-i', src, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-q:a', String(quality), '-ar', String(rate), '-compression_level', '0', '-cutoff', String(cutoff), '-joint_stereo', '1', '-id3v2_version', '0', join(outDir, `${name}.mp3`)];
  return new Promise((ok, no) => execFile('ffmpeg', args, (e) => (e ? no(e) : ok())));
}

/** Last half second + loop + first half second, so the loop points sit inside continuous audio. */
function wrapPad(x: Float32Array): Float32Array {
  const p = Math.round(PAD * SR);
  const y = new Float32Array(x.length + 2 * p);
  y.set(x.subarray(x.length - p), 0);
  y.set(x, p);
  y.set(x.subarray(0, p), p + x.length);
  return y;
}

/* ───────────────────────── jobs ───────────────────────── */

/** VBR quality (lower is better) and low-pass. */
const ENC = { bed: [7, 12000], beat: [6, 14000], lead: [7.5, 12000] } as const;
/**
 * The ride-out has four of everything and has to be fetched on the way, so its parts end at 10 kHz and are stored at half the rate.
 * Apple's decoder leaves the encoder delay in such files (576 samples at the front); `Audio` starts them that much further in.
 */
const ENC_PART = { bed: [8.5, 10300], other: [8.5, 10300], beat: [6.6, 10600], lead: [9, 10300], riff: [9, 10300] } as const;

interface Job { id: string; run: () => Promise<void> }

type Stem = 'bed' | 'other' | 'beat' | 'lead' | 'riff';
const otherOf = (name: SongName): Score | undefined => (isPart(name) ? OTHER[name] : undefined);
const stemsOf = (name: SongName): Stem[] => ['bed', ...(otherOf(name) ? ['other' as const] : []), 'beat', 'lead', ...(SCORES[name].riff ? ['riff' as const] : [])];

const jobs: Job[] = [
  ...(Object.keys(SCORES) as SongName[]).map((name): Job => ({
    id: `song-${name}`,
    run: async () => {
      const st = isPart(name) ? renderPart(name) : renderSong(name);
      const enc = isPart(name) ? ENC_PART : { ...ENC, riff: ENC.lead, other: ENC.bed };
      await Promise.all(stemsOf(name).map((k) => encode(`song-${name}-${k}`, [wrapPad(st[k]!.l), wrapPad(st[k]!.r)], enc[k][0], enc[k][1], isPart(name) ? SR / 2 : SR)));
    },
  })),
  ...(Object.keys(KITS) as KitName[]).map((name): Job => ({
    id: `kit-${name}`,
    run: () => { const st = renderKit(name); return encode(`kit-${name}`, [wrapPad(st.l), wrapPad(st.r)], ENC_PART.beat[0], ENC_PART.beat[1], SR / 2); },
  })),
  ...(Object.keys(AMBIENCES) as AmbienceName[]).map((name): Job => ({
    id: `amb-${name}`,
    run: () => encode(`amb-${name}`, [wrapPad(renderAmbience(name))], 7.5, 11000),
  })),
  ...Object.entries(SFX_DEFS).map(([name, d]): Job => ({
    id: `sfx-${name}`,
    run: async () => {
      for (let i = 0; i < d.count; i++) {
        const x = renderSfx(name, i);
        const late = name.startsWith('ro-');
        await encode(sfxFile(name, i, d.count), [d.loop ? wrapPad(x) : x], d.q ?? (late ? 7 : 5), late ? 12500 : 15000);
      }
    },
  })),
];

const sfxFile = (name: string, i: number, count: number): string => `sfx-${name}${count > 1 ? `-${i + 1}` : ''}`;

/* ───────────────────────── manifest ───────────────────────── */

const key = (k: string): string => (k.includes('-') ? `'${k}'` : k);
const names = Object.keys(SCORES).map((k) => `'${k}'`).join(' | ');

function manifest(): string {
  const num = (x: number): string => String(Number(x.toFixed(9)));
  const loop = (file: string, samples: number): string => `{ file: 'audio/${file}.mp3', start: ${START}, length: ${num(samples / SR)} }`;
  const songs = (Object.keys(SCORES) as SongName[]).map((k) => {
    const n = loopSamples(SCORES[k]);
    const once = (t: Stem): number => (isPart(k) ? n / roundsOf(k, t) : n);
    return `  ${key(k)}: {\n    bpm: ${num(SCORES[k].bpm)},\n    bars: ${BARS},\n    stems: {\n${stemsOf(k).map((t) => `      ${t}: ${loop(`song-${k}-${t}`, once(t))},`).join('\n')}\n    },\n  },`;
  });
  const kits = (Object.keys(KITS) as KitName[]).map((k) => `  ${k}: ${loop(`kit-${k}`, loopSamples(KIT_SCORE))},`);
  const amb = (Object.keys(AMBIENCES) as AmbienceName[]).map((k) => `  ${k}: ${loop(`amb-${k}`, ambienceSamples(k))},`);
  const sfx = Object.entries(SFX_DEFS).map(([k, d]) => {
    const files = Array.from({ length: d.count }, (_, i) => `'audio/${sfxFile(k, i, d.count)}.mp3'`);
    return `  '${k}': { files: [${files.join(', ')}], gain: ${d.gain}${tuned(k) ? ', tuned: true' : ''} },`;
  });
  const loops = Object.entries(SFX_DEFS).filter(([, d]) => d.loop).map(([k, d]) => `  '${k}': ${loop(`sfx-${k}`, loopGrid(d.loop! * SR))},`);
  return `/** Generated by \`node tools/audio/render.ts\`. Do not edit by hand. */

/**
 * A seamless loop. The file holds half a second of wrap-around on both sides, so play it with
 * loopStart = start and loopEnd = start + length (seconds). The first downbeat sits 0.5 s into the file. In the parts of the
 * ride-out bed, beat and riff come round twice while the lead does once. \`other\` is a second bed: the same tune goes another way home.
 */
export interface LoopAsset { file: string; start: number; length: number }

export interface SongAsset { bpm: number; bars: number; stems: { bed: LoopAsset; other?: LoopAsset; beat: LoopAsset; lead: LoopAsset; riff?: LoopAsset } }

export const SONGS: Record<${names}, SongAsset> = {
${songs.join('\n')}
};

/** Four bars of drums at the tempo of the ride-out, without a note in them: they fit each of its parts. */
export const KITS: Record<${Object.keys(KITS).map((k) => `'${k}'`).join(' | ')}, LoopAsset> = {
${kits.join('\n')}
};

export const AMBIENCE: Record<'city' | 'park' | 'river' | 'rain' | 'wind' | 'crowd' | 'surf', LoopAsset> = {
${amb.join('\n')}
};

/**
 * Several files are round-robin variations. \`gain\` is the in-game balance against music at full level.
 * \`tuned\` marks effects made of notes: play them at rate 1, since a random pitch wobble pulls them out of key.
 */
export const SFX: Record<string, { files: string[]; gain: number; tuned?: boolean }> = {
${sfx.join('\n')}
};

/** Loop points for the sound effects that sustain. They are listed in SFX too, for their gain. */
export const SFX_LOOPS: Record<${Object.entries(SFX_DEFS).filter(([, d]) => d.loop).map(([k]) => `'${k}'`).join(' | ')}, LoopAsset> = {
${loops.join('\n')}
};
`;
}

/** Tempo, swing and chords of every song, so that the game can play along. */
function chart(): string {
  const list = (of: readonly Chord[]): string => {
    const chords = of.map((c) => {
      const { root, tones, tensions } = chordInfo(c.sym);
      // Two notes a semitone apart rub against each other: of each such pair only the sweeter one is for singing.
      const from = (n: number): number => (n - root + 12) % 12;
      const drop = new Set<number>();
      for (const a of tones.map(from)) for (const b of tones.map(from)) if ((b - a + 12) % 12 === 1) drop.add(b === 0 ? a : b === 10 ? b : a);
      return `    { at: ${c.at}, len: ${c.len}, root: ${root}, tones: [${tones.join(', ')}], sing: [${tones.filter((t) => !drop.has(from(t))).join(', ')}], tensions: [${tensions.join(', ')}] }, // ${c.sym}`;
    });
    return `[\n${chords.join('\n')}\n  ]`;
  };
  const songs = (Object.keys(SCORES) as SongName[]).map((k) => {
    const s = SCORES[k], other = otherOf(k);
    return `  ${key(k)}: { bpm: ${Number(s.bpm.toFixed(9))}, swing: [${s.swing.join(', ')}], chords: ${list(s.chords)}${other ? `, other: ${list(other.chords)}` : ''} },`;
  });
  const notes = Object.entries(NOTE_DEFS).map(([k, d]) => `  ${key(k)}: [${d.midi.join(', ')}],`);
  const jingles = Object.entries(NOTES_IN).filter(([k]) => SFX_DEFS[k]).map(([k, n]) => `  '${k}': [${[...new Set(n.map((m) => m % 12))].join(', ')}],`);
  return `/** Generated by \`node tools/audio/render.ts\` from the scores. Do not edit by hand. */

/** \`at\` and \`len\` in sixteenths, notes as pitch classes (0 = C). \`sing\`: tones that sound good together in any octave. */
export interface ChordSpot { at: number; len: number; root: number; tones: readonly number[]; sing: readonly number[]; tensions: readonly number[] }

export interface SongChart {
  bpm: number;
  /** Swing grid in sixteenths, and the share of each pair taken by its first half. */
  swing: readonly [number, number];
  chords: readonly ChordSpot[];
  /** The chords of the second bed, if there is one. */
  other?: readonly ChordSpot[];
}

export const CHARTS: Record<${names}, SongChart> = {
${songs.join('\n')}
};

/** Instruments made of single notes: which MIDI note each file of the effect holds. */
export const NOTES = {
${notes.join('\n')}
} as const;

/** Pitch classes inside the ready-made jingles, for moving them into the chord of the moment. */
export const JINGLES: Readonly<Record<string, readonly number[]>> = {
${jingles.join('\n')}
};
`;
}

/* ───────────────────────── main ───────────────────────── */

const [flag, arg] = process.argv.slice(2);
if (flag === '--job') {
  await jobs.find((j) => j.id === arg)!.run();
} else {
  const filter = flag ?? '';
  const t0 = Date.now();
  const todo = jobs.filter((j) => j.id.includes(filter));
  // Songs first: they are the long ones. Sound effects are cheap, so batch them into a few processes.
  const heavy = todo.filter((j) => !j.id.startsWith('sfx-'));
  const light = todo.filter((j) => j.id.startsWith('sfx-'));
  const queue = heavy.map((j) => j.id);
  const lanes = Math.max(2, Math.min(availableParallelism() - 2, 14));
  const child = (id: string): Promise<void> => new Promise((ok, no) => {
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), '--job', id], { stdio: ['ignore', 'inherit', 'inherit'] });
    p.on('exit', (code) => { if (code) no(new Error(`${id} failed`)); else { console.log(`  ${id} ${((Date.now() - t0) / 1000).toFixed(1)}s`); ok(); } });
  });
  const lane = async (): Promise<void> => { for (let id = queue.shift(); id; id = queue.shift()) await child(id); };
  await Promise.all([
    ...Array.from({ length: Math.min(lanes, queue.length) }, lane),
    (async () => { for (const j of light) await j.run(); if (light.length) console.log(`  ${light.length} sfx ${((Date.now() - t0) / 1000).toFixed(1)}s`); })(),
  ]);
  writeFileSync(join(root, 'src', 'systems', 'AudioManifest.ts'), manifest());
  writeFileSync(join(root, 'src', 'systems', 'MusicChart.ts'), chart());
  if (!filter) {
    const want = new Set((manifest().match(/audio\/[\w-]+\.mp3/g) ?? []).map((f) => f.slice(6)));
    for (const f of readdirSync(outDir)) if (f.endsWith('.mp3') && !want.has(f)) unlinkSync(join(outDir, f));
  }
  const total = readdirSync(outDir).reduce((a, f) => a + statSync(join(outDir, f)).size, 0);
  console.log(`${todo.length} jobs in ${((Date.now() - t0) / 1000).toFixed(1)}s, public/audio is ${(total / 1e6).toFixed(2)} MB, WAVs in ${wavDir}`);
}

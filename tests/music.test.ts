import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Audio, type AudioKit, type RideSound } from '../src/systems/Audio.ts';
import { AMBIENCE, KITS, SFX, SFX_LOOPS, SONGS } from '../src/systems/AudioManifest.ts';
import { CHARTS, JINGLES, NOTES } from '../src/systems/MusicChart.ts';
import { Climb, RIFFS, STEPS, SongGrid, above, below, fit, pitched, type Cue } from '../src/systems/Music.ts';
import { DEFAULT_SETTINGS } from '../src/systems/Storage.ts';
import { PASSING, Spots, StreetSound } from '../src/systems/StreetSound.ts';
import { chordAt, chordInfo, timeOf } from '../tools/audio/score.ts';
import { SCORES } from '../tools/audio/songs.ts';

const NAMES = Object.keys(CHARTS) as (keyof typeof CHARTS)[];
const cue: Cue = { wait: 0, step: 0 };

/** Every moment of every song that is worth asking about: 1500 spread over two rounds of the loop. */
const moments = (g: SongGrid): number[] => Array.from({ length: 1500 }, (_, i) => (i * g.length * 2) / 1500 + (i % 7) * 0.003);

describe('playing along with the song', () => {
  it('counts exactly like the score the songs were made from', () => {
    for (const n of NAMES) {
      const g = new SongGrid(n);
      // Some of the band may come round twice, but always in step.
      const { bed, beat } = SONGS[n].stems;
      expect(beat.length).toBe(bed.length);
      for (const { length } of Object.values(SONGS[n].stems)) expect([1, 2]).toContain(Number((g.length / length).toFixed(5)));
      for (let s = 0; s < STEPS; s += 0.5) {
        expect(g.secondsAt(s)).toBeCloseTo(timeOf(SCORES[n], s), 6);
        expect(g.stepAt(g.secondsAt(s))).toBeCloseTo(s, 6);
        expect(g.chordAt(s).root).toBe(chordInfo(chordAt(SCORES[n], s).sym).root);
      }
    }
  });

  it('never keeps a sound waiting for more than a sixteenth, and always ends up on the beat', () => {
    for (const n of NAMES) {
      const g = new SongGrid(n);
      for (const t of moments(g)) {
        for (const unit of [1, 0.5]) {
          g.next(t, unit, cue);
          expect(cue.wait).toBeGreaterThanOrEqual(0);
          expect(cue.wait).toBeLessThanOrEqual(g.sixteenth + 1e-9);
          // On a step or half a step, give or take a hair.
          expect(Math.abs(g.secondsAt(cue.step) - (t + cue.wait))).toBeLessThan(0.0121);
          expect((cue.step * 4) % 1).toBeCloseTo(0, 9);
        }
      }
    }
  });

  it('sings only notes of the chord, going up, within its range', () => {
    for (const n of NAMES) {
      const g = new SongGrid(n);
      const climb = new Climb(75, 93);
      let last = 0;
      for (const t of moments(g)) {
        g.next(t, 1, cue);
        const m = climb.next(g.chordAt(cue.step));
        const { tones } = chordInfo(chordAt(SCORES[n], cue.step).sym);
        expect(tones).toContain(m % 12);
        expect(m).toBeGreaterThanOrEqual(75);
        expect(m).toBeLessThanOrEqual(93);
        if (m <= last) expect(last - m).toBeLessThanOrEqual(12);
        expect(tones).toContain(below(g.chordAt(cue.step), m - 2) % 12);
        last = m;
      }
    }
  });

  it('gives street musicians notes of the chord as well', () => {
    const take = { take: 0, rate: 1 };
    for (const n of NAMES) for (const c of CHARTS[n].chords) for (const r of Object.values(RIFFS)) {
      if (r.voice === 'bucket') continue;
      for (const [, k] of r.bars.flat()) {
        let m = r.base - 1;
        for (let i = 0; i <= k; i++) m = above(c, m);
        expect(c.tones).toContain(m % 12);
        pitched(NOTES[r.voice], m, take);
        // Further away than this a recording starts to sound like a toy.
        expect(Math.abs(Math.log2(take.rate) * 12)).toBeLessThanOrEqual(5);
      }
    }
  });

  it('moves jingles only when that makes them agree better with the chord', () => {
    for (const notes of Object.values(JINGLES)) for (const n of NAMES) for (const c of CHARTS[n].chords) {
      const wrong = (s: number): number => notes.filter((x) => { const pc = (x + s + 12) % 12; return !c.tones.includes(pc) && !c.tensions.includes(pc); }).length;
      const s = fit(notes, c);
      expect(Math.abs(s)).toBeLessThanOrEqual(4);
      expect(wrong(s)).toBeLessThanOrEqual(wrong(0));
    }
  });

  it('lets everything beside the road be heard once in passing, with a sound that exists', () => {
    const heard: { name: string; take: number; rate: number }[] = [];
    const node = (): unknown => ({ connect: (x: unknown) => x, gain: { value: 0, setTargetAtTime() {} }, frequency: { value: 0, setTargetAtTime() {} }, pan: { value: 0, setTargetAtTime() {} } });
    const kit = {
      ctx: { currentTime: 0, createGain: node, createBiquadFilter: node, createStereoPanner: node }, out: node(), grid: null, zero: 0,
      buffer: () => null, shot: () => {}, aside: (name: string, take: number, _volume: number, rate: number) => heard.push({ name, take, rate }),
    } as unknown as AudioKit;
    for (const [kind, [reach]] of Object.entries(PASSING)) {
      heard.length = 0;
      const street = new StreetSound(kit);
      const spots = new Spots();
      for (let x = reach + 5; x > -reach - 5; x -= 0.5) {
        spots.count = 0;
        spots.add(kind, 7, x);
        street.update(spots, 0, 0, 20, true);
      }
      expect(heard, kind).toHaveLength(1);
      const { name, take, rate } = heard[0]!;
      expect(SFX[name]?.files[take], kind).toBeTruthy();
      expect(rate).toBeGreaterThan(0.5);
      expect(rate).toBeLessThan(1.5);
    }
  });

  it('is simply silent where there is no sound', () => {
    const audio = new Audio({ ...DEFAULT_SETTINGS });
    const ride: RideSound = { riding: true, speed: 20, danger: 0, grounded: true, alone: false, push: 1, crank: 0, air: 0, boosting: false, multiplier: 1, under: false, rain: 0, paused: false, energy: 1, x: 0, height: 0, vy: 0, airTime: 0, feat: false, ahead: Infinity, surface: 'street', wet: 0, snow: 0 };
    expect(() => {
      // Before the first key, and where the browser has no audio at all.
      for (let i = 0; i < 2; i++) {
        audio.place(1);
        audio.play('coffee');
        audio.pass('train', 1, 1);
        audio.land({ quality: 'perfect', impact: 14 }, 5);
        audio.star(1);
        audio.land({ quality: 'poor', impact: 40 }, 0);
        audio.fall();
        audio.update(ride, 1 / 60);
        audio.wake();
      }
    }).not.toThrow();
    expect(audio.played).toBe(0);
  });

  it('puts a wall between him and the music for a moment when he falls, but never slows it down', () => {
    const audio = new Audio({ ...DEFAULT_SETTINGS });
    const inside = Object.assign(audio as unknown as { muffledUntil: number }, { context: { state: 'running', currentTime: 5 } });
    audio.fall();
    expect(inside.muffledUntil).toBeGreaterThan(5.5);
    expect(inside.muffledUntil).toBeLessThan(6.5);
    expect(readFileSync('src/systems/Audio.ts', 'utf8').match(/playbackRate\.linearRamp/g)).toHaveLength(1);
  });

  it('finds every sound file, and there are not too many megabytes of them', () => {
    const files = [...Object.values(SFX).flatMap((s) => s.files), ...[...Object.values(AMBIENCE), ...Object.values(SFX_LOOPS), ...Object.values(KITS), ...Object.values(SONGS).flatMap((s) => Object.values(s.stems))].map((l) => l.file)];
    for (const f of files) expect(existsSync(`public/${f}`), f).toBe(true);
    for (const [k, midi] of Object.entries(NOTES)) expect(SFX[k]!.files).toHaveLength(midi.length);
    // Nothing lies about that nobody plays.
    expect(readdirSync('public/audio').map((f) => `audio/${f}`).filter((f) => !files.includes(f))).toEqual([]);
    const late = /^(sfx-ro-|song-rideout|kit-)/;
    const size = (of: boolean): number => readdirSync('public/audio').filter((f) => late.test(f) === of).reduce((n, f) => n + statSync(`public/audio/${f}`).size, 0);
    expect(size(false)).toBeLessThan(11.5e6);
    // What is only fetched for a ride-out.
    expect(size(true)).toBeLessThan(3.5e6);
  });
});

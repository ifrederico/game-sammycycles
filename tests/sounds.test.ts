import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SFX } from '../src/systems/AudioManifest.ts';
import { fit } from '../src/systems/Music.ts';
import { CHARTS, JINGLES } from '../src/systems/MusicChart.ts';

describe('the sounds of the ride', () => {
  it('pays out for a ride on one wheel in tune with every chord of every song', () => {
    const pay = JINGLES.wheelie!;
    for (const { chords } of Object.values(CHARTS)) for (const c of chords) {
      const s = fit(pay, c);
      for (const n of pay) expect([...c.tones, ...c.tensions]).toContain((n + s + 12) % 12);
    }
  });

  it('has every sound the game asks for by name', () => {
    const asked = new Set<string>();
    for (const f of readdirSync('src', { recursive: true }).map(String).filter((x) => x.endsWith('.ts'))) {
      // The first argument: a name, or several of them after a question.
      for (const [, first] of readFileSync(`src/${f}`, 'utf8').matchAll(/(?:\baudio\.play|\.sound)(\([^,\n]*)/g)) {
        for (const [, name] of first!.matchAll(/(?:\(|\? |: )'([\w-]+)'/g)) asked.add(name!);
      }
    }
    expect(asked.size).toBeGreaterThan(25);
    for (const name of asked) expect(SFX[name], name).toBeDefined();
  });
});

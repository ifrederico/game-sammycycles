import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** What Safari learnt after iOS 15.0, and when. The build puts new grammar into old words, but a function that is missing stays missing. */
const LATER: readonly (readonly [what: RegExp, since: string])[] = [
  [/\bstructuredClone\(/, '15.4'],
  [/(?<!\.)\.at\(-\d+\)/, '15.4'],
  [/\.findLast(Index)?\(/, '15.4'],
  [/\bObject\.hasOwn\(/, '15.4'],
  [/\bcrypto\.randomUUID\(/, '15.4'],
  [/\d[dsl]v[hw]\b/, '15.4'],
  [/\.to(Sorted|Reversed|Spliced)\(/, '16.0'],
  [/\.roundRect\(/, '16.0'],
  [/\bAbortSignal\.(timeout|any)\(/, '16.0'],
  [/\(\?<[=!]/, '16.4'],
  [/\bnew OffscreenCanvas\(/, '16.4'],
  [/\bArray\.fromAsync\(/, '16.4'],
  [/\bscreen\.orientation\.\w/, '16.4'],
  [/\bnavigator\.(wakeLock|userActivation)\.\w/, '16.4'],
  [/\b(Object|Map)\.groupBy\(/, '17.4'],
  [/\bPromise\.withResolvers\(/, '17.4'],
  [/\brequestIdleCallback\(/, 'never'],
];

describe('the oldest iPhone that can start Sammy', () => {
  it('has iOS 15, and is never asked for what it does not know', () => {
    expect(readFileSync('vite.config.ts', 'utf8')).toContain("target: 'safari15'");
    const files = [...readdirSync('src', { recursive: true }).map((f) => `src/${String(f)}`).filter((f) => f.endsWith('.ts')), 'index.html', 'tools/offline-worker.js'];
    expect(files.length).toBeGreaterThan(200);
    const asked = files.flatMap((f) => {
      const code = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/ .*/g, '');
      return LATER.filter(([what]) => what.test(code)).map(([what, since]) => `${f} needs iOS ${since} for ${what.source}`);
    });
    expect(asked).toEqual([]);
  });
});

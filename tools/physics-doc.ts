/**
 * Writes the table of physics values in docs/PHYSICS.md from src/physics/PhysicsConfig.ts, so the two never disagree.
 *
 *   npm run docs              rewrites the table
 *   node tools/physics-doc.ts --check     only says whether it is up to date (the tests do this, too)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PHYSICS_DEFAULTS, PHYSICS_INFO, type PhysicsParams } from '../src/physics/PhysicsConfig.ts';

const FILE = fileURLToPath(new URL('../docs/PHYSICS.md', import.meta.url));
const FROM = '<!-- values -->';
const TO = '<!-- /values -->';

/** The table as it should be: one section per group, in the order of the tuning desk. */
export const physicsTable = (): string => {
  const keys = Object.keys(PHYSICS_INFO) as (keyof PhysicsParams)[];
  const groups = [...new Set(keys.map((k) => PHYSICS_INFO[k].group))];
  return groups
    .map((g) => {
      const rows = keys.filter((k) => PHYSICS_INFO[k].group === g).map((k) => {
        const i = PHYSICS_INFO[k];
        return `| \`${k}\` | ${PHYSICS_DEFAULTS[k]} | ${i.min} to ${i.max} | ${i.help} |`;
      });
      return `### ${g}\n\n| Value | Default | Slider | What it does |\n| --- | ---: | --- | --- |\n${rows.join('\n')}`;
    })
    .join('\n\n');
};

/** The document with a fresh table. */
export const withTable = (doc: string): string => {
  const a = doc.indexOf(FROM);
  const b = doc.indexOf(TO);
  if (a < 0 || b < a) throw new Error(`docs/PHYSICS.md has lost its ${FROM} marks`);
  return `${doc.slice(0, a + FROM.length)}\n\n${physicsTable()}\n\n${doc.slice(b)}`;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const old = readFileSync(FILE, 'utf8');
  const now = withTable(old);
  if (process.argv.includes('--check')) {
    console.log(old === now ? 'docs/PHYSICS.md is up to date' : 'docs/PHYSICS.md is out of date: npm run docs');
    process.exitCode = old === now ? 0 : 1;
  } else {
    writeFileSync(FILE, now);
    console.log(old === now ? 'docs/PHYSICS.md was up to date' : 'docs/PHYSICS.md rewritten');
  }
}

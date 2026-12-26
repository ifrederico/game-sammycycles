import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin } from 'vite';

/** Writes sw.js into the build, with a list of everything the game needs to run without a network. */
export const offline = (): Plugin => {
  let out = 'dist';
  return {
    name: 'sammy-offline',
    apply: 'build',
    configResolved(c) {
      out = c.build.outDir;
    },
    closeBundle() {
      const files = readdirSync(out, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && !f.name.startsWith('.') && f.name !== 'sw.js' && !f.name.endsWith('.map'))
        .map((f) => relative(out, join(f.parentPath, f.name)).split(sep).join('/'))
        .sort();
      const hash = createHash('sha256');
      for (const f of files) hash.update(f).update(readFileSync(join(out, f)));
      const core = ['./', ...files.filter((f) => !f.startsWith('audio/') && f !== 'index.html')];
      const extra = files.filter((f) => f.startsWith('audio/'));
      const code = readFileSync(new URL('./offline-worker.js', import.meta.url), 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('__CORE__', JSON.stringify(core))
        .replace('__EXTRA__', JSON.stringify(extra));
      writeFileSync(join(out, 'sw.js'), code);
      console.log(`offline: ${core.length} files up front, ${extra.length} sounds afterwards`);
    },
  };
};

import { defineConfig } from 'vitest/config';
import { offline } from './tools/offline.ts';

export default defineConfig({
  base: './',
  plugins: [offline()],
  // One file holds the engine and every drawing, because nothing can start without them: 790 kB on the way.
  // Older iPhones are still in many pockets, and no other browser on them could do better: they start from iOS 15 on. That costs 3 kB.
  build: { target: 'safari15', chunkSizeWarningLimit: 2700, assetsInlineLimit: 0 },
  // Only this computer can open the dev server; add --host to try it on a phone.
  server: { port: 5173, strictPort: false },
  // Some tests ride many kilometres. They take a second or two, and more on a busy machine.
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 30000 },
});

import type { Atlas } from './Atlas.ts';
import { Bitmap } from './Bitmap.ts';
import { C } from './Palette.ts';

const KEY = { p: C.paper, q: 0xd9cdc4 } as const;

/** What the wind picks up. Tiny, so every pixel counts. */
const LOOSE: Record<string, readonly string[]> = {
  'scrap-0': ['.pp', 'ppq'],
  'scrap-1': ['pp.', '.pq'],
  'scrap-2': ['.p', 'pp', 'q.'],
  'scrap-3': ['ppp', 'qqq'],
  'big-leaf-0': ['..p..', '.ppq.', 'ppqpp', '..q..'],
  'big-leaf-1': ['.pp..', 'pppq.', '.pqqp', '...q.'],
  'big-leaf-2': ['..pp', '.ppq', 'pqq.', 'q...'],
  'big-leaf-3': ['.p.p.', 'ppqpp', '.qqq.'],
};

export const drawLoose = (atlas: Atlas): void => {
  for (const [name, rows] of Object.entries(LOOSE)) {
    const b = new Bitmap(Math.max(...rows.map((r) => r.length)), rows.length);
    b.art(0, 0, rows, KEY);
    atlas.add(name, b, b.w >> 1, b.h >> 1);
  }
  // A round halo of whole pixels, thinning out towards the rim.
  const size = 25;
  const b = new Bitmap(size, size);
  const mid = size >> 1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - mid, y - mid) / (mid + 0.5);
      if (d < 0.7 || (d < 1 && (x + y) % 2 === 0)) b.px(x, y, 0xffffff);
    }
  }
  atlas.add('halo-lantern', b, mid, mid);
};

import type { Bitmap } from '../../Bitmap.ts';
import { PAINT, stucco } from './Kit.ts';
import { SEA } from './Shore.ts';

/** The postcard: three neighbours, and a wave behind them that is higher than their roofs. 50×32. */
export const card = (b: Bitmap): void => {
  b.rect(0, 0, 50, 5, 0x6db7dd).rect(0, 5, 50, 4, 0x9fd3e4).rect(0, 9, 50, 2, 0xe0efe4);
  b.oval(41, 5, 3, 3, 0xfff6d6);
  b.art(5, 3, ['.www...', 'wwwwww.', 'ssswwww'], { w: 0xfff8e6, s: 0xc9e2ea });
  b.rect(0, 11, 50, 21, SEA.low).hline(0, 11, 50, SEA.deep).hline(20, 13, 9, SEA.mid).hline(3, 14, 7, SEA.mid);
  // The wave.
  for (let x = 0; x < 50; x++) {
    const y = 14 + Math.round(Math.abs(x - 27) / 13);
    b.vline(x, y, 5, SEA.green).vline(x, y + 2, 3, SEA.mid).hline(x, y, 1, SEA.foam);
    if (x < 19 || x > 38) b.vline(x, y, 5, SEA.foam).hline(x, y + 4, 1, SEA.shade);
  }
  b.art(26, 11, ['..k..', '.kkk.', '..kk.', 'wwwww'], { k: 0x2b3350, w: 0xf3b93f });
  const roofs: readonly ((x: number) => number)[] = [
    (x) => (Math.abs(x - 7) < 4 ? 17 : Math.abs(x - 7) < 6 ? 19 : 21),
    (x) => 16 + Math.floor(Math.abs(x - 7) * 0.75),
    (x) => (x < 3 || x > 11 ? 20 : Math.abs(x - 7) < 2 ? 16 : 18),
  ];
  [PAINT.lemon, PAINT.coral, PAINT.sky].forEach((c, i) => {
    const r = stucco(c);
    const x0 = 1 + i * 16;
    for (let x = 0; x < 15; x++) {
      const y = roofs[i]!(x);
      b.vline(x0 + x, y, 32 - y, x === 0 ? r[3] : x > 13 ? r[1] : r[2]).hline(x0 + x, y, 1, [0xcf6a4b, 0x7a4a45, 0x3f5f8c][i]!);
      if (i === 1) b.hline(x0 + x, y + 1, 1, 0xa67c60);
    }
    b.rect(x0 + 4, 21, 7, 4, 0xfff3d9).rect(x0 + 5, 22, 5, 3, 0x4c6a8c).hline(x0 + 5, 22, 2, 0x9cc3cf);
    b.rect(x0 + 2, 27, 7, 5, [0x3f7d86, 0xf2e6cb, 0x4f6f9c][i]!).hline(x0 + 2, 29, 7, r[1]).rect(x0 + 11, 27, 2, 5, r[0]);
  });
};

import { MAT, mix } from '../../Bitmap.ts';
import { type Ramp, ramp } from '../../Palette.ts';
import { type Block, type Canvas, DEEP, SOFT, box, coping, glass, hut, pipe } from '../../SkylineArt.ts';
import { dim, lit, pane } from './tools.ts';

/**
 * The next block and the distance: painted houses with bay windows and flat roofs, now and then something bigger.
 * Each is a roof piece and one storey that repeats downwards.
 */
const TRIM = ramp(0xf0e4cc);

const MINT = ramp(0xa9c9ae);
const BUTTER = ramp(0xe8cc90);
const CLAY = ramp(0xca8f72);

/** One storey of a bay: a lit cheek, a broad face, a cheek in the shade. */
const bay = (b: Canvas, x: number, y: number, h: number, r: Ramp, id: number): void => {
  b.rect(x, y, 3, h, r[3]).rect(x + 3, y, 10, h, mix(r[2], r[3], 0.6)).rect(x + 13, y, 3, h, r[1]).vline(x + 16, y, h, mix(r[2], r[1], 0.5));
  glass(b, x + 1, y + 4, 2, 9, id, SOFT);
  glass(b, x + 4, y + 4, 8, 9, id, SOFT);
  glass(b, x + 13, y + 4, 2, 9, id, DEEP);
  b.hline(x + 4, y + 8, 8, TRIM[3]).hline(x, y + 13, 13, TRIM[3]).hline(x + 13, y + 13, 3, r[2]).hline(x, y + h - 1, 16, r[1]);
};

/** Narrow houses with flat roofs. `bays` are the left ends of the bay windows, `plain` those of ordinary windows. */
const flats = (w: number, r: Ramp, bays: readonly number[], plain: readonly number[], arched = false): Block => ({
  w, h: 40,
  storey(b, y, row) {
    box(b, 0, y, w, 18, 6, r);
    bays.forEach((x, i) => bay(b, x, y, 18, r, row * 5 + i));
    plain.forEach((x, i) => {
      glass(b, x, y + 4, 6, 10, row * 5 + 3 + i, SOFT);
      b.hline(x, y + 9, 6, TRIM[2]).hline(x - 1, y + 3, 8, TRIM[3]).hline(x - 1, y + 14, 8, TRIM[2]);
    });
  },
  roof(b) {
    hut(b, w - 24, 2, 13, 10, r, false);
    pipe(b, 8, 5, 8);
    if (arched) {
      // A curved Spanish parapet with a few red tiles.
      for (let k = 0; k < 6; k++) b.hline((w >> 1) - 7 - k * 2, 5 + k, 14 + k * 4, r[2]);
      b.hline((w >> 1) - 7, 4, 14, TRIM[4]);
    }
    b.rect(0, 11, w - 6, 9, TRIM[2]).rect(w - 6, 11, 6, 9, TRIM[1]);
    coping(b, 0, 11, w, 6, TRIM);
    b.hline(0, 14, w - 6, r[1]);
    for (let x = 2; x < w - 8; x += 5) b.rect(x, 15, 2, 3, r[2]).px(x + 1, 17, r[1]);
    b.hline(0, 19, w, r[1]);
    b.rect(0, 20, w - 6, 2, r[1]).rect(w - 6, 20, 6, 2, r[0]);
    this.storey(b, 22, 1);
  },
});

/** Two steep gables side by side, built as twins. */
const twins = (r: Ramp): Block => ({
  w: 56, h: 52,
  storey(b, y, row) {
    box(b, 0, y, 56, 18, 5, r);
    for (const [i, x] of [4, 30].entries()) {
      bay(b, x, y, 18, r, row * 4 + i);
      glass(b, x + 18, y + 5, 3, 8, row * 4 + 2 + i, SOFT);
    }
    b.vline(26, y, 18, r[1]);
  },
  roof(b) {
    for (const [i, x] of [0, 26].entries()) {
      for (let k = 0; k < 20; k++) {
        const half = Math.round(1 + k * 0.64);
        b.hline(x + 13 - half, 12 + k, half * 2, r[2]).rect(x + 12 - half, 12 + k, 2, 1, TRIM[4]).rect(x + 12 + half, 12 + k, 2, 1, TRIM[2]);
      }
      b.vline(x + 13, 7, 5, TRIM[3]);
      glass(b, x + 10, 22, 6, 7, 40 + i, SOFT);
      b.hline(x + 9, 21, 8, TRIM[3]).hline(x + 9, 29, 8, TRIM[3]);
    }
    b.rect(0, 32, 51, 2, TRIM[3]).rect(51, 32, 5, 2, TRIM[1]);
    this.storey(b, 34, 1);
  },
});

export const TOWN_MIDS: Readonly<Record<string, Block>> = {
  'sf-mint': flats(40, MINT, [4], [25]),
  'sf-clay': flats(72, CLAY, [5, 27, 48], [], true),
  'sf-twins': twins(BUTTER),
};

// ------------------------------------------------------------------------------------------------ the distance

type Far = readonly [light: number, shade: number, glass: number];
const far = (c: number, t = 0.26): Far => {
  const base = mix(c, 0x9fabc9, t);
  return [base, dim(base, 0.36), dim(base, 0.5)];
};

/** Two or three narrow houses that share one drawing, each as high as it likes. */
const row = (widths: readonly number[], tops: readonly number[], coats: readonly number[]): Block => {
  const w = widths.reduce((a, n) => a + n, 0);
  const wall = (b: Canvas, x: number, y: number, n: number, h: number, t: Far): void => {
    b.rect(x, y, n - 3, h, t[0]).rect(x + n - 3, y, 3, h, t[1]);
  };
  const windows = (b: Canvas, x: number, y: number, n: number, t: Far, id: number): void => {
    b.rect(x + 2, y + 2, 6, 9, lit(t[0], 0.25)).rect(x + 3, y + 3, 4, 5, t[2], pane(id, 1)).vline(x + 8, y + 2, 9, t[1]);
    for (let u = 11; u < n - 5; u += 5) b.rect(x + u, y + 3, 3, 5, t[2], pane(id, u));
  };
  return {
    w, h: 40,
    storey(b, y, k) {
      let x = 0;
      widths.forEach((n, i) => {
        const t = far(coats[i]!);
        wall(b, x, y, n, 12, t);
        windows(b, x, y, n, t, k * 5 + i);
        x += n;
      });
    },
    roof(b) {
      let x = 0;
      widths.forEach((n, i) => {
        const t = far(coats[i]!);
        const y = tops[i]!;
        wall(b, x, y, n, 40 - y, t);
        for (let v = 28; v > y; v -= 12) windows(b, x, v, n, t, v + i);
        b.hline(x, y, n - 3, lit(t[0], 0.6)).hline(x, y + 1, n - 3, lit(t[0], 0.4)).hline(x, y + 2, n, t[1]);
        if (i % 2 === 0) b.rect(x + 4, y - 4, 5, 4, t[0]).rect(x + 8, y - 4, 2, 4, t[1]);
        x += n;
      });
    },
  };
};

const farChurch: Block = {
  w: 40, h: 74,
  storey(b, y, k) {
    const t = far(0xf2e4cc, 0.16);
    b.rect(0, y, 36, 12, t[0]).rect(36, y, 4, 12, t[1]).rect(12, y, 16, 12, mix(t[0], t[1], 0.3));
    for (const x of [5, 32]) b.rect(x, y + 2, 2, 7, t[2], pane(k, x));
    for (const x of [15, 19, 23]) b.rect(x, y + 2, 2, 8, t[2], pane(k, 3));
  },
  roof(b) {
    const t = far(0xf2e4cc, 0.16);
    for (const x of [0, 28]) {
      for (let k = 0; k < 20; k++) {
        const half = Math.round(0.6 + k * 0.24);
        b.hline(x + 6 - half, 2 + k, half, lit(t[0], 0.4)).hline(x + 6, 2 + k, half, t[1]);
      }
      b.vline(x + 5, 0, 3, t[1]);
      b.rect(x, 22, 9, 40, t[0]).rect(x + 9, 22, 3, 40, t[1]).hline(x, 22, 9, lit(t[0], 0.6));
      b.rect(x + 3, 26, 2, 7, t[2]).rect(x + 6, 26, 2, 7, t[2]).hline(x, 36, 12, t[1]);
    }
    for (let k = 0; k < 8; k++) b.hline(19 - k, 36 + k, 2 + k * 2, t[0]).px(19 - k, 36 + k, lit(t[0], 0.6));
    b.rect(12, 44, 16, 18, mix(t[0], t[1], 0.3)).oval(20, 51, 4, 4, t[2], MAT.window + 9);
    this.storey(b, 62, 1);
  },
};

export const TOWN_FARS: Readonly<Record<string, Block>> = {
  'sf-row': row([20, 18, 22], [10, 16, 7], [0xf0dcb4, 0xa8caa8, 0xe8b490]),
  'sf-pair': row([22, 18], [13, 8], [0xa4c0d6, 0xf2e8d6]),
  'sf-rise': row([18, 20, 18, 20], [22, 16, 10, 5], [0xdc9a94, 0xf0d08c, 0xb8a8cc, 0xf2e8d6]),
  'sf-church': farChurch,
};

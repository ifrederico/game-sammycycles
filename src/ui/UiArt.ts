import type { Atlas } from '../art/Atlas.ts';
import { Bitmap, mix } from '../art/Bitmap.ts';
import { BIG, twice } from '../art/Font.ts';
import { BONE, SUN, TUBE, type Tones } from '../art/LifeArt.ts';
import { C, type Ramp } from '../art/Palette.ts';
import { drawLocker } from './LockerArt.ts';

/** Wider than the text face's M, so that it can never be mistaken for an N. */
const LOGO_M = ['##...##', '###.###', '#######', '##.#.##', '##...##', '##...##', '##...##'];

const letter = (ch: string): boolean[][] => {
  const g = ch === 'M' ? LOGO_M : BIG.glyphs[ch]!;
  return twice(twice(g.map((row) => [...row].map((c) => c === '#'))));
};

/** A bicycle wheel with a bite taken out: the letter C of CYCLES. */
const wheel = (): { ring: boolean[][]; spokes: boolean[][] } => {
  const n = 28;
  const ring = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  const spokes = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  const c = n / 2 - 0.5;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = x - c;
      const dy = y - c;
      const d = Math.hypot(dx, dy);
      const open = dx > 0 && Math.abs(dy) < 1.5 + dx * 0.36;
      if (d <= 14.1 && d > 8.2 && !open) ring[y]![x] = true;
      else if (d <= 1.9) spokes[y]![x] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    if (Math.cos(a) > 0.85) continue;
    for (let d = 2; d < 8.6; d += 0.5) spokes[Math.round(c + Math.sin(a) * d)]![Math.round(c + Math.cos(a) * d)] = true;
  }
  return { ring, spokes };
};

interface Line {
  text: string;
  ramp: Ramp;
  x: number;
  y: number;
}

/** SAMMY over CYCLES, leaning into the wind. */
const wordmark = (): Bitmap => {
  const W = 200;
  const H = 86;
  const face = new Bitmap(W, H);
  const lean = (y: number): number => Math.floor((H - y) / 5);
  const lines: Line[] = [
    { text: 'SAMMY', ramp: [0x8e2038, 0xc42c3c, C.red, 0xff6a55, 0xffb59a], x: 12, y: 8 },
    { text: 'CYCLES', ramp: [0x9a5a1c, 0xd8922a, C.taxi, 0xffd862, 0xfff3b8], x: 4, y: 42 },
  ];
  for (const { text, ramp, x: x0, y: y0 } of lines) {
    let x = x0;
    for (const ch of text) {
      const round = ch === 'C' ? wheel() : null;
      const m = round ? round.ring : letter(ch);
      const w = m[0]!.length;
      const h = m.length;
      for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) {
          const px = x + i + lean(y0 + j);
          if (round?.spokes[j]![i]) face.px(px, y0 + j, C.paper);
          if (!m[j]![i]) continue;
          const up = m[j - 1]?.[i] ?? false;
          const left = m[j]![i - 1] ?? false;
          const down = m[j + 1]?.[i] ?? false;
          const band = j / h;
          let c = band < 0.36 ? ramp[3] : band < 0.42 ? ((i + j) % 2 ? ramp[3] : ramp[2]) : band < 0.72 ? ramp[2] : band < 0.78 ? ((i + j) % 2 ? ramp[2] : ramp[1]) : ramp[1];
          if (!up || (!left && band < 0.6)) c = ramp[4];
          else if (!down) c = ramp[0];
          face.px(px, y0 + j, c);
        }
      }
      x += w + 4;
    }
  }
  // Navy outline, thick drop, cream border around it all.
  const grow = (src: Bitmap, r: number, rgb: number, dx = 0, dy = 0): Bitmap => {
    const out = new Bitmap(W, H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!src.mat(x, y)) continue;
        for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.abs(i) + Math.abs(j) <= r + (r > 1 ? 1 : 0)) out.px(x + i + dx, y + j + dy, rgb);
      }
    }
    return out;
  };
  const ink = grow(face, 2, C.navy);
  const drop = new Bitmap(W, H);
  for (let k = 0; k < 4; k++) drop.blit(ink, 0, k);
  const rim = grow(drop, 1, C.paper);
  const out = new Bitmap(W, H);
  out.blit(rim, 0, 0);
  out.blit(drop, 0, 0);
  // The drop catches a little colour near the top.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (drop.mat(x, y) && !ink.mat(x, y)) out.px(x, y, mix(C.navy, 0x000000, 0.35));
  out.blit(face, 0, 0);
  return out.trimmed().bmp;
};

/** Pixels across a round button of glass, its rim included: for a thumb during a ride, and for the small ones of the title. Always odd, so that there is a pixel in the middle. */
export const GLASS = 39;
export const TOOL = 23;

/** Round buttons, one pixel of the interface to a pixel: the glass (white, for any ink), its rim with the light from above, the soft edge around it. */
const drawGlass = (atlas: Atlas, d: number): void => {
  const disc = (name: string, size: number, color: (x: number, y: number, r: number) => number): void => {
    const b = new Bitmap(size, size);
    const c = (size - 1) / 2;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const rgb = color(x - c, y - c, Math.hypot(x - c, y - c));
        if (rgb >= 0) b.px(x, y, rgb);
      }
    }
    atlas.add(`${name}-${size}`, b, 0, 0);
  };
  const r = d / 2;
  disc('ui-glass', d - 2, (_x, _y, at) => (at <= r - 1 ? 0xffffff : -1));
  disc('ui-rim', d, (x, y, at) => (at > r - 1 && at <= r ? mix(0xe9e6ea, 0x53618c, Math.min(1, Math.max(0, (y + x * 0.35) / d + 0.52) * 1.35)) : -1));
  disc('ui-lit', d, (_x, _y, at) => (at > r - 1 && at <= r ? 0xffffff : -1));
  // What a press sends in from the rim.
  disc('ui-glow', d - 2, (_x, _y, at) => (at <= r - 1 && at > r - 2.6 ? 0xffffff : -1));
  disc('ui-tank', d, (_x, _y, at) => (at > r - 2 && at <= r ? 0xffffff : -1));
  disc('ui-edge', d + 2, (_x, _y, at) => (at > r && at <= r + 1.1 ? 0xffffff : -1));
  // A breath of sky in the upper half.
  disc('ui-gleam', d - 6, (x, y, at) => (at <= r - 3 && Math.hypot(x - 2, y - 5) > r - 2 && y < 3 ? 0xffffff : -1));
};

/** The rim of the boost button, which is the gauge of the tank as well: from the top and with the clock, two pixels wide where it is lit. */
export const TANK: readonly (readonly [x: number, y: number])[] = ((): [number, number][] => {
  const all: [number, number][] = [];
  const r = GLASS / 2;
  for (let y = -19; y <= 19; y++) for (let x = -19; x <= 19; x++) if (Math.hypot(x, y) > r - 2 && Math.hypot(x, y) <= r) all.push([x, y]);
  const turn = ([x, y]: readonly [number, number]): number => (Math.atan2(x, -y) + Math.PI * 2 + 0.001) % (Math.PI * 2);
  return all.sort((a, b) => turn(a) - turn(b));
})();

type Spot = readonly [x: number, y: number];
type Shape = (x: number, y: number) => boolean;
const rod = ([x0, y0]: Spot, [x1, y1]: Spot, r: number): Shape => {
  const [dx, dy] = [x1 - x0, y1 - y0];
  return (x, y) => {
    const t = Math.min(1, Math.max(0, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - x0 - t * dx, y - y0 - t * dy) <= r;
  };
};

/** Every pixel that is at least half covered, lit from the upper left. */
const solid = (b: Bitmap, [light, own, shade]: Tones, ...shapes: Shape[]): void => {
  const on: Shape = (x, y) => {
    let n = 0;
    for (let i = 0; i < 25; i++) if (shapes.some((s) => s(x + (i % 5) / 5 + 0.1, y + Math.floor(i / 5) / 5 + 0.1))) n++;
    return n > 12;
  };
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) if (on(x, y)) b.px(x, y, !on(x, y - 1) && !on(x - 1, y) ? light : !on(x, y + 1) || !on(x + 1, y) ? shade : own);
  }
};

/** A bicycle on one wheel, turned by so many degrees. The middle between its wheels is the middle of the glass. */
const bicycle = (degrees: number, front: boolean): Bitmap => {
  const b = new Bitmap(GLASS, GLASS);
  const [c, s] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  /** From a place on the bicycle, with the back hub at 0, 0 and the front one at 20, 0. */
  const at = (x: number, y: number): Spot => [Math.round(GLASS / 2 + (x - 10) * c - y * s - 0.5) + 0.5, Math.round(GLASS / 2 + (x - 10) * s + y * c) + 0.5];
  const [rear, nose, crank, seat, head, bar] = [at(0, 0), at(20, 0), at(8.4, 0.6), at(5.7, -7.4), at(15.2, -8.4), at(13.9, -13)];
  const wheel = ([cx, cy]: Spot): Shape => (x, y) => Math.abs(Math.hypot(x - cx, y - cy) - 4.5) < 1;
  const down = front ? nose : rear;
  solid(b, BONE, wheel(front ? rear : nose));
  solid(b, SUN, wheel(down));
  solid(b, TUBE, ...[[rear, crank], [crank, seat], [seat, head], [crank, head], [head, nose], [head, bar]].map(([p, q]) => rod(p!, q!, 0.95)));
  solid(b, BONE, rod(at(2.7, -8.8), at(7.8, -9), 1), rod(bar, at(10.7, -13.3), 1));
  b.hline(Math.floor(down[0]) - 6, Math.floor(down[1]) + 6, 13, 0x8d9abf);
  return b;
};

/** What stands on the buttons, drawn for the place it has there. */
const drawSigns = (atlas: Atlas): void => {
  // Both bicycles stand on the wheel that shines like the bolt. One is tall and steep, the other wide and low.
  atlas.add('sign-back', bicycle(-46, false), 0, 0);
  atlas.add('sign-front', bicycle(35, true), 0, 0);

  // Folded once: light on one side of it, shade on the other.
  const bolt = new Bitmap(13, 21);
  bolt.art(0, 0, [
    '.......LLLY', '.......LLY', '......LLYY', '......LLY', '.....LLYY', '.....LYY', '....LLYY', '....LYYY', '...LLYYYYYYY', '...LYYYYYYd', '..LLLLYYYd',
    '......YYd', '.....YYd', '.....YYd', '....YYd', '....YYd', '....Yd', '...YYd', '...Yd', '...Y', '..d',
  ], { L: 0xfff0b8, Y: C.taxi, d: 0xc98a2a });
  atlas.add('sign-bolt', bolt, 0, 0);
  const pause = new Bitmap(7, 9);
  pause.rect(0, 0, 2, 9, C.paper).rect(5, 0, 2, 9, C.paper);
  atlas.add('sign-pause', pause, 0, 0);
  // Good enough: whoever cannot tell the green sees the tick.
  const tick = new Bitmap(9, 8);
  tick.art(1, 1, ['......#', '.....##', '#...##.', '##.##..', '.###...', '..#....'], { '#': 0xffffff });
  atlas.add('sign-tick', tick.outline(0x1a2340), 0, 0);
};

/** Subway-style discs, slider parts and the wordmark. */
export const drawUi = (atlas: Atlas): void => {
  const logo = wordmark();
  atlas.add('wordmark', logo, Math.floor(logo.w / 2), 0);
  for (const d of [13, 15, 17, 21]) {
    const b = new Bitmap(d, d);
    const c = (d - 1) / 2;
    for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) if (Math.hypot(x - c, y - c) <= d / 2 + 0.05) b.px(x, y, 0xffffff);
    atlas.add(`ui-disc-${d}`, b, 0, 0);
  }
  drawGlass(atlas, GLASS);
  drawGlass(atlas, TOOL);
  drawGlass(atlas, 21);
  drawSigns(atlas);
  drawLocker(atlas);
  const halo = new Bitmap(47, 47);
  for (let y = 0; y < 47; y++) for (let x = 0; x < 47; x++) if (Math.abs(Math.hypot(x - 23, y - 23) - 22.6) <= 0.8) halo.px(x, y, 0xffffff);
  atlas.add('ui-halo-47', halo, 0, 0);
  // For new things: a small lamp that fits into the line of a rim, and around it the soft edge that every round button has.
  const lamp = new Bitmap(3, 3);
  lamp.art(0, 0, ['LLY', 'LYY', 'YYd'], { L: SUN[0], Y: SUN[1], d: SUN[2] });
  atlas.add('ui-lamp', lamp, 0, 0);
  const edge = new Bitmap(5, 5);
  edge.art(0, 0, ['.###.', '#...#', '#...#', '#...#', '.###.'], { '#': 0xffffff });
  atlas.add('ui-lamp-edge', edge, 0, 0);
};

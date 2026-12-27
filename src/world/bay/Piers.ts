import { clamp } from '../../utils/Math.ts';
import type { Bridge } from './Place.ts';
import { PPM, type View } from './View.ts';

/** Metres from shore to shore where the bridge never ends: the same as in `World`. */
const ENDLESS = 900;
/** Pixels from the lowest point of the road near a tower down to the water, and how far to both sides that point is looked for, in metres. */
const CLEAR = 104;
const NEAR = 42;

/** One tower of a bridge: the metre it stands at, and the height of the road there in metres. */
interface Tower { x: number; y: number }

const deck = (v: View, x: number): number => v.track.ground.y(clamp(x, v.track.ground.x0, v.track.ground.x1));
const smooth = (v: View, x: number): number => (deck(v, x - 9) + deck(v, x) + deck(v, x + 9)) / 3;

/** The towers that `World` and `CourseArt` put up, as far as they are in the picture. */
export const towers = (v: View, bridge: Bridge): Tower[] => {
  const endless = !Number.isFinite(v.leg.plan);
  const wide = endless ? ENDLESS : v.leg.plan - v.leg.x0;
  const { street } = v.r.layers;
  const first = endless ? Math.max(0, Math.floor((street.ix / PPM - 60 - v.leg.x0) / wide)) : 0;
  const out: Tower[] = [];
  const add = (x: number, y: number): void => {
    const px = street.X(Math.round(x * PPM));
    if (px > -110 && px < v.width + 110) out.push({ x, y });
  };
  for (let n = first; n < first + (endless ? 2 : 1); n++) {
    const x0 = v.leg.x0 + n * wide;
    // Where Sammy can ride up to the top of one, it stands where the ride wants it.
    const own = v.track.features.find((f) => f.kind === 'tower' && f.x0 > x0 && f.x1 < x0 + wide);
    if (own) add((own.x0 + own.x1) / 2, own.y0);
    for (let i = 0; i < bridge.towers; i++) {
      const x = x0 + (wide / bridge.towers) * (i + 0.5);
      if (!own || Math.abs(x - own.x0) >= 34) add(x, smooth(v, x));
    }
  }
  return out;
};

/** The row of the picture where a tower stands in the water. It is worked out once, from the road around it: a tower does not go up and down. */
const waterline = (v: View, x: number): number => {
  const { ground } = v.track;
  const low = v.once(`pier:${Math.round(x)}`, () => {
    if (x - NEAR < ground.x0 || x + NEAR > ground.x1) return NaN;
    let y = Infinity;
    for (let m = -NEAR; m <= NEAR; m += 3) y = Math.min(y, ground.y(x + m));
    return y;
  });
  return Number.isNaN(low) ? v.r.viewH + 60 : v.r.layers.street.Y(Math.round(low * PPM)) + CLEAR;
};

/**
 * The legs of a bridge and the concrete under them once more, upside down in the water and broken by the waves. Drawn before anything that lies on the water,
 * in whatever layer that is.
 */
export const reflections = (v: View, bridge: Bridge): void => {
  const { b } = v;
  const legs = v.s(`${bridge.tower}-legs`);
  const foot = v.s(`${bridge.tower}-foot`);
  b.pen().fog(v.air.fog[3]! + 0.04).above();
  for (const { x } of towers(v, bridge)) {
    const px = v.r.layers.street.X(Math.round(x * PPM));
    const row = waterline(v, x);
    if (row > v.r.viewH) continue;
    // Rows of it, further apart and more restless the closer they are to us.
    for (let i = 0; i < 26; i++) {
      const at = row + 3 + i * 3 + (i * i) / 20;
      const sway = Math.round(Math.sin(v.time * 1.5 + i * 1.9 + x) * (0.8 + i * 0.16));
      const [s, up] = i < 7 ? [foot, foot.h - 4 - i * 4] : [legs, (i * 11) % (legs.h - 3)];
      b.alpha(0.46 * (1 - i / 26)).part(s, px - (s.w >> 1) + sway, Math.round(at), 0, up, s.w, 2);
    }
  }
  b.pen();
};

/** What is under the towers of a bridge: legs down to a block of concrete, and foam around it. `ink` is the colour of the foam by this light. */
export const piers = (v: View, bridge: Bridge, ink: number): void => {
  const { b } = v;
  const legs = v.s(`${bridge.tower}-legs`);
  const foot = v.s(`${bridge.tower}-foot`);
  const top = v.s(bridge.tower);
  for (const { x, y } of towers(v, bridge)) {
    const px = v.X(Math.round(x * PPM));
    const from = v.layer.Y(Math.round(y * PPM) + 10) + top.h - top.ay;
    const row = waterline(v, x);
    const end = Math.min(row - foot.h + 6, v.r.viewH + 4);
    b.pen().fog(v.fog + 0.04);
    for (let at = from; at < end; at += legs.h) b.part(legs, px - (legs.w >> 1), at, 0, 0, legs.w, Math.min(legs.h, end - at));
    if (row - foot.h > v.r.viewH) continue;
    b.sprite(foot, px, row);
    b.pen().ink(ink, 0.92).sprite(v.s(v.frame('pier-foam', 4, 2.5)), px, row);
  }
  b.pen();
};

import type { Session } from '../game/Session.ts';
import { PPM } from '../game/GameConfig.ts';
import type { RidePose } from '../physics/BicyclePhysics.ts';
import { BIKE } from '../physics/PhysicsConfig.ts';
import type { Renderer } from '../rendering/Renderer.ts';
import { clamp, clamp01, lerp } from '../utils/Math.ts';

const INK = 0x10162c;
/** Pixels from the middle of the bicycle to its axles, down from there, and on to the road. */
const HUB = BIKE.axleX * PPM;
const DOWN = (BIKE.comHeight - BIKE.axleY) * PPM;
const TYRE = BIKE.axleY * PPM;
/** Half as many pixels as a tyre darkens under itself. */
const FOOT = 6;
/** Pixels above the road from which the shadow does not get any smaller. */
const HIGH = 110;
/** How thick and how dark each kind of piece is on the road: nothing, a hint, the bicycle, the edge of a tyre, a tyre. */
const TALL = [0, 1, 2, 2, 3] as const;
const DARK = [0, 0.22, 0.32, 0.4, 0.62] as const;

/**
 * What tells whether he rolls or flies. On the road it is dark right under each tyre and joins them along every bend of it. In the air it lies on the
 * road below him, along its slope, and the higher he is the smaller and paler. `lift`: pixels that he is drawn above his ride.
 */
export const drawShadow = (r: Renderer, s: Session, pose: RidePose, lift: number): void => {
  const { bike, track } = s;
  if (bike.mode === 'loop' || bike.mode === 'crash') return;
  const l = r.layers.street;
  const b = r.batch;
  const row = (wx: number): number => {
    const x = wx / PPM;
    const y = s.surfaceY(x, pose.cy);
    return track.ground.isGap(x) && y === track.ground.y(x) ? NaN : Math.round(y * PPM);
  };
  const c = Math.cos(pose.angle);
  const n = Math.sin(pose.angle);
  const mid = Math.round(pose.cx * PPM);
  const rear = Math.round(pose.cx * PPM - HUB * c + DOWN * n);
  const front = Math.round(pose.cx * PPM + HUB * c + DOWN * n);
  const rolls = (bike.mode === 'ground' || (bike.mode === 'air' && !bike.flies)) && lift < 1;
  let from = rear - FOOT;
  let to = front + FOOT;
  let sink = 0;
  let far = 0;
  if (!rolls) {
    const floor = row(mid);
    if (Number.isNaN(floor)) return;
    far = clamp01((pose.cy * PPM - BIKE.comHeight * PPM - floor + lift) / HIGH);
    const half = Math.round(lerp(16, 6, Math.sqrt(far)));
    from = mid - half;
    to = mid + half;
    // Barely off the road, it moves out from under the lower tyre, so that there is light between them from the first moment on.
    const hub = pose.cy * PPM - DOWN * c - HUB * Math.abs(n) + lift;
    const under = row(n > 0 ? rear : front);
    if (!Number.isNaN(under)) sink = Math.round(clamp(3 - (hub - TYRE - under), 0, 4));
  }
  const kindAt = (x: number): number => {
    if (!rolls) return x - from < 3 || to - x <= 3 ? 1 : 2;
    const off = Math.min(bike.tip > -0.02 ? Math.abs(x - rear) : FOOT + 1, bike.tip < 0.02 ? Math.abs(x - front) : FOOT + 1);
    if (off <= FOOT) return off > FOOT - 2 ? 3 : 4;
    return bike.tip === 0 ? 2 : x < rear || x > front ? 0 : 1;
  };
  let start = from;
  let y = row(from);
  let kind = kindAt(from);
  // One piece for as long as neither the road nor the shadow changes.
  for (let x = from + 1; x <= to; x++) {
    const ny = x === to ? NaN : row(x);
    const nk = x === to ? -1 : kindAt(x);
    if (ny === y && nk === kind) continue;
    if (!Number.isNaN(y) && kind > 0) {
      const tall = rolls ? TALL[kind]! : kind === 1 ? 2 : far < 0.5 ? 4 : 3;
      b.ink(INK, rolls ? DARK[kind]! : lerp(0.68, 0.3, far) * (kind === 1 ? 0.7 : 1));
      b.rect(l.X(start), l.Y(y) - 1 + sink - (rolls || kind === 1 ? 0 : 1), x - start, tall);
    }
    start = x;
    y = ny;
    kind = nk;
  }
  b.ink(0xffffff);
  b.pen();
};

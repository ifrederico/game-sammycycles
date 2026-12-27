import { PPM } from '../game/GameConfig.ts';
import type { Session } from '../game/Session.ts';
import type { CameraRig } from '../rendering/Camera.ts';
import type { Layer, Renderer } from '../rendering/Renderer.ts';
import { clamp, clamp01, lerp, smoothstep } from '../utils/Math.ts';
import { hash2 } from '../utils/Random.ts';
import { STAGES } from './Stages.ts';

/** m/s from which on the road begins to stream, and at which it does so as much as it can. A slope that pushes him counts as so many m/s more. */
const PACE = [23, 46] as const;
const PUSHED = 6;
/** m/s between which the streaks get longer still and there are more of them, but no brighter: 130 to 250 km/h. */
const WILD = [36, 70] as const;
/**
 * They lie on the road and nowhere else: art pixels above the line he rides on, and how many rows up from there they are spread over. The kerb behind the road
 * begins nine above the line, the white stone in front of it three below. What is painted in the middle stays free, or nobody could read it: only over the peaks, where there are two lines, they touch the upper one.
 */
const ROWS = [[-1, 2], [-1, 2], [4, 3], [4, 3], [5, 2]] as const;
/** One place for a streak in each of these rows every so many art pixels, and which part of a row is covered: slow, fast and wild. */
const CELL = 34;
const COVERS = [0.13, 0.5, 0.85] as const;
/** Seconds of road that one of them covers, slow, fast and wild, and art pixels it has at least. */
const TRACE = [0.03, 0.08, 0.13] as const;
const SHORTEST = 7;
/** A light tone of the road itself, and of the path through the park. White, they would be one more line on it. */
const ROAD = 0xd8dff2;
const PATH = 0xfff0d4;
const BRIGHT = [0.4, 0.5] as const;
/** Metres of road that stream: in front of him, where one looks, and behind him. The faster he is, the more of it. */
const AHEAD = [8, 30] as const;
const BEHIND = [5, 21] as const;
/** Metres above the road at which nothing of him touches it any more. */
const LEAVES = [1.9, 5] as const;
/** It bends with the hill, in pieces of so many pixels. */
const PIECE = 9;

/**
 * Fast, the picture opens, and whatever is painted into it gets smaller. A streak has to be as long on the glass at 170 km/h as it is on the road,
 * or he looks slower the faster he is. So it grows by as much as the picture has opened.
 */
const onGlass = (cam: CameraRig): number => clamp(cam.zoom, 1, 2.4);
/** … and from here on it is two art pixels thick, which is one and a half on the glass of a phone. */
const THICK = 1.7;

/** Row of a layer in which the road he is on lies at column `x`, and whether there is any: not over a hole, nor outside of the subway he is in. */
interface Floor {
  road(x: number): number;
  open(x: number): boolean;
}

const floorOf = (l: Layer, { bike, track: { ground, platforms } }: Session): Floor => {
  const at = (x: number): number => (l.ix + x) / PPM;
  const tunnel = bike.under ? platforms.find((p) => p.under && p.covers(bike.cx)) : undefined;
  if (!tunnel) return { road: (x) => l.Y(ground.y(clamp(at(x), ground.x0, ground.x1)) * PPM), open: (x) => !ground.isGap(at(x)) };
  return { road: (x) => l.Y(tunnel.curve.y(clamp(at(x), tunnel.curve.x0, tunnel.curve.x1)) * PPM), open: (x) => tunnel.covers(at(x)) };
};

/**
 * Fast, the road itself streams: thin streaks on the asphalt, where the light catches its grain, ahead of him, where one looks, and behind him, further both ways
 * and longer the faster he is. Each belongs to its own piece of road, so they all rush past with the street. Nothing of it is in the sky, on a house or in a face, and
 * while he flies there is none: the road has him back when he lands.
 */
export const drawSlipstream = (r: Renderer, s: Session, cam: CameraRig, night: number, calm: boolean): void => {
  const { bike, track } = s;
  const l = r.layers.street;
  const near = 1 - smoothstep(...LEAVES, bike.cy - s.surfaceY(bike.cx, bike.cy));
  const k = Math.max(smoothstep(...PACE, s.speed + PUSHED * cam.gain), bike.boosting ? 0.6 : 0) * near;
  if (k < 0.04 || cam.vx <= 0) return;
  const b = r.batch;
  const { road, open } = floorOf(l, s);
  const z = onGlass(cam);
  const thick = z > THICK ? 2 : 1;
  const wild = smoothstep(...WILD, s.speed);
  const by = (of: readonly [number, number, number]): number => lerp(lerp(of[0], of[1], k), of[2], wild);
  const long = Math.max(SHORTEST, s.speed * PPM * by(TRACE) * z ** 0.6);
  const many = (by(COVERS) * CELL) / long;
  const sx = l.X(bike.cx * PPM);
  const back = lerp(...BEHIND, k) * PPM;
  const front = lerp(...AHEAD, k) * PPM;
  const bright = lerp(...BRIGHT, k) * (1 - 0.3 * night) * (calm ? 0.4 : 1);
  const from = Math.floor((l.ix + sx - back - long) / CELL);
  const to = Math.floor((l.ix + sx + front) / CELL);
  for (let i = from; i <= to; i++) {
    const tone = STAGES[track.legAt((i * CELL) / PPM).stage]!.surface === 'park' ? PATH : ROAD;
    for (let row = 0; row < ROWS.length; row++) {
      const h = hash2(i, 9151 + row);
      // One more or less of them comes and goes softly.
      const sure = clamp01((many - (h % 100) / 100) * 12);
      if (sure <= 0) continue;
      const [low, spread] = ROWS[row]!;
      const lift = low + ((h >>> 8) % spread);
      const x0 = i * CELL + ((h >>> 14) % CELL) - l.ix;
      const own = long * (0.6 + ((h >>> 20) % 80) / 100);
      // It rises out of nothing a little ahead of him and lies down again far behind.
      const way = x0 + own - sx;
      const there = way > 0 ? 1 - way / front : 1 + way / back;
      if (there <= 0.05) continue;
      const n = Math.max(1, Math.round(own / PIECE));
      for (let p = 0; p < n; p++) {
        const a = x0 + (own * p) / n;
        const c = x0 + (own * (p + 1)) / n;
        if (!open(a) || !open(c)) continue;
        // It tapers off towards the end that he has left behind.
        const u = (p + 1) / n;
        b.pen().ink(tone, bright * sure * Math.min(1, there * 1.6) * Math.min(1, u * 1.7));
        // As thick straight up and down on a slope as on the flat, or it would hang over the edge there.
        const deep = u > 0.5 ? thick : 1;
        const [ya, yc] = [road(a) - lift - deep + 1, road(c) - lift - deep + 1];
        b.quad(a, ya, c, yc, c, yc + deep, a, ya + deep);
      }
    }
  }
  b.pen();
};

import { PPM } from '../game/GameConfig.ts';
import type { Session } from '../game/Session.ts';
import type { CameraRig } from '../rendering/Camera.ts';
import type { Renderer } from '../rendering/Renderer.ts';
import { clamp, clamp01, mod, smoothstep } from '../utils/Math.ts';
import { hash2 } from '../utils/Random.ts';

/** Dust hangs a little closer to the lens than the street does. */
const CLOSER = 1.35;
const CELL = 58;
/** Seconds of flight that one streak shows. */
const TRACE = 0.055;
/** m/s from which on the air shows, and at which it shows as much as it can. A slope that pushes him counts as so many m/s more. */
const AIR = [26, 42] as const;
const PUSHED = 8;
/** No streak is steeper than this. While a hard landing holds the picture the camera settles without moving on, and the lines would shoot up as tall as the screen. */
const STEEP = 1.2;

/** The wind of a dangerous speed: one line in so many art pixels of road, at so many heights above it. */
const GUST = 44;
const HEIGHTS = [12, 24, 40, 62, 92] as const;
/** It bends with the hill, in pieces of so many pixels. */
const PIECE = 14;

/**
 * Air made visible when Sammy is really moving. The specks hang still over the road and he rushes past them,
 * so their streaks point where he is going, rise when he dives and stop when time does.
 */
export const drawSlipstream = (r: Renderer, s: Session, cam: CameraRig, calm: boolean): void => {
  const { bike, track } = s;
  const pace = smoothstep(...AIR, s.speed + PUSHED * cam.gain);
  const k = Math.max(pace, bike.boosting ? 0.7 : 0) * (calm ? 0.3 : 1);
  if (k < 0.05 || cam.vx <= 0) return;
  const l = r.layers.front;
  const b = r.batch;
  const dx = clamp(cam.vx * TRACE * (0.8 + 0.5 * pace), 6, 34);
  const dy = clamp(-cam.vy / cam.vx, -STEEP, STEEP) * dx;
  const camX = cam.px * CLOSER;
  const high = Math.round(r.viewH * 0.86);
  const sx = l.X(bike.cx * PPM);
  const sy = l.Y(bike.cy * PPM);
  const from = Math.floor((camX - 40) / CELL);
  const to = Math.floor((camX + r.viewW + 40) / CELL);
  for (let i = from; i <= to; i++) {
    const h = hash2(i, 4711);
    // Each comes out of nothing and goes back there, one after the other.
    const there = clamp01((45 + 55 * k - (h % 100)) / 12);
    if (there <= 0) continue;
    const x = Math.round(i * CELL + ((h >>> 5) % CELL) - camX);
    const y = Math.round(mod(((h >>> 11) % high) + cam.py * CLOSER, high));
    // Air ends at the road, and nothing crosses Sammy's face.
    if (y > l.Y(track.ground.y(clamp((l.ix + x) / PPM, track.ground.x0, track.ground.x1)) * PPM) - 26) continue;
    if (Math.abs(x - sx) < 46 && Math.abs(y - sy) < 34) continue;
    const long = dx * (0.7 + ((h >>> 20) % 60) / 100);
    const rise = (dy / dx) * long;
    b.pen().ink(0xffffff, 0.2 * k * there).glow(0.8);
    b.line(x, y, x + long, y + rise, 1);
    // The leading end is the brighter one.
    b.ink(0xffffff, 0.34 * k * there);
    b.line(x, y, x + long * 0.4, y + rise * 0.4, 1);
  }
  b.pen();
};

/**
 * Too fast: the wind lies down along the road, in long lines that bend with every hill. There are none on the road
 * itself, none over a hole and none across Sammy, so nothing hides what comes next.
 */
export const drawGusts = (r: Renderer, s: Session, cam: CameraRig, night: number, calm: boolean): void => {
  const k = clamp01(s.danger + 0.35 * cam.gain * smoothstep(20, 28, s.speed)) * (calm ? 0.3 : 1);
  if (k < 0.04 || cam.vx <= 0) return;
  const { bike, track: { ground } } = s;
  const l = r.layers.street;
  const b = r.batch;
  const road = (x: number): number => l.Y(ground.y(clamp((l.ix + x) / PPM, ground.x0, ground.x1)) * PPM);
  const sx = l.X(bike.cx * PPM);
  const sy = l.Y(bike.cy * PPM);
  // In the dark they would outshine the road.
  const bright = (0.2 + 0.2 * k) * Math.min(1, k * 5) * (1 - 0.35 * night);
  const pieces = Math.round(2 + 7 * k);
  const from = Math.floor((l.ix - pieces * PIECE) / GUST);
  const to = Math.floor((l.ix + r.viewW) / GUST);
  for (let i = from; i <= to; i++) {
    for (let row = 0; row < HEIGHTS.length; row++) {
      const h = hash2(i, 9151 + row);
      const there = clamp01((18 + 40 * k - (h % 100)) / 8);
      if (there <= 0) continue;
      const lift = HEIGHTS[row]! + ((h >>> 8) % 12);
      let x = i * GUST + ((h >>> 14) % GUST) - l.ix;
      let y = road(x) - lift;
      let gap = ground.isGap((l.ix + x) / PPM);
      for (let n = 0; n < pieces; n++) {
        const x1 = x + PIECE;
        const y1 = road(x1) - lift;
        const next = ground.isGap((l.ix + x1) / PPM);
        if (!gap && !next && (Math.abs(x - sx) > 40 || Math.abs(y - sy) > 30)) {
          // The leading end is the brighter one.
          b.pen().ink(0xffffff, bright * there * (1 - n / pieces)).glow(0.8);
          b.line(x, y, x1, y1, 1);
        }
        x = x1;
        y = y1;
        gap = next;
      }
    }
  }
  b.pen();
};

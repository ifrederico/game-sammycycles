import { describe, expect, it } from 'vitest';
import { BicyclePhysics, createPose } from '../src/physics/BicyclePhysics.ts';
import { SammyAnimator } from '../src/player/Animation.ts';
import { DEFAULT_LOOK, SammyArt, createSammyPose, type SammyPose } from '../src/player/SammyArt.ts';
import { INK } from '../src/player/SammyHead.ts';
import { Spill } from '../src/player/Spill.ts';
import { TAU, clamp01, wrapAngle } from '../src/utils/Math.ts';
import { NONE, flatWorld } from './helpers.ts';

/** A long flight, turned by hand: `tuck` says how far he is pulled in at every moment. */
const flight = (way: 1 | -1, seconds: number, tuck: (t: number) => number, see: (p: SammyPose, t: number) => void, pace = 9): void => {
  const world = flatWorld(400);
  const [bike, sammy, pose] = [new BicyclePhysics(), new SammyAnimator(), createPose()];
  bike.spawn(world, 20, 20);
  sammy.reset();
  Object.assign(bike, { mode: 'air', airborneAnnounced: true, airTime: 0.3, vx: 20, vy: 26, cy: bike.cy + 30 });
  for (let i = 0; i < seconds * 60; i++) {
    const t = i / 60;
    for (let k = 0; k < 2; k++) bike.step(NONE, world);
    const angle = way * pace * t;
    Object.assign(bike, { angle, angVel: way * pace, airTurn: angle, flipped: 0, tuck: tuck(t) });
    bike.pose(1, pose);
    pose.angle = angle;
    sammy.update(bike, pose, 1 / 60, 0);
    see(sammy.pose, t);
  }
};

/** What the drawing works with, looked at from outside. */
interface Inside {
  j: Record<'gripX' | 'gripY' | 'hipX' | 'hipY' | 'neckX' | 'neckY' | 'bbX' | 'bbY', number>;
  bend: (ax: number, ay: number, bx: number, by: number, l1: number, l2: number, side: number) => void;
  locks: (p: SammyPose, x: number, y: number, angle: number) => void;
  skull: { cut: (face: string, step: number) => readonly number[] };
  headStep: number;
}

describe('Pulled in for a double', () => {
  it('he falls from where he is, and not back through all the turns he has made', () => {
    for (const way of [1, -1] as const) {
      for (const turns of [0.4, 0.5, 0.6, 1.5]) {
        const [spill, p] = [new Spill(), createSammyPose()];
        Object.assign(p, { angle: way * turns * TAU, lean: 1, tuck: 1 });
        spill.start(p);
        const bike = { tumble: { kind: 'over', time: 0, length: 1, height: 0.4, swift: 0.5, above: 1, slope: 0 } };
        let was = wrapAngle(p.lean - p.angle);
        for (let i = 0; i < 20; i++) {
          bike.tumble.time += 1 / 60;
          spill.fall(p, bike as never, createPose(), 1 / 60);
          // His hips and his chest, seen from the road.
          expect(Math.abs(wrapAngle(p.lean - was)), `${turns} turns, picture ${i}`).toBeLessThan(0.75);
          was = p.lean;
        }
      }
    }
  });

  it('he keeps his hands on the bars and his feet on the pedals, on limbs of their own length, however far and whichever way up', () => {
    for (const way of [1, -1] as const) {
      for (let k = 0; k <= 10; k++) {
        const art = new SammyArt();
        const inside = art as unknown as Inside;
        const bend = inside.bend.bind(art);
        const ends: [number, number, number, number][] = [];
        inside.bend = (ax, ay, bx, by, l1, l2, side) => {
          ends.push([bx, by, Math.hypot(bx - ax, by - ay) / (l1 + l2), l1]);
          bend(ax, ay, bx, by, l1, l2, side);
        };
        flight(way, 1, () => k / 10, (p, t) => {
          if (t < 0.4) return;
          ends.length = 0;
          art.draw(p);
          const { j } = inside;
          const what = `tuck ${k / 10} at ${((p.angle / TAU) * 360).toFixed(0)} degrees`;
          expect(ends.length, what).toBe(4);
          // Far arm, far leg, near leg, near arm: thighs are longer than upper arms.
          for (const [x, y, share, bone] of ends) {
            expect(share, what).toBeLessThan(1.001);
            if (bone < 7) expect(Math.hypot(x - j.gripX, y - j.gripY), what).toBeLessThan(1.6);
            else expect(Math.hypot(x - j.bbX, y - j.bbY), what).toBeLessThan(8);
          }
          for (let i = 0; i < art.bmp.w; i++) for (const [x, y] of [[i, 0], [i, art.bmp.h - 1], [0, i], [art.bmp.w - 1, i]] as const) expect(art.bmp.mat(x, y), what).toBe(0);
        });
      }
    }
  });

  it('he is smaller from every side, and both of his eyes look out over his arm', () => {
    for (const way of [1, -1] as const) for (const frame of ['bmx', 'cruiser', 'track', 'mini'] as const) for (const tuck of [0.55, 0.7, 0.85, 1]) {
      const art = new SammyArt();
      art.look = { ...DEFAULT_LOOK, frame };
      const inside = art as unknown as Inside;
      const locks = inside.locks.bind(art);
      let at: [number, number] = [0, 0];
      inside.locks = (p, x, y, angle) => {
        at = [Math.floor(x), Math.floor(y)];
        locks(p, x, y, angle);
      };
      flight(way, 1.2, () => tuck, (p, t) => {
        if (t < 0.4) return;
        art.draw(p);
        const { j } = inside;
        if (tuck === 1) {
          expect(j.neckY).toBeLessThan(22.5);
          expect(j.hipY).toBeLessThan(18);
        }
        const cut = inside.skull.cut('grin', inside.headStep);
        for (let i = 0; i < cut.length; i += 3) if (cut[i + 2] === INK) expect(art.bmp.get(at[0] + cut[i]!, at[1] + cut[i + 1]!), `${((p.angle / TAU) * 360).toFixed(0)} degrees, ${frame}, tuck ${tuck}`).toBe(INK);
      });
    }
  });

  it('he goes in and out without a jump, and opens up within three pictures of letting go, wherever he is in the turn', () => {
    const high = (p: SammyPose): number => p.hipY + Math.cos(p.lean) * (9.4 + p.stretch);
    for (const way of [1, -1] as const) {
      for (let go = 0.9; go < 1.6; go += 0.1) {
        let was: [number, number, number] | null = null;
        let small = 0;
        flight(way, go + 0.6, (t) => (t < go ? clamp01((t - 0.4) / 0.25) : clamp01(1 - (t - go) / 0.2)), (p, t) => {
          const now: [number, number, number] = [p.hipX, p.hipY, high(p)];
          if (was) now.forEach((v, i) => expect(Math.abs(v - was![i]!), `at ${t.toFixed(2)}`).toBeLessThan(i === 2 ? 5 : 3.5));
          was = now;
          if (t < go) small = high(p);
          else if (t >= go + 2.5 / 60 && t < go + 3.5 / 60) expect(high(p)).toBeGreaterThan(small + 6);
        });
      }
    }
  });
});

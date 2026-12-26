import { describe, expect, it } from 'vitest';
import { BicyclePhysics, createPose } from '../src/physics/BicyclePhysics.ts';
import { Curve, Span } from '../src/physics/TerrainPhysics.ts';
import { SammyAnimator } from '../src/player/Animation.ts';
import { SammyArt, createSammyPose } from '../src/player/SammyArt.ts';
import { RoadBuilder } from '../src/world/RoadBuilder.ts';

interface Shot {
  x: number;
  kmh: number;
  /** His neck in the bicycle's frame. */
  nx: number;
  ny: number;
  crank: number;
  toil: number;
  flat: boolean;
  /** How far a hand or a foot is off its place. */
  off: number;
  roll: number;
}

/** So many hills of twenty degrees, one after the other, with a level top. `hold`: is the button down here? */
const LENGTH = 60;
const ride = (hills: number, metres: number, hold: (x: number) => boolean = () => false, speed = 9): Shot[] => {
  const ground = new Curve();
  const m = Math.tan((20 * Math.PI) / 180);
  const road = new RoadBuilder(ground, () => new Span()).start(-60, 0).run(70);
  for (let i = 0; i < hills; i++) road.arc(7, m).run(metres).arc(8, 0).run(3).arc(9, -0.2).run(6).arc(7, 0).run(LENGTH - 40 - metres);
  road.run(400);
  const world = { ground, platforms: [], loops: [] };
  const bike = new BicyclePhysics();
  const sammy = new SammyAnimator();
  const pose = createPose();
  bike.spawn(world, 0, speed);
  sammy.reset();
  const shots: Shot[] = [];
  while (bike.cx < 10 + hills * LENGTH) {
    for (let i = 0; i < 2; i++) bike.step({ dive: hold(bike.cx), lean: 0, boost: false }, world);
    bike.pose(1, pose);
    sammy.update(bike, pose, 1 / 60, ground.y(pose.cx));
    const p = sammy.pose;
    const back = 9.4 + p.stretch;
    shots.push({
      x: bike.cx, kmh: bike.speed * 3.6, nx: p.hipX + Math.sin(p.lean) * back, ny: p.hipY + Math.cos(p.lean) * back, crank: sammy.pedals.angle,
      toil: p.toil, flat: p.flat, off: Math.max(p.wave, p.kick, p.kickFar), roll: p.roll,
    });
  }
  return shots;
};
const spread = (s: Shot[], of: 'nx' | 'ny' | 'roll'): number => Math.max(...s.map((q) => q[of])) - Math.min(...s.map((q) => q[of]));

describe('a climb', () => {
  it('without speed is work: his whole body goes into every stroke, and the bicycle leans away from it', () => {
    const slow = ride(1, 16).filter((s) => s.x > 20 && s.x < 32);
    for (const s of slow) expect(s.kmh).toBeLessThan(25);
    expect(slow.every((s) => s.toil === 1)).toBe(true);
    expect(spread(slow, 'ny')).toBeGreaterThan(3.4);
    expect(spread(slow, 'roll')).toBeGreaterThan(1.5);
    // Fewer than two strokes a second, and the long leg hangs there: much slower than the push.
    const turn = slow.slice(1).map((s, i) => s.crank - slow[i]!.crank);
    expect((slow[slow.length - 1]!.crank - slow[0]!.crank) / Math.PI / (slow.length / 60)).toBeLessThan(1.8);
    expect(Math.min(...turn)).toBeLessThan(Math.max(...turn) * 0.4);
    expect(Math.min(...turn)).toBeGreaterThan(0);
  });

  it('with speed is not', () => {
    const fast = ride(1, 16, undefined, 24).filter((s) => s.kmh > 31);
    expect(fast.length).toBeGreaterThan(60);
    expect(fast.some((s) => s.toil === 1 || Math.abs(s.roll) > 0.1)).toBe(false);
  });

  it('begins and ends softly', () => {
    for (const hold of [undefined, (x: number) => x > 15 && x < 36]) {
      const s = ride(2, 16, hold);
      s.forEach((q, i) => {
        // Letting go is a leap, and has always been one.
        if (i && !hold) expect(Math.hypot(q.nx - s[i - 1]!.nx, q.ny - s[i - 1]!.ny), `at ${q.x.toFixed(1)} m`).toBeLessThan(0.8);
        if (i) expect(Math.abs(q.roll - s[i - 1]!.roll), `at ${q.x.toFixed(1)} m`).toBeLessThan(0.3);
      });
      // No face is only a flicker.
      let from = 0;
      s.forEach((q, i) => {
        if (!i || q.toil === s[i - 1]!.toil) return;
        if (from) expect(i - from, `at ${q.x.toFixed(1)} m`).toBeGreaterThan(13);
        from = i;
      });
    }
  });

  it('on which he holds the button costs him: teeth together, tyres flat, heavy strokes, and a deep breath afterwards', () => {
    const s = ride(1, 16, (x) => x > 14 && x < 34, 16);
    const hard = s.filter((q) => q.x > 24 && q.x < 34);
    expect(hard.every((q) => q.toil === 2 && q.flat)).toBe(true);
    expect(hard[hard.length - 1]!.crank - hard[0]!.crank).toBeGreaterThan(Math.PI);
    const free = ride(1, 16).filter((q) => q.x > 24 && q.x < 34);
    expect(Math.max(...hard.map((q) => q.ny))).toBeLessThan(Math.max(...free.map((q) => q.ny)) - 2);
    expect(s.some((q) => q.x > 34 && q.toil === 3)).toBe(true);
    expect(s[s.length - 1]!.flat).toBe(false);
  });

  it('ends with a sigh, and now and then with a hand or a leg shaken out, but never while the button is down', () => {
    const s = ride(5, 14);
    let shaken = 0;
    for (let i = 0; i < 5; i++) {
      const top = s.filter((q) => q.x > 10 + i * LENGTH + 20 && q.x < 10 + i * LENGTH + 55);
      expect(top.some((q) => q.toil === 3), `hill ${i}`).toBe(true);
      if (top.some((q) => q.off > 0.8)) shaken++;
    }
    expect(shaken).toBeGreaterThan(1);
    expect(shaken).toBeLessThan(5);
    const held = ride(1, 14, (x) => x > 40);
    expect(held.filter((q) => q.x > 41.5 && q.off > 0.1)).toHaveLength(0);
  });

  it('rocks the bicycle, but not the wheels on the road', () => {
    // The pedals between the wheels do move.
    const art = new SammyArt();
    const feet = (roll: number): string => {
      const p = createSammyPose();
      p.roll = roll;
      art.draw(p);
      let s = '';
      for (let y = art.cy + 11; y < 128; y++) for (let x = 0; x < 128; x++) if (Math.abs(x - art.cx) > 8) s += art.bmp.get(x, y) < 0 ? '.' : '#';
      return s;
    };
    expect(feet(0)).toContain('#');
    for (const roll of [-2, -1, 0.5]) expect(feet(roll)).toBe(feet(0));
  });
});

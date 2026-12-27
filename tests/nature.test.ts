import { describe, expect, it } from 'vitest';
import { buildArt } from '../src/art/index.ts';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { Session } from '../src/game/Session.ts';
import { CLEAR } from '../src/rendering/Lighting.ts';
import { Nature } from '../src/world/Nature.ts';
import { Ropes } from '../src/world/Ropes.ts';
import { PARK_STAGE } from '../src/world/Stages.ts';
import { Wind } from '../src/world/Wind.ts';
import { Theatre } from './theatre.ts';

const art = buildArt();
const { atlas } = art;

const ride = (stage: number): Session => {
  const s = new Session();
  s.start({ mode: 'endless', seed: 31, stage, stay: true, intro: false, auto: true, best: 0 });
  return s;
};

/** Rides for some seconds with a picture every `every` physics steps. */
const go = (s: Session, n: Nature, seconds: number, every: number): void => {
  for (let i = 1; i <= seconds * 120; i++) {
    s.step(PHYSICS_DT);
    if (i % every === 0) n.update(s, CLEAR, every * PHYSICS_DT);
  }
};

describe('the wind', () => {
  it('trails behind Sammy, dies down, and leans on what stands there', () => {
    const w = new Wind();
    w.reset(0);
    for (let i = 0; i < 120; i++) w.step(1 / 60, i / 3, 1, 20, 0);
    expect(w.stir(38)).toBeGreaterThan(8);
    expect(w.stir(30)).toBeLessThan(w.stir(38));
    expect(w.stir(48)).toBe(0);
    let most = 0;
    for (let i = 0; i < 600; i++) {
      w.step(1 / 60, 40, 1, 0, 0);
      most = Math.max(most, Math.abs(w.lean(37)));
      expect(Math.abs(w.lean(37))).toBeLessThan(40);
    }
    expect(most).toBeGreaterThan(6);
    expect(w.stir(38)).toBe(0);
    expect(Math.abs(w.lean(37) - w.waft(37))).toBeLessThan(0.1);
  });
});

describe('ropes', () => {
  it('hang still in still air, swing by whole pixels when Sammy comes by, and settle again', () => {
    const ropes = new Ropes(atlas);
    const wind = new Wind();
    wind.reset(0);
    wind.breeze = 0;
    const rope = (ropes as unknown as { pool: Parameters<Ropes['hang']>[0][] }).pool[0]!;
    ropes.hang(rope, 2, 9, 10);
    let home: number[][] = [];
    /** The furthest any knot moves on the screen, in art pixels. */
    const run = (seconds: number, x: (t: number) => number, v: number): number => {
      home = Array.from(rope.px, (p, k) => [p, rope.py[k]!]);
      let far = 0;
      for (let i = 0; i < seconds * 60; i++) {
        wind.step(1 / 60, x(i / 60), 1.2, v, 0);
        ropes.move(rope, 1 / 60, wind);
        home.forEach((h, k) => (far = Math.max(far, Math.hypot(rope.px[k]! - h[0]!, rope.py[k]! - h[1]!))));
      }
      return far;
    };
    run(8, () => 0, 0);
    expect(run(3, () => 0, 0)).toBeLessThanOrEqual(1);
    const swung = run(4, (t) => t * 20, 20);
    expect(swung).toBeGreaterThan(3);
    expect(swung).toBeLessThan(20);
    run(14, () => 80, 0);
    expect(run(2, () => 80, 0)).toBeLessThanOrEqual(1);
  });
});

describe('the second physics world', () => {
  it('ends up the same at 30, 60 and 144 pictures a second', () => {
    const last = [30, 60, 144].map((rate) => {
      const s = ride(3);
      const n = new Nature(atlas);
      n.reset(31);
      const rope = (n.ropes as unknown as { pool: Parameters<Ropes['hang']>[0][] }).pool[0]!;
      n.ropes.hang(rope, 2, 9, 9);
      let due = 0;
      for (let i = 0; i < rate * 3; i++) {
        rope.seen = true;
        for (due += 1 / rate; due > PHYSICS_DT - 1e-9; due -= PHYSICS_DT) s.step(PHYSICS_DT);
        n.update(s, CLEAR, 1 / rate);
      }
      return { time: n.wind.time, wake: n.wind.stir(s.bike.cx - 4), roll: rope.roll[6]! };
    });
    for (const l of last) {
      expect(l.time).toBeCloseTo(3, 1);
      expect(Math.abs(l.wake - last[1]!.wake)).toBeLessThan(0.6);
      expect(Math.abs(l.roll - last[1]!.roll)).toBeLessThan(0.08);
    }
  });

  it('never touches the ride', () => {
    const plain = ride(5);
    const windy = ride(5);
    const n = new Nature(atlas);
    n.reset(31);
    for (let i = 0; i < 30 * 120; i++) plain.step(PHYSICS_DT);
    go(windy, n, 30, 2);
    expect(windy.bike.cx).toBe(plain.bike.cx);
    expect(windy.bike.cy).toBe(plain.bike.cy);
  });

  it('stays bounded over twenty kilometres', () => {
    const s = ride(5);
    const n = new Nature(atlas);
    n.reset(31);
    let most = 0;
    while (s.bike.cx < 20000) {
      go(s, n, 5, 2);
      const { all } = n.loose.count();
      most = Math.max(most, all);
    }
    expect(most).toBeGreaterThan(20);
    expect(most).toBeLessThanOrEqual(320);
  });

  it('moves every tree along the road, each in its own time', () => {
    const t = new Theatre(art);
    t.begin({ stage: PARK_STAGE, seed: 3 });
    const { batch, layers: { street } } = t.r;
    const patch = batch.patch.bind(batch);
    const trees = new Map(atlas.names().filter((n) => /^(tree|palm|pk-(cypress|gum|palm))/.test(n)).map((n) => [`${atlas.get(n).u} ${atlas.get(n).v}`, atlas.get(n)]));
    const tops = new Map<string, number[]>();
    let crown = 0;
    let tree = '';
    batch.patch = ((...a: Parameters<typeof patch>) => {
      const [x, , , , , , , , u, v, u1, v1] = a;
      const key = `${Math.min(u, u1)} ${v}`;
      // The first strip of a tree is its top, the last one its foot, which stays where it is.
      if (trees.has(key)) [tree, crown] = [key, x];
      const s = trees.get(tree);
      if (s && v1 === s.v + s.h) {
        const at = `${tree} ${x + street.ix}`;
        tops.set(at, [...(tops.get(at) ?? []), crown - x]);
        tree = '';
      }
      return patch(...a);
    }) as typeof patch;
    for (let i = 0; i < 1500; i++) t.picture();
    const long = [...tops.values()].filter((q) => q.length > 90);
    expect(long.length).toBeGreaterThan(8);
    const moving = long.filter((q) => new Set(q).size > 1);
    expect(moving.length / long.length).toBeGreaterThan(0.8);
    // No jolts: from one picture to the next a crown moves by a pixel or two.
    for (const q of long) for (let i = 1; i < q.length; i++) expect(Math.abs(q[i]! - q[i - 1]!)).toBeLessThan(4);
  }, 60_000);
});

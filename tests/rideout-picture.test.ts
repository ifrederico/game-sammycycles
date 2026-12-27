import { describe, expect, it } from 'vitest';
import { Atlas } from '../src/art/Atlas.ts';
import { Bitmap } from '../src/art/Bitmap.ts';
import { SHEET } from '../src/art/rideout/index.ts';
import { angleOf, heldAt } from '../src/art/rideout/riders/index.ts';
import { STREET_PARTS } from '../src/art/rideout/street/index.ts';
import { BACK, CAR_SIZE, PX, cameraOf, type Car, type Rider, type Scene } from '../src/rideout/Contract.ts';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { DEFAULT_LOOK } from '../src/player/SammyArt.ts';
import { SammyBack } from '../src/player/SammyBack.ts';
import { RideOut, idle } from '../src/rideout/RideOut.ts';
import type { Stand } from '../src/rideout/view/Layout.ts';
import { Movers, spared } from '../src/rideout/view/Movers.ts';
import { flank } from '../src/rideout/view/Order.ts';
import { Stage } from '../src/rideout/view/Stage.ts';
import { StreetView } from '../src/rideout/view/StreetView.ts';
import { SKILLS, rideOut } from './rideout-rides.ts';

describe('Nothing jumps', () => {
  it('whoever falls back past the lens swings out to one side, never faster than one can follow, and does not change it on the way', () => {
    const atlas = new Atlas(64);
    const stage = new Stage(atlas);
    const movers = new Movers(atlas, stage);
    const ride = new RideOut(5, 0.01, 1);
    movers.scene = ride as Scene;
    const { lens } = stage;
    const [him] = ride.rivals as unknown as (Rider & { x: number; z: number })[];
    const dt = 1 / 60;
    ride.sammy.z = 200;
    lens.z = 194;
    lens.x = 0;
    lens.aim();
    let before: number | null = null;
    const sides = new Set<number>();
    for (let z = 203; z > 196.45; z -= 9 * dt) {
      // Right in the middle, a little to the left and to the right of it by turns.
      Object.assign(him!, { z, x: 0.3 * Math.sin(z * 3) });
      movers.step(dt);
      const out = movers.place(him!) - him!.x;
      if (before !== null) expect(Math.abs(out - before)).toBeLessThan(14 * dt + 1e-6);
      if (Math.abs(out) > 0.1) sides.add(Math.sign(out));
      before = out;
    }
    expect(sides.size).toBe(1);
    expect(Math.abs(before!)).toBeGreaterThan(1.5);
  });

  it('whoever rides beside Sammy or behind him holds his things on the far side of him, and does not juggle them', () => {
    const atlas = new Atlas(64);
    const stage = new Stage(atlas);
    const movers = new Movers(atlas, stage);
    const ride = new RideOut(5, 0.01, 1);
    movers.scene = ride as Scene;
    const { lens } = stage;
    const him = ride.rivals[0] as unknown as Rider & { x: number; z: number };
    const inLeft = (): boolean => (movers as unknown as { carries(r: Rider): boolean }).carries(him);
    const dt = 1 / 60;
    ride.sammy.z = 200;
    lens.z = 194;
    lens.aim();
    let wrong = 0;
    let changes = 0;
    let last: boolean | null = null;
    // Three times over to the other side of him and back, slowly, beside him and right behind him.
    for (const dz of [0.3, -1.5]) for (let t = 0; t < 12; t += dt) {
      const x = 1.6 * Math.sin((t * Math.PI) / 2);
      Object.assign(him, { x: ride.sammy.x + x, z: ride.sammy.z + dz, act: 'ride' });
      stage.time += dt;
      movers.step(dt);
      const left = inLeft();
      if (Math.abs(x) > 0.5 && left !== x < 0) wrong++;
      if (last !== null && left !== last) changes++;
      last = left;
    }
    expect(wrong).toBeLessThan(5);
    expect(changes).toBeLessThanOrEqual(13);
    // Only to strike him he takes it over to his side, and then back.
    Object.assign(him, { x: ride.sammy.x - 1.2, act: 'swing', side: 1 });
    expect(inLeft()).toBe(false);
    him.act = 'ride';
    stage.time += 0.1;
    expect(inLeft()).toBe(false);
    stage.time += 0.3;
    expect(inLeft()).toBe(true);
  });

  it('one can see through whoever is right behind Sammy, as long as he covers him and no longer, and he never flashes', () => {
    const atlas = new Atlas(64);
    const stage = new Stage(atlas);
    const movers = new Movers(atlas, stage);
    const ride = new RideOut(5, 0.01, 1);
    movers.scene = ride as Scene;
    const { lens } = stage;
    const him = ride.rivals[0] as unknown as Rider & { x: number; z: number };
    lens.reset(ride.course);
    ride.sammy.z = 200;
    Object.assign(lens, { z: 200 - BACK, x: 0, f: PX * BACK, gap: BACK });
    lens.y = lens.rise(200) + 4;
    lens.aim();
    const bare = (): number => (movers as unknown as { keeps(r: Rider): { bare: number } }).keeps(him).bare;
    /** How much one sees of him after he has been there for a while. */
    const at = (x: number, dz: number): number => {
      Object.assign(him, { x: ride.sammy.x + x, z: ride.sammy.z + dz, act: 'ride', wheel: 0 });
      let last = bare();
      for (let i = 0; i < 90; i++) {
        movers.step(1 / 60);
        expect(Math.abs(bare() - last)).toBeLessThan(0.15);
        last = bare();
      }
      return last;
    };
    expect(at(0, -1.3)).toBeLessThan(0.5);
    // In front of him, beside him, and so far behind him that he hides nothing but the road.
    expect(at(0, 1)).toBeGreaterThan(0.98);
    expect(at(1.6, -1.3)).toBeGreaterThan(0.98);
    expect(at(0, -3)).toBeGreaterThan(0.98);
  });

  it('a thing can be held at any angle in either hand: with a drawing that is close to it, turned by the rest', () => {
    for (const left of [true, false]) {
      for (const k of [0, 1, 2, 3, 4] as const) expect(heldAt(angleOf({ k, flip: left }), left)).toEqual({ k, flip: left, turn: 0 });
      for (let angle = -0.87; angle < Math.PI + 0.87; angle += 0.05) {
        const { k, flip, turn = 0 } = heldAt(angle, left);
        expect(Math.abs(angleOf({ k, flip }) + turn - angle)).toBeLessThan(0.07);
        expect(Math.abs(turn)).toBeLessThan(0.75);
      }
    }
  });

  it('after a fall somebody comes back softly, all in one go', () => {
    const ride = new RideOut(5, 0.01, 1);
    const { sammy } = ride;
    let last = 0;
    for (let safe = 3; safe >= 0; safe -= 1 / 60) {
      Object.assign(sammy, { act: 'ride', safe });
      const now = spared(sammy);
      expect(now).toBeGreaterThanOrEqual(last);
      last = now;
    }
    expect(last).toBe(1);
  });
});

describe('The winner', () => {
  it('cheers: what he holds goes up over his head, on one wheel, on two, and when he stands', () => {
    const back = new SammyBack(new Bitmap(128, 128));
    const him: Rider = { id: 'sammy', x: 0, y: 0, z: 0, v: 13, lean: 0, wheel: 0, pedal: 0.1, push: 1, poised: 0, act: 'ride', side: 1, at: 0, weapon: 'bread', wear: 0, balance: 1, safe: 0, boosting: false };
    let time = 0;
    const lifts = (secs: number, more: Partial<Rider>): number => {
      let least = 999;
      for (let t = 0; t < secs; t += 1 / 60) {
        back.draw(DEFAULT_LOOK, { ...him, ...more }, (time += 1 / 60));
        // He needs a moment.
        if (t > 0.5) least = Math.min(least, back.hand!.y);
      }
      return least;
    };
    const rides = lifts(2, {});
    expect(lifts(2, { home: 2 })).toBeLessThan(rides + 6);
    for (const more of [{ wheel: 0.7 }, {}, { v: 0 }]) expect(lifts(4, { home: 1, ...more })).toBeGreaterThan(rides + 18);
  });

  it('leads the crew against the sun: Sammy with all of them behind him in an arrow, also when they stand, or whoever else it was, in front of everybody', () => {
    const seen = { won: 0, lost: 0 };
    for (const [name, n, seed] of [['perfect', 1, 5], ['perfect', 3, 7], ['good', 8, 4], ['casual', 1, 61], ['beginner', 2, 62], ['casual', 6, 66]] as const) {
      let last: RideOut | null = null;
      rideOut(SKILLS[name]!, seed, n, (r) => {
        const { size } = cameraOf(r);
        r.frame = 2.86 / size;
        last = r;
      });
      const r = last! as RideOut;
      // Until all of them have come to a stop at the water.
      for (let t = 0; t < 4; t += PHYSICS_DT) {
        r.step(idle(), PHYSICS_DT);
        if (r.place === 1) for (const b of r.rivals) expect(b.z, `${name} ${n}`).toBeLessThan(r.sammy.z - 1);
      }
      expect(r.sammy.v + Math.max(...r.rivals.map((b) => b.v)), `${name} ${n}`).toBeLessThan(0.3);
      const at = r.rivals.map((b) => ({ home: b.home, dx: b.x - r.sammy.x, dz: b.z - r.sammy.z }));
      if (r.place === 1) {
        seen.won++;
        // Two lead the arrow, one on each side, and there is air between them and him.
        const [one, two] = at.slice().sort((a, b) => b.dz - a.dz);
        expect(one!.dx * two!.dx, `${name} ${n}`).toBeLessThan(0);
        for (const b of [one!, two!]) expect(Math.abs(b.dx), `${name} ${n}`).toBeGreaterThan(1.1);
        // Behind them it gets wider, row by row, and nobody is so far behind that he is out of the picture.
        const width = (from: number, to: number): number => Math.max(...at.filter((b) => b.dz <= from && b.dz > to).map((b) => Math.abs(b.dx) / (1 + b.dz / cameraOf(r).back)));
        expect(width(-3.4, -5.2), `${name} ${n}`).toBeGreaterThan(width(-1, -2.4) + 0.5);
        for (const b of at) expect(b.dz, `${name} ${n}`).toBeGreaterThan(-6.2);
        // The light on the road behind him is his.
        for (const b of at) expect(Math.abs(b.dx), `${name} ${n}`).toBeGreaterThan(0.5);
      } else {
        seen.lost++;
        const first = at.slice().sort((a, b) => b.dz - a.dz)[0]!;
        // Whoever it was all about rides at Sammy's side, also if it was he who has won.
        const his = r.short?.who ?? r.host?.id;
        const best = r.rivals.filter((b) => b.id !== his).sort((a, b) => (a.home || 99) - (b.home || 99))[0]!;
        expect(first.home, `${name} ${n}`).toBe(best.home);
        expect(Math.abs(first.dx), `${name} ${n}`).toBeLessThan(0.7);
      }
    }
    expect(Math.min(seen.won, seen.lost)).toBeGreaterThan(0);
  });
});

describe('A boost', () => {
  it('begins with Sammy low over the bars, and then he is up again', () => {
    const bmp = new Bitmap(128, 128);
    const back = new SammyBack(bmp);
    const him: Rider = { id: 'sammy', x: 0, y: 0, z: 0, v: 13, lean: 0, wheel: 0, pedal: 0.1, push: 1, poised: 0, act: 'ride', side: 1, at: 0, weapon: null, wear: 0, balance: 1, safe: 0, boosting: false };
    let time = 0;
    /** The row in which his helmet begins after so many seconds more. */
    const top = (secs: number, more: Partial<Rider>): number => {
      for (let t = 0; t < secs; t += 1 / 60) back.draw(DEFAULT_LOOK, { ...him, ...more }, (time += 1 / 60));
      return Math.floor(bmp.data.findIndex((v, i) => i % 4 === 3 && v > 0) / 4 / bmp.w);
    };
    const rides = top(1, {});
    const pushes = { boosting: true, push: 1.5 };
    expect(top(0.2, pushes)).toBeGreaterThan(rides + 9);
    expect(top(0.5, pushes)).toBeLessThan(rides + 6);
  });
});

describe('At the kerb', () => {
  it('nobody on the pavement is painted over a car that hides him', () => {
    // The layout only places what somebody has drawn.
    const atlas = new Atlas(SHEET.w, SHEET.most);
    for (const part of STREET_PARTS) part(atlas);
    atlas.pack();
    const view = new StreetView(atlas);
    const painted: (Stand | Car)[] = [];
    // Only the order counts here.
    const inside = view as unknown as { scene: Scene; early: Set<Stand>; walls: object[]; post(p: Stand): void; gather(): void; paint(from: number, to: number, what?: string): void; movers: { draw(m: unknown, kind: string): void } };
    inside.post = (p) => void painted.push(p);
    inside.movers.draw = (m, kind) => void (kind === 'car' && painted.push(m as Car));
    let ride: RideOut | null = null;
    let [hidden, wrong, i] = [0, 0, 0];
    rideOut(SKILLS.good!, 5, 1, (r) => {
      if (r !== ride) view.reset((ride = r) as Scene, { n: 1, seed: 5 });
      if (r.phase !== 'ride' || i++ % 12) return;
      const { lens } = view;
      Object.assign(lens, { z: r.sammy.z - BACK, x: r.sammy.x * 0.8, y: lens.rise(r.sammy.z) + 4, f: PX * BACK, gap: BACK });
      lens.aim();
      inside.scene = r as Scene;
      inside.early.clear();
      painted.length = 0;
      inside.gather();
      // The way it is painted at full speed: from far away to where things rush by, and then those on the road once more from there to Sammy, and past him.
      inside.paint(lens.z + 30, Infinity);
      inside.paint(r.sammy.z, lens.z + 30, 'sides');
      inside.paint(r.sammy.z, lens.z + 30, 'road');
      inside.paint(-Infinity, r.sammy.z, 'sides');
      inside.paint(-Infinity, r.sammy.z, 'road');
      expect(new Set(painted).size).toBe(painted.length);
      painted.forEach((c, k) => {
        if (!('id' in c)) return;
        const side = flank(lens, c);
        const rear = c.z - CAR_SIZE[c.id][1] / 2;
        const behind = (p: Stand | Car): boolean => !('id' in p) && !p.over && side !== 0 && p.z > rear && (p.x - c.x) * side < 0;
        hidden += painted.slice(0, k).filter(behind).length;
        wrong += painted.slice(k + 1).filter(behind).length;
      });
    });
    expect(hidden).toBeGreaterThan(1000);
    expect(wrong).toBe(0);
  });
});

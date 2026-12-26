/**
 * A stage for the picture of the ride-out: a made-up ride, seen through the real renderer. Runs in the page of the game.
 *   sh tools/rideout/lab.sh <out prefix> "<js>"      `await see(z)` puts the picture of that metre on the screen, `snap(name)` saves it.
 */
import { Atlas } from '../../src/art/Atlas.ts';
import { RIDEOUT_PARTS } from '../../src/art/rideout/index.ts';
import type { Game } from '../../src/game/Game.ts';
import { SECTIONS, RIDERS, type Car, type Course, type Rider, type Scene, type Thing, type WeaponId } from '../../src/rideout/Contract.ts';
import { StreetView } from '../../src/rideout/view/StreetView.ts';
import { RidePilot } from '../../src/rideout/Pilot.ts';
import { RideOut } from '../../src/rideout/RideOut.ts';
import { SammyBack } from '../../src/player/SammyBack.ts';

const wave = (z: number, from: number, to: number): number => (z <= from || z >= to ? 0 : Math.sin(((z - from) / (to - from)) * Math.PI));

export const course: Course = {
  length: 2400,
  sections: SECTIONS.map((id, i) => ({ id, from: i * 600, to: (i + 1) * 600 })),
  bend: (z) => (wave(z, 620, 760) * 1) / 110 - (wave(z, 780, 960) * 1) / 100 + (wave(z, 980, 1150) * 1) / 130 + (wave(z, 1660, 1790) * 1) / 90,
  rise: (z) => 3.2 * wave(z, 640, 820) ** 2 + 2.6 * wave(z, 840, 980) ** 2 + 3.4 * wave(z, 990, 1160) ** 2,
  half: (z) => 5.2 - 1 * (z > 600 && z < 1200 ? Math.min(1, (z - 600) / 60, (1200 - z) / 60) : 0),
};

export const rider = (id: Rider['id'], x: number, z: number, more: Partial<Rider> = {}): Rider => ({
  id, x, y: 0, z, v: 12, lean: 0, wheel: 0, pedal: 0, push: 1, poised: 0, act: 'ride', side: 1, at: 0, weapon: null, wear: 0, balance: 1, safe: 0, boosting: false, ...more,
});

/** Eleven riders around Sammy, some cars and things ahead. */
export const scene = (z: number, more: Partial<Scene> = {}): Scene => {
  const sammy = rider('sammy', 0.6, z, { v: 14 });
  const at: readonly [number, number][] = [[-1.6, 3], [2.2, 5], [-3, 8], [0.4, 10], [3.4, 13], [-1, 17], [1.8, 22], [-2.6, 28], [2.8, 36], [-0.6, 46], [0.4, 60]];
  const weapons: (WeaponId | null)[] = ['bread', null, 'paper', 'umbrella', null, 'fish', null, 'noodle', null, null, null];
  const rivals = RIDERS.slice(1).map((id, i) => rider(id, at[i]![0], z + at[i]![1], { weapon: weapons[i]!, wheel: id.startsWith('kid') ? 0.7 : 0, pedal: (i * 0.23) % 1 }));
  const car = (id: Car['id'], x: number, dz: number, n = 0): Car => ({ id, n, x, z: z + dz, v: 5, brakes: dz < 30, door: 0, doorSide: -1, bumped: 99 });
  const thing = (id: Thing['id'], x: number, dz: number, weapon: WeaponId | null = null): Thing => ({ id, weapon, x, z: z + dz, gone: false, t: 0, seed: 1 });
  return {
    course, sammy, rivals, cars: [car('taxi', 3.4, 19), car('van', -3.6, 34), car('sedan', 1.2, 52, 1), car('bus', 3.6, 78)],
    things: [thing('cone', -3.6, 14), thing('pick', 1.2, 26, 'bread'), thing('ramp', -1.3, 40), thing('puddle', 2.6, 16)],
    shots: [], phase: 'ride', t: 30, place: 7, reaches: (r) => Math.abs(r.z - z) < 2, ...more,
  };
};

export const lab = (g: Game): { view: StreetView; see: (s: Scene, time?: number, dt?: number) => void; atlas: Atlas; took: number[]; strip: (name: string, frames: number, cols: number, step: (i: number) => void, box?: number[], zoom?: number) => Promise<void>; roll: (s: Scene, dt: number) => void; ride: (seed?: number) => { ride: RideOut; until: (z: number) => void; step: (dt?: number) => void } } => {
  g.loop.manual = true;
  const took: number[] = [];
  const atlas = new Atlas(4096, 4096);
  for (const part of RIDEOUT_PARTS) {
    const t = performance.now();
    part(atlas);
    took.push(Math.round(performance.now() - t));
  }
  const t = performance.now();
  atlas.pack();
  took.push(Math.round(performance.now() - t));
  const view = new StreetView(atlas);
  g.renderer.useSheet(atlas);
  const back = new SammyBack(g.sammy.bmp);
  const see = (s: Scene, time = 3, dt = 0): void => {
    back.draw(g.sammy.look, s.sammy, time);
    view.hand = back.hand;
    view.draw(g.renderer, s, g.particles, time, dt, dt, false);
    g.renderer.sammy.x = view.sammyAt.x - back.cx;
    g.renderer.sammy.y = view.sammyAt.y - back.cy;
    g.renderer.sammy.on = 1;
    g.renderer.sammyTexture.needsUpdate = true;
    Object.assign(g.renderer.look, { fade: 0, flash: 0, saturate: 1, iris: -1 });
    g.renderer.open('ui');
    g.renderer.render(view.air, time);
  };
  /** Several frames side by side in one picture, each cut to `box` (share of the frame: left, top, width, height) and blown up. */
  const strip = async (name: string, frames: number, cols: number, step: (i: number) => void, box = [0, 0, 1, 1], zoom = 1): Promise<void> => {
    const from = g.renderer.gl.domElement;
    const [x, y, w, h] = [box[0]! * from.width, box[1]! * from.height, box[2]! * from.width, box[3]! * from.height];
    const c = document.createElement('canvas');
    const [cw, ch] = [Math.round(w * zoom), Math.round(h * zoom)];
    c.width = cols * (cw + 4);
    c.height = Math.ceil(frames / cols) * (ch + 4);
    const q = c.getContext('2d')!;
    q.imageSmoothingEnabled = zoom < 1;
    q.imageSmoothingQuality = 'high';
    for (let i = 0; i < frames; i++) {
      step(i);
      q.drawImage(from, x, y, w, h, (i % cols) * (cw + 4), Math.floor(i / cols) * (ch + 4), cw, ch);
    }
    await (window as unknown as { __write: (n: string, u: string) => Promise<void> }).__write(name, c.toDataURL('image/png'));
  };
  /** A real ride by the pilot. `until(z)` rides on without looking, `step(frames)` one picture at a time. */
  const ride = (seed = 1): { ride: RideOut; until: (z: number) => void; step: (dt?: number) => void } => {
    const o = new RideOut(seed, 0.6);
    const pilot = new RidePilot(undefined, seed);
    let time = 0;
    view.reset(o);
    o.listener = (h) => view.react(h, o);
    const go = (): void => o.step(pilot.decide(o, 1 / 120), 1 / 120);
    const step = (dt = 1 / 60): void => {
      for (let i = 0; i < Math.round(dt * 120); i++) go();
      time += dt;
      see(o, time, dt);
    };
    const until = (z: number): void => {
      while (o.sammy.z < z - 20 && o.phase !== 'over') go();
      while (o.sammy.z < z && o.phase !== 'over') step();
    };
    return { ride: o, until, step };
  };
  /** Everybody rolls on for a moment. */
  const roll = (s: Scene, dt: number): void => {
    for (const m of [s.sammy, ...s.rivals, ...s.cars]) m.z += m.v * dt;
    for (const m of [s.sammy, ...s.rivals]) m.pedal = (m.pedal + dt * 1.4) % 1;
  };
  return { view, see, atlas, took, strip, roll, ride };
};

import type { Atlas } from '../../art/Atlas.ts';
import { MOODS, moodOf, type Mood } from '../../art/rideout/street/Hours.ts';
import { CITY } from '../../art/rideout/street/index.ts';
import { CameraRig } from '../../rendering/Camera.ts';
import { Atmosphere, type Skies } from '../../rendering/Lighting.ts';
import type { Particles } from '../../rendering/Particles.ts';
import { SHUTTER } from '../../rendering/MotionBlur.ts';
import { MARGIN, type Renderer } from '../../rendering/Renderer.ts';
import { clamp, clamp01, damp, lerp, smoothstep } from '../../utils/Math.ts';
import { BACK, CAR_SIZE, FINISH, LIGHT, PAVEMENT, PX, SECTIONS, WALL_PX, type Hand, type Happening, type Rider, type Scene } from '../Contract.ts';
import { Flecks } from './Flecks.ts';
import { CROSS, RIVER, type Stand } from './Layout.ts';
import { SIGHT, type Lens } from './Lens.ts';
import { GONE, Movers, type Hanging, type Kind, type Mover } from './Movers.ts';
import { rank, rankOf } from './Order.ts';
import { sized, type Sized } from './Sizes.ts';
import { Sparks } from './Sparks.ts';
import { HIPS, Stage } from './Stage.ts';
import { Walls } from './Walls.ts';

/** Metres from the camera to Sammy's back wheel while he boosts: the lens gets wider and the road rushes. */
const CLOSE = 4.5;
/** How much of Sammy's way across the street the camera goes along with. */
const FOLLOW = 0.8;
/** How far everything moves up when the board with the result covers the lower part of a tall picture, as a share of that part, and at most: the sun stays in it. */
const UPWARDS = 0.66;
const HIGHEST = 0.28;
const CLEAR: Skies = { overcast: 0, rain: 0, snow: 0, settled: 0, fog: 0, wet: 0, wind: 0 };
/** How hard the houses' shade falls on the street, and that of the trees, section by section. */
const SHADE = [0.9, 0.35, 0, 0] as const;
const LEAFY = [0, 0.8, 0, 0] as const;
/** Metres up to which the sides of the street go by fast enough to smear. Nothing on the road is ever hidden by a tree or a house that is as near as that. */
const RUSH = 30;
/** Metres from the middle of the street at which most of what goes by stands. */
const ASIDE = 7.5;
/** Metres per second at which it begins to smear, and from which it does so fully. */
const FROM = 7;
const FULL = 15;
/** Pixels from the middle of the tower to the moon beside it. */
const MOON = 38;
/** Metres from which on something beside the street is a tree, or as high as one. */
const TALL = 9;
const LAYERS = ['clouds', 'skyline', 'far', 'mid', 'street', 'front', 'near'] as const;

/**
 * Draws the ride-out as it is seen from behind Sammy. Reads the scene and never changes it.
 *
 * One frame: `view.hand = back.hand; view.draw(renderer, scene, …)` (it calls `renderer.begin` itself), then Sammy's own canvas to
 * `renderer.sammy.x = view.sammyAt.x - back.cx` and `.y = view.sammyAt.y - back.cy`, then the interface, then
 * `renderer.render(view.air, time)`. `tools/rideout/lab.ts` does just that.
 */
export class StreetView {
  /** Where Sammy's back wheel stands in the picture, and where the street vanishes, in art pixels from the top left. */
  readonly sammyAt = { x: 0, y: 0 };
  horizon = 0;
  /** Light and sky of this moment, for `Renderer.render`. */
  readonly air = new Atmosphere();
  /** How Sammy holds his weapon, from `SammyBack`. */
  hand: Hand | null = null;
  /** Pixels his back tyre is to the right of him. The dark spot on the road goes with it. */
  tyre = 0;
  /** 0 = the camera never shakes. */
  shakeScale = 1;
  /** The share of the picture that the board with the result leaves free, above it or to its left: sun, river and riders move there. */
  free = 1;
  /** Metres to either side of Sammy that can be seen beside that board. */
  half = 4;

  private readonly stage: Stage;
  private readonly rig = new CameraRig();
  private readonly walls = [new Walls(0), new Walls(1)] as const;
  private readonly movers: Movers;
  private readonly flecks = new Flecks();
  private readonly sparks: Sparks;
  /** What stands on the horizon in each section, and which way the street has to run for it to be straight ahead. */
  private readonly far: readonly (readonly { art: Sized; x: number; turn: number }[])[];
  private readonly signs: readonly [red: Sized | null, green: Sized | null];
  private readonly signal: Hanging = { z: LIGHT.z, up: LIGHT.up, px: LIGHT.px, art: null };
  private readonly finish: Hanging;
  /** Everybody on the road, from near to far. */
  /** `z`: where it stands in the order from far to near, `at`: where it is. */
  private readonly line: { z: number; at: number; what: Mover; kind: Kind }[];
  private many = 0;
  private stand = 0;
  private crossing = 0;
  private scene!: Scene;
  /** What kind of evening it is. */
  mood: Mood = 'gold';
  // The camera, eased.
  private back = BACK;
  private x = 0;
  private ground = 0;
  private lift = 0;
  private trauma = 0;
  /** Metres by which a blow has knocked the camera to the side, and how fast. */
  private knock = 0;
  private knockV = 0;
  /** Metres the camera sinks: in bends, and when he lands. */
  private dip = 0;
  /** The same share, a moment later: the picture takes its time. */
  private open = 1;
  private clock = 0;
  /** Metres of road that pass while the shutter is open, eased. */
  private shutter = 0;
  /** Sammy in the shade, 0..1. */
  private shaded = 0;

  constructor(atlas: Atlas) {
    this.stage = new Stage(atlas);
    this.movers = new Movers(atlas, this.stage);
    this.sparks = new Sparks(this.flecks, this.movers.fx);
    this.far = SECTIONS.map((id) => CITY[id].far.flatMap((f) => {
      const art = sized(atlas, f.name);
      return art ? [{ art, x: f.x, turn: 0 }] : [];
    }));
    this.signs = [sized(atlas, 'ro-light-red'), sized(atlas, 'ro-light-green')];
    this.finish = { z: 0, up: FINISH.up, px: FINISH.px, art: sized(atlas, 'ro-finish') };
    this.line = Array.from({ length: 128 }, () => ({ z: 0, at: 0, what: this.finish, kind: 'hanging' }));
    this.rig.anchorX = this.rig.anchorY = 0;
  }

  /** Where everything is in the picture: metres to art pixels, for words that belong to a place. */
  get lens(): Lens {
    return this.stage.lens;
  }

  /** How high above the road his name has to stand to leave his hat alone. */
  tall(who: Rider): number {
    return this.movers.tall(who);
  }

  /** A new ride. */
  reset(scene: Scene, evening = { n: 1, seed: 1 }): void {
    this.mood = moodOf(evening.n, evening.seed);
    const { lens, layout } = this.stage;
    lens.reset(scene.course);
    layout.build(scene.course, evening.seed);
    for (const w of this.walls) w.reset();
    this.stand = this.crossing = 0;
    this.back = BACK;
    this.x = scene.sammy.x * FOLLOW;
    this.ground = lens.rise(scene.sammy.z);
    this.lift = this.trauma = this.dip = this.shaded = this.shutter = this.knock = this.knockV = 0;
    this.free = this.open = 1;
    this.flecks.clear();
    this.sparks.clear();
    this.finish.z = scene.course.length;
    scene.course.sections.forEach((s, i) => {
      for (const f of this.far[i]!) f.turn = lens.heading(i === 3 ? s.to : (s.from + s.to) / 2);
    });
  }

  private shake(k: number): void {
    this.trauma = Math.min(1, this.trauma + k);
  }

  /** Something happened: sparks, dust, a shake. */
  react(h: Happening, scene: Scene): void {
    if (h.kind === 'bump') this.shake(h.who === 'sammy' ? 0.7 : 0);
    else if (h.kind === 'land') {
      this.shake(0.35);
      this.dip = 0.32 * this.shakeScale;
    }
    else if (h.kind === 'fall' && h.who === 'sammy') this.shake(0.6);
    else if (h.kind === 'hit' && (h.who === 'sammy' || h.by === 'sammy')) {
      this.shake(h.who === 'sammy' ? 0.5 : 0.3);
      // It goes the way the blow goes, and comes back at once.
      this.knockV = h.side * (h.who === 'sammy' ? 4.2 : 3) * this.shakeScale;
    }
    this.sparks.react(h, scene, this.stage.lens);
  }

  /**
   * Fills all layers of the renderer except the interface. `dt` is 0 while the game is paused, and next to nothing while a blow stops it;
   * `wall` is what the person watching has seen pass, and a shake goes on in it.
   */
  draw(r: Renderer, scene: Scene, particles: Particles, time: number, dt: number, wall: number, calm: boolean): void {
    const { stage } = this;
    this.scene = this.movers.scene = scene;
    r.begin(this.rig);
    stage.r = r;
    stage.b = r.batch;
    stage.w = r.viewW + MARGIN * 2;
    stage.h = r.viewH + MARGIN * 2;
    stage.time = time;
    stage.calm = calm;
    this.flecks.density = particles.density;
    this.aim(r, dt, wall);
    this.expose(r, dt);
    this.light(r, dt);
    this.rows(r);
    if (dt > 0) {
      this.flecks.update(dt, stage.lens.z + 1.4);
      this.sparks.stir(scene, stage, this.x, dt);
    }

    const { sammy } = scene;
    const near = sammy.z - 0.05;
    r.open('street');
    r.streetHere();
    this.backdrop();
    this.gather();
    for (const w of this.walls) w.slice(stage);
    if (this.air.lamps > 0.3) this.neon();
    const { shutter } = r.outing!;
    if (shutter > 0) {
      const edge = stage.lens.z + RUSH;
      this.paint(edge, Infinity);
      r.sharpen(1);
      this.paint(near, edge, 'sides');
      r.sharpen(0);
      this.paint(near, edge, 'road');
    } else this.paint(near, Infinity);
    this.movers.sammyShadow(sammy, this.tyre);
    const armed = sammy.weapon !== null && this.hand !== null && sammy.act !== 'fall' && sammy.act !== 'sit';
    if (armed && this.hand!.behind) this.arm();
    r.open('front');
    if (armed && !this.hand!.behind) this.arm();
    if (shutter > 0) {
      r.sharpen(1);
      this.paint(-Infinity, near, 'sides');
      r.sharpen(0);
      this.paint(-Infinity, near, 'road');
    } else this.paint(-Infinity, near);
    r.batch.pen();
  }

  /** What Sammy holds goes over or under his own canvas. */
  private arm(): void {
    const { sammy } = this.scene;
    this.stage.pen(sammy.x, sammy.z, 1, Math.max(0, sammy.y));
    this.movers.weapon(sammy, this.hand!, this.sammyAt.x + MARGIN, this.sammyAt.y + MARGIN, 1, 9999);
  }

  // ------------------------------------------------------------------ camera and light

  private aim(r: Renderer, dt: number, wall: number): void {
    const { lens } = this.stage;
    const { sammy } = this.scene;
    this.clock += wall;
    this.back = damp(this.back, sammy.boosting && !this.stage.calm ? CLOSE : BACK, sammy.boosting ? 5 : 2.2, dt);
    this.x = damp(this.x, sammy.x * FOLLOW, 14, dt);
    this.ground = damp(this.ground, lens.rise(sammy.z), 12, dt);
    // On a jump the camera goes up with him, a little late and not all the way.
    this.lift = damp(this.lift, Math.max(0, sammy.y) * 0.55, 6, dt);
    const bend = Math.min(1, Math.abs(this.scene.course.bend(sammy.z)) * 72) * clamp01(sammy.v / 17);
    this.dip = damp(this.dip, this.stage.calm ? 0 : 0.2 * bend, 5, dt);
    this.trauma = Math.max(0, this.trauma - wall * 1.9);
    const t = this.trauma * this.trauma * this.shakeScale;

    this.stage.wide = r.viewW > r.viewH;
    // The board hangs at the bottom of a tall picture and on the right of a wide one.
    this.open = damp(this.open, this.free, 4, dt);
    const up = this.stage.wide ? 0 : Math.min(HIGHEST, UPWARDS * (1 - this.open));
    const middle = Math.round(r.viewW * 0.5 * (this.stage.wide ? this.open : 1));
    this.half = middle / PX;
    this.horizon = Math.round(r.viewH * (0.42 - up));
    const wheels = Math.round(r.viewH * (0.88 - 0.1 * r.tall - up));
    lens.f = PX * this.back;
    lens.cx = MARGIN + middle;
    lens.horizon = MARGIN + this.horizon + Math.sin(this.clock * 53) * 5 * t;
    this.knockV += (-420 * this.knock - 30 * this.knockV) * Math.min(wall, 1 / 30);
    this.knock += this.knockV * Math.min(wall, 1 / 30);
    lens.x = this.x + this.knock + (Math.sin(this.clock * 61) + Math.sin(this.clock * 37.7 + 1)) * 0.06 * t;
    lens.y = this.ground + (wheels - this.horizon) / PX + this.lift - this.dip;
    lens.z = sammy.z - this.back;
    lens.gap = this.back;
    lens.aim();
    this.sammyAt.x = Math.round(lens.X(sammy.x, sammy.z)) - MARGIN;
    this.sammyAt.y = Math.round(lens.Y(sammy.y, sammy.z)) - MARGIN;
  }

  /** The shutter stays open as long as on the hills. The road and its sides turn into streaks; whoever rides, and Sammy, stay sharp. */
  private expose(r: Renderer, dt: number): void {
    const { lens } = this.stage;
    const { v } = this.scene.sammy;
    const want = r.blur.on ? v * SHUTTER * smoothstep(FROM, FULL, v) : 0;
    this.shutter = damp(this.shutter, want, 14, dt);
    const o = r.outing!;
    o.shutter = this.shutter < 0.02 ? 0 : this.shutter;
    const k = o.shutter / lens.f;
    o.rush.set(lens.cx, lens.horizon, k / Math.max(3, ASIDE + lens.x), k / Math.max(3, ASIDE - lens.x));
  }

  private light(r: Renderer, dt: number): void {
    const { air, stage } = this;
    const { lens } = stage;
    const { sammy, course } = this.scene;
    const v = stage.layout.at(sammy.z + 10);
    const i = Math.min(SECTIONS.length - 2, Math.floor(v));
    const hours = MOODS[this.mood];
    air.set(hours[SECTIONS[i]!], hours[SECTIONS[i + 1]!], v - i, CLEAR);
    air.horizon = lens.horizon;
    const end = course.length;
    const sunset = (stage.sunset = smoothstep(2, 3, v));
    // Towards the end the shade on their backs gets deeper. The light on their heads and shoulders stays.
    const dusk = (stage.dusk = sunset * smoothstep(end - 260, end - 20, sammy.z));
    stage.sunny = lerp(SHADE[i]!, SHADE[i + 1]!, v - i);
    // The tower wanders across the picture in every bend. The moon goes with it, always the same way to its right, or it would hide behind the apple.
    const tower = this.far[2]![0];
    if (tower && air.moon > 0) air.moonX = (lens.cx + MOON + (tower.turn - lens.heading(lens.z)) * lens.f) / stage.w;
    const o = r.outing!;
    o.light.set(stage.sunny, lerp(LEAFY[i]!, LEAFY[i + 1]!, v - i), end + RIVER, 0.9 * air.neon * smoothstep(1.2, 2, v) * (1 - sunset));
    if (sunset > 0.01) {
      // The sun stands exactly where the street ends, and sinks while one rides towards it.
      const sunk = clamp01((sammy.z - end + 600) / 640);
      const radius = clamp(r.viewW * 0.15, 36, 46);
      const x = lens.cx + (lens.heading(end) - lens.heading(lens.z)) * lens.f;
      const y = lens.horizon - radius * lerp(1.45, 0.42, sunk);
      stage.sunX = x;
      o.disc.set(Math.round(x) + 0.5, Math.round(y) + 0.5, radius, sunset);
      air.sunX = x / stage.w;
      air.sunY = y / lens.horizon;
      air.sunR = radius * sunset;
      o.glare.set(x, 0.85 * sunset, r.viewW * 0.2, lens.top);
      o.glareColor.set(1, 0.8, 0.47);
    } else {
      o.disc.set(0, 0, 1, 0);
      o.glare.set(0, 0, 1, 0);
    }
    o.rim.set(stage.sunX - MARGIN, stage.rim(sammy.x, sammy.z), lens.Y(Math.max(0, sammy.y) + HIPS, sammy.z) - MARGIN, sunset > 0.01 ? 1 : 0);
    o.dusk.set(0.2, 0.09, 0.22, sunset * (0.3 + 0.4 * dusk));
    // The sun is a drawing here. A halo as strong as elsewhere would drown it.
    o.halo = 1 - 0.72 * sunset;
    o.batchMat.uniforms.uBurn!.value = 0.42 * sunset;
    o.rays = stage.calm ? 0 : 0.4 * sunset;
    // Sammy rides through sun and shade like everybody else.
    this.shaded = damp(this.shaded, stage.inShade(sammy.x, sammy.z) ? stage.sunny : 0, 16, dt);
    air.hero.multiplyScalar(1 - 0.26 * this.shaded);
    for (const n of LAYERS) {
      const l = r.layers[n];
      l.mul.copy(air.light);
      l.add.copy(air.lift);
      l.fog.copy(air.haze);
      l.haze.set(0, 1, 0);
    }
    r.lights.power = air.lamps;
    r.lights.neon = air.neon;
    r.lights.windows = air.windows;
    // Seen from behind there is no ground that could stop a light.
    const { heightData } = r;
    for (let k = 0; k < stage.w * 4; k += 4) {
      heightData[k] = 9999;
      heightData[k + 1] = 0;
    }
  }

  /** What the shader has to know about each row of the road. */
  private rows(r: Renderer): void {
    const { stage } = this;
    const { lens, layout } = stage;
    const { table, road } = r.outing!;
    for (let s = 0; s < SECTIONS.length; s++) {
      const c = CITY[SECTIONS[s]!].road;
      paint(road[s * 7]!, c.a);
      paint(road[s * 7 + 1]!, c.b);
      paint(road[s * 7 + 2]!, c.line);
      paint(road[s * 7 + 3]!, c.gutter);
      paint(road[s * 7 + 4]!, c.kerb);
      paint(road[s * 7 + 5]!, c.walk);
      paint(road[s * 7 + 6]!, c.walkB);
    }
    let last = -1;
    for (let row = stage.h - 1; row >= 0; row--) {
      const o = row * 12;
      const z = lens.rowZ[row]!;
      if (z < -900 || row < lens.top) {
        table[o + 2] = 0;
        continue;
      }
      const next = row > lens.top ? lens.rowZ[row - 1]! : z + (z - last);
      last = z;
      const v = layout.at(z);
      this.crossing = layout.cross(z, this.crossing);
      table[o] = z;
      table[o + 1] = lens.X(0, z);
      table[o + 2] = lens.scale(z);
      table[o + 3] = Math.max(0.01, next - z);
      table[o + 4] = lens.half(z);
      table[o + 5] = Math.min(v, SECTIONS.length - 1.001);
      table[o + 6] = stage.haze(z - lens.z);
      table[o + 7] = CITY[SECTIONS[Math.round(v)]!].lanes;
      table[o + 8] = layout.crossings.length ? z - layout.crossings[this.crossing]! : 999;
      table[o + 9] = CROSS / 2;
      table[o + 10] = this.mood === 'rain' ? 1 : 0;
      table[o + 11] = stage.sunny > 0.01 ? stage.shadeEnd(z) : -999;
    }
  }

  /** After dark the signs lie on the road: long strokes of colour under each of them, and the walls opposite take some of it. */
  private neon(): void {
    const { stage } = this;
    const { lens, r, layout } = stage;
    const { lights } = r;
    const k = lights.power * lights.neon;
    for (let side = 0; side < 2; side++) {
      const houses = layout.houses[side]!;
      // Some are left for whoever brakes.
      const most = lights.count + 85;
      for (let i = this.walls[side]!.at; i < houses.length && lights.count < most; i++) {
        const h = houses[i]!;
        if (h.z0 - lens.z > 80) break;
        if (!h.art) continue;
        const out = (side ? 1 : -1) * (lens.half(h.z0) + PAVEMENT + h.back);
        for (const q of lights.glints(h.art.levels[0]!)) {
          if (q.window) continue;
          const u = (q.x + h.art.ax) / h.art.w;
          const z = h.z0 + (side ? 1 - u : u) * (h.z1 - h.z0);
          const d = z - lens.z;
          if (d < 4) continue;
          const s = lens.scale(z);
          const up = -q.y / WALL_PX;
          const x = lens.X(out, z);
          if (x < -40 || x > stage.w + 40) continue;
          // A mirror under the street would show it as far below the road as it hangs above it. A rough one draws it out.
          lights.oval(x, lens.Y(-up * 0.5, z), (0.28 * q.reach * s) / WALL_PX, (0.9 * q.reach * s) / WALL_PX + up * 0.5 * s, q.r, q.g, q.b, 0.4 * k * (1 - d / 84));
        }
      }
    }
  }

  /** What stands at the end of the street, on the horizon. */
  private backdrop(): void {
    const { stage } = this;
    const { lens, b } = stage;
    const v = stage.layout.at(this.scene.sammy.z);
    const here = lens.heading(lens.z);
    for (let s = 0; s < SECTIONS.length; s++) {
      const on = clamp01(1 - Math.abs(v - s) * 1.2);
      if (on <= 0) continue;
      for (const f of this.far[s]!) {
        const x = lens.cx + f.x + (f.turn - here) * lens.f;
        if (x < -f.art.w || x > stage.w + f.art.w) continue;
        b.pen().alpha(on).fog(this.air.fog[0]!).sprite(f.art.levels[0]!, x, lens.horizon + 1);
      }
    }
  }

  // ------------------------------------------------------------------ everything in between, from far to near

  private gather(): void {
    const { scene, lens } = this;
    const { cars } = scene;
    this.many = 0;
    for (const m of scene.rivals) this.add(m, 'rider', m.z, rank(lens, cars, m.x, m.z));
    for (const m of cars) this.add(m, 'car', m.z - CAR_SIZE[m.id][1] / 2, rankOf(lens, m));
    // Planks lie under whoever is on them, so their far end counts.
    for (const m of scene.things) this.add(m, 'thing', m.id === 'ramp' ? m.z + 3 : m.z, m.id === 'ramp' ? m.z + 3 : rank(lens, cars, m.x, m.z));
    for (const m of scene.shots) this.add(m, 'shot');
    this.signal.art = this.signs[scene.t >= 0 ? 1 : 0];
    this.add(this.signal, 'hanging');
    this.add(this.finish, 'hanging');
  }

  private add(what: Mover, kind: Kind, at = what.z, z = at): void {
    const { line } = this;
    if (at < this.lens.z + GONE || at > this.lens.z + SIGHT || this.many >= line.length) return;
    let i = this.many++;
    const slot = line[i]!;
    for (; i > 0 && line[i - 1]!.z > z; i--) line[i] = line[i - 1]!;
    slot.z = z;
    slot.at = at;
    slot.what = what;
    slot.kind = kind;
    line[i] = slot;
  }

  /** Paints houses, posts and whoever is on the road between two distances along the street, the furthest first: all of it, or only what stands beside the road, or only what is on it and whoever watches: a face is never smeared. */
  private paint(from: number, to: number, what: 'all' | 'sides' | 'road' = 'all'): void {
    const { line, flecks, stage } = this;
    const { lens } = stage;
    const { stands } = stage.layout;
    const [left, right] = this.walls;
    const edge = Math.min(to, lens.z + SIGHT);
    const sides = what !== 'road';
    let i = sides ? left.n - 1 : -1;
    let j = sides ? right.n - 1 : -1;
    while (i >= 0 && left.z[i]! > edge) i--;
    while (j >= 0 && right.z[j]! > edge) j--;
    while (this.stand < stands.length && stands[this.stand]!.z < edge) this.stand++;
    while (this.stand > 0 && stands[this.stand - 1]!.z >= edge) this.stand--;
    let s = this.stand - 1;
    let m = what === 'sides' ? -1 : this.many - 1;
    while (m >= 0 && line[m]!.z > edge) m--;
    let f = what === 'sides' ? -1 : flecks.count - 1;
    while (f >= 0 && flecks.z[flecks.order[f]!]! > edge) f--;
    const { v } = this.scene.sammy;
    const low = Math.max(from, lens.z + 1.3);
    for (;;) {
      if (what !== 'all') while (s >= 0 && stands[s]!.person === sides) s--;
      const zi = i >= 0 ? left.z[i]! : -1e9;
      const zj = j >= 0 ? right.z[j]! : -1e9;
      const zs = s >= 0 ? stands[s]!.z : -1e9;
      const zm = m >= 0 ? line[m]!.z : -1e9;
      const zf = f >= 0 ? flecks.z[flecks.order[f]!]! : -1e9;
      const z = Math.max(zi, zj, zs, zm, zf);
      if (z < low) return;
      if (z === zi) left.draw(stage, i--);
      else if (z === zj) right.draw(stage, j--);
      else if (z === zs) this.post(stands[s--]!);
      else if (z === zm) {
        const it = line[m--]!;
        this.movers.draw(it.what, it.kind, it.at);
      } else flecks.draw(stage, flecks.order[f--]!, v);
    }
  }

  private post(p: Stand): void {
    const { stage } = this;
    const { lens, b } = stage;
    const d = p.z - lens.z;
    const art = p.art[p.moves ? Math.floor(stage.time * 8 + p.phase * p.art.length) % p.art.length : 0];
    // What comes too close to the lens dissolves before it fills the picture.
    let seen = Math.min(stage.solid(d), smoothstep(1.4, 3.4, d));
    if (!art) return;
    // On a wide screen the display sits in the corners, and a sign beside the street goes past it like the house it hangs on.
    if (p.looms && (p.over || !stage.wide)) seen *= stage.passing(lens.Y(p.up, p.z) - (art.ay * lens.scale(p.z)) / p.px);
    // A crown right overhead would be a slab of a few colours behind the display.
    else if (!stage.wide && art.h > TALL * p.px) seen *= smoothstep(4.8, 6.2, d);
    if (seen <= 0) return;
    stage.pen(p.x, p.z, seen);
    b.backlit().fog(stage.haze(d)).seed(1 + Math.floor(p.phase * 250));
    stage.put(art, lens.X(p.x, p.z), lens.Y(p.up, p.z), lens.scale(p.z) / p.px, p.flip, p.over ? 9999 : lens.hem(p.z));
  }
}

const paint = (to: { set(r: number, g: number, b: number): unknown }, c: number): void => void to.set((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);

import type { Atlas } from '../../art/Atlas.ts';
import { MOODS, moodOf, type Mood } from '../../art/rideout/street/Hours.ts';
import { CITY } from '../../art/rideout/street/index.ts';
import { CameraRig } from '../../rendering/Camera.ts';
import { Atmosphere, type Skies } from '../../rendering/Lighting.ts';
import type { Particles } from '../../rendering/Particles.ts';
import { SHUTTER } from '../../rendering/MotionBlur.ts';
import { MARGIN, type Renderer } from '../../rendering/Renderer.ts';
import { clamp, clamp01, damp, lerp, smoothstep } from '../../utils/Math.ts';
import { BACK, cameraOf, CAR_SIZE, FINISH, LIGHT, PX, SECTIONS, type Car, type Hand, type Happening, type Rider, type Scene } from '../Contract.ts';
import { Flecks } from './Flecks.ts';
import { CROSS, RIVER, type Stand } from './Layout.ts';
import { SIGHT, type Lens } from './Lens.ts';
import { GONE, Movers, lies, spared, type Hanging, type Kind, type Mover } from './Movers.ts';
import { flank, rank, rankOf } from './Order.ts';
import { sized, type Sized } from './Sizes.ts';
import { Sparks } from './Sparks.ts';
import { HIPS, Stage } from './Stage.ts';
import { Walls } from './Walls.ts';

/** Metres from the camera to Sammy's back wheel while he boosts: the lens gets wider and the road rushes. */
const CLOSE = 4.5;
/** How much of Sammy's way across the street the camera goes along with. */
const FOLLOW = 0.8;
/** Seconds a new weapon sparkles, and between one spark and the next. */
const GETS = 0.3;
const SPARKLES = 0.045;
/** From the moment Sammy strikes out: seconds the camera takes care that whoever he strikes stays in the picture, metres he needs there, because he always leans away from Sammy, and how far it goes at most. */
const LOOKS = 0.85;
const REELS = 1;
const GOES = 0.6;
/** With whoever Sammy has just struck it goes further: a bare hand sends people half across the street, and that is what one wants to see. */
const FOLLOWS = 1.2;
/** Metres a second it goes to the side at most: from one blow to the next, on the other side, it must not jump. */
const SWINGS = 9;
/** Metres somebody needs who only rides there, and how far it goes for that. */
const SITS = 0.7;
const LEANS = 0.45;
/** Metres in front of Sammy or behind him, and to his side, up to which somebody may be the one. */
const MEANT = { ahead: 2.6, behind: 1.9, aside: 2.8 } as const;
/** Where the horizon and Sammy's wheels are when he has won, as shares of the height of a wide picture: higher than on the way, as everybody rides in behind him. */
const WON = { horizon: 0.355, wheels: 0.74 } as const;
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
/** Rows from the far shore of the river, as `Far.ts` has painted it, down to the horizon: from there to the quay it is one water. */
const SHORE = 13;
const LAYERS = ['clouds', 'skyline', 'far', 'mid', 'street', 'front', 'near'] as const;

/**
 * Draws the ride-out as it is seen from behind Sammy. Reads the scene and never changes it.
 *
 * One frame: `view.hand = back.hand; view.draw(renderer, scene, …)` (it calls `renderer.begin` itself), then Sammy's own canvas to
 * `renderer.sammy.x = view.sammyAt.x - back.cx * view.size`, `.y = view.sammyAt.y - back.cy * view.size` and `.size = view.size`, then the interface, then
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
  /** Those beside the road who have had their turn already in this picture, before a car that hides them. */
  private readonly early = new Set<Stand>();
  private crossing = 0;
  private scene!: Scene;
  /** What kind of evening it is. */
  mood: Mood = 'gold';
  // The camera, eased.
  private back = BACK;
  /** How large Sammy is in the picture: 1 as he is drawn. */
  size = 1;
  /** How much of the way back the camera has gone, to show who has won. */
  private away = 0;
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
  /** Seconds for which something new still sparkles in his hand. */
  private gets = 0;
  /** To which side Sammy strikes, whom he has struck last, seconds for which everybody looks at him, and metres the camera goes to his side so that all of him is in the picture. */
  private side: -1 | 1 = 1;
  private struck: Rider | null = null;
  private looks = 0;
  private aside = 0;

  constructor(atlas: Atlas) {
    this.stage = new Stage(atlas);
    this.movers = new Movers(atlas, this.stage);
    this.sparks = new Sparks(this.flecks, this.movers);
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

  /** Where his name has to stand in the picture to leave his hat alone. */
  over(who: Rider): { x: number; y: number } {
    return { x: this.lens.X(this.movers.place(who), who.z), y: this.lens.Y(who.y + this.movers.tall(who) + 0.06, who.z) };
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
    this.size = 1;
    this.away = 0;
    this.x = scene.sammy.x * FOLLOW;
    this.ground = lens.rise(scene.sammy.z);
    this.lift = this.trauma = this.dip = this.shaded = this.shutter = this.knock = this.knockV = 0;
    this.free = this.open = 1;
    this.gets = this.looks = this.aside = 0;
    this.struck = null;
    this.movers.reset();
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

  private look(side: -1 | 1, struck: Rider | null = null): void {
    this.side = side;
    this.struck = struck;
    this.looks = LOOKS;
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
      if (h.by === 'sammy') this.look(h.side, scene.rivals.find((b) => b.id === h.who));
    }
    else if (h.kind === 'swing' && h.who === 'sammy') this.look(scene.sammy.side);
    else if (h.kind === 'pick' || h.kind === 'steal') this.gets = GETS;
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
    stage.dt = dt;
    stage.calm = calm;
    this.flecks.density = particles.density;
    this.aim(r, dt, wall);
    this.movers.step(dt);
    this.expose(r, dt);
    this.light(r, dt);
    this.rows(r);
    if (dt > 0) {
      this.flecks.update(dt, stage.lens.z + 1.4);
      this.sparks.stir(scene, stage, this.x, dt);
    }

    const { sammy } = scene;
    const near = sammy.z - 0.05;
    const armed = sammy.weapon !== null && this.hand !== null && sammy.act !== 'fall' && sammy.act !== 'sit';
    if (armed && this.gets > 0) {
      // Along with it, wherever the hand goes: one after the other.
      const { x, y } = this.hand!;
      const left = this.gets - dt;
      if (Math.floor(this.gets / SPARKLES) !== Math.floor(left / SPARKLES)) this.sparks.shine(1, sammy.x + x / PX + Math.sign(x) * 0.3, sammy.y + y / PX + 0.2, sammy);
      this.gets = left;
    }
    r.open('street');
    r.streetHere();
    this.early.clear();
    this.gather();
    // All of them lie on the road, under everybody and everything.
    r.shades(true);
    for (let i = this.many - 1; i >= 0; i--) {
      const { what, kind, at } = this.line[i]!;
      this.movers.shade(what, kind, at);
    }
    this.movers.sammyShadow(sammy, this.tyre);
    r.shades(false);
    this.backdrop();
    for (const w of this.walls) w.slice(stage);
    const { shutter } = r.outing!;
    if (shutter > 0) {
      const edge = stage.lens.z + RUSH;
      this.paint(edge, Infinity);
      r.sharpen(1);
      this.paint(near, edge, 'sides');
      r.sharpen(0);
      this.paint(near, edge, 'road');
    } else this.paint(near, Infinity);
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
    this.stage.pen(sammy.x, sammy.z, spared(sammy), Math.max(0, sammy.y));
    this.movers.weapon(sammy, this.hand!, this.sammyAt.x + MARGIN, this.sammyAt.y + MARGIN, this.size, 9999);
  }

  // ------------------------------------------------------------------ camera and light

  private aim(r: Renderer, dt: number, wall: number): void {
    const { lens } = this.stage;
    const { sammy } = this.scene;
    this.clock += wall;
    const from = cameraOf(this.scene);
    this.back = damp(this.back, sammy.boosting && !this.stage.calm ? CLOSE : from.back, sammy.boosting ? 5 : 2.2, dt);
    this.away = from.size < 1 ? damp(this.away, 1, 2.2, dt) : 0;
    this.size = lerp(1, from.size, this.away);
    const px = PX * this.size;
    this.x = damp(this.x, sammy.x * FOLLOW, 14, dt);
    this.looks -= dt;
    // The blow holds the picture, but not the camera.
    const passed = Math.max(dt, wall);
    const aside = damp(this.aside, this.stage.calm ? 0 : this.missed(), this.looks > 0 ? 16 : 3, passed);
    this.aside += clamp(aside - this.aside, -SWINGS * passed, SWINGS * passed);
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
    this.half = middle / px;
    this.horizon = Math.round(r.viewH * (lerp(0.42, WON.horizon, this.away) - up));
    const wheels = Math.round(r.viewH * (lerp(0.88 - 0.1 * r.tall, WON.wheels - 0.07 * r.tall, this.away) - up));
    lens.f = px * this.back;
    lens.cx = MARGIN + middle;
    lens.horizon = MARGIN + this.horizon + Math.sin(this.clock * 53) * 5 * t;
    this.knockV += (-420 * this.knock - 30 * this.knockV) * Math.min(wall, 1 / 30);
    this.knock += this.knockV * Math.min(wall, 1 / 30);
    lens.x = this.x + this.aside + this.knock + (Math.sin(this.clock * 61) + Math.sin(this.clock * 37.7 + 1)) * 0.06 * t;
    lens.y = this.ground + (wheels - this.horizon) / px + this.lift - this.dip;
    lens.z = sammy.z - this.back;
    lens.gap = this.back;
    lens.tame = this.away;
    lens.aim();
    this.sammyAt.x = Math.round(lens.X(sammy.x, sammy.z)) - MARGIN;
    this.sammyAt.y = Math.round(lens.Y(sammy.y, sammy.z)) - MARGIN;
  }

  /** How much of somebody who needs so much room to the side is cut off by the edge, in metres, and to which side. */
  private missing(who: Rider, room: number, most = GOES): number {
    const dz = who.z - this.scene.sammy.z;
    const dx = this.movers.place(who) - this.x;
    if (dz < -MEANT.behind) return 0;
    return Math.sign(dx) * clamp(Math.abs(dx) + room - (this.half * (this.back + dz)) / this.back, 0, most);
  }

  /** The camera goes to whoever Sammy is striking, and one blow may well take two. Before that it leans a little towards those within his reach who ride half out of the picture. */
  private missed(): number {
    const { sammy, rivals } = this.scene;
    const strikes = this.looks > 0;
    let [least, most] = [0, 0];
    for (const b of rivals) {
      const dz = b.z - sammy.z;
      const dx = b.x - sammy.x;
      const near = !lies(b) && dz > -MEANT.behind && dz < MEANT.ahead && Math.abs(dx) < MEANT.aside && !(strikes && dx * this.side < 0);
      if (!near && !(strikes && b === this.struck)) continue;
      const cut = this.missing(b, strikes ? REELS : SITS, strikes && b === this.struck ? FOLLOWS : GOES);
      least = Math.min(least, cut);
      most = Math.max(most, cut);
    }
    return strikes ? least + most : clamp(least + most, -LEANS, LEANS);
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
    // After the rain all of it lies in the road, and after dark, among the signs, some of it on any evening.
    const night = air.neon * smoothstep(1.2, 2, v) * (1 - sunset);
    stage.wet = this.mood === 'rain';
    o.wet.set(Math.max(stage.wet ? 1 : 0, 0.55 * night), lens.horizon, lens.Y(0, sammy.z), 0);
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
    const { table, road, light, river } = r.outing!;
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
    const shore = Math.round(lens.horizon) - SHORE;
    let quay = shore;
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
      if (z <= light.z) quay = row;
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
    const end = SECTIONS.length - 1;
    river.set(Math.round(this.column(this.far[end]![0]!)), shore, quay, this.shows(end));
  }

  /** How much one sees of what stands at the end of a section. */
  private shows(s: number): number {
    return clamp01(1 - Math.abs(this.stage.layout.at(this.scene.sammy.z) - s) * 1.2);
  }

  /** The column of the picture in which it stands. */
  private column(f: { x: number; turn: number }): number {
    const { lens } = this.stage;
    return lens.cx + f.x + (f.turn - lens.heading(lens.z)) * lens.f;
  }

  /** What stands at the end of the street, on the horizon. */
  private backdrop(): void {
    const { stage } = this;
    const { lens, b } = stage;
    for (let s = 0; s < SECTIONS.length; s++) {
      const on = this.shows(s);
      if (on <= 0) continue;
      for (const f of this.far[s]!) {
        const x = this.column(f);
        if (x < -f.art.w || x > stage.w + f.art.w) continue;
        b.pen().alpha(on).fog(this.air.fog[0]!).stands(lens.horizon).sprite(f.art.levels[0]!, Math.round(x), Math.round(lens.horizon) + 1);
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
      // The next one whose turn it is in this pass. Those left out on the way may still have to come before a car.
      let t = s;
      if (what !== 'all') while (t >= 0 && stands[t]!.person === sides) t--;
      const zi = sides ? left.far : -1e9;
      const zj = sides ? right.far : -1e9;
      const zs = t >= 0 ? stands[t]!.z : -1e9;
      const zm = m >= 0 ? line[m]!.z : -1e9;
      const zf = f >= 0 ? flecks.z[flecks.order[f]!]! : -1e9;
      const z = Math.max(zi, zj, zs, zm, zf);
      if (z < low) return;
      if (z === zi) left.next(stage);
      else if (z === zj) right.next(stage);
      else if (z === zs) {
        const p = stands[t]!;
        s = t - 1;
        if (!this.early.has(p)) this.post(p);
      }
      else if (z === zm) {
        const it = line[m--]!;
        const side = it.kind === 'car' ? flank(lens, it.what as Car) : 0;
        if (side) this.behind(it.what as Car, side, s, low, what);
        this.movers.draw(it.what, it.kind, it.at);
      } else flecks.draw(stage, flecks.order[f--]!, v);
    }
  }

  /**
   * A car has its turn where its bonnet is, but it hides whoever stands on its other side up to its rear bumper. They come before it, or a railing would run across its back; and
   * before them the houses they stand in front of. `side`: the flank one sees, `s`: the next stand, `low`: where this stretch ends.
   */
  private behind(c: Car, side: -1 | 1, s: number, low: number, what: 'all' | 'sides' | 'road'): void {
    const { stands } = this.stage.layout;
    const wall = this.walls[side < 0 ? 1 : 0];
    const rear = c.z - CAR_SIZE[c.id][1] / 2;
    for (; s >= 0 && stands[s]!.z > rear; s--) {
      const p = stands[s]!;
      // The posts of this stretch have been there before everybody on the road.
      if (p.over || (what === 'road' && !p.person && p.z > low) || this.early.has(p) || (p.x - c.x) * side > 0) continue;
      while (wall.far > p.z) wall.next(this.stage);
      this.early.add(p);
      this.post(p);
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

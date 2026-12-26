import type { ArtBook } from '../src/art/index.ts';
import type { RideSetup } from '../src/game/GameModes.ts';
import { Session } from '../src/game/Session.ts';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { createPose } from '../src/physics/BicyclePhysics.ts';
import { Autopilot } from '../src/player/Autopilot.ts';
import { CameraRig, type CameraSubject, heed } from '../src/rendering/Camera.ts';
import { LAYER_NAMES, Layer, MARGIN, Renderer, type LayerName } from '../src/rendering/Renderer.ts';
import { LightMap } from '../src/rendering/LightMap.ts';
import { Particles } from '../src/rendering/Particles.ts';
import { QuadBatch } from '../src/rendering/QuadBatch.ts';
import { Weather } from '../src/world/Weather.ts';
import { World } from '../src/world/World.ts';
import * as THREE from 'three';

const PICTURE = 1 / 60;

/**
 * The whole city on a stage without a graphics card: a ride, the camera and everything that `World` draws, up to the buffer of quads
 * that would go to the shaders. For tests and tools that look at what is in the picture rather than at the picture.
 */
export class Theatre {
  readonly art: ArtBook;
  readonly r: Renderer;
  readonly world: World;
  readonly weather: Weather;
  readonly particles: Particles;
  readonly camera = new CameraRig();
  readonly session = new Session();
  time = 0;
  private pilot = new Autopilot();
  private readonly pose = createPose();
  private readonly subject: CameraSubject = { x: 0, y: 0, vy: 0, speed: 0, ground: 0, ahead: 0, low: 0, average: 0, boosting: false, reach: 0, diving: false, wide: 0, hole: 0, edge: 0, rush: 0 };
  private readonly eye = new Autopilot();

  constructor(art: ArtBook, wide = 480) {
    this.art = art;
    const batch = new QuadBatch();
    batch.white = art.white;
    for (const [face, set] of art.faces) batch.registerFace(face, set);
    const lights = new LightMap(new THREE.Texture());
    lights.setAtlas(art.atlas);
    const v = (): THREE.Vector3 => new THREE.Vector3();
    this.r = Object.assign(Object.create(Renderer.prototype) as Renderer, {
      batch, lights, layers: Object.fromEntries(LAYER_NAMES.map((n) => [n, new Layer(n)])), heightData: new Float32Array(4096 * 4), seam: new Int32Array(12), baseW: wide, baseH: 270, tall: 0, allocW: 2048, allocH: 1024,
      mode: 0, quality: 1, current: null, look: { fade: 0, flash: 0, saturate: 1, iris: -1, irisX: 0, irisY: 0 }, deck: { a: v(), b: v() },
    });
    this.world = new World(art.atlas);
    this.weather = new Weather(art.atlas);
    this.world.weather = this.weather;
    this.weather.nature = this.world.nature;
    this.weather.clear = (x0, x1, track) => this.world.props.free(x0, x1, track);
    this.particles = new Particles(art.atlas);
    this.session.listener = { onRemount: () => this.camera.carryOver(this.session.bike.cx) };
  }

  begin(setup: Partial<RideSetup>): void {
    const full: RideSetup = { mode: 'endless', seed: 3, stage: 0, stay: true, intro: false, auto: false, best: 0, ...setup };
    const { session, world, weather, particles, camera } = this;
    session.start(full);
    world.reset(full.seed);
    weather.reset(full.seed, null, full.stage);
    particles.clear();
    this.pilot = new Autopilot();
    this.watch();
    camera.anchorY = 0.72;
    camera.snap(this.subject);
  }

  /** Everything `World` puts together for one picture, a sixtieth of a second after the last one. */
  picture(): void {
    const { session, world, particles, camera } = this;
    for (let t = 0; t < PICTURE - 1e-9; t += PHYSICS_DT) {
      const { bike, track, input } = session;
      const d = this.pilot.decide(bike, track, PHYSICS_DT);
      input.dive = d.dive;
      session.helmets = 3;
      session.step(PHYSICS_DT);
    }
    this.time += PICTURE;
    this.watch();
    camera.update(this.subject, PICTURE);
    world.update(this.r, session, particles, PICTURE);
    particles.update(PICTURE, 1.5 + this.weather.skies.wind * 9, world.nature.wind);
    world.draw(this.r, session, camera, this.time, particles);
    // The game does this when it hands the picture to the graphics card.
    (this.r as unknown as { close(): void }).close();
  }

  private watch(): void {
    const { session: { bike, track }, subject: s } = this;
    const p = bike.pose(1, this.pose);
    s.x = p.cx;
    s.y = p.cy;
    s.vy = bike.vy;
    s.speed = bike.speed;
    s.ground = this.session.surfaceY(p.cx, p.cy);
    s.ahead = World.ahead(track, p.cx, bike.speed);
    s.low = Math.min(s.ground, World.lowest(track, p.cx, bike.speed));
    s.average = World.average(track, p.cx);
    s.boosting = bike.boosting;
    s.wide = this.session.wide;
    heed(s, track.warned(p.cx));
    s.diving = bike.diving;
    s.reach = 0;
    if (bike.mode === 'air') {
      const { hit, x } = this.eye.forecast(bike, track, bike.diving ? 0 : Infinity);
      if (hit) s.reach = x - bike.cx;
    }
  }
}

export interface Surprise {
  what: 'appears' | 'vanishes';
  name: string;
  layer: LayerName;
  /** Metres that Sammy has come, and where in the picture it is. */
  at: number;
  px: number;
  py: number;
  /** How wide the picture is. */
  wide: number;
  /** Pixels to the nearest thing of this name one picture earlier or later. */
  far: number;
  /** Pixels of it that were in sight. */
  size: number;
}

/** Flies, foams, bursts, is picked up, hit or hidden by design. */
const FREE = /^(spark|star|coffee|pizza|bell|postcard|feather|leaf|big-leaf|scrap|puff|dust|steam|smoke|glow-disc|halo|subway-train|pigeon|gull|parrot|cable-rope|white$|ob-(breaker|bore|swell)|fw-(slide|splash|horse|grip|car-end)|ha-bubble|gg-whale|tp-(car|fog))/;
/** Dances, swings, drives, or rises and sinks at the edge of its place. */
const LIVELY = /^(ct-lantern|parade|streetcar|cable-car|ride-|tree|fg-|hill-houses|tp-ridge|pk-(woods|far)|gg-(walk|wisp))/;

/** How many pixels a drawing may move from one picture to the next. Infinity: it comes and goes as it likes. */
export const freedom = (name: string): number => (FREE.test(name) ? Infinity : LIVELY.test(name) ? 9 : 4);

/** Room for the quads of a picture. */
const MOST = 14000;
/** Things of one name are looked up in stretches of so many pixels, of which there are at most so many. */
const STEP = 64;
const SPREAD = 2 ** 26;

/** What one picture held, sorted by name and piece. Positions are pixels of the layer, y up. */
class Picture {
  n = 0;
  readonly kind = new Int32Array(MOST);
  /** Drawing, layer and whereabouts. */
  readonly key = new Float64Array(MOST);
  readonly layer = new Uint8Array(MOST);
  readonly alpha = new Uint8Array(MOST);
  readonly x = new Float64Array(MOST);
  readonly y = new Float64Array(MOST);
  readonly x0 = new Float64Array(MOST);
  readonly x1 = new Float64Array(MOST);
  readonly y0 = new Float64Array(MOST);
  readonly y1 = new Float64Array(MOST);
  /** The next one with the same key. */
  readonly next = new Int32Array(MOST);
  readonly first = new Map<number, number>();
  /** The window through which each layer was seen: left, right, bottom, top. */
  readonly view = LAYER_NAMES.map(() => [0, 0, 0, 0]);
}

/**
 * Compares every picture with the one before. A drawing stands at a place in the world; whatever was not there a sixtieth of a second ago
 * although one could have seen it has popped up, and whatever is gone although it would still be in the picture has vanished.
 */
export class Watcher {
  readonly surprises: Surprise[] = [];
  private readonly names: string[];
  private readonly boxes: { u: number; v: number; w: number; h: number; ax: number; ay: number }[];
  /** Which drawing each pixel of the atlas belongs to. */
  private readonly owner: Int16Array;
  private readonly family: Int32Array;
  private readonly slack: Float32Array;
  private readonly wide: number;
  private before = new Picture();
  private now = new Picture();
  private started = false;

  constructor(art: ArtBook) {
    const { atlas } = art;
    this.wide = atlas.w;
    this.names = atlas.names();
    this.boxes = this.names.map((n) => atlas.get(n));
    this.owner = new Int16Array(atlas.w * atlas.h).fill(-1);
    this.boxes.forEach((s, i) => {
      for (let y = s.v; y < s.v + s.h; y++) this.owner.fill(i, y * atlas.w + s.u, y * atlas.w + s.u + s.w);
    });
    // The pictures of an animation count as one drawing.
    const known = new Map<string, number>();
    this.family = Int32Array.from(this.names, (n) => {
      const f = n.replace(/-(\d+|[rgy])$/, '').replace(/-(walk|idle|cheer|run|ride|fly|peck|sit|wash|white-fly|white-peck|white-walk)$/, '');
      if (!known.has(f)) known.set(f, known.size);
      return known.get(f)!;
    });
    this.slack = Float32Array.from(this.names, freedom);
  }

  /** A new ride: nothing is compared with the last one. */
  cut(): void {
    this.started = false;
  }

  look(t: Theatre): void {
    [this.before, this.now] = [this.now, this.before];
    this.read(t);
    if (this.started) {
      this.compare(this.before, this.now, 'vanishes', t);
      this.compare(this.now, this.before, 'appears', t);
    }
    this.started = true;
  }

  private read(t: Theatre): void {
    const rec = this.now;
    const { r } = t;
    const { batch } = r;
    const { pos, uv, col } = batch as unknown as { pos: Float32Array; uv: Float32Array; col: Uint8Array };
    rec.n = 0;
    rec.first.clear();
    for (const [li, name] of LAYER_NAMES.entries()) {
      const l = r.layers[name];
      const view = rec.view[li]!;
      view[0] = l.ix;
      view[1] = l.ix + r.viewW;
      view[2] = l.iy - r.viewH;
      view[3] = l.iy;
      if (name === 'ui') continue;
      for (let q = l.start; q < l.end; q++) {
        const p = q * 8;
        const [u0, v0, u1, v1] = [uv[p]!, uv[p + 1]!, uv[p + 4]!, uv[p + 5]!];
        const s = this.owner[Math.floor((v0 + v1) / 2) * this.wide + Math.floor((u0 + u1) / 2)]!;
        if (s < 0 || this.slack[s] === Infinity || (u0 === u1 && v0 === v1)) continue;
        const box = this.boxes[s]!;
        const i = rec.n++;
        const [ax, ay, bx, by, cx, cy, dx, dy] = [pos[p]!, pos[p + 1]!, pos[p + 2]!, pos[p + 3]!, pos[p + 4]!, pos[p + 5]!, pos[p + 6]!, pos[p + 7]!];
        // Where the anchor of the whole drawing is, however this piece of it is cut, mirrored or turned.
        const a = (box.u + box.ax - u0) / (u1 - u0);
        const b = (box.v + box.ay - v0) / (v1 - v0);
        const wx = l.ix - MARGIN;
        const wy = l.iy + MARGIN;
        rec.x[i] = ax + a * (bx - ax) + b * (dx - ax) + wx;
        rec.y[i] = wy - (ay + a * (by - ay) + b * (dy - ay));
        rec.x0[i] = Math.min(ax, bx, cx, dx) + wx;
        rec.x1[i] = Math.max(ax, bx, cx, dx) + wx;
        rec.y0[i] = wy - Math.max(ay, by, cy, dy);
        rec.y1[i] = wy - Math.min(ay, by, cy, dy);
        rec.kind[i] = s;
        rec.layer[i] = li;
        rec.alpha[i] = col[q * 16 + 3]!;
        const key = (this.family[s]! * 8 + li) * SPREAD + Math.floor(rec.x[i]! / STEP);
        rec.key[i] = key;
        rec.next[i] = rec.first.get(key) ?? -1;
        rec.first.set(key, i);
      }
    }
  }

  /** Reports what is in `a` and could be seen in the picture of `b`, but is not there. */
  private compare(a: Picture, b: Picture, what: Surprise['what'], t: Theatre): void {
    for (let i = 0; i < a.n; i++) {
      if (a.alpha[i]! < 70) continue;
      const slack = this.slack[a.kind[i]!]!;
      let far = Infinity;
      for (let d = -1; d <= 1 && far > slack; d++) {
        for (let j = b.first.get(a.key[i]! + d) ?? -1; j >= 0 && far > slack; j = b.next[j]!) far = Math.min(far, Math.max(Math.abs(a.x[i]! - b.x[j]!), Math.abs(a.y[i]! - b.y[j]!)));
      }
      if (far <= slack) continue;
      const li = a.layer[i]!;
      // Seen from both pictures. At their very edge things come and go.
      const [va, vb] = [a.view[li]!, b.view[li]!];
      const w = Math.min(a.x1[i]!, va[1]!, vb[1]!) - Math.max(a.x0[i]!, va[0]!, vb[0]!);
      const h = Math.min(a.y1[i]!, va[3]!, vb[3]!) - Math.max(a.y0[i]!, va[2]!, vb[2]!);
      if (w < 6 || h < 4) continue;
      this.surprises.push({
        what, name: this.names[a.kind[i]!]!, layer: LAYER_NAMES[li]!, at: t.session.bike.cx, px: Math.round(a.x[i]! - va[0]!), py: Math.round(va[3]! - a.y[i]!), wide: Math.round(va[1]! - va[0]!), far: Math.round(far), size: Math.round(w * h),
      });
    }
  }
}

import type { Atlas } from '../art/Atlas.ts';
import { ANIMS } from '../art/Figure.ts';
import { NATURE } from '../art/NatureArt.ts';
import { BASE_HEIGHT, PPM } from '../game/GameConfig.ts';
import type { Session } from '../game/Session.ts';
import type { CameraRig } from '../rendering/Camera.ts';
import { Atmosphere, CLEAR, HOURS, sunAt, type Skies } from '../rendering/Lighting.ts';
import type { RidePose } from '../physics/BicyclePhysics.ts';
import type { Particles } from '../rendering/Particles.ts';
import type { Renderer } from '../rendering/Renderer.ts';
import type { Spots } from '../systems/StreetSound.ts';
import { clamp, clamp01, lerp, smoothstep } from '../utils/Math.ts';
import { hash2 } from '../utils/Random.ts';
import { ebb, SUNK } from './Tide.ts';
import { Border } from './Border.ts';
import { Buildings } from './Buildings.ts';
import { Critters } from './Critters.ts';
import { CourseArt } from './CourseArt.ts';
import { Metro } from './Metro.ts';
import { Mist } from './Mist.ts';
import { Moments } from './Moments.ts';
import { Nature } from './Nature.ts';
import { DRESSING } from './Neighborhoods.ts';
import { drawShadow } from './Shadow.ts';
import { drawSlipstream } from './Slipstream.ts';
import type { Bridge, Place, Scenery } from './bay/Place.ts';
import { PLACES } from './bay/index.ts';
import { View } from './bay/View.ts';
import { Shore, cableEnds } from './Shore.ts';
import { CHINATOWN, PARK_STAGE, STAGES, WHARF } from './Stages.ts';
import { Park } from './Park.ts';
import { KERB, LAMPLIT, StreetProps, slantingBand } from './StreetProps.ts';
import type { Track } from './Track.ts';
import { Underground } from './Underground.ts';
import { Traffic } from './Traffic.ts';
import type { Weather } from './Weather.ts';

/** Metres either side of a boundary over which one neighbourhood's light turns into the next. */
const BLEND = 130;
const PARK: ReadonlySet<number> = new Set([PARK_STAGE]);
const where = (is: (p: Place) => unknown): number[] => PLACES.flatMap((p, i) => (is(p) ? [i] : []));
const RIVER = new Set(where((p) => p.water === 'river'));
const BRIDGES = new Set(where((p) => p.bridge));
/** Where the painted sky has a strip of water of its own under the far shore, and how many rows of it (`skyBay`). */
const STRAIT: ReadonlySet<number> = new Set([WHARF]);
const STRAIT_ROWS = 18;
const SEA = new Set(where((p) => p.water === 'sea'));
/** The night that a night ride turns every hour into. */
const NIGHT = CHINATOWN;
/** Metres from shore to shore where the bridge never ends. */
const ENDLESS_SPAN = 900;
/** Pixels that a claim on the street is made earlier than a sight is drawn. People, lamps and houses find their places that far outside the picture. */
const EARLY = 600;

/** Seconds that it takes to throw a helmet. */
const THREW = 0.25;

/** The whole visible city: layers, light, weather and everything that lives in it. */
export class World {
  readonly air = new Atmosphere();
  readonly buildings: Buildings;
  readonly course: CourseArt;
  readonly props: StreetProps;
  readonly traffic: Traffic;
  readonly critters: Critters;
  private mist: Mist;
  readonly metro: Metro;
  /** Wind, ropes and leaves. */
  readonly nature: Nature;
  private readonly park: Park;
  private readonly underground: Underground;
  private readonly moments: Moments;
  private readonly shore: Shore;
  private readonly view: View;
  private readonly border: Border;
  weather: Weather | null = null;
  /** Where Sammy is across the screen, 0..1. */
  private focusY = 0.72;
  /** How much of a river is in the picture, 0..1. */
  private river = 0;
  private readonly footings = new Map<number, number>();
  /** He is on his way back to the road after a fall: his light and his shadow are not where he is seen. */
  leaping = false;
  /** Sammy as he is drawn in this picture, and how many pixels above his ride. */
  rider: RidePose | null = null;
  lift = 0;
  /** 0..1, how far the Night Ride picture turns every hour into midnight neon. */
  neonNight = 0;
  /** Title screen: nothing buried behind the words. */
  quiet = false;
  /** Reduced effects leave out foreground passers-by and half of the sparkle. */
  detail = 1;
  private readonly atlas: Atlas;
  private seed = 1;
  private wind = 0;
  /** There has been a picture of this ride. Until then the layers still lie where the last ride ended. */
  private shown = false;

  constructor(atlas: Atlas) {
    this.atlas = atlas;
    this.buildings = new Buildings(atlas);
    this.course = new CourseArt(atlas);
    this.props = new StreetProps(atlas);
    this.traffic = new Traffic(atlas);
    this.critters = new Critters(atlas, this.props);
    this.mist = new Mist(atlas);
    this.metro = new Metro(atlas);
    this.nature = new Nature(atlas);
    this.props.nature = this.course.nature = this.nature;
    this.buildings.wind = this.nature.wind;
    this.course.metro = this.metro;
    this.park = new Park(atlas);
    this.underground = new Underground(atlas);
    this.moments = new Moments(atlas);
    this.shore = new Shore(atlas);
    this.view = new View(atlas);
    this.border = new Border(atlas);
    this.props.park = this.park;
    this.props.buildings = this.buildings;
    this.props.plots = this.buildings.plots = this.nature.ropes.plots = this.view.plots;
  }

  private get skies(): Skies {
    return this.weather?.skies ?? CLEAR;
  }

  reset(seed: number): void {
    this.seed = seed;
    this.wind = 0;
    this.shown = false;
    // What the wheels had stirred up by then belongs to the last ride.
    this.mist = new Mist(this.atlas);
    this.buildings.reset(seed);
    this.view.reset();
    this.shore.reset();
    this.props.reset(seed);
    this.traffic.reset(seed);
    this.footings.clear();
    this.critters.reset(seed);
    this.metro.reset();
    this.nature.reset(seed);
    this.park.reset(seed);
    this.underground.reset(seed);
  }

  /** Works out the light at a point of the course. It turns towards the next place once that one is laid: a border that is only planned may still move away. */
  light(track: Track, x: number): void {
    const legs = track.legs;
    const i = legs.indexOf(track.legAt(x));
    const leg = legs[i]!;
    const next = legs[i + 1];
    const prev = legs[i - 1];
    let a = HOURS[leg.stage]!;
    let b = a;
    let t = 0;
    if (next && x > leg.x1 - BLEND) {
      b = HOURS[next.stage]!;
      t = smoothstep(leg.x1 - BLEND, leg.x1 + BLEND, x);
    } else if (prev && x < leg.x0 + BLEND) {
      b = a;
      a = HOURS[prev.stage]!;
      t = smoothstep(leg.x0 - BLEND, leg.x0 + BLEND, x);
    }
    if (this.neonNight > 0.5) {
      a = Object.assign(this.nightA, HOURS[NIGHT], { ground: a.ground });
      b = Object.assign(this.nightB, HOURS[NIGHT], { ground: b.ground });
    }
    const sun = this.neonNight > 0.5 ? undefined : sunAt(prev && HOURS[prev.stage], HOURS[leg.stage]!, HOURS[next?.stage ?? (leg.stage + 1) % HOURS.length], x - leg.x0, leg.plan - x);
    this.air.set(a, b, t, this.skies, sun);
    // Clouds drift over the sun now and then.
    const day = 1 - this.air.night;
    const sunny = smoothstep(0.4, 0.6, day) * smoothstep(0.25, 0.4, this.air.clouds);
    if (sunny > 0) {
      const n = Math.sin(x * 0.013 + this.wind * 0.05) + Math.sin(x * 0.0071 - this.wind * 0.031 + 2);
      const shade = smoothstep(0.9, 1.5, n) * 0.13 * day * sunny;
      this.air.light.multiplyScalar(1 - shade);
      this.air.hero.multiplyScalar(1 - shade * 0.6);
    }
  }

  private readonly nightA = { ...HOURS[NIGHT]! };
  private readonly nightB = { ...HOURS[NIGHT]! };

  update(r: Renderer, s: Session, particles: Particles, dt: number): void {
    if (!this.shown) {
      // Boats and trains start from the edge of the picture, and that is still where the last ride ended. Then the big sights take
      // their places, before anything is built.
      r.viewW = r.baseW;
      for (const l of Object.values(r.layers)) l.ix = Math.round(s.bike.cx * PPM * l.parallax - r.viewW * 0.3);
      this.scenery(r, s, 'street', 'plots', 0, 0);
      this.border.claim(this.view);
    }
    this.wind += (0.8 + this.skies.wind * 3) * dt;
    this.nature.loose.density = this.weather?.density ?? 1;
    this.nature.update(s, this.skies, dt);
    this.weather?.update(s, particles, dt);
    this.critters.update(s, particles, dt);
    this.mist.update(s, particles, this.air, this.skies.fog, this.wind * 2, dt);
    this.props.update(dt, s);
    this.traffic.update(r, s.track, s.bike.cx, dt);
    this.metro.update(s.track, s.bike.cx, dt);
    this.park.update(s.track, s.bike.cx);
    this.course.platformsAnimate(s.track, dt);
  }

  /** Everything near `x` that can be heard. */
  sounds(x: number, track: Track, out: Spots): void {
    out.count = 0;
    this.props.sounds(x, out);
    this.traffic.sounds(x, out);
    this.weather?.sounds(track, x, out);
    const { heard } = this.view;
    for (let i = 0; i < heard.count; i++) out.add(heard.list[i]!.kind, heard.list[i]!.id, heard.list[i]!.x);
  }

  /** How much of something the neighborhoods around `x` have: 1 inside those in the set, sliding in and out at their ends. */
  private share(track: Track, x: number, set: ReadonlySet<number>): number {
    const legs = track.legs;
    const i = legs.indexOf(track.legAt(x));
    const leg = legs[i]!;
    const here = set.has(leg.stage) ? 1 : 0;
    const next = legs[i + 1];
    const prev = legs[i - 1];
    if (next && x > leg.x1 - BLEND) return lerp(here, set.has(next.stage) ? 1 : 0, smoothstep(leg.x1 - BLEND, leg.x1 + BLEND, x));
    if (prev && x < leg.x0 + BLEND) return lerp(set.has(prev.stage) ? 1 : 0, here, smoothstep(leg.x0 - BLEND, leg.x0 + BLEND, x));
    return here;
  }

  /** 1 from the moment such a neighborhood comes into the picture until it has left it again. */
  private inView(r: Renderer, track: Track, x: number, set: ReadonlySet<number>): number {
    const wide = r.viewW / PPM;
    return track.inSight(x, set, wide * 0.74 + 3, wide * 0.34 + 3);
  }

  /** What the places in the picture have to add to a layer. */
  private scenery(r: Renderer, s: Session, name: 'skyline' | 'far' | 'mid' | 'street' | 'near', hook: keyof Scenery, time: number, row: number, water = -1): void {
    const v = this.view;
    const l = r.layers[name];
    const wide = r.viewW / (PPM * l.parallax);
    const from = l.ix / (PPM * l.parallax);
    v.r = r;
    v.air = this.air;
    v.track = s.track;
    v.layer = l;
    v.time = time;
    v.seed = this.seed;
    v.calm = this.detail < 0.5;
    v.rider = s.bike.cx;
    v.row = row;
    v.water = water;
    v.river = this.river;
    v.early = hook === 'plots' ? EARLY : 0;
    if (hook === 'plots') this.shore.claim(v);
    v.fog = name === 'near' ? 0 : this.air.fog[name === 'skyline' ? 0 : name === 'far' ? 1 : name === 'mid' ? 2 : 3]!;
    for (const leg of s.track.legs) {
      const draw = PLACES[leg.stage]?.scenery?.[hook];
      if (!draw || leg.x0 > from + wide * 2 || leg.x1 < from - wide) continue;
      v.leg = leg;
      r.batch.pen().fog(v.fog);
      draw(v);
    }
    r.batch.pen();
  }

  draw(r: Renderer, s: Session, cam: CameraRig, time: number, particles: Particles): void {
    const { air } = this;
    const { track, bike } = s;
    const x = bike.cx;
    this.light(track, x);
    r.begin(cam);
    r.lights.power = air.lamps;
    r.lights.neon = air.neon;
    r.lights.windows = air.windows;
    this.view.heard.count = 0;
    this.shown = true;
    this.focusY = cam.anchorY;
    const b = r.batch;
    for (const n of ['clouds', 'skyline', 'far', 'mid', 'street', 'front', 'near'] as const) {
      const l = r.layers[n];
      l.mul.copy(air.light);
      l.add.copy(air.lift);
      l.fog.copy(air.haze);
      l.haze.set(0, 1, 0);
    }
    this.strike(r);
    // Planks belong to the bridge in the picture, not to the one Sammy is on.
    const { ix } = r.layers.street;
    const bridge = track.legs.find((g) => BRIDGES.has(g.stage) && g.x0 * PPM < ix + r.viewW && g.x1 * PPM > ix);
    const dk = DRESSING[(bridge ?? track.legAt(x)).stage]!.deck;
    r.deck.a.set((dk[0] >> 16) / 255, ((dk[0] >> 8) & 255) / 255, (dk[0] & 255) / 255);
    r.deck.b.set((dk[1] >> 16) / 255, ((dk[1] >> 8) & 255) / 255, (dk[1] & 255) / 255);

    // Clouds and anything that flies among them.
    const clouds = r.open('clouds');
    clouds.mul.copy(air.cloud);
    clouds.add.set(0, 0, 0);
    this.drawClouds(r);
    this.traffic.drawSky(r, time);

    const sky = r.open('skyline');
    air.horizon = sky.Y(air.ground[0]!) + 1;
    this.moments.calm = this.detail < 0.5;
    this.moments.drawSky(r, air, s, time);
    this.buildings.drawSkyline(r, air, track, x);
    this.scenery(r, s, 'skyline', 'sky', time, sky.Y(air.ground[0]!));

    const far = r.open('far');
    const farRow = far.Y(air.ground[1]!);
    far.haze.set(farRow - 90, farRow + 34, 0.75);
    this.buildings.drawFar(r, air, track);
    this.scenery(r, s, 'far', 'far', time, farRow);
    this.moments.drawFar(r, air, s, time);
    // Where the road leaves the city, the river is there already.
    const river = (this.river = this.inView(r, track, x, RIVER));
    // Never below the horizon: between the bay out there and this water a strip of sky would show.
    const row = river > 0.01 ? Math.round(Math.min(farRow, air.horizon)) : r.viewH + 20;
    const { fog } = this.skies;
    this.mist.banks(r, 'far', air, fog, time, () => air.ground[1]! + 6, 34);

    const mid = r.open('mid');
    const midRow = mid.Y(air.ground[2]!);
    // City blocks dissolve towards their feet. In the park there are lawns to see down there.
    const park = this.share(track, x, PARK);
    mid.haze.set(midRow - 130, midRow + 60, lerp(0.7, 0.2, park));
    if (river > 0.01) {
      r.water(row, river, STRAIT_ROWS * this.share(track, x, STRAIT));
      this.traffic.drawBoats(r, air, row, time, smoothstep(0.3, 0.9, river));
    }
    const lake = this.park.waterRow(r, air);
    if (lake >= 0) r.water(lake);
    this.view.lake.x = lake >= 0 ? this.park.bank(r) : Infinity;
    this.view.lake.y = lake >= 0 ? lake : Infinity;
    const out = ebb(track, x, r.viewW / PPM);
    const sea = out < 0 ? this.inView(r, track, x, SEA) : out < 1 ? 1 : 0;
    // It leaves for the lake, if one is in the picture already, or for good.
    const level = Math.round(lerp(air.horizon, lake >= 0 ? lake : midRow + SUNK, Math.max(0, out)));
    const bank = river > 0.01 ? row : -1;
    const still = lake >= 0 ? lake : bank;
    // From the bridge to the beach, the water rises or sinks to the horizon little by little.
    const waterline = sea <= 0.01 ? still : still < 0 ? level : Math.round(lerp(still, level, smoothstep(0.01, 0.6, sea)));
    // There is one water in a picture: the bay may not vanish while the ocean is still as good as clear.
    if (sea > 0.01) r.water(waterline, Math.max(river, lake >= 0 ? 1 : 0, sea));
    this.scenery(r, s, 'mid', 'back', time, midRow, waterline);
    this.buildings.drawMid(r, air, track, lake, bank, river);
    this.scenery(r, s, 'mid', 'mid', time, midRow, waterline);
    this.park.draw(r, air, track, time);
    this.mist.banks(r, 'mid', air, fog, time, () => air.ground[2]! + 10, 40);

    r.open('street');
    this.drawBridges(r, track);
    this.scenery(r, s, 'street', 'plots', time, r.layers.street.Y(0));
    this.border.claim(this.view);
    this.buildings.drawNear(r, air, track, time);
    this.shore.drawLand(r, air, track, time);
    this.scenery(r, s, 'street', 'street', time, r.layers.street.Y(0));
    this.shore.drawGate(r, air, track);
    this.moments.drawNear(r, air, s, time);
    this.props.drawBehind(r, air, track, time);
    const { ground } = track;
    this.mist.banks(r, 'street', air, fog * 0.8, time, (wx) => ((ground.y(wx / PPM - 9) + ground.y(wx / PPM) + ground.y(wx / PPM + 9)) / 3) * PPM + 12, 26);
    // Behind the pavement and everybody on it: nobody shall take a cable car for something to jump over.
    this.underground.drawBridge(r, track, time);
    this.scenery(r, s, 'street', 'road', time, r.layers.street.Y(0));
    this.border.draw(this.view);
    this.course.drawBehind(r, air, s);
    this.course.writeHeights(r, track);
    this.border.mark(r, track);
    this.shore.note(r, track);
    r.terrainHere();
    this.shore.drawUnder(r, air, track, time);
    if (!this.quiet) {
      this.underground.draw(r, track, time);
      this.metro.draw(r, track, time);
    }
    this.drawSunlight(r, track);
    this.weather?.drawGround(r, air, track, time);
    this.props.riderX = bike.cx * PPM;
    this.props.room = s.finder.x * PPM;
    this.mist.valleys(r, air, track, fog, this.wind * 2);
    this.nature.ropes.drawPosts(r, track, this.buildings);
    this.props.drawOn(r, air, track, time);
    this.nature.ropes.draw(r, air, track);
    this.critters.draw(r, air, track, time);
    this.nature.drawStreet(r, air);
    this.mist.valleys(r, air, track, fog, this.wind * 2, 0.3);
    drawSlipstream(r, s, cam, air.night, this.detail < 0.5);
    this.course.drawOn(r, air, s, time);
    this.drawBestFlag(r, s, time);
    this.drawFinder(r, s, time);
    if (!this.leaping) {
      this.drawHeadlight(r, s);
      if (this.rider) drawShadow(r, s, this.rider, this.lift);
      this.drawLongShadow(r, s);
    }
    particles.draw(r, 'street', false);

    r.open('front');
    this.course.drawSubwayFront(r, s);
    particles.draw(r, 'front', true);
    this.nature.drawFront(r, air);
    this.weather?.drawFall(r, 'front', track, time, 0);

    const near = r.open('near');
    near.mul.copy(air.light).multiplyScalar(0.9);
    if (this.detail > 0.5) {
      this.drawForeground(r, s);
      this.scenery(r, s, 'near', 'near', time, near.Y(0));
      this.weather?.drawFall(r, 'near', track, time, 1);
    }
    b.pen();
  }

  /** Lightning: for a moment street and rider stand in hard blue light, and what is far away stays a silhouette before the sky. */
  private strike(r: Renderer): void {
    const { flash } = r.look;
    if (flash <= 0) return;
    // It strikes twice.
    const k = flash > 0.17 && flash < 0.25 ? flash * 0.4 : flash;
    r.lights.flood(0xc4d6ff, k * lerp(1.1, 2.9, this.air.night));
  }

  private drawClouds(r: Renderer): void {
    const l = r.layers.clouds;
    const b = r.batch;
    const names = NATURE.clouds;
    const step = 86;
    const drift = this.wind * 5;
    const from = (moved: number): number => Math.floor((l.ix + moved - 160) / step);
    const to = (moved: number): number => Math.floor((l.ix + moved + r.viewW + 90) / step);
    for (let k = from(drift); k <= to(drift); k++) {
      const h = hash2(k, this.seed ^ 0x77);
      // On the way to a clearer sky one after another dissolves.
      const there = clamp01((this.air.clouds - (h % 100) / 100) * 16);
      if (there <= 0) continue;
      const s = this.atlas.get(names[(h >>> 7) % names.length]!);
      const y = 14 + ((h >>> 13) % 100) * 0.92 + (r.viewH - BASE_HEIGHT) * 0.25;
      // Low clouds sit further away, deeper in the haze.
      b.pen().alpha(there).fog(clamp((y - 30) / 130, 0, 0.62)).sprite(s, l.X(k * step + ((h >>> 3) % 50) - drift), l.Y(r.viewH * this.focusY - y));
    }
    // Thin ones further out, slower still.
    const slow = drift * 0.6;
    for (let k = from(slow); k <= to(slow); k++) {
      const h = hash2(k, this.seed ^ 0x3b1);
      if (h % 100 > 58) continue;
      const s = this.has(`cloudlet-${(h >>> 7) % 4}`);
      const y = 104 + ((h >>> 11) % 46) + (r.viewH - BASE_HEIGHT) * 0.3;
      if (s) b.pen().fog(0.42).sprite(s, l.X(k * step + ((h >>> 4) % 70) - slow), l.Y(r.viewH * this.focusY - y));
    }
    b.pen();
  }

  /** Height of the deck where a cable is made fast. Remembered, because the road there is recycled while the cable still hangs in the picture. */
  private footing(track: Track, x: number): number {
    const known = this.footings.get(x);
    if (known !== undefined) return known;
    const { ground } = track;
    const at = (q: number): number => ground.y(clamp(q, ground.x0, ground.x1));
    const y = (at(x - 9) + at(x) + at(x + 9)) / 3;
    if (x + 9 <= ground.x1) this.footings.set(x, y);
    return y;
  }

  /** Towers, main cables and suspenders of the two bridges. */
  private drawBridges(r: Renderer, track: Track): void {
    const l = r.layers.street;
    const b = r.batch;
    // A ride that stays on the bridge crosses one after another.
    const spans: { stage: number; x0: number; x1: number; first?: number; last?: number; end?: number }[] = [];
    for (const [i, leg] of track.legs.entries()) {
      if (!BRIDGES.has(leg.stage)) continue;
      if (Number.isFinite(leg.plan)) spans.push({ stage: leg.stage, x0: leg.x0, x1: leg.plan, ...cableEnds(track, i, PLACES[leg.stage]!.bridge!.pylon) });
      else {
        const first = Math.max(0, Math.floor((l.ix / PPM - 60 - leg.x0) / ENDLESS_SPAN));
        for (let i = first; i < first + 2; i++) spans.push({ stage: leg.stage, x0: leg.x0 + i * ENDLESS_SPAN, x1: leg.x0 + (i + 1) * ENDLESS_SPAN });
      }
    }
    for (const leg of spans) {
      if (Math.max(leg.x1, leg.end ?? 0) * PPM < l.ix - 100 || leg.x0 * PPM > l.ix + r.viewW + 100) continue;
      const kind: Bridge = PLACES[leg.stage]!.bridge!;
      const n = kind.towers;
      const gap = (leg.x1 - leg.x0) / n;
      const at = (i: number): number => leg.x0 + gap * (i + 0.5);
      const own = track.features.find((f) => f.kind === 'tower' && f.x0 > leg.x0 && f.x1 < leg.x1);
      const deck = (x: number): number => track.ground.y(clamp(x, track.ground.x0, track.ground.x1));
      const smooth = (x: number): number => (deck(x - 9) + deck(x) + deck(x + 9)) / 3;
      b.pen().fog(this.air.fog[3]! + 0.06).ink(kind.cable);
      for (let i = -1; i < n; i++) {
        const xa = i < 0 ? leg.x0 - (leg.first ? -0.3 : 4) : at(i);
        const xb = i + 1 >= n ? leg.end ?? leg.x1 + 4 : at(i + 1);
        if (xb * PPM < l.ix - 30 || xa * PPM > l.ix + r.viewW + 30) continue;
        const ya = this.footing(track, xa) + (i < 0 ? leg.first ?? 0.6 : kind.top);
        const yb = this.footing(track, xb) + (i + 1 >= n ? leg.last ?? 0.6 : kind.top);
        const half = i < 0 || i + 1 >= n;
        let px = 0;
        let py = 0;
        let started = false;
        const lo = Math.max(xa, (l.ix - 24) / PPM);
        const hi = Math.min(xb, (l.ix + r.viewW + 24) / PPM);
        for (let x = Math.floor(lo / 1.5) * 1.5; x <= hi + 1.5; x += 1.5) {
          const u = clamp((x - xa) / (xb - xa), 0, 1);
          const sag = 4 * u * (1 - u) * (half ? kind.side : kind.sag);
          const floor = smooth(clamp(x, xa, xb)) + 2.2;
          const y = Math.max(lerp(ya, yb, u) - sag, floor);
          const sx = l.X(clamp(x, xa, xb) * PPM);
          const sy = l.Y(y * PPM);
          if (started) b.line(px, py, sx, sy, 2);
          px = sx;
          py = sy;
          started = true;
          if (Math.round(x / 1.5) % Math.max(1, Math.round(kind.hang / 1.5)) === 0 && x > xa && x < xb && !track.ground.isGap(x)) {
            const d = l.Y(Math.round(deck(x) * PPM) + 10);
            if (d > sy) b.rect(Math.round(sx), Math.round(sy), 1, d - Math.round(sy));
          }
        }
      }
      b.pen().fog(this.air.fog[3]! + 0.04);
      for (let i = 0; i < n; i++) {
        const x = at(i);
        if (own && Math.abs(x - own.x0) < 34) continue;
        this.course.bridgeTower(r, l.X(x * PPM), l.Y(Math.round(smooth(x) * PPM) + 10), kind.tower);
      }
    }
    b.pen();
  }

  private has(name: string): ReturnType<Atlas['get']> | null {
    return this.atlas.has(name) ? this.atlas.get(name) : null;
  }

  /** Sammy's lamp, once it gets dark. */
  private readonly gaps: number[] = [];

  /** The houses keep the street in the shade of a low sun. Between them it reaches the road in slanting golden bands. */
  private drawSunlight(r: Renderer, track: Track): void {
    const low = this.air.lowSun;
    if (low < 0.05) return;
    const l = r.layers.street;
    const b = r.batch;
    const sun = this.air.sunX * r.viewW;
    const STEP = 4;
    const EDGE = 28;
    const lit = (sx: number): boolean => {
      const surf = STAGES[track.legAt((l.ix + sx) / PPM).stage]!.surface;
      return surf !== 'bridge' && surf !== 'park';
    };
    const open = this.buildings.openings(l.ix - 160, l.ix + r.viewW + 160, this.gaps);
    for (let i = 0; i < open.length; i += 2) {
      const from = open[i]! - l.ix;
      const to = open[i + 1]! - l.ix;
      if (to - from < 6) continue;
      for (let sx = from; sx < to; sx += STEP) {
        if (!lit(sx)) continue;
        // The edge of a house's shadow is soft: the light comes and goes over a few steps, never at one upright line.
        let edge = Math.min(sx + STEP - from, to - sx, EDGE);
        for (const off of [-EDGE, -EDGE / 2, EDGE / 2, EDGE]) if (Math.abs(off) < edge && !lit(sx + off)) edge = Math.abs(off) - STEP;
        b.pen().ink(0xffa75c, 0.4 * low * smoothstep(0, EDGE, edge)).add(1).glow(0.5);
        slantingBand(r, track, sx, Math.min(to, sx + STEP), 15, sun);
      }
    }
    b.pen();
  }

  /** A low sun draws Sammy out along the road, away from it. The higher he flies, the further off and the fainter. */
  private drawLongShadow(r: Renderer, s: Session): void {
    const low = this.air.lowSun;
    const { bike, track } = s;
    if (low < 0.05 || bike.mode === 'loop' || bike.mode === 'crash') return;
    const l = r.layers.street;
    const b = r.batch;
    const x = l.X(bike.cx * PPM);
    const off = x - this.air.sunX * r.viewW;
    const way = off < 0 ? -1 : 1;
    const h = Math.max(0, bike.cy - 1.15 - s.surfaceY(bike.cx, bike.cy)) * PPM;
    const long = Math.min(1, Math.abs(off) / 90);
    const from = x + way * (6 + h * 0.5 * long);
    const len = 20 + 44 * long;
    const fade = low * (1 - 0.8 * smoothstep(20, 130, h));
    // His surface may be a scaffold. Both ends of every piece lie on it.
    const row = (sx: number): number => {
      const at = (l.ix + sx) / PPM;
      return bike.platform === null && track.ground.isGap(at) ? NaN : l.Y(Math.round(s.surfaceY(at, bike.cy) * PPM));
    };
    const STEP = 4;
    for (let i = 0; i < len; i += STEP) {
      const xa = from + way * i;
      const xb = from + way * (i + STEP);
      const ya = row(xa);
      const yb = row(xb);
      if (Number.isNaN(ya) || Number.isNaN(yb) || Math.abs(ya - yb) > 12) break;
      const thick = i < len * 0.5 ? 6 : i < len * 0.8 ? 4 : 2;
      b.pen().ink(0x1a1230, 0.66 * fade * (1 - 0.4 * (i / len)));
      if (way > 0) b.quad(xa, ya - thick + 1, xb, yb - thick + 1, xb, yb + 1, xa, ya + 1);
      else b.quad(xb, yb - thick + 1, xa, ya - thick + 1, xa, ya + 1, xb, yb + 1);
    }
    b.pen();
  }

  private drawHeadlight(r: Renderer, s: Session): void {
    const { bike } = s;
    const k = clamp((this.air.lamps - 0.25) * 1.4, 0, 1);
    if (k <= 0 || bike.mode === 'crash') return;
    const l = r.layers.street;
    const c = Math.cos(bike.angle);
    const n = Math.sin(bike.angle);
    const x = l.X((bike.cx + 1.05 * c - 0.42 * n) * PPM);
    const y = l.Y((bike.cy + 1.05 * n + 0.42 * c) * PPM);
    // The beam itself is what the light map shows in the air: it fades in dithered steps and ends at the road.
    // It lights up whatever comes, and a little of Sammy himself.
    r.lights.under = bike.under;
    r.lights.cone(x, y, 104 * c, -104 * n + 6, 3, 26, 0xffd890, (0.55 + 0.55 * this.air.night) * k, true);
    r.lights.round(x, y, 22, 0xffd9a0, 0.14 * k);
    r.lights.under = false;
  }

  /** The flag at your best distance. Beat it and it salutes. */
  private drawBestFlag(r: Renderer, s: Session, time: number): void {
    const best = s.setup.best;
    if (best < 60 || s.setup.auto) return;
    const l = r.layers.street;
    // Where the metres he has ridden reach it. Those he slid on his trousers do not count.
    const at = best + s.slid;
    const x = l.X(at * PPM);
    if (x < -30 || x > r.viewW + 30) return;
    const f = this.has('flag-best');
    if (!f) return;
    const y = l.Y(Math.round(s.track.ground.y(at) * PPM) + 9);
    r.batch.pen().glow(0.4).sprite(f, x, y + Math.round(Math.sin(time * 5) * 0.6));
    r.batch.pen();
  }

  /** Whoever has found the helmet of his last ride, in front of everybody else on the pavement, and the helmet on its way to him. */
  private drawFinder(r: Renderer, s: Session, time: number): void {
    const { x: at, thrown, caught } = s.finder;
    if (Number.isNaN(at)) return;
    const l = r.layers.street;
    const x = l.X(at * PPM);
    const road = s.track.ground.y(at);
    const b = r.batch;
    if (x > -60 && x < r.viewW + 60) {
      const pose = thrown < 0 ? 'finder-hold' : thrown < THREW ? 'finder-throw' : 'finder-cheer';
      const { frames, fps } = ANIMS[pose]!;
      const n = Math.floor((pose === 'finder-throw' ? thrown : time) * fps) % frames;
      const y = l.Y(Math.round(road * PPM) + KERB);
      this.props.contact(r, x, y, 9, s.track.ground.slope(at));
      b.pen().glow(LAMPLIT * this.air.lamps).figure();
      b.sprite(this.atlas.get(`${pose}-${n}`), x, y, true);
      // After dark the light of a lantern falls on what is being held up.
      if (thrown < 0) r.lights.round(x - 20, y - 36, 30, 0xffd9a0, 0.6 * this.air.lamps);
    }
    if (thrown >= 0 && !caught) {
      const h = s.finder.flight(s.bike, road);
      b.pen().glow(0.5).sprite(this.atlas.get(`helmet-${Math.floor(thrown * 16) % 4}`), l.X(h.x * PPM), l.Y(h.y * PPM));
    }
    b.pen();
  }

  /** Lanterns that hang into the picture from above. They only brush the sky: nothing ever stands between the lens and the road. */
  private drawForeground(r: Renderer, s: Session): void {
    const l = r.layers.near;
    const b = r.batch;
    const scale = PPM * l.parallax;
    const { legs } = s.track;
    for (let i = 0; i < legs.length; i++) {
      // Each belongs to the neighborhood it hangs in, wherever Sammy is.
      const from = i ? legs[i]!.x0 * scale : -Infinity;
      const to = i + 1 < legs.length ? legs[i + 1]!.x0 * scale : Infinity;
      if (to < l.ix - 130 || from > l.ix + r.viewW + 130) continue;
      const { front } = DRESSING[legs[i]!.stage]!;
      if (!front) continue;
      const step = front.every * scale;
      const k0 = Math.floor((l.ix - 130) / step) - 1;
      const k1 = Math.floor((l.ix + r.viewW + 130) / step);
      for (let k = k0; k <= k1; k++) {
        const h = hash2(k, this.seed ^ 0x9e37);
        const x = k * step + ((h >>> 6) % 100) * 0.01 * step * 0.6;
        const sprite = x >= from && x < to ? this.has(front.what) : null;
        if (sprite) b.pen().ink(0x9aa2c0).sprite(sprite, l.X(x), 0);
      }
    }
    b.pen();
  }

  /** Course height averaged over a wide stretch, so the scenery drifts with the hills instead of bouncing. */
  static average(track: Track, x: number): number {
    let sum = 0;
    let n = 0;
    for (let d = -36; d <= 84; d += 12) {
      const at = clamp(x + d, track.ground.x0, track.ground.x1);
      sum += track.ground.y(at);
      n++;
    }
    return sum / n;
  }

  /** Bottom of the next valley, as far as a second and a half of riding goes. */
  static lowest(track: Track, x: number, speed: number): number {
    let y = track.ground.y(x);
    const reach = 12 + speed * 1.35;
    for (let i = 1; i <= 8; i++) y = Math.min(y, track.ground.y(Math.min(x + (reach * i) / 8, track.ground.x1)));
    return y;
  }

  /** Mean height of what Sammy reaches next. */
  static ahead(track: Track, x: number, speed: number): number {
    let sum = 0;
    let w = 0;
    const reach = 10 + speed * 0.9;
    for (let i = 1; i <= 6; i++) {
      const at = Math.min(x + (reach * i) / 6, track.ground.x1);
      const k = 1 - (i - 1) / 9;
      sum += track.ground.y(at) * k;
      w += k;
    }
    return sum / w;
  }
}

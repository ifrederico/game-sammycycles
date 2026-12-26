import type { Atlas } from '../../art/Atlas.ts';
import { handOf, headOf, tyreOf } from '../../art/rideout/riders/index.ts';
import { waitOf } from '../../art/rideout/riders/Wait.ts';
import { MARGIN } from '../../rendering/Renderer.ts';
import { clamp01, lerp, smoothstep } from '../../utils/Math.ts';
import {
  CARS, CAR_SIZE, COATS, FX, OPEN_UMBRELLA, POSES, PX, RIDERS, THINGS, THING_DRAWINGS, WEAPONS, brakeSprite, carAngle, carLayers, doorSprite, flySprite, fxSprite, pickSprite,
  riderSprite, thingSprite, weaponSprite, type Car, type CarId, type FxId, type Hand, type PoseId, type Rider, type RiderId, type Scene, type Shot, type Thing, type ThingId, type WeaponId,
} from '../Contract.ts';
import { coastOf, coasts, rideOf } from '../Stroke.ts';
import { sized, type Sized } from './Sizes.ts';
import { INK, type Stage } from './Stage.ts';

/** Metres in front of the camera at which even a car is out of the picture. */
export const GONE = 1.1;

/** Something that hangs over the street. */
export interface Hanging {
  z: number;
  up: number;
  px: number;
  art: Sized | null;
}
export type Mover = Rider | Car | Thing | Shot | Hanging;
/** Which of them it is. */
export type Kind = 'rider' | 'car' | 'thing' | 'shot' | 'hanging';

type Drawings = readonly (Sized | null)[];
interface Layer {
  readonly art: Sized;
  readonly flip: boolean;
}
const each = <K extends string, V>(keys: readonly K[], make: (k: K) => V): Record<K, V> => Object.fromEntries(keys.map((k) => [k, make(k)])) as Record<K, V>;

/** Metres from the middle of somebody to his elbows, as he is drawn. */
const ELBOWS = 0.75;
/** Pixels over the middle of a head where the stars go round. */
const OVER_HEAD = 14;
/** Seconds somebody has to have balanced before he shows what he can do, and seconds of each of its two drawings. */
const SHOWS = 0.8;
const TRICK = 0.35;
/** The drawing of the ramp, in its pixels from the anchor: half its width in front and at its lip, how high that is, and where the road is below it. */
const PLANKS = { near: 57, far: 46, lip: 58, ground: 26 } as const;

/** Draws whoever and whatever is on the roadway. Every drawing is looked up once, when the sheet is there. */
export class Movers {
  readonly fx: Record<FxId, Drawings>;
  private readonly s: Stage;
  private readonly riders: Record<RiderId, Record<PoseId, Drawings>>;
  /** For each coat of paint: brake lights, and what is laid over each other from three sides, left of the camera and right of it. */
  private readonly cars: Record<CarId, { coats: readonly { brake: Sized | null; views: readonly (readonly Layer[])[] }[]; door: Sized | null }>;
  private readonly things: Record<ThingId, Drawings>;
  private readonly picks: Record<WeaponId, Sized | null>;
  /** Five ways to hold it, four lengths. */
  private readonly weapons: Record<WeaponId, readonly Drawings[]>;
  private readonly lefty: Partial<Record<RiderId, boolean>> = {};
  private readonly umbrella: Sized | null;
  private readonly flying: Record<'balloon' | 'linzer', Drawings>;
  private readonly somebody: Sized | null;
  /** Where each thing to pick up lay when it was last drawn, and since when. */
  private readonly lies = new WeakMap<Thing, { readonly x: number; readonly z: number; readonly from: number }>();
  /** The ride that is drawn. */
  scene!: Scene;
  private posed: PoseId = 'ride';
  private n = 0;

  constructor(atlas: Atlas, stage: Stage) {
    this.s = stage;
    const run = (count: number, name: (n: number) => string): Drawings => Array.from({ length: count }, (_, n) => sized(atlas, name(n)));
    this.riders = each(RIDERS, (who) => each(Object.keys(POSES) as PoseId[], (p) => run(POSES[p], (n) => (who === 'sammy' ? '' : riderSprite(who, p, n)))));
    this.cars = each(CARS, (c) => ({
      coats: Array.from({ length: COATS[c] }, (_, n) => ({
        brake: sized(atlas, brakeSprite(c, n)),
        views: ([0, 1, 2] as const).flatMap((angle) => [true, false].map((left) => carLayers(c, n, angle, left).flatMap(({ name, flip }) => {
          const art = sized(atlas, name);
          return art ? [{ art, flip }] : [];
        }))),
      })),
      door: sized(atlas, doorSprite(c)),
    }));
    this.things = each(THINGS, (t) => run(THING_DRAWINGS[t], (n) => thingSprite(t, n)));
    this.picks = each(WEAPONS, (w) => sized(atlas, pickSprite(w)));
    this.weapons = each(WEAPONS, (w) => ([0, 1, 2, 3, 4] as const).map((k) => run(4, (wear) => weaponSprite(w, k, wear))));
    this.umbrella = sized(atlas, OPEN_UMBRELLA);
    this.flying = { balloon: run(4, (n) => flySprite('balloon', n)), linzer: run(8, (n) => flySprite('linzer', n)) };
    this.fx = each(Object.keys(FX) as FxId[], (f) => run(FX[f][0], (n) => fxSprite(f, n)));
    this.somebody = sized(atlas, 'ro-shade');
  }

  /** Metres from his back wheel to the very top of somebody, hair, hat, crown and all. The further up on it he is, the taller. */
  tall({ id, wheel }: Rider): number {
    const { ride, wheel: up } = this.riders[id];
    const flat = ride[0]?.ay ?? 2.1 * PX;
    return lerp(flat, up[1]?.ay ?? flat, clamp01(wheel * 2)) / PX;
  }

  /** `z`: the end of it that is nearer to us. */
  draw(m: Mover, kind: Kind, z: number): void {
    const d = z - this.s.lens.z;
    // Whoever falls back dissolves before he fills the picture. Who is passed at full speed, or shoots past, needs a longer way for it: he would be gone, or there, from one picture to the next.
    const seen = Math.min(this.s.solid(d), kind === 'rider' ? smoothstep(2.4, 2.75 + clamp01(Math.abs(this.scene.sammy.v - (m as Rider).v) / 20), d) : kind === 'car' && this.slides(m as Car) ? smoothstep(GONE, GONE + 0.2, d) : smoothstep(1.9, 2.5, d));
    if (seen <= 0) return;
    if (kind === 'rider') this.rider(m as Rider, seen);
    else if (kind === 'car') this.car(m as Car, z, seen);
    else if (kind === 'thing') this.thing(m as Thing, seen);
    else if (kind === 'shot') this.shot(m as Shot);
    else this.hang(m as Hanging, seen);
  }

  /** A car leaves the picture whole, at the bottom or at the side. Only a high one right in front of the camera has to dissolve, or it would be all there is to see. */
  private slides(c: Car): boolean {
    const { lens, h } = this.s;
    const [w, , high] = CAR_SIZE[c.id];
    const z = lens.z + GONE;
    return Math.abs(c.x + lens.drift(z) - lens.x) > w / 2 + 0.3 || lens.Y(high, z) > h - MARGIN;
  }

  // ------------------------------------------------------------------ shadows

  /** Under something, and with a low sun in front of us the long one that comes towards the camera. */
  private shadows(a: Sized | null, x: number, z: number, wide: number, up = 0, tyre = 0): void {
    const { b, lens } = this.s;
    this.under(x + tyre / PX, z, wide * (1 - 0.4 * clamp01(up / 2)));
    const long = Math.max(this.s.sunset, this.s.inShade(x, z) ? 0 : this.s.sunny * 0.75) * (1 - clamp01(up / 2.5));
    if (!a || long < 0.05) return;
    const reach = Math.min(lerp(2.6, 5.5, this.s.sunset), z - lens.z - 1.6);
    if (reach < 0.4) return;
    // From the left in the afternoon, straight from the front at the end.
    const skew = 0.55 * (1 - this.s.sunset);
    const k = lens.scale(z) / PX;
    let n = 0;
    while (n + 1 < a.levels.length && a.levels[n + 1]!.w >= a.w * k * 0.9) n++;
    const p = a.levels[n]!;
    b.pen().ink(this.s.sunset > 0.5 ? 0x3a1430 : 0x1c1a38, 0.42 * long * this.s.solid(z - lens.z)).shape();
    // In strips, as a drawing laid flat gets wider towards us. The fewer pixels it has, the fewer it needs.
    const parts = k > 0.5 ? 10 : 4;
    const left = a.ax / PX;
    const right = (a.w - a.ax) / PX;
    const foot = p.v + (p.h * a.ay) / a.h;
    let y0 = Math.round(lens.Y(0, z));
    let l0 = lens.X(x - left, z);
    let r0 = lens.X(x + right, z);
    let v0 = foot;
    for (let i = 1; i <= parts; i++) {
      const t = i / parts;
      const at = z - reach * t;
      const side = x + skew * reach * t;
      const y1 = Math.round(lens.Y(0, at));
      if (y1 <= y0) continue;
      const l1 = lens.X(side - left, at);
      const r1 = lens.X(side + right, at);
      const v1 = foot + (p.v - foot) * t;
      b.patch(l0, y0, r0, y0, r1, y1, l1, y1, p.u, v0, p.u + p.w, v1);
      y0 = y1;
      l0 = l1;
      r0 = r1;
      v0 = v1;
    }
  }

  /** The dark spot under the wheels. */
  private under(x: number, z: number, wide: number): void {
    const { b, lens } = this.s;
    const k = lens.scale(z);
    const w = Math.max(2, Math.round(wide * k));
    const h = Math.max(1, Math.round(wide * k * 0.16));
    const l = Math.round(lens.X(x, z) - w / 2);
    const t = Math.round(lens.Y(0, z) - h / 2);
    if (t + h > lens.hem(z)) return;
    const in_ = Math.round(w * 0.1);
    b.pen().ink(INK, 0.45 * this.s.solid(z - lens.z)).rect(l + in_, t, w - 2 * in_, h);
    if (h > 2) b.rect(l, t + 1, in_, h - 2);
    if (h > 2) b.rect(l + w - in_, t + 1, in_, h - 2);
  }

  /** Sammy's own, as his drawing is not in the sheet. `tyre`: pixels it is to the right of him. */
  sammyShadow(r: Rider, tyre: number): void {
    const down = r.act === 'fall' || r.act === 'sit';
    this.shadows(down ? null : this.somebody, r.x, r.z, down ? 1.5 : 0.8, r.y, down ? 0 : tyre);
  }

  // ------------------------------------------------------------------ riders

  private rider(r: Rider, seen: number): void {
    const { s } = this;
    const { lens } = s;
    const at = this.clear(r, lens.aside(r.x, r.z));
    const k = lens.scale(r.z) / PX;
    const x = lens.X(at, r.z);
    const y = lens.Y(r.y, r.z);
    const hem = lens.hem(r.z);
    this.pose(r);
    const { posed: pose, n } = this;
    const art = this.riders[r.id][pose][n]!;
    const down = r.act === 'fall' || r.act === 'sit';
    this.shadows(down ? null : art, at, r.z, down ? 1.5 : 0.9, r.y, down || r.id === 'sammy' ? 0 : tyreOf(pose, n, r.id));
    // After a fall he blinks, as Sammy does.
    const blink = r.safe > 0 && !down && Math.floor(s.time * 14) % 2 === 0 ? 0.5 : 1;
    s.pen(at, r.z, seen * blink, Math.max(0, r.y));
    if (!art) {
      s.box(x, y, 0.75 * PX * k, 1.8 * PX * k, 0x68d3d5, hem);
      return;
    }
    const hand = r.weapon && !down ? handOf(pose, n, r.id, this.carries(r)) : null;
    if (hand?.behind) this.weapon(r, hand, x, y, k, hem);
    s.put(art, x, y, k, false, hem);
    if (hand && !hand.behind) this.weapon(r, hand, x, y, k, hem);
    const head = y - 1.95 * PX * k;
    if (r.act === 'sit') {
      // Around his own head, wherever that is in his drawing.
      const it = headOf(r.id, n);
      this.moment('dizzy', x + (it?.x ?? 0) * k, y - (it ? it.up + OVER_HEAD : art.ay + 1) * k, k, seen);
    }
    else if (r.act === 'eat') this.moment('heart', x + 12 * k, head - ((s.time * 26) % 14) * k, k * 1.4, seen);
    else if (r.shows?.over) this.moment(r.shows.over, x, y - r.shows.up * k, k * r.shows.big, seen, r.shows.over === 'sheet' ? 0 : undefined);
  }

  /** Whoever the lens moves to the side is not moved into the car that is there. */
  private clear(r: Rider, x: number): number {
    if (x === r.x) return x;
    const way = Math.sign(x - r.x);
    for (const c of this.scene.cars) {
      const [w, l] = CAR_SIZE[c.id];
      if (Math.abs(c.z - r.z) < l / 2 + ELBOWS && (c.x - r.x) * way > 0) x = r.x + way * Math.min((x - r.x) * way, Math.max(0, (c.x - r.x) * way - w / 2 - ELBOWS));
    }
    return x;
  }

  /** Whether he has it in his left hand: long things point away from Sammy, or they would hide him. Right behind or in front of him nobody changes hands. */
  private carries(r: Rider): boolean {
    const d = r.x - this.scene.sammy.x;
    if (Math.abs(d) > 0.35) this.lefty[r.id] = d < 0;
    return this.lefty[r.id] ?? false;
  }

  /** One of the small things that go round in a loop. */
  private moment(what: FxId, x: number, y: number, k: number, seen: number, n = Math.floor(this.s.time * FX[what][1])): void {
    const list = this.fx[what];
    const art = list[n % list.length];
    if (!art) return;
    this.s.b.pen().ink(0xffffff, seen);
    this.s.put(art, x, y, k, false, 9999);
  }

  /** What somebody holds. `x`, `y`: the road under his back wheel. */
  weapon(r: Rider, hand: Hand, x: number, y: number, k: number, hem: number): void {
    const open = r.weapon === 'umbrella' && r.act === 'swing' && r.at >= 0.5 && (hand.k === 2 || hand.k === 3);
    const art = open && this.umbrella ? this.umbrella : this.weapons[r.weapon!][hand.k]![r.weapon === 'bread' ? Math.min(3, Math.floor(r.wear * 4)) : 0];
    if (art) this.s.put(art, x + hand.x * k, y - hand.y * k, k, hand.flip, hem);
  }

  /** Which drawing shows what he is doing. */
  private pose(r: Rider): void {
    if (r.shows) return this.strike(r.shows.pose, r.shows.n);
    const at = clamp01(r.at) * 0.999;
    const lean = Math.abs(r.lean);
    if (r.act === 'fall') this.strike('fall', Math.floor(at * 4));
    else if (r.act === 'sit') this.strike('sit', Math.floor(this.s.time * 3) % 2);
    else if (r.act === 'up') this.strike('sit', 0);
    else if (r.act === 'eat') this.strike('eat', Math.floor(this.s.time * 3) % 2);
    else if (r.act === 'cheer') this.strike('cheer', Math.floor(this.s.time * 5) % 2);
    else if (r.act === 'hit') this.strike(r.side < 0 ? 'hitL' : 'hitR', Math.floor(at * 2));
    // The hand comes down half way through.
    else if (r.act === 'swing') this.strike(r.side < 0 ? 'swingL' : 'swingR', at < 0.46 ? 0 : at < 0.74 ? 1 : 2);
    else if (r.poised > SHOWS && this.riders[r.id].trick[0]) this.strike('trick', Math.floor((r.poised - SHOWS) / TRICK) % 2);
    else if (r.wheel > 0.2) this.strike('wheel', r.wheel < 0.5 ? 0 : r.wheel < 0.86 ? 1 : 2);
    // At the red light, until he has seen that it is green.
    else if (r.waits && r.waits !== 'rolls') this.strike('wait', waitOf(r.id, this.scene.t, r.weapon ? (this.carries(r) ? -1 : 1) : 0));
    else if (lean > 0.18) this.strike(r.lean < 0 ? 'leanL' : 'leanR', lean > 0.6 ? 1 : 0);
    else if (coasts(r.pedal, r.push)) this.strike('coast', coastOf(r.pedal));
    else this.strike('ride', rideOf(r.pedal));
  }

  private strike(pose: PoseId, n: number): void {
    this.posed = pose;
    this.n = n;
  }

  // ------------------------------------------------------------------ everything else

  private hang(p: Hanging, seen: number): void {
    const { s } = this;
    if (!p.art) return;
    const y = s.lens.Y(p.up, p.z);
    s.b.pen().fog(s.haze(p.z - s.lens.z)).ink(0xffffff, seen * s.passing(y - (p.art.ay * s.lens.scale(p.z)) / p.px));
    s.put(p.art, s.lens.X(0, p.z), y, s.lens.scale(p.z) / p.px, false, 9999);
  }

  /** `at`: its rear bumper, where all its drawings stand on the road. */
  private car(c: Car, at: number, seen: number): void {
    const { s } = this;
    const { lens } = s;
    const [w, , h] = CAR_SIZE[c.id];
    const k = lens.scale(at);
    const hem = lens.hem(at);
    const { coats, door } = this.cars[c.id];
    const coat = coats[c.n % coats.length]!;
    const beside = lens.beside(c.x, at);
    const angle = carAngle(c.id, beside, at - lens.z);
    const view = coat.views[angle * 2 + (beside < 0 ? 0 : 1)]!;
    this.shadows(coat.views[0]![0]?.art ?? null, c.x, at, w * 1.05);
    // Whoever has just been ridden into nods for a moment.
    const nod = c.bumped < 0.5 ? Math.round(Math.sin(c.bumped * 38) * 0.05 * k * (1 - c.bumped * 2)) : 0;
    const x = lens.X(c.x, at);
    const y = lens.Y(0, at) + nod;
    s.pen(c.x, at, seen);
    if (c.door > 0) this.door(c, door, at + 1.6, nod, hem);
    s.pen(c.x, at, seen);
    if (!view.length) s.box(x, y, w * k, h * k, 0xf6be38, hem);
    for (const { art, flip } of view) s.put(art, x, y, k / PX, flip, hem);
    if (!c.brakes) return;
    if (coat.brake) {
      s.b.pen().ink(0xffffff, seen);
      s.put(coat.brake, x, y, k / PX, false, hem);
    }
    s.r.lights.round(x, y - 0.3 * k, 1.5 * k + 6, 0xff3030, 0.8 * seen);
  }

  /** It opens into the way. */
  private door(c: Car, art: Sized | null, z: number, nod: number, hem: number): void {
    const { s } = this;
    const [w, , h] = CAR_SIZE[c.id];
    const at = s.lens.scale(z);
    const hinge = s.lens.X(c.x + (c.doorSide * w) / 2, z);
    const foot = s.lens.Y(0, z) + nod;
    if (!art) {
      s.box(hinge + c.doorSide * c.door * 0.45 * at, foot - 0.3 * at, c.door * 0.9 * at, h * 0.6 * at, 0xd99a28, hem);
      return;
    }
    // Half open it is just narrower.
    const wide = Math.max(1, Math.round(art.w * c.door * (at / PX)));
    const high = Math.round(art.h * (at / PX));
    const top = Math.round(foot - art.ay * (at / PX));
    const p = art.levels[0]!;
    const l = c.doorSide < 0 ? Math.round(hinge) - wide : Math.round(hinge);
    const show = Math.min(high, hem - top);
    if (show <= 0) return;
    const flip = c.doorSide > 0;
    s.b.patch(l, top, l + wide, top, l + wide, top + show, l, top + show, flip ? p.u + p.w : p.u, p.v, flip ? p.u : p.u + p.w, p.v + (p.h * show) / high);
  }

  private thing(t: Thing, seen: number): void {
    const { s } = this;
    const { lens, b } = s;
    const k = lens.scale(t.z);
    const hem = lens.hem(t.z);
    if (t.z - lens.z < 1.4) return;
    const x = lens.X(t.x, t.z);
    if (t.id === 'pick') {
      if (t.gone) return;
      // What he has slid past dissolves: it would stand between us and him, and hide how he falls.
      const { sammy } = this.scene;
      const shown = seen * (1 - smoothstep(0.3, 1.3, sammy.z - t.z) * (1 - smoothstep(0.9, 1.5, Math.abs(t.x - sammy.x))));
      if (shown <= 0) return;
      // Knocked out of somebody's hand, or brought nearer, it lands further up the street all at once: there it comes down from above. One that was thrown lies where it fell.
      let lies = this.lies.get(t);
      if (lies?.x !== t.x || lies.z !== t.z) this.lies.set(t, (lies = { x: t.x, z: t.z, from: t.z - lens.z > 20 ? s.time : -9 }));
      const air = 1 - clamp01((s.time - lies.from) / 0.35);
      this.under(t.x, t.z, 0.8);
      b.pen().ink(0xffffff, shown * (1 - air));
      const art = t.weapon && this.picks[t.weapon];
      const y = lens.Y(0.25 + 0.12 * Math.sin(s.time * 5 + t.seed) + 3 * air * air, t.z);
      // From far away it is drawn larger than it is, so that everybody sees it coming.
      if (art) s.put(art, x, y, (k / PX) * lerp(1, 1.7, smoothstep(9, 40, t.z - lens.z)), false, hem);
      else s.box(x, y, 0.6 * k, 0.6 * k, 0xffffff, hem);
      return;
    }
    const list = this.things[t.id];
    let n = t.seed % list.length;
    if (t.id === 'steam') n = Math.floor(s.time * 8 + t.seed) % list.length;
    else if (t.id === 'barrier') n = Math.floor(s.time * 2.5) % 2;
    else if (t.id === 'pigeons') n = !t.gone ? Math.floor(s.time * 3 + t.seed) % 3 : t.t < 0.14 ? 3 : 4 + (Math.floor(t.t * 14) % 4);
    const art = list[n];
    const flat = t.id === 'pothole' || t.id === 'puddle' || t.id === 'steam' || t.id === 'ramp' || t.id === 'pigeons';
    // Pigeons leave upwards and to the side, whatever was ridden over tumbles away.
    const off = t.gone && !flat ? t.t : 0;
    if (off > 0.9) return;
    const fly = t.id === 'pigeons' && t.gone ? t.t : 0;
    if (fly > 1.8) return;
    if (!flat && !off) this.shadows(art ?? null, t.x, t.z, 0.6);
    s.pen(t.x, t.z, seen * (1 - smoothstep(1.2, 1.8, fly)));
    if (t.id === 'steam') b.pen().fog(s.haze(t.z - lens.z)).ink(0xffffff, 0.72 * seen);
    else if (t.id === 'puddle' || t.id === 'pothole') b.add(0);
    if (!art) {
      s.box(x, lens.Y(0, t.z), 0.7 * k, 0.7 * k, 0xd47a52, hem);
      return;
    }
    if (t.id === 'ramp') {
      this.ramp(t, art, hem);
      return;
    }
    const way = t.seed % 2 ? 1 : -1;
    if (off) b.spin(art.levels[0]!, x + way * off * 3.2 * k, lens.Y(Math.max(0, 3.4 * off - 5 * off * off) + 0.4, t.z), -way * Math.round(off * 9) * 0.785, k / PX);
    else s.put(art, x + way * fly * fly * 2.4 * k, lens.Y(fly * fly * 3.2, t.z), k / PX, false, fly ? 9999 : hem);
  }

  /**
   * Planks that rise out of the road. The drawing shows them from straight behind; standing to the side they lean towards the end of the
   * street. Boards at the flanks and a shadow show that they rise. From afar they are a little steeper than they are.
   */
  private ramp(t: Thing, art: Sized, hem: number): void {
    const { s } = this;
    const { b, lens } = s;
    const d = t.z - lens.z;
    const k = lens.scale(t.z) / PX;
    const x = lens.X(t.x, t.z);
    const y = Math.round(lens.Y(0, t.z));
    if (y > hem) return;
    const lean = lens.X(t.x, t.z + 3) - x;
    const steep = lerp(1, 1.3, smoothstep(10, 40, d));
    const { near, far, lip, ground } = PLANKS;
    const back = y - ground * k;
    const seen = s.solid(d);
    b.pen().ink(INK, 0.5 * seen);
    // Away from the sun, and a dark seam where it stands on the road.
    const cast = lerp(26, 8, s.sunset) * k;
    b.quad(x + far * k + lean, back, x + far * k + lean + cast, back, x + (near + 5) * k, y + 2, x, y + 2);
    for (let side = -1; side < 2; side += 2) {
      // Boards close it on both sides. They stand out a little at the foot, so that one sees them even from straight behind.
      const x0 = x + side * near * k;
      const x1 = x + side * far * k + lean;
      const foot = x1 + side * 13 * k;
      const high = y - lip * k * steep;
      s.pen(t.x, t.z, seen);
      b.ink(side < 0 ? 0xa8623c : 0x5e3230, seen).quad(x1, high, foot, back, x0, y, x0, y - 3 * k);
      b.ink(INK, seen).line(x1, high, foot, back, 1);
      b.line(foot, back, x0, y, 1);
    }
    s.pen(t.x, t.z, seen);
    let n = 0;
    while (n + 1 < art.levels.length && art.levels[n + 1]!.w >= art.w * k * 0.98) n++;
    const p = art.levels[n]!;
    const top = Math.round(y - art.ay * k * steep);
    const [l, r] = [x - art.ax * k, x + (art.w - art.ax) * k];
    const shift = (lean * art.ay) / lip;
    b.patch(l + shift, top, r + shift, top, r, y, l, y, p.u, p.v, p.u + p.w, p.v + (p.h * art.ay) / art.h);
  }

  private shot(t: Shot): void {
    const { s } = this;
    const { lens } = s;
    this.under(t.x, t.z, 0.5);
    s.b.pen();
    const list = this.flying[t.weapon];
    const art = list[Math.floor(t.t * (t.weapon === 'linzer' ? 16 : 10)) % list.length];
    const k = lens.scale(t.z);
    // A little larger than life: it is what one looks at now.
    if (art) s.put(art, lens.X(t.x, t.z), lens.Y(t.y, t.z), (k / PX) * 1.3, false, lens.hem(t.z));
    else s.box(lens.X(t.x, t.z), lens.Y(t.y, t.z), 0.3 * k, 0.3 * k, 0xef709d, lens.hem(t.z));
  }
}

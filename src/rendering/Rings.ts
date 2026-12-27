import { PPM } from '../game/GameConfig.ts';
import type { RidePose } from '../physics/BicyclePhysics.ts';
import { TAU, clamp01 } from '../utils/Math.ts';
import { hash2 } from '../utils/Random.ts';
import type { LayerName, Renderer } from './Renderer.ts';
import { PushLight } from './PushLight.ts';
import { type Turning, WheelLight } from './WheelLight.ts';

const MAX = 12;
const LOOPS = 3;
/** A ring on the road is seen from low down: so flat it is. */
const FLAT = 0.18;
/** The share of its life after which it begins to break up. */
const BREAKS = 0.4;
/** Art pixels between two dots of a loop. */
const STEP = 1.7;
/** Radians of its circle that a loop of light fills behind its head. */
const TAIL = 3.9;

export interface Ring {
  /** Metres. A ring on the road runs along with it, whatever that does. */
  x: number;
  /** m/s along the road. */
  vx: number;
  /** Art pixels from its middle to its rim once it is open, and thickness of the rim. */
  size: number;
  thick: number;
  life: number;
  /** Seconds until it begins. */
  wait: number;
  color: number;
}

/** A loop of light that goes once round him or something of his. */
export interface Loop {
  /** Its middle in metres from his own, along the bicycle and up from it. */
  x: number;
  y: number;
  /** Which way it goes round: 1 the way the wheels turn. */
  turn: number;
  /** How many heads chase each other, in which colours. */
  heads: number;
  colors: readonly number[];
  size: number;
  thick: number;
  life: number;
}

/** Whose ride it is: where he is, how he turns, and how high the road is anywhere, in metres. */
export interface Rider extends Turning {
  readonly bike: Turning['bike'] & { readonly cx: number; readonly angle: number };
}

/** What a good landing leaves on the road, the loop of light for a new best, and what his wheels draw: a turn into the air, a push onto the road. A few slots, reused for ever. */
export class Rings {
  private readonly all: (Ring & { age: number })[] = Array.from({ length: MAX }, () => ({ x: 0, vx: 0, size: 0, thick: 1, life: 0, wait: 0, color: 0, age: 0 }));
  private next = 0;
  /** The oldest makes room for the newest. */
  private readonly loops: (Loop & { age: number })[] = Array.from({ length: LOOPS }, () => ({ x: 0, y: 0, turn: 1, heads: 1, colors: [0], size: 0, thick: 1, life: 0, age: 0 }));
  private last = 0;
  private rider: Rider | null = null;
  private readonly wheels = new WheelLight();
  readonly push = new PushLight();

  clear(): void {
    for (const r of this.all) r.life = 0;
    for (const o of this.loops) o.life = 0;
    this.wheels.clear();
    this.push.clear();
  }

  follow(rider: Rider, pose: RidePose, dt: number): void {
    this.rider = rider;
    this.wheels.update(rider, pose, dt);
  }

  /** Height of the road at `x`, the one he rides on. */
  road(x: number): number {
    return this.rider ? this.rider.surfaceY(x, this.rider.bike.cy) : -1e9;
  }

  open(r: Ring): void {
    Object.assign(this.all[this.next]!, r, { age: -r.wait });
    this.next = (this.next + 1) % MAX;
  }

  close(o: Loop): void {
    Object.assign(this.loops[this.last]!, o, { age: 0 });
    this.last = (this.last + 1) % LOOPS;
  }

  update(dt: number): void {
    for (const o of this.loops) if (o.life > 0 && (o.age += dt) >= o.life) o.life = 0;
    for (const r of this.all) {
      if (r.life <= 0) continue;
      r.age += dt;
      if (r.age > 0) r.x += r.vx * dt;
      if (r.age >= r.life) r.life = 0;
    }
  }

  /** The far half of a ring lies behind Sammy, and the near half in front of him. */
  draw(r: Renderer, layer: LayerName, front: boolean): void {
    const { rider } = this;
    if (!rider) return;
    const l = r.layers[layer];
    const b = r.batch;
    b.pen();
    for (const o of this.all) {
      if (o.life <= 0 || o.age < 0) continue;
      const u = o.age / o.life;
      const wide = o.size * (1 - (1 - u) ** 3);
      const { thick } = o;
      const gone = clamp01((u - BREAKS) / (1 - BREAKS));
      const side = front ? 1 : -1;
      const n = Math.ceil(wide / thick);
      b.ink(o.color).glow(0.75);
      let was = 0;
      for (let i = -n; i <= n; i++) {
        const high = i === n ? 0 : Math.round(FLAT * Math.sqrt(Math.max(0, wide * wide - (i * thick) ** 2)));
        const from = Math.min(was, high);
        const tall = Math.max(thick, Math.abs(high - was));
        was = high;
        // It breaks up into crumbs that whirl up, instead of fading: no half-transparent pixels.
        const h = hash2(i, side + 7) % 97;
        if (h / 97 < gone) continue;
        const x = o.x + (i * thick) / PPM;
        const up = gone * (h % 11);
        b.rect(Math.round(l.X(x * PPM)), Math.round(l.Y(this.road(x) * PPM) - up) + (front ? from : -from - tall), thick, gone > 0 ? thick : tall);
      }
    }
    if (front) return void b.pen();
    for (const o of this.loops) if (o.life > 0) this.drawLoop(r, layer, rider, o);
    this.wheels.draw(r, layer);
    this.push.draw(r, layer);
  }

  private drawLoop(r: Renderer, layer: LayerName, { bike }: Rider, { x: ahead, y: up, turn, heads, colors, size, thick, life, age }: Loop & { age: number }): void {
    const [c, s] = [Math.cos(bike.angle), Math.sin(bike.angle)];
    const l = r.layers[layer];
    const b = r.batch;
    const u = age / life;
    // Once round and a bit, quick at first; the tail catches up with the head.
    const head = (TAU + 0.6) * (1 - (1 - u) ** 2.2);
    const tail = Math.min(TAIL, head) * (1 - clamp01((u - 0.55) / 0.45));
    const x = l.X((bike.cx + ahead * c - up * s) * PPM);
    const y = l.Y((bike.cy + ahead * s + up * c) * PPM);
    const n = Math.ceil((tail * size) / STEP);
    for (let k = 0; k < heads; k++) {
      b.ink(colors[k % colors.length]!).glow(1);
      for (let i = 0; i < n; i++) {
        const back = i / n;
        const q = Math.max(1, Math.round((thick + 1) * (1 - back)));
        // It begins at the wheels, where the turn has just ended.
        const a = Math.PI / 2 + (k * TAU) / heads + turn * (head - back * tail);
        b.rect(Math.round(x + size * Math.cos(a) - q / 2), Math.round(y + size * Math.sin(a) - q / 2), q, q);
      }
    }
  }
}

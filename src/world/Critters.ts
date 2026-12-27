import type { Atlas } from '../art/Atlas.ts';
import { ANIMS } from '../art/Figure.ts';
import { PPM } from '../game/GameConfig.ts';
import type { Session } from '../game/Session.ts';
import type { Atmosphere } from '../rendering/Lighting.ts';
import type { Particles } from '../rendering/Particles.ts';
import type { Renderer } from '../rendering/Renderer.ts';
import { clamp, mod } from '../utils/Math.ts';
import { Rng, hash2 } from '../utils/Random.ts';
import { DRESSING } from './Neighborhoods.ts';
import { DOGS, LAMPLIT, type StreetProps } from './StreetProps.ts';
import type { Track } from './Track.ts';

/** Metres between possible flocks, and how many of these places have one. More often than every hundred metres or so they are wallpaper. */
const STEP = 56;
const CHANCE = 0.5;
/** Metres from one animal to the next. */
const SPACE: Readonly<Record<string, number>> = { pigeon: 1.45, squirrel: 3, gull: 2.6, butterfly: 1.4 };

interface Animal {
  dx: number;
  lift: number;
  vx: number;
  vy: number;
  delay: number;
  seed: number;
  flip: boolean;
}

interface Flock {
  k: number;
  x: number;
  kind: string;
  /** Which coat a cat has, and which breed a dog is. */
  look: number;
  animals: Animal[];
  /** Seconds since they noticed Sammy, or -1. */
  t: number;
}

/** The black and white one, and the orange one. */
const CATS = ['cat-sit', 'cat-orange'] as const;

/** Seconds a dog runs along. */
const CHASE = 2.6;

/** Where an animal is while nobody disturbs it: metres from its spot, pixels above the road. */
interface Idle {
  dx: number;
  up: number;
  left: boolean;
  walking: boolean;
  walked: number;
}

/** Most flocks have a white one. */
const plumage = (f: Flock, a: Animal): string => (a === f.animals[0] && a.seed % 3 !== 0 ? 'pigeon-white' : 'pigeon');

/** Gulls hang over the river in long lazy loops. */
const circle = (a: Animal, time: number): Idle => {
  const t = time * 0.5 + (a.seed % 628) * 0.01;
  return { dx: Math.sin(t) * 4.5, up: 60 + Math.sin(t * 2.1) * 5, left: Math.cos(t) < 0, walking: false, walked: 0 };
};

/** What a pigeon does all day: it walks to a new spot, pecks there for a while, and thinks of another one. */
const potter = (a: Animal, time: number): Idle => {
  const t = time * 0.35 + (a.seed % 300) * 0.01;
  const k = Math.floor(t / 3);
  const spot = (n: number): number => ((hash2(a.seed, n) % 100) / 100 - 0.5) * 1.1;
  const from = spot(k);
  const to = spot(k + 1);
  const p = t - k * 3;
  const walked = Math.abs(to - from) * Math.min(1, p);
  return { dx: from + (to - from) * Math.min(1, p), up: 0, walking: p < 1, left: to < from, walked };
};

/** How far somebody on four legs gets who runs from one point to another: in front of a hole it stops. */
const upTo = (track: Track, from: number, to: number): number => {
  const { ground } = track;
  for (let x = from; x < to; x += 0.5) if (ground.isGap(clamp(x + 1.5, ground.x0, ground.x1))) return x;
  return to;
};

/** Pigeons, squirrels and cats. They own the pavement until Sammy comes along. */
export class Critters {
  private readonly atlas: Atlas;
  private readonly people: StreetProps;
  private readonly flocks = new Map<number, Flock | null>();
  private seed = 1;
  onScatter: (kind: string, near: number) => void = () => {};

  constructor(atlas: Atlas, people: StreetProps) {
    this.atlas = atlas;
    this.people = people;
  }

  reset(seed: number): void {
    this.seed = seed;
    this.flocks.clear();
  }

  private make(k: number, track: Track): Flock | null {
    const rng = new Rng(hash2(this.seed ^ 0x2f6e2b1, k));
    let x = k * STEP + rng.range(4, STEP - 4);
    if (x < 26) return null;
    const d = DRESSING[track.legAt(x).stage]!;
    if (!d.critters.length || !rng.chance(CHANCE)) return null;
    const taken = (at: number): boolean => {
      for (let i = -5; i <= 5; i++) if (track.ground.isGap(at + i)) return true;
      return track.features.some((f) => f.x0 - 5 < at && f.x1 + 5 > at && f.kind !== 'sign' && f.kind !== 'boundary' && f.kind !== 'metro');
    };
    if (taken(x)) return null;
    const kind = rng.weighted(d.critters, (m) => m[1])[0];
    // Never the same animals twice in one picture. Two flocks of gulls would fly through each other.
    for (const d of [-2, -1, 1, 2]) if (this.flocks.get(k + d)?.kind === kind) return null;
    const flying = kind === 'pigeon' || kind === 'gull';
    const n = kind === 'pigeon' ? rng.int(3, 6) : kind === 'butterfly' ? rng.int(2, 3) : kind === 'gull' ? rng.int(1, 3) : kind === 'squirrel' ? rng.int(1, 2) : 1;
    // Everybody a body's width from the next one, and all of them where they do not cover anybody's legs.
    const apart = SPACE[kind] ?? 1.2;
    const half = (n * apart) / 2 + 0.6;
    if (kind !== 'gull' && kind !== 'butterfly') {
      let tries = 0;
      while (taken(x) || !this.people.free(x - half, x + half, track)) {
        if (++tries > 7) return null;
        x = k * STEP + rng.range(4, STEP - 4);
      }
      for (let q = -half; q <= half; q++) if (track.ground.isGap(x + q)) return null;
    }
    const animals: Animal[] = [];
    for (let i = 0; i < n; i++) {
      animals.push({
        dx: (i - (n - 1) / 2) * apart + rng.range(-0.15, 0.15) * apart,
        // On the far pavement, never on the road: there they would look like something to run into.
        lift: rng.int(16, 21),
        vx: flying ? rng.range(5, 15) : rng.range(7, 11),
        vy: flying ? rng.range(5, 10.5) : 0,
        delay: rng.range(0, 0.16),
        seed: rng.int(0, 1 << 16),
        flip: rng.chance(0.4),
      });
    }
    // Gulls share the air: each has a height of its own and a third of the round to itself, and the highest leaves the fastest, so that they never fly on top of each other.
    if (kind === 'gull') for (const [i, a] of animals.entries()) Object.assign(a, { lift: 4 + i * 28, vy: 5 + i * 2.6, delay: 0, seed: animals[0]!.seed + i * 209 });
    animals.sort((a, b) => b.lift - a.lift);
    // Never the same cat or the same dog twice in one picture.
    const looks = kind === 'dog' ? DOGS.length : CATS.length;
    let look = animals[0]!.seed % looks;
    for (const f of this.flocks.values()) if (f?.kind === kind && f.k < k) look = f.look === look ? (look + 1) % looks : look;
    return { k, x, kind, look, animals, t: -1 };
  }

  update(s: Session, particles: Particles, dt: number): void {
    const { bike, track } = s;
    const k0 = Math.floor((bike.cx - 60) / STEP);
    const k1 = Math.floor((bike.cx + 90) / STEP);
    for (const k of this.flocks.keys()) if (k < k0 - 1) this.flocks.delete(k);
    for (let k = k0; k <= k1; k++) {
      if (!this.flocks.has(k)) this.flocks.set(k, this.make(k, track));
      const f = this.flocks.get(k);
      if (!f) continue;
      if (f.t >= 0) {
        f.t += dt;
        continue;
      }
      const near = f.x - bike.cx;
      const alarm = 5.5 + bike.speed * 0.28;
      if (near < alarm && near > -4 && !bike.under) {
        f.t = 0;
        this.onScatter(f.kind, Math.abs(near));
        if (f.kind === 'pigeon' || f.kind === 'gull') {
          particles.emit(4, {
            x: f.x, y: track.ground.y(f.x) + 1, vx: 3, vy: 4, jx: 3, jy: 2.5, life: 1.6, gravity: 3, drag: 1.6, flutter: 1, airy: 0.7, spin: 3,
            frames: particles.family('feather'), front: false,
          });
        }
      }
    }
  }

  draw(r: Renderer, air: Atmosphere, track: Track, time: number): void {
    const l = r.layers.street;
    const b = r.batch;
    b.pen().fog(air.fog[3]! * 0.4).glow(LAMPLIT * air.lamps).figure();
    for (const f of this.flocks.values()) {
      if (!f) continue;
      const fx = l.X(f.x * PPM);
      if (fx < -520 || fx > r.viewW + 260) continue;
      for (const a of f.animals) {
        const gone = f.t - a.delay;
        const base = f.x + a.dx;
        if (f.kind === 'pigeon' || f.kind === 'gull') {
          if (gone > 3.5) continue;
          if (gone <= 0) {
            const gull = f.kind === 'gull';
            const p = gull ? circle(a, time) : potter(a, time);
            const family = gull ? 'gull-fly' : `${plumage(f, a)}-${p.walking ? 'walk' : 'peck'}`;
            const anim = ANIMS[family];
            if (!anim) continue;
            const x = base + p.dx;
            const y = track.ground.y(gull ? base : x) * PPM + a.lift + p.up;
            const step = p.walking && anim.stride ? (p.walked * PPM * anim.frames) / anim.stride : time * anim.fps + a.seed;
            this.frame(r, family, Math.floor(step), l.X(x * PPM), l.Y(Math.round(y)), p.left);
          } else {
            const p = f.kind === 'gull' ? circle(a, time - gone) : potter(a, time - gone);
            const from = base + p.dx;
            // A fat bird has to get going first: down, up, and then away.
            const run = gone - (1 - Math.exp(-6 * gone)) / 6;
            const crouch = f.kind === 'pigeon' && gone < 0.07 ? 1 : 0;
            const x = from + a.vx * 1.15 * run;
            const y = track.ground.y(f.kind === 'gull' ? base : from) * PPM + a.lift + p.up - crouch + (a.vy * 1.15 * run + 1.1 * gone * gone) * PPM;
            const bird = f.kind === 'gull' ? 'gull' : plumage(f, a);
            this.frame(r, `${bird}-fly`, Math.floor(Math.min(gone, 1) * 22 + Math.max(gone - 1, 0) * 14 + a.seed), l.X(x * PPM), l.Y(Math.round(y)), false);
          }
          continue;
        }
        if (f.kind === 'butterfly') {
          // Never in a hurry, never in a straight line.
          const up = Math.max(0, gone);
          const x = base + Math.sin(time * 0.8 + a.seed) * 1.3 + up * 1.6;
          const y = track.ground.y(base) * PPM + a.lift + 13 + Math.sin(time * 1.9 + a.seed * 0.7) * 5 + Math.abs(Math.sin(time * 4.3 + a.seed)) * 4 + up * 26;
          if (up < 6) this.frame(r, a.seed & 1 ? 'butterfly' : 'butterfly-blue', Math.floor(time * 9 + a.seed), l.X(Math.round(x * PPM)), l.Y(Math.round(y)), Math.cos(time * 0.8 + a.seed) < 0);
          continue;
        }
        if (f.kind === 'dog') {
          this.dog(r, track, DOGS[f.look]!, a, base, gone, time);
          continue;
        }
        // Four legs: bolt along the pavement, then slow down out of reach.
        const runs = f.kind !== 'cat';
        const dash = gone > 0 && runs ? a.vx * Math.min(gone, 2.6) + Math.min(gone, 1) * 4 : 0;
        const x = upTo(track, base, base + dash);
        const running = gone > 0 && gone < 2.6 && runs && x === base + dash;
        const family = running ? `${f.kind}-run` : f.kind === 'cat' ? CATS[f.look]! : `${f.kind}-idle`;
        const anim = ANIMS[family];
        if (!anim) {
          if (this.atlas.has(family)) b.sprite(this.atlas.get(family), l.X(x * PPM), l.Y(Math.round(track.ground.y(x) * PPM) + a.lift), a.flip);
          continue;
        }
        this.frame(r, family, Math.floor(time * anim.fps + a.seed), l.X(x * PPM), l.Y(Math.round(track.ground.y(x) * PPM) + a.lift), gone > 0 ? false : a.flip);
      }
    }
    b.pen();
  }

  /** Trots up and down with a break at either end, and has to run along for a bit when a bicycle comes by. */
  private dog(r: Renderer, track: Track, breed: string, a: Animal, base: number, gone: number, time: number): void {
    const run = clamp(gone, 0, CHASE);
    // Off like a shot, then slower and slower, tongue out.
    const chased = 11 * (run - (run * run) / (2 * CHASE));
    // Three seconds to trot five metres, four to stand there wagging.
    const t = mod(time - Math.max(0, gone) + Math.max(0, gone - CHASE) + (a.seed % 50), 14);
    const there = Math.min(1, mod(t, 7) / 3) * 5;
    const running = gone > 0 && gone < CHASE;
    const want = base + (t < 7 ? there : 5 - there) - 2.5 + chased;
    const x = upTo(track, base - 2.5, want);
    const l = r.layers.street;
    const anim = ANIMS[`${breed}-walk`]!;
    const y = l.Y(Math.round(track.ground.y(x) * PPM) + a.lift);
    if ((!running && there >= 5) || x < want) this.frame(r, `${breed}-idle`, Math.floor(time * ANIMS[`${breed}-idle`]!.fps + a.seed), l.X(x * PPM), y, !running && t >= 7);
    else this.frame(r, `${breed}-walk`, Math.floor(((there + chased) * PPM * anim.frames) / (anim.stride ?? 14)), l.X(x * PPM), y, !running && t >= 7);
  }

  private frame(r: Renderer, family: string, i: number, x: number, y: number, flip: boolean): void {
    const n = ANIMS[family]?.frames ?? 0;
    if (!n) return;
    r.batch.sprite(this.atlas.get(`${family}-${mod(i, n)}`), x, y, flip);
  }
}

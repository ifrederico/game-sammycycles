import type { Atlas } from '../../art/Atlas.ts';
import { CITY } from '../../art/rideout/street/index.ts';
import { smoothstep } from '../../utils/Math.ts';
import { Rng } from '../../utils/Random.ts';
import { BEFORE, LIGHT, PAVEMENT, WALL_PX, type Course, type Front, type Section } from '../Contract.ts';
import { sized, type Sized } from './Sizes.ts';

/** Width of a cross street from house to house, in metres. */
export const CROSS = 15;
/** So many metres behind the finish the land ends, and the houses a little before it. */
export const RIVER = 96;
const QUAY = 14;
/** Metres between two houses that look the same, on different sides. */
const APART = 34;
/** Metres over which one section turns into the next. */
const BLEND = 110;

/** A house that stands somewhere. */
export interface House {
  z0: number;
  z1: number;
  back: number;
  height: number;
  front: Front | null;
  art: Sized | null;
  /** While it has no drawing. */
  color: number;
  seed: number;
  /** The wall that looks at us across a street ends here. */
  corner: boolean;
}

/** A lamp, a tree, somebody on the pavement. */
export interface Stand {
  z: number;
  /** Metres from the middle of the street. */
  x: number;
  up: number;
  px: number;
  art: readonly (Sized | null)[];
  /** Drawings are moments of one movement. */
  moves: boolean;
  flip: boolean;
  phase: number;
  over: boolean;
  /** Somebody who watches, or a row of them. */
  person: boolean;
  /** It reaches over the roadway, and so passes behind the display on its way out of the picture. */
  looms: boolean;
}

const DUMMY = [0x9c5a48, 0xb87a5c, 0x7a6f8c, 0xc49a6c, 0x8c8fa8, 0xa86a58];

/** Whether a drawing reaches out over the street like the arm of a traffic light, much further than to its other side. */
const arm = (a: Sized, left: boolean): boolean => (left ? a.ax : a.w - a.ax) > 2 * (left ? a.w - a.ax : a.ax);

/** Puts Manhattan up along the course, once for each ride: houses, crossings, everything on the pavement. */
export class Layout {
  /** Left and right, in the order one passes them. */
  readonly houses: readonly [House[], House[]] = [[], []];
  readonly stands: Stand[] = [];
  /** Middles of the crossings. */
  readonly crossings: number[] = [];
  private readonly atlas: Atlas;
  private sections: readonly Section[] = [];

  constructor(atlas: Atlas) {
    this.atlas = atlas;
  }

  /** Section at `z` as a number with a fraction: 1.25 is a quarter of the way from the second to the third. */
  at(z: number): number {
    const { sections } = this;
    let v = 0;
    for (let i = 1; i < sections.length; i++) v += smoothstep(-BLEND / 2, BLEND / 2, z - sections[i]!.from);
    return v;
  }

  /** `seed`: where on the avenue they are this evening. */
  build(course: Course, seed = 1): void {
    this.sections = course.sections;
    this.houses[0].length = this.houses[1].length = this.stands.length = this.crossings.length = 0;
    const rng = new Rng(seed);
    const end = course.length + RIVER - QUAY;
    course.sections.forEach((s, i) => {
      const from = i ? s.from : -BEFORE;
      const to = i + 1 < course.sections.length ? s.to : end;
      this.section(s, from, to, course, rng.fork(i));
    });
    this.stands.sort((a, b) => a.z - b.z);
  }

  private section(s: Section, from: number, to: number, course: Course, rng: Rng): void {
    const look = CITY[s.id];
    const cuts = [from];
    // The first crossing is where everybody waits, the last one keeps away from the next section.
    if (look.block > 0) {
      const first = s.from === 0 ? LIGHT.z + CROSS / 2 : s.from + look.block * 0.6;
      for (let z = first; z < Math.min(to - 40, course.length + 20); z += look.block) {
        cuts.push(z - CROSS / 2, z + CROSS / 2);
        this.crossings.push(z);
      }
    }
    cuts.push(to);
    // Somebody has thought about who stands beside whom. That holds from the other end as well, but only if both sides are turned round: rows that run
    // against each other meet somewhere.
    const round = rng.chance(0.5);
    for (const side of [0, 1] as const) {
      const fronts = (side ? look.right : look.left).filter((f) => this.atlas.has(f.name));
      if (round) fronts.reverse();
      const here = this.houses[side];
      const first = here.length;
      const start = rng.int(0, 99);
      let best: House[] = [];
      let least = Infinity;
      // Both sides have the same houses. On the right the round begins where they keep furthest away from their own kind across the street.
      for (let k = 0; k < (side ? Math.max(1, fronts.length) : 1) && least > 0; k++) {
        const row: House[] = [];
        let last = start + k;
        for (let i = 0; i < cuts.length; i += 2) last = this.row(row, fronts, cuts[i]!, cuts[i + 1]!, last, rng);
        const twins = side ? this.twins(row) : 0;
        if (twins < least) [best, least] = [row, twins];
      }
      here.push(...best);
      this.juts(here, first, side ? 1 : -1, course, rng);
    }
    const posts = this.stands.length;
    const people: number[] = [];
    for (const p of look.posts) {
      const sides = p.side === 'both' ? [-1, 1] : p.side === 'over' ? [0] : [p.side === 'left' ? -1 : 1];
      const art = p.names.map((n) => sized(this.atlas, n));
      if (!art.some((a) => a)) continue;
      const person = p.names[0]!.startsWith('ro-ped-');
      const crowd = p.names[0]!.startsWith('ro-crowd-');
      for (const side of sides) {
        for (let z = (p.at === undefined ? from + p.every / 2 : s.from + p.at); z < to; z += p.every || Infinity) {
          const at = z + (p.loose ?? 0) * (rng.next() - 0.5) * p.every;
          const flip = p.flip === true && side > 0;
          // Whatever stands on the pavement keeps off the cross streets.
          if (side && this.crossings.some((c) => Math.abs(c - at) < CROSS / 2 - 1.5)) continue;
          // Whoever has come to watch steps in front of the mailbox.
          if (person) people.push(this.stands.length);
          this.stands.push({
            z: at, x: side ? side * (course.half(at) + p.out) : p.out, up: p.up ?? 0, px: p.px, moves: p.frames !== undefined,
            art: p.frames ? art : [rng.pick(art)], flip, phase: rng.next(), over: side === 0, person: person || crowd, looms: !side || art.some((a) => a && arm(a, side > 0 !== flip)),
          });
        }
      }
    }
    for (const k of people) {
      const who = this.stands[k]!;
      const things = this.stands.filter((q, i) => i >= posts && !people.includes(i) && !q.over && q.up === 0 && q.x * who.x > 0 && q.z > who.z - 9 && q.z < who.z + 1).sort((a, b) => b.z - a.z);
      let { z } = who;
      for (const q of things) if (q.z > z - 6 && q.z < z + 0.5) z = q.z - 0.7;
      if (this.crossings.every((c) => Math.abs(c - z) > CROSS / 2 - 1.5)) who.z = z;
    }
  }

  /** How much too near these houses come to their own kind on the other side of the street: one sees about `APART` metres at a glance. */
  private twins(row: readonly House[]): number {
    let sum = 0;
    for (const a of row) for (const b of this.houses[0]) if (a.front && a.front.name === b.front?.name) sum += Math.max(0, APART - Math.max(a.z0 - b.z1, b.z0 - a.z1)) ** 2;
    return sum;
  }

  /** What belongs to a house and sticks out of it. */
  private juts(houses: readonly House[], first: number, side: -1 | 1, course: Course, rng: Rng): void {
    const met = new Map<string, number>();
    for (let i = first; i < houses.length; i++) {
      const h = houses[i]!;
      if (!h.front) continue;
      const count = met.get(h.front.name) ?? 0;
      met.set(h.front.name, count + 1);
      for (const j of h.front.juts ?? []) {
        if (j.nth && count % j.nth[1] !== j.nth[0]) continue;
        const art = j.names.map((n) => sized(this.atlas, n));
        if (!art.some((a) => a)) continue;
        const z = h.z0 + j.at;
        const flip = side > 0 && j.flip === true;
        // Lettering is never mirrored. On the right side it hangs from its other edge.
        const shift = side > 0 && !flip && art[0] ? art[0].w - 1 - 2 * art[0].ax : 0;
        this.stands.push({ z, x: side * (course.half(z) + PAVEMENT + h.back) - shift / j.px, up: j.up, px: j.px, art, moves: art.length > 1, flip, phase: rng.next(), over: false, person: false, looms: true });
      }
    }
  }

  /** Fills the space between two crossings with houses. They are made a little wider or narrower, so that the last one ends at the corner. */
  private row(into: House[], fronts: readonly Front[], from: number, to: number, last: number, rng: Rng): number {
    const list: House[] = [];
    let z = from;
    while (z < to - 0.01) {
      last++;
      const f = fronts.length ? fronts[last % fronts.length]! : null;
      const art = f && sized(this.atlas, f.name);
      const w = art ? art.w / WALL_PX : rng.range(8, 15);
      if (list.length && z + w * 0.5 > to) break;
      list.push({ z0: z, z1: z + w, back: f?.back ?? 0, height: art ? art.h / WALL_PX : rng.range(12, 26), front: f, art, color: rng.pick(DUMMY), seed: rng.int(1, 250), corner: false });
      z += w;
    }
    const k = (to - from) / (z - from);
    for (const h of list) {
      h.z0 = from + (h.z0 - from) * k;
      h.z1 = from + (h.z1 - from) * k;
      into.push(h);
    }
    if (list.length) list[0]!.corner = true;
    return last;
  }

  /** How far away the next crossing in either direction is: metres past its middle, negative before it. */
  cross(z: number, hint: number): number {
    const { crossings } = this;
    let i = hint;
    while (i + 1 < crossings.length && Math.abs(crossings[i + 1]! - z) < Math.abs(crossings[i]! - z)) i++;
    while (i > 0 && Math.abs(crossings[i - 1]! - z) < Math.abs(crossings[i]! - z)) i--;
    return i;
  }
}

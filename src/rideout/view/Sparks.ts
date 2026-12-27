import { C } from '../../art/Palette.ts';
import { clamp01 } from '../../utils/Math.ts';
import { PX, type Happening, type Rider, type RiderId, type Scene, type WeaponId } from '../Contract.ts';
import type { Flecks } from './Flecks.ts';
import type { Lens } from './Lens.ts';
import type { Movers } from './Movers.ts';
import type { Stage } from './Stage.ts';

const MOTES = [0xfff3d9, 0xf4e5c3] as const;
const BRIGHT = [0xfff3d9, 0xffffff, 0xffe9a8] as const;
/** Paper strips at a party. */
const PARTY = [C.pink, C.taxi, C.cyan, 0x93dc9c, 0xff8f4a, 0xa98bea];
const DROPS = [0x91c4d7, 0xd8f0f4, 0x68d3d5] as const;
/** What wheels throw up after the rain, and how many drops a second. */
const MIST = [0xc3cfda, 0xe4ecf2] as const;
const SPRAY = 70;
/** Darker than the light parts of the road. */
const DUST = [0x8d7d78, 0x74686c, 0xa08f86] as const;
const LEAVES = [0xe0b34a, 0xd98a3d, 0x64865b, 0xb8543a] as const;
const FOAM = [0xef709d, 0xffa8c4] as const;
/** Sugar and jam. */
const JAM = [0xfffbe8, 0xffffff, 0xd8304c] as const;
/** Torn newspaper, and torn umbrella. */
const PRINT = [0xfff6e6, 0xe4dccf, 0xb8b4c4] as const;
const CLOTH = [C.pink, 0xa98bea, 0x8a5fd0] as const;

/** Metres from the middle of the head of whoever is struck to the star behind it: towards where the blow comes from, and down to the shoulder. For Sammy it stands further out, as his helmet is what one looks at. */
const STAR = { aside: 0.2, down: 0.16, sammy: 0.42 } as const;

/** What flies about when something happens, and what rushes past because he is fast. */
export class Sparks {
  private readonly flecks: Flecks;
  private readonly movers: Movers;
  private readonly fx: Movers['fx'];
  /** Next speck on its way to the camera, next leaf, next scrap of a party. */
  private speck = 0;
  private leaf = 0;
  private party = 0;
  private wake = 0;
  private spray = 0;
  /** Seconds he has been pushing. */
  private push = 0;
  /** And who else is pushing. */
  private readonly pushing = new Set<string>();

  constructor(flecks: Flecks, movers: Movers) {
    this.flecks = flecks;
    this.movers = movers;
    this.fx = movers.fx;
  }

  clear(): void {
    this.speck = this.leaf = this.party = this.wake = this.spray = this.push = 0;
    this.pushing.clear();
  }

  private static find(scene: Scene, id: RiderId): Rider {
    if (id === 'sammy') return scene.sammy;
    for (const r of scene.rivals) if (r.id === id) return r;
    return scene.sammy;
  }

  /** Something new in somebody's hand. */
  shine(n: number, x: number, y: number, { z, v }: Rider): void {
    this.flecks.emit(n, { x, y, z: z - 0.1, vz: v, vy: 0.4, jitter: 0.9, life: 0.24, art: this.fx.spark, play: 'once', big: 1.4, glow: 1 });
  }

  react(h: Happening, scene: Scene, lens: Lens): void {
    const { flecks, fx } = this;
    const { sammy } = scene;
    switch (h.kind) {
      case 'hit': {
        const by = Sparks.find(scene, h.by);
        const who = Sparks.find(scene, h.who);
        // The star belongs to whoever is struck, wherever he is thrown: it shines out from behind his head, on the side the blow comes from. Behind both of them, so that neither
        // the weapon nor a face is covered. It is there at full size at once, as long as the blow holds the picture.
        const star = (): { x: number; y: number; z: number } => {
          const head = this.movers.head(who);
          const k = head.k * PX;
          return lens.behind(head.x - h.side * (who === sammy ? STAR.sammy : STAR.aside) * k, head.y + STAR.down * k, Math.max(who.z, by.z) + 0.2);
        };
        const { x, y, z } = star();
        // The large one is his. What the others settle among themselves should not look like his doing. And whoever slides into the next one does that because of him: it is the
        // largest, as it is seen from further away.
        flecks.emit(1, { x, y, z, with: star, life: 0.2, from: 0.34, art: h.weapon === 'fish' ? fx.slap : fx.thump, play: 'once', big: by.act === 'fall' ? 1.9 : who === sammy || by === sammy ? 1.5 : 1 });
        // Everybody rides on, so whatever flies off flies on for a while, too.
        this.scraps(h.weapon, x, y, z - 0.05, who.v, h.side);
        break;
      }
      case 'splash':
        flecks.emit(1, { x: h.x, y: 0.6, z: h.z - 0.1, vz: sammy.v * 0.8, life: 0.34, art: fx.splash, play: 'once', big: 0.9 });
        // Drops small and pale, and gone at once: large ones with a dark edge that lie behind him look like something to go back for.
        flecks.emit(34, { x: h.x, y: 0.2, z: h.z, vz: sammy.v * 0.82, vy: 2.7, jitter: 2, life: 0.38, gravity: 12, size: 0.045, end: 0.4, colors: DROPS, alpha: 0.85, glow: 0.25 });
        break;
      case 'fall': {
        const v = Sparks.find(scene, h.who).v;
        flecks.emit(4, { x: h.x, y: 0.15, z: h.z, vz: v * 0.6, jitter: 1.1, spread: 0.3, life: 0.5, drag: 2, art: fx.dust, play: 'once', big: 0.9 });
        break;
      }
      case 'bump': {
        // Metal gives way to nobody: all of it stays where the two of them have met, at the pace of the car and not at his.
        const vz = h.v ?? 0;
        // When it throws Sammy off, the star shines out between him and the car, and so far that all of him is seen against it.
        if (h.crash) flecks.emit(1, { x: h.x, y: 1.05, z: h.z + 0.1, vz, life: 0.22, from: 0.34, art: fx.thump, play: 'once', big: 2.4 });
        else flecks.emit(1, { x: h.x, y: 0.9, z: h.z - 0.1, vz, life: 0.22, from: 0.34, art: fx.thump, play: 'once', big: h.who === 'sammy' ? 1.5 : 1 });
        flecks.emit(h.crash ? 10 : 6, { x: h.x, y: 0.3, z: h.z, vz, jitter: h.crash ? 2.2 : 1.4, life: 0.5, drag: 2, art: fx.dust, play: 'once' });
        break;
      }
      case 'rev': {
        // The back wheel turns on the spot and throws it at us.
        const { x, z } = Sparks.find(scene, h.who);
        flecks.emit(6, { x, y: 0.08, z: z - 0.12, vz: -1.8, vy: 0.35, jitter: 0.8, spread: 0.1, life: 0.5, drag: 2, art: fx.dust, play: 'once', big: 0.6 });
        break;
      }
      case 'land':
        flecks.emit(12, { x: sammy.x, y: 0.05, z: sammy.z - 0.1, vz: sammy.v * 0.88, vy: 0.6, jitter: 1.7, life: 0.26, drag: 2, size: 0.06, end: 1.6, colors: DUST, alpha: 0.7 });
        break;
      case 'snatch': {
        // Out of Sammy's hand into one between the two of them.
        const who = Sparks.find(scene, h.who);
        this.shine(7, who.x + (sammy.x > who.x ? 0.4 : -0.4), who.y + 1.3, who);
        break;
      }
      case 'broke':
        this.scraps(h.weapon, sammy.x + 0.5, sammy.y + 1.6, sammy.z, sammy.v, 1);
        this.scraps(h.weapon, sammy.x + 0.5, sammy.y + 1.6, sammy.z, sammy.v, -1);
        break;
      case 'catch': {
        const who = Sparks.find(scene, h.who);
        flecks.emit(5, { x: who.x, y: who.y + 1.8, z: who.z - 0.1, vz: who.v, vy: 1.1, jitter: 0.7, life: 0.9, drag: 0.4, art: fx.heart, play: 'loop', big: 1.3 });
        break;
      }
      case 'crumbs':
        // Far ahead, and over quickly: what is left of it is as large as it was, or nobody would see where it came down.
        flecks.emit(14, { x: h.x, y: Math.max(0.2, h.y), z: h.z - 0.1, vz: sammy.v * 0.8, vy: 2.8, jitter: 5, life: 0.65, gravity: 10, art: fx.crumb, play: 'one', big: 3 });
        flecks.emit(12, { x: h.x, y: Math.max(0.2, h.y), z: h.z - 0.1, vz: sammy.v * 0.8, vy: 2.8, jitter: 5, life: 0.6, gravity: 10, size: 0.17, colors: JAM });
        break;
      case 'block':
        this.party = 1.4;
        break;
      case 'finish':
        this.party = 6;
        break;
      default:
    }
  }

  /** Dust behind his back wheel. `much`: a small cloud instead of a trace. */
  private dust(r: Rider, n: number, much: boolean): void {
    this.flecks.emit(n, { x: r.x, y: 0.04, z: r.z - 0.06, vy: 0.5, vz: r.v * 0.86, spread: much ? 0.14 : 0.07, jitter: much ? 1.2 : 0.8, life: much ? 0.28 : 0.2, drag: 1.5, size: much ? 0.075 : 0.05, end: 1.7, colors: DUST, alpha: 0.6 });
  }

  /** A drop or two behind somebody's back wheel. */
  private veil({ x, y, z, v, act }: Rider, from: number, n: number): void {
    if (y > 0.05 || v < 6 || act === 'fall' || act === 'sit' || z < from + 2.5 || z > from + 24) return;
    this.flecks.emit(n * clamp01(v / 16), { x, y: 0.05, z: z - 0.15, vy: 0.8, vz: v * 0.8, spread: 0.05, jitter: 0.45, life: 0.3, gravity: 3, drag: 1, size: 0.03, end: 2.2, colors: MIST, alpha: 0.4 });
  }

  /**
   * What flies off a weapon that hits, something else for each of them. It is out at the rays of the star already in the very picture of the
   * blow: that one stands still for a moment, and a heap of bits in one spot would look like nothing. Before the star, but never before a face.
   */
  private scraps(w: WeaponId | null, x: number, y: number, z: number, v: number, side: -1 | 1): void {
    const { flecks, fx } = this;
    const off = { x, y, z, vx: side * 1.2, vy: 2.6, vz: v, ahead: 0.17, drag: 1.2 };
    if (w === 'bread') flecks.emit(13, { ...off, jitter: 4, life: 0.75, gravity: 11, art: fx.crumb, play: 'one', big: 1.3 });
    else if (w === 'linzer') {
      flecks.emit(5, { ...off, jitter: 3.6, life: 0.7, gravity: 11, art: fx.crumb, play: 'one' });
      flecks.emit(12, { ...off, jitter: 4.2, life: 0.6, gravity: 9, size: 0.06, colors: JAM });
    } else if (w === 'paper') {
      flecks.emit(4, { ...off, vz: v * 0.92, jitter: 3.6, life: 0.85, gravity: 5, drag: 2, big: 1.2, art: fx.sheet, play: 'loop' });
      flecks.emit(7, { ...off, jitter: 4.4, life: 0.6, gravity: 5, drag: 2, big: 1.3, art: fx.confetti, play: 'loop', colors: PRINT });
    } else if (w === 'fish') {
      flecks.emit(9, { ...off, jitter: 4.2, life: 0.6, gravity: 11, art: fx.scale, play: 'one', big: 1.8 });
      flecks.emit(9, { ...off, jitter: 4.4, life: 0.5, gravity: 13, art: fx.drop, play: 'one', big: 1.3 });
    } else if (w === 'noodle') flecks.emit(14, { ...off, jitter: 4.4, life: 0.65, gravity: 7, size: 0.08, colors: FOAM });
    else if (w === 'umbrella') flecks.emit(12, { ...off, jitter: 4.2, life: 0.75, gravity: 5, drag: 2, big: 2, art: fx.confetti, play: 'loop', colors: CLOTH });
    else if (w === 'balloon') flecks.emit(8, { ...off, jitter: 4.4, life: 0.55, gravity: 13, art: fx.drop, play: 'one', big: 1.5 });
  }

  /** Goes on all the time. `x`: where the camera is across the street. */
  stir(scene: Scene, s: Stage, x: number, dt: number): void {
    const { flecks, fx } = this;
    const { sammy, course } = scene;
    const { lens } = s;
    // Specks in the air show how fast he is, most of all while he boosts.
    // Half as many where leaves come down or the signs shine: there is enough in the air.
    const full = sammy.z > course.sections[1]!.from && sammy.z < course.sections[2]!.to ? 0.5 : 1;
    this.speck -= dt * clamp01((sammy.v - 9) / 10) * (sammy.boosting && !s.calm ? 90 : 16) * full;
    for (; this.speck < 0; this.speck++) {
      const side = flecks.rnd() < 0.5 ? -1 : 1;
      // Never in the middle, where one has to see something.
      const at = x + side * (3 + flecks.rnd() * 6);
      const [y, z] = [0.3 + flecks.rnd() * 6, lens.z + 15 + flecks.rnd() * 26];
      if (sammy.boosting) flecks.emit(1, { x: at, y, z, life: 2.4, size: 0.045, colors: BRIGHT, alpha: 0.75, glow: 0.7, streak: 0.075 });
      else flecks.emit(1, { x: at, y, z, life: 2.4, size: 0.03, colors: MOTES, alpha: 0.5, glow: 0.5, streak: 0.02 });
    }
    // Leaves come down along the park.
    const park = sammy.z > course.sections[1]!.from - 20 && sammy.z < course.sections[1]!.to - 30;
    if (park) this.leaf -= dt * 7;
    for (; this.leaf < 0; this.leaf++) {
      flecks.emit(1, { x: lens.x - 7 + flecks.rnd() * 12, y: 2 + flecks.rnd() * 5, z: lens.z + 14 + flecks.rnd() * 34, vx: 0.8, vy: -0.9, jitter: 0.7, life: 3.4, size: 0.12, colors: LEAVES });
    }
    // The wheel throws up a little dust, but only for a reason: as he sets off, as he starts to push, and when he throws the bike around.
    this.push = sammy.boosting ? this.push + dt : 0;
    // A push is worth a small cloud: one has to see that it has worked.
    const pushes = this.push > 0 && this.push < 0.4;
    const why = (scene.t > 0 && scene.t < 0.9) || pushes || Math.abs(sammy.lean) > 0.75;
    if (why && sammy.y < 0.05 && sammy.v > 1 && sammy.act !== 'fall' && sammy.act !== 'sit') this.wake -= dt * (pushes ? 120 : 40);
    for (; this.wake < 0; this.wake++) this.dust(sammy, 1, pushes);
    // One puff for anybody else who starts to push within sight: there somebody is after something.
    for (const r of scene.rivals) {
      if (!r.boosting) this.pushing.delete(r.id);
      else if (!this.pushing.has(r.id)) {
        this.pushing.add(r.id);
        const d = r.z - lens.z;
        if (d > 3 && d < 26 && r.y < 0.05) this.dust(r, 12, true);
      }
    }
    // After the rain every wheel draws a fine veil of water behind it, thin enough to see the road through it.
    if (s.wet) {
      this.spray -= dt * SPRAY;
      for (; this.spray < 0; this.spray++) {
        this.veil(sammy, lens.z, 1);
        for (const r of scene.rivals) this.veil(r, lens.z, 0.4);
      }
    }
    // Paper rain, thrown out of the windows, for the whole block and at the end.
    if (this.party > 0) {
      this.party -= dt;
      flecks.emit(dt * 60, { x: lens.x, y: 4.5 + flecks.rnd() * 2, z: lens.z + 7 + flecks.rnd() * 22, vz: sammy.v * 0.45, vy: -1.4, jitter: 1.4, spread: 3, life: 1.9, drag: 0.3, gravity: 0.8, art: fx.confetti, play: 'loop', big: 1.3, colors: PARTY });
    }
  }
}

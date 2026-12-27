import { C } from '../art/Palette.ts';
import type { CrashCause, Landing, RidePose } from '../physics/BicyclePhysics.ts';
import { PPM } from './GameConfig.ts';
import { BIKE } from '../physics/PhysicsConfig.ts';
import type { LoopTrack, Platform } from '../physics/TerrainPhysics.ts';
import type { SammyAnimator } from '../player/Animation.ts';
import type { Leap } from '../player/Leap.ts';
import { Plunge } from '../player/Plunge.ts';
import type { CameraRig } from '../rendering/Camera.ts';
import type { Particles } from '../rendering/Particles.ts';
import type { Audio } from '../systems/Audio.ts';
import type { Progression } from '../systems/Progression.ts';
import type { HUD } from '../ui/HUD.ts';
import { grouped } from '../ui/Ui.ts';
import { STAGES } from '../world/Stages.ts';
import type { Pickup } from '../world/Track.ts';
import type { World } from '../world/World.ts';
import { clamp, clamp01 } from '../utils/Math.ts';
import type { Session, SessionListener } from './Session.ts';
import { whyFell } from './Falls.ts';

const CONFETTI = [C.red, C.taxi, C.mint, C.cyan, C.pink, C.paper];

/** What a landing does to the picture at least, and how much of its weight comes on top. */
const DIP = { perfect: [0.1, 0.2], good: [0.14, 0.36], ok: [0.34, 0.36], poor: [0.4, 0.3] } as const;
/** The rings on the road, one for each hill he has flown over: colour, and art pixels from the middle to the rim. */
const RINGS = [[0xfff3d6, 30], [C.taxi, 42], [0xff9a4a, 54]] as const;
const DUST = 0xd8cfc0;

/** So close to going over (0..1) that getting out of it is worth something. */
const SAVED = 0.6;
/** A loop of light that goes round all of him has its middle here. */
const HIM = { x: 0, y: 0.35 } as const;

export interface Stagehands {
  session: Session;
  audio: Audio;
  particles: Particles;
  camera: CameraRig;
  animator: SammyAnimator;
  hud: HUD;
  world: World;
  progress: Progression;
  /** Sammy as he is shown, and his way back onto the road after a fall. */
  readonly pose: RidePose;
  readonly leap: Leap;
  say(text: string): void;
  over(): void;
  /** False on the title screen, where Sammy rides without a word. */
  live(): boolean;
  /** A short vibration, where the device has one: milliseconds on, off, on … */
  buzz(...pattern: number[]): void;
  calm(): boolean;
}

/** Everything that happens on the road, translated into sparks, sound and short words. */
export class Effects implements SessionListener {
  private readonly g: Stagehands;
  private starRun = 0;
  private starAt = -9;
  private trailBank = 0;
  /** The side route that was named last, and where it ended. */
  private route = '';
  private routeEnd = 0;
  /** Whether the button was down a frame ago, in the air, and at all. */
  private tucked = false;
  private held = false;
  /** Fives of metres on one wheel that have clicked by. */
  private fives = 0;
  /** How close he has been to going over since he was last safe, and seconds until the bicycle rattles again. */
  private scare = 0;
  private rattleIn = 0;
  /** Seconds until a helmet that has come back hangs in its place. */
  private helmetIn = 0;
  /** Seconds for which his back tyre still draws a line of light on the road after a perfect landing. */
  private shine = 0;
  /** Off one wheel, he has hit the road already. */
  private landed = false;
  /** Why he fell the last time. The results say it. */
  fell = '';
  /** He is in the lake. */
  private wet = false;
  /** The hole that has swallowed him. */
  readonly plunge = new Plunge();
  /** What this ride has given a name already. The next time, sound and sparks say it. */
  private readonly named = new Set<string>();

  constructor(g: Stagehands) {
    this.g = g;
  }

  /** A new ride, with a clock that starts at nothing. */
  reset(): void {
    this.starRun = 0;
    this.starAt = -9;
    this.route = '';
    this.fives = this.scare = this.rattleIn = this.shine = this.helmetIn = 0;
    this.named.clear();
    this.plunge.reset();
  }

  /** The first time in a ride. */
  private first(what: string): boolean {
    const { size } = this.named;
    return this.named.add(what).size > size;
  }

  private get x(): number {
    return this.g.session.bike.cx;
  }

  /** Fast, the picture opens and everything in it gets smaller. An answer has to be seen at any speed, so most of that is made up for. */
  private get lens(): number {
    return clamp(this.g.camera.zoom, 1, 2.7) ** 0.8;
  }

  /** It hangs behind him for a moment. Dust that stayed where it is would be out of the picture before anybody has seen it. */
  private dust(n: number, power: number, color = DUST): void {
    const { bike } = this.g.session;
    const { particles } = this.g;
    particles.emit(n * 0.5, {
      x: this.tyreX(false), y: this.tyreY(false) + 0.12, vx: bike.vx * 0.55 - 1, vy: 1.2 + power * 0.8, jx: 2.2 + power, jy: 1, life: 0.42, gravity: 3, drag: 3, frames: particles.family('puff'), color, road: true,
    });
    particles.emit(n * 0.5, {
      x: this.tyreX(true), y: this.tyreY(true) + 0.1, vx: bike.vx * 0.55, vy: 1.6 + power, jx: 2.6, jy: 1.2, life: 0.35, gravity: 9, size: 2, shrink: true, color, road: true,
    });
  }

  /** Where a tyre meets the road: under the axle one can see, which is a little further out than the one the physics ride. */
  private tyreX(front: boolean): number {
    const { cx, angle } = this.g.session.bike;
    return cx + (front ? BIKE.axleX : -BIKE.axleX) * Math.cos(angle) + (BIKE.comHeight - BIKE.axleY) * Math.sin(angle);
  }

  private tyreY(front: boolean): number {
    const { cy, angle } = this.g.session.bike;
    return cy + (front ? BIKE.axleX : -BIKE.axleX) * Math.sin(angle) - (BIKE.comHeight - BIKE.axleY) * Math.cos(angle) - BIKE.axleY;
  }

  onTakeoff(): void {
    const { bike } = this.g.session;
    if (!this.g.live()) return;
    const k = clamp01((bike.speed - 7) / 18);
    if (bike.vy > 2.5) this.g.audio.play('launch', 0.4 + k * 0.7, 0.92 + k * 0.16);
    this.dust(3 + k * 4, k);
  }

  onHop(strength: number): void {
    if (this.g.live()) this.g.audio.play('hop', 0.5 + strength * 0.5);
  }

  onLand(l: Landing, streak: number, raised: boolean, hills: number): void {
    const { audio, camera, particles, animator, hud, world, session } = this.g;
    const live = this.g.live();
    const { bike } = session;
    const heavy = clamp01((l.impact - 1.5) / 12);
    const [least, more] = DIP[l.quality];
    camera.dip(least + more * heavy);
    if (live) audio.land(l, streak, raised, hills);
    if (l.airtime > 1 && l.quality !== 'poor') world.props.cheer(l.x + 6, 1.8);
    const flips = Math.abs(l.flips);
    const over = flips > 0 ? 0 : Math.min(hills, RINGS.length);

    if (l.quality === 'perfect') {
      animator.smile(1.1);
      const { lens } = this;
      // Sparks that fly along with him, thrown up from both tyres and falling back, and a line of light under the back one. Little hops get next to nothing.
      const big = clamp01((l.airtime - 0.35) / 0.65);
      for (const front of [false, true]) {
        particles.emit(2 + 3 * big + 2 * over, {
          x: this.tyreX(front), y: this.tyreY(front) + 0.12, vx: bike.vx * 0.76, vy: bike.vy * 0.76 + (3 + 2.4 * big) * lens, jx: 3.2 * lens, jy: 2.2 * lens, life: 0.4 + 0.18 * big, gravity: 15 * lens, size: 2.4 * lens, shrink: true, road: true,
          color: front ? C.paper : C.taxi, glow: 0.9, front: false,
        });
      }
      // A flip has its loop of light, and needs no line on the road as well.
      this.shine = flips > 0 ? 0 : 0.1 + 0.14 * big + 0.08 * over;
      if (!live) return;
      this.g.buzz(streak >= 4 ? 16 : 10);
      // A word for every step of a row, and for the first one of a ride. In between, the chime and the pips are applause enough.
      const word = streak >= 10 ? (streak % 5 === 0 ? 'UNSTOPPABLE!' : '') : ['', this.first('perfect') ? 'PERFECT!' : '', '', '', 'NICE!', '', 'ON A ROLL!'][streak];
      if (word) hud.shout(word, streak >= 6 ? C.taxi : streak >= 2 ? C.mint : C.paper, raised && streak >= 4);
    } else {
      if (l.quality === 'ok') this.thump();
      else this.dust(l.quality === 'poor' ? 12 : 4 + heavy * 5, l.quality === 'poor' ? 1 : heavy);
      if (l.quality === 'poor') {
        if (live) this.g.buzz(28);
        // It must not feel like running into something.
        camera.shake(0.16 + heavy * 0.16);
        particles.emit(7, { x: l.x, y: l.y + 0.2, vx: bike.vx * 0.3, vy: 3, jx: 4, jy: 2, life: 0.45, gravity: 14, size: 2, shrink: true, color: C.red, front: false });
        // Nobody needs to be told off for every one of them.
        if (live && this.first('rough')) hud.shout('ROUGH LANDING', C.peach, false, 1.2);
      }
    }
    // Only just is nothing to be proud of.
    const proud = l.quality === 'perfect' || l.quality === 'good';
    if (proud) this.rings(l, over);
    if (!live) return;
    if (over > 1 && proud) animator.celebrate(over > 2 ? 1.1 : 0.6, over > 2 ? 'pump' : 'fist');
    if (l.flips !== 0 && l.quality !== 'poor') {
      const n = flips;
      const kind = l.flips > 0 ? 'BACKFLIP' : 'FRONTFLIP';
      audio.play(n > 1 ? 'trick-double' : 'trick');
      hud.shout(n > 2 ? `${n}× ${kind}!` : n > 1 ? `DOUBLE ${kind}!` : `${kind}!`, C.cyan, n > 1, 1.2, 3);
      animator.celebrate(n > 1 ? 1 : 0.8, n > 1 ? 'hands' : 'lasso');
      // His wheels have drawn the turn into the air already. Paper is for more than one.
      if (n > 1) this.confetti(16 * n, l.x - 0.6, l.y + 1.6);
    } else if (l.quality !== 'poor' && (hills > 2 || (hills > 0 && this.first(`${hills} hills`)))) {
      // One hill or two are what a good ride is made of. That needs a name only once.
      hud.shout(hills > 1 ? `${hills} HILLS IN ONE!` : 'OVER THE TOP!', C.sky, hills > 2, 1.1, 2);
    }
  }

  /**
   * They open on the road where he touches down and run along behind him: a thin one for a clean landing, and a bright one for each hill he has left out. Where the boost shot
   * him off the ramp they are as blue as its fire: such a landing counts twice.
   */
  private rings(l: Landing, over: number): void {
    const clean = l.quality === 'perfect';
    if (over === 0 && (!clean || l.airtime < 0.5 || l.flips !== 0)) return;
    const { rings } = this.g.particles;
    const { lens } = this;
    const { bike: { vx }, shot } = this.g.session;
    for (let i = 0; i < Math.max(1, over); i++) {
      const [color, size] = RINGS[i]!;
      rings.open({ x: this.x, vx: vx * 0.72, size: (over ? size : 24) * lens, thick: over ? 2 : 1, life: 0.42 + 0.05 * i, wait: 0.075 * i, color: !clean ? RINGS[0][0] : shot ? C.cyan : color });
    }
  }

  /** Only just: he comes down like a sack. The road gives out low, dull dust to both sides and nothing flies. */
  private thump(): void {
    const { particles } = this.g;
    const { bike } = this.g.session;
    const { lens } = this;
    for (const front of [false, true]) {
      particles.emit(4 + 2 * lens, {
        x: this.tyreX(front), y: this.tyreY(front) + 0.15, vx: bike.vx * 0.62, vy: bike.vy * 0.62 + 0.8 * lens, jx: 3.6 * lens, jy: 0.4 * lens, life: 0.55, gravity: 0.6, drag: 3, frames: particles.family('puff'), color: 0xa8937c, road: true,
      });
      particles.emit(3, {
        x: this.tyreX(front), y: this.tyreY(front) + 0.1, vx: bike.vx * 0.7, vy: bike.vy * 0.7 + 2 * lens, jx: 2 * lens, jy: 0.8 * lens, life: 0.4, gravity: 16 * lens, size: 2 * lens, shrink: true, color: 0x6f5c4d, road: true,
      });
    }
  }

  /** The button goes down on the road. The tyres bite, and a breath of dust stays behind: he does it all the time, so it is no more than that. */
  private bite(): void {
    const { particles } = this.g;
    const { bike } = this.g.session;
    const { lens } = this;
    const k = clamp01(bike.speed / 24);
    if (this.g.live()) this.g.audio.play('bite', 0.6 + 0.4 * k);
    particles.emit(2 + k, {
      x: this.tyreX(false) - 0.2, y: this.tyreY(false) + 0.12, vx: bike.vx * 0.5 - 1, vy: 0.9 * lens, jx: 1.4 * lens, jy: 0.4, life: 0.34, gravity: 1, drag: 3, frames: particles.family('puff'), color: DUST, road: true,
    });
    for (const front of [false, true]) {
      particles.emit(2 + 2 * k, {
        x: this.tyreX(front), y: this.tyreY(front) + 0.08, vx: bike.vx * 0.55, vy: 1.7 * lens, jx: 1.8 * lens, jy: 0.7 * lens, life: 0.28, gravity: 12 * lens, size: 1.8 * lens, shrink: true, color: 0xe9ddc6, road: true,
      });
    }
  }

  /** He let go right at the bottom and pushes off with the hill: all of him stretches, and one stroke of light leaves the back wheel. */
  onPush(strength: number): void {
    if (this.g.live()) this.g.audio.push(strength);
    this.g.animator.bound(strength);
    this.g.particles.rings.push.start(strength, this.lens);
  }

  onComboLost(streak: number): void {
    if (!this.g.live()) return;
    if (streak >= 3) this.g.audio.play('combo-lost', Math.min(1, 0.5 + streak * 0.06));
  }

  onBounce(p: Platform): void {
    const { audio, particles, camera } = this.g;
    const { bike } = this.g.session;
    camera.dip(0.35);
    particles.emit(6, { x: bike.cx, y: bike.cy - 1, vx: bike.vx * 0.4, vy: 3, jx: 4, jy: 2, life: 0.45, frames: particles.family('spark'), glow: 1, front: false });
    if (!this.g.live()) return;
    this.g.buzz(14);
    audio.play('boing');
    if (p.kind === 'taxi') {
      audio.play('thud-taxi', 0.7);
      audio.play('honk', 0.7);
    }
  }

  onPickup(p: Pickup): void {
    const { audio, hud, particles, session, progress, animator } = this.g;
    if (p.kind === 'star') {
      const now = session.time;
      this.starRun = now - this.starAt < 0.8 ? Math.min(8, this.starRun + 1) : 1;
      this.starAt = now;
      particles.emit(3, { x: p.x, y: p.y, vx: session.bike.vx * 0.35, vy: 1.5, jx: 3, jy: 3, life: 0.35, size: 2, shrink: true, color: C.taxi, glow: 0.9 });
      if (this.g.live()) audio.star(this.starRun);
      return;
    }
    particles.emit(8, { x: p.x, y: p.y, vx: session.bike.vx * 0.35, vy: 2, jx: 4, jy: 3.4, life: 0.5, frames: particles.family('spark'), glow: 1 });
    if (!this.g.live()) return;
    if (p.kind === 'coffee') {
      audio.play('coffee');
      hud.flashBoost();
    } else if (p.kind === 'pizza') {
      audio.play('pizza');
      particles.emit(2, { x: p.x, y: p.y + 0.5, vx: 3, vy: 3, jx: 1, jy: 1, life: 0.9, gravity: 4, frames: particles.family('heart'), glow: 1 });
    } else if (p.kind === 'bell') {
      audio.play('bell-golden');
      hud.shout('GOLDEN BELL!', C.taxi, true, 1.5, 4);
      animator.celebrate(1);
      this.confetti(26, p.x, p.y);
    } else {
      audio.play('postcard');
      const fresh = progress.postcard(p.data);
      if (fresh) hud.say('NEW POSTCARD', 'icon-postcard');
      this.confetti(fresh ? 22 : 8, p.x, p.y);
      this.g.say(`Postcard found: ${STAGES[p.data]!.name}`);
    }
  }

  /** A wheel leaves the road because he leans, or comes down on it again. */
  onWheel(front: boolean, up: boolean, force: number): void {
    const { audio, camera, particles } = this.g;
    const { bike } = this.g.session;
    this.fives = 0;
    const x = this.tyreX(front);
    const y = this.tyreY(front) + 0.1;
    if (up) {
      // The other tyre takes all of the weight and scrubs a little rubber off.
      particles.emit(4, { x: this.tyreX(!front), y, vx: bike.vx * 0.3 - 2, vy: 1.6, jx: 1.4, jy: 0.8, life: 0.34, gravity: 3, drag: 3, frames: particles.family('puff'), color: 0xd8cfc0 });
      if (this.g.live()) audio.play('wheel-up', 0.9, front ? 1 : 1.12);
      return;
    }
    const hard = clamp01((force - 3) / 14);
    camera.dip(0.08 + hard * 0.2);
    particles.emit(3 + hard * 6, { x, y, vx: bike.vx * 0.4, vy: 1.5 + hard * 1.6, jx: 2.4, jy: 1, life: 0.32, gravity: 9, size: 2, shrink: true, color: 0xd8cfc0 });
    if (this.g.live()) audio.play('wheel-down', 0.35 + hard * 0.65, front ? 1 : 0.92);
  }

  /** In a fall. Sammy's first meeting with the road is the one that hurts; after that he only skips over it, and the bicycle clatters. */
  onThud(sammy: boolean, force: number): void {
    const { audio, camera, particles, session } = this.g;
    const { tumble, vx } = session.bike;
    const first = sammy && !this.landed;
    const hard = clamp01(force / 9);
    const x = sammy ? tumble.x : tumble.bikeX;
    const y = (sammy ? tumble.y : tumble.bikeY) - 0.8;
    particles.emit(first ? 9 : 2 + 3 * hard, { x: x - 0.7, y, vx: vx * 0.35, vy: 1 + 1.6 * hard, jx: 3, jy: 1, life: 0.5, gravity: 2, drag: 3, frames: particles.family('puff'), color: 0xd8cfc0 });
    if (first) {
      this.landed = true;
      camera.shake(0.7);
      particles.emit(9, { x, y: y + 0.3, vx: vx * 0.4, vy: 5, jx: 5, jy: 3, life: 0.7, gravity: 18, size: 3, shrink: true, color: C.taxi, floor: y, front: false });
    } else camera.shake(0.12 * hard);
    if (!this.g.live()) return;
    if (first) {
      this.g.buzz(45, 40, 70);
      audio.play('crash');
      audio.play('bonk', 0.6, 0.85);
    } else if (sammy) audio.play('land-soft', 0.4 + 0.5 * hard, 0.85);
    else audio.play('clatter', 0.35 + 0.65 * hard, 0.9);
  }

  /** Up over the edge by a whisker. It costs speed, but nothing worse. */
  onLedge(): void {
    this.g.camera.shake(0.08);
    if (!this.g.live()) return;
    this.g.audio.play('scramble', 0.9);
    this.g.hud.shout('CAUGHT THE EDGE', C.peach, false, 0.95, 2);
  }

  onCrash(cause: CrashCause): void {
    const { audio, camera, particles, session } = this.g;
    const { bike } = session;
    // Off one wheel he is still in the air at this moment. The rest comes when he hits the road, and at full speed: there is enough to see.
    const thrown = cause === 'back' || cause === 'over';
    // A hole has swallowed him without a knock: it answers as soon as he is out of sight.
    const sinks = cause === 'fall' && !session.track.ground.find(bike.cx).lake;
    this.landed = !thrown;
    this.scare = 0;
    this.fell = whyFell(cause, session);
    if (!thrown && !sinks) {
      camera.shake(0.95);
      // Nothing but water flies up from a lake, not even off its far bank.
      if (!session.track.ground.find(bike.cx).lake) {
        this.dust(18, 1.4);
        particles.emit(14, { x: bike.cx, y: bike.cy, vx: bike.vx * 0.4, vy: 5, jx: 6, jy: 4, life: 0.8, gravity: 18, size: 3, shrink: true, color: C.taxi, floor: bike.cy - 1, front: false });
        particles.emit(5, { x: bike.cx, y: bike.cy + 0.6, vx: bike.vx * 0.2, vy: 4, jx: 3, jy: 2, life: 1, gravity: 4, frames: particles.family('spark'), glow: 1, front: false });
      }
    }
    if (!this.g.live()) return;
    this.g.hud.unsay();
    if (thrown) audio.play(cause === 'back' ? 'scramble' : 'launch', 0.9, 1.15);
    else if (!sinks) {
      this.g.buzz(45, 40, 70);
      audio.play('crash');
    }
    audio.fall();
    if (session.helmets > 0) this.g.hud.say(session.helmets === 1 ? 'LAST HELMET!' : `${session.helmets} HELMETS LEFT`, 'icon-helmet-off', true);
  }

  /** The lake gives way to both sides. */
  private splash(x: number, y: number): void {
    for (const side of [-1, 1]) {
      this.g.particles.emit(10, { x: x + side * 0.6, y, vx: side * 2.2, vy: 8, jx: 2, jy: 3.5, life: 0.9, gravity: 19, size: 3, shrink: true, color: 0xdff1f5, floor: y - 0.1 });
    }
    if (this.g.live()) this.g.audio.play('splash', 0.9);
  }

  /** The last of him has disappeared in a hole, and it answers: with dust and a clatter from the stones, with a splash from the water, and from the bay, far down, with a thin tall one. */
  private answer(): void {
    const { particles, camera, audio, session: { bike } } = this.g;
    const { deep, floor, x } = this.plunge;
    const live = this.g.live();
    if (deep === 'pit') {
      camera.shake(0.3);
      const { lens } = this;
      particles.emit(20, { x, y: floor + 0.3, vy: 3.4 * lens, jx: 4, jy: 3.2 * lens, life: 0.7, gravity: 1, drag: 2.6, frames: particles.family('puff'), color: 0xb9ab97, front: false });
      particles.emit(6, { x, y: floor + 0.4, vy: 13, jx: 2.6, jy: 3, life: 0.95, gravity: 24, size: 2.2 * lens, color: 0x9c8f80, floor });
      if (!live) return;
      this.g.buzz(45, 40, 70);
      if (bike.crashCause === 'fall') audio.play('crash');
      audio.play('clatter', 0.9, 0.8);
      return;
    }
    this.gush(deep === 'bay' ? 17 : 13, deep === 'bay' ? 0.7 : 2);
    if (deep === 'cut') this.gush(8, 4.2);
    if (live) audio.play('splash', deep === 'bay' ? 0.7 : 1);
  }

  /** Water that goes up where he went in or comes out, so fast and so wide, with foam at its foot. The dark drops are seen before a pale sky and the light ones before the water. */
  private gush(vy: number, wide: number): void {
    const { particles } = this.g;
    const { floor, x } = this.plunge;
    const { lens } = this;
    for (const color of [0xffffff, 0xdff1f5, 0x7fa9c4]) {
      particles.emit(9, { x, y: floor, vy, jx: wide, jy: vy * 0.4, life: 0.9, gravity: 24, size: 2.8 * lens, shrink: true, color, glow: 0.25, floor: floor - 0.1 });
    }
    particles.emit(6, { x, y: floor + 0.2, vy: 0.9, jx: 2.4 + wide, jy: 0.5, life: 0.4, drag: 3, frames: particles.family('puff'), color: 0xffffff, glow: 0.15 });
  }

  /** What he brings with him on his way out. */
  private spout(): void {
    const { particles } = this.g;
    const { deep, floor, x } = this.plunge;
    const { lens } = this;
    if (deep === 'pit') particles.emit(14, { x, y: floor + 0.6, vy: 11 * lens, jx: 1.4, jy: 9 * lens, life: 0.5, gravity: 6, drag: 2.5, frames: particles.family('puff'), color: 0xb9ab97, front: false });
    else {
      this.gush(deep === 'bay' ? 17 : 12, 0.7);
      this.gush(9, 1.2);
    }
  }

  /** Dust that hides how he gets back onto the bike, and where he comes down. */
  puff(x: number, y: number): void {
    const { particles } = this.g;
    particles.emit(9, { x, y, vy: 1.1, jx: 2.6, jy: 1, life: 0.5, gravity: 1, drag: 3, frames: particles.family('puff'), color: 0xd8cfc0 });
  }

  onRemount(): void {
    const { camera, audio, animator, session, pose, leap } = this.g;
    const { bike } = session;
    camera.carryOver(bike.cx);
    const { hole, floor } = this.plunge;
    if (hole) {
      leap.start(pose.cx, floor - 1.3, bike.cx, bike.cy, true, hole.y1 + BIKE.comHeight + 0.4);
      this.spout();
    } else {
      // However deep he fell, he comes back from the lower edge of the picture.
      const y = Math.max(pose.cy, camera.bottom - 1.5);
      leap.start(pose.cx, y, bike.cx, bike.cy, pose.cy < session.track.ground.y(pose.cx));
      if (this.wet) this.splash(pose.cx, y);
      else this.puff(pose.cx, y - 0.6);
    }
    animator.remount(hole !== null);
    if (this.g.live() && session.phase === 'riding') {
      audio.play('recover', 0.8);
      audio.play('bell', 0.5);
    }
  }

  /** Seen, not said: it flies up from him to its place in the row, and can be heard when it gets there. */
  onHelmet(): void {
    if (!this.g.live()) return;
    this.helmetIn = this.g.hud.bringHelmet(this.g.calm());
    this.g.say('Helmet repaired');
  }

  /** The helmet of his last ride is his again. Where none is missing it is worth what one finds on a roof, and rings like it. */
  onFound(points: number): void {
    if (!this.g.live()) return;
    const { audio, hud, animator, session: { bike } } = this.g;
    animator.smile(1.6);
    this.confetti(16, bike.cx, bike.cy + 1);
    audio.play(points === 0 ? 'helmet' : 'bell-golden', points === 0 ? 0.6 : 1);
    if (points > 0) hud.shout(`+${grouped(points)}`, C.taxi, true, 1.1, 2);
  }

  onStage(stage: number, cycle: number): void {
    const { audio, hud, progress } = this.g;
    if (!this.g.live()) return;
    progress.visit(stage);
    audio.place(stage);
    audio.play('stage');
    hud.arrive(stage, cycle);
    this.g.say(`Entering ${STAGES[stage]!.name}`);
  }

  onBest(): void {
    if (!this.g.live()) return;
    this.g.audio.play('new-best');
    this.g.hud.say('NEW BEST DISTANCE!', 'icon-trophy');
    this.g.animator.celebrate(1.5, 'hands');
    // The biggest answer there is, and he hears and sees it once in a ride: a golden loop round him, and all the paper there is.
    this.g.particles.rings.close({ ...HIM, turn: 1, heads: 3, colors: [C.taxi, C.paper, C.taxi], size: 31 * this.lens ** 0.5, thick: 4, life: 0.75 });
    // From behind him and over his head, so that nothing covers his face.
    for (const back of [2.2, 0.6]) this.confetti(45, this.x - back, this.g.session.bike.cy + 2.8 - back * 0.7);
    this.g.say('New best distance');
  }

  onRoute(p: Platform): void {
    if (!this.g.live()) return;
    this.g.progress.found(p.kind);
    if (p.kind === 'tunnel') this.g.audio.play('subway-door');
    // A row of roofs is one route: its name is said once.
    const known = p.kind === this.route && p.x0 < this.routeEnd + 12;
    this.route = p.kind;
    this.routeEnd = p.x1;
    if (known) return;
    this.g.hud.shout(p.kind === 'tunnel' ? 'SUBWAY ROUTE' : p.kind === 'roof' ? 'ROOFTOP ROUTE' : p.kind === 'cable' ? 'THE HIGH WIRE' : 'SCAFFOLD ROUTE', C.mint, false, 1.1, 2);
  }

  onLoop(_l: LoopTrack, done: boolean): void {
    if (!this.g.live()) return;
    if (!done) this.g.audio.play('loop');
    else {
      this.g.audio.play('looped');
      this.g.hud.shout('LOOP THE LOOP!', C.cyan, false, 1.2, 3);
      this.g.animator.celebrate(0.8);
      // A little curl behind him, like the one at the end of a signature.
      this.g.particles.rings.close({ x: -1.5, y: 1.1, turn: -1, heads: 1, colors: [C.pink], size: 9 * this.lens, thick: 2, life: 0.42 });
    }
  }

  onBoost(on: boolean): void {
    if (on && this.g.live()) {
      this.g.audio.play('boost');
      this.g.camera.punch();
    }
  }

  /** Down again: the metres are paid out. */
  /** The wheel that he has just set down catches the light, once round. After a long ride both do, and it leaves a few specks. */
  private wheelDown(front: boolean, long: boolean): void {
    const { particles } = this.g;
    const { bike } = this.g.session;
    const { lens } = this;
    for (const ahead of long ? [front, !front] : [front]) {
      particles.rings.close({ x: ahead ? BIKE.axleX : -BIKE.axleX, y: BIKE.axleY - BIKE.comHeight, turn: 1, heads: 1, colors: [C.taxi], size: BIKE.axleY * PPM + 1.2 * lens, thick: 2, life: 0.38 });
    }
    if (long) {
      particles.emit(4, {
        x: this.tyreX(front), y: this.tyreY(front) + 0.1, vx: bike.vx * 0.8, vy: bike.vy * 0.8 + 3.4 * lens, jx: 2 * lens, jy: 1.2 * lens, life: 0.42, gravity: 14 * lens, size: 2 * lens, shrink: true, color: C.taxi, glow: 0.9, road: true,
      });
    }
  }

  onOneWheel(metres: number, back: boolean, points: number): void {
    if (!this.g.live() || metres < 8) return;
    const { audio, hud, animator } = this.g;
    if (metres >= 15) audio.play('wheelie', Math.min(1.1, 0.75 + metres / 200));
    if (metres >= 40) animator.smile(1.6);
    if (metres >= 15) this.wheelDown(back, metres >= 40);
    hud.shout(metres >= 100 ? 'KING OF THE ROAD!' : `${back ? 'WHEELIE' : 'FRONT WHEEL'} +${grouped(points)}`, metres >= 40 ? C.taxi : C.cyan, metres >= 100, 1.1, 2);
    // And what it was good for.
    hud.flashBoost();
  }

  onOver(): void {
    this.g.over();
  }

  confetti(n: number, x: number, y: number): void {
    const { particles } = this.g;
    const { lens } = this;
    if (this.g.calm()) n *= 0.4;
    for (let i = 0; i < CONFETTI.length; i++) {
      particles.emit(n / CONFETTI.length, {
        x, y, vx: this.g.session.bike.vx * 0.82, vy: 6 * lens, jx: 6 * lens, jy: 3.6 * lens, life: 1.2, gravity: 9 * lens, drag: 1.3, flutter: 0.6, size: 2 * lens, color: CONFETTI[i]!, glow: 0.5, front: false,
      });
    }
  }

  /** Per-frame extras: the pixel trail of a boost, dust under braced wheels, sparks after a knock. */
  update(dt: number): void {
    const { session, particles } = this.g;
    const { bike } = session;
    particles.rings.follow(session, this.g.pose, dt);
    particles.rings.push.update(this.tyreX(false), this.tyreY(false), dt);
    if (session.phase === 'over') return;
    const wet = bike.lake > -Infinity;
    if (wet && !this.wet) this.splash(bike.cx, bike.lake);
    this.wet = wet;
    if (this.plunge.update(session, this.g.pose, this.g.leap.on, dt) && bike.mode === 'crash') this.answer();
    // The button has a voice in the air: he folds up, and the wind goes over him.
    const tuck = bike.mode === 'air' && bike.diving;
    if (tuck && !this.tucked && this.g.live()) {
      const high = clamp01((session.heightAboveRoad() - 0.8) / 7);
      if (high > 0) this.g.audio.play('dive', 0.35 + 0.65 * high, 1.08 - 0.2 * high);
    }
    this.tucked = tuck;
    if (bike.diving && !this.held && bike.mode === 'ground' && bike.speed > 2) this.bite();
    this.held = bike.diving;
    // Every five metres on one wheel click by, higher and higher.
    const fives = Math.floor(bike.oneWheel / 5);
    if (fives > this.fives && this.g.live()) this.g.audio.play('wheel-tick', fives % 4 === 0 ? 1 : 0.72, 2 ** (Math.min(fives, 12) / 12), 0);
    this.fives = fives;
    this.brink(dt);
    this.slide(dt);
    if (bike.boosting) {
      this.trailBank += dt * 70;
      while (this.trailBank > 1) {
        this.trailBank--;
        const k = Math.random();
        particles.emit(1, {
          x: this.tyreX(false) - 0.4, y: this.tyreY(false) + 0.4 + k * 1.5, vx: bike.vx * 0.25, vy: bike.vy * 0.4, jx: 1.6, jy: 1, life: 0.42, size: 3, shrink: true, road: true,
          color: k < 0.4 ? C.cyan : k < 0.75 ? C.paper : C.pink, glow: 1, front: k > 0.5,
        });
      }
    }
    if (this.shine > 0 && bike.mode === 'ground') {
      this.shine -= dt;
      // As many as it takes for a line without gaps.
      const way = bike.speed * dt;
      const { lens } = this;
      const n = Math.ceil(way / (0.12 * lens));
      for (let i = 0; i < n; i++) {
        particles.emit(1, {
          x: this.tyreX(false) - (bike.vx * dt * i) / n, y: this.tyreY(false) - (bike.vy * dt * i) / n + 0.04, life: 0.36, size: 1.6 * lens, shrink: true, color: 0xffe9a8, glow: 1, front: false, road: true,
        });
      }
    } else this.shine = 0;
    // Whoever holds on uphill grinds his way into the hill, and one sees where his speed goes.
    if (bike.mode === 'ground' && bike.burden > 0) this.dust(dt * 50 * bike.burden, 0.5);
    this.spray(dt);
    // The bicycle has hopped once more after a hard landing, and is down again.
    if (this.g.animator.downAgain()) {
      this.dust(9, 0.8);
      this.g.camera.dip(0.3);
      if (this.g.live()) this.g.audio.play('wheel-down', 0.7, 0.85);
    }
    if (bike.wobbleTime > 0.1 && bike.mode !== 'crash') {
      particles.emit(dt * 16, { x: bike.cx, y: bike.cy + 1.9, vx: bike.vx, vy: 0.6, jx: 2, jy: 0.6, life: 0.4, frames: particles.family('spark'), color: C.peach, glow: 1, front: false });
    }
    if (this.helmetIn > 0 && (this.helmetIn -= dt) <= 0 && this.g.live()) this.g.audio.play('helmet');
  }

  /** What the back tyre throws up: a little for as long as he presses, and more and more the faster he is. */
  private spray(dt: number): void {
    const { bike, speed } = this.g.session;
    if (bike.mode !== 'ground') return;
    const { lens } = this;
    const fast = clamp01((speed - 25) / 24);
    const rate = (bike.diving && bike.speed > 5 ? 6 + bike.speed * 0.9 : 0) + 60 * fast ** 1.4;
    if (rate <= 0) return;
    this.g.particles.emit(dt * rate, {
      x: this.tyreX(false), y: this.tyreY(false) + 0.08, vx: bike.vx * 0.42 - 1.5, vy: bike.vy * 0.42 + (1.4 + 1.8 * fast) * lens, jx: 1.4 * lens, jy: 0.8 * lens, life: 0.28 + 0.12 * fast, gravity: 7 * lens, size: 1.5 * lens, shrink: true, color: 0xe9ddc6, road: true,
    });
  }

  /**
   * No word says that he is about to go over, so everything else does. The bicycle rattles faster and higher the closer he gets, in the hand
   * as well where the device can do that. And whoever lets go in the last moment hears and sees that it was one.
   */
  private brink(dt: number): void {
    const { audio, particles, animator, session } = this.g;
    const { bike } = session;
    const { teeter } = bike;
    this.scare = Math.max(this.scare, teeter);
    if (teeter > 0.2) {
      if ((this.rattleIn -= dt) <= 0) {
        this.rattleIn = 0.24 - 0.17 * teeter;
        const front = bike.tip < 0;
        if (bike.mode === 'ground') particles.emit(1 + 2 * teeter, { x: this.tyreX(front), y: this.tyreY(front) + 0.1, vx: bike.vx * 0.3, vy: 1.4 + teeter, jx: 2, jy: 0.8, life: 0.3, gravity: 9, size: 2, shrink: true, color: 0xd8cfc0 });
        if (this.g.live()) {
          audio.play('rattle', 0.45 + 0.75 * teeter, 0.95 + 0.75 * teeter, 0);
          if (teeter > 0.45) this.g.buzz(8 + 10 * teeter);
        }
      }
    } else if (teeter < 0.1 && this.scare > 0) {
      if (this.scare > SAVED && bike.mode !== 'crash' && bike.leaning === 0) {
        animator.smile(1.6);
        // Phew: he breathes out, and one sees it.
        particles.emit(3, { x: bike.cx + 1.2, y: bike.cy + 0.9, vx: bike.vx + 3.4 * this.lens, vy: bike.vy, jx: 0.9 * this.lens, jy: 0.4, life: 0.42, frames: particles.family('puff'), color: 0xffffff, glow: 0.35 });
        if (this.g.live()) {
          audio.play('saved');
          this.g.buzz(24);
        }
      }
      this.scare = this.rattleIn = 0;
    }
  }

  /** What slides over the road leaves dust behind, and an upturned bicycle sparks. Whoever sits there afterwards sees stars. */
  private slide(dt: number): void {
    const { particles, session } = this.g;
    const { tumble, vx, mode } = session.bike;
    if (mode !== 'crash' || !tumble.kind) return;
    if (tumble.time > tumble.length) {
      particles.emit(dt * 9, { x: tumble.x + 0.3, y: tumble.y + 1.5, vy: 0.9, jx: 1.8, jy: 0.4, life: 0.5, frames: particles.family('spark'), glow: 1, front: false });
      return;
    }
    const pace = Math.abs(vx);
    // Behind him, and none when he is slow, or it hides him.
    const dusty = 1 + 0.6 * tumble.swift;
    if (pace > 4 && tumble.height < 0.05) particles.emit(dt * pace * 2.2 * dusty, { x: tumble.x - 1, y: tumble.y - 0.75, vx: vx * 0.2, vy: 1.3, jx: 1.4, jy: 0.7, life: 0.45, gravity: 1, drag: 3, frames: particles.family('puff'), color: 0xd8cfc0 });
    // The bicycle draws its own cloud, once it is fast enough for one.
    if (tumble.swift > 0 && pace > 6) particles.emit(dt * pace * 1.5 * tumble.swift, { x: tumble.bikeX - 0.8, y: tumble.bikeY - 0.7, vx: vx * 0.15, vy: 1.7, jx: 1.8, jy: 0.9, life: 0.6, gravity: 1, drag: 3, frames: particles.family('puff'), color: 0xd8cfc0 });
    if (tumble.kind === 'over') particles.emit(dt * pace * 1.6, { x: tumble.bikeX, y: tumble.bikeY - 0.6, vx: vx * 0.3, vy: 2.4, jx: 2.4, jy: 1.2, life: 0.3, gravity: 12, size: 2, shrink: true, color: C.taxi, glow: 0.9, front: false });
  }

  /** The boost button was pressed with nothing in the cup. */
  empty(): void {
    this.g.hud.flashBoost();
    this.g.audio.play('menu-back', 1, 0.8);
  }
}


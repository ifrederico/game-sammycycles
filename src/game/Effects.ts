import { C } from '../art/Palette.ts';
import type { CrashCause, Landing, RidePose } from '../physics/BicyclePhysics.ts';
import { BIKE } from '../physics/PhysicsConfig.ts';
import type { LoopTrack, Platform } from '../physics/TerrainPhysics.ts';
import type { SammyAnimator } from '../player/Animation.ts';
import type { Leap } from '../player/Leap.ts';
import type { CameraRig } from '../rendering/Camera.ts';
import type { Particles } from '../rendering/Particles.ts';
import type { Audio } from '../systems/Audio.ts';
import type { Progression } from '../systems/Progression.ts';
import type { HUD } from '../ui/HUD.ts';
import { grouped } from '../ui/Ui.ts';
import { STAGES } from '../world/Stages.ts';
import type { Pickup } from '../world/Track.ts';
import type { World } from '../world/World.ts';
import { clamp01 } from '../utils/Math.ts';
import type { Session, SessionListener } from './Session.ts';
import { whyFell } from './Falls.ts';

const CONFETTI = [C.red, C.taxi, C.mint, C.cyan, C.pink, C.paper];

/** So close to going over (0..1) that getting out of it is worth something. */
const SAVED = 0.6;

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
  /** Whether the button was down a frame ago, in the air. */
  private tucked = false;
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
  }

  /** The first time in a ride. */
  private first(what: string): boolean {
    const { size } = this.named;
    return this.named.add(what).size > size;
  }

  private get x(): number {
    return this.g.session.bike.cx;
  }

  /** It hangs behind him for a moment. Dust that stayed where it is would be out of the picture before anybody has seen it. */
  private dust(n: number, power: number, color = 0xd8cfc0): void {
    const { bike } = this.g.session;
    const { particles } = this.g;
    particles.emit(n * 0.5, {
      x: this.tyreX(false), y: this.tyreY(false) + 0.12, vx: bike.vx * 0.55 - 1, vy: 1.2 + power * 0.8, jx: 2.2 + power, jy: 1, life: 0.42, gravity: 3, drag: 3, frames: particles.family('puff'), color,
    });
    particles.emit(n * 0.5, {
      x: this.tyreX(true), y: this.tyreY(true) + 0.1, vx: bike.vx * 0.55, vy: 1.6 + power, jx: 2.6, jy: 1.2, life: 0.35, gravity: 9, size: 2, shrink: true, color,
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
    const heavy = clamp01((l.impact - 1.5) / 6);
    camera.dip(0.12 + heavy * 0.5);
    if (live) audio.land(l, streak);
    if (l.airtime > 1 && l.quality !== 'poor') world.props.cheer(l.x + 6, 1.8);

    if (l.quality === 'perfect') {
      animator.smile(1.1);
      // Sparks that fly along with him, thrown up from both tyres and falling back, and a line of light under the back one. Little hops get less.
      const big = clamp01(l.airtime / 0.9);
      for (const front of [false, true]) {
        particles.emit(3 + 5 * big, {
          x: this.tyreX(front), y: this.tyreY(front) + 0.12, vx: bike.vx * 0.76, vy: bike.vy * 0.76 + 3.4 + 2 * big, jx: 3.4, jy: 2.4, life: 0.42, gravity: 15, size: 3, shrink: true,
          color: front ? C.paper : C.taxi, glow: 0.9,
        });
      }
      this.shine = 0.1 + 0.14 * big;
      if (!live) return;
      this.g.buzz(streak >= 4 ? 16 : 10);
      // A word for every step of a row, and for the first one of a ride. In between, the chime and the pips are applause enough.
      const word = streak >= 10 ? (streak % 5 === 0 ? 'UNSTOPPABLE!' : '') : ['', this.first('perfect') ? 'PERFECT!' : '', '', '', 'NICE!', '', 'ON A ROLL!'][streak];
      if (word) hud.shout(word, streak >= 6 ? C.taxi : streak >= 2 ? C.mint : C.paper, raised && streak >= 4);
    } else {
      this.dust(l.quality === 'poor' ? 12 : 4 + heavy * 4, l.quality === 'poor' ? 1 : heavy);
      if (l.quality === 'poor') {
        if (live) this.g.buzz(28);
        // It must not feel like running into something.
        camera.shake(0.16 + heavy * 0.16);
        particles.emit(7, { x: l.x, y: l.y + 0.2, vx: bike.vx * 0.3, vy: 3, jx: 4, jy: 2, life: 0.45, gravity: 14, size: 2, shrink: true, color: C.red });
        // Nobody needs to be told off for every one of them.
        if (live && this.first('rough')) hud.shout('ROUGH LANDING', C.peach, false, 1.2);
      }
    }
    if (!live) return;
    if (l.flips !== 0 && l.quality !== 'poor') {
      const n = Math.abs(l.flips);
      const kind = l.flips > 0 ? 'BACKFLIP' : 'FRONTFLIP';
      audio.play(n > 1 ? 'trick-double' : 'trick');
      hud.shout(n > 2 ? `${n}× ${kind}!` : n > 1 ? `DOUBLE ${kind}!` : `${kind}!`, C.cyan, n > 1, 1.2, 3);
      animator.celebrate(0.9);
      this.confetti(8 * n, l.x, l.y + 1.4);
    } else if (l.quality !== 'poor' && (hills > 2 || (hills > 0 && this.first(`${hills} hills`)))) {
      // One hill or two are what a good ride is made of. That needs a name only once.
      hud.shout(hills > 1 ? `${hills} HILLS IN ONE!` : 'OVER THE TOP!', C.sky, hills > 2, 1.1, 2);
    }
  }

  onComboLost(streak: number): void {
    if (!this.g.live()) return;
    if (streak >= 3) this.g.audio.play('combo-lost', Math.min(1, 0.5 + streak * 0.06));
  }

  onBounce(p: Platform): void {
    const { audio, particles, camera } = this.g;
    const { bike } = this.g.session;
    camera.dip(0.35);
    particles.emit(6, { x: bike.cx, y: bike.cy - 1, vx: bike.vx * 0.4, vy: 3, jx: 4, jy: 2, life: 0.45, frames: particles.family('spark'), glow: 1 });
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
      particles.emit(9, { x, y: y + 0.3, vx: vx * 0.4, vy: 5, jx: 5, jy: 3, life: 0.7, gravity: 18, size: 3, shrink: true, color: C.taxi, floor: y });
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
    this.landed = !thrown;
    this.scare = 0;
    this.fell = whyFell(cause, session);
    if (!thrown) {
      camera.shake(0.95);
      // Nothing but water flies up from a lake, not even off its far bank.
      if (!session.track.ground.find(bike.cx).lake) {
        this.dust(18, 1.4);
        particles.emit(14, { x: bike.cx, y: bike.cy, vx: bike.vx * 0.4, vy: 5, jx: 6, jy: 4, life: 0.8, gravity: 18, size: 3, shrink: true, color: C.taxi, floor: bike.cy - 1 });
        particles.emit(5, { x: bike.cx, y: bike.cy + 0.6, vx: bike.vx * 0.2, vy: 4, jx: 3, jy: 2, life: 1, gravity: 4, frames: particles.family('spark'), glow: 1 });
      }
    }
    if (!this.g.live()) return;
    this.g.hud.unsay();
    if (thrown) audio.play(cause === 'back' ? 'scramble' : 'launch', 0.9, 1.15);
    else {
      this.g.buzz(45, 40, 70);
      audio.play('crash');
    }
    audio.fall();
    // Far down in the bay. A lake is not as deep: there one sees where he goes in.
    if (cause === 'fall' && session.track.features.some((f) => f.kind === 'gap' && f.data === 1 && bike.cx > f.x0 && bike.cx < f.x1)) audio.play('splash', 0.9);
    if (session.helmets > 0) this.g.hud.say(session.helmets === 1 ? 'LAST HELMET!' : `${session.helmets} HELMETS LEFT`, 'icon-helmet-off', true);
  }

  /** The lake gives way to both sides. */
  private splash(x: number, y: number): void {
    for (const side of [-1, 1]) {
      this.g.particles.emit(10, { x: x + side * 0.6, y, vx: side * 2.2, vy: 8, jx: 2, jy: 3.5, life: 0.9, gravity: 19, size: 3, shrink: true, color: 0xdff1f5, floor: y - 0.1 });
    }
    if (this.g.live()) this.g.audio.play('splash', 0.9);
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
    // However deep he fell, he comes back from the lower edge of the picture.
    const y = Math.max(pose.cy, camera.bottom - 1.5);
    leap.start(pose.cx, y, bike.cx, bike.cy, pose.cy < session.track.ground.y(pose.cx));
    if (this.wet) this.splash(pose.cx, y);
    else this.puff(pose.cx, y - 0.6);
    animator.remount();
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
    this.g.animator.celebrate(1.4);
    this.confetti(34, this.x, this.g.session.bike.cy + 2);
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
      this.g.audio.play('trick');
      this.g.hud.shout('LOOP THE LOOP!', C.pink, false, 1.2, 3);
      this.g.animator.celebrate(0.8);
    }
  }

  onBoost(on: boolean): void {
    if (on && this.g.live()) {
      this.g.audio.play('boost');
      this.g.camera.punch();
    }
  }

  /** Down again: the metres are paid out. */
  onOneWheel(metres: number, back: boolean, points: number): void {
    if (!this.g.live() || metres < 8) return;
    const { audio, hud, animator } = this.g;
    if (metres >= 15) audio.play('wheelie', Math.min(1.1, 0.75 + metres / 200));
    if (metres >= 40) animator.smile(1.6);
    hud.shout(metres >= 100 ? 'KING OF THE ROAD!' : `${back ? 'WHEELIE' : 'FRONT WHEEL'} +${grouped(points)}`, metres >= 40 ? C.taxi : C.cyan, metres >= 100, 1.1, 2);
    // And what it was good for.
    hud.flashBoost();
  }

  onOver(): void {
    this.g.over();
  }

  confetti(n: number, x: number, y: number): void {
    const { particles } = this.g;
    if (this.g.calm()) n *= 0.4;
    for (let i = 0; i < CONFETTI.length; i++) {
      particles.emit(n / CONFETTI.length, {
        x, y, vx: this.g.session.bike.vx * 0.55, vy: 7, jx: 6, jy: 4, life: 1.3, gravity: 9, drag: 1.3, flutter: 0.6, size: 2, color: CONFETTI[i]!, glow: 0.5,
      });
    }
  }

  /** Per-frame extras: the pixel trail of a boost, dust under braced wheels, sparks after a knock. */
  update(dt: number): void {
    const { session, particles } = this.g;
    const { bike } = session;
    if (session.phase === 'over') return;
    const wet = bike.lake > -Infinity;
    if (wet && !this.wet) this.splash(bike.cx, bike.lake);
    this.wet = wet;
    // The button has a voice in the air: he folds up, and the wind goes over him.
    const tuck = bike.mode === 'air' && bike.diving;
    if (tuck && !this.tucked && this.g.live()) {
      const high = clamp01((session.heightAboveRoad() - 0.8) / 7);
      if (high > 0) this.g.audio.play('dive', 0.35 + 0.65 * high, 1.08 - 0.2 * high);
    }
    this.tucked = tuck;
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
          x: this.tyreX(false) - 0.4, y: this.tyreY(false) + 0.4 + k * 1.5, vx: bike.vx * 0.25, vy: bike.vy * 0.4, jx: 1.6, jy: 1, life: 0.42, size: 3, shrink: true,
          color: k < 0.4 ? C.cyan : k < 0.75 ? C.paper : C.pink, glow: 1, front: k > 0.5,
        });
      }
    }
    if (this.shine > 0 && bike.mode === 'ground') {
      this.shine -= dt;
      // As many as it takes for a line without gaps.
      const way = bike.speed * dt;
      const n = Math.ceil(way / 0.12);
      for (let i = 0; i < n; i++) {
        particles.emit(1, {
          x: this.tyreX(false) - (bike.vx * dt * i) / n, y: this.tyreY(false) - (bike.vy * dt * i) / n + 0.04, life: 0.36, size: 2, shrink: true, color: 0xffe9a8, glow: 1, front: false,
        });
      }
    } else this.shine = 0;
    // Whoever holds on uphill grinds his way into the hill, and one sees where his speed goes.
    if (bike.mode === 'ground' && bike.burden > 0) this.dust(dt * 50 * bike.burden, 0.5);
    if (bike.mode === 'ground' && bike.diving && bike.speed > 13) {
      particles.emit(dt * (bike.speed - 9) * 1.3, {
        x: this.tyreX(false), y: this.tyreY(false) + 0.08, vx: bike.vx * 0.3 - 1.5, vy: 1.6, jx: 1.2, jy: 0.8, life: 0.28, gravity: 6, size: 2, shrink: true, color: 0xe9ddc6,
      });
    }
    // The bicycle has hopped once more after a hard landing, and is down again.
    if (this.g.animator.downAgain()) {
      this.dust(9, 0.8);
      this.g.camera.dip(0.3);
      if (this.g.live()) this.g.audio.play('wheel-down', 0.7, 0.85);
    }
    if (bike.wobbleTime > 0.1 && bike.mode !== 'crash') {
      particles.emit(dt * 16, { x: bike.cx, y: bike.cy + 1.9, vx: bike.vx, vy: 0.6, jx: 2, jy: 0.6, life: 0.4, frames: particles.family('spark'), color: C.peach, glow: 1 });
    }
    if (this.helmetIn > 0 && (this.helmetIn -= dt) <= 0 && this.g.live()) this.g.audio.play('helmet');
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
        particles.emit(7, { x: bike.cx, y: bike.cy + 1, vx: bike.vx * 0.8, vy: 3, jx: 3.4, jy: 2, life: 0.5, frames: particles.family('spark'), glow: 1 });
        if (this.g.live()) {
          audio.play('trick', 0.8);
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
      particles.emit(dt * 9, { x: tumble.x + 0.3, y: tumble.y + 1.5, vy: 0.9, jx: 1.8, jy: 0.4, life: 0.5, frames: particles.family('spark'), glow: 1 });
      return;
    }
    const pace = Math.abs(vx);
    // Behind him, and none when he is slow, or it hides him.
    const dusty = 1 + 0.6 * tumble.swift;
    if (pace > 4 && tumble.height < 0.05) particles.emit(dt * pace * 2.2 * dusty, { x: tumble.x - 1, y: tumble.y - 0.75, vx: vx * 0.2, vy: 1.3, jx: 1.4, jy: 0.7, life: 0.45, gravity: 1, drag: 3, frames: particles.family('puff'), color: 0xd8cfc0 });
    // The bicycle draws its own cloud, once it is fast enough for one.
    if (tumble.swift > 0 && pace > 6) particles.emit(dt * pace * 1.5 * tumble.swift, { x: tumble.bikeX - 0.8, y: tumble.bikeY - 0.7, vx: vx * 0.15, vy: 1.7, jx: 1.8, jy: 0.9, life: 0.6, gravity: 1, drag: 3, frames: particles.family('puff'), color: 0xd8cfc0 });
    if (tumble.kind === 'over') particles.emit(dt * pace * 1.6, { x: tumble.bikeX, y: tumble.bikeY - 0.6, vx: vx * 0.3, vy: 2.4, jx: 2.4, jy: 1.2, life: 0.3, gravity: 12, size: 2, shrink: true, color: C.taxi, glow: 0.9 });
  }

  /** The boost button was pressed with nothing in the cup. */
  empty(): void {
    this.g.hud.flashBoost();
    this.g.audio.play('menu-back', 1, 0.8);
  }
}


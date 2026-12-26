import { C } from '../art/Palette.ts';
import { Session } from '../game/Session.ts';
import { createPose, type RidePose } from '../physics/BicyclePhysics.ts';
import type { SammyAnimator } from '../player/Animation.ts';
import type { CameraRig } from '../rendering/Camera.ts';
import type { Particles } from '../rendering/Particles.ts';
import type { Ui } from '../ui/Ui.ts';
import { clamp01, damp, lerp } from '../utils/Math.ts';
import { World } from '../world/World.ts';
import type { Moment } from './Highlights.ts';
import type { EncoreDesk } from './EncoreUi.ts';
import { Player, type Tape } from './Tape.ts';

/** Milliseconds a frame may spend on riding ahead to the moment. */
const BUDGET = 2.5;
/** Seconds to fade out and in again. */
const FADE = 0.45;
/** Below this a jump is nothing to look at twice. */
const LEAST = 9;
/** On a phone held upright he rides below the results, and above the buttons of the replay: how far down the picture, as a share of it. */
export const below = ({ h, inset }: Pick<Ui, 'h' | 'inset'>): number => Math.min(0.86, 1 - (54 + inset.b) / h);
/** There he never sinks further below his line than this, in meters: the buttons are right under him. */
const SINK = 0.4;

/** What the encore plays with. The city and the camera are shared; the ride is its own. */
export interface EncoreStage {
  world: World;
  camera: CameraRig;
  particles: Particles;
  animator: SammyAnimator;
}

/** A ride of its own, played from the first step up to the moment. */
class Take {
  readonly session = new Session();
  readonly player: Player;

  constructor(tape: Tape) {
    this.player = new Player(tape);
    this.session.start(tape.setup);
  }

  /** True once `step` has been reached. */
  ride(step: number, budget: number): boolean {
    const end = performance.now() + budget;
    while (this.player.step < step) {
      this.player.ride(this.session);
      if (this.player.step % 32 === 0 && performance.now() > end) return this.player.step >= step;
    }
    return true;
  }
}

/** Behind the results the best jump of the ride comes round again, with the camera close. */
export class Encore implements EncoreDesk {
  /** 0..1 of navy over the picture, between two rounds. */
  veil = 0;
  /** Seen without the results in front of it. */
  watching = false;
  /** Standing still for a picture. */
  private still = false;
  readonly picture: () => void;
  private readonly g: EncoreStage;
  private tape: Tape | null = null;
  private moment: Moment | null = null;
  private now: Take | null = null;
  private next: Take | null = null;
  private wait = 0;
  private bank = 0;
  private y = 0;
  private slide = 0;

  /** `picture` takes the photograph: that needs the whole game. */
  constructor(g: EncoreStage, picture: () => void) {
    this.g = g;
    this.picture = picture;
  }

  /** After `wait` seconds the finished ride makes room for its best moment. */
  begin(tape: Tape, moment: Moment | null, wait: number): void {
    this.stop();
    if (!moment || moment.worth < LEAST) return;
    this.tape = tape;
    this.moment = { ...moment, to: Math.min(moment.to, tape.steps) };
    this.next = new Take(tape);
    this.wait = wait;
  }

  stop(): void {
    this.tape = this.moment = this.now = this.next = null;
    this.veil = this.bank = 0;
    this.watching = this.still = false;
    this.g.camera.anchorX = 0.3;
  }

  /** The ride on stage, or null while the real one still is. */
  get session(): Session | null {
    return this.now?.session ?? null;
  }

  get ready(): boolean {
    return this.now !== null;
  }

  /** How far the picture is between two physics steps. */
  get blend(): number {
    return this.bank;
  }

  update(dt: number): void {
    const { moment, tape } = this;
    if (!moment || !tape) return;
    if (dt > 0) this.still = false;
    this.wait -= dt;
    this.next ??= new Take(tape);
    const ready = this.next.ride(moment.from, BUDGET);
    const { now } = this;
    const leaving = now ? (moment.to - now.player.step) / 120 < FADE : ready && this.wait < FADE;
    this.veil = clamp01(this.veil + (leaving ? dt : -dt) / FADE);
    if (leaving && ready && this.veil >= 1) this.cut();
    if (!this.now) return;
    this.bank += dt * 120;
    while (this.bank >= 1) {
      this.bank--;
      if (this.now.player.step < tape.steps) this.now.player.ride(this.now.session);
    }
  }

  /** Puts the take that is waiting on stage. */
  private cut(): void {
    const { world, particles, animator, camera } = this.g;
    this.now = this.next;
    this.next = null;
    this.bank = 0;
    const { session } = this.now!;
    world.reset(session.setup.seed);
    particles.clear();
    animator.reset();
    camera.zoom = 0.86;
    this.slide = this.watching || this.still ? 1 : 0;
    this.y = session.bike.cy;
    session.listener = {
      onLand: (l) => {
        const color = l.quality === 'perfect' ? C.taxi : 0xd8cfc0;
        particles.emit(9, { x: l.x, y: l.y + 0.12, vx: session.bike.vx * 0.4, vy: 2.4, jx: 4, jy: 2, life: 0.5, gravity: 10, size: 2, shrink: true, color, glow: l.quality === 'perfect' ? 0.8 : 0 });
        particles.emit(4, { x: l.x, y: l.y + 0.1, vx: session.bike.vx * 0.2, vy: 1.4, jx: 2.4, jy: 0.8, life: 0.45, gravity: 3, drag: 3, frames: particles.family('puff'), color: 0xd8cfc0 });
      },
    };
  }

  /** A quiet camera: close, a little ahead of him, and rising with the arc. */
  film(pose: RidePose, dt: number, ui: Pick<Ui, 'w' | 'h' | 'inset' | 'portrait'>): void {
    const { camera } = this.g;
    const { session } = this;
    if (!session) return;
    const ground = session.surfaceY(pose.cx, pose.cy);
    const high = Math.max(0, pose.cy - 1.2 - ground);
    this.slide = damp(this.slide, this.watching || this.still ? 1 : 0, 5, dt);
    // In the middle of what the results leave free.
    const free = 1 - (Math.min(236, ui.w * 0.62) + 10) / ui.w;
    camera.anchorX = lerp(ui.portrait ? 0.4 : Math.min(0.27, free / 2 + 0.02), 0.42, this.slide);
    camera.anchorY = lerp(ui.portrait ? below(ui) : 0.62, 0.62, this.slide);
    camera.zoom = damp(camera.zoom, 0.8 + clamp01(high / 22) * 0.25, 2, dt);
    const want = ground + (pose.cy - ground) * 0.72;
    this.y = damp(this.y, want, 5, dt);
    // Downhill he runs away from it.
    const sunk = Math.max(0, this.y - pose.cy);
    const held = ui.portrait ? (sunk - sunk / (1 + sunk / SINK)) * (1 - this.slide) : 0;
    camera.place(pose.cx, this.y - held, World.average(session.track, pose.cx), dt);
  }

  /** Goes to the highest point of the jump for a picture, body and hair as they were. False if there is none. */
  pose(): boolean {
    const { moment, tape } = this;
    if (!moment || !tape || !this.now) return false;
    this.next ??= new Take(tape);
    this.next.ride(moment.from, Infinity);
    this.still = true;
    this.cut();
    const { session, player } = this.now;
    const pose = createPose();
    while (player.step < moment.peak) {
      player.ride(session);
      if (player.step % 2) continue;
      const p = session.bike.pose(1, pose);
      this.g.animator.update(session.bike, p, 1 / 60, session.surfaceY(p.cx, p.cy), session.danger);
      this.film(p, 1 / 60, { w: 480, h: 270, inset: { l: 0, t: 0, r: 0, b: 0 }, portrait: false });
    }
    this.veil = 0;
    return true;
  }
}

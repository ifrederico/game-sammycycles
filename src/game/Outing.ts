import { Atlas } from '../art/Atlas.ts';
import { RIDEOUT_PARTS, SHEET } from '../art/rideout/index.ts';
import type { SammyArt } from '../player/SammyArt.ts';
import { SammyBack } from '../player/SammyBack.ts';
import type { Particles } from '../rendering/Particles.ts';
import type { Renderer } from '../rendering/Renderer.ts';
import { weaponSprite, type Happening } from '../rideout/Contract.ts';
import { RideOut, WAITS, idle, type Hands } from '../rideout/RideOut.ts';
import { spared } from '../rideout/view/Movers.ts';
import { StreetView } from '../rideout/view/StreetView.ts';
import type { Audio } from '../systems/Audio.ts';
import type { Input } from '../systems/Input.ts';
import type { Evenings } from '../systems/Storage.ts';
import { RideOutHud, whoGoesOn } from '../ui/RideOutHud.ts';
import type { Ui } from '../ui/Ui.ts';

/** Milliseconds of every picture that go into painting the sheet: at least and at most while somebody looks at something else, and while somebody waits for it. */
const SLICE = { least: 3, most: 10 };
const RUSH = 28;
/** What a picture may take in all, so that the next one is still on time: the browser needs the rest of its sixtieth of a second. */
const PICTURE = 13;
/** Seconds in the dark before there is something to look at, and how long that stays at least. */
const PATIENCE = 0.15;
const STAYS = 0.6;
/** Seconds the picture stands still when a blow lands, and when it was one too many: that gives it weight. The first of its pictures still moves. */
const LANDS = 0.06;
const TOPPLES = 0.08;
/** And when he has run into a car: no blow of the ride is harder. */
const CRASHES = 0.1;
/** Pixels from his back wheel to the top of his helmet, at most: up on that wheel. */
const TALL = 118;

export interface OutingHost {
  readonly renderer: Renderer;
  readonly particles: Particles;
  readonly sammy: SammyArt;
  readonly audio: Audio;
  readonly input: Input;
  readonly camera: { readonly shakeScale: number };
  calm(): boolean;
  /** Time stands still for so many seconds. */
  stop(seconds: number): void;
  buzz(...pattern: number[]): void;
  announce(text: string): void;
}

/**
 * Everything a ride-out has that no other ride has: a sheet of drawings of its own, its rules, its picture and its display. Costs
 * nothing until the title is up, and nothing afterwards while other rides are on.
 */
export class Outing {
  /** The ride that is on, or that has just ended. */
  ride: RideOut | null = null;
  readonly hud = new RideOutHud();
  private readonly host: OutingHost;
  private readonly hands: Hands = idle();
  private atlas: Atlas | null = null;
  private view: StreetView | null = null;
  private back: SammyBack | null = null;
  /** The painter at work, and what share of it is done. */
  private work: Generator<number, void> | null = null;
  done = 0;
  /** Milliseconds he had in the last picture. */
  private spent = 0;
  /** Somebody has chosen it. */
  rush = false;
  /** Seconds somebody has been waiting for it behind the closed iris. */
  waited = 0;
  /** Another thumb in place of the player's, and a street of one's own choice, for tests and pictures. */
  pilot: { decide(ride: RideOut, dt: number): Hands } | null = null;
  street = 0;
  /** The evening of the last ride. */
  private last = 0;

  constructor(host: OutingHost) {
    this.host = host;
  }

  /** The sheet is painted. */
  get ready(): boolean {
    return this.view !== null;
  }

  // ------------------------------------------------------------------ the sheet

  private *paint(): Generator<number, void> {
    const atlas = new Atlas(SHEET.w, SHEET.most);
    for (const [i, part] of RIDEOUT_PARTS.entries()) {
      part(atlas);
      yield (i + 1) / (RIDEOUT_PARTS.length + 1);
    }
    atlas.pack();
    yield 1;
    this.atlas = atlas;
    this.back = new SammyBack(this.host.sammy.bmp);
    this.view = new StreetView(atlas);
  }

  /** Paints on the side until all of it is there, in the time that is left over. `busy`: milliseconds the last picture took, painting included. */
  prepare(busy: number): boolean {
    return this.paintFor(Math.max(SLICE.least, Math.min(SLICE.most, PICTURE - busy + this.spent)));
  }

  private paintFor(ms: number): boolean {
    this.spent = 0;
    if (this.ready) return true;
    this.work ??= this.paint();
    const from = performance.now();
    while (this.spent < ms) {
      const { done, value } = this.work.next();
      this.spent = performance.now() - from;
      if (done) {
        this.work = null;
        this.done = 1;
        return true;
      }
      this.done = value;
    }
    return false;
  }

  /** Behind the closed iris. True as soon as it can open. A picture that has come up stays long enough to be seen. */
  wait(dt: number): boolean {
    // Not before: its sounds would be in the way of those the hills need first.
    this.host.audio.openRideOut();
    const there = this.paintFor(RUSH);
    this.waited += dt;
    if (!there || (this.waited > PATIENCE && this.waited < PATIENCE + STAYS)) return false;
    this.rush = false;
    this.waited = 0;
    return true;
  }

  /** Whether there is a picture for those who wait. */
  get waiting(): boolean {
    return this.waited > PATIENCE;
  }

  // ------------------------------------------------------------------ the ride

  /** To the red light on the evening that is open. The street is never the same twice. Whoever comes back at once has a quicker light, whoever has never been here a longer one. */
  begin({ open: n }: Evenings, briefed: string[]): void {
    const { host } = this;
    const again = n === this.last;
    this.last = n;
    const waits = again ? WAITS.again : n === 1 && !briefed.includes('rideout') ? WAITS.ever : WAITS.first;
    const ride = new RideOut(this.street || 1 + Math.floor(Math.random() * 0x3fffffff), waits, n);
    this.ride = ride;
    ride.listener = (h) => this.hear(h);
    this.view!.reset(ride, ride.evening);
    this.hud.reset(ride, briefed);
    host.renderer.useSheet(this.atlas);
    host.input.street = true;
    host.input.letGo();
    host.announce(`Ride out, evening ${n}. Harlem, twelve riders, a red light. ${whoGoesOn(ride.evening).toLowerCase()}.`);
  }

  /** The result is up and leaves this share of the picture free, above it or to its left. The street moves there. */
  moor(free: number): void {
    this.view!.free = free;
  }

  end(): void {
    if (!this.ride) return;
    this.ride = null;
    this.host.renderer.sammy.size = 1;
    this.host.renderer.useSheet(null);
    this.host.input.street = false;
  }

  private hear(h: Happening): void {
    const { ride, view, host } = this;
    view!.react(h, ride!);
    this.hud.react(h, ride!);
    host.audio.rideOut(h, ride!);
    if (h.kind === 'hit' && (h.by === 'sammy' || h.who === 'sammy')) {
      host.buzz(h.who === 'sammy' ? 26 : 12);
      // A balloon bursts far ahead: nobody feels that in his arm. Unless it is right beside him.
      if (h.weapon !== 'balloon' || Math.abs(h.z - ride!.sammy.z) < 3) host.stop(ride!.riders.find((b) => b.id === h.who)!.down ? TOPPLES : LANDS);
    } else if (h.kind === 'bump' && h.who === 'sammy') {
      host.buzz(34);
      host.stop(h.crash ? CRASHES : LANDS);
    } else if (h.kind === 'land') host.buzz(14);
    else if (h.kind === 'block') host.buzz(12, 40, 12, 40, 24);
  }

  step(dt: number, live: boolean): void {
    const { ride, hands } = this;
    if (!ride) return;
    if (!live) Object.assign(hands, idle());
    else if (this.pilot) return ride.step(this.pilot.decide(ride, dt), dt);
    else this.host.input.deal(hands, ride.nimble * dt);
    ride.step(hands, dt);
  }

  /** Everything but the interface. `rest`: seconds since the last step. `dt`: seconds of the ride since the last picture, `wall` those of the person watching. */
  draw(time: number, rest: number, dt: number, wall: number): void {
    const { ride, view, back, host } = this;
    if (!ride || !view || !back) return;
    const { renderer, sammy } = host;
    ride.ahead(rest);
    // He first: the view has to know where his hand is.
    back.draw(sammy.look, ride.sammy, time);
    view.hand = back.hand;
    view.tyre = back.tyre;
    view.shakeScale = host.camera.shakeScale;
    view.draw(renderer, ride, host.particles, time, dt, wall, host.calm());
    ride.behind();
    ride.frame = view.half;
    const { sammy: at } = renderer;
    at.x = view.sammyAt.x - back.cx * view.size;
    at.y = view.sammyAt.y - back.cy * view.size;
    at.size = view.size;
    at.on = spared(ride.sammy);
    at.echo = 0;
    renderer.sammyTexture.needsUpdate = true;
  }

  /** Where he is in the picture, for the iris. */
  get middle(): { x: number; y: number } {
    const { view } = this;
    return view ? { x: view.sammyAt.x, y: view.sammyAt.y - 40 } : { x: 0, y: 0 };
  }

  /** From where to where he reaches in the picture, with what he holds. */
  get span(): { top: number; bottom: number } {
    const { ride, view, back, atlas } = this;
    if (!ride || !view || !back || !atlas) return { top: 0, bottom: 0 };
    const { y } = view.sammyAt;
    const { weapon } = ride.sammy;
    let [top, bottom] = [y - TALL, y + 4];
    if (weapon && back.hand) {
      // All drawings of a worn loaf have the height of the new one. An open umbrella is as high as it is wide.
      const art = atlas.get(weaponSprite(weapon, back.hand.k, 0));
      const at = y - back.hand.y;
      top = Math.min(top, at - Math.max(art.ay, weapon === 'umbrella' ? art.w : 0));
      bottom = Math.max(bottom, at + art.h - art.ay);
    }
    return { top, bottom };
  }

  get air(): StreetView['air'] {
    return this.view!.air;
  }

  display(ui: Ui, dt: number, pad: boolean, quiet: boolean): void {
    if (this.ride && this.view) this.hud.draw(ui, this.ride, this.view, this.host.renderer, dt, pad, quiet);
  }
}

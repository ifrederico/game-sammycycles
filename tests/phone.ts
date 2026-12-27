import { BIG, TINY, textWidth, type Face } from '../src/art/Font.ts';
import type { Atlas, Sprite } from '../src/art/Atlas.ts';
import { Effects, type Stagehands } from '../src/game/Effects.ts';
import { PPM } from '../src/game/GameConfig.ts';
import type { RideSetup } from '../src/game/GameModes.ts';
import { Session } from '../src/game/Session.ts';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { CameraRig, type CameraSubject, heed } from '../src/rendering/Camera.ts';
import type { Renderer } from '../src/rendering/Renderer.ts';
import { Progression, deed } from '../src/systems/Progression.ts';
import { Storage } from '../src/systems/Storage.ts';
import { HUD, type Anchor } from '../src/ui/HUD.ts';
import { Ui, type Align } from '../src/ui/Ui.ts';
import { World } from '../src/world/World.ts';
import { Rng } from '../src/utils/Random.ts';

/** Something that was printed in one picture, in interface pixels. */
export interface Print {
  what: string;
  /** Lettering, or a drawing. */
  text: boolean;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const FRAME = 1 / 60;

/** An object that does nothing, whatever is asked of it. */
const mute = (): never => new Proxy(() => {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : mute()), apply: () => mute() }) as never;

/** Notes down what is printed instead of drawing it. */
class Paper extends Ui {
  prints: Print[] = [];

  constructor(w: number, h: number) {
    const sprite = { w: 16, h: 16, ax: 0, ay: 0, u: 0, v: 0 } as unknown as Sprite;
    super({ uiW: w, uiH: h, open: () => {}, batch: mute() } as unknown as Renderer, { has: () => true, get: () => sprite } as unknown as Atlas);
    this.touch = true;
  }

  private note(face: Face, text: string, x: number, y: number, align: Align, scale: number): number {
    const w = textWidth(face, text) * scale;
    const x0 = align === 0 ? x : align === 1 ? x - w / 2 : x - w;
    if (text) this.prints.push({ what: text, text: true, x0, y0: y, x1: x0 + w, y1: y + face.height * scale });
    return w;
  }

  override say(s: string, x: number, y: number, _rgb = 0, align: Align = 0, scale = 1): number { return this.note(BIG, s, x, y, align, scale); }
  override type(s: string, x: number, y: number, _rgb = 0, align: Align = 0, scale = 1): number { return this.note(BIG, s, x, y, align, scale); }
  override small(s: string, x: number, y: number, _rgb = 0, align: Align = 0, scale = 1): number { return this.note(TINY, s, x, y, align, scale); }
  override fine(s: string, x: number, y: number, _rgb = 0, align: Align = 0, scale = 1): number { return this.note(TINY, s, x, y, align, scale); }
  override wave(s: string, x: number, y: number, _rgb: number, _amount: number, scale = 1): void { this.note(BIG, s, x, y, 1, scale); }
  override plate(x: number, y: number, w: number, h: number): void { this.prints.push({ what: 'plate', text: false, x0: x, y0: y, x1: x + w, y1: y + h }); }
  override icon(name: string, x: number, y: number): number {
    this.prints.push({ what: name, text: false, x0: x, y0: y, x1: x + 16, y1: y + 16 });
    return 16;
  }
  override stamp(name: string, x: number, y: number, _alpha = 1, _rgb = 0, scale = 1): void {
    const r = (Number(/\d+$/.exec(name)?.[0] ?? 16) * scale) / 2;
    this.prints.push({ what: name, text: false, x0: x - r, y0: y - r, x1: x + r, y1: y + r });
  }
}

/** A thumb that goes by the road: seconds between seeing and doing, and how often it does not notice at all. */
export interface Thumb {
  lag: readonly [number, number];
  miss: number;
}
export const LATE: Thumb = { lag: [0.12, 0.42], miss: 0.16 };

/**
 * A phone held upright, without its glass: the ride, the camera, the referee's words and the whole interface, as the game puts them
 * together, and in the end a list of what was printed. For whoever wants to know what a player gets to read.
 */
export class Phone {
  readonly store = new Storage(null);
  readonly progress = new Progression(this.store);
  readonly session = new Session();
  readonly hud = new HUD();
  readonly camera = new CameraRig();
  readonly ui: Paper;
  readonly held = new Set<string>();
  private readonly effects: Effects;
  private readonly subject: CameraSubject = { x: 0, y: 0, vy: 0, speed: 0, ground: 0, ahead: 0, low: 0, average: 0, boosting: false, reach: 0, diving: false, wide: 0, hole: 0, edge: 0, rush: 0 };
  private readonly anchor: Anchor;
  private readonly base: readonly [number, number];
  private next = 0;
  private rng = new Rng(1);
  private want = false;
  private down = false;
  private lag = 0;
  time = 0;

  constructor(cssW = 390, cssH = 700) {
    const tall = cssW / cssH < 1.35;
    const bw = tall ? Math.round(250 + 114 * Math.min(1, Math.max(0, (cssW / cssH - 0.45) / 0.9))) : Math.round(270 * Math.min(cssW / cssH, 2.7));
    this.base = [bw, tall ? Math.round((bw * cssH) / cssW) : 270];
    const css = Math.max(cssH / this.base[1], 1.72);
    this.ui = new Paper(Math.round(cssW / css), Math.round(cssH / css));
    const { camera, ui, session, hud } = this;
    camera.viewW = this.base[0];
    camera.viewH = this.base[1];
    camera.tall = tall ? Math.min(1, (1.35 - cssW / cssH) / 0.8) : 0;
    camera.anchorY = 0.72;
    this.anchor = {
      x: 0, y: 0,
      toX: (m) => ((m * PPM - camera.px + this.base[0] * camera.zoom * camera.anchorX) * ui.w) / (this.base[0] * camera.zoom),
      toY: (m) => ((camera.py + this.base[1] * camera.zoom * camera.anchorY - m * PPM) * ui.h) / (this.base[1] * camera.zoom),
    };
    this.effects = new Effects({
      session, hud, camera, progress: this.progress, audio: mute(), animator: new Proxy({ downAgain: () => false } as Record<string | symbol, unknown>, { get: (o, k) => o[k] ?? mute() }), leap: mute(), pose: mute(), world: { props: { cheer: () => {} } },
      particles: { family: () => [], emit: () => {}, rings: mute() }, stop: () => {}, say: () => {}, over: () => {}, live: () => true, buzz: () => {}, calm: () => false,
    } as unknown as Stagehands);
    session.listener = this.effects;
    // From now on it knows how large it is.
    ui.begin(0);
  }

  /** `store.data.rides` says the how manieth ride it is. */
  begin(seed: number, more: Partial<RideSetup> = {}): void {
    const { session, store, progress, hud } = this;
    const stage = more.stage ?? 0;
    const { rides, told } = store.data;
    const intro = stage === 0 && (rides < 3 || !told.ride);
    session.start({ mode: 'endless', seed, stage, stay: false, intro, auto: false, best: progress.bestFor('endless'), ...(intro && !told.ride ? { first: true } : {}), ...more });
    hud.reset(session.setup.first);
    this.effects.reset();
    progress.begin();
    progress.visit(stage);
    hud.arrive(stage, 0);
    this.rng = new Rng(seed ^ 77);
    this.want = this.down = false;
    this.lag = this.next = 0;
    this.look();
    this.camera.snap(this.subject);
  }

  /** The ride is over: it is written into the book. */
  file(): void {
    this.progress.reward(this.session);
    this.progress.finish(this.session);
  }

  private look(): void {
    const { session, subject: s } = this;
    const { bike, track } = session;
    Object.assign(s, {
      x: bike.cx, y: bike.cy, vy: bike.vy, speed: bike.speed, ground: session.surfaceY(bike.cx, bike.cy), ahead: World.ahead(track, bike.cx, bike.speed),
      average: World.average(track, bike.cx), boosting: bike.boosting, diving: bike.diving,
    });
    s.low = Math.min(s.ground, World.lowest(track, bike.cx, bike.speed));
    heed(s, track.warned(bike.cx));
  }

  /** What a thumb does that goes by the road alone. */
  thumb(t: Thumb): void {
    const { session, rng } = this;
    const { bike } = session;
    const curve = bike.platform && bike.mode === 'ground' ? bike.platform.curve : session.track.ground;
    const seen = curve.slope(bike.cx + bike.speed * 0.16) < -0.08;
    if (seen !== this.want) {
      this.want = seen;
      this.lag = rng.range(t.lag[0], t.lag[1]) + (rng.chance(t.miss) ? 0.5 : 0);
    }
    this.lag -= FRAME;
    if (this.lag <= 0) this.down = this.want;
    session.input.dive = this.down;
  }

  /** One picture later. Returns what is printed in it. */
  picture(): readonly Print[] {
    const { session, hud, ui, camera, subject, anchor, store } = this;
    for (let t = 0; t < FRAME - 1e-9; t += PHYSICS_DT) session.step(PHYSICS_DT);
    this.time += FRAME;
    this.look();
    camera.update(subject, FRAME);
    this.effects.update(FRAME);
    if ((this.next -= FRAME) < 0 && session.phase === 'riding') {
      this.next = 0.5;
      for (const g of this.progress.check(session)) hud.say(g.name, 'icon-trophy', false, deed(g, false));
    }
    anchor.x = anchor.toX(session.bike.cx);
    anchor.y = anchor.toY(session.bike.cy);
    ui.prints = [];
    ui.begin(this.time);
    const { data } = store;
    // What the game tells the interface before every picture.
    hud.skills = data.skills;
    hud.told = data.told;
    if (session.phase === 'over') return ui.prints;
    hud.draw(ui, session, anchor, data.settings, FRAME);
    if (ui.touch) hud.touchButtons(ui, session, anchor, this.held);
    return ui.prints;
  }
}

import type { ArtBook } from '../art/index.ts';
import { createPose } from '../physics/BicyclePhysics.ts';
import { BIKE, PHYSICS, PHYSICS_DT } from '../physics/PhysicsConfig.ts';
import { SammyAnimator } from '../player/Animation.ts';
import { Leap } from '../player/Leap.ts';
import { SammyArt } from '../player/SammyArt.ts';
import { stand } from '../player/Stand.ts';
import { Autopilot } from '../player/Autopilot.ts';
import { CameraRig, LEASH, LEAVES, type CameraSubject, heed } from '../rendering/Camera.ts';
import { Particles } from '../rendering/Particles.ts';
import { MARGIN, Renderer, type VisualMode } from '../rendering/Renderer.ts';
import { Audio, type RideSound } from '../systems/Audio.ts';
import { Spots } from '../systems/StreetSound.ts';
import { Input, type Press, type TouchZone } from '../systems/Input.ts';
import { canVibrate } from '../systems/Install.ts';
import { Progression, deed, itemsFor, lookFrom } from '../systems/Progression.ts';
import { Storage } from '../systems/Storage.ts';
import { GameOver } from '../ui/GameOver.ts';
import { HUD, type Anchor } from '../ui/HUD.ts';
import type { RideOut } from '../rideout/RideOut.ts';
import { AtTheRiver } from '../ui/AtTheRiver.ts';
import type { Screen, ScreenId, Shell, Trying } from '../ui/Screen.ts';
import { Album, LockerMenu, PauseMenu, SettingsMenu } from '../ui/Screens.ts';
import { besideTitle } from '../ui/TitlePlan.ts';
import { drawRedLight } from '../ui/RedLight.ts';
import { TitleScreen, streetLine } from '../ui/TitleScreen.ts';
import { Ui } from '../ui/Ui.ts';
import { Encore, below } from '../replay/Encore.ts';
import { caption, handOver } from '../replay/EncoreUi.ts';
import { Recorder } from '../replay/Tape.ts';
import { clamp, clamp01, damp, lerp, smoothstep } from '../utils/Math.ts';
import { RUSSIAN_HILL, STAGES } from '../world/Stages.ts';
import { hillsBetween } from '../world/Track.ts';
import { FIXED_WEATHER, Weather } from '../world/Weather.ts';
import { World } from '../world/World.ts';
import { Effects, type Stagehands } from './Effects.ts';
import { GAME, PPM } from './GameConfig.ts';
import { GameLoop } from './GameLoop.ts';
import { dayKey, type ModeId, type RideSetup } from './GameModes.ts';
import { GameState } from './GameState.ts';
import { Outing } from './Outing.ts';
import { Session } from './Session.ts';
import { Tempo } from './Tempo.ts';

/** So many seconds after the mouse was moved, its pause button is still there. */
const POINTING = 2.5;

/** Puts the ride, the city, the band and the menus on one stage, and keeps them in step. */
export class Game implements Shell, Stagehands {
  readonly art: ArtBook;
  readonly renderer: Renderer;
  readonly store = new Storage();
  readonly progress = new Progression(this.store);
  readonly session = new Session();
  readonly loop: GameLoop;
  readonly camera = new CameraRig();
  readonly world: World;
  readonly weather: Weather;
  readonly particles: Particles;
  readonly sammy = new SammyArt();
  readonly animator = new SammyAnimator();
  readonly audio = new Audio(this.store.data.settings);
  /** Whether the device asks for less motion. */
  private readonly gentle = matchMedia('(prefers-reduced-motion: reduce)');
  readonly input: Input;
  readonly ui: Ui;
  readonly hud = new HUD();
  readonly effects: Effects;
  /** The ride-out, seen from behind. While it is on, it takes the place of the session and of the picture from the side. */
  readonly outing: Outing;
  readonly state = new GameState();
  /** Seconds since the page opened, and of city life (stops on pause). */
  time = 0;
  worldTime = 0;

  /** The best moment behind the results. */
  readonly encore = new Encore(this, () => this.picture());
  private recorder: Recorder | null = null;
  private posing = false;

  readonly pose = createPose();
  readonly leap = new Leap();
  private readonly road = (x: number): number => this.session.track.ground.y(x);
  private readonly subject: CameraSubject = { x: 0, y: 0, vy: 0, speed: 0, ground: 0, ahead: 0, low: 0, average: 0, boosting: false, reach: 0, diving: false, wide: 0, hole: 0, edge: 0, rush: 0 };
  private readonly eye = new Autopilot();
  readonly anchor: Anchor;
  private readonly screens: Record<ScreenId, Screen>;
  private readonly results: GameOver;
  private readonly river: AtTheRiver;
  private stack: ScreenId[] = [];
  /** Iris between two rides. */
  private wipe = { t: 1, half: 0.16, then: null as (() => void) | null };
  /** Whoever pressed the button looked away before the ride had begun. */
  private absent = false;
  private readonly tempo = new Tempo();
  private nextCheck = 0;
  private dry = false;
  private slowFrames = 0;
  /** The painter of the ride-out had his share of this picture. */
  private painting = false;
  private fastFrames = 0;
  /** Full screen is being left on purpose, with the F key or the button. */
  private leaving = false;
  /** Pixels per CSS pixel the picture was last sized for. */
  private density = 0;
  /** Frame time that fewer pixels did not improve: the screen's own rhythm, not a slow machine. */
  private pace = 0;
  /** A drop in quality on probation. */
  private trial: { ms: number; from: number; t: number } | null = null;
  /** Seconds of smooth running before the full picture gets another chance. Doubles with every drop. */
  private patience = 22;
  /** Where he rides behind the title and its menus, as a share of the picture from the left. Below 0 it has yet to be chosen. */
  private aside = -1;
  /** On a phone held upright, how far down the street passes there. */
  private level = -1;
  /** How high above the line of the camera he was when he had been put back on the road for the last time. */
  private perch: number | null = null;
  private readonly probe: HTMLElement;
  private readonly said: HTMLElement | null;
  private readonly noise: RideSound = { riding: false, alone: true, speed: 0, danger: 0, grounded: true, push: 0, crank: 0, air: 0, boosting: false, multiplier: 1, under: false, rain: 0, paused: false, energy: 0, x: 0, height: 0, vy: 0, airTime: 0, feat: false, ahead: Infinity, surface: 'street', wet: 0, snow: 0 };
  private readonly spots = new Spots();
  private dimmed = 0;
  private readonly canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement, art: ArtBook) {
    this.canvas = canvas;
    this.said = document.getElementById('said');
    this.art = art;
    const { atlas } = this.art;
    this.renderer = new Renderer(canvas, this.sammy.bmp.data, this.sammy.bmp.w);
    this.renderer.batch.white = this.art.white;
    for (const [face, set] of this.art.faces) this.renderer.batch.registerFace(face, set);
    this.renderer.setAtlas(atlas);
    this.world = new World(atlas);
    this.weather = new Weather(atlas);
    this.world.weather = this.weather;
    this.weather.nature = this.world.nature;
    // Steam drifts a little. It must not stand in front of what lies on the road.
    this.weather.clear = (x0, x1, track) => this.world.props.free(x0, x1, track);
    this.particles = new Particles(atlas);
    this.ui = new Ui(this.renderer, atlas);
    this.effects = new Effects(this);
    this.outing = new Outing(this);
    this.session.listener = this.effects;
    this.world.metro.onTrain = (near) => {
      if (this.live() && !this.encore.session) this.audio.pass('train', 0.9 * near, 1);
    };
    let flutter = -9;
    this.world.critters.onScatter = (kind, near) => {
      if ((kind !== 'pigeon' && kind !== 'gull') || near > 40 || this.time - flutter < 3.2 || this.encore.session) return;
      flutter = this.time;
      this.audio.play('pigeons', this.live() ? 1 : 0.8);
    };
    this.weather.onThunder = () => this.audio.play('thunder', 0.8);
    this.weather.onSplash = () => {
      if (this.live() && !this.encore.session) this.audio.play('splash', 0.55);
    };

    const layer = this.renderer.layers.street;
    const { renderer } = this;
    this.anchor = {
      x: 0, y: 0,
      toX: (m) => ((m * PPM - layer.ix - (layer.shift.x - MARGIN)) * renderer.uiW) / renderer.seenW,
      toY: (m) => ((layer.iy - m * PPM + MARGIN - layer.shift.y) * renderer.uiH) / renderer.seenH,
    };

    this.results = new GameOver(this);
    this.river = new AtTheRiver(this);
    this.screens = {
      title: new TitleScreen(this), settings: new SettingsMenu(this),
      locker: new LockerMenu(this), album: new Album(this), pause: new PauseMenu(this), over: this.results, river: this.river,
    };

    this.input = new Input(canvas, {
      press: (p) => this.press(p),
      tap: (x, y) => this.tap(x, y),
      hover: (x, y) => this.pointAt(x, y),
      drag: (x, y) => {
        this.pointAt(x, y);
        const hot = this.ui.hit(this.ui.mx, this.ui.my);
        if (hot) this.top?.drag?.(hot.id, (this.ui.mx - hot.x) / hot.w);
      },
      grab: (x, y) => {
        this.pointAt(x, y);
        const hot = this.ui.hit(this.ui.mx, this.ui.my);
        return this.top?.grab?.(hot?.id ?? null, hot ? (this.ui.mx - hot.x) / hot.w : 0) ?? false;
      },
      scroll: (dy) => this.top?.scrollBy?.(dy * this.ui.h),
      flick: (dir) => {
        if (!this.wipe.then) this.top?.flick?.(dir);
      },
      wake: () => {
        this.audio.wake();
        if (!this.audio.playing) this.audio.place(this.session.stage);
      },
      away: () => this.wait(),
    });

    document.addEventListener('visibilitychange', () => this.audio.sleep(document.hidden));
    // The graphics chip can be taken away for a moment. Nobody should ride blind until it is back.
    canvas.addEventListener('webglcontextlost', () => this.wait());
    canvas.addEventListener('webglcontextrestored', () => this.renderer.warm());

    this.probe = document.createElement('div');
    this.probe.style.cssText =
      'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.appendChild(this.probe);
    addEventListener('resize', () => this.resize());
    // The browser keeps Escape for itself in full screen, so leaving that way has to count as a pause.
    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && !this.leaving) this.pause();
      this.leaving = false;
      this.resize();
    });
    addEventListener('pagehide', () => {
      if (this.state.now === 'ride') this.file();
      this.store.save();
    });
    addEventListener('storage', (e) => {
      if (e.key !== GAME.saveKey) return;
      this.store.reload();
      this.settingsChanged();
      this.lookChanged();
    });
    addEventListener('orientationchange', () => setTimeout(() => this.resize(), 120));

    this.gentle.addEventListener('change', () => this.settingsChanged());

    this.loop = new GameLoop((dt) => this.step(dt), (blend, dt) => this.draw(blend, dt));
    this.resize();
    this.renderer.warm();
    this.settingsChanged();
    this.lookChanged();
    this.toTitle();
    this.wipe = { t: 0, half: 0.5, then: null };
    this.wipe.t = 0.5;
  }

  start(): void {
    this.loop.start();
  }

  // ------------------------------------------------------------------ states

  live(): boolean {
    return this.state.now === 'ride' || this.state.now === 'over';
  }

  /** Milliseconds on, off, on … for hands that hold the game. */
  buzz(...pattern: number[]): void {
    if (this.calm()) return;
    if (this.input.touch && canVibrate()) navigator.vibrate(pattern);
    // Motors need longer than a phone to be felt at all.
    const longest = Math.max(...pattern);
    this.input.rumble(50 + longest * 2.6, Math.min(1, 0.22 + longest / 80));
  }

  calm(): boolean {
    return this.store.data.settings.reduced ?? this.gentle.matches;
  }

  private get top(): Screen | null {
    const id = this.stack[this.stack.length - 1];
    return id ? this.screens[id] : null;
  }

  private open(id: ScreenId): void {
    this.stack.push(id);
    this.screens[id].open?.();
    this.input.menus = true;
  }

  private toTitle(): void {
    this.state.to('title');
    this.stack = [];
    this.aside = this.level = -1;
    this.begin({ mode: 'endless', seed: 20 + Math.floor(Math.random() * 400), stage: 0, stay: true, intro: false, auto: true, best: 0 });
    this.open('title');
    this.audio.place(0);
  }

  /** Sets the stage for a ride. */
  private begin(setup: RideSetup): void {
    this.outing.end();
    this.session.start(setup);
    this.roll(setup);
    this.world.reset(setup.seed);
    this.weather.reset(setup.seed, FIXED_WEATHER[this.chosen('weather')]!, setup.stage);
    this.animator.reset();
    this.leap.reset();
    this.particles.clear();
    this.hud.reset(setup.first);
    this.effects.reset();
    this.audio.fresh();
    this.progress.begin();
    this.nextCheck = 0;
    this.tempo.reset();
    this.loop.timeScale = 1;
    // The same course is the same city every time, down to where everybody walks.
    this.worldTime = 0;
    this.watch(0);
    this.camera.snap(this.subject);
    this.input.letGo();
  }

  /** A new recording. */
  private roll(setup: RideSetup): void {
    this.encore.stop();
    this.recorder = this.session.recorder = setup.auto ? null : new Recorder(setup);
  }

  /** One frame at the top of the jump, with a caption instead of the results. */
  private picture(): void {
    if (!this.encore.pose()) return;
    // Pigeons and leaves take their places a moment after the scene is set.
    this.world.update(this.renderer, this.encore.session!, this.particles, 1 / 60);
    this.posing = true;
    this.draw(0, 0);
    this.posing = false;
    handOver(this.canvas, `sammy-cycles-${dayKey()}.png`, (ok) => this.announce(ok ? 'Picture saved' : 'The picture could not be saved'));
  }

  /** What is chosen in the locker, if it is his. */
  private chosen(slot: 'mode' | 'weather'): number {
    const at = this.store.data.settings[slot];
    const item = itemsFor(slot)[at];
    return item && this.progress.owns(item) ? at : 0;
  }

  play(mode: ModeId, more: Partial<RideSetup> = {}): void {
    const setup: RideSetup = {
      mode, stage: 0, stay: false, auto: false, intro: false, best: this.progress.bestFor(mode), lost: this.store.data.lost,
      seed: 1 + Math.floor(Math.random() * 1e9),
      ...more,
    };
    // The hand-made opening teaches. Who has seen it a few times gets a new road from the first meter.
    const { rides, told } = this.store.data;
    setup.intro = setup.stage === 0 && !setup.stay && (rides < 3 || !told.ride);
    // The one line that explains the one button is read on level road.
    if (setup.intro && !told.ride) setup.first = true;
    this.store.data.lastMode = mode;
    this.store.saveSoon();
    this.cut(() => {
      this.stack = [];
      this.input.menus = false;
      this.state.to('ride');
      this.begin(setup);
      this.progress.visit(setup.stage);
      this.audio.place(setup.stage);
      this.hud.arrive(setup.stage, 0);
      this.audio.play('go', 0.8);
      this.announce(`${STAGES[setup.stage]!.name}. Ride!`);
      if (this.absent) this.pause();
    });
  }

  /** The ride-out that is on, or whose results are up. */
  get tour(): RideOut | null {
    return this.outing.ride;
  }

  /** To the red light in Harlem, on the evening that is open. The other ride makes room: what stands behind it meanwhile is nobody's and never moves. */
  rideOut(): void {
    this.outing.rush = true;
    this.cut(() => {
      this.stack = [];
      this.input.menus = false;
      this.state.to('ride');
      this.begin({ mode: 'rideout', seed: 1, stage: 0, stay: true, intro: false, auto: true, best: 0 });
      this.outing.begin(this.store.data.evening, this.store.data.briefed);
      if (this.absent) this.pause();
    });
  }

  moor(free: number): void {
    this.outing.moor(free);
  }

  /** Same ride once more. From key press to pedals in under a third of a second. */
  again(): void {
    if (this.tour) return this.rideOut();
    const { setup } = this.session;
    if (setup.auto) return;
    if (this.state.now === 'ride' || this.state.now === 'pause') this.file();
    this.play(setup.mode, { stage: setup.stage, stay: setup.stay });
  }

  get pumping(): boolean {
    return this.input.pumping;
  }

  pause(): void {
    if (this.state.now !== 'ride') return;
    this.state.to('pause');
    // A phone may throw a page away while nobody looks at it.
    this.file();
    this.input.letGo();
    this.open('pause');
    this.audio.play('menu-back');
  }

  /** Nobody is looking. A ride that is about to begin waits at its start. */
  private wait(): void {
    if (this.wipe.then) this.absent = true;
    else this.pause();
  }

  resume(): void {
    if (this.state.now !== 'pause') return;
    this.stack = [];
    this.input.menus = false;
    this.input.letGo();
    this.state.to('ride');
    this.audio.play('menu-ok');
  }

  quit(): void {
    if (this.state.now === 'pause') this.file();
    this.audio.play('menu-back');
    this.cut(() => this.toTitle());
  }

  /** A ride that is still going on has no place in the empty book. */
  erase(): void {
    this.store.wipe();
    this.settingsChanged();
    this.lookChanged();
    if (this.state.now === 'pause') this.cut(() => this.toTitle());
  }

  go(screen: ScreenId): void {
    // He has to be there with his clothes from the first picture on.
    if (screen === 'locker') this.cut(() => this.dress());
    else this.open(screen);
  }

  /** The locker, with him in the next dip and the camera at rest in front of him. */
  private dress(): void {
    const { camera, session } = this;
    this.open('locker');
    session.rest();
    this.particles.clear();
    this.animator.reset();
    this.watch(0);
    camera.snap(this.subject);
    // How much room the plate leaves is known once it has been laid out.
    this.drawUi(0);
    this.aside = this.level = -1;
    camera.near = 0.5;
    for (let i = 0; i < 180; i++) {
      if (this.ui.portrait) this.makeRoom(1 / 60);
      camera.update(this.subject, 1 / 60);
      this.stepAside(1 / 60);
    }
  }

  back(): void {
    if (this.stack.length > 1) {
      this.stack.pop();
      this.lookChanged();
      const { top } = this;
      if (top?.again) top.again();
      else top?.open?.();
      this.store.save();
    }
  }

  /** Runs `then` behind a closed iris. */
  private cut(then: () => void): void {
    if (this.wipe.then) return;
    this.absent = false;
    this.wipe = { t: 0, half: 0.14, then };
  }

  /** Writes the ride so far into the book. */
  private file(): void {
    // A ride-out counts when it gets to the river, and not before.
    if (this.session.setup.auto) return;
    this.progress.finish(this.session);
    this.store.save();
  }

  over(): void {
    if (this.live()) this.audio.play('game-over', 0.9);
  }

  private showResults(): void {
    const goals = this.progress.reward(this.session);
    const outcome = this.progress.finish(this.session);
    this.store.save();
    const best = (outcome.best && outcome.bestBefore > 0) || outcome.points > 0;
    if (this.recorder) this.encore.begin(this.recorder.tape(), this.recorder.highlights.best, best ? 2.2 : 0.9);
    this.results.show(outcome, goals, this.effects.fell);
    this.state.to('over');
    this.stack = [];
    this.open('over');
    this.announce(this.results.spoken());
    if (best) {
      this.animator.celebrate(2.4);
      this.effects.confetti(40, this.session.bike.cx, this.session.bike.cy + 3);
    }
    if (goals.length) this.audio.play('unlock', 0.9);
  }

  // ------------------------------------------------------------------ settings and small services

  stop(seconds: number): void {
    if (!this.calm()) this.tempo.stop(seconds);
  }

  say(text: string): void {
    this.announce(text);
  }

  /** For screen readers. */
  announce(text: string): void {
    if (this.said) this.said.textContent = text;
  }

  sound(name: string): void {
    this.audio.play(name);
  }

  settingsChanged(): void {
    const calm = this.calm();
    this.audio.useSettings(this.store.data.settings);
    this.camera.shakeScale = calm ? 0 : 1;
    this.renderer.blur.on = !calm;
    this.thin();
    this.world.detail = calm ? 0 : 1;
  }

  lookChanged(trying?: Trying): void {
    this.renderer.mode = (trying ? Number(trying.mode) : this.chosen('mode')) as VisualMode;
    this.world.neonNight = this.renderer.mode === 2 ? 0.87 : 0;
    // A ride keeps the sky it began with.
    if (this.state.now === 'title') this.weather.turn(FIXED_WEATHER[trying ? Number(trying.weather) : this.chosen('weather')]!);
    const old = this.sammy.look;
    const look = trying ? lookFrom(trying) : this.progress.look();
    this.sammy.look = look;
    // New clothes are something to be happy about.
    if (this.dressing && (Object.keys(look) as (keyof typeof look)[]).some((k) => look[k] !== old[k])) this.animator.celebrate(0.45);
  }

  private get dressing(): boolean {
    return this.state.now === 'title' && this.stack[this.stack.length - 1] === 'locker';
  }

  toggleMute(): void {
    const s = this.store.data.settings;
    s.muted = !s.muted;
    this.audio.useSettings(s);
    this.store.saveSoon();
    this.hud.say(s.muted ? 'SOUND OFF' : 'SOUND ON', s.muted ? 'icon-mute' : 'icon-sound', true);
    this.announce(s.muted ? 'Sound off' : 'Sound on');
  }

  toggleFullscreen(): void {
    this.leaving = document.fullscreenElement !== null;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
  }

  resize(): void {
    this.density = devicePixelRatio;
    this.renderer.resize(innerWidth, innerHeight, this.density || 1);
    const css = getComputedStyle(this.probe);
    const k = this.renderer.uiW / Math.max(1, innerWidth);
    const { inset } = this.ui;
    inset.t = Math.round(parseFloat(css.paddingTop) * k) || 0;
    inset.r = Math.round(parseFloat(css.paddingRight) * k) || 0;
    inset.b = Math.round(parseFloat(css.paddingBottom) * k) || 0;
    inset.l = Math.round(parseFloat(css.paddingLeft) * k) || 0;
    this.ui.corner = window.self !== window.top && !document.fullscreenElement ? Math.round(GAME.corner * k) : 0;
    this.ui.w = this.renderer.uiW;
    this.ui.h = this.renderer.uiH;
    this.zones();
  }

  /** Where the thumb buttons are, in fractions of the window. */
  private zones(): void {
    const { w, h, inset, thumb } = this.ui;
    const z: TouchZone[] = [
      { id: 'pause', x: 1 - (34 + inset.r) / w, y: 0, w: (34 + inset.r) / w, h: (30 + inset.t) / h },
      { id: 'boost', x: (thumb.x - 28) / w, y: (thumb.y - 27) / h, w: 1 - (thumb.x - 28) / w, h: 1 - (thumb.y - 27) / h },
    ];
    // No bigger than the discs and a finger's error: many hold with the left thumb, and next to a button that is still a dive.
    const y = 1 - (50 + inset.b) / h;
    const tall = (50 + inset.b) / h;
    z.push({ id: 'back', x: 0, y, w: (49 + inset.l) / w, h: tall });
    z.push({ id: 'forward', x: (49 + inset.l) / w, y, w: 46 / w, h: tall });
    this.touchZones = z;
    this.mouseZones = [{ id: 'pause', x: 1 - (32 + inset.r) / w, y: (64 + inset.t) / h, w: 28 / w, h: 24 / h }];
  }

  /** Seconds since the mouse was last moved or pressed. */
  private idle = 99;
  /** A mouse has no key to pause with. */
  private mouseZones: readonly TouchZone[] = [];
  private touchZones: readonly TouchZone[] = [];

  /** In a ride-out the glass has one button, and all the rest of it steers. */
  private get wayOut(): readonly TouchZone[] {
    return this.input.touch ? this.touchZones.slice(0, 1) : this.looksUp ? this.mouseZones : [];
  }

  /** There a mouse steers, so it moves all the time. Only one that is up where the button hangs is looking for it. */
  private get looksUp(): boolean {
    const { ui } = this;
    return this.idle < POINTING && ui.my >= 0 && ui.my < 96 && ui.mx > ui.w / 2;
  }

  // ------------------------------------------------------------------ input

  private press(p: Press): void {
    if (p === 'mute') return this.toggleMute();
    if (p === 'fullscreen') return this.toggleFullscreen();
    if (p === 'tune') return this.tune();
    if (this.wipe.then) return;
    if (this.top) {
      if (p === 'restart' && this.state.now === 'pause') this.again();
      else this.top.press(p);
      return;
    }
    if (this.state.now !== 'ride') return;
    if (p === 'back' || p === 'pause') this.pause();
    else if (p === 'restart') this.again();
    else if (p === 'ok') this.hurry();
  }

  /** Pressing again after the last fall skips straight to the result. */
  private hurry(): void {
    const s = this.session;
    if (s.phase === 'over' && s.overTime > 0.2) this.showResults();
  }

  private pointAt(x: number, y: number): void {
    this.idle = 0;
    this.ui.mx = x * this.ui.w;
    this.ui.my = y * this.ui.h;
  }

  private tap(x: number, y: number): void {
    this.pointAt(x, y);
    if (this.wipe.then) return;
    const { top } = this;
    if (top) {
      const hot = this.ui.hit(this.ui.mx, this.ui.my);
      top.tap(hot?.id ?? null, hot ? (this.ui.mx - hot.x) / hot.w : 0);
    } else this.hurry();
  }

  /** The physics tuning desk. Only exists in development builds. */
  private tune(): void {
    if (import.meta.env.DEV) void import('../ui/Tuning.ts').then((m) => m.toggleTuning());
  }

  // ------------------------------------------------------------------ ticking

  private step(dt: number): void {
    if (this.state.now === 'pause') return;
    if (this.tour) return this.outing.step(dt, this.state.now === 'ride' && !this.wipe.then);
    const { input } = this.session;
    if (this.state.now === 'ride') {
      const r = this.input.next();
      input.dive = r.dive;
      input.lean = r.lean;
      input.boost = r.boost;
    } else input.dive = input.boost = false;
    if (this.encore.session) return;
    this.session.step(dt);
  }

  private watch(blend: number): void {
    const scene = this.encore.session ?? this.session;
    const { bike, track } = scene;
    const p = bike.pose(blend, this.pose);
    const s = this.subject;
    s.x = p.cx;
    s.y = p.cy;
    s.vy = bike.vy;
    // On the later laps the clock runs faster, and the picture has to look as far ahead as he really gets.
    s.speed = scene.speed;
    s.ground = scene.surfaceY(p.cx, p.cy);
    s.ahead = World.ahead(track, p.cx, scene.speed);
    s.low = Math.min(s.ground, World.lowest(track, p.cx, scene.speed));
    s.average = World.average(track, p.cx);
    s.boosting = bike.boosting;
    s.diving = bike.diving;
    if (bike.mode !== 'air') s.reach = 0;
    else {
      const { hit, x } = this.eye.forecast(bike, track, bike.diving ? 0 : Infinity);
      if (hit) s.reach = x - bike.cx;
    }
    s.wide = scene.wide;
    heed(s, track.warned(p.cx));
    stand(p, scene);
    if (scene !== this.session) return;
    this.leap.apply(p, this.road);
    // It stays with the street while he falls out of it, and looks where he went.
    const { hole } = this.effects.plunge;
    if (hole && s.y < hole.y1 + BIKE.comHeight) [s.y, s.vy] = [hole.y1 + BIKE.comHeight, 0];
  }

  draw(blend: number, dt: number): void {
    const { renderer, state } = this;
    this.time += dt;
    state.time += dt;
    this.input.poll();
    this.input.zones = state.now !== 'ride' ? [] : this.tour ? this.wayOut : !this.input.touch ? (this.idle < POINTING ? this.mouseZones : []) : this.touchZones;
    this.ui.touch = this.input.touch;
    this.ui.keys = document.hasFocus();
    // A finger that is about to press something points at it. Any other points at nothing.
    if (this.input.touch && !this.input.pressing) this.ui.mx = this.ui.my = -1;

    // What the simulation has just been stepped by. A new speed counts from the next frame on.
    const passed = dt * this.loop.timeScale;
    this.loop.timeScale = this.tempo.next(dt);

    // Whoever looks at the title may want to ride out next. It is painted a little in every picture, as soon as the cards have come in, and
    // whoever rides in the hills first gives the painter time afterwards, when the numbers of the result have come to rest.
    const calm = state.now === 'title' ? state.time > 0.6 : state.now === 'over' && state.time > 3 && !this.encore.session;
    this.painting = calm && !this.outing.prepare(this.loop.busy);
    this.turnIris(dt);
    if (this.tour) return this.follow(blend, dt, passed);
    this.encore.update(dt);
    // The best moment takes the place of the finished ride.
    const session = this.encore.session ?? this.session;
    if (this.encore.session) blend = this.encore.blend;
    const wdt = state.now === 'pause' ? 0 : this.encore.session ? dt : passed;
    this.worldTime += wdt;
    const landed = this.leap.update(wdt);
    this.watch(blend);
    if (landed) this.effects.puff(this.pose.cx, this.pose.cy - 1);
    // On a phone held sideways, the street stays above the thumb buttons.
    const sideways = this.ui.touch && !this.ui.portrait && state.now !== 'title';
    this.camera.anchorY = sideways ? 0.66 : 0.72;
    // In front of the locker Sammy stops, and the camera comes close: this is about clothes.
    this.camera.near = this.dressing ? 0.5 : 1;
    this.camera.close = this.lies;
    this.camera.leash = LEASH;
    if (state.now === 'title' && this.ui.portrait) this.makeRoom(dt);
    // As soon as he is back on the road after his last fall, and before the results come up.
    const { phase, overTime } = this.session;
    if (phase === 'over' && overTime > 0.35 && this.ui.portrait) this.makeWay(smoothstep(0.35, 1.1, overTime));
    else this.perch = null;
    // Held upright, the deepest valley stays above them and the name of the place.
    const thumbs = this.ui.touch && this.ui.portrait && state.now !== 'title';
    this.camera.floor = sideways ? 4.4 : thumbs ? (((74 + this.ui.inset.b + this.ui.corner) / renderer.uiH) * renderer.seenH) / PPM : 1.9;
    this.camera.viewW = renderer.baseW;
    this.camera.viewH = renderer.baseH;
    this.camera.tall = renderer.tall;
    this.session.halt = this.dressing;
    this.encore.film(this.pose, dt, this.ui);
    this.world.leaping = this.leap.on && !this.encore.session;
    if (wdt > 0) {
      if (!this.encore.session) this.camera.update(this.subject, wdt);
      this.world.update(renderer, session, this.particles, wdt);
      this.effects.update(wdt);
      this.particles.update(wdt, 1.5 + this.weather.skies.wind * 9, this.world.nature.wind);
      this.animator.update(session.bike, this.pose, wdt, this.subject.ground, session.danger, this.encore.session ? undefined : this.effects.plunge);
    }
    if (state.now === 'ride') this.rideRules(dt);
    if (state.now === 'title') this.stepAside(dt);

    this.sammy.draw(this.animator.pose);
    renderer.sammyTexture.needsUpdate = true;
    renderer.blur.open(this.camera, wdt > 0 && !this.dressing ? 1 : 0, dt);
    this.world.quiet = state.now === 'title';
    this.world.rider = this.pose;
    this.world.lift = this.animator.pose.hop;
    this.world.draw(renderer, session, this.camera, this.worldTime, this.particles);
    this.placeSammy(dt);
    if (this.posing) this.sign();
    else this.drawUi(dt);
    this.paint(dt);
    renderer.render(this.world.air, this.worldTime);
    this.listen(dt);
    this.govern(dt);
  }

  /** He is down, and there is something to see: his face, the stars, the bicycle beside him. In a hole he is out of the picture soon, and the way back begins early enough to be over when he rides on. */
  private get lies(): boolean {
    const { bike, phase, track } = this.session;
    if (phase !== 'down' || this.calm() || this.encore.session || this.state.now !== 'ride') return false;
    if (bike.lake === -Infinity && !bike.platform && track.ground.isGap(bike.cx)) return false;
    return bike.crashTime < GAME.crashSeconds - LEAVES - 1 / 30 + (bike.tumble.kind ? GAME.slideSeconds * bike.tumble.swift : 0);
  }

  /** One picture of the ride-out. `passed`: seconds of the ride in it. */
  private follow(blend: number, dt: number, passed: number): void {
    const { outing, renderer, state } = this;
    const ride = outing.ride!;
    const paused = state.now === 'pause';
    const wdt = paused ? 0 : passed;
    this.worldTime += wdt;
    outing.draw(this.worldTime, blend * PHYSICS_DT, wdt, paused ? 0 : dt);
    if (state.now === 'ride' && !this.wipe.then && ride.phase === 'over') this.arrive(ride);
    this.drawUi(dt);
    Object.assign(renderer.look, { flash: 0, fade: 0 });
    renderer.look.saturate = damp(renderer.look.saturate, ride.sammy.act === 'fall' ? 0.5 : 1, 5, dt);
    renderer.blur.open(this.camera, 0, dt);
    renderer.render(outing.air, this.worldTime);
    this.audio.along(ride, dt, paused);
    this.govern(dt);
  }

  /** At the river: into the book, and up with the results. */
  private arrive(ride: RideOut): void {
    const outcome = this.progress.rideOut(ride);
    this.store.save();
    this.river.show(outcome);
    this.state.to('over');
    this.stack = [];
    this.open('river');
    this.announce(this.river.spoken());
    if (outcome.goals.length) this.audio.play('unlock', 0.9);
  }

  /**
   * Behind the title he keeps clear of the name, however high a hill lifts him. In front of the locker he stands in the middle of
   * what it leaves free. The camera runs ahead of him, so its place in the picture is not his.
   */
  private stepAside(dt: number): void {
    const { ui, camera, dressing } = this;
    const { w } = ui;
    const want = ui.portrait ? (dressing ? 0.5 : 0.24)
      : dressing ? (w - Math.min(232, w * 0.62) - 10 - ui.inset.r) / 2 / w
        : besideTitle(w);
    this.aside = this.aside < 0 ? want : damp(this.aside, want, 5, dt);
    camera.anchorX = this.aside + (camera.px - this.pose.cx * PPM) / (this.renderer.baseW * camera.zoom);
  }

  /**
   * The title of a phone held upright leaves him the street between the name and the pictures, and none of its plates may hide him:
   * below them there is a street, too. In front of the locker the camera comes as close as all of him has room for.
   */
  private makeRoom(dt: number): void {
    const { ui, camera, dressing } = this;
    const reach = (this.stack.length > 1 && this.top?.reach) || 0;
    const free = (ui.h - reach) * 0.72;
    // Where only his wheels would be left to see, he stays where he was.
    const plate = free > 30 ? reach : 0;
    const { y, up, down } = streetLine(ui);
    const want = plate ? (plate + free) / ui.h : y;
    this.level = this.level < 0 ? want : damp(this.level, want, 7, dt);
    camera.anchorY = this.level;
    if (!plate) camera.leash = { up, down };
    else if (dressing) camera.near = clamp(44 / Math.max(1, free - 8), 0.5, 1);
    else camera.leash = { up: Math.max(4, free - 26) / ui.h, down };
  }

  /** The results of a phone held upright take the upper part of the picture. He waits below them, just where the replay is going to show him. */
  private makeWay(share: number): void {
    const { camera } = this;
    this.perch ??= camera.above(this.subject);
    camera.anchorY = lerp(camera.anchorY, below(this.ui), share);
    camera.leash = { up: lerp(Math.max(this.perch, 0.04), 0.04, share), down: lerp(Math.max(-this.perch, LEASH.down), 0.07, share) };
  }

  /** The caption, in place of the whole interface. */
  private sign(): void {
    this.ui.begin(this.time);
    caption(this.ui, this.session, this.encore.session!.stage, new Date());
  }

  private rideRules(dt: number): void {
    const { session } = this;
    const { bike } = session;
    // The iris is closing on this ride already.
    if (this.wipe.then) return;
    // Once for every press that finds nothing in the tank, and once when it runs dry.
    const dry = session.input.boost && !bike.boosting && bike.boostEnergy <= PHYSICS.boostStart && session.phase === 'riding';
    if (dry && !this.dry) this.effects.empty();
    this.dry = dry;
    if ((this.nextCheck -= dt) < 0 && session.phase === 'riding') {
      this.nextCheck = 0.5;
      const won = this.progress.check(session);
      if (won.length) {
        this.store.saveSoon();
        // What is held back on a first ride stands in the results.
        const said = won.filter((g) => this.hud.say(g.name, 'icon-trophy', false, deed(g, this.store.data.settings.mph)));
        if (said.length) this.audio.play('unlock', 0.7);
      }
    }
    if (session.phase === 'over' && session.overTime > 0.75) this.showResults();
  }

  private turnIris(dt: number): void {
    const w = this.wipe;
    const { look } = this.renderer;
    if (w.t >= w.half * 2) {
      look.iris = -1;
      return;
    }
    w.t += dt;
    look.whole = 1;
    if (w.then && w.t >= w.half) {
      if (this.outing.rush && !this.outing.wait(dt)) {
        w.t = w.half;
        look.iris = 0;
        // Not even its ring is left to be seen.
        look.irisX = look.irisY = -99;
        // But whoever waits here has something to read.
        look.whole = 0;
        return;
      }
      const { then } = w;
      w.then = null;
      then();
      w.t = w.half;
    }
    const u = clamp01(Math.abs(w.t - w.half) / w.half);
    const reach = Math.hypot(this.renderer.viewW, this.renderer.viewH) * 0.85;
    look.iris = Math.round(u * u * reach);
    const { sammy, tour } = this;
    look.irisX = tour ? this.outing.middle.x : this.renderer.sammy.x + sammy.cx;
    look.irisY = tour ? this.outing.middle.y : this.renderer.sammy.y + sammy.cy - 9;
  }

  private placeSammy(dt: number): void {
    const r = this.renderer;
    const c = this.camera;
    const { bike } = this.encore.session ?? this.session;
    const { sammy } = r;
    sammy.x = this.pose.cx * PPM - (c.px - r.seenW * c.anchorX) - this.sammy.cx;
    // On the road he goes by whole rows, like the road itself. Rounded apart, there would be light under the tyres in every other picture.
    const up = this.pose.cy * PPM + this.sammy.cy;
    sammy.y = c.py + r.seenH * c.anchorY - (bike.mode === 'ground' ? Math.floor(up + 0.3) : up);
    const want = bike.boosting ? 1 : 0;
    sammy.echo = damp(sammy.echo, want, want ? 14 : 5, dt);
    if (sammy.echo < 0.02) sammy.echo = 0;
    const back = 0.085 * PPM;
    sammy.ex = -bike.vx * back;
    sammy.ey = bike.vy * back;
    this.anchor.x = ((sammy.x + this.sammy.cx) * r.uiW) / r.seenW;
    this.anchor.y = ((sammy.y + this.sammy.cy) * r.uiH) / r.seenH;
  }

  /** Where he is in the window in a ride-out, from top to bottom and with what he holds, in interface pixels. */
  get span(): { top: number; bottom: number } {
    const { top, bottom } = this.outing.span;
    const k = this.renderer.uiH / this.renderer.seenH;
    return { top: top * k, bottom: bottom * k };
  }

  private drawUi(dt: number): void {
    const { ui, state, session } = this;
    const { settings } = this.store.data;
    ui.still = this.calm();
    ui.mono = this.renderer.mode === 4;
    ui.begin(this.time);
    if (this.outing.waiting) return drawRedLight(ui, this.outing.done, this.time);
    const menu = state.now === 'pause' || (this.stack.length > 1 && state.now === 'title');
    this.dimmed = damp(this.dimmed, menu && !this.dressing ? 1 : 0, 14, dt);
    if (this.dimmed > 0.02) ui.dim((state.now === 'pause' ? 0.5 : 0.22) * this.dimmed);
    if (this.tour) {
      if (state.now === 'ride' || (state.now === 'pause' && this.stack.length < 2)) {
        this.outing.display(ui, state.now === 'pause' ? 0 : dt, this.input.pad, state.now === 'pause');
        if (state.now === 'ride' && this.input.touch) this.outing.hud.pause(ui);
        else if (state.now === 'ride') {
          this.idle += dt;
          if (this.looksUp) this.hud.pauseChip(ui);
        }
      }
    } else if (state.now === 'ride' || (state.now === 'pause' && this.stack.length < 2)) {
      this.hud.skills = this.store.data.skills;
      this.hud.told = this.store.data.told;
      this.hud.pad = this.input.pad;
      if (session.phase !== 'over') this.hud.draw(ui, session, this.anchor, settings, state.now === 'pause' ? 0 : dt);
      if (this.input.touch && state.now === 'ride' && session.phase !== 'over') this.hud.touchButtons(ui, session, this.anchor, this.input.held);
      if (!this.input.touch && state.now === 'ride' && session.phase !== 'over' && (this.idle += dt) < POINTING) this.hud.pauseChip(ui);
    }
    ui.depart();
    this.top?.draw(ui, dt);
  }

  private paint(dt: number): void {
    const { look } = this.renderer;
    const flash = this.calm() ? 0 : this.weather.flash;
    look.flash = flash > 0.02 ? flash * 0.34 : 0;
    const down = this.session.phase === 'down' || this.session.phase === 'over';
    look.saturate = damp(look.saturate, down && this.live() && !this.encore.session ? 0.35 : 1, down ? 5 : 4, dt);
    look.fade = this.encore.veil;
  }

  /** Tells the band and the street noises how the ride is going. */
  private listen(dt: number): void {
    const { session, state, noise: sound } = this;
    const { bike } = session;
    const riding = state.now === 'ride' && session.phase !== 'over';
    sound.riding = (riding && bike.mode !== 'crash') || state.now === 'title';
    sound.paused = state.now === 'pause';
    sound.speed = state.now === 'title' ? session.speed * 0.5 : session.speed;
    sound.danger = session.danger;
    sound.grounded = bike.mode !== 'crash' && !bike.flies;
    sound.alone = state.now === 'title';
    // One hears the feet that one sees: a foot is on top at every half turn, the near one at the even ones.
    sound.push = this.animator.pedals.push;
    sound.crank = this.animator.pedals.angle / Math.PI;
    sound.air = clamp01(session.heightAboveRoad() / 14);
    sound.boosting = bike.boosting;
    sound.multiplier = session.scoring.multiplier;
    sound.under = bike.under;
    sound.rain = this.weather.skies.rain;
    sound.energy = state.now === 'title' ? 0.72 : state.now === 'over' ? 0.12 : bike.mode === 'crash' ? 0 : clamp01(0.2 + (session.speed - 8) * 0.026 + Math.min(1, session.scoring.streak / 6) * 0.42 + (bike.boosting ? 0.2 : 0));
    sound.x = bike.cx;
    sound.height = session.heightAboveRoad();
    sound.vy = bike.vy;
    sound.airTime = bike.airTime;
    sound.feat = bike.mode === 'air' && (bike.flipped !== 0 || hillsBetween(session.track.ground, bike.takeoffX, bike.cx) > 0);
    sound.ahead = riding && !session.bestPassed ? session.setup.best - session.distance : Infinity;
    const { stage } = session.track.legAt(bike.cx);
    // On Russian Hill the cable runs right under the road.
    sound.surface = bike.platform?.kind ?? (stage === RUSSIAN_HILL ? 'rail' : STAGES[stage]!.surface);
    sound.wet = this.weather.skies.wet;
    sound.snow = this.weather.skies.settled;
    // The encore is a silent film.
    if (this.encore.session) this.spots.count = 0;
    else this.world.sounds(bike.cx, this.session.track, this.spots);
    this.audio.update(sound, dt, this.spots);
  }

  /** Trades resolution for smoothness on slow machines, and tries again later. */
  private govern(dt: number): void {
    // A window dragged to a sharper screen keeps its size, so nothing else reports it.
    if (devicePixelRatio !== this.density) this.resize();
    if (this.loop.manual || document.hidden) return;
    // That the painter takes his share says nothing about this machine.
    if (this.painting) {
      this.slowFrames = 0;
      return;
    }
    const ms = this.loop.frameMs;
    const r = this.renderer;
    // It can do better after all: the phone is no longer saving power.
    if (ms < this.pace * 0.8) this.pace = 0;
    if (this.trial) {
      this.trial.t += dt;
      if (this.trial.t < 2) return;
      // Fewer pixels, same pace: the screen only refreshes this often, or the phone is saving power.
      if (ms > this.trial.ms * 0.9) {
        this.pace = ms;
        this.setQuality(this.trial.from);
      }
      this.trial = null;
      return;
    }
    this.slowFrames = ms > Math.max(21, this.pace * 1.25) ? this.slowFrames + dt : 0;
    this.fastFrames = ms < 17.5 ? this.fastFrames + dt : 0;
    if (this.slowFrames > 2.5 && r.quality > 0.5) {
      this.trial = { ms, from: r.quality, t: 0 };
      this.patience = Math.min(this.patience * 2, 600);
      this.setQuality(r.quality > 0.8 ? 0.75 : 0.5);
    } else if (this.fastFrames > this.patience && r.quality < 1) {
      this.setQuality(Math.min(1, r.quality + 0.25));
    }
  }

  private setQuality(q: number): void {
    this.slowFrames = this.fastFrames = 0;
    this.renderer.quality = q;
    this.thin();
    this.resize();
  }

  /** How many particles and raindrops there are. */
  private thin(): void {
    this.particles.density = this.weather.density = this.calm() ? 0.35 : this.renderer.quality < 1 ? 0.6 : 1;
    this.world.nature.calm = this.calm();
  }

  /** Steps the game without the clock, for tests and screenshots. */
  advance(seconds: number, fps = 60, act?: (g: Game) => void): void {
    this.loop.manual = true;
    for (let i = 0; i < seconds * fps; i++) {
      act?.(this);
      this.loop.frame(1 / fps);
    }
  }
}

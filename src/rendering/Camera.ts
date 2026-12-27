import { BASE_HEIGHT, PPM } from '../game/GameConfig.ts';
import { PHYSICS } from '../physics/PhysicsConfig.ts';
import { clamp, clamp01, damp, lerp, smoothstep } from '../utils/Math.ts';
import type { Feature } from '../world/Track.ts';

/** How much more of the road than at rest speed and height show. A narrow picture needs more of it. */
const open = (tall: number): number => 1.62 + 0.26 * tall;

/** The most the picture ever shows. Held upright, a hole and what lies behind it need more than anything else. */
export const widest = (tall: number): number => open(tall) + 1.08 * tall;

/** So many seconds before the edge of a hole, the far side of it is in the picture, and so many metres of what lies there. Whoever is fast gets the longer time. */
const WARNING = [1.14, 1.2] as const;
const BANK = 2;
/** Seconds the picture takes to close again from there on, and which part of its way it opens in a second at the most. */
const CLOSING = 2.4;
const HURRY = 0.78;

/**
 * The faster he is, the bigger the world gets: the picture is at least so many metres wide, and so many seconds of his ride more.
 * Up to 120 km/h that changes nothing. At 190 it ends, and Sammy gets no smaller, unless there is a hole.
 */
const ROOM = 7.6;
const SIGHT = 0.86;
/** Within one hill he is a third faster and slower again. A wide picture goes along with that part of it only, or it would pump. */
const SWING = 0.4;
const smallest = (tall: number): number => 1.52 + 0.86 * tall;
/** Whoever presses down a slope sees the lens of a wide picture come closer instead: what he gains goes into the street, not into the size of the picture. So many seconds of road stay in front of him. */
const KEEN = 0.84;
/** So much smaller than usual the picture gets for it at the most. */
const LEAN = 0.88;
/** So many m/s above the speed he has got used to is as much of a push as one can feel. */
const PUSH = 5.5;
/**
 * Held upright the picture is narrow, and to open it for every jump and close it again would be to breathe with every hill. There a row of hills is one picture: it goes
 * by the pace he has reached in it, which rises by such a share in a second, counts in full for so many seconds after that and then fades just as slowly.
 */
const RISES = 0.5;
const ROW = 2.5;
const FADES = 0.3;
/** Metres that picture is wide, and so many seconds of his ride more: at an ordinary speed that shows him where the smaller jumps end. At a high one it is `ROOM` and more seconds. */
const STAGE = [23.8, 0.4] as const;
const AHEAD = 0.81;
/** Part of its size by which it opens or closes in a second at the most, and by which it opens when there is less than so many seconds of road in front of him. */
const BREATH = 0.17;
const GASP = 0.6;
const LEAST = 0.8;
/** From so many metres of height on a jump counts as big, up to so many, and by how much the picture opens for it. */
const GRAND = [2.2, 6] as const;
const VISTA = 0.16;
/**
 * On the road and in the air the camera follows him by the same rule. Only on a real flight it goes down so many metres for each one he goes up, in a wide picture and
 * held upright: there is a whole sky above him, and he shall climb into it. How much of that a jump gets is settled when he takes off, by the metres it is going to
 * reach above the edge. The street below him has no say in it: it falls away and comes up again under every hill he flies over, and a roof of a car or a cable begins in one step.
 */
const SOARS = [0.33, 1.6] as const;
const REAL = [0.5, 2] as const;
/** Nearer to the left edge than this share of the width he never comes, except before a hole. */
const EDGE = 0.113;
/** His place in a picture that has opened, as a share of its width: what whirls up behind him belongs to it. */
const place = (tall: number, pace: number): number => 0.17 - (0.035 + 0.015 * smoothstep(38, 50, pace)) * tall;

/** m/s between which the road itself begins to come through: from 176 km/h on. */
const TREMBLES = [49, 54] as const;

/**
 * Sammy lies there: the lens goes in to him as far as this, so that his face can be read on a phone, but never by more than so much at once. It takes so
 * many seconds for it and for the way back. A narrow picture slides back by so much of its width as well, or his bicycle would lie outside of it.
 */
const PORTRAIT = 0.72;
const AT_ONCE = 0.4;
const COMES = 0.6;
export const LEAVES = 0.5;
const ASIDE = 0.13;
/** From close by he may be so much of its height above his place at the most: thrown up on a crest, his head would be out of a wide picture. */
const HELD = 0.34;

/** How quickly the lens gets going, per second. */
const HAND = 11;

/** So many metres below the street the camera still looks after him. Whoever falls deeper drops out of the picture. */
const DEEP = 3;

/** How far above and below his place in the picture he may get before the camera goes along at once, as a share of its height. */
export const LEASH = { up: 0.56, down: 0.19 } as const;

/** What the camera needs to know about the ride. */
export interface CameraSubject {
  x: number;
  y: number;
  vy: number;
  speed: number;
  /** Height of the road under Sammy, and averaged over the stretch he is about to reach. */
  ground: number;
  ahead: number;
  /** Lowest point of the road he can reach in the next second and a half. */
  low: number;
  /** Mean height of the course around here, for the scenery. */
  average: number;
  boosting: boolean;
  /** Metres to the place where he comes down if nobody touches the button. 0 on the road. */
  reach: number;
  /** On his way down, with the button held. */
  diving: boolean;
  /** Extra zoom requested by the course (loops, the great cable). */
  wide: number;
  /** Metres from edge to edge of the hole whose sign he has seen, 0 as soon as he is across, how far away it is, and how fast he will be there. */
  hole: number;
  edge: number;
  rush: number;
}

/** Tells the camera about the hole he has been warned of, if there is one. */
export const heed = (s: CameraSubject, hole: Feature | undefined): void => {
  s.hole = hole ? hole.x1 - hole.x0 : 0;
  s.edge = hole ? hole.x0 - s.x : 0;
  // It is always downhill to the edge, and he may hold on all the way. The wind has its share of that.
  const push = hole ? PHYSICS.rollGravity * PHYSICS.diveSlopeGain * (s.y - hole.y0) - PHYSICS.wind * s.speed ** 2 * s.edge : 0;
  s.rush = hole ? Math.sqrt(s.speed ** 2 + 2 * Math.max(0, push)) : 0;
};

/**
 * Side-on camera. Horizontally it is bolted to Sammy plus an offset, so he never jitters against the
 * street; only the offset is smoothed. Vertically it reads the road ahead rather than chasing the bike.
 */
export class CameraRig {
  /** Focus in world pixels, y up. */
  px = 0;
  py = 0;
  /** Street level the scenery is hung from. */
  basePy = 0;
  zoom = 1;
  /** How fast the focus travels, in world pixels per second and without the shaking. Zero right after a cut. */
  vx = 0;
  vy = 0;
  baseVy = 0;
  /** Where the focus sits in the frame. */
  anchorX = 0.3;
  anchorY = 0.72;
  /** Metres kept free under the deepest valley ahead. */
  floor = 1.9;
  /** 0 with reduced effects. */
  shakeScale = 1;
  /** 0..1: how hard a slope is pushing him just now. */
  gain = 0;
  /** Below 1 the camera comes in close, as it does in front of Sammy's locker. */
  near = 1;
  /** True for as long as he is to be seen from close by after a fall. */
  close = false;
  /** Shorter behind the title of a phone, where he has no more than the street between the name and the pictures. */
  leash: { readonly up: number; readonly down: number } = LEASH;

  private y = 0;
  private base = 0;
  private lead = 0;
  private slip = 0;
  private lastX = 0;
  private trauma = 0;
  private clock = 0;
  /** 0..1: how much of the way in to him is done. */
  private nearing = 0;
  /** Zoom without the squeeze of a landing, and how fast it opens. */
  private wide = 1;
  private wideV = 0;
  /** 0..1: how far the picture has made room for a hole, and the metres in front of him that have to be in sight. */
  private wary = 0;
  private need = 0;
  /** Whether it is opening or closing, where that began, and which part of the way is done. */
  private opening = false;
  private from = 0;
  private done = 0;
  /** Metres by which the picture has slid ahead for it. */
  private slide = 0;
  /** Metres by which it has slid back to show his bicycle as well. */
  private aside = 0;
  /** Metres Sammy has got away from the camera, which needs a moment to follow when he shoots forward. */
  private surge = 0;
  private surgeV = 0;
  private thrust = 0;
  /** The speed the camera has got used to. */
  private used = 0;
  /** His pace over a whole hill: up and down it he is faster and slower, and the picture shall not pump. */
  private swift = 0;
  /** The pace he has reached in this row of hills, and seconds for which that still counts in full. */
  private pace = 0;
  private row = 0;
  /** 0..1: how far he is into a slope that he presses down. */
  private keen = 0;
  /** 0..1: how big a jump this is. */
  private soar = 0;
  /** Metres the camera has gone down for a flight, how many it goes for each one that he rises, whether he is flying, and how high he was. */
  private sunk = 0;
  private sinks = 0;
  private flies = false;
  private high = 0;
  /** 0..1 art pixels that the picture trembles by. */
  private rattle = 0;
  /** 0 at a cut, 1 once the picture flows again. */
  private flow = 0;
  private wasX = 0;
  private wasY = 0;
  private wasBase = 0;
  private kick = 0;
  private kickV = 0;
  /** What is left of a landing to pass on. A few hundredths of a second make it a weight instead of a jolt. */
  private blow = 0;
  /** Art pixels at rest, from the renderer. */
  viewW = 480;
  viewH = BASE_HEIGHT;
  /** 0 on a wide picture, 1 on a phone held upright. A narrow one shows little road, so speed has to make more room there. */
  tall = 0;

  snap(s: CameraSubject): void {
    this.y = s.ground;
    this.base = s.average;
    this.lead = this.slip = this.trauma = this.kick = this.kickV = this.blow = this.surge = this.surgeV = this.thrust = this.wary = this.from = this.done = this.slide = this.wideV = this.gain = this.keen = this.soar = this.sunk = this.nearing = this.aside = 0;
    this.flies = false;
    this.high = s.y;
    this.opening = false;
    this.used = this.swift = this.pace = s.speed;
    this.row = 0;
    this.rattle = 0;
    this.zoom = this.wide = 1;
    this.lastX = s.x;
    this.flow = this.vx = this.vy = this.baseVy = 0;
    this.write(s.x);
    this.mark(s.x);
  }

  /** Hands the camera from one place to another without a cut, e.g. after a fall. */
  carryOver(newX: number): void {
    this.slip += this.lastX - newX;
    this.lastX = newX;
    this.flow = 0;
  }

  private mark(x: number): void {
    this.wasX = x + this.lead + this.slide + this.slip - this.surge - this.aside;
    this.wasY = this.y;
    this.wasBase = this.base;
  }

  /** Height of the lower edge of the picture, in metres. */
  get bottom(): number {
    return (this.py - (1 - this.anchorY) * this.viewH * this.zoom) / PPM;
  }

  /** How high above its line somebody is, as a share of the picture. In a hole he counts as no deeper than it is going to look. */
  above(s: CameraSubject): number {
    return ((Math.max(s.y, s.ground - DEEP) - this.y) * PPM) / (this.viewH * this.wide);
  }

  /** The picture with the way in to somebody who has fallen: the same share of what is left in every moment, softly begun and softly ended. */
  private in(zoom: number): number {
    return zoom * clamp(PORTRAIT / zoom, AT_ONCE, 1) ** smoothstep(0, 1, this.nearing);
  }

  shake(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  /** A short dip on landing, like the operator's knees giving way. */
  dip(amount: number): void {
    this.blow += amount * 14;
  }

  /** A boost: Sammy leaps ahead in the picture, then the camera catches up. */
  punch(): void {
    this.thrust = 1;
  }

  update(s: CameraSubject, dt: number): void {
    this.clock += dt;
    this.lastX = s.x;
    this.slip = damp(this.slip, 0, 4.2, dt);
    if (Math.abs(this.slip) < 0.002) this.slip = 0;

    this.nearing = clamp01(this.nearing + (this.close ? dt / COMES : -dt / LEAVES));
    const fast = smoothstep(10, 32, s.speed);
    // Most of what the picture shows more of lies in front of him.
    const past = ((this.anchorX - place(this.tall, this.swift)) * this.viewW * this.wide) / PPM;
    this.lead = damp(this.lead, Math.min(fast * Math.max(2.6 + 3 * this.tall, past) + (s.boosting ? 1.1 : 0), Math.max(past, 0)) + 0.85 * fast * this.surge, 1.6 + this.tall, dt);
    this.rattle = damp(this.rattle, s.y - s.ground < 1.6 ? smoothstep(...TREMBLES, s.speed) : 0, 12, dt);
    this.swift = damp(this.swift, s.speed, s.speed > this.swift ? 1.3 : 0.5, dt);
    this.used = damp(this.used, s.speed, 1.5, dt);
    this.gain = clamp01((s.speed - this.used) / PUSH);
    this.thrust = damp(this.thrust, 0, 5, dt);
    const away = clamp((s.speed - this.used) * 0.12, -0.8, 1) + this.thrust * 2.4;
    this.surgeV += ((away - this.surge) * 81 - this.surgeV * 18) * dt;
    this.surge += this.surgeV * dt;
    this.lead = Math.min(this.lead, Math.max(0, ((this.anchorX - EDGE) * this.viewW * this.in(this.wide)) / PPM + this.surge));

    const height = Math.max(0, s.y - 1.2 - s.ground);
    // It draws back at take-off already, for the height the jump is going to reach.
    const top = height + (height > 0.4 && s.vy > 0 ? (s.vy * s.vy) / (2 * PHYSICS.gravity) : 0);
    if (this.tall > 0) this.steady(s, fast, dt);
    else this.jumps(s, fast, height, top, dt);
    this.wide += this.wideV * dt;

    this.makeRoom(s, dt);
    const behind = 8 - 4.4 * this.tall;
    const both = Math.min(((behind + this.need) * PPM) / this.viewW, widest(this.tall) - 0.02);
    const shown = this.in(lerp(this.wide, Math.max(this.wide, both), this.wary));
    this.slide = Math.max(0, (this.anchorX * this.viewW * shown) / PPM - behind - this.lead) * this.wary;

    this.aside = (ASIDE * this.tall * smoothstep(0, 1, this.nearing) * this.viewW * shown) / PPM;
    const room = (this.viewH * shown) / PPM;
    const y = Math.max(s.y, s.ground - DEEP);
    const flies = height > 0.4;
    if (flies && !this.flies) this.sinks = lerp(...SOARS, this.tall) * clamp01((Math.max(0, s.vy) ** 2 / (2 * PHYSICS.gravity) - REAL[0]) / (REAL[1] - REAL[0]));
    // On the road again it comes back up to where it belongs.
    this.sunk = flies ? Math.max(0, this.sunk + (y - this.high) * this.sinks) : damp(this.sunk, 0, 4, dt);
    this.flies = flies;
    this.high = y;
    let want = y - 1.2 + (s.ahead - (y - 1.2)) * 0.45 - this.sunk;
    // Sit low enough to see the bottom of the next valley, but never so low that Sammy leaves the frame.
    want = Math.min(want, s.low - this.floor + room * (1 - this.anchorY));
    const { down } = this.leash;
    const up = lerp(this.leash.up, Math.min(this.leash.up, HELD), smoothstep(0, 1, this.nearing));
    want = clamp(want, y - (room * up * 7) / 8, y + (room * down * 10) / 19);
    this.y = damp(this.y, want, 4.6, dt);
    this.y = clamp(this.y, y - room * up, y + room * down);
    this.base = damp(this.base, s.average, 0.55, dt);

    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    const hit = this.blow - damp(this.blow, 0, 30, dt);
    this.blow -= hit;
    this.kickV -= hit;
    this.kickV += (-170 * this.kick - 17 * this.kickV) * dt;
    this.kick += this.kickV * dt;
    this.zoom = shown * (1 + this.kick * this.shakeScale * 0.05);
    this.write(s.x);

    this.flow = Math.min(1, this.flow + dt * 3);
    const k = (PPM * this.flow) / dt;
    this.vx = (s.x + this.lead + this.slide + this.slip - this.surge - this.aside - this.wasX) * k;
    this.vy = (this.y - this.wasY) * k;
    this.baseVy = (this.base - this.wasBase) * k;
    this.mark(s.x);
  }

  /** Held upright: one size for a whole row of hills. */
  private steady(s: CameraSubject, fast: number, dt: number): void {
    const faster = s.speed > this.pace;
    this.row = faster ? ROW : this.row - dt;
    if (faster || this.row <= 0) this.pace = damp(this.pace, s.speed, faster ? RISES : FADES, dt);
    const metres = Math.max(STAGE[0] + this.pace * STAGE[1], ROOM + this.pace * AHEAD);
    const want = lerp(1, Math.min((metres * PPM) / this.viewW, smallest(this.tall)), fast) * this.near + s.wide;
    const least = ((s.speed * LEAST - this.lead) * PPM) / (this.viewW * (1 - this.anchorX));
    // On the way to his locker and back it does not stroll.
    const way = Math.min(want, this.wide) < 0.97 ? (want - this.wide) * 5 : clamp((want - this.wide) * 1.2, -BREATH * this.wide, (this.wide < least || s.wide > 0 ? GASP : BREATH) * this.wide);
    this.wideV = damp(this.wideV, way, HAND, dt);
  }

  /** A wide picture has room for all of this: it opens for every jump until the place where he comes down is in it, and comes closer while he presses down a slope. */
  private jumps(s: CameraSubject, fast: number, height: number, top: number, dt: number): void {
    const race = 1 + 0.18 * fast + clamp01((top - 2.5) / 16) * 0.36 + (s.boosting ? 0.07 : 0) + s.wide;
    // On a long flight it opens up until the hill he may land on is in the picture. Whoever sees it can choose.
    const sight = ((s.reach + 3 - this.lead - this.slide) * PPM) / (this.viewW * (1 - this.anchorX));
    const most = open(0);
    const road = Math.min(((lerp(this.swift, s.speed, SWING) * SIGHT + ROOM) * PPM) / this.viewW, smallest(0));
    // A big jump is the moment to look around: the city gets wider under him, until the road has him back.
    this.soar = damp(this.soar, height > 1 ? clamp01((top - GRAND[0]) / (GRAND[1] - GRAND[0])) : 0, 3.5, dt);
    const usual = Math.max(clamp(Math.max(Math.min(race, most - 0.12), sight), 1, most - 0.04), fast * (road + VISTA * this.soar)) * this.near;
    this.keen = damp(this.keen, s.diving && height < 0.4 && s.vy < -1 ? 1 : 0, s.diving || s.reach > 0 ? 6 : 2.2, dt);
    // Never so close that he could not see what comes.
    const least = Math.min(((s.speed * KEEN - this.lead) * PPM) / (this.viewW * (1 - this.anchorX)), usual);
    const want = lerp(usual, Math.max(usual * LEAN, least, 1), this.keen * fast);
    // Road that is missing at this speed comes sooner than anything else.
    const pull = Math.min(want, this.wide) < 0.97 ? 5 : want > this.wide ? 2.6 + 3.4 * fast * clamp01((road * (1 - this.keen) - this.wide) * 5) : s.diving ? 1.8 + 1.4 * this.keen : this.wide > most - 0.12 ? 1.8 : 0.85;
    // It takes up speed as a hand on a lens does. Take-off, and every tap of the thumb in the air, would be a jolt otherwise.
    this.wideV = damp(this.wideV, (want - this.wide) * pull, HAND, dt);
  }

  /**
   * A moment before the sign of a hole comes into sight the picture begins to slide ahead of him, and opens up where that is not enough, until
   * both edges are in it early enough to do something about them. It takes all the time there is for that, which is too slow to be noticed, and
   * holds still up to the edge. From there on he wants to be seen from near by again, and it closes just as softly.
   */
  private makeRoom(s: CameraSubject, dt: number): void {
    const opening = s.hole > 0 && s.edge > 0;
    if (opening !== this.opening) {
      this.opening = opening;
      this.from = this.wary;
      this.done = 0;
    }
    let pace = 1 / CLOSING;
    if (opening) {
      const warning = lerp(...WARNING, smoothstep(16, 28, s.speed));
      const need = s.rush * warning + s.hole + BANK;
      /** Seconds until everything has to be in sight. */
      const left = Math.max(0, (2 * s.edge) / Math.max(1, s.speed + s.rush) - warning);
      // One hole soon after another is given its room without a jolt too. What he turns out not to need he keeps for a while: it holds still up to the edge.
      this.need = this.wary < 0.01 ? need : damp(this.need, need, Math.min(need < this.need ? 2 : 4, 3 / Math.max(0.1, left)), dt);
      // What is missing is spread over the time that is left. So a push on the way makes it hurry, but never leap.
      pace = Math.min((1 - this.done) / Math.max(dt, left), HURRY);
    }
    this.done = Math.min(1, this.done + pace * dt);
    this.wary = lerp(this.from, opening ? 1 : 0, smoothstep(0, 1, this.done));
  }

  /** Puts the focus somewhere by hand; whoever films the encore has ideas of their own. `dt` is in seconds of the ride. */
  place(x: number, y: number, base: number, dt: number): void {
    const k = dt > 0 && Math.abs(x - this.wasX) < 3 ? PPM / dt : 0;
    this.vx = (x - this.wasX) * k;
    this.vy = (y - this.wasY) * k;
    this.baseVy = (base - this.wasBase) * k;
    this.wasX = x;
    this.wasY = y;
    this.wasBase = base;
    this.gain = 0;
    this.px = x * PPM;
    this.py = y * PPM;
    this.basePy = base * PPM;
  }

  private write(x: number): void {
    const t = this.trauma * this.trauma * this.shakeScale;
    const sx = (Math.sin(this.clock * 61) + Math.sin(this.clock * 37.7 + 1)) * 0.17 * t;
    const sy = (Math.sin(this.clock * 53.3 + 2) + Math.sin(this.clock * 41.1)) * 0.2 * t;
    // At the very top the road itself comes through: one art pixel, up and down, for as long as the wheels touch it.
    const rattle = Math.sin(this.clock * 97) * this.rattle * this.shakeScale;
    this.px = (x + this.lead + this.slide + this.slip - this.surge - this.aside + sx) * PPM;
    this.py = (this.y + this.kick * this.shakeScale + sy) * PPM + rattle;
    this.basePy = this.base * PPM;
  }
}

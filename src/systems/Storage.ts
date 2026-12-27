import { GAME } from '../game/GameConfig.ts';
import { noSkills, untold, type Skills, type Told } from '../player/Coach.ts';
import { noMarks } from './Places.ts';
import { emptyStats, type RideStats } from './Scoring.ts';

export interface Settings {
  /** 0-10. */
  music: number;
  /** 0-10: what happens on the road and the city around it. */
  sound: number;
  muted: boolean;
  mph: boolean;
  /** No blur, no shaking, no flashes, fewer particles, no buzz. As long as nobody has said so here, `null`: whatever the device is set to. */
  reduced: boolean | null;
  /** From the locker: 0 original, 1 pocket, 2 night, 3 crt, 4 mono. */
  mode: number;
  /** From the locker: 0 = follow the journey, otherwise a fixed kind of weather. */
  weather: number;
}

export interface LookIds {
  bike: string;
  frame: string;
  wheels: string;
  jacket: string;
  helmet: string;
  bag: string;
  hair: string;
}

export interface BestRide {
  distance: number;
  score: number;
}

/** How far somebody has come with the crew that rides out every evening. */
export interface Evenings {
  /** The one that is open. That number is the record. */
  open: number;
  /** The best place in it so far, 0 = not ridden yet. */
  best: number;
}

export interface SaveData {
  version: 1;
  best: { endless: BestRide };
  /** The ride-out → his best place at the river. Older books have results of other rides here. */
  missions: Record<string, { best: number }>;
  evening: Evenings;
  /** The most in one ride-out: riders knocked off, and different weapons in his hand. And of all of them together: rides to the river, riders knocked off, weapons snatched, metres on one wheel. */
  outs: { knocked: number; held: number; rides: number; off: number; steals: number; wheel: number };
  /** 'rideout', once its buttons have been explained. */
  briefed: string[];
  totals: RideStats;
  /** Best single-ride values. */
  peaks: RideStats;
  rides: number;
  /** The longest ride of the day on which the last one was, and that day. */
  today: { day: string; distance: number };
  /** The goals that the last few results have named as the next one, and how far along each was then. */
  named: Record<string, number>;
  /** Metres to where he fell for the last time and somebody has found his helmet; 0 if nobody has. */
  lost: number;
  /** What he can do already. */
  skills: Skills;
  /** What has been explained. Nothing is explained twice. */
  told: Told;
  postcards: boolean[];
  visited: boolean[];
  /** The most there has ever been of what counts in each neighborhood (`Places.ts`). */
  places: number[];
  goals: Record<string, number>;
  /** Unlocks the player has not looked at yet. */
  fresh: string[];
  look: LookIds;
  settings: Settings;
  /** Mode last ridden, so the title screen offers it again. */
  lastMode: string;
}

export const DEFAULT_SETTINGS: Settings = { music: 7, sound: 8, muted: false, mph: false, reduced: null, mode: 0, weather: 0 };

export const DEFAULT_LOOK_IDS: LookIds = {
  bike: 'cyan', frame: 'bmx', wheels: 'spoke', jacket: 'red', helmet: 'classic', bag: 'mustard', hair: 'chestnut',
};

export const freshSave = (): SaveData => ({
  version: 1,
  best: { endless: { distance: 0, score: 0 } },
  missions: {},
  evening: { open: 1, best: 0 },
  outs: { knocked: 0, held: 0, rides: 0, off: 0, steals: 0, wheel: 0 },
  briefed: [],
  totals: { ...emptyStats(), neighborhoods: 0 },
  peaks: { ...emptyStats(), neighborhoods: 0 },
  rides: 0,
  today: { day: '', distance: 0 },
  named: {},
  lost: 0,
  skills: noSkills(),
  told: untold(),
  postcards: new Array<boolean>(10).fill(false),
  visited: new Array<boolean>(10).fill(false),
  places: noMarks(),
  goals: {},
  fresh: [],
  look: { ...DEFAULT_LOOK_IDS },
  settings: { ...DEFAULT_SETTINGS },
  lastMode: 'endless',
});

type Bag = Record<string, unknown>;
const isBag = (v: unknown): v is Bag => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Copies saved values over defaults, but only where the type still fits. Old or damaged saves never crash the game. */
const merge = <T>(base: T, saved: unknown): T => {
  if (Array.isArray(base)) {
    if (!Array.isArray(saved)) return base;
    if (base.length === 0) return saved.slice(0, 400) as T;
    return base.map((v: unknown, i) => (typeof saved[i] === typeof v ? saved[i] : v)) as T;
  }
  if (isBag(base)) {
    if (!isBag(saved)) return base;
    // What this version does not know stays in the book as it is: results of rides that are gone.
    const out: Bag = { ...saved, ...base };
    const open = Object.keys(base).length === 0;
    for (const k of Object.keys(open ? saved : base)) out[k] = open ? saved[k] : merge((base as Bag)[k], saved[k]);
    return out as T;
  }
  if (typeof base === 'number') return (typeof saved === 'number' && Number.isFinite(saved) ? saved : base) as T;
  return (typeof saved === typeof base ? saved : base) as T;
};

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Goals that have made room for others. Whoever has earned one has earned what came in its place. */
const SUCCESSORS = { smash: 'balance', nearmiss: 'coffee' } as const;

/** Settings as they were when there were seventeen of them: two volumes for what is one now, and one switch each for the blur, the shaking and all the rest. */
const carryOver = (now: Settings, saved: unknown): void => {
  const was = isBag(saved) ? saved : {};
  const loud = [was.effects, was.ambience].filter(isNumber);
  if (!isNumber(was.sound) && loud.length) now.sound = Math.max(...loud);
  if ('reduced' in was) now.reduced = typeof was.reduced === 'boolean' ? was.reduced : null;
  else now.reduced = was.calm === true || (was.blur === false && was.shake === false) ? true : null;
};

/** Lists and books that start out empty have no pattern to compare with, so they are checked entry by entry. */
const tidy = (d: SaveData): SaveData => {
  for (const [id, e] of Object.entries<unknown>(d.missions)) if (!isBag(e) || !isNumber(e.best)) delete d.missions[id];
  // Whoever has a result there knows the buttons.
  const known = Object.keys(d.missions);
  d.briefed = [...new Set([...d.briefed.filter((k: unknown) => typeof k === 'string'), ...known])];
  for (const [id, at] of Object.entries<unknown>(d.goals)) if (!isNumber(at)) delete d.goals[id];
  for (const [was, now] of Object.entries(SUCCESSORS)) {
    if (was in d.goals) d.goals[now] ??= d.goals[was]!;
    delete d.goals[was];
  }
  // Only these two: older books have counted there how often he has come in too late.
  d.evening = { open: Math.max(1, Math.floor(d.evening.open)), best: Math.min(12, Math.max(0, Math.floor(d.evening.best))) };
  d.fresh = d.fresh.filter((k: unknown) => typeof k === 'string');
  // A damaged volume would not only be wrong, it would be loud.
  for (const k of ['music', 'sound'] as const) d.settings[k] = Math.min(10, Math.max(0, Math.round(d.settings[k])));
  return d;
};

/** Everything that survives closing the tab. Falls back to memory where storage is blocked. */
export class Storage {
  data: SaveData;
  private timer = 0;
  private readonly store: globalThis.Storage | null;

  constructor(store: globalThis.Storage | null = Storage.find()) {
    this.store = store;
    this.data = this.load();
  }

  private static find(): globalThis.Storage | null {
    try {
      // Reading is enough to find out. A store that is full can still be read.
      const s = globalThis.localStorage;
      s.getItem(GAME.saveKey);
      return s;
    } catch {
      return null;
    }
  }

  private load(): SaveData {
    try {
      const raw = this.store?.getItem(GAME.saveKey);
      if (!raw) return freshSave();
      const old: unknown = JSON.parse(raw);
      const data = merge(freshSave(), old);
      carryOver(data.settings, isBag(old) ? old.settings : null);
      tidy(data);
      // From before skills were noted down: whoever rode a lot has them.
      if (isBag(old) && !isBag(old.skills)) data.skills = { ...data.skills, boosts: data.totals.boosts };
      // From the days of the many signs: whoever has ridden then has been told everything, and more than once.
      if (isBag(old) && !isBag(old.told) && data.rides > 0) data.told = { ride: true, boost: true, back: true, forward: true };
      return data;
    } catch {
      return freshSave();
    }
  }

  /** Another tab wrote to the book. Going on with an old copy would undo what it wrote. */
  reload(): void {
    this.data = this.load();
  }

  save(): void {
    clearTimeout(this.timer);
    try {
      this.store?.setItem(GAME.saveKey, JSON.stringify(this.data));
    } catch {
      // A full or blocked store only means that this ride is not remembered.
    }
  }

  /** For sliders: writes once things have settled. */
  saveSoon(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.save(), 400) as unknown as number;
  }

  /** An empty book, with the same settings. What came out of the locker goes back. */
  wipe(): void {
    const { settings } = this.data;
    this.data = freshSave();
    this.data.settings = { ...settings, mode: 0, weather: 0 };
    this.save();
    // The rides that used to come along as ghosts have a book of their own.
    this.store?.removeItem('sammy-cycles/rides/v1');
  }
}

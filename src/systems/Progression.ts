import { R, ramp, type Ramp } from '../art/Palette.ts';
import { CHESTNUT } from '../player/SammyHead.ts';
import type { ModeId } from '../game/GameModes.ts';
import type { SammyLook } from '../player/SammyArt.ts';
import type { Session } from '../game/Session.ts';
import type { RideOut } from '../rideout/RideOut.ts';
import { clamp01, mod } from '../utils/Math.ts';
import { BAY_BRIDGE, CHINATOWN, GOLDEN_GATE, MISSION, PARK_STAGE, TOUR } from '../world/Stages.ts';
import { emptyStats, type RideStats } from './Scoring.ts';
import type { LookIds, SaveData, Storage } from './Storage.ts';

export type Slot = keyof LookIds | 'mode' | 'weather';

/** Something to wear, ride or look through. Every one of them is earned by riding; nothing is for sale. */
export interface Item {
  id: string;
  slot: Slot;
  name: string;
  /** Goal that unlocks it; empty for the things Sammy already owns. */
  goal: string;
  /** Others that did, on rides that are gone or before there was a better one. Whoever has been there keeps what it brought. */
  or?: readonly string[];
  ramp?: Ramp;
}

export const ITEMS: readonly Item[] = [
  { slot: 'bike', id: 'cyan', name: 'BAY BLUE', goal: '', ramp: R.cyan },
  { slot: 'bike', id: 'taxi', name: 'POPPY', goal: 'taxi', ramp: R.taxi },
  { slot: 'bike', id: 'brick', name: 'TERRACOTTA', goal: 'roofs', or: ['harlem'], ramp: R.terracotta },
  { slot: 'bike', id: 'mint', name: 'SPRING LEAF', goal: 'upright', or: ['park'], ramp: R.mint },
  { slot: 'bike', id: 'pink', name: 'NEON', goal: 'loop', ramp: R.pink },
  { slot: 'bike', id: 'chrome', name: 'CHROME', goal: 'speed', ramp: [0x4a5674, 0x8894b0, 0xc6cddd, 0xe8ecf5, 0xffffff] },
  { slot: 'bike', id: 'gold', name: 'GOLDEN BELL', goal: 'bell', ramp: [0x7a5626, 0xc08a2c, 0xf6c945, 0xffe08a, 0xfff6cf] },
  { slot: 'bike', id: 'boardwalk', name: 'BOARDWALK', goal: 'crew', or: ['beach'], ramp: ramp(0xff9a6b) },
  { slot: 'bike', id: 'lime', name: 'LIME RICKEY', goal: 'block', ramp: ramp(0xaadc3e) },
  { slot: 'frame', id: 'bmx', name: 'BMX', goal: '' },
  { slot: 'frame', id: 'mini', name: 'FOLDER', goal: 'kilometre' },
  { slot: 'frame', id: 'cruiser', name: 'CRUISER', goal: 'bridge' },
  { slot: 'frame', id: 'track', name: 'TRACK', goal: 'wheelie' },
  { slot: 'wheels', id: 'spoke', name: 'SPOKES', goal: '' },
  { slot: 'wheels', id: 'mag', name: 'MAGS', goal: 'haul', or: ['attack'] },
  { slot: 'wheels', id: 'disc', name: 'DISCS', goal: 'streak10' },
  { slot: 'wheels', id: 'glow', name: 'GLOW', goal: 'neon' },
  { slot: 'jacket', id: 'red', name: 'SAMMY RED', goal: '', ramp: R.red },
  { slot: 'jacket', id: 'rain', name: 'RAINCOAT', goal: 'river', or: ['bite', 'courier1'], ramp: R.taxi },
  { slot: 'jacket', id: 'mint', name: 'WINDBREAKER', goal: 'streak4', ramp: R.mint },
  { slot: 'jacket', id: 'denim', name: 'DENIM', goal: 'roofs', ramp: ramp(0x8db4dc) },
  { slot: 'jacket', id: 'satin', name: 'SATIN', goal: 'clean', or: ['cone', 'opening'], ramp: R.pink },
  { slot: 'jacket', id: 'crew', name: 'ROAD CREW', goal: 'wheelie', or: ['balance'], ramp: ramp(0xff8a2a) },
  { slot: 'jacket', id: 'cream', name: 'VARSITY', goal: 'streak20', ramp: [0x7a7088, 0xbdb0a8, 0xf0e2c4, 0xfff3d9, 0xffffff] },
  { slot: 'jacket', id: 'grape', name: 'GRAPE SODA', goal: 'out', ramp: ramp(0x9168f0) },
  { slot: 'jacket', id: 'baker', name: 'BAKER', goal: 'arms', or: ['baker'], ramp: [0x5d6a94, 0x9aa8cc, 0xd5dbea, 0xf4f6fb, 0xffffff] },
  { slot: 'helmet', id: 'classic', name: 'CLASSIC', goal: '', ramp: R.cream },
  { slot: 'helmet', id: 'skate', name: 'SKATE', goal: 'flip', ramp: R.teal },
  { slot: 'helmet', id: 'racer', name: 'RACER', goal: 'double', ramp: R.sky },
  { slot: 'helmet', id: 'cap', name: 'CYCLING CAP', goal: 'pizza', ramp: ramp(0x4a5f94) },
  { slot: 'helmet', id: 'crown', name: 'KING OF THE ROAD', goal: 'lap', ramp: [0x7a5626, 0xc08a2c, 0xf6c945, 0xffe08a, 0xfff6cf] },
  { slot: 'bag', id: 'mustard', name: 'MUSTARD', goal: '', ramp: R.taxi },
  { slot: 'bag', id: 'mail', name: 'MAIL SACK', goal: 'steal', or: ['keys', 'courier3'], ramp: ramp(0x5d74a8) },
  { slot: 'bag', id: 'canvas', name: 'CANVAS', goal: 'haul', or: ['stars'], ramp: R.park },
  { slot: 'bag', id: 'plum', name: 'PLUM', goal: 'knock', or: ['jam', 'daily'], ramp: ramp(0x9a6aa8) },
  { slot: 'bag', id: 'brick', name: 'BAKERY', goal: 'pizza', or: ['coffee'], ramp: R.terracotta },
  { slot: 'bag', id: 'linzer', name: 'CAKE BOX', goal: 'arms', or: ['soldout'], ramp: [0x8a4b1e, 0xc18a45, 0xe0bd83, 0xf2dba8, 0xfff3d9] },
  { slot: 'hair', id: 'chestnut', name: 'CHESTNUT', goal: '', ramp: CHESTNUT },
  { slot: 'hair', id: 'raven', name: 'RAVEN', goal: 'air', ramp: [0x1c2038, 0x2c3150, 0x434a72, 0x6871a0, 0x9aa5cc] },
  { slot: 'hair', id: 'surf', name: 'SURFER BLOND', goal: 'taxi', ramp: [0x7a5232, 0xb07c3c, 0xdcaa52, 0xf3cf7a, 0xffeeb6] },
  { slot: 'hair', id: 'copper', name: 'COPPER', goal: 'upright', or: ['park'], ramp: [0x5e2428, 0x9a3c2c, 0xcc5a32, 0xec8446, 0xffba7c] },
  { slot: 'hair', id: 'ocean', name: 'OCEAN', goal: 'nose', ramp: [0x17384e, 0x225f78, 0x2f8f9c, 0x55bfbf, 0x9fe8dc] },
  { slot: 'mode', id: '0', name: 'ORIGINAL', goal: '' },
  { slot: 'mode', id: '1', name: 'POCKET EDITION', goal: 'subway' },
  { slot: 'mode', id: '2', name: 'NIGHT RIDE', goal: 'neon' },
  { slot: 'mode', id: '3', name: 'CRT EDITION', goal: 'kilometre' },
  { slot: 'mode', id: '4', name: 'MONOCHROME', goal: 'postcards' },
  { slot: 'weather', id: '0', name: 'AS IT COMES', goal: '' },
  { slot: 'weather', id: '1', name: 'CLEAR', goal: '' },
  { slot: 'weather', id: '2', name: 'RAIN', goal: 'bridge' },
  { slot: 'weather', id: '3', name: 'FOG', goal: 'bridge', or: ['midnight'] },
  { slot: 'weather', id: '4', name: 'SNOW', goal: 'lap' },
  { slot: 'weather', id: '5', name: 'AUTUMN WIND', goal: 'upright', or: ['park'] },
];

export const itemsFor = (slot: Slot): readonly Item[] => ITEMS.filter((i) => i.slot === slot);
/** What kind of thing each slot holds, for news about something that nobody has seen yet. */
export const KINDS: Readonly<Record<Slot, string>> = {
  bike: 'BIKE PAINT', frame: 'BIKE FRAME', wheels: 'WHEELS', jacket: 'JACKET', helmet: 'HELMET', bag: 'BAG', hair: 'HAIR COLOR', mode: 'PICTURE', weather: 'WEATHER',
};
export const itemKey = (i: Item): string => `${i.slot}:${i.id}`;

/** What a goal can look at. */
interface Ledger {
  ride: RideStats;
  totals: RideStats;
  save: SaveData;
  /** The neighborhood where this ride began, and how many it has come since, counting the part of the last one. */
  from: number;
  since: number;
  /** The ride-out that has just come to the river. */
  out: RideOut | null;
}

export interface Goal {
  id: string;
  name: string;
  how: string;
  /** The same as a deed that has been done, where the words differ. */
  did?: string;
  /** What to lean for: a flip in the air, or a ride on the back or the front wheel. */
  lean?: 'air' | 'back' | 'front';
  /** How far along, counted in whatever `need` counts. */
  at: (l: Ledger) => number;
  need: number;
  /** Written behind the numbers. A percentage says more than half a neighborhood. */
  unit?: 'M' | 'KM/H' | '%';
  /** Kinds of ride that can get it done; the hills if missing. */
  only?: readonly ModeId[];
  /** Has made room for better ones. Whoever has earned it still finds it on the shelf. */
  old?: boolean;
}

/** Getting to a neighborhood for the first time, from wherever the ride began. */
const journey = (stage: number): Pick<Goal, 'at' | 'need' | 'unit'> => ({
  at: (l) => (l.save.visited[stage] ? 1 : Math.min(0.99, l.since / (mod(stage - l.from, TOUR) || TOUR))), need: 1, unit: '%',
});
/** Whether this kind of ride can bring somebody closer to a goal. */
const counts = (g: Goal, mode: ModeId): boolean => (g.only ? g.only.includes(mode) : mode !== 'rideout');
/** Whether anybody still can. */
export const winnable = (g: Goal): boolean => !g.old;

/** Three or four come with the first ride. The numbers of the others are chosen so that one more falls in every second or third ride of the next twenty-five. */
export const GOALS: readonly Goal[] = [
  { id: 'kilometre', name: 'FIRST KILOMETER', how: 'RIDE 1,000 M IN ONE GO', did: 'RODE 1,000 M IN ONE GO', at: (l) => l.ride.distance, need: 1000, unit: 'M' },
  { id: 'bridge', name: 'ABOVE THE FOG', how: 'REACH THE GOLDEN GATE BRIDGE', did: 'REACHED THE GOLDEN GATE BRIDGE', ...journey(GOLDEN_GATE) },
  { id: 'park', name: 'PEOPLE IN THE PARK', how: 'REACH GOLDEN GATE PARK', did: 'REACHED GOLDEN GATE PARK', ...journey(PARK_STAGE), old: true },
  { id: 'harlem', name: 'LAST SUN', how: 'REACH THE MISSION', did: 'REACHED THE MISSION', ...journey(MISSION), old: true },
  { id: 'neon', name: 'LANTERN LIGHT', how: 'REACH CHINATOWN', did: 'REACHED CHINATOWN', ...journey(CHINATOWN) },
  { id: 'midnight', name: 'NIGHT OWL', how: 'REACH THE BAY BRIDGE', did: 'REACHED THE BAY BRIDGE', ...journey(BAY_BRIDGE), old: true },
  {
    id: 'lap', name: '49 SQUARE MILES', how: 'RIDE THROUGH ALL TEN NEIGHBORHOODS', did: 'RODE THROUGH ALL TEN NEIGHBORHOODS', need: 1, unit: '%',
    at: (l) => (l.ride.neighborhoods > TOUR ? 1 : Math.min(0.99, l.since / TOUR)),
  },
  { id: 'upright', name: 'RUBBER SIDE DOWN', how: 'RIDE 8,000 M WITHOUT A FALL', did: 'RODE 8,000 M WITHOUT A FALL', at: (l) => l.ride.upright, need: 8000, unit: 'M' },
  { id: 'streak4', name: 'FINDING THE RHYTHM', how: '4 PERFECT LANDINGS IN A ROW', at: (l) => l.ride.bestStreak, need: 4 },
  { id: 'streak10', name: 'IN THE POCKET', how: '20 PERFECT LANDINGS IN A ROW', at: (l) => l.ride.bestStreak, need: 20 },
  { id: 'streak20', name: 'UNSTOPPABLE', how: '30 PERFECT LANDINGS IN A ROW', at: (l) => l.ride.bestStreak, need: 30 },
  { id: 'flip', name: 'HEAD OVER WHEELS', how: 'LAND A FLIP', did: 'LANDED A FLIP', at: (l) => l.ride.flips, need: 1, lean: 'air' },
  { id: 'double', name: 'SEEING DOUBLE', how: 'LAND A DOUBLE FLIP', did: 'LANDED A DOUBLE FLIP', at: (l) => l.ride.doubleFlips, need: 1, lean: 'air' },
  { id: 'wheelie', name: 'ONE WHEEL GOOD', how: 'HOLD A WHEELIE FOR 100 M', did: 'HELD A WHEELIE FOR 100 M', at: (l) => l.ride.longestWheelie, need: 100, unit: 'M', lean: 'back' },
  { id: 'nose', name: 'ONE WHEEL BETTER', how: 'RIDE THE FRONT WHEEL FOR 60 M', did: 'RODE THE FRONT WHEEL FOR 60 M', at: (l) => l.ride.longestNose, need: 60, unit: 'M', lean: 'front' },
  {
    id: 'balance', name: 'BALANCING ACT', how: 'RIDE 400 M ON ONE WHEEL IN TOTAL', did: 'RODE 400 M ON ONE WHEEL IN TOTAL', at: (l) => l.totals.wheelie + l.totals.nose, need: 400, unit: 'M', lean: 'back', old: true,
  },
  { id: 'air', name: 'NO PARKING UP HERE', how: 'FLY OVER 750 HILLS', did: 'FLEW OVER 750 HILLS', at: (l) => l.totals.hills, need: 750 },
  { id: 'haul', name: 'LONG HAUL', how: 'JUMP 62 M', did: 'JUMPED 62 M', at: (l) => l.ride.longestJump, need: 62, unit: 'M' },
  { id: 'speed', name: 'YELLOW LIGHT', how: 'HIT 190 KM/H', at: (l) => l.ride.maxSpeed * 3.6, need: 190, unit: 'KM/H' },
  { id: 'loop', name: 'LOOP THE LOOP', how: 'RIDE AROUND 10 LOOPS', did: 'RODE AROUND 10 LOOPS', at: (l) => l.totals.loops, need: 10 },
  { id: 'subway', name: 'MIND THE GAP', how: 'TAKE THE SUBWAY ROUTE', did: 'TOOK THE SUBWAY ROUTE', at: (l) => l.save.goals['route:tunnel'] ?? 0, need: 1 },
  { id: 'roofs', name: 'UP ON THE ROOF', how: 'LAND ON 40 ROOFTOPS', did: 'LANDED ON 40 ROOFTOPS', at: (l) => l.save.goals['route:roof'] ?? 0, need: 40 },
  { id: 'taxi', name: 'CATCHING A RIDE', how: 'BOUNCE OFF 20 CARS', did: 'BOUNCED OFF 20 CARS', at: (l) => l.totals.taxis, need: 20 },
  { id: 'coffee', name: 'COFFEE BREAK', how: 'DRINK 12 CUPS OF COFFEE', did: 'DRANK 12 CUPS OF COFFEE', at: (l) => l.totals.coffees, need: 12, old: true },
  { id: 'stars', name: 'STAR POWER', how: '450 STARS IN ONE RIDE', at: (l) => l.ride.stars, need: 450, old: true },
  { id: 'pizza', name: 'EXTRA CHEESE', how: 'COLLECT 200 SLICES OF PIZZA', did: 'COLLECTED 200 SLICES OF PIZZA', at: (l) => l.totals.pizzas, need: 200 },
  { id: 'bell', name: 'RING FOR SERVICE', how: 'FIND 10 GOLDEN BELLS', did: 'FOUND 10 GOLDEN BELLS', at: (l) => l.totals.bells, need: 10 },
  { id: 'postcards', name: 'WISH YOU WERE HERE', how: 'FIND ALL TEN POSTCARDS', did: 'FOUND ALL TEN POSTCARDS', at: (l) => l.save.postcards.filter(Boolean).length, need: 10 },
  { id: 'river', name: 'TO THE RIVER', how: 'RIDE OUT WITH THE CREW, TO THE RIVER', did: 'RODE OUT WITH THE CREW, TO THE RIVER', at: (l) => (l.save.missions.rideout ? 1 : 0), need: 1, only: ['rideout'] },
  { id: 'arms', name: 'FULL HANDS', how: 'HOLD 5 DIFFERENT WEAPONS IN ONE RIDE', did: 'HELD 5 DIFFERENT WEAPONS IN ONE RIDE', at: (l) => l.save.outs.held, need: 5, only: ['rideout'] },
  { id: 'steal', name: 'FINDERS KEEPERS', how: 'SNATCH A WEAPON OUT OF A HAND', did: 'SNATCHED A WEAPON OUT OF A HAND', at: (l) => l.out?.tally.steals ?? 0, need: 1, only: ['rideout'] },
  { id: 'block', name: 'BIKE LIFE', how: 'WHOLE BLOCK ON ONE WHEEL, 10 TIMES', at: (l) => l.save.goals['route:block'] ?? 0, need: 10, only: ['rideout'] },
  { id: 'knock', name: 'ELBOW ROOM', how: 'KNOCK 10 RIDERS OFF IN ONE RIDE OUT', did: 'KNOCKED 10 RIDERS OFF IN ONE RIDE OUT', at: (l) => l.save.outs.knocked, need: 10, only: ['rideout'] },
  { id: 'clean', name: 'NOT A SCRATCH', how: 'TOP 3 AT THE RIVER WITHOUT A FALL', at: (l) => (l.out && l.out.place <= 3 && !l.out.tally.falls ? 1 : 0), need: 1, only: ['rideout'] },
  { id: 'out', name: 'OUT FRONT', how: 'WIN THE RIDE OUT', did: 'WON THE RIDE OUT', at: (l) => (l.save.missions.rideout?.best === 1 ? 1 : 0), need: 1, only: ['rideout'] },
  { id: 'crew', name: 'ONE OF THE CREW', how: 'GET TO EVENING 5', did: 'GOT TO EVENING 5', at: (l) => l.save.evening.open, need: 5, only: ['rideout'] },
];

/** Goals count in km/h. Whoever rides in miles reads them in miles. */
export const inUnits = (text: string, mph: boolean): string => (mph ? text.replace(/(\d+) KM\/H/, (_, v: string) => `${Math.round(Number(v) / 1.609344)} MPH`) : text);

/** What was done to earn it, for the small print under its name. */
export const deed = (g: Goal, mph = false): string => inUnits(g.did ?? g.how, mph);

export const goalById = (id: string): Goal | undefined => GOALS.find((g) => g.id === id);

const PEAKS: readonly (keyof RideStats)[] = [
  'distance', 'upright', 'score', 'seconds', 'maxSpeed', 'longestJump', 'highestJump', 'longestAir', 'perfects', 'bestStreak', 'longestWheelie', 'longestNose', 'stars', 'neighborhoods', 'flips',
];
const SUMS: readonly (keyof RideStats)[] = [
  'distance', 'score', 'seconds', 'airtime', 'perfects', 'flips', 'doubleFlips', 'wheelie', 'nose', 'stars', 'coffees', 'pizzas', 'bells',
  'postcards', 'hills', 'neighborhoods', 'loops', 'taxis', 'routes', 'falls', 'boosts',
];

export interface Progress {
  goal: Goal;
  /** 0..1. */
  share: number;
  words: string;
}

export interface RideOutcome {
  best: boolean;
  bestBefore: number;
}

/** What a ride-out has brought: a better place than ever, the one before it, and trophies. */
export interface RiverOutcome {
  /** The next evening is open now. */
  opens: boolean;
  goals: Goal[];
}

/** Records, goals and the locker. Works on the save data and nothing else. */
export class Progression {
  private readonly store: Storage;
  /** Counters of the ride in progress that are already in the totals. */
  private counted = emptyStats();
  /** The ride in progress is in the book already. */
  private booked = false;

  constructor(store: Storage) {
    this.store = store;
    // Some trophies are younger than the rides that earn them. Nobody has to do it twice for one.
    const l = this.ledger(null);
    for (const g of GOALS) if (winnable(g) && !(g.id in this.save.goals) && g.at(l) >= g.need) this.win(g);
  }

  private get save(): SaveData {
    return this.store.data;
  }

  begin(): void {
    this.counted = { ...emptyStats(), neighborhoods: 0 };
    this.booked = false;
  }

  owns(item: Item): boolean {
    const { goals } = this.save;
    return item.goal === '' || item.goal in goals || (item.or?.some((id) => id in goals) ?? false);
  }

  /** What reaching a goal has brought, apart from things that were there already. */
  gifts(g: Goal): Item[] {
    const { goals } = this.save;
    return ITEMS.filter((i) => [i.goal, ...(i.or ?? [])].includes(g.id) && ![i.goal, ...(i.or ?? [])].some((id) => id !== g.id && id in goals));
  }

  /** The goals to be shown and counted: those that can be reached, and what has been earned of the old ones. */
  get goals(): readonly Goal[] {
    return GOALS.filter((g) => winnable(g) || (g.old && g.id in this.save.goals));
  }

  /** Adds what happened since the last call to the lifetime totals. */
  private settle(ride: RideStats): void {
    const { totals, peaks } = this.save;
    for (const k of SUMS) {
      totals[k] += ride[k] - this.counted[k];
      this.counted[k] = ride[k];
    }
    for (const k of PEAKS) peaks[k] = Math.max(peaks[k], ride[k]);
  }

  visit(stage: number): void {
    this.save.visited[stage] = true;
  }

  /** Remembers that a kind of side route was found. */
  found(kind: string): void {
    const { goals } = this.save;
    goals[`route:${kind}`] = (goals[`route:${kind}`] ?? 0) + 1;
  }

  /** A postcard goes into the album. Returns false when it was already there. */
  postcard(stage: number): boolean {
    const had = this.save.postcards[stage] === true;
    this.save.postcards[stage] = true;
    return !had;
  }

  /** Everything about one ride, or about the best of all rides so far. */
  private ledger(s: Session | null): Ledger {
    const { save } = this;
    const { totals } = save;
    if (!s) return { ride: save.peaks, totals, save, from: 0, since: Math.max(0, save.peaks.neighborhoods - 1), out: null };
    const leg = s.track.legAt(s.bike.cx);
    const x0 = Math.max(0, leg.x0);
    const part = Number.isFinite(leg.x1) ? clamp01((s.bike.cx - x0) / (leg.x1 - x0)) : 0;
    return { ride: s.scoring.stats, totals, save, from: s.setup.stage, since: s.scoring.stats.neighborhoods - 1 + part, out: null };
  }

  /** How far along a goal is, in a ride or at best so far: a share and the same thing in words. */
  progress(g: Goal, s: Session | null = null): Progress {
    const at = Math.min(g.need, g.at(this.ledger(s)));
    const share = clamp01(at / g.need);
    const n = (v: number): string => Math.floor(v + 1e-6).toLocaleString('en-US');
    const far = g.unit === 'KM/H' && this.save.settings.mph ? n(at / 1.609344) : n(at);
    return { goal: g, share, words: g.unit === '%' ? `${n(share * 100)}%` : g.need === 1 ? '' : inUnits(`${far} OF ${n(g.need)}${g.unit ? ` ${g.unit}` : ''}`, this.save.settings.mph) };
  }

  /** The unfinished goal that this ride came closest to: the reason to go again. */
  nearest(s: Session): Progress | null {
    let best: Progress | null = null;
    for (const g of GOALS) {
      if (g.id in this.save.goals || !winnable(g) || !counts(g, s.setup.mode)) continue;
      const p = this.progress(g, s);
      if (p.share < 1 && (!best || p.share > best.share)) best = p;
    }
    return best;
  }

  /** Checks goals against the ride so far. Returns the ones just reached. */
  check(s: Session): Goal[] {
    if (s.setup.auto) return [];
    const { mode } = s.setup;
    this.settle(s.scoring.stats);
    const l = this.ledger(s);
    const won: Goal[] = [];
    for (const g of GOALS) {
      if (g.id in this.save.goals || !winnable(g) || !counts(g, mode) || g.at(l) < g.need) continue;
      this.win(g);
      won.push(g);
    }
    return won;
  }

  /** Whether something that nobody has looked at yet lies in the locker. */
  get news(): boolean {
    return ITEMS.some((i) => this.save.fresh.includes(itemKey(i)));
  }

  private win(g: Goal): void {
    this.save.goals[g.id] = Date.now();
    this.save.fresh.push(...this.gifts(g).map(itemKey));
  }

  /** The personal best a ride is measured against. */
  bestFor(mode: ModeId): number {
    return mode === 'endless' ? this.save.best.endless.distance : 0;
  }

  /** Files a ride as it stands. It may be filed again as it goes on, and still counts as one ride. */
  finish(s: Session): RideOutcome {
    const { save } = this;
    const st = s.scoring.stats;
    const out: RideOutcome = { best: false, bestBefore: 0 };
    if (s.setup.auto) return out;
    const first = !this.booked;
    this.booked = true;
    if (first) save.rides++;
    const b = save.best.endless;
    out.bestBefore = s.setup.best;
    out.best = st.distance > s.setup.best;
    b.distance = Math.max(b.distance, st.distance);
    b.score = Math.max(b.score, st.score);
    return out;
  }

  /** Files a ride-out that has got to the river. Whoever is far enough in front may come again tomorrow. */
  rideOut(ride: RideOut): RiverOutcome {
    const { save } = this;
    const { evening, outs } = save;
    const { place, tally } = ride;
    save.rides++;
    const opens = ride.made && ride.evening.n === evening.open;
    if (opens) save.evening = { open: evening.open + 1, best: 0 };
    else if (ride.evening.n === evening.open) evening.best = evening.best ? Math.min(evening.best, place) : place;
    const old = save.missions.rideout;
    if (!old || place < old.best) save.missions.rideout = { best: place };
    save.goals['route:block'] = (save.goals['route:block'] ?? 0) + tally.blocks;
    outs.knocked = Math.max(outs.knocked, tally.knocked);
    outs.held = Math.max(outs.held, tally.held.length);
    const ledger = { ...this.ledger(null), out: ride };
    const goals = GOALS.filter((g) => winnable(g) && !(g.id in save.goals) && counts(g, 'rideout') && g.at(ledger) >= g.need);
    for (const g of goals) this.win(g);
    return { opens, goals };
  }

  look(): SammyLook {
    return lookFrom(this.save.look, (item) => this.owns(item));
  }
}

/** The clothes and the bicycle behind a set of ids. Whatever is unknown, or not earned yet, becomes the first of its kind. */
export function lookFrom(ids: Partial<Record<Slot, string>>, owns: (item: Item) => boolean = () => true): SammyLook {
  const find = (slot: Slot): Item => ITEMS.find((i) => i.slot === slot && i.id === ids[slot] && owns(i)) ?? itemsFor(slot)[0]!;
  const helmet = find('helmet');
  return {
    bike: find('bike').ramp!,
    frame: find('frame').id as SammyLook['frame'],
    wheels: find('wheels').id as SammyLook['wheels'],
    jacket: find('jacket').ramp!,
    helmet: helmet.ramp!,
    helmetStyle: helmet.id as SammyLook['helmetStyle'],
    bag: find('bag').ramp!,
    hair: find('hair').ramp!,
  };
}

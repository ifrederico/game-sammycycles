import { R, ramp, type Ramp } from '../art/Palette.ts';
import { CHESTNUT } from '../player/SammyHead.ts';
import { dayKey, type ModeId } from '../game/GameModes.ts';
import type { SammyLook } from '../player/SammyArt.ts';
import type { Session } from '../game/Session.ts';
import { CREW } from '../rideout/Contract.ts';
import { HOSTS, HOSTED } from '../rideout/Evening.ts';
import type { RideOut } from '../rideout/RideOut.ts';
import { clamp01, mod } from '../utils/Math.ts';
import { BAY_BRIDGE, CHINATOWN, GOLDEN_GATE, MISSION, PARK_STAGE, TOUR } from '../world/Stages.ts';
import { bestPlace, noMarks, type PlaceBest } from './Places.ts';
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
  { slot: 'bike', id: 'soda', name: 'CREAM SODA', goal: 'host-kid1', ramp: R.cream },
  { slot: 'bike', id: 'iron', name: 'CAST IRON', goal: 'host-chef', ramp: R.iron },
  { slot: 'bike', id: 'bass', name: 'BASS LINE', goal: 'host-boom', ramp: ramp(0x7a4fc0) },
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
  { slot: 'jacket', id: 'cardigan', name: 'CARDIGAN', goal: 'host-nana', ramp: ramp(0xb48ad6) },
  { slot: 'jacket', id: 'relish', name: 'RELISH', goal: 'host-hotdog', ramp: ramp(0x58b04a) },
  { slot: 'jacket', id: 'robe', name: 'LIBERTY', goal: 'host-liberty', ramp: ramp(0x6fc4a6) },
  { slot: 'jacket', id: 'flannel', name: 'GRAY FLANNEL', goal: 'host-suit', ramp: R.steel },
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
  { slot: 'bag', id: 'gum', name: 'BUBBLE GUM', goal: 'steal2', ramp: R.pink },
  { slot: 'bag', id: 'engine', name: 'FIRE ENGINE', goal: 'knock2', ramp: R.red },
  { slot: 'bag', id: 'sunset', name: 'LAST LIGHT', goal: 'river2', ramp: R.peach },
  { slot: 'hair', id: 'chestnut', name: 'CHESTNUT', goal: '', ramp: CHESTNUT },
  { slot: 'hair', id: 'raven', name: 'RAVEN', goal: 'air', ramp: [0x1c2038, 0x2c3150, 0x434a72, 0x6871a0, 0x9aa5cc] },
  { slot: 'hair', id: 'surf', name: 'SURFER BLOND', goal: 'taxi', ramp: [0x7a5232, 0xb07c3c, 0xdcaa52, 0xf3cf7a, 0xffeeb6] },
  { slot: 'hair', id: 'copper', name: 'COPPER', goal: 'upright', or: ['park'], ramp: [0x5e2428, 0x9a3c2c, 0xcc5a32, 0xec8446, 0xffba7c] },
  { slot: 'hair', id: 'ocean', name: 'OCEAN', goal: 'nose', ramp: [0x17384e, 0x225f78, 0x2f8f9c, 0x55bfbf, 0x9fe8dc] },
  { slot: 'hair', id: 'berry', name: 'STRAWBERRY', goal: 'wheel', ramp: [0x6e2448, 0xa83a68, 0xe0608c, 0xf58cae, 0xffc4d6] },
  { slot: 'hair', id: 'blueberry', name: 'BLUEBERRY', goal: 'wheel2', ramp: [0x232c5e, 0x38509a, 0x5478d0, 0x86a6ee, 0xc4d8ff] },
  { slot: 'hair', id: 'silver', name: 'SILVER', goal: 'river3', ramp: [0x4a5674, 0x8894b0, 0xc6cddd, 0xe8ecf5, 0xffffff] },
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
  /** Up to the city and not to him, how soon there is another one. It is counted and won like the others, but nobody is told to go for it next. */
  luck?: boolean;
  /** Has made room for better ones. Whoever has earned it still finds it on the shelf. */
  old?: boolean;
  /** The same thing further on, for the same trophy: what is needed then, how that reads, and how it reads when it is done. */
  more?: readonly (readonly [need: number, how: string, did?: string])[];
  /** The goal of which this is a further step. */
  of?: string;
}

/** Getting to a neighborhood for the first time, from wherever the ride began. */
const journey = (stage: number): Pick<Goal, 'at' | 'need' | 'unit'> => ({
  at: (l) => (l.save.visited[stage] ? 1 : Math.min(0.99, l.since / (mod(stage - l.from, TOUR) || TOUR))), need: 1, unit: '%',
});
/** Rides to the river. Whoever has got to an evening has been there once for each one before it, also before they were counted. */
const outs = (l: Ledger): number => Math.max(l.save.outs.rides, l.save.evening.open - 1);
/** Whether this kind of ride can bring somebody closer to a goal. */
const counts = (g: Goal, mode: ModeId): boolean => (g.only ? g.only.includes(mode) : mode !== 'rideout');
/** Whether anybody still can. */
export const winnable = (g: Goal): boolean => !g.old;

/**
 * A handful comes with the first ride. The numbers of the others, and of their further steps, are chosen so that one more falls in every second or third ride
 * of the next fifty: whoever rides for the first week, for the third or for a year always has one of them just ahead.
 */
export const GOALS: readonly Goal[] = [
  {
    id: 'kilometre', name: 'GOING PLACES', how: 'RIDE 1,000 M IN ONE GO', did: 'RODE 1,000 M IN ONE GO', at: (l) => l.ride.distance, need: 1000, unit: 'M',
    more: [
      [2500, 'RIDE 2,500 M IN ONE GO', 'RODE 2,500 M IN ONE GO'], [4500, 'RIDE 4,500 M IN ONE GO', 'RODE 4,500 M IN ONE GO'],
      [7000, 'RIDE 7,000 M IN ONE GO', 'RODE 7,000 M IN ONE GO'], [10000, 'RIDE 10,000 M IN ONE GO', 'RODE 10,000 M IN ONE GO'],
    ],
  },
  { id: 'bridge', name: 'ABOVE THE FOG', how: 'REACH THE GOLDEN GATE BRIDGE', did: 'REACHED THE GOLDEN GATE BRIDGE', ...journey(GOLDEN_GATE) },
  { id: 'park', name: 'PEOPLE IN THE PARK', how: 'REACH GOLDEN GATE PARK', did: 'REACHED GOLDEN GATE PARK', ...journey(PARK_STAGE), old: true },
  { id: 'harlem', name: 'LAST SUN', how: 'REACH THE MISSION', did: 'REACHED THE MISSION', ...journey(MISSION), old: true },
  { id: 'neon', name: 'LANTERN LIGHT', how: 'REACH CHINATOWN', did: 'REACHED CHINATOWN', ...journey(CHINATOWN) },
  { id: 'midnight', name: 'NIGHT OWL', how: 'REACH THE BAY BRIDGE', did: 'REACHED THE BAY BRIDGE', ...journey(BAY_BRIDGE), old: true },
  {
    id: 'lap', name: '49 SQUARE MILES', how: 'RIDE THROUGH ALL TEN NEIGHBORHOODS', did: 'RODE THROUGH ALL TEN NEIGHBORHOODS', at: (l) => l.since / TOUR, need: 1, unit: '%',
    more: [[2, 'RIDE ALL AROUND THE CITY TWICE', 'RODE ALL AROUND THE CITY TWICE'], [3, 'RIDE THREE TIMES AROUND THE CITY', 'RODE THREE TIMES AROUND THE CITY']],
  },
  {
    id: 'upright', name: 'RUBBER SIDE DOWN', how: 'RIDE 3,000 M WITHOUT A FALL', did: 'RODE 3,000 M WITHOUT A FALL', at: (l) => l.ride.upright, need: 3000, unit: 'M',
    more: [
      [4500, 'RIDE 4,500 M WITHOUT A FALL', 'RODE 4,500 M WITHOUT A FALL'], [6500, 'RIDE 6,500 M WITHOUT A FALL', 'RODE 6,500 M WITHOUT A FALL'],
      [9000, 'RIDE 9,000 M WITHOUT A FALL', 'RODE 9,000 M WITHOUT A FALL'], [12000, 'RIDE 12,000 M WITHOUT A FALL', 'RODE 12,000 M WITHOUT A FALL'],
    ],
  },
  { id: 'streak4', name: 'FINDING THE RHYTHM', how: 'LAND 4 PERFECT IN A ROW', did: 'LANDED 4 IN A ROW', at: (l) => l.ride.bestStreak, need: 4 },
  { id: 'streak10', name: 'IN THE POCKET', how: 'LAND 40 PERFECT IN A ROW (FLIPS +3)', did: 'LANDED 40 IN A ROW', at: (l) => l.ride.bestStreak, need: 40 },
  {
    id: 'streak20', name: 'UNSTOPPABLE', how: 'LAND 60 PERFECT IN A ROW (FLIPS +3)', did: 'LANDED 60 IN A ROW', at: (l) => l.ride.bestStreak, need: 60,
    more: [
      [90, 'LAND 90 PERFECT IN A ROW (FLIPS +3)', 'LANDED 90 IN A ROW'], [120, 'LAND 120 PERFECT IN A ROW (FLIPS +3)', 'LANDED 120 IN A ROW'], [170, 'LAND 170 PERFECT IN A ROW (FLIPS +3)', 'LANDED 170 IN A ROW'],
    ],
  },
  {
    id: 'flip', name: 'HEAD OVER WHEELS', how: 'LAND A FLIP', did: 'LANDED A FLIP', at: (l) => l.ride.flips, need: 1, lean: 'air',
    more: [
      [10, 'LAND 10 FLIPS IN ONE RIDE', 'LANDED 10 FLIPS IN ONE RIDE'], [25, 'LAND 25 FLIPS IN ONE RIDE', 'LANDED 25 FLIPS IN ONE RIDE'],
      [45, 'LAND 45 FLIPS IN ONE RIDE', 'LANDED 45 FLIPS IN ONE RIDE'], [70, 'LAND 70 FLIPS IN ONE RIDE', 'LANDED 70 FLIPS IN ONE RIDE'],
    ],
  },
  {
    id: 'double', name: 'SEEING DOUBLE', how: 'LAND A DOUBLE FLIP', did: 'LANDED A DOUBLE FLIP', at: (l) => l.ride.doubleFlips, need: 1, lean: 'air',
    more: [
      [3, 'LAND 3 DOUBLE FLIPS IN ONE RIDE', 'LANDED 3 DOUBLE FLIPS IN ONE RIDE'], [8, 'LAND 8 DOUBLE FLIPS IN ONE RIDE', 'LANDED 8 DOUBLE FLIPS IN ONE RIDE'],
      [15, 'LAND 15 DOUBLE FLIPS IN ONE RIDE', 'LANDED 15 DOUBLE FLIPS IN ONE RIDE'], [25, 'LAND 25 DOUBLE FLIPS IN ONE RIDE', 'LANDED 25 DOUBLE FLIPS IN ONE RIDE'],
    ],
  },
  {
    id: 'wheelie', name: 'ONE WHEEL GOOD', how: 'HOLD A WHEELIE FOR 30 M', did: 'HELD A WHEELIE FOR 30 M', at: (l) => l.ride.longestWheelie, need: 30, unit: 'M', lean: 'back',
    more: [
      [50, 'HOLD A WHEELIE FOR 50 M', 'HELD A WHEELIE FOR 50 M'], [75, 'HOLD A WHEELIE FOR 75 M', 'HELD A WHEELIE FOR 75 M'],
      [100, 'HOLD A WHEELIE FOR 100 M', 'HELD A WHEELIE FOR 100 M'], [150, 'HOLD A WHEELIE FOR 150 M', 'HELD A WHEELIE FOR 150 M'],
    ],
  },
  {
    id: 'nose', name: 'ONE WHEEL BETTER', how: 'RIDE THE FRONT WHEEL FOR 30 M', did: 'RODE THE FRONT WHEEL FOR 30 M', at: (l) => l.ride.longestNose, need: 30, unit: 'M', lean: 'front',
    more: [
      [45, 'RIDE THE FRONT WHEEL FOR 45 M', 'RODE THE FRONT WHEEL FOR 45 M'], [65, 'RIDE THE FRONT WHEEL FOR 65 M', 'RODE THE FRONT WHEEL FOR 65 M'],
      [100, 'RIDE THE FRONT WHEEL FOR 100 M', 'RODE THE FRONT WHEEL FOR 100 M'],
    ],
  },
  {
    id: 'balance', name: 'BALANCING ACT', how: 'RIDE 400 M ON ONE WHEEL IN TOTAL', did: 'RODE 400 M ON ONE WHEEL IN TOTAL', at: (l) => l.totals.wheelie + l.totals.nose, need: 400, unit: 'M', lean: 'back', old: true,
  },
  {
    id: 'air', name: 'NO PARKING UP HERE', how: 'FLY OVER 300 HILLS', did: 'FLEW OVER 300 HILLS', at: (l) => l.totals.hills, need: 300,
    more: [
      [600, 'FLY OVER 600 HILLS', 'FLEW OVER 600 HILLS'], [1000, 'FLY OVER 1,000 HILLS', 'FLEW OVER 1,000 HILLS'],
      [1600, 'FLY OVER 1,600 HILLS', 'FLEW OVER 1,600 HILLS'], [2500, 'FLY OVER 2,500 HILLS', 'FLEW OVER 2,500 HILLS'],
      [3800, 'FLY OVER 3,800 HILLS', 'FLEW OVER 3,800 HILLS'], [5500, 'FLY OVER 5,500 HILLS', 'FLEW OVER 5,500 HILLS'],
    ],
  },
  {
    id: 'haul', name: 'LONG HAUL', how: 'JUMP 65 M', did: 'JUMPED 65 M', at: (l) => l.ride.longestJump, need: 65, unit: 'M',
    more: [[70, 'JUMP 70 M', 'JUMPED 70 M'], [76, 'JUMP 76 M', 'JUMPED 76 M'], [82, 'JUMP 82 M', 'JUMPED 82 M'], [88, 'JUMP 88 M', 'JUMPED 88 M']],
  },
  {
    id: 'speed', name: 'YELLOW LIGHT', how: 'HIT 190 KM/H', at: (l) => l.ride.maxSpeed * 3.6, need: 190, unit: 'KM/H',
    more: [[200, 'HIT 200 KM/H'], [210, 'HIT 210 KM/H'], [220, 'HIT 220 KM/H'], [235, 'HIT 235 KM/H']],
  },
  {
    id: 'loop', name: 'LOOP THE LOOP', how: 'RIDE AROUND 5 LOOPS', did: 'RODE AROUND 5 LOOPS', at: (l) => l.totals.loops, need: 5,
    more: [
      [10, 'RIDE AROUND 10 LOOPS', 'RODE AROUND 10 LOOPS'], [16, 'RIDE AROUND 16 LOOPS', 'RODE AROUND 16 LOOPS'],
      [25, 'RIDE AROUND 25 LOOPS', 'RODE AROUND 25 LOOPS'], [36, 'RIDE AROUND 36 LOOPS', 'RODE AROUND 36 LOOPS'],
      [52, 'RIDE AROUND 52 LOOPS', 'RODE AROUND 52 LOOPS'], [72, 'RIDE AROUND 72 LOOPS', 'RODE AROUND 72 LOOPS'],
    ],
  },
  {
    id: 'subway', name: 'MIND THE GAP', how: 'TAKE THE SUBWAY ROUTE', did: 'TOOK THE SUBWAY ROUTE', at: (l) => l.save.goals['route:tunnel'] ?? 0, need: 1,
    more: [
      [5, 'TAKE THE SUBWAY ROUTE 5 TIMES', 'TOOK THE SUBWAY ROUTE 5 TIMES'], [12, 'TAKE THE SUBWAY ROUTE 12 TIMES', 'TOOK THE SUBWAY ROUTE 12 TIMES'],
      [25, 'TAKE THE SUBWAY ROUTE 25 TIMES', 'TOOK THE SUBWAY ROUTE 25 TIMES'], [40, 'TAKE THE SUBWAY ROUTE 40 TIMES', 'TOOK THE SUBWAY ROUTE 40 TIMES'],
    ],
  },
  {
    id: 'roofs', name: 'UP ON THE ROOF', how: 'LAND ON 15 ROOFTOPS', did: 'LANDED ON 15 ROOFTOPS', at: (l) => l.save.goals['route:roof'] ?? 0, need: 15,
    more: [
      [35, 'LAND ON 35 ROOFTOPS', 'LANDED ON 35 ROOFTOPS'], [60, 'LAND ON 60 ROOFTOPS', 'LANDED ON 60 ROOFTOPS'],
      [95, 'LAND ON 95 ROOFTOPS', 'LANDED ON 95 ROOFTOPS'], [140, 'LAND ON 140 ROOFTOPS', 'LANDED ON 140 ROOFTOPS'],
      [200, 'LAND ON 200 ROOFTOPS', 'LANDED ON 200 ROOFTOPS'], [280, 'LAND ON 280 ROOFTOPS', 'LANDED ON 280 ROOFTOPS'],
    ],
  },
  {
    id: 'taxi', name: 'CATCHING A RIDE', how: 'BOUNCE OFF 6 CARS', did: 'BOUNCED OFF 6 CARS', at: (l) => l.totals.taxis, need: 6, luck: true,
    more: [
      [15, 'BOUNCE OFF 15 CARS', 'BOUNCED OFF 15 CARS'], [26, 'BOUNCE OFF 26 CARS', 'BOUNCED OFF 26 CARS'],
      [40, 'BOUNCE OFF 40 CARS', 'BOUNCED OFF 40 CARS'], [60, 'BOUNCE OFF 60 CARS', 'BOUNCED OFF 60 CARS'],
    ],
  },
  { id: 'coffee', name: 'COFFEE BREAK', how: 'DRINK 12 CUPS OF COFFEE', did: 'DRANK 12 CUPS OF COFFEE', at: (l) => l.totals.coffees, need: 12, old: true },
  { id: 'stars', name: 'STAR POWER', how: '450 STARS IN ONE RIDE', at: (l) => l.ride.stars, need: 450, old: true },
  {
    id: 'pizza', name: 'EXTRA CHEESE', how: 'COLLECT 60 SLICES OF PIZZA', did: 'COLLECTED 60 SLICES OF PIZZA', at: (l) => l.totals.pizzas, need: 60,
    more: [
      [120, 'COLLECT 120 SLICES OF PIZZA', 'COLLECTED 120 SLICES OF PIZZA'], [190, 'COLLECT 190 SLICES OF PIZZA', 'COLLECTED 190 SLICES OF PIZZA'],
      [290, 'COLLECT 290 SLICES OF PIZZA', 'COLLECTED 290 SLICES OF PIZZA'], [420, 'COLLECT 420 SLICES OF PIZZA', 'COLLECTED 420 SLICES OF PIZZA'],
      [600, 'COLLECT 600 SLICES OF PIZZA', 'COLLECTED 600 SLICES OF PIZZA'], [850, 'COLLECT 850 SLICES OF PIZZA', 'COLLECTED 850 SLICES OF PIZZA'],
    ],
  },
  {
    id: 'bell', name: 'RING FOR SERVICE', how: 'FIND 6 GOLDEN BELLS', did: 'FOUND 6 GOLDEN BELLS', at: (l) => l.totals.bells, need: 6,
    more: [
      [12, 'FIND 12 GOLDEN BELLS', 'FOUND 12 GOLDEN BELLS'], [20, 'FIND 20 GOLDEN BELLS', 'FOUND 20 GOLDEN BELLS'],
      [30, 'FIND 30 GOLDEN BELLS', 'FOUND 30 GOLDEN BELLS'], [45, 'FIND 45 GOLDEN BELLS', 'FOUND 45 GOLDEN BELLS'],
      [65, 'FIND 65 GOLDEN BELLS', 'FOUND 65 GOLDEN BELLS'], [90, 'FIND 90 GOLDEN BELLS', 'FOUND 90 GOLDEN BELLS'],
    ],
  },
  {
    id: 'postcards', name: 'WISH YOU WERE HERE', how: 'FIND 4 POSTCARDS', did: 'FOUND 4 POSTCARDS', at: (l) => l.save.postcards.filter(Boolean).length, need: 4,
    more: [[7, 'FIND 7 POSTCARDS', 'FOUND 7 POSTCARDS'], [10, 'FIND ALL TEN POSTCARDS', 'FOUND ALL TEN POSTCARDS']],
  },
  { id: 'river', name: 'TO THE RIVER', how: 'RIDE OUT WITH THE CREW, TO THE RIVER', did: 'RODE OUT WITH THE CREW, TO THE RIVER', at: (l) => (l.save.missions.rideout ? 1 : 0), need: 1, only: ['rideout'] },
  { id: 'arms', name: 'FULL HANDS', how: 'HOLD 5 DIFFERENT WEAPONS IN ONE RIDE', did: 'HELD 5 DIFFERENT WEAPONS IN ONE RIDE', at: (l) => l.save.outs.held, need: 5, only: ['rideout'] },
  { id: 'steal', name: 'FINDERS KEEPERS', how: 'SNATCH A WEAPON OUT OF A HAND', did: 'SNATCHED A WEAPON OUT OF A HAND', at: (l) => l.out?.tally.steals ?? 0, need: 1, only: ['rideout'] },
  { id: 'block', name: 'BIKE LIFE', how: 'WHOLE BLOCK ON ONE WHEEL, 10 TIMES', at: (l) => l.save.goals['route:block'] ?? 0, need: 10, only: ['rideout'] },
  { id: 'knock', name: 'ELBOW ROOM', how: 'KNOCK 10 RIDERS OFF IN ONE RIDE OUT', did: 'KNOCKED 10 RIDERS OFF IN ONE RIDE OUT', at: (l) => l.save.outs.knocked, need: 10, only: ['rideout'] },
  { id: 'clean', name: 'NOT A SCRATCH', how: 'TOP 3 AT THE RIVER WITHOUT A FALL', at: (l) => (l.out && l.out.place <= 3 && !l.out.tally.falls ? 1 : 0), need: 1, only: ['rideout'] },
  { id: 'out', name: 'OUT FRONT', how: 'WIN THE RIDE OUT', did: 'WON THE RIDE OUT', at: (l) => (l.save.missions.rideout?.best === 1 ? 1 : 0), need: 1, only: ['rideout'] },
  { id: 'crew', name: 'ONE OF THE CREW', how: 'GET TO EVENING 5', did: 'GOT TO EVENING 5', at: (l) => l.save.evening.open, need: 5, only: ['rideout'] },
  // The second and third steps add up over all the rides, so that whoever does not win gets there too: one of them falls every three to eight rides, down to the fortieth.
  { id: 'wheel', name: 'ONE WHEEL HOME', how: '800 M ON ONE WHEEL WITH THE CREW', at: (l) => l.save.outs.wheel, need: 800, unit: 'M', only: ['rideout'] },
  { id: 'wheel2', name: 'THE OTHER ONE IS A SPARE', how: '4,500 M ON ONE WHEEL WITH THE CREW', at: (l) => l.save.outs.wheel, need: 4500, unit: 'M', only: ['rideout'] },
  { id: 'steal2', name: 'STICKY FINGERS', how: 'SNATCH 75 WEAPONS, ALL IN ALL', did: 'SNATCHED 75 WEAPONS, ALL IN ALL', at: (l) => l.save.outs.steals, need: 75, only: ['rideout'] },
  { id: 'knock2', name: 'ROOM FOR EVERYBODY', how: 'KNOCK 150 RIDERS OFF, ALL IN ALL', did: 'KNOCKED 150 RIDERS OFF, ALL IN ALL', at: (l) => l.save.outs.off, need: 150, only: ['rideout'] },
  { id: 'river2', name: 'ONE OF THE REGULARS', how: 'RIDE TO THE RIVER 12 TIMES', did: 'RODE TO THE RIVER 12 TIMES', at: outs, need: 12, only: ['rideout'] },
  { id: 'river3', name: 'OLD FRIENDS', how: 'RIDE TO THE RIVER 40 TIMES', did: 'RODE TO THE RIVER 40 TIMES', at: outs, need: 40, only: ['rideout'] },
  // Whoever is ahead of the one whose evening it is gets something in that one's color.
  ...HOSTS.map(({ id }, i): Goal => ({
    id: `host-${id}`, name: `${CREW[id]}'S EVENING`, how: `BEAT ${CREW[id]} TO THE RIVER`,
    at: (l) => (l.save.evening.open > HOSTED + i || (l.out?.made && l.out.evening.host?.id === id) ? 1 : 0), need: 1, only: ['rideout'],
  })),
];

/** Every goal and after it its further steps, each a goal of its own that can be won once the one before it is. */
export const STEPS: readonly Goal[] = GOALS.flatMap((g) => [g, ...(g.more ?? []).map(([need, how, did], i): Goal => ({ ...g, id: `${g.id}#${i + 2}`, need, how, did, lean: undefined, of: g.id }))]);
/** The step before this one. */
const before = (g: Goal): Goal | null => (g.of ? STEPS[STEPS.indexOf(g) - 1]! : null);

/** Goals count in km/h. Whoever rides in miles reads them in miles. */
export const inUnits = (text: string, mph: boolean): string => (mph ? text.replace(/(\d+) KM\/H/, (_, v: string) => `${Math.round(Number(v) / 1.609344)} MPH`) : text);

/** What was done to earn it, for the small print under its name. */
export const deed = (g: Goal, mph = false): string => inUnits(g.did ?? g.how, mph);

export const goalById = (id: string): Goal | undefined => GOALS.find((g) => g.id === id);

const PEAKS: readonly (keyof RideStats)[] = [
  'distance', 'upright', 'score', 'seconds', 'maxSpeed', 'longestJump', 'highestJump', 'longestAir', 'perfects', 'bestStreak', 'longestWheelie', 'longestNose', 'stars', 'neighborhoods', 'flips', 'doubleFlips',
];
const SUMS: readonly (keyof RideStats)[] = [
  'distance', 'score', 'seconds', 'airtime', 'perfects', 'flips', 'doubleFlips', 'wheelie', 'nose', 'stars', 'coffees', 'pizzas', 'bells',
  'postcards', 'hills', 'neighborhoods', 'loops', 'taxis', 'routes', 'falls', 'boosts',
];

/** So many results in a row name different goals, unless one of them has come closer by this share. */
const NAMED = 3;
const CLOSER = 0.1;

/** One ride brings so many trophies at most, and on the way he hears of so many: the last place is for the best of what is there at its end. */
const TROPHIES = 3;
const ON_THE_WAY = 2;

/** Metres from which on somebody finds the helmet of a ride that has ended there. */
const FOUND_FROM = 300;

export interface Progress {
  goal: Goal;
  /** 0..1. */
  share: number;
  words: string;
}

export interface RideOutcome {
  best: boolean;
  bestBefore: number;
  /** By how many points it is better than the best one before it, 0 if it is not, or if it was the first. */
  points: number;
  /** No other ride of this day has come so far, and it was not the first one. */
  today: boolean;
  /** The neighborhood he has never been better in, or all but. */
  place?: PlaceBest | null;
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
  /** Metres of the best ride of the day before this one, 0 if there was none. */
  private earlier = 0;
  /** The best values of all the rides before this one. */
  private former = emptyStats();
  private formerPlaces = noMarks();
  /** What this ride has brought so far. */
  private won: Goal[] = [];
  /** What the rides before it have earned without having been given it. */
  private kept: Goal[] = [];

  constructor(store: Storage) {
    this.store = store;
    // Some trophies are younger than the rides that earn them. Nobody has to do it twice for one: those of New York are his at once, and those of the hills come with his next rides.
    for (const g of STEPS) if (g.only && this.open(g) && this.earned(g)) this.win(g);
  }

  private get save(): SaveData {
    return this.store.data;
  }

  begin(): void {
    this.counted = { ...emptyStats(), neighborhoods: 0 };
    this.booked = false;
    this.former = { ...this.save.peaks };
    this.formerPlaces = [...this.save.places];
    this.won = [];
    this.kept = STEPS.filter((g) => this.open(g) && this.earned(g));
  }

  /** Whether all the rides so far, or the best of them, are enough for a goal. */
  private earned(g: Goal): boolean {
    return g.at(this.ledger(null)) >= g.need;
  }

  /** Whether this is more of something than he has ever had in one ride. The very first ride breaks no records. */
  record(what: keyof RideStats, now: number): boolean {
    return this.former[what] > 0 && Math.floor(now) > Math.floor(this.former[what]);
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

  /** How many steps of a goal have been done, and the one that is to be done now: the last one, once there is no other. */
  step(g: Goal): { done: number; now: Goal } {
    const all = STEPS.filter((x) => x === g || x.of === g.id);
    const done = all.filter((x) => x.id in this.save.goals).length;
    return { done, now: all[Math.min(done, all.length - 1)]! };
  }

  /** Can be won now: nobody has yet, and the step before it has been done. */
  private open(g: Goal): boolean {
    const { goals } = this.save;
    return winnable(g) && !(g.id in goals) && (!g.of || before(g)!.id in goals);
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

  /** How far along a goal is, in a ride or at best so far: a share and the same thing in words. A further step begins where the last one ended. */
  progress(g: Goal, s: Session | null = null): Progress {
    const at = Math.min(g.need, g.at(this.ledger(s)));
    const from = before(g)?.need ?? 0;
    const share = clamp01((at - from) / (g.need - from));
    const n = (v: number): string => Math.floor(v + 1e-6).toLocaleString('en-US');
    const far = g.unit === 'KM/H' && this.save.settings.mph ? n(at / 1.609344) : n(at);
    if (!s && at >= g.need && !(g.id in this.save.goals)) return { goal: g, share, words: 'DONE, AND ON ITS WAY' };
    return { goal: g, share, words: g.unit === '%' ? `${n(share * 100)}%` : g.need === 1 ? '' : inUnits(`${far} OF ${n(g.need)}${g.unit ? ` ${g.unit}` : ''}`, this.save.settings.mph) };
  }

  /**
   * The unfinished goal that this ride came closest to: the reason to go again. One that has been named after one of the last rides lets another one go first,
   * unless this ride has brought it a good piece closer.
   */
  nearest(s: Session): Progress | null {
    const { named } = this.save;
    let best: Progress | null = null;
    let stale = true;
    for (const g of STEPS) {
      if (g.luck || !this.open(g) || this.earned(g) || !counts(g, s.setup.mode)) continue;
      const p = this.progress(g, s);
      if (p.share >= 1) continue;
      const again = p.share < (named[g.id] ?? -1) + CLOSER;
      if (!best || (stale && !again) || (stale === again && p.share > best.share)) [best, stale] = [p, again];
    }
    return best;
  }

  /** The results have shown it. */
  name(p: Progress): void {
    const { named } = this.save;
    delete named[p.goal.id];
    named[p.goal.id] = p.share;
    const old = Object.keys(named);
    for (const id of old.slice(0, -NAMED)) delete named[id];
  }

  /** What the ride has just reached. */
  check(s: Session): Goal[] {
    if (s.setup.auto) return [];
    this.settle(s.scoring.stats);
    return this.give(s, this.reached(s), ON_THE_WAY);
  }

  /**
   * At its end, everything that a ride has brought: three trophies at most, and one step of each of them. What it has earned beyond that is kept, and so is what somebody has
   * done before there was a trophy for it. A ride that has brought nothing of its own brings one of those.
   */
  reward(s: Session): readonly Goal[] {
    if (s.setup.auto) return [];
    this.settle(s.scoring.stats);
    this.give(s, this.reached(s), TROPHIES);
    if (!this.won.length) this.give(s, this.kept, 1);
    return this.won;
  }

  private reached(s: Session): Goal[] {
    const l = this.ledger(s);
    return STEPS.filter((g) => this.open(g) && !this.kept.includes(g) && counts(g, s.setup.mode) && g.at(l) >= g.need);
  }

  /** Until this ride has brought `most`. What puts something into the locker comes first, then what is new on the shelf. Whoever has not touched anything gets nothing. */
  private give(s: Session, goals: readonly Goal[], most: number): Goal[] {
    const given: Goal[] = [];
    if (!s.touched) return given;
    const worth = (g: Goal): number => (this.gifts(g).length ? 2 : 0) + (g.of ? 0 : 1);
    for (const g of [...goals].sort((a, b) => worth(b) - worth(a))) {
      if (this.won.length >= most) break;
      if (this.won.some((x) => (x.of ?? x.id) === (g.of ?? g.id))) continue;
      this.win(g);
      this.won.push(g);
      given.push(g);
    }
    return given;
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
    const out: RideOutcome = { best: false, bestBefore: 0, points: 0, today: false };
    if (s.setup.auto) return out;
    this.settle(st);
    const { today } = save;
    if (!this.booked) {
      this.booked = true;
      save.rides++;
      const day = dayKey();
      this.earlier = today.day === day ? today.distance : 0;
      Object.assign(today, { day, distance: this.earlier });
    }
    today.distance = Math.max(today.distance, st.distance);
    out.today = this.earlier > 0 && st.distance > this.earlier;
    const b = save.best.endless;
    out.bestBefore = s.setup.best;
    out.best = st.distance > s.setup.best;
    out.points = this.former.score > 0 ? Math.max(0, st.score - this.former.score) : 0;
    b.distance = Math.max(b.distance, st.distance);
    b.score = Math.max(b.score, st.score);
    out.place = bestPlace(s.marks, this.formerPlaces, (what, value) => this.record(what, value));
    save.places = save.places.map((was, i) => Math.max(was, s.marks[i]!));
    if (s.finder.caught) save.lost = 0;
    // Only the last fall of a ride costs him a helmet that he does not get back at once. Close to the start nobody would have time to look for it.
    if (s.phase === 'over' && st.distance >= FOUND_FROM) save.lost = Math.floor(st.distance);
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
    outs.rides++;
    outs.off += tally.knocked;
    outs.steals += tally.steals;
    outs.wheel += tally.wheel;
    const ledger = { ...this.ledger(null), out: ride };
    const hosts = (g: Goal): number => (g.id.startsWith('host-') ? 0 : 1);
    // What comes from whoever's evening it was is the first thing one wants to see.
    const goals = STEPS.filter((g) => this.open(g) && counts(g, 'rideout') && g.at(ledger) >= g.need).sort((a, b) => hosts(a) - hosts(b));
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

import { LIGHT, type CityLook, type Front, type Jut, type Post } from '../../../rideout/Contract.ts';
import type { Atlas } from '../../Atlas.ts';
import { FAR_PARTS } from './Far.ts';
import { HARLEM } from './Harlem.ts';
import { HOUR } from './Hours.ts';
import { make } from './Kit.ts';
import { PARK, crownsOf } from './Park.ts';
import { FRAMES, POST_PARTS, STREETS, WATCHERS, WATCHER_PARTS, moving, watcher } from './Posts.ts';
import { SQUARE } from './Square.ts';
import { SUNSET } from './Sunset.ts';

/** The houses along the street, what stands in front of them, and the sky at its end. */
export const STREET_PARTS: readonly ((atlas: Atlas) => void)[] = [
  // One house at a time, so that a slow phone still answers while the sheet is painted.
  ...Object.entries({ ...HARLEM, ...PARK, ...SQUARE, ...SUNSET }).flatMap(([name, [w, h, draw]]) => [
    ...crownsOf(name),
    (atlas: Atlas): void => atlas.add(`ro-${name}`, make(w, h, draw), 0, h),
  ]),
  ...POST_PARTS, ...WATCHER_PARTS, ...FAR_PARTS,
];

/** All of it at once. */
export const drawStreetArt = (atlas: Atlas): void => STREET_PARTS.forEach((part) => part(atlas));

// ------------------------------------------------------------------------------------------------ what sticks out of which house

const jut = (name: string, at: number, up = 0, px = 12, flip = true): Jut => ({ names: [`ro-${name}`], at, up, px, flip });
/** What carries letters or numbers is not mirrored. */
const sign = (name: string, at: number, up: number, px = 14): Jut => jut(name, at, up, px, false);
const live = (name: string, at: number, up: number, px = 14): Jut => ({ names: moving(name), at, up, px });
/** One after the other as the same house comes again: the first sign, the second one, and round again. */
const turns = (...some: Jut[]): Jut[] => some.map((j, k) => ({ ...j, nth: [k, some.length] }));
const wave = (name: string, at: number, up: number): Jut => ({ names: [0, 1].map((n) => `ro-flag-${name}-${n}`), at, up, px: 11, flip: true });

/** On both sides of the street. */
const JUTS: Readonly<Record<string, readonly Jut[]>> = {
  'hl-brown': [jut('stoop-0', 1.4, 0, 14)],
  'hl-rose': [jut('stoop-1', 5.6, 0, 14)],
  'hl-turret': [jut('stoop-2', 7, 0, 14)],
  'hl-walkup': turns(sign('blade-24', 5, 4.6), sign('blade-books', 5, 4.6)),
  'hl-bodega': turns(sign('blade-open', 7.5, 5), sign('blade-deli', 7.5, 5)),
  'hl-records': [jut('record', 5.6, 5.6, 13)],
  'hl-flats': turns(sign('blade-fish', 1.6, 4.4), sign('blade-cafe', 1.6, 4.4)),
  'pk-twins': [sign('canopy-0', 7.5, 0)],
  'pk-chateau': [sign('canopy-1', 6.5, 0)],
  'pk-deco': [sign('canopy-2', 5, 0)],
  'pk-palace': [wave('wave', 5, 8)],
  'pk-brick': [sign('canopy-0', 3.4, 0)],
  'pk-dome': [sign('canopy-1', 6.8, 0)],
  'pk-museum': [wave('sun', 1.4, 8), wave('sun', 13.4, 8)],
  'ws-arches': [jut('bagel', 6, 5.4, 13)],
  'ws-grand': [wave('sun', 3, 9), wave('wave', 11, 9)],
  'ws-steps': [wave('wave', 6.5, 7)],
};
/** Only on one side each, or two of the same would face each other across the road. */
const LEFT: typeof JUTS = {
  'hl-theater': [jut('marquee', 5, 4.2, 12, false), ...turns(sign('blade-jazz', 9, 8.5, 9), sign('blade-swing', 9, 7, 9))],
  // The big ones that move are a treat, and so only every other time.
  'sq-koffee': turns(live('cup', 5, 7), sign('blade-cafe', 5, 5.4)), 'sq-honk': turns(sign('blade-live', 6, 5.4), live('goose', 7, 7.5)), 'sq-hotel': [live('star', 5, 9)], 'sq-pigeon': [sign('blade-open', 3, 5.4)], 'sq-subwave': [sign('blade-24', 4, 6)],
  'ws-crown': [jut('clock', 5.5, 6.4, 12)], 'ws-walkup': [sign('blade-tea', 6, 5)],
};
const RIGHT: typeof JUTS = {
  'hl-theater': [jut('marquee-1', 5, 4.2, 12, false), sign('blade-soul', 9, 8.5, 9)],
  'sq-cab': turns(sign('blade-open', 4, 5.4), live('cab', 6, 9)), 'sq-slice': turns(live('slice', 5, 6.5), sign('blade-pizza', 5, 5.4)), 'sq-dumpling': turns(sign('blade-buns', 5, 5.4), live('dumpling', 5, 7)),
  'sq-moon': [sign('blade-hotel', 3, 6)], 'sq-subwave': [sign('blade-shows', 4, 6)],
  'ws-glass': [sign('blade-hotel', 4, 5.5, 14)], 'ws-walkup': [jut('teacup', 6, 5.6, 13)],
};
const fronts = (own: typeof JUTS, names: readonly string[]): Front[] => names.map((n) => {
  const juts = own[n] ?? JUTS[n];
  return juts ? { name: `ro-${n}`, juts } : { name: `ro-${n}` };
});

/** Tall beside low, light beside dark, and no color twice in a row. */
const BLOCKS = {
  harlem: ['hl-flats', 'hl-bodega', 'hl-church', 'hl-brown', 'hl-mural', 'hl-walkup', 'hl-records', 'hl-turret', 'hl-theater', 'hl-rose', 'hl-garden'],
  square: ['sq-koffee', 'sq-scaffold', 'sq-moon', 'sq-honk', 'sq-hotel', 'sq-cab', 'sq-slice', 'sq-pigeon', 'sq-subwave', 'sq-dumpling'],
  sunset: ['ws-arches', 'ws-glass', 'ws-walkup', 'ws-steps', 'ws-cross', 'ws-crown', 'ws-grand'],
} as const;
/**
 * Both sides of a street have the same houses. `Layout` begins the round somewhere else every evening and sees to it that hardly a house faces itself.
 */
const turned = (list: readonly string[], k: number): string[] => [...list.slice(k), ...list.slice(0, k)];

// ------------------------------------------------------------------------------------------------ what stands beside the road

const post = (names: string | readonly string[], side: Post['side'], out: number, every: number, at: number, more: Partial<Post> = {}): Post => ({
  names: (typeof names === 'string' ? [names] : names).map((n) => `ro-${n}`), px: 14, side, out, every, at, ...more,
});
/** People who cheer, one after the other, never the same two side by side. */
const watchers = (some: readonly number[], every: number, at: number, out = 1.9): Post[] => some.map((k, i) => ({
  names: watcher(WATCHERS[k]!), frames: FRAMES, px: 18, side: i % 2 ? 'left' : 'right', out: out + (i % 3) * 0.5, every, at: at + (i * every) / some.length, loose: 0.12, flip: true,
}));

/** The light before each crossing, and the name of the street on a board `board` metres beside the kerb. */
const lights = (where: keyof typeof STREETS, from: number, every: number, board = -0.65): Post[] => STREETS[where].map((_, i) => from + i * every)
  .flatMap((at, i) => [post(`mast-${where}`, 'right', 0.6, 0, at), post(`board-${where}-${i}`, 'right', board, 0, at, { up: 7.4, px: 20 })]);

/** What Manhattan looks like, section by section. */
export const CITY: CityLook = {
  harlem: {
    left: fronts(LEFT, BLOCKS.harlem), right: fronts(RIGHT, turned(BLOCKS.harlem, 5)),
    posts: [
      post(['tree-0', 'tree-1'], 'left', 2, 40, 34, { loose: 0.3, px: 17 }), post(['tree-0', 'tree-2'], 'right', 2, 40, 50, { loose: 0.3, px: 17 }),
      post('lamp', 'both', 0.5, 40, 39, { flip: true }),
      post('hydrant', 'right', 0.7, 80, 46), post('mail', 'left', 0.8, 80, 52), post('news', 'right', 0.9, 80, 27), post('bin', 'left', 0.7, 80, 29), post('planter', 'both', 0.9, 80, 66),
      post('corner-h', 'right', 0.6, 80, 87),
      ...watchers([1, 4, 2, 7, 3, 8, 5, 0], 62, 22),
      post('wire', 'over', 0, 0, LIGHT.z, { px: LIGHT.px, up: LIGHT.up }), ...lights('h', 88.5, 80),
      post('pennants', 'over', 0, 160, 58, { px: 12, up: 9.4 }), post('sheet-ride', 'over', 0, 0, 298, { px: 12, up: 9.6 }),
    ],
    lanes: 4, block: 80, far: [{ name: 'ro-far-harlem', x: 0 }], hour: HOUR.harlem,
    road: { a: 0x5a5663, b: 0x55515f, line: 0xf4ead2, gutter: 0x47455a, kerb: 0xc9bba4, walk: 0xab9c8c, walkB: 0xa39486 },
  },
  park: {
    left: fronts(LEFT, ['pk-wood-0', 'pk-wood-2', 'pk-wood-1', 'pk-wood-3']), right: fronts(RIGHT, ['pk-brick', 'pk-palace', 'pk-twins', 'pk-museum', 'pk-chateau', 'pk-dome', 'pk-deco']),
    posts: [
      post(['tree-0', 'tree-1'], 'left', 1.6, 17, 8, { loose: 0.3 }),
      post(['tree-0', 'tree-1', 'tree-0', 'tree-2'], 'right', 1.4, 36, 18, { loose: 0.3 }),
      post('lantern', 'both', 0.6, 24, 4),
      post('bench', 'left', 3, 24, 13), post('cart', 'left', 2.6, 150, 60, { px: 15 }), post('planter', 'right', 0.9, 48, 22), post('hydrant', 'right', 0.7, 96, 58),
      ...watchers([5, 1, 2, 0, 6, 3, 4], 90, 12, 2.1),
    ],
    lanes: 2, block: 0, far: [{ name: 'ro-far-park', x: 0 }], hour: HOUR.park,
    road: { a: 0x5c5a62, b: 0x57555e, line: 0xf6d77a, gutter: 0x4a4a58, kerb: 0xc4b89c, walk: 0xb0a084, walkB: 0xa7977d },
  },
  square: {
    left: fronts(LEFT, BLOCKS.square), right: fronts(RIGHT, BLOCKS.square),
    posts: [
      { names: ['ro-crowd-0-0', 'ro-crowd-0-1'], frames: 2, px: 19, side: 'both', out: 2.4, every: 14, at: 6, loose: 0.2 },
      { names: ['ro-crowd-1-0', 'ro-crowd-1-1'], frames: 2, px: 19, side: 'both', out: 2.4, every: 14, at: 13, loose: 0.2 },
      post('lamp', 'both', 0.4, 45, 18, { flip: true }), post('chimney', 'left', 0.9, 90, 71), post('cart', 'right', 1.7, 90, 62, { px: 15 }), post('corner-s', 'right', 0.5, 90, 45),
      ...lights('s', 46, 90),
    ],
    lanes: 4, block: 90, far: [{ name: 'ro-far-square', x: 0 }, { name: 'ro-far-beacon', x: 0 }], hour: HOUR.square,
    road: { a: 0x4c4a68, b: 0x474563, line: 0xe8dcd0, gutter: 0x3a3956, kerb: 0xa59cb4, walk: 0x7c7490, walkB: 0x756d8a },
  },
  sunset: {
    left: fronts(LEFT, BLOCKS.sunset), right: fronts(RIGHT, turned(BLOCKS.sunset, 1)),
    posts: [
      post(['tree-0', 'tree-2'], 'both', 2, 100, 24, { px: 17 }), post('lamp', 'both', 0.5, 50, 40, { flip: true }),
      post('planter', 'both', 0.9, 50, 12), post('news', 'left', 0.9, 100, 72), post('mail', 'right', 0.8, 100, 80), post('corner-w', 'right', 0.6, 100, 51),
      ...watchers([0, 4, 1, 8, 3, 6, 2, 7], 72, 8),
      // Close to the post, or they hang in front of the sun. The last crossing lies behind the finish, where nobody waits and everybody looks into it.
      ...lights('w', 52, 100, 2.2), post('bulb-line', 'over', 0, 50, 27, { px: 12, up: 9.4 }),
      post('truss', 'both', 1.7, 0, 600, { px: 12 }),
      // Under this one the race begins (`RACE` in `Rivals.ts`).
      post('sheet-race', 'over', 0, 0, 300, { px: 12, up: 9.6 }),
    ],
    lanes: 4, block: 100, far: [{ name: 'ro-far-river', x: 0 }], hour: HOUR.sunset,
    road: { a: 0x5c4a66, b: 0x564561, line: 0xffe0b0, gutter: 0x463656, kerb: 0xd8a890, walk: 0x9a7488, walkB: 0x926c82 },
  },
};

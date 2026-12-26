import { mix } from './Bitmap.ts';

/** The sixteen base colours of the game. Every sprite is built from these and their near shades. */
export const C = {
  navy: 0x172038,
  asphalt: 0x343d57,
  slate: 0x536785,
  lavender: 0x9899b5,
  cream: 0xf4e5c3,
  brick: 0xac5543,
  terracotta: 0xd47a52,
  taxi: 0xf6be38,
  red: 0xf04444,
  park: 0x64865b,
  mint: 0xa9c990,
  sky: 0x91c4d7,
  peach: 0xf4a47b,
  pink: 0xef709d,
  cyan: 0x68d3d5,
  paper: 0xfff3d9,
} as const;

export type Ramp = readonly [dark: number, low: number, mid: number, high: number, light: number];

/** Five steps from shadow to highlight. Shadows lean to navy and lights to cream, never to grey. */
export const ramp = (c: number, depth = 1): Ramp => [
  mix(c, C.navy, 0.62 * depth),
  mix(c, C.navy, 0.32 * depth),
  c,
  mix(c, C.cream, 0.24 * depth),
  mix(c, C.paper, 0.5 * depth),
];

export const R = {
  brick: ramp(C.brick),
  terracotta: ramp(C.terracotta),
  asphalt: ramp(C.asphalt),
  slate: ramp(C.slate),
  lavender: ramp(C.lavender),
  cream: ramp(C.cream),
  taxi: ramp(C.taxi),
  red: ramp(C.red),
  park: ramp(C.park),
  mint: ramp(C.mint),
  sky: ramp(C.sky),
  peach: ramp(C.peach),
  pink: ramp(C.pink),
  cyan: ramp(C.cyan),
  wood: ramp(0x9a6a45),
  steel: ramp(0x6c7a94),
  iron: ramp(0x2b3350, 0.8),
  brown: ramp(0x7a4a3c),
  olive: ramp(0x7d7a4a),
  sand: ramp(0xd9bd8c),
  leafAutumn: ramp(0xd98a3d),
  leafRust: ramp(0xb8543a),
  leafGold: ramp(0xe0b34a),
  teal: ramp(0x3f8f94),
  plum: ramp(0x6b4a74),
} as const;

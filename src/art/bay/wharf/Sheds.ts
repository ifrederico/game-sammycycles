import { DOOR, ROOM, awning, bust, frontDoor, glow, label, lamp, ledge, pane, pendant, sash } from '../../BlockArt.ts';
import { Bitmap, MAT, mix } from '../../Bitmap.ts';
import { BIG } from '../../Font.ts';
import { C, type Ramp } from '../../Palette.ts';
import type { Draw, Front, House } from '../Pack.ts';
import { CRAB, CRUST, DRIFT, GLOOM, NAVY, ORANGE, SAND, SEA, WHITE, battens, pot, smallCrab } from './Tools.ts';

/** A long shed of standing boards under a tin roof. Behind it lie the piers. */
const shed = (r: Ramp, t: Ramp): Front => ({
  wall: r,
  bays: [
    (b) => {
      battens(b, 0, 0, 24, 36, r);
      sash(b, 4, 9, 16, 16, 1, t[1], 2, 2);
      ledge(b, 3, 25, 18, 2, t, r[1]);
    },
    (b) => {
      battens(b, 0, 0, 24, 36, r);
      // Loft door with its hoist.
      b.rect(5, 6, 14, 24, t[1]).frame(5, 6, 14, 24, t[3]).line(6, 28, 17, 8, t[3]).line(6, 8, 17, 28, t[3]).rect(10, 1, 3, 4, DRIFT[1]).vline(11, 5, 4, C.cream);
    },
  ],
  mix: [0, 0, 1],
  top: { h: 13, draw: (b) => {
    // Corrugated iron, a gutter, and gull droppings nobody mentions.
    for (let x = 0; x < 24; x++) b.vline(x, 0, 10, [0xa9b1bd, 0x8b95a8, 0x707c95, 0x8b95a8][x % 4]!);
    b.hline(0, 0, 24, 0xd5d6d4).rect(0, 9, 24, 2, t[1]).hline(0, 9, 24, t[4]).hline(0, 11, 24, r[1]).hline(0, 12, 24, r[1]);
    b.rect(9, 3, 3, 4, 0xa8705a);
  } },
  bases: [
    [24, (b) => {
      battens(b, 0, 0, 24, 48, r);
      frontDoor(b, 5, 48, t === WHITE ? DOOR.mustard : DOOR.blue, 0, 'glass', 14, 29);
      lamp(b, 11, 12);
      b.rect(0, 45, 5, 3, r[0]).rect(19, 45, 5, 3, r[0]);
    }],
    [48, (b) => {
      battens(b, 0, 0, 48, 48, r);
      // One leaf of the sliding door is open: ice, boxes, a lamp.
      b.rect(2, 7, 44, 3, DRIFT[1]).hline(2, 7, 44, DRIFT[4]);
      b.rect(4, 11, 20, 37, GLOOM[0]).rect(4, 40, 20, 8, GLOOM[1]);
      pendant(b, 13, 11, 16);
      for (const [x, y] of [[6, 41], [14, 41], [9, 34]] as const) b.rect(x, y, 8, 6, 0xb9d4dc).hline(x, y, 8, C.paper).hline(x, y + 5, 8, 0x7f9fb6);
      battens(b, 25, 10, 20, 38, t, 5);
      b.frame(25, 10, 20, 38, t[1]).line(26, 46, 43, 12, t[1]).line(26, 45, 43, 11, t[4]).rect(27, 28, 2, 5, NAVY[1]);
    }],
    [24, (b) => {
      battens(b, 0, 0, 24, 48, r);
      sash(b, 4, 12, 16, 15, 2, t[1], 2, 2);
      ledge(b, 3, 27, 18, 2, t, r[1]);
      pot(b, 2, 41, ORANGE[2]);
      pot(b, 9, 34);
      b.rect(0, 47, 24, 1, r[0]);
    }],
  ],
  floors: [0, 1],
});

export const SHEDS: Readonly<Record<string, Front>> = { 'fw-shed': shed(DRIFT, WHITE), 'fw-barn': shed(SEA, WHITE) };

const shopfront = (b: Bitmap, r: Ramp, text: string, face: Ramp): void => {
  battens(b, 0, 0, b.w, 48, r, 5);
  b.rect(2, 2, b.w - 4, 11, face[1]).hline(2, 2, b.w - 4, face[3]).hline(2, 12, b.w - 4, face[0]);
  label(b, 2, 4, b.w - 4, text, 0xffefc8, BIG);
  b.rect(0, 45, b.w, 3, r[1]).hline(0, 45, b.w, r[0]);
};

const bicycle = (b: Bitmap, x: number, y: number, c: number): void => {
  for (const cx of [x + 6, x + 20]) b.ring(cx, y + 11, 5.5, 1, 0xd8d3cc).rect(cx - 1, y + 10, 2, 2, 0x8b95a8);
  b.line(x + 6, y + 10, x + 9, y + 4, c).line(x + 9, y + 4, x + 17, y + 4, c).line(x + 12, y + 11, x + 17, y + 4, c).line(x + 12, y + 11, x + 8, y + 5, c).line(x + 6, y + 11, x + 12, y + 11, c).line(x + 20, y + 10, x + 17, y + 2, c);
  b.hline(x + 6, y + 2, 4, 0x6a4a48).hline(x + 15, y + 1, 4, 0x3a4463);
};

const jumper = (b: Bitmap, x: number, y: number, c: number, mark: 'crab' | 'boat' | 'bar'): void => {
  const d = mix(c, C.navy, 0.3);
  b.rect(x + 3, y, 9, 13, c).rect(x, y + 1, 3, 9, c).rect(x + 12, y + 1, 3, 9, d).vline(x + 11, y + 1, 12, d).hline(x + 6, y, 3, d).hline(x + 3, y + 12, 9, d);
  if (mark === 'crab') b.rect(x + 5, y + 5, 5, 3, C.paper).rect(x + 4, y + 3, 1, 2, C.paper).rect(x + 10, y + 3, 1, 2, C.paper);
  else if (mark === 'boat') b.hline(x + 5, y + 8, 5, C.paper).hline(x + 6, y + 9, 3, C.paper).poly([[x + 7, y + 3], [x + 10, y + 7], [x + 7, y + 7]], C.paper);
  else b.hline(x, y + 5, 15, C.paper).hline(x, y + 7, 15, C.paper);
};

export const SHOPS: Readonly<Record<string, readonly [w: number, draw: Draw]>> = {
  'fw-shop-bikes': [72, (b) => {
    shopfront(b, NAVY, 'BIKE RENTAL', CRAB);
    b.rect(4, 16, 64, 29, GLOOM[1]).rect(4, 16, 64, 2, GLOOM[0]).rect(4, 41, 64, 4, GLOOM[2]);
    for (const x of [16, 36, 56]) pendant(b, x, 16, 18);
    bicycle(b, 5, 28, 0xf0b83e);
    bicycle(b, 25, 28, 0x5fb0a8);
    bicycle(b, 42, 28, 0xe88a9a);
  }],
  /** Everybody comes here in short sleeves, once. */
  'fw-shop-jumpers': [72, (b) => {
    shopfront(b, WHITE, 'SWEATERS', NAVY);
    b.rect(4, 16, 48, 29, GLOOM[1]).rect(4, 16, 48, 2, GLOOM[0]);
    glow(b, 4, 16, 48, 1, 0xffdf9e);
    b.hline(4, 18, 48, 0xc3cbd0);
    jumper(b, 5, 19, 0xd9644c, 'boat');
    jumper(b, 21, 19, 0x4f7fae, 'crab');
    jumper(b, 37, 19, 0x5f9c86, 'bar');
    b.rect(4, 36, 48, 9, 0x8a6a5a).hline(4, 36, 48, 0xc89f78);
    for (const [x, c] of [[6, 0xe9c46a], [16, 0xd9644c], [26, 0x4f7fae], [36, 0xeee4d0]] as const) b.rect(x, 33, 8, 3, c).hline(x, 33, 8, mix(c, C.paper, 0.4));
    frontDoor(b, 55, 48, DOOR.wine, 3, 'glass', 14, 30);
  }],
  'fw-shop-taffy': [48, (b) => {
    shopfront(b, [0x7f5665, 0xb98088, 0xe3ada2, 0xecc0b2, 0xfbe0ce], 'TAFFY', SEA);
    awning(b, 1, 14, 46, 7, SEA, WHITE, 5);
    pane(b, 3, 23, 42, 19, 4, WHITE, ROOM);
    bust(b, 35, 42, 15, { shirt: 0xf3ead8, hair: 0x8a5a3c, style: 'bow', hat: C.pink });
    for (const [x, c, d] of [[5, 0xef8fb0, C.paper], [12, 0x9fd6b8, 0xf6e2b8], [19, 0xf2c04c, 0xe07a5a]] as const) b.rect(x, 32, 6, 8, c).dither(x, 32, 6, 8, d, 6).hline(x, 31, 6, CRUST[0]).hline(x + 1, 30, 4, CRUST[2]);
    b.rect(3, 40, 42, 2, C.cream);
  }],
  /** The pots boil from first light, and the whole street smells of it. */
  'fw-shop-pots': [72, (b) => {
    shopfront(b, SEA, 'HOT CRAB', CRAB);
    awning(b, 1, 14, 70, 7, CRAB, WHITE, 5);
    b.rect(4, 21, 64, 24, GLOOM[1]).rect(4, 21, 64, 2, GLOOM[0]);
    for (const x of [30, 62]) pendant(b, x, 21, 23);
    // Two kettles on a stove of bricks, with a claw over the rim and steam that catches the lamp.
    b.rect(5, 41, 27, 4, 0x7b4342).hline(5, 41, 27, 0xb16c56);
    for (const x of [6, 20]) {
      b.rect(x, 32, 11, 9, 0x8b95a8).vline(x, 32, 9, 0xd5d6d4).vline(x + 10, 32, 9, 0x5c6780).hline(x - 1, 32, 13, 0xd5d6d4).rect(x + 2, 41, 7, 2, 0xf09a4c, MAT.glow);
      b.rect(x + 3, 30, 2, 2, CRAB[2]).rect(x + 6, 29, 2, 3, CRAB[3]);
      for (let j = 0; j < 7; j++) b.rect(x + 4 + (j % 4 < 2 ? 0 : 2), 28 - j, 2, 1, mix(GLOOM[1], C.paper, 0.75 - j * 0.09));
    }
    bust(b, 40, 40, 15, { shirt: 0xf0e4cc, hair: 0x3a2c3c, style: 'cap', hat: 0x3f5889, skin: [0x9c6448, 0x74463a, 0xa9574a], apron: 0xee8a3e });
    // Ice, and what lies on it.
    b.rect(34, 38, 34, 7, 0xb9d4dc).hline(34, 38, 34, C.paper).hline(34, 44, 34, 0x7f9fb6);
    for (const x of [47, 57]) smallCrab(b, x, 33);
    for (const x of [36, 46, 56]) smallCrab(b, x, 38);
  }],
  /** Loaves as big as a wheel. One of them is a crab. */
  'fw-shop-loaves': [72, (b) => {
    shopfront(b, [0x6a4038, 0x9a6248, 0xc98a5c, 0xdba274, 0xf4cf9c], 'SOURDOUGH', NAVY);
    b.rect(3, 16, 50, 28, CRUST[0]).rect(4, 17, 48, 26, 0x4a3448).rect(4, 17, 48, 1, 0x35283c);
    glow(b, 4, 17, 48, 1, 0xffdf9e);
    const loaf = (x: number, y: number, r: number): void => {
      b.oval(x, y, r, r * 0.82, CRUST[1]).oval(x - 0.5, y - 0.8, r - 1, r * 0.82 - 1, CRUST[2]).oval(x - r * 0.3, y - r * 0.4, r * 0.42, r * 0.26, CRUST[3]);
      for (const k of [-0.4, 0.05, 0.5]) b.line(x + r * k - 1, y + r * 0.35, x + r * k + 1.5, y - r * 0.4, CRUST[4]);
    };
    for (const [x, y, r] of [[11, 23, 6], [24, 23, 6], [10, 37, 6.5]] as const) loaf(x, y, r);
    b.rect(4, 29, 28, 2, DRIFT[2]).hline(4, 29, 28, DRIFT[4]);
    // The crab: a round loaf with two claws of dough and raisins for its eyes.
    loaf(26, 38, 6);
    for (const s of [-1, 1]) b.oval(26 + s * 8, 34, 2.6, 2.4, CRUST[2]).rect(26 + s * 8, 31, 1, 2, 0x4a3448).rect(26 + s * 7, 36, 2, 2, CRUST[1]).px(26 + s * 2, 35, 0x3a2433);
    bust(b, 43, 43, 21, { shirt: 0xf3ead8, hair: 0x8a5a3c, style: 'toque', hat: 0xfff6e4, apron: 0xe2ddcf });
    b.rect(3, 43, 50, 2, DRIFT[4]);
    frontDoor(b, 55, 48, DOOR.blue, 3, 'glass', 14, 30);
  }],
  'fw-shop-tackle': [72, (b) => {
    shopfront(b, DRIFT, 'BAIT + ROPE', ORANGE);
    frontDoor(b, 4, 48, DOOR.mustard, 2, 'glass', 14, 30);
    b.rect(21, 16, 48, 29, GLOOM[1]).rect(21, 16, 48, 2, GLOOM[0]);
    // Floats on their strings, a net over the back wall, coils of rope, rods in a barrel.
    for (let x = 21; x < 69; x++) for (let y = 18; y < 34; y++) if ((x + y) % 6 === 0 || (x - y + 60) % 6 === 0) b.px(x, y, 0x4c5a7c);
    for (const [x, y, c] of [[26, 22, 0xee8a3e], [33, 25, 0xf0e4cc], [40, 22, 0xdd573e], [47, 25, 0x5fb0a8]] as const) b.vline(x + 2, 18, y - 18, DRIFT[3]).oval(x + 2.5, y + 3, 3, 4, c).hline(x, y + 2, 5, mix(c, C.paper, 0.6)).vline(x + 1, y + 1, 4, mix(c, C.paper, 0.35));
    for (const [x, c] of [[24, 0xd9b878], [36, 0x5a83b8]] as const) for (let k = 0; k < 4; k++) b.hline(x, 43 - k * 3, 11, mix(c, C.navy, 0.35)).hline(x, 42 - k * 3, 11, c).px(x + 2 + k * 2, 42 - k * 3, mix(c, C.paper, 0.5));
    for (const [x, t] of [[55, 0xc1b48e], [58, 0xdd573e], [61, 0x8492a4], [64, 0xf0b83e]] as const) b.line(x, 36, x + 3, 17, t);
    b.rect(53, 34, 14, 11, 0x8a5f48).vline(53, 34, 11, 0xc89f78).vline(66, 34, 11, 0x5a3c3a).hline(53, 36, 14, 0x5c6780).hline(53, 42, 14, 0x5c6780);
  }],
  'fw-shop-tours': [72, (b) => {
    shopfront(b, WHITE, 'BAY TOURS', SEA);
    // A ticket hatch in the shape of a porthole, and the bay painted all over the boards.
    b.rect(3, 16, 66, 29, 0xf2b48c).rect(3, 30, 66, 15, 0x4f8fa0).hline(3, 30, 66, 0xf9dcae);
    for (let k = 0; k < 9; k++) b.hline(5 + ((k * 23) % 56), 32 + k + (k >> 2), 6, k % 2 ? 0x7fb8bc : 0x3d7488);
    // The bridge, a sail, and a sea lion who has a ticket for life.
    b.vline(10, 18, 13, CRAB[1]).vline(24, 18, 13, CRAB[1]).hline(3, 28, 30, CRAB[1]);
    for (let x = 10; x <= 24; x++) b.px(x, 19 + Math.round(7 * (1 - ((x - 17) / 7) ** 2)), CRAB[2]);
    b.poly([[62, 19], [62, 33], [54, 33]], C.paper).poly([[63, 22], [63, 33], [67, 33]], 0xf0c04c).rect(54, 34, 13, 2, NAVY[1]);
    b.art(5, 33, ['.....mmm......', '....mkmmm.....', '..nmmmmmm.....', '...lmmmmmm....', '....mmmmmmmm..', '....mmmmmmmmmm', 'ffffffffffffff', 'wwwwwwwwwwwwww'], { m: 0x7a5a54, k: 0x1f2744, n: 0x3a2c3c, l: 0xa88474, f: DRIFT[3], w: DRIFT[1] });
    b.oval(42, 33.5, 11, 11, 0xb4713c).oval(42, 33.5, 9.5, 9.5, 0xfbdfa8).oval(42, 33.5, 8.5, 8.5, GLOOM[1]);
    bust(b, 42, 40, 12, { shirt: 0x3f5889, hair: 0xd8d0c8, style: 'cap', hat: 0xfff6e4 });
    b.rect(32, 40, 21, 3, DRIFT[3]).hline(32, 40, 21, DRIFT[4]);
  }],
};

/** Row of the eaves of the low shops by the water, and the four of them, one for each coat. */
const LOW = 66;
const ROW = [['fw-shop-pots', SEA], ['fw-shop-loaves', [0x6a4038, 0x9a6248, 0xc98a5c, 0xdba274, 0xf4cf9c]], ['fw-shop-tackle', DRIFT], ['fw-shop-tours', WHITE]] as const;

/** One storey and a tin roof. The boats lie right behind it: their masts stand higher than the house. */
export const QUAY: House = {
  w: 72, h: LOW + 62, eaves: LOW, walls: ROW.map(([, r]) => r[2]), shops: ROW.map(([name]) => name),
  draw: (b, coat) => {
    const [name, r] = ROW[coat]!;
    const eaves = b.h - LOW;
    // Masts with their stays, the booms rolled up, and a pennant that shows the wind.
    for (const [x, top, c] of [[14 + coat * 4, 10, 0xdd573e], [48 + ((coat * 7) % 12), 0, 0xf0b83e]] as const) {
      b.line(x, top + 6, x - 13, eaves + 4, 0x8c86a0).line(x, top + 6, x + 15, eaves + 4, 0x8c86a0);
      b.rect(x, top, 2, eaves + 4 - top, SAND[1]).vline(x, top, eaves + 4 - top, SAND[4]).rect(x - 5, top + 17, 12, 1, SAND[1]);
      b.rect(x + 2, eaves - 14, 15, 4, C.cream).hline(x + 2, eaves - 11, 15, SAND[1]).rect(x + 6, eaves - 14, 1, 4, NAVY[2]).rect(x + 12, eaves - 14, 1, 4, NAVY[2]);
      b.poly([[x + 2, top], [x + 10, top + 2.5], [x + 2, top + 5]], c);
    }
    for (let x = 0; x < b.w; x++) b.vline(x, eaves, 14, [0xa9b1bd, 0x8b95a8, 0x707c95, 0x8b95a8][x % 4]!);
    b.hline(0, eaves, b.w, 0xd5d6d4).rect(0, eaves + 13, b.w, 3, r[1]).hline(0, eaves + 13, b.w, r[4]).rect(0, eaves + 16, b.w, 2, r[0]);
    if (coat === 0) {
      // The flue of the kettles.
      b.rect(10, eaves - 9, 6, 11, 0x707c95).vline(10, eaves - 9, 11, 0xc6cbd0).rect(8, eaves - 11, 10, 3, 0x5c6780);
      for (const [x, y, s] of [[12, 14, 3], [15, 19, 4], [20, 25, 5], [27, 30, 4]] as const) b.oval(x, eaves - y, s, s * 0.8, mix(0xf4e6e0, 0xc9a8b8, (y - 14) / 30));
    } else if (coat === 1) {
      b.oval(36, eaves - 1, 15, 11, CRUST[1]).oval(35, eaves - 2, 13.5, 9.5, CRUST[2]).oval(31, eaves - 6, 6, 3, CRUST[3]);
      for (const x of [28, 35, 42]) b.line(x - 2, eaves + 3, x + 2, eaves - 7, CRUST[4]).line(x - 1, eaves + 3, x + 3, eaves - 7, CRUST[4]);
      b.rect(19, eaves + 4, 34, 4, DRIFT[2]).hline(19, eaves + 4, 34, DRIFT[4]).hline(19, eaves + 7, 34, DRIFT[0]);
      for (let y = 8; y < 13; y++) for (let x = 19; x < 53; x++) b.px(x, eaves + y, [0xa9b1bd, 0x8b95a8, 0x707c95, 0x8b95a8][x % 4]!);
    } else if (coat === 2) for (const [x, c] of [[8, 0xdd573e], [17, 0xf0e4cc], [26, 0xee8a3e]] as const) b.oval(x, eaves + 14, 4, 5, c).hline(x - 4, eaves + 14, 8, mix(c, C.navy, 0.3)).px(x - 2, eaves + 11, mix(c, C.paper, 0.7));
    else {
      // A ring from a boat, big enough to be read from the hill.
      b.ring(20, eaves + 1, 10, 4, 0xdd573e);
      for (const [x, y] of [[18, -9], [18, 7], [10, -1], [26, -1]] as const) b.rect(x, eaves + y, 4, 4, WHITE[4]);
    }
    const shop = new Bitmap(b.w, 48);
    SHOPS[name]![1](shop);
    b.blit(shop, 0, b.h - 48);
  },
};

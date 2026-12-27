import { MAT, mix, type Bitmap } from '../../Bitmap.ts';
import { awning, bust, crate, front, frontDoor, glow, ledge, pane, pendant, spines } from '../../BlockArt.ts';
import { C, R, ramp, type Ramp } from '../../Palette.ts';
import type { Draw, Front } from '../Pack.ts';
import { GOLDEN, OCHRE, PLUM, TEAL, type Coat } from './Coats.ts';
import { swell } from './Letters.ts';
import { boards, cornice, cresting, garage, garland, light, slantBay } from './Parts.ts';

/** The main street: every sign is painted by hand, and whoever painted it was in a good mood. */

/** The six colours that everything here is dipped in. */
export const DYE = [0xf0587c, 0xf8a440, 0xf8dc68, 0x58b888, 0x4490cc, 0x9a64c4] as const;

/** Colour of dyed cloth, seen from the knot in the middle: a spiral of six. */
export const dyed = (dx: number, dy: number, arms = 1, tight = 0.5): number => {
  const turn = (Math.atan2(dy, dx) / (Math.PI * 2)) * 6 * arms;
  return DYE[((Math.floor(Math.hypot(dx, dy) * tight + turn) % 6) + 6) % 6]!;
};

const SHIRT = ['...##....##...', '..####..####..', '.############.', '##############', '##############', '###.######.###', '#...######...#', '....######....', '....######....', '....######....', '....######....', '....######....', '....######....'] as const;
export const shirt = (b: Bitmap, x: number, y: number, k: number): void => {
  SHIRT.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch !== '#') return;
    const c = k === 1 ? DYE[(Math.floor(Math.hypot(i - 6.5, j - 6) / 1.8) + 3) % 6]! : dyed(i - 6.5, j - 6, k ? 2 : 1, 0.45);
    b.px(x + i, y + j, i > 8 ? mix(c, C.navy, 0.16) : j < 3 ? mix(c, C.paper, 0.25) : c);
  }));
  b.hline(x + 5, y, 4, 0x3a3354);
};

/** The painted board over a shop: a border, a ground, and the word. */
export const sign = (b: Bitmap, text: string, ground: Ramp, top: number, foot: number, edge = GOLDEN, middle = b.w / 2): void => {
  b.rect(1, 1, b.w - 2, 16, ground[2]).rect(1, 10, b.w - 2, 7, mix(ground[2], ground[1], 0.5));
  b.hline(1, 1, b.w - 2, edge[4]).hline(1, 16, b.w - 2, edge[1]).vline(1, 1, 16, edge[3]).vline(b.w - 2, 1, 16, edge[1]);
  swell(b, middle, 3, text, top, foot, ground[0]);
  b.shade(0, 17, b.w, 2, 0.75);
};

export const base = (b: Bitmap, r: Ramp): void => {
  front(b, r);
  for (let x = 6; x < b.w - 6; x += 12) b.rect(x, 43, 8, 1, r[3]);
};

const SKY: Ramp = ramp(0x4878b8);
const NIGHT: Ramp = ramp(0x4a3a78);
const CORAL: Ramp = ramp(0xe0644c);
const LEAF: Ramp = ramp(0x3f8a64);
const BERRY: Ramp = ramp(0xa8406c);
const HONEY: Ramp = ramp(0xe8a83c);

/** A guitar on its hook, neck up, 9×21. */
const guitar = (b: Bitmap, x: number, y: number, c: number): void => {
  b.rect(x + 3, y, 3, 3, 0x3a2c3c).rect(x + 4, y + 2, 1, 9, 0x6e4c42);
  b.oval(x + 4.5, y + 11.5, 3, 3, c).oval(x + 4.5, y + 16.5, 4.5, 4, c);
  b.vline(x + 1, y + 14, 5, mix(c, C.paper, 0.5)).vline(x + 2, y + 10, 3, mix(c, C.paper, 0.5)).vline(x + 8, y + 15, 4, mix(c, C.navy, 0.35));
  b.rect(x + 4, y + 12, 1, 2, 0x3a2c3c).hline(x + 3, y + 17, 3, 0x3a2c3c);
};

export const SHOPS: Readonly<Record<string, readonly [w: number, draw: Draw]>> = {
  'ha-records': [72, (b) => {
    base(b, NIGHT);
    pane(b, 4, 21, 46, 21, 0, NIGHT);
    // Sleeves in the window, and a disc that catches the light.
    const sleeves: readonly [number, number][] = [[0xf0587c, 0xf8dc68], [0x58b888, 0xfff3d9], [0xf8a440, 0x9a4470], [0x4490cc, 0xf8dc68]];
    sleeves.forEach(([a, c], k) => {
      const x = 6 + k * 11;
      b.rect(x, 23, 9, 9, a).hline(x, 23, 9, mix(a, C.paper, 0.4));
      if (k === 0) b.oval(x + 4.5, 27.5, 3, 3, c);
      if (k === 1) b.poly([[x + 1, 31], [x + 4.5, 24], [x + 8, 31]], c);
      if (k === 2) for (let i = 1; i < 8; i += 2) b.vline(x + i, 25, 6, c);
      if (k === 3) b.rect(x + 2, 26, 5, 1, c).rect(x + 2, 28, 5, 1, c).rect(x + 2, 30, 3, 1, c);
    });
    b.rect(4, 38, 46, 4, R.wood[2]).hline(4, 38, 46, R.wood[4]);
    spines(b, 6, 33, 30, 5, 41);
    bust(b, 43, 38, 14, { shirt: 0xf0a040, hair: 0x6a4038, style: 'long' });
    frontDoor(b, 54, 48, BERRY, 1, 'glass', 14, 28);
    b.oval(61, 29.5, 4.5, 4.5, 0x232b47).oval(61, 29.5, 1.8, 1.8, C.taxi);
    sign(b, 'RECORDS', NIGHT, 0xffe27a, 0xff7a6a);
    crate(b, 6, 41, 16, 7);
    spines(b, 8, 38, 12, 4, 12);
  }],
  'ha-vintage': [72, (b) => {
    base(b, LEAF);
    pane(b, 22, 21, 46, 21, 0, LEAF);
    frontDoor(b, 4, 48, CORAL, 1, 'glass', 14, 28);
    // A fringed jacket and a dress with daisies.
    b.rect(28, 24, 12, 11, 0xb06a40).rect(26, 25, 3, 8, 0xc88050).rect(39, 25, 3, 8, 0x8a5038).vline(34, 24, 11, 0x5a3a3a);
    for (let x = 28; x < 40; x += 2) b.vline(x, 35, 3, 0xd89a60);
    b.poly([[47, 23], [55, 23], [54, 29], [59, 40], [43, 40], [48, 29]], 0xf0587c).vline(48, 24, 5, 0xf890a0);
    for (const [x, y] of [[46, 37], [50, 33], [55, 38], [51, 38], [50, 26]] as const) b.rect(x, y, 2, 2, C.paper);
    sign(b, 'VINTAGE', LEAF, 0xfff0b0, 0xf8a440);
    // The rack outside.
    const rail = 29;
    b.hline(36, rail, 34, 0xd0d8dc).vline(37, rail, 18, 0xa8b4c0).vline(68, rail, 18, 0x7484a0).hline(35, 47, 5, 0x5a6884).hline(66, 47, 5, 0x5a6884);
    [0xf8a440, 0x4490cc, 0xf0587c, 0xf8dc68, 0x9a64c4, 0x58b888, 0xe0644c].forEach((c, k) => {
      const x = 39 + k * 4;
      const h = [12, 15, 11, 14, 12, 15, 11][k]!;
      b.px(x + 1, rail - 1, 0xd0d8dc);
      b.rect(x, rail + 1, 4, h, c).vline(x, rail + 1, h, mix(c, C.paper, 0.4)).vline(x + 3, rail + 2, h - 1, mix(c, C.navy, 0.35));
    });
  }],
  'ha-tiedye': [72, (b) => {
    const r = ramp(0xf0c868);
    base(b, r);
    pane(b, 4, 21, 48, 21, 0, r);
    b.rect(4, 38, 48, 4, R.wood[2]).hline(4, 38, 48, R.wood[4]);
    for (let k = 0; k < 6; k++) b.rect(6 + k * 8, 35, 6, 3, DYE[k]!).hline(6 + k * 8, 35, 6, mix(DYE[k]!, C.paper, 0.45));
    frontDoor(b, 55, 48, BERRY, 1, 'glass', 14, 28);
    sign(b, 'TIE DYE', BERRY, 0xfff0a0, 0xf88a5a);
    // The washing line across the window.
    for (let x = 2; x < 54; x++) b.px(x, 20 + Math.round(Math.sin(((x - 2) / 52) * Math.PI) * 1.4), C.paper);
    shirt(b, 4, 21, 0);
    shirt(b, 21, 22, 1);
    shirt(b, 38, 21, 2);
  }],
  'ha-guitars': [72, (b) => {
    const r = ramp(0xc8584a);
    base(b, r);
    pane(b, 4, 20, 48, 22, 0, r);
    [0xf0a048, 0x4490cc, 0xe0506a, 0x58b888].forEach((c, k) => guitar(b, 5 + k * 10, 19 + (k % 2), c));
    b.rect(4, 41, 48, 1, R.wood[4]);
    b.rect(43, 32, 8, 9, 0x3a4463).frame(43, 32, 8, 9, 0x7484a4).rect(45, 35, 4, 4, 0x55658a);
    frontDoor(b, 55, 48, HONEY, 1, 'glass', 14, 28);
    sign(b, 'GUITARS', SKY, 0xfff0b0, 0xf8b04c);
  }],
  'ha-posters': [72, (b) => {
    const r = ramp(0x4a9a92);
    base(b, r);
    frontDoor(b, 4, 48, NIGHT, 1, 'glass', 14, 28);
    // Pasted wall to wall: a sun, a wave, an eye that is a flower, rings.
    const sheet = (x: number, k: number): void => {
      const [a, c, d] = ([[0xf0587c, 0xf8dc68, 0x9a2f5c], [0x3f5aa8, 0xf8a440, 0xfff0c8], [0xf8b04c, 0xb03a6a, 0x4a3a78], [0x6a4aa0, 0x6ad0b0, 0xf8dc68]] as const)[k]!;
      b.rect(x, 20, 11, 21, a);
      for (let j = 0; j < 14; j++) {
        for (let i = 0; i < 11; i++) {
          const u = i - 5;
          const v = j - 7;
          const on = k === 0 ? Math.floor((Math.atan2(v, u) / Math.PI) * 6 + 12) % 2 === 0
            : k === 1 ? Math.floor((j + Math.sin(i * 0.7) * 1.8) / 2.4) % 2 === 0
              : k === 2 ? Math.hypot(u, v) < 2.4 || (Math.hypot(u, v) < 5.4 && Math.cos(Math.atan2(v, u) * 6) > 0) : Math.floor(Math.hypot(u, v) / 1.7) % 2 === 0;
          if (on) b.px(x + i, 20 + j, c);
        }
      }
      if (k === 0) b.oval(x + 5.5, 27.5, 3, 3, d);
      if (k === 2) b.oval(x + 5.5, 27.5, 1.6, 1.6, d);
      b.rect(x + 1, 35, 9, 2, d).rect(x + 2, 38, 7, 1, d).hline(x, 41, 11, r[0]).vline(x + 11, 21, 20, r[1]);
    };
    for (let k = 0; k < 4; k++) sheet(21 + k * 12, k);
    sign(b, 'POSTERS', CORAL, 0xfff4c0, 0xffc85a);
  }],
  'ha-incense': [72, (b) => {
    base(b, BERRY);
    b.rect(4, 20, 46, 22, 0x3a2a50);
    pane(b, 4, 20, 46, 22, 0, BERRY, [0x35264c, 0x46325e, 0x54406e, 0x7a6490]);
    // Shelves of candles, each with its flame, and a thread of smoke.
    [[7, 9, 0xf8dc68], [13, 6, 0xf0587c], [19, 11, 0x58b888], [32, 7, 0xf8a440], [38, 10, 0xb896d8], [44, 6, 0x68c8d8]].forEach(([x, h, c]) => {
      b.rect(x!, 39 - h!, 4, h!, c!).vline(x!, 39 - h!, h!, mix(c!, C.paper, 0.5));
      b.px(x! + 1, 38 - h!, 0x6e4c42);
      glow(b, x! + 1, 35 - h!, 2, 3, 0xffd878);
      b.px(x! + 1, 34 - h!, 0xfff0c0, MAT.glow);
    });
    b.rect(4, 39, 46, 3, R.wood[2]).hline(4, 39, 46, R.wood[4]).rect(25, 37, 6, 2, C.taxi);
    for (let j = 0; j < 13; j++) b.px(27 + Math.round(Math.sin(j * 0.75) * 1.6), 35 - j, 0xc8b8d8);
    // Beads instead of a door.
    b.rect(54, 20, 14, 28, 0x33264a).vline(53, 20, 28, GOLDEN[3]).vline(68, 20, 28, GOLDEN[1]).hline(53, 20, 16, GOLDEN[4]);
    for (let i = 0; i < 7; i++) for (let j = 0; j < 23 - (i % 3) * 2; j++) if (j % 3) b.px(55 + i * 2, 21 + j, DYE[(i + Math.floor(j / 6)) % 6]!);
    sign(b, 'INCENSE', ramp(0x2f6a7a), 0xffe88a, 0xf890a0);
  }],
  'ha-cafe': [72, (b) => {
    const r = ramp(0x8a5ab0);
    base(b, r);
    pane(b, 4, 25, 46, 17, 0, r);
    for (const x of [12, 40]) pendant(b, x, 24, 27);
    bust(b, 21, 40, 13, { shirt: 0x58b888, hair: 0x8a4a3c, style: 'long' });
    bust(b, 36, 40, 13, { shirt: 0xf8a440, hair: 0x3a2c3c, style: 'kerchief', hat: 0xf0587c, left: true });
    b.rect(26, 38, 6, 4, R.wood[2]).hline(25, 37, 8, R.wood[4]).rect(28, 34, 3, 3, C.paper);
    awning(b, 2, 18, 68, 7, HONEY, ramp(0xf4ead2), 6);
    frontDoor(b, 54, 48, LEAF, 1, 'glass', 14, 23);
    sign(b, 'CAFE', LEAF, 0xfff4c8, 0xf8c050);
    // Two cups on the board.
    for (const x of [6, 57]) {
      b.rect(x, 8, 7, 5, C.paper).hline(x + 1, 13, 5, 0xd0c0b0).rect(x + 7, 9, 2, 3, C.paper).px(x + 7, 10, LEAF[1]);
      b.vline(x + 2, 4, 3, 0xd8e8c8).vline(x + 4, 5, 2, 0xd8e8c8);
    }
    // Cushions on the step.
    [[5, 0xf0587c], [15, 0xf8dc68], [25, 0x4490cc], [35, 0xf8a440]].forEach(([x, c]) => {
      b.rect(x! + 1, 41, 8, 6, c!).rect(x!, 42, 10, 4, c!).hline(x! + 1, 41, 8, mix(c!, C.paper, 0.5)).hline(x! + 1, 46, 8, mix(c!, C.navy, 0.4)).rect(x! + 4, 43, 2, 2, C.paper);
    });
  }],
  'ha-comix': [48, (b) => {
    base(b, SKY);
    pane(b, 3, 20, 27, 22, 0, SKY);
    [[4, 0xf8dc68, 0xf0587c], [13, 0xf0587c, 0xfff3d9], [22, 0x58b888, 0xf8dc68]].forEach(([x, a, c], k) => {
      b.rect(x!, 22, 7, 9, a!).hline(x!, 22, 7, C.paper).rect(x! + 1, 24, 5, 5, c!).rect(x! + 2, 25, 1, 2, 0x2f3956).rect(x! + 4, 25, 1, 2, 0x2f3956).hline(x! + 1, 30, 4, mix(a!, C.navy, 0.4));
      // A burst: the hero has arrived.
      b.rect(x!, 32, 7, 8, [0x4490cc, 0xf8a440, 0x9a64c4][k]!).poly([[x! + 3.5, 32], [x! + 5, 35], [x! + 7, 36], [x! + 5, 37], [x! + 3.5, 40], [x! + 2, 37], [x!, 36], [x! + 2, 35]], C.paper);
    });
    frontDoor(b, 32, 48, CORAL, 1, 'glass', 14, 28);
    sign(b, 'COMIX', CORAL, 0xfff8d0, 0xffd860, ramp(0xf4ead2));
  }],
  'ha-skate': [48, (b) => {
    const r = ramp(0xf08a4c);
    base(b, r);
    pane(b, 18, 20, 27, 22, 0, r);
    // Decks on the wall, standing on their tails.
    [0xf0587c, 0x4490cc, 0xf8dc68, 0x58b888].forEach((c, k) => {
      const x = 20 + k * 6;
      b.rect(x, 22, 5, 18, c).hline(x + 1, 21, 3, c).hline(x + 1, 40, 3, c).vline(x, 22, 18, mix(c, C.paper, 0.45)).hline(x, 25, 5, 0x3a4463).hline(x, 37, 5, 0x3a4463);
      if (k % 2) b.rect(x + 1, 29, 3, 4, C.paper);
      else b.line(x + 1, 28, x + 3, 34, C.paper);
    });
    frontDoor(b, 2, 48, NIGHT, 1, 'glass', 14, 28);
    sign(b, 'SKATE', ramp(0x2f8c8c), 0xfff4b0, 0xf8dc50);
  }],
};

// ------------------------------------------------------------------------- the houses over the shops

/** A window on the ground floor. It is listed three times, so that a house does not consist of front doors. */
const parlour = (c: Coat): Draw => (b) => {
  boards(b, 0, 0, 24, 48, c.wall);
  ledge(b, 0, 0, 24, 3, c.trim, c.wall[1]);
  light(b, 7, 14, 10, 20, 2, c, { hood: 'flat', colour: true });
  b.rect(0, 42, 24, 6, c.scale[1]).hline(0, 42, 24, c.trim[2]);
};

/** Upper storeys on a grid of 24, for whatever stands over a shop. */
const flats = (c: Coat, cloth: number): Front => ({
  wall: c.wall,
  bays: [
    (b) => {
      boards(b, 0, 0, 24, 36, c.wall);
      light(b, 7, 9, 10, 19, 3, c, { hood: 'peak' });
    },
    (b) => {
      boards(b, 0, 0, 24, 36, c.wall);
      slantBay(b, 1, 0, 22, c, 7, { panel: 'scales' });
    },
    (b) => {
      boards(b, 0, 0, 24, 36, c.wall);
      light(b, 7, 9, 10, 19, 11, c, { hood: 'arch', colour: true });
    },
    (b) => {
      // Somebody has hung a dyed sheet out to dry.
      boards(b, 0, 0, 24, 36, c.wall);
      light(b, 7, 9, 10, 19, 15, c, { hood: 'peak', blind: cloth });
      for (let j = 0; j < 13; j++) for (let i = 0; i < 12; i++) b.px(6 + i, 22 + j, j === 12 && i % 3 === 0 ? c.wall[1] : dyed(i - 6, j - 5, 1, 0.55));
      b.hline(5, 21, 14, c.trim[4]);
    },
  ],
  mix: [0, 1, 1, 2, 3, 0, 1, 2],
  top: { h: 24, draw: (b) => {
    b.rect(0, 8, 24, 16, c.wall[2]);
    cresting(b, 0, 9, 24);
    cornice(b, 0, 9, 24, 13, c, 8);
    b.hline(0, 23, 24, c.wall[1]);
  } },
  bases: [
    [24, (b) => {
      boards(b, 0, 0, 24, 48, c.wall);
      ledge(b, 0, 0, 24, 3, c.trim, c.wall[1]);
      frontDoor(b, 5, 46, c.door, 1, 'panel', 14, 28);
      b.frame(4, 17, 16, 30, c.trim[3]).hline(3, 14, 18, c.trim[4]).rect(3, 15, 18, 2, c.gilt[2]).hline(2, 46, 20, c.trim[3]).hline(2, 47, 20, c.trim[1]);
      garland(b, 6, 7, 12, c.gilt);
    }],
    [24, parlour(c)],
    [24, parlour(c)],
    [24, parlour(c)],
    [24, (b) => {
      boards(b, 0, 0, 24, 48, c.wall);
      ledge(b, 0, 0, 24, 3, c.trim, c.wall[1]);
      garage(b, 2, 22, 20, 26, c, 5);
      garland(b, 5, 9, 14, c.gilt);
    }],
  ],
  floors: [1, 2],
});

export const FRONTS: Readonly<Record<string, Front>> = { 'ha-flats': flats(OCHRE, 0xf4c8a0), 'ha-rooms': flats(TEAL, 0xf4e0b0), 'ha-parlours': flats(PLUM, 0xf4d0c0) };

/** The sock shop under the famous window. */
export const sockShop = (b: Bitmap): void => {
  base(b, NIGHT);
  pane(b, 5, 21, 52, 21, 0, NIGHT);
  // Socks on a line, every pair another stripe.
  b.hline(5, 22, 52, C.paper);
  for (let k = 0; k < 6; k++) {
    const [x, c, d] = [8 + k * 8, DYE[k]!, DYE[(k + 2) % 6]!];
    for (let j = 0; j < 12; j++) b.hline(x, 23 + j, 4, Math.floor(j / 2) % 2 ? c : k % 2 ? C.paper : d);
    b.rect(x, 35, 7, 4, c).hline(x, 38, 7, mix(c, C.navy, 0.3));
  }
  frontDoor(b, 63, 48, BERRY, 1, 'glass', 14, 28);
  // The word makes room for the shoe that hangs in front of the board.
  sign(b, 'SOCKS', BERRY, 0xfff4b8, 0xf8a848, GOLDEN, 56);
};

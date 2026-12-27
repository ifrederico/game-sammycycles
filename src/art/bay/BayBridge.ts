import type { Atlas } from '../Atlas.ts';
import { Bitmap, MAT } from '../Bitmap.ts';
import { buoy, ferry } from './baybridge/Afloat.ts';
import { cityEast, cityHill, cityWest, ferryBuilding, hills, quay } from './baybridge/City.ts';
import { causeway, crane, harp, island, stacks } from './baybridge/Harbour.ts';
import { drawPeople } from './baybridge/People.ts';
import { lamp, pier, tower } from './baybridge/Tower.ts';
import { drawPier } from './Piers.ts';
import type { Pack } from './Pack.ts';

export const drawBayBridge = (atlas: Atlas): void => {
  const t = tower();
  atlas.add('bb-tower', t.bmp, t.ax, t.ay);
  drawPier(atlas, 'bb-tower', pier(), 0x858ba2);
  atlas.add('bb-lamp', lamp());
  atlas.add('bb-hills', hills(), 0);
  atlas.add('bb-city-west', cityWest(), 0);
  atlas.add('bb-city-east', cityEast(), 0);
  atlas.add('bb-city-hill', cityHill(), 0);
  atlas.add('bb-ferry-building', ferryBuilding());
  atlas.add('bb-quay', quay(), 0);
  atlas.add('bb-island', island());
  const h = harp();
  atlas.add('bb-harp', h.bmp, h.ax, h.ay);
  atlas.add('bb-causeway', causeway(), 0);
  for (const [name, up] of [['bb-crane-up', true], ['bb-crane-out', false]] as const) {
    const c = crane(up);
    atlas.add(name, c.bmp, c.ax, c.ay);
  }
  atlas.add('bb-stacks-0', stacks(0));
  atlas.add('bb-stacks-1', stacks(1));
  atlas.add('bb-ferry', ferry());
  for (const n of [0, 1]) atlas.add(`bb-buoy-${n}`, buoy(n), 30, 46);
  drawPeople(atlas);
  // One lamp of the light show.
  atlas.add('bb-spark', new Bitmap(1, 1).rect(0, 0, 1, 1, 0xffffff, MAT.glow), 0, 0);
};

export const BAY_BRIDGE: Pack = {
  // Midnight: the tower, its strings of lamps, the moon on the water.
  card: (b) => {
    b.rect(0, 0, 50, 9, 0x0c1740).rect(0, 9, 50, 9, 0x14295a).rect(0, 18, 50, 8, 0x1f4c78);
    b.dither(0, 7, 50, 4, 0x14295a, 8).dither(0, 16, 50, 4, 0x1f4c78, 8);
    for (const [x, y] of [[3, 3], [9, 1], [46, 13], [30, 2]] as const) b.px(x, y, 0xe8ecff);
    b.oval(40, 7, 4, 4, 0xfff2cc).rect(39, 6, 1, 1, 0xd8cba8).rect(41, 8, 1, 1, 0xd8cba8);
    // The town far off, small and warm.
    for (const [x, w, h] of [[0, 4, 5], [27, 4, 5], [32, 5, 10], [38, 3, 5], [46, 4, 4]] as const) b.rect(x, 25 - h, w, h, 0x355a92).vline(x, 25 - h, h, 0x4a72aa);
    b.hline(33, 14, 3, 0x4a72aa).poly([[41, 25], [43.5, 11], [46, 25]], 0x4a72aa).px(43, 11, 0xfff0c0);
    for (const [x, y] of [[1, 22], [28, 22], [33, 18], [35, 20], [33, 22], [39, 22], [43, 18], [42, 21], [44, 22], [48, 23]] as const) b.px(x, y, 0xffd98c);
    b.rect(0, 25, 50, 7, 0x0f2148);
    for (let i = 0; i < 6; i++) b.hline(37 + ((i * 3) % 4), 26 + i, 5 - (i % 3), 0xe6e2cc);
    // Cable, strings and lamps: a wave runs through them.
    for (let x = 0; x < 50; x++) {
      const y = Math.round(x < 17 ? 4 + ((17 - x) / 17) ** 1.5 * 9 : 4 + 13 * (1 - ((49 - x) / 32) ** 1.8));
      b.px(x, y, 0xb9c4de);
      if (x % 3 !== 0 || (x > 9 && x < 23)) continue;
      b.vline(x, y + 1, Math.max(0, 22 - y), 0x3f5c96);
      for (let j = y + 2; j < 22; j += 2) b.px(x, j, Math.abs(j - 15 - 3 * Math.sin(x * 0.4)) < 2 ? 0xffffff : 0x9fc0ff);
    }
    // The tower.
    for (let y = 5; y < 22; y += 6) b.line(13, y, 20, y + 5, 0x8f9cba).line(20, y, 13, y + 5, 0xb4bfd8).hline(12, y, 10, 0xd3daea);
    b.rect(11, 3, 3, 27, 0xb9c4de).vline(11, 3, 27, 0xeef2fa).rect(20, 3, 3, 27, 0x9aa6c4).vline(20, 3, 27, 0xd3daea);
    b.hline(12, 3, 10, 0xeef2fa).hline(13, 4, 8, 0x9aa6c4).rect(16, 1, 2, 2, 0xff5a4a);
    b.rect(0, 22, 50, 2, 0x6f82b0).hline(0, 22, 50, 0xd3daea);
  },
  backdrop: { mid: [], midProps: [], midFloors: [0, 0], far: [], farFloors: [0, 0], farStrip: null, sky: 'bb-hills' },
  draw: drawBayBridge,
};

import { Atlas, type Sprite } from './Atlas.ts';
import { Bitmap } from './Bitmap.ts';
import { BAY, PACKS } from './bay/index.ts';
import { drawBlocks } from './BlockArt.ts';
import { BIG, BIG_OUT, LARGE, LARGE_OUT, TINY, TINY_OUT, glyphBitmap, outlinedGlyph, type Face } from './Font.ts';
import { LIFE } from './LifeArt.ts';
import { drawMoments } from './MomentArt.ts';
import { drawLoose } from './LooseArt.ts';
import { drawNature } from './NatureArt.ts';
import { drawPosters } from './PosterArt.ts';
import { drawRoad } from './RoadArt.ts';
import { drawStreet } from './StreetArt.ts';
import { drawUnder } from './UnderArt.ts';
import { drawRideOutUi } from '../ui/RideOutArt.ts';
import { drawUi } from '../ui/UiArt.ts';
import { drawCards } from './CardArt.ts';
import { drawMist } from '../world/Mist.ts';

export interface ArtBook {
  atlas: Atlas;
  white: Sprite;
  faces: Map<Face, Map<string, Sprite>>;
}

const drawBasics = (atlas: Atlas): void => {
  const white = new Bitmap(4, 4);
  white.rect(0, 0, 4, 4, 0xffffff);
  atlas.add('white', white, 0, 0);
  // Pools of light are this disc, stretched and stacked. Its rim is dithered.
  const disc = new Bitmap(64, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const d = Math.hypot(x - 31.5, y - 31.5);
      if (d < 26 || (d < 31.5 && (x + y) % 2 === 0)) disc.px(x, y, 0xffffff);
    }
  }
  atlas.add('glow-disc', disc, 32, 32);
};

type Part = (atlas: Atlas) => void;

/** For the hills and the menus. */
const PARTS: readonly Part[] = [drawStreet, ...LIFE, drawBlocks, ...BAY, drawNature, drawUnder, drawMoments, drawMist, drawLoose, drawRoad, drawUi, drawRideOutUi];

/** Draws the artwork, one part after the other, and says each time which share of it is done. It happens once, when the page opens. */
export function* paint(): Generator<number, ArtBook> {
  // Every phone with WebGL 2 takes a texture this wide.
  const atlas = new Atlas(4096, 4096);
  drawBasics(atlas);
  const faces = new Map<Face, Map<string, Sprite>>();
  const letters: [Face, string][] = [[BIG, 'big'], [TINY, 'tiny'], [BIG_OUT, 'big-out'], [TINY_OUT, 'tiny-out']];
  for (const n of [2, 3, 4]) letters.push([LARGE[n]!, `big-${n}`], [LARGE_OUT[n]!, `big-${n}-out`]);
  for (const [face, name] of letters) {
    const rim = name.endsWith('-out');
    for (const ch of Object.keys(face.glyphs)) {
      if (ch !== ' ') atlas.add(`${name}:${ch}`, rim ? outlinedGlyph(face, ch) : glyphBitmap(face, ch), rim ? 1 : 0, rim ? 1 : 0);
    }
  }
  for (const [i, draw] of PARTS.entries()) {
    draw(atlas);
    yield (i + 1) / (PARTS.length + 1);
  }
  drawCards(atlas, Object.values(PACKS).map((p) => p.card));
  drawPosters(atlas);
  atlas.pack();
  for (const [face, name] of letters) {
    const set = new Map<string, Sprite>();
    for (const ch of Object.keys(face.glyphs)) if (ch !== ' ') set.set(ch, atlas.get(`${name}:${ch}`));
    faces.set(face, set);
  }
  const w = atlas.get('white');
  return { atlas, white: { u: w.u + 1, v: w.v + 1, w: 1, h: 1, ax: 0, ay: 0 }, faces };
}

/** The same in one go. */
export const buildArt = (): ArtBook => {
  const work = paint();
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
};

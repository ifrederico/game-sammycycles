import { describe, expect, it } from 'vitest';
import { ANIMS } from '../src/art/Figure.ts';
import { buildArt } from '../src/art/index.ts';
import { R } from '../src/art/Palette.ts';
import { HAIR_LOCKS, HAIR_POINTS, SammyArt, createSammyPose } from '../src/player/SammyArt.ts';
import { CHESTNUT, Head, INK, SKIN } from '../src/player/SammyHead.ts';
import { ITEMS, lookFrom, type Slot } from '../src/systems/Progression.ts';
import { DRESSING } from '../src/world/Neighborhoods.ts';
import { DOGS } from '../src/world/StreetProps.ts';

const { atlas } = buildArt();
const moves = (name: string): string[] => ['-walk', '-run', '-ride', ''].map((s) => name + s).filter((n) => ANIMS[n]);

describe('the drawings', () => {
  it('has a picture for every frame of every animation', () => {
    expect(Object.keys(ANIMS).length).toBeGreaterThan(80);
    for (const [name, { frames, fps }] of Object.entries(ANIMS)) {
      expect(fps, name).toBeGreaterThan(0);
      for (let i = 0; i < frames; i++) expect(atlas.has(`${name}-${i}`), `${name}-${i}`).toBe(true);
    }
  });

  it('knows everybody and everything the streets ask for', () => {
    DRESSING.forEach((d, stage) => {
      for (const [who] of d.people) expect(moves(who).length, `${who} in stage ${stage}`).toBeGreaterThan(0);
      for (const name of [d.lamp, ...d.trees, ...(d.front ? [d.front.what] : []), ...[...d.props, ...d.parked].map((m) => m[0])]) {
        expect(atlas.has(name) || ANIMS[name] !== undefined, `${name} in stage ${stage}`).toBe(true);
      }
    });
    for (const dog of DOGS) for (const s of ['-walk', '-idle']) expect(ANIMS[dog + s], dog + s).toBeDefined();
    for (let i = 0; i < 10; i++) for (const s of ['-walk', '-idle', '-cheer']) expect(ANIMS[`ped-${i}${s}`], `ped-${i}${s}`).toBeDefined();
  });

  it('leaves room in the texture, so that nothing is ever dropped', () => {
    expect(atlas.filled).toBeLessThan(0.95);
  });
});

describe('Sammy', () => {
  const art = new SammyArt();
  const { w, h } = art.bmp;
  const cut = (): boolean => {
    for (let i = 0; i < w; i++) if (art.bmp.mat(i, 0) || art.bmp.mat(i, h - 1)) return true;
    for (let i = 0; i < h; i++) if (art.bmp.mat(0, i) || art.bmp.mat(w - 1, i)) return true;
    return false;
  };
  const pixels = (): number => {
    let n = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (art.bmp.mat(x, y)) n++;
    return n;
  };

  it('is never cut off, whichever way up, with an arm in the air and the hair out', () => {
    for (let deg = 0; deg < 360; deg += 6) {
      for (const cheer of [0, 1]) {
        const p = createSammyPose();
        Object.assign(p, { angle: (deg / 180) * Math.PI, cheer, stretch: 2, crank: deg / 9 });
        for (let k = 0; k < HAIR_LOCKS * HAIR_POINTS; k++) p.hair[k * 2] = -3 * ((k % HAIR_POINTS) + 1);
        art.draw(p);
        expect(cut(), `${deg} degrees`).toBe(false);
        expect(pixels()).toBeGreaterThan(600);
      }
    }
  });

  it('has two equal eyes with skin all around them, however he holds his head', () => {
    const skin = new Set([SKIN[1], SKIN[2], SKIN[3], 0xef8a76, 0xffffff, CHESTNUT[1]]);
    for (const style of ['classic', 'skate', 'racer', 'cap', 'crown'] as const) {
      const head = new Head(style, R.cream, R.red, CHESTNUT);
      for (const face of ['calm', 'blink', 'grin', 'focus', 'aside'] as const) {
        // He only looks aside while he stands.
        const far = face === 'aside' ? 2 : 3;
        for (let step = -far; step <= far; step++) {
          const what = `${style}, ${face}, tilted by ${step}`;
          const px = new Map<string, number>();
          const cut = head.cut(face, step);
          for (let i = 0; i < cut.length; i += 3) px.set(`${cut[i]},${cut[i + 1]}`, cut[i + 2]!);
          const eyes: [number, number][][] = [];
          const seen = new Set<string>();
          for (const [at, color] of px) {
            if (color !== INK || seen.has(at)) continue;
            const eye: [number, number][] = [];
            const todo = [at];
            while (todo.length) {
              const p = todo.pop()!;
              if (seen.has(p)) continue;
              seen.add(p);
              const [x, y] = p.split(',').map(Number) as [number, number];
              eye.push([x, y]);
              for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
                const c = px.get(`${nx},${ny}`);
                if (c === INK) todo.push(`${nx},${ny}`);
                else expect(c !== undefined && skin.has(c), what).toBe(true);
              }
            }
            eyes.push(eye);
          }
          expect(eyes.length, what).toBe(2);
          const shape = (e: [number, number][]): string => {
            const x0 = Math.min(...e.map((p) => p[0]));
            const y0 = Math.min(...e.map((p) => p[1]));
            return e.map(([x, y]) => `${x - x0},${y - y0}`).sort().join(' ');
          };
          expect(shape(eyes[0]!), what).toBe(shape(eyes[1]!));
        }
      }
    }
  });

  it('can wear and ride everything in the locker', () => {
    const slots: Slot[] = ['bike', 'frame', 'wheels', 'jacket', 'helmet', 'bag', 'hair'];
    for (const slot of slots) {
      for (const item of ITEMS.filter((i) => i.slot === slot)) {
        art.look = lookFrom({ [slot]: item.id });
        art.draw(createSammyPose());
        expect(cut(), item.name).toBe(false);
        expect(pixels(), item.name).toBeGreaterThan(600);
      }
    }
    // Something from an older version, or from nowhere: back to day one.
    expect(lookFrom({ jacket: 'moonsuit', frame: 'unicycle' })).toEqual(lookFrom({}));
  });
});

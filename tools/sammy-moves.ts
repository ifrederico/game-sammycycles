/**
 * Everything Sammy does in the ride-out as a series of pictures, 0.05 s apart, without a browser:
 *   node tools/sammy-moves.ts [back|side|over|hit|swing|jab|wheel|hop|ride|boost|lean|look|win|all] [scale] [side] [helmet]
 * The pictures land in tools/out.
 */
import { Bitmap } from '../src/art/Bitmap.ts';
import { TINY, paintText } from '../src/art/Font.ts';
import { DEFAULT_LOOK } from '../src/player/SammyArt.ts';
import { SammyBack } from '../src/player/SammyBack.ts';
import { Body } from '../src/rideout/Body.ts';
import type { Rider } from '../src/rideout/Contract.ts';
import { lookFrom } from '../src/systems/Progression.ts';
import { writePng } from './png.ts';

const [what = 'all', size = '2', way = '1', outfit = ''] = process.argv.slice(2);
const side = Number(way) < 0 ? -1 : 1;
const look = outfit ? lookFrom({ helmet: outfit }) : DEFAULT_LOOK;
const H = 1 / 60;
const EVERY = 3;

/** What he does `t` seconds after it has begun. */
type Move = (t: number) => Partial<Rider>;
const down = (more: Partial<Rider>): Move => (t) => {
  const act = t < 0 ? 'ride' : t < 0.5 ? 'fall' : t < 0.83 ? 'sit' : t < 1.15 ? 'up' : 'ride';
  const at = act === 'fall' ? t / 0.5 : act === 'sit' ? (t - 0.5) / 0.33 : act === 'up' ? (t - 0.83) / 0.32 : 0;
  return { act, at, side, v: t < 0 ? 14 : 14 * Math.exp(-t * 3), ...(t < 0 ? {} : more), balance: act === 'ride' ? 1 : more.balance ?? 1 };
};
const swing = (t: number): number => (t < 0.09 ? (0.5 * t) / 0.09 : 0.5 + (0.5 * (t - 0.09)) / 0.24);
const strike = (weapon: Rider['weapon']): Move => (t) => {
  const s = (t < 0.4 ? side : -side) as -1 | 1;
  const at = swing(t < 0.4 ? t : t - 0.4);
  return t >= 0 && at < 1 ? { act: 'swing', at, side: s, weapon } : { weapon };
};
const MOVES: Record<string, readonly [from: number, to: number, Move]> = {
  back: [-0.1, 1.25, (t) => ({ ...down({ balance: 0.8 })(t), wheel: t < 0 ? 1 + t : Math.max(0, 1 - t * 4) })],
  side: [-0.05, 1.25, down({ balance: 0 })],
  over: [-0.05, 1.25, (t) => ({ ...down({ balance: 0 })(t), v: t < 0 ? 14 : 4 })],
  hit: [-0.05, 0.4, (t) => (t >= 0 && t < 0.32 ? { act: 'hit', at: t / 0.32, side } : {})],
  swing: [-0.05, 0.8, strike('paper')],
  jab: [-0.05, 0.8, strike(null)],
  wheel: [0, 3, (t) => ({ wheel: Math.min(1, t < 0.3 ? t * 2.3 : 0.7 + Math.max(0, t - 2.1) * 0.33) })],
  ride: [0, 1.4, () => ({})],
  coast: [3.4, 5.4, () => ({})],
  start: [-0.2, 1.4, (t) => ({ v: t < 0 ? 0 : Math.min(14, t * 9) })],
  boost: [-0.05, 1.3, (t) => ({ boosting: t > 0 && t < 1 })],
  long: [-0.05, 2, (t) => ({ lean: t < 0 || t > 1.5 ? 0 : side * 0.8 })],
  lean: [-0.05, 1.3, (t) => ({ lean: t < 0 ? 0 : t < 0.55 ? side : t < 1 ? -side : 0 })],
  look: [7.25, 7.95, () => ({})],
  win: [0, 7.4, (t) => (t < 0 ? {} : { home: 1, wheel: t < 2.1 ? Math.min(0.7, Math.max(0, t - 0.25) * 2.3) : Math.max(0, 0.7 - (t - 2.1) * 4.6), v: t < 5 ? 13 : Math.max(0, 13 - (t - 5) * 10) })],
  hop: [-0.05, 1.3, (t) => ({ y: t < 0 || t > 1 ? 0 : 4 * t * (1 - t) * 1.2 })],
};

const art = new SammyBack(new Bitmap(128, 128));
for (const [name, [from, to, move]] of Object.entries(MOVES)) {
  if (what !== 'all' && what !== name) continue;
  const shots: [number, Bitmap][] = [];
  const me: Rider = { id: 'sammy', x: 0, y: 0, z: 0, v: 14, lean: 0, wheel: 0, pedal: 0.1, push: 1, poised: 0, act: 'ride', side, at: 0, weapon: null, wear: 0, balance: 1, safe: 0, boosting: false };
  const legs = new Body('sammy');
  let n = 0;
  // He has to have pedalled for a while before he lets it roll.
  for (let t = from - (name === 'coast' ? 6 : 1); t < to; t += H) {
    Object.assign(me, { wheel: 0, act: 'ride', at: 0, y: 0 }, move(t));
    // His legs, as in the game.
    const { act, side: s, lean, wheel, y, v, boosting } = me;
    Object.assign(legs, { act, side: s, lean, wheel, y, v, boosting, clock: 0 });
    legs.live(H);
    Object.assign(me, { pedal: legs.pedal, push: legs.push, poised: legs.poised });
    art.draw(look, me, 2 + t);
    if (t >= from - 0.001 && n++ % (name === 'wheel' ? 6 : name === 'coast' || name === 'ride' ? 5 : EVERY) === 0) {
      const b = new Bitmap(128, 128);
      b.blit(art.bmp, 0, 0);
      // Where the grip of what he holds is.
      if (me.weapon && art.hand) b.rect(art.cx + art.hand.x - 1, art.cy - art.hand.y - 12, 3, 14, 0x68d3d5);
      shots.push([t, b]);
    }
  }
  const cols = 7;
  const [w, h] = [124, 118];
  const sheet = new Bitmap(cols * w, Math.ceil(shots.length / cols) * h);
  sheet.rect(0, 0, sheet.w, sheet.h, 0x5a5670);
  shots.forEach(([t, b], i) => {
    const [x, y] = [(i % cols) * w, Math.floor(i / cols) * h];
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
      const c = b.get(u + 2, v + 10);
      if (c >= 0) sheet.px(x + u, y + v, c);
    }
    paintText(sheet, x + 2, y + 2, t.toFixed(2), 0xf4e5c3, TINY);
  });
  const file = `tools/out/moves-${name}${side < 0 ? '-l' : ''}${outfit ? `-${outfit}` : ''}.png`;
  writePng(file, sheet.scaled(Number(size)));
  console.log(file, shots.length);
}

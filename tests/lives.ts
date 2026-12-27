/**
 * Somebody's first twenty-five rides, on a processor of their own, because a life is long: `node tests/lives.ts 1`.
 * Prints what each ride has brought them, and how far its longest jump went.
 */
import { Session } from '../src/game/Session.ts';
import { Progression } from '../src/systems/Progression.ts';
import { Storage } from '../src/systems/Storage.ts';
import { casual } from './riders.ts';

const who = Number(process.argv[2]);
const kept = new Map<string, string>();
const memory = {
  length: 0, clear: () => kept.clear(), getItem: (k: string) => kept.get(k) ?? null, key: () => null, removeItem: (k: string) => void kept.delete(k), setItem: (k: string, v: string) => void kept.set(k, v),
};
const p = new Progression(new Storage(memory));
const rides = Array.from({ length: 25 }, (_, n) => {
  const s = new Session();
  s.start({ mode: 'endless', seed: who * 1000 + n * 7919, stage: 0, stay: false, intro: n < 3, first: n === 0, auto: false, best: 0 });
  s.listener = { onStage: (k) => p.visit(k), onRoute: (r) => p.found(r.kind), onPickup: (x) => void (x.kind === 'postcard' && p.postcard(x.data)) };
  p.begin();
  for (const press = casual(who * 100 + n); s.phase !== 'over' && s.time < 900; s.step()) s.input.dive = press(s);
  const won = p.reward(s).map((x) => x.id);
  p.finish(s);
  return { won, jump: s.scoring.stats.longestJump };
});
console.log(JSON.stringify(rides));

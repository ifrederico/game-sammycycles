import { paint, type ArtBook } from './art/index.ts';
import { Game } from './game/Game.ts';
import { goOffline } from './systems/Install.ts';

const canvas = document.getElementById('game') as HTMLCanvasElement;

const wait = document.getElementById('wait');

/** Draws the city piece by piece, so that the page stays alive and the road on the loading screen gets longer. */
const draw = async (): Promise<ArtBook> => {
  const road = document.getElementById('road');
  const work = paint();
  for (let shown = performance.now(); ; ) {
    const step = work.next();
    if (step.done) return step.value;
    if (document.hidden || performance.now() - shown < 30) continue;
    if (road) road.style.transform = `scaleX(${step.value})`;
    await new Promise((next) => setTimeout(next, 0));
    shown = performance.now();
  }
};

const sorry = (why: string): void => {
  wait?.remove();
  const box = document.getElementById('sorry')!;
  box.style.display = 'grid';
  box.textContent = why;
};

/** Asked before anything is drawn: nobody should wait for a city that cannot be shown. */
const able = (): boolean => {
  const probe = document.createElement('canvas');
  probe.width = probe.height = 1;
  return probe.getContext('webgl2') !== null;
};

if (!able()) sorry('Sammy needs WebGL 2 to ride. Try an up-to-date browser, or turn on hardware acceleration.');
else try {
  const game = new Game(canvas, await draw());
  game.start();
  requestAnimationFrame(() => requestAnimationFrame(() => wait?.remove()));
  goOffline();
  if (import.meta.env.DEV || location.search.includes('debug')) (window as unknown as { __sammy: Game }).__sammy = game;
} catch (err) {
  console.error(err);
  sorry('Something went wrong on the way to the start. Reload the page to try again.');
}

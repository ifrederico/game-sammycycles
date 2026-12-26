/**
 * The falls off one wheel, picture by picture and without a browser, from the last wobble until he rides again:
 *   node tools/fall.ts <out.png> <back|over> [m/s] [degrees] [seconds between pictures] [outfit as JSON]
 */
import { Bitmap } from '../src/art/Bitmap.ts';
import { TINY, paintText } from '../src/art/Font.ts';
import { GAME, PPM } from '../src/game/GameConfig.ts';
import { BicyclePhysics, createPose } from '../src/physics/BicyclePhysics.ts';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { Curve, Span } from '../src/physics/TerrainPhysics.ts';
import { SammyAnimator } from '../src/player/Animation.ts';
import { Leap } from '../src/player/Leap.ts';
import { SammyArt } from '../src/player/SammyArt.ts';
import { lookFrom } from '../src/systems/Progression.ts';
import { writePng } from './png.ts';

const [out = 'tools/out/fall.png', kind = 'back', speed = '16', degrees = '0', every = '0.09', outfit = '{}'] = process.argv.slice(2);
const v = Number(speed);
const m = Math.tan((Number(degrees) * Math.PI) / 180);
const ground = new Curve();
ground.push(new Span().set(-200, -200 * m, m, 0, 3000, 3000 * m, m, 0));
const world = { ground, platforms: [], loops: [] };
const lean = kind === 'back' ? -1 : 1;

const bike = new BicyclePhysics();
const sammy = new SammyAnimator();
const leap = new Leap();
const art = new SammyArt();
const pose = createPose();
art.look = lookFrom(JSON.parse(outfit) as Record<string, string>);
bike.spawn(world, 0, v);
sammy.reset();

const COLS = 7;
const W = 128;
const H = 104;
const shots: Bitmap[] = [];
let back = 0;
let fell = 0;
const frame = (): void => {
  for (let i = 0; i < 2; i++) {
    if (!fell) bike.speed = v;
    bike.step({ dive: false, lean: fell ? 0 : lean, boost: false }, world, PHYSICS_DT);
  }
  if (bike.mode === 'crash') fell += 1 / 60;
  if (bike.mode === 'crash' && bike.crashTime > GAME.crashSeconds + GAME.slideSeconds * bike.tumble.swift) {
    bike.pose(1, pose);
    bike.spawn(world, bike.cx + 1, GAME.remountSpeed);
    leap.start(pose.cx, pose.cy, bike.cx, bike.cy, false);
    sammy.remount();
  } else if (fell && bike.mode !== 'crash') back += 1 / 60;
  leap.update(1 / 60);
  bike.pose(1, pose);
  leap.apply(pose, (x) => ground.y(x));
  sammy.update(bike, pose, 1 / 60, ground.y(pose.cx));
  art.draw(sammy.pose);
};
let next = 0;
let t = 0;
while (back < 0.5) {
  frame();
  if (!fell && bike.teeter < 0.72) continue;
  t += 1 / 60;
  if (t < next) continue;
  next += Number(every);
  const b = new Bitmap(W, H).rect(0, 0, W, H, 0xe7b996);
  for (let x = 0; x < W; x++) {
    const road = art.cy + (pose.cy - ground.y(pose.cx)) * PPM - (x - art.cx) * m;
    // A stripe every two metres shows how fast he still is.
    const at = pose.cx + (x - art.cx) / PPM;
    for (let y = Math.max(0, Math.round(road)); y < H; y++) b.px(x, y, y < road + 1 ? 0xe9d9bb : ((at % 4) + 4) % 4 < 2 ? 0x4a4660 : 0x5a5672);
    for (let y = 0; y < H; y++) {
      const c = art.bmp.get(x, y);
      if (c >= 0) b.px(x, y, c);
    }
  }
  paintText(b, 2, 2, `${fell ? fell.toFixed(2) : 'UP'}${back ? ' UP AGAIN' : ''}`, 0x2a2f4a, TINY);
  shots.push(b);
}
const sheet = new Bitmap(COLS * (W + 2), Math.ceil(shots.length / COLS) * (H + 2));
shots.forEach((b, i) => {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) sheet.px((i % COLS) * (W + 2) + x, Math.floor(i / COLS) * (H + 2) + y, b.get(x, y));
});
writePng(out, sheet.scaled(2));

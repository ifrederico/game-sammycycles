/**
 * A climb and the crest after it, picture by picture and without a browser:
 *   node tools/climb.ts <out.png> [no|hold] [degrees] [m/s at the bottom] [metres uphill] [seconds between pictures] [hills before this one] [outfit as JSON] [first second] [last second]
 */
import { Bitmap } from '../src/art/Bitmap.ts';
import { TINY, paintText } from '../src/art/Font.ts';
import { PPM } from '../src/game/GameConfig.ts';
import { BicyclePhysics, createPose } from '../src/physics/BicyclePhysics.ts';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { Curve, Span } from '../src/physics/TerrainPhysics.ts';
import { SammyAnimator } from '../src/player/Animation.ts';
import { SammyArt } from '../src/player/SammyArt.ts';
import { lookFrom } from '../src/systems/Progression.ts';
import { RoadBuilder } from '../src/world/RoadBuilder.ts';
import { writePng } from './png.ts';

const [out = 'tools/out/climb.png', thumb = 'no', degrees = '20', speed = '9', metres = '16', every = '0.1', before = '0', outfit = '{}', first = '0', last = '99'] = process.argv.slice(2);
const ground = new Curve();
const m = Math.tan((Number(degrees) * Math.PI) / 180);
const road = new RoadBuilder(ground, () => new Span()).start(-60, 0).run(70);
for (let i = 0; i <= Number(before); i++) road.arc(7, m).run(Number(metres)).arc(8, 0).run(3).arc(9, -0.2).run(6).arc(7, 0).run(4);
road.run(400);
const world = { ground, platforms: [], loops: [] };

const bike = new BicyclePhysics();
const sammy = new SammyAnimator();
const art = new SammyArt();
const pose = createPose();
art.look = lookFrom(JSON.parse(outfit) as Record<string, string>);
bike.spawn(world, 0, Number(speed));
sammy.reset();

const COLS = 8;
const W = 76;
const H = 78;
const X = 16;
const Y = 18;
const shots: Bitmap[] = [];
const hill = (7 + Number(metres) + 8 + 3 + 9 + 6 + 7 + 4) * Number(before);
let t = 0;
let next = Number(first);
while (bike.cx < hill + 10 + 7 + Number(metres) + 32 && t < 20) {
  const dive = thumb === 'hold' && bike.cx > hill + 8 && bike.cx < hill + 10 + 7 + Number(metres) + 5;
  for (let i = 0; i < 2; i++) bike.step({ dive, lean: 0, boost: false }, world, PHYSICS_DT);
  bike.pose(1, pose);
  sammy.update(bike, pose, 1 / 60, ground.y(pose.cx));
  if (bike.cx < hill + 6) continue;
  t += 1 / 60;
  if (t < next || t > Number(last)) continue;
  next += Number(every);
  art.draw(sammy.pose);
  const b = new Bitmap(W, H).rect(0, 0, W, H, 0xe7b996);
  for (let x = 0; x < W; x++) {
    const top = art.cy - Y + (pose.cy - ground.y(pose.cx + (x + X - art.cx) / PPM)) * PPM;
    for (let y = Math.max(0, Math.round(top)); y < H; y++) b.px(x, y, y < top + 1 ? 0xe9d9bb : 0x4a4660);
    for (let y = 0; y < H; y++) {
      const c = art.bmp.get(x + X, y + Y);
      if (c >= 0) b.px(x, y, c);
    }
  }
  paintText(b, 2, 2, `${t.toFixed(2)}  ${(bike.speed * 3.6).toFixed(0)}`, 0x2a2f4a, TINY);
  shots.push(b);
}
const sheet = new Bitmap(COLS * (W + 2), Math.ceil(shots.length / COLS) * (H + 2));
shots.forEach((b, i) => {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) sheet.px((i % COLS) * (W + 2) + x, Math.floor(i / COLS) * (H + 2) + y, b.get(x, y));
});
writePng(out, sheet.scaled(3));

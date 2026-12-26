import type { Atlas } from '../art/Atlas.ts';
import { VEHICLES } from '../art/StreetArt.ts';
import type { Renderer } from '../rendering/Renderer.ts';

/**
 * Body and wheels of a vehicle, standing on (x, y) in layer pixels and leaning with the road. Its lights are off. `roll`
 * 0 or 1 turns the wheels of one that drives. `there`: 0..1, how much of it is to be seen.
 */
export const drawVehicle = (r: Renderer, atlas: Atlas, name: string, x: number, y: number, fog: number, seed: number, slope: number, roll = 0, there = 1): void => {
  if (!atlas.has(name)) return;
  const s = atlas.get(name);
  const b = r.batch;
  b.pen().ink(0x10162c, 0.32 * there);
  b.rect(Math.round(x - s.w / 2 + 3), Math.round(y) - 1, s.w - 6, 2);
  b.pen().alpha(there).fog(fog).seed(seed).outdoors();
  if (Math.abs(slope) > 0.06) b.spin(s, Math.round(x), Math.round(y), slope);
  else b.sprite(s, x, y);
  b.add(0);
  // Whatever runs on rails has its wheels in the drawing.
  const spec = VEHICLES[name];
  const wheel = spec ? `wheel-${spec.wheel}-${roll}` : '';
  if (spec && atlas.has(wheel)) {
    const c = Math.cos(slope);
    const n = Math.sin(slope);
    const rad = spec.wheel === 's' ? 5 : 7;
    const w = atlas.get(wheel);
    for (const hub of spec.wheels) b.sprite(w, x + hub * c - rad * n, y - hub * n - rad * c);
  }
  b.pen();
};

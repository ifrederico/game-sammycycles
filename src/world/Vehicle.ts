import type { Atlas } from '../art/Atlas.ts';
import { VEHICLES } from '../art/StreetArt.ts';
import type { Renderer } from '../rendering/Renderer.ts';

/** How something rigid stands on the road: on two axles, `half` pixels to both sides of its middle. The slope under its middle would lift both of them off a hilltop. */
export const stance = (row: (x: number) => number, x: number, half: number): { y: number; slope: number } => {
  const [a, z] = [row(x - half), row(x + half)];
  return { y: Math.round((a + z) / 2), slope: Math.atan((a - z) / (2 * half)) };
};

/** Whether the road under it is so straight that no hilltop swallows its body and no end hangs in the air: it is `half` pixels long to both sides, and `slack` pixels off are not seen. */
export const rests = (row: (x: number) => number, x: number, axle: number, half: number, slack: number): boolean => {
  const [a, z] = [row(x - axle), row(x + axle)];
  for (let d = -half; d <= half; d += half / 5) if (Math.abs(row(x + d) - (a + z) / 2 - ((z - a) * d) / (2 * axle)) > slack) return false;
  return true;
};

/**
 * Body and wheels of a vehicle, standing on (x, y) in layer pixels and leaning with the road. Its lights are off. `roll`
 * 0 or 1 turns the wheels of one that drives.
 */
export const drawVehicle = (r: Renderer, atlas: Atlas, name: string, x: number, y: number, fog: number, seed: number, slope: number, roll = 0): void => {
  if (!atlas.has(name)) return;
  const s = atlas.get(name);
  const b = r.batch;
  b.pen().ink(0x10162c, 0.32);
  // Its shadow lies on the road, whichever way that leans.
  const long = (s.w / 2 - 3) * Math.cos(slope);
  const [sx, sy, down] = [Math.round(x), Math.round(y), Math.round(long * Math.tan(slope))];
  b.quad(sx - long, sy - 1 + down, sx + long, sy - 1 - down, sx + long, sy + 1 - down, sx - long, sy + 1 + down);
  b.pen().fog(fog).seed(seed).outdoors();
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

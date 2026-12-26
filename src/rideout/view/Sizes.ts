import type { Atlas, Sprite } from '../../art/Atlas.ts';

/** A drawing and its smaller versions: each half as large as the one before it, in both directions or (houses) four times narrower and half as tall. */
export interface Sized {
  readonly name: string;
  /** Size and anchor of the drawing itself. */
  readonly w: number;
  readonly h: number;
  readonly ax: number;
  readonly ay: number;
  readonly levels: readonly Sprite[];
}

/** Looks a drawing up once, with everything that belongs to it. `null` as long as nobody has drawn it. */
export const sized = (atlas: Atlas, name: string): Sized | null => {
  if (!atlas.has(name)) return null;
  const s = atlas.get(name);
  const levels = [s];
  for (let k = 2; atlas.has(`${name}@${k}`); k *= 2) levels.push(atlas.get(`${name}@${k}`));
  return { name, w: s.w, h: s.h, ax: s.ax, ay: s.ay, levels };
};

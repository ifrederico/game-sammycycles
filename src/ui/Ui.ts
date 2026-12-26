import type { Atlas, Sprite } from '../art/Atlas.ts';
import { BIG, BIG_OUT, LARGE, LARGE_OUT, TINY, TINY_OUT, glyphWidth, textWidth, type Face } from '../art/Font.ts';
import { C } from '../art/Palette.ts';
import { BASE_HEIGHT } from '../game/GameConfig.ts';
import type { Crop } from '../game/GameModes.ts';
import type { QuadBatch } from '../rendering/QuadBatch.ts';
import type { Renderer } from '../rendering/Renderer.ts';
import { clamp } from '../utils/Math.ts';
import { TIMING } from './Motion.ts';

export type Align = 0 | 1 | 2;

/** Somewhere a finger or a mouse can land. */
export interface Hot {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export const INK = 0x10162c;
export const PANEL = 0x141c36;
export const EDGE = 0x3a4668;
export const DIM = 0x8d9abf;
/** The one big button of a plate. A little deeper than the red of everything else, or white letters would be hard to read on it. */
export const START = 0xda3340;

/**
 * Drawing helpers for everything that is not the city. The look is old transit signage: dark enamel
 * plates, one white line along the top, coloured bullets, short words.
 */
export class Ui {
  readonly b: QuadBatch;
  readonly atlas: Atlas;
  w = 480;
  h = BASE_HEIGHT;
  time = 0;
  /** Room taken by a notch or a home bar, in interface pixels. */
  readonly inset = { l: 0, t: 0, r: 0, b: 0 };
  /** How much of the bottom right corner belongs to the page around the game, in interface pixels. */
  corner = 0;
  /** Mouse position in interface pixels, or off screen. */
  mx = -1;
  my = -1;
  touch = false;
  /** Whatever is typed arrives here. In a page of somebody else it does not, until there has been a click into the game. */
  keys = true;
  /** Reduced effects: things are simply there. */
  still = false;
  /** Black and white only. Every bright color is white then, and white letters on it are gone. */
  mono = false;
  /** The plate that was just closed, on its way out. */
  private readonly gone = { x: 0, y: 0, w: 0, h: 0, at: -9, paint: null as ((at: { x: number; y: number; w: number; h: number }) => void) | null };
  private readonly hots: Hot[] = [];
  private hotCount = 0;
  private readonly r: Renderer;
  private readonly wraps = new Map<string, string[]>();

  constructor(r: Renderer, atlas: Atlas) {
    this.r = r;
    this.b = r.batch;
    this.atlas = atlas;
  }

  get portrait(): boolean {
    return this.w < this.h;
  }

  /** Signs may show a key: there is a keyboard, and it is ours. */
  get typed(): boolean {
    return !this.touch && this.keys;
  }

  /** The middle of the thumb's big button: beside a corner that is taken, or above it where a phone held upright has no room beside it. */
  get thumb(): { x: number; y: number } {
    const { r, b } = this.inset;
    return { x: this.w - 28 - r - (this.portrait ? 0 : this.corner), y: this.h - 27 - b - (this.portrait ? this.corner : 0) };
  }

  /** Opens the interface layer. */
  begin(time: number): void {
    this.time = time;
    this.w = this.r.uiW;
    this.h = this.r.uiH;
    this.hotCount = 0;
    this.r.open('ui');
  }

  /** A plate pulls out, with everything on it. Nobody waits for that: what comes next is already there. */
  leave(box: { x: number; y: number; w: number; h: number }, paint: (at: { x: number; y: number; w: number; h: number }) => void): void {
    Object.assign(this.gone, box, { at: this.time, paint });
  }

  /** What is pulling out goes the way it came: to the side, or on a tall phone up or down, whichever is nearer. */
  depart(): void {
    const { gone } = this;
    const { x, y, w, h, paint } = gone;
    if (!paint) return;
    const u = (this.time - gone.at) / TIMING.leave;
    if (u < 0 || u >= 1 || this.still) {
      gone.paint = null;
      return;
    }
    const down = y + h / 2 > this.h / 2 ? this.h - y + 8 : -(y + h + 8);
    if (this.portrait) paint({ x, y: Math.round(y + down * u * u), w, h });
    else paint({ x: Math.round(x + (this.w - x + 8) * u * u), y, w, h });
  }

  // ------------------------------------------------------------------ touch and mouse

  hot(id: string, x: number, y: number, w: number, h: number): boolean {
    let o = this.hots[this.hotCount];
    if (!o) this.hots.push((o = { id: '', x: 0, y: 0, w: 0, h: 0 }));
    this.hotCount++;
    o.id = id;
    o.x = x;
    o.y = y;
    o.w = w;
    o.h = h;
    return this.mx >= x && this.mx < x + w && this.my >= y && this.my < y + h;
  }

  /** What is under a point; later things lie on top. */
  hit(x: number, y: number): Hot | null {
    for (let i = this.hotCount - 1; i >= 0; i--) {
      const o = this.hots[i]!;
      if (x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h) return o;
    }
    return null;
  }

  // ------------------------------------------------------------------ lettering

  private put(face: Face, str: string, x: number, y: number, rgb: number, align: Align, scale: number, alpha: number): number {
    const w = textWidth(face, str) * scale;
    const at = align === 0 ? x : align === 1 ? x - Math.floor(w / 2) : x - w;
    this.b.pen().ink(rgb, alpha);
    this.letters(face, str, at, y, scale);
    return w;
  }

  /** Large ones from their own drawings, where there are any. They are exactly as wide as the small ones blown up. */
  private letters(face: Face, str: string, x: number, y: number, scale: number): void {
    const own = scale > 1 && (face === BIG ? LARGE[scale] : face === BIG_OUT ? LARGE_OUT[scale] : undefined);
    if (own && [...str].every((ch) => ch in own.glyphs)) this.b.text(own, str, x, y);
    else this.b.text(face, str, x, y, scale);
  }

  /** Lettering over the city: with a dark rim. */
  say(str: string, x: number, y: number, rgb: number = C.paper, align: Align = 0, scale = 1, alpha = 1): number {
    return this.put(BIG_OUT, str, x, y, rgb, align, scale, alpha);
  }

  small(str: string, x: number, y: number, rgb: number = C.paper, align: Align = 0, scale = 1, alpha = 1): number {
    return this.put(TINY_OUT, str, x, y, rgb, align, scale, alpha);
  }

  /** Lettering on a plate: plain. */
  type(str: string, x: number, y: number, rgb: number = C.paper, align: Align = 0, scale = 1, alpha = 1): number {
    return this.put(BIG, str, x, y, rgb, align, scale, alpha);
  }

  fine(str: string, x: number, y: number, rgb: number = DIM, align: Align = 0, scale = 1, alpha = 1): number {
    return this.put(TINY, str, x, y, rgb, align, scale, alpha);
  }

  /** Letters that bob one after the other. */
  wave(str: string, x: number, y: number, rgb: number, amount: number, scale = 1, speed = 9): void {
    let at = Math.round(x - (textWidth(BIG_OUT, str) * scale) / 2);
    this.b.pen().ink(rgb);
    let i = 0;
    for (const ch of str) {
      this.letters(BIG_OUT, ch, at, y + Math.round(Math.sin(this.time * speed - i * 0.7) * amount), scale);
      at += (glyphWidth(BIG_OUT, ch) + BIG_OUT.gap) * scale;
      i++;
    }
  }

  /** Generous letter spacing, for the tagline. */
  spaced(str: string, x: number, y: number, rgb: number, gap: number): void {
    let w = 0;
    for (const ch of str) w += glyphWidth(BIG_OUT, ch) + 1 + gap;
    let at = Math.round(x - (w - gap - 1) / 2);
    this.b.pen().ink(rgb);
    for (const ch of str) {
      this.b.text(BIG_OUT, ch, at, y);
      at += glyphWidth(BIG_OUT, ch) + 1 + gap;
    }
  }

  /** Lines of at most `width`. They end where a sentence does, or else are about as long as each other: no last word stands alone. */
  wrap(str: string, width: number, face: Face = TINY): string[] {
    const key = `${width}|${face === TINY ? 't' : 'b'}|${str}`;
    let out = this.wraps.get(key);
    if (out) return out;
    const fill = (parts: readonly string[], room: number): string[] => {
      const lines: string[] = [];
      for (const part of parts) {
        const next = lines.length ? `${lines[lines.length - 1]!} ${part}` : part;
        if (lines.length && textWidth(face, next) <= room) lines[lines.length - 1] = next;
        else lines.push(part);
      }
      return lines;
    };
    const words = str.split(' ');
    out = fill(words, width);
    const whole = fill(sentences(str), width);
    let parts = words;
    if (whole.length <= out.length && whole.every((s) => textWidth(face, s) <= width)) [out, parts] = [whole, sentences(str)];
    for (let room = width - 3; ; room -= 3) {
      const next = fill(parts, room);
      if (next.length > out.length || next.some((s) => textWidth(face, s) > room)) break;
      out = next;
    }
    if (this.wraps.size > 200) this.wraps.clear();
    this.wraps.set(key, out);
    return out;
  }

  // ------------------------------------------------------------------ shapes

  rect(x: number, y: number, w: number, h: number, rgb: number, alpha = 1): void {
    this.b.pen().ink(rgb, alpha);
    this.b.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  has(name: string): Sprite | null {
    return this.atlas.has(name) ? this.atlas.get(name) : null;
  }

  /** Sprite by its top left corner. */
  icon(name: string, x: number, y: number, alpha = 1, rgb = 0xffffff): number {
    const s = this.has(name);
    if (!s) return 0;
    this.b.pen().ink(rgb, alpha);
    this.b.sprite(s, Math.round(x) + s.ax, Math.round(y) + s.ay);
    return s.w;
  }

  /**
   * A photograph, or as much of it as fits into `w` by `h` around its anchor, or where `crop` says, with all its parts. In the picture modes
   * without colors it keeps its greys, while everything else here is black or white.
   */
  photo(name: string, x: number, y: number, w = Infinity, h = Infinity, crop?: Crop): void {
    const s = this.has(name);
    if (!s) return;
    w = Math.min(w, s.w);
    h = Math.min(h, s.h);
    const left = clamp(crop?.left(w) ?? s.ax - (w >> 1), 0, s.w - w);
    const top = clamp(crop?.top(h) ?? s.ay - (h >> 1), 0, s.h - h);
    this.b.pen().ink(0xffffff);
    this.b.part(s, x, y, left, top, w, h);
    for (const [part, at] of crop?.parts?.(w, h) ?? []) {
      const p = this.has(part);
      if (!p) continue;
      // A wheel may stand below the edge: whatever is outside is left out.
      const [px, py] = [(w >> 1) + at - p.ax, -top - p.ay];
      const [u, v] = [Math.max(0, -px), Math.max(0, -py)];
      this.b.part(p, x + px + u, y + py + v, u, v, Math.min(p.w, w - px) - u, Math.min(p.h, h - py) - v);
    }
    this.r.photo(Math.round(x), Math.round(y), w, h);
  }

  /** Sprite centred on a point. */
  stamp(name: string, x: number, y: number, alpha = 1, rgb = 0xffffff, scale = 1): void {
    const s = this.has(name);
    if (!s) return;
    this.b.pen().ink(rgb, alpha);
    const w = s.w * scale;
    const h = s.h * scale;
    this.b.stretch(s, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
  }

  /** An enamel plate with a white line under its top edge. */
  plate(x: number, y: number, w: number, h: number, alpha = 0.95): void {
    x = Math.round(x);
    y = Math.round(y);
    w = Math.round(w);
    h = Math.round(h);
    const { b } = this;
    b.pen().ink(INK, 0.45);
    b.rect(x + 2, y + 3, w, h);
    b.ink(INK);
    b.rect(x + 1, y, w - 2, h);
    b.rect(x, y + 1, w, h - 2);
    b.ink(PANEL, alpha);
    b.rect(x + 1, y + 1, w - 2, h - 2);
    b.ink(C.paper);
    b.rect(x + 2, y + 4, w - 4, 1);
    b.ink(EDGE);
    b.rect(x + 2, y + h - 3, w - 4, 1);
  }

  /** Route bullet. */
  bullet(x: number, y: number, rgb: number, ch: string): void {
    const s = this.has('ui-disc-13');
    if (!s) return;
    this.b.pen().ink(rgb);
    this.b.sprite(s, x, y);
    this.b.ink(this.mono ? INK : 0xffffff);
    this.b.text(BIG, ch, Math.round(x + (13 - textWidth(BIG, ch)) / 2), Math.round(y + (13 - BIG.height) / 2));
  }

  /** A quiet shade behind whatever has to be read over bright signs. */
  shade(x: number, y: number, w: number, h: number): void {
    this.rect(x + 1, y, w - 2, h, INK, 0.62);
    this.rect(x, y + 1, 1, h - 2, INK, 0.62);
    this.rect(x + w - 1, y + 1, 1, h - 2, INK, 0.62);
  }

  /** The big word in the middle of the street, centred on `x`, on its shade. `room`: for smaller lines under it; `least`: and as wide as those at least. */
  headline(str: string, x: number, y: number, rgb: number, room = 0, least = 0): void {
    const w = Math.max(least, textWidth(BIG_OUT, str) * 2 + 10);
    const h = BIG_OUT.height * 2 + 6 + room;
    this.shade(x - Math.floor(w / 2), y - 3, w, h);
    this.say(str, x, y, rgb, 1, 2);
  }

  bar(x: number, y: number, w: number, h: number, fill: number, rgb: number, back = INK): void {
    this.rect(x - 1, y - 1, w + 2, h + 2, INK);
    this.rect(x, y, w, h, back === INK ? 0x2b3655 : back);
    const n = Math.round(w * Math.max(0, Math.min(1, fill)));
    if (n > 0) {
      this.rect(x, y, n, h, rgb);
      this.rect(x, y, n, 1, 0xffffff, 0.45);
    }
  }

  dim(alpha: number): void {
    this.rect(-2, -2, this.w + 4, this.h + 4, INK, alpha);
  }

  /** Blinks the way arcade cabinets do: mostly on. */
  blink(rate = 1.6, on = 0.66): boolean {
    return (this.time * rate) % 1 < on;
  }
}

/** A text cut after each sentence. A pattern that looks back would be shorter, but older iPhones cannot read one, and the game would not start there at all. */
export const sentences = (text: string): string[] => text.replaceAll('. ', '.\n').split('\n');

/** 12345 → "12,345". */
export const grouped = (n: number): string => {
  const s = String(Math.max(0, Math.floor(n)));
  let out = '';
  for (let i = 0; i < s.length; i++) out += (i && (s.length - i) % 3 === 0 ? ',' : '') + s[i];
  return out;
};

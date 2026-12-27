import * as THREE from 'three';
import type { Sprite } from '../art/Atlas.ts';
import type { Face } from '../art/Font.ts';
import { glyphWidth } from '../art/Font.ts';
import { span } from '../utils/Math.ts';

const MAX_QUADS = 14000;

/**
 * Every sprite, sign, spark and letter of a frame goes into this one buffer, in painter's order. Set the
 * pen once (`ink`, `fog`, `glow`…), then draw; nothing here allocates.
 */
export class QuadBatch {
  readonly geometry = new THREE.BufferGeometry();
  private readonly pos = new Float32Array(MAX_QUADS * 8);
  private readonly uv = new Float32Array(MAX_QUADS * 8);
  private readonly col = new Uint8Array(MAX_QUADS * 16);
  private readonly fx = new Uint8Array(MAX_QUADS * 16);
  /** Row of the road below each corner. Only the ride-out has a road that shows things upside down. */
  private readonly foot = new Float32Array(MAX_QUADS * 4);
  private readonly feet: THREE.BufferAttribute;
  private stood = false;
  private readonly attrs: THREE.BufferAttribute[];
  /** Quads written this frame. */
  count = 0;
  peak = 0;

  private r = 255;
  private g = 255;
  private b = 255;
  private a = 255;
  private fogV = 0;
  private unlitV = 0;
  private seedV = 0;
  private addV = 0;
  private footV = 0;

  /** A solid white pixel in the atlas, for flat colour. */
  white: Sprite = { u: 0, v: 0, w: 1, h: 1, ax: 0, ay: 0 };
  private glyphs = new Map<Face, Map<string, Sprite>>();

  constructor() {
    const index = new Uint16Array(MAX_QUADS * 6);
    for (let i = 0, v = 0; i < index.length; i += 6, v += 4) {
      index[i] = v;
      index[i + 1] = v + 1;
      index[i + 2] = v + 2;
      index[i + 3] = v;
      index[i + 4] = v + 2;
      index[i + 5] = v + 3;
    }
    const make = (name: string, data: Float32Array | Uint8Array, size: number, norm: boolean): THREE.BufferAttribute => {
      const at = new THREE.BufferAttribute(data, size, norm);
      at.setUsage(THREE.DynamicDrawUsage);
      this.geometry.setAttribute(name, at);
      return at;
    };
    this.attrs = [
      make('aPos', this.pos, 2, false), make('aUv', this.uv, 2, false),
      make('aColor', this.col, 4, true), make('aFx', this.fx, 4, true),
    ];
    this.feet = make('aFoot', this.foot, 1, false);
    this.geometry.setIndex(new THREE.BufferAttribute(index, 1));
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
  }

  registerFace(face: Face, glyphs: Map<string, Sprite>): void {
    this.glyphs.set(face, glyphs);
  }

  begin(): void {
    this.count = 0;
    this.stood = false;
    this.pen();
  }

  /** Marks the written part of each buffer for upload. */
  end(): void {
    this.peak = Math.max(this.peak, this.count);
    for (const at of this.stood ? [...this.attrs, this.feet] : this.attrs) {
      at.clearUpdateRanges();
      at.addUpdateRange(0, this.count * 4 * at.itemSize);
      at.needsUpdate = true;
    }
  }

  // ------------------------------------------------------------------ pen

  /** Resets the pen: white tint, opaque, lit, no fog. */
  pen(): this {
    this.r = this.g = this.b = this.a = 255;
    this.fogV = this.unlitV = this.seedV = this.addV = this.footV = 0;
    return this;
  }

  ink(rgb: number, alpha = 1): this {
    this.r = rgb >> 16;
    this.g = (rgb >> 8) & 255;
    this.b = rgb & 255;
    this.a = alpha <= 0 ? 0 : alpha >= 1 ? 255 : alpha * 255;
    return this;
  }

  alpha(v: number): this {
    this.a = v <= 0 ? 0 : v >= 1 ? 255 : v * 255;
    return this;
  }

  /** 0 = crisp, 1 = lost in the haze. */
  fog(v: number): this {
    this.fogV = v <= 0 ? 0 : v >= 1 ? 255 : v * 255;
    return this;
  }

  /** 1 = ignores the time of day. */
  glow(v: number): this {
    this.unlitV = v <= 0 ? 0 : v >= 1 ? 255 : v * 255;
    return this;
  }

  /** Decides which windows of this sprite are lit. */
  seed(v: number): this {
    this.seedV = (v & 255) % 255;
    return this;
  }

  /** For things in front of the ground haze of their layer: only `fog` counts. */
  above(): this {
    this.seedV = 255;
    return this;
  }

  /** Stands outside: in winter snow settles along its upper edges. Ends with `pen()` or `add(0)`. */
  outdoors(): this {
    this.addV = 3;
    return this;
  }

  /** Somebody alive: after dark a thin line of light runs along the upper edges. In the ride-out there is no line: `glow` says there where his hips are. Ends with `pen()` or `add(0)`. */
  figure(): this {
    this.addV = 6;
    return this;
  }

  /** Has the low sun behind it, but no light on its edges: posts, signs, trees. */
  backlit(): this {
    this.addV = 8;
    return this;
  }

  /** In the ride-out: only the shape of the drawing, filled with the ink. For shadows. */
  shape(): this {
    this.addV = 9;
    return this;
  }

  /** In the ride-out: stands on the road at this row of the picture, so a wet road shows it upside down from there. */
  stands(row: number): this {
    this.footV = Math.max(1, row);
    this.stood = true;
    return this;
  }

  /** 1 = adds light instead of covering. */
  add(v: number): this {
    this.addV = v <= 0 ? 0 : v >= 1 ? 255 : v * 255;
    return this;
  }

  // ------------------------------------------------------------------ shapes

  private vert(i: number, x: number, y: number, u: number, v: number): void {
    const { pos, uv, col, fx } = this;
    pos[i * 2] = x;
    pos[i * 2 + 1] = y;
    uv[i * 2] = u;
    uv[i * 2 + 1] = v;
    const c = i * 4;
    col[c] = this.r;
    col[c + 1] = this.g;
    col[c + 2] = this.b;
    col[c + 3] = this.a;
    fx[c] = this.fogV;
    fx[c + 1] = this.unlitV;
    fx[c + 2] = this.seedV;
    fx[c + 3] = this.addV;
    this.foot[i] = this.footV;
  }

  /** Any four-sided patch of texture. Corners run clockwise from the top left. */
  patch(
    x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number,
    u0: number, v0: number, u1: number, v1: number,
  ): void {
    if (this.count >= MAX_QUADS) return;
    const i = this.count++ * 4;
    this.vert(i, x0, y0, u0, v0);
    this.vert(i + 1, x1, y1, u1, v0);
    this.vert(i + 2, x2, y2, u1, v1);
    this.vert(i + 3, x3, y3, u0, v1);
  }

  /** Flat colour, corners clockwise from the top left. */
  quad(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): void {
    const w = this.white;
    this.patch(x0, y0, x1, y1, x2, y2, x3, y3, w.u + 0.5, w.v + 0.5, w.u + 0.5, w.v + 0.5);
  }

  rect(x: number, y: number, w: number, h: number): void {
    this.quad(x, y, x + w, y, x + w, y + h, x, y + h);
  }

  /** Sprite with its anchor on (x, y), snapped to whole pixels. */
  sprite(s: Sprite, x: number, y: number, flip = false): void {
    x = Math.round(x) - (flip ? s.w - 1 - s.ax : s.ax);
    y = Math.round(y) - s.ay;
    if (flip) this.patch(x, y, x + s.w, y, x + s.w, y + s.h, x, y + s.h, s.u + s.w, s.v, s.u, s.v + s.h);
    else this.patch(x, y, x + s.w, y, x + s.w, y + s.h, x, y + s.h, s.u, s.v, s.u + s.w, s.v + s.h);
  }

  /** Part of a sprite with its top left at (x, y). */
  part(s: Sprite, x: number, y: number, su: number, sv: number, w: number, h: number): void {
    x = Math.round(x);
    y = Math.round(y);
    this.patch(x, y, x + w, y, x + w, y + h, x, y + h, s.u + su, s.v + sv, s.u + su + w, s.v + sv + h);
  }

  /** Whole sprite stretched over a box. */
  stretch(s: Sprite, x: number, y: number, w: number, h: number): void {
    this.patch(x, y, x + w, y, x + w, y + h, x, y + h, s.u, s.v, s.u + s.w, s.v + s.h);
  }

  /** Sprite turned about its anchor. Meant for small tumbling things, and for wheels on a hill. */
  spin(s: Sprite, x: number, y: number, angle: number, scale = 1, flip = false): void {
    const c = Math.cos(angle) * scale;
    const n = Math.sin(angle) * scale;
    const l = flip ? s.ax + 1 - s.w : -s.ax;
    const r = l + s.w;
    const t = -s.ay;
    const b = s.h - s.ay;
    this.patch(
      x + l * c + t * n, y - l * n + t * c, x + r * c + t * n, y - r * n + t * c,
      x + r * c + b * n, y - r * n + b * c, x + l * c + b * n, y - l * n + b * c,
      flip ? s.u + s.w : s.u, s.v, flip ? s.u : s.u + s.w, s.v + s.h,
    );
  }

  /** Straight line of a given thickness. */
  line(x0: number, y0: number, x1: number, y1: number, thick = 1): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const l = span(dx, dy) || 1;
    const nx = (-dy / l) * thick * 0.5;
    const ny = (dx / l) * thick * 0.5;
    this.quad(x0 - nx, y0 - ny, x1 - nx, y1 - ny, x1 + nx, y1 + ny, x0 + nx, y0 + ny);
  }

  /** Text with its top left at (x, y). Returns the x after the last letter. */
  text(face: Face, str: string, x: number, y: number, scale = 1): number {
    const set = this.glyphs.get(face)!;
    x = Math.round(x);
    y = Math.round(y);
    for (const ch of str) {
      const s = set.get(ch);
      if (s) {
        const l = x - s.ax * scale;
        const t = y - s.ay * scale;
        const r = l + s.w * scale;
        const b = t + s.h * scale;
        this.patch(l, t, r, t, r, b, l, b, s.u, s.v, s.u + s.w, s.v + s.h);
      }
      x += (glyphWidth(face, ch) + face.gap) * scale;
    }
    return x;
  }

}

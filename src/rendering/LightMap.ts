import * as THREE from 'three';
import type { Atlas, Sprite } from '../art/Atlas.ts';
import airFrag from '../shaders/air.frag.glsl?raw';
import common from '../shaders/common.glsl?raw';
import glowFrag from '../shaders/glow.frag.glsl?raw';
import lightFrag from '../shaders/light.frag.glsl?raw';
import lightVert from '../shaders/light.vert.glsl?raw';
import shaftsFrag from '../shaders/shafts.frag.glsl?raw';
import screenVert from '../shaders/screen.vert.glsl?raw';
import { span } from '../utils/Math.ts';

const MAX_LIGHTS = 220;
/** Signs are cut into cells of this many pixels, each with a light in the colour of what glows in it. */
const CELL = 40;

/** What a drawing gives off: places in it, from its anchor. */
export interface Shine {
  x: number;
  y: number;
  reach: number;
  r: number;
  g: number;
  b: number;
  /** Shines only while the windows are lit. */
  window: boolean;
}

const target = (): THREE.WebGLRenderTarget =>
  new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });

const material = (frag: string, vert: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, string>, add: boolean): THREE.RawShaderMaterial =>
  new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: vert, fragmentShader: common + frag, uniforms, defines, depthTest: false, depthWrite: false, transparent: true,
    side: THREE.DoubleSide, blending: add ? THREE.CustomBlending : THREE.NoBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
  });

/**
 * The light that lamps, signs, shop windows and headlights throw on the street, and the halo around whatever glows.
 * Whoever draws something bright also puts a light here, in pixels of the street layer. The map has half the
 * resolution of the street; sprites, road and Sammy look up what reaches them.
 */
export class LightMap {
  readonly map = target();
  /** Everything that glows and nothing else, then smaller and softer. */
  readonly glow = target();
  readonly soft = [target(), target(), target()] as const;
  /** Rays of a low sun. */
  readonly shafts = target();
  /** All that hangs in the air, one pixel per pixel of the street. */
  readonly air = target();
  /** 0..1, how much the lamps of this hour count. Set by the world. */
  power = 0;
  neon = 0;
  windows = 0;
  count = 0;
  /** Passes drawn this frame. */
  passesDrawn = 0;
  /** What is lit next is below the street: the road does not stop it. */
  under = false;
  private readonly pos = new Float32Array(MAX_LIGHTS * 8);
  private readonly at = new Float32Array(MAX_LIGHTS * 12);
  private readonly tint = new Float32Array(MAX_LIGHTS * 16);
  private readonly attrs: THREE.BufferAttribute[];
  private readonly geometry = new THREE.BufferGeometry();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly lights = new THREE.Scene();
  private readonly passes = new THREE.Scene();
  private readonly lightMat: THREE.RawShaderMaterial;
  private readonly glowMat: THREE.RawShaderMaterial;
  private readonly overMat: THREE.RawShaderMaterial;
  private readonly shaftsMat: THREE.RawShaderMaterial;
  private readonly airMat: THREE.RawShaderMaterial;
  private readonly screen: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  private readonly shines = new Map<Sprite, readonly Shine[]>();
  private atlas: Atlas | null = null;

  constructor(heights: THREE.Texture) {
    const index = new Uint16Array(MAX_LIGHTS * 6);
    for (let i = 0; i < MAX_LIGHTS; i++) index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    const make = (name: string, data: Float32Array, size: number): THREE.BufferAttribute => {
      const a = new THREE.BufferAttribute(data, size);
      a.setUsage(THREE.DynamicDrawUsage);
      this.geometry.setAttribute(name, a);
      return a;
    };
    this.attrs = [make('aPos', this.pos, 2), make('aAt', this.at, 3), make('aTint', this.tint, 4)];
    this.geometry.setIndex(new THREE.BufferAttribute(index, 1));
    this.lightMat = material(lightFrag, lightVert, { uView: { value: new THREE.Vector2() }, uHeights: { value: heights } }, {}, true);
    const steps = {
      uFrom: { value: null }, uHeights: { value: heights }, uStep: { value: new THREE.Vector2() }, uUsed: { value: new THREE.Vector2() },
      uRows: { value: new THREE.Vector2() }, uUp: { value: 0 },
    };
    this.glowMat = material(glowFrag, screenVert, steps, { PLACED: '' }, false);
    this.overMat = material(glowFrag, screenVert, steps, { PLACED: '' }, true);
    this.shaftsMat = material(shaftsFrag, screenVert, {
      uFrom: { value: this.soft[0].texture }, uUsed: { value: new THREE.Vector2() }, uView: { value: new THREE.Vector2() }, uSun: { value: new THREE.Vector3() },
    }, { PLACED: '' }, false);
    this.airMat = material(airFrag, screenVert, {
      uLamps: { value: this.map.texture }, uGlowTex: { value: this.soft[0].texture }, uShaftTex: { value: this.shafts.texture }, uAir: { value: new THREE.Vector3() }, uHeights: { value: heights }, uRows: { value: 0 }, uFine: { value: 1 },
    }, {}, false);
    const mesh = new THREE.Mesh(this.geometry, this.lightMat);
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.screen = new THREE.Mesh(tri, this.glowMat as THREE.Material);
    mesh.frustumCulled = this.screen.frustumCulled = false;
    this.lights.add(mesh);
    this.passes.add(this.screen);
    this.lights.matrixWorldAutoUpdate = this.passes.matrixWorldAutoUpdate = false;
  }

  setAtlas(atlas: Atlas): void {
    this.atlas = atlas;
    this.shines.clear();
  }

  /** Another sheet for a while. What is known about the drawings of the first one is kept. */
  useAtlas(atlas: Atlas): void {
    this.atlas = atlas;
  }

  resize(w: number, h: number): void {
    const fit = (t: THREE.WebGLRenderTarget, k: number): void => {
      const tw = Math.ceil(w / k);
      const th = Math.ceil(h / k);
      if (t.width !== tw || t.height !== th) t.setSize(tw, th);
    };
    fit(this.map, 2);
    fit(this.glow, 1);
    fit(this.shafts, 4);
    fit(this.air, 1);
    this.soft.forEach((t, i) => fit(t, 2 << i));
  }

  begin(): void {
    this.count = this.passesDrawn = 0;
  }

  // ------------------------------------------------------------------ lights

  /** A light that shines all round. */
  round(x: number, y: number, reach: number, rgb: number, k: number): void {
    this.push(x, y, reach, 0, 0, reach, 0, 0, (rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, k);
  }

  /** A cone from (x, y) to a point `dx`, `dy` further on, `half` wide there and `from` at the lamp. */
  cone(x: number, y: number, dx: number, dy: number, from: number, half: number, rgb: number, k: number, headlight = false): void {
    const l = span(dx, dy) || 1;
    this.push(x, y, dx, dy, (-dy / l) * half, (dx / l) * half, headlight ? 2 : 1, from / half, (rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, k);
  }

  /** Light from everywhere at once, down to the road. */
  flood(rgb: number, k: number): void {
    this.push(-8, -8, 8192, 0, 0, 8192, 3, 0, (rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, k);
  }

  /** The places of a drawing that glow. */
  glints(s: Sprite): readonly Shine[] {
    let list = this.shines.get(s);
    if (!list) this.shines.set(s, (list = this.look(s)));
    return list;
  }

  /** A light that is wider or taller than round, such as the picture of a sign on a wet road. Colours 0..1. */
  oval(x: number, y: number, rx: number, ry: number, r: number, g: number, b: number, k: number): void {
    this.push(x, y, rx, 0, 0, ry, 0, 0, r, g, b, k);
  }

  /** Whatever glows in a drawing that stands at (x, y). */
  sprite(s: Sprite, x: number, y: number): void {
    if (this.power < 0.04) return;
    for (const q of this.glints(s)) {
      this.push(x + q.x, y + q.y, q.reach, 0, 0, q.reach, 0, 0, q.r, q.g, q.b, this.power * (q.window ? this.windows * 0.34 : this.neon * 0.42));
    }
  }

  /** `a` runs along (or from the middle to the right), `b` across. */
  private push(x: number, y: number, ax: number, ay: number, bx: number, by: number, kind: number, from: number, r: number, g: number, b: number, k: number): void {
    if (this.count >= MAX_LIGHTS || k < 0.01) return;
    const i = this.count++;
    const { pos, at, tint } = this;
    for (let c = 0; c < 4; c++) {
      const v = c === 0 || c === 3 ? -1 : 1;
      const w = c < 2 ? -1 : 1;
      const u = kind ? (v + 1) / 2 : v;
      pos[i * 8 + c * 2] = x + ax * u + bx * w;
      pos[i * 8 + c * 2 + 1] = y + ay * u + by * w;
      at[i * 12 + c * 3] = u;
      at[i * 12 + c * 3 + 1] = w;
      at[i * 12 + c * 3 + 2] = from;
      const q = i * 16 + c * 4;
      tint[q] = r * k;
      tint[q + 1] = g * k;
      tint[q + 2] = b * k;
      tint[q + 3] = this.under ? kind + 10 : kind;
    }
  }

  /** Reads the materials of a drawing once: where neon, bulbs and shop windows are, and what colour they have. */
  private look(s: Sprite): Shine[] {
    const out: Shine[] = [];
    if (!this.atlas) return out;
    const { data, w } = this.atlas.bmp;
    for (let cy = 0; cy < s.h; cy += CELL) {
      for (let cx = 0; cx < s.w; cx += CELL) {
        for (const window of [false, true]) {
          let n = 0;
          let sum = 0;
          let [x, y, r, g, b] = [0, 0, 0, 0, 0];
          for (let py = cy; py < Math.min(s.h, cy + CELL); py++) {
            for (let px = cx; px < Math.min(s.w, cx + CELL); px++) {
              const i = ((s.v + py) * w + s.u + px) * 4;
              const a = data[i + 3]!;
              if (window ? a < 64 || a >= 128 : !((a >= 128 && a < 160) || (a >= 192 && a < 220))) continue;
              // Strong colours decide; the dark ground of a sign says little.
              const hi = Math.max(data[i]!, data[i + 1]!, data[i + 2]!);
              const k = (hi / 255) ** 2;
              n++;
              sum += k;
              x += px * k;
              y += py * k;
              r += data[i]! * k;
              g += data[i + 1]! * k;
              b += data[i + 2]! * k;
            }
          }
          if (sum < (window ? 60 : 14)) continue;
          const strength = Math.min(1, 0.35 + sum / 260);
          const top = Math.max(r, g, b);
          // Every sign has a colour of its own on the pavement: tints are pulled away from grey, and white boards count as warm.
          const dull = Math.min(r, g, b) / top;
          const c = (v: number, warm: number): number => ((v / top) ** 2 * (1 - dull) + warm * dull) * strength;
          out.push({
            x: x / sum - s.ax, y: y / sum - s.ay, reach: 26 + Math.sqrt(n) * 1.5, window,
            r: window ? strength : c(r, 1), g: window ? strength * 0.74 : c(g, 0.72), b: window ? strength * 0.42 : c(b, 0.44),
          });
        }
      }
    }
    return out;
  }

  // ------------------------------------------------------------------ passes

  private bind(gl: THREE.WebGLRenderer, t: THREE.WebGLRenderTarget, w: number, h: number): void {
    this.passesDrawn++;
    t.viewport.set(0, 0, w, h);
    t.scissor.set(0, 0, w, h);
    gl.setRenderTarget(t);
  }

  /** Runs everything once on a few pixels, so that the driver builds the shaders before the first night. */
  warm(gl: THREE.WebGLRenderer): void {
    this.begin();
    this.round(1, 1, 1, 0xffffff, 1);
    this.render(gl, 2, 2);
    this.soften(gl, 2, 2, new THREE.Vector3(1, 1, 1));
    this.haze(gl, 2, 2, 1, 1, 1);
    this.begin();
  }

  /** Draws the lights of this frame. `w` and `h` are the used pixels of the street layer. */
  render(gl: THREE.WebGLRenderer, w: number, h: number): void {
    for (const a of this.attrs) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.count * 4 * a.itemSize);
      a.needsUpdate = true;
    }
    this.bind(gl, this.map, Math.ceil(w / 2), Math.ceil(h / 2));
    gl.setClearColor(0x000000, 0);
    gl.clear(true, false, false);
    if (!this.count) return;
    // The map is half a size, rounded up.
    (this.lightMat.uniforms.uView!.value as THREE.Vector2).set(Math.ceil(w / 2) * 2, Math.ceil(h / 2) * 2);
    this.lightMat.uniformsNeedUpdate = true;
    this.geometry.setDrawRange(0, this.count * 6);
    gl.render(this.lights, this.camera);
  }

  /** Beams, halo and rays in one picture, so that the last pass at full size has a single look-up. */
  haze(gl: THREE.WebGLRenderer, w: number, h: number, beams: number, halo: number, rays: number, fine = 1): void {
    this.airMat.uniforms.uFine!.value = fine;
    (this.airMat.uniforms.uAir!.value as THREE.Vector3).set(beams, halo, rays);
    this.airMat.uniforms.uRows!.value = h;
    this.airMat.uniformsNeedUpdate = true;
    this.screen.material = this.airMat;
    this.bind(gl, this.air, w, h);
    gl.render(this.passes, this.camera);
  }

  private shaft(gl: THREE.WebGLRenderer, w: number, h: number, sun: THREE.Vector3): void {
    const u = this.shaftsMat.uniforms;
    const [a] = this.soft;
    (u.uUsed!.value as THREE.Vector2).set(Math.ceil(w / 2) / a.width, Math.ceil(h / 2) / a.height);
    (u.uView!.value as THREE.Vector2).set(w, h);
    (u.uSun!.value as THREE.Vector3).copy(sun);
    this.shaftsMat.uniformsNeedUpdate = true;
    this.screen.material = this.shaftsMat;
    this.bind(gl, this.shafts, Math.ceil(w / 4), Math.ceil(h / 4));
    gl.render(this.passes, this.camera);
  }

  /** Softens what `glow` holds. The result is in `soft[0]`, a coarser one for wet roads in `soft[1]`, and the rays of the sun, if there is one, in `shafts`. */
  soften(gl: THREE.WebGLRenderer, w: number, h: number, sun: THREE.Vector3 | null): void {
    const u = this.glowMat.uniforms;
    const size = (k: number, v: number): number => Math.ceil(v / k);
    const go = (from: THREE.WebGLRenderTarget, fk: number, to: THREE.WebGLRenderTarget, tk: number, up = 0): void => {
      u.uFrom!.value = from.texture;
      (u.uStep!.value as THREE.Vector2).set(1 / from.width, 1 / from.height);
      (u.uUsed!.value as THREE.Vector2).set(size(fk, w) / from.width, size(fk, h) / from.height);
      (u.uRows!.value as THREE.Vector2).set(size(2, h) * 2, fk === 1 ? 1 : 0);
      u.uUp!.value = up;
      const m = up ? this.overMat : this.glowMat;
      m.uniformsNeedUpdate = true;
      this.screen.material = m;
      this.bind(gl, to, size(tk, w), size(tk, h));
      gl.render(this.passes, this.camera);
    };
    const [a, b, c] = this.soft;
    go(this.glow, 1, a, 2);
    if (sun) this.shaft(gl, w, h, sun);
    go(a, 2, b, 4);
    go(b, 4, c, 8);
    go(c, 8, b, 4, 0.9);
    go(b, 4, a, 2, 0.9);
  }
}

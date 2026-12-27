import * as THREE from 'three';
import type { Atlas, Sprite } from '../art/Atlas.ts';
import { BASE_HEIGHT } from '../game/GameConfig.ts';
import { clamp, smoothstep } from '../utils/Math.ts';
import batchFrag from '../shaders/batch.frag.glsl?raw';
import batchVert from '../shaders/batch.vert.glsl?raw';
import borderPart from '../shaders/border.glsl?raw';
import common from '../shaders/common.glsl?raw';
import compositeFrag from '../shaders/composite.frag.glsl?raw';
import overlayFrag from '../shaders/overlay.frag.glsl?raw';
import rushFrag from '../shaders/rush.frag.glsl?raw';
import postFrag from '../shaders/post.frag.glsl?raw';
import screenVert from '../shaders/screen.vert.glsl?raw';
import smearFrag from '../shaders/smear.frag.glsl?raw';
import skyFrag from '../shaders/sky.frag.glsl?raw';
import streetFrag from '../shaders/street.frag.glsl?raw';
import terrainFrag from '../shaders/terrain.frag.glsl?raw';
import waterFrag from '../shaders/water.frag.glsl?raw';
import type { Atmosphere } from './Lighting.ts';
import { widest, type CameraRig } from './Camera.ts';
import { LightMap } from './LightMap.ts';
import { MotionBlur, type Smear } from './MotionBlur.ts';
import { QuadBatch } from './QuadBatch.ts';

/** Drawing order, back to front. Sammy goes between `street` and `front`. */
export const LAYER_NAMES = ['clouds', 'skyline', 'far', 'mid', 'street', 'front', 'near', 'ui'] as const;
export type LayerName = (typeof LAYER_NAMES)[number];

/** How fast each layer scrolls compared with the road. */
export const PARALLAX: Record<LayerName, number> = {
  clouds: 0.06, skyline: 0.12, far: 0.25, mid: 0.55, street: 1, front: 1, near: 1.15, ui: 0,
};

/** Spare pixels around every layer, so fractional scrolling never shows an edge. */
export const MARGIN = 2;

export type VisualMode = 0 | 1 | 2 | 3 | 4;

/** One depth plane: its own low-resolution target and its own whole-pixel grid. */
export class Layer {
  readonly name: LayerName;
  readonly parallax: number;
  target: THREE.WebGLRenderTarget;
  /** World pixel at the left edge and at the top edge (y up). */
  ix = 0;
  iy = 0;
  /** Leftover fraction, applied when the layers are put together. */
  readonly shift = new THREE.Vector2();
  start = 0;
  end = 0;
  readonly mul = new THREE.Vector3(1, 1, 1);
  readonly add = new THREE.Vector3();
  readonly fog = new THREE.Vector3();
  readonly haze = new THREE.Vector3(0, 1, 0);
  /** Stretches of the batch that share one length of smear: first quad, share of the full smear, the road itself, and shadows, which darken every pixel only once. */
  readonly takes = Array.from({ length: 10 }, () => ({ at: 0, share: 1, road: false, once: false }));
  taken = 0;
  /** Something is drawn on it in this picture. */
  full = true;

  constructor(name: LayerName) {
    this.name = name;
    this.parallax = PARALLAX[name];
    this.target = makeTarget(4, 4, name === 'street');
  }

  take(at: number, share: number, road = false, once = false): void {
    const t = this.takes[this.taken]!;
    t.at = at;
    t.share = share;
    t.road = road;
    t.once = once;
    if (this.taken < this.takes.length - 1) this.taken++;
  }

  /** Layer pixel column of a world pixel. */
  X(wx: number): number {
    return wx - this.ix + MARGIN;
  }

  /** Layer pixel row of a world height in pixels, y up. */
  Y(wy: number): number {
    return this.iy - wy + MARGIN;
  }
}

/** `marks`: it knows which of its pixels lie in a shadow already. */
const makeTarget = (w: number, h: number, marks = false): THREE.WebGLRenderTarget =>
  new THREE.WebGLRenderTarget(w, h, {
    depthBuffer: marks, stencilBuffer: marks, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat, type: THREE.UnsignedByteType, generateMipmaps: false,
  });

type Uniforms = Record<string, THREE.IUniform>;

const mat = (frag: string, uniforms: Uniforms, blend: boolean, vert = screenVert, defines: Record<string, string> = {}): THREE.RawShaderMaterial =>
  new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: vert, fragmentShader: common + frag, uniforms, defines: frag.includes('in vec2 vPos') ? { PLACED: '', ...defines } : defines,
    depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide,
    blending: blend ? THREE.CustomBlending : THREE.NoBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
    stencilFunc: THREE.NotEqualStencilFunc, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp,
  });

/** Rows a street in perspective may have, and what is known about each of them (see `street.frag.glsl`). */
const TABLE_ROWS = 1200;
const TABLE_COLS = 3;
const NONE = new THREE.Vector4(0, 0, 0, 0);

/** What only the ride-out needs: its sheet, and shaders that see the street from behind. Made when it is ridden for the first time. */
export interface Outing {
  readonly atlas: Atlas;
  readonly sheet: THREE.DataTexture;
  readonly white: Sprite;
  /** Sprites at any size. */
  readonly batchMat: THREE.RawShaderMaterial;
  readonly streetMat: THREE.RawShaderMaterial;
  readonly tableTexture: THREE.DataTexture;
  /** `TABLE_COLS` times four numbers for each row of the picture. */
  readonly table: Float32Array<ArrayBuffer>;
  /** Four sections: asphalt twice, line, gutter, kerb, pavement twice. */
  readonly road: readonly THREE.Vector3[];
  /** The low sun on the road: column, strength, half its width at the bottom, first row. */
  readonly glare: THREE.Vector4;
  readonly glareColor: THREE.Vector3;
  /** The sun at the end of the street: column, row, radius, 1 = there is one. */
  readonly disc: THREE.Vector4;
  /** Shade of the houses, of trees, and the metre where the river begins. */
  readonly light: THREE.Vector4;
  /** The river at the end of the street: column under the sun, first row at the far shore, first row of the quay, how much of it one sees already. */
  readonly river: THREE.Vector4;
  /** The low sun behind everybody: its column in the picture, how much of it Sammy gets, the row of his hips, 1 = there is one. */
  readonly rim: THREE.Vector4;
  /** Colour of the shade on their backs, and how deep it is. */
  readonly dusk: THREE.Vector4;
  /** Where the street vanishes in the picture (column, row), and how fast its left and its right side go by, for the smear. */
  readonly rush: THREE.Vector4;
  /** The wet road: how much it shows of what stands on it, row of the horizon, row of the road under Sammy. */
  readonly wet: THREE.Vector4;
  /** All of that upside down, half as high as the picture. */
  readonly mirror: THREE.WebGLRenderTarget;
  /** Metres of road that pass while the shutter is open. */
  shutter: number;
  /** Strength of the rays of the sun, and of the halo around whatever glows. */
  rays: number;
  halo: number;
}

/**
 * Draws a frame in four steps: every depth layer onto its own tiny canvas, the river, all of it composited
 * at the size of the window with sub-pixel scrolling, and finally the interface.
 */
export class Renderer {
  readonly gl: THREE.WebGLRenderer;
  readonly batch = new QuadBatch();
  readonly layers: Record<LayerName, Layer>;
  /** Visible art pixels this frame (changes with zoom). */
  viewW = 480;
  viewH = BASE_HEIGHT;
  /** The same with the fraction, so that the picture zooms without steps. */
  seenW = 480;
  seenH = BASE_HEIGHT;
  /** 0 on a wide picture, 1 on a phone held upright. */
  tall = 0;
  /** Visible art pixels at rest. */
  baseW = 480;
  baseH = BASE_HEIGHT;
  /** Interface canvas. */
  uiW = 480;
  uiH = BASE_HEIGHT;
  outW = 960;
  outH = 540;
  /** Lowered by the frame-rate governor on slow machines. */
  quality = 1;
  mode: VisualMode = 0;
  drawCalls = 0;

  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly batchScene = new THREE.Scene();
  private readonly passScene = new THREE.Scene();
  private readonly passMesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  private readonly batchMesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  private readonly batchMat: THREE.RawShaderMaterial;
  private readonly skyMat: THREE.RawShaderMaterial;
  private readonly waterMat: THREE.RawShaderMaterial;
  private readonly terrainMat: THREE.RawShaderMaterial;
  private readonly compositeMat: THREE.RawShaderMaterial;
  private readonly overlayMat: THREE.RawShaderMaterial;
  private readonly postMat: THREE.RawShaderMaterial;
  readonly blur = new MotionBlur();
  private readonly smearMat: THREE.RawShaderMaterial;
  private readonly rushMat: THREE.RawShaderMaterial;
  private readonly smear: Smear = { stepX: 1, stepY: 0, reach: 0 };
  /** Holds what is about to be smeared onto its layer. */
  private exposure = makeTarget(4, 4);
  private sky = makeTarget(4, 4);
  private picture = makeTarget(4, 4);
  /** Lamps, signs and headlights, and what they shine on. */
  readonly lights: LightMap;
  private readonly heights: THREE.DataTexture;
  readonly heightData: Float32Array<ArrayBuffer>;
  readonly sammyTexture: THREE.DataTexture;
  private atlasTexture: THREE.DataTexture | null = null;
  private allocW = 4;
  private allocH = 4;
  private current: Layer | null = null;
  /** The ride-out while it is on, and what is kept of it for the next one. */
  outing: Outing | null = null;
  private kept: Outing | null = null;
  private home: { atlas: Atlas; white: Sprite } | null = null;
  private waterOn = false;
  private waterTop = 0;
  private waterStrait = 0;
  private waterShow = 1;
  private halo = 0;
  private readonly sunAt = new THREE.Vector3();

  /** Set by the game before `render`. */
  readonly sammy = {
    x: 0, y: 0, /** 1 = as large as he is drawn. */ size: 1, on: 1, flash: 0, echo: 0, ex: 0, ey: 0,
    echoColor: new THREE.Vector3(0.41, 0.83, 0.84),
  };
  /** Where photographs lie on the interface this time. */
  private readonly photos = Array.from({ length: 10 }, () => new THREE.Vector4());
  private photoCount = 0;
  readonly look = { fade: 0, flash: 0, saturate: 1, iris: -1, irisX: 0, irisY: 0, /** 1 = it closes over the interface, too. */ whole: 1 };
  readonly deck = { a: new THREE.Vector3(0.71, 0.42, 0.36), b: new THREE.Vector3(0.6, 0.34, 0.31) };

  /** The border between two places in the picture, see `Border.mark`. */
  readonly seam = new Int32Array(12);

  constructor(canvas: HTMLCanvasElement, sammyPixels: Uint8ClampedArray<ArrayBuffer>, sammySize: number) {
    THREE.ColorManagement.enabled = false;
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.gl.autoClear = false;
    this.gl.info.autoReset = false;
    this.layers = Object.fromEntries(LAYER_NAMES.map((n) => [n, new Layer(n)])) as Record<LayerName, Layer>;

    this.heightData = new Float32Array(4096 * 4);
    this.heights = new THREE.DataTexture(this.heightData, 4096, 1, THREE.RGBAFormat, THREE.FloatType);
    this.lights = new LightMap(this.heights);
    this.sammyTexture = new THREE.DataTexture(sammyPixels, sammySize, sammySize, THREE.RGBAFormat, THREE.UnsignedByteType);

    const v2 = (): THREE.IUniform => ({ value: new THREE.Vector2() });
    const v3 = (): THREE.IUniform => ({ value: new THREE.Vector3() });
    const v4 = (): THREE.IUniform => ({ value: new THREE.Vector4() });
    const f = (value = 0): THREE.IUniform => ({ value });
    const tex = (): THREE.IUniform => ({ value: null });

    this.batchMat = mat(batchFrag, {
      uAtlas: tex(), uView: v2(), uMul: v3(), uAdd: v3(), uFog: v3(), uGlass: v3(), uHaze: v3(), uTime: f(), uWindows: f(), uNeon: f(), uSnow: f(),
      uLamps: { value: this.lights.map.texture }, uLit: f(), uOnlyGlow: f(),
    }, true, batchVert);
    this.skyMat = mat(skyFrag, {
      uView: v2(), uSky: { value: Array.from({ length: 5 }, () => new THREE.Vector3()) }, uHorizon: f(), uSun: v4(), uSunColor: v3(),
      uHaloColor: v3(), uMoon: v4(), uStars: f(), uTime: f(), uFlash: f(), uDrift: f(), uOnlyGlow: f(), uSets: f(),
    }, false);
    this.waterMat = mat(waterFrag, {
      uShow: { value: 1 },
      uSkyTex: tex(), uSkylineTex: tex(), uFarTex: tex(), uView: v2(), uSize: v2(), uTop: f(), uStrait: f(), uTime: f(), uScroll: f(), uDeep: v3(),
      uGlint: v3(), uSparkle: f(), uSunX: f(),
    }, true);
    this.terrainMat = mat(borderPart + terrainFrag, {
      uAtlas: tex(), uHeights: { value: this.heights }, uBackTex: tex(), uView: v2(), uOrigin: v2(), uMul: v3(), uAdd: v3(), uFog: v3(),
      uTime: f(), uWet: f(), uSnow: f(), uNight: f(), uBrick: v4(), uConcrete: v4(), uStone: v4(), uSoil: v4(), uRoots: v4(),
      uDeckA: { value: this.deck.a }, uDeckB: { value: this.deck.b }, uWater: v3(), uGlint: v3(),
      uLamps: { value: this.lights.map.texture }, uGlowTex: { value: this.lights.soft[1].texture }, uGlowOn: f(), uSeam: f(), uSeamTop: f(), uSeamBeds: f(),
    }, true);
    this.compositeMat = mat(compositeFrag, {
      uSkyTex: tex(), uCloudTex: tex(), uSkylineTex: tex(), uFarTex: tex(), uMidTex: tex(), uStreetTex: tex(),
      uSammyTex: { value: this.sammyTexture }, uFrontTex: tex(), uNearTex: tex(), uView: v2(), uRt: v2(), uSize: v2(), uScale: f(1), uSnap: f(),
      uShift: { value: Array.from({ length: 7 }, () => new THREE.Vector2()) }, uSammyAt: v2(), uSammySize: f(1), uSammyOn: f(1), uSammyMul: v3(),
      uSammyAdd: v3(), uSammyFlash: f(), uHalo: f(), uEcho: v2(), uEchoOn: f(), uEchoColor: { value: this.sammy.echoColor }, uFade: f(), uFlash: f(),
      uSaturate: f(1), uBoost: f(), uTime: f(), uFull: { value: new Float32Array(7) }, uIris: v2(), uIrisAt: v2(),
      uLamps: { value: this.lights.map.texture }, uAirTex: { value: this.lights.air.texture }, uAirlight: v3(), uShafts: v3(), uRim: { value: NONE }, uDusk: { value: NONE },
    }, false);
    this.overlayMat = mat(overlayFrag, { uUiTex: tex(), uUiView: v2(), uUiSize: v2(), uScale: f(1), uView: v2(), uIris: v2(), uIrisAt: v2() }, true);
    this.postMat = mat(postFrag, {
      uPicture: tex(), uUiTex: tex(), uView: v2(), uSize: v2(), uUiView: v2(), uUiSize: v2(), uIris: v2(), uIrisAt: v2(), uOut: v2(), uMode: { value: 0 },
      uStrength: f(0.8), uTime: f(), uPhoto: { value: this.photos }, uPhotos: { value: 0 },
      uShades: { value: [0x071821, 0x306850, 0x86c06c, 0xe0f8cf].map((c) => new THREE.Vector3((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255)) },
    }, false);
    this.smearMat = mat(smearFrag, {
      uTex: tex(), uHeights: { value: this.heights }, uView: v2(), uStep: v2(), uReach: f(), uGlow: f(), uRoad: f(),
    }, true);
    this.rushMat = mat(rushFrag, { uTex: tex(), uView: v2(), uRush: { value: NONE }, uGlow: f() }, true);
    this.fixIntegerUniforms();

    this.batchMesh = new THREE.Mesh(this.batch.geometry, this.batchMat as THREE.Material);
    this.batchMesh.frustumCulled = false;
    this.batchScene.add(this.batchMesh);
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.passMesh = new THREE.Mesh(tri, this.skyMat as THREE.Material);
    this.passMesh.frustumCulled = false;
    this.passScene.add(this.passMesh);
    for (const s of [this.batchScene, this.passScene]) s.matrixWorldAutoUpdate = false;
  }

  /** ivec2 uniforms want integer arrays. */
  private fixIntegerUniforms(): void {
    this.terrainMat.uniforms.uOrigin!.value = new Int32Array(2);
    for (const [name, at] of [['uSeam', 0], ['uSeamTop', 4], ['uSeamBeds', 8]] as const) this.terrainMat.uniforms[name]!.value = this.seam.subarray(at, at + 4);
  }

  setAtlas(atlas: Atlas): void {
    this.atlasTexture?.dispose();
    const t = new THREE.DataTexture(atlas.bmp.data, atlas.w, atlas.h, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.needsUpdate = true;
    this.atlasTexture = t;
    this.home = { atlas, white: this.batch.white };
    this.lights.setAtlas(atlas);
    this.batchMat.uniforms.uAtlas!.value = t;
    this.terrainMat.uniforms.uAtlas!.value = t;
    const rect = (name: string, uniform: string): void => {
      const v = this.terrainMat.uniforms[uniform]!.value as THREE.Vector4;
      if (atlas.has(name)) {
        const s = atlas.get(name);
        v.set(s.u, s.v, s.w, s.h);
      } else v.set(0, 0, 0, 0);
    };
    rect('under-brick', 'uBrick');
    rect('under-concrete', 'uConcrete');
    rect('under-stone', 'uStone');
    rect('under-soil', 'uSoil');
    rect('under-roots', 'uRoots');
  }

  /**
   * From now on every layer except the interface is drawn from this sheet, and the street is seen from behind. `null` goes back to the
   * city seen from the side. The sheet needs a drawing called `white`.
   */
  useSheet(atlas: Atlas | null): void {
    if (!this.home) return;
    if (atlas && this.kept?.atlas !== atlas) {
      this.kept?.sheet.dispose();
      const sheet = new THREE.DataTexture(atlas.bmp.data, atlas.w, atlas.h, THREE.RGBAFormat, THREE.UnsignedByteType);
      sheet.needsUpdate = true;
      const w = atlas.get('white');
      const table = this.kept?.table ?? new Float32Array(TABLE_ROWS * TABLE_COLS * 4);
      const tableTexture = this.kept?.tableTexture ?? new THREE.DataTexture(table, TABLE_COLS, TABLE_ROWS, THREE.RGBAFormat, THREE.FloatType);
      const road = this.kept?.road ?? Array.from({ length: 28 }, () => new THREE.Vector3());
      const glare = this.kept?.glare ?? new THREE.Vector4();
      const glareColor = this.kept?.glareColor ?? new THREE.Vector3();
      const v4 = (old: THREE.Vector4 | undefined): THREE.Vector4 => old ?? new THREE.Vector4();
      const [disc, light, river, rim, dusk, rush, wet] = [v4(this.kept?.disc), v4(this.kept?.light), v4(this.kept?.river), v4(this.kept?.rim), v4(this.kept?.dusk), v4(this.kept?.rush), v4(this.kept?.wet)];
      const mirror = this.kept?.mirror ?? makeTarget(4, 4);
      const v3 = (): THREE.IUniform => ({ value: new THREE.Vector3() });
      // The same sprites with the same light, only at any size. Uniforms that both share are shared.
      const batchMat = this.kept?.batchMat ?? mat(batchFrag, { ...this.batchMat.uniforms, uAtlas: { value: null }, uRim: { value: rim }, uDusk: { value: dusk }, uBurn: { value: 0 }, uFlip: { value: 0 } }, true, batchVert, { STREET: '' });
      const streetMat = this.kept?.streetMat ?? mat(streetFrag, {
        uTable: { value: tableTexture }, uView: { value: new THREE.Vector2() }, uRoad: { value: road }, uMul: v3(), uAdd: v3(), uFog: v3(), uTime: { value: 0 },
        uGlare: { value: glare }, uGlareColor: { value: glareColor }, uLamps: { value: this.lights.map.texture }, uDisc: { value: disc }, uLight: { value: light }, uRiver: { value: river }, uShutter: { value: 0 },
        uWet: { value: wet }, uMirror: { value: mirror.texture }, uSkyTex: { value: null }, uSammyTex: { value: this.sammyTexture }, uSammyAt: { value: new THREE.Vector2() }, uSammySize: { value: 1 },
      }, true);
      batchMat.uniforms.uAtlas!.value = sheet;
      this.kept = { atlas, sheet, white: { u: w.u + 1, v: w.v + 1, w: 1, h: 1, ax: 0, ay: 0 }, batchMat, streetMat, tableTexture, table, road, glare, glareColor, disc, light, river, rim, dusk, rush, wet, mirror, shutter: 0, rays: 0, halo: 1 };
      // The driver builds both shaders now and not at the first metre.
      this.outing = this.kept;
      this.drawStreet(this.layers.mid.target, 0, 1, 1);
      this.batchMesh.material = batchMat;
      this.gl.compile(this.batchScene, this.camera);
    }
    this.outing = atlas ? this.kept : null;
    const c = this.compositeMat.uniforms;
    c.uRim!.value = this.outing?.rim ?? NONE;
    c.uDusk!.value = this.outing?.dusk ?? NONE;
    this.lights.useAtlas(atlas ?? this.home.atlas);
    this.batch.white = this.home.white;
  }

  /** The street goes on top of what this layer holds so far, and under what follows. */
  streetHere(): void {
    this.current?.take(this.batch.count, 0, true);
    this.current?.take(this.batch.count, 0);
  }

  // ------------------------------------------------------------------ sizing

  resize(cssW: number, cssH: number, dpr: number): void {
    cssW = Math.max(160, cssW);
    cssH = Math.max(120, cssH);
    // A window narrower than any phone would have more rows than `TABLE_ROWS`.
    const aspect = Math.max(cssW / cssH, 0.215);
    if (aspect >= 1.35) {
      this.baseH = BASE_HEIGHT;
      this.baseW = Math.round(BASE_HEIGHT * Math.min(aspect, 2.7));
      if (aspect > 2.7) this.baseH = Math.round(this.baseW / aspect);
    } else {
      this.baseW = Math.round(250 + (364 - 250) * clamp((aspect - 0.45) / 0.9, 0, 1));
      this.baseH = Math.round(this.baseW / aspect);
    }
    const cap = Math.min(1, Math.sqrt(3.8e6 / (cssW * dpr * cssH * dpr)));
    const k = dpr * cap * this.quality;
    this.outW = Math.max(1, Math.round(cssW * k));
    this.outH = Math.max(1, Math.round(cssH * k));
    // Lettering keeps a readable size on phones even though the street is drawn smaller there.
    const css = Math.max(cssH / this.baseH, 1.72);
    this.uiW = Math.round(cssW / css);
    this.uiH = Math.round(cssH / css);
    this.gl.setPixelRatio(1);
    this.gl.setSize(this.outW, this.outH, false);

    this.tall = clamp((1.35 - this.baseW / this.baseH) / 0.8, 0, 1);
    const most = widest(this.tall);
    const w = Math.ceil(this.baseW * most) + MARGIN * 2 + 2;
    const h = Math.ceil(this.baseH * most) + MARGIN * 2 + 2;
    this.allocW = w;
    this.allocH = h;
    const fit = (t: THREE.WebGLRenderTarget, tw: number, th: number): void => {
      if (t.width !== tw || t.height !== th) t.setSize(tw, th);
    };
    for (const n of LAYER_NAMES) fit(this.layers[n].target, n === 'ui' ? this.uiW : w, n === 'ui' ? this.uiH : h);
    fit(this.sky, w, h);
    this.lights.resize(w, h);
    fit(this.picture, w, h);
    fit(this.exposure, w, h);
    this.blur.coarse = this.quality < 0.8;
  }

  /**
   * Runs the passes that only some rides need on a single pixel. The graphics driver builds a shader the
   * first time it is used, and the first sight of the river is no moment for a stutter.
   */
  warm(): void {
    this.pass(this.waterMat, this.layers.mid.target, 1, 1);
    this.pass(this.postMat, null, 1, 1);
    // A picture must not be painted from itself.
    this.smearMat.uniforms.uTex!.value = this.layers.mid.target.texture;
    this.pass(this.smearMat, this.exposure, 1, 1);
    this.rushMat.uniforms.uTex!.value = this.layers.mid.target.texture;
    this.pass(this.rushMat, this.exposure, 1, 1);
    this.lights.warm(this.gl);
  }

  // ------------------------------------------------------------------ building a frame

  begin(cam: CameraRig): void {
    this.seenW = Math.min(this.allocW - MARGIN * 2, this.baseW * cam.zoom);
    this.seenH = Math.min(this.allocH - MARGIN * 2, this.baseH * cam.zoom);
    // Palette pictures stay on the grid.
    if (this.lowRes) {
      this.seenW = Math.round(this.seenW);
      this.seenH = Math.round(this.seenH);
    }
    this.viewW = Math.ceil(this.seenW);
    this.viewH = Math.ceil(this.seenH);
    for (const n of LAYER_NAMES) {
      const l = this.layers[n];
      l.start = l.end = l.taken = 0;
      if (n === 'ui') continue;
      const f = l.parallax;
      const ox = cam.px * f - this.seenW * cam.anchorX;
      const oy = (f === 1 ? cam.py : (cam.py - cam.basePy) * f) + this.seenH * cam.anchorY;
      l.ix = Math.floor(ox);
      l.iy = Math.floor(oy);
      l.shift.set(ox - l.ix + MARGIN, MARGIN - (oy - l.iy));
    }
    this.waterOn = false;
    this.photoCount = 0;
    this.batch.begin();
    this.lights.begin();
    this.current = null;
  }

  private get lowRes(): boolean {
    return this.mode === 1 || this.mode === 3 || this.mode === 4;
  }

  /** Everything drawn after this goes to the named layer. */
  open(name: LayerName): Layer {
    this.close();
    const l = this.layers[name];
    l.start = this.batch.count;
    l.taken = 0;
    l.take(l.start, name === 'front' || name === 'ui' ? 0 : 1);
    this.current = l;
    this.batch.white = (name === 'ui' ? this.home?.white : this.outing?.white ?? this.home?.white) ?? this.batch.white;
    this.batch.pen();
    return l;
  }

  private close(): void {
    if (this.current) this.current.end = this.batch.count;
    this.current = null;
  }

  /** Without colors, this part of the interface keeps its greys. In pixels of the interface. */
  photo(x: number, y: number, w: number, h: number): void {
    if (this.photoCount < this.photos.length) this.photos[this.photoCount++]!.set(x, y, x + w, y + h);
  }

  /** In New York what follows on this layer smears less with speed, or not at all: 0..1. On the hills only the road does, and what is close to the lens. */
  sharpen(share: number): void {
    this.current?.take(this.batch.count, share);
  }

  /** In New York: what follows are shadows. Where two of them lie on each other it gets no darker than under one. */
  shades(on: boolean): void {
    this.current?.take(this.batch.count, 0, false, on);
  }

  /** The road goes on top of what the street layer holds so far, and under what follows. */
  terrainHere(): void {
    this.layers.street.take(this.batch.count, 1, true);
    this.layers.street.take(this.batch.count, 1);
  }

  /** River in front of the skyline, `top` in rows of the mid layer. `strait`: so many rows above it are painted water already, and are not mirrored. */
  water(top: number, show = 1, strait = 0): void {
    this.waterStrait = strait;
    this.waterShow = show;
    this.waterOn = true;
    this.waterTop = top;
  }

  // ------------------------------------------------------------------ drawing

  private pass(m: THREE.RawShaderMaterial, target: THREE.WebGLRenderTarget | null, w: number, h: number): void {
    m.uniformsNeedUpdate = true;
    this.passMesh.material = m;
    this.bind(target, w, h);
    this.gl.render(this.passScene, this.camera);
    this.drawCalls++;
  }

  private bind(target: THREE.WebGLRenderTarget | null, w: number, h: number): void {
    if (target) {
      target.viewport.set(0, 0, w, h);
      target.scissor.set(0, 0, w, h);
      target.scissorTest = false;
      this.gl.setRenderTarget(target);
    } else {
      this.gl.setRenderTarget(null);
      this.gl.setViewport(0, 0, w, h);
    }
  }

  private quads(l: Layer, from: number, to: number, w: number, h: number, into = l.target, high = h, lit = l.parallax === 1 && l.name !== 'ui' ? 1 : 0, once = false): void {
    if (to <= from) return;
    const m = this.outing && l.name !== 'ui' ? this.outing.batchMat : this.batchMat;
    const u = m.uniforms;
    (u.uView!.value as THREE.Vector2).set(w, h);
    (u.uMul!.value as THREE.Vector3).copy(l.mul);
    (u.uAdd!.value as THREE.Vector3).copy(l.add);
    (u.uFog!.value as THREE.Vector3).copy(l.fog);
    (u.uHaze!.value as THREE.Vector3).copy(l.haze);
    u.uLit!.value = lit;
    m.stencilWrite = once;
    m.uniformsNeedUpdate = true;
    this.batchMesh.material = m;
    this.batch.geometry.setDrawRange(from * 6, (to - from) * 6);
    this.bind(into, w, high);
    this.gl.render(this.batchScene, this.camera);
    this.drawCalls++;
  }

  render(air: Atmosphere, time: number): void {
    this.close();
    this.batch.end();
    this.drawCalls = 0;
    const gl = this.gl;
    gl.info.reset();
    const w = this.viewW + MARGIN * 2;
    const h = this.viewH + MARGIN * 2;
    const u = this.batchMat.uniforms;
    u.uTime!.value = time;
    u.uWindows!.value = air.windows;
    u.uNeon!.value = air.neon;
    u.uSnow!.value = air.snow;
    (u.uGlass!.value as THREE.Vector3).copy(air.glass);

    // Sky.
    const s = this.skyMat.uniforms;
    (s.uView!.value as THREE.Vector2).set(w, h);
    for (let i = 0; i < 5; i++) (s.uSky!.value as THREE.Vector3[])[i]!.copy(air.sky[i]!);
    s.uHorizon!.value = air.horizon;
    (s.uSun!.value as THREE.Vector4).set(air.sunX * w, air.sunY * air.horizon, air.sunR, air.halo);
    (s.uSunColor!.value as THREE.Vector3).copy(air.sun);
    (s.uHaloColor!.value as THREE.Vector3).copy(air.haloColor);
    (s.uMoon!.value as THREE.Vector4).set(air.moonX * w, air.moonY * air.horizon, air.moonR, air.moon);
    s.uStars!.value = air.stars;
    s.uTime!.value = time;
    s.uFlash!.value = this.look.flash;
    this.pass(this.skyMat, this.sky, w, h);
    // Lights end where the road is, so its heights have to be there first.
    this.heights.needsUpdate = true;
    this.lights.render(gl, w, h);
    this.halo = this.drawGlow(air, w, h);
    if (this.outing && this.outing.wet.x > 0) this.drawMirror(w, h);

    gl.setClearColor(0x000000, 0);
    for (const n of LAYER_NAMES) {
      const l = this.layers[n];
      const ui = n === 'ui';
      // An empty layer costs as much as a full one, so it is left out. In New York everything is on the street.
      l.full = ui || n === 'street' || l.end > l.start || (n === 'mid' && this.waterOn);
      // Water mirrors what is on the others, and would show what was there before.
      if (!l.full && !this.waterOn) continue;
      const lw = ui ? this.uiW : w;
      const lh = ui ? this.uiH : h;
      this.bind(l.target, lw, lh);
      gl.clear(true, false, l.target.stencilBuffer);
      for (let i = 0; i < l.taken; i++) {
        const { at, share, road, once } = l.takes[i]!;
        const to = i + 1 < l.taken ? l.takes[i + 1]!.at : l.end;
        const wet = i === 0 && n === 'mid' && this.waterOn;
        if (to <= at && !wet && !road) continue;
        const own = l.target;
        // Seen from behind, only the sides of the street rush by, and weaker machines go without.
        const rushed = this.outing !== null && !ui && !road && share > 0 && this.outing.shutter > 0 && !this.blur.coarse;
        const smeared = rushed || (!ui && !this.outing && this.blur.smear(l.parallax, this.smear, road));
        if (smeared) {
          l.target = this.exposure;
          this.bind(l.target, w, h);
          gl.clear(true, false, false);
        }
        if (wet) this.drawWater(air, time, w, h);
        if (road && this.outing) this.drawStreet(l.target, time, w, h);
        else if (road) this.drawTerrain(air, time, w, h);
        else this.quads(l, at, to, lw, lh, l.target, lh, undefined, once);
        if (smeared) {
          l.target = own;
          if (rushed) this.rush(own, air.night, w, h);
          else this.expose(own, road, air.night, w, h);
        }
      }
    }
    this.composite(air, time, w, h);
    this.drawCalls += this.lights.passesDrawn;
  }

  /** Draws once more only what glows, and softens it. Returns how strong the halo is. */
  private drawGlow(air: Atmosphere, w: number, h: number): number {
    let k = this.quality < 1 || this.mode === 1 || this.mode === 4 ? 0 : Math.max(0.42 * smoothstep(0.1, 0.8, air.night), 0.6 * air.blaze);
    if (this.outing) k *= this.outing.halo;
    if (k < 0.03) return 0;
    const { glow } = this.lights;
    const u = this.batchMat.uniforms;
    u.uOnlyGlow!.value = this.skyMat.uniforms.uOnlyGlow!.value = 1;
    this.skyMat.uniforms.uSets!.value = this.outing && this.outing.river.w > 0 ? this.outing.river.y : h;
    this.pass(this.skyMat, glow, w, h);
    for (const n of ['clouds', 'skyline', 'far', 'mid', 'street'] as const) this.quads(this.layers[n], this.layers[n].start, this.layers[n].end, w, h, glow);
    u.uOnlyGlow!.value = this.skyMat.uniforms.uOnlyGlow!.value = 0;
    this.lights.soften(this.gl, w, h, air.blaze > 0.05 ? this.sunAt.set(air.sunX * w, air.sunY * air.horizon, air.sunR) : null);
    return k;
  }

  /** What a wet road shows: everybody and everything on the street once more, upside down from where it stands. The road itself makes smears of it. */
  private drawMirror(w: number, h: number): void {
    const { batchMat, mirror } = this.outing!;
    const u = batchMat.uniforms;
    const high = Math.ceil(this.allocH / 2);
    if (mirror.width !== this.allocW || mirror.height !== high) mirror.setSize(this.allocW, high);
    this.bind(mirror, w, h >> 1);
    this.gl.setClearColor(0x000000, 0);
    this.gl.clear(true, false, false);
    // What the lamps throw on the street lies elsewhere in this picture, and so does the edge of light around everybody.
    const rim = u.uRim!.value as THREE.Vector4;
    u.uRim!.value = NONE;
    u.uFlip!.value = 1;
    for (const n of ['street', 'front'] as const) this.quads(this.layers[n], this.layers[n].start, this.layers[n].end, w, h, mirror, h >> 1, 0);
    u.uFlip!.value = 0;
    u.uRim!.value = rim;
  }

  /** Lays the exposure over its layer, drawn out along the way it moved. */
  private expose(onto: THREE.WebGLRenderTarget, road: boolean, night: number, w: number, h: number): void {
    const u = this.smearMat.uniforms;
    const { smear } = this;
    u.uTex!.value = this.exposure.texture;
    (u.uView!.value as THREE.Vector2).set(w, h);
    (u.uStep!.value as THREE.Vector2).set(smear.stepX, smear.stepY);
    u.uReach!.value = smear.reach;
    u.uGlow!.value = 0.6 + 2.6 * night;
    u.uRoad!.value = road ? 1 : 0;
    this.pass(this.smearMat, onto, w, h);
  }

  /** The same for the sides of a street that one rides down. */
  private rush(onto: THREE.WebGLRenderTarget, night: number, w: number, h: number): void {
    const u = this.rushMat.uniforms;
    u.uTex!.value = this.exposure.texture;
    (u.uView!.value as THREE.Vector2).set(w, h);
    u.uRush!.value = this.outing!.rush;
    u.uGlow!.value = 0.6 + 1.2 * night;
    this.pass(this.rushMat, onto, w, h);
  }

  private drawWater(air: Atmosphere, time: number, w: number, h: number): void {
    const u = this.waterMat.uniforms;
    u.uSkyTex!.value = this.sky.texture;
    u.uSkylineTex!.value = this.layers.skyline.target.texture;
    u.uFarTex!.value = this.layers.far.target.texture;
    (u.uView!.value as THREE.Vector2).set(w, h);
    u.uTop!.value = this.waterTop;
    u.uStrait!.value = this.waterStrait;
    u.uShow!.value = this.waterShow;
    u.uTime!.value = time;
    u.uScroll!.value = this.layers.mid.ix;
    (u.uDeep!.value as THREE.Vector3).copy(air.water);
    (u.uGlint!.value as THREE.Vector3).copy(air.glint);
    u.uSparkle!.value = air.sparkle;
    // The path of light lies under whichever of the two shines brighter.
    u.uSunX!.value = (air.moon > air.halo ? air.moonX : air.sunX) * w;
    this.pass(this.waterMat, this.layers.mid.target, w, h);
  }

  private drawTerrain(air: Atmosphere, time: number, w: number, h: number): void {
    const l = this.layers.street;
    const u = this.terrainMat.uniforms;
    (u.uView!.value as THREE.Vector2).set(w, h);
    const o = u.uOrigin!.value as Int32Array;
    o[0] = l.ix - MARGIN;
    o[1] = l.iy + MARGIN;
    (u.uMul!.value as THREE.Vector3).copy(l.mul);
    (u.uAdd!.value as THREE.Vector3).copy(l.add);
    (u.uFog!.value as THREE.Vector3).copy(l.fog);
    (u.uWater!.value as THREE.Vector3).copy(air.water);
    (u.uGlint!.value as THREE.Vector3).copy(air.glint);
    u.uTime!.value = time;
    u.uWet!.value = air.wet;
    u.uSnow!.value = air.snow;
    u.uNight!.value = air.night;
    u.uBackTex!.value = this.layers.mid.target.texture;
    u.uGlowOn!.value = this.halo > 0 ? air.night : 0;
    this.pass(this.terrainMat, l.target, w, h);
  }

  /** The road of the ride-out, from a table of its rows. */
  private drawStreet(target: THREE.WebGLRenderTarget, time: number, w: number, h: number): void {
    const { streetMat, tableTexture } = this.outing!;
    const l = this.layers.street;
    const u = streetMat.uniforms;
    tableTexture.needsUpdate = true;
    u.uShutter!.value = this.outing!.shutter;
    u.uSkyTex!.value = this.sky.texture;
    (u.uSammyAt!.value as THREE.Vector2).set(this.sammy.x + MARGIN, this.sammy.y + MARGIN);
    u.uSammySize!.value = this.sammy.size;
    (u.uView!.value as THREE.Vector2).set(w, h);
    (u.uMul!.value as THREE.Vector3).copy(l.mul);
    (u.uAdd!.value as THREE.Vector3).copy(l.add);
    (u.uFog!.value as THREE.Vector3).copy(l.fog);
    u.uTime!.value = time;
    this.pass(streetMat, target, w, h);
  }

  /** What the interface has to know about the iris. */
  private iris(u: Uniforms): void {
    const { look } = this;
    (u.uIris!.value as THREE.Vector2).set(Math.max(0, look.iris), look.iris >= 0 ? look.whole : 0);
    (u.uIrisAt!.value as THREE.Vector2).set(look.irisX, look.irisY);
  }

  private composite(air: Atmosphere, time: number, w: number, h: number): void {
    const u = this.compositeMat.uniforms;
    const { sammy, look, layers } = this;
    const { lowRes } = this;
    u.uSkyTex!.value = this.sky.texture;
    u.uCloudTex!.value = layers.clouds.target.texture;
    u.uSkylineTex!.value = layers.skyline.target.texture;
    u.uFarTex!.value = layers.far.target.texture;
    u.uMidTex!.value = layers.mid.target.texture;
    u.uStreetTex!.value = layers.street.target.texture;
    u.uFrontTex!.value = layers.front.target.texture;
    u.uNearTex!.value = layers.near.target.texture;
    (u.uView!.value as THREE.Vector2).set(this.seenW, this.seenH);
    (u.uRt!.value as THREE.Vector2).set(w, h);
    (u.uSize!.value as THREE.Vector2).set(this.allocW, this.allocH);
    u.uScale!.value = this.outW / this.seenW;
    u.uSnap!.value = lowRes ? 1 : 0;
    const shifts = u.uShift!.value as THREE.Vector2[];
    const full = u.uFull!.value as Float32Array;
    for (let i = 0; i < 7; i++) {
      const l = layers[LAYER_NAMES[i]!];
      shifts[i]!.copy(l.shift);
      full[i] = l.full ? 1 : 0;
    }
    (u.uSammyAt!.value as THREE.Vector2).set(sammy.x, sammy.y);
    u.uSammySize!.value = sammy.size;
    u.uSammyOn!.value = sammy.on;
    (u.uSammyMul!.value as THREE.Vector3).copy(air.hero);
    (u.uSammyAdd!.value as THREE.Vector3).copy(air.rim);
    u.uSammyFlash!.value = sammy.flash;
    u.uHalo!.value = this.mode === 1 || this.mode === 4 ? 1 : 0;
    (u.uEcho!.value as THREE.Vector2).set(sammy.ex, sammy.ey);
    u.uEchoOn!.value = sammy.echo;
    u.uFade!.value = look.fade;
    u.uFlash!.value = look.flash;
    u.uSaturate!.value = look.saturate * (this.mode === 2 ? 1.18 : 1);
    u.uTime!.value = time;
    (u.uIris!.value as THREE.Vector2).set(Math.max(0, look.iris), look.iris >= 0 ? 1 : 0);
    (u.uIrisAt!.value as THREE.Vector2).set(look.irisX, look.irisY);
    // Beams show in the air after dark, more so in rain.
    const beams = smoothstep(0.1, 0.8, air.night) * (0.34 + 0.06 * air.wet) * (this.outing ? 0 : 1);
    const rays = this.halo > 0 && air.blaze > 0.05 ? air.blaze * (this.outing ? this.outing.rays : 0.98) : 0;
    const airy = beams + this.halo > 0;
    if (airy) this.lights.haze(this.gl, w, h, beams, this.halo, rays, this.outing ? 9 : 1);
    (u.uAirlight!.value as THREE.Vector3).set(beams, airy ? 1 : 0, this.lights.count > 0 && !this.outing ? 1 : 0);
    (u.uShafts!.value as THREE.Vector3).copy(air.haloColor);
    if (!lowRes) {
      this.pass(this.compositeMat, null, this.outW, this.outH);
      const o = this.overlayMat.uniforms;
      o.uUiTex!.value = layers.ui.target.texture;
      (o.uUiView!.value as THREE.Vector2).set(this.uiW, this.uiH);
      (o.uUiSize!.value as THREE.Vector2).set(layers.ui.target.width, layers.ui.target.height);
      o.uScale!.value = this.outW / this.uiW;
      (o.uView!.value as THREE.Vector2).set(this.seenW, this.seenH);
      this.iris(o);
      this.pass(this.overlayMat, null, this.outW, this.outH);
      return;
    }
    this.pass(this.compositeMat, this.picture, this.viewW, this.viewH);
    const p = this.postMat.uniforms;
    p.uPicture!.value = this.picture.texture;
    p.uUiTex!.value = layers.ui.target.texture;
    (p.uView!.value as THREE.Vector2).set(this.viewW, this.viewH);
    (p.uSize!.value as THREE.Vector2).set(this.allocW, this.allocH);
    (p.uUiView!.value as THREE.Vector2).set(this.uiW, this.uiH);
    (p.uUiSize!.value as THREE.Vector2).set(layers.ui.target.width, layers.ui.target.height);
    (p.uOut!.value as THREE.Vector2).set(this.outW, this.outH);
    p.uMode!.value = this.mode;
    this.iris(p);
    p.uTime!.value = time;
    p.uPhotos!.value = this.photoCount;
    this.pass(this.postMat, null, this.outW, this.outH);
  }
}

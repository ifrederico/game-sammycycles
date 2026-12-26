// Sprites. The alpha channel of the atlas says what a pixel is made of (see docs/ART.md): plain surfaces
// take the light of the hour, windows switch on one by one, neon buzzes, lamps ignore the night.
uniform sampler2D uAtlas;
uniform vec2 uView;
uniform vec3 uMul;
uniform vec3 uAdd;
uniform vec3 uFog;
uniform vec3 uGlass;
uniform vec3 uHaze; // top row, bottom row, strength
uniform float uTime;
uniform float uWindows;
uniform float uNeon;
uniform float uSnow;
uniform sampler2D uLamps; // what the lamps throw on the street
uniform float uLit;       // 1 for layers that stand in it
uniform float uOnlyGlow;  // 1 = draw only what gives off light
in vec2 vUv;
flat in vec4 vColor;
flat in vec4 vFx;
out vec4 outColor;

#ifdef STREET
uniform float uBurn; // share of the windows that burn in the last sun
#endif

vec3 lamplight(float h) {
  if (h < 0.42) return vec3(1.0, 0.85, 0.52);
  if (h < 0.70) return vec3(1.0, 0.92, 0.72);
  if (h < 0.88) return vec3(1.0, 0.70, 0.40);
  if (h < 0.96) return vec3(0.72, 0.90, 0.92);
  return vec3(0.95, 0.62, 0.72);
}

// Windows, neon and lamps give off light of their own. `lit` is what the surface looks like without it, `through` how far haze
// swallows it, `shine` what goes into the halo.
void material(int a, vec3 texel, vec3 base, float seed, inout vec3 lit, inout float through, inout vec3 shine) {
  if (a >= 64 && a < 128) {
    float id = float(a);
    float h = hash1(id * 1.37 + seed * 3.11);
    float who = hash1(id * 2.71 + seed * 1.93);
    // Trams and cable cars: dark by day, lit from dusk, on every graphics chip.
    if (a == 96 && seed < 0.5) { h = 0.25; who = 0.15; }
    // A few people are always getting up for a glass of water.
    if (who > 0.86) h = hash1(h * 91.7 + floor(uTime * 0.09 + who * 40.0));
    vec3 glass = mix(lit, uGlass, 0.3);
    if (h < uWindows) {
      float tv = who < 0.04 ? 0.82 + 0.18 * step(0.5, hash1(floor(uTime * 7.0) + seed)) : 1.0;
      lit = lamplight(who / 0.86) * (0.62 + 0.55 * luma(texel)) * tv;
      through = 0.45;
      shine = lit * 0.16;
    } else {
      lit = glass;
#ifdef STREET
      // Panes that throw the sunset back.
      if (hash1(id * 5.3 + seed * 1.7) < uBurn) {
        lit = vec3(1.0, 0.66, 0.30) * (0.72 + 0.5 * luma(texel));
        through = 0.5;
        shine = lit * 0.5;
      }
#endif
    }
  } else if (a >= 128 && a < 160) {
    float g = float(a - 128);
    float buzz = hash1(floor(uTime * 14.0) + g * 17.0);
    float on = g < 16.0 ? (buzz > 0.985 ? 0.45 : 1.0) : step(0.34, fract(uTime * 1.6 - g * 0.25));
    vec3 day = base * uMul * 0.92 + uAdd;
    vec3 night = base * (0.32 + 0.98 * on) + vec3(0.04) * on;
    lit = mix(day, night, uNeon);
    through = mix(1.0, 0.5, uNeon);
    shine = night * uNeon;
  } else if (a >= 192 && a < 220) {
    lit = base;
    through = 0.6;
    shine = base * uNeon;
  }
}

#ifdef STREET
uniform vec4 uRim;   // low sun behind everybody: its column in the picture, how much of it Sammy gets, the row of his hips, 1 = there is one
uniform vec4 uDusk;  // colour of the shade on their backs, and how deep it is
// The ride-out: sprites at any size. A pixel of the picture covers several of the drawing; each of them is lit for itself, and the
// pixel is their mean. It is there as soon as half of it is. So nothing flickers while it comes closer, and edges stay hard.
void main() {
  float dx = dFdx(vUv.x);
  vec2 wide = max(vec2(abs(dx) + abs(dFdy(vUv.x)), abs(dFdx(vUv.y)) + abs(dFdy(vUv.y))), 1e-3);
  ivec2 n = ivec2(clamp(ceil(wide - 0.02), vec2(1.0), vec2(4.0, 3.0)));
  float seed = vFx.z * 255.0;
  bool shape = vFx.w > 0.034 && vFx.w < 0.045;
  bool who = vFx.w >= 0.02 && vFx.w < 0.03;
  // Nobody glows by himself: with a figure this channel says where his hips are (see Stage.pen).
  float glow = who ? 0.0 : vFx.y;
  // The light of the signs lies on the road. Who rides through it catches a little of it.
  vec3 lamp = uLit > 0.0 && glow < 0.99 ? lamps(uLamps, gl_FragCoord.xy, ivec2(gl_FragCoord.xy)) * uLit * 0.22 : vec3(0.0);
  vec3 lit = vec3(0.0);
  vec3 shine = vec3(0.0);
  float through = 0.0;
  float there = 0.0;
  for (int j = 0; j < n.y; j++) {
    for (int i = 0; i < n.x; i++) {
      vec2 off = (vec2(ivec2(i, j)) + 0.5) / vec2(n) - 0.5;
      vec4 t = texelFetch(uAtlas, ivec2(floor(vUv + off * wide)), 0);
      int a = int(t.a * 255.0 + 0.5);
      if (a == 0) continue;
      vec3 base = t.rgb * vColor.rgb;
      vec3 l = base * uMul + uAdd;
      l += base * lamp * (1.12 - 0.7 * min(1.0, max(l.r, max(l.g, l.b))));
      vec3 s = vec3(0.0);
      float through1 = 1.0;
      material(a, t.rgb, base, seed, l, through1, s);
      lit += mix(l, base, glow);
      shine += s;
      through += through1;
      there += 1.0;
    }
  }
  if (there * 2.0 < float(n.x * n.y)) discard;
  lit /= there;
  shine /= there;
  if (shape) lit = vColor.rgb;
  if (uRim.w > 0.0 && vFx.w >= 0.02 && vFx.w < 0.034) {
    float own = luma(lit);
    lit = backlit(lit, vec4(uDusk.rgb, who ? uDusk.a : uDusk.a * 0.7));
    // The low sun lies on his head, his shoulders and his arms, inside the dark outline. `vFx.z`: how near its column he is.
    float up = vFx.z > 0.0 ? clamp((uView.y * (vFx.y - 1.0) + gl_FragCoord.y) * 0.1, 0.0, 1.0) : 0.0;
    if (who && up > 0.0) {
      // Just past the outline, which is one pixel of the drawing wide at every size.
      vec2 to = vec2(uRim.x > gl_FragCoord.x == dx > 0.0 ? 1.0 : -1.0, -1.0) * (wide * 2.0 + 1.0);
      bool top = texelFetch(uAtlas, ivec2(floor(vUv - vec2(0.0, wide.y + 1.0))), 0).a == 0.0;
      bool side = texelFetch(uAtlas, ivec2(floor(vUv + to)), 0).a == 0.0;
      lit = sunlit(lit, touched(top, side, up, own) * vFx.z);
    }
  }
  float fog = shape ? 0.0 : vFx.x * mix(through / there, 1.0, smoothstep(0.55, 0.98, vFx.x));
  vec3 c = mix(lit, uFog, fog);
  if (uOnlyGlow > 0.5) {
    if (vFx.w > 0.5) discard;
    c = shine * (1.0 - fog);
  }
  outColor = vec4(c * vColor.a, vColor.a * (vFx.w > 0.5 ? 1.0 - vFx.w : 1.0));
}
#else
void main() {
  ivec2 at = ivec2(floor(vUv));
  vec4 t = texelFetch(uAtlas, at, 0);
  int a = int(t.a * 255.0 + 0.5);
  if (a == 0) discard;

  vec3 base = t.rgb * vColor.rgb;
  // Tiny values in the add channel are marks: things that stand outside, and figures (see QuadBatch).
  bool outside = vFx.w > 0.004 && vFx.w < 0.02;
  bool figure = vFx.w >= 0.02 && vFx.w < 0.03;
  if (outside && uSnow > 0.0) {
    // Pixels with open air one, two or three rows above them are where snow lies.
    float lies = texelFetch(uAtlas, at - ivec2(0, 1), 0).a == 0.0 ? 1.0
      : texelFetch(uAtlas, at - ivec2(0, 2), 0).a == 0.0 ? 0.8
      : texelFetch(uAtlas, at - ivec2(0, 3), 0).a == 0.0 ? 0.3 : 0.0;
    if (hash2(vec2(at)) < lies * uSnow * 1.05) {
      base = vec3(0.90, 0.93, 1.0) * (0.84 + 0.16 * lies);
      a = 255;
    }
  }
  ivec2 grid = ivec2(gl_FragCoord.xy);
  vec3 lamp = uLit > 0.0 && vFx.w < 0.5 ? lamps(uLamps, gl_FragCoord.xy, grid) * uLit : vec3(0.0);
  vec3 lit = base * uMul + uAdd;
  // What is bright already takes less of it: a tree in autumn must not burn under a lamp.
  lit += base * lamp * (1.12 - 0.7 * min(1.0, max(lit.r, max(lit.g, lit.b))));
  vec3 shine = vec3(0.0);
  float through = 1.0;

  material(a, t.rgb, base, vFx.z * 255.0, lit, through, shine);

  ivec2 px = ivec2(gl_FragCoord.xy);
  float y = uView.y - gl_FragCoord.y;
  // Seed 255 is reserved for things that stand in front of the haze.
  float haze = vFx.z > 0.998 ? 0.0 : uHaze.z * smoothstep(uHaze.x, uHaze.y, y);
  // Light carries further than walls do, but where the wall is gone, there is no window either.
  float thick = clamp(vFx.x + banded(haze, 10.0, px), 0.0, 1.0);
  float fog = thick * mix(through, 1.0, smoothstep(0.55, 0.98, thick));
  vec3 c = mix(lit, uFog, fog);
  c = mix(c, base * (1.0 + 0.35 * lamp), vFx.y);
  // Whoever is out at night is drawn once more in light, along the top of the head and the shoulders.
  if (figure && vFx.y > 0.01 && texelFetch(uAtlas, at - ivec2(0, 1), 0).a == 0.0) c = mix(c, mix(vec3(1.0, 0.86, 0.68), lamp / max(0.01, max(lamp.r, max(lamp.g, lamp.b))), min(1.0, luma(lamp) * 2.0)), min(vFx.y * 1.25, 0.8));

  float alpha = vColor.a;
  if (uOnlyGlow > 0.5) {
    if (vFx.w > 0.5) discard;
    c = shine * (1.0 - fog);
  }
  outColor = vec4(c * alpha, alpha * (outside || figure ? 1.0 : 1.0 - vFx.w));
}
#endif

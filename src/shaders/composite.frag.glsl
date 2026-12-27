// Puts the layers together. Each was drawn on its own whole-pixel grid; here they slide over each other by
// fractions of a pixel, with one screen pixel of smoothing on the seams. The art stays blocky, the motion
// stays liquid.
uniform sampler2D uSkyTex;
uniform sampler2D uCloudTex;
uniform sampler2D uSkylineTex;
uniform sampler2D uFarTex;
uniform sampler2D uMidTex;
uniform sampler2D uStreetTex;
uniform sampler2D uSammyTex;
uniform sampler2D uFrontTex;
uniform sampler2D uNearTex;
uniform vec2 uView;      // art pixels on screen
uniform vec2 uRt;        // art pixels drawn, a little more than fits
uniform vec2 uSize;      // allocated target size
uniform float uScale;    // output pixels per art pixel
uniform float uSnap;     // 1 = stay on the grid (palette modes)
uniform float uFull[7];   // 0 = nothing on that layer, in the same order
uniform vec2 uShift[7];  // clouds, skyline, far, mid, street, front, near
uniform vec2 uSammyAt;
uniform float uSammySize;  // 1 = as large as he is drawn
uniform float uSammyOn;
uniform vec3 uSammyMul;
uniform vec3 uSammyAdd;
uniform float uSammyFlash;
uniform float uHalo;      // light rim around Sammy when there is no colour to find him by
uniform vec2 uEcho;      // from Sammy to the far end of his wake
uniform float uEchoOn;
uniform vec3 uEchoColor;
uniform float uFade;     // fade to navy
uniform float uFlash;
uniform float uSaturate;
uniform float uBoost;
uniform float uTime;
uniform vec2 uIris;      // circle wipe: radius in art pixels, active
uniform vec2 uIrisAt;
uniform sampler2D uLamps;   // what the lamps throw on the street
uniform sampler2D uAirTex;  // beams, halos and rays
uniform vec3 uAirlight;     // how dark it is; 1 = there is something in the air; 1 = some lamp may shine on Sammy
uniform vec3 uShafts;       // colour of the rays of a low sun
uniform vec4 uRim;          // low sun behind Sammy: its column, how much of it he gets, the row of his hips, 1 = there is one
uniform vec4 uDusk;         // colour of the shade on his back, and how deep it is
in vec2 vPos;
out vec4 outColor;

vec2 seam(vec2 p) {
  vec2 s = floor(p + 0.5);
  return s + clamp((p - s) * uScale, -0.5, 0.5);
}

vec4 layer(sampler2D tex, vec2 p, vec2 shift) {
  vec2 q = uSnap > 0.5 ? floor(p) + floor(shift + 0.5) + 0.5 : seam(p + shift);
  return texture(tex, vec2(q.x, uRt.y - q.y) / uSize);
}

vec4 sammy(vec2 p) {
  vec2 q = p - (uSnap > 0.5 ? floor(uSammyAt + 0.5) : uSammyAt);
  if (uSnap > 0.5) q = floor(q) + 0.5; else q = seam(q);
  vec2 size = vec2(textureSize(uSammyTex, 0));
  q /= uSammySize;
  if (q.x <= 0.0 || q.y <= 0.0 || q.x >= size.x || q.y >= size.y) return vec4(0.0);
  if (uSammySize < 0.99) {
    // Seen from further away: what lies under this one pixel, weighed, so that no line of him breaks.
    vec4 sum = vec4(0.0);
    for (int i = 0; i < 9; i++) {
      vec4 t = texture(uSammyTex, (q + (vec2(i % 3, i / 3) - 1.0) * 0.33 / uSammySize) / size);
      if (t.a > 0.5) sum += vec4(t.rgb, 1.0);
    }
    return sum.a > 4.0 ? vec4(sum.rgb / sum.a, 1.0) : vec4(0.0);
  }
  vec4 t = texture(uSammyTex, q / size);
  return t.a > 0.5 ? vec4(t.rgb, t.a) : vec4(0.0);
}

// What a boost tears off Sammy: his own colours, one lane of pixels at a time, some short and some long.
vec4 wake(vec2 p) {
  float lane = floor(dot(floor(p) + 0.5 - uSammyAt, normalize(vec2(-uEcho.y, uEcho.x) + 1e-4)));
  float len = 0.3 + 0.7 * hash1(lane + 31.0 * floor(uTime * 16.0));
  for (float k = 0.1; k < len; k += 0.1) {
    vec4 s = sammy(p - uEcho * k);
    // His dark outline leaves nothing behind; drawn out, it would only be dirt.
    if (s.a > 0.0 && luma(s.rgb) > 0.3) return vec4(mix(s.rgb, uEchoColor, 0.3 + 0.7 * k), 1.0 - k / len);
  }
  return vec4(0.0);
}

ivec2 streetPixel(vec2 p) {
  vec2 q = floor(p + uShift[4]);
  return ivec2(q.x, uRt.y - 1.0 - q.y);
}

/** What hangs in the air before `c`. Signs stay readable: at night, what is bright already takes little more. */
vec3 airlight(vec2 p, vec3 c) {
  vec4 l = texelFetch(uAirTex, streetPixel(p), 0);
  return l.rgb * mix(1.0, 1.0 - 0.88 * max(c.r, max(c.g, c.b)), min(1.0, uAirlight.x * 3.0)) + uShafts * l.a;
}

/** Sammy in the light of the street, with a bright edge on the side it comes from. */
vec3 lamplit(vec4 s, vec2 p, vec3 lit) {
  if (uAirlight.z <= 0.0) return lit;
  ivec2 px = streetPixel(p);
  vec2 at = vec2(px) + 0.5;
  vec3 l = lamps(uLamps, at, px);
  vec2 texel = 1.0 / (vec2(textureSize(uLamps, 0)) * 2.0);
  float dx = luma(texture(uLamps, (at + vec2(7.0, 0.0)) * texel).rgb) - luma(texture(uLamps, (at - vec2(7.0, 0.0)) * texel).rgb);
  float dy = luma(texture(uLamps, (at + vec2(0.0, 7.0)) * texel).rgb) - luma(texture(uLamps, (at - vec2(0.0, 7.0)) * texel).rgb);
  float side = dx > 0.0 ? 1.0 : -1.0;
  // Only where there is open air for a few pixels: spokes and straps stay as they are.
  float edge = (1.0 - sammy(p - vec2(0.0, 1.0)).a) * (1.0 - sammy(p - vec2(0.0, 4.0)).a) * (1.0 - sammy(p - vec2(0.0, 9.0)).a) * step(dy, 0.02);
  if (abs(dx) > 0.03) edge = max(edge, (1.0 - sammy(p + vec2(side, 0.0)).a) * (1.0 - sammy(p + vec2(side * 4.0, 0.0)).a) * (1.0 - sammy(p + vec2(side * 9.0, 0.0)).a));
  lit += s.rgb * l * 0.62;
  return mix(lit, l / max(0.01, max(l.r, max(l.g, l.b))), edge * min(0.8, luma(l) * 2.0));
}

void main() {
  vec2 p = vPos * uView;
  vec3 c = layer(uSkyTex, p, vec2(2.0)).rgb;
  vec4 t;
  if (uFull[0] > 0.5) {
    t = layer(uCloudTex, p, uShift[0]);
    c = t.rgb + c * (1.0 - t.a);
  }
  if (uFull[1] > 0.5) {
    t = layer(uSkylineTex, p, uShift[1]);
    c = t.rgb + c * (1.0 - t.a);
  }
  if (uFull[2] > 0.5) {
    t = layer(uFarTex, p, uShift[2]);
    c = t.rgb + c * (1.0 - t.a);
  }
  if (uFull[3] > 0.5) {
    t = layer(uMidTex, p, uShift[3]);
    c = t.rgb + c * (1.0 - t.a);
  }
  t = layer(uStreetTex, p, uShift[4]);
  c = t.rgb + c * (1.0 - t.a);

  // When the city loses its colour, Sammy keeps his.
  float own = 0.0;
  if (uSammyOn > 0.0) {
    if (uEchoOn > 0.0) {
      vec4 w = wake(p);
      c = mix(c, w.rgb, min(w.a * 1.3, 1.0) * uEchoOn * 0.9);
    }
    vec4 s = sammy(p);
    if (s.a > 0.0) {
      vec3 lit = s.a < 0.9 && s.a > 0.7 ? s.rgb : s.rgb * uSammyMul + uSammyAdd * luma(s.rgb);
      if (s.a > 0.9) lit = lamplit(s, p, lit);
      if (uRim.w > 0.0) {
        lit = backlit(lit, uDusk);
        float up = clamp((uRim.z - p.y) * 0.1, 0.0, 1.0) * uRim.y;
        if (up > 0.0) lit = sunlit(lit, touched(sammy(p - vec2(0.0, 2.0)).a == 0.0, sammy(p + vec2(uRim.x > p.x ? 3.0 : -3.0, -3.0)).a == 0.0, up, luma(s.rgb)));
      }
      c = mix(c, mix(lit, vec3(1.0, 0.96, 0.86), uSammyFlash), uSammyOn);
      own = uSammyOn;
    } else if (uHalo > 0.0) {
      float near = sammy(p + vec2(1.0, 0.0)).a + sammy(p - vec2(1.0, 0.0)).a + sammy(p + vec2(0.0, 1.0)).a + sammy(p - vec2(0.0, 1.0)).a;
      if (near > 0.0) c = mix(c, vec3(1.0, 0.98, 0.9), uSammyOn);
    }
  }

  if (uFull[5] > 0.5) {
    t = layer(uFrontTex, p, uShift[5]);
    c = t.rgb + c * (1.0 - t.a);
    own *= 1.0 - t.a;
  }
  t = uFull[6] > 0.5 ? layer(uNearTex, p, uShift[6]) : vec4(0.0);
  c = t.rgb + c * (1.0 - t.a);
  own *= 1.0 - t.a;

  if (uAirlight.y > 0.0) c += airlight(p, c) * (1.0 - 0.75 * own) * (1.0 - 0.8 * t.a) * (1.0 - 0.5 * c);

  c = mix(vec3(luma(c)), c, mix(uSaturate, max(uSaturate, 1.0), own));
  c += uFlash * vec3(0.10, 0.12, 0.17);
  vec2 v = vPos - 0.5;
  c *= 1.0 - 0.22 * smoothstep(0.42, 0.78, length(v * vec2(1.0, 0.92)));
  c = mix(c, vec3(0.090, 0.125, 0.220), uFade);
  if (uIris.y > 0.5) {
    float r = distance(floor(p) + 0.5, uIrisAt);
    if (r > uIris.x) c = r < uIris.x + 3.0 ? vec3(0.965, 0.745, 0.220) : vec3(0.090, 0.125, 0.220);
  }
  outColor = vec4(c, 1.0);
}

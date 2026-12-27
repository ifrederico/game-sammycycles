// The bay, the ocean and the lake. The water lies on a plane: every wave has a distance, and with it a size and a pace of its own. Far out the
// waves are fine and slow, and the sun lies among them as a closed band; closer to us they part, and it breaks into single flashes.
uniform sampler2D uSkyTex;
uniform sampler2D uSkylineTex;
uniform sampler2D uFarTex;
uniform vec2 uView;
uniform vec2 uSize;
uniform float uTop;    // waterline row
uniform float uStrait; // so many rows above it are painted water, out where the wind is: no mirror
uniform float uShow;   // below 1 it comes in pixel by pixel
uniform float uTime;
uniform float uScroll;
uniform vec3 uDeep;
uniform vec3 uGlint;
uniform float uSparkle;
uniform float uSunX;
out vec4 outColor;

vec4 over(vec4 under, vec4 top) {
  return top + under * (1.0 - top.a);
}

// Pixels per pixel of the street, `d` rows below the horizon: there the skyline drifts, and where this is 1 the piers stand.
float pace(float d) {
  return 0.12 + d * 0.0075;
}

// How high a wave is along its crest: smooth, and never the same twice.
float crest(float u, float row) {
  float i = floor(u);
  float f = u - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(hash2(vec2(i, row)), hash2(vec2(i + 1.0, row)), f);
}

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  float y = floor(uView.y - gl_FragCoord.y);
  float d = y - floor(uTop);
  if (d < 0.0 || (uShow < 1.0 && bayer4(px) >= uShow)) discard;
  float x = floor(gl_FragCoord.x);
  float mid = x - floor(uView.x * 0.5);
  float at = uScroll / 0.55;
  float near = smoothstep(8.0, 90.0, d);

  // The swell: long, low and slow. It lifts the small waves that ride on it.
  float along = (at + mid / pace(d + 14.0)) * 0.017;
  float swell = sin(along + d * 0.055 - uTime * 0.62) + 0.6 * sin(along * 0.57 - d * 0.031 - uTime * 0.41 + 2.0);
  float v = 22.0 * log(1.0 + 0.024 * d) + 0.42 * swell * near;
  float row = floor(v);
  float f = abs(v - row - 0.5) * 2.0; // 0 on the crest, 1 between two of them
  float far = (exp((row + 0.5) / 22.0) - 1.0) / 0.024;
  float u = at + mid / pace(far) + 977.0 * hash1(row);
  float h = 0.50 * crest(u / 47.0 + uTime * 0.30, row) + 0.32 * crest(u / 17.0 - uTime * 0.60, row + 57.0) + 0.18 * crest(u / 7.0 + uTime * 0.9, row + 91.0);

  // The sky, the skyline and what lies in front of it, upside down and combed by the waves.
  // At night the lights show how it moves. By day only its broken edges do, so they are broken more, and further the closer they are.
  float dark = 1.0 - smoothstep(0.16, 0.30, luma(uDeep));
  float shift = floor((h - 0.5) * (3.0 + d * 0.16) * (1.5 - 0.5 * dark) + 0.5);
  float up = max(floor(uTop - 1.0 - d * 1.18 + (f - 0.5) * (1.0 + d * 0.05) + (h - 0.5) * d * 0.16 * (1.0 - dark)), 1.0);
  float sx = clamp(x + shift, 1.0, uView.x - 2.0);
  // What stands on the far shore begins at its own foot, and not with the strait in front of it.
  ivec2 s = ivec2(sx, uView.y - max(up - uStrait, 1.0));
  vec4 c4 = texelFetch(uSkyTex, s, 0);
  // The disc of the sun is nowhere in moving water: all of it is in the flashes.
  float disc = sx - uSunX;
  if (abs(disc) < 26.0 && luma(c4.rgb) > 0.86) c4 = texelFetch(uSkyTex, ivec2(uSunX + (disc < 0.0 ? -34.0 : 34.0), s.y), 0);
  // The slope of a wave shows a tall piece of the far shore at once: by day a thin thing, the deck of a bridge, is hardly more than a tint in it.
  vec4 shore = texelFetch(uSkylineTex, s, 0);
  if (dark < 1.0) {
    vec4 tall = shore;
    for (int i = 1; i < 4; i++) tall += texelFetch(uSkylineTex, min(s + ivec2(0, i * 3), ivec2(uView) - 1), 0);
    shore = mix(tall * 0.25, shore, dark);
  }
  vec3 c = over(over(vec4(c4.rgb, 1.0), shore), texelFetch(uFarTex, ivec2(sx, uView.y - up), 0)).rgb;
  float k = clamp(0.24 + d * 0.0062, 0.0, 0.86);
  c = mix(c, uDeep, banded(k, 12.0, px));
  // Every light of a city at night draws a long stroke towards us, and the waves cut it into pieces.
  if (dark > 0.0) {
    vec3 lights = vec3(0.0);
    for (int i = 0; i < 9; i++) {
      float high = 2.0 + float(i) * 5.0;
      ivec2 l = ivec2(sx, uView.y - max(floor(uTop) - high, 1.0));
      vec4 far_ = texelFetch(uFarTex, l, 0);
      vec3 seen = far_.rgb + texelFetch(uSkylineTex, l, 0).rgb * (1.0 - far_.a);
      lights += seen * smoothstep(0.40, 0.62, luma(seen)) * smoothstep(high * 0.3, high, d) * exp(-max(0.0, d - high) / 34.0);
    }
    c += min(lights, vec3(0.9)) * dark * (h > 0.30 + 0.004 * d + 0.24 * f ? 0.55 : 0.10);
  }
  // The side of the swell that looks at us is darker than its back.
  c *= 1.0 + 0.075 * near * (floor(clamp(swell * 0.5, -0.8, 0.8) * 4.0 + bayer4(px)) / 4.0);

  // Crests catch the light, most of all under the sun; the hollows between them are deep.
  float off = mid + floor(uView.x * 0.5) - uSunX;
  off /= 15.0 + d * 0.34;
  float path = exp(-off * off) * uSparkle;
  float low = 0.86 - path * (0.30 + 0.42 / (1.0 + d * 0.03));
  float lift = min((h - low) * 2.6, 0.8);
  if (lift > f) c = mix(c, uGlint, 0.16 + 0.76 * path);
  else if (lift + 0.30 > f) c = mix(c, uGlint, 0.05 + 0.30 * path);
  else if (0.30 - h > 0.2 * f) c *= 0.94;
  // The breeze out there ends in cat's paws, never in a line. The boats on it stand on their heads in them.
  if (d < min(uStrait, 14.0 * h - 3.0)) {
    vec4 there = texelFetch(uSkylineTex, ivec2(sx, uView.y - up), 0);
    c = mix(c, there.rgb, there.a);
  }
  else if (d < 1.0) c = mix(c, uGlint, 0.35);
  outColor = vec4(c, 1.0);
}

// The river: sky and skyline upside down, combed into horizontal streaks that lengthen towards us.
uniform sampler2D uSkyTex;
uniform sampler2D uSkylineTex;
uniform sampler2D uFarTex;
uniform vec2 uView;
uniform vec2 uSize;
uniform float uTop;    // waterline row
uniform float uShow;   // below 1 it comes in pixel by pixel
uniform float uTime;
uniform float uScroll;
uniform vec3 uDeep;
uniform vec3 uGlint;
uniform float uSparkle;
uniform float uSunX;
out vec4 outColor;

vec3 over(vec3 under, vec4 top) {
  return top.rgb + under * (1.0 - top.a);
}

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  float y = floor(uView.y - gl_FragCoord.y);
  float d = y - floor(uTop);
  if (d < 0.0 || (uShow < 1.0 && bayer4(px) >= uShow)) discard;
  float x = floor(gl_FragCoord.x);
  // Perspective: rows bunch up near the horizon.
  float depth = 1.0 / (1.0 + d * 0.055);
  float band = log2(1.0 + d * 0.35) * 5.0;
  float row = floor(band);
  float line = fract(band) * (1.0 + d * 0.35) / 2.525; // pixels below the top of this wave
  float wave = sin((x + uScroll * (0.3 + 0.7 * (1.0 - depth))) * 0.09 * depth + row * 2.3 + uTime * 1.3) + sin(x * 0.21 * depth - uTime * 0.9 + row * 5.1);
  float shift = floor(wave * (0.6 + d * 0.035));
  float up = uTop - 1.0 - d * 1.18 + mod(row, 2.0);
  vec2 at = vec2(clamp(x + shift, 1.0, uView.x - 2.0), max(up, 1.0));
  ivec2 s = ivec2(at.x, uView.y - at.y);
  vec3 c = texelFetch(uSkyTex, s, 0).rgb;
  c = over(c, texelFetch(uSkylineTex, s, 0));
  c = over(c, texelFetch(uFarTex, s, 0));
  float k = clamp(0.24 + d * 0.0062, 0.0, 0.86);
  // Whatever shines keeps its own colour instead of drowning in the blue.
  float shine = smoothstep(0.80, 0.93, dot(c, vec3(0.30, 0.59, 0.11)));
  c = mix(c, uGlint, 0.5 * shine);
  c = mix(c, uDeep, banded(k * (1.0 - 0.62 * shine), 12.0, px));
  // Glitter under the sun or the moon.
  float n = hash2(vec2(floor((x + shift * 2.0 + uScroll) / (3.0 + 5.0 * (1.0 - depth))), row + floor(uTime * 3.0) * 7.0));
  float off = (x - uSunX) / (16.0 + d * 0.8);
  float path = exp(-off * off);
  float thick = d > 46.0 ? 2.0 : 1.0;
  if (n > 0.92 - 0.5 * path * uSparkle && line < thick) c = mix(c, uGlint, (0.18 + 0.62 * path * uSparkle));
  if (n < 0.05 + 0.05 * path && line >= thick && line < thick + 1.0) c *= 0.86;
  if (d < 1.0) c = mix(c, uGlint, 0.35);
  outColor = vec4(c, 1.0);
}

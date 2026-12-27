// Sky, stars, sun and moon, drawn once at low resolution.
uniform vec2 uView;
uniform vec3 uSky[5];
uniform float uHorizon; // row of the horizon
uniform vec4 uSun;      // x, y, radius, halo strength
uniform vec3 uSunColor;
uniform vec3 uHaloColor;
uniform vec4 uMoon;     // x, y, radius, visibility
uniform float uStars;
uniform float uTime;
uniform float uFlash;
uniform float uDrift;
uniform float uOnlyGlow; // 1 = sun and moon alone, for the halo
uniform float uSets;     // row below which the sun has set: what one does not see of it does not glow
out vec4 outColor;

vec3 ramp(float t) {
  t = clamp(t, 0.0, 1.0) * 4.0;
  int i = int(min(floor(t), 3.0));
  return mix(uSky[i], uSky[i + 1], t - float(i));
}

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  vec2 p = vec2(gl_FragCoord.x, uView.y - gl_FragCoord.y);
  float t = p.y / uHorizon;
  // Even bands of flat colour with a dithered seam: poster printing by way of a 16-bit console.
  t = banded(clamp(t, 0.0, 1.0), 22.0, px);
  vec3 c = ramp(t);

  if (uStars > 0.0) {
    vec2 cell = floor(p / 13.0);
    float h = hash2(cell + 3.0);
    if (h > 0.62) {
      vec2 at = floor(cell * 13.0 + 1.0 + 11.0 * vec2(hash2(cell + 17.0), hash2(cell + 41.0)));
      float mag = hash2(cell + 77.0);
      float tw = 0.6 + 0.4 * step(0.25, fract(uTime * (0.1 + 0.4 * mag) + mag * 9.0));
      float fade = smoothstep(0.98, 0.25, p.y / uHorizon);
      vec2 d = abs(floor(p) - at);
      float on = d.x + d.y < 0.5 ? 1.0 : (mag > 0.9 && d.x + d.y < 1.5 ? 0.45 : 0.0);
      c = mix(c, vec3(1.0, 0.95, 0.86), on * uStars * tw * fade * (0.35 + 0.65 * mag));
    }
  }

  vec2 q = floor(p) + 0.5;
  if (uSun.z > 0.0) {
    float d = distance(q, uSun.xy);
    float halo = uSun.w * pow(clamp(1.0 - (d - uSun.z) / (uSun.z * 6.5), 0.0, 1.0), 2.0);
    c = mix(c, uHaloColor, banded(halo, 7.0, px));
    if (d < uSun.z) c = uSunColor;
  }
  if (uMoon.w > 0.0) {
    float d = distance(q, uMoon.xy);
    float halo = 0.34 * pow(clamp(1.0 - (d - uMoon.z) / (uMoon.z * 4.0), 0.0, 1.0), 2.0) * uMoon.w;
    c = mix(c, vec3(0.62, 0.72, 0.92), banded(halo, 6.0, px));
    if (d < uMoon.z) {
      vec2 m = (q - uMoon.xy) / uMoon.z;
      float crater = min(min(distance(m, vec2(-0.3, -0.25)) - 0.24, distance(m, vec2(0.32, 0.12)) - 0.3), distance(m, vec2(-0.18, 0.46)) - 0.18);
      vec3 moon = crater < 0.0 ? vec3(0.86, 0.84, 0.82) : vec3(1.0, 0.96, 0.87);
      if (m.x + m.y * 0.4 > 0.72) moon *= 0.9;
      c = mix(c, moon, uMoon.w);
    }
  }
  if (uOnlyGlow > 0.5) {
    c = uSunColor * uSun.w * step(distance(q, uSun.xy), uSun.z) * step(q.y, uSets) + vec3(0.10, 0.12, 0.16) * uMoon.w * step(distance(q, uMoon.xy), uMoon.z);
    outColor = vec4(c, 0.0); // open sky
    return;
  }
  c += vec3(0.35, 0.38, 0.5) * uFlash;
  outColor = vec4(c, 1.0);
}

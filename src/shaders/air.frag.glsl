// What hangs in the air: beams of the lamps, the halo of bright things and the rays of a low sun, once per pixel
// of the street and in steps, so that it belongs to the drawing.
uniform sampler2D uLamps;
uniform sampler2D uGlowTex;
uniform sampler2D uShaftTex;
uniform sampler2D uHeights;
uniform float uRows;      // height of the picture
uniform vec3 uAir;        // strength of beams, halo, rays
uniform float uFine;      // 1 = steps as everywhere, more = finer ones
out vec4 outColor;        // rgb light, a rays (they take the colour of the sun later)

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  vec2 at = gl_FragCoord.xy;
  vec3 l = uAir.x > 0.0 ? lamps(uLamps, at, px) * uAir.x : vec3(0.0);
  float rays = 0.0;
  if (uAir.y > 0.0) {
    vec3 g = texture(uGlowTex, at / (vec2(textureSize(uGlowTex, 0)) * 2.0)).rgb * uAir.y;
    float m = max(g.r, max(g.g, g.b));
    // The faint rest would only be a veil.
    if (m > 0.05) l += g * (banded(min(m - 0.05, 1.0), 16.0 * uFine, px) / m);
  }
  if (uAir.z > 0.0) {
    float s = max(0.0, texture(uShaftTex, at / (vec2(textureSize(uShaftTex, 0)) * 4.0)).r - 0.03) * uAir.z;
    // The cut through the ground stands in front of the sky.
    vec4 h = texelFetch(uHeights, ivec2(px.x, 0), 0);
    if (h.y < 9.5 && (h.y < 0.5 || h.y > 1.5)) s *= 1.0 - smoothstep(4.0, 9.0, uRows - at.y - h.x);
    rays = banded(s, 14.0 * uFine, px);
  }
  outColor = vec4(l, rays);
}

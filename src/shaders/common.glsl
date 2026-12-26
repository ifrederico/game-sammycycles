precision highp float;
precision highp int;
precision highp sampler2D;

// Ordered dither, the only kind of blending a pixel artist would forgive.
float bayer4(ivec2 p) {
  const int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(m[(p.y & 3) * 4 + (p.x & 3)]) + 0.5) / 16.0;
}

float hash1(float n) {
  return fract(sin(n * 12.9898) * 43758.5453);
}

float hash2(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x * 57.31);
}

// Steps a smooth value into `n` flat bands with a dithered edge between them.
float banded(float v, float n, ivec2 p) {
  return floor(v * n + bayer4(p)) / n;
}

// Light from the map of lamps, in a few steps with dithered seams. `px` is a pixel of the street layer.
vec3 lamps(sampler2D map, vec2 at, ivec2 px, float n) {
  vec3 l = texture(map, at / (vec2(textureSize(map, 0)) * 2.0)).rgb;
  float m = max(l.r, max(l.g, l.b));
  // The faint rest is cut off, so that the dark stays clean.
  return m < 0.06 ? vec3(0.0) : l * (min(banded((m - 0.06) * 1.06, n, px), 1.0) / m);
}

vec3 lamps(sampler2D map, vec2 at, ivec2 px) {
  return lamps(map, at, px, 7.0);
}

// Somebody with the low sun behind him: darker and cooler, but still in his own colours.
vec3 backlit(vec3 c, vec4 dusk) {
  return mix(c, c * vec3(0.60, 0.50, 0.66) + dusk.rgb * 0.24, dusk.a);
}

// The low sun on him: his own colour, lighter and warmer. Red turns to orange, blue to rose; nothing ever turns white.
vec3 sunlit(vec3 c, float k) {
  return mix(c, min(c * vec3(1.35, 1.28, 1.0) + vec3(0.24, 0.11, 0.0), vec3(1.0, 0.83, 0.68)), k);
}

// How much of it a place on him takes. `top`, `side`: open air right above the outline, and a little further towards the sun. `up`: 0 at the hips, 1 at
// the shoulders. `own`: how bright he is there without it, as the dark outline takes none.
float touched(bool top, bool side, float up, float own) {
  return ((top ? 0.5 : 0.0) + (side ? 0.4 : 0.0) + 0.26) * up * smoothstep(0.12, 0.26, own);
}

// Whether a point of the picture is still inside an iris round `at`, everything in art pixels.
float inside(vec2 p, float radius, vec2 at) {
  return distance(floor(p) + 0.5, at) > radius ? 0.0 : 1.0;
}

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

// The street in cross-section. One height per screen column comes in as a texture; everything else, from
// lane markings to bridge trusses, is worked out per pixel from the depth below the riding line, so the
// road bends as smoothly as the physics while every pixel stays square.
uniform sampler2D uAtlas;
uniform sampler2D uHeights;
uniform sampler2D uBackTex; // the block behind, for wet reflections
uniform vec2 uView;
uniform ivec2 uOrigin;      // world pixel of the top-left corner (y up)
uniform vec3 uMul;
uniform vec3 uAdd;
uniform vec3 uFog;
uniform float uTime;
uniform float uWet;
uniform float uSnow;
uniform float uNight;
uniform vec3 uWater;
uniform vec3 uGlint;
uniform vec4 uBrick;        // atlas rects of the underground tiles: u, v, w, h (w = 0 when missing)
uniform vec4 uConcrete;
uniform vec4 uStone;
uniform vec4 uSoil;
uniform vec4 uRoots;
uniform vec3 uDeckA;
uniform vec3 uDeckB;
uniform sampler2D uLamps;   // what the lamps throw on the street
uniform sampler2D uGlowTex; // the halo of everything that glows, for wet roads
uniform float uGlowOn;
out vec4 outColor;

const vec3 NAVY = vec3(0.090, 0.125, 0.220);
const vec3 DEEP = vec3(0.055, 0.078, 0.150);
const vec3 ASPHALT = vec3(0.232, 0.273, 0.385);
const vec3 LAVENDER = vec3(0.596, 0.600, 0.710);
const vec3 CREAM = vec3(0.957, 0.898, 0.765);
const vec3 TAXI = vec3(0.965, 0.745, 0.220);
const vec3 PARK = vec3(0.392, 0.525, 0.357);
const vec3 MINT = vec3(0.663, 0.788, 0.565);
const vec3 STEEL = vec3(0.400, 0.470, 0.590);
// The colour of the Golden Gate Bridge.
const vec3 ORANGE = vec3(0.800, 0.330, 0.235);
// Neighborhoods that are not streets, see src/world/Stages.ts.
const int PARK_STAGE = 3;
const int PEAKS = 5;

vec4 tile(vec4 r, int x, int y) {
  int w = int(r.z);
  int h = int(r.w);
  return texelFetch(uAtlas, ivec2(int(r.x) + ((x % w) + w) % w, int(r.y) + clamp(y, 0, h - 1)), 0);
}

float grain(int x, int y, int w, int h, float salt) {
  return hash2(vec2(floor(float(x) / float(w)), floor(float(y) / float(h))) + salt);
}

// What each neighborhood stands on: two kinds of earth and the stones in it.
const vec3 EARTH_A[10] = vec3[10](
  vec3(0.262, 0.196, 0.236), vec3(0.20, 0.21, 0.31), vec3(0.350, 0.284, 0.282), vec3(0.300, 0.206, 0.200), vec3(0.250, 0.180, 0.286),
  vec3(0.336, 0.190, 0.186), vec3(0.290, 0.198, 0.206), vec3(0.184, 0.180, 0.320), vec3(0.20, 0.21, 0.31), vec3(0.164, 0.224, 0.270));
const vec3 EARTH_B[10] = vec3[10](
  vec3(0.212, 0.164, 0.216), vec3(0.16, 0.18, 0.28), vec3(0.300, 0.242, 0.258), vec3(0.246, 0.170, 0.184), vec3(0.204, 0.150, 0.256),
  vec3(0.258, 0.152, 0.172), vec3(0.236, 0.166, 0.190), vec3(0.150, 0.150, 0.284), vec3(0.16, 0.18, 0.28), vec3(0.134, 0.184, 0.240));
const vec3 ROCK[10] = vec3[10](
  vec3(0.42, 0.29, 0.31), vec3(0.32, 0.34, 0.44), vec3(0.52, 0.43, 0.39), vec3(0.44, 0.34, 0.32), vec3(0.40, 0.30, 0.43),
  vec3(0.58, 0.34, 0.28), vec3(0.44, 0.33, 0.31), vec3(0.32, 0.32, 0.50), vec3(0.32, 0.34, 0.44), vec3(0.27, 0.38, 0.42));

// How far the beds of earth have risen or sunk here.
int bend(int wx, bool folded) {
  float b = 7.0 * sin(float(wx) * 0.011) + 4.0 * sin(float(wx) * 0.029 + 1.0);
  // The ribbon chert of the peaks was folded when it was still soft.
  if (folded) b += 16.0 * sin(float(wx) * 0.017 + 2.0) + 7.0 * sin(float(wx) * 0.041);
  return int(floor(b));
}

// Whose earth lies at the end of a bridge, by the kind of shore (src/world/Shore.ts).
const int COAST[4] = int[4](0, 2, 7, 9);

// Layers of a city, from the old paving under the new to the rock that carries it. `k` counts from the foot of the wall.
// What people have put there belongs to `town`, the earth itself to `stage`: at a border these are two.
vec3 underground(int wx, int wy, int k, int town, int stage) {
  vec3 rock = ROCK[town];
  bool wild = town == PARK_STAGE || town == PEAKS;
  if (!wild && k < 10) {
    // The street before this one: setts on a bed of sand.
    int w = 9 + town % 3;
    int o = ((wx % w) + w) % w;
    float n = grain(wx, 0, w, 1, 41.0);
    if (n < 0.86 && k < 7) {
      if (o == 0 || k == 0) return rock * 0.42;
      return rock * (k == 1 ? 1.02 : k > 5 || o == w - 1 ? 0.6 : 0.7 + 0.12 * step(0.5, fract(n * 7.0)));
    }
    return EARTH_B[stage] * 0.9;
  }
  if (!wild && k < 24) {
    // Cables, hung from one bracket to the next.
    int o = ((wx % 56) + 56) % 56;
    float u = float(o) / 56.0;
    int sag = int(floor(12.0 * u * (1.0 - u)));
    if (o < 3 && k > 10 && k < 22) return STEEL * (o == 0 ? 0.62 : 0.44);
    int a = k - 12 - sag;
    if (a == 0 || a == 1) return mix(vec3(0.55, 0.27, 0.27), vec3(0.24, 0.47, 0.47), step(4.5, float(town))) * (a == 0 ? 0.86 : 0.56);
    if (a == 4) return vec3(0.50, 0.42, 0.26) * 0.8;
  }
  rock = ROCK[stage];
  // Beds of earth that rise and fall slowly.
  int lie = wy + bend(wx, stage == PEAKS);
  int bed = int(floor(float(lie) / 27.0));
  int in_ = lie - bed * 27;
  vec3 c = mix(EARTH_A[stage], EARTH_B[stage], step(0.5, fract(float(bed) * 0.5)));
  if (in_ == 26 && grain(wx, bed, 11, 1, 5.0) > 0.25) c = mix(c, rock, 0.34);
  if (in_ == 0) c *= 0.84;
  if (stage == PEAKS) {
    int rib = ((lie % 9) + 9) % 9;
    if (rib == 0) c *= 0.74;
    else if (rib == 8 && grain(wx, lie, 13, 1, 5.0) > 0.3) c = mix(c, rock, 0.4);
    else if (rib > 4) c = mix(c, rock, 0.12);
    return c;
  }
  // Stones, each in a box of its own. The light still comes from the upper left.
  int gx = int(floor(float(wx) / 21.0));
  int gy = int(floor(float(wy) / 15.0));
  vec2 id = vec2(float(gx), float(gy));
  float h = hash2(id + 17.0);
  if (h > 0.56) {
    float g = hash2(id + 71.0);
    vec2 half_ = vec2(3.0 + floor(g * 5.0), 2.0 + floor(fract(g * 9.0) * 3.0));
    vec2 at = vec2(float(wx - gx * 21) - (half_.x + 1.0 + floor(fract(g * 5.0) * (19.0 - 2.0 * half_.x))), float(wy - gy * 15) - 7.0);
    bool brick = stage == 0 || stage == 7 || stage == 9 ? h > 0.72 : stage == 6;
    vec2 q = abs(at) - half_;
    bool on = brick ? q.x <= 0.0 && q.y <= 0.0 : dot(at / (half_ + 0.4), at / (half_ + 0.4)) < 1.0;
    if (on) {
      bool top = brick ? at.y >= half_.y || at.x <= -half_.x : dot((at + vec2(-1.0, 1.0)) / (half_ + 0.4), (at + vec2(-1.0, 1.0)) / (half_ + 0.4)) >= 1.0;
      c = mix(c, rock, top ? 0.72 : 0.36);
    }
  } else if (stage == 0 || stage == 4 || stage == 7) {
    // Serpentine: slanting layers with a green glint.
    int s = wx + wy * 2;
    if (((s % 23) + 23) % 23 == 0 && grain(wx, wy, 9, 5, 8.0) > 0.4) c = mix(c, rock, 0.34);
    if (hash2(vec2(float(wx), float(wy))) > 0.9965) c = mix(c, vec3(0.52, 0.72, 0.62), 0.6);
  } else if (grain(wx, wy, 3, 1, 12.0) > 0.982) c = mix(c, rock, 0.4);
  // Piles near the bay: the shore was pushed out on timber.
  if (stage == 9) {
    int p = ((wx % 71) + 71) % 71;
    if (p < 5 && grain(wx, 0, 71, 1, 77.0) > 0.5 && k > 30) c = p == 4 ? vec3(0.17, 0.13, 0.18) : mix(vec3(0.33, 0.235, 0.225), vec3(0.42, 0.30, 0.255), float(p == 0)) * (grain(wx, wy, 5, 13, 2.0) > 0.8 ? 0.84 : 1.0);
  }
  return c;
}

// Where the city meets a river it stands on blocks of cut stone, laid from the water inwards. They interlock with
// the earth behind them. `from` counts from the water, `sunny` is the side that faces the light.
bool quay(int wx, int wy, int d, int from, int stage, bool sunny, inout vec3 c) {
  int r = int(floor(float(wy) / 11.0));
  int up = wy - r * 11;
  int o = from + (r & 1) * 12;
  if (o >= 48) return false;
  int block = o / 24;
  int in_ = o - block * 24;
  float n = grain(block + r * 5, r, 1, 1, 33.0 + float(stage));
  vec3 stone = mix(vec3(0.53, 0.52, 0.61), ROCK[stage], 0.42) * (0.80 + 0.22 * n);
  if (d < 14) {
    // One long stone on top carries the kerb.
    c = d == 13 ? stone * 0.42 : d < 10 ? vec3(0.66, 0.64, 0.71) : vec3(0.55, 0.53, 0.62);
    if (((from % 31) + 31) % 31 == 30) c *= 0.78;
  } else {
    c = stone;
    if (up == 0 || in_ == 23) c *= 0.52;
    else if (up == 10) c *= 1.2;
    else if (grain(wx, wy, 3, 1, 5.0) > 0.92) c *= 0.88;
  }
  // The corner by the water.
  if (from < 2) c *= sunny ? 1.24 : 0.66;
  else if (from < 4 && !sunny) c *= 0.84;
  return true;
}

// Lamps, signs and headlights stretched into long streaks on wet asphalt, broken up by the roughness of the road.
vec3 streaks(int wx, int d, int y) {
  float k = float(d + 9);
  float ripple = floor(2.2 * sin(float(wx) * 0.21 + k * 1.9 + uTime * 1.6) + 0.5);
  vec2 used = vec2(textureSize(uGlowTex, 0)) * 4.0;
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    float up = float(y - d) - 14.0 - k * 3.0 - float(i) * 17.0;
    sum += texture(uGlowTex, vec2(gl_FragCoord.x + ripple, uView.y - max(up, 1.0)) / used).rgb * (1.0 - float(i) * 0.17);
  }
  float rough = 0.5 + 0.8 * grain(wx, d, 6, 1, 13.0);
  // Dark stays dark, and nothing gets as bright as the riding line. Colours come out stronger than in the sign.
  sum = max(vec3(0.0), mix(vec3(luma(sum)), sum, 1.6)) * min(1.0, 0.12 + 1.5 * luma(sum)) * rough * 0.62;
  float m = max(sum.r, max(sum.g, sum.b));
  return m > 0.0 ? sum * (0.62 * (1.0 - exp(-m * 2.2)) / m) : sum;
}

// A hole where the road has fallen in. Its walls are what is left of the street: under the overhanging asphalt the sand has run out, further down the
// earth leans in, in lumps, until it meets the rubble on the floor. How far a wall stands into the hole at `q` pixels below the road, less than 0 where it
// has given way. Up to the kerb it is 0: there the hole is as wide as the ride says.
float wall(float q, int wy, float side) {
  if (q < 9.0) return 0.0;
  float jag = floor(3.0 * hash2(vec2(floor(float(wy) / 6.0), side + 3.0))) + floor(2.4 * hash2(vec2(floor(float(wy) / 2.0), side + 8.0)));
  return floor(jag - 1.0 - 6.0 * smoothstep(8.0, 17.0, q) + 5.0 * smoothstep(24.0, 40.0, q) + 11.0 * smoothstep(48.0, 104.0, q));
}

// What one sees in it. `near`: pixels to the closer wall. `sunny`: 1 on the side that has the light, which comes in from the upper left.
vec3 pit(int wx, int wy, float q, float near, bool right, bool sunny, int stage, int bed, ivec2 px) {
  vec3 earth = underground(wx, wy, 40, stage, bed);
  // The broken ends of the walls, turned to us a little: one in the light, one in the dark.
  if (near < (right ? 5.0 : 3.0) + floor(3.0 * hash2(vec2(floor(float(wy) / 4.0), right ? 51.0 : 50.0)))) {
    vec3 face = q < 13.0 ? ASPHALT * 0.9 : q < 24.0 ? vec3(0.50, 0.40, 0.33) : earth * 1.12;
    return right ? face * (near < 2.0 ? 1.62 : 1.26) : mix(face * 0.42, DEEP, 0.3);
  }
  // The far wall: paving, the bed of sand under it, and earth down to the floor. The day falls in as far as its slant allows, and on the shaded side it is
  // dim, but never a black spot: from afar one has to see at once that something is missing here, and how deep it is.
  vec3 c = q < -2.0 ? LAVENDER * 0.74 : q < 2.0 ? LAVENDER * 0.46 : q < 9.0 ? vec3(0.44, 0.345, 0.31) * (grain(wx, wy, 3, 2, 6.0) > 0.7 ? 0.84 : 1.0) : earth * 1.9;
  if (!sunny && q > -2.0) c *= 0.56;
  return mix(c, DEEP, banded(clamp(0.06 + q / 170.0, 0.0, 0.62), 9.0, px));
}

// Stones and pieces of the road that have come down with it, each with its upper left side in the light. `deep` says how far a pixel lies under the top of
// the heap, and is moved to the middle of its stone, so that the heap ends in whole stones. False where there is none.
bool rubble(int wx, int wy, bool sunny, vec3 rock, inout float deep, out vec3 c) {
  vec2 p = vec2(float(wx) / 10.0, float(wy) / 6.5);
  vec2 cell = floor(p);
  float first = 9.0;
  float second = 9.0;
  vec2 to = vec2(0.0);
  float n = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 id = cell + vec2(float(i), float(j));
      vec2 d = p - id - 0.18 - 0.64 * vec2(hash2(id + 23.0), hash2(id + 67.0));
      // Corners instead of curves.
      float r = max(abs(d.x) + abs(d.y) * 0.45, abs(d.y) + abs(d.x) * 0.35);
      if (r < first) { second = first; first = r; to = d; n = hash2(id + 11.0); }
      else if (r < second) second = r;
    }
  }
  deep += to.y * 6.5;
  c = n > 0.5 ? ASPHALT * (0.9 + 0.4 * n) : mix(rock, vec3(0.45, 0.37, 0.33), n);
  float face = to.y * 1.3 - to.x * 0.8;
  c *= second - first < 0.13 ? 0.42 : face > 0.26 ? 1.42 : face < -0.2 ? 0.66 : 1.0;
  c *= sunny ? 2.3 : 1.35;
  return deep > 0.0;
}

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  int col = px.x;
  int y = int(uView.y) - 1 - px.y;
  vec4 H = texelFetch(uHeights, ivec2(col, 0), 0);
  int d = y - int(floor(H.x + 0.5));
  int surf = int(H.y + 0.5);
  int stage = clamp(int((H.y - float(surf)) * 25.0 + 0.5), 0, 9);
  float slope = H.z;
  int edge = int(H.w);
  bool beyond = surf < 10 && edge >= 200;
  if (beyond) edge -= 200;
  // Turf that rounds off into a pond.
  bool bank = surf == 14;
  if (bank) surf = 2;
  if (d < -24 || surf == 11) discard;

  int wx = uOrigin.x + col;
  // Pixels from the end of the city, where a bridge begins: see src/world/Shore.ts.
  vec4 note = texelFetch(uHeights, ivec2(4095, 0), 0);
  int shore = int(note.y);
  // Counted from the last pixel of the city towards the water: where a bridge ends, that is to the left.
  int off = shore < 0 ? 9999 : (shore & 1) == 0 ? wx - int(note.x) : int(note.x) - 1 - wx;
  int wy = uOrigin.y - y;
  vec3 c = vec3(0.0);
  // Whose earth it is, and whether this pixel is painted by hand.
  int bed = stage;
  bool painted = false;
  if (uSeam.w > 0 && surf != 1) {
    bool folded = uSeam.y / 16 == PEAKS || uSeam.z / 16 == PEAKS;
    bed = (seamBed(uAtlas, wx, wy + bend(wx, folded), d) ? uSeam.z : uSeam.y) / 16;
    if (surf < 10 && !bank) {
      int side = seamSide(uAtlas, wx, d, c);
      painted = side == 2;
      int own = side == 0 || (painted && wx < uSeam.x) ? uSeam.y : uSeam.z;
      surf = own % 16;
      stage = own / 16;
    }
  }
  float unlit = 0.0;
  bool hollow = false; // inside a hole in the street
  float bright = 0.0;

  if (surf == 12) {
    // The bed of a pond is a bowl, dug into the same earth as on both sides. A river is deep.
    float u = 1.0 - clamp(H.w / max(slope, 1.0), 0.0, 1.0);
    float bed = 3.0 + 70.0 * sqrt(1.0 - u * u) + 3.0 * grain(wx, 0, 5, 1, 4.0);
    if (stage == PARK_STAGE && float(d) > bed) {
      surf = 2;
      d += 29;
      edge = 99;
    }
  }

  if (painted) bright = d == 3 || d == 4 ? 0.22 : 0.0;
  else if (surf == 13 && d > -9) {
    // Where the stairs come up: the pavement goes on behind a hole in the road, and earth starts under the ramp.
    if (d >= 0 && d < edge) discard;
    c = d < 0 ? NAVY : underground(wx, wy, max(d - 30, 24), stage, bed);
  }
  else if (surf == 12) {
    // The near end of the water. Its colours are those of the water behind the road, which knows the hour already.
    if (d < 0) discard;
    // Ripples lie level, each drifting at its own pace.
    float ripple = float(d / 4);
    float w = sin(float(wx) * 0.12 + uTime * (0.7 + 0.8 * hash1(ripple)) + 40.0 * hash1(ripple + 7.0)) + sin(float(wx) * 0.05 - uTime * 0.7 + ripple);
    vec3 a = mix(uWater * 1.06, mix(uWater * 0.4, DEEP, 0.55), banded(clamp(float(d) / 76.0, 0.0, 1.0), 9.0, px));
    if (d < 1) a = mix(a, uGlint, 0.5);
    else if (w > 1.2 + float(d) * 0.012 && d < 44 && d % 4 == 2) a = mix(a, uGlint, 0.3);
    outColor = vec4(a, 1.0);
    return;
  } else if (surf == 10) {
    // A hole in the street, `W` wide. This column is `e` from its near edge.
    float e = H.w;
    float W = H.z;
    float q = float(d);
    float left = e - wall(q, wy, 0.0);
    float right = W - e - wall(q, wy, 1.0);
    bool sunny = e > 5.0 + 0.62 * q;
    float u = 2.0 * e / W - 1.0;
    // The floor: a heap that leans on both walls.
    float bottom = 98.0 - 22.0 * u * u;
    if (q < -5.0 - floor(1.6 * hash2(vec2(floor(float(wx) / 4.0), 92.0)))) discard;
    bool wild = stage == PARK_STAGE || stage == PEAKS;
    float heap = q - bottom;
    vec3 stones;
    bool on = heap > -8.0 && heap < 24.0 && rubble(wx, wy, sunny, ROCK[stage], heap, stones);
    hollow = left >= 0.0 && right >= 0.0 && heap <= 15.0;
    if (!hollow) c = underground(wx, wy, d - (wild ? 10 : 30), stage, bed);
    else if (on) c = stones;
    else {
      c = pit(wx, wy, q, min(left, right), right < left, sunny, stage, bed, px);
      // The mains, torn off: an iron pipe out of the wall that has the light, a clay one out of the other.
      float iron = q - 37.0;
      float clay = q - 25.0;
      if (right < 13.0 && iron >= 0.0 && iron < 6.0) c = right > 11.0 ? (iron > 0.0 && iron < 5.0 ? DEEP : STEEL * 0.8) : STEEL * (iron < 1.0 ? 1.05 : iron < 3.0 ? 1.3 : iron < 5.0 ? 0.74 : 0.46);
      else if (left < 9.0 && clay >= 0.0 && clay < 4.0) c = vec3(0.56, 0.34, 0.29) * (left > 7.0 ? 0.42 : clay < 1.0 ? 1.0 : clay < 3.0 ? 0.76 : 0.5);
    }
  } else if (surf == 1) {
    // Bridge deck: a roadway on steel, and a truss you can see the water through.
    if (d < -12) discard;
    // At the shore the earth under the city goes on below it, up to the rocks that have the light.
    float under = note.z - float(wy);
    bool earth = shore >= 0 && float(off) < -38.0 + 0.3 * under + 4.0 * sin(under / 26.0) + 5.0 * grain(wx, wy, 5, 4, 3.0);
    vec3 steel = stage == 1 ? ORANGE : STEEL;
    if (d < -10) c = steel * 1.12;
    else if (d < 3) {
      c = d < -8 ? uDeckB * 0.86 : uDeckA;
      int joint = ((wx % 96) + 96) % 96;
      if (grain(wx, d, 3, 1, 14.0) > 0.93) c *= 0.93;
      if (joint == 0) c = uDeckB * 0.62;
      else if (joint == 1) c *= 1.12;
      if (d == -8) c = mix(CREAM, uDeckA, 0.35);
      if (d == -3 && ((wx % 46) + 46) % 46 < 24) c = mix(CREAM, uDeckA, 0.12);
    } else if (d < 5) { c = CREAM; bright = 0.22; }
    else if (d < 15) {
      c = d < 6 ? steel * 0.72 : steel * 0.82;
      if (d > 12) c = steel * 0.6;
      if ((d == 8 || d == 11) && ((wx % 6) + 6) % 6 == 2) c = steel * 1.15;
      if (((wx % 48) + 48) % 48 < 4) c = steel * (d > 12 ? 0.7 : 0.98);
    } else if (d < 58) {
      int k = ((wx % 48) + 48) % 48;
      int dd = d - 15;
      bool on = k < 3;
      int s = (int(floor(float(wx) / 48.0)) & 1) == 0 ? k : 47 - k;
      if (abs(s - (dd * 48) / 43) < 2) on = true;
      if (dd > 39) on = true;
      // The last span lies on the piles of the harbor.
      if (shore == 3 && off < 104) on = false;
      if (!on) {
        if (!earth) discard;
        c = underground(wx, wy, 40, COAST[shore], COAST[shore]);
        surf = 0;
      } else c = k < 1 ? steel * 0.95 : steel * 0.62;
      if (on && dd > 41) c = steel * 0.44;
      if (on && dd == 40) c = steel * 0.9;
    } else if (earth) {
      c = underground(wx, wy, 40, COAST[shore], COAST[shore]);
      surf = 0;
    } else discard;
  } else if (surf == 2) {
    // The park drive, a path between lawns; or the road over the peaks, through dry golden grass.
    bool gold = stage == PEAKS;
    vec3 turf = gold ? vec3(0.66, 0.50, 0.27) : PARK;
    vec3 fresh = gold ? vec3(0.95, 0.80, 0.47) : MINT;
    int tuft = int(2.6 * hash1(float(wx) * 0.37)) + (((wx / 3) & 1));
    if (d < -24 + tuft / 2) discard;
    if (d < -9 || (bank && d < 8)) {
      c = mix(turf, fresh, d < -9 ? 0.30 - 0.012 * float(d + 9) : 0.36 - 0.02 * float(d + 9));
      if (d < -22 + tuft / 2) c = mix(turf, fresh, 0.62);
      if (grain(wx, d, 3, 1, 2.0) > 0.86) c = mix(turf, fresh, 0.05);
    } else if (d < 3) {
      c = gold ? ASPHALT * 1.16 : vec3(0.80, 0.70, 0.58);
      if (d < -7) c *= 0.86;
      if (gold && (d == -4 || d == -2)) c = TAXI * 0.94;
      if (grain(wx, d, 4, 1, 7.0) > 0.93) c *= 0.9;
    } else if (d < 5) { c = mix(fresh, CREAM, 0.45); bright = 0.16; }
    else if (d < 10 + tuft) {
      c = mix(turf, fresh, d < 7 ? 0.35 : 0.0);
      if (d > 8) c = turf * 0.82;
    } else {
      int k = d - 10;
      vec4 t = uSoil.z > 0.0 ? tile(uSoil, wx, k % int(max(uSoil.w, 1.0))) : vec4(0.38, 0.27, 0.27, 1.0);
      c = t.rgb;
      if (k > 27 + int(3.0 * sin(float(wx) * 0.05))) c = underground(wx, wy, k, stage, bed);
      if (k < 26 && uRoots.z > 0.0) { vec4 r = tile(uRoots, wx, k); if (r.a > 0.0) c = r.rgb; }
      if (k < 3) c *= 0.8;
    }
  } else {
    // City street: far pavement, kerb, asphalt or cobbles, near kerb, and what lies beneath.
    // The pavement ends at a slanted joint.
    if (shore >= 0 && d < -10 && d > -23 && off > -2 - (d + 24)) discard;
    if (d < -10) {
      c = mix(LAVENDER, CREAM, 0.34);
      if (((wx % 26) + 26) % 26 == 0) c *= 0.88;
      if (d == -24) c *= 0.9;
      else if (d == -17) c *= 0.93;
    } else if (d < -8) c = d == -10 ? mix(LAVENDER, CREAM, 0.72) : LAVENDER * 0.72;
    else if (d < 3) {
      if (surf == 3) {
        int r = (d + 8) / 3;
        int o = wx + (r & 1) * 4;
        float n = grain(o, r, 8, 1, 11.0);
        c = mix(vec3(0.40, 0.42, 0.52), vec3(0.52, 0.52, 0.60), n);
        if (((o % 8) + 8) % 8 == 0 || (d + 8) % 3 == 2) c *= 0.78;
        else if ((d + 8) % 3 == 0) c *= 1.08;
        if (stage == 9) {
          // The streetcars along the water. Where the bridge comes down their rails swing into the road.
          float come = shore == 3 ? clamp(float(off + 215) / 75.0, 0.0, 1.0) : 0.0;
          int lane = d + int(12.0 * come * come);
          if (come < 1.0 && (lane == -6 || lane == -2)) c = vec3(0.60, 0.60, 0.69);
          else if (come < 1.0 && (lane == -5 || lane == -1)) c = vec3(0.24, 0.24, 0.35);
        }
      } else {
        c = ASPHALT;
        // Dug up and closed again: darker squares with a seam of tar.
        int px0 = ((wx % 37) + 37) % 37;
        float dug = grain(wx, 0, 37, 1, 4.0);
        if (dug > 0.62) {
          bool half_ = dug > 0.82 ? d > -4 : true;
          if (half_) c *= px0 == 0 || px0 == 36 || (dug > 0.82 && d == -3) ? 0.74 : 0.88;
        } else if (dug < 0.2 && abs(d + 3 - (px0 / 5) % 4 - px0 / 12) < 1) c *= 0.78;
        if (d == -6 || d == 0) c *= 1.09;
        // A lane of its own colour for buses, or for those on bicycles.
        if ((stage == 6 || stage == 7) && d < -3 && grain(wx, 0, 900, 1, 15.0) > 0.4) c = mix(c, vec3(0.60, 0.30, 0.31), 0.5);
        if ((stage == 2 || stage == 4) && d > -2 && grain(wx, 0, 900, 1, 15.0) > 0.3) c = mix(c, vec3(0.36, 0.58, 0.47), 0.5);
        if (d == -8) c *= 0.84;
        if ((d == -3 || d == -2) && ((wx % 52) + 52) % 52 < 26) c = d == -3 ? TAXI : TAXI * 0.86;
        int cross_ = ((wx % 830) + 830) % 830;
        if (cross_ < 52) c = ((d + 7) & 3) > 1 || d > -1 || cross_ < 3 || cross_ > 48 ? ASPHALT : mix(ASPHALT, CREAM, grain(wx, d, 4, 1, 9.0) > 0.88 ? 0.3 : 0.58);
        // Where the city ends the cable cars turn into a side street. The rails leave the road in a curve.
        float turn = shore == 0 || shore == 2 ? clamp(float(off + 215) / 75.0, 0.0, 1.0) : 0.0;
        int lane = d;
        d += int(12.0 * turn * turn);
        if ((stage == 0 || stage == 7) && turn < 1.0) {
          // Two rails, and between them the slot in which the cable runs all day.
          if (d == -3 || d == -2) c = ASPHALT * (d == -3 ? 1.1 : 0.98);
          if (d == -7 || d == 1) c = vec3(0.60, 0.61, 0.70);
          else if (d == -6 || d == 2) c = ASPHALT * 0.6;
          else if (d == -3) c = ((wx % 34) + 34) % 34 < 3 ? vec3(0.46, 0.47, 0.57) : vec3(0.40, 0.41, 0.50);
          else if (d == -2) c = vec3(0.10, 0.12, 0.20);
        }
        d = lane;
        if (grain(wx, d, 2, 1, 8.0) > 0.975) c *= 1.12;
      }
      if (uWet > 0.0) {
        float k = float(d + 8);
        float wob = floor(1.6 * sin(float(wx) * 0.5 + k * 1.7 + uTime * 2.0));
        ivec2 at = ivec2(clamp(col + int(wob), 0, int(uView.x) - 1), int(uView.y) - 1 - max(y - 12 - int(k * 7.0), 0));
        vec4 r = texelFetch(uBackTex, at, 0);
        vec3 seen = r.rgb + uFog * 0.72 * (1.0 - r.a);
        c = mix(c * (1.0 - 0.32 * uWet), seen, uWet * (0.5 - 0.34 * uGlowOn));
        if (hash2(vec2(floor(float(wx) / 5.0), float(d) + floor(uTime * 2.0))) > 0.95) c = mix(c, vec3(0.75, 0.86, 0.95), 0.3 * uWet);
        unlit = uWet * 0.55;
      }
    } else if (d < 5) { c = d == 3 ? CREAM : mix(CREAM, LAVENDER, 0.35); bright = 0.26; if (((wx % 40) + 40) % 40 == 0) c *= 0.86; }
    else if (d < 8) { c = LAVENDER * 0.66; if (((wx % 40) + 40) % 40 == 0) c *= 0.8; }
    else {
      int k = d - 8;
      vec4 t = vec4(0.0);
      if (k < 20) {
        // Two kinds of wall are toothed into each other.
        float which = grain(wx + ((k / 4) & 1) * 8, 0, 192, 1, 21.0);
        vec4 r = which < 0.5 ? uBrick : which < 0.8 ? uConcrete : uStone;
        if (r.z > 0.0) t = tile(r, wx, k);
        else {
          int by = k / 5;
          int bx = wx + (by & 1) * 6;
          t = vec4(mix(vec3(0.42, 0.27, 0.31), vec3(0.47, 0.30, 0.32), grain(bx, by, 12, 1, 1.0)), 1.0);
          if (k % 5 == 4 || ((bx % 12) + 12) % 12 == 0) t.rgb *= 0.82;
        }
        c = t.rgb;
        if (k < 2) c *= 0.72;
      } else if (k < 22) c = vec3(0.19, 0.21, 0.33);
      else c = underground(wx, wy, k - 22, stage, bed);
    }
  }

  // An expansion joint of steel: the fingers of the bridge reach between those of the road.
  if (shore >= 0 && off > -5 && off < 5 && d > -11 && d < 3) {
    int finger = ((d + 10) / 2 & 1) == 0 ? 2 : -3;
    c = off < finger ? ASPHALT : off == finger ? DEEP : uDeckA;
    if (off == finger - 1 || off == finger + 1) c = vec3(0.60, 0.61, 0.70);
  } else if (surf == 1 && off >= 0 && off < 3 && d > 4 && d < 15) c = (shore < 2 ? ORANGE : STEEL) * (off == ((shore & 1) == 0 ? 0 : 2) ? 1.1 : 0.55);

  if (surf < 10) {
    if (!painted && surf != 1 && stage == PARK_STAGE && d > -23 && d < 2) {
      // Eucalyptus leaves and bark, thickest where the wind leaves them: along the kerb.
      float n = grain(wx, d, 3, 2, 57.0);
      if (n > (d < -7 ? 0.965 : 0.990) - 0.02 * step(0.6, grain(wx, 0, 90, 1, 6.0))) c = mix(c, n > 0.99 ? vec3(0.72, 0.60, 0.49) : vec3(0.56, 0.65, 0.49), 0.8);
    }
    // Light from the upper left: a climb faces it, a descent turns away. The hill can be read from its colour alone.
    if (d < 3 || (d > 4 && d < 28)) c *= 1.0 + 0.30 * (floor(clamp(slope, -0.7, 0.7) * 10.0 + bayer4(px)) / 10.0);
  }

  if (uSnow > 0.0 && (surf < 10 || (surf == 13 && d < 0)) && d > -25 && d < 6 && grain(wx, d, 3, 1, 31.0) < uSnow * 1.01) {
    // A closed cover: fresh on the pavement, pressed flat and bluer on the road, so that the riding line and
    // everything pale that floats above it stand out.
    vec3 s = vec3(0.86, 0.90, 0.99);
    if (d > -9 && d < 3) {
      s = vec3(0.64, 0.71, 0.86);
      // Two wheel tracks, in which the road shows through: its paint, its cobbles, its planks.
      if (d == -3 || d == -2) s = mix(c, s, 0.55);
      else if (d == 1) s = mix(c, s, 0.72);
    } else if (d == -9 || d == -10) s = vec3(0.74, 0.80, 0.93);
    else if (d > 2) s = d < 5 ? vec3(1.0) : vec3(0.66, 0.73, 0.90);
    // Soft drifts, long and low.
    else if (d < -10 && grain(wx, d, 23, 2, 63.0) > 0.7) s *= 0.95;
    c = s * (1.0 + 0.16 * (floor(clamp(slope, -0.7, 0.7) * 10.0 + bayer4(px)) / 10.0));
  }

  bool stone = edge < 0 && surf < 10 && d > 7 && quay(wx, wy, d, edge <= -100 ? -edge - 101 : -edge - 1, stage, edge <= -100, c);

  // Beside a hole the asphalt hangs over: under it one looks into the hole. A bridge just breaks off, and one sees the water.
  if (surf == 1 && edge >= 0 && edge < 4 && d > 4 && int(3.0 * grain(0, wy, 1, 4, float(uOrigin.x > 0))) > edge) discard;
  if (surf < 10 && surf != 1 && edge >= 0 && edge < 12 && d > 8) {
    float in_ = -wall(float(d), wy, beyond ? 1.0 : 0.0) - float(edge);
    if (in_ > 0.0) c = pit(wx, wy, float(d), in_ > 9.0 ? 9.0 : 9.0 - in_, beyond, beyond, stage, bed, px);
  }

  float deep = clamp(float(d - 10) / (stone ? 250.0 : 176.0), 0.0, 1.0);
  if (surf != 1 && surf != 12 && d > 9) c = mix(c, DEEP, banded(deep * (hollow ? 0.5 : 0.92), 12.0, px));

  vec3 lamp = surf == 12 ? vec3(0.0) : lamps(uLamps, gl_FragCoord.xy, px) * (d < 5 ? 1.0 : d < 8 ? 0.7 : surf == 1 ? 0.4 : max(0.0, 0.5 - float(d - 8) * 0.03));
  vec3 lit = c * (uMul + lamp * (d < -8 ? 0.85 : 1.2)) + uAdd * (d > 8 ? 0.35 : 1.0);
  // The riding line never gets lost, whatever the hour.
  lit += c * bright * (0.45 + 0.9 * uNight);
  lit = mix(lit, c, unlit * uNight);
  // The asphalt of the square is always a little wet.
  float damp = max(uWet, surf == 4 ? 0.55 : 0.0) * uGlowOn;
  if (damp > 0.0 && surf < 10 && surf != 2 && d < 3 && d > (surf == 1 ? -9 : -25)) lit += streaks(wx, d, y) * damp * (d < -8 ? 0.4 : 1.1);
  outColor = vec4(lit, 1.0);
}

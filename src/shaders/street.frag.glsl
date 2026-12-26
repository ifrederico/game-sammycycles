// The street of the ride-out, seen from behind. The table says for each row of the picture which metre of the road it shows; the rest is
// measured here in metres and mixed by how much of it falls into a pixel. So a line stays a line at any distance and nothing swims.
uniform sampler2D uTable;  // per row: z, middle, pixels per metre, metres per row | half width, section, haze, lanes | metres to a crossing, half its width, 1 = it has rained, everything left of here lies in the shade of the houses
uniform vec2 uView;
uniform vec3 uRoad[28];    // four sections: asphalt twice, line, gutter, kerb, pavement twice
uniform vec3 uMul;
uniform vec3 uAdd;
uniform vec3 uFog;
uniform vec4 uGlare;       // the low sun on the road: column, strength, half width at the bottom, first row
uniform vec3 uGlareColor;
uniform vec4 uDisc;        // the sun at the end of the street: column, row, radius, 1 = there is one
uniform vec4 uLight;       // shade of the houses, of trees, metre where the river begins, how wet the road shines
uniform sampler2D uLamps;
uniform float uTime;
uniform float uShutter;       // metres of road that pass while the shutter is open
const float RIVER = 96.0;     // metres from the finish to the water, as in `Layout.ts`
out vec4 outColor;

// Share of [at - w/2, at + w/2] that lies between a and b.
float within(float at, float w, float a, float b) {
  return clamp((min(at + w * 0.5, b) - max(at - w * 0.5, a)) / w, 0.0, 1.0);
}
// The same for something that comes back every `every` metres and is `on` long.
float beat(float at, float w, float every, float on) {
  float a = (at - w * 0.5) / every;
  float b = (at + w * 0.5) / every;
  float k = on / every;
  return clamp((floor(b) * k + min(fract(b), k) - floor(a) * k - min(fract(a), k)) * every / w, 0.0, 1.0);
}
// A few clear steps instead of a gradient.
float steps(float v) {
  return floor(v * 5.0 + 0.5) / 5.0;
}

float cloudy(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + 1.0), f.x), f.y);
}

// Lighter and darker grains in the asphalt.
float grain(float x, float z) {
  float k = hash2(floor(vec2(x * 5.0, z * 2.5)));
  return k > 0.965 ? 0.09 : k < 0.03 ? -0.08 : 0.0;
}

// Coins of sun: through every gap between the leaves falls a small round picture of it, all of them about as large. `thin`: how many gaps there are.
float coins(float x, float z, float run, float thin, float far_) {
  // Longer than anything that passes while the shutter is open, so that two of them are all there is to look at.
  const vec2 CELL = vec2(0.42, 0.8);
  float row0 = floor((z - run * 0.5) / CELL.y);
  float row1 = floor((z + run * 0.5) / CELL.y);
  float col = floor(x / CELL.x);
  float sum = 0.0;
  for (int k = 0; k < 2; k++) {
    if (k == 1 && row1 == row0) break;
    vec2 cell = vec2(col, k == 0 ? row0 : row1);
    float h = hash2(cell + far_);
    if (h > thin) continue;
    float r = 0.09 + 0.12 * fract(h * 71.0);
    vec2 mid = (cell + 0.5) * CELL + (vec2(fract(h * 17.0), fract(h * 53.0)) - 0.5) * (CELL - 2.0 * r);
    float dx = x - mid.x;
    // Half as bright around its edge: with a hard one it would be a pebble.
    float tall = sqrt(max(0.0, r * r - dx * dx));
    float core = sqrt(max(0.0, r * r * 0.36 - dx * dx));
    sum += 0.45 * within(z, run, mid.y - tall, mid.y + tall) + 0.55 * within(z, run, mid.y - core, mid.y + core);
  }
  return sum;
}

// Seven bands from pale gold to red, thin clouds in front of its lower half, and an edge that trembles in the warm air.
vec4 sun(vec2 p) {
  vec2 d = p - uDisc.xy;
  float t = d.y / uDisc.z;
  d.x += t > 0.35 ? floor(sin(p.y * 1.7 + uTime * 2.6) * 1.3 * t + 0.5) : 0.0;
  if (dot(d, d) > uDisc.z * uDisc.z) return vec4(0.0);
  float k = floor((t * 0.5 + 0.5) * 7.0) / 6.0;
  vec3 c = k < 0.5 ? mix(vec3(1.0, 0.985, 0.86), vec3(1.0, 0.87, 0.47), k * 2.0) : mix(vec3(1.0, 0.87, 0.47), vec3(1.0, 0.44, 0.33), k * 2.0 - 1.0);
  float veil = 0.0;
  for (int i = 0; i < 4; i++) {
    float at = 0.06 + 0.24 * float(i);
    float thick = 0.018 + 0.022 * float(i);
    float end = 0.55 + 0.45 * sin(float(i) * 2.4 + d.x / uDisc.z * 2.2 + uTime * 0.13);
    if (abs(t - at) < thick * end) veil = 1.0;
  }
  return vec4(mix(c, uFog, veil * 0.62), 1.0);
}

void main() {
  int row = int(uView.y - gl_FragCoord.y);
  vec4 a = texelFetch(uTable, ivec2(0, row), 0);
  if (a.z <= 0.0) {
    vec4 s = uDisc.w > 0.0 ? sun(vec2(gl_FragCoord.x, float(row) + 0.5)) : vec4(0.0);
    if (s.a <= 0.0) discard;
    outColor = s;
    return;
  }
  vec4 b = texelFetch(uTable, ivec2(1, row), 0);
  vec4 c = texelFetch(uTable, ivec2(2, row), 0);
  ivec2 px = ivec2(gl_FragCoord.xy);
  float z = a.x;
  float x = (gl_FragCoord.x - a.y) / a.z;
  float w = 1.0 / a.z;
  float dz = a.w;
  // Whatever lies across our way is drawn out by what passes meanwhile. The road is measured, not filmed, so this costs nothing.
  float run = dz + uShutter;
  float half_ = b.x;
  float side = abs(x);

  int s = int(b.y);
  float t = fract(b.y);
  vec3 col[7];
  for (int i = 0; i < 7; i++) col[i] = mix(uRoad[s * 7 + i], uRoad[min(s + 1, 3) * 7 + i], t);

  // Inside a crossing the asphalt runs on to both sides.
  float open = within(c.x, run, -c.y, c.y);
  float lane = 2.0 * half_ / b.w;

  // Asphalt: broad bands that run towards us, wheel tracks, patches where somebody has dug.
  vec3 road = mix(col[0], col[1], steps(beat(z, run, 12.0, 6.0)));
  float in_ = x + half_;
  float track = abs(fract(in_ / lane) - 0.5) * lane;
  road *= 1.0 - 0.05 * steps(within(track, w, 0.45, 0.95));
  if (dz < 1.2 && w < 0.2) {
    vec2 cell = vec2(floor(in_ / lane), floor(z / 7.0));
    float h = hash2(cell + 7.0);
    if (h > 0.72) {
      float u = fract(in_ / lane);
      if (u > 0.18 && u < 0.18 + 0.6 * fract(h * 7.0) + 0.12) road *= 1.0 - 0.07 * within(mod(z, 7.0), run, 1.05, 2.1 + 3.5 * fract(h * 13.0));
    }
    road *= 1.0 + 0.5 * (grain(in_, z - uShutter * 0.5) + grain(in_, z + uShutter * 0.5));
  }

  // Fields of a slightly other grey, one after the other as they were laid, half a dozen in each second.
  road *= 1.0 + 0.13 * (beat(z, run, 11.0, 5.5) - 0.5) * (1.0 - open);
  // Seams across the street, and here and there a mended place: what tells the eye how fast it goes.
  if (dz < 1.6 && side < half_) {
    road *= 1.0 - 0.2 * steps(beat(z, run, 5.5, 0.14)) * (1.0 - open);
    // Pale, without an edge: nobody may take it for something to steer around.
    vec2 place = vec2(floor(x / 2.1), floor(z / 7.0));
    float lot = hash2(place + 3.0);
    vec2 at = vec2(fract(x / 2.1) * 2.1, fract(z / 7.0) * 7.0);
    if (lot > 0.8 && at.x > 0.25 && at.x < 1.75) road *= 1.0 + (lot > 0.9 ? -0.1 : 0.07) * within(at.y, run, 0.6, 2.0 + 9.0 * (lot - 0.8));
  }

  // Lane lines.
  float line = 0.0;
  if (side < half_ - 0.6) {
    float n = floor(in_ / lane + 0.5);
    if (n > 0.5 && n < b.w - 0.5) line = within(in_ - n * lane, max(w, 0.02), -0.075, 0.075) * beat(z, run, 9.0, 3.6);
  }
  // Arrows, worn thin by all the tires that went over them. No holes: from behind they are the windows of a house.
  if (dz < 1.6 && side < half_ - 0.6 && open < 0.5) {
    float at = mod(z, 44.0) - 20.0;
    float mid = abs(mod(in_, lane) - lane * 0.5);
    // A shaft, and a head that is as long here as its width leaves over.
    float on = mid < 0.09 ? within(at, run, 0.0, 3.4) : mid < 0.45 ? within(at, run, 2.2, 3.7 - mid / 0.3) : 0.0;
    line = max(line, on * (0.38 + 0.12 * hash2(floor(vec2(x * 11.0, z * 7.0)))) * (1.0 - smoothstep(0.9, 1.6, dz)));
  }
  // Zebra stripes before and behind every crossing, and the line where one stops. Nothing but the finish where the finish is.
  float goal = z - (uLight.z - RIVER);
  float clear = step(16.0, abs(goal));
  float zebra = clear * within(abs(c.x), run, c.y + 0.6, c.y + 3.6);
  if (zebra > 0.0 && side < half_ - 0.3) line = max(line * (1.0 - zebra), zebra * beat(in_ - 0.3, w, 1.1, 0.55));
  float stop = clear * within(c.x, run, -c.y - 5.2, -c.y - 4.7);
  if (stop > 0.0 && side < half_ - 0.3) line = max(line, stop);
  // The finish: three rows of squares across the street.
  float flag = side < half_ ? within(goal, run, 0.0, 2.7) : 0.0;
  if (flag > 0.0) {
    line *= 1.0 - flag;
    road = mix(road, mix(col[2], vec3(0.10, 0.07, 0.13), beat(goal + 0.9 * mod(floor(x / 0.9), 2.0), run, 1.8, 0.9)), steps(flag));
  }
  road = mix(road, col[2], steps(line * (1.0 - open)) * 0.92);

  // Gutter, kerb, pavement.
  float out_ = side - half_;
  vec3 slab = mix(col[5], col[6], steps(beat(z, run, 3.0, 1.5)));
  float joint = max(beat(z, run, 1.5, 0.06), beat(out_, w, 1.5, 0.06));
  slab *= 1.0 - 0.16 * steps(min(1.0, joint));
  vec3 edge = mix(road, col[3], within(out_, w, -0.45, 0.0));
  // Kerbstones, every other one a little darker, and a grating in the gutter now and then: they rush past at the edges.
  edge *= 1.0 - 0.28 * within(out_, w, -0.45, -0.05) * beat(z, run, 16.0, 0.9);
  edge = mix(edge, col[4] * (1.0 - 0.17 * beat(z, run, 4.0, 2.0)), within(out_, w, 0.0, 0.28));
  edge = mix(edge, slab, within(out_, w, 0.28, 60.0));
  vec3 base = mix(edge, road, out_ > -0.45 ? step(0.5, open) : 1.0);

  // The river at the end of the street.
  bool wet = z > uLight.z;
  if (wet) {
    float ripple = hash2(vec2(floor((gl_FragCoord.x + 40.0 * hash1(float(row))) / (3.0 + 9.0 * hash1(float(row) + 0.5))), float(row) + 100.0 * floor(uTime * 3.0 + hash1(float(row)))));
    base = mix(uFog * vec3(0.42, 0.36, 0.55), uFog * vec3(0.75, 0.62, 0.72), step(0.7, ripple));
  } else {
    float dark = uLight.x * within(x, w, -400.0, c.w);
    // Under trees: shade, and round coins of sun in it, in swarms where the leaves are thin. Dark patches on a light road would be holes, and those are
    // something to steer around.
    if (uLight.y > 0.0 && dz < 6.0) {
      float thin = 0.62 * smoothstep(0.42, 0.66, cloudy(vec2(x * 0.36 + 9.0, z * 0.17)));
      // Further away they run into one grey.
      float sun_ = thin > 0.0 && dz < 3.0 ? steps(min(1.0, coins(x, z, run, thin, 3.0) + coins(x + 0.21, z + 0.27, run, thin, 40.0) + coins(x + 0.09, z + 0.53, run, thin, 80.0))) : 0.0;
      dark = max(dark, uLight.y * mix(0.9 - 0.75 * sun_, 0.7, smoothstep(0.7, 3.0, dz)));
    }
    float sunlit = max(uLight.x, uLight.y);
    // Asphalt warms up in the sun. What is painted on it is bright enough.
    vec3 warm = 1.0 + vec3(0.13, 0.13, 0.12) * sunlit * (1.0 - smoothstep(0.4, 0.7, luma(base)));
    base *= mix(warm, vec3(0.66, 0.66, 0.84), dark);
  }
  vec3 lit = wet ? base : base * uMul + uAdd;
  // In finer steps than on a front: the asphalt is one large calm area, and any pattern would show on it.
  vec3 lamp = lamps(uLamps, gl_FragCoord.xy, px, 40.0);
  // Many signs together stay as colourful as one: they never add up to white.
  if (uLight.w > 0.0) {
    float most = max(lamp.r, max(lamp.g, lamp.b));
    lamp = mix(vec3(luma(lamp)), lamp, 1.8) / (1.0 + 1.5 * most);
  }
  lit += base * max(lamp, 0.0) * 1.1;
  // Signs lie on it in broken strokes.
  if (uLight.w > 0.0 && !wet) {
    float deep = floor(z / 0.3);
    float rough = mix(hash2(vec2(floor(x * 2.2 + 7.0 * hash1(deep)), deep)), 0.5, smoothstep(0.3, 1.2, dz));
    lit += max(lamp, 0.0) * uLight.w * mix(0.12, 0.6, steps(rough)) * (out_ > 0.0 && open < 0.5 ? 0.25 : 1.0);
  }

  // After the rain the open sky at the end of the street hangs upside down in it: long soft strokes, brightest far away and in the middle, that stay where
  // they are while the road runs through under them. Never a patch: a patch is a puddle, and that is something to steer around.
  if (c.z > 0.0 && !wet) {
    float off = abs(gl_FragCoord.x - uView.x * 0.5) / uView.x;
    float far_ = 1.0 - smoothstep(2.0, 58.0, a.z);
    float comb = 0.75 * hash1(floor(gl_FragCoord.x / 7.0)) + 0.25 * hash1(floor(gl_FragCoord.x / 3.0) + 0.5);
    float ripple = mix(hash2(vec2(3.0, floor(z / 0.5))), 0.5, smoothstep(0.4, 1.4, dz));
    float shine = clamp(0.36 + 0.75 * far_ - 1.1 * off - 0.34 * comb - 0.1 * ripple, 0.0, 1.0);
    lit = mix(lit * mix(vec3(1.0), vec3(0.82, 0.85, 0.94), c.z), uFog, c.z * 0.62 * floor(shine * 8.0 + 0.5) / 8.0 * (out_ > 0.0 && open < 0.5 ? 0.45 : 1.0));
  }

  // The sun lies on the road in broken strokes.
  if (uGlare.y > 0.0) {
    float down = (float(row) - uGlare.w) / (uView.y - uGlare.w);
    float wide = mix(0.30, 1.0, down) * uGlare.z;
    float off = abs(gl_FragCoord.x - uGlare.x) / wide;
    // Flat strokes that lie on the road, each half a metre deep.
    float deep = floor(z / 0.45);
    float rough = mix(hash2(vec2(floor(x * 1.6 + 5.0 * hash1(deep)), deep)), 0.5, smoothstep(0.4, 2.0, dz));
    float shine = wet ? step(0.35 + 0.5 * off, hash2(vec2(floor(gl_FragCoord.x / 5.0), float(row) + 37.0 * floor(uTime * 5.0)))) : clamp(1.25 - off - 0.55 * rough, 0.0, 1.0);
    lit = mix(lit, uGlareColor, steps(shine) * uGlare.y);
  }
  outColor = vec4(mix(lit, uFog, wet ? 0.0 : floor(b.z * 24.0 + 0.5) / 24.0), 1.0);
}

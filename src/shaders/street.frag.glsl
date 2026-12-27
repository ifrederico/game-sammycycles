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
uniform vec4 uLight;       // shade of the houses, of trees, metre where the river begins, how much the signs of the square glow
uniform sampler2D uLamps;
uniform float uTime;
uniform float uShutter;       // metres of road that pass while the shutter is open
uniform vec4 uRiver;          // the water at the end of the street: column under the sun, first row at the far shore, first row of the quay, how much of it one sees already
uniform vec4 uWet;            // how much a wet road shows of what stands on it, row of the horizon, row of the road under Sammy
uniform sampler2D uMirror;    // everybody and everything upside down from where it stands, half as high
uniform sampler2D uSkyTex;
uniform sampler2D uSammyTex;
uniform vec2 uSammyAt;        // the top left of his canvas
uniform float uSammySize;     // 1 = as large as he is drawn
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

// How the road is worn, 0 to 1: long fine streaks the way everybody rides, with a little grit in them. It lies in the asphalt and passes with it, drawn out by
// what goes by while the shutter is open; far away it runs into one even tone. All that shines on the road is broken by it.
float worn(float x, float z, float run, float w) {
  float fine = smoothstep(0.24, 0.07, w);
  if (fine <= 0.0) return 0.5;
  float from = z - run * 0.3;
  float to = z + run * 0.3;
  float streaks = 0.5 * (cloudy(vec2(x * 5.5, from * 0.75)) + cloudy(vec2(x * 5.5, to * 0.75)));
  float grit = 0.5 * (cloudy(vec2(x * 13.0 + 40.0, from * 2.4)) + cloudy(vec2(x * 13.0 + 40.0, to * 2.4)));
  return mix(0.5, clamp((0.62 * streaks + 0.38 * grit - 0.5) * 1.7 + 0.5, 0.0, 1.0), fine);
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

// What a perfectly smooth road would show at a point of the picture: the sky at the end of the street and whatever stands before it. `him`: Sammy, where he is.
vec3 mirrored(vec2 p, out vec4 him) {
  float up = uView.y - p.y;
  vec4 m = texture(uMirror, vec2(p.x, up * floor(uView.y * 0.5) / uView.y) / vec2(textureSize(uMirror, 0)));
  vec3 c = m.rgb + texture(uSkyTex, vec2(p.x, uView.y - max(1.0, 2.0 * uWet.y - p.y)) / vec2(textureSize(uSkyTex, 0))).rgb * (1.0 - m.a);
  vec2 q = (vec2(p.x, 2.0 * uWet.z - p.y) - uSammyAt) / uSammySize;
  vec2 size = vec2(textureSize(uSammyTex, 0));
  him = vec4(0.0);
  if (q.x < 0.0 || q.y < 0.0 || q.x >= size.x || q.y >= size.y) return c;
  vec4 s = texelFetch(uSammyTex, ivec2(q), 0);
  if (s.a > 0.5) him = vec4(s.rgb * uMul + uAdd, 1.0);
  return c;
}

// Noise that lies in the road and is drawn out by what passes while the shutter is open.
float passing(vec2 at, vec2 size, float run) {
  return 0.5 * (cloudy(vec2(at.x, at.y - run * 0.3) * size) + cloudy(vec2(at.x, at.y + run * 0.3) * size));
}

// What years of traffic have left in one lane: cracks that somebody has filled with tar, manholes, and the marks of tyres that braked for a crossing. All of it runs
// towards us, so it shows how fast one goes, and is so faint that nobody takes it for something to steer around. `at`: metres from the left edge of the lane, `to`: metres
// to the crossing.
float years(float at, float n, float z, float run, float w, float lane, float to) {
  float k = 1.0;
  for (int i = 0; i < 2; i++) {
    float every = i == 0 ? 19.0 : 12.0;
    float u = z / every + 0.37 * n;
    float h = hash2(vec2(n + 31.0 * float(i), floor(u)));
    if (h > 0.3) continue;
    float mid = lane * (0.2 + fract(h * 74.0) * 0.6) + 0.55 * (cloudy(vec2(z * 0.45, h * 50.0)) - 0.5) + 0.12 * (cloudy(vec2(z * 2.1, h * 90.0)) - 0.5);
    u = fract(u);
    k *= 1.0 - 0.2 * smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.9, u) * within(at - mid, w, -0.022, 0.022);
  }
  float lot = floor(z / 18.0 + 0.41 * n);
  float h = hash2(vec2(n + 77.0, lot));
  if (h < 0.7) {
    float dx = at - lane * (h < 0.35 ? 0.36 : 0.64);
    float dz = z - (lot + 0.5 - 0.41 * n) * 18.0;
    float tall = sqrt(max(0.0, 0.15 - dx * dx));
    float core = sqrt(max(0.0, 0.10 - dx * dx));
    if (tall > 0.0) k *= 1.0 - 0.32 * within(dz, run, -tall, tall) + 0.3 * within(dz, run, -core, core) * (0.7 + 0.3 * beat(at, w, 0.12, 0.06));
  }
  if (to > -19.0 && to < -7.0 && hash2(vec2(n, floor((z - to) * 0.1) + 5.0)) < 0.45) {
    float off = at - lane * 0.5 - 0.02 * (to + 7.0) * (to + 7.0) * 0.12;
    k *= 1.0 - 0.17 * smoothstep(-19.0, -12.0, to) * within(abs(off), w, 0.62, 0.76);
  }
  return k;
}

// Where water stands after the rain: shallow places as long as a bicycle and narrower than one, most of them along the gutters. `w`: metres per pixel.
float stands(float x, float z, float half_, float w) {
  float dip = 0.75 * cloudy(vec2(x * 1.1 + 5.0, z * 0.11)) + 0.25 * cloudy(vec2(x * 3.1, z * 0.4 + 9.0));
  float need = mix(0.76, 0.56, smoothstep(half_ - 1.7, half_ - 0.3, abs(x)));
  return clamp((dip - need) / max(0.012, 0.5 * w) + 0.5, 0.0, 1.0);
}

// Waves lie flat and close together at the far shore and get longer, thicker and rarer towards us. Each of them is a stroke of its own that drifts to the side by whole pixels and
// slowly gets longer and shorter: nothing in the water is ever thrown anew, so nothing flickers. `p`: pixels from the column under the sun, rows from the far shore.
struct Wave {
  float middle;  // its own `p.x`
  float chance;  // 0 to 1, for good
  float across;  // where in it this pixel is, -1 to 1 from one end of its place to the other
  float down;    // and from its upper edge to its lower one
};
Wave wave(vec2 p, float kind) {
  const float FIRST = 1.7;
  const float GROWS = 0.075;
  float shift = kind * 0.37;
  float n = floor(log(1.0 + GROWS * p.y / FIRST) / GROWS + shift);
  float tall = FIRST * exp(GROWS * (n - shift));
  float top = (tall - FIRST) / GROWS;
  float wide = 11.0 + 0.75 * max(0.0, top);
  float lane = hash1(n + 31.0 * kind);
  float moved = floor(uTime * (0.7 + 0.06 * max(0.0, top)) * (0.6 + 0.8 * lane) + lane * 977.0);
  float place = floor((p.x + moved) / wide);
  Wave w;
  w.middle = (place + 0.5) * wide - moved;
  w.chance = hash2(vec2(place, n + 57.0 * kind));
  w.across = (p.x - w.middle) / (0.5 * wide);
  // No wave is quite straight, and the nearer it is the better one sees that.
  float bent = floor(0.5 + 0.13 * tall * sin((p.x + moved) * 0.13 + lane * 60.0));
  w.down = (p.y + 0.5 - top - 0.52 * tall + bent) / max(0.5, 0.25 * tall);
  return w;
}
// 1 inside a stroke that fills `share` of its place, thin at both ends.
float stroke(Wave w, float share) {
  if (share < 0.2 || abs(w.down) >= 1.0) return 0.0;
  float long_ = min(1.0, share) * (0.84 + 0.16 * sin(uTime * (0.4 + 0.5 * w.chance) + w.chance * 40.0));
  float off = (fract(w.chance * 13.0) - 0.5) * 2.0 * (1.0 - long_);
  return step(abs(w.across - off), long_ * (1.0 - 0.6 * abs(w.down)));
}

// What stands in the water hangs upside down in it, short, dark and torn by the waves: the sailing boat, the ferry and the posts of the two piers, where `Far.ts` has painted them.
float hangs(vec2 p) {
  float x = p.x + floor(1.3 * sin(p.y * 1.9 + uTime * 0.9) + 0.5);
  float y = p.y;
  float torn = step(-0.55, sin(y * 2.6 + uTime * 0.6));
  float boat = step(3.0, y) * step(y, 13.0) * step(abs(x + 32.5), 8.0 - 0.6 * (y - 3.0));
  float ferry = step(3.0, y) * step(y, 9.0) * step(abs(x - 48.0), y < 6.0 ? 14.0 : 10.0);
  float at = x < 0.0 ? x + 210.0 : x - 78.0;
  float pier = step(0.0, at) * step(at, x < 0.0 ? 130.0 : 150.0);
  float post = step(mod(at - 3.0, 9.0), 1.5) * step(14.0, y) * step(y, 21.0);
  float deck = step(21.0, y) * step(y, 23.0);
  return max(max(boat, ferry), pier * max(0.6 * post, 0.4 * deck)) * torn + 0.4 * pier * step(7.0, y) * step(y, 13.0);
}

// The river: one water from the far shore to the quay. Far away it is as bright as the sky above it, towards us it shows the sky over our heads, which is darker and violet.
vec3 river(vec2 p, ivec2 px, float quay) {
  float near = clamp(p.y / 58.0, 0.0, 1.0);
  float t = floor(near * 7.0 + clamp((bayer4(px) - 0.5) * 0.4 + 0.5, 0.0, 1.0)) / 7.0;
  vec3 c = t < 0.35 ? mix(vec3(0.76, 0.42, 0.43), vec3(0.56, 0.30, 0.43), t / 0.35) : mix(vec3(0.56, 0.30, 0.43), vec3(0.30, 0.18, 0.38), (t - 0.35) / 0.65);
  vec3 lit = mix(vec3(0.97, 0.57, 0.39), vec3(0.66, 0.33, 0.47), near);
  Wave a = wave(p, 1.0);
  Wave b = wave(p, 2.0);
  Wave d = wave(p, 3.0);
  Wave e = wave(p, 4.0);
  c *= mix(vec3(1.0), vec3(0.84, 0.80, 0.90), stroke(a, a.chance < 0.7 ? 0.8 : 0.0));
  c = mix(c, lit, stroke(b, b.chance < mix(0.62, 0.34, near) ? 0.35 + 0.8 * b.chance : 0.0));
  // The road of light: closed under the sun, single glints at its edges.
  float half_ = 26.0 + 0.5 * p.y;
  c = mix(c, vec3(0.93, 0.55, 0.38), 0.7 * (1.0 - near) * steps(clamp(1.25 - abs(p.x) / half_ + 0.3 * (bayer4(px) - 0.5), 0.0, 1.0)));
  c = mix(c, vec3(1.0, 0.76, 0.40), stroke(d, 1.6 - 1.05 * abs(d.middle) / half_ - 0.75 * d.chance));
  c = mix(c, vec3(1.0, 0.93, 0.68), stroke(e, 1.4 - 1.6 * abs(e.middle) / half_ - 0.6 * e.chance));
  c = mix(c, vec3(0.27, 0.15, 0.32), 0.62 * hangs(p));
  // Under the edge of the quay it is dark, and a little foam washes along there.
  float left = quay - p.y;
  float dark = 1.0 + floor(p.y * 0.05);
  if (left <= dark) return vec3(0.17, 0.10, 0.25);
  float wash = left - dark - 0.9 * sin(floor(p.x / 5.0) * 0.9 + uTime * 0.6) - 0.9;
  if (p.y > 24.0 && wash > 0.0 && wash <= 1.0 && cloudy(vec2(p.x * 0.09 + uTime * 0.12, 5.0)) > 0.55) return mix(c, vec3(0.93, 0.66, 0.60), 0.4);
  return c;
}

void main() {
  int row = int(uView.y - gl_FragCoord.y);
  vec4 a = texelFetch(uTable, ivec2(0, row), 0);
  if (a.z <= 0.0) {
    vec4 s = uDisc.w > 0.0 ? sun(vec2(gl_FragCoord.x, float(row) + 0.5)) : vec4(0.0);
    vec2 p = vec2(gl_FragCoord.x - 0.5, float(row)) - uRiver.xy;
    if (p.y >= 0.0 && uRiver.w > 0.0) s = mix(s, vec4(river(p, ivec2(gl_FragCoord.xy), uRiver.z - uRiver.y), 1.0), uRiver.w);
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

  if (dz < 1.6 && side < half_ - 0.3 && open < 0.5) road *= mix(1.0, years(mod(in_, lane), floor(in_ / lane), z, run, w, lane, c.x), smoothstep(1.6, 0.9, dz));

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

  // The land ends at the quay: a row of light stones, and the river.
  if (z > uLight.z) {
    outColor = vec4(mix(uFog, river(vec2(gl_FragCoord.x - 0.5, float(row)) - uRiver.xy, px, uRiver.z - uRiver.y), uRiver.w), 1.0);
    return;
  }
  base = mix(base, col[4] * (1.0 - 0.14 * beat(x, w, 2.4, 0.12)), within(z, dz, uLight.z - 0.9, uLight.z));
  {
    float dark = uLight.x * within(x, w, -400.0, c.w);
    // Under trees: shade, and round coins of sun in it, in swarms where the leaves are thin. Dark patches on a light road would be holes, and those are
    // something to steer around.
    if (uLight.y > 0.0 && dz < 6.0) {
      float thin = 0.62 * smoothstep(0.42, 0.66, cloudy(vec2(x * 0.36 + 9.0, z * 0.17)));
      // Further away they run into one grey.
      float sun_ = thin > 0.0 && dz < 3.0 ? steps(min(1.0, coins(x, z, run, thin, 3.0) + coins(x + 0.21, z + 0.27, run, thin, 40.0))) : 0.0;
      dark = max(dark, uLight.y * mix(0.9 - 0.75 * sun_, 0.7, smoothstep(0.7, 3.0, dz)));
      // What falls through there is the low sun, and golden.
      base *= 1.0 + vec3(0.3, 0.17, -0.06) * sun_ * uLight.y;
    }
    float sunlit = max(uLight.x, uLight.y);
    // Asphalt warms up in the sun. What is painted on it is bright enough.
    vec3 warm = 1.0 + vec3(0.13, 0.13, 0.12) * sunlit * (1.0 - smoothstep(0.4, 0.7, luma(base)));
    base *= mix(warm, vec3(0.66, 0.66, 0.84), dark);
  }
  vec3 lit = base * uMul + uAdd;
  // In finer steps than on a front: the asphalt is one large calm area, and any pattern would show on it.
  vec3 lamp = lamps(uLamps, gl_FragCoord.xy, px, 40.0);
  lit += base * max(lamp, 0.0) * 1.1;
  bool curb = out_ > 0.0 && open < 0.5;

  // A wet road is dark and smooth, darkest where the wheels have pressed the water out of it. Whatever stands on it hangs upside down in it, drawn out towards us
  // and broken by the grain of the asphalt; far away, where one looks at it from low down, more of it than right below us. Where water stands it is a mirror
  // with an edge. Sammy is always right above it, and sharp he would flash up in every puddle he rides past: he stays as soft in it as on the road around it, and faint.
  if (uWet.x > 0.0) {
    float down = clamp((float(row) - uWet.y) / (uView.y - uWet.y), 0.0, 1.0);
    vec2 here = vec2(gl_FragCoord.x, float(row) + 0.5);
    float rough = passing(vec2(x, z), vec2(2.6, 1.6), run);
    float fine = w < 0.12 ? passing(vec2(x + 40.0, z), vec2(8.0, 4.0), run) : 0.5;
    float reach = mix(5.0, 40.0, down);
    vec3 sum = vec3(0.0);
    float all = 0.0;
    vec4 him;
    vec4 self = vec4(0.0);
    for (int i = 0; i < 8; i++) {
      // Every pixel looks at other places than the one beside it, or an outline would be there eight times.
      float k = (float(i) + bayer4(px)) / 8.0;
      float share = 1.0 - 0.7 * k;
      vec3 m = mirrored(here - vec2((fine - 0.5) * 5.0 * k, (k + (rough - 0.5) * 0.9) * reach), him);
      self += share * him;
      sum += share * mix(m, him.rgb, him.a);
      all += share;
    }
    vec3 seen = sum / all;
    float pressed = curb ? 0.0 : within(track, w, 0.45, 0.95);
    // Whatever shines by itself is all there is to see of the road at night.
    float k = (mix(0.62, 0.28, smoothstep(0.0, 0.8, down)) + 0.06 * pressed) * (1.0 + 0.8 * (fine - 0.5)) * (1.0 + 0.9 * uLight.w * smoothstep(0.25, 0.8, max(seen.r, max(seen.g, seen.b))));
    lit *= mix(vec3(1.0), curb ? vec3(0.80, 0.82, 0.88) : vec3(0.58, 0.61, 0.70) * (1.0 - 0.14 * pressed), uWet.x);
    lit = mix(lit, seen, min(0.9, uWet.x * k * (curb ? 0.5 : 1.0)));
    if (c.z > 0.0 && !curb && dz < 2.5) {
      float pool = c.z * 0.5 * (stands(x, z - run * 0.3, half_, w) + stands(x, z + run * 0.3, half_, w)) * (1.0 - smoothstep(1.2, 2.5, dz));
      if (pool > 0.0) {
        vec3 still = mirrored(here - vec2(0.0, (fine - 0.5) * 6.0), him);
        still = mix(still, self.rgb / max(self.a, 1e-3), min(0.3, self.a / all));
        lit = mix(lit, mix(lit * 0.8, still, mix(0.75, 0.5, down)), steps(pool));
      }
    }
  }

  // The sun lies on the road: one bright band far away, closer to us only on the edges of the worn streaks that lead up to it.
  if (uGlare.y > 0.0) {
    float down = (float(row) - uGlare.w) / (uView.y - uGlare.w);
    float wide = mix(0.30, 1.0, down) * uGlare.z;
    float off = abs(gl_FragCoord.x - uGlare.x) / wide;
    float shine = floor(clamp(1.32 - 0.95 * off - 0.80 * worn(x, z, run, w), 0.0, 1.0) * 8.0 + 0.5) / 8.0;
    lit = mix(lit, uGlareColor, shine * uGlare.y);
  }
  outColor = vec4(mix(lit, uFog, floor(b.z * 24.0 + 0.5) / 24.0), 1.0);
}

// One layer, as a camera sees it whose shutter stays open for a moment: every pixel is the mean of those that
// pass it. Whole art pixels only, along one straight line, so the smear is drawn on the same grid as the art.
uniform sampler2D uTex;
uniform sampler2D uHeights;
uniform vec2 uView;
uniform vec2 uStep;   // from one tap to the next; the longer side is a whole number of pixels
uniform float uReach; // taps on either side of the middle, with a fraction
uniform float uGlow;  // how much more bright pixels leave behind than dark ones
uniform float uRoad;  // 1 = follow the road instead of the line of flight
out vec4 outColor;

// As in `CourseArt.writeHeights`.
const int HOLE = 10;
// Rows from the road down to the rubble in it.
const int FLOOR = 122;

int row(int col) {
  return int(floor(texelFetch(uHeights, ivec2(col, 0), 0).x + 0.5));
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec2 last = ivec2(uView) - 1;
  int n = int(ceil(uReach - 0.5));
  int surface = 0;
  int here = 0;
  bool road = false;
  if (uRoad > 0.5) {
    surface = int(texelFetch(uHeights, ivec2(p.x, 0), 0).y + 0.5);
    here = row(p.x);
    // A hole in the street is no part of the road that rushes past: it stays as sharp as everything else that he has to see in time.
    if (surface == HOLE && last.y - p.y - here < FLOOR) {
      outColor = texelFetch(uTex, p, 0);
      return;
    }
    // Far below, the blocks lie level and pass like everything else.
    road = last.y - p.y - here < 30;
  }
  vec4 sum = vec4(0.0);
  float all = 0.0;
  for (int i = -n; i <= n; i++) {
    ivec2 q = clamp(p + ivec2(floor(float(i) * uStep + 0.5)), ivec2(0), last);
    if (uRoad > 0.5) {
      // Where the street breaks off, it breaks off sharply.
      if (int(texelFetch(uHeights, ivec2(q.x, 0), 0).y + 0.5) != surface) continue;
      if (road) q.y = clamp(p.y - row(q.x) + here, 0, last.y);
    }
    vec4 t = texelFetch(uTex, q, 0);
    float w = clamp(uReach + 0.5 - abs(float(i)), 0.0, 1.0);
    w *= 1.0 + uGlow * smoothstep(0.55, 0.95, max(t.r, max(t.g, t.b)));
    sum += t * w;
    all += w;
  }
  outColor = sum / all;
}

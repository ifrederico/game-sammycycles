// The sides of a street one rides down, as a camera sees them whose shutter stays open for a moment: every pixel is the mean of those that
// pass it on their way out of the picture. Far ahead and in the middle nothing moves, so nothing smears there. Whole art pixels only.
uniform sampler2D uTex;
uniform vec2 uView;
uniform vec4 uRush;  // column and row where the street vanishes, and how fast its left and right side go by
uniform float uGlow; // how much more bright pixels leave behind than dark ones
out vec4 outColor;

// No streak gets longer than this, in art pixels, or signs turn to mush.
const float LONGEST = 7.0;

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec2 off = vec2(gl_FragCoord.x - uRush.x, gl_FragCoord.y - uView.y + uRush.y);
  // What stands twice as far out in the picture is twice as near, and comes twice as fast.
  vec2 way = off * abs(off.x) * (off.x < 0.0 ? uRush.z : uRush.w);
  float raw = max(abs(way.x), abs(way.y));
  float reach = 0.5 * LONGEST * (1.0 - exp(-raw / LONGEST));
  int n = int(ceil(reach - 0.5));
  if (n < 1) {
    outColor = texelFetch(uTex, p, 0);
    return;
  }
  way /= raw;
  ivec2 last = ivec2(uView) - 1;
  vec4 sum = vec4(0.0);
  float all = 0.0;
  for (int i = -n; i <= n; i++) {
    vec4 t = texelFetch(uTex, clamp(p + ivec2(floor(float(i) * way + 0.5)), ivec2(0), last), 0);
    float w = clamp(reach + 0.5 - abs(float(i)), 0.0, 1.0) * (1.0 + uGlow * smoothstep(0.55, 0.95, max(t.r, max(t.g, t.b))));
    sum += t * w;
    all += w;
  }
  outColor = sum / all;
}

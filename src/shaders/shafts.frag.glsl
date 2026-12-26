// Rays of a low sun: every pixel looks along its line to the sun and counts how much bright sky it passes.
// Houses, trees and hills in between leave dark stripes.
uniform sampler2D uFrom;  // alpha: 0 where the sky is open
uniform vec2 uUsed;       // how much of the source is filled
uniform vec2 uView;       // art pixels
uniform vec3 uSun;        // x, y, radius
in vec2 vPos;
out vec4 outColor;

void main() {
  vec2 p = vPos * uView;
  vec2 way = uSun.xy - p;
  float sum = 0.0;
  for (int i = 0; i < 20; i++) {
    vec2 q = p + way * (float(i) + 0.5) / 20.0;
    if (q.y < 0.0) continue;
    float near = max(0.0, 1.0 - distance(q, uSun.xy) / (uSun.z * 6.0));
    sum += (1.0 - texture(uFrom, vec2(q.x / uView.x, 1.0 - q.y / uView.y) * uUsed).a) * near;
  }
  float far = max(0.0, 1.0 - length(way * vec2(0.8, 1.0)) / 330.0);
  outColor = vec4(vec3(sum / 20.0 * far), 1.0);
}

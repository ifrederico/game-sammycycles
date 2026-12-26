// The interface at its own steady scale, laid over the finished picture.
uniform sampler2D uUiTex;
uniform vec2 uUiView;
uniform vec2 uUiSize;
uniform float uScale;
uniform vec2 uView;   // art pixels in the picture below
uniform vec2 uIris;   // the iris closes over the interface as well: a sign that hangs on over the dark would be gone from one picture to the next
uniform vec2 uIrisAt;
in vec2 vPos;
out vec4 outColor;

void main() {
  vec2 p = vPos * uUiView;
  vec2 s = floor(p + 0.5);
  vec2 q = s + clamp((p - s) * uScale, -0.5, 0.5);
  outColor = texture(uUiTex, vec2(q.x, uUiView.y - q.y) / uUiSize);
  if (uIris.y > 0.5) outColor *= inside(vPos * uView, uIris.x, uIrisAt);
}

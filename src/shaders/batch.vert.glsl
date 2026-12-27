precision highp float;
in vec2 aPos;
in vec2 aUv;
in vec4 aColor;
in vec4 aFx;
uniform vec2 uView;
#ifdef STREET
in float aFoot;      // row of the road below it, 0 = nothing a wet road would show
uniform float uFlip; // 1 = upside down, as the wet road shows it
#endif
out vec2 vUv;
flat out vec4 vColor;
flat out vec4 vFx;

void main() {
  vUv = aUv;
  vColor = aColor;
  vFx = aFx;
  float y = aPos.y;
#ifdef STREET
  if (uFlip > 0.5) y = aFoot > 0.0 ? 2.0 * aFoot - y : -1e5;
#endif
  gl_Position = vec4(aPos.x / uView.x * 2.0 - 1.0, 1.0 - y / uView.y * 2.0, 0.0, 1.0);
}

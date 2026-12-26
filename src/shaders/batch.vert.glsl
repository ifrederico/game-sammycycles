precision highp float;
in vec2 aPos;
in vec2 aUv;
in vec4 aColor;
in vec4 aFx;
uniform vec2 uView;
out vec2 vUv;
flat out vec4 vColor;
flat out vec4 vFx;

void main() {
  vUv = aUv;
  vColor = aColor;
  vFx = aFx;
  gl_Position = vec4(aPos.x / uView.x * 2.0 - 1.0, 1.0 - aPos.y / uView.y * 2.0, 0.0, 1.0);
}

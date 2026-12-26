precision highp float;
in vec2 aPos;
in vec3 aAt;
in vec4 aTint;
uniform vec2 uView;
out vec3 vAt;
flat out vec4 vTint;

void main() {
  vAt = aAt;
  vTint = aTint;
  gl_Position = vec4(aPos.x / uView.x * 2.0 - 1.0, 1.0 - aPos.y / uView.y * 2.0, 0.0, 1.0);
}

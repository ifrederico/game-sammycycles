precision highp float;
in vec3 position;
#ifdef PLACED
out vec2 vPos;
#endif

void main() {
#ifdef PLACED
  vPos = vec2(position.x * 0.5 + 0.5, 0.5 - position.y * 0.5);
#endif
  gl_Position = vec4(position.xy, 0.0, 1.0);
}

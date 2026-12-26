// Halves or doubles the picture of everything that glows. Down three times and up twice makes a soft halo out of
// a few thousand pixels.
uniform sampler2D uFrom;
uniform sampler2D uHeights;
uniform vec2 uStep;   // one source pixel, in texture coordinates
uniform vec2 uUsed;   // how much of the source is filled
uniform vec2 uRows;   // rows of the source, 1 = hide what the road covers
uniform float uUp;     // how much of the wider halo is laid over the tighter one
in vec2 vPos;
out vec4 outColor;

vec4 from(vec2 at) {
  return texture(uFrom, clamp(at, uStep * 0.5, uUsed - uStep * 0.5));
}

void main() {
  vec2 at = vec2(vPos.x, 1.0 - vPos.y) * uUsed;
  vec4 c;
  if (uUp > 0.0) {
    c = (from(at + uStep * vec2(1.0, 1.0)) + from(at + uStep * vec2(-1.0, 1.0)) + from(at + uStep * vec2(1.0, -1.0)) + from(at - uStep)) * 0.166667;
    c += (from(at + uStep * vec2(2.0, 0.0)) + from(at - uStep * vec2(2.0, 0.0)) + from(at + uStep * vec2(0.0, 2.0)) + from(at - uStep * vec2(0.0, 2.0))) * 0.083333;
    c *= uUp;
  } else {
    c = from(at) * 0.5 + (from(at + uStep) + from(at - uStep) + from(at + uStep * vec2(1.0, -1.0)) + from(at + uStep * vec2(-1.0, 1.0))) * 0.125;
  }
  if (uRows.y > 0.5) {
    vec4 h = texelFetch(uHeights, ivec2(int(gl_FragCoord.x * 2.0), 0), 0);
    float deep = uRows.x - gl_FragCoord.y * 2.0 - h.x - (h.y > 12.5 ? h.w : 0.0);
    if (h.y > 0.5 && h.y < 1.5) c.rgb *= 1.0 - step(-13.0, deep) * step(deep, 16.0); // the deck of a bridge; below it the river shows
    else if (h.y < 9.5 || h.y > 12.5) c.rgb *= 1.0 - smoothstep(2.0, 6.0, deep);
    if (h.y < 9.5 && deep > 0.0) c.a = 1.0;
  }
  outColor = c;
}

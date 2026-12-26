// One lamp, sign or headlight on the light map: how much of its colour arrives where. Smooth on purpose; the
// steps and the dither come when a pixel of the street is lit by it.
uniform sampler2D uHeights;
uniform vec2 uView;
in vec3 vAt;         // round: -1..1 both ways; cone: along 0..1, across in half widths, width at the lamp
flat in vec4 vTint;  // colour times strength, kind: 0 round, 1 lamp post, 2 headlight, 3 everywhere; 10 more below the street
out vec4 outColor;

void main() {
  float f;
  bool under = vTint.a > 9.0;
  float kind = under ? vTint.a - 10.0 : vTint.a;
  if (kind < 0.5) {
    f = max(0.0, 1.0 - dot(vAt.xy, vAt.xy));
    f *= f;
  } else if (kind > 2.5) f = 1.0;
  else {
    float w = mix(vAt.z, 1.0, vAt.x);
    float side = 1.0 - smoothstep(0.45, 1.0, abs(vAt.y) / w);
    f = side * (kind < 1.5 ? mix(1.0, 0.62, vAt.x) * (1.0 - smoothstep(0.9, 1.0, vAt.x)) : (1.0 - vAt.x) * smoothstep(0.0, 0.05, vAt.x));
  }
  // The road stops it: nothing shines into the ground.
  vec2 at = vec2(gl_FragCoord.x * 2.0, uView.y - gl_FragCoord.y * 2.0);
  vec4 h = texelFetch(uHeights, ivec2(int(at.x), 0), 0);
  float deep = at.y - h.x - (h.y > 12.5 ? h.w : 0.0); // stairs: the earth starts under the ramp
  if (under) f *= h.y > 12.5 ? 1.0 - smoothstep(6.0, 14.0, deep) : 1.0;
  else if (h.y < 9.5 || h.y > 12.5) f *= 1.0 - smoothstep(6.0, 14.0, deep);
  else f *= 1.0 - smoothstep(16.0, 40.0, deep);
  // A headlight ends on the road, also where Sammy hangs head over heels in the loop.
  if (!under && kind > 1.5 && kind < 2.5 && (h.y < 9.5 || h.y > 12.5)) f *= 1.0 - smoothstep(3.0, 6.0, deep);
  outColor = vec4(vTint.rgb * f, 0.0);
}

// The last pass of the visual modes: turns the finished picture and the interface on top of it into a
// four-shade handheld, a black-and-white print or a living-room television.
uniform sampler2D uPicture;
uniform sampler2D uUiTex;
uniform vec2 uView;       // art pixels in the picture
uniform vec2 uSize;       // allocated size of the picture target
uniform vec2 uUiView;
uniform vec2 uUiSize;
uniform vec4 uPhoto[10];  // photographs on the interface: left, top, right, bottom in its pixels
uniform int uPhotos;      // how many of them
uniform vec2 uIris;       // the iris, as in the overlay
uniform vec2 uIrisAt;
uniform vec2 uOut;        // output size in device pixels
uniform int uMode;        // 1 pocket, 3 crt, 4 mono
uniform float uStrength;
uniform float uTime;
uniform vec3 uShades[4];
in vec2 vPos;
out vec4 outColor;

vec2 seam(vec2 p, float scale) {
  vec2 s = floor(p + 0.5);
  return s + clamp((p - s) * scale, -0.5, 0.5);
}

vec3 picture(vec2 uv) {
  vec2 q = seam(uv * uView, uOut.x / uView.x);
  return texture(uPicture, vec2(q.x, uView.y - q.y) / uSize).rgb;
}

vec4 ui(vec2 uv) {
  vec2 q = seam(uv * uUiView, uOut.x / uUiView.x);
  return texture(uUiTex, vec2(q.x, uUiView.y - q.y) / uUiSize);
}

vec3 shade(vec3 c, vec2 at, float spread) {
  float l = pow(clamp(luma(c), 0.0, 1.0), 0.82);
  float n = clamp(l * 4.0 - 0.5 + (bayer4(ivec2(at)) - 0.5) * spread, 0.0, 3.0);
  return uShades[int(floor(n + 0.5))];
}

// Ink on paper, in five shades. `paper` is how bright something has to be to stay white.
vec3 inked(vec3 c, vec2 at, float paper) {
  float k = floor(smoothstep(0.16, paper, luma(c)) * 5.0 + bayer4(ivec2(at)) * 0.9) / 5.0;
  return mix(vec3(0.045, 0.045, 0.06), vec3(0.97, 0.96, 0.93), clamp(k, 0.0, 1.0));
}

// Letters need hard black and white. A photograph needs its greys.
bool photo(vec2 at) {
  for (int i = 0; i < uPhotos; i++) {
    vec4 p = uPhoto[i];
    if (at.x > p.x && at.y > p.y && at.x < p.z && at.y < p.w) return true;
  }
  return false;
}

vec3 both(vec2 uv) {
  vec3 c = picture(uv);
  vec4 u = ui(uv);
  if (uIris.y > 0.5) u *= inside(uv * uView, uIris.x, uIrisAt);
  if (uMode == 1) {
    vec3 s = shade(c, uv * uView, 0.7);
    vec3 su = u.a > 0.0 ? shade(u.rgb / max(u.a, 0.01), uv * uUiView, photo(uv * uUiView) ? 0.7 : 0.0) : vec3(0.0);
    return mix(mix(c, s, uStrength), su, u.a);
  }
  if (uMode == 4) {
    vec3 cu = u.rgb / max(u.a, 0.01);
    vec3 su = u.a > 0.0 && photo(uv * uUiView) ? inked(cu, uv * uUiView, 1.0) : vec3(luma(cu) > 0.42 ? 0.98 : 0.05);
    return mix(mix(c, inked(c, uv * uView, 0.74), uStrength), su, u.a);
  }
  return u.rgb + c * (1.0 - u.a);
}

void main() {
  vec2 uv = vPos;
  if (uMode != 3) {
    outColor = vec4(both(uv), 1.0);
    return;
  }
  // Television.
  vec2 v = uv * 2.0 - 1.0;
  v *= 1.0 + vec2(v.y * v.y, v.x * v.x) * vec2(0.018, 0.026) * uStrength;
  uv = v * 0.5 + 0.5;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) {
    outColor = vec4(0.02, 0.025, 0.045, 1.0);
    return;
  }
  float px = 1.0 / uView.x;
  float py = 1.0 / uView.y;
  vec3 c;
  c.r = both(uv + vec2(px * 0.42 * uStrength, 0.0)).r;
  c.g = both(uv).g;
  c.b = both(uv - vec2(px * 0.42 * uStrength, 0.0)).b;
  vec3 glow = vec3(0.0);
  for (int i = -2; i <= 2; i++) {
    glow += both(uv + vec2(float(i) * px * 1.7, 0.0)) * (i == 0 ? 0.0 : 0.16);
    glow += both(uv + vec2(0.0, float(i) * py * 1.7)) * (i == 0 ? 0.0 : 0.09);
  }
  c = mix(c, c * 0.78 + glow * 0.42, uStrength);
  // On small screens a picture row is hardly taller than a row of the screen: lines would only make moire.
  float fine = smoothstep(1.8, 3.0, uOut.y / uView.y);
  float line = 0.5 + 0.5 * cos(uv.y * uView.y * 6.28318);
  c *= 1.0 - (0.30 - 0.16 * luma(c)) * mix(0.4, 1.0 - line, fine) * uStrength;
  float mask = mod(gl_FragCoord.x, 3.0);
  c *= mix(vec3(1.0), vec3(mask < 1.0 ? 1.07 : 0.96, mask >= 1.0 && mask < 2.0 ? 1.07 : 0.96, mask >= 2.0 ? 1.07 : 0.96), uStrength);
  c *= 1.0 - 0.30 * uStrength * pow(length(v * vec2(0.72, 0.78)), 4.0);
  c *= 1.0 + 0.012 * sin(uTime * 7.0 + uv.y * 3.0) * uStrength;
  outColor = vec4(c, 1.0);
}

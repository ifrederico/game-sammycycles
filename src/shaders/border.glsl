// Where one place ends and the next begins. Two drawings from `src/art/bay/border/Seam.ts` say for every pixel to which of the two it belongs:
// one lies along the road, from the far pavement down to the foot of the wall, the other in the beds of the earth.
uniform ivec4 uSeam;     // world pixel of the border, what is on its left and on its right (surface + 16 * place), 1 if there is one in the picture
uniform ivec4 uSeamTop;  // atlas: left, top and width of the first drawing, and the column of it that lies on the border
uniform ivec4 uSeamBeds; // the same for the second one

// Rows of the first drawing, the first of them this far above the riding line; and of the second one, which goes on for ever.
const int SEAM_ROWS = 80;
const int SEAM_UP = 24;
const int BEDS = 54;
const int CABLE_SPAN = 56;

// 0: the place on the left, 1: the one on the right, 2: neither, but `paint`.
int seamSide(sampler2D atlas, int wx, int d, out vec3 paint) {
  // A cable ends at a bracket, and begins at one: where the city lies on the right, the bracket belongs to that side.
  if (d >= 40 && d < 54) wx = int(floor(float(wx - ((uSeam.y & 15) == 2 ? 0 : 3)) / float(CABLE_SPAN))) * CABLE_SPAN + CABLE_SPAN / 2;
  int x = clamp(wx - uSeam.x + uSeamTop.w, 0, uSeamTop.z - 1);
  vec4 t = texelFetch(atlas, uSeamTop.xy + ivec2(x, clamp(d + SEAM_UP, 0, SEAM_ROWS - 1)), 0);
  paint = t.rgb;
  return t.a > 0.5 ? 2 : t.a > 0.006 ? 1 : 0;
}

// Which earth lies here: the beds of both places reach into each other in long tongues, the deeper the later.
bool seamBed(sampler2D atlas, int wx, int lie, int d) {
  int round_ = int(floor(float(lie) / float(BEDS)));
  int x = wx - uSeam.x + uSeamBeds.w - d / 2 - int(80.0 * hash1(float(round_) + 3.0));
  return texelFetch(atlas, uSeamBeds.xy + ivec2(clamp(x, 0, uSeamBeds.z - 1), lie - round_ * BEDS), 0).a > 0.006;
}


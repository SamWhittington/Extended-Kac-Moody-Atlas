/**
 * What the pictures of rank-3 reflection groups have in common, drawn per pixel: a pixel z is
 * lifted to the model space (the hyperboloid for the Poincaré disk, the front hemisphere of the
 * sphere, or the plane), moved by the view isometry, and folded into the fundamental chamber
 * {cov_i · x ≥ 0} by reflecting in a violated wall until none is left. The number of folds gives
 * the chamber's parity.
 *
 * Distances are converted to pixels with exact gradients: the two tangent vectors ∂y/∂z of the
 * lift are reflected along with the point (the folding is linear), so no screen-space derivative
 * is needed (fwidth fails on the mirrors themselves, where the folded distance has a kink).
 */
export const vertexShader = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/** Uniforms and functions of the fold; `onFold` runs after the reflection in wall i. */
export const foldingChunk = (onFold = ''): string => /* glsl */ `
  uniform int uGeometry;      // 0 spherical, 1 Euclidean, 2 hyperbolic
  uniform vec3 uCov[3];
  uniform vec3 uVec[3];
  uniform mat3 uView;         // view coordinates → model coordinates
  uniform float uParity;
  uniform vec2 uCentre;       // device pixels
  uniform float uScale;       // device pixels per unit of z
  uniform float uDpr;
  uniform float uInradius;    // of the chamber, in the model metric

  const int MAX_FOLDS = 400;
  const vec3 RIM = vec3(0.32, 0.40, 0.56);

  vec3 lift(vec2 z) {
    float r2 = dot(z, z);
    if (uGeometry == 2) return vec3(1.0 + r2, 2.0 * z) / (1.0 - r2);
    if (uGeometry == 0) return vec3(sqrt(max(1.0 - r2, 0.0)), z);
    return vec3(1.0, z);
  }

  /** ∂y/∂z_1 and ∂y/∂z_2 of the lift. */
  void tangents(vec2 z, out vec3 tx, out vec3 ty) {
    float r2 = dot(z, z);
    if (uGeometry == 2) {
      float D = 1.0 - r2;
      vec3 common_ = vec3(4.0, 4.0 * z) / (D * D);
      tx = z.x * common_ + vec3(0.0, 2.0 / D, 0.0);
      ty = z.y * common_ + vec3(0.0, 0.0, 2.0 / D);
    } else if (uGeometry == 0) {
      float y0 = max(sqrt(max(1.0 - r2, 0.0)), 1e-3);
      tx = vec3(-z.x / y0, 1.0, 0.0);
      ty = vec3(-z.y / y0, 0.0, 1.0);
    } else {
      tx = vec3(0.0, 1.0, 0.0);
      ty = vec3(0.0, 0.0, 1.0);
    }
  }

  /** Pixels from the zero set of the linear function c·x, given c·x and its gradient in z. */
  float pixels(float value, float gx, float gy) {
    return abs(value) * uScale / max(length(vec2(gx, gy)), 1e-9);
  }

  /** Length in the model metric of one device pixel at z (at the centre for the sphere). */
  float footprint(vec2 z, float x0) {
    float r2 = dot(z, z);
    if (uGeometry == 2) return 2.0 / ((1.0 - r2) * uScale);
    if (uGeometry == 0) return 1.0 / (uScale * max(x0, 0.08));
    return 1.0 / uScale;
  }

  /** Coverage of a line at pixel distance px, half-width w device pixels. */
  float line(float px, float w) {
    return 1.0 - smoothstep(w - 0.6, w + 0.6, px);
  }

  /** A pixel folded into the chamber: its point there and ∂/∂z_1, ∂/∂z_2 of that. */
  struct Folded {
    vec3 x;
    vec3 tx;
    vec3 ty;
    float height;    // x0 of the point before it is moved
    float flips;     // parity of the chamber
    float detail;    // how many pixels the chamber's inradius spans here
    bool inside;
  };

  /**
   * Folds a point of the model space and its two tangents, seen where the chamber's inradius spans
   * so many pixels; the chamber is not looked for where it is below a pixel.
   */
  Folded foldPoint(vec3 x, vec3 tx, vec3 ty, float detail) {
    Folded f = Folded(x, tx, ty, 1.0, uParity, detail, false);
    int folds = f.detail < 1.2 ? 0 : MAX_FOLDS;
    for (int k = 0; k < folds; k++) {
      float d0 = dot(uCov[0], f.x);
      float d1 = dot(uCov[1], f.x);
      float d2 = dot(uCov[2], f.x);
      float m = min(d0, min(d1, d2));
      if (m >= 0.0) {
        f.inside = true;
        break;
      }
      int i = m == d0 ? 0 : (m == d1 ? 1 : 2);
      f.x -= 2.0 * m * uVec[i];
      f.tx -= 2.0 * dot(uCov[i], f.tx) * uVec[i];
      f.ty -= 2.0 * dot(uCov[i], f.ty) * uVec[i];
      f.flips = 1.0 - f.flips;
      if (uGeometry == 2) f.x.x = sqrt(1.0 + dot(f.x.yz, f.x.yz));
      else if (uGeometry == 0) f.x = normalize(f.x);
      ${onFold}
    }
    return f;
  }

  /** Folds the pixel at z. */
  Folded foldPixel(vec2 z) {
    float r = length(z);
    // Pixels just outside the rim fold a point just inside, so that derivatives stay defined.
    vec2 zc = uGeometry != 1 && r > 0.9999 ? z * (0.9999 / r) : z;
    vec3 y = lift(zc);
    vec3 tx;
    vec3 ty;
    tangents(zc, tx, ty);
    Folded f = foldPoint(uView * y, uView * tx, uView * ty, uInradius / footprint(z, y.x));
    f.height = y.x;
    return f;
  }

  /** Pixels from the mirror of wall i. */
  float wallPixels(Folded f, int i) {
    return pixels(dot(uCov[i], f.x), dot(uCov[i], f.tx), dot(uCov[i], f.ty));
  }

  /** Pixels beyond the rim of the disk or sphere (negative inside); the plane has none. */
  float rimPixels(vec2 z) {
    return uGeometry != 1 ? (length(z) - 1.0) * uScale : -1e6;
  }

  /** The picture with the rim over it, and a faint halo beyond. */
  vec4 framed(vec3 colour, float rimPx) {
    if (rimPx > 0.0) {
      float halo = exp(-rimPx / (10.0 * uDpr)) * 0.16;
      return vec4(RIM, max(halo, line(rimPx, 0.9 * uDpr)));
    }
    return vec4(mix(colour, RIM, uGeometry != 1 ? line(-rimPx, 0.9 * uDpr) : 0.0), 1.0);
  }
`;

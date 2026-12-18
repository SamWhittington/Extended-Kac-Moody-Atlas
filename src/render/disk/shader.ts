/**
 * Per-pixel picture of a rank-3 reflection group. A pixel z is lifted to the model space (the
 * hyperboloid for the Poincaré disk, the front hemisphere of the sphere, or the plane), moved by
 * the view isometry, and folded into the fundamental chamber {cov_i · x ≥ 0} by reflecting in a
 * violated wall until none is left. The number of folds gives the chamber's parity; the folded
 * point gives its distances to the mirrors and, for the uniform tiling, to the edges.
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

export const fragmentShader = /* glsl */ `
  precision highp float;

  uniform int uGeometry;      // 0 spherical, 1 Euclidean, 2 hyperbolic
  uniform vec3 uCov[3];
  uniform vec3 uVec[3];
  uniform mat3 uView;         // view coordinates → model coordinates
  uniform float uParity;
  uniform vec2 uCentre;       // device pixels
  uniform float uScale;       // device pixels per unit of z
  uniform float uDpr;
  uniform float uInradius;    // of the chamber, in the model metric
  uniform int uMode;          // 0 mirrors, 1 uniform tiling, 2 behind the reflection graph
  uniform vec3 uWall[3];
  uniform vec4 uFace[3];      // per vertex region; alpha 0 for an ideal vertex
  uniform vec2 uRay[3];       // from the incentre towards wall i
  uniform vec2 uSectorA[3];   // region k lies counter-clockwise from A to B
  uniform vec2 uSectorB[3];
  uniform sampler2D uExtra;   // further mirrors: texel k holds a covector and its orbit
  uniform int uExtraCount;
  uniform vec3 uOrbit[4];

  const int MAX_FOLDS = 400;
  const int MAX_EXTRA = 256;
  const vec3 EVEN = vec3(0.050, 0.068, 0.100);
  const vec3 ODD = vec3(0.092, 0.118, 0.170);
  const vec3 INK = vec3(0.030, 0.040, 0.060);
  const vec3 RIM = vec3(0.32, 0.40, 0.56);
  const vec3 GRAPH = vec3(0.42, 0.47, 0.56);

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

  float cross2(vec2 a, vec2 b) {
    return a.x * b.y - a.y * b.x;
  }

  /** The mirrors of the whole Weyl group crossing the triangle, finer than its own. */
  vec3 furtherMirrors(vec3 colour, vec3 x, vec3 tx, vec3 ty, float weight) {
    for (int k = 0; k < MAX_EXTRA; k++) {
      if (k >= uExtraCount) break;
      vec4 e = texelFetch(uExtra, ivec2(k, 0), 0);
      float px = pixels(dot(e.xyz, x), dot(e.xyz, tx), dot(e.xyz, ty));
      colour = mix(colour, uOrbit[int(e.w)], 0.85 * line(px, 0.45 * weight));
    }
    return colour;
  }

  void main() {
    vec2 z = (gl_FragCoord.xy - uCentre) / uScale;
    float r = length(z);
    bool bounded = uGeometry != 1;
    float rimPx = bounded ? (r - 1.0) * uScale : -1e6;
    // Pixels just outside the rim fold a point just inside, so that derivatives stay defined.
    vec2 zc = bounded && r > 0.9999 ? z * (0.9999 / r) : z;
    vec3 y = lift(zc);
    vec3 x = uView * y;
    vec3 tx;
    vec3 ty;
    tangents(zc, tx, ty);
    tx = uView * tx;
    ty = uView * ty;
    float flips = uParity;
    bool inside = false;
    // Where chambers are below a pixel the pattern is invisible: skip the folding.
    float detail = uInradius / footprint(z, y.x);
    int folds = detail < 1.2 ? 0 : MAX_FOLDS;
    for (int k = 0; k < folds; k++) {
      float d0 = dot(uCov[0], x);
      float d1 = dot(uCov[1], x);
      float d2 = dot(uCov[2], x);
      float m = min(d0, min(d1, d2));
      if (m >= 0.0) {
        inside = true;
        break;
      }
      int i = m == d0 ? 0 : (m == d1 ? 1 : 2);
      x -= 2.0 * m * uVec[i];
      tx -= 2.0 * dot(uCov[i], tx) * uVec[i];
      ty -= 2.0 * dot(uCov[i], ty) * uVec[i];
      flips = 1.0 - flips;
      if (uGeometry == 2) x.x = sqrt(1.0 + dot(x.yz, x.yz));
      else if (uGeometry == 0) x = normalize(x);
    }

    // Distances in pixels to the mirrors, to the edges of the tiling and to its vertex.
    vec3 wallPx;
    vec3 rayPx;
    vec2 d = x.yz;
    for (int i = 0; i < 3; i++) {
      wallPx[i] = pixels(dot(uCov[i], x), dot(uCov[i], tx), dot(uCov[i], ty));
      rayPx[i] = pixels(cross2(uRay[i], d), cross2(uRay[i], tx.yz), cross2(uRay[i], ty.yz));
    }
    float rho = max(length(d), 1e-9);
    float vertexPx = pixels(rho, dot(d, tx.yz) / rho, dot(d, ty.yz) / rho);

    // Detail is how many pixels the chamber's inradius spans here. Below a few pixels the
    // pattern is finer than the screen, and it fades into its average tone.
    float clarity = inside ? smoothstep(1.2, 5.0, detail) : 0.0;
    float weight = mix(0.45, 1.0, smoothstep(6.0, 60.0, detail)) * uDpr;

    vec3 colour;
    vec3 limit;
    if (uMode == 0) {
      colour = mix(EVEN, ODD, flips);
      limit = mix(EVEN, ODD, 0.5) + 0.06 * (uWall[0] + uWall[1] + uWall[2]) / 3.0;
      colour = furtherMirrors(colour, x, tx, ty, weight);
      for (int i = 0; i < 3; i++) {
        float c = line(wallPx[i], 0.7 * weight);
        float glow = line(wallPx[i], 3.5 * weight) * 0.18;
        colour = mix(colour, uWall[i], max(c, glow));
      }
    } else if (uMode == 2) {
      // Behind the reflection graph: the tessellation, faint, and the whole Cayley graph in
      // grey, which is the images of the drawn graph under the stabiliser.
      colour = mix(EVEN, ODD, 0.4 * flips);
      limit = EVEN;
      for (int i = 0; i < 3; i++) colour = mix(colour, uWall[i], 0.35 * line(wallPx[i], 0.5 * weight));
      for (int i = 0; i < 3; i++) {
        if (dot(d, uRay[i]) >= 0.0) colour = mix(colour, GRAPH, 0.55 * line(rayPx[i], 0.55 * weight));
      }
    } else {
      vec4 face = vec4(0.0);
      for (int k = 0; k < 3; k++) {
        if (cross2(uSectorA[k], d) >= 0.0 && cross2(d, uSectorB[k]) >= 0.0) face = uFace[k];
      }
      vec3 base = mix(EVEN, face.rgb, face.a);
      float near = 1e6;
      float edge = 0.0;
      for (int i = 0; i < 3; i++) {
        if (dot(d, uRay[i]) < 0.0) continue; // only the half towards wall i is an edge
        edge = max(edge, line(rayPx[i], 0.8 * weight));
        near = min(near, rayPx[i]);
      }
      // A soft bevel along the edges, and the vertex (the orbit of the incentre) as a dot.
      base *= mix(0.72, 1.0, smoothstep(0.0, 9.0 * uDpr, near));
      colour = mix(base, INK, max(edge, line(vertexPx, 2.2 * weight)));
      colour = furtherMirrors(colour, x, tx, ty, weight);
      limit = vec3(0.16, 0.16, 0.15);
    }
    colour = mix(limit, colour, clarity);
    if (uGeometry == 0) colour *= 0.55 + 0.45 * y.x; // the sphere is lit from the viewer

    if (rimPx > 0.0) {
      // Outside the disk or sphere: the rim and a faint halo.
      float halo = exp(-rimPx / (10.0 * uDpr)) * 0.16;
      float rim = line(rimPx, 0.9 * uDpr);
      gl_FragColor = vec4(RIM, max(halo, rim));
      return;
    }
    float rim = bounded ? line(-rimPx, 0.9 * uDpr) : 0.0;
    gl_FragColor = vec4(mix(colour, RIM, rim), 1.0);
  }
`;

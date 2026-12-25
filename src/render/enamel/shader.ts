/**
 * The sphere at infinity of a reflection group as a cloisonné jewel. The point u of the sphere is
 * the null vector (1, u), which is folded into the fundamental chamber. The images of the chamber are
 * panels of enamel, their edges gold wires, and where the folding does not end is the limit set.
 *
 * Vectors are held as their values on the four walls (see render/honeycomb/shader.ts). The two
 * tangent vectors that a pixel spans are folded with the point. A pixel of the size p is a disc of the
 * size p/h of the chamber, h = −⟨centre, x⟩, so the folding can stop as soon as the panel is seen
 * to be smaller than a pixel. The centre of the ball is folded too, and its distance from the
 * middle of the chamber is the size of the panel in the picture, which gives the colour: it changes
 * smoothly as one moves, and does not depend on which chamber the picture is reckoned from.
 */
export const vertexShader = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const fragmentShader = /* glsl */ `
  precision highp float;

  uniform mat4 uPlace;         // from the view's coordinates (1, u) to the values on the walls
  uniform mat4 uGram;          // column w reflects in wall w
  uniform vec4 uMissing;       // large where there is no wall
  uniform vec4 uCentre;        // −⟨centre, x⟩ from the values on the walls
  uniform float uInradius;     // of a panel, seen from the centre
  uniform float uCrown;        // the greatest height of its dome
  uniform float uParity;
  uniform vec3 uEnamel[8];
  uniform vec2 uScheme;        // how fast the colours follow the size, or 0, and the length of words
  uniform float uEngraved;
  uniform mat4 uInside;        // row k is positive on part k of the chamber's panel
  uniform mat4 uRoundA;        // and these two give the angle about the middle of it
  uniform mat4 uRoundB;
  uniform vec2 uMiddle;        // device pixels
  uniform float uScale;        // device pixels per unit of slope
  uniform float uDpr;

  const float EYE = 4.6;
  const float FAR = 1e9;
  const int FOLDS = 160;
  const float RAYS = 18.0;
  const vec3 LIGHT = vec3(-0.4508, 0.6211, 0.6411);
  const vec3 ACROSS = vec3(0.8180, 0.0, 0.5752);
  const vec3 LAMP = vec3(0.8229, -0.3292, 0.4632);
  const vec3 GOLD = vec3(0.955, 0.735, 0.330);

  float least(vec4 x) { return min(min(x.x, x.y), min(x.z, x.w)); }

  /** 1 in the first place where x is t, and 0 elsewhere. */
  vec4 placeOf(vec4 x, float t) {
    vec4 m = vec4(equal(x, vec4(t)));
    m.yzw *= 1.0 - m.x;
    m.zw *= 1.0 - m.y;
    m.w *= 1.0 - m.z;
    return m;
  }

  /** The part of a pixel within w of a line whose middle is px from the pixel's. */
  float line(float px, float w) {
    return clamp(min(px + 0.5, w) - max(px - 0.5, -w), 0.0, 1.0);
  }

  /**
   * The workshop: a large window to the upper left, a lamp low on the right, a warm floor. A surface
   * whose normal varies by rough within the pixel sees it blurred.
   */
  vec3 room(vec3 r, float rough) {
    vec3 c = mix(vec3(0.52, 0.47, 0.42), vec3(0.50, 0.53, 0.60), smoothstep(-0.5, 0.8, r.y));
    // The horizon is dark, as metal needs it.
    c *= 1.0 - 0.45 * exp(-pow((r.y - 0.02) / (0.24 + rough), 2.0));
    // The window is a rectangle with rounded corners, and the wall around it is bright.
    float ahead = dot(r, LIGHT);
    vec2 pane = abs(vec2(dot(r, ACROSS), dot(r, cross(LIGHT, ACROSS)))) / vec2(0.36, 0.46);
    float edge = pow(pane.x * pane.x * pane.x * pane.x + pane.y * pane.y * pane.y * pane.y, 0.25);
    float blur = 0.16 + 2.0 * rough;
    c += vec3(0.95, 0.90, 0.82) * step(0.0, ahead) * smoothstep(1.0 + blur, 1.0 - blur, edge);
    c += vec3(0.34, 0.31, 0.27) * pow(max(ahead, 0.0), 3.0);
    c += vec3(0.42, 0.37, 0.31) * smoothstep(0.60 - rough, 1.0, dot(r, LAMP));
    return c;
  }

  /**
   * The normal of the sphere, tilted by the length of g towards the direction on it whose slopes
   * across and up the pixels, along dx and dy, are as those of g.
   */
  vec3 tilted(vec3 n, vec2 g, vec3 dx, vec3 dy) {
    float a = dot(dx, dx);
    float b = dot(dy, dy);
    float c = dot(dx, dy);
    vec3 way = (b * g.x - c * g.y) * dx + (a * g.y - c * g.x) * dy;
    return normalize(n + way * length(g) / max(length(way), 1e-20));
  }

  vec3 enamelAt(float t) {
    float u = fract(t / 8.0) * 8.0;
    int i = int(floor(u)) % 8;
    return mix(uEnamel[i], uEnamel[(i + 1) % 8], smoothstep(0.15, 0.85, fract(u)));
  }

  /** The colour at a slope from the line of sight, and how much of the pixel the ball covers. */
  vec4 jewel(vec2 slope, out bool fine) {
    fine = false;
    float pixel = 1.0 / uScale;
    vec3 d = vec3(slope, -1.0);
    float dd = dot(d, d);
    float middle = EYE / dd;
    vec3 nearest = vec3(0.0, 0.0, EYE) + middle * d;
    float miss = length(nearest);
    float outside = (miss - 1.0) / (pixel * EYE * inversesqrt(dd));
    if (outside > 0.5) return vec4(0.0);
    float t = middle - sqrt(max(1.0 - miss * miss, 0.0) / dd);
    vec3 n = normalize(vec3(0.0, 0.0, EYE) + t * d);
    float facing = min(dot(n, d), -0.02);
    vec3 dx = pixel * t * (vec3(1.0, 0.0, 0.0) - d * n.x / facing);
    vec3 dy = pixel * t * (vec3(0.0, 1.0, 0.0) - d * n.y / facing);
    float a = dot(dx, dx);
    float b = dot(dy, dy);
    float c = dot(dx, dy);
    float widest = sqrt(0.5 * (a + b) + sqrt(0.25 * (a - b) * (a - b) + c * c));

    vec4 x = uPlace * vec4(1.0, n);
    vec4 tx = uPlace * vec4(0.0, dx);
    vec4 ty = uPlace * vec4(0.0, dy);
    vec4 eye = uPlace[0];
    float side = uParity;
    float folds = 0.0;
    bool found = false;
    float size = 0.0;          // pixels in the inradius of the panel
    for (int k = 0; k < FOLDS; k++) {
      size = uInradius * dot(uCentre, x) / widest;
      vec4 v = x + uMissing;
      float m = least(v);
      if (m >= 0.0) {
        found = true;
        break;
      }
      if (size < 0.2) break;
      vec4 wall = placeOf(v, m);
      vec4 mirror = 2.0 * (uGram * wall);
      x -= m * mirror;
      tx -= dot(tx, wall) * mirror;
      ty -= dot(ty, wall) * mirror;
      eye -= dot(eye, wall) * mirror;
      side = -side;
      folds += 1.0;
    }

    vec3 e = normalize(vec3(0.0, 0.0, EYE) - n);
    vec3 colour = vec3(0.0);
    vec3 normal = n;
    float wire = 1.0;
    float rough = 0.0;
    if (found) {
      // The nearest wire, and the way to it over the sphere.
      vec4 run = max(sqrt(tx * tx + ty * ty), vec4(1e-9));
      vec4 px = x / run + uMissing;
      float near = least(px);
      vec4 which = placeOf(px, near);
      vec2 across = vec2(dot(tx, which), dot(ty, which)) / dot(run, which);
      float gap = near + least(px + FAR * which);
      fine = gap < 4.2 && size > 0.45;
      // Wires as wide as the panel lets them be; what is finer than a pixel is gold leaf.
      float w = min(uDpr * clamp(0.42 + 0.045 * size / uDpr, 0.5, 1.7), 0.34 * gap);
      wire = mix(1.0, line(near, w), smoothstep(0.6, 2.4, gap) * smoothstep(0.25, 1.2, size));

      // The dome (Σ q⁻²)^(−1/2) over the panel, and its slope.
      float h = dot(uCentre, x);
      vec4 q = max(x / h, vec4(1e-6)) + uMissing;
      vec4 qx = (tx - x * dot(uCentre, tx) / h) / h;
      vec4 qy = (ty - x * dot(uCentre, ty) / h) / h;
      vec4 inverse_ = 1.0 / q;
      float sum = dot(inverse_ * inverse_, vec4(1.0));
      float dome = inversesqrt(sum);
      vec4 cube = inverse_ * inverse_ * inverse_ * dome * dome * dome;
      vec2 climb = vec2(dot(cube, qx), dot(cube, qy));
      float high = clamp(dome / uCrown, 0.0, 1.0);

      // From slopes per pixel to directions on the sphere.
      vec2 up = climb / max(length(climb), 1e-12);
      float relief = smoothstep(2.0, 9.0, size);
      vec2 tilt = -up * 0.42 * pow(1.0 - high, 1.6) * relief;
      float drawn = smoothstep(3.0, 8.0, gap) * smoothstep(1.0, 3.5, size);
      vec2 round_ = across * clamp(near / w, 0.0, 1.0) * 0.8 * drawn;
      rough = 0.35 * drawn / max(w, 0.5);
      // Rays engraved in the ground beneath the enamel, about the middle of the panel.
      vec4 part = placeOf(step(vec4(1e-9), uInside * x), 1.0);
      vec2 at = vec2(dot(uRoundA * x, part), dot(uRoundB * x, part));
      vec2 atX = vec2(dot(uRoundA * tx, part), dot(uRoundB * tx, part));
      vec2 atY = vec2(dot(uRoundA * ty, part), dot(uRoundB * ty, part));
      vec2 sweep = vec2(at.x * atX.y - at.y * atX.x, at.x * atY.y - at.y * atY.x)
        / max(dot(at, at), 1e-20);
      // As many as there is room for: where they spread they divide, one set fading into the next.
      float turns = uDpr * RAYS * length(sweep) / 6.2832;
      float octave = clamp(log2(0.085 / max(turns, 1e-9)), 0.0, 9.0);
      float rays = RAYS * exp2(floor(octave));
      float angle = atan(at.y, at.x);
      vec2 wave = mix(vec2(cos(rays * angle), sin(rays * angle)),
                      vec2(cos(2.0 * rays * angle), sin(2.0 * rays * angle)),
                      smoothstep(0.2, 0.8, fract(octave)));
      float cut = uEngraved * smoothstep(0.24, 0.10, turns)
        * smoothstep(12.0 * uDpr, 34.0 * uDpr, size);
      vec2 over = sweep / max(length(sweep), 1e-12);
      normal = tilted(n, round_, dx, dy);
      vec3 glaze = tilted(n, tilt, dx, dy);

      float shade = uScheme.x > 0.0 ? uScheme.x * acosh(max(dot(uCentre, eye), 1.0)) : uScheme.y * folds;
      vec3 base = enamelAt(shade) * (1.0 + 0.07 * side);
      float sun = max(dot(glaze, LIGHT), 0.0);
      float soft = 0.5 + 0.5 * dot(n, LIGHT);
      float glow = mix(0.55, 1.12, sqrt(high));
      colour = base * glow * (0.20 + 0.34 * soft * soft + 0.58 * sun);
      colour *= 1.0 + cut * (0.10 * wave.x + 0.26 * wave.y * dot(over, vec2(-0.59, 0.81)));
      float fresnel = 0.035 + 0.5 * pow(1.0 - clamp(dot(glaze, e), 0.0, 1.0), 5.0);
      colour += fresnel * room(reflect(-e, glaze), 0.02);
      colour += 0.55 * pow(max(dot(glaze, normalize(LIGHT + e)), 0.0), 190.0);
      // The wire stands over the enamel, which is darker beside it.
      colour *= 1.0 - 0.45 * exp(-max(near - w, 0.0) / max(0.10 * size, 1.0)) * smoothstep(1.5, 6.0, size);
    }
    float lit = max(dot(normal, LIGHT), 0.0);
    float shine = 1.0 / (1.0 / 70.0 + 2.0 * rough * rough);
    vec3 gold = GOLD * (0.12 + 0.26 * lit + 0.86 * room(reflect(-e, normal), rough));
    gold += vec3(1.0, 0.93, 0.75) * 0.5 * pow(max(dot(normal, normalize(LIGHT + e)), 0.0), shine);
    colour = mix(colour, gold, wire);
    return vec4(min(colour, vec3(1.0)), clamp(0.5 - outside, 0.0, 1.0));
  }

  void main() {
    vec2 slope = (gl_FragCoord.xy - uMiddle) / uScale;
    bool fine;
    vec4 colour = jewel(slope, fine);
    if (fine) {
      // Wires a few pixels apart: three more samples, round the first.
      bool ignore;
      vec4 sum = colour + jewel(slope + vec2(0.36, 0.10) / uScale, ignore)
        + jewel(slope + vec2(-0.27, 0.26) / uScale, ignore)
        + jewel(slope + vec2(-0.09, -0.36) / uScale, ignore);
      colour = vec4(0.25 * sum.rgb, colour.a);
    }
    if (colour.a <= 0.0) discard;
    gl_FragColor = colour;
  }
`;

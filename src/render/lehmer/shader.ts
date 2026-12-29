/** The most points blown up, and the most planes of a cycle. */
export const POINTS = 19;
export const PLANES = 15;

const HEAD = /* glsl */ `
  precision highp float;
  precision highp int;
  uniform int uPlanes, uSteps;
  /**
   * The step from each plane, f(x, y) = (a + c y, b + d y/x), as (a, b, c, d); and the step to it, taken
   * back, as (a, b, 1/c, 1/d) of the one that leads there.
   */
  uniform vec4 uAhead[${PLANES}], uBack[${PLANES}];

  /** f = A s with s(x, y, z) = (yz, xz, xy): this is A, up to a factor, and the next its inverse. */
  vec3 ahead(vec3 s, vec4 f) {
    return vec3(f.x * s.y + f.z * s.z, f.w * s.x + f.y * s.y, s.y);
  }
  vec3 back(vec3 p, vec4 f) {
    return vec3((p.y - f.y * p.z) * f.w, p.z, (p.x - f.x * p.z) * f.z);
  }

  /** The ink: the middle of the drop and its radius, 0 for none. */
  uniform vec4 uInk;
  const vec3 INK = vec3(1.0, 0.13, 0.27), GLEAM = vec3(1.0, 0.62, 0.66);
  const float RINGS = 6.0;

  /**
   * The light of the ink in a pixel, and how much it covers, where u and v are the ways of p to the
   * next pixels. The drop has rings, to be followed as they are drawn out, a bright rim and a faint
   * halo; each is the mean over the pixel, but threads finer than it shine more than they would.
   */
  vec4 stain(vec3 p, vec3 u, vec3 v) {
    float d = max(length(cross(p, uInk.xyz)), 1e-6);
    float slope = abs(dot(p, uInk.xyz)) / d * length(vec2(dot(u, uInk.xyz), dot(v, uInk.xyz)));
    float x = d / uInk.w, wide = max(slope / uInk.w, 0.07);
    float share = clamp((min(x + 0.5 * wide, 1.0) - max(x - 0.5 * wide, -1.0)) / wide, 0.0, 1.0);
    float blur = min(RINGS * wide, 1.0) * 3.14159;
    float ring = 0.5 + 0.5 * cos(6.28318 * RINGS * x) * sin(blur) / blur;
    float rim = exp(-pow((x - 0.95) / 0.06, 2.0));
    float thread = smoothstep(0.2, 1.5, wide);
    ring *= ring * ring * ring;
    vec3 light = INK * (0.05 + 0.3 * x * x * x + 0.35 * ring) + GLEAM * (0.22 * ring + 0.35 * rim);
    float thin = pow(share, 0.4);
    light = mix(light, 1.1 * INK + 0.35 * GLEAM, thread) * thin;
    float halo = exp(-3.5 * max(x - 1.0, 0.0)) * min(1.0, 1.0 / wide);
    return vec4(light + 0.12 * halo * INK, mix(0.45, 1.0, thread) * thin);
  }

  /**
   * Follows a point of a plane along f (way 1) or its inverse (way -1), with a disc round it that
   * becomes an ellipse. Returns the greatest log(r/2 + 1/(2r)) for its length over its width r, early
   * on and to the end. Adds the ink that is at the point after some steps, and after the next, which
   * weigh share.x and share.y: found by taking as many steps back.
   */
  vec2 follow(vec3 p, int plane, int way, float pixel, int steps, vec2 share, inout vec4 ink) {
    vec3 u = normalize(cross(p, vec3(0.3, 0.8, 0.52))) * pixel;
    vec3 v = cross(p, u);
    float size = dot(u, u) + dot(v, v), drawn = 1.0, most = 1.0, early = 1.0;
    int inked = uInk.w > 0.0 ? max(-way * steps, -way * (steps + 1)) : 0;
    int last = max(uSteps, inked), soon = (5 * uSteps + 11) / 12;
    for (int i = 0; i <= last; i++) {
      // Where no step is taken both ways meet: one of them will do.
      if (uInk.w > 0.0 && (i > 0 || way < 0)) {
        int from = -way * i;
        float now = from == steps ? share.x : from == steps + 1 ? share.y : 0.0;
        if (now > 0.0) ink += now * stain(p, u, v);
      }
      if (size > 1.0 && i >= inked) break;

      vec4 f = way > 0 ? uAhead[plane] : uBack[plane];
      plane += way;
      if (plane == uPlanes) plane = 0;
      if (plane < 0) plane = uPlanes - 1;
      if (way < 0) { p = back(p, f); u = back(u, f); v = back(v, f); }
      // On a line that is crushed to a point all digits would be lost: move the start of the way by
      // a part of a pixel, so that each coordinate is clear of 0.
      vec3 off = abs(p);
      if (min(off.x, min(off.y, off.z)) < 0.05) {
        vec3 slope = max(u * u + v * v, 1e-30);
        vec3 lack = max(sqrt(slope * min(0.09, 3.6e-5 / size)) - off, 0.0) / slope;
        lack *= mix(vec3(-1.0), vec3(1.0), greaterThanEqual(p, vec3(0.0)));
        p += u * dot(u, lack) + v * dot(v, lack);
      }
      float area = abs(p.x * p.y * p.z * f.z * f.w);
      vec3 a = p.yzx, b = p.zxy;
      p = a * b;
      u = u.yzx * b + a * u.zxy;
      v = v.yzx * b + a * v.zxy;
      if (way > 0) { p = ahead(p, f); u = ahead(u, f); v = ahead(v, f); }
      float shrink = inversesqrt(dot(p, p));
      p *= shrink;
      u = (u - p * dot(p, u)) * shrink;
      v = (v - p * dot(p, v)) * shrink;
      float grown = dot(u, u) + dot(v, v);
      float ratio = grown / (size * area * shrink * shrink * shrink);
      // What is finer than a pixel fades out.
      if (size > 0.0064) ratio = mix(ratio, 1.0, smoothstep(0.08, 0.8, sqrt(size)));
      if (i < uSteps) most = max(most, drawn *= ratio);
      if (i < soon) early = most;
      size = grown;
    }
    return min(log(vec2(early, most)), 60.0);
  }
`;

/** How far discs are drawn out, and the square: their means over all planes set the exposure. */
export const measureShader = /* glsl */ `
  ${HEAD}
  uniform float uSide;
  layout(location = 0) out vec4 result;
  layout(location = 1) out vec4 square;

  void main() {
    vec2 at = gl_FragCoord.xy / uSide;
    float r = sqrt(1.0 - at.y * at.y), turn = 6.2831853 * at.x;
    vec3 p = vec3(r * cos(turn), r * sin(turn), at.y);
    int plane = int(gl_FragCoord.x) % uPlanes;
    vec4 none = vec4(0.0);
    result = vec4(follow(p, plane, 1, 0.00125, 0, vec2(0.0), none),
                  follow(p, plane, -1, 0.00125, 0, vec2(0.0), none)) / 32.0;
    square = result * result;
  }
`;

export const lightShader = /* glsl */ `
  ${HEAD}
  uniform sampler2D uMean, uSquare;
  uniform mat3 uTurn;
  /** The middle of the globe and its radius in pixels, and the unit for stars and lines. */
  uniform vec3 uGlobe;
  uniform float uUnit;
  uniform vec2 uJitter;
  /**
   * The step shown, the way to the next one, the numbers of their planes, and how far the light is
   * dimmed for the ink.
   */
  uniform int uStep;
  uniform int uPlane[2];
  uniform float uPart, uDim;
  /** The points of two planes, that of the step and the next, and their cubics. */
  uniform int uPoints;
  uniform vec3 uPoint[${2 * POINTS}];
  uniform mat3 uCubic[2];
  uniform bool uCurve;
  out vec4 result;

  const vec3 GOLD = vec3(1.0, 0.50, 0.14), BLUE = vec3(0.10, 0.36, 1.0);

  vec3 star(vec3 p, vec3 at, float pixel) {
    vec3 aside = cross(p, at) / (pixel * uUnit);
    float d = dot(aside, aside);
    return vec3(1.0, 0.95, 0.88) * (3.0 * exp(-d / 5.0) + 0.5 / (1.0 + d / 12.0));
  }

  /** The cubic v^3 = u^2 w, a fine line of even width. */
  float curve(vec3 p, mat3 to, float pixel) {
    vec3 q = to * p;
    vec3 slope = vec3(-2.0 * q.x * q.z, 3.0 * q.y * q.y, -q.x * q.x) * to;
    slope -= p * dot(p, slope);
    float d = abs(q.y * q.y * q.y - q.x * q.x * q.z) / max(length(slope), 1e-12) / (pixel * uUnit);
    return exp(-d * d / 0.9);
  }

  /** The light of a plane: which is 0 for that of the step shown, 1 for that of the next. */
  vec3 light(vec3 p, int which, vec2 share, float pixel) {
    int steps = uStep + which;
    int plane = uPlane[which];
    vec4 ink = vec4(0.0);
    vec4 drawn = vec4(follow(p, plane, 1, pixel, steps, share, ink),
                      follow(p, plane, -1, pixel, steps, share, ink));
    vec4 mean = textureLod(uMean, vec2(0.5), 20.0);
    vec4 spread = sqrt(max(textureLod(uSquare, vec2(0.5), 20.0) - mean * mean, 1e-6));
    vec4 x = clamp(0.27 + 0.25 * (drawn / 32.0 - mean) / spread, 0.0, 1.2);
    vec4 y = x * x * x;
    vec3 colour = GOLD * (0.75 * y.x + 0.55 * y.y * x.y) + BLUE * (0.8 * y.z + 0.5 * y.w * x.w);
    colour += vec3(1.6, 1.44, 1.28) * y.x * y.z;
    if (uCurve) colour += vec3(0.55, 0.75, 0.7) * curve(p, uCubic[which], pixel);
    colour = colour * uDim * (1.0 - min(ink.a, 1.0)) + ink.rgb;
    for (int i = 0; i < uPoints; i++) colour += star(p, uPoint[which * ${POINTS} + i], pixel);
    return colour;
  }

  void main() {
    vec2 at = (gl_FragCoord.xy + uJitter - uGlobe.xy) / uGlobe.z;
    float r = dot(at, at);
    if (r >= 1.0) {
      result = vec4(0.0);
      return;
    }
    float z = sqrt(1.0 - r);
    vec3 p = vec3(at, z) * uTurn;
    // Towards the rim a pixel spans more and more of the globe.
    float pixel = 1.0 / (uGlobe.z * sqrt(max(z, 0.05)));
    vec3 colour = uPlanes == 1 || uPart == 0.0
      ? light(p, 0, vec2(1.0 - uPart, uPart), pixel)
      : mix(light(p, 0, vec2(1.0, 0.0), pixel), light(p, 1, vec2(1.0, 0.0), pixel), uPart);
    colour *= 0.35 + 0.65 * pow(1.0 - r, 0.3);
    colour += vec3(0.03, 0.055, 0.125) * pow(r, 9.0) + vec3(0.004, 0.005, 0.011);
    result = vec4(colour, 1.0);
  }
`;

/** From light to the colours of the screen, with a little noise against bands in the dark. */
export const developShader = /* glsl */ `
  precision highp float;
  uniform sampler2D uLight;
  out vec4 result;

  void main() {
    vec4 c = texelFetch(uLight, ivec2(gl_FragCoord.xy), 0);
    vec3 x = c.rgb;
    x = clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    float noise = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    result = vec4(pow(x, vec3(1.0 / 2.2)) + noise * c.a / 255.0, c.a);
  }
`;

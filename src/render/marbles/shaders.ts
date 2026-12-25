import { LAYER, NACRE } from '../pearls/nacre';

/**
 * Balls as impostors. Each instance is the ball κ|x|² − 2 n·x + λ = 0 with κλ = |n|² − 1, that is of
 * centre n/κ and radius 1/κ. In this form a ray meets it at the root of a quadratic that stays exact
 * as κ → 0, where the ball becomes a half-space: marbles can grow without bound.
 */
const BALL = /* glsl */ `
  precision highp float;
  precision highp sampler2D;

  uniform vec4 uGlobe;       // the sphere that disks are packed on: centre and radius
  uniform vec4 uCutAt;       // the corner cut open: its place, and the scale of the picture
  uniform float uCut;        // how far it is moved, in units of the unit ball; 1 for no cut
  const float KEPT = 0.17;   // balls this large stay
  #if defined(HOLLOW)
  const float LARGE = 1.3;
  #elif defined(PEARL)
  const float LARGE = 0.46;
  #else
  const float LARGE = 0.45;
  #endif

  struct Ball {
    float k;
    vec3 n;
    float l;
  };

  /** The share of its size that a ball keeps near the corner that is cut open. */
  float kept(vec3 centre, float radius, float always) {
    vec3 p = (centre - uCutAt.xyz) / uCutAt.w;
    float inside = min(p.x, min(p.y, p.z)) - uCut;
    float large = max(always, smoothstep(0.92 * KEPT, KEPT, radius / uCutAt.w));
    return max(1.0 - smoothstep(-0.008, 0.0, inside), large);
  }

  Ball shrunk(Ball b, float s) {
    return Ball(b.k / s, b.n / s, (b.l + (1.0 - s * s) / b.k) / s);
  }

  /**
   * Where the ray o + t d, |d| = 1, meets the surface: y is t, and x the discriminant, which is
   * 1 − (distance of the ray from the centre)²/r². A marble is met where the ray enters it, and a
   * hollow where it leaves the ball that was cut away.
   */
  vec2 meet(Ball b, vec3 o, vec3 d) {
    float half_ = b.k * dot(o, d) - dot(b.n, d);
    float power = b.k * dot(o, o) - 2.0 * dot(b.n, o) + b.l;
    float disc = half_ * half_ - b.k * power;
    float root = sqrt(max(disc, 0.0));
    #ifdef HOLLOW
    return vec2(disc, (root - half_) / b.k);
    #else
    return vec2(disc, power / (root - half_));
    #endif
  }

  /** The outward normal of the solid: of the marbles, or of what the hollows leave. */
  vec3 normalOf(Ball b, vec3 x) {
    vec3 n = normalize(b.k * x - b.n);
    #ifdef HOLLOW
    return -n;
    #else
    return n;
    #endif
  }

  #ifdef LAYERED
  ${LAYER}
  #endif
`;

/** The balls of an orbit, moved by a Möbius map, or of a lattice, cut by a moving space. */
const INSTANCE = /* glsl */ `
  #ifdef LATTICE
  attribute vec3 centre;
  attribute vec2 offset;
  attribute float shell;
  uniform mat4 uPlace;       // rotation and shift
  uniform float uSize;       // units of the lattice to those of the picture
  uniform float uSlide;
  uniform float uRadius;
  uniform float uExtent;     // of the cluster, in units of the lattice
  uniform vec3 uCentral;
  #else
  attribute vec4 ball;
  attribute vec2 more;       // the fifth coordinate, and the kind of the ball
  uniform mat4 uMapA;        // the 5 × 5 matrix: its upper left part, last column and last row
  uniform vec4 uMapB;
  uniform vec4 uMapC;
  uniform float uMapD;
  uniform float uByKind;
  uniform vec3 uKind[5];
  uniform float uSwell;      // of pearls: what their null vectors are multiplied by
  uniform vec3 uCorner[2];   // of a pearl and the one within: the points beyond which they are cut
  uniform vec3 uInner;
  #endif
  uniform vec3 uRamp[5];

  vec3 ramp(float t) {
    t = clamp(t, 0.0, 1.0) * 4.0;
    int i = int(min(t, 3.0));
    return mix(uRamp[i], uRamp[i + 1], t - float(i));
  }

  /** The ball of this instance; false if it is not drawn. */
  bool instance(out Ball b, out vec3 colour, out vec3 origin) {
    #ifdef LATTICE
    float square = uRadius * uRadius - offset.x + (2.0 * offset.y - uSlide) * uSlide;
    if (square <= 1e-6) return false;
    float r = sqrt(square) * uSize;
    vec3 c = (uPlace * vec4(centre * uSize, 1.0)).xyz;
    // From coral for those that touch the central ball to blue for the furthest.
    float away = (sqrt(2.0 * shell) - 1.4142) / max(uExtent - 1.4142, 1.0);
    colour = shell < 0.5 ? uCentral : ramp(1.0 - away);
    origin = c;
    float s = kept(c, 0.0, shell < 1.5 ? 1.0 : 0.0);
    if (s < 0.02) return false;
    r *= s;
    b = Ball(1.0 / r, c / r, (dot(c, c) - r * r) / r);
    return true;
    #else
    #ifdef PEARL
    vec4 own = ball * uSwell;
    #else
    vec4 own = ball;
    #endif
    vec4 v = uMapA * own + uMapB * more.x;
    float last = dot(uMapC, own) + uMapD * more.x;
    b = Ball(v.x - last, v.yzw, v.x + last);
    origin = vec3(0.0);
    if (b.k < 1e-4) return false;
    float r = 1.0 / b.k;
    // From blue for the largest to coral for the small, by powers of the radius.
    #ifdef PEARL
    const float SMALL = 0.022;
    #else
    const float SMALL = 0.08;
    #endif
    colour = mix(ramp(log(r / LARGE) / log(SMALL)), uKind[int(more.y)], uByKind);
    #ifdef LAYERED
    colour = gl_InstanceID == 0 ? uRamp[0] : uInner;
    #endif
    #if !defined(HOLLOW) && !defined(LAYERED)
    float s = kept(b.n * r, r, 0.0) * (1.0 - smoothstep(1.6, 2.6, r / uCutAt.w));
    if (s < 0.02) return false;
    if (s < 1.0) b = shrunk(b, s);
    #endif
    return true;
    #endif
  }
`;

const EYE = /* glsl */ `
  uniform vec3 uEye;         // the camera, looking along −z
  uniform vec2 uFocal;       // cot of half the field of view, by width and height
  uniform vec2 uShift;       // where the axis of view meets the screen, in clip coordinates
  uniform vec2 uRange;       // near and far
  uniform float uPixel;      // the slope that a pixel spans
`;

const CORNERS = /* glsl */ `
  const vec2 CORNER[4] = vec2[4](vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(-1.0, 1.0), vec2(1.0, 1.0));
`;

/** From the camera: a square about the outline of the ball, a cone round the way to its centre. */
export const eyeVertex = /* glsl */ `
  ${BALL}
  ${EYE}
  ${CORNERS}
  ${INSTANCE}
  flat varying vec4 vBall;
  flat varying float vLast;
  flat varying vec4 vColour; // and the radius in pixels
  flat varying vec3 vOrigin;
  flat varying int vIndex;
  varying vec3 vRay;
  #ifdef LAYERED
  flat varying vec3 vCorner;
  flat varying vec3 vOuter;
  #endif

  void main() {
    Ball b;
    vec3 colour;
    vec3 origin;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    if (!instance(b, colour, origin)) return;
    vec3 w = b.n - b.k * uEye;  // towards the centre; the sine of the cone's angle is 1/|w|
    float size = length(w);
    #ifndef HOLLOW
    if (size <= 1.0005) return; // the camera is within the ball
    #endif
    vec3 u = w / size;
    float slope = 1.0 / sqrt(max(size * size - 1.0, 1e-6));
    float pixels = slope / uPixel;
    if (pixels < 0.3) return;
    vec2 corner = CORNER[gl_VertexID];
    vec3 ray;
    float outer = slope + 1.5 * uPixel;
    // The cone against the plane of the camera: a wide one is given the whole screen.
    if (-u.z < sin(atan(outer)) + 0.05) {
      ray = vec3((corner - uShift) / uFocal, -1.0);
    } else {
      vec3 x = normalize(cross(u, abs(u.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
      vec3 y = cross(x, u);
      ray = u + outer * (corner.x * x + corner.y * y);
    }
    vRay = ray;
    vBall = vec4(b.n, b.k);
    vLast = b.l;
    vColour = vec4(colour, pixels);
    vOrigin = origin;
    vIndex = gl_InstanceID;
    #ifdef LAYERED
    vCorner = uCorner[gl_InstanceID];
    vOuter = uCorner[0];
    #endif
    gl_Position = vec4(ray.xy * uFocal - uShift * ray.z, 0.0, -ray.z);
  }
`;

const DEPTH = /* glsl */ `
  float toDepth(float z) {
    // z is the distance along the axis of view.
    float ndc = (uRange.y + uRange.x - 2.0 * uRange.y * uRange.x / z) / (uRange.y - uRange.x);
    return 0.5 * ndc + 0.5;
  }

  float fromDepth(float d) {
    return 2.0 * uRange.y * uRange.x
      / (uRange.y + uRange.x - (2.0 * d - 1.0) * (uRange.y - uRange.x));
  }
`;

/** First pass: what is nearest, a hair smaller than it is, with its normal. */
export const nearestFragment = /* glsl */ `
  ${BALL}
  ${EYE}
  ${DEPTH}
  flat varying vec4 vBall;
  flat varying float vLast;
  flat varying vec4 vColour;
  varying vec3 vRay;
  #ifdef LAYERED
  flat varying vec3 vCorner;
  #endif

  void main() {
    Ball b = Ball(vBall.w, vBall.xyz, vLast);
    vec3 d = normalize(vRay);
    #ifdef LAYERED
    vec2 met = meetLayer(b.k, b.n, b.l, vCorner, uEye, d);
    if (met.y < 0.0 || met.x < uRange.x) discard;
    gl_FragColor = vec4(0.5 + 0.5 * layerNormal(b.k, b.n, met.y, uEye + met.x * d), 1.0);
    gl_FragDepth = toDepth(-met.x * d.z);
    return;
    #endif
    vec2 hit = meet(b, uEye, d);
    vec3 x = uEye + hit.y * d;
    #ifdef HOLLOW
    if (hit.x < 0.0 || length(x - uGlobe.xyz) > uGlobe.w - hit.y * uPixel) discard;
    #else
    float edge = min(1.2 / vColour.w, 1.0);
    if (hit.x < edge * (2.0 - edge) || hit.y < uRange.x) discard;
    #endif
    gl_FragColor = vec4(0.5 + 0.5 * normalOf(b, x), 1.0);
    gl_FragDepth = toDepth(-hit.y * d.z);
  }
`;

/** From the light, in parallel: the depth of what it falls on. */
export const lightVertex = /* glsl */ `
  ${BALL}
  ${CORNERS}
  ${INSTANCE}
  uniform mat3 uLight;       // rows: two directions across the light, and towards it
  uniform float uSpan;
  uniform float uTexel;      // the side of a texel of the map
  flat varying vec4 vBall;
  flat varying float vLast;
  varying vec2 vAt;
  #ifdef LAYERED
  flat varying vec3 vCorner;
  #endif

  void main() {
    Ball b;
    vec3 colour;
    vec3 origin;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    if (!instance(b, colour, origin)) return;
    float r = 1.0 / b.k;
    if (r < 1.5 * uTexel) return;
    vec2 c = (uLight * (b.n * r)).xy;
    vAt = c + r * 1.001 * CORNER[gl_VertexID];
    vBall = vec4(b.n, b.k);
    vLast = b.l;
    #ifdef LAYERED
    vCorner = uCorner[gl_InstanceID];
    #endif
    gl_Position = vec4(vAt / uSpan, 0.0, 1.0);
  }
`;

export const lightFragment = /* glsl */ `
  ${BALL}
  uniform mat3 uLight;
  uniform float uSpan;
  flat varying vec4 vBall;
  flat varying float vLast;
  varying vec2 vAt;
  #ifdef LAYERED
  flat varying vec3 vCorner;
  #endif

  void main() {
    vec3 across = vec3(vAt, 2.0 * uSpan) * uLight;
    vec3 down = -vec3(0.0, 0.0, 1.0) * uLight;
    #ifdef LAYERED
    vec2 met = meetLayer(vBall.w, vBall.xyz, vLast, vCorner, across, down);
    if (met.y < 0.0) discard;
    gl_FragColor = vec4(1.0);
    gl_FragDepth = clamp(met.x / (4.0 * uSpan), 0.0, 1.0);
    return;
    #endif
    vec2 hit = meet(Ball(vBall.w, vBall.xyz, vLast), across, down);
    if (hit.x < 0.0) discard;
    #ifdef HOLLOW
    if (length(across + hit.y * down - uGlobe.xyz) > uGlobe.w) discard;
    #endif
    gl_FragColor = vec4(1.0);
    gl_FragDepth = clamp(hit.y / (4.0 * uSpan), 0.0, 1.0);
  }
`;

export const screenVertex = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/** Ambient occlusion at half resolution: how much of the sky over a point its surroundings hide. */
export const occlusionFragment = /* glsl */ `
  precision highp float;
  precision highp sampler2D;
  ${EYE}
  ${DEPTH}
  uniform sampler2D uDepth;
  uniform sampler2D uNormal;
  uniform vec2 uFull;        // pixels of the first pass
  const float REACH = 0.16;
  const int TAPS = 20;

  vec3 placeAt(vec2 uv, float depth) {
    float z = fromDepth(depth);
    return uEye + vec3((2.0 * uv - 1.0 - uShift) / uFocal, -1.0) * z;
  }

  void main() {
    vec2 uv = gl_FragCoord.xy * 2.0 / uFull;
    float depth = texture2D(uDepth, uv).x;
    if (depth >= 1.0) {
      gl_FragColor = vec4(1.0, 99.0, 0.0, 1.0);
      return;
    }
    vec3 p = placeAt(uv, depth);
    vec3 n = normalize(texture2D(uNormal, uv).xyz * 2.0 - 1.0);
    float z = uEye.z - p.z;
    vec2 spread = 0.5 * uFocal * REACH / z;
    // The pattern turns over 4 × 4 pixels, which the blur then averages.
    ivec2 cell = ivec2(gl_FragCoord.xy) & 3;
    float turn = float((cell.x * 4 + cell.y * 7 + (cell.x ^ cell.y) * 3) & 15) / 16.0;
    float hidden = 0.0;
    for (int i = 0; i < TAPS; i++) {
      float a = 2.399963 * float(i) + 6.283185 * turn;
      float r = sqrt((float(i) + 0.35 + 0.3 * turn) / float(TAPS));
      vec2 at = uv + spread * r * vec2(cos(a), sin(a));
      float other = texture2D(uDepth, at).x;
      if (other >= 1.0) continue;
      vec3 to = placeAt(at, other) - p;
      float d = length(to) + 1e-6;
      hidden += max(0.0, dot(to, n) / d - 0.05) / (1.0 + (d * d) / (REACH * REACH));
    }
    gl_FragColor = vec4(max(0.0, 1.0 - 2.6 * hidden / float(TAPS)), z, 0.0, 1.0);
  }
`;

export const blurFragment = /* glsl */ `
  precision highp float;
  precision highp sampler2D;
  uniform sampler2D uOcclusion;

  void main() {
    ivec2 at = ivec2(gl_FragCoord.xy);
    vec2 here = texelFetch(uOcclusion, at, 0).xy;
    float sum = 0.0;
    float weight = 0.0;
    ivec2 last = textureSize(uOcclusion, 0) - 1;
    for (int i = -2; i < 2; i++) {
      for (int j = -2; j < 2; j++) {
        vec2 o = texelFetch(uOcclusion, clamp(at + ivec2(i, j), ivec2(0), last), 0).xy;
        float w = exp(-40.0 * abs(o.y - here.y));
        sum += w * o.x;
        weight += w;
      }
    }
    gl_FragColor = vec4(sum / max(weight, 1e-4), here.y, 0.0, 1.0);
  }
`;

/** The marbles: soft shadow, occlusion, a highlight and the engraved mirrors. */
export const marbleFragment = /* glsl */ `
  ${BALL}
  ${EYE}
  ${DEPTH}
  flat varying vec4 vBall;
  flat varying float vLast;
  flat varying vec4 vColour;
  flat varying vec3 vOrigin;
  flat varying int vIndex;
  varying vec3 vRay;
  uniform mat3 uLight;
  uniform float uSpan;
  uniform sampler2D uShadow;
  uniform float uTexel;
  uniform sampler2D uDepth;
  uniform sampler2D uOcclusion;
  uniform float uEngrave;
  #ifdef LATTICE
  uniform mat4 uPlace;
  uniform vec3 uMirror[9];
  uniform int uMirrors;
  #else
  uniform mat4 uBackA;       // the inverse of the map
  uniform vec4 uBackB;
  uniform vec4 uBackC;
  uniform float uBackD;
  uniform sampler2D uInverse; // the inverse of the word of each ball, 7 texels
  uniform vec4 uWall[5];     // covectors of the mirrors, and their fifth coordinates
  uniform float uWallLast[5];
  uniform int uWalls;
  uniform float uNode[5];    // the node of each kind of ball
  #endif
  #ifdef PEARL
  uniform vec4 uCuspNull[4]; // covectors: of the null vector of each kind of cusp …
  uniform vec4 uCuspDual[8]; // … and of a basis dual to the translations there, which are vectors
  uniform vec4 uCuspStep[8];
  ${NACRE}
  #endif
  #ifdef LAYERED
  flat varying vec3 vCorner;
  flat varying vec3 vOuter;  // the corner of the outer pearl
  uniform float uSwell;
  uniform vec3 uInner;       // the colour of the pearl within
  #endif

  /** Share of a line of the given half width (in pixels) at a distance of px pixels. */
  float line(float px, float width) {
    return 1.0 - smoothstep(width - 0.6, width + 0.6, px);
  }

  #ifdef LATTICE
  float engraving(vec3 x, vec3 n, float foot) {
    vec3 u = n * mat3(uPlace);
    float ink = 0.0;
    float width = clamp(0.006 * vColour.w, 0.7, 2.0);
    for (int i = 0; i < uMirrors; i++) {
      float s = dot(uMirror[i], u);
      // From the plane to the point along the surface, in pixels.
      float px = abs(s) / (vBall.w * foot);
      ink += (1.0 - ink) * line(px, width);
    }
    return ink;
  }
  #else
  /** A null vector or a difference of such, in five coordinates. */
  struct Five {
    vec4 a;
    float b;
  };

  float pair(int wall, Five x) {
    return dot(uWall[wall], x.a) + uWallLast[wall] * x.b;
  }

  /**
   * The mirrors that carry the ball to itself, as they cut its surface: the point goes back to
   * the ball of the fundamental weight, and is folded there towards the chamber. With it go two
   * tangent vectors, so that distances are in pixels, and the point at infinity, whose pairing
   * with a mirror is the curvature of its circle: those too small to see are left out.
   */
  float engraving(vec3 x, vec3 n, float foot) {
    vec3 a = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    vec3 b = cross(n, a);
    // The point as the null vector (1 + |x|², 2x, |x|² − 1)/2, with its derivatives.
    float xx = dot(x, x);
    Five p[4];
    p[0] = Five(vec4(0.5 * (1.0 + xx), x), 0.5 * (xx - 1.0));
    p[1] = Five(vec4(dot(x, a), a), dot(x, a));
    p[2] = Five(vec4(dot(x, b), b), dot(x, b));
    p[3] = Five(vec4(1.0, 0.0, 0.0, 0.0), 1.0);
    ivec2 at = ivec2((vIndex % 292) * 7, vIndex / 292);
    vec4 m[7];
    for (int i = 0; i < 7; i++) m[i] = texelFetch(uInverse, at + ivec2(i, 0), 0);
    int skip = int(m[6].y);
    for (int k = 0; k < 4; k++) {
      vec4 u = uBackA * p[k].a + uBackB * p[k].b;
      float v = dot(uBackC, p[k].a) + uBackD * p[k].b;
      p[k].a = vec4(
        dot(m[0], u) + m[1].x * v,
        dot(vec4(m[1].yzw, m[2].x), u) + m[2].y * v,
        dot(vec4(m[2].zw, m[3].xy), u) + m[3].z * v,
        dot(vec4(m[3].w, m[4].xyz), u) + m[4].w * v
      );
      p[k].b = dot(m[5], u) + m[6].x * v;
    }
    #ifdef PEARL
    // The translations along the horosphere bring the point near the chamber at once.
    int kind = int(m[6].z);
    float height = dot(uCuspNull[kind], p[0].a);
    // Lines are as wide as suits the tiles, whose unit has so many pixels: they never close up.
    float unit_ = abs(height) / foot;
    float tile = 0.021 * unit_;
    vec4 along = vec4(0.0);
    for (int i = 2 * kind; i < 2 * kind + 2; i++)
      along -= round(dot(uCuspDual[i], p[0].a) / height) * uCuspStep[i];
    vec4 flat_ = along * vec4(-1.0, 1.0, 1.0, 1.0);
    vec4 null_ = uCuspNull[kind] * vec4(-1.0, 1.0, 1.0, 1.0);
    for (int k = 0; k < 4; k++) {
      float s = dot(uCuspNull[kind], p[k].a);
      float t = dot(flat_, p[k].a) + 0.5 * dot(flat_, along) * s;
      p[k].a += s * along - t * null_;
    }
    #endif
    float ink = 0.0;
    for (int fold = 0; fold < 30; fold++) {
      float least = 0.0;
      int next = -1;
      // Near a cusp there is no end of folds: the mirrors fade before the count runs out.
      #ifdef PEARL
      float strength = 1.0;
      #else
      float strength = 1.0 - smoothstep(8.0, 30.0, float(fold));
      #endif
      for (int i = 0; i < uWalls; i++) {
        if (i == skip) continue;
        float s = pair(i, p[0]);
        float px = abs(s) / (max(length(vec2(pair(i, p[1]), pair(i, p[2]))), 1e-9) * foot);
        float circle = 1.0 / (abs(pair(i, p[3])) * foot + 1e-9);
        // A line finer than a pixel is drawn a pixel wide, and paler.
        float width = 0.006 * min(circle, vColour.w);
        #ifdef PEARL
        width = min(width, tile);
        #endif
        ink += (1.0 - ink) * strength * min(width / 0.7, 1.0) * line(px, clamp(width, 0.7, 2.0));
        if (s < least) {
          least = s;
          next = i;
        }
      }
      if (next < 0) break;
      // Reflect: x ↦ x − 2 (wall · x) n; the vector n is the covector with its first sign changed.
      vec4 n4 = uWall[next] * vec4(-1.0, 1.0, 1.0, 1.0);
      for (int k = 0; k < 4; k++) {
        float s = 2.0 * pair(next, p[k]);
        p[k].a -= s * n4;
        p[k].b -= s * uWallLast[next];
      }
    }
    #ifdef PEARL
    // Too fine to be told apart, they leave the tone that they add up to.
    ink = mix(0.32, ink, smoothstep(5.0, 16.0, unit_));
    #endif
    return ink;
  }
  #endif

  float occlusion(vec2 uv, float z) {
    // Of the four texels round the point, those at its own depth.
    vec2 size = vec2(textureSize(uOcclusion, 0));
    vec2 at = uv * size - 0.5;
    ivec2 base = ivec2(floor(at));
    vec2 f = at - vec2(base);
    float sum = 0.0;
    float weight = 1e-5;
    for (int i = 0; i < 4; i++) {
      ivec2 o = ivec2(i & 1, i >> 1);
      vec2 s = texelFetch(uOcclusion, clamp(base + o, ivec2(0), ivec2(size) - 1), 0).xy;
      float w = (o.x == 1 ? f.x : 1.0 - f.x) * (o.y == 1 ? f.y : 1.0 - f.y) + 0.02;
      w *= exp(-24.0 * abs(s.y - z));
      sum += w * s.x;
      weight += w;
    }
    return weight < 2e-5 ? 0.8 : sum / weight;
  }

  float shadow(vec3 x, vec3 n) {
    vec3 at = uLight * (x + (0.004 + 1.5 * uTexel) * n);
    float mine = (2.0 * uSpan - at.z) / (4.0 * uSpan);
    vec2 uv = 0.5 * at.xy / uSpan + 0.5;
    float turn = 6.283185 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float lit = 0.0;
    for (int i = 0; i < 12; i++) {
      float a = 2.399963 * float(i) + turn;
      vec2 o = 0.0045 * sqrt((float(i) + 0.5) / 12.0) * vec2(cos(a), sin(a));
      lit += step(mine - 0.0015 - 0.35 * uTexel, texture2D(uShadow, uv + o).x);
    }
    return lit / 12.0;
  }

  void main() {
    Ball b = Ball(vBall.w, vBall.xyz, vLast);
    vec3 d = normalize(vRay);
    vec2 hit = meet(b, uEye, d);
    #ifdef LAYERED
    vec2 met = meetLayer(b.k, b.n, b.l, vCorner, uEye, d);
    if (met.y < 0.0) discard;
    hit.y = met.x;
    #endif
    vec3 x = uEye + hit.y * d;
    // Pixels inside the outline: that of the marble, or the rim of the hollow on the globe.
    #ifdef HOLLOW
    if (hit.x < 0.0) discard;
    float inside = (uGlobe.w - length(x - uGlobe.xyz)) / (hit.y * uPixel);
    #else
    float inside = vColour.w * (1.0 - sqrt(max(1.0 - hit.x, 0.0)));
    #endif
    float cover = clamp(inside + 0.5, 0.0, 1.0) * min(1.0, vColour.w * vColour.w * 2.0);
    if (cover < 0.02 || hit.y < uRange.x) discard;
    float z = -hit.y * d.z;
    vec2 screen = 0.5 * ((d.xy / -d.z) * uFocal + uShift) + 0.5;
    vec3 n = normalOf(b, x);
    #ifdef LAYERED
    n = layerNormal(b.k, b.n, met.y, x);
    #endif
    float foot = hit.y * uPixel / max(-dot(n, d), 0.15);
    #ifdef LAYERED
    if (vIndex > 0) {
      // The pearl within comes out of the faces of the cut: how much of the pixel is clear of them?
      vec3 out_ = (x - vOuter) / (foot * sqrt(max(1.0 - n * n, 0.02)));
      cover *= clamp(min(out_.x, min(out_.y, out_.z)), 0.0, 1.0);
      if (cover < 0.02) discard;
    }
    #endif
    // Hidden by another ball: known from the first pass, so that only what is seen is shaded.
    float front = texture2D(uDepth, screen).x;
    if (front < 1.0 && z > fromDepth(front) + 0.002 + 2.0 * foot) discard;
    vec3 light = vec3(0.0, 0.0, 1.0) * uLight;

    float ao = occlusion(screen, z);
    float lit = max(dot(n, light), 0.0);
    if (lit > 0.0) lit *= shadow(x, n);
    float ink = uEngrave * smoothstep(9.0, 26.0, vColour.w);
    #ifdef LAYERED
    if (met.y < 2.5) ink = 0.0;
    #endif
    if (ink > 0.0) ink *= engraving(x, n, foot);

    #ifdef PEARL
    // Where a pearl turns away from the lamp the light fades by itself, not at an edge of its shadow.
    float turned = smoothstep(0.0, 0.2, dot(n, light));
    float seen = turned > 0.0 ? mix(1.0, shadow(x, n), turned) : 1.0;
    vec3 lustre = nacre(vColour.rgb, n, d, light, ao, seen, ink);
    #ifdef LAYERED
    if (met.y < 2.5) {
      // The rings are those of the null root itself, whatever the size of its pearl.
      vec4 rings = multipleAt(b.k, b.n, b.l, uGlobe, x) * uSwell;
      lustre = growth(vColour.rgb, uInner, rings, n, d, light, ao, seen, foot);
    }
    #endif
    gl_FragColor = vec4(shown(lustre), cover);
    gl_FragDepth = toDepth(z);
    return;
    #endif
    vec3 base = vColour.rgb * (1.0 - 0.62 * ink);
    vec3 half_ = normalize(light - d);
    float shine = lit > 0.0 ? pow(max(dot(n, half_), 0.0), 90.0) * step(0.02, lit) : 0.0;
    float rim = pow(1.0 - max(-dot(n, d), 0.0), 3.0);
    vec3 colour = base * (0.30 * ao * (0.75 + 0.25 * n.y) + 0.95 * lit * (0.45 + 0.55 * ao))
      + 0.5 * shine * (1.0 - 0.6 * ink) + 0.22 * rim * ao * vec3(0.4, 0.7, 1.0);
    gl_FragColor = vec4(pow(clamp(colour, 0.0, 1.0), vec3(0.85)), cover);
    gl_FragDepth = toDepth(z);
  }
`;

/** The picture on the screen: the last target holds colour, and how empty each pixel is. */
export const copyFragment = /* glsl */ `
  precision highp float;
  uniform sampler2D uPicture;

  void main() {
    vec4 c = texelFetch(uPicture, ivec2(gl_FragCoord.xy), 0);
    gl_FragColor = vec4(c.rgb, 1.0 - c.a);
  }
`;

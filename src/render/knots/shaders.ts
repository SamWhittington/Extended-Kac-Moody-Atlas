import { UNROLL } from '../sphere3/projection';
import { ROW } from './strands';

/** Sides of a strand. */
export const SIDES = 12;

/** The flow w^t for shaders, up to a positive factor: see math/flow.ts. */
const FLOW = /* glsl */ `
  uniform vec2 uTurns;      // whole turns per step in the two parts
  uniform int uKind;        // of the second part: 0 turns, 1 stretches, 2 shifts
  uniform float uRate;

  vec2 turned(vec2 z, float turns) {
    float a = 2.0 * PI * fract(turns);
    return mat2(cos(a), sin(a), -sin(a), cos(a)) * z;
  }

  // With turning = 0 the first part is left alone.
  vec4 flowed(vec4 p, float t, float turning) {
    vec2 a = turned(p.xy, turning * uTurns.x * t);
    vec2 b = p.zw;
    if (uKind == 0) b = turned(b, uTurns.y * t);
    if (uKind == 1) {
      float e = exp(-uRate * abs(t));
      a *= e;
      b *= t > 0.0 ? vec2(1.0, e * e) : vec2(e * e, 1.0);
    }
    if (uKind == 2) b.y += uRate * b.x * t;
    return normalize(vec4(a, b));
  }
`;

const HEAD = /* glsl */ `
  precision highp float;
  precision highp sampler2D;
  #define PI 3.141592653589793
`;

/**
 * Points moved on the 3-sphere, unrolled, and handed on in the space of the camera. Strands and
 * beads are round in the picture, and grow outwards as the picture does.
 */
const PLACE = /* glsl */ `
  uniform mat4 uTurn;       // of the 3-sphere
  uniform float uRadius;    // of a strand, in radians
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec4 vMore;       // time, thickness, tone, curve
  varying float vDeep;      // the distance from the centre, 0 to 1
  uniform float uPicked;    // the curve picked out, or -1
  ${UNROLL}

  /** The radius of a strand in the picture; next to the point that is torn it vanishes. */
  float thickness(vec4 p) {
    float d = away(p) / PI;
    return uRadius / PI * mix(0.75, 2.1, d) * smoothstep(0.03, 0.17, 1.0 - d);
  }

  void place(vec3 centre, vec3 normal, float r) {
    vec4 world = modelMatrix * vec4(centre + r * normal, 1.0);
    vPlace = world.xyz;
    vNormal = mat3(modelMatrix) * normal;
    vDeep = length(centre);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const strandVertex = /* glsl */ `
  ${HEAD}
  ${PLACE}
  uniform sampler2D uPoints;
  uniform sampler2D uPhases;
  flat varying vec4 vPhases; // where on the way from one root to the next beads sit on this curve

  vec4 texel(int s, int k) {
    return texelFetch(uPoints, ivec2((s % ${ROW}) * 4 + k, s / ${ROW}), 0);
  }

  void main() {
    int s = gl_VertexID / ${SIDES};
    float a = 2.0 * PI * float(gl_VertexID % ${SIDES}) / float(${SIDES});
    vec4 p = uTurn * texel(s, 0);
    vMore = texel(s, 3);
    vPhases = texelFetch(uPhases, ivec2(int(vMore.w), 0), 0);
    vec3 t = normalize(unrollVector(p, uTurn * texel(s, 2)));
    vec3 n = unrollVector(p, uTurn * texel(s, 1));
    n = normalize(n - dot(n, t) * t);
    place(unroll(p), cos(a) * n + sin(a) * cross(t, n), thickness(p) * vMore.y);
  }
`;

export const beadVertex = /* glsl */ `
  ${HEAD}
  ${PLACE}
  attribute vec4 at;
  attribute vec4 more;      // time, size in radii of a strand, tone, curve
  uniform float uHover;
  varying float vLit;

  void main() {
    vec4 p = uTurn * at;
    vMore = more;
    vLit = float(gl_InstanceID) == uHover ? 1.0 : 0.0;
    place(unroll(p), position, thickness(p) * more.y * (1.0 + 0.3 * vLit));
  }
`;

/** The lights that run from every root to the next of its orbit: squares that face the camera. */
export const lightVertex = /* glsl */ `
  ${HEAD}
  ${PLACE}
  ${FLOW}
  attribute vec4 at;
  attribute vec4 more;
  uniform float uTime;
  varying vec2 vCorner;

  void main() {
    vec4 p = uTurn * flowed(at, uTime, 1.0);
    vMore = more;
    vCorner = position.xy;
    vec4 world = modelMatrix * vec4(unroll(p), 1.0);
    float r = thickness(p) * min(more.y, 1.2);
    vec3 v = normalize(cameraPosition - world.xyz);
    vec3 x = normalize(cross(vec3(0.0, 1.0, 0.0), v));
    // In front of the strand that it lights.
    world.xyz += r * (1.2 * v + 5.0 * (position.x * x + position.y * cross(v, x)));
    vPlace = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
    // As the light leaves one root and comes to the next it hides behind the bead.
    vDeep = smoothstep(0.0, 0.12, uTime) * smoothstep(1.0, 0.88, uTime);
    if (uPicked >= 0.0 && abs(more.w - uPicked) > 0.5) vDeep *= 0.15;
  }
`;

export const lightFragment = /* glsl */ `
  ${HEAD}
  uniform vec3 uTone[64];
  varying vec3 vPlace;
  varying vec4 vMore;
  varying vec2 vCorner;
  varying float vDeep;

  void main() {
    float r = length(vCorner);
    if (r > 1.0) discard;
    vec3 tone = pow(uTone[int(vMore.z + 0.5)], vec3(1.0 / 2.2));
    float far = clamp((0.75 - vPlace.z) / 1.7, 0.0, 1.0);
    float halo = pow(1.0 - r, 2.5) * 0.42 * vDeep * mix(1.0, 0.25, far);
    gl_FragColor = vec4(halo * mix(tone, vec3(1.0), 0.25), 0.0);
  }
`;

/** The surface that a curve sweeps out when the first part alone is turned: a torus, if it closes. */
export const glassVertex = /* glsl */ `
  ${HEAD}
  ${PLACE}
  ${FLOW}
  attribute vec4 seed;
  attribute vec4 more;      // the times between which it is swept, tone, curve

  void main() {
    // position.x goes round the first part, position.y along the second.
    vec4 p = seed;
    p.xy = turned(p.xy, position.x);
    // Most happens near the time 0, in the middle: the squares are smaller there.
    float s = 2.0 * position.y - 1.0;
    float t = mix(more.x, more.y, 0.5 + 0.5 * (uKind == 2 ? s * s * s : s));
    p = uKind == 0 ? vec4(p.xy, turned(p.zw, position.y)) : flowed(p, t, 0.0);
    vec4 along = uKind == 0
      ? vec4(0.0, 0.0, -p.w, p.z)
      : uKind == 1 ? vec4(0.0, 0.0, p.z, -p.w) : vec4(0.0, 0.0, 0.0, p.z);
    along -= dot(along, p) * p;
    vec4 round_ = vec4(-p.y, p.x, 0.0, 0.0);
    vMore = more;
    vec4 q = uTurn * p;
    vec4 world = modelMatrix * vec4(unroll(q), 1.0);
    vPlace = world.xyz;
    vDeep = away(q) / PI;
    vNormal = mat3(modelMatrix) *
      cross(unrollVector(q, uTurn * round_), unrollVector(q, uTurn * along));
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const glassFragment = /* glsl */ `
  ${HEAD}
  uniform vec3 uTone[64];
  uniform float uEye;
  uniform float uGlass;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec4 vMore;
  varying float vDeep;

  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(vec3(0.0, 0.0, uEye) - vPlace);
    float facing = abs(dot(n, v));
    float rim = pow(1.0 - facing, 2.2);
    float shine = pow(max(abs(dot(n, normalize(v + vec3(-0.45, 0.66, 0.6)))), 0.0), 220.0);
    // Next to the point that is torn a surface is drawn out over the whole ball.
    float whole = smoothstep(0.97, 0.86, vDeep);
    vec3 tone = pow(uTone[int(vMore.z + 0.5)], vec3(1.0 / 2.2));
    float far = clamp((0.75 - vPlace.z) / 1.7, 0.0, 1.0);
    vec3 c = tone * (0.035 + 0.3 * rim) + 0.16 * shine;
    gl_FragColor = vec4(c * whole * uGlass * mix(1.0, 0.35, far), 0.0);
  }
`;

/** Between two points on either side of the tear a strand would run straight through the ball. */
const TORN = /* glsl */ `
  bool torn() {
    return length(vPlace) < vDeep - 0.1;
  }
`;

export const depthFragment = /* glsl */ `
  varying vec3 vPlace;
  varying float vDeep;
  ${TORN}
  void main() {
    if (torn()) discard;
    gl_FragColor = vec4(1.0);
  }
`;

/** Enamel under a studio light: a lamp with a soft shadow, the sky, and a window mirrored in it. */
const LIGHT = /* glsl */ `
  ${HEAD}
  precision highp sampler2DShadow;
  uniform sampler2DShadow uShadow;
  uniform mat4 uLamp;       // into the map of the shadows
  uniform vec3 uLight;
  uniform vec3 uTone[64];
  uniform float uEye;       // the distance of the camera
  uniform float uPicked;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying vec4 vMore;
  varying float vDeep;

  float shadow(vec3 x, vec3 n) {
    vec3 s = (uLamp * vec4(x + 0.012 * n, 1.0)).xyz;
    float lit = 0.0;
    for (int i = 0; i < 12; i++) {
      float r = sqrt((float(i) + 0.5) / 12.0) * 0.0042;
      float a = float(i) * 2.39996;
      lit += texture(uShadow, vec3(s.xy + r * vec2(cos(a), sin(a)), s.z));
    }
    return lit / 12.0;
  }

  vec3 toneOf(float tone) {
    return uTone[int(tone + 0.5)];
  }

  /** What a direction shows of the studio: a large window above on the left, and a dim room. */
  float studio(vec3 r) {
    vec2 w = vec2(dot(r, normalize(vec3(0.8, 0.0, 0.6))), dot(r, normalize(vec3(-0.28, 0.72, -0.4))));
    float front = smoothstep(0.1, 0.5, dot(r, uLight));
    return smoothstep(0.42, 0.26, abs(w.x)) * smoothstep(0.34, 0.2, abs(w.y)) * front;
  }

  vec3 shade(vec3 base, vec3 glow, float gloss) {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(vec3(0.0, 0.0, uEye) - vPlace);
    float facing = max(dot(n, v), 0.0);
    float lit = shadow(vPlace, n);
    float lamp = max(dot(n, uLight), 0.0) * lit;
    // Deep inside the ball less of the sky is seen.
    float open = mix(0.5, 1.0, smoothstep(0.1, 0.7, vDeep));
    vec3 sky = mix(vec3(0.13, 0.12, 0.17), vec3(0.42, 0.47, 0.58), 0.5 + 0.5 * n.y);
    vec3 c = base * (lamp * vec3(2.7, 2.6, 2.4) + sky * open);
    // The colour glows at the edge, as in glass that light has entered.
    float edge = pow(1.0 - facing, 3.0);
    c += edge * open * (0.55 * base + vec3(0.02, 0.025, 0.035)) * gloss;
    c += studio(reflect(-v, n)) * mix(0.25, 1.0, lit) * (0.16 + 0.5 * edge) * gloss;
    vec3 h = normalize(uLight + v);
    c += vec3(1.0, 0.96, 0.9) * lamp * gloss * 0.5 * pow(max(dot(n, h), 0.0), 70.0);
    c += glow;
    // What is further off sinks into the dark, and so does all but the curve picked out.
    float far = clamp((0.75 - vPlace.z) / 1.7, 0.0, 1.0);
    c *= mix(1.0, 0.2, far * far);
    if (uPicked >= 0.0 && abs(vMore.w - uPicked) > 0.5) c = mix(vec3(dot(c, vec3(0.3))), c, 0.45) * 0.3;
    c = c * (1.0 + 0.1 * c) / (1.0 + 0.55 * c);
    return pow(c, vec3(1.0 / 2.2));
  }
`;

export const strandFragment = /* glsl */ `
  ${LIGHT}
  ${TORN}
  uniform float uTime;
  uniform float uRunning;
  flat varying vec4 vPhases;

  /** The light that runs along the strand from every bead to the next, with a tail behind it. */
  float running() {
    vec4 behind = fract(uTime + vPhases - vMore.x);
    vec4 ahead = 1.0 - behind;
    vec4 glow = exp(-behind * behind * 800.0) + 0.45 * exp(-behind * 10.0) + exp(-ahead * ahead * 2400.0);
    glow *= step(-0.5, vPhases);
    return max(max(glow.x, glow.y), max(glow.z, glow.w)) * uRunning * vMore.y * vMore.y;
  }

  void main() {
    if (torn()) discard;
    vec3 tone = toneOf(vMore.z);
    float light = running();
    vec3 glow = light * (1.5 * tone + 1.7 * light * light * vec3(1.0, 0.97, 0.9));
    gl_FragColor = vec4(shade(tone, glow, 1.0), 1.0);
  }
`;

export const beadFragment = /* glsl */ `
  ${LIGHT}
  varying float vLit;

  void main() {
    vec3 base = mix(toneOf(vMore.z), vec3(0.95), 0.5 + 0.35 * vLit);
    gl_FragColor = vec4(shade(base, vec3(0.4 * vLit), 1.2), 1.0);
  }
`;

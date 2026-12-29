import { layout } from '../sphere3/projection';
import { STRAND_TEXEL } from '../sphere3/strands';
import { BEND, SHIFT, SIZE } from './setting';
import { ACROSS, DOWN, LAMPS } from './Studio';

/** The most colours that a set of tubes has. */
export const TONES = 32;

const HEAD = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp sampler2D;
  #define PI 3.141592653589793
`;

const float = (x: number) => x.toFixed(6);

const PLACE = /* glsl */ `
  centroid varying vec3 vPlace;
  centroid varying vec3 vNormal;

  void place(vec3 at, vec3 normal) {
    vec4 world = modelMatrix * vec4(at, 1.0);
    vPlace = world.xyz;
    vNormal = mat3(modelMatrix) * normal;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const tubeVertex = /* glsl */ `
  ${HEAD}
  ${layout(
    `tan(${float(BEND)} * d)`,
    `(${float(BEND)} / pow(cos(${float(BEND)} * d), 2.0))`,
    float(1 / SIZE),
  )}
  ${STRAND_TEXEL}
  ${PLACE}
  uniform mat4 uTurn;       // of the 3-sphere
  uniform int uSides;
  uniform float uRadius;
  uniform vec2 uSpan;       // the part of a curve that is drawn, by its length (radians)
  uniform float uCount;     // so many curves are drawn, the last one thinner
  uniform float uPicked;
  varying vec4 vMore;       // time, length, period, curve
  varying vec2 vTorn;       // the distances of the axis and of the surface from the centre

  void main() {
    int s = gl_VertexID / uSides;
    float a = 2.0 * PI * float(gl_VertexID % uSides) / float(uSides);
    vec4 p = uTurn * texel(s, 0);
    vMore = texel(s, 3);
    vec3 t = normalize(unrollVector(p, uTurn * texel(s, 2)));
    vec3 n = unrollVector(p, uTurn * texel(s, 1));
    n = normalize(n - dot(n, t) * t);
    vec3 centre = unroll(p);
    // As swell() in the setting; and tubes vanish at the point that is torn.
    float r = uRadius * pow(length(centre) / max(length(p.xyz), 1e-3), 0.4);
    r *= smoothstep(0.0, 0.3, PI - away(p));
    r *= clamp(uCount - vMore.w, 0.0, 1.0) * (vMore.w == uPicked ? 2.0 : 1.0);
    // Round ends.
    r *= sqrt(clamp(min(vMore.y - uSpan.x, uSpan.y - vMore.y) / 0.05, 0.0, 1.0));
    vec3 normal = cos(a) * n + sin(a) * cross(t, n);
    vTorn = vec2(length(centre), length(centre + r * normal));
    place(centre + r * normal - vec3(0.0, ${float(SHIFT)}, 0.0), normal);
  }
`;

/** A ball at a place of the picture. */
export const beadVertex = /* glsl */ `
  ${HEAD}
  ${PLACE}
  uniform vec4 uBead;       // its place and radius
  varying vec4 vMore;
  varying vec2 vTorn;

  void main() {
    vMore = vec4(0.0);
    vTorn = vec2(0.0);
    place(uBead.xyz + uBead.w * position, position);
  }
`;

/** Between two points on either side of the tear a tube would run straight through the ball. */
const TORN = /* glsl */ `
  varying vec2 vTorn;

  void tear() {
    if (vTorn.y < vTorn.x - 0.1) discard;
  }
`;

export const shadowFragment = /* glsl */ `
  ${TORN}
  void main() {
    tear();
    gl_FragColor = vec4(1.0);
  }
`;

/** Lacquer, or polished gold, in the light of the Studio. */
export const tubeFragment = /* glsl */ `
  ${HEAD}
  ${TORN}
  precision highp sampler2DShadow;
  uniform sampler2DShadow uShadow;
  uniform mat4 uLamp[${LAMPS.length}];
  uniform vec3 uTowards[${LAMPS.length}];
  uniform vec3 uLight[${LAMPS.length}];
  uniform int uCaster[${LAMPS.length}]; // the lamp whose shadows each has
  uniform vec3 uTone[${TONES}];
  uniform float uEye;       // the distance of the camera
  uniform float uTime;      // of the bead
  uniform float uTrail;     // how bright the tube is behind it
  uniform bool uMetal;
  centroid varying vec3 vPlace;
  centroid varying vec3 vNormal;
  varying vec4 vMore;

  /** How much of the light of lamp i comes to a point. */
  float lit(int i, vec3 x) {
    vec3 s = (uLamp[i] * vec4(x, 1.0)).xyz;
    vec2 cell = vec2(i % ${ACROSS}, i / ${ACROSS});
    float sum = 0.0;
    for (int k = 0; k < 8; k++) {
      float a = float(k) * 2.39996 + float(i);
      vec2 at = clamp(s.xy + 0.0045 * sqrt(float(k) + 0.5) * vec2(cos(a), sin(a)), 0.002, 0.998);
      sum += texture(uShadow, vec3((cell + at) / vec2(${ACROSS}, ${DOWN}), s.z));
    }
    return sum / 8.0;
  }

  /** A rectangular light towards l, of half the size given, seen in the direction d. */
  float box(vec3 d, vec3 l, vec3 up, vec2 size, float blur) {
    vec3 x = normalize(cross(up, l));
    float z = dot(d, l);
    vec2 q = abs(vec2(dot(d, x), dot(d, cross(l, x)))) / max(z, 1e-3) - size;
    return z > 0.0 ? smoothstep(blur, -blur, q.x) * smoothstep(blur, -blur, q.y) : 0.0;
  }

  /** What is seen of the studio: a dim room, and its lights as far as they are open. */
  vec3 studio(vec3 d, float blur, vec3 open) {
    vec3 room = mix(vec3(0.012, 0.010, 0.010), vec3(0.42, 0.40, 0.39), pow(0.5 + 0.5 * d.y, 3.0));
    float window = box(d, normalize(vec3(-0.45, 0.75, 0.55)), vec3(0, 0, 1), vec2(0.55, 0.28), blur);
    float cool = box(d, normalize(vec3(-0.95, -0.05, 0.15)), vec3(0, 1, 0), vec2(0.35, 0.8), blur);
    float warm = box(d, normalize(vec3(0.8, -0.45, -0.1)), vec3(0, 1, 0), vec2(0.35, 0.7), blur);
    return room * open.x + 9.0 * open.x * window * vec3(1.0, 0.95, 0.88)
      + 2.6 * open.y * cool * vec3(0.35, 0.6, 1.0) + 1.8 * open.z * warm * vec3(1.0, 0.5, 0.36);
  }

  vec3 filmic(vec3 x) {
    return clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }

  void main() {
    tear();
    vec3 n = normalize(vNormal);
    vec3 v = normalize(vec3(0.0, 0.0, uEye) - vPlace);
    float facing = max(dot(n, v), 0.0);
    vec3 light = vec3(0.0);
    float open[${LAMPS.length}];
    for (int i = 0; i < ${LAMPS.length}; i++) {
      open[i] = uCaster[i] == i ? lit(i, vPlace + 0.012 * n) : open[uCaster[i]];
      light += uLight[i] * max(dot(n, uTowards[i]), 0.0) * open[i];
    }
    vec3 clear = vec3(
      (open[0] + open[1] + open[2] + open[3] + open[4]) / 5.0,
      (open[5] + open[6]) / 2.0,
      (open[7] + open[8]) / 2.0
    );
    vec3 d = reflect(-v, n);
    float edge = pow(1.0 - facing, 5.0);
    vec3 seen = studio(d, uMetal ? 0.2 : 0.06, clear);
    vec3 base = uTone[int(vMore.w + 0.5)];
    float shine = 0.05 + 0.5 * edge;
    float behind = fract((uTime - vMore.x) / max(vMore.z, 1e-3)) * vMore.z;
    vec3 c = uMetal
      ? mix(base, vec3(1.0), edge) * (seen + 0.06 * light)
      : (1.0 - shine) * base * light + shine * seen;
    c += uTrail * exp(-2.5 * behind) * (1.3 * base + 0.08);
    // What is further off sinks into the dark.
    float far = clamp((1.0 - vPlace.z) / 2.4, 0.0, 1.0);
    c *= mix(1.25, 0.3, far * far);
    gl_FragColor = vec4(pow(filmic(c), vec3(1.0 / 2.2)), 1.0);
  }
`;

import { DISCS, LAMPS, ROOM } from './lights';

/** The maps of the shadows of the lamps lie side by side in one texture, so many to a row. */
export const ROW = 7;
/** Within this distance from its middle the whole picture is opaque. */
export const NEAR = 1.2;
/** Points of the loop that glows, for its light on the page. */
export const GLOW = 40;

const HEAD = /* glsl */ `
  precision highp float;
  precision highp int;
  #define PI 3.141592653589793
  #define NEAR ${NEAR.toFixed(2)}         // at this distance from the middle the page begins to fade …
  #define FAR 2.5           // … and here it is gone
  #define SPAN 1.5          // half the width of what the lamps light
  uniform vec4 uLamps[${3 * LAMPS}];
  uniform ivec2 uLit;       // how many of the lamps are lit, and how many of them are the room's

  /** A place in the map of lamp k, and how far it is from the lamp, all from 0 to 1. */
  vec3 mapped(vec3 p, int k) {
    vec3 s = vec3(
      dot(p, uLamps[3 * k].xyz), dot(p, uLamps[3 * k + 1].xyz), -dot(p, uLamps[3 * k + 2].xyz));
    s = 0.5 + 0.5 * s / SPAN;
    return vec3((s.xy + vec2(k % ${ROW}, k / ${ROW})) / ${ROW}.0, s.z);
  }
`;

/**
 * The 3-sphere is turned and projected from e4 onto space, which keeps all angles. An instance goes
 * to the camera or, one after another, to the maps of all the lamps.
 */
const PLACE = /* glsl */ `
  ${HEAD}
  uniform mat4 uTurn;       // of the 3-sphere
  uniform vec4 uFrame;      // the middle of the picture, and its scale
  uniform bool uToLamps;
  varying vec3 vPlace;
  varying vec3 vNormal;
  invariant gl_Position;    // the depth is drawn first, by itself

  vec3 project(vec4 q) {
    return uFrame.w * (q.xyz / (1.0 - q.w) - uFrame.xyz);
  }

  vec3 projectNormal(vec4 q, vec4 n) {
    return normalize(n.xyz * (1.0 - q.w) + q.xyz * n.w);
  }

  void place(vec3 p, vec3 n) {
    vPlace = mat3(modelMatrix) * p;
    vNormal = mat3(modelMatrix) * n;
    gl_Position = uToLamps
      ? vec4(2.0 * mapped(vPlace, gl_InstanceID % uLit.x) - 1.0, 1.0)
      : projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
  }
`;

export const pageVertex = /* glsl */ `
  ${PLACE}
  attribute vec4 point;
  attribute vec4 across;    // the normal of the page in the 3-sphere
  attribute float size;     // |f|
  attribute vec3 sheet;
  varying float vSize;

  vec4 onSheet(vec4 z) {
    vec2 c = cos(sheet.xy);
    vec2 s = sin(sheet.xy);
    z.yw *= sheet.z;
    return vec4(mat2(c.x, s.x, -s.x, c.x) * z.xy, mat2(c.y, s.y, -s.y, c.y) * z.zw);
  }

  void main() {
    vec4 q = uTurn * onSheet(point);
    vSize = size;
    place(project(q), projectNormal(q, uTurn * onSheet(across) * sheet.z));
  }
`;

/** A piece of a tube between two of the points of a curve. */
export const tubeVertex = /* glsl */ `
  ${PLACE}
  attribute vec4 before;
  attribute vec4 from;
  attribute vec4 normalFrom;
  attribute vec4 to;
  attribute vec4 normalTo;
  attribute vec4 after;
  attribute vec2 tone;
  uniform float uRadius[3];
  varying vec2 vTone;

  void main() {
    bool end = position.z > 0.5;
    vec4 q = uTurn * (end ? to : from);
    vec3 p = project(q);
    vec3 t = normalize(
      project(uTurn * (end ? after : to)) - project(uTurn * (end ? from : before)));
    vec3 n = projectNormal(q, uTurn * (end ? normalTo : normalFrom));
    n = normalize(n - dot(n, t) * t);
    vec3 aside = position.x * n + position.y * cross(t, n);
    vTone = tone;
    place(p + uRadius[int(tone.x + 0.5)] * aside, aside);
  }
`;

/** What is about to fade away casts less and less of a shadow. */
export const shadowFragment = /* glsl */ `
  ${HEAD}
  varying vec3 vPlace;
  void main() {
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if (length(vPlace) > mix(1.0, SPAN - 0.02, grain)) discard;
    gl_FragColor = vec4(1.0);
  }
`;

/**
 * What lies near is opaque. What lies far fades away towards infinity, and is drawn after it: first
 * the side of it that is turned away, then the one before.
 */
const FADE = /* glsl */ `
  uniform int uPart;        // 0 what is near, 1 and 2 the two sides of what is far
  uniform float uEye;       // the distance of the camera
  varying vec3 vPlace;
  varying vec3 vNormal;

  /** The distance from the middle; where the page would hide the picture it counts for more. */
  float distant() {
    float far = length(vPlace);
    return far * (1.0 + 0.6 * smoothstep(0.75, 0.95, vPlace.z / far) * smoothstep(1.0, 1.3, far));
  }

  /** How much is left of a place with the normal n, seen from v; nothing if it is of another part. */
  float left(vec3 n, vec3 v) {
    float far = distant();
    int part = far < NEAR ? 0 : dot(n, vPlace) * dot(n, v) < 0.0 ? 1 : 2;
    return part == uPart ? 1.0 - smoothstep(NEAR, FAR, far) : 0.0;
  }
`;

/** The depth alone of what is near, so that nothing is shaded that something else hides. */
export const depthFragment = /* glsl */ `
  ${HEAD}
  ${FADE}
  void main() {
    if (distant() >= NEAR) discard;
  }
`;

const vec3 = (x: number[]) => `vec3(${x.map((e) => e.toFixed(4)).join(', ')})`;

/** A studio: every lamp lights what its map of shadows leaves open to it. */
const LIGHT = /* glsl */ `
  ${HEAD}
  ${FADE}
  precision highp sampler2DShadow;
  uniform sampler2DShadow uMaps;
  float turned;             // how far the normal turns within a pixel
  vec3 face;                // across the triangle

  /** What a polished surface shows of the studio in the direction d, blurred over a pixel. */
  vec3 studio(vec3 d) {
    float blur = min(turned, 0.5);
    float height = 0.5 + 0.5 * d.y;
    vec3 c = mix(${vec3(ROOM.below)}, ${vec3(ROOM.above)}, height * height);
    ${DISCS.map(
      ({ at, edge, colour }) =>
        `c += ${vec3(colour)} * smoothstep(${edge[0] - 0.012} - blur, ${edge[1] + 0.004} + blur, dot(d, ${vec3(at.toArray())}));`,
    ).join('\n    ')}
    return c;
  }

  /**
   * The light on a surface with the normal n, with the bounce from what hides the room from it, and
   * how much of what it mirrors, in the direction r, lies open.
   */
  vec3 gather(vec3 n, vec3 r, vec3 bounce, out float open) {
    bool inside = length(vPlace) < SPAN - 0.04;
    vec3 light = vec3(0.0);
    vec2 clear = vec2(0.0);
    for (int k = 0; k < uLit.x; k++) {
      vec3 d = uLamps[3 * k + 2].xyz;
      float facing = dot(n, d);
      if (facing <= 0.0) continue;
      float lit = inside ? textureLod(uMaps, mapped(vPlace + 0.012 * n + 0.01 * d, k), 0.0) : 1.0;
      light += facing * lit * vec3(uLamps[3 * k].w, uLamps[3 * k + 1].w, uLamps[3 * k + 2].w);
      if (k >= uLit.x - uLit.y) light += facing * (1.0 - lit) * bounce;
      float near = max(dot(r, d), 0.0);
      near *= near;
      near *= near;
      clear += near * near * vec2(lit, 1.0);
    }
    open = clear.x / max(clear.y, 1e-4);
    return light / PI;
  }

  vec4 shown(vec3 c, float alpha) {
    c *= 1.05;
    c = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
    return alpha * vec4(pow(c, vec3(1.0 / 2.2)), 1.0);
  }
`;

/** What is not of the part is left out before the light on it is worked out. */
const shaded = (surface: string) => /* glsl */ `
  void main() {
    vec3 v = normalize(vec3(0.0, 0.0, uEye) - vPlace);
    vec3 n = normalize(vNormal);
    turned = length(fwidth(n));
    face = cross(dFdx(vPlace), dFdy(vPlace));
    float alpha = left(n, v);
    if (alpha > 0.0) gl_FragColor = shown(${surface}(n, v), alpha);
    else discard;
  }
`;

/** A glossy sheet, teal on one side and coral on the other, deeper towards its edge. */
export const pageFragment = /* glsl */ `
  ${LIGHT}
  uniform vec4 uGlow[${GLOW}];  // points of the loop that glows, and how brightly
  varying float vSize;

  /** The light of the loop on the page beside it. */
  float glow() {
    if (uGlow[0].w == 0.0) return 0.0;
    float near = 1e3;
    for (int k = 0; k < ${GLOW}; k++) {
      vec3 from = uGlow[k].xyz;
      vec3 along = uGlow[(k + 1) % ${GLOW}].xyz - from;
      vec3 p = vPlace - from;
      p -= clamp(dot(p, along) / dot(along, along), 0.0, 1.0) * along;
      near = min(near, dot(p, p));
    }
    return uGlow[0].w / (1.0 + near / 0.0009);
  }

  vec3 sheet(vec3 n, vec3 v) {
    // Which side is seen the triangle tells: at the rim the normal may already point away.
    bool teal = dot(n, face) * dot(face, v) > 0.0;
    if (!teal) n = -n;
    float inner = clamp(1.2 * vSize, 0.0, 1.0);
    vec3 base = teal
      ? mix(vec3(0.015, 0.13, 0.27), vec3(0.06, 0.53, 0.64), inner)
      : mix(vec3(0.34, 0.03, 0.05), vec3(0.90, 0.27, 0.16), inner);
    vec3 r = reflect(-v, n);
    float open;
    vec3 light = gather(n, r, 0.16 * base, open) + vec3(2.6, 2.1, 1.1) * glow();
    // The rim mirrors like glass; where it is thinner than a pixel it does so less.
    float facing = min(max(dot(n, v), 0.0) + turned, 1.0);
    float gloss = 0.05 + 0.95 * pow(1.0 - facing, 5.0);
    return mix(base * light, mix(0.3 * base, studio(r), open), gloss);
  }
  ${shaded('sheet')}
`;

/** Polished gold, a loop that glows, or a quiet one of porcelain. */
export const tubeFragment = /* glsl */ `
  ${LIGHT}
  uniform float uRun;
  varying vec2 vTone;

  vec3 tube(vec3 n, vec3 v) {
    // Lights run along a loop that glows, each with a tail behind it.
    if (abs(vTone.x - 1.0) < 0.1)
      return vec3(2.6, 2.1, 1.1) * mix(1.6, 0.42, sqrt(fract(uRun - 3.0 * vTone.y)))
        * (0.55 + 0.45 * max(dot(n, v), 0.0));
    vec3 r = reflect(-v, n);
    float open;
    vec3 light = gather(n, r, vec3(0.03), open);
    vec3 mirrored = mix(vec3(0.03, 0.06, 0.07), studio(r), open);
    return vTone.x < 1.0
      ? vec3(1.0, 0.70, 0.30) * (mirrored + 0.12 * light)
      : vec3(0.86, 0.82, 0.74) * light + 0.05 * mirrored;
  }
  ${shaded('tube')}
`;

/** The mean of the frames added up so far, or with one frame its share of the sum. */
export const frameFragment = /* glsl */ `
  precision highp float;
  uniform sampler2D uFrames;
  uniform float uShare;
  out vec4 colour;
  void main() {
    colour = uShare * texelFetch(uFrames, ivec2(gl_FragCoord.xy), 0);
  }
`;

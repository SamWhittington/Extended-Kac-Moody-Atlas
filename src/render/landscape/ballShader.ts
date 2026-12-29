import { groundChunk } from './ground';
import { metalChunk } from './metal';

/** A rectangle of the picture, in clip coordinates. */
export const patchVertex = /* glsl */ `
  uniform vec4 uPatch;
  void main() {
    gl_Position = vec4(mix(uPatch.xy, uPatch.zw, 0.5 * position.xy + 0.5), 0.0, 1.0);
  }
`;

/** A lacquered ball on the ground, hidden by the ridges before it, with its shadow and its image. */
export const ballShader = /* glsl */ `
  precision highp float;
  ${groundChunk}
  ${metalChunk}
  uniform vec4 uBall;         // its centre and radius

  const vec3 RED = vec3(0.86, 0.045, 0.02);

  /** How a ray passes the ball: the way to the point nearest its centre, and the distance there. */
  vec2 passing(vec3 from, vec3 ray) {
    vec3 to = uBall.xyz - from;
    float along = dot(to, ray);
    return vec2(along, length(to - along * ray));
  }

  vec3 lacquer(vec3 at, vec3 ray, Folded place) {
    vec3 n = (at - uBall.xyz) / uBall.w;
    vec3 out_ = reflect(ray, n);
    Spot s;
    vec3 seen = follow(place, at, out_, wayOut(at, out_), s) ? polished(s, -out_) : light(out_);
    float day = 0.35 + 0.65 * max(0.0, dot(n, normalize(vec3(0.5, -0.55, 0.85))));
    return RED * day * 1.5 + (0.05 + 0.95 * pow(1.0 - max(0.0, dot(n, -ray)), 5.0)) * seen;
  }

  /** What the ball does to the ground: colour and share of its image, or of its shadow. */
  vec4 onGround(Spot s, vec3 ray) {
    vec3 to = uBall.xyz - s.at;
    float d = length(to) / uBall.w;
    float near = smoothstep(4.5, 2.5, d);
    float dark = 0.85 * near * max(0.0, dot(s.normal, normalize(to))) * min(1.0, 1.0 / (d * d));
    vec2 pass = passing(s.at, reflect(ray, s.normal));
    float image = pass.x > 0.0 ? 0.8 * near * smoothstep(1.0, 0.9, pass.y / uBall.w) : 0.0;
    return vec4(shown(tint(s.depth) * RED) * image, mix(dark, 1.0, image));
  }

  void main() {
    vec3 q = entry((gl_FragCoord.xy - uCentre) / uScale);
    vec3 ray = -towardsEye(q);
    vec2 pass = passing(q, ray);
    float way = pass.x - sqrt(max(0.0, uBall.w * uBall.w - pass.y * pass.y));
    float cover = clamp((uBall.w - pass.y) * uScale + 0.5, 0.0, 1.0);
    vec4 ground = vec4(0.0);
    Spot s;
    if ((uGeometry == 1 || dot(q.xy, q.xy) < 0.999) && meet(q, s)) {
      if (dot(s.at - q, ray) < way) cover = 0.0;
      ground = onGround(s, ray);
    }
    vec4 ball = cover > 0.0
      ? vec4(shown(lacquer(q + way * ray, ray, after(placeOf(q), q, ray, way))), 1.0) : vec4(0.0);
    gl_FragColor = mix(ground, ball, cover);
  }
`;

export const trailVertex = /* glsl */ `
  attribute vec3 spot;        // the point of the ground
  uniform vec2 uCentre;       // device pixels
  uniform float uScale;
  uniform vec2 uSize;
  varying vec3 vSpot;
  varying vec2 vPlace;        // across the trail, and how fresh it is
  void main() {
    vSpot = spot;
    vPlace = vec2(2.0 * mod(float(gl_VertexID), 2.0) - 1.0, position.z);
    gl_Position = vec4(2.0 * (uCentre + uScale * position.xy) / uSize - 1.0, 0.0, 1.0);
  }
`;

/** The path of the ball on the ground, where no ridge is before it. */
export const trailShader = /* glsl */ `
  precision highp float;
  ${groundChunk}
  varying vec3 vSpot;
  varying vec2 vPlace;
  void main() {
    Spot s;
    vec3 q = entry((gl_FragCoord.xy - uCentre) / uScale);
    if (!meet(q, s)) discard;
    float off = distance(s.at, vSpot) / (uInradius * unitAt(vSpot));
    float seen = vPlace.y * smoothstep(0.3, 0.1, off);
    // A bright line with a dark edge, which stands out on bright metal and on dark.
    float line_ = smoothstep(0.6, 0.4, abs(vPlace.x));
    float edge = 0.6 * smoothstep(1.0, 0.5, abs(vPlace.x));
    vec3 colour = mix(vec3(0.95, 0.16, 0.04), vec3(1.0, 0.9, 0.72), vPlace.y);
    gl_FragColor = seen * vec4(colour * line_, max(line_, edge));
  }
`;

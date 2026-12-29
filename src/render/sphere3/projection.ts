import type { Vec } from '../../math/forms';

/**
 * The 3-sphere unrolled into the unit ball. The point −e₄ goes to the centre, and a point at the
 * distance δ from it to the distance δ/π from the centre, in the same direction: great circles
 * through −e₄ become straight, and only the point e₄ opposite is torn, into the whole surface of
 * the ball. No other two points meet, so that curves which are linked on the 3-sphere are linked
 * in the picture.
 */
export const unroll = (q: ArrayLike<number>): Vec => layOut(q, (d) => d / Math.PI);

/** The same with another distance from the centre for a point at the distance d from −e₄. */
export function layOut(q: ArrayLike<number>, radius: (d: number) => number): Vec {
  const s = Math.hypot(q[0], q[1], q[2]);
  const k = s ? radius(Math.atan2(s, -q[3])) / s : 0;
  return [k * q[0], k * q[1], k * q[2]];
}

/**
 * That for shaders: `radius` is a function of d in units of 1/`unit` of the picture, and `slope` its
 * derivative.
 */
export const layout = (radius: string, slope: string, unit: string): string => /* glsl */ `
  /** How far a point is from the centre -e4, from 0 to pi. */
  float away(vec4 q) {
    return atan(length(q.xyz), -q.w);
  }

  vec3 unroll(vec4 q) {
    float s = max(length(q.xyz), 1e-6);
    float d = atan(s, -q.w);
    return q.xyz * (${radius} / (${unit} * s));
  }

  /** What the picture makes of a direction v at the point q. */
  vec3 unrollVector(vec4 q, vec4 v) {
    float s = max(length(q.xyz), 1e-6);
    float d = atan(s, -q.w);
    vec3 m = q.xyz / s;
    // The unit vector away from the centre is (cos m, sin); lengths across it grow by radius / sin.
    float along = dot(v, vec4(-q.w * m, s));
    vec3 across = v.xyz - dot(v.xyz, m) * m;
    return (m * along * ${slope} + across * (${radius} / s)) / ${unit};
  }
`;

export const UNROLL = layout('d', '1.0', 'PI');

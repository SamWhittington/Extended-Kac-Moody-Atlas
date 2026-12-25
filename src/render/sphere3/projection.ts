import type { Vec } from '../../math/forms';

/**
 * The 3-sphere unrolled into the unit ball. The point −e₄ goes to the centre, and a point at the
 * distance δ from it to the distance δ/π from the centre, in the same direction: great circles
 * through −e₄ become straight, and only the point e₄ opposite is torn, into the whole surface of
 * the ball. No other two points meet, so that curves which are linked on the 3-sphere are linked
 * in the picture.
 */
export function unroll(q: ArrayLike<number>): Vec {
  const s = Math.hypot(q[0], q[1], q[2]);
  const k = s < 1e-9 ? 1 / Math.PI : Math.atan2(s, -q[3]) / (Math.PI * s);
  return [k * q[0], k * q[1], k * q[2]];
}

/** The same for shaders, with what it does to the normals of surfaces. */
export const UNROLL = /* glsl */ `
  /** How far a point is from the centre -e4, from 0 to pi. */
  float away(vec4 q) {
    return atan(length(q.xyz), -q.w);
  }

  vec3 unroll(vec4 q) {
    float s = length(q.xyz);
    return s < 1e-6 ? q.xyz / PI : q.xyz * (atan(s, -q.w) / (PI * s));
  }

  /** What the picture makes of a direction v at the point q. */
  vec3 unrollVector(vec4 q, vec4 v) {
    float s = length(q.xyz);
    if (s < 1e-5) return v.xyz / PI;
    vec3 m = q.xyz / s;
    // The unit vector away from the centre is (cos m, sin); lengths across it grow by d / sin d.
    float along = dot(v, vec4(-q.w * m, s));
    vec3 across = v.xyz - dot(v.xyz, m) * m;
    return (m * along + across * (atan(s, -q.w) / s)) / PI;
  }
`;

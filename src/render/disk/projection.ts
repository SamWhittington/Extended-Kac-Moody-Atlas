import { Matrix3, Vector2 } from 'three';

/**
 * GLSL for drawing model-space geometry over the disk: a model vector (a point of the
 * hyperboloid, sphere or plane, or any positive multiple, or a null vector for an ideal point)
 * is moved into view coordinates and projected as the disk shader does.
 */
export const projectionChunk = /* glsl */ `
  uniform mat3 uInverse;   // model coordinates → view coordinates
  uniform int uGeometry;   // 0 spherical, 1 Euclidean, 2 hyperbolic
  uniform vec2 uCentre;    // device pixels
  uniform float uScale;    // device pixels per unit of z
  uniform vec2 uViewport;  // device pixels

  /** Device-pixel position of a model vector; visible is 0 on the far side of the sphere. */
  vec2 screen(vec3 model, out float visible) {
    vec3 y = uInverse * model;
    vec2 z;
    visible = 1.0;
    if (uGeometry == 2) {
      z = y.yz / (y.x + sqrt(max(y.x * y.x - dot(y.yz, y.yz), 0.0)));
    } else if (uGeometry == 0) {
      vec3 u = normalize(y);
      z = u.yz;
      visible = step(0.0, u.x);
    } else {
      z = y.yz / y.x;
    }
    return uCentre + z * uScale;
  }

  vec4 clip(vec2 px) {
    return vec4(px / uViewport * 2.0 - 1.0, 0.0, 1.0);
  }
`;

export function projectionUniforms() {
  return {
    uInverse: { value: new Matrix3() },
    uGeometry: { value: 2 },
    uCentre: { value: new Vector2() },
    uScale: { value: 1 },
    uViewport: { value: new Vector2(1, 1) },
  };
}

/** The same projection on the CPU, for picking: disk coordinates z, or null when hidden. */
export function projectPoint(
  model: ArrayLike<number>,
  inverse: number[][],
  geometry: number,
): [number, number] | null {
  const y = inverse.map((row) => row[0] * model[0] + row[1] * model[1] + row[2] * model[2]);
  const s2 = y[1] * y[1] + y[2] * y[2];
  let d: number;
  if (geometry === 2) d = y[0] + Math.sqrt(Math.max(y[0] * y[0] - s2, 0));
  else if (geometry === 0) {
    d = Math.hypot(y[0], y[1], y[2]);
    if (y[0] < 0) return null;
  } else d = y[0];
  return [y[1] / d, y[2] / d];
}

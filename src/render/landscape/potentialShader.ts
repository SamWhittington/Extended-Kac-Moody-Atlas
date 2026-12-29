import { DEGREE } from '../../math/potential';
import { SOFT } from './relief';

/** Room for the near mirrors, and the number of coefficients for the far ones. */
export const MAX_NEAR = 24;
const COEFFICIENTS = ((DEGREE + 1) * (DEGREE + 2)) / 2;

/** Horner's scheme in x for the polynomial with these coefficients, or for its derivative. */
const scheme = (coefficients: string[], x: string, derivative = false): string =>
  (derivative
    ? coefficients.slice(1).map((c, n) => `${n + 1}.0 * ${c}`)
    : coefficients
  ).reduceRight((sum, c) => `(${c} + ${x} * ${sum})`);
/** The part of the far polynomial with s^i, as a polynomial in t, and the whole of it in s. */
const rowIn = (i: number, derivative = false): string => {
  const first = (i * (2 * DEGREE + 3 - i)) / 2;
  const row = Array.from({ length: DEGREE + 1 - i }, (_, j) => `uFar[${first + j}]`);
  return row.length === 1 && derivative ? '0.0' : scheme(row, 't', derivative);
};
const horner = (row: (i: number) => string, derivative = false): string =>
  scheme(
    Array.from({ length: DEGREE + 1 }, (_, i) => row(i)),
    's',
    derivative,
  );

/** The potential in the chamber (see Landscape), and the depth 1/(V + ½ level) made of it. */
export const potentialChunk = /* glsl */ `
  uniform int uNearCount;
  uniform vec4 uNear[${MAX_NEAR}];    // covector of a mirror, and its strength
  uniform vec4 uStep[${MAX_NEAR}];    // the step of a family, and what makes it a length; or 0
  uniform vec3 uShares[3];
  uniform float uFar[${COEFFICIENTS}];
  uniform float uPower;
  uniform float uLevel;
  uniform float uFloor;       // a bound that the potential is nowhere below
  uniform float uDeepest;     // the depth at the bottom of a bowl, as depthOf

  const float PI = 3.14159265;
  const float SOFT = ${SOFT.toFixed(2)};

  /** What the polynomial for the far mirrors is taken of: s, t and the size S (see Landscape). */
  vec3 sharesOf(vec3 x) {
    float size = dot(uShares[2], x);
    return vec3(dot(uShares[0], x) / size - 1.0, dot(uShares[1], x) / size - 1.0, size);
  }

  /** The potential at a point of the chamber. */
  float valueAt(vec3 x) {
    float V = 0.0;
    for (int k = 0; k < ${MAX_NEAR}; k++) {
      if (k >= uNearCount) break;
      float d = dot(uNear[k].xyz, x);
      if (uStep[k].w > 0.0) {
        float rate = PI / dot(uStep[k].xyz, x);
        d = sin(rate * d) / rate;
      }
      V += uNear[k].w / max(d * d, 1e-9);
    }
    vec3 at = sharesOf(x);
    float s = at.x;
    float t = at.y;
    return V + (${horner((i) => rowIn(i))}) * pow(at.z, -uPower);
  }

  struct Potential {
    float V;
    vec3 slope;
    float least;    // V is no less than this between the parallel mirrors here
    float apart;    // how far apart these are, in units of length of the model
    vec3 across;    // a covector that is constant on each of them
  };

  /** The same with its differential. */
  Potential potentialAt(vec3 x) {
    Potential p = Potential(0.0, vec3(0.0), 0.0, 1e6, vec3(0.0));
    for (int k = 0; k < ${MAX_NEAR}; k++) {
      if (k >= uNearCount) break;
      vec3 cov = uNear[k].xyz;
      float d = dot(cov, x);
      if (uStep[k].w == 0.0) {
        d = max(d, 3e-5);
        float term = uNear[k].w / (d * d);
        p.V += term;
        p.slope -= 2.0 * term / d * cov;
        continue;
      }
      float step_ = dot(uStep[k].xyz, x);
      float rate = PI / step_;
      float s = sin(rate * d);
      float over = 1.0 / max(s * s, 1e-9 * rate * rate);
      float least = uNear[k].w * rate * rate;
      float turn = -2.0 * least * over * rate * cos(rate * d) * s * over;
      p.V += least * over;
      p.slope += turn * cov - (turn * d + 2.0 * least * over) * rate / PI * uStep[k].xyz;
      p.least += least;
      if (step_ * uStep[k].w < p.apart) {
        p.apart = step_ * uStep[k].w;
        p.across = cov;
      }
    }
    vec3 at = sharesOf(x);
    float s = at.x;
    float t = at.y;
    float P = ${horner((i) => rowIn(i))};
    float Ps = ${horner((i) => rowIn(i), true)};
    float Pt = ${horner((i) => rowIn(i, true))};
    float scale = pow(at.z, -uPower);
    p.V += scale * P;
    p.slope += scale / at.z * (Ps * uShares[0] + Pt * uShares[1]
                               - (Ps * (s + 1.0) + Pt * (t + 1.0) + uPower * P) * uShares[2]);
    return p;
  }

  /** How deep the ground is, in units of uDepth, where the potential is V: 0 on a mirror. */
  float depthOf(float V) {
    return (1.0 + SOFT) / (SOFT + V / uLevel);
  }
`;

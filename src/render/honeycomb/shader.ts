/**
 * The inside of a honeycomb, by casting a ray for each pixel. The space is the hyperboloid, the
 * 3-sphere or x0 = 1, and a ray from p in the unit direction d is p C(t) + d S(t), proportional to
 * p + T d with T = S/C: every surface below is met at a root of a quadratic in T. The ray is
 * followed through the fundamental chamber only. Where it leaves by a wall it is reflected, which
 * is the same as going on into the next chamber.
 *
 * A point or direction x is held as its four values on the walls, uCov x, which are zero on a wall
 * and positive in the chamber. Every covector is a combination of the four, so they are all that
 * is needed, and the reflection in wall w only takes 2 x_w times a column of the Gram matrix from
 * them.
 *
 * Beams, axes and joints are tubes about lines and balls about points. For each, the value of
 * S(distance)² along the ray is f(T) = (A + 2BT + DT²)/(1 + κT²), and four are handled at a time.
 * The least value of f gives the share of the pixel that the tube covers, so edges are smooth,
 * and beams thinner than a pixel fade with distance instead of breaking up.
 */
export const vertexShader = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/**
 * KAPPA is the curvature, −1, 0 or 1. The slots of the first set are two kinds of beam, the axis
 * and the joint; those of the second, with MORE_BEAMS, are the third and fourth kinds.
 */
export const fragmentShader = /* glsl */ `
  precision highp float;

  uniform mat4 uCov;           // (uCov x)_i ≥ 0 in the chamber
  uniform mat4 uGram;          // the products of the walls
  uniform mat4 uForm;          // ⟨x, x⟩ from the values on the walls
  // Covectors from here on act on the values on the walls.
  uniform mat4 uAcrossA;       // the two covectors across the line of a slot, in its row of each
  uniform mat4 uAcrossB;
  uniform mat4 uEndWall;       // the mirror that halves the beam of a slot, as a covector
  uniform vec4 uRadius;        // S(radius), negative for an empty slot
  uniform vec4 uReach;         // the value of that covector at which the beam ends, in its joint
  uniform mat4 uColour;        // a column for each slot
  #ifdef MORE_BEAMS
  uniform mat4 uMoreA;
  uniform mat4 uMoreB;
  uniform mat4 uMoreEnd;
  uniform vec4 uMoreRadius;
  uniform vec4 uMoreReach;
  uniform mat4 uMoreColour;
  #endif
  uniform vec4 uVertex;        // the joint as a covector (curved spaces)
  uniform mat4 uJoint;         // or the coordinates from it (flat)
  uniform mat4 uCamera;        // columns: position, right, up, forward
  uniform vec2 uCentre;        // device pixels
  uniform float uScale;        // device pixels per unit of slope
  uniform float uFog;
  uniform float uFar;
  uniform float uNear;         // nearer than this, beams melt away
  uniform vec3 uDistant;       // the average tone of beams too far to be told apart

  const int STEPS = 64;
  const vec3 MIST = vec3(0.052, 0.088, 0.180);
  const vec3 SKY = vec3(0.010, 0.016, 0.034);
  const float NONE = 1e9;
  const float SLACK = 2e-5;
  const float BEGIN = KAPPA < 0 ? 1.0 : 0.0;

  #if KAPPA < 0
  #define S(t) sinh(t)
  #define ARC(T) atanh(min(T, 0.9999999))
  #elif KAPPA > 0
  #define S(t) sin(t)
  #define ARC(T) atan(T)
  #else
  #define S(t) (t)
  #define ARC(T) (T)
  #endif
  const float K = float(KAPPA);

  /**
   * Where the ray stands: how far it has come (on the hyperboloid e to that power, which needs no
   * logarithm to follow), where it leaves the chamber, and a pixel's angle.
   */
  struct Ray {
    float come;
    float end;
    float pixel;
  };

  #if KAPPA < 0
  /** S of the whole way to the point T of the chamber. */
  vec4 span(Ray ray, vec4 T) {
    vec4 e = ray.come * sqrt((1.0 + T) / (1.0 - T));
    return 0.5 * (e - 1.0 / e);
  }
  float far(Ray ray, float T) { return log(ray.come) + ARC(T); }
  #else
  vec4 span(Ray ray, vec4 T) {
    return abs(vec4(S(ray.come + ARC(T.x)), S(ray.come + ARC(T.y)),
                    S(ray.come + ARC(T.z)), S(ray.come + ARC(T.w))));
  }
  float far(Ray ray, float T) { return ray.come + ARC(T); }
  #endif

  /** The surfaces of four slots along the ray: where they are met, the share covered, the cosine. */
  struct Hits {
    vec4 at;
    vec4 cover;
    vec4 facing;
  };

  bool meet(vec4 A, vec4 B, vec4 D, vec4 radius, Ray ray, out Hits hits) {
    vec4 room = radius + ray.pixel * span(ray, vec4(min(ray.end, 0.9999))).x;
    room *= step(0.0, radius);
    // Most chambers are crossed without coming near anything. There 1 + κT² is at most 1 (more on
    // the sphere), so the numerator alone, least at this T, is enough to tell.
    vec4 nearestT = clamp(-B / max(D, vec4(1e-9)), 0.0, ray.end);
    vec4 bound = room * room * (K > 0.0 ? 1.0 + ray.end * ray.end : 1.0);
    if (!any(lessThan(A + (2.0 * B + D * nearestT) * nearestT, bound))) return false;

    vec4 P = D - K * A;
    vec4 closest = -2.0 * B / (P + sqrt(max(P * P + 4.0 * K * B * B, 0.0)) + 1e-12);
    vec4 least = (A + (2.0 * B + D * closest) * closest) / max(1.0 + K * closest * closest, 1e-9);
    if (!any(lessThan(least, room * room))) return false;

    vec4 miss = sqrt(max(least, 0.0));
    vec4 R = radius * radius;
    vec4 qa = D - K * R;
    vec4 disc = B * B - qa * (A - R);
    vec4 at = mix(closest, (-B - sqrt(max(disc, 0.0))) / qa, step(0.0, disc));

    vec4 width = ray.pixel * max(span(ray, clamp(at, 0.0, K < 0.0 ? 0.9999 : NONE)), vec4(1e-4));
    hits.at = at;
    hits.cover = clamp((radius - miss) / width + 0.5, 0.0, 1.0)
      - clamp((-radius - miss) / width + 0.5, 0.0, 1.0);
    // A little beyond both ends, for a surface met just where the ray crosses a wall.
    hits.cover *= step(0.0, radius) * step(vec4(ray.come > BEGIN ? -SLACK : SLACK), at)
      * step(at, vec4(ray.end + SLACK));

    // The slope of f along the ray gives the cosine at which it meets the surface. Over a tube
    // finer than a pixel the mean cosine is wanted.
    vec4 slope = -(B + P * at - K * B * at * at) / max(1.0 + K * at * at, 1e-9);
    vec4 cosine = clamp(slope / max(radius * sqrt(1.0 - K * R), vec4(1e-6)), 0.0, 1.0);
    vec4 fine = clamp(0.5 * width / max(radius, vec4(1e-6)) - 0.25, 0.0, 1.0);
    hits.facing = mix(cosine, vec4(0.78), fine);
    return any(greaterThan(hits.cover, vec4(0.004)));
  }

  float least(vec4 x) { return min(min(x.x, x.y), min(x.z, x.w)); }

  /** 1 in the first place where x is t, and 0 elsewhere. */
  vec4 placeOf(vec4 x, float t) {
    vec4 m = vec4(equal(x, vec4(t)));
    m.yzw *= 1.0 - m.x;
    m.zw *= 1.0 - m.y;
    m.w *= 1.0 - m.z;
    return m;
  }

  void main() {
    vec2 slope = (gl_FragCoord.xy - uCentre) / uScale;
    float len = length(vec3(slope, 1.0));
    vec4 p = uCov * uCamera[0];
    vec4 d = uCov * ((slope.x * uCamera[1] + slope.y * uCamera[2] + uCamera[3]) / len);
    Ray ray = Ray(BEGIN, 0.0, 1.0 / (uScale * len));
    float limit = KAPPA < 0 ? exp(uFar) : uFar;

    vec3 colour = vec3(0.0);
    float clear = 1.0;
    float open = 0.0;
    for (int n = 0; n < STEPS; n++) {
      // The wall just left has p = 0 and d > 0.
      // (Chosen, not blended: next to NONE a blend would lose the digits of the other value.)
      vec4 meets = mix(vec4(NONE), max(-p / min(d, vec4(-1e-12)), 0.0), lessThan(d, vec4(0.0)));
      float end = least(meets);
      vec4 wall = placeOf(meets, end);
      bool leaves = end < NONE;
      #if KAPPA < 0
      if (end >= 1.0) {
        leaves = false;
        end = 0.9999999;
      }
      #endif
      ray.end = end;

      vec4 a0 = uAcrossA * p;
      vec4 a1 = uAcrossA * d;
      vec4 b0 = uAcrossB * p;
      vec4 b1 = uAcrossB * d;
      vec4 A = a0 * a0 + b0 * b0;
      vec4 B = a0 * a1 + b0 * b1;
      vec4 D = a1 * a1 + b1 * b1;
      #if KAPPA == 0
      vec4 from = uJoint * p;
      A.w = dot(from, from);
      B.w = dot(from, uJoint * d);
      D.w = 1.0;
      #else
      // S² is κ (1 − ⟨V, x⟩²), and 1 is (1 + κT²)/(1 + κT²).
      float v0 = dot(uVertex, p);
      float v1 = dot(uVertex, d);
      A.w = K * (1.0 - v0 * v0);
      B.w = -K * v0 * v1;
      D.w = 1.0 - K * v1 * v1;
      #endif
      Hits hits;
      bool any_ = meet(A, B, D, uRadius, ray, hits);
      vec4 along = vec4(0.0);
      if (any_) {
        // A beam ends in its joint, not on the far side of it.
        along = (uEndWall * p + (uEndWall * d) * hits.at)
          / sqrt(max(1.0 + K * hits.at * hits.at, 1e-9));
        hits.cover *= step(along, uReach);
      } else {
        hits = Hits(vec4(0.0), vec4(0.0), vec4(0.0));
      }

      #ifdef MORE_BEAMS
      a0 = uMoreA * p;
      a1 = uMoreA * d;
      b0 = uMoreB * p;
      b1 = uMoreB * d;
      Hits more;
      vec4 moreAlong = vec4(0.0);
      if (meet(a0 * a0 + b0 * b0, a0 * a1 + b0 * b1, a1 * a1 + b1 * b1, uMoreRadius, ray, more)) {
        any_ = true;
        moreAlong = (uMoreEnd * p + (uMoreEnd * d) * more.at)
          / sqrt(max(1.0 + K * more.at * more.at, 1e-9));
        more.cover *= step(moreAlong, uMoreReach);
      } else {
        more = Hits(vec4(0.0), vec4(0.0), vec4(0.0));
      }
      #endif

      if (any_) {
        // Nearest first.
        float come = far(ray, 0.0);
        // A slot that is not met may hold anything, even what is not a number: clear it.
        bvec4 met = greaterThan(hits.cover, vec4(0.004));
        vec4 at = mix(vec4(NONE), hits.at, met);
        vec4 cover = mix(vec4(0.0), hits.cover, met);
        vec4 facing = mix(vec4(0.0), hits.facing, met);
        vec4 rest = mix(vec4(0.0), uReach - along, met);
        #ifdef MORE_BEAMS
        bvec4 moreMet = greaterThan(more.cover, vec4(0.004));
        vec4 moreAt = mix(vec4(NONE), more.at, moreMet);
        vec4 moreCover = mix(vec4(0.0), more.cover, moreMet);
        vec4 moreFacing = mix(vec4(0.0), more.facing, moreMet);
        vec4 moreRest = mix(vec4(0.0), uMoreReach - moreAlong, moreMet);
        #endif
        for (int k = 0; k < 6; k++) {
          float t = least(at);
          #ifdef MORE_BEAMS
          t = min(t, least(moreAt));
          #endif
          if (t >= NONE) break;
          vec4 here = placeOf(at, t);
          at += here * NONE;
          float next = least(at);
          float share = dot(cover, here);
          float cosine = dot(facing, here);
          float left = dot(rest, here);
          vec3 paint = (uColour * here).rgb;
          #ifdef MORE_BEAMS
          if (share == 0.0) {
            here = placeOf(moreAt, t);
            moreAt += here * NONE;
            share = dot(moreCover, here);
            cosine = dot(moreFacing, here);
            left = dot(moreRest, here);
            paint = (uMoreColour * here).rgb;
          }
          next = min(next, least(moreAt));
          #endif
          float way = come + ARC(t);
          // Beams darken a little where they enter the joint.
          float shade = 0.62 + 0.38 * smoothstep(0.0, 1.6 * uRadius.w, left);
          share *= smoothstep(0.35 * uNear, uNear, way) * smoothstep(uFar, 0.75 * uFar, way);
          // Where two surfaces cross, the pixel holds some of both.
          float blur = 2.0 * ray.pixel * abs(S(way)) / max(cosine, 0.3);
          share *= 0.5 + 0.5 * clamp(((next < NONE ? ARC(next) : NONE) - ARC(t)) / blur, 0.0, 1.0);
          float glint = cosine * cosine;
          glint *= glint;
          glint *= glint;
          glint *= glint * glint * glint * glint;
          vec3 lit = (paint * (0.10 + 0.95 * cosine) + 0.6 * glint) * shade;
          colour += clear * share * mix(MIST, lit, exp(-uFog * way));
          clear *= 1.0 - share;
        }
        if (clear < 0.015) break;
      }
      if (!leaves) {
        open = 1.0;
        break;
      }

      // On to the wall, and back from it: the next chamber, reflected into this one.
      float norm = 1.0 / sqrt(max(1.0 + K * end * end, 1e-9));
      vec4 x = (p + end * d) * norm;
      d = (d - K * end * p) * norm;
      d -= 2.0 * dot(d, wall) * (uGram * wall);
      p = x * (1.0 - wall);
      #if KAPPA < 0
      ray.come *= sqrt((1.0 + end) / (1.0 - end));
      #else
      ray.come += ARC(end);
      #endif
      if (ray.come > limit) break;
      #if KAPPA != 0
      // Now and then, undo what rounding does: the point leaves the space, the direction its tangent.
      if (n % 4 == 3) {
        vec4 m = uForm * p;
        float q = dot(m, p);
        d -= dot(m, d) / q * p;
        p /= sqrt(max(K * q, 1e-9));
        d /= sqrt(max(dot(uForm * d, d), 1e-9));
      }
      #endif
    }
    // Past the last wall of a chamber without end there is only the dark. In hyperbolic space beams
    // crowd the distance, too fine to be told apart, and leave their average tone.
    vec3 beyond = KAPPA < 0 ? mix(uDistant, SKY, open) : SKY;
    colour += clear * mix(MIST, beyond, exp(-0.8 * uFog * far(ray, 0.0)));
    gl_FragColor = vec4(min(1.12 * (1.0 - exp(-2.1 * colour)), vec3(1.0)), 1.0);
  }
`;

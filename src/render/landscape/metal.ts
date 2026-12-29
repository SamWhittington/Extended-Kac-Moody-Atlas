/** Polished metal: its colours, the lights over it, and the ground mirrored in itself. */
export const metalChunk = /* glsl */ `
  const vec3 GOLD = vec3(1.0, 0.74, 0.42);
  const vec3 BLUE = vec3(0.07, 0.30, 0.62);

  /** From gold on the ridges to blue at the bottom of the bowls. */
  vec3 tint(float depth) {
    return mix(GOLD, BLUE, smoothstep(0.05, 0.75, depth / uDeepest));
  }

  /** The bottom of a bowl shines a little of itself. */
  vec3 glow(float depth) {
    return vec3(0.04, 0.20, 0.50) * smoothstep(0.75, 1.0, depth / uDeepest);
  }

  /** A disc of light in the sky with a soft edge, by the cosines of its angular radii. */
  float lamp(vec3 ray, vec3 at, float outer, float inner) {
    return smoothstep(outer, inner, dot(ray, normalize(at)));
  }

  /** The light from a direction. */
  vec3 light(vec3 ray) {
    vec3 sky = mix(vec3(0.006, 0.008, 0.014), vec3(0.05, 0.07, 0.12), pow(0.5 + 0.5 * ray.z, 2.0));
    vec3 below = vec3(0.30, 0.17, 0.07) * smoothstep(0.1, -0.9, ray.z);
    // A tall warm window behind the table, which the level parts of the ground mirror.
    vec3 window = vec3(0.42, 0.33, 0.21) * smoothstep(0.8, 0.1, abs(ray.x))
                * smoothstep(0.0, 0.3, ray.z) * smoothstep(-0.3, 0.3, ray.y);
    return sky + below + window
         + vec3(11.0, 10.4, 9.7) * lamp(ray, vec3(0.5, -0.55, 0.85), 0.85, 0.98)
         + vec3(1.1, 1.9, 3.2) * lamp(ray, vec3(-0.9, 0.1, 0.25), 0.62, 0.92)
         + vec3(2.0, 0.9, 0.7) * lamp(ray, vec3(0.3, 0.9, -0.1), 0.70, 0.95);
  }

  /** Light as it shows on the screen (the curve of Narkowicz, after ACES). */
  vec3 shown(vec3 c) {
    c *= 1.2;
    c = clamp(c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
    return pow(c, vec3(1.0 / 2.2));
  }

  /** How ground too fine to be seen shows on the whole: the mean over some of its slopes. */
  vec3 blurred(Spot s, vec3 eye) {
    vec3 sum = vec3(0.0);
    bool parallel = s.swing != vec2(0.0);
    vec3 colour = tint(parallel ? 0.3 * s.apart / uInradius : 0.45);
    for (int k = 0; k < 4; k++) {
      float way = k < 2 ? 1.0 : -1.0;
      float part = k % 2 == 0 ? 0.92 : 0.38;
      vec2 slope = parallel ? way * part * s.swing : 0.6 * vec2(way, 2.0 * part - 1.3);
      sum += shown(colour * light(reflect(-eye, normalize(vec3(slope, 1.0)))));
    }
    return 0.25 * sum;
  }

  /** How far a ray goes before it is over all the ridges. */
  float wayOut(vec3 at, vec3 ray) {
    if (uGeometry != 0) return ray.z > 0.0 ? -at.z / ray.z : 1e6;
    float along = dot(at, ray);
    return -along + sqrt(max(0.0, along * along + 1.0 - dot(at, at)));
  }

  /** What is seen at a point of the ground from a direction: the lights, after up to three mirrorings. */
  vec3 polished(Spot s, vec3 eye) {
    vec3 sum = vec3(0.0);
    vec3 left = vec3(1.0);
    vec3 ray = -eye;
    for (int k = 0; k < 3; k++) {
      vec3 n = s.normal;
      if (dot(n, ray) > 0.0) n = normalize(n - 1.01 * dot(n, ray) * ray);
      ray = reflect(ray, n);
      left *= tint(s.depth);
      sum += left * glow(s.depth);
      Spot next;
      if (k == 2 || !follow(s.f, s.at, ray, wayOut(s.at, ray), next)) break;
      s = next;
    }
    return sum + left * light(ray);
  }
`;

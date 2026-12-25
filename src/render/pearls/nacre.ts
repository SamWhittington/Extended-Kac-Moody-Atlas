/**
 * What the Pearls view adds to the shaders of the marbles: the nacre, the cut through the layers
 * of a single pearl, and the glass ball that holds them all. In all of it the light comes from the
 * same wide lamp.
 */

/** The room that polished things mirror, seen along r: the lamp, a strip behind, sky and floor. */
const ROOM = /* glsl */ `
  float lampAt(vec3 r, vec3 light, float soft) {
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), light));
    vec3 up = cross(light, side);
    float ahead = dot(r, light);
    if (ahead <= 0.0) return 0.0;
    vec2 at = abs(vec2(dot(r, side), dot(r, up))) / max(ahead, 0.02);
    return smoothstep(0.34 + soft, 0.34 - soft, at.x) * smoothstep(0.26 + soft, 0.26 - soft, at.y);
  }

  vec3 room(vec3 r, vec3 light, float soft) {
    float strip = smoothstep(0.86 - soft, 0.95, dot(r, normalize(vec3(0.86, 0.12, -0.42))));
    vec3 sky = mix(vec3(0.10, 0.075, 0.06), vec3(0.11, 0.14, 0.20), smoothstep(-0.5, 0.7, r.y));
    return sky + 1.9 * lampAt(r, light, soft) * vec3(1.0, 0.97, 0.92) + 0.55 * strip * vec3(0.55, 0.75, 1.0);
  }
`;

/**
 * Nacre: light goes in and comes out again all over, so shadows are soft and warm; thin layers
 * give it an orient, rose where one looks straight at it and green towards the edge, that shifts
 * with the angle to the lamp; and on top lies a clear gloss. Lines are inlaid in gold.
 */
export const NACRE = /* glsl */ `
  ${ROOM}

  vec3 nacre(vec3 body, vec3 n, vec3 d, vec3 light, float ao, float seen, float ink) {
    float facing = max(-dot(n, d), 0.0);
    float toLamp = dot(n, light);
    // Thicknesses that favour one colour after another, from the middle to the rim.
    float path = 0.92 * facing + 0.34 * toLamp;
    vec3 film = 0.5 + 0.5 * cos(6.283185 * (path * vec3(1.0, 1.21, 1.47) + vec3(0.12, 0.42, 0.63)));
    float pale = dot(body, vec3(0.3, 0.55, 0.15));
    vec3 orient = mix(vec3(1.0), 0.55 + 0.9 * film, mix(0.66, 0.24, pale));
    vec3 lamp = vec3(1.0, 0.965, 0.92) * smoothstep(-0.32, 1.0, toLamp) * mix(vec3(0.30, 0.22, 0.20), vec3(1.0), seen);
    vec3 fill = mix(vec3(0.15, 0.115, 0.10), vec3(0.15, 0.185, 0.25), 0.5 + 0.5 * n.y);
    vec3 through = 0.16 * pow(1.0 - facing, 2.0) * vec3(1.0, 0.86, 0.80);
    vec3 colour = body * orient * (1.05 * lamp * (0.55 + 0.45 * ao) + (fill + through) * ao);
    vec3 r = reflect(d, n);
    float fresnel = 0.075 + 0.55 * pow(1.0 - facing, 4.0);
    // The gloss: a sharp image of the room over a broad sheen.
    colour += room(r, light, 0.05) * fresnel * ao * mix(0.35, 1.0, seen);
    colour += 0.20 * orient * pow(max(dot(r, light), 0.0), 7.0) * seen;
    vec3 gold = vec3(0.86, 0.60, 0.22);
    vec3 inlay = gold * (0.46 * ao + 0.70 * max(toLamp, 0.0) * seen) + gold * 0.9 * pow(max(dot(r, light), 0.0), 16.0) * seen;
    return mix(colour, inlay, 0.86 * ink);
  }

  /**
   * The nacre laid open: layer upon layer, dark outside and pale within, with a golden line at each
   * multiple of the null root. It has less gloss than the skin. The rings are the multiple, last, and
   * its gradient.
   */
  vec3 growth(vec3 outer, vec3 inner, vec4 rings, vec3 n, vec3 d, vec3 light, float ao, float seen, float foot) {
    vec3 across = rings.xyz - n * dot(rings.xyz, n);
    float perPixel = max(length(across) * foot, 1e-6);
    float depth = clamp((rings.w - 1.0) / 2.0, 0.0, 1.0);
    vec3 film = 0.5 + 0.5 * cos(6.283185 * (rings.w * vec3(1.6, 1.9, 2.3) + vec3(0.0, 0.33, 0.6)));
    vec3 body = mix(outer * 1.5, inner, sqrt(depth)) * (0.72 + 0.5 * film);
    float fine = 12.0 * rings.w;
    float line = 1.0 - smoothstep(0.10, 0.34, abs(fine - round(fine)));
    body *= 1.0 - 0.34 * line * smoothstep(0.5, 0.16, 12.0 * perPixel);
    float toLamp = max(dot(n, light), 0.0);
    vec3 fill = mix(vec3(0.15, 0.115, 0.10), vec3(0.15, 0.185, 0.25), 0.5 + 0.5 * n.y);
    vec3 colour = body * (vec3(1.0, 0.965, 0.92) * toLamp * mix(0.12, 1.0, seen) + 1.3 * fill * ao);
    colour += 0.10 * room(reflect(d, n), light, 0.12) * ao;
    float gold = rings.w < 1.5 ? 0.0 : 1.0 - smoothstep(1.0, 2.2, abs(rings.w - round(rings.w)) / perPixel);
    return mix(colour, vec3(0.95, 0.68, 0.26) * (0.35 * ao + 0.9 * toLamp * seen), 0.9 * gold);
  }

  /** From light to the values of the screen: highlights roll off, the rest stays as it is. */
  vec3 shown(vec3 c) {
    c = c * (1.0 + c / 5.0) / (1.0 + 0.36 * c);
    return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  }
`;

/**
 * A single pearl without the corner beyond a point, in which the one within it comes to light. A ray
 * meets the ball, or, if it enters where the corner is missing, one of the three planes of the cut.
 */
export const LAYER = /* glsl */ `
  /** t where the ray meets the layer, and the plane (0, 1, 2), 3 for the ball, or −1 for a miss. */
  vec2 meetLayer(float k, vec3 n, float l, vec3 corner, vec3 o, vec3 d) {
    float half_ = k * dot(o, d) - dot(n, d);
    float power = k * dot(o, o) - 2.0 * dot(n, o) + l;
    float disc = half_ * half_ - k * power;
    if (disc < 0.0) return vec2(0.0, -1.0);
    float root = sqrt(disc);
    float enter = power / (root - half_);
    float leave = (root - half_) / k;
    vec3 at = o + enter * d - corner;
    if (min(at.x, min(at.y, at.z)) < 0.0) return vec2(enter, 3.0);
    vec2 first = vec2(leave, -1.0);
    for (int i = 0; i < 3; i++) {
      if (d[i] >= 0.0) continue;
      float t = (corner[i] - o[i]) / d[i];
      if (t >= enter && t < first.x) first = vec2(t, float(i));
    }
    return first;
  }

  /**
   * The multiple k of the null root whose horoball has the point x on its surface, and its gradient.
   * With V and E the products of the null vector of x with that of the pearl, (n, -1), and of the unit
   * sphere, (0, 1), it is E/(V + E) when the pearl is that of n itself.
   */
  vec4 multipleAt(float k, vec3 n, float l, vec4 globe, vec3 x) {
    vec3 y = x - globe.xyz;
    float V = -0.5 * (k * dot(x, x) - 2.0 * dot(n, x) + l);
    float E = (dot(y, y) - globe.w * globe.w) / (2.0 * globe.w);
    vec3 slopeE = y / globe.w;
    vec3 slope = n - k * x + slopeE;
    float D = V + E;
    return vec4((slopeE * D - E * slope) / (D * D), E / D);
  }

  vec3 layerNormal(float k, vec3 n, float side, vec3 x) {
    if (side > 2.5) return normalize(k * x - n);
    return vec3(side < 0.5 ? 1.0 : 0.0, abs(side - 1.0) < 0.5 ? 1.0 : 0.0, abs(side - 2.0) < 0.5 ? 1.0 : 0.0);
  }
`;

/**
 * The picture on the screen, within a ball of glass: its far side behind the pearls, and in front
 * its near side, clear but for the lamp, the rim and the light that it gathers opposite to the lamp.
 */
export const glassFragment = /* glsl */ `
  precision highp float;
  uniform sampler2D uPicture;
  uniform vec3 uEye;
  uniform vec2 uFocal;
  uniform vec2 uShift;
  uniform vec2 uFull;
  uniform float uPixel;
  uniform vec4 uGlobe;
  uniform mat3 uLight;
  ${ROOM}

  vec3 shown(vec3 c) {
    return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  }

  void main() {
    vec4 c = texelFetch(uPicture, ivec2(gl_FragCoord.xy), 0);
    float covered = 1.0 - c.a;
    // The colours of the picture are already multiplied by what they cover.
    vec3 colour = c.rgb;
    vec2 screen = 2.0 * gl_FragCoord.xy / uFull - 1.0;
    vec3 d = normalize(vec3((screen - uShift) / uFocal, -1.0));
    vec3 light = vec3(0.0, 0.0, 1.0) * uLight;
    vec3 o = uEye - uGlobe.xyz;
    float b = dot(o, d);
    float away = sqrt(max(dot(o, o) - b * b, 0.0));
    float edge = b < 0.0 ? clamp(0.5 + (uGlobe.w - away) / (-b * uPixel), 0.0, 1.0) : 0.0;
    bool within = dot(o, o) < uGlobe.w * uGlobe.w;
    float alpha = covered;
    if (edge > 0.0 || within) {
      float root = sqrt(max(uGlobe.w * uGlobe.w - away * away, 0.0));
      vec3 far = (o + (root - b) * d) / uGlobe.w;
      vec3 near = (o - (root + b) * d) / uGlobe.w;
      // The far wall, seen from inside: the lamp upside down, and a breath of blue.
      float facing = dot(far, d);
      vec3 back = vec3(0.004, 0.007, 0.013) * (1.0 + 0.8 * far.y) + 0.09 * pow(1.0 - facing, 3.0) * vec3(0.45, 0.65, 1.0);
      back += 0.022 * lampAt(reflect(d, -far), light, 0.04);
      vec3 behind = shown(back) * edge;
      colour += (1.0 - covered) * behind;
      alpha += (1.0 - covered) * max(behind.r, max(behind.g, behind.b));
      if (!within) {
        facing = max(-dot(near, d), 0.0);
        float fresnel = 0.035 + 0.9 * pow(1.0 - facing, 5.0);
        vec3 front = room(reflect(d, near), light, 0.018) * fresnel;
        // The light gathered on the side away from the lamp, just inside the rim.
        float around = max(0.0, dot(normalize(near.xy + 1e-6), -normalize(light.xy)));
        front += 0.34 * pow(around, 7.0) * smoothstep(0.52, 0.30, facing) * smoothstep(0.04, 0.26, facing) * vec3(1.0, 0.95, 0.86);
        // Near its outline the glass is thick and swallows a little.
        float dim = 1.0 - 0.38 * smoothstep(0.42, 0.0, facing) * edge;
        front = 1.0 - exp(-front);
        front = pow(front, vec3(1.0 / 1.7)) * edge;
        colour = colour * dim * (1.0 - front) + front;
        alpha = max(alpha, max(front.r, max(front.g, front.b)));
      }
    }
    gl_FragColor = vec4(colour, alpha);
  }
`;

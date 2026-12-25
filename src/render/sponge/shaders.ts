export const screenVertex = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/**
 * One layer of the texture that holds the field over a cell of its periods. A texel keeps the
 * coefficients of cubic B-splines that run through the gradient (rgb) and the value (a): for the
 * wave cos 2πmu they are the wave itself over (2 + cos 2πm/N)/3, a factor that each term carries.
 */
export const bakeFragment = /* glsl */ `
  precision highp float;
  uniform sampler2D uTerms;  // row 0: m and the coefficient; row 1: the frequency as a vector
  uniform int uCount;
  uniform float uSide;
  uniform float uLayer;

  void main() {
    vec3 u = vec3(gl_FragCoord.xy, uLayer + 0.5) / uSide;
    vec4 sum = vec4(0.0);
    for (int i = 0; i < uCount; i++) {
      vec4 term = texelFetch(uTerms, ivec2(i, 0), 0);
      vec3 along = texelFetch(uTerms, ivec2(i, 1), 0).xyz;
      float phase = 6.283185307179586 * dot(term.xyz, u);
      sum += term.w * vec4(-sin(phase) * along, cos(phase));
    }
    gl_FragColor = sum;
  }
`;

/**
 * The solid {f ≥ level} inside the unit ball. A ray goes forward by steps that cannot pass through
 * the surface: with f″ ≤ B wherever the solid is not, f(t + s) ≤ f + f′s + Bs²/2 stays below the
 * level until s = (√(f′² + 2B(level − f)) − f′)/B.
 */
export const spongeFragment = /* glsl */ `
  precision highp float;
  precision highp sampler3D;

  uniform sampler3D uField;
  uniform float uSide;       // texels along a cell
  uniform mat3 uCell;        // from the picture to the cell …
  uniform vec3 uOrigin;      // … and where the centre of the ball lies in it
  uniform mat3 uAcross;      // from the picture to the space of the gradients, a turn …
  uniform float uAcrossScale; // … times this
  uniform float uLevel;
  uniform float uTop;        // the greatest value of f
  uniform float uBend;       // a bound for second derivatives outside the solid
  uniform vec3 uRings;       // distance of the rings in f, a value that has one, their strength
  uniform float uReach;      // the size of the features, for the occlusion
  uniform float uEye;
  uniform vec2 uCentre;
  uniform float uScale;      // pixels for a unit of slope
  uniform vec3 uPalette[6];
  uniform vec3 uLight;
  #ifdef SECOND
  uniform sampler3D uSecond;
  uniform mat3 uSecondCell;
  uniform vec3 uSecondOrigin;
  uniform vec2 uSecondRange;
  #endif

  vec4 raw(vec3 u) {
    return textureLod(uField, u, 0.0);
  }

  /** Cubic B-splines from eight linear samples (Sigg and Hadwiger, GPU Gems 2, ch. 20). */
  vec4 smoothed(sampler3D field, vec3 u) {
    vec3 x = u * uSide - 0.5;
    vec3 i = floor(x);
    vec3 f = x - i;
    vec3 f2 = f * f;
    vec3 f3 = f2 * f;
    vec3 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
    vec3 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
    vec3 w3 = f3 / 6.0;
    vec3 w2 = 1.0 - w0 - w1 - w3;
    vec3 g0 = w0 + w1;
    vec3 g1 = w2 + w3;
    vec3 a = (i - 0.5 + w1 / g0) / uSide;
    vec3 b = (i + 1.5 + w3 / g1) / uSide;
    vec4 s00 = g0.x * textureLod(field, vec3(a.x, a.y, a.z), 0.0) + g1.x * textureLod(field, vec3(b.x, a.y, a.z), 0.0);
    vec4 s10 = g0.x * textureLod(field, vec3(a.x, b.y, a.z), 0.0) + g1.x * textureLod(field, vec3(b.x, b.y, a.z), 0.0);
    vec4 s01 = g0.x * textureLod(field, vec3(a.x, a.y, b.z), 0.0) + g1.x * textureLod(field, vec3(b.x, a.y, b.z), 0.0);
    vec4 s11 = g0.x * textureLod(field, vec3(a.x, b.y, b.z), 0.0) + g1.x * textureLod(field, vec3(b.x, b.y, b.z), 0.0);
    return g0.z * (g0.y * s00 + g1.y * s10) + g1.z * (g0.y * s01 + g1.y * s11);
  }

  /** How much f changes on the skin of the ball from a pixel to the next. */
  float footprint(vec3 gradient, vec3 at, vec3 d, float distance_) {
    vec3 pull = gradient * uAcross;
    float facing = dot(at, d);
    vec3 across = pull - at * dot(pull, d) / (facing < 0.0 ? min(facing, -0.02) : max(facing, 0.02));
    return max(length(across) * distance_ / uScale, 1e-7);
  }

  vec3 palette(float t) {
    t = clamp(t, 0.0, 1.0) * 5.0;
    int i = min(int(t), 4);
    return mix(uPalette[i], uPalette[i + 1], t - float(i));
  }

  /** The room that polished surfaces mirror: a wide lamp, a strip behind, and a warm floor. */
  vec3 room(vec3 r) {
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), uLight));
    vec3 up = cross(uLight, side);
    float ahead = dot(r, uLight);
    vec2 at = vec2(dot(r, side), dot(r, up)) / max(ahead, 0.02);
    float lamp = ahead > 0.0
      ? smoothstep(0.62, 0.48, abs(at.x)) * smoothstep(0.42, 0.3, abs(at.y))
      : 0.0;
    float strip = smoothstep(0.80, 0.93, dot(r, normalize(vec3(0.86, 0.12, -0.42))));
    vec3 sky = mix(vec3(0.10, 0.075, 0.06), vec3(0.10, 0.13, 0.19), smoothstep(-0.5, 0.7, r.y));
    return sky + 2.6 * lamp * vec3(1.0, 0.96, 0.9) + 0.9 * strip * vec3(0.55, 0.75, 1.0);
  }

  /** How open the place is, from f a little way out along the normal. */
  float openness(vec3 at, vec3 n, float slope) {
    float open = 0.0;
    float d = 0.35 * uReach;
    for (int i = 0; i < 3; i++) {
      vec3 p = at + d * n;
      float f = raw(uOrigin + uCell * p).a;
      open += clamp(1.4 * (uLevel - f) / (slope * d), 0.0, 1.0) / 3.0;
      d *= 1.8;
    }
    return open;
  }

  /**
   * The light of the lamp past the solid. Where the way to it passes nearest to the solid, the
   * angle between the two says how much of the lamp is seen.
   */
  float shadow(vec3 at, vec3 n) {
    vec3 o = at + 0.05 * uReach * n;
    float b = dot(o, uLight);
    float exit = max(-b + sqrt(max(b * b + 1.0 - dot(o, o), 0.0)), 0.0);
    vec3 u = uOrigin + uCell * o;
    vec3 du = uCell * uLight;
    vec3 dx = uAcross * uLight;
    float t = 0.0;
    float last = 0.0;
    float before = 0.0;
    float lit = 1.0;
    for (int i = 0; i < 64; i++) {
      vec4 s = raw(u + t * du);
      float g = s.a - uLevel;
      if (g > 0.0) return 0.0;
      float along = dot(s.rgb, dx);
      if (before > 0.0 && along < 0.0) {
        float near = mix(last, t, before / (before - along));
        vec4 closest = raw(u + near * du);
        float away = (uLevel - closest.a) / (uAcrossScale * max(length(closest.rgb), 1e-6));
        lit = min(lit, 7.0 * away / near);
      }
      before = along;
      last = t;
      float next = (sqrt(along * along - 2.0 * uBend * g) - along) / uBend;
      t += clamp(next, 0.04 * uReach, uReach);
      if (t > exit || lit <= 0.0) break;
    }
    // The solid ends at the ball: how near does the way pass by its cut edge?
    vec4 s = raw(u + exit * du);
    float away = (uLevel - s.a) / (uAcrossScale * max(length(s.rgb), 1e-6));
    lit = min(lit, 7.0 * away / max(exit, 0.02 * uReach));
    return smoothstep(0.0, 1.0, lit);
  }

  vec3 surface(vec3 at, vec3 gradient, vec3 d) {
    float slope = max(length(gradient), 1e-6);
    vec3 n = -(gradient * uAcross) / (uAcrossScale * slope);
    if (dot(n, d) > 0.0) n -= dot(n, d) * d;
    n = normalize(n);
    float r = length(at);
    #ifdef SECOND
    float t = (smoothed(uSecond, uSecondOrigin + uSecondCell * at).a - uSecondRange.x) / uSecondRange.y;
    #else
    float t = r;
    #endif
    vec3 colour = palette(t);
    float open = openness(at, n, slope * uAcrossScale);
    float light = dot(n, uLight);
    float seen = light > -0.2 ? shadow(at, n) : 0.0;
    // Light that enters near the edge of a shadow comes out warmer.
    vec3 lamp = vec3(1.0, 0.95, 0.88) * smoothstep(-0.2, 1.05, light) * mix(vec3(0.07, 0.03, 0.02), vec3(1.0), seen);
    vec3 fill = mix(vec3(0.15, 0.11, 0.10), vec3(0.20, 0.25, 0.36), 0.5 + 0.5 * n.y);
    float deep = 0.3 + 0.7 * smoothstep(0.1, 1.0, r);
    vec3 back = 0.25 * vec3(0.5, 0.7, 1.0) * max(0.0, dot(n, normalize(vec3(0.86, 0.12, -0.42))));
    float shade = mix(0.2, 1.0, open * open) * deep;
    vec3 body = colour * (lamp + (fill + back) * shade);
    float facing = max(0.0, -dot(n, d));
    float fresnel = 0.035 + 0.6 * pow(1.0 - facing, 5.0);
    vec3 gloss = room(reflect(d, n)) * fresnel * mix(0.3, 1.0, seen) * shade;
    return body + gloss;
  }

  /** The skin of the ball where it cuts the solid: f in colour, with rings at its round values. */
  vec3 skin(vec3 at, vec4 s, vec3 d, float perPixel) {
    float t = (s.a - uLevel) / (uTop - uLevel);
    vec3 colour = palette(t);
    float ring = (s.a - uRings.y) / uRings.x;
    float px = abs(ring - round(ring)) * uRings.x / perPixel;
    float apart = uRings.x / perPixel;
    float width = min(0.11 * apart, 0.0017 * uScale);
    float line = smoothstep(width + 0.7, width - 0.7, px);
    colour *= 1.0 - uRings.z * line * smoothstep(2.0, 5.0, apart);
    float light = max(0.0, dot(at, uLight));
    float facing = max(0.0, -dot(at, d));
    float fresnel = 0.035 + 0.7 * pow(1.0 - facing, 5.0);
    vec3 fill = mix(vec3(0.17, 0.14, 0.14), vec3(0.24, 0.28, 0.38), 0.5 + 0.5 * at.y);
    return colour * (0.95 * vec3(1.0, 0.96, 0.9) * light + fill) + room(reflect(d, at)) * fresnel;
  }

  vec3 encoded(vec3 c) {
    // Highlights roll off; the rest stays as it is.
    c = c * (1.0 + c / 9.0) / (1.0 + 0.55 * c);
    c *= 1.25;
    return mix(1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, 12.92 * c, step(c, vec3(0.0031308)));
  }

  void main() {
    vec2 at = (gl_FragCoord.xy - uCentre) / uScale;
    vec3 d = normalize(vec3(at, -1.0));
    vec3 o = vec3(0.0, 0.0, uEye);
    float b = dot(o, d);
    float miss = sqrt(max(dot(o, o) - b * b, 0.0));
    // The width of a pixel at the edge of the ball, where it is seen along its skin.
    float edge = clamp(0.5 + (1.0 - miss) * uScale / -b, 0.0, 1.0);
    if (edge <= 0.0) discard;
    float half_ = sqrt(max(1.0 - miss * miss, 0.0));
    float t = -b - half_;
    float exit = -b + half_;

    vec3 u = uOrigin + uCell * o;
    vec3 du = uCell * d;
    vec3 dx = uAcross * d;

    vec3 entry = o + t * d;
    vec4 s = smoothed(uField, u + t * du);
    float perPixel = footprint(s.rgb, entry, d, t);
    float covered = clamp(0.5 + (s.a - uLevel) / perPixel, 0.0, 1.0);

    vec4 front = vec4(0.0);
    vec4 behind = vec4(0.0);
    if (covered < 1.0) {
      float least = 0.3 * t / uScale;
      float g = s.a - uLevel;
      float along = dot(s.rgb, dx);
      if (g > 0.0 && along < 0.0) {
        // The wall runs back behind the edge of the cut: what is seen beside it lies further on.
        t = min(t + 2.0 * g / -along, exit);
        s = raw(u + t * du);
        g = s.a - uLevel;
        along = dot(s.rgb, dx);
      }
      bool hit = g > 0.0;
      for (int i = 0; i < 110 && !hit; i++) {
        float before = along;
        float last = t;
        t += max((sqrt(along * along - 2.0 * uBend * g) - along) / uBend, least);
        if (t > exit) break;
        s = raw(u + t * du);
        g = s.a - uLevel;
        along = dot(s.rgb, dx);
        hit = g > 0.0;
        if (!hit && before > 0.0 && along < 0.0 && front.a == 0.0) {
          // The ray has passed a place where it was nearest to the surface: within a pixel of it,
          // the surface covers a part of the pixel.
          float near = mix(last, t, before / (before - along));
          vec4 closest = smoothed(uField, u + near * du);
          float away = (uLevel - closest.a) * uScale / (uAcrossScale * max(length(closest.rgb), 1e-6) * near);
          if (away < 1.0) front = vec4(surface(o + near * d, closest.rgb, d), 1.0 - max(away, 0.0));
        }
      }
      if (hit) {
        for (int i = 0; i < 2; i++) {
          s = smoothed(uField, u + t * du);
          along = dot(s.rgb, dx);
          t -= clamp((s.a - uLevel) / max(along, 1e-4), -4.0 * least, 4.0 * least);
        }
        behind = vec4(surface(o + t * d, s.rgb, d), 1.0);
      } else {
        // The far rim of the ball cuts the solid too, and may do so within this pixel.
        s = smoothed(uField, u + exit * du);
        vec3 end = o + exit * d;
        float part = 1.0 + (s.a - uLevel) / footprint(s.rgb, end, d, exit);
        if (part > 0.0) behind = vec4(surface(end, s.rgb, d), min(part, 1.0));
      }
    }
    vec3 light = mix(behind.rgb * behind.a, front.rgb, front.a);
    float alpha = mix(behind.a, 1.0, front.a);
    if (covered > 0.0) {
      vec3 cut = skin(entry, smoothed(uField, u + (-b - half_) * du), d, perPixel);
      light = mix(light, cut, covered);
      alpha = mix(alpha, 1.0, covered);
    }
    vec3 shown = alpha > 0.0 ? encoded(light / alpha) : vec3(0.0);
    gl_FragColor = vec4(shown * alpha, alpha) * edge;
  }
`;

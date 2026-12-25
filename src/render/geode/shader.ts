/**
 * A solid ball of a space of constant curvature, cut open. For each pixel the ray from the eye
 * meets the ball or a face of the cut. The point p met there is the point
 * x = ((1 − κ|z|²), 2z)/(1 + κ|z|²) of the space, z = p uDeep, with the conformal factor
 * 2/(1 + κ|z|²), and it is folded into the fundamental chamber.
 *
 * A point is held as its values on the walls of the chamber (see render/honeycomb/shader.ts). What
 * a pixel spans, the two tangent vectors ∂x/∂pixel along the surface, is reflected with it, so that
 * the distance to every plane through the chamber is known in pixels: lines have exact widths, and
 * what is finer than a pixel gives way to its average.
 */
export const vertexShader = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const fragmentShader = /* glsl */ `
  precision highp float;

  uniform float uCurvature;    // −1, 0 or 1
  uniform mat4 uPlace;         // from the ball's coordinates to the values on the walls
  uniform mat4 uGram;          // the products of the walls: column w reflects in wall w
  uniform vec4 uMissing;       // large where there is no wall
  uniform vec4 uHeart;         // the values of the ball's centre on the walls
  uniform float uParity;       // 1 or −1: the side of a mirror that the centre is on
  uniform float uSoft;         // mirrors nearer to the centre than this count in part
  uniform float uInradius;     // of the chamber
  uniform mat4 uParts;         // row k tells how much a point belongs to part k: the greatest wins
  uniform vec4 uShares;        // the shares of the volume of the parts
  uniform mat4 uColours;       // a column for each part
  uniform vec3 uRamp[5];
  uniform float uByDepth;      // 1 to colour by the length of the word
  uniform float uDepth;        // the length at the end of the ramp
  uniform float uGrout;        // 1 for a line between the parts
  uniform float uBands;        // layers of agate for a unit of length, or 0
  uniform mat4 uApart;         // turns the difference of two parts to the sine of the distance from the
                               // plane between them
  uniform float uMirrors;      // 1 to show the mirrors
  uniform float uFacet;        // how much the two sides of a mirror differ

  uniform mat3 uTurn;          // from the ball's axes to the view's
  uniform float uRadius;       // of the ball in the picture
  uniform float uDeep;         // z of the model for a unit of the picture
  uniform int uCut;            // 0 whole, 1 cut in half, 2 a corner cut out
  uniform float uCutAt;        // where the planes of the cut lie
  uniform vec2 uCentre;        // device pixels
  uniform float uScale;        // device pixels per unit of slope
  uniform float uDpr;

  const float EYE = 4.6;
  const float FAR = 1e9;
  const int FOLDS = 900;
  const vec3 LIGHT = vec3(-0.4508, 0.6211, 0.6411);
  const vec3 FILL = vec3(0.6929, 0.0866, 0.7159);
  const vec3 GROUT = vec3(0.020, 0.024, 0.036);

  float least(vec4 x) { return min(min(x.x, x.y), min(x.z, x.w)); }

  /** 1 in the first place where x is t, and 0 elsewhere. */
  vec4 placeOf(vec4 x, float t) {
    vec4 m = vec4(equal(x, vec4(t)));
    m.yzw *= 1.0 - m.x;
    m.zw *= 1.0 - m.y;
    m.w *= 1.0 - m.z;
    return m;
  }

  /** The part of a pixel within w of a line whose middle is px from the pixel's. */
  float line(float px, float w) {
    return clamp(min(px + 0.5, w) - max(px - 0.5, -w), 0.0, 1.0);
  }

  /** A place on the stone: its point and what a pixel spans there, in the picture. */
  struct Place {
    vec3 at;
    vec3 across;
    vec3 up;
    vec3 normal;
    float rim;        // pixels to the edge between the skin and the cut
    float crack;      // to the edge between two faces of the cut
    float covered;    // the share of the pixel that the ball covers
    float lit;        // the share of the light that reaches it
    float open;       // and of that from all round
    float gloss;      // a flat face would mirror the window all over: it is polished less
    bool found;
    bool rough;       // more than one surface in this pixel
  };

  /** The heights of a point over the three planes of the cut. */
  vec3 heights(vec3 p) { return p * uTurn - uCutAt; }

  Place meet(vec2 slope) {
    Place s;
    vec3 eye = vec3(0.0, 0.0, EYE);
    vec3 d = vec3(slope, -1.0);
    float pixel = 1.0 / uScale;
    float dd = dot(d, d);
    float middle = EYE / dd;
    vec3 nearest = eye + middle * d;
    float miss = length(nearest);
    float outside = (miss - uRadius) / (pixel * EYE * inversesqrt(dd));
    s.covered = clamp(0.5 - outside, 0.0, 1.0);
    s.found = outside < 0.5;
    s.rim = s.crack = FAR;
    s.lit = s.open = s.gloss = 1.0;
    s.rough = false;
    float half_ = sqrt(max(uRadius * uRadius - miss * miss, 0.0) / dd);
    float t = middle - half_;
    s.at = eye + t * d;
    s.normal = s.at / max(uRadius, 1e-6);
    if (!s.found) return s;

    vec3 h = heights(s.at);
    vec3 slopes = d * uTurn;
    if (uCut == 1) h.xz = slopes.xz = vec2(FAR);
    float gap = uCut == 0 ? -FAR : min(h.x, min(h.y, h.z));
    // How fast the heights change from pixel to pixel over the skin.
    vec3 dx = pixel * t * vec3(1.0, 0.0, 0.0);
    vec3 dy = pixel * t * vec3(0.0, 1.0, 0.0);
    float facing = dot(s.normal, d);
    vec3 skinX = dx - d * dot(s.normal, dx) / min(facing, -1e-3);
    vec3 skinY = dy - d * dot(s.normal, dy) / min(facing, -1e-3);
    if (uCut != 0) {
      vec3 which = gap == h.x ? uTurn[0] : (gap == h.y ? uTurn[1] : uTurn[2]);
      s.rim = abs(gap) / max(length(vec2(dot(which, skinX), dot(which, skinY))), 1e-9);
      s.rough = s.rim < 1.0;
    }
    if (gap > 0.0) {
      // Through the part that has been taken away, to the plane that ends it.
      vec3 ways = mix(vec3(FAR), -h / slopes, lessThan(slopes, vec3(0.0)));
      float way = min(ways.x, min(ways.y, ways.z));
      int face = way == ways.x ? 0 : (way == ways.y ? 1 : 2);
      s.normal = uTurn[face];
      s.at += way * d;
      t += way;
      float inside = uRadius - length(s.at);
      facing = dot(s.normal, d);
      dx = pixel * t * vec3(1.0, 0.0, 0.0);
      dy = pixel * t * vec3(0.0, 1.0, 0.0);
      s.across = dx - d * s.normal.x * dx.x / facing;
      s.up = dy - d * s.normal.y * dy.y / facing;
      vec3 outwards = s.at / max(length(s.at), 1e-6);
      s.rim = abs(inside) / max(length(vec2(dot(outwards, s.across), dot(outwards, s.up))), 1e-9);
      s.rough = s.rough || s.rim < 1.0;
      s.found = inside > 0.0;
      s.covered = 1.0;
      s.gloss = 0.3;
      if (uCut == 2) {
        // In the corner the other two faces take some of the light away.
        vec3 over = heights(s.at);
        over[face] = FAR;
        float close = min(over.x, min(over.y, over.z));
        vec3 other = close == over.x ? uTurn[0] : (close == over.y ? uTurn[1] : uTurn[2]);
        s.crack = close / max(length(vec2(dot(other, s.across), dot(other, s.up))), 1e-9);
        s.rough = s.rough || s.crack < 1.0;
        vec3 dark = exp(-over / (0.20 * uRadius));
        s.open = (1.0 - 0.42 * dark.x) * (1.0 - 0.42 * dark.y) * (1.0 - 0.42 * dark.z);
        vec3 towards = LIGHT * uTurn;
        vec3 leave = mix(vec3(FAR), -over / towards, lessThan(towards, vec3(0.0)));
        float go = min(leave.x, min(leave.y, leave.z));
        if (go < FAR) {
          float beyond = length(s.at + go * LIGHT) - uRadius;
          s.lit = smoothstep(-0.02 - 0.22 * go, 0.02 + 0.10 * go, beyond);
        }
      }
      // A little below the surface: a cut along a mirror then shows one side of it.
      s.at -= 5e-5 * s.normal;
    } else {
      s.across = skinX;
      s.up = skinY;
    }
    return s;
  }

  /** A wave that is as good as its average once it is finer than a few pixels. */
  float wave(float t, float often, float shift, float perPixel) {
    return cos(6.2832 * (often * t + shift)) * smoothstep(0.42, 0.14, often * perPixel);
  }

  /**
   * The layers of agate at the depth t below the faces of a cell: dark and light, and pale ones of
   * chalcedony between them.
   */
  vec3 agate(vec3 colour, float t, float perPixel) {
    float tone = 0.50 * wave(t, 1.0, 0.0, perPixel) + 0.30 * wave(t, 2.39, 0.17, perPixel)
      + 0.24 * wave(t, 5.21, 0.61, perPixel);
    float soft = 0.06 + 1.5 * perPixel;
    float pale = smoothstep(0.50 - soft, 0.50 + soft, tone);
    float most = max(colour.r, max(colour.g, colour.b));
    vec3 chalcedony = mix(colour * 1.55, vec3(most) * vec3(1.42, 1.40, 1.36), 0.42);
    return mix(colour * (0.80 + 0.55 * tone), chalcedony, 0.80 * pale);
  }

  /** The stone at a point: its colour, and the slope of its surface where it is inlaid. */
  struct Stone {
    vec3 colour;
    vec2 dip;         // towards the nearest seam, in pixels across and up
    float detail;     // how many pixels the chamber's inradius spans
  };

  Stone stoneAt(Place s) {
    vec3 z = uDeep * s.at * uTurn;
    vec3 zx = uDeep * s.across * uTurn;
    vec3 zy = uDeep * s.up * uTurn;
    float k = uCurvature;
    float D = 1.0 + k * dot(z, z);
    vec4 x = vec4(1.0 - k * dot(z, z), 2.0 * z) / D;
    vec4 tx = 2.0 * vec4(0.0, zx) / D - 4.0 * k * dot(z, zx) * vec4(1.0, z) / (D * D);
    vec4 ty = 2.0 * vec4(0.0, zy) / D - 4.0 * k * dot(z, zy) * vec4(1.0, z) / (D * D);
    float a = dot(zx, zx);
    float b = dot(zy, zy);
    float c = dot(zx, zy);
    float widest = sqrt(0.5 * (a + b) + sqrt(0.25 * (a - b) * (a - b) + c * c));

    Stone stone;
    stone.detail = uInradius * D / (2.0 * widest);
    x = uPlace * x;
    tx = uPlace * tx;
    ty = uPlace * ty;
    vec4 heart = uHeart;
    float side = uParity;
    float depth = 0.0;
    for (int n = 0; n < FOLDS; n++) {
      vec4 v = x + uMissing;
      float m = least(v);
      if (m >= 0.0) break;
      vec4 wall = placeOf(v, m);
      vec4 mirror = 2.0 * (uGram * wall);
      x -= m * mirror;
      tx -= dot(tx, wall) * mirror;
      ty -= dot(ty, wall) * mirror;
      side = -side;
      if (uByDepth > 0.5) {
        float from = dot(heart, wall);
        depth += smoothstep(0.0, uSoft, from);
        heart -= from * mirror;
      }
    }

    // The parts of the chamber: how many pixels off each of them is.
    vec4 f = uParts * x - uMissing;
    vec4 fx = uParts * tx;
    vec4 fy = uParts * ty;
    vec4 own = placeOf(-f, least(-f));
    vec4 gx = dot(fx, own) - fx;
    vec4 gy = dot(fy, own) - fy;
    vec4 off = (dot(f, own) - f) / max(sqrt(gx * gx + gy * gy), vec4(1e-9));
    vec4 weight = uShares * clamp(1.0 - off / 1.2, 0.0, 1.0);
    vec3 colour = (uColours * weight).rgb / max(dot(weight, vec4(1.0)), 1e-6);
    vec4 others = mix(off, vec4(FAR), greaterThan(own, vec4(0.5)));
    float seam = least(others);
    vec4 next = placeOf(others, seam);
    vec2 way = vec2(dot(gx, next), dot(gy, next));

    if (uBands > 0.0) {
      // How deep below the nearest face of the cell: v is the sine of the distance, or sinh.
      vec4 per = uApart * own;
      vec4 v = (dot(f, own) - f) * per + own * FAR + uMissing;
      float nearest = least(v);
      vec4 face = placeOf(v, nearest);
      vec2 rise = vec2(dot(gx, face), dot(gy, face)) * dot(per, face);
      float deep = uCurvature < 0.0 ? asinh(nearest) : (uCurvature > 0.0 ? asin(min(nearest, 1.0)) : nearest);
      float perPixel = length(rise) / sqrt(max(1.0 - uCurvature * nearest * nearest, 1e-4));
      colour = agate(colour, uBands * deep, uBands * perPixel);
    }
    if (uByDepth > 0.5) {
      float u = clamp(depth / uDepth, 0.0, 1.0) * 4.0;
      int i = int(min(floor(u), 3.0));
      colour = mix(uRamp[i], uRamp[i + 1], u - float(i));
    }

    // The mirrors: a line, and the two sides a little different.
    vec4 walls = x / max(sqrt(tx * tx + ty * ty), vec4(1e-9)) + uMissing;
    float near = least(walls);
    colour *= 1.0 + uFacet * side * min(1.0, 2.0 * near);
    float thin = min(0.022 * stone.detail, 0.55 * uDpr);
    colour *= 1.0 - 0.55 * uMirrors * line(near, thin);

    float wide = min(0.075 * stone.detail, 1.15 * uDpr);
    // Each cell is a little deeper in tone towards its seams.
    colour *= 1.0 - 0.20 * uGrout * exp(-seam / max(0.55 * stone.detail, 1.0)) * smoothstep(2.0, 12.0, stone.detail);
    colour = mix(colour, GROUT, uGrout * line(seam, wide));
    float bevel = min(0.12 * stone.detail, 5.0 * uDpr);
    stone.colour = colour;
    stone.dip = uGrout * smoothstep(1.0, 4.0, bevel) * exp(-seam / max(bevel, 0.5))
      * way / max(length(way), 1e-9);
    return stone;
  }

  /** The room around the stone: a window to the upper left, and light from above. */
  vec3 room(vec3 r) {
    float window_ = smoothstep(0.72, 0.95, dot(r, LIGHT));
    float other = smoothstep(0.55, 1.0, dot(r, FILL));
    return vec3(0.16, 0.19, 0.26) * (0.6 + 0.4 * r.y) + vec3(1.25, 1.2, 1.12) * window_
      + vec3(0.36, 0.44, 0.62) * other;
  }

  /** The colour at a slope from the line of sight, times how much of it covers the pixel. */
  vec4 look(vec2 slope, out bool rough) {
    Place s = meet(slope);
    rough = s.rough;
    if (!s.found) return vec4(0.0);
    Stone stone = stoneAt(s);

    // The slope of the surface that rises by so much from pixel to pixel.
    float a = dot(s.across, s.across);
    float b = dot(s.up, s.up);
    float c = dot(s.across, s.up);
    vec2 u = vec2(b * stone.dip.x - c * stone.dip.y, a * stone.dip.y - c * stone.dip.x);
    vec3 rise = u.x * s.across + u.y * s.up;
    vec3 n = normalize(s.normal - 0.55 * length(stone.dip) * rise / max(length(rise), 1e-12));

    vec3 e = normalize(vec3(0.0, 0.0, EYE) - s.at);
    float sun = max(dot(n, LIGHT), 0.0) * s.lit;
    float fill = max(dot(n, FILL), 0.0) * s.open;
    float sky = (0.5 + 0.5 * n.y) * s.open;
    float facing = clamp(dot(n, e), 0.0, 1.0);
    vec3 colour = stone.colour * (0.15 * s.open + 0.19 * sky + 0.30 * fill + 0.68 * sun);
    float gloss = s.gloss * (0.045 + 0.55 * pow(1.0 - facing, 5.0));
    float glint = pow(max(dot(n, normalize(LIGHT + e)), 0.0), 120.0) * s.lit * s.gloss;
    colour += gloss * room(reflect(-e, n)) * mix(0.5, 1.0, s.lit) * s.open + 0.30 * glint;
    // The edge of the cut is ground, and catches the light.
    colour = mix(colour, vec3(0.62, 0.70, 0.84) * (0.45 + 0.55 * s.lit), 0.75 * line(s.rim, 0.8 * uDpr));
    return vec4(colour, 1.0) * s.covered;
  }

  void main() {
    vec2 slope = (gl_FragCoord.xy - uCentre) / uScale;
    bool rough;
    vec4 colour = look(slope, rough);
    if (rough) {
      bool ignore;
      colour = vec4(0.0);
      for (int i = 0; i < 8; i++) {
        float at = float(i);
        vec2 off = vec2((at + 0.5) / 8.0, fract(at * 0.625 + 0.3125)) - 0.5;
        colour += 0.125 * look(slope + off / uScale, ignore);
      }
    }
    if (colour.a <= 0.0) discard;
    gl_FragColor = vec4(min(colour.rgb / colour.a, vec3(1.0)), colour.a);
  }
`;

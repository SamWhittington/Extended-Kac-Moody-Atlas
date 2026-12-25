import { LONGEST } from './newton';

export const vertexShader = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/**
 * Films on the images of the walls of a chamber, in the conformal picture of the space: the ball
 * of Poincaré, the stereographic picture of the 3-sphere, or flat space itself.
 *
 * A point x of the picture is the vector X = (1 + kappa |x|², 2x), up to its length N, and a mirror
 * the sphere or plane c · X = 0. On a straight line of sight X, and so c · X, is a polynomial of
 * degree two in the length t. The line is followed from chamber to chamber by the values
 * a + b t + c t² of its four walls: it leaves through the first that vanishes, and beyond it is as if
 * reflected, which adds multiples of the value of that wall to the others.
 */
export const fragmentShader = /* glsl */ `
  precision highp float;
  precision highp sampler2D;
  precision highp sampler3D;

  uniform vec2 uSize;        // of the picture in pixels
  uniform mat4 uInverse;     // from the screen to the space of the camera
  uniform mat3 uBack;        // and on to that of the ball
  uniform float uEye;        // the distance of the camera
  uniform float uScale;      // units of the model in the radius of the ball
  uniform float uPixel;      // the size of a pixel at the distance 1
  uniform float uKappa;      // 1 hyperbolic, -1 spherical, 0 flat
  uniform vec2 uReach;       // films fade between these distances from the middle
  uniform float uBound;      // no film is shown further out
  uniform int uCells;        // in flat space, the wall of the foam: its cells are shown whole, by the
                             // distance of their centres; or -1
  uniform vec3 uFront;       // the direction that the camera looks in
  uniform float uSlab;       // where a flat group leaves directions alone, films end at this height
  uniform mat4 uWall;        // the covectors of the walls, by columns
  uniform mat4 uGram;        // the products of their normals
  uniform mat4 uEdge;        // 1/sin of the angle at each edge where films meet, or 0
  uniform mat4 uWeight;      // how strongly it is drawn
  uniform vec4 uAbsent;      // 1 for walls that are not there: their values are coordinates that
                             // the group leaves alone
  uniform vec4 uShown;       // 1 for walls with a film
  uniform vec4 uOrbit;       // the colour of each
  uniform vec3 uTint[4];
  uniform float uTinted;
  uniform float uThick;      // of the films, in nanometres
  uniform float uThread;     // of the threads, in units of the ball
  uniform float uGain;       // how brightly the films mirror the room
  uniform float uGrain;      // the size of the swirls
  uniform float uNearRoom;   // how near the walls of the room are
  uniform float uTime;
  uniform vec4 uPicked;      // the covector of the mirror picked out
  uniform float uPicking;
  uniform sampler2D uNewton;
  uniform sampler3D uSwirl;

  const float FAR = 1e9;
  const int STEPS = 220;

  struct Line {
    vec4 a, b, c;
    mat4 w;
  };

  struct Light {
    vec3 colour;
    float through;
  };

  /** Go on beyond the wall e: its value vanishes, so the values of the others stay. */
  void cross_(inout Line l, vec4 e) {
    vec4 k = 2.0 * (uGram * e);
    l.b -= k * dot(l.b, e);
    l.c -= k * dot(l.c, e);
    l.w -= outerProduct(l.w * e, k);
  }

  /** The first of the walls that has this value. */
  vec4 which(vec4 v, float x) {
    if (v.x == x) return vec4(1.0, 0.0, 0.0, 0.0);
    if (v.y == x) return vec4(0.0, 1.0, 0.0, 0.0);
    if (v.z == x) return vec4(0.0, 0.0, 1.0, 0.0);
    return vec4(0.0, 0.0, 0.0, 1.0);
  }

  float least(vec4 v) {
    return min(min(v.x, v.y), min(v.z, v.w));
  }

  /** A pane of a window in the direction at, u across and v up it: 1 inside. */
  float pane(vec3 r, vec3 at, vec3 u, vec2 size, float bars) {
    float d = dot(r, at);
    if (d <= 0.05) return 0.0;
    vec2 p = abs(vec2(dot(r, u), dot(r, cross(at, u)))) / d;
    vec2 q = smoothstep(size + 0.05, size - 0.05, p);
    vec2 bar = smoothstep(0.012, 0.045, p);
    return q.x * q.y * mix(1.0, bar.x * bar.y, bars);
  }

  /** The room that the films mirror: dim, with a tall window on the left and a lamp behind. */
  vec3 room(vec3 r) {
    vec3 c = mix(vec3(0.10, 0.10, 0.17), vec3(0.42, 0.50, 0.66), smoothstep(-0.8, 1.0, r.y));
    c += vec3(1.0, 0.97, 0.92) * 13.0 *
      pane(r, normalize(vec3(-0.62, 0.52, 0.58)), normalize(vec3(0.68, 0.0, 0.73)), vec2(0.3, 0.42), 1.0);
    c += vec3(0.75, 0.86, 1.0) * 5.0 *
      pane(r, normalize(vec3(0.80, -0.22, 0.42)), normalize(vec3(-0.46, 0.0, 0.88)), vec2(0.14, 0.5), 0.0);
    c += vec3(1.0, 0.9, 0.8) * 1.6 * smoothstep(0.55, 1.0, dot(r, normalize(vec3(0.35, 0.5, -0.8))));
    return c;
  }

  /** The share of light that one face of water reflects, and the cosine within. */
  vec2 fresnel(float cosine) {
    float inside = sqrt(1.0 - (1.0 - cosine * cosine) / (1.33 * 1.33));
    float s = (cosine - 1.33 * inside) / (cosine + 1.33 * inside);
    float p = (inside - 1.33 * cosine) / (inside + 1.33 * cosine);
    return vec2(0.5 * (s * s + p * p), inside);
  }

  /** The centre of the cell of a flat foam that the line is in: where the walls without films meet. */
  vec3 cell(mat4 w) {
    vec4 a = w[(uCells + 1) % 4], b = w[(uCells + 2) % 4], c = w[(uCells + 3) % 4];
    vec3 u = cross(b.yzw, c.yzw), v = cross(c.yzw, a.yzw), t = cross(a.yzw, b.yzw);
    return -0.5 * (a.x * u + b.x * v + c.x * t) / dot(a.yzw, u);
  }

  /** The image of a point of flat space in a wall. */
  vec3 mirror(vec3 p, vec4 wall) {
    return p - 4.0 * (wall.x + 2.0 * dot(wall.yzw, p)) * wall.yzw;
  }

  /** What the line of sight meets where it crosses the wall e at x, in the direction d. */
  void film(Line l, vec4 e, vec3 x, vec3 d, float px, out Light film_, out Light thread) {
    float square = dot(x, x);
    float N = 1.0 - uKappa * square;
    vec4 w = l.w * e;
    vec3 n = normalize(uKappa * w.x * x + w.yzw);
    float away = uKappa > 0.5 ? 2.0 * atanh(min(sqrt(square), 0.99999)) : sqrt(square);
    // In a flat foam a film shows as much as the nearer of the two cells that it parts.
    vec3 beyond = uCells < 0 ? vec3(0.0) : mirror(cell(l.w), w);
    float nearer = uCells < 0 ? away : min(length(cell(l.w)), length(beyond));
    float cosine = abs(dot(n, d));

    // Distances to the edges, along the film and from the line of sight.
    vec4 edge = uEdge * e;
    vec4 along = l.a * edge;
    vec4 bi = vec4(dot(l.b, e));
    vec4 du = (l.b - uGram * e * bi.x) * edge;
    float flat_ = uKappa == 0.0 ? 1.0 : 0.5;
    vec4 beside = along * flat_ * abs(bi) / sqrt(du * du + bi * bi + 1e-20);
    vec4 none = vec4(equal(edge, vec4(0.0)));
    along += none * FAR;
    beside += none * FAR;
    float rim = least(along) / N;

    // An edge shows as much as the nearest cell about it, on every film that meets there: also on
    // one that is not shown itself, since the one that is may be seen edge on.
    float round_ = nearer;
    if (uCells >= 0) {
      vec4 beside_ = l.w * which(beside, least(beside));
      vec3 third = mirror(beyond, beside_);
      round_ = min(nearer, min(length(third), length(mirror(third, w))));
    }
    float near = smoothstep(uReach.y, uReach.x, nearer);
    float nearEdge = smoothstep(uReach.y, uReach.x, round_);
    if (nearEdge <= 0.0) {
      film_ = thread = Light(vec3(0.0), 1.0);
      return;
    }
    // What is further off is dimmer, and more so where many films lie one behind another.
    float dim = mix(1.0, uKappa < -0.5 ? 0.75 : 0.32, smoothstep(-0.8, 0.8, dot(x, uFront) / uScale));
    near *= dim;
    nearEdge *= dim;

    float cut = 1.0;
    if (uSlab < FAR) {
      // They end on a pane of glass, or on a ring, where they have an edge too.
      vec4 v = l.a * uAbsent;
      float height = length(v) + 1e-9;
      float du_ = dot(v, l.b) / height;
      along.w = uSlab - height;
      beside.w = abs(along.w * bi.x) / sqrt(du_ * du_ + bi.x * bi.x + 1e-20);
      along.w = abs(along.w);
      float blur = 0.6 * px * (1.0 + abs(du_ / bi.x));
      cut = smoothstep(-blur, blur, uSlab - height);
    }

    // Films are thicker at their edges, drain slowly, and swirl.
    vec4 s = l.a / N;
    s /= 1.0 + 0.35 * abs(s);
    vec3 q = uGrain * (s.xyz + s.w * vec3(0.38, 0.62, -0.49));
    // The size of a pixel on the film says how much of the swirl is still seen: neighbouring pixels
    // may be at different films, so that their differences would not do.
    float grain = log2(64.0 * uGrain * px / (flat_ * N * max(cosine, 0.2)) + 1e-6);
    vec4 u = textureLod(uSwirl, q + vec3(0.0, 0.004, 0.007) * uTime, grain);
    vec4 v = textureLod(uSwirl, 1.7 * q + 0.35 * (u.xyz - 0.5) + vec3(0.006, 0.0, -0.005) * uTime, grain + 0.8);
    float thick = uThick * (0.72 + 0.9 * (v.w - 0.5) + 0.5 * (u.w - 0.5) + 0.75 * exp(-3.2 * rim));
    vec2 f = fresnel(cosine);
    float path = 2.0 * 1.33 * max(thick, 0.0) * f.y;
    vec3 newton = textureLod(uNewton, vec2(path / ${LONGEST.toFixed(1)}, 0.5), 0.0).rgb;
    vec3 most = vec3(4.0 * f.x / ((1.0 + f.x) * (1.0 + f.x)));
    vec3 mirrored = newton * most;

    // Next to its outline a film is seen edge on: there it ends within two pixels.
    float inside = uKappa == 0.0 ? FAR : cosine * cosine / (2.0 * abs(w.x) * px + 1e-9);
    float share = near * cut * smoothstep(0.0, 2.2, inside);
    if (uKappa == 0.0) share *= smoothstep(0.0, 0.06, cosine);
    // The largest bubbles, nearly flat, would hide the others behind one bright window.
    if (uKappa < -0.5) share *= mix(0.3, 1.0, smoothstep(0.05, 0.4, abs(w.x)));
    vec3 facing = dot(n, d) > 0.0 ? -n : n;
    // The room is not at infinity: along a flat film the direction to what it mirrors changes.
    vec3 colour = mirrored * room(normalize((reflect(d, facing) + uNearRoom * x / uScale) * uBack));
    colour *= uGain;
    int o = int(dot(uOrbit, e) + 0.5);
    vec3 tint = uTint[o];
    colour = mix(colour, tint * (0.02 + 1.35 * dot(colour, vec3(0.3, 0.5, 0.2))), 0.8 * uTinted);
    float picked = 0.0;
    if (uPicking > 0.5) {
      float size = length(uPicked) + length(w);
      picked = min(length(w - uPicked), length(w + uPicked)) < 1e-3 * size ? 1.0 : 0.0;
      colour = picked > 0.5 ? 1.35 * colour + 0.11 * tint : 0.8 * colour;
    }
    film_ = Light(colour * share, 1.0 - share * min(0.9, dot(mirrored, vec3(0.33))));

    // Threads of water where films meet.
    float m = least(beside);
    vec4 nearest = which(beside, m);
    float weight = max(dot(uWeight * e, nearest), uSlab < FAR ? nearest.w * 0.8 : 0.0);
    float width = weight * uThread * uScale * (uKappa > 0.5 ? N : uKappa < -0.5 ? sqrt(0.5 * N) : 1.0);
    // The line of sight and the film are taken for straight on the way to the edge: where they part
    // by more than the thread is wide, as at the outline of a bubble, it is not this thread.
    float way = dot(along, nearest) * flat_;
    float parted = uKappa == 0.0 ? 0.0 : 0.5 * way * way * abs(w.x) / width;
    float close_ = smoothstep(0.45, 0.12, parted);
    float body = max(width, 0.55 * px);
    float cover = smoothstep(body + 0.6 * px, body - 0.6 * px, m) * min(1.0, width / (0.55 * px));
    // A rod of water: a bright line along its middle, and dark flanks.
    float across = clamp(m / body, 0.0, 1.0);
    float core = exp(-across * across * 7.0);
    vec3 lit = mix(vec3(0.20, 0.27, 0.38), vec3(1.25, 1.22, 1.15), core) + 0.10 * across * across;
    lit *= (0.45 + 0.65 * min(weight, 1.2));
    float halo = 0.06 * width / (width + 0.45 * m * m / width) * smoothstep(14.0 * width, 0.0, m);
    // Where a film is cut off, the edge is its own, and seen edge on too few lines cross it there.
    bool own = uSlab < FAR && nearest.w > 0.5;
    close_ *= own ? smoothstep(0.0, 0.25, cosine) : cut;
    float shown = own ? near : nearEdge;
    cover *= close_;
    halo *= close_ * min(1.0, width / (0.55 * px));
    thread = Light(shown * (cover * lit + halo * vec3(0.6, 0.8, 1.0)), 1.0 - shown * cover);
  }

  /** Follow the line one way from the middle of the picture, as far as \`end\`. */
  Light follow(Line l, vec3 x, vec3 d, float end, float from, bool towards) {
    Light all = Light(vec3(0.0), 1.0);
    float t = 0.0;
    for (int i = 0; i < STEPS; i++) {
      vec4 root = sqrt(max(l.b * l.b - 4.0 * l.a * l.c, 0.0));
      bvec4 falls = lessThanEqual(l.b, vec4(0.0));
      vec4 first = 2.0 * l.a / max(root - l.b, 1e-20);
      vec4 second = (l.b + root) / max(-2.0 * l.c, 1e-20);
      vec4 leave = mix(second, first, falls);
      bvec4 real = greaterThanEqual(l.b * l.b, 4.0 * l.a * l.c);
      bvec4 turns = lessThan(l.c, vec4(0.0));
      // A wall whose value rises is met only if it falls again, and one that falls if it vanishes.
      leave += FAR * vec4(not(real)) + FAR * vec4(not(falls)) * vec4(not(turns));
      leave += FAR * uAbsent;
      float step_ = least(leave);
      t += step_;
      if (t > end) break;
      vec4 e = which(leave, step_);
      l.a = max(l.a + step_ * (l.b + step_ * l.c), -FAR * uAbsent) * (1.0 - e);
      l.b += 2.0 * step_ * l.c;
      if (dot(uShown, e) > 0.5) {
        Light f, h;
        vec3 at = x + t * d;
        film(l, e, at, towards ? -d : d, uPixel * (towards ? from - t : from + t), f, h);
        if (towards) {
          // Coming nearer, each film lies over all before it.
          all.colour = h.colour + h.through * (f.colour + f.through * all.colour);
          all.through *= h.through * f.through;
        } else {
          all.colour += all.through * (h.colour + h.through * f.colour);
          all.through *= h.through * f.through;
          if (all.through < 0.02) break;
        }
      }
      cross_(l, e);
    }
    return all;
  }

  void main() {
    vec2 screen = 2.0 * gl_FragCoord.xy / uSize - 1.0;
    vec4 far = uInverse * vec4(screen, 0.5, 1.0);
    vec3 d = uBack * normalize(far.xyz / far.w);
    vec3 eye = uBack * vec3(0.0, 0.0, uEye * uScale);
    // The point of the line of sight nearest to the middle.
    float from = -dot(eye, d);
    vec3 x = eye + from * d;
    float square = dot(x, x);
    float left = uBound * uBound - square;
    vec4 colour = vec4(0.0);
    if (left > 0.0) {
      vec4 X = vec4(1.0 + uKappa * square, 2.0 * x);
      Line l = Line(X * uWall, vec4(0.0, 2.0 * d) * uWall, uKappa * vec4(1.0, 0.0, 0.0, 0.0) * uWall, uWall);
      for (int i = 0; i < 90; i++) {
        float m = least(l.a + FAR * uAbsent);
        if (m >= -1e-6) break;
        vec4 e = which(l.a, m);
        l.a -= 2.0 * (uGram * e) * m;
        cross_(l, e);
      }
      l.a = max(l.a, -FAR * uAbsent);
      float end = sqrt(left);
      Light behind = follow(l, x, d, end, from, false);
      l.b = -l.b;
      Light front = follow(l, x, -d, min(end, from), from, true);
      vec3 c = front.colour + front.through * behind.colour;
      c = 1.0 - exp(-1.15 * c);
      colour = vec4(pow(c, vec3(1.0 / 2.2)), 1.0 - front.through * behind.through);
    }
    if (uKappa > 0.5) {
      // The sphere at infinity, as a rim of glass.
      float b = sqrt(square);
      float line = uPixel * from;
      float rim = smoothstep(1.0 + line, 1.0 - line, b);
      float glow = rim * (0.07 * pow(b, 14.0) + 0.16 * smoothstep(1.0 - 4.0 * line, 1.0 - line, b));
      colour.rgb += glow * vec3(0.55, 0.72, 1.0);
    }
    gl_FragColor = colour;
  }
`;

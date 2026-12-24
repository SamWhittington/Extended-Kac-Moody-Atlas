/**
 * GLSL of the light cone. A root is a point P = (t, x, y) of the slice's space (see RootCone); the
 * view moves it by uMove, an isometry of the form: a Lorentz transformation, a translation of
 * the Euclidean plane or a rotation of the sphere. Up on the screen is t.
 *
 * `uFlat` runs from the space (0) to the disk (1). The points inside the light cone slide along
 * their rays to the top of the cone, where they are the points of the Klein disk, and the disk
 * then bends into Poincaré's. Meanwhile the real roots give way to their mirrors.
 */
const common = /* glsl */ `
  uniform mat3 uMove;
  uniform float uTop;      // the cone is cut at t = ±uTop
  uniform float uUnit;     // world units per unit of the root space
  uniform float uFlat;
  uniform int uGeometry;   // 0 spherical, 1 Euclidean, 2 hyperbolic

  vec3 world(vec3 p) {
    return uUnit * vec3(p.y, p.x, -p.z);
  }

  /** A point of the disk that lies on top of the cone, from its Klein coordinates. */
  vec3 onDisk(vec2 k) {
    float bend = uGeometry == 2 ? smoothstep(0.45, 1.0, uFlat) : 0.0;
    vec2 p = mix(k, k / (1.0 + sqrt(max(1.0 - dot(k, k), 0.0))), bend);
    return uUnit * uTop * vec3(p.x, 1.0, -p.y);
  }
`;

export const beadVertex = /* glsl */ `
  attribute float aLevel;   // log of the multiplicity
  attribute vec3 aColour;
  attribute float aKind;    // 0 real, 1 null, 2 imaginary
  uniform float uSign;      // 1 for the positive roots, -1 for the negative ones
  uniform float uFade;      // t over which roots fade beyond the cut
  uniform float uLogMax;
  uniform float uPixels;    // device pixels per world unit at distance 1
  uniform float uBead;      // radius of a real root, world units
  uniform vec2 uDepth;      // distances from the camera of the near and far ends
  uniform float uDpr;
  uniform vec3 uRamp[3];
  uniform vec2 uPicked;     // the root the pointer names, and its sign
  varying vec3 vColour;
  varying float vKind;
  varying float vAlpha;
  varying float vRadius;    // of the core, as a fraction of the sprite
  varying float vPixels;
  ${common}

  void main() {
    vec3 p = uSign * (uMove * position);
    vec3 at = world(p);
    float alpha = 1.0 - smoothstep(0.0, 1.0, (abs(p.x) - uTop) / uFade);
    if (uGeometry == 0) alpha = 1.0;
    if (uFlat > 0.0) {
      if (uGeometry == 2 && aKind > 0.5) {
        vec3 above = onDisk(p.yz / max(p.x, 1e-6));
        // Along the ray: linear in the point itself, not in the disk.
        at = uFlat < 0.45
          ? mix(at, uUnit * uTop * vec3(p.y, p.x, -p.z) / max(p.x, 1e-6), smoothstep(0.0, 0.45, uFlat))
          : above;
      } else if (uGeometry != 0) {
        alpha *= 1.0 - smoothstep(0.1, 0.5, uFlat);
      }
      if (uSign < 0.0 && uGeometry != 0) alpha *= 1.0 - smoothstep(0.0, 0.25, uFlat);
    }
    float level = clamp(aLevel / uLogMax, 0.0, 1.0);
    float radius = uBead;
    vColour = aColour;
    if (aKind > 1.5) {
      radius *= 0.55 + 1.5 * level;
      vColour = level < 0.6
        ? mix(uRamp[0], uRamp[1], level / 0.6)
        : mix(uRamp[1], uRamp[2], (level - 0.6) / 0.4);
      alpha *= 0.55 + 0.45 * level;
    }
    if (gl_VertexID == int(uPicked.x) && uSign * uPicked.y > 0.0) {
      radius *= 1.5;
      vColour = mix(vColour, vec3(1.0), 0.75);
      alpha = min(1.0, 4.0 * alpha);
    }
    vec4 view = viewMatrix * vec4(at, 1.0);
    float distance_ = -view.z;
    // Far points are dimmer, which tells the front of the cone from the back.
    float far = clamp((distance_ - uDepth.x) / (uDepth.y - uDepth.x), 0.0, 1.0);
    vAlpha = alpha * mix(1.0, 0.42, mix(far, 0.0, uFlat));
    float pixels = clamp(radius * uPixels / distance_, 1.3 * uDpr, 15.0 * uDpr);
    float halo = aKind < 0.5 ? 3.0 : 2.8;
    vPixels = pixels;
    vRadius = 1.0 / halo;
    vKind = aKind;
    gl_PointSize = 2.0 * pixels * halo;
    gl_Position = alpha > 0.004 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
  }
`;

/** Beads for the real roots, soft lights for the rest. Colours are premultiplied. */
export const beadFragment = /* glsl */ `
  varying vec3 vColour;
  varying float vKind;
  varying float vAlpha;
  varying float vRadius;
  varying float vPixels;

  void main() {
    vec2 q = (gl_PointCoord * 2.0 - 1.0) / vRadius;   // 1 at the edge of the core
    float r = length(q);
    float edge = vRadius > 0.0 ? (1.0 / vRadius - r) * vRadius : 0.0;
    float rim = smoothstep(0.0, 0.35, edge);
    if (vKind < 0.5) {
      float core = 1.0 - smoothstep(1.0 - 1.2 / vPixels, 1.0 + 0.6 / vPixels, r);
      vec3 n = vec3(q.x, -q.y, sqrt(max(1.0 - r * r, 0.0)));
      float light = 0.45 + 0.65 * max(dot(n, normalize(vec3(-0.4, 0.6, 0.7))), 0.0);
      float shine = pow(max(dot(n, normalize(vec3(-0.3, 0.5, 0.85))), 0.0), 24.0);
      vec3 bead = vColour * light + 0.55 * shine;
      float glow = 0.34 * exp(-1.5 * max(r - 0.8, 0.0)) * (1.0 - core) * rim;
      gl_FragColor = vec4(bead * core + vColour * glow, core) * vAlpha;
    } else {
      float heart = exp(-1.6 * r * r);
      float glow = 0.24 * exp(-1.35 * r) * rim;
      gl_FragColor = vec4(vColour * (0.92 * heart + glow), 0.55 * heart) * vAlpha;
    }
  }
`;

/**
 * The surface (β, β) = uNorm on which roots of one length lie: a hyperboloid of one sheet, the
 * light cone (uNorm = 0), a cylinder or a sphere. uv.x runs round it and uv.y along the axis.
 */
export const shellVertex = /* glsl */ `
  uniform float uNorm;
  varying vec3 vPoint;
  varying vec3 vNormal;
  varying vec3 vView;
  ${common}

  void main() {
    float turn = 6.283185307 * uv.x;
    float along = 2.0 * uv.y - 1.0;
    float eta = uGeometry == 2 ? 1.0 : (uGeometry == 1 ? 0.0 : -1.0);
    float t = uGeometry == 0 ? sqrt(uNorm) * sin(1.570796327 * along) : uTop * along;
    // The null line of a Euclidean slice has no width of its own: it is drawn as a thin wire.
    float r = sqrt(max(uNorm + eta * t * t, uGeometry == 1 ? 1.2e-5 * uTop * uTop : 0.0));
    vPoint = vec3(t, r * cos(turn), r * sin(turn));
    vec3 at = world(vPoint);
    vNormal = vec3(vPoint.y, -eta * t, -vPoint.z);
    vView = cameraPosition - at;
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  }
`;

/** Glass that shows at grazing angles, ruled by the circles and meridians of the roots' frame. */
export const shellFragment = /* glsl */ `
  uniform mat3 uBack;       // the inverse of uMove
  uniform vec3 uColour;
  uniform float uNorm;
  uniform float uRing;      // spacing of the circles, in t
  uniform float uStrength;
  uniform float uDpr;
  varying vec3 vPoint;
  varying vec3 vNormal;
  varying vec3 vView;
  ${common}

  /** Coverage of the lines value = 0 (mod 1), w pixels wide, for a value and its rate per pixel. */
  float ruled(float wave, float rate, float w) {
    float px = abs(wave) / max(rate, 1e-6);
    // Lines closer than a few pixels merge into an even tone.
    return (1.0 - smoothstep(w - 0.6, w + 0.6, px)) * (1.0 - smoothstep(0.35, 1.1, rate));
  }

  void main() {
    vec3 n = normalize(vNormal);
    float facing = abs(dot(n, normalize(vView)));
    float glass = 0.030 + 0.30 * pow(1.0 - facing, 3.0);
    vec3 rest = uBack * vPoint;
    float turn = atan(rest.z, rest.y);
    // sin of whole numbers of half turns: continuous across the cut of atan.
    float meridian = sin(12.0 * turn);
    float circle = sin(3.141592654 * rest.x / uRing);
    float w = 0.55 * uDpr;
    float lines = max(
      ruled(meridian, fwidth(meridian), w) * (uNorm > 0.0 || uGeometry == 1 ? 1.0 : 0.6),
      ruled(circle, fwidth(circle), w));
    float end = uGeometry == 0 ? 1.0 : 1.0 - smoothstep(0.86, 1.0, abs(vPoint.x) / uTop) * 0.35;
    float away = dot(n, vView) > 0.0 ? 1.0 : 0.6;
    float light = (glass + 0.20 * lines * away) * end * uStrength;
    gl_FragColor = vec4(uColour * light, 0.0);
  }
`;

/**
 * Lines on top of the cone or on the sphere: the mirror of a real root aRoot, or for aRoot = 0
 * the rim. position.x runs along the line and position.y across it.
 */
export const mirrorVertex = /* glsl */ `
  attribute vec3 aRoot;
  attribute vec3 aColour;
  uniform vec2 uViewport;   // device pixels
  uniform float uDpr;
  uniform float uMirrors;   // opacity of the mirrors
  uniform float uRim;       // opacity of the rim
  uniform int uLine;        // the mirror the pointer names
  varying vec4 vColour;
  varying float vAcross;
  varying float vWidth;
  ${common}

  vec3 at(vec3 p, float s) {
    if (uGeometry == 0) {
      vec3 n = normalize(p);
      vec3 a = normalize(abs(n.x) < 0.9 ? cross(n, vec3(1.0, 0.0, 0.0)) : cross(n, vec3(0.0, 1.0, 0.0)));
      vec3 b = cross(n, a);
      return world(uTop * (a * cos(6.283185307 * s) + b * sin(6.283185307 * s)));
    }
    float v2 = dot(p.yz, p.yz);
    if (v2 < 1e-12) return onDisk(vec2(cos(6.283185307 * s), sin(6.283185307 * s)));
    vec2 foot = p.yz * p.x / v2;
    float half_ = sqrt(max(1.0 - dot(foot, foot), 0.0));
    vec2 along = vec2(-p.z, p.y) / sqrt(v2);
    // Closer samples towards the ends, where the arcs of the Poincaré disk turn.
    return onDisk(foot + along * half_ * sin(3.141592654 * (s - 0.5)));
  }

  void main() {
    vec3 p = uMove * aRoot;
    bool rim = dot(aRoot, aRoot) < 1e-12;
    vec3 here = at(p, position.x);
    vec4 a = projectionMatrix * viewMatrix * vec4(here, 1.0);
    vec4 b = projectionMatrix * viewMatrix * vec4(at(p, position.x + 0.004), 1.0);
    vec4 c = projectionMatrix * viewMatrix * vec4(at(p, position.x - 0.004), 1.0);
    vec2 along = (b.xy / b.w - c.xy / c.w) * uViewport;
    vec2 across = normalize(vec2(-along.y, along.x) + vec2(1e-6, 0.0));
    float opacity = rim ? uRim : uMirrors;
    // Mirrors far out in the disk are shorter than their lines are wide.
    if (uGeometry == 2 && !rim) {
      float size = sqrt(max(1.0 - p.x * p.x / max(dot(p.yz, p.yz), 1e-9), 0.0));
      opacity *= smoothstep(0.012, 0.10, size);
    }
    // A line of the plane that misses the patch shown.
    if (uGeometry == 1 && !rim) opacity *= step(p.x * p.x, dot(p.yz, p.yz));
    if (uGeometry == 0) opacity *= dot(here, cameraPosition) > 0.0 ? 1.0 : 0.28;
    bool picked = gl_InstanceID == uLine;
    vWidth = (picked ? 1.5 : 0.75) * uDpr;
    vAcross = position.y * (vWidth + 1.0);
    vColour = vec4(picked ? mix(aColour, vec3(1.0), 0.75) : aColour, picked ? 1.0 : opacity);
    a.xy += across * vAcross * 2.0 / uViewport * a.w;
    gl_Position = opacity > 0.002 || picked ? a : vec4(2.0, 2.0, 2.0, 1.0);
  }
`;

export const mirrorFragment = /* glsl */ `
  varying vec4 vColour;
  varying float vAcross;
  varying float vWidth;
  void main() {
    float cover = 1.0 - smoothstep(vWidth - 0.6, vWidth + 0.6, abs(vAcross));
    gl_FragColor = vec4(vColour.rgb, 1.0) * vColour.a * cover;
  }
`;

/** Stars brighter than the faintest seen by this factor are drawn large, with their glow. */
export const LARGE = 14;
/** Colours show the shift against one who follows this far behind at most, in rapidity. */
export const BEHIND = 0.9;

/**
 * The sky of an observer in stereographic projection from the point behind: a star with energy E, seen
 * at (a, b, c) to the right, above and ahead with a² + b² + c² = E², is drawn at z = (a, b)/(E + c).
 * Circles stay circles and stars round. Energies are in units in which the horoballs of the two
 * nearest stars touch at 1.
 */
const common = /* glsl */ `
  uniform mat4 uView;       // from the space of the group to energy, right, above, ahead
  uniform vec2 uMiddle;     // the point ahead, in clip coordinates
  uniform vec2 uClip;       // clip coordinates per unit of z
  uniform float uScale;     // pixels per unit of z
  uniform float uFaint;     // the energy of the faintest stars that are to be seen
  uniform float uListed;    // up to this energy the list is complete for this observer
  uniform vec4 uMotion;     // direction of motion, and the rapidity for the colours

  /** Ember, amber, ivory, ice and blue, by the logarithm of the Doppler factor in the direction u. */
  vec3 colourOf(vec3 u) {
    float r = uMotion.w;
    float shift = -log(cosh(r) - sinh(r) * dot(u, uMotion.xyz)) / ${BEHIND.toFixed(2)};
    vec3 near = shift > 0.0 ? vec3(0.26, 0.52, 1.0) : vec3(1.0, 0.42, 0.14);
    vec3 far = shift > 0.0 ? vec3(0.04, 0.16, 1.0) : vec3(1.0, 0.10, 0.02);
    float s = 2.0 * min(abs(shift), 1.0);
    return mix(mix(vec3(1.0, 0.89, 0.76), near, min(s, 1.0)), far, max(s - 1.0, 0.0));
  }

  /** What is seen of a star, which fades before the energy \`last\`. */
  float seen(float energy, float last) {
    return 1.0 - smoothstep(0.65, 1.0, energy / last);
  }
`;

/**
 * No other star with energy E' is nearer to one with energy E than 2/√(E E'). So the void
 * round it, clear of all the stars that are seen, has the radius 2/√(E uFaint), and its core and glow
 * are drawn in proportion to that. A core is never smaller than a pixel can show: it is dimmed instead.
 */
export const starVertex = /* glsl */ `
  ${common}
  attribute vec4 star;
  uniform float uShare;     // of the full resolution
  varying vec3 vColour;
  varying vec4 vStar;       // place in the sprite, radius of the void, and of the core, in pixels
  varying vec2 vLight;      // of the core, and of the glow

  void main() {
    vec4 n = uView * star;
    vec2 z = n.yz / (n.x + n.w);
    float bright = uFaint / n.x;
    // The projection enlarges the sky by this towards its edge, and with it the light.
    float grow = 1.0 + dot(z, z);
    float space = uScale * grow * sqrt(bright) / uFaint;
    float core = max(0.7, 0.1 * space);
    float light = seen(n.x, min(uFaint, uListed));
    float flux = 0.045 * pow(grow * bright * uShare / core, 2.0);
    vLight = light * vec2(
      min(flux, 9.0), 1.6 * smoothstep(${LARGE.toFixed(1)}, ${(12 * LARGE).toFixed(1)}, bright)
    );
    vColour = colourOf(n.yzw / n.x);
    bool here = light > 0.0 && n.x + n.w > 0.06 * n.x;
    #ifdef WIDE
      float size = 1.5 * space;
      here = here && bright >= ${LARGE.toFixed(1)};
    #else
      float size = 3.2 * core;
      here = here && bright < ${LARGE.toFixed(1)};
      gl_PointSize = 2.0 * size;
    #endif
    gl_Position = here ? vec4(uMiddle + uClip * z, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
    vStar = vec4(vec2(size), space, core);
    #ifdef WIDE
      vStar.xy *= position.xy;
      gl_Position.xy += uClip * vStar.xy / uScale;
    #endif
  }
`;

export const starFragment = /* glsl */ `
  varying vec3 vColour;
  varying vec4 vStar;
  varying vec2 vLight;

  void main() {
    #ifdef WIDE
      float r = length(vStar.xy);
    #else
      float r = length(2.0 * gl_PointCoord - 1.0) * vStar.x;
    #endif
    float s = r / vStar.z;
    float rim = max(1.0 - s * s / 2.25, 0.0);
    float core = vLight.x * exp(-0.5 * r * r / (vStar.w * vStar.w));
    float glow = vLight.y * rim * rim * (0.05 + 1.0 / (1.0 + 60.0 * s * s));
    gl_FragColor = vec4(mix(vColour, vec3(1.0), 0.18) * core + vColour * glow, 1.0);
  }
`;

export const lineVertex = /* glsl */ `
  ${common}
  attribute vec4 from;
  attribute vec4 to;
  uniform vec4 uAcross;     // for stars on a circle: the direction out of its plane
  uniform float uLines;
  uniform float uJoined;    // up to this energy stars are joined
  varying vec3 vColour;
  varying vec3 vPlace;      // pixels to the side, and from the two stars in radii of their voids
  varying float vLight;

  /** The point of the sky at the share t of the line that joins two stars. */
  vec3 along(vec4 a, vec4 b, float t) {
    #ifdef CIRCLE
      // Half the sky shows the hyperbolic plane of the three roots, and this is a line there.
      float w = tan(1.5707963 * t) * sqrt(a.x / b.x);
      vec4 n = a / w + b * w + 2.0 * uAcross;
      return n.yzw / n.x;
    #else
      vec3 u = a.yzw / a.x;
      vec3 v = b.yzw / b.x;
      float angle = 2.0 * asin(min(1.0, 0.5 * distance(u, v)));
      return normalize(sin((1.0 - t) * angle) * u + sin(t * angle) * v);
    #endif
  }

  vec2 project(vec3 u) {
    return u.xy / max(1.0 + u.z, 1e-3);
  }

  void main() {
    vec4 a = uView * from;
    vec4 b = uView * to;
    float t = mix(0.004, 0.996, position.x);
    vec3 u = along(a, b, t);
    vec2 way = normalize(project(along(a, b, t + 0.003)) - project(along(a, b, t - 0.003)));
    vLight = uLines * seen(a.x, uJoined) * seen(b.x, uJoined);
    vColour = colourOf(u);
    vec2 far = vec2(distance(u, a.yzw / a.x), distance(u, b.yzw / b.x));
    vPlace = vec3(3.0 * position.y, 0.5 * far * sqrt(vec2(a.x, b.x) * uFaint));
    vec2 z = project(u) + vec2(-way.y, way.x) * vPlace.x / uScale;
    bool here = vLight > 0.0 && u.z > -0.94;
    gl_Position = here ? vec4(uMiddle + uClip * z, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  }
`;

export const lineFragment = /* glsl */ `
  varying vec3 vColour;
  varying vec3 vPlace;
  varying float vLight;

  void main() {
    // It leaves the stars themselves free.
    vec2 ends = smoothstep(0.45, 1.3, vPlace.yz);
    float line = exp(-1.1 * vPlace.x * vPlace.x) * ends.x * ends.y;
    gl_FragColor = vec4(0.26 * vLight * line * vColour, 1.0);
  }
`;

export const screenVertex = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/** What the eye makes of the light. */
export const screenFragment = /* glsl */ `
  ${common}
  uniform sampler2D uLight;
  uniform vec2 uCentre;     // the point ahead, in pixels
  uniform vec4 uAcross;
  uniform float uHaze;      // the light of the stars that are too faint to be told apart

  float noise(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }

  void main() {
    vec2 z = (gl_FragCoord.xy - uCentre) / uScale;
    float k = dot(z, z);
    vec3 u = vec3(2.0 * z, 1.0 - k) / (1.0 + k);
    float haze = uHaze;
    #ifdef CIRCLE
      float off = dot(u, uAcross.yzw);
      haze *= exp(-250.0 * off * off) + 0.35 * exp(-20.0 * off * off);
    #endif
    vec3 light = texelFetch(uLight, ivec2(gl_FragCoord.xy), 0).rgb + haze * colourOf(u);
    vec3 c = pow(1.0 - exp(-light), vec3(1.0 / 2.2)) + (noise(gl_FragCoord.xy) - 0.5) / 255.0;
    c = clamp(c, 0.0, 1.0);
    gl_FragColor = vec4(c, max(c.r, max(c.g, c.b)));
  }
`;

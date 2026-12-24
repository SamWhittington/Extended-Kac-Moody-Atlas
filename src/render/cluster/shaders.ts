/**
 * The cones of a fan on the unit sphere. The mesh only says which cone may be under a pixel: the
 * point of the sphere is found exactly, on the ray through the pixel, and its distances to the
 * three walls give the edges and the shading. So arcs are smooth and sharp at any zoom.
 */
export const vertexShader = /* glsl */ `
  attribute float aCone;
  flat varying float vCone;
  varying vec3 vPoint;
  void main() {
    vCone = aCone;
    vPoint = position;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;

/** Texels of a cone in uCones: its walls, with the steps from the start and the inradius. */
export const TEXELS = 3;

export const fragmentShader = /* glsl */ `
  uniform sampler2D uCones;
  uniform float uWidth;      // texels in a row of uCones
  uniform bool uFar;         // the far side of the sphere, seen from within
  uniform float uOutside;    // 0 at the pole of the sphere, 1 outside it
  uniform float uOpacity;
  uniform float uDpr;
  uniform float uSteps;      // cones further from the start are not there yet
  uniform float uPicked;     // the seed shown, and the cone under the pointer
  uniform float uHover;
  uniform float uBoundary;   // slope of the Tits cone's boundary; -1 for none
  uniform vec3 uLight;
  uniform vec3 uLook;        // the middle of the view from within
  uniform vec3 uPalette[8];
  flat varying float vCone;
  varying vec3 vPoint;

  const vec3 INK = vec3(0.027, 0.035, 0.051);
  /** Where the cones are finer than the screen. */
  const vec3 LIMIT = vec3(0.075, 0.060, 0.150);

  vec4 texel(float k) {
    float at = ${TEXELS}.0 * floor(vCone + 0.5) + k;
    return texelFetch(uCones, ivec2(int(mod(at, uWidth)), int(at / uWidth)), 0);
  }

  float slopeOf(float value) {
    return max(length(vec2(dFdx(value), dFdy(value))), 1e-9);
  }

  void main() {
    vec3 ray = normalize(vPoint - cameraPosition);
    float b = dot(cameraPosition, ray);
    float c = dot(cameraPosition, cameraPosition) - 1.0;
    float disc = b * b - c;
    float root = sqrt(max(disc, 0.0));
    vec3 x = normalize(cameraPosition + ray * (uFar ? root - b : -b - root));
    // How far inside the outline of the sphere the ray passes, in pixels. The far side ends a
    // pixel earlier: two soft outlines on top of each other would make a hard one.
    float miss = sqrt(max(1.0 + c - b * b, 0.0));
    float limb = c > 0.02
      ? clamp((1.0 - miss) / slopeOf(miss) + (uFar ? -0.5 : 0.5), 0.0, 1.0)
      : 1.0;

    vec4 w0 = texel(0.0);
    vec4 w1 = texel(1.0);
    vec4 w2 = texel(2.0);
    vec3 e = vec3(dot(w0.xyz, x), dot(w1.xyz, x), dot(w2.xyz, x));
    vec3 slope = vec3(slopeOf(e.x), slopeOf(e.y), slopeOf(e.z));
    float born = clamp(uSteps - w0.w + 1.0, 0.0, 1.0);
    if (born <= 0.0 || limb <= 0.0) discard;

    vec3 px = max(e, 0.0) / slope;
    float edge = min(px.x, min(px.y, px.z));
    float nearest = max(min(e.x, min(e.y, e.z)), 0.0);
    // Pixels across the largest circle in the cone, seen here.
    float size = w1.w / min(slope.x, min(slope.y, slope.z));

    float hue = mod(w0.w * 0.75, 8.0);
    int i = int(hue);
    vec3 tone = mix(uPalette[i], uPalette[(i + 1) % 8], fract(hue));
    // A bevel along the walls, as wide as the cone allows.
    float bevel = 0.70 + 0.36 * smoothstep(0.0, 1.0, nearest / 0.24);
    vec3 colour = tone * bevel;

    bool picked = abs(vCone - uPicked) < 0.5;
    if (abs(vCone - uHover) < 0.5) colour = mix(colour, vec3(1.0), 0.16);

    float width = min(1.05 * uDpr, 0.20 * size);
    float ink = 1.0 - smoothstep(width - 0.6 * uDpr, width + 0.6 * uDpr, edge);
    colour = mix(colour, INK, 0.92 * ink * smoothstep(1.0, 4.0, size));
    colour = mix(LIMIT, colour, smoothstep(0.35 * uDpr, 3.0 * uDpr, size));

    if (picked) {
      float band = min(3.2 * uDpr, 0.45 * size);
      float line = 1.0 - smoothstep(band - 0.7 * uDpr, band + 0.7 * uDpr, edge);
      colour = mix(mix(colour, vec3(1.0), 0.10), vec3(1.0), line);
    }

    // From within the picture reaches all round: it dims away from the middle.
    colour *= mix(0.42 + 0.58 * smoothstep(-0.55, 0.62, dot(x, uLook)), 1.0, uOutside);

    // Lit like enamel from outside, more dimly on the far wall; even within.
    vec3 n = uFar ? -x : x;
    float diffuse = max(dot(n, uLight), 0.0);
    float facing = abs(dot(n, ray));
    float lit = uFar ? 0.16 + 0.20 * diffuse : 0.46 + 0.62 * diffuse;
    vec3 shaded = colour * lit;
    if (!uFar) {
      vec3 h = normalize(uLight - ray);
      shaded += 0.42 * pow(max(dot(n, h), 0.0), 70.0);
      shaded += vec3(0.30, 0.40, 0.62) * 0.55 * pow(1.0 - facing, 3.5);
    }
    colour = mix(colour, shaded, uOutside);

    if (uBoundary >= 0.0) {
      float cone = abs(x.x) - uBoundary * length(x.yz);
      float line = 1.0 - smoothstep(0.7 * uDpr, 1.7 * uDpr, abs(cone) / slopeOf(cone));
      colour = mix(colour, vec3(1.0), 0.85 * line * (uFar && uOutside > 0.5 ? 0.4 : 1.0));
    }

    float alpha = born * limb * uOpacity;
    gl_FragColor = vec4(colour * alpha, alpha);
  }
`;

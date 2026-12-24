import { foldingChunk } from './folding';

/**
 * Per-pixel picture of a rank-3 reflection group. The folded point gives the distances to the
 * mirrors and, for the uniform tiling, to the edges.
 */
export const fragmentShader = /* glsl */ `
  precision highp float;

  ${foldingChunk()}
  uniform int uMode;          // 0 mirrors, 1 uniform tiling, 2 behind the reflection graph
  uniform vec3 uWall[3];
  uniform vec4 uFace[3];      // per vertex region; alpha 0 for an ideal vertex
  uniform vec2 uRay[3];       // from the incentre towards wall i
  uniform vec2 uSectorA[3];   // region k lies counter-clockwise from A to B
  uniform vec2 uSectorB[3];
  uniform sampler2D uExtra;   // further mirrors: texel k holds a covector and its orbit
  uniform int uExtraCount;
  uniform vec3 uOrbit[4];

  const int MAX_EXTRA = 256;
  const vec3 EVEN = vec3(0.050, 0.068, 0.100);
  const vec3 ODD = vec3(0.092, 0.118, 0.170);
  const vec3 INK = vec3(0.030, 0.040, 0.060);
  const vec3 GRAPH = vec3(0.42, 0.47, 0.56);

  float cross2(vec2 a, vec2 b) {
    return a.x * b.y - a.y * b.x;
  }

  /** The mirrors of the whole Weyl group crossing the triangle, finer than its own. */
  vec3 furtherMirrors(vec3 colour, vec3 x, vec3 tx, vec3 ty, float weight) {
    for (int k = 0; k < MAX_EXTRA; k++) {
      if (k >= uExtraCount) break;
      vec4 e = texelFetch(uExtra, ivec2(k, 0), 0);
      float px = pixels(dot(e.xyz, x), dot(e.xyz, tx), dot(e.xyz, ty));
      colour = mix(colour, uOrbit[int(e.w)], 0.85 * line(px, 0.45 * weight));
    }
    return colour;
  }

  void main() {
    vec2 z = (gl_FragCoord.xy - uCentre) / uScale;
    Folded f = foldPixel(z);
    vec3 x = f.x;
    vec3 tx = f.tx;
    vec3 ty = f.ty;

    // Distances in pixels to the mirrors, to the edges of the tiling and to its vertex.
    vec3 wallPx;
    vec3 rayPx;
    vec2 d = x.yz;
    for (int i = 0; i < 3; i++) {
      wallPx[i] = wallPixels(f, i);
      rayPx[i] = pixels(cross2(uRay[i], d), cross2(uRay[i], tx.yz), cross2(uRay[i], ty.yz));
    }
    float rho = max(length(d), 1e-9);
    float vertexPx = pixels(rho, dot(d, tx.yz) / rho, dot(d, ty.yz) / rho);

    // Detail is how many pixels the chamber's inradius spans here. Below a few pixels the
    // pattern is finer than the screen, and it fades into its average tone.
    float clarity = f.inside ? smoothstep(1.2, 5.0, f.detail) : 0.0;
    float weight = mix(0.45, 1.0, smoothstep(6.0, 60.0, f.detail)) * uDpr;

    vec3 colour;
    vec3 limit;
    if (uMode == 0) {
      colour = mix(EVEN, ODD, f.flips);
      limit = mix(EVEN, ODD, 0.5) + 0.06 * (uWall[0] + uWall[1] + uWall[2]) / 3.0;
      colour = furtherMirrors(colour, x, tx, ty, weight);
      for (int i = 0; i < 3; i++) {
        float c = line(wallPx[i], 0.7 * weight);
        float glow = line(wallPx[i], 3.5 * weight) * 0.18;
        colour = mix(colour, uWall[i], max(c, glow));
      }
    } else if (uMode == 2) {
      // Behind the reflection graph: the tessellation, faint, and the whole Cayley graph in
      // grey, which is the images of the drawn graph under the stabiliser.
      colour = mix(EVEN, ODD, 0.4 * f.flips);
      limit = EVEN;
      for (int i = 0; i < 3; i++) colour = mix(colour, uWall[i], 0.35 * line(wallPx[i], 0.5 * weight));
      for (int i = 0; i < 3; i++) {
        if (dot(d, uRay[i]) >= 0.0) colour = mix(colour, GRAPH, 0.55 * line(rayPx[i], 0.55 * weight));
      }
    } else {
      vec4 face = vec4(0.0);
      for (int k = 0; k < 3; k++) {
        if (cross2(uSectorA[k], d) >= 0.0 && cross2(d, uSectorB[k]) >= 0.0) face = uFace[k];
      }
      vec3 base = mix(EVEN, face.rgb, face.a);
      float near = 1e6;
      float edge = 0.0;
      for (int i = 0; i < 3; i++) {
        if (dot(d, uRay[i]) < 0.0) continue; // only the half towards wall i is an edge
        edge = max(edge, line(rayPx[i], 0.8 * weight));
        near = min(near, rayPx[i]);
      }
      // A soft bevel along the edges, and the vertex (the orbit of the incentre) as a dot.
      base *= mix(0.72, 1.0, smoothstep(0.0, 9.0 * uDpr, near));
      colour = mix(base, INK, max(edge, line(vertexPx, 2.2 * weight)));
      colour = furtherMirrors(colour, x, tx, ty, weight);
      limit = vec3(0.16, 0.16, 0.15);
    }
    colour = mix(limit, colour, clarity);
    if (uGeometry == 0) colour *= 0.55 + 0.45 * f.height; // the sphere is lit from the viewer

    gl_FragColor = framed(colour, rimPixels(z));
  }
`;

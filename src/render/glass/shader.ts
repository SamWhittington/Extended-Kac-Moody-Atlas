import { foldingChunk } from '../disk/folding';

/** Room for the small roots; a rank-3 group of crystallographic type has at most twelve. */
export const MAX_SMALL = 16;
/** Letters of the way back to the clear pane that the shader is given. */
export const MAX_PATH = 48;

/**
 * Chambers as panes of glass, coloured by the state of the automaton after a reduced word. The
 * view stands in a chamber hC and knows a reduced word for h with its states. A pixel in huC is
 * reached from there by the letters of u, unless they undo some of h: then the walk steps back
 * along h first. The automaton itself tells, by stopping at a word that is not reduced. All
 * numbers stay small, however far hC is from C.
 */
export const glassShader = /* glsl */ `
  precision highp float;

  ${foldingChunk()}
  uniform int uPath[${MAX_PATH}];         // the last letters of the word for h
  uniform int uStates[${MAX_PATH + 1}];   // the state before each of them, and after the last
  uniform int uPathLength;
  uniform sampler2D uNext;    // per state: where each letter leads (−1: nowhere), and its bits
  uniform vec3 uMoved[${MAX_SMALL}];     // covectors of the small roots, seen from hC
  uniform int uSmallCount;
  uniform sampler2D uPanes;   // colour of each set of small roots; alpha 1 if it is picked
  uniform float uPicked;      // 1 while some panes are picked out
  uniform float uRegions;     // 1 to colour by the regions between the mirrors of small roots
  uniform float uDepth;       // the value of the nearest wall at the centre of the chamber
  uniform vec3 uAverage;      // the mean colour of the window

  const vec3 LEAD = vec3(0.028, 0.032, 0.044);

  vec3 mirrored(vec3 x, int i) {
    x -= 2.0 * dot(uCov[i], x) * uVec[i];
    if (uGeometry == 2) x.x = sqrt(1.0 + dot(x.yz, x.yz));
    return x;
  }

  /** The state, as the bits of its small roots, at a point seen from hC. */
  int stateAt(vec3 x) {
    int at = uPathLength;
    for (int attempt = 0; attempt < ${MAX_PATH}; attempt++) {
      for (int k = 0; k < ${MAX_PATH}; k++) {
        if (at == 0 || dot(uCov[uPath[at - 1]], x) >= 0.0) break;
        at--;
        x = mirrored(x, uPath[at]);
      }
      vec3 y = x;
      int state = uStates[at];
      bool reduced = true;
      for (int k = 0; k < MAX_FOLDS; k++) {
        vec3 d = vec3(dot(uCov[0], y), dot(uCov[1], y), dot(uCov[2], y));
        float m = min(d.x, min(d.y, d.z));
        if (m >= 0.0) break;
        int i = m == d.x ? 0 : (m == d.y ? 1 : 2);
        y = mirrored(y, i);
        state = int(texelFetch(uNext, ivec2(state, 0), 0)[i]);
        if (state < 0) {
          reduced = false;
          break;
        }
      }
      if (reduced || at == 0) return int(texelFetch(uNext, ivec2(max(state, 0), 0), 0).a);
      at--;
      x = mirrored(x, uPath[at]);
    }
    return 0;
  }

  /** The nearest of the edges seen so far: pixels to it, its value, and the way across it. */
  struct Edge {
    float px;
    float deep;
    vec2 across;
  };

  void nearer(inout Edge e, vec3 cov, vec3 x, vec3 tx, vec3 ty) {
    float s = dot(cov, x);
    vec2 slope = vec2(dot(cov, tx), dot(cov, ty)) * (s < 0.0 ? -1.0 : 1.0);
    float px = pixels(s, slope.x, slope.y);
    if (px < e.px) e = Edge(px, abs(s), slope / max(length(slope), 1e-9));
  }

  vec3 glassAt(vec2 z, out float detail) {
    Folded f = foldPixel(z);
    detail = f.detail;
    Edge chamber = Edge(1e6, 1e6, vec2(0.0));
    for (int i = 0; i < 3; i++) nearer(chamber, uCov[i], f.x, f.tx, f.ty);

    int state = 0;
    Edge edge = chamber;
    if (uRegions > 0.5) {
      // Which small roots are negative at the point itself, not where it folds to.
      vec3 x = uView * lift(z);
      vec3 tx;
      vec3 ty;
      tangents(z, tx, ty);
      tx = uView * tx;
      ty = uView * ty;
      edge = Edge(1e6, 1e6, vec2(0.0));
      for (int i = 0; i < ${MAX_SMALL}; i++) {
        if (i >= uSmallCount) break;
        nearer(edge, uMoved[i], x, tx, ty);
        if (dot(uMoved[i], x) < 0.0) state |= 1 << i;
      }
    } else if (f.inside) state = stateAt(uView * lift(z));
    vec4 glass = texelFetch(uPanes, ivec2(state & 255, state >> 8), 0);

    // The pane: brighter towards its middle, with a bevel that catches the light at its edge. One of
    // infinite area is thicker far from its leads, and lets less light through.
    vec3 colour = glass.rgb * (0.50 + 0.62 * smoothstep(0.0, 0.85, edge.deep / uDepth));
    if (uRegions < 0.5) colour *= max(1.0 / (1.0 + 0.42 * log2(max(edge.deep / uDepth, 1.0))), 0.4);
    float bevel = exp(-edge.px / max(0.055 * detail, 1.2 * uDpr));
    if (uGeometry == 0) bevel *= smoothstep(0.3, 0.8, f.height); // seen askew near the limb
    colour *= 1.0 + 0.55 * bevel * dot(edge.across, vec2(0.62, -0.78));
    // Leads: a dark came with a glint along its crown.
    float width = clamp(0.034 * detail, 0.35 * uDpr, 5.0 * uDpr);
    float seen = smoothstep(1.5, 5.0, detail);
    if (uRegions > 0.5) colour *= 1.0 - 0.30 * seen * line(chamber.px, 0.45 * uDpr);
    float glint = smoothstep(2.2, 4.0, width / uDpr) * exp(-pow(edge.px / (0.42 * width), 2.0));
    colour = mix(colour, LEAD + 0.13 * glint, line(edge.px, width) * seen);

    // Panes picked out shine, the others go dark.
    vec3 dim = mix(vec3(dot(colour, vec3(0.3, 0.55, 0.15))), colour, 0.45) * 0.24;
    colour = mix(colour, mix(dim, colour * 1.18, glass.a), uPicked);
    vec3 far = uRegions > 0.5 ? colour : uAverage * mix(1.0, 0.28, uPicked);
    return mix(far, colour, f.inside ? smoothstep(1.2, 3.2, detail) : 0.0);
  }

  void main() {
    vec2 z = (gl_FragCoord.xy - uCentre) / uScale;
    float rimPx = rimPixels(z);
    if (rimPx > 1.5) {
      gl_FragColor = framed(vec3(0.0), rimPx);
      return;
    }
    vec2 at = rimPx > -1.0 && uGeometry != 1 ? z * (1.0 - 1.0 / uScale) / max(length(z), 1.0) : z;
    float detail;
    vec3 colour = glassAt(at, detail);
    if (detail < 26.0 && detail > 1.2 && rimPx < -1.0) {
      // Panes a few pixels across: four samples of the pixel, on a turned grid.
      float ignore;
      vec3 sum = glassAt(z + vec2(0.125, 0.375) / uScale, ignore)
               + glassAt(z + vec2(-0.375, 0.125) / uScale, ignore)
               + glassAt(z + vec2(-0.125, -0.375) / uScale, ignore)
               + glassAt(z + vec2(0.375, -0.125) / uScale, ignore);
      colour = mix(0.25 * sum, colour, smoothstep(16.0, 26.0, detail));
    }
    // Daylight behind the window, a little stronger from above.
    float r = length(z);
    vec2 screen = (gl_FragCoord.xy - uCentre) / (uScale * (uGeometry == 1 ? 3.0 : 1.0));
    colour *= 1.06 + 0.12 * clamp(screen.y, -1.0, 1.0) - 0.10 * min(dot(screen, screen), 1.0);
    if (uGeometry == 0) colour *= 0.42 + 0.62 * sqrt(max(1.0 - r * r, 0.0));
    gl_FragColor = framed(colour, rimPx);
  }
`;

import { foldingChunk } from '../disk/folding';

/** The most standing waves a drum may have: four to a layer of the texture. */
export const MAX_LAYERS = 16;

/** Adds the standing waves up, each times a complex number, over the patches of the table. */
export const sumShader = /* glsl */ `
  precision highp float;
  precision highp sampler2DArray;

  uniform sampler2DArray uWaves;
  uniform int uLayers;
  uniform vec4 uRe[${MAX_LAYERS}];
  uniform vec4 uIm[${MAX_LAYERS}];

  void main() {
    ivec2 at = ivec2(gl_FragCoord.xy);
    vec2 sum = vec2(0.0);
    for (int l = 0; l < ${MAX_LAYERS}; l++) {
      if (l >= uLayers) break;
      vec4 w = texelFetch(uWaves, ivec3(at, l), 0);
      sum += vec2(dot(w, uRe[l]), dot(w, uIm[l]));
    }
    gl_FragColor = vec4(sum, 0.0, 1.0);
  }
`;

/**
 * The wave over the whole plane: each pixel is folded into the chamber, the wave looked up on the
 * patch that shows the point best (see Drum), and turned over with every reflection, since it
 * vanishes on the walls.
 */
export const waveShader = /* glsl */ `
  precision highp float;

  ${foldingChunk()}
  uniform sampler2D uSum;     // the wave on the patches, one below another
  uniform vec2 uPatch;        // texels of a patch
  uniform int uPatches;
  uniform vec3 uVertex[3];    // the walls i and j through the vertex of a patch, and k opposite
  uniform vec4 uAcross[3];    // the middle, the two ends, and 1 where the walls meet
  uniform vec3 uWaist[3];     // the walls that close the table, 0 for none
  uniform float uGain;        // brings the wave to about 1
  uniform float uOmega;       // its highest frequency that counts: phase per unit of length
  uniform float uWalls;       // 1 to draw the walls
  uniform float uDensity;     // 1 for |ψ|², 0 for the real part of ψ
  uniform float uPacket;      // 1 for a travelling packet, whose |ψ| is smooth
  uniform vec3 uWall[3];

  const vec3 GROUND = vec3(0.027, 0.035, 0.051);
  const vec3 BEYOND = vec3(0.034, 0.044, 0.066);
  const vec3 HOT = vec3(1.0, 0.42, 0.20);
  const vec3 COLD = vec3(0.20, 0.50, 1.0);
  const vec3 WHITE = vec3(1.0, 0.95, 0.86);
  const vec3 EMBER = vec3(0.86, 0.22, 0.10);
  const vec3 GOLD = vec3(1.0, 0.76, 0.34);

  vec4 weights(float t) {
    return vec4(t * (-0.5 + t * (1.0 - 0.5 * t)), 1.0 + t * t * (-2.5 + 1.5 * t),
                t * (0.5 + t * (2.0 - 1.5 * t)), t * t * (-0.5 + 0.5 * t));
  }

  /** Their derivatives. */
  vec4 slopes(float t) {
    return vec4(-0.5 + t * (2.0 - 1.5 * t), t * (-5.0 + 4.5 * t),
                0.5 + t * (4.0 - 4.5 * t), t * (-1.0 + 1.5 * t));
  }

  /**
   * The wave at a point of patch p, by cubic interpolation (Catmull–Rom), and the slope of its
   * real part along u and v. The weights are worked out here: those of the texture filter have
   * only eight bits, which would show in the relief.
   */
  vec2 waveAt(int p, vec2 uv, out vec2 slope) {
    vec2 texel = 2.0 + clamp(uv, 0.0, 1.0) * (uPatch - 5.0);
    vec2 base = floor(texel);
    vec2 f = texel - base;
    vec4 wx = weights(f.x);
    vec4 wy = weights(f.y);
    vec4 sx = slopes(f.x);
    vec4 sy = slopes(f.y);
    ivec2 at = ivec2(base) + ivec2(-1, int(uPatch.y) * p - 1);
    vec2 sum = vec2(0.0);
    slope = vec2(0.0);
    for (int j = 0; j < 4; j++) {
      vec2 row = vec2(0.0);
      float along = 0.0;
      for (int i = 0; i < 4; i++) {
        vec2 w = texelFetch(uSum, at + ivec2(i, j), 0).xy;
        row += wx[i] * w;
        along += sx[i] * w.x;
      }
      sum += wy[j] * row;
      slope += vec2(wy[j] * along, sy[j] * row.x);
    }
    slope *= uPatch - 5.0;
    return sum;
  }

  /**
   * The picture at z, lit as a relief by its slope across the screen if 'lit'; phase is how far
   * the wave runs across a pixel.
   */
  vec3 pictureAt(vec2 z, bool lit, out float phase) {
    Folded f = foldPixel(z);
    phase = uOmega * uInradius / max(f.detail, 1e-6);
    vec3 c = max(vec3(dot(uCov[0], f.x), dot(uCov[1], f.x), dot(uCov[2], f.x)), 0.0);
    // How the wall values change across the screen, one column for each direction.
    mat2x3 dc = mat2x3(dot(uCov[0], f.tx), dot(uCov[1], f.tx), dot(uCov[2], f.tx),
                       dot(uCov[0], f.ty), dot(uCov[1], f.ty), dot(uCov[2], f.ty));

    // The patch on which the point lies furthest towards the vertex, and the point on it.
    int patchNo = 0;
    float most = -1.0;
    vec2 uv = vec2(0.0);
    mat2 duv = mat2(0.0);
    float narrow = 1.0;       // 0 in a cusp too narrow for the wave
    for (int p = 0; p < 3; p++) {
      if (p >= uPatches) break;
      ivec3 v = ivec3(uVertex[p]);
      float apart = max(c[v.x] + c[v.y], 1e-9);
      float q = c[v.z] / apart / uAcross[p].x;
      if (uAcross[p].w == 0.0) narrow *= smoothstep(1.4, 3.4, apart * uOmega);
      if (q > most) {
        most = q;
        patchNo = p;
        float u = c[v.x] / apart;
        float end = mix(uAcross[p].y, uAcross[p].z, u) / uAcross[p].x;
        float whole = log(1.0 + end);
        bool point = uAcross[p].w > 0.5;
        uv = vec2(u, point ? q / (1.0 + q) : log(1.0 + q) / whole);
        for (int a = 0; a < 2; a++) {
          float dApart = dc[a][v.x] + dc[a][v.y];
          float du = (dc[a][v.x] - u * dApart) / apart;
          float dq = (dc[a][v.z] / uAcross[p].x - q * dApart) / apart;
          float dEnd = (uAcross[p].z - uAcross[p].y) / uAcross[p].x * du;
          duv[a] = vec2(du, point ? dq / ((1.0 + q) * (1.0 + q))
                                  : (dq / (1.0 + q) - uv.y * dEnd / (1.0 + end)) / whole);
        }
      }
    }
    float gain = uGain * (1.0 - 2.0 * f.flips);
    vec2 along;
    vec2 psi = waveAt(patchNo, uv, along) * gain;

    float light = 1.0;
    if (lit) {
      // Light from the upper left; the slope in units of the steepest one.
      vec2 slope = gain * (along * duv) / (uScale * max(phase, 1e-3));
      light = clamp(1.0 + 0.30 * dot(slope, vec2(0.7, -0.7)), 0.55, 1.5);
    }
    vec3 colour;
    vec3 average;
    if (uDensity > 0.5) {
      float a = 1.0 - exp(-0.62 * dot(psi, psi));
      colour = mix(EMBER, GOLD, a) * pow(a, 0.8) + (WHITE - GOLD) * pow(max(a - 0.6, 0.0), 1.5) * 1.6;
      average = 0.24 * EMBER;
    } else {
      float a = tanh(1.18 * abs(psi.x));
      vec3 base = psi.x > 0.0 ? HOT : COLD;
      colour = (base * pow(a, 1.1) + (WHITE - base) * pow(max(a - 0.55, 0.0), 1.5) * 1.8) * light;
      average = 0.32 * mix(HOT, COLD, 0.5);
    }
    // Where even four samples to a pixel cannot follow the wave it fades into its average tone:
    // that of a packet where it is, and dimmer towards the rim, so that no band shows there.
    average *= mix(1.0, 1.0 - exp(-1.1 * dot(psi, psi)), uPacket);
    average *= min(1.0, 2.6 / max(phase, 1e-3));
    float clarity = f.inside ? 1.0 - smoothstep(1.6, 3.1, phase) : 0.0;
    colour = GROUND + mix(average * (f.inside ? narrow : 0.6), colour, clarity);

    // Outside a closed table there is no wave: its wall, and still ground beyond.
    float beyond = 0.0;
    float waistPx = 1e6;
    for (int k = 0; k < 3; k++) {
      if (uWaist[k] == vec3(0.0)) continue;
      float s = dot(uWaist[k], f.x);
      float px = pixels(s, dot(uWaist[k], f.tx), dot(uWaist[k], f.ty));
      beyond = max(beyond, smoothstep(-0.7, 0.7, s < 0.0 ? px : -px));
      waistPx = min(waistPx, px);
    }
    float weight = mix(0.45, 1.0, smoothstep(6.0, 60.0, f.detail)) * uDpr;
    float seen = f.inside ? smoothstep(1.2, 5.0, f.detail) : 0.0;
    colour = mix(colour, BEYOND, f.inside ? beyond : 0.0);
    colour = mix(colour, RIM, 0.55 * seen * line(waistPx, 0.55 * weight));
    if (uWalls > 0.5) {
      for (int i = 0; i < 3; i++)
        colour = mix(colour, uWall[i], 0.85 * seen * line(wallPixels(f, i), 0.6 * weight));
    }
    if (uGeometry == 0) colour *= 0.55 + 0.45 * f.height; // the sphere is lit from the viewer
    return colour;
  }

  void main() {
    vec2 z = (gl_FragCoord.xy - uCentre) / uScale;
    float rimPx = rimPixels(z);
    float phase = 0.0;
    vec3 colour = rimPx > 1.5 ? vec3(0.0) : pictureAt(z, true, phase);
    if (rimPx <= 0.5 && phase > 0.6 && phase < 3.4) {
      // Four samples of the pixel, on a turned grid.
      float ignore;
      vec3 sum = pictureAt(z + vec2(0.125, 0.375) / uScale, false, ignore)
               + pictureAt(z + vec2(-0.375, 0.125) / uScale, false, ignore)
               + pictureAt(z + vec2(-0.125, -0.375) / uScale, false, ignore)
               + pictureAt(z + vec2(0.375, -0.125) / uScale, false, ignore);
      colour = mix(colour, 0.25 * sum, smoothstep(0.6, 0.9, phase));
    }
    gl_FragColor = framed(colour, rimPx);
  }
`;

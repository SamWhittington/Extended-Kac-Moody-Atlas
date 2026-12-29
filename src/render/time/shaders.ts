/** The most nodes a diagram has, and the texels of a tile for each: 14 complex numbers. */
export const NODES = 23;
export const TEXELS = 7;
/** Texels to a row of the texture. */
export const ROW = 2048;

/** A tile and its mirror image, placed on the screen; and where it is in itself, from −1 to 1. */
export const tileVertex = /* glsl */ `
  attribute vec3 aTile;
  attribute vec4 aCorners;
  attribute vec3 aLevel;
  uniform vec2 uSize;
  uniform float uScale;
  /** Where the origin of the tiles is on the screen, and that of their mirror images. */
  uniform vec2 uAbove;
  uniform vec2 uBelow;
  flat varying int vTile;
  flat varying vec3 vLevel;
  flat varying float vHalf;
  varying vec2 vZ;
  varying float vClear;
  varying float vAxis;

  void main() {
    vZ = position.xy;
    vTile = gl_InstanceID;
    vLevel = aLevel;
    vHalf = 0.5 * aTile.z * uScale;
    vClear = position.y < 0.0
      ? (position.x < 0.0 ? aCorners.x : aCorners.y)
      : (position.x < 0.0 ? aCorners.z : aCorners.w);
    // The sum is exact, so that neighbours share their sides to the last bit.
    vec2 at = (aTile.xy + 0.5 * aTile.z * position.xy) * uScale;
    vec2 px = position.z > 0.0 ? uAbove + at : uBelow + vec2(at.x, -at.y);
    vAxis = px.y - 0.5 * (uAbove.y + uBelow.y);
    gl_Position = vec4(2.0 * px / uSize - 1.0, 0.0, 1.0);
  }
`;

export const tileFragment = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp sampler2D;
  const float LOG4 = 1.3862943611;
  /** What a crowd of poles comes to, seen from afar. */
  const vec3 PALE = vec3(0.85, 0.78, 0.7);
  uniform sampler2D uSeries;
  uniform int uNodes;
  /** The neighbours j of each node i in the diagram, and −⟨α_i, α_j^∨⟩ for each. */
  uniform ivec4 uNear[${NODES}];
  uniform vec4 uTimes[${NODES}];
  uniform vec3 uColours[${NODES}];
  uniform float uScale;
  uniform float uDpr;
  uniform float uShare;
  /** Between which pixels across the solution exists on the real axis. */
  uniform vec2 uReal;
  flat varying int vTile;
  flat varying vec3 vLevel;
  flat varying float vHalf;
  varying vec2 vZ;
  varying float vClear;
  varying float vAxis;

  vec2 mul(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
  vec4 texel(int k) { return texelFetch(uSeries, ivec2(k % ${ROW}, k / ${ROW}), 0); }

  /** log(1 + x), exact also for small x. */
  float log1p(float x) {
    return abs(x) < 0.03 ? x * (1.0 - x * (0.5 - x * (0.33333333 - 0.25 * x))) : log(1.0 + x);
  }

  /** T_i − 1, T_i′/T_i and log |T_i| for every node i, and what u_i is without them. */
  vec2 rest[${NODES}];
  vec2 rate[${NODES}];
  float size[${NODES}];
  vec4 free[${NODES}];

  void evaluate() {
    for (int i = 0; i < uNodes; i++) {
      int row = (vTile * uNodes + i) * ${TEXELS};
      free[i] = texel(row);
      vec2 p = vec2(0.0);
      vec2 dp = vec2(0.0);
      for (int k = ${TEXELS - 1}; k > 0; k--) {
        vec4 c = texel(row + k);
        dp = mul(dp, vZ) + p;
        p = mul(p, vZ) + c.zw;
        dp = mul(dp, vZ) + p;
        p = mul(p, vZ) + c.xy;
      }
      vec2 w = mul(p, vZ);
      vec2 dw = mul(dp, vZ) + p;
      vec2 t = vec2(1.0 + w.x, w.y);
      rest[i] = w;
      rate[i] = vec2(dot(dw, t), dw.y * t.x - dw.x * t.y) / dot(t, t);
      size[i] = 0.5 * log1p(2.0 * w.x + dot(w, w));
    }
  }

  float modulus(int j) {
    vec4 n = uTimes[j];
    ivec4 k = uNear[j];
    return free[j].x + dot(free[j].zw, vec2(vZ.x, -vZ.y)) - 2.0 * size[j]
      + n.x * size[k.x] + n.y * size[k.y] + n.z * size[k.z] + n.w * size[k.w];
  }

  float turn(int i) { return atan(rest[i].y, 1.0 + rest[i].x); }

  float phase(int j) {
    vec4 n = uTimes[j];
    ivec4 k = uNear[j];
    return free[j].y + dot(free[j].zw, vZ.yx) - 2.0 * turn(j)
      + n.x * turn(k.x) + n.y * turn(k.y) + n.z * turn(k.z) + n.w * turn(k.w);
  }

  /** u_j′ to a pixel. */
  vec2 slope(int j) {
    vec4 n = uTimes[j];
    ivec4 k = uNear[j];
    return (free[j].zw - 2.0 * rate[j]
      + n.x * rate[k.x] + n.y * rate[k.y] + n.z * rate[k.z] + n.w * rate[k.w]) / vHalf;
  }

  /**
   * The colour of the wall j, darker round its phase and in bands of its modulus, a factor of 4
   * each; white where e^{u_j} is large to a pixel. What is finer than a pixel is averaged.
   */
  vec3 paint(int j, float re) {
    float change = length(slope(j));
    float wave = 0.5 + 0.5 * cos(vLevel.z + phase(j)) * exp(-change * change / 12.0);
    float x = vLevel.y + re / LOG4;
    float w = change / LOG4;
    float d = x - floor(x + 0.5);
    float band = mix(d + 1.0 - clamp(d / w + 0.5, 0.0, 1.0), 0.5, smoothstep(0.5, 1.5, w));
    float height = (vLevel.x + x) * LOG4 - 2.0 * log(uScale / uDpr);
    float glow = smoothstep(-6.2, -0.9, height);
    return uColours[j] * (0.05 + 1.15 * pow(wave, 2.2)) * (0.55 + 0.6 * band)
      + glow * vec3(0.9, 0.855, 0.765) * (0.25 + 1.1 * wave);
  }

  vec3 film(vec3 x) {
    return pow(clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0), vec3(1.0 / 2.2));
  }

  void main() {
    evaluate();
    int a = 0;
    int b = 0;
    float first = -1e30;
    float second = -1e30;
    for (int j = 0; j < uNodes; j++) {
      float re = modulus(j);
      if (re > first) {
        b = a;
        second = first;
        a = j;
        first = re;
      } else if (re > second) {
        b = j;
        second = re;
      }
    }
    vec3 colour = paint(a, first);
    float edge = (first - second) / max(length(slope(a) - slope(b)), 1e-12);
    if (uNodes > 1 && edge < 0.5) colour = mix(colour, paint(b, second), 0.5 - edge);
    colour = film(mix(PALE, colour, smoothstep(1.0, 2.0, vClear)));
    vec2 ends = vec2(gl_FragCoord.x - uReal.x, uReal.y - gl_FragCoord.x);
    float y = max(abs(vAxis), -min(ends.x, ends.y)) / uDpr;
    colour = mix(colour, vec3(0.02, 0.025, 0.04), 0.4 * (1.0 - smoothstep(0.5, 2.5, y)));
    colour = mix(colour, vec3(1.0), 0.8 * (1.0 - smoothstep(0.3, 1.0, y)));
    float share = uShare * smoothstep(0.0, 1.0, vClear);
    gl_FragColor = vec4(colour * share, share);
  }
`;

/** A dot on the real axis wherever another wall becomes the nearest. */
export const markVertex = /* glsl */ `
  uniform vec2 uSize;
  uniform float uDpr;

  void main() {
    gl_PointSize = 9.0 * uDpr;
    gl_Position = vec4(2.0 * position.xy / uSize - 1.0, 0.0, 1.0);
  }
`;

export const markFragment = /* glsl */ `
  uniform float uDpr;
  uniform float uShare;

  void main() {
    float r = 9.0 * length(gl_PointCoord - 0.5);
    float soft = 0.7 / uDpr;
    float white = 1.0 - smoothstep(2.2 - soft, 2.2 + soft, r);
    float all = 1.0 - smoothstep(3.6 - soft, 3.6 + soft, r);
    gl_FragColor = vec4(mix(vec3(0.03, 0.04, 0.06), vec3(1.0), white), all) * uShare;
  }
`;

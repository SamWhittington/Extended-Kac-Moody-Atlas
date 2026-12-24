import { PHASE_COLOURS } from './palette';

export const vertexShader = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const colours = PHASE_COLOURS.map((c) => {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255).toFixed(4));
  return `vec3(${r}, ${g}, ${b})`;
});

/** One factor of Θ at δ: the way down from its approach, then the series of the state reached. */
const factor = (i: number) => /* glsl */ `
  /**
   * The logarithm of |Θ_0| (Im τ)^{k/2}, which is invariant, the argument in turns, and how much
   * of its largest term the series comes to: little only near a zero. Sets the end point, the
   * turns of the automorphy factor and the unit steps, for η.
   */
  vec3 factor${i}(vec2 delta, out vec2 tau, out float turn, out float steps) {
    vec2 j = vec2(1.0, 0.0) + mul(delta, uPole[${i}]);
    tau = uBase[${i}] + over(mul(delta, uMove[${i}]), j);
    turn = -turns(j);
    steps = 0.0;
    int state = uState[${i}];
    int level = uLevel[${i}];
    float phase = 0.0;
    for (int n = 0; n < MAX_FOLDS; n++) {
      float shift = floor(tau.x + 0.5);
      if (shift != 0.0) {
        tau.x -= shift;
        steps += shift;
        int slot = int(shift - float(level) * floor(shift / float(level)));
        vec4 move = texelFetch(uMoves${i}, ivec2(slot, state), 0);
        state = int(move.x + 0.5);
        phase += move.y;
      }
      float size = dot(tau, tau);
      if (size >= 0.999999) break;
      tau = vec2(-tau.x, tau.y) / size;
      turn += turns(vec2(tau.y, -tau.x));
      vec4 move = texelFetch(uMoves${i}, ivec2(level, state), 0);
      state = int(move.x + 0.5);
      phase += move.y;
    }
    vec2 sum = vec2(0.0);
    float largest = 1e-30;
    for (int t = 0; t < uTerms[${i}]; t++) {
      vec4 a = texelFetch(uSeries${i}, ivec2(t, state), 0);
      if (a.x == 0.0 && a.y == 0.0) break;
      float e = TURN * a.z;
      vec2 term = exp(-e * tau.y) * a.xy;
      sum += mul(term, vec2(cos(e * tau.x), sin(e * tau.x)));
      largest = max(largest, length(term));
    }
    float k = uWeight[${i}];
    return vec3(
      log(max(length(sum), 1e-30)) + 0.5 * k * log(tau.y),
      phase + k * turn + turns(sum),
      length(sum) / largest
    );
  }
`;

/**
 * A modular form in colour, per pixel. The pixel gives a small complex number δ from the point of
 * reference of the view; each factor of Θ takes it to the fundamental domain by its own machine
 * (see ThetaFactor and Approach), and the phase and the invariant size |Θ| (Im τ)^{k/2} give the
 * colour. Detail finer than a pixel fades into its mean tone, by the gradients of those functions,
 * which are smooth where the folding is not.
 */
export const fragmentShader = /* glsl */ `
  precision highp float;
  precision highp int;

  uniform bool uDisk;         // the Poincaré disk; else the rosette q = z^petals
  uniform bool uCharacter;    // Θ/η^rank; else Θ
  uniform bool uZeros;
  uniform vec2 uCentre;       // of the disk, device pixels
  uniform float uScale;       // its radius, device pixels
  uniform float uDpr;
  uniform float uPetals;
  uniform vec2 uReferencePx;  // the rosette's point of reference, device pixels …
  uniform vec2 uReference;    // … in the disk …
  uniform float uHeight;      // … and Im τ there
  uniform float uRank;

  uniform int uFactors;
  uniform vec2 uBase[2];
  uniform vec2 uMove[2];
  uniform vec2 uPole[2];
  uniform int uState[2];
  uniform int uLevel[2];
  uniform int uTerms[2];
  uniform float uWeight[2];
  uniform float uPower[2];
  uniform float uPhase;       // turns of the whole picture, collected on the way to the bases
  uniform float uOffset;      // makes |Θ| (Im τ)^{k/2} that of the factors, scales included
  uniform sampler2D uMoves0;
  uniform sampler2D uMoves1;
  uniform sampler2D uSeries0;
  uniform sampler2D uSeries1;

  const float TURN = 6.283185307179586;
  const int MAX_FOLDS = 28;
  const int COLOURS = ${colours.length};
  const vec3 PHASE[COLOURS] = vec3[COLOURS](${colours.join(', ')});
  const vec3 RIM = vec3(0.32, 0.40, 0.56);

  vec2 mul(vec2 a, vec2 b) {
    return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
  }
  vec2 over(vec2 a, vec2 b) {
    return vec2(dot(a, b), a.y * b.x - a.x * b.y) / dot(b, b);
  }
  float turns(vec2 z) {
    return atan(z.y, z.x) / TURN;
  }
  ${factor(0)}
  ${factor(1)}

  /** log|η| + ¼ log Im τ, and the argument of η in turns, at a point of the fundamental domain. */
  vec2 eta(vec2 tau, float turn, float steps) {
    vec2 value = vec2(-TURN * tau.y / 24.0 + 0.25 * log(tau.y), (steps + tau.x) / 24.0 + 0.5 * turn);
    vec2 q = exp(-TURN * tau.y) * vec2(cos(TURN * tau.x), sin(TURN * tau.x));
    vec2 p = q;
    for (int n = 0; n < 3; n++) {
      vec2 f = vec2(1.0, 0.0) - p;
      value += vec2(0.5 * log(dot(f, f)), turns(f));
      p = mul(p, q);
    }
    return value;
  }

  float line(float px, float w) {
    return 1.0 - smoothstep(w - 0.6, w + 0.6, px);
  }

  /** log(1 + x), exact for small x too. */
  float log1p(float x) {
    return abs(x) < 0.03 ? x * (1.0 - x * (0.5 - x * (1.0 / 3.0 - 0.25 * x))) : log(1.0 + x);
  }

  vec3 hue(float phase) {
    float u = fract(phase + 0.5) * float(COLOURS);
    int i = min(int(u), COLOURS - 1);
    float f = u - float(i);
    return mix(PHASE[i], PHASE[(i + 1) % COLOURS], f * f * (3.0 - 2.0 * f));
  }

  /** ∫ fract from 0 to x. */
  float sawtooth(float x) {
    float n = floor(x);
    return 0.5 * n + 0.5 * (x - n) * (x - n);
  }

  void main() {
    vec2 delta;
    float outside;  // device pixels beyond the rim
    float pixel;    // the size of a pixel in the metric of the upper half plane
    if (uDisk) {
      delta = (gl_FragCoord.xy - uCentre) / uScale;
      float r = length(delta);
      outside = (r - 1.0) * uScale;
      pixel = 2.0 / (max(1.0 - r * r, 1e-7) * uScale);
      if (r > 0.99999) delta *= 0.99999 / r;
    } else {
      // z = z₀(1 + w), so τ − τ₀ = petals · log(1 + w)/2πi.
      vec2 w = over((gl_FragCoord.xy - uReferencePx) / uScale, uReference);
      vec2 z = uReference + (gl_FragCoord.xy - uReferencePx) / uScale;
      float r = max(length(z), 1e-5);
      float grow = 0.5 * log1p(max(2.0 * w.x + dot(w, w), -0.999999));
      float depth = TURN * uHeight / uPetals - grow; // −log|z|
      outside = -depth * r * uScale;
      pixel = 1.0 / (r * max(depth, 1e-9) * uScale);
      if (depth < 1e-9) grow -= 1e-9 - depth;
      delta = uPetals / TURN * vec2(atan(w.y, 1.0 + w.x), -grow);
    }

    vec3 mean = vec3(0.0);
    for (int i = 0; i < COLOURS; i++) mean += PHASE[i] / float(COLOURS);
    mean *= 0.72;
    vec3 colour = mean;
    // The gradients need the neighbours of every pixel seen: a pixel and a half more than the disk.
    if (outside < 1.5) {
      vec2 tau;
      float turn;
      float steps;
      vec3 first = factor0(delta, tau, turn, steps);
      vec3 second = vec3(0.0, 0.0, 1.0);
      vec2 value = uPower[0] * first.xy;
      if (uCharacter) value -= uRank * eta(tau, turn, steps);
      if (uFactors > 1) {
        vec2 end;
        float t;
        float s;
        second = factor1(delta, end, t, s);
        value += uPower[1] * second.xy;
      }
      value += vec2(uOffset, uPhase);

      // The bands of size: as many for every weight, their edges softened over a pixel.
      float size = value.x * 8.0 / uRank;
      float level = size * 1.4427;
      float width = clamp(fwidth(level), 1e-4, 8.0);
      float band = (sawtooth(level + 0.5 * width) - sawtooth(level - 0.5 * width)) / width;
      vec2 unit = vec2(cos(TURN * value.y), sin(TURN * value.y));
      // Turns of the phase per pixel. By the Cauchy–Riemann equations the logarithm of the size
      // changes as fast, and its differences are right even where the phase laps the pixels.
      float speed = length(vec4(dFdx(unit), dFdy(unit))) / TURN;
      speed = max(speed, length(vec2(dFdx(value.x), dFdy(value.x))) / TURN);

      // At a cusp of the character the phase runs ever faster: past what the pixels can show it
      // becomes the mean of the colours, and then sinks into the dark.
      vec3 blur = mix(mean / 0.72, vec3(0.07, 0.085, 0.17), smoothstep(0.35, 1.6, speed));
      colour = mix(hue(value.y), blur, smoothstep(0.12, 0.42, speed));
      colour *= 0.68 + 0.38 * mix(band, 0.5, smoothstep(0.6, 1.6, width));
      colour *= 0.1 + 0.9 * clamp((size + 7.0) / 6.0, 0.0, 1.0);
      if (uZeros) {
        // |f| ≈ |f′| d near a simple zero, so d = 1/|∇ log|f||.
        float d = min(
          first.z < 0.4 ? 1.0 / max(length(vec2(dFdx(first.x), dFdy(first.x))), 1e-6) : 1e6,
          second.z < 0.4 ? 1.0 / max(length(vec2(dFdx(second.x), dFdy(second.x))), 1e-6) : 1e6
        );
        float seen = smoothstep(0.30, 0.08, pixel);
        colour = mix(colour, vec3(0.02, 0.03, 0.05), seen * line(d, 6.2 * uDpr));
        colour = mix(colour, vec3(1.0), seen * line(d, 4.0 * uDpr));
      }
      // Next to the rim a pixel covers whole triangles of the tessellation: only the mean is left.
      colour = mix(colour, mean, smoothstep(0.3, 0.9, pixel));
    }

    if (outside > 0.0) {
      float halo = exp(-outside / (10.0 * uDpr)) * 0.16;
      gl_FragColor = vec4(RIM, max(halo, line(outside, 0.9 * uDpr)));
      return;
    }
    gl_FragColor = vec4(mix(colour, RIM, line(-outside, 0.9 * uDpr)), 1.0);
  }
`;

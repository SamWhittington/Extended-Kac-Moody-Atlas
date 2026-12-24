import type { TodaModel } from '../../engine/api';

/**
 * The shaders of the simulation, written out for the theory at hand: its products of roots are
 * mostly zero, and as constants they cost nothing. The fields u_i are packed four to a texture.
 */

export const vertexShader = /* glsl */ `
  in vec3 position;
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const HEAD = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp sampler2D;
`;

/** Drops added in one pass. */
export const MAX_DROPS = 8;
/** An exponential is taken as constant beyond this: nothing the drops do comes near it. */
const CAP = 5.5;
/** A drop on top of others is held back so that no u_i passes this. */
const LIMIT = 3.4;

export const groupsOf = (fields: number) => Math.ceil(fields / 4);

const real = (x: number) => {
  const s = x.toPrecision(9);
  return /[.e]/.test(s) ? s : `${s}.0`;
};

/** Component i of the fields held in the variables `name`0, `name`1, … */
const at = (name: string, i: number) => `${name}${i >> 2}.${'xyzw'[i & 3]}`;

/** Σ c_i x_i, the zeros left out. */
function combination(c: number[], x: (i: number) => string): string {
  const terms = c.flatMap((a, i) => (Math.abs(a) < 1e-12 ? [] : [`${real(a)} * ${x(i)}`]));
  return terms.length ? terms.join(' + ') : '0.0';
}

const list = (n: number, f: (i: number) => string, separator = '\n') =>
  Array.from({ length: n }, (_, i) => f(i)).join(separator);

/** The u of the dependent root, −Σ n_i u_i. */
const dependent = (t: TodaModel, name: string) =>
  `-(${combination(t.labels.slice(0, t.fields), (i) => at(name, i))})`;

/**
 * One step of the leapfrog u(t + dt) = 2u(t) − u(t − dt) + dt² (∇²u − gram · n(eᵘ − 1)), writing the
 * textures from … to − 1. The Laplacian is the nine-point one, whose error is the same in every
 * direction, so that rings stay round. A margin outside the picture soaks up what arrives there.
 */
export function stepShader(t: TodaModel, from: number, to: number): string {
  const groups = groupsOf(t.fields);
  const roots = t.fields + 1;
  const force = (j: number) =>
    j < t.fields
      ? combination(
          t.gram[j].map((x, i) => x * t.labels[i]),
          (i) => `e${i}`,
        )
      : '0.0';
  return /* glsl */ `${HEAD}
  ${list(groups, (g) => `uniform sampler2D uNow${g};`)}
  ${list(to - from, (k) => `uniform sampler2D uBefore${from + k};`)}
  uniform float uStep;   // dt
  uniform float uCell;   // the side of a cell
  uniform float uMargin; // cells
  ${list(to - from, (k) => `layout(location = ${k}) out vec4 next${from + k};`)}

  vec4 laplacian(sampler2D field, vec4 here, ivec2 p, ivec2 low, ivec2 high) {
    vec4 side = texelFetch(field, ivec2(low.x, p.y), 0) + texelFetch(field, ivec2(high.x, p.y), 0)
      + texelFetch(field, ivec2(p.x, low.y), 0) + texelFetch(field, ivec2(p.x, high.y), 0);
    vec4 corner = texelFetch(field, low, 0) + texelFetch(field, high, 0)
      + texelFetch(field, ivec2(low.x, high.y), 0) + texelFetch(field, ivec2(high.x, low.y), 0);
    return (4.0 * side + corner - 20.0 * here) / (6.0 * uCell * uCell);
  }

  float push(float u) {
    return exp(min(u, ${real(CAP)})) - 1.0;
  }

  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    ivec2 last = textureSize(uNow0, 0) - 1;
    ivec2 low = max(p - 1, ivec2(0));
    ivec2 high = min(p + 1, last);
    ${list(groups, (g) => `vec4 u${g} = texelFetch(uNow${g}, p, 0);`)}
    ${list(roots, (i) => `float e${i} = push(${i < t.fields ? at('u', i) : dependent(t, 'u')});`)}
    float edge = float(min(min(p.x, p.y), min(last.x - p.x, last.y - p.y)));
    float soak = max(0.0, 1.0 - edge / uMargin);
    float keep = 1.0 - 6.0 * soak * soak * uStep;
    ${list(to - from, (k) => {
      const g = from + k;
      return `next${g} = clamp(u${g} + keep * (u${g} - texelFetch(uBefore${g}, p, 0)) + uStep * uStep
        * (laplacian(uNow${g}, u${g}, p, low, high) - vec4(${list(4, (c) => force(4 * g + c), ', ')})),
        -60.0, 12.0);`;
    })}
  }
  `;
}

/** Adds drops, round bumps of the field, to the textures from … to − 1. */
export function dropShader(t: TodaModel, from: number, to: number): string {
  const groups = groupsOf(t.fields);
  return /* glsl */ `${HEAD}
  ${list(groups, (g) => `uniform sampler2D uFrom${g};`)}
  uniform int uCount;
  uniform vec3 uDrops[${MAX_DROPS}];             // where, in cells, and how much
  uniform vec4 uPush[${MAX_DROPS * groups}];     // the u_i of each
  uniform float uWidth;                          // twice the variance, in cells squared
  ${list(to - from, (k) => `layout(location = ${k}) out vec4 next${from + k};`)}

  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    ${list(groups, (g) => `vec4 u${g} = texelFetch(uFrom${g}, p, 0);`)}
    for (int k = 0; k < uCount; k++) {
      vec2 d = gl_FragCoord.xy - uDrops[k].xy;
      float a = uDrops[k].z * exp(-dot(d, d) / uWidth);
      ${list(groups, (g) => `u${g} += a * uPush[${groups} * k + ${g}];`)}
    }
    float top = ${dependent(t, 'u')};
    ${list(t.fields, (i) => `top = max(top, ${at('u', i)});`)}
    float scale = min(1.0, ${real(LIMIT)} / max(top, 1e-6));
    ${list(to - from, (k) => `next${from + k} = scale * u${from + k};`)}
  }
  `;
}

/**
 * The field as it is seen, between two steps: its point in the Coxeter plane, and how far it is
 * out of that plane. Beside it the size and its square, whose means tell how bright to draw it.
 */
export function planeShader(t: TodaModel): string {
  const groups = groupsOf(t.fields);
  return /* glsl */ `${HEAD}
  ${list(groups, (g) => `uniform sampler2D uNow${g};\nuniform sampler2D uBefore${g};`)}
  uniform float uPart;
  layout(location = 0) out vec4 seen;
  layout(location = 1) out vec4 sizes;

  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    ${list(groups, (g) => `vec4 u${g} = mix(texelFetch(uBefore${g}, p, 0), texelFetch(uNow${g}, p, 0), uPart);`)}
    vec2 z = vec2(
      ${combination(t.plane[0], (i) => at('u', i))},
      ${combination(t.plane[1], (i) => at('u', i))}
    );
    float all = 0.0;
    float x;
    ${t.coordinates.map((row) => `x = ${combination(row, (i) => at('u', i))}; all += x * x;`).join('\n    ')}
    float beyond = sqrt(max(all - dot(z, z), 0.0));
    float size = length(vec2(length(z), 0.45 * beyond));
    seen = vec4(z, beyond, 1.0);
    sizes = vec4(size, size * size, 0.0, 1.0);
  }
  `;
}

/** The colours round the Coxeter plane. */
export const PLANE_COLOURS = [
  '#2f6bff',
  '#17c3d4',
  '#4fe08a',
  '#ffd94a',
  '#ff6236',
  '#e8358f',
] as const;

const vec3 = (hex: string) =>
  `vec3(${[1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(4)).join(', ')})`;

/**
 * The picture: the hue is the direction in the Coxeter plane, the brightness the size of the
 * field there, silver what lies outside the plane; and the size is a relief lit from one side.
 */
export const shadeShader = /* glsl */ `${HEAD}
  uniform sampler2D uSeen;
  uniform sampler2D uSizes;
  uniform vec2 uOrigin;     // the cell at the corner of the picture
  uniform float uPerPixel;  // cells per device pixel
  uniform float uCell;
  layout(location = 0) out vec4 colour;

  const int COLOURS = ${PLANE_COLOURS.length};
  const vec3 HUE[COLOURS] = vec3[COLOURS](${PLANE_COLOURS.map(vec3).join(', ')});
  const vec3 SILVER = vec3(0.74, 0.80, 0.92);

  /** The cubic B-spline through the cells about a point, by four bilinear fetches. */
  vec3 smoothly(vec2 at) {
    vec2 size = vec2(textureSize(uSeen, 0));
    vec2 base = floor(at - 0.5) + 0.5;
    vec2 f = at - base;
    vec2 g = 1.0 - f;
    vec2 w0 = g * g * g / 6.0;
    vec2 w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0;
    vec2 w3 = f * f * f / 6.0;
    vec2 w2 = 1.0 - w0 - w1 - w3;
    vec2 a = w0 + w1;
    vec2 b = w2 + w3;
    vec2 low = (base - 1.0 + w1 / a) / size;
    vec2 high = (base + 1.0 + w3 / b) / size;
    return a.y * (a.x * textureLod(uSeen, low, 0.0).xyz + b.x * textureLod(uSeen, vec2(high.x, low.y), 0.0).xyz)
      + b.y * (a.x * textureLod(uSeen, vec2(low.x, high.y), 0.0).xyz + b.x * textureLod(uSeen, high, 0.0).xyz);
  }

  float sizeOf(vec3 seen) {
    return length(vec2(length(seen.xy), 0.45 * seen.z));
  }

  void main() {
    vec2 at = uOrigin + gl_FragCoord.xy * uPerPixel;
    vec3 seen = smoothly(at);
    vec2 slope = vec2(sizeOf(smoothly(at + vec2(1.0, 0.0))) - sizeOf(smoothly(at - vec2(1.0, 0.0))),
      sizeOf(smoothly(at + vec2(0.0, 1.0))) - sizeOf(smoothly(at - vec2(0.0, 1.0)))) / (2.0 * uCell);

    // The size of the larger part of the waves sets the exposure, however they spread and fade.
    vec2 mean = textureLod(uSizes, vec2(0.5), 20.0).xy;
    float q = max(1.7 * mean.y / max(mean.x, 1e-5), 0.012);

    float r = length(seen.xy);
    float u = (atan(seen.y, seen.x) / 6.283185307 + 0.5) * float(COLOURS);
    int i = int(u) % COLOURS;
    vec3 hue = mix(HUE[i], HUE[(i + 1) % COLOURS], fract(u));

    float strong = tanh(1.7 * pow(r / q, 1.2));
    float pale = tanh(0.55 * pow(seen.z / q, 1.3)) * (1.0 - 0.75 * strong);
    float lit = clamp(0.62 + 0.135 * (slope.x + slope.y) / q, 0.05, 1.7);
    vec3 light = hue * strong * (0.25 + 1.05 * lit) + SILVER * pale * (0.15 + 0.75 * lit);
    light += max(lit - 1.0, 0.0) * 0.8 * max(strong, pale);
    colour = vec4(light, clamp(max(strong, pale), 0.0, 1.0));
  }
`;

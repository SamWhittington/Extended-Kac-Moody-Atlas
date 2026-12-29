import { groundChunk } from './ground';
import { metalChunk } from './metal';

/** The ground in polished metal within its bezel: one line of sight for each pixel. */
export const reliefShader = /* glsl */ `
  precision highp float;
  ${groundChunk}
  ${metalChunk}

  const float BEZEL = 1.02;

  vec4 colourAt(vec2 p) {
    vec3 q = entry(p);
    float r = length(q.xy);
    if (uGeometry == 2 && r > 0.9995) {
      if (r > BEZEL) return vec4(0.0);
      float across = 2.0 * (r - 1.0) / (BEZEL - 1.0) - 1.0;
      vec3 n = normalize(vec3(0.9 * across * q.xy / r, 0.6));
      return vec4(shown(GOLD * light(reflect(-towardsEye(q), n))), 1.0);
    }
    Spot s;
    if (uGeometry == 0 && r > 1.0 || !meet(q, s)) return vec4(0.0);
    // Where the mirrors are a pixel apart the ground fades into what it shows on the whole.
    float clear = smoothstep(0.7, 2.0, s.wide);
    vec3 eye = towardsEye(s.at);
    vec3 colour = clear < 1.0 ? blurred(s, eye) : vec3(0.0);
    if (clear > 0.0) colour = mix(colour, shown(polished(s, eye)), clear);
    return vec4(colour, 1.0);
  }

  void main() {
    gl_FragColor = colourAt((gl_FragCoord.xy + uShift - uCentre) / uScale);
  }
`;

/**
 * What the lines of sight of a pixel have brought together, on the screen. While there is only one to
 * a pixel its neighbours have a share in it, which keeps thin lines whole.
 */
export const copyShader = /* glsl */ `
  uniform sampler2D uPicture;
  uniform bool uSingle;
  void main() {
    gl_FragColor = texelFetch(uPicture, ivec2(gl_FragCoord.xy), 0);
    if (!uSingle) return;
    vec2 pixel = 1.0 / vec2(textureSize(uPicture, 0));
    gl_FragColor = vec4(0.0);
    for (int k = 0; k < 4; k++) {
      vec2 corner = vec2(k % 2, k / 2);
      gl_FragColor += 0.25 * texture(uPicture, (gl_FragCoord.xy - 0.5 + corner) * pixel);
    }
  }
`;

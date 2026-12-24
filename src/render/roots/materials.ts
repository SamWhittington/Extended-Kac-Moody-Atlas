import { AdditiveBlending, LineBasicMaterial, NormalBlending, ShaderMaterial } from 'three';

/** The `time` of a picture that does not grow, or has: every root is in place. */
export const GROWN = 1e6;
/** How long a root takes to swell into place, in the units of RootScene.birth. */
const POP = 0.22;

/**
 * Round point sprites shaded as small beads. `size` is in CSS pixels; perspective cameras shrink
 * distant points, orthographic ones keep them constant.
 */
export function pointMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      pixelRatio: { value: 1 },
      perspective: { value: 0 },
      scale: { value: 1 },
      time: { value: GROWN },
    },
    vertexShader: /* glsl */ `
      attribute float size;
      attribute vec3 color;
      attribute float birth;
      uniform float pixelRatio;
      uniform float perspective;
      uniform float scale;
      uniform float time;
      varying vec3 vColor;
      varying float vSize;
      varying float vFade;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float attenuation = perspective > 0.5 ? 4.0 / -mv.z : 1.0;
        // Depth cue: points behind the centre of a 3D view dim towards the background.
        vFade = perspective > 0.5 ? clamp(1.0 - (-mv.z - 4.0) * 0.45, 0.35, 1.0) : 1.0;
        // A picture that grows: a root swells into place from its birth on, a little past its size.
        float age = clamp((time - birth) / ${POP.toFixed(3)}, 0.0, 1.0);
        float grown = age * age * (3.0 - 2.0 * age) * (1.0 + 1.2 * age * (1.0 - age));
        vSize = size * scale * pixelRatio * attenuation * grown;
        gl_PointSize = max(vSize, 1.5);
        vColor = color;
        // Not yet born: outside the view.
        gl_Position = time > birth ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vSize;
      varying float vFade;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r = length(p);
        float aa = 2.0 / max(vSize, 1.0);
        float alpha = 1.0 - smoothstep(1.0 - aa, 1.0, r);
        if (alpha <= 0.0) discard;
        // A highlight up and to the left, and a darker rim, read as a lit bead.
        float light = 0.75 + 0.35 * (1.0 - length(p - vec2(-0.35, 0.35)));
        vec3 colour = vColor * light;
        colour = mix(colour * 0.55, colour, smoothstep(1.0, 0.7, r));
        gl_FragColor = vec4(colour * vFade, alpha);
      }`,
    transparent: true,
    depthWrite: true,
    blending: NormalBlending,
  });
}

/** Thin edges that glow where they accumulate. */
export function edgeMaterial(): LineBasicMaterial {
  return new LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.3,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: true,
  });
}

/** The orbit circles of the Coxeter element, faint and cool. */
export function orbitMaterial(): LineBasicMaterial {
  return new LineBasicMaterial({
    color: 0x6f8fc8,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
}

/** A ring marking the hovered root. */
export function ringMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { pixelRatio: { value: 1 }, size: { value: 22 } },
    vertexShader: /* glsl */ `
      uniform float pixelRatio;
      uniform float size;
      void main() {
        gl_PointSize = size * pixelRatio;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      void main() {
        float r = length(gl_PointCoord * 2.0 - 1.0);
        float ring = smoothstep(0.62, 0.72, r) * (1.0 - smoothstep(0.86, 0.96, r));
        if (ring <= 0.0) discard;
        gl_FragColor = vec4(1.0, 1.0, 1.0, ring);
      }`,
    transparent: true,
    depthTest: false,
  });
}

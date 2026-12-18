import { ShaderMaterial } from 'three';

/** The sphere at infinity: dark glass, lit from the upper left, brighter towards the rim. */
export function sphereMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec3 n = normalize(vNormal);
        vec3 light = normalize(vec3(-0.5, 0.6, 0.65));
        float diffuse = max(dot(n, light), 0.0);
        float rim = pow(1.0 - max(dot(n, vView), 0.0), 2.5);
        float spec = pow(max(dot(reflect(-light, n), vView), 0.0), 40.0);
        vec3 base = vec3(0.045, 0.06, 0.09) + 0.05 * diffuse;
        vec3 colour = base + rim * vec3(0.22, 0.30, 0.45) + spec * 0.12;
        gl_FragColor = vec4(colour, 0.86);
      }`,
    transparent: true,
    depthWrite: true,
  });
}

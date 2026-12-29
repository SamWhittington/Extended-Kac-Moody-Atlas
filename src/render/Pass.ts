import {
  GLSL3,
  Mesh,
  NoBlending,
  OrthographicCamera,
  RawShaderMaterial,
  Scene,
  type IUniform,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';
import { screenTriangle } from './screen';

const vertexShader = /* glsl */ `
  in vec3 position;
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/** A full-screen pass with a fragment shader of its own, in GLSL 3. */
export class Pass {
  readonly material: RawShaderMaterial;
  private readonly scene = new Scene();

  constructor(fragmentShader: string, uniforms: Record<string, IUniform>) {
    this.material = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader,
      fragmentShader,
      uniforms,
      blending: NoBlending,
      depthTest: false,
      depthWrite: false,
    });
    this.scene.add(new Mesh(TRIANGLE, this.material));
  }

  render(renderer: WebGLRenderer, target: WebGLRenderTarget | null): void {
    renderer.setRenderTarget(target);
    renderer.render(this.scene, CAMERA);
    renderer.setRenderTarget(null);
  }

  dispose(): void {
    this.material.dispose();
  }
}

const CAMERA = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
const TRIANGLE = screenTriangle();

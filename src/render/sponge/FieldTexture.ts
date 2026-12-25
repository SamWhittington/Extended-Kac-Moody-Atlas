import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  FloatType,
  HalfFloatType,
  LinearFilter,
  Mesh,
  NoBlending,
  OrthographicCamera,
  RGBAFormat,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  WebGL3DRenderTarget,
  type WebGLRenderer,
} from 'three';
import type { SpongeField } from '../../engine/api';
import { bakeFragment, screenVertex } from './shaders';

/** A triangle that covers the screen. */
export function screenTriangle(): BufferGeometry {
  const triangle = new BufferGeometry();
  triangle.setAttribute(
    'position',
    new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
  );
  return triangle;
}

/**
 * A periodic function and its gradient over a cell of its periods, summed on the graphics card into
 * a texture of `side`³ texels. The function is taken from its middle value in units of half its
 * range, for which the short floating point numbers of the texture are precise enough.
 */
export class FieldTexture {
  private readonly target: WebGL3DRenderTarget;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly material = new ShaderMaterial({
    vertexShader: screenVertex,
    fragmentShader: bakeFragment,
    depthTest: false,
    depthWrite: false,
    blending: NoBlending,
    uniforms: {
      uTerms: { value: null as DataTexture | null },
      uCount: { value: 0 },
      uSide: { value: 1 },
      uLayer: { value: 0 },
    },
  });

  constructor(readonly side: number) {
    this.target = new WebGL3DRenderTarget(side, side, side, {
      type: HalfFloatType,
      format: RGBAFormat,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      depthBuffer: false,
    });
    const { texture } = this.target;
    texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping;
    this.material.uniforms.uSide.value = side;
    this.scene.add(new Mesh(screenTriangle(), this.material));
  }

  get texture() {
    return this.target.texture;
  }

  fill(renderer: WebGLRenderer, field: SpongeField, middle: number, half: number): void {
    const u = this.material.uniforms;
    u.uTerms.value?.dispose();
    u.uTerms.value = this.terms(field, middle, half);
    u.uCount.value = field.terms.length / 4;
    const before = renderer.getRenderTarget();
    for (let layer = 0; layer < this.side; layer++) {
      u.uLayer.value = layer;
      renderer.setRenderTarget(this.target, layer);
      renderer.render(this.scene, this.camera);
    }
    renderer.setRenderTarget(before);
  }

  dispose(): void {
    this.material.uniforms.uTerms.value?.dispose();
    this.material.dispose();
    (this.scene.children[0] as Mesh).geometry.dispose();
    this.target.dispose();
  }

  private terms({ axes, terms }: SpongeField, middle: number, half: number): DataTexture {
    const count = terms.length / 4;
    const data = new Float32Array(8 * count);
    for (let i = 0; i < count; i++) {
      const m = Array.from(terms.subarray(4 * i, 4 * i + 3));
      const constant = m.every((x) => x === 0);
      // The splines through the samples of a wave: see the shader.
      const spline = m.reduce((k, x) => (k * (2 + Math.cos((2 * Math.PI * x) / this.side))) / 3, 1);
      const c = (terms[4 * i + 3] - (constant ? middle : 0)) / half;
      data.set([...m, c / spline], 4 * i);
      const along = [0, 1, 2].map((k) => m.reduce((s, x, j) => s + x * axes[3 * j + k], 0));
      data.set(along, 4 * (count + i));
    }
    const texture = new DataTexture(data, count, 2, RGBAFormat, FloatType);
    texture.needsUpdate = true;
    return texture;
  }
}

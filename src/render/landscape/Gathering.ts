import {
  ConstantAlphaFactor,
  CustomBlending,
  HalfFloatType,
  NoBlending,
  OneMinusConstantAlphaFactor,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type IUniform,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { vertexShader } from '../disk/folding';
import type { PlaneView } from '../disk/PlaneView';
import type { Stage } from '../stage';
import { copyShader, reliefShader } from './shader';

/** Lines of sight through each pixel of a picture at rest. */
const SAMPLES = 16;
/** Lines of sight in a frame, at most: a large window on a screen with two pixels to the point. */
const LINES = 6e6;

/** Lines of sight through a pixel in one frame: as many as a screen with finer pixels would need. */
const perFrame = ({ width, height, software }: Stage): number => {
  const ratio = Math.min(devicePixelRatio, 2);
  const fitting = Math.min(4, LINES / (width * height)) / ratio ** 2;
  return software ? 1 : Math.max(1, Math.round(fitting));
};

/**
 * The picture of the ground, which grows sharper while it is at rest: each frame sends more lines of
 * sight through every pixel, and what is shown is their mean. It is kept while only the ball moves.
 */
export class Gathering {
  readonly material: ShaderMaterial;
  private readonly shift = new Vector2();
  private readonly picture = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    depthBuffer: false,
  });
  private readonly single = { value: true };
  private readonly copy = new FullScreenQuad(
    new ShaderMaterial({
      vertexShader,
      fragmentShader: copyShader,
      depthTest: false,
      blending: NoBlending,
      uniforms: { uPicture: { value: this.picture.texture }, uSingle: this.single },
    }),
  );
  /** What the picture shows, and how many samples of it there are. */
  private shown = '';
  private samples = 0;

  constructor(uniforms: Record<string, IUniform>) {
    this.material = new ShaderMaterial({
      vertexShader,
      fragmentShader: reliefShader,
      uniforms: { ...uniforms, uShift: { value: this.shift } },
      depthTest: false,
      // The k-th sample counts for 1/k, which makes a mean of them.
      blending: CustomBlending,
      blendSrc: ConstantAlphaFactor,
      blendDst: OneMinusConstantAlphaFactor,
    });
  }

  /** Draw the ground, whose shape has this name; true while there is more to gather. */
  draw(plane: PlaneView, shape: string): boolean {
    const { renderer, width, height, pixelRatio, software } = plane.stage;
    const { uView, uCentre, uScale } = this.material.uniforms;
    const now = [shape, uView.value.elements, uCentre.value.toArray(), uScale.value, pixelRatio];
    if (now.join() !== this.shown) {
      this.shown = now.join();
      this.samples = 0;
      this.picture.setSize(Math.floor(width * pixelRatio), Math.floor(height * pixelRatio));
    }
    // More are gathered at rest only, where the resolution is the full one.
    const each = perFrame(plane.stage);
    const sharp = !software && pixelRatio >= Math.min(devicePixelRatio, 2);
    const wanted = sharp ? SAMPLES : each;
    renderer.setRenderTarget(this.picture);
    for (let n = 0; n < each && this.samples < wanted; n++) {
      const k = this.samples++;
      this.shift.fromArray(offset(k));
      this.material.blendAlpha = 1 / (k + 1);
      plane.render();
    }
    renderer.setRenderTarget(null);
    this.single.value = this.samples === 1;
    this.copy.render(renderer);
    return this.samples < wanted;
  }

  dispose(): void {
    this.picture.dispose();
    this.copy.material.dispose();
    this.copy.dispose();
  }
}

/** Points spread evenly over a pixel, the first in its middle (a lattice made of the plastic number). */
const offset = (k: number) => [0.7548776662, 0.569840291].map((a) => ((k * a + 0.5) % 1) - 0.5);

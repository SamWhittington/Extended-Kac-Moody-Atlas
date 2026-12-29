import {
  AdditiveBlending,
  DepthTexture,
  HalfFloatType,
  LessEqualCompare,
  LinearFilter,
  NoBlending,
  Vector2,
  Vector4,
  WebGLRenderTarget,
  type Blending,
  type Camera,
  type IUniform,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderer,
} from 'three';
import { Pass } from '../Pass';
import { LAMPS, lamps, lit, ROOM } from './lights';
import { frameFragment, ROW } from './shaders';

/** The side of the map of the shadows of one lamp (pixels). */
const MAP = 384;

/**
 * Takes the picture under many lamps, each with a map of its shadows. Further frames of the same
 * picture, with the lamps elsewhere on their lights and the pixels shifted a little, are added to
 * the first, so that the edges of the shadows and of the shapes become smooth.
 */
export class Studio {
  readonly uniforms = {
    uLamps: { value: Array.from({ length: 3 * LAMPS }, () => new Vector4()) },
    uLit: { value: new Vector2(LAMPS, ROOM.count) },
    uMaps: { value: null as DepthTexture | null },
  } satisfies Record<string, IUniform>;
  private share = 1;
  /** Frames taken of the present picture. */
  frames = 0;
  private readonly maps: WebGLRenderTarget;
  private readonly frame = new WebGLRenderTarget(1, 1, { samples: 4 });
  private readonly sum = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
  private readonly add = pass(this.frame);
  private readonly show = pass(this.sum);
  /** Which draw of the lamps the maps hold; −1 when they are out of date. */
  private drawn = -1;

  constructor() {
    const depthTexture = new DepthTexture(ROW * MAP, ROW * MAP);
    depthTexture.compareFunction = LessEqualCompare;
    depthTexture.minFilter = depthTexture.magFilter = LinearFilter;
    this.maps = new WebGLRenderTarget(ROW * MAP, ROW * MAP, { depthTexture });
    this.uniforms.uMaps.value = depthTexture;
    this.add.material.premultipliedAlpha = true;
  }

  /** Work with a quarter of the lamps and unsmoothed edges, where drawing is slow. */
  spare(): void {
    this.share = 0.25;
    this.frame.samples = 0;
    this.uniforms.uLit.value.set(lamps(0, this.share).length / 3, lit(ROOM.count, this.share));
  }

  /** The number of lamps. */
  get count(): number {
    return this.uniforms.uLit.value.x;
  }

  /** Begin a new picture; the shadows stay as they are where only the camera has moved. */
  renew(shadows: boolean): void {
    this.frames = 0;
    if (shadows) this.drawn = -1;
  }

  take(renderer: WebGLRenderer, casters: Scene, scene: Scene, camera: PerspectiveCamera): void {
    const { width, height } = renderer.domElement;
    if (this.frame.width !== width || this.frame.height !== height)
      for (const target of [this.frame, this.sum]) target.setSize(width, height);
    if (this.drawn !== this.frames) this.light(renderer, casters, camera);
    // Within a pixel the frames are spread evenly; the first is in its middle.
    const shift = (step: number) => ((0.5 + this.frames * step) % 1) - 0.5;
    camera.projectionMatrix.elements[8] += (2 * shift(0.754878)) / width;
    camera.projectionMatrix.elements[9] += (2 * shift(0.569841)) / height;
    // The first frame is shown as it is, and begins the sum when there is a second.
    if (this.frames === 1) this.collect(renderer, NoBlending);
    renderer.setRenderTarget(this.frame);
    renderer.render(scene, camera);
    if (this.frames) this.collect(renderer, AdditiveBlending);
    const { uFrames, uShare } = this.show.material.uniforms;
    uFrames.value = (this.frames ? this.sum : this.frame).texture;
    uShare.value = 1 / ++this.frames;
    this.show.render(renderer, null);
  }

  dispose(): void {
    this.maps.depthTexture!.dispose();
    for (const x of [this.maps, this.frame, this.sum, this.add, this.show]) x.dispose();
  }

  /** Add the last frame to the sum, or begin it. */
  private collect(renderer: WebGLRenderer, blending: Blending): void {
    renderer.autoClear = false;
    this.add.material.blending = blending;
    this.add.render(renderer, this.sum);
    renderer.autoClear = true;
  }

  private light(renderer: WebGLRenderer, casters: Scene, camera: Camera): void {
    lamps(this.frames, this.share).forEach((v, i) => this.uniforms.uLamps.value[i].copy(v));
    renderer.setRenderTarget(this.maps);
    renderer.render(casters, camera);
    this.drawn = this.frames;
  }
}

const pass = (from: WebGLRenderTarget) =>
  new Pass(frameFragment, { uFrames: { value: from.texture }, uShare: { value: 1 } });

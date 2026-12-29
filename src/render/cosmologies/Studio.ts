import {
  DepthTexture,
  LessEqualCompare,
  LinearFilter,
  Matrix4,
  OrthographicCamera,
  Vector3,
  WebGLRenderTarget,
  type Scene,
  type WebGLRenderer,
} from 'three';

/** Half the width of what the lamps light, and the side of the map of a lamp’s shadows. */
const SPAN = 1.25;
const SIDE = 512;
export const [ACROSS, DOWN] = [4, 3];

const KEY = [0.38, 0.36, 0.33];
const COOL = [0.15, 0.25, 0.42];
const WARM = [0.3, 0.15, 0.11];
const SKY = [0.17, 0.2, 0.26];
/**
 * The lamps, in the space of the camera: towards each, and its light. The first five stand for the
 * large window above, two each for the cool light on the left and the warm one on the right, and
 * the rest for the room.
 */
export const LAMPS: [number[], number[]][] = [
  [[-0.45, 0.75, 0.55], KEY],
  [[-0.75, 0.62, 0.5], KEY],
  [[-0.1, 0.85, 0.55], KEY],
  [[-0.45, 0.55, 0.85], KEY],
  [[-0.5, 0.9, 0.2], KEY],
  [[-0.95, -0.05, 0.25], COOL],
  [[-0.9, 0.3, -0.1], COOL],
  [[0.8, -0.35, 0.2], WARM],
  [[0.85, 0.2, -0.1], WARM],
  [[0.25, 0.5, 0.9], SKY],
  [[0.1, -0.7, 0.7], SKY],
  [[0.35, 0.9, -0.2], SKY],
];

/**
 * Twelve lamps that each cast shadows: together a soft light, and dark where little of it comes. The
 * shadows of what stands still are kept from frame to frame, and those of the rest added to them.
 */
export class Studio {
  private readonly cameras: OrthographicCamera[];
  private readonly shadows = maps();
  private readonly kept = maps();
  /** What the kept shadows are of. */
  private of = '';
  private side = SIDE;
  readonly uniforms;

  constructor() {
    const towards = LAMPS.map(([d]) => new Vector3().fromArray(d).normalize());
    this.cameras = towards.map((d) => {
      const camera = new OrthographicCamera(-SPAN, SPAN, SPAN, -SPAN, 0.1, 6);
      camera.position.copy(d).multiplyScalar(3);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      return camera;
    });
    this.uniforms = {
      uShadow: { value: this.shadows.depthTexture },
      uTowards: { value: towards },
      uLight: { value: LAMPS.map(([, c]) => new Vector3().fromArray(c)) },
      // The lamp whose shadows each has, itself or one before it.
      uCaster: { value: LAMPS.map((_, i) => i) },
      // Into the map of the shadows of each lamp.
      uLamp: {
        value: this.cameras.map((c) =>
          new Matrix4()
            .makeTranslation(0.5, 0.5, 0.5)
            .scale(new Vector3(0.5, 0.5, 0.5))
            .multiply(c.projectionMatrix)
            .multiply(c.matrixWorldInverse),
        ),
      },
    };
  }

  /** Where drawing is slow: one lamp of each light casts shadows, on a smaller map. */
  spare(): void {
    this.uniforms.uCaster.value = [0, 0, 0, 0, 0, 5, 5, 7, 7, 9, 9, 9];
    this.side = SIDE / 2;
    for (const t of [this.shadows, this.kept]) t.setSize(ACROSS * this.side, DOWN * this.side);
  }

  /** Get the shaders of what casts shadows ready, without holding up the page. */
  async compile(renderer: WebGLRenderer, scene: Scene): Promise<void> {
    renderer.setRenderTarget(this.shadows);
    const ready = renderer.compileAsync(scene, this.cameras[0]);
    renderer.setRenderTarget(null);
    await ready;
  }

  /** The shadows of both scenes. Those of the first are as before while `state` is the same. */
  cast(renderer: WebGLRenderer, still: Scene, moving: Scene, state: string): void {
    if (state !== this.of) this.draw(renderer, still, this.kept);
    this.of = state;
    renderer.copyTextureToTexture(this.kept.depthTexture!, this.shadows.depthTexture!);
    renderer.autoClear = false;
    this.draw(renderer, moving, this.shadows);
    renderer.autoClear = true;
  }

  dispose(): void {
    for (const t of [this.shadows, this.kept]) {
      t.depthTexture?.dispose();
      t.dispose();
    }
  }

  private draw(renderer: WebGLRenderer, scene: Scene, to: WebGLRenderTarget): void {
    const { side } = this;
    this.cameras.forEach((camera, i) => {
      if (this.uniforms.uCaster.value[i] !== i) return;
      to.viewport.set((i % ACROSS) * side, Math.floor(i / ACROSS) * side, side, side);
      to.scissor.copy(to.viewport);
      renderer.setRenderTarget(to);
      renderer.render(scene, camera);
    });
    renderer.setRenderTarget(null);
  }
}

/** A map of shadows for each lamp, side by side. */
function maps(): WebGLRenderTarget {
  const [width, height] = [ACROSS * SIDE, DOWN * SIDE];
  const depthTexture = new DepthTexture(width, height);
  depthTexture.compareFunction = LessEqualCompare;
  depthTexture.minFilter = depthTexture.magFilter = LinearFilter;
  const target = new WebGLRenderTarget(width, height, { depthTexture });
  target.scissorTest = true;
  return target;
}

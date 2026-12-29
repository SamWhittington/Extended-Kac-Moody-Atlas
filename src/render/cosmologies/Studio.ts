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

/** Twelve lamps that each cast shadows: together a soft light, and dark where little of it comes. */
export class Studio {
  private readonly cameras: OrthographicCamera[];
  private readonly shadows: WebGLRenderTarget;
  readonly uniforms;

  constructor() {
    const depthTexture = new DepthTexture(ACROSS * SIDE, DOWN * SIDE);
    depthTexture.compareFunction = LessEqualCompare;
    depthTexture.minFilter = depthTexture.magFilter = LinearFilter;
    this.shadows = new WebGLRenderTarget(ACROSS * SIDE, DOWN * SIDE, { depthTexture });
    this.shadows.scissorTest = true;
    const towards = LAMPS.map(([d]) => new Vector3().fromArray(d).normalize());
    this.cameras = towards.map((d) => {
      const camera = new OrthographicCamera(-SPAN, SPAN, SPAN, -SPAN, 0.1, 6);
      camera.position.copy(d).multiplyScalar(3);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      return camera;
    });
    this.uniforms = {
      uShadow: { value: depthTexture },
      uTowards: { value: towards },
      uLight: { value: LAMPS.map(([, c]) => new Vector3().fromArray(c)) },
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

  /** Get the shaders of what casts shadows ready, without holding up the page. */
  async compile(renderer: WebGLRenderer, scene: Scene): Promise<void> {
    renderer.setRenderTarget(this.shadows);
    const ready = renderer.compileAsync(scene, this.cameras[0]);
    renderer.setRenderTarget(null);
    await ready;
  }

  cast(renderer: WebGLRenderer, scene: Scene): void {
    this.cameras.forEach((camera, i) => {
      const [x, y] = [i % ACROSS, Math.floor(i / ACROSS)];
      this.shadows.viewport.set(x * SIDE, y * SIDE, SIDE, SIDE);
      this.shadows.scissor.copy(this.shadows.viewport);
      renderer.setRenderTarget(this.shadows);
      renderer.render(scene, camera);
    });
    renderer.setRenderTarget(null);
  }

  dispose(): void {
    this.shadows.depthTexture?.dispose();
    this.shadows.dispose();
  }
}

import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  HalfFloatType,
  InstancedBufferGeometry,
  Matrix4,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector4,
  WebGLRenderTarget,
} from 'three';
import type { LatticeSky } from '../../engine/api';
import type { Row16 } from '../matrix';
import type { Stage } from '../stage';
import { pairLines, pairsUpTo, starPoints, starSquares, starsUpTo } from './geometry';
import type { Journey } from './journey';
import type { Frame } from './projection';
import {
  BEHIND,
  LARGE,
  lineFragment,
  lineVertex,
  screenFragment,
  screenVertex,
  starFragment,
  starVertex,
} from './shaders';

/** The stars that are seen have this many device pixels each, on the average … */
const ROOM = 100;
/** … but no more than this energy, where stars are few. */
const MOST = 480;
/** Lines join stars up to this share of the energy of the faintest. */
const JOINED = 0.09;

/** The stars and lines on the graphics card: their light is added up, and then exposed. */
export class SkyPicture {
  /** The unit of energy of the shaders: where the horoballs of two nearest stars touch, both have it. */
  unit = 1;
  /** Stars beyond the first so many of the list are too faint to be seen. */
  near = 0;
  readonly uniforms = {
    uView: { value: new Matrix4() },
    uMiddle: { value: new Vector2() },
    uCentre: { value: new Vector2() },
    uClip: { value: new Vector2() },
    uScale: { value: 1 },
    uFaint: { value: 1 },
    uListed: { value: 1 },
    uJoined: { value: 1 },
    uShare: { value: 1 },
    uMotion: { value: new Vector4() },
    uAcross: { value: new Vector4() },
    uLines: { value: 0 },
    uHaze: { value: 0 },
    uLight: { value: null as unknown },
  };
  private readonly light = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    depthBuffer: false,
  });
  private readonly small = new Points(new BufferGeometry(), this.glowing(starVertex, starFragment));
  private readonly large = new Mesh(
    new InstancedBufferGeometry(),
    this.glowing(starVertex, starFragment, { WIDE: 1 }),
  );
  private readonly lines = new Mesh(
    new InstancedBufferGeometry(),
    this.glowing(lineVertex, lineFragment),
  );
  private readonly screen = new Mesh(
    new BufferGeometry(),
    new ShaderMaterial({
      vertexShader: screenVertex,
      fragmentShader: screenFragment,
      uniforms: this.uniforms,
      depthTest: false,
    }),
  );
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly stars = new Scene();
  private readonly eye = new Scene();

  constructor() {
    const corners = new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]);
    this.screen.geometry.setAttribute('position', new BufferAttribute(corners, 3));
    this.uniforms.uLight.value = this.light.texture;
    for (const o of this.objects) o.frustumCulled = false;
    this.stars.add(this.small, this.large, this.lines);
    this.eye.add(this.screen);
  }

  show(sky: LatticeSky): void {
    this.unit = sky.product === null ? 1 : Math.sqrt(-sky.product / 2);
    for (const o of [this.small, this.large, this.lines]) o.geometry.dispose();
    this.small.geometry = starPoints(sky);
    this.large.geometry = starSquares(sky);
    this.lines.geometry = pairLines(sky);
    this.uniforms.uHaze.value = !sky.dense ? 0 : sky.shape === 'circle' ? 0.042 : 0.0018;
    for (const { material } of [this.screen, this.lines]) {
      material.defines = sky.shape === 'circle' ? { CIRCLE: 1 } : {};
      material.needsUpdate = true;
    }
  }

  resize({ width, height, pixelRatio }: Stage, { cx, cy, scale }: Frame, sky: LatticeSky): void {
    const side = (length: number) => Math.max(1, Math.floor(length * pixelRatio));
    this.light.setSize(side(width), side(height));
    const u = this.uniforms;
    u.uMiddle.value.set((2 * cx) / width - 1, 1 - (2 * cy) / height);
    u.uCentre.value.set(cx * pixelRatio, (height - cy) * pixelRatio);
    u.uClip.value.set((2 * scale) / width, (2 * scale) / height);
    u.uScale.value = scale * pixelRatio;
    // The stars stay the same where a slow machine lowers the resolution.
    const full = Math.min(window.devicePixelRatio, 2);
    u.uShare.value = pixelRatio / full;
    // The whole sky would cover π scale² pixels, if it were as large as it is ahead; and the stars with
    // energies up to E are about count · (E/reach)².
    const wanted = (Math.PI * (scale * full) ** 2) / ROOM;
    u.uFaint.value = Math.min(MOST, (sky.reach / this.unit) * Math.sqrt(wanted / sky.count));
  }

  draw({ renderer }: Stage, sky: LatticeSky, journey: Journey): void {
    const u = this.uniforms;
    const { view, motion, rapidity } = journey;
    // From energies here to those in the middle of the chamber, by which the lists are sorted.
    const stretch = this.unit * journey.stretch;
    u.uView.value.set(...(view.flat() as Row16)).multiplyScalar(1 / this.unit);
    u.uMotion.value.set(motion[0], motion[1], motion[2], Math.min(rapidity, BEHIND));
    u.uAcross.value.fromArray(view.map((row) => row[3]));
    u.uListed.value = Math.min(sky.reach / stretch, 1e6);
    u.uJoined.value = Math.min(JOINED * u.uFaint.value, sky.near / stretch);
    this.near = starsUpTo(sky, u.uFaint.value * stretch);
    this.small.geometry.setDrawRange(0, this.near);
    this.large.geometry.instanceCount = starsUpTo(sky, (u.uFaint.value / LARGE) * stretch);
    this.lines.geometry.instanceCount = pairsUpTo(sky, u.uJoined.value * stretch);
    this.lines.visible = u.uLines.value > 0;
    renderer.setRenderTarget(this.light);
    renderer.render(this.stars, this.camera);
    renderer.setRenderTarget(null);
    renderer.render(this.eye, this.camera);
  }

  dispose(): void {
    for (const { geometry, material } of this.objects) {
      geometry.dispose();
      material.dispose();
    }
    this.light.dispose();
  }

  private get objects() {
    return [this.small, this.large, this.lines, this.screen];
  }

  private glowing(vertexShader: string, fragmentShader: string, defines = {}): ShaderMaterial {
    return new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: this.uniforms,
      defines,
      blending: AdditiveBlending,
      side: DoubleSide,
      depthTest: false,
      transparent: true,
    });
  }
}

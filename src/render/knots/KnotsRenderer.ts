import {
  BufferGeometry,
  CustomBlending,
  DepthTexture,
  DoubleSide,
  InstancedBufferGeometry,
  LessEqualCompare,
  LinearFilter,
  Matrix4,
  Mesh,
  OneFactor,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  type IUniform,
  type ShaderMaterialParameters,
  type Texture,
} from 'three';
import type { Knots } from '../../engine/api';
import { apply } from '../../math/forms';
import type { Point } from '../disk/gestures';
import { BallCamera } from '../sphere3/BallCamera';
import { unroll } from '../sphere3/projection';
import { SphereView } from '../sphere3/SphereView';
import { strandGeometry } from '../sphere3/strands';
import { beadGeometry, glassGeometry, lightGeometry } from './geometry';
import { opening } from './opening';
import { paints, tonesOf, type KnotColouring } from './palette';
import {
  beadFragment,
  beadVertex,
  depthFragment,
  glassFragment,
  glassVertex,
  lightFragment,
  lightVertex,
  SIDES,
  strandFragment,
  strandVertex,
} from './shaders';
import { pairOf, phases, strands } from './strands';

const SHADOW = 2048;
/** Half the width of what the lamp lights. */
const SPAN = 1.08;
const LAMP = new Vector3(-0.45, 0.66, 0.6).normalize();
/** A light takes this long from one root to the next (ms). */
const STEP_MS = 3200;
/** So many sheets of glass are drawn in full. */
const SHEETS = 4;
/** A bead this near the pointer is under it (CSS pixels). */
const REACH = 11;

export interface BeadHover extends Point {
  bead: number;
  width: number;
}

export interface KnotLook {
  colour: KnotColouring;
  glass: boolean;
}

/**
 * Curves on the 3-sphere as strands of enamel with a bead at every root, in a ball. The strands
 * and beads are given once, on the 3-sphere; the vertex shader turns and unrolls them, so that a
 * turn of the 3-sphere costs no more than one of the ball.
 */
export class KnotsRenderer {
  private readonly view: SphereView;
  private readonly quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly lamp = new OrthographicCamera(-SPAN, SPAN, SPAN, -SPAN, 0.1, 6);
  private readonly shadow: WebGLRenderTarget;
  private readonly shared: Record<string, IUniform> = {
    uTurn: { value: new Matrix4() },
    uRadius: { value: 0.02 },
    uPoints: { value: null as Texture | null },
    uShadow: { value: null as Texture | null },
    uLamp: { value: new Matrix4() },
    uLight: { value: LAMP },
    uTone: { value: paints(['#ffffff']) },
    uEye: { value: BallCamera.DISTANCE },
    uHover: { value: -1 },
    uPicked: { value: -1 },
    uGlass: { value: 1 },
    uTime: { value: 0 },
    uRunning: { value: 0 },
    uPhases: { value: null as Texture | null },
    uTurns: { value: new Vector2() },
    uKind: { value: 0 },
    uRate: { value: 0 },
  };
  private readonly strands = this.mesh(strandVertex, strandFragment);
  private readonly beads = this.mesh(beadVertex, beadFragment);
  private readonly glass = this.mesh(glassVertex, glassFragment, { side: DoubleSide });
  private readonly lights = this.mesh(lightVertex, lightFragment);
  /** What casts shadows: the strands and beads again. */
  private readonly casters = [
    this.mesh(strandVertex, depthFragment),
    this.mesh(beadVertex, depthFragment),
  ];
  private readonly scene = new Scene();
  private readonly lit = new Scene();
  private data: Knots | null = null;
  private look: KnotLook = { colour: 'torus', glass: false };
  private running = false;
  private speed = 1;

  constructor(
    host: HTMLElement,
    private readonly onHover: (hover: BeadHover | null) => void,
  ) {
    this.view = new SphereView(host, {
      draw: (ms) => this.draw(ms),
      point: (at) => (at ? this.pick(at) : this.setHover(-1)),
      reset: () => (this.shared.uTime.value = 0),
    });
    this.scene.add(this.strands, this.beads, this.glass, this.lights);
    this.lit.add(...this.casters);
    this.glass.renderOrder = 1;
    this.lights.renderOrder = 2;
    // Light is added to what is behind it, in any order.
    for (const m of [this.glass.material, this.lights.material])
      Object.assign(m, {
        transparent: true,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneFactor,
      });
    const depthTexture = new DepthTexture(SHADOW, SHADOW);
    depthTexture.compareFunction = LessEqualCompare;
    depthTexture.minFilter = depthTexture.magFilter = LinearFilter;
    this.shadow = new WebGLRenderTarget(SHADOW, SHADOW, { depthTexture });
    this.shared.uShadow.value = depthTexture;
    this.lamp.position.copy(LAMP).multiplyScalar(3);
    this.lamp.lookAt(0, 0, 0);
    this.lamp.updateMatrixWorld();
    (this.shared.uLamp.value as Matrix4)
      .makeTranslation(0.5, 0.5, 0.5)
      .scale(new Vector3(0.5, 0.5, 0.5))
      .multiply(this.lamp.projectionMatrix)
      .multiply(this.lamp.matrixWorldInverse);
  }

  show(data: Knots, look: KnotLook): void {
    if (this.data === data && this.look.colour === look.colour) {
      this.look = look;
      this.view.stage.invalidate();
      return;
    }
    if (this.data !== data) {
      this.view.leave();
      this.view.turning.setHome(opening(data));
    }
    [this.data, this.look] = [data, look];
    const u = this.shared;
    const [first, second] = pairOf(data);
    u.uTurns.value.set(first.turns, second?.turns ?? 0);
    u.uKind.value = second ? ['turn', 'stretch', 'shift'].indexOf(second.kind) : 0;
    u.uRate.value = second?.rate ?? 0;
    const tones = tonesOf(data, look.colour);
    const drawn = strands(data, tones.curves);
    u.uTone.value = paints(tones.list);
    for (const t of [u.uPoints, u.uPhases]) t.value?.dispose();
    u.uPoints.value = drawn.texture;
    u.uPhases.value = phases(data);
    u.uRadius.value = drawn.radius;
    for (const m of [this.strands, this.beads, this.glass, this.lights]) m.geometry.dispose();
    const beads = beadGeometry(data, tones, drawn.radius);
    this.strands.geometry = this.casters[0].geometry = strandGeometry(drawn.starts, SIDES);
    this.beads.geometry = this.casters[1].geometry = beads;
    this.lights.geometry = lightGeometry(beads);
    const glass = glassGeometry(data, tones);
    this.glass.geometry = glass;
    // Many sheets together are no brighter than a few.
    u.uGlass.value = Math.min(1, SHEETS / Math.max(1, glass.instanceCount));
    this.view.stage.invalidate();
  }

  /** Send lights along the flow, at so many times the usual speed. */
  setRun(on: boolean, speed: number): void {
    this.running = on && !this.quiet;
    this.speed = speed;
    this.view.stage.invalidate();
  }

  /** Let the 3-sphere turn by itself. */
  setDrift(on: boolean): void {
    this.view.drifts = on && !this.quiet;
    this.view.stage.invalidate();
  }

  dispose(): void {
    for (const t of [this.shared.uPoints, this.shared.uPhases]) t.value?.dispose();
    this.shadow.depthTexture?.dispose();
    this.shadow.dispose();
    for (const m of [this.strands, this.beads, this.glass, this.lights, ...this.casters]) {
      m.geometry.dispose();
      m.material.dispose();
    }
    this.view.dispose();
  }

  private mesh(vertexShader: string, fragmentShader: string, more: ShaderMaterialParameters = {}) {
    const mesh = new Mesh<BufferGeometry, ShaderMaterial>(
      new InstancedBufferGeometry(),
      new ShaderMaterial({ vertexShader, fragmentShader, uniforms: this.shared, ...more }),
    );
    // The shaders place the vertices.
    mesh.frustumCulled = false;
    return mesh;
  }

  private draw(ms: number): boolean {
    if (!this.data) return false;
    const u = this.shared;
    if (this.running) u.uTime.value = (u.uTime.value + (ms * this.speed) / STEP_MS) % 1;
    u.uRunning.value = this.running ? 1 : 0;
    this.lights.visible = this.running;
    this.glass.visible = this.look.glass;
    const { ball, turning, stage } = this.view;
    u.uTurn.value.set(...turning.matrix.flat());
    for (const m of [...this.scene.children, ...this.casters]) m.quaternion.copy(ball.view);
    const r = stage.renderer;
    r.setRenderTarget(this.shadow);
    r.clear();
    r.render(this.lit, this.lamp);
    r.setRenderTarget(null);
    r.render(this.scene, ball.camera);
    return this.running;
  }

  /** The foremost bead under the pointer, or else the nearest beside it. */
  private pick(at: Point): void {
    if (!this.data) return;
    const { ball, turning } = this.view;
    const beads = this.beads.geometry.getAttribute('at');
    let [best, least] = [-1, Infinity];
    for (let i = 0; i < beads.count; i++) {
      const p = [beads.getX(i), beads.getY(i), beads.getZ(i), beads.getW(i)];
      const { x, y, depth } = ball.project(unroll(apply(turning.matrix, p)));
      const away = Math.hypot(x - at.x, y - at.y);
      const rank = away < REACH / 2 ? depth : 100 + away;
      if (away < REACH && rank < least) [best, least] = [i, rank];
    }
    this.setHover(best, at);
  }

  private setHover(bead: number, at: Point = { x: 0, y: 0 }): void {
    const u = this.shared;
    if (bead < 0 && u.uHover.value < 0) return;
    const changed = bead !== u.uHover.value;
    u.uHover.value = bead;
    this.view.pointing = bead >= 0;
    u.uPicked.value = bead < 0 ? -1 : this.data!.beadCurve[bead];
    this.onHover(bead < 0 ? null : { bead, ...at, width: this.view.stage.width });
    if (changed) this.view.stage.invalidate();
  }
}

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
import { FrameClock } from '../clock';
import { Gestures, type Point } from '../disk/gestures';
import { BallCamera } from '../sphere3/BallCamera';
import { Inertia } from '../sphere3/Inertia';
import { unroll } from '../sphere3/projection';
import { Turning } from '../sphere3/Turning';
import { Stage } from '../stage';
import { beadGeometry, glassGeometry, lightGeometry, strandGeometry } from './geometry';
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
  strandFragment,
  strandVertex,
} from './shaders';
import { pairOf, phases, strands } from './strands';

const SHADOW = 2048;
/** Half the width of what the lamp lights. */
const SPAN = 1.08;
const LAMP = new Vector3(-0.45, 0.66, 0.6).normalize();
/** Turning by itself, the centre of the ball moves this way (radians per second). */
const DRIFT = [0.022, 0.05, 0.03];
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
  private readonly stage: Stage;
  private readonly ball: BallCamera;
  private readonly turning = new Turning();
  private readonly inertia = new Inertia(this.turning.move);
  private readonly gestures: Gestures;
  private readonly clock = new FrameClock();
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
  private drifting = false;
  private speed = 1;
  private pointer: Point | null = null;
  private held = false;

  constructor(
    host: HTMLElement,
    private readonly onHover: (hover: BeadHover | null) => void,
  ) {
    this.stage = new Stage(host, () => this.draw());
    this.ball = new BallCamera(this.stage);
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
    this.gestures = new Gestures(this.stage.canvas, {
      drag: (from, to) => this.ball.drag(from, to),
      rotate: (from, to) => this.inertia.push(this.ball.vector(from, to)),
      zoom: (at, factor) => {
        this.ball.zoomAt(at, factor);
        this.stage.invalidate();
      },
      reset: this.reset,
      changed: this.stage.invalidate,
    });
    const { canvas } = this.stage;
    canvas.addEventListener('pointerdown', this.press);
    canvas.addEventListener('pointerup', this.release);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerleave', this.leave);
  }

  show(data: Knots, look: KnotLook): void {
    if (this.data === data && this.look.colour === look.colour) {
      this.look = look;
      this.stage.invalidate();
      return;
    }
    if (this.data !== data) {
      this.leave();
      this.turning.setHome(opening(data));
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
    this.strands.geometry = this.casters[0].geometry = strandGeometry(drawn);
    this.beads.geometry = this.casters[1].geometry = beads;
    this.lights.geometry = lightGeometry(beads);
    const glass = glassGeometry(data, tones);
    this.glass.geometry = glass;
    // Many sheets together are no brighter than a few.
    u.uGlass.value = Math.min(1, SHEETS / Math.max(1, glass.instanceCount));
    this.stage.invalidate();
  }

  /** Send lights along the flow, at so many times the usual speed. */
  setRun(on: boolean, speed: number): void {
    this.running = on && !this.quiet;
    this.speed = speed;
    this.stage.invalidate();
  }

  /** Let the 3-sphere turn by itself. */
  setDrift(on: boolean): void {
    this.drifting = on && !this.quiet;
    this.stage.invalidate();
  }

  reset = (): void => {
    this.gestures.stop();
    this.ball.reset();
    this.inertia.stop();
    this.turning.reset();
    this.shared.uTime.value = 0;
    this.stage.invalidate();
  };

  dispose(): void {
    const { canvas } = this.stage;
    canvas.removeEventListener('pointerdown', this.press);
    canvas.removeEventListener('pointerup', this.release);
    canvas.removeEventListener('pointermove', this.move);
    canvas.removeEventListener('pointerleave', this.leave);
    this.gestures.dispose();
    for (const t of [this.shared.uPoints, this.shared.uPhases]) t.value?.dispose();
    this.shadow.depthTexture?.dispose();
    this.shadow.dispose();
    for (const m of [this.strands, this.beads, this.glass, this.lights, ...this.casters]) {
      m.geometry.dispose();
      m.material.dispose();
    }
    this.stage.dispose();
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

  private draw(): boolean {
    if (!this.data) return false;
    const ms = this.clock.tick();
    const gliding = this.gestures.step();
    let turning = this.inertia.glide(ms, this.held);
    // It waits while a root is being read or the picture is held.
    if (this.drifting && !this.held && this.shared.uHover.value < 0 && !turning)
      this.turning.move(DRIFT.map((v) => (v * ms) / 1000));
    turning ||= this.drifting;
    const u = this.shared;
    if (this.running) u.uTime.value = (u.uTime.value + (ms * this.speed) / STEP_MS) % 1;
    u.uRunning.value = this.running ? 1 : 0;
    this.lights.visible = this.running;
    this.glass.visible = this.look.glass;
    this.ball.update();
    u.uTurn.value.set(...this.turning.matrix.flat());
    for (const m of [...this.scene.children, ...this.casters]) m.quaternion.copy(this.ball.view);
    if (this.pointer) this.pick(this.pointer);
    const r = this.stage.renderer;
    r.setRenderTarget(this.shadow);
    r.clear();
    r.render(this.lit, this.lamp);
    r.setRenderTarget(null);
    r.render(this.scene, this.ball.camera);
    return this.clock.goesOn(gliding || turning || this.running);
  }

  private press = (): void => {
    this.held = true;
    this.inertia.stop();
    this.leave();
  };

  private release = (e: PointerEvent): void => {
    this.held = false;
    // A finger names the bead it taps; a mouse has done so already.
    this.move(e);
    this.stage.invalidate();
  };

  private move = (e: PointerEvent): void => {
    if (this.held) return;
    const rect = this.stage.canvas.getBoundingClientRect();
    this.pointer = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    this.stage.invalidate();
  };

  private leave = (): void => {
    this.pointer = null;
    this.setHover(-1);
  };

  /** The foremost bead under the pointer, or else the nearest beside it. */
  private pick(at: Point): void {
    const beads = this.beads.geometry.getAttribute('at');
    let [best, least] = [-1, Infinity];
    for (let i = 0; i < beads.count; i++) {
      const p = [beads.getX(i), beads.getY(i), beads.getZ(i), beads.getW(i)];
      const { x, y, depth } = this.ball.project(unroll(apply(this.turning.matrix, p)));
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
    u.uPicked.value = bead < 0 ? -1 : this.data!.beadCurve[bead];
    if (bead < 0) this.onHover(null);
    else if (changed || this.pointer !== this.told)
      this.onHover({ bead, ...at, width: this.stage.width });
    this.told = this.pointer;
    if (changed) this.stage.invalidate();
  }

  /** The place of the pointer when the view was last told of it. */
  private told: Point | null = null;
}

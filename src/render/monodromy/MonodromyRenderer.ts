import {
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  EqualDepth,
  Euler,
  FrontSide,
  InstancedBufferGeometry,
  LessDepth,
  LessEqualDepth,
  Matrix4,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Quaternion,
  Scene,
  ShaderMaterial,
  Vector3,
  Vector4,
  type IUniform,
} from 'three';
import type { Monodromy } from '../../engine/api';
import { apply, mul, type Vec } from '../../math/forms';
import { FrameClock, lessMotion } from '../clock';
import { Gestures } from '../disk/gestures';
import type { Row16 } from '../matrix';
import { BallCamera } from '../sphere3/BallCamera';
import { Inertia } from '../sphere3/Inertia';
import { Turning } from '../sphere3/Turning';
import { Stage } from '../stage';
import { pageGeometry, STRIDE, tubeGeometry } from './geometry';
import { frameOf, opening, pagePoints, project } from './opening';
import { PageTurn } from './PageTurn';
import {
  depthFragment,
  GLOW,
  NEAR,
  pageFragment,
  pageVertex,
  shadowFragment,
  tubeFragment,
  tubeVertex,
} from './shaders';
import { Studio } from './Studio';

/** At rest the picture is the mean of so many frames. */
const FRAMES = 64;
/** Without a graphics card the page and the tubes are so many times coarser. */
const ROUGH = 2;
/** Seen a little from above, and from where most of the page shows. */
const HOME = new Quaternion().setFromEuler(new Euler(0.62, -1.05, 0));
/** The radii of the edge, of a loop that glows and of a quiet one. */
const RADII = [0.0125, 0.013, 0.0075];
/** A loop comes up out of the page in this time (ms). */
const RISE_MS = 220;
/** So many lights a ms pass by along a loop. */
const RUN = 0.00035;

/**
 * The pages of a singularity, turning about their edge. The page is given once, on the 3-sphere;
 * the vertex shader turns and projects it, so that every angle costs the same.
 */
export class MonodromyRenderer {
  private readonly stage: Stage;
  private readonly studio = new Studio();
  private readonly ball: BallCamera;
  private readonly turning = new Turning();
  private readonly inertia = new Inertia(this.turning.move);
  private readonly gestures: Gestures;
  private readonly clock = new FrameClock();
  private readonly page = new PageTurn();
  private readonly quiet = lessMotion();
  private readonly shared: Record<string, IUniform> = {
    ...this.studio.uniforms,
    uTurn: { value: new Matrix4() },
    uFrame: { value: new Vector4() },
    uEye: { value: BallCamera.DISTANCE },
    uRadius: { value: [...RADII] },
    uRun: { value: 0 },
    uGlow: { value: Array.from({ length: GLOW }, () => new Vector4()) },
  };
  /** The depth of the page, and what is near and the two sides of what fades away, see the shaders. */
  private readonly depth = this.mesh(pageVertex, depthFragment);
  private readonly pages = [0, 1, 2].map((part) => this.mesh(pageVertex, pageFragment, part));
  private readonly tubes = [0, 1, 2].map((part) => this.mesh(tubeVertex, tubeFragment, part));
  private readonly casters = [pageVertex, tubeVertex].map((shader) =>
    this.mesh(shader, shadowFragment),
  );
  private readonly scene = new Scene();
  private readonly lit = new Scene();
  private data: Monodromy | null = null;
  /** Points of the page at the angle 0: all over it, and along the loop that glows. */
  private points: Vec[] = [];
  private glowing: Vec[] = [];
  private readonly step: number;
  /** The page is a new one, and not yet at its angle. */
  private fresh = true;
  private rise = 1;
  private held = false;

  constructor(
    host: HTMLElement,
    /** Turning by itself, the page has come to this angle, in whole degrees. */
    private readonly onAngle: (degrees: number) => void,
  ) {
    this.stage = new Stage(
      host,
      () => this.draw(),
      () => this.studio.renew(false),
      {
        adaptive: true,
        refine: () => {
          this.draw();
          return this.data !== null && this.studio.frames < FRAMES;
        },
      },
    );
    this.step = this.stage.software ? ROUGH : 1;
    if (this.stage.software) this.studio.spare();
    this.ball = new BallCamera(this.stage);
    this.ball.setHome(HOME);
    this.scene.add(this.depth, ...this.pages, ...this.tubes);
    this.lit.add(...this.casters);
    this.depth.material.colorWrite = false;
    this.depth.renderOrder = -1;
    // The tubes, which may hide the page, come before what of it is seen.
    this.pages[0].renderOrder = 0.5;
    this.pages[0].material.depthFunc = EqualDepth;
    for (const { material } of this.casters) material.uniforms.uToLamps.value = true;
    for (const { material } of this.tubes) material.side = FrontSide;
    const { canvas } = this.stage;
    this.gestures = new Gestures(canvas, {
      drag: (from, to) => this.ball.drag(from, to),
      rotate: (from, to) => this.inertia.push(this.ball.vector(from, to)),
      zoom: (at, factor) => {
        this.ball.zoomAt(at, factor);
        this.moved();
      },
      reset: this.reset,
      changed: this.moved,
    });
    canvas.addEventListener('pointerdown', this.press);
    canvas.addEventListener('pointerup', this.release);
    canvas.addEventListener('pointercancel', this.release);
  }

  /** Show the pages of a singularity, with the chosen loop on them, or all. */
  show(data: Monodromy, chosen: number, all: boolean): void {
    if (data !== this.data) {
      this.fresh = true;
      const home = opening(data);
      this.turning.setHome(home);
      this.points = pagePoints(data);
      this.shared.uFrame.value.set(...frameOf(this.points, home));
      replace([this.depth, ...this.pages], pageGeometry(data, this.step));
      replace([this.casters[0]], pageGeometry(data, 3 * this.step, this.studio.count));
      this.stage.recalibrate();
    }
    this.data = data;
    const loops = data.loops.flatMap((curve, i) =>
      i === chosen || all ? [{ curve, tone: i === chosen ? 1 : 2 }] : [],
    );
    const strands = [...data.link.map((curve) => ({ curve, tone: 0 })), ...loops];
    replace(this.tubes, tubeGeometry(strands, this.step, 12));
    // What casts the shadows is coarser, and drawn once for every lamp.
    replace([this.casters[1]], tubeGeometry(strands, 8 * this.step, 5, this.studio.count));
    this.glowing = data.loops[chosen] ? spread(data.loops[chosen]) : [];
    this.rise = this.quiet ? 1 : 0;
    this.moved();
  }

  /** Turn the page to this angle, in degrees; a new page is there at once. */
  setAngle(degrees: number): void {
    this.page.goTo(degrees, this.quiet || this.fresh);
    this.fresh = false;
    this.moved();
  }

  /** Let the page turn by itself. */
  setPlaying(on: boolean): void {
    this.page.play(on);
    this.moved();
  }

  dispose(): void {
    const { canvas } = this.stage;
    canvas.removeEventListener('pointerdown', this.press);
    canvas.removeEventListener('pointerup', this.release);
    canvas.removeEventListener('pointercancel', this.release);
    this.gestures.dispose();
    this.studio.dispose();
    for (const m of [this.depth, ...this.pages, ...this.tubes, ...this.casters]) {
      m.geometry.dispose();
      m.material.dispose();
    }
    this.stage.dispose();
  }

  private mesh(vertexShader: string, fragmentShader: string, part = 0) {
    const mesh = new Mesh<BufferGeometry, ShaderMaterial>(
      new InstancedBufferGeometry(),
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: { ...this.shared, uPart: { value: part }, uToLamps: { value: false } },
        side: DoubleSide,
        transparent: part > 0,
        depthWrite: part === 0,
        // Only what lies before the near part, and not that itself again.
        depthFunc: part ? LessDepth : LessEqualDepth,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
      }),
    );
    // The shaders place the vertices, and the parts are drawn one after another.
    mesh.frustumCulled = false;
    mesh.renderOrder = part;
    return mesh;
  }

  /** The picture is another. */
  private readonly moved = (): void => {
    this.studio.renew(true);
    this.stage.invalidate();
  };

  private readonly reset = (): void => {
    this.gestures.stop();
    this.inertia.stop();
    this.ball.reset();
    this.turning.reset();
    this.moved();
  };

  private draw(): boolean {
    if (!this.data) return false;
    const ms = this.clock.tick();
    const moving = [
      this.gestures.step(),
      this.inertia.glide(ms, this.held),
      this.page.step(ms, 360 * this.data.turns.length),
      this.grow(ms),
    ].some(Boolean);
    // Drawn slowly, without a graphics card, the first frame has to do.
    const { software } = this.stage;
    if (moving || software) this.studio.renew(moving);
    if (this.page.playing) this.onAngle(Math.floor(this.page.angle));
    this.place(this.data);
    this.studio.take(this.stage.renderer, this.lit, this.scene, this.ball.camera);
    return this.clock.goesOn(moving);
  }

  /** Bring the camera and the uniforms up to date. */
  private place({ weights }: Monodromy): void {
    const { uTurn, uFrame, uGlow } = this.shared;
    const turn = mul(this.turning.matrix, this.page.matrix(weights));
    const frame = uFrame.value.toArray();
    const inPicture = (z: Vec) => project(apply(turn, z), frame);
    uTurn.value.set(...(turn.flat() as Row16));
    // The parts that fade away can be spared where the whole page is near.
    const far = this.points.some((z) => Math.hypot(...inPicture(z)) > NEAR - 0.1);
    for (const m of [...this.pages.slice(1), ...this.tubes.slice(1)]) m.visible = far;
    this.ball.update();
    for (const m of [...this.scene.children, ...this.casters]) m.quaternion.copy(this.ball.view);
    uGlow.value[0].w = 0;
    this.glowing.forEach((z, k) => {
      const at = new Vector3(...inPicture(z)).applyQuaternion(this.ball.view);
      uGlow.value[k].set(...at.toArray(), this.rise);
    });
  }

  /** Let a loop come up and the lights run along it, for a frame; true while it comes up. */
  private grow(ms: number): boolean {
    if (this.page.playing) this.shared.uRun.value = (this.shared.uRun.value + RUN * ms) % 1;
    if (this.rise === 1) return false;
    this.rise = Math.min(1, this.rise + ms / RISE_MS);
    const size = 1 - (1 - this.rise) ** 2;
    this.shared.uRadius.value = RADII.map((r, tone) => (tone ? r * size : r));
    return true;
  }

  private press = (): void => {
    this.held = true;
    this.inertia.stop();
  };

  private release = (): void => {
    this.held = false;
    this.moved();
  };
}

function replace(meshes: Mesh[], geometry: BufferGeometry): void {
  for (const mesh of meshes) {
    mesh.geometry.dispose();
    mesh.geometry = geometry;
  }
}

/** The points of a loop that stand for it where it throws its light. */
const spread = (loop: Float32Array): Vec[] =>
  Array.from({ length: GLOW }, (_, k) => {
    const from = Math.floor((k * loop.length) / STRIDE / GLOW) * STRIDE;
    return Array.from(loop.subarray(from, from + 4));
  });

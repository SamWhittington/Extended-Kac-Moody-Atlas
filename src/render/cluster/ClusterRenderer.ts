import {
  BackSide,
  CustomBlending,
  FrontSide,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PerspectiveCamera,
  Quaternion,
  Scene,
  ShaderMaterial,
  Vector3,
  BufferGeometry,
  Matrix4,
  type Side,
  type Texture,
} from 'three';
import type { ClusterFan } from '../../engine/api';
import { Gestures, type Point } from '../disk/gestures';
import { rgb } from '../lightcone/palette';
import { FrameClock } from '../clock';
import { Stage } from '../stage';
import { coneTexture, fanMesh, WIDTH } from './mesh';
import { STEP_COLOURS } from './palette';
import { fragmentShader, vertexShader } from './shaders';

export interface FanHover {
  cone: number;
  x: number;
  y: number;
  width: number;
}

/**
 * Tangent of half the height of the view, and the distance of the camera from the centre of the
 * sphere: at its pole, where the picture is the stereographic projection, and outside.
 */
const WITHIN = { half: 0.8, distance: 1 };
const OUTSIDE = { half: Math.tan(Math.PI / 12), distance: 4.75 };
/** The zoom at first: a finite fan is seen almost whole, an affine one with its seam. */
const home = (fan: ClusterFan) => (fan.complete ? 0.5 : fan.boundary === 0 ? 0.72 : 0.95);
const FLIGHT_MS = 1100;
/** Turning towards a seed, as a time constant. */
const TURN_MS = 170;
const SPIN = 0.13;
/** A seed further than this from the middle of the view is brought nearer (cosine). */
const NEAR = Math.cos(0.42);
/** The picture grows by a step in this time at first (ms). */
const STEP_MS = 260;
const ALL = 1e6;
const CLICK = { px: 5, ms: 450 };

/**
 * The g-vector fan on a sphere, seen from its pole or from outside. The two are ends of one
 * flight: the camera leaves through the wall while the sphere turns half way round, so that what
 * was in the middle of the view stays there.
 */
export class ClusterRenderer {
  private readonly stage: Stage;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(60, 1, 0.002, 20);
  private readonly shared = {
    uCones: { value: null as Texture | null },
    uWidth: { value: WIDTH },
    uOutside: { value: 0 },
    uDpr: { value: 1 },
    uSteps: { value: ALL },
    uPicked: { value: 0 },
    uHover: { value: -1 },
    uBoundary: { value: -1 },
    uLight: { value: new Vector3() },
    uLook: { value: new Vector3() },
    uPalette: { value: STEP_COLOURS.map((c) => new Vector3(...rgb(c))) },
  };
  /** The far side of the sphere, seen from within, and the near side over it. */
  private readonly far = this.side(BackSide, true);
  private readonly near = this.side(FrontSide, false);
  private readonly gestures: Gestures;
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  private fan: ClusterFan | null = null;
  /** Turns the camera's axes (right, up, back) into the fan's space, before the flight's turn. */
  private view = new Quaternion();
  private home = new Quaternion();
  private goal: Quaternion | null = null;
  private zoom = 1;
  private seed = 0;
  /** 0 at the pole, 1 outside; where the flight is and where it goes. */
  private place = 0;
  private wanted = 0;
  private limit = ALL;
  private growing: number | null = null;
  private spinning = false;
  private boundary = false;
  private readonly clock = new FrameClock();
  private pressed: (Point & { t: number }) | null = null;

  constructor(
    host: HTMLElement,
    private readonly onHover: (hover: FanHover | null) => void = () => {},
    private readonly onPick: (cone: number) => void = () => {},
  ) {
    this.stage = new Stage(host, () => this.draw());
    this.far.renderOrder = 0;
    this.near.renderOrder = 1;
    this.scene.add(this.far, this.near);
    this.gestures = new Gestures(this.stage.canvas, {
      drag: (from, to) => this.drag(from, to),
      rotate: (from, to) => this.roll(from, to),
      zoom: (at, factor) => this.zoomAt(at, factor),
      reset: this.reset,
      changed: this.stage.invalidate,
    });
    const { canvas } = this.stage;
    canvas.addEventListener('pointerdown', this.press);
    canvas.addEventListener('pointerup', this.release);
    canvas.addEventListener('pointermove', this.hover);
    canvas.addEventListener('pointerleave', this.unhover);
  }

  /**
   * Show a fan. Fans of one slice share the first cone and its place on the sphere, so between
   * them the view is kept.
   */
  show(fan: ClusterFan, keepView: boolean): void {
    this.fan = fan;
    this.shared.uCones.value?.dispose();
    this.shared.uCones.value = coneTexture(fan);
    const geometry = fanMesh(fan);
    this.far.geometry.dispose();
    this.far.geometry = this.near.geometry = geometry;
    this.home = homeView(fan);
    if (!keepView) {
      this.view.copy(this.home);
      this.zoom = 1;
    }
    this.goal = null;
    this.seed = this.shared.uPicked.value = 0;
    this.setBoundary(this.boundary);
    this.unhover();
  }

  /** The seed shown; the view turns to keep it in sight. */
  setSeed(cone: number): void {
    if (!this.fan || cone === this.seed) return;
    this.seed = this.shared.uPicked.value = cone;
    const target = this.centre(this.fan, cone);
    const look = this.look();
    const cosine = target.dot(look);
    // As much of the way as brings it into the middle part of the view.
    if (cosine < NEAR && cosine > -0.9999) {
      const angle = Math.acos(cosine) - Math.acos(NEAR);
      const axis = new Vector3().crossVectors(look, target).normalize();
      this.goal = new Quaternion().setFromAxisAngle(axis, angle).multiply(this.goal ?? this.view);
      if (this.still) {
        this.view.copy(this.goal);
        this.goal = null;
      }
    }
    this.stage.invalidate();
  }

  setOutside(outside: boolean): void {
    this.wanted = outside ? 1 : 0;
    if (this.still || !this.fan) this.place = this.wanted;
    this.stage.invalidate();
  }

  /** Only cones within this many mutations of the first; null for all of them. */
  setSteps(steps: number | null): void {
    this.limit = steps ?? ALL;
    if (this.growing === null) this.shared.uSteps.value = this.limit;
    this.stage.invalidate();
  }

  /** Let the fan grow from its first cone, or show it whole. */
  setGrowing(on: boolean): void {
    this.growing = on && !this.still ? 0 : null;
    this.shared.uSteps.value = this.growing === null ? this.limit : 0;
    this.stage.invalidate();
  }

  setSpin(on: boolean): void {
    this.spinning = on;
    this.stage.invalidate();
  }

  /** Draw the boundary of the Tits cone and of its negative. */
  setBoundary(on: boolean): void {
    this.boundary = on;
    const q = this.fan?.boundary ?? null;
    this.shared.uBoundary.value = on && q !== null ? Math.sqrt(q) : -1;
    this.stage.invalidate();
  }

  /** Light up a cone from elsewhere in the interface, or none. */
  highlight(cone: number): void {
    this.shared.uHover.value = cone;
    this.stage.invalidate();
  }

  reset = (): void => {
    this.gestures.stop();
    this.goal = null;
    this.zoom = 1;
    this.view.copy(this.home);
    this.seed = this.shared.uPicked.value = 0;
    this.onPick(0);
    this.unhover();
  };

  dispose(): void {
    const { canvas } = this.stage;
    canvas.removeEventListener('pointerdown', this.press);
    canvas.removeEventListener('pointerup', this.release);
    canvas.removeEventListener('pointermove', this.hover);
    canvas.removeEventListener('pointerleave', this.unhover);
    this.gestures.dispose();
    this.shared.uCones.value?.dispose();
    this.far.geometry.dispose();
    this.far.material.dispose();
    this.near.material.dispose();
    this.stage.dispose();
  }

  private side(side: Side, far: boolean): Mesh<BufferGeometry, ShaderMaterial> {
    const mesh = new Mesh(
      new BufferGeometry(),
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: { ...this.shared, uFar: { value: far }, uOpacity: { value: 1 } },
        side,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        // Premultiplied colours.
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        blendSrcAlpha: OneFactor,
        blendDstAlpha: OneMinusSrcAlphaFactor,
      }),
    );
    mesh.frustumCulled = false;
    return mesh;
  }

  private draw(): boolean {
    if (!this.fan) return false;
    const dt = this.clock.tick();
    const gliding = this.gestures.step();
    const flying = this.fly(dt);
    const turning = this.follow(dt);
    const growing = this.grow(dt);
    const spin = this.spinning && !this.still && this.place === 1 && !this.pressed && !turning;
    if (spin) this.turnBy(new Vector3(0, 1, 0).applyQuaternion(this.view), (SPIN * dt) / 1000);
    this.setCamera();
    const u = this.shared;
    u.uDpr.value = this.stage.pixelRatio;
    u.uOutside.value = smooth(0.15, 0.75, this.place);
    this.near.material.uniforms.uOpacity.value = smooth(0.2, 0.6, this.place);
    this.near.visible = this.place > 0.2;
    // The light comes from over the viewer's left shoulder.
    u.uLight.value.set(-0.45, 0.62, 0.65).normalize().applyQuaternion(this.camera.quaternion);
    u.uLook.value.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    this.stage.renderer.render(this.scene, this.camera);
    return this.clock.goesOn(gliding || flying || turning || growing || spin);
  }

  /** The camera for the place on the flight, the view and the zoom. */
  private setCamera(): void {
    const { width, height, inset } = this.stage;
    const s = smooth(0, 1, this.place);
    // Half a turn on the way out: the middle of the view is then on the near side.
    const half = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI * s);
    this.camera.quaternion.copy(this.view).multiply(half);
    const distance = WITHIN.distance * (OUTSIDE.distance / WITHIN.distance) ** s;
    const narrow = 1 + s * (Math.max(1, height / (width - inset)) - 1);
    const within = WITHIN.half / (this.fan ? home(this.fan) : 1);
    const open = (within * (OUTSIDE.half / within) ** s * narrow) / this.zoom;
    this.camera.position.set(0, 0, distance).applyQuaternion(this.camera.quaternion);
    this.camera.fov = (360 / Math.PI) * Math.atan(open);
    this.camera.aspect = (width + inset) / height;
    this.camera.setViewOffset(width + inset, height, inset, 0, width, height);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  private fly(dt: number): boolean {
    if (this.place === this.wanted) return false;
    const step = dt / FLIGHT_MS;
    this.place =
      this.wanted > this.place
        ? Math.min(this.place + step, this.wanted)
        : Math.max(this.place - step, this.wanted);
    return this.place !== this.wanted;
  }

  private follow(dt: number): boolean {
    if (!this.goal) return false;
    this.view.slerp(this.goal, 1 - Math.exp(-dt / TURN_MS)).normalize();
    if (this.view.angleTo(this.goal) > 1e-3) return true;
    this.goal = null;
    return false;
  }

  private grow(dt: number): boolean {
    if (this.growing === null) return false;
    this.growing += dt / STEP_MS;
    // Later steps add thinner cones, and come faster.
    const steps = this.growing ** 1.35;
    this.shared.uSteps.value = Math.min(steps, this.limit);
    if (steps < Math.min(this.limit, 400)) return true;
    this.growing = null;
    this.shared.uSteps.value = this.limit;
    return false;
  }

  /** The direction in the middle of the view, whether from within or from outside. */
  private look(): Vector3 {
    return new Vector3(0, 0, -1).applyQuaternion(this.goal ?? this.view);
  }

  private centre(fan: ClusterFan, cone: number): Vector3 {
    const r = fan.rays.subarray(9 * cone, 9 * cone + 9);
    return new Vector3(r[0] + r[3] + r[6], r[1] + r[4] + r[7], r[2] + r[5] + r[8]).normalize();
  }

  /** The point of the sphere at a pixel, on the side the picture shows; null beside the sphere. */
  private pointAt({ x, y }: Point, far: boolean): Vector3 | null {
    const { width, height } = this.stage;
    const o = this.camera.position;
    const ray = new Vector3((2 * x) / width - 1, 1 - (2 * y) / height, 0.5)
      .applyMatrix4(this.camera.projectionMatrixInverse)
      .applyMatrix4(this.camera.matrixWorld)
      .sub(o)
      .normalize();
    const b = o.dot(ray);
    const disc = b * b - o.lengthSq() + 1;
    if (disc < 0) return null;
    const t = far ? Math.sqrt(disc) - b : -b - Math.sqrt(disc);
    return ray.multiplyScalar(t).add(o).normalize();
  }

  /** Turn the fan by an angle about an axis in its own space; the camera turns back. */
  private turnBy(axis: Vector3, angle: number): void {
    this.view.premultiply(new Quaternion().setFromAxisAngle(axis, -angle)).normalize();
  }

  private drag(from: Point, to: Point): void {
    this.goal = null;
    const far = this.place < 0.5;
    const [a, b] = [this.pointAt(from, far), this.pointAt(to, far)];
    if (a && b && (far || a.angleTo(b) < 0.5)) {
      const angle = a.angleTo(b);
      if (angle < 1e-6) return;
      this.turnBy(new Vector3().crossVectors(a, b).normalize(), angle);
    } else {
      // Beside the sphere: as a wheel turned by the hand.
      const right = new Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
      const up = new Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
      const rate = (2 * Math.tan((this.camera.fov * Math.PI) / 360) * 4) / this.stage.height;
      this.turnBy(up, (to.x - from.x) * rate);
      this.turnBy(right, (to.y - from.y) * rate);
    }
    this.setCamera();
  }

  private roll(from: Point, to: Point): void {
    this.goal = null;
    const { width, height, inset } = this.stage;
    const [cx, cy] = [(width - inset) / 2, height / 2];
    const angle = (p: Point) => Math.atan2(cy - p.y, p.x - cx);
    const back = new Vector3(0, 0, 1).applyQuaternion(this.camera.quaternion);
    this.turnBy(back, angle(to) - angle(from));
  }

  /** Zoom about the point under the pointer, which stays where it is. */
  private zoomAt(at: Point, factor: number): void {
    const far = this.place < 0.5;
    const before = this.pointAt(at, far);
    this.zoom = Math.min(Math.max(this.zoom * factor, 0.55), 40);
    this.setCamera();
    const after = this.pointAt(at, far);
    if (before && after) {
      const angle = before.angleTo(after);
      if (angle > 1e-7) this.turnBy(new Vector3().crossVectors(before, after).normalize(), angle);
    }
    this.goal = null;
    this.stage.invalidate();
  }

  private press = (e: PointerEvent): void => {
    this.pressed = { ...this.local(e), t: performance.now() };
  };

  /** A press let go where it was, and soon, is a click. */
  private release = (e: PointerEvent): void => {
    const p = this.pressed;
    this.pressed = null;
    this.stage.invalidate();
    if (!p || e.button !== 0) return;
    const at = this.local(e);
    if (Math.hypot(at.x - p.x, at.y - p.y) > CLICK.px || performance.now() - p.t > CLICK.ms) return;
    const cone = this.coneAt(at);
    if (cone >= 0) this.onPick(cone);
  };

  private hover = (e: PointerEvent): void => {
    if (e.buttons) return this.unhover();
    const at = this.local(e);
    const cone = this.place === this.wanted ? this.coneAt(at) : -1;
    if (cone !== this.shared.uHover.value) this.highlight(cone);
    this.onHover(cone < 0 ? null : { cone, ...at, width: this.stage.width });
  };

  private unhover = (): void => {
    this.highlight(-1);
    this.onHover(null);
  };

  /** The cone drawn at a pixel: on the near side, or through the gap in it on the far side. */
  private coneAt(at: Point): number {
    if (!this.fan) return -1;
    for (const far of this.place < 0.5 ? [true] : [false, true]) {
      const x = this.pointAt(at, far);
      const cone = x ? locate(this.fan, x, this.shared.uSteps.value) : -1;
      if (cone >= 0) return cone;
    }
    return -1;
  }

  private local(e: PointerEvent): Point {
    const rect = this.stage.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
}

/** The cone that holds a direction, among those within `steps` of the first; −1 for none. */
export function locate(
  fan: ClusterFan,
  { x, y, z }: { x: number; y: number; z: number },
  steps = Infinity,
): number {
  const w = fan.walls;
  for (let v = 0, i = 0; v < fan.count; v++, i += 9)
    if (
      w[i] * x + w[i + 1] * y + w[i + 2] * z >= 0 &&
      w[i + 3] * x + w[i + 4] * y + w[i + 5] * z >= 0 &&
      w[i + 6] * x + w[i + 7] * y + w[i + 8] * z >= 0 &&
      fan.steps[v] <= steps
    )
      return v;
  return -1;
}

/** Looking at the focus of the fan from the opposite pole, with the first cone on the left. */
function homeView(fan: ClusterFan): Quaternion {
  const look = new Vector3().fromArray(fan.focus).normalize();
  const first = new Vector3(
    fan.rays[0] + fan.rays[3] + fan.rays[6],
    fan.rays[1] + fan.rays[4] + fan.rays[7],
    fan.rays[2] + fan.rays[5] + fan.rays[8],
  ).normalize();
  const left = first.addScaledVector(look, -first.dot(look));
  if (left.length() < 1e-3) left.set(look.y, look.z, look.x).cross(look);
  const right = left.normalize().negate();
  const back = look.clone().negate();
  const up = new Vector3().crossVectors(back, right);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, up, back));
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

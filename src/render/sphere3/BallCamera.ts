import { PerspectiveCamera, Quaternion, Vector3 } from 'three';
import type { Vec } from '../../math/forms';
import type { Point } from '../disk/gestures';
import type { Stage } from '../stage';

/** The distance of the camera at first, and the angle of half its view. */
const DISTANCE = 5.2;
const HALF = Math.atan(1.1 / DISTANCE);
const ZOOM = { least: 0.6, most: 8 };

/**
 * A ball seen from outside: the camera stays, and the ball is turned by hand, as if by its front,
 * and brought nearer. The free area beside the control panel is the picture's.
 */
export class BallCamera {
  static readonly DISTANCE = DISTANCE;
  readonly camera = new PerspectiveCamera(30, 1, 0.05, 20);
  /** Turns the ball into the space of the camera. */
  readonly view = new Quaternion();
  private readonly home = new Quaternion();
  zoom = 1;
  private at = { x: 0, y: 0 };

  constructor(private readonly stage: Stage) {}

  setHome(view: Quaternion): void {
    this.home.copy(view);
    this.reset();
  }

  reset(): void {
    this.view.copy(this.home);
    this.zoom = 1;
    this.at = { x: 0, y: 0 };
  }

  /** The angle that a movement by one pixel turns the ball. */
  get rate(): number {
    const { width, height, inset } = this.stage;
    return 1 / (0.43 * Math.min(width - inset, height) * Math.sqrt(this.zoom));
  }

  /** Turn the ball, about an axis in the space of the camera. */
  turn(axis: Vector3, angle: number): void {
    this.view.premultiply(new Quaternion().setFromAxisAngle(axis, angle)).normalize();
  }

  drag(from: Point, to: Point): void {
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const way = Math.hypot(dx, dy);
    if (way > 0) this.turn(new Vector3(dy / way, dx / way, 0), way * this.rate);
  }

  /** A movement on the screen as a vector in the space of the ball, in radians. */
  vector(from: Point, to: Point): Vec {
    const v = new Vector3((to.x - from.x) * this.rate, (from.y - to.y) * this.rate, 0);
    return v.applyQuaternion(this.view.clone().invert()).toArray();
  }

  /** Magnify about the point under the pointer, which stays where it is. */
  zoomAt(p: Point, factor: number): void {
    const { width, height, inset } = this.stage;
    const next = Math.min(Math.max(this.zoom * factor, ZOOM.least), ZOOM.most);
    const k = next / this.zoom;
    const [x, y] = [p.x - (width - inset) / 2, p.y - height / 2];
    this.at = { x: x - k * (x - this.at.x), y: y - k * (y - this.at.y) };
    // Drawn small, the ball comes back to the middle.
    const free = Math.max(0, next - 1) * 0.55 * Math.min(width - inset, height);
    this.at.x = Math.min(Math.max(this.at.x, -free), free);
    this.at.y = Math.min(Math.max(this.at.y, -free), free);
    this.zoom = next;
  }

  /** Bring the camera up to date with the stage, the zoom and the shift. */
  update(): void {
    const { width, height, inset } = this.stage;
    const { camera } = this;
    const narrow = Math.max(1, height / (width - inset));
    camera.fov = (360 / Math.PI) * Math.atan((Math.tan(HALF) * narrow) / this.zoom);
    camera.aspect = (width + inset) / height;
    camera.position.set(0, 0, DISTANCE);
    camera.setViewOffset(width + inset, height, inset - this.at.x, -this.at.y, width, height);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  /** Where a point of the ball is drawn, in CSS pixels, and its distance from the camera. */
  project(p: ArrayLike<number>): { x: number; y: number; depth: number } {
    const v = new Vector3(p[0], p[1], p[2]).applyQuaternion(this.view);
    const depth = DISTANCE - v.z;
    v.project(this.camera);
    const { width, height } = this.stage;
    return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height, depth };
  }
}

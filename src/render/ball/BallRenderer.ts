import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Mesh,
  PerspectiveCamera,
  Points,
  Scene,
  SphereGeometry,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import type { BallScene, CoxeterAxis } from '../../engine/api';
import { mirrorCircle } from '../../math/sphere';
import { pointMaterial } from '../roots/materials';
import { Stage } from '../stage';
import { circleBatch, circleBatches, type CircleBatch } from './circles';
import { geodesic } from './geodesic';
import { sphereMaterial } from './sphere';

const DISTANCE = 4.4;
const WHITE = new Color('#f5f7ff');
/** The Coxeter orbit runs from teal (k < 0) to gold (k > 0), the direction w moves. */
const [FROM, TO] = [new Color('#2bb3c0'), new Color('#f2c94c')];

/**
 * Mirrors of a rank-4 hyperbolic group on the sphere at infinity of the Poincaré ball. Drawn in
 * three passes: the far side faintly through the glass, the sphere, then the near side.
 */
export class BallRenderer {
  private readonly stage: Stage;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(30, 1, 0.1, 50);
  private readonly controls: OrbitControls;
  private readonly sphere = new Mesh(new SphereGeometry(1, 128, 96), sphereMaterial());
  private lines: LineSegments2[] = [];
  /** The axis of the Coxeter element and its orbit, drawn over the mirrors. */
  private axisLines: LineSegments2[] = [];
  private readonly axisPoints = new Points(new BufferGeometry(), pointMaterial());

  constructor(host: HTMLElement) {
    this.stage = new Stage(
      host,
      () => this.draw(),
      () => this.resize(),
    );
    this.sphere.renderOrder = 1;
    this.scene.add(this.sphere);
    Object.assign(this.axisPoints.material, { depthTest: false });
    this.axisPoints.material.uniforms.perspective.value = 1;
    this.axisPoints.renderOrder = 6;
    this.scene.add(this.axisPoints);
    this.controls = new OrbitControls(this.camera, this.stage.canvas);
    Object.assign(this.controls, {
      enableDamping: true,
      dampingFactor: 0.08,
      enablePan: false,
      minDistance: 1.3,
      maxDistance: 9,
      rotateSpeed: 0.7,
      autoRotateSpeed: 0.5,
    });
    this.controls.addEventListener('change', this.stage.invalidate);
    this.stage.canvas.addEventListener('dblclick', this.reset);
    this.reset();
  }

  show(data: BallScene): void {
    this.clear(this.lines);
    this.lines = circleBatches(data).flatMap((batch) => this.circles(batch, 0));
    this.resize();
    this.stage.invalidate();
  }

  /**
   * The axis of the Coxeter element (Sect. 6.5) inside the ball: the arc through its ends
   * orthogonal to the sphere; the mirrors of the orbit w^k β as circles, from teal to gold; the
   * points where they cross the axis, log λ apart; the attracting end large, the repelling small.
   */
  showAxis(axis: CoxeterAxis | null): void {
    this.clear(this.axisLines);
    this.axisPoints.geometry.dispose();
    this.axisPoints.geometry = new BufferGeometry();
    if (axis) {
      // A point x of the hyperboloid sits at x_s/(1 + x0) in the ball; a null vector, an end at
      // infinity, at x_s/x0 on the sphere.
      const point = (x: ArrayLike<number>) => [1, 2, 3].map((k) => x[k] / (1 + x[0]));
      const end = (x: ArrayLike<number>) => [1, 2, 3].map((k) => x[k] / x[0]);
      const [plus, minus] = [0, 1].map((i) => end(axis.ends.subarray(4 * i, 4 * i + 4)));
      const last = Math.max(1, ...Array.from(axis.k, Math.abs));
      const tone = (k: number) => FROM.clone().lerp(TO, (k + last) / (2 * last));
      const circles = Array.from(axis.k, (_, i) => {
        const c = axis.mirrors.subarray(4 * i, 4 * i + 4);
        return mirrorCircle([-c[0], c[1], c[2], c[3]]);
      });
      const arc = geodesic(minus, plus, 160);
      // The axis runs through the ball, behind the glass: in the transparent pass after it,
      // without depth test.
      const geometry = new LineSegmentsGeometry();
      geometry.setPositions(arc.slice(0, -1).flatMap((p, i) => [...p, ...arc[i + 1]]));
      const line = new LineSegments2(
        geometry,
        new LineMaterial({ color: WHITE, linewidth: 2.4, depthTest: false, transparent: true }),
      );
      line.renderOrder = 7;
      this.scene.add(line);
      this.axisLines = [
        ...this.circles(circleBatch(circles, Array.from(axis.k, tone), 2.2), 3),
        line,
      ];
      const dots = [
        ...Array.from(axis.k, (k, i) => ({ at: axis.crossings.subarray(4 * i, 4 * i + 4), k }))
          .filter((d) => !Number.isNaN(d.at[0]))
          .map((d) => ({ p: point(d.at), size: 7, c: tone(d.k) })),
        { p: plus, size: 12, c: WHITE },
        { p: minus, size: 7, c: WHITE },
      ];
      const g = this.axisPoints.geometry;
      g.setAttribute(
        'position',
        new BufferAttribute(Float32Array.from(dots.flatMap((d) => d.p)), 3),
      );
      g.setAttribute(
        'size',
        new BufferAttribute(
          Float32Array.from(dots, (d) => d.size),
          1,
        ),
      );
      g.setAttribute(
        'color',
        new BufferAttribute(Float32Array.from(dots.flatMap((d) => d.c.toArray())), 3),
      );
    }
    this.resize();
    this.stage.invalidate();
  }

  setSpin(on: boolean): void {
    this.controls.autoRotate = on;
    this.stage.invalidate();
  }

  reset = (): void => {
    this.camera.position.set(DISTANCE * 0.42, DISTANCE * 0.3, DISTANCE * 0.86).setLength(DISTANCE);
    this.camera.lookAt(0, 0, 0);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
    this.stage.invalidate();
  };

  dispose(): void {
    this.stage.canvas.removeEventListener('dblclick', this.reset);
    this.clear(this.lines);
    this.clear(this.axisLines);
    this.axisPoints.geometry.dispose();
    this.axisPoints.material.dispose();
    this.controls.dispose();
    this.sphere.geometry.dispose();
    this.sphere.material.dispose();
    this.stage.dispose();
  }

  /**
   * A batch of segments drawn twice: faintly through the glass (no depth test), then the near
   * side over the sphere; `order` lifts both above other batches.
   */
  private circles(batch: CircleBatch, order: number): LineSegments2[] {
    if (!batch.positions.length) return [];
    const geometry = new LineSegmentsGeometry();
    geometry.setPositions(batch.positions);
    geometry.setColors(batch.colors);
    const style = { linewidth: batch.width, vertexColors: true, transparent: true };
    const far = new LineSegments2(
      geometry,
      new LineMaterial({ ...style, opacity: 0.16, depthTest: false }),
    );
    const near = new LineSegments2(geometry, new LineMaterial({ ...style, opacity: 0.95 }));
    [far.renderOrder, near.renderOrder] = [order, 2 + order];
    this.scene.add(far, near);
    return [far, near];
  }

  private clear(lines: LineSegments2[]): void {
    for (const l of lines) {
      this.scene.remove(l);
      l.material.dispose();
    }
    new Set(lines.map((l) => l.geometry)).forEach((g) => g.dispose());
    lines.length = 0;
  }

  private resize(): void {
    const { width: w, height: h, inset } = this.stage;
    this.camera.aspect = (w + inset) / h;
    // Keep the sphere inside the free area on narrow screens too.
    this.camera.fov = Math.min(60, 30 * Math.max(1, (1.15 * h) / (w - inset)));
    if (inset) this.camera.setViewOffset(w + inset, h, inset, 0, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    for (const l of [...this.lines, ...this.axisLines]) l.material.resolution.set(w, h);
    this.axisPoints.material.uniforms.pixelRatio.value = this.stage.pixelRatio;
  }

  private draw(): boolean {
    const moving = this.controls.update();
    this.stage.renderer.render(this.scene, this.camera);
    return moving || this.controls.autoRotate;
  }
}

import { Mesh, PerspectiveCamera, Scene, SphereGeometry } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import type { BallScene } from '../../engine/api';
import { Stage } from '../stage';
import { circleBatches } from './circles';
import { sphereMaterial } from './sphere';

const DISTANCE = 4.4;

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

  constructor(host: HTMLElement) {
    this.stage = new Stage(
      host,
      () => this.draw(),
      () => this.resize(),
    );
    this.sphere.renderOrder = 1;
    this.scene.add(this.sphere);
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
    this.clear();
    for (const batch of circleBatches(data)) {
      if (!batch.positions.length) continue;
      const geometry = new LineSegmentsGeometry();
      geometry.setPositions(batch.positions);
      geometry.setColors(batch.colors);
      const far = new LineMaterial({
        linewidth: batch.width,
        vertexColors: true,
        transparent: true,
        opacity: 0.16,
        depthTest: false,
      });
      const near = new LineMaterial({
        linewidth: batch.width,
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
      });
      this.lines.push(new LineSegments2(geometry, far), new LineSegments2(geometry, near));
    }
    this.lines.forEach((l, i) => {
      l.renderOrder = i % 2 === 0 ? 0 : 2;
      this.scene.add(l);
    });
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
    this.clear();
    this.controls.dispose();
    this.sphere.geometry.dispose();
    this.sphere.material.dispose();
    this.stage.dispose();
  }

  private clear(): void {
    for (const l of this.lines) {
      this.scene.remove(l);
      l.material.dispose();
    }
    new Set(this.lines.map((l) => l.geometry)).forEach((g) => g.dispose());
    this.lines = [];
  }

  private resize(): void {
    const { width: w, height: h, inset } = this.stage;
    this.camera.aspect = (w + inset) / h;
    // Keep the sphere inside the free area on narrow screens too.
    this.camera.fov = Math.min(60, 30 * Math.max(1, (1.15 * h) / (w - inset)));
    if (inset) this.camera.setViewOffset(w + inset, h, inset, 0, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    for (const l of this.lines) l.material.resolution.set(w, h);
  }

  private draw(): boolean {
    const moving = this.controls.update();
    this.stage.renderer.render(this.scene, this.camera);
    return moving || this.controls.autoRotate;
  }
}

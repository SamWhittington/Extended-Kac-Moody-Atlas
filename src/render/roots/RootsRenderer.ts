import {
  BufferAttribute,
  Fog,
  BufferGeometry,
  LineSegments,
  MOUSE,
  Matrix4,
  OrthographicCamera,
  PerspectiveCamera,
  Points,
  Scene,
  TOUCH,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { RootScene } from '../../engine/api';
import { BACKGROUND } from '../../theme';
import { Stage } from '../stage';
import { rootColours, rootSizes, type Colouring } from './colours';
import { edgeMaterial, pointMaterial, ringMaterial } from './materials';

export interface Hover {
  index: number;
  /** Position in CSS pixels relative to the canvas, and the canvas width. */
  x: number;
  y: number;
  width: number;
}

const VIEW_RADIUS = 1.18;

/** Roots as points and their edges, in a planar (pan, zoom) or spatial (orbit) view. */
export class RootsRenderer {
  private readonly stage: Stage;
  private readonly scene = new Scene();
  private readonly fog = new Fog(BACKGROUND, 3.2, 6.5);
  private readonly points = new Points(new BufferGeometry(), pointMaterial());
  /** Shares the attributes of the points; its index lists the edges. */
  private readonly lines = new LineSegments(new BufferGeometry(), edgeMaterial());
  private readonly marker = new Points(new BufferGeometry(), ringMaterial());
  private readonly ortho = new OrthographicCamera();
  private readonly persp = new PerspectiveCamera(36, 1, 0.01, 100);
  private controls: OrbitControls | null = null;
  private data: RootScene | null = null;
  private pointer: { x: number; y: number } | null = null;

  constructor(
    host: HTMLElement,
    private readonly onHover: (hover: Hover | null) => void,
  ) {
    this.stage = new Stage(
      host,
      () => this.draw(),
      () => this.resize(),
    );
    this.lines.renderOrder = 0;
    this.points.renderOrder = 1;
    this.marker.renderOrder = 2;
    this.marker.visible = false;
    this.marker.geometry.setAttribute('position', new BufferAttribute(new Float32Array(3), 3));
    this.scene.add(this.lines, this.points, this.marker);
    const canvas = this.stage.canvas;
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerleave', this.leave);
    canvas.addEventListener('pointerdown', this.leave);
    canvas.addEventListener('dblclick', this.refit);
  }

  /** Show a scene; `refit` resets the camera (new algebra or layout). */
  show(data: RootScene, colouring: Colouring, refit: boolean): void {
    const dimsChanged = this.data?.dims !== data.dims;
    this.data = data;
    const attributes = {
      position: new BufferAttribute(data.positions, 3),
      color: new BufferAttribute(rootColours(data, colouring), 3),
      size: new BufferAttribute(rootSizes(data), 1),
    };
    for (const g of [this.points.geometry, this.lines.geometry]) {
      g.dispose(); // releases the GPU buffers of the previous scene
      for (const [name, a] of Object.entries(attributes)) g.setAttribute(name, a);
      g.computeBoundingSphere();
    }
    this.lines.geometry.setIndex(new BufferAttribute(data.edges, 1));
    this.lines.material.opacity = Math.min(
      0.6,
      Math.max(0.05, 9 / Math.sqrt(Math.max(data.edges.length / 2, 1))),
    );
    this.lines.visible = data.edges.length > 0;
    this.setHover(-1);
    if (refit || dimsChanged) this.fit();
    this.stage.invalidate();
  }

  recolour(colouring: Colouring): void {
    if (!this.data) return;
    // Shared by points and edges, updated in place.
    const colours = this.points.geometry.getAttribute('color') as BufferAttribute;
    (colours.array as Float32Array).set(rootColours(this.data, colouring));
    colours.needsUpdate = true;
    this.stage.invalidate();
  }

  setSpin(on: boolean): void {
    if (!this.controls) return;
    this.controls.autoRotate = on && this.data?.dims === 3;
    this.stage.invalidate();
  }

  fit(): void {
    this.controls?.dispose();
    const planar = this.data?.dims !== 3;
    const camera = planar ? this.ortho : this.persp;
    // Spatial views open from slightly above and to the side.
    if (planar) camera.position.set(0, 0, 10);
    else camera.position.set(1.3, 1.1, 3.6).setLength(4);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
    this.ortho.zoom = 1;
    const controls = new OrbitControls(camera, this.stage.canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.12;
    controls.zoomToCursor = true;
    controls.autoRotateSpeed = 0.8;
    if (planar) {
      controls.enableRotate = false;
      controls.screenSpacePanning = true;
      controls.mouseButtons = { LEFT: MOUSE.PAN, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN };
      controls.touches = { ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_PAN };
      controls.minZoom = 0.3;
      controls.maxZoom = 400;
    } else {
      controls.minDistance = 0.4;
      controls.maxDistance = 12;
    }
    controls.addEventListener('change', this.stage.invalidate);
    this.controls = controls;
    this.resize();
    this.stage.invalidate();
  }

  dispose(): void {
    const canvas = this.stage.canvas;
    canvas.removeEventListener('pointermove', this.move);
    canvas.removeEventListener('pointerleave', this.leave);
    canvas.removeEventListener('pointerdown', this.leave);
    canvas.removeEventListener('dblclick', this.refit);
    this.controls?.dispose();
    this.lines.geometry.dispose();
    this.points.geometry.dispose();
    this.points.material.dispose();
    this.lines.material.dispose();
    this.marker.geometry.dispose();
    this.marker.material.dispose();
    this.stage.dispose();
  }

  private refit = (): void => {
    const spin = this.controls?.autoRotate ?? false;
    this.fit();
    if (this.controls) this.controls.autoRotate = spin;
  };

  private get camera(): OrthographicCamera | PerspectiveCamera {
    return this.data?.dims === 3 ? this.persp : this.ortho;
  }

  private resize(): void {
    const { width: w, height: h, inset } = this.stage;
    // Frame the free area left of the panel: the cameras see a wider view, offset by the inset.
    const aspect = (w - inset) / h;
    const half = aspect >= 1 ? VIEW_RADIUS : VIEW_RADIUS / aspect;
    const full = (w + inset) / h;
    Object.assign(this.ortho, {
      left: -half * full,
      right: half * full,
      top: half,
      bottom: -half,
      near: 0.1,
      far: 100,
    });
    this.persp.aspect = full;
    this.persp.fov = aspect >= 1 ? 36 : 36 / Math.min(1.6, aspect * 1.25);
    for (const camera of [this.ortho, this.persp]) {
      if (inset) camera.setViewOffset(w + inset, h, inset, 0, w, h);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
    }
    const ratio = this.stage.pixelRatio;
    this.points.material.uniforms.pixelRatio.value = ratio;
    this.marker.material.uniforms.pixelRatio.value = ratio;
  }

  private draw(): boolean {
    const moving = this.controls?.update() ?? false;
    const material = this.points.material;
    material.uniforms.perspective.value = this.data?.dims === 3 ? 1 : 0;
    this.scene.fog = this.data?.dims === 3 ? this.fog : null;
    // Planar views: points grow gently when zooming in, so that dense regions open up.
    material.uniforms.scale.value = this.data?.dims === 3 ? 1 : Math.pow(this.ortho.zoom, 0.35);
    this.stage.renderer.render(this.scene, this.camera);
    if (this.pointer && moving) this.pick();
    return moving;
  }

  private move = (e: PointerEvent): void => {
    if (e.buttons) return;
    const rect = this.stage.canvas.getBoundingClientRect();
    this.pointer = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    this.pick();
  };

  private leave = (): void => {
    this.pointer = null;
    this.setHover(-1);
  };

  /** The root drawn nearest to the pointer, within reach of its point. */
  private pick(): void {
    const data = this.data;
    const p = this.pointer;
    if (!data || !p) return;
    const camera = this.camera;
    camera.updateMatrixWorld();
    const m = new Matrix4().multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    ).elements;
    const [w, h] = [this.stage.width, this.stage.height];
    const X = data.positions;
    let best = -1;
    let bestD = 14 * 14;
    for (let v = 0; v < data.count; v++) {
      const [x, y, z] = [X[3 * v], X[3 * v + 1], X[3 * v + 2]];
      const cw = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (cw <= 0) continue;
      const sx = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / cw + 1) * 0.5 * w;
      const sy = (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / cw) * 0.5 * h;
      const d = (sx - p.x) ** 2 + (sy - p.y) ** 2;
      if (d < bestD) [best, bestD] = [v, d];
    }
    this.setHover(best);
  }

  private setHover(index: number): void {
    const data = this.data;
    if (index < 0 || !data) {
      if (this.marker.visible) {
        this.marker.visible = false;
        this.onHover(null);
        this.stage.invalidate();
      }
      return;
    }
    const position = this.marker.geometry.getAttribute('position') as BufferAttribute;
    position.set(data.positions.subarray(3 * index, 3 * index + 3));
    position.needsUpdate = true;
    this.marker.visible = true;
    this.onHover({
      index,
      x: this.pointer?.x ?? 0,
      y: this.pointer?.y ?? 0,
      width: this.stage.width,
    });
    this.stage.invalidate();
  }
}

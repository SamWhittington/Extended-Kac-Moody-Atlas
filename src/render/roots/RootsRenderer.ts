import {
  BufferAttribute,
  Fog,
  BufferGeometry,
  DoubleSide,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MOUSE,
  Matrix4,
  OrthographicCamera,
  PerspectiveCamera,
  Points,
  Scene,
  TOUCH,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import type { RootScene } from '../../engine/api';
import { BACKGROUND } from '../../theme';
import { lessMotion } from '../clock';
import { Stage } from '../stage';
import { cellGeometry } from './cells';
import { rootColours, rootSizes, type Colouring } from './colours';
import { edgeOpacity } from './exposure';
import { Growth, LEVEL_MS } from './growth';
import { edgeMaterial, GROWN, orbitMaterial, pointMaterial, ringMaterial } from './materials';
import { nearestOnScreen } from './pick';

export interface Hover {
  index: number;
  /** Position in CSS pixels relative to the canvas, and the canvas width. */
  x: number;
  y: number;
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
  /** The circles of the orbits of w in the Coxeter plane, beneath the roots. */
  private readonly orbits = new LineSegments(new BufferGeometry(), orbitMaterial());
  /** The rank-2 cells, beneath the edges. */
  private readonly cells = new Mesh(
    new BufferGeometry(),
    new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      side: DoubleSide,
      depthWrite: false,
    }),
  );
  private readonly ortho = new OrthographicCamera();
  private readonly persp = new PerspectiveCamera(36, 1, 0.01, 100);
  private controls: OrbitControls | null = null;
  private data: RootScene | null = null;
  private pointer: { x: number; y: number } | null = null;
  private spin = false;
  private colouring: Colouring = 'orbit';
  /** A picture of Coxeter orbits growing from its simple roots, and when it began. */
  private growth: Growth | null = null;
  private grownFrom = 0;
  /** The edges as drawn: those of the scene, or in the order a growing picture draws them. */
  private edges: Uint32Array = new Uint32Array();
  private weights: Float32Array = new Float32Array();
  /** A closed walk picked out in the graph (the winding cycle), drawn over it. */
  private readonly path = new LineSegments2(
    new LineSegmentsGeometry(),
    new LineMaterial({ color: 0xf2805a, linewidth: 2.6, transparent: true, depthTest: false }),
  );

  constructor(
    host: HTMLElement,
    private readonly onHover: (hover: Hover | null) => void,
  ) {
    this.stage = new Stage(
      host,
      () => this.draw(),
      () => this.resize(),
    );
    this.cells.renderOrder = -1;
    this.lines.renderOrder = 0;
    this.orbits.renderOrder = 0;
    this.points.renderOrder = 1;
    this.marker.renderOrder = 2;
    this.path.renderOrder = 3;
    this.path.visible = false;
    this.marker.visible = false;
    this.marker.geometry.setAttribute('position', new BufferAttribute(new Float32Array(3), 3));
    this.scene.add(this.cells, this.orbits, this.lines, this.points, this.marker, this.path);
    const canvas = this.stage.canvas;
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerleave', this.leave);
    canvas.addEventListener('pointerdown', this.leave);
    canvas.addEventListener('dblclick', this.fit);
  }

  /**
   * Show a scene; `refit` resets the camera (new algebra or layout). With `grow`, a picture of
   * Coxeter orbits grows from its simple roots, level by level.
   */
  show(data: RootScene, refit: boolean, grow = false): void {
    const dimsChanged = this.data?.dims !== data.dims;
    this.data = data;
    this.growth = grow && data.birth.length ? new Growth(data) : null;
    this.grownFrom = performance.now();
    this.points.scale.setScalar(1);
    this.lines.scale.setScalar(1);
    const edges = (this.edges = this.growth?.edges ?? data.edges);
    const weights = (this.weights = this.growth?.weights ?? data.edgeWeights);
    const colours = rootColours(data, this.colouring);
    const attributes = {
      position: new BufferAttribute(data.positions, 3),
      color: new BufferAttribute(colours, 3),
      size: new BufferAttribute(rootSizes(data), 1),
      birth: new BufferAttribute(this.growth?.birth ?? new Float32Array(data.count), 1),
    };
    for (const g of [this.points.geometry, this.lines.geometry]) {
      g.dispose(); // releases the GPU buffers of the previous scene
      for (const [name, a] of Object.entries(attributes)) g.setAttribute(name, a);
      g.computeBoundingSphere();
    }
    if (weights.length || this.growth) {
      // Weighted edges have ends of their own, which carry the weight as alpha; so have growing
      // edges, whose ends move.
      const ends = this.growth?.ends ?? new Float32Array(3 * edges.length);
      if (!this.growth)
        edges.forEach((v, k) => ends.set(data.positions.subarray(3 * v, 3 * v + 3), 3 * k));
      this.lines.geometry.setIndex(null);
      this.lines.geometry.setAttribute('position', new BufferAttribute(ends, 3));
      this.lines.geometry.setAttribute(
        'color',
        new BufferAttribute(edgeColours(edges, weights, colours), 4),
      );
      this.lines.geometry.deleteAttribute('size');
      this.lines.geometry.deleteAttribute('birth');
    } else this.lines.geometry.setIndex(new BufferAttribute(data.edges, 1));
    this.cells.geometry.dispose();
    this.cells.geometry = cellGeometry(data);
    // Opaque enough to read in the plane; translucent in space, where cells overlap.
    this.cells.material.opacity = data.dims === 3 ? 0.4 : 0.78;
    this.lines.material.opacity = edgeOpacity(data.positions, data.edges, data.edgeWeights);
    this.lines.visible = data.edges.length > 0;
    this.orbits.geometry.dispose();
    this.orbits.geometry = circleGeometry(data.rings);
    // Many circles crowd together: fainter the more there are.
    this.orbits.material.opacity = Math.min(0.5, 6 / Math.sqrt(Math.max(data.rings.length, 1)));
    this.orbits.visible = data.rings.length > 0;
    this.setHover(-1);
    if (refit || dimsChanged) this.fit();
    this.stage.invalidate();
  }

  /** Draw the closed walk through these vertices of the scene, or none. */
  showPath(vertices: number[] | null): void {
    const X = this.data?.positions;
    this.path.visible = !!vertices && !!X;
    if (vertices && X) {
      const at = (v: number) => [X[3 * v], X[3 * v + 1], X[3 * v + 2]];
      this.path.geometry.dispose();
      this.path.geometry = new LineSegmentsGeometry();
      this.path.geometry.setPositions(
        vertices.flatMap((v, k) => [...at(v), ...at(vertices[(k + 1) % vertices.length])]),
      );
    }
    this.stage.invalidate();
  }

  setColouring(colouring: Colouring): void {
    this.colouring = colouring;
    if (!this.data) return;
    // Shared by points and edges, updated in place.
    const colours = this.points.geometry.getAttribute('color') as BufferAttribute;
    (colours.array as Float32Array).set(rootColours(this.data, colouring));
    colours.needsUpdate = true;
    const { edges, weights } = this;
    // Edges with ends of their own have colours of their own.
    if (!this.lines.geometry.index) {
      const ends = this.lines.geometry.getAttribute('color') as BufferAttribute;
      (ends.array as Float32Array).set(edgeColours(edges, weights, colours.array as Float32Array));
      ends.needsUpdate = true;
    }
    this.stage.invalidate();
  }

  setSpin(on: boolean): void {
    this.spin = on && !lessMotion();
    if (this.controls) this.controls.autoRotate = this.spin && this.data?.dims === 3;
    this.stage.invalidate();
  }

  dispose(): void {
    const canvas = this.stage.canvas;
    canvas.removeEventListener('pointermove', this.move);
    canvas.removeEventListener('pointerleave', this.leave);
    canvas.removeEventListener('pointerdown', this.leave);
    canvas.removeEventListener('dblclick', this.fit);
    this.controls?.dispose();
    this.lines.geometry.dispose();
    this.points.geometry.dispose();
    this.cells.geometry.dispose();
    this.cells.material.dispose();
    this.path.geometry.dispose();
    this.path.material.dispose();
    this.points.material.dispose();
    this.lines.material.dispose();
    this.marker.geometry.dispose();
    this.marker.material.dispose();
    this.stage.dispose();
  }

  /** A fresh camera and controls framing the picture. */
  private fit = (): void => {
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
    controls.autoRotate = this.spin && !planar;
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
    if (planar) this.frameBox(controls);
    this.stage.invalidate();
  };

  /** Planar views: centre on the bounding box of the points and zoom it to fill the free area. */
  private frameBox(controls: OrbitControls): void {
    const X = this.data?.positions;
    if (!X?.length) return;
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < X.length; i += 3) {
      [x0, x1] = [Math.min(x0, X[i]), Math.max(x1, X[i])];
      [y0, y1] = [Math.min(y0, X[i + 1]), Math.max(y1, X[i + 1])];
    }
    // The orbit circles reach beyond their roots: frame the largest whole.
    const r = this.data?.rings.at(-1);
    if (r) [x0, x1, y0, y1] = [-r, r, -r, r];
    const { width: w, height: h, inset } = this.stage;
    const halfH = this.ortho.top;
    const halfW = (halfH * (w - inset)) / h;
    const zoom =
      0.9 * Math.min(halfW / Math.max((x1 - x0) / 2, 1e-9), halfH / Math.max((y1 - y0) / 2, 1e-9));
    this.ortho.zoom = Math.min(Math.max(zoom, controls.minZoom), controls.maxZoom);
    this.ortho.position.set((x0 + x1) / 2, (y0 + y1) / 2, 10);
    controls.target.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
    this.ortho.updateProjectionMatrix();
    controls.update();
  }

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
    this.path.material.resolution.set(w, h);
  }

  private draw(): boolean {
    const moving = this.controls?.update() ?? false;
    const material = this.points.material;
    material.uniforms.perspective.value = this.data?.dims === 3 ? 1 : 0;
    this.scene.fog = this.data?.dims === 3 ? this.fog : null;
    // Planar views: points grow gently when zooming in, so that dense regions open up.
    material.uniforms.scale.value = this.data?.dims === 3 ? 1 : Math.pow(this.ortho.zoom, 0.35);
    const growing = this.grow();
    this.stage.renderer.render(this.scene, this.camera);
    if (this.pointer && moving) this.pick();
    // The first step of a turn is too small for the controls to report.
    return moving || growing || !!this.controls?.autoRotate;
  }

  /** Bring a growing picture to the present; true while it has further to grow. */
  private grow(): boolean {
    const growth = this.growth;
    const material = this.points.material;
    if (!growth) {
      material.uniforms.time.value = GROWN;
      return false;
    }
    const t = (performance.now() - this.grownFrom) / LEVEL_MS;
    growth.advance(t);
    this.lines.geometry.getAttribute('position').needsUpdate = true;
    this.lines.material.opacity = growth.opacity(t);
    material.uniforms.time.value = t;
    material.uniforms.scale.value *= growth.size(t);
    const by = growth.magnification(t);
    this.points.scale.setScalar(by);
    this.lines.scale.setScalar(by);
    // Whole: from here on it is the picture as it is drawn without growing.
    if (t >= growth.end) this.growth = null;
    return true;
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

  /** The root drawn nearest to the pointer. */
  private pick(): void {
    const p = this.pointer;
    // Not while the picture grows: its roots are not all there, nor where they will be.
    if (!this.data || !p || this.growth) return;
    const camera = this.camera;
    camera.updateMatrixWorld();
    const m = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const { width, height } = this.stage;
    this.setHover(nearestOnScreen(this.data.positions, m.elements, width, height, p.x, p.y, 14));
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
    });
    this.stage.invalidate();
  }
}

/** RGBA at both ends of each weighted edge: the colour of the root there, the weight as alpha. */
function edgeColours(edges: Uint32Array, weights: Float32Array, colours: Float32Array) {
  const out = new Float32Array(4 * edges.length);
  edges.forEach((v, k) => {
    out.set(colours.subarray(3 * v, 3 * v + 3), 4 * k);
    out[4 * k + 3] = weights.length ? weights[k >> 1] : 1;
  });
  return out;
}

/** Circles about the origin of the plane, as line segments. */
function circleGeometry(radii: Float32Array): BufferGeometry {
  const SEGMENTS = 192;
  const X = new Float32Array(radii.length * SEGMENTS * 6);
  let k = 0;
  for (const r of radii)
    for (let i = 0; i < SEGMENTS; i++)
      for (const t of [i, i + 1]) {
        const a = (2 * Math.PI * t) / SEGMENTS;
        X[k++] = r * Math.cos(a);
        X[k++] = r * Math.sin(a);
        X[k++] = 0;
      }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(X, 3));
  return g;
}

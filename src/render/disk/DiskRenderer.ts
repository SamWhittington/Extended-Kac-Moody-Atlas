import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  FloatType,
  Matrix3,
  Mesh,
  OrthographicCamera,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import type {
  Billiard,
  ChamberGraph,
  CoxeterAxis,
  DiskScene,
  Geometry,
  SliceMirrors,
} from '../../engine/api';
import { inverse3 } from '../../math/forms';
import { FACE_COLOURS, ORBIT_COLOURS, orbitColour } from '../../theme';
import { Stage } from '../stage';
import { Gestures, type Point } from './gestures';
import type { Hover } from '../roots/RootsRenderer';
import { Navigation } from './navigation';
import { AxisOverlay } from './axis';
import { BilliardOverlay } from './billiard';
import { GraphOverlay } from './overlay';
import { overlayUniforms } from './primitives';
import { projectPoint } from './projection';
import { fragmentShader, vertexShader } from './shader';

export type DiskMode = 'mirrors' | 'tiling' | 'graph';

const MODE: Record<DiskMode, number> = { mirrors: 0, tiling: 1, graph: 2 };

const GEOMETRY = { spherical: 0, euclidean: 1, hyperbolic: 2 };
/** Disk radius as a fraction of the smaller side of the free area. */
const FIT = 0.46;

/** A rank-3 reflection group drawn per pixel, navigated by isometries. */
export class DiskRenderer {
  private readonly stage: Stage;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    uniforms: {
      uGeometry: { value: 2 },
      uCov: { value: [new Vector3(), new Vector3(), new Vector3()] },
      uVec: { value: [new Vector3(), new Vector3(), new Vector3()] },
      uView: { value: new Matrix3() },
      uParity: { value: 0 },
      uCentre: { value: new Vector2() },
      uScale: { value: 1 },
      uDpr: { value: 1 },
      uInradius: { value: 0.3 },
      uMode: { value: 0 },
      uWall: { value: [new Color(), new Color(), new Color()] },
      uFace: { value: [new Vector4(), new Vector4(), new Vector4()] },
      uRay: { value: [new Vector2(), new Vector2(), new Vector2()] },
      uSectorA: { value: [new Vector2(), new Vector2(), new Vector2()] },
      uSectorB: { value: [new Vector2(), new Vector2(), new Vector2()] },
      uExtra: { value: mirrorTexture(null) },
      uExtraCount: { value: 0 },
      uOrbit: { value: ORBIT_COLOURS.map((c) => new Color(c)) },
    },
  });
  private readonly gestures: Gestures;
  private readonly overlayUniforms = overlayUniforms();
  private readonly overlay = new GraphOverlay(this.scene, this.overlayUniforms);
  private readonly axis = new AxisOverlay(this.scene, this.overlayUniforms);
  private readonly billiard = new BilliardOverlay(this.scene, this.overlayUniforms);
  /** Time of the last frame, for the billiard's balls; null when they are not running. */
  private lastFrame: number | null = null;
  private nav: Navigation | null = null;
  private geometry: Geometry = 'hyperbolic';
  private graph: ChamberGraph | null = null;
  /** Zoom (1 = fitted) and pan of the disk centre from the centre of the free area, CSS pixels. */
  private zoom = 1;
  private pan = { x: 0, y: 0 };

  constructor(
    host: HTMLElement,
    private readonly onHover: (hover: Hover | null) => void = () => {},
  ) {
    this.stage = new Stage(host, () => this.draw());
    const quad = new BufferGeometry();
    quad.setAttribute(
      'position',
      new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
    );
    this.scene.add(new Mesh(quad, this.material));
    this.gestures = new Gestures(this.stage.canvas, {
      drag: (from, to) => this.nav?.drag(this.toDisk(from), this.toDisk(to)),
      rotate: (from, to) => {
        const { cx, cy } = this.frame();
        const angle = (p: Point) => Math.atan2(cy - p.y, p.x - cx);
        this.nav?.rotate(angle(to) - angle(from));
      },
      zoom: (at, factor) => this.zoomAt(at, factor),
      reset: () => this.reset(),
      changed: this.stage.invalidate,
    });
    this.stage.canvas.addEventListener('pointermove', this.hover);
    this.stage.canvas.addEventListener('pointerleave', this.unhover);
  }

  /** Show a group, from its fundamental chamber at the centre. */
  show(data: DiskScene): void {
    this.nav = new Navigation(data);
    this.geometry = data.geometry;
    this.resetView();
    const u = this.material.uniforms;
    u.uGeometry.value = GEOMETRY[data.geometry];
    for (let i = 0; i < 3; i++) {
      u.uCov.value[i].fromArray(data.covectors, 3 * i);
      u.uVec.value[i].fromArray(data.vectors, 3 * i);
      u.uWall.value[i].set(orbitColour(data.orbits[i]));
    }
    // Distance from the chamber's centre to its nearest wall.
    const s = Math.min(data.covectors[0], data.covectors[3], data.covectors[6]);
    u.uInradius.value =
      data.geometry === 'hyperbolic'
        ? Math.asinh(s)
        : data.geometry === 'spherical'
          ? Math.asin(Math.min(s, 1))
          : s;
    this.setTiling(data);
    this.stage.invalidate();
  }

  /** Mirrors of the whole Weyl group crossing the triangle, drawn with the group's own. */
  setFurtherMirrors(mirrors: SliceMirrors | null): void {
    const u = this.material.uniforms;
    u.uExtra.value.dispose();
    u.uExtra.value = mirrorTexture(mirrors);
    u.uExtraCount.value = mirrors?.count ?? 0;
    this.stage.invalidate();
  }

  /** The exact reflection graph of one orbit over the picture (Fig. 2a), or none. */
  showGraph(graph: ChamberGraph | null, orbit: string): void {
    this.graph = graph;
    this.overlay.show(graph, this.geometry, orbit);
    this.unhover();
    this.stage.invalidate();
  }

  /** A walk picked out in the reflection graph, or none. */
  showPath(path: { segments: number[][][]; rings: number[][] } | null): void {
    this.overlay.showPath(path);
    this.stage.invalidate();
  }

  /** The axis of the Coxeter element and its orbit (Sect. 6.5), with rings at graph roots, or none. */
  showAxis(axis: CoxeterAxis | null, rings: number[][]): void {
    this.axis.show(axis, rings);
    this.stage.invalidate();
  }

  /** The billiard (Sect. 10), with the positions of its walk in the root graph, or none. */
  showBilliard(billiard: Billiard | null, walk: number[][]): void {
    this.billiard.show(billiard, walk);
    this.lastFrame = null;
    this.stage.invalidate();
  }

  setMode(mode: DiskMode): void {
    this.material.uniforms.uMode.value = MODE[mode];
    this.stage.invalidate();
  }

  reset = (): void => {
    this.resetView();
    this.stage.invalidate();
  };

  dispose(): void {
    this.stage.canvas.removeEventListener('pointermove', this.hover);
    this.stage.canvas.removeEventListener('pointerleave', this.unhover);
    this.gestures.dispose();
    this.overlay.dispose();
    this.axis.dispose();
    this.billiard.dispose();
    this.material.uniforms.uExtra.value.dispose();
    this.material.dispose();
    this.stage.dispose();
  }

  private resetView(): void {
    this.nav?.reset();
    this.zoom = 1;
    this.pan = { x: 0, y: 0 };
    this.gestures.stop();
  }

  /** Rays from the incentre to the walls, and the angular sector of each vertex between them. */
  private setTiling(data: DiskScene): void {
    const u = this.material.uniforms;
    const rays = [0, 1, 2].map((i) => {
      const [cy, cz] = [data.covectors[3 * i + 1], data.covectors[3 * i + 2]];
      const n = Math.hypot(cy, cz) || 1;
      return [-cy / n, -cz / n];
    });
    const angle = rays.map(([a, b]) => Math.atan2(b, a));
    const ccw = (from: number, to: number) =>
      (((angle[to] - angle[from]) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    for (let k = 0; k < 3; k++) {
      const [i, j] = [0, 1, 2].filter((x) => x !== k);
      // The sector of vertex k is bounded by the rays to the two walls through it.
      const [a, b] = ccw(i, j) < ccw(i, k) ? [i, j] : [j, i];
      u.uRay.value[k].fromArray(rays[k]);
      u.uSectorA.value[k].fromArray(rays[a]);
      u.uSectorB.value[k].fromArray(rays[b]);
      const m = data.m[k];
      const second = data.m.slice(0, k).includes(m) ? 1 : 0;
      const c = new Color(m ? FACE_COLOURS[m][second] : '#000000');
      u.uFace.value[k].set(c.r, c.g, c.b, m ? 1 : 0);
    }
  }

  /** Disk coordinates of a CSS pixel position. */
  private toDisk({ x, y }: Point): [number, number] {
    const { cx, cy, scale } = this.frame();
    return [(x - cx) / scale, -(y - cy) / scale];
  }

  /** Centre and radius of the unit disk on screen, in CSS pixels. */
  private frame() {
    const { width, height, inset } = this.stage;
    const free = width - inset;
    const scale = FIT * Math.min(free, height) * this.zoom;
    return { cx: free / 2 + this.pan.x, cy: height / 2 + this.pan.y, scale };
  }

  private draw(): boolean {
    if (!this.nav) return false;
    const animating = this.gestures.step();
    const u = this.material.uniforms;
    const dpr = this.stage.pixelRatio;
    const { cx, cy, scale } = this.frame();
    u.uCentre.value.set(cx * dpr, (this.stage.height - cy) * dpr);
    u.uScale.value = scale * dpr;
    u.uDpr.value = dpr;
    const v = this.nav.view;
    u.uView.value.set(
      v[0][0],
      v[0][1],
      v[0][2],
      v[1][0],
      v[1][1],
      v[1][2],
      v[2][0],
      v[2][1],
      v[2][2],
    );
    u.uParity.value = this.nav.parity;
    const o = this.overlayUniforms;
    const m = inverse3(this.nav.absolute);
    o.uInverse.value.set(
      ...(m.flat() as [number, number, number, number, number, number, number, number, number]),
    );
    o.uGeometry.value = GEOMETRY[this.geometry];
    o.uCentre.value.copy(u.uCentre.value);
    o.uScale.value = u.uScale.value;
    o.uViewport.value.set(this.stage.width * dpr, this.stage.height * dpr);
    o.uDpr.value = dpr;
    this.stage.renderer.render(this.scene, this.camera);
    return this.runBilliard() || animating;
  }

  /** Moves the billiard's balls by the time since the last frame, unless motion is reduced. */
  private runBilliard(): boolean {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    const now = performance.now();
    const seconds = this.lastFrame === null ? 0 : Math.min(0.1, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    return this.billiard.advance(seconds);
  }

  /** The root of the graph drawn nearest the pointer, within reach of its point. */
  private hover = (e: PointerEvent): void => {
    if (e.buttons || !this.graph || !this.nav) return this.unhover();
    const rect = this.stage.canvas.getBoundingClientRect();
    const [x, y] = [e.clientX - rect.left, e.clientY - rect.top];
    const { cx, cy, scale } = this.frame();
    const inverse = inverse3(this.nav.absolute);
    let [best, bestD] = [-1, 12 * 12];
    for (let v = 0; v < this.graph.count; v++) {
      const z = projectPoint(
        this.graph.positions.subarray(3 * v, 3 * v + 3),
        inverse,
        GEOMETRY[this.geometry],
      );
      if (!z) continue;
      const d = (cx + z[0] * scale - x) ** 2 + (cy - z[1] * scale - y) ** 2;
      if (d < bestD) [best, bestD] = [v, d];
    }
    this.onHover(best < 0 ? null : { index: best, x, y, width: this.stage.width });
  };

  private unhover = (): void => this.onHover(null);

  private zoomAt({ x, y }: Point, factor: number): void {
    const zoom = Math.min(Math.max(this.zoom * factor, 0.4), 400);
    const f = zoom / this.zoom;
    const { cx, cy } = this.frame();
    // Keep the point under the cursor fixed.
    this.pan.x += (x - cx) * (1 - f);
    this.pan.y += (y - cy) * (1 - f);
    this.zoom = zoom;
    this.stage.invalidate();
  }
}

/** Texel k: the covector of mirror k and its Weyl orbit. */
function mirrorTexture(mirrors: SliceMirrors | null): DataTexture {
  const count = mirrors?.count ?? 0;
  const data = new Float32Array(4 * Math.max(1, count));
  for (let k = 0; mirrors && k < count; k++) {
    data.set(mirrors.covectors.subarray(3 * k, 3 * k + 3), 4 * k);
    data[4 * k + 3] = mirrors.orbit[k] % ORBIT_COLOURS.length;
  }
  const texture = new DataTexture(data, Math.max(1, count), 1, RGBAFormat, FloatType);
  texture.needsUpdate = true;
  return texture;
}

import { Color, DataTexture, FloatType, RGBAFormat, ShaderMaterial, Vector2, Vector4 } from 'three';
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
import type { Hover } from '../roots/RootsRenderer';
import { AxisOverlay } from './axis';
import { BilliardOverlay } from './billiard';
import { vertexShader } from './folding';
import { GraphOverlay } from './overlay';
import { GEOMETRY, PlaneView, planeUniforms } from './PlaneView';
import { overlayUniforms } from './primitives';
import { projectPoint } from './projection';
import { fragmentShader } from './shader';

export type DiskMode = 'mirrors' | 'tiling' | 'graph';

const MODE: Record<DiskMode, number> = { mirrors: 0, tiling: 1, graph: 2 };

/** A rank-3 reflection group drawn per pixel, navigated by isometries. */
export class DiskRenderer {
  private readonly material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    uniforms: {
      ...planeUniforms(),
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
  private readonly plane: PlaneView;
  private readonly overlayUniforms = overlayUniforms();
  private readonly overlay: GraphOverlay;
  private readonly axis: AxisOverlay;
  private readonly billiard: BilliardOverlay;
  /** Time of the last frame, for the billiard's balls; null when they are not running. */
  private lastFrame: number | null = null;
  private geometry: Geometry = 'hyperbolic';
  private graph: ChamberGraph | null = null;

  constructor(
    host: HTMLElement,
    private readonly onHover: (hover: Hover | null) => void = () => {},
  ) {
    this.plane = new PlaneView(host, this.material, { draw: () => this.draw() });
    const { scene } = this.plane;
    this.overlay = new GraphOverlay(scene, this.overlayUniforms);
    this.axis = new AxisOverlay(scene, this.overlayUniforms);
    this.billiard = new BilliardOverlay(scene, this.overlayUniforms);
    this.plane.stage.canvas.addEventListener('pointermove', this.hover);
    this.plane.stage.canvas.addEventListener('pointerleave', this.unhover);
  }

  /** Show a group, from its fundamental chamber at the centre. */
  show(data: DiskScene): void {
    this.plane.show(data);
    this.geometry = data.geometry;
    const u = this.material.uniforms;
    for (let i = 0; i < 3; i++) u.uWall.value[i].set(orbitColour(data.orbits[i]));
    this.setTiling(data);
    this.plane.stage.invalidate();
  }

  /** Mirrors of the whole Weyl group crossing the triangle, drawn with the group's own. */
  setFurtherMirrors(mirrors: SliceMirrors | null): void {
    const u = this.material.uniforms;
    u.uExtra.value.dispose();
    u.uExtra.value = mirrorTexture(mirrors);
    u.uExtraCount.value = mirrors?.count ?? 0;
    this.plane.stage.invalidate();
  }

  /** The exact reflection graph of one orbit over the picture (Fig. 2a), or none. */
  showGraph(graph: ChamberGraph | null, orbit: string): void {
    this.graph = graph;
    this.overlay.show(graph, this.geometry, orbit);
    this.unhover();
    this.plane.stage.invalidate();
  }

  /** A walk picked out in the reflection graph, or none. */
  showPath(path: { segments: number[][][]; rings: number[][] } | null): void {
    this.overlay.showPath(path);
    this.plane.stage.invalidate();
  }

  /** The axis of the Coxeter element and its orbit (Sect. 6.5), with rings at graph roots, or none. */
  showAxis(axis: CoxeterAxis | null, rings: number[][]): void {
    this.axis.show(axis, rings);
    this.plane.stage.invalidate();
  }

  /** The billiard (Sect. 10), with the positions of its walk in the root graph, or none. */
  showBilliard(billiard: Billiard | null, walk: number[][]): void {
    this.billiard.show(billiard, walk);
    this.lastFrame = null;
    this.plane.stage.invalidate();
  }

  setMode(mode: DiskMode): void {
    this.material.uniforms.uMode.value = MODE[mode];
    this.plane.stage.invalidate();
  }

  dispose(): void {
    this.plane.stage.canvas.removeEventListener('pointermove', this.hover);
    this.plane.stage.canvas.removeEventListener('pointerleave', this.unhover);
    this.overlay.dispose();
    this.axis.dispose();
    this.billiard.dispose();
    this.material.uniforms.uExtra.value.dispose();
    this.plane.dispose();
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

  private draw(): boolean {
    const { nav, stage } = this.plane;
    if (!nav) return false;
    const animating = this.plane.update();
    const u = this.material.uniforms;
    const dpr = stage.pixelRatio;
    const o = this.overlayUniforms;
    const m = inverse3(nav.absolute);
    o.uInverse.value.set(
      ...(m.flat() as [number, number, number, number, number, number, number, number, number]),
    );
    o.uGeometry.value = GEOMETRY[this.geometry];
    o.uCentre.value.copy(u.uCentre.value);
    o.uScale.value = u.uScale.value;
    o.uViewport.value.set(stage.width * dpr, stage.height * dpr);
    o.uDpr.value = dpr;
    this.plane.render();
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
    if (e.buttons || !this.graph || !this.plane.nav) return this.unhover();
    const rect = this.plane.stage.canvas.getBoundingClientRect();
    const [x, y] = [e.clientX - rect.left, e.clientY - rect.top];
    const { cx, cy, scale } = this.plane.frame();
    const inverse = inverse3(this.plane.nav.absolute);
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
    this.onHover(best < 0 ? null : { index: best, x, y, width: this.plane.stage.width });
  };

  private unhover = (): void => this.onHover(null);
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

import { BufferGeometry, Color, Mesh, Points, ShaderMaterial, type Scene } from 'three';
import type { ChamberGraph, Geometry } from '../../engine/api';
import { FACE_COLOURS } from '../../theme';
import {
  dots,
  edgeMaterial,
  fans,
  fillMaterial,
  klein,
  pointMaterial,
  ribbons,
  type Uniforms,
} from './primitives';

const EDGE = [0.85, 0.88, 0.93, 0.9];
const TINT = [0.35, 0.55, 0.95, 0.07];
/** Vermilion, for a walk picked out in the graph. */
const PATH = [0.95, 0.42, 0.26];

/**
 * The exact reflection graph over the disk (Fig. 2a): the chambers of the fundamental domain
 * tinted, the rank-2 cells filled, the edges, and the roots. Geometry stays in model
 * coordinates and is projected by the vertex shaders, so navigation only changes uniforms.
 * Points are scaled to x0 = 1 (the Klein model; unit length on the sphere), where geodesics are
 * straight, so sides interpolated linearly project to exact arcs.
 */
export class GraphOverlay {
  private readonly tint: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly cells: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly edges: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly points: Points<BufferGeometry, ShaderMaterial>;
  /** A highlighted walk in the graph: its steps and rings at its roots. */
  private readonly pathSteps: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly pathRings: Points<BufferGeometry, ShaderMaterial>;

  constructor(scene: Scene, uniforms: Uniforms) {
    this.pathSteps = new Mesh(new BufferGeometry(), edgeMaterial(uniforms, 1.5));
    this.pathRings = new Points(new BufferGeometry(), pointMaterial(uniforms));
    [this.pathSteps, this.pathRings].forEach((o, k) => {
      o.renderOrder = 8 + k;
      o.frustumCulled = false;
      scene.add(o);
    });
    this.tint = new Mesh(new BufferGeometry(), fillMaterial(uniforms));
    this.cells = new Mesh(new BufferGeometry(), fillMaterial(uniforms));
    this.edges = new Mesh(new BufferGeometry(), edgeMaterial(uniforms, 0.75));
    this.points = new Points(new BufferGeometry(), pointMaterial(uniforms));
    [this.tint, this.cells, this.edges, this.points].forEach((o, k) => {
      o.renderOrder = 1 + k;
      o.frustumCulled = false;
      o.visible = false;
      scene.add(o);
    });
  }

  show(graph: ChamberGraph | null, geometry: Geometry, orbit: string): void {
    const parts = [this.tint, this.cells, this.edges, this.points];
    parts.forEach((o) => {
      o.geometry.dispose();
      o.visible = graph !== null;
    });
    if (!graph) return;
    const sphere = geometry === 'spherical';
    const at = (a: ArrayLike<number>, k: number) =>
      klein([a[3 * k], a[3 * k + 1], a[3 * k + 2]], sphere);
    // Incentres are finite points, so never at infinity.
    const pos = Array.from({ length: graph.count }, (_, v) => at(graph.positions, v)!);
    this.tint.geometry = fans(
      pos.flatMap((centre, v) => {
        const corners = Array.from({ length: graph.corners }, (_, k) =>
          at(graph.chambers, graph.corners * v + k),
        );
        // A Euclidean chamber with a vertex at infinity has no finite polygon to fill.
        return corners.some((c) => c === null) ? [] : [{ centre, ring: corners as number[][] }];
      }),
      () => TINT,
    );
    const cells = Array.from({ length: graph.cells.m.length }, (_, k) => {
      const ring = Array.from(
        graph.cells.vertices.subarray(graph.cells.offsets[k], graph.cells.offsets[k + 1]),
        (v) => pos[v],
      );
      const centre = ring[0].map((_, i) => ring.reduce((s, p) => s + p[i], 0) / ring.length);
      return { centre, ring, m: graph.cells.m[k] };
    });
    this.cells.geometry = fans(cells, (k) => {
      const c = new Color(FACE_COLOURS[cells[k].m][0]);
      return [c.r, c.g, c.b, 0.82];
    });
    this.edges.geometry = ribbons(
      Array.from({ length: graph.edgeGen.length }, (_, e) => [
        pos[graph.edges[2 * e]],
        pos[graph.edges[2 * e + 1]],
      ]),
      () => EDGE,
    );
    const c = new Color(orbit);
    this.points.geometry = dots(
      pos.map((p, v) => ({ at: p, size: graph.depth[v] === 0 ? 11 : 5, tint: [c.r, c.g, c.b] })),
    );
  }

  /** A walk to highlight, in model coordinates, or none. */
  showPath(path: { segments: number[][][]; rings: number[][] } | null): void {
    this.pathSteps.geometry.dispose();
    this.pathRings.geometry.dispose();
    const k = (p: number[]) => klein(p, false)!;
    this.pathSteps.geometry = ribbons(
      (path?.segments ?? []).map(([a, b]) => [k(a), k(b)]),
      () => [...PATH, 1],
    );
    this.pathRings.geometry = dots(
      (path?.rings ?? []).map((at) => ({ at, size: 18, tint: PATH, ring: true })),
    );
  }

  dispose(): void {
    for (const o of [this.pathSteps, this.pathRings]) {
      o.geometry.dispose();
      o.material.dispose();
    }
    for (const o of [this.tint, this.cells, this.edges, this.points]) {
      o.geometry.dispose();
      o.material.dispose();
    }
  }
}

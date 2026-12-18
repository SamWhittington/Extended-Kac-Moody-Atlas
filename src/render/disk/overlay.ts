import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Mesh,
  Points,
  ShaderMaterial,
  type Scene,
} from 'three';
import type { ChamberGraph, Geometry } from '../../engine/api';
import { FACE_COLOURS } from '../../theme';
import { projectionChunk, projectionUniforms } from './projection';

/** Pieces of a long geodesic side, projected exactly at their ends, and a piece's length. */
const SAMPLES = 6;
const PIECE = 0.1;
const EDGE = [0.85, 0.88, 0.93, 0.9];
const TINT = [0.35, 0.55, 0.95, 0.07];
/** Vermilion, for a walk picked out in the graph. */
const PATH = [0.95, 0.42, 0.26];

/** Uniforms shared by the overlays: the projection, and the device pixel ratio. */
export function overlayUniforms() {
  return { ...projectionUniforms(), uDpr: { value: 1 } };
}

export type Uniforms = ReturnType<typeof overlayUniforms>;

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

/** x/x0 in the plane models, x/|x| on the sphere; null for a point at infinity of the plane. */
export function klein(x: number[], sphere: boolean): number[] | null {
  const s = sphere ? Math.hypot(...x) : x[0];
  return Math.abs(s) < 1e-12 ? null : x.map((c) => c / s);
}

function along(a: number[], b: number[], t: number): number[] {
  return a.map((x, i) => x + t * (b[i] - x));
}

/** Triangles from a centre to each sampled side of a closed ring, coloured per polygon. */
export function fans(
  polygons: { centre: number[]; ring: number[][] }[],
  colour: (k: number) => number[],
): BufferGeometry {
  const model: number[] = [];
  const colours: number[] = [];
  polygons.forEach(({ centre, ring }, k) => {
    const c = colour(k);
    ring.forEach((a, s) => {
      const b = ring[(s + 1) % ring.length];
      const n = Math.min(SAMPLES, Math.ceil(Math.hypot(...a.map((x, i) => x - b[i])) / PIECE));
      for (let t = 0; t < n; t++) {
        model.push(...centre, ...along(a, b, t / n), ...along(a, b, (t + 1) / n));
        colours.push(...c, ...c, ...c);
      }
    });
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(Float32Array.from(model), 3));
  g.setAttribute('colour', new BufferAttribute(Float32Array.from(colours), 4));
  return g;
}

/**
 * Quads along each segment (straight in the Klein model, so a geodesic), cut into pieces that
 * are projected exactly at their ends and widened in screen space by the vertex shader.
 */
export function ribbons(
  segments: number[][][],
  tint: (k: number) => number[],
  samples = SAMPLES,
): BufferGeometry {
  const from: number[] = [];
  const to: number[] = [];
  const corner: number[] = [];
  const tints: number[] = [];
  const index: number[] = [];
  segments.forEach(([a, b], k) => {
    const c = tint(k);
    for (let t = 0; t < samples; t++) {
      const [p, q] = [along(a, b, t / samples), along(a, b, (t + 1) / samples)];
      const base = from.length / 3;
      for (const [side, end] of [
        [-1, 0],
        [1, 0],
        [-1, 1],
        [1, 1],
      ]) {
        from.push(...p);
        to.push(...q);
        corner.push(side, end);
        tints.push(...c);
      }
      index.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('start', new BufferAttribute(Float32Array.from(from), 3));
  g.setAttribute('end', new BufferAttribute(Float32Array.from(to), 3));
  g.setAttribute('corner', new BufferAttribute(Float32Array.from(corner), 2));
  g.setAttribute('tint', new BufferAttribute(Float32Array.from(tints), 4));
  // Three.js wants a position attribute to know the vertex count.
  g.setAttribute('position', new BufferAttribute(new Float32Array(from.length), 3));
  g.setIndex(index);
  return g;
}

/** Round points, filled or as rings, with a size in CSS pixels and a colour each. */
export function dots(points: { at: number[]; size: number; tint: number[]; ring?: boolean }[]) {
  const g = new BufferGeometry();
  g.setAttribute(
    'position',
    new BufferAttribute(Float32Array.from(points.flatMap((p) => p.at)), 3),
  );
  g.setAttribute(
    'size',
    new BufferAttribute(
      Float32Array.from(points, (p) => p.size),
      1,
    ),
  );
  g.setAttribute('tint', new BufferAttribute(Float32Array.from(points.flatMap((p) => p.tint)), 3));
  g.setAttribute(
    'ring',
    new BufferAttribute(
      Float32Array.from(points, (p) => (p.ring ? 1 : 0)),
      1,
    ),
  );
  return g;
}

export function fillMaterial(uniforms: Uniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      ${projectionChunk}
      attribute vec4 colour;
      varying vec4 vColour;
      void main() {
        float visible;
        gl_Position = clip(screen(position, visible));
        vColour = vec4(colour.rgb, colour.a * visible);
      }`,
    fragmentShader: /* glsl */ `
      varying vec4 vColour;
      void main() {
        gl_FragColor = vColour;
      }`,
    transparent: true,
    depthTest: false,
    side: DoubleSide, // orientation varies with the geometry
  });
}

/** Ribbons of the given half-width in CSS pixels, coloured by their tint. */
export function edgeMaterial(uniforms: Uniforms, halfWidth: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...uniforms, uHalfWidth: { value: halfWidth } },
    vertexShader: /* glsl */ `
      ${projectionChunk}
      uniform float uDpr;
      uniform float uHalfWidth;
      attribute vec3 start;
      attribute vec3 end;
      attribute vec2 corner;
      attribute vec4 tint;
      varying float vVisible;
      varying vec4 vTint;
      void main() {
        float va;
        float vb;
        vec2 a = screen(start, va);
        vec2 b = screen(end, vb);
        vec2 d = b - a;
        vec2 n = length(d) > 1e-6 ? normalize(vec2(-d.y, d.x)) : vec2(0.0);
        gl_Position = clip(mix(a, b, corner.y) + n * corner.x * uHalfWidth * uDpr);
        vVisible = min(va, vb);
        vTint = tint;
      }`,
    fragmentShader: /* glsl */ `
      varying float vVisible;
      varying vec4 vTint;
      void main() {
        gl_FragColor = vec4(vTint.rgb, vTint.a * vVisible);
      }`,
    transparent: true,
    depthTest: false,
    side: DoubleSide, // orientation varies with the geometry
  });
}

/** Round points with a dark rim, or rings. */
export function pointMaterial(uniforms: Uniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      ${projectionChunk}
      uniform float uDpr;
      attribute float size;
      attribute vec3 tint;
      attribute float ring;
      varying float vVisible;
      varying float vSize;
      varying vec3 vTint;
      varying float vRing;
      void main() {
        float visible;
        gl_Position = clip(screen(position, visible));
        vSize = size * uDpr;
        gl_PointSize = vSize;
        vVisible = visible;
        vTint = tint;
        vRing = ring;
      }`,
    fragmentShader: /* glsl */ `
      varying float vVisible;
      varying float vSize;
      varying vec3 vTint;
      varying float vRing;
      void main() {
        float r = length(gl_PointCoord * 2.0 - 1.0);
        float edge = 2.0 / vSize;
        float alpha = (1.0 - smoothstep(1.0 - edge, 1.0, r)) * vVisible;
        // A ring keeps the band between 0.7 and 1.
        if (vRing > 0.5) alpha *= smoothstep(0.62 - edge, 0.62 + edge, r);
        if (alpha <= 0.0) discard;
        // A dark rim keeps the points distinct on the filled cells.
        vec3 colour = mix(vTint, vec3(0.03, 0.04, 0.06), vRing > 0.5 ? 0.0 : smoothstep(0.62, 0.78, r));
        gl_FragColor = vec4(colour, alpha);
      }`,
    transparent: true,
    depthTest: false,
    side: DoubleSide, // orientation varies with the geometry
  });
}
